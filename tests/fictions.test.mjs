import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseCsv, parseTable, toCsv, csvFromZip } from '../assign-fictions/js/files.js';
import { scoreOf, readResponses, readEarlier } from '../assign-fictions/js/prefs.js';
import { assign, outcome, evenCap, places, COST, jitter } from '../assign-fictions/js/assign.js';
import { sampleRows, TITLES } from '../assign-fictions/js/sample.js';

test('the form\u2019s own wording scores as intended', () => {
  const s = {
    'I really want this one': 3, 'I would like this one': 2, 'I don\u2019t care': 1, "I don't care": 1, 'Definitely not': 0,
    'I have already read this novel, and really want to re-read some segments and think about it in light of AI': 3,
    'I have already played this game, and really want to revisit it and think about it in light of AI': 3,
    '3 - Really want': 3, '0 \u2013 No': 0, '': null, 'Maybe?': undefined,
  };
  for (const [t, want] of Object.entries(s)) assert.equal(scoreOf(t), want, t);
});
test('CSV: quotes, commas and line breaks inside cells; formulas neutralized on the way out', () => {
  const rows = parseCsv('\ufeffa,"b, with comma","c ""quoted""\nline two"\r\n1,2,3\n');
  assert.deepEqual(rows, [['a', 'b, with comma', 'c "quoted"\nline two'], ['1', '2', '3']]);
  assert.deepEqual(parseCsv(toCsv(rows)), rows);
  assert.equal(toCsv([['=SUM(A1)']]), "'=SUM(A1)");
});
test('a zip from Google Forms is read directly', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zip-')); const csv = toCsv(sampleRows(5));
  writeFileSync(join(dir, 'Select assigned fiction.csv'), csv);
  execFileSync('python3', ['-c', `import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED);z.write(sys.argv[2],'Select assigned fiction.csv');z.close()`, join(dir, 'r.zip'), join(dir, 'Select assigned fiction.csv')]);
  const b = readFileSync(join(dir, 'r.zip'));
  assert.equal(await csvFromZip(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), csv);
});
test('the export is read: 22 works, the Sandman works count as one, repeat answers use the latest', () => {
  const rows = sampleRows(30, 3); rows.push([...rows[1]]); rows.at(-1)[5] = 'Definitely not';
  const { works, students, repeats } = readResponses(rows);
  assert.equal(works.length, 22); assert.equal(students.length, 30); assert.equal(repeats, 1);
  assert.deepEqual(works.filter((w) => w.shares).map((w) => w.title), [TITLES[3], TITLES[4], TITLES[21]]);
  assert.equal(students[0].prefs.get(works[1].id), 0);
  assert.equal(places(works), 20);
});

