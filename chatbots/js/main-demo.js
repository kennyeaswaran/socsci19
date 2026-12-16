// Everything runs in this page with made-up answers; nothing is sent anywhere.
import { h } from '../../shared/dom.js';
import { memoryStore } from './store-memory.js';
import { mountStudent } from './student.js';
import { mountBoard } from './board.js';
import { mountControl } from './control.js';
import { simulate } from './sim.js';
const store = memoryStore(); let config; store.watchConfig((c) => { config = c; });
let seed = 7; let running = null;
const views = { board: h('div', { class: 'pane' }), control: h('div', { class: 'pane scroll', hidden: true }) };
const phone = h('div', { class: 'phone' });
const show = (k) => { for (const [n, el] of Object.entries(views)) el.hidden = n !== k; tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === k))); };
const tabs = h('div', { class: 'row' }, [['board', 'Projector'], ['control', 'Setup']].map(([k, t]) => h('button', { class: 'chip', 'data-v': k, 'aria-pressed': String(k === 'board'), onclick: () => show(k) }, t)));
const go = h('button', { class: 'btn main', onclick: () => {
  if (running) { clearInterval(running); running = null; go.textContent = 'Simulate a class'; return; }
  let n = 0; go.textContent = 'Pause';
  running = setInterval(async () => { await simulate(store, config, 6, seed++); n += 6; if (n >= 480) { clearInterval(running); running = null; go.textContent = 'Simulate more'; } }, 300);
} }, 'Simulate a class');
document.getElementById('app').append(h('div', { class: 'demo' },
  h('header', {}, h('p', {}, h('strong', {}, 'Demo with made-up answers.'), ' The results are invented, not what any chatbot really says.'), go, tabs),
  h('div', { class: 'split' }, phone, views.board, views.control)));
mountStudent(phone, store, { remember: false });
mountBoard(views.board, store, { grouper: false, setupLink: null });
mountControl(views.control, store);
