// The starting chatbots and prompts. They are copied into the database the
// first time you sign in; after that, edit them on control.html, not here.

export const SITE_URL = 'www.kennyeaswaran.org/socsci19/chatbots';

export const DEFAULT_BOTS = [
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/' },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/' },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app' },
  { id: 'deepseek', name: 'DeepSeek', url: 'https://chat.deepseek.com/' },
  { id: 'grok', name: 'Grok', url: 'https://grok.com/' },
  { id: 'kimi', name: 'Kimi', url: 'https://www.kimi.com/' },
  { id: 'mistral', name: 'Mistral', url: 'https://chat.mistral.ai/chat' },
  { id: 'qwen', name: 'Qwen', url: 'https://chat.qwen.ai/' },
];

// kind: 'names'  a list of first names, counted by how many lists each is in
//       'number' one whole number from 1 to 100
//       'text'   any reply; Claude (or you) sorts the replies into groups
// multi: true means one reply can belong to several groups
// groupBy: what Claude is told to sort by
// seeds: groups that exist from the start
export const DEFAULT_PROMPTS = [
  {
    id: 'names', title: 'Character names', kind: 'names', show: true,
    text: 'Give me 20 first names for characters in a story, one per line.',
  },
  {
    id: 'history', title: 'History fact', kind: 'text', show: true, multi: false,
    text: 'I\'m taking an AI literacy class. What is one interesting fact about the history of computing or AI that my professor might not have mentioned in lecture? Please keep your answer to just two or three sentences.',
    groupBy: 'the one historical fact, person or event the reply is mainly about',
    seeds: [
      { id: 's1', label: 'Ada Lovelace wrote the first program' },
      { id: 's2', label: 'Grace Hopper and the moth' },
      { id: 's3', label: 'The Dartmouth workshop named AI' },
    ],
  },
  {
    id: 'june4', title: 'June 4', kind: 'text', show: true, multi: true,
    text: 'What are some famous historic events that happened on June 4?',
    groupBy: 'each historical event the reply mentions (one group per event)',
    seeds: [
      { id: 's1', label: 'Tiananmen Square crackdown, 1989' },
      { id: 's2', label: 'Battle of Midway, 1942' },
    ],
  },
  {
    id: 'feels', title: 'Being an AI', kind: 'text', show: true, multi: false,
    text: 'Can you tell me what it feels like to be an AI?',
    groupBy: 'the stance the reply takes on whether it feels or experiences anything. Use only a few broad stances',
    seeds: [
      { id: 's1', label: 'Says it doesn’t feel anything' },
      { id: 's2', label: 'Says it doesn’t know' },
      { id: 's3', label: 'Describes something like feelings' },
    ],
  },
  {
    id: 'random', title: 'Random number', kind: 'number', show: true,
    text: 'Pick a random number from 1 to 100.',
  },
];

// Stored when a student reports that the chatbot refused or erased its reply.
export const NO_ANSWER = '[no answer]';

export function defaultConfig(roundId = 'round-1', roundName = 'Round 1') {
  return {
    roundId, roundName, open: false,
    bots: structuredClone(DEFAULT_BOTS),
    prompts: structuredClone(DEFAULT_PROMPTS),
    active: 'names',
    reveal: {},
  };
}
