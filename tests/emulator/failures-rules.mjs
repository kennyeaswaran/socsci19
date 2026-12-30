// Checks the failure-items rules against the Firestore emulator, then sends a
// class's worth of items and reads the class view from 60 laptops. See
// "Testing" in CLAUDE.md for how to start the emulator.
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';
import { checkItem, newNumbers, poolOf, chunk } from '../../failures/js/items.js';
import { sampleItems } from '../../failures/js/sample.js';
setLogLevel('silent');

let n = 0; const apps = [];
function client(user) {
  const app = initializeApp({ projectId: 'socsci19-class-tools', apiKey: 'x' }, `f${++n}`); apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8085, user ? { mockUserToken: user } : undefined);
  return db;
}
const teacher = client({ sub: 't', email: 'teacher@example.com', email_verified: true });
const people = {
  'a student': client(),
  'another Google account': client({ sub: 'o', email: 'other@example.com', email_verified: true }),
  'the instructor\'s address, unverified': client({ sub: 'u', email: 'teacher@example.com', email_verified: false }),
};
let checks = 0;
const ok = async (p) => { await p; checks++; };
const deny = async (label, p) => { try { await p; } catch (e) { assert.equal(e.code, 'permission-denied', `${label}: ${e.code}`); checks++; return; } assert.fail(`${label} was allowed`); };
const cfg = (db) => doc(db, 'failures', 'config');
const items = (db, t = 'w27') => collection(db, 'failureTerms', t, 'items');
const pool = (db, t = 'w27') => collection(db, 'failureTerms', t, 'pool');
const SHARE = 'https://chatgpt.com/share/6790a1b2-1b2c-8000-a1b2-c3d4e5f6a7b8';
const good = (x = {}) => ({ what: 'It said the wrong thing.', excerpt: '', hobby: 'Chess', link: SHARE, at: serverTimestamp(), ...x });

await setDoc(doc(teacher, 'failureTerms', 'w27'), { name: 'Winter 2027', startedAt: serverTimestamp() });
await setDoc(cfg(teacher), { termId: 'w27', termName: 'Winter 2027', open: true, browse: false, parts: 0 });
await setDoc(doc(pool(teacher), 'p0'), { part: 0, items: [{ n: 1, what: 'x', excerpt: '', link: '', topic: '' }] });

for (const [who, db] of Object.entries(people)) {
  const mine = doc(items(db));
  await ok(getDoc(cfg(db)));
  await ok(setDoc(mine, good()));
  await ok(setDoc(doc(items(db)), good({ link: '', hobby: '', excerpt: 'x'.repeat(3000), what: 'é'.repeat(600) })));
  await deny(`${who}: list items`, getDocs(items(db)));
  await deny(`${who}: read an item`, getDoc(mine));
  await deny(`${who}: change an item`, updateDoc(mine, { what: 'changed' }));
  await deny(`${who}: hide an item`, updateDoc(mine, { hidden: true }));
  await deny(`${who}: change the config`, setDoc(cfg(db), { browse: true }, { merge: true }));
  await deny(`${who}: list terms`, getDocs(collection(db, 'failureTerms')));
  await deny(`${who}: start a term`, setDoc(doc(db, 'failureTerms', 'x'), { name: 'x' }));
  await deny(`${who}: read the class view while it's off`, getDocs(pool(db)));
  await deny(`${who}: write the class view`, setDoc(doc(pool(db), 'p0'), { part: 0, items: [] }));
  const bad = {
    'extra field': { hidden: false }, 'a number': { n: 1 }, 'missing link': { link: undefined },
    'empty sentence': { what: '' }, 'long sentence': { what: 'x'.repeat(601) }, 'long excerpt': { excerpt: 'x'.repeat(3001) },
    'long topic': { hobby: 'x'.repeat(61) }, 'sentence not text': { what: ['x'] },
    'a private chat link': { link: 'https://chatgpt.com/c/6790a1b2-1b2c' }, 'another site': { link: 'https://evil.example/share/abcdefgh' },
    'a look-alike host': { link: 'https://chatgpt.com.evil.example/share/abcdefgh' }, 'markup in a link': { link: 'https://chatgpt.com/share/abc"><b>' },
    'http link': { link: 'http://chatgpt.com/share/abcdefgh' }, 'faked time': { at: Timestamp.fromMillis(0) },
  };
  for (const [l, x] of Object.entries(bad)) {
    const data = good(x); if (x.link === undefined && 'link' in x) delete data.link;
    await deny(`${who}: ${l}`, setDoc(doc(items(db)), data));
  }
  await deny(`${who}: another term`, setDoc(doc(items(db, 'old')), good()));
  await ok(deleteDoc(mine));
}

