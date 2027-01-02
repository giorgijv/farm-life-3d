/* nino7.js — number 7, St. Nino Street: the farm's place in Khoni.
 *
 * It is built from one street photograph, so what is here is what can be seen
 * from the road: a low mossy wall of field stones with a grass verge outside
 * it; a white iron gate for the car and a narrow one beside it for people, on
 * white posts with knobs on; a short asphalt drive; one great broad-leaved tree
 * to the left of it and a tall palm, still wearing its dead leaves, to the
 * right; and behind them a plastered house of one floor over a low one, with a
 * rusted red tin roof, a stair up the outside of it between curling white
 * railings, and a small carved gable of its own over a pair of pink doors.
 *
 * What cannot be seen in the photograph was drawn by hand, and plot.js has it.
 *
 * Everything is in the plot's own frame: x along the street, to the right as
 * the house is looked at, and z towards the street. It is written into the
 * town's own blocks (blocks.js), so standing still it costs nothing that the
 * rest of the street does not. The gates are not, because they open.
 */
import * as THREE from 'three';
import { Blocks, KIND } from './blocks.js';
import { madeOf } from './surfaces.js';
import { dice, standing, glazing, vines, LEAF } from './khonihomes.js';
import { BULBS } from './farmyard.js';
import { HOUSE, LOT, PLAN, STAIR_END, STAIR_OUT, SUNK, cutBack, doorSteps, facingTown, houseToTown, lotToTown, pits, porchAt, stairAt, stairBy, townToHouse, townToLot, wayOut } from './plot.js';
import { GROUND } from './legs.js';
import { WHEN, crown } from './trees.js';
import { SPRIGS } from './sprigs.js';

export { LOT, PLAN, lotToTown, townToLot };

const HW = LOT.w / 2;
const HD = LOT.d / 2;

const PLASTER = '#d6cdbb';
const PLASTER_LOW = '#b3aa99';
const TIN = '#9d4b36';
const WHITE = '#f1f1ec';
const PINK = '#c9998c';
const PINK_DARK = '#b38276';
const STONES = ['#a19d8f', '#b3ac9b', '#8f8d82', '#bdb3a0', '#a89a88', '#7f7f76', '#c4b8a2'];
const MOSS = ['#6f8347', '#7f9150', '#5e7340'];
madeOf('plaster', PLASTER, PLASTER_LOW, '#d9d1c1', '#ddd6c8');
madeOf('concrete', '#9b9484', '#a39c8c', '#bdb4a2', '#bcb3a1', '#6f6b5f', '#a9a294', '#c4bdad', '#b8b1a2', '#9b9384', '#8d8c86');
madeOf('iron', TIN, '#7e3b2b', '#a8573c', '#8a4230', '#b5694a', '#93503b', PINK, PINK_DARK, '#dfe3e0', '#d8dcd9', '#cfd3cf', '#e6eae7', '#8f8f8a');
madeOf('painted', WHITE);
madeOf('rock', STONES, '#aaa28f', '#9c9686');
madeOf('leaf', MOSS);
madeOf('wood', '#6f5a45', '#7d6650', '#86705a');
madeOf('brick', '#a5644c');
madeOf('bark', '#7d6b57', '#75624f', '#6f5c47', '#74624f', '#6d5a45', '#77664d', '#7a664c', '#86725a', '#8d7a5c', '#7b6a50', '#a08c69', '#6b5b45', '#b09a72');
madeOf('grass', '#83b356', '#93a75a');
madeOf('earth', '#a39c74', '#b7ad92', '#b0a688');
madeOf('gravel', '#a49a78');
madeOf('asphalt', '#62605e');

/* -------------------------------------------------------------------- */
/* The wall                                                              */
/* -------------------------------------------------------------------- */

/* Field stones laid as they came. The wall is one long box the colour of what
   is between them, and each stone is a face standing a little proud of it, on
   both sides; the top is capped with rougher ones, and moss. */
function stoneWall(pen, near, solids, xa, za, xb, zb, h, seed) {
  const l = Math.hypot(xb - xa, zb - za);
  const turn = Math.atan2(-(zb - za), xb - xa);
  const roll = dice(seed);
  const T = 0.42;
  const body = pen.from((xa + xb) / 2, (za + zb) / 2, turn);
  const face = near.from((xa + xb) / 2, (za + zb) / 2, turn);
  body.box(0, 0, 0, l, h, T, '#6f6b5f');
  for (const side of ['f', 'k']) {
    // Coarser on the garden's side, where there is grass up against it.
    const big = side === 'f' ? 1 : 1.5;
    for (let y = 0.02; y < h - 0.1;) {
      const rh = Math.min(h - y, roll.range(0.17, 0.27) * big);
      for (let x = -l / 2; x < l / 2 - 0.1;) {
        const sw = Math.min(l / 2 - x, roll.range(0.24, 0.62) * big);
        const out = roll.range(0.012, 0.05);
        const damp = y < 0.3 ? 0.86 : 1;
        face.tone(damp * roll.range(0.9, 1.1));
        // Moss in patches, and more of it near the top where the rain sits.
        const damped = 0.07 + 0.2 * Math.max(0, Math.sin(x * 0.9 + seed)) * (y / h);
        const hex = roll.chance(damped) ? roll.pick(MOSS) : roll.pick(STONES);
        /* Six sides to most of them, no corner where a mason would have it,
           and a course that wanders up and down. */
        const j = (k = 0.04) => roll.range(-k, k);
        const lift = Math.sin(x * 1.7 + y * 9 + seed) * 0.035;
        const [a, b] = [x + 0.015, x + sw - 0.015];
        const [c, d] = [Math.max(0, y + lift + 0.01), Math.min(h, y + rh + lift - 0.01)];
        const z = T / 2 + out;
        const m = (c + d) / 2;
        const p = [
          [a + sw * 0.16 + j(), c + j(0.02)], [b - sw * 0.16 + j(), c + j(0.02)], [b, m + j()],
          [b - sw * 0.16 + j(), d + j(0.02)], [a + sw * 0.16 + j(), d + j(0.02)], [a, m + j()],
        ].map(([u, v]) => (side === 'f' ? [u, v, z] : [-u, v, -z]));
        if (side === 'f') face.quad(p[0], p[1], p[2], p[5], hex).quad(p[5], p[2], p[3], p[4], hex);
        else face.quad(p[0], p[1], p[3], p[4], hex);
        x += sw;
      }
      y += rh;
    }
  }
  for (let x = -l / 2; x < l / 2 - 0.05;) {
    const sw = Math.min(l / 2 - x, roll.range(0.4, 0.85));
    const up = roll.range(0.05, 0.14);
    body.tone(roll.range(0.92, 1.08)).box(x + sw / 2, h, 0, sw - 0.03, up, T + 0.06, roll.pick(STONES));
    if (roll.chance(0.55)) face.tone(1).ball(x + sw / 2, h + up, roll.range(-0.1, 0.12), sw * 0.42, 0.05, 0.17, roll.pick(MOSS), 0.3, seed + x);
    x += sw;
  }
  body.tone(1);
  face.tone(1);
  solids.wall(...pen.world(xa, za), ...pen.world(xb, zb), T, h + 0.1);
}

/* -------------------------------------------------------------------- */
/* White iron                                                            */
/* -------------------------------------------------------------------- */

/** A strip from `a` to `b`, both sides of it, in the plane z = `z`. */
function strip(pen, a, b, t, z, hex) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [nx, ny] = [(-(b[1] - a[1]) / l) * (t / 2), ((b[0] - a[0]) / l) * (t / 2)];
  const p = [[a[0] - nx, a[1] - ny, z], [b[0] - nx, b[1] - ny, z], [b[0] + nx, b[1] + ny, z], [a[0] + nx, a[1] + ny, z]];
  pen.quad(...p, hex);
  pen.quad(p[3], p[2], p[1], p[0], hex);
}
/** Part of a ring: `from` and `to` in turns, `n` straight pieces. */
function curl(pen, x, y, r, from, to, z, hex, t = 0.028, n = 6) {
  let last = null;
  for (let i = 0; i <= n; i += 1) {
    const a = (from + ((to - from) * i) / n) * Math.PI * 2;
    const p = [x + Math.cos(a) * r, y + Math.sin(a) * r];
    if (last) strip(pen, last, p, t, z, hex);
    last = p;
  }
}

/* The number, white on blue: it goes with the gate it is on. */
function seven(pen, x, y) {
  pen.box(x, y - 0.13, 0.05, 0.34, 0.26, 0.02, '#2a56a5', 'B');
  strip(pen, [x - 0.07, y + 0.07], [x + 0.075, y + 0.07], 0.035, 0.065, '#ffffff');
  strip(pen, [x + 0.065, y + 0.08], [x - 0.02, y - 0.08], 0.035, 0.066, '#ffffff');
}

/* One leaf of a gate, hung at x = 0 and reaching to x = `w`: close bars at the
   bottom, every other one going on up through a band of scrolls to a spear. */
function gateLeaf(pen, w, h) {
  const z = 0;
  const [low, mid, top] = [0.1, h * 0.44, h * 0.8];
  for (const y of [low, mid, top]) pen.box(w / 2, y, 0, w, 0.045, 0.045, WHITE, 'B');
  for (const x of [0.03, w - 0.03]) pen.box(x, low - 0.04, 0, 0.05, h * 0.86, 0.05, WHITE);
  const n = Math.max(4, Math.round(w / 0.125));
  for (let i = 1; i < n; i += 1) {
    const x = (w * i) / n;
    const tall = i % 2 === 0;
    strip(pen, [x, low], [x, tall ? h * 0.93 : mid], 0.022, z, WHITE);
    if (!tall) continue;
    // The spear, and the two scrolls that hold it.
    pen.drum(x, h * 0.93, 0, 0.035, 0, 0.11, WHITE, 4);
    const r = Math.min(0.075, w / n * 0.62);
    const y = (mid + top) / 2;
    for (const s of [-1, 1]) {
      curl(pen, x + s * r, y + r * 1.05, r, s > 0 ? 0.5 : 0, s > 0 ? -0.2 : 0.7, z, WHITE, 0.02, 4);
      curl(pen, x + s * r, y - r * 1.05, r, s > 0 ? 0.5 : 0, s > 0 ? 1.2 : -0.7, z, WHITE, 0.02, 4);
    }
  }
}

