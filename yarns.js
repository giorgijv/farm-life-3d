/* yarns.js — what Merab tells about the army, and what Zurab drinks to.
 *
 * A yarn is told as one tells one: a bit of it, and then whoever is listening has to say
 * something, or it does not go on. Out of doors that is a bubble over his head and two
 * buttons; at home, where one sits, it is all of it at once on a card (LOOKS in counters.js).
 * They go round: nobody hears one twice who has not heard them all, and how many that have
 * been is in the save under `kept`, as `army` and `toast`.
 *
 * Nobody is hurt in any of Merab's, and nobody is against anybody: what he does there is
 * be out in the rain with forty others and a goat. And Zurab asks, and does not press: it
 * is a glass, or it is a lemonade, or it is not now, and he is as pleased with each.
 *
 * They are questions like those in tales.js, and are asked after all of those: what somebody
 * needs comes before what somebody has to tell. All of it is made up, and so are they.
 */
import { TURNS } from './tales.js';

/* What it is about, how he begins, and how it goes on. */
export const ARMY = [
  ['The goat', 'Did I ever tell you about the goat that ate the orders?', [
    'Four days of rain, up there, and a goat came into the tent and stayed. We gave her a blanket. On the second day we gave her a number, so that the cook would count her.',
    'Then the orders came. On paper, in a cover, by hand, through all that wet. I put them on the table and looked for my glasses. When I turned round again there was only the string.',
    'So I reported it. “Orders received, and taken in completely.” They rang back and said it was the best report they’d had all month. … She got my apple.',
  ]],
  ['The red thread', 'We’ve got a map over the sofa, with a red thread on it. That’s eleven hours of my life, that thread.', [
    'Fog that you could lean on. I went in front, with the compass. After three hours there were footprints. Good, I said, somebody’s been here, so it’s the right way.',
    'Three hours later there were twice as many. And one of them was mine. I know my left heel.',
    'It was the spoon. In my breast pocket, right beside the compass. All day long that needle had been pointing at my soup. … I carry it in my boot now.',
  ]],
  ['Two in the morning', 'The bravest thing I ever did in uniform, I did because of a hedgehog.', [
    'Two in the morning, no moon, and something’s coming up through the leaves. Slowly. Breathing. So I call out, as you have to: who goes there? And it stops. And then it comes on.',
    'I woke them all. Twenty men in their socks, with one lamp. And there he stands, this big, and looks at us as if we were the ones who’d come late.',
    'He came every night, at two. We put him in the book: “02:00, all quiet, the hedgehog has been.” When we left, the next lot had to sign for him.',
  ]],
  ['Forty boots', 'You’ve seen our boots by the door, in a row? That’s because of a Tuesday.', [
    'Three in the morning, a drill, no light, and forty boots drying round one stove. Everybody into the nearest two, and out. We stood in line, and it was perfect. Until we had to walk.',
    'I had two left ones. So had the man beside me. So somebody, somewhere in that yard, had four right ones, and he never owned up.',
    'We went round in a circle, very smartly, for ten minutes. … Since then: by size, toes to the wall. Vato says I’m strict. Vato’s never walked home in two left boots.',
  ]],
  ['The scarf', 'A general once saluted my mother.', [
    'He was coming to look us over. We’d swept for a week. We’d swept the wood. And at ten o’clock the gate opens, and it isn’t him. It’s my mother, off the milk lorry, with a basket.',
    'I’d left without my scarf. She’d told the sentry so, and he’d let her through. What was he to do? It’s not in the book, what you do about a scarf.',
    'And then he did come. He looked at the yard, and at us, and at the pie. He had two pieces, standing up. And then his hand went to his cap, to her. To us he said: carry on.',
  ]],
  ['Six hundred', 'I was cook once. For one day. They still talk about it.', [
    'The cook had toothache, so I got the apron. A hundred and twenty men. Khinkali, I thought, I’ve watched that done all my life. Five each, and I began to count.',
    'By four in the afternoon I’d pinched six hundred of them shut, and they’d all been sitting there since noon with their hands washed. So in they went. All of them. In one pot.',
    'It came out in one piece. We cut it like bread. The colonel asked what that was called, and I said it’s how we do it in Khoni. … So if anybody from the barracks asks you: yes. It is.',
  ]],
  ['The mule', 'It’s the mule who ought to be getting my pay.', [
    'Up past the last village, with the post for the top, in snow to here. A mule, a sack, and me. And half way she stops. I pulled. I pushed. I told her what rank I was.',
    'Then I sat down in the snow beside her, and ate my bread, and was offended. And the whole slope in front of us came down. Quite quietly. Just where I’d wanted to walk.',
    'She had a look at it, and then she went on, round the other way. … When somebody stands still like that, I’ve never argued since. Not at home, either.',
  ]],
  ['The other Merab', 'Nestan and I, that was the army as well. That was a mistake in the post.', [
    'There were two Merabs in our tent. One of us got parcels, and it wasn’t me. Then one day there’s a jar of walnut jam, and no surname on it. We tossed for it.',
    'So I wrote, to say thank you. That’s only decent. And that I was the wrong one. She wrote back that it was for whichever of us had the manners to answer.',
    'The other Merab? He was at the wedding. He brought jam.',
  ]],
  ['The tent', 'Have you ever seen a tent fly? With the table still in it?', [
    'I’d put it up myself. Every peg by the book. The lieutenant came and pulled at it, and it didn’t move. Good, he said, that one will be standing when we’re all old.',
    'Then came the wind. And the pegs held! It was the ground that went with them. Up it got, like a hen, over the road, and sat down in somebody’s maize.',
    'We found it by the light. The lamp was still burning on the table, and there was a farmer in it, doing his sums. He thought it was from the ministry.',
  ]],
  ['Second place', 'I once gave forty men an order, and they sang it back at me.', [
    'I’d lost my voice, from the wet, on the very day that we had visitors. So I whispered it. The first row whispered it on, so that the back should have it as well. That’s nearly a song already.',
    'By the gate it was in three parts. You know how that is with us: put three of us in a row and one of them takes the bass.',
    'They sent us to a contest, in Kutaisi. We came second. The first ones were the fire brigade. … They’d brought their own ladder, for the high notes.',
  ]],
];

