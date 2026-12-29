/* kiosks.js — what there is in the four kiosks at the bus station, and what comes down in
 * front of it when they shut.
 *
 * The kiosks themselves are the station's (station.js): four boxes of tin with a hatch in
 * the front of each. What stands on the shelves behind whoever has it, and on the board
 * before them, is only fetched once somebody is near enough to see that there is any; and
 * the shutters are one mesh, because all four go up at seven and come down at eight.
 */
import * as THREE from 'three';
import { Blocks } from './blocks.js';
import { HATCH } from './station.js';
import { dice } from './khonihomes.js';

const BOARD = '#b08a5a';
const WHITE = '#f4f1e6';
const TIN = '#9aa3a6';
const BACK = -0.88; // the middle of the shelves on the wall behind, and the board under the hatch
const TOP = 0.99;

/** Three shelves on the wall behind, each on two brackets. */
function shelves(p, ys) {
  for (const y of ys) {
    p.made('wood').box(0, y - 0.025, BACK, 1.8, 0.025, 0.3, BOARD, 'B');
    for (const e of [-0.6, 0.6]) p.made('iron').box(e, y - 0.12, BACK - 0.08, 0.02, 0.1, 0.12, '#5b666b', 'tB');
  }
}
/** A bottle: what is in it as far as the shoulder, the neck, and the cap on it. As round as it
    is seen to be: on the board, on a shelf, or behind another one there. */
function bottle(p, x, y, z, hex, cap = '#c9b45a', sides = 7, tall = 0.17) {
  p.made('plain').drum(x, y, z, 0.031, 0.033, tall, hex, sides, false).drum(x, y + tall, z, 0.033, 0.013, 0.05, hex, sides, false);
  if (sides > 4) p.drum(x, y + tall + 0.05, z, 0.013, 0.013, 0.05, hex, sides - 2, false).drum(x, y + tall + 0.095, z, 0.017, 0.017, 0.016, cap, sides - 1);
}
const cup = (p, x, y, z, hex, h = 0.09) => p.made('plain').drum(x, y, z, 0.028, 0.038, h, hex, 8, false).drum(x, y + h - 0.012, z, 0.034, 0.034, 0.001, '#3a2416', 8);
/** Small things in a row along a shelf, one after another: `one(x, i)`. */
const along = (from, to, n, one) => { for (let i = 0; i < n; i += 1) one(from + ((to - from) * i) / (n - 1), i); };
function flower(p, x, y, z, hex, roll) {
  const [a, b] = [roll.range(-0.05, 0.05), roll.range(-0.05, 0.05)]; const h = roll.range(0.2, 0.3);
  p.made('leaf').quad([x - 0.005, y, z], [x + 0.005, y, z], [x + a + 0.005, y + h, z + b], [x + a - 0.005, y + h, z + b], '#4a7a34');
  p.made('plain').ball(x + a, y + h, z + b, 0.032, 0.024, 0.032, hex, 0.2, x * 9 + z).drum(x + a, y + h + 0.016, z + b, 0.012, 0.005, 0.01, '#e8c24a', 4);
}
function pail(p, x, y, z, hexes, roll, n = 9) {
  p.made('sheet').drum(x, y, z, 0.075, 0.095, 0.17, '#7f9aa6', 9, false).drum(x, y + 0.14, z, 0.09, 0.09, 0.004, '#3f5a34', 9);
  for (let i = 0; i < n; i += 1) { const a = i * 2.4; const r = 0.065 * Math.sqrt(i / n); flower(p, x + Math.cos(a) * r, y + 0.13, z + Math.sin(a) * r, hexes[i % hexes.length], roll); }
}

