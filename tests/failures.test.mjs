import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanLink, checkItem, topics, topicKey, newNumbers, poolOf, chunk, matches, toCsv, copyText, LIMITS } from '../failures/js/items.js';
import { sampleItems } from '../failures/js/sample.js';

const ID = '6790a1b2-1b2c-8000-a1b2-c3d4e5f6a7b8';

test('share links are tidied into one form', () => {
  const want = `https://chatgpt.com/share/${ID}`;
  for (const raw of [want, ` ${want} `, `${want}/`, `${want}?utm_source=x`, `${want}#end`, `chatgpt.com/share/${ID}`, `http://chatgpt.com/share/${ID}`, `https://www.chatgpt.com/share/${ID}`, `https://ChatGPT.com/share/${ID}`]) {
    assert.deepEqual(cleanLink(raw), { link: want }, raw);
  }
  assert.deepEqual(cleanLink(`https://chat.openai.com/share/${ID}`), { link: `https://chat.openai.com/share/${ID}` });
  assert.deepEqual(cleanLink(''), { link: '' });
  assert.deepEqual(cleanLink('   '), { link: '' });
});

test('other links say what to do instead', () => {
  assert.equal(cleanLink(`https://chatgpt.com/c/${ID}`).problem, 'ownChat');
  assert.equal(cleanLink('https://chatgpt.com/').problem, 'ownChat');
  assert.equal(cleanLink(`https://gemini.google.com/share/${ID}`).problem, 'notChatGPT');
  assert.equal(cleanLink(`https://evil.example/chatgpt.com/share/${ID}`).problem, 'notChatGPT');
  assert.equal(cleanLink(`https://chatgpt.com.evil.example/share/${ID}`).problem, 'notChatGPT');
  assert.equal(cleanLink('https://chatgpt.com/share/a"b<c>').problem, 'notShare');
  assert.equal(cleanLink('https://chatgpt.com/share/abc').problem, 'notShare');
  assert.ok(cleanLink('javascript:alert(1)').problem);
  assert.equal(cleanLink('not a link at all').problem, 'notLink');
});

test('an item: one sentence required, the rest optional and within limits', () => {
  assert.deepEqual(checkItem({ what: '  It said\nthe wrong  thing. ', excerpt: 'Line one  \r\n\r\n\r\n\r\nLine two', hobby: '  salsa  dancing ', link: '' }), {
    item: { what: 'It said the wrong thing.', excerpt: 'Line one\n\nLine two', hobby: 'salsa dancing', link: '' }, problems: {},
  });
  assert.equal(checkItem({ what: '   ' }).problems.what, 'empty');
  assert.equal(checkItem({ what: 'x'.repeat(LIMITS.what + 1) }).problems.what, 'long');
  assert.equal(checkItem({ what: 'ok', excerpt: 'x'.repeat(LIMITS.excerpt + 1) }).problems.excerpt, 'long');
  assert.equal(checkItem({ what: 'ok', hobby: 'x'.repeat(61) }).problems.hobby, 'long');
  assert.equal(checkItem({ what: 'ok', link: 'https://chatgpt.com/c/abcdefgh' }).problems.link, 'ownChat');
  assert.deepEqual(Object.keys(checkItem({ what: 'ok', link: `chatgpt.com/share/${ID}` }).item).sort(), ['excerpt', 'hobby', 'link', 'what']);
});

test('topics: spelling and case don’t split a topic; the instructor’s name wins', () => {
  assert.equal(topicKey('  Valorant!! '), 'valorant');
  assert.equal(topicKey('C++'), 'c++');
  const items = [{ hobby: 'Valorant' }, { hobby: 'valorant' }, { hobby: 'Valorant ' }, { hobby: 'salsa' }, { hobby: 'Salsa dancing', topic: 'salsa' }, { hobby: '' }];
  assert.deepEqual(topics(items), [
    { key: 'valorant', count: 3, label: 'Valorant' },
    { key: 'salsa', count: 2, label: 'salsa' },
    { key: '', count: 1, label: '' },
  ]);
});

