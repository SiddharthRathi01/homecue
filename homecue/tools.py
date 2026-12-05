"""HomeCue's five tools. Everything that must be right (dates, safety advice, links) is fixed code reading the
knowledge base, so the AI model cannot invent it. The model only decides WHICH tool to use and explains the result."""
import calendar
import re
from datetime import date

from . import kb, textnorm

DUE_DAY = 10   # a task due in a month is shown on the 10th, a sensible reminder day


# ---------------------------------------------------------------- dates
def add_months(d, n):
    m = d.month - 1 + n
    y, m = d.year + m // 12, m % 12 + 1
    return date(y, m, min(d.day, calendar.monthrange(y, m)[1]))


def parse_month(s):
    """'2026-03' or '2026-03-15' or 'March 2026' -> date(2026, 3, 1); None when it cannot be read."""
    if not s:
        return None
    s = str(s).strip()
    m = re.match(r"^(\d{4})-(\d{1,2})", s)
    if m:
        y, mo = int(m.group(1)), int(m.group(2))
        return date(y, mo, 1) if 1 <= mo <= 12 and 2000 <= y <= 2100 else None
    names = {n.lower(): i for i, n in enumerate(calendar.month_name) if n}
    names.update({n.lower(): i for i, n in enumerate(calendar.month_abbr) if n})
    m = re.match(r"^([A-Za-z]+)\s+(\d{4})$", s)
    if m and m.group(1).lower() in names:
        return date(int(m.group(2)), names[m.group(1).lower()], 1)
    return None


# ---------------------------------------------------------------- services
def resolve_service(service_id, city=None):
    """Return {id, name, url, note, verified} for a service id; unknown ids fall back to the all-services page."""
    svcs = kb.services()
    s = svcs.get(service_id) or svcs["hub"]
    sid = service_id if service_id in svcs else "hub"
    url = s["url"]
    if city and s.get("city_urls"):
        url = s["city_urls"].get(str(city).strip().lower(), url)
    return {"id": sid, "name": s["name"], "url": url, "note": s.get("note"), "verified": bool(s.get("verified"))}


def _facts_for(sid):
    """Public facts (from Native's own pages) for Native services, so the AI can answer without inventing details."""
    if sid in ("native_purifier", "native_ro_range"):
        return {"facts_about": "Native RO water purifiers, as listed on Urban Company's Native page on 4 Dec 2026. Prices and features can change; say so and point to the page.",
                "facts": [{"model": m["model"], "as_listed": m["listing_title"], "details": m["description"]} for m in kb._load("uc_facts.json")["models"]]}
    if sid == "smart_locks":
        return {"facts_about": "Native smart locks, as listed on Urban Company's Native page on 4 Dec 2026.",
                "facts": [{"as_listed": m["listing_title"], "details": m["description"]} for m in kb._load("uc_facts.json")["smart_locks"]]}
    return {}


def extract_items(text):
    """Every appliance named in a sentence ("AC and geyser", "fridge, chimney and a water tank", "एसी और गीजर"), found by their names."""
    words = [_DEV.get(textnorm.canon(w), w) for w in re.findall(r"[a-z0-9/]+|[\u0900-\u097f]+", str(text).lower())]
    low = " " + " ".join(words) + " "
    return [it["id"] for it in kb.item_catalog() if any(f" {a} " in low for a in it["aliases"])]


def diagnose_for(pid, profile=None, city=None):
    """The full problem card for a problem the matcher has already chosen."""
    p = next((q for q in kb.problems() if q["id"] == pid), None)
    if not p:
        return None
    r = diagnose_problem(p["keywords"][0], None, profile, city)
    return r if r.get("problem_id") == pid else None