/* And Zurab's: what he says to it, before one may drink. */
export const TOASTS = [
  ['To peace', null, [
    'First to peace! Always! My grandfather had two neighbours who hadn’t spoken for nine years, over a pear tree. So he asked them both to supper, on one evening, and told neither.',
    'They sat there like two gateposts. But the bread was good, and at the fourth toast one of them says: and how’s the tree? … It had blown down eight years before!',
    'So: to peace! And may it come before the tree’s down! Gaumarjos!',
  ]],
  ['To neighbours', null, [
    'To neighbours! A brother’s in the next town, but a neighbour is at the wall! When my roof let the rain in, who was it that came running with a bucket? Gela!',
    'He took it away again. He’d only wanted to show it me, it had a new handle. But he came!',
    'To whoever comes! With a bucket or without one, there’s a chair here! Gaumarjos!',
  ]],
  ['To mothers', null, [
    'To mothers! Mine could hear a cork from the far end of the maize. She never said a word. She came and put bread down beside it, and that was worse.',
    'I’m sixty-one years old, and when a gate squeaks I still sit up straight.',
    'To yours, and to hers, and to every one who’s still listening for the gate! And whoever can still ring theirs up, does it today. Gaumarjos!',
  ]],
  ['To the vine', null, [
    'Look at it! It’s cut down to the wood every single winter of its life. And what does it do about that? It gives you grapes!',
    'One of mine was struck by lightning. I took off my hat, I said a few words over it. In the spring it had forty bunches on it, and I had a cold.',
    'To the vine! And to everybody who’s been cut back, and comes again! Gaumarjos!',
  ]],
  ['To the guest', null, [
    'A guest is sent by God, that’s what we say. Me he once sent a man with brushes. He only wanted to stand under the roof for a moment, because of the rain.',
    'Four days! On the third it was he who was leading the toasts! I’ve got nineteen brushes. … Look round this yard. Would you have thought it?',
    'To the guest! And to the rain that brings him! Gaumarjos!',
  ]],
  ['To those who are not here', null, [
    'This one’s said quietly. … There’s always one chair more at my table than there are people. That’s not a mistake.',
    'It’s for whoever can’t come any more. You put a drop on the bread for them, and you say what they’d have laughed at. And then you laugh at it.',
    'To those who’ve gone on ahead. May it be light where they are, and may they keep us a place, and be in no hurry about it. … Gaumarjos.',
  ]],
  ['To the donkey', null, [
    'How I met the president! Today I’ll tell it. I was on the donkey, and he was on the road, and … no. No, first you have to know whose donkey that was.',
    'It was Varlam’s. And Varlam, now, he had a hat, and that hat … wait. That’s just what I was going to say. That hat … It’s gone. It was here a moment ago!',
    'To the donkey! He was there, he remembers it! Gaumarjos!',
  ]],
  ['To those who work', null, [
    'To those who work! I see you out there at six, from my bed. Look at that, I say to the cushion, somebody’s up! And I’m so proud of you that I have to lie down again.',
    'And when you’ve finished, there are carrots. When I’ve finished, there’s one more story in the world than there was. That’s a harvest as well! Only the bazaar won’t take it.',
    'To hands with earth on them! May whatever’s under it come up! Gaumarjos!',
  ]],
];

/* Whose they are, what it is counted under, and which one it is the turn of. */
const OF = { merab: { all: ARMY, as: 'army' }, shalva: { all: TOASTS, as: 'toast' } };
export const turnOf = (home, heard) => { const { all, as } = OF[home]; const n = heard?.[as]; return all[Number.isInteger(n) && n > 0 ? n % all.length : 0]; };
/** All of one at once, for a card: what it is called and how it goes. And who is telling it. */
export function onCard(home, heard) {
  const [name, begins, goesOn] = turnOf(home, heard);
  return [name, ...[begins, ...goesOn].filter(Boolean).map((t) => `“${t}”`)];
}

