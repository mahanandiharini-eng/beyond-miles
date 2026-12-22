"""Owner-only itinerary summaries. No background delivery."""

import json, re, os, httpx
from gemini import STORE as GEMINI_STORE, protect

STORE = GEMINI_STORE.with_name(".resend.key")


def connect(key, address):
    if not re.fullmatch(r"re_[A-Za-z0-9_-]{16,200}", key):
        return "Check the format of the replacement Resend key."
    if not re.fullmatch(r"[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}", address):
        return "Enter your Resend account email address."
    try:
        tmp = STORE.with_suffix(".pending.key")
        tmp.write_bytes(protect(json.dumps([key, address.lower()]).encode()))
        tmp.replace(STORE)
    except OSError:
        return "Windows could not save the settings."
    return "Saved locally. No email sent. Verify by requesting a summary from Reports."


def owner_key(email):
    if os.getenv("DISABLE_LOCAL_KEY") == "1":
        return None
    try:
        key, address = json.loads(protect(STORE.read_bytes(), True))
        return key if address == email.lower() else None
    except (OSError, ValueError, TypeError):
        return None


def send(key, email, p, activities, request_id):
    lines = [
        "Beyond Miles | Trip summary",
        f"{p['origin']} to {p['destination']}",
        f"{p['start']} - {p['end']}",
        "Suggested times only. Confirm travel arrangements separately.",
    ]
    for x in activities:
        lines.append(f"Day {x['day']}  {x['time']}  {x['title']}")
    response = httpx.post(
        "https://api.resend.com/emails",
        headers={
            "Authorization": "Bearer " + key,
            "Idempotency-Key": "summary-" + str(request_id),
        },
        json={
            "from": "Beyond Miles <onboarding@resend.dev>",
            "to": [email],
            "subject": "Your Beyond Miles itinerary",
            "text": "\n".join(lines),
        },
        timeout=12,
    )
    response.raise_for_status()
    return bool(response.json().get("id"))
