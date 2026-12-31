// The results chart, shared by the projector and the phones: for each item, one
// 100% bar for this class and one for each earlier class.
import { h } from '../../shared/dom.js';
import { optionsOf, percents } from './model.js';

// Checked with the dataviz palette validator (ordinal ramps, light surface):
// two grays for "doesn't use it", then a blue ramp for using it, light to dark.
const GRAYS = ['#acb3bb', '#7f8893'];
const BLUES = { 1: ['#2370cd'], 2: ['#84b9f3', '#1757ac'], 3: ['#84b9f3', '#2370cd', '#0e3d7e'], 4: ['#84b9f3', '#519ced', '#1757ac', '#0e3d7e'], 5: ['#84b9f3', '#519ced', '#2370cd', '#1757ac', '#0e3d7e'] };
const DARK = '#0b1a30';

/** A color for each option: a set's own colors where it gives them (for
 * unordered scales), else grays for "none" tones and a blue ramp for the rest. */
export function colorsFor(options) {
  if (options.every((o) => o.color)) return options.map((o) => o.color);
  const none = options.filter((o) => o.tone === 'none').length;
  const blues = BLUES[Math.min(5, options.length - none)] || BLUES[5];
  let g = 0; let b = 0;
  return options.map((o) => (o.tone === 'none' ? GRAYS[Math.min(g++, 1)] : blues[Math.min(b++, blues.length - 1)]));
}

export function legend(options, colors, { short = false } = {}) {
  return h('ul', { class: 'legend' }, options.map((o, i) => h('li', {}, h('i', { style: { background: colors[i] } }), short && o.short ? o.short : o.label)));
}

// White text where it reads well on the segment's color, else dark text.
const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
export function textOn(hex) {
  const l = lum(hex); const white = 1.05 / (l + 0.05); const dark = (l + 0.05) / (lum(DARK) + 0.05);
  return white >= 4 || white >= dark ? '#fff' : DARK;
}

/** One 100% bar. Percentages print inside a segment only when it's wide enough. */
export function bar(label, counts, options, colors, { minLabel = 8, mark = null, solo = false } = {}) {
  const n = counts.reduce((s, x) => s + x, 0);
  const pct = percents(counts);
  return h('div', { class: solo ? 'barrow solo' : 'barrow' },
    !solo && h('span', { class: 'who' }, label),
    h('span', { class: 'bar', role: 'img', 'aria-label': `${label}: ${options.map((o, i) => `${o.label} ${pct[i]}%`).join(', ')}` },
      n === 0 ? h('span', { class: 'empty' }, 'no answers') : counts.map((c, i) => c > 0 && h('span', {
        class: `seg${mark === i ? ' mine' : ''}`,
        style: { flex: `${c} 0 0`, background: colors[i], color: textOn(colors[i]) },
        title: `${options[i].label}: ${pct[i]}% (${c})`,
      }, pct[i] >= minLabel ? `${pct[i]}%` : ''))),
    h('span', { class: 'n' }, n ? `${n}` : ''));
}

/** One item: its text, this class's bar, and a bar for each earlier class it has. */
export function itemPanel(set, page, item, counts, { mine = null, compareShown = true, minLabel } = {}) {
  const options = optionsOf(set, page, item); const colors = colorsFor(options);
  const mark = mine ? options.findIndex((o) => o.id === mine) : null;
  return h('section', { class: 'panel' },
    h('h3', {}, item.text),
    h('div', { class: 'bars' },
      bar('This class', counts, options, colors, { minLabel, mark, solo: !(set.compare || []).length }),
      compareShown && (set.compare || []).filter((c) => item.compare?.[c.id]).map((c) => bar(c.label, item.compare[c.id], options, colors, { minLabel })),
      compareShown && !item.compare && (set.compare || []).length > 0 && h('p', { class: 'new' }, 'New this term')),
    mine !== null && h('p', { class: 'yours' }, 'You: ', h('strong', {}, options[mark]?.short || options[mark]?.label || 'no answer')));
}

