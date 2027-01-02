/* sayings.js — what the people in the four houses round number 7 say (neighbours.js),
 * and what they say to that. It is only words and choices, and what they are depends
 * on what has been said before; what is kept of it is script.js's.
 *
 * `n` is what there is to know when somebody opens their mouth: see neighbours.js,
 * and `m` is what they remember: { met, last, told, heard }, the days they first
 * and last spoke, what they were told, by question, and the last few things they
 * said themselves. Nothing else is known about the farmer, and nobody here says
 * he or she of them.
 */
import { NEIGHBOURS, atWork, hasAll, inTheHills } from './neighbours.js';
import { atTable } from './howfar.js';
import { partOf, question, toAsk } from './tales.js';
import './presents.js'; // which are asked about before anything else
import { step } from './yarns.js'; // and those after everything else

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
    en: 'A neighbour, and nothing in their hand! Zurab. There’s always one more chair here, I count them every morning. What will you have?',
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
   others, and come first the next day (`after`: which question, which answer), and
   so are the ones that are about what has only just been (`soon`). */
const playing = (n) => n.heard?.played >= n.day - 1; // the piano upstairs, which one hears as far as the corner
const smelt = (n) => n.heard?.cooked >= n.day - 1; // and what was on the stove below it
const SAYS = {
  natela: [
    { en: 'That was my piano. I stood at the gate until the end of it. Don’t tell Tsiala, she’ll have timed me.', if: playing, soon: true },
    { en: 'So the gas works! I smelt it from the road. It sticks a little, the front one on the right. You have to turn it and mean it.', if: smelt, soon: true },
    { en: 'Sit down, sit down. Tsiala’s telling me what I’ve missed. We’ve got as far as March.' },
    { en: 'I can hear your hens from here. That’s how it should sound.' , if: (n) => n.farm.hens > 0 },
    { en: 'The sea’s all right. It’s the same every day. Here there’s always somebody shouting.' },
    { en: 'Which of them is it that hammers? … No, leave him. It’s company.' },
    { en: 'I walk past the gate, and I don’t go in. I go past slowly, though.' },
  ],
  merab: [
    { en: 'Was that you, at the piano? I’d gone out to shut the gate, and I stood there holding it.', if: playing, soon: true },
    { en: 'Something was on the stove at yours. Both children stood in the yard with their noses up, like two dogs.', if: smelt, soon: true },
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
    { en: 'I hung out a whole line to your piano. In time. It’s the first week that the socks have come out even.', if: playing, soon: true },
    { en: 'What was that you had in the pan? I had to put our supper on an hour early, because of you.', if: smelt, soon: true },
    { en: 'Four people in this house get dirty, and one of them does it for a living.' },
    { en: 'If it’s all dry by noon, I’ll have a coffee standing up. That’s a holiday.', if: (n) => n.hour < 12 },
    { en: 'He rang. He says it’s raining. It always rains on him, he takes it with him.', if: inTheHills },
    { en: 'He irons his own uniform. I’m not allowed near it. I’ve told him, that’s fine by me.' },
    { en: 'Homework, supper, bed. It sounds so short when you say it.', if: (n) => n.hour > 16 },
    { en: 'You had one of ours in your beds yesterday. The ball, I mean. I hope I mean the ball.', after: ['first', 'back'] },
    { en: 'Four on her balcony now. I counted them hanging out the sheets.', after: ['first', 'where'] },
  ],
  tako: [
    { en: 'I heard you play. I danced, but only in the kitchen, and only with the chair.', if: playing, soon: true },
    { en: 'It smelt of frying, so I did my homework outside. It took me till it was gone.', if: smelt, soon: true },
    { en: 'Doctor looked at me today. I looked at Doctor.', if: (n) => n.farm.hens > 0 },
    { en: 'Has your cow got a name? I’ve got a list, if you want to choose.', if: (n) => n.farm.cows > 0 },
    { en: 'Your pig knows me. It comes to the fence. It only does that for people it likes.', if: (n) => n.farm.pigs > 0 },
    { en: 'One day he’s back tomorrow. That’s how you count it.', if: inTheHills },
    { en: 'I’m going to be a vet. Or drive the minibus.' },
    { en: 'Vato says he can fly for one second. I counted, and it was less.' },
    { en: 'If you get three hens I’ve got names for them ready.', if: (n) => !n.farm.hens },
  ],
  vato: [
    { en: 'Can you play one with a train in it?', if: playing, soon: true },
    { en: 'You cooked! I know you did. I can smell it up to number nine, and that’s only when I’m not trying.', if: smelt, soon: true },
    { en: 'I nearly touched the tree.' },
    { en: 'Papa’s in the hills. He’s got a tent. He said I could have come, but I’ve got school.', if: inTheHills },
    { en: 'Is there really a wolf? Did it see you? Did you see it?' },
    { en: 'It wasn’t me.' },
    { en: 'Papa can carry me AND Tako AND the shopping.' },
    { en: 'My knee’s better. Do you want to see where it was?', after: ['first', 'far'] },
  ],
  tsiala: [
    { en: 'So it still goes, that piano! She used to play with the window open, and I sat out here and said it was for the air.', if: playing, soon: true },
    { en: 'There’s smoke and there’s smoke. Yours yesterday was supper. I’m glad that there’s somebody cooking in that kitchen again.', if: smelt, soon: true },
    { en: 'She’s asleep in the good room. She’s snoring. It’s like old times.', if: (n) => n.feast?.at === 'over' },
    { en: 'She’s asked me on the telephone how you are. I said, thin. So now she’ll worry, and that keeps her young.' },
    { en: 'Everybody goes past this bench in the end. I’ve had three ministers and a circus.' },
    { en: 'Three days he’s gone, and I cook for him all the same. The hens have never been so fat.', if: inTheHills },
    { en: 'My son’s a good boy. He’s thirty-eight. I’m allowed to say it.' },
    { en: 'Don’t mind Zhuzhuna. No, do mind her. But don’t let it spoil your appetite.' },
    { en: 'Zurab once drank to every house in this street. We found him at number 3.' },
    { en: 'The grapes want looking at. She always said, look at them every day and touch them once a week.', if: (n) => n.season === 'summer' },
    { en: 'You can smell it, can’t you? Grapes. She never could stay indoors in this weather.', if: (n) => n.season === 'autumn' },
    { en: 'Put a scarf on. I don’t care how old you are.', if: (n) => n.season === 'winter' },
    { en: 'That tomato bed’s grown an inch since I said they’d manage without me. They heard.', after: ['first', 'thanks'] },
    { en: 'I told her what I said to you, that she’s like the tree. She said, which side.', after: ['first', 'her'] },
  ],
  zhuzhuna: [
    { en: 'All seven of them, now. You hurry in the third. I only know because I had nothing else to do.', if: (n) => playing(n) && n.heard.tunes > 6, soon: true },
    { en: 'A piano. I shut the window. … Then I had to open it again, because of the air.', if: playing, soon: true },
    { en: 'You’ve been frying. … I’m not complaining. I’m saying that one notices it.', if: smelt, soon: true },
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
    { en: 'You were playing! I stopped hammering for it. A whole minute, nearly. Ask anybody!', if: playing, soon: true },
    { en: 'Was that your stove? I went over the whole car for it. I thought it was the clutch!', if: smelt, soon: true },
    { en: 'Ring me if there’s anybody to fetch! From anywhere! I go past the bus station twice a day now, in case.', if: (n) => n.feast?.at === 'over' },
    { en: 'Listen to that. No, listen! … It’s gone. It does that when somebody comes.' },
    { en: 'If I had the one spanner I lent Zurab in the spring, I’d be done by now.' },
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
    { en: 'A piano in this street, and I had to hear it through a wall! Next time open the window, and I’ll sing the low one.', if: playing, soon: true },
    { en: 'Your chimney has been speaking to me! It said butter! It said come over! And I, like a fool, stayed where I was!', if: smelt, soon: true },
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
    was wanted, `brought`, whose house it was for, and `done`, what comes of it. `m` is what they remember, or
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
    return hasAll(n.has, t.want) ? { ka: part.ka ?? null, en: part.thanks, brought: home, done: part.done } : { ka, en: said(part.remind, t.want) };
  }
  if (t?.seek && part?.by === id && part.ask === 'pieces') {
    return Object.values(t.seek).every(Boolean) ? { ka: part.ka ?? null, en: part.thanks, brought: home, done: part.done } : { ka, en: part.remind(null, t) };
  }
  const q = toAsk(id, home, n);
  if (q) return { ka, en: said(q.en, n), ask: q.ask, answers: offered(q.answers(n)) };

  const could = SAYS[id].filter((s) => (!s.after || m.told?.[s.after[0]] === s.after[1]) && (!s.if || s.if(n)));
  // They have been thinking about what they were told.
  const fresh = m.last !== n.day ? could.filter((s) => (s.after || s.soon) && !m.heard?.includes(s.en)) : [];
  const list = fresh.length ? fresh : could.filter((s) => !m.heard?.includes(s.en));
  const from = list.length ? list : could;
  const line = from[Math.floor(random() * from.length)];
  return { ka, en: said(line.en, n) };
}

/** What they say to that, and what it does (tales.js); and where that is not the end of it, what
    there is to be said to it in its turn (yarns.js). */
export function reply(id, ask, key, n) {
  const answers = ask === 'first' ? FIRST[id]?.answers : (step(ask) ?? question(id, NEIGHBOURS[id].home, ask))?.answers(n);
  const answer = answers && Object.hasOwn(answers, key) ? answers[key] : null;
  if (!answer) return null;
  const [, en, deed = {}, next = null] = answer;
  return { ka: null, en, deed, ...(next && { ask: next, answers: offered(step(next).answers(n)) }) };
}