const STOCK = {
  /** Lemonade: by the shelf and by the colour; cones to put seeds in, and an urn with tea in it. */
  's-drinks': (p, roll) => {
    const SORTS = ['#3f8f3a', '#d9781e', '#e0c23a', '#8a3b1c', '#b9d2da', '#a3283c'];
    [1.12, 1.52, 1.92].forEach((y, r) => { shelves(p, [y]); along(-0.8, 0.8, 14, (x, i) => { for (const z of [0.07, -0.05]) bottle(p, x, y, BACK + z, SORTS[(Math.floor(i / 3) + r * 2) % 6], r === 1 ? '#c94a3a' : '#c9b45a', z > 0 ? 5 : 4); }); });
    p.made('wood').box(-0.52, TOP, 0.92, 0.36, 0.02, 0.24, BOARD); for (const e of [-1, 1]) p.box(-0.52, TOP, 0.92 + e * 0.12, 0.36, 0.1, 0.012, BOARD).box(-0.52 + e * 0.18, TOP, 0.92, 0.012, 0.1, 0.24, BOARD);
    along(-0.66, -0.38, 4, (x, i) => { for (const z of [0.86, 0.98]) bottle(p, x, TOP + 0.02, z, SORTS[i % 2 ? 0 : 1]); });
    p.made('sheet').drum(0.5, TOP, 0.88, 0.1, 0.11, 0.26, '#c9ced0', 10).drum(0.5, TOP + 0.26, 0.88, 0.09, 0.03, 0.05, '#c9ced0', 10).box(0.5, TOP + 0.07, 1.0, 0.03, 0.03, 0.05, '#3a3f42', 'B');
    along(0.24, 0.34, 2, (x) => cup(p, x, TOP, 1.02, WHITE));
    for (let i = 0; i < 5; i += 1) p.made('plain').drum(0.68 + (i % 2) * 0.06, TOP, 1.02 - i * 0.03, 0.012, 0.045, 0.13, roll.pick(['#f1eee2', '#e6dcc0']), 7, false).ball(0.68 + (i % 2) * 0.06, TOP + 0.13, 1.02 - i * 0.03, 0.04, 0.012, 0.04, '#2a2622');
  },
  /** What is hot: under glass on the board; and what it was hot in, behind. */
  's-khachapuri': (p) => {
    const golden = (x, y, z, r = 0.075) => p.made('plain').ball(x, y + 0.018, z, r, 0.026, r, '#c98a3a').ball(x, y + 0.03, z, r * 0.6, 0.02, r * 0.6, '#e0ab58');
    p.made('sheet').box(-0.42, TOP, 0.88, 0.56, 0.03, 0.3, TIN); // the case
    for (const [x, z] of [[-0.69, 0.74], [-0.15, 0.74], [-0.69, 1.02], [-0.15, 1.02]]) p.made('iron').box(x, TOP, z, 0.014, 0.36, 0.014, '#5b666b', 't');
    p.made('sheet').box(-0.42, TOP + 0.36, 0.88, 0.58, 0.02, 0.32, TIN, 'B').box(-0.42, TOP + 0.18, 0.86, 0.54, 0.008, 0.24, TIN, 'B');
    along(-0.62, -0.22, 4, (x) => { for (const z of [0.8, 0.95]) golden(x, TOP + 0.03, z, 0.062); golden(x, TOP + 0.19, 0.84, 0.062); });
    shelves(p, [1.86]); along(-0.7, 0.1, 5, (x, i) => p.made('sheet').box(x, 1.86, BACK, 0.17, 0.03 + (i % 3) * 0.012, 0.24, i % 2 ? '#d5d8d8' : '#b9bfc1'));
    along(0.3, 0.78, 6, (x) => p.made('plain').drum(x, 1.86, BACK + 0.02, 0.034, 0.045, 0.16, WHITE, 8)); // cups, one in another
    p.made('sheet').box(-0.36, 0.9, BACK, 1.0, 0.78, 0.4, '#c9ced0'); // the oven, on its stand, with the light on in it
    for (const y of [0.96, 1.33]) p.made('iron').box(-0.36, y, BACK + 0.205, 0.86, 0.3, 0.012, '#23272a').of(1).made('plain').box(-0.36, y + 0.05, BACK + 0.213, 0.68, 0.18, 0.004, '#e08a2e').made('iron').box(-0.36, y + 0.255, BACK + 0.23, 0.7, 0.018, 0.02, '#d5d8d8', 'B');
    p.made('wood').box(0.52, 0.9, BACK, 0.66, 0.03, 0.4, BOARD, 'B'); // and what is next, on a floured board
    along(0.3, 0.74, 3, (x) => { for (const z of [-0.08, 0.1]) p.made('plain').ball(x, 0.95, BACK + z, 0.07, 0.03, 0.07, '#ece2c8'); });
    p.made('sheet').drum(0.5, TOP, 0.86, 0.085, 0.07, 0.15, '#a8483f', 10).drum(0.5, TOP + 0.15, 0.86, 0.05, 0.02, 0.03, '#a8483f', 8).bar(0.58, 0.86, 0.68, 0.86, TOP + 0.1, 0.025, 0.025, '#a8483f'); // the kettle
    along(0.24, 0.34, 2, (x) => cup(p, x, TOP, 1.0, WHITE));
    p.made('plain').box(0.1, TOP, 0.94, 0.16, 0.05, 0.16, '#e6dcc0'); // paper, to hold them in
  },
  /** The front of everything there is: three rows of them, leaning; today's in piles. */
  's-papers': (p, roll) => {
    const INK = ['#c9473c', '#2f6aa8', '#e0a63a', '#3f8a5b', '#7a4fa0', '#d8748c', '#262a33', '#2e8f98', '#f1eee2'];
    const front = (x, y, z, w, h, hex) => { p.made('plain').box(x, y, z, w, h, 0.008, hex, 'B').box(x, y + h * 0.76, z + 0.005, w * 0.84, h * 0.14, 0.002, hex === '#f1eee2' ? '#262a33' : '#f7f3e3', 'B').box(x + w * 0.05, y + h * 0.12, z + 0.005, w * 0.66, h * 0.52, 0.002, roll.pick(INK), 'B'); };
    [1.04, 1.38, 1.72].forEach((y, r) => { p.made('wood').box(0, y - 0.02, BACK + 0.02, 1.8, 0.02, 0.1, BOARD, 'B').box(0, y, BACK + 0.07, 1.8, 0.03, 0.01, BOARD, 'B'); along(-0.78, 0.78, 8, (x, i) => front(x, y, BACK, 0.18, 0.25, INK[(i * 4 + r * 3) % INK.length])); });
    along(-0.62, 0.02, 3, (x, i) => { // folded, with the string cut
      const n = [0.1, 0.06, 0.13][i];
      p.made('plain').box(x, TOP, 0.9, 0.22, n, 0.3, '#e9e4d3').box(x, TOP + n, 0.8, 0.18, 0.001, 0.05, '#2a2a2c').box(x - 0.05, TOP + n, 0.93, 0.08, 0.001, 0.14, '#8d8a80').box(x + 0.055, TOP + n, 0.93, 0.07, 0.001, 0.14, '#b5b1a4');
    });
    p.made('iron').bar(-0.86, 1.15, 0.86, 1.15, 0.79, 0.008, 0.008, '#5b666b'); // and pegged up under the hatch
    along(-0.7, 0.7, 6, (x, i) => { front(x, 0.52, 1.155, 0.2, 0.27, INK[(i * 5 + 2) % INK.length]); p.made('wood').box(x, 0.77, 1.162, 0.012, 0.04, 0.012, BOARD); });
    // Cards, on a stand that turns.
    p.made('iron').drum(0.52, TOP, 0.9, 0.09, 0.02, 0.02, '#5b666b', 10).drum(0.52, TOP, 0.9, 0.008, 0.008, 0.46, '#5b666b', 6);
    for (let k = 0; k < 6; k += 1) { const c = p.from(0.52, 0.9, (k / 6) * Math.PI * 2 + 0.2); for (let r = 0; r < 3; r += 1) c.made('plain').box(0, TOP + 0.05 + r * 0.14, 0.085, 0.085, 0.12, 0.004, WHITE, 'B').box(0, TOP + 0.06 + r * 0.14, 0.088, 0.075, 0.1, 0.002, ['#4f8fb8', '#6a9a4a', '#d9a23f', '#b8604a', '#3f7f8a', '#8a6fa8'][(k + r * 2) % 6], 'B'); }
    p.made('plain').drum(0.24, TOP, 0.98, 0.03, 0.035, 0.09, '#3f6fa8', 8, false); for (let i = 0; i < 5; i += 1) p.bar(0.24, 0.98, 0.24 + roll.range(-0.02, 0.02), 0.98 + roll.range(-0.02, 0.02), TOP + 0.02, 0.15, 0.007, roll.pick(INK));
  },
  /** By the pail, inside and out; and paper and ribbon to do them up with. */
  's-flowers': (p, roll) => {
    const SORTS = [['#c9283c', '#a81f30'], ['#f6efe0', '#f2e6c8'], ['#d94f8a', '#e88ab0'], ['#e8b23a', '#f0cf6a'], ['#8a5cc4', '#a98ad6'], ['#e8703a', '#f2a05a']];
    shelves(p, [1.02, 1.5]); [1.02, 1.5].forEach((y, r) => along(-0.72, 0.72, 7, (x, i) => pail(p, x, y, BACK + 0.02, SORTS[(i + r * 2) % 6], roll, 8)));
    along(-0.62, -0.18, 3, (x, i) => pail(p, x, TOP, 0.9, SORTS[(i * 2 + 1) % 6], roll, 11));
    p.made('iron').bar(-0.8, BACK + 0.1, 0.8, BACK + 0.1, 2.1, 0.012, 0.012, '#5b666b'); along(-0.5, 0.5, 6, (x, i) => { const s = p.from(x, BACK + 0.1, Math.PI / 2, 2.106); for (let k = 0; k < 8; k += 1) { const a = (k / 8) * 6.283; const b = ((k + 1) / 8) * 6.283; s.made('cloth').quad([Math.sin(a) * 0.06, Math.cos(a) * 0.06, 0.03], [Math.sin(a) * 0.06, Math.cos(a) * 0.06, -0.03], [Math.sin(b) * 0.06, Math.cos(b) * 0.06, -0.03], [Math.sin(b) * 0.06, Math.cos(b) * 0.06, 0.03], SORTS[i][0]); } });
    p.made('plain').box(0.42, TOP, 0.9, 0.42, 0.012, 0.3, '#d8cdb0').box(0.42, TOP + 0.012, 0.78, 0.4, 0.045, 0.045, '#e6dcc0'); // paper, off the roll
    for (let i = 0; i < 6; i += 1) flower(p.from(0.36 + i * 0.02, 0.94, 0, TOP - 0.02), 0, 0, 0, SORTS[0][i % 2], roll); // one that is being made up
  },
};