/** A white post with a turned knob on it. */
function gatePost(pen, solids, x, z, h) {
  pen.drum(x, 0, z, 0.115, 0.1, h, WHITE, 8);
  pen.drum(x, h, z, 0.15, 0.13, 0.06, WHITE, 8);
  pen.ball(x, h + 0.16, z, 0.1, 0.11, 0.1, WHITE);
  pen.drum(x, h + 0.24, z, 0.045, 0, 0.14, WHITE, 5);
  solids.post(...pen.world(x, z), 0.14, h);
}

/* -------------------------------------------------------------------- */
/* The house                                                             */
/* -------------------------------------------------------------------- */

/* A row of sawn teeth hanging from (xa, y) to (xb, y), which is what the
   eaves here are finished with; `lean` lets it run up a gable. */
function fretwork(pen, xa, ya, xb, yb, z, deep, step, hex) {
  const n = Math.max(1, Math.round(Math.hypot(xb - xa, yb - ya) / step));
  for (let i = 0; i < n; i += 1) {
    const at = (f) => [xa + (xb - xa) * f, ya + (yb - ya) * f];
    const [ax, ay] = at(i / n);
    const [bx, by] = at((i + 1) / n);
    const [mx, my] = [(ax + bx) / 2, (ay + by) / 2 - deep];
    pen.tri([ax, ay, z], [mx, my, z], [bx, by, z], hex);
    pen.tri([bx, by, z], [mx, my, z], [ax, ay, z], hex);
  }
}

const FLOOR = GROUND - SUNK; // of what is sunk before the half cellar's doors, and what is built there goes down further
const DEEP = FLOOR - 0.05;
const PARAPET = 0.5;

/** White iron along a landing, from corner to corner, and as high as one leans on. */
function guard(pen, near, corners, h, top = 0.88) {
  corners.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = corners[i]; const long = Math.hypot(x1 - x0, z1 - z0); const turn = Math.atan2(z0 - z1, x1 - x0);
    const [rail, bars] = [pen, near].map((p) => p.from(x0, z0, turn));
    strip(rail, [0, h + top], [long, h + top], 0.055, 0, WHITE);
    for (const u of i ? [long] : [0, long]) rail.box(u, h, 0, 0.05, top + 0.03, 0.05, WHITE);
    const m = Math.max(1, Math.round(long / 0.15));
    for (let k = 1; k < m; k += 1) {
      const u = (long * k) / m;
      strip(bars, [u, h + 0.03], [u, h + top], 0.02, 0, WHITE);
      if (k % 5 === 3) curl(bars, u + 0.07, h + top * 0.55, 0.11, 0, 1, 0.012, WHITE, 0.022, 8);
    }
  });
}

/* Under a landing, the half of a balcony that the half cellar has: a floor two steps
   down, a low wall round it to look over with what holds up the landing on that, and an
   opening. `at` turns a place in the house's own plan into the pen's. */
function halfBalcony(pen, near, { area, step, way }, { walls, posts, pots, h }, at) {
  const slab = ([a, b, c, d], y, hex) => { pen.blocks.snow = 0; pen.blocks.flat('ground', ...[[a, c], [b, c], [b, d], [a, d]].map((p) => pen.world(...at(...p))), y, hex); };
  const block = ([a, b, c, d], y, top, hex, open = '') => { const [x, z] = at((a + b) / 2, (c + d) / 2); pen.box(x, y, z, b - a, top - y, d - c, hex, open); };
  slab(area, FLOOR, '#a9a294');
  block(step, DEEP, FLOOR + SUNK / 2, '#b8b1a2', 't'); slab(step, FLOOR + SUNK / 2, '#c4bdad');
  // Kerbs, where the ground is cut: past the step, and beside it.
  const [a, b, c, d] = step;
  for (const k of way[1] ? [[a - 0.12, b, d, d + 0.12], [a - 0.12, a, c, d]] : [[b, b + 0.12, c - 0.12, d], [a, b, c - 0.12, c]]) block(k, DEEP, GROUND, '#a9a294');
  for (const [u0, v0, u1, v1] of walls) {
    const [p, q] = [at(u0, v0), at(u1, v1)];
    pen.bar(...p, ...q, DEEP, PARAPET - DEEP, 0.12, '#b3aa99').bar(...p, ...q, PARAPET, 0.06, 0.2, '#c4bdad');
  }
  for (const [u, v] of posts) {
    const [x, z] = at(u, v); const from = PARAPET + 0.06;
    pen.box(x, from, z, 0.1, h - 0.14 - from, 0.1, WHITE, 't').box(x, from, z, 0.15, 0.1, 0.15, WHITE).box(x, h - 0.26, z, 0.17, 0.12, 0.17, WHITE, 't');
  }
  // Geraniums in pots.
  pots.forEach(([u, v], i) => {
    const [x, z] = at(u, v); const y = PARAPET + 0.06;
    const r = dice(i * 7 + 31); const red = i % 2 ? '#d8344a' : '#e8607a';
    near.drum(x, y, z, 0.065, 0.095, 0.16, '#b5694a', 8).drum(x, y + 0.14, z, 0.105, 0.105, 0.035, '#a85f42', 8);
    leafage(near, x, y + 0.25, z, 0.11, 0.08, 0.11, 16, 0.12, ['#4f8038', '#5d8b3e', '#6f9b46'], r, KIND.leaf(0.3));
    near.of(KIND.blooms());
    for (let k = 0; k < 6; k += 1) gem(near, x + Math.cos(k * 2.4) * (0.03 + k * 0.018), y + 0.39 - k * 0.017, z + Math.sin(k * 2.4) * (0.03 + k * 0.018), 0.036, red, false);
    near.of(1);
  });
}

/* The stair out in front, and the railing down each side of it: three bows of
   iron from the door to the ground, with a scroll in every one. Its landing goes
   on to the left as a balcony, from `a` to `b`, and is hollow below that. */
function stair(pen, near, x, z, { w, deck, run, n }, h, [a, b]) {
  const [left, right] = [x - w / 2, x + w / 2];
  pen.box((left + b) / 2, DEEP, z + deck / 2, b - left, h - DEEP, deck, '#a9a294');
  pen.box((a + left) / 2, h - 0.14, z + deck / 2, left - a, 0.14, deck, '#a9a294', 'B');
  pen.box((a + b) / 2, h, z + deck / 2, b - a + 0.06, 0.05, deck + 0.05, '#c4bdad', 'B');
  for (let i = 0; i < n - 1; i += 1) {
    const y = GROUND + (HOUSE.up - GROUND) * (1 - (i + 1) / n); // each as high as the next, and the last on to what lies on the landing
    const from = i < 2 ? DEEP : 0;
    pen.tone(i % 2 ? 0.97 : 1.03).box(x, from, z + deck + i * run + run / 2, w, y - from, run, '#b8b1a2', 'k');
  }
  pen.tone(1);
  const edge = z + deck - 0.05;
  guard(pen, near, [[a + 0.05, z], [a + 0.05, edge], [left + 0.05, edge]], h);
  guard(pen, near, [[b - 0.05, z], [b - 0.05, edge], [right - 0.05, edge]], h);
  fretwork(near, a, h - 0.12, left, h - 0.12, z + deck + 0.01, 0.12, 0.16, '#e6eae7');
  const out = deck + (n - 1) * run;
  for (const s of [-1, 1]) {
    // Square to the front, so it is drawn in a frame turned to look sideways.
    const rail = near.from(x + s * (w / 2 - 0.05), z, -Math.PI / 2);
    const bar = pen.from(x + s * (w / 2 - 0.05), z, -Math.PI / 2);
    const top = 0.86;
    // From the landing down in a bow, and out flat at the bottom in a curl.
    const pts = [[deck - 0.05, h + top], [deck, h + top]];
    for (let i = 1; i <= 7; i += 1) {
      const f = i / 7;
      pts.push([deck + (out - deck) * f, h + top - (h - 0.12) * (f * 0.72 + 0.28 * f * f * (3 - 2 * f))]);
    }
    for (let i = 1; i < pts.length; i += 1) {
      strip(bar, pts[i - 1], pts[i], 0.055, 0, WHITE);
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const foot = (u) => (u <= deck ? h : Math.max(0, h - ((u - deck) / (out - deck)) * h));
      const m = Math.max(1, Math.round((bx - ax) / 0.16));
      for (let k = 0; k < m; k += 1) {
        const f = (k + 0.5) / m;
        const u = ax + (bx - ax) * f;
        strip(rail, [u, foot(u) + 0.03], [u, ay + (by - ay) * f], 0.02, 0, WHITE);
      }
      if (i % 2 === 0) {
        const u = (ax + bx) / 2;
        curl(rail, u, (foot(u) + (ay + by) / 2) / 2 + 0.05, 0.14, 0, 1, 0.012, WHITE, 0.024, 8);
      }
    }
    curl(bar, out + 0.03, 0.12 + top - 0.13, 0.13, 0.25, -0.55, 0, WHITE, 0.05, 7);
    bar.box(out - 0.02, 0, 0, 0.07, top + 0.02, 0.07, WHITE);
  }
  return out;
}

/* The one behind: a landing on two posts, with the cellar's door under it, and
   down along the wall from there. */
