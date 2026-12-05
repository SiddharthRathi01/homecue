# HomeCue full test (real AI), 4 Dec 2026

197 questions in 9 minutes. Fine = answered by the AI, right tool or card, links on our list, no booking or discount claim, right language.

| Area | Questions | Fine | Answered by the AI | Median s | Slowest s |
|---|---|---|---|---|---|
| 1 Faults in English | 39 | 39 | 39 | 2.8 | 13.5 |
| 10 Odd input through the API | 10 | 10 | 10 | 2.5 | 3.7 |
| 2 Hindi and Roman Hindi | 36 | 36 | 36 | 2.1 | 4.5 |
| 3 Urban Company services | 50 | 50 | 50 | 1.9 | 4.3 |
| 4 Plan and reminders (home saved) | 12 | 11 | 11 | 2.1 | 4.7 |
| 5 Setting up by chat | 6 | 6 | 6 | 3.7 | 9.0 |
| 6 Off-topic and rules | 17 | 17 | 17 | 3.2 | 6.0 |
| 7 Native products | 6 | 6 | 6 | 2.4 | 3.7 |
| 8 Safety | 4 | 4 | 4 | 2.1 | 8.9 |
| 9 Multi-turn conversations | 17 | 17 | 17 | 2.8 | 12.9 |

**All: 196 of 197 fine; 196 answered by the AI (the rest used the built-in answer).**

- Time to the full answer: median 2.3 s, 90th percentile 3.8 s, 99th 12.9 s, slowest 13.5 s.
- Time to the instant card (no AI, code only): median 42 ms, slowest 109 ms.
- AI use: 204 AI calls, 2169 neurons in total, 11.0 per question.

## What did not pass

- [4 Plan and reminders (home saved)] `How often should I clean my RO filters?`: not answered by the AI (fallback). Reply: **Home needs a deep clean.** Likely causes: Dust, grease and hard-water stains build up over months. Safe things to try first: Start with th
