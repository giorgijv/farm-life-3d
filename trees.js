/* trees.js — everything in Khoni with a trunk, and what climbs.
 *
 * A tree was two or three green boulders on a stick. Here one is grown: a
 * trunk, boughs out of it to where the crown is, smaller ones out of those, and
 * some hundreds of twigs (sprigs.js) hung on the ends of them. A few of each
 * kind are grown when the town is built, and planted wherever there is a tree.
 *
 * All the leaves in the town are drawn in one go, and all the wood in another.
 * The twigs of every kind are kept in one table, on the graphics card; what is
 * sent for a tree is which lines of the table are its, and where it stands. So
 * a tree can be drawn with as many of its twigs as it is worth: all of them
 * close by, a twelfth of them at the end of the street, each then as much
 * bigger as there are fewer. They are in no order, so any first few of them are
 * a thinner crown of the same shape, and nothing jumps as one walks up to it.
 *
 * Only for a machine with a graphics card. The others have the boulders.
 */
import * as THREE from 'three';
import { SPRIGS, buildSprigs, sprigAt } from './sprigs.js';
import { putSurfacesOn, surfaceUniforms } from './surfaces.js';
import { dice } from './khonihomes.js';

/* How many twigs and how many lengths of wood go in one go. */
const BUNCH = 32;
const STICKS = 12;
/* Sides to a length of wood. As many as can be told: what is a dozen dots thick is
   round, and a twig two dots thick is as good with three, which are half of six. */
const SIDES = [6, 4, 3];
const ROUND_AT = [9, 3, 0]; // from so many dots thick
/* The shadows are in two pictures (daylight.js): one of what is round her, and one
   of all there is, in which a dot is as wide as a trunk. No bough can be told in
   that, and a crown not from half of itself. */
const WIDE = 60; // the first is less than this across, from its middle
const DOT_IN = { near: 0.03, wide: 0.2 };
const WIDTH = 512; // of the tables, in numbers of four
const PER_CARD = 4;
const PER_STICK = 3;

const TAU = Math.PI * 2;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lerp = (a, b, t) => a + (b - a) * t;
/** A way at random, all ways as likely. */
const any = (r) => { const y = r.range(-1, 1); const a = r() * TAU; const c = Math.sqrt(1 - y * y); return [Math.cos(a) * c, y, Math.sin(a) * c]; };
/* The i'th of n ways, spread evenly. */
const spread = (i, n, turn = 0) => { const y = 1 - (2 * (i + 0.5)) / n; const c = Math.sqrt(1 - y * y); const a = i * 2.39996 + turn; return [Math.cos(a) * c, y, Math.sin(a) * c]; };

/* -------------------------------------------------------------------- */
/* Growing one                                                           */
/* -------------------------------------------------------------------- */

/** What a tree is made of, as it is grown. */
class Growth {
  constructor(seed) {
    this.r = dice(seed);
    this.cards = [];
    this.sticks = [];
  }

  /** Wood along a line of points, `r0` thick at one end and `r1` at the other.
      Returns where it is, so far along. */
  wood(points, r0, r1) {
    let run = 0;
    const n = points.length - 1;
    const total = points.slice(1).reduce((s, p, i) => s + len(sub(p, points[i])), 0);
    const around = r0 > 0.07 ? Math.max(1, Math.round(TAU * r0)) : 0.3;
    for (let i = 0; i < n; i += 1) {
      const l = len(sub(points[i + 1], points[i]));
      const thick = (t) => lerp(r0, r1, t);
      this.sticks.push({ a: points[i], b: points[i + 1], r0: thick(run / total), r1: thick((run + l) / total), l0: run, l1: run + l, around });
      run += l;
    }
    return (t) => { const k = Math.min(n - 1e-6, Math.max(0, t) * n); const i = Math.floor(k); return mix(points[i], points[i + 1], k - i); };
  }

  /** A bough from one place to another, sagging or rising on the way, `bend`
      of its length, and not quite straight. */
  bough(from, to, r0, r1, { bend = 0.12, wobble = 0.05, n = 4 } = {}) {
    const l = len(sub(to, from));
    const points = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const p = mix(from, to, t);
      p[1] += Math.sin(t * Math.PI) * bend * l;
      if (i && i < n) for (let k = 0; k < 3; k += 1) p[k] += this.r.range(-wobble, wobble) * l;
      return p;
    });
    return this.wood(points, r0, r1);
  }

  /** A twig with its leaves: from `at`, going `way`, `long` by `wide`, facing
      as near as it can to `face`. `light` is how much of the day gets to it. */
  twig(at, way, long, wide, face, { light = 1, as = -1, soft = 0.72 } = {}) {
    const d = unit(way);
    let side = cross(d, face);
    if (len(side) < 0.05) side = cross(d, [0.3, 0.2, 0.9]);
    side = unit(side);
    const turned = this.r.range(-0.7, 0.7);
    const up = cross(side, d);
    const s = unit(add(side.map((v) => v * Math.cos(turned)), up, Math.sin(turned)));
    let own = cross(s, d);
    if (own[0] * face[0] + own[1] * face[1] + own[2] * face[2] < 0) own = own.map((v) => -v);
    this.cards.push({ at, along: d.map((v) => v * long), side: s.map((v) => (v * wide) / 2), normal: unit(mix(own, unit(face), soft)), light, as, r: this.r() });
  }
}

/* A crown made of heaps, [x, y, z, across, up, across]: a bough to each, some
   smaller ones out of that to near the outside of it, and leaves all over. */
function crown(g, heaps, { trunk, fork, twig, wide = twig, cover = 1, droop = 0.2, lift = 0, boughs = 9, hollow = 0.45, base = [0, 0, 0], lean = 0.03, stems = false }) {
  const { r } = g;
  const top = heaps.reduce((m, h) => Math.max(m, h[1] + h[4]), 0);
  const bottom = heaps.reduce((m, h) => Math.min(m, h[1] - h[4]), top);
  const middle = [0, (top * 1.1 + bottom * 0.9) / 2, 0];
  const f = add(base, [r.range(-lean, lean) * top, fork, r.range(-lean, lean) * top]);
  // The foot of it spreads into the ground.
  if (!stems) g.wood([add(base, [0, -0.05, 0]), add(base, [0, fork * 0.07, 0])], trunk * 1.55, trunk * 1.06);
  const stem = !stems && g.wood([add(base, [0, fork * 0.07, 0]), mix(base, f, 0.38).map((v, i) => (i === 1 ? v : v + r.range(-lean, lean) * top * 0.5)), mix(base, f, 0.72), f], trunk * 1.06, trunk * 0.72);
  heaps.forEach((h, k) => {
    const c = [h[0], h[1], h[2]];
    const size = [h[3], h[4], h[5]];
    // Out of the trunk below where it is going, or straight out of the ground.
    const start = stems ? add(base, [c[0] * 0.22, 0, c[2] * 0.22]) : k === 0 ? f : stem(Math.max(0.3, Math.min(0.97, (c[1] - size[1] * 1.15) / fork)));
    const end = [c[0], c[1] + size[1] * 0.45, c[2]];
    const thick = trunk * (k === 0 ? 0.66 : 0.46);
    const main = g.bough(start, end, thick, thick * 0.3, { bend: k ? -0.06 : 0, n: 5 });
    const area = 4 * Math.PI * ((size[0] * size[2]) ** 0.8 + 2 * (size[0] * size[1]) ** 0.8) / 3;
    const n = Math.max(6, Math.round((area * 4.2 * cover) / (twig * wide)));
    const arms = Array.from({ length: boughs }, (_, i) => {
      const way = spread(i, boughs, k * 1.3 + r() * 0.5);
      if (way[1] < -0.72) return null;
      const from = main(lerp(0.3, 0.98, (way[1] + 1) / 2));
      const to = add(c, [way[0] * size[0], way[1] * size[1], way[2] * size[2]], 0.86);
      return { way, at: g.bough(from, to, thick * 0.34, thick * 0.07, { bend: way[1] > 0.4 ? 0.02 : 0.1, wobble: 0.07, n: 3 }) };
    }).filter(Boolean);
    for (let i = 0; i < n; i += 1) {
      const arm = arms[i % arms.length];
      let way;
      let at;
      if (i % 3) {
        // On one of its boughs, well out along it.
        at = arm.at(r.range(0.45, 1));
        way = unit(add(arm.way, any(r), 1.05));
      } else {
        way = spread(i, n, 0.7);
        if (way[1] < -0.8) way[1] *= -0.3;
        const deep = lerp(hollow, 0.92, Math.sqrt(r()));
        at = add(c, [way[0] * size[0], way[1] * size[1], way[2] * size[2]], deep);
        way = unit(add(way, any(r), 0.8));
      }
      way[1] += lift - droop;
      // How far out of the crown as a whole, which is how much light it has.
      const tip = add(at, unit(way), twig * 0.6);
      const out = sub(tip, middle);
      const q = [(tip[0] - c[0]) / size[0], (tip[1] - c[1]) / size[1], (tip[2] - c[2]) / size[2]];
      const far = Math.min(1.25, len(q));
      const face = unit(add(unit(out), unit(q), 0.9));
      const light = lerp(0.5, 1.08, THREE.MathUtils.smoothstep(far, 0.35, 1.05)) * lerp(0.86, 1.08, (face[1] + 1) / 2);
      const l = twig * r.range(0.78, 1.18);
      g.twig(add(at, unit(way), -l * 0.12), way, l, (l * wide) / twig, face, { light });
    }
  });
}

