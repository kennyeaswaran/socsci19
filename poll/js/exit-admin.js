// The instructor's page for exit tickets: each meeting's tickets, with no
// names, and the attendance check, which reads the attendance form's download
// in this browser only, so names never go into the class database.
import { h, fill, plural } from '../../shared/dom.js';
import { readTable, toCsv } from '../../assign-fictions/js/files.js';
import { meetingLabel, meetingShort, checkAttendance, attendanceRows, shuffled } from './exit-model.js';

export function mountExitAdmin(root, store) {
  root.classList.add('admin');
  let user; let meetings = null; let chosen = null; let tickets = null; let error = null; let result = null;

  const fail = (e) => { error = e; render(); };
  function download(name, rows) {
    const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff', toCsv(rows)], { type: 'text/csv' })), download: name });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  function render() {
    if (error) {
      const denied = error.code === 'permission-denied';
      return fill(root, h('div', { class: 'gate' }, h('h1', {}, denied ? 'This account can’t open this page' : 'Something went wrong'),
        h('p', {}, denied ? `You’re signed in as ${user?.email}. Use the Google address named in the database rules.` : error.message),
        h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: () => location.reload() }, 'Reload'),
          denied && h('button', { class: 'btn', onclick: async () => { await store.signOut(); location.reload(); } }, 'Sign out'))));
    }
    if (user === undefined) return fill(root, h('div', { class: 'gate' }, h('h1', {}, 'Loading…')));
    if (!user) {
      const msg = h('p', { class: 'bad-text' });
      return fill(root, h('div', { class: 'gate' }, h('h1', {}, 'Exit tickets: instructor sign-in'),
        h('p', {}, 'This page shows the exit tickets and checks attendance. Students don’t use it.'),
        h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: async () => { try { await store.signIn(); } catch (e) { msg.textContent = `Sign-in didn’t finish (${e.code || e.message}).`; } } }, 'Sign in with Google')), msg));
    }
    fill(root,
      h('header', {}, h('h1', {}, 'Exit tickets and attendance'),
        h('p', { class: 'row' }, h('a', { href: 'board.html' }, 'Projector page'), !store.demo && h('button', { class: 'linkish', onclick: () => store.signOut() }, 'Sign out'))),
      ticketSection(), attendanceSection());
  }

  function ticketSection() {
    if (meetings === null) return h('section', {}, h('h2', {}, 'Exit tickets'), h('p', { class: 'muted' }, 'Loading…'));
    if (!meetings.length) return h('section', {}, h('h2', {}, 'Exit tickets'), h('p', {}, 'No exit tickets yet. Open one from the projector page.'));
    const pick = h('select', { class: 'field', 'aria-label': 'Meeting', onchange: (e) => choose(e.target.value) },
      meetings.map((m) => h('option', { value: m, selected: m === chosen }, meetingLabel(m))));
    return h('section', {}, h('h2', {}, 'Exit tickets'),
      h('div', { class: 'row' }, pick, tickets && h('span', { class: 'muted' }, plural(tickets.length, 'ticket')),
        tickets?.length > 0 && h('button', { class: 'btn small', onclick: () => download(`exit-tickets-${chosen}.csv`, [['Surprised', 'Confused or wants more'], ...tickets.map((t) => [t.surprise, t.confusion])]) }, 'Download')),
      tickets === null ? h('p', { class: 'muted' }, 'Loading…')
        : h('ol', { class: 'tickets' }, tickets.map((t) => h('li', {},
          h('p', {}, h('span', { class: 'tag' }, 'Surprised'), t.surprise),
          h('p', {}, h('span', { class: 'tag' }, 'Confused or wants more'), t.confusion)))));
  }

  async function choose(m) {
    chosen = m; tickets = null; render();
    try { const t = await store.readTickets(m); if (chosen === m) { tickets = shuffled(t); render(); } } catch (e) { fail(e); }
  }

  function attendanceSection() {
    const msg = h('p', { class: 'bad-text' });
    const file = h('input', { type: 'file', accept: '.csv,.zip,text/csv', 'aria-label': 'Attendance form responses', onchange: async (e) => {
      const f = e.target.files[0]; if (!f) return;
      msg.textContent = 'Checking…';
      try {
        const rows = await readTable(f);
        const list = meetings || await store.listExitMeetings();
        const issued = Object.fromEntries(await Promise.all(list.map(async (m) => [m, new Set(await store.readCodes(m))])));
        result = checkAttendance(rows, issued); render();
      } catch (err) { if (err.code === 'permission-denied') return fail(err); msg.textContent = err.message; }
    } });
    return h('section', {}, h('h2', {}, 'Attendance'),
      h('p', {}, 'In the attendance form’s Responses tab, open the three-dot menu, choose ', h('strong', {}, 'Download responses (.csv)'), ', and open that file here. It’s read on this computer only.'),
      h('p', { class: 'row' }, file), msg,
      result && results());
  }

  function results() {
    const { meetings: ms, byMeeting, emails, otherDays } = result;
    return h('div', { class: 'results' },
      h('table', { class: 'numbers' }, h('thead', {}, h('tr', {}, h('th', {}, 'Meeting'), h('th', {}, 'Present'), h('th', {}, 'To look at'))),
        h('tbody', {}, ms.map((m) => h('tr', {}, h('td', {}, meetingShort(m)), h('td', {}, byMeeting[m].present.size), h('td', {}, byMeeting[m].flagged.length))))),
      otherDays > 0 && h('p', { class: 'muted' }, `${plural(otherDays, 'response')} from days with no exit ticket ignored.`),
      ms.some((m) => byMeeting[m].flagged.length) && h('div', {}, h('h3', {}, 'To look at'),
        h('p', { class: 'muted' }, 'Not counted as present. A typo in the code is the usual reason; the same code from two people means one of them shared it.'),
        h('table', { class: 'numbers flagged' }, h('thead', {}, h('tr', {}, h('th', {}, 'Meeting'), h('th', {}, 'Email'), h('th', {}, 'Code sent'), h('th', {}, 'Why'))),
          h('tbody', {}, ms.flatMap((m) => byMeeting[m].flagged.map((f) => h('tr', {}, h('td', {}, meetingShort(m)), h('td', {}, f.email), h('td', {}, f.typed || '—'), h('td', {}, f.why))))))),
      h('p', { class: 'row' }, h('button', { class: 'btn main', onclick: () => download('attendance.csv', attendanceRows(result)) }, 'Download attendance'),
        h('span', { class: 'muted' }, `${plural(emails.length, 'student')}, one row each, a column for each meeting`)));
  }

  queueMicrotask(() => store.watchUser(async (u) => {
    user = u || null; error = null; render();
    if (!user) return;
    try { meetings = await store.listExitMeetings(); render(); if (meetings.length) choose(meetings[0]); } catch (e) { fail(e); }
  }));
}
