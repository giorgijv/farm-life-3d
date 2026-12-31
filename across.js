/* across.js — the two houses across from number 7, as they are there: the soldier's,
 * orange brick over white stone with a white stair down its side; and beside it
 * Zurab's, red brick over render, with its door at the top of an iron one and a
 * garage underneath.
 *
 * In both one lives upstairs. So what is in here is a house, the stair up to it, and
 * where on that somebody is who goes up it (`climb`). What is round them in the yard
 * is nextdoor.js's.
 *
 * They were built after two photographs taken from the street. The photographs are
 * not in here, nor is anything that would say whose houses those are.
 */
import { GROUND, flight } from './legs.js';
import { doorway, glazing } from './khonihomes.js';
import { ridged, tube } from './fittings.js';
import { madeOf } from './surfaces.js';

const WHITE = '#f3f1ea';
const STONEWORK = '#e9e7df';
const APRICOT = '#e6b58c';
const APRICOT_DEEP = '#d79a6b';
const RED_BRICK = '#bd8c72';
const RED_DEEP = '#a8634b';
const RENDER = '#dedbd0';
const TREAD = '#b48a62';
const STEEL = '#8596a3';
const SHEETS = '#9b9c97';
const RIDGE = '#a34a3b';
export const IRONWORK = '#6f757a';
const LEMON = '#ecdb9a';
madeOf('ashlar', STONEWORK);
madeOf('brick', APRICOT, APRICOT_DEEP, RED_BRICK, RED_DEEP);
madeOf('plaster', RENDER, LEMON);
madeOf('painted', WHITE);
madeOf('sheet', SHEETS);
madeOf('iron', STEEL, RIDGE, IRONWORK);
madeOf('concrete', TREAD);

/** Up a stair and on to what it goes to, for whoever can climb: `pen` stands at the upper edge
    of it and looks down it. `floors` are what is level with that, on the same pen, as [x0, x1, z0, z1]. */
function climb(pen, { w, n, run, high, floors }) {
  const f = flight(high - GROUND, n, run); const [ox, oz] = pen.world(0, 0); const { c, s } = pen;
  const at = (x, z) => { const [dx, dz] = [x - ox, z - oz]; return [dx * c - dz * s, dx * s + dz * c]; };
  const on = (x, z) => { const [a, b] = at(x, z); return Math.abs(a) < w / 2 && b > -0.9 && b < f.end + 0.9 ? b : null; };
  return {
    x: ox, z: oz, r: 7.5, high: high - GROUND,
    stair: (x, z) => { const b = on(x, z); return b === null ? null : { s: b, x: s, z: c, f }; },
    rise(x, z) { const b = on(x, z); if (b !== null) return f.up(b); const [p, q] = at(x, z); return floors.some(([x0, x1, z0, z1]) => p >= x0 && p <= x1 && q >= z0 && q <= z1) ? high - GROUND : 0; },
  };
}
/** How high each tread of it is, the one below the landing first. */
const treads = (n, high) => Array.from({ length: n - 1 }, (_, i) => GROUND + (high - GROUND) * (1 - (i + 1) / n));

/** A turned baluster. */
const turned = (pen, x, y, z, h) => { pen.drum(x, y, z, 0.035, 0.058, h * 0.34, WHITE, 6, false).drum(x, y + h * 0.34, z, 0.058, 0.024, h * 0.3, WHITE, 6, false).drum(x, y + h * 0.64, z, 0.024, 0.04, h * 0.36, WHITE, 6, false); };
/** And a square post with a ball on it. */
const newel = (pen, x, y, z, h) => { pen.box(x, y, z, 0.17, h, 0.17, WHITE).box(x, y + h, z, 0.23, 0.05, 0.23, WHITE, 'B').ball(x, y + h + 0.13, z, 0.085, 0.1, 0.085, WHITE); };
/** A bar as thick as `t` that is not level: from [z, y] to [z, y], at `x`. */
function sloping(pen, x, [z0, y0], [z1, y1], t, deep, hex) {
  const [a, b] = [x - t / 2, x + t / 2];
  pen.quad([a, y0, z0], [a, y1, z1], [b, y1, z1], [b, y0, z0], hex).quad([b, y0 - deep, z0], [b, y1 - deep, z1], [a, y1 - deep, z1], [a, y0 - deep, z0], hex);
  pen.quad([b, y0, z0], [b, y1, z1], [b, y1 - deep, z1], [b, y0 - deep, z0], hex).quad([a, y1, z1], [a, y0, z0], [a, y0 - deep, z0], [a, y1 - deep, z1], hex);
}

