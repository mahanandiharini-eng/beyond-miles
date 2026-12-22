"""Exercise the installed Gemini SDK with a fake HTTP transport and no credential."""

import json, secrets
import httpx
from google import genai
import gemini, agents, quickplan, studio
from schema import Preferences
from test_core import sample


def test_sdk_contract(monkeypatch):
    calls = []

    def transport(request):
        body = json.loads(request.content)
        calls.append(body)
        if "tools" in body:
            part = {
                "functionCall": {"name": "route_request", "args": {"intent": "budget"}}
            }
        else:
            reply = [
                {"status": "ready"},
                {"origin": "Delhi", "destination": "Jaipur", "duration": 4},
                {"places": ["A", "B", "C"], "explanation": "Example"},
                {"ideas": [{"title": "Test", "detail": "Mock"}] * 3},
            ][len(calls) - 1]
            part = {"text": json.dumps(reply)}
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {"role": "model", "parts": [part]},
                        "finishReason": "STOP",
                    }
                ]
            },
        )

    def fake(key):
        return genai.Client(
            api_key=key,
            http_options={
                "httpx_client": httpx.Client(transport=httpx.MockTransport(transport))
            },
        )

    key = secrets.token_hex(20)
    monkeypatch.setenv("GEMINI_API_KEY", key)
    monkeypatch.setattr(gemini, "client", fake)
    gemini.check(key, gemini.DEFAULT_MODEL)
    assert quickplan.extract("Example").duration == 4
    assert agents.suggest(Preferences(**sample))["places"] == ["A", "B", "C"]
    assert len(studio.generate("photo", {"day": 1})) == 3
    assert agents.request_tool("How much?") == "budget"
    assert len(calls) == 5


def test_studio_long_description():
    import pytest
    from pydantic import ValidationError
    detail = "Frame the palace from a shady courtyard. " * 6
    assert studio.Idea(title="Courtyard", detail=detail).detail == detail
    with pytest.raises(ValidationError):
        studio.Idea(title="Too long", detail="x" * 601)


def test_fallback(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", secrets.token_hex(16))

    def offline(key):
        raise TimeoutError()

    monkeypatch.setattr(gemini, "client", offline)
    result = agents.suggest(Preferences(**sample))
    assert result["places"] and "Demo catalog" in result["provider"]
