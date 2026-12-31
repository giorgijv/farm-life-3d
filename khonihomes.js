/* khonihomes.js — where the people of Khoni live: the plots along the streets,
 * and the house, yard, fence, gate and trees on each.
 *
 * The house is the one western Georgia builds. The ground is wet, so it stands
 * off it, on stone or on a whole lower floor. A balcony runs the width of the
 * front, with a stair up to it from the yard, and the summer is lived out
 * there. The roof is painted metal, sloped on four sides, wide at the eaves.
 * Grapes grow over the path from the gate. By the gate, on the street side,
 * there is a bench.
 *
 * No two are the same and nobody placed any of them. layPlots() walks both
 * sides of every street and sets down as wide and deep a plot as will fit
 * without touching a road, a landmark or a neighbour; what stands on a plot
 * is then drawn from its own number, so the town is the same town every time.
 */
import { KIND } from './blocks.js';
import { madeOf } from './surfaces.js';
import { inside, within } from './khonimap.js';
import { pane } from './behind.js';
import { door, dropAt, fitOut, gasPipe, ridged, washing } from './fittings.js';
import { SITES, KEPT, CORNER, GEGIA, HIGH_STREET, BAZAAR, GROUND, STATION, YARD as BUSES, corners, overlap } from './khonisites.js';

/** Numbers from 0 to 1, the same ones every time for the same seed. */
export function dice(seed) {
  let a = (seed * 2654435761) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.range = (a0, b0) => a0 + (b0 - a0) * next();
  next.chance = (p) => next() < p;
  /* Somewhere in a shape. */
  next.within = (poly) => {
    const [xs, zs] = [0, 1].map((k) => poly.map((p) => p[k]));
    for (let k = 0; ; k += 1) { const [x, z] = [xs, zs].map((v) => next.range(Math.min(...v), Math.max(...v))); if (k > 40 || inside(poly, x, z)) return [x, z]; }
  };
  return next;
}

/* -------------------------------------------------------------------- */
/* The plots                                                             */
/* -------------------------------------------------------------------- */

/* Twice round the town: first the plots people would rather have, then
   smaller ones in whatever that left. */
const ROUNDS = [
  { widths: [21, 18.5, 16, 14], depths: [30, 26, 22, 18], step: 2.4 },
  { widths: [14, 12, 10.8], depths: [22, 17, 13.2], step: 1.6 },
  // In a corner or a bend, a small house; and where not even that goes, somebody's beans.
  { widths: [12.4, 10.8, 9.7], depths: [14, 12.6, 11.7], step: 1 },
  { widths: [15, 10, 7, 4.8, 3.6], depths: [9, 6.4, 4.6, 3.2, 2.3], step: 0.8, grows: ['beds', 'orchard', 'hazel', 'beds', 'maize'] },
];
/* On one in every few of them nobody lives: a garden that belongs to a house
   somewhere else. Fewer of those where the roads are busy. */
const LIVED = { main: 0.85, highway: 0.75, street: 0.7, lane: 0.6 };
const GROWS = ['hazel', 'maize', 'orchard', 'hazel', 'hay', 'maize', 'vines', 'orchard'];
/* From the edge of the road, or of its pavement, to the fence: room for a
   person to walk by and a bench to stand. */
export const VERGE = 1.45; // and for the gutter
const FIRST = 100; // the numbers before that are the neighbours' (nextdoor.js)
const GEGIA_FIRST = 950;

/* A road sign, and a clear view of it from a little way down the road. */
function inView({ x, z, yaw }) {
  const keep = { x: x + Math.sin(yaw) * 5, z: z + Math.cos(yaw) * 5, w: 4.4, d: 12, yaw };
  return { c: corners(keep), x: keep.x, z: keep.z, r: 6.5 };
}

/* What the bus station takes up, on both sides of its street. */
const atStation = () => {
  const [x, z] = [0, 1].map((k) => BUSES.reduce((a, p) => a + p[k], 0) / BUSES.length);
  return [{ c: corners(STATION.flats, 1.2), x: STATION.flats.x, z: STATION.flats.z, r: 12 }, { poly: BUSES, x, z, r: 21 }];
};

/* Things by where they are, so that whoever asks what is near looks at a few and
   not at everything there is in the town. */
function filed(C = 32) {
  const cells = new Map();
  const about = (x, z, r, f) => {
    for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i += 1) {
      for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j += 1) if (f(i * 4096 + j)) return;
    }
  };
  return {
    put(t) { about(t.x, t.z, t.r, (k) => { if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); }); },
    find(x, z, r, is) { let got = null; about(x, z, r, (k) => (got = cells.get(k)?.find(is) ?? null)); return got; },
  };
}

/* Where the ground is that begins `s` along a street and is `w` wide, and so far back from
   it and so deep; and nothing, where the bend is too tight to have a front along it. */
function frontage(e, side, s, w) {
  const [[ax, az], [bx, bz]] = [s, s + w].map((v) => {
    const f = Math.max(0, Math.min(1, v / e.length)) * (e.samples.length - 1);
    const i = Math.min(e.samples.length - 2, Math.floor(f));
    const [p, q] = [e.samples[i], e.samples[i + 1]];
    return [p.x + (q.x - p.x) * (f - i), p.z + (q.z - p.z) * (f - i)];
  });
  const l = Math.hypot(bx - ax, bz - az);
  if (l < w * 0.86) return null;
  // Away from the road, on this side of it.
  const [ox, oz] = [-((bz - az) / l) * side, ((bx - ax) / l) * side];
  return (d, more = 0) => {
    const back = e.half + e.pave + (e.pave ? 0.35 : VERGE) + more + d / 2;
    return { w, d, x: (ax + bx) / 2 + ox * back, z: (az + bz) / 2 + oz * back, yaw: Math.atan2(-ox, -oz), street: e.id, cls: e.cls, side };
  };
}

/** Where on Gegia Street nobody lives: the ground where they play, and the green corner; and a wall, and its crossing. */
export function gegiaOpen(streets) {
  const e = streets.edges.find((k) => k.id === GEGIA.street);
  return [...GEGIA.open, GEGIA.wall, { side: 1, s: GEGIA.crossing, w: 2, d: 0 }].map(({ side, s, w, d }) => frontage(e, side, s, w)(d));
}

/** Where everybody lives, and what is grown between: `gardens`; and what is `open` to all.
    `taken` is the ground that is spoken for. */
export function layPlots(streets, signs = [], taken = []) {
  const all = alongStreets(streets, signs, taken);
  /* Whose garden the shelter at the corner is in has none; found out last, or every garden
     laid after it would be another one. Next door then has a fence of their own there. */
  for (let i = all.length - 1; i >= 0; i -= 1) if (overlap(corners(CORNER, 1.5), corners(all[i]))) { if (all[i + 1]?.shares) Object.assign(all[i + 1], { shares: null, fenced: 0 }); all.splice(i, 1); }
  /* Gegia Street is as it is there, and not as it comes. That too is put in last. */
  const e = streets.edges.find((k) => k.id === GEGIA.street); const open = gegiaOpen(streets).slice(0, 2); const hers = open.map((p) => corners(p));
  for (let i = all.length - 1; i >= 0; i -= 1) if (all[i].street === e.id || hers.some((c) => overlap(c, corners(all[i])))) { if (all[i + 1]?.shares) Object.assign(all[i + 1], { shares: null, fenced: 0 }); all.splice(i, 1); }
  GEGIA.homes.forEach(({ side, s, w, d, as }, i, list) => {
    const last = list[i - 1]; const next = last?.side === side && s - last.s - last.w < 0.5;
    all.push({ ...frontage(e, side, s, w)(d), id: GEGIA_FIRST + i, as, shares: next ? (side > 0 ? 'r' : 'l') : null, fenced: next ? last.d : 0 });
  });
  return Object.assign(all.filter((p) => !p.grows), { gardens: all.filter((p) => p.grows), open });
}

function alongStreets(streets, signs, shops) {
  const { edges, greens } = streets;
  const station = atStation();
  const taken = filed();
  for (const s of KEPT) taken.put({ c: corners(s, 2.5), x: s.x, z: s.z, r: Math.hypot(s.w, s.d) / 2 + 4 });
  for (const s of signs) taken.put(inView(s));
  for (const s of shops) taken.put({ c: corners(s, 0.6), x: s.x, z: s.z, r: Math.hypot(s.w, s.d) / 2 + 1 });
  for (const s of station) if (s.c) taken.put(s);
  const kept = [...Object.values(greens), BAZAAR, ...station.filter((s) => s.poly).map((s) => s.poly)];
  const OUT = 9; // how far past the edge of town the last gardens reach

  /* Asked some thousands of times, half a unit further along the road each
     time, and nearly always no. What was in the way last time is as a rule
     what is in the way this time, so that is asked first. */
  let blocker = null;
  let badSide = 0;
  const fits = (plot) => {
    const c = corners(plot);
    for (const [x, z] of c) {
      if (streets.past(x, z) > OUT) return false;
      if (streets.gap(x, z) < 0.8) return false;
    }
    const r = Math.hypot(plot.w, plot.d) / 2;
    const runsInto = (t) => (t.x - plot.x) ** 2 + (t.z - plot.z) ** 2 < (t.r + r) ** 2 && overlap(t.c, c);
    if (blocker && runsInto(blocker)) return false;
    const by = taken.find(plot.x, plot.z, r, runsInto);
    if (by) { blocker = by; return false; }
    /* Clear of every road, asked all round its edge: a road cannot be in the
       middle of a plot without having crossed the edge of it. And of the
       greens, of which there is seldom one near enough to ask about. */
    const greenBy = within(kept, plot.x, plot.z, r);
    for (let side = 0; side < 4; side += 1) {
      const i = (badSide + side) % 4;
      const p = c[i];
      const q = c[(i + 1) % 4];
      const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.3);
      for (let k = 0; k < n; k += 1) {
        const x = p[0] + ((q[0] - p[0]) * k) / n;
        const z = p[1] + ((q[1] - p[1]) * k) / n;
        if (streets.gap(x, z) < 0.8 || greenBy.some((poly) => inside(poly, x, z))) { badSide = i; return false; }
      }
    }
    return true;
  };

  const plots = [];
  const highStreet = new Set(HIGH_STREET);
  const order = { main: 0, street: 1, lane: 2, highway: 3 };
  const lined = edges.filter((e) => !e.beyond && !e.yard && !highStreet.has(e.id)).sort((a, b) => order[a.cls] - order[b.cls]);
  for (const { widths, depths, step, grows } of ROUNDS) for (const e of lined) {
    /* Nor does anybody dig over what lies between a house of everybody's and its street:
       two blocks of flats had beans before their only door, with a fence round them. */
    if (grows && e === lined[0]) for (const s of Object.values(SITES)) if (!s.to) { const v = s.d / 2 + 4.5; const strip = { x: s.x + Math.sin(s.yaw) * v, z: s.z + Math.cos(s.yaw) * v, w: s.w, d: 9, yaw: s.yaw }; taken.put({ c: corners(strip), x: strip.x, z: strip.z, r: Math.hypot(s.w, 9) / 2 }); }
    // Nor before the two gates of the old cemetery.
    if (grows && e === lined[0]) for (const [[a, b], [c, d]] of [GROUND.way.slice(0, 2), GROUND.way.slice(-2)]) { const l = Math.hypot(c - a, d - b) + 1.6; const way = { x: (a + c) / 2, z: (b + d) / 2, w: 2.6, d: l, yaw: Math.atan2(c - a, d - b) }; taken.put({ c: corners(way), x: way.x, z: way.z, r: l / 2 + 1.4 }); }
    for (const side of [1, -1]) {
      let s = 0;
      let last = null;
      const roll = dice(plots.length * 31 + (side > 0 ? 7 : 3) + Math.round(e.length * 10));
      while (s < e.length - (grows ? 3 : 6)) {
        let placed = null;
        for (let wi = Math.floor(roll() * 2.6); wi < widths.length && !placed; wi += 1) {
          const w = widths[wi];
          if (s + w > e.length + 2) continue;
          const at = frontage(e, side, s, w);
          if (!at) continue;
          for (let di = Math.floor(roll() * 1.8); di < depths.length && !placed; di += 1) {
            const d = depths[di];
            for (const more of [0, 0.5, 1.1]) {
              const plot = at(d, more);
              if (!fits(plot)) continue;
              placed = plot;
              break;
            }
          }
        }
        if (!placed) { s += step; last = null; continue; }
        placed.id = FIRST + plots.length;
        if (grows || !roll.chance(LIVED[e.cls])) placed.grows = roll.pick(grows ?? GROWS);
        /* Next door to the last one, near enough to share a fence with it:
           which side that is depends on which side of the road they are. */
        placed.shares = last ? (side > 0 ? 'r' : 'l') : null;
        placed.fenced = last?.d ?? 0; // so far back from the front of it
        plots.push(placed);
        taken.put({ c: corners(placed), x: placed.x, z: placed.z, r: Math.hypot(placed.w, placed.d) / 2 });
        last = placed;
        s += placed.w + 0.05;
      }
    }
  }
  return plots;
}