def find_service(query, city=None):
    """Tool 4: which Urban Company service page fits this need? Matches a service id, its synonyms, or a known home
    problem. Never invents a link; if nothing fits it returns the public all-services page."""
    svcs = kb.services()
    raw = str(query or "").strip().lower()
    if raw.replace(" ", "_") in svcs and raw.replace(" ", "_") != "hub":
        return {"found": True, "service": resolve_service(raw.replace(" ", "_"), city)}
    words = _tokens(raw)
    best, score = None, 0
    for sid, s in svcs.items():
        if sid == "hub":
            continue
        sc = 0
        for phrase in [s["name"], sid.replace("_", " ")] + list(s.get("aliases", [])):
            pt = _tokens(phrase)
            if pt and pt <= words:
                sc = max(sc, 2 * len(pt) + 1)
        if sc > score:
            best, score = sid, sc
    if not best:   # a described problem ("leaking pipe", "AC not cooling") maps to its service through the problem guide
        scored = sorted(((_score(p, raw), p) for p in kb.problems()), key=lambda x: -x[0])
        if scored and scored[0][0] > 0 and scored[0][1].get("service"):
            best = scored[0][1]["service"]
    if best:
        out = {"found": True, "service": resolve_service(best, city)}
        out.update(_facts_for(best))
        return out
    return {"found": False, "service": resolve_service("hub", city), "message": "No exact page; the all-services page lists everything."}


# ---------------------------------------------------------------- profile
TRAITS = ("flat", "house", "balcony", "pets", "kids", "tank")


def empty_profile():
    return {"items": [], "city": None, "home_type": None, "traits": [], "used": []}


def clean_profile(p):
    """Accepts whatever the browser sent and returns a safe, well-formed profile. A home can have several units of the same
    appliance (two ACs, three fans), each with its own room name and last-serviced month."""
    p = p if isinstance(p, dict) else {}
    items = []
    cat = {i["id"] for i in kb.item_catalog()}
    for it in (p.get("items") or [])[:40]:
        if isinstance(it, str):
            it = {"id": it}
        if not isinstance(it, dict):
            continue
        iid = it.get("id")
        if iid in cat:
            last = parse_month(it.get("last_serviced"))
            room = re.sub(r"\s+", " ", str(it.get("room") or "")).strip()[:30] or None
            items.append({"id": iid, "last_serviced": last.strftime("%Y-%m") if last else None, "room": room})
    city = str(p.get("city") or "").strip()[:40] or None
    home = str(p.get("home_type") or "").strip()[:30] or None
    traits = [t for t in TRAITS if t in (p.get("traits") or [])]
    ids = {e["id"] for e in kb._load("explore.json")["services"]}
    used = [u for u in dict.fromkeys(p.get("used") or []) if u in ids]
    return {"items": items, "city": city, "home_type": home, "traits": traits, "used": used}


def save_home_profile(profile, items=None, city=None, home_type=None, last_serviced=None):
    """Tool 1: turn what the customer said about their home into a saved profile."""
    prof = clean_profile(profile)
    ids, unknown = kb.normalize_items(items or [])
    present = {i["id"] for i in prof["items"]}
    for iid in ids:
        if iid not in present:
            prof["items"].append({"id": iid, "last_serviced": None, "room": None})
            present.add(iid)
    # last_serviced: [{"item": "ac", "when": "2026-03"}] or {"ac": "2026-03"}
    pairs = []
    if isinstance(last_serviced, dict):
        pairs = [(k, v) for k, v in last_serviced.items()]
    elif isinstance(last_serviced, list):
        pairs = [((x or {}).get("item"), (x or {}).get("when")) for x in last_serviced if isinstance(x, dict)]
    for name, when in pairs:
        got, _ = kb.normalize_items([name])
        d = parse_month(when)
        if got and d:
            for u in prof["items"]:
                if u["id"] == got[0] and not u.get("last_serviced"):
                    u["last_serviced"] = d.strftime("%Y-%m")
    if city:
        prof["city"] = str(city).strip()[:40]
    if home_type:
        prof["home_type"] = str(home_type).strip()[:30]
    prof["items"] = prof["items"][:40]
    labels = [kb.maintenance()["items"][i["id"]]["label"] for i in prof["items"]]
    return {"profile": prof, "saved": labels, "not_recognised": unknown,
            "message": "Saved. Basics like electricals, plumbing, pest control and deep cleaning are always included in the plan."}


# ---------------------------------------------------------------- care plan
def _task_defs(profile):
    """All (task, item_label, last_serviced, item_id, unit_index, room) tuples that apply to this home."""
    m = kb.maintenance()
    out = []
    for idx, it in enumerate(profile["items"]):
        spec = m["items"][it["id"]]
        for t in spec["tasks"]:
            out.append((t, spec["label"], it.get("last_serviced"), it["id"], idx, it.get("room")))
    for key, spec in m["basics"].items():
        if key.startswith("_"):
            continue
        for t in spec["tasks"]:
            out.append((t, spec["label"], None, key, None, None))
    return out


