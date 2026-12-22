import os, time, httpx
from threading import Lock

cache = {}
mutex = Lock()


def get(url, **params):
    key = (url, str(params))
    if key in cache and cache[key][0] > time.time():
        return cache[key][1]
    with httpx.Client(timeout=6, transport=httpx.HTTPTransport(retries=1)) as c:
        r = c.get(
            url,
            params=params,
            headers={
                "User-Agent": "BeyondMiles/1.0"
                + (" " + os.getenv("CONTACT_EMAIL", "")).rstrip()
            },
        )
        r.raise_for_status()
        result = r.json()
    cache[key] = (time.time() + (86400 if "nominatim" in url else 900), result)
    return result


def weather(city, *, consent=False):
    if not consent and os.getenv("LIVE_DATA") != "true":
        return {"notice": "Demo • live weather off"}
    try:
        place = get(
            "https://geocoding-api.open-meteo.com/v1/search",
            name=city.split(",")[0],
            count=1,
        )["results"][0]
        response = get(
            "https://api.open-meteo.com/v1/forecast",
            latitude=place["latitude"],
            longitude=place["longitude"],
            daily="temperature_2m_max,precipitation_probability_max",
            current="temperature_2m",
            timezone="auto",
        )
        data = response["current"]
        daily = response["daily"]
        return {
            "source": "Open-Meteo",
            "place": place["name"] + ", " + place["country"],
            "current": data["temperature_2m"],
            "updated": data["time"],
            "center": [place["latitude"], place["longitude"]],
            "forecast": {
                d: [t, r]
                for d, t, r in zip(
                    daily["time"],
                    daily["temperature_2m_max"],
                    daily["precipitation_probability_max"],
                )
            },
        }
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
        return {"notice": "Forecast unavailable"}


def locate(query):
    if not os.getenv("CONTACT_EMAIL"):
        return {}
    with mutex:
        time.sleep(1.1)
        results = get(
            "https://nominatim.openstreetmap.org/search",
            q=query,
            format="jsonv2",
            limit=1,
        )
        return (
            {
                "label": results[0]["display_name"],
                "point": [float(results[0][k]) for k in ("lat", "lon")],
            }
            if results
            else {}
        )


def exchange(currency):
    return get("https://api.frankfurter.dev/v1/latest", base=currency)


def drive(points):
    """OSRM trip service preserves the selected start and finish."""
    coords = ";".join(f"{lng:.6f},{lat:.6f}" for lat, lng in points)
    service = "trip" if len(points) > 2 else "route"
    options = (
        {"roundtrip": "false", "source": "first", "destination": "last"}
        if service == "trip"
        else {}
    )
    result = get(
        f"https://router.project-osrm.org/{service}/v1/driving/{coords}",
        overview="full",
        geometries="geojson",
        **options,
    )
    route = result[service + "s"][0]
    order = sorted(
        range(len(points)),
        key=lambda i: result["waypoints"][i].get("waypoint_index", i),
    )
    return dict(
        order=order,
        geometry=route["geometry"],
        km=round(route["distance"] / 1000, 2),
        minutes=round(route["duration"] / 60, 1),
    )
