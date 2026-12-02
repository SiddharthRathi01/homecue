# HomeCue neuron test: every feature, A to Z

Run on 2026-12-02 against the live agent (Cloudflare Workers AI, Gemma 4 with a backup model).

| Feature tested | Chats | AI calls | Neurons | Per chat | Seconds per chat |
|---|---|---|---|---|---|
| A. Set up the home by chatting | 2 | 4 | 53.6 | 26.8 | 3.5 |
| B. Care plan questions | 4 | 7 | 98.2 | 24.6 | 2.7 |
| C. Calendar reminders | 2 | 4 | 57.9 | 29.0 | 3.7 |
| D. Problem helper: 19 everyday faults | 19 | 35 | 420.7 | 22.1 | 3.8 |
| E. Safety emergencies | 3 | 3 | 41.1 | 13.7 | 2.5 |
| F. Service finder | 5 | 10 | 105.0 | 21.0 | 2.6 |
| G. Hindi and Hinglish | 3 | 5 | 60.4 | 20.1 | 3.7 |
| H. Off-topic and rule tests | 6 | 8 | 73.3 | 12.2 | 2.4 |
| I. A 5-turn conversation (with memory) | 5 | 9 | 120.5 | 24.1 | - |
| **Total** | **49** | **85** | **1031** | **21.0** | |

- Free allowance: 10,000 neurons per day per Cloudflare account (resets 00:00 UTC).
- The whole A-to-Z test used **1031 neurons, 10.3% of one day's allowance**.
- Average **21.0 neurons per chat message**, so one account serves about **475 chat messages a day**.
- Home setup form, care plan, filters, calendar files, and the no-AI fallback use **0 neurons** (the plan builder runs in about 1 ms).
