/* landmarks.js — what else there is in Khoni, where the open street map has it
 * (© OpenStreetMap contributors): the two schools, the hospital, the police behind
 * the bazaar, the petrol station where St. Nino Street begins, and the old cemetery.
 *
 * Where they are is so. What they look like is only what such a building would, in the
 * way that this game draws them; and whoever is in them (khonipublic.js) nobody has
 * ever met.
 *
 * Built as the houses are (yards.js): known from the start, drawn when somebody is near.
 */
import { KIND } from './blocks.js';
import { madeOf } from './surfaces.js';
import { ROADS, inside } from './khonimap.js';
import { GROUND, SITES, corners, overlap } from './khonisites.js';
import { dice, glazing, doorway, railFence, frontFence, gegiaOpen, VERGE, tree, standing } from './khonihomes.js';
import { downpipe } from './fittings.js';
import { ROOM } from './behind.js';

const [TRIM, GREY, IRON, WOOD] = ['#fbf7ec', '#b9b4a8', '#3d4347', '#8a5f3b'];
const TIN = '#7d8a86';
const [BLUE, WHITE, RED] = ['#2f5f96', '#f3f4f1', '#c23b34'];
const STONES = ['#4b4f54', '#5a5f63', '#3f4347', '#8d8a80', '#c9c4b6'];
madeOf('plaster', '#ead6a8', '#e4c3a0', '#dbe4e2');
madeOf('painted', BLUE, WHITE, RED);
madeOf('concrete', '#c6bfae', '#a9a393');
madeOf('ashlar', STONES);

