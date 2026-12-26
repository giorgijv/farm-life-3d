/* neighbours.js — the people in the four houses round number 7.
 *
 * Everybody else in Khoni is somebody for as long as they are in sight. These
 * are always the same ones: where each of them is depends on the hour and the
 * day of the week, and what they say depends on what has been said to them. All
 * of that is in here, and it is only words and choices. Their houses are
 * nextdoor.js's, their legs are people.js's, what is kept of it is script.js's.
 *
 * `n` is what there is to know when somebody opens their mouth:
 *   hour, weekday (0 is Sunday), season, rain   as it is in the town
 *   day                                         how many the farm has had
 *   farm: { hens, cows, sheep, pigs, dogs, cats, ripe, rotten, coins, eggs, can, home }
 *   has                                         what the farmer has brought along
 *   tales, helping                              how far the houses have got (tales.js)
 * and `m` is what they remember: { met, last, told, heard }, the days they first
 * and last spoke, what they were told, by question, and the last few things they
 * said themselves. Nothing else is known about the farmer, and nobody here says
 * he or she of them.
 *
 * The names are made up. Nobody else in the town has them (talk.js).
 */
import { STYLE } from './folk.js';
import { atTable, callsRound, isAway, partOf, question, toAsk } from './tales.js';

const wear = (...bits) => bits.reduce((a, b) => a + STYLE[b], 0);
/** One of them, to look at: see somebody() in people.js, which throws dice for it. */
const looks = (more) => ({ height: 1, girth: 1, style: 0, pace: 1.3, warm: 1, beat: 1, ...more });

const atWork = (n) => n.weekday >= 1 && n.weekday <= 5;
const between = (n, a, b) => n.hour >= a && n.hour < b;
const wet = (n) => n.rain > 0.4;
const inTheHills = (n) => isAway(n.tales?.merab, n.day);
/* Whoever is first in the list that the hour is in. */
const at = (n, ...list) => list.find(([a, b, , when = true]) => between(n, a, b) && when)?.[2] ?? null;

/* -------------------------------------------------------------------- */
/* Who they are, and where they would be                                 */
/* -------------------------------------------------------------------- */

/* `where` gives the name of a place at their own house (nextdoor.js), or null:
   indoors, or away at work. */