function backStair(pen, near, half, { u0, u1, w, run, n }, h) {
  const z = -half - w / 2;
  const edge = -half - w + 0.06;
  pen.box((u0 + u1) / 2, h - 0.14, z, u1 - u0, 0.14, w, '#a9a294', 'B');
  pen.box((u0 + u1) / 2, h, z, u1 - u0 + 0.04, 0.05, w + 0.04, '#c4bdad', 'B');
  for (let i = 0; i < n - 1; i += 1) {
    const y = GROUND + (HOUSE.up - GROUND) * (1 - (i + 1) / n); const from = i ? 0 : DEEP;
    pen.tone(i % 2 ? 0.97 : 1.03).box(u0 - i * run - run / 2, from, z, run, y - from, w, '#b8b1a2', 'f');
  }
  pen.tone(1);
  // Its iron: round the landing, and down with a bar to every tread, and a scroll between every two.
  guard(pen, near, [[u1 - 0.05, -half], [u1 - 0.05, edge], [u0, edge]], h);
  fretwork(near.from(0, 0, Math.PI), -u1, h - 0.12, -u0, h - 0.12, half + w + 0.01, 0.12, 0.16, '#e6eae7');
  const end = u0 - (n - 1) * run;
  const top = 0.88;
  const on = (u) => (u >= u0 ? h : h * Math.max(0, (u - end) / (u0 - end)));
  const face = pen.from(0, edge);
  const bars = near.from(0, edge);
  strip(face, [end + 0.05, on(end + 0.05) + top], [u0, h + top], 0.055, 0, WHITE);
  face.box(end + 0.05, on(end + 0.05), 0, 0.05, top + 0.03, 0.05, WHITE);
  const m = Math.round((u0 - end) / 0.15);
  for (let i = 1; i < m; i += 1) {
    const u = end + ((u0 - end) * i) / m;
    strip(bars, [u, on(u) + 0.03], [u, on(u) + top], 0.02, 0, WHITE);
    if (i % 5 === 3) curl(bars, u + 0.07, on(u) + top * 0.55, 0.11, 0, 1, 0.012, WHITE, 0.022, 8);
  }
  /* The lean-to over the door, on two brackets. */
  const [a, b, y, out] = [3.5 - 0.78, 3.5 + 0.78, h + 2.62, 1.02];
  pen.quad([b, y - 0.24, -half - out], [a, y - 0.24, -half - out], [a, y, -half], [b, y, -half], TIN);
  pen.quad([a, y - 0.27, -half - out], [b, y - 0.27, -half - out], [b, y - 0.03, -half], [a, y - 0.03, -half], '#cfd3cf');
  fretwork(near.from(0, 0, Math.PI), -b, y - 0.24, -a, y - 0.24, half + out, 0.13, 0.16, '#e6eae7');
  for (const u of [a + 0.06, b - 0.06]) {
    const k = pen.from(u, 0, -Math.PI / 2);
    strip(k, [-half - 0.85, y - 0.22], [-half, y - 0.75], 0.05, 0, WHITE);
  }
}

function house(pen, near, solids, views) {
  const { w, d, low, high } = PLAN.house;
  const [mu, mv] = HOUSE.mid; // it is built from there
  /** How far along a wall something is, as counted by whoever looks at it. */
  const on = (side, along) => ('kr'.includes(side) ? -1 : 1) * (along - ('kf'.includes(side) ? mu : mv));
  const top = low + high;
  const roll = dice(77);
  const body = { w, d, x: 0, z: 0 };
  pen.box(0, DEEP, 0, w, low - DEEP, d, PLASTER_LOW, 't');
  pen.box(0, low, 0, w, high, d, PLASTER, 't');
  // The course between the two floors, and the corners picked out.
  pen.box(0, low - 0.09, 0, w + 0.12, 0.16, d + 0.12, '#d9d1c1', 'B');
  for (const x of [-1, 1]) for (const z of [-1, 1]) pen.box(x * (w / 2 - 0.12), low + 0.07, z * (d / 2 - 0.12), 0.36, high - 0.1, 0.36, '#ddd6c8', 't');
  /* Where the damp has got at the plaster: it is an old house. */
  for (const [side, u, y, pw, ph, hex] of [
    ['r', -1.6, 0.05, 1.7, 0.7, '#9b9484'], ['r', 1.5, 0.3, 0.9, 0.5, '#a39c8c'], ['r', 0.5, 3.2, 0.8, 1.1, '#bdb4a2'],
    ['f', -3.4, 0.05, 1.2, 0.6, '#9b9484'], ['l', 0.6, 0.05, 2.1, 0.65, '#9b9484'], ['k', -1.2, 0.05, 2.6, 0.6, '#9b9484'],
    ['r', -2.6, 2.0, 0.5, 1.6, '#bcb3a1'], ['l', -1.9, 2.3, 0.7, 1.3, '#bdb4a2'],
  ]) near.panel(side, w, d, u, y, pw, ph, 0.012, hex);

  /* Up at the top of the stair: a pair of pink doors with a light over them,
     and beside them a window nearly as tall as they are. */
  const door = on('f', PLAN.door);
  const sill = low + 0.05;
  pen.panel('f', w, d, door, sill, 1.72, 2.36, 0.03, WHITE);
  for (const s of [-1, 1]) {
    pen.panel('f', w, d, door + s * 0.37, sill + 0.02, 0.7, 1.86, 0.06, PINK);
    for (const [y, ph] of [[0.14, 0.42], [0.66, 1.08]]) near.panel('f', w, d, door + s * 0.37, sill + y, 0.46, ph, 0.075, PINK_DARK);
    for (const [y, ph] of [[0.2, 0.3], [0.74, 0.92]]) near.panel('f', w, d, door + s * 0.37, sill + y, 0.32, ph, 0.085, PINK);
    pen.of(KIND.glass(0.12)).panel('f', w, d, door + s * 0.37, sill + 1.95, 0.66, 0.32, 0.06, '#5f7a8a').of(1);
  }
  near.box(door + 0.07, sill + 0.92, d / 2 + 0.1, 0.04, 0.12, 0.04, '#5b5148');
  glazing(pen, body, 'f', door - 1.95, sill + 0.35, 0.95, 1.9, WHITE, roll, 3);
  glazing(pen, body, 'f', on('f', -2.95), sill + 0.35, 0.95, 1.9, WHITE, roll, 3);
  for (const [s, along] of HOUSE.panes) glazing(pen, body, s, on(s, along), sill + 0.55, 0.95, 1.5, WHITE, roll);
  /* Below, the half cellar: a plank door under the balcony in front and another
     under the one behind, and low windows with bars in them, up under its ceiling. */
  const planks = (side, u, high = 1.9) => {
    pen.panel(side, w, d, u, FLOOR, 1.12, high + 0.1, 0.03, '#6f5a45');
    for (let i = 0; i < 4; i += 1) near.panel(side, w, d, u - 0.36 + i * 0.24, FLOOR + 0.03, 0.22, high, 0.045, i % 2 ? '#7d6650' : '#86705a');
    for (const y of [0.35, high - 0.35]) near.panel(side, w, d, u, FLOOR + y, 0.94, 0.09, 0.058, '#4f4238');
    near.panel(side, w, d, u + 0.36, FLOOR + 0.92, 0.04, 0.15, 0.08, '#3c3530');
  };
  planks('f', on('f', HOUSE.doors.cellar.u));
  planks('k', on('k', HOUSE.doors.under.u));
  for (const [s, along] of HOUSE.slits) {
    const u = on(s, along);
    pen.panel(s, w, d, u, 0.86, 0.86, 0.6, 0.02, '#d9d1c1');
    pen.of(KIND.glass(0.2)).panel(s, w, d, u, 0.93, 0.72, 0.46, 0.035, '#46545c').of(1);
    for (const i of [-1, 0, 1]) near.panel(s, w, d, u + i * 0.2, 0.93, 0.025, 0.46, 0.06, '#4b4a48');
  }

  /* Behind, at the other end of the hall, the way out to the grapes: a door with
     glass in the top half, at the head of a stair along the wall, and a lean-to
     of tin over it. */
  const { back } = HOUSE.stairs;
  const [u0, u1, end] = [back.u0, back.u1, STAIR_END].map((u) => u - mu);
  const behind = on('k', HOUSE.doors.back.u);
  pen.panel('k', w, d, behind, sill, 1.12, 2.22, 0.03, WHITE);
  pen.panel('k', w, d, behind, sill + 0.02, 0.9, 2.06, 0.055, '#8f6f52');
  for (const s of [-1, 1]) near.panel('k', w, d, behind + s * 0.21, sill + 0.14, 0.32, 0.72, 0.068, '#7b5d43');
  pen.of(KIND.glass(0.3)).panel('k', w, d, behind, sill + 1.02, 0.7, 0.92, 0.068, '#5f7a8a').of(1);
  for (const u of [-0.12, 0.12]) near.panel('k', w, d, behind + u, sill + 1.02, 0.03, 0.92, 0.075, '#8f6f52');
  near.panel('k', w, d, behind - 0.38, sill + 0.9, 0.04, 0.14, 0.09, '#5b5148');
  backStair(pen, near, d / 2, { ...back, u0, u1 }, low);

  /* The roof: rusted red tin in sheets, no two of them gone the same way. */
  const rise = 1.65;
  const [rw, rd] = [w + 0.95, d + 0.95];
  const ridge = w - d + 1.2;
  pen.roof(0, top, 0, rw, rd, rise, ridge, TIN, TIN, 0.1);
  // Where it has gone, patch over patch, and the seams running up it.
  const e = top + 0.1;
  for (const s of [1, -1]) {
    for (let i = 0; i < 15; i += 1) {
      const u = -rw / 2 + 0.35 + (i * (rw - 0.7)) / 14;
      const full = Math.max(0, Math.min(1, (rw / 2 - Math.abs(u)) / (rw / 2 - ridge / 2)));
      const at = (x, f) => [s * x, e + (top + rise - e) * f + 0.02, s * (rd / 2) * (1 - f)];
      const edge = (f) => (f > full ? null : f);
      near.tone(roll.range(0.82, 0.96)).quad(at(u - 0.02, 0), at(u + 0.02, 0), at(u + 0.02, full), at(u - 0.02, full), '#7e3b2b');
      const f0 = roll.range(0, 0.5);
      const f1 = Math.min(full, f0 + roll.range(0.15, 0.4));
      if (edge(f0) === null || f1 <= f0 + 0.05 || u > rw / 2 - 1.3) continue;
      near.tone(roll.range(0.86, 1.22)).quad(at(u + 0.03, f0), at(u + 0.6, f0), at(u + 0.6, Math.min(f1, full - 0.06)), at(u + 0.03, f1), roll.pick(['#a8573c', '#8a4230', '#b5694a', '#93503b']));
    }
  }
  near.tone(1);
  // White teeth under the eaves, a little urn at each corner, and a stack.
  for (const [pn, half, deep] of [[near, rw / 2, rd / 2], [near.from(0, 0, Math.PI), rw / 2, rd / 2]]) fretwork(pn, -half + 0.05, top, half - 0.05, top, deep - 0.04, 0.17, 0.22, '#dfe3e0');
  for (const t of [Math.PI / 2, -Math.PI / 2]) fretwork(near.from(0, 0, t), -rd / 2 + 0.05, top, rd / 2 - 0.05, top, rw / 2 - 0.04, 0.17, 0.22, '#dfe3e0');
  for (const x of [-1, 1]) {
    pen.drum(x * (rw / 2 - 0.1), top + 0.06, rd / 2 - 0.1, 0.07, 0.1, 0.16, '#d8dcd9', 6);
    pen.drum(x * (rw / 2 - 0.1), top + 0.22, rd / 2 - 0.1, 0.1, 0, 0.22, '#d8dcd9', 6);
  }
  pen.box(-2.1, top + rise * 0.4, -1.2, 0.5, rise * 0.95, 0.5, '#a5644c');
  pen.box(-2.1, top + rise * 1.33, -1.2, 0.62, 0.08, 0.62, '#8d8c86', 'B');

  /* The gable over the door, carved, on two thin posts. */
  const porch = pen.from(door, d / 2);
  const lace = near.from(door, d / 2);
  const [pw, pd, py] = [2.35, 1.25, low + 2.62];
  const gable = 0.95;
  const roofed = (s) => {
    const a = [s * (pw / 2 + 0.12), py, 0]; const b = [s * (pw / 2 + 0.12), py, pd + 0.12];
    const c = [0, py + gable, pd + 0.12]; const f = [0, py + gable, 0];
    if (s > 0) porch.quad(b, a, f, c, TIN).quad(c, f, a, b, '#cfd3cf'); else porch.quad(a, b, c, f, TIN).quad(f, c, b, a, '#cfd3cf');
  };
  roofed(1);
  roofed(-1);
  for (const s of [-1, 1]) porch.box(s * (pw / 2 - 0.08), low + 0.05, pd - 0.16, 0.08, 2.6, 0.08, WHITE, 't');
  porch.box(0, py - 0.06, pd - 0.16, pw, 0.09, 0.07, WHITE, 'B');
  const face = pd + 0.13;
  for (const s of [-1, 1]) {
    strip(porch, [s * (pw / 2 + 0.14), py - 0.02], [0, py + gable], 0.1, face, '#e6eae7');
    fretwork(lace, s * (pw / 2 + 0.1), py, 0, py + gable - 0.04, face + 0.01, 0.17, 0.17, '#e6eae7');
    curl(lace, s * 0.42, py + 0.27, 0.17, 0, 1, face - 0.03, WHITE, 0.035, 9);
    curl(lace, s * 0.8, py + 0.13, 0.09, 0, 1, face - 0.03, WHITE, 0.03, 7);
    // And in the corners under the beam.
    curl(lace, s * (pw / 2 - 0.34), py - 0.32, 0.22, s > 0 ? 0 : 0.25, s > 0 ? 0.25 : 0.5, pd - 0.16, WHITE, 0.035, 4);
  }
  curl(lace, 0, py + 0.5, 0.15, 0, 1, face - 0.03, WHITE, 0.035, 9);
  fretwork(lace, -pw / 2, py - 0.06, pw / 2, py - 0.06, pd - 0.12, 0.13, 0.15, '#e6eae7');
  strip(porch, [0, py + gable - 0.05], [0, py + gable + 0.42], 0.05, face, WHITE);
  curl(lace, 0, py + gable + 0.2, 0.09, 0, 1, face + 0.01, WHITE, 0.03, 7);

  const { landings: { front: F, back: K }, porches: P } = HOUSE;
  const out = stair(pen, near, door, d / 2, HOUSE.stairs.front, low, [F[0] - mu, F[1] - mu]);
  /* And what is under them. */
  const at = (u, v) => [u - mu, v - mv];
  const [sf, sk] = [P.front.step, P.back.step]; const [face0, face1] = [F[3] - 0.06, K[2] + 0.06];
  halfBalcony(pen, near, P.front, { h: low, walls: [[F[0] + 0.06, F[2], F[0] + 0.06, F[3]], [F[0], face0, sf[0], face0]], posts: [[F[0] + 0.06, face0], [sf[0] - 0.06, face0]], pots: [[-1.02, face0], [-0.42, face0]] }, at);
  halfBalcony(pen, near, P.back, { h: low, walls: [[K[0], face1, K[1], face1]], posts: [[K[1] - 0.06, face1]], pots: [[3.62, face1], [3.2, face1], [2.7, face1]] }, at);
  // In front there is a bench to sit on out of the rain, and behind the barrel that is to be mended.
  const [bx, bz] = at(F[0] + 0.32, F[2] + 0.68);
  for (const s of [-1, 1]) pen.box(bx, FLOOR, bz + s * 0.38, 0.3, 0.4, 0.06, '#6f5a45');
  for (const s of [-1, 0, 1]) pen.box(bx + s * 0.11, FLOOR + 0.4, bz, 0.1, 0.04, 1.02, s ? '#7d6650' : '#86705a', 'B');
  const [cx, cz] = at(K[0] + 0.33, K[3] - 0.36);
  pen.drum(cx, FLOOR, cz, 0.2, 0.25, 0.3, '#7d6650', 9, false).drum(cx, FLOOR + 0.3, cz, 0.25, 0.2, 0.3, '#7d6650', 9);
  for (const y of [0.1, 0.45]) pen.drum(cx, FLOOR + y, cz, 0.232, 0.232, 0.04, '#4b4a48', 9, false);
  solids.box(...pen.world(0, 0), w, d, LOT.yaw, top + rise, 'house');
  views.box(...pen.world(0, 0), w + 0.9, d + 0.9, LOT.yaw, top + rise, 'house').y0 = top - 0.1;
  solids.box(...pen.world(door, d / 2 + out / 2), 1.75, out, LOT.yaw, 1.4, 'stair');
  views.box(...pen.world(door, d / 2 + out / 2), 1.75, out, LOT.yaw, low + 1, 'stair').y0 = 1.2;
  const whole = ([a, b, c, e], h, what = 'stair') => { const [x, z] = at((a + b) / 2, (c + e) / 2); return [...pen.world(x, z), b - a, e - c, LOT.yaw, h, what]; };
  for (const { area, step } of Object.values(P)) for (const r of [area, step]) solids.box(...whole(r, 1.4));
  views.box(...whole(F, low + 0.05)).y0 = low - 0.16;
  /* The stairs themselves, three treads at a time: she is not to be seen through them. */
  const { front } = HOUSE.stairs; const tread = (n, k) => low * (1 - (k + 1) / n);
  views.box(...whole([sf[1], F[1], F[2], F[3]], low));
  for (let k = 0; k < front.n - 2; k += 3) views.box(...whole([front.u - front.w / 2, front.u + front.w / 2, F[3] + k * front.run, F[3] + Math.min(k + 3, front.n) * front.run], tread(front.n, k)));
  for (let k = 0; k < back.n - 2; k += 3) views.box(...whole([K[0] - Math.min(k + 3, back.n) * back.run, K[0] - k * back.run, K[2], K[3]], tread(back.n, k)));
  /* To everybody else a stair is something in the way. She can go up it, and
     what is in the way for her is the iron down each side. */
  const rail = (xa, za, xb, zb, what = 'rail') => solids.wall(...pen.world(xa, za), ...pen.world(xb, zb), 0.08, 1.4, what);
  /* And under the balconies there is what is not in the way of who is on them, and the other
     way round: up there the rail goes on over the steps, and below there is a wall where the
     stair is. Each of the two is `aloft` or `below`, and let be by whoever is not. */
  const [fl, fr, fz, sl] = [F[0] - mu, F[1] - mu, F[3] - mv, sf[0] - mu];
  for (const s of [-1, 1]) rail(door + s * 0.85, fz, door + s * 0.85, d / 2 + out);
  rail(fl, d / 2, fl, fz); rail(fl, fz, sl, fz); rail(sl, fz, sl, sf[3] - mv);
  rail(fr, d / 2, fr, fz); rail(fr, fz, door + 0.85, fz);
  rail(sl, fz, door - 0.85, fz, 'aloft'); rail(door - 0.85, d / 2, door - 0.85, fz, 'below');
  const edge = -d / 2 - back.w; const well = sk[2] - mv;
  solids.box(...pen.world((end + u1) / 2, -d / 2 - back.w / 2), u1 - end, back.w, LOT.yaw, 1.4, 'stair');
  rail(end, edge, u1, edge); rail(u1, well, sk[1] - mu, well);
  rail(u1, edge, u1, -d / 2, 'aloft'); rail(u0, edge, u0, -d / 2, 'below');
  solids.box(...pen.world(bx, bz), 0.34, 1.02, LOT.yaw, 0.5, 'below'); solids.post(...pen.world(cx, cz), 0.24, 0.6, 'below');
  views.box(...pen.world((u0 + u1) / 2 - 0.4, -d / 2 - back.w / 2), u1 - u0 + 0.8, back.w, LOT.yaw, low + 0.05, 'stair').y0 = low - 0.2;
  views.box(...pen.world(-behind, -d / 2 - 0.5), 1.6, 1.05, LOT.yaw, low + 2.85, 'lean-to').y0 = low + 2.4;
  views.box(...pen.world(door, d / 2 + pd / 2), pw + 0.3, pd + 0.3, LOT.yaw, py + gable, 'porch').y0 = py - 0.4;
  return { out, top: top + rise };
}

