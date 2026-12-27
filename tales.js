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
 *   give    { dog, compost, coins, bag }  take   { coins, egg }
 *   guard   so many days with a fence that holds
 *   away    gone from tomorrow, for so many days
 *   gossip  the bazaar hears of it, and pays a little less today
 *   pick    everything that is ripe is picked, by whoever asked
 *   quiet   and nothing more about it for so many days longer than usual
 *   tune    the farm's car goes better, from now on
 *   seek    { thing: 0 }: three things that are not grown, each to be got from
 *           somebody; `found` is one of them, whoever's story it is for
 *   hush    no hammering tonight, or for so many nights (`n.loud`: that there is any)
 *   gift    out of the farmer's bag it goes; `unsaid`, what was said at the bazaar today
 *   praise  and for so many days they pay a little more there
 *   with    their house knows about Sunday, and what it is going to do
 *   over    and that was the evening
 *   spend   so many hours, at a table; `until` such an hour of the evening
 *   wine    and it was wine: no driving for so many hours, and after an evening
 *           of it the morning comes later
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


/* The three things for the car under the sheet, and who has them. */
export const PIECES = { belt: 'the belt', hinge: 'the hinge', plug: 'the plug' };
const missing = (t) => Object.keys(PIECES).filter((k) => !t?.seek?.[k]);
/** One, two, and three. */
const inTurn = (all) => (all.length > 1 ? `${all.slice(0, -1).join(', ')}, and ${all.at(-1)}` : all[0] ?? '');
const wantsPiece = (n, k) => !!n.tales?.gela?.seek && !n.tales.gela.seek[k];
const WHERE_IT_IS = { belt: 'the belt’s at Merab’s', hinge: 'the hinge is on Shalva’s gate', plug: 'the plug’s in Farm City, at the hardware' };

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
  gela: [
    {
      by: 'gela', ask: 'car', after: 2,
      en: 'Your grandmother’s car. I can hear it from in here when you come home, it says my name. Give me ten minutes with it! It’s no trouble. I won’t take anything for it.',
      answers: () => ({
        yes: ['🔑 Go on, then', 'Done! … You were looking the other way. She’ll pull now. There were two bolts over, I’ve put them in the glove box.', { part: 1, tune: true }],
        not: ['🙂 It goes well enough', 'Well enough! … No, no. It’s your car. I’ll just listen.', {}],
      }),
    },
    {
      by: 'gela', ask: 'pieces', after: 2,
      en: 'She’d go, you know, the one under the sheet. She only wants three things. A belt, and that’s been on Merab’s shelf since spring. A hinge, and Shalva’s holding his gate open with it. And a plug, and for that you’d have to go to Farm City. I can’t go. I’m in the middle of it.',
      answers: () => ({
        look: ['🔍 I’ll get them for you', 'You will? … No, stop. Say it again, so that I can hear it.', { seek: { belt: 0, hinge: 0, plug: 0 } }],
        not: ['😅 That’s a lot of walking', 'It is. That’s what the eleven years are.', {}],
      }),
      remind: (want, t) => `No hurry! It’s only been eleven years. ${big(inTurn(missing(t).map((k) => WHERE_IT_IS[k])))}.`,
      thanks: 'The belt. The hinge. The plug! … Would you hold my hammer? No. Would you put it down for me, somewhere where I can’t see it?',
      done: { part: 2 },
    },
    {
      by: 'gela', ask: 'starts', after: 1, when: (n) => n.weekday === 0,
      en: 'Did you hear her? This morning, at six! She went the first time. Then I let her run for an hour, so that she’d believe it. … It’s Sunday? So that’s what they were all shouting.',
      answers: () => ({
        heard: ['🎉 The whole street did!', 'They did, didn’t they! Zhuzhuna threw something. A ball! She’s got five of them up there.', { part: 3 }],
        drive: ['🚗 Will you drive her now?', 'Drive her? Where to? … I’d have to fetch somebody. I’d drive her if there were somebody to fetch.', { part: 3 }],
        rest: ['😴 And will you rest now?', 'I will. I sat down for a whole coffee. Then I noticed the door squeaks.', { part: 3 }],
      }),
    },
  ],
  shalva: [
    {
      by: 'shalva', ask: 'evening', after: 1, when: (n) => n.hour >= 17.5 && n.hour < 22 && n.rain <= 0.4,
      en: 'Sit! There’s bread, there’s cheese, there’s a fish that was alive when I bought it. And you’ve an evening, I can see it on you. What’ll you have with it?',
      answers: () => SITS_DOWN({ part: 1 }),
    },
    {
      by: 'shalva', ask: 'bottle', after: 2, when: (n) => callsRound(n),
      en: 'I was passing. … I was passing with a bottle. It’s a good one, it’s from before the good ones. Have you got two glasses?',
      answers: () => ({
        busy: ['🥕 I’m in the middle of it', 'In the middle! That’s the best place to stop. … No? Then I’ll take it home with me, and it’ll be sorry.', { part: 2 }],
        coffee: ['☕ I’ll make us a coffee', 'Coffee! With a neighbour I’d drink water. To the pot, and whoever minds it!', { part: 2, spend: 1 }],
        glass: ['🍷 One glass, then', 'To this gate! To the vines over it, and to whoever put them there, and to whoever sweeps up under them!', { part: 2, spend: 3, wine: 2 }],
      }),
    },
    {
      by: 'shalva', ask: 'grapes', after: 2, when: (n) => n.season === 'autumn' && n.hour < 18,
      en: 'They’re hanging there. Hers. Nobody’s pressed them since she left, and every autumn I’ve gone past with my hat off. Give me an afternoon, and lend me your feet.',
      answers: () => ({
        yes: ['🍇 Let’s press them', 'Eighty litres! It’ll want till spring, and somebody to talk to. I’ll look in on it. What won’t go into the jar is yours, the bazaar will fight over it.', { part: 3, spend: 4, give: { coins: 90 }, jar: true }],
        not: ['🙂 They look well up there', 'They do. So do I, and nobody’s pressed me either.', {}],
      }),
    },
  ],
};
/* The last of it, which is the same for all four: their grandmother is coming on
   Sunday, and each of them does something about that. How far it has got is
   `n.feast` (feastMoves in script.js); `with`, that this house has been told. */
