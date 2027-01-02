/* khonipark.js — Khoni park.
 *
 * Its walks, where they meet and where each of them comes out are off the open
 * map (© OpenStreetMap contributors). What stands in it was looked at in
 * photographs, and is built here from nothing else: walks of flat stones broken
 * anyhow, between dark kerbs; a monument on three steps, in a piece of grass of
 * its own; a basin with six sides, and the willow by it; tall planes, limes and
 * spruces with their trunks painted white; a low wall of rough blocks with a
 * railing on it; and at the crossroads two white porches with an arch between.
 *
 * Who is on the monument here is nobody in particular. In the park itself there is
 * also a grave, and that is left alone.
 */
import { KIND } from './blocks.js';
import { madeOf } from './surfaces.js';
import { inside, toWorld } from './khonimap.js';
import { dice, tree, thrown } from './khonihomes.js';
import { crown, spire } from './trees.js';

const FLAG = '#b9b4a5';
const KERB = '#6e6c64';
const STAINED = '#a39d8d'; // what the monument is of, after eighty years of rain
const DARK = '#5a5852';
const RUBBLE = '#c3bfb2';
const CAP = '#d3cfc2';
const RAIL = '#8d9494';
const WHITE = '#f0eee6';
const POST = '#2f3336';
const SLAT = ['#3f8a7d', '#3f8a7d', '#8a5f3b'];
const PLAY = { red: '#cf4a34', orange: '#e58a3a', yellow: '#e6bf3c', blue: '#3a6fb0', green: '#4d9a5a' };
madeOf('flags', FLAG);
madeOf('ashlar', STAINED);
madeOf('rubble', RUBBLE);
madeOf('concrete', KERB, CAP, '#c9c5b8');
madeOf('iron', DARK, RAIL, POST, Object.values(PLAY), '#4f7f4a');
madeOf('plaster', WHITE, '#bfd0b4');
madeOf('painted', '#2f5c46', '#dfe3da');
madeOf('wood', SLAT);
madeOf('gravel', '#cdbf9f');
madeOf('earth', '#7d6f52');
madeOf('rock', '#8f8a7e', '#7f7b70');

const at = (...px) => px.map(toWorld);
const M = toWorld([146, 570]); // the middle of it, and of everything in it
const ROUND = 7.6;

/* The gates: where, which way out of it that is, and how wide. The first is the one with
   the columns. */
const GATES = [
  { x: -216.2, z: -182.1, yaw: -1.53, w: 7.6 },
  { x: -207.2, z: -202.2, yaw: -2.11, w: 3 },
  { x: -193.6, z: -160.8, yaw: -0.54, w: 3 },
  { x: -169.4, z: -146.5, yaw: -0.14, w: 3 },
  { x: -192.2, z: -222.5, yaw: -2.66, w: 2.6 },
  { x: -165.4, z: -209.6, yaw: 2.62, w: 2.6 },
  { x: -147.1, z: -196, yaw: 2.14, w: 2.6 },
  { x: -150.4, z: -161.8, yaw: 1.21, w: 2.6 },
];
/* Where the wall runs: clear of the pavements, and of the grass with the palms on it
   along the main road to the north. */
const RING = [
  [-216.2, -187.3], [-195.6, -221.6], [-195.6, -224.2], [-174.3, -214.7], [-157.5, -205], [-148.5, -198.2], [-145.7, -193.8], [-144.1, -186.9], [-144.2, -179.8],
  [-145.7, -174.2], [-151.2, -159.7], [-166.2, -146.9], [-172.6, -146.1], [-177.1, -150.9], [-195.3, -161.8], [-216.2, -177.2],
];
/* The walks: how wide, and through where. */
const hub = [-203.2, -199.9]; // inside the second gate, where three of them begin
const cross = toWorld([106.2, 578.6]);
const WAYS = [
  [3.2, [[-216.2, -182.1], cross, M]],
  [2.4, [[-207.2, -202.2], hub, M]],
  [2.4, [hub, ...at([138.8, 526.2], [176.7, 525.2])]],
  [2.4, [hub, cross, [-192.7, -163.2]]],
  [3, [[-193.6, -160.8], [-192.7, -163.2], M]],
  [2.4, [[-192.2, -222.5], ...at([138.8, 526.2]), M]],
  [2.4, [[-165.4, -209.6], ...at([176.7, 525.2]), M]],
  [2.4, [[-147.1, -196], ...at([199.6, 551.6]), M]],
  [2.4, [[-150.4, -161.8], ...at([202.7, 608.8]), M]],
  [2, at([202.7, 608.8], [199.6, 551.6])],
  [3, [[-169.4, -146.5], ...at([171.2, 638.2]), M]],
];
const BASIN = { x: -182.9, z: -173.1, r: 2.3 };
/* What is not lawn, besides: the two playgrounds and the little house. */
const PLAYGROUND = { x: -163.9, z: -179.6, r: 5.2 };
const SWINGS = { x: -196.4, z: -187.6, r: 3.4 };
const HOUSE = { x: -198.6, z: -209.4, w: 5, d: 3.4, yaw: 0.05 };
const WILLOW = [-184.2, -166.9];
const SEEDS = { x: -189.3, z: -164.5, yaw: -2.02 };
const TAU = Math.PI * 2;
/* Where there is a fir at New Year, and for the rest of the year a piece of lawn: by the swings, where the walk from the columns comes to the round. */
const FIR = { x: -192.5, z: -186, h: 7.6 };
const TABLES = [[-178.3, -197.4, 0.3], [-175.6, -200.6, -0.4], [-180.6, -200.4, 1.1]];

const LEGS = WAYS.flatMap(([w, p]) => p.slice(1).map((b, i) => ({ a: p[i], b, half: w / 2 })));
const offLeg = ({ a, b }, x, z) => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * f, z - a[1] - dz * f);
};
/** How far off the nearest walk a place is; nought and less is on it. `but` a leg of one. */
const offWalks = (x, z, but = null) => Math.min(Math.hypot(x - M[0], z - M[1]) - ROUND, ...LEGS.filter((l) => l !== but).map((l) => offLeg(l, x, z) - l.half));

