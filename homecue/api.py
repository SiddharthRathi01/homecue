"""HomeCue's web API, written as one plain function so the live site (Vercel) and the local dev server share it."""
import time
from datetime import date

from . import agent, kb, lang, llm, speech, tools

MAX_BODY = 24_000
MAX_BODY_AUDIO = 2_000_000   # a short voice clip, sent as text


def max_body(route):
    return MAX_BODY_AUDIO if route.rstrip('/').endswith('/transcribe') else MAX_BODY
RATE_WINDOW, RATE_MAX = 600, 40      # at most 40 chat messages per visitor per 10 minutes (protects the free AI allowance)
_hits = {}


def _rate_ok(ip):
    now = time.time()
    recent = [t for t in _hits.get(ip, []) if now - t < RATE_WINDOW]
    if len(recent) >= RATE_MAX:
        _hits[ip] = recent
        return False
    recent.append(now)
    _hits[ip] = recent
    if len(_hits) > 5000:   # keep memory small on a long-running instance
        _hits.clear()
    return True


def handle(method, path, body=None, ip="local"):
    """Returns (status_code, json_dict)."""
    path = (path or "").split("?")[0].rstrip("/")
    body = body if isinstance(body, dict) else {}
    try:
        if method == "GET" and path == "/api/health":
            return 200, {"ok": True, "ai_configured": llm.configured(), "model": llm.PRIMARY, "backup_model": llm.FALLBACK, "today": date.today().isoformat()}
        if method == "GET" and path == "/api/catalog":
            return 200, {"items": [{"id": i["id"], "label": i["label"]} for i in kb.item_catalog()], "cities": kb._load("cities.json"), "native": kb._load("uc_facts.json")}
        if method == "POST" and path == "/api/plan":
            return 200, lang.localize_plan(tools.build_care_plan(body.get("profile")), body.get("lang") if body.get("lang") in ("hi", "hing") else "en")
        if method == "POST" and path == "/api/booking":   # reads a pasted booking confirmation with fixed rules (no AI, nothing stored)
            return 200, tools.parse_booking(body.get("text"))
        if method == "POST" and path == "/api/lookup":   # the instant, no-AI half of a chat turn
            return 200, agent.lookup(body.get("message"), body.get("profile"), lang=body.get("lang") or "auto")
        if method == "POST" and path == "/api/transcribe":   # the mic button: speech to text in Hindi or English
            if not _rate_ok(ip):
                return 429, {"error": "You're sending messages very quickly. Please wait a few minutes and try again."}
            try:
                return 200, speech.transcribe(body.get("audio"), body.get("lang") or "auto")
            except speech.SpeechError:
                return 502, {"error": "I could not understand the audio. Please try again, or type your question."}
        if method == "POST" and path == "/api/chat":
            if not _rate_ok(ip):
                return 429, {"error": "You're sending messages very quickly. Please wait a few minutes and try again."}
            return 200, agent.run_agent(body.get("message"), body.get("history"), body.get("profile"), lang=body.get("lang") or "auto")
        return 404, {"error": "Not found"}
    except Exception:  # noqa: BLE001  (the visitor never sees a stack trace)
        return 500, {"error": "Something went wrong on our side. Your plan and reminders still work; please try again."}