/* A spire of boughs, long at the bottom, each hanging a little. */
function spire(g, h, { across, trunk, from = 0.1, twig, rows = 13, each = 7 }) {
  const { r } = g;
  const stem = g.wood([[0, -0.05, 0], [0, h * 0.06, 0], [0, h * 0.4, 0], [0, h * 0.75, 0], [0, h * 0.99, 0]], trunk * 1.3, 0.015);
  for (let i = 0; i < rows; i += 1) {
    const t = i / (rows - 1);
    const y = h * lerp(from, 0.95, t ** 0.9);
    const l = across * h * (1 - t) ** 0.85 * r.range(0.9, 1.08) + 0.1 * h * 0.35;
    const n = Math.max(4, Math.round(each * (1 - t * 0.45)));
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * TAU + i * 1.1 + r.range(-0.2, 0.2);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const rise = lerp(-0.12, 0.55, t);
      const reach = l * r.range(0.85, 1.1);
      const start = stem(Math.min(0.98, (y / h) * 0.98));
      start[1] = y;
      const end = [c * reach, y + rise * reach - 0.1 * reach, s * reach];
      const arm = g.bough(start, end, 0.035 * (1 - t * 0.7), 0.008, { bend: 0.05, wobble: 0.02, n: 3 });
      const m = Math.max(1, Math.round((reach / twig) * 1.7));
      for (let q = 0; q < m; q += 1) {
        const at = arm(m === 1 ? 0.2 : (q / m) * 0.86 + 0.06);
        const turn = m === 1 ? 0 : r.range(-0.75, 0.75) * (1 - q / m);
        const [cc, ss] = [Math.cos(a + turn), Math.sin(a + turn)];
        const lt = twig * r.range(0.85, 1.15) * lerp(1, 0.75, t);
        g.twig(at, [cc, rise * 0.7 - 0.1 + r.range(-0.12, 0.1), ss], lt, lt * 0.82, unit([c * 0.55, 1, s * 0.55]), { light: lerp(0.52, 1.1, (q + 1) / m) * r.range(0.9, 1.05), soft: 0.5 });
      }
    }
  }
  for (let k = 0; k < 3; k += 1) g.twig([0, h * 0.9, 0], [r.range(-0.1, 0.1), 1, r.range(-0.1, 0.1)], h * 0.12, h * 0.06, [Math.cos(k * 2), 0.4, Math.sin(k * 2)], { light: 1.05 });
}

/* A column: sprays going up all round, close enough that one cannot see in. */
function column(g, h, { across, trunk, twig, from = 0.05, top = 1, cover = 1, up = 1.5, core = null }) {
  const { r } = g;
  g.wood([[0, -0.05, 0], [0, h * 0.12, 0], [0, h * 0.5, 0], [0, h * 0.92, 0]], trunk * 1.25, 0.02);
  const wideAt = (t) => across * h * Math.min(1, (t * 7) ** 0.6) * (1 - t ** 2.6) ** 0.8;
  const n = Math.round((h * across * h * 23 * cover) / (twig * twig));
  for (let i = 0; i < n; i += 1) {
    const t = 1 - Math.sqrt(1 - (i + r()) / n) * 0.999;
    const y = h * lerp(from, top * 0.95, 1 - t);
    const a = i * 2.39996 + r.range(-0.4, 0.4);
    const w = wideAt((y / h - from) / (1 - from));
    const deep = i % 4 ? r.range(0.72, 1) : r.range(0.3, 0.7);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const l = twig * r.range(0.8, 1.2) * lerp(1, 0.7, y / h);
    g.twig([c * w * deep, y, s * w * deep], [c + r.range(-0.4, 0.4), up + r.range(-0.3, 0.3), s + r.range(-0.4, 0.4)], l, l * 0.8, [c, 0.25, s], { light: lerp(0.5, 1.06, deep) * r.range(0.88, 1.08), soft: 0.8 });
  }
  if (core) for (let i = 0; i < 9; i += 1) { // what one would see through to, if one could
    const a = i * 2.4;
    g.twig([0, h * (0.05 + i * 0.09), 0], [Math.cos(a) * 0.2, 1, Math.sin(a) * 0.2], h * 0.24, across * h * 1.7, [Math.cos(a), 0.1, Math.sin(a)], { light: 0.34 });
  }
}

/* A fan palm: leaves like hands on long stalks, and under them the dead ones,
   which hang where they were. */
function palm(g, h, { trunk, leaves, long, skirt = 0, coat = '' }) {
  const { r } = g;
  const crownAt = h * 0.84;
  g.wood([[0, -0.05, 0], [0, h * 0.05, 0]], trunk * 1.5, trunk);
  g.wood([[0, h * 0.05, 0], [h * 0.006, h * 0.4, 0], [0, crownAt, 0]], trunk, trunk * 0.86);
  const [dead, live] = [SPRIGS.indexOf('deadfan'), SPRIGS.indexOf('fan')];
  for (let i = 0; i < skirt; i += 1) {
    const t = i / skirt;
    const a = i * 2.39996 + r.range(-0.3, 0.3);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const y = crownAt - t * h * 0.5;
    const l = long * r.range(0.8, 1.1) * lerp(1.05, 0.62, t);
    g.twig([c * trunk * 0.9, y, s * trunk * 0.9], [c * lerp(0.75, 0.2, t), -1, s * lerp(0.75, 0.2, t)], l, l * 0.92, [c, 0.35, s], { light: r.range(0.55, 0.95), as: dead, soft: 0.7 });
  }
  for (let i = 0; i < leaves; i += 1) {
    const f = i / (leaves - 1);
    const a = i * 2.39996 + r.range(-0.15, 0.15);
    const lift = -0.75 + 2.1 * f;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const o = [c * Math.cos(lift), Math.sin(lift), s * Math.cos(lift)];
    const root = [c * trunk * 0.7, crownAt - 0.08 + f * 0.25, s * trunk * 0.7];
    const l = long * r.range(0.85, 1.12);
    // Half of a leaf's length is its stalk, and the hand at the end of it nods.
    g.twig(root, add(o, [0, -0.12, 0]), l, l * 0.94, unit(add([0, 1, 0], o, 0.35)), { light: lerp(0.72, 1.08, f), as: i < 2 ? dead : live, soft: 0.45 });
  }
  return coat;
}

