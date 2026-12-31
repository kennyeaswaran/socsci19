// The exit ticket on a student's phone: two answers and the number on the
// screen, then the student's own attendance code and the attendance form.
// The ticket is saved under a random name made for this meeting only, with no
// table, time or code in it; the code is saved on its own.
import { h, fill } from '../../shared/dom.js';
import { cleanTicket, newCode, linkify, meetingLabel, meetingOf } from './exit-model.js';
import { formLink, CODE_FIELD } from './exit-config.js';

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 18);

export function exitPart({ store, keep, onChange }) {
  let cfg; let rec = null; let draft = { surprise: '', confusion: '' }; let num = '';
  let msg = ''; let busy = false; let editing = false; let built = null;

  const recKey = () => `exit:${cfg.meeting}`;
  function load() {
    rec = keep.get(recKey(), null);
    draft = keep.get(`${recKey()}:draft`, rec?.sent || { surprise: '', confusion: '' });
    num = ''; msg = ''; editing = false;
  }
  const remember = () => { keep.set(recKey(), rec); };

  function apply(c) {
    if (c && cfg && (c.v || 0) < (cfg.v || 0)) return;
    const was = cfg?.meeting; cfg = c;
    if (cfg?.meeting && cfg.meeting !== was) load();
    if (cfg?.state !== 'open') { busy = false; editing = false; }
    built = null; onChange();
  }
  queueMicrotask(() => store.watchExit(apply, () => {}));

  /** On screen while the ticket is open, and afterwards for a student with a code from today. */
  const shows = () => !!cfg && (cfg.state === 'open' || (!!rec?.code && cfg.meeting === meetingOf()));

  function render(body, head) {
    head.querySelector('.kicker').textContent = meetingLabel(cfg.meeting);
    head.querySelector('h1').textContent = 'Exit ticket';
    head.querySelector('.prompt').hidden = true;
    const mode = rec?.code && !editing ? 'done' : 'form';
    const key = `${cfg.meeting}|${mode}|${cfg.state}|${cfg.v}`;
    if (built?.key === key && body.contains(built.el)) return update();
    built = { key, el: mode === 'done' ? done() : form() };
    fill(body, built.el);
    update();
  }

  function form() {
    const box = (id, label, field) => h('label', { class: 'exitfield', for: id }, h('span', {}, label), field);
    const area = (id, k) => h('textarea', { id, class: 'field', rows: 3, maxlength: 1500, oninput: (e) => { draft = { ...draft, [k]: e.target.value }; keep.set(`${recKey()}:draft`, draft); } });
    const a = area('ex-surprise', 'surprise'); a.value = draft.surprise;
    const b = area('ex-confusion', 'confusion'); b.value = draft.confusion;
    const n = h('input', { id: 'ex-num', class: 'field num', inputmode: 'numeric', autocomplete: 'off', maxlength: 4, pattern: '[0-9]*', value: num, oninput: (e) => { num = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.value = num; } });
    return h('form', { class: 'exitform', onsubmit: (e) => { e.preventDefault(); send(); } },
      box('ex-surprise', 'One thing that surprised you today', a),
      box('ex-confusion', 'One thing that confused you, or that you’d like to hear more about', b),
      !rec?.code && box('ex-num', 'The number on the screen right now', n),
      h('p', { class: 'exitmsg bad-text', 'aria-live': 'polite' }),
      h('p', { class: 'row' }, h('button', { class: 'btn main', type: 'submit' }, rec?.code ? 'Save changes' : 'Send'),
        editing && h('button', { class: 'linkish', type: 'button', onclick: () => { editing = false; built = null; onChange(); } }, 'Cancel')),
      h('p', { class: 'muted small' }, 'Your answers are saved without your name.'));
  }

  function done() {
    const copy = h('button', { class: 'btn small', type: 'button', onclick: async () => {
      try { await navigator.clipboard.writeText(rec.code); copy.textContent = 'Copied'; } catch { copy.textContent = 'Copy it by hand'; }
    } }, 'Copy');
    return h('div', { class: 'exitdone' },
      h('p', { class: 'sent' }, 'Sent. Thank you!'),
      h('div', { class: 'codebox' }, h('p', {}, 'Your attendance code'), h('p', { class: 'code' }, rec.code), !CODE_FIELD && copy),
      h('a', { class: 'btn main checkin', href: formLink(rec.code), target: '_blank', rel: 'noopener' }, 'Check in for attendance'),
      h('p', { class: 'muted' }, CODE_FIELD
        ? 'Your code is already in the form. Sign in with your UCI account if it asks, then press Submit.'
        : 'Type this code into the form, then press Submit. Sign in with your UCI account if it asks.'),
      cfg.note && h('div', { class: 'exitnote' }, linkify(cfg.note).map((p) => (typeof p === 'string' ? p : h('a', { href: p.href, target: '_blank', rel: 'noopener' }, p.href)))),
      cfg.state === 'open' && h('button', { class: 'linkish', type: 'button', onclick: () => { editing = true; draft = { ...rec.sent }; built = null; onChange(); } }, 'Change my answers'));
  }

  function update() {
    const m = built?.el.querySelector('.exitmsg'); if (m) m.textContent = msg;
    const b = built?.el.querySelector('button[type=submit]'); if (b) { b.disabled = busy; b.textContent = busy ? 'Sending…' : rec?.code ? 'Save changes' : 'Send'; }
  }
  const say = (t) => { msg = t; busy = false; update(); };

  async function send() {
    if (busy) return;
    const t = cleanTicket(draft);
    if (!t) return say('Write something in both boxes.');
    if (!rec?.code && !/^\d{4}$/.test(num)) return say('Type the 4-digit number that’s on the screen now.');
    busy = true; msg = ''; update();
    const m = cfg.meeting; rec = rec || { id: newId() };
    try { await store.saveTicket(m, rec.id, t); rec.sent = t; remember(); } catch (e) {
      return say(e.code === 'permission-denied' ? 'The exit ticket has closed.' : 'Not sent: check your connection, then try again.');
    }
    if (!rec.code) {
      for (let i = 0; i < 2 && !rec.code; i++) {
        const code = newCode();
        try { await store.claimCode(m, code, num); rec.code = code; remember(); } catch (e) {
          if (e.code !== 'permission-denied') return say('Your answers are saved, but the code didn’t arrive: check your connection, then press Send again.');
        }
      }
      if (!rec.code) {
        num = ''; const n = built?.el.querySelector('#ex-num'); if (n) { n.value = ''; n.focus(); }
        return say(cfg.state === 'open' ? 'Your answers are saved, but that number isn’t on the screen now. Type the number showing now and press Send again.' : 'The exit ticket has closed.');
      }
    }
    busy = false; editing = false; msg = ''; built = null; onChange();
  }

  return { shows, render, apply, fetch: () => store.fetchExit().then(apply, () => {}) };
}
