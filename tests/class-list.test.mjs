import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readList, merge, fillNumbers, counts, numbersIn, tableHtml, listRows, nameOf } from '../class-list/list.js';

const fiction = [['Email', 'First name', 'Last name', 'Assigned work', 'Their answer'],
  ['b@uci.edu', 'Bo', 'Zhang', 'Her (2013)', 'Really want'],
  ['a@uci.edu', 'Ana', 'Lopez', 'Metropolis (1927)', 'Would like'],
  ['c@uci.edu', 'Cy', 'Lopez', 'Smart House (1999)', 'Really want']];

test('reads the fiction download: Fiction column, sorted by name, no answers', () => {
  const l = readList(fiction);
  assert.deepEqual(l.columns, ['Fiction']);
  assert.deepEqual(l.students.map(nameOf), ['Lopez, Ana', 'Lopez, Cy', 'Zhang, Bo']);
  assert.equal(l.students[2].cols.Fiction, 'Her (2013)');
  assert.throws(() => readList([['Name'], ['x']]), /No email column/);
});

test('numbers: different within a student, evenly used, kept when run again', () => {
  let rand = 0.37; const r = () => { rand = (rand * 9301 + 49297) % 233280 / 233280; return rand; };
  const many = [['Email', 'First name', 'Last name', 'Assigned work'], ...Array.from({ length: 110 }, (_, i) => [`s${i}@uci.edu`, `F${i}`, `L${i}`, 'Her (2013)'])];
  let l = readList(many);
  const a = fillNumbers(l, 'Assignment 7', 2, 17, r); l = a.list;
  assert.equal(a.filled, 110); assert.deepEqual(l.columns, ['Fiction', 'Assignment 7']);
  for (const s of l.students) { const n = numbersIn(s.cols['Assignment 7']); assert.equal(n.length, 2); assert.notEqual(n[0], n[1]); assert.ok(n[0] < n[1]); }
  const c = [...counts(l, 'Assignment 7', 17).values()];
  assert.ok(Math.max(...c) - Math.min(...c) <= 1, c.join(' ')); // 220 numbers over 17: 12 or 13 each
  const before = l.students.map((s) => s.cols['Assignment 7']);
  const late = merge(l, readList([['Email', 'First name', 'Last name', 'Assigned work'], ['new@uci.edu', 'Nu', 'Aaron', 'Metropolis (1927)']]));
  const b = fillNumbers(late, 'Assignment 7', 2, 17, r);
  assert.equal(b.filled, 1);
  assert.deepEqual(b.list.students.filter((s) => s.email !== 'new@uci.edu').map((s) => s.cols['Assignment 7']), before);
  assert.throws(() => fillNumbers(l, 'X', 3, 2), /no more than/);
});

test('merging: newer values win, blanks don’t erase, new columns join', () => {
  const l = readList([...fiction.slice(0, 2), ['a@uci.edu', 'Ana', 'Lopez', '', '']]);
  const m = merge(l, readList([['Email', 'First name', 'Last name', 'Fiction', 'Assignment 5'], ['a@uci.edu', '', '', 'Her (2013)', '4'], ['b@uci.edu', 'Bo', 'Zhang', '', '9']]));
  assert.deepEqual(m.columns, ['Fiction', 'Assignment 5']);
  assert.equal(m.students.find((s) => s.email === 'a@uci.edu').cols.Fiction, 'Her (2013)');
  assert.equal(m.students.find((s) => s.email === 'b@uci.edu').cols.Fiction, 'Her (2013)');
  assert.equal(m.students.find((s) => s.email === 'a@uci.edu').first, 'Ana');
});

test('the Canvas table has names and columns, no emails, and escapes text', () => {
  const l = readList([['Email', 'First name', 'Last name', 'Assigned work'], ['x@uci.edu', '<b>Al</b>', 'O’Neil & Co', 'Detroit: Become Human (2020)']]);
  const t = tableHtml(l);
  assert.ok(t.includes('O’Neil &amp; Co, &lt;b&gt;Al&lt;/b&gt;') && t.includes('<th style') && !t.includes('x@uci.edu'));
  assert.deepEqual(listRows(l)[0], ['Email', 'First name', 'Last name', 'Fiction']);
  assert.deepEqual(readList(listRows(l)).students[0].cols, l.students[0].cols);
});