/* -------------------------------------------------------------------- */
/* What a house is made of                                               */
/* -------------------------------------------------------------------- */

export const PLASTER = ['#f4ead4', '#efe0bf', '#e2e9de', '#d3e3e6', '#f0d6b6', '#f5f1e6', '#e6d3ae', '#d2dfc6', '#ecc9a8', '#e7dccb'];
const TIMBER = ['#a87448', '#8f6240', '#b98a5b', '#7fa39a', '#8fabc0', '#a9b98f', '#c9b28a'];
export const ROOF = ['#b0533f', '#c26646', '#9b4a3c', '#6f8f69', '#a3a9ae', '#b9bcb8', '#6a8596', '#8f5a48', '#7c8f7a'];
const TRIM = ['#f7f3e8', '#ffffff', '#efe6d0', '#dfeaea', '#e9dfc6'];
const STONE = ['#b9b2a3', '#a8a296', '#c3b9a4', '#b0a79c'];
const BRICK = ['#b5694c', '#c07a58', '#a95f49'];
const GATE = ['#2f6e52', '#35608a', '#7c3f31', '#5a5f66', '#8c6a34', '#3d7c80', '#c0c4c4'];
const DOOR = ['#7b4b2d', '#5d7f6d', '#8a5a38', '#4f6b84', '#96704a'];
const PANE = '#5f7a8a';
export const LEAF = ['#6b9a44', '#7bab4c', '#5c8a40', '#88b356', '#73a04a'];
export const EVERGREEN = ['#4b7a45', '#3f6b43', '#55834a'];
const YARD = ['#86b45a', '#8fb761', '#7dac54', '#93b369'];
const BARK = ['#7d6146', '#6d5640', '#8b7156'];
const CLAY = ['#c26646', '#8f5a48', '#b0533f']; // of the roofs, the ones that are tiled
const PALE = ['#d29c7e', '#cb9173', '#c98a6b', '#d6a58a']; // brick again, as it is after sixty summers
const SLATE = ['#8f9390', '#a3a9ae', '#9a9b96', '#b9bcb8', '#8f9390', '#94604c'];
madeOf('plaster', PLASTER);
madeOf('boards', TIMBER);
madeOf('sheet', ROOF, SLATE);
madeOf('tile', CLAY);
madeOf('painted', TRIM, DOOR);
madeOf('rubble', STONE);
madeOf('brick', BRICK, PALE);
madeOf('iron', GATE, '#8b8f8c', '#d8b548');
madeOf('leaf', '#74343c', LEAF, EVERGREEN, '#5f9147', '#6b9c4c', '#578843');
madeOf('bark', BARK, '#8f7a5e');
madeOf('grass', YARD);
madeOf('concrete', '#b7b0a2', '#c1bbae', '#bdb7aa', '#c9c2b2', '#d8d2c4', '#b9b3a6');
madeOf('wood', '#8d6b48', '#b98f63', '#a8764c', '#a99c84', '#8e8d86', '#b7a27c', '#a07448', '#8a6b4a', '#a1794f', '#c49a68');
madeOf('painted', '#f2ede0', '#9cb8a6');
madeOf('earth', '#c9bfa8');
madeOf('soil', '#8c6a48');
madeOf('sheet', '#a3a9ae');
madeOf('rubble', '#b5aea0');

/** A window: a frame, and two panes of glass in it. `wall` is the box it is
    in the side of: { w, d, x, z } in the pen's frame. */
export function glazing(pen, wall, side, u, y, w, h, trim, roll, panes = 2, more = {}) {
  if (pen.blocks.grained) { pane(pen, wall, side, u, y, w, h, trim, roll(), { panes, ...more }); return; }
  const p = wall.x || wall.z ? pen.from(wall.x || 0, wall.z || 0) : pen;
  p.of(1).panel(side, wall.w, wall.d, u, y, w, h, 0.03, trim);
  const pw = (w - 0.1 * (panes + 1)) / panes;
  p.of(KIND.glass(roll()));
  for (let i = 0; i < panes; i += 1) {
    p.panel(side, wall.w, wall.d, u - w / 2 + 0.1 + pw / 2 + i * (pw + 0.1), y + 0.1, pw, h - 0.2, 0.05, PANE);
  }
  p.of(1);
}

export function doorway(pen, wall, side, u, y, w, h, trim, leaf) {
  if (pen.blocks.grained) { const v = Math.sin(pen.x * 12.9 + pen.z * 78.2 + u * 37.7 + y) * 43758.5; door(pen, side, wall, u, y, w, h, trim, leaf, v - Math.floor(v)); return; }
  const p = wall.x || wall.z ? pen.from(wall.x || 0, wall.z || 0) : pen;
  p.panel(side, wall.w, wall.d, u, y, w + 0.24, h + 0.12, 0.03, trim);
  p.panel(side, wall.w, wall.d, u, y, w, h, 0.05, leaf);
}

/* A balcony across a front: its floor, posts to the eaves with a bracket each
   side of every one, two rails, and the turned bars between them. Bars are on
   the near layer: past sixty units they are not seen, and there are a lot. */
export function balcony(pen, near, { w, d, z, y, h, posts, trim, floor, gap = null }) {
  const front = z + d / 2;
  pen.box(0, y - 0.14, z, w, 0.14, d, floor, 'B');
  const step = (w - 0.16) / (posts - 1);
  for (let i = 0; i < posts; i += 1) {
    const x = -w / 2 + 0.08 + i * step;
    pen.box(x, y, front - 0.08, 0.13, h, 0.13, trim, 't');
    for (const s of [-1, 1]) {
      if ((i === 0 && s < 0) || (i === posts - 1 && s > 0)) continue;
      const a = [x + s * 0.06, y + h - 0.62, front - 0.06];
      const b = [x + s * Math.min(0.62, step * 0.42), y + h - 0.16, front - 0.06];
      const c = [x + s * 0.06, y + h - 0.16, front - 0.06];
      if (s > 0) pen.tri(a, b, c, trim); else pen.tri(b, a, c, trim);
      if (s > 0) pen.tri(b, a, c, trim); else pen.tri(a, b, c, trim);
    }
  }
  pen.box(0, y + h - 0.18, front - 0.08, w, 0.18, 0.12, trim, 'B');
  // The rail, along the front and back down both ends, left open at a stair.
  const runs = gap
    ? [[-w / 2 + 0.05, gap[0]], [gap[1], w / 2 - 0.05]].filter(([a, b]) => b - a > 0.3)
    : [[-w / 2 + 0.05, w / 2 - 0.05]];
  for (const [a, b] of runs) {
    pen.box((a + b) / 2, y + 0.78, front - 0.08, b - a, 0.09, 0.1, trim, 'B');
    pen.box((a + b) / 2, y + 0.1, front - 0.08, b - a, 0.06, 0.08, trim);
    const n = Math.max(2, Math.round((b - a) / 0.26));
    for (let i = 1; i < n; i += 1) {
      const x = a + ((b - a) * i) / n;
      near.panel('f', 0, (front - 0.08) * 2, x, y + 0.14, 0.09, 0.66, 0, trim);
      near.panel('k', 0, (0.08 - front) * 2, -x, y + 0.14, 0.09, 0.66, 0, trim);
    }
  }
  for (const s of [-1, 1]) {
    pen.box(s * (w / 2 - 0.05), y + 0.78, z, 0.09, 0.09, d - 0.1, trim, 'B');
    pen.box(s * (w / 2 - 0.05), y + 0.1, z, 0.07, 0.06, d - 0.1, trim);
  }
}

/* A straight stair, its foot at the front, climbing back to `y`. */
export function stair(pen, x, z, w, y, colour, run = 0.3) {
  const n = Math.max(3, Math.round(y / 0.21));
  for (let i = 0; i < n; i += 1) {
    const h = (y * (n - i)) / n;
    pen.box(x, 0, z + run * (i + 0.5), w, h, run, colour, 'k');
  }
  return n * run;
}

export function chimney(pen, x, z, y, h, colour) {
  pen.box(x, y, z, 0.55, h, 0.45, colour);
  pen.box(x, y + h, z, 0.7, 0.12, 0.6, '#d8d2c4', 'B');
}

