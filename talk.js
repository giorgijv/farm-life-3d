/* talk.js — what the people of Khoni are called, what they have to say, and
 * what they ask for.
 *
 * Only words and choices: nothing here draws, moves anybody or pays anybody.
 * people.js has the people, speech.js puts what they say on the screen, and
 * script.js answers for the coins and the goods.
 *
 * Everybody says hello in Georgian first and then goes on in the language of
 * the rest of the game. The Georgian is short on purpose, a handful of
 * greetings and thanks that anyone would say, in place of anything longer
 * that might be wrong. The names are common ones and belong to nobody in
 * particular; but nobody here has the name of anybody who lives round number 7
 * (neighbours.js).
 */

import { asked, called, directions, wayTo } from './arrival.js';

const NAMES = {
  woman: [['Nino', 'ნინო'], ['Ana', 'ანა'], ['Eka', 'ეკა'], ['Lela', 'ლელა'], ['Salome', 'სალომე'], ['Keti', 'ქეთი'], ['Maka', 'მაკა'], ['Tea', 'თეა'], ['Irma', 'ირმა'], ['Khatuna', 'ხათუნა']],
  man: [['Levan', 'ლევანი'], ['Davit', 'დავითი'], ['Irakli', 'ირაკლი'], ['Archil', 'არჩილი'], ['Luka', 'ლუკა'], ['Nika', 'ნიკა'], ['Lasha', 'ლაშა'], ['Beka', 'ბექა'], ['Temur', 'თემური'], ['Mamuka', 'მამუკა']],
  bebia: [['Liana', 'ლიანა'], ['Lamara', 'ლამარა'], ['Eteri', 'ეთერი'], ['Manana', 'მანანა'], ['Nana', 'ნანა'], ['Guliko', 'გულიკო'], ['Venera', 'ვენერა'], ['Dodo', 'დოდო']],
  papa: [['Otar', 'ოთარი'], ['Shota', 'შოთა'], ['Vakhtang', 'ვახტანგი'], ['Guram', 'გურამი'], ['Omar', 'ომარი'], ['Valiko', 'ვალიკო'], ['Tengiz', 'თენგიზი'], ['Vazha', 'ვაჟა']],
  girl: [['Elene', 'ელენე'], ['Barbare', 'ბარბარე'], ['Lizi', 'ლიზი'], ['Nini', 'ნინი'], ['Anano', 'ანანო']],
  boy: [['Saba', 'საბა'], ['Sandro', 'სანდრო'], ['Dato', 'დათო'], ['Andria', 'ანდრია'], ['Rezi', 'რეზი']],
};

const HELLO = [
  [5, 'ღამე მშვიდობისა!', 'Good night!'],
  [11, 'დილა მშვიდობისა!', 'Good morning!'],
  [18, 'გამარჯობა!', 'Hello!'],
  [22, 'საღამო მშვიდობისა!', 'Good evening!'],
  [25, 'ღამე მშვიდობისა!', 'Good night!'],
];

/* And on three days of the year, and the evenings before two of them, everybody says the same. */
const WISHES = { year: ['გილოცავთ ახალ წელს!', 'Happy New Year!'], noel: ['გილოცავთ შობას!', 'Happy Christmas!'], old: ['გილოცავთ ძველით ახალ წელს!', 'Happy Old New Year!'] };
const wish = (n, hour) => WISHES[(n === 0 && hour >= 17) || n === 1 || n === 2 ? 'year' : n === 7 ? 'noel' : (n === 13 && hour >= 17) || n === 14 ? 'old' : ''];

/* What they talk about: by what they are doing, and then whatever suits the
   hour, the weather and the time of year. */
