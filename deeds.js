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
 *   seen     the last morning that was looked at here
 *
 * This comes with the first counter, or with the game if there is any of it in the
 * save, and it is not in the first picture either way.
 */
import { TINS } from './bodies.js';
import { CASES, PLAYS, playOf } from './counters.js';
import { showers } from './weather.js';
import { PLAN } from './plot.js';

export const CUTS = 3;
const BOOTS = { days: 21, worn: 14 }; // new, and by how much a mend puts it off
export const ROSES = PLAN.bought.beds.length; // there is no more room for them by the path
export const IN_FLOWER = PLAN.bought.out; // days, and from then on a bunch a week
const LICK = 0.25;
const ANSWER = 3; // days there and back
const NIGHTLY = 0.01; // of what is put by
const MOST_A_NIGHT = 20;
const HOLDS = 5000;
export const LOAN = { sum: 300, back: 340, days: 7 };
const LEAVES = 20; // the bank does not take the last of anybody's money
const CANDLES = 3; // of each sort, that are burning for one person
const LONGEST = 22; // letters: there is no more room for them on the board

const LETTERS = [
  'It came, and nothing in it was broken but the string. I have put the jar where I can see it from bed.',
  'You did not write how the roses are, so I suppose that something is the matter with the roses.',
  'The sea is as it always is. I have told it about you. It was not surprised.',
  'Is he still at it with that car? Say that I can hear it from here. I can’t. Say it anyway.',
  'Eat something. I know that you do. Eat something else as well.',
  'The neighbour here has a cow that looks at one just as ours did, and I go past there on purpose.',
];

/** What a farm may be called: anything that can be written on a board, and one line of it. */
export const nameOf = (v) => (typeof v === 'string' ? [...v.replace(/[^\p{L}\p{M}\p{N} .,’'&!-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, LONGEST).join('').trim() : '');
const whole = (v, most = 1e6) => (Number.isFinite(v) && v > 0 ? Math.min(most, Math.floor(v)) : 0);
/** What there is of it in a save, and nothing that could not be. */
export function clean(kept) {
  const k = kept && typeof kept === 'object' ? kept : {};
  const out = {};
  const put = (name, v) => { if (v) out[name] = v; };
  for (const name of ['looks', 'almanac', 'book', 'lick', 'wrote', 'notice', 'seen', 'ticket', 'seat', 'stall']) put(name, whole(k[name]));
  put('cases', whole(k.cases, 2 ** CASES.length - 1)); put('plays', whole(k.plays, 2 ** PLAYS.length - 1)); put('name', nameOf(k.name));
  if (whole(k.candles?.day)) out.candles = { day: whole(k.candles.day), up: whole(k.candles.up, CANDLES), down: whole(k.candles.down, CANDLES) };
  if (k.hair && typeof k.hair === 'object') out.hair = { cut: whole(k.hair.cut, CUTS - 1), colour: whole(k.hair.colour, TINS.length - 1), beard: k.hair.beard ? 1 : 0 };
  if (whole(k.boots?.until)) out.boots = { until: whole(k.boots.until) };
  if (Array.isArray(k.roses)) { const r = k.roses.map((d) => whole(d)).filter(Boolean).slice(0, ROSES); if (r.length) out.roses = r; }
  if (['small', 'big'].includes(k.post?.what) && whole(k.post.back)) out.post = { what: k.post.what, back: whole(k.post.back) };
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

  const lit = () => { const c = kept().candles; return c?.day === day() ? c : { day: day(), up: 0, down: 0 }; };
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
      bank: { in: b.in ?? 0, owes: b.owes ?? 0, days: b.owes ? Math.max(0, b.by - day()) : 0 }, wrote: k.wrote ?? 0, called: k.name ?? '',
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
    if (k.post && today >= k.post.back) {
      const what = k.post.what; const n = k.wrote ?? 0;
      delete k.post; k.wrote = n + 1;
      give('tangerine', what === 'big' ? 5 : 3);
      if (what === 'big') farm.seeds('greens', 4);
      queue.push(`✉️ From the sea: “${LETTERS[n % LETTERS.length]}” There ${what === 'big' ? 'are five tangerines in with it, and 🥬 seed for four beds' : 'are three tangerines in with it'}.`);
    }
    if (k.boots && nights && k.boots.until < today && k.boots.until >= today - nights) queue.push('🥾 Your boots have let the water in. Vakhtang, on the main road, can do something about that.');
    const out = (k.roses ?? []).filter((d) => { for (let n = 0; n < Math.min(nights, IN_FLOWER); n += 1) { const age = today - n - d; if (age >= IN_FLOWER && age % IN_FLOWER === 0) return true; } return false; }).length;
    if (out) { give('flowers', out); queue.push(`🌹 ${out > 1 ? `${out} of your roses are` : 'The rose by your path is'} out. You have cut ${out > 1 ? 'a bunch of each' : 'a bunch of it'}, and it is in the bag.`); }
    if (k.almanac >= today && nights) queue.push(`📖 The almanac, for today: ${almanacSays(today)}`);
    if (first) sayNext();
  }
  return { DOES, now, morning, saw };
}
