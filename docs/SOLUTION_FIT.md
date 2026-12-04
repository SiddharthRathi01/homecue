# Does HomeCue fix the problem we found? (analysis, 4 Dec 2026)

Not proven, because that needs real users. This is what can be checked now: walk the 6 real interviewees through HomeCue and see whether it would have put the right Urban Company service in front of them. `python scripts/solution_fit.py` reproduces the numbers.

## The problem and the hypothesis
Happy customers whose first booking was a one-time home repair rarely book again. When a different need comes up, they do not know Urban Company does it, and nothing reminds them. So they call a saved number or a local provider.

## Walk-through of the six interviewees
Setup is assumed on the day of the first booking, with the appliance just serviced as the only item.

| Person | First booking | Next need | Reminded within 90 days | Reminded within 12 months | Found when they ask |
|---|---|---|---|---|---|
| P1 | Water purifier | Pest control | no | yes | yes |
| P2 | Washing machine | Plumbing | no | **no** | yes |
| P3 | Painting | Electrical | no | yes | yes |
| P4 | AC | Pest control | no | yes | yes |
| P5 | AC | Plumbing | no | **no** | yes |
| P6 | Microwave | Appliance repair | no | **no** | yes |

**Found when they ask: 6 of 6. Reminded within 12 months: 3 of 6. Reminded within 90 days: 0 of 6.**

## What this means
1. **The "don't know Urban Company does it" half is solved on demand.** When someone describes the need, HomeCue finds the right service every time. This is the strongest part.
2. **The "nothing reminds them" half is weak against the 90-day metric.** The plan follows typical service intervals, so right after a service nothing is due for months. The always-included jobs follow the seasons (pest control in May and November, an electrical check in May). Plumbing has only a do-it-yourself check, so it is never offered as an Urban Company job unprompted. For the metric "book again within 90 days", the reminders alone would rarely fire inside the window. What would move behaviour inside 90 days is the reactive path: the customer thinks of HomeCue or the app when something breaks.
3. **The opposite risk for a home with no records.** A home with the usual five appliances and no service dates gets 11 professional jobs in 12 months, 4 of them in the first 90 days, and 9 of the 11 are labelled "No record: worth doing". That wording can push services people do not need, which is the guardrail Part 7 asks us to protect.

## Refinements this suggests (for decision)
1. A first-90-days layer: two or three seasonal cues in the first three months (for example before summer for the AC), explained plainly, without pressure labels.
2. A professional plumbing check in the plan, and wider appliance coverage (microwave, TV), so more real next needs can be reminded.
3. Reword "No record: worth doing" to "Typical for homes like yours", and do not rank by urgency when nothing is known.
4. Treat the post-booking offer as the main entry point, with the always-available button as the second.

## What the user tests must answer
- Do they set it up without being pushed?
- Does the plan or a reminder change what they say they would do next?
- When something breaks, would they open HomeCue (or the app) first?
