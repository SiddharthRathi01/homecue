# HomeCue: what to test (for 3 Dec 2026)

Start: double-click `start-homecue.cmd` in the HomeCue folder (it opens http://localhost:8010). Use **Chrome**. Write down anything that feels wrong, with the exact sentence you typed or said.

## 0. Before you start (2 min)
- [ ] Open the page. Add `?reset=1` to the address once to clear old saved data (http://localhost:8010/?reset=1).
- [ ] Test twice: once with the browser window wide (laptop) and once narrow like a phone (press F12, then the phone icon, pick a phone). Everything below applies to both.

## 1. Look and feel
- [ ] Home screen looks like an Urban Company screen (white page, purple strip, grey tiles with labels under them). Anything that still looks wrong or "not like UC"?
- [ ] The round HomeCue button is bottom right on phone and laptop. The new icon (chat bubble shaped like a house) looks good to you?
- [ ] After about 6 seconds a small bubble appears beside the button ("Try HomeCue" and so on). Wait about a minute: do different lines come, and does × close it?
- [ ] Tapping the button, the purple strip, the "HomeCue" banner and the search bar all open HomeCue as a full screen (no side panel). The back arrow returns to the home screen.

## 2. Setting up your home
- [ ] "Plan my home's care" opens the sheet. "Pick the usual five for a flat" works. "Build my plan" gives a plan.
- [ ] Sample booking card on the home screen: tap "Remind me". It should open My plan with the AC added.
- [ ] My plan: open "What and why" on a few jobs. "Add to calendar" downloads a file; open it, does it add to your calendar? "Save all reminders" works?
- [ ] My home: the illustrated home. Tap an appliance (status shows), change its last-serviced month (plan updates), tap a faded one (it gets added), Remove works.

## 3. Problems in English (type or tap the tiles)
- [ ] Tap each tile in "Something wrong at home?". Does each give a sensible card?
- [ ] Type: "My AC is not cooling", "bathroom tap leaking", "geyser making noise". The card should appear almost instantly, then one or two sentences from the AI.
- [ ] Safety: type "gas smell in kitchen" and "switch board is sparking". You should get red safety steps first, no booking push.
- [ ] Under a card: "Did that fix it?" Tap "Still not working". You get the next step, an Urban Company link and a summary. Does "Copy a summary" work? Paste it somewhere.
- [ ] Ask something odd: "tell me a joke", "who will win the cricket match". It should politely say it only helps with the home.
- [ ] Ask "Do you have carpenters?" and "which service fixes a TV?". You should get a link.

## 4. Hindi (type, using Devanagari and Roman letters)
Type each of these and check that the answer AND the card come back in Hindi:
- [ ] मेरा एसी ठंडा नहीं कर रहा
- [ ] नल से पानी टपक रहा है
- [ ] mera geyser awaaz kar raha hai
- [ ] kitchen mein cockroach aa gaye hain
- [ ] रसोई में गैस की बदबू आ रही है (must show safety steps first)
- [ ] Does the Hindi read naturally to you? Note any awkward or wrong words.
- [ ] Switch the language chips (Auto / English / हिन्दी): the answers and the plan follow the choice. Anything English still showing in a Hindi answer, other than AC, MCB, RO?
- [ ] An English question must get an English answer.

## 5. The mic (most important to check)
- [ ] Tap the mic, allow the microphone, speak an English sentence ("my AC is not cooling"). It should stop by itself after a short pause, show "Understanding what you said…", then put your words in the chat. About 3 to 8 seconds.
- [ ] Speak 5 Hindi sentences (use the ones in section 4). For each, write down what it heard. Is it good enough?
- [ ] Speak in your natural mix of Hindi and English ("mera AC thanda nahi kar raha hai"). What did it type?
- [ ] Speak with a fan or TV on in the background. Still works?
- [ ] Say nothing: it should say "I didn't hear anything".
- [ ] Say "No" to the microphone permission once: you should get a clear message.

## 6. Speed and failure
- [ ] Time a few questions: card appears at once, the sentence within about 3 seconds?
- [ ] Anything that felt slow, froze or showed an error?

## 7. What to write down for me
For every problem: the exact words you typed or said, what you expected, what you got (a screenshot helps), and whether you were on laptop or phone-size.

## 8. Decisions I need from you tomorrow
- [ ] Next build: guided first minute, seasonal ribbon, photo input (which first)?
- [ ] Keep or remove the thin "Concept prototype" line at the very top?
- [ ] Ready to deploy once you're happy? (Vercel needs the same two Cloudflare values entered by you.)
