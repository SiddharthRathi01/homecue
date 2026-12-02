"""Tries Cloudflare's speech-to-text models on short test clips and prints what they heard."""
import base64
import json
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.stdout.reconfigure(encoding="utf-8")
from homecue import llm  # noqa: E402

acct, tok = llm._creds()
HINT = "Home repair and maintenance question in Hindi or English: AC, geyser, RO purifier, washing machine, fridge, chimney, MCB, plumber, electrician. एसी, गीजर, नल, पानी, बिजली, गैस, फ्रिज, वॉशिंग मशीन."
EXP = {"hi1": "मेरा एसी ठंडा नहीं कर रहा है", "hi2": "नल से पानी टपक रहा है", "hi3": "गीजर में बहुत आवाज़ आ रही है", "hi4": "रसोई में गैस की बदबू आ रही है", "en1": "My bathroom tap is leaking"}


def stt(model, path, **extra):
    body = {"audio": base64.b64encode(Path(path).read_bytes()).decode(), **extra}
    req = urllib.request.Request(f"https://api.cloudflare.com/client/v4/accounts/{acct}/ai/run/{model}", data=json.dumps(body).encode(),
                                 headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json"})
    t = time.time()
    try:
        r = json.load(urllib.request.urlopen(req, timeout=60))
    except urllib.error.HTTPError as e:
        return f"HTTP {e.code} {e.read()[:200]}", time.time() - t
    res = r.get("result", r)
    return (res.get("text") or "").strip() + "  | lang=" + str((res.get("transcription_info") or {}).get("language")), time.time() - t


for model in ["@cf/openai/whisper-large-v3-turbo"]:
    for k, want in EXP.items():
        for label, extra in [("auto", {}), ("hint", {"initial_prompt": HINT}), ("hi", {"language": "hi", "initial_prompt": HINT})]:
            if k == "en1" and label == "hi":
                continue
            text, secs = stt(model, ROOT / "research" / "audio" / f"{k}.mp3", **extra)
            print(f"{k} [{label:4s}] {secs:4.1f}s  said: {want}\n          heard: {text}")
