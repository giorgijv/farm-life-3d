/* country.js — what has been built between the old farm and Farm City.
 *
 * These were the pieces of a toy town: two sorts of house with a green plastic
 * roof, five grey blocks, a red barrel. Khoni was drawn afterwards and by hand,
 * house by house (khonihomes.js), and since then the road out of it led from
 * one game into another. Now everything out here is drawn by the same pen, of
 * the same stone and brick and tin, and has rooms behind its windows.
 *
 * Where each thing stands has not changed, nor how much ground it takes: the
 * roads go round them, and the shops one can go into are fitted inside them.
 *
 * Everything is handed over as one description of the place (scene.js has it)
 * and given back as a few meshes, and a list of what one cannot walk through,
 * each as large as what was drawn below the height of a head.
 */
import * as THREE from 'three';
import { Blocks } from './blocks.js';
import { ROOM } from './behind.js';
import { cottage, dice, doorway, glazing, oda, railFence, twoStorey } from './khonihomes.js';
import { bench, stall } from './khonicentre.js';
import { downpipe, fitOut, ridged, tube } from './fittings.js';
import { buildWares, slatted } from './wares.js';
import { madeOf } from './surfaces.js';
import { KINDS } from './vehicles.js';
import { layRoads } from './land.js';

const PALE = '#f1eadb'; // what is round a window, and along the top of a wall
const CREAM = '#e9dcc0';
const COPING = '#cdc6b6';
const PLINTH = '#a8a194';
const SLATE = '#66727a';
const TILE = '#a4553d';
const LEAD = '#7d868b';
const IRON = '#3a4044';
const OAK = '#8d6544';
const HOOP = '#5b5f60';
const BOLE = '#77624a';
const HEART = '#c39d6c';
madeOf('painted', PALE);
madeOf('plaster', CREAM, '#dfe6d2', '#f0ddb4', '#eed0bd', '#e4eae2', '#eee3cd');
madeOf('ashlar', COPING, '#d8cbb0');
madeOf('block', PLINTH);
madeOf('slate', SLATE);
madeOf('tile', TILE);
madeOf('sheet', LEAD);
madeOf('iron', IRON, HOOP);
madeOf('brick', '#a9583f', '#bd7f5c', '#9c4f3c', '#e6d8bd');
madeOf('wood', OAK, HEART, '#a97c50', '#7a5638', '#b08a5e', '#6d4b32');
madeOf('bark', BOLE, '#6d5a45');
madeOf('rock', '#a5a196', '#96938a', '#b1aa9b');
madeOf('earth', '#a08a68', '#ab9672');
madeOf('painted', '#3f6d58', '#2f4f74', '#7e3a31', '#5d4a3a', '#40505c');

/* -------------------------------------------------------------------- */
/* The High Street                                                        */
/* -------------------------------------------------------------------- */

const TURN = { f: 0, r: Math.PI / 2, k: Math.PI, l: -Math.PI / 2 };

/** One of the houses the shops are under. Its wall's face is at z 0 and the
    house is behind that. `floors` are the ones upstairs, from the bottom up:
    { y, h, n, w } — the sill, the height, how many windows and how wide.
    `open` is which of its two ends can be seen. */
