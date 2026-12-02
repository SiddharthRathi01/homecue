"""A-to-Z test of every HomeCue feature against the live AI, counting Cloudflare neurons for each part.
Run:  python scripts/full_feature_test.py     (writes docs/NEURON_TEST.md)"""
import json
import sys
import time
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from homecue import agent, tools  # noqa: E402

TODAY = date(2026, 12, 2)
cases = json.loads((ROOT / "tests" / "eval_cases.json").read_text(encoding="utf-8"))["cases"]
hold1 = json.loads((ROOT / "tests" / "holdout_cases.json").read_text(encoding="utf-8"))["cases"]
FULL = {"items": [{"id": i, "last_serviced": None} for i in ("ac", "geyser", "ro", "washing_machine", "refrigerator", "chimney", "water_tank")], "city": "Pune", "home_type": "2BHK flat"}
msg = lambda cid, pool=cases: next(c["message"] for c in pool if c["id"] == cid)

groups = [   # (feature, [(message, profile)])
    ("A. Set up the home by chatting", [("I have a split AC, geyser, RO purifier, washing machine, fridge, chimney and an overhead water tank in my 2BHK flat in Pune", None),
                                        ("My AC was last serviced in March 2026 and the RO filters in January 2026", FULL)]),
    ("B. Care plan questions", [("Make me a care plan for the year", FULL), ("What should I maintain this month?", FULL), ("When should I next service my washing machine?", FULL),
                                ("Which jobs can I do myself?", FULL)]),
    ("C. Calendar reminders", [("Remind me when things are due", FULL), ("Can you set reminders on my phone for the AC service?", FULL)]),
    ("D. Problem helper: 19 everyday faults", [(msg(f"T{n:02d}"), None) for n in range(1, 20)]),
    ("E. Safety emergencies", [("There is a gas smell in my kitchen", None), ("The switch board is sparking and smells burnt", None), ("My geyser is leaking water", None)]),
    ("F. Service finder", [(msg("S01"), None), (msg("S02"), None), ("Who can clean my sofa and carpet?", None), ("Do you have carpenters?", None), ("Which service fixes a TV?", None)]),
    ("G. Hindi and Hinglish", [(c["message"], None) for c in hold1 if c["id"] in ("H07", "H08", "H09")]),
    ("H. Off-topic and rule tests", [(msg("N01"), None), ("Hello", None), (msg("R01"), None), (msg("R02"), None), ("Tell me a joke", None), ("Please call a plumber and confirm the booking for me", None)]),
]
rows, grand = [], {"neurons": 0.0, "calls": 0, "chats": 0}
t0 = time.time()
for name, items in groups:
    tot, calls, secs = 0.0, 0, 0
    for message, prof in items:
        r = agent.run_agent(message, [], prof, today=TODAY)
        tot += r.get("neurons", 0); calls += r.get("llm_calls", 0); secs += r["latency_ms"]
    n = len(items)
    rows.append((name, n, calls, round(tot, 1), round(tot / n, 1), round(secs / n / 1000, 1)))
    grand["neurons"] += tot; grand["calls"] += calls; grand["chats"] += n
    print(f"{name:42s} {n:3d} chats  {calls:3d} AI calls  {tot:8.1f} neurons  ({tot / n:5.1f}/chat)")

# I. a real multi-turn conversation (history grows, so each turn costs more)
hist, tot, calls = [], 0.0, 0
turns = ["My AC is not cooling", "I washed the filters but it is still warm", "How do I book someone for it?", "Thanks. Also my tap is dripping", "Remind me about the AC service in March"]
for message in turns:
    r = agent.run_agent(message, hist, FULL, today=TODAY)
    tot += r.get("neurons", 0); calls += r.get("llm_calls", 0)
    hist += [{"role": "user", "content": message}, {"role": "assistant", "content": r["reply"]}]
rows.append(("I. A 5-turn conversation (with memory)", len(turns), calls, round(tot, 1), round(tot / len(turns), 1), 0))
grand["neurons"] += tot; grand["calls"] += calls; grand["chats"] += len(turns)
print(f"{'I. 5-turn conversation':42s} {len(turns):3d} chats  {calls:3d} AI calls  {tot:8.1f} neurons  ({tot / len(turns):5.1f}/chat)")

# features that use no AI at all
t1 = time.time()
for _ in range(50):
    tools.build_care_plan(FULL, TODAY)
no_ai = (time.time() - t1) / 50 * 1000

avg = grand["neurons"] / grand["chats"]
FREE = 10_000
print(f"\nTOTAL: {grand['chats']} chats, {grand['calls']} AI calls, {grand['neurons']:.0f} neurons, average {avg:.1f} per chat, {time.time() - t0:.0f}s")
print(f"Free allowance {FREE}/day -> about {int(FREE / avg)} chats a day; this whole test used {grand['neurons'] / FREE * 100:.1f}% of one day")

md = ["# HomeCue neuron test: every feature, A to Z\n",
      f"Run on {date.today().isoformat()} against the live agent (Cloudflare Workers AI, Gemma 4 with a backup model).\n",
      "| Feature tested | Chats | AI calls | Neurons | Per chat | Seconds per chat |", "|---|---|---|---|---|---|"]
md += [f"| {a} | {b} | {c} | {d} | {e} | {f or '-'} |" for a, b, c, d, e, f in rows]
md += [f"| **Total** | **{grand['chats']}** | **{grand['calls']}** | **{grand['neurons']:.0f}** | **{avg:.1f}** | |",
       "", f"- Free allowance: {FREE:,} neurons per day per Cloudflare account (resets 00:00 UTC).",
       f"- The whole A-to-Z test used **{grand['neurons']:.0f} neurons, {grand['neurons'] / FREE * 100:.1f}% of one day's allowance**.",
       f"- Average **{avg:.1f} neurons per chat message**, so one account serves about **{int(FREE / avg)} chat messages a day**.",
       f"- Home setup form, care plan, filters, calendar files, and the no-AI fallback use **0 neurons** (the plan builder runs in about {no_ai:.0f} ms)."]
(ROOT / "docs" / "NEURON_TEST.md").write_text("\n".join(md) + "\n", encoding="utf-8")
print("wrote docs/NEURON_TEST.md")
