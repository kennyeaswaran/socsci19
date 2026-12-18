// The page: open the form's responses, check the works, read the result.
// Everything stays in this browser; the page's security policy forbids it
// from sending anything anywhere.
import { h, fill, plural } from '../../shared/dom.js';
import { readTable, parseTable, toCsv } from './files.js';
import { readResponses, readEarlier, levelOf } from './prefs.js';
import { assign, outcome, evenCap } from './assign.js';
import { sampleRows } from './sample.js';

const root = document.getElementById('app');
const st = { works: null, students: [], kept: new Map(), notes: [], cap: null, result: new Map(), source: '' };
const OUTCOME = {
  unplaced: 'Not placed', rejected: 'Marked it \u201cdefinitely not\u201d', notTop: 'Hasn\u2019t said they\u2019ve read or seen it', dontcare: 'Didn\u2019t care',
  likeNotReally: 'Would like, but really wanted another', like: 'Would like', really: 'Really want',
};
const byName = (a, b) => a.last.localeCompare(b.last, undefined, { numeric: true }) || a.first.localeCompare(b.first, undefined, { numeric: true });
const ORDER = ['unplaced', 'rejected', 'notTop', 'dontcare', 'likeNotReally', 'like', 'really'];

const msg = h('div', { class: 'msgs', 'aria-live': 'polite' });
const pickResponses = h('input', { type: 'file', accept: '.csv,.zip,text/csv,application/zip', id: 'f1', class: 'sr', onchange: (e) => openResponses(e.target.files[0]) });
const pickEarlier = h('input', { type: 'file', accept: '.csv,text/csv', id: 'f2', class: 'sr', onchange: (e) => openEarlier(e.target.files[0]) });
const pasteBox = h('textarea', { class: 'field', rows: 4, 'aria-label': 'Responses pasted from the sheet', spellcheck: 'false' });
const worksEl = h('section', { hidden: true }); const resultEl = h('section', { hidden: true }); const studentsEl = h('section', { hidden: true });

fill(root, h('header', { class: 'intro' },
  h('h1', {}, 'Assign fictions'),
  h('p', {}, 'Proposes one work for each student from their answers to the fiction form. The file you open stays in this browser; nothing is uploaded.')),
h('section', { class: 'open' },
  h('h2', {}, 'Open the responses'),
  h('p', { class: 'muted' }, 'In the form\u2019s Responses tab, choose the three-dot menu, then Download responses (.csv). Open the downloaded file as it is, zipped or not.'),
  h('p', { class: 'row' }, h('label', { for: 'f1', class: 'btn main' }, 'Open responses'), pickResponses,
    h('button', { class: 'linkish', type: 'button', onclick: () => load(sampleRows(110, 5), 'made-up responses') }, 'or try it with made-up responses')),
  h('details', {}, h('summary', {}, 'Or paste from the response sheet'),
    h('p', { class: 'muted' }, 'In the sheet, select everything (Command-A), copy, and paste here. The first row must be the question titles.'),
    pasteBox, h('p', {}, h('button', { class: 'btn', type: 'button', onclick: () => { if (pasteBox.value.trim()) load(parseTable(pasteBox.value), 'the pasted sheet'); } }, 'Use pasted responses'))),
  h('details', {}, h('summary', {}, 'Keep assignments you\u2019ve already made'),
    h('p', { class: 'muted' }, 'Open the file this page downloaded last time. Everyone in it keeps their work, and only students who answered since then are placed.'),
    h('p', {}, h('label', { for: 'f2', class: 'btn' }, 'Open earlier assignments'), pickEarlier))),
msg, worksEl, resultEl, studentsEl);

const note = (text, bad = false) => { st.notes.push({ text, bad }); };
function showNotes() { fill(msg, st.notes.map((n) => h('p', { class: `notice${n.bad ? ' bad' : ''}` }, n.text))); }

