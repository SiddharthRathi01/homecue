"""Compares the two AI models on Hindi replies, with the same prompt, so the better one can be chosen."""
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.stdout.reconfigure(encoding="utf-8")
from homecue import agent, lang, llm, tools  # noqa: E402
from datetime import date  # noqa: E402

system = agent.SYSTEM_PROMPT.format(today="2026-12-02", home="nothing saved yet", reply_lang=lang.REPLY_RULE["hi"])
cases = ["मेरा एसी ठंडा नहीं कर रहा है", "नल से पानी टपक रहा है", "mera geyser awaaz kar raha hai", "वॉशिंग मशीन में पानी नहीं निकल रहा", "कौन सी सर्विस से टीवी ठीक होगा?"]
for msg in cases:
    ui = {}
    st = {"profile": tools.clean_profile(None)}
    g = agent.route(msg, st, date(2026, 12, 2), ui)
    msgs = [{"role": "system", "content": system}, {"role": "user", "content": msg}]
    if g:
        msgs += [{"role": "assistant", "content": "", "tool_calls": [{"id": "c1", "type": "function", "function": {"name": g[0], "arguments": json.dumps(g[1])}}]},
                 {"role": "tool", "tool_call_id": "c1", "content": json.dumps(g[2])[:3000]}]
    print("\nQ:", msg)
    for model in (llm.PRIMARY, llm.FALLBACK):
        try:
            t = time.time()
            r = llm._call(model, msgs, None, 240, 0.2)
            print(f"  [{model.split('/')[-1][:18]:18s} {time.time()-t:3.1f}s] {(r['message'].get('content') or '').strip()[:260]}")
        except Exception as e:  # noqa: BLE001
            print("  ", model, "ERR", e)
