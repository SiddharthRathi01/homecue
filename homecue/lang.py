"""Language support: English and Hindi. Hindi can arrive in Devanagari or in Roman letters ("mera AC thanda nahi kar raha"); the
answer is always English or Hindi in Devanagari. detect() works out which language the customer is using. localize_ui() puts
the pre-translated guide text on the cards (data/i18n.json: drafted by the AI, reviewed by hand), so the cards are fixed text in
the customer's language, never translated on the fly."""
import re

from . import kb, textnorm

_DEV = re.compile(r"[ऀ-ॿ]")

# Hindi words written in Roman letters that are not English words. One of these in a short message, or two in a longer one, means Hindi.
_ROMAN_HINDI = set(textnorm.canon_roman(w) for w in """
mera meri mere mujhe humara hamara apna hai hain hoga hogi nahi nahin nhi kar karo karna karein kare raha rahi rahe rha rhi rhe
wala wali chahiye chahie kya kaise kyun kyu kab kahan kaun mein se ka ki ke ko pe aur bhi abhi bahut thoda kuch kharab thanda
thandi thande garam garm paani pani nal awaaz aawaz awaz shor tapak chalu bijli ghar rasoi safai keede keeda dikkat samasya theek
thik sahi gaya gayi hua hui aaya aayi nikal tuta toot phat gandi ganda gande badbu badboo dhuan chingari jhatka bata batao batana
dikha dikhao pata hota hoti hote lagta lagti lagi liye wale wala
""".split())

LABELS = {
    "en": {"causes": "Likely causes", "safe": "Safe things to try first", "now": "Do this now", "pro": "When to call a professional",
           "now_b": "Act now", "soon": "Soon", "can_wait": "Can wait", "nobook": "No booking needed yet. Try the steps first.",
           "ifcont": "If it continues: ", "onuc": " on Urban Company", "checked": "Checked with:", "fixed": "Did that fix it?", "tried": "tried", "alldone": "You have tried every safe step. If it still is not working, a professional is the next step.",
           "yes": "Yes, fixed", "no": "Still not working", "summary": "Copy a summary for the booking", "copied": "Summary copied",
           "yes_msg": "Glad that fixed it. If it comes back, I'm here.",
           "no_msg": "Okay. Since the safe steps did not fix it, a professional is the next step. Nothing is booked: you choose and book on Urban Company yourself. Here is a summary you can copy and share with the professional."},
    "hi": {"causes": "संभावित कारण", "safe": "पहले ये सुरक्षित उपाय आज़माएँ", "now": "अभी ये करें", "pro": "प्रोफेशनल को कब बुलाएँ",
           "now_b": "अभी", "soon": "जल्दी", "can_wait": "रुक सकता है", "nobook": "अभी बुकिंग की ज़रूरत नहीं। पहले ये उपाय आज़माएँ।",
           "ifcont": "अगर समस्या बनी रहे: ", "onuc": " Urban Company पर", "checked": "इनसे जाँचा:", "fixed": "क्या इससे ठीक हो गया?", "tried": "आज़माए", "alldone": "आपने सभी सुरक्षित उपाय आज़मा लिए। फिर भी ठीक न हो तो अगला कदम प्रोफेशनल है।",
           "yes": "हाँ, ठीक हो गया", "no": "अभी भी नहीं चल रहा", "summary": "बुकिंग के लिए सारांश कॉपी करें", "copied": "सारांश कॉपी हो गया",
           "yes_msg": "अच्छा हुआ कि ठीक हो गया। दोबारा हो तो मैं यहाँ हूँ।",
           "no_msg": "ठीक है। सुरक्षित उपायों से ठीक नहीं हुआ, इसलिए अगला कदम प्रोफेशनल है। कुछ भी बुक नहीं हुआ है: आप खुद Urban Company पर चुनकर बुक करें। नीचे सारांश है, इसे कॉपी करके प्रोफेशनल को बता सकते हैं।"},
}

_HI_STYLE = ("Write simple, natural, everyday Hindi, the way a helpful neighbour would speak. Use the Hindi or English word people actually say, "
             "written in Devanagari (फ़िल्टर, वाल्व, गीज़र, प्लंबर). For limescale in a geyser say 'चूने की परत'. Never put English words in brackets "
             "after Hindi words. Keep the answer to 1 to 3 short sentences.")
REPLY_RULE = {
    "en": "Reply in English.",
    "hi": "The customer is writing Hindi. Reply in Hindi, in Devanagari script. " + _HI_STYLE + " Tool inputs stay in English.",
    "auto": ("Reply in the language the customer wrote in. If they write Hindi, in Devanagari or in Roman letters (for example 'mera AC kharab hai'), reply in Hindi in "
             "Devanagari script. " + _HI_STYLE + " If they write English, reply in English. Tool inputs always stay in English."),
}


def detect(message, pref="auto"):
    """'en' or 'hi'. A language chosen on the screen wins; otherwise the script and common Hindi words decide."""
    if pref in ("en", "hi"):
        return pref
    text = str(message or "")
    if _DEV.search(text):
        return "hi"
    words = re.findall(r"[a-z]+", text.lower())
    hits = sum(1 for w in words if textnorm.canon_roman(w) in _ROMAN_HINDI)
    return "hi" if hits >= 2 or (hits == 1 and len(words) <= 5) else "en"


def reply_language(reply, fallback="en"):
    """The language the AI actually answered in, from its script."""
    return "hi" if _DEV.search(str(reply or "")) else (fallback if not reply else "en")


def _tr():
    return kb._load("i18n.json")


def localize_diag(d, lang):
    if lang != "hi" or not d or not d.get("matched"):
        return d
    t = _tr()["hi"]["problems"].get(d.get("problem_id"))
    if not t:
        return d
    out = dict(d)
    out.update({"problem": t["title"], "likely_causes": t["causes"], "safe_things_to_try_first": t["try_first"], "call_a_professional_when": t["call_pro_when"]})
    if t.get("service_note") and d.get("service_note"):
        out["service_note"] = t["service_note"]
    return out


def localize_plan(plan, lang):
    if lang != "hi" or not plan:
        return plan
    tasks = _tr()["hi"]["tasks"]
    def tr(i):
        t = tasks.get(i["task_id"])
        return dict(i, title=t["title"], detail=t["detail"], basis=t["basis"]) if t else i
    from . import tools
    return dict(plan, items=[tr(i) for i in plan["items"]], soon=[tr(i) for i in plan.get("soon", [])],
                explore=tools.explore(plan["profile"], plan.get("soon", []), "hi"))


def localize_ui(ui, lang):
    ui = dict(ui or {})
    if ui.get("diagnosis"):
        ui["diagnosis"] = localize_diag(ui["diagnosis"], lang)
    if ui.get("plan"):
        ui["plan"] = localize_plan(ui["plan"], lang)
    ui["labels"] = LABELS[lang]
    return ui
