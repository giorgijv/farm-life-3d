/* What there is over a counter.
 *
 * One entry for each place that sells something: who is behind the counter and what
 * they say, and the lines of the list. A line is what it is, what it costs, and in a
 * few words what it does; and `does` is the doing of it, which is script.js's (DOES).
 * Nothing is here that only takes the money.
 *
 * What it costs goes by what else the money would do. Two pumpkins are a meal and
 * fetch 32 at the gate, a bed of carrots earns 10 over its seed, and a pair of hands
 * that is quicker by a seventh gets that much more round the beds.
 *
 * `now` is atCounterNow() in script.js. Where the clock is the one in Khoni (`real`)
 * nobody can sit an hour away, and nothing says that they do.
 */

/** So many meals, said as how long nobody is hungry after it. */
export function lasts(meals, { mealDays }) {
  const days = meals * mealDays;
  if (days >= 1) { const n = Math.round(days * 2) / 2; return n === 1 ? 'a day' : `${n} days`; }
  return `${Math.round(days * 24)} hours`;
}
const FEW = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/* Seed by the bag: another sort every day, and all of them in their turn. Six beds'
   worth for the price of five. */
const BEDS = 6;
function seedOfTheDay({ day, seeds, seed }) {
  const { key, name, emoji, seedCost } = seed(seeds[(day * 5 + 2) % seeds.length]);
  return {
    id: 'seed', emoji, name: `${name} seed, for ${FEW[BEDS].toLowerCase()} beds`, price: seedCost * (BEDS - 1),
    does: { seeds: { [key]: BEDS } }, tells: 'Six for the price of five, and sown before anything is taken out of your purse.',
  };
}

export const COUNTERS = {
  bakery: {
    who: 'Nana', says: 'The loaves came out a quarter of an hour ago. Mind your fingers.',
    paint: '#2a3f6b', stripe: '#34558f',
    has: (now) => [
      { id: 'loaf', emoji: '🍞', name: 'A loaf, still warm', price: 28, does: { feed: 1 }, tells: `Eaten here, standing up. You are not hungry for ${lasts(1, now)}.` },
      { id: 'road', emoji: '🥖', name: 'One for the road', price: 30, does: { bag: { loaf: 1 } }, tells: 'Into the bag. It is eaten by itself when you are at the end of your strength.' },
      { id: 'tea', emoji: '🫖', name: 'Tea and a scone, sitting down', price: 14, does: { feed: 0.5, sit: 0.5 }, tells: `${now.real ? 'At the table by the wall' : 'Half an hour at the table'}, and good for ${lasts(0.5, now)}.` },
    ],
  },
  cafe: {
    who: 'Lia', says: 'Sit anywhere. Or stand, if you are one of those.',
    paint: '#227a74', stripe: '#2f9c93',
    has: (now) => [
      { id: 'coffee', emoji: '☕', name: 'Coffee', price: 12, does: { quick: { by: 0.15, hours: 6 } }, tells: 'You are quicker on your feet for six hours.' },
      { id: 'cake', emoji: '🍰', name: 'Coffee, and a slice of the cake', price: 25, does: { quick: { by: 0.15, hours: 6 }, feed: 0.5 }, tells: `The same, and you are not hungry for ${lasts(0.5, now)} either.` },
      { id: 'paper', emoji: '📰', name: now.real ? 'The paper, and a glass of water' : 'An hour with the paper', price: 10, does: { tells: 'wish', sit: 1 }, tells: 'What everybody at the bazaar in Khoni will be after tomorrow is in it.' },
    ],
  },
  restaurant: {
    who: 'Tornike', says: 'The kitchen is open. For one? You have the best table in the house.',
    paint: '#6e2233', stripe: '#8f2d40',
    has: (now) => [
      { id: 'soup', emoji: '🍲', name: 'The soup of the day', price: 32, does: { feed: 1 }, tells: `With bread. You are not hungry for ${lasts(1, now)}.` },
      { id: 'dinner', emoji: '🍽️', name: 'The whole dinner', price: 75, does: { feed: 2, sit: 1.5 }, tells: `Three courses${now.real ? '' : ', and an hour and a half'}. You are not hungry for ${lasts(2, now)}.` },
      { id: 'boxed', emoji: '🥡', name: 'The whole dinner, in a box', price: 70, does: { bag: { dinner: 1 } }, tells: `Into the bag, for when it is wanted: ${lasts(2, now)} in one box.` },
    ],
  },
  pharmacy: {
    who: 'Manana', says: 'For you, or for something with four legs?',
    paint: '#1f6f4a', stripe: '#2a8c5c',
    has: () => [
      { id: 'plugs', emoji: '👂', name: 'Wax for the ears', price: 24, does: { quiet: 7 }, tells: 'A week of nights that no noise gets into. You are up fresh, and quicker until noon.' },
      { id: 'drench', emoji: '💧', name: 'A drench for the animals', price: 38, does: { hold: 1 }, tells: 'Whatever is hungry at home holds out as long as if it had only just begun to be.' },
      { id: 'dust', emoji: '🧂', name: 'Powder against rot', price: 34, does: { keep: 1 }, tells: 'Whatever is ripe in your beds keeps as long as if it had been ready only now.' },
    ],
  },
  grocer: {
    who: 'Zurab', says: 'Pick it up, smell it, put it down again. That is what it is there for.',
    paint: '#2f5d3a', stripe: '#3d7a45',
    has: (now) => [
      { id: 'apples', emoji: '🍎', name: 'Two apples for your pocket', price: 22, does: { bag: { apple: 2 } }, tells: `Into the bag. Each of them is good for ${lasts(0.4, now)}.` },
      seedOfTheDay(now),
      {
        id: 'fodder', emoji: '🧺', name: 'What did not sell, for the animals', price: Math.max(6, Math.round(now.fodder * 1.25)), does: { fodder: 1 },
        tells: now.hungry ? `He has it sent out to you: ${now.hungry === 1 ? 'the one that is hungry is' : `all ${now.hungry} that are hungry are`} fed, and your storehouse is left alone.` : 'Sent out to you, for whatever is hungry at home. Your storehouse is left alone.',
      },
    ],
  },
};
