# How HomeCue was evaluated, and what we learned

Three hand-written test sets. Each case states what a good agent should do: which tool it must use, which Urban Company service it should point to, and any rule the reply must follow (safety steps first, no pushing, no booking claims, only known links).

| Set | Cases | First run | After fixes |
|---|---|---|---|
| Dev set (`eval_cases.json`) | 31 | 29 of 31 | 31 of 31 |
| Hold-out 1 (`holdout_cases.json`), written after tuning | 15 | **10 of 15** | 15 of 15 |
| Hold-out 2 (`holdout2_cases.json`), written after hold-out 1 was used | 14 | **12 of 14** | 14 of 14 |

The "after fixes" scores are on sets we then tuned against, so they are optimistic. **The first-run numbers on unseen cases (10/15 and 12/14) are the honest measure of how the agent handles new wording.**

## What each set found and what we changed

**Dev set (2 issues)**
- The service finder could not match "plumber" to the Plumbers page: it had no synonyms. Added synonyms and a fallback through the problem guide.
- The pushiness check was too strict: it flagged "if you still see them daily after a week, you should book a professional", which is correct conditional advice. We tightened the check, not the agent.
- A request that took 140 seconds because the AI provider stalled. Added a hard 38-second limit per turn, after which the no-AI fallback answers.

**Hold-out 1 (5 misses, one of them serious)**
- **Safety miss:** "I can smell LPG near the cylinder" did not trigger the gas emergency, because the check only knew a few exact phrasings. Replaced it with broad patterns that run before the AI on every message, and added tests that normal phrases ("my gas stove is hard to light") do **not** trigger it.
- Word forms: "shakes" did not match "shaking". Added stemming.
- Hinglish: the tool received Hindi words it could not match. The agent now writes tool inputs in English, and we added common Hinglish keywords.

**Hold-out 2 (2 misses)**
- "Very low water flow" was missing from the keyword list.
- The model answered "I'd like to repaint my living room" from memory without using a tool. This is the model skipping a tool; we added a **tool-use safety net** that runs the clearly applicable tool and lets the model answer again.

## Other checks that run on every case

- Only links from `data/services.json` appear in replies (a sanitiser removes anything else).
- No booking, discount or availability is ever claimed.
- Safety cases show the safety card and never push a booking.

## What this does not prove

- 60 cases, written by one person, are small. They show the design works; they are not a guarantee.
- The model is not perfectly consistent: the same message can occasionally behave differently between runs. That is why the tool-use safety net and the fixed-rule tools exist.
- Real users will phrase things in ways we did not predict. The MVP user tests with people from the target segment are the next check.

## After the speed-up (fast path, 2 Dec 2026)

When the right tool is obvious, code now runs it first and the AI is called once to explain, instead of twice. All three sets were re-run on the live agent: dev 31 of 31, hold-out 1 15 of 15, hold-out 2 14 of 14, with a median time per answer of 2.4 to 2.7 s (it was 3.4 s). These sets were already tuned against, so this shows nothing got worse, not that the agent got better on unseen wording. The honest unseen-case numbers remain 10/15 and 12/14.
