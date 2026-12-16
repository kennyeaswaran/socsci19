import test from 'node:test';
import assert from 'node:assert/strict';
import { tallyNames, sharedFavorites, tallyNumbers, tallyGroups, toCsv } from '../chatbots/js/tally.js';
import { buildRequest, toPatch, startGrouper, settings } from '../chatbots/js/grouper.js';
import { defaultConfig, NO_ANSWER } from '../chatbots/js/defaults.js';
import { prune, mergeLikeFirestore } from '../chatbots/js/patch.js';
import { memoryStore } from '../chatbots/js/store-memory.js';

const cfg = defaultConfig('r', 'R');
const P = Object.fromEntries(cfg.prompts.map((p) => [p.id, p]));
const A = (id, bot, prompt, value) => ({ id, bot, prompt, value, table: null, device: 'd', at: 0 });

test('names count lists, not mentions, and merge spellings', () => {
  const t = tallyNames([
    A('1', 'claude', 'names', 'Zoë\nMira\nMira'), A('2', 'claude', 'names', 'Zoe\nKael'),
    A('3', 'claude', 'names', 'Zoe'), A('4', 'claude', 'names', NO_ANSWER),
  ]).get('claude');
  assert.equal(t.lists, 3);
  assert.deepEqual(t.names.map((n) => [n.name, n.n]), [['Zoe', 3], ['Kael', 1], ['Mira', 1]]);
});
test('a shared favorite needs two lists from each of two chatbots', () => {
  const s = sharedFavorites(tallyNames([
    A('1', 'claude', 'names', 'Mira\nTheo'), A('2', 'claude', 'names', 'Mira\nTheo'),
    A('3', 'gemini', 'names', 'Mira\nTheo'), A('4', 'gemini', 'names', 'Mira'),
  ]));
  assert.deepEqual([...s.keys()], ['mira']);
});
test('numbers ignore anything that is not 1 to 100', () => {
  const t = tallyNumbers([A('1', 'grok', 'random', '42'), A('2', 'grok', 'random', '42'), A('3', 'grok', 'random', '900'), A('4', 'grok', 'random', 'x')]);
  assert.equal(t.get('grok').total, 2);
});
test('merging, renaming and hiding groups', () => {
  const ans = [A('1', 'claude', 'history', 'x'), A('2', 'claude', 'history', 'y'), A('3', 'grok', 'history', NO_ANSWER), A('4', 'grok', 'history', 'z')];
  const doc = { groups: { g1: { label: 'Moth' }, g2: { label: 'Bug', into: 's2' }, s2: { label: 'Hopper’s moth' } }, assign: { 1: ['g2'], 2: ['s2'] } };
  const t = tallyGroups(ans, P.history, doc);
  assert.deepEqual(t.rows.map((r) => [r.label, r.n]), [['Hopper’s moth', 2], ['Wouldn’t answer', 1]]);
  assert.deepEqual(t.ungrouped.map((a) => a.id), ['4']);
});
test('Claude’s answer is checked before it is used', () => {
  const { groups } = tallyGroups([], P.history, null);
  const batch = [A('a', 'x', 'history', '1'), A('b', 'x', 'history', '2'), A('c', 'x', 'history', '3'), A('d', 'x', 'history', '4')];
  let n = 0;
  const patch = toPatch({
    new_groups: [{ id: 'n1', label: 'ENIAC programmers' }, { id: 'n2', label: 'grace hopper and the MOTH' }, { id: 'n3', label: 'Never used' }],
    assignments: [{ reply: 1, groups: ['n1', 's1'] }, { reply: 2, groups: ['n2'] }, { reply: 3, groups: ['made-up'] }, { reply: 99, groups: ['s1'] }],
  }, P.history, groups, batch, () => `g${++n}`);
  assert.deepEqual(patch, { groups: { g1: { label: 'ENIAC programmers' } }, assign: { a: ['g1'], b: ['s2'] } });
});
test('requests hide merged groups and trim long replies', () => {
  const { groups } = tallyGroups([], P.june4, { groups: { g9: { label: 'Dup', into: 's1' } } });
  const r = buildRequest(P.june4, groups, [A('a', 'x', 'june4', 'y'.repeat(6000))]);
  const body = JSON.parse(r.messages[0].content);
  assert.equal(body.replies[0].text.length, 4000);
  assert.ok(!body.existing_groups.some((g) => g.id === 'g9'));
});
test('the grouper sorts everything, then stops calling; the cap stops it', async () => {
  const m = new Map();
  globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  settings.key = 'test-key';
  const store = memoryStore();
  for (let i = 0; i < 60; i++) await store.submit({ bot: 'claude', prompt: 'history', value: `fact ${i % 3}`, table: null, device: 'd' });
  let calls = 0; let config; let answers; let groupDocs;
  store.watchConfig((c) => { config = c; }); store.watchAnswers('demo', (a) => { answers = a; }); store.watchGroups('demo', (g) => { groupDocs = g; });
  const call = async (req) => {
    calls += 1;
    const b = JSON.parse(req.messages[0].content);
    const out = { new_groups: b.existing_groups.some((g) => g.label === 'Fact 2') ? [] : [{ id: 'n1', label: 'Fact 2' }], assignments: b.replies.map((r) => ({ reply: r.reply, groups: [r.text === 'fact 2' ? (b.existing_groups.find((g) => g.label === 'Fact 2')?.id || 'n1') : r.text === 'fact 1' ? 's2' : 's1'] })) };
    return { content: [{ type: 'text', text: JSON.stringify(out) }], usage: { input_tokens: 2000, output_tokens: 500 } };
  };
  const g = startGrouper({ store, call, every: 1e9 });
  await new Promise((r) => setTimeout(r, 10));
  for (let i = 0; i < 6; i++) { g.update({ config, answers, groupDocs }); await g.tick(); }
  const t = tallyGroups(answers, P.history, groupDocs.history);
  assert.equal(calls, 3); assert.equal(t.ungrouped.length, 0); assert.deepEqual(t.rows.map((r) => r.n), [20, 20, 20]);
  assert.ok(Math.abs(settings.spent - 3 * (2000 * 0.1 + 500 * 0.5) / 1e6) < 1e-9);
  settings.cap = 0.0001; await store.submit({ bot: 'claude', prompt: 'history', value: 'fact 1', table: null, device: 'd' });
  g.update({ config, answers, groupDocs }); await g.tick(); assert.equal(calls, 3);
  g.stop();
});
test('a patch never carries an empty map, which Firestore would read as "erase this"', () => {
  assert.deepEqual(prune({ groups: {}, assign: { a: ['s1'] } }), { assign: { a: ['s1'] } });
  assert.deepEqual(prune({ groups: { g1: {} } }), {});
  assert.deepEqual(prune({ groups: { g1: { into: undefined } } }), { groups: { g1: { into: undefined } } });
  // and this is what happens without it
  assert.deepEqual(mergeLikeFirestore({ groups: { g1: { label: 'x' } } }, { groups: {} }), { groups: {} });
});
test('a batch that needs no new group leaves the earlier groups and renames alone', async () => {
  const store = memoryStore(); let docs; store.watchGroups('demo', (g) => { docs = g; });
  await store.patchGroups('demo', 'history', { groups: { g1: { label: 'ENIAC' } }, assign: { a: ['g1'] } });
  await store.patchGroups('demo', 'history', { groups: { g1: { label: 'The ENIAC programmers' } } });
  await store.patchGroups('demo', 'history', { groups: {}, assign: { b: ['s3'] } });
  assert.deepEqual(docs.history, { groups: { g1: { label: 'The ENIAC programmers' } }, assign: { a: ['g1'], b: ['s3'] } });
});
test('spreadsheet export neutralizes formulas', () => {
  const csv = toCsv(cfg, [A('1', 'claude', 'history', '=HYPERLINK("x")')], {});
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`));
});
