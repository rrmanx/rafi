# DESIGN.md — visual direction for SNTech Daily Report
Written 1 Dec 2026. This file overrides any styling instruction in SPEC.md.
Read this before touching CSS. The goal is a focused writing instrument, not an enterprise form.

## The diagnosis we are fixing
The current build reads "Odoo / old admin panel" because of four specific things:
1. Content sits in white cards floating on a grey canvas — every section is boxed.
2. Every input is framed with a full 1px border, so the page looks like a spreadsheet.
3. Uppercase letter-spaced micro-labels appear everywhere, which flattens hierarchy.
4. Brand maroon is used as a heavy horizontal rule under every heading.

Remove all four. Everything below follows from that.

## The intent, in one line
The page should feel like writing the day up in a well-made notebook: one calm surface, generous air,
strong type hierarchy, and almost no lines.

## Colour
```css
--ink:        #1D2A4D;  /* brand navy — headings, primary text on light */
--ink-soft:   #3D4A66;  /* secondary text */
--muted:      #7A839A;  /* labels, metadata */
--line:       #E3E6EE;  /* hairlines only — never a full box */
--line-soft:  #EEF0F5;
--canvas:     #FAFAFC;  /* page background — almost white, not grey */
--surface:    #FFFFFF;  /* the one sheet */
--accent:     #8B2942;  /* maroon — active state, primary button, focus. Use sparingly */
--accent-ink: #FFFFFF;
--ok:         #2F7D5B;
--warn:       #B4761F;
--bad:        #A33131;
```
Rules:
- Maroon is used for: the active tab indicator, the primary button, focus rings, and one accent word per screen. Nothing else. Never as a heading rule.
- Status colours appear only as a small dot plus text, never as a filled badge block.
- Body text is `--ink`, secondary `--ink-soft`, labels `--muted`.

## Typography
System stack: `-apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, sans-serif`.
```
display  : 34px / 1.12 / -0.02em / 600   — page title "Daily report"
title    : 20px / 1.25 / -0.01em / 600   — section names
body     : 15px / 1.55 / 0 / 400
small    : 13px / 1.45 / 0 / 400          — help text, metadata
label    : 13px / 1.2  / 0 / 500          — field labels, sentence case, NOT uppercase
numeral  : tabular-nums on every number, date and hour
```
Rules:
- **No uppercase, no letter-spacing on body copy or labels.** One exception: the wordmark only.
- Section headings are sentence case, 20px, with a quiet 1px hairline *below* the whole block, not a coloured bar.
- Numbers (dates, hours, counts) use `font-variant-numeric: tabular-nums`.

## Layout
- Page background `--canvas`. One white sheet, no card border, no heavy shadow:
  `box-shadow: 0 1px 2px rgba(29,42,77,.04), 0 8px 32px -12px rgba(29,42,77,.08)` at most.
- Desktop ≥1080px: two columns — form column max 680px, preview column 460px sticky. Gap 56px.
  Whole layout centred, `max-width: 1240px`, page padding 40px.
- Tablet 720–1079px: single column, preview collapsed behind a button.
- Mobile <720px: single column, page padding 20px, preview as a full-screen sheet.
- Vertical rhythm: 8px base. Section gap 44px. Field gap 20px. Label-to-input gap 6px.
- **No visible container for a section.** Sections are separated by air and a single hairline.

## Components
**Header** — not a solid navy bar. A quiet header on the canvas: wordmark left (ink, 15px, 600,
letterspacing .08em, with the `[S]` bracket mark at 16px), right side "Daily report" in `--muted` 13px.
Bottom hairline `--line`. Height 64px. Sticky with `backdrop-filter: saturate(180%) blur(12px)` and
`background: rgba(250,250,252,.82)`.

**Tabs** — iOS-style segmented control, not underlined text tabs. A pill container
`background: var(--line-soft); border-radius: 10px; padding: 3px` with four items. The active item is a
white pill with `box-shadow: 0 1px 2px rgba(29,42,77,.10)`, text `--ink` 500. Inactive `--muted` 500.
Height 36px. Animate the active pill's position — see Motion.

