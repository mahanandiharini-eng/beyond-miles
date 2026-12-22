import pytest
import quickplan


def test_dictation():
    trip = quickplan.local(
        "Plan a trip from Chennai to Jaipur for four days with two people by train for thirty thousand rupees."
    )
    assert (trip.origin, trip.destination) == ("Chennai", "Jaipur")
    assert (trip.duration, trip.travelers, trip.transport) == (4, 2, "Train")
    assert (trip.currency, trip.budget) == ("INR", 30000)


from schema import Preferences
from workflow import plan
import agents as a

sample = dict(
    origin="Delhi",
    destination="Jaipur",
    start="2027-03-01",
    end="2027-03-04",
    travelers=2,
    budget=30000,
)


def test_graph(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setattr(
        a, "weather", lambda city: {"forecast": {"2027-03-02": [22, 90]}}
    )
    p = Preferences(**sample)
    o = plan(p, lambda *args: None)
    assert o["Replanning"]["changes"] and not o["Validation"]["errors"]
    assert o["Budget"]["categories"]["Reserve"] == 3000
    assert a.check(o["Itinerary"]["activities"] * 2, 4)


def test_invalid():
    with pytest.raises(ValueError):
        Preferences(**{**sample, "budget": -1})


def test_correction(monkeypatch):
    monkeypatch.setenv("LIVE_DATA", "false")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    initial = a.itinerary

    def conflicting(p, o):
        data = initial(p, o)
        data["activities"][1]["time"] = "08:00"
        return data

    monkeypatch.setattr(a, "itinerary", conflicting)
    result = plan(Preferences(**sample), lambda *args: None)
    assert "Correction" in result and not result["Validation"]["errors"]


def test_drive(monkeypatch):
    import providers

    monkeypatch.setattr(
        providers,
        "get",
        lambda *args, **kwargs: {
            "routes": [{"distance": 2000, "duration": 180, "geometry": {}}],
            "waypoints": [{}, {}],
        },
    )
    assert providers.drive([(1, 1), (2, 2)])["minutes"] == 3


def test_economy():
    import autopilot

    p = Preferences(**{**sample, "stay": "Resort", "transport": "Flight"})
    result = autopilot.economy(p)
    assert result["saving"] > 0 and result["balance"] >= 0
    assert p.stay == "Resort" and p.transport == "Flight"
    assert autopilot.economy(p.model_copy(update={"budget": 1000000})) is None
