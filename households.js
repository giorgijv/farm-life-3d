/* households.js — who lives in all the other houses of Khoni, and in the flats: what they
 * are called, who of them opens, when nobody does, the one thing that is made there, and
 * what there is to be said about the photograph on the wall.
 *
 * All of it comes out of the number of the house, and is the same every time. The names are
 * made up, like everybody's here, and no two houses open to the same one. How the rooms
 * look is everybody.js's.
 */
import { dice } from './khonihomes.js';
import { COUNTERS, LOOKS, lasts } from './counters.js';

const WOMEN = ('Lamara Natela Tsitsino Venera Dodo Leila Meri Mzeo Endzela Ia Iamze Inga Irine Khatuna Ketino Lali Lela Liana Luiza Maia Maka Medea Natia Nanuli Nona Nora Rusudan Salome Sopio Tatia Tea Teona Tina Tinatin Tsira '
  + 'Tsisana Vardo Zeinab Zina Gulnara Guliko Gulisa Eka Elza Dali Bela Asmat Barbare Eliso Esma Fati Izolda Julieta Klara Lida Lika Lola Mariam Marine Marika Nato Nineli Ofelia Pikria Raisa Rita Roza Tebrone Vera Veriko Zaira Aniko Babutsa Domna '
  + 'Marina Naira Nazibrola Natali Nelly Lili Lolita Ludmila Ekaterine Eter Elisabed Engeli Eva Maro Margo Marta Mimoza Mtvarisa Mzisadar Mzekala Tamila Tamta Tekle Teo Tsaro Tsitsi Tsaguli Tutula Turpa Shushana Sidonia Suliko Sveta Pati Pelagia Ksenia Kesaria Keto Khatia Khvaramze Khanum Kira Anastasia Anna Aza Agrafina Babilina Darina Despine Diana Dina Dodona Donara Feride Fotine Gvantsa Gulnazi Ineza Isolda Ivlita Jana Jujuna Laura Lea Lina Lucia Magda Olia Rimma Sulamita Varvara Violeta Zhana Zoia Zizi '
  + 'Maguli Mavra Dariko Dinara Liziko Maiko Megi Mira Nazi Olga Rusiko Sofiko Tsabuni Tsutsa Zhenia Jilda Evgenia Fiala Khatola Iza Inola Polina').split(' ');
const MEN = ('Akaki Aleko Amiran Anzor Archil Avtandil Bachana Beso Bichiko Demur Emzar Givi Gocha Guram Ilia Irakli Jumber Kakha Karlo Kote Lado Lasha Levan Luka Malkhaz Mamuka Mikheil Murman Nugzar Otar Paata Ramaz Revaz Roin Rostom Sandro '
  + 'Shota Tamaz Tariel Temur Tengiz Ushangi Valiko Vaso Vazha Zaza Zakaria Zaal Vakho Valeri Vano Tedo Spiridon Simon Severian Sergo Robinzon Raul Platon Parmen Nestor Nika Misha Luarsab Kalistrate Jondo Iason Gerasime Geno Gaioz Elguja Ambrosi '
  + 'Abel Albert Alika Aleksi Alfred Amberki Anton Antimoz Apolon Aslan Bakar Bakuri Boria Bidzina Besarion Chabuki Chichiko Datuna Dimitri Domenti Dursun Edisher Eduard Elizbar Emil Erasti Erekle Ermile Evgeni Filipe Galaktion Germane Goderdzi Grigol Gurgen Ioseb Ipolite Isidore Ivane Ivliane Jaba Jimsher Joni Julieri Kapiton Karaman Khariton Khvicha Kirile Koba Konstantine Kukuri Kuji Lavrenti Leri Leonti Loti Lukaia Maksime Manuchar Mate Mindia Mirian Murad Nikoloz Noe Onise Papuna Pantelei Petre Porfile Pridon Rati Samson Serapion Silovan Soso Tite Trifon Tsotne Ucha Varlam Viktor Vissarion Vladimer Zviad '
  + 'Oleg Tengo Mamia Mukhran Kakhaber Iuri Ramin Romeo Rubeni Sasha Sergi Teimuraz Titiko Vepkhia Vitali Zebede Zosime Otia Kolia Kishvard Ardalion Besik Bezhan Epiphane Epremi Grisha Guja Gulbaat Iakob Irodion Jambul Robert Nukri').split(' ');

/* -------------------------------------------------------------------- */
/* Who lives together                                                    */
/* -------------------------------------------------------------------- */

