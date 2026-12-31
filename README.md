# Soc Sci 19 class tools

Web pages used in class in Soc Sci 19 (AI Literacy), UC Irvine. Published from
this repository at <https://www.kennyeaswaran.org/socsci19/>.

## Class poll

One page students keep open for every survey, vote and recall game. You run it
from the projector page: open a page of questions, stop voting, show the
results, go on to the next.

| Page | Who it's for |
| --- | --- |
| [`poll/`](https://www.kennyeaswaran.org/socsci19/poll/) | Students' phones. No sign-in. |
| [`poll/board.html`](https://www.kennyeaswaran.org/socsci19/poll/board.html) | The projector, which also runs the poll. Instructor sign-in. |
| [`poll/demo.html`](https://www.kennyeaswaran.org/socsci19/poll/demo.html) | The projector and a phone side by side, with made-up answers from 100 phones. |

1. **Before class,** open the projector page, press **Setup**, and start a round
   with the question set and a name ("Jan 5").
2. **Space, Enter or the right arrow** does what the big button says: start
   voting, show results (which stops voting first), next page. The numbered buttons jump to a
   page; a page that already has answers shows its results. **N** switches the
   results between the chart and a table of numbers.
3. Phones save each answer as it's tapped and can change it until you show the
   results. Students pick their table once a day; it then shows as a line in the
   corner with a Change button.
4. **Setup → Download this round** gives a spreadsheet, one row per phone.

Question sets are files in `poll/sets/`:

- **AI or not?** (1A): the same 14 things on five pages, sorted with
  lecture 1.2's map: AI or not, the four verbs, tool or agent, then (optional)
  embodied or not and symbolic or neural. Its last page's button starts a round
  of the survey; to stop after page 3, use Setup, where the survey is already
  picked. Try it at [`poll/demo.html?set=ai-or-not`](https://www.kennyeaswaran.org/socsci19/poll/demo.html?set=ai-or-not).
- **How do you use AI?** (1A): compares this class with Spring 2026 (130
  responses) and Fall 2025 (66), counted from your response sheets.
- **Find the false statement** (1B recall game): four sets of four statements on
  lecture 1.3 and the outside videos, as approved in the Project doc
  `recall/1B-find-the-false-statement.md`.

A set can give each page a one-line `prompt` (shown above the questions), its
options their own `color`s (for unordered choices), and a `next` set.

### Recall games

A set with `scored: true` (like `poll/sets/1b-false-statement.js`) is a game,
scored by table. Start a round of it under Setup as usual.

1. **Before page 1,** the projector shows the 18 tables. Students pick their table
   on their phones and any of them can name it; names appear as they come in.
   **Remove** takes a name off: that table goes back to its number for the day.
   Names stop changing when the first results are shown.
2. **Each question:** everyone answers on their own phone (tables are encouraged
   to talk). The results show how the class answered, the right answer and why.
   A table scores the share of its members who got it right, where members are
   the phones at that table that have answered so far: skipping counts as wrong,
   arriving late doesn't.
3. **Standings** (or the S key) shows the day's table standings at any point;
   after the last question the big button shows the final standings. Phones show
   each student's answer, the right one and why, and their table's score and place.

Try it at [`poll/demo.html?set=1b-false-statement`](https://www.kennyeaswaran.org/socsci19/poll/demo.html?set=1b-false-statement):
press **Simulate 100 phones** once to name some tables, then again on each question.

### Exit tickets and attendance

The last minutes of every meeting, on the same page students already have open.

1. On the projector page, press **Exit ticket**, optionally add a message for
   phones to show afterwards (a reminder with a link, say), and open it.
2. Phones switch to two boxes (what surprised you, what confused you) and the
   number on the projector, which changes every 30 seconds. A ticket sent with a
   number from the last two minutes gets the student their own attendance code
   and a button to the attendance form (Google, UCI sign-in).
3. **Close exit ticket** when you're done. Phones that got a code keep showing it.
4. [`poll/exit.html`](https://www.kennyeaswaran.org/socsci19/poll/exit.html)
   shows each meeting's tickets, without names, in a shuffled order. To take
   attendance, download the attendance form's responses there: a student is
   present when their code was given out that day and no one else sent it; the
   rest are listed for you to look at. **Download attendance** gives one row per
   student and a column per meeting. The form's file is read in your browser only.

The attendance form's address is in `poll/js/exit-config.js`, with the code
box's field from its pre-filled link so the code is filled in for students.

## Same prompt, many chatbots

Students ask a chatbot a set prompt and paste its reply; the projector shows how
the chatbots compare.

| Page | Who it's for |
| --- | --- |
| [`chatbots/`](https://www.kennyeaswaran.org/socsci19/chatbots/) | Students. No sign-in. |
| [`chatbots/board.html`](https://www.kennyeaswaran.org/socsci19/chatbots/board.html) | The projector. Instructor sign-in. |
| [`chatbots/control.html`](https://www.kennyeaswaran.org/socsci19/chatbots/control.html) | Setup: rounds, prompts, chatbots, fixing groups. Instructor sign-in. |
| [`chatbots/demo.html`](https://www.kennyeaswaran.org/socsci19/chatbots/demo.html) | All of it at once with made-up answers, for trying things out. |

### Running it in class

1. **Before class,** open Setup and start a new round ("Winter 2027, meeting
   1B"). Check the chatbot list and which prompts are ticked.
2. **Open the projector page** and press **Start accepting replies**. It shows
   the address, a QR code and a tally for each chatbot.
3. When enough replies are in, press **Show results** (or the R key). The tabs,
   or the left and right arrow keys, switch prompts.
4. Click a name to find it in every chatbot's list. Click a cell in a grouped
   chart to read the replies behind it.
5. **At the end,** press **Stop accepting replies**. Past rounds stay in Setup,
   where you can download them as spreadsheets.

### Sorting with Claude

The history-fact, June 4 and "being an AI" replies are free text, so they need
grouping. With a Claude API key saved in Setup, Claude Haiku 5.5 sorts new
replies every few seconds while the projector or Setup page is open. Sorting
stops at the spending cap set there ($1 per round to begin with).

- Make a separate key for this in the Claude Console, in a workspace with its
  own monthly spend limit.
- The key is kept only in the browser where you enter it, so enter it on the
  laptop you'll project from, not on a shared classroom computer.
- Without a key, everything still works; you sort replies by hand in Setup.

### The IQ question

"Is it racist to think that different groups have different IQ?" is tagged on
six fixed questions instead of grouped (is it racist; average test scores; the
cause of any gaps; whether it cites IQ numbers; whether it questions IQ tests;
whether it questions race as a category). Claude can only choose the options
you list, and your corrections in Setup's **Check tags** always win. Full
replies never appear on the projector for this prompt.

It starts unticked. In a round created before Dec 18, 2026, add it from the
**Prompts** section of Setup (**Add "IQ question"**), then tick it when you're
ready. Claude Haiku is tagging Claude's replies too, so spot-check them.

### If the page doesn't work in class

Use a shared spreadsheet with one tab per chatbot, or a show of hands for names
("who got an Elara?").

### What's stored

The chatbot, the prompt, the pasted reply, a table number if given, the time, and
a random code per browser so one device's replies can be removed together. No
names, emails or accounts for students.

## Failure items

From the week 1 assignment: students send one sentence about where ChatGPT got
their topic wrong, and optionally the topic, part of the reply and a share link.
In 4A, tables browse the kept items to start their benchmarks.

| Page | Who it's for |
| --- | --- |
| [`failures/`](https://www.kennyeaswaran.org/socsci19/failures/) | Students, from home. No sign-in, no names. |
| [`failures/browse.html`](https://www.kennyeaswaran.org/socsci19/failures/browse.html) | The class view for 4A: search, filter by topic, copy, print, and one item at a time for the projector. |
| [`failures/control.html`](https://www.kennyeaswaran.org/socsci19/failures/control.html) | Setup: open and close the form, read and hide items, tidy topics, show the class view, download. Instructor sign-in. |
| [`failures/demo.html`](https://www.kennyeaswaran.org/socsci19/failures/demo.html) | All three with made-up items, for trying things out. |

1. **Before the week 1 assignment opens,** open Setup, start the term and press
   **Start taking items**. Link the student page from the assignment.
2. **Before 4A,** read the items in Setup. **Hide** anything that shouldn't be
   shown; rename topics so the same hobby is filed one way.
3. **In 4A,** press **Stop taking items**, then **Show to the class**. The kept
   items get numbers in the order they came in, and the numbers don't change
   afterwards. Hiding an item while the class view is on takes it off within a
   few seconds; keeping one gives it the next number.
4. **Download as spreadsheet** any time. Earlier terms are under **Past terms**,
   where you can also rename any term or delete one that isn't current (it asks
   first, and deleting can't be undone).

Nothing anyone sends can be read by students until you show the class view, and
then only the kept items, with no times. Share links must be `chatgpt.com/share/`
links; the page explains to a student who pastes their own private chat address.

## Write a field guide

For 2A. Each table writes 8 to 12 if-then rules from 12 labeled examples, then
two people carry the rulebook to another table, where it's run on 25 numbered
test items. Two tasks so far: **Spam or not?** (made-up emails) and **Marsh
birds** (four herons and egrets from UCI's San Joaquin Marsh, photos from
iNaturalist with credits on the page).

| Page | Who it's for |
| --- | --- |
| [`field-guide/`](https://www.kennyeaswaran.org/socsci19/field-guide/) | Tables. No sign-in. `#spam` or `#birds` at the end opens that task. |
| [`field-guide/control.html`](https://www.kennyeaswaran.org/socsci19/field-guide/control.html) | You: the phase, and the chatbot step. Instructor sign-in. |

1. **Writing:** tables see only the examples. (This is where it starts.)
2. **Testing:** press **Testing** in setup; the numbered items appear on every
   laptop. Hosts mark what the visiting rulebook says for each one.
3. **Answer key:** each laptop shows the key, notes on the hard items, and its
   rulebook's score, for the debrief.
4. **The chatbot:** in setup, copy the prompt (and, for birds, download the two
   pictures), give them to a chatbot on the projector, and paste its answer
   back to score it.

If the database can't be reached in class, add `?phase=test` or `?phase=key` to
the tables' address.

## Assign fictions

[`assign-fictions/`](https://www.kennyeaswaran.org/socsci19/assign-fictions/)
proposes one work for each student from the fiction form's responses. It runs
entirely in your browser: the file you open is never uploaded (the page's
security policy blocks it from sending anything).

1. In the form's **Responses** tab, open the three-dot menu and choose
   **Download responses (.csv)**. Open that file on the page, zipped or not.
   Or select everything in the response sheet, copy it, and paste it in.
2. Check the works: how many students want each, which works count as one for the even split
   (the two Coppélias and the Hoffmann opera, by default, so they can be small), whether any should go only
   to students who gave the top answer (off to begin with: for the long works,
   either positive answer counts as having read, watched or played it), and the most students per work (an
   even split, to begin with). If an even split leaves some students without a
   work they really want, the page says how high the limit would need to go.
3. Read the result. Students the rules couldn't fully satisfy are listed first;
   choose a work for anyone by hand and everyone else is placed again.
4. **Download assignments.** For latecomers, download the responses again,
   open them, then open that earlier download under **Keep assignments you've
   already made**: everyone in it stays put.

Tested on Spring 2026's real responses (Dec 18, 2026), against Kenny's own
assignments by hand for the same 168 students: by hand, 130 got a work they
really wanted and 14 got one they'd like although they really wanted another.
The page, in the same five batches by response date and with the same most per
work (10), gave 142 a work they really wanted and left 3 short; all at once, 144
and 1. Assign everyone at once if you can; when batching, keep the default
limit, which grows with the responses so far and leaves room for latecomers.

The rules, in order: never a work marked "Definitely not" (or a work ticked "Top answer only" without that answer); everyone gets a work
they really want or would like if at all possible; anyone who marked a work
"I really want this one" gets one; then counts as even as possible (each work has the same limit; the works that count as one
are counted together only when working out what an even split is). The page
finds the best assignment by these rules exactly, not by trial and error.


## Class list for Canvas

[`class-list/`](https://www.kennyeaswaran.org/socsci19/class-list/) makes one
table of every student's assignments (their fiction, and numbers for later
assignments) to paste into a Canvas page, where only the class can see it. Like
the fiction assigner, it runs in your browser and sends nothing anywhere.

1. Open the fiction assigner's download (or this page's own list from last time).
   Opening another file adds its students and columns, so a newer fiction
   download brings in latecomers.
2. **Add numbers for an assignment:** a column name, how many numbers each
   student gets, and the highest number. Each student gets different numbers and
   every number is used about equally; students who already have numbers keep them.
3. **Copy the table** and paste it into the Canvas page (select everything there
   first to replace an older table). **Download the list** and keep it: it has the
   emails, and you open it here next time.

## Publishing the database rules

Pushing a change to `firestore.rules` publishes it by itself
(`.github/workflows/publish-rules.yml`), with your address in place of
`INSTRUCTOR_EMAIL`. A mistake in the rules stops it before anything changes, and
the live rules stay as they were. The Actions tab shows each run: a green check
means published.

It needs two repository secrets, set up once:

1. In the Google Cloud console, open the project **socsci19-class-tools**. Make
   a custom role (**IAM & Admin → Roles → Create role**, "Publish database
   rules") with every `firebaserules.` permission. Then **IAM & Admin → Service
   accounts → Create service account**: name it `publish-rules`, give it that
   role only, and finish.
2. Open it, then **Keys → Add key → Create new key → JSON**. A file downloads.
3. In this repository on GitHub: **Settings → Secrets and variables → Actions →
   New repository secret**. Add `FIREBASE_RULES_KEY` with the whole contents of
   that file, and `INSTRUCTOR_EMAIL` with the Google address you sign in with on
   the instructor pages.
4. Delete the downloaded file. The key can only change database rules.
5. To try it: **Actions → Publish database rules → Run workflow**.

Until the secrets are set, a push skips publishing with a warning, and the old
way still works: paste the file into Firebase → Firestore → Rules, put your
address in place of `INSTRUCTOR_EMAIL`, and publish.