/** Clears any percentage that doesn't fit inside its segment. Call after the chart is on screen. */
export function fitLabels(el) {
  requestAnimationFrame(() => { for (const seg of el.querySelectorAll('.seg')) if (seg.textContent && seg.scrollWidth > seg.clientWidth + 1) seg.textContent = ''; });
}

/** The same numbers as a table, for anyone who can't read the colors. */
export function table(set, page, tallies) {
  const comps = (set.compare || []);
  return h('table', { class: 'numbers' },
    h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Group'), optionsOf(set, page, page.items[0]).map((o) => h('th', {}, o.short || o.label)))),
    h('tbody', {}, page.items.flatMap((it) => {
      const groups = [['This class', tallies.items[it.id]], ...comps.filter((c) => it.compare?.[c.id]).map((c) => [c.label, it.compare[c.id]])];
      return groups.map(([g, counts], k) => h('tr', {}, h('th', {}, k === 0 ? it.text : ''), h('td', {}, g), percents(counts).map((p) => h('td', {}, `${p}%`))));
    })));
}

// ---- recall games ----
export const LETTERS = 'ABCDEFGHIJ';
const rightOf = (item) => [].concat(item.answer ?? []);

/**
 * One question's results as a list of its options, the right one marked, then
 * why. In a set with `answerIsFalse` (find the false statement), the answer is
 * crossed out in red with the correction beside it in green (Kenny, Dec 31).
 */
export function choicePanel(set, page, item, counts, { mine = null } = {}) {
  const opts = optionsOf(set, page, item); const pct = percents(counts); const right = rightOf(item);
  const strike = !!set.answerIsFalse;
  return h('div', { class: 'choice' },
    h('ol', { class: 'choices' }, opts.map((o, i) => {
      const isAnswer = right.includes(o.id);
      return h('li', { class: [isAnswer && (strike ? 'struck' : 'right'), mine === o.id && 'mine'].filter(Boolean).join(' ') },
        h('span', { class: 'letter' }, LETTERS[i]),
        h('div', { class: 'body' }, h('p', { class: 'text' }, isAnswer && strike ? h('s', {}, o.label) : o.label),
          h('div', { class: 'cbar', 'aria-hidden': 'true' }, h('i', { style: { width: `${pct[i]}%` } })),
          isAnswer && strike && item.explain && h('p', { class: 'correction' }, h('span', { class: 'mark', 'aria-hidden': 'true' }, '✓'), item.explain)),
        h('span', { class: 'pct' }, `${pct[i]}%`),
        isAnswer && !strike && h('span', { class: 'tag' }, '✓ Right answer'),
        mine === o.id && h('span', { class: 'tag you' }, 'You'));
    })),
    item.explain && !strike && h('p', { class: 'explain' }, item.explain));
}

export const tableName = (names, t) => (names?.[t] ? names[t] : `Table ${t}`);

/** The day's standings: place, table, points out of the questions so far. */
export function standingsList(rows, names, outOf) {
  if (!rows?.length) return h('p', { class: 'muted' }, 'No table has answered yet.');
  const best = Math.max(outOf, ...rows.map((r) => r.points)) || 1;
  return h('ol', { class: 'standings', style: { '--rows': Math.ceil(rows.length / 2) } }, rows.map((r) => h('li', { class: r.place <= 3 ? `top p${r.place}` : '' },
    h('span', { class: 'place' }, String(r.place)),
    h('div', { class: 'who' }, h('span', { class: 'name' }, tableName(names, r.table)), names?.[r.table] && h('span', { class: 'sub' }, `table ${r.table}`),
      h('div', { class: 'sbar', 'aria-hidden': 'true' }, h('i', { style: { width: `${(r.points / best) * 100}%` } }))),
    h('span', { class: 'pts' }, r.points.toFixed(1)))));
}
