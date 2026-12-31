// What a question set is, and everything computed from answers. No browser or
// database code here, so the tests run it directly.
//
// A set has pages; a page has items. Every item takes one answer: one of the
// page's scale (`page.scale`, from `set.scales`) or of its own `options`.
// An item may have `compare` (earlier classes' counts, in option order) and
// `answer` (the id of the right option, or a list of ids if several are right).

export const optionsOf = (set, page, item) => item.options || set.scales?.[page.scale] || [];
export const pageOf = (set, id) => set.pages.find((p) => p.id === id) || null;
export const pageIndex = (set, id) => set.pages.findIndex((p) => p.id === id);
const rightIds = (item) => (item.answer === undefined ? null : [].concat(item.answer));

/** Only answers the page asks for, with option ids it knows. */
export function cleanAnswers(set, page, answers) {
  const out = {};
  for (const item of page.items) {
    const v = answers?.[item.id];
    if (optionsOf(set, page, item).some((o) => o.id === v)) out[item.id] = v;
  }
  return out;
}

/**
 * Counts for one page from the answer documents ({ page, answers, table }).
 * `n` is devices with at least one answer; `complete` those that answered every item.
 */
export function tally(set, page, docs) {
  const items = Object.fromEntries(page.items.map((it) => [it.id, optionsOf(set, page, it).map(() => 0)]));
  let n = 0; let complete = 0;
  for (const d of docs) {
    if (d.page !== page.id) continue;
    const a = cleanAnswers(set, page, d.answers);
    const k = Object.keys(a).length;
    if (!k) continue;
    n++; if (k === page.items.length) complete++;
    for (const item of page.items) {
      const i = optionsOf(set, page, item).findIndex((o) => o.id === a[item.id]);
      if (i >= 0) items[item.id][i]++;
    }
  }
  return { n, complete, items };
}

/** Counts -> whole-number percentages that add up to 100 (largest remainders). */
export function percents(counts) {
  const total = counts.reduce((s, x) => s + x, 0);
  if (!total) return counts.map(() => 0);
  const raw = counts.map((c) => (100 * c) / total);
  const out = raw.map(Math.floor);
  let left = 100 - out.reduce((s, x) => s + x, 0);
  raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
  return out;
}

/**
 * For pages with right answers: each table's share of right answers, as a
 * fraction of the answers its members gave. Devices with no table count for
 * nobody. Returns [{ table, right, answered, share }] best first.
 */
export function tableScores(set, page, docs) {
  const by = new Map();
  for (const d of docs) {
    if (d.page !== page.id || !d.table) continue;
    const a = cleanAnswers(set, page, d.answers);
    for (const item of page.items) {
      const right = rightIds(item);
      if (!right || !a[item.id]) continue;
      const t = by.get(d.table) || { table: d.table, right: 0, answered: 0 };
      t.answered++; if (right.includes(a[item.id])) t.right++;
      by.set(d.table, t);
    }
  }
  return [...by.values()].map((t) => ({ ...t, share: t.right / t.answered }))
    .sort((a, b) => b.share - a.share || b.answered - a.answered || a.table - b.table);
}

/** One row per device and page, one column per item, labels rather than ids. */
export function toCsv(set, docs) {
  const esc = (v) => {
    let x = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(x)) x = `'${x}`;
    return /[",\r\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
  };
  const cols = set.pages.flatMap((p) => p.items.map((it) => ({ p, it })));
  const by = new Map();
  for (const d of docs) {
    if (!by.has(d.device)) by.set(d.device, { table: d.table, at: d.at, a: {} });
    const r = by.get(d.device);
    const p = pageOf(set, d.page); if (!p) continue;
    Object.assign(r.a, Object.fromEntries(Object.entries(cleanAnswers(set, p, d.answers)).map(([k, v]) => [`${p.id}/${k}`, v])));
    if (d.table) r.table = d.table;
  }
  const rows = [['Phone', 'Table', ...cols.map(({ p, it }) => `${p.title}: ${it.text}`)]];
  let k = 0;
  for (const r of by.values()) {
    rows.push([++k, r.table || '', ...cols.map(({ p, it }) => optionsOf(set, p, it).find((o) => o.id === r.a[`${p.id}/${it.id}`])?.label || '')]);
  }
  return rows.map((r) => r.map(esc).join(',')).join('\r\n');
}

/** Checks a set file, so a typo shows up in the tests rather than in class. */
export function problemsIn(set) {
  const out = [];
  const ids = new Set();
  if (!set.id || !set.title || !Array.isArray(set.pages) || !set.pages.length) out.push('needs id, title and pages');
  if (set.next !== undefined && (typeof set.next !== 'string' || set.next === set.id)) out.push('next must name another set');
  for (const p of set.pages || []) {
    if (ids.has(p.id)) out.push(`page ${p.id} twice`); ids.add(p.id);
    if (!/^[a-z0-9-]{1,40}$/.test(p.id)) out.push(`page id ${p.id}`);
    if (!p.items?.length || p.items.length > 20) out.push(`page ${p.id}: 1 to 20 items`);
    if (p.prompt !== undefined && (typeof p.prompt !== 'string' || p.prompt.length > 200)) out.push(`page ${p.id}: prompt over 200 characters`);
    const items = new Set();
    for (const it of p.items || []) {
      if (items.has(it.id)) out.push(`${p.id}/${it.id} twice`); items.add(it.id);
      const opts = optionsOf(set, p, it);
      if (opts.length < 2) out.push(`${p.id}/${it.id}: no options`);
      if (opts.some((o) => o.color && !/^#[0-9a-f]{6}$/i.test(o.color))) out.push(`${p.id}/${it.id}: colors must be #rrggbb`);
      if (opts.some((o) => o.color) && !opts.every((o) => o.color)) out.push(`${p.id}/${it.id}: give every option a color, or none`);
      for (const [k, c] of Object.entries(it.compare || {})) {
        if (!set.compare?.some((x) => x.id === k)) out.push(`${p.id}/${it.id}: unknown comparison ${k}`);
        if (c.length !== opts.length) out.push(`${p.id}/${it.id}: ${k} has ${c.length} counts for ${opts.length} options`);
      }
      for (const r of rightIds(it) || []) if (!opts.some((o) => o.id === r)) out.push(`${p.id}/${it.id}: answer ${r} isn't an option`);
    }
  }
  return out;
}
