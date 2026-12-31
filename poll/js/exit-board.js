// The exit ticket on the projector: the steps, a number that changes every
// 30 seconds (students type it to get an attendance code, which shows they
// were in the room), and how many tickets have come in.
import { h, fill, plural } from '../../shared/dom.js';
import { newNumber, NUMBER_EVERY, NUMBER_GOOD_FOR, meetingOf, meetingLabel, meetingShort } from './exit-model.js';

const URL_TEXT = 'kennyeaswaran.org/socsci19/poll';
const NOTE_KEY = 'class-poll:exit-note';
const recall = () => { try { return localStorage.getItem(NOTE_KEY) || ''; } catch { return ''; } };
const keepNote = (v) => { try { localStorage.setItem(NOTE_KEY, v); } catch { /* private window */ } };

export function exitBoard(store, { onChange, fail }) {
  let cfg; let counts = { tickets: 0, codes: 0 }; let offCounts = null; let countsFor = null;
  let running = false; let timer = null; let shown = []; let current = null; let currentAt = 0; let trouble = false;
  let numEl = null; let barEl = null; let countEl = null; let footCount = null; let busy = false;

  const isOpen = () => cfg?.state === 'open';

  function watch() {
    const off = store.watchExit((c) => { cfg = c; sync(); onChange(); }, fail);
    return () => { off(); stop(); offCounts?.(); offCounts = null; countsFor = null; };
  }
  function sync() {
    if (!isOpen()) return stop();
    if (countsFor !== cfg.meeting) {
      offCounts?.(); countsFor = cfg.meeting;
      offCounts = store.watchExitCounts(cfg.meeting, (n) => { counts = n; showCounts(); }, fail);
    }
    if (!running) { running = true; tick(); }
  }
  function stop() { running = false; clearTimeout(timer); timer = null; shown = []; current = null; trouble = false; }

  // A new number goes on the screen only once the database has it, and old
  // ones come off the database's list a little after they stop being accepted.
  async function tick() {
    if (!running || !isOpen()) return;
    const m = cfg.meeting; const now = Date.now();
    const n = newNumber(shown.map((x) => x.n));
    const drop = shown.filter((x) => now - x.at > NUMBER_GOOD_FOR + NUMBER_EVERY).map((x) => x.n);
    try {
      await store.showNumber(m, n, drop);
      if (!running) return;
      shown = shown.filter((x) => !drop.includes(x.n)).concat({ n, at: now }); current = n; currentAt = Date.now(); trouble = false;
      timer = setTimeout(tick, NUMBER_EVERY);
    } catch (e) {
      if (e.code === 'permission-denied') return fail(e);
      trouble = true; timer = setTimeout(tick, 5000);
    }
    showNumber();
  }

  function showNumber() {
    if (!numEl) return;
    numEl.textContent = current || '····';
    // The bar empties as the number's 30 seconds run out, even after a redraw.
    if (barEl) fill(barEl, current && !trouble ? h('span', { style: { 'animation-duration': `${NUMBER_EVERY}ms`, 'animation-delay': `-${Math.min(Date.now() - currentAt, NUMBER_EVERY)}ms` } }) : null);
    numEl.parentElement.classList.toggle('trouble', trouble);
  }
  function showCounts() {
    if (countEl) countEl.textContent = plural(counts.tickets, 'ticket');
    if (footCount) footCount.textContent = `${plural(counts.tickets, 'ticket')}, ${plural(counts.codes, 'attendance code')}`;
  }

  function renderTop(top) {
    fill(top, h('div', { class: 'titles' }, h('p', { class: 'kicker' }, h('span', {}, meetingLabel(cfg.meeting))), h('h1', {}, 'Exit ticket')));
  }
  function renderStage(stage) {
    numEl = h('p', { class: 'num', 'aria-live': 'off' }); barEl = h('div', { class: 'timebar', 'aria-hidden': 'true' });
    countEl = h('p', { class: 'count' });
    fill(stage, h('div', { class: 'exitstage' },
      h('div', { class: 'exitsteps' },
        h('ol', {}, h('li', {}, 'Open the class poll'), h('li', {}, 'Write your two answers'), h('li', {}, 'Type this number, then check in with the code you get')),
        h('div', { class: 'bignum' }, h('p', { class: 'label' }, 'Number to type'), numEl, barEl,
          h('p', { class: 'troublenote' }, 'Reconnecting… if this lasts, check the projector computer’s connection.'))),
      h('div', { class: 'join big' }, h('img', { src: 'qr.svg', alt: `QR code for ${URL_TEXT}`, width: 120, height: 120 }),
        h('div', {}, h('p', { class: 'url' }, URL_TEXT), countEl))));
    showNumber(); showCounts();
  }
  function renderFoot(foot) {
    footCount = h('span', { class: 'status grow' });
    fill(foot, h('span', { class: 'status' }, `Exit ticket open: ${meetingShort(cfg.meeting)}`), footCount,
      h('button', { class: 'btn main', type: 'button', id: 'primary', disabled: busy, onclick: close }, 'Close exit ticket'));
    showCounts();
  }
  async function close() {
    busy = true; onChange();
    try { await store.closeExit(); } catch (e) { busy = false; return fail(e); }
    busy = false; onChange();
  }

  function openDialog(dialog) {
    const m = meetingOf();
    const note = h('textarea', { class: 'field', rows: 3, 'aria-label': 'Message after sending' }); note.value = recall();
    const msg = h('p', { class: 'bad-text' });
    fill(dialog, h('h2', {}, 'Exit ticket'),
      h('p', {}, `For ${meetingLabel(m)}. Phones switch to the exit ticket. The screen shows a number that changes every 30 seconds; a student who types it in gets an attendance code and a link to the attendance form.`),
      h('label', {}, 'Message on phones after a ticket is sent (optional)', note),
      h('p', { class: 'muted small' }, 'Addresses starting with https:// become links: a reminder about a form due next time, say.'),
      h('p', { class: 'row' }, h('button', { class: 'btn main', type: 'button', onclick: async (e) => {
        e.target.disabled = true;
        try { keepNote(note.value.trim()); await store.openExit(m, note.value.trim()); dialog.close(); } catch (err) { e.target.disabled = false; err.code === 'permission-denied' ? fail(err) : (msg.textContent = err.message); }
      } }, 'Open the exit ticket'), h('button', { class: 'btn', type: 'button', onclick: () => dialog.close() }, 'Cancel')), msg);
    dialog.showModal();
  }

  return { watch, isOpen, renderTop, renderStage, renderFoot, openDialog };
}