const SUNDAY = {
  merab: {
    ask: 'sunday',
    en: 'Natela? On Sunday? … Right. Then it’s tables. They’ve got long ones at the barracks, and nobody sits at them on a Sunday. It’ll be under your grapes before anybody’s up.',
    answers: () => ({
      end: ['💪 I’ll carry one end', 'You carry one end, I carry the other, and Vato sits on it in the middle. That’s how we moved house.', { with: true }],
      thanks: ['🙏 That would be good', 'It’s a table. It’s got legs. It nearly comes by itself.', { with: true }],
    }),
  },
  zhuzhuna: {
    ask: 'sunday',
    en: 'So she’s coming to look. She’ll find something, she always did. Nine years we didn’t speak, over a hen. … What are you standing there for? I’ve got flour open, it’ll only go off. There’ll be a cake. I was going to throw it away.',
    answers: () => ({
      cake: ['🎂 We’d like that', 'It’s not for liking. It’s so that it’s gone.', { with: true }],
      hen: ['🐔 Over a hen?', 'It was a good hen. It was hers. It laid on my side.', { with: true }],
    }),
  },
  gela: {
    ask: 'sunday',
    en: 'On the minibus? Your grandmother? In that thing, with its door tied on? No. No, no. I’ll fetch her! I’ve got somebody to fetch! What time? What day is it?',
    answers: () => ({
      five: ['🚗 On Sunday, by five', 'Sunday. That’s the one after Saturday. Write it on the sheet for me, I look at that more than at the calendar.', { with: true }],
      there: ['😅 Will it get there?', 'There, yes! And back, if she pushes. … That was a joke. I’m taking a rope.', { with: true }],
    }),
  },
  shalva: {
    ask: 'sunday',
    en: 'Natela’s coming home, and you tell me standing up? Under those grapes, on a Sunday! I’ll lead the toasts. I’ve been practising since the day she left, and I never knew what for.',
    answers: () => ({
      many: ['🍷 How many are there?', 'Seventeen. Eighteen, with the one for the goat. The little ones drink compote, and whoever drives drinks pear, and nobody gets away before the ninth.', { with: true }],
      bring: ['🧺 What shall I bring?', 'A chair! … No, you’ve got chairs. Bring what’s ripe, and bring yourself.', { with: true }],
    }),
  },
};
/** Whether there is anything to be told yet, and whom. */
export const untold = (feast) => (feast?.at === 'coming' ? Object.keys(SUNDAY).filter((home) => !feast.told[home]) : []);
/** How far each house's own story has to be, before there is a letter. */
export const FAR_ENOUGH = { merab: 4, zhuzhuna: 2, gela: 3, shalva: 2 };
/** The evening of it, and whether they are all there. */
export const TABLE_FROM = 17;
export const TABLE_TO = 23;
export const atTable = (n) => !!n.feast && (n.feast.at === 'laid' || n.feast.at === 'over') && n.feast.day === n.day && n.hour >= TABLE_FROM && n.hour < TABLE_TO;