const UP = 1.5; // seconds, up or down

/** `kiosks` are the station's, `hours` when they are open, and `pail` files what one walks into. */
export function buildKiosks({ materials, kiosks, hours, hour }) {
  const group = new THREE.Group(); group.name = 'kiosks';
  const roll = dice(4242);
  const goods = new Blocks(500);
  for (const k of kiosks) STOCK[k.id](goods.at(k.x, k.z, k.yaw).on('solid'), roll);
  const all = goods.build({ solid: materials.near }); all.name = 'kiosk-goods';
  all.children.forEach((m) => { m.receiveShadow = true; });

  /* The shutters: slats of tin, from the top of the hatch down, and a rail along the foot. */
  const tin = new Blocks(500); const high = HATCH.high - HATCH.low;
  for (const k of kiosks) {
    const p = tin.at(k.x, k.z, k.yaw).on('solid').made('sheet'); const z = 1.085;
    for (let i = 0; i < 12; i += 1) { const y = -((i + 1) * high) / 12; p.tone(i % 2 ? 0.97 : 1.03).quad([-HATCH.wide / 2, y, z + 0.012], [HATCH.wide / 2, y, z + 0.012], [HATCH.wide / 2, y + high / 12, z - 0.004], [-HATCH.wide / 2, y + high / 12, z - 0.004], TIN); }
    p.tone(1).box(0, -high, z + 0.005, HATCH.wide, 0.045, 0.03, '#6f797d', 'B');
  }
  const down = tin.build({ solid: materials.near }); down.name = 'kiosk-shutters'; down.position.y = HATCH.high;
  down.children.forEach((m) => { m.receiveShadow = true; });
  group.add(all, down);

  const shutAt = (h) => h < hours.from || h >= hours.to;
  let share = shutAt(hour) ? 1 : 0; // how much of the hatch it covers
  function set() { down.visible = share > 0.02; down.scale.y = Math.max(share, 0.02); all.visible = share < 1; }
  set();
  return {
    group,
    /** `h` of the day, `dt` in seconds, and how far off she is. */
    update(h, dt, far) {
      group.visible = far < 62;
      const to = shutAt(h) ? 1 : 0;
      if (share === to) return;
      share = to > share ? Math.min(1, share + dt / UP) : Math.max(0, share - dt / UP);
      set();
    },
    state: () => ({ shut: share, visible: group.visible, triangles: goods.triangles() + tin.triangles() }),
  };
}
