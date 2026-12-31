// The projector and one phone side by side, with made-up answers from a class
// of 100; nothing is sent anywhere.
import { h } from '../../shared/dom.js';
import { memoryStore } from './store-memory.js';
import { mountStudent } from './student.js';
import { mountBoard } from './board.js';
import { setById } from './sets.js';
import { pageOf } from './model.js';
import { simAnswers } from './sim.js';
import { mountExitAdmin } from './exit-admin.js';
import { newCode } from './exit-model.js';
const asked = new URLSearchParams(location.search).get('set'); // demo.html?set=ai-or-not
const store = memoryStore({ setId: setById(asked) ? asked : 'ai-use-survey' }); let config; store.watchConfig((c) => { config = c; });
if (setById(asked)?.scored) store.startRound('demo-game', 'Demo', asked, { naming: true, shown: [], standings: [], names: {}, locked: [] });
const NAMES = ['Deep Blue Crew', 'Loaded Dice', 'The Wrappers', 'Shakey', 'Team ELIZA', 'Base Models', 'Stochastic Parrots', 'Turing Testers', 'Next Token', 'Big Files'];
const phone = h('div', { class: 'phone' }); let screen = h('div', { class: 'screen' });
let seed = 3; let timer = null;
const SAY = ['That the post office used AI in the 1990s', 'How many things count as AI', 'A thermostat counting as AI', 'How much people disagreed', 'The tree book'];
const ASK = ['Tool versus agent', 'Why a child isn’t AI', 'Symbolic versus neural', 'What counts as learning', 'More about recommenders'];
async function simExit() {
  const ex = store.exitConfig(); const num = store.latestNumber(ex.meeting); let k = 0;
  timer = setInterval(async () => {
    for (let i = 0; i < 3 && k < 100; i++, k++) {
      try { await store.saveTicket(ex.meeting, `demo${k}x${seed}`, { surprise: SAY[(k + seed) % 5], confusion: ASK[(k * 3 + seed) % 5] }); await store.claimCode(ex.meeting, newCode(), num); } catch { /* closed */ }
    }
    if (k >= 100) { clearInterval(timer); timer = null; seed++; }
  }, 150);
}
const go = h('button', { class: 'btn main', type: 'button', onclick: () => {
  if (timer) return;
  if (store.exitConfig()?.state === 'open') return simExit();
  if (setById(config.setId)?.scored && !config.page && config.naming) { NAMES.forEach((n, i) => store.saveName(config.roundId, i + 1, n).catch(() => {})); return; }
  const page = config?.page && pageOf(setById(config.setId), config.page);
  if (!page || config.state !== 'open') { go.textContent = 'Open a page for voting first'; setTimeout(() => { go.textContent = 'Simulate 100 phones'; }, 2000); return; }
  const all = simAnswers(setById(config.setId), page, 100, seed++); let k = 0;
  timer = setInterval(async () => {
    for (const a of all.slice(k, k + 4)) { try { await store.saveAnswers(a.device, a.page, a.answers, a.table); } catch { /* closed */ } }
    k += 4; if (k >= all.length) { clearInterval(timer); timer = null; }
  }, 120);
} }, 'Simulate 100 phones');
// The right side can also show the instructor's exit-ticket page.
let admin = false;
const swap = h('button', { class: 'btn', type: 'button', onclick: () => {
  admin = !admin; swap.textContent = admin ? 'Back to the projector' : 'Instructor page: exit tickets';
  const fresh = h('div', { class: 'screen' }); screen.replaceWith(fresh); screen = fresh;
  if (admin) { screen.classList.add('scroll'); mountExitAdmin(screen, store); } else mountBoard(screen, store);
} }, 'Instructor page: exit tickets');
document.getElementById('app').replaceChildren(h('div', { class: 'demo' },
  h('header', {}, h('p', {}, h('strong', {}, 'Demo with made-up answers.'), ' Nothing here is saved or sent.'), swap, go),
  h('div', { class: 'split' }, phone, screen)));
mountStudent(phone, store, { remember: false });
mountBoard(screen, store);
