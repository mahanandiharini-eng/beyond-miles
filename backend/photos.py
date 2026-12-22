"""Public catalog photos only. Never return credentials or upstream errors."""

import time, threading
from urllib.parse import urlsplit, quote
import httpx
from gemini import STORE as GEMINI_STORE, protect

STORE = GEMINI_STORE.with_name(".unsplash.key")
locks = [threading.Lock() for _ in range(8)]
cache = {}


def key():
    try:
        return protect(STORE.read_bytes(), True).decode("ascii")
    except (OSError, ValueError):
        return ""


def search(city, token):
    response = httpx.get(
        "https://api.unsplash.com/search/photos",
        headers={"Authorization": "Client-ID " + token, "Accept-Version": "v1"},
        params={
            "query": city + " travel",
            "orientation": "landscape",
            "per_page": 1,
            "content_filter": "high",
        },
        timeout=7,
    )
    response.raise_for_status()
    rows = response.json()["results"]
    if not rows:
        return None
    p = rows[0]
    image = p["urls"]["regular"]
    url = urlsplit(image)
    if url.scheme != "https" or url.netloc != "images.unsplash.com":
        return None
    user = p["user"]
    referral = "?utm_source=beyond_miles&utm_medium=referral"
    return dict(
        image=image,
        author=user["name"],
        profile="https://unsplash.com/@" + quote(user["username"], safe="") + referral,
        provider="https://unsplash.com/" + referral,
        alt=p.get("alt_description") or "Travel photography",
    )


def connect(token):
    try:
        if not search("Paris", token):
            return "No usable photo returned. Please retry."
        tmp = STORE.with_suffix(".pending.key")
        tmp.write_bytes(protect(token.encode("ascii")))
        tmp.replace(STORE)
    except httpx.HTTPStatusError as e:
        if e.response.status_code in (403, 429):
            return "Access denied or quota reached. Check the Unsplash dashboard."
        return "Unsplash rejected the request. Check the replacement Access Key."
    except OSError:
        return "Windows could not save the key."
    except Exception:
        return "Photo verification failed. Check the connection and key."
    return "Verified and saved. Refresh Explore in Beyond Miles."


def photo(city):
    token = key()
    if not token:
        return None
    with locks[hash(city) % len(locks)]:
        saved = cache.get(city)
        if saved and saved[0] > time.monotonic():
            return saved[1]
        try:
            result = search(city, token)
        except (
            httpx.HTTPError,
            ValueError,
            KeyError,
            TypeError,
            IndexError,
            AttributeError,
        ):
            result = None
        cache[city] = (time.monotonic() + (3600 if result else 120), result)
        return result
