// Checks the recall-game rules (table names) against the Firestore emulator.
// See "Testing" in CLAUDE.md.
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, collection, setDoc, deleteDoc, serverTimestamp, setLogLevel } from 'firebase/firestore';
setLogLevel('silent');
let n = 0; const apps = [];
function client(user) {
  const app = initializeApp({ projectId: 'socsci19-class-tools', apiKey: 'x' }, `r${++n}`); apps.push(app);
  const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8085, user ? { mockUserToken: user } : undefined); return db;
}
const teacher = client({ sub: 't', email: 'teacher@example.com', email_verified: true });
const student = client(); const other = client({ sub: 'o', email: 'other@example.com', email_verified: true });
let checks = 0;
const ok = async (p) => { await p; checks++; };
const deny = async (label, p) => { try { await p; } catch (e) { assert.equal(e.code, 'permission-denied', `${label}: ${e.code}`); checks++; return; } assert.fail(`${label} was allowed`); };
const cfg = doc(teacher, 'poll', 'config');
const name = (db, t, r = 'g1') => doc(db, 'pollRounds', r, 'tables', String(t));
await setDoc(doc(teacher, 'pollRounds', 'g1'), { name: 'Game', setId: '1b-false-statement', startedAt: serverTimestamp() });
await setDoc(cfg, { roundId: 'g1', setId: '1b-false-statement', page: null, state: 'closed', naming: true, v: 1 });
for (const [who, db] of Object.entries({ 'a student': student, 'another account': other })) {
  await ok(setDoc(name(db, 7), { name: 'Loaded Dice' }));
  await ok(setDoc(name(db, 7), { name: 'Shakey' }));
  await ok(setDoc(name(db, 18), { name: 'x'.repeat(24) }));
  await deny(`${who}: name too long`, setDoc(name(db, 8), { name: 'x'.repeat(25) }));
  await deny(`${who}: empty name`, setDoc(name(db, 8), { name: '' }));
  await deny(`${who}: name as a number`, setDoc(name(db, 8), { name: 8 }));
  await deny(`${who}: extra field`, setDoc(name(db, 8), { name: 'A', by: 'me' }));
  await deny(`${who}: table 41`, setDoc(name(db, 41), { name: 'A' }));
  await deny(`${who}: table 0`, setDoc(name(db, 0), { name: 'A' }));
  await deny(`${who}: table "x"`, setDoc(name(db, 'x'), { name: 'A' }));
  await deny(`${who}: another round`, setDoc(name(db, 8, 'g2'), { name: 'A' }));
  await deny(`${who}: lock a name`, setDoc(name(db, 9), { name: null, locked: true }));
  await deny(`${who}: read a name`, getDoc(name(db, 7)));
  await deny(`${who}: list names`, getDocs(collection(db, 'pollRounds', 'g1', 'tables')));
  await deny(`${who}: delete a name`, deleteDoc(name(db, 7)));
}
await ok(setDoc(name(teacher, 7), { name: null, locked: true }));
await deny('a student: rename a removed name', setDoc(name(student, 7), { name: 'Back again' }));
await ok(getDocs(collection(teacher, 'pollRounds', 'g1', 'tables')));
await setDoc(cfg, { naming: false, v: 2 }, { merge: true });
await deny('a student: name after naming closes', setDoc(name(student, 8), { name: 'Late' }));
console.log(`recall rules: ${checks} checks passed`);
await Promise.all(apps.map((a) => deleteApp(a))); process.exit(0);
