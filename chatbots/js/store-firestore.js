// The live database. Students only ever read the config and add answers; the
// instructor pages sign in with Google and read everything.
import { app } from '../../shared/firebase.js';
import {
  getFirestore, connectFirestoreEmulator, doc, collection, onSnapshot, getDocs, setDoc,
  updateDoc, deleteDoc, writeBatch, serverTimestamp, query, orderBy, deleteField,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import { defaultConfig } from './defaults.js';

const when = (t) => (t?.toMillis ? t.toMillis() : Date.now());
const toAnswer = (d) => ({ ...d.data(), id: d.id, at: when(d.data().at) });

// undefined in a patch means "remove this field"
const withDeletes = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k,
  v === undefined ? deleteField()
    : v && typeof v === 'object' && !Array.isArray(v) ? withDeletes(v) : v]));

export async function firestoreStore({ instructor = false, emulator = null } = {}) {
  const db = getFirestore(app);
  if (emulator) connectFirestoreEmulator(db, emulator.host, emulator.port, emulator.options);
  const configRef = doc(db, 'chatbots', 'config');
  const roundRef = (rid) => doc(db, 'chatbotRounds', rid);
  const answersRef = (rid) => collection(db, 'chatbotRounds', rid, 'answers');
  const groupsRef = (rid) => collection(db, 'chatbotRounds', rid, 'groups');
  let config = null;

  // Sign-in code is only loaded on the instructor pages.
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
    async saveConfig(patch) { await setDoc(configRef, patch, { mergeFields: Object.keys(patch) }); },

    async submit(a) {
      const ref = doc(answersRef(config.roundId));
      await setDoc(ref, { ...a, at: serverTimestamp() });
      return ref.id;
    },
    undo: (id) => deleteDoc(doc(answersRef(config.roundId), id)),

    watchAnswers: (rid, cb, onError) => onSnapshot(query(answersRef(rid), orderBy('at')), (s) => cb(s.docs.map(toAnswer)), onError),
    async deleteAnswers(rid, ids) {
      for (let i = 0; i < ids.length; i += 400) {
        const b = writeBatch(db);
        ids.slice(i, i + 400).forEach((id) => b.delete(doc(answersRef(rid), id)));
        await b.commit();
      }
    },
    watchGroups: (rid, cb, onError) => onSnapshot(groupsRef(rid), (s) => cb(Object.fromEntries(s.docs.map((d) => [d.id, d.data()]))), onError),
    patchGroups: (rid, pid, patch) => setDoc(doc(groupsRef(rid), pid), withDeletes(patch), { merge: true }),

    async startRound(id, name) {
      await setDoc(roundRef(id), { name, startedAt: serverTimestamp() });
      if (!config) await setDoc(configRef, defaultConfig(id, name));
      else await updateDoc(configRef, { roundId: id, roundName: name, open: false, reveal: {} });
    },
    async listRounds() {
      const s = await getDocs(query(collection(db, 'chatbotRounds'), orderBy('startedAt', 'desc')));
      return s.docs.map((d) => ({ id: d.id, name: d.data().name }));
    },
    async readRound(rid) {
      const [a, g] = await Promise.all([getDocs(query(answersRef(rid), orderBy('at'))), getDocs(groupsRef(rid))]);
      return { answers: a.docs.map(toAnswer), groups: Object.fromEntries(g.docs.map((d) => [d.id, d.data()])) };
    },
  };
}
