// Checks the exit-ticket rules against the Firestore emulator, then has 108
// phones send a ticket and claim a code at once. See "Testing" in CLAUDE.md.
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, collection, getDoc, getDocs, setDoc, deleteDoc, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';
import { newCode } from '../../poll/js/exit-model.js';
setLogLevel('silent');

let n = 0; const apps = [];
function client(user) {
  const app = initializeApp({ projectId: 'socsci19-class-tools', apiKey: 'x' }, `e${++n}`); apps.push(app);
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
const M = '2027-01-05';
const cfg = (db) => doc(db, 'exit', 'config');
const keys = (db, m = M) => doc(db, 'exitKeys', m);
const tix = (db, m = M) => collection(db, 'exitTickets', m, 'answers');
const codes = (db, m = M) => collection(db, 'exitCodes', m, 'codes');
const id = (k) => `ticket${String(k).padStart(4, '0')}abcdefgh`; // 18 characters, a-z0-9
const T = { surprise: 'The thermostat', confusion: 'Tool versus agent' };

await setDoc(doc(teacher, 'exitTickets', M), { meeting: M, openedAt: serverTimestamp() });
await setDoc(keys(teacher), { nums: { k1234: serverTimestamp(), k9999: Timestamp.fromMillis(Date.now() - 5 * 60_000) } });
await setDoc(cfg(teacher), { meeting: M, state: 'open', note: 'x', v: 1 });

let k = 0;
for (const [who, db] of Object.entries(people)) {
  const me = id(++k);
  await ok(getDoc(cfg(db)));
  await ok(setDoc(doc(tix(db), me), T));
  await ok(setDoc(doc(tix(db), me), { ...T, confusion: 'Changed my mind' }));
  const bad = { 'an extra field': { ...T, table: 3 }, 'a name': { ...T, name: 'Pat' }, 'a time': { ...T, at: serverTimestamp() }, 'an empty answer': { ...T, surprise: '' }, 'one answer': { surprise: 'x' }, 'a long answer': { ...T, confusion: 'x'.repeat(1501) }, 'a number for text': { ...T, surprise: 3 } };
  for (const [l, t] of Object.entries(bad)) await deny(`${who}: ticket with ${l}`, setDoc(doc(tix(db), me), t));
  await deny(`${who}: ticket with a short id`, setDoc(doc(tix(db), 'abc'), T));
  await deny(`${who}: ticket with capitals in its id`, setDoc(doc(tix(db), 'TICKETABCDEFGHIJKL'), T));
  await deny(`${who}: ticket for another meeting`, setDoc(doc(tix(db, '2027-01-07'), me), T));
  await deny(`${who}: read a ticket`, getDoc(doc(tix(db), me)));
  await deny(`${who}: list tickets`, getDocs(tix(db)));
  await deny(`${who}: delete a ticket`, deleteDoc(doc(tix(db), me)));
  await deny(`${who}: list meetings`, getDocs(collection(db, 'exitTickets')));
  await deny(`${who}: read the numbers`, getDoc(keys(db)));
  await deny(`${who}: add a number`, setDoc(keys(db), { nums: { k5555: serverTimestamp() } }, { merge: true }));
  await deny(`${who}: change the config`, setDoc(cfg(db), { state: 'closed' }, { merge: true }));

  const code = `maple-${String(100 + k)}`;
  await ok(setDoc(doc(codes(db), code), { num: '1234' }));
  await deny(`${who}: claim a code already taken`, setDoc(doc(codes(db), code), { num: '1234' }));
  await deny(`${who}: code with an old number`, setDoc(doc(codes(db), `otter-${100 + k}`), { num: '9999' }));
  await deny(`${who}: code with a number never shown`, setDoc(doc(codes(db), `otter-${200 + k}`), { num: '5555' }));
  await deny(`${who}: code with the number as a number`, setDoc(doc(codes(db), `otter-${300 + k}`), { num: 1234 }));
  await deny(`${who}: code with an extra field`, setDoc(doc(codes(db), `otter-${400 + k}`), { num: '1234', ticket: me }));
  await deny(`${who}: code with capitals`, setDoc(doc(codes(db), `Otter-${500 + k}`), { num: '1234' }));
  await deny(`${who}: code in another meeting`, setDoc(doc(codes(db, '2027-01-07'), `otter-${600 + k}`), { num: '1234' }));
  await deny(`${who}: read a code`, getDoc(doc(codes(db), code)));
  await deny(`${who}: list codes`, getDocs(codes(db)));
}
await setDoc(cfg(teacher), { state: 'closed', v: 2 }, { merge: true });
for (const [who, db] of Object.entries(people)) {
  await deny(`${who}: ticket after closing`, setDoc(doc(tix(db), id(1)), T));
  await deny(`${who}: code after closing`, setDoc(doc(codes(db), 'lark-001'), { num: '1234' }));
}
await ok(getDocs(tix(teacher))); await ok(getDocs(codes(teacher))); await ok(getDocs(collection(teacher, 'exitTickets')));
console.log(`exit rules: ${checks} checks passed`);

// 108 phones at once: each sends a ticket, then claims a code with the number.
await setDoc(cfg(teacher), { meeting: M, state: 'open', v: 3 });
await setDoc(keys(teacher), { nums: { k4321: serverTimestamp() } });
const phones = Array.from({ length: 108 }, () => client());
const t0 = Date.now(); const claimed = new Set();
await Promise.all(phones.map(async (db, i) => {
  await setDoc(doc(tix(db), id(1000 + i)), { surprise: `s${i}`, confusion: `c${i}` });
  for (;;) { const c = newCode(); try { await setDoc(doc(codes(db), c), { num: '4321' }); claimed.add(c); return; } catch (e) { if (e.code !== 'permission-denied') throw e; } }
}));
const ms = Date.now() - t0;
const nt = (await getDocs(tix(teacher))).size; const nc = (await getDocs(codes(teacher))).size;
assert.equal(claimed.size, 108);
console.log(`load: 108 phones sent a ticket and got a code in ${ms} ms; ${nt} tickets and ${nc} codes stored (3 people above, too)`);
await Promise.all(apps.map((a) => deleteApp(a)));
process.exit(0);