const weekday = (n) => n.weekday >= 1 && n.weekday <= 5;
const dry = (n) => (n.rain ?? 0) < 0.3;
/* When each sort of them is at home, and up. */
const AT_HOME = {
  bebia: (n) => n.hour >= 6.5 && n.hour < 21.6, papa: (n) => n.hour >= 7 && n.hour < 22 && !(dry(n) && n.hour >= 10.5 && n.hour < 13), // he has a bench to be on
  works: (n) => n.hour >= 7 && n.hour < 23 && !(weekday(n) && n.hour >= 8.5 && n.hour < 17.6), home: (n) => n.hour >= 7 && n.hour < 22.5,
  child: (n) => n.hour >= 7.5 && n.hour < 20.6 && !(weekday(n) && n.hour >= 8.2 && n.hour < 14.2) && !(dry(n) && n.hour >= 15.5 && n.hour < 18.5),
};
/* `opens` is what they are to be told apart by, and whether they are out all day; the rest
   are who else there is, and where they like to be. `old` is how the room is furnished. */
export const FAMILIES = [
  { id: 'alone', opens: ['bebia'], with: [], old: 2, bed: true },
  { id: 'papa', opens: ['papa'], with: [], old: 2, bed: true },
  { id: 'pair', opens: ['bebia'], with: [['papa', 'papa', 'easy']], old: 2 },
  { id: 'family', opens: ['woman'], with: [['man', 'works', 'end'], ['girl', 'child', 'desk'], ['boy', 'child', 'end']], old: 0 },
  { id: 'three', opens: ['bebia'], with: [['woman', 'works', 'end'], ['papa', 'papa', 'easy'], ['boy', 'child', 'desk']], old: 1 },
  { id: 'young', opens: ['woman'], with: [['man', 'works', 'easy']], old: 0 },
  { id: 'single', opens: ['man', 'works'], with: [], old: 0, bed: true },
  { id: 'sisters', opens: ['bebia'], with: [['bebia', 'bebia', 'easy']], old: 2 },
  { id: 'grown', opens: ['papa'], with: [['girl', 'child', 'desk'], ['woman', 'works', 'end']], old: 1 },
  { id: 'busy', opens: ['woman', 'works'], with: [['girl', 'child', 'end']], old: 0 },
  { id: 'brothers', opens: ['papa'], with: [['papa', 'papa', 'easy']], old: 2 },
  { id: 'father', opens: ['man', 'works'], with: [['boy', 'child', 'desk']], old: 0 },
  { id: 'cooks', opens: ['man', 'home'], with: [['woman', 'works', 'easy']], old: 0 },
  { id: 'under', opens: ['papa'], with: [['woman', 'works', 'end'], ['man', 'works', 'easy']], old: 1 },
];

/* -------------------------------------------------------------------- */
/* What they make                                                        */
/* -------------------------------------------------------------------- */

/** What there is of a thing once a day: see `daily` in deeds.js. By its name, and so there is one of
    it a day and not one in every house that has it. */
const once = (id, { does, ...line }) => ({ id, ...line, does: { daily: [id, does] } });

/* Where a text goes by whether a woman or a man opens there, it has both: `{she|he}`.
   `line` is the one thing; `says` is said over it; `card` is what is to be read of the corner of the
   room where it is made (drawn in everybody.js under the same name). */
