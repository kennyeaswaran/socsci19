// The live database. Students read the config and save their own answers;
// the projector page signs in and reads everything.
import { app } from '../../shared/firebase.js';
import { readDoc } from './rest.js';
import {
  getFirestore, connectFirestoreEmulator, doc, collection, onSnapshot, getDocs, setDoc,
  serverTimestamp, query, orderBy, disableNetwork, enableNetwork,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const when = (t) => (t?.toMillis ? t.toMillis() : Date.now());

export async function firestoreStore({ instructor = false, emulator = null } = {}) {
  const db = getFirestore(app);
  if (emulator) connectFirestoreEmulator(db, emulator.host, emulator.port, emulator.options);
  const configRef = doc(db, 'poll', 'config');
  const roundRef = (rid) => doc(db, 'pollRounds', rid);
  const answersRef = (rid) => collection(db, 'pollRounds', rid, 'answers');
  const resultRef = (rid, pid) => doc(db, 'pollRounds', rid, 'results', pid);
  let config = null;
  let auth = null; let A = null;
  if (instructor && !emulator) {
    A = await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js');
    auth = A.getAuth(app);
  }
  return {
    demo: false,
    watchUser: (cb) => (auth ? A.onAuthStateChanged(auth, cb) : (cb(emulator ? { email: 'emulator' } : null), () => {})),
    signIn: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()),
    signOut: () => A.signOut(auth),

    watchConfig: (cb, onError) => onSnapshot(configRef, (s) => { config = s.exists() ? s.data() : null; cb(config); }, onError),
    /** Reads the config over the plain web address, without waiting for the live connection. */
    fetchConfig: () => readDoc(emulator ? `http://${emulator.host}:${emulator.port}` : 'https://firestore.googleapis.com', app.options.projectId, app.options.apiKey, 'poll/config'),
    /** Restarts the live connection now, instead of after its own wait. */
    async wake() { try { await disableNetwork(db); await enableNetwork(db); } catch { /* it will retry by itself */ } },
    async saveConfig(patch) { await setDoc(configRef, patch, { mergeFields: Object.keys(patch) }); },

    // Students: one document per phone and page, replaced as answers change.
    async saveAnswers(device, page, answers, table) {
      await setDoc(doc(answersRef(config.roundId), `${device}_${page}`), { page, answers, table: table || null, device, at: serverTimestamp() });
    },
    watchResult: (rid, pid, cb, onError) => onSnapshot(resultRef(rid, pid), (s) => cb(s.exists() ? s.data() : null), onError),

    // The projector page
    watchAnswers: (rid, cb, onError) => onSnapshot(answersRef(rid), (s) => cb(s.docs.map((d) => ({ ...d.data(), at: when(d.data().at) }))), onError),
    writeResult: (rid, pid, result) => setDoc(resultRef(rid, pid), result),
    async startRound(id, name, setId) {
      await setDoc(roundRef(id), { name, setId, startedAt: serverTimestamp() });
      await setDoc(configRef, { roundId: id, roundName: name, setId, page: null, state: 'closed', result: null, v: Date.now() });
    },
    async listRounds() {
      const s = await getDocs(query(collection(db, 'pollRounds'), orderBy('startedAt', 'desc')));
      return s.docs.map((d) => ({ id: d.id, ...d.data(), startedAt: when(d.data().startedAt) }));
    },
    async readRound(rid) {
      const s = await getDocs(answersRef(rid));
      return s.docs.map((d) => ({ ...d.data(), at: when(d.data().at) }));
    },
  };
}
