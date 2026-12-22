import photos
import httpx


def test_photo_cache(monkeypatch):
    monkeypatch.setattr(photos, "cache", {})
    monkeypatch.setattr(photos, "key", lambda: "")
    assert photos.photo("Paris") is None
    monkeypatch.setattr(photos, "key", lambda: "dummy-token")
    calls = []

    def fake(url, **kwargs):
        calls.append(url)
        assert kwargs["headers"]["Authorization"] == "Client-ID dummy-token"
        return httpx.Response(
            200,
            request=httpx.Request("GET", url),
            json={
                "results": [
                    {
                        "urls": {
                            "regular": "https://images.unsplash.com/example?ixid=sample"
                        },
                        "user": {"name": "Example", "username": "sample"},
                    }
                ]
            },
        )

    monkeypatch.setattr(photos.httpx, "get", fake)
    data = photos.photo("Paris")
    assert (
        data["image"].endswith("?ixid=sample")
        and "utm_source=beyond_miles" in data["profile"]
    )
    assert "dummy-token" not in str(data)
    assert photos.photo("Paris") == data and len(calls) == 1


def test_photo_failure(monkeypatch):
    monkeypatch.setattr(photos, "cache", {})
    monkeypatch.setattr(photos, "key", lambda: "dummy-token")

    def offline(*args, **kwargs):
        raise httpx.ConnectError("offline")

    monkeypatch.setattr(photos.httpx, "get", offline)
    assert photos.photo("Jaipur") is None
