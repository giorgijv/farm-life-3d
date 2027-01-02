/* What there is over a counter.
 *
 * One entry for each place that sells something: who is behind the counter and what
 * they say, and the lines of the list. A line is what it is, what it costs, and in a
 * few words what it does; and `does` is the doing of it, which is script.js's (DOES)
 * and deeds.js's. Where one is given something instead, `gives` says how much.
 * Nothing is here that only takes the money.
 *
 * What it costs goes by what else the money would do. Two pumpkins are a meal and
 * fetch 32 at the gate, a bed of carrots earns 10 over its seed, and a pair of hands
 * that is quicker by a seventh gets that much more round the beds.
 *
 * `now` is atCounterNow() in script.js. Where the clock is the one in Khoni (`real`)
 * nobody can sit an hour away, and nothing says that they do.
 *
 * And LOOKS, at the end: what there is to be read about the things that one stands before
 * in the town's own rooms (khonitown.js), and pays nothing for. What is said there of the
 * country is so, or it says that it is only told.
 */
import { onCard } from './yarns.js';

/** So many meals, said as how long nobody is hungry after it. */
export function lasts(meals, { mealDays }) {
  const days = meals * mealDays;
  if (days >= 1) { const n = Math.round(days * 2) / 2; return n === 1 ? 'a day' : `${n} days`; }
  return `${Math.round(days * 24)} hours`;
}
const big = (s) => s[0].toUpperCase() + s.slice(1);
/** From the twentieth of December to the nineteenth of January (script.js, `holidayOn`). */
const atNewYear = (now) => (now.holiday ?? null) !== null;
const FEW = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/* Seed by the bag: another sort every day, and all of them in their turn. Six beds'
   worth for the price of five. */
const BEDS = 6;
function seedOfTheDay({ day, seeds, seed }, beds = BEDS, tells = 'Six for the price of five, and sown before anything is taken out of your purse.') {
  const { key, name, emoji, seedCost } = seed(seeds[(day * 5 + 2) % seeds.length]);
  return { id: 'seed', emoji, name: `${name} seed, for ${FEW[beds].toLowerCase()} beds`, price: Math.round(seedCost * beds * 5 / 6), does: { seeds: { [key]: beds } }, tells };
}

/* The bus to Kutaisi, as it is on the board at the station (station.js): the first of the
   day, and the last that one is back from before it is night; and how long all of it takes. */
