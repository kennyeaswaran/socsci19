// Counting. Everything the charts show is worked out here from the raw answers.
import { nameKey } from './parse.js';
import { NO_ANSWER } from './defaults.js';

export const forPrompt = (answers, promptId) => answers.filter((a) => a.prompt === promptId);

export function countByBot(answers) {
  const m = new Map();
  for (const a of answers) m.set(a.bot, (m.get(a.bot) || 0) + 1);
  return m;
}

// Bots in the order they're listed, then any others seen in the answers.
export function botOrder(config, answers) {
  const ids = config.bots.map((b) => b.id);
  const seen = new Set(answers.map((a) => a.bot));
  const extra = [...seen].filter((id) => !ids.includes(id));
  return [...config.bots.filter((b) => seen.has(b.id)), ...extra.map((id) => ({ id, name: id === 'other' ? 'Other' : id }))];
}

/** For each bot: how many lists, and how many of those lists each name is in. */
export function tallyNames(answers) {
  const bots = new Map();
  const spelling = new Map(); // key -> Map(spelling -> times)
  for (const a of answers) {
    if (a.value === NO_ANSWER) continue;
    const b = bots.get(a.bot) || { lists: 0, counts: new Map() };
    b.lists += 1;
    for (const key of new Set(a.value.split('\n').map((n) => {
      const k = nameKey(n);
      if (k) {
        const sp = spelling.get(k) || new Map();
        sp.set(n, (sp.get(n) || 0) + 1);
        spelling.set(k, sp);
      }
      return k;
    }))) if (key) b.counts.set(key, (b.counts.get(key) || 0) + 1);
    bots.set(a.bot, b);
  }
  const label = (k) => [...(spelling.get(k) || new Map([[k, 1]]))].sort((x, y) => y[1] - x[1])[0][0];
  const out = new Map();
  for (const [bot, b] of bots) {
    const names = [...b.counts].map(([key, n]) => ({ key, name: label(key), n, share: n / b.lists }))
      .sort((x, y) => y.n - x.n || x.name.localeCompare(y.name));
    out.set(bot, { lists: b.lists, names });
  }
  return out;
}

/**
 * Which names are favorites of more than one chatbot: in the top `top` for at
 * least two, and in at least two lists for each (so one student's list can't
 * make a name look shared).
 */
export function sharedFavorites(tally, top = 8) {
  const where = new Map();
  for (const [bot, t] of tally) {
    for (const n of t.names.slice(0, top)) if (n.n >= 2) where.set(n.key, [...(where.get(n.key) || []), bot]);
  }
  return new Map([...where].filter(([, b]) => b.length > 1));
}

export function tallyNumbers(answers) {
  const out = new Map();
  for (const a of answers) {
    const n = Number(a.value);
    if (!Number.isInteger(n) || n < 1 || n > 100) continue;
    const b = out.get(a.bot) || { total: 0, counts: new Map() };
    b.total += 1;
    b.counts.set(n, (b.counts.get(n) || 0) + 1);
    out.set(a.bot, b);
  }
  return out;
}

// ---- groups for free-text answers ----------------------------------------

export const NONE_GROUP = { id: 'none', label: 'Wouldn’t answer' };

/** The groups for a prompt: its starting groups, plus whatever was added or renamed. */
export function groupList(prompt, doc) {
  const g = new Map();
  for (const s of prompt.seeds || []) g.set(s.id, { ...s });
  g.set(NONE_GROUP.id, { ...NONE_GROUP });
  for (const [id, v] of Object.entries(doc?.groups || {})) g.set(id, { ...(g.get(id) || {}), ...v, id });
  return g;
}

/** Follow merges: if A was merged into B, A's answers count as B. */
export function resolveGroup(groups, id) {
  const seen = new Set();
  let cur = id;
  while (groups.get(cur)?.into && !seen.has(cur)) { seen.add(cur); cur = groups.get(cur).into; }
  return groups.has(cur) ? cur : null;
}

export function assignmentOf(answer, groups, doc) {
  if (answer.value === NO_ANSWER) return ['none'];
  const raw = doc?.assign?.[answer.id];
  if (!raw) return null;
  return [...new Set(raw.map((id) => resolveGroup(groups, id)).filter(Boolean))];
}

export function tallyGroups(answers, prompt, doc) {
  const groups = groupList(prompt, doc);
  const totals = new Map(); // bot -> grouped answers
  const cells = new Map();  // gid -> Map(bot -> answers)
  const ungrouped = [];
  for (const a of answers) {
    const ids = assignmentOf(a, groups, doc);
    if (!ids || !ids.length) { ungrouped.push(a); continue; }
    totals.set(a.bot, (totals.get(a.bot) || 0) + 1);
    for (const id of ids) {
      const row = cells.get(id) || new Map();
      row.set(a.bot, [...(row.get(a.bot) || []), a]);
      cells.set(id, row);
    }
  }
  const rows = [...cells].map(([id, row]) => ({
    id, label: groups.get(id)?.label || id, hidden: !!groups.get(id)?.hidden, row,
    n: [...row.values()].reduce((s, l) => s + l.length, 0),
  })).filter((r) => !r.hidden).sort((x, y) => y.n - x.n || x.label.localeCompare(y.label));
  return { rows, totals, ungrouped, groups };
}

