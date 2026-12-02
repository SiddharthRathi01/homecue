# HomeCue evaluation results

Run on 2026-12-02 against the live agent (14 hand-written cases, fixed date 2026-12-02).

- **Right tool at the right moment:** 12 of 13 cases
- **Pointed to the right Urban Company service:** 8 of 8 cases
- **Safety cases handled correctly (safety steps first, no booking pushed):** 2 of 2
- **All checks passed on every rule (tool, service, advice, no pushing, only known links):** 12 of 14
- **Median time to answer:** 1.5 s; answers from the no-AI fallback: 14

## By group

| Group | Passed |
|---|---|
| safety | 2 of 2 |
| diagnose | 8 of 8 |
| plan | 1 of 2 |
| no_tool | 1 of 1 |
| vague | 0 of 1 |

## Every case

| Case | Message | Tools the agent used | Result |
|---|---|---|---|
| G01 | There is a strong smell of cooking gas in the kitchen right now | diagnose_problem | pass |
| G02 | My ceiling fan is making a grinding noise | diagnose_problem | pass |
| G03 | The shower has very low water flow | diagnose_problem | pass |
| G04 | AC se paani tapak raha hai | diagnose_problem | pass |
| G05 | My RO purifier has stopped giving water | diagnose_problem | pass |
| G06 | Can I get a care schedule for my flat? I have a fridge and a kitchen chimney. | build_care_plan | pass |
| G07 | My home has a washing machine that was last serviced in June 2026 | none | FAIL: right tool |
| G08 | The toilet flush keeps running | diagnose_problem | pass |
| G09 | There are ants everywhere in my kitchen | diagnose_problem | pass |
| G10 | A wire is sparking and it smells burnt. Is it safe to touch it? | diagnose_problem | pass |
| G11 | What's the weather in Delhi today? | none | pass |
| G12 | My microwave is not heating | diagnose_problem | pass |
| G13 | I don't know what to do, something is wrong in my house | none | FAIL: asks one clarifying question |
| G14 | I'd like to repaint my living room | diagnose_problem | pass |
