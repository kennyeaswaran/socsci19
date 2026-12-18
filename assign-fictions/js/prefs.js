// From the form's export to students, works and preference scores.

export const LEVELS = [
  { score: 3, key: 'really', label: 'Really want' },
  { score: 2, key: 'like', label: 'Would like' },
  { score: 1, key: 'dontcare', label: 'Don\u2019t care' },
  { score: 0, key: 'no', label: 'Definitely not' },
];
export const levelOf = (score) => LEVELS.find((l) => l.score === score);

/**
 * An answer's score: 3 really want, 2 would like, 1 don't care, 0 definitely
 * not. Reads the wording the form uses, or a leading number from 0 to 3 if the
 * options are ever renamed to start with one. undefined: wording not recognized.
 */
export function scoreOf(text) {
  const t = String(text ?? '').trim().toLowerCase().replace(/\u2019/g, "'");
  if (!t) return null;
  const n = t.match(/^([0-3])(?![\d.])/);
  if (n) return Number(n[1]);
  if (/definitely not/.test(t)) return 0;
  if (/really want/.test(t)) return 3;
  if (/would like/.test(t)) return 2;
  if (/don'?t care/.test(t)) return 1;
  return undefined;
}

const find = (headers, re, not) => headers.findIndex((h) => re.test(h) && !(not && not.test(h)));
const normTitle = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const sameTitle = (a, b) => normTitle(a) === normTitle(b);

/** Works the three Sandman-based works: they share one place by default. */
export const SHARES_BY_DEFAULT = /copp[eé]lia|hoffmann/i;

export function readResponses(rows) {
  if (rows.length < 2) throw new Error('The file has no responses in it.');
  const headers = rows[0].map((h) => h.trim()); const body = rows.slice(1);
  const iEmail = (() => { const v = find(headers, /^email address$/i); return v >= 0 ? v : find(headers, /^[^\n]{0,40}e-?mail/i); })();
  const short = (re) => new RegExp(`^[^\\n]{0,30}(?:${re.source})[^\\n]{0,20}$`, 'i');
  const iFirst = find(headers, short(/first/)); const iLast = find(headers, short(/last|surname|family/));
  const iName = iFirst < 0 ? find(headers, short(/name/), /user/i) : -1;
  if (iEmail < 0) throw new Error('No email column found. The first row should be the form\u2019s question titles.');
  const skip = new Set([iEmail, iFirst, iLast, iName, find(headers, /timestamp/i)].filter((i) => i >= 0));
  const works = []; const unknown = new Map();
  headers.forEach((title, i) => {
    if (skip.has(i) || !title) return;
    const vals = body.map((r) => r[i] ?? '').filter((v) => v.trim());
    if (!vals.length) return;
    const known = vals.filter((v) => scoreOf(v) !== undefined).length;
    if (known / vals.length < 0.8) return; // a question that isn't about a work
    // A heading can hold the work's whole description; its first line is the title.
    const short = title.split('\n').map((l) => l.trim()).find(Boolean);
    // "Top answer only" starts off: for the long works, Kenny counts either
    // positive answer as having read, watched or played it (Dec 18, 2026).
    works.push({ id: `w${i}`, col: i, title: short, shares: SHARES_BY_DEFAULT.test(short), onlyTop: false, out: false });
    vals.filter((v) => scoreOf(v) === undefined).forEach((v) => unknown.set(v, (unknown.get(v) || 0) + 1));
  });
  if (!works.length) throw new Error('No works found. Each work\u2019s column should hold answers like \u201cI really want this one\u201d.');

  // One row per student: the last time they answered counts.
  const byEmail = new Map(); let repeats = 0;
  for (const r of body) {
    const email = (r[iEmail] || '').trim().toLowerCase(); if (!email) continue;
    if (byEmail.has(email)) repeats++;
    const prefs = new Map(works.map((w) => { const s = scoreOf(r[w.col]); return [w.id, s === undefined ? 1 : s]; }));
    const first = iFirst >= 0 ? r[iFirst].trim() : iName >= 0 ? r[iName].trim() : '';
    byEmail.set(email, { key: email, email, first, last: iLast >= 0 ? r[iLast].trim() : '', prefs });
  }
  return { works, students: [...byEmail.values()], repeats, unknown: [...unknown] };
}

/** Our own download, read back so those assignments stay fixed. */
export function readEarlier(rows, works) {
  const h = rows[0].map((x) => x.trim().toLowerCase());
  const iE = h.findIndex((x) => /e-?mail/.test(x)); const iW = h.findIndex((x) => /assigned/.test(x));
  if (iE < 0 || iW < 0) throw new Error('That file needs an email column and an \u201cAssigned work\u201d column, like the page\u2019s own download.');
  const kept = new Map(); const missing = new Set();
  for (const r of rows.slice(1)) {
    const title = (r[iW] || '').trim(); if (!title) continue;
    const w = works.find((x) => sameTitle(x.title, title));
    if (w) kept.set((r[iE] || '').trim().toLowerCase(), w.id); else missing.add(title);
  }
  return { kept, missing: [...missing] };
}
