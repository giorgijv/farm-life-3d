'use strict';

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const PLOT_COUNT = 16;
const INITIAL_UNLOCKED_PLOTS = 8;
const PLOT_UNLOCK_BASE_COST = 30;
const PLOT_UNLOCK_INCREMENT = 25;
/* Stocking the long house: the farm's second working space, and the one you
   have to buy.

   The crop field comes with the farm because a farm game that opens with
   nothing to do is not a farm game. Somewhere to keep animals does not,
   which turns "should I keep animals at all?" into a decision with a price
   on it rather than a tab that is simply there from the first minute. 120
   is a little over two plot unlocks and well under a small barn, so it
   lands as the thing you save for after the first proper harvest — which is
   also the point at which feeding animals stops being a gamble.

   The state key is still `pasture`, and it is staying that way. It named a
   fenced rectangle east of the field; the livestock lives in the long house
   now and the fence is gone, but every save in the wild has this field in it
   under this name, and renaming it would mean a migration that buys nothing
   — the flag means the same thing it always did: you have somewhere to keep
   animals. What the player is sold is named in the UI, which is where names
   are for reading. */
const PASTURE_COST = 120;

/* The clock.

   A day is twenty-four hours, midnight to midnight, and everything on the farm
   is counted in hours: how long a crop grows, how long an animal goes without
   food, when the next raid comes. The one thing that differs is how long an
   hour takes, and the player says which:

   - `quick`: a minute. A day in twenty-four minutes, to sit down and play
     through. It runs only while the game is open, as it always has.
   - `khoni`: an hour. The clock is the clock in Khoni, and so is the date, so
     it runs whether anybody is playing or not.

   Nothing else may ask which one it is, or the two would drift into being two
   games; what has to is all in "Top bar / the clock", further down. */
const CLOCKS = {
  quick: {
    name: 'An hour a minute', emoji: '⏱️', hourMs: 60 * 1000,
    blurb: 'A whole day in 24 minutes. It stops when you close the game.',
  },
  khoni: {
    name: 'Khoni\u2019s own time', emoji: '🕰️', hourMs: 60 * 60 * 1000,
    blurb: 'The time and date it is there right now. Dark there, dark here: '
      + 'a game to look in on through the day.',
  },
};
const CLOCK_ORDER = ['quick', 'khoni'];
const DAY_HOURS = 24;
const FIRST_HOUR = 8; // a new farm starts in the morning

/* How the story goes, one thing after another: see "The story", further down.
   Here, because a save is read before that is. */
const STORY_ORDER = ['letter', 'way', 'vines', 'sow', 'pick', 'sell', 'straw', 'hen', 'told'];
// And whoever lives round number 7 (neighbours.js), who remember what they are told.
const TALES_OF = ['merab', 'zhuzhuna', 'gela', 'shalva']; // and each house's story, from its first day (cleanTales)
const taleFrom = (day) => ({ part: 0, on: day, at: {}, want: null, away: null });
const PIECES = ['belt', 'hinge', 'plug']; // for the car under Gela's sheet
const PLUG_COSTS = 12;
const LOUD_ON = [0, 2, 5]; // the days of the week that he is at it at night: 0 is Sunday
const WHO_IS_BY = ['merab', 'nestan', 'tako', 'vato', 'tsiala', 'zhuzhuna', 'gela', 'shalva', 'natela'];
const FAR_ENOUGH = { merab: 4, zhuzhuna: 2, gela: 3, shalva: 2 }; // each house's own story, before the last of it (tales.js)
const FEAST_AT = ['letter', 'coming', 'laid', 'over']; // how far the last of it has got (feastMoves)
const TABLE_FROM = 17;
const TABLE_TO = 23;

/* When each place keeps its door open, from one hour to another, by the clock
   there is. The bazaar is a morning thing, as they are; the Restaurant does not
   open for breakfast. */
const OPENING = {
  market: { from: 7, to: 20 },
  bazaar: { from: 7, to: 18 },
  kiosks: { from: 7, to: 20 }, // the four at the bus station
  park: { from: 9, to: 20 }, // and whoever has seeds to sell there
  grocer: { from: 7, to: 21 },
  hardware: { from: 8, to: 20 },
  bakery: { from: 7, to: 20 },
  cafe: { from: 8, to: 23 },
  restaurant: { from: 11, to: 24 },
  pharmacy: { from: 8, to: 22 },
  hall: { from: 8, to: 18 }, // and the police never shut
  // Khoni's main road: khonirooms.js. The baker is up before anybody, and gone by the evening.
  'k-bread': { from: 6, to: 20 },
  'k-khachapuri': { from: 9, to: 23 },
  'k-cafe': { from: 8, to: 23 },
  'k-sweets': { from: 9, to: 21 },
  'k-meat': { from: 7, to: 19 },
  'k-wine': { from: 10, to: 22 },
  'k-shop': { from: 7, to: 22 },
  'k-pharmacy': { from: 8, to: 22 },
  'k-salon': { from: 9, to: 20 },
  'k-shoes': { from: 9, to: 19 },
  'k-flowers': { from: 8, to: 21 },
  'k-books': { from: 10, to: 20 },
  'k-post': { from: 9, to: 18 },
  'k-bank': { from: 9, to: 17 },
  // And what is the town's own: khonitown.js.
  'k-church': { from: 8, to: 20 },
  'k-museum': { from: 10, to: 18 },
  'k-theatre': { from: 12, to: 22 },
  'k-townhall': { from: 9, to: 18 },
  // Somebody has to be there for the first bus. The guest house has no hours: it has a bell.
  'k-station': { from: 6.5, to: 20.5 },
  // Nor the hospital, the police, or whoever sells petrol.
  'k-school1': { from: 8.5, to: 18 },
  'k-school2': { from: 8.5, to: 20 },
  // The neighbours have none either; but there are hours at which one does not knock.
  'k-merab': { from: 7.5, to: 21.5 },
  'k-zhuzhuna': { from: 8, to: 21 },
  'k-gela': { from: 8, to: 23 },
  'k-shalva': { from: 9, to: 23.5 },
};
function isOpen(place, hour = state.hour) {
  const h = OPENING[place];
  return !h || (hour >= h.from && hour < h.to);
}
/** What is said at a door that is locked. */
const opensAt = (place) => clockText(OPENING[place].from);
const shutsAt = (place) => clockText(OPENING[place].to);

const hourMs = (s = state) => (CLOCKS[s.clock] || CLOCKS.quick).hourMs;
const dayMs = (s = state) => DAY_HOURS * hourMs(s);

/* Both games are served from giorgijv.github.io, and localStorage is scoped to
   the origin rather than the path, so a save key shared with the 2D game would
   mean the two farms overwriting each other. Everything this game stores is
   namespaced away from it. */
const SAVE_KEY = 'farmLife3dSave_v1';

const CROPS = {
  wheat: { name: 'Wheat', emoji: '🌾', seedCost: 5, growHours: 0.5, yield: 3, sellPrice: 3 },
  greens: { name: 'Greens', emoji: '🥬', seedCost: 10, growHours: 0.75, yield: 3, sellPrice: 5 },
  corn: { name: 'Corn', emoji: '🌽', seedCost: 12, growHours: 1, yield: 3, sellPrice: 6 },
  cucumber: { name: 'Cucumber', emoji: '🥒', seedCost: 16, growHours: 1.25, yield: 3, sellPrice: 8 },
  carrot: { name: 'Carrot', emoji: '🥕', seedCost: 20, growHours: 1.5, yield: 3, sellPrice: 10 },
  tomato: { name: 'Tomato', emoji: '🍅', seedCost: 27, growHours: 1.75, yield: 3, sellPrice: 13 },
  pumpkin: { name: 'Pumpkin', emoji: '🎃', seedCost: 35, growHours: 2, yield: 3, sellPrice: 16 },
  aubergine: { name: 'Aubergine', emoji: '🍆', seedCost: 44, growHours: 2.5, yield: 3, sellPrice: 20 },
};

const CROP_ORDER = Object.keys(CROPS); // quickest first

// Livestock turn feed into goods; guardians turn feed into protection.
//
// Each animal eats one specific crop or good, and the bill scales with what it
// produces: a chicken cycle costs 3 coins of wheat and returns 5, a cow costs
// 12 of corn and returns 18, a sheep costs 20 of carrot and returns 28. Richer
// produce is always the more expensive animal to keep, but never a loss.
//
// The pig is the odd one out: it eats 10 coins of greens and gives nothing
// anybody pays for. What it gives goes back into the ground (COMPOST, below).
const ANIMALS = {
  cow: {
    name: 'Cow', emoji: '🐄', stateKey: 'cows', buyBaseCost: 100, costIncrement: 70,
    feed: { good: 'corn', amount: 2 },        // 12 coins
    produceHours: 0.75, produceYield: 2,
    produceKey: 'milk', produceEmoji: '🥛',   // 18 coins
  },
  chicken: {
    name: 'Chicken', emoji: '🐔', stateKey: 'chickens', buyBaseCost: 40, costIncrement: 25,
    feed: { good: 'wheat', amount: 1 },       // 3 coins
    produceHours: 0.5, produceYield: 1,
    produceKey: 'egg', produceEmoji: '🥚',    // 5 coins
  },
  sheep: {
    name: 'Sheep', pluralName: 'sheep', emoji: '🐑', stateKey: 'sheep',
    buyBaseCost: 150, costIncrement: 90,
    feed: { good: 'carrot', amount: 2 },      // 20 coins
    produceHours: 1, produceYield: 2,
    produceKey: 'wool', produceEmoji: '🧶',   // 28 coins
  },
  pig: {
    name: 'Pig', emoji: '🐖', stateKey: 'pigs', buyBaseCost: 80, costIncrement: 50,
    feed: { good: 'greens', amount: 2 },      // 10 coins
    produceHours: 0.75, produceYield: 2,
    produceKey: 'compost', produceEmoji: '🪣', forBeds: true,
  },
  dog: {
    name: 'Dog', emoji: '🐕', stateKey: 'dogs', buyBaseCost: 180, costIncrement: 120,
    // Fed on livestock, not produce — see DOG_PREY. The shift length comes
    // from whatever was slaughtered, so it lives on the animal, not here.
    feed: null, eatsLivestock: true,
    produceHours: 2.5, produceYield: 0, produceKey: null,
    guards: 'wolves',
    role: 'Keeps wolves away from your livestock',
  },
  cat: {
    name: 'Cat', emoji: '🐈', stateKey: 'cats', buyBaseCost: 160, costIncrement: 110,
    feed: { good: 'milk', amount: 1 },
    produceHours: 2.5, produceYield: 0, produceKey: null,
    guards: 'pests',
    role: 'Keeps crows off your crops',
  },
};

const LIVESTOCK_ORDER = ['cow', 'chicken', 'sheep', 'pig'];
const GUARDIAN_ORDER = ['dog', 'cat'];
const ANIMAL_ORDER = [...LIVESTOCK_ORDER, ...GUARDIAN_ORDER];

/* A bucket of it is dug into a bed as the bed is sown, without being asked
   for, and what is sown there is ready in that much of the time. It is not one
   of the GOODS: nobody buys it, and no hurricane carries it off. */
const COMPOST = { emoji: '🪣', growth: 0.75 };

/* Three tiers, tuned to the levers the economy actually turns on: what produce
   fetches, how long the farm waits before punishing neglect, how often raids
   land, and how big the state's hand-out is. The dream homes stay at 20,000
   and 40,000 on every tier, so the difficulty shows up as how long the run
   takes rather than as a different finish line. */
const DIFFICULTIES = {
  relaxed: {
    name: 'Relaxed', emoji: '🌻',
    blurb: 'Better prices, forgiving clocks, raids few and far between. A game '
      + 'about growing things.',
    price: 1.25, patience: 2, raidGap: 1.6, subsidy: 1.5, startCoins: 200,
  },
  farmer: {
    name: 'Farmer', emoji: '🚜',
    blurb: 'The farm as intended. Crops spoil, animals starve, and the wolves '
      + 'know where you live.',
    price: 1, patience: 1, raidGap: 1, subsidy: 1, startCoins: 100,
  },
  hard: {
    name: 'Hard', emoji: '🌪️',
    blurb: 'Lean prices, short fuses, raids twice as often and a subsidy barely '
      + 'worth the paperwork. Nothing waits for you.',
    price: 0.8, patience: 0.5, raidGap: 0.55, subsidy: 0.5, startCoins: 50,
  },
};

const DIFFICULTY_ORDER = ['relaxed', 'farmer', 'hard'];
const DEFAULT_DIFFICULTY = 'farmer';

function difficulty(s = state) {
  return DIFFICULTIES[s.difficulty] || DIFFICULTIES[DEFAULT_DIFFICULTY];
}

/* Every tunable the tiers touch reads through one of these, so a tier is a
   row in the table above rather than a change scattered through the rules. */
/* How long a ripe crop keeps. Difficulty scales it and so does the
   pesticide, multiplicatively — a chemical that helps more on Relaxed than
   on Hard would be an odd thing to sell. */
function cropSpoilMs(s = state) {
  return CROP_SPOIL_DAYS * dayMs(s) * difficulty(s).patience * (1 + 0.25 * upgradeLevel('pesticide', s));
}
function animalStarveMs(s = state)   { return ANIMAL_STARVE_DAYS * dayMs(s) * difficulty(s).patience; }
function farmerMealMs(s = state)     { return FARMER_MEAL_DAYS * dayMs(s) * difficulty(s).patience; }
function farmerCollapseMs(s = state) { return FARMER_COLLAPSE_DAYS * dayMs(s) * difficulty(s).patience; }
function subsidyAmount()    { return Math.round(SUBSIDY_AMOUNT * difficulty().subsidy); }
function raidGap(ms)        { return ms * difficulty().raidGap; }

const ANIMAL_SELL_REFUND_RATE = 0.5;

/* Every day the farm keeps going, the state chips in. It is a small,
   dependable trickle next to what a worked field earns — enough to keep a
   struggling farm from stalling out entirely, nowhere near enough to make
   farming optional.

   It came once a week when a week was ten minutes. A farm with an empty purse
   and nothing in the ground has only this to start again on, and cannot be
   asked to wait seven real days for it. */
const WEEK_LENGTH_DAYS = 7;
const SUBSIDY_AMOUNT = 100;

/* Seasons. On the quick clock a season is a week, so a year — spring, summer,
   autumn, winter — is four; on Khoni's it is the season it is. Nothing
   here touches rules: no crop grows faster or slower for the season it lands
   in. It is the 3D yard's own clock — see syncSeason in scene.js — and, for
   the storm about to be added below it, the strip above the UI too. */
const SEASON_LENGTH_DAYS = WEEK_LENGTH_DAYS;
const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];
const SEASON_GLYPH = { spring: '🌱', summer: '🌻', autumn: '🍂', winter: '❄️' };
function seasonIndex() {
  // March to May is spring, and so on round.
  if (state.clock === 'khoni') return Math.floor(((khoniNow().month + 10) % 12) / 3);
  return Math.floor((state.day - 1) / SEASON_LENGTH_DAYS) % SEASON_ORDER.length;
}
function currentSeason() {
  return SEASON_ORDER[seasonIndex()];
}
/** And what it will be, on a day that is not today. */
function seasonOn(day) {
  return state.clock === 'khoni' ? currentSeason() : SEASON_ORDER[Math.floor((day - 1) / SEASON_LENGTH_DAYS) % SEASON_ORDER.length];
}
/* What it was yesterday, which last night's weather goes by. */
function seasonBefore() {
  if (state.clock === 'khoni' || state.day < 2) return currentSeason();
  return SEASON_ORDER[Math.floor((state.day - 2) / SEASON_LENGTH_DAYS) % SEASON_ORDER.length];
}

/* Hurricanes. Once a fortnight the weather takes the whole farm: every
   crop in the ground is flattened, with no defence at any price; every animal
   outside a barn is lost; and everything harvested is blown out of the stores
   unless the Large Barn is there to hold it.
   Coins are never touched. A storm that emptied the purse too could leave a
   player with no seed money, no crop and an exhausted farmer — a dead end
   rather than a setback. Coins mean there is always a way back, and every
   hurricane day is a subsidy day too, as every day is.

   It was every eighth week while a day was ninety seconds, which put the first
   one an hour and a half in. Eight weeks of these days is a storm nobody would
   ever see and a barn nobody would ever need. */
const HURRICANE_WEEKS = 2;
const HURRICANE_DAYS = HURRICANE_WEEKS * WEEK_LENGTH_DAYS;
// Days out at which the forecast starts warning.
const HURRICANE_WARNING_DAYS = 3;

/* Barns shelter livestock and nothing else. Priced against the dream homes on
   purpose: a small barn is half a Country House, so keeping a herd safe is a
   real decision about what the farm is for rather than an obvious buy. */
const BARNS = {
  small: {
    name: 'Small Barn', emoji: '🛖', cost: 10000, capacity: 10, storesProduce: false,
    blurb: 'Room for ten animals to sit out the storm. Stalls only — what is '
      + 'in your stores still blows away.',
  },
  large: {
    name: 'Large Barn', emoji: '🏘️', cost: 30000, capacity: 30, storesProduce: true,
    blurb: 'Thirty stalls and a sealed loft: the herd and everything you have '
      + 'harvested both ride the storm out.',
  },
};

const BARN_ORDER = ['small', 'large'];

function barnCapacity() {
  return BARNS[state.barn] ? BARNS[state.barn].capacity : 0;
}

// Only the Large Barn has anywhere dry to put a harvest.
function barnStoresProduce() {
  return Boolean(BARNS[state.barn] && BARNS[state.barn].storesProduce);
}

function herdSize() {
  return ANIMAL_ORDER.reduce((n, kind) => n + state[ANIMALS[kind].stateKey].length, 0);
}

/* Owning the small barn counts towards the large one, so the first purchase is
   never a trap that has to be written off to upgrade. */
function barnPrice(key) {
  const owned = BARNS[state.barn];
  const wanted = BARNS[key];
  if (!wanted || !owned || owned.cost >= wanted.cost) return wanted ? wanted.cost : 0;
  return wanted.cost - owned.cost;
}

/* A dog will not touch crops or eggs — it is fed by slaughtering livestock,
   and the bigger the animal the longer it keeps the dog on duty. A chicken
   is the cheap staple; a cow is a serious thing to give up but buys nearly
   four times the watch. */
const DOG_PREY = {
  chicken: { shiftHours: 1.5 },
  sheep: { shiftHours: 3.5 },
  cow: { shiftHours: 5.5 },
};

const DOG_PREY_ORDER = ['chicken', 'sheep', 'cow'];

// Giving up a cow or a sheep is worth a second thought; a chicken is not.
const SLAUGHTER_CONFIRM = ['cow', 'sheep'];

/* The farmer. One person does every job here — planting, harvesting, feeding,
   milking — and has to eat like everything else on the farm. Pumpkins are the
   richest crop, so they are what a stretch of work costs. */
const FARMERS = {
  female: { emoji: '👩‍🌾', label: 'Female farmer', they: 'she', them: 'her', their: 'her' },
  male: { emoji: '👨‍🌾', label: 'Male farmer', they: 'he', them: 'him', their: 'his' },
};

// Before a farmer has been picked there is nobody to have pronouns yet.
const NO_FARMER_PRONOUNS = { they: 'they', them: 'them', their: 'their' };

const FARMER_ORDER = ['female', 'male'];
const FARMER_MEAL = { good: 'pumpkin', amount: 2 };
const FARMER_MEAL_DAYS = 1;
/* Going hungry costs the farmer half of every harvest rather than stopping
   work outright: a farmer who could not harvest could never grow the pumpkins
   needed to eat again, which would be a dead end rather than a setback. */
const TIRED_YIELD_FACTOR = 0.5;
// Above this there is nothing to gain from another meal, so the button rests.
const FARMER_FULL_FRACTION = 0.8;
/* Exhaustion is the warning, not the end. Keep working through it without
   eating for this long and the farmer collapses and the run is over. Two
   days is the same grace an animal gets, and comfortably longer than
   it takes to plant a pumpkin, grow it and harvest it — even on halved
   harvests, so the way out is always open right up to the last moment. */
const FARMER_COLLAPSE_DAYS = 2;
// Final quarter of the grace period: the warnings turn urgent.
const FARMER_CRITICAL_FRACTION = 0.25;

/* Raids. Intervals are deliberately long and jittered so a farm is not under
   constant siege, and anything that fell due while the tab was closed is
   skipped rather than resolved — nobody should return to a wiped-out farm. */
const WOLF_RAID_HOURS = [2.5, 4.5];
const PEST_RAID_HOURS = [2, 3.5];
const RAID_STALE_MS = 60_000;

/* Spoilage. A ripe crop keeps for a day before it rots. That is long enough
   that ordinary play — feeding animals, selling, browsing upgrades — never
   costs a harvest by accident, and short enough that planting the whole field
   and wandering off does.
   What happens to this clock while the game is shut depends on which clock it
   is: see shiftPlayClocks. Either way nobody comes back to a rotten farm. */
const CROP_SPOIL_DAYS = 1;
const CROP_WILT_FRACTION = 0.3; // last 30% of the window shows a warning

/* Starvation. An animal left hungry for two days dies. That is a longer fuse
   than a crop gets, deliberately: an animal produces every half hour to an
   hour and a guardian watches for a few, so two days is many cycles' worth of
   grace, and losing an animal costs its purchase price plus the higher price
   of the replacement — far more than a spoiled crop. Long enough that anyone
   tending the barn at all never loses one; short enough that walking away
   from a full barn does. */
const ANIMAL_STARVE_DAYS = 2;
const ANIMAL_STARVING_FRACTION = 0.25; // the last half day is the warning

const GOODS = {
  ...Object.fromEntries(Object.entries(CROPS).map(([key, { emoji, name, sellPrice }]) => [key, { emoji, name, sellPrice }])),
  milk: { emoji: '🥛', name: 'Milk', sellPrice: 9 },
  egg: { emoji: '🥚', name: 'Egg', sellPrice: 5 },
  wool: { emoji: '🧶', name: 'Wool', sellPrice: 14 },
};

/* What is bought over a counter and not used there (counters.js says what there
   is and what it costs, and DOES, further down, what comes of it). It goes in
   her bag. `feeds` is in whole meals, of which two pumpkins are one. What feeds
   nobody is a present, and one of the neighbours will ask about it (tales.js). */
const BAG = {
  apple: { emoji: '🍎', name: 'apple', a: 'an apple', feeds: 0.4 },
  loaf: { emoji: '🍞', name: 'loaf', a: 'a loaf', feeds: 1 },
  dinner: { emoji: '🥡', name: 'boxed dinner', a: 'a boxed dinner', feeds: 2 },
  shoti: { emoji: '🥖', name: 'shoti', a: 'a shoti', feeds: 0.9 },
  khachapuri: { emoji: '🫓', name: 'khachapuri', a: 'a khachapuri', feeds: 1.5 },
  sausage: { emoji: '🌭', name: 'sausage', a: 'a sausage', feeds: 0.8 },
  churchkhela: { emoji: '🍡', name: 'churchkhela', a: 'a churchkhela', feeds: 0.5 },
  tangerine: { emoji: '🍊', name: 'tangerine', a: 'a tangerine', feeds: 0.4 },
  sulguni: { emoji: '🧀', name: 'sulguni', a: 'a sulguni', feeds: 0.9 },
  walnuts: { emoji: '🌰', name: 'bag of walnuts', a: 'a bag of walnuts', feeds: 0.6 },
  pasty: { emoji: '🥟', name: 'bean pasty', a: 'a bean pasty', feeds: 0.7 },
  // And what has been cooked at home (recipes.js); `pays`, at the bazaar, for one of them.
  mchadi: { emoji: '🥮', name: 'mchadi', feeds: 0.5, pays: 8 },
  imeruli: { emoji: '🫓', name: 'khachapuri of your own', feeds: 1.5, pays: 20 },
  soup: { emoji: '🥣', name: 'bowl of soup', feeds: 1, pays: 23 },
  stew: { emoji: '🍲', name: 'helping of ajapsandali', feeds: 1.2, pays: 24 },
  pkhali: { emoji: '🥗', name: 'box of pkhali', feeds: 0.7, pays: 21 },
  rolls: { emoji: '🌯', name: 'aubergine roll', feeds: 0.8, pays: 32 },
  pie: { emoji: '🥧', name: 'piece of pumpkin pie', feeds: 0.8, pays: 18 },
  honey: { emoji: '🍯', name: 'jar of honey' },
  cakes: { emoji: '🎁', name: 'box of cakes' },
  wine: { emoji: '🏺', name: 'jug of wine' },
  oldwine: { emoji: '🍾', name: 'bottle from before' },
  flowers: { emoji: '💐', name: 'bunch of flowers' },
  book: { emoji: '📕', name: 'picture book' },
  socks: { emoji: '🧦', name: 'pair of socks' },
  ball: { emoji: '⚽', name: 'ball' },
};
const BAG_HOLDS = 6;       // of each
const SEED_BAG_HOLDS = 24; // beds' worth, of each

// Permanent purchases that give late-game coins somewhere to go once every
// plot is unlocked. Each level multiplies its cost, so they stay meaningful
// rather than becoming trivially affordable.
const UPGRADES = {
  sprinkler: {
    name: 'Sprinkler', emoji: '💧', maxLevel: 3, baseCost: 120, costGrowth: 2,
    describe: (lvl) => `Crops grow ${Math.round(lvl * 12)}% faster`,
  },
  feed: {
    name: 'Rich Feed', emoji: '🌰', maxLevel: 3, baseCost: 150, costGrowth: 2,
    describe: (lvl) => `Animals produce ${Math.round(lvl * 12)}% faster`,
  },
  fertiliser: {
    name: 'Fertiliser', emoji: '🧪', maxLevel: 3, baseCost: 200, costGrowth: 2.2,
    describe: (lvl) => `+${lvl} extra crop per harvest`,
  },
  contacts: {
    name: 'Market Contacts', emoji: '🤝', maxLevel: 3, baseCost: 250, costGrowth: 2.2,
    describe: (lvl) => `Goods sell for ${Math.round(lvl * 10)}% more`,
  },
  /* Two the city added, and they are the reason it is worth the drive
     rather than a relabelled tab. Both hook into a number the game already
     had rather than inventing a system: the tractor scales the speed the
     scene walks her at, and the pesticide scales the window a ripe crop has
     before it spoils. Priced above the four older ones because they are
     what you go to town for. */
  tractor: {
    name: 'Tractor', emoji: '🚜', maxLevel: 3, baseCost: 300, costGrowth: 2,
    describe: (lvl) => `Cross the farm ${Math.round(lvl * 15)}% faster`,
  },
  pesticide: {
    name: 'Pesticide', emoji: '🧴', maxLevel: 3, baseCost: 280, costGrowth: 2.1,
    describe: (lvl) => `Ripe crops keep ${Math.round(lvl * 25)}% longer`,
  },
};

const UPGRADE_ORDER = ['sprinkler', 'feed', 'fertiliser', 'contacts', 'tractor', 'pesticide'];

/* The two grand goals the whole farm builds towards. They are deliberately
   either/or: buying one takes the other off the market for good, so the run
   ends on a choice — cash out early into the cottage, or keep farming for the
   villa. Everything else in the game is a step towards affording one. */
const DREAM_HOMES = {
  house: {
    name: 'Country House', emoji: '🏡', cost: 20000,
    tagline: 'A warm stone cottage at the top of the meadow.',
    describe: 'The sensible dream. Reachable in one good farming run, with a '
      + 'porch that looks out over every plot you ever unlocked.',
    /* Where it is and what you find when you get there. Both properties
       stand at the end of a lane of their own now, so the card can say how
       to go and see it — and, once you have, say what you saw instead of
       what it costs. */
    directions: 'Take the market road out of the yard and turn west at the '
      + 'first junction. The lane climbs the meadow for fifty metres.',
    seen: 'Stone walls gone gold in the afternoon, a bush garden running down '
      + 'to the gate, and one apple tree. The door is locked — it is not '
      + 'yours yet.',
  },
  villa: {
    name: 'Grand Villa', emoji: '🏰', cost: 40000,
    tagline: 'Cypress avenue, fountain, the lot.',
    describe: 'Twice the price and twice the bragging rights. Holding out for '
      + 'this one means a much longer haul — and passing up the cottage.',
    directions: 'Follow the market road to the long eastern bend and keep '
      + 'straight on where it turns south.',
    seen: 'Six cypresses down the drive and a fountain on the turning circle, '
      + 'running. The house behind it is the biggest thing for miles. The '
      + 'gates do not open for a farmer with mud on her boots.',
  },
};

const DREAM_ORDER = ['house', 'villa'];

const ACHIEVEMENTS = [
  {
    id: 'first_harvest', emoji: '🌱', name: 'First Harvest', reward: 10,
    description: 'Harvest a crop for the first time.',
    check: (s) => s.stats.totalHarvested >= 1,
  },
  {
    id: 'green_thumb', emoji: '🌾', name: 'Green Thumb', reward: 50,
    description: 'Harvest 50 crops in total.',
    check: (s) => s.stats.totalHarvested >= 50,
  },
  {
    id: 'master_farmer', emoji: '🚜', name: 'Master Farmer', reward: 150,
    description: 'Harvest 200 crops in total.',
    check: (s) => s.stats.totalHarvested >= 200,
  },
  {
    id: 'rancher', emoji: '🐄', name: 'Rancher', reward: 60,
    description: 'Own 3 cows.',
    check: (s) => s.cows.length >= 3,
  },
  {
    id: 'poultry_farmer', emoji: '🐔', name: 'Poultry Farmer', reward: 60,
    description: 'Own 5 chickens.',
    check: (s) => s.chickens.length >= 5,
  },
  {
    id: 'shepherd', emoji: '🐑', name: 'Shepherd', reward: 60,
    description: 'Own 3 sheep.',
    check: (s) => s.sheep.length >= 3,
  },
  {
    id: 'full_barn', emoji: '🧺', name: 'Full Barn', reward: 40,
    description: 'Own at least one cow, chicken, and sheep.',
    check: (s) => ['cow', 'chicken', 'sheep'].every((kind) => s[ANIMALS[kind].stateKey].length >= 1),
  },
  {
    id: 'full_house', emoji: '🔓', name: 'Full House', reward: 100,
    description: 'Unlock every plot.',
    check: (s) => s.unlockedPlots >= PLOT_COUNT,
  },
  {
    id: 'wealthy_farmer', emoji: '💰', name: 'Wealthy Farmer', reward: 100,
    description: 'Hold 1000 coins at once.',
    check: (s) => s.coins >= 1000,
  },
  {
    id: 'local_knowledge', emoji: '🏛️', name: 'Local Knowledge', reward: 40,
    description: 'Look at all six things in the museum in Khoni.',
    check: (s) => s.kept.cases === 63,
  },
  {
    id: 'a_regular', emoji: '🎭', name: 'A Regular', reward: 60,
    description: 'See all three plays that the theatre in Khoni has.',
    check: (s) => s.kept.plays === 7,
  },
  {
    id: 'week_one', emoji: '📅', name: 'Week One', reward: 80,
    description: 'Farm for a whole week, to Day 7.',
    check: (s) => s.day >= 7,
  },
  {
    id: 'big_business', emoji: '🛒', name: 'Big Business', reward: 70,
    description: 'Earn 500 coins from selling goods.',
    check: (s) => s.stats.totalCoinsEarned >= 500,
  },
  {
    id: 'good_neighbour', emoji: '🧺', name: 'Good Neighbour', reward: 60,
    description: 'Run 5 errands for people in Khoni.',
    check: (s) => s.stats.errandsRun >= 5,
  },
  {
    id: 'whole_street', emoji: '🍇', name: 'The Whole Street', reward: 300,
    description: 'Sit at one table with everybody.',
    check: (s) => s.feast?.at === 'over',
  },
];

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

function freshState() {
  return {
    coins: DIFFICULTIES[DEFAULT_DIFFICULTY].startCoins,
    day: 1,
    hour: FIRST_HOUR,  // the time of day, 0 to 24
    clock: 'quick',    // one of CLOCKS
    clockAsked: false, // whether the player has said which
    khoniDate: null,   // the date it was there when the clock was last read
    selectedSeed: null,
    unlockedPlots: INITIAL_UNLOCKED_PLOTS,
    plots: Array.from({ length: PLOT_COUNT }, emptyPlot),
    pasture: false,
    /* Which of the two properties she has actually driven out to look at.
       Not a purchase and not an achievement — just a record that she has
       been, which is what the Market tab reads before it will sell her
       one. */
    seenHomes: {},
    cows: [],
    chickens: [],
    sheep: [],
    pigs: [],
    compost: 0,
    dogs: [],
    cats: [],
    nextAnimalId: 1,
    nextWolfRaidAt: Date.now() + WOLF_RAID_HOURS[0] * CLOCKS.quick.hourMs,
    nextPestRaidAt: Date.now() + PEST_RAID_HOURS[0] * CLOCKS.quick.hourMs,
    inventory: Object.fromEntries(Object.keys(GOODS).map((key) => [key, 0])),
    stats: { totalHarvested: 0, totalCoinsEarned: 0, errandsRun: 0 },
    garaged: null, // the car: put away 'nose' first or 'tail' first, or out on the drive
    /* What somebody in Khoni has asked her for, until it is done or she
       gives it back. One at a time: see the errands below. */
    errand: null,
    /* How far the story has got, and whether it is the first time: a farm that
       was here before there was one has null, until it has been asked. */
    story: { at: 'letter', first: true, picked: 0, earned: 0 },
    /* Whoever of the neighbours has been spoken to, by who they are: the days
       they first and last were, and what they were told (neighbours.js). */
    neighbours: {},
    /* And how far each house's story has got, by the house (tales.js). */
    tales: {},
    /* The evening they are all there for, once it has come to that (feastMoves). */
    feast: null,
    /* From when on they can drive again after a glass of wine, in hours from the first day. */
    sober: 0,
    /* Bought over a counter: what is in the bag, seed that has been paid for
       already, how much quicker on their feet and until when, the last
       night that no noise gets into, the day of the last paper, and a torch. */
    bag: {},
    seedBag: {},
    quick: null,
    quiet: 0,
    read: 0,
    torch: false,
    /* What goes on after one has left the shop: soles, roses, the bank (deeds.js). */
    kept: {},
    unlockedAchievements: [],
    /* Derived from the order rather than listed, so the day a seventh
       upgrade is added it cannot be added here and forgotten there. The
       tractor and the pesticide were added to UPGRADE_ORDER alone and a
       hand-written list would have defaulted them to undefined. */
    upgrades: Object.fromEntries(UPGRADE_ORDER.map((key) => [key, 0])),
    subsidiesPaid: 0,
    hurricanesSeen: 0,
    hurricaneWarned: false,
    barn: null,
    difficulty: DEFAULT_DIFFICULTY,
    dreamHome: null,
    farmer: null,          // chosen on the first run
    farmerFedUntil: null,
    farmerWarned: false,
    farmerCritical: false,
    gameOver: false,
    muted: false,
    musicOn: true,
    natureOn: true,   // the cock, the crickets, the bells: see ambience.js
    volume: 0.7,
    onboarded: false,
    lastSeenAt: Date.now(),
  };
}

/* ------------------------------------------------------------------ */
/* Derived stats — everything upgrades affect flows through here        */
/* ------------------------------------------------------------------ */

function upgradeLevel(key, s = state) {
  const level = s.upgrades?.[key];
  return Number.isFinite(level) ? level : 0;
}

function upgradeCost(key) {
  const def = UPGRADES[key];
  return Math.round(def.baseCost * def.costGrowth ** upgradeLevel(key));
}

// In seconds, as every one of these is, whichever clock they are on.
const hoursToSec = (hours) => (hours * hourMs()) / 1000;

function cropGrowTime(crop, plot = null) {
  return hoursToSec(crop.growHours) * (1 - 0.12 * upgradeLevel('sprinkler')) * (plot?.dug ? COMPOST.growth : 1);
}

/* A dog's watch is as long as whatever it ate, so the time is carried on the
   animal; everything else runs on its species' fixed timer. */
function animalProduceTime(def, animal) {
  const base = (def.eatsLivestock && animal && Number.isFinite(animal.shiftHours))
    ? animal.shiftHours
    : def.produceHours;
  return hoursToSec(base) * (1 - 0.12 * upgradeLevel('feed'));
}

function cropYield(crop) {
  const yielded = crop.yield + upgradeLevel('fertiliser');
  // Never below one, so a hungry farmer can always harvest their way back.
  return isFarmerTired() ? Math.max(1, Math.floor(yielded * TIRED_YIELD_FACTOR)) : yielded;
}

/* The farmer's own meal clock. Like shelf life and animal hunger it runs on
   play time only, so nobody comes back from a break to a starving farmer. */
function farmerEnergy() {
  if (!Number.isFinite(state.farmerFedUntil)) return 0;
  return clamp01((state.farmerFedUntil - Date.now()) / farmerMealMs());
}

function isFarmerTired() {
  return farmerEnergy() <= 0;
}

/* The player picks their farmer's gender on the first screen, so the game
   addresses that farmer by it rather than defaulting to they/them. */
function farmerPronouns() {
  return FARMERS[state.farmer] || NO_FARMER_PRONOUNS;
}

// When an exhausted farmer runs out of road. Null while still fed.
function farmerCollapseAt() {
  if (!Number.isFinite(state.farmerFedUntil)) return null;
  return state.farmerFedUntil + farmerCollapseMs();
}

/* How much of the collapse grace period is left, 1 down to 0. Only meaningful
   once the farmer is already exhausted. */
function farmerStamina() {
  const collapseAt = farmerCollapseAt();
  if (collapseAt === null) return 0;
  return clamp01((collapseAt - Date.now()) / farmerCollapseMs());
}

/** The least of what there is to eat in the bag, or null. */
function snack() {
  return Object.keys(BAG).filter((key) => BAG[key].feeds && state.bag[key] > 0).sort((a, b) => BAG[a].feeds - BAG[b].feeds)[0] ?? null;
}
/** How many meals are inside them already; and so many more, as far as there is room. */
const MOST_MEALS = 2;
const mealsAhead = () => Math.max(0, ((state.farmerFedUntil ?? 0) - Date.now()) / farmerMealMs());
function eat(meals) {
  state.farmerFedUntil = Date.now() + Math.min(Math.max(MOST_MEALS, mealsAhead()), mealsAhead() + meals) * farmerMealMs();
  state.farmerWarned = false;
  state.farmerCritical = false;
}
function eatFromBag() {
  const key = snack();
  if (!key) return null;
  state.bag[key] -= 1;
  if (!state.bag[key]) delete state.bag[key];
  eat(BAG[key].feeds);
  return BAG[key];
}

function canFeedFarmer() {
  return (state.inventory[FARMER_MEAL.good] || 0) >= FARMER_MEAL.amount;
}

function emptyPlot() {
  return { crop: null, plantedAt: null, spoilsAt: null, rotten: false, dug: false };
}

// How far along a plot is, 0 to 1. Every caller needs this and each was
// re-deriving it, which meant the upgrade multiplier had to be remembered in
// several places at once.
function plotProgress(plot) {
  const crop = plot && CROPS[plot.crop];
  if (!crop || !Number.isFinite(plot.plantedAt)) return 0;
  return clamp01((nowSec() - plot.plantedAt) / cropGrowTime(crop, plot));
}

/* How much of a ripe crop's shelf life is left, 1 down to 0. The clock is
   started by the first tick that sees the crop ripe, and ticks only run while
   the page is visible — so shelf life is measured in play time, not wall time. */
function freshness(plot) {
  if (!plot.crop || plot.rotten) return 0;
  if (!Number.isFinite(plot.spoilsAt)) return 1;
  return clamp01((plot.spoilsAt - Date.now()) / cropSpoilMs());
}

function isWilting(plot) {
  return Number.isFinite(plot.spoilsAt) && freshness(plot) <= CROP_WILT_FRACTION;
}

/* How much of a hungry animal's grace period is left, 1 down to 0. Same
   play-time clock as shelf life: started by the first tick that sees the
   animal hungry, and ticks only run while the page is visible. */
function fedness(animal) {
  if (animal.state !== 'hungry') return 1;
  if (!Number.isFinite(animal.starvesAt)) return 1;
  return clamp01((animal.starvesAt - Date.now()) / animalStarveMs());
}

function isStarving(animal) {
  return animal.state === 'hungry'
    && Number.isFinite(animal.starvesAt)
    && fedness(animal) <= ANIMAL_STARVING_FRACTION;
}

/* Everything that leaves an animal wanting food goes through here: a fresh
   purchase, produce collected, a guardian's shift ending. The deadline is left
   null for the next tick to set, so the clock never starts while nobody is
   watching. */
function becomeHungry(animal) {
  animal.state = 'hungry';
  animal.feedAt = null;
  animal.starvesAt = null;
  animal.starvingWarned = false;
  return animal;
}

/* What an absence does to every deadline that can cost something. Takes a
   whole save rather than one list, since they all wait for the same reason.

   On the quick clock the day stops when the game is shut, so the deadlines do
   too: each is put later by however long that was.

   Khoni's clock does not stop, so they have not either, and going to bed must
   still not kill the farm. A neighbour looks in. Whatever would have died or
   rotted in the meantime is found at its last warning instead, with a quarter
   of its time left: something to see to first thing, and nothing gone. */
const LOOKED_IN_FRACTION = 0.25;
function shiftPlayClocks(save, byMs) {
  if (!Number.isFinite(byMs) || byMs <= 0) return;
  const now = Date.now();
  const khoni = save.clock === 'khoni';
  const after = (at, windowMs) => {
    if (!khoni) return at + byMs;
    return at > now ? at : now + windowMs * LOOKED_IN_FRACTION;
  };
  save.plots.forEach((plot) => {
    if (Number.isFinite(plot.spoilsAt) && !plot.rotten) plot.spoilsAt = after(plot.spoilsAt, cropSpoilMs(save));
  });
  ANIMAL_ORDER.forEach((kind) => {
    (save[ANIMALS[kind].stateKey] || []).forEach((animal) => {
      if (Number.isFinite(animal.starvesAt)) animal.starvesAt = after(animal.starvesAt, animalStarveMs(save));
    });
  });
  if (Number.isFinite(save.farmerFedUntil)) {
    // The farmer's meal may run out, and does: what may not is what comes after.
    const grace = farmerCollapseMs(save);
    save.farmerFedUntil = after(save.farmerFedUntil + grace, grace) - grace;
  }
}

/* Every time the farm has written down, near or far, past or to come, as it
   would read if hours were `factor` times as long. A crop half grown is half
   grown on either clock. */
function rescaleClocks(save, factor) {
  if (!Number.isFinite(factor) || factor === 1) return;
  const now = Date.now();
  moveClocks(save, (at) => now + (at - now) * factor);
  for (const raid of ['nextWolfRaidAt', 'nextPestRaidAt']) {
    if (Number.isFinite(save[raid])) save[raid] = now + (save[raid] - now) * factor;
  }
}

/* Every time that is about something growing, eating or being eaten, put
   through `to`, which is given milliseconds and gives them back. The raids are
   left out because they are not about anything on the farm. */
function moveClocks(save, to) {
  const ms = (at) => (Number.isFinite(at) ? to(at) : at);
  const seconds = (at) => (Number.isFinite(at) ? to(at * 1000) / 1000 : at);
  save.plots.forEach((plot) => {
    plot.plantedAt = seconds(plot.plantedAt);
    plot.spoilsAt = ms(plot.spoilsAt);
  });
  ANIMAL_ORDER.forEach((kind) => {
    save[ANIMALS[kind].stateKey].forEach((animal) => {
      animal.feedAt = seconds(animal.feedAt);
      animal.starvesAt = ms(animal.starvesAt);
    });
  });
  save.farmerFedUntil = ms(save.farmerFedUntil);
}

/* A farm from when a day was ninety seconds, brought to the same hour of the
   new one with everything on it as far along as it was. What the old numbers
   were is written here and nowhere else.

   The old day turned over at noon, so its second half was the small hours and
   the morning of the day after. */
const NINETY = {
  dayMs: 90_000,
  grow: { wheat: 15, corn: 30, carrot: 50, pumpkin: 70 },
  produce: { cow: 25, chicken: 15, sheep: 35 },
  spoilDays: 2, starveDays: 4, mealDays: 3, collapseDays: 4,
};
function fromNinetySeconds(save, parsed) {
  const share = Number.isFinite(parsed.dayElapsedMs) ? clampTo01(parsed.dayElapsedMs / NINETY.dayMs) : null;
  save.hour = share === null ? FIRST_HOUR : (12 + share * DAY_HOURS) % DAY_HOURS;
  if (share !== null && share >= 0.5) save.day += 1;
  save.clock = 'quick';
  save.clockAsked = false;
  // Paid up, and no storm owing for the days it has already had.
  save.subsidiesPaid = save.day - 1;
  save.hurricanesSeen = Math.floor((save.day - 1) / HURRICANE_DAYS);
  save.hurricaneWarned = false;

  const now = Date.now();
  const ahead = (at, factor) => (Number.isFinite(at) ? now + (at - now) * factor : at);
  const aheadSec = (at, factor) => (Number.isFinite(at) ? ahead(at * 1000, factor) / 1000 : at);
  const days = (is, was) => (is * dayMs(save)) / (was * NINETY.dayMs);
  const secs = (hours, was) => (hours * hourMs(save)) / 1000 / was;
  save.plots.forEach((plot) => {
    if (!plot.crop) return;
    plot.plantedAt = aheadSec(plot.plantedAt, secs(CROPS[plot.crop].growHours, NINETY.grow[plot.crop]));
    plot.spoilsAt = ahead(plot.spoilsAt, days(CROP_SPOIL_DAYS, NINETY.spoilDays));
  });
  ANIMAL_ORDER.forEach((kind) => {
    save[ANIMALS[kind].stateKey].forEach((animal) => {
      const was = NINETY.produce[kind];
      if (was) animal.feedAt = aheadSec(animal.feedAt, secs(ANIMALS[kind].produceHours, was));
      animal.starvesAt = ahead(animal.starvesAt, days(ANIMAL_STARVE_DAYS, NINETY.starveDays));
    });
  });
  save.farmerFedUntil = ahead(save.farmerFedUntil, save.farmerFedUntil > now
    ? days(FARMER_MEAL_DAYS, NINETY.mealDays) : days(FARMER_COLLAPSE_DAYS, NINETY.collapseDays));
}

function updateSpoilage() {
  const now = Date.now();
  let changed = false;
  state.plots.forEach((plot) => {
    if (!plot.crop || plot.rotten) return;
    if (plotProgress(plot) < 1) return;
    if (!Number.isFinite(plot.spoilsAt)) {
      // First tick that sees it ripe starts the countdown.
      plot.spoilsAt = now + cropSpoilMs();
      changed = true;
    } else if (now >= plot.spoilsAt) {
      plot.rotten = true;
      changed = true;
    }
  });
  if (changed) saveState();
}

function updateStarvation() {
  const now = Date.now();
  const lost = [];
  const nowStarving = [];
  let changed = false;

  ANIMAL_ORDER.forEach((kind) => {
    const def = ANIMALS[kind];
    state[def.stateKey] = state[def.stateKey].filter((animal) => {
      if (animal.state !== 'hungry') return true;
      if (!Number.isFinite(animal.starvesAt)) {
        // First tick that sees it hungry starts the countdown.
        animal.starvesAt = now + animalStarveMs();
        changed = true;
        return true;
      }
      if (now >= animal.starvesAt) {
        lost.push(def);
        changed = true;
        return false;
      }
      // One warning per animal, so a neglected barn nags rather than spams.
      if (isStarving(animal) && !animal.starvingWarned) {
        animal.starvingWarned = true;
        nowStarving.push(def);
        changed = true;
      }
      return true;
    });
  });

  if (nowStarving.length > 0) {
    const def = nowStarving[0];
    const rest = nowStarving.length - 1;
    SFX.error();
    showToast(
      `${def.emoji} A ${def.name} is starving — feed it!`
      + (rest > 0 ? ` (and ${rest} more)` : ''),
    );
  }
  if (lost.length > 0) {
    const def = lost[0];
    const rest = lost.length - 1;
    SFX.error();
    showToast(
      `💀 A ${def.name} starved to death!${rest > 0 ? ` (and ${rest} more)` : ''}`
      + ' Feed animals before their bar empties.',
    );
  }
  if (changed) saveState();
}

/* The farmer's own decline, in two steps: exhausted first — a warning that
   costs half of every harvest but leaves the way out open — and only then,
   if they still have not eaten, collapse and the end of the run. */
function updateFarmerHealth() {
  if (state.gameOver || !state.farmer) return;
  const collapseAt = farmerCollapseAt();
  if (collapseAt === null) return;

  if (Date.now() >= collapseAt) {
    endGame();
    return;
  }

  if (!isFarmerTired()) {
    // Back on their feet: both warnings re-arm for next time.
    if (state.farmerWarned || state.farmerCritical) {
      state.farmerWarned = false;
      state.farmerCritical = false;
      saveState();
    }
    return;
  }

  // Whatever is in the bag is there for this, and is not waited to be asked for.
  const had = eatFromBag();
  if (had) {
    SFX.feed();
    showToast(`${had.emoji} At the end of ${farmerPronouns().their} strength, and there was ${had.a} in the bag.`);
    saveState();
    return;
  }

  if (!state.farmerWarned) {
    state.farmerWarned = true;
    SFX.error();
    showToast(
      `😩 The farmer is exhausted — every harvest is halved. Eat within `
      + `${FARMER_COLLAPSE_DAYS} days or ${farmerPronouns().they} will collapse.`,
    );
    saveState();
  } else if (!state.farmerCritical && farmerStamina() <= FARMER_CRITICAL_FRACTION) {
    state.farmerCritical = true;
    SFX.error();
    showToast(`💀 The farmer is about to collapse! Harvest a pumpkin and feed `
      + `${farmerPronouns().them}, now.`);
    saveState();
  }
}

function endGame() {
  state.gameOver = true;
  SFX.error();
  saveState();
  render(); // renderGameOver puts the overlay up
}

function animalProgress(animal, def) {
  if (animal.state !== 'producing' || !Number.isFinite(animal.feedAt)) return 0;
  return clamp01((nowSec() - animal.feedAt) / animalProduceTime(def, animal));
}

function goodPrice(key) {
  return Math.max(1, Math.round(GOODS[key].sellPrice * fetches()));
}
const fetches = () => (1 + 0.10 * upgradeLevel('contacts')) * (state.kept.bench ? 1.05 : 1) * difficulty().price;

// Older save slots, newest first. Kept so bumping SAVE_KEY upgrades a player's
// farm instead of silently starting them over.
/* Only ever this game's own older slots. The 2D game's keys are deliberately
   absent: they sit on the same origin, and adopting one would hand a 3D player
   somebody else's farm. */
const LEGACY_SAVE_KEYS = ['farmLife3dSave_v0'];

// Folds an arbitrary parsed save onto the current shape. A plain
// Object.assign is not enough: it replaces whole sub-objects, so a save
// written before pumpkins or wool existed would leave those counts undefined
// and turn every later addition into NaN.
function migrateSave(parsed) {
  if (!parsed || typeof parsed !== 'object') return freshState();
  const merged = Object.assign(freshState(), parsed);

  merged.inventory = Object.assign(freshState().inventory, parsed.inventory || {});
  merged.stats = Object.assign(freshState().stats, parsed.stats || {});
  Object.keys(merged.inventory).forEach((k) => {
    if (!Number.isFinite(merged.inventory[k])) merged.inventory[k] = 0;
  });
  Object.keys(merged.stats).forEach((k) => {
    if (!Number.isFinite(merged.stats[k])) merged.stats[k] = 0;
  });

  if (!Number.isFinite(merged.coins)) merged.coins = 0;
  merged.compost = Number.isFinite(merged.compost) ? Math.max(0, Math.floor(merged.compost)) : 0;
  if (!Number.isFinite(merged.day) || merged.day < 1) merged.day = 1;
  /* The calendar once ran on wall time, anchored to dayStartedAt, and then on
     ninety-second days, counted in dayElapsedMs. A save with no clock in it is
     one of those: see fromNinetySeconds, below. */
  const oldDays = !CLOCKS[parsed.clock];
  merged.hour = Number.isFinite(parsed.hour) ? Math.min(Math.max(parsed.hour, 0), DAY_HOURS) : FIRST_HOUR;
  if (oldDays) merged.clock = 'quick';
  merged.clockAsked = !oldDays && Boolean(parsed.clockAsked);
  merged.khoniDate = Number.isFinite(parsed.khoniDate) ? parsed.khoniDate : null;
  delete merged.dayStartedAt;
  delete merged.dayElapsedMs;

  // Saves from before plot unlocking have no unlockedPlots and a shorter grid.
  if (!Number.isFinite(merged.unlockedPlots)) merged.unlockedPlots = INITIAL_UNLOCKED_PLOTS;
  merged.unlockedPlots = Math.min(Math.max(Math.floor(merged.unlockedPlots), 1), PLOT_COUNT);

  const plots = Array.isArray(parsed.plots) ? parsed.plots.slice(0, PLOT_COUNT) : [];
  while (plots.length < PLOT_COUNT) plots.push(emptyPlot());
  merged.plots = plots.map((p) => {
    if (!p || typeof p !== 'object') return emptyPlot();
    // Drop anything planted with a crop this build no longer defines.
    if (p.crop && !CROPS[p.crop]) return emptyPlot();
    if (p.crop && !Number.isFinite(p.plantedAt)) return emptyPlot();
    return {
      crop: p.crop ?? null,
      plantedAt: p.plantedAt ?? null,
      spoilsAt: Number.isFinite(p.spoilsAt) ? p.spoilsAt : null,
      rotten: Boolean(p.rotten),
      dug: Boolean(p.crop && p.dug), // compost: see COMPOST
    };
  });

  ANIMAL_ORDER.forEach((kind) => {
    const key = ANIMALS[kind].stateKey;
    const list = Array.isArray(merged[key]) ? merged[key] : [];
    merged[key] = list
      .filter((a) => a && typeof a === 'object')
      .map((a) => ({
        id: Number.isFinite(a.id) ? a.id : 0,
        state: a.state === 'producing' ? 'producing' : 'hungry',
        feedAt: Number.isFinite(a.feedAt) ? Math.min(a.feedAt, nowSec()) : null,
        starvesAt: Number.isFinite(a.starvesAt) ? a.starvesAt : null,
        starvingWarned: Boolean(a.starvingWarned),
        // Dogs only: how long the last kill keeps them on duty.
        // It used to be written down in seconds, sixty to what is now an hour.
        shiftHours: Number.isFinite(a.shiftHours) ? a.shiftHours
          : Number.isFinite(a.shiftTime) ? a.shiftTime / 60 : null,
      }))
      // A producing animal with no feed time would never finish.
      .map((a) => (a.state === 'producing' && a.feedAt === null ? becomeHungry(a) : a));
  });

  /* Which properties have been visited. A plain object of booleans, sieved
     rather than trusted, because it comes out of localStorage like
     everything else here.

     No amnesty for old saves, and that is a deliberate difference from the
     livestock's bedding below. That migration exists because shipping it naively
     would have *taken something away* — a herd with nowhere to live. This
     takes nothing away: the properties are still for sale at the same
     prices, and what is new is a drive that did not exist before, to a
     place that did not exist before. Asking a player who was about to buy
     to go and look at it first is the feature, not a regression. */
  merged.errand = cleanErrand(parsed.errand);
  /* Whoever was here before the story was is not made to begin again: they are
     asked (renderStoryCard). One in which nothing was ever done has it all: and
     nobody having been chosen does not show that, because there was a farm here
     before there was anybody to choose. */
  const begun = parsed.farmer || parsed.onboarded || merged.day > 1 || merged.pasture
    || merged.stats.totalHarvested > 0 || merged.stats.totalCoinsEarned > 0
    || merged.plots.some((p) => p.crop) || Object.values(merged.inventory).some((n) => n > 0)
    || ANIMAL_ORDER.some((kind) => merged[ANIMALS[kind].stateKey].length > 0);
  merged.story = cleanStory(parsed.story) ?? (begun ? null : freshState().story);
  merged.neighbours = cleanNeighbours(parsed.neighbours);
  merged.tales = cleanTales(parsed.tales, merged.neighbours);
  merged.feast = cleanFeast(parsed.feast, merged.day);
  merged.sober = Number.isFinite(parsed.sober) && parsed.sober > 0 ? Math.min(merged.day * DAY_HOURS + 36, parsed.sober) : 0;
  if (!['nose', 'tail'].includes(merged.garaged)) merged.garaged = null;

  merged.seenHomes = {};
  if (parsed.seenHomes && typeof parsed.seenHomes === 'object') {
    for (const key of DREAM_ORDER) {
      if (parsed.seenHomes[key] === true) merged.seenHomes[key] = true;
    }
  }

  /* Somewhere to keep animals, and the one migration rule that matters:
     anybody who already has an animal already has somewhere to keep it.

     This field did not exist before the build that added it, so saves in
     the wild are missing it, and a missing field reads as false — which
     would take the place away from a player mid-game and leave a herd
     standing somewhere they no longer own. Nothing else in the save would
     be wrong; the cows would simply have nowhere to be. So it is granted to
     anyone whose save shows they were using it, which is the same judgement
     the plot migration above makes when it decides a short grid means an
     old save rather than a broken one. New farms, which have no animals,
     start without it and buy it — which is the point of the change. */
  if (typeof parsed.pasture === 'boolean') merged.pasture = parsed.pasture;
  else merged.pasture = ANIMAL_ORDER.some((kind) => merged[ANIMALS[kind].stateKey].length > 0);

  // Re-issue ids so a save with missing or duplicated ones can't collide.
  let nextId = 1;
  ANIMAL_ORDER.forEach((kind) => {
    merged[ANIMALS[kind].stateKey].forEach((a) => { a.id = nextId++; });
  });
  merged.nextAnimalId = nextId;

  const knownAchievements = new Set(ACHIEVEMENTS.map((a) => a.id));
  merged.unlockedAchievements = Array.isArray(parsed.unlockedAchievements)
    ? [...new Set(parsed.unlockedAchievements.filter((id) => knownAchievements.has(id)))]
    : [];

  // Upgrade levels: default anything missing, clamp anything out of range,
  // and drop keys for upgrades this build no longer offers.
  const upgrades = {};
  UPGRADE_ORDER.forEach((key) => {
    const raw = (parsed.upgrades || {})[key];
    const level = Number.isFinite(raw) ? Math.floor(raw) : 0;
    upgrades[key] = Math.min(Math.max(level, 0), UPGRADES[key].maxLevel);
  });
  merged.upgrades = upgrades;

  if (merged.selectedSeed && !CROPS[merged.selectedSeed]) merged.selectedSeed = null;
  // An unknown dream home would leave the goal permanently unclaimable.
  if (!DREAM_HOMES[merged.dreamHome]) merged.dreamHome = null;
  // Saves from before difficulty existed were played on the middle tier.
  if (!DIFFICULTIES[merged.difficulty]) merged.difficulty = DEFAULT_DIFFICULTY;
  // Saves from before the farmer get the picker on their next load.
  if (!FARMERS[merged.farmer]) merged.farmer = null;
  if (!Number.isFinite(merged.farmerFedUntil)) merged.farmerFedUntil = null;
  cleanBought(merged);
  merged.farmerWarned = Boolean(merged.farmerWarned);
  merged.farmerCritical = Boolean(merged.farmerCritical);
  merged.gameOver = Boolean(merged.gameOver);
  /* Saves from before subsidies are treated as already paid up to today —
     otherwise a farm on day 40 would collect a purse of them on load.
     Read from `parsed`, not `merged`: the merge has already filled in the
     fresh-state default of 0, which a real value is indistinguishable from. */
  merged.subsidiesPaid = Number.isFinite(parsed.subsidiesPaid)
    ? Math.max(0, Math.floor(parsed.subsidiesPaid))
    : Math.max(0, merged.day - 1);

  /* Same reasoning as the subsidy: a farm already past the first when hurricanes
     arrived should not be hit by every storm it theoretically lived through. */
  merged.hurricanesSeen = Number.isFinite(parsed.hurricanesSeen)
    ? Math.max(0, Math.floor(parsed.hurricanesSeen))
    : Math.max(0, Math.floor((merged.day - 1) / HURRICANE_DAYS));
  if (!BARNS[merged.barn]) merged.barn = null;
  merged.hurricaneWarned = Boolean(merged.hurricaneWarned);
  merged.musicOn = merged.musicOn !== false;
  merged.natureOn = merged.natureOn !== false;
  merged.volume = Number.isFinite(merged.volume) ? Math.min(Math.max(merged.volume, 0), 1) : 0.7;
  merged.muted = Boolean(merged.muted);
  merged.onboarded = Boolean(merged.onboarded);
  // Saves predating raids get a fresh clock rather than an immediate ambush.
  if (!Number.isFinite(merged.nextWolfRaidAt) || merged.nextWolfRaidAt < Date.now()) {
    merged.nextWolfRaidAt = Date.now() + WOLF_RAID_HOURS[0] * hourMs(merged);
  }
  if (!Number.isFinite(merged.nextPestRaidAt) || merged.nextPestRaidAt < Date.now()) {
    merged.nextPestRaidAt = Date.now() + PEST_RAID_HOURS[0] * hourMs(merged);
  }

  // Saves from before the welcome-back summary have no lastSeenAt; treat those
  // players as having just arrived rather than reporting a bogus absence.
  if (!Number.isFinite(merged.lastSeenAt)) merged.lastSeenAt = Date.now();

  // Without this, loading a save written last night — or importing one from
  // another device — would rot the whole field and starve the barn on arrival.
  shiftPlayClocks(merged, Date.now() - merged.lastSeenAt);
  if (oldDays) fromNinetySeconds(merged, parsed);

  return merged;
}

const BACKUP_SAVE_KEY = `${SAVE_KEY}_backup`;

function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      for (const key of LEGACY_SAVE_KEYS) {
        const legacy = localStorage.getItem(key);
        if (legacy) { raw = legacy; break; }
      }
    }
    if (!raw) return freshState();
    return migrateSave(JSON.parse(raw));
  } catch (e) {
    // A farm is about to be replaced by an empty one, and init() will write
    // that over the top. Keep the original bytes so the progress is still
    // recoverable rather than gone for good.
    if (raw) {
      try {
        localStorage.setItem(BACKUP_SAVE_KEY, raw);
      } catch (ignored) { /* storage full or blocked; nothing more we can do */ }
    }
    return freshState();
  }
}

/* What the shops have sold: only what there is a name for, and no more of it
   than there is room for. */
function cleanBought(save) {
  const sieve = (all, known, most) => Object.fromEntries(Object.keys(known)
    .map((key) => [key, Math.min(most, Math.floor(all?.[key]))]).filter(([, n]) => n > 0));
  save.bag = sieve(save.bag, BAG, BAG_HOLDS);
  save.seedBag = sieve(save.seedBag, CROPS, SEED_BAG_HOLDS);
  const { by, until } = save.quick ?? {};
  save.quick = by > 0 && Number.isFinite(until) ? { by: Math.min(0.3, by), until } : null;
  save.quiet = Number.isFinite(save.quiet) ? Math.floor(save.quiet) : 0;
  save.read = Number.isFinite(save.read) ? save.read : 0;
  save.torch = save.torch === true;
  if (!save.kept || typeof save.kept !== 'object') save.kept = {};
}

/* One of these for the loading above, which runs before the helpers below it
   are there to be called. */
function clampTo01(x) {
  return Math.max(0, Math.min(1, x));
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) {
    // Private-browsing modes and full quotas both reject writes. Losing a
    // save silently is worse than saying so.
    showToast('Could not save progress — storage is unavailable.');
  }
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function nowSec() {
  return Date.now() / 1000;
}

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

let toastTimer = null;
/* Toasts explain what just happened, so they have to stay up long enough to
   actually be read. Time scales with the length of the message — a short
   confirmation clears quickly, an explanation of why an animal was lost
   lingers — and a tap dismisses one early. */
const TOAST_BASE_MS = 2200;
const TOAST_PER_CHAR_MS = 55;
const TOAST_MAX_MS = 8000;

function toastDuration(msg) {
  return Math.min(TOAST_MAX_MS, TOAST_BASE_MS + msg.length * TOAST_PER_CHAR_MS);
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), toastDuration(msg));
}

// "+3 🌾" numbers that drift up from whatever the player just tapped.
function spawnFloatText(text, anchorEl, variant) {
  const layer = document.getElementById('fxLayer');
  if (!layer || !anchorEl || !anchorEl.getBoundingClientRect) return;
  const rect = anchorEl.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;

  const el = document.createElement('div');
  el.className = 'float-text' + (variant ? ` ${variant}` : '');
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + rect.height * 0.4}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1250);
}

/* ------------------------------------------------------------------ */
/* View — the one place the rules are allowed to reach the screen        */
/* ------------------------------------------------------------------ */

/* The rules say *where* in the language of the farm — plot 7, that cow, the
   whole field — and never in the language of the DOM. Everything that draws
   sits behind these four methods, so replacing the flat field with a 3D scene
   means writing another object with the same shape rather than hunting
   element lookups back out of the simulation. */
const View = {
  float(target, text, variant) {
    spawnFloatText(text, resolveTarget(target), variant);
  },
  flash(target) {
    flashRaidTarget(resolveTarget(target));
  },
  /* In the picture it is crows, and a wolf (raiders.js). With another tab open, or
     no picture to be had, it is told as the rest of the page tells things. */
  raid({ attacker, defender, target }) {
    if (farmShown() && window.Farm3DScene?.raid) { window.Farm3DScene.raid({ attacker, defender, target }); return; }
    playRaidFx({ attacker, defender, targetEl: resolveTarget(target) });
  },
  hurricane() {
    playHurricaneFx();
  },
};

/* A farm coordinate to an element, or null when the thing it names is not on
   screen — a raid on the field while the market is open still plays, it just
   plays from the middle of the screen instead of over the plot it took. */
function resolveTarget(target) {
  if (!target) return null;

  if (Number.isFinite(target.plot)) {
    if (activeTab !== 'farm') return null;
    return document.getElementById('plotsGrid').children[target.plot] || null;
  }
  if (target.animal) {
    if (activeTab !== 'animals') return null;
    const { kind, id } = target.animal;
    return document.querySelector(`#${kind}List [data-animal-id="${id}"]`);
  }
  if (target.field) {
    return activeTab === 'farm' ? document.getElementById('plotsGrid') : null;
  }
  if (target.herd) {
    if (activeTab !== 'animals') return null;
    const kind = LIVESTOCK_ORDER.find((k) => state[ANIMALS[k].stateKey].length > 0);
    return kind ? document.getElementById(`${kind}List`) : null;
  }
  if (Number.isFinite(target.good)) {
    return document.getElementById('sellList').children[target.good] || null;
  }
  if (target.dream) return document.getElementById('dreamList');
  return null;
}

/* Feeding is per-animal now: each one eats a specific good. */

function canFeed(def) {
  // A dog eats livestock, so "can feed" means having something to slaughter.
  if (def.eatsLivestock) return DOG_PREY_ORDER.some((k) => state[ANIMALS[k].stateKey].length > 0);
  return (state.inventory[def.feed.good] || 0) >= def.feed.amount;
}

function feedLabel(def) {
  return `Feed (${def.feed.amount} ${GOODS[def.feed.good].emoji})`;
}

/* ------------------------------------------------------------------ */
/* Sound effects (synthesized, no audio files)                          */
/* ------------------------------------------------------------------ */

let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function masterVolume() {
  if (state.muted) return 0;
  return Number.isFinite(state.volume) ? clamp01(state.volume) : 0.7;
}

function playTone(freq, duration, type, volume, delay) {
  const level = volume * masterVolume();
  if (level <= 0.0002) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const startAt = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(level, startAt);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

const SFX = {
  plant: () => playTone(440, 0.08, 'sine', 0.08),
  harvest: () => {
    playTone(660, 0.07, 'sine', 0.1);
    playTone(880, 0.09, 'sine', 0.09, 0.06);
  },
  feed: () => playTone(300, 0.1, 'triangle', 0.08),
  collect: () => {
    playTone(523.25, 0.07, 'sine', 0.1);
    playTone(659.25, 0.07, 'sine', 0.1, 0.07);
    playTone(783.99, 0.1, 'sine', 0.1, 0.14);
  },
  buy: () => playTone(220, 0.12, 'sawtooth', 0.06),
  sell: () => {
    playTone(784, 0.06, 'sine', 0.09);
    playTone(988, 0.09, 'sine', 0.09, 0.05);
  },
  unlockPlot: () => {
    playTone(392, 0.08, 'square', 0.07);
    playTone(523.25, 0.1, 'square', 0.07, 0.08);
  },
  error: () => playTone(140, 0.15, 'sawtooth', 0.07),
  achievement: () => {
    playTone(523.25, 0.1, 'sine', 0.12, 0);
    playTone(659.25, 0.1, 'sine', 0.12, 0.1);
    playTone(783.99, 0.1, 'sine', 0.12, 0.2);
    playTone(1046.5, 0.22, 'sine', 0.14, 0.3);
  },
  click: () => playTone(600, 0.04, 'square', 0.04),
  press: () => playTone(330, 0.05, 'sine', 0.05), // a finger on something, before anything has come of it
};

/* ------------------------------------------------------------------ */
/* Out of doors                                                          */
/* ------------------------------------------------------------------ */

/* What there is to hear is ambience.js's business; what time it is, how loud
   the player likes it and where she is standing is told to it here. */
const LISTEN_MS = 250;
let whereabouts = { home: true, place: 'farm', bell: 0.15 };
/* On foot in her own yard: where there is something to plant, and somebody to plant it. */
/* Said the first time she is at the wheel with two thumbs, after what is in the car. */
const WHEEL_KEY = 'farmLife3dDrove';
function sayWheel() {
  if (!document.body.classList.contains('hand')) return;
  try { if (window.localStorage.getItem(WHEEL_KEY)) return; window.localStorage.setItem(WHEEL_KEY, 'yes'); } catch { return; }
  setTimeout(() => { if (whereabouts.wheel) showToast('Left thumb steers, right thumb goes. Let the wheel be, and it keeps to the road.'); }, 2600);
}

function showWhereabouts() {
  document.body.classList.toggle('at-home', !!whereabouts.home && !whereabouts.wheel);
  document.body.classList.toggle('at-wheel', !!whereabouts.wheel);
  if (whereabouts.wheel) sayWheel();
  // By the beds, which is where a seed is of any use.
  const by = !!whereabouts.home && !whereabouts.wheel && whereabouts.farm === true;
  document.body.classList.toggle('by-beds', by);
  if (!by && document.body.classList.contains('seeds')) openSeeds(false);
}

function outOfDoors() {
  const { sun } = heavenNow();
  return {
    sunAlt: sun.alt,
    rising: sun.az < 180,
    hour: state.hour,
    season: currentSeason(),
    // Snow makes no noise.
    rain: Math.max(currentSeason() === 'winter' ? 0 : whereabouts.rain ?? 0, Math.min(1, stormProximity())),
    place: whereabouts.place, trees: whereabouts.trees,
    bell: whereabouts.bell,
  };
}
function listen() {
  if (document.hidden || state.gameOver) return;
  const volume = state.natureOn ? masterVolume() : 0;
  // A browser will not have a sound out of a page nobody has touched yet.
  Ambience.tick(outOfDoors(), { ms: performance.now(), volume, ctx: touched && volume > 0 ? getAudioCtx() : null });
}

/* ------------------------------------------------------------------ */
/* Background music                                                      */
/* ------------------------------------------------------------------ */

// A slow I-V-vi-IV progression in C. Each entry is [bass, and the triad
// above it], arpeggiated gently — pastoral, and cheap to synthesise.
const MUSIC_CHORDS = [
  [130.81, [261.63, 329.63, 392.00]], // C
  [196.00, [293.66, 392.00, 493.88]], // G
  [220.00, [329.63, 440.00, 523.25]], // Am
  [174.61, [261.63, 349.23, 440.00]], // F
];

const CHORD_MS = 3400;
let musicTimer = null;
let atPiano = false;
let musicStep = 0;

function playChord() {
  if (!state.musicOn || masterVolume() <= 0) return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  const [bass, triad] = MUSIC_CHORDS[musicStep % MUSIC_CHORDS.length];
  musicStep += 1;

  // Music sits well under the effects so it never competes with feedback.
  const level = 0.05;
  playTone(bass, 2.6, 'sine', level * 0.8, 0);
  triad.forEach((freq, i) => playTone(freq, 2.0, 'triangle', level * 0.55, 0.18 * (i + 1)));
}

function startMusic() {
  if (musicTimer !== null) return;
  playChord();
  musicTimer = setInterval(playChord, CHORD_MS);
}

function stopMusic() {
  if (musicTimer === null) return;
  clearInterval(musicTimer);
  musicTimer = null;
}

function syncMusic() {
  if (state.musicOn && !atPiano && !state.muted && masterVolume() > 0) startMusic();
  else stopMusic();
}

// Browsers refuse to start audio before the player interacts with the page,
// so the loop waits for the first real gesture.
let touched = false;
function armMusicOnFirstGesture() {
  const start = () => {
    touched = true;
    syncMusic();
    window.removeEventListener('pointerdown', start);
    window.removeEventListener('keydown', start);
  };
  window.addEventListener('pointerdown', start);
  window.addEventListener('keydown', start);
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                 */
/* ------------------------------------------------------------------ */

let activeTab = 'farm';

/* Where the picture is all there is, another tab is a sheet over it (sheets.css),
   and the farm goes on behind. */
const sheetUp = () => document.body.classList.contains('sheet');
const farmShown = () => activeTab === 'farm' || sheetUp();
const SHEET_SAYS = { animals: 'Animals', market: 'Market', city: 'Farm City', achievements: 'Awards', dream: 'Dream' };
function layTab(settings = false) {
  const up = activeTab !== 'farm' && document.body.classList.contains('whole');
  settings = settings && up && activeTab === 'market';
  if (up !== sheetUp()) pullSheet(0);
  document.body.classList.toggle('sheet', up);
  document.body.classList.toggle('settings', settings);
  document.getElementById('sheetTop').hidden = !up;
  document.getElementById('sheetTitle').textContent = settings ? 'Settings' : SHEET_SAYS[activeTab] ?? '';
  document.getElementById('farmTab').classList.toggle('hidden', activeTab !== 'farm' && !up);
  for (const btn of document.querySelectorAll('.tab-btn')) {
    btn.classList.toggle('active', btn.dataset.tab === activeTab && !settings);
  }
}

function setActiveTab(tab, { settings = false } = {}) {
  const other = tab !== activeTab || settings !== document.body.classList.contains('settings');
  activeTab = tab;
  openMenu(false);
  SFX.click();
  layTab(settings);
  if (other && tab !== 'farm') document.getElementById(`${tab}Tab`).scrollTop = 0;
  if (sheetUp()) armBack();
  document.getElementById('animalsTab').classList.toggle('hidden', tab !== 'animals');
  document.getElementById('marketTab').classList.toggle('hidden', tab !== 'market');
  document.getElementById('cityTab').classList.toggle('hidden', tab !== 'city');
  document.getElementById('achievementsTab').classList.toggle('hidden', tab !== 'achievements');
  document.getElementById('dreamTab').classList.toggle('hidden', tab !== 'dream');
  render();
}

/* ------------------------------------------------------------------ */
/* Endings — the celebration, and the game over                         */
/* ------------------------------------------------------------------ */

const FIREWORK_COUNT = 7;
const FIREWORK_SPARKS = 14;

/* Bursts of sparks outside the window. Every spark animates transform and
   opacity only — anything that repaints would stutter with this many of them
   on screen at once. */
function spawnFireworks() {
  const layer = document.getElementById('endingFireworks');
  layer.innerHTML = '';

  const hues = [45, 12, 340, 200, 280, 100, 25];
  for (let i = 0; i < FIREWORK_COUNT; i += 1) {
    const burst = document.createElement('div');
    burst.className = 'firework';
    burst.style.left = `${8 + Math.random() * 84}%`;
    burst.style.top = `${8 + Math.random() * 46}%`;
    burst.style.animationDelay = `${(Math.random() * 3.2).toFixed(2)}s`;
    burst.style.setProperty('--hue', String(hues[i % hues.length]));

    for (let s = 0; s < FIREWORK_SPARKS; s += 1) {
      const spark = document.createElement('span');
      spark.className = 'spark';
      spark.style.setProperty('--angle', `${(360 / FIREWORK_SPARKS) * s}deg`);
      spark.style.setProperty('--dist', `${26 + Math.random() * 22}px`);
      burst.appendChild(spark);
    }
    layer.appendChild(burst);
  }
}

function statList(el, rows) {
  el.innerHTML = '';
  rows.forEach(([label, value]) => {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    el.appendChild(dt);
    el.appendChild(dd);
  });
}

function runStats() {
  return [
    ['Days farmed', String(state.day)],
    ['Crops harvested', String(state.stats.totalHarvested)],
    ['Coins earned', state.stats.totalCoinsEarned.toLocaleString('en-GB')],
    ['Awards', `${state.unlockedAchievements.length} / ${ACHIEVEMENTS.length}`],
  ];
}

function showEnding(key) {
  const home = DREAM_HOMES[key];
  if (!home) return;

  // The room is dressed differently for a cottage than for a villa.
  document.getElementById('endingScene').className = `ending-scene ${key}`;
  document.getElementById('endingFeature').textContent = key === 'villa' ? '🕯️' : '🔥';
  document.getElementById('endingFarmer').textContent = FARMERS[state.farmer]?.emoji || '👩‍🌾';

  document.getElementById('endingTitle').textContent = `${home.emoji} Home at last!`;
  document.getElementById('endingBlurb').textContent =
    `You farmed your way to the ${home.name}. Feet up, fireworks over the fields `
    + 'you cleared — the whole point of every seed you ever planted.';
  statList(document.getElementById('endingStats'), runStats());

  spawnFireworks();
  document.getElementById('endingOverlay').classList.remove('hidden');
  document.getElementById('endingCloseBtn').focus();
}

function closeEnding() {
  document.getElementById('endingOverlay').classList.add('hidden');
  // Do not leave dozens of sparks animating behind a hidden overlay.
  document.getElementById('endingFireworks').innerHTML = '';
}

/* Keeps the overlay in step with the save, so a reload after a collapse comes
   back to the same screen rather than a farm that cannot be played. */
function renderGameOver() {
  const overlay = document.getElementById('gameOverOverlay');
  if (state.gameOver) {
    if (overlay.classList.contains('hidden')) showGameOver();
  } else {
    overlay.classList.add('hidden');
  }
}

function showGameOver() {
  const { them } = farmerPronouns();
  document.getElementById('gameOverText').textContent =
    `Nobody fed ${them}. With no one left to work the fields the farm goes quiet — `
    + 'the crops rot where they stand and the animals wander off.';
  statList(document.getElementById('gameOverStats'), runStats());
  document.getElementById('gameOverOverlay').classList.remove('hidden');
  document.getElementById('restartBtn').focus();
}

/* Wiping a farm is the most destructive thing in the game and there is no
   undo, so the prompt spells out what is on the table rather than asking an
   abstract "are you sure". After a collapse there is nothing left to lose and
   the wording says so instead. */
function restartGame() {
  const tier = DIFFICULTIES[state.difficulty];
  const lost = [
    `Day ${state.day}`,
    `${state.coins.toLocaleString('en-GB')} coins`,
    `${state.unlockedPlots} plots`,
    `${state.unlockedAchievements.length} of ${ACHIEVEMENTS.length} awards`,
  ];
  if (state.dreamHome) lost.push(`the ${DREAM_HOMES[state.dreamHome].name}`);

  const message = state.gameOver
    ? 'Start a new farm?\n\nThis clears the farm you just lost and begins '
      + `again with ${tier.startCoins} coins.`
    : `Give up this farm and start again?\n\nYou will lose:\n  ${lost.join('\n  ')}\n\n`
      + `You will begin again on ${tier.name} with ${tier.startCoins} coins. `
      + 'This cannot be undone.';

  if (!window.confirm(message)) return;

  /* Keep the tier they were playing. Someone who just lost a farm on Hard is
     asking for another farm, not an easier game — and the picker still comes
     up, so changing tier is one tap away if that is what they meant. */
  const key = state.difficulty;
  state = freshState();
  helping = null;
  state.difficulty = key;
  state.coins = DIFFICULTIES[key].startCoins;
  saveState();
  document.getElementById('gameOverOverlay').classList.add('hidden');
  closeEnding();
  setActiveTab('farm');
  showToast('A fresh field, and a new farmer. Good luck!');
}

/* ------------------------------------------------------------------ */
/* How to play                                                          */
/* ------------------------------------------------------------------ */

/* Built from the same constants the game runs on, so the rules on screen can
   never drift away from the rules being enforced. */
function helpSections() {
  const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  // Effective, not nominal: the active tier stretches or shortens every clock.
  const inDays = (ms) => {
    const n = Math.round((ms / dayMs()) * 10) / 10;
    return n < 1 ? `${Math.round(n * DAY_HOURS)} hours` : days(n);
  };
  const tier = difficulty();
  const mealGood = GOODS[FARMER_MEAL.good];
  const meal = `${FARMER_MEAL.amount} ${mealGood.emoji} `
    + `${mealGood.name.toLowerCase()}${FARMER_MEAL.amount === 1 ? '' : 's'}`;

  return [
    {
      emoji: '👣', title: 'Getting about',
      lines: COARSE?.matches ? [
        'Put your left thumb down anywhere on the left and push: a little is a stroll, all of it a walk, past the '
        + 'edge a run. Push on up to the mark and let go, and she keeps going by herself.',
        'Or touch where you want to go. Touch a bed, an animal, a bench, a door or somebody, and she goes and sees to it; '
        + 'touch a place on the map, and she goes there. Touch her, and she stops.',
        'Drag anywhere else to look round, and pinch to look closer.',
        'At the wheel the left thumb steers and the right one goes and stops. Left alone the car keeps to its side of the road; turn the '
        + 'wheel for a corner and it goes round that one, or in at your own gate. Push on up off Go, and it keeps going by itself.',
        'The large button under your right thumb is whatever there is to do where she stands. Hold it until its ring is '
        + 'full and she does all of them: every ripe bed, or every empty one, or everything that is hungry.',
      ] : [
        'The arrow keys or W A S D walk; drag to look round, and turn the wheel to look closer. Or click where you want to go.',
        'Whatever there is to do where she stands is on the button, and on the space bar. Hold either of them and she does '
        + 'all of them: every ripe bed, or every empty one, or everything that is hungry.',
        'F fills the screen with the farm, and M opens the menu there.',
      ],
    },
    {
      emoji: tier.emoji, title: `Difficulty: ${tier.name}`,
      lines: [
        tier.blurb,
        'The tier sets what produce fetches, how long the farm waits before '
        + 'neglect costs you, how often raids land, and how much the daily '
        + 'subsidy is worth. Both dream homes cost the same on every tier, so '
        + 'the difference shows up as how long the run takes.',
        'Change it any time under Market → Difficulty. Every number in this '
        + 'guide is the one your current tier is actually enforcing.',
      ],
    },
    {
      emoji: '🎯', title: 'The point of it all',
      lines: [
        'Grow crops, sell what you produce, and build the farm up until you can '
        + 'afford a dream home. That is the finish line — everything else feeds into it.',
        `The two goals live in the Dream tab: a ${DREAM_HOMES.house.name} for `
        + `${DREAM_HOMES.house.cost.toLocaleString('en-GB')}💰 or a `
        + `${DREAM_HOMES.villa.name} for ${DREAM_HOMES.villa.cost.toLocaleString('en-GB')}💰. `
        + 'Buying one puts the other out of reach for good, so it is one or the other.',
      ],
    },
    {
      emoji: FARMERS[state.farmer]?.emoji || '👩‍🌾', title: 'You, the farmer',
      lines: [
        'You do every job here: planting, harvesting, feeding, milking. And you eat.',
        `A meal of ${meal} keeps you working for ${inDays(farmerMealMs())}. `
        + 'Let the energy bar empty and you are exhausted — every harvest is halved '
        + 'until you eat again. It never drops to nothing, so you can always harvest '
        + 'your way back to a meal.',
        `Exhaustion is a warning, not the end. Ignore it for ${inDays(farmerCollapseMs())} `
        + 'and the farmer collapses — that is game over, and the only way on is a new '
        + 'farm or a loaded save. The bar counts down to it once exhaustion sets in.',
        'Your choice of farmer can be changed any time under Market → Farmer.',
      ],
    },
    {
      emoji: '🌾', title: 'Crops',
      lines: [
        'Pick a seed, then tap an empty plot to plant it. Seeds cost coins up front '
        + 'and the crop sells for more than it cost, so every cycle is a profit.',
        `The farmer does the work, so a tap sends ${farmerPronouns().them} to that `
        + `plot and the job happens when ${farmerPronouns().they} arrives. Tap several `
        + `and ${farmerPronouns().they} works them in turn — the tile `
        + `${farmerPronouns().they} is on the way to stays lit while `
        + `${farmerPronouns().they} crosses the yard.`,
        'What grows quickly fetches little, from wheat, ready in no time, to '
        + `aubergines, slow and worth the most (${CROP_ORDER.map((k) => `${CROPS[k].emoji} `
          + hoursText(CROPS[k].growHours)).join(', ')}). The bar on each plot shows how far along it is.`,
        `Eight of the ${PLOT_COUNT} plots start locked. Unlock the rest one at a time `
        + 'with coins, each a little dearer than the last.',
      ],
    },
    {
      emoji: '🥀', title: 'Crops go off',
      lines: [
        `Once a crop is ripe you have ${inDays(cropSpoilMs())} to harvest it. The plot's `
        + 'bar switches from growth to freshness and drains; in the last stretch it '
        + 'turns red with an ⏳.',
        'Leave it too long and it rots. A rotten plot yields nothing and has to be '
        + 'tapped to clear before you can plant again.',
        'Closing the game never costs you a harvest: see “Time, and being away”.',
      ],
    },
    {
      emoji: '🐄', title: 'Animals and produce',
      lines: [
        'Buy cows, chickens, sheep and pigs from the Animals tab. Each eats its own crop, '
        + 'and the better the produce the dearer the feed — a chicken eats wheat and '
        + 'lays eggs, a cow eats corn and gives milk, a sheep eats carrots and gives wool.',
        'A pig eats greens and gives compost, which is not for sale. A bucket of it goes '
        + 'into each bed you sow for as long as there is any, and that bed is ready a '
        + 'quarter sooner.',
        'Feed one to start it producing, then collect when the timer fills. Every '
        + 'cycle returns more than the feed cost.',
        `Feeding and collecting send ${farmerPronouns().them} across the yard to `
        + 'the animal, the same as tending a crop — tap here, watch there.',
        'An animal you no longer want can be sold back for half its base price. '
        + 'Selling asks first, since buying a replacement costs more than the refund.',
      ],
    },
    {
      emoji: '💀', title: 'Animals get hungry',
      lines: [
        `An animal left hungry for ${inDays(animalStarveMs())} starves and is gone. `
        + 'Its bar counts down to that, and the card turns red with a pulsing '
        + '"Starving!" for the last stretch.',
        'A starving animal can still be sold, so it is never a total loss. And '
        + 'like a crop, none is ever lost while the game is closed.',
      ],
    },
    {
      emoji: '🐕', title: 'Guardians',
      lines: [
        'Wolves take livestock and crows eat planted crops. A fed dog turns wolves '
        + 'away; a fed cat keeps the crows off.',
        `Each guardian on duty covers ${GUARD_CAPACITY} of its charges — animals for a `
        + `dog, planted plots for a cat — so the guard has to grow with the farm. Cover `
        + 'only part of it and you turn away only that share of raids.',
        'A cat eats milk. A dog eats meat: feeding one means slaughtering an animal, '
        + `and the bigger the animal the longer the watch (${DOG_PREY_ORDER
          .map((k) => `${ANIMALS[k].emoji} ${hoursText(DOG_PREY[k].shiftHours)}`).join(', ')}).`,
        'Raids play out on screen: crows sweep in over the field, a wolf comes for '
        + 'the pens, and a guardian on duty runs them off in front of you. What was '
        + 'taken flashes where it stood.',
        'The Animals tab tells you how much of the farm is currently covered.',
      ],
    },
    {
      emoji: '🌪️', title: 'Hurricanes',
      lines: [
        `Every ${HURRICANE_WEEKS} weeks a hurricane crosses the farm — the first on `
        + `day ${HURRICANE_DAYS + 1}, then every ${HURRICANE_DAYS} days after that. `
        + `The forecast in the Market counts down to it and warns you `
        + `${HURRICANE_WARNING_DAYS} days out.`,
        'Every crop in the ground is flattened. Nothing protects a field — no '
        + 'barn, no upgrade, no guardian — so the only defence there is to harvest '
        + 'before it lands and plant again afterwards.',
        'Coins are the one thing a storm can never take. Whatever else it costs '
        + 'you, there is always money for seed — and the day\u2019s subsidy still '
        + 'comes, so the relief cheque arrives with the wind.',
        `A ${BARNS.small.name} (${BARNS.small.cost.toLocaleString('en-GB')}💰) shelters `
        + `${BARNS.small.capacity} animals and nothing else — it is stalls, not storage, `
        + 'so whatever you have harvested still blows away.',
        `A ${BARNS.large.name} (${BARNS.large.cost.toLocaleString('en-GB')}💰) shelters `
        + `${BARNS.large.capacity} animals and keeps your stores as well: every crop, `
        + 'every bottle of milk, every egg you have not yet sold survives the storm. '
        + 'Owning the small one counts towards the large, so upgrading only costs the '
        + 'difference. Animals that do not fit are lost, dearest sheltered first.',
        'The economics are worth being honest about. A thirty-animal herd costs a '
        + 'little under 9,000 to replace, so the 30,000 Large Barn does not pay for '
        + 'itself on livestock alone until the fourth storm. What tips it is the '
        + 'loft: a full barn of unsold produce is worth hundreds on its own, and '
        + 'not having to clear your stores before every storm is worth more again. '
        + 'The 10,000 Small Barn is half a Country House and buys you only the '
        + 'animals — take it if the herd is what you care about.',
        'The cheap defence costs nothing at all: sell everything and empty the '
        + 'field before the day arrives, and a hurricane finds nothing to take. A '
        + 'barn is what you buy to stop having to.',
      ],
    },
    {
      emoji: '🛒', title: 'Market',
      lines: [
        'What the farm makes is sold at the bazaar in Khoni, which pays a quarter more than '
        + 'the buyer who comes to the gate, and three quarters more for one thing a day. '
        + `It is open from ${opensAt('bazaar')} to ${shutsAt('bazaar')}.`,
        `Load up at the storehouse and ${farmerPronouns().they} can carry ${ARMFUL} things there, the `
        + 'dearest first. Or take the car: everything in the store goes on the roof, and you '
        + 'can sell it at any stall if the car is parked near by. A green mark on the map '
        + 'shows the way.',
        'If you would rather not go, the Market tab sells to the buyer at the gate. Prices '
        + 'only change if you buy Market Contacts.',
        'The market village out of town sells barns, and buying one means driving there, '
        + `between ${opensAt('market')} and ${clockText(OPENING.market.to)}.`,
      ],
    },
    {
      emoji: '🏡', title: 'Khoni',
      lines: [
        'Home is number 7, St. Nino Street, in Khoni: the house with the red roof. '
        + 'Up the drive is the garage, where the stores are. The grapes hang on the left '
        + 'of it, and the way to the beds is through under them. The long house on the '
        + 'right is where the pig, the cows and the hens live; the sheep have a fold by the beds. '
        + 'The gates open for you.',
        'Whatever you ask for on the Farm and Animals tabs is seen to in the yard, so '
        + 'if you are out it waits until you are back.',
        'Along the main road you can go in at the baker’s, for khachapuri, for coffee, for cakes, at the '
        + 'butcher’s, down to the wine and at the general shop. They keep hours, and whoever is behind '
        + 'the counter has a list. After dark a torch from the general shop lights the road before you.',
        'The rest of the town is there to be walked round. The highway north goes out '
        + 'to the market and to Farm City. The minibus stops at the bazaar, at the bus station and '
        + 'at the corner of St. Nino Street: wave for it, and say where to.',
      ],
    },
    {
      emoji: '🏙️', title: 'Farm City',
      lines: [
        'Out of Khoni by the highway and on past the old orchard, at the end of the '
        + 'longest drive on the map, is a town, Farm City, whose Hardware & Feed sells the tools over its counter. Going is optional; the whole game '
        + 'can be farmed without ever driving up there.',
        `${UPGRADE_ORDER.length} permanent upgrades give late-game coins somewhere to go: `
        + 'faster crops, faster animals, bigger harvests, better prices, a tractor '
        + 'that gets you round the farm quicker and pesticide that keeps a ripe crop '
        + 'standing longer. Three levels each, and every one of them is bought in '
        + 'Farm City rather than at the market.',
        'Every shop on High Street can be walked into: go up to its door and walk on '
        + 'in, or use the prompt. Walk back out through the door to leave. They keep '
        + 'hours, and the door says when it will be open.',
        'Up to the counter, the button shows what there is: what it costs, and what it does. '
        + 'A loaf, a coffee, seed by the bag, something for the animals. What is not used there '
        + 'goes in your bag, and food from the bag is eaten by itself before you drop. What is not food '
        + 'is a present: go and see one of the neighbours with it.',
      ],
    },
    {
      emoji: '🏆', title: 'Awards',
      lines: [
        `${ACHIEVEMENTS.length} achievements covering harvesting, livestock, expansion `
        + 'and wealth. Each pays a one-off coin bonus the moment you earn it.',
      ],
    },
    {
      emoji: '🌗', title: 'Time, and being away',
      lines: [
        'A day has twenty-four hours, and the farm goes by them: crops, animals, '
        + 'hunger and raids are all counted in hours on the clock at the top. How '
        + 'long an hour takes is up to you, under Market → The clock, and you can '
        + 'change it whenever you like without losing anything.',
        `${CLOCKS.quick.emoji} ${CLOCKS.quick.name}: a full day passes every 24 minutes of `
        + 'play, and it stops when you close the game. Crops and animals carry on '
        + 'by themselves while you are away — come back and a summary tells you '
        + 'what finished — but hunger, spoilage and raids all wait for you.',
        `${CLOCKS.khoni.emoji} ${CLOCKS.khoni.name}: the time and the date in Khoni at this `
        + 'moment, whatever they are where you sit. It does not stop. A neighbour '
        + 'looks in while you are gone, so nothing dies or rots without you, but '
        + 'you may find a farmer and a herd that badly want feeding.',
        'Shops shut at night, and the bazaar in Khoni packs up at '
        + `${clockText(OPENING.bazaar.to)}. On the quick clock the farmer can go to bed from `
        + `${clockText(BED_FROM)}: 🛏️ Sleep, next to Eat on the Farm tab, when `
        + `${farmerPronouns().they} is at home. The farm gets older by as many hours, and nothing `
        + 'dies or rots before breakfast.',
        `Every day the farm keeps going, a government subsidy of ${subsidyAmount()}\uD83D\uDCB0 `
        + 'arrives, the first on day 2. Stay away on Khoni\u2019s own time and there is '
        + 'one waiting, however long it was. Steady but small either way: enough to stop a '
        + 'struggling farm stalling out, nowhere near enough to live on.',
      ],
    },
    {
      emoji: '🖼️', title: 'How it looks',
      lines: [
        'The game looks at what your device has to draw with and picks one of four '
        + 'levels of picture, then draws a little less finely if it falls behind. '
        + 'You can pick for yourself under Market → The picture: lower if it is '
        + 'slow or warm in the hand, higher if you have a strong graphics card.',
        'Under it is how smoothly it moves: sixty pictures a second for a quick device, or twenty and fewer dots, which is easy on the battery.',
        '“How is it running?”, below that, says how fast it is going on yours.',
      ],
    },
    {
      emoji: '💾', title: 'Saving',
      lines: [
        'Progress saves automatically to this browser. Because that is per-browser, '
        + 'Market → Save Data can download a save file and load it back — useful for '
        + 'moving between devices or keeping a backup.',
        'Market → Start Over throws the whole farm away and begins again with just '
        + 'the opening purse, keeping the tier you are playing. It asks first and '
        + 'lists what you are giving up, because there is no undo — download a save '
        + 'beforehand if you might want the farm back.',
      ],
    },
  ];
}

function renderHelp() {
  const body = document.getElementById('helpBody');
  body.innerHTML = '';
  helpSections().forEach((section) => {
    const wrap = document.createElement('section');
    wrap.className = 'help-section';

    const heading = document.createElement('h3');
    heading.innerHTML = `<span aria-hidden="true">${section.emoji}</span> `;
    heading.appendChild(document.createTextNode(section.title));
    wrap.appendChild(heading);

    section.lines.forEach((line) => {
      const p = document.createElement('p');
      // Over the farm those have a sheet of their own.
      p.textContent = document.body.classList.contains('whole') ? line.replace(/Market → (?=Farmer|Difficulty|The clock|The picture|Save Data|Start Over)/g, 'Settings → ') : line;
      wrap.appendChild(p);
    });
    body.appendChild(wrap);
  });
}

function openHelp() {
  renderHelp();
  document.getElementById('helpPanel').classList.remove('hidden');
  document.getElementById('helpCloseBtn').focus();
  SFX.click();
}

function closeHelp() {
  document.getElementById('helpPanel').classList.add('hidden');
  document.getElementById('helpBtn').focus();
}

/* ------------------------------------------------------------------ */
/* The farmer                                                           */
/* ------------------------------------------------------------------ */

/* Shown over everything on the very first run — the farm has to belong to
   somebody before any of it means anything. Over the bus station, that is, where
   it begins: until that can be drawn, a picture of it. */
const DOOR = { chosen: 0, ready: false };
/* Whoever chooses before the garden is up is kept at the door until it is: the
   page behind it is not what they came for. Not for ever, should it never come. */
const DOOR_WAITS = 12_000;
const atDoor = () => !state.gameOver && (!state.farmer || (!DOOR.ready && Date.now() - DOOR.chosen < DOOR_WAITS));
function renderFarmerPicker() {
  const picker = document.getElementById('farmerPicker');
  const needed = atDoor();
  picker.classList.toggle('hidden', !needed);
  picker.classList.toggle('waiting', needed && !!state.farmer);
  document.body.classList.toggle('at-door', needed);
  if (!needed) return;
  // A farm from before there was anybody to choose is where it always was.
  if (!onStory()) {
    document.getElementById('doorWhere').textContent = '7 St. Nino Street, Khoni';
    document.getElementById('doorWait').textContent = 'Opening the garden…';
  }

  renderDifficultyChoice('pickerDifficulty');
  renderClockChoice('pickerClock');

  const options = document.getElementById('farmerPickerOptions');
  if (options.children.length === FARMER_ORDER.length) return;

  options.innerHTML = '';
  FARMER_ORDER.forEach((key) => {
    const farmer = FARMERS[key];
    const btn = document.createElement('button');
    btn.className = 'farmer-option';
    btn.setAttribute('aria-label', farmer.label);
    btn.innerHTML = `<img class="farmer-option-face" src="door/${key}.webp" alt="" width="132" height="132">`;
    const label = document.createElement('span');
    label.className = 'farmer-option-label';
    label.textContent = farmer.label;
    btn.appendChild(label);
    btn.onclick = () => chooseFarmer(key);
    options.appendChild(btn);
  });
}

function chooseFarmer(key) {
  if (!FARMERS[key]) return;
  const first = !state.farmer;
  state.farmer = key;
  // Nobody starts a day's work on an empty stomach.
  if (first) {
    state.farmerFedUntil = Date.now() + farmerMealMs();
    state.clockAsked = true; // it was on the same screen
    DOOR.chosen = Date.now();
    catchTheBus();
  }
  SFX.buy();
  showToast(`${FARMERS[key].emoji} ${!first ? 'Farmer changed.' : onStory() ? 'Welcome to Khoni!' : 'Welcome to the farm!'}`);
  saveState();
  render();
}

function renderFarmer() {
  const farmer = FARMERS[state.farmer];
  if (!farmer) return;

  document.getElementById('farmerAvatar').textContent = farmer.emoji;

  const energy = farmerEnergy();
  const tired = isFarmerTired();
  const strip = document.getElementById('farmerStrip');
  strip.classList.toggle('tired', tired);

  /* Once exhausted the bar stops reporting energy and starts reporting how
     long there is before the farmer collapses — by then that is the number
     that matters. */
  const stamina = farmerStamina();
  const critical = tired && stamina <= FARMER_CRITICAL_FRACTION;
  strip.classList.toggle('critical', critical);

  const stateEl = document.getElementById('farmerState');
  stateEl.textContent = critical
    ? '💀 About to collapse — eat now!'
    : tired ? '😩 Exhausted — harvests halved, eat soon'
      : energy <= 0.25 ? '🥱 Getting hungry' : '💪 Well fed';

  const percent = Math.round((tired ? stamina : energy) * 100);
  const fill = document.getElementById('farmerEnergyFill');
  fill.style.width = `${percent}%`;
  const bar = document.getElementById('farmerEnergy');
  bar.setAttribute('aria-valuenow', String(percent));
  bar.setAttribute('aria-label', tired ? 'Time before the farmer collapses' : 'Farmer energy');

  const btn = document.getElementById('farmerFeedBtn');
  const full = energy >= FARMER_FULL_FRACTION;
  const has = BAG[snack()];
  btn.textContent = full
    ? 'Well fed'
    : `Eat (${has ? `1 ${has.emoji}` : `${FARMER_MEAL.amount} ${GOODS[FARMER_MEAL.good].emoji}`})`;
  btn.disabled = full || !(has || canFeedFarmer());
  btn.classList.toggle('full', full);
  btn.setAttribute(
    'aria-label',
    `Feed the farmer ${has ? `the ${has.name} in the bag` : `${FARMER_MEAL.amount} ${GOODS[FARMER_MEAL.good].name}`}`,
  );
  btn.onclick = feedFarmer;

  const bed = document.getElementById('sleepBtn');
  // Not twice: beside her bed the button that does things says it.
  bed.hidden = !canSleep() || promptTarget?.type === 'bed';
  strip.classList.toggle('bedtime', !bed.hidden);
  const there = whereabouts.home || !(whereabouts.town || whereabouts.place === 'khoni') || !!whereabouts.wheel;
  bed.textContent = there ? '🛏️ Sleep' : '🛏️ Home to bed';
  bed.setAttribute('aria-label', there ? 'Sleep until morning' : 'Home to bed, and sleep until morning');
  bed.onclick = sleepUntilMorning;
}

function feedFarmer() {
  if (farmerEnergy() >= FARMER_FULL_FRACTION) return;
  const had = eatFromBag();
  if (had) {
    SFX.feed();
    showToast(`${had.emoji} One ${had.name} out of the bag, and up again.`);
    saveState();
    render();
    return;
  }
  if (!canFeedFarmer()) {
    SFX.error();
    const good = GOODS[FARMER_MEAL.good];
    showToast(`The farmer needs ${FARMER_MEAL.amount} ${good.name} `
      + `to keep ${farmerPronouns().them} going!`);
    return;
  }
  state.inventory[FARMER_MEAL.good] -= FARMER_MEAL.amount;
  state.farmerFedUntil = Date.now() + farmerMealMs() * (state.kept.spice >= state.day ? 1.25 : 1); // with Nargiza's mixture in it
  state.farmerWarned = false;
  state.farmerCritical = false;
  SFX.feed();
  showToast(`${FARMERS[state.farmer].emoji} Back to full strength!`);
  saveState();
  render();
}

// Lets a mis-tap on the first screen be undone, from Market -> Farmer.
/* Three cards, one per tier, in both the first-run picker and the market. The
   picker copy stays put when a tier is chosen — only the farmer buttons close
   the dialog, so difficulty is settled before the game starts. */
/* The forecast is the whole reason a barn is worth buying before a storm
   rather than after one, so it states the date, the gap, and how much of the
   herd is currently standing out in it. */
function renderBarnForecast() {
  const el = document.getElementById('barnForecast');
  if (!el) return;
  const away = daysToHurricane();
  const herd = herdSize();
  const exposed = Math.max(0, herd - barnCapacity());

  const when = away === 0
    ? 'A hurricane is due right now.'
    : `Next hurricane: day ${nextHurricaneDay()}, ${away} ${away === 1 ? 'day' : 'days'} away.`;
  const cover = state.barn
    ? `${BARNS[state.barn].name}: ${Math.min(herd, barnCapacity())} of ${herd} animals sheltered.`
    : `No barn — all ${herd} of your animals are out in it.`;
  const held = Object.values(state.inventory).reduce((n, v) => n + v, 0);
  const stores = barnStoresProduce()
    ? 'Your stores are under cover.'
    : `Your ${held} stored ${held === 1 ? 'item' : 'items'} will blow away — only the `
      + `${BARNS.large.name} keeps a harvest.`;
  const crops = 'Crops in the ground are always lost; no barn protects a field.';

  el.textContent = `${when} ${herd === 0 ? 'No animals to shelter.' : cover} ${stores} ${crops}`;
  el.classList.toggle('warning', exposed > 0 && away <= HURRICANE_WARNING_DAYS);
}

function renderBarns() {
  const list = document.getElementById('barnList');
  if (!list) return;
  if (list.children.length !== BARN_ORDER.length) {
    list.innerHTML = '';
    BARN_ORDER.forEach(() => list.appendChild(document.createElement('div')));
  }

  BARN_ORDER.forEach((key, i) => {
    const barn = BARNS[key];
    const card = list.children[i];
    const owned = state.barn === key;
    const outgrown = Boolean(BARNS[state.barn]) && BARNS[state.barn].capacity > barn.capacity;
    const price = barnPrice(key);
    const affordable = !owned && !outgrown && state.coins >= price;
    const status = owned ? 'owned' : outgrown ? 'outgrown' : affordable ? 'ready' : 'saving';
    /* marketOpen is part of the signature because the button's own text and
       disabled state now depend on it. Left out, the card kept whatever it
       was first drawn as: arriving at the market changed nothing she could
       see, because the only thing that would have redrawn the card was a
       change of status or price, and driving there changes neither. */
    const sig = `${status}:${price}:${marketOpen}:${isOpen('market')}`;

    if (card.dataset.sig !== sig) {
      card.className = `barn-card ${status}`;
      card.innerHTML = '';

      const head = document.createElement('div');
      head.className = 'barn-head';
      head.textContent = `${barn.emoji} ${barn.name}`;
      card.appendChild(head);

      const cap = document.createElement('div');
      cap.className = 'barn-capacity';
      cap.textContent = `Shelters ${barn.capacity} animals`;
      card.appendChild(cap);

      const blurb = document.createElement('div');
      blurb.className = 'barn-blurb';
      blurb.textContent = barn.blurb;
      card.appendChild(blurb);

      const btn = document.createElement('button');
      btn.className = 'barn-btn';
      if (owned) {
        btn.textContent = '✅ Built';
        btn.disabled = true;
      } else if (outgrown) {
        btn.textContent = 'Already out-built';
        btn.disabled = true;
      } else {
        const upgrade = price !== barn.cost;
        btn.textContent = marketServes()
          ? `${upgrade ? 'Upgrade' : 'Build'} (${price.toLocaleString('en-GB')}💰)`
          : `${marketShutShort()} · ${price.toLocaleString('en-GB')}💰`;
        btn.disabled = !marketServes() || !affordable;
        btn.onclick = () => buyBarn(key);
      }
      card.appendChild(btn);
      card.dataset.sig = sig;
    }
  });
}

function renderDifficultyChoice(containerId) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  if (wrap.children.length !== DIFFICULTY_ORDER.length) {
    wrap.innerHTML = '';
    DIFFICULTY_ORDER.forEach(() => wrap.appendChild(document.createElement('button')));
  }
  const compact = wrap.classList.contains('compact');

  DIFFICULTY_ORDER.forEach((key, i) => {
    const tier = DIFFICULTIES[key];
    const active = state.difficulty === key;
    const btn = wrap.children[i];
    const sig = `${key}:${active}:${compact}`;
    if (btn.dataset.sig !== sig) {
      btn.className = `difficulty-btn${active ? ' active' : ''}`;
      btn.setAttribute('aria-pressed', String(active));
      btn.setAttribute('aria-label', `${tier.name} difficulty`);
      btn.innerHTML = '';

      const head = document.createElement('span');
      head.className = 'difficulty-name';
      head.textContent = `${tier.emoji} ${tier.name}`;
      btn.appendChild(head);

      if (!compact) {
        const blurb = document.createElement('span');
        blurb.className = 'difficulty-blurb';
        blurb.textContent = tier.blurb;
        btn.appendChild(blurb);

        const facts = document.createElement('span');
        facts.className = 'difficulty-facts';
        facts.textContent = [
          `Prices ${tier.price === 1 ? 'standard' : `${tier.price > 1 ? '+' : ''}${Math.round((tier.price - 1) * 100)}%`}`,
          `clocks ${tier.patience === 1 ? 'standard' : `x${tier.patience}`}`,
          `raids ${tier.raidGap === 1 ? 'standard' : (tier.raidGap > 1 ? 'rarer' : 'more often')}`,
          `subsidy ${Math.round(SUBSIDY_AMOUNT * tier.subsidy)}\uD83D\uDCB0`,
        ].join(' \u00b7 ');
        btn.appendChild(facts);
      }
      btn.dataset.sig = sig;
    }
    btn.onclick = () => setDifficulty(key);
  });
}

/* Deadlines are stored as absolute times against the window that was in force
   when they were set, so changing tier mid-run would leave every bar reading
   against the wrong scale — a half-full crop jumping to a quarter without
   anything having happened to it. Rescale so the fraction shown survives the
   change, which is the thing the player is actually watching. */
function rescaleDeadlines(factor) {
  if (!Number.isFinite(factor) || factor === 1) return;
  const now = Date.now();
  const shift = (at) => now + (at - now) * factor;
  state.plots.forEach((plot) => {
    if (Number.isFinite(plot.spoilsAt)) plot.spoilsAt = shift(plot.spoilsAt);
  });
  ANIMAL_ORDER.forEach((kind) => {
    state[ANIMALS[kind].stateKey].forEach((animal) => {
      if (Number.isFinite(animal.starvesAt)) animal.starvesAt = shift(animal.starvesAt);
    });
  });
  if (Number.isFinite(state.farmerFedUntil)) state.farmerFedUntil = shift(state.farmerFedUntil);
}

/* The two clocks, wherever they are offered: the first screen, the Market tab,
   and the card an old save gets once. */
function renderClockChoice(containerId) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  if (wrap.children.length !== CLOCK_ORDER.length) {
    wrap.innerHTML = '';
    CLOCK_ORDER.forEach((key) => {
      const btn = document.createElement('button');
      btn.className = 'difficulty-btn';
      btn.dataset.clock = key;
      for (const [cls, text] of [
        ['difficulty-name', `${CLOCKS[key].emoji} ${CLOCKS[key].name}`],
        ['difficulty-blurb', CLOCKS[key].blurb],
      ]) {
        const span = document.createElement('span');
        span.className = cls;
        span.textContent = text;
        btn.appendChild(span);
      }
      btn.onclick = () => setClock(key);
      wrap.appendChild(btn);
    });
  }
  // On the card nothing is chosen yet, and neither button says it is.
  const asking = wrap.id === 'clockCardChoice';
  CLOCK_ORDER.forEach((key, i) => {
    const on = !asking && state.clock === key;
    wrap.children[i].classList.toggle('active', on);
    wrap.children[i].setAttribute('aria-pressed', String(on));
  });
  const today = document.getElementById('skyToday');
  const line = skyToday();
  if (today && today.textContent !== line) today.textContent = line;
}

/* The picture alone, with what is needed to play it laid over it, or the page
   with the picture in the middle. About the machine, like the choice below, and
   kept in the same way. Another tab still opens over it, and Farm goes back. */
const WHOLE_KEY = 'farmLife3dWhole';
function wholeScreen(on, asked = false) {
  document.body.classList.toggle('whole', on);
  inTheHand();
  layTab(document.body.classList.contains('settings'));
  if (!on) { openMenu(false); openSeeds(false); }
  const btn = document.getElementById('wholeBtn');
  btn.setAttribute('aria-pressed', String(on));
  btn.setAttribute('aria-label', on ? 'Back to the page' : 'Fill the screen with the farm');
  btn.title = on ? 'Back to the page (F)' : 'Fill the screen (F)';
  if (!asked) return;
  try { window.localStorage.setItem(WHOLE_KEY, on ? 'yes' : 'no'); } catch { /* then only for now */ }
  // The browser's own bars too, where it will put them away: not every phone does.
  const root = document.documentElement;
  if (on && !document.fullscreenElement) root.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {});
  if (!on && document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
}
/* What scene.js says as soon as there is something to see. With a graphics card
   there is a picture worth the whole screen, so that is how it is given to
   whoever has not said otherwise; an address that asks for a kind of picture is
   somebody trying things out. Remembered, so that the page does not change its
   mind in front of them the next time. */
const DRAWN_KEY = 'farmLife3dDrawn';
const drawnAt = () => { try { return window.localStorage.getItem(DRAWN_KEY); } catch { return null; } };
const wholeByItself = (level) => !!level && (level !== 'simple' || !!COARSE?.matches) && !new URLSearchParams(window.location.search).has('graphics');
const wholeKept = () => { try { return window.localStorage.getItem(WHOLE_KEY); } catch { return null; } };
function pictureUp(level) {
  try { window.localStorage.setItem(DRAWN_KEY, level); } catch { /* it will be told again */ }
  // Not out of the hands of somebody who has gone to look at another tab meanwhile.
  if (wholeKept() === null && (activeTab === 'farm' || !wholeByItself(level))) wholeScreen(wholeByItself(level));
  document.body.classList.toggle('drawn', level !== 'simple');
}
/* And whoever is chosen has a face to come in with. */
function comeIn() {
  DOOR.ready = true;
  renderFarmerPicker();
  putBy();
}

/** Something a finger should feel, where the telephone can do that. */
function feel(ms = 10) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  try { navigator.vibrate?.(ms); } catch { /* it is only a nicety */ }
}

/* Held in a hand, and played with two thumbs: what lies over the picture is laid
   out for those (hand.css), and not for a mouse. */
const COARSE = window.matchMedia?.('(pointer: coarse)');
const inTheHand = () => document.body.classList.toggle('hand', !!COARSE?.matches && document.body.classList.contains('whole'));
/* Whatever is pressed there answers: it is seen to go in, there is something to
   be heard, and to be felt where the telephone can do that. */
const PRESSED = '.action-prompt, .seed-hand, .seed-btn, .menu-btn, .tab-btn, .tab-screen button, .sheet-top button, .menu-more, .farmer-feed-btn, .errand-note button, .town-map';
function answerFingers() {
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !document.body.classList.contains('hand')) return;
    const on = e.target.closest?.(PRESSED);
    if (!on || on.disabled) return;
    feel(on.id === 'actionPrompt' ? 14 : 8);
    SFX.press();
  }, { passive: true });
}

/* Everything else there is, over the picture: the tabs, and what is in the top bar. */
let menuShut = -Infinity;
function openMenu(on) {
  if (!on && document.body.classList.contains('menu')) menuShut = performance.now(); // and the finger that did that did only that
  document.body.classList.toggle('menu', on);
  document.getElementById('menuBtn').setAttribute('aria-expanded', String(on));
}

/* A sheet is put away by pulling it the way it came: down, or on its side to the
   right. Its top can be had hold of, and so can all of it where there is nothing
   above to be scrolled to. */
const ON_ITS_SIDE = window.matchMedia?.('(orientation: landscape), (min-width: 760px)');
function pullSheet(px) { document.body.style.setProperty('--pull', `${Math.max(0, px)}px`); }
/** How much of the picture it lies over, for her to be in the middle of the rest. */
function sheetCovers() {
  if (counterOpen()) return counter.covers();
  if (!sheetUp()) return null;
  const { left, top } = document.getElementById('sheetTop').getBoundingClientRect();
  return ON_ITS_SIDE?.matches ? { right: Math.max(0, 1 - left / window.innerWidth) } : { bottom: Math.max(0, 1 - top / window.innerHeight) };
}
function bindSheets() {
  const body = document.body;
  const along = (e) => (ON_ITS_SIDE?.matches ? e.clientX : e.clientY);
  const across = (e) => (ON_ITS_SIDE?.matches ? e.clientY : e.clientX);
  let held = null;
  const take = (e) => { held = { from: along(e), off: across(e), last: along(e), at: performance.now(), fast: 0, on: false }; };
  const pull = (e) => {
    const now = performance.now(); const x = along(e);
    held.fast = held.fast * 0.6 + ((x - held.last) / Math.max(1, now - held.at)) * 0.4; held.last = x; held.at = now;
    pullSheet(x - held.from);
  };
  const leave = (yes = true) => {
    const h = held; held = null; body.classList.remove('pulling');
    if (!h?.on) return;
    if (yes && (h.last - h.from > 90 || (h.fast > 0.45 && h.last - h.from > 12))) down();
    else pullSheet(0);
  };
  const down = () => {
    // The rest of the way by itself, and then it is gone.
    pullSheet(ON_ITS_SIDE?.matches ? window.innerWidth : window.innerHeight);
    const what = activeTab;
    setTimeout(() => { if (activeTab === what) setActiveTab('farm'); else pullSheet(0); }, 150);
  };
  const top = document.getElementById('sheetTop');
  top.addEventListener('pointerdown', (e) => { if (e.target.closest('button') || !e.isPrimary) return; take(e); held.on = true; body.classList.add('pulling'); top.setPointerCapture(e.pointerId); });
  top.addEventListener('pointermove', (e) => { if (held && e.isPrimary) pull(e); });
  top.addEventListener('pointerup', () => leave()); top.addEventListener('pointercancel', () => leave(false));
  document.getElementById('sheetDown').addEventListener('click', () => setActiveTab('farm'));
  document.getElementById('toSettings').addEventListener('click', () => setActiveTab('market', { settings: true }));
  for (const page of document.querySelectorAll('.tab-screen:not(#farmTab)')) {
    page.addEventListener('touchstart', (e) => { held = null; if (sheetUp() && e.touches.length === 1 && (ON_ITS_SIDE?.matches || page.scrollTop <= 0) && !e.target.closest('input')) take(e.touches[0]); }, { passive: true });
    page.addEventListener('touchmove', (e) => {
      if (!held || e.touches.length > 1) return;
      const t = e.touches[0];
      if (!held.on) {
        const [a, b] = [along(t) - held.from, Math.abs(across(t) - held.off)];
        if (Math.hypot(a, b) < 6) return;
        if (a < b * 1.4 || !e.cancelable) { held = null; return; } // the other way, or aside: it is being scrolled
        held.on = true; body.classList.add('pulling');
      }
      e.preventDefault();
      pull(t);
    }, { passive: false });
    page.addEventListener('touchend', () => { if (held) leave(); }); page.addEventListener('touchcancel', () => { if (held) leave(false); });
  }
}

/** Of all there is up over the farm, the one thing on top. True if there was any. */
function putAway() {
  const map = document.querySelector('.town-map.open');
  if (LETTER.shown) closeLetter();
  else if (!document.getElementById('helpPanel').classList.contains('hidden')) closeHelp();
  else if (map) map.click();
  else if (counterOpen()) counter.shut();
  else if (sheetUp()) setActiveTab('farm');
  else if (document.body.classList.contains('seeds')) openSeeds(false);
  else if (document.body.classList.contains('menu')) openMenu(false);
  else return false;
  return true;
}
/* A telephone's own way back does that too, where it would have left the farm.
   There is one step more to go back by, put there the first time anything is
   opened, and again once that has been used. */
let mayBack = false;
function armBack() {
  if (mayBack || !document.body.classList.contains('hand')) return;
  mayBack = true;
  window.history.pushState({ farm: 'up' }, '');
}
function bindBack() {
  window.addEventListener('popstate', () => {
    if (!mayBack) return;
    mayBack = false;
    if (!putAway()) window.history.back(); // there was nothing up: it is the farm that is being left
  });
  document.addEventListener('click', (e) => { if (e.target.closest?.('.town-map, .menu-btn, .seed-hand, .menu-more, #storyGo, #storyPost')) armBack(); });
}

/* The first things there are to do, one at a time, for somebody who has never done
   them. With thumbs each is shown where the thumb goes, by a dot that does it, and is
   over when it has been done. The page has its own way of saying it, above the seeds. */
const FIRST = { told: '', until: 0, since: 0, by: '', dot: null, over: new Set() };
/** What to say now: that, what it is about, and what the dot does there. */
function whatFirst(thumbs) {
  const told = onStory();
  const { trod = 0, looked = 0, gone = 0, farm } = whereabouts;
  if (state.onboarded) return [''];
  if (!(trod >= 1.2)) return thumbs ? ['Put a thumb down here, and push to walk.', '#driveStick', 'push'] : ['Walk with the arrow keys or W A S D. Drag to look round.'];
  if (thumbs && looked < 0.25 && !FIRST.over.has('look')) return ['Drag here to look round.', 'look', 'side', 9000];
  const slip = thumbs && TOLD.far !== null && !TOLD.near && !document.getElementById('storyNote').hidden;
  if (slip && ['way', 'vines'].includes(told) && gone < 1 && !FIRST.over.has('slip')) return ['Touch this, and she goes there by herself. Any place you touch, she goes to.', '#storyNote', 'tap', 12_000];
  if (told === 'way' || told === 'vines') return ['']; // the slip says where to
  if (!state.selectedSeed) return ['Pick a seed. Wheat is the quickest.', '#seedHand', 'tap'];
  if (farm === false) return slip ? ['The beds are at the back. Touch this, and she goes there.', '#storyNote', 'tap'] : ['The beds are at the back. Go up the drive, and through under the grapes on the left of the garage.'];
  if (!thumbs) return ['Walk up to an empty bed and press the button, or space.'];
  return promptTarget?.intent === 'plant' ? ['Press, and it is sown.', '#actionPrompt', 'tap'] : ['Touch an empty bed, and she goes there.'];
}
function firstSteps() {
  const el = document.getElementById('firstSteps');
  const told = onStory();
  // By them: a bed that somebody kept for them is not one they have sown.
  const planted = state.plots.find((p) => p.crop && p.plantedAt && (!told || plotProgress(p) < 1));
  let [say, by = '', does = '', most = 0] = [''];
  if (atDoor() || !document.body.classList.contains('whole') || told === 'letter') say = '';
  else if (!state.onboarded && planted) {
    if (FIRST.told) FIRST.until = Date.now() + 9000; // and not to somebody who knew
    dismissOnboarding();
    say = FIRST.told;
  } else if (Date.now() < FIRST.until && planted) say = `That is ${CROPS[planted.crop].name.toLowerCase()} in the ground. ${told ? 'It will be a little while.' : 'While it grows, the gate is open: the town is outside.'}`;
  else [say, by = '', does = '', most = 0] = whatFirst(document.body.classList.contains('hand'));
  if (say !== FIRST.told) {
    FIRST.told = say; FIRST.by = by; FIRST.since = Date.now();
    el.hidden = !say;
    el.textContent = say;
  } else if (most && Date.now() - FIRST.since > most) FIRST.over.add(by === 'look' ? 'look' : 'slip'); // nobody has to
  showHow(say ? by : '', does);
}
/* The dot is a finger's, on what it is about, and what is said is by it: over what is
   low down and under what is high up, clear of what else there is to press. */
function showHow(by, does) {
  const el = document.getElementById('firstSteps');
  const dot = FIRST.dot ?? (FIRST.dot = el.parentElement.appendChild(Object.assign(document.createElement('div'), { className: 'first-dot', hidden: true })));
  dot.setAttribute('aria-hidden', 'true');
  const box = el.parentElement.getBoundingClientRect(); const [w, h] = [box.width, box.height];
  const on = by && by !== 'look' ? document.querySelector(by) : null;
  const at = by === 'look' ? { left: w * 0.7, right: w * 0.7, top: h * 0.42, bottom: h * 0.42 } : on?.checkVisibility?.() ? on.getBoundingClientRect() : null;
  dot.hidden = !at; el.classList.toggle('by', !!at);
  if (!at) { el.style.left = el.style.top = ''; return; }
  const face = (by === '#actionPrompt' ? on.querySelector('.ap-face') : null)?.getBoundingClientRect() ?? at;
  const [x, y] = [(face.left + face.right) / 2, (face.top + face.bottom) / 2];
  dot.className = `first-dot ${does}`;
  dot.style.left = `${x}px`; dot.style.top = `${y}px`;
  const over = ['#seedHand', '#menuBtn', '#actionPrompt'].includes(by) ? ['#seedHand', '#menuBtn', '#actionPrompt'].map((q) => document.querySelector(q)).filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().top) : [at.top];
  const { offsetWidth: wide, offsetHeight: high } = el;
  const { scrollMarginLeft, scrollMarginRight } = getComputedStyle(el); const [l, r] = [scrollMarginLeft, scrollMarginRight].map((v) => Math.max(10, parseFloat(v) || 0)); // clear of a notch
  el.style.left = `${Math.max(l, Math.min(w - wide - r, x - wide / 2))}px`;
  el.style.top = `${y > h * 0.5 ? Math.max(10, Math.min(...over) - high - (by === '#driveStick' ? 34 : 14)) : at.bottom + (by === 'look' ? 44 : 14)}px`;
}

function bindWholeScreen() {
  const isWhole = () => document.body.classList.contains('whole');
  document.getElementById('menuBtn').addEventListener('click', () => { SFX.click(); openSeeds(false); openMenu(!document.body.classList.contains('menu')); });
  document.getElementById('seedHand').addEventListener('click', () => { SFX.click(); openSeeds(!document.body.classList.contains('seeds')); });
  for (const btn of document.querySelectorAll('.menu-more')) {
    btn.addEventListener('click', () => {
      const { more } = btn.dataset;
      if (more === 'sound') { document.getElementById('muteBtn').click(); return; }
      openMenu(false);
      if (more === 'help') document.getElementById('helpBtn').click();
      else if (more === 'settings') setActiveTab('market', { settings: true });
      else if (more === 'map') document.getElementById('townMap')?.click();
      else if (more === 'letter') document.getElementById('storyPost').click();
      else document.getElementById('wholeBtn').click();
    });
  }
  COARSE?.addEventListener?.('change', inTheHand);
  bindSheets();
  bindBack();
  answerFingers();
  let shutOnly = false; // a touch that puts something away does only that: what comes to be under the finger by it, as the map does, is not pressed
  document.getElementById('farmScene').addEventListener('pointerdown', (e) => { shutOnly = false; if (e.target.closest('button, .counter')) return; const was = menuShut; openMenu(false); openSeeds(false); if (counterOpen()) { counter.shut(); menuShut = performance.now(); } if (sheetUp()) { setActiveTab('farm'); menuShut = performance.now(); } shutOnly = menuShut !== was; }, true); // before a thumb is taken for the stick's: see thumbs.js
  document.getElementById('farmScene').addEventListener('click', (e) => { if (shutOnly && e.detail > 0 && e.target.closest('button')) { e.stopImmediatePropagation(); e.preventDefault(); } shutOnly = false; }, true);
  document.getElementById('wholeBtn').addEventListener('click', () => { SFX.click(); wholeScreen(!isWhole(), true); });
  document.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !farmShown() || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (atDoor()) return;
    if (e.key === 'f' || e.key === 'F') wholeScreen(!isWhole(), true);
    else if (isWhole() && (e.key === 'm' || e.key === 'M')) openMenu(!document.body.classList.contains('menu'));
    else if (e.key === 'Escape' && isWhole()) {
      // Of all that is up, the one thing on top; and the page only from the farm itself.
      if (!putAway()) wholeScreen(false, true);
    }
  }, true); // before what it closes hears of it, and is no longer there to be asked about
  // Left by the browser's own way out of it, which on a telephone is "back".
  let had = false;
  document.addEventListener('fullscreenchange', () => {
    // In a hand that is only the browser's own bars come back.
    if (had && !document.fullscreenElement && isWhole() && !document.body.classList.contains('hand')) wholeScreen(false, true);
    had = !!document.fullscreenElement;
  });
  showWhereabouts();
  wholeScreen(wholeKept() === null ? wholeByItself(drawnAt()) : wholeKept() === 'yes');
}

/* How much picture this machine is asked to draw. scene.js reads the choice
   as it starts (graphics.js says what each level is made of), so changing it
   starts the page again. It is about the machine and not about the farm: it is
   kept beside the save and not in it. */
const PICTURE_KEY = 'farmLife3dGraphics';
const PICTURES = [
  ['auto', '✨ Let the game choose', 'It looks at what this device has to draw with, and draws a little less finely if it falls behind.'],
  ['simple', '🌱 Simple', 'Flat light and the least work. For a device with no graphics card.'],
  ['medium', '🌿 Medium', 'Real light, soft shadows and haze. What most phones get.'],
  ['high', '🌳 High', 'Finer, further, and with shadows that soften the way real ones do.'],
  ['ultra', '🏔️ Ultra', 'Everything there is. For a computer with a strong graphics card.'],
];
const pictureAsked = () => {
  try {
    const kept = window.localStorage.getItem(PICTURE_KEY);
    return PICTURES.some(([key]) => key === kept) ? kept : 'auto';
  } catch {
    return 'auto';
  }
};

/** A row of things to choose one of, in `wrap`: [key, name, what that is]. */
function layChoice(wrap, of, choose, dataset) {
  if (wrap.children.length === of.length) return;
  wrap.innerHTML = '';
  for (const [key, name, blurb] of of) {
    const btn = document.createElement('button');
    btn.className = 'difficulty-btn';
    btn.dataset[dataset] = key;
    for (const [cls, text] of [['difficulty-name', name], ['difficulty-blurb', blurb]]) {
      const span = document.createElement('span');
      span.className = cls;
      span.textContent = text;
      btn.appendChild(span);
    }
    btn.onclick = () => choose(key);
    wrap.appendChild(btn);
  }
}

/* How often a picture is drawn (pace.js). It is for each machine and not for each
   farm, and goes at once: nothing has to be made again for it. */
const OFTEN_KEY = 'farmLife3dHowOften';
const OFTEN = [
  ['even', '🚶 Even', 'Thirty pictures a second. What it was made for.'],
  ['smooth', '🏃 Smooth', 'Sixty, for a quick device. It is warmer in the hand, and the battery goes sooner.'],
  ['sparing', '🔋 Easy on the battery', 'Twenty, of about half the dots, and ten when nobody is doing anything.'],
];
function howOften() {
  try { const kept = window.localStorage.getItem(OFTEN_KEY); if (OFTEN.some(([key]) => key === kept)) return kept; } catch { /* nothing kept */ }
  return document.documentElement.dataset.often ?? 'even';
}
function setHowOften(key) {
  try { window.localStorage.setItem(OFTEN_KEY, key); } catch { document.documentElement.dataset.often = key; }
  window.Farm3DScene?.howOften(key);
  SFX.click();
  renderOftenChoice();
}
function renderOftenChoice() {
  const wrap = document.getElementById('oftenChoice');
  layChoice(wrap, OFTEN, setHowOften, 'often');
  const now = howOften();
  for (const btn of wrap.children) {
    btn.classList.toggle('active', btn.dataset.often === now);
    btn.setAttribute('aria-pressed', String(btn.dataset.often === now));
  }
}
/* When the battery is nearly out it is said, once, that there is this. Not every
   browser tells how much there is, and none is asked again. */
function watchBattery() {
  navigator.getBattery?.().then((battery) => {
    let said = false;
    const look = () => {
      if (said || battery.charging || battery.level > 0.2 || howOften() === 'sparing') return;
      said = true;
      showToast('🔋 The battery is getting low. In Settings the game can go easy on it.');
    };
    battery.addEventListener('levelchange', look);
    window.setTimeout(look, 20_000); // when they have looked round
  }).catch(() => { /* then not */ });
}

/* On the home screen. Opened from there it has the whole of the glass, and on an
   iPhone that is the only way to it. An iPhone also keeps what a page has put by
   apart from what is on its home screen: a farm begun here is not there, unless it
   is carried over, and whoever is told the one thing has to be told the other. */
const FROM_HOME = navigator.standalone === true || ['standalone', 'fullscreen'].some((how) => !!window.matchMedia?.(`(display-mode: ${how})`).matches);
const APPLE = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const HOME_TOLD_KEY = 'farmLife3dHomeTold';
let putThere = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); putThere = e; renderHomeScreen(); });
window.addEventListener('appinstalled', () => { putThere = null; renderHomeScreen(true); });
function renderHomeScreen(done = false) {
  const box = document.getElementById('homeScreen');
  if (!box) return;
  box.hidden = FROM_HOME || !(putThere || done || COARSE?.matches);
  document.getElementById('homeScreenBtn').hidden = !putThere;
  document.getElementById('homeScreenHow').textContent = done ? 'It is there now, and opens with nothing round it.'
    : putThere ? 'It opens with nothing of the browser round it then, and without the net as well. Your farm comes with it.'
      : APPLE ? 'Touch Share in the browser, then Add to Home Screen. It opens with nothing of the browser round it then. An iPhone keeps a farm of its own there: to take this one along, press Download Save further down, and Load Save when you have opened it from there.'
        : 'In the browser’s own menu it says Install, or Add to Home screen. It opens with nothing of the browser round it then.';
}
async function toHomeScreen() {
  const asked = putThere;
  if (!asked) return;
  putThere = null; // it can be asked with only once
  await asked.prompt();
  await asked.userChoice?.catch?.(() => null);
  renderHomeScreen();
}
/** Said once, to somebody who has come back, that there is such a thing. */
function offerHomeScreen(away) {
  try { if (FROM_HOME || away < 30 * 60_000 || window.localStorage.getItem(HOME_TOLD_KEY)) return; } catch { return; }
  window.setTimeout(() => {
    if (!document.body.classList.contains('hand') || document.body.classList.contains('sheet') || !(putThere || APPLE)) return;
    try { window.localStorage.setItem(HOME_TOLD_KEY, 'yes'); } catch { return; }
    showToast('📲 From your home screen it has the whole of the glass. How is in the menu, under Settings.');
  }, 25_000);
}

function renderPictureChoice() {
  const wrap = document.getElementById('pictureChoice');
  layChoice(wrap, PICTURES, setPicture, 'picture');
  const asked = pictureAsked();
  for (const btn of wrap.children) {
    const on = btn.dataset.picture === asked;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  }
  const now = PICTURES.find(([key]) => key === document.documentElement.dataset.picture);
  const line = now ? `Drawn now at: ${now[1]}` : '';
  const says = document.getElementById('pictureNow');
  if (says.textContent !== line) says.textContent = line;
}

/* How the machine is doing with it (pace.js), for whoever opens that; and, if it
   is asked for, in a line at the foot of the picture. Read out once a second, and
   not at all when nobody is looking. */
const PACE_KEY = 'farmLife3dPace';
const seconds = (ms) => (ms === null ? 'not yet' : `${(ms / 1000).toFixed(1)} seconds`);
function howFast() {
  const now = window.Farm3DScene?.howFast();
  if (!now) return null;
  const often = Math.round(now.often);
  const name = PICTURES.find(([key]) => key === now.level)?.[1] ?? now.level;
  return {
    line: now.many ? `${often} a second · slowest ${Math.round(now.slow)} ms` : '…',
    rows: [
      ['Pictures a second', now.many ? `${often}, of the ${Math.round(now.most)} it tries for` : 'none drawn yet'],
      ['One in a hundred takes', now.many ? `${Math.round(now.slow)} ms or more` : '…'],
      ['Drawn at', `${name}, ${now.dots[0]} × ${now.dots[1]} dots${now.share < 1 ? ', fewer than it was asked for, to keep up' : ''}`],
      ['Drawn by', now.card || 'something that does not say its name'],
      ['Something to see after', seconds(now.since.picture)],
      ['At the front door after', seconds(now.since.door)],
    ],
  };
}
function renderHowFast() {
  const open = document.getElementById('howFast').open && activeTab === 'market';
  const shown = document.getElementById('howFastShow').getAttribute('aria-pressed') === 'true';
  const foot = document.getElementById('paceNow');
  foot.hidden = !shown;
  if (!open && !(shown && activeTab === 'farm')) return;
  const now = howFast();
  if (shown) foot.textContent = now?.line ?? '';
  if (!open) return;
  const list = document.getElementById('howFastList');
  const rows = now?.rows ?? [['Pictures a second', 'there is no picture: the farm is played from its buttons']];
  list.replaceChildren(...rows.map(([what, how]) => {
    const row = document.createElement('div');
    for (const [tag, text] of [['dt', what], ['dd', how]]) row.appendChild(document.createElement(tag)).textContent = text;
    return row;
  }));
}
function readyHowFast() {
  const show = document.getElementById('howFastShow');
  const set = (on) => { show.setAttribute('aria-pressed', String(on)); renderHowFast(); };
  try { set(window.localStorage.getItem(PACE_KEY) === 'yes'); } catch { /* then not */ }
  show.onclick = () => {
    const on = show.getAttribute('aria-pressed') !== 'true';
    try { window.localStorage.setItem(PACE_KEY, on ? 'yes' : 'no'); } catch { /* then only for now */ }
    set(on);
  };
  document.getElementById('howFast').addEventListener('toggle', renderHowFast);
  document.getElementById('howFastCopy').onclick = async () => {
    // What is on the page, and nothing that is not.
    const text = [...document.querySelectorAll('#howFastList > div')].map((row) => [...row.children].map((el) => el.textContent).join(': ')).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied: paste it wherever you like.');
    } catch {
      showToast('This browser would not let it be copied. It can still be read out.');
    }
  };
  window.setInterval(renderHowFast, 1000);
  watchBattery();
}

function setPicture(key) {
  if (key === pictureAsked()) return;
  try {
    window.localStorage.setItem(PICTURE_KEY, key);
  } catch {
    showToast('This browser keeps nothing between visits, so there is nowhere to write that down.');
    return;
  }
  SFX.click();
  saveState();
  // An address that asks for a level of its own would win over the choice.
  const url = new URL(window.location.href);
  url.searchParams.delete('graphics');
  window.location.replace(url);
  if (url.href === window.location.href) window.location.reload();
}

/* What the sky has in it today, in a line, under the choice of clock. */
function skyToday() {
  // By the day's own noon, so that the line does not change as the day goes on.
  const times = Almanac.sunTimes(skyDates(12).season);
  const { moon } = heavenNow();
  return `🌅 Sun up at ${clockText(times[0])}, down at ${clockText(times[1])} · 🌙 ${moonName(moon.elongation)}`;
}

/* Asked once, of a farm that never was. */
function renderClockCard() {
  const needed = Boolean(state.farmer) && !state.clockAsked && !state.gameOver;
  document.getElementById('clockCard').classList.toggle('hidden', !needed);
  if (needed) renderClockChoice('clockCardChoice');
}

function setClock(key) {
  if (!CLOCKS[key]) return;
  const was = state.clock;
  // Before a farmer is picked this is the first screen, which is still open.
  state.clockAsked = true;
  if (key !== was) {
    const before = hourMs();
    state.clock = key;
    rescaleClocks(state, hourMs() / before);
    // The quick clock goes on from whatever time it was in Khoni.
    state.khoniDate = null;
    resumeDayClock();
    updateDay();
  }
  SFX.click();
  if (state.farmer) {
    showToast(key === 'khoni'
      ? `${CLOCKS.khoni.emoji} It is ${clockText()} in Khoni, ${khoniNow().text}.`
      : `${CLOCKS.quick.emoji} ${CLOCKS.quick.name}. It is ${clockText()}.`);
  }
  saveState();
  render();
}

function setDifficulty(key) {
  if (!DIFFICULTIES[key] || state.difficulty === key) return;
  const tier = DIFFICULTIES[key];
  const wasPatience = difficulty().patience;
  state.difficulty = key;
  rescaleDeadlines(tier.patience / wasPatience);
  // A brand new farm has not been dealt its purse yet, so match it to the tier.
  if (!state.farmer && state.stats.totalCoinsEarned === 0) state.coins = tier.startCoins;
  SFX.click();
  showToast(`${tier.emoji} Difficulty: ${tier.name}. ${tier.blurb}`);
  saveState();
  render();
}

function renderFarmerChoice() {
  const wrap = document.getElementById('farmerChoice');
  if (wrap.children.length !== FARMER_ORDER.length) {
    wrap.innerHTML = '';
    FARMER_ORDER.forEach(() => wrap.appendChild(document.createElement('button')));
  }
  FARMER_ORDER.forEach((key, i) => {
    const farmer = FARMERS[key];
    const btn = wrap.children[i];
    const active = state.farmer === key;
    btn.className = `farmer-swap${active ? ' active' : ''}`;
    btn.textContent = `${farmer.emoji} ${farmer.label}`;
    btn.setAttribute('aria-pressed', String(active));
    btn.onclick = () => chooseFarmer(key);
  });
}

/* ------------------------------------------------------------------ */
/* Farm tab                                                             */
/* ------------------------------------------------------------------ */

function renderSeedBar() {
  const bar = document.getElementById('seedBar');

  // Build the buttons once; afterwards only toggle selection/affordability so
  // we never tear down elements mid-animation.
  if (bar.children.length !== CROP_ORDER.length) {
    bar.innerHTML = '';
    CROP_ORDER.forEach((key) => {
      const crop = CROPS[key];
      const btn = document.createElement('button');
      btn.className = 'seed-btn';
      btn.innerHTML = `<span class="seed-emoji">${crop.emoji}</span><span>${crop.name}</span><span>${crop.seedCost}💰</span><span class="seed-drawn" aria-hidden="true">${FarmIcons.crop(key)}</span>`;
      btn.addEventListener('click', () => {
        state.selectedSeed = state.selectedSeed === key ? null : key;
        SFX.click();
        renderSeedBar();
        openSeeds(false);
      });
      bar.appendChild(btn);
    });
  }

  CROP_ORDER.forEach((key, i) => {
    const crop = CROPS[key];
    const btn = bar.children[i];
    btn.classList.toggle('selected', state.selectedSeed === key);
    const bought = seedBought(key);
    btn.disabled = !bought && state.coins < crop.seedCost;
    const costs = bought ? `×${bought}` : `${crop.seedCost}💰`;
    if (btn.children[2].textContent !== costs) btn.children[2].textContent = costs;
    btn.classList.toggle('bought', !!bought);
  });
  renderSeedHand();
}

/* The one that is in her hand, where there is only room to show that; and all of
   them, for as long as another is being picked. */
let handSeed = null;
function renderSeedHand() {
  const now = state.selectedSeed ?? '';
  const bought = seedBought();
  if (`${now}${bought}` === handSeed) return;
  handSeed = `${now}${bought}`;
  const crop = CROPS[now];
  document.getElementById('seedHandFace').innerHTML = crop ? FarmIcons.crop(now) : FarmIcons.draw('seeds');
  document.getElementById('seedHandCost').textContent = bought ? `×${bought}` : crop ? String(crop.seedCost) : '';
  const btn = document.getElementById('seedHand');
  btn.setAttribute('aria-label', crop ? `${crop.name} in hand, ${bought ? `${bought} beds of it paid for` : `${crop.seedCost} coins a bed`}. Another seed` : 'Pick a seed');
  btn.classList.toggle('none', !crop);
}
function openSeeds(on) {
  if (!on && document.body.classList.contains('seeds')) menuShut = performance.now(); // as with the menu
  document.body.classList.toggle('seeds', on);
  document.getElementById('seedHand').setAttribute('aria-expanded', String(on));
}

function plotUnlockCost() {
  return PLOT_UNLOCK_BASE_COST + (state.unlockedPlots - INITIAL_UNLOCKED_PLOTS) * PLOT_UNLOCK_INCREMENT;
}

// Same idea as plantBlocker: the reason to refuse, ready to be asked for
// before the farmer sets off rather than after she arrives.
function unlockBlocker() {
  return state.coins < plotUnlockCost() ? 'Not enough coins!' : null;
}

function unlockPlot() {
  if (state.unlockedPlots >= PLOT_COUNT) return;
  const blocked = unlockBlocker();
  if (blocked) {
    SFX.error();
    showToast(blocked);
    return;
  }
  state.coins -= plotUnlockCost();
  state.unlockedPlots += 1;
  SFX.unlockPlot();
  showToast('New plot unlocked!');
  saveState();
  render();
}

function plotGrowthStage(progress) {
  return progress < 0.4 ? 0 : progress < 0.75 ? 1 : 2;
}

// A plot only needs rebuilding when its *structure* changes. Rebuilding every
// tick would restart the sway/bounce animations a second into every loop.
function plotSignature(plot, idx) {
  if (idx >= state.unlockedPlots) {
    return idx === state.unlockedPlots ? 'locked:next' : 'locked:far';
  }
  if (!plot.crop) return state.compost > 0 ? 'empty:compost' : 'empty';
  if (plot.rotten) return `rotten:${plot.crop}`;
  const progress = plotProgress(plot);
  if (progress >= 1) return `${isWilting(plot) ? 'wilting' : 'ready'}:${plot.crop}`;
  return `grow:${plot.crop}:${plotGrowthStage(progress)}`;
}

function buildPlotCell(cell, plot, idx, sig) {
  cell.className = 'plot';
  cell.innerHTML = '';
  cell.onclick = null;
  cell.disabled = false;
  const label = `Plot ${idx + 1}`;

  if (idx >= state.unlockedPlots) {
    cell.classList.add('locked');
    const cost = PLOT_UNLOCK_BASE_COST + (idx - INITIAL_UNLOCKED_PLOTS) * PLOT_UNLOCK_INCREMENT;
    cell.innerHTML = `<span aria-hidden="true">🔒</span><span class="plot-lock-cost" aria-hidden="true">${cost}💰</span>`;
    if (idx === state.unlockedPlots) {
      cell.classList.add('unlockable');
      cell.title = `Unlock this plot for ${cost}💰`;
      cell.setAttribute('aria-label', `${label}, locked. Unlock for ${cost} coins`);
      cell.onclick = () => handlePlotTap(idx);
    } else {
      cell.title = 'Unlock the previous plot first';
      cell.setAttribute('aria-label', `${label}, locked. Unlock the previous plot first`);
      // Nothing to activate, so keep it out of the tab order.
      cell.disabled = true;
    }
  } else if (!plot.crop) {
    cell.classList.add('empty');
    cell.innerHTML = '<span aria-hidden="true">➕</span>';
    cell.title = 'Plant a seed here';
    cell.setAttribute('aria-label', `${label}, empty. Plant the selected seed${state.compost > 0 ? ', with compost' : ''}`);
    cell.onclick = () => handlePlotTap(idx);
  } else {
    const crop = CROPS[plot.crop];
    const progress = plotProgress(plot);
    const sprite = document.createElement('span');
    sprite.className = 'crop-sprite';

    sprite.setAttribute('aria-hidden', 'true');

    if (plot.rotten) {
      cell.classList.add('rotten');
      sprite.textContent = '🥀';
      cell.appendChild(sprite);
      cell.title = `Rotten ${crop.name} — tap to clear`;
      cell.setAttribute('aria-label', `${label}, ${crop.name} has rotted. Tap to clear it`);
      cell.onclick = () => handlePlotTap(idx);
    } else if (progress >= 1) {
      const wilting = isWilting(plot);
      cell.classList.add('ready');
      if (wilting) cell.classList.add('wilting');
      sprite.textContent = crop.emoji;
      cell.appendChild(sprite);
      cell.title = `Harvest ${crop.name}`;
      cell.setAttribute(
        'aria-label',
        `${label}, ${crop.name} ready to harvest${wilting ? ', going off soon' : ''}`,
      );
      cell.onclick = () => handlePlotTap(idx);

      // Doubles as the shelf-life gauge once a crop is ripe.
      const bar = document.createElement('div');
      bar.className = 'plot-progress';
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-label', `${crop.name} freshness`);
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', '100');
      const fill = document.createElement('div');
      fill.className = 'plot-progress-fill freshness';
      bar.appendChild(fill);
      cell.appendChild(bar);
    } else {
      const stage = plotGrowthStage(progress);
      sprite.textContent = stage === 0 ? '🌱' : stage === 1 ? '🌿' : crop.emoji;
      // Scale the sprite as it matures instead of fading the whole tile, so the
      // soil and progress bar stay fully legible.
      sprite.style.fontSize = `${0.62 + stage * 0.19}em`;
      cell.appendChild(sprite);
      // Coarse label only: a live percentage here would make a screen reader
      // re-announce the tile every second while it is focused.
      cell.setAttribute('aria-label', `${label}, ${crop.name} growing${plot.dug ? ' in compost' : ''}`);

      const bar = document.createElement('div');
      bar.className = 'plot-progress';
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-label', `${crop.name} growth`);
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', '100');
      const fill = document.createElement('div');
      fill.className = 'plot-progress-fill';
      bar.appendChild(fill);
      cell.appendChild(bar);
    }
  }

  cell.dataset.sig = sig;
}

function renderPlots() {
  const grid = document.getElementById('plotsGrid');

  // Create the fixed set of tiles once, then reuse them across ticks.
  // Real buttons so the grid is reachable and operable from the keyboard.
  while (grid.children.length < PLOT_COUNT) {
    const cell = document.createElement('button');
    cell.type = 'button';
    grid.appendChild(cell);
  }

  state.plots.forEach((plot, idx) => {
    const cell = grid.children[idx];
    const sig = plotSignature(plot, idx);
    if (cell.dataset.sig !== sig) buildPlotCell(cell, plot, idx, sig);

    // Progress is continuous, so it updates in place every tick.
    const fill = cell.querySelector('.plot-progress-fill');
    if (fill && plot.crop && !plot.rotten) {
      const crop = CROPS[plot.crop];
      const ripe = fill.classList.contains('freshness');
      const percent = Math.round((ripe ? freshness(plot) : plotProgress(plot)) * 100);
      fill.style.width = `${percent}%`;
      cell.title = ripe
        ? `${crop.name} ready — ${percent}% fresh`
        : `${crop.name} growing... ${percent}%`;
      fill.parentElement.setAttribute('aria-valuenow', String(percent));
    }
  });

  // buildPlotCell resets a rebuilt tile's attributes, tabIndex included, so
  // the roving stop is re-applied after any tick that rebuilt one.
  syncPlotTabStops();
}

/* ------------------------------------------------------------------ */
/* The plot grid as a keyboard instrument                               */
/* ------------------------------------------------------------------ */

/* Sixteen tiles, one tab stop, and the highlight in the right place.

   Both halves of that are step 12 repairs. Before it, every tile was its own
   tab stop — sixteen of the Farm tab's twenty-one, all between the seed bar
   and anything else — and each one, when focused, painted its flat 2D face
   back over the 3D scene wherever the CSS grid happened to sit. Since step 6
   that box lines up with nothing: focusing plot 1 lit a tile up in the sky
   above the farmhouse roof, several metres from the plot it claimed to be.
   A screenshot of exactly that is what this section was written from.

   The roving tabindex below is the standard answer to the first half. The
   second is answered in the scene rather than here: the selected plot is
   published through the bridge and syncPlots tints that tile where it
   actually stands, so the highlight is the real one and the 2D face never
   comes back. Left deliberately as a grid of real buttons rather than
   replaced with free movement, which was the other option on the table:
   for a player who cannot see the field, sixteen labelled plots in a stable
   order is a better instrument than a character to steer blind, and swapping
   one for the other would have been a regression wearing this step's name. */
let selectedPlot = 0;
let plotGridFocused = false;

const PLOT_GRID_COLUMNS = 4;
const PLOT_ARROW_STEP = {
  ArrowLeft: -1, ArrowRight: 1,
  ArrowUp: -PLOT_GRID_COLUMNS, ArrowDown: PLOT_GRID_COLUMNS,
};

const plotCells = () => [...(document.getElementById('plotsGrid')?.children ?? [])];

/* One cell holds the tab stop; the rest are reachable only by arrow. A
   disabled tile can never hold it — it cannot take focus, and the whole grid
   would drop out of the tab order behind it. */
function syncPlotTabStops() {
  const cells = plotCells();
  if (cells.length === 0) return;
  if (cells[selectedPlot]?.disabled) {
    const open = cells.findIndex((cell) => !cell.disabled);
    selectedPlot = open === -1 ? 0 : open;
  }
  cells.forEach((cell, i) => { cell.tabIndex = i === selectedPlot ? 0 : -1; });
}

/* Clamped, not wrapped, and it will not step onto a locked tile. The plots
   that can be acted on are always a run from the first — everything from
   unlockedPlots + 1 on is disabled — so refusing to move is never the same
   as stranding someone short of a tile they could have reached. */
function movePlotSelection(step) {
  const cells = plotCells();
  const next = selectedPlot + step;
  if (next < 0 || next >= cells.length || cells[next].disabled) return false;
  selectedPlot = next;
  syncPlotTabStops();
  cells[next].focus();
  return true;
}

function bindPlotGridKeys() {
  const grid = document.getElementById('plotsGrid');
  if (!grid) return;

  grid.addEventListener('keydown', (event) => {
    const step = PLOT_ARROW_STEP[event.key];
    if (step !== undefined) {
      // Whether or not the move lands, the arrows belong to the grid while it
      // has focus — see the drive keys in scene.js, which stand down for it.
      movePlotSelection(step);
      event.preventDefault();
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      const cells = plotCells();
      const open = cells.map((cell, i) => (cell.disabled ? -1 : i)).filter((i) => i !== -1);
      const target = event.key === 'Home' ? open[0] : open[open.length - 1];
      if (target !== undefined) movePlotSelection(target - selectedPlot);
      event.preventDefault();
    }
  });

  /* Focus is the selection: arriving by tab, by arrow or by a click all mean
     the same thing, and all three should light the same tile in the scene. */
  grid.addEventListener('focusin', (event) => {
    const idx = plotCells().indexOf(event.target);
    if (idx === -1) return;
    selectedPlot = idx;
    plotGridFocused = true;
    syncPlotTabStops();
  });

  grid.addEventListener('focusout', (event) => {
    if (!grid.contains(event.relatedTarget)) plotGridFocused = false;
  });
}

/* Why planting would fail outright, as the message to show for it — pulled
   out of plantSeed so the tap handler can ask the question before sending
   the farmer on a walk that could only end in "not enough coins". */
/** How many beds' worth of a seed is in the bag, and paid for. */
const seedBought = (crop = state.selectedSeed) => state.seedBag[crop] ?? 0;
function plantBlocker() {
  if (!state.selectedSeed) return 'Pick a seed first!';
  if (!seedBought() && state.coins < CROPS[state.selectedSeed].seedCost) return 'Not enough coins!';
  return null;
}

function plantSeed(idx) {
  const plot = state.plots[idx];
  if (plot.crop) return;
  const blocked = plantBlocker();
  if (blocked) {
    SFX.error();
    showToast(blocked);
    return;
  }
  const crop = CROPS[state.selectedSeed];
  if (seedBought()) state.seedBag[state.selectedSeed] -= 1;
  else state.coins -= crop.seedCost;
  plot.crop = state.selectedSeed;
  plot.plantedAt = nowSec();
  plot.dug = state.compost > 0;
  if (plot.dug) state.compost -= 1;
  ROUND.done += 1;
  SFX.plant();
  saveState();
  render();
}

function clearRottenPlot(idx) {
  const plot = state.plots[idx];
  if (!plot.crop || !plot.rotten) return;
  const crop = CROPS[plot.crop];
  state.plots[idx] = emptyPlot();
  SFX.error();
  quietly(`Cleared the rotten ${crop.name} — ripe crops keep for `
    + `${CROP_SPOIL_DAYS === 1 ? 'a day' : `${CROP_SPOIL_DAYS} days`}, so harvest them before the bar runs out.`);
  saveState();
  render();
}

/** Out of the bed and on to the shelf: so many of what is ripe in it. */
function takeIn(idx, yielded) {
  const { crop } = state.plots[idx];
  state.inventory[crop] += yielded;
  state.stats.totalHarvested += yielded;
  SFX.harvest();
  View.float({ plot: idx }, `+${yielded} ${CROPS[crop].emoji}`, 'gain');
  state.plots[idx] = emptyPlot();
  return yielded;
}
const isRipe = (plot) => Boolean(plot.crop) && !plot.rotten && plotProgress(plot) >= 1;

function harvestPlot(idx) {
  const plot = state.plots[idx];
  if (!plot.crop || plot.rotten) return;
  const crop = CROPS[plot.crop];
  if (plotProgress(plot) < 1) return;
  const yielded = takeIn(idx, cropYield(crop));
  quietly(`Harvested ${yielded}x ${crop.emoji} ${crop.name}`
    + (isFarmerTired() ? ' — halved, the farmer is exhausted. Eat a pumpkin!' : ''));
  saveState();
  render();
}

/* What tapping this plot would do as things stand, or null for a tap with
   nothing behind it — a plot still growing, or one locked too far in.
   Naming the intent, rather than immediately acting on it, is what lets the
   3D farmer carry a tap across the yard and still check on arrival that it
   is the same job she set out to do. */
function plotIntent(idx) {
  if (idx >= state.unlockedPlots) return idx === state.unlockedPlots ? 'unlock' : null;
  const plot = state.plots[idx];
  if (!plot.crop) return 'plant';
  if (plot.rotten) return 'clear';
  return plotProgress(plot) >= 1 ? 'harvest' : null;
}

/* The reason an intent could not go ahead at all, if there is one. */
function plotIntentBlocker(kind) {
  if (kind === 'plant') return plantBlocker();
  if (kind === 'unlock') return unlockBlocker();
  return null;
}

function runPlotIntent(idx, kind) {
  if (kind === 'unlock') unlockPlot();
  else if (kind === 'plant') plantSeed(idx);
  else if (kind === 'clear') clearRottenPlot(idx);
  else if (kind === 'harvest') harvestPlot(idx);
}

/* The 3D scene installs a handler here to take a tap and act on it later,
   once the farmer has walked to the plot. It returns true when it has taken
   the tap; anything else — no scene, no farmer, a player who asked for
   reduced motion — and the action happens here and now, exactly as it did
   before there was a farmer to walk anywhere. */
let plotActionHandler = null;

/* One dispatcher for "the plot at this index got tapped", so every one of
   buildPlotCell's onclick handlers means the same thing however the tap
   arrived — mouse, touch, or Enter on a focused tile. */
function handlePlotTap(idx) {
  const kind = plotIntent(idx);
  if (!kind) return;
  /* An intent that can only fail is refused on the spot. Walking the farmer
     the length of the yard to tell her she cannot afford the seed would be a
     worse answer than saying so immediately. */
  if (!plotIntentBlocker(kind) && plotActionHandler && plotActionHandler(idx, kind)) return;
  runPlotIntent(idx, kind);
}

/* ------------------------------------------------------------------ */
/* The prompt: what she can do from where she is standing                */
/* ------------------------------------------------------------------ */

/* Since step 6 the field is driven rather than tapped, so the question the
   interface has to answer changed: not "what does each of these sixteen
   tiles mean" but "what does the one she is standing next to mean". The
   scene works out what is in reach; what that is worth doing, and what to
   call it, is decided here — it is the same judgement plotIntent already
   makes, and it should not be made twice in two places.

   Guardians are deliberately absent from it. Feeding a dog costs a live
   animal and asks for confirmation first, which is a conversation rather than
   a button press, so it stays on its card in the Animals tab. */
function animalIntent(kind, id) {
  const def = ANIMALS[kind];
  const animal = state[def.stateKey]?.find((a) => a.id === id);
  if (!animal || def.eatsLivestock) return null;
  // "Ready" is never a stored state — animal.state is only ever 'producing'
  // or 'hungry' (see the assignments in becomeHungry, feedAnimal and
  // feedDog); it is always this same derived check, the one the Animals tab
  // itself uses. A literal animal.state === 'ready' check stood here from
  // step 6 until step 10's own tests went looking for the "walk up to a
  // ready cow" path and could not find it taken — an animal could sit at
  // full progress in the pen forever and the 3D prompt would never offer to
  // collect it, only ever "feed" once it later went hungry.
  if (animal.state === 'producing' && animalProgress(animal, def) >= 1) return 'collect';
  if (animal.state === 'hungry') return 'feed';
  return null;
}

const PLOT_PROMPT = {
  plant: () => (state.selectedSeed
    ? `Plant ${CROPS[state.selectedSeed].emoji} ${CROPS[state.selectedSeed].name}${state.compost > 0 ? ` with ${COMPOST.emoji}` : ''}`
    : 'Pick a seed first'),
  harvest: () => 'Harvest',
  clear: () => 'Clear the rot',
  unlock: () => 'Unlock this plot',
};

function promptLabel(target) {
  if (!target) return '';
  // Khoni's say for themselves what they are (townTarget in scene.js), and so do her own doors.
  if (target.label !== undefined) return target.label; // or that there are other buttons to press
  /* The two the car adds. `park` only ever appears once the car has stopped,
     so it never offers to put her out at speed. */
  if (target.type === 'car') {
    return target.load ? '🚚 Load up and drive to market' : '🚗 Take the car out';
  }
  if (target.type === 'park') return '🅿️ Park and get out';
  if (target.type === 'halt') return target.left === undefined ? '✋ Stop here' : target.left > 1 ? `✋ Stop, with ${target.left} to go` : '✋ Stop';
  /* A shop's door, and the way back out of it. */
  if (target.type === 'enter') {
    if (target.home) return isOpen(target.id) ? `🚪 Knock at ${target.name}` : `🌙 Not before ${opensAt(target.id)}, at ${target.name}`;
    return isOpen(target.id) ? `🚪 Go into the ${target.name}` : `🔒 The ${target.name} opens at ${opensAt(target.id)}`;
  }
  if (target.type === 'leave') return `🚪 Back out to ${/^[kh]-/.test(target.id) ? 'the street' : 'High Street'}`;
  if (target.type === 'counter' && target.sells === 'list') return '🛒 See what there is';
  if (target.type === 'counter') return plugWanted() ? `🔌 Buy the plug for Gela, ${PLUG_COSTS}💰` : '🔧 See the tools for sale';
  if (target.type === 'store') return target.act === 'take' ? '🧺 Load up for the bazaar' : '🧺 Put it all back';
  if (target.type === 'privy') return target.act === 'in' ? '🚻 Use the toilet' : '🚪 Come out';
  if (target.type === 'bed') return '🛏️ Sleep until morning';
  if (target.type === 'shelves') return '🧺 See what there is in store';
  if (target.type === 'plot') return PLOT_PROMPT[target.intent]?.() ?? '';
  const def = ANIMALS[target.kind];
  return target.intent === 'collect'
    ? `Collect ${def.produceEmoji} from the ${def.name.toLowerCase()}`
    : `Feed the ${def.name.toLowerCase()}`;
}

/* What it says, and what is drawn on it where it is pressed with a thumb. The
   telephone's own little pictures are in the words, and there they are hidden:
   the drawing says it. What costs or brings something keeps its coin. */
const LITTLE = /([\p{Extended_Pictographic}\u{FE0F}\u{200D}]+ ?)/u;
function sayOnButton(target, label) {
  const shut = target.type === 'enter' && !isOpen(target.id);
  const said = document.getElementById('actionSay');
  said.replaceChildren(...label.split(LITTLE).filter(Boolean).map((part) => {
    const el = document.createElement('span');
    if (LITTLE.test(part) && !part.includes('💰')) el.className = 'ap-little';
    el.textContent = part;
    return el;
  }));
  const face = target.type === 'plot' && target.intent === 'plant' && state.selectedSeed
    ? FarmIcons.crop(state.selectedSeed) : FarmIcons.draw(FarmIcons.of({ ...target, shut }));
  document.getElementById('actionFace').innerHTML = face;
  document.getElementById('actionPrompt').classList.toggle('told', FarmIcons.told({ ...target, shut }) || (target.type === 'plot' && target.intent === 'plant' && !state.selectedSeed));
}

/* The scene hands this whatever is in reach on every drawn frame, so the
   guard against needless repainting lives here rather than there: what the
   button should say is the only thing that decides whether it has to be
   rewritten, and only this side knows it. The scene tried keying on the
   target and its intent instead, and got it wrong — picking a different seed
   changes the label without changing either. */
let promptTarget = null;
let promptShown = '';

/* Of one kind of work all there is, for the button held down. The rotten ones are
   cleared with the picking; a bed that is not hers yet is never opened by it. */
const GOES_WITH = { harvest: ['harvest', 'clear'], clear: ['harvest', 'clear'], plant: ['plant'], feed: ['feed'], collect: ['collect'] };
/** What there is of it, how much of that the money or the feed goes to, and what it costs. */
function roundOf(target) {
  const does = target && ['plot', 'animal'].includes(target.type) && GOES_WITH[target.intent];
  if (!does) return null;
  let jobs = []; let cost = 0; let can;
  if (target.type === 'plot') {
    if (target.intent === 'plant' && !state.selectedSeed) return null;
    for (let plot = 0; plot < state.unlockedPlots; plot += 1) { const kind = plotIntent(plot); if (does.includes(kind)) jobs.push({ type: 'plot', plot, kind }); }
    const each = target.intent === 'plant' ? CROPS[state.selectedSeed].seedCost : 0;
    const paid = each ? seedBought() : 0; // for already
    can = each ? Math.min(jobs.length, paid + Math.floor(state.coins / each)) : jobs.length;
    cost = Math.max(0, can - paid) * each;
    return { does, jobs, all: jobs.length, can, cost };
  }
  const left = { ...state.inventory }; let all = 0;
  for (const kind of LIVESTOCK_ORDER) {
    const { feed, stateKey } = ANIMALS[kind];
    for (const { id } of state[stateKey]) {
      const action = animalIntent(kind, id);
      if (!does.includes(action)) continue;
      all += 1;
      if (action === 'feed' && (left[feed.good] ?? 0) < feed.amount) continue; // not for her, and perhaps for the next
      if (action === 'feed') left[feed.good] -= feed.amount;
      jobs.push({ type: 'animal', kind, id, action });
    }
  }
  return { does, jobs, all, can: jobs.length, cost };
}
/** What it would be, said on the button for as long as that is held. */
function roundSays(target, r = roundOf(target)) {
  const many = r.can < r.all ? `${r.can} of ${r.all}` : `all ${r.all}`;
  return target.intent === 'plant' ? `Sow ${many}${r.cost ? ` · ${r.cost}💰` : ''}` : target.intent === 'feed' ? `Feed ${many}` : target.intent === 'collect' ? `See to ${many}` : `Pick ${many}`;
}

/* While that is going on nothing is told of every bed; at the end, all of it is. */
const ROUND = { on: null, had: null, compost: 0, done: 0 };
function roundBegins(target) {
  ROUND.on = { type: target.type, intent: target.intent };
  ROUND.had = { ...state.inventory }; ROUND.compost = state.compost; ROUND.done = 0;
}
function roundOver() {
  const { on, had } = ROUND;
  ROUND.on = null;
  if (!on) return;
  const left = roundOf(on);
  const more = Object.keys(had).map((g) => [state.inventory[g] - had[g], GOODS[g]]).filter(([n]) => n > 0).map(([n, g]) => `${n} ${g.emoji}`)
    .concat(state.compost > ROUND.compost ? `${state.compost - ROUND.compost} ${COMPOST.emoji}` : []).join('  ');
  const say = on.intent === 'plant'
    ? (left?.all && !left.can ? `That was all the money goes to: ${left.all} ${left.all === 1 ? 'bed is' : 'beds are'} still empty.` : ROUND.done > 1 ? `${ROUND.done} beds of ${CROPS[state.selectedSeed]?.emoji ?? ''} ${CROPS[state.selectedSeed]?.name.toLowerCase() ?? 'seed'} in the ground.` : '')
    : on.intent === 'feed' ? (left?.all && !left.can ? `That was all the feed there is: ${left.all} still hungry.` : ROUND.done > 1 ? `All ${ROUND.done} fed.` : '')
      : more && `In the storehouse: ${more}`;
  if (say) showToast(say);
}
const quietly = (text) => { if (!ROUND.on) showToast(text); };

/* Held down until its ring is full, the button is for all of them, and says so
   while it fills; let go of before that, it is for the one. */
const HOLD_MS = 480;
const HOLD = { of: null, timer: 0, done: false, since: 0, was: null };
/** Which beds that would be, for as long as it is held: to be seen as they are meant. */
function meant() {
  const r = HOLD.of?.type === 'plot' ? roundOf(HOLD.of) : null;
  return r && r.can === r.all ? new Set(r.jobs.map((j) => j.plot)) : null;
}
function letGo() {
  clearTimeout(HOLD.timer);
  if (!HOLD.of) return;
  HOLD.of = null;
  document.getElementById('actionPrompt').classList.remove('holding');
  showPrompt(promptTarget);
}
function holdDown(since) {
  HOLD.done = false;
  HOLD.since = since;
  const target = promptTarget;
  if (!((roundOf(target)?.can ?? 0) > 1)) return;
  HOLD.of = HOLD.was = target;
  document.getElementById('actionPrompt').classList.add('holding');
  showPrompt(target);
  HOLD.timer = setTimeout(() => {
    HOLD.done = true; // and the finger coming up again is not another press
    letGo();
    if (window.Farm3DScene?.goRound(target)) { feel(24); knowsHow(); }
  }, HOLD_MS);
}
/* A telephone with too much to do hears of the finger coming up after the time is
   out, though it was up long before. It is when that was that counts. */
function cameUp(at, off = false) {
  letGo();
  if (!HOLD.done || at - HOLD.since >= HOLD_MS) return;
  window.Farm3DScene?.halt();
  if (off) return; // and off it, for none
  promptTarget = HOLD.was;
  runPrompt();
}
/* Said once, to somebody who is doing them one by one. */
const HOLD_KEY = 'farmLife3dHeld';
const byOnes = { what: '', at: 0 };
function knowsHow() { try { window.localStorage.setItem(HOLD_KEY, 'yes'); } catch { /* it will be said again */ } }
function oneByOne(target, r) {
  const now = performance.now(); const again = byOnes.what === target.intent && now - byOnes.at < 9000;
  byOnes.what = target.intent; byOnes.at = now;
  if (!again || !(r?.can > 2)) return;
  try { if (window.localStorage.getItem(HOLD_KEY)) return; } catch { return; }
  knowsHow();
  showToast(`Keep ${COARSE?.matches ? 'the button' : 'the button, or space,'} pressed and she sees to all of them.`);
}
/* The same for the space bar. That does the one as it goes down, as it always
   has, and held on to, the others after it. */
const KEY = { of: null, since: 0 };
function keyPressed() {
  const target = promptTarget && { ...promptTarget };
  const many = (roundOf(target)?.can ?? 0) > 1;
  const did = runPrompt();
  KEY.of = did && many ? target : null; KEY.since = performance.now();
  return did;
}
function keyHeld() {
  if (KEY.of && performance.now() - KEY.since > HOLD_MS) { const target = KEY.of; KEY.of = null; if (window.Farm3DScene?.goRound(target)) knowsHow(); }
  return true; // or the page would scroll
}
const keyUp = () => { KEY.of = null; };
/* While she walks, what is on the button changes, and a finger is a while in coming down
   on it and going up again. It is for what was there when it came down. And what costs a
   bed has to have been there a moment before that, or it was meant for what it took the
   place of: 55 coins went that way, on a slow telephone, for wheat that was not picked. */
const DOWN = { of: null, before: null, since: 0 };
const sameWork = (a, b) => !!a && !!b && ['type', 'intent', 'plot', 'kind', 'id'].every((k) => a[k] === b[k]);
const canStill = (t) => (t.type === 'plot' ? plotIntent(t.plot) === t.intent : t.type === 'animal' && animalActionStillValid(t.kind, t.id, t.intent));
function fingerDown() {
  const t = promptTarget; const late = t?.intent === 'unlock' && DOWN.before && performance.now() - DOWN.since < 250;
  DOWN.of = late ? DOWN.before : t && { ...t };
}
function pressed(byFinger) {
  const was = byFinger ? DOWN.of : null; DOWN.of = null; // a key, or a screen reader, is there at once
  if (was && !sameWork(was, promptTarget)) {
    if (canStill(was)) promptTarget = was;
    else if (promptTarget?.intent === 'unlock') return false;
  }
  return runPrompt();
}

function showPrompt(target) {
  if (!sameWork(target, promptTarget)) { DOWN.before = promptTarget; DOWN.since = performance.now(); }
  promptTarget = target;
  const btn = document.getElementById('actionPrompt');
  if (!btn) return;

  const r = target && roundOf(target);
  const holding = HOLD.of !== null && r?.can > 1 && target.type === HOLD.of.type && target.intent === HOLD.of.intent;
  const label = holding ? roundSays(target, r) : promptLabel(target);
  const many = r?.can > 1 && !holding ? r.can : 0;
  /* Spelled out for a screen reader, because "Harvest" alone does not say
     harvest what: this button is the only thing announcing which of sixteen
     tiles she is currently standing on. */
  const described = !label ? ''
    : target.type === 'plot' && !holding ? `${label}, plot ${target.plot + 1}`
      : label;
  if (`${described}|${many}` === promptShown) return;
  const same = promptShown.startsWith(`${described}|`) || (target?.left !== undefined && promptShown.startsWith('✋'));
  promptShown = `${described}|${many}`;

  btn.hidden = !label;

  /* Said out loud as well as drawn. A button's text changing is silent to a
     screen reader unless that button happens to be focused, and this one
     never is while she is being driven — so walking her about was, before
     step 12, a way to play the game that told a player who could not see the
     canvas absolutely nothing. Only arrivals are announced, not departures:
     "nothing in reach" every time she steps off a tile is chatter, and the
     silence says it just as well. */
  const reach = document.getElementById('reachStatus');
  if (reach && described && !same) reach.textContent = described;

  if (!label) return;
  sayOnButton(target, label);
  if (many) btn.dataset.many = `×${many}`; else delete btn.dataset.many; // in no words of its own: it is what is drawn there
  btn.setAttribute('aria-label', described);
}

/** Runs whatever the prompt is offering. True when there was something. */
function runPrompt() {
  const target = promptTarget;
  if (!target) return false;
  if (target.type === 'car' && notDriving()) { SFX.error(); showToast(`🍷 Not after a glass. The car stays where it is until ${clockText(state.sober % DAY_HOURS)}, and one can walk.`); return false; }
  if (target.type === 'car') return !!window.Farm3DScene?.board();
  if (target.type === 'park') return !!window.Farm3DScene?.alight();
  if (target.type === 'halt') return !!window.Farm3DScene?.halt();
  if (target.type === 'enter') return !!window.Farm3DScene?.enter(target.id);
  if (target.type === 'leave') return !!window.Farm3DScene?.leave(target.id);
  /* At Hardware & Feed's counter: the tools are on the Farm City tab, and
     standing here is what opens it for buying. */
  if (target.type === 'look' || (target.type === 'counter' && target.sells === 'list')) { SFX.click(); window.Farm3DBridge.counter.show(target); return true; }
  if (target.type === 'counter' && plugWanted()) return buyPlug();
  if (target.type === 'counter') { setActiveTab('city'); return true; }
  if (target.type === 'bed') return sleepUntilMorning();
  if (target.type === 'shelves') { setActiveTab('market'); return true; }
  if (target.type === 'store') return !!window.Farm3DScene?.store(target.act);
  if (target.type === 'privy') return !!window.Farm3DScene?.privy();
  if (target.town) return !!window.Farm3DScene?.townAct(target);
  window.Farm3DScene?.handsFree();
  const all = roundOf(target);
  if (target.type === 'plot') {
    const kind = plotIntent(target.plot);
    if (!kind) return false;
    /* She is already standing on it, so there is no walk to schedule — this
       is the arrival, not the tap that would have sent her. */
    runPlotIntent(target.plot, kind);
    oneByOne(target, all);
    return true;
  }
  if (!animalActionStillValid(target.kind, target.id, target.intent)) return false;
  runAnimalAction(target.kind, target.id, target.intent);
  oneByOne(target, all);
  return true;
}

{
  const btn = document.getElementById('actionPrompt');
  btn?.addEventListener('click', (e) => { if (HOLD.done) { HOLD.done = false; return; } pressed(e.detail > 0); });
  btn?.addEventListener('pointerdown', (e) => { if (e.isPrimary && e.button === 0) { fingerDown(); holdDown(e.timeStamp); } });
  btn?.addEventListener('pointerup', (e) => cameUp(e.timeStamp));
  btn?.addEventListener('pointercancel', letGo);
  // A finger that slides off it has thought better of it.
  btn?.addEventListener('pointerleave', (e) => cameUp(e.timeStamp, true));
  btn?.addEventListener('pointermove', (e) => {
    const b = btn.getBoundingClientRect();
    if (e.clientX < b.left - 24 || e.clientX > b.right + 24 || e.clientY < b.top - 24 || e.clientY > b.bottom + 24) cameUp(e.timeStamp, true);
  });
  btn?.addEventListener('contextmenu', (e) => e.preventDefault()); // which is what holding on to something is to a telephone
}

/* What there is to say to a neighbour who has asked something: a button to each,
   and a number to each button. Whoever cannot see them is told what they are. */
let answersShown = null;
function showAnswers(answers) {
  if (answers === answersShown) return;
  answersShown = answers;
  const box = document.getElementById('answers');
  box.hidden = !answers;
  document.body.classList.toggle('asked', !!answers); // and in the hand, what is round them makes room
  box.replaceChildren(...(answers ?? []).map(({ key, label }, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.key = key;
    const n = document.createElement('kbd');
    n.textContent = i + 1;
    n.setAttribute('aria-hidden', 'true');
    b.append(n, label);
    b.addEventListener('click', () => window.Farm3DScene?.answer(key));
    return b;
  }));
  if (answers) document.getElementById('reachStatus').textContent = `You can say: ${answers.map(({ label }, i) => `${i + 1}, ${label}`).join('. ')}.`;
}
document.addEventListener('keydown', (e) => {
  if (!answersShown || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const a = answersShown[Number(e.key) - 1];
  if (a) { e.preventDefault(); window.Farm3DScene?.answer(a.key); }
});

/* ------------------------------------------------------------------ */
/* Farm3D bridge — the seam scene.js reads through                       */
/* ------------------------------------------------------------------ */

/* scene.js is a module, loaded for the import map three.js needs, and a
   module's top level cannot see this script's top-level `const`s and `let`s
   — those live in the classic-script global lexical scope, which modules
   don't share. So this is the one deliberate handle the 3D scene gets:
   read-only access to state and the crop table on the way in, the same
   handlePlotTap the 2D grid uses on the way out. Nothing else. `getState`
   returns the live binding rather than a snapshot, since `state` is
   reassigned wholesale on restart (see freshState/migrateSave). */
window.Farm3DBridge = {
  PLOT_COUNT,
  CROPS,
  UPGRADES,
  UPGRADE_ORDER,
  getState: () => state,
  getActiveTab: () => activeTab,
  howOften,
  feel,
  covered: sheetCovers,
  busy: () => LETTER.shown || performance.now() - menuShut < 500,
  plotProgress,
  plotGrowthStage,
  isWilting,
  freshness,
  handlePlotTap,
  /* The walk-to-work loop: name the job at the tile the farmer is sent to,
     check on arrival that it is still that job, and only then run it. */
  plotIntent,
  runPlotIntent,
  setPlotActionHandler(handler) { plotActionHandler = handler; },
  /* Same shape, for the pen: an action (which button was pressed) is already
     known at tap time here, so there is nothing to infer the way plotIntent
     infers one from a bare tap — just whether it is still good on arrival. */
  ANIMALS,
  LIVESTOCK_ORDER,
  GUARDIAN_ORDER,
  handleAnimalTap,
  animalActionValid: animalActionStillValid,
  runAnimalAction,
  setAnimalActionHandler(handler) { animalActionHandler = handler; },
  setStoreHandler(handler) { storeHandler = handler; },
  /* The same clock the 2D sky reads, so the sun over the 3D yard is never
     telling a different time of day than the strip above the UI. */
  daySkyState,
  /* Write the save out now. The scene calls this on exactly one path: the
     player tapping "Reload the farm" after the browser dropped the WebGL
     context and failed to give it back. A reload fires pagehide, which
     already saves — this is here so that the one recovery route in the game
     does not depend on that being true, on the day it stops being true, on a
     phone that is by then demonstrably low on resources. */
  commitSave() {
    state.lastSeenAt = Date.now();
    saveState();
  },
  /* What she can take to market, and what happens when she gets there.

     Nothing leaves the inventory until it is paid for, so a load that never
     arrives costs nothing and a load that arrives cannot be sold twice; see
     "What she has with her" above. The Market tab is untouched and sells
     exactly as it did, to a buyer who comes to the gate. */
  load: {
    arms: () => goodsAt('arms'),
    car: () => goodsAt('car'),
    home: () => goodsAt('home'),
    homeQty: (key) => whereIs(key).home,
    take: takeArmful,
    putBack() { load.arms = {}; },
    stow: stowInCar,
    unloadCar() { load.car = {}; },
    worth: bazaarWorth,
    list: listOf,
  },
  /** Whether the car has been left in the garage, and which way round. */
  garaged: () => state.garaged,
  putAway(how) {
    if (state.garaged === how) return;
    state.garaged = how;
    saveState();
  },
  sellHaul() {
    const sold = [...goodsAt('car')];
    for (const { key, qty } of sold) sellAll(key, qty);
    load.car = {};
    return sold.length;
  },
  announce: showToast,
  /* Khoni's own business: what the bazaar is after, and the errand somebody
     there has given her. The town asks and this side answers for the coins
     and the goods; see "Khoni: the bazaar and the errands" above. */
  khoni: {
    wish: () => ({ key: bazaarWish(), emoji: GOODS[bazaarWish()].emoji }),
    sell: sellAtBazaar,
    dishes: sellDishes,
    brought: (carIsBy) => errandReady() && (state.errand.kind !== 'fetch' || broughtTo(carIsBy).some((g) => g.key === state.errand.good && g.qty >= state.errand.qty)),
    canBring: () => canBring().map((key) => ({ key, emoji: GOODS[key].emoji, price: goodPrice(key), have: state.inventory[key] })),
    // A coin on an easy farm goes further than one on a hard one.
    fee: (coins) => Math.max(1, Math.round(coins * difficulty().price)),
    errand: () => state.errand && { ...state.errand, emoji: state.errand.emoji ?? GOODS[state.errand.good].emoji, have: errandHave(), ready: errandReady() },
    take: takeErrand,
    drop: dropErrand,
    finish: finishErrand,
    run: () => state.stats.errandsRun,
  },
  /* Over a counter: what there is to know for the list, whether a line of it would
     be for nothing, buying it, and the list itself. */
  counter: {
    now: () => atCounterNow(), whyNot, buy: buyOver, ready: () => counterReady().catch(() => {}), open: () => counterOpen(),
    show: (at) => counterReady().then((c) => { atList = at; c.show(at); armBack(); }, () => showToast('📶 The list did not come. Once more, please.')),
    shut: () => counter?.shut(),
    spot: () => counter?.spot(), // where one stands for it, if that is not the counter
    saw: (place, look) => { if (look === 'yarn') { heardOne(place === 'k-merab' ? 'army' : 'toast'); saveState(); } if (look === 'chonguri') window.Farm3DScene?.cry(look); const n = deeds.saw(place, look); if (n) { saveState(); checkAchievements(); } return n; },
  },
  /** How much quicker than usual they are on their feet. */
  pace: () => 1 + Math.max(state.quick && hoursSoFar() < state.quick.until ? state.quick.by : 0, upFresh()) + (state.kept.boots?.until >= state.day ? BOOTS_BY : 0),
  /** Hair, boots, and the roses by the path: whatever of it is to be seen. */
  kept: () => state.kept,
  /** What is played on (piano.js) is heard whatever else is on or off, but for the one button that is for all of it. */
  sound: () => { const volume = masterVolume(); return { volume, music: musicTimer !== null, ctx: touched && volume > 0 && !document.hidden ? getAudioCtx() : null, on: () => { touched = true; setVolume(state.volume || 0.7); } }; },
  piano: {
    now: () => state.kept.piano ?? {},
    /** Somebody has sat down at it: what goes round and round in the background does not play along. */
    sat(so) { atPiano = so; syncMusic(); },
    /** It has been played today; and which of the tunes they have found their way through. */
    played(tune) {
      const was = state.kept.piano ?? { day: 0, learnt: 0 }; const learnt = tune === null ? was.learnt : was.learnt | 2 ** tune;
      if (was.day === state.day && learnt === was.learnt) return;
      state.kept.piano = { day: state.day, learnt };
      if (learnt !== was.learnt) { SFX.achievement(); showToast(canPlay() < 7 ? `🎹 You can play that one now. It is ${canPlay()} of 7.` : '🎹 All seven of them. Somebody over the road has opened a window.'); }
      saveState();
    },
  },
  /** What is cooked with, and where it goes (cook.js). */
  kitchen: {
    store: () => ({ goods: GOODS, of: BAG, bag: state.bag, holds: BAG_HOLDS, have: (key) => whereIs(key).home + whereIs(key).arms }),
    /** One of recipes.js is done, and `n` came of it: what went in is gone now, and not before. */
    made(r, n, i) {
      const all = Object.entries(r.needs); const bag = Object.entries(r.bag ?? {});
      if (all.some(([key, q]) => this.store().have(key) < q) || bag.some(([key, q]) => !(state.bag[key] >= q))) return 0;
      for (const [key, q] of all) { const { home, arms } = whereIs(key); if (q > home) load.arms[key] = arms - (q - home); state.inventory[key] -= q; } // what lies in the car stays there
      for (const [key, q] of bag) { state.bag[key] -= q; if (!state.bag[key]) delete state.bag[key]; }
      state.bag[r.id] = Math.min(BAG_HOLDS, (state.bag[r.id] ?? 0) + n); state.kept.cook = { ...state.kept.cook, day: state.day, of: i, made: (state.kept.cook?.made ?? 0) | 2 ** i };
      SFX.harvest(); saveState(); render(); return n;
    },
    hungry: (key) => mealsAhead() + BAG[key].feeds / 2 <= MOST_MEALS,
    eat(key) {
      if (!(state.bag[key] > 0) || !this.hungry(key)) return '';
      state.bag[key] -= 1; if (!state.bag[key]) delete state.bag[key];
      eat(BAG[key].feeds); SFX.feed(); saveState(); render(); return 'Standing up, at the stove, as it ought to be.';
    },
  },
  /* Whoever lives round number 7, as far as it is kept. */
  neighbours: {
    about: () => ({ day: state.day, weekday: weekday(), tales: state.tales, feast: state.feast, helping, loud: gelaIsAtIt() }),
    /** What stands under the grapes. */
    table: tableNow,
    /** All of it; and `carIsBy`, for what the farmer has along. */
    now: (carIsBy) => ({
      ...window.Farm3DBridge.neighbours.about(), farm: farmSeen(), bag: { ...state.bag }, heard: heardNow(),
      has: Object.fromEntries(broughtTo(carIsBy).map((g) => [g.key, g.qty])),
    }),
    memory: (id) => state.neighbours[id] ?? null,
    /** They have spoken. Met is when there was an answer, or nothing to answer. */
    spoke(id) {
      const m = state.neighbours[id];
      if (!m || m.last === state.day) return;
      m.last = state.day;
      saveState();
    },
    /** An answer to something: whose house it is, and what comes of it. */
    told(id, ask, key, home = id, deed = {}) {
      if (!WHO_IS_BY.includes(id)) return;
      if (ask.includes('/')) { carryOut(home, deed); saveState(); render(); return; } // one step further in something that has been asked already
      const m = state.neighbours[id] ??= { met: state.day, last: state.day, told: {} };
      m.told[ask] = key;
      if (id === home) state.tales[home] ??= { ...taleFrom(state.day), at: { fault: state.day } };
      const t = state.tales[home];
      if (t && ask !== 'first') t.at[ask] = state.day;
      carryOut(home, deed);
      saveState();
      render();
    },
    /** What was wanted has been handed over. */
    brought(home, deed) {
      const { want } = state.tales[home];
      for (const [key, qty] of Object.entries(want ?? {})) state.inventory[key] = Math.max(0, state.inventory[key] - qty);
      state.stats.errandsRun += 1;
      carryOut(home, deed);
      saveState();
      render();
    },
    /** Not going to be brought after all: they ask again another day. */
    giveUp(home) { if (state.tales[home]) { state.tales[home].want = null; saveState(); } },
    listOf: (want) => listOf(Object.entries(want).map(([key, qty]) => ({ emoji: GOODS[key].emoji, qty }))),
    have: (want) => Object.entries(want).map(([key, qty]) => `${GOODS[key].emoji} ${Math.min(qty, state.inventory[key])}/${qty}`).join(' '),
    helpPicks,
    /** Somebody has come to the gate, and it is said once. */
    called(home, text) { const t = state.tales[home]; if (!t || t.called === state.day) return; t.called = state.day; saveState(); showToast(text); },
  },
  /* The story, as far as the town has anything to do with it. */
  story: {
    on: onStory,
    first: () => !!state.story?.first,
    get neighbour() { return NEIGHBOUR; },
    /** And after it: which houses are to be told of something, or where they all are. */
    then: () => (onStory() || !state.feast ? null : notTold().length ? { who: notTold() } : state.feast.at === 'laid' ? { table: true } : null),
    /** Which beds it is about now, if it is about any. */
    beds() {
      const on = onStory();
      const want = on === 'sow' ? 'plant' : on === 'pick' || (on === 'sell' && !withHer() && !inStore()) ? 'harvest' : null;
      return want ? state.plots.map((_, i) => i).filter((i) => i < state.unlockedPlots && plotIntent(i) === want) : [];
    },
    /** Whether they are to be put down at the bus station now: once each time. */
    due() {
      if (!BUS.due || atDoor() || !state.farmer) return false;
      BUS.due = false;
      BUS.at = Date.now();
      return true;
    },
    key: takeKey,
    /** Whether they are in town, and how far off what the map marks is, or null. */
    where(inTown, far, near) { TOLD.inTown = inTown; TOLD.far = far; TOLD.near = near; },
  },
  /* Called by the scene when the car pulls up outside one of the two
     properties. Idempotent and cheap to call repeatedly: driving out to
     look at the villa a second time is a thing a player does, and it should
     say something both times without writing the save twice. */
  visitDreamHome: (key) => {
    const home = DREAM_HOMES[key];
    if (!home) return false;
    const first = !state.seenHomes[key];
    if (first) {
      state.seenHomes[key] = true;
      saveState();
      render();
    }
    showToast(first
      ? `${home.emoji} You've seen the ${home.name}. Now you know what you are saving for.`
      : `${home.emoji} The ${home.name}, still there, still not yours.`);
    return first;
  },
  /* The scene telling the shop whether she is standing in it. See marketOpen
     for why this is a setter the scene pushes rather than something the
     interface asks for. */
  /* The city's counterpart to setMarketOpen. Re-renders on the City tab for
     the same reason the market one does: the buttons carry the reason they
     are disabled, and a tab the player is already looking at when she
     walks up to Hardware & Feed's counter has to change under them. */
  setCityOpen(open) {
    if (open === cityOpen) return;
    cityOpen = open;
    if (activeTab === 'city') render();
  },
  /* Where she is, as far as going to bed and what there is to hear go: whether
     she is at home, what sort of place it is, and how much of the church bell
     gets there. */
  setWhereabouts(where) {
    whereabouts = where;
    showWhereabouts();
  },
  /* Nobody lives here yet; and there is something to see. */
  atDoor,
  pictureUp,
  comeIn,
  /* Whether a place has its door open at this hour, and what is said if not. */
  isOpen,
  opensAt,
  shutsAt,
  opening: OPENING,
  canSleep,
  sleep: sleepUntilMorning,
  setMarketOpen(open) {
    if (open === marketOpen) return;
    marketOpen = open;
    /* The whole render, not renderMarket alone: the barns are their own
       section rendered from render()'s market branch rather than from inside
       renderMarket, so refreshing only the latter left the Build buttons
       greyed out after she had arrived. The tab redraws once a second
       regardless, so this is about the second in between. */
    if (activeTab === 'market') render();
  },
  /* Step 6's proximity loop: the scene says what is in reach and asks what it
     would mean, the interface offers it, and Space or the button runs it. */
  animalIntent,
  showPrompt,
  showAnswers,
  runPrompt, keyPressed, keyHeld, keyUp, roundOf, roundBegins, roundOver, meant,
  /* Which plot the keyboard is on, or null when the grid does not have focus
     — step 12's other half. The scene tints that tile where it really
     stands, which is the whole reason the grid no longer needs to paint a
     2D face of it over the canvas in the wrong place. */
  selectedPlot: () => (plotGridFocused ? selectedPlot : null),
  /* Step 13: the calendar the 3D yard turns its orchard and its ground by,
     and how close the next hurricane is, for the rain and cloud it builds
     in with. */
  currentSeason,
  stormProximity,
  /* Something to be heard through, if anybody is to hear it: how loud, and what
     by. Not before the page has been touched, or a browser will not have it. */
  loudspeaker() {
    const volume = state.natureOn && !state.gameOver ? masterVolume() : 0;
    return { volume, ctx: touched && volume > 0 && !document.hidden ? getAudioCtx() : null };
  },
};

/* ------------------------------------------------------------------ */
/* Animals tab                                                          */
/* ------------------------------------------------------------------ */

function animalSignature(animal, def, ready) {
  // A dog's buttons depend on which livestock is actually in the pens, so the
  // signature tracks that rather than a single can-feed flag.
  const supply = def.eatsLivestock
    ? DOG_PREY_ORDER.map((k) => (state[ANIMALS[k].stateKey].length > 0 ? '1' : '0')).join('')
    : (canFeed(def) ? 'fed' : 'nofood');
  const hungry = `${isStarving(animal) ? 'starving' : 'hungry'}:${supply}`;
  // A guardian on duty has no "ready" step — its shift just runs down.
  if (def.guards) {
    if (animal.state === 'producing') return 'onduty';
    return hungry;
  }
  if (ready) return 'ready';
  if (animal.state === 'producing') return 'producing';
  return hungry;
}

function buildAnimalCard(card, animal, kind, def, ready, sig) {
  card.className = 'animal-card';
  card.innerHTML = '';

  const emoji = document.createElement('div');
  emoji.className = 'animal-emoji';
  emoji.textContent = def.emoji;
  emoji.setAttribute('aria-hidden', 'true');
  card.appendChild(emoji);

  const stateLabel = document.createElement('div');
  const btn = document.createElement('button');
  btn.className = 'animal-btn';

  if (ready && !def.guards) {
    stateLabel.className = 'animal-state ready';
    stateLabel.textContent = `${def.produceEmoji} Ready!`;
    card.appendChild(stateLabel);

    btn.textContent = `Collect ${def.produceEmoji}`;
    btn.onclick = () => handleAnimalTap(kind, animal.id, 'collect');
    card.appendChild(btn);
  } else if (animal.state === 'producing') {
    const onDuty = Boolean(def.guards);
    stateLabel.className = `animal-state ${onDuty ? 'onduty' : 'producing'}`;
    stateLabel.textContent = onDuty ? '🛡️ On duty' : 'Producing...';
    card.appendChild(stateLabel);

    const bar = document.createElement('div');
    bar.className = 'animal-progress';
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', onDuty ? `${def.name} on duty` : `${def.name} production`);
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    const fill = document.createElement('div');
    fill.className = 'animal-progress-fill';
    bar.appendChild(fill);
    card.appendChild(bar);

    btn.textContent = onDuty ? 'On duty' : 'Producing...';
    btn.disabled = true;
    card.appendChild(btn);
  } else {
    const starving = isStarving(animal);
    if (starving) card.classList.add('starving');
    stateLabel.className = `animal-state hungry${starving ? ' starving' : ''}`;
    stateLabel.textContent = starving ? '💀 Starving!' : 'Hungry';
    card.appendChild(stateLabel);

    // How long the animal has left before it starves.
    const bar = document.createElement('div');
    bar.className = 'animal-progress';
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', `${def.name} time left before starving`);
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    const fill = document.createElement('div');
    fill.className = 'animal-progress-fill hunger';
    bar.appendChild(fill);
    card.appendChild(bar);

    if (def.eatsLivestock) {
      // A dog gets one button per animal it could be fed, since which one you
      // give up is the whole decision.
      DOG_PREY_ORDER.forEach((prey) => {
        const preyDef = ANIMALS[prey];
        const available = state[preyDef.stateKey].length;
        const feedBtn = document.createElement('button');
        feedBtn.className = 'animal-btn prey-btn';
        feedBtn.textContent = `${preyDef.emoji} ${hoursText(DOG_PREY[prey].shiftHours)}`;
        feedBtn.disabled = available === 0;
        feedBtn.setAttribute(
          'aria-label',
          `Slaughter a ${preyDef.name} to feed this dog for ${hoursText(DOG_PREY[prey].shiftHours, true)}`
          + ` (${available} available)`,
        );
        feedBtn.onclick = () => handleAnimalTap(kind, animal.id, 'feedDog', prey);
        card.appendChild(feedBtn);
      });
    } else {
      btn.textContent = feedLabel(def);
      btn.disabled = !canFeed(def);
      btn.setAttribute(
        'aria-label',
        `Feed this ${def.name} ${def.feed.amount} ${GOODS[def.feed.good].name}`,
      );
      btn.onclick = () => handleAnimalTap(kind, animal.id, 'feed');
      card.appendChild(btn);
    }

    const sellBtn = document.createElement('button');
    sellBtn.className = 'animal-btn-sell';
    const refund = Math.round(def.buyBaseCost * ANIMAL_SELL_REFUND_RATE);
    sellBtn.textContent = `Sell (${refund}💰)`;
    sellBtn.onclick = () => sellAnimal(kind, animal.id);
    card.appendChild(sellBtn);
  }

  card.dataset.sig = sig;
  card.dataset.animalId = String(animal.id);
}

function renderAnimalList(kind) {
  const def = ANIMALS[kind];
  const list = state[def.stateKey];
  const container = document.getElementById(kind + 'List');

  if (list.length === 0) {
    const plural = def.pluralName || `${def.name.toLowerCase()}s`;
    const message = `No ${plural} yet — buy one below!`;
    if (container.firstElementChild?.tagName !== 'P') {
      container.innerHTML = '';
      const empty = document.createElement('p');
      empty.textContent = message;
      container.appendChild(empty);
    }
    return;
  }

  // Drop the "none yet" placeholder and any cards for sold animals.
  if (container.firstElementChild?.tagName === 'P') container.innerHTML = '';
  while (container.children.length > list.length) {
    container.removeChild(container.lastElementChild);
  }
  while (container.children.length < list.length) {
    container.appendChild(document.createElement('div'));
  }

  list.forEach((animal, i) => {
    const card = container.children[i];
    const progress = animalProgress(animal, def);
    const ready = animal.state === 'producing' && progress >= 1;
    const sig = animalSignature(animal, def, ready);

    if (card.dataset.sig !== sig || card.dataset.animalId !== String(animal.id)) {
      buildAnimalCard(card, animal, kind, def, ready, sig);
    }

    const fill = card.querySelector('.animal-progress-fill');
    if (fill) {
      // The same bar shows production while fed and hunger while not.
      const hungry = fill.classList.contains('hunger');
      const percent = Math.round((hungry ? fedness(animal) : progress) * 100);
      fill.style.width = `${percent}%`;
      fill.parentElement.setAttribute('aria-valuenow', String(percent));
    }
  });
}

/* Coverage is the whole point of owning guardians, so it gets its own line
   rather than being something the player has to infer from lost animals. */
function renderGuardStatus(kind) {
  const el = document.getElementById(`${kind}GuardStatus`);
  if (!el) return;

  const def = ANIMALS[kind];
  const charges = guardedCount(kind);
  const noun = kind === 'dog'
    ? (charges === 1 ? 'animal' : 'animals')
    : (charges === 1 ? 'planted plot' : 'planted plots');
  const onDuty = onDutyCount(kind);
  const covered = Math.min(guardCapacity(kind), charges);
  const short = covered < charges;

  let text;
  if (charges === 0) {
    text = kind === 'dog'
      ? 'No livestock to guard yet.'
      : 'Nothing planted to guard yet.';
  } else if (onDuty === 0) {
    text = `⚠️ No ${pluralOf(def)} on duty — all ${charges} ${noun} unguarded.`;
  } else if (short) {
    const needed = Math.ceil(charges / GUARD_CAPACITY) - onDuty;
    text = `⚠️ ${onDuty} on duty, covering ${covered} of ${charges} ${noun}`
      + ` — feed or buy ${needed} more.`;
  } else {
    text = `🛡️ ${onDuty} on duty — all ${charges} ${noun} covered.`;
  }

  el.textContent = text;
  el.classList.toggle('short', charges > 0 && short);
}

/* Why feeding this kind would fail outright — pulled out for the same
   reason plantBlocker was: the tap handler needs the answer before it sends
   the farmer walking, not after. */
function feedBlocker(def) {
  if (canFeed(def)) return null;
  const good = GOODS[def.feed.good];
  return `A ${def.name} needs ${def.feed.amount} ${good.name} — grow `
    + `${CROPS[def.feed.good] ? 'and harvest it on the Farm tab' : 'some first'}.`;
}

function feedAnimal(kind, id) {
  const def = ANIMALS[kind];
  // Dogs are fed livestock, which is a different transaction entirely.
  if (def.eatsLivestock) return;
  const animal = state[def.stateKey].find((a) => a.id === id);
  if (!animal || animal.state !== 'hungry') return;
  // The blocker was already asked before any walk started; a failure here
  // only means the world moved while she crossed the yard, and the job is
  // silently dropped rather than explained a second time.
  if (!canFeed(def)) return;
  state.inventory[def.feed.good] -= def.feed.amount;
  animal.state = 'producing';
  animal.feedAt = nowSec();
  animal.starvesAt = null;
  animal.starvingWarned = false;
  SFX.feed();
  ROUND.done += 1;
  saveState();
  render();
}

/* Take an animal out of the pen for the dog. A hungry one goes first — no
   sense destroying a production cycle that is already half run. */
function pickForSlaughter(kind) {
  const list = state[ANIMALS[kind].stateKey];
  const idle = list.findIndex((a) => a.state === 'hungry');
  return idle === -1 ? (list.length > 0 ? 0 : -1) : idle;
}

// Same job as feedBlocker, for the one prey button under a dog's card.
function feedDogBlocker(prey) {
  const preyDef = ANIMALS[prey];
  return pickForSlaughter(prey) === -1
    ? `No ${pluralOf(preyDef)} to spare — a dog only eats livestock, so buy one from the pens below.`
    : null;
}

function feedDog(id, prey) {
  const def = ANIMALS.dog;
  const dog = state[def.stateKey].find((a) => a.id === id);
  if (!dog || dog.state !== 'hungry') return;

  const preyDef = ANIMALS[prey];
  const shift = DOG_PREY[prey];
  if (!preyDef || !shift) return;

  // Both the blocker above and the confirmation below already ran before any
  // walk started (see handleAnimalTap) — a miss here means the world moved
  // while she crossed the yard, so the job is dropped rather than asked
  // about a second time.
  const idx = pickForSlaughter(prey);
  if (idx === -1) return;

  state[preyDef.stateKey].splice(idx, 1);
  dog.state = 'producing';
  dog.feedAt = nowSec();
  dog.shiftHours = shift.shiftHours;
  dog.starvesAt = null;
  dog.starvingWarned = false;
  SFX.feed();
  showToast(`🐕 Slaughtered a ${preyDef.name} — the dog is on watch for ${hoursText(shift.shiftHours, true)}.`);
  saveState();
  render();
}

/* ------------------------------------------------------------------ */
/* Guardians and raids                                                   */
/* ------------------------------------------------------------------ */

/* One fed guardian can only be in so many places at once. Each covers this
   many of its charges — livestock for a dog, planted plots for a cat — so a
   farm that grows has to grow its guard with it. A full sixteen-plot field
   takes four cats; a dozen animals take three dogs. */
const GUARD_CAPACITY = 4;

// A guardian is only protecting while its last meal lasts.
function onDutyCount(kind) {
  const def = ANIMALS[kind];
  return state[def.stateKey].filter(
    (a) => a.state === 'producing' && animalProgress(a, def) < 1,
  ).length;
}

function isOnDuty(kind) {
  return onDutyCount(kind) > 0;
}

// What a guardian kind is responsible for: dogs count the herd, cats count
// the crops actually in the ground.
function guardedCount(kind) {
  if (kind === 'dog') {
    return LIVESTOCK_ORDER.reduce((n, k) => n + state[ANIMALS[k].stateKey].length, 0);
  }
  return state.plots.filter((p) => p.crop && CROPS[p.crop] && !p.rotten).length;
}

function guardCapacity(kind) {
  return onDutyCount(kind) * GUARD_CAPACITY;
}

/* 1 = every charge covered, 0 = none. Cover a fraction of the farm and you
   turn away that fraction of raids: one dog watching eight animals is in the
   right place half the time. */
function guardCoverage(kind) {
  const charges = guardedCount(kind);
  if (charges === 0) return 1; // nothing to lose
  return clamp01(guardCapacity(kind) / charges);
}

// Guardians have no produce to collect, so their shift simply ends.
function updateGuardians() {
  let changed = false;
  GUARDIAN_ORDER.forEach((kind) => {
    const def = ANIMALS[kind];
    state[def.stateKey].forEach((a) => {
      if (a.state === 'producing' && animalProgress(a, def) >= 1) {
        becomeHungry(a);
        changed = true;
      }
    });
  });
  if (changed) saveState();
}

function scheduleRaid([least, most]) {
  return Date.now() + raidGap((least + Math.random() * (most - least)) * hourMs());
}

function pluralOf(def) {
  return def.pluralName || `${def.name.toLowerCase()}s`;
}

/* ------------------------------------------------------------------ */
/* Raids you can actually watch                                         */
/* ------------------------------------------------------------------ */

const RAID_FX_MS = 2400;
const RAID_CROW_COUNT = 3;

let raidFxRunning = false;

function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* Where the raid is aimed. When the player is looking at the tab that owns
   the target, the attacker goes for the real tile or card; otherwise it
   crosses the middle of the screen, so a raid is never silent just because
   you happened to be in the market at the time. */
function raidTargetRect(el) {
  const rect = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
  if (rect && (rect.width > 0 || rect.height > 0)) return rect;
  return {
    left: window.innerWidth / 2 - 24,
    top: window.innerHeight / 2 - 24,
    width: 48,
    height: 48,
  };
}

// A red pulse on whatever was just taken, so the loss has a location.
function flashRaidTarget(el) {
  if (!el || !el.classList || reducedMotion()) return;
  el.classList.remove('raid-hit');
  void el.offsetWidth; // restart it if the class is already on
  el.classList.add('raid-hit');
  setTimeout(() => el.classList.remove('raid-hit'), 900);
}

/* attacker: 'crow' | 'wolf'. defender: 'cat' | 'dog' | null.
   Presentation only — the outcome is decided and saved before this runs, so a
   reload mid-flight loses nothing but the animation. */
function playRaidFx({ attacker, defender, targetEl }) {
  const layer = document.getElementById('fxLayer');
  if (!layer || reducedMotion()) return;
  // One raid on screen at a time; two overlapping would just read as noise.
  if (raidFxRunning) return;
  raidFxRunning = true;

  /* Keep the whole set piece on screen. A target can sit low in a tall grid or
     be scrolled half out of view, and both the attacker and the defender need
     room either side of it to arrive and leave again. */
  const rect = raidTargetRect(targetEl);
  const span = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  const x = span(rect.left + rect.width / 2, window.innerWidth * 0.25, window.innerWidth * 0.75);
  const y = span(rect.top + rect.height / 2, window.innerHeight * 0.3, window.innerHeight * 0.7);
  const actors = [];

  const place = (el) => {
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    layer.appendChild(el);
    actors.push(el);
  };

  if (attacker === 'crow') {
    for (let i = 0; i < RAID_CROW_COUNT; i += 1) {
      const crow = document.createElement('span');
      crow.className = `raid-actor crow ${defender ? 'flees' : 'steals'}`;
      crow.textContent = '\uD83D\uDC26';
      crow.style.setProperty('--lane', String(i - 1)); // fan them out
      crow.style.animationDelay = `${(i * 0.14).toFixed(2)}s`;
      place(crow);
    }
  } else {
    const wolf = document.createElement('span');
    wolf.className = `raid-actor wolf ${defender ? 'flees' : 'steals'}`;
    wolf.textContent = '\uD83D\uDC3A';
    place(wolf);
  }

  if (defender) {
    const guard = document.createElement('span');
    guard.className = `raid-actor guard ${defender}`;
    guard.textContent = ANIMALS[defender].emoji;
    place(guard);
  }

  setTimeout(() => {
    actors.forEach((el) => el.remove());
    raidFxRunning = false;
  }, RAID_FX_MS + 400);
}

function resolveWolfRaid() {
  // A fence that somebody has seen to, while it holds (tales.js); or a car that drives past (deeds.js).
  const held = herdSize() > 0 && (state.tales.merab?.fence >= state.day ? '🔨 A wolf tried the fence. Merab’s boards held.' : state.kept.patrol >= state.day && '🚓 A wolf got as far as the gate, and a police car came by. It has remembered something that it had to do.');
  if (held) { showToast(held); return; }
  const guarded = isOnDuty('dog');
  // Full cover always turns the wolf away; partial cover does so in
  // proportion, which is what makes a bigger herd need more dogs.
  if (Math.random() < guardCoverage('dog')) {
    if (guarded) {
      SFX.collect();
      showToast('🐕 Your dogs chased off a wolf!');
      // Show the dog earning its keep — otherwise the only sign a guardian
      // ever did anything is a line of text.
      View.raid({ attacker: 'wolf', defender: 'dog', target: { herd: true } });
    }
    return;
  }
  const herd = [];
  LIVESTOCK_ORDER.forEach((kind) => {
    state[ANIMALS[kind].stateKey].forEach((animal) => herd.push({ kind, id: animal.id }));
  });
  if (herd.length === 0) return; // nothing out there to take
  // And one who does not sleep, over the side street, and says so.
  if (state.tales.zhuzhuna?.part >= 1 && (state.hour >= 21 || state.hour < 6) && Math.random() < 0.5) {
    showToast('📣 “GET AWAY FROM THERE!” Zhuzhuna has seen a wolf off from her balcony. The whole street is awake.');
    return;
  }

  const taken = herd[Math.floor(Math.random() * herd.length)];
  const def = ANIMALS[taken.kind];
  const list = state[def.stateKey];
  // Grab the card before the animal is removed and the card goes with it.
  const target = { animal: taken };
  View.flash(target);
  View.raid({ attacker: 'wolf', defender: null, target });
  list.splice(list.findIndex((a) => a.id === taken.id), 1);
  SFX.error();
  showToast(guarded
    ? `🐺 Your dogs were spread too thin — a wolf took one of your ${pluralOf(def)}!`
      + ` Each dog on duty only covers ${GUARD_CAPACITY} animals.`
    : `🐺 A wolf took one of your ${pluralOf(def)}! A fed dog would have chased it off.`);
}

function resolvePestRaid() {
  if (state.kept.coat >= state.day && guardedCount('cat') > 0) { showToast('👮 The crows have had a look at the one in uniform, and have gone next door.'); return; }
  const guarded = isOnDuty('cat');
  if (Math.random() < guardCoverage('cat')) {
    if (guarded) {
      SFX.collect();
      showToast('🐈 Your cats saw off the crows!');
      View.raid({ attacker: 'crow', defender: 'cat', target: { field: true } });
    }
    return;
  }
  const planted = state.plots
    .map((plot, index) => ({ plot, index }))
    .filter(({ plot }) => plot.crop && CROPS[plot.crop] && !plot.rotten);
  if (planted.length === 0) return;

  const hit = planted[Math.floor(Math.random() * planted.length)];
  const crop = CROPS[hit.plot.crop];
  const target = { plot: hit.index };
  View.flash(target);
  View.raid({ attacker: 'crow', defender: null, target });
  state.plots[hit.index] = emptyPlot();
  SFX.error();
  showToast(guarded
    ? `🐦 Your cats were spread too thin — crows ate your ${crop.name}!`
      + ` Each cat on duty only covers ${GUARD_CAPACITY} plots.`
    : `🐦 Crows ate your ${crop.name}! A fed cat would have kept them off.`);
}

// Raids that came due while the tab was closed are rescheduled rather than
// resolved, so an overnight break cannot wipe a farm out.
function updateRaids() {
  const now = Date.now();
  let changed = false;
  // Nor on her first day, when the one bed she ever sowed would be the one they eat.
  const spared = !!onStory() && state.day < 2;

  if (now >= state.nextWolfRaidAt) {
    if (!spared && now - state.nextWolfRaidAt < RAID_STALE_MS) resolveWolfRaid();
    state.nextWolfRaidAt = scheduleRaid(WOLF_RAID_HOURS);
    changed = true;
  }
  if (now >= state.nextPestRaidAt) {
    if (!spared && now - state.nextPestRaidAt < RAID_STALE_MS) resolvePestRaid();
    state.nextPestRaidAt = scheduleRaid(PEST_RAID_HOURS);
    changed = true;
  }
  if (changed) saveState();
}

function collectAnimal(kind, id) {
  const def = ANIMALS[kind];
  const animal = state[def.stateKey].find((a) => a.id === id);
  if (!animal || animal.state !== 'producing') return;
  if (animalProgress(animal, def) < 1) return;
  if (def.forBeds) state.compost += def.produceYield;
  else state.inventory[def.produceKey] += def.produceYield;
  SFX.collect();
  View.float({ animal: { kind, id } }, `+${def.produceYield} ${def.produceEmoji}`, 'gain');
  quietly(def.forBeds
    ? `Collected ${def.produceYield}x ${def.produceEmoji} compost. It goes into the next beds you sow, and they are ready a quarter sooner.`
    : `Collected ${def.produceYield}x ${def.produceEmoji}`);
  becomeHungry(animal);
  saveState();
  render();
}

function sellAnimal(kind, id) {
  const def = ANIMALS[kind];
  const list = state[def.stateKey];
  const idx = list.findIndex((a) => a.id === id);
  if (idx === -1 || list[idx].state !== 'hungry') return;
  const refund = Math.round(def.buyBaseCost * ANIMAL_SELL_REFUND_RATE);

  // Selling is irreversible and buying back costs more than the refund, so
  // the Sell button sitting right under Feed deserves a check.
  const buyBack = buyAnimalCost(kind);
  const confirmed = window.confirm(
    `Sell this ${def.name} for ${refund} coins?\n\n`
    + `Buying another would cost ${buyBack} coins.`,
  );
  if (!confirmed) return;

  list.splice(idx, 1);
  state.coins += refund;
  SFX.sell();
  showToast(`Sold ${def.name} for ${refund}💰 — buying another now costs ${buyAnimalCost(kind)}💰.`);
  saveState();
  render();
}

function buyAnimalCost(kind) {
  const def = ANIMALS[kind];
  const owned = state[def.stateKey].length;
  return def.buyBaseCost + owned * def.costIncrement;
}

/* The long house gate. Every buy button on this tab reads through it, and so
   does buyAnimal itself — the button's disabled state is a courtesy to the
   player and the check in the action is the rule, because a keyboard, a
   queued walk or a stale render can all reach the action without going
   through a button that was drawn a moment ago. */
function renderBuyButtons() {
  ANIMAL_ORDER.forEach((kind) => {
    const def = ANIMALS[kind];
    const cost = buyAnimalCost(kind);
    const btn = document.getElementById('buy' + kind[0].toUpperCase() + kind.slice(1) + 'Btn');
    if (!state.pasture) {
      // Says what is missing rather than what it costs. A greyed-out button
      // showing a price the player can afford is a bug report waiting to be
      // filed.
      btn.textContent = `${def.name} — needs the long house`;
      btn.disabled = true;
      btn.onclick = null;
      return;
    }
    btn.textContent = `Buy ${def.name} (${cost}💰)`;
    btn.disabled = state.coins < cost;
    btn.onclick = () => buyAnimal(kind);
  });

  const btn = document.getElementById('buyPastureBtn');
  const note = document.getElementById('pastureNote');
  if (!btn || !note) return;
  btn.hidden = Boolean(state.pasture);
  note.hidden = Boolean(state.pasture);
  if (!state.pasture) {
    btn.textContent = `Stock the long house (${PASTURE_COST}💰)`;
    btn.disabled = state.coins < PASTURE_COST;
    btn.onclick = buyPasture;
  }
}

function buyPasture() {
  if (state.pasture) return;
  if (state.coins < PASTURE_COST) {
    SFX.error();
    showToast('Not enough coins!');
    return;
  }
  state.coins -= PASTURE_COST;
  state.pasture = true;
  SFX.buy();
  showToast('🌱 The long house is bedded down — the herd has somewhere to live.');
  saveState();
  render();
}

function buyAnimal(kind) {
  const def = ANIMALS[kind];
  const cost = buyAnimalCost(kind);
  if (!state.pasture) {
    SFX.error();
    showToast('Stock the long house first — there is nowhere to keep it.');
    return;
  }
  if (state.coins < cost) {
    SFX.error();
    showToast('Not enough coins!');
    return;
  }
  state.coins -= cost;
  state[def.stateKey].push(becomeHungry({ id: state.nextAnimalId++ }));
  SFX.buy();
  showToast(`Bought a new ${def.name}!`);
  saveState();
  render();
}

/* Whether the action a job was queued for is still the right one to run —
   asked again on arrival, mirroring plotIntent. An animal that was sold,
   fed some other way, or already collected while she crossed the yard no
   longer wants what the tap was for. */
function animalActionStillValid(kind, id, action, extra) {
  const def = ANIMALS[kind];
  const animal = state[def.stateKey].find((a) => a.id === id);
  if (!animal) return false;
  if (action === 'collect') return animal.state === 'producing' && animalProgress(animal, def) >= 1;
  if (action === 'feed') return animal.state === 'hungry' && canFeed(def);
  if (action === 'feedDog') return animal.state === 'hungry' && pickForSlaughter(extra) !== -1;
  return false;
}

// Where an action actually runs, once whether it should have already been
// decided. Mirrors runPlotIntent: naming what happens, apart from whether.
function runAnimalAction(kind, id, action, extra) {
  if (action === 'collect') collectAnimal(kind, id);
  else if (action === 'feed') feedAnimal(kind, id);
  else if (action === 'feedDog') feedDog(id, extra);
}

/* The 3D scene installs a handler here, exactly like plotActionHandler —
   same contract, same fallback to running on the spot with no scene, no
   farmer chosen, or reduced motion. */
let animalActionHandler = null;
let storeHandler = null;

function handleAnimalTap(kind, id, action, extra) {
  const blocked = action === 'feed' ? feedBlocker(ANIMALS[kind])
    : action === 'feedDog' ? feedDogBlocker(extra)
    : null;
  if (blocked) {
    SFX.error();
    showToast(blocked);
    return;
  }
  // Losing a cow or a sheep is expensive enough to be worth confirming, and
  // that has to happen now — walking the length of the yard and only then
  // asking "are you sure?" would mean walking back empty-handed on No.
  if (action === 'feedDog' && SLAUGHTER_CONFIRM.includes(extra)) {
    const preyDef = ANIMALS[extra];
    const shift = DOG_PREY[extra];
    const confirmed = window.confirm(
      `Slaughter a ${preyDef.name} to feed this dog?\n\n`
      + `It keeps the dog on duty for ${hoursText(shift.shiftHours, true)}. The `
      + `${preyDef.name} is gone for good.`,
    );
    if (!confirmed) return;
  }
  if (animalActionHandler && animalActionHandler(kind, id, action, extra)) return;
  runAnimalAction(kind, id, action, extra);
}

/* ------------------------------------------------------------------ */
/* Upgrades                                                             */
/* ------------------------------------------------------------------ */

function buyUpgrade(key) {
  const def = UPGRADES[key];
  const level = upgradeLevel(key);
  if (level >= def.maxLevel) return;
  /* Checked here as well as on the button. The button is what the player
     sees; this is what actually holds, and the two are not the same thing —
     a stale render, a keyboard activating a control mid-drive, or anything
     else reaching this function directly would otherwise walk straight past
     a disabled attribute. */
  if (!cityOpen) { cityRefusal(); return; }

  const cost = upgradeCost(key);
  if (state.coins < cost) {
    SFX.error();
    showToast('Not enough coins!');
    return;
  }

  state.coins -= cost;
  state.upgrades[key] = level + 1;
  SFX.unlockPlot();
  showToast(`${def.name} upgraded to level ${level + 1}!`);
  saveState();
  render();
}

/* Whether the market will sell her anything, which is a question about where
   she is standing rather than about what she can afford. Goods are sold from
   the farm as they always were — a buyer comes to you — but buying means
   going to the market, which means the car and the road.

   Starts open, and that default is load-bearing rather than tidy. The scene
   owns this value and sets it false on its first frame, so on any build where
   there is no scene to own it — WebGL refused, the module failed to load, a
   browser that cannot run it at all — the shop stays open and the game stays
   playable. A gate whose closed state is the failure mode is a gate that
   eventually locks someone out of their own save.

   Not persisted, for the same reason it is not a purchase: it is where she is
   standing this second, and a reloaded farm starts her at the gate. */
let marketOpen = true;

/* The city's gate, which is the market's gate again for a different place.

   The two shops sell different things and stand twenty-five units apart:
   the market village trades farming goods — it buys your harvest, and it
   sells the barns you keep it in — and the city sells the tools and
   chemicals that make the farm better. Splitting them is what makes either
   worth driving to; one counter selling everything is a menu with a
   distance in front of it.

   Same default as marketOpen, and load-bearing for the same reason: a build
   where the scene never starts leaves both shops open rather than locking
   the player out of half the game. */
let cityOpen = true;

/* What the player is told when one is shut, in one place per shop: the
   buttons say it short, the toast says it whole, and both would otherwise
   drift. Two pairs rather than one parameterised pair, because the second
   halves say genuinely different things — the market's mentions that
   selling still works from the farm, which is not true of anything the city
   sells. */
const SHUT_SHORT = '🚗 At the market';
const SHUT_LONG = 'Drive the car to the market to buy this — selling works from home.';
const CITY_SHORT = '🏙️ Farm City';
const CITY_LONG = 'Walk into Hardware & Feed on Farm City\'s High Street and up to its '
  + 'counter to buy this — the tools are sold there, not at the farm.';

/* Two reasons, and which it is matters: one is put right by driving there and
   the other by going to bed. */
const marketServes = () => marketOpen && isOpen('market');
const marketShutShort = () => (marketOpen ? `🔒 Opens ${opensAt('market')}` : SHUT_SHORT);
const marketShutLong = () => (marketOpen ? `The market is shut for the night. It opens at ${opensAt('market')}.` : SHUT_LONG);

function shopRefusal() {
  SFX.error();
  showToast(marketShutLong());
}

function cityRefusal() {
  SFX.error();
  showToast(CITY_LONG);
}

function renderUpgrades() {
  const list = document.getElementById('upgradeList');

  if (list.children.length !== UPGRADE_ORDER.length) {
    list.innerHTML = '';
    UPGRADE_ORDER.forEach((key) => {
      const def = UPGRADES[key];
      const item = document.createElement('div');
      item.className = 'upgrade-item';
      item.innerHTML = `
        <div class="item-emoji" aria-hidden="true">${def.emoji}</div>
        <div class="upgrade-name">${def.name}</div>
        <div class="upgrade-effect"></div>
        <div class="upgrade-level"></div>
      `;
      const btn = document.createElement('button');
      btn.addEventListener('click', () => buyUpgrade(key));
      item.appendChild(btn);
      list.appendChild(item);
    });
  }

  UPGRADE_ORDER.forEach((key, i) => {
    const def = UPGRADES[key];
    const level = upgradeLevel(key);
    const maxed = level >= def.maxLevel;
    const item = list.children[i];

    item.classList.toggle('maxed', maxed);
    // Show what the upgrade is currently doing, or what the first level buys.
    item.querySelector('.upgrade-effect').textContent =
      level > 0 ? def.describe(level) : `Next: ${def.describe(1)}`;
    item.querySelector('.upgrade-level').textContent = `Level ${level} / ${def.maxLevel}`;

    const btn = item.querySelector('button');
    if (maxed) {
      btn.textContent = 'Maxed out';
      btn.disabled = true;
      btn.setAttribute('aria-label', `${def.name} is fully upgraded`);
    } else {
      const cost = upgradeCost(key);
      /* The price is shown either way. A shut shop should say "not here",
         not "not for you" — a player deciding whether the drive is worth
         making needs to know what it would cost when they arrive. */
      btn.textContent = cityOpen ? `Upgrade (${cost}💰)` : `${CITY_SHORT} · ${cost}💰`;
      btn.disabled = !cityOpen || state.coins < cost;
      btn.setAttribute('aria-label', cityOpen
        ? `Upgrade ${def.name} to level ${level + 1} for ${cost} coins`
        : `${def.name}, level ${level + 1}, ${cost} coins. ${CITY_LONG}`);
    }
  });

  /* One line above the list saying what the greyed-out buttons are waiting
     for. Without it the whole section reads as broken rather than as shut:
     "disabled" is not a reason, and a button that has never worked for this
     player has no history to infer one from. */
  const note = document.getElementById('cityNote');
  if (note) {
    note.textContent = cityOpen ? '' : CITY_LONG;
    note.hidden = cityOpen;
  }
}

/* ------------------------------------------------------------------ */
/* Market tab                                                           */
/* ------------------------------------------------------------------ */

/* What the bazaar is good for today, and the way to it that is a button. */
function renderBazaar() {
  const wish = GOODS[bazaarWish()];
  document.getElementById('bazaarSays').textContent = 'The bazaar in Khoni pays a quarter more than a buyer who '
    + `comes to the gate, and today three quarters more for ${wish.emoji} ${wish.name.toLowerCase()}. It is open from `
    + `${opensAt('bazaar')} to ${shutsAt('bazaar')}. The farmer can carry ${ARMFUL} things there; the car takes the lot.`
    + (talkedOf() ? ' Today it is a tenth less all round: Zhuzhuna has been telling them about number 7.' : '');
  const btn = document.getElementById('loadUpBtn');
  const arms = goodsAt('arms');
  btn.textContent = arms.length ? `🧺 On the way there: ${listOf(arms)}` : '🧺 Load up at the storehouse';
  btn.disabled = arms.length > 0 || goodsAt('home').length === 0;
}
document.getElementById('loadUpBtn').addEventListener('click', () => {
  // She walks there and does it, if there is a she and a there; see scene.js.
  if (storeHandler?.()) { setActiveTab('farm'); return; }
  const goods = takeArmful();
  if (goods.length) showToast(`🧺 ${listOf(goods)} to carry`);
  render();
});

function renderMarket() {
  renderSoundSettings();
  renderBazaar();

  const goods = Object.entries(GOODS);
  const sellList = document.getElementById('sellList');

  if (sellList.children.length !== goods.length) {
    sellList.innerHTML = '';
    goods.forEach(([key, good]) => {
      const item = document.createElement('div');
      item.className = 'market-item';
      item.innerHTML = `
        <div class="item-emoji">${good.emoji}</div>
        <div>${good.name}</div>
        <div class="market-have">Have: 0</div>
        <div class="market-price">${good.sellPrice}💰 each</div>
        <div class="market-bazaar"></div>
      `;
      const btn = document.createElement('button');
      btn.addEventListener('click', () => sellAll(key));
      item.appendChild(btn);
      sellList.appendChild(item);
    });
  }

  goods.forEach(([key], i) => {
    const qty = state.inventory[key];
    const price = goodPrice(key);
    const item = sellList.children[i];
    item.querySelector('.market-have').textContent = `Have: ${qty}`;
    // Priced through goodPrice so the Market Contacts upgrade shows up here.
    item.querySelector('.market-price').textContent = `${price}💰 each`;
    item.querySelector('.market-bazaar').textContent = `🧺 ${bazaarPrice(key)}💰`;
    item.classList.toggle('wished', key === bazaarWish());
    const btn = item.querySelector('button');
    btn.textContent = `Sell All (${qty * price}💰)`;
    btn.disabled = qty <= 0;
  });

  const invList = document.getElementById('inventoryList');
  const overview = [
    { emoji: '💰', name: 'Coins', value: state.coins },
    { emoji: '🐄', name: 'Cows', value: state.cows.length },
    { emoji: '🐔', name: 'Chickens', value: state.chickens.length },
    { emoji: '🐑', name: 'Sheep', value: state.sheep.length },
    { emoji: '🐖', name: 'Pigs', value: state.pigs.length },
    { emoji: '🐕', name: 'Dogs', value: state.dogs.length },
    { emoji: '🐈', name: 'Cats', value: state.cats.length },
    { emoji: COMPOST.emoji, name: 'Compost', value: state.compost },
    { emoji: '🌱', name: 'Plots planted', value: state.plots.filter((p) => p.crop).length + ' / ' + state.unlockedPlots },
    { emoji: '🔓', name: 'Plots unlocked', value: state.unlockedPlots + ' / ' + PLOT_COUNT },
  ];

  if (invList.children.length !== overview.length) {
    invList.innerHTML = '';
    overview.forEach((o) => {
      const item = document.createElement('div');
      item.className = 'inventory-item';
      item.innerHTML = `<div class="item-emoji">${o.emoji}</div><div>${o.name}</div><div class="inv-value"></div>`;
      invList.appendChild(item);
    });
  }

  overview.forEach((o, i) => {
    invList.children[i].querySelector('.inv-value').textContent = String(o.value);
  });
}

/** So many of one good, out of the stores and into the purse. */
function moveGood(key, price, qty = state.inventory[key]) {
  const earned = qty * price;
  state.coins += earned;
  state.stats.totalCoinsEarned += earned;
  state.inventory[key] -= qty;
  return earned;
}

function sellAll(key, qty = state.inventory[key]) {
  if (qty <= 0) return;
  const good = GOODS[key];
  const earned = moveGood(key, goodPrice(key), qty);
  SFX.sell();
  const goodIndex = Object.keys(GOODS).indexOf(key);
  View.float({ good: goodIndex }, `+${earned} 💰`, 'coins');
  showToast(`Sold ${qty}x ${good.emoji} for ${earned}💰`);
  saveState();
  render();
}

/* ------------------------------------------------------------------ */
/* Khoni: the bazaar and the errands                                     */
/* ------------------------------------------------------------------ */

/* What she has with her: what is in her arms, and what is on the roof of the
   car. It is a note of which of the goods in `state.inventory` have gone with
   her, and not a second count of them. They stay in that until somebody has paid
   for them, so nothing can be lost on the way or sold twice, whatever is eaten,
   sold at the gate or blown away meanwhile. Nor is it saved: a game opens at
   home, with everything back on its shelf. */
const ARMFUL = 24;
const load = { arms: {}, car: {} };
/** How many of a good are where. */
function whereIs(key) {
  const has = Math.max(0, Math.floor(state.inventory[key]));
  const arms = Math.min(load.arms[key] ?? 0, has);
  const car = Math.min(load.car[key] ?? 0, has - arms);
  return { arms, car, home: has - arms - car };
}
function goodsAt(place) {
  return Object.keys(GOODS)
    .map((key) => ({ key, emoji: GOODS[key].emoji, qty: whereIs(key)[place] }))
    .filter((g) => g.qty > 0);
}
function listOf(goods) {
  return goods.map((g) => `${g.qty}${g.emoji}`).join(' ');
}

/* An armful is two crates. First whatever somebody is waiting for, and then the
   dearest, by what the bazaar pays for it today. */
function takeArmful() {
  load.arms = {};
  let room = ARMFUL;
  const put = (key, most) => {
    const n = Math.min(room, whereIs(key).home, most);
    if (n > 0) { load.arms[key] = (load.arms[key] ?? 0) + n; room -= n; }
  };
  if (state.errand?.kind === 'fetch') put(state.errand.good, state.errand.qty);
  for (const { want } of Object.values(state.tales)) for (const [key, qty] of Object.entries(want ?? {})) put(key, qty);
  for (const key of Object.keys(GOODS).sort((a, b) => bazaarPrice(b) - bazaarPrice(a))) put(key, ARMFUL);
  return goodsAt('arms');
}
/** On to the car: everything there is, at home; anywhere else, what she has in her arms. */
function stowInCar(atHome) {
  const all = {};
  for (const key of Object.keys(GOODS)) {
    const { arms, car, home } = whereIs(key);
    all[key] = arms + car + (atHome ? home : 0);
  }
  Object.assign(load, { arms: {}, car: all });
  return goodsAt('car');
}

/* The bazaar pays a quarter more than whoever comes to the gate, because it is
   she who has brought it; and for the one thing everybody happens to be after
   that day, three quarters more. A new one every day and everything in its turn.
   Going there once a day with all there is should be worth the time it takes,
   and staying at home should still be a living. */
const BAZAAR_PAYS = 1.25;
const BAZAAR_WISH = 1.75;
const bazaarWish = (day = state.day) => {
  const keys = Object.keys(GOODS);
  return keys[(day * 3 + 1) % keys.length];
};
// And a tenth less all round on a day when it has been told something about her.
const TALKED_OF = 0.9;
const talkedOf = () => state.tales.zhuzhuna?.gossip === state.day;
/* And a tenth more, for as long as Zurab goes on about a certain bottle there. */
const WELL_SPOKEN_OF = 1.1;
const OWN_STALL = 1.1; // for good (the town hall)
const wellSpokenOf = () => state.tales.shalva?.praise >= state.day;
/* The same for a day with a line about it in the paper; and half as much for somebody
   who has been to have their hair seen to, or their shoes. */
const WELL_TURNED_OUT = 1.05;
const wellTurnedOut = () => (state.kept.stall ? OWN_STALL : 1) * (state.kept.notice === state.day ? WELL_SPOKEN_OF : 1) * (state.kept.looks >= state.day ? WELL_TURNED_OUT : 1);
const bazaarPrice = (key) => Math.round(goodPrice(key) * (key === bazaarWish() ? BAZAAR_WISH : BAZAAR_PAYS) * (talkedOf() ? TALKED_OF : 1) * (wellSpokenOf() ? WELL_SPOKEN_OF : 1) * wellTurnedOut());

/** What she has cooked, the dearest first, as long as there is somebody hungry: what it would bring, or `sold`. */
const HUNGRY = 6; // a day
function sellDishes(sold) {
  const c = state.kept.cook; let left = HUNGRY - (c?.out === state.day ? c.n : 0); let earned = 0; const gone = [];
  for (const key of Object.keys(BAG).filter((k) => BAG[k].pays && state.bag[k] > 0).sort((a, b) => BAG[b].pays - BAG[a].pays)) {
    const qty = Math.min(left, state.bag[key]); if (qty < 1) break;
    left -= qty; earned += qty * Math.round(BAG[key].pays * fetches() * (talkedOf() ? TALKED_OF : 1) * (wellSpokenOf() ? WELL_SPOKEN_OF : 1) * wellTurnedOut()); gone.push({ key, emoji: BAG[key].emoji, qty });
  }
  if (!sold || !earned) return earned;
  for (const { key, qty } of gone) { state.bag[key] -= qty; if (!state.bag[key]) delete state.bag[key]; }
  state.coins += earned; state.stats.totalCoinsEarned += earned; state.kept.cook = { day: state.day, of: 0, made: 0, ...c, out: state.day, n: HUNGRY - left };
  SFX.sell(); showToast(`🍽️ Sold ${listOf(gone)} for ${earned}💰${left ? '' : '. They have all eaten now, until tomorrow'}`); saveState(); render();
  return earned;
}

/** What there is to sell there: in her arms, and in the car if that is by. */
function broughtTo(carIsBy) {
  return Object.keys(GOODS)
    .map((key) => { const { arms, car } = whereIs(key); return { key, emoji: GOODS[key].emoji, qty: arms + (carIsBy ? car : 0) }; })
    .filter((g) => g.qty > 0);
}
/** So much of a good handed over for something that is not money: out of the arms first, and then out of the car. */
function partWith(key, n) {
  const { arms, car } = whereIs(key); const a = Math.min(arms, n);
  load.arms[key] = arms - a; load.car[key] = car - (n - a); state.inventory[key] -= n;
}
function bazaarWorth(carIsBy) {
  return broughtTo(carIsBy).reduce((sum, g) => sum + g.qty * bazaarPrice(g.key), 0);
}

function sellAtBazaar(carIsBy = false) {
  const goods = broughtTo(carIsBy);
  if (!goods.length) return 0;
  const wish = goods.find((g) => g.key === bazaarWish());
  const earned = goods.reduce((sum, g) => sum + moveGood(g.key, bazaarPrice(g.key), g.qty), 0);
  load.arms = {};
  if (carIsBy) load.car = {};
  SFX.sell();
  showToast(`🧺 Sold ${listOf(goods)} for ${earned}💰${wish ? ` — everyone wanted ${wish.emoji}` : ''}`);
  saveState();
  render();
  return earned;
}

/* An errand is something somebody in Khoni has asked for: so many of
   something the farm makes, brought to their gate, or a jar of something of
   their own taken across town. Who asks, what they say and where it goes are
   the town's business (talk.js); what it pays, and that it is only ever paid
   once and only for goods that were really there, is this file's.

   Sieved like the rest of a save, since the names in it are put on screen. */
function cleanErrand(e) {
  if (!e || typeof e !== 'object') return null;
  const most = 12; // here, because a save is read before this line is
  const words = (v) => (typeof v === 'string' && v.length > 0 && v.length <= 60 ? v : null);
  const out = {
    kind: e.kind === 'fetch' || e.kind === 'carry' ? e.kind : null,
    pay: Number.isInteger(e.pay) && e.pay > 0 && e.pay <= 2000 ? e.pay : null,
    who: words(e.who), ka: words(e.ka), sort: words(e.sort), place: words(e.place), where: words(e.where),
  };
  if (Object.values(out).includes(null)) return null;
  if (out.kind === 'fetch') {
    if (!Object.hasOwn(GOODS, e.good) || !Number.isInteger(e.qty) || e.qty < 1 || e.qty > most) return null;
    return { ...out, good: e.good, qty: e.qty };
  }
  const [thing, emoji] = [words(e.thing), words(e.emoji)];
  return thing && emoji ? { ...out, thing, emoji } : null;
}

/* What this farm could bring, so that nobody asks for wool from someone
   without a sheep. */
function canBring() {
  return Object.keys(GOODS).filter((key) => {
    if (CROPS[key]) return true;
    if (state.inventory[key] > 0) return true;
    return LIVESTOCK_ORDER.some((kind) => ANIMALS[kind].produceKey === key && state[ANIMALS[kind].stateKey].length > 0);
  });
}

function takeErrand(errand) {
  const e = cleanErrand(errand);
  if (!e || state.errand) return false;
  state.errand = e;
  saveState();
  return true;
}

function dropErrand() {
  if (!state.errand) return false;
  state.errand = null;
  saveState();
  return true;
}

/** How many of what is asked for she has. */
const errandHave = () => (state.errand?.kind === 'fetch' ? Math.min(state.errand.qty, state.inventory[state.errand.good]) : 1);
const errandReady = () => !!state.errand && errandHave() >= (state.errand.qty ?? 1);

function finishErrand() {
  if (!errandReady()) return null;
  const e = state.errand;
  state.coins += e.pay;
  if (e.kind === 'fetch') { // goods sold, as at any counter
    state.inventory[e.good] -= e.qty;
    state.stats.totalCoinsEarned += e.pay;
  }
  state.stats.errandsRun += 1;
  state.errand = null;
  SFX.sell();
  saveState();
  render();
  return e;
}

/* ------------------------------------------------------------------ */
/* Onboarding                                                            */
/* ------------------------------------------------------------------ */

function dismissOnboarding() {
  state.onboarded = true;
  saveState();
  render();
}

/* ------------------------------------------------------------------ */
/* The story                                                             */
/* ------------------------------------------------------------------ */

/* Somebody gets off the minibus at Khoni's bus station with a bag and a letter:
   their grandmother has left them number 7, St. Nino Street. They find it, the
   neighbour gives them the key, and then there is a first day's work, one thing
   at a time, until there is a hen in the yard. After that it is the game there
   has always been.

   How far it has got is `state.story.at`, one of STORY_ORDER. What each of them
   wants, and whether it has been done, is here; whatever way it was done counts,
   and what has been done already is passed over. Who is at the gate, the bag,
   the mark on the map and the way there are the town's (scene.js, arrival.js). */

const NEIGHBOUR = { name: ['Tsiala', 'ციალა'] }; // the rest of her is in neighbours.js
const KEPT_GOING = 'tomato'; // what the neighbour kept a bed of
const OPENED = Date.now();

function onStory() { return state.story && state.story.at !== 'told' ? state.story.at : null; }
/** Whether there is no town to do it in, and is not going to be. */
const sceneless = () => !window.Farm3DScene && Date.now() - Math.max(DOOR.chosen, OPENED) > DOOR_WAITS;
const withHer = () => goodsAt('arms').length > 0 || goodsAt('car').length > 0;
const inStore = () => Object.keys(GOODS).some((key) => state.inventory[key] >= 1);

const STORY = {
  way: { task: () => ['🔑', 'St. Nino Street, 7', `${NEIGHBOUR.name[0]} has the key`], done: sceneless },
  vines: { task: () => ['🍇', 'To the farm', 'Up the drive, and in under the grapes'], done: () => whereabouts.farm === true || sceneless() },
  sow: { task: () => ['🌱', 'Sow a bed', 'Pick a seed, and find an empty one'], done: () => state.plots.some((p) => p.crop && !p.rotten && plotProgress(p) < 1) },
  pick: { task: () => ['🧺', 'Pick what’s ripe', `${NEIGHBOUR.name[0]} kept a bed of tomatoes going`], done: () => state.stats.totalHarvested > state.story.picked },
  sell: {
    // What she has picked is in the garage: it has to be fetched, and then taken there.
    task: () => (sceneless() ? ['💰', 'Sell it', 'On the Market tab', 'market']
      : withHer() ? ['💰', 'Sell it at the bazaar', isOpen('bazaar') ? 'At any stall with somebody there' : `It opens at ${opensAt('bazaar')}`]
        : inStore() ? ['🏠', 'Fetch it from the garage', 'An armful, or all of it in the car']
          : ['🧺', 'Pick something to sell', 'What is ripe goes to the garage']),
    done: () => state.stats.totalCoinsEarned > state.story.earned,
  },
  straw: { task: () => ['🌾', 'Make up the long house', 'On the Animals tab', 'animals'], done: () => state.pasture },
  hen: { task: () => ['🐔', 'Get the first hen', 'On the Animals tab', 'animals'], done: () => state.chickens.length > 0 },
};

// Sieved like the rest of a save.
function cleanStory(s) {
  if (!s || typeof s !== 'object' || !STORY_ORDER.includes(s.at)) return null;
  const count = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  return { at: s.at, first: s.first === true, picked: count(s.picked), earned: count(s.earned) };
}

/* ---- Whoever lives round them ---------------------------------------- */

/* What they say, and to what, is theirs (neighbours.js). This is what they
   remember: that they have met, and what they were told, each of it a word. */
function cleanNeighbours(all) {
  const out = {};
  const word = (w) => typeof w === 'string' && /^[a-z]{1,16}$/.test(w);
  for (const id of WHO_IS_BY) {
    const m = all && typeof all === 'object' && Object.hasOwn(all, id) ? all[id] : null;
    if (!m || !Number.isFinite(m.met) || m.met < 1) continue;
    const met = Math.floor(m.met);
    out[id] = {
      met, last: Number.isFinite(m.last) ? Math.max(met, Math.floor(m.last)) : met,
      told: Object.fromEntries(Object.entries(m.told && typeof m.told === 'object' ? m.told : {}).filter(([k, v]) => word(k) && word(v)).slice(0, 24)),
    };
  }
  return out;
}
/* How far a house's story has got: which part of it, since when, on which day each
   question was last answered, what they are waiting for, and what has come of it.
   A story begins when whoever it is about has been met. */
function cleanTales(all, known) {
  const out = {};
  const day = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);
  for (const home of TALES_OF) {
    if (!known[home]) continue;
    const t = all && typeof all === 'object' && Object.hasOwn(all, home) && all[home] && typeof all[home] === 'object' ? all[home] : {};
    const want = Object.entries(t.want && typeof t.want === 'object' ? t.want : {}).filter(([k, q]) => Object.hasOwn(GOODS, k) && Number.isInteger(q) && q > 0 && q <= 12).slice(0, 4);
    const [from, to] = [day(t.away?.from), day(t.away?.to)];
    out[home] = {
      ...taleFrom(known[home].met),
      part: Number.isInteger(t.part) && t.part >= 0 && t.part <= 20 ? t.part : 0,
      on: day(t.on) ?? known[home].met,
      at: Object.fromEntries(Object.entries(t.at && typeof t.at === 'object' ? t.at : {}).filter(([k, v]) => /^[a-z]{1,16}$/.test(k) && day(v) !== null).map(([k, v]) => [k, day(v)]).slice(0, 24)),
      want: want.length ? Object.fromEntries(want) : null,
      away: from !== null && to !== null && to >= from ? { from, to } : null,
    };
    for (const k of ['fence', 'gossip', 'saved', 'nagged', 'tuned', 'hush', 'heard', 'started', 'table', 'late', 'jar', 'called', 'praise']) if (day(t[k]) !== null) out[home][k] = day(t[k]);
    if (home === 'gela' && t.seek && typeof t.seek === 'object') out[home].seek = Object.fromEntries(PIECES.map((k) => [k, t.seek[k] ? 1 : 0]));
  }
  return out;
}

/* ---- The table under the grapes --------------------------------------- */

/* When all four houses have got far enough with theirs, there is another letter.
   Their grandmother is coming on Sunday, to see what has become of her house.
   Each of the four has to be told, and does something about it; and then it is a
   Sunday, and there is a long table there that nobody has ever seen before.

   `at` is 'letter', which has come and not been read; 'coming'; 'laid', which is
   that Sunday, `day`, from the morning on; and 'over', when she has been told whose
   house it is. Nobody is late for it: if they are not there, or somebody has not
   been told, it is the Sunday after. */
function cleanFeast(f, today) {
  if (!f || typeof f !== 'object' || !FEAST_AT.includes(f.at)) return null;
  const day = (v) => (Number.isFinite(v) && v >= 0 ? Math.min(today, Math.floor(v)) : null);
  const on = day(f.on) ?? today; const that = day(f.day);
  const told = Object.fromEntries(TALES_OF.filter((h) => f.told && Object.hasOwn(f.told, h) && f.told[h]).map((h) => [h, 1]));
  if ((f.at === 'laid' || f.at === 'over') && that === null) return { at: 'coming', on, told };
  return { at: f.at, on, told, ...(that !== null && { day: that }), ...(day(f.put) !== null && { put: day(f.put) }), ...(day(f.horn) !== null && { horn: day(f.horn) }) };
}
const NAMES = { merab: 'Merab', zhuzhuna: 'Zhuzhuna', gela: 'Gela', shalva: 'Zurab' };
const notTold = () => (state.feast?.at === 'coming' ? TALES_OF.filter((h) => !state.feast.told[h]) : []);
const inWords = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0] ?? '');
/** Whether they are all sitting there now. */
const atTheTable = () => !!state.feast && ['laid', 'over'].includes(state.feast.at) && state.feast.day === state.day && state.hour >= TABLE_FROM && state.hour < TABLE_TO;
/** What stands under the grapes: nothing, what was left there, or all of it. */
function tableNow() {
  const f = state.feast;
  if (f?.at === 'laid' || (f?.at === 'over' && f.day === state.day)) return 'laid';
  return f?.at === 'over' ? 'bare' : null;
}
function feastMoves() {
  const { day, hour } = state; const f = state.feast;
  if (state.gameOver || asleep) return;
  const say = (text, so) => { if (so) Object.assign(f, so); SFX.unlockPlot(); showToast(text); saveState(); };
  if (!f) {
    if (onStory() || !TALES_OF.every((h) => state.tales[h] && state.tales[h].part >= FAR_ENOUGH[h] && state.tales[h].on < day)) return;
    state.feast = { at: 'letter', on: day, told: {} };
    say('✉️ There is a letter in the gate of number 7, and there is sand in it.');
    return;
  }
  if (f.at === 'coming' && weekday() === 0 && day >= f.on + 3 && f.put !== day && hour >= 6 && hour < 20) {
    const left = notTold();
    if (!left.length) say('🍇 There is a long table under the grapes. It was not there yesterday.', { at: 'laid', day });
    else say(`🚐 She was not on the minibus, but a card was. Next Sunday, then. ${inWords(left.map((h) => NAMES[h]))} ${left.length > 1 ? 'have' : 'has'} not been told yet.`, { put: day });
  } else if (f.at === 'laid') {
    if (day !== f.day || hour >= TABLE_TO) say('🌙 They sat there until eleven, with one place free. Next Sunday again, says Zurab, and he is not taking that table away.', { at: 'coming', on: f.day, horn: 0 });
    else if (hour >= TABLE_FROM && f.horn !== day) say('🚗 There is a horn in St. Nino Street, and it does not stop. Gela is back from the bus station, with somebody in the front seat.', { horn: day });
  }
}
/** What there is to do about it next, as the story has it. */
function feastTask() {
  const f = state.feast;
  if (!f || onStory()) return null;
  if (f.at === 'letter') return ['✉️', 'A letter from the sea', 'It is in the gate'];
  const left = notTold();
  if (left.length) return ['🗣️', 'She’s coming on Sunday', `Tell ${inWords(left.map((h) => NAMES[h]))}`];
  if (f.at === 'laid') return state.hour < TABLE_FROM ? ['🍇', 'This evening, at five', 'Under the grapes'] : ['🍇', 'They are all there', 'Under the grapes'];
  return null;
}

/* How many of Merab’s tales they have heard, and of the toasts next door to him (yarns.js). */
const heardOne = (as) => { state.kept[as] = (+state.kept[as] || 0) + 1; };
const canPlay = () => (state.kept.piano?.learnt ?? 0).toString(2).replaceAll('0', '').length; // tunes
const heardNow = () => ({ army: state.kept.army, toast: state.kept.toast, played: state.kept.piano?.day, tunes: canPlay(), cooked: state.kept.cook?.made ? state.kept.cook.day : undefined });

/* What an answer does (tales.js says what, beside the answer). */
function carryOut(home, deed = {}) {
  if (deed.with && state.feast) state.feast.told[home] = 1;
  if (deed.heard) heardOne(deed.heard);
  if (deed.over && state.feast?.at === 'laid') {
    state.feast.at = 'over';
    sitAWhile(TABLE_TO - state.hour, { until: TABLE_TO, says: '. There were seventeen toasts, and the last of them was to you' });
  }
  const t = state.tales[home];
  if (!t) return;
  const { day } = state;
  if (deed.want) t.want = { ...deed.want };
  if (deed.part !== undefined) Object.assign(t, { part: deed.part, on: day, want: null });
  if (deed.away) t.away = { from: day + 1, to: day + deed.away };
  if (deed.guard) t.fence = day + deed.guard;
  if (deed.quiet) t.at.fault = day + deed.quiet;
  // Something out of the bag, for them; and something back, for that.
  if (deed.gift && state.bag[deed.gift]) { state.bag[deed.gift] -= 1; if (!state.bag[deed.gift]) delete state.bag[deed.gift]; }
  if (deed.unsaid && t.gossip === day) delete t.gossip;
  if (deed.praise) { t.praise = day + deed.praise - 1; showToast(`🍾 Zurab is telling the whole bazaar about you. They pay a tenth more there${deed.praise > 1 ? `, for ${deed.praise} days` : ' today'}.`); }
  if (deed.give?.bag) {
    for (const [key, n] of Object.entries(deed.give.bag)) state.bag[key] = Math.min(BAG_HOLDS, (state.bag[key] ?? 0) + n);
    SFX.buy();
    showToast(`${Object.entries(deed.give.bag).map(([key, n]) => `${BAG[key].emoji} ${n > 1 ? n : BAG[key].a}`).join(', ')}, into your bag.`);
  }
  if (deed.gossip) {
    t.gossip = day;
    SFX.error();
    showToast('🗣️ Zhuzhuna has been to the bazaar before you. They pay a tenth less there today.');
  }
  if (deed.take?.coins) state.coins = Math.max(0, state.coins - deed.take.coins);
  if (deed.take?.egg) state.inventory.egg = Math.max(0, state.inventory.egg - deed.take.egg);
  if (deed.give?.coins) { state.coins += deed.give.coins; state.stats.totalCoinsEarned += deed.give.coins; SFX.sell(); }
  if (deed.give?.compost) { state.compost += deed.give.compost; SFX.buy(); showToast(`${COMPOST.emoji} ${deed.give.compost} of compost, for the next ${deed.give.compost} beds.`); }
  if (deed.give?.dog && state.pasture) {
    // It comes having eaten.
    aDog();
    SFX.buy();
    showToast('🐕 A dog, and it is yours. It has eaten, and it is on watch.');
  }
  if (deed.give?.coins && deed.jar) t.jar = day;
  if (deed.tune) { t.tuned = day; showToast('🚗 Gela has been at your car. It pulls like a young one.'); }
  if (deed.seek) t.seek = { ...deed.seek };
  if (deed.found) handOver(deed.found);
  if (deed.hush) t.hush = day + (deed.hush > 1 ? deed.hush - 1 : 0); // the last night of it
  if (deed.wine) state.sober = Math.max(hoursSoFar(), day * DAY_HOURS + (deed.until ?? 0)) + deed.wine;
  if (deed.wine && deed.until) t.late = day;
  if (deed.until || deed.spend) {
    if (home !== 'shalva' || deed.until) t.table = day; // a glass by day is not the evening
    sitAWhile(deed.until ? Math.max(0, deed.until - state.hour) : deed.spend, deed);
  }
  if (deed.pick) helping = { by: home, since: Date.now(), row: 0, got: {} };
  if (helping) nextRow();
}

const aDog = () => state.dogs.push({ id: state.nextAnimalId++, state: 'producing', feedAt: nowSec(), starvesAt: null, starvingWarned: false, shiftHours: null });

/* One of the three pieces, got from whoever had it: it is Gela's story it is for. */
function handOver(piece) {
  const g = state.tales.gela;
  if (!g?.seek || g.seek[piece]) return false;
  g.seek[piece] = 1;
  const left = PIECES.filter((k) => !g.seek[k]).length;
  SFX.buy();
  showToast(left ? `🔧 The ${piece}, for the car under the sheet. ${left} to go.` : '🔧 That was the last of the three. Gela is in his yard.');
  return true;
}
const plugWanted = () => state.tales.gela?.seek && !state.tales.gela.seek.plug;
function buyPlug() {
  if (state.coins < PLUG_COSTS) { SFX.error(); showToast(`🔌 A plug is ${PLUG_COSTS}💰. There are ${state.coins}.`); return false; }
  state.coins -= PLUG_COSTS;
  handOver('plug');
  saveState();
  render();
  return true;
}

/* Gela and his hammer, at night: once they know him, and unless he has been asked. */
const GELA_FROM = 20;
/** Whether it is one of his nights: the one that began on `day`. */
function gelaIsAtIt() {
  const late = state.hour < BED_TO;
  if (!state.tales.gela || (state.hour < GELA_FROM && !late)) return false;
  return LOUD_ON.includes((weekday() + (late ? 6 : 0)) % 7) && !(state.tales.gela.hush >= state.day - (late ? 1 : 0));
}

/* An evening at somebody's table, or a morning: so many hours of it, all at once.
   Khoni's own clock cannot be put on. There, one only sits down for a while. */
const hoursSoFar = () => state.day * DAY_HOURS + state.hour;
/** Nobody drives after a glass (`wine`, in tales.js: for how many hours). */
const notDriving = () => hoursSoFar() < state.sober;
function sitAWhile(hours, { until = 0, says = null, after = 2600 }) {
  if (state.clock !== 'quick' || !(hours > 0) || asleep) return;
  asleep = true;
  const veil = document.getElementById('sleepVeil');
  setTimeout(() => {
    veil.classList.add('down');
    setTimeout(() => {
      const finished = passTheTime(hours);
      asleep = false;
      tick();
      veil.classList.remove('down');
      showToast(`${until ? '🌙' : '🕰️'} It is ${clockText()}${says ?? (until ? ', and it is not far home' : ' already')}.${finished ? ` ${finished[0].toUpperCase()}${finished.slice(1)}.` : ''}`);
    }, reducedMotion() ? 0 : NIGHT_FADE_MS);
  }, reducedMotion() ? 0 : after); // when they have said what there is to say to it
}

/** The picture goes dark, `work` is done, for as long as that takes, and the light comes
    back: or none of it, if it is dark already. What comes of it is what `work` says, or true. */
const inTheDark = (work) => new Promise((done) => {
  if (asleep) { done(false); return; }
  asleep = true;
  const veil = document.getElementById('sleepVeil');
  veil.classList.add('down');
  setTimeout(async () => {
    let what;
    try { what = await work(); } finally { asleep = false; tick(); veil.classList.remove('down'); done(what ?? true); }
  }, reducedMotion() ? 0 : NIGHT_FADE_MS);
});
/** At the theatre (evening.js), and `play` is what is on. */
function eveningOut(play) {
  import('./evening.js').then((m) => m.evening(play, {
    scene: window.Farm3DScene, dark: inTheDark, real: () => state.clock === 'khoni', hour: () => state.hour, pass: passTheTime, clock: clockText, say: showToast,
    first: [1, 2, 4].includes(state.kept.plays), // the first of the three, whichever that was
  })).catch((err) => console.warn('farm: there is no performance today', err));
}

/* ------------------------------------------------------------------ */
/* Over a counter                                                        */
/* ------------------------------------------------------------------ */

/* Everything that something bought in a shop can do. What there is where, and what
   it costs, is in counters.js, and each line there is one or more of these; the list
   itself is drawn by counter.js. `now` does it, and says so if there is anything to
   say; `idle` is why it would be for nothing just now, and then nobody is let pay for it. */
const night = () => state.day - (state.hour < BED_TO ? 1 : 0); // by the day it began on
const sleepsSound = () => state.quiet >= night();
/* Up with the sun after a night like that, until noon. By the clock in Khoni nobody
   is sent to bed, and the morning after it is a morning all the same. */
const FRESH = 0.1;
const READ = 0.15; // after a good book, and that until the evening
const BOOTS_BY = 0.08;
const readInto = () => state.kept.book === night();
const upFresh = () => {
  if (state.clock !== 'khoni' || state.hour < BED_TO) return 0;
  return state.kept.book === state.day - 1 && state.hour < BED_FROM ? READ : state.hour < 12 && state.quiet >= state.day - 1 ? FRESH : 0;
};
/** So much quicker on their feet, until then. */
function quicken(by, until) {
  const has = state.quick && state.quick.until > hoursSoFar() ? state.quick : null;
  state.quick = has && has.by > by ? has : { by, until: Math.max(until, has?.by === by ? has.until : 0) };
}
/** The ones that are waiting for their feed at home, and what that would be if it were bought. */
const waitingToEat = () => LIVESTOCK_ORDER.flatMap((kind) => state[ANIMALS[kind].stateKey].filter((a) => a.state === 'hungry').map((animal) => ({ animal, def: ANIMALS[kind] })));
const ripeBeds = () => state.plots.filter(isRipe);
/* What is as good as new already is not made any better: under three quarters of its time, it is. */
const running = (at, ms) => Number.isFinite(at) && at - Date.now() < ms * 0.75;

/** How many hours of their watch they have before them still. */
const dogHasLeft = (dog) => (dog.state === 'producing' ? Math.max(0, animalProduceTime(ANIMALS.dog, dog) - (nowSec() - dog.feedAt)) / hoursToSec(1) : 0);

const DOES = {
  /** Eaten there and then: so many meals. */
  feed: {
    idle: (meals) => (mealsAhead() + meals / 2 > MOST_MEALS ? 'You could not eat another thing.' : ''),
    now: (meals) => { eat(meals); SFX.feed(); },
  },
  /** Into the bag, for when it is wanted: `{ loaf: 1 }`. */
  bag: {
    idle: (all) => (Object.entries(all).some(([key, n]) => (state.bag[key] ?? 0) + n > BAG_HOLDS) ? 'There is no more room for those in your bag.' : ''),
    now: (all) => { for (const [key, n] of Object.entries(all)) state.bag[key] = (state.bag[key] ?? 0) + n; },
  },
  /** Seed for so many beds: `{ tomato: 6 }`. */
  seeds: {
    idle: (all) => (Object.entries(all).some(([key, n]) => seedBought(key) + n > SEED_BAG_HOLDS) ? 'You have more of that than you have beds.' : ''),
    now: (all) => {
      for (const [key, n] of Object.entries(all)) state.seedBag[key] = seedBought(key) + n;
      [state.selectedSeed] = Object.keys(all);
    },
  },
  /** Quicker on their feet: `{ by, hours }`. */
  quick: {
    idle: ({ by, hours }) => (state.quick && state.quick.by >= by && state.quick.until > hoursSoFar() + hours * 0.75 ? 'You are as awake as anybody can be.' : ''),
    now: ({ by, hours }) => quicken(by, hoursSoFar() + hours),
  },
  /** So many nights that no noise gets into. */
  quiet: {
    idle: (nights) => (state.quiet >= night() + nights - 1 ? 'You have enough of those for now.' : ''),
    now: (nights) => { state.quiet = Math.max(state.quiet, night() + nights - 1); },
  },
  /** Whatever is hungry at home holds out as long as if it had only just got hungry. */
  hold: {
    idle: () => (waitingToEat().some(({ animal }) => running(animal.starvesAt, animalStarveMs())) ? '' : 'None of your animals is in any need of it.'),
    now: () => {
      for (const { animal } of waitingToEat()) { animal.starvesAt = Math.max(animal.starvesAt ?? 0, Date.now() + animalStarveMs()); animal.starvingWarned = false; }
    },
  },
  /** Whatever is ripe at home keeps as long as if it had only just ripened. */
  keep: {
    idle: () => (ripeBeds().some((plot) => running(plot.spoilsAt, cropSpoilMs())) ? '' : 'There is nothing in your beds that will not keep.'),
    now: () => { for (const plot of ripeBeds()) plot.spoilsAt = Math.max(plot.spoilsAt ?? 0, Date.now() + cropSpoilMs()); },
  },
  /** Everything that is hungry at home is fed, and none of it out of the storehouse. */
  fodder: {
    idle: () => (waitingToEat().length ? '' : 'Nobody at home is hungry.'),
    now: () => {
      for (const { animal } of waitingToEat()) Object.assign(animal, { state: 'producing', feedAt: nowSec(), starvesAt: null, starvingWarned: false });
      SFX.feed();
    },
  },
  /** Something for the dogs: so many hours on duty, and nothing slaughtered for it. */
  bones: {
    idle: (hours) => (!state.dogs.length ? 'You have no dog.' : state.dogs.some((d) => dogHasLeft(d) < hours * 0.75) ? '' : 'They have buried two already.'),
    now: (hours) => {
      for (const dog of state.dogs) {
        const left = dogHasLeft(dog);
        if (left < hours * 0.75) Object.assign(dog, { state: 'producing', feedAt: nowSec(), shiftHours: left + hours, starvesAt: null, starvingWarned: false });
      }
      SFX.feed();
    },
  },
  /** A light for the road, for good. */
  torch: {
    idle: () => (state.torch ? 'You have one, and it has not gone out yet.' : ''),
    now: () => { state.torch = true; },
  },
  /** What the bazaar will be after tomorrow. */
  tells: {
    idle: () => (state.read === state.day ? 'You have read it from the front to the back.' : ''),
    now: () => { state.read = state.day; const { emoji, name } = GOODS[bazaarWish(state.day + 1)]; return `Tomorrow everybody at the bazaar will be after ${emoji} ${name.toLowerCase()}.`; },
  },
  /** And that is so many hours gone. */
  sit: { now: (hours) => { sitAWhile(hours, {}); } },
  /** And for so many hours nobody drives. */
  wine: { now: (hours) => { state.sober = Math.max(hoursSoFar(), state.sober) + hours; } },
};
/** Why it would be for nothing, or ''. Of several things that it does, one is enough: but
    not that one sits down to it. */
function whyNot(does) {
  const why = Object.entries(does).filter(([key]) => key !== 'sit').map(([key, much]) => DOES[key].idle?.(much) ?? '');
  return why.every(Boolean) ? why[0] : '';
}
const doIt = (does) => Object.entries(does).map(([key, much]) => DOES[key].now(much)).filter(Boolean).join(' ');
/** One line of the list, paid for and done: whether it was, and what there is to say to it. */
function buyOver(price, does) {
  const why = whyNot(does) || (state.coins < price ? `That is ${price - state.coins}💰 more than you have.` : '');
  if (why) { SFX.error(); return { done: false, says: why }; }
  state.coins -= price;
  SFX.buy();
  const says = doIt(does);
  saveState();
  render();
  return { done: true, says };
}
/** What a counter has to know to say what it has: see counters.js. */
const atCounterNow = () => ({
  day: state.day, hour: state.hour, season: currentSeason(), coins: state.coins, real: state.clock === 'khoni',
  mealDays: farmerMealMs() / dayMs(),
  hungry: waitingToEat().length,
  dogs: state.dogs.length, sixth: Boolean(state.bag.oldwine || state.tales.shalva?.praise),
  fodder: waitingToEat().reduce((sum, { def }) => sum + def.feed.amount * GOODS[def.feed.good].sellPrice, 0),
  seed: (key) => ({ key, ...CROPS[key] }), seeds: CROP_ORDER,
  bag: Object.entries(state.bag).map(([key, n]) => ({ ...BAG[key], n })),
  ...deeds?.now(), heard: heardNow(), // in that order: what is kept is looked through first
});
/* The list itself comes with the first shop that is gone into, and is not there before. */
let counter = null;
let counterComing = null;
let atList = {}; // what it was opened for: `by` is that the car is
function counterReady() {
  counterComing ??= Promise.all([import('./counter.js').then((m) => m.buildCounter(window.Farm3DBridge)), deedsReady()]).then(([c]) => { counter = c; return c; }, (err) => { counterComing = null; throw err; }); // and is asked for again, at the next one
  return counterComing;
}
/* And with it what goes on after one has left the shop. That comes by itself where
   there is any of it in the save: a bank does not wait to be gone into. */
let deeds = null;
let deedsComing = null;
function deedsReady() {
  deedsComing ??= import('./deeds.js').then((m) => {
    deeds = m.buildDeeds({
      state: () => state, goods: GOODS, bagHolds: BAG_HOLDS, night, seasonOf: seasonOn, nextStorm: nextHurricaneDay, say: (text) => showToast(text),
      livestock: () => LIVESTOCK_ORDER.flatMap((kind) => state[ANIMALS[kind].stateKey].map((animal) => ({ animal, def: ANIMALS[kind] }))),
      along: (key) => broughtTo(atList.by).find((g) => g.key === key)?.qty ?? 0, partWith,
      brought: () => broughtTo(atList.by), inArms: () => goodsAt('arms'), gate: goodPrice, bazaar: bazaarPrice, listOf, eat, whyNot, doIt, tale: carryOut,
      dark: inTheDark, save: saveState, pass: passTheTime, sleep: passTheNight, bedtime: canSleep, clock: clockText,
      backByBus: () => window.Farm3DScene?.backByBus(), wakeThere: () => window.Farm3DScene?.wakeThere(), aloft: () => window.Farm3DScene?.goAloft(), crumbs: () => window.Farm3DScene?.throwSeeds() ?? 0, crumbsLeft: () => window.Farm3DScene?.seedsLeft() ?? 0, dog: aDog,
      real: () => state.clock === 'khoni', evening: eveningOut, takes: animalProduceTime, seeds: (key, n) => { state.seedBag[key] = Math.min(SEED_BAG_HOLDS, seedBought(key) + n); },
    });
    Object.assign(DOES, deeds.DOES);
    return deeds;
  }, (err) => { deedsComing = null; throw err; });
  return deedsComing;
}
function keptMoves() {
  if (state.gameOver || asleep || state.hour < 6 || state.kept.seen === state.day || !Object.keys(state.kept).length) return;
  if (deeds) deeds.morning();
  else deedsReady().then(keptMoves, () => {}); // and is asked for again at the next tick
}
const counterOpen = () => !!counter?.open();

/* Somebody at work in the beds: a row at a time, and one bed after another as they
   get to it (scene.js says when), or all at once if there is nobody to see it. */
const HELP_MS = 90_000;
let helping = null; // { by, since, row, got }
function nextRow() {
  const at = state.plots.findIndex(isRipe);
  if (at < 0) return false;
  if (!state.plots.some((p, i) => Math.floor(i / 4) === helping.row && isRipe(p))) helping.row = Math.floor(at / 4);
  return true;
}
function helpPicks() {
  if (!helping) return false;
  const idx = state.plots.findIndex((p, i) => Math.floor(i / 4) === helping.row && isRipe(p));
  if (idx >= 0) {
    const { crop } = state.plots[idx];
    helping.got[crop] = (helping.got[crop] ?? 0) + takeIn(idx, CROPS[crop].yield + upgradeLevel('fertiliser'));
  }
  if (nextRow()) return true;
  const got = Object.entries(helping.got).map(([key, qty]) => ({ emoji: GOODS[key].emoji, qty }));
  helping = null;
  if (got.length) showToast(`🧺 Merab has picked it all: ${listOf(got)}. It is on your shelves.`);
  saveState();
  render();
  return false;
}

/* What the neighbours do without being asked. */
function updateNeighbours() {
  if (helping && Date.now() - helping.since > HELP_MS) while (helpPicks());
  const g = state.tales.gela;
  if (g && !state.gameOver && !asleep) {
    if (gelaIsAtIt() && state.hour >= GELA_FROM && g.heard !== state.day) {
      g.heard = state.day;
      showToast('🔨 That is Gela, next door but one, and he has only just begun. He would stop for tonight, if he were asked.');
      saveState();
    }
    // Eleven years, and then on a Sunday, at six.
    if (g.part === 2 && weekday() === 0 && state.day > g.on && state.hour >= 6 && state.hour < 9 && !g.started) {
      g.started = state.day;
      SFX.achievement?.();
      showToast('🚗💨 Six in the morning, on a Sunday, and the whole street is at its windows. The one under the sheet has started.');
      saveState();
    }
  }
  /* She over the side street gives it three days, and says so; and if nobody
     comes to hear it, two more. Not to somebody who was not there to be told. */
  const z = state.tales.zhuzhuna;
  if (!z || state.gameOver || state.day - (z.at.fault ?? z.on) < 3) return;
  const nagged = z.nagged >= (z.at.fault ?? z.on) + 3 ? state.day - z.nagged : null;
  if (nagged === null || nagged > 2) {
    z.nagged = state.day;
    showToast('📣 Zhuzhuna has something to say about number 7. She is at her gate over the side street early, and after lunch.');
  } else if (nagged === 2) {
    z.at.fault = state.day;
    carryOut('zhuzhuna', { gossip: true });
  } else return;
  saveState();
}

/** What there is to see of the farm from over a fence. */
function farmSeen() {
  const beds = state.plots.filter((p) => p.crop);
  return {
    hens: state.chickens.length, cows: state.cows.length, sheep: state.sheep.length, pigs: state.pigs.length, dogs: state.dogs.length, cats: state.cats.length,
    rotten: beds.filter((p) => p.rotten).length, ripe: beds.filter(isRipe).length, coins: state.coins,
    eggs: state.inventory.egg, can: canBring(), home: Boolean(state.pasture),
  };
}
/** The day of the week: Khoni's own, on its clock; and on the quick one the
    first day is a Monday. */
const weekday = () => (state.clock === 'khoni' ? new Date(Date.now() + KHONI_UTC_HOURS * 3_600_000).getUTCDay() : state.day % 7);

/* Whether they are to be put down at the bus station the next time a picture is
   drawn, and when they last were. The scene asks (`story.due`): there may not be
   one yet. */
const BUS = { due: false, at: 0 };
function catchTheBus() {
  BUS.due = ['letter', 'way'].includes(onStory());
  BUS.at = 0;
}
const LETTER = { side: null, shown: false, last: null }; // `side`: got out again, to read
const LETTER_WAITS = 3800; // the first picture is the bus station, and not a letter

function storyTo(at) {
  state.story.at = at;
  saveState();
}
/** The key: and with it a bed that somebody has been looking after. */
function takeKey() {
  const s = state.story;
  if (!s || !['letter', 'way'].includes(s.at)) return;
  if (s.first) {
    const bed = state.plots.findIndex((p, i) => i < state.unlockedPlots && !p.crop);
    if (bed >= 0) Object.assign(state.plots[bed], emptyPlot(), { crop: KEPT_GOING, plantedAt: Date.now() / 1000 - cropGrowTime(CROPS[KEPT_GOING]) - 1 });
  }
  s.picked = state.stats.totalHarvested;
  s.earned = state.stats.totalCoinsEarned;
  SFX.unlockPlot();
  storyTo('vines');
  render();
}
/** Whatever has been done by now is done, and what comes next is next. */
function tellStory() {
  if (!onStory() || onStory() === 'letter' || atDoor() || state.gameOver) return;
  const s = state.story;
  while (STORY[s.at]?.done()) {
    if (s.at === 'way') { takeKey(); continue; }
    if (s.at === 'vines' && !s.first) { storyTo('told'); showToast('🍇 Home. Everything is where you left it.'); return; }
    if (s.at === 'sell') {
      // Folded into the letter, and what it is for is on the back of it.
      state.coins += PASTURE_COST;
      LETTER.side = 'back';
    }
    storyTo(STORY_ORDER[STORY_ORDER.indexOf(s.at) + 1]);
    if (s.at === 'told') {
      SFX.achievement();
      showToast('🐔 The first hen is in, and that was the first day. The rest is yours.');
    }
    render();
  }
}

/** The arrival, for a farm that is already going. Nothing it has is touched. */
function arriveAgain() {
  state.story = { at: 'letter', first: false, picked: 0, earned: 0 };
  LETTER.side = null;
  catchTheBus();
  SFX.click();
  saveState();
  setActiveTab('farm');
}
/** Straight to the farm, from the bus station. */
function skipTheWay() {
  if (state.story.first) { takeKey(); storyTo('sow'); } else storyTo('told');
  BUS.due = false;
  closeLetter();
  window.Farm3DScene?.goHome?.();
  render();
}

function renderLetter() {
  const on = onStory();
  const here = !atDoor() && !state.gameOver && (BUS.due ? sceneless() : Date.now() - BUS.at > LETTER_WAITS);
  const side = LETTER.side ?? (on === 'letter' && here ? 'front' : null);
  const shown = !!side && !!state.farmer && !atDoor();
  if (shown === LETTER.shown && side === LETTER.last) return;
  const el = document.getElementById('letter');
  el.classList.toggle('hidden', !shown);
  el.classList.toggle('over', side === 'back');
  el.classList.toggle('second', side === 'second');
  LETTER.shown = shown;
  LETTER.last = side;
  if (!shown) return;
  const out = on === 'letter' || on === 'way'; // not in at the gate yet
  document.getElementById('letterCoins').textContent = `${PASTURE_COST} coins`;
  document.getElementById('letterGo').textContent = on === 'letter' ? 'Set off' : 'Put it away';
  document.getElementById('letterSkip').hidden = !out;
  document.getElementById('letterGo').focus({ preventScroll: true });
  el.querySelector('.letter-sheet').scrollTop = 0;
}
function closeLetter() {
  if (!LETTER.shown && !LETTER.side) return;
  LETTER.side = null;
  if (onStory() === 'letter') storyTo('way');
  if (!onStory() && state.feast?.at === 'letter') { state.feast.at = 'coming'; saveState(); }
  renderLetter();
  renderStory();
  const note = document.getElementById('storyNote');
  if (!note.hidden) document.getElementById('storyGo').focus({ preventScroll: true });
}
function openLetter() {
  LETTER.side = !onStory() && state.feast ? 'second' : ['straw', 'hen'].includes(onStory()) ? 'back' : 'front';
  SFX.click();
  renderLetter();
}

const TOLD = { what: '', far: null, near: false, inTown: false };
/** What there is to do next, over the picture. */
function renderStory() {
  const on = onStory();
  const note = document.getElementById('storyNote');
  const task = on === 'letter' || !state.farmer || atDoor() || state.gameOver ? null : on ? STORY[on].task() : feastTask();
  note.hidden = !task;
  document.getElementById('moreLetter').hidden = !task;
  note.classList.toggle('in-town', TOLD.inTown || document.getElementById('townMap')?.hidden === false); // under the map, where there is one
  const what = task ? `${task[0]} ${task[1]}` : '';
  if (what !== TOLD.what) {
    TOLD.what = what;
    if (task) {
      document.getElementById('storyWhat').textContent = what;
      note.classList.remove('fresh');
      void note.offsetWidth; // from the beginning, each time it is something else
      note.classList.add('fresh');
      document.getElementById('storySaid').textContent = `${task[1]}. ${task[2]}.`;
    }
  }
  if (!task) return;
  // In a hand there are no tabs to be seen, and it goes there itself.
  const how = task[3] && document.body.classList.contains('hand') ? 'Touch here for it' : task[2];
  document.getElementById('storyHow').textContent = how;
  note.classList.toggle('here', (TOLD.far !== null && TOLD.near) || (!!whereabouts.wheel && !task[3])); // and then there is nowhere to go, or no legs to go on
  document.getElementById('storyFar').textContent = TOLD.far === null ? '' : TOLD.near ? 'Here ·' : `${TOLD.far < 15 ? Math.round(TOLD.far) : Math.round(TOLD.far / 10) * 10} m ·`;
  document.getElementById('storyGo').setAttribute('aria-label', `What to do next: ${task[1]}. ${how}. ${task[3] ? 'Open it.' : TOLD.far === null || !TOLD.inTown ? 'Read the letter.' : 'Go there.'}`);
}

/* Asked once, of a farm from before there was a story, and not while there is
   something else being asked. */
function renderStoryCard() {
  const needed = Boolean(state.farmer) && state.story === null && state.clockAsked && !state.gameOver && !!window.Farm3DScene;
  document.getElementById('storyCard').classList.toggle('hidden', !needed);
}
function noStory() {
  state.story = { at: 'told', first: false, picked: 0, earned: 0 };
  SFX.click();
  saveState();
  render();
}
function storyMoves() {
  tellStory();
  feastMoves();
  renderLetter();
  renderStory();
}
function bindStory() {
  const on = (id, f) => document.getElementById(id).addEventListener('click', f);
  on('letterGo', () => { SFX.click(); closeLetter(); });
  on('letterSkip', () => { SFX.click(); skipTheWay(); });
  // There is a mark on the map as a rule, and she knows the way; or it is on one of the
  // tabs; if neither, there is the letter.
  on('storyGo', () => { const tab = STORY[onStory()]?.task()[3]; if (tab) { SFX.click(); setActiveTab(tab); } else if (window.Farm3DScene?.goToMark()) SFX.click(); else openLetter(); });
  on('storyPost', openLetter);
  on('storyYesBtn', arriveAgain);
  on('storyNoBtn', noStory);
  on('storyAgainBtn', () => (onStory() ? openLetter() : arriveAgain()));
  // On the paper, a key is the paper's: nobody walks off while they are reading.
  document.addEventListener('keydown', (e) => {
    if (!LETTER.shown) return;
    if (e.key === 'Escape') closeLetter();
    else if (e.key === 'Tab') {
      const stops = [...document.querySelectorAll('#letter button:not([hidden])')];
      const i = stops.indexOf(document.activeElement);
      stops[(i + (e.shiftKey ? stops.length - 1 : 1)) % stops.length].focus();
      e.preventDefault();
    } else if (e.key === 'Enter' || e.key === ' ') return; // which are the button's
    e.stopImmediatePropagation();
  }, true);
}

/* ------------------------------------------------------------------ */
/* Welcome back                                                          */
/* ------------------------------------------------------------------ */

// Below this, an absence isn't worth remarking on.
const AWAY_REPORT_MIN_MS = 2 * 60 * 1000;

function pluralise(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function formatAway(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) return pluralise(minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return pluralise(hours, 'hour');
  return pluralise(Math.floor(hours / 24), 'day');
}

// Work out what finished while the tab was closed. Crops and animals run off
// absolute timestamps, so anything whose completion time falls between the
// last visit and now ripened in the player's absence.
function buildAwayReport(lastSeenAt) {
  const awayMs = Date.now() - lastSeenAt;
  if (!Number.isFinite(awayMs) || awayMs < AWAY_REPORT_MIN_MS) return null;
  const finished = finishedSince(lastSeenAt);
  return finished && `Welcome back! You were away ${formatAway(awayMs)} — ${finished}.`;
}

/** What has got ripe and what has been laid, given or grown since then. */
function finishedSince(since) {
  const seenAtSec = since / 1000;
  const now = nowSec();

  const crops = state.plots.filter((p) => {
    if (!p.crop || !CROPS[p.crop]) return false;
    const readyAt = p.plantedAt + cropGrowTime(CROPS[p.crop], p);
    return readyAt <= now && readyAt > seenAtSec;
  }).length;

  let produce = 0;
  LIVESTOCK_ORDER.forEach((kind) => {
    const def = ANIMALS[kind];
    state[def.stateKey].forEach((a) => {
      if (a.state !== 'producing' || a.feedAt === null) return;
      const doneAt = a.feedAt + animalProduceTime(def);
      if (doneAt <= now && doneAt > seenAtSec) produce += 1;
    });
  });

  if (crops === 0 && produce === 0) return null;

  const parts = [];
  if (crops > 0) parts.push(`${pluralise(crops, 'crop')} ripened`);
  if (produce > 0) parts.push(`${pluralise(produce, 'animal')} finished producing`);
  return parts.join(' and ');
}

function showWelcomeBack(message) {
  if (!message) return;
  document.getElementById('welcomeBackText').textContent = message;
  document.getElementById('welcomeBack').classList.remove('hidden');
}

function dismissWelcomeBack() {
  document.getElementById('welcomeBack').classList.add('hidden');
  SFX.click();
}

/* ------------------------------------------------------------------ */
/* Save data export / import                                            */
/* ------------------------------------------------------------------ */

function downloadSave() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `farm-life-save-${dateStamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast('Save file downloaded');
}

function loadSaveFromFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let parsed;
    try {
      parsed = JSON.parse(reader.result);
    } catch (e) {
      SFX.error();
      showToast('That file is not a valid save.');
      return;
    }
    if (typeof parsed !== 'object' || parsed === null || !Array.isArray(parsed.plots) || typeof parsed.coins !== 'number') {
      SFX.error();
      showToast('That file is not a valid Farm Life save.');
      return;
    }
    if (!window.confirm('Loading this save will replace your current progress. Continue?')) {
      return;
    }
    state = migrateSave(parsed);
    catchTheBus();
    saveState();
    SFX.buy();
    showToast('Save loaded!');
    render();
  };
  reader.readAsText(file);
}

/* ------------------------------------------------------------------ */
/* Top bar / day-night cycle                                            */
/* ------------------------------------------------------------------ */

/* The strip of sky behind the panels, by how high the sun is, in degrees: its
   top, where it meets the hills, and the hills. Broad day until the sun is well
   down; gold and then red along the bottom as it goes; a blue hour; and night.
   Fading straight from the blue of day to the orange of dusk goes through a
   brown that no sky has ever been, which is why there are this many. */
const SKY_STOPS = [
  { alt: 20, top: [126, 200, 240], bottom: [191, 230, 168], ground: [143, 201, 106] },
  { alt: 7, top: [116, 168, 212], bottom: [244, 214, 160], ground: [150, 188, 104] },
  { alt: 0.5, top: [92, 122, 176], bottom: [255, 172, 104], ground: [150, 148, 90] },
  { alt: -4, top: [68, 90, 148], bottom: [226, 138, 116], ground: [104, 108, 84] },
  { alt: -8, top: [44, 62, 118], bottom: [116, 100, 146], ground: [62, 80, 66] },
  { alt: -14, top: [12, 22, 54], bottom: [28, 44, 78], ground: [34, 58, 32] },
];

let currentNightFactor = 0;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// The three numbers, not yet a css string — skyColorAt below needs to lerp
// a second time, toward a storm tint, before it settles on one.
function lerp3(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

// A flat, colourless grey — what a heavy overcast bleeds every band of the
// sky toward, top and ground alike, which is why one tint covers all three.
const STORM_TINT = [98, 104, 110];

// storm blends toward STORM_TINT on top of whatever the time of day already
// produced, in the same way stormProximity ramps rather than snaps: the
// forecast in updateHurricane already gives three days' warning, so the sky
// the player sees is the same three days going grey.
function skyColorAt(band, sunAlt, storm = 0) {
  let i = 1;
  while (i < SKY_STOPS.length - 1 && sunAlt < SKY_STOPS[i].alt) i += 1;
  const [from, to] = [SKY_STOPS[i - 1], SKY_STOPS[i]];
  const base = lerp3(from[band], to[band], clamp01((from.alt - sunAlt) / (from.alt - to.alt)));
  const [r, g, b] = storm > 0 ? lerp3(base, STORM_TINT, storm * 0.6) : base;
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

/* What is overhead, for the date it is on the farm. On Khoni's own clock that
   is simply now. On the quick one the year goes by in four weeks, one to a
   season, so the sun goes through its year in twenty-eight days, starting on
   the first of March as the farm does; and the moon keeps its own month of
   twenty-nine and a half, counted from the second of March 2026, so that every
   new farm has a full moon over its first nights. */
const YEAR_DAYS = SEASON_ORDER.length * SEASON_LENGTH_DAYS;
const FIRST_OF_MARCH = Almanac.daysAt(Date.UTC(2026, 2, 1));
function skyDates(hour = state.hour) {
  if (state.clock === 'khoni') {
    const day = Almanac.daysAt(Date.now()) + (hour - state.hour) / DAY_HOURS;
    return { season: day, month: day };
  }
  const gone = state.day - 1 + hour / DAY_HOURS;
  return {
    season: FIRST_OF_MARCH + ((gone % YEAR_DAYS) / YEAR_DAYS) * 365.2422,
    month: FIRST_OF_MARCH + 1 + gone,
  };
}
function heavenNow() {
  return { ...Almanac.sky({ ...skyDates(), hour: state.hour }), lat: Almanac.KHONI.lat };
}

/* Everything downstream of the clock — the sky's colour, where the sun and
   the moon are, whether it's day or night at all — comes from here, so the 3D
   scene can read the same sums through the bridge rather than a duplicate copy
   of them drifting out of step with the 2D sky. */
function daySkyState() {
  const heaven = heavenNow();
  /* How far the clouds have drifted, in seconds. They used to drift on
     performance.now(), which meant the sky looked different on every reload
     at the same in-game hour and made one screenshot of it impossible to
     compare against another. Tied to the clock instead, the same day at the
     same hour is the same sky. And they drift at the pace clouds do on either
     clock, which is why this is in seconds; a week of them, so that the number
     stays one a phone's graphics card can still tell from the next. */
  const drift = ((state.day % 7) + state.hour / DAY_HOURS) * (dayMs() / 1000);
  return {
    nightFactor: Almanac.night(heaven.sun.alt),
    isNight: heaven.sun.alt < -0.833,
    hour: state.hour,
    day: state.day,
    before: seasonBefore(),
    drift,
    heaven,
  };
}

/* The face the moon has on: the lit half's edge, and back up the line between
   its day and its night, which is half of an ellipse. */
function moonPath(elongation) {
  const waxing = elongation < 180;
  const across = (50 * Math.abs(Math.cos((elongation * Math.PI) / 180))).toFixed(1);
  const thin = elongation < 90 || elongation > 270;
  const out = waxing ? 1 : 0;
  return `M0,-50A50,50 0 0 ${out} 0,50A${across},50 0 0 ${thin ? 1 - out : out} 0,-50`;
}

const MOON_NAMES = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous',
  'full moon', 'waning gibbous', 'last quarter', 'waning crescent'];
function moonName(elongation) {
  return MOON_NAMES[Math.round(elongation / 45) % 8];
}

let lastMoonDrawn = null;
function updateDayNightVisuals() {
  const { nightFactor, heaven } = daySkyState();
  const root = document.documentElement.style;
  const storm = stormProximity();
  root.setProperty('--sky-top', skyColorAt('top', heaven.sun.alt, storm));
  root.setProperty('--sky-bottom', skyColorAt('bottom', heaven.sun.alt, storm));
  root.setProperty('--sky-ground', skyColorAt('ground', heaven.sun.alt, storm));
  // Not blended with storm: a sky gone grey at noon still has no business
  // showing stars. The gradient above carries the gloom on its own.
  root.setProperty('--night', (nightFactor * 0.8).toFixed(3));
  root.setProperty('--starlight', clamp01((-heaven.sun.alt - 5) / 9).toFixed(3));

  /* The strip above the panels looks south, from where the sun comes up at
     midsummer on the left to where it goes down on the right. What is up is
     in it as high as it stands; what is down has gone below the hills. */
  const band = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--sky-band'),
  ) || 94;
  for (const [id, { az, alt }] of [['celestialBody', heaven.sun], ['moonBody', heaven.moon]]) {
    const body = document.getElementById(id);
    if (!body) continue;
    const along = clamp01((az - 55) / 250);
    const high = Math.sqrt(clamp01(alt / 72));
    body.style.left = `${(6 + along * 88).toFixed(2)}%`;
    body.style.top = `${(band * (0.56 - 0.44 * high)).toFixed(1)}px`;
    body.style.opacity = clamp01((alt + 2) / 2.5).toFixed(2);
  }
  const drawn = Math.round(heaven.moon.elongation);
  if (drawn !== lastMoonDrawn) {
    lastMoonDrawn = drawn;
    document.getElementById('moonLit')?.setAttribute('d', moonPath(drawn));
  }

  currentNightFactor = nightFactor;
}

let lastCoinsShown = null;

function renderTopbar() {
  const coinsEl = document.getElementById('coinsLabel');
  coinsEl.textContent = `💰 ${state.coins}`;
  if (lastCoinsShown !== null && state.coins !== lastCoinsShown) {
    coinsEl.classList.remove('pop');
    void coinsEl.offsetWidth; // restart the animation
    coinsEl.classList.add('pop');
  }
  lastCoinsShown = state.coins;

  const isNight = currentNightFactor > 0.5;
  const farmer = FARMERS[state.farmer];
  const seasonGlyph = SEASON_GLYPH[currentSeason()];
  // Only once the forecast itself has something to say — same window as the
  // toast in updateHurricane, not a separate threshold invented for the label.
  const stormGlyph = stormProximity() > 0 ? ' 🌪️' : '';
  document.getElementById('dayWho').textContent = farmer ? `${farmer.emoji} ` : '';
  document.getElementById('dayTime').textContent = `${isNight ? '🌙' : '☀️'} ${clockText()}`;
  document.getElementById('dayCount').textContent = `Day ${state.day} ${seasonGlyph}${stormGlyph}`;
  document.getElementById('dayLabel').title = state.clock === 'khoni' ? `${khoniNow().text}, in Khoni` : '';

  const muteBtn = document.getElementById('muteBtn');
  muteBtn.textContent = state.muted ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-label', state.muted ? 'Unmute sound' : 'Mute sound');
  muteBtn.setAttribute('aria-pressed', String(state.muted));
  document.getElementById('moreSound').textContent = state.muted ? 'Sound is off' : 'Sound is on';
}

function toggleMute() {
  state.muted = !state.muted;
  saveState();
  syncMusic();
  render();
  SFX.click();
}

function toggleMusic() {
  state.musicOn = !state.musicOn;
  saveState();
  syncMusic();
  render();
  SFX.click();
}

function toggleNature() {
  state.natureOn = !state.natureOn;
  saveState();
  render();
  SFX.click();
}

function setVolume(value) {
  state.volume = clamp01(value);
  // Reaching for the slider implies wanting to hear something.
  if (state.volume > 0) state.muted = false;
  saveState();
  syncMusic();
  render();
}

function renderSoundSettings() {
  const musicBtn = document.getElementById('musicToggleBtn');
  const slider = document.getElementById('volumeSlider');
  const readout = document.getElementById('volumeReadout');
  if (!musicBtn || !slider) return;

  musicBtn.textContent = state.musicOn ? '🎵 Music: On' : '🎵 Music: Off';
  musicBtn.setAttribute('aria-pressed', String(state.musicOn));
  const natureBtn = document.getElementById('natureToggleBtn');
  natureBtn.textContent = state.natureOn ? '🐓 Outdoors: On' : '🐓 Outdoors: Off';
  natureBtn.setAttribute('aria-pressed', String(state.natureOn));

  const percent = Math.round(masterVolume() * 100);
  if (document.activeElement !== slider) slider.value = String(percent);
  readout.textContent = `${percent}%`;
}

/* What it says on the clock. */
function clockText(hour = state.hour) {
  const minutes = Math.floor(hour * 60 + 1e-6) % (DAY_HOURS * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/* A length of time in hours, to the nearest quarter: "1½ h", or "1½ hours". */
function hoursText(hours, long = false) {
  const quarters = Math.round(hours * 4);
  const text = `${quarters >= 4 ? Math.floor(quarters / 4) : ''}${['', '¼', '½', '¾'][quarters % 4]}`;
  return `${text} ${long ? 'hours' : 'h'}`;
}

/* The time and the date in Khoni. All of Georgia is four hours ahead of
   Greenwich, winter and summer, so this needs no table of anything and is right
   wherever the player is, as long as their own clock is. */
const KHONI_UTC_HOURS = 4;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'];
function khoniNow(at = Date.now()) {
  const there = new Date(at + KHONI_UTC_HOURS * 3_600_000);
  const ms = there.getTime();
  return {
    date: Math.floor(ms / 86_400_000), // whole days, for counting
    hour: (ms % 86_400_000) / 3_600_000,
    month: there.getUTCMonth(),
    text: `${WEEKDAYS[there.getUTCDay()]} ${there.getUTCDate()} ${MONTHS[there.getUTCMonth()]}`,
  };
}

/* On the quick clock the day is banked a tick at a time while the game is
   open, never read off the wall. Coming back to find nine hundred days gone
   and a purse full of subsidy was free money for doing nothing; those days have
   to be played through.

   The cap matters: a backgrounded tab has its timers throttled, so the first
   tick after a long absence can be minutes late. Crediting that gap would put
   the wall clock straight back in charge. */
const MAX_DAY_STEP_MS = 2000;
let lastDayTickAt = Date.now();

// Called whenever play resumes, so an absence is never banked as play time.
function resumeDayClock() {
  lastDayTickAt = Date.now();
}

function updateDay() {
  const now = Date.now();
  if (state.clock === 'khoni') {
    /* Khoni's is read off the wall, and that is the point of it. The farm's own
       count of days goes up by however many dates have gone by there. A phone
       whose clock is put back does not get younger. */
    const there = khoniNow(now);
    if (state.khoniDate !== null) state.day += Math.max(0, there.date - state.khoniDate);
    state.khoniDate = there.date;
    state.hour = there.hour;
  } else {
    // With the picture dark it stands still: whatever is to go by then is put on all at once.
    const step = asleep ? 0 : Math.min(Math.max(now - lastDayTickAt, 0), MAX_DAY_STEP_MS);
    state.hour += step / hourMs();
    if (state.hour >= DAY_HOURS) {
      state.day += Math.floor(state.hour / DAY_HOURS);
      state.hour %= DAY_HOURS; // on past midnight, not back to it
    }
  }
  lastDayTickAt = now;
  updateDayNightVisuals();
}

/* ------------------------------------------------------------------ */
/* Going to bed                                                          */
/* ------------------------------------------------------------------ */

/* The quick clock's night is eleven minutes long, with nearly everything shut
   for nearly all of it, so she can do what everybody else does. It is offered
   from eight in the evening, and she gets up with the sun: or at six in the
   summer, when it is up before anybody has a use for it, or at seven in the
   winter, when the bazaar opens whether it is light or not.

   The farm does not sleep. Everything on it gets as many hours older as she was
   in bed. But a night's sleep is not a thing to be punished for either, so the
   neighbour who looks in when Khoni's own clock runs on looks in here: whatever
   would have died or rotted by morning is found with a quarter of its time
   left.

   Khoni's own clock cannot be put on. There, the night is the night. */
const BED_FROM = 20;
const BED_TO = 5;
const wakeHour = () => Math.min(7, Math.max(6, Almanac.sunTimes(skyDates(12).season)[0]));
function canSleep() {
  return state.clock === 'quick' && Boolean(state.farmer) && !state.gameOver
    && (state.hour >= BED_FROM || state.hour < BED_TO);
}

/** Why she will not be up with the sun tomorrow, if there is anything: { late, why }. */
function badNight() {
  if (state.tales.shalva?.late === state.day - (state.hour < BED_TO ? 1 : 0)) return { late: 3, why: 'The wine was good, and there was a lot of it' };
  if (gelaIsAtIt() && !sleepsSound()) return { late: 1.5, why: 'Gela was at it until two' };
  return null;
}

/** Puts the farm on by the hours from now until she gets up. */
function passTheNight() {
  const sound = sleepsSound(); const read = readInto();
  const told = passTheTime((wakeHour() + (badNight()?.late ?? 0) - state.hour + DAY_HOURS) % DAY_HOURS);
  if (sound) quicken(FRESH, state.day * DAY_HOURS + 12); // and up with the sun, until noon
  if (read) quicken(READ, state.day * DAY_HOURS + BED_FROM);
  return told;
}

/** And by so many hours. What would have died meanwhile is only nearly dead. */
function passTheTime(hours) {
  const ms = hours * hourMs();
  const now = Date.now();
  if (state.hour + hours >= DAY_HOURS) state.day += 1;
  state.hour = (state.hour + hours) % DAY_HOURS;
  moveClocks(state, (at) => at - ms);
  const spared = (at, windowMs) => Math.max(at, now + windowMs * LOOKED_IN_FRACTION);
  state.plots.forEach((plot) => {
    if (Number.isFinite(plot.spoilsAt) && !plot.rotten) plot.spoilsAt = spared(plot.spoilsAt, cropSpoilMs());
  });
  ANIMAL_ORDER.forEach((kind) => {
    state[ANIMALS[kind].stateKey].forEach((animal) => {
      if (Number.isFinite(animal.starvesAt)) animal.starvesAt = spared(animal.starvesAt, animalStarveMs());
    });
  });
  if (Number.isFinite(state.farmerFedUntil)) {
    const grace = farmerCollapseMs();
    state.farmerFedUntil = spared(state.farmerFedUntil + grace, grace) - grace;
  }
  resumeDayClock();
  return finishedSince(now - ms);
}

const NIGHT_FADE_MS = 700;
let asleep = false;
function sleepUntilMorning() {
  if (asleep || !canSleep()) return false;
  if (!whereabouts.home) {
    if (window.Farm3DScene?.goToBed?.()) { SFX.click(); return true; }
    SFX.error();
    showToast(`🏠 ${FARMERS[state.farmer].emoji} sleeps at home. Go back to number 7 first.`);
    return false;
  }
  asleep = true;
  window.Farm3DScene?.abed?.(true);
  const veil = document.getElementById('sleepVeil');
  veil.classList.add('down');
  setTimeout(() => {
    const bad = badNight();
    const finished = passTheNight();
    asleep = false;
    window.Farm3DScene?.abed?.(false);
    tick();
    veil.classList.remove('down');
    showToast(bad ? `🥱 ${bad.why}. It is ${clockText()}, day ${state.day}${finished ? ` — ${finished}` : ''}.`
      : `🌅 Good morning! It is ${clockText()}, day ${state.day}${finished ? ` — ${finished}` : ''}.`);
  }, reducedMotion() ? 0 : NIGHT_FADE_MS);
  return true;
}

/* Whole days the farm has lasted. The first payment lands on day 2 — a day
   actually behind you, rather than a handout for opening the game. */
function daysSurvived() {
  return Math.max(0, state.day - 1);
}

function updateSubsidy() {
  if (state.gameOver) return;
  const owed = daysSurvived() - state.subsidiesPaid;
  if (owed <= 0) return;

  // Days nobody played are days on Khoni's clock, and only one of them pays.
  const paid = state.clock === 'khoni' ? 1 : owed;
  const amount = paid * subsidyAmount();
  state.coins += amount;
  state.stats.totalCoinsEarned += amount;
  state.subsidiesPaid += owed;
  SFX.buy();
  showToast(
    `🏛️ Government subsidy: +${amount}💰 for `
    + (paid === 1 ? `day ${state.subsidiesPaid} of farming.` : `${paid} days of farming.`),
  );
  saveState();
}

/* The storm itself: a dark sweep across the screen with debris torn through
   it. Finite, transform/opacity only, and skipped when the player has asked
   for less motion — the toast still says what happened. */
const STORM_FX_MS = 2600;
const STORM_DEBRIS = 16;

let stormOver = null; // when the last one is to be cleared away
function playHurricaneFx() {
  const layer = document.getElementById('stormLayer');
  if (!layer || reducedMotion()) return;
  layer.innerHTML = '';
  layer.classList.remove('hidden');
  // Over the picture it is the picture that has things flying about in it.
  const seen = farmShown() && window.Farm3DScene?.storm;
  if (seen) seen();

  for (let i = 0; !seen && i < STORM_DEBRIS; i += 1) {
    const bit = document.createElement('span');
    bit.className = 'debris';
    bit.textContent = ['🌾', '🍃', '🌽', '🪵', '🍂'][i % 5];
    bit.style.top = `${5 + Math.random() * 85}%`;
    bit.style.animationDelay = `${(Math.random() * 1.1).toFixed(2)}s`;
    bit.style.setProperty('--spin', `${540 + Math.random() * 540}deg`);
    bit.style.setProperty('--rise', `${-40 + Math.random() * 80}px`);
    layer.appendChild(bit);
  }

  clearTimeout(stormOver); // or it takes this one with it
  stormOver = setTimeout(() => {
    layer.classList.add('hidden');
    layer.innerHTML = '';
  }, STORM_FX_MS);
}

/* ------------------------------------------------------------------ */
/* Hurricanes                                                           */
/* ------------------------------------------------------------------ */

// Storms are counted off the calendar, like the subsidy: the first lands on
// the day after two full weeks, the next two weeks after that.
function hurricanesDue() {
  return Math.max(0, Math.floor((state.day - 1) / HURRICANE_DAYS));
}

function nextHurricaneDay() {
  return (state.hurricanesSeen + 1) * HURRICANE_DAYS + 1;
}

function daysToHurricane() {
  return Math.max(0, nextHurricaneDay() - state.day);
}

/* 0 outside the forecast window, climbing to 1 on the day itself — the same
   window updateHurricane already warns across, read as a ramp instead of a
   threshold so the yard can darken and the rain can build in rather than
   snap on. Storms arrive on a clean calendar boundary, so this never needs
   the "several came due at once" handling resolveHurricane does. */
function stormProximity() {
  const away = daysToHurricane();
  if (away > HURRICANE_WARNING_DAYS) return 0;
  return 1 - away / HURRICANE_WARNING_DAYS;
}

function updateHurricane() {
  if (state.gameOver) return;

  // Warn once as the forecast closes in, so a barn can still be bought.
  const away = daysToHurricane();
  if (away <= HURRICANE_WARNING_DAYS && away > 0) {
    if (!state.hurricaneWarned) {
      state.hurricaneWarned = true;
      SFX.error();
      const exposed = Math.max(0, herdSize() - barnCapacity());
      const held = Object.values(state.inventory).reduce((n, v) => n + v, 0);
      const risks = [];
      if (exposed > 0) risks.push(`${exposed} ${exposed === 1 ? 'animal' : 'animals'} with no shelter`);
      if (held > 0 && !barnStoresProduce()) risks.push(`${held} stored ${held === 1 ? 'item' : 'items'}`);
      showToast(
        `🌪️ Storm warning: a hurricane hits on day ${nextHurricaneDay()}. `
        + 'Every crop in the ground will be lost'
        + (risks.length ? `, along with ${risks.join(' and ')}.` : '. Everything else is under cover.'),
      );
      saveState();
    }
  } else if (away > HURRICANE_WARNING_DAYS && state.hurricaneWarned) {
    state.hurricaneWarned = false;
    saveState();
  }

  if (hurricanesDue() <= state.hurricanesSeen) return;
  /* On Khoni's clock it may have come and gone with the game shut, or be here
     before anybody was told of it. Neither is a storm to be punished for. */
  if (state.clock === 'khoni' && (!state.hurricaneWarned || state.day > hurricanesDue() * HURRICANE_DAYS + 1)) {
    state.hurricanesSeen = hurricanesDue();
    state.hurricaneWarned = false;
    showToast('🌪️ A storm crossed Khoni while you were away. The neighbours shut everything up for you.');
    saveState();
    return;
  }
  /* Several storms can only come due at once if the calendar jumped, and being
     hit repeatedly for one absence would be punishing twice over. Take the
     count and weather it as a single storm. */
  state.hurricanesSeen = hurricanesDue();
  state.hurricaneWarned = false;
  resolveHurricane();
}

function resolveHurricane() {
  const flattened = state.plots.filter((p) => p.crop).length;
  if (state.kept.insured) state.kept.claim = state.plots.reduce((sum, { crop }) => sum + (CROPS[crop]?.seedCost ?? 0), 0);
  delete state.kept.insured;
  state.plots = state.plots.map(() => emptyPlot());

  // Stores go the same way as the field unless there is a loft over them.
  let spoiled = 0;
  // Or somebody over the road who runs across and gets hold of half of it.
  const { merab } = state.tales;
  const helped = Boolean(merab) && !(merab.away && state.day >= merab.away.from && state.day <= merab.away.to);
  let saved = 0;
  if (!barnStoresProduce()) {
    Object.keys(state.inventory).forEach((key) => {
      const kept = helped ? Math.floor(state.inventory[key] / 2) : 0;
      saved += kept;
      spoiled += state.inventory[key] - kept;
      state.inventory[key] = kept;
    });
    if (saved > 0) state.tales.merab.saved = state.day;
  }

  /* The barn shelters the dearest animals first — what any farmer would do
     with limited stalls, and it keeps the loss as small as it can be. */
  const capacity = barnCapacity();
  const all = [];
  ANIMAL_ORDER.forEach((kind) => {
    state[ANIMALS[kind].stateKey].forEach((animal) => all.push({ kind, animal }));
  });
  all.sort((a, b) => ANIMALS[b.kind].buyBaseCost - ANIMALS[a.kind].buyBaseCost);

  const sheltered = new Set(all.slice(0, capacity).map(({ animal }) => animal.id));
  const lost = all.length - sheltered.size;
  ANIMAL_ORDER.forEach((kind) => {
    const key = ANIMALS[kind].stateKey;
    state[key] = state[key].filter((a) => sheltered.has(a.id));
  });

  SFX.error();
  View.hurricane();

  const parts = [];
  if (flattened > 0) parts.push(`${flattened} ${flattened === 1 ? 'crop was' : 'crops were'} flattened`);
  if (spoiled > 0) parts.push(`${spoiled} ${spoiled === 1 ? 'item' : 'items'} blew out of your stores`);
  if (saved > 0) parts.push(`Merab got ${saved} of them under his own roof in time`);
  if (lost > 0) parts.push(`${lost} ${lost === 1 ? 'animal was' : 'animals were'} lost`);
  if (sheltered.size > 0) parts.push(`${sheltered.size} sheltered in the ${BARNS[state.barn].name.toLowerCase()}`);
  if (barnStoresProduce()) parts.push('your stores held');
  showToast(`🌪️ A hurricane hit the farm! ${parts.length ? parts.join(', ') + '.' : 'Nothing was out to lose.'}`);

  saveState();
  render();
}

function buyBarn(key) {
  const barn = BARNS[key];
  if (!barn || state.barn === key) return;
  if (!marketServes()) { shopRefusal(); return; }
  // Never let a purchase move backwards to less shelter.
  if (BARNS[state.barn] && BARNS[state.barn].capacity >= barn.capacity) return;

  const price = barnPrice(key);
  if (state.coins < price) {
    SFX.error();
    showToast('Not enough coins!');
    return;
  }
  const upgrading = Boolean(state.barn);
  if (!window.confirm(
    `Buy the ${barn.name} for ${price.toLocaleString('en-GB')} coins?\n\n`
    + `It shelters ${barn.capacity} animals from every hurricane. Crops are lost `
    + 'either way — nothing protects a field.',
  )) return;

  state.coins -= price;
  state.barn = key;
  SFX.buy();
  showToast(`${barn.emoji} ${barn.name} built${upgrading ? ' (upgraded)' : ''} — `
    + `${barn.capacity} animals now have shelter.`);
  saveState();
  render();
}

/* ------------------------------------------------------------------ */
/* Achievements tab                                                      */
/* ------------------------------------------------------------------ */

function checkAchievements() {
  ACHIEVEMENTS.forEach((ach) => {
    if (state.unlockedAchievements.includes(ach.id)) return;
    if (!ach.check(state)) return;
    state.unlockedAchievements.push(ach.id);
    state.coins += ach.reward;
    SFX.achievement();
    showToast(`🏆 ${ach.name} unlocked! +${ach.reward}💰`);
    saveState();
  });
}

function renderAchievements() {
  const list = document.getElementById('achievementsList');

  if (list.children.length !== ACHIEVEMENTS.length) {
    list.innerHTML = '';
    ACHIEVEMENTS.forEach(() => list.appendChild(document.createElement('div')));
  }

  ACHIEVEMENTS.forEach((ach, i) => {
    const unlocked = state.unlockedAchievements.includes(ach.id);
    const card = list.children[i];
    const sig = unlocked ? 'unlocked' : 'locked';
    if (card.dataset.sig === sig) return;

    card.className = 'achievement-card' + (unlocked ? ' unlocked' : '');
    card.innerHTML = `
      <div class="achievement-emoji">${unlocked ? ach.emoji : '🔒'}</div>
      <div class="achievement-name">${ach.name}</div>
      <div class="achievement-desc">${ach.description}</div>
      <div class="achievement-reward">${unlocked ? 'Earned' : 'Reward'}: ${ach.reward}💰</div>
    `;
    card.dataset.sig = sig;
  });

  const progress = document.getElementById('achievementsProgress');
  progress.textContent = `${state.unlockedAchievements.length} / ${ACHIEVEMENTS.length} unlocked`;
}

/* ------------------------------------------------------------------ */
/* Dream tab — the two grand goals                                      */
/* ------------------------------------------------------------------ */

function renderDream() {
  const intro = document.getElementById('dreamIntro');
  const owned = state.dreamHome;

  intro.textContent = owned
    ? `You bought the ${DREAM_HOMES[owned].name}. The farm keeps running — `
      + 'this one is yours for good.'
    : 'Two ways to finish the story, and you only ever get one of them. '
      + 'Buying either takes the other off the market permanently.';

  const list = document.getElementById('dreamList');
  if (list.children.length !== DREAM_ORDER.length) {
    list.innerHTML = '';
    DREAM_ORDER.forEach(() => list.appendChild(document.createElement('div')));
  }

  DREAM_ORDER.forEach((key, i) => {
    const home = DREAM_HOMES[key];
    const card = list.children[i];
    const isOwned = owned === key;
    const forfeited = Boolean(owned) && !isOwned;
    const affordable = !owned && state.coins >= home.cost;
    const percent = Math.min(100, Math.floor((state.coins / home.cost) * 100));

    const seen = Boolean(state.seenHomes[key]);
    const status = isOwned ? 'owned' : forfeited ? 'forfeited' : affordable ? 'ready' : 'saving';
    // The viewing rides in the signature, or driving out to look at a
    // property would leave its card saying "not yet seen" until something
    // else happened to change it.
    const sig = `${status}:${seen}:${status === 'saving' ? percent : ''}`;
    if (card.dataset.sig !== sig) {
      card.className = `dream-card ${status}`;
      card.innerHTML = '';

      const emoji = document.createElement('div');
      emoji.className = 'dream-emoji';
      emoji.textContent = forfeited ? '🚫' : home.emoji;
      emoji.setAttribute('aria-hidden', 'true');
      card.appendChild(emoji);

      const name = document.createElement('div');
      name.className = 'dream-name';
      name.textContent = home.name;
      card.appendChild(name);

      const tagline = document.createElement('div');
      tagline.className = 'dream-tagline';
      tagline.textContent = home.tagline;
      card.appendChild(tagline);

      const desc = document.createElement('div');
      desc.className = 'dream-desc';
      desc.textContent = home.describe;
      card.appendChild(desc);

      /* What the card says about the place itself, which changes once she
         has been. Before: where the lane is, so "go and look at it" is an
         instruction rather than a riddle. After: what she found when she
         got there, which is the reward for the drive and the thing that
         makes the property feel like somewhere rather than a price. */
      if (!forfeited) {
        const visit = document.createElement('p');
        visit.className = `dream-visit ${seen ? 'seen' : 'unseen'}`;
        visit.textContent = seen ? `✅ Seen it. ${home.seen}` : `📍 ${home.directions}`;
        card.appendChild(visit);
      }

      const price = document.createElement('div');
      price.className = 'dream-price';
      price.textContent = `${home.cost.toLocaleString('en-GB')}💰`;
      card.appendChild(price);

      if (!owned) {
        const bar = document.createElement('div');
        bar.className = 'dream-progress';
        bar.setAttribute('role', 'progressbar');
        bar.setAttribute('aria-label', `Savings towards the ${home.name}`);
        bar.setAttribute('aria-valuemin', '0');
        bar.setAttribute('aria-valuemax', '100');
        const fill = document.createElement('div');
        fill.className = 'dream-progress-fill';
        bar.appendChild(fill);
        card.appendChild(bar);
      }

      const btn = document.createElement('button');
      btn.className = 'dream-btn';
      if (isOwned) {
        btn.textContent = '🎉 Yours — see it again';
        btn.onclick = () => showEnding(key);
      } else if (forfeited) {
        btn.textContent = 'No longer available';
        btn.disabled = true;
      } else if (!seen) {
        /* Not disabled-with-a-price: the button says what is actually
           standing between the player and the purchase. A greyed-out "Buy
           the Grand Villa" beside forty thousand coins they have just
           earned would read as a bug, and they would be right to think so. */
        btn.textContent = `🚗 Drive out and see it first`;
        btn.disabled = true;
      } else {
        btn.textContent = `Buy the ${home.name}`;
        btn.disabled = !affordable;
        btn.onclick = () => buyDreamHome(key);
      }
      card.appendChild(btn);
      card.dataset.sig = sig;
    }

    // Savings creep up constantly, so the bar and its label update in place.
    const fill = card.querySelector('.dream-progress-fill');
    if (fill) {
      fill.style.width = `${percent}%`;
      fill.parentElement.setAttribute('aria-valuenow', String(percent));
      fill.parentElement.title =
        `${state.coins.toLocaleString('en-GB')} of ${home.cost.toLocaleString('en-GB')}💰 saved`;
    }
  });
}

function buyDreamHome(key) {
  const home = DREAM_HOMES[key];
  if (!home || state.dreamHome) return;
  /* Nobody buys a house sight unseen — and mechanically, this is what the
     two new lanes are *for*. Checked here as well as on the button for the
     reason every gate in this file is checked twice: the button is drawn
     from a render that may be stale, and the action is the rule. */
  if (!state.seenHomes[key]) {
    SFX.error();
    showToast(`Drive out and see the ${home.name} first.`);
    return;
  }
  if (state.coins < home.cost) {
    SFX.error();
    showToast('Not enough coins!');
    return;
  }

  // Irreversible and it forfeits the other goal, so make the trade explicit.
  const other = DREAM_ORDER.find((k) => k !== key);
  const confirmed = window.confirm(
    `Buy the ${home.name} for ${home.cost.toLocaleString('en-GB')} coins?\n\n`
    + `This is final: the ${DREAM_HOMES[other].name} will no longer be available.`,
  );
  if (!confirmed) return;

  state.coins -= home.cost;
  state.dreamHome = key;
  SFX.achievement();
  showToast(`${home.emoji} You bought the ${home.name}! The farm is a home now.`);
  View.float({ dream: true }, home.emoji, 'gain');
  saveState();
  render();
  showEnding(key);
}

/* ------------------------------------------------------------------ */
/* Render / loop                                                        */
/* ------------------------------------------------------------------ */

function render() {
  updateGuardians();
  checkAchievements();
  renderTopbar();
  renderGameOver();
  renderFarmerPicker();
  renderClockCard();
  renderStoryCard();
  if (farmShown()) {
    document.getElementById('onboardingBanner').classList.toggle('hidden', state.onboarded || ['letter', 'way', 'vines'].includes(onStory()));
    renderFarmer();
    renderSeedBar();
    renderPlots();
  }
  if (activeTab === 'animals') {
    ANIMAL_ORDER.forEach((kind) => renderAnimalList(kind));
    GUARDIAN_ORDER.forEach((kind) => renderGuardStatus(kind));
    renderBuyButtons();
  } else if (activeTab === 'market') {
    renderMarket();
    renderBarnForecast();
    renderBarns();
    renderDifficultyChoice('difficultyChoice');
    renderClockChoice('clockChoice');
    renderPictureChoice();
    renderOftenChoice();
    document.getElementById('storyAgainBtn').textContent = onStory() ? '✉️ Read the letter' : '🚐 Arrive again';
    renderFarmerChoice();
  } else if (activeTab === 'city') {
    renderUpgrades();
  } else if (activeTab === 'achievements') {
    renderAchievements();
  } else if (activeTab === 'dream') {
    renderDream();
  }
}

function tick() {
  // While the tab is backgrounded — switching apps on a phone, mostly —
  // there is nothing to draw. Everything runs off absolute timestamps, so
  // skipping the work costs no progress and it all catches up on return.
  if (document.hidden) return;
  updateDay();
  updateSubsidy();
  updateHurricane();
  updateSpoilage();
  // Before starvation, so a guardian coming off shift starts its hunger clock
  // on the same tick rather than the next one.
  updateGuardians();
  updateStarvation();
  updateFarmerHealth();
  updateRaids();
  updateNeighbours();
  keptMoves();
  render();
  state.lastSeenAt = Date.now();
  saveState();
}

// If another tab (or the installed app alongside the browser) has played more
// recently than us, take its progress instead of writing our stale copy over
// the top of it. Only the visible tab ticks, so this is all it takes for two
// copies of the game to stop overwriting each other.
function adoptNewerSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const stored = JSON.parse(raw);
    if (Number.isFinite(stored.lastSeenAt) && stored.lastSeenAt > (state.lastSeenAt || 0)) {
      state = migrateSave(stored);
      catchTheBus();
      return true;
    }
  } catch (e) { /* unreadable save: keep playing with what we have */ }
  return false;
}

// Leaving the page is the moment progress is most likely to be lost, so
// commit it rather than waiting for the next tick.
function handleVisibilityChange() {
  if (document.hidden) {
    NEWER.gone = Date.now();
    state.lastSeenAt = Date.now();
    saveState();
    stopMusic();
    // Let the browser reclaim the audio graph instead of leaving scheduled
    // notes queued against a context the OS has frozen.
    if (audioCtx && audioCtx.state === 'running') audioCtx.suspend().catch(() => {});
  } else {
    resumeDayClock(); // the time spent hidden is not play time
    // Shelf life and hunger only burn down while someone is actually playing,
    // so hand back the time spent in the background. If we adopted another
    // tab's save instead, migrateSave has already done that for its copy.
    if (!adoptNewerSave()) shiftPlayClocks(state, Date.now() - state.lastSeenAt);
    // Push any raid that fell due while away out to a fresh interval.
    const now = Date.now();
    if (now >= state.nextWolfRaidAt) state.nextWolfRaidAt = scheduleRaid(WOLF_RAID_HOURS);
    if (now >= state.nextPestRaidAt) state.nextPestRaidAt = scheduleRaid(PEST_RAID_HOURS);
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    syncMusic();
    updateDay();
    render();
    // And only when they have been given back what was theirs: see `NEWER`.
    if (NEWER.name && NEWER.gone && Date.now() - NEWER.gone > ASK_EVERY) takeNewer(); else askForNewer();
  }
}

/* ------------------------------------------------------------------ */
/* Init                                                                  */
/* ------------------------------------------------------------------ */

function init() {
  // Read the absence before anything overwrites lastSeenAt.
  const awayReport = buildAwayReport(state.lastSeenAt);
  offerHomeScreen(Date.now() - state.lastSeenAt);
  catchTheBus();

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
  });
  document.getElementById('muteBtn').addEventListener('click', toggleMute);
  bindWholeScreen();
  document.getElementById('helpBtn').addEventListener('click', openHelp);
  document.getElementById('endingCloseBtn').addEventListener('click', closeEnding);
  document.getElementById('restartBtn').addEventListener('click', restartGame);
  document.getElementById('newFarmBtn').addEventListener('click', restartGame);
  document.getElementById('gameOverLoadBtn')
    .addEventListener('click', () => document.getElementById('loadSaveInput').click());
  document.getElementById('helpCloseBtn').addEventListener('click', closeHelp);
  document.getElementById('helpPanel').addEventListener('click', (e) => {
    if (e.target.id === 'helpPanel') closeHelp(); // tap the backdrop to dismiss
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeHelp();
  });
  document.getElementById('onboardingDismissBtn').addEventListener('click', dismissOnboarding);
  bindStory();
  document.getElementById('welcomeDismissBtn').addEventListener('click', dismissWelcomeBack);
  bindPlotGridKeys();

  document.getElementById('musicToggleBtn').addEventListener('click', toggleMusic);
  document.getElementById('natureToggleBtn').addEventListener('click', toggleNature);
  const volumeSlider = document.getElementById('volumeSlider');
  volumeSlider.addEventListener('input', () => setVolume(Number(volumeSlider.value) / 100));

  document.addEventListener('visibilitychange', handleVisibilityChange);
  // pagehide is the one teardown event phones fire reliably; unload is not.
  window.addEventListener('pagehide', () => {
    while (helpPicks()); // whoever was still at it gets it done
    state.lastSeenAt = Date.now();
    saveState();
  });

  for (const id of ['newerNote', 'newerBtn']) document.getElementById(id).addEventListener('click', takeNewer);
  renderVersion();
  document.getElementById('downloadSaveBtn').addEventListener('click', downloadSave);
  document.getElementById('homeScreenBtn').addEventListener('click', toHomeScreen);
  renderHomeScreen();
  const loadInput = document.getElementById('loadSaveInput');
  document.getElementById('loadSaveBtn').addEventListener('click', () => loadInput.click());
  loadInput.addEventListener('change', () => {
    if (loadInput.files.length > 0) loadSaveFromFile(loadInput.files[0]);
    loadInput.value = '';
  });

  // Persist straight away rather than waiting for the first tick, so a
  // migrated save is committed even if the player closes the tab immediately.
  state.lastSeenAt = Date.now();
  saveState();

  resumeDayClock();
  updateDayNightVisuals();
  render();
  showWelcomeBack(awayReport);
  setInterval(tick, 1000);
  setInterval(listen, LISTEN_MS);
  setInterval(firstSteps, 300);
  setInterval(storyMoves, 300);
  armMusicOnFirstGesture();
  registerServiceWorker();
  readyHowFast();
}

/* A newer version of the game than this. It is asked for when somebody comes back to
   it, and every ten minutes while they play, and is put by behind them. Until it is
   taken they go on with this one, all of it (see sw.js). It is taken by itself where
   that is in nobody's way: with the door still shut, or when they have been gone for a
   while. Otherwise it is said, and it is for them to say when. */
const VERSION = document.documentElement.dataset.version;
const ASK_EVERY = 10 * 60_000;
const NEWER = { at: null, asked: 0, name: null, gone: 0, going: false };
const numberOfVersion = (name) => Number(/v(\d+)$/.exec(name ?? '')?.[1] ?? 0);
function askForNewer() {
  if (!NEWER.at || document.hidden || Date.now() - NEWER.asked < ASK_EVERY) return;
  NEWER.asked = Date.now();
  NEWER.at.update().catch(() => {});
}
/** Whether it was taken by itself already, on this tab: once is enough. */
const tookNewer = (name) => {
  try {
    if (!name) return window.sessionStorage.getItem('farm-took');
    window.sessionStorage.setItem('farm-took', name);
  } catch { /* then it cannot be told, and it is only offered */ }
  return name ?? NEWER.name;
};
function takeNewer() {
  if (NEWER.going) return;
  NEWER.going = true;
  tookNewer(NEWER.name);
  state.lastSeenAt = Date.now();
  saveState();
  // Its worker first, if that is there and waiting; and if it does not answer, without it.
  const go = () => window.location.reload();
  navigator.serviceWorker.addEventListener('controllerchange', go, { once: true });
  NEWER.at?.waiting?.postMessage('take over');
  setTimeout(go, NEWER.at?.waiting ? 2000 : 0);
}
async function newerCame() {
  const names = (await window.caches.keys()).filter((name) => name.startsWith('farm-life-3d-')).sort((a, b) => numberOfVersion(b) - numberOfVersion(a));
  // It may be this one that has come: a page straight from the net is here before its worker is.
  if (numberOfVersion(names[0]) <= numberOfVersion(VERSION)) { NEWER.at?.waiting?.postMessage('take over'); return; }
  if (NEWER.name === names[0]) return;
  [NEWER.name] = names;
  if (atDoor() && tookNewer() !== NEWER.name) { takeNewer(); return; }
  const note = document.getElementById('newerNote');
  note.classList.remove('hidden');
  setTimeout(() => note.classList.add('hidden'), 30_000);
  renderVersion();
}
function renderVersion() {
  document.getElementById('versionSays').textContent = `Number ${numberOfVersion(VERSION)}. ${NEWER.name ? `There is a newer one, number ${numberOfVersion(NEWER.name)}. Your farm stays as it is.` : 'When there is a newer one, it comes by itself.'}`;
  document.getElementById('newerBtn').hidden = !NEWER.name;
}
/** Look out for one, from now on. */
function watchForNewer(at) {
  NEWER.at = at; NEWER.asked = Date.now();
  const come = () => { newerCame().catch(() => {}); };
  const look = (worker) => worker?.addEventListener('statechange', () => { if (worker.state === 'installed') come(); });
  look(at.installing);
  at.addEventListener('updatefound', () => look(at.installing));
  if (at.waiting) come();
  setInterval(askForNewer, 60_000);
}

// Caches the app shell so the game keeps working offline and can be installed
// to a home screen. Registration failing is never fatal — the game runs fine
// without it (and service workers are unavailable on file:// URLs).
// It sends for everything there is, which is not to be in the way of what is
// wanted first: so not before she can be let in, or it is plain she will not be.
let putBy = () => {};
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  let done = false;
  putBy = () => {
    if (done) return;
    done = true;
    // And what is only for a machine like this one, if it is one: see DRAWN there.
    const drawn = () => { if ((drawnAt() ?? 'simple') !== 'simple') navigator.serviceWorker.ready.then((at) => at.active?.postMessage('drawn')).catch(() => {}); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { drawn(); newerCame().catch(() => {}); });
    /* A browser looks by itself whether there is another worker, but not before the page has
       been quiet for a second, and on a slow machine that is a minute or two. */
    navigator.serviceWorker.register('sw.js').then((at) => { watchForNewer(at); if (navigator.serviceWorker.controller) return at.update(); return null; }).catch(() => {});
    drawn();
  };
  if (DOOR.ready) putBy();
  else window.addEventListener('load', () => window.setTimeout(putBy, 30_000), { once: true });
}

init();