function townHouse(pen, near, roll, o) {
  const { w, d, h, wall, stuff, floors, open = '', trim = PALE, top = 'parapet', quoins = false, shutters = null, heads = 'flat', lines = [2.98] } = o;
  const mid = -d / 2;
  const body = { w, d, x: 0, z: mid };
  const faces = ['f', 'k', ...open];
  const face = (side) => near.from(0, mid, TURN[side]).from(0, half(side));
  const long = (side) => (side === 'f' || side === 'k' ? w : d);
  const half = (side) => (side === 'f' || side === 'k' ? d : w) / 2; // its middle
  pen.made(stuff).box(0, 0, mid, w, h, d, wall, 't').made();
  /* A course of stone along every side there is to see. */
  const course = (y, tall, out, hex) => {
    for (const side of faces) {
      const q = pen.from(0, mid, TURN[side]);
      const turn = open ? out * 2 : 0; // round the corner, where there is one to go round
      q.box(0, y, half(side) + out / 2, long(side) + turn, tall, out, hex, 'kB');
    }
  };
  course(0, 0.38, 0.06, PLINTH);
  for (const y of lines) course(y, 0.13, 0.07, trim);
  course(h - 0.42, 0.08, 0.07, trim);
  course(h - 0.16, 0.16, 0.22, trim);
  course(h - 0.24, 0.08, 0.13, trim);
  for (const side of faces) {
    const q = face(side);
    const n = Math.round(long(side) / 0.34);
    for (let i = 0; i < n; i += 1) q.box(-long(side) / 2 + ((i + 0.5) * long(side)) / n, h - 0.34, 0.06, 0.13, 0.1, 0.12, trim, 'k');
  }
  if (quoins) {
    for (const s of [-1, 1]) {
      for (let y = 0.4, i = 0; y < h - 0.8; y += 0.36, i += 1) {
        const wide = i % 2 ? 0.26 : 0.42;
        near.box(s * (w / 2 - wide / 2), y, 0.02, wide, 0.34, 0.04, COPING, 'kB');
      }
    }
  }
  /* The windows upstairs, back and front, and on whichever end is open. */
  for (const f of floors) {
    for (const side of faces) {
      const across = long(side);
      const n = side === 'f' ? f.n : side === 'k' ? Math.max(2, f.n - 1) : Math.max(1, Math.round(across / 2.7));
      const q = face(side);
      for (let i = 0; i < n; i += 1) {
        const u = f.at && side === 'f' ? f.at[i] : -across / 2 + (across * (i + 0.5)) / n;
        if (side === 'f' && f.skip?.(u)) continue;
        glazing(pen, body, side, u, f.y, f.w, f.h, trim, roll, 2, { over: heads === 'flat' ? 1 : 0, sort: f.sort ?? ROOM.home, bar: 0.08 });
        // The rail across the middle, where the two halves of it slide past.
        q.box(u, f.y + f.h * 0.5 - 0.03, 0.035, f.w - 0.1, 0.06, 0.05, trim, 'k');
        if (heads === 'arch') arch(q, u, f.y + f.h, f.w, trim);
        if (shutters && side === 'f') {
          for (const s of [-1, 1]) {
            const x = u + s * (f.w / 2 + 0.24);
            pen.box(x, f.y - 0.02, 0.025, 0.4, f.h + 0.04, 0.05, shutters, 'kB');
            for (let y = f.y + 0.1; y < f.y + f.h - 0.08; y += 0.13) near.tone(0.78).box(x, y, 0.055, 0.3, 0.035, 0.015, shutters, 'k').tone(1);
          }
        }
      }
    }
  }
  /* And the ground floor from behind, where there is no shop to see: a yard door,
     and a small window to each side of it. */
  doorway(pen, body, 'k', w * 0.18, 0.04, 0.95, 2.0, trim, '#5d4a3a');
  glazing(pen, body, 'k', -w * 0.22, 1.1, 0.9, 0.95, trim, roll);
  for (const side of open) glazing(pen, body, side, side === 'l' ? -d * 0.2 : d * 0.2, 1.15, 0.95, 1.1, trim, roll);
  downpipe(near, w / 2 - 0.13, h - 0.1, -d - 0.1, -1, -d, 0.12);
  if (top === 'parapet') {
    pen.made('concrete').box(0, h, mid, w - 0.2, 0.06, d - 0.2, '#77736a', 'B').made();
    for (const side of 'fklr') {
      const q = pen.from(0, mid, TURN[side]);
      const at = long(side) / 2 - 0.12;
      q.made(stuff).box(0, h, (side === 'f' || side === 'k' ? d : w) / 2 - 0.12, long(side), 0.55, 0.24, wall).made();
      q.box(0, h + 0.55, (side === 'f' || side === 'k' ? d : w) / 2 - 0.12, long(side) + (at ? 0.06 : 0), 0.08, 0.34, COPING, 'B');
    }
    stack(pen, near, w * (o.stack ?? 0.3), h, mid - d * 0.18, 1.5, 3);
  } else {
    const rise = o.rise ?? 1.5;
    const slope = o.roof ?? SLATE;
    pen.roof(0, h, mid, w, d + 0.5, rise, w, slope, wall);
    if (pen.blocks.grained) ridged(near, 0, h, mid, w, d + 0.5, rise, w, slope);
    stack(pen, near, w * (o.stack ?? 0.32), h + rise * 0.35, mid - 0.2, rise * 0.65 + 0.8, 4);
  }
}