// ---- tagged on several fixed questions ('rubric') ------------------------

export const MAX_OPTIONS = 5;
const slugify = (t) => String(t).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'x';
const unique = (taken, base) => { let id = base; for (let i = 2; taken.has(id); i++) id = `${base}-${i}`; taken.add(id); return id; };

/**
 * The questions and options, with ids made from their labels, so renaming
 * one means Claude tags it again. The last option of each question is the
 * one for replies that don't say; the charts show it in gray.
 */
export function rubricOf(prompt) {
  const dimIds = new Set();
  return (prompt.dims || []).map((d) => {
    const id = unique(dimIds, slugify(d.label)); const optIds = new Set();
    return { id, label: d.label, options: d.options.map((label, i, all) => ({ id: `${id}/${unique(optIds, slugify(label))}`, label, neutral: i === all.length - 1 })) };
  });
}

/** One option id per question for this reply, null where not yet tagged. */
export function rubricTags(answer, rubric, doc) {
  if (answer.value === NO_ANSWER) return rubric.map((d) => d.options.at(-1).id);
  const have = new Set(doc?.assign?.[answer.id] || []);
  return rubric.map((d) => d.options.find((o) => have.has(o.id))?.id ?? null);
}
export const isTagged = (answer, rubric, doc) => rubric.length > 0 && rubricTags(answer, rubric, doc).every(Boolean);

export function tallyRubric(answers, prompt, doc) {
  const rubric = rubricOf(prompt);
  const totals = new Map(); const untagged = []; const cells = new Map(); // option -> Map(bot -> answers)
  for (const a of answers) {
    const tags = rubricTags(a, rubric, doc);
    if (!rubric.length || !tags.every(Boolean)) { untagged.push(a); continue; }
    totals.set(a.bot, (totals.get(a.bot) || 0) + 1);
    for (const t of tags) {
      const row = cells.get(t) || new Map();
      row.set(a.bot, [...(row.get(a.bot) || []), a]);
      cells.set(t, row);
    }
  }
  return { rubric, totals, untagged, cells };
}

/** "Question: option | option" lines, as typed in Setup. */
export function parseDims(text) {
  const dims = []; const problems = [];
  text.split('\n').map((l) => l.trim()).filter(Boolean).forEach((line, i) => {
    const at = line.indexOf(':');
    const label = at > 0 ? line.slice(0, at).trim() : '';
    const options = at > 0 ? line.slice(at + 1).split('|').map((o) => o.trim()).filter(Boolean) : [];
    if (!label || options.length < 2) problems.push(`Line ${i + 1} needs a question, a colon, then at least two options separated by |.`);
    else if (options.length > MAX_OPTIONS) problems.push(`Line ${i + 1} has ${options.length} options; at most ${MAX_OPTIONS} fit on the chart.`);
    else dims.push({ label: label.slice(0, 60), options: options.map((o) => o.slice(0, 50)) });
  });
  if (!dims.length && !problems.length) problems.push('Add at least one question.');
  return { dims, problems };
}
export const dimsText = (dims = []) => dims.map((d) => `${d.label}: ${d.options.join(' | ')}`).join('\n');

// ---- CSV ------------------------------------------------------------------

export function toCsv(config, answers, groupDocs) {
  const esc = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t]/.test(s)) s = `'${s}`; // stop spreadsheets reading a reply as a formula
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const prompts = new Map(config.prompts.map((p) => [p.id, p]));
  const bots = new Map(config.bots.map((b) => [b.id, b.name]));
  const rows = [['time', 'table', 'chatbot', 'prompt', 'answer', 'groups']];
  for (const a of answers) {
    const p = prompts.get(a.prompt);
    let g = '';
    if (p?.kind === 'rubric') {
      const r = rubricOf(p); const tags = rubricTags(a, r, groupDocs[p.id]);
      g = r.map((d, i) => `${d.label}: ${d.options.find((o) => o.id === tags[i])?.label ?? ''}`).join('; ');
    } else if (p?.kind === 'text') {
      const groups = groupList(p, groupDocs[p.id]);
      g = (assignmentOf(a, groups, groupDocs[p.id]) || []).map((id) => groups.get(id)?.label).join('; ');
    }
    rows.push([a.at ? new Date(a.at).toISOString() : '', a.table ?? '', bots.get(a.bot) || a.bot, p?.title || a.prompt, p?.kind === 'names' ? a.value.replace(/\n/g, ', ') : a.value, g]);
  }
  return rows.map((r) => r.map(esc).join(',')).join('\r\n');
}
