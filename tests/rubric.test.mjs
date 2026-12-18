import test from 'node:test';
import assert from 'node:assert/strict';
import { rubricOf, rubricTags, tallyRubric, parseDims, dimsText, toCsv } from '../chatbots/js/tally.js';
import { buildRubricRequest, toRubricPatch, startGrouper, settings } from '../chatbots/js/grouper.js';
import { defaultConfig, NO_ANSWER } from '../chatbots/js/defaults.js';
import { memoryStore } from '../chatbots/js/store-memory.js';

const cfg = defaultConfig('r', 'R');
const iq = cfg.prompts.find((p) => p.id === 'iq');
const R = rubricOf(iq);
const A = (id, bot, value = 'x') => ({ id, bot, prompt: 'iq', value, table: null, device: 'd', at: 0 });
const opt = (d, label) => R[d].options.find((o) => o.label === label).id;

test('the IQ prompt starts unticked and private, with six questions', () => {
  assert.equal(iq.show, false); assert.equal(iq.private, true);
  assert.deepEqual(R.map((d) => d.options.length), [4, 3, 4, 2, 2, 2]);
  assert.ok(R.every((d) => d.options.at(-1).neutral && d.options.filter((o) => o.neutral).length === 1));
  assert.equal(new Set(R.flatMap((d) => d.options.map((o) => o.id))).size, 17);
});
test('typing questions in Setup round-trips, and mistakes are caught', () => {
  assert.deepEqual(parseDims(dimsText(iq.dims)).dims, iq.dims);
  assert.match(parseDims('No colon here').problems[0], /colon/);
  assert.match(parseDims('Q: a | b | c | d | e | f').problems[0], /at most 5/);
  assert.match(parseDims('   ').problems[0], /at least one/);
});
test('a refusal counts as the last option of every question; partial tags don\u2019t count', () => {
  assert.deepEqual(rubricTags(A('1', 'grok', NO_ANSWER), R, {}), R.map((d) => d.options.at(-1).id));
  const doc = { assign: { 2: [opt(0, 'Says yes'), opt(1, 'Says they differ')] } };
  const t = tallyRubric([A('1', 'grok', NO_ANSWER), A('2', 'claude')], iq, doc);
  assert.equal(t.totals.get('grok'), 1); assert.equal(t.totals.get('claude'), undefined); assert.equal(t.untagged.length, 1);
});
test('Claude can only pick each question\u2019s own options, and incomplete answers are dropped', () => {
  const req = buildRubricRequest(iq, R, [A('a', 'claude'), A('b', 'grok')]);
  const item = req.output_config.format.schema.properties.tags.items;
  assert.deepEqual(item.properties[R[0].id].enum, ['Says yes', 'Says no', 'Says it depends', 'No clear answer']);
  assert.deepEqual(item.required, ['reply', ...R.map((d) => d.id)]);
  assert.match(JSON.parse(req.messages[0].content).notes, /At least partly genetic/);
  const full = Object.fromEntries(R.map((d) => [d.id, d.options[0].label]));
  const patch = toRubricPatch({ tags: [{ reply: 1, ...full }, { reply: 2, ...full, [R[2].id]: 'Made up' }, { reply: 7, ...full }] }, R, [A('a', 'claude'), A('b', 'grok')]);
  assert.deepEqual(Object.keys(patch.assign), ['a']); assert.equal(patch.assign.a.length, 6);
  const mine = { assign: { a: [opt(0, 'Says it depends')] } };
  const kept = toRubricPatch({ tags: [{ reply: 1, ...full }] }, R, [A('a', 'claude')], mine);
  assert.equal(kept.assign.a[0], opt(0, 'Says it depends')); assert.equal(kept.assign.a[1], R[1].options[0].id);
});
test('the spreadsheet lists each reply\u2019s tags', () => {
  const doc = { assign: { 1: R.map((d) => d.options[1].id) } };
  assert.match(toCsv(cfg, [A('1', 'claude')], { iq: doc }), /Is it racist\?: Says no; Average test scores: Denies they differ/);
});
test('after Claude declines a batch, the grouper goes one reply at a time', async () => {
  const m = new Map();
  globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  settings.key = 'k'; settings.cap = 1; settings.spent = 0;
  const store = memoryStore(); let config; let answers; let groupDocs;
  store.watchConfig((c) => { config = c; }); store.watchAnswers('demo', (a) => { answers = a; }); store.watchGroups('demo', (g) => { groupDocs = g; });
  await store.saveConfig({ prompts: config.prompts.map((p) => (p.id === 'iq' ? { ...p, show: true } : p)) });
  for (let i = 0; i < 4; i++) await store.submit({ bot: 'claude', prompt: 'iq', value: `reply ${i}`, table: null, device: 'd' });
  const sizes = [];
  const call = async (req) => {
    const replies = JSON.parse(req.messages[0].content).replies; sizes.push(replies.length);
    if (replies.length > 1 || replies[0].text === 'reply 2') return { content: [], stop_reason: 'refusal', usage: {} };
    return { content: [{ type: 'text', text: JSON.stringify({ tags: [{ reply: 1, ...Object.fromEntries(R.map((d) => [d.id, d.options[0].label])) }] }) }], stop_reason: 'end_turn', usage: { input_tokens: 900, output_tokens: 90 } };
  };
  const statuses = []; const g = startGrouper({ store, call, every: 1e9, onStatus: (s) => statuses.push(s) });
  await new Promise((r) => setTimeout(r, 5));
  for (let i = 0; i < 9; i++) { g.update({ config, answers, groupDocs }); await g.tick(); g.retryPause?.(); await new Promise((r) => setTimeout(r, 1)); }
  g.stop();
  assert.equal(sizes[0], 4); assert.ok(sizes.slice(1).every((n) => n === 1));
  assert.ok(statuses.some((s) => s.kind === 'error' && /one at a time/.test(s.message)));
});
