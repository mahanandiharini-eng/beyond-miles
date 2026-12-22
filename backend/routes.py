from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Response
from sqlalchemy import select
from sqlalchemy.orm.exc import StaleDataError
from db import Session, Trip, Item, Version, Expense, Run
from auth import current, session, limit
from schema import Preferences, Money, Check, Change, Journal, Request
import workflow, agents, providers, httpx
import photos
from decimal import Decimal
from reports import report
from uuid import UUID
import mailer
from pydantic import BaseModel

router = APIRouter()


def owned(tid: int, u=Depends(current), s=Depends(session)):
    t = s.get(Trip, tid)
    if not t or t.owner != u.id:
        raise HTTPException(404, "Trip not found")
    return t


def rows(s, model, t):
    return [
        {"id": row.id, **(row.snapshot() if model is Version else row.data)}
        for row in s.scalars(select(model).filter_by(trip=t.id).order_by(model.id))
    ]


from threading import Lock

event_lock = Lock()


def generate(tid, p):
    def emit(name, status, attempt, ms, summary):
        with event_lock:
            persist(name, status, attempt, ms, summary)

    def persist(name, status, attempt, ms, summary):
        with Session() as s:
            s.add(
                Run(
                    trip=tid,
                    data=dict(
                        name=name,
                        status=status,
                        attempt=attempt,
                        ms=ms,
                        summary=summary,
                        source=workflow.sources.get(name, "Planning rules"),
                    ),
                )
            )
            s.commit()

    try:
        outputs = workflow.plan(p, emit)
        with Session() as s:
            t = s.get(Trip, tid)
            if not t:
                return
            t.status = "ready"
            outputs["Weather"]["changes"] = outputs["Replanning"]["changes"]
            s.add(
                Version(
                    trip=tid,
                    data={
                        "reason": "Initial plan",
                        "activities": outputs.pop("Replanning")["activities"],
                    },
                )
            )
            outputs.pop("Itinerary")
            outputs["Weather"]["adjustments"] = outputs.get("Correction", {}).get(
                "reason", ""
            )
            outputs["Options"] = agents.options(p)
            t.prefs = {**t.prefs, "plan": outputs}
            for label in outputs["Packing"]["items"]:
                s.add(Item(trip=tid, data=dict(label=label, done=False)))
            s.commit()
    except Exception:
        with Session() as s:
            t = s.get(Trip, tid)
            if t:
                t.status = "failed"
                s.commit()


@router.get("/destinations")
def places():
    return agents.CATALOG


@router.get("/destinations/{city}/photo")
def destination_photo(city: str):
    if city not in agents.CATALOG:
        raise HTTPException(404)
    return photos.photo(city)


@router.post("/trips", status_code=202)
def create(p: Preferences, bg: BackgroundTasks, u=Depends(current), s=Depends(session)):
    limit(u.id, 5)
    t = Trip(owner=u.id, prefs={"input": p.model_dump(mode="json")}, status="running")
    s.add(t)
    s.commit()
    bg.add_task(generate, t.id, p)
    return {"id": t.id}


@router.get("/trips")
def listing(u=Depends(current), s=Depends(session)):
    return [
        {"id": t.id, "status": t.status, **t.prefs["input"]}
        for t in s.scalars(select(Trip).filter_by(owner=u.id).order_by(Trip.id.desc()))
    ]


@router.get("/trips/{tid}")
def detail(t=Depends(owned), s=Depends(session)):
    expenses = rows(s, Expense, t)
    spent = sum((Decimal(str(x["amount"])) for x in expenses), Decimal(0))
    return {
        **t.prefs,
        "id": t.id,
        "status": t.status,
        "revision": t.revision,
        "notes": t.notes,
        "spent": float(spent),
        "expenses": expenses,
        "items": rows(s, Item, t),
        "expected": [
            "Supervisor",
            *workflow.parallel,
            "Packing",
            "Itinerary",
            "Replanning",
            "Validation",
        ],
        "events": rows(s, Run, t),
        "versions": rows(s, Version, t),
    }


@router.delete("/trips/{tid}")
def remove(t=Depends(owned), s=Depends(session)):
    s.delete(t)
    s.commit()


def save(model, data, t, s, rid):
    if rid:
        r = s.get(model, rid)
        if not r or r.trip != t.id:
            raise HTTPException(404)
        if data:
            r.data = data.model_dump(mode="json")
        else:
            s.delete(r)
    elif data:
        s.add(model(trip=t.id, data=data.model_dump(mode="json")))
    s.commit()