/* One storey, off the ground on stone: the old house of the region. */
export function oda(pen, near, solids, roll, o) {
  const { w, d } = o;
  const base = roll.range(0.75, 1.25);
  const wallH = 2.35;
  const deck = 1.45;
  const wood = roll.chance(0.55);
  const wall = o.wall ?? roll.pick(wood ? TIMBER : PLASTER);
  const trim = o.trim ?? roll.pick(TRIM);
  const roof = o.roof ?? roll.pick(ROOF);
  const bodyD = d - deck;
  const body = { w, d: bodyD, x: 0, z: -deck / 2 };
  pen.box(0, 0, body.z, w - 0.2, base, bodyD - 0.2, roll.pick(STONE), 't');
  const posts = Math.max(4, Math.round(w / 1.7));
  // Stone piers under the front of the balcony.
  for (let i = 0; i < posts; i += posts > 5 ? 2 : 1) {
    pen.box(-w / 2 + 0.2 + (i * (w - 0.4)) / (posts - 1), 0, d / 2 - 0.2, 0.34, base, 0.34, roll.pick(STONE), 't');
  }
  pen.box(0, base, body.z, w, wallH, bodyD, wall, 'tB');
  if (wood) {
    // Boards: a darker line every so often along the sides that are seen.
    for (const side of ['l', 'r']) {
      for (let k = 1; k < 5; k += 1) near.from(0, body.z).tone(0.82).panel(side, w, bodyD, 0, base + k * 0.46, bodyD, 0.03, 0.012, wall);
    }
  }
  const sw = 1.5;
  const sx = o.sx ?? (roll.chance(0.6) ? 0 : roll.pick([-1, 1]) * (w / 2 - 1.1));
  balcony(pen, near, { w, d: deck, z: d / 2 - deck / 2, y: base, h: wallH, posts, trim, floor: '#8d6b48', gap: [sx - sw / 2, sx + sw / 2] });
  const out = stair(pen, sx, d / 2, sw, base, '#b7b0a2');
  doorway(pen, body, 'f', sx, base, 0.95, 1.95, trim, roll.pick(DOOR));
  const slots = [];
  for (let u = -w / 2 + 1.05; u <= w / 2 - 1.0; u += 1.85) if (Math.abs(u - sx) > 1.25) slots.push(u);
  slots.forEach((u) => glazing(pen, body, 'f', u, base + 0.75, 0.95, 1.2, trim, roll));
  for (const side of ['l', 'r']) {
    for (const u of bodyD > 4.6 ? [-1.3, 1.3] : [0]) glazing(pen, body, side, u, base + 0.8, 0.9, 1.15, trim, roll);
  }
  glazing(pen, body, 'k', -w / 4, base + 0.9, 0.9, 1.05, trim, roll);
  glazing(pen, body, 'k', w / 4, base + 0.9, 0.9, 1.05, trim, roll);
  const eaves = base + wallH;
  const rise = roll.range(1.3, 1.9);
  pen.roof(0, eaves, 0, w + 1.0, d + 0.9, rise, Math.max(0.6, w - d + 0.9), roof);
  if (pen.blocks.grained) ridged(near, 0, eaves, 0, w + 1.0, d + 0.9, rise, Math.max(0.6, w - d + 0.9), roof);
  const built = { eaves, w, d, body, half: w / 2 + 0.5, front: d / 2 + 0.45, back: -d / 2 - 0.45, wallFront: d / 2 - 0.02, wallBack: -d / 2, floor: base, meter: sx + (sx > 0 ? -0.82 : 0.82) };
  if (roll.chance(0.7)) chimney(pen, w * roll.pick([-0.22, 0.24]), -d * 0.12, eaves + rise * 0.45, rise * 0.85, roll.pick(BRICK));
  return { out, sx, top: eaves + rise, built };
}

/* Two storeys: a plastered or block-built ground floor, and the balcony
   upstairs, on columns, with the stair up to it along the side of the house. */
export function twoStorey(pen, near, solids, roll, o) {
  const { w, d } = o;
  const h0 = 2.35;
  const h1 = 2.45;
  const deck = 1.5;
  const wall = o.wall ?? roll.pick(PLASTER);
  const lower = o.lower ?? (roll.chance(0.5) ? wall : roll.pick(STONE));
  const trim = o.trim ?? roll.pick(TRIM);
  const roof = o.roof ?? roll.pick(ROOF);
  const bodyD = d - deck;
  const body = { w, d: bodyD, x: 0, z: -deck / 2 };
  pen.box(0, 0, body.z, w, h0, bodyD, lower, 't');
  pen.box(0, h0, body.z, w, h1, bodyD, wall, 'tB');
  const posts = Math.max(4, Math.round(w / 2));
  const under = Array.from({ length: posts }, (_, i) => -w / 2 + 0.16 + (i * (w - 0.32)) / (posts - 1));
  for (const u of under) pen.box(u, 0, d / 2 - 0.16, 0.26, h0 - 0.14, 0.26, lower, 't');
  const side = o.side ?? roll.pick([-1, 1]);
  // The stair stands in front of the balcony's end and arrives at it.
  const sx = side * (w / 2 - 0.65);
  balcony(pen, near, { w, d: deck, z: d / 2 - deck / 2, y: h0, h: h1, posts, trim, floor: '#b9b3a6', gap: side > 0 ? [w / 2 - 1.25, w / 2 - 0.05] : [-w / 2 + 0.05, -w / 2 + 1.25] });
  const out = stair(pen, sx, d / 2, 1.1, h0, '#c1bbae', 0.24);
  for (const e of [-1, 1]) {
    // A sloping rail down each side of it.
    const x = sx + e * 0.52;
    const a = [x - 0.03, h0 + 0.8, d / 2]; const b = [x + 0.03, h0 + 0.8, d / 2];
    const c = [x + 0.03, 0.95, d / 2 + out - 0.1]; const f = [x - 0.03, 0.95, d / 2 + out - 0.1];
    pen.quad(a, f, c, b, trim);
    pen.quad(b, c, f, a, trim);
    pen.box(x, 0, d / 2 + out - 0.12, 0.08, 0.95, 0.08, trim, 't');
  }
  const door = -side * w * 0.12;
  doorway(pen, body, 'f', door, 0.02, 1.0, 1.95, trim, roll.pick(DOOR));
  doorway(pen, body, 'f', side * (w / 2 - 1.5), h0, 0.95, 1.95, trim, roll.pick(DOOR));
  for (let u = -w / 2 + 1.0; u <= w / 2 - 0.9; u += 1.95) {
    if (Math.abs(u - door) > 1.15) glazing(pen, body, 'f', u, 0.8, 1.0, 1.0, trim, roll);
    if (Math.abs(u - side * (w / 2 - 1.5)) > 1.15) glazing(pen, body, 'f', u, h0 + 0.75, 1.0, 1.2, trim, roll);
  }
  for (const s of ['l', 'r']) {
    for (const u of bodyD > 4.6 ? [-1.35, 1.35] : [0]) {
      glazing(pen, body, s, u, 0.85, 0.85, 0.95, trim, roll);
      glazing(pen, body, s, u, h0 + 0.8, 0.95, 1.15, trim, roll);
    }
  }
  for (const u of [-w / 4, w / 4]) {
    glazing(pen, body, 'k', u, 0.9, 0.8, 0.9, trim, roll);
    glazing(pen, body, 'k', u, h0 + 0.85, 0.95, 1.1, trim, roll);
  }
  const eaves = h0 + h1;
  const rise = roll.range(1.3, 1.8);
  pen.roof(0, eaves, 0, w + 0.9, d + 0.8, rise, Math.max(0.6, w - d + 0.9), roof);
  if (pen.blocks.grained) ridged(near, 0, eaves, 0, w + 0.9, d + 0.8, rise, Math.max(0.6, w - d + 0.9), roof);
  const built = { eaves, w, d, body, half: w / 2 + 0.45, front: d / 2 + 0.4, back: -d / 2 - 0.4, wallFront: d / 2 - 0.02, wallBack: -d / 2, meter: door + (door > 0 ? -0.85 : 0.85) };
  if (roll.chance(0.7)) chimney(pen, w * roll.pick([-0.22, 0.24]), -d * 0.12, eaves + rise * 0.45, rise * 0.85, roll.pick(BRICK));
  return { out, sx, door, posts: under, top: eaves + rise, built };
}

/* A small brick or plastered cottage, flat on the ground, with a gable and a
   porch: the newer, or the poorer. */
export function cottage(pen, near, solids, roll, o) {
  const { w, d } = o;
  const h = 2.45;
  const wall = o.wall ?? roll.pick(roll.chance(0.45) ? BRICK : PLASTER);
  const trim = o.trim ?? roll.pick(TRIM);
  const roof = o.roof ?? roll.pick(ROOF);
  const porch = 1.2;
  const bodyD = d - porch;
  const body = { w, d: bodyD, x: 0, z: -porch / 2 };
  pen.box(0, 0, body.z, w + 0.1, 0.22, bodyD + 0.1, STONE[0], 't');
  pen.box(0, 0.22, body.z, w, h - 0.22, bodyD, wall, 't');
  const sx = o.sx ?? roll.range(-w * 0.2, w * 0.2);
  pen.box(sx, 0, d / 2 - porch / 2, 2.6, 0.22, porch, '#bdb7aa', 'k');
  for (const s of [-1, 1]) pen.box(sx + s * 1.15, 0.22, d / 2 - 0.12, 0.14, h - 0.4, 0.14, trim, 't');
  pen.roof(sx, h - 0.2, d / 2 - porch / 2 + 0.1, 2.9, porch + 0.4, 0.45, 2.9, roof, trim, 0.08);
  doorway(pen, body, 'f', sx, 0.22, 0.95, 1.9, trim, roll.pick(DOOR));
  for (const u of [-w / 2 + 1.05, w / 2 - 1.05]) if (Math.abs(u - sx) > 1.2) glazing(pen, body, 'f', u, 0.95, 1.05, 1.1, trim, roll);
  for (const s of ['l', 'r']) for (const u of bodyD > 4.4 ? [-1.2, 1.2] : [0]) glazing(pen, body, s, u, 1.0, 0.9, 1.0, trim, roll);
  glazing(pen, body, 'k', 0, 1.05, 1.0, 0.95, trim, roll);
  const rise = roll.range(1.5, 2.0);
  pen.roof(0, h, body.z, w + 0.7, bodyD + 0.8, rise, w + 0.7, roof, wall);
  if (pen.blocks.grained) ridged(near, 0, h, body.z, w + 0.7, bodyD + 0.8, rise, w + 0.7, roof);
  const built = { eaves: h, w, d, body, half: w / 2 + 0.35, front: body.z + bodyD / 2 + 0.4, back: -d / 2 - 0.4, wallFront: body.z + bodyD / 2, wallBack: -d / 2, gap: [sx - 1.46, sx + 1.46], floor: 0.22, foot: 0.3, meter: sx + (sx > 0 ? -0.82 : 0.82) };
  if (roll.chance(0.6)) chimney(pen, w * 0.28, body.z - 0.6, h + rise * 0.4, rise * 0.9, roll.pick(BRICK));
  return { out: 0.2, sx, top: h + rise, built };
}

/* What Khoni is built of more than of anything. The lower floor is rendered and has
   small windows; the upper one is of brick, with white stones up its corners and tall
   windows all in a row; the roof is four low slopes of slate with one chimney in the
   middle. The best door is upstairs, and a stair with white balusters goes up along the
   front to it. Or the same in white from top to bottom. */
