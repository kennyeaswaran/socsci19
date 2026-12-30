// The class view for 4A: every kept item, numbered, to search, copy and print,
// with a one-at-a-time view for the projector.
import { h, fill, plural } from '../../shared/dom.js';
import { topics, matches, copyText } from './items.js';

const ALL = '*';

export function mountBrowse(root, store) {
  let config; let pool = null; let failed = false;
  let text = ''; let topic = ALL; let one = null; // `one`: index into the filtered list, in the projector view
  let stopPool = null; let poolTerm = null;

  const search = h('input', { class: 'field', type: 'search', placeholder: 'Search, or #37', 'aria-label': 'Search the items', oninput: (e) => { text = e.target.value; renderList(); } });
  const pick = h('select', { class: 'field', 'aria-label': 'Topic', onchange: (e) => { topic = e.target.value; renderList(); } });
  const tools = h('div', { class: 'tools' }, search, pick,
    h('button', { class: 'btn', type: 'button', onclick: () => show(0) }, 'One at a time'),
    h('button', { class: 'btn', type: 'button', onclick: () => print() }, 'Print'));
  const summary = h('p', { class: 'lede' });
  const list = h('ol', { class: 'catalog' });
  const note = h('div', { class: 'none', 'aria-live': 'polite' });
  const page = h('div', { class: 'browse' },
    h('header', {}, h('h1', {}, 'Failure items'), summary, tools), note, list);
  const stage = h('div', { class: 'one', hidden: true, role: 'region', 'aria-label': 'One item at a time' });
  const gate = h('div', { class: 'gate' });
  root.replaceChildren(gate, page, stage);

  const filter = () => (pool || []).filter((it) => (text.trim().match(/^#?\d+$/) ? it.n === Number(text.trim().replace('#', '')) : matches(it, { text, topic: topic === ALL ? null : topic })));

  function item(it, big = false) {
    const long = it.excerpt && (it.excerpt.length > 360 || it.excerpt.split('\n').length > 6);
    const quote = it.excerpt && h('blockquote', { class: long && !big ? 'clamped' : null }, it.excerpt);
    const copy = h('button', { class: 'linkish', type: 'button', onclick: async () => {
      try { await navigator.clipboard.writeText(copyText(it)); copy.textContent = 'Copied'; } catch { copy.textContent = 'Couldn’t copy: select the text instead'; }
      setTimeout(() => { copy.textContent = 'Copy'; }, 2500);
    } }, 'Copy');
    return [
      h('span', { class: 'n', 'aria-label': `Item ${it.n}` }, String(it.n)),
      h('div', { class: 'body' },
        it.topic && h('p', { class: 'topic' }, it.topic),
        h('p', { class: 'what' }, it.what),
        quote,
        h('p', { class: 'acts' },
          long && !big && h('button', { class: 'linkish', type: 'button', onclick: (e) => { const c = quote.classList.toggle('clamped'); e.target.textContent = c ? 'Show all of it' : 'Show less'; } }, 'Show all of it'),
          it.link && h('a', { href: it.link, target: '_blank', rel: 'noopener noreferrer' }, 'Open the chat'),
          it.link && h('span', { class: 'print-only url' }, it.link),
          !big && copy)),
    ];
  }

  function renderList() {
    if (!pool) return;
    const shown = filter();
    const ts = topics(pool);
    const named = ts.filter((t) => t.key);
    summary.textContent = `From the week 1 assignment: ${plural(pool.length, 'item')}${named.length ? ` on ${plural(named.length, 'topic')}` : ''}.`;
    if (topic !== ALL && !ts.some((t) => t.key === topic)) topic = ALL;
    fill(pick, h('option', { value: ALL, selected: topic === ALL }, 'All topics'),
      ts.map((t) => h('option', { value: t.key, selected: t.key === topic }, `${t.label || 'No topic given'} (${t.count})`)));
    fill(list, shown.map((it) => h('li', {}, item(it))));
    fill(note, shown.length === 0 && h('p', {}, pool.length ? 'No items match. ' : 'No items yet.',
      pool.length > 0 && h('button', { class: 'linkish', type: 'button', onclick: () => { text = ''; search.value = ''; topic = ALL; renderList(); } }, 'Show them all')),
    shown.length > 0 && shown.length < pool.length && h('p', { class: 'muted' }, `${plural(shown.length, 'item')} of ${pool.length} `,
      h('button', { class: 'linkish', type: 'button', onclick: () => { text = ''; search.value = ''; topic = ALL; renderList(); } }, 'Show them all')));
    if (one !== null) show(one);
  }

  function show(i) {
    const shown = filter();
    if (!shown.length) return;
    one = Math.max(0, Math.min(i, shown.length - 1));
    const it = shown[one];
    const go = h('input', { class: 'field', inputmode: 'numeric', 'aria-label': 'Go to item number', placeholder: '#', onkeydown: (e) => {
      if (e.key !== 'Enter') return;
      const k = shown.findIndex((x) => x.n === Number(e.target.value.replace('#', '')));
      if (k >= 0) show(k); else e.target.select();
    } });
    fill(stage,
      h('article', { class: 'card' }, item(it, true)),
      h('nav', {},
        h('button', { class: 'btn', type: 'button', disabled: one === 0, onclick: () => show(one - 1) }, 'Previous'),
        h('span', { class: 'pos' }, `${one + 1} of ${shown.length}`),
        h('button', { class: 'btn', type: 'button', disabled: one === shown.length - 1, onclick: () => show(one + 1) }, 'Next'),
        go,
        h('button', { class: 'btn', type: 'button', onclick: close }, 'Back to the list')));
    page.hidden = true; stage.hidden = false;
  }
  function close() { one = null; stage.hidden = true; page.hidden = false; }
  addEventListener('keydown', (e) => {
    if (one === null || e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); show(one + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); show(one - 1); }
    if (e.key === 'Escape') close();
  });

  function render() {
    const ready = !failed && config?.browse && pool;
    gate.hidden = !!ready; page.hidden = !ready || one !== null; stage.hidden = !ready || one === null;
    if (!ready) {
      one = null;
      fill(gate, h('h1', {}, 'Failure items'), h('p', { class: failed ? 'notice bad' : 'notice' },
        failed ? 'This page can’t reach the class database. Check your connection, then reload.'
          : config === undefined || (config?.browse && !pool) ? 'Loading…'
            : 'The class list isn’t showing yet. Leave this page open and it will appear when your instructor shows it.'));
      return;
    }
    renderList();
  }

  const stop = store.watchConfig((c) => {
    config = c; failed = false;
    const want = c?.browse ? c.termId : null;
    if (want !== poolTerm) {
      stopPool?.(); stopPool = null; pool = null; poolTerm = want;
      if (want) stopPool = store.watchPool(want, (parts) => {
        pool = parts.sort((a, b) => a.part - b.part).flatMap((p) => p.items);
        render();
      }, () => { if (config?.browse) { failed = true; render(); } });
    }
    render();
  }, () => { failed = true; render(); });
  render();
  return () => { stop(); stopPool?.(); };
}