export const MAKES = {
  honey: {
    paint: '#8a5a1e', stripe: '#c98f2e', thanks: 'Not in the fridge! In no house is honey put in the fridge.',
    says: ['There were twelve hives when I began. Now there are eleven, and one that is on the neighbours’ side.', 'It’s chestnut this year. It’s bitter first, and then it’s sorry.'],
    line: () => once('h-honey', { emoji: '🍯', name: 'A jar of what they made this summer', price: 29, does: { bag: { honey: 1 } }, tells: 'Into the bag, and a present for whoever you like. The lid sticks: that is how one knows that it is real.' }),
    card: ['The bees’ shelf', ['A hat with a veil, a tin with a spout that smokes, and the frames that will be wanted in May.', 'One never comes in from the hives without having said what has happened in the family. They like to be told. That is so in many countries, and nobody here has ever dared to leave it off.']],
  },
  cheese: {
    paint: '#7a7a5a', stripe: '#b5b48a', thanks: 'Eat it today. Tomorrow it is only good.',
    says: ['She gave eleven litres this morning, and stood on my foot.', 'It has to be pulled while it’s hot. One gets used to it. No, one doesn’t.'],
    line: (now) => once('h-cheese', { emoji: '🧀', name: 'One sulguni, still warm', price: 21, does: { bag: { sulguni: 1 } }, tells: `Into the bag. Good for ${lasts(0.9, now)}, and it squeaks.` }),
    card: ['The cheese board', ['The milk is warmed in the copper and turned, and the curd is cut, scalded and pulled until it shines and comes off the hand in leaves.', 'What is on the board has been salted, and is drying. What is under the cloth has not been counted, {she|he} says, and looks at whoever is the tallest.']],
  },
  strings: {
    paint: '#5a2a3a', stripe: '#8f5a4a', thanks: 'One end is for you. The other one is for whoever you’re thinking of.',
    says: ['A hundred and forty nuts on a string, and I’ve pricked myself on every one.', 'It has to be stirred to the left. I don’t know why. It was always to the left.'],
    line: (now) => once('h-strings', { emoji: '🍡', name: 'Two churchkhela, off the pole', price: 25, does: { bag: { churchkhela: 2 } }, tells: `Into the bag. Each of them is good for ${lasts(0.5, now)}, and keeps until spring, if it were ever let.` }),
    card: ['The pole', ['Walnuts on a thread, dipped into grape juice that has been boiled with flour, hung up, and dipped again.', 'Soldiers are said to have carried them, because they do not go bad and one can do anything else at the same time. The pole is only long enough because the wardrobe was moved.']],
  },
  jars: {
    paint: '#7c2f28', stripe: '#b5583a', thanks: 'Bring me back the jar. The jar! Never mind the rest.',
    says: ['Forty-one jars, and the shelf’s been groaning since September.', 'It isn’t hot. My {husband|wife} says that it’s hot. {He|She} cries at weddings as well.'],
    line: () => once('h-ajika', { emoji: '🌶️', name: 'A jar of their ajika', price: 11, does: { spice: 4 }, tells: 'Red pepper, garlic, and whatever was near. What you cook at home for four days is good for a quarter longer.' }),
    card: ['The winter, in jars', ['Plums, both sorts. Tomatoes. Beans. Pears that were too many. And on the top board one that has no label, and is not opened, and is asked after every year.', 'In a house where there are enough jars nothing bad can happen, or so everybody’s grandmother has said, and none of them has ever been proved wrong.']],
  },
  wool: {
    paint: '#5d6b86', stripe: '#9fb0c4', thanks: 'They don’t match. I noticed at the heel, and by then I was fond of them.',
    says: ['Give me your hand. … No, not to read it. To wind the wool.', 'I’ve knitted for the whole street, and there’s not one of them with cold feet who doesn’t deserve it.'],
    line: () => once('h-wool', { emoji: '🧦', name: 'Stockings, out of your own wool', price: 0, costs: '3 🧶', does: { knit: 3 }, tells: 'Three of wool, and tomorrow’s are begun already. A pair of socks for the bag, and somebody’s birthday is always just coming.' }),
    card: ['The wheel', ['It was {her|his} grandmother’s, and has been mended with a spoon. It turns, and nobody in the family can sleep when it does not.', 'What is dyed red was dyed with madder, what is yellow with onions, and what is brown was a brown sheep.']],
  },
  wood: {
    paint: '#6b4a2a', stripe: '#a87a48', thanks: 'If it creaks, that’s the wood talking. It’ll get over it.',
    says: ['There’s nothing wrong with a crooked board. It’s only that it’s straight somewhere else.', 'Mind the shavings. No, I don’t sweep them. They’re for the fire, they’re only resting.'],
    line: () => once('h-wood', { emoji: '🪵', name: 'A handle for your spade, to your own hand', price: 11, does: { quick: { by: 0.08, hours: 30 } }, tells: 'Ash, and you have been measured for it with half an eye. You are quicker with it until tomorrow evening.' }),
    card: ['The bench', ['Three planes, a glue pot, and half of a chair. The other half is in the kitchen, and is being sat on.', '{She|He} has made the doors of this street, or {her|his} father has. One can tell which by where the handle is: the father was taller.']],
  },
  boots: {
    paint: '#4a3a2e', stripe: '#8a6a4a', thanks: 'Walk on them. That is all that they want.',
    says: ['A shoe says everything about somebody. Yours say that you’re busy.', 'I don’t do heels. Whoever wears heels in this street hasn’t come to stay.'],
    line: () => once('h-boots', { emoji: '👢', name: 'A patch, and new thread all round', price: 26, does: { mend: 1 }, tells: 'Done while you wait, and with nails in {her|his} mouth, so do not ask {her|him} anything. Your boots will do for two weeks more.' }),
    card: ['The last', ['It is iron, and has three feet, one for each size there is. {She|He} says that there are only three sizes.', 'The pairs along the wall are done, and have been paid for, and nobody has come for them. The smallest have been there for nineteen years.']],
  },
  song: {
    paint: '#5e3a52', stripe: '#a0657e', thanks: 'You were a little flat. It suited it.',
    says: ['There were three of us, and now one is in Kutaisi. So sit there, and hum the bottom one.', 'It’s a song for hoeing maize. It’s as long as a field.'],
    line: (now) => once('h-song', now.hour >= 17
      ? { emoji: '🎶', name: 'A song, in as many voices as are in', price: 7, does: { book: 1 }, tells: 'You get the bottom one. It goes on in your head all night, and in the morning you are up as if you had slept for two.' }
      : { emoji: '🎶', name: 'A song for hoeing to', price: 5, does: { quick: { by: 0.1, hours: 6 } }, tells: 'It pulls one along by the hands. You are quicker for six hours.' }),
    card: ['Four strings', ['A chonguri. Three of the strings go all the way up, and the short one begins half way and is for the thumb: it only ever says one thing, and without it nothing is right.', 'Songs in this part of the country are in three voices, and nobody leads. If one of them stops to breathe, the other two are still there. Somebody has said that this is all one needs to know about it.']],
  },
  bread: {
    paint: '#8a5a34', stripe: '#c99a5e', thanks: 'Break it, don’t cut it! What has it done to you?',
    says: ['The clay has to be so hot that one can’t say one’s own name over it.', 'It’s only maize, water and salt. All the rest of it is temper.'],
    line: (now) => once('h-bread', { emoji: '🌽', name: 'Mchadi, off the clay, and cheese in it', price: 14, does: { feed: 0.8 }, tells: `Two of them, and one burns one’s fingers on both. Good for ${lasts(0.8, now)}.` }),
    card: ['The clay pans', ['They are called ketsi. They are put into the fire empty, and taken out when they are pale, and the dough goes on one and another is put on top of it.', 'One of them has a crack and may not be thrown away. It is the one that everybody burnt their first bread on.']],
  },
  stitch: {
    paint: '#7a3f56', stripe: '#c98fa0', thanks: 'Turn round. … Yes. Now you’re somebody.',
    says: ['Blue tablecloths were always for the good days. We’ve had some, you know.', 'I can’t see to thread the needle any more, but my fingers don’t know that.'],
    line: () => once('h-stitch', { emoji: '🧵', name: 'Something stitched on your collar', price: 6, does: { looks: 1 }, tells: 'A small bird, and it has taken {her|him} eleven minutes. For the rest of today one gets a twentieth more for things at the bazaar.' }),
    card: ['The frame', ['A tablecloth, blue and white: fish, deer, knives and forks, and in every corner two birds. They look at each other, except for one, and {she|he} says that it has its reasons.', 'It is for {her|his} granddaughter’s wedding. There is no wedding yet, and no granddaughter either; but it does no harm to have begun.']],
  },
  seeds: {
    paint: '#4c6b3a', stripe: '#8fb36a', thanks: 'Talk to them. It needn’t be anything clever.',
    says: ['Don’t water them from above! Would you like that?', 'The ones at the back are from my mother’s, and hers were from hers. It’s the oldest tomato in the street.'],
    line: (now) => { const { key, name, emoji, seedCost } = now.seed(now.seeds[(now.day * 3 + 1) % now.seeds.length]); return once('h-seeds', { emoji, name: `${name}, for four beds, out of an envelope`, price: Math.max(2, Math.round(seedCost * 4 * 0.7)), does: { seeds: { [key]: 4 } }, tells: 'Their own seed, and a good third cheaper than out of a packet. It is sown before anything is taken out of your purse.' }); },
    card: ['The window sill', ['Yoghurt pots, and in each of them something green that is leaning towards the glass. Every evening they are all turned round, and every morning they are leaning again.', 'What is written on the sticks is not what they are. It is who they are for.']],
  },
  herbs: {
    paint: '#5a6b4a', stripe: '#a3b07a', thanks: 'Half a cup, and no more. My sister had a whole one, and missed the election.',
    says: ['This one’s for sleeping, this one’s for the stomach, and that one’s for people who ask too much.', 'Pick them in the morning, before anybody’s spoken to you.'],
    line: () => once('h-herbs', { emoji: '🌿', name: 'Tea for sleeping on', price: 5, does: { quiet: 1 }, tells: 'Lime flowers, mint, and one that {she|he} does not name. Tonight nothing wakes you, no hammer either.' }),
    card: ['What hangs from the beam', ['Mint, St. John’s wort, lime flowers, and the marigolds, which are dried, rubbed, and put into half of what is cooked here. They are called Imeretian saffron, and are no saffron at all.', 'There is something for everything. For a broken heart there are walnuts: one has to crack a whole sack of them, and then it is spring.']],
  },
  radio: {
    paint: '#3a4a5a', stripe: '#7a94a8', thanks: 'And that’s from somebody who was standing next to him.',
    says: ['Shh. … That’s Batumi. They have rain. They always have rain.', 'People throw these away! With a whole orchestra still in them!'],
    line: () => once('h-radio', { emoji: '📻', name: 'What the wholesalers say to one another', price: 4, does: { tells: 1 }, tells: 'They do it on short wave, at five in the morning, and {she|he} has written it down: what the bazaar will be after tomorrow.' }),
    card: ['Seven radios', ['Three of them work. Two play only at night, one plays only a station that nobody has ever been able to find out the name of, and out of the last {she|he} takes parts for the others.', 'There is a map over it with a pin in it for every place that {she|he} has heard. There is one in the middle of the sea.']],
  },
  hens: {
    paint: '#8a6a3a', stripe: '#d9b46a', thanks: 'And tell them who it’s from. They notice.',
    says: ['That’s Tamar. She thinks she’s the one who lives here.', 'They lay better when there’s somebody to complain to.'],
    line: () => once('h-hens', { emoji: '🪣', name: 'A bucket of their mash, for your own', price: 9, does: { fodder: 1 }, tells: 'Bran, nettles, eggshell, and a handful of something. Whoever is hungry at your place is fed, and nothing goes out of the store.' }),
    card: ['The box by the stove', ['There is a lamp over it, and straw in it, and nine that were eggs until Thursday.', 'One of them is black, and has decided that it belongs to the cat. The cat has been told.']],
  },
  silk: {
    paint: '#5a3f6b', stripe: '#a68ab8', thanks: 'It was a leaf once. Think of that when you blow your nose.',
    says: ['Shh, they’re eating. … Do you hear it? Like rain on a roof.', 'The whole town was full of it once. There was a room for them in every house, and none for us.'],
    line: () => once('h-silk', { emoji: '🧣', name: 'A silk handkerchief, for the breast pocket', price: 18, does: { looks: 3 }, tells: 'Undyed, and the colour of a candle. For three days one gets a twentieth more for things at the bazaar.' }),
    card: ['The trays', ['Mulberry leaves, and on them silkworms. They eat for a month, day and night, and then each of them goes up into the twigs and winds itself up in a single thread, which can be a kilometre long.', 'Khoni lived by that once. {She|He} only keeps them now so that somebody still knows how.']],
  },
  baskets: {
    paint: '#6b5a34', stripe: '#b89a5a', thanks: 'Put it down gently, and it’ll see you buried.',
    says: ['It’s willow. One has to ask it nicely, and in the winter.', 'I’ve one that my grandfather made. There’s nothing left of it but the shape.'],
    line: () => once('h-baskets', { emoji: '🧺', name: 'A basket with fern in it', price: 12, does: { keep: 1 }, tells: '{She|He} goes over to yours with it, and covers up what is ripe. All of it keeps as long as if it had been ripe only since today.' }),
    card: ['Willow', ['It stands in water until it will bend round a finger. The big ones are for grapes, and are carried on the back; and the one with a lid is for a hen that is going visiting.', '{She|He} begins every one of them with a cross out of four rods. If one asks why, {she|he} says that otherwise it would have no middle.']],
  },
  beasts: {
    paint: '#4a5a4a', stripe: '#8a9a7a', thanks: 'If she looks at you, it’s working. If she looks away, it’s worked.',
    says: ['I’ve had both arms in half the cows of this town.', 'Animals are easy. They’ve never once told me what they’ve read about it.'],
    line: () => once('h-beasts', { emoji: '🧴', name: 'Something to rub on, and something to lick', price: 6, does: { hold: 1 }, tells: 'For whoever at your place is hungry and is still waiting: they hold out for as long as if they had only just got so.' }),
    card: ['The black bag', ['It opens by itself, and there is everything in it that one would rather not have seen. {She|He} was the vet here for thirty-eight years.', '{She|He} is not one any more. They still come, at night mostly, and stand at the gate with a goat.']],
  },
  dogs: {
    paint: '#5e4a3a', stripe: '#a88a6a', thanks: 'One each! And look at them when you give it to them.',
    says: ['That one bit the postman. Since then they’ve been inseparable.', 'I only went out for bread, and came back with him. And her. And those two.'],
    line: () => once('h-dogs', { emoji: '🦴', name: 'Bones, for a good watch', price: 7, does: { bones: 8 }, tells: '{She|He} boils them down for {her|his} own, and there is always one too many. Your dogs are on duty for eight hours longer.' }),
    card: ['The basket', ['It is meant for one. There are four in it, and somewhere in the middle is a cat, who was there first.', 'All of them were found: at the bus station, under a bridge, in a sack. {She|He} has given them the names of singers.']],
  },
  worms: {
    paint: '#4a3a2a', stripe: '#7a6a3a', thanks: 'Don’t wear anything good. It’s alive.',
    says: ['Do you know what that is? That was last year’s cabbage!', 'My {husband|wife} says, either that box or {him|her}. They’re getting on quite well by now.'],
    line: () => once('h-worms', { emoji: '🪱', name: 'Four beds’ worth of black earth', price: 8, does: { compost: 4 }, tells: 'Out of the box in the corner, with the workers still in it. The next four beds that you sow grow quicker for it.' }),
    card: ['A box with a lid', ['Peelings go in at the top, and what comes out underneath smells of a wood after rain. There are some two thousand of them in there. {She|He} says good evening to them.', '{She|He} has won a cup for the biggest pumpkin of the district four times, and nobody has ever been told why.']],
  },
  books: {
    paint: '#3f4a6b', stripe: '#8a94b8', thanks: 'I shall ask you about it. Not today.',
    says: ['Forty years I’ve taught here. You’ve a comma missing, by the way.', 'I had half of this street in my class. The other half I had twice.'],
    line: () => once('h-books', { emoji: '📖', name: 'A novel, lent', price: 5, does: { book: 1 }, tells: 'For this evening: who reads until the candle is down sleeps twice as well for it. There are two flowers in it, and they stay where they are.' }),
    card: ['The shelf', ['By the size of them, by the alphabet, and then by who may stand beside whom: {she|he} had to separate two poets.', 'In between are exercise books. {She|He} has kept one from every year. In one of them somebody has written “I will not throw chestnuts” ninety times, and further down, “at Shalva”.']],
  },
};
const SORTS = Object.keys(MAKES);
/** What there is no room for on the third floor. */
const NOT_IN_A_FLAT = new Set(['honey', 'cheese', 'hens', 'baskets', 'wood', 'strings', 'silk']);
/** And what one has to have done all one’s life. */
const OF_THE_OLD = new Set(['books', 'beasts', 'stitch', 'silk']);
/** And what is not said by somebody who lives alone. */
const OF_TWO = new Set(['jars', 'worms']);