export function brick(pen, near, solids, roll, o) {
  const { w, d } = o;
  const [h0, h1, walk] = [2.3, 2.8, 1.3];
  const white = o.white ?? roll.chance(0.36);
  const wall = o.wall ?? (white ? '#f5f1e6' : roll.pick(PALE));
  const lower = white ? wall : o.lower ?? roll.pick(['#b7b0a2', '#c1bbae', '#e6d3ae', '#d8d2c4']);
  const trim = white ? roll.pick(['#ffffff', '#dfeaea']) : roll.pick(['#f7f3e8', '#ffffff', '#dfeaea']);
  const s = o.side ?? roll.pick([-1, 1]);
  const [bodyD, eaves] = [d - walk, h0 + h1];
  const body = { w, d: bodyD, x: 0, z: -walk / 2 };
  const [wallFront, foot] = [d / 2 - walk, d / 2 - walk / 2];
  pen.box(0, 0, body.z, w, h0, bodyD, lower, 't');
  pen.box(0, h0, body.z, w, h1, bodyD, wall, 'tB');
  for (const [y, h, out] of [[h0 - 0.05, 0.14, 0.12], [eaves - 0.16, 0.16, 0.2]]) pen.box(0, y, body.z, w + out, h, bodyD + out, trim, h > 0.15 ? 't' : '');
  /* Up to the door: a landing at one end, and from there down along the wall. */
  const [top, N, run] = [1.9, 11, 0.27];
  const x0 = s * (w / 2 - top);
  pen.box(s * (w / 2 - top / 2), 0, foot, top, h0, walk, lower, 'k');
  for (let i = 0; i < N; i += 1) pen.box(x0 - s * run * (i + 0.5), 0, foot, run, (h0 * (N - i - 0.5)) / N, walk, '#c1bbae', 'k');
  const end = x0 - s * run * N;
  const rail = d / 2 - 0.06;
  // The hand rail: along the landing, round its end, and down.
  pen.box(s * (w / 2 - top / 2), h0 + 0.82, rail, top, 0.1, 0.14, trim, '').box(s * (w / 2 - 0.06), h0 + 0.82, foot, 0.14, 0.1, walk, trim, 'k');
  const slope = [[x0, h0 + 0.92], [end, 1.05], [end, 0.92], [x0, h0 + 0.79]];
  for (const [z, way] of [[rail + 0.06, 1], [rail - 0.06, -1]]) { const q = slope.map(([x, y]) => [x, y, z]); if (way * s > 0) q.reverse(); pen.quad(...q, trim); }
  { const q = [[x0, h0 + 0.92, rail - 0.06], [x0, h0 + 0.92, rail + 0.06], [end, 1.05, rail + 0.06], [end, 1.05, rail - 0.06]]; if (s < 0) q.reverse(); pen.quad(...q, trim); }
  pen.box(end, 0, rail, 0.18, 1.15, 0.18, trim).box(x0, h0, rail, 0.16, 0.98, 0.16, trim);
  const turned = (x, y, z, h) => near.drum(x, y, z, 0.05, 0.035, h, trim, 5, false);
  for (let i = 0; i < 7; i += 1) turned(s * (w / 2 - 0.16 - i * 0.26), h0, rail, 0.84);
  for (let i = 1; i < 4; i += 1) turned(s * (w / 2 - 0.06), h0, rail - i * 0.3, 0.84);
  for (let i = 0; i < N; i += 1) { const y = (h0 * (N - i - 0.5)) / N; turned(x0 - s * run * (i + 0.5), y, rail, h0 + 0.8 - ((h0 - 0.13) * (i + 0.5)) / N - y); }
  if (roll.chance(0.6)) {
    // A little roof over the landing, on two iron posts.
    for (const x of [w / 2 - 0.1, w / 2 - top + 0.1]) pen.box(s * x, h0 + 0.9, rail, 0.06, 1.55, 0.06, trim, 'tB');
    pen.box(s * (w / 2 - top / 2 + 0.06), h0 + 2.42, foot + 0.12, top + 0.3, 0.07, walk + 0.2, roll.pick(SLATE), '');
  }
  doorway(pen, body, 'f', s * (w / 2 - 0.95), h0, 1.0, 2.05, trim, roll.pick(DOOR));
  // And the one that is used, below, on the other side.
  const door = -s * (w / 2 - 1.15);
  doorway(pen, body, 'f', door, 0.04, 0.95, 1.95, trim, roll.pick(DOOR));
  pen.box((end - s * 0.1 - s * w / 2) / 2, 0, foot, w / 2 + s * end - 0.1, 0.07, walk, '#bdb7aa', 'kB');
  const tall = { bar: 0.09, sill: 0.7, over: 1 };
  const row = (side, from, to, y, wide, h, most, more) => { const n = Math.max(1, Math.min(most, Math.floor((to - from) / (wide + 0.5)))); for (let i = 0; i < n; i += 1) glazing(pen, body, side, from + ((to - from) * (i + 0.5)) / n, y, wide, h, trim, roll, 2, more); };
  const [a, b] = [-w / 2 + 0.25, w / 2 - top].map((v) => v * s).sort((p, q) => p - q);
  row('f', a, b, h0 + 0.62, 0.94, 1.62, 5, tall);
  { const [p, q] = [end - s * 0.4, door + s * 0.8]; if (Math.abs(p - q) > 1.1 && (p - q) * s > 0) glazing(pen, body, 'f', (p + q) / 2, 0.95, 0.8, 0.8, trim, roll); }
  for (const side of ['l', 'r']) { row(side, -bodyD / 2 + 0.3, bodyD / 2 - 0.3, h0 + 0.62, 0.94, 1.62, 3, tall); row(side, -bodyD / 2 + 0.5, bodyD / 2 - 0.5, 0.95, 0.8, 0.8, 2); }
  row('k', -w / 2 + 0.4, w / 2 - 0.4, h0 + 0.62, 0.94, 1.62, 3, tall); row('k', -w / 2 + 0.6, w / 2 - 0.6, 0.95, 0.8, 0.8, 2);
  if (!white) {
    const wallPen = near.from(0, body.z);
    for (let k = 0; k < 6; k += 1) for (const c of [-1, 1]) for (const side of ['f', 'k', 'l', 'r']) {
      const across = side === 'f' || side === 'k';
      const wide = (k % 2 === 0) === across ? 0.46 : 0.26;
      wallPen.panel(side, w, bodyD, c * ((across ? w : bodyD) / 2 - wide / 2), h0 + 0.12 + k * 0.42, wide, 0.36, 0.025, trim);
    }
  }
  const [rw, rd, rise] = [w + 0.95, bodyD + 0.95, roll.range(1.1, 1.45)];
  const roof = o.roof ?? roll.pick(SLATE);
  const ridge = Math.max(0.5, w - bodyD);
  pen.roof(0, eaves, body.z, rw, rd, rise, ridge, roof);
  if (pen.blocks.grained) ridged(near, 0, eaves, body.z, rw, rd, rise, ridge, roof);
  chimney(pen, roll.range(-0.3, 0.3), body.z, eaves + rise - 0.15, 0.6, '#e7dccb');
  const built = { eaves, w, d, body, half: rw / 2, front: body.z + rd / 2, back: body.z - rd / 2, wallFront, wallBack: -d / 2, foot: 0.1, meter: door + s * 0.85 };
  return { out: 0.2, sx: door, door, top: eaves + rise, built };
}

/* -------------------------------------------------------------------- */
/* What grows                                                            */
/* -------------------------------------------------------------------- */

/* How far a crown spreads and where it starts, as shares of the height: what
   the camera has to keep out of. A palm is thin enough to see through. */
const CROWN = {
  round: [0.38, 0.34], fruit: [0.27, 0.39], cypress: [0.125, 0.1], pine: [0.22, 0.24], magnolia: [0.26, 0.24], poplar: [0.14, 0.16],
  oak: [0.27, 0.34], // as far as the balcony at number 7
};
/** Files a tree: its trunk to walk round, its crown to keep the camera out of. */
export function standing(solids, views, x, z, r, type, h) {
  solids.post(x, z, r, h, 'tree');
  if (CROWN[type]) views.post(x, z, CROWN[type][0] * h, h, 'crown').y0 = CROWN[type][1] * h;
}

const KINDS_GROWN = new Set(['cypress', 'palm', 'pine', 'magnolia', 'poplar', 'hazel']);
/* What stands in a yard in Khoni: what it is grown as, how tall, how much room it
   wants, and what is its own about it. The trunks are painted white in spring. */
const YARD_TREES = {
  walnut: ['round', 4.8, 6.6, 1.5, { sprig: 'walnut' }], persimmon: ['fruit', 3.3, 4.4, 0.95, { sprig: 'broad' }],
  plum: ['fruit', 2.9, 3.8, 0.95, { tone: [1.12, 0.34, 0.74], leaf: '#74343c' }], apple: ['fruit', 2.9, 3.9, 0.95, {}],
  fig: ['round', 2.8, 3.6, 1.1, { sprig: 'vine' }], hazel: ['hazel', 2.6, 3.3, 1.1, {}], magnolia: ['magnolia', 3.6, 5, 0.95, {}],
  cypress: ['cypress', 4.5, 6.8, 0.95, {}], palm: ['palm', 3.8, 5.6, 0.95, {}], pine: ['pine', 6.6, 9, 1.2, {}],
};
/** A tree, on the pen's own spot. Returns how thick its trunk is. Where there
    is a grove (trees.js) that has the growing of it, and this is only for a
    machine that could not draw one. */
export function tree(pen, kind, h, seed, { leaf: hex = null, ...own } = {}) {
  const r = dice(seed + 1);
  if (pen.blocks.grove) {
    pen.blocks.grove.plant(kind === 'fruit' || KINDS_GROWN.has(kind) ? kind : 'round', pen.world(0, 0), { h, yaw: pen.yaw, seed, ...own });
    return { cypress: 0.16, palm: 0.2, pine: 0.2, magnolia: 0.19, poplar: 0.2, fruit: 0.15 }[kind] ?? 0.24;
  }
  const bark = r.pick(BARK);
  if (own.lime) pen.of(1).drum(0, 0, 0, 0.19, 0.17, Math.min(1, h * 0.28), '#f2ede0', 6, false);
  if (kind === 'cypress') {
    const g = r.pick(EVERGREEN);
    pen.of(1).drum(0, 0, 0, 0.13, 0.1, h * 0.14, bark, 5, false);
    pen.drum(0, h * 0.1, 0, h * 0.1, h * 0.125, h * 0.32, g, 7, false);
    pen.drum(0, h * 0.42, 0, h * 0.125, 0, h * 0.58, g, 7);
    return 0.16;
  }
  if (kind === 'palm') {
    pen.of(1).drum(0, 0, 0, 0.17, 0.13, h * 0.82, '#8f7a5e', 6, false);
    const y = h * 0.82;
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2 + r() * 0.4;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const out = h * r.range(0.24, 0.32);
      const lift = r.range(0.2, 0.7);
      const mid = [c * out * 0.55, y + lift, s * out * 0.55];
      const tip = [c * out, y + lift * 0.2 - 0.25, s * out];
      const [px, pz] = [-s * 0.26, c * 0.26];
      const a0 = [px * 0.4, y, pz * 0.4]; const b0 = [-px * 0.4, y, -pz * 0.4];
      const a1 = [mid[0] + px, mid[1], mid[2] + pz]; const b1 = [mid[0] - px, mid[1], mid[2] - pz];
      const g = i % 2 ? '#5f8f49' : '#6f9d50';
      pen.quad(b0, a0, a1, b1, g).quad(a0, b0, b1, a1, g);
      pen.tri(b1, a1, tip, g).tri(a1, b1, tip, g);
    }
    return 0.2;
  }
  if (kind === 'pine') {
    const g = r.pick(EVERGREEN);
    pen.of(1).drum(0, 0, 0, 0.17, 0.12, h * 0.3, bark, 5, false);
    for (let i = 0; i < 3; i += 1) pen.drum(0, h * (0.24 + i * 0.22), 0, h * (0.24 - i * 0.055), 0, h * 0.36, g, 7);
    return 0.2;
  }
  if (kind === 'magnolia') {
    pen.of(1).drum(0, 0, 0, 0.16, 0.12, h * 0.34, bark, 5, false);
    pen.ball(0, h * 0.62, 0, h * 0.26, h * 0.38, h * 0.26, r.pick(EVERGREEN), 0.16, seed);
    return 0.19;
  }
  if (kind === 'poplar') {
    pen.of(1).drum(0, 0, 0, 0.17, 0.12, h * 0.25, bark, 5, false);
    pen.of(KIND.leaf(r())).ball(0, h * 0.58, 0, h * 0.14, h * 0.42, h * 0.14, r.pick(LEAF), 0.14, seed);
    pen.of(1);
    return 0.2;
  }
  // The rest are round: walnut and mulberry for shade, apple and plum for fruit.
  const small = kind === 'fruit';
  const v = r();
  const k = small ? KIND.fruit(v) : KIND.leaf(v);
  const g = hex ?? r.pick(LEAF);
  const trunk = small ? 0.11 : 0.2;
  pen.of(1).drum(0, 0, 0, trunk, trunk * 0.7, h * 0.46, bark, 5, false);
  const spread = h * (small ? 0.27 : 0.3);
  pen.of(k).ball(0, h * 0.68, 0, spread, h * 0.29, spread, g, 0.17, seed);
  if (!small) {
    const a = r() * 6.28;
    pen.tone(0.93).ball(Math.cos(a) * spread * 0.62, h * 0.54, Math.sin(a) * spread * 0.62, spread * 0.68, h * 0.2, spread * 0.68, g, 0.17, seed + 3);
    pen.tone(1.06).ball(-Math.cos(a) * spread * 0.55, h * 0.6, -Math.sin(a) * spread * 0.6, spread * 0.62, h * 0.19, spread * 0.62, g, 0.17, seed + 5);
    pen.tone(1);
  }
  pen.of(1);
  return trunk + 0.04;
}