def _next_pref_date(start, prefs):
    """First DUE_DAY of a preferred month on or after `start` (a date)."""
    for k in range(0, 25):
        d = add_months(date(start.year, start.month, 1), k)
        cand = date(d.year, d.month, DUE_DAY)
        if d.month in prefs and cand >= start.replace(day=1):
            return cand if cand >= start else start
    return start


def _occurrences(task, last_iso, today, horizon_end):
    every = task["every_months"]
    prefs = task.get("preferred_months") or []
    last = parse_month(last_iso)
    status = "scheduled"
    if last:
        earliest = add_months(last, max(every - 2, 1)) if every >= 4 else add_months(last, every)
        if add_months(last, every) <= today:
            status = "overdue"
            first = today
        else:
            first = max(earliest, today)
    else:
        status = "no_record"
        first = today if prefs else add_months(today.replace(day=1), 1)
    due = _next_pref_date(first, prefs) if prefs else (first if status == "overdue" else date(first.year, first.month, DUE_DAY))
    if due < today:
        due = today
    out, n = [], 0
    cap = 3 if (task["kind"] == "diy" and every < 4) else 12
    while due <= horizon_end and n < cap:
        out.append((due, status if n == 0 else "scheduled"))
        nxt = add_months(due, every)
        due = _next_pref_date(nxt, prefs) if prefs else date(nxt.year, nxt.month, DUE_DAY)
        n += 1
    return out


def _months_since(last_iso, today):
    d = parse_month(last_iso)
    return None if not d else (today.year - d.year) * 12 + (today.month - d.month)


_CUE_ICON = {"electrician": "electrical", "plumbing": "plumbing", "pest_control": "pest", "home_cleaning": "cleaning", "painting": "walls"}


def next_90(prof, items, today, window_days=105, cap=3):
    """The short list for the next three months: what is known to be due, then seasonal cues for what the home has, then jobs whose last
    date is not known. At most `cap`, each with a plain reason. Same shape as a plan item."""
    from datetime import timedelta
    end = today + timedelta(days=window_days)
    in_window = {(today + timedelta(days=k)).month for k in range(0, window_days + 1, 7)} | {end.month}
    have = {}
    for u in prof["items"]:
        have.setdefault(u["id"], []).append(u)
    labels = {i["id"]: i["label"] for i in kb.item_catalog()}
    tiers = []
    for i in items:
        if date.fromisoformat(i["due"]) > end:
            continue
        tier = 0 if (i["status"] == "overdue" and i["kind"] == "pro") else 1 if i["status"] == "scheduled" else 4
        tiers.append((tier, i["due"], i))
    for c in kb._load("seasons.json")["cues"]:
        if not (set(c["months"]) & in_window):
            continue
        units = have.get(c["applies"], []) if c["applies"] != "always" else []
        if c["applies"] != "always":
            if not units:
                continue
            n = c.get("skip_if_serviced_within_months") or 0
            if n and all((_months_since(u.get("last_serviced"), today) is not None and _months_since(u.get("last_serviced"), today) < n) for u in units):
                continue
        now_in = today.month in c["months"]
        month = next((m for m in c["months"] if m in in_window), c["months"][0])
        year = today.year if (month >= today.month or now_in) else today.year + 1
        due = today if now_in else date(year, month, 10)
        key = c["applies"] if c["applies"] != "always" else _CUE_ICON.get(c.get("service") or "", "cleaning")
        item = {"id": "cue_" + c["id"], "task_id": "cue_" + c["id"], "item_id": key, "units": [], "item": labels.get(c["applies"], "Your home"), "title": c["title"], "detail": c["detail"],
                "kind": c["kind"], "due": due.isoformat(), "month": c["when"], "status": "season", "basis": c["basis"],
                "service": resolve_service(c["service"], prof.get("city")) if c.get("service") else None, "every_months": None}
        tiers.append((2 if now_in else 3, due.isoformat(), item))
    tiers.sort(key=lambda t: (t[0], t[1]))
    out, seen, later, paid_cues = [], set(), [], 0

    def take(i):
        k = ((i["service"] or {}).get("id"), i["kind"], i["item_id"] if not i["service"] else None)
        if k in seen:
            return False
        seen.add(k)
        out.append(i)
        return True

    for _, _, i in tiers:   # at most two seasonal cues that point to a paid service, so the list is a mix and never a sales list
        if len(out) >= cap:
            break
        if i["status"] == "season" and i["kind"] == "pro":
            if paid_cues >= 2:
                later.append(i)
                continue
            if take(i):
                paid_cues += 1
        else:
            take(i)
    for i in later:
        if len(out) < cap:
            take(i)
    return out


