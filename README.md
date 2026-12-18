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

### If it fails in class

Use a shared spreadsheet with one tab per chatbot, or a show of hands for names
("who got an Elara?").

### What's stored

The chatbot, the prompt, the pasted reply, a table number if given, the time, and
a random code per browser so one device's replies can be removed together. No
names, emails or accounts for students.
