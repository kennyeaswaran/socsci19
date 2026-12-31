import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CODE_WORDS, CODE_RE, newCode, normCode, newNumber, cleanTicket, linkify, dateOf,
  checkAttendance, attendanceRows, shuffled, meetingOf,
} from '../poll/js/exit-model.js';
import { memoryStore } from '../poll/js/store-memory.js';

test('codes: words fit the pattern the database rules accept, and are distinct', () => {
  assert.ok(CODE_WORDS.length >= 150);
  assert.equal(new Set(CODE_WORDS).size, CODE_WORDS.length);
  for (const w of CODE_WORDS) assert.match(w, /^[a-z]{3,9}$/, w);
  for (let i = 0; i < 200; i++) assert.match(newCode(), CODE_RE);
  assert.equal(normCode(' Maple 472 '), 'maple-472');
  assert.equal(normCode('MAPLE–472'), 'maple-472');
  assert.equal(normCode('maple_472.'), 'maple-472');
});

test('numbers: four digits, never one of the recent ones', () => {
  const recent = [];
  for (let i = 0; i < 300; i++) { const n = newNumber(recent.slice(-4)); assert.match(n, /^[1-9][0-9]{3}$/); assert.ok(!recent.slice(-4).includes(n)); recent.push(n); }
});

test('tickets need both answers; notes get their https links', () => {
  assert.equal(cleanTicket({ surprise: ' x ', confusion: '' }), null);
  assert.deepEqual(cleanTicket({ surprise: ' x ', confusion: 'y' }), { surprise: 'x', confusion: 'y' });
  assert.equal(cleanTicket({ surprise: 'a'.repeat(2000), confusion: 'y' }).surprise.length, 1500);
  assert.deepEqual(linkify('Form: https://docs.google.com/forms/d/e/abc/viewform. Due Thursday'), ['Form: ', { href: 'https://docs.google.com/forms/d/e/abc/viewform' }, '. Due Thursday']);
  assert.deepEqual(linkify('no links, http://not.this'), ['no links, http://not.this']);
});

test('dates: both Google timestamp styles; meetings by Irvine time', () => {
  assert.equal(dateOf('2027/01/05 12:10:03 PM PST'), '2027-01-05');
  assert.equal(dateOf('1/5/2027 12:10:03'), '2027-01-05');
  assert.equal(dateOf('Jan 5'), null);
  assert.equal(meetingOf(new Date('2027-01-06T05:30:00Z')), '2027-01-05'); // 9:30 pm in Irvine
});

test('attendance: right code that day counts; shared, unknown, missing and wrong-day codes are flagged', () => {
  const issued = { '2027-01-05': new Set(['maple-472', 'otter-001', 'kiwi-555', 'fern-100']), '2027-01-07': new Set(['lark-200']) };
  const rows = [
    ['Timestamp', 'Email Address', 'Attendance code'],
    ['2027/01/05 12:15:00 PM PST', 'a@uci.edu', 'Maple 472'], // present
    ['2027/01/05 12:16:00 PM PST', 'b@uci.edu', 'otter-001'], // shared with c
    ['2027/01/05 12:40:00 PM PST', 'c@uci.edu', 'otter-001'],
    ['2027/01/05 12:17:00 PM PST', 'd@uci.edu', 'kiwi-554'], // typo, then right
    ['2027/01/05 12:18:00 PM PST', 'd@uci.edu', 'kiwi-555'],
    ['2027/01/05 12:19:00 PM PST', 'e@uci.edu', ''], // no code
    ['2027/01/06 9:00:00 AM PST', 'f@uci.edu', 'fern-100'], // no exit ticket that day
    ['2027/01/07 12:15:00 PM PST', 'a@uci.edu', 'lark-200'], // present again
    ['2027/01/07 12:15:30 PM PST', 'g@uci.edu', 'maple-472'], // Tuesday's code on Thursday
  ];
  const r = checkAttendance(rows, issued);
  const tue = r.byMeeting['2027-01-05']; const thu = r.byMeeting['2027-01-07'];
  assert.deepEqual([...tue.present].sort(), ['a@uci.edu', 'd@uci.edu']);
  assert.deepEqual(tue.flagged.map((f) => [f.email, f.why]), [['b@uci.edu', 'code also sent by c@uci.edu'], ['c@uci.edu', 'code also sent by b@uci.edu'], ['e@uci.edu', 'no code']]);
  assert.deepEqual([...thu.present], ['a@uci.edu']);
  assert.deepEqual(thu.flagged.map((f) => [f.email, f.why]), [['g@uci.edu', 'code not given out that day']]);
  assert.equal(r.otherDays, 1);
  const out = attendanceRows(r);
  assert.deepEqual(out[0], ['Email', '2027-01-05', '2027-01-07', 'Meetings present']);
  assert.deepEqual(out.find((x) => x[0] === 'a@uci.edu'), ['a@uci.edu', 1, 1, 2]);
  assert.deepEqual(out.find((x) => x[0] === 'b@uci.edu'), ['b@uci.edu', '', '', 0]);
  assert.throws(() => checkAttendance([['Name', 'Code']], issued), /Timestamp and Email Address/);
});

test('shuffled keeps every ticket', () => {
  const list = Array.from({ length: 50 }, (_, i) => i);
  assert.deepEqual(shuffled(list).sort((a, b) => a - b), list);
});

test('stand-in database: tickets only while open; codes only with a fresh number, once each', async () => {
  const s = memoryStore(); const m = '2027-01-05';
  await assert.rejects(s.saveTicket(m, 'abcdefghijklmn', { surprise: 'x', confusion: 'y' }));
  await s.openExit(m, 'note');
  await s.saveTicket(m, 'abcdefghijklmn', { surprise: 'x', confusion: 'y' });
  await assert.rejects(s.saveTicket(m, 'abcdefghijklmn', { surprise: 'x', confusion: 'y', table: 3 }));
  await assert.rejects(s.claimCode(m, 'maple-472', '1234'));
  await s.showNumber(m, '1234');
  await s.claimCode(m, 'maple-472', '1234');
  await assert.rejects(s.claimCode(m, 'maple-472', '1234'));
  await assert.rejects(s.claimCode(m, 'Maple-472', '1234'));
  assert.deepEqual(await s.readCodes(m), ['maple-472']);
  assert.equal(s.latestNumber(m), '1234');
  await s.closeExit();
  await assert.rejects(s.saveTicket(m, 'abcdefghijklmn', { surprise: 'x', confusion: 'z' }));
  assert.deepEqual(await s.listExitMeetings(), [m]);
});