const SAYS = {
  sell: [
    'Tomatoes this morning, gone by noon. That’s a good day.',
    'Taste first. You can’t buy with your eyes.',
    'Bring what you’ve grown round to the front and I’ll find you a corner.',
  ],
  gate: [
    'Sit down a minute. Everybody worth knowing comes past in the end.',
    'That walnut is older than I am, and it complains less.',
    'The brown cow knows her own way home. It’s the rest of us who get lost.',
    'I’ve swept this gate every morning for forty years. It has never thanked me.',
  ],
  game: [
    'Shh. One good throw and this is finished.',
    'Somebody at this table has been losing since breakfast. I won’t say who.',
  ],
  wait: [
    'The minibus? Soon. It’s always soon.',
    'Kutaisi and back before dinner, if there are no cows in the road.',
    'When it’s full, we all breathe in.',
  ],
  keep: [
    'Quiet just now. Ask me again when the bread comes out.',
    'We’re open. We’re nearly always open.',
    'I came out for the sun. The shop can look after itself.',
  ],
  priest: ['The door is open, and it’s cool inside.', 'Mind the pigeons. They think it’s theirs.'],
  child: [
    'Do you really have a cow? Has it got a name?',
    'I can run to the park and back before you count to thirty.',
    'The dogs here follow anybody. One followed the minibus once.',
  ],
  // In the park, whatever else they are about.
  park: [
    'The trunks are painted white every spring. It’s against the sun, and the ants, and because it always was.',
    'It’s ten degrees cooler in here than out on the road. I’ve never measured it. I’ve only stayed.',
    'You can tell a stranger by this: they walk round the pigeons.',
    'My mother brought me to this park, I brought mine, and now they bring their telephones.',
    'Get a glass of seeds from Sonia, by the gate. Then you may sit down.',
    'Everybody’s grandfather planted that willow. It must have been crowded.',
    'Listen. No, not to me. Up there, in the leaves.',
  ],
  anyone: [
    'You’re from number 7, aren’t you? With the beds round the back.',
    'Mind the cows. They have right of way, and they know it.',
    'Have you been round the park? It’s the best of the town.',
    'Follow your nose to the bread. You can’t miss it.',
    'If you’re going that way, say hello to them for me.',
  ],
  spring: ['The maize goes in as soon as the sky lets us.', 'Everything’s in flower. Even I feel younger.'],
  summer: ['Too hot to walk. Just right to sit.', 'Find some shade and stay in it, that’s my advice.'],
  autumn: ['When the grapes are in, the whole street smells of them.', 'Come back when the wine’s ready. Bring a jug.'],
  winter: ['Stove weather. Have you got enough wood in?', 'Cold! But the news won’t come indoors by itself.'],
  // While the lights are up: before the last of December, after it, and when it is nearly over.
  before: [
    'I’m making satsivi. Don’t talk to me until it’s done. No, do. It takes all day.',
    'Who’s going to be first over your doorstep? Choose well. We had the postman once, and it was a year of letters.',
    'Have you got your chichilaki? Eldar has them, in the covered hall. The good ones go first.',
    'They’ve put the star on the fir in the park, and it’s straight. Somebody new must have done it.',
  ],
  after: [
    'Our first over the doorstep this year was the cat. We’ll see.',
    'There’s satsivi until Thursday. There is always satsivi until Thursday.',
    'Nobody starts anything before Old New Year. It would only have to be stopped for it.',
    'Go by the park when it’s dark, and look at the fir. I go every evening. I say it’s for the dog.',
  ],
  late: [
    'New Year twice, and Christmas in the middle. You’d think that was enough. It nearly is.',
    'On the nineteenth you burn your chichilaki, and last year goes up with it. Stand well back. It was a good dry year.',
    'The lights come down on the nineteenth. Every year somebody says: leave them. And every year we nearly do.',
  ],
  rain: ['Get under a roof, you’ll be soaked!', 'My washing’s out. Of course it is.'],
  night: ['Late for a walk. Nice and quiet, though.', 'The lamps make it all look better than it is.'],
};

/* What gets carried across town, and to whom it might be going. */
const THINGS = [
  ['a jar of tkemali', '🫙'], ['a round of cheese', '🧀'], ['a loaf from the oven', '🍞'],
  ['a bag of walnuts', '🌰'], ['a book I borrowed', '📕'], ['a parcel from the post', '📦'],
];

const WANTED = {
  wheat: 'bundles of wheat', corn: 'cobs of corn', carrot: 'carrots', pumpkin: 'pumpkins',
  greens: 'bunches of greens', cucumber: 'cucumbers', tomato: 'tomatoes', aubergine: 'aubergines',
  milk: 'bottles of milk', egg: 'eggs', wool: 'balls of wool',
};
/* How many anyone wants at once: more of what is quick to grow. */
const HOW_MANY = {
  wheat: [5, 9], greens: [4, 9], corn: [4, 8], cucumber: [4, 7], carrot: [3, 7], tomato: [3, 6], pumpkin: [2, 5], aubergine: [2, 4],
  milk: [2, 4], egg: [3, 6], wool: [2, 3],
};