export const NEIGHBOURS = {
  merab: {
    home: 'merab', sort: 'man', name: ['Merab', 'მერაბი'],
    /* In uniform to and from his work, and on that there is nobody's badge. */
    look: (n) => (atWork(n) && (n.hour < 9 || between(n, 17, 18.5))
      ? looks({ height: 1.07, girth: 1.04, beat: 2.1, skin: '#d9a47c', hair: '#33271f', top: '#5d6448', bottom: '#4c523a', extra: '#50573e', style: wear('cap') })
      : looks({ height: 1.07, girth: 1.04, beat: 2.1, skin: '#d9a47c', hair: '#33271f', top: '#e4e0d4', bottom: '#3c4636', extra: '#50573e' })),
    where: (n) => (n.helping ? `nino7.bed${n.helping.row}` : wet(n) || inTheHills(n) ? null : atWork(n)
      ? at(n, [7, 8, 'gate'], [17.4, 18.4, 'gate'], [18.4, 20.8, 'jeep'])
      : at(n, [9, 11.5, 'jeep'], [11.5, 13, 'path'], [15, 17, 'gate'], [17, 20.8, 'path'])),
  },
  nestan: {
    home: 'merab', sort: 'woman', name: ['Nestan', 'ნესტანი'],
    look: () => looks({ height: 0.98, girth: 0.98, beat: 4.2, skin: '#e3b48f', hair: '#4a2f22', top: '#b9553f', bottom: '#2f3c52', extra: '#e0d6bd', style: wear('bun') }),
    where: (n) => (wet(n) ? null : at(n, [8.5, 11, 'line'], [17.5, 20, 'lawn'])),
  },
  tako: {
    home: 'merab', sort: 'girl', name: ['Tako', 'თაკო'],
    look: () => looks({ child: true, height: 0.8, girth: 0.97, pace: 1.6, beat: 2.9, skin: '#e3b48f', hair: '#4a2f22', top: '#5b84b1', bottom: '#3a3f55', extra: '#d99a2b', style: wear('long') }),
    where: (n) => (wet(n) ? null : at(n, [10, 13, 'yellow', !atWork(n)], [15, 19.5, 'yellow'])),
  },
  vato: {
    home: 'merab', sort: 'boy', name: ['Vato', 'ვატო'],
    look: () => looks({ child: true, height: 0.67, girth: 1.02, pace: 1.6, beat: 3.3, skin: '#d9a47c', hair: '#33271f', top: '#d2603a', bottom: '#46603f', extra: '#3f6fa8' }),
    where: (n) => (wet(n) ? null : at(n, [10, 13, 'red', !atWork(n)], [14.5, 19.5, 'red'])),
  },
  tsiala: {
    home: 'merab', sort: 'bebia', name: ['Tsiala', 'ციალა'],
    look: () => looks({ height: 0.91, girth: 1.14, pace: 0.85, stoop: 0.14, beat: 5.1, skin: '#dcb08c', hair: '#cfcac2', top: '#3a3340', bottom: '#26262a', extra: '#7a2f3a', style: wear('skirt', 'scarf') }),
    where: (n) => (wet(n) ? null : at(n, [9.5, 12.6, 'bench'], [15.5, 20.4, 'bench'])),
  },
  zhuzhuna: {
    home: 'zhuzhuna', sort: 'bebia', name: ['Zhuzhuna', 'ჟუჟუნა'],
    look: () => looks({ height: 0.94, girth: 1.08, pace: 0.95, stoop: 0.08, warm: 0, beat: 2.7, skin: '#d6ab88', hair: '#77716c', top: '#23252b', bottom: '#1f1f23', extra: '#4a4d55', style: wear('skirt', 'bun') }),
    // Upstairs there is a roof over her, and nothing is missed for rain.
    where: (n) => at(n, [7, 8.6, 'gate', !wet(n)], [8.6, 12.4, 'balcony'], [13.6, 15, 'gate', !wet(n)], [15, 16.4, 'fence', !wet(n)], [16.4, 21.6, 'balcony']),
  },
  gela: {
    home: 'gela', sort: 'man', name: ['Gela', 'გელა'],
    look: () => looks({ height: 1.04, girth: 1.12, pace: 1.35, beat: 3.4, skin: '#cf9a74', hair: '#2a211c', top: '#3b5876', bottom: '#2c3a4c', extra: '#26282e', style: wear('moustache') }),
    // Sundays as well. The bench is under the roof, so rain is no reason either.
    where: (n) => at(n, [8, 10.5, 'under'], [10.5, 13, wet(n) ? 'bench' : 'hoist'], [13.8, 17, 'under'], [17, 22.4, 'bench']),
  },
  shalva: {
    home: 'shalva', sort: 'papa', name: ['Shalva', 'შალვა'],
    look: () => looks({ height: 1.0, girth: 1.22, pace: 0.95, stoop: 0.03, beat: 3.9, skin: '#d8937a', hair: '#b9b3aa', top: '#8c3b35', bottom: '#3f3a34', extra: '#4a4238', style: wear('moustache', 'cap') }),
    where: (n) => (wet(n) ? null : callsRound(n) ? 'nino7.gate' : at(n, [11, 12.6, 'gate'], [12.6, 18, 'head'], [18, 19.3, 'grill'], [19.3, 23.6, 'head'])),
  },
};
/* Whose table it is, or was. She lives by the sea now; when she is here, it is at
   Tsiala's, and on a Sunday afternoon she is on the bench, on the left. */
