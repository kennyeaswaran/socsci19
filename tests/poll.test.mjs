import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SETS } from '../poll/js/sets.js';
import { tally, percents, tableScores, toCsv, cleanAnswers, problemsIn, optionsOf } from '../poll/js/model.js';
import { colorsFor, textOn } from '../poll/js/chart.js';
import { simAnswers } from '../poll/js/sim.js';

const survey = SETS.find((s) => s.id === 'ai-use-survey');

test('every question set is well formed', () => {
  for (const s of SETS) assert.deepEqual(problemsIn(s), [], s.id);
  assert.deepEqual(problemsIn({ id: 'x', title: 'x', pages: [{ id: 'p', items: [{ id: 'a', options: [{ id: 'y' }, { id: 'n' }], answer: 'm', compare: { zz: [1] } }] }] }),
    ['p/a: unknown comparison zz', 'p/a: zz has 1 counts for 2 options', 'p/a: answer m isn\'t an option']);
});

test('the survey’s earlier counts fit inside each term’s responses', () => {
  for (const p of survey.pages) for (const it of p.items) for (const c of survey.compare) {
    if (!it.compare?.[c.id]) continue;
    const total = it.compare[c.id].reduce((a, b) => a + b, 0);
    assert.ok(total <= c.n && total >= c.n - 5, `${it.id} ${c.id}: ${total} of ${c.n}`);
  }
  // Spot checks against Kenny's sheets: face unlock, Spring 2026.
  assert.deepEqual(survey.pages[0].items[0].compare.s26, [1, 3, 2, 4, 3, 3, 114]);
  assert.equal(survey.pages.reduce((n, p) => n + p.items.length, 0), 32);
});

test('tallies count phones, complete phones, and each answer once', () => {
  const p = survey.pages[0];
  const docs = [
    { page: p.id, device: 'a', answers: { 'face-unlock': 'day', 'finger-unlock': 'week', 'gov-id': 'few', 'photo-tags': 'never' } },
    { page: p.id, device: 'b', answers: { 'face-unlock': 'day', bogus: 'day', 'finger-unlock': 'nonsense' } },
    { page: 'other', device: 'c', answers: { 'face-unlock': 'never' } },
    { page: p.id, device: 'd', answers: {} },
  ];
  const t = tally(survey, p, docs);
  assert.equal(t.n, 2); assert.equal(t.complete, 1);
  assert.deepEqual(t.items['face-unlock'], [0, 0, 0, 0, 0, 0, 2]);
  assert.deepEqual(t.items['finger-unlock'], [0, 0, 0, 0, 0, 1, 0]);
  assert.deepEqual(cleanAnswers(survey, p, docs[1].answers), { 'face-unlock': 'day' });
});