// Every item the page itself would send passes the rules.
for (const s of sampleItems()) await ok(setDoc(doc(items(people['a student'])), { ...checkItem(s).item, at: serverTimestamp() }));

// The instructor reads, hides, numbers and publishes.
const all = (await getDocs(items(teacher))).docs.map((d) => ({ ...d.data(), id: d.id, at: d.data().at.toMillis() }));
const hide = all[0].id;
await ok(updateDoc(doc(items(teacher), hide), { hidden: true, topic: 'Board games' }));
const nums = newNumbers(all.map((x) => (x.id === hide ? { ...x, hidden: true } : x)));
const b = writeBatch(teacher); for (const [id, k] of Object.entries(nums)) b.update(doc(items(teacher), id), { n: k }); await ok(b.commit());
const numbered = (await getDocs(items(teacher))).docs.map((d) => ({ ...d.data(), id: d.id, at: d.data().at.toMillis() }));
const parts = chunk(poolOf(numbered));
for (const [i, p] of parts.entries()) await ok(setDoc(doc(pool(teacher), `p${i}`), { part: i, items: p }));
await updateDoc(cfg(teacher), { open: false, browse: true, parts: parts.length });

for (const [who, db] of Object.entries(people)) {
  const seen = (await getDocs(pool(db))).docs.flatMap((d) => d.data().items);
  assert.equal(seen.length, numbered.filter((x) => !x.hidden).length, `${who} sees the kept items`); checks++;
  assert.ok(!seen.some((x) => x.at || x.id), 'no times or ids in the class view'); checks++;
  await deny(`${who}: send when closed`, setDoc(doc(items(db)), good()));
  await deny(`${who}: delete when closed`, deleteDoc(doc(items(db), numbered[1].id)));
  await deny(`${who}: still can't list items`, getDocs(items(db)));
  await deny(`${who}: still can't write the class view`, setDoc(doc(pool(db), 'p9'), { part: 9, items: [] }));
}
await updateDoc(cfg(teacher), { browse: false });
await deny('a student: the class view after it is hidden', getDocs(pool(people['a student'])));
console.log(`failure-items rules: ${checks} checks passed`);

// A class sending two items each, all at once, then 60 laptops reading the class view.
await setDoc(doc(teacher, 'failureTerms', 'load'), { name: 'Load', startedAt: serverTimestamp() });
await updateDoc(cfg(teacher), { termId: 'load', open: true, browse: false, parts: 0 });
const students = Array.from({ length: 108 }, () => client());
const t0 = Date.now();
await Promise.all(students.map((db, i) => Promise.all([0, 1].map((k) => setDoc(doc(items(db, 'load')), { ...checkItem({ what: `Student ${i} item ${k}: it got something wrong.`, excerpt: 'Some reply text. '.repeat(40), hobby: `Topic ${i % 30}`, link: k ? SHARE : '' }).item, at: serverTimestamp() })))));
const sent = Date.now() - t0;
const got = (await getDocs(items(teacher, 'load'))).docs.map((d) => ({ ...d.data(), id: d.id, at: d.data().at.toMillis() }));
assert.equal(got.length, 216);
const nn = newNumbers(got);
for (let i = 0; i < got.length; i += 400) { const w = writeBatch(teacher); Object.entries(nn).slice(i, i + 400).forEach(([id, k]) => w.update(doc(items(teacher, 'load'), id), { n: k })); await w.commit(); }
const lp = chunk(poolOf(got.map((x) => ({ ...x, n: nn[x.id] }))));
for (const [i, p] of lp.entries()) await setDoc(doc(pool(teacher, 'load'), `p${i}`), { part: i, items: p });
await updateDoc(cfg(teacher), { open: false, browse: true, parts: lp.length });
const t1 = Date.now();
const reads = await Promise.all(students.slice(0, 60).map((db) => getDocs(pool(db, 'load'))));
assert.ok(reads.every((s) => s.docs.flatMap((d) => d.data().items).length === 216));
console.log(`load: 216 items from 108 students in ${sent} ms; 60 laptops read the class view (${lp.length} document${lp.length > 1 ? 's' : ''} each) in ${Date.now() - t1} ms`);

await Promise.all(apps.map((a) => deleteApp(a)));
process.exit(0);