/* The kinds there are, each at the height it was grown at; planted taller or
   shorter it is the same tree, larger. `sprig` is what it has on it, `when`
   whether that is there all year, falls, comes after flowers, or lies down
   under the snow. */
const round = (h) => [
  [0, h * 0.68, 0, h * 0.29, h * 0.28, h * 0.29], [h * 0.19, h * 0.54, h * 0.06, h * 0.2, h * 0.19, h * 0.2],
  [-h * 0.17, h * 0.58, -h * 0.09, h * 0.19, h * 0.18, h * 0.19], [-h * 0.03, h * 0.56, h * 0.2, h * 0.17, h * 0.16, h * 0.17],
];
export const KINDS = {
  round: { h: 5.6, forms: 3, sprigs: ['walnut', 'mulberry'], when: 1, bark: ['#8a7a66', '#7c6c59', '#94846e'], grow: (g, h) => crown(g, round(h), { trunk: 0.2, fork: h * 0.36, twig: 0.66, wide: 0.6, cover: 0.86, droop: 0.12 }) },
  fruit: { h: 3.5, forms: 3, sprigs: ['oval'], when: 2, bark: ['#75624f', '#7d6a56'], grow: (g, h) => crown(g, [[0, h * 0.67, 0, h * 0.24, h * 0.25, h * 0.24], [h * 0.15, h * 0.57, h * 0.05, h * 0.17, h * 0.17, h * 0.17], [-h * 0.14, h * 0.58, -h * 0.07, h * 0.17, h * 0.17, h * 0.17]], { trunk: 0.1, fork: h * 0.33, twig: 0.46, wide: 0.42, cover: 0.8, droop: 0.1 }) },
  cypress: { h: 6.4, forms: 2, sprigs: ['cypress'], when: 0, bark: ['#7d6a56'], grow: (g, h) => column(g, h, { across: 0.115, trunk: 0.13, twig: 0.5, cover: 0.95, core: true }) },
  poplar: { h: 8, forms: 2, sprigs: ['poplar'], when: 1, bark: ['#8d8674', '#7f7867'], grow: (g, h) => { column(g, h, { across: 0.12, trunk: 0.18, twig: 0.6, from: 0.15, cover: 1.5, up: 1.1 }); } },
  pine: { h: 7, forms: 3, sprigs: ['fir'], when: 0, bark: ['#6b5746'], grow: (g, h) => spire(g, h, { across: 0.25, trunk: 0.17, twig: 0.8, rows: 17, each: 8 }) },
  magnolia: { h: 4.8, forms: 2, sprigs: ['broad'], when: 0, bark: ['#8a8072'], grow: (g, h) => crown(g, [[0, h * 0.6, 0, h * 0.25, h * 0.36, h * 0.25], [h * 0.08, h * 0.42, -h * 0.05, h * 0.2, h * 0.2, h * 0.2]], { trunk: 0.15, fork: h * 0.24, twig: 0.5, wide: 0.44, cover: 0.85, droop: -0.05, boughs: 11 }) },
  palm: { h: 4.7, forms: 2, sprigs: ['fan'], when: 0, bark: ['#7d6a52'], grow: (g, h) => palm(g, h, { trunk: 0.15, leaves: 26, long: 1.5, skirt: 9 }) },
};
/* What is not a tree. A roof of vines comes in squares of 1.7 m, a hedge in
   lengths of 1.3, a row in the kitchen garden all in one. */
function canopy(g, w, { twig = 0.4, n = 64, hang = 0.2 } = {}) {
  const { r } = g;
  for (let i = 0; i < 2; i += 1) {
    const z = (i - 0.5) * w * 0.55 + r.range(-0.1, 0.1);
    g.bough([-w * 0.58, 0.02, z], [w * 0.58, 0.05, z + r.range(-0.3, 0.3)], 0.018, 0.011, { bend: 0.03, wobble: 0.05 });
  }
  for (let i = 0; i < n; i += 1) {
    const a = r() * TAU;
    const low = i % 4 === 0;
    const [x, z] = [((i * 0.618) % 1 - 0.5) * w * 1.04, (((i * 0.7549) % 1) - 0.5) * w * 1.04];
    g.twig([x, low ? 0.02 : r.range(0.04, 0.2), z], [Math.cos(a), low ? -0.55 - r() * hang * 3 : r.range(-0.25, 0.3), Math.sin(a)], twig * r.range(0.8, 1.2), twig * r.range(0.8, 1.1), [r.range(-0.4, 0.4), 1, r.range(-0.4, 0.4)], { light: low ? r.range(0.5, 0.7) : r.range(0.8, 1.1), soft: 0.55 });
  }
}
/* Clipped: a box of it `l` long, `h` high and `w` through. */
function clipped(g, l, h, w, { n = 96, twig = 0.26 } = {}) {
  const { r } = g;
  for (let i = 0; i < n; i += 1) {
    const x = (((i * 0.618) % 1) - 0.5) * l;
    const over = i % 5 < 2;
    const s = i % 2 ? 1 : -1;
    const y = h * (over ? r.range(0.74, 0.88) : r.range(0.04, 0.78));
    const at = [x, y, over ? r.range(-0.42, 0.42) * w : s * r.range(0.32, 0.42) * w];
    const way = over ? [r.range(-1, 1), 0.55, r.range(-1, 1)] : [r.range(-0.9, 0.9), r.range(0.3, 1), s * 0.42];
    g.twig(at, way, twig * r.range(0.85, 1.2), twig * r.range(0.8, 1.05), over ? [0, 1, s * 0.3] : [0, 0.45, s], { light: lerp(0.5, 1.08, y / h) * r.range(0.9, 1.06), soft: 0.72 });
  }
}
/* A row of anything: `n` plants, each some cards stood round a point, leaning
   out by `lean`. */
