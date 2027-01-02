/* What comes of what is done for somebody in Khoni: hair, soles, roses, books, the
 * post and the bank; and what the town itself has to give.
 *
 * counters.js says what there is and what it costs. The simple things that a line of it
 * can do are script.js's (DOES); these are the ones that go on after one has left the
 * shop, or that only one shop has. All that is kept of them is in the save under `kept`,
 * in days:
 *
 *   hair     { cut, colour, beard }: how the farmer has it now
 *   boots    { until }: the last day that the soles are good for
 *   looks    the last day that the bazaar thinks well of them for it
 *   roses    the days that roses were planted at number 7, at most four
 *   almanac  the last day that it has something to say about
 *   book     the night that is read into
 *   lick     the day that the animals had their salt
 *   post     { what, back }: a parcel on its way, and the day there is an answer
 *   wrote    how many times she has written back
 *   notice   the day that the paper has it in
 *   bank     { in, owes, by }: put by; to be paid back, and by when
 *   candles  { day, up, down }: how many of the farmer's are burning in the church
 *   ticket   the day that there was one for the museum, and it is good for ever
 *   cases    which of the things there have been looked at: a bit for each (CASES)
 *   seat     the day that they were last in the theatre
 *   plays    which of the three they have seen: a bit for each (PLAYS)
 *   stall    the day that there was one of their own at the bazaar
 *   name     what the farm is called
 *   spice    the last day that there is any of it to cook with
 *   hive     the day that the bees came
 *   trip     the day that they were last in Kutaisi
 *   trips    and how many times that makes
 *   crate    { day, pays }: one that has gone there without them, and what comes back for it
 *   lost     the day that they last had something out of the lost property
 *   had      { day, of }: what they have had of the neighbours' today, by its name
 *   cup      the day that Zhuzhuna last looked into theirs
 *   kids     the morning that Tako and Vato will see to the animals
 *   insured  the day that the beds were written down at the City Hall, until there is a storm
 *   claim    what the seed was worth that it had, until it has been paid for
 *   form     the day that one was handed in; and forms, how many have been answered
 *   bench    the day that there was one on the square
 *   patrol   the last day that the police drive past
 *   coat     and the last that a scarecrow in one of theirs is any use
 *   major    the day that he came
 *   fuel     the last day that there is any of the good one in the tank
 *   blood    the day that they last gave some
 *   army     how many of Merab's tales they have heard, and toast, how many of Zurab's
 *   piano    { day, learnt }: the last day that it was played, and which tunes they can: a bit for each (tunes.js)
 *   cook     { day, of, made, out, n }: when something was last cooked, and what; which of the dishes have been: a bit for each (recipes.js);
 *            and the last day that any was sold at the bazaar, and how many of them
 *   jars     what there is on her shelf for the winter: how many of each (recipes.js, larder.js)
 *   picked   { day, of }: the last day that anything was picked in the yard, and from which trees
 *   chichilaki  the day that one was stood in the room for New Year; and bulbs, that there was a string of lights for the balcony
 *   seen     the last morning that was looked at here
 *
 * This comes with the first counter, or with the game if there is any of it in the
 * save, and it is not in the first picture either way.
 */
import { TINS } from './bodies.js';
import { BUS, CASES, PLAYS, playOf } from './counters.js';
import { RECIPES } from './recipes.js';
import { showers } from './weather.js';
import { PLAN } from './plot.js';

export const CUTS = 3;
const BOOTS = { days: 21, worn: 14 }; // new, and by how much a mend puts it off
export const ROSES = PLAN.bought.beds.length; // there is no more room for them by the path
export const IN_FLOWER = PLAN.bought.out; // days, and from then on a bunch a week
const LICK = 0.25;
const ANSWER = 3; // days there and back
const SENDS = { card: 1, small: 3, big: 5 }; // how many tangerines there are in the answer
export const JAR = 4; // days that the bees take over one
const NIGHTLY = 0.01; // of what is put by
const MOST_A_NIGHT = 20;
const HOLDS = 5000;
export const LOAN = { sum: 300, back: 340, days: 7 };
const LEAVES = 20; // the bank does not take the last of anybody's money
const CANDLES = 3; // of each sort, that are burning for one person
const AWAY = 5 / 3; // what Kutaisi pays, of what one gets at the gate; and out of a crate the driver takes his tenth
const BY_CRATE = 1.5;
const FORM = 3; // days, that they take over one
const SEEN_COMING = 3; // and as many before a storm nobody can be insured against it any more
const AGAIN = 56; // days, before anybody is let give blood once more
const LONGEST = 22; // letters: there is no more room for them on the board

