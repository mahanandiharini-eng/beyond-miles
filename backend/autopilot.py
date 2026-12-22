"""Per-trip monitors. A worker maintains snapshots even when the browser is closed."""

import asyncio, logging, threading
from datetime import datetime, timedelta, timezone
from decimal import Decimal as D
from sqlalchemy import select
from pydantic import BaseModel, Field, ConfigDict
import agents, providers, studio
from db import Watch, Trip, Version, Item, Expense, Session
from schema import Preferences


class Settings(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: bool = True
    weather: bool = False
    daily_ai: bool = False
    auto_pack: bool = False
    threshold: int = Field(80, ge=50, le=100)
    rain: int = Field(60, ge=20, le=100)
    offset: int = Field(
        default_factory=lambda: int(
            datetime.now().astimezone().utcoffset().total_seconds() / 60
        ),
        ge=-840,
        le=840,
    )


def economy(p):
    base = agents.budget(p)
    if base["balance"] >= 0:
        return None
    choices = []
    for mode in ["Train", "Car", "Flight", "Bus"]:
        for room in ["Hotel", "Hostel", "Resort", "Homestay", "Guesthouse"]:
            plan = agents.budget(p.model_copy(update={"transport": mode, "stay": room}))
            if plan["total"] >= base["total"]:
                continue
            changes = int(mode != p.transport) + int(room != p.stay)
            # Prefer retaining preferences, then the smallest cut that meets the cap.
            rank = (
                (0, changes, -plan["total"])
                if plan["balance"] >= 0
                else (1, plan["total"], changes)
            )
            choices.append(
                (
                    rank,
                    dict(
                        transport=mode,
                        stay=room,
                        total=plan["total"],
                        balance=plan["balance"],
                        saving=round(base["total"] - plan["total"], 2),
                    ),
                )
            )
    return min(choices, key=lambda x: x[0])[1] if choices else None


def evaluate(p, rows, items, expenses, settings, previous, now):
    local = now + timedelta(minutes=settings.offset)
    today = local.date()
    stamp = now.isoformat()
    n = agents.days(p)
    current = (today - p.start).days + 1
    day = max(1, min(n, current))
    remaining = max(1, n - day + 1)
    alerts = []

    def alert(title, detail, tab, level="info"):
        alerts.append(dict(title=title, detail=detail, tab=tab, level=level))

    spent = sum((D(str(x["amount"])) for x in expenses), D(0))
    budget = D(str(p.budget))
    free = budget - (budget * p.reserve / 100).quantize(D(".01"))
    left = free - spent
    if spent >= free * settings.threshold / 100:
        alert(
            "Reserve protection",
            f"{p.currency} {spent:.2f} spent. "
            + (
                f"{-left:.2f} beyond the non-emergency allowance."
                if left < 0
                else f"{left:.2f} left before the reserve."
            ),
            "Budget",
            "warning",
        )
    offer = economy(p) if current < 1 else None
    if offer:
        alert(
            "Lower-cost option",
            f"Compare {offer['transport']} and {offer['stay']}. Sample savings of {p.currency} {offer['saving']:.2f}.",
            "Budget",
        )
    if current > n:
        completed = sum(x["done"] for x in rows)
        alert(
            "Your journey recap",
            f"{completed}/{len(rows)} activities marked complete. {p.currency} {spent:.2f} logged. Save a memory or download the expense report.",
            "Journal",
        )
    else:
        if -2 <= current <= 0:
            alert(
                "Departure approaching",
                f"{1 - current} days to go. Confirm tickets, transfers and check-in.",
                "Packing",
            )
        if current == n:
            alert(
                "Return day",
                "Check out, gather belongings and confirm the return transfer.",
                "Journey",
            )
        if 1 <= current <= n:
            minute = local.hour * 60 + local.minute

            def start(x):
                return int(x["time"][:2]) * 60 + int(x["time"][3:])

            active = [x for x in rows if x["day"] == day and not x["done"]]
            nxt = next((x for x in active if start(x) + x["minutes"] > minute), None)
            if nxt:
                alert("On your schedule", nxt["time"] + " · " + nxt["title"], "Journey")
            late = sum(start(x) + x["minutes"] <= minute for x in active)
            if late:
                alert(
                    "Check your timeline",
                    f"{late} earlier activities still unchecked. Mark them complete or preview a delay.",
                    "Journey",
                )
        for i in range(day, n + 1):
            busy = sum(x["minutes"] for x in rows if x["day"] == i and not x["done"])
            if busy > 480:
                alert(
                    "Long day ahead",
                    f"Day {i} has {busy // 60}h {busy % 60}m of unfinished blocks. Consider a break.",
                    "Companion",
                )
                break
    weather = {}
    changes = []
    additions = []
    if settings.weather and -5 <= current <= n:
        weather = providers.weather(p.destination, consent=True)
        forecast = weather.get("forecast", {})
        for i in range(day, n + 1):
            date = str(p.start + timedelta(days=i - 1))
            temp, rain = forecast.get(date, [None, None])
            if temp is not None and temp >= 30:
                additions.append("Weather • sun hat and water bottle")
            if rain is None or rain < settings.rain:
                continue
            additions.append("Weather • waterproof jacket")
            for idx, x in enumerate(rows):
                if x["day"] == i and x["outdoor"] and not x["done"]:
                    changes.append(
                        {
                            "index": idx,
                            "day": i,
                            "old": x["title"],
                            "time": x["time"],
                            "title": "Indoor cultural stop • verify locally",
                            "rain": rain,
                        }
                    )
        if changes:
            alert(
                "Rain plan ready",
                f"{len(changes)} outdoor stops may be affected. Review the proposed swaps.",
                "Itinerary",
                "warning",
            )
        if not forecast:
            alert(
                "Forecast unavailable",
                "No changes were proposed from weather data.",
                "Weather",
            )
    labels = {i["label"].casefold() for i in items}
    additions = [
        x
        for x in dict.fromkeys(additions)
        if x.casefold() not in labels and x not in previous.get("added", [])
    ]
    added = list(previous.get("added", []))
    if settings.auto_pack:
        added += additions
    elif additions:
        alert("Packing suggestion", ", ".join(additions), "Packing")
    pending = sum(not x["done"] for x in items) + (
        len(additions) if settings.auto_pack else 0
    )
    if pending and current <= n:
        alert("Preparation check", f"{pending} checklist items remain.", "Packing")
    brief = previous.get("brief", {})
    if (
        settings.daily_ai
        and studio.configured()
        and -5 <= current <= n
        and brief.get("date") != str(today)
    ):
        tool = (
            "rain"
            if changes
            else "savings"
            if left < free / 4
            else "packing"
            if current < 1
            else "pace"
        )
        brief = {"date": str(today), "tool": tool}
        try:
            brief["ideas"] = studio.generate(
                tool,
                {
                    "city": p.destination,
                    "day": day,
                    "duration": n,
                    "stops": [
                        x["title"] for x in rows if x["day"] == day and not x["done"]
                    ],
                },
            )
        except Exception:
            brief["error"] = "Gemini unavailable. Local checks remain active."
    history = previous.get("history", [])
    if (
        alerts != previous.get("alerts")
        or changes != previous.get("changes")
        or added != previous.get("added")
        or brief != previous.get("brief")
    ):
        history = [
            {
                "at": stamp,
                "summary": " · ".join(
                    [x["title"] for x in alerts]
                    + (
                        ["Updated checklist"]
                        if added != previous.get("added", [])
                        else []
                    )
                    + (
                        ["Daily brief"]
                        if brief and brief != previous.get("brief")
                        else []
                    )
                )
                or "No open alerts",
            },
            *history,
        ][:12]
    return dict(
        checked=stamp,
        alerts=alerts,
        history=history,
        changes=changes,
        added=added,
        brief=brief,
        forecast={
            k: weather[k]
            for k in ("place", "updated", "source", "notice")
            if k in weather
        },
        daily=float(max(D(0), left / remaining).quantize(D(".01")))
        if current <= n
        else None,
        day=day,
        remaining=float(left),
        offer=offer,
        add=additions if settings.auto_pack else [],
    )


locks = [threading.Lock() for _ in range(32)]


def scan(tid, session_factory, config=None, force=False):
    with locks[tid % 32], session_factory() as s:
        t = s.get(Trip, tid)
        if not t or t.status != "ready":
            return None
        w = s.scalar(select(Watch).filter_by(trip=tid))
        if w is None:
            w = Watch(trip=tid, state={}, settings={}, enabled=True)
            s.add(w)
        opts = config or Settings(**w.settings)
        before = w.state
        now = datetime.now(timezone.utc)
        if config:
            w.settings = config.model_dump()
            w.enabled = config.enabled
        if not opts.enabled:
            s.commit()
            return {"settings": opts, "state": {}, "gemini": studio.configured()}
        if (
            not force
            and not config
            and before.get("checked")
            and (now - datetime.fromisoformat(before["checked"])).total_seconds() < 55
        ):
            return {"settings": opts, "state": before, "gemini": studio.configured()}
        p = Preferences(**t.prefs["input"])
        v = s.scalar(
            select(Version).filter_by(trip=tid).order_by(Version.id.desc()).limit(1)
        )

        def records(model):
            return [x.data for x in s.scalars(select(model).filter_by(trip=tid))]

        state = evaluate(
            p,
            v.snapshot()["activities"],
            records(Item),
            records(Expense),
            opts,
            before,
            now,
        )
        for label in state.pop("add"):
            s.add(Item(trip=tid, data={"label": label, "done": False}))
        state["revision"] = t.revision
        w.state = state
        s.commit()
        return {"settings": opts, "state": state, "gemini": studio.configured()}


def cycle():
    with Session() as s:
        ids = list(s.scalars(select(Watch.trip).where(Watch.enabled.is_(True))))
    for tid in ids:
        try:
            scan(tid, Session)
        except Exception:
            logging.warning("Trip monitor failed for id %s", tid)


async def worker():
    while True:
        await asyncio.sleep(60)
        try:
            await asyncio.to_thread(cycle)
        except Exception:
            logging.warning("Automation cycle unavailable")
