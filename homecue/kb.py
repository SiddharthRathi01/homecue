"""Loads HomeCue's knowledge base (care guide, problem guide, Urban Company service pages) from /data."""
import json
import re
from functools import lru_cache
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"


@lru_cache(maxsize=None)
def _load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def maintenance():
    return _load("maintenance.json")


@lru_cache(maxsize=None)
def problems():
    """The problem guide, with the Hindi and Hinglish keywords from keywords_hi.json added to each problem."""
    extra = _load("keywords_hi.json")["problems"]
    return [dict(p, keywords=list(p["keywords"]) + extra.get(p["id"], [])) for p in _load("problems.json")["problems"]]


@lru_cache(maxsize=None)
def services():
    extra = _load("keywords_hi.json")["services"]
    out = {}
    for k, v in _load("services.json").items():
        if k.startswith("_"):
            continue
        out[k] = dict(v, aliases=list(v.get("aliases", [])) + extra.get(k, []))
    return out


def allowed_urls():
    """Every URL HomeCue is allowed to show. Anything else the model writes is removed from the reply."""
    urls = set()
    for s in services().values():
        urls.add(s["url"])
        urls.update((s.get("city_urls") or {}).values())
    return urls


def item_catalog():
    """Items a customer can say their home has: [{id, label, aliases}]"""
    out = []
    for iid, it in maintenance()["items"].items():
        out.append({"id": iid, "label": it["label"], "aliases": it["aliases"]})
    return out


_WORD = re.compile(r"[a-z0-9/]+")


def normalize_items(names):
    """Turn free-text names ('geyser', 'Aquaguard RO', 'split ac') into item ids. Returns (ids, unknown)."""
    ids, unknown = [], []
    catalog = item_catalog()
    for raw in names or []:
        text = f" {' '.join(_WORD.findall(str(raw).lower()))} "
        hit = None
        # prefer the longest alias match so 'water purifier' beats 'water tank' confusion
        best = 0
        for it in catalog:
            for alias in it["aliases"]:
                a = f" {alias} "
                if a in text and len(alias) > best:
                    hit, best = it["id"], len(alias)
        if hit:
            if hit not in ids:
                ids.append(hit)
        elif str(raw).strip():
            unknown.append(str(raw).strip()[:40])
    return ids, unknown
