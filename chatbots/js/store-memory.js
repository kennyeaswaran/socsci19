// A stand-in for the database, used by demo.html and the tests. Same functions
// as store-firestore.js; nothing leaves the page.
import { defaultConfig } from './defaults.js';

const merge = (a, b) => {
  const out = { ...(a || {}) };
  for (const [k, v] of Object.entries(b)) {
    if (v === undefined) delete out[k];
    else if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = merge(out[k], v);
    else out[k] = v;
  }
  return out;
};

export function memoryStore({ signedIn = true } = {}) {
  let config = { ...defaultConfig('demo', 'Demo round'), open: true };
  const rounds = new Map();
  const round = (id) => {
    if (!rounds.has(id)) rounds.set(id, { name: id, answers: [], groups: {} });
    return rounds.get(id);
  };
  round('demo').name = 'Demo round';
  const subs = { config: new Set(), answers: new Set(), groups: new Set(), user: new Set() };
  const user = signedIn ? { email: 'demo' } : null;
  const tell = (k) => subs[k].forEach((f) => f());
  const sub = (k, f) => { subs[k].add(f); f(); return () => subs[k].delete(f); };
  let n = 0;

  return {
    demo: true,
    watchUser: (cb) => sub('user', () => cb(user)),
    signIn: async () => {}, signOut: async () => {},
    watchConfig: (cb) => sub('config', () => cb(config)),
    async saveConfig(patch) { config = { ...config, ...patch }; tell('config'); },
    async submit(a) {
      if (!config.open) throw Object.assign(new Error('closed'), { code: 'permission-denied' });
      const id = `a${++n}`;
      const r = round(config.roundId);
      r.answers = [...r.answers, { ...a, id, at: Date.now() }];
      tell('answers');
      return id;
    },
    async undo(id) { await this.deleteAnswers(config.roundId, [id]); },
    watchAnswers: (rid, cb) => sub('answers', () => cb(round(rid).answers)),
    async deleteAnswers(rid, ids) {
      const gone = new Set(ids);
      round(rid).answers = round(rid).answers.filter((a) => !gone.has(a.id));
      tell('answers');
    },
    watchGroups: (rid, cb) => sub('groups', () => cb(round(rid).groups)),
    async patchGroups(rid, pid, patch) {
      const r = round(rid);
      r.groups = { ...r.groups, [pid]: merge(r.groups[pid], patch) };
      tell('groups');
    },
    async startRound(id, name) { round(id).name = name; await this.saveConfig({ roundId: id, roundName: name, open: false, reveal: {} }); tell('answers'); tell('groups'); },
    async listRounds() { return [...rounds].map(([id, r]) => ({ id, name: r.name })); },
    async readRound(id) { return { answers: round(id).answers, groups: round(id).groups }; },
  };
}
