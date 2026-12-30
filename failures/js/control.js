// The instructor's page: open or close the form, read every item, hide any,
// tidy topics, show the kept ones to the class, download a spreadsheet.
import { h, fill, plural } from '../../shared/dom.js';
import { topics, topicKey, topicOf, matches, newNumbers, poolOf, chunk, toCsv } from './items.js';

const ALL = '*';
const fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const slug = (s) => (s || 'failure-items').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'failure-items';
const newTermId = () => `t${new Date().toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 6)}`;

export function mountControl(root, store) {
  const st = { user: undefined, config: undefined, items: [], error: null };
  let offItems = null; let itemsTerm = null;
  let text = ''; let show = 'all'; let topic = ALL;
  let published = null; let publishing = null; let publishedAt = null; let busy = '';
  root.classList.add('control');

  // ---- sign-in and first run --------------------------------------------------
  function gate() {
    const box = (title, body, ...kids) => { root.replaceChildren(h('div', { class: 'gate' }, h('h1', {}, title), body && h('p', {}, body), kids)); return true; };
    if (st.error) {
      const denied = st.error.code === 'permission-denied';
      return box(denied ? 'This account can’t open this page' : 'Can’t reach the class database',
        denied ? `You’re signed in as ${st.user?.email}. Use the Google address named in the database rules.` : 'Check your connection, then reload.',
        h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: () => location.reload() }, 'Reload'),
          denied && h('button', { class: 'btn', onclick: async () => { await store.signOut(); location.reload(); } }, 'Sign out')));
    }
    if (st.user === undefined || (st.user && st.config === undefined)) return box('Loading…');
    if (st.user === null) {
      const msg = h('p', { class: 'bad-text' });
      return box('Instructor sign-in', 'This page is for the instructor. Students use the main page and don’t sign in.',
        h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: async () => { try { await store.signIn(); } catch (e) { msg.textContent = `Sign-in didn’t finish (${e.code || e.message}).`; } } }, 'Sign in with Google'),
          h('a', { class: 'btn', href: './' }, 'Student page')), msg);
    }
    if (st.config === null) {
      const name = h('input', { class: 'field', value: 'Winter 2027', 'aria-label': 'Term name' });
      const msg = h('p', { class: 'bad-text' });
      return box('Start the first term', 'A term holds one class’s items. The student page stays closed until you open it.', name,
        h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: async () => { try { await store.startTerm(newTermId(), name.value.trim() || 'Term'); } catch (e) { e.code === 'permission-denied' ? fail(e) : (msg.textContent = e.message); } } }, 'Start term')), msg);
    }
    return false;
  }
  const fail = (e) => { st.error = e; render(); };

  // ---- the page ---------------------------------------------------------------
  const search = h('input', { class: 'field', type: 'search', placeholder: 'Search', 'aria-label': 'Search the items', oninput: (e) => { text = e.target.value; renderItems(); } });
  const showSel = h('select', { class: 'field', 'aria-label': 'Which items', onchange: (e) => { show = e.target.value; renderItems(); } },
    h('option', { value: 'all' }, 'Kept and hidden'), h('option', { value: 'kept' }, 'Kept'), h('option', { value: 'hidden' }, 'Hidden'));
  const topicSel = h('select', { class: 'field', 'aria-label': 'Topic', onchange: (e) => { topic = e.target.value; renderItems(); } });
  const head = h('header', { class: 'top' });
  const switches = h('section', { class: 'switches' });
  const count = h('p', { class: 'count', 'aria-live': 'polite' });
  const listEl = h('ol', { class: 'items' });
  const topicsBox = h('div', { class: 'topics' });
  const topicList = h('datalist', { id: 'topic-list' });
  const pastBox = h('div');
  const msg = h('p', { class: 'bad-text', 'aria-live': 'polite' });
  const page = h('div', { class: 'wrap' },
    head, switches, msg,
    h('section', { class: 'list' },
      h('div', { class: 'filters' }, search, showSel, topicSel), count, listEl),
    h('section', { class: 'extras' },
      h('details', {}, h('summary', {}, 'Tidy the topics'),
        h('p', { class: 'muted' }, 'Students type their own topics. Rename one to file its items under another name; give two topics the same name to merge them. The class view groups items by these names.'),
        topicsBox),
      h('details', { ontoggle: (e) => e.target.open && loadPast() }, h('summary', {}, 'Past terms'), pastBox),
      h('details', {}, h('summary', {}, 'Start a new term'), newTerm())),
    topicList);

  function newTerm() {
    const name = h('input', { class: 'field', placeholder: 'Spring 2027', 'aria-label': 'New term name' });
    return h('div', { class: 'stack' },
      h('p', { class: 'muted' }, 'The new term starts empty and closed, and the class view is hidden. This term’s items stay in the database; download them from Past terms.'),
      h('div', { class: 'row' }, name, h('button', { class: 'btn danger', onclick: () => doing(store.startTerm(newTermId(), name.value.trim() || 'New term')) }, 'Start the new term')));
  }
  async function loadPast() {
    fill(pastBox, h('p', { class: 'muted' }, 'Loading…'));
    try {
      const l = await store.listTerms();
      fill(pastBox, h('ul', { class: 'plain terms' }, l.map(termRow)));
    } catch (e) { fill(pastBox, h('p', { class: 'bad-text' }, e.message)); }
  }
  // One term: its name, Download, Rename and, for a term that isn't the current one, Delete.
  function termRow(t) {
    const li = h('li');
    const current = t.id === st.config.termId;
    const show = () => fill(li, h('div', { class: 'row' },
      h('span', { class: 'grow' }, h('strong', {}, t.name), current && h('span', { class: 'muted' }, ' (current)')),
      h('button', { class: 'btn small', onclick: () => doing(store.readTerm(t.id).then((items) => save(`${slug(t.name)}-failure-items.csv`, toCsv(items)))) }, 'Download'),
      h('button', { class: 'btn small', onclick: renaming }, 'Rename'),
      !current && h('button', { class: 'btn small danger', onclick: confirming }, 'Delete…')));
    function renaming() {
      const name = h('input', { class: 'field', value: t.name, 'aria-label': `New name for ${t.name}`, onkeydown: (e) => { if (e.key === 'Enter') go(); if (e.key === 'Escape') show(); } });
      const go = async () => { const v = name.value.replace(/\s+/g, ' ').trim(); if (!v) return; await doing(store.renameTerm(t.id, v)); t.name = v; show(); };
      fill(li, h('div', { class: 'row' }, name, h('button', { class: 'btn small main', onclick: go }, 'Save name'), h('button', { class: 'btn small', onclick: show }, 'Cancel')));
      name.focus(); name.select();
    }
    async function confirming() {
      fill(li, h('p', { class: 'muted' }, 'Counting its items…'));
      let n = 0; try { n = (await store.readTerm(t.id)).length; } catch (e) { return fill(li, h('p', { class: 'bad-text' }, e.message)); }
      fill(li, h('div', { class: 'confirm' },
        h('p', {}, h('strong', {}, `Delete “${t.name}” and its ${plural(n, 'item')} for good?`), ' This can’t be undone. Download it first if you might want it.'),
        h('div', { class: 'row' },
          h('button', { class: 'btn small danger', onclick: async () => { fill(li, h('p', { class: 'muted' }, 'Deleting…')); await doing(store.deleteTerm(t.id)); loadPast(); } }, 'Delete for good'),
          h('button', { class: 'btn small', onclick: show }, 'Cancel'))));
    }
    show();
    return li;
  }
  function save(name, csv) { const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv' })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  async function doing(p, label = '') {
    busy = label; msg.textContent = ''; renderSwitches();
    try { await p; } catch (e) { if (e.code === 'permission-denied') return fail(e); msg.textContent = `That didn’t go through: ${e.message}`; }
    busy = ''; renderSwitches();
  }

  function renderHead() {
    const c = st.config;
    fill(head, h('div', {}, h('h1', {}, 'Failure items'), h('p', { class: 'muted' }, c.termName)),
      h('nav', { class: 'row' },
        h('a', { href: './', target: '_blank' }, 'Student page'),
        h('a', { href: 'browse.html', target: '_blank' }, 'Class view'),
        h('button', { class: 'btn small', disabled: !st.items.length, onclick: () => save(`${slug(c.termName)}-failure-items.csv`, toCsv(st.items)) }, 'Download as spreadsheet'),
        !store.demo && h('button', { class: 'linkish', onclick: () => store.signOut() }, 'Sign out')));
  }

  function renderSwitches() {
    if (!st.config) return;
    const c = st.config; const kept = st.items.filter((x) => !x.hidden).length;
    const sw = (title, on, onText, offText, button) => h('div', { class: `switch ${on ? 'on' : ''}` },
      h('h2', {}, title, h('span', { class: 'state' }, on ? 'On' : 'Off')), h('p', {}, on ? onText : offText), button);
    fill(switches,
      sw('Taking items', c.open, 'Students can send items and remove their own.', 'The student page says it isn’t taking items. Nothing sent so far is lost.',
        h('button', { class: c.open ? 'btn' : 'btn main', disabled: !!busy, onclick: () => doing(store.saveConfig({ open: !c.open })) }, c.open ? 'Stop taking items' : 'Start taking items')),
      sw('Class view', c.browse,
        [`Tables can read the ${plural(poolOf(st.items).length, 'kept item')} on the class view. Hiding an item takes it off there within a few seconds.`, publishedAt && ` Updated ${clock.format(publishedAt)}.`],
        `Nobody but you can read the items. Showing them publishes the ${plural(kept, 'kept item')}, numbered in the order they came in.`,
        h('button', { class: c.browse ? 'btn' : 'btn main', disabled: !!busy || (!c.browse && !kept), onclick: () => (c.browse ? doing(store.saveConfig({ browse: false })) : doing(showClass(), 'show')) },
          busy === 'show' ? 'Publishing…' : c.browse ? 'Hide from the class' : 'Show to the class')));
  }

  function rowOf(it) {
    const tInput = h('input', { class: 'tin', value: topicOf(it), list: 'topic-list', 'aria-label': 'Topic', placeholder: 'No topic',
      onchange: (e) => { const v = e.target.value.replace(/\s+/g, ' ').trim(); doing(store.updateItems(st.config.termId, { [it.id]: { topic: v === (it.hobby || '').trim() ? '' : v } })); } });
    return h('li', { class: it.hidden ? 'hidden' : null },
      h('span', { class: 'n' }, it.n ? String(it.n) : ''),
      h('div', { class: 'body' },
        h('p', { class: 'what' }, it.what),
        h('p', { class: 'meta' }, tInput,
          it.topic && it.hobby && it.topic !== it.hobby && h('span', { class: 'muted' }, `sent as “${it.hobby}”`),
          h('span', { class: 'muted' }, fmt.format(it.at)),
          it.link && h('a', { href: it.link, target: '_blank', rel: 'noopener noreferrer' }, 'Share link')),
        it.excerpt && h('details', {}, h('summary', {}, `Part of the reply (${it.excerpt.length.toLocaleString('en-US')} characters)`), h('blockquote', {}, it.excerpt))),
      h('button', { class: 'btn small', 'aria-pressed': String(!!it.hidden), onclick: () => doing(store.updateItems(st.config.termId, { [it.id]: { hidden: !it.hidden } })) },
        it.hidden ? 'Hidden: keep it' : 'Hide'));
  }

  function renderItems() {
    const ts = topics(st.items);
    if (topic !== ALL && !ts.some((t) => t.key === topic)) topic = ALL;
    fill(topicSel, h('option', { value: ALL }, 'All topics'), ts.map((t) => h('option', { value: t.key, selected: t.key === topic }, `${t.label || 'No topic'} (${t.count})`)));
    fill(topicList, ts.filter((t) => t.key).map((t) => h('option', { value: t.label })));
    const hidden = st.items.filter((x) => x.hidden).length;
    const shown = [...st.items].reverse().filter((it) => (show === 'all' || (show === 'hidden') === !!it.hidden) && matches(it, { text, topic: topic === ALL ? null : topic }));
    count.textContent = !st.items.length ? 'No items yet.'
      : `${plural(st.items.length, 'item')}, ${hidden} hidden.${shown.length < st.items.length ? ` Showing ${shown.length}.` : ''} Newest first.`;
    // Keep a topic box the instructor is typing in.
    const typing = document.activeElement?.classList.contains('tin') && listEl.contains(document.activeElement);
    if (!typing) fill(listEl, shown.map(rowOf));
    renderTopics(ts);
  }

  function renderTopics(ts) {
    if (topicsBox.contains(document.activeElement)) return;
    fill(topicsBox, h('ul', { class: 'plain tlist' }, ts.filter((t) => t.key).map((t) => h('li', {},
      h('input', { class: 'field', value: t.label, 'aria-label': `Rename ${t.label}`, onchange: (e) => rename(t.key, e.target.value) }),
      h('span', { class: 'muted' }, plural(t.count, 'item'))))));
  }
  function rename(key, label) {
    const v = label.replace(/\s+/g, ' ').trim(); if (!v) return renderTopics(topics(st.items));
    const patch = {};
    for (const it of st.items) if (topicKey(topicOf(it)) === key) patch[it.id] = { topic: v === (it.hobby || '').trim() ? '' : v };
    doing(store.updateItems(st.config.termId, patch));
  }

  // ---- publishing -------------------------------------------------------------
  async function showClass() {
    const nums = newNumbers(st.items);
    if (Object.keys(nums).length) await store.updateItems(st.config.termId, Object.fromEntries(Object.entries(nums).map(([id, n]) => [id, { n }])));
    const items = st.items.map((it) => (nums[it.id] ? { ...it, n: nums[it.id] } : it));
    await publish(items);
    await store.saveConfig({ browse: true });
  }
  async function publish(items) {
    const pool = poolOf(items); const key = JSON.stringify(pool);
    if (key === published) return;
    const parts = chunk(pool);
    await store.writePool(st.config.termId, parts, st.config.parts || 0);
    if ((st.config.parts || 0) !== parts.length) await store.saveConfig({ parts: parts.length });
    published = key; publishedAt = new Date();
  }
  // While the class view is on, keep it in step with hiding and topics.
  function sync() {
    if (!st.config?.browse || publishing) return;
    publishing = setTimeout(async () => {
      publishing = null;
      try {
        const nums = newNumbers(st.items);
        if (Object.keys(nums).length) return store.updateItems(st.config.termId, Object.fromEntries(Object.entries(nums).map(([id, n]) => [id, { n }])));
        await publish(st.items); renderSwitches();
      } catch (e) { if (e.code === 'permission-denied') fail(e); else msg.textContent = `The class view didn’t update: ${e.message}`; }
    }, 700);
  }

  function render() {
    if (gate()) return;
    if (!root.contains(page)) root.replaceChildren(page);
    renderHead(); renderSwitches(); renderItems();
  }

  // ---- live data --------------------------------------------------------------
  let offUser = () => {}; let offConfig = null;
  queueMicrotask(() => { offUser = store.watchUser((u) => {
    st.user = u || null; st.error = null; offConfig?.(); offConfig = null;
    if (!st.user) { offItems?.(); offItems = null; itemsTerm = null; st.config = undefined; return render(); }
    render();
    offConfig = store.watchConfig((c) => {
      const was = st.config;
      st.config = c;
      if (c && c.termId !== itemsTerm) {
        offItems?.(); itemsTerm = c.termId; st.items = []; published = null;
        offItems = store.watchItems(itemsTerm, (items) => { st.items = items; if (st.config) { render(); sync(); } }, fail);
      }
      if (c?.browse && !was?.browse) published = null;
      render(); sync();
    }, fail);
  }); });
  return () => { offUser(); offConfig?.(); offItems?.(); };
}
