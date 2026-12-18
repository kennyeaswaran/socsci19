// Setup: rounds, prompts, chatbots, Claude sorting, and fixing groups.
import { h, fill, plural } from '../../shared/dom.js';
import { forPrompt, countByBot, tallyGroups, groupList, toCsv, rubricOf, rubricTags, parseDims, dimsText } from './tally.js';
import { DEFAULT_PROMPTS, NO_ANSWER } from './defaults.js';
import { session, newRoundId, groupStatus } from './session.js';
import { startGrouper, settings } from './grouper.js';

const KINDS = { names: 'List of names', number: 'Number from 1 to 100', text: 'Any reply, sorted into groups', rubric: 'Any reply, tagged on several questions' };
const SORTED = new Set(['text', 'rubric']);
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'item';
const freshId = (t, taken) => { const b = slug(t); let id = b; for (let i = 2; taken.has(id); i++) id = `${b}-${i}`; return id; };

export function mountControl(root, store) {
  root.classList.add('control');
  let st; let grouper = null; let status = { kind: 'off', left: 0 }; let fixing = null; let toastTimer;
  const el = Object.fromEntries(['round', 'prompts', 'bots', 'claude', 'groups', 'answers'].map((k) => [k, h('section', { class: `card-${k}` })]));
  const toast = h('p', { class: 'toast', role: 'status', hidden: true });
  const say = (t) => { toast.textContent = t; toast.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.hidden = true; }, 3500); };
  const doing = async (p, done) => { try { await p; if (done) say(done); } catch (e) { say(`That didn’t work: ${e.message}`); } };
  const statEl = h('p', { class: 'muted', role: 'status' });

  const ses = session(root, store, {
    onReady(s) {
      st = s;
      root.replaceChildren(h('header', { class: 'top' }, h('h1', {}, 'Setup'), h('nav', { class: 'row' },
        !store.demo && h('a', { class: 'btn', href: 'board.html' }, 'Open projector page'), !store.demo && h('a', { class: 'btn', href: './' }, 'Student page'),
        !store.demo && h('button', { class: 'linkish', onclick: async () => { await store.signOut(); } }, 'Sign out'))), toast, ...Object.values(el));
      fixing ||= s.config.prompts.find((p) => SORTED.has(p.kind))?.id;
      if (!store.demo && !grouper) grouper = startGrouper({ store, onStatus: (x) => { status = x; drawStatus(); } });
      all();
    },
    onChange(s) { st = s; all(); },
  });

  // Re-drawing a section would throw away what's being typed in it.
  const typing = (sec) => sec.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  const sigs = {};
  const once = (k, sig, f) => { const v = JSON.stringify(sig); if (sigs[k] === v && el[k].childElementCount) return; if (typing(el[k])) return; sigs[k] = v; f(); };
  function all() {
    grouper?.update({ config: st.config, answers: st.answers, groupDocs: st.groupDocs });
    const c = st.config;
    once('round', [c.roundId, c.roundName, c.open, st.answers.length], drawRound);
    once('prompts', [c.prompts, c.roundId], drawPrompts);
    once('bots', [c.bots], drawBots);
    once('claude', [!!settings.key, settings.cap], drawClaude); drawStatus();
    once('groups', [fixing, c.prompts, st.groupDocs[fixing], forPrompt(st.answers, fixing).length, c.roundId], drawGroups);
    once('answers', [st.answers.length, c.roundId, st.answers.at(-1)?.id], drawAnswers);
  }

  // ---- round
  function drawRound() {
    const c = st.config; const name = h('input', { class: 'field', id: 'newround', placeholder: 'For example: Winter 2027, meeting 1B' });
    const past = h('div', {});
    fill(el.round, h('h2', {}, `Current round: ${c.roundName}`),
      h('p', {}, c.open ? 'Students can send replies.' : 'Closed. Students see “This isn’t open yet.”', ` ${plural(st.answers.length, 'reply', 'replies')} so far.`),
      h('p', { class: 'row' }, h('button', { class: `btn ${c.open ? '' : 'main'}`, onclick: () => doing(store.saveConfig({ open: !c.open })) }, c.open ? 'Stop accepting replies' : 'Start accepting replies'),
        h('button', { class: 'btn', disabled: !st.answers.length, onclick: () => save(`${slug(c.roundName)}.csv`, toCsv(c, st.answers, st.groupDocs)) }, 'Download as spreadsheet')),
      h('details', {}, h('summary', {}, 'Start a new round'), h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Do this before each class or to clear a rehearsal. The current answers are kept under past rounds.'),
        h('label', { for: 'newround' }, 'Name'), name, h('p', {}, h('button', { class: 'btn main', onclick: () => { if (!name.value.trim()) { say('Give the round a name first.'); return; } settings.spent = 0; name.blur(); doing(store.startRound(newRoundId(), name.value.trim()), 'New round started. It’s closed until you start accepting replies.'); } }, 'Start new round')))),
      h('details', { ontoggle: async (e) => { if (!e.target.open) return; past.textContent = 'Loading…'; try { const l = await store.listRounds(); past.replaceChildren(h('ul', { class: 'plain' }, l.map((r) => h('li', { class: 'row' }, h('span', { class: 'grow' }, r.name, r.id === st.config.roundId && ' (current)'), h('button', { class: 'btn small', onclick: () => doing(store.readRound(r.id).then((d) => save(`${slug(r.name)}.csv`, toCsv(st.config, d.answers, d.groups)))) }, 'Download'))))); } catch (x) { past.textContent = x.message; } } }, h('summary', {}, 'Past rounds'), past));
  }
  function save(name, text) { const a = h('a', { href: URL.createObjectURL(new Blob(['﻿', text], { type: 'text/csv' })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

  // ---- prompts
  const savePrompts = (prompts, msg) => doing(store.saveConfig({ prompts }), msg);
  function promptForm(p, done) {
    const id = `pf-${p.id || 'new'}`; const isNew = !p.id;
    const title = h('input', { class: 'field', id: `${id}-t`, value: p.title || '', maxlength: 40 });
    const text = h('textarea', { class: 'field', id: `${id}-x`, rows: 3, value: p.text || '' });
    const kind = h('select', { class: 'field', id: `${id}-k`, disabled: !isNew, onchange: () => { only.hidden = kind.value !== 'text'; tags.hidden = kind.value !== 'rubric'; shield.hidden = !SORTED.has(kind.value); } }, Object.entries(KINDS).map(([k, v]) => h('option', { value: k, selected: (p.kind || 'text') === k }, v)));
    const dims = h('textarea', { class: 'field', id: `${id}-d`, rows: Math.max(4, (p.dims?.length || 0) + 1), spellcheck: 'false', value: dimsText(p.dims), placeholder: 'Is it funny?: Yes | Sort of | No | Doesn\u2019t say' });
    const notes = h('textarea', { class: 'field', id: `${id}-n`, rows: 3, value: p.notes || '' });
    const tags = h('div', { class: 'stack', hidden: p.kind !== 'rubric' },
      h('label', { for: `${id}-d` }, 'Questions to tag each reply on, one per line: the question, a colon, then options separated by |. Put the option for replies that don\u2019t say last; it shows in gray.'), dims,
      h('label', { for: `${id}-n` }, 'Notes for Claude: what each option means (optional)'), notes,
      h('p', { class: 'muted' }, 'Renaming a question or option makes Claude tag this round\u2019s replies again.'));
    const hide = h('input', { type: 'checkbox', checked: !!p.private });
    const shield = h('label', { class: 'row', hidden: !SORTED.has(p.kind || 'text') }, hide, 'Don\u2019t show full replies on the projector (read them here instead)');
    const by = h('input', { class: 'field', id: `${id}-g`, value: p.groupBy || '', placeholder: 'For example: the joke’s topic' });
    const multi = h('input', { type: 'checkbox', checked: !!p.multi });
    const only = h('div', { class: 'stack', hidden: (p.kind || 'text') !== 'text' }, h('label', { for: `${id}-g` }, 'What should Claude sort the replies by?'), by, h('label', { class: 'row' }, multi, 'A reply can belong to several groups'));
    return h('div', { class: 'stack form' }, h('label', { for: `${id}-t` }, 'Short title'), title, h('label', { for: `${id}-x` }, 'Prompt, exactly as students should paste it'), text, h('label', { for: `${id}-k` }, 'Kind of reply'), kind, only, tags, shield,
      h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: () => {
        if (!title.value.trim() || !text.value.trim()) { say('A prompt needs a title and its text.'); return; }
        document.activeElement?.blur();
        const n = { ...p, title: title.value.trim(), text: text.value.trim(), kind: kind.value };
        if (n.kind === 'text') { n.groupBy = by.value.trim(); n.multi = multi.checked; }
        if (n.kind === 'rubric') {
          const r = parseDims(dims.value);
          if (r.problems.length) { say(r.problems[0]); return; }
          n.dims = r.dims; n.notes = notes.value.trim();
        }
        if (SORTED.has(n.kind)) n.private = hide.checked;
        done(n);
      } }, isNew ? 'Add prompt' : 'Save prompt')));
  }
  function drawPrompts() {
    const ps = st.config.prompts;
    fill(el.prompts, h('h2', {}, 'Prompts'), h('p', { class: 'muted' }, 'Ticked prompts are on the student page. Changes reach students at once.'),
      h('ul', { class: 'plain' }, ps.map((p, i) => h('li', {}, h('div', { class: 'row' },
        h('label', { class: 'row grow' }, h('input', { type: 'checkbox', checked: p.show, onchange: (e) => { const show = e.target.checked; e.target.blur(); savePrompts(ps.map((x) => (x.id === p.id ? { ...x, show } : x))); } }), h('strong', {}, p.title), h('span', { class: 'muted' }, KINDS[p.kind])),
        h('button', { class: 'btn small', disabled: i === 0, 'aria-label': `Move ${p.title} up`, onclick: () => { const l = [...ps]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; savePrompts(l); } }, 'Up')),
      h('details', {}, h('summary', {}, 'Edit'), promptForm(p, (n) => savePrompts(ps.map((x) => (x.id === p.id ? n : x)), 'Prompt saved.')),
        h('button', { class: 'linkish', onclick: () => { if (forPrompt(st.answers, p.id).length) return say('This prompt has replies in this round. Untick it instead, or start a new round first.'); savePrompts(ps.filter((x) => x.id !== p.id), 'Prompt deleted.'); } }, 'Delete this prompt'))))),
      h('details', {}, h('summary', {}, 'Add a prompt'), promptForm({}, (n) => savePrompts([...ps, { ...n, show: true, id: freshId(n.title, new Set(ps.map((x) => x.id))) }], 'Prompt added. Students can see it now.'))),
      ...(() => {
        const missing = DEFAULT_PROMPTS.filter((d) => !ps.some((x) => x.id === d.id));
        return missing.length ? [h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Starting prompts you don\u2019t have yet (they\u2019re added unticked unless they start ticked):'),
          h('p', { class: 'row' }, missing.map((d) => h('button', { class: 'btn small', onclick: () => savePrompts([...ps, structuredClone(d)], `Added \u201c${d.title}\u201d.`) }, `Add \u201c${d.title}\u201d`))))] : [];
      })());
  }

  // ---- chatbots
  function drawBots() {
    const area = h('textarea', { class: 'field', id: 'bots', rows: Math.max(6, st.config.bots.length + 1), spellcheck: 'false', value: st.config.bots.map((b) => `${b.name}  ${b.url || ''}`.trim()).join('\n') });
    fill(el.bots, h('h2', {}, 'Chatbots'), h('label', { for: 'bots', class: 'muted' }, 'One per line: the name, then its web address.'), area,
      h('p', {}, h('button', { class: 'btn', onclick: () => {
        const old = new Map(st.config.bots.map((b) => [b.name.toLowerCase(), b.id])); const taken = new Set(['other', ...old.values()]);
        const bots = area.value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
          const url = l.match(/https?:\/\/\S+/)?.[0] || ''; const name = l.replace(url, '').trim().slice(0, 30); if (!name) return null;
          const id = old.get(name.toLowerCase()) || freshId(name, taken); taken.add(id); return { id, name, url };
        }).filter(Boolean);
        if (!bots.length) { say('Keep at least one chatbot.'); return; }
        area.blur(); doing(store.saveConfig({ bots }), 'Chatbots saved.');
      } }, 'Save chatbots')));
  }

  // ---- Claude sorting
  function drawClaude() {
    if (store.demo) { fill(el.claude, h('h2', {}, 'Sorting with Claude'), h('p', {}, 'Off in the demo. On the live page you’d add your own API key here.')); return; }
    const key = h('input', { class: 'field', id: 'key', type: 'password', autocomplete: 'off', placeholder: settings.key ? 'A key is saved in this browser' : 'sk-ant-…' });
    const cap = h('input', { class: 'field', id: 'cap', type: 'number', min: '0.1', step: '0.5', value: settings.cap });
    fill(el.claude, h('h2', {}, 'Sorting with Claude'),
      h('p', {}, 'With an API key, Claude sorts free-text replies into groups every few seconds while this page or the projector page is open in this browser.'), statEl,
      h('div', { class: 'two' }, h('div', { class: 'stack' }, h('label', { for: 'key' }, 'Claude API key'), key), h('div', { class: 'stack' }, h('label', { for: 'cap' }, 'Stop after this many dollars per round'), cap)),
      h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: () => { if (key.value.trim()) settings.key = key.value; if (Number(cap.value) > 0) settings.cap = Number(cap.value); document.activeElement?.blur(); key.value = ''; grouper?.retry(); sigs.claude = null; all(); say('Saved in this browser.'); } }, 'Save'),
        settings.key && h('button', { class: 'btn', onclick: () => { settings.key = ''; sigs.claude = null; all(); say('Key removed from this browser.'); } }, 'Remove key')),
      h('p', { class: 'muted' }, 'The key stays in this browser and goes only to Anthropic. Don’t enter it on a shared classroom computer.'));
  }
  function drawStatus() { statEl.textContent = [groupStatus(status), settings.key && (settings.spent < 0.01 ? 'Less than 1 cent spent this round' : `About $${settings.spent.toFixed(2)} spent this round`)].filter(Boolean).join('. '); }

  // ---- groups
  function drawGroups() {
    const texts = st.config.prompts.filter((p) => SORTED.has(p.kind)); const p = texts.find((x) => x.id === fixing) || texts[0];
    if (!p) { fill(el.groups, h('h2', {}, 'Groups'), h('p', { class: 'muted' }, 'No free-text prompts.')); return; }
    const chips = h('div', { class: 'chips' }, texts.map((x) => h('button', { class: 'chip', 'aria-pressed': String(x.id === p.id), onclick: () => { fixing = x.id; all(); } }, x.title)));
    if (p.kind === 'rubric') { drawTags(p, chips); return; }
    const rid = st.config.roundId; const doc = st.groupDocs[p.id]; const ans = forPrompt(st.answers, p.id);
    const t = tallyGroups(ans, p, doc); const counts = new Map(t.rows.map((r) => [r.id, r.n]));
    const live = [...groupList(p, doc).values()].filter((g) => !g.into).sort((a, b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0));
    const patch = (x, msg) => doing(store.patchGroups(rid, p.id, x), msg);
    const add = h('input', { class: 'field', 'aria-label': 'New group name', placeholder: 'New group name' });
    fill(el.groups, h('h2', {}, 'Fix groups'), chips,
      h('ul', { class: 'plain groups-list' }, live.map((g) => h('li', { class: 'row' },
        h('input', { class: 'field grow', value: g.label, 'aria-label': 'Group name', disabled: g.id === 'none', onchange: (e) => { const label = e.target.value.trim(); e.target.blur(); if (label) patch({ groups: { [g.id]: { label } } }, 'Renamed.'); } }),
        h('span', { class: 'num' }, String(counts.get(g.id) || 0)),
        h('select', { class: 'field narrow', 'aria-label': `Merge ${g.label} into`, disabled: g.id === 'none', onchange: (e) => { const into = e.target.value; e.target.blur(); if (into) patch({ groups: { [g.id]: { into } } }, 'Merged.'); } }, h('option', { value: '' }, 'Merge into…'), live.filter((x) => x.id !== g.id).map((x) => h('option', { value: x.id }, x.label))),
        h('button', { class: 'btn small', onclick: () => patch({ groups: { [g.id]: { hidden: !g.hidden } } }) }, g.hidden ? 'Show on projector' : 'Hide')))),
      h('div', { class: 'row' }, h('div', { class: 'grow' }, add), h('button', { class: 'btn', onclick: () => { const label = add.value.trim(); if (!label) return; add.blur(); patch({ groups: { [`h${Math.random().toString(36).slice(2, 9)}`]: { label } } }, 'Group added.'); } }, 'Add group')),
      t.ungrouped.length > 0 && h('div', { class: 'stack' }, h('h3', {}, `${plural(t.ungrouped.length, 'reply', 'replies')} not sorted`),
        h('ul', { class: 'plain' }, t.ungrouped.slice(0, 12).map((a) => h('li', { class: 'row' }, h('p', { class: 'grow clip' }, a.value),
          h('select', { class: 'field narrow', 'aria-label': 'Put in group', onchange: (e) => { const g = e.target.value; e.target.blur(); if (g) patch({ assign: { [a.id]: [g] } }); } }, h('option', { value: '' }, 'Put in…'), live.map((x) => h('option', { value: x.id }, x.label))))))));
  }

  // Claude's tags for each reply, with a menu per question to correct them.
  function drawTags(p, chips) {
    const rid = st.config.roundId; const doc = st.groupDocs[p.id]; const rubric = rubricOf(p);
    const ans = forPrompt(st.answers, p.id).filter((a) => a.value !== NO_ANSWER);
    const names = new Map(st.config.bots.map((b) => [b.id, b.name]));
    const withTags = ans.map((a) => ({ a, tags: rubricTags(a, rubric, doc) }));
    const todo = withTags.filter((x) => !x.tags.every(Boolean)); const done = withTags.filter((x) => x.tags.every(Boolean)).reverse();
    const shown = [...todo, ...done].slice(0, 20);
    const row = ({ a, tags }) => h('li', { class: 'tagrow' },
      h('details', {}, h('summary', {}, h('strong', {}, `${names.get(a.bot) || 'Other'}:`), h('span', { class: 'clip1' }, a.value.replace(/\s+/g, ' '))), h('p', { class: 'full' }, a.value)),
      h('div', { class: 'tagsel' }, rubric.map((d, i) => h('label', { class: 'stack' }, h('span', { class: 'muted' }, d.label),
        h('select', { class: `field${tags[i] ? '' : ' unset'}`, onchange: (e) => { const next = [...tags]; next[i] = e.target.value; e.target.blur(); doing(store.patchGroups(rid, p.id, { assign: { [a.id]: next.filter(Boolean) } }), 'Tag changed.'); } },
          !tags[i] && h('option', { value: '', selected: true }, 'Not tagged'), d.options.map((o) => h('option', { value: o.id, selected: o.id === tags[i] }, o.label)))))));
    fill(el.groups, h('h2', {}, 'Check tags'), chips,
      h('p', { class: 'muted' }, !ans.length ? 'No replies yet.' : `${plural(done.length, 'reply', 'replies')} tagged, ${todo.length} not yet. Untagged replies come first, then the newest. Open a reply to read all of it.`),
      h('ul', { class: 'plain' }, shown.map(row)),
      withTags.length > shown.length && h('p', { class: 'muted' }, `${withTags.length - shown.length} older replies not shown. The spreadsheet download has all of them with their tags.`));
  }

  // ---- answers
  function drawAnswers() {
    const names = new Map(st.config.bots.map((b) => [b.id, b.name])); const titles = new Map(st.config.prompts.map((p) => [p.id, p.title]));
    const per = [...countByBot(st.answers)].sort((a, b) => b[1] - a[1]);
    const by = new Map(); st.answers.forEach((a) => by.set(a.device, (by.get(a.device) || 0) + 1));
    fill(el.answers, h('h2', {}, 'Latest replies'), per.length > 0 && h('p', { class: 'muted' }, per.map(([b, n]) => `${names.get(b) || 'Other'} ${n}`).join(', ')),
      h('ul', { class: 'plain' }, st.answers.slice(-12).reverse().map((a) => h('li', { class: 'row' },
        h('p', { class: 'grow clip' }, h('strong', {}, names.get(a.bot) || 'Other'), ` ${titles.get(a.prompt) || a.prompt}${a.table ? `, table ${a.table}` : ''}: `, a.value.replace(/\n/g, ', ')),
        h('button', { class: 'btn small danger', onclick: () => doing(store.deleteAnswers(st.config.roundId, [a.id]), 'Reply deleted.') }, 'Delete'),
        by.get(a.device) > 1 && h('button', { class: 'linkish', onclick: () => { const ids = st.answers.filter((x) => x.device === a.device).map((x) => x.id); if (confirm(`Delete all ${ids.length} replies sent from this device?`)) doing(store.deleteAnswers(st.config.roundId, ids), `${ids.length} replies deleted.`); } }, `All ${by.get(a.device)} from this device`)))));
  }
  return () => { ses.stop(); grouper?.stop(); };
}
