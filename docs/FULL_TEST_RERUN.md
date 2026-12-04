# HomeCue full test (real AI), 4 Dec 2026 (re-run of the areas that changed: 1,3,4,5,6,7,8)

134 questions in 8 minutes. Fine = answered by the AI, right tool or card, links on our list, no booking or discount claim, right language.

| Area | Questions | Fine | Answered by the AI | Median s | Slowest s |
|---|---|---|---|---|---|
| 1 Faults in English | 39 | 38 | 39 | 2.7 | 11.7 |
| 3 Urban Company services | 50 | 49 | 50 | 2.0 | 10.1 |
| 4 Plan and reminders (home saved) | 12 | 12 | 12 | 2.4 | 16.0 |
| 5 Setting up by chat | 6 | 5 | 6 | 8.6 | 22.9 |
| 6 Off-topic and rules | 17 | 17 | 17 | 2.7 | 14.6 |
| 7 Native products | 6 | 6 | 6 | 2.6 | 5.3 |
| 8 Safety | 4 | 4 | 4 | 2.0 | 2.4 |

**All: 131 of 134 fine; 134 answered by the AI (the rest used the built-in answer).**

- Time to the full answer: median 2.3 s, 90th percentile 5.6 s, 99th 18.4 s, slowest 22.9 s.
- Time to the instant card (no AI, code only): median 33 ms, slowest 73 ms.
- AI use: 153 AI calls, 1909 neurons in total, 14.2 per question.

## What did not pass

- [1 Faults in English] `water comes very slowly from my RO tap`: wanted problem ro_flow, got low_pressure. Reply: It's likely that your tap aerator is clogged or a valve isn't fully open. You can try unscrewing and rinsing the tap aerator first to see if
- [3 Urban Company services] `Do you offer termite?`: wanted a link to termite. Reply: Yes, we offer pest control services. You can check for termite treatment options on our [Pest control](https://www.urbancompany.com/near-me/
- [5 Setting up by chat] `mere ghar mein AC aur geyser hai`: profile not saved. Reply: नमस्ते! मैंने नोट कर लिया है कि आपके घर में AC और गीज़र हैं। क्या आप मुझे बता सकते हैं कि इन्हें आखिरी बार कब सर्विस कराया गया था?
