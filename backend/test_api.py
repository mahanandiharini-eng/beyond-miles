import pytest, secrets
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from fastapi.testclient import TestClient
from app import app
import routes, auth, db, providers
from test_core import sample


@pytest.fixture
def client(monkeypatch):
    from collections import defaultdict
    monkeypatch.setattr(auth,"limits",defaultdict(list))
    engine = create_engine(
        "sqlite:///file:" + secrets.token_hex(8) + "?mode=memory&cache=shared&uri=true",
        poolclass=__import__("sqlalchemy").pool.QueuePool,
        connect_args={"check_same_thread": False},
    )
    db.event.listen(engine, "connect", db.fk)
    db.Base.metadata.create_all(engine)
    for mod in (routes, auth):
        monkeypatch.setattr(
            mod, "Session", sessionmaker(engine, expire_on_commit=False)
        )
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("LIVE_DATA", "false")
    with TestClient(app) as c:
        yield c
    engine.dispose()


def sign(c, email):
    body = {"email": email, "password": secrets.token_hex(12)}
    assert c.post("/auth/register", json=body).is_success
    return {
        "Authorization": "Bearer " + c.post("/auth/login", json=body).json()["token"]
    }


def test_flow(client):
    c = client
    assert c.get("/trips").status_code in (401, 403)
    one = sign(c, "a@example.org")
    two = sign(c, "b@example.org")
    c.headers.update(one)
    path = "/trips/" + str(c.post("/trips", json=sample).json()["id"])
    assert c.get(path, headers=two).status_code == 404
    d = c.get(path).json()
    assert d["status"] == "ready"
    assert c.put(
        path + "/expenses", json=dict(category="Meals", date=sample["start"], amount=50)
    ).is_success
    item = d["items"][0]
    assert c.put(
        path + "/items?rid=" + str(item["id"]),
        json={"label": item["label"], "done": True},
    ).is_success
    d = c.get(path).json()
    assert d["items"][0]["done"] and d["spent"] == 50
    change = c.post(path + "/assistant", json={"question": "rain", "day": 2}).json()
    assert change["changes"]
    assert c.post(
        path + "/versions",
        json={
            "reason": "rain",
            "revision": d["revision"],
            "activities": change["activities"],
        },
    ).is_success
    assert len(c.get(path).json()["versions"]) == 2
    assert c.get(path + "/pdf").content.startswith(b"%PDF")
    assert c.delete("/me").is_success
    assert c.get(path).status_code == 401
    with auth.Session() as s:
        assert not s.query(db.Version).count()


def test_failure(client, monkeypatch):
    client.headers.update(sign(client, "x@example.org"))

    def bad(p):
        raise ValueError()

    monkeypatch.setitem(routes.workflow.parallel, "Experiences", bad)
    client.post("/trips", json=sample)
    d = client.get("/trips/1").json()
    assert d["status"] == "failed"
    assert any(e["attempt"] == 2 for e in d["events"])


def test_offline(monkeypatch):
    monkeypatch.setenv("LIVE_DATA", "true")

    def unavailable(*args, **kwargs):
        raise ValueError()

    monkeypatch.setattr(providers, "get", unavailable)
    assert "notice" in providers.weather("Delhi")


def test_editor_guards(client):
    client.headers.update(sign(client, "edit@example.org"))
    path = "/trips/" + str(client.post("/trips", json=sample).json()["id"])
    d = client.get(path).json()
    old = d["versions"][0]["activities"]
    change = dict(reason="invalid", revision=d["revision"], activities=old + old)
    assert client.post(path + "/versions", json=change).status_code == 422
    change.update(activities=old, revision=0)
    assert client.post(path + "/versions", json=change).status_code == 409
    assert (
        client.post(path + "/route", json={"points": [[91, 0], [0, 0]]}).status_code
        == 422
    )
    assert client.get(path + "/pdf?expenses=true").content.startswith(b"%PDF")
    assert client.post("/logout").is_success
    assert client.get(path).status_code == 401


