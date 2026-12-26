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
const big = (s) => s[0].toUpperCase() + s.slice(1);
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

  /* ---- Khoni, along the main road ---- */

  'k-bread': {
    who: 'Murtaz', says: 'Stand back a little when I lean in. It’s hotter than it looks, and it looks hot.',
    paint: '#a8622a', stripe: '#c47c3e',
    has: (now) => [
      { id: 'shoti', emoji: '🥖', name: 'A shoti, off the wall of the oven', price: 24, does: { feed: 0.9 }, tells: `Nobody has ever got home with a whole one. You are not hungry for ${lasts(0.9, now)}.` },
      { id: 'two', emoji: '🥖', name: 'Two of them, to take along', price: 45, does: { bag: { shoti: 2 } }, tells: 'Into the bag, for when you are at the end of your strength.' },
      { id: 'lobiani', emoji: '🫘', name: 'A round one, with beans in it', price: 37, does: { feed: 1.5 }, tells: `Lobiani. It is good for ${lasts(1.5, now)}, and for the hands on a cold morning.` },
    ],
  },
  'k-khachapuri': {
    who: 'Tsiuri', says: 'Ten minutes. If I say five it’s ten as well, so I say ten.',
    paint: '#c98a1e', stripe: '#dba443',
    has: (now) => [
      { id: 'round', emoji: '🫓', name: 'Khachapuri, a round one', price: 36, does: { feed: 1.5 }, tells: `Cheese all the way through. You are not hungry for ${lasts(1.5, now)}.` },
      { id: 'egg', emoji: '🍳', name: 'A boat, with an egg on it', price: 49, does: { feed: 2, sit: 0.5 }, tells: `One tears off the end and stirs with it. Nothing from the farm lasts as long: ${lasts(2, now)}.` },
      { id: 'paper', emoji: '🫓', name: 'A round one, in paper', price: 38, does: { bag: { khachapuri: 1 } }, tells: `Into the bag. ${big(lasts(1.5, now))} of it, whenever they are wanted.` },
    ],
  },
  'k-cafe': {
    who: 'Nutsa', says: 'The one in the corner has been losing at nardi since the spring. Don’t give him advice.',
    paint: '#2f5c52', stripe: '#3f7568',
    has: (now) => [
      { id: 'coffee', emoji: '☕', name: 'Coffee, out of the hot sand', price: 11, does: { quick: { by: 0.15, hours: 6 } }, tells: 'You are quicker on your feet for six hours.' },
      { id: 'strong', emoji: '☕', name: 'The one that she makes for herself', price: 26, does: { quick: { by: 0.2, hours: 12 } }, tells: 'The spoon stands up in it. Quicker still, and for twelve hours.' },
      { id: 'green', emoji: '🍋', name: 'A green lemonade, and a slice of cake', price: 17, does: { feed: 0.6 }, tells: `It is made of tarragon, and nobody has ever said why. Good for ${lasts(0.6, now)}.` },
    ],
  },
  'k-sweets': {
    who: 'Marekhi', says: 'That one is for Saturday. All the others are for anybody.',
    paint: '#c47f88', stripe: '#d99aa2',
    has: (now) => [
      { id: 'slice', emoji: '🍰', name: 'A slice, at the little table', price: 15, does: { feed: 0.5 }, tells: `Napoleon, in more layers than one can count. Good for ${lasts(0.5, now)}.` },
      { id: 'box', emoji: '🎁', name: 'A small box, tied up', price: 26, does: { bag: { cakes: 1 } }, tells: 'A present. Take it to one of the neighbours: whoever gets it has nothing to complain of for days.' },
      { id: 'large', emoji: '🎁', name: 'Three small boxes', price: 66, does: { bag: { cakes: 3 } }, tells: 'For half the street, and cheaper than one after another.' },
    ],
  },
  'k-meat': {
    who: 'Avto', says: 'If it’s for the dog, say so. He’ll get the better piece.',
    paint: '#8f2f2f', stripe: '#a94444',
    has: (now) => [
      { id: 'skewer', emoji: '🍢', name: 'A skewer off the coals', price: 47, does: { feed: 2 }, tells: `With onion, and standing up. You are not hungry for ${lasts(2, now)}.` },
      { id: 'sausage', emoji: '🌭', name: 'Two sausages, for the bag', price: 40, does: { bag: { sausage: 2 } }, tells: `Kupati. Each of them is good for ${lasts(0.8, now)}, on the road or in the field.` },
      { id: 'bones', emoji: '🦴', name: 'Bones, for the dogs', price: Math.max(18, 18 * now.dogs), does: { bones: 8 }, tells: `Eight hours more on duty for ${now.dogs > 1 ? `all ${now.dogs} of them` : 'each of them'}, and nothing slaughtered for it.` },
    ],
  },
  'k-wine': {
    who: 'Badri', says: 'You may put your ear to that one. It’s still talking.',
    paint: '#4a1f2c', stripe: '#6a3040',
    has: (now) => [
      { id: 'jug', emoji: '🏺', name: 'A jug of the red', price: 32, does: { bag: { wine: 1 } }, tells: 'A present. There is somebody in St. Nino Street who would know what to say to it.' },
      // There were six of them, and he was at the christening where five were drunk. So he says.
      now.sixth
        ? { id: 'old', emoji: '🍾', name: 'A seventh, as it turns out', price: 110, does: { bag: { oldwine: 1 } }, tells: 'It was behind the sixth. Shalva will be beside himself, and the bazaar will hear of it for three days.' }
        : { id: 'old', emoji: '🍾', name: 'The bottle that Shalva talks about', price: 110, does: { bag: { oldwine: 1 } }, tells: 'The last of six. Take it to him, and the whole bazaar will hear of it for three days.' },
      { id: 'must', emoji: '🍇', name: 'A glass of it before it is wine', price: 12, does: { feed: 0.4 }, tells: `Pressed this morning. Whoever drives may have it, and it is good for ${lasts(0.4, now)}.` },
    ],
  },
  'k-shop': {
    who: 'Nunu', says: 'If you can’t see it, ask. If I can’t find it, you didn’t need it.',
    paint: '#b23a32', stripe: '#c9564d',
    has: (now) => [
      { ...seedOfTheDay({ ...now, day: now.day + 3 }) },
      {
        id: 'bran', emoji: '🌾', name: 'Bran and beet, for the animals', price: Math.max(6, Math.round(now.fodder * 1.2)), does: { fodder: 1 },
        tells: now.hungry ? `Her nephew takes it round: ${now.hungry === 1 ? 'the one that is hungry is' : `all ${now.hungry} that are hungry are`} fed, and your storehouse is left alone.` : 'Her nephew takes it round, to whatever is hungry at home. Your storehouse is left alone.',
      },
      { id: 'torch', emoji: '🔦', name: 'A torch', price: 55, does: { torch: 1 }, tells: 'It lights the road in front of you after dark, and goes on doing so. The battery is in it.' },
      { id: 'churchkhela', emoji: '🍡', name: 'Churchkhela, off the string', price: 16, does: { bag: { churchkhela: 1 } }, tells: `Walnuts in grape juice, as thick as a candle. Into the bag, and good for ${lasts(0.5, now)}.` },
    ],
  },
};