const TRADE = {
  bread: 'the bread oven', pharmacy: 'the pharmacy', shop: 'the shop', cafe: 'the café', khachapuri: 'the khachapuri house',
  salon: 'the salon', post: 'the post office', bank: 'the bank', books: 'the bookshop', flowers: 'the flower shop', meat: 'the butcher’s',
  wine: 'the wine shop', shoes: 'the shoe shop', sweets: 'the cake shop', clothes: 'the clothes shop', canteen: 'the canteen',
  church: 'St. George’s', theatre: 'the theatre', museum: 'the museum', townhall: 'the town hall', guesthouse: 'the guest house',
  flatsA: 'the flats', flatsB: 'the flats', flatsC: 'the flats by the bus station', station: 'the ticket office at the bus station',
  school1: 'the school', school2: 'the school by the museum', hospital: 'the hospital', police: 'the police', petrol: 'the petrol station',
};
const NEAR_TO = { church: 'the church', theatre: 'the theatre', museum: 'the museum', townhall: 'the town hall', market: 'the bazaar', guesthouse: 'the guest house', flatsA: 'the flats', flatsB: 'the flats', flatsC: 'the bus station', station: 'the bus station', school1: 'the school', school2: 'the school by the museum', hospital: 'the hospital', police: 'the police', petrol: 'the petrol station' };