async function openResponses(file) {
  if (!file) return;
  try { load(await readTable(file), file.name); } catch (e) { st.notes = []; note(e.message, true); showNotes(); }
  pickResponses.value = '';
}
async function openEarlier(file) {
  if (!file) return;
  if (!st.works) { st.notes = []; note('Open the responses first, then the earlier assignments.', true); showNotes(); pickEarlier.value = ''; return; }
  try {
    const { kept, missing } = readEarlier(await readTable(file), st.works);
    const known = new Set(st.students.map((s) => s.key)); let gone = 0;
    for (const [k, w] of kept) { if (known.has(k)) st.kept.set(k, w); else gone++; }
    note(`Kept ${plural(kept.size - gone, 'earlier assignment')} from ${file.name}.`);
    if (gone) note(`${plural(gone, 'student')} in that file ${gone === 1 ? 'isn\u2019t' : 'aren\u2019t'} in these responses, so ${gone === 1 ? 'is' : 'are'} left out.`, true);
    if (missing.length) note(`Works in that file not in the form: ${missing.join('; ')}. Those students are placed again.`, true);
    run();
  } catch (e) { note(e.message, true); showNotes(); }
  pickEarlier.value = '';
}

function load(rows, source) {
  st.notes = [];
  try {
    const r = readResponses(rows);
    Object.assign(st, { works: r.works, students: r.students, kept: new Map(), cap: null, source });
    note(`Opened ${source}: ${plural(r.students.length, 'student')}, ${plural(r.works.length, 'work')}.`);
    if (r.repeats) note(`${plural(r.repeats, 'answer')} came from students who had already answered; their latest answers are used.`);
    if (r.unknown.length) note(`Some answers weren\u2019t recognized and count as \u201cI don\u2019t care\u201d: ${r.unknown.map(([t, n]) => `\u201c${t}\u201d (${n})`).join(', ')}.`, true);
    run();
  } catch (e) { note(e.message, true); showNotes(); }
}

const caps = () => {
  const even = evenCap(st.students.length, st.works);
  return { even, cap: st.cap ?? even };
};
function run() {
  const { cap } = caps();
  st.result = assign({ students: st.students, works: st.works, kept: st.kept, cap });
  showNotes(); drawWorks(); drawResult(); drawStudents();
}

function drawWorks() {
  const { even, cap } = caps(); worksEl.hidden = false;
  const live = st.works.filter((w) => !w.out);
  const count = new Map(); for (const w of st.result.values()) if (w) count.set(w, (count.get(w) || 0) + 1);
  const demand = (w, score) => st.students.filter((s) => s.prefs.get(w.id) === score).length;
  const most = Math.max(cap, ...count.values());
  const num = (label, value, set, id) => h('label', { class: 'cap', for: id }, label, h('input', { id, class: 'field', type: 'number', min: 1, step: 1, value, onchange: (e) => { const v = Math.max(1, Math.round(Number(e.target.value) || 0)); set(v); run(); } }));
  fill(worksEl, h('h2', {}, 'Works'),
    h('div', { class: 'row caps' },
      num('Most students per work', cap, (v) => { st.cap = v; }, 'cap'),
      h('p', { class: 'muted' }, `An even split is ${even} per work${live.some((w) => w.shares) ? ', counting the works ticked \u201cCount as one\u201d as a single work' : ''}.`),
      st.cap !== null && h('button', { class: 'linkish', type: 'button', onclick: () => { st.cap = null; run(); } }, 'Back to an even split')),
    h('div', { class: 'scroll' }, h('table', { class: 'works' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Work'), ['Really want', 'Would like', 'Don\u2019t care', 'Definitely not'].map((t) => h('th', { scope: 'col', class: 'n' }, t)),
        h('th', { scope: 'col' }, 'Placed'), h('th', { scope: 'col', title: 'Counted together as one work when working out the even split, so they can be small; each still has its own limit' }, 'Count as one'), h('th', { scope: 'col', title: 'Only for students who gave the top answer, such as \u201cI have already read this novel\u201d' }, 'Top answer only'), h('th', { scope: 'col' }, 'Leave out'))),
      h('tbody', {}, st.works.map((w) => {
        const n = count.get(w.id) || 0; const limit = cap;
        return h('tr', { class: w.out ? 'out' : '' }, h('th', { scope: 'row' }, w.title),
          [3, 2, 1, 0].map((s) => h('td', { class: 'n' }, String(demand(w, s)))),
          h('td', { class: 'placed' }, w.out ? h('span', { class: 'muted' }, 'Left out') : [
            h('span', { class: 'meter', style: { '--w': `${(n / most) * 100}%`, '--cap': `${(limit / most) * 100}%` } }, h('i')),
            h('span', { class: 'n' }, `${n} of ${cap}`)]),
          h('td', { class: 'tick' }, h('input', { type: 'checkbox', checked: w.shares, 'aria-label': `Count ${w.title} as one with the others ticked`, onchange: (e) => { w.shares = e.target.checked; run(); } })),
          h('td', { class: 'tick' }, h('input', { type: 'checkbox', checked: !!w.onlyTop, 'aria-label': `Give ${w.title} only to students who gave the top answer`, onchange: (e) => { w.onlyTop = e.target.checked; run(); } })),
          h('td', { class: 'tick' }, h('input', { type: 'checkbox', checked: w.out, 'aria-label': `Leave out ${w.title}`, onchange: (e) => { w.out = e.target.checked; for (const [k, v] of st.kept) if (v === w.id && w.out) st.kept.delete(k); run(); } })));
      })))));
}