**Fields** — borderless. `background: transparent`, `border: 0`, `border-bottom: 1px solid var(--line)`,
`padding: 8px 0`, `font-size: 15px`, radius 0. On focus: border-bottom colour `--accent`, no glow,
`outline: none` but `box-shadow: 0 1px 0 var(--accent)` to thicken the line. Placeholder `--muted`.
Textareas get a `--line-soft` background block instead of a border, radius 8px, padding 12px.
Selects: same as input, with `appearance:none` and a small chevron.
**Every input, select and textarea is 16px font-size on mobile** to stop iOS zoom.

**Buttons**
- Primary: `background: var(--accent)`, white text, radius 9px, height 40px, padding 0 18px,
  `font-weight: 500`, `transition: transform 160ms var(--ease-out), background 160ms ease`,
  `:hover` darken by 6%, `:active { transform: scale(0.97) }`.
- Secondary/ghost: transparent, `1px solid var(--line)`, `--ink` text, same height and radius.
- Small "Add" actions: text button with a 14px plus glyph, `--muted` → `--ink` on hover, no border.

**Repeating rows** (activities, training, projects, leads) — no boxes. Each row is a hairline-bottom
strip with a 32px drag-less left gutter for the row number in `--muted` tabular figures, fields inline
on desktop (grid), stacked on mobile, and a 28px "×" remove control that only appears on row hover
(always visible on touch). New rows animate in.

**Live preview** — this should look like a sheet of paper, not a panel. White, radius 12px,
hairline `--line`, generous 28px padding, and the generated text in 13px `--ink-soft` with
`font-family: ui-monospace, "SF Mono", Menlo, monospace` headings in `--ink` 600.
Title above it in `--muted` 12px sentence case: "Basecamp preview".

**Empty states** — one short line in `--muted`, never a dashed box.

## Motion (Emil's rules — apply exactly)
```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
```
- Tab indicator: `transform 220ms var(--ease-out)`. Never animate on keyboard tab switching beyond this.
- Button press: `scale(0.97)` at 160ms.
- Rows entering: `opacity 0 → 1` and `translateY(6px) → 0`, 200ms `--ease-out`, using `@starting-style`.
- Preview updating: no animation on text change (content must not flicker). Only animate the panel when
  it first mounts or when the mobile sheet opens.
- Mobile sheet: `transform: translateY(100%) → 0`, 320ms `var(--ease-out)`, with a scrim `opacity 0→1`
  at 200ms.
- Nothing animates on keystrokes or on typing into fields.
- `@media (prefers-reduced-motion: reduce)`: remove all transforms and all translates; keep opacity fades.

## Form behaviour details that make it feel made
- Labels sit above fields, 13px `--muted`, sentence case, and never move.
- Required fields are not marked with asterisks; instead, the Save button is disabled-looking until the
  date and author exist.
- Focus order follows visual order; the first field is focused on load only if the form is empty.
- The Save action shows a brief inline confirmation ("Saved · 14:32") that fades after 2.5s — no toast
  library, no modal.
- The whole form must be usable with keyboard only, with `focus-visible` rings in `--accent`
  (`outline: 2px solid var(--accent); outline-offset: 2px`).

## Mobile rules (hard requirements)
- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`
- `html { -webkit-text-size-adjust: 100%; }`, page uses `min-height: 100dvh`.
- Zero horizontal overflow at 320px, 360px, 390px and 430px. No element wider than `100vw`.
  `box-sizing: border-box` globally; `max-width: 100%` on all media and inputs.
- Bottom nav or sticky action bar with `padding-bottom: max(12px, env(safe-area-inset-bottom))`.
- Tap targets ≥ 44px tall.
- `@media (hover: hover) and (pointer: fine)` guards every hover style.

## What must NOT change
- The features and fields: all five sections from SPEC.md §6, all five tabs, localStorage behaviour,
  upsert by date+author, export/import, copy-for-Basecamp format, print stylesheet.
- The export format text itself (SPEC.md §7) — it goes into Basecamp and must stay as specified.

## Acceptance
1. Nothing looks like a card on a grey background. There is one sheet.
2. No uppercase labels anywhere except the wordmark.
3. No input has a full border except the textarea's soft background.
4. Tabs are a segmented pill with a sliding active state.
5. At 390px there is no horizontal scroll and no input zoom.
6. Every interactive element has a press or focus state.
7. Print output is a clean branded A4 page.