/* Where people go, and where their feet have been before them: the walks, and out as far as
   the tables, the playgrounds, the basin and the broom house. */
const trodden = (x, z) => offWalks(x, z) < 0.25 || Math.hypot(x - GATES[0].x, z - GATES[0].z) < 9
  || [PLAYGROUND, SWINGS, { ...BASIN, r: 4 }, { ...HOUSE, r: 4.6 }, { ...SEEDS, r: 2.6 }, ...TABLES.map(([a, b]) => ({ x: a, z: b, r: 3 }))].some((g) => Math.hypot(x - g.x, z - g.z) < g.r);

/* -------------------------------------------------------------------- */
/* What grows there                                                      */
/* -------------------------------------------------------------------- */

const ring = (h, n, y, off, size, r, flat = 0.9) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + y * 11; const s = h * size * r.range(0.9, 1.12); return [Math.cos(a) * h * off, h * (y + r.range(-0.03, 0.03)), Math.sin(a) * h * off, s, s * flat, s]; });
/* A willow: boughs up and over, and from the ends of them everything hangs. */
function weeping(g, h) {
  const { r } = g;
  crown(g, [[0, h * 0.8, 0, h * 0.24, h * 0.14, h * 0.24], ...ring(h, 4, 0.72, 0.22, 0.17, r, 0.7)], { trunk: 0.3, fork: h * 0.42, twig: 0.7, wide: 0.4, cover: 0.6, boughs: 6, droop: 0.5 });
  for (let i = 0; i < 190; i += 1) {
    const a = i * 2.39996; const q = h * (0.16 + 0.3 * Math.sqrt((i % 47) / 47));
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const y = h * (0.78 - 0.3 * ((i * 0.618) % 1) * (q / h + 0.55));
    const l = h * r.range(0.16, 0.24);
    g.twig([c * q, y, s * q], [c * 0.14, -1, s * 0.14], l, l * 0.3, [c, 0.35, s], { light: 0.62 + 0.44 * (q / h) * 2, soft: 0.6 });
  }
}
/* Each: what it is grown as here, how tall, how thick the trunk is that one walks into, how
   much of its height is under the leaves, and what stands for it on the plainest picture. */
const GROWS = {
  plane: { grown: { name: 'plane', h: 12, forms: 2, sprigs: ['mulberry'], when: 1, bark: ['#b9b096', '#a9a286'], grow: (g, h) => crown(g, [[0, h * 0.8, 0, h * 0.2, h * 0.17, h * 0.2], ...ring(h, 4, 0.62, 0.21, 0.165, g.r)], { trunk: 0.36, fork: h * 0.44, twig: 1, wide: 0.92, cover: 0.8, boughs: 7, droop: 0.1, lean: 0.02 }) }, tall: [11, 14], r: 0.42, from: 0.44, as: 'round', room: 2.7 },
  lime: { grown: { name: 'lime', h: 10, forms: 2, sprigs: ['hazel'], when: 1, bark: ['#75695a', '#6b6152'], grow: (g, h) => crown(g, [[0, h * 0.8, 0, h * 0.15, h * 0.18, h * 0.15], ...ring(h, 3, 0.58, 0.13, 0.155, g.r, 1.1)], { trunk: 0.24, fork: h * 0.42, twig: 0.9, wide: 0.82, cover: 0.82, boughs: 7, droop: 0.15, lean: 0.015 }) }, tall: [9, 12], r: 0.3, from: 0.4, as: 'round', room: 2 },
  spruce: { grown: { name: 'spruce', h: 12, forms: 2, sprigs: ['fir'], when: 0, bark: ['#6d4f3c'], grow: (g, h) => spire(g, h, { across: 0.19, trunk: 0.24, twig: 1.25, from: 0.22, rows: 17, each: 7 }) }, tall: [10, 14], r: 0.3, from: 0.22, as: 'pine', room: 2 },
  cedar: { grown: { name: 'cedar', h: 10, forms: 1, sprigs: ['fir'], when: 0, bark: ['#6d5a48'], grow: (g, h) => spire(g, h, { across: 0.36, trunk: 0.3, twig: 1.3, from: 0.2, rows: 10, each: 8 }) }, tall: [9, 11.5], r: 0.34, from: 0.2, as: 'pine', room: 3, tone: [0.86, 1, 1.08] },
  magnolia: { grown: 'magnolia', tall: [5, 6.5], r: 0.2, from: 0.24, as: 'magnolia', room: 1.8 },
  willow: { grown: { name: 'willow', h: 7, forms: 1, sprigs: ['poplar'], when: 1, bark: ['#7a6c58'], grow: weeping }, tall: [7.4, 7.4], r: 0.34, from: 0.4, as: 'round', room: 3, tone: [1.12, 1.12, 0.72] },
  palm: { grown: 'palm', tall: [6, 7.6], r: 0.22, from: 0.8, as: 'palm', room: 1 },
};
const canna = { name: 'canna', h: 1, forms: 2, sprigs: ['broad'], when: 1, bark: ['#6b7a3c'], reach: 70, grow: (g) => { for (let i = 0; i < 22; i += 1) { const a = i * 2.39996; const q = 0.4 * Math.sqrt(i / 22); g.twig([Math.cos(a) * q, 0, Math.sin(a) * q], [Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45], g.r.range(0.7, 1.05), 0.42, [Math.cos(a), 0.7, Math.sin(a)], { light: g.r.range(0.7, 1.05), soft: 0.5 }); } } };

function grow({ blocks, solids, views }, kind, x, z, seed) {
  const k = GROWS[kind]; const roll = dice(seed * 7 + 5); const h = roll.range(...k.tall); const yaw = roll() * 6;
  const pen = blocks.at(x, z, yaw).on('solid'); const lime = kind !== 'palm';
  if (blocks.grove) blocks.grove.plant(k.grown, [x, z], { h, yaw, seed, lime, tone: k.tone ?? null });
  else tree(pen, k.as, h, seed, { lime });
  solids.post(x, z, k.r, h, 'tree');
  if (kind !== 'palm') views.post(x, z, h * 0.2, h, 'crown').y0 = Math.max(k.from * h, 2.6);
  return { kind, x, z, h };
}

