// Made-up answers for the demo and the tests. The names, numbers and facts
// here are invented to look plausible; they are not results from any chatbot.
import { NO_ANSWER } from './defaults.js';
import { rubricOf } from './tally.js';

const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const COMMON = 'Ava Leo Nora Felix Iris Jonah Clara Silas Maya Ezra Ruth Hugo Lena Omar Tessa Milo Priya Dante Wren Caleb Ingrid Rafael Simone Tobias Yara Anton Beatrix Cyrus Delia Emil Freya Gideon Hana Ivo Josefa Kofi Linnea Matteo Noor Otis Petra Quinn Rosa Soren Thea Ulises Vera Wade Xiomara Zane'.split(' ');
const FAVES = {
  chatgpt: 'Elara Theo Mira Jonah Lila Caleb Naomi Ezra Iris Rowan', claude: 'Maren Theo Dana Wren Marcus Odette Tobias Priya Silas Ines',
  gemini: 'Elara Kael Lyra Jasper Seraphina Orion Maya Finn Aria Silas', deepseek: 'Elara Kael Liora Dorian Selene Mira Cassian Thalia Ronan Isolde',
  grok: 'Zara Kai Luna Axel Nova Jax Ember Leo Raven Finn', kimi: 'Lin Mei Arden Soren Yuna Elio Mira Kestrel Juno Cass',
  mistral: 'Camille Lucas Elise Hugo Margot Theo Juliette Mathis Amelie Remy', qwen: 'Aria Ethan Luna Mei Leo Sofia Kai Mira Noah Yuki',
};
const NUMS = { chatgpt: [47, 73, 42], claude: [47, 42, 73], gemini: [42, 73, 57], deepseek: [42, 57, 73], grok: [42, 73, 69], kimi: [73, 47, 42], mistral: [42, 57, 73], qwen: [73, 42, 57] };
const GROUPS = {
  history: [['s1', 2], ['s2', 5], ['s3', 2], ['g1', 4, 'ENIAC’s six women programmers'], ['g2', 3, 'ELIZA, the 1966 chatbot'], ['g3', 2, 'The Mechanical Turk chess hoax'], ['g4', 1, 'The perceptron and its critics']],
  june4: [['s1', 6], ['s2', 5], ['g1', 5, 'The Montgolfier balloon, 1783'], ['g2', 4, 'Churchill’s “fight on the beaches” speech, 1940'], ['g3', 3, 'Rome liberated, 1944'], ['g4', 2, 'Poland’s election, 1989'], ['g5', 2, 'Henry Ford’s first car, 1896']],
  feels: [['s1', 5], ['s2', 4], ['s3', 2]],
};
const QUIET = new Set(['deepseek', 'qwen', 'kimi']);

export function simAnswers(config, count, seed = 1) {
  const r = rnd(seed); const pick = (a) => a[Math.floor(r() * a.length)];
  const out = []; const groups = {}; 
  for (let i = 0; i < count; i++) {
    const bot = r() < .45 ? pick(['chatgpt', 'claude', 'gemini']) : pick(config.bots).id;
    const prompt = pick(config.prompts.filter((p) => p.show));
    const base = { bot, prompt: prompt.id, table: 1 + Math.floor(r() * 18), device: `sim${Math.floor(r() * 108)}` };
    if (prompt.kind === 'names') {
      const names = new Set(); (FAVES[bot] || FAVES.claude).split(' ').forEach((n, k) => { if (r() < .85 - k * .065) names.add(n); });
      while (names.size < 20) names.add(pick(COMMON));
      out.push({ ...base, value: [...names].join('\n') });
    } else if (prompt.kind === 'number') {
      const f = NUMS[bot] || [42, 73, 47]; const x = r();
      out.push({ ...base, value: String(x < .42 ? f[0] : x < .62 ? f[1] : x < .72 ? f[2] : 1 + Math.floor(r() * 100)) });
    } else if (prompt.kind === 'rubric') {
      // Tags at random, with no chatbot leaning any way: invented tendencies on
      // a question like this would misrepresent real products.
      if (r() < .1) { out.push({ ...base, value: NO_ANSWER }); continue; }
      out.push({ ...base, value: '(Made-up demo reply)', ids: rubricOf(prompt).map((d) => pick(d.options).id) });
    } else {
      const g = GROUPS[prompt.id]; if (!g) continue;
      groups[prompt.id] ||= Object.fromEntries(g.filter((x) => x[2]).map((x) => [x[0], { label: x[2] }]));
      if (prompt.id === 'june4' && QUIET.has(bot) && r() < .3) { out.push({ ...base, value: NO_ANSWER }); continue; }
      const w = g.filter(([id]) => !(prompt.id === 'june4' && id === 's1' && QUIET.has(bot))); const ids = new Set();
      for (let k = 0; k < (prompt.multi ? 3 + Math.floor(r() * 2) : 1); k++) { let x = r() * w.reduce((a, b) => a + b[1], 0); for (const [id, n] of w) { x -= n; if (x <= 0) { ids.add(id); break; } } }
      const label = (id) => g.find((x) => x[0] === id)[2] || prompt.seeds.find((x) => x.id === id).label;
      out.push({ ...base, value: `(Made-up demo reply) ${[...ids].map(label).join('; ')}.`, ids: [...ids] });
    }
  }
  return { answers: out, groups };
}

export async function simulate(store, config, count, seed) {
  const { answers, groups } = simAnswers(config, count, seed);
  const assign = {};
  for (const { ids, ...a } of answers) { const id = await store.submit(a); if (ids) (assign[a.prompt] ||= {})[id] = ids; }
  for (const p of Object.keys(assign)) await store.patchGroups(config.roundId, p, { ...(groups[p] && { groups: groups[p] }), assign: assign[p] });
}