/** White stones up the corners of a wall, one long, one short. */
function quoins(near, side, w, d, u, y, rows, way) {
  for (let k = 0; k < rows; k += 1) { const wide = k % 2 ? 0.26 : 0.46; near.panel(side, w, d, u - (way * wide) / 2, y + k * 0.42, wide, 0.37, 0.028, WHITE); }
}
/** A band of brick that comes out of the wall in teeth. */
function corbels(pen, near, side, body, from, to, y, hex) {
  const p = (body.x || body.z ? near.from(body.x, body.z) : near); const q = (body.x || body.z ? pen.from(body.x, body.z) : pen);
  const turn = { f: 0, r: Math.PI / 2, k: Math.PI, l: -Math.PI / 2 }[side]; const out = (side === 'f' || side === 'k' ? body.d : body.w) / 2;
  q.from(0, 0, turn).box((from + to) / 2, y, out + 0.05, to - from, 0.085, 0.1, hex, 'kB');
  const m = p.from(0, 0, turn); const n = Math.max(2, Math.round((to - from) / 0.2));
  for (let i = 0; i < n; i += 1) m.box(from + ((to - from) * (i + 0.5)) / n, y - 0.11, out + 0.035, 0.095, 0.11, 0.07, hex, 'ktB');
}

/* -------------------------------------------------------------------- */
/* The soldier's                                                         */
/* -------------------------------------------------------------------- */

/* On its plot: the wall towards the street, the sides of the brick, and how far to
   the right the roof goes on, over the way along to the door. */
const S = { x0: -6.3, x1: 0.3, x2: 1.9, z0: -4.2, z1: 1.6, floor: 1.7, high: 2.75, n: 9, run: 0.27, door: -1.0 };

