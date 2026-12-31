// The projector page, which is also where the instructor runs the poll: open a
// page for voting, close it, show the results, move on.
import { h, fill, plural, tally as marks } from '../../shared/dom.js';
import { SETS, setById } from './sets.js';
import { tally, toCsv, pageOf, pageIndex, optionsOf, standings, scoredItems } from './model.js';
import { itemPanel, legend, colorsFor, table, fitLabels, choicePanel, standingsList, tableName, LETTERS } from './chart.js';
import { exitBoard } from './exit-board.js';

const newRoundId = () => `r${new Date().toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 6)}`;
const slug = (s) => (s || 'poll').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'poll';
const URL_TEXT = 'kennyeaswaran.org/socsci19/poll';
// A recall game's round starts with tables naming themselves, and keeps the
// pages shown so far and the standings in the config for phones to read.
const startFor = (sid) => (setById(sid)?.scored ? { naming: true, shown: [], standings: [], names: {}, locked: [] } : {});

export function mountBoard(root, store) {
  const st = { user: undefined, config: undefined, answers: [], error: null };
  let offAnswers = null; let round = null; let busy = false; let numbers = false; let before = 0;
  let view = 'results'; let names = {}; let offNames = null; let nameTimer = null;
  root.classList.add('board');

  const fail = (e) => { st.error = e; render(); };
  // While the exit ticket is open, it has the whole screen.
  const ex = exitBoard(store, { onChange: () => render(), fail });
  function gate() {
    const box = (title, text, ...kids) => { root.replaceChildren(h('div', { class: 'gate' }, h('h1', {}, title), text && h('p', {}, text), kids)); return true; };
    if (st.error) {
      const denied = st.error.code === 'permission-denied';
      return box(denied ? 'This account can’t open this page' : 'Can’t reach the class database',
        denied ? `You’re signed in as ${st.user?.email}. Use the Google address named in the database rules.` : 'Check your connection, then reload.',
        h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: () => location.reload() }, 'Reload'),
          denied && h('button', { class: 'btn', onclick: async () => { await store.signOut(); location.reload(); } }, 'Sign out')));
    }
    if (st.user === undefined || (st.user && st.config === undefined)) return box('Loading…');
    if (st.user === null) {
      const msg = h('p', { class: 'bad-text' });
      return box('Instructor sign-in', 'This page runs the poll on the projector. Students use the main page and don’t sign in.',
        h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: async () => { try { await store.signIn(); } catch (e) { msg.textContent = `Sign-in didn’t finish (${e.code || e.message}).`; } } }, 'Sign in with Google'),
          h('a', { class: 'btn', href: './' }, 'Student page')), msg);
    }
    if (ex.isOpen()) return false;
    if (st.config === null || !setById(st.config.setId)) {
      return box('Start a round', 'A round is one class’s answers to one question set.', newRoundForm(),
        h('p', {}, 'Or ', h('button', { class: 'linkish', type: 'button', onclick: () => ex.openDialog(setup) }, 'open the exit ticket'), '.'), setup);
    }
    return false;
  }

  function newRoundForm() {
    const name = h('input', { class: 'field', value: `${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`, 'aria-label': 'Round name' });
    const pick = h('select', { class: 'field', 'aria-label': 'Question set' }, SETS.map((s) => h('option', { value: s.id, selected: s.id === ((st.config && S()?.next) || st.config?.setId) }, s.title)));
    const msg = h('p', { class: 'bad-text' });
    return h('div', { class: 'stack' }, h('label', {}, 'Question set', pick), h('label', {}, 'Round name', name),
      h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: async () => { try { await store.startRound(newRoundId(), name.value.trim() || 'Round', pick.value, startFor(pick.value)); setup.close?.(); } catch (e) { e.code === 'permission-denied' ? fail(e) : (msg.textContent = e.message); } } }, 'Start round')), msg);
  }

  // ---- the page ---------------------------------------------------------------
  const top = h('header');
  const stage = h('main', { class: 'stage' });
  const foot = h('footer');
  const setup = h('dialog', { class: 'setup', onclick: (e) => { if (e.target === setup) setup.close(); } });
  const page = [top, stage, foot, setup];

  const S = () => setById(st.config.setId);
  const P = () => (st.config.page ? pageOf(S(), st.config.page) : null);

  function join(big = false) {
    const t = P() ? tally(S(), P(), st.answers) : { n: 0, complete: 0 };
    return h('div', { class: big ? 'join big' : 'join' },
      h('img', { src: 'qr.svg', alt: `QR code for ${URL_TEXT}`, width: 120, height: 120 }),
      h('div', {}, h('p', { class: 'url' }, URL_TEXT), P() && h('p', { class: 'count' }, plural(t.n, 'answer')), P() && t.n > 0 && t.complete < t.n && h('p', { class: 'sub' }, `${t.complete} answered every question`)));
  }

  function renderTop() {
    const set = S(); const p = P();
    fill(top, h('div', { class: 'titles' },
      h('p', { class: 'kicker' }, h('span', {}, set.title), p && h('span', { class: 'pageno' }, `Page ${pageIndex(set, p.id) + 1} of ${set.pages.length}`)),
      h('h1', {}, standingsOn() ? (lastShown() ? 'Final standings' : 'Standings') : p ? p.title : st.config.roundName)),
    st.config.state !== 'shown' || !p ? null : join());
  }

  function renderStage() {
    const set = S(); const p = P();
    if (!p) return fill(stage, h('div', { class: 'ready' }, join(true), set.scored ? namingPanel()
      : h('p', {}, 'Scan the code, or go to ', h('strong', {}, URL_TEXT), '. Keep the page open; the questions appear by themselves.')));
    if (standingsOn()) return fill(stage, h('div', { class: 'standwrap' }, standingsList(st.config.standings, st.config.names, outOf())));
    const t = tally(set, p, st.answers);
    if (st.config.state === 'shown' && set.scored) {
      return fill(stage, h('div', { class: 'quizres' }, p.items.map((it) => choicePanel(set, p, it, t.items[it.id]))));
    }
    if (st.config.state === 'shown') {
      const opts = optionsOf(set, p, p.items[0]);
      if (numbers) return fill(stage, h('div', { class: 'tablewrap' }, table(set, p, t)));
      fill(stage, h('div', { class: 'results' }, legend(opts, colorsFor(opts)),
        h('div', { class: 'panels', style: { '--rows': Math.ceil(p.items.length / (p.items.length > 4 ? 2 : 1)), '--cols': p.items.length > 4 ? 2 : 1 } }, p.items.map((it) => itemPanel(set, p, it, t.items[it.id])))));
      return fitLabels(stage);
    }
    const fresh = before; before = t.n;
    fill(stage, h('div', { class: 'voting' },
      set.scored ? h('div', { class: 'qcol' }, p.items.map((it) => [h('p', { class: 'prompt' }, it.text), h('ol', { class: 'qlist options' }, optionsOf(set, p, it).map((o, i) => h('li', {}, h('span', { class: 'letter' }, LETTERS[i]), o.label)))]))
        : h('div', { class: 'qcol' }, p.prompt && h('p', { class: 'prompt' }, p.prompt),
          h('ol', { class: `qlist${p.items.length > 7 ? ' long' : ''}` }, p.items.map((it) => h('li', {}, it.text)))),
      h('div', { class: 'side' }, join(true),
        h('div', { class: 'strokes', 'aria-hidden': 'true' }, marks(t.n, fresh)),
        h('p', { class: 'statehint' }, st.config.state === 'open' ? 'Voting is open' : 'Voting is closed'))));
  }

  // ---- recall games ----
  const standingsOn = () => S().scored && view === 'standings' && (st.config.shown || []).length > 0;
  const lastShown = () => { const set = S(); return st.config.page === set.pages[set.pages.length - 1].id && st.config.state === 'shown'; };
  const outOf = () => S().pages.filter((p) => (st.config.shown || []).includes(p.id)).reduce((k, p) => k + scoredItems(p).length, 0);
  function toggleStandings() { view = view === 'standings' ? 'results' : 'standings'; render(); }
  const namesNow = () => ({
    names: Object.fromEntries(Object.entries(names).filter(([, v]) => v.name && !v.locked).map(([t, v]) => [t, v.name])),
    locked: Object.entries(names).filter(([, v]) => v.locked).map(([t]) => Number(t)),
  });
  // The names travel in the config too, so phones see their table's name.
  function syncNames() {
    if (!st.config?.naming) return;
    const now = namesNow();
    if (JSON.stringify(now.names) === JSON.stringify(st.config.names || {}) && JSON.stringify(now.locked) === JSON.stringify(st.config.locked || [])) return;
    clearTimeout(nameTimer);
    nameTimer = setTimeout(() => { if (st.config?.naming) store.saveConfig({ ...namesNow(), v: Date.now() }).catch(fail); }, 600);
  }
  function namingPanel() {
    const open = st.config.naming;
    return h('div', { class: 'naming' },
      h('h2', {}, open ? 'Name your table' : 'Table names'),
      h('p', {}, open ? ['Scan the code, or go to ', h('strong', {}, URL_TEXT), ', pick your table, and give it a name. Names can change until the first results.'] : 'Names are set for today.'),
      h('ol', { class: 'tablenames' }, Array.from({ length: 18 }, (_, i) => i + 1).map((n) => {
        const v = names[n]; const named = v?.name && !v.locked;
        return h('li', { class: named ? 'named' : '' }, h('span', { class: 'n' }, String(n)), h('span', { class: 'nm' }, named ? v.name : v?.locked ? `Table ${n}` : '—'),
          named && h('button', { class: 'linkish', type: 'button', title: 'Remove this name: the table goes back to its number and can\u2019t rename itself', onclick: () => store.lockName(st.config.roundId, n).catch(fail) }, 'Remove'));
      })));
  }

  function primary() {
    const set = S(); const p = P(); const i = p ? pageIndex(set, p.id) : -1;
    if (!p) return ['Start page 1', () => go(set.pages[0].id, 'open')];
    if (st.config.state === 'open') return ['Show results', () => show(p)];
    if (st.config.state === 'closed' && !st.answers.some((a) => a.page === p.id)) return ['Start voting', () => go(p.id, 'open')];
    if (st.config.state === 'closed') return ['Show results', () => show(p)];
    if (i < set.pages.length - 1) return [`Next: ${set.pages[i + 1].title}`, () => go(set.pages[i + 1].id, 'open')];
    if (set.scored && view !== 'standings') return ['Final standings', () => { view = 'standings'; render(); }];
    const after = set.next && setById(set.next);
    if (after) return [`Next: ${after.title}`, () => nextRound(after.id)];
    return ['Back to the start', () => go(null, 'closed')];
  }
  // A set can name the one that follows it in class (`next`); its last page then
  // offers a fresh round of that set, with the same round name.
  async function nextRound(sid) {
    busy = true; renderFoot();
    try { await store.startRound(newRoundId(), st.config.roundName, sid, startFor(sid)); } catch (e) { return fail(e); }
    busy = false; numbers = false; render();
  }

  function renderFoot() {
    const set = S(); const p = P(); const [label, act] = primary();
    fill(foot,
      h('nav', { class: 'pages', 'aria-label': 'Pages' }, set.pages.map((pg, k) => h('button', {
        type: 'button', class: 'pg', 'aria-current': pg.id === p?.id ? 'page' : null, title: pg.title, disabled: busy,
        onclick: () => (pg.id === p?.id ? null : st.answers.some((a) => a.page === pg.id) ? show(pg) : go(pg.id, 'closed')),
      }, String(k + 1)))),
      h('span', { class: 'status' }, st.config.roundName),
      p && st.config.state === 'shown' && !set.scored && h('button', { class: 'btn small', type: 'button', onclick: () => { numbers = !numbers; renderStage(); renderFoot(); } }, numbers ? 'Chart' : 'Numbers'),
      set.scored && (st.config.shown || []).length > 0 && h('button', { class: 'btn small', type: 'button', onclick: toggleStandings }, standingsOn() ? 'Back to the question' : 'Standings'),
      p && st.config.state !== 'open' && st.answers.some((a) => a.page === p.id) && h('button', { class: 'btn small', type: 'button', disabled: busy, onclick: () => go(p.id, 'open') }, 'Reopen voting'),
      h('button', { class: 'btn small', type: 'button', onclick: () => ex.openDialog(setup) }, 'Exit ticket'),
      h('button', { class: 'btn small', type: 'button', onclick: openSetup }, 'Setup'),
      h('button', { class: 'btn main', type: 'button', disabled: busy, onclick: act, id: 'primary' }, label));
  }

  async function go(pid, state) {
    busy = true; renderFoot();
    try { await store.saveConfig({ page: pid, state, result: null, v: Date.now() }); } catch (e) { return fail(e); }
    busy = false; numbers = false; view = 'results'; renderFoot();
  }
  async function show(p) {
    busy = true; renderFoot();
    try {
      // Close voting first, and give answers already on their way a moment to
      // arrive, so the counts shown include every phone that tapped in time.
      if (st.config.state === 'open') { await store.saveConfig({ state: 'closed', v: Date.now() }); await new Promise((r) => setTimeout(r, 1500)); }
      const t = tally(S(), p, st.answers);
      const result = { page: p.id, n: t.n, complete: t.complete, items: t.items };
      let game = {};
      if (S().scored) {
        // Points for every page shown so far; names stop changing at the first results.
        const shown = [...new Set([...(st.config.shown || []), p.id])];
        const sc = standings(S(), shown, st.answers);
        result.tables = sc.pages[p.id] || {};
        clearTimeout(nameTimer);
        game = { shown, standings: sc.rows, naming: false, ...namesNow() };
      }
      await store.writeResult(st.config.roundId, p.id, result);
      // The counts go in the config too, so phones show them the moment the page changes.
      await store.saveConfig({ page: p.id, state: 'shown', result, ...game, v: Date.now() });
    } catch (e) { return fail(e); }
    busy = false; renderFoot();
  }

  function openSetup() {
    const past = h('div', {}, h('p', { class: 'muted' }, 'Loading…'));
    fill(setup, h('h2', {}, 'Setup'),
      h('p', {}, 'Current round: ', h('strong', {}, st.config.roundName), ` (${S().title})`),
      h('p', { class: 'row' }, h('button', { class: 'btn', disabled: !st.answers.length, onclick: () => save(`${slug(st.config.roundName)}.csv`, toCsv(S(), st.answers)) }, 'Download this round'),
        h('a', { class: 'btn', href: './', target: '_blank' }, 'Student page')),
      h('h3', {}, 'Start a new round'), newRoundForm(),
      h('h3', {}, 'Earlier rounds'), past,
      h('p', { class: 'row' }, !store.demo && h('button', { class: 'linkish', onclick: () => store.signOut() }, 'Sign out'), h('button', { class: 'btn', onclick: () => setup.close() }, 'Close')));
    setup.showModal();
    store.listRounds().then((l) => fill(past, h('ul', { class: 'plain' }, l.map((r) => h('li', { class: 'row' }, h('span', { class: 'grow' }, r.name, setById(r.setId) && `: ${setById(r.setId).title}`, r.id === st.config.roundId && ' (current)'),
      h('button', { class: 'btn small', onclick: async () => { const s = setById(r.setId); if (s) save(`${slug(r.name)}.csv`, toCsv(s, await store.readRound(r.id))); } }, 'Download')))))).catch((e) => fill(past, h('p', { class: 'bad-text' }, e.message)));
  }
  function save(name, csv) { const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv' })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

  addEventListener('keydown', (e) => {
    if (!st.config || ex.isOpen() || setup.open || ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(e.target.tagName) || busy) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); primary()[1](); }
    if ((e.key === 'n' || e.key === 'N') && !S().scored) { numbers = !numbers; renderStage(); renderFoot(); }
    if ((e.key === 's' || e.key === 'S') && S().scored && (st.config.shown || []).length) toggleStandings();
  });

  let resized = null;
  addEventListener('resize', () => { clearTimeout(resized); resized = setTimeout(() => { if (st.config && root.contains(top) && !ex.isOpen() && st.config.state === 'shown') renderStage(); }, 200); });

  function render() {
    if (gate()) return;
    if (!root.contains(top)) root.replaceChildren(...page);
    root.classList.toggle('exiting', ex.isOpen());
    if (ex.isOpen()) { ex.renderTop(top); ex.renderStage(stage); ex.renderFoot(foot); return; }
    renderTop(); renderStage(); renderFoot();
  }

  let offUser = () => {}; let offConfig = null; let offExit = null;
  queueMicrotask(() => { offUser = store.watchUser((u) => {
    st.user = u || null; st.error = null; offConfig?.(); offConfig = null; offExit?.(); offExit = null;
    if (!st.user) { offAnswers?.(); offAnswers = null; round = null; st.config = undefined; return render(); }
    render();
    offExit = ex.watch();
    offConfig = store.watchConfig((c) => {
      st.config = c;
      if (c && c.roundId !== round) {
        offAnswers?.(); round = c.roundId; st.answers = []; before = 0; view = 'results';
        offNames?.(); offNames = null; names = {};
        if (setById(c.setId)?.scored) offNames = store.watchNames(round, (n) => { names = n; syncNames(); if (st.config && !st.config.page && !ex.isOpen()) renderStage(); }, fail);
        offAnswers = store.watchAnswers(round, (a) => { st.answers = a; if (st.config && !st.error && !ex.isOpen() && setById(st.config.setId)) { renderTop(); if (st.config.state !== 'shown') renderStage(); renderFoot(); } }, fail);
      }
      render();
    }, fail);
  }); });
  return () => { offUser(); offConfig?.(); offAnswers?.(); offExit?.(); offNames?.(); };
}