/** Throws so many dice and does not look at them. What is planted one way here
    and another way on another machine is to take the same number of throws in
    both, or whatever comes after it in the town would stand somewhere else. */
export function thrown(roll, n) { for (let i = 0; i < n; i += 1) roll(); }

/** Vines over whatever there is between two corners, `h` up (trees.js). `over`:
    there is a table under them that the farmer sits at. */
export function vines(pen, x0, z0, x1, z1, h, seed = 1, over = false) {
  const SQUARE = 1.7;
  const [nx, nz] = [Math.max(1, Math.round((x1 - x0) / SQUARE)), Math.max(1, Math.round((z1 - z0) / SQUARE))];
  const k = Math.max((x1 - x0) / nx, (z1 - z0) / nz);
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      const [x, z] = pen.world(x0 + ((x1 - x0) * (i + 0.5)) / nx, z0 + ((z1 - z0) * (j + 0.5)) / nz);
      pen.blocks.grove.plant('vines', [x, h, z], { h: k, yaw: pen.yaw + (((i + j * 2) % 4) * Math.PI) / 2, seed: seed + i * 5 + j });
      bunches(pen, x0 + ((x1 - x0) * (i + 0.5)) / nx, z0 + ((z1 - z0) * (j + 0.5)) / nz, h, k, seed + i * 5 + j, over);
    }
  }
}

/* And the grapes on them, from the end of the summer until they are picked:
   two or three bunches to a square, hanging down through the leaves. A berry is
   two fingers across, and nine to a bunch is a good many: over the fence it has
   eight sides, and over one's own head twenty. They are on a sheet of their own, which nobody has to draw
   while there is nothing on it to be seen. */
function bunches(pen, x, z, h, k, seed, over) {
  const r = dice(seed * 13 + 7);
  const near = pen.from(0, 0).on('ripe').of(KIND.autumn());
  const hex = ['#3a1c40', '#8f9a45', '#4a2038'][seed % 3];
  near.made('painted');
  for (let i = r.chance(0.5) ? 3 : 4; i > 0; i -= 1) {
    const [a, b, y] = [x + r.range(-0.42, 0.42) * k, z + r.range(-0.42, 0.42) * k, h - 0.05 - r.range(0, 0.06)];
    for (let n = 0; n < 9; n += 1) {
      const t = n * 2.4;
      const wide = 0.036 * (1 - n / 10);
      const at = [a + Math.cos(t) * wide, y - 0.02 - n * 0.019, b + Math.sin(t) * wide];
      near.tone(r.range(0.8, 1.25));
      if (over) near.ball(...at, 0.022, 0.024, 0.022, hex); else near.globe(...at, 0.024, 0.026, 0.024, hex, { sides: 4, rings: 2 });
    }
  }
}

/* Grapes over the path: posts, a frame, and the leaves on top of it. */
function pergola(pen, solids, views, yaw, x, z0, z1, w, roll) {
  const h = 2.15;
  const n = Math.max(2, Math.round((z1 - z0) / 2.2) + 1);
  for (let i = 0; i < n; i += 1) {
    const z = z0 + ((z1 - z0) * i) / (n - 1);
    for (const s of [-1, 1]) {
      pen.box(x + (s * w) / 2, 0, z, 0.1, h, 0.1, '#8b8f8c', 't');
      solids.post(...pen.world(x + (s * w) / 2, z), 0.09, h, 'pergola');
    }
  }
  views.box(...pen.world(x, (z0 + z1) / 2), w + 0.6, z1 - z0 + 0.7, yaw, h + 0.5, 'arbour').y0 = h - 0.1;
  const v = roll();
  const g = roll.pick(LEAF);
  if (pen.blocks.grove) {
    for (const s of [-1, 0, 1]) pen.box(x + (s * w) / 2, h, (z0 + z1) / 2, 0.05, 0.05, z1 - z0 + 0.5, '#8b8f8c', 'B');
    vines(pen, x - w / 2 - 0.25, z0 - 0.25, x + w / 2 + 0.25, z1 + 0.25, h + 0.04, Math.floor(v * 900));
    thrown(roll, (n + 1) * 2);
    return;
  }
  pen.of(KIND.leaf(v)).box(x, h, (z0 + z1) / 2, w + 0.5, 0.22, z1 - z0 + 0.5, g, 'B');
  for (let i = 0; i < n + 1; i += 1) {
    pen.tone(roll.range(0.9, 1.1)).ball(x + roll.range(-0.4, 0.4) * w, h + 0.16, z0 + ((z1 - z0) * (i + 0.2)) / (n + 0.4), 0.8, 0.3, 0.75, g, 0.25, i + v * 90);
  }
  pen.tone(1).of(1);
}

/* -------------------------------------------------------------------- */
/* A plot, with everything on it                                          */
/* -------------------------------------------------------------------- */

const POST = 2.4;

/* A light fence: posts and two rails. */
function threeSides(pen, solids, { w, d, shares, fenced }, wire) {
  const [hw, hd] = [w / 2, d / 2];
  for (const [side, x] of [['l', -hw], ['r', hw]]) { const from = shares === side ? hd - fenced : hd; if (from > -hd + 0.4) railFence(pen, solids, x, from, x, -hd, wire); }
  railFence(pen, solids, -hw, -hd, hw, -hd, wire);
}

export function railFence(pen, solids, xa, za, xb, zb, colour) {
  const l = Math.hypot(xb - xa, zb - za);
  if (l < 0.4) return;
  const n = Math.max(1, Math.round(l / POST));
  for (let i = 0; i <= n; i += 1) pen.box(xa + ((xb - xa) * i) / n, 0, za + ((zb - za) * i) / n, 0.1, 1.15, 0.1, colour, 't');
  pen.bar(xa, za, xb, zb, 0.42, 0.09, 0.05, colour);
  pen.bar(xa, za, xb, zb, 0.92, 0.09, 0.05, colour);
  solids.wall(...pen.world(xa, za), ...pen.world(xb, zb), 0.12, 1.15);
}

/* The fence on the street, which is the one people see. There are no two alike in
   Khoni, but they are of a few sorts: river stones with a cap of cement, white
   wrought iron on a low wall, concrete panels with moss on them, sheet metal,
   pickets, and a low wall with a plain railing. */
const FENCES = {
  picket: { h: 1.25, every: 2.2, post: [0.11, 1.33] },
  sheet: { h: 1.55, every: 2.2, post: [0.11, 1.63] },
  wall: { h: 1.25, every: 2.2, post: [0.3, 1.33, '#c9c2b2'], base: [0.5, 0.18, '#c9c2b2'] },
  iron: { h: 1.4, every: 2.6, post: [0.28, 1.52, '#e7dccb'], base: [0.42, 0.2, '#e7dccb'] },
  stone: { h: 1.02, every: 0, base: [0.95, 0.34] },
  panel: { h: 1.5, every: 2.4, post: [0.16, 1.62, '#c1bbae'] },
};
export function frontFence(pen, near, solids, xa, xb, z, style, colour) {
  const l = xb - xa;
  if (l < 0.3) return;
  const { h, every, post, base } = FENCES[style];
  const mid = (xa + xb) / 2;
  const both = (x, y, w, tall, off, hex) => { near.panel('f', 0, z * 2, x, y, w, tall, off, hex); near.panel('k', 0, -z * 2, -x, y, w, tall, off, hex); };
  const n = every && Math.max(1, Math.round(l / every));
  if (post) for (let i = 0; i <= n; i += 1) {
    pen.box(xa + (l * i) / n, 0, z, post[0], post[1], post[0], post[2] ?? colour);
    if (style === 'iron') pen.box(xa + (l * i) / n, post[1], z, 0.36, 0.06, 0.36, '#c9c2b2', '');
  }
  if (base) pen.box(mid, 0, z, l, base[0], base[1], base[2] ?? colour);
  if (style === 'stone') pen.box(mid, 0.95, z, l + 0.04, 0.07, 0.44, '#c9c2b2', '');
  else if (style === 'panel') {
    pen.box(mid, 0.04, z, l, h - 0.04, 0.07, colour);
    for (const y of [0.5, 0.98]) both(mid, y, l, 0.035, 0.037, '#8a8f92');
  } else if (style === 'sheet') {
    pen.box(mid, 0.12, z, l, h - 0.12, 0.05, colour);
    const m = Math.round(l / 0.5);
    near.tone(0.86);
    for (let i = 1; i < m; i += 1) near.panel('f', 0, z * 2, xa + (l * i) / m, 0.14, 0.07, h - 0.16, 0.035, colour);
    near.tone(1);
  } else {
    const foot = base?.[0] ?? 0;
    const thin = style === 'iron' ? 0.035 : 0.07;
    for (const y of [foot + (thin < 0.05 ? 0.07 : 0.12), h - 0.16]) pen.box(mid, y, z, l, thin, thin < 0.05 ? thin : 0.05, colour);
    const m = Math.round(l / { iron: 0.22, wall: 0.3, picket: 0.24 }[style]);
    const pw = { iron: 0.024, wall: 0.05, picket: 0.13 }[style];
    for (let i = 1; i < m; i += 1) both(xa + (l * i) / m, foot + 0.02, pw, h - foot, 0.03, colour);
    if (style === 'iron') for (let i = 0; i < n; i += 1) scroll(near, xa + (l * (i + 0.5)) / n, foot + (h - foot) * 0.5, z, 0.2, colour);
  }
  solids.wall(...pen.world(xa, z), ...pen.world(xb, z), 0.16, h);
}

/* A ring of iron with a smaller one on either side of it, to be seen from both. */
function scroll(near, x, y, z, r, hex) {
  for (const [dx, k] of [[0, 1], [-1.62, 0.6], [1.62, 0.6]]) for (let i = 0; i < 8; i += 1) {
    const at = (a, q) => [x + dx * r + Math.cos((a * Math.PI) / 4) * q * k, y + Math.sin((a * Math.PI) / 4) * q * k];
    const [a, b, c, d] = [at(i, r), at(i + 1, r), at(i + 1, r - 0.03 / k), at(i, r - 0.03 / k)];
    near.quad([...b, z + 0.034], [...a, z + 0.034], [...d, z + 0.034], [...c, z + 0.034], hex).quad([...a, z - 0.034], [...b, z - 0.034], [...c, z - 0.034], [...d, z - 0.034], hex);
  }
}

