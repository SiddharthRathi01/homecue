# HomeCue

**An AI home care planner for Urban Company customers.** It tells you what your home needs and when, shows which Urban Company service does each job, and helps when something breaks.

A prototype built for the NextLeap PM Fellowship, on Urban Company's repeat-booking problem. It is not an official Urban Company product and is not connected to any Urban Company account.

## The problem

A customer who books Urban Company once often doesn't come back within 90 days. Our interviews pointed to two causes: they don't know Urban Company can do their *next* job, and nothing reminds them. HomeCue works on both. It is built for the customer's side, so it never books, messages or discounts anything.

## Try it in three minutes

1. **Set up your home.** Open the app, tap the round HomeCue button, then **Plan my home's care**. Tick an AC, a geyser and a water purifier.
2. **Read your plan.** Open **My plan**: the next three months, the other Urban Company services you haven't tried, and a 12-month view. Tap **Save all reminders to my calendar**.
3. **Ask when something breaks.** In **Chat**, tap *My AC is not cooling*. Tick the safe steps as you try them. Try Hindi too: *मेरा एसी ठंडा नहीं कर रहा*, or tap the mic and speak.

## What it does

- **A dated care plan** for the year, built from your home (several units per appliance, each with a room and last-service month).
- **Next 3 months**: what is due, plus seasonal cues (geyser before winter, AC before summer, pest control before the rains), each with its reason.
- **Not tried yet**: other Urban Company home services, picked from what you say about your home (flat or house, balcony, pets, kids, water tank) and what you have already used. Never urgent, never pushy.
- **A problem helper** for about 40 common faults: likely causes, safe steps to try first, whether a professional is really needed, and the matching Urban Company page. Gas and electrical emergencies always get safety steps first.
- **Calendar reminders** saved to your own calendar (Google Calendar or a `.ics` file made in your browser).
- **English and Hindi**, typed or spoken. Hindi works in Devanagari or Roman letters.
- **Any-service questions**: "do you do sofa cleaning?" returns the right Urban Company page.

## How it works

HomeCue is an AI agent with five tools. The AI decides which tool to use and explains the result in a sentence or two. The tools themselves are fixed code over a hand-written knowledge base, so dates, safety steps and links cannot be invented.

| Tool | What it does | Made by |
|---|---|---|
| `save_home_profile` | Turns "2BHK with AC, geyser, RO" into a saved home | AI reads the words |
| `build_care_plan` | Dated plan and next-3-months list | Fixed rules |
| `diagnose_problem` | Looks a symptom up in the problem guide | Fixed rules |
| `find_service` | Finds the matching Urban Company page | Fixed list |
| `create_reminders` | Makes the calendar file | Fixed code |

Every message takes one of two paths. When the right tool is obvious, code runs it at once and the card appears in about 40 ms, with one AI call to explain it. Otherwise the AI picks the tool first. A meaning-based matcher (embeddings plus a closed-list AI check) catches faults described in plain words. If the AI is unavailable, a built-in answer still works.

**Stack:** plain HTML, CSS and JavaScript front end; Python standard library back end (no dependencies); Cloudflare Workers AI (Gemma 4 for chat, Llama 4 Scout as backup, Whisper for speech, bge-m3 for matching); deployed on Vercel.

## What it will never do

- Book a service, message Urban Company or a professional, or act on an account.
- Scrape Urban Company. Nothing is fetched from Urban Company while the app runs.
- Offer discounts, coupons or memberships, or state prices.
- Push. If a problem can wait, it says so.
- Store anything on a server. Your home details stay in your browser.

## Tested

| Check | Result |
|---|---|
| Full AI test, 197 questions across 10 areas | 196 answered correctly, all by the AI |
| Areas re-run after the last fix (Hindi, services, plan, setup) | 104 of 104 |
| Speed | median 2.3 s to a full answer; instant card in about 40 ms |
| Hindi and English language sets | 78 of 78 and 30 of 30 |
| Unit tests / screen checks in Chrome | 60 / 22, all passing |
| Walking our 6 real interviewees through it | right service found when asked 6 of 6; reminded within 12 months 5 of 6; within the first 3 months depends on the season |

Details: [`docs/TESTING_SUMMARY.md`](docs/TESTING_SUMMARY.md), [`docs/FULL_TEST_RESULTS.md`](docs/FULL_TEST_RESULTS.md), [`docs/SOLUTION_FIT.md`](docs/SOLUTION_FIT.md), [`docs/LANGUAGE_RESULTS.md`](docs/LANGUAGE_RESULTS.md).

## Run it locally

You need Python 3.10 or newer. There is nothing to install.

```
python scripts/dev_server.py          # opens at http://localhost:8010
python -m unittest discover -s tests  # unit tests, no AI needed
python scripts/ui_e2e.py              # screen checks (needs Chrome and the server running)
python scripts/run_full_test.py       # the 197-question AI test (about 9 minutes)
```

The AI features need a Cloudflare Workers AI key in a git-ignored `.env` file:

```
CLOUDFLARE_ACCOUNT_ID=...
CLOUDFLARE_API_TOKEN=...
```

## Deploy

Import the repo into Vercel (framework preset **Other**) and add the two variables above. `vercel.json` serves `public/` and runs one small Python function per route in `api/`. No build step.

## Project layout

```
public/      the app (index.html, app.js, style.css)
api/         one Vercel function per route
homecue/     agent, tools, language, speech, matching
data/        care guide, problem guide, service pages, seasons, Hindi text
tests/       unit tests and test questions
scripts/     test runners and dev server
docs/        test results and notes
```

## Data and sources

- **Care intervals and problem advice** are written by hand from widely published manufacturer and public-safety guidance. They are typical values, not guarantees.
- **Urban Company information** (service pages, cities, Native product features) was read once, at build time, from public pages, and saved as static files in `data/`. Nothing is fetched at run time. See [`docs/UC_COVERAGE.md`](docs/UC_COVERAGE.md) for what is and isn't covered.
- **Pictures** are original illustrations drawn for HomeCue.

## Limits

- Care intervals are typical, not personal; real needs depend on the brand, water quality and usage.
- The home screen with the sample booking card is a mock-up that shows where HomeCue would sit. It is not real Urban Company data.
- HomeCue only helps people who open it. Its reach depends on where it is placed in the booking journey.
- The knowledge base covers common home items, not everything.