test('numbers go to kept items in the order they came, and never change', () => {
  const items = [{ id: 'a', at: 3 }, { id: 'b', at: 1 }, { id: 'c', at: 2, hidden: true }, { id: 'd', at: 4 }];
  assert.deepEqual(newNumbers(items), { b: 1, a: 2, d: 3 });
  const after = items.map((x) => ({ ...x, n: newNumbers(items)[x.id] }));
  // Hiding one later, keeping another, and a late arrival: old numbers stay.
  after[0].hidden = true; after[2].hidden = false; after.push({ id: 'e', at: 5 });
  assert.deepEqual(newNumbers(after), { c: 4, e: 5 });
  const pool = poolOf(after.map((x) => ({ what: x.id, ...x, n: x.n || newNumbers(after)[x.id] })));
  assert.deepEqual(pool.map((x) => x.n), [1, 3, 4, 5]);
  assert.deepEqual(Object.keys(pool[0]).sort(), ['excerpt', 'link', 'n', 'topic', 'what']);
});

test('a full class’s items, at their longest, fit the database’s documents', () => {
  const big = Array.from({ length: 240 }, (_, i) => ({ n: i + 1, what: 'é'.repeat(600), excerpt: '漢'.repeat(3000), link: `https://chatgpt.com/share/${ID}`, topic: 'x'.repeat(60) }));
  const parts = chunk(big);
  const enc = new TextEncoder();
  assert.ok(parts.length > 1);
  assert.deepEqual(parts.flat(), big);
  for (const p of parts) assert.ok(enc.encode(JSON.stringify(p)).length < 700_000);
  assert.equal(chunk(poolOf(sampleItems().map((x, i) => ({ ...x, n: i + 1 })))).length, 1);
});

test('search: every word must appear; numbers find their item', () => {
  const it = { n: 37, what: 'It said the Sicilian starts e6', excerpt: '', hobby: 'Chess' };
  assert.ok(matches(it, { text: 'sicilian chess' }));
  assert.ok(matches(it, { text: '#37' }));
  assert.ok(!matches(it, { text: 'sicilian checkers' }));
  assert.ok(matches(it, { topic: 'chess' }));
  assert.ok(!matches(it, { topic: 'go' }));
});

test('the spreadsheet keeps formulas from running and lists everything', () => {
  const csv = toCsv([{ id: 'a', at: 0, what: '=HYPERLINK("x")', excerpt: 'line\nbreak', hobby: '+1', hidden: true, link: '' }, { id: 'b', n: 1, at: 5, what: 'ok', excerpt: '', hobby: 'Chess', topic: 'Board games', link: `https://chatgpt.com/share/${ID}` }]);
  const lines = csv.split('\r\n');
  assert.equal(lines[0], 'Number,Shown to class,Topic,Topic as sent,What went wrong,Part of the reply,Share link,Sent');
  assert.match(lines[1], /^1,yes,Board games,Chess,ok,,https:/);
  assert.match(csv, /'=HYPERLINK/);
  assert.match(csv, /,no,'\+1,'\+1,/);
  assert.match(csv, /"line\nbreak"/);
});

test('copying an item gives its number, topic, sentence, excerpt and link', () => {
  assert.equal(copyText({ n: 4, topic: 'Chess', what: 'Wrong opening.', excerpt: '1. e4 e6', link: 'https://chatgpt.com/share/abcdefg' }), '#4 (Chess): Wrong opening.\n\n1. e4 e6\n\nhttps://chatgpt.com/share/abcdefg');
  assert.equal(copyText({ n: 5, topic: '', what: 'Wrong.', excerpt: '', link: '' }), '#5: Wrong.');
});

test('every sample item is valid', () => {
  for (const s of sampleItems()) assert.deepEqual(checkItem(s).problems, {}, s.what);
});

test('the class view writes each topic one way', () => {
  const pool = poolOf([{ id: 'a', n: 1, at: 1, what: 'x', hobby: 'Valorant' }, { id: 'b', n: 2, at: 2, what: 'y', hobby: 'valorant' }, { id: 'c', n: 3, at: 3, what: 'z', hobby: 'Valorant!' }, { id: 'd', n: 4, at: 4, what: 'w', hobby: '' }]);
  assert.deepEqual(pool.map((x) => x.topic), ['Valorant', 'Valorant', 'Valorant', '']);
});