/** And something small off the stove, which is another thing in every third house, and there is one of it a day. */
const BITES = [
  (now) => ({ emoji: '🍵', name: 'Tea, and jam to it in a saucer', price: 5, does: { quick: { by: 0.08, hours: 4 } }, tells: 'White cherries, whole, each with a nut in it where the stone was. You are quicker for four hours, and it is not certain which of the two does it.', now }),
  (now) => ({ emoji: '🫘', name: 'A bowl of lobio', price: 9, does: { feed: 0.6 }, tells: `Beans out of a clay pot, with an onion. Good for ${lasts(0.6, now)}, and one has to say that it is better than {her|his} sister’s.`, now }),
  (now) => ({ emoji: '🥮', name: 'Something with walnuts, still warm', price: 6, does: { feed: 0.4 }, tells: `Good for ${lasts(0.4, now)}. Nobody has ever had only one, but that is all that there is.`, now }),
];

/* -------------------------------------------------------------------- */
/* How one is let in, and what one is told                               */
/* -------------------------------------------------------------------- */

/* By what they are like, and by when it is: in the morning, by day, in the evening, and when it rains. */
const TEMPERS = [
  ['“Good morning! In, in, before the heat gets out!”', '“From number seven! At last! I’ve been telling everybody that I know you.”', '“Come in! It’s evening, one doesn’t stand about in it.”', '“Look at you, you’re dripping! Come in and drip here.”'],
  ['“Morning. You’re early. That’s in your favour.”', '“Yes? … Oh, it’s you. Wipe your feet, then.”', '“It’s late. But since you’re here.”', '“In. Quick. The carpet’s only just dry from the last one.”'],
  ['“Oh! … Good morning. I’d have tidied up.”', '“Oh, it’s … yes. Please. It isn’t much.”', '“I thought I’d heard something. Do come in.”', '“You must be soaked. I’ve a towel somewhere. I think.”'],
  ['“Have you heard? No, you can’t have, I’ve only just heard it myself. Sit down.”', '“You’ve come just at the right moment, I was talking to myself, and I’d run out.”', '“Sit, sit. What do they say in the street? I’ve only been out four times today.”', '“This rain! Do you know what it reminds me of? Sit down, it takes a while.”'],
  ['“What? … Good what? … Come in, I can’t hear you out there.”', '“If it’s about the gas, I’ve paid. … Oh. You’re not the gas.”', '“Speak up! The one on the television’s talking as well.”', '“It’s raining! … What? … I said it’s raining!”'],
  ['“Good morning. We rise early in this house.”', '“Do come through. That’s the good chair, and that’s for you.”', '“You’ll have eaten. No? Then we can’t talk yet.”', '“In this house nobody has ever been left out in the rain.”'],
];
const FACES = { bebia: '👵', papa: '👴', woman: '👩', man: '👨' };