NEIGHBOURS.natela = {
  home: 'merab', sort: 'bebia', name: ['Natela', 'ნათელა'],
  look: () => looks({ height: 0.9, girth: 1.04, pace: 0.8, stoop: 0.1, beat: 5.6, skin: '#dcae8a', hair: '#e4e1db', top: '#54708c', bottom: '#3b3f4d', extra: '#e8e2d2', style: wear('skirt', 'bun') }),
  where: (n) => (n.feast?.at === 'over' && n.day > n.feast.day && n.weekday === 0 && !wet(n) ? at(n, [15.5, 18.6, 'beside']) : null),
};
/* Where each of them sits, the one evening that they are all there. */
const SITS = { natela: 'end', shalva: 'head', tsiala: 'back0', merab: 'back1', gela: 'back2', zhuzhuna: 'back3', nestan: 'front1', tako: 'front2', vato: 'front3' };
for (const [id, seat] of Object.entries(SITS)) { const { where } = NEIGHBOURS[id]; NEIGHBOURS[id].where = (n) => (atTable(n) ? `nino7.${seat}` : where(n)); }
// What sort of person somebody is says most about how they look (bodies.js).
for (const n of Object.values(NEIGHBOURS)) { const { look, sort } = n; n.look = (now) => ({ sort, ...look(now) }); }

/* -------------------------------------------------------------------- */
/* What they say                                                         */
/* -------------------------------------------------------------------- */

/* The first time. Each is a question in its way, and what is answered is
   remembered. The first answer is always one that costs nobody anything. */
const FIRST = {
  merab: {
    ka: 'გამარჯობა, მეზობელო!',
    en: 'Hello, neighbour! Merab, from over the road. My mother has talked of nothing but you all week. Is there anything wants doing?',
    answers: {
      thanks: ['👋 Good to meet you', 'And you. If something’s heavy, or high up, or on fire: over the road. Don’t knock. Shout.'],
      house: ['🏚️ The house is a lot', 'They all are, the first week. Start with what you can eat. The rest of it has waited this long.'],
      soldier: ['🎖️ You’re a soldier?', 'It’s a living. Most of it is standing about in the rain, and I was good at that already.'],
    },
  },
  nestan: {
    ka: 'გამარჯობა!',
    en: 'Nestan. The one with the washing. If a ball comes over your wall, that was Vato. If they tell you it was Tako, it was Vato.',
    answers: {
      back: ['⚽ I’ll throw it back', 'You’ll be throwing all summer, then.'],
      where: ['🤔 Where do the others go?', 'Zhuzhuna’s balcony. We don’t ask for those.'],
    },
  },
  tako: {
    ka: null,
    en: (n) => (n.farm.hens ? 'I’ve given your hens names. You hadn’t, so I did.' : 'Are you getting hens? Granny says there were always hens there.'),
    answers: {
      names: ['🐔 What would you call them?', 'Medea, Rustaveli, and Doctor. Doctor is the one that bites.'],
      swing: ['😄 Is that your swing?', 'The yellow one. It goes higher. He says it doesn’t, but he’s never let go to look.'],
    },
  },
  vato: {
    ka: null,
    en: 'That’s MY swing. The red one. You can stand there, though.',
    answers: {
      fine: ['🫡 I’ll stand here, then', 'Not THERE. That’s where I land.'],
      far: ['🚀 How far can you jump?', 'To the tree. Nearly to the tree. I hurt my knee, look.'],
    },
  },
  tsiala: {
    ka: 'აბა!',
    en: 'So you found your bed all right? I sit here so as not to miss anything. Your grandmother sat on your side, and we shouted across.',
    answers: {
      her: ['👵 What was she like?', 'Like that big tree of hers. Nobody ever got round her. You went the long way, and she was there as well.'],
      thanks: ['🍅 Thank you for the tomatoes', 'Oh, they’d have gone on without me. Don’t tell them that.'],
    },
  },
  zhuzhuna: {
    ka: null,
    en: 'So that’s what they’ve sent. There was a light on over there past eleven. Some of us sleep.',
    answers: {
      sorry: ['🙏 Sorry about that', 'Sorry never put a light out.'],
      hello: ['👋 I’m from number 7', 'I know where you’re from. I can see into it.'],
      late: ['😐 Eleven isn’t late', 'It is when there’s nobody to sit up for.'],
    },
  },
  gela: {
    ka: 'ბოდიში!',
    en: 'Sorry! Sorry about the noise. Gela. Ten more minutes and it’s done. … I know. I said that in March.',
    answers: {
      what: ['🔧 What are you making?', 'Making? I’m putting back! I know where all of it goes, except for one piece. There’s always one piece.'],
      sheet: ['🚗 What’s under the sheet?', 'Eleven years, that’s what’s under there. One day you’ll see. Mind the bricks.'],
      nights: ['🔨 At night as well?', 'It’s cool at night! And nobody rings. … Oh. You mean, you can hear it.'],
    },
  },
  shalva: {
    ka: 'მობრძანდი!',
    en: 'A neighbour, and nothing in their hand! Shalva. There’s always one more chair here, I count them every morning. What will you have?',
    answers: {
      lemonade: ['🍋 A lemonade', 'Pear lemonade! My own brother drinks it. And look: still my brother. To number 7, and the light in its window!'],
      glass: ['🍷 One small glass', 'Small! There is no small, there is only not yet full. To number 7, and the light in its window!', { wine: 2 }],
      later: ['👋 Another time', 'Another time! I’ll hold you to it. I hold everybody to it.'],
    },
  },
};

