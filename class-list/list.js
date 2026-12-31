// The class list: every student's assignments (their fiction, numbers for later
// assignments) in one table for a Canvas page. Pure functions, for the page and
// the tests; nothing here sends anything anywhere.

const RENAME = { 'assigned work': 'Fiction' };
const SKIP = /^(their answer|timestamp)$/i;
const byName = (a, b) => a.last.localeCompare(b.last, undefined, { sensitivity: 'base' }) || a.first.localeCompare(b.first, undefined, { sensitivity: 'base' }) || a.email.localeCompare(b.email);

/** A spreadsheet's rows -> { students, columns }. Reads the fiction assigner's download or this page's own. */
export function readList(rows) {
  if (rows.length < 2) throw new Error('The file has no students in it.');
  const head = rows[0].map((x) => x.trim());
  const find = (re) => head.findIndex((x) => re.test(x));
  const iEmail = find(/^e-?mail/i); const iFirst = find(/^first/i); const iLast = find(/^(last|surname|family)/i);
  if (iEmail < 0) throw new Error('No email column: open the fiction assigner’s download, or this page’s own.');
  const cols = head.map((x, i) => ({ i, name: RENAME[x.toLowerCase()] || x }))
    .filter((c) => c.name && ![iEmail, iFirst, iLast].includes(c.i) && !SKIP.test(c.name));
  const students = new Map();
  for (const r of rows.slice(1)) {
    const email = (r[iEmail] || '').trim().toLowerCase(); if (!email) continue;
    students.set(email, { email, first: iFirst >= 0 ? (r[iFirst] || '').trim() : '', last: iLast >= 0 ? (r[iLast] || '').trim() : '',
      cols: Object.fromEntries(cols.map((c) => [c.name, (r[c.i] || '').trim()])) });
  }
  return { students: [...students.values()].sort(byName), columns: cols.map((c) => c.name) };
}

/** Adds a second list to the first: new students and columns join; where both have a value, the second wins. */
export function merge(a, b) {
  const columns = [...a.columns, ...b.columns.filter((c) => !a.columns.includes(c))];
  const out = new Map(a.students.map((s) => [s.email, { ...s, cols: { ...s.cols } }]));
  for (const s of b.students) {
    const old = out.get(s.email);
    if (!old) { out.set(s.email, { ...s, cols: { ...s.cols } }); continue; }
    old.first = s.first || old.first; old.last = s.last || old.last;
    for (const [k, v] of Object.entries(s.cols)) if (v) old.cols[k] = v;
  }
  return { students: [...out.values()].sort(byName), columns };
}

/** How many students have each number in a column. */
export function counts(list, column, n) {
  const c = new Map(Array.from({ length: n }, (_, i) => [i + 1, 0]));
  for (const s of list.students) for (const x of numbersIn(s.cols[column])) if (c.has(x)) c.set(x, c.get(x) + 1);
  return c;
}
export const numbersIn = (cell) => String(cell ?? '').split(/[^0-9]+/).filter(Boolean).map(Number);

/**
 * Gives every student without one `k` different numbers from 1 to `n`, keeping
 * the numbers as evenly used as possible (ties broken at random). Students who
 * already have numbers in the column keep them.
 */
export function fillNumbers(list, column, k, n, rand = Math.random) {
  if (!(n >= 1 && n <= 999 && k >= 1 && k <= n)) throw new Error('Choose how many numbers each student gets, no more than the highest number.');
  const used = counts(list, column, n);
  const students = list.students.map((s) => ({ ...s, cols: { ...s.cols } }));
  const need = students.filter((s) => !numbersIn(s.cols[column]).length);
  for (let i = need.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [need[i], need[j]] = [need[j], need[i]]; }
  for (const s of need) {
    const mine = [];
    for (let j = 0; j < k; j++) {
      const open = [...used].filter(([x]) => !mine.includes(x));
      const least = Math.min(...open.map(([, c]) => c));
      const pool = open.filter(([, c]) => c === least);
      const [x] = pool[Math.floor(rand() * pool.length)];
      mine.push(x); used.set(x, used.get(x) + 1);
    }
    s.cols[column] = mine.sort((a, b) => a - b).join(', ');
  }
  return { list: { students, columns: list.columns.includes(column) ? list.columns : [...list.columns, column] }, filled: need.length };
}

export const nameOf = (s) => (s.last && s.first ? `${s.last}, ${s.first}` : s.last || s.first || s.email);

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** The table for the Canvas page: names, then each column; no emails. */
export function tableHtml(list) {
  const cell = 'border:1px solid #c7cdd1;padding:4px 10px;text-align:left;vertical-align:top;';
  return `<table style="border-collapse:collapse;">\n<thead><tr><th style="${cell}">Name</th>${list.columns.map((c) => `<th style="${cell}">${esc(c)}</th>`).join('')}</tr></thead>\n<tbody>\n${
    list.students.map((s) => `<tr><td style="${cell}">${esc(nameOf(s))}</td>${list.columns.map((c) => `<td style="${cell}">${esc(s.cols[c] || '')}</td>`).join('')}</tr>`).join('\n')}\n</tbody>\n</table>`;
}
export const tableText = (list) => [['Name', ...list.columns], ...list.students.map((s) => [nameOf(s), ...list.columns.map((c) => s.cols[c] || '')])].map((r) => r.join('\t')).join('\n');

/** This page's own download: emails and names, then every column. */
export const listRows = (list) => [['Email', 'First name', 'Last name', ...list.columns], ...list.students.map((s) => [s.email, s.first, s.last, ...list.columns.map((c) => s.cols[c] || '')])];
