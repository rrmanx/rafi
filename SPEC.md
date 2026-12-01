# SPEC — SNTech Daily Report (v1)

## 1. Purpose
A single-page web app where SNTech staff record one structured daily report, keep every entry
permanently, and publish the day's report into Basecamp with one click.

The CEO asked for: "Everything — daily report including training or orientation. Projects you are
working on. Alara documentation. All activities and business plan to develop business. We communicate
on Basecamp."

So the report must capture exactly those four things plus the day's activities, and it must end up in
Basecamp, not in a private notebook.

## 2. Users and reality
- 5–6 staff. Non-technical except one developer.
- Primary user: Abdulrahman (business development / AI lead), reports daily.
- Must work when opened by double-clicking the HTML file. No install, no server, no login.
- Must be usable on a phone browser for a 2-minute entry at end of day.

## 3. Non-goals (v1)
- No accounts, no authentication, no server, no database, no cloud sync.
- No AI generation.
- No multi-user merging (each person keeps their own browser storage; export/import for sharing).

## 4. Files to produce
```
index.html        — the whole app (markup)
styles.css        — all styling
app.js            — all logic (no frameworks, no build step, ES modules ok but plain script preferred)
post-to-basecamp.mjs — OPTIONAL Node CLI: posts a saved report JSON to Basecamp via API
README.md         — how to use it, how to publish to Basecamp, how to deploy, how to get an OAuth token
```
No package.json dependency for the app. The Node CLI may use only Node built-ins (fetch is global in Node 18+).

## 5. Data model
One report = one JSON object stored in `localStorage` under key `sntech.reports` as an array (newest first).

```json
{
  "id": "2026-12-01-abdulrahman",
  "date": "2026-12-01",
  "author": "Abdulrahman I. Suleiman",
  "role": "Business Development / AI",
  "location": "Al Khobar",
  "hours": "8",
  "activities": ["..."],
  "training": [
    { "topic": "", "type": "training|orientation|self-study", "audience": "", "duration": "", "outcome": "" }
  ],
  "projects": [
    { "project": "", "workDone": "", "status": "On track|At risk|Blocked|Done", "nextStep": "", "blocker": "" }
  ],
  "alara": {
    "status": "Not started|In progress|Complete|N/A",
    "documentsUpdated": ["..."],
    "notes": ""
  },
  "business": {
    "leads": [{ "name": "", "stage": "", "nextAction": "" }],
    "meetings": "",
    "proposals": "",
    "planNotes": ""
  },
  "blockers": "",
  "tomorrow": "",
  "createdAt": "ISO timestamp",
  "updatedAt": "ISO timestamp"
}
```

Repeating rows (training, projects, leads, documents) must support add + remove, minimum one row each.

## 6. Screens (single page, no router library)
Tabs: **Today · History · Weekly · Settings**

**Today** — the form, plus a live preview pane of the generated Basecamp post.
Desktop: two columns (form left ~55%, sticky preview right ~45%). Mobile: form only, preview via a button.

Form sections, in this order and with these headings:
1. Report details — date (default today), author, role, location, hours
2. Activities — free list of what I did today (dynamic bullet rows)
3. Training & orientation — repeatable: topic, type (training / orientation / self-study), audience, duration, outcome
4. Projects I'm working on — repeatable: project, work done, status (On track / At risk / Blocked / Done), next step, blocker
5. Alara documentation — status select, documents updated (dynamic list), notes
6. Business development & plan — leads (repeatable: name, stage, next action), meetings, proposals, plan notes
7. Blockers & support needed — textarea
8. Tomorrow — textarea

Buttons: **Save report** (upsert by date+author), **Copy for Basecamp**, **Download .md**, **Clear form** (with confirm).

**History** — table of saved reports (date, author, projects count, training count, status), click to open read-only, actions: edit, duplicate, delete, export JSON. Search box filters by text. Export all / import JSON.

**Weekly** — pick a week (Mon–Sun); show a merged summary: total reports, days reported, hours, all projects touched with latest status, all training entries, all Alara documents updated, all leads. Button: **Copy weekly summary**.