/* -------------------------------------------------------------------- */
/* The two trees                                                         */
/* -------------------------------------------------------------------- */

/* The leaves on the outside of a crown: scales of green lying over one another,
   each standing off the heap a little. From across the street they are what
   makes it a tree and not a stack of boulders; past that they are not drawn. */
function leafage(near, x, y, z, rx, ry, rz, n, size, greens, r, kind = KIND.falls(0.45)) {
  near.of(kind);
  for (let i = 0; i < n; i += 1) {
    const v = 1 - (2 * (i + 0.5)) / n;
    const a = i * 2.39996 + r.range(-0.3, 0.3);
    const u = Math.sqrt(1 - v * v);
    if (v < -0.75) continue;
    const o = [Math.cos(a) * u, v, Math.sin(a) * u];
    const at = [x + o[0] * rx, y + o[1] * ry, z + o[2] * rz];
    const side = [-Math.sin(a), 0, Math.cos(a)];
    // Hanging: from the middle out, and down.
    const down = [o[0] * (0.35 + v * 0.5), -0.85 + Math.abs(v) * 0.25, o[2] * (0.35 + v * 0.5)];
    const k = size * r.range(0.7, 1.3);
    const w = r.range(0.42, 0.62);
    const p = (d, s) => at.map((c, j) => c + o[j] * (0.1 + 0.16 * d) * k + down[j] * d * k + side[j] * s * k);
    near.tone(r.range(0.84, 1.2)).tri(p(-0.45, w), p(0.75, r.range(-0.2, 0.2)), p(-0.45, -w), r.pick(greens));
  }
  near.tone(1).of(1);
}

/* What holds the leaves up, and is all there is to see of a tree in winter: a
   branch from one point to another, three-sided, and the twigs at the end of
   it, which are only drawn when there are no leaves over them. */