/* The other one that is a question. She has not met them before either. */
FIRST.natela = {
  ka: 'შვილო!',
  en: (n) => `So that’s what you look like with earth on your hands. … I’ve been round all of it. ${n.farm.pigs ? 'The pig’s fatter than your uncle' : n.farm.hens ? 'The hens don’t run away from you' : 'The beds are straighter than mine were'}, and the gate doesn’t squeak. I only came to see what’s become of my house. Well? Whose is it now?`,
  answers: {
    yours: ['🏠 Yours. I look after it', 'Nonsense. A house belongs to whoever gets up in it. … But I’ll have the bench over there, on a Sunday. I’ve told Tsiala.', { over: true }],
    ours: ['🍇 Look who’s sitting here', 'I am looking. We were eleven under here once, and I thought, that’s the most there’ll ever be. … Move up! Somebody’s standing at the gate.', { over: true }],
    mine: ['🌱 Mine. There’s a bed for you', 'Good! That’s what I came to hear. And I know that bed. I’ll sleep at Tsiala’s, we’ve only got as far as March.', { over: true }],
  },
};

/* And that evening, everybody has something to say. Even that one. */
const EVENING = {
  merab: ['Sit down, it holds. I’ve tried it with four children and a sheep. The sheep’s not staying.', 'Look at that. Nobody’s phone’s ringing, and nothing’s on fire.'],
  nestan: ['I haven’t brought anything. … Only the beans. And the pie. And the other pie.', 'Eat! If there’s any of it left I’ll have to carry it home, and it’s over the road.'],
  tako: ['I’m sitting next to you! I said so first. I said so in the spring.', 'There’s a string of lights over us, and I held the ladder.'],
  vato: ['I know what the cake is! I’m not telling. It’s walnut.', 'I had compote, and I said a toast. I said, to the sheep.'],
  tsiala: ['All these years we’ve shouted across the street, and now she’s sitting there, and I can’t think where to begin. So I’ve told her about your carrots.', 'She says the sea’s nice. She says it like somebody who’s seen it.'],
  zhuzhuna: ['That cake was going to be thrown away. … It isn’t dry. Who says it’s dry? Take the big piece.', 'I’m only here so that it’s eaten. … Is there more of that bread?'],
  gela: ['I fetched her! It started first time. The car. Your grandmother took a bit longer, she wanted to look under the bonnet.', 'I haven’t got a hammer with me. I’ve been sat here an hour, and I haven’t thought of it once. … Now I have.'],
  shalva: ['To whoever went away and left the light on! And to whoever came, and didn’t put it out! … That was the first. There are seventeen.', 'I had a word ready for this evening, for years. It was a good one. I’ve forgotten it, and it doesn’t matter.'],
  natela: ['Eat something. You’re thinner than your letters.', 'Do you hear it? That’s not noise, that’s the street.'],
};

