// The field guide's one document: anyone reads the phase, only the instructor changes it.
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, setLogLevel } from 'firebase/firestore';
setLogLevel('silent');
let n = 0; const apps = [];
function client(user) {
  const app = initializeApp({ projectId: 'socsci19-class-tools', apiKey: 'x' }, `g${++n}`); apps.push(app);
  const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8085, user ? { mockUserToken: user } : undefined); return db;
}
const teacher = client({ sub: 't', email: 'teacher@example.com', email_verified: true });
const others = [client(), client({ sub: 'o', email: 'other@example.com', email_verified: true }), client({ sub: 'u', email: 'teacher@example.com', email_verified: false })];
await setDoc(doc(teacher, 'fieldGuide', 'config'), { phase: 'test' });
for (const db of others) {
  assert.equal((await getDoc(doc(db, 'fieldGuide', 'config'))).data().phase, 'test');
  await assert.rejects(setDoc(doc(db, 'fieldGuide', 'config'), { phase: 'key' }), (e) => e.code === 'permission-denied');
  await assert.rejects(setDoc(doc(db, 'fieldGuide', 'other'), { a: 1 }), (e) => e.code === 'permission-denied');
}
console.log('field-guide rules: 9 checks passed');
await Promise.all(apps.map((a) => deleteApp(a))); process.exit(0);
