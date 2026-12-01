# SNTech Daily Report

A single-page app for SNTech staff to write one structured daily report per day,
keep every entry, and publish the day's report to Basecamp. Built for the 5–6
people who report daily; no accounts, no install, no server.

The report covers activities, training and orientation, projects (including
Alara documentation), business development, blockers and tomorrow's plan.

## Run it

Double-click `index.html`. That is the whole setup.

- No install, no build, no server.
- Works offline and from `file://`.
- Data stays in the browser on that device (see [Where data lives](#where-data-lives)).

Files: `index.html` (markup), `styles.css` (styling), `app.js` (logic). Only
these three are needed to run the app.

## Tabs

The tab bar has four tabs. The Today tab also contains a fifth working area, the
live preview pane.

1. **Today** — the report form, in eight sections: details, activities, training,
   projects, Alara documentation, business development, blockers, tomorrow. The
   draft saves automatically as you type. Buttons: Save report, Copy for
   Basecamp, Download .md, Clear form.
2. **History** — every saved report, newest first. Search all text; view, edit,
   duplicate, export one report as JSON, or delete. Export all / Import JSON move
   the whole set between browsers.
3. **Weekly** — pick any week (Monday to Sunday) and get a merged summary: number
   of reports, days reported, total hours, projects touched with their latest
   status, training entries, Alara documents updated, and leads. "Copy weekly
   summary" copies it for Basecamp.
4. **Settings** — default author, role and location; Basecamp account, project
   and message board IDs plus an OAuth token; a connection test; export, import
   and "Delete all data".
5. **Live preview** (inside Today) — the exact post that "Copy for Basecamp"
   produces. On desktop it sits beside the form; on a phone, open it with the
   Preview button.

## Publish to Basecamp

### Method 1: Copy for Basecamp (primary)

1. Fill in the report and press **Save report**.
2. Press **Copy for Basecamp**. This copies rich text (HTML) plus a plain-text
   fallback.
3. In Basecamp, open the project's **Message Board**, start a new message, and
   paste into the body. Headings, bold labels and bullets are preserved.
4. Set the subject, for example:
   `Daily report — Tuesday 1 December 2026 — Abdulrahman I. Suleiman`

No IDs, token or network access are needed for this method. It is the one to use
day to day.

### Method 2: post-to-basecamp.mjs (optional)

`post-to-basecamp.mjs` posts a saved report through the Basecamp API. It needs
Node 18 or newer and nothing else (no `npm install`).

1. In History, press **Export JSON** on the report you want to post. This gives
   a single report file such as `report-2026-12-01-abdulrahman.json`. The
   **Download .md** button also produces a file this script accepts. "Export
   all" is a multi-report bundle and is rejected; export one report.
2. Get a Basecamp OAuth access token:
   - Register an app at <https://launchpad.37signals.com/integrations>. Note the
     client ID, client secret and the redirect URI you enter.
   - Open this URL while signed in to Basecamp and authorise it:
     `https://launchpad.37signals.com/authorization/new?type=web_server&client_id=YOUR_CLIENT_ID&redirect_uri=YOUR_REDIRECT_URI`
   - The redirect contains `?code=...`. Exchange that code for a token:
     ```sh
     curl -s https://launchpad.37signals.com/authorization/token \
       -d type=web_server -d client_id=YOUR_CLIENT_ID \
       -d client_secret=YOUR_CLIENT_SECRET \
       -d redirect_uri=YOUR_REDIRECT_URI -d code=THE_CODE
     ```
   - Copy `access_token` from the JSON response.
3. Put it in the environment, never in the command line:
   ```sh
   export BASECAMP_TOKEN="your-access-token"
   ```
4. Post:
   ```sh
   node post-to-basecamp.mjs \
     --account 1234567 \
     --project 1234567890 \
     --board 1234567890 \
     --file report-2026-12-01-abdulrahman.json
   ```
   Add `--subject "..."` to override the subject. Without it the script derives
   `Daily report — <weekday D Month YYYY> — <author>` from the report.

The script prints the HTTP status and Basecamp's response body, plus the new
message URL on success. It exits non-zero on failure and explains common errors
(401 token, 403 permission, 404 IDs, 422 payload). Run it with no arguments to
print the usage text.

The account, project and board IDs are the numbers in Basecamp. Open the project
and message board in a browser; the IDs appear in the JSON API URLs, and
**Test Basecamp connection** in Settings confirms the account ID and token.

The token field in Settings is used only by that test button and is kept in this
browser. The CLI does not read it; it reads `BASECAMP_TOKEN` only.

## Where data lives

All data is in this browser's `localStorage`:

| Key | Contents |
| --- | --- |
| `sntech.reports` | Saved reports, newest first |
| `sntech.draft` | The in-progress form, saved as you type |
| `sntech.settings` | Defaults and Basecamp IDs/token, if entered |

To move data to another machine or share it, use **Export all** in History or
Settings, then **Import JSON** on the other browser. Import replaces the reports
in that browser after a confirmation; it does not merge. A single report can be
moved with **Export JSON** in History.

Export files include Settings, including the Basecamp token if one was entered.
Treat an export as sensitive and delete it when no longer needed.

## Deploy the static files

The app is three static files; any static host works. Keep `index.html`,
`styles.css` and `app.js` together, with `styles.css` and `app.js` next to
`index.html`.

- **Netlify Drop** — drag the project folder onto <https://app.netlify.com/drop>.
  You get a URL immediately; no build command or settings.
- **GitHub Pages** — push the folder to a repository, then Settings > Pages >
  Deploy from a branch > root. The app is served at the Pages URL.
- **sn-tec.com host** — copy the same three files into a folder on the existing
  web host (FTP, SFTP or the host's file manager), for example `/daily-report/`.
  No server-side configuration is required.

Serving over HTTPS is preferable: browsers are more reliable about clipboard
permissions there than on `file://`.

## Limitations

- **Per browser, per device.** Reports are not in a database and do not sync.
  The same person on a phone and a laptop has two separate histories; export and
  import to move between them.
- **No multi-user merge.** Five people reporting means five separate histories
  unless reports are exported and combined manually. History import replaces,
  it does not combine.
- **No server and no login.** Anyone who opens a deployed copy sees only the
  data in their own browser. Nothing is uploaded except an optional Basecamp post.
- **The token is local.** If entered in Settings it is stored unencrypted in
  `localStorage` on that machine; `BASECAMP_TOKEN` lives in the shell
  environment. Do not use either on a shared or public computer.
- **Clearing browser data deletes reports.** Export first if the records matter.

## Troubleshooting

**History is empty after clearing browser data.** Clearing cookies/site data,
using a private window, or switching browser or profile gives a fresh, empty
storage area. Restore from an exported JSON file with **Import JSON**. Nothing
can be recovered if there is no export.

**Copy for Basecamp does nothing, or pastes as plain text.** Some browsers block
the clipboard on `file://` or require permission. Allow clipboard access for the
page, or use the fallback: open the preview, select the text and copy it
manually. **Download .md** always works and can be pasted or posted with the
script.

**Dates look different from the report.** Storage and the Basecamp post use ISO
`yyyy-mm-dd`; reports display `Tuesday 1 December 2026`. The date input's visible
format follows the browser locale, so it may show `dd/mm/yyyy`; that is accepted
and normalised on save. The CLI accepts `yyyy-mm-dd` or day-first
`dd-mm-yyyy`/`dd/mm/yyyy` in JSON.

**The API post fails.** The script prints Basecamp's response. 401 means the
token is wrong or revoked; 403 means the user cannot post to that board; 404
means an account, project or board ID is wrong; 422 means Basecamp rejected the
payload. The Settings connection test only verifies the account and token.

**The weekly summary is empty.** It reads saved reports only, from the selected
Monday-to-Sunday range. Save the day's report first, and check the "Week of"
date.