def test_studio(client, monkeypatch):
    import studio

    client.headers.update(sign(client, "studio@example.org"))
    path = "/trips/" + str(client.post("/trips", json=sample).json()["id"])
    for tool in studio.instructions:
        r = client.post(path + "/studio", json={"day": 2, "tool": tool})
        assert r.status_code == 200 and r.json()["ideas"]
    assert (
        client.post(path + "/studio", json={"tool": "rain", "day": 30}).status_code
        == 422
    )
    assert (
        client.post(
            path + "/studio", json={"tool": "photo", "day": 2, "ai": True}
        ).status_code
        == 503
    )
    assert len(client.get(path).json()["versions"]) == 1


def test_monitor(client, monkeypatch):
    import autopilot
    from datetime import date, timedelta

    owner = sign(client, "pilot@example.org")
    stranger = sign(client, "other@example.org")
    client.headers.update(owner)
    today = date.today()
    p = {**sample, "start": str(today), "end": str(today + timedelta(days=3))}
    path = "/trips/" + str(client.post("/trips", json=p).json()["id"])
    endpoint = path + "/autopilot"
    assert client.post(endpoint, headers=stranger).status_code == 404
    client.put(
        path + "/expenses",
        json={"date": str(today), "category": "Meals", "amount": 24500},
    )
    initial = client.post(endpoint).json()
    assert initial["state"]["remaining"] == 2500
    assert initial["state"]["alerts"][0]["title"] == "Reserve protection"
    monkeypatch.setattr(
        autopilot.providers,
        "weather",
        lambda *a, **kw: {"forecast": {str(today + timedelta(days=1)): [33, 96]}},
    )
    monkeypatch.setattr(autopilot.studio, "configured", lambda: True)
    calls = []

    def fake(tool, ctx):
        calls.append(tool)
        return [{"title": "Mock", "detail": "Test"}]

    monkeypatch.setattr(autopilot.studio, "generate", fake)
    result = client.put(
        endpoint, json=dict(weather=True, auto_pack=True, daily_ai=True)
    ).json()
    assert result["state"]["changes"] and result["state"]["added"]
    client.post(endpoint + "?force=true")
    current = client.get(path).json()
    assert len(current["versions"]) == 1
    assert calls == ["rain"]
    assert len([x for x in current["items"] if "waterproof jacket" in x["label"]]) == 1
    assert client.put(endpoint, json={"enabled": False}).json()["state"] == {}
    assert not client.post(endpoint).json()["settings"]["enabled"]


def test_quick(client):
    client.headers.update(sign(client, "quick@example.org"))
    parsed = client.post(
        "/quick-plan",
        json={"text": "Chennai to Jaipur for 4 days, 2 people, ₹30k, train, history"},
    ).json()
    assert parsed["origin"] == "Chennai" and parsed["destination"] == "Jaipur"
    assert parsed["budget"] == 30000 and parsed["travelers"] == 2
    assert client.get("/trips").json() == []


def test_mail(client, monkeypatch):
    import mailer, httpx, uuid

    client.headers.update(sign(client, "owner@example.org"))
    path = "/trips/" + str(client.post("/trips", json=sample).json()["id"])
    data = client.get(path).json()
    payload = {
        "revision": data["revision"],
        "request_id": str(uuid.uuid4()),
        "confirm": True,
    }
    calls = []

    def fake(url, **args):
        calls.append(args["json"])
        return httpx.Response(
            200, request=httpx.Request("POST", url), json={"id": "mock"}
        )

    monkeypatch.setattr(mailer.httpx, "post", fake)
    assert client.post(path + "/summary-email", json=payload).status_code == 403
    monkeypatch.setattr(mailer, "owner_key", lambda email: "dummy")
    assert (
        client.post(
            path + "/summary-email", json={**payload, "confirm": False}
        ).status_code
        == 422
    )
    assert not calls
    assert client.post(path + "/summary-email", json=payload).json()["accepted"]
    assert calls[0]["to"] == ["owner@example.org"] and "Day 1" in calls[0]["text"]
