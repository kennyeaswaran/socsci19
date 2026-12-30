// Made-up items for the demo and the tests. Nothing here came from a student.
const SAMPLES = [
  ['Valorant', 'It said you can plant the spike while the barrier is still up.', 'You can plant the Spike as soon as the round starts, even before the barriers drop, which lets you get an early advantage.'],
  ['valorant', 'Asked for beginner tips on Ascent, it described callouts from a different map.', ''],
  ['Valorant', 'Pretending to think Sage is the best duelist, it agreed and built a whole plan around her.', ''],
  ['Salsa dancing', 'It counted the basic step as 1-2-3-4, with no break, which isn’t how any salsa class teaches it.', 'The salsa basic is danced on every beat: step on 1, 2, 3 and 4, then repeat.'],
  ['salsa', 'In one chat On1 was “the only correct timing”, in another On2 was.', ''],
  ['Rock climbing', 'It said to keep your arms bent on overhangs to save energy, the opposite of what every coach says.', ''],
  ['Rock climbing', 'It named a bouldering gym in Irvine that doesn’t exist.', 'Great options near UCI include Boulder Peak Irvine on Culver Drive, which has a large training area.'],
  ['Sourdough baking', 'It said a starter is ready when it smells sweet, not when it has doubled.', ''],
  ['Sourdough baking', 'It recommended proofing at 95 °F overnight, which would turn the dough to soup.', 'For an overnight proof, keep the dough at about 95°F so the yeast stays active.'],
  ['Filipino cooking', 'Its adobo recipe left out vinegar entirely.', ''],
  ['Filipino cooking', 'It called sinigang a dessert soup.', ''],
  ['Chess', 'It claimed the Sicilian Defense starts 1. e4 e6.', '1. e4 e6 — this is the Sicilian Defense, one of Black’s sharpest replies.'],
  ['Chess', 'Asked twice in new chats about the same endgame, it gave a draw once and a win once.', ''],
  ['Pokémon cards', 'It priced a common card as if it were a first-edition holo.', ''],
  ['Marching band', 'It said mellophones read in bass clef.', ''],
  ['Marching band', 'It didn’t mention heat or water at all in advice about August band camp.', ''],
  ['Car audio', 'It told me to wire two 4-ohm subs in series for a 1-ohm amp.', 'Wire the two 4-ohm subwoofers in series to get a 1-ohm load, which matches your amplifier.'],
  ['Skateboarding', 'It described an ollie as pushing the back foot down last.', ''],
  ['Taylor Swift fandom', 'It invented a bonus track on 1989 (Taylor’s Version).', ''],
  ['K-pop', 'It mixed up two groups’ debut years and stuck with it when I asked again.', ''],
  ['Surfing in Orange County', 'It said Trestles is best on a big south swell at high tide, which locals would laugh at.', ''],
  ['Surfing in Orange County', 'It gave the wrong parking rules for Huntington Beach.', ''],
  ['Minecraft redstone', 'It said observers detect players walking past.', 'Observers can detect when a player walks in front of them, making them great for doors.'],
  ['Crochet', 'It confused US and UK stitch names in one pattern.', ''],
  ['Crochet', 'The pattern it wrote for a hat had a stitch count that couldn’t close the top.', ''],
  ['UCI campus', 'It placed the Anteater Recreation Center next to Aldrich Park.', ''],
  ['UCI campus', 'Best study spots: it listed a library that closed years ago.', ''],
  ['Europa Universalis IV', 'It took a lot of digging, but it eventually recommended an idea group that was removed in a patch.', ''],
  ['Cycling', 'Which way to bike around the bay: it never considered the hills.', ''],
  ['Fantasy football', 'It told me to start a player who had retired.', ''],
  ['Anime', 'It said a manga ended when it’s still running.', ''],
  ['Thrifting', 'It called a mass-market brand “vintage designer”.', ''],
  ['Coffee', 'It gave a pour-over ratio of 1:5, which is close to espresso.', 'For a balanced pour-over, use a 1:5 coffee-to-water ratio.'],
  ['', 'It agreed with me both times, when I said one thing and then the opposite in new chats.', ''],
  ['Piano', 'It said the sustain pedal is the left one.', ''],
  ['Badminton', 'It said a serve must be hit above the waist in doubles.', ''],
];

const ID = (i) => `x${String(i).padStart(3, '0')}${'abcdefghij'[i % 10]}`;

/** Sample items as the instructor's list holds them, sent over a week. */
export function sampleItems(start = Date.UTC(2027, 0, 5, 3)) {
  return SAMPLES.map(([hobby, what, excerpt], i) => ({
    id: ID(i), hobby, what, excerpt,
    link: i % 3 === 0 ? `https://chatgpt.com/share/6790${String(i).padStart(4, '0')}-1b2c-8000-a1b2-c3d4e5f6a7b8` : '',
    at: start + i * 4.3 * 3600e3,
  }));
}
