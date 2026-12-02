"""Spelling-tolerant matching for Hindi (Devanagari), Roman Hindi and English.

Speech-to-text and quick typing make small slips: ठंडा is heard as थंदा, टपक as तपक, a long vowel for a short one, 'awaaz' is typed
'awaz'. Both the customer's words and our keywords are reduced to the same rough sound-alike form before they are compared,
so those slips still match."""
import re
import unicodedata

_DEVA = re.compile(r"[ऀ-ॿ]")
_MAP = str.maketrans({
    "़": None,                     # nukta: ज़ -> ज, ड़ -> ड
    "ँ": "ं",                 # chandrabindu -> anusvara
    "ी": "ि", "ू": "ु",   # long ी ू -> short ि ु
    "ॉ": "ा", "ॅ": "े",   # ॉ -> ा, ॅ -> े (वॉशिंग = वाशिंग)
    "ै": "े", "ौ": "ो",   # ै -> े, ौ -> ो
    "ऐ": "ए", "औ": "ओ",   # ऐ -> ए, औ -> ओ
    "ई": "इ", "ऊ": "उ",   # ई -> इ, ऊ -> उ
    "ट": "त", "ठ": "थ", "ड": "द", "ढ": "ध", "ण": "न", "श": "स", "ष": "स",   # retroflex/dental and sibilant confusions
})
_ROMAN = {"nahin": "nahi", "nhi": "nahi", "nai": "nahi", "nahee": "nahi", "hn": "hai", "hy": "hai", "geezer": "geyser", "gizer": "geyser", "geser": "geyser",
          "geaser": "geyser", "geyzer": "geyser", "frij": "fridge", "fridj": "fridge", "firdge": "fridge", "rhi": "rahi", "rha": "raha", "rhe": "rahe"}


def canon_deva(w):
    w = unicodedata.normalize("NFC", w).translate(_MAP)
    w = re.sub("[नण]्", "ं", w)    # न् / ण् before a consonant -> anusvara (ठन्डा = ठंडा)
    w = re.sub("ं+", "ं", w)
    return re.sub("ं$", "", w)    # a final nasal mark is often dropped or added: नहीं / नही


def canon_roman(w):
    w = _ROMAN.get(w, w)
    w = w.replace("ee", "i").replace("oo", "u").replace("aa", "a").replace("v", "w").replace("z", "j")
    return re.sub(r"(.)\1+", r"\1", w)


def canon(w):
    return canon_deva(w) if _DEVA.search(w) else canon_roman(w)


# spoken letters: "ए सी" -> "एसी", "a c" -> "ac"
_SPLIT = [(re.compile(r"ए\s*सी"), "एसी"), (re.compile(r"आर\s*ओ"), "आरओ"),
          (re.compile(r"एम\s*सी\s*बी"), "एमसीबी"), (re.compile(r"\b[aA]\s\.?[cC]\b"), "ac"), (re.compile(r"\bair[\s-]*condition(er|ing|ed)?\b|\baircon\b", re.I), "ac")]


def pre(text):
    t = str(text or "")
    for rx, rep in _SPLIT:
        t = rx.sub(rep, t)
    return t