/** Stones on edge over a window, and the one in the middle that holds them. */
function arch(near, u, y, w, hex) {
  const n = 7;
  const r = w * 0.86;
  const a0 = Math.asin((w / 2 + 0.05) / r);
  const low = y - Math.cos(a0) * r;
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [-a0 + (2 * a0 * i) / n + 0.012, -a0 + (2 * a0 * (i + 1)) / n - 0.012];
    const out = i === 3 ? 0.36 : 0.26;
    const at = (t, k, z) => [u + Math.sin(t) * (r + k), low + Math.cos(t) * (r + k), z];
    const z = i === 3 ? 0.075 : 0.05;
    near.quad(at(a, 0, z), at(b, 0, z), at(b, out, z), at(a, out, z), hex);
    near.quad(at(a, out, z), at(b, out, z), at(b, out, 0), at(a, out, 0), hex);
  }
}

/** A chimney stack with its pots. */
function stack(pen, near, x, y, z, h, pots) {
  const w = pots * 0.34 + 0.16;
  pen.made('brick').box(x, y, z, w, h, 0.52, '#a9583f').made();
  pen.box(x, y + h, z, w + 0.14, 0.12, 0.66, COPING, 'B');
  for (let i = 0; i < pots; i += 1) near.made('tile').drum(x - w / 2 + 0.25 + i * 0.34, y + h + 0.12, z, 0.11, 0.085, 0.34, '#b8694c', 9).made();
}

/* What each of them is. The widths, depths and heights are the plots', which
   scene.js keeps: the shops' own rooms are measured from the same numbers. */
const STREET = {
  grocer: (o) => ({
    wall: '#dfe6d2', stuff: 'plaster', quoins: true, open: 'l',
    floors: [{ y: 3.72, h: 1.42, n: 2, w: 0.98 }, { y: 5.72, h: 1.12, n: 2, w: 0.9 }], lines: [2.98, 5.42], ...o,
  }),
  bakery: (o) => ({
    wall: '#bd7f5c', stuff: 'brick', heads: 'arch', stack: -0.3,
    floors: [{ y: 3.68, h: 1.4, n: 3, w: 0.92 }, { y: 5.72, h: 1.05, n: 3, w: 0.84 }], lines: [2.98], ...o,
  }),
  dining: (o) => ({
    wall: '#eed0bd', stuff: 'plaster', shutters: '#40505c', top: 'pitched', rise: 1.55, stack: 0.36,
    floors: [{ y: 3.5, h: 1.2, n: 5, w: 0.95 }], lines: [2.98], ...o,
  }),
  hardware: (o) => ({
    wall: '#a9583f', stuff: 'brick', heads: 'arch', open: 'r', top: 'pitched', rise: 1.7, stack: -0.34, quoins: true,
    floors: [
      { y: 3.6, h: 1.4, n: 4, w: 0.95, at: [-2.75, -1.45, 1.45, 2.75], sort: ROOM.office },
      { y: 5.95, h: 1.3, n: 4, w: 0.95, at: [-2.75, -1.45, 1.45, 2.75], sort: ROOM.office },
      { y: 8.12, h: 1.12, n: 4, w: 0.9, at: [-2.75, -1.45, 1.45, 2.75], sort: ROOM.office },
    ], lines: [2.98], loft: true, ...o,
  }),
  pharmacy: (o) => ({
    wall: '#eee3cd', stuff: 'plaster', quoins: true, open: 'lr', shutters: '#3f6d58',
    floors: [{ y: 3.72, h: 1.42, n: 2, w: 0.95 }, { y: 5.72, h: 1.12, n: 2, w: 0.86 }], lines: [2.98, 5.42], stack: -0.26, ...o,
  }),
};

/* A feed merchant's: a pair of doors on every floor, one above the other, and
   a beam out over the pavement to haul the sacks up by. */
function loft(pen, near, h) {
  for (const y of [3.32, 5.7, 7.92]) {
    const tall = y > 7 ? 1.62 : 1.85;
    pen.box(0, y - 0.12, 0.09, 1.7, 0.12, 0.18, COPING, 'kB');
    pen.box(0, y, 0.02, 1.5, tall, 0.04, PALE, 'k');
    for (const s of [-1, 1]) {
      pen.made('planks').box(s * 0.34, y + 0.04, 0.045, 0.64, tall - 0.1, 0.05, '#7e3a31', 'k').made();
      for (const k of [0.22, 0.76]) near.box(s * 0.36, y + tall * k, 0.08, 0.52, 0.05, 0.02, IRON, 'k');
    }
  }
  pen.box(0, h - 0.62, 0.62, 0.17, 0.2, 1.24, OAK, 'kB');
  near.drum(0, h - 0.86, 1.08, 0.13, 0.13, 0.07, IRON, 10);
  tube(near, [0.1, h - 0.84, 1.08], [0.1, 6.4, 1.08], 0.012, '#c9b48a', 5);
  tube(near, [0, h - 0.62, 1.08], [0, h - 0.8, 1.08], 0.02, IRON, 5);
}

