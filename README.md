# HomeCue: your home's AI care planner

HomeCue is an AI agent that plans a household's upkeep, reminds people before jobs are due, and helps when something breaks. It is a prototype built for a product-management project on Urban Company's repeat-booking problem. It is **not** an Urban Company product.

**The idea.** Customers who were happy with a one-time repair often do not book Urban Company again because, when their next, different need comes up, they do not know Urban Company can do it and nothing reminds them. HomeCue fixes both: it shows what Urban Company can do for *this* home, tracks what is due, and is there at the moment something breaks.

## What it does

1. **Tell it about your home** (a 30-second form or plain words).
2. **Get a dated 12-month care plan**, with "Urban Company does this" links.
3. **Save reminders** to your own phone calendar (a `.ics` file made in your browser).
4. **Ask when something breaks** ("tap leaking?"): likely cause, safe first steps, urgency, and whether a professional is really needed.
5. **See what else exists (awareness).** A short "Next 3 months" list with seasonal cues, and a "Not tried yet" list of other Urban Company home services, chosen from what the customer says about their home (flat or house, balcony, pets, kids, water tank) and which services they have used. Each has a plain reason, none is urgent, and nothing is booked.
6. **Paste a booking confirmation.** The customer pastes the message Urban Company sent; fixed rules (no AI, nothing stored) read the service and date and, after the customer confirms, add it to the home and start the plan. No account connection.

## How it works: an AI agent with five tools

Every message goes down one of two paths. **Fast path:** when the right tool is obvious (a problem, a plan question, a reminder request, a service question, and always a gas or electrical emergency), plain code runs the tool at once, the screen shows the card in about 20 ms, and the AI is called **once**, only to explain the result in a sentence or two. **AI path:** when it is not obvious (someone describing their home, small talk, Hindi or Hinglish), the AI reads the message and **chooses which tool to use**, then explains. Either way the tools are fixed code over a hand-written knowledge base, so dates, safety steps and links cannot be invented.

Speed: about 2 seconds to a full answer (it was about 4 seconds when the AI also had to pick the tool), and the card is on screen before the AI has answered. The screen calls `/api/lookup` (no AI) and `/api/chat` (AI) at the same time.

| Tool | Does | AI or fixed rules |
|---|---|---|
| `save_home_profile` | Turns "2BHK, AC, geyser, RO" into a saved list | AI reads the words |
| `build_care_plan` | Dated plan from the care guide | **Fixed rules** |
| `diagnose_problem` | Looks the symptom up in the problem guide; decides if a booking is needed | **Fixed rules** |
| `find_service` | Finds the matching Urban Company page from a fixed list | **Fixed list** |
| `create_reminders` | Offers a calendar file for the plan | Fixed code |

The app opens on a concept Urban Company-style home screen (a mock-up, not connected to any real account). A floating HomeCue button at the bottom right, and the purple strip at the top, open the AI planner as a full app screen with Chat, My plan and My home tabs. On a phone the home screen is a single column; on a laptop it is a full-width page and HomeCue opens as a wide screen with the plan and home in columns. A sample booking card shows the moment the idea targets: right after a happy booking, "Remind me" adds that appliance to HomeCue.

## Hindi, English and the mic

- **Two languages.** English and Hindi (Auto, English, हिन्दी). Hindi in Devanagari or in Roman letters ("mera AC thanda nahi kar raha") gets a Hindi answer. The AI writes its sentence in that language, and the problem cards and plan tasks come from a pre-translated guide (`data/i18n.json`), so the safety steps are fixed text. Matching tolerates spelling slips (`homecue/textnorm.py`). Results and the honest first-run numbers are in `docs/LANGUAGE_RESULTS.md`.
- **The mic.** Tap, speak, and the words are typed into the chat. The browser records a short clip, the server transcribes it with Whisper (Hindi or English) and cleans up obvious slips. Answers are typed, not spoken.
- **More than one of each.** A home can have two ACs or three fans, each with its own room and last-serviced month. Units due in the same month share one plan card ("Air conditioner (Bedroom, Hall)").
- **Urban Company information.** 166 cities and towns, 51 verified service pages and the public Native product facts, from Urban Company's public sitemap. See `docs/UC_COVERAGE.md` for what is and is not covered.
- **Pictures.** Every appliance picture is an original illustration drawn for HomeCue (SVG symbols in `public/index.html`), so there is nothing to license or credit.
- **Phone preview.** On the laptop, `/phone` shows the app in a phone-sized frame; `start-homecue-phone.cmd` lets a real phone on the same Wi-Fi open it (the mic needs https, so it works after deploy).
- **Did that fix it?** After a problem card, "Still not working" gives the next step (a professional), a link, and a plain-text summary of the problem to copy for the booking. Nothing is booked or sent.

Safeguards:

- **Safety first, in code.** Gas and electrical emergencies are detected by patterns before the model answers, and always get the safety steps first. HomeCue never advises opening gas, electrical or sealed parts.
- **No pushing.** Whether a professional is needed comes from the problem guide. If a problem "can wait", HomeCue says so.
- **Only known links.** Any link the model writes that is not in `data/services.json` is removed from the reply.
- **Tool-use safety net.** If the model answers a home question without using a tool that clearly applies, HomeCue runs that tool and lets the model answer again.
- **It never books, calls or messages anyone**, never scrapes Urban Company, and never asks for personal documents. It works from what the customer types and the public guidance in `data/`.
- **If the AI is unavailable**, a no-AI fallback still answers from the same tools, and the plan and reminders keep working.
- **Privacy.** The home profile stays in the visitor's browser. The server stores nothing.

## Knowledge base (`data/`)

- `maintenance.json`: typical upkeep intervals, written by hand from widely published manufacturer and public-safety guidance. Typical, not guarantees.
- `problems.json`: ~30 common faults with likely causes, only-safe first steps, urgency and when to call a professional.
- `services.json`: Urban Company public service pages. URLs were confirmed from public search results; nothing was scraped. `verified: false` entries link the public "all services" page.

## Run locally

```
python scripts/dev_server.py        # http://localhost:8010
python tests/test_tools.py          # 27 unit tests, no AI needed
python scripts/run_eval.py          # scores the live agent (needs the Cloudflare key)
```

Put the key in a git-ignored `.env`:

```
CLOUDFLARE_ACCOUNT_ID=...
CLOUDFLARE_API_TOKEN=...
```

## Deploy (Vercel)

Import the repo as a new Vercel project (Framework preset: **Other**). Add `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` as environment variables. `vercel.json` serves `public/` and runs one Python function per route in `api/`. There are no dependencies and no build step.

Optional environment variables: `HOMECUE_MODEL`, `HOMECUE_FALLBACK_MODEL` (default Gemma 4, then Llama 3.3 70B), `HOMECUE_TIMEOUT`.

## Evaluation

See `docs/EVALUATION_NOTES.md` for the honest history, and `docs/*.md` for per-case results.

## Limits

- Care intervals are typical, not personal; real needs depend on brand, water quality and usage.
- English first. Hindi and Hinglish work for common problems, but coverage is smaller.
- Urban Company availability and prices vary by city; HomeCue links to its public pages and does not state prices.
- A prototype: the knowledge base covers common home items, not everything.
