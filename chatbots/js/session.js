// Shared by the projector and setup pages: sign-in, and one live copy of the
// config, the answers and the groups for the current round.
import { h } from '../../shared/dom.js';

export function session(root, store, { onReady, onChange }) {
  const st = { user: undefined, config: undefined, answers: [], groupDocs: {}, error: null };
  let stops = []; let round = null; let ready = false; let offConfig = null;
  const fail = (e) => { st.error = e; gate(); };

  function gate() {
    const box = (title, text, ...kids) => root.replaceChildren(h('div', { class: 'gate' }, h('h1', {}, title), text && h('p', {}, text), kids));
    ready = false;
    if (st.error) {
      const denied = st.error.code === 'permission-denied';
      return box(denied ? 'This account can’t open this page' : 'Can’t reach the class database',
        denied ? `You’re signed in as ${st.user?.email}. Use the Google address named in the database rules.` : 'Check your connection, then reload.',
        h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: () => location.reload() }, 'Reload'), denied && h('button', { class: 'btn', onclick: async () => { await store.signOut(); location.reload(); } }, 'Sign out')));
    }
    if (st.user === undefined) return box('Loading…');
    if (st.user === null) {
      const msg = h('p', { class: 'bad-text' });
      return box('Instructor sign-in', 'This page is for the instructor. Students use the main page and don’t sign in.',
        h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: async () => { try { await store.signIn(); } catch (e) { msg.textContent = `Sign-in didn’t finish (${e.code || e.message}).`; } } }, 'Sign in with Google'), h('a', { class: 'btn', href: './' }, 'Student page')), msg);
    }
    if (st.config === undefined) return box('Loading…');
    if (st.config === null) {
      const name = h('input', { class: 'field', value: 'Test round', 'aria-label': 'Round name' });
      const msg = h('p', { class: 'bad-text' });
      return box('Start the first round', 'A round holds one class’s answers. This also loads the starting prompts and chatbots.', name,
        h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: async () => { try { await store.startRound(newRoundId(), name.value.trim() || 'Round 1'); } catch (e) { e.code === 'permission-denied' ? fail(e) : (msg.textContent = e.message); } } }, 'Start round')), msg);
    }
    ready = true; onReady(st);
  }

  // Started a moment later, so the page that called this has finished setting up.
  let offUser = () => {};
  queueMicrotask(() => { offUser = store.watchUser((u) => {
    st.user = u || null; st.error = null;
    offConfig?.(); offConfig = null;
    if (!st.user) { stops.forEach((f) => f()); stops = []; round = null; st.config = undefined; return gate(); }
    gate();
    offConfig = store.watchConfig((c) => {
      st.config = c;
      if (c && c.roundId !== round) {
        round = c.roundId; st.answers = []; st.groupDocs = {};
        stops.forEach((f) => f());
        stops = [
          store.watchAnswers(round, (a) => { st.answers = a; if (ready) onChange(st); }, fail),
          store.watchGroups(round, (g) => { st.groupDocs = g; if (ready) onChange(st); }, fail),
        ];
      }
      if (!ready || !c) gate(); else onChange(st);
    }, fail);
  }); });
  return { state: st, stop() { offUser(); offConfig?.(); stops.forEach((f) => f()); } };
}

export const newRoundId = () => `r${new Date().toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 6)}`;

export function groupStatus(s) {
  const wait = s.left ? `${s.left} waiting` : '';
  return {
    off: s.left ? `Claude sorting is off, ${wait}` : '',
    elsewhere: s.left ? `Sorting in another tab, ${wait}` : '',
    cap: `Spending cap reached, ${wait || 'nothing waiting'}`,
    working: `Claude is sorting, ${wait}`,
    idle: s.left ? `Claude is sorting, ${wait}` : 'All sorted',
    error: `Sorting paused: ${s.message}`,
  }[s.kind] || '';
}
