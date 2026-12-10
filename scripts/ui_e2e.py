"""Screen-level test: opens the real app in Chrome, performs flows, and checks what is on the page and that the browser console is clean.
Needs the dev server running on 127.0.0.1:8010.  Run:  python scripts/ui_e2e.py"""
import json
import re
import subprocess
import sys
import tempfile
import urllib.parse
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
HOME = {"profile": {"items": [{"id": "ac", "last_serviced": "2026-03", "room": "Bedroom"}, {"id": "ac", "last_serviced": None, "room": "Hall"}, {"id": "geyser", "last_serviced": None},
                              {"id": "ro", "last_serviced": "2026-01"}, {"id": "washing_machine", "last_serviced": "2026-09"}, {"id": "refrigerator", "last_serviced": None}], "city": "Pune", "home_type": "2BHK flat"}}
HOME2 = {"profile": {"items": [{"id": "ac", "last_serviced": "2026-12", "room": "Bedroom"}], "city": "Pune", "traits": ["pets", "tank"], "used": ["plumbing"]}}
S = [
    ("Home screen loads", [{"wait": 300}], ["Women's Salon", "Men's Salon", "Home Painting", "Your bookings", "Account"], ["Concept prototype", "Rewards"]),
    ("Native screen shows the purifiers and locks", [{"pane": "nativeView"}, {"wait": 1500}], ["Native M3 Pro", "Lock Ultra", "See it on Urban Company"], []),
    ("Account screen", [{"pane": "accountView"}, {"wait": 1200}], ["Erase my data", "Language"], []),
    ("City list is long", [{"wait": 1500}], [], []),
    ("Chat opens with problem tiles and ask box", [{"open": "chat"}, {"wait": 300}], ["Here is what you get", "Plan my home's care", "Or ask about a problem right now", "Something wrong at home?", "See more problems", "Tell me what's wrong", "TV not working", "Laptop"], []),
    ("Add reminders opens a list with Google Calendar buttons", [HOME, {"open": "plan"}, {"wait": 800}, {"click": "#icsAll"}, {"wait": 400}], ["Add your reminders", "calrow", "action=TEMPLATE", "Save all as one calendar file"], []),
    ("Plan shows several ACs on one card and calendar choices", [HOME, {"open": "plan"}, {"wait": 800}], ["Air conditioner (Bedroom, Hall)", "Add to calendar", "calendar.google.com", "Next 3 months", "Typical: every"], []),
    ("My home lists every unit with its status", [HOME, {"open": "home"}, {"wait": 800}], ["Bedroom", "Hall", "Last serviced", "Date not known", "6 items at home"], []),
    ("Not tried yet: services that fit the home, with a reason", [HOME2, {"open": "plan"}, {"wait": 800}], ["You mentioned pets", "Pest control", "A treatment for cockroaches", "See the full 12-month plan"], ["Plumbers for leaks"]),
    ("About your home and services used appear on My home", [HOME2, {"open": "home"}, {"wait": 800}], ["Overhead water tank", "Urban Company services I have used"], []),
    ("Year at a glance and the tab bar", [HOME2, {"open": "plan"}, {"wait": 800}], ["Your year at a glance", "a professional", "do it yourself", "rib-m"], []),
    ("Home shelf of pictures", [HOME2, {"open": "home"}, {"wait": 800}], ["hg-pic", "hg-dot", "Bedroom"], []),
    ("Steps can be ticked and show progress", [{"open": "chat"}, {"send": "My AC is not cooling"}, {"wait": 6000}, {"click": ".steps li:nth-child(1) input"}, {"wait": 300}], ["1 / 3 tried", "Safe things to try first"], []),
    ("Welcome screens", [{"open": "chat"}, {"welcome": 1}, {"click": "#wlNext"}, {"wait": 400}], ["Get a plan for the year", "Plan my home's care"], []),
    ("Setup sheet: no quick-pick button, units can be added", [{"open": "chat"}, {"sheet": 1}, {"wait": 500}], ["What does your home have?", "Add another"], ["usual five"]),
    ("English problem: card first, then the AI sentence", [{"open": "chat"}, {"send": "My AC is not cooling"}, {"wait": 6000}], ["AC not cooling", "Likely causes", "Did that fix it?", "Checked with"], []),
    ("Hindi problem: card and labels in Hindi", [{"open": "chat"}, {"send": "मेरा एसी ठंडा नहीं कर रहा"}, {"wait": 6000}], ["संभावित कारण", "क्या इससे ठीक हो गया?"], []),
    ("Safety question shows the safety card", [{"open": "chat"}, {"send": "There is a gas smell in my kitchen"}, {"wait": 6000}], ["Gas smell", "Do this now"], ["Did that fix it?"]),
    ("'Still not working' gives a summary and a link", [{"open": "chat"}, {"send": "My AC is not cooling"}, {"wait": 6000}, {"click": "[data-fix=no]"}, {"wait": 800}], ["Copy a summary for the booking", "Urban Company"], []),
    ("Booking complete: rate it, accept the offer, see the next 3 months", [{"click": "#rbBtn"}, {"wait": 500}, {"click": "#offerYes"}, {"wait": 3500}], ["Next 3 months", "Air conditioner", "Add to calendar"], []),
    ("The offer screen shows the rating and the choice", [{"click": "#rbBtn"}, {"wait": 500}], ["Your AC service is complete", "How was it?", "Yes, remind me", "Not now"], []),
    ("TV problem through the tile", [{"open": "chat"}, {"send": "My TV is not turning on"}, {"wait": 6000}], ["TV not turning on", "Television repair"], []),
    ("Service question gives a link", [{"open": "chat"}, {"send": "Do you have pet grooming?"}, {"wait": 6000}], ["Pet care and grooming"], []),
]
bad = 0
for name, steps, want, reject in S:
    url = "http://127.0.0.1:8010/?script=" + urllib.parse.quote(json.dumps(steps))
    with tempfile.TemporaryDirectory() as td:
        p = subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--enable-logging=stderr", "--v=0", "--virtual-time-budget=60000", f"--user-data-dir={td}", "--dump-dom", url],
                           capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120)
    dom, err = p.stdout, p.stderr
    problems = [w for w in want if w not in dom] + [f"should not show: {w}" for w in reject if w in dom]
    errs = [l for l in err.splitlines() if "CONSOLE" in l and "Uncaught" in l or ("CONSOLE" in l and "error" in l.lower() and "favicon" not in l.lower())]
    if name == "City list is long":
        n = len(re.findall(r"<option", re.search(r'<select id="city">.*?</select>', dom, re.S).group(0))) if re.search(r'<select id="city">.*?</select>', dom, re.S) else 0
        if n < 150:
            problems.append(f"only {n} cities")
    ok = not problems and not errs
    bad += not ok
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else "  -> " + "; ".join(problems + errs[:2])))
print(f"\n{len(S) - bad} of {len(S)} screen checks passed")
