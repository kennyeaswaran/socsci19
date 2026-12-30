// A stand-in for the database, used by demo.html and the tests. Same functions
// as store-firestore.js; nothing leaves the page.
import { sampleItems } from './sample.js';

export function memoryStore({ signedIn = true, items = sampleItems(), open = true, browse = false } = {}) {
  let config = { termId: 'demo', termName: 'Demo term', open, browse, parts: 0 };
  const terms = new Map([['demo', { name: 'Demo term', items: items.map((x) => ({ ...x })), pool: [] }]]);
  const term = (id) => { if (!terms.has(id)) terms.set(id, { name: id, items: [], pool: [] }); return terms.get(id); };
  const subs = { config: new Set(), items: new Set(), pool: new Set(), user: new Set() };
  const tell = (k) => subs[k].forEach((f) => f());
  const sub = (k, f) => { subs[k].add(f); f(); return () => subs[k].delete(f); };
  const denied = () => Object.assign(new Error('closed'), { code: 'permission-denied' });
  let n = 0;

  return {
    demo: true,
    watchUser: (cb) => sub('user', () => cb(signedIn ? { email: 'demo' } : null)),
    signIn: async () => {}, signOut: async () => {},
    watchConfig: (cb) => sub('config', () => cb(config)),
    async saveConfig(patch) { config = { ...config, ...patch }; tell('config'); tell('pool'); },

    async submit(item) {
      if (!config.open) throw denied();
      const id = `m${++n}${Math.random().toString(36).slice(2, 8)}`;
      term(config.termId).items.push({ ...item, id, at: Date.now() });
      tell('items');
      return id;
    },
    async remove(id) {
      if (!config.open) throw denied();
      const t = term(config.termId); t.items = t.items.filter((x) => x.id !== id); tell('items');
    },

    watchPool: (tid, cb, onError) => sub('pool', () => (config.browse && config.termId === tid ? cb(term(tid).pool.map((items, part) => ({ part, items }))) : onError?.(denied()))),

    watchItems: (tid, cb) => sub('items', () => cb(term(tid).items.map((x) => ({ ...x })))),
    async updateItems(tid, patches) {
      const t = term(tid);
      t.items = t.items.map((x) => (patches[x.id] ? { ...x, ...patches[x.id] } : x));
      tell('items');
    },
    async writePool(tid, parts) { term(tid).pool = parts; tell('pool'); },
    async startTerm(id, name) { term(id).name = name; config = { termId: id, termName: name, open: false, browse: false, parts: 0 }; tell('config'); tell('items'); tell('pool'); },
    async listTerms() { return [...terms].map(([id, t]) => ({ id, name: t.name })); },
    async readTerm(id) { return term(id).items.map((x) => ({ ...x })); },
    async renameTerm(id, name) { term(id).name = name; if (config.termId === id) { config = { ...config, termName: name }; tell('config'); } },
    async deleteTerm(id) { if (config.termId === id) throw new Error('The current term can’t be deleted.'); terms.delete(id); },
  };
}
