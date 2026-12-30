// The page students use from home: one sentence, and two optional extras.
import { h, fill, plural } from '../../shared/dom.js';
import { checkItem, LIMITS, LINK_HELP } from './items.js';

const mem = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`failure-items:${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`failure-items:${k}`, JSON.stringify(v)); } catch { /* private window */ } },
};
const num = (n) => n.toLocaleString('en-US');

export function mountStudent(root, store, { remember = true } = {}) {
  const keep = remember ? mem : { get: (k, d) => d, set() {} };
  let config; let failed = false; let sending = false; let touched = false;
  let mine = [];

  const field = (id, label, hint, input) => h('div', { class: 'fieldset' },
    h('label', { for: id }, label), hint && h('p', { class: 'muted hint', id: `${id}-hint` }, hint), input,
    h('p', { class: 'problem', id: `${id}-problem`, 'aria-live': 'polite' }));
  const what = h('textarea', { class: 'field', id: 'what', rows: 3, 'aria-describedby': 'what-hint what-problem', oninput: () => update() });
  const hobby = h('input', { class: 'field', id: 'hobby', autocomplete: 'off', 'aria-describedby': 'hobby-hint hobby-problem', oninput: () => update() });
  const excerpt = h('textarea', { class: 'field', id: 'excerpt', rows: 5, 'aria-describedby': 'excerpt-hint excerpt-problem', oninput: () => update() });
  const link = h('input', { class: 'field', id: 'link', type: 'url', inputmode: 'url', autocomplete: 'off', spellcheck: 'false', placeholder: 'https://chatgpt.com/share/…', 'aria-describedby': 'link-hint link-problem', oninput: () => update(), onblur: () => { touched = true; update(); } });
  const send = h('button', { class: 'btn main big', type: 'submit' }, 'Send');
  const after = h('div', { class: 'after', 'aria-live': 'polite' });
  const list = h('div', { class: 'mine' });

  const form = h('form', { class: 'item-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); submit(); } },
    field('what', 'What went wrong, in one sentence', 'For example: what it said, and what someone who knows the topic would say instead.', what),
    field('hobby', h('span', {}, 'The topic ', h('span', { class: 'opt' }, '(optional)')), 'Your hobby or community, in a few words.', hobby),
    field('excerpt', h('span', {}, 'The part of ChatGPT’s reply that shows it ', h('span', { class: 'opt' }, '(optional)')), 'Paste just the part that matters.', excerpt),
    field('link', h('span', {}, 'A share link to the chat ', h('span', { class: 'opt' }, '(optional)')), 'In the chat, Share at the top right, then Copy link.', link),
    h('p', { class: 'notice private' }, h('strong', {}, 'Leave out your name and anything personal.'), ' Classmates will see what you send.'),
    h('div', { class: 'sendrow' }, send), after);
  const closed = h('p', { class: 'notice' });
  root.classList.add('student');
  root.replaceChildren(
    h('header', {}, h('h1', {}, 'Failure items'),
      h('p', { class: 'lede' }, 'Where did ChatGPT get your topic wrong? Send one or two of the best examples. In week 4, tables will use them to build tests for chatbots.')),
    closed, form, list);

  function update() {
    const { problems } = checkItem({ what: what.value, excerpt: excerpt.value, hobby: hobby.value, link: link.value });
    const say = (id, text) => { const p = root.querySelector(`#${id}-problem`); p.textContent = text || ''; root.querySelector(`#${id}`).setAttribute('aria-invalid', text ? 'true' : 'false'); };
    say('what', problems.what === 'long' ? `That’s ${num(what.value.trim().length)} characters. One sentence is plenty: ${num(LIMITS.what)} at most.` : '');
    say('hobby', problems.hobby === 'long' ? `A few words is enough: ${LIMITS.hobby} characters at most.` : '');
    say('excerpt', problems.excerpt === 'long' ? `That’s ${num(excerpt.value.trim().length)} characters. Cut it to the part that shows the problem: ${num(LIMITS.excerpt)} at most.` : '');
    say('link', problems.link && (touched || link.value.trim().length > 30) ? LINK_HELP[problems.link] : '');
    send.disabled = sending || Object.keys(problems).length > 0;
    send.textContent = sending ? 'Sending…' : 'Send';
    return problems;
  }

  function renderMine() {
    fill(list, mine.length > 0 && [
      h('h2', {}, `You’ve sent ${plural(mine.length, 'item')} from this browser`),
      h('ul', { class: 'sent' }, mine.map((m) => h('li', {},
        h('span', {}, m.what),
        config?.open && h('button', { class: 'linkish', type: 'button', onclick: () => removeMine(m) }, 'Remove')))),
    ]);
  }

  function render() {
    const open = !failed && config && config.open;
    form.hidden = !open; closed.hidden = !!open;
    closed.className = failed ? 'notice bad' : 'notice';
    closed.textContent = failed ? 'This page can’t reach the class database. Check your connection, then reload.'
      : config === undefined ? 'Loading…'
        : config === null ? 'This page isn’t open yet.'
          : 'This page isn’t taking items now.';
    renderMine(); update();
  }

  async function submit() {
    touched = true;
    if (Object.keys(update()).length || sending) return;
    const { item } = checkItem({ what: what.value, excerpt: excerpt.value, hobby: hobby.value, link: link.value });
    sending = true; update();
    const slow = setTimeout(() => fill(after, h('p', { class: 'notice' }, 'Still sending. Keep this page open.')), 6000);
    try {
      const id = await store.submit(item);
      clearTimeout(slow);
      mine = [...mine, { id, what: item.what }]; keep.set(`sent:${config.termId}`, mine);
      what.value = ''; excerpt.value = ''; link.value = ''; touched = false;
      fill(after, h('p', { class: 'notice good' }, h('strong', {}, 'Sent, thank you.'), mine.length < 2 ? ' Send another if you have one.' : ''));
      sending = false; renderMine(); update(); what.focus();
    } catch (e) {
      clearTimeout(slow); sending = false; update();
      fill(after, h('p', { class: 'notice bad' }, e.code === 'permission-denied'
        ? 'Not sent: this page has stopped taking items. Your text is still here.'
        : 'Not sent. Check your connection and try again. Your text is still here.'));
    }
  }

  async function removeMine(m) {
    try {
      await store.remove(m.id);
      mine = mine.filter((x) => x.id !== m.id); keep.set(`sent:${config.termId}`, mine);
      fill(after, h('p', { class: 'notice' }, 'Removed.'));
    } catch (e) {
      fill(after, h('p', { class: 'notice bad' }, e.code === 'permission-denied' ? 'That can’t be removed now that the page has closed.' : 'Couldn’t remove that. Try again.'));
    }
    renderMine();
  }

  let term = null;
  const stop = store.watchConfig((c) => {
    config = c; failed = false;
    if (c && c.termId !== term) { term = c.termId; mine = keep.get(`sent:${term}`, []); }
    render();
  }, () => { failed = true; render(); });
  render();
  return stop;
}
