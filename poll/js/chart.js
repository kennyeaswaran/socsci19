// The results chart, shared by the projector and the phones: for each item, one
// 100% bar for this class and one for each earlier class.
import { h } from '../../shared/dom.js';
import { optionsOf, percents } from './model.js';

// Checked with the dataviz palette validator (ordinal ramps, light surface):
// two grays for "doesn't use it", then a blue ramp for using it, light to dark.
const GRAYS = ['#acb3bb', '#7f8893'];
const BLUES = { 1: ['#2370cd'], 2: ['#84b9f3', '#1757ac'], 3: ['#84b9f3', '#2370cd', '#0e3d7e'], 4: ['#84b9f3', '#519ced', '#1757ac', '#0e3d7e'], 5: ['#84b9f3', '#519ced', '#2370cd', '#1757ac', '#0e3d7e'] };
const DARK_TEXT = new Set(['#acb3bb', '#84b9f3', '#519ced']);

/** A color for each option: "none" tones get grays, the rest a blue ramp. */
export function colorsFor(options) {
  const none = options.filter((o) => o.tone === 'none').length;
  const blues = BLUES[Math.min(5, options.length - none)] || BLUES[5];
  let g = 0; let b = 0;
  return options.map((o) => (o.tone === 'none' ? GRAYS[Math.min(g++, 1)] : blues[Math.min(b++, blues.length - 1)]));
}

export function legend(options, colors, { short = false } = {}) {
  return h('ul', { class: 'legend' }, options.map((o, i) => h('li', {}, h('i', { style: { background: colors[i] } }), short && o.short ? o.short : o.label)));
}

/** One 100% bar. Percentages print inside a segment only when it's wide enough. */
export function bar(label, counts, options, colors, { minLabel = 8, mark = null } = {}) {
  const n = counts.reduce((s, x) => s + x, 0);
  const pct = percents(counts);
  return h('div', { class: 'barrow' },
    h('span', { class: 'who' }, label),
    h('span', { class: 'bar', role: 'img', 'aria-label': `${label}: ${options.map((o, i) => `${o.label} ${pct[i]}%`).join(', ')}` },
      n === 0 ? h('span', { class: 'empty' }, 'no answers') : counts.map((c, i) => c > 0 && h('span', {
        class: `seg${mark === i ? ' mine' : ''}`,
        style: { flex: `${c} 0 0`, background: colors[i], color: DARK_TEXT.has(colors[i]) ? '#0b1a30' : '#fff' },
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
      bar('This class', counts, options, colors, { minLabel, mark }),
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
