// The page students use: choose a chatbot, copy a prompt, paste the reply.
import { h, tally, plural } from '../../shared/dom.js';
import { parseNames, parseNumber, nameKey } from './parse.js';
import { NO_ANSWER } from './defaults.js';

const mem = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`ask-chatbots:${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`ask-chatbots:${k}`, JSON.stringify(v)); } catch { /* private window */ } },
};
const newDevice = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 12);

export function mountStudent(root, store, { remember = true } = {}) {
  const keep = remember ? mem : { get: (k, d) => d, set() {} };
  const device = keep.get('device') || newDevice();
  keep.set('device', device);
  let config; let failed = false;
  let bot = keep.get('bot'); let table = keep.get('table');
  let promptId = null; let removed = new Set(); let last = null; let sending = false;
  let sent = {}; let lastValue = {};

  const promptOf = () => config.prompts.find((p) => p.id === promptId);
  const botOf = () => config.bots.find((b) => b.id === bot);

  // Fixed pieces, so typing is never interrupted when the round changes.
  const head = h('h1', {}, 'Same prompt, many chatbots');
  const closed = h('p', { class: 'notice' });
  const botList = h('div', { class: 'chips', role: 'group', 'aria-labelledby': 'q-bot' });
  const promptList = h('div', { class: 'chips', role: 'group', 'aria-labelledby': 'q-prompt' });
  const promptBox = h('div', { class: 'prompt' });
  const paste = h('textarea', { class: 'field', rows: 7, id: 'paste', maxlength: 20000, spellcheck: 'false', oninput: () => { removed = new Set(); last = null; renderCheck(); renderSent(); } });
  const pasteHelp = h('p', { class: 'muted' });
  const check = h('div', { class: 'check', 'aria-live': 'polite' });
  const send = h('button', { class: 'btn main big', type: 'button', onclick: () => submit() }, 'Send');
  const refused = h('button', { class: 'linkish', type: 'button', onclick: () => submit(NO_ANSWER) }, 'It refused, or erased its reply');
  const after = h('div', { class: 'after', 'aria-live': 'polite' });
  const tableSel = h('select', { class: 'field', id: 'table', onchange: (e) => { table = Number(e.target.value) || null; keep.set('table', table); } },
    h('option', { value: '' }, 'Not at a table'), Array.from({ length: 18 }, (_, i) => h('option', { value: i + 1, selected: table === i + 1 }, `Table ${i + 1}`)));
  const form = h('div', { class: 'steps' },
    h('section', {}, h('h2', { id: 'q-bot' }, '1. Which chatbot are you using?'), botList),
    h('section', {}, h('h2', { id: 'q-prompt' }, '2. Ask it this, in a new chat'), promptList, promptBox),
    h('section', {}, h('h2', {}, h('label', { for: 'paste' }, '3. Paste its whole reply here')), pasteHelp, paste, check,
      h('div', { class: 'sendrow' }, send, refused), after),
    h('section', { class: 'tablerow' }, h('label', { for: 'table' }, 'Your table'), tableSel));
  root.classList.add('student');
  root.replaceChildren(head, closed, form);

  function chips(el, items, current, pick, note) {
    el.replaceChildren(...items.map((it) => h('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(it.id === current), onclick: () => pick(it.id),
    }, it.name || it.title, note?.(it))));
  }

  function render() {
    if (failed || !config || !config.open) {
      form.hidden = true; closed.hidden = false;
      closed.className = failed ? 'notice bad' : 'notice';
      closed.textContent = failed ? 'This page can’t reach the class database. Check your connection, then reload.'
        : config === undefined ? 'Loading…'
          : 'This isn’t open yet. Leave the page open and it will start when your instructor does.';
      return;
    }
    form.hidden = false; closed.hidden = true;
    const shown = config.prompts.filter((p) => p.show);
    if (!shown.some((p) => p.id === promptId)) promptId = shown.some((p) => p.id === config.active) ? config.active : shown[0]?.id;
    if (bot !== 'other' && !botOf()) bot = null;
    chips(botList, [...config.bots, { id: 'other', name: 'Another one' }], bot, (id) => { bot = id; keep.set('bot', id); render(); });
    chips(promptList, shown, promptId, (id) => { if (id !== promptId) { promptId = id; paste.value = ''; removed = new Set(); last = null; } render(); },
      (p) => p.id === config.active && shown.length > 1 ? h('span', { class: 'now' }, 'on screen') : null);
    const p = promptOf(); const b = botOf();
    if (!p) { promptBox.replaceChildren(h('p', { class: 'muted' }, 'No prompts are open right now.')); return; }
    const copy = h('button', { class: 'btn', type: 'button', onclick: async () => {
      try { await navigator.clipboard.writeText(p.text); copy.textContent = 'Copied'; } catch {
        const r = document.createRange(); r.selectNodeContents(quote); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); copy.textContent = 'Selected, now copy it';
      }
      setTimeout(() => { copy.textContent = 'Copy prompt'; }, 2500);
    } }, 'Copy prompt');
    const quote = h('blockquote', {}, p.text);
    promptBox.replaceChildren(quote, h('div', { class: 'row' }, copy, b?.url && h('a', { class: 'btn', href: b.url, target: '_blank', rel: 'noopener' }, `Open ${b.name}`)));
    pasteHelp.textContent = p.kind === 'names' ? 'The page picks out the names, so extra text is fine.'
      : p.kind === 'number' ? 'The page picks out the number, so extra text is fine.' : 'Paste it exactly as it came.';
    paste.rows = p.kind === 'number' ? 2 : 7;
    renderCheck(); renderSent();
  }

  function found() {
    const p = promptOf(); if (!p) return null;
    if (p.kind === 'names') return parseNames(paste.value).filter((n) => !removed.has(nameKey(n)));
    if (p.kind === 'number') return parseNumber(paste.value);
    return paste.value.trim().slice(0, 6000);
  }
  function value() {
    const f = found();
    if (Array.isArray(f)) return f.length ? f.join('\n').slice(0, 6000) : '';
    return f === null ? '' : String(f);
  }

  function renderCheck() {
    const p = promptOf(); const f = found(); const any = paste.value.trim().length > 0;
    check.replaceChildren(...(!any || !p ? [] : p.kind === 'names'
      ? (f.length ? [h('p', {}, `Found ${plural(f.length, 'name')}. Tap any that isn’t a name to remove it.`),
        h('div', { class: 'found' }, f.map((n) => h('button', { type: 'button', class: 'name', 'aria-label': `Remove ${n}`, onclick: () => { removed.add(nameKey(n)); renderCheck(); } }, n, h('span', { 'aria-hidden': 'true' }, '×'))))]
        : [h('p', { class: 'notice bad' }, 'No names found. Paste the list itself, with one name per line or commas between names.')])
      : p.kind === 'number'
        ? [f === null ? h('p', { class: 'notice bad' }, 'No number from 1 to 100 found in that reply.') : h('p', {}, 'Found the number ', h('strong', {}, String(f)), '.')]
        : paste.value.trim().length > 6000 ? [h('p', { class: 'muted' }, 'That’s a long reply. The first 6,000 characters will be sent.')] : []));
    const ready = !!bot && !!value();
    send.disabled = sending || !ready;
    refused.disabled = sending || !bot;
    refused.hidden = p?.kind !== 'text' && p?.kind !== 'rubric';
    const name = bot === 'other' ? 'another chatbot' : botOf()?.name;
    send.textContent = sending ? 'Sending…' : !bot ? 'Choose a chatbot first' : `Send ${name}’s reply`;
  }

  function renderSent(msg) {
    const n = sent[promptId] || 0;
    after.replaceChildren(...[
      msg,
      last && !msg && h('div', { class: 'notice good' },
        h('p', {}, h('strong', {}, 'Sent.'), ' Ask again in a new chat and send that reply too.'),
        h('button', { class: 'linkish', type: 'button', onclick: undo }, 'Undo')),
      n > 0 && h('p', { class: 'mine' }, h('span', {}, `You’ve sent ${plural(n, 'reply', 'replies')} to this prompt`), tally(n, last ? n - 1 : n)),
    ].filter(Boolean));
  }

  async function submit(special, again = false) {
    const v = special || value(); const p = promptOf();
    if (!v || !bot || sending) return;
    const tag = `${bot}/${p.id}`;
    if (!special && !again && p.kind !== 'number' && lastValue[tag] === v) {
      renderSent(h('div', { class: 'notice' }, h('p', {}, 'You already sent this exact reply. Did you paste the new one?'),
        h('button', { class: 'linkish', type: 'button', onclick: () => submit(null, true) }, 'It’s a new reply, send it anyway')));
      return;
    }
    sending = true; renderCheck();
    const slow = setTimeout(() => renderSent(h('p', { class: 'notice' }, 'Still sending. Keep this page open.')), 6000);
    try {
      const id = await store.submit({ bot, prompt: p.id, value: v, table: table || null, device });
      last = { id, prompt: p.id }; lastValue[tag] = v;
      sent[p.id] = (sent[p.id] || 0) + 1;
      if (promptId === p.id) paste.value = '';
      removed = new Set(); clearTimeout(slow); sending = false; renderCheck(); renderSent();
    } catch (e) {
      clearTimeout(slow); sending = false; renderCheck();
      renderSent(h('p', { class: 'notice bad' }, e.code === 'permission-denied'
        ? 'Not sent: your instructor has closed this. Your text is still here.'
        : 'Not sent. Check your connection and try again. Your text is still here.'));
    }
  }

  async function undo() {
    const l = last; if (!l) return;
    last = null;
    try { await store.undo(l.id); sent[l.prompt] -= 1; delete lastValue[`${bot}/${l.prompt}`]; renderSent(h('p', { class: 'notice' }, 'Removed.')); }
    catch { last = l; renderSent(h('p', { class: 'notice bad' }, 'Couldn’t undo that. Try again.')); }
  }

  let round = null;
  const stop = store.watchConfig((c) => {
    if (c && c.roundId !== round) { round = c.roundId; sent = {}; last = null; lastValue = {}; }
    config = c; failed = false; render();
  }, () => { failed = true; render(); });
  render();
  return stop;
}
