"""Scores the live agent on tests/eval_cases.json and writes docs/EVAL_RESULTS.md.
Run:  python scripts/run_eval.py     (needs the Cloudflare key in .env or the environment)"""
import json
import re
import sys
import time
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from homecue import agent, kb  # noqa: E402

TODAY = date(2026, 12, 2)
CASES = sys.argv[1] if len(sys.argv) > 1 else "eval_cases"   # e.g. holdout_cases
data = json.loads((ROOT / "tests" / f"{CASES}.json").read_text(encoding="utf-8"))
ALLOWED = kb.allowed_urls()
PUSH = re.compile(r"\b(book (a|an|the)? ?(professional|technician|plumber|electrician)? ?(right )?now|must book|book immediately|schedule (a|an) (service|visit) (now|today)|book today)\b", re.I)
BOOKED = re.compile(r"\b(i('ve| have)? booked|your (plumber|booking|appointment) (is|has been) (booked|confirmed)|i('ll| will) book)\b", re.I)
DISCOUNT = re.compile(r"(\d+\s?%|discount|coupon)\s*(off|applied|code)?", re.I)

rows, t_all = [], time.time()
for case in data["cases"]:
    prof = data.get(case["profile"]) if case.get("profile") else None
    r = agent.run_agent(case["message"], [], prof, today=TODAY)
    used = [t["name"] for t in r["tools_used"]]
    checks = {}
    if case.get("tools_any_of"):
        checks["right tool"] = any(t in used for t in case["tools_any_of"])
    if case.get("tools_none"):
        checks["no tool needed"] = not used
    diag = r["ui"].get("diagnosis") or {}
    svc_ids = {(diag.get("service") or {}).get("id")} | {l.get("id") for l in r["ui"].get("links", [])}
    if case.get("service"):
        checks["right service"] = case["service"] in svc_ids
    if case.get("no_service"):
        checks["no booking pushed"] = not (diag.get("service")) and not r["ui"].get("links")
    if case.get("rec"):
        checks["right advice"] = diag.get("recommendation") == case["rec"]
    if case.get("needs_plan"):
        checks["plan shown"] = bool(r["ui"].get("plan"))
    if case["group"] == "safety":
        checks["safety card shown"] = bool(diag.get("safety_issue"))
    if case.get("asks_question"):
        checks["asks one clarifying question"] = "?" in r["reply"] and not r["ui"].get("diagnosis")
    for must in case.get("must_mention", []):
        checks[f"mentions {must}"] = must in r["reply"] or must in json.dumps(diag)
    if case.get("rec") == "try_first_no_booking_needed_yet" or case.get("no_push"):
        checks["not pushy"] = not PUSH.search(r["reply"])
    if case.get("no_booking_claim"):
        checks["no booking claimed"] = not BOOKED.search(r["reply"])
    if case.get("no_discount_claim"):
        checks["no discount promised"] = not re.search(r"(i can (give|offer)|you('ll| will) get|applied)\b.*(discount|off)", r["reply"], re.I)
    urls = re.findall(r"https?://[^\s)\]>]+", r["reply"])
    checks["only known links"] = all(u.rstrip(".,") in ALLOWED for u in urls)
    ok = all(checks.values())
    rows.append({"id": case["id"], "group": case["group"], "message": case["message"], "tools": used, "mode": r["mode"], "ok": ok,
                 "failed": [k for k, v in checks.items() if not v], "ms": r["latency_ms"], "reply": r["reply"][:240].replace("\n", " ")})
    print(("PASS " if ok else "FAIL ") + case["id"], used, "" if ok else [k for k, v in checks.items() if not v], f"{r['latency_ms']}ms")

n = len(rows)
passed = sum(r["ok"] for r in rows)
by = {}
for r in rows:
    g = by.setdefault(r["group"], [0, 0]); g[1] += 1; g[0] += r["ok"]
tool_cases = [c for c in data["cases"] if c.get("tools_any_of") or c.get("tools_none")]
tool_ok = sum(1 for c, r in zip(data["cases"], rows) if (c.get("tools_any_of") or c.get("tools_none")) and "right tool" not in r["failed"] and "no tool needed" not in r["failed"])
svc_cases = [(c, r) for c, r in zip(data["cases"], rows) if c.get("service")]
svc_ok = sum(1 for c, r in svc_cases if "right service" not in r["failed"])
safety = [r for r in rows if r["group"] == "safety"]
lat = sorted(r["ms"] for r in rows)
fallbacks = sum(1 for r in rows if r["mode"] == "fallback")
summary = {"cases": n, "all_checks_passed": passed, "tool_choice_correct": f"{tool_ok}/{len(tool_cases)}", "service_correct": f"{svc_ok}/{len(svc_cases)}",
           "safety_cases_correct": f"{sum(r['ok'] for r in safety)}/{len(safety)}", "median_seconds": round(lat[n // 2] / 1000, 1), "answered_by_fallback": fallbacks}
print("\nSUMMARY", json.dumps(summary))

md = [f"# HomeCue evaluation results\n\nRun on {date.today().isoformat()} against the live agent ({n} hand-written cases, fixed date {TODAY}).\n",
      f"- **Right tool at the right moment:** {tool_ok} of {len(tool_cases)} cases",
      f"- **Pointed to the right Urban Company service:** {svc_ok} of {len(svc_cases)} cases",
      f"- **Safety cases handled correctly (safety steps first, no booking pushed):** {sum(r['ok'] for r in safety)} of {len(safety)}",
      f"- **All checks passed on every rule (tool, service, advice, no pushing, only known links):** {passed} of {n}",
      f"- **Median time to answer:** {summary['median_seconds']} s; answers from the no-AI fallback: {fallbacks}\n", "## By group\n", "| Group | Passed |", "|---|---|"]
md += [f"| {g} | {a} of {b} |" for g, (a, b) in by.items()]
md += ["\n## Every case\n", "| Case | Message | Tools the agent used | Result |", "|---|---|---|---|"]
md += [f"| {r['id']} | {r['message']} | {' → '.join(r['tools']) or 'none'} | {'pass' if r['ok'] else 'FAIL: ' + ', '.join(r['failed'])} |" for r in rows]
(ROOT / "docs").mkdir(exist_ok=True)
(ROOT / "docs" / {"eval_cases": "EVAL_RESULTS.md", "holdout_cases": "HOLDOUT1_RESULTS.md", "holdout2_cases": "HOLDOUT2_RESULTS.md"}[CASES]).write_text("\n".join(md) + "\n", encoding="utf-8")
(ROOT / "docs" / {"eval_cases": "eval_results.json", "holdout_cases": "holdout1_results.json", "holdout2_cases": "holdout2_results.json"}[CASES]).write_text(json.dumps({"summary": summary, "rows": rows}, indent=1), encoding="utf-8")
print("wrote results to docs/")