export function soldiers(pen, near, solids, views, roll) {
  const { x0, x1, x2, z0, z1, floor, high, n, run } = S; const [w, d, eaves, deck] = [x1 - x0, z1 - z0, floor + high, x2 - x1];
  // In the middle of what the roof is over; the brick is to the left of that.
  const [cx, cz] = [(x0 + x2) / 2, (z0 + z1) / 2]; const [h, m] = [pen.from(cx, cz), near.from(cx, cz)]; const body = { w, d, x: -deck / 2, z: 0 }; const yaw = pen.yaw;
  h.box(body.x, 0, 0, w, floor, d, STONEWORK, 't'); h.box(body.x, floor, 0, w, high, d, APRICOT, 'tB');
  if (!pen.blocks.grained) { const p = m.from(body.x, 0); for (let r = 1; r < 4; r += 1) p.panel('f', w, d, 1.1, r * 0.4, w - 2.4, 0.025, 0.006, '#cfcdc4'); for (let r = 0; r < 4; r += 1) for (let i = 0; i < 7; i += 1) p.panel('f', w, d, -1.05 + i * 0.7 + (r % 2) * 0.35 - 0.1, r * 0.4, 0.025, 0.4, 0.006, '#cfcdc4'); }
  h.box(body.x, floor - 0.09, 0, w + 0.14, 0.13, d + 0.14, WHITE);
  /* The brick: a bay that stands out a little, bands of teeth under the windows and under the roof,
     and white stones at the corners. */
  const on = (x) => x - (x0 + x1) / 2; // along the front, from the middle of the wall
  h.from(body.x, 0).box(on(-3.55), floor + 0.04, d / 2 + 0.03, 0.34, high - 0.04, 0.06, APRICOT_DEEP, 'kB');
  corbels(h, m, 'f', body, on(-6.25), on(-3.8), floor + 0.72, APRICOT_DEEP); corbels(h, m, 'f', body, on(-3.2), on(-0.15), floor + 0.72, APRICOT_DEEP);
  corbels(h, m, 'f', body, on(x0), on(x1), eaves - 0.24, APRICOT_DEEP);
  { const p = m.from(body.x, 0); quoins(p, 'f', w, d, w / 2, floor + 0.12, 6, 1); quoins(p, 'r', w, d, -d / 2, floor + 0.12, 6, -1); quoins(p, 'k', w, d, -w / 2, floor + 0.12, 6, -1); quoins(p, 'k', w, d, w / 2, floor + 0.12, 6, 1); quoins(p, 'l', w, d, -d / 2, floor + 0.12, 6, -1); }
  const tall = { bar: 0.09, sill: 0.7, over: 1 }; const pane = (side, u, y, a, b, more = tall) => glazing(h, body, side, u, y, a, b, '#ffffff', roll, 2, more);
  for (const x of [-5.72, -4.42, -2.45, -0.88]) pane('f', on(x), floor + 0.98, 0.86, 1.5);
  for (const u of [-1.75, 0.2, 1.9]) pane('k', u, floor + 0.98, 0.86, 1.5); for (const u of [-1.5, 1.3]) pane('l', u, floor + 0.98, 0.86, 1.5);
  // Along the right wall, `u` is towards the back.
  pane('r', cz - 0.7, floor + 0.98, 0.86, 1.5); pane('r', cz + 3.1, floor + 0.98, 0.86, 1.5); doorway(h, body, 'r', cz - S.door, floor + 0.04, 1.06, 2.1, WHITE, '#6b4a34');
  // Under it, to the left, the way in for the car: with a lintel, and half of it open.
  { const p = h.from(body.x, 0); const u = on(-5.05); p.panel('f', w, d, u, 0, 2.24, 1.52, 0.02, WHITE); p.panel('f', w, d, u, 0, 2, 1.42, 0.035, '#26211e'); p.made('planks').panel('f', w, d, u + 0.52, 0, 0.94, 1.38, 0.05, '#6b4030').made(); }

  /* Along the side, as high as the floor, goes the way to the door; and off the front end of it the stair. */
  const px = x2 - cx - 0.06; // in the house's own frame
  const lane = [w / 2 - deck / 2, w / 2 + deck / 2];
  h.box((lane[0] + lane[1]) / 2, 0, 0, deck, floor - 0.05, d, WHITE, 'lt').box((lane[0] + lane[1]) / 2, floor - 0.05, 0, deck + 0.06, 0.05, d + 0.04, TREAD, 'l');
  const sx = (lane[0] + lane[1]) / 2; const foot = d / 2 + (n - 1) * run;
  treads(n, floor).forEach((y, i) => { const z = d / 2 + (i + 0.5) * run; h.box(sx, 0, z, deck, y - 0.045, run, WHITE, 'kt').box(sx, y - 0.045, z + 0.015, deck - 0.26, 0.045, run + 0.03, TREAD, 'k'); });
  const drop = (floor - GROUND) / n; const [yTop, yLow] = [floor + 0.06, GROUND + drop + 0.06];
  for (const s of [-1, 1]) {
    const x = sx + s * (deck / 2 - 0.07);
    sloping(h, x, [d / 2, yTop], [foot, yLow], 0.14, 0.36, WHITE); sloping(h, x, [d / 2, yTop + 0.8], [foot, yLow + 0.8], 0.13, 0.085, WHITE);
    for (let i = 0; i < n - 1; i += 1) { const f = (i + 0.5) / (n - 1); turned(m, x, yTop + (yLow - yTop) * f - 0.02, d / 2 + (foot - d / 2) * f, 0.76); }
    newel(h, x, 0, foot + 0.06, 1.14); newel(h, x, floor, d / 2 - 0.03, 0.94);
  }
  // Round the way along the side, the same; and the posts that the roof comes down on.
  h.box(px, floor + 0.78, 0, 0.13, 0.085, d, WHITE, 'B').box(sx, floor + 0.78, -d / 2 + 0.06, deck, 0.085, 0.13, WHITE, 'B');
  for (let z = -d / 2 + 0.3; z < d / 2 - 0.2; z += 0.29) turned(m, px, floor, z, 0.79); for (let x = lane[0] + 0.22; x < lane[1] - 0.15; x += 0.29) turned(m, x, floor, -d / 2 + 0.06, 0.79);
  for (const z of [d / 2 - 0.2, 0, -d / 2 + 0.06]) h.box(px, floor, z, 0.09, high, 0.09, STEEL, 't');

  const [rw, rd, rise] = [w + deck + 0.95, d + 0.95, 1.3]; const ridge = rw - rd; h.roof(0, eaves, 0, rw, rd, rise, ridge, SHEETS); ridged(m, 0, eaves, 0, rw, rd, rise, ridge, RIDGE);

  // What cannot be walked through, what one is stopped by on it, and what the camera is to keep out of.
  solids.box(...h.world(body.x, 0), w, d, yaw, eaves + rise, 'house'); solids.box(...h.world(sx, 0), deck, d, yaw, 1, 'stair'); solids.box(...h.world(sx, (d / 2 + foot) / 2), deck, foot - d / 2, yaw, 1, 'stair');
  const rail = (a, b, u, v) => solids.wall(...h.world(a, b), ...h.world(u, v), 0.12, 1, 'rail');
  rail(px, -d / 2, px, foot + 0.1); rail(lane[0], -d / 2 + 0.03, lane[1], -d / 2 + 0.03); rail(lane[0] + 0.05, d / 2, lane[0] + 0.05, foot + 0.1);
  views.box(...h.world(0, 0), rw, rd, yaw, eaves + rise, 'house').y0 = eaves - 0.1; views.box(...h.world(sx, 0), deck, d, yaw, floor, 'stair');
  for (let i = 0; i < n - 2; i += 3) views.box(...h.world(sx, d / 2 + (i + 1.5) * run), deck, 3 * run, yaw, treads(n, floor)[i], 'stair');

  const built = { eaves, w: w + deck, d, body, half: rw / 2, front: rd / 2, back: -rd / 2, wallFront: d / 2, wallBack: -d / 2, foot: 0.1, meter: on(-0.02) + body.x, floor };
  return {
    pen: h, near: m, built, top: eaves + rise, foot: cz + foot, stairAt: cx + sx,
    climb: climb(h.from(sx, d / 2), { w: deck, n, run, high: floor, floors: [[-deck / 2, deck / 2, -d, 0]] }),
    // The one room there is to be gone into: it looks at the stair, so its front is the house's right side.
    inside: { x: body.x, z: 0, turn: Math.PI / 2, w: d, d: w, face: w / 2, door: [lane[0] - 0.5, S.door - cz], knock: [lane[0] + 0.45, S.door - cz], high: floor - GROUND },
  };
}

