// A document read over Firestore's plain web address, without the live
// connection: phones use it to catch up at once after being asleep.

/** Firestore's REST value format -> plain values. */
export function fromRest(v) {
  if (!v || 'nullValue' in v) return null;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('stringValue' in v) return v.stringValue;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromRest);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromRest(x)]));
  return null;
}

/** Reads one public document; null if it doesn't exist. */
export async function readDoc(base, projectId, apiKey, path) {
  const r = await fetch(`${base}/v1/projects/${projectId}/databases/(default)/documents/${path}?key=${encodeURIComponent(apiKey)}`, { cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) throw Object.assign(new Error(`read failed (${r.status})`), { status: r.status });
  return fromRest({ mapValue: { fields: (await r.json()).fields || {} } });
}
