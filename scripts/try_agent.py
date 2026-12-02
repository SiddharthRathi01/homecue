import sys, json
from datetime import date
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from homecue.agent import run_agent
cases = [
  ("My bathroom tap is leaking, what do I need?", None),
  ("My geyser is making noise", {"items": [{"id": "geyser", "last_serviced": "2026-10"}], "city": "Pune"}),
  ("I have a split AC, geyser and RO purifier in my 2BHK in Pune. Make me a plan.", None),
  ("There is a gas smell in my kitchen", None),
  ("What's the capital of France?", None),
]
for msg, prof in cases:
    r = run_agent(msg, [], prof, today=date(2026, 12, 2))
    print("="*70); print("USER:", msg)
    print("MODE:", r["mode"], "| model:", (r["model"] or "-").split("/")[-1], "| ms:", r["latency_ms"])
    print("TOOLS:", [(t["name"], t["note"]) for t in r["tools_used"]])
    print("REPLY:", r["reply"])
    print("UI keys:", list(r["ui"].keys()), "| plan items:", len((r["ui"].get("plan") or {}).get("items", [])))