/* What is told of the photograph. `{who}` is whoever opens. */
const TOLD = [
  ['That is {who}, third from the left. The one beside, with the ears, is now a judge.', 'It was taken on the last day of school. Afterwards they all jumped into the river, and the photographer as well.'],
  ['A wedding, in the rain. The tablecloth is being held over the bride by four men who had not been invited.', 'Two of them are uncles now.'],
  ['The house, when it had no roof yet. The whole street is standing on the wall and looking proud, and none of them is holding a tool.', '{who} says that it took nine Sundays, and a pig.'],
  ['Somebody on a horse. It is not known who. He was in the frame when it was bought, and has stayed.', 'On his birthday, which has been decided on, there is a cake.'],
  ['{who}, aged four, with a goose. The goose is the bigger one.', 'They did not like each other, and were together every day until the goose was eleven.'],
  ['Two brothers in uniform. One of them came back in the spring, and the other in the autumn: on foot, and with a bicycle under his arm that had no wheels.', 'He would never say about the bicycle.'],
  ['The dancers of the culture house, in the year that they came second in Kutaisi.', 'The one who is in the air never came down on the right beat. That is why it was only second.'],
  ['A picnic at the river. There are fourteen people round the cloth and fifteen glasses.', 'One always lays for one more, says {who}. Somebody comes.'],
  ['The first tractor. The man at the wheel does not know yet that he has left it in gear.', 'The fence in the background is the one that is not there any more.'],
  ['A cat on a windowsill. There are four of these, and it is always the same windowsill, and not the same cat.', 'All of them were called Pepela.'],
  ['The sea, at Batumi, and a row of people in hats who have never seen it before.', 'What {who} remembers is that it was salty, as everybody had said, and that one tried it anyway.'],
  ['The choir, on the steps of the church. Whoever is singing has the mouth open, and whoever is only moving it is the one in the middle.', 'To this day {who} will not say so to their face.'],
  ['Grandfather, asleep under the pear tree with the newspaper over him. That is how he read it.', 'The pear tree is the one outside. The newspaper has been kept too.'],
  ['A football team with ten men in it. The eleventh took the picture, and they lost by one.', 'It was his fault, and it was his camera.'],
  ['{who} on the day of the snow. It was up to the window, and the school was shut for a week.', 'A tunnel was dug to the neighbours’, and salt was borrowed through it.'],
  ['An aunt who went to Paris, and wrote that it was all right.', 'It is the only word of hers that there is, and it hangs under glass on the back.'],
  ['The grapes of a very good year. One cannot see the people for them, but there are six.', 'What was left of the wine was drunk when {who} was born. It had been meant for longer.'],
  ['A bus with flowers on the front. It was new, and it was the first that went all the way.', 'The driver kept his cap on in bed, his wife said.'],
  ['Three sisters on one bicycle. The one who is steering has her eyes shut.', 'They went as far as the bridge like that, and it is told as if it had been round the world.'],
  ['A man with a fish. The fish has been made bigger by hand, with ink.', 'He did it himself, and was angry when anybody noticed; and everybody did.'],
];
const OUT = {
  works: ['🚪 Nobody opens. Over the fence somebody calls that {who} is at work, and is back at half past five.', '🚪 It is quiet in there. {who} works until half past five.', '🚪 Nobody. There is a note on the door: “Back at half past five. The key is not under the pot.”'],
  walk: ['🚪 Nobody opens. By now {who} is on one of the benches, and is putting the world in order until lunch.', '🚪 Nobody is in. A stick is missing from the stand, and so {who} is out until one.'],
};

