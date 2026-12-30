import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { TASKS, TASK_ORDER } from '../field-guide/js/tasks.js';
import { score, readList, chatbotPrompt } from '../field-guide/js/score.js';

test('each task has 12 labeled examples and 25 numbered test items with known labels', () => {
  for (const id of TASK_ORDER) {
    const t = TASKS[id];
    assert.equal(t.examples.length, 12, id);
    assert.equal(t.test.length, 25, id);
    assert.deepEqual(t.test.map((x) => x.n), Array.from({ length: 25 }, (_, i) => i + 1), id);
    for (const x of [...t.examples, ...t.test]) assert.ok(t.labels[x.label], `${id}: ${x.label}`);
    for (const k of t.order) assert.ok(t.examples.some((x) => x.label === k), `${id}: an example of ${k}`);
    assert.equal(t.bundleExamples.length, 5);
  }
  assert.equal(TASKS.spam.test.filter((x) => x.label === 'spam').length, 12);
  assert.equal(new Set(TASKS.spam.test.map((x) => x.subject)).size, 25);
});

test('every photo, small copy and chatbot picture is there, with a credit', () => {
  for (const id of TASK_ORDER) {
    const t = TASKS[id]; if (t.kind !== 'photo') continue;
    for (const x of [...t.examples, ...t.test]) {
      assert.ok(existsSync(new URL(`../field-guide/${x.img}`, import.meta.url)), x.img);
      assert.ok(existsSync(new URL(`../field-guide/${x.small}`, import.meta.url)), x.small);
      assert.match(x.credit, /^© .+\(CC/);
      assert.match(x.source, /^https:\/\/www\.inaturalist\.org\/observations\/\d+$/);
    }
    for (const f of ['chatbot-examples.jpg', 'chatbot-test.jpg']) assert.ok(existsSync(new URL(`../field-guide/img/${id}/${f}`, import.meta.url)), f);
  }
});

test('scoring counts matches and what was left unmarked', () => {
  const t = TASKS.birds;
  const all = Object.fromEntries(t.test.map((x) => [x.n, x.label]));
  assert.deepEqual(score(t, all), { right: 25, answered: 25, total: 25 });
  assert.deepEqual(score(t, { 1: t.test[0].label, 2: 'zzz' }), { right: 1, answered: 2, total: 25 });
});

test('a chatbot’s list is read in the usual formats', () => {
  const b = TASKS.birds;
  assert.deepEqual(readList(b, [
    '1. Great Egret', '2) Black-crowned Night Heron (juvenile)', '**3.** Snowy Egret', '4 - Great Blue Heron',
    '5. None of these: looks like a Cattle Egret, though it resembles a Great Egret', '#6: great egret', 'Photo 7: Night heron', '8. Great white egret',
    'Here is my answer:', '30. Snowy Egret', '9. Great Egret', '9. Snowy Egret',
  ].join('\n')), { 1: 'great', 2: 'night', 3: 'snowy', 4: 'gbh', 5: 'none', 6: 'great', 7: 'night', 8: 'great', 9: 'great' });
  const s = TASKS.spam;
  assert.deepEqual(readList(s, '1. Spam\n2. Not spam\n3. **Not spam** (legitimate)\n4. spam — phishing, not a real company\nEmail 5: Legitimate'), { 1: 'spam', 2: 'not', 3: 'not', 4: 'spam', 5: 'not' });
});

test('the chatbot prompt has the five examples and all 25 items', () => {
  const p = chatbotPrompt(TASKS.spam);
  assert.equal((p.match(/^Example [A-E] \(/gm) || []).length, 5);
  assert.equal((p.match(/^Email \d+:/gm) || []).length, 25);
  assert.match(chatbotPrompt(TASKS.birds), /Great Egret, Snowy Egret, Great Blue Heron, Black-crowned Night Heron/);
});