/* -------------------------------------------------------------------- */
/* What is built there                                                   */
/* -------------------------------------------------------------------- */

/** One length of the wall, from (0, 0) along to (l, 0): blocks, a cap, and the
    railing: a square, a cross in it, and a smaller square in the middle of that. */
function bay(pen, near, l) {
  pen.box(l / 2, 0, 0, l, 0.52, 0.3, RUBBLE, 't').box(l / 2, 0.52, 0, l, 0.08, 0.4, CAP);
  rails(pen, near, 0.17, l - 0.17, 0.68, 0.52);
}
function rails(pen, near, x0, x1, y, h) {
  const l = x1 - x0;
  for (const up of [0, h]) pen.box(x0 + l / 2, y + up, 0, l, 0.045, 0.05, RAIL, 'B');
  const n = Math.max(1, Math.round(l / 0.92)); const w = l / n; const t = 0.02;
  const strip = (a, b) => { const [dx, dy] = [b[0] - a[0], b[1] - a[1]]; const k = t / Math.hypot(dx, dy); const [ox, oy] = [-dy * k, dx * k];
    const c = [[a[0] - ox, a[1] - oy, 0], [b[0] - ox, b[1] - oy, 0], [b[0] + ox, b[1] + oy, 0], [a[0] + ox, a[1] + oy, 0]]; near.quad(...c, RAIL).quad(c[1], c[0], c[3], c[2], RAIL); };
  for (let i = 0; i < n; i += 1) {
    const [a, b, m, v] = [x0 + i * w, x0 + (i + 1) * w, x0 + (i + 0.5) * w, y + h / 2 + 0.02]; const s = h * 0.2;
    if (i) strip([a, y], [a, y + h]);
    const box = [[m - s, v], [m, v - s], [m + s, v], [m, v + s]];
    box.forEach((p, k) => strip(p, box[(k + 1) % 4]));
    for (const [p, q] of [[[a, y], [m - s / 2, v - s / 2]], [[b, y], [m + s / 2, v - s / 2]], [[a, y + h], [m - s / 2, v + s / 2]], [[b, y + h], [m + s / 2, v + s / 2]]]) strip(p, q);
  }
}
function pier(pen, x, z = 0) {
  pen.box(x, 0, z, 0.42, 1.42, 0.42, '#c9c5b8', 't').box(x, 1.42, z, 0.54, 0.1, 0.54, CAP, 'B').box(x, 1.52, z, 0.3, 0.07, 0.3, CAP);
}

