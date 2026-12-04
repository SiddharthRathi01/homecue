"""Builds HomeCue's Urban Company data from the public pages Urban Company allows crawlers to read (its robots.txt allows
the sitemap and the public service pages; nothing logged-in, nothing from the app).
Inputs (fetched earlier into research/uc/): all_urls.txt (the sitemap URLs) and uc_pages.json (each service page's status, title, description).
Outputs: data/cities.json, data/services.json (extended), data/uc_facts.json (public Native product facts)."""
import collections
import json
import re
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
UC = ROOT / "research" / "uc"
paths = [re.sub(r"^https://www.urbancompany.com/?", "", u).strip("/") for u in (UC / "all_urls.txt").read_text(encoding="utf-8").split("\n")]

# ---------------------------------------------------------------- cities and towns with an Urban Company page (India only)
one = {p for p in paths if "/" not in p and re.fullmatch(r"[a-z]+", p)}
specials = {"delhi-ncr": "Delhi NCR", "naini-tal": "Nainital", "north-goa": "North Goa", "palakkad-district": "Palakkad", "purba-bardhaman": "Purba Bardhaman",
            "purbi-champaran": "Purbi Champaran", "west-tripura": "West Tripura", "banas-kantha": "Banaskantha"}
NOT_INDIA_OR_NOT_CITY = {"abha", "about", "abudhabi", "blog", "buraydah", "dammam", "dubai", "hofuf", "impact", "jeddah", "madinah", "mecca", "native", "rabigh",
                         "reviews", "riyadh", "sharjah", "singapore", "tabuk", "taif", "terms", "yanbu", "surianwan", "ysr"}
names = {"bangalore": "Bengaluru", "mysore": "Mysuru", "kalaburgi": "Kalaburagi", "mahesana": "Mehsana", "kheri": "Lakhimpur Kheri", "kolar": "Kolar",
         "shimoga": "Shivamogga", "gorakhpur": "Gorakhpur", "dehradun": "Dehradun"}
slugs = sorted((one - NOT_INDIA_OR_NOT_CITY) | set(specials))
sufs = ["ac-service-repair", "salon-at-home", "electricians", "plumbers", "carpenters", "pest-control", "home-cleaning", "cleaning-services", "women-hair-services",
        "mens-grooming", "massage-for-men", "spa-at-home", "ro-repair", "washing-machine-repair", "refrigerator-repair", "tv-repair", "professional-sofa-cleaning",
        "party-makeup-artist", "bathroom-cleaning-services", "kitchen-cleaning-services"]
cover = collections.defaultdict(set)
for p in paths:
    s = p.split("/")[0]
    for k in sufs:
        if s.endswith("-" + k):
            cover[s[: -(len(k) + 1)]].add(k)


def display(slug):
    return specials.get(slug) or names.get(slug) or slug.replace("-", " ").title()


major = sorted([s for s in slugs if len(cover.get(s, ())) >= 5], key=lambda s: -len(cover[s]))
other = sorted([s for s in slugs if s not in major], key=display)
cities = {"_about": "Indian cities and towns that have their own public Urban Company page, read from Urban Company's public sitemap on 4 Dec 2026. Which services run in each place varies; the major cities have the widest range.",
          "major": [{"name": display(s), "slug": s} for s in major], "other": [{"name": display(s), "slug": s} for s in other]}
(ROOT / "data" / "cities.json").write_text(json.dumps(cities, ensure_ascii=False, indent=1), encoding="utf-8")
print("cities:", len(major), "major +", len(other), "others =", len(major) + len(other))

# ---------------------------------------------------------------- services (only pages that answered 200 on 4 Dec 2026)
pages = {p: (c, t, d) for p, c, t, d in json.loads((UC / "uc_pages.json").read_text(encoding="utf-8"))}
live = {p for p, (c, _, _) in pages.items() if c == 200}
S = json.loads((ROOT / "data" / "services.json").read_text(encoding="utf-8"))


def add(sid, name, page, aliases, note=None, summary=None):
    assert page in live, page
    S[sid] = {"name": name, "url": "https://www.urbancompany.com/" + page, "verified": True, "note": note, "aliases": aliases, **({"summary": summary} if summary else {})}


# fix two older links to the live pages
S["microwave"]["url"] = "https://www.urbancompany.com/near-me/microwave-repair-near-me"
S["tv_repair"]["url"] = "https://www.urbancompany.com/near-me/tv-repair-near-me"
S["painting"]["url"] = "https://www.urbancompany.com/near-me/painters-near-me"
S["painting"]["verified"] = True
S["painting"]["aliases"] = sorted(set(S["painting"].get("aliases", []) + ["wall paint", "home painting", "house painting", "painter", "repaint", "wall beautification"]))
add("termite", "Termite control", "near-me/termite-control-near-me", ["termite", "deemak", "दीमक", "white ants"])
add("handyman", "Handyman", "near-me/handyman-near-me", ["handyman", "small repairs", "odd jobs", "fix things", "hang", "mount", "drill", "curtain rod", "shelf", "tv mounting"])
add("bathroom_kitchen_cleaning", "Bathroom and kitchen cleaning", "near-me/professional-cleaning-services-near-me", ["bathroom and kitchen cleaning", "kitchen and bathroom cleaning", "deep clean bathroom kitchen"])
add("car_cleaning", "Car cleaning", "near-me/car-cleaning-near-me", ["car cleaning", "car wash", "car interior cleaning", "gaadi safai", "गाड़ी सफाई"])
add("laptop_repair", "Laptop repair", "near-me/laptop-repair-near-me", ["laptop", "laptop repair", "laptop not working", "computer repair", "लैपटॉप"])
add("mixer_grinder", "Mixer grinder repair", "near-me/mixer-grinder-near-me", ["mixer", "mixer grinder", "grinder", "mixie", "मिक्सर"])
add("pet_care", "Pet care and grooming", "near-me/pet-grooming-near-me", ["pet", "dog grooming", "cat grooming", "pet grooming", "pet care", "कुत्ता"])
add("wall_makeover", "Wall makeover and decor panels", "near-me/wall-makeover-near-me", ["wall panel", "wall panels", "wall decor", "wall makeover", "pvc panel", "decor panel", "wood panel"])
add("bathroom_ceramic", "Bathroom ceramic installation", "near-me/bathroom-ceramic-installation-near-me", ["ceramic", "tiles", "tile fitting", "bathroom tiles", "bathroom ceramic", "tile installation"])
add("smart_locks", "Native smart door locks", "native/smart-locks", ["smart lock", "smart door lock", "digital lock", "door lock", "face unlock", "native lock", "lock pro", "lock ultra"],
    summary="Native's smart locks: Lock Ultra and Lock Pro.")