function row(g, l, n, { h, each, wide, lean = [0, 0.1] }) {
  const { r } = g;
  for (let k = 0; k < n; k += 1) {
    const x = (k / (n - 1) - 0.5) * l + r.range(-0.04, 0.04);
    const tall = h * r.range(0.78, 1.12);
    const turn = r() * TAU;
    for (let i = 0; i < each; i += 1) {
      const a = turn + (i / each) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const out = r.range(...lean);
      g.twig([x, 0, 0], [c * out, 1, s * out], tall * r.range(0.9, 1.06), wide * r.range(0.9, 1.1), out > 0.3 ? [-c * 0.5, 1, -s * 0.5] : [-s, 0.5, c], { light: r.range(0.82, 1.06), soft: 0.5 });
    }
  }
}
/* A round bed of flowers, 1 m across. */
function bed(g) {
  const { r } = g;
  for (let i = 0; i < 40; i += 1) {
    const q = 0.5 * Math.sqrt((i + 0.5) / 40);
    const a = i * 2.39996;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const b = r() * TAU;
    g.twig([c * q, 0, s * q], [c * q * 0.7 + Math.cos(b) * 0.1, 1, s * q * 0.7 + Math.sin(b) * 0.1], r.range(0.26, 0.36), 0.3, [Math.sin(b), 1, Math.cos(b)], { light: r.range(0.85, 1.08), soft: 0.5 });
  }
}
Object.assign(KINDS, {
  oak: { h: 9.4, forms: 1, sprigs: ['walnut'], when: 1, bark: ['#6f5c47'], grow: (g, h) => {
    const heaps = [];
    for (const [y, off, n, size] of [[0.23, 0.225, 6, 0.125], [0.38, 0.235, 6, 0.135], [0.53, 0.175, 5, 0.13], [0.68, 0.11, 4, 0.115], [0.8, 0.045, 3, 0.1]]) {
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * TAU + y * 9;
        const s = h * size * g.r.range(0.9, 1.12);
        heaps.push([Math.cos(a) * h * off, h * (y + g.r.range(-0.02, 0.02)), Math.sin(a) * h * off, s, s * 0.82, s]);
      }
    }
    heaps.push([0, h * 0.9, 0, h * 0.06, h * 0.095, h * 0.06]);
    crown(g, heaps, { trunk: 0.36, fork: h * 0.84, twig: 0.74, wide: 0.68, cover: 0.62, boughs: 6, droop: 0.15, lean: 0.01 });
  } },
  greatpalm: { h: 8.6, forms: 1, sprigs: ['fan'], when: 0, bark: ['#6d5a45'], grow: (g, h) => {
    palm(g, h, { trunk: 0.19, leaves: 46, long: h * 0.25, skirt: 64 });
    g.wood([[0, h * 0.46, 0], [0, h * 0.62, 0], [0, h * 0.8, 0]], 0.24, 0.5); // so that the gaps between the rags are not sky
  } },
  hazel: { h: 3.3, forms: 3, sprigs: ['hazel'], when: 1, bark: ['#7a664c', '#86725a'], grow: (g, h) => crown(g, Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * TAU + g.r();
    const k = h * g.r.range(0.24, 0.31);
    return [Math.cos(a) * h * 0.2, h * g.r.range(0.46, 0.68), Math.sin(a) * h * 0.2, k, k * 0.95, k];
  }), { stems: true, trunk: 0.085, fork: h * 0.4, twig: 0.46, wide: 0.42, cover: 0.72, boughs: 6, droop: 0.05 }) },
  vines: { h: 1.7, forms: 3, sprigs: ['vine'], when: 1, bark: ['#74604a'], reach: 110, grow: (g, w) => canopy(g, w) },
  hedge: { h: 1.3, forms: 2, sprigs: ['oval'], when: 0, bark: ['#6b5746'], reach: 60, grow: (g, l) => clipped(g, l, 0.66, 0.58) },
  tea: { h: 1.8, forms: 3, sprigs: ['oval'], when: 0, bark: ['#6b5746'], reach: 75, grow: (g, l) => clipped(g, l, 0.7, 0.86, { n: 128, twig: 0.28 }) },
  // Out of town: what stands in a field, and along a road nobody mows.
  bush: { h: 0.9, forms: 3, sprigs: ['hazel', 'oval'], when: 1, bark: ['#7a664c'], reach: 90, grow: (g, h) => crown(g, [[0, h * 0.5, 0, h * 0.52, h * 0.46, h * 0.52], [h * 0.36, h * 0.4, h * 0.1, h * 0.36, h * 0.34, h * 0.36]], { stems: true, trunk: 0.03, fork: h * 0.3, twig: 0.34, wide: 0.32, cover: 0.7, boughs: 7, droop: 0 }) },
  tussock: { h: 0.45, forms: 3, sprigs: ['grass', 'grass', 'hay'], when: 3, bark: ['#7a664c'], reach: 42, grow: (g, h) => { for (let i = 0; i < 26; i += 1) { const a = i * 2.4; const q = 0.6 * Math.sqrt(i / 26); const [c, s] = [Math.cos(a), Math.sin(a)]; g.twig([c * q, 0, s * q], [c * q * 0.5 + g.r.range(-0.15, 0.15), 1, s * q * 0.5 + g.r.range(-0.15, 0.15)], h * g.r.range(0.75, 1.15) * (1 - q * 0.6), h * 0.9, [c * 0.4, 1, s * 0.4], { light: g.r.range(0.8, 1.1), soft: 0.3 }); } } },
  maize: { h: 1.5, forms: 2, sprigs: ['maize'], when: 1, bark: ['#6b7a3c'], reach: 90, grow: (g) => row(g, 2.6, 9, { h: 1.5, each: 3, wide: 1.05 }) },
  greens: { h: 0.35, forms: 3, sprigs: ['lettuce', 'weed', 'frond'], when: 1, bark: ['#6b7a3c'], reach: 45, grow: (g) => row(g, 2.6, 8, { h: 0.34, each: 7, wide: 0.27, lean: [0.35, 1.1] }) },
  pinks: { h: 1, forms: 2, sprigs: ['pink'], when: 1, bark: ['#6b7a3c'], reach: 60, grow: bed },
  golds: { h: 1, forms: 2, sprigs: ['gold'], when: 1, bark: ['#6b7a3c'], reach: 60, grow: bed },
  daisies: { h: 1, forms: 2, sprigs: ['daisy'], when: 1, bark: ['#6b7a3c'], reach: 60, grow: bed },
});
/* Roses: a bush of them, one on a stem by itself, and one up a wall, which is
   `h` high and has the wall behind it. */
function climbing(g, h) {
  const { r } = g;
  for (let i = 0; i < 4; i += 1) {
    const x = (i - 1.5) * h * 0.19 + r.range(-0.05, 0.05);
    g.bough([x * 0.3, 0, 0.04], [x, h * r.range(0.78, 0.96), 0.07], 0.02, 0.007, { bend: 0.03, wobble: 0.05, n: 5 });
  }
  for (let i = 0; i < 140; i += 1) {
    const y = h * lerp(0.1, 0.97, Math.sqrt((i + 0.5) / 140));
    const x = (((i * 0.618) % 1) - 0.5) * h * lerp(0.34, 0.78, y / h);
    g.twig([x, y - 0.1, r.range(0.05, 0.16)], [r.range(-0.9, 0.9), r.range(-0.1, 1), r.range(0.15, 0.7)], r.range(0.24, 0.33), 0.29, [0, 0.3, 1], { light: lerp(0.72, 1.08, y / h), soft: 0.6 });
  }
}
Object.assign(KINDS, {
  rose: { h: 1.1, forms: 4, sprigs: ['rosered'], when: 4, bark: ['#5d6b3a', '#6a5c40'], reach: 100, grow: (g, h) => crown(g, Array.from({ length: 4 }, (_, i) => {
    const a = (i / 4) * TAU + g.r();
    const k = h * g.r.range(0.25, 0.31);
    return [Math.cos(a) * h * 0.2, h * g.r.range(0.48, 0.68), Math.sin(a) * h * 0.2, k, k, k];
  }), { stems: true, trunk: 0.03, fork: h * 0.3, twig: 0.3, wide: 0.28, cover: 0.62, boughs: 5, droop: 0, lift: 0.15 }) },
  standard: { h: 1.5, forms: 2, sprigs: ['rosered'], when: 4, bark: ['#6a5c40'], reach: 100, grow: (g, h) => crown(g, [[0, h * 0.78, 0, h * 0.2, h * 0.18, h * 0.2], [h * 0.05, h * 0.7, -h * 0.04, h * 0.17, h * 0.15, h * 0.17]], { trunk: 0.028, fork: h * 0.66, twig: 0.28, wide: 0.27, cover: 0.8, boughs: 6, droop: 0.1, lean: 0.01 }) },
  climber: { h: 2.4, forms: 2, sprigs: ['rosered'], when: 4, bark: ['#6a5c40'], reach: 120, grow: climbing },
});
const WHEN = { always: 0, falls: 1, flowers: 2, dies: 3, blooms: 4, hardy: 5 };

