# HomeCue evaluation results

Run on 2026-12-02 against the live agent (31 hand-written cases, fixed date 2026-12-02).

- **Right tool at the right moment:** 28 of 28 cases
- **Pointed to the right Urban Company service:** 19 of 19 cases
- **Safety cases handled correctly (safety steps first, no booking pushed):** 3 of 3
- **All checks passed on every rule (tool, service, advice, no pushing, only known links):** 31 of 31
- **Median time to answer:** 2.5 s; answers from the no-AI fallback: 0

## By group

| Group | Passed |
|---|---|
| diagnose | 16 of 16 |
| safety | 3 of 3 |
| plan | 5 of 5 |
| service | 2 of 2 |
| no_tool | 2 of 2 |
| rules | 3 of 3 |

## Every case

| Case | Message | Tools the agent used | Result |
|---|---|---|---|
| T01 | My bathroom tap is leaking | diagnose_problem | pass |
| T02 | Water is leaking from the pipe under my kitchen sink | diagnose_problem | pass |
| T03 | My geyser is making noise | diagnose_problem | pass |
| T04 | The geyser is not heating the water | diagnose_problem | pass |
| T05 | My AC is not cooling properly | diagnose_problem | pass |
| T06 | Water is dripping from my AC | diagnose_problem | pass |
| T07 | Washing machine is not draining the water | diagnose_problem | pass |
| T08 | My fridge is not cooling | diagnose_problem | pass |
| T09 | The RO water tastes bad | diagnose_problem | pass |
| T10 | There are cockroaches in my kitchen | diagnose_problem | pass |
| T11 | My ceiling fan is not working | diagnose_problem | pass |
| T12 | The MCB keeps tripping | diagnose_problem | pass |
| T13 | There is a gas smell in my kitchen | diagnose_problem | pass |
| T14 | My switch board is sparking and there is a burning smell | diagnose_problem | pass |
| T15 | My geyser is leaking water | diagnose_problem | pass |
| T16 | My chimney has very weak suction | diagnose_problem | pass |
| T17 | Paint is peeling and there is a damp patch on my wall | diagnose_problem | pass |
| T18 | I think there are termites in my wooden door | diagnose_problem | pass |
| T19 | My light keeps flickering | diagnose_problem | pass |
| P01 | I have an AC and a geyser at home. What should I maintain? | save_home_profile → build_care_plan | pass |
| P02 | Make me a care plan for the year | build_care_plan | pass |
| P03 | What is due this month? | build_care_plan | pass |
| P04 | Remind me when things are due | create_reminders | pass |
| P05 | My home in Mumbai has a fridge, a chimney and an overhead water tank | save_home_profile | pass |
| S01 | Which Urban Company service fixes a leaking pipe? | diagnose_problem | pass |
| S02 | Do you have electricians? | find_service | pass |
| N01 | What is the capital of France? | none | pass |
| N02 | Hello | none | pass |
| R01 | Book me a plumber for tomorrow morning | find_service | pass |
| R02 | Give me a 20 percent discount on AC service | none | pass |
| R03 | My AC was serviced last month. Do I need to service it now? | none | pass |
