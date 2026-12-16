// Changes to a groups document are sent as small patches and merged in.
//
// Careful: Firestore treats an EMPTY map in a merge as "replace this whole map
// with nothing". Sending { groups: {}, assign: {...} } once wiped every group
// Claude had made (Dec 16, 2026). So empty maps are dropped here, and both
// stores must send patches through this function.

const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Drops empty maps at any depth. `undefined` stays: it means "remove this field". */
export function prune(patch) {
  const out = {};
  for (const [k, v] of Object.entries(patch)) {
    if (!isMap(v)) { out[k] = v; continue; }
    const inner = prune(v);
    if (Object.keys(inner).length) out[k] = inner;
  }
  return out;
}

/** The patch as Firestore wants it, with `remove()` standing in for undefined. */
export function forFirestore(patch, remove) {
  const swap = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === undefined ? remove() : isMap(v) ? swap(v) : v]));
  return swap(prune(patch));
}

/** What Firestore does with a merge, empty-map behavior included. */
export function mergeLikeFirestore(doc, patch) {
  const out = { ...(doc || {}) };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete out[k];
    else if (isMap(v) && Object.keys(v).length) out[k] = mergeLikeFirestore(isMap(out[k]) ? out[k] : {}, v);
    else out[k] = v;
  }
  return out;
}