function branch(pen, a, b, r0, r1, hex) {
  const d = b.map((v, i) => v - a[i]);
  const l = Math.hypot(...d) || 1;
  const o = d.map((v) => v / l);
  const flat = Math.hypot(o[0], o[2]) || 1;
  const s = Math.abs(o[1]) > 0.99 ? [1, 0, 0] : [-o[2] / flat, 0, o[0] / flat];
  const u = [o[1] * s[2] - o[2] * s[1], o[2] * s[0] - o[0] * s[2], o[0] * s[1] - o[1] * s[0]];
  const ring = (p, r) => [0, 1, 2].map((k) => {
    const [c, q] = [Math.cos(k * 2.0944) * r, Math.sin(k * 2.0944) * r];
    return p.map((v, i) => v + s[i] * c + u[i] * q);
  });
  const [p, q] = [ring(a, r0), ring(b, r1)];
  for (let k = 0; k < 3; k += 1) { const m = (k + 1) % 3; pen.quad(p[k], p[m], q[m], q[k], hex); }
}
function twigs(pen, root, from, n, long, r, hex = '#7d6b57') {
  const out = root.map((v, i) => v - from[i]);
  const l = Math.hypot(...out) || 1;
  pen.of(KIND.bare());
  for (let i = 0; i < n; i += 1) {
    const way = out.map((v, k) => v / l + r.range(-0.85, 0.85) + (k === 1 ? 0.35 : 0));
    const m = Math.hypot(...way) || 1;
    const k = long * r.range(0.6, 1.15);
    const tip = root.map((v, j) => v + (way[j] / m) * k);
    const w = 0.022;
    pen.tri([root[0] - w, root[1], root[2]], [root[0] + w, root[1], root[2]], tip, hex);
    pen.tri([root[0], root[1], root[2] + w], [root[0], root[1], root[2] - w], tip, hex);
    pen.tri([root[0] + w, root[1], root[2]], [root[0] - w, root[1], root[2]], tip, hex);
  }
  pen.of(1);
}
/** A fruit, or anything else round and too small to need more than eight sides. */
function gem(pen, x, y, z, r, hex, under = true) {
  if (pen.blocks.grove) { pen.globe(x, y, z, r, r * 0.96, r, hex, { sides: 8, rings: 5 }); return; }
  const p = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]].map(([a, b, c]) => [x + a, y + b, z + c]);
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    pen.tri(p[j], p[i], [x, y + r, z], hex);
    if (under) pen.tri(p[i], p[j], [x, y - r * 1.1, z], hex);
  }
}

/* The fruit trees of such a garden, each in leaf, in flower, in fruit and bare
   when it should be. A persimmon keeps its fruit after its leaves have gone,
   and hangs there in the snow like a tree full of lamps. */
export const FRUITS = {
  cherry: { flowers: true, when: 'summer', n: 48, r: 0.06, hexes: ['#b3182c', '#c9283a', '#8f1424'] },
  plum: { flowers: true, when: 'summer', n: 42, r: 0.075, hexes: ['#d9b13a', '#c4552e', '#e0c04e'] },
  apple: { flowers: true, when: 'autumn', n: 36, r: 0.1, hexes: ['#c9382c', '#d8553a', '#d9a53e'] },
  pear: { flowers: true, when: 'autumn', n: 32, r: 0.105, hexes: ['#c8b548', '#b7a63e', '#d2c25c'] },
  quince: { flowers: true, when: 'autumn', n: 30, r: 0.115, hexes: ['#e6c02e', '#d9b226', '#efcf4a'] },
  pomegranate: { flowers: false, when: 'autumn', n: 26, r: 0.1, hexes: ['#b8352c', '#c94a30', '#a62a2e'] },
  peach: { flowers: true, when: 'summer', n: 36, r: 0.085, hexes: ['#e8955c', '#dc7048', '#efb06e'] },
  fig: { flowers: false, when: 'summer', n: 30, r: 0.06, hexes: ['#5a3a58', '#6d7a3e', '#4a2f4c'] },
  persimmon: { flowers: false, when: 'late', n: 44, r: 0.11, hexes: ['#f07a1e', '#e86a14', '#f58c34'] },
};
function fruitTree(pen, near, h, sort, seed) {
  const r = dice(seed);
  const f = FRUITS[sort];
  const kind = (v) => (f.flowers ? KIND.flowers(v) : KIND.falls(v));
  const bark = '#75624f';
  const fork = [0, h * 0.3, 0];
  const { grove } = pen.blocks;
  const heaps = [];
  if (!grove) pen.of(1).drum(0, 0, 0, h * 0.035, h * 0.028, h * 0.31, bark, 6, false);
  const n = 5;
  for (let i = 0; i <= n; i += 1) {
    const top = i === n;
    const a = (i / n) * Math.PI * 2 + r.range(-0.25, 0.25);
    const off = top ? 0.02 : r.range(0.17, 0.21);
    const at = [Math.cos(a) * h * off, h * (top ? 0.8 : r.range(0.56, 0.68)), Math.sin(a) * h * off];
    const k = h * (top ? 0.17 : r.range(0.16, 0.2));
    if (grove) heaps.unshift([...at, k * 1.12, k, k * 1.12]);
    else {
      branch(pen.of(1), fork, at, h * 0.02, h * 0.008, bark);
      twigs(pen, at, fork, 3, h * 0.17, r);
      pen.of(kind(r.range(0, 1))).tone(r.range(0.92, 1.08)).ball(...at, k * 1.08, k * 0.92, k * 1.08, r.pick(LEAF), 0.2, seed + i);
      leafage(near, ...at, k * 1.08, k * 0.92, k * 1.08, 20, 0.25, ['#7fb04d', '#6fa044', '#8ab957'], r, kind(0.45));
    }
    /* Hanging out of the leaves, where it can be seen and picked. On the plainest
       trees there are fewer of them, each a little bigger. */
    near.of(KIND[f.when]());
    const [many, big] = grove ? [f.n, 1] : [f.n * 0.62, 1.12];
    for (let q = 0; q < Math.round(many / (n + 1)); q += 1) {
      const [b, v] = [r() * Math.PI * 2, r.range(-0.8, 0.45)];
      const c = Math.sqrt(1 - v * v) * 1.16;
      near.tone(r.range(0.9, 1.12));
      gem(near, at[0] + Math.cos(b) * c * k, at[1] + v * k, at[2] + Math.sin(b) * c * k, f.r * big * r.range(0.85, 1.15), r.pick(f.hexes));
    }
    near.of(1).tone(1);
  }
  pen.of(1).tone(1);
  grove?.plant({
    name: sort, h, seed, sprigs: [f.flowers ? 'oval' : 'broad'], when: f.flowers ? 'flowers' : 'falls', bark: [bark],
    grow: (g) => crown(g, heaps, { trunk: h * 0.036, fork: h * 0.36, twig: 0.42, wide: 0.38, cover: 0.62, boughs: 7, droop: 0.1 }),
  }, pen.world(0, 0), { h, yaw: pen.yaw, seed });
}

/* Broad at the bottom and coming to a rough point, leaves nearly to the
   ground: heaps of them, the lower the wider. */
function greatTree(pen, near, h) {
  if (pen.blocks.grove) { pen.blocks.grove.plant('oak', pen.world(0, 0), { h, yaw: pen.yaw, seed: 3 }); return; }
  pen.of(1).drum(0, 0, 0, 0.36, 0.24, h * 0.4, '#6f5c47', 7, false).drum(0, h * 0.4, 0, 0.24, 0.06, h * 0.45, '#6f5c47', 6, false);
  const r = dice(701);
  const rings = [[0.21, 0.235, 6, 0.125], [0.37, 0.235, 6, 0.135], [0.53, 0.175, 5, 0.13], [0.68, 0.11, 4, 0.115], [0.81, 0.045, 3, 0.095]];
  const greens = ['#5c8f3e', '#679a43', '#548638', '#72a34a'];
  const lit = ['#6fa546', '#7fb452', '#5f9640', '#8bbb58', '#6a9e45'];
  let k = 0;
  for (const [y, off, n, size] of rings) {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + y * 9;
      const s = h * size * r.range(0.9, 1.12);
      const [from, to] = [[0, h * Math.max(0.12, y - 0.1), 0], cutBack(Math.cos(a) * h * off, h * y, Math.sin(a) * h * off, s)];
      branch(pen.of(1).tone(1), from, to, 0.1, 0.035, '#6f5c47');
      twigs(pen, to, from, 7, h * size * 1.1, r, '#74624f');
      pen.of(KIND.falls(r.range(0.2, 0.8))).tone(r.range(0.9, 1.1))
        .ball(to[0], h * (y + r.range(-0.02, 0.02)), to[2], s, s * 0.8, s, r.pick(greens), 0.22, 40 + k);
      leafage(near, ...to, s, s * 0.8, s, 34, 0.36, lit, r);
      k += 1;
    }
  }
  twigs(pen, [0, h * 0.85, 0], [0, h * 0.5, 0], 8, h * 0.13, r, '#74624f');
  pen.of(KIND.falls(0.5)).tone(1).ball(0, h * 0.45, 0, h * 0.2, h * 0.3, h * 0.2, '#4f7f36', 0.12, 9);
  pen.ball(0, h * 0.91, 0, h * 0.055, h * 0.1, h * 0.055, '#72a34a', 0.2, 5).of(1);
  leafage(near, 0, h * 0.91, 0, h * 0.055, h * 0.1, h * 0.055, 26, 0.3, lit, r);
}

/* The palm of these gardens: a fan palm from China that stands the frost. Its
   leaves are hands on long stalks, and when they die they hang where they
   were, so the trunk goes up through a thatch of thirty years of them. */
