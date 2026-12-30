// The live database. Students read the config and add items; the class view
// reads the published list; the instructor signs in and reads everything.
import { app } from '../../shared/firebase.js';
import {
  getFirestore, connectFirestoreEmulator, doc, collection, onSnapshot, getDocs, setDoc,
  deleteDoc, writeBatch, serverTimestamp, query, orderBy,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const when = (t) => (t?.toMillis ? t.toMillis() : Date.now());
const toItem = (d) => ({ ...d.data(), id: d.id, at: when(d.data().at) });

export async function firestoreStore({ instructor = false, emulator = null } = {}) {
  const db = getFirestore(app);
  if (emulator) connectFirestoreEmulator(db, emulator.host, emulator.port, emulator.options);
  const configRef = doc(db, 'failures', 'config');
  const termRef = (tid) => doc(db, 'failureTerms', tid);
  const itemsRef = (tid) => collection(db, 'failureTerms', tid, 'items');
  const poolRef = (tid) => collection(db, 'failureTerms', tid, 'pool');
  let config = null;

  let auth = null; let A = null;
  if (instructor && !emulator) {
    A = await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js');
    auth = A.getAuth(app);
  }

  const batched = async (ops) => {
    for (let i = 0; i < ops.length; i += 400) {
      const b = writeBatch(db);
      ops.slice(i, i + 400).forEach((f) => f(b));
      await b.commit();
    }
  };

  return {
    demo: false,
    watchUser: (cb) => (auth ? A.onAuthStateChanged(auth, cb) : (cb(emulator ? { email: 'emulator' } : null), () => {})),
    signIn: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()),
    signOut: () => A.signOut(auth),

    watchConfig: (cb, onError) => onSnapshot(configRef, (s) => { config = s.exists() ? s.data() : null; cb(config); }, onError),
    async saveConfig(patch) { await setDoc(configRef, patch, { mergeFields: Object.keys(patch) }); },

    // Students
    async submit(item) {
      const ref = doc(itemsRef(config.termId));
      await setDoc(ref, { ...item, at: serverTimestamp() });
      return ref.id;
    },
    remove: (id) => deleteDoc(doc(itemsRef(config.termId), id)),

    // The class view
    watchPool: (tid, cb, onError) => onSnapshot(poolRef(tid), (s) => cb(s.docs.map((d) => d.data())), onError),

    // The instructor
    watchItems: (tid, cb, onError) => onSnapshot(query(itemsRef(tid), orderBy('at')), (s) => cb(s.docs.map(toItem)), onError),
    async updateItems(tid, patches) {
      await batched(Object.entries(patches).map(([id, p]) => (b) => b.update(doc(itemsRef(tid), id), p)));
    },
    /** Replaces the published list with `parts`; `before` is how many parts it had. */
    async writePool(tid, parts, before = 0) {
      await batched([
        ...parts.map((items, i) => (b) => b.set(doc(poolRef(tid), `p${i}`), { part: i, items })),
        ...Array.from({ length: Math.max(0, before - parts.length) }, (_, j) => (b) => b.delete(doc(poolRef(tid), `p${parts.length + j}`))),
      ]);
    },
    async startTerm(id, name) {
      await setDoc(termRef(id), { name, startedAt: serverTimestamp() });
      await setDoc(configRef, { termId: id, termName: name, open: false, browse: false, parts: 0 });
    },
    async listTerms() {
      const s = await getDocs(query(collection(db, 'failureTerms'), orderBy('startedAt', 'desc')));
      return s.docs.map((d) => ({ id: d.id, name: d.data().name }));
    },
    async readTerm(tid) {
      const s = await getDocs(query(itemsRef(tid), orderBy('at')));
      return s.docs.map(toItem);
    },
    async renameTerm(tid, name) {
      await setDoc(termRef(tid), { name }, { merge: true });
      if (config?.termId === tid) await setDoc(configRef, { termName: name }, { mergeFields: ['termName'] });
    },
    /** Deletes a term that isn't the current one: its items, its class view, and the term itself. */
    async deleteTerm(tid) {
      if (config?.termId === tid) throw new Error('The current term can’t be deleted.');
      const [items, pool] = await Promise.all([getDocs(itemsRef(tid)), getDocs(poolRef(tid))]);
      await batched([...items.docs, ...pool.docs].map((d) => (b) => b.delete(d.ref)));
      await deleteDoc(termRef(tid));
    },
  };
}