// Every possible assignment, for checking the fast method on small cases.
function bruteForce(students, works, cap, seed = 1) {
  let best = Infinity; const pick = new Array(students.length);
  const cost = () => {
    let c = 0; const load = new Map();
    students.forEach((s, j) => {
      const w = pick[j]; if (w === null) { c += COST.unplaced; return; }
      const p = s.prefs.get(w); const has3 = works.some((x) => s.prefs.get(x.id) === 3);
      c += (p === 3 ? 0 : p === 2 ? (has3 ? COST.likeInsteadOfReally : 0) : COST.dontCare) + jitter(seed, s.key, w);
      load.set(w, (load.get(w) || 0) + 1);
    });
    for (const n of load.values()) { if (n > cap) return Infinity; for (let k = 1; k <= n; k++) c += COST.perStudent * k; }
    return c;
  };
  const go = (j) => {
    if (j === students.length) { best = Math.min(best, cost()); return; }
    for (const w of [null, ...works.filter((x) => students[j].prefs.get(x.id) !== 0).map((x) => x.id)]) { pick[j] = w; go(j + 1); }
  };
  go(0); return best;
}
function costOf(result, students, works, seed = 1) {
  let c = 0; const load = new Map();
  for (const s of students) {
    const w = result.get(s.key); if (!w) { c += COST.unplaced; continue; }
    const p = s.prefs.get(w); const has3 = works.some((x) => s.prefs.get(x.id) === 3);
    c += (p === 3 ? 0 : p === 2 ? (has3 ? COST.likeInsteadOfReally : 0) : COST.dontCare) + jitter(seed, s.key, w);
    load.set(w, (load.get(w) || 0) + 1);
  }
  for (const n of load.values()) for (let k = 1; k <= n; k++) c += COST.perStudent * k;
  return c;
}
test('the assignment is the best possible, checked against every possibility on 300 small cases', () => {
  let x = 7; const r = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
  for (let t = 0; t < 300; t++) {
    const works = Array.from({ length: 3 + (t % 2) }, (_, i) => ({ id: `w${i}`, shares: i >= 2 && t % 3 === 0, out: false }));
    const students = Array.from({ length: 4 + (t % 3) }, (_, j) => ({ key: `s${t}-${j}`, prefs: new Map(works.map((w) => [w.id, Math.floor(r() * 4)])) }));
    const cap = 1 + (t % 3); const result = assign({ students, works, cap });
    assert.equal(costOf(result, students, works), bruteForce(students, works, cap), `case ${t}`);
  }
});
test('a made-up class of 110: the rules hold and counts are even', () => {
  const { works, students } = readResponses(sampleRows(110, 5));
  const cap = evenCap(students.length, works); const result = assign({ students, works, cap });
  const counts = new Map(); const o = {};
  for (const s of students) {
    const w = result.get(s.key); o[outcome(s, w, works)] = (o[outcome(s, w, works)] || 0) + 1;
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  assert.equal(cap, 6); assert.ok(Math.max(...counts.values()) <= cap);
  assert.equal(o.rejected, undefined); assert.equal(o.unplaced, undefined);
  assert.ok((o.really || 0) > 90, JSON.stringify(o));
});
test('latecomers: earlier assignments stay put', () => {
  const first = readResponses(sampleRows(90, 8));
  const r1 = assign({ students: first.students, works: first.works, cap: evenCap(110, first.works) });
  const csv = toCsv([['Email', 'Assigned work'], ...first.students.map((s) => [s.email, first.works.find((w) => w.id === r1.get(s.key)).title])]);
  const rows = [...sampleRows(90, 8), ...sampleRows(20, 9, 90).slice(1)];
  const all = readResponses(rows); const { kept, missing } = readEarlier(parseCsv(csv), all.works);
  assert.equal(kept.size, 90); assert.deepEqual(missing, []);
  const r2 = assign({ students: all.students, works: all.works, kept, cap: evenCap(110, all.works) });
  for (const [k, w] of kept) assert.equal(r2.get(k), w);
  assert.ok(all.students.every((s) => r2.get(s.key)));
});
test('someone who rejected everything is left unplaced, not forced', () => {
  const works = [{ id: 'a', shares: false, out: false }, { id: 'b', shares: false, out: false }];
  const students = [{ key: 'x', prefs: new Map([['a', 0], ['b', 0]]) }, { key: 'y', prefs: new Map([['a', 3], ['b', 1]]) }];
  const r = assign({ students, works, cap: 1 });
  assert.equal(r.get('x'), null); assert.equal(r.get('y'), 'a');
});

test('a sheet pasted with tabs, and headings that hold a whole description', () => {
  const tsv = 'Email\t"Frankenstein, by Mary Shelley (1818)\nOnly pick this if you\u2019ve already read it"\t"Her (2013)\nSummary: a phone, with commas, falls in love"\n'
    + 'a@x.edu\tI have already read this novel, and really want to re-read some segments and think about it in light of AI\tI would like this one\n'
    + 'b@x.edu\tI would like this one\tI really want this one\n';
  const { works, students } = readResponses(parseTable(tsv));
  assert.deepEqual(works.map((w) => w.title), ['Frankenstein, by Mary Shelley (1818)', 'Her (2013)']);
  assert.deepEqual(works.map((w) => w.onlyTop), [false, false]);
  assert.equal(students.length, 2);
  assert.equal(parseTable('a,b\n1,2').at(-1).length, 2);
});
test('a "top answer only" work goes only to students who gave the top answer', () => {
  const works = [{ id: 'novel', shares: false, onlyTop: true, out: false }, { id: 'film', shares: false, out: false }];
  const students = [{ key: 'x', prefs: new Map([['novel', 2], ['film', 1]]) }, { key: 'y', prefs: new Map([['novel', 3], ['film', 1]]) }];
  const r = assign({ students, works, cap: 5 });
  assert.equal(r.get('x'), 'film'); assert.equal(r.get('y'), 'novel');
  assert.equal(outcome(students[0], 'novel', works), 'notTop');
});
