/* tales.js — what comes of knowing the neighbours.
 *
 * Each of the four houses has a story, in parts, one after another; and besides
 * that, things that come up again and again. Both are questions: somebody asks,
 * there are two or three things to say, and what is said has something to it.
 * This is all of them, with what they do, and what it takes for their time to
 * have come. Nothing is done here. What an answer does is written beside it, for
 * script.js to do:
 *
 *   part    the story is that far now, and the next part of it can come
 *   want    what they could do with: { good: how many }
 *   give    { dog, compost, coins }       take   { coins, egg }
 *   guard   so many days with a fence that holds
 *   away    gone from tomorrow, for so many days
 *   gossip  the bazaar hears of it, and pays a little less today
 *   pick    everything that is ripe is picked, by whoever asked
 *   quiet   and nothing more about it for so many days longer than usual
 *
 * A part with a want in it is over when that has been brought (`thanks`, `done`).
 * Whoever says no is asked again another day, and nothing can be missed for good.
 *
 * `n` is what neighbours.js says there is to know, and `t` how far a house has
 * got: { part, on, at, want, away }, on which day it got there, and on which each
 * question was last answered.
 */

const NAMED = {
  wheat: 'wheat', greens: 'greens', corn: 'corn', cucumber: 'cucumbers', carrot: 'carrots', tomato: 'tomatoes',
  pumpkin: 'pumpkins', aubergine: 'aubergines', milk: 'milk', egg: 'eggs', wool: 'wool',
};
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
/** Two of milk and three eggs. */
const inWords = (want) => Object.entries(want)
  .map(([k, q]) => `${NUMBERS[q] ?? q} ${k === 'milk' ? 'of milk' : NAMED[k] ?? k}`).join(' and ');
const big = (s) => s[0].toUpperCase() + s.slice(1);

/** Out of town, on that day. */
export const isAway = (t, day) => !!t?.away && day >= t.away.from && day <= t.away.to;

/* What Nestan could do with: two things, and only what there is on this farm. */
const FOR_THE_CHILDREN = [['milk', 2], ['egg', 3], ['tomato', 3], ['carrot', 4]];
const couldDoWith = (n) => Object.fromEntries(FOR_THE_CHILDREN.filter(([k]) => n.farm.can?.includes(k)).slice(0, 2));

/* -------------------------------------------------------------------- */
/* The stories                                                           */
/* -------------------------------------------------------------------- */

/* In order. `by` is who asks, `after` how many days since the last part. */
export const TALES = {
  merab: [
    {
      by: 'merab', ask: 'wolf', after: 1,
      en: 'There were tracks along your fence this morning, and they weren’t a dog’s. It comes down from the hills when it’s hungry. What do you want to do about it?',
      answers: (n) => ({
        fence: ['🔨 See to the fence', 'I’ll do it now, while it’s light. It’ll hold a week. After that it will have found the hole that I didn’t.', { part: 1, guard: 7 }],
        ...(n.farm.home ? {
          dog: ['🐕 Get a dog', 'I hoped you’d say that. The one at the barracks has had five. This one’s yours. It eats like a sergeant.', { part: 1, give: { dog: 1 } }],
        } : {}),
        wait: ['🤷 It may go away', 'It may. It’s never been known to. Shout, if it doesn’t.', { part: 1 }],
      }),
    },
    {
      by: 'merab', ask: 'away', after: 2,
      en: 'I’m off up into the hills tomorrow, with the others. Three days. Don’t ask me what for, I’ve asked. Would you look in on them?',
      answers: () => ({
        course: ['👍 Of course', 'Good. Nestan will say they need nothing. They do.', { part: 2, away: 3 }],
        what: ['🤔 What do they need?', 'Nestan will say, nothing. Then ask her again.', { part: 2, away: 3 }],
        full: ['😬 I’ve a lot on', 'You have. So only look over the road. If the washing’s out, they’re all right.', { part: 2, away: 3 }],
      }),
    },
    {
      by: 'nestan', ask: 'children', after: 1,
      en: (n) => `Nothing, we need nothing! … ${big(inWords(couldDoWith(n)))}, if you’ve got them. He always brings it home with him, and I’ve told the children he’s only late.`,
      answers: (n) => ({
        bring: ['🧺 I’ll bring them', 'The gate’s open. It’s always open, Vato’s broken it.', { want: couldDoWith(n) }],
        not: ['😔 I can’t just now', 'Then you can’t. It was nothing. I said it was nothing.', {}],
      }),
      remind: (want) => `Only if you’ve got it by you. ${big(inWords(want))}. We can’t starve, my mother-in-law’s cooked.`,
      thanks: 'Vato’s drawn you something for it. You’re the round one. The other one’s a hen, I think. No, that’s you as well. Sit down, there’s coffee.',
      done: { part: 3 },
    },
    {
      by: 'merab', ask: 'home', after: 1, when: (n, t) => !isAway(t, n.day),
      en: 'They told me. All of it, and that you wouldn’t take anything for it. So I’ve brought you something, from the stables up there. Don’t open it indoors.',
      answers: () => ({
        thanks: ['🙏 You shouldn’t have', 'That’s what they said at the barracks gate, when they smelled the car.', { part: 4, give: { compost: 6 } }],
        what: ['💩 Is that what I think?', 'Four horses’ worth. Your carrots will write home about it.', { part: 4, give: { compost: 6 } }],
      }),
    },
  ],
  zhuzhuna: [
    {
      by: 'zhuzhuna', ask: 'carrots', after: 2,
      en: 'Carrots. Five. And not the small ones. I’ve seen the small ones.',
      answers: () => ({
        bring: ['🥕 I’ll bring you five', 'We’ll see.', { want: { carrot: 5 } }],
        sale: ['💰 They’re for sale', 'Then sell me five. I said I wanted carrots. I never said I wanted a present.', { want: { carrot: 5 } }],
        not: ['🙅 Not today', 'No. Nobody ever has.', {}],
      }),
      remind: 'I’m not going to ask twice. Five.',
      thanks: 'They’re small. Here. Five coins, and that’s four too many.',
      done: { part: 1, give: { coins: 5 } },
    },
    {
      by: 'zhuzhuna', ask: 'night', after: 2,
      en: 'Something was at your gate last night. I shouted at it. Not for your sake. I was trying to sleep.',
      answers: () => ({
        thanks: ['🙏 Thank you', 'What for? I’ve just told you what for. It wasn’t for you.', { part: 2 }],
        what: ['🐺 What was it?', 'Grey. It went off down the side street with its tail in. So would you have.', { part: 2 }],
        sleep: ['😴 I heard nothing', 'No. I was the one that was heard.', { part: 2 }],
      }),
    },
  ],
};