/* -------------------------------------------------------------------- */
/* And which of them is where                                            */
/* -------------------------------------------------------------------- */

const HOUSES = new Map(); // by the name of their door: `h-` and the number of the house

/** All of them, once: `doors` is [id, room] of each, as scene.js has them, in any order. */
export function settle(doors) {
  if (HOUSES.size) return HOUSES;
  const [women, men] = [[...WOMEN], [...MEN]]; const many = {}; const rank = (s, k, near) => (many[s] ?? 0) + (near.has(s) ? 2 : 0) + ((SORTS.indexOf(s) * 7 + k * 3) % SORTS.length) / SORTS.length;
  [...doors].sort(([a], [b]) => (a < b ? -1 : 1)).forEach(([id, { kind, x, z }], k) => {
    const roll = dice(k * 31 + 977); for (let i = 0; i < 3; i += 1) roll(); const flat = kind === 'flat';
    // Round and round, so that there are as many of one as of another, and not two of a kind side by side.
    let family = FAMILIES[(k * 5 + Math.floor(k / FAMILIES.length) * 3) % FAMILIES.length];
    let names = family.opens[0] === 'bebia' || family.opens[0] === 'woman' ? women : men; if (!names.length) { names = names === women ? men : women; family = FAMILIES[names === men ? 1 : 0]; }
    const who = names.splice(Math.floor(roll() * names.length), 1)[0]; const old = ['bebia', 'papa'].includes(family.opens[0]);
    // Whatever there are the fewest of till now, of what they can make in a house like that; of as few, the next in turn. And not what is made next door.
    const near = new Set([...HOUSES.values()].filter((h) => Math.hypot(h.x - x, h.z - z) < 36).map((h) => h.make));
    const can = SORTS.filter((s) => !(flat && NOT_IN_A_FLAT.has(s)) && (old || !OF_THE_OLD.has(s)) && (family.with.length || !OF_TWO.has(s)));
    const make = can.reduce((a, b) => (rank(b, k, near) < rank(a, k, near) ? b : a)); many[make] = (many[make] ?? 0) + 1;
    HOUSES.set(id, { id, kind, x, z, k, family, who, make, temper: Math.floor(roll() * TEMPERS.length), told: (k * 9 + 2) % TOLD.length, bite: k % BITES.length, say: k % 2, look: Math.floor(roll() * 1e6) });
  });
  return HOUSES;
}
export const houseOf = (id) => HOUSES.get(id) ?? null;
export const doorName = (id) => (HOUSES.has(id) ? `${HOUSES.get(id).who}’s` : null);

