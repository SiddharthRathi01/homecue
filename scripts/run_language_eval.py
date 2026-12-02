"""Scores how well HomeCue detects the language and picks the right guide entry on 78 Hindi, Roman-Hindi, speech-slip, English and
mixed phrasings. No AI is used: this is the instant route. Run:  python scripts/run_language_eval.py"""
import json
import sys
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.stdout.reconfigure(encoding="utf-8")
from homecue import agent, lang  # noqa: E402

CASES = sys.argv[1] if len(sys.argv) > 1 else "language_cases"
cases = json.loads((ROOT / "tests" / f"{CASES}.json").read_text(encoding="utf-8"))["cases"]
by = defaultdict(lambda: [0, 0, 0])   # group -> [cases, language ok, route ok]
bad = []
for text, want_lang, want_route, group in cases:
    r = agent.lookup(text, None, date(2026, 12, 2))
    got_route = (r["ui"].get("diagnosis") or {}).get("problem_id") if r["route"] == "diagnose_problem" else r["route"]
    ok_l, ok_r = lang.detect(text) == want_lang, got_route == want_route
    by[group][0] += 1; by[group][1] += ok_l; by[group][2] += ok_r
    if not (ok_l and ok_r):
        bad.append((group, text, want_lang, lang.detect(text), want_route, got_route))
n = len(cases)
print(f"{'group':12s} cases  language  guide-match")
for g, (c, a, b) in by.items():
    print(f"{g:12s} {c:5d}  {a:3d}/{c:<3d}   {b:3d}/{c:<3d}")
tl, tr = sum(v[1] for v in by.values()), sum(v[2] for v in by.values())
print(f"{'ALL':12s} {n:5d}  {tl:3d}/{n:<3d}   {tr:3d}/{n:<3d}   ({tl/n:.0%} language, {tr/n:.0%} guide match)")
for b in bad:
    print("MISS", b)