/* -------------------------------------------------------------------- */
/* What comes up again and again                                         */
/* -------------------------------------------------------------------- */

/* What there is to find fault with. There is always the light. */
const FAULTS = {
  rot: 'There’s something dying in your beds. I can smell it from up there, and so can everybody’s washing.',
  pig: 'Your pig. When the wind’s off the hills it sits down at table with me. What do you mean to do about it?',
  hens: 'One of your hens was in the side street again. It looked at me. What do you mean to do about it?',
  dog: 'That dog barked at twenty past two. At what, I’d like to know. There was only me.',
  light: 'It was on again last night, that light of yours. It comes in at my window and stands there.',
};
export function faultWith({ farm }) {
  return farm.rotten ? 'rot' : farm.pigs ? 'pig' : farm.hens ? 'hens' : farm.dogs ? 'dog' : 'light';
}
/** How many days she leaves it, and how many more before she tells the bazaar. */
export const LEAVES_IT = 3;
export const THEN_TELLS = 2;

export const TURNS = {
  merab: [{
    ask: 'help', when: (n, t) => n.farm.ripe >= 3 && !n.helping && t.at.help !== n.day,
    en: (n) => [
      'There’s plenty ripe over there. Shall I? I’m only standing about.',
      `I counted, from the gate. A good ${NUMBERS[n.farm.ripe] ?? n.farm.ripe}. Do you want a hand?`,
      'Nestan says I’m under her feet. Have you anything wants picking?',
    ][n.day % 3],
    answers: () => ({
      yes: ['🧺 Yes, please', 'Ten minutes. Where do you keep the crates? … I know where you keep the crates.', { pick: true }],
      no: ['🙂 I’ll manage', 'All right. It was the standing about I wanted to get out of.', {}],
    }),
  }],
  zhuzhuna: [{
    ask: 'fault', when: (n, t) => n.day - (t.at.fault ?? t.on) >= LEAVES_IT,
    en: (n) => FAULTS[faultWith(n)],
    answers: (n) => ({
      see: n.farm.coins >= 8 ? ['🪣 I’ll see to it (8💰)', 'We’ll see if you do. I’ll be looking.', { take: { coins: 8 } }]
        : ['🙏 I’ll do what I can', 'That’s what the last one said. I’d nothing against the last one. … Yes, I had.', {}],
      ...(n.farm.eggs >= 2 ? { eggs: ['🥚 Would you like some eggs?', 'They’re small.', { take: { egg: 2 }, quiet: 4 }] } : {}),
      stays: ['😐 It stays as it is', 'Does it. We’ll see what they have to say about that at the bazaar.', { gossip: true }],
    }),
  }],
};

/* -------------------------------------------------------------------- */
/* Whose turn it is                                                      */
/* -------------------------------------------------------------------- */

/** The part a house has got to, or null at the end of it. */
export const partOf = (home, t) => (t && TALES[home]?.[t.part]) ?? null;

/** What somebody has to ask today, or null. */
export function toAsk(id, home, n) {
  const t = n.tales?.[home];
  if (!t) return null;
  const p = partOf(home, t);
  if (p && p.by === id && !t.want && n.day >= t.on + p.after && t.at[p.ask] !== n.day && (!p.when || p.when(n, t))) return p;
  return TURNS[id]?.find((q) => q.when(n, t)) ?? null;
}
/** One of the questions of a house, by its name. */
export const question = (id, home, ask) => TALES[home]?.find((p) => p.by === id && p.ask === ask) ?? TURNS[id]?.find((q) => q.ask === ask) ?? null;

/** Everything that somebody is waiting for: [{ home, by, want }]. */
export const wanted = (tales) => Object.entries(tales ?? {})
  .filter(([home, t]) => t.want && partOf(home, t)?.thanks)
  .map(([home, t]) => ({ home, by: partOf(home, t).by, want: t.want }));