/* One leaf of a gate, from its post at `xa` to where it meets the other: sheet with a
   diamond on it; or bars to see through, over a foot of sheet, and rising to the middle. */
function leaf(pen, near, xa, xb, z, open, colour) {
  const [mid, w] = [(xa + xb) / 2, Math.abs(xb - xa)];
  if (!open) {
    pen.box(mid, 0.12, z, w, 1.6, 0.07, colour);
    for (const f of ['f', 'k']) pen.tone(1.25).panel(f, 0, f === 'f' ? z * 2 : -z * 2, f === 'f' ? mid : -mid, 0.62, 0.5, 0.5, 0.045, colour).tone(1);
    return;
  }
  const top = (x) => 1.5 + 0.34 * Math.sin((Math.abs(x - xa) / w) * (Math.PI / 2));
  for (const x of [xa, xb]) pen.box(x + Math.sign(mid - x) * 0.025, 0.1, z, 0.05, top(x) - 0.1, 0.05, colour);
  pen.box(mid, 0.14, z, w, 0.5, 0.03, colour).box(mid, 1.36, z, w, 0.04, 0.04, colour, '');
  for (let i = 0; i < 3; i += 1) {
    const [p, q] = [i, i + 1].map((k) => Math.min(xa, xb) + (w * k) / 3);
    for (const f of [1, -1]) { const face = [[p, top(p) - 0.05], [q, top(q) - 0.05], [q, top(q)], [p, top(p)]].map(([x, y]) => [x, y, z + f * 0.02]); if (f < 0) face.reverse(); pen.quad(...face, colour); }
  }
  const m = Math.round(w / 0.17);
  for (let i = 1; i < m; i += 1) { const x = xa + ((xb - xa) * i) / m; near.panel('f', 0, z * 2, x, 0.62, 0.026, top(x) - 0.64, 0.012, colour).panel('k', 0, -z * 2, -x, 0.62, 0.026, top(x) - 0.64, 0.012, colour); }
  scroll(near, mid, 1.0, z, 0.17, colour);
}

/* Along a street without a pavement there is an open gutter of concrete in the grass,
   with a slab across it before every gate. `gates` are { x, z, wide }. */
const GUTTER = 0.73; // from the edge of the road to the middle of it
export function gutters(blocks, streets, solids, gates) {
  const ditch = streets.edges.filter((e) => (e.cls === 'street' || e.cls === 'lane') && !e.pave && !e.beyond && !e.yard && e.id !== 'LP1-LP2');
  const at = (p, q, f) => ({ x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f, nx: p.nx + (q.nx - p.nx) * f, nz: p.nz + (q.nz - p.nz) * f });
  const off = (p, d) => [p.x + p.nx * d, p.z + p.nz * d];
  let metres = 0;
  blocks.snow = 0.7;
  for (const e of ditch) for (const side of [1, -1]) {
    const clear = (p) => {
      const [x, z] = off(p, side * (e.half + GUTTER));
      const o = streets.nearest(x, z, 9, (r) => r === e);
      return (!o || o.distance > o.edge.half + o.edge.pave + 0.5) && !solids.hit(x, z, 0.17);
    };
    const strip = (p, q, a, b, y, hex) => blocks.flat('ground', off(p, side * (e.half + a)), off(q, side * (e.half + a)), off(q, side * (e.half + b)), off(p, side * (e.half + b)), y, hex);
    for (let i = 0; i < e.samples.length - 1; i += 1) {
      const [p, q] = [e.samples[i], e.samples[i + 1]];
      const cuts = [0, 0.25, 0.5, 0.75, 1].map((f) => at(p, q, f));
      const free = cuts.map(clear);
      for (let a = 0; a < 4; a += 1) {
        let b = a;
        while (b < 4 && free[b] && free[b + 1]) b += 1;
        if (b === a) continue;
        strip(cuts[a], cuts[b], GUTTER - 0.17, GUTTER + 0.17, 0.052, '#b7b0a2');
        strip(cuts[a], cuts[b], GUTTER - 0.1, GUTTER + 0.1, 0.06, '#5b5950');
        metres += Math.hypot(cuts[b].x - cuts[a].x, cuts[b].z - cuts[a].z);
        a = b;
      }
    }
  }
  let slabs = 0;
  for (const g of gates) {
    const n = streets.nearest(g.x, g.z, 7);
    if (!n || !ditch.includes(n.edge)) continue;
    const l = Math.hypot(g.x - n.x, g.z - n.z) || 1;
    const [ox, oz] = [(g.x - n.x) / l, (g.z - n.z) / l];
    const d = n.edge.half + GUTTER;
    blocks.at(n.x + ox * d, n.z + oz * d, Math.atan2(ox, oz)).on('solid').box(0, 0, 0, g.wide, 0.075, 0.56, '#c1bbae');
    slabs += 1;
  }
  return { metres: Math.round(metres), slabs };
}