export const BUS = { from: 7, every: 40, last: 14 + 1 / 3, takes: 6 };
const nextBus = (hour) => BUS.from + Math.max(0, Math.ceil(((hour - BUS.from) * 60) / BUS.every - 1e-6)) * (BUS.every / 60);
const at = (hour) => { const m = Math.round(hour * 60); return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`; };
const things = (n) => (n === 1 ? 'The one thing' : `The ${n} things`);

/* What has been left on the buses and nobody has come back for: another of them every day. */
const LOST = [
  { emoji: '👒', name: 'A straw hat, with cherries on it', price: 16, does: { looks: 2 }, tells: 'Whoever has left it has a small head and good taste. A twentieth more at the bazaar, today and tomorrow.' },
  { emoji: '🫖', name: 'A flask, full to the top', price: 12, does: { quick: { by: 0.15, hours: 8 } }, tells: 'He fills it again every morning, so that it does not feel left behind. You are quicker for eight hours.' },
  (now) => { const { price, ...bag } = seedOfTheDay({ ...now, day: now.day + 3 }, 5, 'Out of the pocket of a coat. The coat has been fetched.'); return { ...bag, price: Math.round(price * 0.7) }; },
  { emoji: '📕', name: 'A novel, without its last page', price: 12, does: { book: 1 }, tells: 'You think of an end yourself, and it is the better one. Read in bed tonight, and you are up as if you had slept for two.' },
  { emoji: '🧶', name: 'Ear warmers, and somebody’s initials', price: 12, does: { quiet: 3 }, tells: 'Three nights without anybody’s hammer. They are not your initials, but it is dark.' },
  { emoji: '🍯', name: 'A jar of honey, with a ribbon round it', price: 24, does: { bag: { honey: 1 } }, tells: 'It was going to be a present, and it can still be one.' },
  { emoji: '🧀', name: 'Two sulguni, in a hat box', price: 34, does: { bag: { sulguni: 2 } }, tells: 'From this morning’s bus. He would like it to be today that they go.' },
  { emoji: '🥾', name: 'A pair of boots, hardly worn', price: 60, does: { boots: 1 }, tells: 'And both of them, which is rare here. For three weeks you are a little quicker, wherever it is.' },
];

/* What the theatre has: three plays, and another of them every evening. They were written
   for this town, and nobody has put them on anywhere else. */
export const PLAYS = [
  {
    id: 'bridges', name: 'Two Bridges', ka: 'ორი ხიდი', of: 'Two brothers, one river, and a bridge each, because neither of them will walk over the other one’s.',
    irma: 'You will laugh, and then you will go home and ring your brother up.',
    // Who says it, and what: 0 is Ia, who stands on the left, and 1 is Dato.
    lines: [
      [0, 'Your brother says that his bridge is the shorter one.'], [1, 'It is. He has built it where the river is narrow. Anybody can do that.'],
      [0, 'He says that yours has a hole in it.'], [1, 'That is for fishing.'],
      [0, 'Forty years, and you have not once been over to see us!'], [1, 'How would I? There is no bridge.'],
      [0, 'There are two.'], [1, 'That is what I mean.'],
      [0, 'Last night the water took both of them.'], [1, '… Both? Then he will be wanting wood.'],
      [0, 'He is standing on the other side, and asks whether you have any.'], [1, 'Tell him … No. Give me my hat. I will shout it across myself.'],
    ],
  },
  {
    id: 'goat', name: 'The Goat Is at the Door', ka: 'თხა კართან', of: 'A family sits down to supper. Somebody knocks. It is the goat, and it is right.',
    irma: 'It is a true story. The goat has been to see it twice.',
    lines: [
      [1, 'Somebody is knocking.'], [0, 'It is the goat.'],
      [1, 'What does it want, at this hour?'], [0, 'It says that it was here before the house was.'],
      [1, 'That was its grandmother.'], [0, 'It says that this is what it has come about.'],
      [1, 'Tell it that we are eating.'], [0, 'It can see that. It asks what.'],
      [1, '… Cabbage.'], [0, 'It asks whose.'],
      [1, 'Well?'], [0, 'I have already put down another plate.'],
    ],
  },
  {
    id: 'bus', name: 'The Last Bus', ka: 'ბოლო ავტობუსი', of: 'Two people wait at a stop at night for the bus to Kutaisi, and each of them hopes that it is late.',
    irma: 'There is no bus in it. People write to us about that.',
    lines: [
      [0, 'Is this where it stops?'], [1, 'This is where it is late.'],
      [0, 'Have you been waiting long?'], [1, 'Since the one before. I let that one go. I had not finished thinking.'],
      [0, 'And where are you going?'], [1, 'To Kutaisi. And you?'],
      [0, 'Home. It is up there, behind the church.'], [1, 'Then why are you standing at the stop?'],
      [0, 'There! Two lights.'], [1, 'It is empty. There would be room for everybody.'],
      [0, 'Then one of us has to say something now.'], [1, '… The next one goes at seven.'],
    ],
  },
];
export const playOf = (day) => PLAYS[(((day + 1) % PLAYS.length) + PLAYS.length) % PLAYS.length];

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
    who: 'Vazha', says: 'Pick it up, smell it, put it down again. That is what it is there for.',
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
        ? { id: 'old', emoji: '🍾', name: 'A seventh, as it turns out', price: 110, does: { bag: { oldwine: 1 } }, tells: 'It was behind the sixth. Zurab will be beside himself, and the bazaar will hear of it for three days.' }
        : { id: 'old', emoji: '🍾', name: 'The bottle that Zurab talks about', price: 110, does: { bag: { oldwine: 1 } }, tells: 'The last of six. Take it to him, and the whole bazaar will hear of it for three days.' },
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
      ...(atNewYear(now) ? [{ id: 'bulbs', emoji: '💡', name: 'A string of lights, for the balcony', price: 32, does: { bulbs: 1 }, tells: 'A hundred of them, out of a box that says fifty. They come down after New Year, and go up again at the next one.' }] : []),
    ],
  },

  /* ---- And to have something done (deeds.js) ---- */

  'k-pharmacy': {
    who: 'Ketevan', says: 'Sit down first. Then tell me where it hurts, and how long, and what your mother put on it.',
    paint: '#2f7d5b', stripe: '#449a73',
    has: (now) => [
      { id: 'drops', emoji: '💧', name: 'Valerian, twenty drops', price: 7, does: { quiet: 1 }, tells: 'On a lump of sugar. Tonight nothing wakes you, whoever is hammering at whatever.' },
      { id: 'syrup', emoji: '🌹', name: 'Rose-hip syrup, a bottle', price: 42, does: { quick: { by: 0.1, hours: 72 } }, tells: 'Not as quick as coffee makes you. But for three whole days.' },
      { id: 'salt', emoji: '🧂', name: 'Salt to lick, for the animals', price: 18 + Math.round((now.lick ?? 0) * 0.8), does: { lick: 1 }, tells: 'Whatever has eaten, at home, is a quarter of its time nearer to giving something for it. Once a day.' },
    ],
  },
  'k-salon': {
    who: 'Makvala', says: 'Who did this to you? … No, don’t say. I know their work.',
    paint: '#a34d77', stripe: '#bd6a92',
    has: ({ farmer = 'female', hair = { cut: 0, colour: 0, beard: 0 } }) => {
      const [cut, colour] = [(hair.cut + 1) % 3, (hair.colour + 1) % 5];
      const cuts = { female: [['tied up behind again', 'As you always had it, and it stays out of the milk.'], ['to the chin', 'Off with it, to just over the collar.'], ['left loose', 'Combed out, and all the way down your back.']], male: [['as it was', 'The way that you always had it.'], ['short all over', 'Nothing left that anybody could get hold of.'], ['short, and brushed up', 'With something in it, so that it stays there.']] }[farmer];
      const tins = ['your own again', 'black', 'copper', 'fair', 'silver'];
      return [
        { id: 'cut', emoji: '✂️', name: `Cut: ${cuts[cut][0]}`, price: 24, does: { cut }, tells: `${cuts[cut][1]} After this one there is another.` },
        { id: 'colour', emoji: '🎨', name: `Colour: ${tins[colour]}`, price: 35, does: { colour }, tells: colour ? 'Out of the tin, and forty minutes under the hood. After this one there is another.' : 'It has been there under it all the time.' },
        ...(farmer === 'male' ? [hair.beard ? { id: 'beard', emoji: '🪒', name: 'A shave', price: 9, does: { beard: 0 }, tells: 'With a hot towel first, and nobody talks.' } : { id: 'beard', emoji: '🧔', name: 'A beard', price: 9, does: { beard: 1 }, tells: 'She has something that one rubs in. By the time you are at the door it is there.' }] : []),
        { id: 'set', emoji: '🫧', name: 'Washed and set', price: 22, does: { looks: 2 }, tells: 'Nobody haggles with somebody who looks like that. A twentieth more at the bazaar, today and tomorrow.' },
      ];
    },
  },
  'k-shoes': {
    who: 'Vakhtang', says: 'I can tell where you live by the left one. Clay, and you turn in at a gate.',
    paint: '#7a4a2a', stripe: '#95613c',
    has: () => [
      { id: 'boots', emoji: '🥾', name: 'Good boots, up to the calf', price: 95, does: { boots: 1 }, tells: 'You are quicker on your feet for three weeks, whatever else you have had. And they are to be seen.' },
      { id: 'mend', emoji: '🔨', name: 'New soles on the ones you have', price: 38, does: { mend: 1 }, tells: 'Two weeks more of them, and you can wait for it.' },
      { id: 'shine', emoji: '✨', name: 'A shine, while you stand there', price: 9, does: { looks: 1 }, tells: 'They look at your shoes first, at the bazaar. A twentieth more there, for today.' },
    ],
  },
  'k-flowers': {
    who: 'Darejan', says: 'Odd numbers, always. Even ones are for the cemetery, and it’s too nice a day for that.',
    paint: '#5c7f3a', stripe: '#78a04d',
    has: () => [
      { id: 'bunch', emoji: '💐', name: 'A bunch, in paper', price: 16, does: { bag: { flowers: 1 } }, tells: 'A present. There is none of the four houses round yours where they would not know what to do with it.' },
      { id: 'pot', emoji: '🌹', name: 'A rose in a pot', price: 48, does: { rose: 1 }, tells: 'Her son plants it by your path. In a week it is in flower, and from then on you cut a bunch of it every week.' },
      { id: 'mould', emoji: '🪣', name: 'Leaf mould, for four beds', price: 26, does: { compost: 4 }, tells: 'Goes in under the next four that you sow, and they are ready a quarter sooner.' },
    ],
  },
  'k-books': {
    who: 'Omar', says: 'You may read standing up. I only mind if you laugh and don’t say at what.',
    paint: '#3f4a6e', stripe: '#56638c',
    has: () => [
      { id: 'almanac', emoji: '📖', name: 'The almanac', price: 30, does: { almanac: 14 }, tells: 'For two weeks, every morning: what the sky will do that day, and how far off the next storm is.' },
      { id: 'novel', emoji: '📘', name: 'A novel, for this evening', price: 20, does: { book: 1 }, tells: 'Read in bed tonight. You are up as if you had slept for two, and quicker until the evening.' },
      { id: 'goat', emoji: '📕', name: 'A picture book, about a goat', price: 18, does: { bag: { book: 1 } }, tells: 'A present. There are two children over the road from you who have read everything there is.' },
    ],
  },
  'k-post': {
    who: 'Lamzira', says: 'Write the street large. He delivers by the shape of it.',
    paint: '#2d5f94', stripe: '#4279b2',
    has: ({ wrote = 0 }) => [
      { id: 'parcel', emoji: '📦', name: 'A small parcel, to the sea', price: 28, does: { parcel: 'small' }, tells: wrote ? 'To your grandmother: quince, and a pair of socks. She writes back in three days, and never with nothing in it.' : 'To your grandmother. A jar of something from the yard, and a pair of socks. In three days there is an answer.' },
      { id: 'chest', emoji: '🧳', name: 'And a big one', price: 78, does: { parcel: 'big' }, tells: 'With cheese in it, and flour, and whatever else they do not have there. What comes back is bigger as well.' },
      { id: 'notice', emoji: '📰', name: 'A line in the paper', price: 36, does: { notice: 1 }, tells: '“From St. Nino Street 7, picked this morning.” The whole of tomorrow, the bazaar pays you a tenth more.' },
    ],
  },
  'k-bank': {
    who: 'Jemal', says: 'It’s all still there. People come in to ask. I take them to the door of it, and we look at it.',
    paint: '#3a4f48', stripe: '#50685f',
    has: ({ coins, bank = { in: 0, owes: 0, days: 0 } }) => [
      { id: 'put', emoji: '🏦', name: 'Put a hundred by', price: 100, does: { put: 100 }, tells: `${bank.in ? `There are ${bank.in}💰 of yours there. ` : ''}It grows by one in a hundred every night, up to twenty.` },
      { id: 'more', emoji: '🏦', name: 'Put five hundred by', price: 500, does: { put: 500 }, tells: 'The same, only more of it. They write it in a book, and you get the book.' },
      { id: 'fetch', emoji: '👛', name: 'Fetch a hundred', price: 0, gives: Math.min(100, bank.in), does: { fetch: 100 }, tells: 'Out of what you have there, and into your purse.' },
      { id: 'all', emoji: '👛', name: 'Fetch all of it', price: 0, gives: bank.in, does: { fetch: 1e6 }, tells: 'He asks whether something has happened.' },
      bank.owes
        ? { id: 'loan', emoji: '🧾', name: 'Pay it back', price: bank.owes, does: { repay: 1 }, tells: `${bank.days ? `There ${bank.days > 1 ? `are ${bank.days} days` : 'is one day'} left. After that` : 'Tomorrow'} they come for it themselves.` }
        : { id: 'loan', emoji: '🧾', name: 'Borrow three hundred', price: 0, gives: 300, does: { borrow: 1 }, tells: `Now. In a week it is 340💰 that you give back${coins < 50 ? ', and by then something will have come up' : ''}.` },
    ],
  },

  /* ---- Out in the open: the four tables in the covered hall, and the kiosks at the bus station ---- */

  'm-cheese': {
    who: 'Neli', says: 'Try a piece. If it squeaks, it is from this morning. If it doesn’t, it isn’t mine.',
    paint: '#8f6414', stripe: '#b98a34',
    has: (now) => [
      { id: 'sulguni', emoji: '🧀', name: 'A sulguni, in a cloth', price: 25, does: { bag: { sulguni: 1 } }, tells: `Into the bag. It is good for ${lasts(0.9, now)}, and can be heard.` },
      { id: 'smoked', emoji: '🧀', name: 'Two, out of the smoke', price: 46, does: { bag: { sulguni: 2 } }, tells: 'They have hung over her stove for a week. Nothing will ever happen to them again.' },
      { id: 'swap', emoji: '🥛', name: 'Cheese, for your own milk', price: 0, costs: '4🥛', does: { swap: 4 }, tells: 'Four of milk, and you get two sulguni for it. The whey she keeps, and she will not say what for.' },
    ],
  },
  'm-honey': {
    who: 'Bondo', says: 'This one is acacia. That one is chestnut, and is for people who have finished with sweet things.',
    paint: '#94500f', stripe: '#bd7527',
    has: (now) => [
      { id: 'jar', emoji: '🍯', name: 'A jar of honey', price: 34, does: { bag: { honey: 1 } }, tells: 'A present. Nobody in your street says no to honey, and one of them will say that she would have.' },
      { id: 'spoon', emoji: '🍞', name: 'Honey, on a piece of bread', price: 15, does: { feed: 0.6 }, tells: `Until it runs off at the edges. Good for ${lasts(0.6, now)}.` },
      ...(now.hive && now.honey ? [{ id: 'yours', emoji: '🍯', name: 'One of your own jars, for his table', price: 0, gives: 24, does: { unbag: { honey: 1 } }, tells: 'He puts it at the front, and tells everybody whose bees they were to begin with.' }] : []),
      { id: 'hive', emoji: '🐝', name: 'A hive, and who lives in it', price: 140, does: { hive: 1 }, tells: 'For the bottom of your yard, under the plum tree. There is a jar in it every four days, but for the winter: then they sleep.' },
    ],
  },
  'm-spice': {
    who: 'Nargiza', says: 'Smell. No, closer. And now tell me that you were going to cook without it.',
    paint: '#7d2f16', stripe: '#a64c2a',
    has: () => [
      { id: 'mix', emoji: '🌶️', name: 'Her own mixture, for a week', price: 28, does: { spice: 7 }, tells: 'What you cook at home is good for a quarter longer. There are nine things in it, and she will tell you eight.' },
      { id: 'adjika', emoji: '🫙', name: 'Adjika, on a piece of bread', price: 13, does: { quick: { by: 0.12, hours: 8 } }, tells: 'You are quicker for eight hours, and know why for all of them.' },
      { id: 'herbs', emoji: '🌿', name: 'Herb seed, for six beds', price: 45, does: { seeds: { greens: 6 } }, tells: 'Dill, coriander, and the purple basil. They are sown as greens, and it is the cheapest way there is to sow them.' },
    ],
  },
  'm-nuts': {
    who: 'Eldar', says: 'From our own trees. My grandfather planted them for me, and never watered them once without saying so.',
    paint: '#543a21', stripe: '#77563a',
    has: (now) => [
      { id: 'three', emoji: '🍡', name: 'Three churchkhela', price: 42, does: { bag: { churchkhela: 3 } }, tells: `Off the string over his head, and into the bag. Each of them is good for ${lasts(0.5, now)}.` },
      { id: 'nuts', emoji: '🌰', name: 'Walnuts, a bag of them, cracked', price: 15, does: { bag: { walnuts: 1 } }, tells: `He has done it with his hand, and wants you to have seen it. Good for ${lasts(0.6, now)}.` },
      { id: 'tklapi', emoji: '🍂', name: 'A sheet of tklapi', price: 8, does: { feed: 0.3 }, tells: `Sour plums, boiled, and spread on a board until the sun has done with them. Good for ${lasts(0.3, now)}.` },
      ...(atNewYear(now) ? [{ id: 'chichilaki', emoji: '🎄', name: 'A chichilaki, shaved this week', price: 26, does: { chichilaki: 1 }, tells: 'A rod of hazel, and every curl on it is still on it. It stands in the room until the nineteenth, and then you burn it, and last year goes up with it.' }] : []),
    ],
  },
  's-drinks': {
    who: 'Rezo', says: 'The green one is tarragon. It is supposed to be that green.',
    paint: '#27507f', stripe: '#3f6fa8',
    has: (now) => [
      { id: 'green', emoji: '🥤', name: 'Tarragon lemonade, ice cold', price: 7, does: { quick: { by: 0.1, hours: 4 } }, tells: 'It goes to the head from behind. You are quicker for four hours.' },
      ['autumn', 'winter'].includes(now.season)
        ? { id: 'warm', emoji: '🫖', name: 'Pear compote, out of the urn', price: 8, does: { feed: 0.3 }, tells: `Hot, with a whole pear in it, and what one does with that is one’s own affair. Good for ${lasts(0.3, now)}.` }
        : { id: 'ice', emoji: '🍦', name: 'An ice cream', price: 8, does: { feed: 0.3 }, tells: `There is vanilla, and there is the other vanilla. Good for ${lasts(0.3, now)}.` },
      { id: 'seeds', emoji: '🌻', name: 'A cone of sunflower seeds', price: 5, does: { feed: 0.2 }, tells: `Something to do while one waits. Good for ${lasts(0.2, now)}, and for as long as the bus takes.` },
    ],
  },
  's-khachapuri': {
    who: 'Shorena', says: 'Careful, it is hot. No, really. Everybody thinks that I only say it.',
    paint: '#1f6e68', stripe: '#3a938b',
    has: (now) => [
      { id: 'pasty', emoji: '🥟', name: 'One with beans, out of the oven', price: 18, does: { feed: 0.7 }, tells: `Lobiani, held in paper, and blown on. You are not hungry for ${lasts(0.7, now)}.` },
      { id: 'two', emoji: '🥡', name: 'Two of them, for the road', price: 34, does: { bag: { pasty: 2 } }, tells: 'Into the bag. It gets warm in there, and everybody on the bus knows.' },
      { id: 'tea', emoji: '☕', name: 'Tea, in a paper cup', price: 5, does: { quick: { by: 0.08, hours: 3 } }, tells: 'With more sugar than you had said. You are a little quicker for three hours.' },
    ],
  },
  's-papers': {
    who: 'Zaur', says: 'Nothing has happened again. It is on four pages.',
    paint: '#8f4d1c', stripe: '#b56c33',
    has: (now) => [
      { id: 'paper', emoji: '📰', name: 'The paper', price: 8, does: { tells: 'wish' }, tells: 'What everybody at the bazaar will be after tomorrow is at the back, under the stars.' },
      { id: 'card', emoji: '💌', name: 'A card, for your grandmother', price: 5, does: { parcel: 'card' }, tells: 'With the fountain on it, and a stamp. She writes back in three days, and has something put in with it.' },
      seedOfTheDay({ ...now, day: now.day + 6 }, 2, 'In a paper bag, with a picture on it of how it is meant to come out.'),
      ...(atNewYear(now) ? [{ id: 'rockets', emoji: '🎆', name: 'Three rockets, in a box', price: 30, does: { bag: { rocket: 3 } }, tells: 'For after dark, and out of doors. Stand it up, light it at arm’s length, and then you go. He says it twice, and the second time he means it.' }] : []),
    ],
  },
  'p-seeds': {
    who: 'Sonia', says: 'A glass is a glass: levelled off, not heaped. Sit down with them. Nobody has ever eaten these standing up.',
    paint: '#6a4a22', stripe: '#8c6a34',
    has: (now) => [
      { id: 'glass', emoji: '🌻', name: 'Sunflower seeds, a glass of them, in a paper cone', price: 3, does: { feed: 0.12 }, tells: `Black and still warm. Once begun there is no way of leaving off. Good for ${lasts(0.12, now)}.` },
      { id: 'pumpkin', emoji: '🎃', name: 'Pumpkin seeds, salted', price: 4, does: { feed: 0.18 }, tells: `She has roasted them herself. Good for ${lasts(0.18, now)}, and thirsty work.` },
      { id: 'birds', emoji: '🕊️', name: 'And a glass for the pigeons', price: 2, does: { birds: 1 }, tells: 'Yesterday’s, and unsalted. Throw it down, stand still, and they come from all over the park.' },
      ...(now.season === 'summer' ? [{ id: 'water', emoji: '💧', name: 'Water, out of the tub with the ice', price: 3, does: { quick: { by: 0.08, hours: 3 } }, tells: 'So cold that it hurts behind the eyes. You are a little quicker for three hours.' }] : []),
    ],
  },
  's-flowers': {
    who: 'Mzia', says: 'Cut at five this morning. They look the better for it, of the two of us.',
    paint: '#8a2f52', stripe: '#b0567a',
    has: () => [
      { id: 'bunch', emoji: '💐', name: 'A bunch, as it comes', price: 14, does: { bag: { flowers: 1 } }, tells: 'A present. It costs less than on the main road, because nobody here ties a bow round it.' },
      { id: 'one', emoji: '🌼', name: 'One, for your buttonhole', price: 8, does: { looks: 1 }, tells: 'A twentieth more at the bazaar, for the rest of today. Everybody likes to see that there is an occasion.' },
      { id: 'old', emoji: '🥀', name: 'Yesterday’s, for the compost', price: 5, does: { compost: 1 }, tells: 'They go in under the next bed that you sow, and it is ready a quarter sooner.' },
    ],
  },

  /* ---- The town's own: khonitown.js ---- */

  // Nothing in here is for sale but these, and what they cost is whatever one puts in the box.
  'k-church': {
    who: 'Elene', says: 'Take as long as you like. It is quiet at this time of the day, and there is somewhere to sit.',
    paint: '#5a2028', stripe: '#7c3a40', thanks: 'It burns until the evening.',
    has: ({ coins }) => {
      const price = Math.min(2, coins); const box = price ? 'What you pay is what you put in the box.' : 'Nobody looks what is put in the box, or whether.';
      return [
        { id: 'up', emoji: '🕯️', name: 'A candle, for somebody', price, does: { candle: 'up' }, tells: `It goes on the round stand before the screen. ${box}` },
        { id: 'down', emoji: '🕯️', name: 'A candle, for somebody who has died', price, does: { candle: 'down' }, tells: 'It goes on the low table, on the left, under the cross. Nobody asks for whom.' },
      ];
    },
  },
  'k-museum': {
    who: 'Eteri', says: 'Number 7, St. Nino Street? Then you are in it already. On the table, with the red pin.',
    paint: '#4f6b4a', stripe: '#6c8a64', thanks: 'There you are. Begin with the town. Everybody does.',
    has: () => [
      { id: 'ticket', emoji: '🎟️', name: 'A ticket', price: 12, does: { ticket: 1 }, tells: 'For all six things there are, and for as often as you like. She writes your name on it.' },
      { id: 'write', emoji: '📗', name: 'The book about the town', price: 21, does: { book: 1 }, tells: 'By the man who comes about the jar. Read in bed tonight, and you are up as if you had slept for two.' },
    ],
  },
  'k-theatre': {
    who: 'Irma', says: ({ day }) => playOf(day).irma,
    paint: '#7a1f2e', stripe: '#9c3a47',
    has: (now) => {
      const { name } = playOf(now.day);
      return [
        { id: 'seat', emoji: '🎭', name: `A seat for “${name}”`, price: 35, does: { seat: 1 }, tells: now.real ? 'They are just about to go through it from beginning to end. Nobody leaves before then, and the morning after is a good one.' : `${now.hour < 19 ? 'The curtain goes up at seven, and until then it is not long.' : 'It has only just begun.'} Afterwards it is late, and the morning is a good one.` },
        { id: 'plate', emoji: '🥪', name: 'Something small, from the buffet', price: 15, does: { feed: 0.6 }, tells: `A sandwich, a meringue, and lemonade out of a glass with a stem. Good for ${lasts(0.6, now)}.` },
      ];
    },
  },
  'k-townhall': {
    who: 'Guranda', says: 'Forty-seven. That is you. You have been it for some time.',
    paint: '#2f4f5a', stripe: '#4a6e7a',
    has: ({ called = '' }) => [
      { id: 'stall', emoji: '🏪', name: 'A stall of your own', price: 650, does: { stall: 1 }, tells: 'At the bazaar, with a board over it that says whose it is. From then on you are paid a tenth more there. For good.' },
      { id: 'name', emoji: '🪧', name: 'What the farm is called', price: 40, does: { name: '' }, write: called, suggest: CALLED, tells: 'She writes it in the large book, and you get a board over your gate.' },
    ],
  },

  /* ---- And in Farm City, at either end of what there is of it: offices.js ---- */

  hall: {
    who: 'Venera', says: ({ hour }) => (hour < 12 ? 'Number one, please. That is you. There is nobody else.' : 'If it is about the geese, it is already being dealt with.'),
    paint: '#24384c', stripe: '#46627c', thanks: 'Stamped. Twice, to be on the safe side.',
    has: ({ beds = 8, called = '' }) => [
      { id: 'insure', emoji: '🌪️', name: 'The beds, against the next storm', price: beds * 2, does: { insure: 1 }, tells: 'Whatever it flattens is still flat. But the seed that was in it is paid for, to the last coin. It is good until there has been one.' },
      { id: 'form', emoji: '📋', name: 'A form, for the farmers’ fund', price: 10, does: { form: 1 }, tells: 'Eleven pages. They answer in three days, one way or the other.' },
      { id: 'bench', emoji: '🪑', name: 'A bench on the square', price: 450, does: { bench: 1 }, tells: `With “${called || 'From a farmer'}” on the back of it. Everybody sits on it, and reads it: from then on whatever you sell is worth a twentieth more, wherever you sell it. For good. Of what costs three nobody notices it.` },
      { id: 'roof', emoji: '🔭', name: 'Up to the clock, and out on the roof', price: 4, does: { roof: 1 }, tells: 'All the way round, as far as the mountains. There is a table up there that says what one is looking at.' },
    ],
  },
  police: {
    who: 'Tristan', says: ({ hour }) => (hour < 6 || hour >= 21 ? 'Nobody sleeps here either. Sit down.' : 'Quiet, today. Do not say it out loud.'),
    paint: '#22364f', stripe: '#3c5878', thanks: 'It is in the book.',
    has: ({ major }) => [
      { id: 'patrol', emoji: '🚓', name: 'A look in at the farm, three nights', price: 40, does: { patrol: 3 }, tells: 'They drive past number 7 with the light on, today and for two days more. No wolf stays for that.' },
      { id: 'coat', emoji: '👮', name: 'An old uniform, for a scarecrow', price: 35, does: { coat: 7 }, tells: 'With the cap. For a week no crow touches your beds. After that they have been told.' },
      ...(major ? [] : [{ id: 'major', emoji: '🐕‍🦺', name: 'Major, who is retired', price: 90, does: { major: 1 }, tells: 'A dog, and the only one they have. Eleven years on the force, and nobody has ever got past him. He is looking for something quieter.' }]),
      { id: 'coffee', emoji: '☕', name: 'What comes out of the machine', price: 5, does: { quick: { by: 0.1, hours: 4 } }, tells: 'It says coffee on it. You are a little quicker on your feet for four hours, if only to get away from it.' },
    ],
  },

  /* ---- For whoever is only passing through: khoniway.js ---- */

  'k-station': {
    who: 'Nodar', says: ({ hour }) => (hour < 12 ? 'Every forty minutes to Kutaisi. If you run, you will catch the one before.' : 'It is not late. The timetable is early.'),
    paint: '#3f5f73', stripe: '#5d8096', thanks: 'Keep that. Somebody did ask for it once.',
    has: (now) => {
      const { along, arms, real, hour, day } = now; const bus = nextBus(hour); const found = LOST[day % LOST.length]; const lost = typeof found === 'function' ? found(now) : found;
      return [
        { id: 'kutaisi', emoji: '🚌', name: 'To Kutaisi, and back', price: 14, does: { journey: 1 }, tells: `${real ? 'There, and back again.' : `The one at ${at(bus)}, and you are back at about ${at(Math.round(bus + BUS.takes))}.`} ${along.n ? `${things(along.n)} that you have with you fetch${along.n === 1 ? 'es' : ''} ${along.there}💰 there. At the bazaar it would be ${along.here}.` : 'You have nothing with you to sell there. It would be for the look of it.'}` },
        { id: 'crate', emoji: '📦', name: 'A crate, with the driver', price: 5, does: { send: 1 }, tells: arms.n ? `What you have in your arms goes there without you, and tomorrow morning there are ${arms.there}💰 for it. At the bazaar it would be ${arms.here}.` : 'What you have in your arms goes there without you, and the money comes back in the morning.' },
        { ...lost, id: 'lost', does: { lost: lost.does } },
      ];
    },
  },
  'k-guesthouse': {
    who: 'Tamriko', says: ({ hour }) => (hour >= 20 || hour < 5 ? 'Shoes there, please. And now do not tell me that you are not tired.' : 'There is always a bed. And when there is none, there is mine.'),
    paint: '#7a3a35', stripe: '#a05c50', thanks: 'Sit down, sit down. It is all as good as done.',
    has: (now) => {
      const { hour, real } = now;
      return [
        { id: 'night', emoji: '🛏️', name: 'A night, with breakfast', price: 40, does: { night: 1 }, tells: `${real ? 'By this clock nobody is sent to bed. But nobody hammers here, either, and breakfast is on the table.' : 'In the room on the right. Nobody hammers here, and there is breakfast.'} Tomorrow you are up as if you had slept for two.` },
        hour >= 5 && hour < 11 ? { id: 'table', emoji: '🍳', name: 'Breakfast, at the long table', price: 24, does: { feed: 1 }, tells: `Eggs, cheese, bread, and three sorts of jam. Good for ${lasts(1, now)}, and somebody passes you everything twice.` }
          : hour >= 17 && hour < 22 ? { id: 'table', emoji: '🍲', name: 'Supper, with everybody', price: 34, does: { feed: 1.4 }, tells: `What there is, there is a lot of. Good for ${lasts(1.4, now)}, and for as long as somebody has something to tell.` }
            : { id: 'table', emoji: '🫖', name: 'Tea out of the samovar', price: 9, does: { feed: 0.35 }, tells: `With a spoon of jam, not in it but after it. Good for ${lasts(0.35, now)}.` },
        { id: 'bath', emoji: '🛁', name: 'A hot bath', price: 15, does: { looks: 1, quick: { by: 0.1, hours: 4 } }, tells: 'Her own soap, and as many towels as you like. Quicker for four hours, and a twentieth more at the bazaar for the rest of today.' },
      ];
    },
  },
  /* ---- And what belongs to everybody: khonipublic.js ---- */

  'k-school1': {
    who: 'Lia', says: ({ hour }) => (hour < 14 ? 'They can hear you. They hear everything but me.' : 'Sit where you used to sit. Everybody does, sooner or later.'),
    paint: '#4f7a68', stripe: '#8fb8a4', thanks: 'Good. And now write it down.',
    has: (now) => [
      { id: 'weather', emoji: '🌦️', name: 'The weather book of the sixth class', price: 14, does: { almanac: 5 }, tells: 'Every morning at eight, for three years. For five days they tell you what the sky will be doing, and so far the almanac has never been better.' },
      { id: 'leaves', emoji: '🍂', name: 'Leaves out of the yard, for three beds', price: 17, does: { compost: 3 }, tells: 'Raked by the fourth class, who jumped into them first. Three beds give one more for it.' },
      { id: 'tray', emoji: '🍲', name: 'A place in the dining room', price: 21, does: { feed: 0.8 }, tells: `What the children have, and as much of it. Good for ${lasts(0.8, now)}, and you carry your own tray back.` },
    ],
  },
  'k-school2': {
    who: 'Tamaz', says: 'You walk like somebody who carries things on one side. Stand here. No. Straight.',
    paint: '#2f5f8a', stripe: '#6f9cc4', thanks: 'And breathe. That one is for nothing.',
    has: () => [
      { id: 'bars', emoji: '🤸', name: 'Twenty minutes on the wall bars', price: 14, does: { quick: { by: 0.15, hours: 8 } }, tells: 'Up, hang, and down again slowly. Quicker by a seventh for eight hours, once you can feel your arms.' },
      { id: 'shower', emoji: '🚿', name: 'A hot shower', price: 9, does: { looks: 1 }, tells: 'There is a trick to the tap. A twentieth more at the bazaar for the rest of today.' },
      { id: 'ball', emoji: '⚽', name: 'A ball, hardly kicked', price: 11, does: { bag: { ball: 1 } }, tells: 'Into the bag with it. There are two in your street who have lost theirs over the same fence.' },
    ],
  },
  'k-hospital': {
    who: 'Dr. Natela', says: ({ hour }) => (hour >= 21 || hour < 6 ? 'If you can stand there and ask, you are not urgent. Sit down all the same.' : 'Say “a”. … That was an “o”.'),
    paint: '#3f7f78', stripe: '#8fc4bc', thanks: 'And sleep. That I can’t give you.',
    has: () => [
      { id: 'drip', emoji: '💉', name: 'Vitamins, through the arm', price: 29, does: { quick: { by: 0.2, hours: 14 } }, tells: 'You feel nothing, and afterwards you feel everything. Quicker by a fifth, for fourteen hours.' },
      { id: 'sleep', emoji: '😴', name: 'Something to sleep on', price: 14, does: { quiet: 3 }, tells: 'Three nights that no noise gets into. You are up fresh, and quicker until noon.' },
      { id: 'blood', emoji: '🩸', name: 'To give some of your blood', price: 0, costs: '10 minutes', does: { blood: 1 }, tells: 'You get a glass of juice, a bar of chocolate, and a plaster with a dinosaur on it. By noon the whole bazaar knows, and gives a twentieth more, today and tomorrow. Not again for eight weeks.' },
    ],
  },
  'k-police': {
    who: 'Tengiz', says: ({ hour }) => (hour >= 21 || hour < 6 ? 'Nothing. It is a quiet town. That is because we are awake.' : 'If it has horns, it is at the end of the corridor.'),
    paint: '#1f4f86', stripe: '#5f86b4', thanks: 'Written down. Whoever reads it.',
    has: () => [
      { id: 'round', emoji: '🚓', name: 'That they drive past, two nights', price: 26, does: { patrol: 2 }, tells: 'Past number 7, with the light on, tonight and tomorrow. No wolf stays for that.' },
      { id: 'heard', emoji: '👂', name: 'Tea, and what they have heard', price: 10, does: { tells: 'wish', feed: 0.2 }, tells: 'They hear everything in here. What the bazaar will be after tomorrow, for example.' },
      { id: 'umbrella', emoji: '🌂', name: 'An umbrella nobody has come for', price: 8, does: { looks: 1 }, tells: 'Black, with the head of a duck. With that over your arm you are somebody: a twentieth more at the bazaar, for the rest of today.' },
    ],
  },
  'k-petrol': {
    who: 'Jumber', says: ({ hour }) => (hour >= 22 || hour < 6 ? 'You as well? Sit down on the tyres, they are clean.' : 'Full? Or for as much as you have on you?'),
    paint: '#2f7d54', stripe: '#6fb48c', thanks: 'And the windscreen I do for nothing.',
    has: () => [
      { id: 'tank', emoji: '⛽', name: 'A full tank, of the good one', price: 36, does: { fuel: 4 }, tells: 'The car goes a tenth better for it: today, and for three days more.' },
      { id: 'coffee', emoji: '☕', name: 'What comes out of the machine', price: 5, does: { quick: { by: 0.1, hours: 4 } }, tells: 'It is brown, and it is hot. Quicker by a tenth, for four hours.' },
      { id: 'roll', emoji: '🌭', name: 'A sausage, in a roll', price: 19, does: { feed: 0.7 }, tells: 'It has been going round since this morning, and has seen everybody. With mustard.' },
    ],
  },
  /* The four in St. Nino Street, at home. What there is there is cheaper than in a shop, there is one of it a day, and
     nobody would call it buying: each of them has their own way of not having taken anything for it. */
  'k-merab': {
    who: 'Nestan', says: ({ hour }) => (hour < 11 ? 'You’ll have something first. Then you can tell me what you came for.' : 'Money? Not in this house. There’s a jar on the shelf, for when the children go to the sea, and I never look who’s been at it.'),
    paint: '#7f8a5a', stripe: '#b9c4a0', thanks: 'There. And take a second one, he won’t miss it.',
    has: (now) => [
      once('plate', now.hour < 11 ? { emoji: '🥞', name: 'Pancakes, with Tsiala’s jam', price: 15, does: { feed: 0.8 }, tells: `Into the jar for the sea. Good for ${lasts(0.8, now)}, and one with a face on it.` }
        : now.hour < 17 ? { emoji: '🍲', name: 'A plate of the bean stew', price: 18, does: { feed: 1 }, tells: `Into the jar for the sea. Good for ${lasts(1, now)}, and it was only ever meant to be tasted.` }
          : { emoji: '🍽️', name: 'Supper, in Merab’s place or beside him', price: 22, does: { feed: 1.25 }, tells: `Into the jar for the sea. Good for ${lasts(1.25, now)}, and for hearing how everybody’s day was, one over the other.` }),
      once('socks', { emoji: '🧦', name: 'Socks, by Tsiala', price: 0, costs: '3 🧶', does: { knit: 3 }, tells: 'Three of your wool, and she had begun on them before you sat down. A present: nobody in this street has ever said no to them.' }),
      { id: 'kids', emoji: '🧒', name: 'Tako and Vato see to your animals', price: 8, does: { kids: 1 }, tells: `Two ice creams, paid in advance. Tomorrow at six everybody at number 7 who is hungry is fed, and it does not come out of your store.` },
    ],
  },
  /* Nobody's counter but her own: what she has put by, on the shelf by the kitchen door (larder.js). */
  larder: {
    who: 'On the lids, in your own hand', says: ({ jars }) => (Object.keys(jars).length ? 'What it is, and the year. As if one could not see what it is.' : 'Nothing, as yet. Cherries and plums come off your own trees in summer, apples, pears and quinces in autumn, and persimmons until the snow lies on them; cucumbers, whenever there are any. It is done at the stove, and then it keeps.'),
    paint: '#6a3f22', stripe: '#a06a3a', thanks: 'Down with it, and into the bag.',
    has: ({ jars, out }) => [
      ...[
        ['pickles', '🫙🥒', 'Pickled cucumbers', 'They crack so that one hears it in the next room.'],
        ['tkemali', '🫙🟣', 'Tkemali', 'To potatoes, to meat, to bread, and with a spoon when nobody is looking.'],
        ['jam', '🫙🍒', 'Cherry jam', 'For tea; and for guests, in the small glass dishes.'],
        ['compote', '🫙🍐', 'Compote', 'One drinks it, and what is at the bottom is for whoever is quickest.'],
        ['muraba', '🫙🟡', 'Quince preserve', 'Red as a lamp, and not a drop of anything in it but quince.'],
        ['chiri', '🫙🟠', 'Dried persimmon', 'Sweeter than it was on the tree. They keep until there are leaves again.'],
      ].filter(([id]) => jars[id]).map(([id, emoji, name, tells]) => ({ id, emoji, name, price: 0, costs: `${jars[id]} of 6`, does: { jar: id }, tells })),
      ...(Object.keys(out).length ? [{ id: 'back', emoji: '⬆️', name: 'Back up with what you have along', price: 0, costs: `${Object.values(out).reduce((a, b) => a + b, 0)}`, does: { unjar: 1 }, tells: 'Out of the bag and on to the shelf, where they keep, and nobody eats them on the way.' }] : []),
    ],
  },
  'k-zhuzhuna': {
    who: 'Zhuzhuna', says: ({ hour }) => (hour >= 18 ? 'It’s late to be wanting things.' : 'I don’t sell. I put it on the table, and you put something on the table. That’s all that is.'),
    paint: '#6b5a4a', stripe: '#8f7f6a', thanks: 'Don’t thank me. I’d only have to answer.',
    has: () => [
      once('cup', { emoji: '☕', name: 'A coffee, and what is in the cup', price: 11, does: { cup: 1, quick: { by: 0.1, hours: 4 } }, tells: 'She turns it over on the saucer, and reads it: what the bazaar will be after tomorrow, and what the sky will do. Quicker for four hours, too.' }),
      once('tkemali', { emoji: '🫙', name: 'A jar of her tkemali', price: 13, does: { spice: 5 }, tells: 'Sour plums, and something that she will not say. Whatever you cook at home for five days is good for a quarter longer.' }),
      once('unsaid', { emoji: '🤐', name: 'She has seen nothing', price: 18, does: { tale: ['zhuzhuna', { unsaid: true, quiet: 4 }] }, tells: 'For candles. What she has said about you today she takes back, at the same counter that she said it over; and for four days she finds nothing.' }),
      once('ball', { emoji: '⚽', name: 'One of the balls', price: 6, does: { bag: { ball: 1 } }, tells: 'With the date on it. She will not say that she is giving it back, only that it is in the way. There are two over the street who have been looking for it.' }),
    ],
  },
  'k-gela': {
    who: 'Gela', says: ({ hour }) => (hour >= 20 ? 'Hold this. … No, by the other end. … What was it you wanted?' : 'Whatever it is, I can make it go. It might be louder afterwards.'),
    paint: '#3b5876', stripe: '#6f8a92', thanks: 'If it comes off, bring it back. Both parts.',
    has: (now) => [
      once('flask', { emoji: '☕', name: 'Coffee out of the flask', price: 6, does: { quick: { by: 0.15, hours: 5 } }, tells: 'He made it on Monday, and it has only got stronger. Quicker for five hours.' }),
      once('hoe', { emoji: '🪓', name: 'Your hoe, on his wheel', price: 14, does: { quick: { by: 0.1, hours: 30 } }, tells: 'An edge that one could shave with. Quicker round the beds until tomorrow evening.' }),
      once('soles', { emoji: '👢', name: 'Soles cut out of a tyre', price: 24, does: { mend: 1 }, tells: 'Two weeks more of the boots that you have on, and they grip in the wet. One can see in the mud where you have been, and what size.' }),
      once('potatoes', { emoji: '🥔', name: 'Potatoes, off the top of the stove', price: 9, does: { feed: 0.6 }, tells: `With salt, out of a hubcap. It has been washed. Good for ${lasts(0.6, now)}.` }),
    ],
  },
  'k-shalva': {
    who: 'Zurab', says: ({ hour }) => (hour < 12 ? 'Sit down and don’t say how it was. I was there. I think I was there.' : 'Pay? One does not pay at a table! … One may put something under the jug, because it does not stand straight.'),
    paint: '#8c3b35', stripe: '#a86a4a', thanks: 'Gaumarjos! To the hand that gives, and to the hand that has finally put its money away!',
    has: (now) => [
      once('glass', { emoji: '🍷', name: 'A small glass, sitting down', price: 0, costs: 'his treat', does: { sit: 1, wine: 3 }, tells: `First somebody has to say what to. ${now.real ? '' : 'An hour, and '}${now.real ? 'F' : 'f'}or three hours after it nobody drives.` }),
      once('pear', { emoji: '🍋', name: 'A pear lemonade, sitting down', price: 0, costs: 'his treat', does: { sit: 0.5, quick: { by: 0.1, hours: 3 } }, tells: 'Out of the cold water, and it squeaks. He is as pleased with that as with the other. Quicker for three hours.' }),
      once('supper', now.hour < 13 ? { emoji: '🫓', name: 'Khachapuri from yesterday', price: 14, does: { feed: 0.9 }, tells: `Cold, with a pickle. He swears by it. Good for ${lasts(0.9, now)}.` }
        : { emoji: '🍢', name: 'Everything on the table, once round', price: 26, does: { feed: 1.6 }, tells: `Meat off the fire, aubergines, beans, bread, and it is all pushed towards you. Good for ${lasts(1.6, now)}.` }),
      once('jug', { emoji: '🏺', name: 'A jug of his, to take along', price: 20, does: { bag: { wine: 1 } }, tells: 'A present, and not for whoever is driving. It is not Badri’s; but it is from the garden behind this wall.' }),
      once('press', { emoji: '🍂', name: 'What the press left over', price: 10, does: { compost: 6 }, tells: 'Skins, stalks and pips, out of the barrow. The next six beds that you sow grow quicker for it.' }),
      once('song', now.hour >= 17 ? { emoji: '🎶', name: 'A song, on two strings', price: 9, does: { book: 1 }, tells: 'It is about a vine, and it has eleven verses. You go home humming, and tomorrow you are up as if you had slept for two.' }
        : { emoji: '🎶', name: 'A song, in the middle of the day', price: 5, does: { quick: { by: 0.1, hours: 6 } }, tells: 'A short one, for work. One cannot help keeping time with it: quicker for six hours.' }),
    ],
  },
};
/** What there is of a thing once a day: see `daily` in deeds.js. It goes by the name of it, and so no two houses have the same. */
function once(id, { does, ...line }) { return { id, ...line, does: { daily: [id, does] } }; }
/** What a farm could be called, for whoever cannot think of anything. */
const CALLED = ['Under the Vine', 'The Quince Tree', 'Three Roses', 'Good Morning', 'The Sunny Yard'];

/* A look at something: what is written on the card beside it, and what is not. `says` is
   one paragraph after another, or how they come out just now. */
export const LOOKS = {
  'k-church': {
    cross: {
      name: 'The cross of vine wood',
      says: ['Two pieces of a vine, and the arms of it hang down a little. St. Nino had one like it when she came to Georgia, in the fourth century, and it was tied together with her own hair. So it is told, and that is how it has been drawn ever since.', 'The street that you live in is called after her.'],
    },
    paintings: {
      name: 'The paintings',
      says: ['Somebody stood on a ladder for three summers to do these. The red and the yellow are earth, and the black is soot. The blue came from a long way off, and cost the most: so there is a little of it everywhere, and nowhere very much.', 'They all look at you, wherever you stand. It is meant kindly.'],
    },
    giorgi: {
      name: 'St. George',
      says: ['It is his church. There are so many in this country that are called after him that it is said there is one for every day of the year.', 'Somebody has put a flower there. There is always one, and nobody has ever seen who does it.'],
    },
  },
  'k-museum': {
    needs: 'ticket', // or else this, and the line that sells it
    asks: 'A ticket first, if you would be so kind. I have brought the roll with me.',
    all: 'That was all of it. Now you know more about the town than the mayor does.',
    town: {
      name: 'The town, on a table',
      says: ['Khoni, a hundred and twenty-seven times smaller than it is, by the upper form of the school. The red pin is number 7, St. Nino Street: the glue was still wet when you came, Eteri says, and so they put one in.', 'Every house is on it that there was room for on the table. The people out of the others come in now and then and ask about it.'],
    },
    axe: {
      name: 'An axe',
      says: ['Bronze, and nearly three thousand years old. They are found all over the west of Georgia, and often many of them lie together in one hole. Somebody put them there and wanted to come back for them.', 'There is an animal scratched into the blade. Eteri says that it is a dog. Somebody came from Tbilisi and said that it was a wolf. But they had no dog, she says.'],
    },
    jar: {
      name: 'A jar for wine',
      says: ['A qvevri. It is dug in up to its neck, and down there it is as cool in August as in March. Inside it is lined with beeswax. The grapes go in with their skins, and then one waits.', 'In the clay of jars that were dug up south of Tbilisi there were traces of wine, and they are some eight thousand years old. So far nobody has found any that are older.'],
    },
    letters: {
      name: 'Three alphabets, and a book',
      says: ['Georgian has been written in three ways. The first of them has been there since the fifth century and the second since the ninth. The third, the round one, came in the eleventh, and that is the one that is over the shops. It has thirty-three letters.', 'The book was written by somebody from here, or so it has always been said: Mose Khoneli means Mose from Khoni. It is more than eight hundred years old, and it is about knights. There are twelve chapters of it, and hardly a quiet page.'],
    },
    silk: {
      name: 'A dress',
      says: ['Khoni lived by silk. In many a house there was one room where nobody was allowed to talk loudly: there were silkworms in it, eating mulberry leaves, and it was said that they do not like a noise.', 'What came out at the other end was this. It was worn once, to a wedding. Eteri will not say to whose.'],
    },
    chonguri: {
      name: 'A chonguri',
      says: ['Four strings, which used to be of silk as well, and a belly made of ribs, like a boat. It belongs to the west of the country, and to whoever is singing.', 'They sing in three voices here. Each of them goes its own way, and at the end they all arrive. That is on the list of what the whole world ought to look after.'],
    },
  },
  'k-theatre': {
    stage: {
      name: 'The stage',
      says: ({ day, hour }) => {
        const { name } = playOf(day);
        if (hour >= 19 && hour < 21.25) return [`“${name}”. It has begun, and somebody in the second row has turned round to look at you.`];
        if (hour >= 15 && hour < 17) return [`They are trying out “${name}”. He has forgotten the same line for the third time. The gentleman in the first row says it along with him, and louder.`, 'In the evening it is lit, and he will know it. He always does.'];
        return ['The curtain is down. Somebody is hammering behind it, and somebody else says that it was straight before.', `This evening it is “${name}”, at seven.`];
      },
    },
    posters: {
      name: 'What is on',
      says: ({ day }) => [[day, 'This evening, at seven'], [day + 1, 'Tomorrow'], [day + 2, 'The day after']].map(([d, when]) => { const { name, of } = playOf(d); return `${when}: “${name}”. ${of}`; }),
    },
  },
  hall: {
    model: {
      name: 'Farm City, one day',
      says: ['High Street is on it, and the square, and this house. So is a fountain, which there is not; and a bed of wheat with a tractor in it, which somebody has added.', 'It was made for the hundredth birthday of the city. That was to be in the spring. It has been put off until the fountain is there.'],
    },
    mayors: {
      name: 'All five of them',
      says: ['“1911 – 1924. He had the clock put up. He was never on time in his life.”', '“1924 – 1948. Nobody remembers anything against him.”', '“1948 – 1949. He was for longer lunches.” It does not say what became of that.', '“1949 – 1983. She had the street lit, the drains laid and the geese forbidden.”', '“1983 –.” There is room for four figures more. He is said to come in on Thursdays.'],
    },
    clock: {
      name: 'The works of the clock',
      says: ['Everything that the hands outside do comes from in here: the weights go down, and every swing lets one tooth by. It takes two seconds and a half there and back, because it is a metre and a half long. It would take that long on any other day, too.', 'It is wound on Mondays. Once it was wound on a Tuesday, and people still speak of that week.'],
    },
    plate: {
      name: 'What one is looking at',
      says: ['“SOUTH: High Street’s other end, the market, and the farms. NORTH: the mountains. They were there before the City Hall. EAST: where it comes up. WEST: where the rain comes from.”', 'Next to the arrow for the market somebody has scratched: “home”.'],
    },
  },
  police: {
    board: {
      name: 'Who is being looked for',
      says: ['“WANTED: a crow. Answers to Peter, and to Paul, and to anybody with bread. Seen on a line, on a fence, and in the act. REWARD: corn.”', '“LOST: one lamb, white. Follows anybody.” And under it, in another hand: “Has been found. Followed me.”', '“HAVE YOU got a bell on your bicycle? We have.”', '“STORM: animals in, washing in, you as well.”'],
    },
    cell: {
      name: 'The one in the cell',
      says: ['A cat. It is there of its own free will, and the door has been open since the lock was oiled. In the large book it is entered every evening, under “one, orange, sleeping”.', 'On the wall there is something in cross-stitch, that one of the guests made. He was in for nine days, and had a gift for it.'],
    },
    cup: {
      name: 'The cup',
      says: ['“THE ROPE. City Hall against Police. 1987.” And every year since then, on a little plate of its own: “City Hall”. They have left the cup here because they have no room left for it over there.'],
    },
  },
  'k-townhall': {
    map: {
      name: 'The town, by the town',
      says: ['Every house is on it that pays its rates, and so are four that do not. The red dot is where you are standing. The blue one is where you live.', 'Somebody has written “Here?” in pencil in the middle of the park. Nobody has rubbed it out, and nobody has asked.'],
    },
    notices: {
      name: 'The notices',
      says: ['“Water. On Thursday there is none between ten and twelve. Fill a bucket.”', '“Vines, two years old, from somebody who has too many. Ask for Tamaz.”', '“Lost: a dog. Brown. He does not answer to anything, but he does to cheese.”', '“The bazaar is open from seven to six. This has not changed. Please do not ask at window one.”', '“A wedding! On Saturday. Everybody.”', '“The last bus. It is late. This is known.”'],
    },
  },
  'k-station': {
    lines: {
      name: 'Where they go',
      says: ['Everything begins in Khoni. That is how it looked to the man who drew it, and he had driven the Martvili line for thirty years. On his way home it all ended in Khoni as well.', 'To Kutaisi it is some twenty-seven kilometres, and that takes three quarters of an hour, or as long as it takes the person beside you to tell you about their knee.'],
    },
    lost: {
      name: 'The lost property',
      says: ['An accordion, a cage with nobody in it, a pair of skis for two left feet, and one boot and a half. Nodar has written down for each of them which bus it came on, and in what weather.', 'Somebody has rung about the accordion. Very quietly, he says, and not from home.', 'The bear stays where he is. She will come back for him. They always do.'],
    },
  },
  'k-school1': {
    letters: {
      name: 'The letters',
      says: ['Thirty-three of them, and not one has a big one and a small one: a name begins like everything else. It is one of three scripts that this language has had, and all three are still written.', 'Under them hang the pictures of the first class. The house has two suns, because there was some yellow left over.'],
    },
    slate: {
      name: 'The blackboard',
      says: ['“37 × 4”, the long way round, and it is right. Next to it is a cow with five legs. One of them may be the tail.', 'It has been asked who drew that. Eleven of them said at once that it was a very good cow.'],
    },
  },
  'k-school2': {
    score: {
      name: 'The score',
      says: ['“8 ა — 41, 8 ბ — 39.” It has said that since the last day of the school year before last. Whoever puts it back has to play it again, and 8 ა are all at university.'],
    },
    bars: {
      name: 'The wall bars',
      says: ['Fourteen of them. On the top one there are two initials, a heart and a date. Tamaz knows whose they are, and he was at the wedding.', '“One hand for yourself, one for the bar.” That is not a rule of the school’s. It is just so.'],
    },
  },
  'k-hospital': {
    eyes: {
      name: 'The letters on the wall',
      says: ['The first five say where you are. If you can read the last line, it says “divashli”, which is an apple, and there is nothing the matter with your eyes.', 'Everybody in Khoni knows it by heart. Dr. Natela has another one in the drawer.'],
    },
    doors: {
      name: 'The doors that swing',
      says: ['“Only when you are called.” Behind it somebody laughs, and a trolley goes by with one wheel that has something to say.', 'Upstairs, at the third window from the left, everybody who was born in this town in the last fifty years has been held up once for somebody in the yard to see.'],
    },
  },
  'k-police': {
    dog: {
      name: 'Who is asleep on the mat',
      says: ['She came in out of the rain, and was entered under “found”. In the box for “by whom” it says “by herself”.', 'The tag in her ear means that she has been to the vet, and belongs to nobody: that is, to everybody. All of them with a tag go about the town like that, and are fed by whoever has just had dinner.'],
    },
    board: {
      name: 'What has been handed in',
      says: ['“Umbrellas, 4. Keys, 9. A cow, 1.” The cow has been crossed out, and written in again, and crossed out.', 'It is all of glass here so that anybody can see what is being done. 112 is the number to ring, by day and by night, and it is the same one for the police, the doctor and the fire.'],
    },
  },
  'k-petrol': {
    roads: {
      name: 'The road map',
      says: ['To the right it goes to Kutaisi, down to Samtredia, and up to Martvili. The sea is on the left, where everybody’s finger goes first, and the paper is worn through there.', 'The ring is from a glass. Jumber says that it is a roundabout, and that they will build it yet.'],
    },
    tyres: {
      name: 'The four tyres',
      says: ['Somebody left them in March, and was only going to fetch a jack. “They are winter tyres,” says Jumber. “He’ll be back when it snows.”'],
    },
  },
  'k-guesthouse': {
    book: {
      name: 'The guest book',
      says: ['“We came for one night, and that was eleven nights ago. It was the jam.”', '“The bath is hot. I would like this to be known.”', '“There is a cockerel. It is not mentioned anywhere. It ought to be.”', '“Dear Tamriko, the picture is for the third week. One day it will be worth something. Until then, your house.”', '“I do not snore. That was the wall.”'],
    },
    world: {
      name: 'The map with the pins',
      says: ['The red one is Khoni, and a blue one is for wherever somebody has come from who has slept here. Tamriko gives them the pin, and they have to find it for themselves.', 'That is why there is one in the middle of the Atlantic. He was very tired, she says, and she did not like to say anything.'],
    },
  },
  'k-merab': {
    yarn: { says: (n) => onCard('merab', n.heard) }, // and the next time another
    chest: {
      name: 'His box from the army',
      says: ['Green, with iron corners, and a name painted on the lid by somebody who had run out of room: “MERA”. It has been up every hill that there is, and on two carts, and once down a river, by itself.', 'In it: a blanket, a torch, a tin of buttons, eleven letters with a string round them, and a goat’s number on a tag. On it stands what he ate out of. The dent in it is from a mule.', 'Vato may lift the lid when he has tidied up under his bed. So nobody knows when it was last open.'],
    },
    trail: {
      name: 'The map of the hills',
      says: ['Blue is where they set out, and yellow is where they were going. The thread in between is Tsiala’s, off the red wool, and she has had to join it twice.', 'It goes round the one hill two and a half times. The little red pin is where he found the footprints.'],
    },
    duties: {
      name: 'Who does what',
      says: ['Five names down the side, and seven days across. Merab ruled the lines, and Nestan has filled it in, in pencil, because of him.', 'On Saturday it says that Vato is to tidy up under his bed. It said so last Saturday as well. Somebody has added, in green: “It is tidy under there, one just can’t see it.”'],
    },
    heights: {
      name: 'How tall they were',
      says: ['A line for each birthday, red for Vato and blue for Tako, and a small one, high up, that says “Mama”.', 'There is one red line that is far too high for its year. He stood on the cat’s dish.'],
    },
  },
  'k-zhuzhuna': {
    notes: {
      name: 'The book by the window',
      says: ({ day }) => ['“St. Nino Street, vol. 14.” On the left is when, and on the right is what.', `${['“6.10. Light on at 7. Up already, or still?” “6.40. The hens. All of them.” “7.15. Sang.”', '“11.05. Carries it past again. Heavier on the way there.” “11.20. Did not greet.” “11.21. Greeted.”', '“13.30. The soldier has washed the car. It was clean.” “13.50. Rain. Serves him right.” “14.10. Took the little one’s hood up for him. Nobody saw.”'][day % 3]}`, 'The last of these has been crossed out, and then written in again, smaller.'],
    },
    balls: {
      name: 'The balls',
      says: ['Nineteen of them, by the day that they came over the fence, with a card to each. Four shelves, and room on the lowest.', 'They have been pumped up. She must do that herself; there is nobody else here who would.'],
    },
    cat: {
      name: 'The cat',
      says: ['There is no cat. She does not keep one, they make hairs.', 'It is grey, it is asleep, and it is lying on the one place on that sofa where the cover has been taken off.'],
    },
  },
  'k-gela': {
    calendar: {
      name: 'The calendar',
      says: ['Four days of it have a green ring round them. Those are the ones on which he did not touch it.', 'One was a funeral, two were a fever, and on the twenty-fifth there is only: “Asked not to. By number 7. Quiet. Heard an owl.”'],
    },
    engine: {
      name: 'What is on the table',
      says: ({ hour }) => ['An engine, or most of one. It is waiting for something that has been on its way from Kutaisi since the spring.', hour >= 18 ? 'There is a plate beside it, and a knife and a fork. The fork is the one with the oil on.' : 'He eats at the corner that is free. It is a different corner every week.'],
    },
    seat: {
      name: 'The sofa',
      says: ['The back seat of something large and brown. It has two headrests, and somewhere down the side there is an ashtray that still opens.', 'The belts are there as well. He says that one gets used to it.'],
    },
  },
  'k-shalva': {
    yarn: { says: (n) => onCard('shalva', n.heard) },
    hatch: {
      name: 'The hatch',
      says: ['It goes down into the garage. There was to be a car in there, once. Then there was a barrel, only until the car came; and then the barrel was lonely.', 'If one puts an ear to it in the autumn one can hear it talking. He says good night to it. It has been known to answer.'],
    },
    toasts: {
      name: 'The list on the wall',
      says: ['What he drinks to, and in what order: to peace, to Georgia, to neighbours, to mothers, to the vine, to the guest. Every table has an order of its own, and this one is his. It goes on on the back, and after that on the door.', 'Whoever leads a table here is called the tamada, and it is he who says when. That is why Zurab has never yet been made to stop.'],
    },
    horns: {
      name: 'The horns',
      says: ['Goat, most of them, and one of an ox, with a rim of silver. In Georgia it is called a kantsi, and the point of it is the point of it: it cannot be put down before it is empty.', 'The dust in them is this week’s. He dries them himself, and hangs them up by whom he last drank with.'],
    },
    clock: {
      name: 'The clock',
      says: ['It says what it has said since the wedding, and that was at ten to two in the morning.', 'He will not have it mended. It is right twice a day, he says, and one of the two is worth staying up for.'],
    },
  },
};
/** Of the six there are in the museum, which is which: a bit for each in the save. */
export const CASES = ['town', 'axe', 'jar', 'letters', 'silk', 'chonguri'];
