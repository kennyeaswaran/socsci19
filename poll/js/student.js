// The page students keep open: whatever page of questions the instructor has
// open, saved as they tap, then what the set shows after voting closes.
import { h, fill, plural } from '../../shared/dom.js';
import { setById } from './sets.js';
import { optionsOf, pageOf, pageIndex, cleanAnswers } from './model.js';
import { itemPanel, legend, colorsFor, fitLabels, LETTERS, tableName } from './chart.js';
import { exitPart } from './exit-student.js';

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

  const tableBox = h('div', { class: 'tablebox' });
  function renderTable(picking = false) {
    if (table && !picking) {
      return fill(tableBox, h('span', {}, `You’re at table ${table}`), h('button', { class: 'linkish', type: 'button', onclick: () => { renderTable(true); tableBox.querySelector('select').focus(); } }, 'Change'));
    }
    const sel = h('select', { class: 'field', id: 'table', 'aria-label': 'Your table', onchange: (e) => {
      table = Number(e.target.value) || null; keep.set('table', { n: table, day: today() });
      renderTable(); if (Object.keys(answers).length) save(); if (S()?.scored) render();
    } }, h('option', { value: '' }, 'Your table…'), Array.from({ length: 18 }, (_, i) => h('option', { value: i + 1, selected: table === i + 1 }, `Table ${i + 1}`)));
    fill(tableBox, sel, table && h('button', { class: 'linkish', type: 'button', onclick: () => renderTable() }, 'Cancel'));
  }
  renderTable();
  const head = h('header', {}, h('div', { class: 'toprow' }, h('p', { class: 'kicker' }), tableBox), h('h1', {}), h('p', { class: 'prompt', hidden: true }));
  const body = h('div', { class: 'body' });
  const status = h('p', { class: 'status', 'aria-live': 'polite' });
  root.classList.add('student');
  root.replaceChildren(head, body, status);

  // The exit ticket takes over the page while it's open.
  const exit = exitPart({ store, keep, onChange: () => render() });

  const S = () => (config ? setById(config.setId) : null);
  const P = () => (S() && config.page ? pageOf(S(), config.page) : null);
  const key = () => `${config?.roundId}/${config?.page}`;

  function render() {
    root.classList.toggle('exiting', exit.shows());
    if (exit.shows()) { status.textContent = ''; return exit.render(body, head); }
    const set = S(); const page = P();
    head.querySelector('.kicker').textContent = set ? set.title : '';
    const prompt = head.querySelector('.prompt');
    prompt.textContent = page?.prompt || ''; prompt.hidden = !page?.prompt || config?.state === 'shown';
    if (!failed && config && set?.scored && !page) return renderNaming(set);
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
    fill(body, h('ol', { class: `items${set.scored ? ' quiz' : ''}` }, page.items.map((it) => {
      const opts = optionsOf(set, page, it);
      return h('li', {}, h('p', { class: 'q', id: `q-${it.id}` }, it.text),
        h('div', { class: 'opts', role: 'radiogroup', 'aria-labelledby': `q-${it.id}` }, opts.map((o, i) => h('button', {
          type: 'button', class: 'opt', role: 'radio', 'aria-checked': String(answers[it.id] === o.id),
          onclick: () => { answers = { ...answers, [it.id]: o.id }; render(); save(); },
        }, set.scored && h('span', { class: 'letter' }, LETTERS[i]), o.short || o.label))));
    })));
    renderStatus(set, page);
  }

  function renderStatus(set, page) {
    const k = Object.keys(cleanAnswers(set, page, answers)).length; const all = page.items.length;
    const same = JSON.stringify(saved) === JSON.stringify(answers);
    status.className = `status${note ? ' bad' : ''}`;
    status.textContent = note || (k === 0 ? `${all} questions on this page` : `${k} of ${all} answered, ${pending || !same ? 'saving…' : 'saved'}`);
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
    const result = config.result?.page === page.id ? config.result : null;
    if (!result) return fill(body, h('p', { class: 'notice' }, 'Results are on the screen.'));
    const mine = cleanAnswers(set, page, saved);
    if (set.after === 'mine') {
      return fill(body, h('ol', { class: 'items checked' }, page.items.map((it) => {
        const opts = optionsOf(set, page, it); const right = [].concat(it.answer ?? []);
        const got = opts.find((o) => o.id === mine[it.id]);
        const letter = (id) => (set.scored ? `${LETTERS[opts.findIndex((o) => o.id === id)]}. ` : '');
        const answerText = right.map((r) => letter(r) + opts.find((o) => o.id === r)?.label).join(' or ');
        if (set.scored) {
          // A recall question: say once whether they had it, then the answer and why.
          const had = got && right.includes(got.id);
          return h('li', { class: !got ? '' : had ? 'right' : 'wrong' }, h('p', { class: 'q' }, it.text),
            h('p', {}, got ? `You picked ${LETTERS[opts.indexOf(got)]}: ${had ? 'right!' : 'not this time.'}` : 'You didn’t answer this one.'),
            set.answerIsFalse
              ? [h('p', { class: 'struckline' }, 'The false one: ', h('s', {}, answerText)), it.explain && h('p', { class: 'correction' }, h('span', { class: 'mark', 'aria-hidden': 'true' }, '✓'), it.explain)]
              : [h('p', {}, 'Answer: ', h('strong', {}, answerText)), it.explain && h('p', { class: 'explain' }, it.explain)]);
        }
        return h('li', { class: !got ? '' : right.includes(got.id) ? 'right' : 'wrong' }, h('p', { class: 'q' }, it.text),
          h('p', {}, 'You: ', h('strong', {}, got ? letter(got.id) + (got.short || got.label) : 'no answer')),
          right.length > 0 && h('p', {}, 'Answer: ', h('strong', {}, answerText)),
          it.explain && h('p', { class: 'explain' }, it.explain));
      })), set.scored && tableLine(result));
    }
    const opts = optionsOf(set, page, page.items[0]);
    fill(body, h('p', { class: 'muted' }, `${plural(result.n, 'phone')} answered.`), legend(opts, colorsFor(opts), { short: true }),
      h('div', { class: 'panels' }, page.items.map((it) => itemPanel(set, page, it, result.items[it.id] || [], { mine: mine[it.id] ?? null, minLabel: 12 }))));
    fitLabels(body);
  }

  // ---- recall games ----
  function tableLine(result) {
    if (!table) return h('p', { class: 'notice' }, 'Pick your table (top right) to see how it’s doing.');
    const mine = result.tables?.[table]; const row = (config.standings || []).find((r) => r.table === table);
    return h('div', { class: 'tableline' }, h('p', { class: 'tname' }, tableName(config.names, table)),
      mine && h('p', {}, `${mine.right} of ${mine.members} right on this one`),
      row && h('p', {}, `${row.points.toFixed(1)} points so far: `, h('strong', {}, `${ordinal(row.place)} of ${config.standings.length}`)));
  }
  const ordinal = (n) => `${n}${[, 'st', 'nd', 'rd'][(n % 100 >> 3) ^ 1 && n % 10] || 'th'}`;
  let nameDraft = null;
  function renderNaming(set) {
    head.querySelector('h1').textContent = set.title; head.querySelector('.kicker').textContent = 'Recall game';
    status.textContent = '';
    const current = table ? config.names?.[table] : null;
    if (!table) return fill(body, h('p', { class: 'notice' }, 'Pick your table (top right). Then you can name it; questions appear here when your instructor starts.'));
    if (!config.naming) return fill(body, h('p', { class: 'notice' }, `You’re playing as ${tableName(config.names, table)}. Questions appear here when your instructor starts.`));
    if ((config.locked || []).includes(table)) return fill(body, h('p', { class: 'notice' }, `Your instructor removed that name, so your table is Table ${table} today.`));
    if (body.querySelector('.naming-form') && body.dataset.table === String(table)) {
      const c = body.querySelector('.current'); if (c) c.textContent = current ? `Now: ${current}` : 'No name yet.'; return;
    }
    body.dataset.table = String(table);
    const input = h('input', { class: 'field', id: 'tname', maxlength: 24, autocomplete: 'off', placeholder: `Table ${table}`, oninput: (e) => { nameDraft = e.target.value; } });
    input.value = nameDraft ?? current ?? '';
    const msg = h('p', { class: 'bad-text', 'aria-live': 'polite' });
    fill(body, h('form', { class: 'naming-form', onsubmit: async (e) => {
      e.preventDefault(); const v = input.value.trim().replace(/\s+/g, ' ');
      if (!v) { msg.textContent = 'Type a name first.'; return; }
      try { await store.saveName(config.roundId, table, v); nameDraft = null; msg.textContent = 'Saved. Anyone at your table can change it until the first results.'; } catch (err) {
        msg.textContent = err.code === 'permission-denied' ? 'Names can’t be changed now.' : 'Not saved: check your connection.';
      }
    } }, h('label', { for: 'tname', class: 'q' }, 'Your table’s name'), h('p', { class: 'current muted' }, current ? `Now: ${current}` : 'No name yet.'),
      h('div', { class: 'row' }, input, h('button', { class: 'btn main', type: 'submit' }, 'Save')), msg,
      h('p', { class: 'muted small' }, 'Keep it something you’d be happy to see on the projector.')));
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
  function apply(c) {
    // An older copy (from a slow connection) never replaces a newer one.
    if (c && config && (c.v || 0) < (config.v || 0)) return;
    config = c; failed = false;
    if (key() !== last) { last = key(); saved = keep.get(`a:${last}`, {}); answers = { ...saved }; note = ''; }
    render();
  }
  const stop = store.watchConfig(apply, () => { failed = true; render(); });
  // A phone that was locked or in another app can take half a minute to hear
  // about changes on its live connection, so it asks directly when it's back.
  const fetchNow = () => { if (document.visibilityState === 'visible') { store.fetchConfig().then(apply, () => {}); exit.fetch(); } };
  const wake = () => { if (document.visibilityState === 'visible') { store.wake(); fetchNow(); } };
  document.addEventListener('visibilitychange', wake);
  const back = (e) => { if (e.persisted) wake(); };
  addEventListener('online', wake); addEventListener('pageshow', back); addEventListener('focus', fetchNow);
  render();
  return () => { stop(); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); removeEventListener('pageshow', back); removeEventListener('focus', fetchNow); };
}
