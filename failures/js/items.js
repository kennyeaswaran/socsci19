// What a failure item is, and everything done to a list of them. No browser or
// database code here, so the tests run it directly.

export const LIMITS = { what: 600, excerpt: 3000, hobby: 60 };

// Must match isShareLink() in firestore.rules.
const SHARE = /^https:\/\/(chatgpt\.com|chat\.openai\.com)\/share\/[A-Za-z0-9_/-]{6,150}$/;
const OPENAI = /^(www\.)?(chatgpt\.com|chat\.openai\.com)$/;

/**
 * A pasted link -> { link } in one standard form, or { problem } saying what
 * to do instead. An empty box is fine: the link is optional.
 */
export function cleanLink(raw) {
  let s = String(raw ?? '').trim();
  if (!s) return { link: '' };
  if (!/^[a-z]+:\/\//i.test(s)) s = `https://${s}`;
  let u;
  try { u = new URL(s); } catch { return { problem: 'notLink' }; }
  const host = u.hostname.toLowerCase();
  if (!OPENAI.test(host)) return { problem: 'notChatGPT' };
  const path = u.pathname.replace(/\/+$/, '');
  if (/^\/(c|g)\//.test(path) || path === '') return { problem: 'ownChat' };
  const link = `https://${host.replace(/^www\./, '')}${path}`;
  return SHARE.test(link) ? { link } : { problem: 'notShare' };
}

export const LINK_HELP = {
  notLink: 'That isn’t a web address. Leave this empty if you don’t have a link.',
  notChatGPT: 'Only ChatGPT share links work here (they start https://chatgpt.com/share/). Leave this empty if you don’t have one.',
  ownChat: 'That’s the address of your own chat, which only you can open. In the chat, use Share at the top right, then Copy link.',
  notShare: 'That doesn’t look like a ChatGPT share link (they start https://chatgpt.com/share/). Leave this empty if you don’t have one.',
};

const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
/** Keeps line breaks, drops trailing spaces and runs of blank lines. */
const block = (s) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();

/**
 * What a student typed -> { item, problems }. `item` is exactly what gets
 * stored (before the time is added); `problems` names each field to fix.
 */
export function checkItem({ what, excerpt, hobby, link }) {
  const item = { what: oneLine(what), excerpt: block(excerpt), hobby: oneLine(hobby), link: '' };
  const problems = {};
  if (!item.what) problems.what = 'empty';
  else if (item.what.length > LIMITS.what) problems.what = 'long';
  if (item.excerpt.length > LIMITS.excerpt) problems.excerpt = 'long';
  if (item.hobby.length > LIMITS.hobby) problems.hobby = 'long';
  const l = cleanLink(link);
  if (l.problem) problems.link = l.problem; else item.link = l.link;
  return { item, problems };
}

// ---- topics ------------------------------------------------------------------

/** "  Valorant!! " and "valorant" are the same topic. */
export const topicKey = (s) => oneLine(s).toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#)]+$/gu, '');
/** The label an item is filed under: the instructor's, or else the student's. */
export const topicOf = (it) => oneLine(it.topic) || oneLine(it.hobby);

const caps = (s) => (s !== s.toLowerCase() ? 1 : 0);
/**
 * Topics with how many items each, most items first. Each topic is shown with
 * the spelling most of its items use (on a tie, one with capitals, then the
 * shortest). Items with no topic come last.
 */
export function topics(items) {
  const by = new Map();
  for (const it of items) {
    const label = topicOf(it); const key = topicKey(label);
    if (!by.has(key)) by.set(key, { key, count: 0, spellings: new Map() });
    const t = by.get(key); t.count++;
    if (key) t.spellings.set(label, (t.spellings.get(label) || 0) + 1);
  }
  return [...by.values()].map(({ key, count, spellings }) => ({
    key, count,
    label: key ? [...spellings].sort((a, b) => b[1] - a[1] || caps(b[0]) - caps(a[0]) || a[0].length - b[0].length || a[0].localeCompare(b[0]))[0][0] : '',
  })).sort((a, b) => (!a.key) - (!b.key) || b.count - a.count || a.label.localeCompare(b.label));
}

// ---- the class's numbered list -------------------------------------------------

/**
 * Numbers for kept items that don't have one yet, in the order they came in,
 * after the highest number already given. Numbers never change once given, so
 * "item 37" means the same thing all through 4A.
 */
export function newNumbers(items) {
  let top = Math.max(0, ...items.map((it) => it.n || 0));
  const out = {};
  for (const it of [...items].filter((x) => !x.hidden && !x.n).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))) out[it.id] = ++top;
  return out;
}

/**
 * What tables see: kept, numbered items, without times or ids. Each topic is
 * written one way, so "valorant" and "Valorant" look like the same topic.
 */
export function poolOf(items) {
  const kept = items.filter((it) => !it.hidden && it.n).sort((a, b) => a.n - b.n);
  const label = new Map(topics(kept).map((t) => [t.key, t.label]));
  return kept.map((it) => ({ n: it.n, what: it.what, excerpt: it.excerpt || '', link: it.link || '', topic: label.get(topicKey(topicOf(it))) || '' }));
}

/** Splits the list so each database document stays well under its 1 MB limit. */
export function chunk(list, maxBytes = 600_000) {
  const enc = new TextEncoder(); const parts = []; let cur = []; let size = 0;
  for (const x of list) {
    const b = enc.encode(JSON.stringify(x)).length + 16;
    if (cur.length && size + b > maxBytes) { parts.push(cur); cur = []; size = 0; }
    cur.push(x); size += b;
  }
  if (cur.length) parts.push(cur);
  return parts;
}

/** Search and topic filter for the class view and the instructor's list. */
export function matches(it, { text = '', topic = null } = {}) {
  if (topic !== null && topicKey(topicOf(it)) !== topic) return false;
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = `${it.n ? `#${it.n} ` : ''}${it.what} ${it.excerpt || ''} ${topicOf(it)} ${it.hobby || ''}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}

// ---- spreadsheet -------------------------------------------------------------

export function toCsv(items) {
  const esc = (v) => {
    let x = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(x)) x = `'${x}`; // keep spreadsheets from treating a cell as a formula
    return /[",\r\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
  };
  const when = (t) => (t ? new Date(t).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : '');
  const rows = [['Number', 'Shown to class', 'Topic', 'Topic as sent', 'What went wrong', 'Part of the reply', 'Share link', 'Sent']];
  for (const it of [...items].sort((a, b) => (a.n || 1e9) - (b.n || 1e9) || a.at - b.at)) {
    rows.push([it.n || '', it.hidden ? 'no' : 'yes', topicOf(it), it.hobby || '', it.what, it.excerpt || '', it.link || '', when(it.at)]);
  }
  return rows.map((r) => r.map(esc).join(',')).join('\r\n');
}

/** The text a table copies into its benchmark notes. */
export const copyText = (it) => [`#${it.n}${it.topic ? ` (${it.topic})` : ''}: ${it.what}`, it.excerpt && `\n${it.excerpt}`, it.link && `\n${it.link}`].filter(Boolean).join('\n');