/* -------------------------------------------------------------------- */
/* The villa                                                              */
/* -------------------------------------------------------------------- */

/* The most there is to save up for: two tall floors in stucco under a tiled
   roof, a porch on four columns with a balcony over it, and steps down to where
   the fountain is. */
function villa(pen, near, roll, { w, d, deep = 1.5 }) {
  const base = 0.62;
  const [h0, h1] = [3.15, 2.85];
  const porch = 1.9;
  const bodyD = d - porch - 0.9;
  const mid = -d / 2 + bodyD / 2;
  const front = mid + bodyD / 2;
  const h = base + h0 + h1;
  const body = { w, d: bodyD, x: 0, z: mid };
  const wall = '#eee3cd';
  pen.box(0, -deep, mid, w + 0.24, deep + base, bodyD + 0.24, PLINTH);
  pen.box(0, base, mid, w, h0 + h1, bodyD, wall, 'tB');
  pen.box(0, base + h0 - 0.08, mid, w + 0.16, 0.16, bodyD + 0.16, PALE, 'B');
  pen.box(0, h - 0.22, mid, w + 0.34, 0.22, bodyD + 0.34, PALE, 'B');
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    for (let y = base + 0.05, i = 0; y < h - 0.5; y += 0.4, i += 1) {
      const [a, b] = i % 2 ? [0.5, 0.3] : [0.3, 0.5];
      near.box(sx * (w / 2 - a / 2 + 0.03), y, mid + sz * (bodyD / 2 - b / 2 + 0.03), a, 0.37, b, '#d8cbb0', 'B');
    }
  }
  // The rooms: long windows below, on to the terrace, and shuttered ones above.
  const bays = [-w * 0.42, -w * 0.27, w * 0.27, w * 0.42];
  const shutter = (side, u, y, tall, ww) => {
    const q = pen.from(0, mid, TURN[side]).from(0, (side === 'f' || side === 'k' ? bodyD : w) / 2);
    for (const s of [-1, 1]) q.box(u + s * (ww / 2 + 0.24), y - 0.02, 0.03, 0.4, tall + 0.04, 0.06, '#3f6d58', 'kB');
  };
  for (const u of bays) {
    glazing(pen, body, 'f', u, base + 0.35, 1.0, 2.15, PALE, roll, 2, { over: 1, sill: 0.35 });
    glazing(pen, body, 'f', u, base + h0 + 0.7, 0.95, 1.5, PALE, roll, 2, { over: 1 });
    shutter('f', u, base + h0 + 0.7, 1.5, 0.95);
  }
  for (const u of [-w * 0.36, -w * 0.12, w * 0.12, w * 0.36]) {
    glazing(pen, body, 'k', u, base + 0.8, 1.0, 1.55, PALE, roll);
    glazing(pen, body, 'k', u, base + h0 + 0.7, 0.95, 1.4, PALE, roll);
  }
  for (const side of 'lr') {
    for (const u of [-bodyD * 0.27, bodyD * 0.27]) {
      glazing(pen, body, side, u, base + 0.7, 1.0, 1.7, PALE, roll, 2, { over: 1 });
      glazing(pen, body, side, u, base + h0 + 0.7, 0.95, 1.4, PALE, roll);
      shutter(side, u, base + h0 + 0.7, 1.4, 0.95);
    }
  }
  // The porch, and what is over it.
  const pw = w * 0.36;
  const pz = front + porch / 2;
  pen.box(0, -deep, pz, pw + 0.4, deep + base, porch, '#d8cbb0', 'k');
  for (let i = 0; i < 4; i += 1) {
    const x = -pw / 2 + 0.25 + (i * (pw - 0.5)) / 3;
    const z = front + porch - 0.28;
    pen.box(x, base, z, 0.5, 0.16, 0.5, PALE);
    pen.drum(x, base + 0.16, z, 0.2, 0.165, h0 - 0.62, PALE, pen.blocks.grained ? 14 : 8, false);
    pen.box(x, base + h0 - 0.46, z, 0.44, 0.16, 0.44, PALE, 'B');
  }
  pen.box(0, base + h0 - 0.3, pz, pw + 0.3, 0.4, porch + 0.1, PALE, 'kB');
  const rail = base + h0 + 0.1;
  const posts = (x0, z0, x1, z1) => {
    pen.bar(x0, z0, x1, z1, rail, 0.12, 0.16, PALE);
    pen.bar(x0, z0, x1, z1, rail + 0.72, 0.11, 0.2, PALE);
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.24);
    for (let i = 1; i < n; i += 1) near.drum(x0 + ((x1 - x0) * i) / n, rail + 0.12, z0 + ((z1 - z0) * i) / n, 0.055, 0.04, 0.6, PALE, 7, false);
  };
  const [ex, ez] = [pw / 2 + 0.05, front + porch - 0.1];
  posts(-ex, ez, ex, ez); posts(-ex, front, -ex, ez); posts(ex, front, ex, ez);
  for (const s of [-1, 1]) pen.box(s * ex, rail, ez, 0.26, 0.92, 0.26, PALE);
  doorway(pen, body, 'f', 0, base, 1.5, 2.45, PALE, '#5d4a3a');
  glazing(pen, body, 'f', 0, base + h0 + 0.12, 1.5, 2.2, PALE, roll, 2, { sill: 0.1, over: 1 });
  for (const s of [-1, 1]) glazing(pen, body, 'f', s * 1.45, base + 0.7, 0.62, 1.75, PALE, roll, 1);
  // Three steps, as wide as the porch.
  for (let i = 0; i < 3; i += 1) pen.box(0, -deep, front + porch + 0.15 + i * 0.3, pw + 0.4, deep + base * (1 - (i + 1) / 4), 0.3, '#d8cbb0', 'k');
  // The roof, and the two stacks that stand out of it.
  const rise = 2.3;
  const [rw, rd] = [w + 1.0, bodyD + 1.0];
  pen.roof(0, h, mid, rw, rd, rise, w - bodyD, TILE);
  if (pen.blocks.grained) ridged(near, 0, h, mid, rw, rd, rise, w - bodyD, TILE);
  for (const s of [-1, 1]) stack(pen, near, s * w * 0.24, h + rise * 0.55, mid, rise * 0.45 + 0.75, 2);
  for (const s of [-1, 1]) {
    downpipe(near, s * (w / 2 - 0.62), h - 0.05, front + 0.46, 1, front, base + 0.05);
    downpipe(near, s * (w / 2 - 0.62), h - 0.05, mid - bodyD / 2 - 0.46, -1, mid - bodyD / 2, base + 0.05);
  }
}

