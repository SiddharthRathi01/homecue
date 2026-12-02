"""End to end with the real AI on a sample of the language cases: is the reply in the right language and script, is the card in that
language, and is the right guide entry used?  Run:  python scripts/run_language_e2e.py"""
import json
import re
import sys
import time
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.stdout.reconfigure(encoding="utf-8")
from homecue import agent  # noqa: E402

DEV = re.compile(r"[ऀ-ॿ]")
main = json.loads((ROOT / "tests" / "language_cases.json").read_text(encoding="utf-8"))["cases"][::3]
hold = json.loads((ROOT / "tests" / "language_holdout.json").read_text(encoding="utf-8"))["cases"][::2]
rows, bad, t_all = [], [], []
for text, want_lang, want_route, group in main + hold:
    t = time.time()
    r = agent.run_agent(text, [], None, today=date(2026, 12, 2))
    t_all.append(time.time() - t)
    got_dev = bool(DEV.search(r["reply"]))
    reply_ok = got_dev == (want_lang == "hi")
    diag = r["ui"].get("diagnosis") or {}
    card_ok = True
    if want_route and diag:
        card_ok = bool(DEV.search(diag.get("problem", ""))) == (want_lang == "hi")
    route_ok = True
    if want_route and want_route != "find_service":
        route_ok = diag.get("problem_id") == want_route
    ok = reply_ok and card_ok and route_ok and r["lang"] == want_lang
    rows.append(ok)
    if not ok:
        bad.append((text, want_lang, r["lang"], r["mode"], reply_ok, card_ok, route_ok, r["reply"][:90]))
n = len(rows)
print(f"{sum(rows)}/{n} fully right (reply language, card language, guide entry); median {sorted(t_all)[n // 2]:.1f}s; fallback answers: {sum(1 for b in bad if b[3] != 'ai')}")
for b in bad:
    print("MISS", b)
