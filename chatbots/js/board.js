// What the projector shows: a tally while replies come in, then the charts.
import { h, s, tally, plural } from '../../shared/dom.js';
import { SITE_URL } from './defaults.js';
import { forPrompt, countByBot, botOrder, tallyNames, sharedFavorites, tallyNumbers, tallyGroups, tallyRubric } from './tally.js';
import { session, groupStatus } from './session.js';
import { startGrouper } from './grouper.js';

export function mountBoard(root, store, { grouper: useGrouper = true, keys = true, setupLink = 'control.html' } = {}) {
  root.classList.add('board');
  const before = new Map();   // bot -> tally marks already drawn
  const widths = new Map();   // bar -> last width, so bars grow from where they were
  let focusName = null; let status = { kind: 'off', left: 0 }; let queued = false; let st;
  let grouper = null;

  const title = h('h1', { class: 'ask' });
  const join = h('div', { class: 'join' }, h('img', { src: new URL('../qr.svg', import.meta.url).href, alt: `QR code for ${SITE_URL}` }), h('div', {}, h('span', { class: 'url' }, SITE_URL), h('span', { class: 'count' })));
  const main = h('main', { class: 'stage' });
  const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': 'Prompt on screen' });
  const reveal = h('button', { class: 'btn small main', type: 'button', onclick: () => toggleReveal() });
  const open = h('button', { class: 'btn small', type: 'button', onclick: () => store.saveConfig({ open: !st.config.open }) });
  const stat = h('span', { class: 'status', role: 'status' });
  const tip = h('div', { class: 'tip', hidden: true });
  const sheet = h('dialog', { class: 'sheet' });
  const bar = h('footer', {}, tabs, stat, open, reveal, setupLink && h('a', { class: 'btn small', href: setupLink }, 'Setup'));

  const active = () => st.config.prompts.find((p) => p.id === st.config.active) || st.config.prompts[0];
  const toggleReveal = () => store.saveConfig({ reveal: { ...st.config.reveal, [active().id]: !st.config.reveal?.[active().id] } });
  const step = (d) => { const l = st.config.prompts.filter((p) => p.show); const i = l.findIndex((p) => p.id === active().id); store.saveConfig({ active: l[(i + d + l.length) % l.length].id }); };

  const ses = session(root, store, {
    onReady(state) {
      st = state; root.replaceChildren(h('header', {}, title, join), main, bar, tip, sheet);
      if (useGrouper && !grouper) grouper = startGrouper({ store, onStatus: (x) => { status = x; stat.textContent = groupStatus(x); } });
      draw();
    },
    onChange(state) { st = state; if (!queued) { queued = true; setTimeout(() => { queued = false; draw(); }, 250); } },
  });

  function draw() {
    if (!st.config || !title.isConnected) return;
    grouper?.update({ config: st.config, answers: st.answers, groupDocs: st.groupDocs });
    const p = active(); const answers = forPrompt(st.answers, p.id); const shown = !!st.config.reveal?.[p.id];
    title.textContent = p.text; title.classList.toggle('long', p.text.length > 110);
    join.querySelector('.count').textContent = st.config.open ? plural(answers.length, 'reply', 'replies') + ' so far' : `${plural(answers.length, 'reply', 'replies')}, now closed`;
    tabs.replaceChildren(...st.config.prompts.filter((x) => x.show).map((x) => h('button', { type: 'button', class: 'tab', 'aria-pressed': String(x.id === p.id), onclick: () => store.saveConfig({ active: x.id }) }, x.title)));
    reveal.textContent = shown ? 'Hide results' : 'Show results';
    open.textContent = st.config.open ? 'Stop accepting replies' : 'Start accepting replies';
    stat.textContent = useGrouper ? groupStatus(status) : '';
    root.classList.toggle('revealed', shown);
    if (!shown) drawCounting(p, answers);
    else if (p.kind === 'names') drawNames(answers);
    else if (p.kind === 'number') drawNumbers(answers);
    else if (p.kind === 'rubric') drawRubric(p, answers);
    else drawGroups(p, answers);
  }

  function drawCounting(p, answers) {
    const counts = countByBot(answers); const order = [...st.config.bots, ...botOrder(st.config, answers).filter((b) => !st.config.bots.some((x) => x.id === b.id))];
    const key = (b) => `${st.config.roundId}/${p.id}/${b.id}`;
    const bundles = Math.ceil(Math.max(5, ...counts.values()) / 5);
    main.replaceChildren(h('div', { class: 'counting', style: { '--fs': Math.min(2.3, 49 / (1.66 * bundles)).toFixed(2) } },
      h('div', { class: 'bigjoin' }, h('img', { src: new URL('../qr.svg', import.meta.url).href, alt: '' }), h('p', {}, SITE_URL.split('/').slice(0, 1), h('wbr'), `/${SITE_URL.split('/').slice(1).join('/')}`)),
      h('ol', { class: 'marks' }, order.map((b) => {
        const n = counts.get(b.id) || 0; const was = Math.min(before.get(key(b)) ?? n, n); before.set(key(b), n);
        return h('li', {}, h('span', { class: 'bot' }, b.name), h('span', { class: 'strokes' }, n ? tally(n, was) : null), h('span', { class: 'n' }, n ? String(n) : ''));
      }))));
  }

  const empty = (text) => main.replaceChildren(h('p', { class: 'empty' }, text));

  function tipOn(el, text) {
    const show = () => {
      tip.textContent = text; tip.hidden = false;
      const r = el.getBoundingClientRect(); const o = root.getBoundingClientRect(); const w = tip.offsetWidth;
      tip.style.left = `${Math.max(8, Math.min(r.left - o.left, o.width - w - 8))}px`;
      tip.style.top = `${r.bottom - o.top + 6 + tip.offsetHeight > o.height ? r.top - o.top - tip.offsetHeight - 6 : r.bottom - o.top + 6}px`;
    };
    el.addEventListener('mouseenter', show); el.addEventListener('focus', show);
    const hide = () => { tip.hidden = true; }; el.addEventListener('mouseleave', hide); el.addEventListener('blur', hide);
  }

  function drawNames(answers) {
    const t = tallyNames(answers); const order = botOrder(st.config, answers).filter((b) => t.has(b.id));
    if (!order.length) return empty('No lists yet.');
    const cols = order.length <= 5 ? order.length : Math.ceil(order.length / 2); const top = order.length <= 5 ? 12 : 8;
    const shared = sharedFavorites(t, top); const nameOf = (id) => order.find((b) => b.id === id)?.name || id;
    const growing = [];
    const panels = order.map((b) => {
      const d = t.get(b.id);
      // Once a chatbot has a few lists, only names that came up more than once
      // count as favorites. That also keeps one-off junk off the screen.
      const list = d.names.filter((n) => n.n >= 2).slice(0, top);
      return h('section', { class: 'panel' },
        h('h2', {}, b.name, h('span', {}, plural(d.lists, 'list'))),
        d.lists < 3 ? h('p', { class: 'muted' }, 'Needs at least 3 lists.')
          : !list.length ? h('p', { class: 'muted' }, 'No name has come up twice yet.')
            : h('ol', {}, list.map((n) => {
              const fill = h('i', {}); const id = `${st.config.roundId}/${b.id}/${n.key}`; const w = `${n.share * 100}%`;
              fill.style.width = widths.get(id) || '0%'; growing.push([fill, w]); widths.set(id, w);
              const others = (shared.get(n.key) || []).filter((x) => x !== b.id);
              const li = h('li', { class: [shared.has(n.key) ? 'shared' : '', focusName === n.key ? 'focus' : ''].join(' ').trim(), tabindex: 0, 'data-key': n.key, onclick: () => { focusName = focusName === n.key ? null : n.key; mark(); } },
                h('span', { class: 'nm' }, n.name), h('span', { class: 'ct' }, `${Math.round(n.share * 100)}%`), fill);
              tipOn(li, `${n.name} is in ${n.n} of ${plural(d.lists, `${b.name} list`)} (${Math.round(n.share * 100)}%)${others.length ? `. Also a favorite of ${others.map(nameOf).join(', ')}` : ''}.`);
              return li;
            })));
    });
    main.replaceChildren(h('div', { class: 'chart names' },
      h('p', { class: 'legend' }, h('span', { class: 'key' }, 'Share of that chatbot’s lists with the name'), shared.size > 0 && h('span', { class: 'key shared' }, 'Also a favorite of another chatbot')),
      h('div', { class: 'grid', style: { '--cols': cols, '--rows': Math.ceil(order.length / cols), '--top': top } }, panels)));
    mark();
    requestAnimationFrame(() => requestAnimationFrame(() => growing.forEach(([el, w]) => { el.style.width = w; })));
  }
  function mark() {
    const g = main.querySelector('.grid'); if (!g) return;
    g.classList.toggle('focused', !!focusName && !!g.querySelector(`[data-key="${CSS.escape(focusName)}"]`));
    g.querySelectorAll('li').forEach((li) => li.classList.toggle('focus', li.dataset.key === focusName));
  }

  function drawNumbers(answers) {
    const t = tallyNumbers(answers); const order = botOrder(st.config, answers).filter((b) => t.has(b.id));
    if (!order.length) return empty('No numbers yet.');
    const most = Math.max(...order.flatMap((b) => { const d = t.get(b.id); return [...d.counts.values()].map((c) => c / d.total); }));
    const W = 1000; const H = 78;
    const x = (n) => 8 + ((n - 1) / 99) * (W - 16);
    const ticks = [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    main.replaceChildren(h('div', { class: 'chart numbers' },
      h('p', { class: 'legend' }, h('span', {}, 'Column height: share of that chatbot\u2019s replies')),
      h('div', { class: 'strips' }, order.map((b) => {
        const d = t.get(b.id); const [num, k] = [...d.counts].sort((p, q) => q[1] - p[1] || p[0] - q[0])[0];
        const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': `${b.name}: ${[...d.counts].sort((p, q) => p[0] - q[0]).map(([a, c]) => `${a} (${c})`).join(', ')}` },
          ticks.map((v) => s('line', { x1: x(v), x2: x(v), y1: 0, y2: H, class: 'grid-line', 'vector-effect': 'non-scaling-stroke' })),
          s('line', { x1: 0, x2: W, y1: H - .5, y2: H - .5, class: 'base', 'vector-effect': 'non-scaling-stroke' }));
        const plot = h('div', { class: 'plot' }, svg);
        for (const [v, c] of d.counts) {
          const col = h('div', { class: `col${v === num && k > 1 ? ' most' : ''}`, tabindex: 0, style: { left: `${x(v) / W * 100}%`, '--h': c / d.total / most } }, h('i'));
          tipOn(col, `${b.name} said ${v} in ${c} of ${plural(d.total, 'reply', 'replies')} (${Math.round((c / d.total) * 100)}%).`);
          plot.append(col);
        }
        return h('div', { class: 'strip' }, h('h2', {}, b.name, h('span', {}, plural(d.total, 'reply', 'replies'))), plot,
          h('p', { class: 'fave' }, k > 1 ? [h('strong', {}, String(num)), h('span', {}, `${Math.round((k / d.total) * 100)}%`)] : h('span', {}, 'No repeats')));
      }), h('div', { class: 'strip axis' }, h('span'), h('div', { class: 'plot' }, ticks.map((v) => h('span', { style: { left: `${x(v) / W * 100}%` } }, String(v)))), h('span')))));
  }

  function drawGroups(p, answers) {
    const { rows, totals, ungrouped } = tallyGroups(answers, p, st.groupDocs[p.id]);
    const order = botOrder(st.config, answers);
    if (!order.length) return empty('No replies yet.');
    if (!rows.length) return empty(`${plural(answers.length, 'reply', 'replies')} in, not sorted into groups yet.`);
    const top = rows.slice(0, 9); const rest = rows.slice(9); const growing = [];
    main.replaceChildren(h('div', { class: 'chart groups' },
      h('p', { class: 'legend' }, h('span', { class: 'key' }, 'Share of that chatbot\u2019s replies'),
        p.multi && h('span', {}, 'A reply can count in several rows'),
        ungrouped.length > 0 && h('span', {}, `${plural(ungrouped.length, 'reply', 'replies')} not sorted yet`)),
      h('table', { style: { '--rows': top.length } },
        h('thead', {}, h('tr', {}, h('td'), order.map((b) => h('th', { scope: 'col' }, b.name, h('span', {}, plural(totals.get(b.id) || 0, 'reply', 'replies')))))),
        h('tbody', {}, top.map((r) => h('tr', {}, h('th', { scope: 'row' }, r.label), order.map((b) => {
          const list = r.row.get(b.id) || []; const of = totals.get(b.id) || 0; const share = of ? list.length / of : 0;
          const id = `${st.config.roundId}/${p.id}/${r.id}/${b.id}`; const w = `${share * 100}%`;
          const fill = h('i', {}); fill.style.width = widths.get(id) || '0%'; growing.push([fill, w]); widths.set(id, w);
          const td = h('td', {}, h('button', { type: 'button', disabled: !list.length, onclick: () => (p.private ? null : openSheet(r.label, b.name, list)) }, h('span', {}, list.length ? `${Math.round(share * 100)}%` : ''), fill));
          if (list.length) tipOn(td.firstChild, `${r.label}: ${list.length} of ${plural(of, `${b.name} reply`, `${b.name} replies`)} (${Math.round(share * 100)}%).${p.private ? '' : ' Click to read them.'}`);
          return td;
        }))))),
      rest.length > 0 && h('p', { class: 'muted more' }, `${plural(rest.length, 'smaller group')} not shown: ${rest.slice(0, 4).map((r) => r.label).join('; ')}${rest.length > 4 ? '\u2026' : ''}`)));
    requestAnimationFrame(() => requestAnimationFrame(() => growing.forEach(([el, w]) => { el.style.width = w; })));
  }

  // One small chart per question: a bar for each chatbot, split by option.
  function drawRubric(p, answers) {
    const { rubric, totals, untagged, cells } = tallyRubric(answers, p, st.groupDocs[p.id]);
    const order = botOrder(st.config, answers).filter((b) => totals.get(b.id));
    if (!rubric.length) return empty('This prompt has no questions to tag. Add them in Setup.');
    if (!order.length) return empty(answers.length ? `${plural(answers.length, 'reply', 'replies')} in, not tagged yet.` : 'No replies yet.');
    const cols = rubric.length > 4 ? 3 : rubric.length > 1 ? 2 : 1; const growing = [];
    const panels = rubric.map((d) => {
      let c = 0; const tone = new Map(d.options.map((o) => [o.id, o.neutral ? 'cn' : `c${++c}`]));
      return h('section', { class: 'rpanel' }, h('h2', {}, d.label),
        h('ul', { class: 'rkey' }, d.options.map((o) => h('li', {}, h('i', { class: tone.get(o.id) }), o.label))),
        h('ol', { class: 'rbars' }, order.map((b) => {
          const of = totals.get(b.id);
          return h('li', {}, h('span', { class: 'bot' }, b.name), h('div', { class: 'bar' }, d.options.map((o) => {
            const list = cells.get(o.id)?.get(b.id) || []; if (!list.length) return null;
            const share = list.length / of; const id = `${st.config.roundId}/${p.id}/${o.id}/${b.id}`; const w = `${share * 100}%`;
            const seg = h('button', { type: 'button', class: `seg ${tone.get(o.id)}`, onclick: () => (p.private ? null : openSheet(`${d.label}: ${o.label}`, b.name, list)) },
              share >= 0.14 ? `${Math.round(share * 100)}%` : '');
            seg.style.flexBasis = widths.get(id) || '0%'; growing.push([seg, w]); widths.set(id, w);
            tipOn(seg, `${b.name}, ${d.label.replace(/[?:]$/, '').toLowerCase()}: ${o.label} in ${list.length} of ${plural(of, 'reply', 'replies')} (${Math.round(share * 100)}%).${p.private ? '' : ' Click to read them.'}`);
            return seg;
          })));
        })));
    });
    main.replaceChildren(h('div', { class: 'chart rubric' },
      h('p', { class: 'legend' }, h('span', {}, 'Each bar is one chatbot\u2019s replies, split by what they say'),
        untagged.length > 0 && h('span', {}, `${plural(untagged.length, 'reply', 'replies')} not tagged yet`)),
      h('div', { class: 'rgrid', style: { '--cols': cols, '--rows': Math.ceil(rubric.length / cols), '--bots': order.length } }, panels)));
    requestAnimationFrame(() => requestAnimationFrame(() => growing.forEach(([el, w]) => { el.style.flexBasis = w; })));
  }

  function openSheet(label, bot, list) {
    tip.hidden = true;
    sheet.replaceChildren(h('div', { class: 'sheethead' }, h('h2', {}, `${bot}: ${label}`), h('button', { class: 'btn small', type: 'button', onclick: () => sheet.close() }, 'Close')),
      h('div', { class: 'replies' }, list.slice(0, 30).map((a) => h('blockquote', {}, a.value))));
    sheet.showModal();
  }

  const onKey = (e) => {
    if (!title.isConnected || sheet.open || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input,textarea,select')) return;
    if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'r' || e.key === 'R') toggleReveal();
    else if (e.key === 'Escape') { focusName = null; mark(); }
  };
  if (keys) document.addEventListener('keydown', onKey);
  return () => { ses.stop(); grouper?.stop(); document.removeEventListener('keydown', onKey); };
}
