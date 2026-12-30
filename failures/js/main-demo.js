// All three pages on one made-up list; nothing is sent anywhere.
import { h } from '../../shared/dom.js';
import { memoryStore } from './store-memory.js';
import { mountStudent } from './student.js';
import { mountControl } from './control.js';
import { mountBrowse } from './browse.js';
const store = memoryStore();
const panes = { student: h('div', { class: 'pane' }), control: h('div', { class: 'pane', hidden: true }), browse: h('div', { class: 'pane', hidden: true }) };
const names = [['student', 'Student page'], ['control', 'Instructor page'], ['browse', 'Class view']];
const show = (k) => { for (const [n, el] of Object.entries(panes)) el.hidden = n !== k; tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === k))); };
const tabs = h('div', { class: 'row', role: 'group', 'aria-label': 'Page' }, names.map(([k, t]) => h('button', { class: 'chip', type: 'button', 'data-v': k, 'aria-pressed': String(k === 'student'), onclick: () => show(k) }, t)));
document.getElementById('app').replaceChildren(h('div', { class: 'demo' },
  h('header', {}, h('p', {}, h('strong', {}, 'Demo with made-up items.'), ' Nothing here is saved or sent.'), tabs),
  h('div', {}, Object.values(panes))));
mountStudent(panes.student, store, { remember: false });
mountControl(panes.control, store);
mountBrowse(panes.browse, store);