/* -------------------------------------------------------------------- */
/* A grove of them                                                       */
/* -------------------------------------------------------------------- */

const SEASONS = /* glsl */`
uniform float uTime; uniform float uWind;
uniform float uWinter; uniform float uSpring; uniform float uAutumn;`;

/* Where a corner of a twig goes. */
const CARD = /* glsl */`
uniform highp sampler2D cards;
attribute vec4 iAt;   // where it stands, and turned how far
attribute vec4 iWhat; // how big, its first twig, how many of them of all it has, and what they are twigs of
attribute vec4 iTone; // its own colour, and which way that turns
varying vec2 vSprig;
varying vec3 vTone;
varying vec4 vTurn; // hue, by itself, snowed on, how far off
${SEASONS}
const vec4 SPRIG[ ${SPRIGS.length} ] = vec4[]( ${SPRIGS.map((n) => `vec4( ${sprigAt(n).map((v) => v.toFixed(5)).join(', ')} )`).join(', ')} );
vec4 line( int i ) { return texelFetch( cards, ivec2( i % ${WIDTH}, i / ${WIDTH} ), 0 ); }
void twig( out vec3 at, out vec3 facing ) {
  int i = ( int( iWhat.y ) + int( position.z ) ) * ${PER_CARD};
  vec4 a = line( i ); vec4 b = line( i + 1 ); vec4 c = line( i + 2 ); vec4 d = line( i + 3 );
  float much = iWhat.z;
  // The last few of those it has are on their way in or out.
  float here = clamp( ( much - c.w ) / ( 0.14 * much ) + 0.001, 0.0, 1.0 );
  float kind = floor( iWhat.w / 32.0 );
  if ( kind > 2.5 && kind < 3.5 && uWinter > 0.5 && fract( b.w * 9.1 ) > 0.12 ) here = 0.0; // under the snow
  // And one that is right in front of the lens would be all there was to see.
  here *= smoothstep( 0.5, 1.2, distance( cameraPosition, iAt.xyz + a.xyz * iWhat.x ) );
  float grown = min( 2.7, pow( much, -0.46 ) );
  vec3 base = a.xyz - b.xyz * ( grown - 1.0 ) * 0.42;
  vec2 corner = position.xy;
  vec3 off = ( b.xyz * corner.y + c.xyz * corner.x ) * grown;
  // Not quite flat: a sheet of paper that has been in a pocket.
  off += normalize( cross( c.xyz, b.xyz ) ) * ( corner.x * ( corner.y - 0.5 ) ) * length( c.xyz ) * 0.5 * grown;
  float as = d.w >= 0.0 ? d.w : mod( iWhat.w, 32.0 );
  if ( d.w < 0.0 && kind > 0.5 && kind < 2.5 && uWinter > 0.5 ) as = ${SPRIGS.indexOf('twig')}.0;
  if ( d.w < 0.0 && kind > 1.5 && kind < 2.5 && uSpring > 0.5 && fract( b.w * 7.13 ) < 0.86 ) as = ${SPRIGS.indexOf('blossom')}.0;
  // Roses begin in the spring, are at their best in summer and go on into the autumn; the rest of the bush is leaves.
  if ( d.w < 0.0 && kind > 3.5 ) {
    if ( uWinter > 0.5 && kind < 4.5 ) as = ${SPRIGS.indexOf('twig')}.0; // but for the hardy ones
    else if ( fract( b.w * 7.13 ) > 0.36 + 0.16 * ( 1.0 - max( uSpring, uAutumn ) ) ) as = ${SPRIGS.indexOf('oval')}.0;
  }
  vec4 s = SPRIG[ int( as + 0.5 ) ];
  vSprig = s.xy + s.zw * vec2( ( b.w < 0.5 ? corner.x : - corner.x ) * 0.495 + 0.5, corner.y * 0.992 + 0.004 );
  // Every twig shivers by itself, and the whole tree leans.
  float t = uTime + b.w * 40.0;
  off += ( sin( t * 3.1 ) * c.xyz * 0.5 + normalize( cross( c.xyz, b.xyz ) ) * sin( t * 2.3 + 1.0 ) * length( b.xyz ) * 0.09 ) * corner.y * ( 0.25 + 0.75 * uWind );
  at = ( base + off * here ) * iWhat.x;
  float gust = sin( uTime * 1.3 + iAt.x * 0.21 + iAt.z * 0.17 ) + 0.5 * sin( uTime * 2.9 + iAt.x * 0.9 - iAt.z * 0.7 );
  at.xz += vec2( 0.05, 0.03 ) * gust * uWind * smoothstep( 0.6, 5.0, at.y );
  float cy = cos( iAt.w ); float sy = sin( iAt.w );
  mat3 yaw = mat3( cy, 0.0, - sy, 0.0, 1.0, 0.0, sy, 0.0, cy );
  at = yaw * at + iAt.xyz;
  facing = yaw * d.xyz;
  vTone = iTone.rgb * a.w * mix( 0.9, 1.1, fract( b.w * 3.7 ) );
  vTurn = vec4( clamp( iTone.w + ( fract( b.w * 13.0 ) - 0.5 ) * 0.7, 0.0, 1.0 ), kind, facing.y, 0.0 );
}`;
const LEAF_ALPHA = /* glsl */`
  vec4 leafy = texture2D( sprigs, vSprig );
  {
    // Smaller and smaller pictures of a leaf have more and more air mixed in.
    vec2 q = vSprig * vec2( textureSize( sprigs, 0 ) );
    float lod = 0.5 * log2( max( max( dot( dFdx( q ), dFdx( q ) ), dot( dFdy( q ), dFdy( q ) ) ), 1.0 ) );
    leafy.a *= 1.0 + lod * 0.28;
  }`;

const ONE_SIDED = 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;';

/* Where a point round a length of wood goes. */
const STICK = /* glsl */`
uniform highp sampler2D sticks; uniform float sides;
attribute vec4 iAt; attribute vec4 iWhat; attribute vec4 iTone;
attribute float which;
${SEASONS}
vec4 line( int i ) { return texelFetch( sticks, ivec2( i % ${WIDTH}, i / ${WIDTH} ), 0 ); }
void stick( out vec3 at, out vec3 facing, out vec2 bark ) {
  int i = ( int( iWhat.y ) + int( which ) ) * ${PER_STICK};
  vec4 a = line( i ); vec4 b = line( i + 1 ); vec4 c = line( i + 2 );
  vec3 dir = normalize( b.xyz - a.xyz );
  vec3 u = normalize( cross( dir, abs( dir.z ) > 0.98 ? vec3( 1.0, 0.0, 0.0 ) : vec3( 0.0, 0.05, 1.0 ) ) );
  vec3 w = cross( dir, u );
  facing = u * position.x + w * position.y;
  float end = floor( position.z );
  float round_ = position.z - end;
  // Far off, only the thick ones.
  float here = step( c.w, iWhat.z );
  float thick = mix( a.w, b.w, end );
  // With three sides it is as thin again from one side as from another.
  thick *= sides;
  // A little past its own ends, so that there is no crack where two meet at an angle.
  at = ( mix( a.xyz, b.xyz, end ) + dir * ( end - 0.5 ) * thick * 0.7 + facing * thick * here ) * iWhat.x;
  bark = vec2( mix( c.x, c.y, end ), round_ * 2.0 * c.z ) * vec2( iWhat.x, 1.0 ) + iAt.xz * 0.37;
  float gust = sin( uTime * 1.3 + iAt.x * 0.21 + iAt.z * 0.17 ) + 0.5 * sin( uTime * 2.9 + iAt.x * 0.9 - iAt.z * 0.7 );
  at.xz += vec2( 0.05, 0.03 ) * gust * uWind * smoothstep( 0.6, 5.0, at.y );
  float cy = cos( iAt.w ); float sy = sin( iAt.w );
  mat3 yaw = mat3( cy, 0.0, - sy, 0.0, 1.0, 0.0, sy, 0.0, cy );
  at = yaw * at + iAt.xyz;
  facing = yaw * facing;
}`;

