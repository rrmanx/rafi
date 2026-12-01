#!/usr/bin/env node
/*
 * post-to-basecamp.mjs — post one saved SNTech daily report to Basecamp.
 *
 * Node 18 or newer (global fetch). No dependencies.
 * The access token is read only from BASECAMP_TOKEN; it is never accepted as
 * an argument and never printed.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

const API_ROOT = 'https://3.basecampapi.com';
const USER_AGENT = 'SNTech Daily Report (contact@sn-tec.com)';
const TIMEOUT_MS = 30000;

const USAGE = [
  'Usage: node post-to-basecamp.mjs --account <id> --project <bucketId> --board <messageBoardId> --file <path> [--subject "..."]',
  '',
  '  --account   Basecamp account ID',
  '  --project   Project (bucket) ID that contains the message board',
  '  --board     Message board ID',
  '  --file      A report .json (SPEC section 5) or an exported .md file',
  '  --subject   Subject line; derived from the report when omitted',
  '',
  'The OAuth token is read from the BASECAMP_TOKEN environment variable.',
  'Use --help to print this message.'
].join('\n');

const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december'
];

// Argument problems show the usage text; everything else is just a message.
class UsageError extends Error {}
class CliError extends Error {}

function parseArgs(argv) {
  const options = {};
  const known = new Set(['account', 'project', 'board', 'file', 'subject']);

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (!arg.startsWith('--')) {
      throw new UsageError(`Unexpected argument: ${arg}`);
    }

    const eq = arg.indexOf('=');
    const name = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    if (name === 'token') {
      // Guard the rule explicitly so nobody puts a secret in shell history.
      throw new UsageError(
        'Do not pass the token on the command line. Set BASECAMP_TOKEN in the environment instead.'
      );
    }
    if (!known.has(name)) {
      throw new UsageError(`Unknown option: --${name}`);
    }

    let value;
    if (eq !== -1) {
      value = arg.slice(eq + 1);
    } else {
      value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new UsageError(`Missing value for --${name}`);
      }
      i += 1;
    }

    if (options[name] !== undefined) {
      throw new UsageError(`--${name} was given more than once.`);
    }
    options[name] = value;
  }

  return options;
}

function tokenHelp() {
  return [
    'BASECAMP_TOKEN is not set, so there is nothing to post with.',
    '',
    'This tool never takes the token as an argument. Obtain a Basecamp OAuth',
    'access token once, then keep it in the environment:',
    '',
    '1. Register an OAuth app at https://launchpad.37signals.com/integrations',
    '   (the Basecamp developer console). Note the client ID, client secret and',
    '   the redirect URI you enter there.',
    '2. Open this URL in a browser while signed in to Basecamp and authorise it:',
    '   https://launchpad.37signals.com/authorization/new?type=web_server&client_id=YOUR_CLIENT_ID&redirect_uri=YOUR_REDIRECT_URI',
    '3. The redirect contains ?code=... . Exchange that code for a token:',
    '   curl -s https://launchpad.37signals.com/authorization/token \\',
    '     -d type=web_server -d client_id=YOUR_CLIENT_ID \\',
    '     -d client_secret=YOUR_CLIENT_SECRET \\',
    '     -d redirect_uri=YOUR_REDIRECT_URI -d code=THE_CODE',
    '4. Put the access_token from the response into the environment:',
    '   export BASECAMP_TOKEN="..."',
    '',
    'Then run this command again. If the token stops working, repeat the flow.'
  ].join('\n');
}

function text(value) {
  return String(value == null ? '' : value).trim();
}

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

/* Mirrors linkify() in app.js so an API post and a clipboard paste match. */
const FILE_TLDS = new Set([
  'js', 'mjs', 'cjs', 'css', 'html', 'htm', 'json', 'md', 'txt', 'pdf',
  'png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'ico', 'csv', 'xls', 'xlsx',
  'doc', 'docx', 'ppt', 'pptx', 'zip', 'mp3', 'wav', 'mp4', 'mov', 'heic'
]);
const URL_RE = /(^|\s)((?:https?:\/\/|www\.)[^\s<>"']+|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}(?:\/[^\s<>"']*)?)/gi;

function trimUrl(value) {
  let url = value;
  let trailing = '';
  while (/[.,;:!?'"\]\}]$/.test(url)) {
    trailing = url.slice(-1) + trailing;
    url = url.slice(0, -1);
  }
  if (/\)$/.test(url)) {
    const opens = (url.match(/\(/g) || []).length;
    const closes = (url.match(/\)/g) || []).length;
    if (opens < closes) {
      trailing = `)${trailing}`;
      url = url.slice(0, -1);
    }
  }
  return { url, trailing };
}

function urlHref(value) {
  const raw = text(value);
  if (!raw) return '';
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  const host = candidate.replace(/^https?:\/\//i, '').split(/[/?#]/)[0].split(':')[0];
  const tld = host.slice(host.lastIndexOf('.') + 1).toLowerCase();
  if (!tld || FILE_TLDS.has(tld)) return '';
  try {
    const parsed = new URL(candidate);
    if (!/^https?:$/i.test(parsed.protocol) || !parsed.hostname.includes('.')) return '';
    return candidate;
  } catch {
    return '';
  }
}

function linkify(value) {
  const src = String(value == null ? '' : value);
  let out = '';
  let last = 0;
  let match;
  URL_RE.lastIndex = 0;
  while ((match = URL_RE.exec(src)) !== null) {
    const start = match.index + match[1].length;
    const trimmed = trimUrl(match[2]);
    const href = urlHref(trimmed.url);
    out += esc(src.slice(last, start));
    if (href) {
      out += `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">` +
        `${esc(trimmed.url)}</a>`;
    } else {
      out += esc(trimmed.url);
    }
    out += esc(trimmed.trailing);
    last = start + match[2].length;
  }
  out += esc(src.slice(last));
  return out;
}

function cap(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : '';
}

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// "Tuesday 1 December 2026", as in SPEC section 7. Built from parts because
// current ICU data renders en-GB weekday dates as "Tuesday, 1 December 2026".
const WEEKDAY_NAME = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' });
const MONTH_NAME = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' });

function longDate(iso) {
  const date = new Date(iso + 'T00:00:00Z');
  return `${WEEKDAY_NAME.format(date)} ${date.getUTCDate()} ${MONTH_NAME.format(date)} ` +
    date.getUTCFullYear();
}

// Accepts ISO as stored, or the day-first form the app tolerates.
function toIsoDate(value) {
  const raw = text(value);
  if (isValidIsoDate(raw)) return raw;
  const parts = raw.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
  if (!parts) return '';
  const iso = `${parts[3]}-${parts[2].padStart(2, '0')}-${parts[1].padStart(2, '0')}`;
  return isValidIsoDate(iso) ? iso : '';
}

// Reads "1 December 2026" from a markdown heading.
function isoFromWords(value) {
  const parts = String(value).match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (!parts) return '';
  const month = MONTHS.indexOf(parts[2].toLowerCase());
  if (month === -1) return '';
  const iso = `${parts[3]}-${String(month + 1).padStart(2, '0')}-${parts[1].padStart(2, '0')}`;
  return isValidIsoDate(iso) ? iso : '';
}

function rows(value) {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : [];
}

// `contentFields` ignores default select values (a training type or project
// status on an otherwise untouched row), which are not real entries.
function cleanRows(items, fields, contentFields) {
  return rows(items).map((item) => {
    const out = {};
    for (const field of fields) out[field] = text(item[field]);
    return out;
  }).filter((item) => (contentFields || fields).some((field) => item[field]));
}

function normaliseReport(raw) {
  const alara = raw.alara && typeof raw.alara === 'object' ? raw.alara : {};
  const business = raw.business && typeof raw.business === 'object' ? raw.business : {};
  return {
    date: toIsoDate(raw.date),
    author: text(raw.author),
    role: text(raw.role),
    location: text(raw.location),
    hours: text(raw.hours),
    activities: Array.isArray(raw.activities) ? raw.activities.map(text).filter(Boolean) : [],
    training: cleanRows(
      raw.training,
      ['topic', 'type', 'audience', 'duration', 'outcome'],
      ['topic', 'audience', 'duration', 'outcome']
    ),
    projects: cleanRows(
      raw.projects,
      ['project', 'workDone', 'status', 'nextStep', 'blocker'],
      ['project', 'workDone', 'nextStep', 'blocker']
    ),
    alara: {
      status: text(alara.status),
      documentsUpdated: Array.isArray(alara.documentsUpdated)
        ? alara.documentsUpdated.map(text).filter(Boolean) : [],
      notes: text(alara.notes)
    },
    business: {
      leads: cleanRows(business.leads, ['name', 'stage', 'nextAction']),
      meetings: text(business.meetings),
      proposals: text(business.proposals),
      planNotes: text(business.planNotes)
    },
    blockers: text(raw.blockers),
    tomorrow: text(raw.tomorrow),
    links: rows(raw.links).map((link) => ({
      title: text(link.title),
      url: text(link.url)
    })).filter((link) => link.title || link.url)
  };
}

function metaLine(report) {
  return [
    report.author, report.role, report.location, report.hours ? report.hours + 'h' : ''
  ].filter(Boolean).join(' · ');
}

function listHtml(items) {
  return '<ul>' + items.map((item) => `<li>${linkify(item)}</li>`).join('') + '</ul>';
}

// Mirrors the app's "Copy for Basecamp" HTML so both publishing methods match.
function reportHtml(report) {
  const business = report.business;
  const out = [];

  out.push(`<h1>Daily report — ${esc(longDate(report.date))}</h1>`);
  out.push(`<p>${linkify(metaLine(report))}</p>`);

  out.push('<h2>ACTIVITIES</h2>' + listHtml(report.activities));

  out.push('<h2>TRAINING &amp; ORIENTATION</h2>' + listHtml(report.training.map((entry) =>
    `[${cap(entry.type)}] ` +
    [entry.topic, entry.audience, entry.duration, entry.outcome].filter(Boolean).join(' — ')
  )));

  out.push('<h2>PROJECTS</h2><ul>' + report.projects.map((project) =>
    `<li><strong>${esc(project.project || 'Project')}</strong> — ${linkify(project.status)}` +
    (project.workDone ? `<br>Done: ${linkify(project.workDone)}` : '') +
    (project.nextStep ? `<br>Next: ${linkify(project.nextStep)}` : '') +
    (project.blocker ? `<br>Blocker: ${linkify(project.blocker)}` : '') +
    '</li>'
  ).join('') + '</ul>');

  out.push('<h2>ALARA DOCUMENTATION</h2>');
  out.push(`<p>Status: ${linkify(report.alara.status)}</p>`);
  if (report.alara.documentsUpdated.length) {
    out.push(`<p>Updated: ${linkify(report.alara.documentsUpdated.join(', '))}</p>`);
  }
  if (report.alara.notes) out.push(`<p>Notes: ${linkify(report.alara.notes)}</p>`);

  out.push('<h2>BUSINESS DEVELOPMENT &amp; PLAN</h2>');
  for (const lead of business.leads) {
    out.push(`<p>Leads: ${linkify(lead.name)} (${linkify(lead.stage)}) → ${linkify(lead.nextAction)}</p>`);
  }
  if (business.meetings) out.push(`<p>Meetings: ${linkify(business.meetings)}</p>`);
  if (business.proposals) out.push(`<p>Proposals: ${linkify(business.proposals)}</p>`);
  if (business.planNotes) out.push(`<p>Plan: ${linkify(business.planNotes)}</p>`);

  out.push('<h2>BLOCKERS / SUPPORT NEEDED</h2><p>' + linkify(report.blockers) + '</p>');
  out.push('<h2>TOMORROW</h2><p>' + linkify(report.tomorrow) + '</p>');

  if (report.links.length) {
    out.push('<h2>LINKS</h2><ul>' + report.links.map((link) => {
      const href = urlHref(link.url);
      const label = link.title || link.url || 'Link';
      if (href) {
        return `<li><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a></li>`;
      }
      return `<li>${esc(label)}${link.title && link.url ? ` — ${esc(link.url)}` : ''}</li>`;
    }).join('') + '</ul>');
  }

  return out.join('\n');
}

function deriveSubject(report) {
  if (!isValidIsoDate(report.date)) {
    throw new CliError('The report has no valid date (yyyy-mm-dd), so a subject cannot be derived. Pass --subject.');
  }
  if (!report.author) {
    throw new CliError('The report has no author, so a subject cannot be derived. Pass --subject.');
  }
  return `Daily report — ${longDate(report.date)} — ${report.author}`;
}

// Basecamp stores message content as HTML, so the exported markdown is given a
// light conversion: headings, bullet lists (including "  Done: ..." lines) and
// paragraphs. Inline markdown is left as literal text.
function markdownToHtml(markdown) {
  const lines = markdown.replace(/^\uFEFF/, '').split(/\r?\n/);
  const out = [];
  let bullets = null;

  const closeList = () => {
    if (bullets) {
      out.push('<ul>' + bullets.join('') + '</ul>');
      bullets = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, '');
    if (!line.trim()) {
      closeList();
      continue;
    }

    if (/^#\s+/.test(line)) {
      closeList();
      out.push(`<h1>${esc(line.replace(/^#\s+/, ''))}</h1>`);
      continue;
    }
    if (/^##\s+/.test(line)) {
      closeList();
      out.push(`<h2>${esc(line.replace(/^##\s+/, ''))}</h2>`);
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      if (!bullets) bullets = [];
      bullets.push(`<li>${esc(line.replace(/^\s*[-*]\s+/, ''))}</li>`);
      continue;
    }
    if (bullets && /^\s+/.test(line)) {
      // Indented line belongs to the previous bullet: "  Done: ...".
      const last = bullets.pop();
      bullets.push(last.replace(/<\/li>$/, `<br>${esc(line.trim())}</li>`));
      continue;
    }

    closeList();
    out.push(`<p>${esc(line.trim())}</p>`);
  }

  closeList();
  return out.join('\n');
}

function markdownSubject(markdown) {
  const lines = markdown.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const heading = lines[0] || '';
  if (!/daily report/i.test(heading)) return '';

  const iso = isoFromWords(heading);
  if (!iso) return '';

  // Second line is "Author · Role · Location · 8h"; the author comes first.
  const meta = (lines[1] || '').split('·')[0].trim();
  const author = /^#/.test(meta) ? '' : meta;
  if (!author) return '';

  return `Daily report — ${longDate(iso)} — ${author}`;
}

function readReportFile(file, subjectOption) {
  const resolved = path.resolve(file);
  let raw;
  try {
    raw = readFileSync(resolved, 'utf8');
  } catch (error) {
    throw new CliError(`Cannot read ${file}: ${error.message}`);
  }
  raw = raw.replace(/^\uFEFF/, '');
  if (!raw.trim()) throw new CliError(`${file} is empty.`);

  const extension = path.extname(resolved).toLowerCase();
  const mode = extension === '.md' || extension === '.markdown' || extension === '.txt'
    ? 'markdown'
    : 'json';

  if (mode === 'markdown') {
    const subject = text(subjectOption) || markdownSubject(raw);
    if (!subject) {
      throw new CliError(
        'Could not derive a subject from the markdown file. Pass --subject "Daily report — ...".'
      );
    }
    return { subject, content: markdownToHtml(raw) };
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    throw new CliError(`${file} is not valid JSON: ${error.message}`);
  }

  let reports;
  if (Array.isArray(data)) reports = data;
  else if (data && Array.isArray(data.reports)) reports = data.reports;
  else if (data && typeof data === 'object') reports = [data];
  else throw new CliError(`${file} does not contain a report object.`);

  if (reports.length === 0) throw new CliError(`${file} contains no reports.`);
  if (reports.length > 1) {
    throw new CliError(
      `${file} contains ${reports.length} reports. Export a single report from History ` +
      '("Export JSON") and post that file.'
    );
  }

  const report = normaliseReport(reports[0]);
  if (!isValidIsoDate(report.date)) {
    throw new CliError('The report has no valid date (yyyy-mm-dd).');
  }

  return {
    subject: text(subjectOption) || deriveSubject(report),
    content: reportHtml(report)
  };
}

function redact(value, secret) {
  return secret ? String(value).split(secret).join('[redacted]') : String(value);
}

function prettyBody(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return '(empty response body)';
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2);
  } catch {
    return raw.replace(/\s+$/, '');
  }
}

function failureHint(status) {
  if (status === 401) {
    return 'The access token was rejected. It may have been revoked or belong to another account.';
  }
  if (status === 403) {
    return 'The token is valid, but this person cannot post to that message board.';
  }
  if (status === 404) {
    return 'One of the IDs is wrong, or the message board is not in that project.';
  }
  if (status === 422) {
    return 'Basecamp rejected the message. Check the subject and file content.';
  }
  return 'The message was not created.';
}

function networkMessage(error) {
  if (error && error.name === 'TimeoutError') {
    return `The request timed out after ${TIMEOUT_MS / 1000} seconds.`;
  }
  return error && error.message ? error.message : String(error);
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 0) {
    // No arguments is treated as a help request, not a failed post.
    console.log(USAGE);
    return;
  }

  const options = parseArgs(argv);
  if (options.help) {
    console.log(USAGE);
    return;
  }

  const missing = ['account', 'project', 'board', 'file'].filter((name) => !text(options[name]));
  if (missing.length) {
    throw new UsageError(`Missing required option(s): ${missing.map((name) => '--' + name).join(', ')}`);
  }
  for (const name of ['account', 'project', 'board']) {
    if (!/^\d+$/.test(options[name])) {
      throw new UsageError(`--${name} must be numeric (got "${options[name]}").`);
    }
  }

  const token = text(process.env.BASECAMP_TOKEN);
  if (!token) {
    console.error(tokenHelp());
    process.exitCode = 1;
    return;
  }

  const { subject, content } = readReportFile(options.file, options.subject);
  if (!text(subject)) throw new CliError('The subject is empty.');
  if (!text(content)) throw new CliError('The file produced an empty report body.');

  const url = `${API_ROOT}/${encodeURIComponent(options.account)}` +
    `/buckets/${encodeURIComponent(options.project)}` +
    `/message_boards/${encodeURIComponent(options.board)}/messages.json`;

  console.log(`Posting to Basecamp: ${url}`);

  let response;
  let rawBody;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT,
        Accept: 'application/json'
      },
      body: JSON.stringify({ subject, content, status: 'active' }),
      // AbortSignal.timeout exists in Node 18+; keep the call safe if it does not.
      signal: typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(TIMEOUT_MS)
        : undefined
    });
    rawBody = await response.text();
  } catch (error) {
    throw new CliError(`Network error: ${redact(networkMessage(error), token)}`);
  }

  const statusLine = `HTTP ${response.status}${response.statusText ? ' ' + response.statusText : ''}`;
  console.log(statusLine);
  console.log('');
  console.log(redact(prettyBody(rawBody), token));

  if (!response.ok) {
    console.error('');
    console.error(failureHint(response.status));
    process.exitCode = 1;
    return;
  }

  // The created message's URL is the most useful part of Basecamp's response.
  try {
    const created = JSON.parse(rawBody);
    if (created && created.app_url) {
      console.log('');
      console.log(`Message: ${redact(created.app_url, token)}`);
    }
  } catch {
    // Non-JSON success body: status and body above are enough.
  }
}

if (typeof fetch !== 'function') {
  console.error('Node 18 or newer is required: global fetch is not available.');
  process.exit(1);
}

main().catch((error) => {
  if (error instanceof UsageError) {
    console.error(`Error: ${error.message}`);
    console.error('');
    console.error(USAGE);
  } else if (error instanceof CliError) {
    console.error(`Error: ${error.message}`);
  } else {
    console.error(`Unexpected error: ${error && error.message ? error.message : String(error)}`);
  }
  process.exitCode = 1;
});
