// The live database. Students read the config and save their own answers;
// the projector page signs in and reads everything.
import { app } from '../../shared/firebase.js';
import { readDoc } from './rest.js';
import {
  getFirestore, connectFirestoreEmulator, doc, collection, onSnapshot, getDocs, setDoc, updateDoc,
  serverTimestamp, deleteField, query, orderBy, disableNetwork, enableNetwork,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const when = (t) => (t?.toMillis ? t.toMillis() : Date.now());

export async function firestoreStore({ instructor = false, emulator = null } = {}) {
  const db = getFirestore(app);
  if (emulator) connectFirestoreEmulator(db, emulator.host, emulator.port, emulator.options);
  const configRef = doc(db, 'poll', 'config');
  const roundRef = (rid) => doc(db, 'pollRounds', rid);
  const answersRef = (rid) => collection(db, 'pollRounds', rid, 'answers');
  const resultRef = (rid, pid) => doc(db, 'pollRounds', rid, 'results', pid);
  const exitRef = doc(db, 'exit', 'config');
  const keysRef = (m) => doc(db, 'exitKeys', m);
  const ticketsRef = (m) => collection(db, 'exitTickets', m, 'answers');
  const codesRef = (m) => collection(db, 'exitCodes', m, 'codes');
  const restBase = emulator ? `http://${emulator.host}:${emulator.port}` : 'https://firestore.googleapis.com';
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
    fetchConfig: () => readDoc(restBase, app.options.projectId, app.options.apiKey, 'poll/config'),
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
    async startRound(id, name, setId, extra = {}) {
      await setDoc(roundRef(id), { name, setId, startedAt: serverTimestamp() });
      await setDoc(configRef, { roundId: id, roundName: name, setId, page: null, state: 'closed', result: null, v: Date.now(), ...extra });
    },
    // Recall games: tables name themselves until the first results are shown.
    saveName: (rid, table, name) => setDoc(doc(db, 'pollRounds', rid, 'tables', String(table)), { name }),
    lockName: (rid, table) => setDoc(doc(db, 'pollRounds', rid, 'tables', String(table)), { name: null, locked: true }),
    watchNames: (rid, cb, onError) => onSnapshot(collection(db, 'pollRounds', rid, 'tables'), (s) => cb(Object.fromEntries(s.docs.map((d) => [d.id, d.data()]))), onError),
    async listRounds() {
      const s = await getDocs(query(collection(db, 'pollRounds'), orderBy('startedAt', 'desc')));
      return s.docs.map((d) => ({ id: d.id, ...d.data(), startedAt: when(d.data().startedAt) }));
    },
    async readRound(rid) {
      const s = await getDocs(answersRef(rid));
      return s.docs.map((d) => ({ ...d.data(), at: when(d.data().at) }));
    },

    // ---- exit tickets ----
    // Students: the ticket (no name, table or time), then an attendance code
    // claimed with the number on the screen. Nothing links the two.
    watchExit: (cb, onError) => onSnapshot(exitRef, (s) => cb(s.exists() ? s.data() : null), onError),
    fetchExit: () => readDoc(restBase, app.options.projectId, app.options.apiKey, 'exit/config'),
    saveTicket: (m, id, t) => setDoc(doc(ticketsRef(m), id), t),
    claimCode: (m, code, num) => setDoc(doc(codesRef(m), code), { num }),
    // The projector page
    async openExit(m, note) {
      await setDoc(doc(db, 'exitTickets', m), { meeting: m, openedAt: serverTimestamp() }, { merge: true });
      await setDoc(keysRef(m), { nums: {} }, { merge: true });
      await setDoc(exitRef, { meeting: m, state: 'open', note: note || '', v: Date.now() });
    },
    closeExit: () => setDoc(exitRef, { state: 'closed', v: Date.now() }, { merge: true }),
    /** Puts a new number on the list the database accepts, and takes old ones off. */
    showNumber: (m, n, drop = []) => updateDoc(keysRef(m), { [`nums.k${n}`]: serverTimestamp(), ...Object.fromEntries(drop.map((d) => [`nums.k${d}`, deleteField()])) }),
    watchExitCounts(m, cb, onError) {
      const n = { tickets: 0, codes: 0 };
      const a = onSnapshot(ticketsRef(m), (s) => { n.tickets = s.size; cb({ ...n }); }, onError);
      const b = onSnapshot(codesRef(m), (s) => { n.codes = s.size; cb({ ...n }); }, onError);
      return () => { a(); b(); };
    },
    async listExitMeetings() {
      const s = await getDocs(query(collection(db, 'exitTickets'), orderBy('openedAt', 'desc')));
      return s.docs.map((d) => d.id);
    },
    async readTickets(m) { return (await getDocs(ticketsRef(m))).docs.map((d) => d.data()); },
    async readCodes(m) { return (await getDocs(codesRef(m))).docs.map((d) => d.id); },
  };
}
