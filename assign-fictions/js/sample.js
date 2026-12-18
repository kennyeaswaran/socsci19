// Made-up responses in the same layout as the Google Form's export, for trying
// the page out. Every name and email here is invented.

export const TITLES = [
  'The Sorcerer\u2019s Apprentice (Der Zauberlehrling), by Johann Wolfgang von Goethe (1797)', 'Frankenstein, by Mary Shelley (1818)',
  'Maelzel\u2019s Chess Player, by Edgar Allen Poe (1836)', 'Copp\u00e9lia (1870)', 'Act I of Les Contes d\u2019Hoffmann, by Jacques Offenbach (1880)',
  'The Machine Stops, by E.M. Forster (1909)', 'Metropolis (1927)', 'A Logic Named Joe, by Murray Leinster (1946)',
  'The Great Automatic Grammatizator, by Roald Dahl (1954)', 'The Last Question, by Isaac Asimov (1956)', 'The Stepford Wives (1975)',
  'Silicon Muse, by Hilbert Schenck (1985)', 'Learning to Be Me, by Greg Egan (1990)', 'Smart House (1999)',
  'The Harry Potter series, by J.K. Rowling (1997-2007)', 'Her (2013)', 'Cat Pictures Please, by Naomi Kritzer (2015)', 'Slaughterbots (2017)',
  'The Good Place (2016-2020)', 'Zima Blue, Season 1 Episode 14 of Love, Death, and Robots (2019)', 'Detroit: Become Human (2020)', 'Copp\u00e9lia (2021)',
];
const LONG = { 1: 'read this novel', 14: 'read these novels', 18: 'watched this show', 20: 'played this game' };
const STANDARD = ['I really want this one', 'I would like this one', 'I don\u2019t care', 'Definitely not'];
// How popular each work is as a first choice (invented).
const POP = [3, 4, 3, 1, 1, 5, 4, 3, 4, 6, 5, 3, 4, 5, 6, 9, 6, 6, 5, 7, 4, 1];
const FIRST = 'Ana Ben Chloe Dev Eli Fatima Gus Hana Ian Jade Kai Lena Marco Nia Omar Pia Quinn Ravi Sofia Tomas Uma Vic Wen Xavi Yara Zed'.split(' ');

const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function answer(i, level) {
  if (LONG[i] === undefined) return STANDARD[level];
  const verb = LONG[i].split(' ')[0];
  if (level === 0) return `I have already ${LONG[i]}, and really want to re-${verb === 'played' ? 'visit it' : `${verb === 'watched' ? 'watch' : 'read'} some segments`} and think about it in light of AI`.replace('re-visit', 'revisit');
  return level === 1 ? 'I would like this one' : 'Definitely not';
}

export function sampleRows(n = 110, seed = 1, start = 0) {
  const r = rnd(seed); const rows = [['Timestamp', 'Email', 'First Name', 'Last Name', ...TITLES]];
  for (let k = start; k < start + n; k++) {
    const levels = TITLES.map((_, i) => {
      const x = r() * 10;
      if (LONG[i] !== undefined) return x < POP[i] * 0.35 ? 0 : x < POP[i] * 0.6 ? 1 : 3;
      return x < POP[i] * 0.3 ? 0 : x < POP[i] * 0.9 ? 1 : x < 8.6 ? 2 : 3;
    });
    rows.push([`1/${5 + (k % 3)}/2027 10:${String(k % 60).padStart(2, '0')}:00`, `student${String(k + 1).padStart(3, '0')}@example.edu`,
      FIRST[k % FIRST.length], `Sample${k + 1}`, ...levels.map((l, i) => answer(i, l))]);
  }
  return rows;
}
