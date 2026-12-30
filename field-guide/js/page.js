// The page tables use. The instructor's phase decides what shows: the
// examples while writing, then the numbered test items, then the key.
import { h, fill } from '../../shared/dom.js';
import { TASKS, TASK_ORDER } from './tasks.js';
import { score } from './score.js';

const PHASES = ['write', 'test', 'key'];
const mem = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`field-guide:${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`field-guide:${k}`, JSON.stringify(v)); } catch { /* private window */ } },
};

export function mountGuide(root, store, { override = null, remember = true } = {}) {
  const keep = remember ? mem : { get: (k, d) => d, set() {} };
  let task = TASKS[location.hash.slice(1)] ? location.hash.slice(1) : keep.get('task', 'spam');
  if (!TASKS[task]) task = 'spam';
  let phase = PHASES.includes(override) ? override : 'write'; let failed = false;
  let answers = keep.get('answers', {});

  const picker = h('div', { class: 'picker', role: 'group', 'aria-label': 'Task' });
  const status = h('p', { class: 'phase', 'aria-live': 'polite' });
  const brief = h('section', { class: 'brief' });
  const examples = h('section', { class: 'examples' });
  const test = h('section', { class: 'test' });
  const credits = h('section', { class: 'credits' });
  const big = h('dialog', { class: 'big', onclick: (e) => { if (e.target === big) big.close(); } });
  root.classList.add('guide');
  root.replaceChildren(h('header', {}, h('h1', {}, 'Write a field guide'), picker, status), brief, examples, test, credits, big);

  const T = () => TASKS[task];
  const lab = (k) => T().labels[k] || k;
  function zoom(it, title) {
    fill(big, h('figure', {}, h('img', { src: it.img, alt: title, width: it.w, height: it.h }), h('figcaption', {}, title, ' ', h('span', { class: 'muted' }, it.credit))),
      h('form', { method: 'dialog' }, h('button', { class: 'btn', autofocus: true }, 'Close')));
    big.showModal();
  }
  const photo = (it, title) => h('button', { class: 'shot', type: 'button', onclick: () => zoom(it, title), 'aria-label': `${title}: larger` },
    h('img', { src: it.small, alt: '', loading: 'lazy', width: Math.round(it.w / 2.2), height: Math.round(it.h / 2.2) }));
  const letter = (m) => h('div', { class: 'mail' },
    h('p', { class: 'from' }, m.from), h('p', { class: 'subj' }, m.subject), h('p', { class: 'text' }, m.body));

  function renderPicker() {
    fill(picker, TASK_ORDER.map((id) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(id === task), onclick: () => { task = id; keep.set('task', id); history.replaceState(null, '', `#${id}`); render(); } }, TASKS[id].name)));
  }

  function renderBrief() {
    const t = T();
    fill(brief, h('p', { class: 'job' }, t.job), h('p', { class: 'muted' }, t.define),
      h('p', { class: 'labels' }, t.order.map((k) => h('span', { class: `tag l-${k}` }, lab(k)))));
  }

  function renderExamples() {
    const t = T();
    fill(examples, h('h2', {}, 'Examples ', h('span', { class: 'muted' }, `${t.examples.length}, labeled`)),
      h('ol', { class: `grid kind-${t.kind}` }, t.examples.map((it, i) => h('li', {},
        t.kind === 'photo' ? photo(it, `Example ${i + 1}: ${lab(it.label)}`) : letter(it),
        h('p', { class: `tag l-${it.label}` }, lab(it.label))))));
  }

  function renderTest() {
    const t = T();
    if (phase === 'write') {
      return fill(test, h('div', { class: 'wait' }, h('h2', {}, 'Test items'),
        h('p', {}, failed ? 'The page can’t reach the class database, so it can’t tell when testing starts. Your instructor will say.' : 'These appear when your instructor starts the testing.')));
    }
    const mine = answers[task] || {};
    const s = score(t, mine);
    const choices = t.kind === 'photo' ? [...t.order, 'none'] : t.order;
    fill(test,
      h('h2', {}, 'Test items ', h('span', { class: 'muted' }, `${t.test.length}, numbered`)),
      phase === 'test' && h('p', { class: 'how' }, t.kind === 'photo' ? 'For each item, follow the rulebook and mark what it says. Mark “None of these” if no rule fits.' : 'For each item, follow the rulebook and mark what it says.',
        Object.values(mine).some(Boolean) && [' ', h('button', { class: 'linkish', type: 'button', onclick: () => { answers = { ...answers, [task]: {} }; keep.set('answers', answers); renderTest(); } }, 'Clear the marks')]),
      phase === 'key' && h('p', { class: 'result' }, s.answered
        ? [h('strong', {}, `The rulebook got ${s.right} of ${s.total} right`), s.answered < s.total ? ` (${s.total - s.answered} not marked)` : '', '.']
        : 'Nothing was marked on this laptop; the key is below each item.'),
      h('ol', { class: `grid kind-${t.kind} tests` }, t.test.map((it) => {
        const said = mine[it.n] || '';
        const sel = h('select', { class: 'field', 'aria-label': `Item ${it.n}: what the rulebook says`, disabled: phase === 'key', onchange: (e) => {
          answers = { ...answers, [task]: { ...(answers[task] || {}), [it.n]: e.target.value || undefined } }; keep.set('answers', answers); if (phase === 'key') renderTest();
        } }, h('option', { value: '' }, 'The rulebook says…'), choices.map((k) => h('option', { value: k, selected: said === k }, lab(k))));
        const right = said && said === it.label;
        return h('li', { class: phase === 'key' && said ? (right ? 'right' : 'wrong') : null },
          h('span', { class: 'num' }, String(it.n)),
          t.kind === 'photo' ? photo(it, `Item ${it.n}`) : letter(it),
          sel,
          phase === 'key' && h('div', { class: 'key' },
            h('p', {}, h('span', { class: `tag l-${it.label}` }, lab(it.label)), said ? (right ? ' Right' : ' Wrong') : ''),
            it.note && h('p', { class: 'muted' }, it.note)));
      })));
  }

  function renderCredits() {
    const t = T();
    if (t.kind !== 'photo') return fill(credits);
    const all = [...t.examples.map((x, i) => [`Example ${i + 1}`, x]), ...(phase === 'write' ? [] : t.test.map((x) => [`Item ${x.n}`, x]))];
    fill(credits, h('details', {}, h('summary', {}, 'Photo credits'),
      h('ul', {}, all.map(([name, x]) => h('li', {}, `${name}: ${x.credit.replace(/^©\s*/, '© ')}. `, h('a', { href: x.source, target: '_blank', rel: 'noopener noreferrer' }, 'iNaturalist'))))));
  }

  function render() {
    renderPicker();
    status.textContent = { write: 'Writing rules: only the examples are showing.', test: 'Testing: the numbered items are showing.', key: 'The answer key is showing.' }[phase];
    status.dataset.phase = phase;
    renderBrief(); renderExamples(); renderTest(); renderCredits();
  }

  addEventListener('hashchange', () => { if (TASKS[location.hash.slice(1)]) { task = location.hash.slice(1); render(); } });
  const stop = override ? () => {} : store.watchConfig((c) => {
    failed = false;
    const p = PHASES.includes(c?.phase) ? c.phase : 'write';
    if (p !== phase) { phase = p; render(); }
  }, () => { failed = true; render(); });
  render();
  return stop;
}
