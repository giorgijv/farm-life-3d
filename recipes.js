/* recipes.js — what can be cooked at number 7, and how (cook.js).
 *
 * `needs` is out of the storehouse, `bag` out of her bag; `gives` is what it is called in
 * there afterwards (BAG in script.js), and `n` how many of them it makes: caught, all
 * right, and golden. The steps are done one after another, at the table or at the gas:
 *
 *   cut, knead   so many times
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
];
export const recipe = (id) => RECIPES.find((r) => r.id === id);
/** How it came out: by the worst of what was watched. 0 is caught, 1 all right, 2 golden. */
export const cameOut = (how) => (how.length ? Math.min(...how) : 2);
/** When it was taken off, as a share of the time it has: pale is all right, and so is brown. */
export const judge = ([from, to], at) => (at >= from && at <= to ? 2 : at < from * 0.45 || at > to + (1 - to) * 0.7 ? 0 : 1);
