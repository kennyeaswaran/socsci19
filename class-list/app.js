// The page: open the fiction assigner's download (or this page's own), add
// columns of numbers for later assignments, and copy the table into a Canvas
// page. Everything stays in this browser; the page's security policy forbids
// it from sending anything anywhere.
import { h, fill, plural } from '../shared/dom.js';
import { readTable, toCsv } from '../assign-fictions/js/files.js';
import { readList, merge, fillNumbers, counts, tableHtml, tableText, listRows, nameOf } from './list.js';

const root = document.getElementById('app');
let list = null; const notes = [];
const msg = h('div', { class: 'msgs', 'aria-live': 'polite' });
const pick = h('input', { type: 'file', accept: '.csv,.zip,text/csv', id: 'f1', class: 'sr', onchange: (e) => open(e.target.files[0]) });
const body = h('div', { class: 'stack' });

fill(root, h('header', { class: 'intro' },
  h('h1', {}, 'Class list for Canvas'),
  h('p', {}, 'One table of every student’s assignments (their fiction, and numbers for later assignments) to paste into a Canvas page, where only the class can see it. The files you open stay in this browser; nothing is uploaded.')),
h('section', {},
  h('h2', {}, 'Open the list'),
  h('p', { class: 'muted' }, 'Open the fiction assigner’s download, or the list this page downloaded last time. Opening another file afterwards adds its students and columns; where both have something, the newer file wins (so a newer fiction download brings in latecomers).'),
  h('p', { class: 'row' }, h('label', { for: 'f1', class: 'btn main' }, 'Open a file'), pick)),
msg, body);

const note = (text, bad = false) => notes.push({ text, bad });
function showNotes() { fill(msg, notes.map((n) => h('p', { class: `notice${n.bad ? ' bad' : ''}` }, n.text))); }

async function open(file) {
  if (!file) return;
  notes.length = 0;
  try {
    const add = readList(await readTable(file));
    const before = list ? list.students.length : 0;
    list = list ? merge(list, add) : add;
    note(before ? `Added ${file.name}: ${plural(list.students.length - before, 'new student')}, ${plural(list.students.length, 'student')} in all.` : `Opened ${file.name}: ${plural(list.students.length, 'student')}.`);
    const blank = list.columns.filter((c) => list.students.some((s) => !s.cols[c]));
    for (const c of blank) note(`${plural(list.students.filter((s) => !s.cols[c]).length, 'student')} ${list.students.filter((s) => !s.cols[c]).length === 1 ? 'has' : 'have'} nothing under “${c}”.`, true);
  } catch (e) { note(e.message, true); }
  pick.value = ''; showNotes(); draw();
}

function draw() {
  if (!list) return fill(body);
  fill(body, preview(), addColumn(), outputs());
}

function preview() {
  return h('section', {}, h('h2', {}, 'The table students will see'),
    h('p', { class: 'muted' }, `${plural(list.students.length, 'student')}, by last name. Emails aren’t shown.`),
    h('div', { class: 'preview' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Name'), list.columns.map((c) => h('th', { scope: 'col' }, c)))),
      h('tbody', {}, list.students.map((s) => h('tr', {}, h('th', { scope: 'row' }, nameOf(s)), list.columns.map((c) => h('td', {}, s.cols[c] || ''))))))));
}

function addColumn() {
  const name = h('input', { type: 'text', class: 'field', id: 'col', value: `Assignment ${list.columns.some((c) => /assignment 5/i.test(c)) ? 7 : 5}` });
  const k = h('select', { class: 'field', id: 'k' }, h('option', { value: 1 }, '1'), h('option', { value: 2 }, '2'), h('option', { value: 3 }, '3'));
  const n = h('input', { type: 'number', class: 'field', id: 'n', min: 1, max: 999, step: 1, value: 17 });
  const out = h('p', { 'aria-live': 'polite' });
  return h('section', {}, h('h2', {}, 'Add numbers for an assignment'),
    h('p', { class: 'muted' }, 'Each student gets different numbers, and every number is used about equally often. Students who already have numbers in that column keep them, so running it again only fills in students added since.'),
    h('div', { class: 'addcol' },
      h('label', { for: 'col' }, 'Column', name), h('label', { for: 'k' }, 'Numbers per student', k), h('label', { for: 'n' }, 'From 1 to', n),
      h('button', { class: 'btn', type: 'button', onclick: () => {
        const col = name.value.trim(); if (!col) { out.textContent = 'Give the column a name.'; return; }
        try {
          const r = fillNumbers(list, col, Number(k.value), Math.round(Number(n.value)));
          list = r.list; draw();
          const c = [...counts(list, col, Math.round(Number(n.value))).values()];
          body.querySelector('.addcol + p').textContent = r.filled
            ? `${plural(r.filled, 'student')} got numbers under “${col}”; each number from 1 to ${n.value} now goes to ${Math.min(...c)}${Math.max(...c) > Math.min(...c) ? ` or ${Math.max(...c)}` : ''} students.`
            : `Everyone already has numbers under “${col}”.`;
        } catch (e) { out.textContent = e.message; }
      } }, 'Add numbers')), out);
}

function outputs() {
  const copied = h('span', { class: 'muted', 'aria-live': 'polite' });
  return h('section', { class: 'outputs' }, h('h2', {}, 'Put it in Canvas'),
    h('p', { class: 'row' }, h('button', { class: 'btn main', type: 'button', onclick: async () => {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([tableHtml(list)], { type: 'text/html' }), 'text/plain': new Blob([tableText(list)], { type: 'text/plain' }) })]);
        copied.textContent = 'Copied. In Canvas, edit the page, select everything in it (to replace an older table), and paste.';
      } catch { copied.textContent = 'This browser didn’t allow copying. Use “Download for Canvas” instead.'; }
    } }, 'Copy the table'), copied),
    h('p', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => save('class list for Canvas.html', tableHtml(list), 'text/html') }, 'Download for Canvas'),
      h('span', { class: 'muted' }, 'The table as HTML, for the HTML editor in Canvas’s page editor (the </> button), if pasting doesn’t keep the table.')),
    h('p', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => save(`class list ${new Date().toISOString().slice(0, 10)}.csv`, `\ufeff${toCsv(listRows(list))}`, 'text/csv') }, 'Download the list'),
      h('span', { class: 'muted' }, 'Keep this file, with emails: open it here next time to add a column or newer fiction assignments. Numbers already given stay the same.')));
}

function save(name, text, type) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