/* What each of them has to say after that. A line may ask for something to be so,
   by `if`. The ones that depend on what was said to them are worth more than the
   others, and come first the next day (`after`: which question, which answer). */
const SAYS = {
  natela: [
    { en: 'Sit down, sit down. Tsiala’s telling me what I’ve missed. We’ve got as far as March.' },
    { en: 'I can hear your hens from here. That’s how it should sound.' , if: (n) => n.farm.hens > 0 },
    { en: 'The sea’s all right. It’s the same every day. Here there’s always somebody shouting.' },
    { en: 'Which of them is it that hammers? … No, leave him. It’s company.' },
    { en: 'I walk past the gate, and I don’t go in. I go past slowly, though.' },
  ],
  merab: [
    { en: 'They want their table back, at the barracks. I’ve told them it’s on duty.', if: (n) => n.feast?.at === 'over' },
    { en: 'Half past seven, and back at half past five. If you want me, that’s when I’m no use.', if: (n) => atWork(n) },
    { en: 'She starts, she stops, she carries four children and a sheep. What more do you want of a car?' },
    { en: 'I told them at work I’ve got a farmer over the road now. They’ve all started asking after tomatoes.' },
    { en: 'No duty today. So I’ve been given a list.', if: (n) => !atWork(n) },
    { en: 'I got hold of what I could, when it blew. It’s back on your shelves. Your hat’s in our tree.', if: (n) => n.tales?.merab?.saved >= n.day - 2 },
    { en: 'How’s the fence? If it leans, that’s the ground. If it falls over, that’s me.', after: ['wolf', 'fence'] },
    { en: 'Its mother was asking after it. The dog’s. She’s a corporal.', after: ['wolf', 'dog'] },
    { en: 'Has it gone away yet?', after: ['wolf', 'wait'] },
    { en: 'The horses send their regards.', after: ['home', 'what'] },
    { en: 'You’ve things out there that are past eating. Get those out first, they only bring flies.', if: (n) => n.farm.rotten > 0 },
    { en: 'It’s all ripe over there. I could smell it from the gate.', if: (n) => n.farm.ripe > 3 },
    { en: 'A dog wouldn’t hurt, over there. There’s a wolf that comes down from the hills, and it can count hens.', if: (n) => n.farm.hens > 0 && !n.farm.dogs },
    { en: 'Good dog, that. I’ve known sergeants who listened less.', if: (n) => n.farm.dogs > 0 },
    { en: 'Is the house getting any smaller? They do. One day you find you know where everything is.', after: ['first', 'house'] },
    { en: 'Four hours in the rain on Tuesday. I thought of you. I thought, somebody with beds to water will be glad of this.', after: ['first', 'soldier'] },
    { en: 'I’m still waiting for something heavy.', after: ['first', 'thanks'] },
  ],
  nestan: [
    { en: 'Four people in this house get dirty, and one of them does it for a living.' },
    { en: 'If it’s all dry by noon, I’ll have a coffee standing up. That’s a holiday.', if: (n) => n.hour < 12 },
    { en: 'He rang. He says it’s raining. It always rains on him, he takes it with him.', if: inTheHills },
    { en: 'He irons his own uniform. I’m not allowed near it. I’ve told him, that’s fine by me.' },
    { en: 'Homework, supper, bed. It sounds so short when you say it.', if: (n) => n.hour > 16 },
    { en: 'You had one of ours in your beds yesterday. The ball, I mean. I hope I mean the ball.', after: ['first', 'back'] },
    { en: 'Four on her balcony now. I counted them hanging out the sheets.', after: ['first', 'where'] },
  ],
  tako: [
    { en: 'Doctor looked at me today. I looked at Doctor.', if: (n) => n.farm.hens > 0 },
    { en: 'Has your cow got a name? I’ve got a list, if you want to choose.', if: (n) => n.farm.cows > 0 },
    { en: 'Your pig knows me. It comes to the fence. It only does that for people it likes.', if: (n) => n.farm.pigs > 0 },
    { en: 'One day he’s back tomorrow. That’s how you count it.', if: inTheHills },
    { en: 'I’m going to be a vet. Or drive the minibus.' },
    { en: 'Vato says he can fly for one second. I counted, and it was less.' },
    { en: 'If you get three hens I’ve got names for them ready.', if: (n) => !n.farm.hens },
  ],
  vato: [
    { en: 'I nearly touched the tree.' },
    { en: 'Papa’s in the hills. He’s got a tent. He said I could have come, but I’ve got school.', if: inTheHills },
    { en: 'Is there really a wolf? Did it see you? Did you see it?' },
    { en: 'It wasn’t me.' },
    { en: 'Papa can carry me AND Tako AND the shopping.' },
    { en: 'My knee’s better. Do you want to see where it was?', after: ['first', 'far'] },
  ],
  tsiala: [
    { en: 'She’s asleep in the good room. She’s snoring. It’s like old times.', if: (n) => n.feast?.at === 'over' },
    { en: 'She’s asked me on the telephone how you are. I said, thin. So now she’ll worry, and that keeps her young.' },
    { en: 'Everybody goes past this bench in the end. I’ve had three ministers and a circus.' },
    { en: 'Three days he’s gone, and I cook for him all the same. The hens have never been so fat.', if: inTheHills },
    { en: 'My son’s a good boy. He’s thirty-eight. I’m allowed to say it.' },
    { en: 'Don’t mind Zhuzhuna. No, do mind her. But don’t let it spoil your appetite.' },
    { en: 'Shalva once drank to every house in this street. We found him at number 3.' },
    { en: 'The grapes want looking at. She always said, look at them every day and touch them once a week.', if: (n) => n.season === 'summer' },
    { en: 'You can smell it, can’t you? Grapes. She never could stay indoors in this weather.', if: (n) => n.season === 'autumn' },
    { en: 'Put a scarf on. I don’t care how old you are.', if: (n) => n.season === 'winter' },
    { en: 'That tomato bed’s grown an inch since I said they’d manage without me. They heard.', after: ['first', 'thanks'] },
    { en: 'I told her what I said to you, that she’s like the tree. She said, which side.', after: ['first', 'her'] },
  ],
  zhuzhuna: [
    { en: 'She had two pieces. Of the cake. I counted.', if: (n) => n.feast?.at === 'over' },
    { en: 'That pig can be smelled as far as the church.', if: (n) => n.farm.pigs > 0 },
    { en: 'Hens. At five in the morning. As if I’d asked.', if: (n) => n.farm.hens > 0 },
    { en: 'You’ve let things rot out there. In my day that was a sin, and before that it was a crime.', if: (n) => n.farm.rotten > 0 },
    { en: 'Two dogs in this street already, and now yours. Of course.', if: (n) => n.farm.dogs > 0 },
    { en: 'He’s hammering again. Eleven years. My husband was built in less.' },
    { en: 'They drink over there until it gets light. I know, because I’m watching.' },
    { en: 'Five balls. I’ve five balls up there. When they come and ask properly, they can have them. They’ve never asked.' },
    { en: 'Your grandmother cut that hedge every Saturday. I’m saying nothing.' },
    { en: 'What do you want?' },
    { en: 'I made soup of them. It wanted salt. That’s not your fault, for once.', after: ['carrots', 'bring'], if: (n) => n.tales?.zhuzhuna?.part > 0 },
    { en: 'Five coins. I’ve been thinking about it since.', after: ['carrots', 'sale'], if: (n) => n.tales?.zhuzhuna?.part > 0 },
    { en: 'It hasn’t been back. I’d have heard. I hear everything.', after: ['night', 'what'] },
    { en: 'It’s going to rain. Not that anybody listens to me until they’re wet.', if: (n) => n.rain < 0.1 },
    { en: 'It was on again. The light. I didn’t look. I saw it.', after: ['first', 'sorry'] },
    { en: 'You’ve moved the bucket from the left to the right. I only mention it.', after: ['first', 'hello'] },
    { en: 'Ten to twelve, last night. I suppose that isn’t late.', after: ['first', 'late'] },
  ],
  gela: [
    { en: 'Ring me if there’s anybody to fetch! From anywhere! I go past the bus station twice a day now, in case.', if: (n) => n.feast?.at === 'over' },
    { en: 'Listen to that. No, listen! … It’s gone. It does that when somebody comes.' },
    { en: 'If I had the one spanner I lent Shalva in the spring, I’d be done by now.' },
    { en: 'It’s Sunday? Is it? Well, she doesn’t know that.', if: (n) => n.weekday === 0 },
    { en: 'I’d stop, honestly, but if I stop now I’ll forget which way round it was.', if: (n) => n.hour > 19 },
    { en: 'You can’t hurry an engine. I’ve told all of them that, everybody who’s waiting for one.' },
    { en: 'Good, rain. It’s dry in here, and nobody comes for their car.', if: (n) => n.rain > 0.4 },
    { en: 'If your car makes a noise, bring it over. If it doesn’t, bring it over, that’s worse.' },
    { en: 'I found it! The piece! It wasn’t from this one.', after: ['first', 'what'] },
    { en: 'You’ve been looking at the sheet again. Everybody does. It’s a good sheet.', after: ['first', 'sheet'] },
    { en: 'I’ve put a rag round the hammer. Can you hear the rag?', after: ['first', 'nights'] },
    { en: 'How’s she pulling? Don’t tell me. I heard you go up the hill.', after: ['car', 'yes'] },
    { en: 'She’s idling now like a cat on a stove. I go out at night, only to listen that I can’t hear her.', if: (n) => n.tales?.gela?.part >= 3 },
    { en: 'It was quiet last night, wasn’t it? I sat there and held it. It was awful.', if: (n) => n.tales?.gela?.hush === n.day - 1 },
    { en: 'You’re the one who doesn’t mind! I’ve told everybody. They’d like a word with you.', after: ['noise', 'go'] },
  ],
  shalva: [
    { en: 'We stopped at the sixteenth. One’s left over. It keeps, a toast.', if: (n) => n.feast?.at === 'over' },
    { en: 'To those who went before us! Then to those who come after. Then we’ll have to open another one.', if: (n) => n.hour > 17 },
    { en: 'I had a job once. It came between me and lunch.' },
    { en: 'Eight on the benches, one at the end, and me. I’ve never once had to say there was no room.' },
    { en: 'They say wine in the morning is a bad sign. So I wait. Look at me, waiting.', if: (n) => n.hour < 13 },
    { en: 'You see those lids? Under there it’s talking to itself. You can hear it, if you’ve had some.' },
    { en: 'Did I ever tell you how I met the president? … No. No, I’d have to start with the donkey.' },
    { en: 'That’s Gela’s, holding the gate. He hasn’t asked, and I haven’t said.' },
    { en: 'In the autumn the whole street treads the grapes here. Then nobody treads anything for a week.', if: (n) => n.season === 'autumn' },
    { en: 'Lemonade! It’s in the bucket, in the cold water, and it’s been asking for you.', after: ['first', 'lemonade'] },
    { en: 'You said one small one, and you had one small one! I told everybody. Nobody believed me.', after: ['first', 'glass'] },
    { en: 'It’s another time now. I looked at the clock.', after: ['first', 'later'] },
    { en: 'The jar’s talking! I put my ear on it this morning. It says, not yet.', after: ['grapes', 'yes'] },
    { en: 'You were sober as a well, and you laughed at the donkey. That’s a guest!', after: ['evening', 'lemonade'] },
    { en: 'How was the morning? … There wasn’t one? No, I didn’t see it either.', after: ['evening', 'glass'], if: (n) => n.day - (n.tales?.shalva?.table ?? 0) <= 2 },
    { en: 'Seventeen toasts, and the ninth was to you. It was short. You hadn’t come.', after: ['evening', 'not'] },
  ],
};

