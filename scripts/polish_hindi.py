"""One-off clean-up of the drafted Hindi guide: removes bracketed English glosses and writes common English nouns in Devanagari,
so each line is in one script. Acronyms people write in Roman (AC, MCB, RO, LPG) and the brand name stay as they are."""
import json
import re
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
P = Path(__file__).resolve().parent.parent / "data" / "i18n.json"
d = json.loads(P.read_text(encoding="utf-8"))
PHRASES = [("स्केल (scale)", "चूने की परत"), ("स्केल", "चूने की परत"), ("shower head", "शॉवर हेड"), ("Shower head", "शॉवर हेड"), ("isolation valve", "आइसोलेशन वाल्व"),
           ("deep clean", "डीप क्लीन"), ("Cool mode", "कूल मोड"), ("hard water", "कठोर पानी"), ("MCBs", "MCB")]
WORDS = {"geyser": "गीज़र", "filters": "फ़िल्टर", "filter": "फ़िल्टर", "coils": "कॉइल", "membrane": "मेम्ब्रेन", "switch": "स्विच", "door": "दरवाज़ा", "thermostat": "थर्मोस्टैट",
         "water": "पानी", "aerator": "एरेटर", "drain": "ड्रेन", "electrician": "इलेक्ट्रीशियन", "element": "एलिमेंट", "gas": "गैस", "head": "हेड", "shower": "शॉवर", "mode": "मोड",
         "pump": "पंप", "purifier": "प्यूरीफ़ायर", "temperature": "तापमान", "seal": "सील", "seals": "सील", "valve": "वाल्व", "check": "चेक", "compressor": "कंप्रेसर", "cool": "कूल",
         "fridge": "फ्रिज", "refrigerator": "फ्रिज", "magnetron": "मैग्नेट्रॉन", "microwave": "माइक्रोवेव", "off": "ऑफ", "on": "ऑन", "plug": "प्लग", "tank": "टैंक", "algae": "शैवाल",
         "clean": "क्लीन", "deep": "डीप", "descaling": "चूना हटाना", "dial": "डायल", "fan": "पंखा", "flush": "फ्लश", "fuse": "फ्यूज़", "hard": "कठोर", "heating": "हीटिंग",
         "hinges": "कब्ज़े", "hissing": "सीटी जैसी आवाज़", "indicator": "इंडिकेटर", "isolation": "आइसोलेशन", "latch": "कुंडी", "light": "लाइट", "plumber": "प्लंबर",
         "plunger": "प्लंजर", "repair": "रिपेयर", "screws": "पेंच", "settings": "सेटिंग", "sparks": "चिंगारी", "technician": "टेक्नीशियन", "tray": "ट्रे", "vents": "वेंट"}
KEEP = {"MCB", "AC", "RO", "LPG", "Urban", "Company"}
changed = []


def fix(s):
    o = s
    for a, b in PHRASES:
        s = s.replace(a, b)
    s = re.sub(r"\s*\([A-Za-z][A-Za-z .\-/]*\)", "", s)     # bracketed English glosses

    def w(m):
        t = m.group(0)
        return t if t in KEEP else WORDS.get(t.lower(), t)
    s = re.sub(r"[A-Za-z][A-Za-z\-]*", w, s)
    if s != o:
        changed.append((o, s))
    return s


def walk(x):
    if isinstance(x, str):
        return fix(x)
    if isinstance(x, list):
        return [walk(i) for i in x]
    if isinstance(x, dict):
        return {k: walk(v) for k, v in x.items()}
    return x


d["hi"] = walk(d["hi"])
P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
print("changed", len(changed), "strings")
for o, s in changed:
    if re.search(r"hard|clean|Water|deep|light|\boff\b|\bon\b|Door|fan", o):
        print(" -", o, "\n   ->", s)