const LIT = KIND.lamp();
const both = (blocks, { x, z, yaw }) => [blocks.at(x, z, yaw).on('solid'), blocks.at(x, z, yaw).on('near')];
const paved = (blocks, pen, [u0, u1], [v0, v1], hex = '#c6bfae', y = 0.028) => blocks.flat('ground', ...[[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map((p) => pen.world(...p)), y, hex);
/* Nobody lives in any of them: there is no wallpaper behind the windows, and no curtain.
   And which are lit is another matter than at home (KIND.glass). In a school nobody is
   up late, but for one who looks after it; somebody always is where there may be a call
   at any hour; and in a hospital it is about half of them. */
const plain = { sort: ROOM.office };
const awake = { never: (d) => (d() < 0.05 ? 0.01 : 0.79) + d() * 0.02, always: (d) => d() * 0.03, some: (d) => (d() < 0.5 ? 0 : 0.35) + d() * 0.03 };
const lit = (seed, how) => { const d = dice(seed); return () => awake[how](d); };
function windows(pen, body, side, y, [w, h], us, roll, trim = TRIM) { for (const u of us) glazing(pen, body, side, u, y, w, h, trim, roll, 2, plain); }
const row = (n, wide) => Array.from({ length: n }, (_, i) => (i + 0.5 - n / 2) * (wide / n));

/* Two floors, tall windows, and a step that has been sat on by everybody in the town.
   With a wing at either end where there is a yard between them: number 2. */
function school(blocks, solids, views, site, { bench, flag, seats }) {
  const { w, d, yaw, deep = d, wall } = site;
  const roll = lit(Math.round(w * 13 + d * 7), 'never');
  const [pen, near] = both(blocks, site);
  const h = 7; const body = { w, d: deep, x: 0, z: (deep - d) / 2 }; const front = body.z + deep / 2;
  blocks.snow = 0.6;
  pen.box(0, 0, body.z, w + 0.24, 0.55, deep + 0.24, GREY, 't').box(0, 0.55, body.z, w, h - 0.55, deep, wall, 'tB');
  pen.box(0, 3.62, body.z, w + 0.12, 0.16, deep + 0.12, TRIM, 'B').box(0, h, body.z, w + 0.7, 0.32, deep + 0.7, TRIM, 'B');
  pen.roof(0, h + 0.32, body.z, w + 0.7, deep + 0.7, 1.7, w - deep + 1, TIN);
  for (const y of [1.05, 4.35]) {
    windows(pen, body, 'f', y, [1.75, 1.95], row(8, w).filter((u) => Math.abs(u) > 2.2), roll);
    windows(pen, body, 'k', y, [1.75, 1.95], row(7, w), roll);
    for (const s of ['l', 'r']) windows(pen, body, s, y, [1.3, 1.95], row(2, deep), roll);
  }
  // The middle of it stands out by a hand, and goes up past the eaves.
  pen.box(0, 0, front + 0.14, 4.3, h + 0.9, 0.3, wall, 'k').box(0, h + 0.9, front + 0.14, 4.6, 0.2, 0.6, TRIM, 'B');
  const face = { ...body, d: deep + 0.6 };
  windows(pen, face, 'f', 4.35, [1.2, 1.95], [-1.05, 1.05], roll);
  doorway(pen, face, 'f', 0, 0.05, 1.7, 2.45, TRIM, '#5b3a24');
  pen.box(0, 2.72, front + 0.85, 2.9, 0.14, 1.3, TRIM, 'B').box(0, 0, front + 0.95, 3.2, 0.06, 1.5, '#cfc8b8');
  pen.drum(0, h + 0.05, front + 0.3, 0.3, 0.3, 0.05, WHITE, 12); // there is a clock, and by that it is always the break
  for (const s of [-1, 1]) downpipe(pen, s * (w / 2 - 0.12), h, front + 0.08, 1, front);
  solids.box(...pen.world(0, body.z), w, deep, yaw, h + 1.6, 'school'); solids.box(...pen.world(0, front + 0.14), 4.3, 0.3, yaw, h + 0.9, 'school');
  views.box(...pen.world(0, body.z), w + 0.7, deep + 0.7, yaw, h + 1.6, 'school').y0 = h - 0.2;
  if (d > deep) for (const s of [-1, 1]) {
    // The dining room, and the one with the wall bars.
    const wing = { w: 5.4, d: d - deep, x: s * (w / 2 - 2.7), z: front + (d - deep) / 2 };
    pen.box(wing.x, 0, wing.z, wing.w + 0.2, 0.5, wing.d + 0.1, GREY, 't').box(wing.x, 0.5, wing.z, wing.w, 3.1, wing.d, wall, 'tBk').box(wing.x, 3.6, wing.z, wing.w + 0.5, 0.24, wing.d + 0.25, TRIM, 'B');
    pen.from(wing.x, wing.z, Math.PI / 2).roof(0, 3.84, 0, wing.d + 0.2, wing.w + 0.5, 1.15, 2.2, TIN);
    windows(pen, wing, 'f', 1.05, [1.5, 1.7], [-1.2, 1.2], roll); windows(pen, wing, s > 0 ? 'r' : 'l', 1.05, [1.5, 1.7], [0], roll); windows(pen, wing, s > 0 ? 'l' : 'r', 1.05, [1.3, 1.7], [0.6], roll);
    solids.box(...pen.world(wing.x, wing.z), wing.w, wing.d, yaw, 5, 'school');
    views.box(...pen.world(wing.x, wing.z), wing.w + 0.4, wing.d, yaw, 4.8, 'school').y0 = 3.5;
  }
  const out = front + (d > deep ? 7.6 : 3.6);
  paved(blocks, pen, [-1.7, 1.7], [front, site.to ?? out]);
  for (const s of [-1, 1]) bench(pen, solids, seats, s * 3.6, front + 0.75, 0);
  flag(near, 2.2, front + 3, 6.2); solids.post(...pen.world(2.2, front + 3), 0.08, 6, 'flagpole'); // and not before the bench
  if (site.court) {
    // What everybody runs out to: one hoop, and it has never had a net.
    const [u, v] = site.court; const LINE = '#f0ede2';
    paved(blocks, pen, [u - 3.6, u + 3.6], [v, v + 6.2], '#a9a393', 0.024);
    for (const [a, b, c, e] of [[-3.4, -3.3, 0.2, 6], [3.3, 3.4, 0.2, 6], [-3.4, 3.4, 0.2, 0.3], [-3.4, 3.4, 5.9, 6], [-1.2, 1.2, 3.3, 3.4]]) paved(blocks, pen, [u + a, u + b], [v + c, v + e], LINE, 0.034);
    pen.box(u, 0, v + 0.3, 0.14, 3.2, 0.14, IRON).bar(u, v + 0.3, u, v + 0.95, 3.0, 0.1, 0.1, IRON); pen.box(u, 2.7, v + 0.98, 1.4, 0.95, 0.05, WHITE, 'B'); near.box(u, 2.86, v + 1.01, 0.5, 0.4, 0.02, RED);
    near.drum(u, 2.72, v + 1.26, 0.23, 0.23, 0.04, RED, 10, false); solids.post(...pen.world(u, v + 0.3), 0.12, 3.2, 'hoop');
  }
  return { door: [0, front + 0.9], leaf: front + 0.3 };
}

/* As they were all built in one year, and painted again when somebody important was
   coming. In at the door under the roof that the ambulance fits beneath. */
function hospital(blocks, solids, views, site, { bench, seats }) {
  const { w, d, yaw } = site; const roll = lit(411, 'some');
  const [pen, near] = both(blocks, site); const h = 6.9; const body = { w, d, x: 0, z: 0 }; const front = d / 2; const wall = '#dbe4e2';
  blocks.snow = 0.6;
  pen.box(0, 0, 0, w + 0.2, 0.5, d + 0.2, GREY, 't').box(0, 0.5, 0, w, h - 0.5, d, wall, 'tB').box(0, 3.5, 0, w + 0.1, 0.2, d + 0.1, '#8fb0b0', 'B').box(0, h, 0, w + 0.6, 0.3, d + 0.6, TRIM, 'B');
  pen.roof(0, h + 0.3, 0, w + 0.6, d + 0.6, 1.6, w - d + 0.6, '#9b5a48');
  for (const y of [1.05, 4.2]) {
    windows(pen, body, 'f', y, [1.35, 1.6], row(9, w).filter((u) => y > 2 || Math.abs(u) > 2.3), roll); windows(pen, body, 'k', y, [1.35, 1.6], row(9, w), roll);
    for (const s of ['l', 'r']) windows(pen, body, s, y, [1.2, 1.6], row(3, d), roll);
  }
  glazing(pen, body, 'f', 0, 0.05, 2.5, 2.5, TRIM, () => 0, 4, plain); doorway(pen, { ...body, d: d + 0.04 }, 'f', 0, 0.05, 1.2, 2.3, TRIM, '#5f8f94');
  const [cw, cd] = [6.6, 3.6];
  pen.box(0, 3.05, front + cd / 2, cw, 0.34, cd, TRIM, 'B');
  for (const s of [-1, 1]) { pen.box(s * (cw / 2 - 0.3), 0, front + cd - 0.3, 0.26, 3.05, 0.26, '#8fb0b0', 't'); solids.post(...pen.world(s * (cw / 2 - 0.3), front + cd - 0.3), 0.2, 3, 'column'); near.of(LIT).box(s * 1.4, 3.0, front + 1.7, 1.1, 0.05, 0.26, '#fdf6de', 'tB').of(1); }
  paved(blocks, pen, [-cw / 2 - 0.4, cw / 2 + 0.4], [front, front + cd + 1]); paved(blocks, pen, [-1.9, 1.9], [front + cd + 1, site.to], '#a9a393'); // and round to the street
  for (const s of [-1, 1]) { downpipe(pen, s * (w / 2 - 0.12), h, front + 0.06, 1, front); bench(pen, solids, seats, s * 5.4, front + 0.75, 0); }
  solids.box(...pen.world(0, 0), w, d, yaw, h + 1.6, 'hospital');
  views.box(...pen.world(0, 0), w + 0.6, d + 0.6, yaw, h + 1.5, 'hospital').y0 = h - 0.2; views.box(...pen.world(0, front + cd / 2), cw, cd, yaw, 3.4, 'hospital').y0 = 3;
  return { door: [0, front + 0.7], leaf: front };
}

/* All of it glass, as they are in this country: so that anybody who goes by can look in
   and see what is being done there. As a rule it is tea. */
function police(blocks, solids, views, site, { flag }) {
  const { w, d, yaw } = site; const roll = lit(412, 'always');
  const [pen, near] = both(blocks, site); const h = 4.3; const body = { w, d, x: 0, z: 0 }; const front = d / 2; const FRAME = '#4f5a5f';
  blocks.snow = 0.4;
  pen.box(0, 0, 0, w + 0.2, 0.18, d + 0.2, GREY).box(0, 0.18, 0, w, h - 0.18, d, '#dfe3e3', 'tB').box(0, h, 0, w + 0.9, 0.62, d + 0.9, BLUE, 'B').box(0, h + 0.62, 0, w + 0.5, 0.06, d + 0.5, '#8d8a80');
  for (const u of [-3.95, -2.15, 2.15, 3.95]) glazing(pen, body, 'f', u, 0.3, 1.7, 3.7, FRAME, roll, 2, plain);
  glazing(pen, body, 'f', 0, 2.55, 2.2, 1.45, FRAME, roll, 2, plain);
  for (const s of ['l', 'r']) for (const u of [-1.95, 0, 1.95]) glazing(pen, body, s, u, 0.3, 1.8, 3.7, FRAME, roll, 2, plain);
  windows(pen, body, 'k', 1.9, [1.2, 1.1], [-3, 0, 3], roll, FRAME);
  doorway(pen, body, 'f', 0, 0.05, 1.3, 2.3, FRAME, '#7fa3b5');
  paved(blocks, pen, [-w / 2, w / 2], [front, front + 1.6]); paved(blocks, pen, [-1.4, 1.4], [front + 1.6, site.to]);
  flag(near, -w / 2 + 0.5, front + 1.2, 6); solids.post(...pen.world(-w / 2 + 0.5, front + 1.2), 0.08, 6, 'flagpole');
  solids.box(...pen.world(0, 0), w, d, yaw, h + 0.6, 'police');
  views.box(...pen.world(0, 0), w + 0.9, d + 0.9, yaw, h + 0.6, 'police').y0 = h - 0.2;
  return { door: [0, front + 0.7], leaf: front };
}

/* A roof on two legs with the pumps under it, and behind that somewhere to pay. */
function petrol(blocks, solids, views, site) {
  const { w, d, yaw } = site; const roll = lit(413, 'always');
  const [pen, near] = both(blocks, site); const h = 3.3; const body = { w, d, x: 0, z: 0 }; const front = d / 2; const GREEN = '#2f7d54';
  blocks.snow = 0.4;
  pen.box(0, 0, 0, w + 0.1, 0.16, d + 0.1, GREY).box(0, 0.16, 0, w, h - 0.16, d, WHITE, 'tB').box(0, h, 0, w + 0.5, 0.5, d + 0.5, GREEN, 'B');
  for (const u of [-2.7, 2.7]) glazing(pen, body, 'f', u, 0.5, 2.2, 2.1, '#4f5a5f', roll, 2, { sort: ROOM.shop }); doorway(pen, body, 'f', 0, 0.05, 1.2, 2.2, '#4f5a5f', '#7fa3b5');
  windows(pen, body, 'k', 1.7, [0.9, 0.8], [-2.4, 2.4], roll, '#4f5a5f');
  const c = { z: front + 5.7, w: 11, d: 6, h: 4.3 };
  paved(blocks, pen, [-6.4, 6.4], [front, c.z + c.d / 2 + 0.6], '#a9a393'); for (const drive of site.drives) blocks.flat('ground', ...drive.map((p) => pen.world(...p)), 0.026, '#a9a393');
  pen.box(0, c.h, c.z, c.w, 0.62, c.d, WHITE, 'B').box(0, c.h + 0.16, c.z, c.w + 0.06, 0.26, c.d + 0.06, GREEN, 'B');
  for (const u of [-2.6, 2.6]) {
    pen.box(u, 0, c.z, 3.4, 0.14, 1.1, GREY).box(u, 0.14, c.z, 0.34, c.h - 0.14, 0.34, WHITE, 't');
    for (const s of [-1, 1]) {
      pen.box(u + s * 1.05, 0.14, c.z, 0.62, 1.5, 0.46, s > 0 ? GREEN : RED).box(u + s * 1.05, 1.64, c.z, 0.7, 0.3, 0.52, WHITE, 'B');
      for (const f of [-1, 1]) { near.box(u + s * 1.05, 1.12, c.z + f * 0.235, 0.42, 0.28, 0.02, '#1f2a2e').box(u + s * 1.05, 0.72, c.z + f * 0.26, 0.1, 0.24, 0.08, '#22262a'); near.bar(u + s * 1.05 + 0.2, c.z + f * 0.25, u + s * 1.05 + 0.02, c.z + f * 0.29, 0.42, 0.04, 0.04, '#22262a'); }
    }
    near.of(LIT).box(u, c.h - 0.05, c.z + 1.6, 1.5, 0.06, 0.4, '#fdf6de', 'tB').box(u, c.h - 0.05, c.z - 1.6, 1.5, 0.06, 0.4, '#fdf6de', 'tB').of(1);
    solids.box(...pen.world(u, c.z), 3.2, 0.9, yaw, 2, 'pump');
  }
  // What it costs, to be read from a car: nobody who draws it here knows what that would be.
  const [pu, pv] = site.board; pen.box(pu, 0, pv, 0.24, 4.4, 0.24, '#c9cfd0').box(pu, 2.1, pv, 1.5, 2.3, 0.2, GREEN, 'B'); solids.post(...pen.world(pu, pv), 0.2, 4.4, 'board');
  for (let i = 0; i < 3; i += 1) for (const f of [-1, 1]) near.box(pu, 2.3 + i * 0.62, pv + f * 0.11, 1.2, 0.44, 0.02, i === 2 ? WHITE : '#1f2a2e');
  pen.box(w / 2 + 0.7, 0, front - 0.6, 0.5, 1.1, 0.4, BLUE); solids.box(...pen.world(w / 2 + 0.7, front - 0.6), 0.5, 0.4, yaw, 1.1, 'air'); // air is for nothing
  solids.box(...pen.world(0, 0), w, d, yaw, h + 0.5, 'petrol');
  views.box(...pen.world(0, 0), w + 0.5, d + 0.5, yaw, h + 0.5, 'petrol').y0 = h - 0.2; views.box(...pen.world(0, c.z), c.w, c.d, yaw, c.h + 0.6, 'petrol').y0 = c.h - 0.1;
  return { door: [0, front + 0.7], leaf: front };
}

/* -------------------------------------------------------------------- */
/* The old cemetery                                                      */
/* -------------------------------------------------------------------- */

/* One family's place in it: a kerb, a stone or two or three, flowers that somebody has
   brought; and often a rail round that, and a bench, since one stays for a while. There
   is no name on any of them. */
function resting(blocks, solids, views, { x, z, yaw, w, d, seed }) {
  const roll = dice(seed); const [pen, near] = both(blocks, { x, z, yaw });
  blocks.snow = 0.8;
  pen.box(0, 0, 0, w, 0.16, d, roll.pick(['#c6bfae', '#a9a393'])); near.box(0, 0.16, 0, w - 0.3, 0.02, d - 0.3, roll.pick(['#7fa35c', '#d8cbb0', '#8fae66']));
  const n = roll.pick([1, 1, 2, 2, 3]); const step = (w - 0.4) / n;
  for (let i = 0; i < n; i += 1) {
    const u = -w / 2 + 0.2 + step * (i + 0.5); const v = -d / 2 + 0.34; const hex = roll.pick(STONES); const h = roll.range(0.75, 1.25);
    if (roll() < 0.24) pen.box(u, 0.16, v, 0.12, h + 0.35, 0.12, '#c9c4b6').box(u, 0.16 + h * 0.75, v, 0.56, 0.12, 0.12, '#c9c4b6', 'B');
    else { pen.box(u, 0.16, v, 0.66, 0.14, 0.34, hex).box(u, 0.3, v, 0.52, h, 0.13, hex); if (roll() < 0.4) pen.drum(u, 0.3 + h - 0.02, v, 0.26, 0.2, 0.1, hex, 8); }
    pen.box(u, 0.16, v + 0.85, 0.5, 0.1, 1.05, hex);
    if (roll() < 0.6) { const [a, b] = roll.pick([['#e6503c', '#f2c641'], ['#d94f8a', '#f6efe0'], ['#8a5cc4', '#fff3d8']]); for (let k = 0; k < 5; k += 1) near.drum(u + Math.cos(k * 1.3) * 0.12, 0.26, v + 0.5 + Math.sin(k * 1.3) * 0.12, 0.03, 0.09, 0.16 + (k % 3) * 0.04, k % 2 ? a : b, 5); }
  }
  if (roll() < 0.55) for (const [a, b, c, e] of [[-1, -1, 1, -1], [-1, -1, -1, 1], [1, -1, 1, 1], [-1, 1, 0.2, 1]]) { const [p, q] = [w / 2 - 0.05, d / 2 - 0.05]; pen.bar(a * p, b * q, c * p, e * q, 0.62, 0.05, 0.04, IRON); near.bar(a * p, b * q, c * p, e * q, 0.36, 0.04, 0.03, IRON); for (const [s, t] of [[a, b], [c, e]]) pen.box(s * p, 0.16, t * q, 0.05, 0.56, 0.05, IRON); }
  if (roll() < 0.3 && n < 3) { near.box(w / 2 - 0.42, 0.52, 0.35, 0.3, 0.06, 1.1, WOOD, 'B'); for (const v of [-0.1, 0.8]) near.box(w / 2 - 0.42, 0.16, v, 0.24, 0.36, 0.06, IRON); }
  solids.box(x, z, w, d, yaw, 0.7, 'grave');
}
const place = (f) => (blocks, solids, views, what) => f(blocks, solids, views, what);

/** The way through it, from the gate at the corner to the lane at the other end; and all
    that lies on either side of that. */
function graveyard(put, { solids, streets, bench, seats }) {
  const poly = streets.greens.graveyard; const roll = dice(414); const { way, gates } = GROUND;
  const free = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => inside(poly, x + a, z + b)) && streets.gap(x + 0, z) > r + 0.6;
  const all = poly.reduce((a, [x, z]) => ({ x: a.x + x / poly.length, z: a.z + z / poly.length }), { x: 0, z: 0 });
  put({ ...all, w: 44, d: 136 }, (blocks, so) => {
    const pen = blocks.at(0, 0).on('solid'); blocks.snow = 0.7;
    way.slice(1).forEach(([x, z], i) => { const [a, b] = way[i]; const l = Math.hypot(x - a, z - b); const [nx, nz] = [(-(z - b) / l) * 0.95, ((x - a) / l) * 0.95]; const [ex, ez] = [((x - a) / l) * 0.4, ((z - b) / l) * 0.4]; blocks.flat('ground', [a + nx, b + nz], [x + nx + ex, z + nz + ez], [x - nx + ex, z - nz + ez], [a - nx, b - nz], 0.02 + (i % 2) * 0.002, '#d2c4a6'); });
    // An iron rail round it, and two posts of stone at either gate.
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length]; const long = Math.hypot(q[0] - p[0], q[1] - p[1]); const at = (s) => [p[0] + ((q[0] - p[0]) * s) / long, p[1] + ((q[1] - p[1]) * s) / long];
      const g = gates[i]; const cuts = g === undefined ? [[0, long]] : [[0, g * long - 1.6], [g * long + 1.6, long]];
      for (const [a, b] of cuts) if (b - a > 0.5) railFence(pen, so, ...at(a), ...at(b), IRON);
      if (g !== undefined) for (const s of [-1.6, 1.6]) { const [x, z] = at(g * long + s); pen.box(x, 0, z, 0.5, 1.9, 0.5, '#c9c4b6').box(x, 1.9, z, 0.66, 0.14, 0.66, '#c9c4b6', 'B'); so.post(x, z, 0.32, 2, 'gatepost'); }
    });
  });
  const taken = []; const clear = (c, x, z, r) => !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r && (!t.c || overlap(t.c, c)));
  // Two places to sit under the trees, by the path.
  let far = 0;
  way.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = way[i]; const l = Math.hypot(x1 - x0, z1 - z0); const [dx, dz] = [(x1 - x0) / l, (z1 - z0) / l]; const yaw = Math.atan2(-dz, dx);
    for (let s = 1.6; s < l - 1.2; s += 3.1) {
      far += 1;
      if (far % 11 === 6) { const [x, z] = [x0 + dx * s - dz * 1.7, z0 + dz * s + dx * 1.7]; if (free(x, z, 0.8)) { put({ x, z, w: 2, d: 1 }, (blocks, so, vi, what) => { bench(blocks.at(x, z).on('solid'), so, what.sat ? [] : seats, 0, 0, yaw + Math.PI); what.sat = true; }); taken.push({ x, z, r: 1.4 }); } }
      for (const side of [-1, 1]) for (const o of [2.7, 6.1, 9.5, 12.9]) {
        if (roll() < 0.24 + o * 0.016) continue;
        const [x, z] = [x0 + dx * s - dz * side * o, z0 + dz * s + dx * side * o]; const what = { x, z, yaw: yaw + (side > 0 ? Math.PI : 0) + roll.range(-0.05, 0.05), w: roll.pick([1.7, 2.3, 2.6]), d: 2.3, seed: Math.floor(roll() * 1e5) };
        const c = corners(what, 0.32); if (!free(x, z, 1.6) || !clear(c, x, z, 1.7)) continue;
        put(what, place(resting)); taken.push({ x, z, r: 1.7, c });
      }
    }
  });
  for (let i = 0, n = 0; i < 700 && n < 30; i += 1) {
    const [x, z] = roll.within(poly); const type = roll.pick(['cypress', 'cypress', 'pine', 'round']); const r = type === 'round' ? 1.2 : 0.75;
    if (!free(x, z, 1) || solids.hit(x, z, r) || taken.some((t) => !t.c && Math.hypot(t.x - x, t.z - z) < r + t.r) || way.some(([a, b], k) => k && nearTo(x, z, way[k - 1], [a, b]) < r + 1.1)) continue;
    const h = roll.range(...{ cypress: [6, 9.5], pine: [6.5, 9], round: [6, 8] }[type]); const turn = roll() * 6; n += 1; taken.push({ x, z, r: r + 0.8 });
    put({ x, z, w: 3, d: 3 }, (blocks, so, vi) => standing(so, vi, x, z, tree(blocks.at(x, z, turn).on('solid'), type, h, 4100 + i), type, h));
  }
}
const nearTo = (x, z, [a, b], [c, d]) => { const [dx, dz] = [c - a, d - b]; const f = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a - dx * f, z - b - dz * f); };