/* What makes a police car of a saloon: the lamps on its roof. */
function lampBar(near) {
  const y = KINDS.saloon.high;
  near.box(0, y - 0.02, -0.12, 0.98, 0.05, 0.16, IRON, 'B');
  for (const s of [-1, 1]) near.made('painted').box(s * 0.31, y + 0.03, -0.12, 0.36, 0.11, 0.2, '#1f4fa8', 'B').made();
  near.box(0, y + 0.03, -0.12, 0.24, 0.09, 0.18, '#d5d8d8', 'B');
}

/* -------------------------------------------------------------------- */
/* What is left standing about                                            */
/* -------------------------------------------------------------------- */

const SMALL = {
  bench(pen) { bench(pen, { box() {} }, [], 0, 0, 0); },
  /** Staves, fatter in the middle, and four hoops. */
  barrel(pen, near, { h }) {
    const r = h * 0.36;
    const sides = pen.blocks.grained ? 16 : 9;
    const rings = [[0, 0.84], [0.22, 0.96], [0.5, 1], [0.78, 0.96], [1, 0.84]];
    pen.made('planks');
    for (let i = 0; i < 4; i += 1) {
      const [[a, p], [b, q]] = [rings[i], rings[i + 1]];
      pen.drum(0, a * h, 0, r * p, r * q, (b - a) * h, OAK, sides, false);
    }
    pen.drum(0, h * 0.94, 0, r * 0.8, r * 0.8, 0.005, HEART, sides);
    pen.made();
    for (const [y, k] of [[0.07, 0.885], [0.24, 0.975], [0.7, 0.985], [0.89, 0.905]]) near.drum(0, y * h, 0, r * k + 0.008, r * k + 0.008, h * 0.05, HOOP, sides, false);
  },
  /** A crate of slats, with whatever was in it gone. */
  crate(pen, near, { h }) {
    if (pen.blocks.grained) {
      const n = Math.max(1, Math.round(h / 0.26));
      for (let i = 0; i < n; i += 1) slatted(pen.from(0, 0, i * 0.07), 0, (i * h) / n, 0, h * 1.35, h * 1.05, h / n - 0.012, '#b08a5e');
    } else pen.box(0, 0, 0, h * 1.35, h, h * 1.05, '#b08a5e');
  },
  /** A trunk with a rounded lid, iron at the corners. */
  chest(pen, near, { h }) {
    const [w, d, low] = [h * 1.5, h * 0.95, h * 0.6];
    pen.made('boards').box(0, 0, 0, w, low, d, '#7a5638');
    const n = 7;
    for (let i = 0; i < n; i += 1) {
      const at = (t) => [low + Math.sin(t) * (h - low), Math.cos(t) * (d / 2)];
      const [[ya, za], [yb, zb]] = [at((i / n) * Math.PI), at(((i + 1) / n) * Math.PI)];
      pen.quad([-w / 2, ya, za], [w / 2, ya, za], [w / 2, yb, zb], [-w / 2, yb, zb], '#7a5638');
      for (const s of [-1, 1]) pen.tri([s * (w / 2), low, 0], s > 0 ? [w / 2, ya, za] : [-w / 2, yb, zb], s > 0 ? [w / 2, yb, zb] : [-w / 2, ya, za], '#7a5638');
    }
    pen.made();
    for (const s of [-1, 1]) near.box(s * w * 0.36, 0, 0, 0.06 * h * 2, low, d + 0.02, IRON, 't');
    near.box(0, low * 0.72, d / 2 + 0.012, h * 0.2, h * 0.24, 0.03, '#b08a3a', 'k');
  },
  /** A post and two boards that used to say something. */
  signpost(pen, near, { h }) {
    pen.box(0, 0, 0, h * 0.075, h, h * 0.075, OAK);
    const board = (y, turn, long) => {
      const q = pen.from(0, 0, turn, y);
      const [t, b] = [h * 0.022, h * 0.075];
      const p = [[-long * 0.3, -b], [long * 0.62, -b], [long * 0.78, 0], [long * 0.62, b], [-long * 0.3, b]];
      for (const s of [1, -1]) {
        const at = ([x, yy]) => [x, yy, s * (h * 0.04 + t)];
        const ring = s > 0 ? p : [...p].reverse();
        for (let i = 1; i < 4; i += 1) q.tri(at(ring[0]), at(ring[i]), at(ring[i + 1]), '#b08a5e');
      }
      for (let i = 0; i < 5; i += 1) {
        const [a, c] = [p[i], p[(i + 1) % 5]];
        const z = h * 0.04 + t;
        q.quad([a[0], a[1], -z], [c[0], c[1], -z], [c[0], c[1], z], [a[0], a[1], z], '#b08a5e');
      }
    };
    board(h * 0.84, 0.15, h * 0.42);
    board(h * 0.62, 0.15 + Math.PI * 0.86, h * 0.36);
  },
  /** One that was felled, and has lain. */
  log(pen, near, { h = 0.34 }) {
    const [r, l] = [h * 0.5, h * 3.1];
    const sides = pen.blocks.grained ? 13 : 7;
    const at = (t, x, k = 1) => [x, r + Math.sin(t) * r * k, Math.cos(t) * r * k];
    for (let i = 0; i < sides; i += 1) {
      const [a, b] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
      pen.quad(at(a, -l / 2), at(a, l / 2, 0.92), at(b, l / 2, 0.92), at(b, -l / 2), BOLE);
      pen.tri([l / 2, r, 0], at(b, l / 2, 0.92), at(a, l / 2, 0.92), HEART).tri([-l / 2, r, 0], at(a, -l / 2), at(b, -l / 2), HEART);
    }
    tube(near, [l * 0.18, r * 1.7, 0], [l * 0.3, r * 2.7, r * 0.6], r * 0.2, BOLE, 6);
  },
  /** And what it was felled from, with its roots. */
  stump(pen, near, { h = 0.4 }) {
    const r = h * 0.58;
    const sides = pen.blocks.grained ? 14 : 8;
    pen.drum(0, 0, 0, r * 1.32, r * 1.04, h * 0.3, BOLE, sides, false).drum(0, h * 0.3, 0, r * 1.04, r, h * 0.7, BOLE, sides, false);
    pen.drum(0, h - 0.004, 0, r, r, 0.004, HEART, sides);
    for (let i = 0; i < 5; i += 1) { const a = i * 1.27 + 0.4; tube(pen, [Math.cos(a) * r * 0.8, h * 0.2, Math.sin(a) * r * 0.8], [Math.cos(a) * r * 1.9, -0.05, Math.sin(a) * r * 1.9], r * 0.2, BOLE, 5); }
  },
  rock(pen, near, { h = 0.5, seed = 1 }) {
    const hex = ['#a5a196', '#96938a', '#b1aa9b'][Math.abs(seed) % 3];
    pen.ball(0, h * 0.34, 0, h * 0.86, h * 0.66, h * 0.66, hex, 0.2, seed);
    pen.ball(h * 0.55, h * 0.12, h * 0.3, h * 0.44, h * 0.34, h * 0.4, hex, 0.24, seed + 4);
  },
};
/** Those of them one can step over. */
const LOW = new Set(['log', 'stump', 'rock']);

