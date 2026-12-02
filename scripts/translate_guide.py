"""One-off: drafts Hindi (Devanagari) and Hinglish (Hindi in Roman letters) versions of the problem guide and the plan tasks
with the AI model, and saves them to data/i18n.json. The safety entries are then checked by hand.
Run:  python scripts/translate_guide.py"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.stdout.reconfigure(encoding="utf-8")
from homecue import llm  # noqa: E402

problems = json.loads((ROOT / "data" / "problems.json").read_text(encoding="utf-8"))["problems"]
maint = json.loads((ROOT / "data" / "maintenance.json").read_text(encoding="utf-8"))
tasks = []
for spec in list(maint["items"].values()) + [v for k, v in maint["basics"].items() if not k.startswith("_")]:
    tasks += spec["tasks"]

LANG = {
    "hi": "Hindi in Devanagari script, simple everyday spoken Hindi that an urban Indian household uses (keep common English words such as AC, MCB, RO, geyser, filter, switch, plumber, electrician, Urban Company in the way people say them, written in Devanagari where natural)",
    "hing": "Hinglish: Hindi written in Roman (English) letters, the way urban Indians type to each other on WhatsApp (for example 'AC ka filter saaf karein'); keep common English words as they are",
}


def translate(kind, item, lang):
    if kind == "problem":
        src = {"title": item["title"], "causes": item["causes"], "try_first": item["try_first"], "call_pro_when": item["call_pro_when"]}
        if item.get("service_note"):
            src["service_note"] = item["service_note"]
    else:
        src = {"title": item["title"], "detail": item["detail"], "basis": item["basis"]}
    prompt = ("Translate the values of this JSON into " + LANG[lang] + ". Rules: keep the same JSON keys and the same number of list items; "
              "keep the meaning exactly, especially safety steps; short plain sentences; keep numbers, '112' and brand names; do not add or remove advice. "
              "Reply with the JSON only.\n\n" + json.dumps(src, ensure_ascii=False))
    for attempt in range(3):
        try:
            r = llm.chat([{"role": "user", "content": prompt}], max_tokens=1100, temperature=0.1)
            txt = (r["message"].get("content") or "").strip()
            txt = txt[txt.index("{"): txt.rindex("}") + 1]
            out = json.loads(txt)
            for k, v in src.items():
                if k not in out or (isinstance(v, list) and (not isinstance(out[k], list) or len(out[k]) != len(v))):
                    raise ValueError("shape")
            return out, r.get("neurons", 0)
        except Exception as e:  # noqa: BLE001
            err = e
    raise RuntimeError(f"{kind} {item.get('id')} {lang}: {err}")


jobs = [("problem", p["id"], p, l) for p in problems for l in LANG] + [("task", t["id"], t, l) for t in tasks for l in LANG]
res = {"hi": {"problems": {}, "tasks": {}}, "hing": {"problems": {}, "tasks": {}}}
total = 0.0


def run(j):
    kind, iid, item, lang = j
    out, n = translate(kind, item, lang)
    return kind, iid, lang, out, n


with ThreadPoolExecutor(4) as ex:
    for kind, iid, lang, out, n in ex.map(run, jobs):
        res[lang]["problems" if kind == "problem" else "tasks"][iid] = out
        total += n
print("translated", len(jobs), "items,", round(total), "neurons")
(ROOT / "data" / "i18n.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
print("saved data/i18n.json")