/* What there is to say when there is a chair, and what each of it comes to. Nobody
   minds which of them it is; and there is one that costs a morning. */
function SITS_DOWN(more = {}) {
  return {
    lemonade: ['🍋 A lemonade', 'Pear! With you we’ll drink to the ones who drive, and to the ones who get up. Move over there, make some room for them!', { ...more, until: 22.5 }],
    glass: ['🍷 A glass of the red', 'To those who are here! To those who can’t be! To the hands that picked it! And then we’ll eat something, and then we’ll begin.', { ...more, until: 22.5, wine: 8 }],
    not: ['👋 Not tonight', 'Not tonight! Then tonight we’ll drink to you, and tomorrow you can hear what was said.', {}],
  };
}
/** The mornings that he has been going to look in for long enough, one in two of
    them: he is at the gate of number 7 with it, and not at his own. */
export const callsRound = (n) => {
  const t = n.tales?.shalva;
  return !!t && t.part === 1 && n.day >= t.on + 2 && (n.day - t.on) % 2 === 0 && n.hour >= 9 && n.hour < 12 && t.at.bottle !== n.day && !(n.rain > 0.4);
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

/* Something in the farmer's bag that was not bought to be eaten. Each of them asks
   about what there could be in it for them, and about nothing else; it is given,
   or it is for somebody else, and tomorrow they may ask again. */
const gift = (what, en, give, not, deed, only = () => true, name = `gift${what}`) => ({
  ask: name, when: (n, t) => n.bag?.[what] > 0 && t.at[name] !== n.day && only(t), en,
  answers: () => ({ give: [...give, { gift: what, ...deed }], keep: [...not, {}] }),
});
const CAKES = '🎁 They’re for you'; const NO = '🙂 It’s for somebody else'; const FOR = '💐 They’re for you'; const BOOK = '📕 It’s for the children';

export const TURNS = {
  merab: [gift('cakes', 'You’re carrying that as if it could go off. … Is it cake? The last cake in our house lived for a minute and a half.',
    [CAKES, 'For us? Vato! VATO! … Right. I’m off round your fence, before they ask me to divide it. It’ll hold till the end of the week.'], [NO, 'Then hide it before you go past our gate. They can hear string.'], { guard: 6 }),
  gift('book', 'Is that a goat on the front? … There’s one who’s been a goat since Tuesday. He’d want to know how it ends.',
    [BOOK, 'Vato! There’s a book in which you win! … He’s gone. That’s an hour. I could do your whole fence in an hour.'], [NO, 'Then it’s about some other goat.'], { guard: 5 }),
  gift('flowers', 'Flowers. … Have I forgotten something? What’s today?',
    [FOR, 'For us! … Then I haven’t forgotten anything. I’ll say they’re from me, and look at your fence, and we’re quits.'], [NO, 'Good. I mean, good for them. I’ll go and look at the calendar all the same.'], { guard: 4 }), {
    ask: 'belt', when: (n) => wantsPiece(n, 'belt'),
    en: 'A belt? On my shelf, since spring? … Oh. THAT’s what that is. I’ve been holding the beans up with it.',
    answers: () => ({
      take: ['🫘 And the beans?', 'They’ll have to stand up by themselves. It’s time they learned. Here.', { found: 'belt' }],
      know: ['🔧 It’s for Gela', 'I know who it’s for. He’s got my ladder as well. Don’t mention the ladder, or he’ll bring it back.', { found: 'belt' }],
    }),
  }, {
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
  // When he is up in the hills there is still somebody who knows where the shelf is.
  nestan: [gift('cakes', 'Is that from the cake shop? … I’m not asking. I only saw the string.',
    [CAKES, 'You shouldn’t have! Now sit down. No, you sit down. And here, take these with you, my mother-in-law’s made forty, and there are only seven of us.'], [NO, 'Of course it is. Go on, before the children see it.'], { give: { bag: { churchkhela: 2 } } }),
  gift('book', 'A goat, with a hat. … Tako reads to him, and he bleats where it says so. Is it a long one?',
    [BOOK, 'Tako! Vato! Wash your hands! … Listen to that. That’s what it sounds like when they’re reading. Here, take this, before it’s over.'], [NO, 'Is it. Then don’t let it be seen.'], { give: { bag: { churchkhela: 1 } } }),
  gift('flowers', 'Oh, who’s ill? … Nobody? You’re just carrying them?',
    [FOR, 'For me! On a weekday! … I’ll put them where he sees them when he comes in, and I won’t say a word. Take one of these.'], [NO, 'Then hold them the right way up. There.'], { give: { bag: { churchkhela: 1 } } }), {
    ask: 'belt', when: (n) => wantsPiece(n, 'belt') && isAway(n.tales?.merab, n.day),
    en: 'His shelf? I dust round it. Is it this one? It’s been holding my beans up.',
    answers: () => ({
      take: ['🫘 That’s the one', 'Then take it, before he comes home and finds a use for it.', { found: 'belt' }],
      beans: ['🫘 And your beans?', 'They’ve got each other. Go on, take it.', { found: 'belt' }],
    }),
  }],
  gela: [gift('cakes', 'What’s in the box? It’s not a carburettor, it’s too light for one.',
    [CAKES, 'Cake! With both hands? Then I’d have to put the hammer down. … I’ve put it down. I’ll leave it there a few days, and see how it likes that.'], [NO, 'Pity. It’s a good box. If it’s ever empty, I’ve got bolts.'], { hush: 4 }),
  gift('flowers', 'Those won’t hold. The stems are too thin. What are they for?',
    [FOR, 'For to look at? … Tsiala! What do we do with these? … She says I’m to stop, and come in, and look at them. For two evenings, she says.'], [NO, 'Ah. Keep them out of the oil, then.'], { hush: 2 }), {
    // On a Sunday, because he does not know it is one, and two nights in seven besides (gelaIsAtIt in script.js).
    ask: 'noise', when: (n, t) => n.loud && t.at.noise !== n.day,
    en: 'You’ve come about the noise. … No? … You have. I can stop! I only have to know that it’s heard, I can’t hear it myself with the noise.',
    answers: () => ({
      stop: ['🤫 Only for tonight?', 'For tonight! There. I’ll hold it, and I won’t hit anything with it. Sleep well!', { hush: true }],
      go: ['👍 I don’t mind it', 'You’re the first! You and the sheet. Then I’ll do the other side as well.', {}],
    }),
  }],
  shalva: [gift('oldwine', 'What’s that you’ve got there, with the wax on it? … No. … It can’t be. There were six of those, and I was at the christening where they drank five.',
    ['🍾 It’s the sixth', 'The sixth! And you carried it here on foot, past the whole of Khoni! I won’t open it. I’ll tell them about it. For three days I’ll tell them, from one end of the bazaar to the other, and who it was that brought it!'], [NO, 'Somebody else! Then they’ll need help with it. Say that I said so.'], { praise: 3 }, (t) => !t.praise),
  gift('oldwine', 'Don’t say it. I counted six. I’ve said six at four weddings. … What’s that one, then?',
    ['🍾 There was a seventh', 'A seventh! Then I was right to be sad about it all those years! This they have to hear, and from the beginning. Give me three days.'], [NO, 'Then I never saw it, and there were six.'], { praise: 3 }, (t) => !!t.praise, 'giftseventh'),
  gift('wine', 'I know that jug! That’s Badri’s, from the corner of the cellar where it’s cool. Now where would you be taking that, on such a day?',
    ['🏺 To you', 'To me! Then it’s come home! … Wait. Nobody goes away from my gate with empty hands. There’s walnuts in these, and the sun of a whole October.'], [NO, 'Then to somebody else’s health! I can do that from here.'], { give: { bag: { churchkhela: 3 } } }),
  gift('flowers', 'Flowers! Who’s getting married? And why was I not asked to speak?',
    [FOR, 'To me! Nobody has given me a flower since the army! That one goes in my buttonhole, and the rest go in the jug, and this goes to you!'], [NO, 'Then tell them that Shalva wishes them eleven children! One of them will be good at something!'], { give: { bag: { churchkhela: 2 } } }), {
    ask: 'hinge', when: (n) => wantsPiece(n, 'hinge'),
    en: 'The hinge? But if I give it to you, the gate shuts! … And then somebody has to open it. And then they’re half way in. … Take it! Take it, why didn’t he say?',
    answers: () => ({
      take: ['🚪 He did, in the spring', 'In the spring I was busy. It was warm.', { found: 'hinge' }],
      open: ['😄 It can stand open without', 'It can? … It can! It never wanted holding at all. Ten years I’ve been polite to that hinge.', { found: 'hinge' }],
    }),
  }, {
    ask: 'table', when: (n, t) => t.part >= 1 && n.hour >= 18 && n.hour < 22 && n.rain <= 0.4 && n.day - (t.table ?? 0) >= 4,
    en: (n) => [
      'There’s your chair! It’s been empty four days, and it’s been taking it hard. What’ll you have?',
      'We’re only three tonight, and that’s not a table, it’s a queue. Sit! What can I give you?',
      'I’ve remembered the end of the story about the donkey! Sit, before it goes again. What’ll you have?',
    ][n.day % 3],
    answers: () => SITS_DOWN(),
  }],
  zhuzhuna: [gift('cakes', 'What’s in there? … I can see that it’s a box. I’m asking what’s in it.',
    [CAKES, 'What have I done? … They’ll be stale. … They’re not stale. Well. I’ve seen nothing this week. My eyes aren’t what they were.'], [NO, 'It would be. … It’s none of my business. Who?'], { quiet: 8, unsaid: true }),
  gift('flowers', 'Out of whose garden? … I count mine, you know.',
    [FOR, 'Bought. With money. … Well, they’ll be dead by Thursday. … I’ll put them in the window. So that people see what it looks like, a decent thing.'], [NO, 'I didn’t ask. I counted.'], { quiet: 6, unsaid: true }), {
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
  if (id === home && untold(n.feast).includes(home)) return SUNDAY[home];
  // Whoever comes with something in their hands is asked about that first.
  const given = TURNS[id]?.find((q) => q.ask.startsWith('gift') && q.when(n, t));
  if (given) return given;
  const p = partOf(home, t);
  if (p && p.by === id && !t.want && !(t.seek && p.ask === 'pieces') && n.day >= t.on + p.after && t.at[p.ask] !== n.day && (!p.when || p.when(n, t))) return p;
  return TURNS[id]?.find((q) => q.when(n, t)) ?? null;
}
/** One of the questions of a house, by its name. */
export const question = (id, home, ask) => (ask === 'sunday' ? SUNDAY[id]
  : TALES[home]?.find((p) => p.by === id && p.ask === ask) ?? TURNS[id]?.find((q) => q.ask === ask)) ?? null;

/** What is still to be got for the car under the sheet, and at whose house: a name of
    one of the four, or null for what is not in Khoni. */
export const sought = (tales) => (tales?.gela?.seek && partOf('gela', tales.gela)?.ask === 'pieces'
  ? { have: 3 - missing(tales.gela).length, at: [...missing(tales.gela).map((k) => ({ belt: 'merab', hinge: 'shalva', plug: null })[k]), ...(missing(tales.gela).length ? [] : ['gela'])] } : null);

/** Everything that somebody is waiting for: [{ home, by, want }]. */
export const wanted = (tales) => Object.entries(tales ?? {})
  .filter(([home, t]) => t.want && partOf(home, t)?.thanks)
  .map(([home, t]) => ({ home, by: partOf(home, t).by, want: t.want }));
