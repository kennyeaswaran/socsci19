// Made-up answers for the demo and the tests: each phone answers like a random
// member of Spring 2026's class where an item has that comparison, and evenly
// otherwise.
import { optionsOf } from './model.js';

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
function pick(r, weights) { const t = weights.reduce((a, b) => a + b, 0); let x = r() * t; for (let i = 0; i < weights.length; i++) { x -= weights[i]; if (x < 0) return i; } return weights.length - 1; }

export function simAnswers(set, page, phones, seed = 1, { skip = 0.04 } = {}) {
  const r = rng(seed);
  return Array.from({ length: phones }, (_, k) => {
    const answers = {};
    for (const it of page.items) {
      if (r() < skip) continue;
      const opts = optionsOf(set, page, it);
      // Recall questions: some tables are better at them than others.
      const right = [].concat(it.answer ?? []);
      const w = right.length ? opts.map((o) => (right.includes(o.id) ? 1.5 + (k % 18) / 5 : 1))
        : it.compare?.s26 || it.compare?.[Object.keys(it.compare || {})[0]] || opts.map(() => 1);
      answers[it.id] = opts[pick(r, w.map((x) => x + 0.3))].id;
    }
    // The same made-up phone on every page, so a game's standings add up.
    return { device: `simphone${k}`, page: page.id, answers, table: 1 + (k % 18) };
  });
}