def explore(prof, soon, lang="en", cap=4):
    """'Not tried yet': home services the customer has not marked as used, for awareness. Matching home facts come first and add a plain
    'You mentioned ...' line. Never urgent, never more than `cap`. Services already in the next-3-months list are left out."""
    data = kb._load("explore.json")
    traits = set(prof.get("traits") or []) | ({"tank"} if any(u["id"] == "water_tank" for u in prof["items"]) else set())
    used = set(prof.get("used") or [])
    shown = {(i.get("service") or {}).get("id") for i in soon}
    names = data["traits"]
    out = []
    for pos, e in enumerate(data["services"]):
        if e["id"] in used or e["service"] in shown or any(r not in traits for r in e.get("requires", [])):
            continue
        hit = [t for t in e["traits"] if t in traits]
        out.append((-len(hit), pos, e, hit))
    out.sort(key=lambda x: (x[0], x[1]))
    res = []
    for _, _, e, hit in out[:cap]:
        tr = e["hi"] if lang == "hi" else e
        because = ""
        if hit:
            lst = ", ".join(names[t]["hi" if lang == "hi" else "en"] for t in hit)
            because = data["because"]["hi" if lang == "hi" else "en"].format(list=lst)
        res.append({"id": e["id"], "title": tr["title"], "what": tr["what"], "because": because, "icon": e["icon"],
                    "service": resolve_service(e["service"], prof.get("city"))})
    return res


# ---------------------------------------------------------------- a pasted booking confirmation
_SERVICE_TO_ITEM = {"ac": "ac", "geyser": "geyser", "water_purifier": "ro", "refrigerator": "refrigerator", "washing_machine": "washing_machine",
                    "chimney": "chimney", "water_tank_cleaning": "water_tank", "painting": "walls", "sofa_cleaning": "sofa", "air_cooler": "air_cooler",
                    "gas_stove": "gas_stove"}
_MON = {n.lower(): i for i, n in enumerate(calendar.month_name) if n}
_MON.update({n.lower(): i for i, n in enumerate(calendar.month_abbr) if n})
_MON["sept"] = 9
_MN = r"(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
_DATE_PATTERNS = [
    (re.compile(r"\b(\d{4})-(\d{1,2})-(\d{1,2})\b"), lambda m: (int(m[1]), int(m[2]), int(m[3]))),
    (re.compile(r"\b(\d{1,2})(?:st|nd|rd|th)?[\s,.\-]*" + _MN + r"[\s,.\-]*(\d{4})\b", re.I), lambda m: (int(m[3]), _MON[m[2].lower()], int(m[1]))),
    (re.compile(_MN + r"\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b", re.I), lambda m: (int(m[3]), _MON[m[1].lower()], int(m[2]))),
    (re.compile(r"\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4}|\d{2})\b"), lambda m: ((int(m[3]) + 2000 if int(m[3]) < 100 else int(m[3])), int(m[2]), int(m[1]))),
    (re.compile(r"\b(\d{1,2})(?:st|nd|rd|th)?\s+" + _MN + r"\b(?![\s,.\-]*\d)", re.I), lambda m: (None, _MON[m[2].lower()], int(m[1]))),
    (re.compile(_MN + r"\s+(\d{1,2})(?:st|nd|rd|th)?\b(?![,\s]*\d{2,4}\b)", re.I), lambda m: (None, _MON[m[1].lower()], int(m[2]))),
]


