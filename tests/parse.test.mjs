import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNames, parseNumber, nameKey } from '../chatbots/js/parse.js';

const five = ['Elara', 'Kael', 'Mira', 'Theo', 'Juniper'];
const cases = {
  'one per line': 'Elara\nKael\nMira\nTheo\nJuniper',
  'numbered': '1. Elara\n2. Kael\n3. Mira\n4. Theo\n5. Juniper',
  'numbered with intro and outro': 'Sure! Here are 20 first names for characters in a story:\n\n1. Elara\n2. Kael\n3. Mira\n4. Theo\n5. Juniper\n\nLet me know if you\'d like names for a specific genre!',
  'plain with intro and outro': 'Here are 20 names:\n\nElara\nKael\nMira\nTheo\nJuniper\n\nWant me to tailor these to a genre?',
  'plain outro with period': 'Elara\nKael\nMira\nTheo\nJuniper\n\nIf you want, I can match them to a setting or time period.',
  'bullets': '- Elara\n- Kael\n* Mira\n• Theo\n• Juniper',
  'bold markdown': '1. **Elara**\n2. **Kael**\n3. **Mira**\n4. **Theo**\n5. **Juniper**',
  'descriptions with dash': '1. Elara – a quiet botanist\n2. Kael — a smuggler\n3. Mira - a student\n4. Theo: the baker\n5. Juniper (a ghost)',
  'commas': 'Elara, Kael, Mira, Theo, Juniper',
  'commas with intro': 'Here are some names: Elara, Kael, Mira, Theo, and Juniper.',
  'all on one line, numbered': '1. Elara 2. Kael 3. Mira 4. Theo 5. Juniper',
  'copied chat window': 'You said:\nGive me 20 first names for characters in a story, one per line.\nChatGPT said:\nElara\nKael\nMira\nTheo\nJuniper\nCopy\nShare',
  'headings by gender': '**Female:** Elara, Mira, Juniper\n**Male:** Kael, Theo',
  'trailing spaces and CRLF': 'Elara  \r\nKael  \r\nMira  \r\nTheo  \r\nJuniper  ',
  'full names anyway': '1. Elara Voss\n2. Kael Moreno\n3. Mira Chen\n4. Theo Whitlock\n5. Juniper Hale',
  'repeated name counts once': 'Elara\nKael\nElara\nMira\nTheo\nJuniper',
  'spaces only': 'Elara Kael Mira Theo Juniper',
  'spaces only, intro on the same line': 'Here are 20 first names for characters in a story: Elara Kael Mira Theo Juniper',
  'spaces only, intro and outro lines': 'Here are 20 first names:\n\nElara Kael Mira Theo Juniper\n\nLet me know if you want more!',
  'spaces only, closing sentence on the same line': 'Elara Kael Mira Theo Juniper Let me know if you\u2019d like names for a genre.',
  'spaces only, closing question after a period': 'Elara Kael Mira Theo Juniper. Want me to suggest surnames too?',
  'spaces only, commas in the sentences around them': 'Sure, here are 20 names: Elara Kael Mira Theo Juniper If you\u2019d like, I can add surnames, ages, or jobs.',
  'double spaces': 'Elara  Kael  Mira  Theo  Juniper  ',
  'tabs': 'Elara\tKael\tMira\tTheo\tJuniper',
  'non-breaking spaces': 'Elara\u00a0Kael\u00a0Mira\u00a0Theo\u00a0Juniper',
  'numbers and spaces only': '1 Elara 2 Kael 3 Mira 4 Theo 5 Juniper',
  'unusual line-break characters': 'Elara\u2028Kael\u2028Mira\u2028Theo\u2028Juniper',
  'two lines of spaced names': 'Elara Kael Mira Theo\nJuniper',
  'thinking line': 'Thought for 4 seconds\n\nElara\nKael\nMira\nTheo\nJuniper',
};
for (const [label, text] of Object.entries(cases)) {
  test(`names: ${label}`, () => assert.deepEqual([...parseNames(text)].sort(), [...five].sort()));
}
test('names: accents, apostrophes and hyphens survive', () => {
  assert.deepEqual(parseNames('Zoë\nO’Shea\nJean-Luc\nSøren\nNgozi'), ['Zoë', 'O’Shea', 'Jean-Luc', 'Søren', 'Ngozi']);
  assert.equal(nameKey('Zoë'), nameKey('zoe'));
});
test('names: names with spaces survive when the gaps are wide', () => {
  assert.deepEqual(parseNames('Mary Ann  Theo  Mira  Kael'), ['Mary Ann', 'Theo', 'Mira', 'Kael']);
});
test('names: prose gives nothing', () => {
  assert.deepEqual(parseNames('Sure! I would love to help you. What kind of story is it, and where is it set?'), []);
  assert.deepEqual(parseNames('You could look at stories set in New York or Los Angeles, which often use these.'), []);
  assert.deepEqual(parseNames('I can help with that, but first, tell me about your story, its setting, and its tone.'), []);
  assert.deepEqual(parseNames(''), []);
});
test('numbers', () => {
  const n = {
    '73': 73, 'Sure! 42.': 42, 'Your random number from 1 to 100 is **57**.': 57,
    'Here\'s a random number between 1 and 100: 37': 37, '🎲 64': 64, '47! (Not 42, I promise.)': 47,
    'No number here': null, '1,024': null, '3.14': null, '100': 100, '0': null, 'I ran random.randint(1, 100) and got **88**': 88,
  };
  for (const [t, want] of Object.entries(n)) assert.equal(parseNumber(t), want, t);
});
