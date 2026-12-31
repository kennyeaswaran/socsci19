# Notes for AI assistants working in this folder

In-class web tools for Kenny Easwaran's Soc Sci 19 (AI Literacy). This folder is
a git repository and the source of <https://www.kennyeaswaran.org/socsci19/>
(GitHub Pages, branch `main`, root folder, no build step). His main website is a
separate repository; course pages there link here with root-relative URLs.

**Don't run git commands here.** Kenny commits and pushes with GitHub Desktop. A
session's git can leave `.git/index.lock` behind and block him.

**This repository is public.** Never put in it: API keys, student rosters or
anything about students, or the instructor's email address (`firestore.rules`
has the placeholder `INSTRUCTOR_EMAIL`; the real one is only in the Firebase
console).

## Layout

```
index.html            list of tools
tools/publish-rules.py  publishes firestore.rules through the Firebase Rules API (run by the workflow below).
                      Takes TOKEN from the workflow's sign-in step, or signs in itself from FIREBASE_RULES_KEY
                      (no google-github-actions/auth needed, if that step ever breaks)
.github/workflows/publish-rules.yml  Kenny edits this one on GitHub: remote tools can't write in .github/
firestore.rules       security rules; pushing a change publishes them (working since Dec 31, 2026: the
                      service account has a custom firebaserules.* role plus Service Account Token Creator on
                      itself). After a rules change, ask Kenny to check the Actions tab shows a green check.
shared/               used by every tool
  base.css  fonts/    colors, type, buttons, tally marks
  dom.js              h() and s() build elements; text is always text, never HTML
  firebase-config.js  public project settings
  firebase.js         the one Firebase connection
chatbots/             "Same prompt, many chatbots" (briefs: names-histogram.md)
  index.html  board.html  control.html  demo.html
  js/defaults.js      starting prompts and chatbots (copied to the database once)
  js/parse.js         pasted text -> names or a number
  js/tally.js         all counting, groups, spreadsheet export
  js/patch.js         changes to groups; read its warning about empty maps
  js/store-*.js       the database, and an in-memory stand-in with the same functions
  js/session.js       sign-in and live data for the instructor pages
  js/student.js  board.js  control.js   one mount function per page
  js/grouper.js       sorting free text with the Claude API
  js/sim.js           made-up answers for the demo and tests
  qr.svg              QR code for the student page's address
poll/                 class poll: survey, votes, recall games (brief: ai-use-survey-and-recall-games.md)
  index.html  board.html  demo.html   phones; projector, which also runs the poll; demo
  exit.html           exit tickets and the attendance check (instructor)
  sets/*.js           question sets, one file each (format at the top of ai-use-survey.js;
                      ai-or-not.js shows page prompts, option colors and `next`)
  js/sets.js          the list of sets the page offers; add a new file here
  js/model.js         tallies, percentages, table scores, spreadsheet, checking a set
  js/chart.js         the 100% bars shared by projector and phones; colors checked with the dataviz validator
  js/rest.js          reading one document without the live connection
  js/student.js  board.js   one mount function per page
  js/exit-*.js        exit tickets: model (codes, numbers, attendance check), config (the
                      attendance form's address), student, board and admin parts
  js/sim.js           made-up answers for the demo and tests
class-list/           one table of every student's assignments for a Canvas page (runs in the browser only)
  list.js             reading and merging lists, numbers for an assignment, the table; app.js the page
failures/             failure items from the week 1 assignment (brief: failure-items.md)
  index.html  browse.html  control.html  demo.html   form, class view, setup, demo
  js/items.js         checking an item, share links, topics, numbers, splitting, spreadsheet
  js/store-*.js       the database, and an in-memory stand-in with the same functions
  js/student.js  browse.js  control.js   one mount function per page
  js/sample.js        made-up items for the demo and tests
field-guide/          2A "Write a field guide" (brief: field-guide.md)
  index.html  control.html   tables' page, and the phase and chatbot page
  js/tasks.js         the tasks: examples, test items with the key, the words on the page
  js/birds-data.js    generated: the marsh photos, labels and credits (iNaturalist)
  js/score.js         scoring a rulebook or a pasted chatbot answer; the chatbot prompt
  img/birds/          photos (960px), small copies, and the two pictures for a chatbot
assign-fictions/      assigning each student a work from the fiction form
  js/files.js         CSV and zip reading, CSV writing (in the browser only)
  js/prefs.js         answers -> scores 3/2/1/0; works sharing a place
  js/assign.js        the assignment, exactly, as a minimum-cost flow
  js/sample.js        made-up responses in the form's layout
tests/
```

**`assign-fictions/` handles student names and emails,** so it never talks to
the database or any server: its Content-Security-Policy has `connect-src
'none'`. Keep it that way, and never commit a real responses file.

A new tool gets its own folder beside `chatbots/`, reuses `shared/`, and adds its
own collections to `firestore.rules`.

## How the data works

- `chatbots/config`: one public document with the current round, whether it's
  open, the prompts, the chatbots, and which results are showing. Student pages
  listen to it.
- `chatbotRounds/{round}/answers/{id}`: one document per reply. Students can
  create (and undo) but never read; only the instructor reads.
- `chatbotRounds/{round}/groups/{prompt}`: group labels and which answers are in
  them. A merge is a pointer (`into`), so nothing is rewritten.