/* -------------------------------------------------------------------- */
/* All of it                                                              */
/* -------------------------------------------------------------------- */

/** `street`: the High Street's plots, { key, x, z, yaw, w, d, h }, the front of
    each at (x, z). `houses`: { id, kind, x, z, yaw, w, d }. `stalls` and
    `things`: { id, x, z, yaw, h }. `grounds`: ground that is worn or made up,
    { ring, hex }. `police`: where their cars stand. `roads` and `next`: see
    land.js. `heightAt`: how high the ground is. */
export async function buildCountry({ look, street, houses, stalls = [], things = [], fences = [], grounds = [], police = [], roads = [], next, heightAt, rest = () => {} }) {
  const blocks = new Blocks();
  const boxes = [];
  const wares = blocks.grained ? buildWares() : null;
  blocks.wares = wares;

  /** What was drawn by `draw`, below the height of a head, is what is in the
      way: so nobody has to keep a second set of numbers right. */
  function standing(id, model, draw, { base = 0, within = null } = {}) {
    const was = new Map();
    for (const [k, layers] of blocks.parts) for (const [l, p] of layers) was.set(`${k}/${l}`, p.n);
    draw();
    const box = { id, model, minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, minY: Infinity, maxY: -Infinity };
    for (const [k, layers] of blocks.parts) {
      for (const [l, p] of layers) {
        if (l === 'near') continue;
        for (let i = (was.get(`${k}/${l}`) ?? 0) * 9; i < p.n * 9; i += 3) {
          const [x, y, z] = [p.pos[i], p.pos[i + 1], p.pos[i + 2]];
          box.maxY = Math.max(box.maxY, y); box.minY = Math.min(box.minY, y);
          if (y > base + 1.7) continue;
          box.minX = Math.min(box.minX, x); box.maxX = Math.max(box.maxX, x);
          box.minZ = Math.min(box.minZ, z); box.maxZ = Math.max(box.maxZ, z);
        }
      }
    }
    if (within) Object.assign(box, within(box));
    boxes.push(box);
    return box;
  }
  /** The lie of the ground under something: the most of it, and the least. */
  const lie = (x, z, w, d) => {
    let [lo, hi] = [Infinity, -Infinity];
    for (let i = 0; i <= 6; i += 1) for (let j = 0; j <= 6; j += 1) { const y = heightAt(x + w * (i / 6 - 0.5), z + d * (j / 6 - 0.5)); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    return { lo, hi };
  };
  const nobody = { box() { return {}; }, wall() {}, post() {} };

  for (const s of street) {
    await rest();
    const roll = dice(s.key.length * 97 + 5);
    const pen = blocks.at(s.x, s.z, s.yaw).on('solid');
    const near = blocks.at(s.x, s.z, s.yaw).on('near');
    const o = STREET[s.key]({ w: s.w, d: s.d, h: s.h });
    standing(s.id, s.key, () => { townHouse(pen, near, roll, o); if (o.loft) loft(pen, near, s.h); }, { within: s.box });
  }

  for (const h of houses) {
    await rest();
    const turned = Math.abs(Math.sin(h.yaw)) > 0.5;
    const { lo, hi } = lie(h.x, h.z, turned ? h.d : h.w, turned ? h.w : h.d);
    const y = Math.max(0, hi - 0.05);
    const roll = dice(h.seed ?? 7);
    const pen = blocks.at(h.x, h.z, h.yaw, y).on('solid');
    const near = blocks.at(h.x, h.z, h.yaw, y).on('near');
    standing(h.id, h.kind, () => {
      if (h.kind === 'villa') villa(pen, near, roll, { ...h, deep: y - lo + 0.4 });
      else {
        // On stone, down to wherever the ground is.
        if (hi - lo > 0.04) pen.made('rubble').box(0, lo - y - 0.3, 0, h.w + 0.3, y - lo + 0.32, h.d + 0.3, '#a8a194').made();
        const { built } = { oda, twoStorey, cottage }[h.kind](pen, near, nobody, roll, h);
        if (blocks.grained) fitOut(pen, near, (h.seed ?? 7) * 131 + 17, built);
      }
    }, { base: y });
  }

  for (const s of stalls) {
    await rest();
    const { lo, hi: y } = lie(s.x, s.z, 2.6, 1.9);
    const pen = blocks.at(s.x, s.z, s.yaw, y);
    const near = blocks.at(s.x, s.z, s.yaw, y).on('near');
    const from = wares?.places.length ?? 0;
    standing(s.id, 'stall', () => {
      stall(pen, near, nobody, [], dice(s.seed ?? 3), true);
      // Its feet are packed up level, where the ground is not.
      if (y - lo > 0.02) for (const u of [-1, 1]) for (const [x, v, w, d] of [[1.1, 0, 0.16, 0.86], [1.3, 0.72, 0.14, 0.14], [1.3, -0.85, 0.14, 0.14]]) pen.box(u * x, lo - y - 0.05, v, w, y - lo + 0.05, d, '#8d8578', 't');
    }, { base: y });
    for (const p of wares?.places.slice(from) ?? []) { p.mesh.position.y = y; p.mesh.updateMatrix(); }
  }

  things.forEach((t, i) => {
    const y = heightAt(t.x, t.z);
    const pen = blocks.at(t.x, t.z, t.yaw ?? 0, y).on('solid');
    const near = blocks.at(t.x, t.z, t.yaw ?? 0, y).on('near');
    const draw = () => SMALL[t.id](pen, near, { seed: i * 3 + 1, ...t });
    if (LOW.has(t.id) && (t.h ?? 0) < 0.6) draw(); else standing(t.id, t.id, draw, { base: y });
  });

  for (const c of police) {
    const near = blocks.at(c.x, c.z, c.yaw).on('near');
    lampBar(near);
    const { wide, long, high } = KINDS.saloon;
    boxes.push({ id: 'police-car', model: 'saloon', minX: c.x - wide, maxX: c.x + wide, minZ: c.z - long, maxZ: c.z + long, minY: 0, maxY: high });
  }

  for (const f of fences) {
    f.points.slice(1).forEach(([x, z], i) => {
      const [px, pz] = f.points[i];
      const y = (heightAt(px, pz) + heightAt(x, z)) / 2;
      const q = blocks.at(px, pz, 0, y).on('solid');
      railFence(q, nobody, 0, 0, x - px, z - pz, f.hex ?? '#8d6b48');
    });
  }

  await layRoads(blocks, roads, { heightAt, next, rest });
  for (const g of grounds) {
    blocks.snow = 0.8;
    blocks.flat('ground', ...g.ring, g.y ?? 0.01, g.hex);
    blocks.frayed('ground', g.ring, g.y ?? 0.01, g.hex, g.fray ?? 0.4);
  }

  await rest(true);
  const group = blocks.build(look.materials, (mesh, layer) => {
    mesh.receiveShadow = true;
    mesh.castShadow = layer === 'solid';
    mesh.customDepthMaterial = look.shade;
  });
  group.name = 'country';
  if (wares) group.add(wares.group);
  group.traverse((o) => { for (const m of [o.material ?? []].flat()) m.toneMapped = false; });
  return {
    group, boxes, blocks, wares,
    /** Only as much of it as can be seen from here. */
    look(camera, far, thin, season) {
      blocks.cull(camera.position, far, { near: far * 0.48 }, thin);
      wares?.sort(camera, season);
    },
    triangles: () => blocks.triangles(),
  };
}