def parse_booking(text, today=None):
    """Reads a booking confirmation the customer pasted: which service and when. Fixed rules, no AI, nothing stored. The customer
    confirms the result before anything is added. Returns {found, service, item_id, month, used_id, future}."""
    today = today or date.today()
    raw = str(text or "")[:4000]
    words = _tokens(raw.lower())
    best, score = None, 0
    for sid, sv in kb.services().items():
        if sid in ("hub", "native_purifier"):
            continue
        for phrase in [sv["name"], sid.replace("_", " ")] + list(sv.get("aliases", [])):
            pt = _tokens(phrase)
            if pt and pt <= words and 2 * len(pt) + 1 > score:
                best, score = sid, 2 * len(pt) + 1
    found, past, future = [], [], []
    for rx, conv in _DATE_PATTERNS:
        for m in rx.finditer(raw):
            try:
                y, mo, d = conv(m)
                if y is None:
                    y = today.year
                    if date(y, mo, d) > today:
                        y -= 1
                found.append(date(y, mo, d))
            except (ValueError, KeyError):
                continue
    for d in found:
        (future if d > today else past).append(d)
    when = max(past) if past else None
    ids = {e["id"] for e in kb._load("explore.json")["services"]}
    return {"found": bool(best), "service": resolve_service(best) if best else None, "item_id": _SERVICE_TO_ITEM.get(best),
            "month": when.strftime("%Y-%m") if when else None, "date": when.isoformat() if when else None,
            "used_id": best if best in ids else None, "future": bool(future and not past)}


def build_care_plan(profile, today=None, horizon_months=12):
    """Tool 2: a dated care plan from the care guide. Fixed rules, no AI, so the dates cannot be invented.
    Units of the same appliance that are due in the same month share one card (for example "Air conditioner (Bedroom, Hall)")."""
    today = today or date.today()
    prof = clean_profile(profile)
    horizon_end = add_months(today, max(1, min(int(horizon_months or 12), 24)))
    groups = {}
    for task, label, last, key, idx, room in _task_defs(prof):
        for due, status in _occurrences(task, last, today, horizon_end):
            g = groups.setdefault((task["id"], due), {"task": task, "label": label, "key": key, "due": due, "units": [], "rooms": [], "statuses": []})
            if idx is not None:
                g["units"].append(idx)
            if room:
                g["rooms"].append(room)
            g["statuses"].append(status)
    items = []
    for g in groups.values():
        task, due, n = g["task"], g["due"], len(g["units"])
        text = g["label"] + (f" ({', '.join(g['rooms'])})" if g["rooms"] else (f" \u00d7{n}" if n > 1 else ""))
        status = "overdue" if "overdue" in g["statuses"] else "no_record" if "no_record" in g["statuses"] else "scheduled"
        svc = resolve_service(task["service"], prof.get("city")) if task.get("service") else None
        items.append({
            "id": f"{task['id']}_{due.strftime('%Y%m')}", "task_id": task["id"], "item_id": g["key"], "units": g["units"], "item": text, "title": task["title"],
            "detail": task["detail"], "kind": task["kind"], "due": due.isoformat(), "month": due.strftime("%b %Y"),
            "status": status, "basis": task["basis"], "service": svc, "every_months": task.get("every_months"),
        })
    items.sort(key=lambda x: (x["due"], 0 if x["kind"] == "pro" else 1, x["title"]))
    pro = [i for i in items if i["kind"] == "pro"]
    soon = next_90(prof, items, today)
    return {"profile": prof, "today": today.isoformat(), "items": items, "soon": soon, "explore": explore(prof, soon),
            "summary": {"total": len(items), "pro_jobs": len(pro), "diy": len(items) - len(pro),
                        "due_now": sum(1 for i in items if i["status"] == "overdue" and i["kind"] == "pro"),
                        "unknown": sum(1 for i in items if i["status"] == "no_record" and i["kind"] == "pro"), "soon": len(soon),
                        "overdue_or_no_record": sum(1 for i in items if i["status"] in ("overdue", "no_record") and i["kind"] == "pro")}}


def plan_digest(plan, limit=8):
    """A short version of the plan for the AI model to talk about (the full plan goes to the screen)."""
    pro_first = sorted(plan["items"], key=lambda x: (x["due"], 0 if x["kind"] == "pro" else 1))[:limit]
    return {"total_items": plan["summary"]["total"], "pro_jobs": plan["summary"]["pro_jobs"],
            "next": [{"when": i["month"], "what": i["title"], "item": i["item"], "kind": i["kind"], "status": {"no_record": "date not known", "scheduled": "scheduled", "overdue": "overdue"}.get(i["status"], i["status"]),
                      "service": (i["service"] or {}).get("name"), "url": (i["service"] or {}).get("url")} for i in pro_first]}