add("native_ro_range", "Native RO water purifiers: every model", "native/ro-water-purifiers", ["native models", "native ro models", "compare native", "native purifier models", "native m3", "native m2", "native m1", "native m0"],
    summary="All Native RO purifier models side by side.")
add("native_water_quality", "How safe is your water? Groundwater report by state", "native/ro-water-purifiers/water-quality", ["groundwater", "water quality report", "is my water safe", "tds", "hard water report"],
    summary="Native's groundwater quality report by state and major city (CGWB 2024 data).")
add("native_about", "About Native", "native/about", ["about native", "what is native"], summary="Native is the product company inside Urban Company: water purifiers and smart locks.")
# beauty and wellness
add("salon_women", "Women's salon at home (Salon Prime)", "near-me/salons-near-me", ["salon", "women's salon", "beauty parlour", "parlour", "parlor", "facial", "waxing", "threading", "manicure", "pedicure", "cleanup", "bleach", "पार्लर", "सैलून", "ब्यूटी पार्लर"])
add("hair_women", "Hair studio for women", "near-me/women-hair-services-near-me", ["hair", "haircut for women", "hair colour", "hair color", "hair spa", "keratin", "blow dry", "smoothening", "बाल", "हेयर"])
add("salon_luxe", "Salon Luxe (premium salon at home)", "near-me/salon-luxe-near-me", ["salon luxe", "luxe salon", "premium salon"])
add("spa_women", "Massage therapy for women", "near-me/spa-near-me", ["spa", "massage for women", "body massage", "women massage", "massage therapy", "मसाज"])
add("spa_luxe", "Spa Luxe (premium massage at home)", "near-me/spa-luxe-near-me", ["spa luxe", "luxe spa"])
add("spa_ayurveda", "Spa Ayurveda", "near-me/spa-ayurveda-near-me", ["ayurveda spa", "ayurvedic massage", "spa ayurveda"])
add("makeup", "Makeup, saree and styling", "near-me/party-makeup-artist-near-me", ["makeup", "make up", "party makeup", "bridal makeup", "saree draping", "makeup artist", "मेकअप"])
add("skin_hair_consult", "Skin and hair consultation", "near-me/skin-hair-consultation-near-me", ["skin consultation", "hair consultation", "dermatologist", "skin doctor", "skin clinic"])
add("mens_grooming", "Men's salon and grooming", "near-me/mens-grooming-near-me", ["men's salon", "mens salon", "men haircut", "haircut for men", "beard", "shave", "grooming", "barber", "नाई"])
add("mens_salon_royale", "Salon Royale for men (premium)", "near-me/mg-luxe-near-me", ["salon royale", "royale salon", "premium salon men"])
add("massage_men", "Massage for men", "near-me/massage-for-men-near-me", ["massage for men", "men's massage", "mens massage", "head massage", "मसाज"])
add("massage_men_royale", "Massage for men Royale (premium)", "near-me/massage-for-men-luxe-near-me", ["massage royale", "royale massage"])
add("massage_men_ayurveda", "Massage for men Ayurveda", "near-me/mfm-ayurveda-near-me", ["ayurvedic massage men", "ayurveda massage for men"])
S["_about"] = ("Urban Company service pages HomeCue may link to. Every URL was read from Urban Company's public sitemap and answered with a live page on 4 Dec 2026 "
               "(robots.txt allows these pages). Insta Help and other services outside HomeCue's scope are not included. Nothing is scraped from the app or from logged-in pages.")
(ROOT / "data" / "services.json").write_text(json.dumps(S, ensure_ascii=False, indent=1), encoding="utf-8")
print("services:", len([k for k in S if not k.startswith("_")]))

# ---------------------------------------------------------------- public Native product facts, in the page's own words
facts = {"_about": "Facts from Native's own public pages (urbancompany.com/native), read on 4 Dec 2026. Prices and features can change; always check the page.", "models": [], "smart_locks": []}
for p, (c, t, d) in pages.items():
    if c != 200:
        continue
    if p.startswith("native/ro-water-purifiers/m"):
        facts["models"].append({"model": t.split(" RO Water")[0].replace("Native ", ""), "listing_title": t, "description": d, "url": "https://www.urbancompany.com/" + p})
    if p.startswith("native/smart-locks/"):
        facts["smart_locks"].append({"listing_title": t, "description": d, "url": "https://www.urbancompany.com/" + p})
(ROOT / "data" / "uc_facts.json").write_text(json.dumps(facts, ensure_ascii=False, indent=1), encoding="utf-8")
print("native models:", len(facts["models"]), "locks:", len(facts["smart_locks"]))
