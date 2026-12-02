"""Looks up public App Store listings (Apple's public search API) for apps worth learning from,
and saves their description, rating and screenshot links to research/apps/apps.json. Public data only."""
import json
import urllib.parse
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent / "apps"
OUT.mkdir(exist_ok=True)

# (label, search term, country, why we are looking at it)
APPS = [
    ("Urban Company", "Urban Company home services", "in", "the host app: real look and feel"),
    ("Thumbtack", "Thumbtack", "us", "home services + home profile + AI"),
    ("Angi", "Angi home services", "us", "home services + AI helper"),
    ("Swiggy", "Swiggy food grocery", "in", "Indian super-app, AI/agent features"),
    ("Zomato", "Zomato", "in", "Indian consumer app patterns"),
    ("Blinkit", "Blinkit", "in", "repeat purchase, reorder patterns"),
    ("Amazon India", "Amazon Shopping India", "in", "Rufus AI assistant"),
    ("Flipkart", "Flipkart", "in", "AI shopping assistant"),
    ("1mg", "Tata 1mg", "in", "refill reminders drive repeat orders"),
    ("PharmEasy", "PharmEasy", "in", "refill reminders"),
    ("CRED", "CRED", "in", "bill reminders and nudges"),
    ("PhonePe", "PhonePe", "in", "bill reminders, payments"),
    ("Aquaguard", "Aquaguard Eureka Forbes", "in", "water purifier filter reminders"),
    ("LG ThinQ", "LG ThinQ", "in", "appliance maintenance alerts"),
    ("Google Home", "Google Home", "us", "home hub, routines"),
    ("Duolingo", "Duolingo", "us", "habit and reminder design"),
    ("ChatGPT", "ChatGPT", "us", "general AI chat interface"),
    ("Perplexity", "Perplexity AI", "us", "AI answers with sources"),
    ("Airbnb", "Airbnb", "us", "trip planning, AI search"),
    ("Uber", "Uber ride", "us", "rebook and go-again patterns"),
    ("Practo", "Practo", "in", "follow-up reminders in a services app"),
    ("Homezada", "HomeZada home inventory maintenance", "us", "home maintenance reminders"),
]


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


rows = []
for label, term, cc, why in APPS:
    try:
        q = urllib.parse.urlencode({"term": term, "country": cc, "entity": "software", "limit": 1})
        res = get("https://itunes.apple.com/search?" + q).get("results", [])
        if not res:
            rows.append({"label": label, "found": False, "why": why})
            continue
        a = res[0]
        rows.append({"label": label, "found": True, "why": why, "name": a.get("trackName"), "id": a.get("trackId"), "country": cc,
                     "rating": a.get("averageUserRating"), "ratings": a.get("userRatingCount"), "genre": a.get("primaryGenreName"),
                     "description": (a.get("description") or "")[:2500], "whatsNew": (a.get("releaseNotes") or "")[:600],
                     "screens": a.get("screenshotUrls", [])[:6], "icon": a.get("artworkUrl100")})
        print("ok  ", label, "->", a.get("trackName"), len(a.get("screenshotUrls", [])), "screens")
    except Exception as e:  # noqa: BLE001
        rows.append({"label": label, "found": False, "why": why, "error": str(e)})
        print("FAIL", label, e)
(OUT / "apps.json").write_text(json.dumps(rows, indent=1, ensure_ascii=False), encoding="utf-8")
print("saved", len(rows))