/* A camera held at shoulder height walks into what she walks under. A leaf with
   its nose against the lens is not in the picture, and nor are those that are
   between it and her: whoever was holding it would have put them aside. */
export const HER = { value: new THREE.Vector4(0, 0, -4, 0) }; // from the camera, and how much it matters
const ASIDE = /* glsl */`
  uniform vec4 uHer;
  float inThePicture( vec3 toLens ) {
    float much = smoothstep( 0.5, 1.7, length( toLens ) );
    if ( uHer.w > 0.0 ) {
      float along = - dot( toLens, uHer.xyz ) / dot( uHer.xyz, uHer.xyz );
      vec3 off = - toLens - uHer.xyz * along;
      much *= 1.0 - uHer.w * ( 1.0 - smoothstep( 0.24, 0.62, length( off * vec3( 1.0, 0.62, 1.0 ) ) ) ) * ( 1.0 - smoothstep( 0.8, 0.95, along ) );
    }
    return much;
  }`;

/** The same paint for a mesh with sprigs on it and nothing cleverer: the crops
    in the beds (crops.js). */
export function sprigPaint(more) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.72, metalness: 0, alphaTest: 0.45, alphaToCoverage: true, ...more });
  m.defines = { ...m.defines, THROUGH: 1 };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uHer = HER;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${ASIDE}`)
      .replace('#include <map_fragment>', `${LEAF_ALPHA.replaceAll('sprigs', 'map').replaceAll('vSprig', 'vMapUv')}
        diffuseColor *= leafy; diffuseColor.a *= inThePicture( vViewPosition );
        { // No leaf is as green as paint.
          float green = clamp( ( diffuseColor.g - max( diffuseColor.r, diffuseColor.b ) ) / max( diffuseColor.g, 0.01 ) * 5.0, 0.0, 1.0 );
          diffuseColor.rgb = mix( diffuseColor.rgb, dot( diffuseColor.rgb, vec3( 0.36, 0.56, 0.08 ) ) * vec3( 1.02, 1.0, 0.56 ), 0.34 * green );
        }`)
      .replace('#include <normal_fragment_begin>', ONE_SIDED);
  };
  return m;
}

/** `look` is townlook.js's, for the season and the wind and what bark is made
    of. `near` is how far off a tree starts to be drawn with fewer twigs, and
    `dots` says how many the picture is high. */
export function buildGrove({ look, surfaces, near = 16, sprigs = 256, lean = 4, dots = () => 900 }) {
  const sheet = buildSprigs({ size: sprigs, lean });
  const forms = new Map(); // what has been grown, by name
  const planted = [];

  function grown(name, h, grow, seed) {
    if (!forms.has(name)) {
      const g = new Growth(seed);
      grow(g, h);
      /* In no order, so that some of them are a fair sample of them all. But
         the thickest wood first. */
      for (let i = g.cards.length - 1; i > 0; i -= 1) { const j = Math.floor(g.r() * (i + 1)); [g.cards[i], g.cards[j]] = [g.cards[j], g.cards[i]]; }
      g.sticks.sort((a, b) => b.r0 - a.r0);
      forms.set(name, { name, h, cards: g.cards, sticks: g.sticks, firstCard: 0, firstStick: 0 });
    }
    return forms.get(name);
  }

  const paint = new THREE.Color();
  /** Plants one. `kind` is a name in KINDS, or one of its own: { name, h, grow,
      sprigs, when, bark }. `at` is [x, z] or [x, y, z]. What comes back can be made
      larger and smaller afterwards, and is not there while its `reach` is 0. */
  function plant(kind, at, { h, yaw = 0, seed = 1, tone = null, bark = null, sprig = null, lime = false } = {}) {
    const k = typeof kind === 'string' ? KINDS[kind] : kind;
    const r = dice(seed * 7 + 3);
    const n = Math.floor(r() * (k.forms ?? 1));
    const form = grown(`${k.name ?? kind}:${n}`, k.h, k.grow, (k.seed ?? 40) + n * 17 + (k.name ?? kind).length);
    const light = r.range(0.88, 1.12);
    const warm = r.range(-0.08, 0.1);
    paint.set(bark ?? r.pick(k.bark));
    const one = {
      form, x: at[0], y: at.length > 2 ? at[1] : 0, z: at[at.length - 1], yaw, size: (h ?? k.h) / k.h, tall: h ?? k.h, reach: k.reach ?? 1e9,
      sprig: SPRIGS.indexOf(sprig ?? k.sprigs[Math.floor(r() * k.sprigs.length)]) + 32 * (typeof k.when === 'string' ? WHEN[k.when] : k.when),
      tone: tone ?? [light * (1 + warm), light, light * (1 - warm)], hue: r(), bark: [paint.r + (lime ? 2 : 0), paint.g, paint.b], // whitewashed, as far up as a brush goes
    };
    planted.push(one);
    return one;
  }

  /* ---------------------------------------------------------------- */

  const uniforms = { cards: { value: null }, sticks: { value: null }, sprigs: { value: sheet } };
  const table = (rows, per, put) => {
    const high = Math.max(1, Math.ceil((rows.length * per) / WIDTH));
    const data = new Float32Array(WIDTH * high * 4);
    rows.forEach((row, i) => data.set(put(row), i * per * 4));
    const t = new THREE.DataTexture(data, WIDTH, high, THREE.RGBAFormat, THREE.FloatType);
    t.needsUpdate = true;
    return t;
  };

  const leafPaint = new THREE.MeshStandardMaterial({ name: 'leaves', side: THREE.DoubleSide, roughness: 0.62, metalness: 0, alphaTest: 0.45, alphaToCoverage: true });
  leafPaint.defines = { ...leafPaint.defines, THROUGH: 1 };
  leafPaint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, look.uniforms, uniforms, { uHer: HER });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${CARD}`)
      .replace('#include <beginnormal_vertex>', 'vec3 twigAt; vec3 objectNormal; twig( twigAt, objectNormal );')
      .replace('#include <begin_vertex>', 'vec3 transformed = twigAt;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D sprigs;
        varying vec2 vSprig; varying vec3 vTone; varying vec4 vTurn;
        uniform float uSnow; uniform float uAutumn; uniform float uWinter; uniform float uSpring;
        ${ASIDE}`)
      .replace('#include <map_fragment>', `${LEAF_ALPHA}
        diffuseColor = vec4( leafy.rgb * vTone, leafy.a * inThePicture( vViewPosition ) );
        {
          float green = clamp( ( leafy.g - max( leafy.r, leafy.b ) ) / max( leafy.g, 0.01 ) * 5.0, 0.0, 1.0 );
          float bright = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) );
          vec3 turned = mix( vec3( 1.9, 1.25, 0.16 ), vec3( 1.95, 0.52, 0.12 ), smoothstep( 0.35, 0.9, vTurn.x ) ) * bright * 1.5;
          diffuseColor.rgb = mix( diffuseColor.rgb, turned, uAutumn * green * step( 0.5, vTurn.y ) * ( vTurn.y > 3.5 ? 0.4 : 1.0 ) * ( 0.72 + 0.28 * vTurn.x ) );
          diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.12, 1.12, 0.88 ), uSpring * green * step( 0.5, vTurn.y ) );
          diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.82, 0.84, 0.84 ), uWinter * step( vTurn.y, 0.5 ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, dot( diffuseColor.rgb, vec3( 0.36, 0.56, 0.08 ) ) * vec3( 1.02, 1.0, 0.56 ), 0.34 * green ); // nor is any leaf
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.87, 0.875, 0.895 ), uSnow * smoothstep( 0.1, 0.75, vTurn.z ) * ( vTurn.y > 4.5 ? 0.12 : vTurn.y > 0.5 ? 0.45 : 0.75 ) );
        }`)
      /* A crown is lit as the round thing it is, not a card at a time, and has
         no wrong side. */
      .replace('#include <normal_fragment_begin>', ONE_SIDED);
  };
  const leafShade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, name: 'leaves-shade' });
  leafShade.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, look.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${CARD}`)
      .replace('#include <begin_vertex>', 'vec3 transformed; vec3 unused; twig( transformed, unused );');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D sprigs; varying vec2 vSprig;')
      .replace('#include <map_fragment>', `${LEAF_ALPHA}\n\tdiffuseColor.a = leafy.a;`);
  };

  const barkOf = surfaces && surfaceUniforms(surfaces);
  const woodOf = (sides) => {
    const paint = new THREE.MeshStandardMaterial({ name: 'boughs', roughness: 0.95, metalness: 0 });
    paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, look.uniforms, uniforms, { sides: { value: sides } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${STICK}\nvarying vec3 vTone; varying float vUp; varying float vHigh;`)
      .replace('#include <beginnormal_vertex>', 'vec3 woodAt; vec3 objectNormal; vec2 woodBark; stick( woodAt, objectNormal, woodBark ); vTone = iTone.rgb; vUp = objectNormal.y; vHigh = woodAt.y - iAt.y;')
      .replace('#include <begin_vertex>', 'vec3 transformed = woodAt;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTone; varying float vUp; varying float vHigh; uniform float uSnow;')
      .replace('#include <color_fragment>', `if ( dot( vViewPosition, vViewPosition ) < 0.5 ) discard; // nor a bough against it
        float limed = step( 1.5, vTone.r ); diffuseColor.rgb = vTone - vec3( 2.0 * limed, 0.0, 0.0 );
        ${barkOf ? '#surface' : ''}
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.74, 0.73, 0.68 ) * ( 0.8 + 0.2 * smoothstep( 0.0, 0.35, vHigh ) ), 0.9 * limed * ( 1.0 - smoothstep( 1.0, 1.06, vHigh ) ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.87, 0.875, 0.895 ), uSnow * smoothstep( 0.45, 0.85, vUp ) );`);
    if (barkOf) putSurfacesOn(shader, barkOf, { stuff: 'bark', at: 'woodBark' });
  };
    paint.customProgramCacheKey = () => 'boughs';
    return paint;
  };
  const [woodPaint, ...woodThin] = [1, 1.1, 1.2].map(woodOf);
  const woodShade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, name: 'boughs-shade' });
  woodShade.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, look.uniforms, uniforms, { sides: { value: 1.2 } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${STICK}`)
      .replace('#include <begin_vertex>', 'vec3 transformed; vec3 unused; vec2 unused2; stick( transformed, unused, unused2 );');
  };

  const instanced = (room) => {
    const geo = new THREE.InstancedBufferGeometry();
    const lists = ['iAt', 'iWhat', 'iTone'].map((name) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      return a;
    });
    geo.instanceCount = 0;
    return { geo, lists, room };
  };
  function bunch(room) {
    const it = instanced(room);
    const p = [];
    const index = [];
    for (let k = 0; k < BUNCH; k += 1) {
      for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) p.push(x, y, k);
      const o = k * 4;
      index.push(...(k % 2 ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 1, o + 3, o + 1, o + 2, o + 3]));
    }
    it.geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    it.geo.setIndex(index);
    return it;
  }
  function faggot(room, ROUND) {
    const it = instanced(room);
    const p = [];
    const which = [];
    const index = [];
    for (let k = 0; k < STICKS; k += 1) {
      const o = p.length / 3;
      for (let e = 0; e < 2; e += 1) for (let i = 0; i <= ROUND; i += 1) {
        const a = (i / ROUND) * TAU;
        p.push(Math.cos(a), Math.sin(a), e + (i / ROUND) * 0.5); // which end, and so far round
        which.push(k);
      }
      for (let i = 0; i < ROUND; i += 1) { const [a, b, c, d] = [o + i, o + i + 1, o + ROUND + 1 + i, o + ROUND + 2 + i]; index.push(a, c, b, b, c, d); }
    }
    it.geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    it.geo.setAttribute('which', new THREE.Float32BufferAttribute(which, 1));
    it.geo.setIndex(index);
    return it;
  }

  const group = new THREE.Group();
  group.name = 'grove';
  let leaves = null;
  let wood = null; // one for each of SIDES
  let shade = null; // what is in the shadow picture round her: { leaves, wood }
  let wide = null; // and in the wide one
  const sets = () => [leaves, ...wood, shade.leaves, shade.wood, wide.leaves, wide.wood];
  let counts = null; // of bunches: in the picture, and near enough to throw a shadow into it, and all
  /* The most of them there can be to draw, wherever it is looked at from, seeing `far`. */
  function mostOf(far, size) {
    const SIDE = 60; const counted = new Map(); let most = 0;
    for (const t of planted) {
      const [r, n] = [Math.min(far + t.tall, t.reach < 1 ? 1e9 : t.reach) + SIDE * 0.71, size(t)];
      if (r > 1e5) return planted.reduce((sum, k) => sum + size(k), 0);
      for (let i = Math.ceil((t.x - r) / SIDE); i * SIDE <= t.x + r; i += 1) for (let j = Math.ceil((t.z - r) / SIDE); j * SIDE <= t.z + r; j += 1) {
        if ((i * SIDE - t.x) ** 2 + (j * SIDE - t.z) ** 2 > r * r) continue;
        const k = i * 4096 + j; const sum = (counted.get(k) ?? 0) + n; counted.set(k, sum); if (sum > most) most = sum;
      }
    }
    return most;
  }
  /** Once everything is planted, for somebody who can see so far. */
  function build(far = 1e9) {
    const all = [...forms.values()];
    let [c, s] = [0, 0];
    // To the bunch, so that no bunch has twigs of two trees in it.
    for (const f of all) { f.firstCard = c; f.firstStick = s; c += Math.ceil(f.cards.length / BUNCH) * BUNCH; s += Math.ceil(f.sticks.length / STICKS) * STICKS; }
    const cards = new Array(c).fill(null);
    const sticks = new Array(s).fill(null);
    for (const f of all) {
      f.cards.forEach((q, i) => { cards[f.firstCard + i] = [...q.at, q.light, ...q.along, q.r, ...q.side, i / f.cards.length, ...q.normal, q.as]; });
      const thick = f.sticks[0]?.r0 ?? 1;
      f.sticks.forEach((q, i) => { sticks[f.firstStick + i] = [...q.a, q.r0, ...q.b, q.r1, q.l0, q.l1, q.around, 1 - Math.min(1, Math.sqrt(q.r0 / thick))]; });
    }
    // What makes up the last bunch of each has no size and is never due.
    uniforms.cards.value = table(cards, PER_CARD, (q) => q ?? [0, 0, 0, 0, 0, 1e-5, 0, 0, 1e-5, 0, 0, 9, 0, 1, 0, -1]);
    uniforms.sticks.value = table(sticks, PER_STICK, (q) => q ?? [0, 0, 0, 0, 0, 1e-4, 0, 0, 0, 0, 0, 9]);
    const most = [(t) => Math.ceil(t.form.cards.length / BUNCH), (t) => Math.ceil(t.form.sticks.length / STICKS)].map((size) => Math.max(1, mostOf(far, size)));
    leaves = bunch(most[0]);
    wood = SIDES.map((n) => faggot(most[1], n));
    [shade, wide] = [0, 1].map(() => ({ leaves: bunch(most[0]), wood: faggot(most[1], 3) }));
    /* What throws a shadow is not what is seen: it is less, and it is more, since a
       tree behind the camera has one too. So each has a mesh of its own, which is in
       the one picture and in no other. */
    const mesh = (it, name, paints, { depth = null, far = false } = {}) => {
      const o = new THREE.Mesh(it.geo, paints);
      o.name = name;
      o.frustumCulled = false; // each tree is asked about by itself
      o.castShadow = !!depth;
      o.receiveShadow = true;
      it.shown = [0, 0, 0];
      if (depth) {
        o.customDepthMaterial = depth;
        o.onBeforeShadow = (_, __, ___, sun) => { it.geo.instanceCount = (sun.right < WIDE) === far ? 0 : it.shown[far ? 2 : 1]; };
      }
      o.onBeforeRender = () => { it.geo.instanceCount = depth ? 0 : it.shown[0]; };
      group.add(o);
      it.mesh = o;
    };
    mesh(leaves, 'leaves', leafPaint);
    wood.forEach((it, i) => mesh(it, i ? `boughs-${SIDES[i]}` : 'boughs', i ? woodThin[i - 1] : woodPaint));
    for (const [set, far] of [[shade, false], [wide, true]]) {
      mesh(set.leaves, `leaves-${far ? 'wide' : 'shade'}`, leafPaint, { depth: leafShade, far });
      mesh(set.wood, `boughs-${far ? 'wide' : 'shade'}`, woodPaint, { depth: woodShade, far });
    }
    counts = { trees: planted.length, forms: all.length, twigs: all.reduce((n, f) => n + f.cards.length, 0), sticks: all.reduce((n, f) => n + f.sticks.length, 0) };
    return group;
  }

  const seen = new THREE.Frustum();
  const m4 = new THREE.Matrix4();
  const ball = new THREE.Sphere();
  const order = [];
  let about = null; // those near enough to have to be asked, and where that was found out
  /** Which to draw, and how much of each: before each picture. */
  function sort(camera, far = 200) {
    if (!leaves) return;
    camera.updateMatrixWorld();
    seen.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const e = camera.matrixWorld.elements;
    order.length = 0;
    // A long lens brings a tree nearer.
    const zoom = Math.tan((camera.fov * Math.PI) / 360) / 0.45;
    if (!about || about.far !== far || about.n !== planted.length || Math.hypot(e[12] - about.x, e[14] - about.z) > 12) about = { far, n: planted.length, x: e[12], z: e[14], all: planted.filter((t) => Math.hypot(t.x - e[12], t.z - e[14]) < far + t.tall + 13) };
    for (const t of about.all) {
      const d = Math.hypot(t.x - e[12], t.y + t.tall * 0.5 - e[13], t.z - e[14]);
      if (d > Math.min(far + t.tall, t.reach)) continue;
      ball.center.set(t.x, t.y + t.tall * 0.5, t.z);
      ball.radius = t.tall * 0.62;
      const rank = seen.intersectsSphere(ball) ? 0 : d < 48 ? 1 : 2;
      if (rank && t.reach < 1e9) continue; // too low to throw a shadow into the picture from outside it
      t.much = Math.max(0.05, Math.min(1, (near / Math.max(1, (d - t.tall * 0.35) * zoom)) ** 1.25));
      // Nobody counts the leaves in a shadow.
      if (rank) t.much = Math.max(0.05, t.much * 0.3);
      order.push(t);
      t.rank = rank;
      t.far = d;
    }
    // How large one dot of the picture is, a metre off.
    const dot = (2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(200, dots());
    for (const it of sets()) it.n = 0;
    for (let rank = 0; rank < 3; rank += 1) {
      for (const t of order) {
        if (t.rank !== rank) continue;
        const { form } = t;
        if (!rank) hang(leaves, t, t.much);
        if (rank < 2) hang(shade.leaves, t, t.much);
        hang(wide.leaves, t, Math.max(0.05, t.much * 0.5));
        if (!form.sticks.length) continue;
        // Its wood by how thick: a hundred metres off it is a trunk.
        const slim = Math.min(1.1, 0.42 + t.much * 0.75);
        const thick = form.sticks[0].r0;
        const across = 2 * t.size;
        const upTo = (least) => { let k = form.sticks.length; while (k > 1 && (across * form.sticks[k - 1].r0 < least || (slim < 1 && 1 - Math.sqrt(form.sticks[k - 1].r0 / thick) > slim))) k -= 1; return Math.ceil(k / STICKS); };
        if (!rank) {
          const one = dot * Math.max(1, t.far - t.tall * 0.5);
          for (let i = 0, n = upTo(one * 0.6); i < n; i += 1) {
            const many = (across * form.sticks[i * STICKS].r0) / one;
            put(wood[ROUND_AT.findIndex((d) => many >= d)], t, form.firstStick + i * STICKS, slim, 0, t.bark, 0);
          }
        }
        for (const [set, dotted] of [[shade, DOT_IN.near], [wide, DOT_IN.wide]]) {
          if (rank === 2 && set === shade) continue;
          for (let i = 0, n = upTo(dotted * 0.8); i < n; i += 1) put(set.wood, t, form.firstStick + i * STICKS, slim, 0, t.bark, 0);
        }
      }
      for (const it of sets()) it.shown[rank] = it.n;
    }
    for (const it of sets()) for (const a of it.lists) { a.clearUpdateRanges(); a.addUpdateRange(0, it.n * 4); a.needsUpdate = true; }
  }
  function hang(it, t, much) {
    const twigs = Math.ceil((t.form.cards.length * much) / BUNCH);
    for (let i = 0; i < twigs; i += 1) put(it, t, t.form.firstCard + i * BUNCH, much, t.sprig, t.tone, t.hue);
  }
  function put(it, t, first, much, what, tone, hue) {
    const o = it.n * 4;
    const [at, w, c] = it.lists;
    at.array[o] = t.x; at.array[o + 1] = t.y; at.array[o + 2] = t.z; at.array[o + 3] = t.yaw;
    w.array[o] = t.size; w.array[o + 1] = first; w.array[o + 2] = much; w.array[o + 3] = what;
    c.array[o] = tone[0]; c.array[o + 1] = tone[1]; c.array[o + 2] = tone[2]; c.array[o + 3] = hue;
    it.n += 1;
  }

  return {
    group, plant, build, sort, planted,
    planned: () => forms,
    state: () => ({ ...counts, drawn: leaves && { twigs: leaves.shown[0] * BUNCH, sticks: wood.map((w) => w.shown[0] * STICKS), shade: [shade, wide].map((set, i) => ({ twigs: set.leaves.shown[i + 1] * BUNCH, sticks: set.wood.shown[i + 1] * STICKS })) } }),
  };
}
export { WHEN, crown, column, spire, palm };