/* How it is told, step by step. A step is an answer like any other, `[button, what is said, what comes of
   it]`, and a fourth thing: what there is to be said to that, by its name (`yarn/2` is the second bit). */
const last = (home, n) => turnOf(home, n.heard)[2].length;
const bit = (home, n, i) => turnOf(home, n.heard)[2][i - 1];
const GO_ON = ['➡️ And then?', '👂 Go on!'];

const tells = (at) => ({
  answers: (n) => {
    if (at === 'more') return { go: ['👂 Go on, tell me', bit('merab', n, 1), {}, 'yarn/1'], not: ['🙂 Keep it for next time', 'It’ll keep. It’s kept for twelve years.', {}] };
    // The one that has just been told is counted by now, and so it is the turn of the next.
    if (at === 'end') return { more: ['😄 Have you got another?', turnOf('merab', n.heard)[1], {}, 'yarn/more'], good: ['👏 That was a good one', 'It gets better every year. I don’t do anything to it, it does that by itself.', {}] };
    const i = Number(at) + 1; const done = i >= last('merab', n);
    return { then: [GO_ON[i % 2], bit('merab', n, i), done ? { heard: 'army' } : {}, done ? 'yarn/end' : `yarn/${i}`], off: ['👋 I have to go, sorry', 'Go, go. I’ll stop just here. … No, I won’t remember where it was. We’ll start again.', {}] };
  },
});
const pours = (what, at) => ({
  answers: (n) => {
    const i = Number(at) + 1; const done = i >= last('shalva', n); const deed = { spend: 1, after: 6500, ...(what === 'glass' && { wine: 3 }) }; // `after`: a toast is longer to read than an answer
    return {
      then: [i > 1 ? GO_ON[i % 2] : '🥂 To what, then?', bit('shalva', n, i), done ? { ...deed, heard: 'toast' } : {}, done ? null : `${what}/${i}`],
      cheers: ['😊 To your health, Zurab!', 'To mine! Then to yours! And then to Gela’s, he’s got none left! … There. That was three, and it wasn’t even evening. Gaumarjos!', deed],
    };
  },
});
/** What there is to be said to one of the steps, `yarn/2` or `glass/0`; or null. */
export function step(ask) {
  const [what, at] = ask.split('/');
  return at === undefined ? null : what === 'yarn' ? tells(at) : ['glass', 'lemonade'].includes(what) ? pours(what, at) : null;
}

/* Merab begins by himself, once a day; and after that there is his chair indoors to go to. */
const YARN = {
  ask: 'yarn', when: (n, t) => t.at.yarn !== n.day && !n.helping,
  en: (n) => turnOf('merab', n.heard)[1],
  answers: (n) => ({ go: ['🎖️ Tell me!', bit('merab', n, 1), {}, 'yarn/1'], not: ['🙂 Another time', 'Another time. It isn’t going anywhere, that one.', {}] }),
};
/* And he has a chair at every hour of the day at which he is up. In the evening there is the table (tales.js). */
const DRINK = {
  ask: 'drink', when: (n, t) => t.at.drink !== n.day && n.hour >= 11 && n.hour < 18 && n.rain <= 0.4,
  en: (n) => [
    'Neighbour! You’re going past as if there were no chair here! Come in, sit down, a small one! What may I pour you?',
    'Stop! There. You’ve just walked past an open jug. People have been unhappy all their lives over less! What’ll you have?',
    'I’ve been sitting here with two glasses since noon, and one of them’s bored. What shall I put in it?',
    'Come in, come in! I’ve a toast here that’s ready, and nobody to say it to! What’ll you have with it?',
  ][n.day % 4],
  answers: () => ({
    glass: ['🍷 A small glass, then', 'Small! It’s only the glass that’s small! … Wait, don’t drink! First somebody has to say what to.', {}, 'glass/0'],
    lemonade: ['🍋 A lemonade, please', 'Pear! Out of the cold water, so cold that it squeaks! With you one can drink at any hour. … Wait! First somebody has to say what to.', {}, 'lemonade/0'],
    not: ['👋 Not now, thank you', 'Not now! There’s a later in that! I’ll leave it standing here, with a plate on top, because of the wasps.', {}],
  }),
};
TURNS.merab.push(YARN);
TURNS.shalva.push(DRINK);

/* What they call out to somebody who goes past, once a day, for as long as there is something to it. */
export const CALLS = {
  shalva: { ask: DRINK, ka: 'მობრძანდი, მეზობელო!', en: 'Neighbour! Come in, a small one!' },
  merab: { ask: YARN, ka: 'გამარჯობა, მეზობელო!', en: 'Have I told you the one about …?' },
};
