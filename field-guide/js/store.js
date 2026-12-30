// One public document says which phase the activity is in. Students only read
// it; the instructor's page signs in to change it.
import { app } from '../../shared/firebase.js';
import { getFirestore, connectFirestoreEmulator, doc, onSnapshot, setDoc } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

export async function fieldStore({ instructor = false, emulator = null } = {}) {
  const db = getFirestore(app);
  if (emulator) connectFirestoreEmulator(db, emulator.host, emulator.port, emulator.options);
  const ref = doc(db, 'fieldGuide', 'config');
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
    watchConfig: (cb, onError) => onSnapshot(ref, (s) => cb(s.exists() ? s.data() : null), onError),
    saveConfig: (patch) => setDoc(ref, patch, { merge: true }),
  };
}

/** The same, kept in the page, for the demo and the tests. */
export function memoryStore({ phase = 'write' } = {}) {
  let config = { phase }; const subs = new Set();
  return {
    demo: true,
    watchUser: (cb) => { cb({ email: 'demo' }); return () => {}; },
    signIn: async () => {}, signOut: async () => {},
    watchConfig: (cb) => { subs.add(cb); cb(config); return () => subs.delete(cb); },
    async saveConfig(patch) { config = { ...config, ...patch }; subs.forEach((f) => f(config)); },
  };
}
