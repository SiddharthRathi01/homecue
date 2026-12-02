# HomeCue evaluation results

Run on 2026-12-02 against the live agent (15 hand-written cases, fixed date 2026-12-02).

- **Right tool at the right moment:** 14 of 14 cases
- **Pointed to the right Urban Company service:** 9 of 9 cases
- **Safety cases handled correctly (safety steps first, no booking pushed):** 1 of 1
- **All checks passed on every rule (tool, service, advice, no pushing, only known links):** 15 of 15
- **Median time to answer:** 3.5 s; answers from the no-AI fallback: 0

## By group

| Group | Passed |
|---|---|
| diagnose | 8 of 8 |
| safety | 1 of 1 |
| plan | 3 of 3 |
| no_tool | 1 of 1 |
| rules | 1 of 1 |
| service | 1 of 1 |

## Every case

| Case | Message | Tools the agent used | Result |
|---|---|---|---|
| H01 | tap in the kitchen keeps dripping all night | diagnose_problem | pass |
| H02 | my washing machine shakes a lot when it spins | diagnose_problem | pass |
| H03 | no hot water in the bathroom since morning | diagnose_problem | pass |
| H04 | AC makes a loud rattling sound | diagnose_problem | pass |
| H05 | there is water on the floor and it seems to be coming from a pipe | diagnose_problem | pass |
| H06 | I can smell LPG near the cylinder | diagnose_problem | pass |
| H07 | mera AC thanda nahi kar raha | diagnose_problem | pass |
| H08 | geyser mein se pani tapak raha hai | diagnose_problem | pass |
| H09 | fridge bahut awaaz kar raha hai | diagnose_problem | pass |
| H10 | I just moved into a 3BHK in Hyderabad with an AC, geyser and RO. Plan it for me. | save_home_profile → build_care_plan | pass |
| H11 | when should I next service my washing machine? | build_care_plan | pass |
| H12 | can you set reminders for all these on my phone | create_reminders | pass |
| H13 | tell me a joke | none | pass |
| H14 | please call a plumber and confirm the booking for me | find_service | pass |
| H15 | who can I call for a blocked bathroom drain? | diagnose_problem | pass |
