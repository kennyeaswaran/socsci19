// A stand-in for the database, for the demo and the tests. Same functions as
// store-firestore.js; nothing leaves the page.
export function memoryStore({ setId = 'ai-use-survey' } = {}) {
  let config = { roundId: 'demo', roundName: 'Demo', setId, page: null, state: 'closed' };
  const rounds = new Map([['demo', { name: 'Demo', setId, answers: new Map(), results: {} }]]);
  const round = (id) => rounds.get(id);
  const subs = { config: new Set(), answers: new Set(), results: new Set() };
  const tell = (k) => subs[k].forEach((f) => f());
  const sub = (k, f) => { subs[k].add(f); f(); return () => subs[k].delete(f); };
  const denied = () => Object.assign(new Error('closed'), { code: 'permission-denied' });
  return {
    demo: true,
    watchUser: (cb) => { cb({ email: 'demo' }); return () => {}; },
    signIn: async () => {}, signOut: async () => {},
    watchConfig: (cb) => sub('config', () => cb(config)),
    fetchConfig: async () => config,
    wake: async () => {},
    async saveConfig(patch) { config = { ...config, ...patch }; tell('config'); },
    async saveAnswers(device, page, answers, table) {
      if (config.state !== 'open' || config.page !== page) throw denied();
      round(config.roundId).answers.set(`${device}_${page}`, { page, answers, table: table || null, device, at: Date.now() });
      tell('answers');
    },
    watchResult: (rid, pid, cb) => sub('results', () => cb(round(rid)?.results[pid] || null)),
    watchAnswers: (rid, cb) => sub('answers', () => cb([...(round(rid)?.answers.values() || [])])),
    async writeResult(rid, pid, result) { round(rid).results[pid] = result; tell('results'); },
    async startRound(id, name, sid) { rounds.set(id, { name, setId: sid, answers: new Map(), results: {} }); config = { roundId: id, roundName: name, setId: sid, page: null, state: 'closed', result: null, v: Date.now() }; tell('config'); tell('answers'); },
    async listRounds() { return [...rounds].map(([id, r]) => ({ id, name: r.name, setId: r.setId })); },
    async readRound(id) { return [...(round(id)?.answers.values() || [])]; },
  };
}