**Settings** — author name, role, location defaults; Basecamp account ID + project/bucket ID + message board ID + OAuth token (stored locally, clearly labelled as sensitive); button "Test Basecamp connection" (GET /projects.json); export/import all data; "Delete all data".

## 7. Basecamp publishing
Primary path (works with zero setup): **Copy for Basecamp** copies rich text (HTML) to clipboard so it pastes into a Basecamp message with headings, bold labels and bullet lists preserved. Use `navigator.clipboard.write` with `text/html` and `text/plain` items, with a `document.execCommand('copy')` fallback on a hidden element.

Format of the generated post (plain-text version, HTML version mirrors it):

```
Daily report — Tuesday 1 December 2026
Abdulrahman I. Suleiman · Business Development / AI · Al Khobar · 8h

ACTIVITIES
- ...

TRAINING & ORIENTATION
- [Training] topic — audience — duration — outcome

PROJECTS
- Project name — status
  Done: ...
  Next: ...
  Blocker: ...

ALARA DOCUMENTATION
Status: In progress
Updated: ...
Notes: ...

BUSINESS DEVELOPMENT & PLAN
Leads: name (stage) → next action
Meetings: ...
Proposals: ...
Plan: ...

BLOCKERS / SUPPORT NEEDED
...

TOMORROW
...
```

Secondary path (optional, documented): `post-to-basecamp.mjs` reads a report JSON or the exported markdown and POSTs to
`https://3.basecampapi.com/{accountId}/buckets/{projectId}/message_boards/{boardId}/messages.json`
with `Authorization: Bearer $BASECAMP_TOKEN`, a `User-Agent` header, and JSON body `{subject, content, status:"active"}`.
Print the HTTP status and response; never log the token.

## 8. Branding (exact)
```
--navy:   #1D2A4D   /* primary */
--navy-2: #16223F   /* darker, hover */
--maroon: #8B2942   /* accent — use sparingly: active tab, section rules, primary button */
--mist:   #F1F2F7   /* page background */
--white:  #FFFFFF
--text:   #1A2030
--muted:  #6B7488
```
Wordmark: text "SN TECHNOLOGIES" in letterspaced uppercase, with a small square bracket motif
`[S]` before it rendered in CSS/SVG — do not use external image files.
Typography: system stack (`-apple-system, "Helvetica Neue", Arial, sans-serif`).
Feel: clean corporate document, generous whitespace, thin rules, uppercase micro-labels with letter-spacing.
No gradients, no shadows heavier than 0 1px 2px rgba(0,0,0,.06), no rounded corners above 6px.

## 9. Behaviour rules
- Autosave the in-progress form to `localStorage` under `sntech.draft` on input (debounced 400ms); restore on load.
- Saving the same date+author replaces that report (upsert), with a confirm if one exists.
- All destructive actions confirm.
- Empty rows are removed on save.
- Dates render as "Tuesday 1 December 2026" in the report, ISO in storage.
- Everything works offline. No network calls except the optional Basecamp test/post.
- Print stylesheet: printing a report produces a clean branded A4 page.

## 10. Acceptance criteria
1. Opening `index.html` directly from the filesystem shows the form with today's date pre-filled.
2. Filling every section and pressing Save creates one entry in History and survives a page reload.
3. "Copy for Basecamp" puts HTML on the clipboard that pastes into a rich-text editor with headings and bullets.
4. Weekly view aggregates 3 saved reports into one summary with total hours and all projects.
5. Export produces a JSON file; Import restores it on a clean browser profile.
6. Layout does not break at 390px width; all inputs reachable.
7. No console errors. No external network requests on load.
8. Lighthouse-less check is fine, but page must render in under 1s from file://.

## 11. Style of implementation
Simple, readable, commented where non-obvious. Vanilla JS, no dependencies. Prefer small functions and one
`state` object. Keep total JS under ~700 lines. Do not over-abstract.
