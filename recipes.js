/* recipes.js — what can be cooked at number 7, and how (cook.js).
 *
 * `needs` is out of the storehouse, `bag` out of her bag; `gives` is what it is called in
 * there afterwards (BAG in script.js), and `n` how many of them it makes: caught, all
 * right, and golden. What has a `jar` is put by: it goes on to her shelf (larder.js) and
 * not into the bag, and `jar` is the colour that it has through the glass. The steps are
 * done one after another, at the table or at the gas:
 *
 *   cut, knead   so many times; and fill, which is into the jars
 *   stir         for so many seconds, held down
 *   fry          it does by itself, in so many seconds, and has to be taken off (or turned)
 *                in time: `good` is from when to when, as a share of them
 *
 * `look` is what there is of it to be seen: what is cut, in which colours, and what it is
 * in the pan, from raw to done.
 */
const FLOUR = '#efe3c8'; const GOLD = '#d9962f';
export const RECIPES = [
  {
    id: 'mchadi', emoji: '🥮', name: 'Mchadi', by: 'Corn bread', needs: { corn: 2 }, n: [1, 2, 3], look: { dough: '#f0cf72', is: 'cakes', raw: '#efcb66', done: '#d08a24' },
    steps: [
      { at: 'table', do: 'knead', n: 7, says: 'Corn flour, warm water and salt. And hands.' },
      { at: 'stove', do: 'fry', secs: 7.5, good: [0.55, 0.82], does: 'Turn them', says: 'Into the pan, and then it is a matter of looking.' },
      { at: 'stove', do: 'fry', secs: 6, good: [0.52, 0.82], does: 'Take them off', says: 'The other side is always quicker.' },
    ],
  },
  {
    id: 'imeruli', emoji: '🫓', name: 'Khachapuri', by: 'As in Imereti', needs: { wheat: 3, milk: 2, egg: 1 }, n: [1, 2, 3], look: { dough: FLOUR, is: 'round', raw: '#f2e4c2', done: GOLD, middle: '#f7d774' },
    steps: [
      { at: 'table', do: 'knead', n: 9, says: 'The dough first. It knows when it is ready: it stops sticking.' },
      { at: 'table', do: 'knead', n: 5, flat: true, word: '👐 Press', says: 'The cheese in the middle, the edges over it, and flat with the hand.' },
      { at: 'stove', do: 'fry', secs: 8, good: [0.56, 0.8], does: 'Turn it', says: 'It goes up like a cushion. Then it is time.' },
      { at: 'stove', do: 'fry', secs: 6, good: [0.52, 0.78], does: 'Take it off', says: 'And the top of it.' },
    ],
  },
  {
    id: 'soup', emoji: '🥣', name: 'Soup', by: 'Out of the garden', needs: { carrot: 2, greens: 1, tomato: 1 }, n: [1, 2, 3], look: { cut: ['#e8792b', '#e8792b', '#6fa63a', '#cf3a26'], is: 'pot', raw: '#e7d9a8', done: '#d9772c' },
    steps: [
      { at: 'table', do: 'cut', n: 10, says: 'Small, so that it is done before you are hungry.' },
      { at: 'stove', do: 'stir', secs: 4, says: 'Round, and along the bottom.' },
      { at: 'stove', do: 'fry', secs: 9, good: [0.6, 0.86], does: 'Take it off', says: 'Now it only wants to be let alone.' },
    ],
  },
  {
    id: 'stew', emoji: '🍲', name: 'Ajapsandali', by: 'The whole summer in a pot', needs: { aubergine: 1, tomato: 1, greens: 1 }, n: [1, 2, 3], look: { cut: ['#4b2a55', '#4b2a55', '#cf3a26', '#6fa63a'], is: 'pot', raw: '#a7603c', done: '#8c3520' },
    steps: [
      { at: 'table', do: 'cut', n: 9, says: 'The aubergine thick, the tomato as it comes, the herbs last.' },
      { at: 'stove', do: 'stir', secs: 5, says: 'Stir it, and do not hurry it. It is never in a hurry itself.' },
      { at: 'stove', do: 'fry', secs: 9, good: [0.6, 0.84], does: 'Take it off', says: 'It is better tomorrow. Nobody has ever found out.' },
    ],
  },
  {
    id: 'pkhali', emoji: '🥗', name: 'Pkhali', by: 'Greens and walnuts', needs: { greens: 4 }, bag: { walnuts: 1 }, n: [1, 2, 3], look: { cut: ['#5c9a34', '#6fa63a', '#5c9a34', '#b98a55'], is: 'pot', raw: '#8fbf5a', done: '#3f6f2a' },
    steps: [
      { at: 'stove', do: 'fry', secs: 6.5, good: [0.5, 0.74], does: 'Take them off', says: 'The greens in hot water, and out again while they are still green.' },
      { at: 'table', do: 'cut', n: 11, says: 'As fine as you can, and the walnuts finer.' },
      { at: 'table', do: 'knead', n: 6, word: '👐 Roll', says: 'And into balls, with a thumb in each, for the pomegranate seed.' },
    ],
  },
  {
    id: 'rolls', emoji: '🌯', name: 'Aubergine rolls', by: 'With walnuts', needs: { aubergine: 2 }, bag: { walnuts: 1 }, n: [1, 2, 3], look: { cut: ['#4b2a55', '#4b2a55', '#4b2a55', '#b98a55'], is: 'strips', raw: '#d8cfa4', done: '#9a6a34' },
    steps: [
      { at: 'table', do: 'cut', n: 7, says: 'Lengthwise, as thick as a finger.' },
      { at: 'stove', do: 'fry', secs: 7.5, good: [0.56, 0.8], does: 'Turn them', says: 'They drink oil like a guest. That gives over.' },
      { at: 'stove', do: 'fry', secs: 6, good: [0.52, 0.78], does: 'Take them off', says: 'The other side.' },
      { at: 'table', do: 'knead', n: 5, word: '👐 Roll', says: 'Walnut on, and roll them up while they are warm.' },
    ],
  },
  {
    id: 'pie', emoji: '🥧', name: 'Pumpkin pie', by: 'One pumpkin less', needs: { pumpkin: 1, wheat: 2, egg: 1 }, n: [1, 2, 3], look: { cut: ['#e08a2a', '#e08a2a', '#e08a2a', '#e08a2a'], dough: FLOUR, is: 'round', raw: '#f0c98a', done: '#c9761f', middle: '#e08a2a' },
    steps: [
      { at: 'table', do: 'cut', n: 8, says: 'In half. Then in half. Then it is only work.' },
      { at: 'table', do: 'knead', n: 6, flat: true, says: 'The dough, thin enough to read through.' },
      { at: 'stove', do: 'fry', secs: 9, good: [0.6, 0.82], does: 'Take it off', says: 'On the small flame, with the lid on. One looks, and then once more.' },
    ],
  },
  /* For the winter: off her own trees, each in its time, and out of the beds. */
  {
    id: 'pickles', emoji: '🫙🥒', name: 'Pickled cucumbers', by: 'For the shelf', needs: { cucumber: 4, greens: 1 }, n: [1, 2, 3], jar: '#8a9a3c', look: { cut: ['#4c8c3e', '#3f7d36', '#4c8c3e', '#6fa63a'], is: 'pot', raw: '#dfe3c4', done: '#cfd39a' },
    steps: [
      { at: 'table', do: 'fill', n: 6, dry: true, word: '🥒 Pack', says: 'Standing up, close together, like people in a minibus. Dill and garlic in between.' },
      { at: 'stove', do: 'fry', secs: 7.5, good: [0.58, 0.84], does: 'Take it off', says: 'Water, salt and a bay leaf. It has to boil once, properly.' },
      { at: 'table', do: 'fill', n: 5, says: 'Over them while it is hot, right up to the top, and the lids on.' },
    ],
  },
  {
    id: 'tkemali', emoji: '🫙🟣', name: 'Tkemali', by: 'Plums off your tree, in summer', needs: {}, bag: { plum: 2 }, n: [1, 2, 3], jar: '#b5532a', look: { cut: ['#d9b13a', '#c4552e', '#e0c04e', '#c4552e'], is: 'pot', raw: '#dcb64a', done: '#a8461f' },
    steps: [
      { at: 'stove', do: 'fry', secs: 7, good: [0.52, 0.78], does: 'Take them off', says: 'Plums and a little water, until they burst out of their skins.' },
      { at: 'stove', do: 'stir', secs: 5, says: 'Through the sieve; then garlic, coriander, pennyroyal. Stir, and taste, and stir.' },
      { at: 'stove', do: 'fry', secs: 7, good: [0.58, 0.82], does: 'Take it off', says: 'Once more up to the boil, or it will not see Christmas.' },
      { at: 'table', do: 'fill', n: 6, says: 'Hot, into the jars, and a drop of oil on top, to keep the air from it.' },
    ],
  },
  {
    id: 'jam', emoji: '🫙🍒', name: 'Cherry jam', by: 'Off your tree, in summer', needs: {}, bag: { cherry: 2 }, n: [1, 2, 3], jar: '#7e1222', look: { cut: ['#b3182c', '#c9283a', '#8f1424', '#b3182c'], is: 'pot', raw: '#c83a48', done: '#6e0f1e' },
    steps: [
      { at: 'table', do: 'cut', n: 12, word: '🍒 Stone them', says: 'Every one of them. It is best not to count, and not to wear white.' },
      { at: 'stove', do: 'stir', secs: 6, says: 'As much sugar as cherries. Round, and along the bottom, and the foam is for whoever is stirring.' },
      { at: 'stove', do: 'fry', secs: 9, good: [0.62, 0.82], does: 'Take it off', says: 'A drop on a cold plate: when it stays where it is, it is jam.' },
      { at: 'table', do: 'fill', n: 6, says: 'Into the jars, the lids on, and then upside down until tomorrow.' },
    ],
  },
  {
    id: 'compote', emoji: '🫙🍐', name: 'Compote', by: 'Apples and pears, in autumn', needs: {}, bag: { apple: 2, pear: 1 }, n: [1, 2, 3], jar: '#d9a544', look: { cut: ['#e9d9a0', '#d8553a', '#e9d9a0', '#d2c25c'], is: 'pot', raw: '#efe2b4', done: '#dfae52' },
    steps: [
      { at: 'table', do: 'cut', n: 8, says: 'In quarters, and the cores to the pig, who knows what day it is.' },
      { at: 'table', do: 'fill', n: 5, dry: true, word: '🍐 In with them', says: 'Into the big jars, up to the shoulder.' },
      { at: 'stove', do: 'fry', secs: 8, good: [0.58, 0.84], does: 'Take it off', says: 'Water and sugar, until it is as clear as water again.' },
      { at: 'table', do: 'fill', n: 5, says: 'Over them, boiling, and the lid on. Mind your fingers.' },
    ],
  },
  {
    id: 'muraba', emoji: '🫙🟡', name: 'Quince preserve', by: 'Off your tree, in autumn', needs: {}, bag: { quince: 2 }, n: [1, 2, 3], jar: '#c2542a', look: { cut: ['#e6c02e', '#f0dd94', '#e6c02e', '#f0dd94'], is: 'pot', raw: '#efd98a', done: '#b8431f' },
    steps: [
      { at: 'table', do: 'cut', n: 12, says: 'They are as hard as a stool. Small pieces, and a big knife.' },
      { at: 'stove', do: 'stir', secs: 5, says: 'Sugar, and a walnut leaf for the smell of it.' },
      { at: 'stove', do: 'fry', secs: 10, good: [0.64, 0.84], does: 'Take it off', says: 'They go in yellow. Wait until they are red: nobody knows why they do that.' },
      { at: 'table', do: 'fill', n: 6, says: 'Into the jars. The one that is not quite full is for tonight.' },
    ],
  },
  {
    id: 'chiri', emoji: '🫙🟠', name: 'Dried persimmon', by: 'Off your tree, autumn and winter', needs: {}, bag: { persimmon: 3 }, n: [1, 2, 3], jar: '#a85a1c', look: { cut: ['#f07a1e', '#f58c34', '#e86a14', '#f07a1e'], is: 'strips', raw: '#f0852a', done: '#8f4716' },
    steps: [
      { at: 'table', do: 'cut', n: 9, says: 'Peeled, and across, so that there is a star in every slice.' },
      { at: 'stove', do: 'fry', secs: 8, good: [0.58, 0.82], does: 'Turn them', says: 'On the smallest flame there is. Under the eaves it would take until New Year.' },
      { at: 'stove', do: 'fry', secs: 6.5, good: [0.54, 0.8], does: 'Take them off', says: 'The other side, until they bend and do not break.' },
      { at: 'table', do: 'fill', n: 5, says: 'Into the jar, and the lid on, and out of reach.' },
    ],
  },
];
export const recipe = (id) => RECIPES.find((r) => r.id === id);
/** How it came out: by the worst of what was watched. 0 is caught, 1 all right, 2 golden. */
export const cameOut = (how) => (how.length ? Math.min(...how) : 2);
/** When it was taken off, as a share of the time it has: pale is all right, and so is brown. */
export const judge = ([from, to], at) => (at >= from && at <= to ? 2 : at < from * 0.45 || at > to + (1 - to) * 0.7 ? 0 : 1);
