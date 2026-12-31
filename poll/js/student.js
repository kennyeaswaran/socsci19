// The page students keep open: whatever page of questions the instructor has
// open, saved as they tap, then what the set shows after voting closes.
import { h, fill, plural } from '../../shared/dom.js';
import { setById } from './sets.js';
import { optionsOf, pageOf, pageIndex, cleanAnswers } from './model.js';
import { itemPanel, legend, colorsFor, fitLabels } from './chart.js';

const mem = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`class-poll:${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`class-poll:${k}`, JSON.stringify(v)); } catch { /* private window */ } },
};
const newDevice = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 14);
const today = () => new Date().toLocaleDateString('en-CA');

export function mountStudent(root, store, { remember = true } = {}) {
  const keep = remember ? mem : { get: (k, d) => d, set() {} };
  const device = keep.get('device') || newDevice(); keep.set('device', device);
  // Tables change from meeting to meeting, so the table is remembered for a day.
  const t = keep.get('table', null);
  let table = t && t.day === today() ? t.n : null;
  let config; let failed = false; let answers = {}; let saved = {}; let saving = null; let pending = false; let note = '';
  let stopResult = null; let result = null; let resultKey = null;

  const tableSel = h('select', { class: 'field', id: 'table', onchange: (e) => { table = Number(e.target.value) || null; keep.set('table', { n: table, day: today() }); if (Object.keys(answers).length) save(); } },
    h('option', { value: '' }, 'Choose…'), Array.from({ length: 18 }, (_, i) => h('option', { value: i + 1, selected: table === i + 1 }, `Table ${i + 1}`)));
  const head = h('header', {}, h('p', { class: 'kicker' }), h('h1', {}), h('p', { class: 'tablerow' }, h('label', { for: 'table' }, 'Your table'), tableSel));
  const body = h('div', { class: 'body' });
  const status = h('p', { class: 'status', 'aria-live': 'polite' });
  root.classList.add('student');
  root.replaceChildren(head, body, status);

  const S = () => (config ? setById(config.setId) : null);
  const P = () => (S() && config.page ? pageOf(S(), config.page) : null);
  const key = () => `${config?.roundId}/${config?.page}`;

  function render() {
    const set = S(); const page = P();
    head.querySelector('.kicker').textContent = set ? set.title : '';
    if (failed || !config || !set || !page) {
      head.querySelector('h1').textContent = 'Class poll';
      fill(body, h('p', { class: failed ? 'notice bad' : 'notice' }, failed ? 'This page can’t reach the class database. Check your connection, then reload.'
        : config === undefined ? 'Loading…' : 'Nothing is open yet. Keep this page open: questions appear here when your instructor starts.'));
      status.textContent = '';
      return;
    }
    head.querySelector('h1').textContent = page.title;
    const n = pageIndex(set, page.id);
    head.querySelector('.kicker').textContent = `Page ${n + 1} of ${set.pages.length}`;
    if (config.state === 'open') return renderForm(set, page);
    if (config.state === 'shown') return renderAfter(set, page);
    fill(body, h('p', { class: 'notice' }, 'Voting on this page is closed.'), mineList(set, page));
    status.textContent = '';
  }

  function renderForm(set, page) {
    fill(body, h('ol', { class: 'items' }, page.items.map((it) => {
      const opts = optionsOf(set, page, it);
      return h('li', {}, h('p', { class: 'q', id: `q-${it.id}` }, it.text),
        h('div', { class: 'opts', role: 'radiogroup', 'aria-labelledby': `q-${it.id}` }, opts.map((o) => h('button', {
          type: 'button', class: 'opt', role: 'radio', 'aria-checked': String(answers[it.id] === o.id),
          onclick: () => { answers = { ...answers, [it.id]: o.id }; render(); save(); },
        }, o.short || o.label))));
    })));
    renderStatus(set, page);
  }

  function renderStatus(set, page) {
    const k = Object.keys(cleanAnswers(set, page, answers)).length; const all = page.items.length;
    const same = JSON.stringify(saved) === JSON.stringify(answers);
    status.className = `status${note ? ' bad' : ''}`;
    status.textContent = note || (k === 0 ? `${all} questions on this page.` : `${k} of ${all} answered${pending || !same ? ', saving…' : ', saved'}.${k === all ? ' Change any answer until voting closes.' : ''}`);
  }

  function mineList(set, page) {
    const a = cleanAnswers(set, page, saved);
    if (!Object.keys(a).length) return null;
    return h('details', { class: 'mine' }, h('summary', {}, `Your answers (${plural(Object.keys(a).length, 'item')})`),
      h('ul', {}, page.items.filter((it) => a[it.id]).map((it) => { const o = optionsOf(set, page, it).find((x) => x.id === a[it.id]); return h('li', {}, it.text, ': ', h('strong', {}, o.short || o.label)); })));
  }

  function renderAfter(set, page) {
    status.textContent = '';
    if (set.after === 'none') return fill(body, h('p', { class: 'notice' }, 'Look up at the screen.'), mineList(set, page));
    if (!result) return fill(body, h('p', { class: 'notice' }, 'Results are on the screen.'));
    const mine = cleanAnswers(set, page, saved);
    if (set.after === 'mine') {
      return fill(body, h('ol', { class: 'items checked' }, page.items.map((it) => {
        const opts = optionsOf(set, page, it); const right = [].concat(it.answer ?? []);
        const got = opts.find((o) => o.id === mine[it.id]);
        return h('li', { class: !got ? '' : right.includes(got.id) ? 'right' : 'wrong' }, h('p', { class: 'q' }, it.text),
          h('p', {}, 'You: ', h('strong', {}, got ? got.short || got.label : 'no answer')),
          right.length > 0 && h('p', {}, 'Answer: ', h('strong', {}, right.map((r) => opts.find((o) => o.id === r)?.label).join(' or '))));
      })));
    }
    const opts = optionsOf(set, page, page.items[0]);
    fill(body, h('p', { class: 'muted' }, `${plural(result.n, 'phone')} answered.`), legend(opts, colorsFor(opts), { short: true }),
      h('div', { class: 'panels' }, page.items.map((it) => itemPanel(set, page, it, result.items[it.id] || [], { mine: mine[it.id] ?? null, minLabel: 12 }))));
    fitLabels(body);
  }

  // Saves the whole page's answers a moment after the last tap.
  function save() {
    pending = true; note = ''; renderStatus(S(), P());
    clearTimeout(saving);
    saving = setTimeout(async () => {
      const page = P(); if (!page || config.state !== 'open') return;
      const snap = cleanAnswers(S(), page, answers);
      try {
        await store.saveAnswers(device, page.id, snap, table);
        saved = snap; keep.set(`a:${key()}`, saved);
      } catch (e) {
        note = e.code === 'permission-denied' ? 'Voting on this page has closed, so that last answer wasn’t counted.' : 'Not saved: check your connection. Your answers are still here; tap one to try again.';
      }
      pending = false; if (P()?.id === page.id) renderStatus(S(), P());
    }, 400);
  }

  let last = null;
  const stop = store.watchConfig((c) => {
    config = c; failed = false;
    if (key() !== last) { last = key(); saved = keep.get(`a:${last}`, {}); answers = { ...saved }; note = ''; }
    const want = c?.state === 'shown' && c.page ? key() : null;
    if (want !== resultKey) {
      stopResult?.(); stopResult = null; result = null; resultKey = want;
      if (want) stopResult = store.watchResult(c.roundId, c.page, (r) => { result = r; render(); }, () => {});
    }
    render();
  }, () => { failed = true; render(); });
  render();
  return () => { stop(); stopResult?.(); };
}