@router.put("/trips/{tid}/expenses")
def expense(p: Money, rid: int = 0, t=Depends(owned), s=Depends(session)):
    save(Expense, p, t, s, rid)


@router.put("/trips/{tid}/items")
def item(p: Check, rid: int = 0, t=Depends(owned), s=Depends(session)):
    save(Item, p, t, s, rid)


@router.delete("/trips/{tid}/{kind}/{rid}")
def discard(kind: str, rid: int, t=Depends(owned), s=Depends(session)):
    if kind not in ["items", "expenses"]:
        raise HTTPException(404)
    save(Item if kind == "items" else Expense, None, t, s, rid)


@router.put("/trips/{tid}/journal")
def notes(p: Journal, t=Depends(owned), s=Depends(session)):
    t.notes = p.notes
    s.commit()


@router.post("/trips/{tid}/versions")
def version(p: Change, t=Depends(owned), s=Depends(session)):
    if t.status != "ready" or p.revision != t.revision:
        raise HTTPException(409, "Refresh before saving")
    activities = sorted(
        [x.model_dump() for x in p.activities], key=lambda x: (x["day"], x["time"])
    )
    errors = agents.check(activities, agents.days(Preferences(**t.prefs["input"])))
    if errors:
        raise HTTPException(422, errors[0])
    t.revision += 1
    s.add(Version(trip=t.id, data=dict(activities=activities, reason=p.reason)))
    try:
        s.commit()
    except StaleDataError:
        raise HTTPException(409, "Refresh before saving")


@router.post("/trips/{tid}/assistant")
def companion(q: Request, t=Depends(owned), s=Depends(session)):
    limit(("assistant", t.owner))
    p = Preferences(**t.prefs["input"])
    d = detail(t, s)
    if not d["versions"] or q.day > agents.days(p):
        raise HTTPException(422, "Select a valid day")
    prompt = q.question.lower()
    if q.use_ai:
        try:
            prompt = agents.request_tool(q.question)
        except Exception:
            raise HTTPException(
                503, "Gemini unavailable. Uncheck Gemini to use local rules."
            )
    answer = "Select a day to replace outdoor stops, relax or report a delay."
    if "pack" in prompt:
        answer = (
            ", ".join(i["label"] for i in d["items"] if not i["done"]) or "All packed"
        )
    elif "cheap" in prompt or "reduce" in prompt:
        alt = p.model_copy(update={"stay": "Hostel", "transport": "Bus"})
        answer = f"Sample hostel + bus plan: {agents.budget(alt)['total']} {p.currency}. Verify routes first."
    elif "budget" in prompt:
        answer = f"{p.budget - d['spent']:.2f} {p.currency} remaining before reserve"
    elif "food" in prompt or "vegetarian" in prompt:
        answer = " · ".join(agents.food(p).values())
    elif "sightseeing" in prompt:
        rows = d["versions"][-1]["activities"]
        for place in d["plan"]["Experiences"]["places"]:
            if any(x["title"] == place and x["day"] == q.day for x in rows):
                continue
            for hour in (10, 14, 16, 17):
                block = dict(
                    day=q.day,
                    time=f"{hour}:00",
                    title=place,
                    minutes=60,
                    cost=0,
                    done=False,
                    outdoor=True,
                )
                if not agents.check(rows + [block], agents.days(p)):
                    return {
                        "answer": "Proposed visit. Confirm hours and enter admission price.",
                        "changes": [place],
                        "activities": rows + [block],
                    }
        answer = "No open hour found for a new stop."
    elif any(x in prompt for x in ["rain", "replace", "delay", "relax", "alternative"]):
        result = agents.revise(p, d["versions"][-1]["activities"], {}, q.day, prompt)
        return {
            "answer": " · ".join(result["changes"]) or "No eligible stops",
            **result,
        }
    return {"answer": answer}


class Delivery(BaseModel):
    request_id: UUID
    revision: int
    confirm: bool


@router.get("/mail/status")
def mail_status(u=Depends(current)):
    return {"configured": bool(mailer.owner_key(u.email)), "email": u.email}