# ---------------------------------------------------------------- problems
_STOP = {"my", "is", "the", "a", "an", "are", "was", "it", "its", "in", "on", "of", "from", "to", "i", "me", "there", "has", "have", "been",
         "getting", "very", "so", "our", "we", "at", "and", "with", "what", "do", "need", "help", "please", "some", "some", "this", "that", "am", "be"}


# Devanagari names of appliances, mapped to the Roman words the guide uses, so "AC चालू नहीं" and "एसी चालू नहीं" match alike
_DEV = {textnorm.canon(k): v for k, v in {"एसी": "ac", "आरओ": "ro", "गीजर": "geyser", "फ्रिज": "fridge", "फ्रीज": "fridge", "एमसीबी": "mcb", "चिमनी": "chimney", "माइक्रोवेव": "microwave", "वाशिंग": "washing", "वॉशिंग": "washing", "मशीन": "machine", "पंखा": "fan", "टीवी": "tv"}.items()}


def _stem(w):
    if len(w) > 4:
        for suf in ("ing", "ed", "es", "s", "e"):
            if w.endswith(suf) and len(w) - len(suf) >= 3:
                w = w[: -len(suf)]
                break
    if len(w) > 3 and w[-1] == w[-2] and w[-1] not in "aeiou":   # dripp -> drip, spinn -> spin
        w = w[:-1]
    return w


def _tokens(s):
    """Lower-case words without filler words, stemmed, so 'my geyser is making a noise' matches 'geyser making noise'
    and 'shakes' matches 'shaking'."""
    out = set()
    for w in re.findall(r"[a-z0-9\u0900-\u097F]+", textnorm.pre(s).lower()):
        if w in _STOP:
            continue
        c = textnorm.canon(w)
        if c in _DEV:
            c = textnorm.canon_roman(_DEV[c])
        out.add(_stem(c))
    return out


def _has(tok, words):
    """A keyword word is found when the customer's word is the same, or one is the start of the other: tapak / tapakta,
    चिंति / चिंतिया. Very short words must match exactly."""
    if tok in words:
        return True
    n = 3 if any("\u0900" <= c <= "\u097f" for c in tok) else 4
    return len(tok) >= n and any(len(w) >= n and (w.startswith(tok) or tok.startswith(w)) for w in words)


def _score(problem, text):
    """How well the customer's words match a problem. A keyword counts when all its words appear, in any order."""
    words = _tokens(text)
    s = 0
    for kw in problem["keywords"]:
        kt = _tokens(kw)
        if kt and all(_has(t, words) for t in kt):
            s += 2 * len(kt) + 1
    return s


def diagnose_problem(symptom, item=None, profile=None, city=None):
    """Tool 3: look the symptom up in the problem guide. Returns causes, safe first steps, urgency and the right
    service. `recommendation` is decided here, in code, so HomeCue never pushes a service that is not needed."""
    text = f"{symptom or ''} {item or ''}"
    scored = sorted(((_score(p, text), p) for p in kb.problems()), key=lambda x: -x[0])
    scored = [(s, p) for s, p in scored if s > 0]
    if not scored:
        return {"matched": False, "message": "No close match in the problem guide. Ask the customer one short question about what is happening (which item, what they see, hear or smell)."}
    # a safety problem always wins when it matches at all
    safety_hits = [(s, p) for s, p in scored if p.get("safety") and p["urgency"] == "now"]
    best = safety_hits[0] if safety_hits else scored[0]
    p = best[1]
    others = [q["title"] for _, q in scored if q["id"] != p["id"]][:2]
    if p["urgency"] == "now" and p.get("safety"):
        rec = "safety_first"
    elif p["urgency"] == "now":
        rec = "book_professional_now"
    elif p["urgency"] == "soon":
        rec = "try_first_then_book_if_it_persists"
    else:
        rec = "try_first_no_booking_needed_yet"
    svc = resolve_service(p["service"], city) if p.get("service") else None
    out = {"matched": True, "problem_id": p["id"], "problem": p["title"], "likely_causes": p["causes"], "safe_things_to_try_first": p["try_first"],
           "urgency": p["urgency"], "safety_issue": bool(p.get("safety")), "call_a_professional_when": p["call_pro_when"],
           "recommendation": rec, "service": svc, "also_possible": others}
    if p.get("service_note"):
        out["service_note"] = p["service_note"]
    return out


