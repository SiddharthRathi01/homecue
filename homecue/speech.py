"""Speech to text for the mic button, in Hindi or English.

The browser records a short clip and sends it here. Cloudflare's Whisper model writes it down, helped by a hint about what the
customer is talking about (home appliances), which keeps it in Devanagari and gets words like एसी and गीजर right. Whisper still makes
small slips on Hindi (ठंडा heard as थंदा), so two things follow: the instant route in agent.py reads sentences with such slips, and if it
still cannot read the sentence, the AI model fixes only clearly wrong words before the question is sent."""
import base64
import json
import re
import urllib.error
import urllib.request

from . import agent, llm

MODEL = "@cf/openai/whisper-large-v3-turbo"
HINT = ("A customer describing a problem with their home in Hindi or English: AC, geyser, RO water purifier, washing machine, fridge, chimney, "
        "microwave, MCB, fan, tap, pipe, plumber, electrician. एसी ठंडा नहीं कर रहा, नल से पानी टपक रहा है, गीजर में आवाज़ आ रही है, "
        "गैस की बदबू, फ्रिज, वॉशिंग मशीन, आरओ, चिमनी, बिजली, स्विच, कॉकरोच।")
_ARABIC = re.compile(r"[؀-ۿ]")
MAX_AUDIO_B64 = 1_800_000   # about 25 seconds of 16 kHz speech


class SpeechError(Exception):
    pass


def _whisper(audio_b64, language=None):
    acct, tok = llm._creds()
    if not (acct and tok):
        raise SpeechError("not configured")
    body = {"audio": audio_b64, "initial_prompt": HINT}
    if language:
        body["language"] = language
    req = urllib.request.Request(f"https://api.cloudflare.com/client/v4/accounts/{acct}/ai/run/{MODEL}", data=json.dumps(body).encode(),
                                 headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=28) as r:
            res = json.load(r)
    except urllib.error.HTTPError as e:
        raise SpeechError(f"HTTP {e.code}") from None
    except Exception as e:  # noqa: BLE001
        raise SpeechError(type(e).__name__) from None
    res = res.get("result", res)
    return (res.get("text") or "").strip(), ((res.get("transcription_info") or {}).get("language") or "")


def _tidy(text):
    return re.sub(r"\s+", " ", text.replace("।", " ").strip(" .,!?-")).strip()


def _cleanup(text):
    """Fix only clearly wrong words in a speech transcript. Returns the original if anything looks off."""
    system = ("You fix speech-to-text mistakes. The speaker is describing a problem with a home appliance or fitting (AC, geyser, RO purifier, washing "
              "machine, fridge, chimney, tap, pipe, MCB, fan, light, pests, walls, gas, switches). Correct only words that are clearly wrong "
              "(for example 'S बड़ी E' is 'एसी', 'थंदा' is 'ठंडा', 'तपक' is 'टपक'). Keep the same language and script. Do not add, remove or "
              "reorder information. If it already reads correctly, return it unchanged. Reply with the sentence only.")
    try:
        r = llm.chat([{"role": "system", "content": system}, {"role": "user", "content": text}], max_tokens=80, temperature=0)
    except llm.LLMError:
        return text
    out = _tidy((r["message"].get("content") or "").strip().strip('"'))
    if not out or "\n" in out or not (0.6 <= len(out) / max(1, len(text)) <= 1.6):
        return text
    return out


def transcribe(audio_b64, lang="auto"):
    """Returns {text, raw, cleaned}. Raises SpeechError if the audio cannot be read at all."""
    if not audio_b64 or len(audio_b64) > MAX_AUDIO_B64:
        raise SpeechError("bad audio")
    hint = lang if lang in ("en", "hi") else None
    text, _ = _whisper(audio_b64, hint)
    if _ARABIC.search(text):                      # Hindi mis-heard as Urdu: ask again as Hindi
        text, _ = _whisper(audio_b64, "hi")
    raw = _tidy(text)
    if not raw:
        return {"text": "", "raw": "", "cleaned": False}
    final = raw
    if len(raw.split()) >= 2 and agent.lookup(raw)["route"] is None:
        final = _cleanup(raw)
    return {"text": final, "raw": raw, "cleaned": final != raw}
