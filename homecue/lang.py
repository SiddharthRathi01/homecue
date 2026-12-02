"""Language support: English, Hindi (Devanagari) and Hinglish (Hindi in Roman letters).
detect() works out which one the customer is using; localize_ui() swaps the guide text on the cards for the matching
pre-translated version in data/i18n.json (drafted by the AI, safety entries checked by hand), so the cards are fixed
text in the customer's language, not translated on the fly."""
import re

from . import kb

_DEV = re.compile(r"[ऀ-ॿ]")
_HING = set("""mera meri mere hai hain nahi nhi kar raha rahi rahe hua hui kya mein ka ki ke se pe aur bhi kuch abhi bahut paani pani wala
chahiye karo kaise kyun mujhe humare hamare ghar aaya kharab thanda garam awaaz aawaz tapak band chalu nikal rahaa lag lagi dikha
dikh aa jaa gaya gayi tha thi karna karein karwana""".split())

LABELS = {
    "en": {"causes": "Likely causes", "safe": "Safe things to try first", "now": "Do this now", "pro": "When to call a professional",
           "now_b": "Act now", "soon": "Soon", "can_wait": "Can wait", "nobook": "No booking needed yet. Try the steps first.",
           "ifcont": "If it continues: ", "onuc": " on Urban Company", "checked": "Checked with:", "fixed": "Did that fix it?",
           "yes": "Yes, fixed", "no": "Still not working", "summary": "Copy a summary for the booking", "copied": "Summary copied",
           "yes_msg": "Glad that fixed it. If it comes back, I'm here.",
           "no_msg": "Okay. Since the safe steps did not fix it, a professional is the next step. Nothing is booked: you choose and book on Urban Company yourself. Here is a summary you can copy and share with the professional."},
    "hi": {"causes": "संभावित कारण", "safe": "पहले ये सुरक्षित उपाय आज़माएँ", "now": "अभी ये करें", "pro": "प्रोफेशनल को कब बुलाएँ",
           "now_b": "अभी", "soon": "जल्दी", "can_wait": "रुक सकता है", "nobook": "अभी बुकिंग की ज़रूरत नहीं। पहले ये उपाय आज़माएँ।",
           "ifcont": "अगर समस्या बनी रहे: ", "onuc": " Urban Company पर", "checked": "इनसे जाँचा:", "fixed": "क्या इससे ठीक हो गया?",
           "yes": "हाँ, ठीक हो गया", "no": "अभी भी नहीं चल रहा", "summary": "बुकिंग के लिए सारांश कॉपी करें", "copied": "सारांश कॉपी हो गया",
           "yes_msg": "अच्छा हुआ कि ठीक हो गया। दोबारा हो तो मैं यहाँ हूँ।",
           "no_msg": "ठीक है। सुरक्षित उपायों से ठीक नहीं हुआ, इसलिए अगला कदम प्रोफेशनल है। कुछ भी बुक नहीं हुआ है: आप खुद Urban Company पर चुनकर बुक करें। नीचे सारांश है, इसे कॉपी करके प्रोफेशनल को बता सकते हैं।"},
    "hing": {"causes": "Possible wajah", "safe": "Pehle ye safe cheezein try karein", "now": "Abhi ye karein", "pro": "Professional ko kab bulayein",
             "now_b": "Abhi", "soon": "Jaldi", "can_wait": "Ruk sakta hai", "nobook": "Abhi booking ki zaroorat nahi. Pehle ye try karein.",
             "ifcont": "Agar phir bhi theek na ho: ", "onuc": " Urban Company par", "checked": "Inse check kiya:", "fixed": "Kya isse theek ho gaya?",
             "yes": "Haan, theek ho gaya", "no": "Abhi bhi nahi chal raha", "summary": "Booking ke liye summary copy karein", "copied": "Summary copy ho gayi",
             "yes_msg": "Achha hua theek ho gaya. Dobara ho toh main yahin hoon.",
             "no_msg": "Theek hai. Safe steps se theek nahi hua, isliye agla step professional hai. Kuch book nahi hua hai: aap khud Urban Company par choose karke book karein. Neeche summary hai, ise copy karke professional ko bata sakte hain."},
}

REPLY_RULE = {
    "en": "Reply in English.",
    "hi": "The customer is writing Hindi. Reply in Hindi in Devanagari script, in simple everyday words (keep words like AC, MCB, RO, geyser and Urban Company as people say them). Tool inputs stay in English.",
    "hing": "The customer is writing Hinglish (Hindi in Roman letters). Reply in the same Hinglish, in Roman letters only, in simple everyday words. Tool inputs stay in English.",
}


def detect(message, pref="auto"):
    """'en', 'hi' or 'hing'. A language chosen on the screen wins; otherwise the script and common Hindi words decide."""
    if pref in ("en", "hi", "hing"):
        return pref
    text = str(message or "")
    if _DEV.search(text):
        return "hi"
    words = re.findall(r"[a-z]+", text.lower())
    return "hing" if sum(1 for w in words if w in _HING) >= 2 else "en"


def _tr():
    return kb._load("i18n.json")


def localize_diag(d, lang):
    if lang == "en" or not d or not d.get("matched"):
        return d
    t = _tr().get(lang, {}).get("problems", {}).get(d.get("problem_id"))
    if not t:
        return d
    out = dict(d)
    out.update({"problem": t["title"], "likely_causes": t["causes"], "safe_things_to_try_first": t["try_first"], "call_a_professional_when": t["call_pro_when"]})
    if t.get("service_note") and d.get("service_note"):
        out["service_note"] = t["service_note"]
    return out


def localize_plan(plan, lang):
    if lang == "en" or not plan:
        return plan
    tasks = _tr().get(lang, {}).get("tasks", {})
    items = []
    for i in plan["items"]:
        t = tasks.get(i["task_id"])
        items.append(dict(i, title=t["title"], detail=t["detail"], basis=t["basis"]) if t else i)
    return dict(plan, items=items)


def localize_ui(ui, lang):
    ui = dict(ui or {})
    if ui.get("diagnosis"):
        ui["diagnosis"] = localize_diag(ui["diagnosis"], lang)
    if ui.get("plan"):
        ui["plan"] = localize_plan(ui["plan"], lang)
    ui["labels"] = LABELS[lang]
    return ui
