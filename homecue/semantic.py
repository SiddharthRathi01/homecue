"""Meaning-based matching of a fault description to the problem guide, used when the keyword router does not recognise the words.
Each problem is described by a few phrases (its title, its typical wording, its causes, its Hindi title). Those are turned into vectors once
(scripts/build_embeddings.py -> data/problem_embeddings.json). A customer's sentence is turned into a vector at question time and compared;
a match needs to be clearly the best one. Uses Cloudflare's bge-m3 model, which understands English and Hindi."""
import json
import math
import urllib.request
from functools import lru_cache

from . import kb, llm

MODEL = "@cf/baai/bge-m3"
MIN_SIM = 0.62       # how close a sentence must be to a problem's phrases
MIN_MARGIN = 0.04    # and how far ahead of the next-best problem
FILE = kb.DATA / "problem_embeddings.json"


def embed(texts):
    acct, tok = llm._creds()
    if not (acct and tok):
        raise llm.LLMError("AI key is not configured")
    req = urllib.request.Request(f"https://api.cloudflare.com/client/v4/accounts/{acct}/ai/run/{MODEL}", data=json.dumps({"text": texts}).encode(),
                                 headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=8) as r:
            res = json.load(r)
    except Exception as e:  # noqa: BLE001
        raise llm.LLMError(type(e).__name__) from None
    return (res.get("result", res)).get("data") or []


def _unit(v):
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]


@lru_cache(maxsize=1)
def _index():
    if not FILE.exists():
        return None
    d = json.loads(FILE.read_text(encoding="utf-8"))
    return {pid: [_unit(v) for v in vecs] for pid, vecs in d.items()}


@lru_cache(maxsize=512)
def scores(message):
    """[(problem_id, best similarity)] highest first, or [] if unavailable."""
    idx = _index()
    if not idx:
        return ()
    try:
        q = _unit(embed([message[:300]])[0])
    except (llm.LLMError, IndexError):
        return ()
    out = [(pid, max(sum(a * b for a, b in zip(q, v)) for v in vecs)) for pid, vecs in idx.items()]
    return tuple(sorted(out, key=lambda x: -x[1]))


def best_problem(message):
    """The problem id the sentence clearly means, or None."""
    sc = scores(str(message or "").strip())
    if len(sc) >= 2 and sc[0][1] >= MIN_SIM and sc[0][1] - sc[1][1] >= MIN_MARGIN:
        return sc[0][0]
    return None