/* Where Gegia Street begins: grass with a fence round it and one goal, which has the hoop
   for basketball on its crossbar; a crossing before its gate, with a sign on either side; and
   big trees on the corner. */
function playground(put, { blocks, streets, bench, seats }) {
  const [ground, corner, wall, over] = gegiaOpen(streets); const { w, d, yaw } = ground; const [hw, hd] = [w / 2, d / 2];
  let first = true; // the places to sit are known from the start, and are put down once
  put(ground, (b, solids) => {
    const [pen, near] = both(b, ground); const [PIPE, NET] = ['#e6e8e4', '#cfd3d0']; const at = -hw + 1.1;
    b.snow = 0.9; for (let i = 0; i < 6; i += 1) paved(b, pen, [-hw + (i * w) / 6, -hw + ((i + 1) * w) / 6], [-hd, hd], i % 2 ? '#7fb155' : '#74a64c', 0.018);
    paved(b, pen, [at + 0.2, at + 2.2], [-1.6, 1.6], '#a8946c', 0.022); // no grass where whoever keeps goal stands
    frontFence(pen, near, solids, -hw, hw - 2.2, hd, 'wall', PIPE); frontFence(pen, near, solids, hw - 0.7, hw, hd, 'wall', PIPE);
    frontFence(pen, near, solids, -hw, hw, -hd, 'panel', '#b7b0a2'); for (const u of [-hw, hw]) railFence(pen, solids, u, -hd, u, hd, '#8e8d86');
    for (const v of [-1.5, 1.5]) { pen.box(at, 0, v, 0.09, 2, 0.09, PIPE, 't'); solids.post(...pen.world(at, v), 0.09, 2, 'goal'); near.bar(at, v, at - 0.8, v, 1.2, 0.04, 0.04, NET).bar(at, v, at - 0.8, v, 0, 0.04, 0.04, NET); }
    pen.box(at, 2, 0, 0.09, 0.09, 3.09, PIPE, 'B').box(at, 2.09, 0, 0.09, 0.7, 0.09, PIPE).box(at + 0.06, 2.5, 0, 0.05, 0.95, 1.4, WHITE, 'B');
    for (let i = -3; i <= 3; i += 1) near.box(at - 0.4, 0.02, i * 0.48, 0.02, 1.6, 0.02, NET, ''); for (const y of [0.4, 0.8, 1.2, 1.6]) near.box(at - 0.4, y, 0, 0.02, 0.02, 3, NET);
    near.box(at + 0.1, 2.66, 0, 0.02, 0.4, 0.5, RED).drum(at + 0.36, 2.56, 0, 0.23, 0.23, 0.04, RED, 10, false);
    bench(pen, solids, first ? seats : [], 2.4, -hd + 0.6, 0); first = false;
  });
  put({ ...corner, w: 14, d: 8 }, (b, solids, views) => {
    const pen = b.at(corner.x, corner.z, corner.yaw).on('solid');
    for (const [i, [u, v, h]] of [[-4.6, 0.4, 7.4], [-0.6, -1.2, 8.6], [3.9, 0.2, 7.8]].entries()) { const [x, z] = pen.world(u, v); if (streets.gap(x, z) > 0.9 && !solids.hit(x, z, 0.5)) standing(solids, views, x, z, tree(b.at(x, z, i * 2).on('solid'), 'round', h, 4700 + i, { sprig: 'walnut' }), 'round', h); }
  });
  put({ ...wall, d: 2 }, (b, solids) => frontFence(...both(b, wall), solids, -wall.w / 2, wall.w / 2, wall.d / 2, 'stone', '#b0a79c'));
  put({ ...over, w: 6, d: 8 }, (b, solids) => {
    // Along the street, on the road; and the signs face whoever comes.
    const pen = b.at(over.x, over.z, over.yaw).on('solid'); const { half } = ROADS.street; const mid = VERGE + half;
    for (let i = 0; i < 7; i += 1) paved(b, pen, [-1.1, 1.1], [VERGE + 0.3 + i * 0.66, VERGE + 0.68 + i * 0.66], '#e9e7df', 0.056);
    for (const s of [-1, 1]) {
      const [u, v] = [s * 1.5, mid + s * (half + 0.42)]; pen.box(u, 0, v, 0.07, 2.6, 0.07, '#9aa0a3', 't'); solids.post(...pen.world(u, v), 0.07, 2.6, 'sign');
      const board = pen.from(u + s * 0.05, v, (s * Math.PI) / 2); board.box(0, 1.95, 0, 0.62, 0.62, 0.03, '#2f6fd0', 'B').tri([-0.24, 2.03, 0.02], [0.24, 2.03, 0.02], [0, 2.48, 0.02], WHITE).box(0, 2.08, 0.022, 0.07, 0.24, 0.01, '#23282b', 'B');
    }
  });
  // In the middle of it is where they play; and the way there is in at the gate, which is not wide.
  const at = blocks.at(ground.x, ground.z, yaw); const [x, z] = at.world(1.6, 0.8); return { x, z, ways: [[hw - 1.45, hd + 0.7], [hw - 1.45, hd - 0.9], [3.4, -0.6]].map((p) => at.world(...p)) };
}