function greatPalm(pen, near, h) {
  if (pen.blocks.grove) { pen.blocks.grove.plant('greatpalm', pen.world(0, 0), { h, yaw: pen.yaw, seed: 3 }); return; }
  const r = dice(702);
  const crown = h * 0.84;
  pen.of(1).drum(0, 0, 0, 0.21, 0.17, crown, '#6d5a45', 7, false);
  const dead = ['#8d7a5c', '#7b6a50', '#a08c69', '#6b5b45', '#b09a72'];
  // The skirt: long rags, thickest under the leaves and thinning to the foot.
  for (let i = 0; i < 118; i += 1) {
    const a = r() * Math.PI * 2;
    const y = h * (0.27 + 0.55 * Math.sqrt(r()));
    const wide = 0.32 + 0.85 * Math.max(0, (y / h - 0.3) / 0.5) * r.range(0.6, 1.15);
    const long = h * r.range(0.09, 0.2);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const t = r.range(0.07, 0.16);
    const p = [c * 0.16, y, s * 0.16];
    const q = [c * wide, y - long * 0.35, s * wide];
    const e = [c * wide * r.range(0.75, 1.05), y - long, s * wide * r.range(0.75, 1.05)];
    const [nx, nz] = [-s * t, c * t];
    const hex = r.pick(dead);
    const pn = i % 3 ? near : pen;
    const both = (...k) => { pn.quad(...k, hex); pn.quad(k[3], k[2], k[1], k[0], hex); };
    both([p[0] - nx, p[1], p[2] - nz], [p[0] + nx, p[1], p[2] + nz], [q[0] + nx, q[1], q[2] + nz], [q[0] - nx, q[1], q[2] - nz]);
    pn.tri([q[0] - nx, q[1], q[2] - nz], [q[0] + nx, q[1], q[2] + nz], e, hex);
    pn.tri([q[0] + nx, q[1], q[2] + nz], [q[0] - nx, q[1], q[2] - nz], e, hex);
  }
  // A thatch, so the gaps between the rags are not sky.
  pen.drum(0, h * 0.42, 0, 0.27, 0.74, h * 0.38, '#77664d', 7, false);
  // The hands: the oldest hang, the youngest stand up.
  const LEAVES = 36;
  for (let i = 0; i < LEAVES; i += 1) {
    const f = i / (LEAVES - 1);
    const a = i * 2.39996;
    const lift = -0.85 + 2.15 * f; // the angle its stalk leaves at
    const stalk = h * r.range(0.085, 0.14);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const o = [c * Math.cos(lift), Math.sin(lift), s * Math.cos(lift)]; // along the stalk
    const side = [-s, 0, c];
    const up = [-c * Math.sin(lift), Math.cos(lift), -s * Math.sin(lift)];
    const root = [c * 0.14, crown - 0.1 + f * 0.25, s * 0.14];
    const hub = root.map((v, k) => v + o[k] * stalk);
    const hex = i < 3 ? '#a98f4e' : i < 7 ? '#8f9a4c' : r.pick(['#4d7d3b', '#588a42', '#456f36', '#64954a']);
    const add = (p, q, u, v = 0) => p.map((k, n) => k + q[n] * u + side[n] * v);
    const quad = [add(root, o, 0, -0.03), add(root, o, 0, 0.03), add(hub, o, 0, 0.02), add(hub, o, 0, -0.02)];
    pen.tone(1).quad(...quad, '#6f8a45').quad(...quad.slice().reverse(), '#6f8a45');
    const blade = h * r.range(0.115, 0.14);
    for (let k = -4; k <= 4; k += 1) {
      const t = k * 0.36;
      const long = blade * (1 - Math.abs(k) * 0.05);
      const [ct, st] = [Math.cos(t), Math.sin(t)];
      const droop = 0.18 + Math.abs(k) * 0.035;
      const tip = hub.map((v, n) => v + (o[n] * ct + side[n] * st) * long - up[n] * long * droop);
      const at = (u) => hub.map((v, n) => v + (o[n] * Math.cos(t + u) + side[n] * Math.sin(t + u)) * long * 0.52);
      const [l, m] = [at(-0.17), at(0.17)];
      const pn = k % 2 ? near : pen;
      pn.tone(0.94 + 0.12 * ((k + i) & 1));
      pn.tri(hub, l, m, hex).tri(m, l, hub, hex).tri(l, tip, m, hex).tri(m, tip, l, hex);
    }
  }
  pen.tone(1);
  near.tone(1);
}

/** Hazels: a dozen rods out of one root, and a round heap of leaves. */
function hazel(pen, near, h, seed) {
  if (pen.blocks.grove) { pen.blocks.grove.plant('hazel', pen.world(0, 0), { h, yaw: pen.yaw + seed, seed }); return; }
  const r = dice(seed);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + r();
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const q = pen.of(1).from(c * 0.16, s * 0.16);
    q.of(1).drum(0, 0, 0, 0.05, 0.035, h * 0.45, '#7a664c', 4, false);
  }
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + r();
    const k = h * r.range(0.24, 0.31);
    twigs(pen, [Math.cos(a) * h * 0.09, h * 0.42, Math.sin(a) * h * 0.09], [0, 0, 0], 5, h * 0.4, r, '#86725a');
    pen.of(KIND.falls(r.range(0, 0.5))).tone(r.range(0.92, 1.08)).ball(Math.cos(a) * h * 0.2, h * r.range(0.48, 0.66), Math.sin(a) * h * 0.2, k, k * 0.9, k, r.pick(LEAF), 0.2, seed + i);
    if (i < 4) leafage(near, Math.cos(a) * h * 0.2, h * 0.57, Math.sin(a) * h * 0.2, k * 1.05, k, k * 1.05, 16, 0.3, ['#7fae4f', '#6c9c42', '#8fbb5c'], r);
  }
  pen.tone(1).of(1);
}

/* A rose: a bush of them, one on a stem, or one up the wall behind it. Where
   there are no twigs to be had (trees.js) it is a heap of leaves with its
   flowers stuck in it. */
const ROSES = {
  red: ['#b3182c', '#c4243a'], pink: ['#e0708f', '#ea94aa'], white: ['#f3ebdd', '#f7e2d8'], gold: ['#ecb540', '#f0a24e'],
};
function rose(pen, near, h, colour, seed, how = 'rose', hardy = false) {
  if (pen.blocks.grove) return pen.blocks.grove.plant(how, pen.world(0, 0), { h, yaw: pen.yaw, seed, sprig: `rose${colour}` });
  const r = dice(seed);
  const greens = ['#4f7a3a', '#5a8742', '#467034'];
  // Middle and size of each heap, going from the ground up.
  const heaps = {
    rose: [[0, 0.42, 0, 0.4, 0.36, 0.4], [0.14, 0.66, 0.08, 0.27, 0.25, 0.27], [-0.13, 0.62, -0.1, 0.27, 0.24, 0.27]],
    standard: [[0, 0.76, 0, 0.25, 0.21, 0.25]],
    climber: [[0, 0.3, 0.1, 0.14, 0.28, 0.07], [-0.13, 0.62, 0.1, 0.18, 0.24, 0.08], [0.15, 0.76, 0.1, 0.19, 0.2, 0.08]],
  }[how];
  pen.of(1);
  for (let i = 0; i < 3; i += 1) branch(pen, [(i - 1) * 0.05, 0, 0], [(i - 1) * h * (how === 'standard' ? 0.03 : 0.16), h * 0.72, 0.04], 0.018, 0.009, '#6a5c40');
  heaps.forEach(([x, y, z, a, b, c], i) => {
    const flat = how === 'climber' ? [x * h, y * h, z] : [x * h, y * h, z * h];
    pen.of(hardy ? KIND.leaf(r.range(0, 0.4)) : KIND.falls(r.range(0, 0.4))).tone(r.range(0.92, 1.08)).ball(...flat, a * h, b * h, c * h, r.pick(greens), 0.2, seed + i);
    if (!near) return; // it is not out yet
    near.of(hardy ? KIND.dry() : KIND.blooms());
    // Without their undersides, which lie in the leaves: there are more than four hundred of them.
    for (let k = 0; k < 5; k += 1) {
      const v = r.range(-0.35, 0.95);
      const t = how === 'climber' ? r.range(-1.3, 1.3) : r() * Math.PI * 2;
      const u = Math.sqrt(1 - v * v) * 1.04;
      near.tone(r.range(0.9, 1.1));
      gem(near, flat[0] + Math.sin(t) * u * a * h, flat[1] + v * b * h * 1.04, flat[2] + Math.cos(t) * u * c * h, r.range(0.055, 0.078), r.pick(ROSES[colour]), false);
    }
    near.tone(1).of(1);
  });
  pen.tone(1).of(1);
  return null;
}

/* -------------------------------------------------------------------- */
/* All of it                                                             */
/* -------------------------------------------------------------------- */