/** Whoever is not there does not open. */
export const opensNow = ({ family: { opens: [sort, how = sort] } }, n) => (AT_HOME[how] ?? AT_HOME.home)(n);
/** And who else is about, of those who live there. */
export const isIn = (how) => (n) => !!n && (AT_HOME[how] ?? AT_HOME.home)(n);

/** Why nobody opens there, or nothing. */
export function nobodyIn(id, n) {
  const house = HOUSES.get(id); if (!house) return null;
  if (n.hour < 8 || n.hour >= 21.5) return `🌙 There is no light on at ${house.who}’s. One does not knock before eight.`;
  if (opensNow(house, n)) return null;
  const why = OUT[house.family.opens[1] === 'works' ? 'works' : 'walk'];
  return why[house.k % why.length].replace('{who}', house.who);
}

export function greets(house) {
  return (hour, n) => `${FACES[house.family.opens[0]]} ${TEMPERS[house.temper][(n?.rain ?? 0) > 0.4 ? 3 : hour < 11 ? 0 : hour >= 18 ? 2 : 1]}`;
}

/** What is on their list, and on the two cards, is put with everybody else's (counters.js) when one first goes in there. */
export function listed(house) {
  const { id, who, make, say, bite, told, family } = house; const she = ['bebia', 'woman'].includes(family.opens[0]) ? 0 : 1;
  const of = (text) => text.replaceAll('{who}', who).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, ...both) => both[she]);
  const its = { ...MAKES[make], line: (now) => said(MAKES[make].line(now)) }; its.card = [its.card[0], its.card[1].map(of)]; const said = (line) => ({ ...line, tells: of(line.tells) });
  COUNTERS[id] ??= {
    who, says: of(its.says[say]), paint: its.paint, stripe: its.stripe, thanks: its.thanks,
    has: (now) => [its.line(now), said(once('h-bite', (({ now: _, ...line }) => line)(BITES[bite](now))))],
  };
  LOOKS[id] ??= { photo: { name: 'The photograph', says: TOLD[told].map(of) }, corner: { name: its.card[0], says: its.card[1] } };
  return its;
}