test('percentages are whole numbers that add up to 100', () => {
  assert.deepEqual(percents([1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(percents([0, 0]), [0, 0]);
  for (const c of [[1, 3, 2, 4, 3, 3, 114], [7, 0, 13, 2, 9, 1, 1]]) assert.equal(percents(c).reduce((a, b) => a + b, 0), 100);
});

test('table scores are the share of right answers among a table’s answers', () => {
  const set = { id: 'q', title: 'Q', pages: [{ id: 'p', items: [
    { id: 'a', options: [{ id: 'x' }, { id: 'y' }], answer: 'x' },
    { id: 'b', options: [{ id: 'x' }, { id: 'y' }], answer: ['x', 'y'] },
    { id: 'c', options: [{ id: 'x' }, { id: 'y' }] }] }] };
  const p = set.pages[0];
  const s = tableScores(set, p, [
    { page: 'p', table: 3, answers: { a: 'x', b: 'y', c: 'x' } },
    { page: 'p', table: 3, answers: { a: 'y' } },
    { page: 'p', table: 5, answers: { a: 'x' } },
    { page: 'p', table: null, answers: { a: 'x' } },
  ]);
  assert.deepEqual(s.map((t) => [t.table, t.right, t.answered]), [[5, 1, 1], [3, 2, 3]]);
});

test('the spreadsheet has one row per phone, labels not codes, and no formulas', () => {
  const p0 = survey.pages[0]; const p1 = survey.pages[1];
  const csv = toCsv(survey, [
    { device: 'a', page: p0.id, table: 4, answers: { 'face-unlock': 'day' } },
    { device: 'a', page: p1.id, table: 4, answers: { google: 'week' } },
    { device: 'b', page: p0.id, table: null, answers: { 'face-unlock': 'never' } },
  ]).split('\r\n');
  assert.equal(csv.length, 3);
  assert.match(csv[0], /^Phone,Table,Unlocking and recognizing: Face recognition to unlock a device,/);
  assert.match(csv[1], /^1,4,Multiple times a day,.*Multiple times a week/);
  assert.match(csv[2], /^2,,Never heard of it/);
});

test('colors: grays for not using it, then a light-to-dark blue ramp', () => {
  const c = colorsFor(optionsOf(survey, survey.pages[0], survey.pages[0].items[0]));
  assert.deepEqual(c, ['#acb3bb', '#7f8893', '#84b9f3', '#519ced', '#2370cd', '#1757ac', '#0e3d7e']);
});

test('AI or not: the same items on every page, each page with its own colors and prompt', () => {
  const aon = SETS.find((s) => s.id === 'ai-or-not');
  const ids = aon.pages[0].items.map((it) => it.id);
  for (const p of aon.pages) {
    assert.deepEqual(p.items.map((it) => it.id), ids, p.id);
    assert.ok(p.prompt, p.id);
  }
  const verbs = optionsOf(aon, aon.pages[1], aon.pages[1].items[0]);
  assert.deepEqual(colorsFor(verbs), ['#257de0', '#f47230', '#00b894', '#f2a600']);
  assert.deepEqual(colorsFor(optionsOf(aon, aon.pages[2], aon.pages[2].items[0])), ['#84b9f3', '#2370cd', '#0e3d7e']);
  assert.deepEqual(['#257de0', '#2370cd', '#0e3d7e'].map(textOn), ['#fff', '#fff', '#fff']);
  assert.deepEqual(['#f47230', '#00b894', '#f2a600', '#acb3bb', '#84b9f3', '#519ced'].map(textOn), Array(6).fill('#0b1a30'));
  assert.ok(SETS.some((s) => s.id === aon.next), 'the set after it exists');
  const bad = { id: 'x', title: 'x', pages: [{ id: 'p', prompt: 'y'.repeat(201), items: [{ id: 'a', options: [{ id: 'y', color: 'blue' }, { id: 'n' }] }] }] };
  assert.deepEqual(problemsIn(bad), ['page p: prompt over 200 characters', 'p/a: colors must be #rrggbb', 'p/a: give every option a color, or none']);
});

test('made-up answers are valid and roughly follow Spring 2026', () => {
  const p = survey.pages[0];
  const sim = simAnswers(survey, p, 400, 7);
  const t = tally(survey, p, sim);
  assert.ok(t.n === 400);
  assert.ok(t.items['face-unlock'][6] > 250, 'most unlock their phone with their face daily');
});

test('a document read over the plain web address turns into plain values', async () => {
  const { fromRest } = await import('../poll/js/rest.js');
  const doc = { mapValue: { fields: {
    page: { stringValue: 'chatbots' }, state: { stringValue: 'shown' }, v: { integerValue: '1798675639214' }, result: { mapValue: { fields: {
      page: { stringValue: 'chatbots' }, n: { integerValue: '3' }, items: { mapValue: { fields: { chatgpt: { arrayValue: { values: [{ integerValue: '0' }, { integerValue: '2' }] } } } } } } } },
    gone: { nullValue: null }, open: { booleanValue: true }, x: { doubleValue: 1.5 }, empty: { arrayValue: {} },
  } } };
  assert.deepEqual(fromRest(doc), { page: 'chatbots', state: 'shown', v: 1798675639214, result: { page: 'chatbots', n: 3, items: { chatgpt: [0, 2] } }, gone: null, open: true, x: 1.5, empty: [] });
});

test('recall standings: share right per table; skipping counts as wrong, arriving late doesn’t', async () => {
  const { standings } = await import('../poll/js/model.js');
  const opts = [{ id: 'a' }, { id: 'b' }];
  const set = { pages: [{ id: 'p1', items: [{ id: 'q', options: opts, answer: 'a' }] }, { id: 'p2', items: [{ id: 'q', options: opts, answer: 'b' }] }, { id: 'p3', items: [{ id: 'q', options: opts, answer: 'a' }] }] };
  const d = (device, page, a, table) => ({ device, page, answers: { q: a }, table });
  const docs = [d('x1', 'p1', 'a', 1), d('x2', 'p1', 'b', 1), d('y1', 'p1', 'a', 2), d('x1', 'p2', 'b', 1), d('y1', 'p2', 'a', 2), d('y2', 'p2', 'b', 2), d('z', 'p1', 'a', null), d('x1', 'p3', 'a', 1)];
  const r = standings(set, ['p1', 'p2'], docs); // p3 not shown yet: not counted
  assert.deepEqual(r.pages.p1, { 1: { right: 1, members: 2 }, 2: { right: 1, members: 1 } });
  assert.deepEqual(r.pages.p2, { 1: { right: 1, members: 2 }, 2: { right: 1, members: 2 } }); // x2 skipped; y2 arrived late
  assert.deepEqual(r.rows, [{ table: 2, points: 1.5, place: 1 }, { table: 1, points: 1, place: 2 }]);
  const tie = standings(set, ['p1'], [d('a1', 'p1', 'a', 3), d('b1', 'p1', 'a', 4), d('c1', 'p1', 'b', 5)]);
  assert.deepEqual(tie.rows.map((x) => [x.table, x.place]), [[3, 1], [4, 1], [5, 3]]);
});

test('the 1B recall set: scored, one false statement per page, each explained', () => {
  const s = SETS.find((x) => x.id === '1b-false-statement');
  assert.equal(s.scored, true); assert.deepEqual(problemsIn(s), []);
  for (const p of s.pages) { assert.equal(p.items.length, 1); assert.equal(p.items[0].options.length, 4); assert.ok(p.items[0].explain); }
  assert.deepEqual(problemsIn({ id: 'x', title: 'x', scored: true, pages: [{ id: 'p', items: [{ id: 'a', options: [{ id: 'y' }, { id: 'n' }] }] }] }), ['p/a: a scored set needs an answer for every item']);
});

test('table names: only while naming is open, 1 to 24 characters, and a removed name stays removed', async () => {
  const { memoryStore } = await import('../poll/js/store-memory.js');
  const st = memoryStore(); let names = {};
  await st.startRound('g', 'Game', '1b-false-statement', { naming: true });
  st.watchNames('g', (n) => { names = n; });
  await st.saveName('g', 7, 'Loaded Dice');
  await assert.rejects(st.saveName('g', 7, 'x'.repeat(25)));
  await assert.rejects(st.saveName('g', 41, 'Far table'));
  await st.lockName('g', 7);
  await assert.rejects(st.saveName('g', 7, 'Again'));
  assert.deepEqual(names, { 7: { name: null, locked: true } });
  await st.saveConfig({ naming: false });
  await assert.rejects(st.saveName('g', 8, 'Too late'));
});