/** All the way round, but for the gates. */
function wall({ blocks, solids }) {
  let long = 0; const n = RING.length;
  RING.forEach((p, i) => {
    if (i === n - 1) return; // that is where the columns are
    const q = RING[i + 1]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const [dx, dz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    const gaps = GATES.map((g) => { const s = (g.x - p[0]) * dx + (g.z - p[1]) * dz; return Math.abs((g.x - p[0]) * dz - (g.z - p[1]) * dx) < 0.6 && s > 0 && s < l ? [s - g.w / 2 - 0.21, s + g.w / 2 + 0.21] : null; }).filter(Boolean).sort((a, b) => a[0] - b[0]);
    let s = 0;
    for (const [from, to] of [...gaps, [l, l]]) {
      const run = Math.max(0, from - s); const bays = Math.max(1, Math.round(run / 3)); const each = run / bays;
      for (let k = 0; k < bays && run > 0.3; k += 1) {
        const pen = blocks.at(p[0] + dx * (s + each * k), p[1] + dz * (s + each * k), Math.atan2(-dz, dx)).on('solid');
        pier(pen, 0); if (from < l && k === bays - 1) pier(pen, each);
        bay(pen, pen.from(0, 0).on('near'), each); long += each;
      }
      if (run > 0.3) solids.wall(p[0] + dx * s, p[1] + dz * s, p[0] + dx * from, p[1] + dz * from, 0.42, 1.5, 'railing');
      s = to;
    }
  });
  // The two ends by the columns.
  for (const k of [0, n - 1]) pier(blocks.at(...RING[k], GATES[0].yaw).on('solid'), 0);
  return long;
}

/** Two low leaves of the same railing, that stand open and are never shut. */
function leaves({ blocks, solids }, g) {
  for (const s of [-1, 1]) {
    const pen = blocks.at(g.x, g.z, g.yaw).on('solid').from(s * (g.w / 2 + 0.02), -0.2, s * 1.32 + (s > 0 ? Math.PI : 0)); const l = g.w / 2 - 0.1;
    pen.box(0.03, 0.12, 0, 0.06, 1.1, 0.06, RAIL).box(l, 0.12, 0, 0.05, 1.1, 0.05, RAIL);
    rails(pen, pen.from(0, 0).on('near'), 0.05, l, 0.16, 0.98);
    solids.wall(...pen.world(0.1, 0), ...pen.world(l, 0), 0.08, 1.2, 'leaf');
  }
}

/** The one at the crossroads: two porches of four columns on a white step each, and an
    arch as high as they are between them. */
function columns({ blocks, solids, views }, g) {
  const pen = blocks.at(g.x, g.z, g.yaw).on('solid'); const near = blocks.at(g.x, g.z, g.yaw).on('near');
  const [H, A] = [3.7, 0.92];
  for (const s of [-1, 1]) {
    const x = s * 2.75;
    pen.box(x, 0, 0, 2.3, 0.22, 2.3, WHITE);
    for (const u of [-0.78, 0.78]) for (const v of [-0.78, 0.78]) {
      pen.box(x + u, 0.22, v, 0.5, 0.14, 0.5, WHITE).drum(x + u, 0.36, v, 0.19, 0.16, H - 0.95, WHITE, 12, false);
      // The leaves at the top of it, in two rows, and the plate that lies on them.
      pen.drum(x + u, H - 0.59, v, 0.18, 0.3, 0.44, WHITE, 8, false);
      for (let i = 0; i < 8; i += 1) { const a = (i / 8) * Math.PI * 2; const p = near.from(x + u + Math.sin(a) * 0.2, v + Math.cos(a) * 0.2, a); for (const [y, o] of [[H - 0.6, 0.02], [H - 0.4, 0.07]]) p.quad([-0.07, y, o], [0.07, y, o], [0.05, y + 0.18, o + 0.05], [-0.05, y + 0.18, o + 0.05], WHITE).quad([-0.05, y + 0.18, o + 0.05], [0.05, y + 0.18, o + 0.05], [0.03, y + 0.13, o + 0.11], [-0.03, y + 0.13, o + 0.11], WHITE); }
      pen.box(x + u, H - 0.15, v, 0.6, 0.1, 0.6, WHITE, 'B');
      solids.post(...pen.world(x + u, v), 0.24, H, 'column');
    }
    for (const v of [-0.78, 0.78]) pen.box(x, H - 0.05, v, 2.1, 0.3, 0.42, WHITE, 'B').box(x + v, H - 0.05, 0, 0.42, 0.3, 1.2, WHITE, 'B');
    for (const v of [-0.86, 0.86]) pen.box(x, H + 0.25, v, 2.44, 0.12, 0.72, WHITE, 'B').box(x + v, H + 0.25, 0, 0.72, 0.12, 1.02, WHITE, 'B');
    views.box(...pen.world(x, 0), 2.2, 2.2, g.yaw, H + 0.4, 'porch').y0 = H - 0.3;
  }
  // The arch: two legs, and what goes over from one to the other in fourteen.
  const [R, T] = [A + 0.36, 0.44]; const spring = H - R + 0.25;
  for (const s of [-1, 1]) { pen.box(s * (A + 0.18), 0, 0, 0.36, spring, T, WHITE, 't'); solids.box(...pen.world(s * (A + 0.18), 0), 0.36, T, g.yaw, H, 'arch'); }
  for (let i = 0; i < 14; i += 1) {
    const [a, b] = [i, i + 1].map((k) => (k / 14) * Math.PI); const p = (r, t, z) => [Math.cos(t) * r, spring + Math.sin(t) * r, z]; const z = T / 2;
    pen.quad(p(A, a, z), p(R, a, z), p(R, b, z), p(A, b, z), WHITE).quad(p(R, a, -z), p(A, a, -z), p(A, b, -z), p(R, b, -z), WHITE);
    pen.quad(p(R, a, z), p(R, a, -z), p(R, b, -z), p(R, b, z), WHITE).quad(p(A, a, -z), p(A, a, z), p(A, b, z), p(A, b, -z), WHITE);
  }
}

/** Whoever it is, on a block higher than three people, on three steps; and the grass that
    is only his, which has a kerb round it. */
function monument({ blocks, solids, views }) {
  const yaw = GATES[2].yaw; const pen = blocks.at(...M, yaw).on('solid'); const [w, d] = [6.4, 7]; const c = (x, z) => pen.world(x, z);
  blocks.flat('ground', c(-w / 2, -d / 2), c(w / 2, -d / 2), c(w / 2, d / 2), c(-w / 2, d / 2), 0.07, '#7cb255');
  for (const s of [-1, 1]) pen.box((s * w) / 2, 0, 0, 0.18, 0.17, d + 0.18, KERB).box(0, 0, (s * d) / 2, w, 0.17, 0.18, KERB);
  for (const [k, s] of [[0, 4.3], [1, 3.6], [2, 2.9]]) pen.box(0, k * 0.17, 0.1, s, 0.17, s, STAINED);
  pen.box(0, 0.51, 0, 2.3, 0.3, 2.1, STAINED).box(0, 0.81, 0, 2, 0.42, 1.8, STAINED);
  for (let i = 0; i < 7; i += 1) pen.tone([1, 0.93, 1.04, 0.96, 1.02, 0.9, 0.97][i]).box(0, 1.23 + i * 0.5, 0, 1.72 - (i % 2) * 0.015, 0.5, 1.5 - (i % 2) * 0.015, STAINED, 't');
  pen.tone(1).box(1.02, 1.23, 0.1, 0.5, 2.3, 1.2, STAINED).box(0, 4.73, 0, 1.86, 0.12, 1.64, STAINED, 'B');
  for (const x of [-1, 1]) for (const z of [-1, 1]) pen.box(x * 1.95, 0, z * 1.95 + 0.1, 0.34, 0.5, 0.34, STAINED).box(x * 1.95, 0.5, z * 1.95 + 0.1, 0.42, 0.08, 0.42, STAINED, 'B');
  // Shoulders in a coat with its collar up, a beard, and the hair brushed back.
  const lump = (x, y, z, ...r) => pen.globe(x, y, z, ...r, DARK, { sides: 14, rings: 9 });
  pen.box(0, 4.85, 0, 1.46, 0.1, 0.92, DARK); lump(0, 4.98, -0.07, 0.68, 0.36, 0.34); lump(0, 5.12, -0.09, 0.52, 0.34, 0.29); pen.drum(0, 5.28, -0.06, 0.3, 0.215, 0.24, DARK, 14);
  for (const s of [-1, 1]) { lump(s * 0.13, 5.17, 0.2, 0.09, 0.2, 0.05); lump(s * 0.25, 5.98, 0, 0.035, 0.075, 0.05); lump(s * 0.095, 6.055, 0.25, 0.065, 0.022, 0.045); lump(s * 0.12, 5.9, 0.2, 0.075, 0.07, 0.06); }
  lump(0, 5.6, -0.03, 0.17, 0.3, 0.17); lump(0, 6, 0.03, 0.24, 0.31, 0.275); lump(0, 6.13, -0.07, 0.285, 0.26, 0.3); lump(0, 5.98, -0.14, 0.27, 0.3, 0.22);
  lump(0, 5.72, 0.12, 0.19, 0.2, 0.17); lump(0, 5.56, 0.15, 0.15, 0.24, 0.13); lump(0, 5.83, 0.27, 0.12, 0.03, 0.05); lump(0, 5.95, 0.29, 0.036, 0.085, 0.06);
  solids.box(...pen.world(0, 0.1), 4.3, 4.3, yaw, 0.51, 'steps'); solids.box(...M, 2.3, 2.1, yaw, 6, 'monument');
  views.box(...M, 2.1, 1.9, yaw, 6, 'monument');
}

/** The basin, with six sides and a rim one can sit on, and the stones that were left by it. */
function basin({ blocks, solids, seats }, water) {
  const { x, z, r } = BASIN; const pen = blocks.at(x, z).on('solid'); const roll = dice(41);
  const p = (k, q, y) => { const a = ((k + 0.5) / 6) * Math.PI * 2; return [Math.sin(a) * q, y, Math.cos(a) * q]; };
  for (let k = 0; k < 6; k += 1) {
    pen.quad(p(k, r + 0.42, 0), p(k + 1, r + 0.42, 0), p(k + 1, r + 0.42, 0.4), p(k, r + 0.42, 0.4), CAP).quad(p(k, r + 0.42, 0.4), p(k + 1, r + 0.42, 0.4), p(k + 1, r, 0.4), p(k, r, 0.4), CAP);
    pen.quad(p(k + 1, r, 0.02), p(k, r, 0.02), p(k, r, 0.4), p(k + 1, r, 0.4), KERB).tri(p(k, r, 0.03), p(k + 1, r, 0.03), [0, 0.03, 0], KERB);
  }
  pen.drum(0, 0, 0, 0.32, 0.22, 0.34, STAINED, 8).drum(0, 0.34, 0, 0.05, 0.04, 0.42, POST, 6);
  solids.post(x, z, r + 0.36, 0.42, 'basin');
  Object.assign(water, { x, z, pools: [[0, 0.27, r * 0.88]], jet: [0.8, 0.6] });
  for (let i = 0; i < 6; i += 1) { const a = 2.5 + i * 0.32; const q = r + roll.range(1, 1.7); const s = roll.range(0.28, 0.5); const [u, v] = [Math.sin(a) * q, Math.cos(a) * q]; if (offWalks(x + u, z + v) < s + 0.2) continue; pen.ball(u, s * 0.4, v, s, s * 0.7, s * 0.85, i % 2 ? '#8f8a7e' : '#7f7b70', 0.22, i); solids.post(x + u, z + v, s * 0.85, s, 'stone'); }
}

/** Slats on two cast feet, some of them green still. */
function parkBench({ blocks, solids, seats }, x, z, yaw, i) {
  const b = blocks.at(x, z, yaw).on('solid'); const near = blocks.at(x, z, yaw).on('near'); const wood = SLAT[i % SLAT.length];
  for (const s of [-1, 1]) { b.box(s * 0.74, 0, 0, 0.07, 0.4, 0.46, POST, 't').box(s * 0.74, 0.4, -0.25, 0.06, 0.48, 0.07, POST); near.box(s * 0.74, 0.6, 0, 0.05, 0.04, 0.46, POST, 'B'); }
  for (let k = 0; k < 4; k += 1) b.box(0, 0.4, -0.16 + k * 0.12, 1.8, 0.04, 0.095, wood, 'B');
  for (let k = 0; k < 3; k += 1) b.box(0, 0.52 + k * 0.13, -0.24 - k * 0.02, 1.8, 0.1, 0.035, wood, 'B');
  solids.box(x, z, 1.8, 0.52, yaw, 0.9, 'bench'); seats.push({ x, z, yaw, seats: 2, back: true });
}
/** A lamp with three globes; or one of the new ones, that lean over the walk. */
function lamp({ blocks, solids, lamps }, x, z, yaw, three) {
  const pen = blocks.at(x, z, yaw).on('solid'); const light = KIND.lamp();
  pen.box(0, 0, 0, 0.26, 0.2, 0.26, POST).drum(0, 0.2, 0, 0.06, 0.045, three ? 3 : 3.3, POST, 6, false);
  if (three) {
    for (const s of [-1, 1]) pen.box(s * 0.2, 2.62, 0, 0.4, 0.05, 0.05, POST, 'B').box(s * 0.38, 2.62, 0, 0.05, 0.3, 0.05, POST);
    for (const [u, y] of [[0, 3.36], [-0.38, 3.08], [0.38, 3.08]]) pen.of(light).ball(u, y, 0, 0.19, 0.19, 0.19, '#f4ecd2').of(1);
  } else {
    pen.quad([-0.05, 3.42, 0], [0.05, 3.42, 0], [0.05, 3.86, 0.7], [-0.05, 3.86, 0.7], POST).quad([0.05, 3.42, 0], [-0.05, 3.42, 0], [-0.05, 3.86, 0.7], [0.05, 3.86, 0.7], POST);
    pen.box(0, 3.82, 0.92, 0.2, 0.07, 0.6, POST).of(light).box(0, 3.78, 0.92, 0.16, 0.04, 0.5, '#f4ecd2', 'B').of(1);
  }
  solids.post(x, z, 0.16, 3.4, 'lamp'); const [lx, lz] = pen.world(0, three ? 0 : 0.92); lamps.push({ x: lx, z: lz, y: three ? 3.2 : 3.75, r: 3.8, globe: three });
}
function bin({ blocks, solids }, x, z) {
  const pen = blocks.at(x, z).on('solid'); for (const s of [-1, 1]) pen.box(s * 0.26, 0, 0, 0.04, 0.72, 0.04, POST);
  pen.drum(0, 0.28, 0, 0.17, 0.22, 0.44, '#4f7f4a', 8, false); solids.post(x, z, 0.24, 0.75, 'bin');
}
/** What Sonia has: a table with a cloth on it, two bowls and a glass to measure with, and
    paper cones; a tub with ice in it; and over all that, and her, a parasol. */
function seeds({ blocks, solids, views }) {
  const { x, z, yaw } = SEEDS; const pen = blocks.at(x, z, yaw).on('solid'); const near = pen.from(0, 0).on('near');
  for (const u of [-0.5, 0.5]) for (const v of [-0.2, 0.2]) pen.box(u, 0, v, 0.05, 0.7, 0.05, '#dfe3da');
  pen.box(0, 0.7, 0, 1.2, 0.05, 0.6, '#f4efe2', 'B').panel('f', 1.2, 0.6, 0, 0.42, 1.2, 0.28, 0.006, '#c9473c').panel('k', 1.2, 0.6, 0, 0.42, 1.2, 0.28, 0.006, '#c9473c');
  for (const [u, hex, in_] of [[-0.36, '#d8dcd6', '#2f2b27'], [0.02, '#d8dcd6', '#d9cfa6']]) near.drum(u, 0.75, -0.02, 0.11, 0.18, 0.1, hex, 14, false).drum(u, 0.825, -0.02, 0.165, 0.03, 0.05, in_, 14);
  near.drum(0.27, 0.75, 0.1, 0.035, 0.042, 0.1, '#cfe0e0', 8); for (let i = 0; i < 5; i += 1) near.drum(0.36 + (i % 3) * 0.075, 0.75, -0.14 + Math.floor(i / 3) * 0.09, 0.012, 0.036, 0.15, '#f1ead6', 6);
  pen.drum(0.95, 0, -0.1, 0.2, 0.24, 0.34, '#3a6fb0', 10, false); near.drum(0.95, 0.27, -0.1, 0.21, 0.21, 0.02, '#dbe8ea', 10); for (const [u, v] of [[0.88, -0.05], [1.02, -0.02], [0.96, -0.2]]) near.drum(u, 0.24, v, 0.03, 0.028, 0.17, '#bcd8dc', 6);
  pen.drum(-0.72, 0, -0.3, 0.025, 0.025, 2.25, '#dfe3e3', 6, false).drum(-0.72, 0, -0.3, 0.2, 0.17, 0.08, KERB, 10);
  for (let i = 0; i < 10; i += 1) { const [a, b] = [(i / 10) * TAU, ((i + 1) / 10) * TAU]; const q = (t, r, y) => [-0.35 + Math.sin(t) * r, y, -0.25 + Math.cos(t) * r]; const hex = i % 2 ? '#f4efe2' : '#c9473c';
    pen.tri(q(a, 1.2, 1.96), q(b, 1.2, 1.96), q(0, 0, 2.38), hex).tri(q(b, 1.2, 1.95), q(a, 1.2, 1.95), q(0, 0, 2.36), hex); near.quad(q(a, 1.2, 1.84), q(b, 1.2, 1.84), q(b, 1.2, 1.96), q(a, 1.2, 1.96), hex).quad(q(b, 1.2, 1.84), q(a, 1.2, 1.84), q(a, 1.2, 1.96), q(b, 1.2, 1.96), hex); }
  solids.box(x, z, 1.2, 0.6, yaw, 0.8, 'stall'); solids.post(...pen.world(0.95, -0.1), 0.26, 0.4, 'tub'); solids.post(...pen.world(-0.72, -0.3), 0.18, 2.2, 'parasol');
  views.post(...pen.world(-0.35, -0.25), 1.2, 2.4, 'parasol').y0 = 1.84;
  const by = (v, turn = 0) => { const [u, w] = pen.world(0, v); return { x: u, z: w, yaw: yaw + turn }; };
  return { id: 'p-seeds', x, z, yaw, seller: by(-0.62), buyer: by(0.78, Math.PI) };
}

/** A table to play backgammon at, with somebody to each side of it. */
function table({ blocks, solids, seats }, x, z, yaw) {
  const pen = blocks.at(x, z, yaw).on('solid'); const near = blocks.at(x, z, yaw).on('near');
  pen.drum(0, 0, 0, 0.13, 0.13, 0.66, POST, 6, false).box(0, 0.66, 0, 0.84, 0.07, 0.84, SLAT[2], 'B');
  near.box(0, 0.73, 0, 0.62, 0.05, 0.42, '#5d3a20').box(0, 0.78, 0, 0.03, 0.01, 0.42, '#e8d5a8');
  solids.box(x, z, 0.8, 0.8, yaw, 0.8, 'table');
  for (const s of [-1, 1]) { pen.box(s * 0.85, 0, 0, 0.42, 0.42, 0.42, '#9a7247'); const [u, v] = pen.world(s * 0.85, 0); solids.box(u, v, 0.42, 0.42, yaw, 0.42, 'stool'); seats.push({ x: u, z: v, yaw: yaw - (s * Math.PI) / 2, seats: 1, game: true }); }
}

/** The red one: a tower with a roof, a slide down one side of it and a ladder up the other;
    and what goes up and down. The blue one: two swings, and bars to hang from. */
function playgrounds({ blocks, solids, views }) {
  const { red, orange, yellow, blue, green } = PLAY;
  for (const g of [PLAYGROUND, SWINGS]) { blocks.disc('ground', g.x, g.z, g.r, 0.03, '#cdbf9f', 18); }
  const t = blocks.at(PLAYGROUND.x - 1.2, PLAYGROUND.z - 0.6, 0.5).on('solid'); const fine = t.from(0, 0).on('near');
  for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) { t.box(x, 0, z, 0.1, 2.9, 0.1, red); solids.post(...t.world(x, z), 0.08, 2.9, 'play'); }
  t.box(0, 1.2, 0, 1.7, 0.09, 1.7, orange, 'B').roof(0, 2.86, 0, 2.2, 2.2, 0.95, 0, red);
  for (const [s, w] of [[1, 0], [-1, 0]]) for (let i = 0; i < 6; i += 1) fine.box(s * 0.8, 1.29, -0.65 + i * 0.26 + w, 0.05, 0.62, 0.05, yellow);
  for (const s of [-1, 1]) t.box(s * 0.8, 1.9, 0, 0.07, 0.07, 1.6, yellow, 'B');
  // The slide.
  const q = (x, y, z) => [x, y, z]; const slide = [[0.85, 1.26], [1.5, 0.95], [2.5, 0.42], [3.1, 0.3]];
  slide.slice(1).forEach(([z1, y1], i) => { const [z0, y0] = slide[i]; t.quad(q(-0.3, y1, z1), q(0.3, y1, z1), q(0.3, y0, z0), q(-0.3, y0, z0), orange).quad(q(0.3, y1 - 0.04, z1), q(-0.3, y1 - 0.04, z1), q(-0.3, y0 - 0.04, z0), q(0.3, y0 - 0.04, z0), orange);
    for (const s of [-0.3, 0.3]) t.quad(q(s, y1, z1), q(s, y0, z0), q(s, y0 + 0.2, z0), q(s, y1 + 0.2, z1), red).quad(q(s, y0, z0), q(s, y1, z1), q(s, y1 + 0.2, z1), q(s, y0 + 0.2, z0), red); });
  t.box(0, 0, 3, 0.5, 0.28, 0.08, red); for (let i = 0; i < 4; i += 1) t.box(0, 0.24 + i * 0.28, -0.95 - (3 - i) * 0.08, 0.6, 0.05, 0.08, yellow, 'B'); for (const s of [-0.32, 0.32]) t.quad([s, 0, -1.25], [s, 1.25, -0.88], [s, 1.25, -0.8], [s, 0, -1.17], red).quad([s, 1.25, -0.88], [s, 0, -1.25], [s, 0, -1.17], [s, 1.25, -0.8], red);
  solids.box(...t.world(0, 2.1), 0.7, 2.2, t.yaw, 1.1, 'play'); solids.box(...t.world(0, 0), 1.6, 1.6, t.yaw, 2.9, 'play');
  views.box(...t.world(0, 0), 2, 2, t.yaw, 3.8, 'play').y0 = 1.1;
  // Up and down.
  const u = blocks.at(PLAYGROUND.x + 2.6, PLAYGROUND.z + 1.4, -0.5).on('solid');
  u.box(0, 0, 0, 0.16, 0.5, 0.3, blue).quad([-1.5, 0.34, 0.12], [1.5, 0.66, 0.12], [1.5, 0.66, -0.12], [-1.5, 0.34, -0.12], green).quad([-1.5, 0.29, -0.12], [1.5, 0.61, -0.12], [1.5, 0.61, 0.12], [-1.5, 0.29, 0.12], green);
  for (const s of [-1, 1]) u.box(s * 1.2, 0.5 + s * 0.13, 0, 0.05, 0.28, 0.26, yellow); solids.box(...u.world(0, 0), 3, 0.3, u.yaw, 0.7, 'play');
  // The swings.
  const w = blocks.at(SWINGS.x, SWINGS.z, 0.9).on('solid'); w.box(0, 2.2, 0, 3.4, 0.09, 0.09, blue, 'B');
  for (const s of [-1, 1]) { for (const f of [-1, 1]) { w.quad([s * 1.7 - 0.04, 0, f * 0.8 + 0.04], [s * 1.7 + 0.04, 0, f * 0.8 + 0.04], [s * 1.7 + 0.04, 2.24, 0.04], [s * 1.7 - 0.04, 2.24, 0.04], blue).quad([s * 1.7 + 0.04, 0, f * 0.8 - 0.04], [s * 1.7 - 0.04, 0, f * 0.8 - 0.04], [s * 1.7 - 0.04, 2.24, -0.04], [s * 1.7 + 0.04, 2.24, -0.04], blue); solids.post(...w.world(s * 1.7, f * 0.7), 0.1, 2.2, 'play'); }
    w.box(s * 0.75, 0.48, 0, 0.5, 0.05, 0.24, red, 'B'); for (const k of [-0.22, 0.22]) w.box(s * 0.75 + k, 0.5, 0, 0.02, 1.7, 0.02, POST, 't'); solids.box(...w.world(s * 0.75, 0), 0.5, 0.3, w.yaw, 0.55, 'swing'); }
}