/* -------------------------------------------------------------------- */
/* All of them                                                           */
/* -------------------------------------------------------------------- */

/** `say` is what tells the rest of the town where the door of each is. */
export function buildLandmarks({ yards, blocks, solids, views, streets, signs, seats, lamps, say, bench, flag, lampPost }) {
  const signed = (id, over = id) => ([y, z, w]) => signs.put(blocks.at(SITES[id].x, SITES[id].z, SITES[id].yaw).on('solid'), over, 0, y, z, w);
  for (const [id, build, sign] of [['school1', school, [3.0, 4.2 + 0.34, 3.4]], ['school2', school, [3.0, 1.4 + 0.34, 3.4]], ['hospital', hospital, [3.12, 4.5 + 3.64, 3.8]], ['police', police, [4.38, 3.3 + 0.5, 3.2]], ['petrol', petrol, [3.32, 2.3 + 0.3, 2.6]]]) {
    let first = true; const site = SITES[id];
    const made = yards.put(site, (b, so, vi, what) => { const got = build(b, so, vi, what, { bench, flag, seats: first ? seats : [] }); first = false; return got; });
    const pen = blocks.at(site.x, site.z, site.yaw).on('solid');
    signed(id)(sign); say(id, pen, site, made);
    for (const [u, v] of site.lights) lampPost(pen, solids, lamps, u, v);
    for (const [u, v, y] of site.tubes ?? []) { const [x, z] = pen.world(u, v); lamps.push({ x, z, y, r: 3.4 }); } // under a roof
    // And trees, where there is room for them.
    for (const [u, v, type, h] of site.trees) { const [x, z] = pen.world(u, v); if (!solids.hit(x, z, 1) && streets.gap(x, z) > 1) yards.put({ x, z, w: 3, d: 3 }, (b, so, vi) => standing(so, vi, x, z, tree(b.at(x, z, u).on('solid'), type, h, Math.round(4300 + u * 7 + v)), type, h)); }
  }
  graveyard(yards.put, { solids, streets, bench, seats });
  const pitch = playground(yards.put, { blocks, streets, bench, seats });
  /* What stands ready in front of two of them. They are cars as any other (traffic.js), and
     what makes them what they are is a band along the side and a light on the roof. */
  const vans = Object.values(SITES).filter((s) => s.stands).map((s) => {
    const { kind, at: [u, v], turn, bay, paint, band } = s.stands; const pen = blocks.at(s.x, s.z, s.yaw); const [x, z] = pen.world(u, v); const yaw = s.yaw + (turn * Math.PI) / 2; const [wide, high, back] = kind === 'van' ? [1.89, 2.13, -0.2] : [1.56, 1.42, -0.25];
    paved(blocks, pen, [bay[0], bay[1]], [bay[2], bay[3]], '#a9a393');
    yards.put({ x, z, w: 3, d: 5 }, (b) => { const own = b.at(x, z, yaw).on('solid'); own.box(0, kind === 'van' ? 0.92 : 0.7, back, wide, 0.13, 1.7, band, 'tB').box(0, high, back + (kind === 'van' ? 1.05 : 0.25), 0.8, 0.11, 0.2, '#2f6fd0'); });
    return { kind, x, z, yaw, paint };
  });
  // Where one turns in from the street, and nothing is to be put up.
  return { vans, pitch, ends: Object.values(SITES).flatMap((s) => (s.ends ?? []).map(([u, v, r]) => { const [x, z] = blocks.at(s.x, s.z, s.yaw).world(u, v); return { x, z, r }; })) };
}
