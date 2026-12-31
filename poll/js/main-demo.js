// The projector and one phone side by side, with made-up answers from a class
// of 100; nothing is sent anywhere.
import { h } from '../../shared/dom.js';
import { memoryStore } from './store-memory.js';
import { mountStudent } from './student.js';
import { mountBoard } from './board.js';
import { setById } from './sets.js';
import { pageOf } from './model.js';
import { simAnswers } from './sim.js';
const asked = new URLSearchParams(location.search).get('set'); // demo.html?set=ai-or-not
const store = memoryStore({ setId: setById(asked) ? asked : 'ai-use-survey' }); let config; store.watchConfig((c) => { config = c; });
const phone = h('div', { class: 'phone' }); const screen = h('div', { class: 'screen' });
let seed = 3; let timer = null;
const go = h('button', { class: 'btn main', type: 'button', onclick: () => {
  if (timer) return;
  const page = config?.page && pageOf(setById(config.setId), config.page);
  if (!page || config.state !== 'open') { go.textContent = 'Open a page for voting first'; setTimeout(() => { go.textContent = 'Simulate 100 phones'; }, 2000); return; }
  const all = simAnswers(setById(config.setId), page, 100, seed++); let k = 0;
  timer = setInterval(async () => {
    for (const a of all.slice(k, k + 4)) { try { await store.saveAnswers(a.device, a.page, a.answers, a.table); } catch { /* closed */ } }
    k += 4; if (k >= all.length) { clearInterval(timer); timer = null; }
  }, 120);
} }, 'Simulate 100 phones');
document.getElementById('app').replaceChildren(h('div', { class: 'demo' },
  h('header', {}, h('p', {}, h('strong', {}, 'Demo with made-up answers.'), ' Nothing here is saved or sent.'), go),
  h('div', { class: 'split' }, phone, screen)));
mountStudent(phone, store, { remember: false });
mountBoard(screen, store);
