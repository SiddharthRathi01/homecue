"""Builds data/problem_embeddings.json: a few meaning-vectors per problem in the guide. Run when the guide changes:  python scripts/build_embeddings.py"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.stdout.reconfigure(encoding="utf-8")
from homecue import kb, semantic  # noqa: E402

i18n = kb._load("i18n.json")["hi"]["problems"]
texts, owner = [], []
for p in kb.problems():
    eng = [k for k in p["keywords"] if k.isascii() and " " in k][:8]
    phr = [p["title"], "; ".join(eng[:5]) or p["title"], p["title"] + ": " + ", ".join(p["causes"])]
    if p["id"] in i18n:
        phr.append(i18n[p["id"]]["title"])
    for t in phr:
        texts.append(t)
        owner.append(p["id"])
vecs = []
for i in range(0, len(texts), 40):
    vecs += semantic.embed(texts[i:i + 40])
out = {}
for pid, v in zip(owner, vecs):
    out.setdefault(pid, []).append([round(x, 4) for x in v])
(ROOT / "data" / "problem_embeddings.json").write_text(json.dumps(out), encoding="utf-8")
print("embedded", len(texts), "phrases for", len(out), "problems")