export function buildPlot(blocks, solids, views, plot) {
  const { w, d } = plot;
  const roll = dice(plot.id * 7 + 11);
  const pen = blocks.at(plot.x, plot.z, plot.yaw).on('solid');
  const near = blocks.at(plot.x, plot.z, plot.yaw).on('near');
  const hw = w / 2;
  const hd = d / 2;

  /* The ground of the yard, a little different from the verge outside it. */
  blocks.snow = 0.85;
  const c = [pen.world(-hw, -hd), pen.world(hw, -hd), pen.world(hw, hd), pen.world(-hw, hd)];
  const turf = roll.pick(YARD);
  blocks.flat('ground', ...c, 0.012, turf);
  blocks.frayed('ground', c, 0.012, turf, 0.35);

  /* The house. As wide as the plot can carry with a way round it, its front
     back from the street by a yard's depth. */
  const kind = plot.as?.kind ?? roll.pick(d < 13 || w < 10.7 ? ['cottage'] : d < 14.5 || w < 11.8 ? ['oda', 'cottage', 'cottage', 'twoStorey'] : ['brick', 'oda', 'brick', 'twoStorey', 'brick', 'brick', 'cottage']);
  const hwid = Math.min(w - 3.4, roll.range(...{ oda: [7.2, 9.4], twoStorey: [7.4, 9.6], cottage: [6.2, 7.6], brick: [8.4, 10.4] }[kind]));
  const hdep = Math.min(d - 6.4, roll.range(...{ oda: [6.2, 7.2], twoStorey: [6.2, 7.4], cottage: [5.4, 6.4], brick: [7.8, 8.8] }[kind]));
  const stairs = { oda: 1.8, twoStorey: 2.7, cottage: 0.3, brick: 0.3 }[kind];
  const front = hd - Math.min(Math.max(stairs + 1.6, d * 0.3), d - hdep - 1.2);
  const hz = front - hdep / 2;
  const hx = roll.range(-1, 1) * (hw - hwid / 2 - 1.3) * (plot.as ? 0.4 : 1); // in a bend, two gardens come together at the back
  const house = pen.from(hx, hz).tone(roll.range(0.95, 1.05));
  const nearHouse = near.from(hx, hz);
  const built = { oda, twoStorey, cottage, brick }[kind](house, nearHouse, solids, roll, { w: hwid, d: hdep, ...plot.as?.look });
  solids.box(...house.world(0, 0), hwid, hdep, plot.yaw, built.top, 'house');
  views.box(...house.world(0, 0), hwid + 1, hdep + 0.9, plot.yaw, built.top, 'house').y0 = built.built.eaves - 0.1;
  const doorX = hx + built.sx;
  if (blocks.grained) fitOut(house, nearHouse, plot.id * 131 + 17, built.built);
  if (built.out > 0.4) solids.box(...house.world(built.sx, hdep / 2 + built.out / 2), kind === 'oda' ? 1.5 : 1.1, built.out, plot.yaw, 1, 'stair');
  // Its rail, which goes on up.
  if (built.out > 0.4) views.box(...house.world(built.sx, hdep / 2 + built.out / 2), kind === 'oda' ? 1.5 : 1.1, built.out, plot.yaw, Math.max(1.9, (built.built.floor ?? 1) + 0.95), 'stair').y0 = 0.8;

  /* The gate, in line with the stair where it can be, and the path to it. */
  const GATE_W = 1.5;
  const gx = Math.max(-hw + 1.6, Math.min(hw - 1.6, doorX));
  const footZ = hz + hdep / 2 + built.out;
  blocks.snow = 0.6;
  const path = [[gx - 0.55, hd + VERGE - 0.45], [gx + 0.55, hd + VERGE - 0.45], [doorX + 0.55, footZ], [doorX - 0.55, footZ]].map(([a, b]) => pen.world(a, b));
  blocks.flat('ground', ...path, 0.024, '#c9bfa8');
  blocks.frayed('ground', path, 0.024, '#c9bfa8', 0.18);
  const colour = roll.pick(GATE);
  const style = plot.as?.fence ?? roll.pick(['stone', 'iron', 'sheet', 'picket', 'stone', 'wall', 'panel', 'iron']);
  const fence = { picket: ['#f2ede0', '#b98f63', '#9cb8a6', '#a8764c'], stone: STONE, panel: ['#b7b0a2', '#b9b3a6'], iron: ['#f2ede0', '#f2ede0', '#c0c4c4'] }[style];
  const pale = style === 'iron' ? fence[0] : colour;
  const rail = fence ? roll.pick(fence) : roll.pick([colour, colour]);
  const through = style !== 'sheet' && style !== 'picket' && roll.chance(0.7); // a gate of bars
  /* A second gate, for a car, shut: two painted leaves with a diamond each. */
  const carGate = plot.cls !== 'lane' && w > 12.5 && (plot.as || roll.chance(0.6)) ? (gx > 0 ? -hw + 1.9 : hw - 1.9) : null;
  const runs = [[-hw, gx - GATE_W / 2], [gx + GATE_W / 2, hw]];
  for (const [a, b] of runs) {
    if (carGate !== null && carGate > a && carGate < b) {
      frontFence(pen, near, solids, a, carGate - 1.45, hd, style, rail);
      frontFence(pen, near, solids, carGate + 1.45, b, hd, style, rail);
      for (const s of [-1, 1]) {
        leaf(pen, near, carGate + s * 1.4, carGate + s * 0.02, hd, through, pale);
        pen.box(carGate + s * 1.5, 0, hd, 0.22, 1.95, 0.22, '#c9c2b2');
      }
      solids.wall(...pen.world(carGate - 1.5, hd), ...pen.world(carGate + 1.5, hd), 0.2, 1.7, 'gates');
      // On Gegia Street it is tarred as far as that.
      if (plot.as) blocks.flat('ground', ...[[-1.35, 0.1], [1.35, 0.1], [1.7, VERGE + 0.25], [-1.7, VERGE + 0.25]].map(([u, v]) => pen.world(carGate + u, hd + v)), 0.045, '#6f6e6b');
    } else frontFence(pen, near, solids, a, b, hd, style, rail);
  }
  for (const s of [-1, 1]) {
    pen.box(gx + s * (GATE_W / 2 + 0.05), 0, hd, 0.2, 1.75, 0.2, style === 'picket' || style === 'sheet' ? rail : '#c9c2b2');
    solids.post(...pen.world(gx + s * (GATE_W / 2 + 0.05), hd), 0.14, 1.75);
  }
  // Its one leaf, standing open into the yard.
  if (through) { const turned = [pen, near].map((p) => p.from(gx - GATE_W / 2 + 0.06, hd, Math.PI / 2)); leaf(...turned, 0.05, 1.35, 0, true, pale); }
  else pen.box(gx - GATE_W / 2 + 0.06, 0.1, hd - 0.72, 0.06, 1.35, 1.3, colour);

  /* The gas, which came to these towns after the streets did, and so runs along
     the front of them in a yellow pipe at the height of a fence, and steps up
     over every gate. */
  if (plot.cls !== 'main' && plot.cls !== 'highway') {
    const PIPE = '#d8b548';
    const [low, high] = [1.72, 2.5];
    const z = hd + 0.14;
    const hops = [[gx - 0.95, gx + 0.95]];
    if (carGate !== null) hops.push([carGate - 1.75, carGate + 1.75]);
    hops.sort((a, b) => a[0] - b[0]);
    let from = -hw;
    if (blocks.grained) gasPipe(pen, -hw, hw, z, low, high, hops, plot.shares !== 'l', plot.shares !== 'r', PIPE);
    else for (const [a, b] of hops) {
      pen.bar(from, z, a, z, low, 0.07, 0.07, PIPE);
      pen.bar(a, z, b, z, high, 0.07, 0.07, PIPE);
      for (const x of [a, b]) pen.box(x, 0, z, 0.07, high + 0.07, 0.07, PIPE, 't');
      from = b;
    }
    if (!blocks.grained) pen.bar(from, z, hw, z, low, 0.07, 0.07, PIPE);
    if (!blocks.grained && plot.shares !== 'l') pen.box(-hw, 0, z, 0.07, low + 0.07, 0.07, PIPE);
    if (!blocks.grained && plot.shares !== 'r') pen.box(hw, 0, z, 0.07, low + 0.07, 0.07, PIPE);
  }

  /* The other three sides. A side shared with the last house built already
     has its fence. */
  const wire = roll.pick(['#a99c84', '#8e8d86', '#b7a27c']);
  threeSides(pen, solids, plot, wire);

  /* What there is room for, from the front to the back. Each thing is given a
     spot, and stands there if nothing else does. */
  const used = [[hx - hwid / 2 - 0.4, hz - hdep / 2 - 0.4, hx + hwid / 2 + 0.4, footZ + 0.2], [gx - 1.2, footZ - 0.5, gx + 1.2, hd]];
  const free = (x, z, r) => Math.abs(x) + r < hw - 0.2 && Math.abs(z) + r < hd - 0.2
    && !used.some(([x0, z0, x1, z1]) => x + r > x0 && x - r < x1 && z + r > z0 && z - r < z1);
  const claim = (x, z, r) => { used.push([x - r, z - r, x + r, z + r]); };
  const spot = (r, back = false) => {
    for (let k = 0; k < 14; k += 1) {
      const x = roll.range(-hw + r + 0.3, hw - r - 0.3);
      const z = back ? roll.range(-hd + r + 0.3, hz - hdep / 2 - r) : roll.range(-hd + r + 0.3, hd - r - 0.3);
      if (free(x, z, r)) { claim(x, z, r); return [x, z]; }
    }
    return null;
  };

  const run = hd - 0.7 - footZ;
  if (run > 1.6 && Math.abs(gx - doorX) < 1.2 && roll.chance(0.55)) pergola(pen, solids, views, plot.yaw, gx, footZ + 0.35, hd - 0.7, 1.9, roll);

  // The kitchen garden: rows, in the biggest square of ground left at the back.
  for (let k = w * d > 330 ? 2 : 1; k > 0; k -= 1) if (roll.chance(0.75)) {
    const at = spot(1.6, true);
    if (at) {
      const maize = roll.chance(0.4);
      blocks.snow = 0.8;
      for (let i = 0; i < 4; i += 1) {
        const z = at[1] - 1.2 + i * 0.8;
        blocks.flat('ground', ...[[at[0] - 1.5, z - 0.24], [at[0] + 1.5, z - 0.24], [at[0] + 1.5, z + 0.24], [at[0] - 1.5, z + 0.24]].map(([a, b]) => pen.world(a, b)), 0.022, '#8c6a48');
        const g = roll.pick(LEAF);
        if (blocks.grove) {
          blocks.grove.plant(maize ? 'maize' : 'greens', pen.world(at[0], z), { h: maize ? roll.range(1.2, 1.65) : roll.range(0.3, 0.44), yaw: pen.yaw, seed: Math.floor(roll() * 1e4) });
          thrown(roll, 6);
          continue;
        }
        near.of(KIND.leaf(roll()));
        for (let k = 0; k < 7; k += 1) {
          const x = at[0] - 1.3 + k * 0.43;
          if (maize) near.drum(x, 0, z, 0.14, 0, roll.range(1.1, 1.6), g, 3);
          else near.drum(x, 0, z, 0.17, 0, roll.range(0.22, 0.42), g, 4);
        }
        near.of(1);
      }
    }
  }
  if (roll.chance(0.4)) {
    const at = spot(0.8);
    if (at) {
      // A well, with a lid and a little roof.
      pen.drum(at[0], 0, at[1], 0.52, 0.52, 0.75, '#b5aea0', 8);
      for (const s of [-1, 1]) pen.box(at[0] + s * 0.48, 0, at[1], 0.09, 1.75, 0.09, '#8a6b4a', 't');
      pen.roof(at[0], 1.7, at[1], 1.4, 1.1, 0.5, 1.4, roll.pick(ROOF), '#8a6b4a', 0.06);
      solids.post(...pen.world(...at), 0.56, 1, 'well');
      views.post(...pen.world(...at), 0.8, 2.2, 'well').y0 = 1.65;
    }
  }
  if (roll.chance(0.4)) {
    const at = spot(1.0, true);
    if (at) {
      // Firewood, stacked under a sheet of tin.
      pen.box(at[0], 0, at[1], 1.7, 0.95, 0.7, '#a1794f');
      for (let i = 0; i < 6; i += 1) near.tone(i % 2 ? 0.8 : 1.12).panel('f', 0, (at[1] + 0.35) * 2, at[0] - 0.7 + i * 0.28, 0.1 + (i % 3) * 0.26, 0.2, 0.2, 0.02, '#c49a68').tone(1);
      pen.box(at[0], 0.95, at[1], 1.9, 0.05, 0.9, '#a3a9ae', 'B');
      solids.box(...pen.world(...at), 1.7, 0.7, plot.yaw, 1, 'woodpile');
    }
  }
  if (roll.chance(0.35)) {
    const at = spot(1.5, true);
    if (at) {
      // Washing on a line.
      for (const s of [-1, 1]) pen.box(at[0] + s * 1.4, 0, at[1], 0.07, 1.7, 0.07, '#8b8f8c');
      near.box(at[0], 1.62, at[1], 2.8, 0.02, 0.02, '#dddddd', 'B');
      for (let i = 0; i < 4; i += 1) {
        const x = at[0] - 1.0 + i * 0.66;
        const hang = roll.range(0.5, 0.85);
        const cloth = roll.pick(['#f4f4f0', '#c9574b', '#5b84b1', '#e6c65a', '#8fb89a', '#e8e3da']);
        if (blocks.grained) { if (!i) washing(near, at[0] - 1.35, at[0] + 1.35, 1.63, at[1], plot.id * 7 + 5); continue; }
        near.panel('f', 0, at[1] * 2, x, 1.62 - hang, 0.5, hang, 0.01, cloth);
        near.panel('k', 0, -at[1] * 2, -x, 1.62 - hang, 0.5, hang, 0.01, cloth);
      }
    }
  }
  // Roses by the door, a bush on either side of it or on one.
  const roses = roll.pick(['rosered', 'rosepink', 'rosewhite', 'rosered']);
  for (const s of [-1, 1]) {
    const [x, z, seed] = [doorX + s * 1.2, footZ + 0.5, plot.id * 3 + s];
    if (!roll.chance(0.6) || Math.abs(x) > hw - 0.7 || z > hd - 0.8) continue;
    if (blocks.grove) blocks.grove.plant('rose', pen.world(x, z), { h: roll.range(0.95, 1.3), yaw: seed, seed, sprig: roses });
    else thrown(roll, 1);
    solids.post(...pen.world(x, z), 0.24, 1, 'bush');
    used.push([x - 0.5, z - 0.5, x + 0.5, z + 0.5]);
  }
  const limed = roll.chance(0.7);
  const trees = plot.as?.trees.length ?? Math.round(roll.range(0.6, 1) * Math.sqrt(w * d) * 0.46);
  for (let i = 0; i < trees; i += 1) {
    const [type, low, high, room, own] = YARD_TREES[plot.as?.trees[i] ?? roll.pick(['walnut', 'persimmon', 'plum', 'apple', 'persimmon', 'fig', 'hazel', 'magnolia', 'cypress', 'palm', 'walnut', 'apple'])];
    const h = roll.range(low, high);
    const at = spot(room);
    if (!at) continue;
    const r = tree(pen.from(...at, roll() * 6), type, h, plot.id * 13 + i, { ...own, lime: limed && (type === 'round' || type === 'fruit') });
    standing(solids, views, ...pen.world(...at), r, type, h);
  }

  /* The bench on the street, by the gate, where half of a town's news is
     exchanged. Where the pavement or the verge is wide enough to pass it. */
  let bench = null;
  if (roll.chance(0.5)) {
    const bx = gx + (gx > 0 ? -1 : 1) * 2.0;
    if (Math.abs(bx) < hw - 0.9 && (carGate === null || Math.abs(bx - carGate) > 2.4)) {
      pen.box(bx, 0.36, hd + 0.36, 1.5, 0.07, 0.36, '#a07448', 'B');
      for (const s of [-1, 1]) pen.box(bx + s * 0.6, 0, hd + 0.36, 0.1, 0.36, 0.3, '#8a8f92', 't');
      solids.box(...pen.world(bx, hd + 0.36), 1.5, 0.36, plot.yaw, 0.45, 'bench');
      const [x, z] = pen.world(bx, hd + 0.36);
      bench = { x, z, yaw: plot.yaw, seats: 2 };
    }
  }

  const [outX, outZ] = pen.world(gx, hd + 0.7);
  const [inX, inZ] = pen.world(doorX, footZ + 0.35);
  return {
    id: plot.id, kind, x: plot.x, z: plot.z, yaw: plot.yaw, w, d, street: plot.street,
    house: { x: house.x, z: house.z, w: hwid, d: hdep, yaw: plot.yaw, h: built.top },
    gate: { x: outX, z: outZ }, door: { x: inX, z: inZ }, bench, fence: style,
    // For whoever knocks (everybody.js): the house alone, how far in it goes, its own front door, and where one stands.
    room: { kind: kind === 'brick' ? 'twoStorey' : kind, x: house.x, z: house.z, yaw: plot.yaw, w: hwid, d: hdep, face: built.built.wallFront, deep: built.built.wallFront - built.built.wallBack, door: (([x, z]) => ({ x, z }))(house.world(built.door ?? built.sx, built.built.wallFront + 0.5)), knock: { x: inX, z: inZ } },
    ...(blocks.grained && { drop: (() => { const [x, y, z] = dropAt(built.built, gx > hx ? 1 : -1); const [a, b] = house.world(x, z); return [a, y, b]; })() }),
  };
}

/* -------------------------------------------------------------------- */
/* The ground nobody lives on                                            */
/* -------------------------------------------------------------------- */

/** A garden with nobody living in it: a fence, and in rows behind that whatever
    `plot.grows`. Along the street it has a hedge or a wire fence; `plot.open` has
    none at all, being the far end of somebody's own. */
