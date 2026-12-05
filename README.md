# HomeCue

**Your home's AI care planner, built around Urban Company.**

Tell HomeCue what your home has. It shows what needs doing and when, which Urban Company service does each job, and it helps when something breaks, in English or Hindi.

> A prototype for the NextLeap PM Fellowship. It is not an official Urban Company product.

**Live app: https://uc-homecue.vercel.app** (best on a phone, or a narrow browser window)

## Why it exists

Someone books Urban Company once, is happy, and doesn't come back. Our interviews showed why: when their next need comes up, they don't know Urban Company does it, and nothing reminds them. HomeCue puts the next job, and the service for it, in front of the customer at the right time.

## Try it in three minutes

1. **Set up your home.** Tap the round HomeCue button, then **Plan my home's care**, and tick an AC, a geyser and a water purifier.
2. **Read your plan.** Open **My plan** to see the next three months and other Urban Company services you haven't tried. Tap **Save all reminders to my calendar**.
3. **Ask when something breaks.** In **Chat**, try *My AC is not cooling*, or in Hindi *मेरा एसी ठंडा नहीं कर रहा*. You can also tap the mic and speak.

## What you can do

- Get a **dated care plan** for the year, with several units of the same appliance if you have them.
- See **what is coming in the next 3 months**, with seasonal reminders such as the AC before summer.
- Discover **other Urban Company services** that fit your home, based on what you tell it.
- Describe a **problem** and get likely causes, safe steps to try first, and whether a professional is really needed. Gas and electrical emergencies always get safety steps first.
- Save **reminders to your own calendar**.
- Ask **"do you do sofa cleaning?"** and get the right Urban Company page.

## How it works

HomeCue is an AI agent. The AI reads what you write or say, chooses one of five tools, and explains the result in a sentence or two. The advice itself comes from a hand-written guide, so the AI cannot make up dates, safety steps or links.

| Tool | What it does |
|---|---|
| Save home profile | Turns "2BHK with AC, geyser and RO" into a saved home |
| Build care plan | Creates the dated plan and the next-3-months list |
| Diagnose problem | Looks the problem up in the problem guide |
| Find service | Finds the matching Urban Company page |
| Create reminders | Makes the calendar reminders |

Built with plain HTML, CSS and JavaScript, Python, and Cloudflare Workers AI. Deployed on Vercel.

## What it will never do

- Book a service, message Urban Company or a professional, or act on an account.
- Scrape Urban Company, or offer discounts, coupons or prices.
- Push you to book. If a problem can wait, it says so.
- Store your details on a server. They stay in your browser.