/* Behind it, and older: one floor, yellow, with a roof out over the front of it on white
   posts. The kitchen is in there, and so is everybody, most of the day. */
export function smallHouse(pen, near, solids, views, roll, { x, z, w, d, deck = 1 }) {
  const [h, m] = [pen.from(x, z), near.from(x, z)]; const body = { w, d, x: 0, z: 0 }; const eaves = 2.45; const out = d / 2 + deck; const yaw = pen.yaw;
  h.box(0, 0, 0, w, eaves, d, LEMON, 't').box(0, 0, 0, w + 0.06, 0.24, d + 0.06, '#c9c2b2', '').box(0, 0, d / 2 + deck / 2, w, 0.05, deck, '#c9c2b2', 'k');
  doorway(h, body, 'f', -0.35, 0.05, 0.92, 2, WHITE, '#4a3527'); glazing(h, body, 'f', 0.9, 0.85, 0.86, 1.1, WHITE, roll, 2, {}); glazing(h, body, 'r', 0, 0.85, 0.86, 1.1, WHITE, roll, 2, {}); glazing(h, body, 'k', 0.5, 0.95, 0.8, 0.8, WHITE, roll, 2, {});
  const line = out - 0.06; const posts = [-w / 2 + 0.06, -0.95, 0.25, w / 2 - 0.06];
  for (const p of posts) { h.box(p, 0, line, 0.09, eaves, 0.09, WHITE, 't'); solids.post(...h.world(p, line), 0.07, eaves); }
  for (const [a, b] of [[posts[0], posts[1]], [posts[2], posts[3]]]) {
    for (const y of [0.16, 0.8]) h.box((a + b) / 2, y, line, b - a, 0.055, 0.05, WHITE, 'B'); const k = Math.round((b - a) / 0.15); for (let i = 1; i < k; i += 1) m.box(a + ((b - a) * i) / k, 0.2, line, 0.03, 0.6, 0.03, WHITE, 'tB');
    solids.wall(...h.world(a, line), ...h.world(b, line), 0.1, 0.9, 'fence');
  }
  const rise = 0.95; const [rw, rd] = [w + 0.6, d + deck + 0.6]; h.roof(0, eaves, deck / 2, rw, rd, rise, Math.max(0.4, rw - rd), SHEETS); ridged(m, 0, eaves, deck / 2, rw, rd, rise, Math.max(0.4, rw - rd), SHEETS);
  solids.box(...h.world(0, 0), w, d, yaw, eaves + rise, 'house'); views.box(...h.world(0, deck / 2), rw, rd, yaw, eaves + rise, 'house').y0 = eaves - 0.1;
  return { door: [x - 0.35, z + out + 0.15], deep: deck + 0.5 };
}

