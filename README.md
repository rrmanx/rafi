# Rafi — your daily report companion

**Open it:** https://rrmanx.github.io/sntech-daily-report/
**Code:** https://github.com/rrmanx/sntech-daily-report

Rafi is a small web app that asks you a few questions about your day, turns your answers into one
clean record, and sends it to Basecamp or exports it as a branded SN Technologies PDF.

No login. No install. No training. About two minutes a day.

![Rafi's first screen: the companion asks one question at a time](docs/screenshots/step-2-talk-with-rafi.png)

---

## Why it exists

The CEO asked for a daily report that captures everything — training, projects, business development,
activities, and a plan to develop business. A long form gets abandoned in a week. So Rafi asks one
question at a time, lets you skip anything that doesn't apply, and produces the record for you.

---

## Use it in three steps

### 1. Add to your desktop

![The three-step how-to strip shown on first visit](docs/screenshots/step-1-install.png)

Open the link above in Chrome, Edge or Safari, then:
- **Chrome / Edge (desktop):** the install icon appears in the address bar — click it. Or menu → *Cast, save and share* → **Install page as app**.
- **iPhone / iPad (Safari):** Share → **Add to Home Screen**.
- **Android (Chrome):** menu → **Add to Home screen**.

It then opens in its own window with the Rafi icon, like a normal app.

### 2. Talk with Rafi

![Rafi asking the first question, with the step rail and the live Basecamp preview](docs/screenshots/step-2-talk-with-rafi.png)

Seven short steps, one question at a time:

| Step | What Rafi asks |
|---|---|
| 1 | Date, your name, role, location, hours |
| 2 | What did you get done today? |
| 3 | Anything you taught or learned? *(training / orientation / self-study)* |
| 4 | Which projects moved, and what's next? |
| 5 | Any business development — leads, meetings, proposals? |
| 6 | Anything blocking you? What's first tomorrow? |
| 7 | Review, then save or send |

Every step has **Back**, **Skip** and **Next**. Nothing is compulsory except the date and your name.
Your draft saves itself as you type, so you can close the tab and come back.

### 3. Copy to Basecamp or export

![The exported PDF: navy masthead, summary strip, clean project table](docs/screenshots/step-3-export-pdf.png)

On any step, the bar at the bottom gives you:
- **Save draft** — keeps it open for later
- **Copy for Basecamp** — puts the formatted report on your clipboard; paste it into your project's
  Message Board as a new message
- **Export PDF** — prints or saves a branded SN Technologies PDF (A4, navy masthead, CR/VAT footer)

---

## What gets recorded

- **Activities** — what you actually did
- **Training & orientation** — topic, type, audience, duration, outcome
- **Projects** — work done, status (On track / At risk / Blocked / Done), next step, blocker
- **Business development & plan** — leads, meetings, proposals, plan notes
- **Blockers & tomorrow** — what's in the way and what's next
- **Reference links** — optional, rendered as clickable links everywhere

---

## The one rule: a saved report is locked

Once you save, the report is **final**. History entries cannot be edited — that is deliberate, so the
record is trustworthy across the team. If you made a mistake, you can delete the entry (with a typed
confirmation) and write it again, or duplicate it as a new draft for a different date.

One report per person per day. If a report already exists for that date, Rafi will tell you and point
you to History.

---

## Dark mode

Rafi follows your operating system by default. Use the sun/moon button in the top-right to cycle
**auto → light → dark**; the choice is remembered on that device.

---

## Where your data lives

Everything is stored in **your browser's local storage** — nothing is sent to a server, and there is no
account. That means:

- Your reports live on the machine and browser you used.
- Clearing browser data deletes them.
- To move or back them up: **Settings → Export JSON**, and **Import JSON** on another machine.

If the company later wants one shared record across devices, that requires a small backend — see
*Roadmap* below.

---

## Publishing to Basecamp

**Method 1 — copy and paste (works today, no setup).** Press **Copy for Basecamp**, open your project's
Message Board, start a new message and paste. Headings, bullets and links survive.

**Method 2 — direct post (optional, needs a token).** The repo includes `post-to-basecamp.mjs`:

```bash
export BASECAMP_TOKEN=...          # see below
node post-to-basecamp.mjs \
  --account 5217242 \
  --project <bucketId> \
  --board <messageBoardId> \
  --file report.json
```

To get a token: register an OAuth app at https://launchpad.37signals.com/integrations, authorise it, and
exchange the returned code for an access token. The script never takes the token as an argument and never
prints it; run it with no arguments to see the full instructions.

The script posts to
`https://3.basecampapi.com/{account}/buckets/{project}/message_boards/{board}/messages.json`.

> Tip: turn on a Basecamp **Automatic Check-in** at 16:30 asking "Did you send your Rafi report?" — it is
> the nudge that keeps a daily habit alive.

---

## For developers

No frameworks, no build step, no dependencies. Plain HTML, CSS and JavaScript.

```
index.html              the app
styles.css              all styling (light + dark)
app.js                  all logic
manifest.webmanifest    installable-app metadata
icon-192.png / icon-512.png / rafi-icon.svg
post-to-basecamp.mjs    optional Node CLI (Node 18+, built-ins only)
Sample-Daily-Report.pdf a filled example of the PDF export
SPEC.md / DESIGN*.md / FEATURES*.md   the build specs
```

Run it locally by opening `index.html` — that is all. `?demo=1` fills a sample report so you can see the
PDF and the copy output without typing anything.

**Deploying:** GitHub Pages serves `main` at the URL at the top. Any static host works (Netlify Drop,
Cloudflare Pages, or a folder on the company web host) — just upload the files.

---

## Roadmap

- Shared record across the team (needs a small backend or a Basecamp-first storage model)
- Weekly summary auto-posted to Basecamp
- Attachments (photos from site visits)
- Arabic interface

---

## Known limitations

- One device per person; reports do not sync between devices (export/import to move them).
- Installation as an app requires the HTTPS URL — it works from a local file too, but the browser will not
  offer "Install".
- The PDF is produced by the browser's print dialog, so choose "Save as PDF" in the print sheet.

Built for SN Technologies · C.R. 2052100929 · VAT 3108809572 00003