const LETTERS = [
  'It came, and nothing in it was broken but the string. I have put the jar where I can see it from bed.',
  'You did not write how the roses are, so I suppose that something is the matter with the roses.',
  'The sea is as it always is. I have told it about you. It was not surprised.',
  'Is he still at it with that car? Say that I can hear it from here. I can’t. Say it anyway.',
  'Eat something. I know that you do. Eat something else as well.',
  'The neighbour here has a cow that looks at one just as ours did, and I go past there on purpose.',
];

/* What comes of a form, one after another: how much, and what of seed. */
const ANSWERS = [
  { coins: 60, says: 'Your request has been granted, in part. They do not say which part.' },
  { seeds: ['carrot', 6], says: 'They regret. They have, however, found six beds’ worth of carrot seed in the cupboard with your name in it.' },
  { coins: 90, says: 'This is about the request of the year before last. It has been granted.' },
];

/** What a farm may be called: anything that can be written on a board, and one line of it. */
export const nameOf = (v) => (typeof v === 'string' ? [...v.replace(/[^\p{L}\p{M}\p{N} .,’'&!-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, LONGEST).join('').trim() : '');
const whole = (v, most = 1e6) => (Number.isFinite(v) && v > 0 ? Math.min(most, Math.floor(v)) : 0);
/** What there is of it in a save, and nothing that could not be. */
export function clean(kept) {
  const k = kept && typeof kept === 'object' ? kept : {};
  const out = {};
  const put = (name, v) => { if (v) out[name] = v; };
  for (const name of ['looks', 'almanac', 'book', 'lick', 'wrote', 'notice', 'seen', 'ticket', 'seat', 'stall', 'spice', 'hive', 'trip', 'trips', 'lost', 'cup', 'kids', 'insured', 'claim', 'form', 'forms', 'bench', 'patrol', 'coat', 'major', 'fuel', 'blood', 'army', 'toast', 'chichilaki', 'bulbs']) put(name, whole(k[name]));
  put('cases', whole(k.cases, 2 ** CASES.length - 1)); put('plays', whole(k.plays, 2 ** PLAYS.length - 1)); put('name', nameOf(k.name));
  if (whole(k.candles?.day)) out.candles = { day: whole(k.candles.day), up: whole(k.candles.up, CANDLES), down: whole(k.candles.down, CANDLES) };
  if (k.hair && typeof k.hair === 'object') out.hair = { cut: whole(k.hair.cut, CUTS - 1), colour: whole(k.hair.colour, TINS.length - 1), beard: k.hair.beard ? 1 : 0 };
  if (whole(k.had?.day) && Array.isArray(k.had.of)) out.had = { day: whole(k.had.day), of: k.had.of.filter((s) => typeof s === 'string').slice(0, 24) };
  if (whole(k.piano?.day)) out.piano = { day: whole(k.piano.day), learnt: whole(k.piano.learnt, 2 ** 7 - 1) };
  if (whole(k.cook?.day)) out.cook = { day: whole(k.cook.day), of: whole(k.cook.of, 15), made: whole(k.cook.made, 2 ** 16 - 1), ...(whole(k.cook.out) && { out: k.cook.out, n: whole(k.cook.n, 99) }) };
  if (k.jars && typeof k.jars === 'object') { const jars = Object.fromEntries(RECIPES.filter((r) => r.jar && whole(k.jars[r.id])).map((r) => [r.id, whole(k.jars[r.id], 6)])); if (Object.keys(jars).length) out.jars = jars; }
  if (whole(k.picked?.day) && Array.isArray(k.picked.of)) out.picked = { day: whole(k.picked.day), of: k.picked.of.filter((s) => PLAN.fruit.some(([sort]) => sort === s)).slice(0, PLAN.fruit.length) };
  if (whole(k.boots?.until)) out.boots = { until: whole(k.boots.until) };
  if (whole(k.crate?.day)) out.crate = { day: whole(k.crate.day), pays: whole(k.crate.pays, 1e5) };
  if (Array.isArray(k.roses)) { const r = k.roses.map((d) => whole(d)).filter(Boolean).slice(0, ROSES); if (r.length) out.roses = r; }
  if (['card', 'small', 'big'].includes(k.post?.what) && whole(k.post.back)) out.post = { what: k.post.what, back: whole(k.post.back) };
  const [sum, owes] = [whole(k.bank?.in, HOLDS), whole(k.bank?.owes, LOAN.back)];
  if (sum || owes) out.bank = { in: sum, ...(owes && { owes, by: whole(k.bank.by) }) };
  return out;
}

const clock = (h) => `${String(Math.floor(h) % 24).padStart(2, '0')}:00`;
/** What the almanac has to say about a day. */
export function skyOf(day, season) {
  const all = showers(day, season);
  const snow = season === 'winter';
  if (!all.length) return ['Dry, all day', 'Fine, by and large', 'Not a drop'][day % 3];
  return `${snow ? 'Snow' : all[0][2] > 0.7 ? 'Heavy rain' : 'Rain'} ${all.map(([from, to]) => `from ${clock(from)} to ${clock(to + 0.5)}`).join(' and ')}`;
}

/** `farm` is what script.js lets it have (see `deedsReady`). */
export function buildDeeds(farm) {
  /* As long as it is the same one it is kept as it is; and whatever has been loaded in
     its place is looked through first. */
  let known = null;
  let toBed = false; // at the guest house, and on the way up to it
  let upstairs = false; // at the City Hall, and the rope is off
  const kept = () => { const s = farm.state(); if (s.kept !== known) { known = clean(s.kept); s.kept = known; } return known; };
  const day = () => farm.state().day;
  const theBank = () => (kept().bank ??= { in: 0 });
  const tidy = () => { const b = kept().bank; if (b && !b.in && !b.owes) delete kept().bank; };
  const theHair = () => (kept().hair ??= { cut: 0, colour: 0, beard: 0 });
  /** What a quarter of what they are at would be worth: { all, worth }. */
  function atIt() {
    const all = farm.livestock().filter(({ animal }) => animal.state === 'producing');
    return { all, worth: Math.round(all.reduce((sum, { def }) => sum + def.produceYield * (def.forBeds ? 5 : farm.goods[def.produceKey].sellPrice) * LICK, 0)) };
  }
  const almanacSays = (d) => {
    const storm = farm.nextStorm();
    return `${skyOf(d, farm.seasonOf(d))}. ${storm - day() <= 0 ? 'And today is the storm' : `The next storm is on day ${storm}, ${storm - day() === 1 ? 'which is tomorrow' : `in ${storm - day()} days`}`}.`;
  };

  /** What there is to be sold in another town: how many, what they would get for it there, and what it would be here. */
  function elsewhere(goods, pays) {
    const sum = (of) => goods.reduce((all, { key, qty }) => all + qty * of(key), 0);
    return { n: goods.reduce((n, g) => n + g.qty, 0), there: sum((key) => Math.round(farm.gate(key) * pays)), here: sum(farm.bazaar) };
  }
  const earned = (coins) => { const s = farm.state(); s.coins += coins; s.stats.totalCoinsEarned += coins; };

  const lit = () => { const c = kept().candles; return c?.day === day() ? c : { day: day(), up: 0, down: 0 }; };
  const had = () => (kept().had?.day === day() ? kept().had : { day: day(), of: [] });
  const DOES = {
    /** One that is lit in the church, `up` or `down`: that is all it does. */
    candle: {
      idle: (where) => (lit()[where] >= CANDLES ? 'There are three of yours burning there.' : ''),
      now: (where) => { const c = lit(); c[where] += 1; kept().candles = c; },
    },
    ticket: {
      idle: () => (kept().ticket ? 'You have one. Your name is on it.' : ''),
      now: () => { kept().ticket = day(); },
    },
    /** This evening's play, seen from the second row; and a good night after it. */
    seat: {
      idle: () => (kept().seat === day() ? 'You have seen it today. It ended as it always does.' : !farm.real() && farm.state().hour >= 20.5 ? 'It is all but over. Tomorrow there is another, at seven.' : ''),
      now: () => {
        const k = kept(); k.seat = day(); k.book = farm.night(); k.plays = (k.plays ?? 0) | (2 ** PLAYS.indexOf(playOf(day())));
        farm.evening(playOf(day()));
        return 'The second row, on the aisle. If you have sweets with you, unwrap them now.';
      },
    },
    stall: {
      idle: () => (kept().stall ? 'You have one, and it says so in the large book. The one by the bus stop.' : ''),
      now: () => { kept().stall = day(); return 'The one by the bus stop. The board is up already: somebody had a ladder.'; },
    },
    /** What the farm is called, from now on. */
    name: {
      idle: (what) => (!nameOf(what) ? 'She looks at you over her glasses. Something has to be written there.' : kept().name === nameOf(what) ? 'That is what it is called.' : ''),
      now: (what) => { kept().name = nameOf(what); return `“${kept().name}”. She blots it, and reads it out to the whole room.`; },
    },
    /** So much milk for cheese, if they have it with them. */
    swap: {
      idle: (milk) => {
        const { inventory, bag } = farm.state(); const n = farm.along('milk');
        if (n < milk) return inventory.milk >= milk ? 'You have as much as that, but it is not here.' : `That takes four of milk, and you have ${n || 'none'} with you.`;
        return (bag.sulguni ?? 0) + 2 > farm.bagHolds ? 'There is no more room for those in your bag.' : '';
      },
      now: (milk) => { const { bag } = farm.state(); farm.partWith('milk', milk); bag.sulguni = (bag.sulguni ?? 0) + 2; },
    },
    /** Something out of the bag again: `{ honey: 1 }`. */
    /** One of her own jars, down off the shelf and into the bag; and all there are in there back up. */
    jar: {
      idle: (id) => (!(kept().jars?.[id] > 0) ? 'That was the last of it.' : (farm.state().bag[id] ?? 0) >= farm.bagHolds ? 'There is no more room for those in your bag.' : ''),
      now: (id) => { const k = kept(); k.jars[id] -= 1; if (!k.jars[id]) delete k.jars[id]; const { bag } = farm.state(); bag[id] = (bag[id] ?? 0) + 1; },
    },
    unjar: {
      idle: () => '',
      now: () => { const { bag } = farm.state(); const jars = (kept().jars ??= {}); for (const { id } of RECIPES.filter((r) => r.jar && bag[r.id])) { const n = Math.min(bag[id], farm.bagHolds - (jars[id] ?? 0)); jars[id] = (jars[id] ?? 0) + n; bag[id] -= n; if (!bag[id]) delete bag[id]; } return 'Back up with them. The winter is long.'; },
    },
    unbag: {
      idle: (all) => (Object.entries(all).every(([key, n]) => farm.state().bag[key] >= n) ? '' : 'There is none of that in your bag.'),
      now: (all) => { const { bag } = farm.state(); for (const [key, n] of Object.entries(all)) { bag[key] -= n; if (!bag[key]) delete bag[key]; } farm.state().coins += 24; return 'Twenty-four, and he counts it into your hand.'; },
    },
    spice: {
      idle: (days) => ((kept().spice ?? 0) >= day() + days / 2 ? 'There is still more than half of the last lot.' : ''),
      now: (days) => { kept().spice = day() + days - 1; },
    },
    hive: {
      idle: () => (kept().hive ? 'They are under your plum tree already, and they are well.' : ''),
      now: () => { kept().hive = day(); return 'He brings them himself, and after dark, so that everybody is at home. Leave the gate on the latch.'; },
    },
    /** For New Year: the shaved tree, which is burnt when it is over, and a string of lights, which is not. */
    chichilaki: {
      idle: () => (kept().chichilaki ? 'There is one in your room already, and it is enough for one house.' : ''),
      now: () => { kept().chichilaki = day(); return 'His nephew runs on ahead with it. It is in the long room by the time that you are, in the corner by the piano.'; },
    },
    bulbs: {
      idle: () => (kept().bulbs ? 'You have a string of those. It is along your balcony.' : ''),
      now: () => { kept().bulbs = day(); return 'The nephew again, and a ladder. They are along your balcony and under the eaves, and two of them are out, and then they are not.'; },
    },
    /** To Kutaisi on the bus, with whatever there is along, and back before it is dark (journey.js). */
    journey: {
      idle: () => (kept().trip === day() ? 'You have been there today. It will still be there tomorrow.' : !farm.real() && farm.state().hour > BUS.last ? 'There is one more, but none that brings you back today.' : ''),
      now: () => {
        const k = kept(); k.trip = day(); k.trips = (k.trips ?? 0) + 1;
        const sell = () => {
          const goods = farm.brought(); if (!goods.length) return '';
          const { there } = elsewhere(goods, AWAY); for (const { key, qty } of goods) farm.partWith(key, qty);
          earned(there); return `Sold ${farm.listOf(goods)} for ${there}💰.`;
        };
        import('./journey.js').then((m) => m.journey(k.trips - 1, { dark: farm.dark, sell, pass: () => (farm.real() ? null : farm.pass(BUS.takes)), home: () => { farm.backByBus(); farm.save(); }, say: farm.say, clock: farm.clock })).catch((err) => console.warn('farm: the bus has not come', err));
        return 'Stand one, the one with the curtains. He waits for nobody, but he does drive past slowly.';
      },
    },
    /** What is in their arms, with somebody else: and the money for it in the morning. */
    send: {
      idle: () => (kept().crate ? 'There is one of yours on its way already. Tomorrow there is another.' : farm.inArms().length ? '' : 'You have nothing in your arms that could be put in it.'),
      now: () => {
        const goods = farm.inArms(); kept().crate = { day: day(), pays: elsewhere(goods, BY_CRATE).there };
        for (const { key, qty } of goods) farm.partWith(key, qty);
        return `${farm.listOf(goods)}, and your name on the lid. He has never yet lost one.`;
      },
    },
    /** What nobody has come back for, one of them a day; and what it does then is what it does. */
    lost: {
      idle: (does) => (kept().lost === day() ? 'That was all there is for today. Something else always turns up.' : farm.whyNot(does)),
      now: (does) => { kept().lost = day(); return farm.doIt(does); },
    },
    /** What there is once a day, at somebody's own table: its name, and what it does. */
    daily: {
      idle: ([name, does]) => (had().of.includes(name) ? 'You have had that today. Tomorrow there is another.' : farm.whyNot(does)),
      now: ([name, does]) => { const h = had(); h.of.push(name); kept().had = h; return farm.doIt(does); },
    },
    /** Three of wool, if they have it with them, and what Tsiala makes of it. */
    knit: {
      idle: (wool) => {
        const { inventory, bag } = farm.state(); const n = farm.along('wool');
        if (n < wool) return inventory.wool >= wool ? 'You have as much as that, but it is not here.' : `That takes three of wool, and you have ${n || 'none'} with you.`;
        return (bag.socks ?? 0) >= farm.bagHolds ? 'There is no more room for those in your bag.' : '';
      },
      now: (wool) => { const { bag } = farm.state(); farm.partWith('wool', wool); bag.socks = (bag.socks ?? 0) + 1; },
    },
    /** Tomorrow, out of what is left in the cup: what the bazaar will want, and what is coming down on it. */
    cup: {
      idle: () => (kept().cup === day() ? 'She has turned it over already. It does not say anything else the second time.' : ''),
      now: () => { kept().cup = day(); return `“${farm.doIt({ tells: 1 })} And here at the edge: ${skyOf(day() + 1, farm.seasonOf(day() + 1)).toLowerCase()}. I only read what is there.”`; },
    },
    kids: {
      idle: () => (kept().kids > day() ? 'They have promised already, both of them, and shaken hands on it.' : farm.livestock().length || farm.state().dogs.length ? '' : 'You have no animals for them to see to.'),
      now: () => { kept().kids = day() + 1; },
    },
    /** Something that is between the farm and one of the four houses (carryOut in script.js). */
    tale: {
      idle: ([home, deed]) => { const t = farm.state().tales[home]; return !t ? 'You would have to have been introduced first.' : deed.unsaid && t.gossip !== day() ? 'She has not said anything about you today. Yet.' : ''; },
      now: ([home, deed]) => { farm.tale(home, deed); },
    },
    /** In a bed that somebody else has made, where nobody hammers, and with breakfast. */
    night: {
      idle: () => (toBed || (farm.real() && kept().book >= farm.night() && farm.state().quiet >= farm.night()) ? 'It is all made up for you already.' : farm.real() || farm.bedtime() ? '' : 'The bed is made up, but the night begins at eight.'),
      now: () => {
        const s = farm.state(); kept().book = farm.night(); s.quiet = Math.max(s.quiet, farm.night());
        if (farm.real()) { farm.eat(1); return 'Breakfast first, then. Who says that it has to be morning?'; }
        toBed = true; // and nobody pays for it twice who presses twice
        setTimeout(() => farm.dark(() => { const done = farm.sleep(); farm.eat(1); farm.wakeThere(); farm.save(); return done; }).then((done) => {
          if (done === false) return;
          farm.say(`🌅 Good morning! It is ${farm.clock()}, day ${day()}, and you have had breakfast already${typeof done === 'string' ? ` — ${done}` : ''}.`);
        }).finally(() => { toBed = false; }), 2400);
        return 'The room on the right. There is a second blanket in the wardrobe. There is always a second blanket.';
      },
    },
    /** What is in the ground, written down at the City Hall: good until a storm has had it. */
    insure: {
      idle: () => (kept().insured ? 'They are in the book already, every one of them.' : farm.nextStorm() - day() <= SEEN_COMING ? 'It has been on the radio. We also have a radio.' : ''),
      now: () => { kept().insured = day(); return 'She writes down every bed, and what you say is in it, and does not believe a word.'; },
    },
    form: {
      idle: () => (kept().form ? 'There is one of yours with them already. It is lying on top.' : ''),
      now: () => { kept().form = day(); return 'You have filled in page seven twice. That happens to everybody.'; },
    },
    bench: {
      idle: () => (kept().bench ? 'You have one, and there is somebody sitting on it.' : ''),
      now: () => { kept().bench = day(); return 'It is out there already. They had one over, and the plate is quickly done.'; },
    },
    /** A glass of seeds, thrown down where she stands. */
    birds: {
      idle: () => (farm.state().hour > 20 || farm.state().hour < 6 ? 'They have all gone to bed, up in the leaves.' : farm.crumbsLeft() > 15 ? 'There is enough of the last one lying there yet. Let them eat up.' : ''),
      now: () => { const n = farm.crumbs(); return n > 2 ? `Down it goes, and out of nowhere there are ${n} of them. Stand still, and they walk over your shoes.` : 'Down it goes. The sparrows have seen it before the pigeons have.'; },
    },
    /** Up the stairs, once there has been time to read what she says to it. */
    roof: { idle: () => (upstairs ? 'The rope is off already. After you.' : ''), now: () => { upstairs = true; setTimeout(() => { upstairs = false; farm.aloft(); }, 2200); return 'She unhooks the rope. “Hold on to the rail, and do not touch the hands. It is people’s time.”'; } },
    patrol: {
      idle: (days) => ((kept().patrol ?? 0) >= day() + days - 1 ? 'They have been told. They have written it on the back of the hand.' : ''),
      now: (days) => { kept().patrol = day() + days - 1; },
    },
    coat: {
      idle: (days) => ((kept().coat ?? 0) >= day() + days / 2 ? 'The one that you have is still respected.' : ''),
      now: (days) => { kept().coat = day() + days - 1; return 'It is out by your beds before you are. He salutes it.'; },
    },
    /** One dog, and there is only the one. */
    major: {
      idle: () => (kept().major ? 'He is with you already.' : farm.state().pasture ? '' : 'He asks where he would be sleeping. There is no place for him in your long house yet.'),
      now: () => { kept().major = day(); farm.dog(); return 'He gets up, looks at the sergeant, and goes and sits down beside you. That is all there is to it.'; },
    },
    /** Another way of having it: `cut` is which. */
    cut: {
      idle: (cut) => ((kept().hair?.cut ?? 0) === cut ? 'That is how you have it.' : ''),
      now: (cut) => { theHair().cut = cut; },
    },
    colour: {
      idle: (colour) => ((kept().hair?.colour ?? 0) === colour ? 'That is the colour it is.' : ''),
      now: (colour) => { theHair().colour = colour; },
    },
    beard: {
      idle: (on) => ((kept().hair?.beard ?? 0) === on ? 'So it is.' : ''),
      now: (on) => { theHair().beard = on; },
    },
    /** Seen to, so that the bazaar thinks well of them: for so many days, and this is the first. */
    looks: {
      idle: (days) => ((kept().looks ?? 0) >= day() + days - 1 ? 'There is nothing about you to be improved on today.' : ''),
      now: (days) => { kept().looks = Math.max(kept().looks ?? 0, day() + days - 1); },
    },
    /** Of the good one, for so many days: scene.js drives by it (`tuned`). */
    fuel: {
      idle: (days) => ((kept().fuel ?? 0) >= day() + days - 1 ? 'It is full. Any more would only run down the side.' : ''),
      now: (days) => { kept().fuel = day() + days - 1; },
    },
    blood: {
      idle: () => { const left = kept().blood ? kept().blood + AGAIN - day() : 0; return left > 0 ? `You have given. In ${left === 1 ? 'a day' : `${left} days`} they will be glad of it again.` : ''; },
      now: () => { const k = kept(); k.blood = day(); k.looks = Math.max(k.looks ?? 0, day() + 1); farm.doIt({ feed: 0.4 }); },
    },
    boots: {
      idle: () => ((kept().boots?.until ?? 0) > day() + BOOTS.worn ? 'You have a pair on, and they are as good as new.' : ''),
      now: () => { kept().boots = { until: day() + BOOTS.days - 1 }; },
    },
    mend: {
      idle: () => (!kept().boots ? 'You have nothing on that is worth mending.' : kept().boots.until > day() + BOOTS.days - BOOTS.worn ? 'There is nothing the matter with them yet.' : ''),
      now: () => { kept().boots.until = Math.max(kept().boots.until, day() - 1) + BOOTS.worn; },
    },
    /** One more by the path at number 7. */
    rose: {
      idle: () => ((kept().roses?.length ?? 0) >= ROSES ? 'There is no more room for one by your path.' : ''),
      now: () => { (kept().roses ??= []).push(day()); },
    },
    /** Dug in with the next so many beds. */
    compost: {
      idle: (beds) => (farm.state().compost >= beds * 3 ? 'You have more of that lying about than you have beds.' : ''),
      now: (beds) => { farm.state().compost += beds; },
    },
    lick: {
      idle: () => (kept().lick === day() ? 'They have had theirs for today.' : atIt().all.length ? '' : 'None of your animals has eaten, and so there is nothing to hurry.'),
      now: () => { kept().lick = day(); for (const { animal, def } of atIt().all) animal.feedAt -= farm.takes(def, animal) * LICK; },
    },
    /** So many days of it, and this is one of them. */
    almanac: {
      idle: (days) => ((kept().almanac ?? 0) >= day() + days / 2 ? 'You have one, and are not half through it.' : ''),
      now: (days) => { kept().almanac = day() + days; return `Tomorrow: ${almanacSays(day() + 1)}`; },
    },
    /** To be read tonight. */
    book: {
      idle: () => (kept().book >= farm.night() ? 'You have one for tonight, and it is a long one.' : ''),
      now: () => { kept().book = farm.night(); },
    },
    parcel: {
      idle: () => (kept().post ? 'There is one on its way to her already.' : ''),
      now: (what) => { kept().post = { what, back: day() + ANSWER }; },
    },
    /** A line in tomorrow's paper. */
    notice: {
      idle: () => (kept().notice > day() ? 'It goes in tomorrow. They have it already.' : ''),
      now: () => { kept().notice = day() + 1; },
    },
    put: {
      idle: (sum) => ((kept().bank?.in ?? 0) + sum > HOLDS ? 'That is as much as they will look after for one person.' : ''),
      now: (sum) => { theBank().in += sum; return `There are ${theBank().in}💰 of yours there now.`; },
    },
    /** So much of it, or all there is. */
    fetch: {
      idle: () => (kept().bank?.in ? '' : 'There is nothing of yours there.'),
      now: (sum) => { const got = Math.min(sum, theBank().in); theBank().in -= got; farm.state().coins += got; tidy(); return `${got}💰, counted twice.`; },
    },
    borrow: {
      idle: () => (kept().bank?.owes ? 'First what is owed already.' : ''),
      now: () => { Object.assign(theBank(), { owes: LOAN.back, by: day() + LOAN.days }); farm.state().coins += LOAN.sum; },
    },
    repay: {
      idle: () => (kept().bank?.owes ? '' : 'You owe nobody anything here.'),
      now: () => { const b = theBank(); delete b.owes; delete b.by; tidy(); },
    },
  };

  /** What counters.js has to know of it, to say what there is. */
  function now() {
    const k = kept(); const b = k.bank ?? {};
    return {
      farmer: farm.state().farmer === 'male' ? 'male' : 'female', hair: { cut: 0, colour: 0, beard: 0, ...k.hair }, lick: atIt().worth,
      bank: { in: b.in ?? 0, owes: b.owes ?? 0, days: b.owes ? Math.max(0, b.by - day()) : 0 }, wrote: k.wrote ?? 0, called: k.name ?? '', major: k.major ?? 0, beds: farm.state().unlockedPlots,
      jars: k.jars ?? {}, out: Object.fromEntries(RECIPES.filter((r) => r.jar && farm.state().bag[r.id]).map((r) => [r.id, farm.state().bag[r.id]])), hive: k.hive ?? 0, chichilaki: k.chichilaki ?? 0, bulbs: k.bulbs ?? 0, honey: farm.state().bag.honey ?? 0, along: elsewhere(farm.brought(), AWAY), arms: elsewhere(farm.inArms(), BY_CRATE),
    };
  }
  /** One of the things in the museum has been read about: how many of them that makes. */
  function saw(place, look) {
    const i = CASES.indexOf(look);
    if (place !== 'k-museum' || i < 0) return null;
    const k = kept(); k.cases = (k.cases ?? 0) | (2 ** i);
    return { seen: CASES.filter((_, n) => k.cases & (2 ** n)).length, of: CASES.length };
  }

  /* Once for each day there has been, on the first look at it that is taken. What there
     is to say is said one thing after another: the last of it would be all that anybody
     saw of it otherwise. */
  let queue = [];
  function sayNext() {
    const text = queue.shift();
    if (!text) return;
    farm.say(text);
    if (queue.length) setTimeout(sayNext, 6500);
  }
  function morning() {
    const k = kept(); const today = day();
    if (k.seen === today) return;
    const nights = k.seen ? Math.max(0, today - k.seen) : 0;
    k.seen = today;
    const first = queue.length === 0;
    if (k.chichilaki && (farm.holiday() === null || today - k.chichilaki > 31)) delete k.chichilaki; // last year's
    const { bag } = farm.state();
    const give = (what, n) => { bag[what] = Math.min(farm.bagHolds, (bag[what] ?? 0) + n); };
    if (k.bank) {
      for (let i = 0; i < Math.min(nights, 60); i += 1) k.bank.in = Math.min(HOLDS, k.bank.in + Math.min(MOST_A_NIGHT, Math.floor(k.bank.in * NIGHTLY)));
      if (k.bank.owes && today > k.bank.by) {
        // Out of the purse as far as that goes, and then out of what is put by.
        const got = Math.min(k.bank.owes, Math.max(0, farm.state().coins - LEAVES)); farm.state().coins -= got; k.bank.owes -= got;
        const more = Math.min(k.bank.owes, k.bank.in); k.bank.in -= more; k.bank.owes -= more;
        if (got + more) queue.push(`🏦 The bank has come for its money: ${got + more}💰${k.bank.owes ? `, and it will be back for the other ${k.bank.owes}` : ', and that is the end of it'}.`);
        if (!k.bank.owes) { delete k.bank.owes; delete k.bank.by; }
      }
      tidy();
    }
    if (k.crate && k.crate.day < today) { const { pays } = k.crate; delete k.crate; earned(pays); queue.push(`📦 The driver has been: ${pays}💰 for your crate, and they ask whether there is any more of it.`); }
    if (k.post && today >= k.post.back) {
      const what = k.post.what; const n = k.wrote ?? 0;
      delete k.post; k.wrote = n + 1;
      give('tangerine', SENDS[what]);
      if (what === 'big') farm.seeds('greens', 4);
      queue.push(`✉️ From the sea: “${LETTERS[n % LETTERS.length]}” There ${what === 'big' ? 'are five tangerines in with it, and 🥬 seed for four beds' : what === 'card' ? 'is a tangerine in with it' : 'are three tangerines in with it'}.`);
    }
    if (k.claim) { const { claim } = k; delete k.claim; earned(claim); queue.push(`🏛️ From the City Hall: ${claim}💰, for the seed that the storm had. Venera has counted the beds herself, from the roof.`); }
    if (k.form && today >= k.form + FORM) {
      const { coins, seeds, says } = ANSWERS[(k.forms ?? 0) % ANSWERS.length]; delete k.form; k.forms = (k.forms ?? 0) + 1;
      if (coins) earned(coins); if (seeds) farm.seeds(...seeds);
      queue.push(`📋 From the farmers’ fund: “${says}” ${coins ? `${coins}💰 are in with it.` : 'It is in with it.'}`);
    }
    if (k.boots && nights && k.boots.until < today && k.boots.until >= today - nights) queue.push('🥾 Your boots have let the water in. Vakhtang, on the main road, can do something about that.');
    const out = (k.roses ?? []).filter((d) => { for (let n = 0; n < Math.min(nights, IN_FLOWER); n += 1) { const age = today - n - d; if (age >= IN_FLOWER && age % IN_FLOWER === 0) return true; } return false; }).length;
    if (out) { give('flowers', out); queue.push(`🌹 ${out > 1 ? `${out} of your roses are` : 'The rose by your path is'} out. You have cut ${out > 1 ? 'a bunch of each' : 'a bunch of it'}, and it is in the bag.`); }
    /* A jar every so many days since they came, and none while they sleep. */
    let jars = 0;
    if (k.hive) for (let n = 0; n < Math.min(nights, 28); n += 1) { const age = today - n - k.hive; if (age > 0 && age % JAR === 0 && farm.seasonOf(today - n) !== 'winter') jars += 1; }
    if (jars) { give('honey', jars); queue.push(`🍯 The bees have been busy, and so has Bondo: ${jars > 1 ? `there are ${jars} jars` : 'there is a jar'} of your own honey in the bag.`); }
    if (k.kids && k.kids <= today) {
      const late = k.kids < today; delete k.kids; const any = !late && !farm.whyNot({ fodder: 1 });
      if (any) farm.doIt({ fodder: 1 });
      queue.push(any ? '🧒 Tako and Vato have been in the yard since six. Whatever was hungry has eaten, and one of the hens has a ribbon on.' : '🧒 Tako and Vato have been, but there was nobody hungry. They have talked to them instead.');
    }
    if (k.almanac >= today && nights) queue.push(`📖 The almanac, for today: ${almanacSays(today)}`);
    if (first) sayNext();
  }
  return { DOES, now, morning, saw };
}
