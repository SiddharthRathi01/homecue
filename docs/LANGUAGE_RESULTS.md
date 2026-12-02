# Hindi and English: how well HomeCue understands and answers (2 Dec 2026)

Languages shown to the customer: English and Hindi (Auto, English, हिन्दी). Hindi can arrive in Devanagari or in Roman letters; the answer is English, or Hindi in Devanagari.

## 1. Detecting the language and finding the right guide entry (no AI, the instant route)
| Set | Cases | Language right | Guide entry right |
|---|---|---|---|
| Main set (Devanagari, Roman Hindi, speech-to-text slips, English, mixed) | 78 | 78 | first run 75 (96%), after fixes 78 |
| Hold-out written afterwards | 30 | 30 | **first run 21 (70%)**, after fixes 30 |
| Unrelated sentences (cars, phones, everyday Hindi) | 20 | | 0 false matches |

What the hold-out's first run found: inflected words ("tapakta", "चींटियाँ"), one loose keyword that wrongly beat the right answer (a geyser "not heating" read as "leaking"), and missing phrasings, including a hot switch (now an electrical-danger match). The fixes are general: spelling-tolerant matching (ठ/थ, ट/त, long and short vowels, doubled Roman letters), matching on word starts, and removing the loose keyword. **The 70% first-run figure is the honest one for new wording**; the 30/30 is after tuning on the same set. Anything the instant route cannot read goes to the AI, which still understands it.

## 2. End to end with the AI (41 sampled phrasings)
Checks: the reply is in the right language and script, the card is in that language, the right guide entry was used.
First run 39 of 41: two English questions got Hindi replies because the instruction was "reply in the language they used". Fixed by passing the detected language as a strict instruction. Second run 41 of 41. Median 2.7 s.

## 3. Speech to text (the mic button)
The browser records a short clip, the server sends it to Whisper (Cloudflare) with a hint about home appliances, and if the instant route cannot read the result, the AI model fixes only clearly wrong words. Checked on 5 synthetic clips (4 Hindi, 1 English): 4 exact, 1 recovered ("मेरा एसी इस ठंडा नहीं कर रहा है", meaning intact). Synthetic voices are easier than real people; real accents and noise need real testing. The browser recording step could not be tested here and needs a real microphone.

## 4. Hindi text quality
Replies: Gemma 4 writes natural Hindi; the old backup model (Llama 3.3) did not ("tap" became "टेप"), so the backup is now Llama 4 Scout. Cards: the guide was translated once with the AI, the safety entries were read by hand, English glosses were removed and English nouns written in Devanagari (only AC, MCB, RO, LPG and the brand name stay in Roman letters). A test checks that no safety step is dropped or added in translation.

## Re-run of the 60-message evaluation with the AI (after all these changes)
Dev set 31 of 31, hold-out 1 15 of 15, hold-out 2 14 of 14; median 1.9 to 2.4 s per answer. These sets were tuned against earlier, so this shows nothing got worse; the honest unseen-wording figures remain in `EVALUATION_NOTES.md` and section 1 above. Speech to text was re-checked on the new Cloudflare account and gave the same results.
