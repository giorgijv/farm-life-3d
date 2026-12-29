/* presents.js — what the neighbours say to somebody who has something with them that was
 * not bought to be eaten: cakes, flowers, a jar of honey, a book, a bottle.
 *
 * These are questions like the others that come up again and again (TURNS in tales.js,
 * where it says what an answer can do), and they are asked before any of those. They come
 * with sayings.js: until there has been a word with somebody there is nothing to be asked.
 */
import { TURNS } from './tales.js';

/* Something in the farmer's bag that was not bought to be eaten. Each of them asks
   about what there could be in it for them, and about nothing else; it is given,
   or it is for somebody else, and tomorrow they may ask again. */
const gift = (what, en, give, not, deed, only = () => true, name = `gift${what}`) => ({
  ask: name, when: (n, t) => n.bag?.[what] > 0 && t.at[name] !== n.day && only(t), en,
  answers: () => ({ give: [...give, { gift: what, ...deed }], keep: [...not, {}] }),
});
const CAKES = '🎁 They’re for you'; const NO = '🙂 It’s for somebody else'; const FOR = '💐 They’re for you'; const BOOK = '📕 It’s for the children'; const HONEY = '🍯 It’s for you'; const SOCKS = '🧦 They’re for you';

const PRESENTS = {
  merab: [gift('cakes', 'You’re carrying that as if it could go off. … Is it cake? The last cake in our house lived for a minute and a half.',
    [CAKES, 'For us? Vato! VATO! … Right. I’m off round your fence, before they ask me to divide it. It’ll hold till the end of the week.'], [NO, 'Then hide it before you go past our gate. They can hear string.'], { guard: 6 }),
  gift('ball', 'Is that OURS? That’s ours. That’s the one from the summer. … How did you get it out of there?',
    ['⚽ It’s yours again', 'Vato! VATO! … No, don’t tell me what it cost. I’d have gone in there myself, only I’ve got two children. Your fence is my fence, till the end of the week.'], [NO, 'There’s somebody else who … no. Of course there is. She’s got nineteen.'], { guard: 6 }),
  gift('book', 'Is that a goat on the front? … There’s one who’s been a goat since Tuesday. He’d want to know how it ends.',
    [BOOK, 'Vato! There’s a book in which you win! … He’s gone. That’s an hour. I could do your whole fence in an hour.'], [NO, 'Then it’s about some other goat.'], { guard: 5 }),
  gift('flowers', 'Flowers. … Have I forgotten something? What’s today?',
    [FOR, 'For us! … Then I haven’t forgotten anything. I’ll say they’re from me, and look at your fence, and we’re quits.'], [NO, 'Good. I mean, good for them. I’ll go and look at the calendar all the same.'], { guard: 4 }),
  gift('honey', 'Is that Bondo’s? … It is. He lets one taste it, off a stick. I have been past there four times in one morning.',
    [HONEY, 'For us! Then tomorrow Vato has a cough. He only ever has one while there’s honey. … I’ll go and see to your fence, and leave them to it.'], [NO, 'Then carry it as if it was vinegar. There are children in this street.'], { guard: 5 })],
  nestan: [gift('cakes', 'Is that from the cake shop? … I’m not asking. I only saw the string.',
    [CAKES, 'You shouldn’t have! Now sit down. No, you sit down. And here, take these with you, my mother-in-law’s made forty, and there are only seven of us.'], [NO, 'Of course it is. Go on, before the children see it.'], { give: { bag: { churchkhela: 2 } } }),
  gift('ball', 'Where did you get that? … She gave it to you? With her own hands? Zhuzhuna?',
    ['⚽ It’s for Vato', 'He’s been drawing it. From memory. … Here, take these, and if he asks, it came back by itself.'], [NO, 'Then hold it behind your back, and walk quickly.'], { give: { bag: { churchkhela: 2 } } }),
  gift('book', 'A goat, with a hat. … Tako reads to him, and he bleats where it says so. Is it a long one?',
    [BOOK, 'Tako! Vato! Wash your hands! … Listen to that. That’s what it sounds like when they’re reading. Here, take this, before it’s over.'], [NO, 'Is it. Then don’t let it be seen.'], { give: { bag: { churchkhela: 1 } } }),
  gift('flowers', 'Oh, who’s ill? … Nobody? You’re just carrying them?',
    [FOR, 'For me! On a weekday! … I’ll put them where he sees them when he comes in, and I won’t say a word. Take one of these.'], [NO, 'Then hold them the right way up. There.'], { give: { bag: { churchkhela: 1 } } }),
  gift('honey', 'Honey! And I’ve been standing in there with a bowl of walnuts, thinking what is it that’s missing.',
    [HONEY, 'You’ve saved my evening. No, wait. Wait there. … Two of these. They’re last week’s, and that’s when they’re best.'], [NO, 'Then I’ve seen nothing, and the walnuts stay as they are.'], { give: { bag: { churchkhela: 2 } } })],
  gela: [gift('cakes', 'What’s in the box? It’s not a carburettor, it’s too light for one.',
    [CAKES, 'Cake! With both hands? Then I’d have to put the hammer down. … I’ve put it down. I’ll leave it there a few days, and see how it likes that.'], [NO, 'Pity. It’s a good box. If it’s ever empty, I’ve got bolts.'], { hush: 4 }),
  gift('socks', 'Those are Tsiala’s! I know that heel. She turns it like a bearing.',
    [SOCKS, 'Then I can’t get under the car in them. They’re too good. … Four evenings, let’s say. By then they’ll have a hole, and I can start again.'], ['🙂 They’re for somebody else', 'Lucky somebody. Has he got warm feet, at least?'], { hush: 4 }),
  gift('flowers', 'Those won’t hold. The stems are too thin. What are they for?',
    [FOR, 'For to look at? … Tsiala! What do we do with these? … She says I’m to stop, and come in, and look at them. For two evenings, she says.'], [NO, 'Ah. Keep them out of the oil, then.'], { hush: 2 }),
  gift('honey', 'That’s the right colour. That’s just how it ought to look. What did you drain it out of?',
    [HONEY, 'Out of bees! … Tsiala says it’s for the throat, and that I’d better sit down with it, and that one can’t hammer with a spoon. Three evenings, she says.'], [NO, 'Then keep the lid on. I had one open on the bench once, and I’ve still got the wasps.'], { hush: 3 })],
  shalva: [gift('socks', 'What have you got there, that is so beautiful and has no cork?',
    [SOCKS, 'By Tsiala! For me! … I shall wear them at the table, on the table, wherever they can be seen! And this is for the road, both of you, and the road as well!'], ['🙂 They’re for somebody else', 'Then to their feet! May they always know the way home!'], { give: { bag: { churchkhela: 3 } } }),
  gift('oldwine', 'What’s that you’ve got there, with the wax on it? … No. … It can’t be. There were six of those, and I was at the christening where they drank five.',
    ['🍾 It’s the sixth', 'The sixth! And you carried it here on foot, past the whole of Khoni! I won’t open it. I’ll tell them about it. For three days I’ll tell them, from one end of the bazaar to the other, and who it was that brought it!'], [NO, 'Somebody else! Then they’ll need help with it. Say that I said so.'], { praise: 3 }, (t) => !t.praise),
  gift('oldwine', 'Don’t say it. I counted six. I’ve said six at four weddings. … What’s that one, then?',
    ['🍾 There was a seventh', 'A seventh! Then I was right to be sad about it all those years! This they have to hear, and from the beginning. Give me three days.'], [NO, 'Then I never saw it, and there were six.'], { praise: 3 }, (t) => !!t.praise, 'giftseventh'),
  gift('wine', 'I know that jug! That’s Badri’s, from the corner of the cellar where it’s cool. Now where would you be taking that, on such a day?',
    ['🏺 To you', 'To me! Then it’s come home! … Wait. Nobody goes away from my gate with empty hands. There’s walnuts in these, and the sun of a whole October.'], [NO, 'Then to somebody else’s health! I can do that from here.'], { give: { bag: { churchkhela: 3 } } }),
  gift('flowers', 'Flowers! Who’s getting married? And why was I not asked to speak?',
    [FOR, 'To me! Nobody has given me a flower since the army! That one goes in my buttonhole, and the rest go in the jug, and this goes to you!'], [NO, 'Then tell them that Shalva wishes them eleven children! One of them will be good at something!'], { give: { bag: { churchkhela: 2 } } }),
  gift('honey', 'Wait. Stand there, in the sun, and hold it up. … Look at that! That’s a whole summer, with a lid on!',
    [HONEY, 'To me! Then I’ll tell you who made it: nobody. It was given, and given, and given again, and now by you! And so this goes to you.'], [NO, 'Then let them eat it slowly! One spoon, and one good word, and one spoon!'], { give: { bag: { churchkhela: 3 } } })],
  zhuzhuna: [gift('socks', 'Wool. … Hers. She drops one in the second row, she always has.',
    [SOCKS, 'I have socks. … I have old socks. … Well. They’re not wrong, those. I’ve got nothing to write down this week.'], ['🙂 They’re for somebody else', 'I should hope so. What would I do with socks.'], { quiet: 9, unsaid: true }),
  gift('cakes', 'What’s in there? … I can see that it’s a box. I’m asking what’s in it.',
    [CAKES, 'What have I done? … They’ll be stale. … They’re not stale. Well. I’ve seen nothing this week. My eyes aren’t what they were.'], [NO, 'It would be. … It’s none of my business. Who?'], { quiet: 8, unsaid: true }),
  gift('flowers', 'Out of whose garden? … I count mine, you know.',
    [FOR, 'Bought. With money. … Well, they’ll be dead by Thursday. … I’ll put them in the window. So that people see what it looks like, a decent thing.'], [NO, 'I didn’t ask. I counted.'], { quiet: 6, unsaid: true }),
  gift('honey', 'Honey. … I’ve never asked anybody for honey.',
    [HONEY, 'I’d have said no, if you had asked. … You didn’t ask. … Well, it’s in my hand now. I’m not going to be running after people with a jar.'], [NO, 'I’d have said no.'], { quiet: 7, unsaid: true })],
};
for (const [who, all] of Object.entries(PRESENTS)) TURNS[who].unshift(...all);