export function buildGarden(blocks, solids, views, plot) {
  const { w, d, grows } = plot;
  const roll = dice(plot.id * 7 + 13);
  const pen = blocks.at(plot.x, plot.z, plot.yaw).on('solid');
  const [hw, hd] = [w / 2, d / 2];
  const wire = roll.pick(['#a99c84', '#8e8d86', '#b7a27c']);
  if (!plot.open) { railFence(pen, solids, -hw, hd, hw, hd, wire); threeSides(pen, solids, plot, wire); }
  blocks.snow = 0.85;
  const patch = (x0, z0, x1, z1, hex, fray) => {
    const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([a, b]) => pen.world(a, b));
    blocks.flat('ground', ...c, 0.013, hex); blocks.frayed('ground', c, 0.013, hex, fray);
  };
  const grow = (kind, x, z, h, seed, yaw = roll() * 6) => {
    if (blocks.grove) { blocks.grove.plant(kind, pen.world(x, z), { h, yaw, seed }); return; }
    const own = dice(seed + 3); // what else stands in there does not depend on how it is drawn
    if (kind === 'maize') pen.of(KIND.leaf(own())).box(x, 0, z, 2.4, h * 0.8, 0.3, LEAF[2], 'B').of(1);
    else pen.of(KIND.leaf(own())).ball(x, h * 0.55, z, h * 0.42, h * 0.45, h * 0.42, own.pick(LEAF), 0.2, seed).of(1);
  };
  const m = d < 5 ? 0.55 : d < 10 ? 0.8 : 1.4;
  const [x0, x1, z0, z1] = [-hw + m, hw - m, -hd + m, hd - m];
  const each = (dx, dz, f) => {
    const [nx, nz] = [Math.max(1, Math.floor((x1 - x0) / dx)), Math.max(1, Math.floor((z1 - z0) / dz))];
    for (let i = 0; i < nx; i += 1) for (let j = 0; j < nz; j += 1) f(x0 + ((x1 - x0) * (i + 0.5)) / nx, z0 + ((z1 - z0) * (j + 0.5)) / nz, plot.id * 31 + i * 17 + j);
  };
  patch(-hw + 0.2, -hd + 0.2, hw - 0.2, hd - 0.2, roll.pick(YARD), 0.3);
  if (grows === 'hazel') each(3.9, 4.3, (x, z, n) => { if (roll.chance(0.94)) { const at = [x + roll.range(-0.3, 0.3), z + roll.range(-0.3, 0.3)]; grow('hazel', ...at, roll.range(2.7, 3.7), n); if (plot.open) solids.post(...pen.world(...at), 0.4, 2, 'hazel'); } });
  else if (grows === 'orchard') each(5.4, 5.6, (x, z, n) => { if (!roll.chance(0.9)) return; const h = roll.range(2.9, 4); const at = pen.world(x + roll.range(-0.6, 0.6), z + roll.range(-0.6, 0.6)); standing(solids, views, ...at, tree(blocks.at(...at, roll() * 6).on('solid'), 'fruit', h, n), 'fruit', h); });
  else if (grows === 'maize') {
    // Not all the way: the rest of it is stubble, and what is in between.
    const back = Math.max(z0, z1 - roll.range(10, 16));
    patch(x0, back, x1, z1, '#8c6a48', 0.25);
    for (let z = back + 0.6; z < z1 - 0.3; z += 1.15) for (let x = x0 + 1.3, n = 0; x < x1 - 0.6; x += 2.55, n += 1) grow('maize', x, z, roll.range(1.35, 1.75), Math.floor(roll() * 1e4), pen.yaw);
    if (back - z0 > 6) for (let i = 0; i < 2; i += 1) { const [x, z] = [roll.range(x0 + 1, x1 - 1), roll.range(z0 + 1, back - 3)]; const at = pen.world(x, z); const h = roll.range(5, 7.4); standing(solids, views, ...at, tree(blocks.at(...at, roll() * 6).on('solid'), 'round', h, plot.id * 5 + i), 'round', h); }
  } else if (grows === 'beds') {
    // Beans, cabbages, onions: dug in rows, and a young tree at the end of them.
    for (let z = z0 + 0.4; z < z1; z += 0.95) {
      patch(x0, z - 0.28, x1, z + 0.28, '#8c6a48', 0.12);
      const [h, seed] = [roll.range(0.3, 0.5), Math.floor(roll() * 1e4)];
      for (let x = x0 + 1.4, n = 0; x < x1 - 0.8; x += 2.8, n += 1) grow('greens', x, z, h, seed + n, pen.yaw);
    }
  } else if (grows === 'vines') {
    // Over frames, as grapes are grown here.
    const [deep, h] = [Math.min(z1 - z0, 11), 1.95];
    for (let x = x0 + 0.4; x + 3.6 < x1; x += 5) {
      for (const [u, v] of [[0, 0], [3.4, 0], [0, 0.5], [3.4, 0.5], [0, 1], [3.4, 1]]) { pen.box(x + u, 0, z1 - deep * v, 0.09, h, 0.09, '#8a7356', 't'); solids.post(...pen.world(x + u, z1 - deep * v), 0.08, h, 'pergola'); }
      for (const v of [0, 0.5, 1]) pen.box(x + 1.7, h, z1 - deep * v, 3.6, 0.06, 0.06, '#8a7356', 'B');
      if (blocks.grove) vines(pen, x - 0.1, z1 - deep, x + 3.5, z1, h + 0.05, plot.id * 3 + Math.round(x));
      else pen.of(KIND.leaf(0.4)).box(x + 1.7, h + 0.05, z1 - deep / 2, 3.6, 0.2, deep, LEAF[3], 'B').of(1);
    }
  } else {
    // Hay, round a pole, and a walnut or two to sit under.
    const sheaf = (x, z, r, h) => { pen.made('straw').drum(x, 0, z, r, r * 1.05, h * 0.42, '#c2a95c', 10, false).drum(x, h * 0.42, z, r * 1.05, 0.12, h * 0.58, '#cbb36a', 10).made(null).box(x, h - 0.1, z, 0.07, 0.6, 0.07, '#8a6b4a', 't'); solids.post(...pen.world(x, z), r, h, 'hay'); views.post(...pen.world(x, z), r, h, 'hay'); };
    for (let i = 0; i < (w > 15 ? 2 : 1); i += 1) sheaf(roll.range(x0 + 1.5, x1 - 1.5) * 0.5 + (i ? hw : -hw) * 0.45, roll.range(z0 + 2, z1 - 3), roll.range(1.05, 1.35), roll.range(2.7, 3.4));
    for (let i = 0; i < 2; i += 1) { const at = pen.world((i ? 1 : -1) * roll.range(0.1, 0.8) * (hw - 2), (i ? z0 : z1) * roll.range(0.75, 0.95)); const h = roll.range(5.5, 8); standing(solids, views, ...at, tree(blocks.at(...at, roll() * 6).on('solid'), 'round', h, plot.id * 5 + i), 'round', h); }
  }
}

/* Rows of tea, and a tree by itself. */
function tea(blocks, solids, views, { id, x, z, yaw }) {
  const roll = dice(id * 7 + 5);
  const pen = blocks.at(x, z, yaw).on('solid');
  const g = roll.pick(['#5f9147', '#6b9c4c', '#578843']);
  for (let i = -2; i <= 2; i += 1) {
    const tone = roll.range(0.93, 1.07);
    if (blocks.grove) {
      pen.tone(tone * 0.55).box(0, 0, i * 1.45, 7, 0.5, 0.58, g);
      for (let k = 0; k < 4; k += 1) blocks.grove.plant('tea', pen.world(k * 1.8 - 2.7, i * 1.45), { h: 1.84, yaw: pen.yaw + (k % 2) * Math.PI, seed: id * 20 + i * 4 + k + 9 });
    } else pen.tone(tone).box(0, 0, i * 1.45, 7.2, 0.62, 0.8, g);
    solids.box(...pen.world(0, i * 1.45), 7.2, 0.8, yaw, 0.62, 'tea');
  }
}
const lone = (blocks, solids, views, { id, x, z, yaw, type, h }) => standing(solids, views, x, z, tree(blocks.at(x, z, yaw).on('solid'), type, h, id), type, h);

/** What there is behind all of the gardens, in the middles of the blocks: trees, a
    patch of maize or of hazels now and then, and rows of tea, which is what this
    country was planted with. */
export function plantGaps(put, streets, plots, signs = [], shops = []) {
  const kept = [...Object.values(streets.greens), BAZAAR, ...atStation().filter((s) => s.poly).map((s) => s.poly)];
  const boxes = filed();
  const round = (list, pad, more) => { for (const s of list) boxes.put({ c: corners(s, pad), x: s.x, z: s.z, r: Math.hypot(s.w, s.d) / 2 + more }); };
  round(plots, 0, 0); round([CORNER, ...KEPT], 1.5, 2); round(shops, 0.8, 1.2);
  for (const s of [...signs.map(inView), ...atStation().filter((k) => k.c)]) boxes.put(s);
  const square = (x, z, r) => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];
  const open = (x, z, r) => streets.gap(x, z) > Math.min(4.9, r + 0.4) && streets.past(x, z) < 26
    && !boxes.find(x, z, r * 1.5, (b) => Math.hypot(b.x - x, b.z - z) < b.r + r * 1.42 && overlap(b.c, square(x, z, r))) && !kept.some((poly) => inside(poly, x, z));
  const { bounds: area } = streets;
  const roll = dice(4242);
  const planted = { tea: 0, trees: 0, patches: 0 };
  const EACH = 13;
  for (let x = area.minX - 12; x < area.maxX + 12; x += EACH) {
    for (let z = area.minZ - 12; z < area.maxZ + 12; z += EACH) {
      const [cx, cz] = [x + roll.range(-2, 2), z + roll.range(-2, 2)];
      const [what, yaw] = [roll(), roll.pick([0, 0.3, -0.25, 1.4])];
      if (what > 0.52 || !open(cx, cz, 5.6) || streets.nearest(cx, cz, 34)?.edge.pave) continue; // nor in the middle of town
      if (what < 0.14) { planted.tea += 1; put({ id: planted.tea, x: cx, z: cz, w: 7.6, d: 7.2, yaw }, tea); }
      else { planted.patches += 1; put({ id: 9000 + planted.patches, x: cx, z: cz, w: 10.5, d: 10.5, yaw, open: true, grows: what < 0.27 ? 'maize' : what < 0.42 ? 'hazel' : 'hay' }, buildGarden); }
      boxes.put({ c: corners({ x: cx, z: cz, w: 10.6, d: 10.6, yaw }), x: cx, z: cz, r: 7.5 });
    }
  }
  for (let i = 0; i < 7000 && planted.trees < 1250; i += 1) {
    const x = roll.range(area.minX - 24, area.maxX + 24);
    const z = roll.range(area.minZ - 24, area.maxZ + 24);
    if (!open(x, z, 1.1)) continue;
    const type = roll.pick(['round', 'round', 'round', 'fruit', 'poplar', 'pine', 'magnolia']);
    const h = roll.range(...{ round: [4.8, 7.4], fruit: [3, 4.2], poplar: [7, 10], pine: [5, 8], magnolia: [4, 5.5] }[type]);
    boxes.put({ c: square(x, z, 1), x, z, r: 1.4 });
    put({ id: 12000 + i, x, z, w: 2, d: 2, yaw: roll() * 6, type, h }, lone);
    planted.trees += 1;
  }
  return planted;
}