/* -------------------------------------------------------------------- */
/* Zurab's                                                               */
/* -------------------------------------------------------------------- */

const Z = { x0: -5.5, x1: 1.3, z0: -8.5, z1: -2.3, floor: 2.05, high: 2.6, n: 11, run: 0.26, deck: 1.6, out: 1.15, hole: -0.1 };

export function zurabs(pen, near, solids, views, roll) {
  const { x0, x1, z0, z1, floor, high, n, run, deck, out } = Z; const [w, d, eaves] = [x1 - x0, z1 - z0, floor + high]; const yaw = pen.yaw;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2]; const [h, m] = [pen.from(cx, cz), near.from(cx, cz)]; const body = { w, d, x: 0, z: 0 }; const f = d / 2;
  h.box(0, 0, 0, w, floor, d, RENDER, 't').box(0, floor, 0, w, high, d, RED_BRICK, 'tB').box(0, floor - 0.06, 0, w + 0.1, 0.12, d + 0.1, WHITE);
  corbels(h, m, 'f', body, -w / 2, w / 2, eaves - 0.24, RED_DEEP); corbels(h, m, 'r', body, -d / 2, d / 2, eaves - 0.24, RED_DEEP); corbels(h, m, 'l', body, -d / 2, d / 2, eaves - 0.24, RED_DEEP);
  for (const x of [-w / 2 + 0.17, w / 2 - 0.17]) h.box(x, floor + 0.06, f + 0.02, 0.34, high - 0.06, 0.05, RED_DEEP, 'kB');
  const tall = { bar: 0.1, sill: 0.75, over: 1 }; const pane = (side, u, y, a, b, more = tall) => glazing(h, body, side, u, y, a, b, '#ffffff', roll, 2, more);
  for (const u of [-0.8, 0.8, 2.4]) pane('f', u, floor + 0.82, 1.02, 1.45); for (const s of ['l', 'r']) for (const u of [-1.6, 1.5]) pane(s, u, floor + 0.82, 1.02, 1.45); for (const u of [-2.3, 2.3]) pane('k', u, floor + 0.82, 1.02, 1.45);
  // Down there it was never rendered at that end: it was going to be, the summer after.
  { const from = Z.hole + 1.3 - cx; h.made('brick').panel('f', w, d, (from + w / 2) / 2, 0, w / 2 - from, floor - 0.06, 0.012, RED_DEEP).panel('r', w, d, 0, 0, d, floor - 0.06, 0.012, RED_DEEP).made(); }
  const door = x0 - cx + deck / 2; doorway(h, body, 'f', door, floor + 0.04, 1.24, 2.14, '#b9b3a6', '#4b4c50');

  /* Under it the garage, that no car has been in since there have been barrels. */
  { const u = Z.hole - cx; h.panel('f', w, d, u, 0, 2.3, 1.86, 0.02, WHITE).panel('f', w, d, u, 0, 2, 1.66, 0.035, '#201d1b'); h.box(u, 1.66, f + 0.06, 2.5, 0.2, 0.12, WHITE, 'kB');
    for (const [x, y, r] of [[-0.62, 0.36, 0.3], [0.02, 0.36, 0.3], [0.64, 0.36, 0.3], [-0.3, 0.9, 0.3], [0.34, 0.9, 0.3]]) { m.made('wood'); for (let i = 0; i < 9; i += 1) { const [a, b] = [i, i + 1].map((k) => (k / 9) * Math.PI * 2); m.tone(i % 2 ? 0.8 : 0.95).tri([u + x, y, f + 0.05], [u + x + Math.cos(a) * r, y + Math.sin(a) * r, f + 0.045], [u + x + Math.cos(b) * r, y + Math.sin(b) * r, f + 0.045], '#7a5636'); } m.tone(1).made('iron').box(u + x, y - 0.03, f + 0.06, 0.07, 0.06, 0.03, '#8b8f8c', 'kB').made(); } }

  /* The stair: a landing on two posts, and from that down along the wall, of stone slabs on iron, with
     nothing under them. */
  const [a, b] = [-w / 2, -w / 2 + deck]; const z = f + out / 2; const rim = f + out - 0.05;
  h.box((a + b) / 2, floor - 0.13, z, deck, 0.13, out, '#b9b3a6', 'kB').box((a + b) / 2, floor - 0.01, z, deck + 0.04, 0.02, out + 0.03, '#cfcabd', 'k');
  for (const x of [a + 0.08, b - 0.08]) h.box(x, 0, rim - 0.04, 0.12, floor - 0.13, 0.12, WHITE, 't');
  const steps = treads(n, floor); const end = b + (n - 1) * run;
  steps.forEach((y, i) => { h.box(b + (i + 0.5) * run, y - 0.055, z, run + 0.035, 0.055, out, '#cfcabd', 'B'); });
  // What carries them, and the hand rail: bars, and a scroll between every two.
  const side = h.from(b, 0, Math.PI / 2); // down it is this one's z, and across it x, the wall to the right
  for (const x of [-(f + 0.1), -(f + out - 0.06)]) sloping(side, x, [0, floor - 0.07], [(n - 1) * run, GROUND + 0.04], 0.05, 0.14, IRONWORK);
  sloping(side, -rim, [0, floor + 0.9], [(n - 1) * run, GROUND + 1.0], 0.045, 0.045, IRONWORK);
  const bar = (x, y, zz, tallOf = 0.88) => m.box(x, y, zz, 0.034, tallOf, 0.034, IRONWORK, 'tB'); steps.forEach((y, i) => { for (const e of [0.25, 0.75]) bar(b + (i + e) * run, y, rim, floor + 0.86 - ((floor - GROUND - 0.1) * (i + e)) / (n - 1) - y); });
  h.box((a + b) / 2, floor + 0.86, rim, deck, 0.045, 0.045, IRONWORK, 'B').box(a + 0.03, floor + 0.86, z, 0.045, 0.045, out, IRONWORK, 'B').box(end - 0.03, 0, rim, 0.06, 1.06, 0.06, IRONWORK, '');
  for (let x = a + 0.13; x < b; x += 0.145) bar(x, floor, rim, 0.87); for (let q = f + 0.15; q < rim - 0.05; q += 0.145) bar(a + 0.03, floor, q, 0.87);
  /* Over the door a little gable of sheet iron, on two brackets with scrolls in them, and what a smith does
     when he has some left. */
  const [cw, cd, y0, up] = [deck + 0.12, out + 0.1, floor + 2.42, 0.36]; const gx = (a + b) / 2; const tip = f + cd;
  for (const s of [-1, 1]) {
    const e = gx + (s * cw) / 2; const q = [[gx, y0 + up, f], [gx, y0 + up, tip], [e, y0, tip], [e, y0, f]]; if (s > 0) h.quad(q[0], q[1], q[2], q[3], SHEETS).quad(...q.map(([x, y, k]) => [x, y - 0.02, k]).reverse(), IRONWORK); else h.quad(q[3], q[2], q[1], q[0], SHEETS).quad(...q.map(([x, y, k]) => [x, y - 0.02, k]), IRONWORK);
    h.box(e - s * 0.03, y0 - 0.04, f + cd / 2, 0.035, 0.05, cd, IRONWORK, 'B'); tube(h, [e - s * 0.03, y0 - 0.55, f + 0.02], [e - s * 0.03, y0 - 0.03, tip - 0.06], 0.017, IRONWORK, 4);
    ring(m, e - s * 0.03, y0 - 0.2, f + 0.24, 0.13, 'x');
  }
  h.box(gx, y0 - 0.04, tip - 0.02, cw, 0.05, 0.035, IRONWORK, 'B'); for (const [x, y, r] of [[0, 0.12, 0.1], [-0.27, 0.07, 0.065], [0.27, 0.07, 0.065], [-0.5, 0.04, 0.045], [0.5, 0.04, 0.045], [0, 0.46, 0.09], [-0.16, 0.4, 0.06], [0.16, 0.4, 0.06]]) ring(m, gx + x, y0 + y, tip - 0.02, r, 'z');

  const [rw, rd, rise] = [w + 0.9, d + 0.9, 1.25]; h.roof(0, eaves, 0, rw, rd, rise, rw - rd, SHEETS); ridged(m, 0, eaves, 0, rw, rd, rise, rw - rd, SHEETS);
  solids.box(...h.world(0, 0), w, d, yaw, eaves + rise, 'house'); solids.box(...h.world((a + end) / 2, z), end - a, out, yaw, 1, 'stair');
  const rail = (p, q, u, v) => solids.wall(...h.world(p, q), ...h.world(u, v), 0.1, 1, 'rail'); rail(a, rim, end + 0.05, rim); rail(a + 0.03, f, a + 0.03, rim);
  views.box(...h.world(0, 0), rw, rd, yaw, eaves + rise, 'house').y0 = eaves - 0.1; views.box(...h.world(gx, z), deck, out, yaw, floor, 'stair').y0 = floor - 0.15; views.box(...h.world(gx, f + cd / 2), cw, cd, yaw, y0 + up, 'porch').y0 = y0 - 0.05;
  for (let i = 0; i < n - 2; i += 3) { const k = views.box(...h.world(b + (i + 1.5) * run, z), 3 * run, out, yaw, steps[i], 'stair'); k.y0 = Math.max(0, steps[Math.min(i + 2, n - 2)] - 0.2); }
  const built = { eaves, w, d, body, half: rw / 2, front: rd / 2, back: -rd / 2, wallFront: f, wallBack: -f, foot: 0.1, floor: 0 };
  return {
    pen: h, near: m, built, top: eaves + rise, foot: cz + f + out, stairAt: cx + end, hole: [Z.hole, z1 + 0.4],
    climb: climb(h.from(b, z, Math.PI / 2), { w: out, n, run, high: floor, floors: [[-out / 2, out / 2, -deck, 0]] }),
    inside: { x: 0, z: 0, turn: 0, w, d, face: f, door: [door, f - 0.5], knock: [door, f + 0.3], high: floor - GROUND },
  };
}
/** A ring of iron, seen from in front (`z`) or from the side (`x`): both ways through it. */
export function ring(pen, x, y, z, r, along, hex = IRONWORK, n = 8) {
  const at = (i, q) => { const t = (i / n) * Math.PI * 2; const [u, v] = [Math.cos(t) * q, y + Math.sin(t) * q]; return along === 'z' ? [x + u, v, z] : [x, v, z + u]; };
  for (let i = 0; i < n; i += 1) { const q = [at(i, r), at(i + 1, r), at(i + 1, r - 0.024), at(i, r - 0.024)]; pen.quad(...q, hex).quad(...q.reverse(), hex); }
}