# ---------------------------------------------------------------- reminders
def create_reminders(profile, today=None, task_ids=None):
    """Tool 5: tell the screen to offer a calendar file (.ics) for the care plan. The file is made in the customer's
    own browser and saved to their own calendar; HomeCue never sends a message or reminder itself."""
    plan = build_care_plan(profile, today)
    items = plan["items"]
    if task_ids:
        wanted = set(task_ids)
        items = [i for i in items if i["task_id"] in wanted or i["id"] in wanted]
    return {"action": "offer_calendar_file", "reminders": len(items),
            "message": "A calendar file with these reminders is ready for the customer to save to their own phone calendar.",
            "item_ids": [i["id"] for i in items]}


# ---------------------------------------------------------------- emergencies
# Safety must not depend on the AI or on exact wording, so these broad patterns run first on every message.
_GAS = re.compile(r"(gas|lpg|cylinder|rasoi gas)\W+(\w+\W+){0,4}(smell|leak|odou?r|badbu|boo)|(smell|leak|odou?r|badbu)\W+(\w+\W+){0,4}(gas|lpg|cylinder)", re.I)
_ELEC = re.compile(r"(spark|sparking|chingari|short circuit|electric shock|got a shock|shock from|jhatka|current laga)|"
                   r"(burning|burnt|jalne|jal raha|smoke|smoking|dhuan|hot)\W+(\w+\W+){0,4}(smell|socket|switch|wire|wiring|board|plug|mcb|odou?r|badbu)|"
                   r"(socket|switch|wire|wiring|board|plug|mcb)\W+(\w+\W+){0,4}(burning|burnt|smoking|hot|spark)", re.I)


# Hindi (Devanagari) versions of the two emergencies: any gas word with any smell or leak word, or any spark or shock word
_GAS_HI = re.compile(r"(\u0917\u0948\u0938|\u0938\u093f\u0932\u0947\u0902\u0921\u0930|\u0938\u093f\u0932\u093f\u0902\u0921\u0930|\u090f\u0932\u092a\u0940\u091c\u0940)[\s\S]{0,25}(\u092c\u0926\u094d?\u092c[\u0942\u0941]?|\u0917[\u0902\u0928\u094d]+\u0927|\u0932\u0940\u0915|\u092e\u0939\u0915|\u0930\u093f\u0938)")
_ELEC_HI = re.compile(r"(\u091a\u093f\u0902\u0917\u093e\u0930\u0940|\u0915\u0930\u0902\u091f|\u091d\u091f\u0915\u093e|\u0936\u0949\u0930\u094d\u091f \u0938\u0930\u094d\u0915\u093f\u091f)|(\u091c\u0932\u0928\u0947|\u091c\u0932 \u0930\u0939\u093e|\u0927\u0941\u0906\u0902)[\s\S]{0,25}(\u0938\u094d\u0935\u093f\u091a|\u0938\u0949\u0915\u0947\u091f|\u0924\u093e\u0930|\u092c\u094b\u0930\u094d\u0921|\u092a\u094d\u0932\u0917|\u090f\u092e\u0938\u0940\u092c\u0940|\u092c\u0926\u092c\u0942)")


def emergency_problem(text, profile=None, city=None):
    """Returns the diagnose result for a gas or electrical emergency found in the text, else None."""
    pid = "gas_smell" if (_GAS.search(text or "") or _GAS_HI.search(text or "")) else "electrical_danger" if (_ELEC.search(text or "") or _ELEC_HI.search(text or "")) else None
    if not pid:
        return None
    p = next(p for p in kb.problems() if p["id"] == pid)
    svc = resolve_service(p["service"], city) if p.get("service") else None
    out = {"matched": True, "problem_id": p["id"], "problem": p["title"], "likely_causes": p["causes"], "safe_things_to_try_first": p["try_first"], "urgency": "now",
           "safety_issue": True, "call_a_professional_when": p["call_pro_when"], "recommendation": "safety_first", "service": svc, "also_possible": []}
    if p.get("service_note"):
        out["service_note"] = p["service_note"]
    return out
