"""Walks the 6 real interviewees through HomeCue (no AI used): would it have put the right Urban Company service in front of them?
Proactive = it appears in the plan (a reminder) within 90 days of the first booking. Reactive = the fault helper or service finder finds it when they ask.
Run:  python scripts/solution_fit.py"""
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.stdout.reconfigure(encoding="utf-8")
from homecue import agent, tools  # noqa: E402

ANCHOR = date(2026, 12, 4)
# (who, first booking, item in HomeCue's home list or None, what they needed next, the service it maps to, what they would type)
P = [("P1 (did not return)", "Water purifier", "ro", "Pest control", "pest_control", "cockroaches in my kitchen"),
     ("P2 (did not return)", "Washing machine", "washing_machine", "Plumbing", "plumbing", "my bathroom tap is leaking"),
     ("P3 (did not return)", "Painting", "walls", "Electrical", "electrician", "my ceiling fan is not working"),
     ("P4 (did not return)", "AC", "ac", "Pest control", "pest_control", "ants and cockroaches in the house"),
     ("P5 (returned, 7+)", "AC", "ac", "Plumbing", "plumbing", "water leaking from the pipe under my sink"),
     ("P6 (returned, 4-5)", "Microwave", None, "Appliance repair", "refrigerator", "my fridge is not cooling")]
rows = []
for who, first, item, need, svc, typed in P:
    prof = {"items": [{"id": item, "last_serviced": ANCHOR.strftime("%Y-%m")}] if item else [], "city": "Pune"}
    plan = tools.build_care_plan(prof, ANCHOR)
    pro = [i for i in plan["items"] if i["kind"] == "pro" and i.get("service")]
    within = [i for i in pro if date.fromisoformat(i["due"]) <= ANCHOR + timedelta(days=90) and i["status"] != "no_record"]
    pro_ids_90 = {i["service"]["id"] for i in plan["soon"] if i.get("service")} | {i["service"]["id"] for i in within}
    pro_ids_all = {i["service"]["id"] for i in pro}
    r = agent.lookup(typed, prof, ANCHOR)
    d = r["ui"].get("diagnosis") or {}
    got = (d.get("service") or {}).get("id") or ((r["ui"].get("links") or [{}])[0]).get("id")
    rows.append((who, first, need, svc in pro_ids_90, svc in pro_ids_all, got == svc, len(within), sorted(pro_ids_90)))
print(f"{'person':22s} {'first booking':16s} {'next need':16s} reminded<=90d  reminded<=12m  found when asked")
for w, f, n, a, b, c, k, ids in rows:
    print(f"{w:22s} {f:16s} {n:16s} {str(a):13s}  {str(b):13s}  {c}   ({k} pro reminders in the first 90 days: {ids})")
print()
print("proactive within 90 days:", sum(r[3] for r in rows), "of", len(rows), "| proactive within 12 months:", sum(r[4] for r in rows), "of", len(rows), "| found when they ask:", sum(r[5] for r in rows), "of", len(rows))

# what a typical new home sees in its first 90 days
usual = {"items": [{"id": i, "last_serviced": None} for i in ("ac", "geyser", "ro", "washing_machine", "refrigerator")], "city": "Pune"}
plan = tools.build_care_plan(usual, ANCHOR)
pro = [i for i in plan["items"] if i["kind"] == "pro"]
w90 = [i for i in pro if date.fromisoformat(i["due"]) <= ANCHOR + timedelta(days=90)]
print()
print(f"A home with the usual five and no records: {len(pro)} professional jobs in 12 months, {len(w90)} of them in the first 90 days, {sum(1 for i in pro if i['status'] == 'no_record')} with the date not known (shown neutrally, not as overdue).")
print("Those in the first 90 days:", [(i['title'], i['month'], i['status']) for i in w90])
