// Turns a pasted chatbot reply into names or a number. No page code here, so
// it can be tested on its own (tests/parse.test.mjs).

// Words that come along when someone copies a whole chat window.
const CHROME = new Set([
  'copy', 'copied', 'copy code', 'share', 'retry', 'edit', 'edited', 'sources', 'export',
  'regenerate', 'like', 'dislike', 'good response', 'bad response', 'read aloud',
  'more', 'more actions', 'search', 'thinking', 'reasoning', 'done', 'plaintext', 'text',
  'you said', 'chatgpt said', 'chatgpt', 'claude', 'gemini', 'deepseek', 'grok', 'kimi',
  'mistral', 'le chat', 'vibe', 'qwen', 'show more', 'show thinking', 'fast', 'auto',
  'markdown', 'names', 'first names', 'sure', 'certainly', 'of course', 'absolutely', 'here you go',
  'female', 'male', 'feminine', 'masculine', 'unisex', 'neutral', 'gender-neutral', 'girls', 'boys',
  'enjoy', 'happy writing', 'and',
]);

const MARKER = /^\s*(?:\(?\d{1,3}\s*[.):\]]\s*|\d{1,3}\s+(?=\p{L})|[-*•·–—●◦▪]\s*)/u;
const NAME = /^\p{L}[\p{L}\p{M}'’ʼ.\-‐‑ ]*$/u;

const clean = (s) => s
  .replace(/[*_`#>"“”]+/g, ' ')
  .replace(/[ ​‎﻿\t]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

// "Elara – a botanist" -> "Elara"
const cutDescription = (s) => s.split(/\s[-–—]\s|\s?[–—]\s?|[:(\[\/|]/)[0].trim();

function toName(raw) {
  let s = cutDescription(clean(raw)).replace(/^[^\p{L}]+|[.,;!?\s]+$/gu, '').trim();
  if (!s || s.length > 30 || !NAME.test(s)) return null;
  if (CHROME.has(s.toLowerCase())) return null;
  if (s.split(' ').length > 3) return null;
  return s;
}

export function parseNames(text) {
  if (!text || !text.trim()) return [];
  let lines = text.replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);

  // "1. Elara 2. Kael 3. Mira" all on one line
  lines = lines.flatMap((l) => {
    const inline = l.match(/\d{1,3}[.)]\s*\p{L}/gu);
    return inline && inline.length >= 3 ? l.split(/\s*(?=\b\d{1,3}[.)]\s*\p{L})/u).filter(Boolean) : [l];
  });

  const out = [];
  const marked = lines.filter((l) => MARKER.test(clean(l)) || MARKER.test(l));
  const markedOnly = marked.length >= 5;
  for (const line of markedOnly ? marked : lines) {
    const body = line.replace(MARKER, '').replace(/^\*\*/, '');
    const commas = (body.match(/[,;、]/g) || []).length;
    const listy = (commas >= 2 || (commas === 1 && /^[^,;]*:/.test(body))) && !/[.!?]\s+\p{L}/u.test(body);
    if (listy) {
      // "Female: Ava, Mia and Zoe" or a whole comma-separated list
      const after = /^[^,;]*:/.test(body) ? body.slice(body.indexOf(':') + 1) : body;
      const parts = after.split(/[,;、]|\s+and\s+|\s+&\s+/);
      const good = parts.map(toName).filter(Boolean);
      // a sentence that happens to have commas gives mostly long, non-name parts
      if (good.length >= parts.filter((p) => p.trim()).length * 0.7) { out.push(...good); continue; }
      if (!MARKER.test(line)) continue;
    }
    if (!MARKER.test(line)) {
      const c = clean(line);
      if (/[:?!]$/.test(c)) continue;            // "Here are 20 names:"
      if (cutDescription(c).split(' ').length > 3) continue; // a sentence
    }
    const n = toName(commas && !listy ? body.split(/[,;]/)[0] : body);
    if (n) out.push(n);
  }

  // If the chatbot gave full names anyway, keep the first names.
  const twoWord = out.filter((n) => n.includes(' ')).length;
  const firsts = twoWord > out.length / 2 ? out.map((n) => n.split(' ')[0]) : out;

  const seen = new Set();
  return firsts.filter((n) => {
    const k = nameKey(n);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, 40);
}

// Zoë, zoe and ZOE count as the same name.
export function nameKey(n) {
  return n.normalize('NFD').replace(/\p{M}+/gu, '').replace(/[’ʼ]/g, "'").toLowerCase().trim();
}

export function parseNumber(text) {
  if (!text) return null;
  const t = text.replace(/\b1\s*(?:to|and|through|-|–|—)\s*100\b/gi, ' ');
  const ok = (s) => { const n = Number(s); return Number.isInteger(n) && n >= 1 && n <= 100 ? n : null; };
  const find = (s) => {
    for (const m of s.matchAll(/(?<![\d.,])\d{1,3}(?![\d%]|[.,]\d)/g)) { const n = ok(m[0]); if (n) return n; }
    return null;
  };
  for (const m of t.matchAll(/\*\*([^*]+)\*\*/g)) { const n = find(m[1]); if (n) return n; }
  return find(t);
}
