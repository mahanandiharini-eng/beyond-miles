"""Never use a developer's Gemini credentials during tests."""

import pytest


@pytest.fixture(autouse=True)
def isolate_credentials(monkeypatch):
    monkeypatch.setenv("DISABLE_LOCAL_KEY", "1")
    monkeypatch.setenv("GEMINI_API_KEY", "")