/** A number that is always the same for the same person. */
const lot = (id, salt) => {
  let t = (id * 0x9e3779b1 + salt * 0x85ebca6b) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** An errand in as few words as will do. */
export const brief = (e) => (e.kind === 'fetch' ? `${e.qty} ${WANTED[e.good]}` : e.thing.replace(/^an? /, '').replace(' I borrowed', ''));

/** `says` is what they say somewhere else in place of what they say in Khoni
    (citizens.js). */
export function buildTalk({ town, random = Math.random, says = {} }) {
  const SAID = { ...SAYS, ...says };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const between = (a, b) => Math.round(a + (b - a) * random());

  /* ---- Who and where -------------------------------------------------- */

  function nameOf(p) {
    if (!p.name) {
      const list = p.do === 'priest' || p.priest ? [['Father Ioane', 'მამა იოანე']] : NAMES[p.who.sort];
      p.name = list[Math.floor(lot(p.id, 3) * list.length)];
    }
    return p.name;
  }

  /* Every door and gate somebody could be waiting at, and how anyone would
     say where it is. */
  const places = [];
  for (const d of town.walks.doors) {
    const words = TRADE[d.id] ?? TRADE[d.id.split('-')[0]];
    if (d.node.on && words) places.push({ id: d.id, x: d.node.x, z: d.node.z, yaw: d.yaw, where: words });
  }
  for (const g of town.walks.gates) {
    if (!g.gate.on) continue;
    const { x, z } = g.gate;
    const street = town.placeName(x, z);
    const near = town.centre.places.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
    const where = street?.en ? `the gate on ${called(street.id)}`
      : Math.hypot(near.x - x, near.z - z) < 45 ? `a gate near ${NEAR_TO[near.id]}` : 'a gate out on the edge of town';
    places.push({ id: `gate-${g.id}`, x, z, yaw: g.yaw, home: true, where, theirs: !!g.who });
  }
  /* What anybody would say a road goes past. */
  const sights = (town.centre?.places ?? []).filter((p) => NEAR_TO[p.id]).map((p) => ({ x: p.x, z: p.z, words: NEAR_TO[p.id] }));
  const placeOf = (id) => places.find((p) => p.id === id) ?? null;

  /* ---- Saying things --------------------------------------------------- */

  const hello = (hour) => HELLO.find(([to]) => hour < to).slice(1);

  function remark(p, now) {
    const child = p.who.child ? 'child' : null;
    const own = SAID[child ?? p.do] ?? SAID.anyone;
    const lines = [...own, ...own];
    if (!child && p.do !== 'game' && town.placeName?.(p.x, p.z)?.id === 'park') lines.push(...SAID.park, ...SAID.park);
    if (now.wish && !child && p.do !== 'priest' && p.do !== 'game') {
      const today = `Everyone at the bazaar is after ${WANTED[now.wish.key]} today. They’ll pay three quarters more.`;
      lines.push(today);
      if (p.do === 'sell') lines.push(today, today);
    }
    if (!child && p.do !== 'game' && p.do !== 'priest') {
      if (own !== SAID.anyone) lines.push(...SAID.anyone.slice(0, 3));
      lines.push(...SAID[now.season]);
      if ((now.holiday ?? null) !== null) { const up = SAID[now.holiday < 1 ? 'before' : now.holiday < 9 ? 'after' : 'late']; lines.push(...up, ...up); }
      if (now.hour > 20.5 || now.hour < 5) lines.push(...SAID.night, ...SAID.night);
      if (now.rain > 0.4) return pick(SAID.rain);
    }
    // Not the last thing anybody said.
    let line = pick(lines);
    for (let k = 0; k < 5 && line === said; k += 1) line = pick(lines);
    said = line;
    return line;
  }
  let said = null;

  /* ---- Asking for things ---------------------------------------------- */

  let sinceAsked = 0;
  const someone = (sorts) => { const sort = pick(sorts); return { sort, name: pick(NAMES[sort]) }; };

  /** Something for her to do, from this person, or null. Never the same
      place she is standing at, nor one across the whole map. */
  function errandFrom(p, now) {
    // Not from anybody with a stall or a shop to mind, who won't be at home.
    const minding = p.do === 'sell' || p.do === 'keep';
    const kind = !minding && now.goods.length && random() < 0.6 ? 'fetch' : 'carry';
    const [least, most] = [28, 120];
    const far = (q) => Math.hypot(q.x - p.x, q.z - p.z);
    const choice = places.filter((q) => !q.theirs && far(q) > least && far(q) < most && !(kind === 'fetch' && !q.home));
    if (!choice.length) return null;
    const place = pick(choice);
    if (kind === 'carry') {
      const to = someone(['woman', 'man', 'bebia', 'papa']);
      if (to.name === p.name) return null;
      const [thing, emoji] = pick(THINGS);
      return { kind, thing, emoji, who: to.name[0], ka: to.name[1], sort: to.sort, place: place.id, where: place.where, pay: now.fee(6 + far(place) * 0.12) };
    }
    /* What they want: any of it, but sooner something she has. */
    const weighed = now.goods.flatMap((g) => (g.have > 0 ? [g, g, g] : [g]));
    const good = pick(weighed);
    const qty = between(...HOW_MANY[good.key]);
    const [who, ka] = nameOf(p);
    return { kind, good: good.key, qty, who, ka, sort: p.who.sort, place: place.id, where: place.where, pay: Math.max(2, Math.round(qty * good.price * 1.6)) };
  }

  const ask = (e) => (e.kind === 'fetch'
    ? `Could you bring me ${e.qty} ${WANTED[e.good]}? I’m at ${e.where}. There’s ${e.pay} coins in it.`
    : `Would you take ${e.thing} to ${e.who}, at ${e.where}? There’s ${e.pay} coins in it.`);

  /** What somebody says when she stops to talk to them: { ka, en } and, if
      they want something, the errand. `now` is { hour, season, rain, wish,
      goods, errand, fee, way }, the last of them { from, to } if it is the way
      somewhere that they have been asked. */
  function speak(p, now) {
    nameOf(p);
    const [ka, en] = wish(now.holiday ?? null, now.hour) ?? (p.do === 'priest' ? ['მშვიდობა!', 'Peace!'] : hello(now.hour));
    const again = p.talks > 0;
    p.talks = (p.talks ?? 0) + 1;
    const open = again ? { ka: null, en: '' } : { ka, en: `${en} ` };
    // Somebody new to the town, with a bag, who has asked them the way.
    const way = now.way && wayTo(town.streets, now.way.from, now.way.to);
    if (way) return { ...open, en: open.en + asked(lot(p.id, 5), way, sights).en };
    /* One in three is after something, and never more than two in a row who
       are not. Nobody asks twice, nor when she has something on already. */
    const could = !now.errand && !p.asked && !p.who.child && p.do !== 'priest' && p.do !== 'game' && !now.busy;
    if (could && (lot(p.id, 9) < 0.34 || sinceAsked >= 2)) {
      const errand = errandFrom(p, now);
      if (errand) {
        p.asked = true;
        sinceAsked = 0;
        return { ...open, en: open.en + ask(errand), errand };
      }
    }
    if (could) sinceAsked += 1;
    if (now.errand && random() < 0.3 && !p.who.child) {
      return { ...open, en: `${open.en}${now.errand.who}? At ${now.errand.where}. Look for the mark on your map.` };
    }
    return { ...open, en: open.en + remark(p, now) };
  }

  return {
    /** How anybody would say to get from one place to another. */
    theWay: (from, to) => { const way = wayTo(town.streets, from, to); return way && { ...way, points: way.points.length, said: directions(way, sights) }; },
    nameOf, placeOf, places, speak, hello,
    thanks: () => ({ ka: 'მადლობა!', en: 'Thank you! I’ve marked it on your map.' }),
    done: (e) => ({ ka: 'დიდი მადლობა!', en: e.kind === 'fetch' ? `Thank you so much! Just what I wanted. Here, ${e.pay} coins.` : `Thank you so much! You came all this way with it? Here, ${e.pay} coins.` }),
    short: (e) => ({ ka: null, en: `No hurry. It’s ${e.qty} ${WANTED[e.good]} I’m after, whenever you have them.` }),
  };
}
