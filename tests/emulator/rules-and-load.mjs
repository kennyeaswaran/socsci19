// Checks firestore.rules and a full class's worth of traffic against the
// Firestore emulator. See "Testing" in CLAUDE.md for how to start it.
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, serverTimestamp, onSnapshot, Timestamp, setLogLevel, deleteField } from 'firebase/firestore';
import { defaultConfig } from '../../chatbots/js/defaults.js';
import { forFirestore } from '../../chatbots/js/patch.js';
import { simAnswers } from '../../chatbots/js/sim.js';
setLogLevel('silent');

let n = 0; const apps = [];
function client(user) {
  const app = initializeApp({ projectId: 'socsci19-class-tools', apiKey: 'x' }, `c${++n}`); apps.push(app);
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
const no = async (label, p) => { try { await p; } catch (e) { assert.equal(e.code, 'permission-denied', `${label}: ${e.code}`); return; } assert.fail(`${label} was allowed`); };
const cfg = (db) => doc(db, 'chatbots', 'config');
const ans = (db, r = 'r1') => collection(db, 'chatbotRounds', r, 'answers');
const good = (x = {}) => ({ bot: 'claude', prompt: 'names', value: 'Mira\nTheo', table: 3, device: 'abc', at: serverTimestamp(), ...x });

await setDoc(doc(teacher, 'chatbotRounds', 'r1'), { name: 'Test', startedAt: serverTimestamp() });
await setDoc(cfg(teacher), { ...defaultConfig('r1', 'Test'), open: true });
let checks = 0; const ok = async (p) => { await p; checks++; }; const deny = async (l, p) => { await no(l, p); checks++; };
for (const [who, db] of Object.entries(people)) {
  await ok(getDoc(cfg(db)));
  await ok(setDoc(doc(ans(db), `s${n}${who.length}`), good()));
  await ok(setDoc(doc(ans(db), `t${n}${who.length}`), good({ table: null })));
  await deny(`${who}: list answers`, getDocs(ans(db)));
  await deny(`${who}: read an answer`, getDoc(doc(ans(db), `s${n}${who.length}`)));
  await deny(`${who}: change an answer`, updateDoc(doc(ans(db), `s${n}${who.length}`), { value: 'x' }));
  await deny(`${who}: change the config`, setDoc(cfg(db), { open: false }, { merge: true }));
  await deny(`${who}: list rounds`, getDocs(collection(db, 'chatbotRounds')));
  await deny(`${who}: start a round`, setDoc(doc(db, 'chatbotRounds', 'r9'), { name: 'x' }));
  await deny(`${who}: read groups`, getDocs(collection(db, 'chatbotRounds', 'r1', 'groups')));
  await deny(`${who}: write groups`, setDoc(doc(db, 'chatbotRounds', 'r1', 'groups', 'history'), { groups: {} }));
  await deny(`${who}: write elsewhere`, setDoc(doc(db, 'anything', 'x'), { a: 1 }));
  const bad = { 'extra field': { name: 'x' }, 'huge value': { value: 'x'.repeat(6001) }, 'empty value': { value: '' }, 'value not text': { value: ['x'] }, 'table 99': { table: 99 }, 'table as text': { table: '3' }, 'faked time': { at: Timestamp.fromMillis(0) }, 'long device': { device: 'x'.repeat(25) }, 'long bot': { bot: 'x'.repeat(41) } };
  for (const [l, x] of Object.entries(bad)) await deny(`${who}: ${l}`, setDoc(doc(ans(db)), good(x)));
  await deny(`${who}: another round`, setDoc(doc(ans(db, 'r2')), good()));
  await ok(deleteDoc(doc(ans(db), `s${n}${who.length}`)));
}
await updateDoc(cfg(teacher), { open: false });
for (const [who, db] of Object.entries(people)) { await deny(`${who}: send when closed`, setDoc(doc(ans(db)), good())); await deny(`${who}: delete when closed`, deleteDoc(doc(ans(db), `t${n}${who.length}`))); }
console.log(`rules: ${checks} checks passed`);

// A batch with no new groups must not erase the ones already there.
const g = doc(teacher, 'chatbotRounds', 'r1', 'groups', 'history');
await setDoc(g, forFirestore({ groups: { g1: { label: 'ENIAC' }, g2: { label: 'ELIZA', into: 'g1' } }, assign: { a: ['g1'] } }, deleteField), { merge: true });
await setDoc(g, forFirestore({ groups: {}, assign: { b: ['s3'] } }, deleteField), { merge: true });
await setDoc(g, forFirestore({ groups: { g2: { into: undefined } } }, deleteField), { merge: true });
assert.deepEqual((await getDoc(g)).data(), { groups: { g1: { label: 'ENIAC' }, g2: { label: 'ELIZA' } }, assign: { a: ['g1'], b: ['s3'] } });
console.log('groups: earlier groups survive later batches');

// 108 students, each with the page open, sending 5 replies over about 20 seconds.
await setDoc(doc(teacher, 'chatbotRounds', 'load'), { name: 'Load', startedAt: serverTimestamp() });
await updateDoc(cfg(teacher), { roundId: 'load', open: true });
let seen = 0; const stop = onSnapshot(ans(teacher, 'load'), (s) => { seen = s.size; });
const { answers } = simAnswers(defaultConfig(), 560, 11); const jobs = answers.slice(0, 540);
const times = []; const t0 = Date.now();
await Promise.all(Array.from({ length: 108 }, async (_, i) => {
  const db = client(); await new Promise((r) => { onSnapshot(cfg(db), () => r()); });
  for (let k = 0; k < 5; k++) {
    await new Promise((r) => setTimeout(r, Math.random() * 7000));
    const { ids, ...a } = jobs[i * 5 + k]; const t = Date.now();
    await setDoc(doc(ans(db, 'load')), { ...a, at: serverTimestamp() }); times.push(Date.now() - t);
  }
}));
const took = (Date.now() - t0) / 1000;
await new Promise((r) => setTimeout(r, 1500));
times.sort((a, b) => a - b);
console.log(`load: ${times.length} replies from 108 students in ${took.toFixed(0)} s; projector received ${seen}; typical send ${times[times.length >> 1]} ms, slowest ${times.at(-1)} ms`);
assert.equal(seen, 540); stop();
await Promise.all(apps.map((a) => deleteApp(a)));
process.exit(0);
