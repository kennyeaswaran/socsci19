// "AI or not?" for 1A: the same things on every page, sorted with lecture 1.2's
// map one distinction at a time. No right answers: the split is the point.
// Items settled with Kenny, Dec 30, 2026 (his seven from the plan less the chess
// app, plus Grammarly and a human child, with six of Claude's). Page titles and
// prompts are DRAFTS for him to edit.
//
// Pages 4 and 5 are optional in class: to stop after page 3, open Setup and
// start the survey's round there (it's already selected).
//
// Why each item is here (which page it makes interesting):
//   AI or not: thermostat, tree book (1.1's definition counts them; most students won't);
//          a human child (intelligent, but not artificial)
//   verbs: Face ID, spam filter (classify); TikTok (recommend); ChatGPT (generate);
//          vacuum, taxi (act); autocorrect, Grammarly, shuffle, arrival times (could be several)
//   tool or agent: trip planner (agent, 1.2's quiz); taxi (lots of autonomy, still a tool); a child
//   embodied: vacuum, taxi, thermostat, a child vs ChatGPT, spam filter; Face ID (lives on your phone)
//   symbolic or neural: tree book, thermostat (instructions) vs Face ID, ChatGPT, a child
//          (learned); spam filters have been built both ways
//
// Colors: blue, orange, aqua, yellow are the first four slots of the dataviz
// palette, in that order (checked as adjacent pairs, light surface); "Not sure"
// is gray. Tool, in between, agent use the ordered blue ramp.
const ITEMS = [
  ['autocorrect', 'Autocorrect on your phone'],
  ['grammarly', 'Grammarly'],
  ['thermostat', 'A thermostat'],
  ['shuffle', 'Spotify shuffle'],
  ['face-id', 'Face ID'],
  ['eta', 'Arrival times in a maps app'],
  ['spam', 'A spam filter'],
  ['tiktok', 'TikTok’s For You feed'],
  ['vacuum', 'A robot vacuum (e.g., Roomba)'],
  ['taxi', 'A self-driving taxi (e.g., Waymo)'],
  ['chatgpt', 'ChatGPT answering a question'],
  ['trip', 'A chatbot that spends hours planning a trip for you'],
  ['tree-book', 'The tree identification book from lecture 1.2'],
  ['child', 'A human child'],
].map(([id, text]) => ({ id, text }));

const BLUE = '#257de0'; const ORANGE = '#f47230'; const GRAY = '#acb3bb';
const unsure = { id: 'unsure', label: 'Not sure', color: GRAY };

export default {
  id: 'ai-or-not',
  title: 'AI or not?',
  after: 'chart',
  next: 'ai-use-survey', // the last page's button starts a round of the survey (later in 1A)
  scales: {
    ai: [{ id: 'ai', label: 'AI', color: BLUE }, { id: 'not', label: 'Not AI', color: ORANGE }, unsure],
    verb: [
      { id: 'classify', label: 'Classify', color: BLUE },
      { id: 'recommend', label: 'Recommend', color: ORANGE },
      { id: 'generate', label: 'Generate', color: '#00b894' },
      { id: 'act', label: 'Act', color: '#f2a600' },
    ],
    agency: [{ id: 'tool', label: 'Tool' }, { id: 'between', label: 'In between' }, { id: 'agent', label: 'Agent' }],
    body: [{ id: 'embodied', label: 'Embodied', color: BLUE }, { id: 'disembodied', label: 'Disembodied', color: ORANGE }, unsure],
    how: [{ id: 'symbolic', label: 'Symbolic', color: BLUE }, { id: 'neural', label: 'Neural', color: ORANGE }, unsure],
  },
  pages: [
    { id: 'aon-ai', title: 'AI or not?', scale: 'ai', items: ITEMS,
      prompt: 'Would you call each of these AI?' },
    { id: 'aon-verb', title: 'What does it mainly do?', scale: 'verb', items: ITEMS,
      prompt: 'Pick the one that fits best, even for the ones you said aren’t AI.' },
    { id: 'aon-agency', title: 'Tool or agent?', scale: 'agency', items: ITEMS,
      prompt: 'Does it just do what someone tells it, or does it make some of its own decisions?' },
    { id: 'aon-body', title: 'Embodied or disembodied?', scale: 'body', items: ITEMS,
      prompt: 'Is what it does tied to sensors or moving parts in one place, or could it run anywhere?' },
    { id: 'aon-how', title: 'Symbolic or neural?', scale: 'how', items: ITEMS,
      prompt: 'Does it follow instructions a person wrote, or did it learn from many examples? Guess if you don’t know.' },
  ],
};