@router.post("/trips/{tid}/summary-email")
def email_summary(
    p: Delivery, t=Depends(owned), u=Depends(current), s=Depends(session)
):
    if not p.confirm:
        raise HTTPException(422, "Confirmation required")
    if t.status != "ready" or p.revision != t.revision:
        raise HTTPException(409, "Refresh this trip before sending.")
    key = mailer.owner_key(u.email)
    if not key:
        raise HTTPException(403, "Set up Resend for this account first.")
    limit(("mail", u.id), 3)
    version = s.scalar(
        select(Version).filter_by(trip=t.id).order_by(Version.id.desc()).limit(1)
    )
    try:
        if mailer.send(
            key,
            u.email,
            t.prefs["input"],
            version.snapshot()["activities"],
            p.request_id,
        ):
            return {"accepted": True}
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 429:
            raise HTTPException(429, "Resend limit reached. Try later.")
        raise HTTPException(
            502,
            "Resend rejected the request. Check your sending key and account email.",
        )
    except (httpx.HTTPError, ValueError, AttributeError):
        pass
    raise HTTPException(502, "Delivery status unknown. Check Resend before retrying.")


@router.get("/trips/{tid}/pdf")
def pdf(expenses: bool = False, t=Depends(owned), s=Depends(session)):
    return Response(report(detail(t, s), expenses), media_type="application/pdf")


@router.get("/trips/{tid}/live/{kind}")
def live(kind: str, q: str = "", t=Depends(owned)):
    limit(("live", t.owner), 15)
    p = t.prefs["input"]
    try:
        if kind == "weather":
            return providers.weather(p["destination"])
        if kind == "fx":
            return providers.exchange(p["currency"])
        if kind == "map" and 1 < len(q) < 150:
            return providers.locate(q)
    except (httpx.HTTPError, KeyError, TypeError, ValueError):
        pass
    raise HTTPException(503, "Provider unavailable")


from pydantic import BaseModel, Field
from typing import Annotated

Latitude = Annotated[float, Field(ge=-90, le=90)]
Longitude = Annotated[float, Field(ge=-180, le=180)]


class Points(BaseModel):
    points: list[tuple[Latitude, Longitude]] = Field(min_length=2, max_length=10)


@router.post("/trips/{tid}/route")
def drive(p: Points, t=Depends(owned)):
    limit(("route", t.owner), 5)
    try:
        return providers.drive(p.points)
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError):
        raise HTTPException(503, "Driving route unavailable. Check the selected stops.")


import studio, gemini


@router.get("/studio")
def capabilities(u=Depends(current)):
    key, model = gemini.credentials()
    return {"gemini": bool(key), "model": model if key else None}


@router.post("/studio/check")
def check_ai(u=Depends(current)):
    limit(("check_ai", u.id), 3)
    key, model = gemini.credentials()
    if not key:
        raise HTTPException(503, "Run Connect AI.cmd on the server first.")
    try:
        gemini.check(key, model)
    except Exception as exc:
        raise HTTPException(503, gemini.message(exc))
    return {"verified": True, "model": model}


@router.post("/trips/{tid}/studio")
def inspiration(q: studio.Brief, t=Depends(owned), s=Depends(session)):
    if t.status != "ready" or q.day > agents.days(Preferences(**t.prefs["input"])):
        raise HTTPException(422, "Choose an available trip day")
    limit(("studio", t.owner), 10 if q.ai else 40)
    if q.ai and not studio.configured():
        raise HTTPException(503, "Gemini is not configured")
    try:
        return studio.run(q, detail(t, s))
    except Exception as exc:
        raise HTTPException(
            503, gemini.message(exc) if q.ai else "Local ideas unavailable. Try again."
        )


import autopilot


@router.post("/trips/{tid}/autopilot")
def monitor(force: bool = False, t=Depends(owned), s=Depends(session)):
    limit(("scan", t.owner), 45)
    tid = t.id
    s.close()
    result = autopilot.scan(tid, Session, force=force)
    if result is None:
        raise HTTPException(409, "Trip not ready")
    return result


@router.put("/trips/{tid}/autopilot")
def configure(settings: autopilot.Settings, t=Depends(owned), s=Depends(session)):
    limit(("configure", t.owner), 15)
    if settings.daily_ai and not studio.configured():
        raise HTTPException(422, "Configure Gemini first")
    tid = t.id
    s.close()
    result = autopilot.scan(tid, Session, config=settings)
    if result is None:
        raise HTTPException(409, "Trip not ready")
    return result


import quickplan


@router.post("/quick-plan")
def quick(q: quickplan.Prompt, u=Depends(current)):
    limit(("quick", u.id), 10)
    if q.ai and not studio.configured():
        raise HTTPException(422, "Gemini unavailable")
    try:
        result = quickplan.plan(q)
    except ValueError:
        raise HTTPException(422, "Check your dates, budget, group size and duration.")
    except Exception:
        raise HTTPException(503, "Try the local parser instead.")
    if not result:
        raise HTTPException(422, "Try a route like Chennai to Jaipur for 4 days.")
    return result
