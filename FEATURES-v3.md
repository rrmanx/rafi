# FEATURES v3 — decisions added 1 Dec 2026 (authoritative addendum)
Read together with FEATURES-v2.md and DESIGN-v2.md. Where they conflict, THIS file wins.

## 1. The bot has a name: **Rafi**
The conversation is hosted by a friendly companion called **Rafi** (Arabic: companion). Rafi is NOT an AI —
it is a scripted wizard. Copy must never imply intelligence, never say "I think", never invent content.
Rafi only asks, listens, and confirms. Examples:
- Intro: "Hi, I'm Rafi. Let's write up Tuesday 1 December. Three quick questions and you're done."
- Activities: "What did you get done today, Abdulrahman? One line each is perfect."
- Training: "Did you teach anyone something, or learn something yourself? Skip if not."
- Anything else: "Anything on the Alara files or business development worth recording?"
- Review: "That's everything. Have a look, then send it to Basecamp."
Rafi has a small drawn avatar (inline SVG, a simple friendly face with the green mountain behind it) that
appears beside each question. No animation beyond a gentle opacity fade on step change.

## 2. "How to use" becomes three numbered steps, exactly:
**1 — Add to your desktop**
   "Install it once and it opens like an app. No browser bar, no login."
   Include a small "How" link that explains: open the hosted URL in Chrome/Safari, choose "Install app" /
   "Add to Home Screen", and it appears as an icon.
**2 — Talk with Rafi**
   "Answer a few questions. Skip anything that doesn't apply. Two minutes."
**3 — Copy to Basecamp or export**
   "One click copies the report for your project's Message Board, or export a branded PDF."
Colours: step 1 green, step 2 amber, step 3 blue. Numbered circles, one short line each, dismissible (×),
stored in localStorage `sntech.hideHowto`, reopenable from Settings.

## 3. Installable app (PWA-lite)
Add `manifest.webmanifest` with: name "SNTech Daily Report", short_name "Daily", theme_color #42B458,
background_color #FBFAF7, display standalone, start_url "./index.html", one 192px and one 512px icon.
Icons must be generated as inline SVG data or small PNG files created locally (no external requests).
Add the manifest link and `<meta name="theme-color">` to index.html.
Do NOT add a service worker in this version (it would break file:// use). Note in README that installation
requires the app to be served over https.

## 4. HISTORY IS IMMUTABLE — the important one
Once a report is saved it is **locked forever**. Rules:
- A saved report can never be edited. No edit button anywhere. Opening it from History shows a read-only view.
- The read-only view offers only: **Copy for Basecamp**, **Export PDF**, **Download HTML**, **Duplicate as new
  draft** (creates an empty draft for a NEW date, never copies the old date), and **Delete** (with a typed
  confirmation, because mistakes happen — but no editing).
- Show a small lock glyph with the tooltip "Saved reports can't be edited".
- The draft (in-progress) is the only editable thing. Saving converts draft → locked record and clears the draft.
- If a report already exists for that date+author, saving is blocked with a clear message:
  "A report already exists for 1 December. Open it from History, or change the date."
- Storage shape gains `locked: true` and `lockedAt: ISO`.

## 5. Steps count
7 steps: Intro → Activities → Training → Projects → **Anything else?** (Alara + Business development merged)
→ Blockers & tomorrow → Review & export.
