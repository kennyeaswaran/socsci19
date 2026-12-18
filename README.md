# Soc Sci 19 class tools

Web pages used in class in Soc Sci 19 (AI Literacy), UC Irvine. Published from
this repository at <https://www.kennyeaswaran.org/socsci19/>.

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



Use a shared spreadsheet with one tab per chatbot, or a show of hands for names
("who got an Elara?").

### What's stored

The chatbot, the prompt, the pasted reply, a table number if given, the time, and
a random code per browser so one device's replies can be removed together. No
names, emails or accounts for students.
