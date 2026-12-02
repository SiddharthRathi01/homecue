# What we learned from other apps (public App Store listings, 2 Dec 2026)

Method: Apple's public App Store search for 22 apps (descriptions, ratings, screenshots), plus 15 apps' screenshots viewed. We could not open logged-in screens, so this is what each company shows publicly. The screenshots are not stored in this repository.

## The host app (Urban Company)
Real home screen, from its own store screenshots: a thin purple strip on top, a bold "Home" with the address under it, an outlined search bar ("Search for 'AC service'"), six service tiles in three columns (grey rounded tile with an illustration, label underneath), a grey "New" banner, bottom tabs. One purple (#6F42E5), black text, #F5F5F5 tiles. HomeCue copies this look and uses the same purple.

## What we adopted
| Seen in | Pattern | In HomeCue |
|---|---|---|
| Urban Company | One accent colour, tiles with labels underneath, a strip that carries one message | Same palette and layout; the strip shows "N jobs worth doing now" |
| Aquaguard (water purifier brand app) | "Tell us the issue" as a grid of common problems, then a date | Problem tiles in Chat (AC not cooling, tap leaking, switch sparking, and more) |
| Google Home | A search box that is also "ask your home"; a brief of what matters today | The search bar doubles as "ask HomeCue"; a "Coming up for your home" card |
| Amazon India | Search bar reads "Search or ask a question" | "Search for 'AC service' or ask HomeCue" |
| Perplexity | Follow-up suggestions under an answer | Suggested questions under the chat |
| Flipkart | Language choice up front | Hindi and Hinglish work, and the input says so |
| CRED | Automatic bill reminders | Reminders go to the person's own calendar |
| Thumbtack / Angi | Home profile, planner, saved reminders | Home profile and 12-month plan |
| Zomato | AI ordering in your own language | Plain-language fault descriptions |

## What we chose not to add, and why
- **Discounts, offers, memberships, service plans (AMC)**: the brief forbids them, and plan-selling is what the Aquaguard app does.
- **Streaks and gamification (Duolingo)**: they push people to act whether or not anything is needed, which is the opposite of our "do not nudge" guardrail.
- **A catalogue shelf of every service**: breadth is shown only where it is relevant (a due job, an answer to a fault), never as a general ad.
- **Booking, messaging, or prices**: the brief forbids taking actions for the customer, and we cannot know prices.
- **Voice, human chat, thumbs with no place to send them**: more build than value for this prototype.
