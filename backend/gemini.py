"""Shared provider configuration. Windows credentials stay outside the web API."""

import os, sys, ctypes, json
from pathlib import Path
from ctypes import wintypes

STORE = Path(__file__).resolve().with_name(".gemini.key")
DEFAULT_MODEL = "gemini-3.1-flash-lite"


class Blob(ctypes.Structure):
    _fields_ = [("length", wintypes.DWORD), ("pointer", ctypes.c_void_p)]


def protect(data, decrypt=False):
    if sys.platform != "win32":
        raise OSError("Requires Windows")
    buf = ctypes.create_string_buffer(data)
    source = Blob(len(data), ctypes.addressof(buf))
    dest = Blob()
    crypt = ctypes.windll.crypt32
    fn = crypt.CryptUnprotectData if decrypt else crypt.CryptProtectData
    if not fn(ctypes.byref(source), None, None, None, None, 1, ctypes.byref(dest)):
        raise OSError("Windows credential storage unavailable")
    try:
        return ctypes.string_at(dest.pointer, dest.length)
    finally:
        ctypes.windll.kernel32.LocalFree(ctypes.c_void_p(dest.pointer))


def store(key, model):
    temp = STORE.with_suffix(".pending.key")
    temp.write_bytes(protect(json.dumps([key, model]).encode()))
    temp.replace(STORE)


def credentials():
    if os.getenv("GEMINI_API_KEY", "").strip():
        return os.environ["GEMINI_API_KEY"].strip(), os.getenv(
            "GEMINI_MODEL", ""
        ).strip() or DEFAULT_MODEL
    if os.getenv("DISABLE_LOCAL_KEY") == "1":
        return "", DEFAULT_MODEL
    try:
        key, model = json.loads(protect(STORE.read_bytes(), True))
        return key, model
    except (OSError, ValueError, TypeError):
        return "", DEFAULT_MODEL


def enabled():
    return bool(credentials()[0])


def client(key):
    if not key:
        raise ValueError("Setup required")
    from google import genai

    return genai.Client(
        api_key=key, http_options={"timeout": 14000, "retry_options": {"attempts": 1}}
    )


def check(key, model):
    with client(key) as c:
        result = c.models.generate_content(
            model=model,
            contents="Return the word ready.",
            config={
                "response_mime_type": "application/json",
                "response_schema": {
                    "type": "OBJECT",
                    "properties": {"status": {"type": "STRING"}},
                    "required": ["status"],
                },
            },
        )
        if not json.loads(result.text).get("status"):
            raise ValueError()


def message(exc):
    code = getattr(exc, "code", None)
    return {
        400: "Gemini rejected the key or request. Verify your key and model.",
        401: "Gemini did not accept this key.",
        403: "Gemini access denied. Check key permissions and region.",
        404: "This model is unavailable for your project.",
        429: "Gemini quota reached. Try again later or use the local planner.",
        503: "Gemini is busy. Retry later.",
    }.get(
        code,
        "Could not get a valid Gemini response. Check your connection or use the local planner.",
    )
