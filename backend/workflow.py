from typing import TypedDict, Annotated
import time
from langgraph.graph import StateGraph, START, END
from pydantic import BaseModel
import agents as a
from schema import Preferences, Activity


def merge(left, right):
    return {**left, **right}


class State(TypedDict):
    prefs: Preferences
    outputs: Annotated[dict, merge]


class Result(BaseModel):
    data: dict


sources = {
    "Weather": "Open-Meteo when enabled",
    "Experiences": "Catalog or Gemini",
    "Budget": "Sample rates",
    "Validation": "Deterministic checks",
}


def validate(p, o):
    rows = o["Replanning"]["activities"]
    errors = a.check(rows, a.days(p))
    if o["Accommodation"]["checkout"] != str(p.end):
        errors.append("Incorrect checkout")
    b = o["Budget"]
    if round(sum(b["categories"].values()), 2) != b["total"]:
        errors.append("Budget mismatch")
    warnings = [
        "Confirm travel duration, routes, opening hours and room availability.",
        "Verify dietary, accessibility and special requirements directly.",
    ]
    if b["balance"] < 0:
        warnings.append("Over budget • compare hostel and bus options")
    if len(o["Weather"].get("forecast", {})) == 0:
        warnings.append("Weather unavailable for this plan")
    return {"errors": errors, "warnings": warnings}


parallel = {
    "Destination": a.discovery,
    "Transport": a.transport,
    "Accommodation": a.stay,
    "Budget": a.budget,
    "Experiences": a.suggest,
    "Food": a.food,
    "Safety": a.safety,
    "Weather": lambda p: a.weather(p.destination),
}


def plan(p, emit):
    graph = StateGraph(State)

    def node(name, fn):
        def execute(state):
            start = time.monotonic()
            for attempt in range(2):
                emit(name, "running", attempt + 1, 0, "")
                try:
                    data = Result(data=fn(state["prefs"], state["outputs"])).data
                    if "activities" in data:
                        for row in data["activities"]:
                            Activity.model_validate(row)
                    if data.get("errors") and "Correction" in state["outputs"]:
                        raise ValueError("Invalid schedule")
                except Exception:
                    emit(
                        name,
                        "failed" if attempt else "retrying",
                        attempt + 1,
                        round((time.monotonic() - start) * 1000),
                        "Invalid or unavailable result",
                    )
                    if attempt:
                        raise
                else:
                    summary = (
                        f"{len(data['activities'])} scheduled blocks"
                        if "activities" in data
                        else str(next(iter(data.values())))[:110]
                    )
                    emit(
                        name,
                        "completed",
                        attempt + 1,
                        round((time.monotonic() - start) * 1000),
                        summary,
                    )
                    return {"outputs": {name: data}}

        graph.add_node(name, execute)

    node(
        "Supervisor",
        lambda p, o: {
            "route": "Plan " + str(a.days(p)) + " days",
            "agents": list(parallel),
        },
    )
    graph.add_edge(START, "Supervisor")
    for name, fn in parallel.items():
        node(name, lambda p, o, f=fn: f(p))
        graph.add_edge("Supervisor", name)
    node("Packing", lambda p, o: a.packing(p, o["Weather"]))
    graph.add_edge("Weather", "Packing")
    node("Itinerary", a.itinerary)
    graph.add_edge([*parallel, "Packing"], "Itinerary")
    node(
        "Replanning",
        lambda p, o: a.revise(
            p, o.get("Correction", o["Itinerary"])["activities"], o["Weather"]
        ),
    )
    node("Validation", validate)
    graph.add_conditional_edges(
        "Itinerary",
        lambda s: "Replanning" if s["outputs"]["Weather"].get("forecast") else "Review",
    )
    node("Review", lambda p, o: {"status": "No forecast available"})
    graph.add_edge("Review", "Replanning")
    graph.add_edge("Replanning", "Validation")

    def correct(p, o):
        # Move overlapping blocks forward without dropping any activities.
        finish = {}
        fixed = []
        for original in sorted(
            o["Replanning"]["activities"], key=lambda x: (x["day"], x["time"])
        ):
            row = original.copy()
            h, m = map(int, row["time"].split(":"))
            start = max(finish.get(row["day"], 0), h * 60 + m)
            row["time"] = f"{start // 60:02}:{start % 60:02}"
            finish[row["day"]] = start + row["minutes"]
            fixed.append(row)
        return {
            "reason": "Shift conflicting blocks to the next free minute",
            "activities": fixed,
        }

    node("Correction", correct)
    graph.add_conditional_edges(
        "Validation",
        lambda s: "Correction" if s["outputs"]["Validation"]["errors"] else END,
    )
    graph.add_edge("Correction", "Replanning")
    return graph.compile().invoke({"prefs": p, "outputs": {}}, {"recursion_limit": 12})[
        "outputs"
    ]