// The smallest limit at which nobody misses out on a work they really want.
function suggest() {
  const { cap } = caps(); const live = st.works.filter((w) => !w.out);
  const missed = (r) => st.students.filter((s) => ['likeNotReally', 'unplaced'].includes(outcome(s, r.get(s.key), st.works)));
  const floor = missed(assign({ students: st.students, works: st.works, kept: st.kept, cap: st.students.length })).length;
  for (let c = cap + 1; c <= cap + 8; c++) {
    const r = assign({ students: st.students, works: st.works, kept: st.kept, cap: c });
    if (missed(r).length > floor) continue;
    const n = new Map(live.map((w) => [w.id, 0])); for (const w of r.values()) if (n.has(w)) n.set(w, n.get(w) + 1);
    const loads = live.filter((w) => !w.shares).map((w) => n.get(w.id));
    return { cap: c, lo: Math.min(...loads), hi: Math.max(...loads) };
  }
  return null;
}
function room() { return st.works.filter((w) => !w.out).length * caps().cap; }
function drawResult() {
  resultEl.hidden = false;
  const by = Object.fromEntries(ORDER.map((k) => [k, []]));
  for (const s of st.students) by[outcome(s, st.result.get(s.key), st.works)].push(s);
  const names = (list) => list.map((s) => `${s.first} ${s.last}`.trim() || s.email).join(', ');
  const n = st.students.length; const top = by.really.length + by.like.length;
  fill(resultEl, h('h2', {}, 'Result'),
    h('p', { class: 'lead' }, `${plural(n, 'student')}: ${by.really.length} got a work they really want${by.like.length ? `, and ${by.like.length} got one they\u2019d like, having marked none as \u201creally want\u201d` : ''}.`),
    top === n && h('p', {}, 'Everyone got a work in their top answers, and everyone who really wanted a work got one.'),
    by.likeNotReally.length > 0 && h('p', { class: 'flag' }, h('strong', {}, `${plural(by.likeNotReally.length, 'student')} got one they\u2019d like, though they really wanted another`), ` (those works were full): ${names(by.likeNotReally)}.`),
    by.dontcare.length > 0 && h('p', { class: 'flag' }, h('strong', {}, `${plural(by.dontcare.length, 'student')} got one they didn\u2019t care about`), `: ${names(by.dontcare)}.`),
    by.notTop.length > 0 && h('p', { class: 'flag bad' }, h('strong', {}, `${plural(by.notTop.length, 'student')} ${by.notTop.length === 1 ? 'has' : 'have'} a work marked \u201ctop answer only\u201d without having given that answer`), `, set by hand or kept from earlier: ${names(by.notTop)}.`),
    by.rejected.length > 0 && h('p', { class: 'flag bad' }, h('strong', {}, `${plural(by.rejected.length, 'student')} ${by.rejected.length === 1 ? 'has' : 'have'} a work they marked \u201cdefinitely not\u201d`), `, set by hand or kept from earlier: ${names(by.rejected)}.`),
    by.unplaced.length > 0 && h('p', { class: 'flag bad' }, h('strong', {}, `${plural(by.unplaced.length, 'student')} couldn\u2019t be placed`), `: ${names(by.unplaced)}. ${room() < st.students.length ? `The limits above leave room for only ${room()} of ${st.students.length} students.` : 'Every work they would accept is full.'} Raise the limits, or choose a work for them below.`),
    (by.likeNotReally.length + by.unplaced.length > 0) && (() => {
      const s = suggest();
      return s ? h('p', { class: 'row' }, h('span', {}, `With at most ${s.cap} per work, everyone who really wanted a work would get one, with ${s.lo} to ${s.hi} students per work.`),
        h('button', { class: 'btn small', type: 'button', onclick: () => { st.cap = s.cap; run(); } }, `Use ${s.cap}`))
        : h('p', { class: 'muted' }, 'Raising the limits by up to 8 wouldn\u2019t give all of them a work they really want; choose for them by hand below.');
    })(),
    h('p', { class: 'row' }, h('button', { class: 'btn main', type: 'button', onclick: download }, 'Download assignments'),
      h('span', { class: 'muted' }, 'A spreadsheet with each student\u2019s email, name, work and what they said about it. Open it here next time to keep these assignments.')));
}

