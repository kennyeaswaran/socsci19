// Choosing one work for each student. Kenny's rules, in order of importance:
//   1. never a work the student marked "Definitely not", and a work marked
//      "top answer only" (the long works, whose top answer is "I have already
//      read it") only to students who gave it that answer
//   2. everyone gets a work they really want or would like; "don't care" only
//      when nothing else fits
//   3. anyone who marked at least one work "I really want this one" gets one
//   4. about the same number of students on each work. Works marked as
//      counting as one (the three based on Hoffmann's "The Sandman") are one
//      work when working out the even split, so it's fine for them to be
//      small; each still has its own limit, like any other work
// Rules 1 and the most-per-work limits are hard; 2 to 4 are costs, each far
// bigger than the next, so the cheapest assignment follows them in that order.
// The cheapest assignment is found exactly, as a minimum-cost flow.

export const COST = { unplaced: 1e12, dontCare: 1e8, likeInsteadOfReally: 1e5, perStudent: 10 };

class Flow {
  constructor(n) { this.g = Array.from({ length: n }, () => []); }
  add(u, v, cap, cost) {
    const a = { to: v, cap, cost }; const b = { to: u, cap: 0, cost: -cost };
    a.rev = b; b.rev = a; this.g[u].push(a); this.g[v].push(b); return a;
  }
  run(s, t, want) {
    const n = this.g.length; let flow = 0;
    while (flow < want) {
      const dist = new Float64Array(n).fill(Infinity); const prev = new Array(n); const inq = new Uint8Array(n);
      dist[s] = 0; let q = [s]; inq[s] = 1;
      while (q.length) {
        const next = [];
        for (const u of q) {
          inq[u] = 0;
          for (const e of this.g[u]) if (e.cap > 0 && dist[u] + e.cost < dist[e.to]) {
            dist[e.to] = dist[u] + e.cost; prev[e.to] = e;
            if (!inq[e.to]) { inq[e.to] = 1; next.push(e.to); }
          }
        }
        q = next;
      }
      if (dist[t] === Infinity) break;
      for (let v = t; v !== s; v = prev[v].rev.to) { prev[v].cap -= 1; prev[v].rev.cap += 1; }
      flow += 1;
    }
    return flow;
  }
}

// The same small, steady variation every time, so ties don't follow row order.
export function jitter(seed, a, b) {
  let h = 2166136261 ^ seed;
  for (const ch of `${a}|${b}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 9);
}

export function places(works) {
  const live = works.filter((w) => !w.out);
  return live.filter((w) => !w.shares).length + (live.some((w) => w.shares) ? 1 : 0);
}
export const evenCap = (n, works) => Math.max(1, Math.ceil(n / Math.max(1, places(works))));

/**
 * students: [{ key, prefs: Map(workId -> 0..3) }]; works: [{ id, shares, out }]
 * kept: Map(studentKey -> workId) for assignments that must stay as they are.
 * Returns Map(studentKey -> workId or null).
 */
export function assign({ students, works, kept = new Map(), cap, seed = 1 }) {
  const live = works.filter((w) => !w.out); const liveIds = new Set(live.map((w) => w.id));
  const result = new Map(); const load = new Map(live.map((w) => [w.id, 0]));
  for (const s of students) {
    const w = kept.get(s.key);
    if (w && liveIds.has(w)) { result.set(s.key, w); load.set(w, load.get(w) + 1); }
  }
  const free = students.filter((s) => !result.has(s.key));
  const S = 0; const T = 1; const OUT = 2; const W0 = 3; const P0 = W0 + live.length;
  const f = new Flow(P0 + free.length);
  f.add(OUT, T, free.length, 0);
  live.forEach((w, i) => {
    for (let k = load.get(w.id) + 1; k <= cap; k++) f.add(W0 + i, T, 1, COST.perStudent * k);
  });
  const edges = free.map((s, j) => {
    const u = P0 + j; f.add(S, u, 1, 0); f.add(u, OUT, 1, COST.unplaced);
    const hasReally = live.some((w) => s.prefs.get(w.id) === 3);
    return live.map((w, i) => {
      const p = s.prefs.get(w.id);
      if (p === 0 || (w.onlyTop && p !== 3)) return null;
      const base = p === 3 ? 0 : p === 2 ? (hasReally ? COST.likeInsteadOfReally : 0) : COST.dontCare;
      return [w.id, f.add(u, W0 + i, 1, base + jitter(seed, s.key, w.id))];
    }).filter(Boolean);
  });
  f.run(S, T, free.length);
  free.forEach((s, j) => { const hit = edges[j].find(([, e]) => e.cap === 0); result.set(s.key, hit ? hit[0] : null); });
  return result;
}

/** How each student did, for the summary and the flags. */
export function outcome(student, workId, works) {
  if (!workId) return 'unplaced';
  const p = student.prefs.get(workId);
  if (p === 3) return 'really';
  if (p !== 0 && works.find((w) => w.id === workId)?.onlyTop) return 'notTop';
  if (p === 2) return works.some((w) => !w.out && student.prefs.get(w.id) === 3) ? 'likeNotReally' : 'like';
  if (p === 0) return 'rejected';
  return 'dontcare';
}