/** Where the brooms are. */
function hut({ blocks, solids, views }) {
  const { x, z, w, d, yaw } = HOUSE; const pen = blocks.at(x, z, yaw).on('solid');
  pen.box(0, 0, 0, w, 2.5, d, '#bfd0b4', 't').box(0, 2.5, 0, w + 0.4, 0.14, d + 0.4, CAP, 'B');
  for (const u of [-1.3, 1.1]) pen.panel('f', w, d, u, 0.05, 1.1, 2, 0.03, '#2f5c46'); pen.panel('r', w, d, 0, 1.2, 0.8, 0.7, 0.03, '#dfe3da');
  solids.box(x, z, w, d, yaw, 2.6, 'hut'); views.box(x, z, w + 0.3, d + 0.3, yaw, 2.7, 'hut');
}

/* -------------------------------------------------------------------- */

/** All of it. Says where its middle is, where one comes in, and what grows there. */
export function buildPark(town) {
  const { blocks, solids, streets, seats, lamps, water } = town;
  blocks.snow = 0.7;
  // The walks, and the round they all come to; and out through each gate to the pavement.
  const strip = (a, b, half) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const [nx, nz] = [(-(b[1] - a[1]) / l) * half, ((b[0] - a[0]) / l) * half];
    blocks.flat('ground', [a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz], 0.044, FLAG); };
  blocks.disc('ground', ...M, ROUND, 0.044, FLAG, 40);
  for (const { a, b, half } of LEGS) { strip(a, b, half); blocks.disc('ground', ...b, half, 0.044, FLAG, 14); }
  for (const g of GATES) strip([g.x, g.z], [g.x + Math.sin(g.yaw) * 4.4, g.z + Math.cos(g.yaw) * 4.4], g.w / 2);
  blocks.fan('ground', [-218, -181.9], [[-216.2, -186.2], [-221, -185], [-226.6, -181.9], [-226.9, -180.1], [-224.6, -178.6], [-216.2, -177.6]], 0.044, FLAG);
  // A kerb down both sides, but not over another walk.
  for (const leg of LEGS) {
    const { a, b, half } = leg; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; const pen = blocks.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(-dz, dx)).on('solid');
    for (const side of [-1, 1]) {
      let from = null; const N = Math.ceil(l / 0.25);
      for (let i = 0; i <= N; i += 1) {
        const s = (i / N) * l; const [x, z] = [a[0] + dx * s - dz * side * (half + 0.06), a[1] + dz * s + dx * side * (half + 0.06)]; const free = i < N && offWalks(x, z, leg) > 0;
        if (free && from === null) from = s; if (free || from === null) continue;
        if (s - from > 0.4) pen.box((from + s) / 2 - l / 2, 0, side * (half + 0.06), s - from, 0.11, 0.12, KERB); from = null;
      }
    }
  }
  for (let i = 0, N = 72; i < N; i += 1) { // and round the round
    const [p, q] = [i, i + 1].map((k) => { const a = (k / N) * Math.PI * 2; return [M[0] + Math.sin(a) * (ROUND + 0.06), M[1] + Math.cos(a) * (ROUND + 0.06)]; });
    if (LEGS.some((l) => offLeg(l, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2) < l.half + 0.1)) continue;
    const pen = blocks.at(...M).on('solid'); pen.bar(p[0] - M[0], p[1] - M[1], q[0] - M[0], q[1] - M[1], 0, 0.11, 0.12, KERB);
  }
  const long = wall(town); GATES.forEach((g, i) => (i ? leaves(town, g) : columns(town, g)));
  monument(town); basin(town, water); hut(town); playgrounds(town); const stand = seeds(town);

  /* Benches looking in at the round, and down the walks, now on this side and now on that;
     and a lamp here and there between. */
  let n = 0;
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * Math.PI * 2 + 0.05; const [x, z] = [M[0] + Math.sin(a) * (ROUND + 0.62), M[1] + Math.cos(a) * (ROUND + 0.62)];
    if (LEGS.some((l) => offLeg(l, x, z) < l.half + 1.1) || solids.hit(x, z, 0.8)) continue;
    n += 1; if (n % 3) parkBench(town, x, z, a + Math.PI, n); else lamp(town, x, z, a + Math.PI, true);
  }
  LEGS.forEach((leg, k) => {
    const { a, b, half } = leg; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (let s = 3.2, i = k; s < l - 2; s += 3.7, i += 1) {
      const side = i % 2 ? 1 : -1; const [x, z] = [a[0] + dx * s - dz * side * (half + 0.55), a[1] + dz * s + dx * side * (half + 0.55)]; const yaw = Math.atan2(dz * side, -dx * side);
      if (offWalks(x, z, leg) < 0.9 || solids.hit(x, z, 1)) continue;
      if (i % 5 < 2) parkBench(town, x, z, yaw, i); else if (i % 5 === 3) lamp(town, x, z, yaw, i % 2 === 0); else if (i % 5 === 4) bin(town, x, z);
    }
  });
  for (const t of TABLES) table(town, ...t);

  /* And the trees: tall, and near enough together that in summer there is more shade than
     sun; but nothing on a walk, or where children are. */
  const grown = []; const roll = dice(4107);
  const put = (kind, x, z) => grown.push(grow(town, kind, x, z, 5200 + grown.length));
  put('willow', ...WILLOW);
  const offWall = (x, z) => Math.min(...RING.map((p, i) => offLeg({ a: p, b: RING[(i + 1) % RING.length] }, x, z)));
  const S = 4.3; const [x0, z0] = [-222, -227];
  for (let i = 0; i < 20; i += 1) for (let j = 0; j < 20; j += 1) {
    const [x, z] = [x0 + (i + 0.5 + (j % 2) * 0.5 + roll.range(-0.26, 0.26)) * S, z0 + (j + 0.5 + roll.range(-0.26, 0.26)) * S]; const pick = roll();
    // Planes to the north, limes to the south, and the dark ones among them anywhere.
    const kind = pick < 0.1 ? 'cedar' : pick < 0.32 ? 'spruce' : pick < 0.4 ? 'magnolia' : (x < -186) === (roll() < 0.8) ? 'plane' : 'lime'; const k = GROWS[kind];
    if (!inside(RING, x, z) || offWall(x, z) < 1.3 || offWalks(x, z) < k.r + 0.75 || solids.hit(x, z, k.r + 0.6)) continue;
    if ([PLAYGROUND, SWINGS, { ...BASIN, r: 3.4 }, { ...HOUSE, r: 3 }, { ...SEEDS, r: 2.2 }].some((g) => Math.hypot(x - g.x, z - g.z) < g.r + k.r + 0.7) || grown.some((t) => Math.hypot(t.x - x, t.z - z) < Math.max(3.2, (k.room + GROWS[t.kind].room) * 0.72))) continue;
    // Nor right before somebody's knees.
    if (seats.some((s) => Math.hypot(s.x + Math.sin(s.yaw) * 1 - x, s.z + Math.cos(s.yaw) * 1 - z) < 1.3 + k.r)) continue;
    if (Math.hypot(x - FIR.x, z - FIR.z) < 4) continue;
    put(kind, x, z);
    // Not much grows round the foot of a big one.
    if (k.r <= 0.25) continue;
    const bare = Array.from({ length: 9 }, (_, v) => { const a = (v / 9) * TAU; const q = roll.range(0.5, 0.9) + k.r; return [x + Math.cos(a) * q, z + Math.sin(a) * q]; });
    blocks.fan('ground', [x, z], bare, 0.026, '#7d6f52'); blocks.frayed('ground', bare, 0.026, '#7d6f52', 0.6);
  }
  // On the grass between the wall and the main road there are palms, and under them what has the large leaves.
  const [p, q] = [RING[0], RING[1]]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const [dx, dz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; const g = GATES[1]; const gate = (g.x - p[0]) * dx + (g.z - p[1]) * dz;
  for (let s = 2.4, i = 0; s < l - 1; s += 2.6, i += 1) {
    const [x, z] = [p[0] + dx * s + dz * 1.25, p[1] + dz * s - dx * 1.25]; if (Math.abs(s - gate) < 2.7) continue;
    if (streets.gap(x, z) < 0.7) continue;
    if (i % 2 === 0) { put('palm', x, z); continue; }
    if (blocks.grove) blocks.grove.plant(canna, [x, z], { h: 1.1, yaw: i, seed: i + 60 }); else { const pen = blocks.at(x, z).on('solid'); pen.ball(0, 0.42, 0, 0.5, 0.5, 0.5, '#5f9147', 0.25, i); }
  }
  thrown(roll, 1);
  const fir = blocks.grove?.plant('pine', [FIR.x, FIR.z], { h: FIR.h, yaw: 0.6, seed: 24 }) ?? null; if (fir) fir.reach = 0; // newyear.js
  return { fir: { ...FIR, tree: () => fir }, // asked for, and not told: the rest of this is where things are, which is the same with a card and without one
    x: M[0], z: M[1], gates: GATES.map(({ x, z, yaw, w }) => ({ x, z, yaw, w })), legs: LEGS, round: ROUND, trodden, seeds: stand, basin: BASIN, play: [PLAYGROUND, SWINGS], wall: long, trees: grown.map(({ kind, x, z, h }) => ({ kind, x, z, h })) };
}