function drawStudents() {
  studentsEl.hidden = false;
  const rank = (s) => ORDER.indexOf(outcome(s, st.result.get(s.key), st.works));
  const list = [...st.students].sort((a, b) => rank(a) - rank(b) || byName(a, b));
  const live = st.works.filter((w) => !w.out);
  const said = (s, w) => levelOf(s.prefs.get(w))?.label.toLowerCase() ?? '';
  fill(studentsEl, h('h2', {}, 'Students'),
    h('p', { class: 'muted' }, 'Students the rules couldn\u2019t fully satisfy come first. Choosing a work for someone keeps it fixed and places everyone else again. Untick \u201cFixed\u201d to let the page choose.'),
    h('div', { class: 'scroll' }, h('table', { class: 'students' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Student'), h('th', { scope: 'col' }, 'Work'), h('th', { scope: 'col' }, 'How it fits'), h('th', { scope: 'col' }, 'Fixed'))),
      h('tbody', {}, list.map((s) => {
        const w = st.result.get(s.key); const o = outcome(s, w, st.works);
        return h('tr', { class: ['unplaced', 'rejected', 'dontcare', 'likeNotReally'].includes(o) ? 'flagged' : '' },
          h('th', { scope: 'row' }, `${s.first} ${s.last}`.trim() || s.email, h('span', { class: 'muted email' }, s.email)),
          h('td', {}, h('select', { class: 'field', 'aria-label': `Work for ${s.first} ${s.last}`, onchange: (e) => { if (e.target.value) st.kept.set(s.key, e.target.value); else st.kept.delete(s.key); run(); } },
            h('option', { value: '', selected: !w }, 'Not placed'),
            live.map((x) => h('option', { value: x.id, selected: x.id === w }, `${x.title}: ${said(s, x.id)}`)))),
          h('td', {}, OUTCOME[o]),
          h('td', { class: 'tick' }, h('input', { type: 'checkbox', checked: st.kept.has(s.key), disabled: !w && !st.kept.has(s.key), 'aria-label': `Keep this work for ${s.first} ${s.last}`, onchange: (e) => { if (e.target.checked && w) st.kept.set(s.key, w); else st.kept.delete(s.key); run(); } })));
      })))));
}

function download() {
  const title = (id) => st.works.find((w) => w.id === id)?.title ?? '';
  const rows = [['Email', 'First name', 'Last name', 'Assigned work', 'Their answer'],
    ...[...st.students].sort((a, b) => byName(a, b)).map((s) => {
      const w = st.result.get(s.key);
      return [s.email, s.first, s.last, title(w), w ? levelOf(s.prefs.get(w))?.label ?? '' : 'Not placed'];
    })];
  const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff', toCsv(rows)], { type: 'text/csv' })), download: `fiction assignments ${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
