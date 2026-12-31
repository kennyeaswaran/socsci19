// A stand-in for the database, for the demo and the tests. Same functions as
// store-firestore.js; nothing leaves the page.
import { cleanTicket, CODE_RE, NUMBER_GOOD_FOR } from './exit-model.js';
export function memoryStore({ setId = 'ai-use-survey' } = {}) {
  let config = { roundId: 'demo', roundName: 'Demo', setId, page: null, state: 'closed' };
  const rounds = new Map([['demo', { name: 'Demo', setId, answers: new Map(), results: {}, tables: {} }]]);
  const round = (id) => rounds.get(id);
  const subs = { config: new Set(), answers: new Set(), results: new Set(), exit: new Set(), tickets: new Set(), names: new Set() };
  // Exit tickets, with the database rules' checks.
  let exit = null; const ex = new Map(); // meeting -> { tickets, codes, keys }
  const exm = (m) => { if (!ex.has(m)) ex.set(m, { tickets: new Map(), codes: new Set(), keys: new Map() }); return ex.get(m); };
  const exitOpen = (m) => exit && exit.meeting === m && exit.state === 'open';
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
    async startRound(id, name, sid, extra = {}) { rounds.set(id, { name, setId: sid, answers: new Map(), results: {}, tables: {} }); config = { roundId: id, roundName: name, setId: sid, page: null, state: 'closed', result: null, v: Date.now(), ...extra }; tell('config'); tell('answers'); tell('names'); },
    async saveName(rid, t, name) {
      const r = round(rid); const n = Number(t);
      if (config.roundId !== rid || !config.naming || !(n >= 1 && n <= 40) || typeof name !== 'string' || !name.length || name.length > 24 || r.tables[t]?.locked) throw denied();
      r.tables = { ...r.tables, [t]: { name } }; tell('names');
    },
    async lockName(rid, t) { const r = round(rid); r.tables = { ...r.tables, [t]: { name: null, locked: true } }; tell('names'); },
    watchNames: (rid, cb) => sub('names', () => cb({ ...(round(rid)?.tables || {}) })),
    async listRounds() { return [...rounds].map(([id, r]) => ({ id, name: r.name, setId: r.setId })); },
    async readRound(id) { return [...(round(id)?.answers.values() || [])]; },

    watchExit: (cb) => sub('exit', () => cb(exit)),
    fetchExit: async () => exit,
    async saveTicket(m, id, t) {
      if (!exitOpen(m) || !cleanTicket(t) || Object.keys(t).length !== 2) throw denied();
      exm(m).tickets.set(id, { ...t }); tell('tickets');
    },
    async claimCode(m, code, num) {
      const at = exm(m).keys.get(num);
      if (!exitOpen(m) || !CODE_RE.test(code) || exm(m).codes.has(code) || !at || Date.now() - at > NUMBER_GOOD_FOR) throw denied();
      exm(m).codes.add(code); tell('tickets');
    },
    async openExit(m, note) { exm(m); exit = { meeting: m, state: 'open', note: note || '', v: Date.now() }; tell('exit'); },
    async closeExit() { exit = { ...exit, state: 'closed', v: Date.now() }; tell('exit'); },
    async showNumber(m, n, drop = []) { const k = exm(m).keys; k.set(n, Date.now()); drop.forEach((d) => k.delete(d)); },
    watchExitCounts: (m, cb) => sub('tickets', () => cb({ tickets: exm(m).tickets.size, codes: exm(m).codes.size })),
    async listExitMeetings() { return [...ex.keys()].sort().reverse(); },
    async readTickets(m) { return [...exm(m).tickets.values()]; },
    async readCodes(m) { return [...exm(m).codes]; },
    // Demo only: the number now on the screen, so made-up phones can send tickets.
    latestNumber: (m) => [...exm(m).keys].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    exitConfig: () => exit,
  };
}
