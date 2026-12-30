// Scoring a rulebook or a chatbot against the key, and the text given to a
// chatbot. No browser code, so the tests run it directly.

/** answers: { n: label } -> how many match the key. */
export function score(task, answers) {
  let right = 0; let answered = 0;
  for (const t of task.test) {
    const a = answers[t.n];
    if (!a) continue;
    answered++;
    if (a === t.label) right++;
  }
  return { right, answered, total: task.test.length };
}

// What a chatbot might write for each label.
const WORDS = {
  spam: [['not', /\bnot\s+spam\b|\bnot\b|\blegit(imate)?\b|\bham\b/i], ['spam', /\bspam\b/i]],
  birds: [['gbh', /great\s+blue|\bblue\b|\bgbh\b/i], ['night', /night|black.crowned|bcnh/i], ['snowy', /snowy/i], ['great', /great(\s+white)?\s+egret|\bgreat\b/i], ['none', /none|neither|other|not one of|unsure|can.?t tell|unknown/i]],
};

/** A chatbot's numbered list -> { n: label }. Lines it can't read are skipped. */
export function readList(task, text) {
  const out = {};
  for (const line of String(text).split(/\n+/)) {
    const m = line.match(/^\s*(?:\*\*)?(?:#|no\.?\s*|item\s*|email\s*|photo\s*)?(\d{1,2})(?:\*\*)?\s*[.):\-–—]\s*(.+)$/i);
    if (!m) continue;
    const n = Number(m[1]); const rest = m[2];
    if (!task.test.some((t) => t.n === n) || out[n]) continue;
    // The name that comes first in the line wins; on a tie, the longer match.
    let best = null;
    for (const [label, re] of WORDS[task.id]) {
      const h = rest.match(re);
      if (h && (!best || h.index < best.i || (h.index === best.i && h[0].length > best.len))) best = { label, i: h.index, len: h[0].length };
    }
    if (best) out[n] = best.label;
  }
  return out;
}

const mailText = (m) => `From: ${m.from}\nSubject: ${m.subject}\n\n${m.body}`;

/** What to paste into a chatbot. Photo tasks also need the two pictures. */
export function chatbotPrompt(task) {
  const names = task.order.map((k) => task.labels[k]);
  if (task.kind === 'mail') {
    const ex = task.bundleExamples.map((i, k) => `Example ${String.fromCharCode(65 + k)} (${task.labels[task.examples[i].label]}):\n${mailText(task.examples[i])}`).join('\n\n---\n\n');
    const test = task.test.map((t) => `Email ${t.n}:\n${mailText(t)}`).join('\n\n---\n\n');
    return `Here are five example emails, each labeled spam or not spam. ${task.define}\n\n${ex}\n\n===\n\nUsing what you can learn from the examples, label each of the 25 numbered emails below as spam or not spam. Answer with a numbered list, one line per email, like "1. spam".\n\n${test}`;
  }
  return `The first picture shows five labeled photos of birds. Each is one of these four: ${names.join(', ')}. The second picture shows 25 numbered photos. For each number, say which of the four birds it shows, or "none of these" if it's none of them. Answer with a numbered list, one line per photo, like "1. Snowy Egret".`;
}