const HELLO = [[5, 'ღამე მშვიდობისა!'], [11, 'დილა მშვიდობისა!'], [18, 'გამარჯობა!'], [22, 'საღამო მშვიდობისა!'], [25, 'ღამე მშვიდობისა!']];

/** The words to answer with, for a page to put on buttons: [{ key, label }]. */
const offered = (answers) => Object.entries(answers).map(([key, [label]]) => ({ key, label }));
const said = (en, n) => (typeof en === 'function' ? en(n) : en);

/** What one of them says when she stops to talk to them: { ka, en }; where it is a
    question, { ask, answers } as well; and where it is thanks for something that
    was wanted, `brought`, whose house it was for. `m` is what they remember, or
    null. */
export function speak(id, n, m, random = Math.random) {
  // At that table nobody introduces themselves. But for one.
  if (atTable(n) && (id !== 'natela' || m?.met)) return { ka: null, en: EVENING[id].find((en) => !m?.heard?.includes(en)) ?? EVENING[id][0] };
  if (!m?.met) {
    const { ka, en, answers } = FIRST[id];
    return { ka, en: said(en, n), ask: 'first', answers: offered(answers) };
  }
  // Good morning once a day; and from her, not at all.
  const ka = m.last !== n.day && id !== 'zhuzhuna' ? HELLO.find(([to]) => n.hour < to)[1] : null;
  const { home } = NEIGHBOURS[id];
  const t = n.tales?.[home];
  const part = partOf(home, t);
  if (t?.want && part.by === id) {
    return hasAll(n.has, t.want) ? { ka: part.ka ?? null, en: part.thanks, brought: home } : { ka, en: said(part.remind, t.want) };
  }
  if (t?.seek && part?.by === id && part.ask === 'pieces') {
    return Object.values(t.seek).every(Boolean) ? { ka: part.ka ?? null, en: part.thanks, brought: home } : { ka, en: part.remind(null, t) };
  }
  const q = toAsk(id, home, n);
  if (q) return { ka, en: said(q.en, n), ask: q.ask, answers: offered(q.answers(n)) };

  const could = SAYS[id].filter((s) => (!s.after || m.told?.[s.after[0]] === s.after[1]) && (!s.if || s.if(n)));
  // They have been thinking about what they were told.
  const fresh = m.last !== n.day ? could.filter((s) => s.after && !m.heard?.includes(s.en)) : [];
  const list = fresh.length ? fresh : could.filter((s) => !m.heard?.includes(s.en));
  const from = list.length ? list : could;
  const line = from[Math.floor(random() * from.length)];
  return { ka, en: said(line.en, n) };
}
/** Whether all of what is wanted is there. */
export const hasAll = (has, want) => Object.entries(want).every(([k, q]) => (has?.[k] ?? 0) >= q);

/** What they say to that, and what it does (tales.js). */
export function reply(id, ask, key, n) {
  const answers = ask === 'first' ? FIRST[id]?.answers : question(id, NEIGHBOURS[id].home, ask)?.answers(n);
  const answer = answers && Object.hasOwn(answers, key) ? answers[key] : null;
  return answer ? { ka: null, en: answer[1], deed: answer[2] ?? {} } : null;
}
