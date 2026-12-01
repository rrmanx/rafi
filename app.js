/* Rafi — daily report companion. Vanilla JS, no dependencies, works from file://. */
(function () {
  'use strict';

  var K = {
    reports: 'sntech.reports', draft: 'sntech.draft', settings: 'sntech.settings',
    hideHowto: 'sntech.hideHowto', theme: 'sntech.theme', hideTranscript: 'sntech.hideTranscript',
    company: 'rafi.company'
  };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var TRAIN = [['t-topic', 'topic'], ['t-type', 'type'], ['t-audience', 'audience'], ['t-duration', 'duration'], ['t-outcome', 'outcome']];
  var TRAIN_DEFAULTS = { type: 'training' };
  var PROJECT = [['p-project', 'project'], ['p-work', 'workDone'], ['p-status', 'status'], ['p-next', 'nextStep'], ['p-blocker', 'blocker']];
  var PROJECT_DEFAULTS = { status: 'On track' };
  var LEAD = [['l-name', 'name'], ['l-stage', 'stage'], ['l-next', 'nextAction']];
  var LINK = [['k-title', 'title'], ['k-url', 'url']];

  var LOCK_SVG = '<svg class="lock-icon" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="3.2" y="7" width="9.6" height="6.8" rx="1.4"></rect><path d="M5.6 7V5.1a2.4 2.4 0 0 1 4.8 0V7"></path></svg>';
  var LOCK_LABEL = "Saved reports can't be edited";

  function lockGlyph() {
    return '<span class="lock" title="' + LOCK_LABEL + '" aria-label="' + LOCK_LABEL + '" role="img">' + LOCK_SVG + '</span>';
  }

  /* Saved records are immutable. Older exports predate the lock fields, so
     normalise them on load rather than leaving a mixed model in storage. */
  function normalizeReport(r) {
    if (!r || typeof r !== 'object') return r;
    if (!Array.isArray(r.links)) r.links = [];
    /* Older exports may contain untouched rows whose select still carried a
       default value. They were never real entries; drop them. */
    if (Array.isArray(r.training)) {
      r.training = r.training.filter(function (t) {
        return t && [t.topic, t.audience, t.duration, t.outcome].some(clean);
      });
    }
    if (Array.isArray(r.projects)) {
      r.projects = r.projects.filter(function (p) {
        return p && [p.project, p.workDone, p.nextStep, p.blocker].some(clean);
      });
    }
    if (r.locked !== true) {
      r.locked = true;
      r.lockedAt = r.lockedAt || r.updatedAt || r.createdAt || new Date().toISOString();
    }
    return r;
  }
  function loadReports() {
    var reports = load(K.reports, []);
    if (!Array.isArray(reports)) return [];
    var changed = false;
    reports = reports.map(function (r) {
      var beforeLocked = r && r.locked;
      var beforeLinks = r && Array.isArray(r.links);
      var out = normalizeReport(r);
      if (!beforeLocked || !beforeLinks) changed = true;
      return out;
    });
    if (changed) store(K.reports, reports);
    return reports;
  }

  function load(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function store(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { toast('This browser is blocking local storage.'); return false; }
  }
  function defaultSettings() { return { author: '', role: '', location: '', account: '', project: '', board: '', token: '' }; }

  /* Optional print branding. Kept under its own key so a fresh browser gets a
     clean, generic Rafi PDF until someone fills these in Settings. */
  function defaultCompany() { return { name: '', registration: '', footer: '' }; }

  /* ?demo=1 fills the draft with a realistic sample for judging the PDF. It is
     view-only: no demo data is ever written to storage. */
  function isDemoMode() {
    try { return new URLSearchParams(window.location.search).get('demo') === '1'; }
    catch (e) { return /[?&]demo=1(?:&|$)/.test(window.location.search); }
  }

  var state = {
    reports: loadReports(),
    settings: Object.assign(defaultSettings(), load(K.settings, {})),
    company: Object.assign(defaultCompany(), load(K.company, {}) || {}),
    week: '',
    view: 'today',
    detailId: null,
    demo: isDemoMode(),
    theme: 'auto'
  };
  if (!Array.isArray(state.reports)) state.reports = [];
  state.week = mondayOf(todayISO());

  var toastTimer;
  function toast(message) {
    var el = $('#toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 3200);
  }

  /* Inline "Saved · 14:32" confirmation, no toast, no modal. */
  var savedTimer;
  function flashSaved() {
    var now = new Date();
    var time = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    var label = 'Saved · ' + time;
    var note = $('#save-note');
    var bar = $('#bar-save');
    if (note) { note.textContent = label; note.classList.add('is-visible'); }
    if (bar) bar.textContent = label;
    clearTimeout(savedTimer);
    savedTimer = setTimeout(function () {
      if (note) note.classList.remove('is-visible');
      if (bar) bar.textContent = 'Save report';
    }, 2500);
  }

  /* ---- Theme: auto -> light -> dark, remembered in sntech.theme ---- */
  var THEME_ORDER = ['auto', 'light', 'dark'];

  /* ?theme=light|dark|auto lets a screenshot or link force a mode without
     changing what is stored for the person using the app. */
  function themeFromQuery() {
    try {
      var value = new URLSearchParams(window.location.search).get('theme');
      return THEME_ORDER.indexOf(value) >= 0 ? value : '';
    } catch (e) { return ''; }
  }
  function storedTheme() {
    try {
      var value = localStorage.getItem(K.theme);
      return THEME_ORDER.indexOf(value) >= 0 ? value : 'auto';
    } catch (e) { return 'auto'; }
  }
  function applyTheme(mode) {
    state.theme = mode;
    /* Auto means "follow the OS": no attribute, so the media query wins. */
    if (mode === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', mode);
    var btn = $('#theme-toggle');
    if (btn) {
      var label = 'Theme: ' + mode;
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    }
  }
  function setTheme(mode, persist) {
    applyTheme(mode);
    if (!persist) return;
    try { localStorage.setItem(K.theme, mode); } catch (e) { /* no storage */ }
  }
  function initTheme() {
    var override = themeFromQuery();
    setTheme(override || storedTheme(), !override);
  }
  function cycleTheme() {
    var next = THEME_ORDER[(THEME_ORDER.indexOf(state.theme) + 1) % THEME_ORDER.length];
    setTheme(next, true);
  }

  /* ---- How this works strip ---- */
  function howtoIsHidden() {
    try { return localStorage.getItem(K.hideHowto) === '1'; } catch (e) { return false; }
  }
  function applyHowtoVisibility() {
    var el = $('#howto');
    var toggle = $('#howto-toggle');
    if (!el) return;
    el.hidden = howtoIsHidden();
    el.classList.remove('is-open');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  }
  function hideHowto() {
    try { localStorage.setItem(K.hideHowto, '1'); } catch (e) { /* no storage */ }
    var el = $('#howto');
    if (el) el.hidden = true;
    toast('How-to guide hidden. Bring it back from Settings.');
  }
  function showHowtoGuide() {
    try { localStorage.removeItem(K.hideHowto); } catch (e) { /* no storage */ }
    var el = $('#howto');
    var toggle = $('#howto-toggle');
    if (!el) return;
    el.hidden = false;
    el.classList.add('is-open');
    if (toggle) toggle.setAttribute('aria-expanded', 'true');
  }

  /* The primary action only looks active once a date and an author exist. */
  function syncSaveState() {
    var ready = /^\d{4}-\d{2}-\d{2}$/.test(isoDate($('#f-date').value)) && !!clean($('#f-author').value);
    $$('#save-btn, #bar-save').forEach(function (btn) {
      btn.classList.toggle('is-idle', !ready);
      btn.setAttribute('aria-disabled', String(!ready));
    });
  }

  /* Segmented control: one white pill slides under the active label. */
  function moveTabIndicator() {
    var inner = $('.tabbar-inner');
    var pill = $('.tab-indicator');
    var active = $('.tab.is-active');
    if (!inner || !pill || !active) return;
    var box = active.getBoundingClientRect();
    var host = inner.getBoundingClientRect();
    pill.style.width = box.width + 'px';
    pill.style.transform = 'translateX(' + Math.round(box.left - host.left) + 'px)';
    pill.classList.add('is-ready');
  }

  function clean(v) { return String(v == null ? '' : v).trim(); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function cap(v) { return v ? v.charAt(0).toUpperCase() + v.slice(1) : ''; }

  function todayISO() {
    var d = new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  }
  /* Storage and posts always use ISO yyyy-mm-dd. Some browsers show dd/mm/yyyy
     text in the date field; accept that and normalise it. */
  function isoDate(value) {
    var v = clean(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    var m = v.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
    if (!m) return '';
    return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  }
  function longDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || '';
    var parts = new Intl.DateTimeFormat('en-GB', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
    }).formatToParts(new Date(iso + 'T00:00:00Z'));
    /* SPEC section 7: "Tuesday 1 December 2026" — no comma. */
    return parts.filter(function (p) { return p.type !== 'literal'; })
      .map(function (p) { return p.value; }).join(' ');
  }
  /* "1 December" for the duplicate-save message. */
  function dayMonth(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || '';
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric', month: 'long', timeZone: 'UTC'
    }).format(new Date(iso + 'T00:00:00Z'));
  }
  function shiftDate(iso, days) {
    var d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }
  function mondayOf(iso) {
    var d = new Date((iso || todayISO()) + 'T00:00:00Z');
    return shiftDate(iso || todayISO(), -((d.getUTCDay() + 6) % 7));
  }

  /* ---- Repeatable rows ---- */
  function makeRow(listSel) {
    var list = $(listSel);
    return $('#' + list.dataset.template).content.firstElementChild.cloneNode(true);
  }
  function addRow(listSel, focus) {
    var sel = listSel.charAt(0) === '#' ? listSel : '#' + listSel;
    var row = makeRow(sel);
    $(sel).appendChild(row);
    if (focus) { var first = $('input, select', row); if (first) first.focus(); }
    scheduleDraft();
  }
  function removeRow(btn) {
    var list = btn.closest('.repeat-list');
    var rows = $$('.repeat-row', list);
    if (rows.length <= 1) {
      $$('input, select', rows[0]).forEach(function (el) {
        if (el.tagName === 'SELECT') el.selectedIndex = 0; else el.value = '';
      });
    } else { btn.closest('.repeat-row').remove(); }
    scheduleDraft();
  }
  function fillLines(listSel, lines) {
    var list = $('#' + listSel);
    list.innerHTML = '';
    (lines && lines.length ? lines : ['']).forEach(function (value) {
      var row = makeRow('#' + listSel);
      $('.activity-input', row).value = value || '';
      list.appendChild(row);
    });
  }
  function readLines(listSel) {
    return $$('#' + listSel + ' input').map(function (el) { return clean(el.value); }).filter(Boolean);
  }
  function fillRows(listSel, fields, items) {
    var list = $('#' + listSel);
    list.innerHTML = '';
    (items && items.length ? items : [{}]).forEach(function (item) {
      var row = makeRow('#' + listSel);
      fields.forEach(function (pair) {
        var el = $('.' + pair[0], row);
        if (!el) return;
        var value = item[pair[1]] == null ? '' : String(item[pair[1]]);
        /* Leave a select's default option in place for a fresh, empty row. */
        if (el.tagName === 'SELECT' && !value) return;
        el.value = value;
      });
      list.appendChild(row);
    });
  }
  /* `defaults` names select values that do not by themselves make a row real
     (a training type or project status on an otherwise untouched row). */
  function readRows(listSel, fields, defaults) {
    return $$('#' + listSel + ' .repeat-row').map(function (row) {
      var item = {};
      fields.forEach(function (pair) {
        var el = $('.' + pair[0], row);
        item[pair[1]] = el ? clean(el.value) : '';
      });
      return item;
    }).filter(function (item) {
      return Object.keys(item).some(function (key) {
        return item[key] && !(defaults && defaults[key] && defaults[key] === item[key]);
      });
    });
  }
  /* Every repeating section keeps at least one (empty) row so it never looks
     like an unfinished "+ Add" button. */
  function ensureRow(listSel) {
    var list = $('#' + listSel);
    if (list && !$('.repeat-row', list)) list.appendChild(makeRow('#' + listSel));
  }

  /* ---- Form <-> report ---- */
  function blankReport() {
    return {
      date: todayISO(), author: '', role: '', location: '', hours: '',
      activities: [], training: [], projects: [],
      business: { leads: [], meetings: '', proposals: '', planNotes: '' },
      blockers: '', tomorrow: '', links: []
    };
  }
  function collectForm() {
    var r = blankReport();
    r.date = isoDate($('#f-date').value);
    r.author = clean($('#f-author').value);
    r.role = clean($('#f-role').value);
    r.location = clean($('#f-location').value);
    r.hours = clean($('#f-hours').value);
    r.activities = readLines('activities-list');
    r.training = readRows('training-list', TRAIN, TRAIN_DEFAULTS);
    r.projects = readRows('projects-list', PROJECT, PROJECT_DEFAULTS);
    r.business.leads = readRows('leads-list', LEAD);
    r.business.meetings = clean($('#f-meetings').value);
    r.business.proposals = clean($('#f-proposals').value);
    r.business.planNotes = clean($('#f-plan-notes').value);
    r.blockers = clean($('#f-blockers').value);
    r.tomorrow = clean($('#f-tomorrow').value);
    r.links = readRows('links-list', LINK);
    return r;
  }
  function fillForm(r) {
    r = r || blankReport();
    $('#f-date').value = isoDate(r.date) || todayISO();
    $('#f-author').value = r.author || '';
    $('#f-role').value = r.role || '';
    $('#f-location').value = r.location || '';
    $('#f-hours').value = r.hours || '';
    fillLines('activities-list', r.activities || []);
    fillRows('training-list', TRAIN, r.training || []);
    fillRows('projects-list', PROJECT, r.projects || []);
    fillRows('links-list', LINK, r.links || []);
    fillRows('leads-list', LEAD, (r.business && r.business.leads) || []);
    $('#f-meetings').value = (r.business && r.business.meetings) || '';
    $('#f-proposals').value = (r.business && r.business.proposals) || '';
    $('#f-plan-notes').value = (r.business && r.business.planNotes) || '';
    $('#f-blockers').value = r.blockers || '';
    $('#f-tomorrow').value = r.tomorrow || '';
    ['activities-list', 'training-list', 'projects-list', 'leads-list', 'links-list']
      .forEach(ensureRow);
    syncSaveState();
  }
  function withDefaults() {
    var r = blankReport();
    r.author = state.settings.author || '';
    r.role = state.settings.role || '';
    r.location = state.settings.location || '';
    return r;
  }

  /* Realistic sample content, used only when the URL carries ?demo=1. */
  function demoReport() {
    var r = blankReport();
    r.date = '2026-12-01';
    r.author = 'Abdulrahman Hassan';
    r.role = 'Business Development Manager';
    r.location = 'Riyadh, Saudi Arabia';
    r.hours = '8.5';
    r.activities = [
      'Prepared the capability statement for the Al-Rajhi tender submission.',
      'Reviewed the client pipeline with Rafi and prioritised three follow-ups for the week.',
      'Coordinated the dashboard UI handover with the delivery team and recorded open questions.'
    ];
    r.training = [{
      topic: 'Pricing and proposal review', type: 'training', audience: 'Sales team (4 people)',
      duration: '1.5 hours', outcome: 'Standardised the discount approval checklist.'
    }];
    r.projects = [
      {
        project: 'Al-Rajhi Group — portal rollout', status: 'On track',
        workDone: 'Completed the discovery workshop and signed off the information architecture.',
        nextStep: 'Send the revised delivery plan on Thursday.', blocker: ''
      },
      {
        project: 'Municipality analytics dashboard', status: 'At risk',
        workDone: 'Waiting on data-access approval from the client IT team.',
        nextStep: 'Escalate the access request to the project sponsor.',
        blocker: 'Client IT has not approved API credentials.'
      }
    ];
    r.business = {
      leads: [
        { name: 'Delta Facilities Co.', stage: 'Qualified', nextAction: 'Send the scoping questionnaire.' },
        { name: 'Noura Al-Faisal', stage: 'Intro call', nextAction: 'Share the service brochure and book a follow-up.' }
      ],
      meetings: 'Met with the procurement team at Delta Facilities Co. to walk through the portal requirements.',
      proposals: '',
      planNotes: 'Focus this week on the two qualified leads and the tender clarification deadline.'
    };
    r.blockers = 'Need confirmation of the API credentials before dashboard work can resume.';
    r.tomorrow = 'Chase the tender clarification response and send the delivery plan to Al-Rajhi Group.';
    r.links = [
      { title: 'Project brief', url: 'https://example.com/project-brief' },
      { title: 'Tender clarification portal', url: 'https://tenders.sa.gov.sa/tender/2026-0417' }
    ];
    return r;
  }

  /* Every edit is written straight to sntech.draft — except in demo mode. */
  function scheduleDraft() {
    if (state.demo) return;
    store(K.draft, collectForm());
  }
  function persistDraft() { scheduleDraft(); }

  function showSaveError(message) {
    var box = $('#save-warning'), text = $('#save-warning-text');
    if (!box || !text) { toast(message); return; }
    text.textContent = message;
    box.hidden = false;
  }
  function clearSaveError() {
    var box = $('#save-warning');
    if (box) box.hidden = true;
  }

  /* The draft is the only editable thing. Saving stamps a locked record and
     clears the draft; it can never overwrite an existing date+author. */
  function saveReport() {
    if (state.demo) { toast('Demo mode — reports cannot be saved.'); return; }
    var r = collectForm();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !r.author) {
      toast('A valid date and an author are required.');
      return;
    }
    var clash = state.reports.some(function (old) {
      return old.date === r.date && clean(old.author).toLowerCase() === r.author.toLowerCase();
    });
    if (clash) {
      var message = 'A report already exists for ' + dayMonth(r.date) +
        '. Open it from History, or change the date.';
      showSaveError(message);
      toast(message);
      return;
    }
    clearSaveError();
    var slug = r.author.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    var now = new Date().toISOString();
    r.id = r.date + '-' + (slug || 'report');
    r.createdAt = now;
    r.updatedAt = now;
    r.locked = true;
    r.lockedAt = now;
    state.reports.unshift(r);
    state.reports.sort(function (a, b) {
      return String(b.date).localeCompare(String(a.date)) || String(b.updatedAt).localeCompare(String(a.updatedAt));
    });
    store(K.reports, state.reports);
    try { localStorage.removeItem(K.draft); } catch (e) { /* no storage */ }

    /* Start a clean draft and open the locked record it became. */
    fillForm(withDefaults());
    renderReviewSummary();
    renderPreview();
    resetSteps();
    renderHistory();
    renderWeekly();
    syncSaveState();
    switchTab('history');
    showDetail(r);
    toast('Report saved and locked. It is now read-only.');
  }

  /* Duplicate deliberately starts an empty draft on a new date. It never
     copies the old date (or its content) into the editable form. */
  function nextFreeDate(author, afterIso) {
    var date = shiftDate(afterIso || todayISO(), 1);
    var guard = 0;
    while (guard < 3660) {
      var clash = state.reports.some(function (x) {
        return x.date === date && clean(x.author).toLowerCase() === clean(author).toLowerCase();
      });
      if (!clash) return date;
      date = shiftDate(date, 1);
      guard += 1;
    }
    return date;
  }
  function duplicateDraft(r) {
    var fresh = blankReport();
    fresh.date = nextFreeDate(r.author, r.date);
    fresh.author = r.author;
    fresh.role = r.role;
    fresh.location = r.location;
    fresh.hours = r.hours;
    fillForm(fresh);
    scheduleDraft();
    renderPreview();
    resetSteps();
    switchTab('today');
    toast('New empty draft for ' + longDate(fresh.date) + '. The saved report is unchanged.');
  }

  /* ---- Links: safe linkification for preview, print and Basecamp HTML ---- */

  /* Common file extensions are not domains, even though "app.js" and
     "notes.txt" look like one to a regex. */
  var FILE_TLDS = {
    js: 1, mjs: 1, cjs: 1, css: 1, html: 1, htm: 1, json: 1, md: 1, txt: 1,
    pdf: 1, png: 1, jpg: 1, jpeg: 1, gif: 1, svg: 1, webp: 1, ico: 1,
    csv: 1, xls: 1, xlsx: 1, doc: 1, docx: 1, ppt: 1, pptx: 1, zip: 1,
    mp3: 1, wav: 1, mp4: 1, mov: 1, heic: 1
  };
  /* Scheme URLs, www hosts, or a bare domain; only at start/after whitespace. */
  var URL_RE = /(^|\s)((?:https?:\/\/|www\.)[^\s<>"']+|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}(?:\/[^\s<>"']*)?)/gi;

  /* Trailing punctuation belongs to the sentence, not the URL. A closing
     bracket is kept when it balances an opening one inside the URL. */
  function trimUrl(value) {
    var url = value, trailing = '';
    while (/[.,;:!?'"\]\}]$/.test(url)) {
      trailing = url.slice(-1) + trailing;
      url = url.slice(0, -1);
    }
    if (/\)$/.test(url)) {
      var opens = (url.match(/\(/g) || []).length;
      var closes = (url.match(/\)/g) || []).length;
      if (opens < closes) {
        trailing = ')' + trailing;
        url = url.slice(0, -1);
      }
    }
    return { url: url, trailing: trailing };
  }

  /* Returns an absolute http(s) URL or '' when the value cannot be a web
     address. Invalid values are rendered as plain text, never as links. */
  function urlHref(value) {
    var raw = clean(value);
    if (!raw) return '';
    var candidate = /^https?:\/\//i.test(raw) ? raw : 'https://' + raw;
    var host = candidate.replace(/^https?:\/\//i, '').split(/[\/?#]/)[0].split(':')[0];
    var tld = host.slice(host.lastIndexOf('.') + 1).toLowerCase();
    if (!tld || FILE_TLDS[tld]) return '';
    try {
      var parsed = new URL(candidate);
      if (!/^https?:$/i.test(parsed.protocol)) return '';
      if (!parsed.hostname || parsed.hostname.indexOf('.') < 0) return '';
      return candidate;
    } catch (e) { return ''; }
  }

  /* Escapes everything first, then turns only valid URLs into anchors. */
  function linkify(text) {
    var src = String(text == null ? '' : text);
    var out = '', last = 0, match;
    URL_RE.lastIndex = 0;
    while ((match = URL_RE.exec(src)) !== null) {
      var raw = match[2];
      var start = match.index + match[1].length;
      var trimmed = trimUrl(raw);
      var href = urlHref(trimmed.url);
      out += esc(src.slice(last, start));
      if (href) {
        out += '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' +
          esc(trimmed.url) + '</a>';
      } else {
        out += esc(trimmed.url);
      }
      out += esc(trimmed.trailing);
      last = start + raw.length;
    }
    out += esc(src.slice(last));
    return out;
  }

  function reportLinks(r) {
    return (r.links || []).map(function (l) {
      return { title: clean(l.title), url: clean(l.url) };
    }).filter(function (l) { return l.title || l.url; });
  }
  function referenceLinksHtml(r) {
    var links = reportLinks(r);
    if (!links.length) return '';
    return '<h2>LINKS</h2><ul>' + links.map(function (l) {
      var href = urlHref(l.url);
      var label = l.title || l.url || 'Link';
      if (href) {
        return '<li><a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' +
          esc(label) + '</a></li>';
      }
      return '<li>' + esc(label) + (l.title && l.url ? ' — ' + esc(l.url) : '') + '</li>';
    }).join('') + '</ul>';
  }

  /* ---- Report text, HTML and markdown (SPEC section 7) ---- */
  function metaLine(r) {
    return [r.author, r.role, r.location, r.hours ? r.hours + 'h' : ''].filter(Boolean).join(' · ');
  }
  function reportText(r) {
    var out = ['Daily report — ' + longDate(r.date), metaLine(r), '', 'ACTIVITIES'];
    (r.activities || []).forEach(function (a) { out.push('- ' + a); });
    out.push('', 'TRAINING & ORIENTATION');
    (r.training || []).forEach(function (t) {
      out.push('- [' + cap(t.type) + '] ' + [t.topic, t.audience, t.duration, t.outcome].filter(Boolean).join(' — '));
    });
    out.push('', 'PROJECTS');
    (r.projects || []).forEach(function (p) {
      out.push('- ' + (p.project || 'Project') + ' — ' + (p.status || ''));
      if (p.workDone) out.push('  Done: ' + p.workDone);
      if (p.nextStep) out.push('  Next: ' + p.nextStep);
      if (p.blocker) out.push('  Blocker: ' + p.blocker);
    });
    out.push('', 'BUSINESS DEVELOPMENT & PLAN');
    var b = r.business || {};
    (b.leads || []).forEach(function (l) {
      out.push('Leads: ' + l.name + ' (' + l.stage + ') → ' + l.nextAction);
    });
    if (b.meetings) out.push('Meetings: ' + b.meetings);
    if (b.proposals) out.push('Proposals: ' + b.proposals);
    if (b.planNotes) out.push('Plan: ' + b.planNotes);
    out.push('', 'BLOCKERS / SUPPORT NEEDED');
    if (r.blockers) out.push(r.blockers);
    out.push('', 'TOMORROW');
    if (r.tomorrow) out.push(r.tomorrow);

    var links = reportLinks(r);
    if (links.length) {
      out.push('', 'LINKS');
      links.forEach(function (l) {
        if (urlHref(l.url)) {
          /* Plain text cannot carry a link label; append the URL in angles. */
          out.push('- ' + (l.title ? l.title + ' <' + l.url + '>' : '<' + l.url + '>'));
        } else {
          out.push('- ' + (l.title ? l.title + (l.url ? ' ' + l.url : '') : l.url));
        }
      });
    }
    return out.join('\n');
  }
  function listHtml(items) {
    return '<ul>' + items.map(function (x) { return '<li>' + linkify(x) + '</li>'; }).join('') + '</ul>';
  }
  function reportHtml(r) {
    var b = r.business || {}, out = [];
    out.push('<h1>Daily report — ' + esc(longDate(r.date)) + '</h1>');
    out.push('<p>' + linkify(metaLine(r)) + '</p>');
    out.push('<h2>ACTIVITIES</h2>' + listHtml(r.activities || []));
    out.push('<h2>TRAINING &amp; ORIENTATION</h2>' + listHtml((r.training || []).map(function (t) {
      return '[' + cap(t.type) + '] ' + [t.topic, t.audience, t.duration, t.outcome].filter(Boolean).join(' — ');
    })));
    out.push('<h2>PROJECTS</h2><ul>' + (r.projects || []).map(function (p) {
      return '<li><strong>' + esc(p.project || 'Project') + '</strong> — ' + linkify(p.status || '') +
        (p.workDone ? '<br>Done: ' + linkify(p.workDone) : '') +
        (p.nextStep ? '<br>Next: ' + linkify(p.nextStep) : '') +
        (p.blocker ? '<br>Blocker: ' + linkify(p.blocker) : '') + '</li>';
    }).join('') + '</ul>');
    out.push('<h2>BUSINESS DEVELOPMENT &amp; PLAN</h2>');
    (b.leads || []).forEach(function (l) {
      out.push('<p>Leads: ' + linkify(l.name) + ' (' + linkify(l.stage) + ') → ' + linkify(l.nextAction) + '</p>');
    });
    if (b.meetings) out.push('<p>Meetings: ' + linkify(b.meetings) + '</p>');
    if (b.proposals) out.push('<p>Proposals: ' + linkify(b.proposals) + '</p>');
    if (b.planNotes) out.push('<p>Plan: ' + linkify(b.planNotes) + '</p>');
    out.push('<h2>BLOCKERS / SUPPORT NEEDED</h2><p>' + linkify(r.blockers || '') + '</p>');
    out.push('<h2>TOMORROW</h2><p>' + linkify(r.tomorrow || '') + '</p>');
    out.push(referenceLinksHtml(r));
    return out.join('');
  }
  function reportMarkdown(r) {
    var body = reportText(r).split('\n').map(function (line) {
      if (/^[A-Z &/]+$/.test(line) && line.length > 3) return '## ' + line;
      return line;
    });
    if (body.length) body[0] = '# ' + body[0];
    return body.join('\n') + '\n';
  }
  function renderPreview() { $('#preview-html').innerHTML = reportHtml(collectForm()); }

  /* ---- Corporate PDF document and standalone HTML export ---- */

  function printIdentityLine(r) {
    return [r.author, r.role, r.location].filter(Boolean).join(' · ');
  }
  function pdfSummaryCell(label, value) {
    return '<div class="pdf-summary-cell"><span class="pdf-summary-label">' + label + '</span>' +
      '<span class="pdf-summary-value">' + esc(value) + '</span></div>';
  }
  function pdfStatus(status) {
    var value = clean(status) || 'On track';
    var key = value.toLowerCase();
    var tone = key === 'at risk' ? 'risk' :
      key === 'blocked' ? 'blocked' : key === 'done' ? 'done' : 'track';
    return '<span class="pdf-status pdf-status-' + tone + '">' +
      '<span class="pdf-dot" aria-hidden="true"></span>' + esc(value) + '</span>';
  }
  function pdfSection(label, body) {
    if (!body) return '';
    return '<section class="pdf-section"><h2 class="pdf-label">' + label + '</h2>' +
      '<div class="pdf-body">' + body + '</div></section>';
  }
  function pdfList(items) {
    return '<ul class="pdf-list">' + items.map(function (item) {
      return '<li>' + item + '</li>';
    }).join('') + '</ul>';
  }

  /* Neutral round Rafi mark used in the PDF masthead. Inline so the standalone
     HTML export and the printed document do not depend on the page's <symbol>. */
  var RAFI_PDF_MARK = '<svg class="pdf-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">' +
    '<circle cx="16" cy="16" r="16" fill="#42B458"></circle>' +
    '<circle cx="11.6" cy="13.4" r="2" fill="#FFFFFF"></circle>' +
    '<circle cx="20.4" cy="13.4" r="2" fill="#FFFFFF"></circle>' +
    '<path d="M10.6 19.2c2.9 3.1 7.9 3.1 10.8 0" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"></path>' +
    '</svg>';

  function pdfCompanyName() { return clean((state.company && state.company.name) || ''); }

  /* Footer left is the registration line, falling back to the footer note. */
  function pdfFooterLeft() {
    var c = state.company || {};
    return clean(c.registration) || clean(c.footer) || '';
  }

  /* CSS string literal with quotes, backslashes, newlines and angle brackets
     escaped so user-entered branding can never close the <style> block. */
  function pdfCssString(value) {
    return '"' + String(value)
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\r?\n/g, '\\A ')
      .replace(/</g, '\\3C ')
      .replace(/>/g, '\\3E ') + '"';
  }

  /* Page numbers live in @page margin boxes. The left box is generated from the
     optional company settings; nothing company-specific is hardcoded. */
  function pdfPageCss() {
    var font = '-apple-system,BlinkMacSystemFont,"Segoe UI","Helvetica Neue",Arial,sans-serif';
    return '@page{size:A4;margin:20mm;' +
      '@bottom-left{content:' + pdfCssString(pdfFooterLeft()) + ';font-family:' + font +
      ';font-size:7.5pt;color:#6B7488;vertical-align:top;padding-top:2mm}' +
      '@bottom-right{content:"Page " counter(page) " of " counter(pages);font-family:' + font +
      ';font-size:7.5pt;color:#6B7488;vertical-align:top;padding-top:2mm}}';
  }

  /* Applied to the live app so window.print() uses the current branding. */
  function updatePdfPageStyle() {
    var el = document.getElementById('pdf-page-style');
    if (!el) {
      el = document.createElement('style');
      el.id = 'pdf-page-style';
      document.head.appendChild(el);
    }
    el.textContent = pdfPageCss();
  }

  /* Builds exactly the document that prints. Empty sections are omitted. */
  function printDocBody(r) {
    r = r || blankReport();
    var date = /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') ? r.date : todayISO();
    var business = r.business || {};
    var activities = r.activities || [];
    var training = r.training || [];
    var projects = r.projects || [];
    var leads = business.leads || [];
    var links = reportLinks(r);

    var out = [];
    var companyName = pdfCompanyName();
    out.push('<header class="pdf-masthead">' +
      '<div class="pdf-masthead-brand">' + RAFI_PDF_MARK +
      '<span class="pdf-company">' + esc(companyName || 'RAFI') + '</span></div>' +
      '<span class="pdf-kicker">DAILY REPORT</span></header>');
    out.push('<div class="pdf-title"><h1>' + esc(longDate(date)) + '</h1>' +
      '<p class="pdf-meta">' + linkify(printIdentityLine(r)) + '</p>' +
      '<div class="pdf-title-rule"></div></div>');
    out.push('<div class="pdf-summary">' +
      pdfSummaryCell('Hours', clean(r.hours) || '—') +
      pdfSummaryCell('Projects', String(projects.length)) +
      pdfSummaryCell('Training', String(training.length)) +
      pdfSummaryCell('Links', String(links.length)) +
      '</div>');

    if (activities.length) {
      out.push(pdfSection('Activities', pdfList(activities.map(linkify))));
    }

    if (training.length) {
      out.push(pdfSection('Training &amp; Orientation', pdfList(training.map(function (t) {
        return linkify('[' + cap(t.type) + '] ' +
          [t.topic, t.audience, t.duration, t.outcome].filter(Boolean).join(' — '));
      }))));
    }

    if (projects.length) {
      var rows = projects.map(function (p) {
        return '<tr>' +
          '<td>' + linkify(p.project || 'Project') + '</td>' +
          '<td>' + pdfStatus(p.status) + '</td>' +
          '<td>' + (p.workDone ? linkify(p.workDone) : '<span class="pdf-quiet">—</span>') + '</td>' +
          '<td>' + (p.nextStep ? linkify(p.nextStep) : '<span class="pdf-quiet">—</span>') + '</td>' +
          '<td>' + (p.blocker ? linkify(p.blocker) : '<span class="pdf-quiet">—</span>') + '</td>' +
          '</tr>';
      }).join('');
      out.push(pdfSection('Projects',
        '<table class="pdf-table"><thead><tr>' +
        '<th class="pdf-col-project">Project</th>' +
        '<th class="pdf-col-status">Status</th>' +
        '<th class="pdf-col-work">Work done</th>' +
        '<th class="pdf-col-next">Next step</th>' +
        '<th class="pdf-col-blocker">Blocker</th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table>'));
    }

    var businessBody = '';
    leads.forEach(function (l) {
      businessBody += '<p>Leads: ' + linkify(l.name) + ' (' + linkify(l.stage) + ') → ' +
        linkify(l.nextAction) + '</p>';
    });
    if (business.meetings) businessBody += '<p>Meetings: ' + linkify(business.meetings) + '</p>';
    if (business.proposals) businessBody += '<p>Proposals: ' + linkify(business.proposals) + '</p>';
    if (business.planNotes) businessBody += '<p>Plan: ' + linkify(business.planNotes) + '</p>';
    out.push(pdfSection('Business Development &amp; Plan', businessBody));

    if (clean(r.blockers)) {
      out.push(pdfSection('Blockers', '<p>' + linkify(r.blockers) + '</p>'));
    }
    if (clean(r.tomorrow)) {
      out.push(pdfSection('Tomorrow', '<p>' + linkify(r.tomorrow) + '</p>'));
    }

    if (links.length) {
      out.push(pdfSection('Links', pdfList(links.map(function (l) {
        var href = urlHref(l.url);
        var label = l.title || l.url || 'Link';
        if (href) {
          return '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' +
            esc(label) + '</a>';
        }
        return esc(label) + (l.title && l.url ? ' — ' + esc(l.url) : '');
      }))));
    }

    /* Fixed in print media so the hairline repeats on every page. */
    out.push('<div class="pdf-footer-rule" aria-hidden="true"></div>');

    return out.join('');
  }

  function renderPrintDoc(report) {
    var doc = $('#print-doc');
    if (!doc) return null;
    doc.innerHTML = printDocBody(report || collectForm());
    return doc;
  }

  /* Used by the address bar's print command too, so a stale report is never
     printed after switching between History and Today. */
  function currentReportForPrint() {
    if (state.view === 'history' && state.detailId) {
      return findReport(state.detailId) || collectForm();
    }
    return collectForm();
  }

  function exportPdf(report) {
    renderPrintDoc(report || currentReportForPrint());
    window.print();
  }

  var PDF_STANDALONE_CSS = [
    '*,*::before,*::after{box-sizing:border-box}',
    'html{-webkit-text-size-adjust:100%}',
    'body{margin:0;background:#F1F2F7;color:#1A2030;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Helvetica Neue",Arial,sans-serif;font-size:10pt;line-height:1.6}',
    '.print-doc{--pdf-navy:#1D2A4D;--pdf-maroon:#8B2942;--pdf-mist:#F1F2F7;--pdf-ink:#1A2030;--pdf-muted:#6B7488;width:210mm;max-width:100%;min-height:297mm;margin:12mm auto;padding:20mm;background:#FFFFFF;color:#1A2030;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    '.pdf-doc{color:#1A2030;font-size:10pt;line-height:1.6}',
    '.pdf-masthead{display:flex;align-items:center;justify-content:space-between;gap:8mm;height:16mm;border-bottom:1px solid #F1F2F7;break-inside:avoid;page-break-inside:avoid}',
    '.pdf-masthead-brand{display:flex;align-items:center;gap:2.5mm;min-width:0}',
    '.pdf-mark{flex:0 0 auto;display:block;width:4.5mm;height:4.5mm}',
    '.pdf-company{color:#1D2A4D;font-size:9.5pt;font-weight:700;letter-spacing:.12em;text-transform:uppercase;line-height:1.2;white-space:nowrap}',
    '.pdf-kicker{color:#6B7488;font-size:8pt;font-weight:600;letter-spacing:.14em;text-transform:uppercase;line-height:1.2;white-space:nowrap}',
    '.pdf-title{padding:9mm 0 7mm;break-inside:avoid;page-break-inside:avoid}',
    '.pdf-title h1{margin:0 0 2.5mm;color:#1D2A4D;font-size:22pt;font-weight:600;line-height:1.15;letter-spacing:-.01em}',
    '.pdf-meta{margin:0;color:#6B7488;font-size:9.5pt;line-height:1.5}',
    '.pdf-title-rule{width:40mm;height:2px;margin-top:5mm;background:#8B2942}',
    '.pdf-summary{display:flex;align-items:stretch;margin:0 0 7mm;border-top:1px solid #F1F2F7;border-bottom:1px solid #F1F2F7;break-inside:avoid;page-break-inside:avoid}',
    '.pdf-summary-cell{flex:1 1 0;min-width:0;padding:3.5mm 4mm}',
    '.pdf-summary-cell+.pdf-summary-cell{border-left:1px solid #F1F2F7}',
    '.pdf-summary-label{display:block;color:#6B7488;font-size:8pt;font-weight:600;letter-spacing:.1em;text-transform:uppercase;line-height:1.2}',
    '.pdf-summary-value{display:block;margin-top:1.5mm;color:#1D2A4D;font-size:14pt;font-weight:600;line-height:1.2;font-variant-numeric:tabular-nums}',
    '.pdf-section{margin:0 0 7mm;break-inside:avoid;page-break-inside:avoid}',
    '.pdf-section:last-of-type{margin-bottom:0}',
    '.pdf-label{display:block;margin:0 0 3mm;padding:0 0 1.5mm;border-bottom:1px solid #F1F2F7;color:#1D2A4D;font-size:8.5pt;font-weight:700;letter-spacing:.12em;text-transform:uppercase;line-height:1.2}',
    '.pdf-body{max-width:88ch;color:#1A2030;font-size:10pt;line-height:1.6}',
    '.pdf-body p{margin:0 0 2mm}',
    '.pdf-body p:last-child{margin-bottom:0}',
    '.pdf-list{margin:0;padding-left:4mm}',
    '.pdf-list li{margin:0 0 1.5mm;break-inside:avoid;page-break-inside:avoid}',
    '.pdf-body a{color:#1D2A4D;text-decoration:underline;text-underline-offset:1px}',
    '.pdf-quiet{color:#6B7488}',
    '.pdf-table{width:100%;max-width:none;border-collapse:collapse;table-layout:fixed;font-size:9.5pt;line-height:1.45}',
    '.pdf-table th{padding:2mm 3mm;border-top:1px solid #1A2030;border-bottom:1px solid #1A2030;background:transparent;color:#6B7488;font-size:8pt;font-weight:600;letter-spacing:.1em;text-transform:uppercase;text-align:left;vertical-align:bottom}',
    '.pdf-table td{padding:3mm;border-bottom:1px solid #F1F2F7;background:transparent;color:#1A2030;text-align:left;vertical-align:top;overflow-wrap:break-word}',
    '.pdf-table tbody tr{break-inside:avoid;page-break-inside:avoid}',
    '.pdf-table td:first-child{font-weight:600}',
    '.pdf-table .pdf-col-project{width:22%}',
    '.pdf-table .pdf-col-status{width:14%}',
    '.pdf-table .pdf-col-work{width:28%}',
    '.pdf-table .pdf-col-next{width:20%}',
    '.pdf-table .pdf-col-blocker{width:16%}',
    '.pdf-status{display:inline-flex;align-items:center;gap:1.8mm;white-space:nowrap}',
    '.pdf-dot{display:inline-block;width:1.8mm;height:1.8mm;border-radius:50%;background:#6B7488}',
    '.pdf-status-track .pdf-dot{background:#42B458}',
    '.pdf-status-risk .pdf-dot{background:#F5B700}',
    '.pdf-status-blocked .pdf-dot{background:#E0533D}',
    '.pdf-status-done .pdf-dot{background:#8B95A6}',
    '.pdf-footer-rule{display:none}',
    '@media print{body{background:#FFFFFF}.print-doc{width:auto;max-width:none;min-height:0;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.pdf-footer-rule{display:block;position:fixed;left:0;right:0;bottom:0;height:1px;background:#F1F2F7}.pdf-section,.pdf-table tr,.pdf-list li{break-inside:avoid;page-break-inside:avoid}}'
  ].join('\n');

  function standaloneHtml(r) {
    var date = /^\d{4}-\d{2}-\d{2}$/.test((r && r.date) || '') ? r.date : todayISO();
    return '<!doctype html>\n<html lang="en-GB">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>Daily report — ' + esc(longDate(date)) + '</title>\n' +
      '<style>\n' + PDF_STANDALONE_CSS + '\n' + pdfPageCss() + '\n</style>\n</head>\n<body>\n' +
      '<div class="print-doc">' + printDocBody(r) + '</div>\n</body>\n</html>\n';
  }

  function reportFileBase(r) {
    var slug = clean(r.author).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return 'daily-report-' + (r.date || todayISO()) + (slug ? '-' + slug : '');
  }
  function downloadHtml(report) {
    var r = report || currentReportForPrint();
    download(reportFileBase(r) + '.html', standaloneHtml(r), 'text/html;charset=utf-8');
    toast('Branded HTML downloaded.');
  }

  /* ---- Today: Rafi's seven scripted steps ---- */
  var STEPS = ['intro', 'activities', 'training', 'projects', 'anything-else', 'blockers-tomorrow', 'review'];
  var stepState = STEPS.map(function () { return 'pending'; });
  var currentStep = 0;

  /* Finished steps fold into a transcript above the live question. */
  var STEP_NAMES = {
    intro: 'Intro',
    activities: 'Activities',
    training: 'Training & orientation',
    projects: 'Projects',
    'anything-else': 'Business development',
    'blockers-tomorrow': 'Blockers & tomorrow',
    review: 'Review & export'
  };
  var transcriptHidden = false;
  try { transcriptHidden = localStorage.getItem(K.hideTranscript) === '1'; } catch (e) { /* no storage */ }

  function stepElement(key) { return $$('.conv-step')[STEPS.indexOf(key)]; }
  function stepQuestion(key) {
    var el = stepElement(key);
    var copy = el && $('.rafi-copy', el);
    return copy ? clean(copy.textContent) : '';
  }
  function joinBits(bits) { return bits.filter(Boolean).join(' · '); }

  /* A short, human answer per step — read from the form so an Edit jump and
     a fresh pass through the step always show the latest wording. */
  function stepAnswer(key) {
    var r = collectForm();
    if (key === 'intro') {
      return joinBits([longDate(r.date), r.author, r.role, r.location, r.hours ? r.hours + 'h' : '']);
    }
    if (key === 'activities') return r.activities.join(' · ');
    if (key === 'training') {
      return r.training.map(function (t) {
        var detail = [cap(t.type) || 'Training', t.audience, t.duration, t.outcome].filter(Boolean).join(' · ');
        return (t.topic || 'Training') + (detail ? ' — ' + detail : '');
      }).join(' · ');
    }
    if (key === 'projects') {
      return r.projects.map(function (p) {
        return (p.project || p.workDone || 'Project') + (p.status ? ' — ' + p.status : '');
      }).join(' · ');
    }
    if (key === 'anything-else') {
      var b = r.business || {}, bits = [];
      if (b.leads && b.leads.length) {
        bits.push('Leads: ' + b.leads.map(function (l) {
          return (l.name || 'Lead') + (l.stage ? ' (' + l.stage + ')' : '');
        }).join(', '));
      }
      if (b.meetings) bits.push('Meetings: ' + b.meetings);
      if (b.proposals) bits.push('Proposals: ' + b.proposals);
      if (b.planNotes) bits.push('Plan: ' + b.planNotes);
      return bits.join(' · ');
    }
    if (key === 'blockers-tomorrow') {
      return joinBits([
        r.blockers ? 'Blockers: ' + r.blockers : '',
        r.tomorrow ? 'Tomorrow: ' + r.tomorrow : ''
      ]);
    }
    if (key === 'review') {
      return r.links.length
        ? 'Reference links: ' + r.links.map(function (l) { return l.title || l.url; }).filter(Boolean).join(', ')
        : 'Ready to send';
    }
    return '';
  }

  /* The mark is defined once in index.html (#rafi-mark); this builds a <use>
     reference to it so transcript rows cannot drift from the header. */
  function rafiFaceNode() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'rafi-avatar-svg');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#rafi-mark');
    svg.appendChild(use);
    return svg;
  }
  function transcriptEditButton(key) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-text transcript-edit';
    btn.setAttribute('data-step', key);
    btn.setAttribute('aria-label', 'Edit ' + STEP_NAMES[key]);
    btn.textContent = 'Edit';
    return btn;
  }
  function applyTranscriptState() {
    var list = $('#transcript');
    var toggle = $('#transcript-toggle');
    if (!list) return;
    list.hidden = transcriptHidden;
    if (toggle) {
      toggle.textContent = transcriptHidden ? 'Show transcript' : 'Hide transcript';
      toggle.setAttribute('aria-expanded', String(!transcriptHidden));
    }
  }
  function renderTranscript() {
    var list = $('#transcript');
    var panel = $('#transcript-panel');
    if (!list || !panel) return;
    list.innerHTML = '';
    var count = 0;
    for (var i = 0; i < currentStep; i += 1) {
      var outcome = stepState[i];
      if (outcome !== 'complete' && outcome !== 'skipped') continue;
      count += 1;
      var key = STEPS[i];
      var skipped = outcome === 'skipped';

      var row = document.createElement('div');
      row.className = 'transcript-row' + (skipped ? ' is-skipped' : '');
      row.setAttribute('data-step', key);

      var q = document.createElement('div');
      q.className = 'transcript-q';
      var avatar = document.createElement('span');
      avatar.className = 'rafi-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      var face = rafiFaceNode();
      if (face) avatar.appendChild(face);
      q.appendChild(avatar);

      if (skipped) {
        var skippedLine = document.createElement('p');
        skippedLine.className = 'transcript-skipped';
        skippedLine.textContent = 'Skipped · ' + STEP_NAMES[key];
        q.appendChild(skippedLine);
        q.appendChild(transcriptEditButton(key));
      } else {
        var questionLine = document.createElement('p');
        questionLine.className = 'transcript-q-line';
        questionLine.textContent = stepQuestion(key);
        q.appendChild(questionLine);
      }
      row.appendChild(q);

      if (!skipped) {
        var answerWrap = document.createElement('div');
        answerWrap.className = 'transcript-answer-wrap';
        var bubble = document.createElement('p');
        bubble.className = 'transcript-answer';
        var bubbleText = document.createElement('span');
        bubbleText.className = 'transcript-answer-text';
        bubbleText.textContent = stepAnswer(key) || '—';
        bubble.appendChild(bubbleText);
        answerWrap.appendChild(bubble);
        answerWrap.appendChild(transcriptEditButton(key));
        row.appendChild(answerWrap);
      }
      list.appendChild(row);
    }
    panel.hidden = count === 0;
    applyTranscriptState();
  }

  /* Keep the live question on screen after advancing. */
  function scrollCurrentStep() {
    var el = $$('.conv-step')[currentStep];
    if (!el) return;
    var reduce = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(function () {
      try {
        el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
      } catch (e) { el.scrollIntoView(); }
    });
  }

  function paintRail() {
    $$('.step-dot').forEach(function (dot, i) {
      dot.classList.toggle('is-complete', stepState[i] === 'complete');
      dot.classList.toggle('is-current', i === currentStep);
      dot.classList.toggle('is-skipped', stepState[i] === 'skipped');
      if (i === currentStep) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
  }
  function renderReviewSummary() {
    var target = $('#review-summary');
    if (target) target.innerHTML = reportHtml(collectForm());
  }
  function showStep(index, moveFocus) {
    currentStep = Math.max(0, Math.min(index, STEPS.length - 1));
    $$('.conv-step').forEach(function (el, i) { el.hidden = i !== currentStep; });
    var date = $('#rafi-date');
    if (date) date.textContent = longDate(isoDate($('#f-date').value) || todayISO());
    if (STEPS[currentStep] === 'review') renderReviewSummary();
    paintRail();
    renderTranscript();
    if (moveFocus !== false) {
      var head = $('.step-headline', $$('.conv-step')[currentStep]);
      if (head) { head.setAttribute('tabindex', '-1'); head.focus({ preventScroll: true }); }
      scrollCurrentStep();
    }
  }
  function leaveStep(outcome) {
    if (outcome === 'back') return;
    stepState[currentStep] = outcome === 'skip' ? 'skipped' : 'complete';
  }
  function goToStep(index, outcome) {
    if (index < 0 || index >= STEPS.length) return;
    if (index !== currentStep) leaveStep(outcome || 'jump');
    persistDraft();
    showStep(index);
  }
  function advance() {
    if (currentStep === STEPS.length - 1) { saveReport(); return; }
    goToStep(currentStep + 1, 'next');
  }
  function skipStep() {
    if (currentStep === STEPS.length - 1) { toast('That is the last step — nothing to skip.'); return; }
    goToStep(currentStep + 1, 'skip');
  }
  function backStep() { if (currentStep > 0) goToStep(currentStep - 1, 'back'); }
  function resetSteps() {
    stepState = STEPS.map(function () { return 'pending'; });
    showStep(0, false);
  }

  function writeClipboard(html, text) {
    if (navigator.clipboard && window.ClipboardItem && navigator.clipboard.write) {
      return navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' })
      })]).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }
  function download(filename, content, type) {
    var url = URL.createObjectURL(new Blob([content], { type: type || 'text/plain;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function exportData() {
    download('rafi-reports-' + todayISO() + '.json', JSON.stringify({
      app: 'Rafi — Daily Report', version: 1, exportedAt: new Date().toISOString(),
      reports: state.reports, settings: state.settings, company: state.company
    }, null, 2), 'application/json;charset=utf-8');
    toast('Export downloaded.');
  }
  function importData() { $('#import-file').click(); }
  function handleImportFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        var reports = Array.isArray(data) ? data : data.reports;
        if (!Array.isArray(reports)) throw new Error('No reports array in file');
        if (!confirm('Replace all reports in this browser with ' + reports.length + ' imported report(s)?')) return;
        state.reports = reports.map(normalizeReport);
        state.detailId = null;
        if (!Array.isArray(data) && data.settings) {
          state.settings = Object.assign(defaultSettings(), data.settings);
          fillSettings();
          store(K.settings, state.settings);
        }
        if (!Array.isArray(data) && data.company) {
          state.company = Object.assign(defaultCompany(), data.company);
          fillSettings();
          store(K.company, state.company);
          updatePdfPageStyle();
        }
        store(K.reports, state.reports);
        renderHistory();
        renderWeekly();
        toast('Imported ' + reports.length + ' report(s).');
      } catch (e) { toast('Import failed: not a valid Rafi JSON export.'); }
    };
    reader.readAsText(file);
  }

  /* ---- History ---- */
  function reportStatus(r) {
    var statuses = (r.projects || []).map(function (p) { return p.status; });
    if (statuses.indexOf('Blocked') >= 0) return 'Blocked';
    if (statuses.indexOf('At risk') >= 0) return 'At risk';
    if (statuses.indexOf('On track') >= 0) return 'On track';
    if (statuses.length && statuses.every(function (s) { return s === 'Done'; })) return 'Done';
    return '—';
  }
  function findReport(id) {
    return state.reports.filter(function (r) { return r.id === id; })[0];
  }
  /* Status is a dot plus text, never a filled badge. */
  function statusDot(status) {
    var cls = status === 'Blocked' ? 'dot-bad'
      : status === 'At risk' ? 'dot-warn'
      : (status === 'Done' || status === 'On track') ? 'dot-ok' : '';
    return '<span class="dot ' + cls + '" aria-hidden="true"></span>';
  }
  function renderHistory() {
    var q = clean($('#history-search').value).toLowerCase();
    var rows = state.reports.filter(function (r) {
      return !q || JSON.stringify(r).toLowerCase().indexOf(q) >= 0;
    });
    if (!rows.length) {
      $('#history-body').innerHTML = '<tr class="empty-row"><td colspan="6">No saved reports match.</td></tr>';
      return;
    }
    $('#history-body').innerHTML = rows.map(function (r) {
      var id = esc(r.id);
      var status = reportStatus(r);
      return '<tr><td>' + esc(r.date) + '</td><td>' + esc(r.author) + '</td><td>' + (r.projects || []).length +
        '</td><td>' + (r.training || []).length + '</td><td>' +
        lockGlyph() + statusDot(status) + esc(status) + '</td>' +
        '<td class="actions">' +
        '<button type="button" class="btn btn-quiet" data-act="view" data-id="' + id + '">View</button>' +
        '<button type="button" class="btn btn-quiet" data-act="duplicate" data-id="' + id + '">Duplicate</button>' +
        '<button type="button" class="btn btn-quiet" data-act="export" data-id="' + id + '">Export JSON</button>' +
        '<button type="button" class="btn btn-quiet btn-danger" data-act="delete" data-id="' + id + '">Delete</button>' +
        '</td></tr>';
    }).join('');
  }

  /* The only view a saved report has: read-only, no inputs, no edit control. */
  function showDetail(r) {
    state.detailId = r.id;
    var id = esc(r.id);
    $('#detail-view').hidden = false;
    $('#detail-view').innerHTML =
      '<p class="locked-note">' + lockGlyph() + 'Saved reports can\'t be edited</p>' +
      '<div class="detail-actions">' +
      '<button type="button" class="btn btn-primary" data-act="copy" data-id="' + id + '">Copy for Basecamp</button>' +
      '<button type="button" class="btn btn-ghost" data-act="pdf" data-id="' + id + '">Export PDF</button>' +
      '<button type="button" class="btn btn-ghost" data-act="html" data-id="' + id + '">Download HTML</button>' +
      '<button type="button" class="btn btn-ghost" data-act="duplicate" data-id="' + id + '">Duplicate as new draft</button>' +
      '<button type="button" class="btn btn-text btn-danger" data-act="delete" data-id="' + id + '">Delete</button>' +
      '<button type="button" class="btn btn-text" data-act="close">Close</button>' +
      '</div>' + reportHtml(r);
  }
  function historyAction(btn) {
    var r = findReport(btn.dataset.id), act = btn.dataset.act;
    if (act === 'close') {
      $('#detail-view').hidden = true;
      state.detailId = null;
      return;
    }
    if (!r) return;
    if (act === 'view') showDetail(r);
    if (act === 'copy') {
      writeClipboard(reportHtml(r), reportText(r)).then(function (ok) {
        toast(ok ? 'Copied for Basecamp (rich text).' : 'Copy failed — select the report text and copy manually.');
      });
    }
    if (act === 'pdf') exportPdf(r);
    if (act === 'html') downloadHtml(r);
    if (act === 'duplicate') duplicateDraft(r);
    if (act === 'export') {
      download('report-' + r.id + '.json', JSON.stringify(r, null, 2), 'application/json;charset=utf-8');
    }
    if (act === 'delete') {
      var answer = prompt('Delete the report for ' + r.author + ' on ' + longDate(r.date) +
        '?\n\nThis cannot be undone. Type DELETE to confirm.');
      if (answer === null) return;
      if (answer.trim().toUpperCase() !== 'DELETE') {
        toast('Delete cancelled. Type DELETE to confirm.');
        return;
      }
      state.reports = state.reports.filter(function (x) { return x.id !== r.id; });
      store(K.reports, state.reports);
      $('#detail-view').hidden = true;
      state.detailId = null;
      renderHistory();
      renderWeekly();
      toast('Report deleted.');
    }
  }

  /* ---- Weekly ---- */
  function weekData() {
    var mon = mondayOf(state.week || todayISO()), sun = shiftDate(mon, 6);
    var reports = state.reports.filter(function (r) { return r.date >= mon && r.date <= sun; });
    var projects = {}, latest = {}, training = [], leads = [], hours = 0;
    var days = {};
    reports.forEach(function (r) {
      days[r.date] = true;
      hours += parseFloat(r.hours) || 0;
      (r.projects || []).forEach(function (p) {
        if (!p.project) return;
        var key = p.project.toLowerCase();
        var stamp = String(r.date) + String(r.updatedAt || '');
        if (!projects[key] || stamp > latest[key]) { projects[key] = p; latest[key] = stamp; }
      });
      (r.training || []).forEach(function (t) { if (t.topic || t.type) training.push(t); });
      (((r.business || {}).leads) || []).forEach(function (l) { if (l.name) leads.push(l); });
    });
    return {
      mon: mon, sun: sun, count: reports.length, days: Object.keys(days).length, hours: hours,
      projects: Object.keys(projects).map(function (k) { return projects[k]; }),
      training: training, leads: leads
    };
  }
  function weekText(d) {
    var out = ['Weekly summary — ' + longDate(d.mon) + ' to ' + longDate(d.sun), '',
      'Reports: ' + d.count, 'Days reported: ' + d.days, 'Hours: ' + d.hours, '',
      'PROJECTS TOUCHED'];
    d.projects.forEach(function (p) { out.push('- ' + p.project + ' — ' + (p.status || '')); });
    out.push('', 'TRAINING & ORIENTATION');
    d.training.forEach(function (t) { out.push('- [' + cap(t.type) + '] ' + t.topic); });
    out.push('', 'LEADS');
    d.leads.forEach(function (l) { out.push('- ' + l.name + ' (' + l.stage + ') → ' + l.nextAction); });
    return out.join('\n');
  }
  function weekHtml(d) {
    var h = '<h1>Weekly summary — ' + esc(longDate(d.mon)) + ' to ' + esc(longDate(d.sun)) + '</h1>';
    h += '<div class="stat-grid"><div class="stat"><b>' + d.count + '</b><span>Reports</span></div>' +
      '<div class="stat"><b>' + d.days + '</b><span>Days reported</span></div>' +
      '<div class="stat"><b>' + d.hours + '</b><span>Hours</span></div></div>';
    h += '<div class="summary-block"><h2>Projects touched</h2>' + (d.projects.length
      ? listHtml(d.projects.map(function (p) { return p.project + ' — ' + (p.status || ''); }))
      : '<p class="hint">None.</p>') + '</div>';
    h += '<div class="summary-block"><h2>Training &amp; orientation</h2>' + (d.training.length
      ? listHtml(d.training.map(function (t) { return '[' + cap(t.type) + '] ' + t.topic; }))
      : '<p class="hint">None.</p>') + '</div>';
    h += '<div class="summary-block"><h2>Leads</h2>' + (d.leads.length
      ? listHtml(d.leads.map(function (l) { return l.name + ' (' + l.stage + ') → ' + l.nextAction; }))
      : '<p class="hint">None.</p>') + '</div>';
    return h;
  }
  function renderWeekly() {
    $('#week-date').value = state.week || todayISO();
    $('#weekly-summary').innerHTML = weekHtml(weekData());
  }

  /* ---- Settings ---- */
  function fillSettings() {
    ['author', 'role', 'location', 'account', 'project', 'board', 'token'].forEach(function (key) {
      $('#s-' + key).value = state.settings[key] || '';
    });
    var c = state.company || {};
    $('#s-company-name').value = c.name || '';
    $('#s-company-registration').value = c.registration || '';
    $('#s-company-footer').value = c.footer || '';
  }
  function persistSettings() {
    ['author', 'role', 'location', 'account', 'project', 'board', 'token'].forEach(function (key) {
      state.settings[key] = clean($('#s-' + key).value);
    });
    store(K.settings, state.settings);
  }
  function persistCompany() {
    ['name', 'registration', 'footer'].forEach(function (key) {
      state.company[key] = clean($('#s-company-' + key).value);
    });
    store(K.company, state.company);
    updatePdfPageStyle();
    renderPrintDoc(collectForm());
  }
  function testBasecamp() {
    var s = state.settings;
    if (!s.account || !s.token) { $('#basecamp-result').textContent = 'Enter the account ID and OAuth token first.'; return; }
    $('#basecamp-result').textContent = 'Connecting…';
    fetch('https://3.basecampapi.com/' + encodeURIComponent(s.account) + '/projects.json', {
      headers: { 'Authorization': 'Bearer ' + s.token, 'Accept': 'application/json' }
    }).then(function (res) {
      $('#basecamp-result').textContent = 'HTTP ' + res.status + (res.ok ? ' — connected.' : ' — check account ID and token.');
    }).catch(function (err) {
      $('#basecamp-result').textContent = 'Connection failed: ' + err.message;
    });
  }

  /* ---- Tabs and wiring ---- */
  function setPreview(open) {
    var col = $('#preview-col');
    var scrim = $('#preview-scrim');
    col.classList.toggle('is-open', open);
    document.body.classList.toggle('preview-open', open);
    $('#preview-open').setAttribute('aria-expanded', String(open));
    if (scrim) scrim.classList.toggle('is-open', open);
    if (open) {
      var close = $('#preview-close');
      if (close && close.offsetParent !== null) close.focus({ preventScroll: true });
    }
  }

  function switchTab(name) {
    $$('.tab').forEach(function (b) {
      var on = b.dataset.tab === name;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    $$('.panel').forEach(function (p) {
      var on = p.id === 'panel-' + name;
      p.hidden = !on;
      p.classList.toggle('is-active', on);
    });
    state.view = name;
    if (name !== 'today') setPreview(false);
    if (name === 'history') renderHistory();
    if (name === 'weekly') renderWeekly();
    moveTabIndicator();
    window.scrollTo(0, 0);
  }

  function init() {
    initTheme();
    var draft = load(K.draft, null);
    fillForm(state.demo ? demoReport() : (draft && typeof draft === 'object' ? draft : withDefaults()));
    fillSettings();
    updatePdfPageStyle();
    renderPrintDoc(collectForm());
    renderPreview();
    renderHistory();
    renderWeekly();
    moveTabIndicator();

    showStep(0, false);

    /* Only focus the first field when there is nothing to resume. */
    if (!state.demo && !draft && !$('#f-author').value &&
        window.matchMedia('(min-width: 900px) and (pointer: fine)').matches) {
      $('#f-date').focus({ preventScroll: true });
    }

    $$('.tab').forEach(function (b) { b.addEventListener('click', function () { switchTab(b.dataset.tab); }); });

    /* Arrow keys move through the segmented control. */
    $('.tabbar-inner').addEventListener('keydown', function (e) {
      if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].indexOf(e.key) < 0) return;
      var tabs = $$('.tab');
      var i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      if (e.key === 'ArrowRight') i = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') i = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') i = 0;
      else i = tabs.length - 1;
      tabs[i].focus();
      switchTab(tabs[i].dataset.tab);
    });

    var resizeTick = false;
    window.addEventListener('resize', function () {
      if (resizeTick) return;
      resizeTick = true;
      requestAnimationFrame(function () {
        resizeTick = false;
        moveTabIndicator();
        if (window.innerWidth >= 1080 && document.body.classList.contains('preview-open')) setPreview(false);
      });
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveTabIndicator);

    $('#report-form').addEventListener('submit', function (e) { e.preventDefault(); saveReport(); });
    function onFormMutation() {
      renderPreview();
      scheduleDraft();
      syncSaveState();
      if (STEPS[currentStep] === 'review') renderReviewSummary();
      clearSaveError();
    }
    $('#report-form').addEventListener('input', onFormMutation);
    $('#report-form').addEventListener('change', onFormMutation);

    /* Enter advances from single-line fields; Cmd/Ctrl+Enter from a textarea. */
    $('#report-form').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing) return;
      var field = e.target;
      if (field.tagName === 'TEXTAREA') {
        if (e.metaKey || e.ctrlKey) { e.preventDefault(); advance(); }
        return;
      }
      if (field.tagName === 'INPUT' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        advance();
      }
    });

    $('#report-form').addEventListener('click', function (e) {
      var nav = e.target.closest('.step-back, .step-skip, .step-next');
      if (!nav) return;
      if (nav.classList.contains('step-back')) backStep();
      else if (nav.classList.contains('step-skip')) skipStep();
      else advance();
    });
    $$('.step-dot').forEach(function (dot) {
      dot.addEventListener('click', function () {
        goToStep(STEPS.indexOf(dot.dataset.step), 'jump');
      });
    });

    $('#draft-btn').addEventListener('click', function () {
      if (state.demo) { toast('Demo mode — nothing is saved.'); return; }
      persistDraft();
      toast('Draft saved on this device.');
    });
    $('#pdf-btn').addEventListener('click', function () { exportPdf(); });
    $('#html-btn').addEventListener('click', function () { downloadHtml(collectForm()); });
    $('#save-warning-history').addEventListener('click', function () { switchTab('history'); });
    window.addEventListener('beforeprint', function () {
      updatePdfPageStyle();
      renderPrintDoc(currentReportForPrint());
    });

    /* How this works: dismissed state lives in sntech.hideHowto. */
    var howto = $('#howto');
    var howtoToggle = $('#howto-toggle');
    if (howtoToggle) {
      howtoToggle.addEventListener('click', function () {
        var open = howto.classList.toggle('is-open');
        howtoToggle.setAttribute('aria-expanded', String(open));
      });
    }
    var howtoDismiss = $('#howto-dismiss');
    if (howtoDismiss) {
      howtoDismiss.addEventListener('click', function () { hideHowto(); });
    }
    $('#show-howto').addEventListener('click', function () {
      showHowtoGuide();
      switchTab('today');
      toast('The How-to guide is back at the top of Today.');
    });
    applyHowtoVisibility();

    /* Theme: auto -> light -> dark, persisted in sntech.theme. */
    var themeBtn = $('#theme-toggle');
    if (themeBtn) themeBtn.addEventListener('click', cycleTheme);

    /* Transcript: collapse the history, or jump back to edit a step. */
    var transcriptToggle = $('#transcript-toggle');
    if (transcriptToggle) {
      transcriptToggle.addEventListener('click', function () {
        transcriptHidden = !transcriptHidden;
        try {
          if (transcriptHidden) localStorage.setItem(K.hideTranscript, '1');
          else localStorage.removeItem(K.hideTranscript);
        } catch (e) { /* no storage */ }
        applyTranscriptState();
      });
    }
    var transcript = $('#transcript');
    if (transcript) {
      transcript.addEventListener('click', function (e) {
        var btn = e.target.closest('.transcript-edit');
        if (!btn) return;
        goToStep(STEPS.indexOf(btn.dataset.step), 'jump');
      });
    }

    document.addEventListener('click', function (e) {
      var add = e.target.closest('.add-row');
      if (add) { addRow('#' + add.dataset.target, true); return; }
      var del = e.target.closest('.remove-row');
      if (del) removeRow(del);
    });

    $('#copy-btn').addEventListener('click', function () {
      var r = collectForm();
      writeClipboard(reportHtml(r), reportText(r)).then(function (ok) {
        toast(ok ? 'Copied for Basecamp (rich text).' : 'Copy failed — select the preview text and copy manually.');
      });
    });
    $('#md-btn').addEventListener('click', function () {
      var r = collectForm();
      var base = r.date + '-' + (r.author.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'report');
      download(base + '.md', reportMarkdown(r), 'text/markdown;charset=utf-8');
      toast('Markdown downloaded.');
    });
    $('#clear-btn').addEventListener('click', function () {
      if (state.demo) { toast('Demo mode — nothing is saved.'); return; }
      if (!confirm('Clear the form? Saved reports are not affected.')) return;
      fillForm(withDefaults());
      try { localStorage.removeItem(K.draft); } catch (e) { /* no storage */ }
      renderPreview();
      resetSteps();
      toast('Form cleared.');
    });

    $('#preview-open').addEventListener('click', function () { setPreview(true); });
    $('#preview-close').addEventListener('click', function () { setPreview(false); });
    $('#preview-scrim').addEventListener('click', function () { setPreview(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (document.body.classList.contains('preview-open')) { setPreview(false); return; }
      if (state.view === 'today') goToStep(STEPS.length - 1, 'jump');
    });

    $('#history-search').addEventListener('input', renderHistory);
    $('#history-body').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (btn) historyAction(btn);
    });
    $('#detail-view').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (btn) historyAction(btn);
    });
    $('#export-all').addEventListener('click', exportData);
    $('#settings-export').addEventListener('click', exportData);
    $('#import-all').addEventListener('click', importData);
    $('#settings-import').addEventListener('click', importData);
    $('#import-file').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) handleImportFile(e.target.files[0]);
      e.target.value = '';
    });

    $('#week-date').addEventListener('change', function () {
      state.week = mondayOf(isoDate($('#week-date').value) || todayISO());
      renderWeekly();
    });
    $('#copy-week').addEventListener('click', function () {
      var d = weekData();
      writeClipboard(weekHtml(d), weekText(d)).then(function (ok) {
        toast(ok ? 'Weekly summary copied.' : 'Copy failed — select the summary and copy manually.');
      });
    });

    $('#settings-form').addEventListener('submit', function (e) {
      e.preventDefault();
      persistSettings();
      toast('Defaults saved.');
    });
    ['account', 'project', 'board', 'token'].forEach(function (key) {
      $('#s-' + key).addEventListener('input', persistSettings);
    });
    ['name', 'registration', 'footer'].forEach(function (key) {
      $('#s-company-' + key).addEventListener('input', persistCompany);
    });
    $('#test-basecamp').addEventListener('click', testBasecamp);
    $('#delete-all').addEventListener('click', function () {
      if (!confirm('Delete ALL saved reports, drafts and settings from this browser? This cannot be undone.')) return;
      try { Object.keys(K).forEach(function (k) { localStorage.removeItem(K[k]); }); } catch (e) { /* no storage */ }
      state.reports = [];
      state.settings = defaultSettings();
      state.company = defaultCompany();
      fillSettings();
      updatePdfPageStyle();
      fillForm(withDefaults());
      renderPreview();
      resetSteps();
      renderHistory();
      renderWeekly();
      $('#detail-view').hidden = true;
      $('#basecamp-result').textContent = '';
      toast('All local data deleted.');
    });
  }

  init();
})();
