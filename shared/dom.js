// Small helpers for building pages. Text always goes in as text, never as
// HTML, so nothing a student pastes can run on the instructor's pages.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
    else if (['value', 'checked', 'disabled', 'selected'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}
/** Replaces what's in `el`, skipping empty pieces the way h() does. */
export const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
const NS = 'http://www.w3.org/2000/svg';
export function s(tag, props = {}, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) if (v !== null && v !== undefined) el.setAttribute(k, v);
  el.append(...kids.flat(Infinity).filter(Boolean));
  return el;
}
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Slightly uneven, like strokes made by hand, but the same every time.
const wobble = (i, k) => (((i * 37 + k * 17) % 11) / 11 - 0.5) * 2.2;
/** `n` tally marks in fives; strokes after `before` are drawn in. */
export function tally(n, before = n) {
  const bundles = [];
  for (let b = 0; b * 5 < n; b++) {
    const svg = s('svg', { viewBox: '0 0 30 24', 'aria-hidden': 'true' });
    for (let i = 0; i < 5 && b * 5 + i < n; i++) {
      const id = b * 5 + i;
      const d = i < 4
        ? `M${5 + i * 6 + wobble(id, 1)} ${2 + wobble(id, 2) / 2} L${5 + i * 6 + wobble(id, 3)} ${22 + wobble(id, 4) / 2}`
        : `M1 ${19 + wobble(id, 1)} L29 ${5 + wobble(id, 2)}`;
      svg.append(s('path', { d, class: id >= before ? 'fresh' : null }));
    }
    const inBundle = Math.min(5, n - b * 5);
    if (inBundle < 4) svg.setAttribute('viewBox', `0 0 ${inBundle * 6 + 4} 24`);
    bundles.push(svg);
  }
  return h('span', { class: 'tally' }, bundles);
}
