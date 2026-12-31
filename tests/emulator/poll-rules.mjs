// Checks the class-poll rules against the Firestore emulator, then has 108
// phones answer a page at once (changing some answers) while the projector
// watches. See "Testing" in CLAUDE.md for how to start the emulator.
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp, onSnapshot, setLogLevel } from 'firebase/firestore';
import { SETS } from '../../poll/js/sets.js';
import { tally } from '../../poll/js/model.js';
import { simAnswers } from '../../poll/js/sim.js';
setLogLevel('silent');

let n = 0; const apps = [];
function client(user) {
  const app = initializeApp({ projectId: 'socsci19-class-tools', apiKey: 'x' }, `p${++n}`); apps.push(app);
  const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8085, user ? { mockUserToken: user } : undefined); return db;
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
const survey = SETS[0]; const page = survey.pages[0];
const cfg = (db) => doc(db, 'poll', 'config');
const ans = (db, r = 'r1') => collection(db, 'pollRounds', r, 'answers');
const res = (db, p = page.id, r = 'r1') => doc(db, 'pollRounds', r, 'results', p);
const good = (device, x = {}) => ({ page: page.id, answers: { 'face-unlock': 'day' }, table: 3, device, at: serverTimestamp(), ...x });

await setDoc(doc(teacher, 'pollRounds', 'r1'), { name: 'Test', setId: survey.id, startedAt: serverTimestamp() });
await setDoc(cfg(teacher), { roundId: 'r1', roundName: 'Test', setId: survey.id, page: page.id, state: 'open' });

let k = 0;
for (const [who, db] of Object.entries(people)) {
  const dev = `devicecode${++k}abc`;
  await ok(getDoc(cfg(db)));
  await ok(setDoc(doc(ans(db), `${dev}_${page.id}`), good(dev)));
  await ok(setDoc(doc(ans(db), `${dev}_${page.id}`), good(dev, { answers: { 'face-unlock': 'week', 'gov-id': 'few' }, table: null })));
  await deny(`${who}: someone else's id`, setDoc(doc(ans(db), `otherdevice99_${page.id}`), good(dev)));
  await deny(`${who}: id for another page`, setDoc(doc(ans(db), `${dev}_recommend`), good(dev)));
  await deny(`${who}: a page that isn't open`, setDoc(doc(ans(db), `${dev}_recommend`), good(dev, { page: 'recommend' })));
  await deny(`${who}: another round`, setDoc(doc(ans(db, 'r2'), `${dev}_${page.id}`), good(dev)));
  const bad = { 'extra field': { name: 'x' }, 'short device code': { device: 'abc' }, 'answers not a map': { answers: 'day' }, 'too many answers': { answers: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`i${i}`, 'x'])) }, 'table 99': { table: 99 }, 'table as text': { table: '3' }, 'faked time': { at: Timestamp.fromMillis(0) } };
  for (const [l, x] of Object.entries(bad)) { const d = good(x.device || dev, x); await deny(`${who}: ${l}`, setDoc(doc(ans(db), `${d.device}_${page.id}`), d)); }
  await deny(`${who}: read an answer`, getDoc(doc(ans(db), `${dev}_${page.id}`)));
  await deny(`${who}: list answers`, getDocs(ans(db)));
  await deny(`${who}: delete an answer`, deleteDoc(doc(ans(db), `${dev}_${page.id}`)));
  await deny(`${who}: change the config`, setDoc(cfg(db), { state: 'shown' }, { merge: true }));
  await deny(`${who}: write results`, setDoc(res(db), { n: 1 }));
  await deny(`${who}: list rounds`, getDocs(collection(db, 'pollRounds')));
  await deny(`${who}: write elsewhere in the round`, setDoc(doc(db, 'pollRounds', 'r1', 'other', 'x'), { a: 1 }));
}
await updateDoc(cfg(teacher), { state: 'closed' });
for (const [who, db] of Object.entries(people)) await deny(`${who}: answer after voting closes`, setDoc(doc(ans(db), `devicecode1abc_${page.id}`), good('devicecode1abc')));
await setDoc(res(teacher), { n: 3, complete: 0, items: {} });
await updateDoc(cfg(teacher), { state: 'shown' });
for (const [, db] of Object.entries(people)) await ok(getDoc(res(db)));
console.log(`poll rules: ${checks} checks passed`);

// 108 phones on a 6-item page; a third change an answer a few seconds later.
await setDoc(doc(teacher, 'pollRounds', 'load'), { name: 'Load', setId: survey.id, startedAt: serverTimestamp() });
const p2 = survey.pages[1];
await setDoc(cfg(teacher), { roundId: 'load', roundName: 'Load', setId: survey.id, page: p2.id, state: 'open' });
let seen = []; const off = onSnapshot(ans(teacher, 'load'), (s) => { seen = s.docs.map((d) => d.data()); });
const sims = simAnswers(survey, p2, 108, 11).map((a, i) => ({ ...a, device: `loadphone${String(i).padStart(4, '0')}x` }));
const phones = sims.map(() => client());
const t0 = Date.now(); const times = [];
await Promise.all(sims.map(async (a, i) => {
  const s = Date.now();
  await setDoc(doc(ans(phones[i], 'load'), `${a.device}_${p2.id}`), { page: p2.id, answers: a.answers, table: a.table, device: a.device, at: serverTimestamp() });
  times.push(Date.now() - s);
  if (i % 3 === 0) await setDoc(doc(ans(phones[i], 'load'), `${a.device}_${p2.id}`), { page: p2.id, answers: { ...a.answers, google: 'day' }, table: a.table, device: a.device, at: serverTimestamp() });
}));
for (let w = 0; w < 50 && seen.length < 108; w++) await new Promise((r) => setTimeout(r, 100));
const t = tally(survey, p2, seen);
assert.equal(seen.length, 108); assert.equal(t.n, 108);
assert.ok(t.items.google[6] >= 36, 'changed answers count once, as the new answer');
times.sort((a, b) => a - b);
console.log(`load: 108 phones answered a 6-item page in ${Date.now() - t0} ms (typical save ${times[54]} ms, slowest ${times[107]} ms); projector counted ${t.n}`);
off();
await Promise.all(apps.map((a) => deleteApp(a)));
process.exit(0);