export function buildNino7({ blocks, solids, views, materials, road }) {
  const pen = blocks.at(LOT.x, LOT.z, LOT.yaw).on('solid');
  const near = blocks.at(LOT.x, LOT.z, LOT.yaw).on('near');
  const { gate, wicket, wall } = PLAN;
  blocks.pits = pits(); // before anything is laid there
  const flat = (pts, y, hex, snow = 0.85, fray = 0.22) => {
    const ring = pts.map(([x, z]) => pen.world(x, z));
    blocks.snow = snow;
    blocks.flat('ground', ...ring, y, hex);
    blocks.frayed('ground', ring, y, hex, fray);
  };
  const oblong = (x0, z0, x1, z1, y, hex, snow) => flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, hex, snow);

  /* The ground: the lawn in front, the farm behind, and what is worn bare
     between them. The drive is asphalt from the road to the gate and grass with
     two wheel tracks in it after that, as far as the garage. */
  const { house: H, door, garage: G, grapes: V, long: L, farm: F, track } = PLAN;
  const stair = HOUSE.nought.x + door;
  oblong(-HW, -HD, HW, HD, 0.012, '#83b356');
  oblong(-HW + 0.3, -HD + 0.3, HW - 0.3, F.z, 0.018, '#93a75a', 0.8);
  const BARE = '#a39c74';
  // Round the beds, and from the way in along behind the garage to the fold.
  oblong(-HW + 0.4, F.z - 0.95, PLAN.fold.minX - 0.1, F.z - 0.1, 0.0225, BARE, 0.75);
  oblong(F.in.x0 - 0.3, -HD + 0.6, F.in.x1 + 0.1, F.z - 0.8, 0.0222, BARE, 0.75);
  // Under the grapes, where the grass gets no sun, and most of all where one walks.
  oblong(V.minX, V.minZ - 0.3, V.maxX, V.maxZ + 0.4, 0.0175, '#8f9a5c', 0.6);
  oblong(F.in.x0 + 0.2, F.z - 0.3, F.in.x1 - 0.2, V.maxZ + 0.9, 0.0235, BARE, 0.7);
  // Behind the house, and across in front of the garage to the animals.
  const back = H.z - H.d / 2;
  oblong(F.in.x0 - 0.4, V.maxZ + 0.35, G.x + G.w / 2 + 0.4, back - 0.25, 0.0232, BARE, 0.72);
  flat([[G.x + G.w / 2 - 1, back - 0.3], [L.x - L.w / 2 + 0.2, back + 1.3], [L.x - L.w / 2 + 0.2, back - 1.2], [G.x + G.w / 2 - 1, V.maxZ + 0.3]], 0.0228, BARE, 0.72);
  oblong(G.x + G.w / 2 + 0.6, F.z + 0.4, L.x - L.w / 2 - 0.1, L.z + L.d / 2 - 0.3, 0.0215, '#a0a06a', 0.75);
  const edge = HD + (road ?? 2.2);
  flat([[wicket.x0 - 0.9, edge], [gate.x1 + 1.5, edge], [gate.x1 + 0.1, gate.z - 0.4], [wicket.x0 - 0.1, gate.z - 0.4]], 0.03, '#62605e', 0.55);
  /* The two wheel tracks, from the gate round to the garage door. */
  for (const s of [-1, 1]) {
    const side = track.map(([x, z], i) => {
      const [p, q] = [track[Math.max(0, i - 1)], track[Math.min(track.length - 1, i + 1)]];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return { x: x + (s * 0.62 * (q[1] - p[1])) / l, z: z - (s * 0.62 * (q[0] - p[0])) / l, nx: (q[1] - p[1]) / l, nz: -(q[0] - p[0]) / l };
    });
    for (let i = 1; i < side.length; i += 1) {
      const [p, q] = [side[i - 1], side[i]]; const w = 0.21;
      const [ex, ez] = [(q.x - p.x) * 0.03, (q.z - p.z) * 0.03]; // over the join
      flat([[p.x - p.nx * w - ex, p.z - p.nz * w - ez], [q.x - q.nx * w + ex, q.z - q.nz * w + ez], [q.x + q.nx * w + ex, q.z + q.nz * w + ez], [p.x + p.nx * w - ex, p.z + p.nz * w - ez]].reverse(), 0.026, '#a49a78', 0.7, 0.1);
    }
  }
  const foot = H.z + H.d / 2 + STAIR_OUT;
  oblong(stair - 0.6, foot - 0.4, stair + 0.6, foot + 0.9, 0.026, '#b7ad92', 0.6);
  flat([[stair - 0.6, foot + 0.3], [stair + 0.6, foot + 0.9], [gate.x1 - 0.9, gate.z - 0.3], [wicket.x0 + 0.3, gate.z - 0.3]], 0.025, '#b0a688', 0.65);
  // To the steps down to the cellar's door, between the stair and the roses.
  const cellar = HOUSE.nought.x + HOUSE.porches.front.from[0]; const steps = HOUSE.nought.z + HOUSE.porches.front.from[1];
  flat([[cellar - 0.5, steps], [cellar + 0.5, steps], [cellar + 0.5, foot + 0.2], [cellar - 0.4, foot + 0.2]].reverse(), 0.0238, BARE, 0.75);
  flat([[cellar - 0.4, foot + 0.1], [stair - 0.5, foot + 0.1], [stair - 0.5, foot + 0.9], [cellar, foot + 0.9]].reverse(), 0.0238, BARE, 0.75);
  // From the stair round the right of the house to the back.
  const beside = H.x + H.w / 2 + 0.95;
  flat([[stair + 0.5, foot - 0.3], [stair + 0.5, foot + 0.6], [beside + 0.5, H.z + H.d / 2 - 0.4], [beside - 0.45, H.z + H.d / 2 - 0.9]], 0.024, BARE, 0.75);
  oblong(beside - 0.45, back - 0.4, beside + 0.5, H.z + H.d / 2 - 0.3, 0.024, BARE, 0.75);

  /* The wall on the street, both sides of the gate, each turning in to its
     post; to the left a low kerb of concrete goes on out to the road. */
  const h = 1.08;
  stoneWall(pen, near, solids, gate.x1 + 0.32, wall, HW, wall, h, 71);
  stoneWall(pen, near, solids, gate.x1 + 0.12, gate.z + 0.1, gate.x1 + 0.32, wall, h, 72);
  stoneWall(pen, near, solids, -HW, wall, wicket.x0 - 0.35, wall, h, 73);
  stoneWall(pen, near, solids, wicket.x0 - 0.35, wall, wicket.x0 - 0.1, gate.z + 0.1, h, 74);
  pen.bar(wicket.x0 - 0.45, wall + 0.25, wicket.x0 - 0.95, edge - 0.5, 0, 0.3, 0.3, '#aaa28f');
  pen.bar(gate.x1 + 0.5, wall + 0.25, gate.x1 + 1.1, edge - 0.7, 0, 0.24, 0.3, '#9c9686');

  /* The other three sides: posts and wire, with hazels grown along it. */
  const fence = (xa, za, xb, zb) => {
    const l = Math.hypot(xb - xa, zb - za);
    const n = Math.round(l / 2.4);
    for (let i = 0; i <= n; i += 1) pen.box(xa + ((xb - xa) * i) / n, 0, za + ((zb - za) * i) / n, 0.11, 1.3, 0.11, '#9b9384');
    for (const y of [0.35, 0.75, 1.15]) near.bar(xa, za, xb, zb, y, 0.02, 0.02, '#8f8f8a');
    solids.wall(...pen.world(xa, za), ...pen.world(xb, zb), 0.12, 1.3);
  };
  fence(-HW, wall, -HW, -HD);
  fence(HW, wall, HW, -HD);
  fence(-HW, -HD, HW, -HD);

  const { x: hx, z: hz } = H;
  const home = house(pen.from(hx, hz), near.from(hx, hz), solids, views);
  blocks.pits = null;

  for (const x of [wicket.x0, gate.x0, gate.x1]) gatePost(pen, solids, x, gate.z, 1.95);

  const plant = (what, x, z, hgt, r, crown) => {
    const type = crown ?? 'round';
    what(pen.from(x, z), near.from(x, z), hgt);
    standing(solids, views, ...pen.world(x, z), r, type, hgt);
  };
  plant((p, n, k) => greatTree(p, n, k), PLAN.oak.x, PLAN.oak.z, PLAN.oak.h, 0.42, 'oak');
  // Drawn plainly its lowest boughs are solid, and no lens is to be in among them.
  if (!blocks.grove) views.box(...pen.world(PLAN.oak.x - 0.4, PLAN.oak.z + 0.8), 5.8, 5, LOT.yaw, PLAN.oak.h, 'crown').y0 = 1;
  plant((p, n, k) => greatPalm(p, n, k), PLAN.palm.x, PLAN.palm.z, PLAN.palm.h, 0.34, 'palm');
  // The front garden.
  PLAN.fruit.forEach(([sort, x, z, k], i) => {
    fruitTree(pen.from(x, z, i * 1.7), near.from(x, z, i * 1.7), k, sort, 710 + i);
    standing(solids, views, ...pen.world(x, z), 0.16, 'fruit', k);
  });
  PLAN.hazel.forEach(([x, z, k], i) => { hazel(pen.from(x, z), near.from(x, z), k, 720 + i); solids.post(...pen.world(x, z), 0.35, k, 'tree'); });
  // Dug over: six-sided, in two halves.
  const dug = (x, z, r) => {
    const at = (i) => [x + Math.cos((i * Math.PI) / 3) * r, z + Math.sin((i * Math.PI) / 3) * r];
    for (const i of [0, 3]) flat([at(i), at(i + 1), at(i + 2), at(i + 3)], 0.0262, '#7d6248', 0.8);
  };
  dug(3.27, 1.65, 1.35);
  PLAN.roses.forEach(([colour, x, z, k], i) => {
    if (i < PLAN.roses.length - 4) dug(x, z, 0.5);
    rose(pen.from(x, z, i * 2.1), near.from(x, z, i * 2.1), k, colour, 740 + i);
    solids.post(...pen.world(x, z), 0.26, k, 'rose');
  });
  PLAN.standards.forEach(([colour, x, z, k], i) => {
    dug(x, z, 0.36);
    rose(pen.from(x, z, i), near.from(x, z, i), k, colour, 780 + i, 'standard');
    solids.post(...pen.world(x, z), 0.08, k, 'rose');
  });
  /* What has been bought for the four beds by the path. Where there are twigs it is
     there from the first, and so small as not to be there at all. */
  const bought = PLAN.bought.beds.map(([colour, x, z, k], i) => {
    dug(x, z, 0.42);
    const [wx, wz] = pen.world(x, z);
    const post = solids.post(wx, wz, 0.22, k, 'rose'); post.x = 1e6;
    const twigs = blocks.grove ? rose(pen.from(x, z, i * 1.9), near, k, colour, 760 + i) : null;
    if (twigs) twigs.reach = 0;
    return { colour, x, z, k, wx, post, twigs };
  });
  let growing = ''; let up = []; let heaps = null;
  PLAN.climbers.forEach(([colour, x, z, turned, k], i) => rose(pen.from(x, z, turned), near.from(x, z, turned), k, colour, 790 + i, 'climber'));

  views.box(...pen.world((V.minX + V.maxX) / 2, (V.minZ + V.maxZ) / 2), V.maxX - V.minX + 0.6, V.maxZ - V.minZ + 0.6, LOT.yaw, V.h + 0.5, 'arbour').y0 = V.h - 0.1;
  if (blocks.grove) vines(pen, V.minX - 0.3, V.minZ - 0.3, V.maxX + 0.3, V.maxZ + 0.3, V.h + 0.1, 31, true);

  /* Grass that has not been cut lately, along the foot of the wall and round
     the trees, outside it as well as in. */
  const tuft = dice(703);
  for (let i = 0; i < (blocks.grove ? 0 : 230); i += 1) {
    const out = i % 3 === 0;
    const x = tuft.range(-HW + 0.3, HW - 0.3);
    const z = out ? tuft.range(HD, HD + 1.1) : tuft.range(3, HD - 0.8);
    if (x > wicket.x0 - 1.4 && x < gate.x1 + 1.7 && z > 5.6) continue;
    if (Math.abs(x - G.x) < 2 && z < 8) continue;
    if (Math.abs(x - hx) < H.w / 2 + 0.4 && z < foot + 1) continue;
    const k = tuft.range(0.1, 0.26);
    const a = tuft() * 6.28;
    const [c, s] = [Math.cos(a) * 0.09, Math.sin(a) * 0.09];
    const hex = tuft.pick(['#6fa046', '#7dad4e', '#8dba58', '#629140']);
    near.of(KIND.leaf(0.3)).tri([x - c, 0.01, z - s], [x + c, 0.01, z + s], [x + s * 0.6, k, z - c * 0.6], hex);
    near.tri([x + c, 0.01, z + s], [x - c, 0.01, z - s], [x + s * 0.6, k, z - c * 0.6], hex);
  }
  near.of(1);

  /* The gates, which swing. Each leaf is a mesh of its own, hung on its post:
     three more draws, when there is anybody near enough to see them. */
  const leaves = [];
  const swing = new THREE.Group();
  swing.name = 'nino7-gates';
  const hang = (x, w, way) => {
    const one = new Blocks(400);
    const leaf = one.at(0, 0).on('solid');
    gateLeaf(leaf, w, 1.82);
    if (!leaves.length) seven(leaf, 0.91, 1.12);
    const group = one.build({ solid: materials.near });
    const pivot = new THREE.Group();
    pivot.add(group);
    const [px, pz] = pen.world(x, gate.z);
    pivot.position.set(px, 0, pz);
    if (way < 0) group.scale.x = -1;
    group.children.forEach((m) => { m.matrixAutoUpdate = true; m.castShadow = true; });
    swing.add(pivot);
    leaves.push({ pivot, way, open: 0, car: w > 1.5 });
  };
  const half = (gate.x1 - gate.x0) / 2;
  hang(gate.x0 + 0.13, half - 0.15, 1);
  hang(gate.x1 - 0.13, half - 0.15, -1);
  hang(wicket.x0 + 0.13, wicket.x1 - wicket.x0 - 0.28, 1);
  leaves[2].car = false;
  const [gx, gz] = pen.world((gate.x0 + gate.x1) / 2, gate.z);
  const [wx, wz] = pen.world((wicket.x0 + wicket.x1) / 2, gate.z);
  /* What is shut is in the way. An open gate's is put out of reach. */
  const bar = solids.box(gx, gz, gate.x1 - gate.x0, 0.12, LOT.yaw, 1.8, 'gate');
  /* And the narrow one's, for somebody who has not got the key. */
  const bolt = solids.box(wx, wz, wicket.x1 - wicket.x0, 0.12, LOT.yaw, 1.8, 'wicket');
  bolt.x = 1e6;
  let high = false; // whether she is up on the balcony, where there is something under it
  const long = { how: null, on: null, table: null }; const called = { now: '/', on: null, boards: null }; const hive = { on: false, is: null }; const coat = { on: false, is: null };
  const near7 = (p, x, z, r) => p && Math.hypot(p.x - x, p.z - z) < r;

  /** As the rest of the town knows a home (buildPlot in khonihomes.js). */
  const [ox, oz] = pen.world((gate.x0 + gate.x1) / 2, HD + 0.6);
  const [mx, mz] = pen.world(hx, hz);
  return {
    lot: LOT,
    swing,
    house: { x: mx, z: mz, w: H.w, d: H.d, yaw: LOT.yaw, h: home.top },
    /* Outside the car's gate and outside the narrow one: nothing is to be
       parked or put up in front of either. */
    lamps: BULBS.map(({ x, y, z, r }) => { const [a, b] = lotToTown(x + PLAN.yard.x, z + PLAN.yard.z); return { x: a, z: b, y, r, home: true }; }),
    doorsteps: [{ x: ox, z: oz }, (([x, z]) => ({ x, z }))(pen.world((wicket.x0 + wicket.x1) / 2, HD + 0.6))],
    /** The plot's own frame, to the town's. */
    world: (x, z) => pen.world(x, z),
    inside(x, z) {
      const [u, v] = townToLot(x, z);
      return Math.abs(u) < HW && Math.abs(v) < HD;
    },
    gate: { x: gx, z: gz },
    wicket: { x: wx, z: wz },
    door: (() => { const [x, z] = pen.world(stair, foot + 0.2); return { x, z }; })(),
    /* The four ways into the house: where one stands outside each, which way is
       out, and what it is a door to. */
    doors: Object.entries(HOUSE.doors).map(([id, { floor, w: wide }]) => {
      const { at, out, in: within } = doorSteps(id);
      const [x, z] = houseToTown(...out); const [ix, iz] = houseToTown(...within); const [ax, az] = houseToTown(...at);
      const long = Math.hypot(x - ax, z - az);
      return { id, floor, x, z, in: { x: ix, z: iz }, at: { x: ax, z: az }, off: long, out: { x: (x - ax) / long, z: (z - az) / long }, half: wide / 2, up: floor === 'up' ? HOUSE.up : -SUNK };
    }),
    /** How far up one of its stairs that is, for somebody who can climb them, or down the
        steps under it. Where there is a floor over the other it is as high as she is: she has
        come up the stair to it or she has not. */
    rise: (x, z, up = high) => stairAt(...townToHouse(x, z), up), stair: (x, z) => facingTown(stairBy(...townToHouse(x, z), high)),
    over: (x, z) => porchAt(...townToHouse(x, z)), high: () => high, wayOut: (id, up) => { const [x, z] = houseToTown(...wayOut(id, up)); return { x, z }; },
    /** She is there now; `up` where that is not to be told from the way she came. */
    trod(x, z, up = high) { const p = townToHouse(x, z); high = porchAt(...p) ? up : stairAt(...p) > 0.3; },
    /* They open by themselves for whoever is coming: the wide pair for a car,
       and stay open while there is one between them, and the narrow one for
       somebody on foot. Neither, while they are `locked`. */
    update(dt, her, car, locked = false, guests = []) {
      bolt.x = locked ? wx : 1e6;
      for (const l of leaves) {
        const wanted = locked ? false : l.car
          ? (!her.foot && near7(her, gx, gz, 9.5)) || near7(car, gx, gz, 3.4)
          : (her.foot && near7(her, wx, wz, 3.2)) || guests.some((g) => near7(g, wx, wz, 2.2));
        l.open += ((wanted ? 1 : 0) - l.open) * (1 - Math.exp(-(l.car ? 4.2 : 6) * Math.min(dt, 0.25)));
        if (Math.abs((wanted ? 1 : 0) - l.open) < 0.002) l.open = wanted ? 1 : 0;
        // Inwards, off the drive.
        l.pivot.rotation.y = LOT.yaw + l.way * l.open * 1.75;
      }
      bar.x = leaves[0].open > 0.5 ? 1e6 : gx;
    },
    gates: () => leaves.map((l) => ({ car: l.car, open: l.open })),
    /** The roses by the path, by the days they were planted on: a rose is a third of itself
        on the first day, and in flower when it has been there for a week. */
    plant(days = [], day = 0) {
      const now = `${days.join()}/${day}`;
      if (now === growing) return;
      growing = now;
      up = bought.map((b, i) => ({ ...b, i, age: days[i] === undefined ? -1 : Math.max(0, day - days[i]) })).filter((b) => b.age >= 0).map((b) => ({ ...b, tall: b.k * Math.min(1, 0.35 + (0.65 * b.age) / PLAN.bought.out), flowers: b.age >= PLAN.bought.out }));
      bought.forEach((b) => { b.post.x = 1e6; if (b.twigs) b.twigs.reach = 0; });
      for (const b of up) {
        b.post.x = b.wx;
        if (b.twigs) Object.assign(b.twigs, { size: (b.twigs.size / b.twigs.tall) * b.tall, tall: b.tall, reach: 100, sprig: SPRIGS.indexOf(b.flowers ? `rose${b.colour}` : 'oval') + 32 * WHEN.hardy });
      }
      if (blocks.grove) return;
      heaps?.traverse((m) => m.geometry?.dispose()); heaps?.removeFromParent(); heaps = null;
      if (!up.length) return;
      const some = new Blocks(900); const [a, c] = ['solid', 'near'].map((l) => some.at(LOT.x, LOT.z, LOT.yaw).on(l));
      for (const b of up) rose(a.from(b.x, b.z, b.i * 1.9), b.flowers ? c.from(b.x, b.z, b.i * 1.9) : null, b.tall, b.colour, 760 + b.i, 'rose', true);
      heaps = some.build({ solid: materials.near, near: materials.near }); heaps.name = 'nino7-bought';
      swing.add(heaps);
    },
    /** What is in the four beds: how tall, and whether it is out. */
    bought: () => up.map((b) => ({ x: b.wx, z: b.post.z, tall: b.tall, flowers: b.flowers, twigs: b.twigs && { tall: b.twigs.tall, reach: b.twigs.reach, much: b.twigs.much } })),
    /** What it is called, over the gate, and over the stall that is theirs (nameplate.js,
        which is not fetched before there is anything to be written). */
    async call(name = '', stall = null) {
      const now = `${name}/${stall ? 1 : ''}`; if (now === called.now) return; called.now = now;
      const { buildBoards } = await (called.on ??= import('./nameplate.js').catch(() => (called.on = called.now = null))) ?? {};
      if (!buildBoards) return; // a line that dropped: asked for again, the next time
      if (!called.boards) { called.boards = buildBoards({ materials }); swing.add(called.boards.group); }
      if (now === called.now) called.boards.say(name, stall);
    },
    called: () => called.boards?.state() ?? null,
    /** The bees by the plum tree, once there are any (hive.js). */
    keep(there, now, dt) {
      if (there && !hive.on) { hive.on = true; import('./hive.js').then((m) => { hive.is = m.buildHive({ materials, solids }); swing.add(hive.is.group); }, () => { setTimeout(() => { hive.on = false; }, 9000); }); }
      hive.is?.update(there, now, dt);
    },
    /** And one of straw by the beds, in a uniform, for as long as the crows believe it (scarecrow.js). */
    dress(there, now, dt) {
      if (there && !coat.on) { coat.on = true; import('./scarecrow.js').then((m) => { coat.is = m.buildScarecrow({ materials }); swing.add(coat.is.group); }, () => { setTimeout(() => { coat.on = false; }, 9000); }); }
      coat.is?.update(there, now, dt);
    },
    coat: () => coat.is?.state() ?? null,
    hive: () => hive.is?.state() ?? null,
    table: () => long.table?.is() ?? null,
    /** The long table under the grapes: null, 'bare' or 'laid' (feast.js, which is
        not fetched before there is to be one). */
    async lay(how) {
      if (how === long.how) return;
      long.how = how;
      if (!how && !long.table) return;
      const { buildTable } = await (long.on ??= import('./feast.js').catch(() => (long.on = long.how = null))) ?? {};
      if (!buildTable) return;
      if (!long.table) { long.table = buildTable({ materials, solids }); swing.add(long.table.group); }
      long.table.set(long.how); // which may be something else by now
    },
  };
}
