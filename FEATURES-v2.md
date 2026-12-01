# FEATURES v2 — conversational daily report, PDF export, links, how-to

Read DESIGN-v2.md first. This file defines behaviour. Keep everything from SPEC.md that is not contradicted here.

## 1. Replace the long form with a step-by-step conversation
The Today screen becomes a **guided dialog**. No AI, no chat bubbles from a bot — it is a scripted wizard that
reads like someone asking you about your day, one question at a time.

Steps (each is one screen):
1. **Intro / greeting** — "Let's write up Tuesday 1 December." Date + author + hours. Button: Start.
2. **Activities** — "What did you work on today?" A large textarea, one per line. Hint below in small text.
3. **Training & orientation** — "Anything you taught or learned today?" One row: topic, type
   (training / orientation / self-study), audience, duration. "+ Add another" optional.
4. **Projects** — "Which projects moved today?" One row: project, work done, status, next step, blocker.
   "+ Add another".
5. **Anything else?** — ONE optional step combining the Alara and business-development captures, because the
   user asked for them merged. Sub-heading "Alara documentation" with status select, documents updated list and
   notes; then sub-heading "Business development & plan" with leads (name, stage, next action), meetings,
   proposals and plan notes. It reads as one calm screen, clearly two groups. Fully skippable.
6. **Blockers & tomorrow** — "Anything blocking you? What's first tomorrow?" Two textareas.
7. **Review & export** — full preview, then Save / Copy for Basecamp / Export PDF.

Rules:
- Every step has a visible **Skip** control (skips to the next step, leaving that step empty, and marks the
  step as "skipped" in the progress indicator). The blocklist/tomorrow step is also skippable.
- **Next** advances and validates only lightly (no blocking validation except on the final save).
- Enter on a single-line input advances; Cmd/Ctrl+Enter in a textarea advances. Escape opens Review.
- A **step rail** shows progress: 7 dots, filled green when completed, amber ring when current, hollow when
  pending, a small dash when skipped. Clicking a dot jumps to that step. Labels appear on hover (desktop only).
- **Export is available on every step**, not only the last: a persistent footer bar with
  `Save draft · Copy for Basecamp · Export PDF`. Copy/PDF always use the current in-memory state even if the
  report is incomplete — incomplete sections are simply omitted from the output.
- A **"Back"** control on every step after the first.
- State persists as a draft on every change (existing `sntech.draft` behaviour).

## 2. "How to use" — three coloured steps
At the top of the app, above the conversation, a dismissible strip:
```
(1) Write  (2) Review  (3) Post to Basecamp
```
Three numbered circles in green, amber and blue, with one short line under each:
- **Write** — "Answer a few questions. Skip anything that doesn't apply."
- **Review** — "See the finished report and fix anything."
- **Post to Basecamp** — "One click copies it. Paste into your project's Message Board."
Dismiss (×) stores the choice in localStorage (`sntech.hideHowto`) and can be reopened from Settings.
On mobile it collapses to three dots + a "How this works" link that expands it.

## 3. Links and URLs
- Any field that can contain text should **linkify** URLs: bare `https://...`, `http://...` and bare domains
  like `sn-tec.com` (only when preceded by whitespace/start and followed by whitespace/end/punctuation).
- Linkified URLs render as `<a target="_blank" rel="noopener noreferrer">` in the review preview,
  in the PDF, and as `<a href>` in the rich-HTML Basecamp export. In the plain-text export append the URL
  in angle brackets so the text copy still carries it.
- Add an optional **Links** row in the Review step: "Reference links" — a repeatable list of title + URL,
  rendered at the end of the report under "LINKS". This is for proposals, RFQs, tickets, documents.
- Validate URLs leniently: if a value looks like a URL but is invalid, render it as plain text, never break
  the export.

## 4. Export PDF
- A print-only report view (`.print-doc`) that follows the corporate PDF brand in DESIGN-v2.md.
- "Export PDF" builds that view from current state and calls `window.print()`.
- The app UI must be hidden in print (`@media print { .app { display: none } .print-doc { display: block } }`).
- The print doc must include every completed section, omit empty ones, and paginate cleanly
  (`page-break-inside: avoid` on sections and table rows).
- `@page { size: A4; margin: 18mm }`, plus a running footer with C.R./VAT and page numbers
  (use `position: running()` where supported, else a repeated footer block).
- Also offer **"Download HTML"** as a fallback: saves a standalone branded .html file (Blob download) that the
  user can open and print from any device. This path must not depend on print CSS.

## 5. Keep
All existing features: History (with search), Weekly rollup, Settings (author defaults, Basecamp ids, data
export/import), localStorage upsert by date+author, copy-for-Basecamp text format (SPEC.md §7), print stylesheet,
no libraries, no build step, works from file://.

## Acceptance
1. Opening the app lands on the conversation intro, not a wall of fields.
2. Every step has Back, Skip, Next; the final step has Save, Copy, PDF.
3. Skipping three steps still produces a valid report containing only the answered sections.
4. A URL typed into any text field is clickable in review and in the PDF, and survives the Basecamp copy.
5. "How to use" shows three coloured numbered steps and can be dismissed permanently.
6. "Export PDF" opens the print dialog showing a navy/maroon corporate document — not the playful UI.
7. At 390px the conversation is usable one-handed, 44px targets, no overflow.
