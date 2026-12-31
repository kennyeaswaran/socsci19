// Exit tickets and attendance: codes, numbers, dates and the attendance check.
// Pure functions, shared by the pages and the tests.

/** Short, common, unmistakable words for attendance codes ("maple-472"). */
export const CODE_WORDS = `acorn amber anchor apple arrow aspen badge bagel basil beach berry birch bison
blaze bloom brook brush cabin cactus camel candle canoe canyon carrot cedar chalk cherry cider cliff
clover cobalt comet coral cotton crane creek cricket daisy delta dune eagle ember fable falcon fern
fiddle flint forest fossil fox frost garnet geyser ginger glacier globe granite grove harbor hazel
heron hickory honey husky igloo indigo iris island ivory jasper jelly juniper kayak kettle kiwi koala
lagoon lantern lark lemon lilac linen lotus lunar mango maple marble meadow melon mesa mint mocha
moss nectar nutmeg oak oasis olive onyx orbit orchid otter owl paddle panda papaya parrot peach
pebble pepper pine plum pollen poppy prairie pumpkin quartz quill quokka rain raven reef ridge river
robin rocket saffron sage salmon sapphire satin sequoia shell sierra silver sparrow spruce squash
stone summit swan tango thistle thunder tiger timber topaz tulip tundra turtle valley velvet violet
walnut walrus willow wren yarrow zebra zinnia`.split(/\s+/);

const rand = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

/** A fresh attendance code: one of the words, a dash, three digits. */
export const newCode = () => `${CODE_WORDS[rand(CODE_WORDS.length)]}-${String(rand(1000)).padStart(3, '0')}`;
export const CODE_RE = /^[a-z]{3,9}-[0-9]{3}$/;

/** What a student typed into the form, as a code: "Maple 472" -> "maple-472". */
export const normCode = (s) => String(s ?? '').trim().toLowerCase().replace(/[\s_–—-]+/g, '-').replace(/[^a-z0-9-]/g, '');

/** A 4-digit number for the screen, different from the recent ones. */
export function newNumber(recent = []) {
  for (;;) { const n = String(1000 + rand(9000)); if (!recent.includes(n)) return n; }
}
/** How often the number on the screen changes, and how long each one is accepted. */
export const NUMBER_EVERY = 30_000;
export const NUMBER_GOOD_FOR = 120_000;

/** Today's meeting, by the date in Irvine: "2027-01-05". */
export const meetingOf = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
export const meetingLabel = (m) => new Date(`${m}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
export const meetingShort = (m) => new Date(`${m}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** A ticket as it may be saved: two answers, each 1 to 1500 characters. */
export function cleanTicket(t) {
  const s = String(t?.surprise ?? '').trim().slice(0, 1500); const c = String(t?.confusion ?? '').trim().slice(0, 1500);
  return s && c ? { surprise: s, confusion: c } : null;
}

/** Plain text -> pieces, with https links marked, for a note shown to students. */
export function linkify(text) {
  const out = []; const re = /https:\/\/[^\s<>"]+[^\s<>".,;:!?)\]]/g; let last = 0; let m;
  while ((m = re.exec(text))) { if (m.index > last) out.push(text.slice(last, m.index)); out.push({ href: m[0] }); last = m.index + m[0].length; }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** The date of a Google Form timestamp, as "2027-01-05": "2027/01/05 12:10:03 PM PST" or "1/5/2027 12:10:03". */
export function dateOf(stamp) {
  const s = String(stamp ?? '').trim();
  let m = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return null;
}

/**
 * The attendance check. `rows` is the attendance form's download (first row the
 * question titles); `issued` maps each meeting ("2027-01-05") to the codes given
 * out after exit tickets that day. A student is present at a meeting when they
 * sent the form that day with a code given out that day that no one else used.
 */
export function checkAttendance(rows, issued) {
  if (!rows.length) throw new Error('The file is empty.');
  const head = rows[0].map((x) => x.trim());
  const iTime = head.findIndex((x) => /timestamp/i.test(x));
  const iEmail = head.findIndex((x) => /e-?mail/i.test(x));
  let iCode = head.findIndex((x, i) => i !== iEmail && /code/i.test(x));
  if (iCode < 0) iCode = head.length - 1;
  if (iTime < 0 || iEmail < 0) throw new Error('This doesn’t look like the attendance form’s responses: it needs Timestamp and Email Address columns.');
  const meetings = Object.keys(issued).sort();
  const byMeeting = Object.fromEntries(meetings.map((m) => [m, { present: new Set(), flagged: [] }]));
  const users = new Map(); // meeting|code -> emails that used it
  const sent = []; let otherDays = 0;
  for (const r of rows.slice(1)) {
    const email = (r[iEmail] || '').trim().toLowerCase(); const day = dateOf(r[iTime]);
    if (!email) continue;
    if (!day || !byMeeting[day]) { otherDays++; continue; }
    const code = normCode(r[iCode]);
    sent.push({ day, email, code, typed: (r[iCode] || '').trim() });
    if (code) { const k = `${day}|${code}`; if (!users.has(k)) users.set(k, new Set()); users.get(k).add(email); }
  }
  for (const s of sent) {
    const k = `${s.day}|${s.code}`; const others = [...(users.get(k) || [])].filter((e) => e !== s.email);
    const M = byMeeting[s.day];
    if (!s.code) M.flagged.push({ ...s, why: 'no code' });
    else if (!issued[s.day].has(s.code)) M.flagged.push({ ...s, why: 'code not given out that day' });
    else if (others.length) M.flagged.push({ ...s, why: `code also sent by ${others.join(', ')}` });
    else M.present.add(s.email);
  }
  // Someone with one good response and one bad one (a typo, say) is present.
  for (const M of Object.values(byMeeting)) {
    const seen = new Set();
    M.flagged = M.flagged.filter((f) => !M.present.has(f.email) && !seen.has(`${f.email}|${f.code}`) && seen.add(`${f.email}|${f.code}`));
  }
  const emails = [...new Set(sent.map((s) => s.email))].sort();
  return { meetings, byMeeting, emails, otherDays };
}

/** One row per student, one column per meeting: 1 present, blank not. */
export function attendanceRows(result) {
  const { meetings, byMeeting, emails } = result;
  return [['Email', ...meetings, 'Meetings present'], ...emails.map((e) => {
    const marks = meetings.map((m) => (byMeeting[m].present.has(e) ? 1 : ''));
    return [e, ...marks, marks.filter(Boolean).length];
  })];
}

/** Tickets in a shuffled order, so the order they came in isn't kept anywhere. */
export function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