- Prompts of kind `rubric` (the IQ question) are tagged on fixed questions
  (`dims`) instead of grouped. Their tags live in the same groups document,
  under `assign`, as option ids made from the labels (`tally.js`, `rubricOf`).
  The last option of each question is "doesn't say" and is drawn in gray.
  Claude's request only allows the listed options; hand tags always win.
- "Reset" means starting a new round. Old rounds are kept.
- `poll/config`: the set, round, page and `state` (`closed`, `open`, `shown`),
  the shown page's counts (`result`), and `v`, the time of the change. Phones
  show the open page, save as students tap, and show the set's `after` view
  (`chart`, `mine` or `none`) once the page is `shown`. A phone that comes back
  from being locked can take half a minute to hear from its live connection, so
  it also reads the config over Firestore's plain web address (`js/rest.js`) and
  restarts the connection; `v` keeps an older copy from replacing a newer one.
- `pollRounds/{round}/answers/{phone}_{page}`: one document per phone and page,
  replaced as answers change. Its id must be the phone's random code and the page
  (checked in the rules), so a phone can only replace its own. Only the
  projector page reads them.
- `pollRounds/{round}/results/{page}`: the page's counts, written by the
  projector page when it shows results, kept as a record.
- Question sets live in the public repository (Kenny, Dec 30): nothing is
  graded, and reading ahead is studying.
- Recall games (Kenny, Dec 31): a set with `scored: true`, every item with an
  `answer` and usually an `explain`. Its round's config also holds `naming`
  (true until the first results), `names` ({table: name}), `locked` (tables whose
  name Kenny removed), `shown` (pages whose results were shown) and `standings`
  ([{table, points, place}]); `result.tables` has each table's right and members
  for the shown page. `model.js` `standings()`: a table scores the share of its
  members right, members being phones at that table that answered that page or an
  earlier shown one. Names are typed into `pollRounds/{round}/tables/{n}` (rules:
  only while `naming`, 1 to 24 characters, never once locked); the projector page
  copies them into the config for phones.
- Exit tickets (Kenny, Dec 31; attendance counts toward the grade). `exit/config`:
  `meeting` (the date in Irvine, `2027-01-05`), `state` (`open`, `closed`),
  `note` (shown on phones after sending), `v`. While it's open, phones show the
  ticket instead of the poll. `exitTickets/{meeting}/answers/{random id}` holds
  the two answers and nothing else (no name, table, time or code; the id is made
  fresh for each meeting, not the poll's phone code). `exitCodes/{meeting}/codes/{code}`
  holds `num`, the projector's number, and is create-only. The projector page puts
  a new 4-digit number in `exitKeys/{meeting}` every 30 seconds (server time);
  the rules accept a code only with a number from the last two minutes, so a code
  shows the phone was in the room (or someone there relayed a fresh number).
  Students then send their code in Kenny's attendance Google Form (UCI sign-in);
  `exit.html` reads its download in the browser and marks a student present when
  their code was given out that day and no one else sent it. Names never go into
  Firebase. The database still records when each document was created, so a
  ticket and its code could be matched by someone with database access; the
  tool never does, and that's how to describe it to students. Never put code
  words or numbers in the repository.
- `fieldGuide/config`: `phase` is `write`, `test` or `key`; tables' pages
  show the test items and then the key when it changes. The items and key are
  in the page's code, so this only keeps honest people from seeing them early.
  `?phase=test` (or `key`) on the tables' page skips the database, in case it
  can't be reached in class.
- `failures/config`: the current term, whether the form is open (`open`), and
  whether the class view is on (`browse`). Anyone can read it.
- `failureTerms/{term}/items/{id}`: one document per item, anonymous. Students
  can create (and remove their own) only while the form is open, never read.
  The share link must be a `chatgpt.com/share/` link (checked in the page and in
  the rules). The instructor adds `hidden`, `topic` (overrides the student's
  `hobby`) and `n`.
- `failureTerms/{term}/pool/p0…`: what the class view shows, written only by
  the setup page: kept items with their numbers, nothing else. Readable only
  while `browse` is on. Numbers are given once, in the order items came in, and
  never change, so "item 37" means the same thing all through 4A. The class
  view reads one or two documents, not one per item, to stay far under the free
  plan's daily reads.

**Why students don't see live results on their own screens:** Firebase's free
plan allows 50,000 reads a day. 108 pages each watching 500 replies would be
54,000. If students ever need results, write one summary document for them.

**Why no anonymous sign-in for students:** sign-ups are rate-limited per network
address, and a whole class shares the campus network.

**Safety:** the Claude key is in the instructor's localStorage, so anything that
let pasted text run as code would expose it. Keep using `h()`, never `innerHTML`,
and keep the Content-Security-Policy line in `board.html` and `control.html`.

## Testing

`npm test` runs the parser, counting and grouping tests (Node 22, no installs).
For the database rules and a simulated class of 108:

1. In a scratch folder outside this one: `npm i firebase@13.5.1 firebase-tools`,
   a copy of `firestore.rules` with `INSTRUCTOR_EMAIL` replaced by
   `teacher@example.com`, and a `firebase.json` pointing the Firestore emulator
   at port 8085.
2. `npx firebase emulators:start --only firestore --project socsci19-class-tools`
3. Run each file in `tests/emulator/`
   from a copy of this folder that can see that `node_modules`.

After changing `firestore.rules`, remind Kenny to publish it in the Firebase
console; pushing to GitHub doesn't update it.

Look at every changed page at 390, 1280x720 and 1920x1080 before handing it over.
