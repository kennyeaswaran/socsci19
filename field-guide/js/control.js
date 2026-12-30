// The instructor's page: move the room from writing to testing to the key,
// and run the chatbot step on the projector.
import { h, fill } from '../../shared/dom.js';
import { TASKS, TASK_ORDER } from './tasks.js';
import { score, readList, chatbotPrompt } from './score.js';

const PHASES = [['write', 'Writing rules', 'Tables see only the 12 labeled examples.'], ['test', 'Testing', 'The 25 numbered test items appear; hosts mark what the rulebook says.'], ['key', 'Answer key', 'Each laptop shows the key and its rulebook’s score.']];

export function mountGuideControl(root, store) {
  let user; let config; let error = null; let busy = false;
  root.classList.add('guide', 'gc');

  function gate() {
    const box = (title, body, ...kids) => { root.replaceChildren(h('div', { class: 'gate' }, h('h1', {}, title), body && h('p', {}, body), kids)); return true; };
    if (error) return box(error.code === 'permission-denied' ? 'This account can’t change the phase' : 'Can’t reach the class database',
      error.code === 'permission-denied' ? `You’re signed in as ${user?.email}. Use the Google address named in the database rules.` : 'Check your connection, then reload.',
      h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: () => location.reload() }, 'Reload')));
    if (user === undefined) return box('Loading…');
    if (user === null) {
      const msg = h('p', { class: 'bad-text' });
      return box('Instructor sign-in', 'This page is for the instructor. Tables use the main page.',
        h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: async () => { try { await store.signIn(); } catch (e) { msg.textContent = `Sign-in didn’t finish (${e.code || e.message}).`; } } }, 'Sign in with Google'), h('a', { class: 'btn', href: './' }, 'Tables’ page')), msg);
    }
    return false;
  }

  const phases = h('div', { class: 'phases' });
  const bots = h('div', { class: 'bots' });
  const page = h('div', { class: 'wrap' },
    h('header', { class: 'top' }, h('h1', {}, 'Field guide: setup'), h('nav', { class: 'row' }, h('a', { href: './', target: '_blank' }, 'Tables’ page'), !store.demo && h('button', { class: 'linkish', onclick: () => store.signOut() }, 'Sign out'))),
    h('section', {}, h('h2', {}, 'Phase'), phases),
    h('section', {}, h('h2', {}, 'The chatbot'), h('p', { class: 'muted' }, 'Give a chatbot the five labeled examples and the 25 test items, then paste its answer here to score it against the key.'), bots));

  function renderPhases() {
    const cur = config?.phase || 'write';
    fill(phases, PHASES.map(([id, name, what]) => h('button', { type: 'button', class: 'phasebtn', 'aria-pressed': String(id === cur), disabled: busy, onclick: async () => {
      busy = true; renderPhases();
      try { await store.saveConfig({ phase: id }); } catch (e) { error = e; render(); }
      busy = false; renderPhases();
    } }, h('strong', {}, name), h('span', {}, what))));
  }

  function bot(t) {
    const prompt = chatbotPrompt(t);
    const out = h('div', { class: 'scored', 'aria-live': 'polite' });
    const paste = h('textarea', { class: 'field', rows: 5, placeholder: '1. Snowy Egret\n2. …', 'aria-label': `The chatbot’s answer for ${t.name}`, oninput: () => {
      const got = readList(t, paste.value); const s = score(t, got);
      fill(out, paste.value.trim() && [
        h('p', {}, h('strong', {}, `${s.right} of ${s.total} right`), s.answered < s.total ? `, ${s.total - s.answered} not read` : '', h('span', { class: 'muted' }, '. Each row: the item, what the chatbot said, the key.')),
        h('ol', { class: 'cmp' }, t.test.map((it) => h('li', { class: !got[it.n] ? 'missing' : got[it.n] === it.label ? 'right' : 'wrong' },
          h('span', {}, String(it.n)), h('span', {}, got[it.n] ? t.labels[got[it.n]] : '—'), h('span', { class: 'muted' }, t.labels[it.label])))),
      ]);
    } });
    const copy = h('button', { class: 'btn small', type: 'button', onclick: async () => {
      try { await navigator.clipboard.writeText(prompt); copy.textContent = 'Copied'; } catch { copy.textContent = 'Select the text below instead'; }
      setTimeout(() => { copy.textContent = 'Copy the prompt'; }, 2500);
    } }, 'Copy the prompt');
    return h('details', { class: 'bot' }, h('summary', {}, t.name),
      h('div', { class: 'stack' },
        h('div', { class: 'row' }, copy, t.kind === 'photo' && [
          h('a', { class: 'btn small', href: `img/${t.id}/chatbot-examples.jpg`, download: `${t.id}-examples.jpg` }, 'First picture: examples'),
          h('a', { class: 'btn small', href: `img/${t.id}/chatbot-test.jpg`, download: `${t.id}-test.jpg` }, 'Second picture: test items')]),
        h('pre', { class: 'prompt' }, prompt),
        paste, out));
  }

  function render() {
    if (gate()) return;
    if (!root.contains(page)) { root.replaceChildren(page); fill(bots, TASK_ORDER.map((id) => bot(TASKS[id]))); }
    renderPhases();
  }

  queueMicrotask(() => store.watchUser((u) => {
    user = u || null; render();
    if (user) store.watchConfig((c) => { config = c; render(); }, (e) => { error = e; render(); });
  }));
}
