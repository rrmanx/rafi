# Meet Rafi — your daily report companion

![Meet Rafi — your daily report companion](assets/rafi-cover-social.png)

**Open it:** https://rrmanx.github.io/rafi/
**Code:** https://github.com/rrmanx/rafi

Rafi asks you a few questions about your day, turns your answers into one clean record, and sends it to
Basecamp or exports it as a branded PDF.

No login. No install required. No training. About two minutes a day.

---

## Why it exists

Most daily reports die in week two, because they are a long form nobody wants to fill in. Rafi asks one
question at a time, lets you skip anything that doesn't apply, and writes the record for you.

---

## Use it in three steps

### 1. Add to your desktop

![The three-step how-to strip shown on first visit](docs/screenshots/step-1-install.png)

Open the link above in Chrome, Edge or Safari, then:
- **Chrome / Edge (desktop):** click the install icon in the address bar. Or menu → *Cast, save and share* → **Install page as app**.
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
Your draft saves itself as you type, so you can close the tab and come back. Answered steps collapse into a
transcript you can scroll back through and edit.

### 3. Copy to Basecamp or export

![The exported PDF: neutral masthead, summary strip, clean project table](docs/screenshots/step-3-export-pdf.png)

On any step, the bar at the bottom gives you:
- **Save draft** — keeps it open for later
- **Copy for Basecamp** — puts the formatted report on your clipboard; paste it into a Message Board post
- **Export PDF** — prints or saves a clean A4 report

The PDF masthead and footer are **yours to set**: open **Settings → Company branding** and add a company name,
a registration line and a footer note. Leave them empty and the export stays generic — so this repository
ships clean, and you brand it privately.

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

Once you save, the report is **final**. History entries cannot be edited — deliberate, so the record stays
trustworthy. Made a mistake? Delete it with the typed confirmation and rewrite it, or duplicate it as a new
draft for another date.

One report per person per day. If a report already exists for that date, Rafi tells you and points you to History.

---

## Dark mode

Rafi follows your operating system. The sun/moon button cycles **auto → light → dark** and remembers the
choice on that device.

---

## Where your data lives

Everything is stored in **your browser's local storage** — no server, no account.

- Reports live on the machine and browser you used.
- Clearing browser data deletes them.
- Move or back them up with **Settings → Export JSON**, then **Import JSON** elsewhere.

Want one shared record across a team? That needs a small backend — see *Roadmap*.

---

## Publishing to Basecamp

**Method 1 — copy and paste (works today).** Press **Copy for Basecamp**, open your project's Message Board,
start a new message and paste. Headings, bullets and links survive.

**Method 2 — direct post (optional, needs a token).** The repo includes `post-to-basecamp.mjs`:

```bash
export BASECAMP_TOKEN=...
node post-to-basecamp.mjs \
  --account <accountId> \
  --project <bucketId> \
  --board <messageBoardId> \
  --file report.json
```

Get a token by registering an OAuth app at https://launchpad.37signals.com/integrations, authorising it, and
exchanging the returned code. The script reads the token only from the environment, never prints it, and prints
full instructions when run with no arguments.

It posts to `https://3.basecampapi.com/{account}/buckets/{project}/message_boards/{board}/messages.json`.

> Tip: a Basecamp **Automatic Check-in** at 16:30 asking "Did you send your Rafi report?" is the nudge that
> keeps a daily habit alive.

---

## For developers

No frameworks, no build step, no dependencies — plain HTML, CSS and JavaScript.

```
index.html              the app
styles.css              all styling (light + dark)
app.js                  all logic
manifest.webmanifest    installable-app metadata
icon-192.png / icon-512.png / rafi-icon.svg
assets/rafi-cover-social.png   social + README cover
post-to-basecamp.mjs    optional Node CLI (Node 18+, built-ins only)
Sample-Daily-Report.pdf a filled example of the PDF export
```

Open `index.html` to run it. `?demo=1` fills a sample report so you can see the PDF and the copy output without
typing anything.

**Deploying:** GitHub Pages serves `main` at the URL above. Any static host works — Netlify Drop, Cloudflare
Pages, or a folder on your own web host.

---

## Roadmap

- Shared record across a team (needs a small backend)
- Weekly summary auto-posted to Basecamp
- Attachments (photos from site visits)
- Arabic interface

---

## Known limitations

- One device per person; reports do not sync between devices (export/import to move them).
- Installing as an app requires the HTTPS URL. It also runs from a local file, but the browser will not offer "Install".
- The PDF is produced by the browser's print dialog — choose "Save as PDF" in the print sheet.

## License

MIT — see [LICENSE](LICENSE).
