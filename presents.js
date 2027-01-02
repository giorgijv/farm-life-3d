/* presents.js — what the neighbours say to somebody who has something with them that was
 * not bought to be eaten: cakes, flowers, a jar of honey, a book, a bottle; or that she has cooked.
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
    [FOR, 'To me! Nobody has given me a flower since the army! That one goes in my buttonhole, and the rest go in the jug, and this goes to you!'], [NO, 'Then tell them that Zurab wishes them eleven children! One of them will be good at something!'], { give: { bag: { churchkhela: 2 } } }),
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

/* And something she has cooked herself (recipes.js). Whatever it is, they have a word to say
   about that; what comes of it is their own way of saying thank you. */
const COOKED = {
  merab: {
    mchadi: 'Is that corn bread? Still warm? … We had that in the field, cut with a thread. It was never warm.',
    imeruli: 'I smelt that through two gates and a hedge. … Who’s the khachapuri for?',
    soup: 'You’re carrying soup down a street. On foot. I’ve seen grown men fail at that.',
    stew: 'Ajapsandali! Nestan says it has to stand for a day. In our house it has never once stood for a day.',
    pkhali: 'Those are the green ones, with the thumb in them. Vato thinks they’re a sort of ball. Don’t let him see you.',
    rolls: 'Aubergine, rolled up, with walnut in it. … I can put up a tent in the dark, and I can’t do that.',
    pie: 'A pie! Is that one of the pumpkins from behind your house? I’ve been saying good morning to those.',
    pickles: 'Is that a jar of cucumbers? … Two of those and a piece of bread, and one could march to Kutaisi.',
    tkemali: 'Tkemali! We had a cook who put it on everything, on account of everything else he did.',
    jam: 'Cherry jam. … I’ll say it quietly, because one of ours can hear a lid from the garden.',
    compote: 'Compote, with the fruit at the bottom. There are two of ours, and only one spoon that’s long enough. I’ve seen treaties broken over less.',
    muraba: 'Hold that up against the light. … That’s the colour of the lamp in the window when one comes home on leave.',
    chiri: 'Dried persimmon! We had those in our pockets all one winter. One doesn’t forget who sent them.',
    give: 'For us! … Wait, I’ll get a plate. No, I’ll get four plates. And I’ll go round your fence while they’re at it.', keep: 'Then walk on quickly. They’re both at the window.', deed: { guard: 4 },
  },
  nestan: {
    mchadi: 'Did you wet your hands for it? One has to wet one’s hands, or half of it stays on them.',
    imeruli: 'Is there egg in with the cheese? … Good. My mother put in one, and said it was two.',
    soup: 'What did you put in first, the carrots or the greens? … The carrots. You’d be surprised what some people do.',
    stew: 'It’s better tomorrow. I tell them that every time, and every time there’s no tomorrow.',
    pkhali: 'You’ve wrung the greens out properly, I can see it from here. Most people haven’t got the patience.',
    rolls: 'Did you salt them first, and let them weep? That’s all there is to it, with aubergines.',
    pie: 'A pumpkin pie! Mine always cracks across the middle. I say it’s meant to.',
    pickles: 'Did you put a vine leaf at the bottom? … Next time. Then they stay hard until the spring.',
    tkemali: 'Is that pennyroyal in it, or only mint? … You can tell me. I won’t tell my mother-in-law.',
    jam: 'You took the stones out? All of them? … Then sit down. I know what your hands look like.',
    compote: 'That’s as clear as a window. Mine always goes cloudy, and they tell me it’s the weather.',
    muraba: 'Quince, and it’s gone red by itself! Nobody believes me that one doesn’t put anything in.',
    chiri: 'You got as far as drying them? With us they hang there, and every day there’s one less, and it was nobody.',
    give: 'You’ve got a farm to look after, and you cook for us! … No, I’m not crying, it’s the onions. Here, take this, for the way.', keep: 'Whoever it is, tell them I said they’re to eat it warm.', deed: { give: { bag: { churchkhela: 1 } } },
  },
  gela: {
    mchadi: 'That’s a good round thing, that. Nice and flat. What does it fit?',
    imeruli: 'Look at that, not a leak in it! All the way round! I’d like to see a gasket do that.',
    soup: 'What’s that running at? Hot? You want to let it idle a bit before you drink it.',
    stew: 'I know what’s in there. Three things, and none of them will say which it is. I’ve got an engine like that.',
    pkhali: 'What are the red bits for? Is that so that one knows which way up it goes?',
    rolls: 'Who rolled those? By hand? Look at that! One’s like the other!',
    pie: 'Now that’s a colour. I had a car in that colour, once. It smelt worse.',
    pickles: 'Look at that lid. That’s on properly. Who taught you to do up a lid like that?',
    tkemali: 'That gets the rust off, did you know? … No, no, for eating! I’m only saying what it does as well.',
    jam: 'I had something that colour run out of a gearbox once. It didn’t smell nearly as good.',
    compote: 'Everything that’s heavy at the bottom, and clear on top. That’s how it ought to settle. That’s a good filter you’ve got.',
    muraba: 'One can turn it upside down and it stays where it is! I’ve been looking for a grease like that since the spring.',
    chiri: 'What’s that, leather? … Persimmon! Tsiala had those on a string right along the garage, until I hung a fan belt on it.',
    give: 'For me? I’ll eat it over the engine. … Tsiala says I won’t. She says sitting down, with a plate and no tools, for two evenings.', keep: 'Then hold it level. It’s the bends that do it.', deed: { hush: 2 },
  },
  shalva: {
    mchadi: 'Mchadi! The poor man’s bread! I have never met a rich man who was as happy as I am at the sight of it!',
    imeruli: 'Stop! Let nobody move! … That is the kind my grandmother made, and she made it on a Tuesday, for no reason at all!',
    soup: 'Soup! In the morning there is only one thing greater than a friend, and you’re carrying it!',
    stew: 'Do you know what that is? That’s a whole table without the guests! Aubergine, tomato, and peace between them!',
    pkhali: 'Little green ones! At my wedding there were four hundred of those, and I spoke to every one!',
    rolls: 'With walnuts! Whoever put a walnut into an aubergine for the first time ought to have a street named after them!',
    pie: 'A pumpkin that has made something of itself! Then there’s hope for all of us!',
    pickles: 'Cucumbers! Do you know what you have there? That’s the one half of a table! The other half I have at home!',
    tkemali: 'Tkemali, from your own tree! Then to the tree, and to whoever planted it, and to whoever didn’t cut it down!',
    jam: 'A summer that one can eat with a spoon! Somebody ought to say something about that. I will!',
    compote: 'Is it wine? … It isn’t wine. … But it’s had the same sun on it, and for that I’ll stand up!',
    muraba: 'It went into the pot yellow, and it came out like the evening over Khoni! And they say that nobody can change!',
    chiri: 'Those hung under the eaves at my grandmother’s, and we stood under them with our mouths open, like little birds!',
    give: 'To me! From your own fire! Then hear this: may your hearth never go out, and may there always be somebody hungry at the door! … And these are for you.', keep: 'Then may they know what they’re getting! I’d go and tell them, only then I’d want some.', deed: { give: { bag: { churchkhela: 2 } } },
  },
  zhuzhuna: {
    mchadi: 'Corn bread. … That’s been turned too late. … No. No, it hasn’t.',
    imeruli: 'What do you call that? I call that a lot of cheese. … In my day one had to look for it.',
    soup: 'It smells of soup as far as my gate. I’ve had to shut the window. … Carrots?',
    stew: 'Somebody has put greens in that. At the end, as one ought to. I didn’t think there was anybody left who knew that.',
    pkhali: 'Those want pomegranate on them. … There is some on them. Hm.',
    rolls: 'Aubergine gives me heartburn. … I didn’t say that I don’t eat it.',
    pie: 'That’s one pumpkin less for you to leave lying about. Who’s it for?',
    pickles: 'You’ll have used too much salt. Everybody does, these days. … How many are there in it?',
    tkemali: 'That’s off the tree in your yard. I knew the one who planted it. … That was somebody who could make tkemali.',
    jam: 'Did you count the stones? One of them always gets in. … With you it’ll be two.',
    compote: 'With us that stood until Easter. Nobody touched it. Nobody would have dared.',
    muraba: 'Hm. It’s red. … I have nothing to say about that.',
    chiri: 'My mother had those in the sideboard, and the sideboard had a key. … Somewhere I’ve still got the key.',
    give: 'What’s it to do with me. … I’ll have to give you the plate back now. Washed. … Well, I’ve had no time to look out of the window this week.', keep: 'I’ve eaten.', deed: { quiet: 5, unsaid: true },
  },
};
for (const [who, { give, keep, deed, ...says }] of Object.entries(COOKED)) {
  const has = (n) => Object.keys(says).find((id) => n.bag?.[id] > 0);
  TURNS[who].unshift({
    ask: 'giftcooked', when: (n, t) => !!has(n) && t.at.giftcooked !== n.day, en: (n) => says[has(n)] ?? '…',
    answers: (n) => ({ give: ['🍽️ It’s for you', give, { gift: has(n), ...deed }], keep: [NO, keep, {}] }),
  });
}
for (const [who, all] of Object.entries(PRESENTS)) TURNS[who].unshift(...all);
