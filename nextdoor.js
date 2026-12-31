/* nextdoor.js — the four houses round number 7, which are always the same
 * people's.
 *
 * Who lives where was drawn by hand: across the street a soldier and his
 * family; beside them somebody who is never without a table and a bottle; next
 * door on the left somebody who mends cars; and on the right, a little way off, an
 * old lady by herself. What is theirs about a place is what is in the yard, so
 * that is what is made here, thing by thing, where any other house in the town
 * throws dice for it.
 *
 * Who they are, what they say and what they want is people's business
 * (neighbours.js) and not in here. The names are made up.
 */
import { KIND } from './blocks.js';
import { LONG, LOT, lotToTown } from './plot.js';
import { cottage, dice, frontFence, railFence, standing, tree, twoStorey, vines } from './khonihomes.js';
import { IRONWORK, ring, smallHouse, soldiers, zurabs } from './across.js';
import { dish, downpipe, dropAt, fitOut, gasPipe, gutter, tube, washing } from './fittings.js';
import { madeOf } from './surfaces.js';

const OLD = '#8b8f8c';
const RUBBER = '#26272a';
const CANVAS = '#7d8068';
const GLASS = '#3f6b4a';
const RUST = '#6f4335';
madeOf('iron', '#6d7378', '#c4502f', '#2f5f8a', RUST);
madeOf('cloth', CANVAS, '#f1ece0', '#b8433a');
madeOf('painted', RUBBER, GLASS, '#e8e4d8', '#7a1f24');
madeOf('concrete', '#a59d8f', '#8c887c');
madeOf('earth', '#b39f80');
madeOf('wood', '#7a5636', '#9a7148');

/* -------------------------------------------------------------------- */
/* Where they are                                                        */
/* -------------------------------------------------------------------- */

/* The number of each, its middle on number 7's own plan, how large it is, and which
   way it looks. And behind the four of them on this side of the street, where the
   next one is eighty metres off, what they grow. */
const HERE = [
  { id: 74, who: 'merab', at: [0.4, 28.5], w: 13.5, d: 13.2, turn: Math.PI },
  { id: 75, who: 'shalva', at: [-12.95, 30.73], w: 12, d: 18, turn: Math.PI },
  { id: 63, who: 'gela', at: [-22.6, 4.8], w: 19, d: 17.6, turn: 0 },
  { id: 5, who: 'zhuzhuna', at: [26.2, 4.6], w: 13.5, d: 18, turn: 0 },
];
const BEHIND = [
  { id: 90, grows: 'hazel', at: [0, -29.4], w: 26, d: 30 },
  { id: 91, grows: 'maize', at: [-22.6, -21], w: 18.6, d: 33 },
  { id: 92, grows: 'orchard', at: [26.2, -20.5], w: 17, d: 31 },
  { id: 93, grows: 'hay', at: [-3, -57], w: 32, d: 22 },
];
/* And where whoever has something against number 7 would look in over the fence. */
const NOSY = (([x, z]) => ({ x, z, yaw: LOT.yaw - 1.45, stand: { x, z } }))(lotToTown(14.15, 2.2));
const ROUND = [[-10, 8.8], [-10, 1.2], [-5.4, -4.6], [-2.4, -8.8], [9, -8.8]];

const placed = ({ at, turn = 0, ...more }) => { const [x, z] = lotToTown(...at); return { ...more, x, z, yaw: LOT.yaw + turn, street: 'NIN-Y', cls: 'street', shares: null }; };
/** The four of them, and what is behind; everybody else's is laid out round those. */
export const neighbours = () => HERE.map(placed);
export const behind = () => BEHIND.map(placed);

/* And at number 7 itself, for whoever of them has come over: in at the narrow
   gate, up the drive, under the grapes and out among the beds; and at the end of
   each row of them, to be of some use there. On its own plan. */
const IN = [[-6.72, 14.9], [-6.72, 12.1], [-4.95, 10.95], [-2.2, 7.8], [-1.9, 5], [-1.9, -0.9], [-2.2, -1.95], [-4.6, -1.95], [-5.2, -4.2], [-5.3, -7.2], [-5.6, -8.7]];
const toTown = (x, z) => (([a, b]) => ({ x: a, z: b }))(lotToTown(x, z));
/* The long table (feast.js): four a side, and one at each end. They come round it by
   the outside, and `beside` is whose seat they pass on the way to their own. */
const seated = () => {
  const E = [1.5, 0.65, -0.65, -1.5]; const { x, z, long, bench } = LONG;
  const seat = (u, v, turn, out, more) => ({ ...toTown(u, v), yaw: LOT.yaw + turn, how: 'sit', high: 0.45, stand: toTown(...out), shut: true, ...more });
  const row = (name, s, from) => E.map((e, i) => [`${name}${i}`, seat(x + e, z + s * bench, s > 0 ? Math.PI : 0, [x + e, z + s * (bench + 0.7)], { from: i ? null : from, beside: i ? `${name}${i - 1}` : null, guest: name === 'front' && !i })]);
  return Object.fromEntries([
    ...row('front', 1, 7), ...row('back', -1, 9),
    ['end', seat(x + long / 2 + 0.35, z, -Math.PI / 2, [x + long / 2 + 1.05, z], { from: 8 })],
    ['head', seat(x - long / 2 - 0.35, z, Math.PI / 2, [x - long / 2 - 0.35, z + 1.35], { from: null, beside: 'front3' })],
  ]);
};
const bed = (row) => { const p = toTown(-6.72, -13.25 + row * 1.5); return { ...p, yaw: LOT.yaw - Math.PI / 2, how: 'under', stand: p, beside: row ? `bed${row - 1}` : null }; };
export const VISITS = {
  way: IN.map(([x, z]) => toTown(x, z)),
  places: {
    ...Object.fromEntries([0, 1, 2, 3].map((row) => [`bed${row}`, bed(row)])),
    ...seated(),
    // Or no further than the gate: beside it, with something behind his back.
    gate: (() => { const p = toTown(-8.1, 15.3); return { ...p, yaw: LOT.yaw + Math.PI * 0.8, how: 'stand', stand: p, from: 0 }; })(),
  },
};

/* -------------------------------------------------------------------- */
/* Things that stand about                                                */
/* -------------------------------------------------------------------- */

const plain = (pen) => pen.made().of(1).tone(1);

/** The ground of a yard, or a path over it, by its corners. */
function ground(blocks, pen, ring, y, hex, ragged, snow = 0.85) {
  const c = ring.map(([x, z]) => pen.world(x, z));
  blocks.snow = snow;
  if (c.length === 4) blocks.flat('ground', ...c, y, hex);
  else blocks.fan('ground', c.reduce(([a, b], [x, z]) => [a + x / c.length, b + z / c.length], [0, 0]), c, y, hex);
  blocks.frayed('ground', c, y, hex, ragged);
}

/** Oil, where something stood and dripped. */
function spilt(blocks, pen, x, z, r) {
  const ring = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; const k = r * (0.62 + 0.3 * Math.sin(i * 2.7 + x * 5) + 0.18 * Math.sin(i * 5.1 + z)); return [x + Math.sin(a) * k, z + Math.cos(a) * k * 0.8]; });
  ground(blocks, pen, ring, 0.026, '#857d70', 0.3, 0.6);
}

function tyre(pen, x, y, z, { r = 0.31, wide = 0.2, flat = true, under = false } = {}) {
  const n = 11;
  const [a, b] = [r, r * 0.56];
  const at = (t, k, h) => (flat ? [x + Math.sin(t) * k, y + h, z + Math.cos(t) * k] : [x + Math.sin(t) * k, y + Math.cos(t) * k, z + h]);
  pen.made('painted');
  for (let i = 0; i < n; i += 1) {
    const [s, t] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
    const face = (p, q, u, v) => { if (flat) pen.quad(p, q, u, v, RUBBER); else pen.quad(q, p, v, u, RUBBER); };
    face(at(s, a, 0), at(t, a, 0), at(t, a, wide), at(s, a, wide));
    if (under) continue; // another on top of it
    face(at(s, a, wide), at(t, a, wide), at(t, b, wide), at(s, b, wide));
    face(at(t, b, 0), at(s, b, 0), at(s, b, wide), at(t, b, wide));
  }
  pen.made();
}

/** A big bottle in a basket, for wine: twenty litres of it. */
function demijohn(pen, x, y, z, k = 1) {
  pen.made('wood').drum(x, y, z, 0.15 * k, 0.19 * k, 0.26 * k, '#9a7148', 7);
  pen.made('painted').drum(x, y + 0.26 * k, z, 0.18 * k, 0.05 * k, 0.15 * k, GLASS, 7);
  pen.drum(x, y + 0.41 * k, z, 0.035 * k, 0.03 * k, 0.09 * k, GLASS, 5);
  plain(pen);
}
function barrel(pen, solids, x, z, lying = false) {
  if (lying) return;
  pen.made('wood').drum(x, 0, z, 0.25, 0.32, 0.4, '#7a5636', 9, false).drum(x, 0.4, z, 0.32, 0.25, 0.4, '#7a5636', 9);
  pen.made('iron');
  for (const y of [0.12, 0.62]) pen.drum(x, y, z, 0.292, 0.292, 0.045, OLD, 9, false);
  plain(pen);
  solids.post(...pen.world(x, z), 0.33, 0.8, 'barrel');
}
/** A drum of oil, with its two ribs. */
function oil(pen, solids, x, z, hex) {
  pen.drum(x, 0, z, 0.29, 0.29, 0.88, hex, 9);
  for (const y of [0.28, 0.58]) pen.drum(x, y, z, 0.305, 0.305, 0.03, hex, 9, false);
  solids.post(...pen.world(x, z), 0.31, 0.88, 'drum');
}
function chair(pen, solids, x, z, turn, hex = '#9a7148', file = true) {
  const p = pen.from(x, z, turn);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.box(a * 0.18, 0, b * 0.18, 0.04, b < 0 ? 0.9 : 0.44, 0.04, hex);
  p.box(0, 0.42, 0, 0.42, 0.04, 0.42, hex, 'B');
  p.box(0, 0.62, -0.18, 0.4, 0.07, 0.03, hex, 'B').box(0, 0.8, -0.18, 0.4, 0.08, 0.03, hex, 'B');
  if (file) solids.post(...p.world(0, 0), 0.24, 0.9, 'chair');
}

/** The gas along the front, as the rest of the street has it. */
function gas(blocks, pen, hw, z, hops, shares) {
  if (blocks.grained) gasPipe(pen, -hw, hw, z, 1.72, 2.5, hops, shares !== 'l', shares !== 'r', '#d8b548');
}

/** A house on its plot: built, filed, and with what is fixed to it. */
function put(blocks, solids, views, pen, near, make, x, z, o, seed, h = null) {
  const house = pen.from(x, z);
  const nearHouse = near.from(x, z);
  const built = make(house, nearHouse, solids, dice(seed), o);
  solids.box(...house.world(0, 0), o.w, o.d, pen.yaw, built.top, 'house');
  views.box(...house.world(0, 0), o.w + 1, o.d + 0.9, pen.yaw, built.top, 'house').y0 = built.built.eaves - 0.1;
  if (blocks.grained) fitOut(house, nearHouse, seed * 131 + 17, built.built);
  if (built.out > 0.4) {
    solids.box(...house.world(built.sx, o.d / 2 + built.out / 2), 1.1, built.out, pen.yaw, 1, 'stair');
    views.box(...house.world(built.sx, o.d / 2 + built.out / 2), 1.1, built.out, pen.yaw, Math.max(1.9, (built.built.floor ?? 1) + 0.95), 'stair').y0 = 0.8;
  }
  return { ...built, house, doorX: x + built.sx, foot: z + o.d / 2 + built.out, h };
}

/** What the rest of the town knows a home by: see buildPlot in khonihomes.js. And of the two that are lived
    in upstairs (across.js), what is climbed to be let in there; `more.door` is where their own go in, on the ground. */
function known(blocks, plot, pen, { house, pen: raised, built, top, doorX, foot, out, sx, door = sx, o, inside, climb }, gate, more) {
  const at = house ?? raised.from(built.body.x, built.body.z); const [gx, gz] = pen.world(...gate);
  const [dx, dz] = pen.world(...(more.door ?? [doorX, foot + 0.35]));
  const [kx, kz] = more.shut ? pen.world(gate[0] - 0.62, gate[1] + 0.2) : [dx, dz];
  const spot = ([x, z]) => ({ x, z }); const { w, d } = o ?? built;
  return {
    id: plot.id, who: plot.who, kind: o?.kind ?? 'brick', x: plot.x, z: plot.z, yaw: plot.yaw, w: plot.w, d: plot.d, street: plot.street,
    house: { x: at.x, z: at.z, w, d, yaw: plot.yaw, h: top },
    gate: { x: gx, z: gz }, // Through a door on the ground they can be seen to go; up a flight of steps they are not.
    door: { x: dx, z: dz, deep: more.deep ?? (o?.kind === 'cottage' ? out + 0.8 : 0) }, bench: null,
    // For whoever is let in: the house alone, its own front door, and where one stands to knock.
    room: { id: plot.who, x: at.x, z: at.z, ...(inside
      ? { yaw: plot.yaw + inside.turn, w: inside.w, d: inside.d, face: inside.face, door: spot(raised.world(...inside.door)), knock: spot(raised.world(...inside.knock)), up: inside.high }
      : { yaw: plot.yaw, w, d, face: built.wallFront, door: spot(house.world(door, built.wallFront + 0.5)), knock: { x: kx, z: kz }, up: 0 }) },
    climb: climb ?? null,
    ...(blocks.grained && { drop: (() => { const [x, y, z] = dropAt(built, 1); const [a, b] = (house ?? raised).world(x + built.body.x, z); return [a, y, b]; })() }),
    // Nobody but their own goes in and out of it, and this is how far it goes.
    often: 0, yard: (more.ring ?? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [(a * plot.w) / 2, (b * plot.d) / 2])).map(([x, z]) => pen.world(x, z)),
    cars: more.cars ?? [], lamps: more.lamps ?? [], places: more.places, shut: !!more.shut,
  };
}

/** Somewhere for one of them to be, in a yard: which way they face there, from
    the way the yard does; whether it is a seat, and how high; what they do there
    (`how`, see poseFor in people.js); where they get up to, if it is one; and
    whether anybody who comes by may have it (`guest`). */
function post(pen, x, z, turn = 0, { stand = null, ...more } = {}) {
  const [a, b] = pen.world(x, z);
  const [u, v] = stand ? pen.world(...stand) : [a, b];
  return { x: a, z: b, yaw: pen.yaw + turn, how: more.high ? 'sit' : 'stand', ...more, stand: { x: u, z: v } };
}

/** Grapes over a frame of iron, from corner to corner; or from the wall of the house, on the left. */
function arbour(blocks, pen, solids, views, x0, z0, x1, z1, h, seed, wall = false) {
  for (const x of wall ? [x1] : [x0, x1]) {
    for (let i = 0; i < 3; i += 1) {
      const z = z0 + ((z1 - z0) * i) / 2;
      pen.box(x, 0, z, 0.08, h, 0.08, OLD, 't');
      solids.post(...pen.world(x, z), 0.08, h, 'pergola');
    }
  }
  for (const x of [x0, (x0 + x1) / 2, x1]) pen.box(x, h, (z0 + z1) / 2, 0.05, 0.05, z1 - z0 + 0.4, OLD, 'B');
  for (let i = 0; i < 3; i += 1) pen.box((x0 + x1) / 2, h + 0.03, z0 + ((z1 - z0) * i) / 2, x1 - x0 + 0.4, 0.05, 0.05, OLD, 'B');
  views.box(...pen.world((x0 + x1) / 2, (z0 + z1) / 2), x1 - x0 + 0.6, z1 - z0 + 0.6, pen.yaw, h + 0.5, 'arbour').y0 = h - 0.1;
  if (pen.blocks.grove) { vines(pen, x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, h + 0.05, seed, true); return; }
  pen.of(KIND.leaf(0.4)).box((x0 + x1) / 2, h + 0.06, (z0 + z1) / 2, x1 - x0 + 0.4, 0.2, z1 - z0 + 0.4, '#73a04a', 'B').of(1);
}

/* -------------------------------------------------------------------- */
/* Across the street: Merab's, with a family in it                        */
/* -------------------------------------------------------------------- */

/** What is fixed to a house that is in two pieces: the gutters, and a pipe down where there is a corner for it. */
function drained(near, { eaves, half, front, back }, pipes) {
  gutter(near, -half, half, eaves + 0.075, front, 1); gutter(near, -half, half, eaves + 0.075, back, -1);
  for (const [x, wall, way] of pipes) downpipe(near, x, eaves + 0.075, way > 0 ? front : back, way, wall);
}

/** One leaf of a gate that a smith has made: bars, twice as many below as above so that no hen gets through,
    and rings along it. It is hung at the pen's own spot, and goes `w` along its x. */
function scrolled(pen, near, w, h, hex) {
  const s = Math.sign(w); const m = w / 2; const l = Math.abs(w); pen.made('iron'); near.made('iron');
  for (const x of [0, w]) pen.box(x + (x ? -s : s) * 0.025, 0.08, 0, 0.05, h - 0.08, 0.05, hex, ''); for (const [y, t] of [[0.1, 0.05], [0.66, 0.04], [h - 0.3, 0.035], [h - 0.05, 0.05]]) pen.box(m, y, 0, l, t, 0.045, hex, 'B');
  const n = Math.round(l / 0.15); for (let i = 1; i < 2 * n; i += 1) near.box((w * i) / n / 2, i % 2 ? 0.13 : 0.1, 0, 0.034, i % 2 ? 0.55 : h - 0.4, 0.034, hex, i % 2 ? 'B' : 'tB'); // a thinner one is gone from the picture before one is over the road
  const k = Math.round(l / 0.3); for (let i = 0; i < k; i += 1) ring(near, (w * (i + 0.5)) / k, h - 0.17, 0, 0.11, 'z', hex); for (let i = 0; i < k; i += 1) { ring(near, (w * (i + 0.5)) / k, 0.98 + (h - 1.5) / 2, 0, 0.1, 'z', hex); near.ball((w * (i + 0.5)) / k, h + 0.03, 0, 0.022, 0.07, 0.022, hex); }
  pen.made(); near.made();
}

/** The lid of a car's boot, up; what is under it, which is dark; and what is in that. Where the car is, and as it stands. */
function openBoot(pen, near, x, z, turn, hex) {
  const p = pen.from(x, z, turn); const [y, front, rear, w] = [0.885, -1.3, -1.9, 0.62];
  p.made('painted'); p.box(0, y - 0.03, (front + rear) / 2, 2 * w, 0.07, front - rear, '#1d1c1b', '');
  // Hinged at the front of it, and a little past upright. There is a hand's breadth of rim round it, and that is white inside too.
  const lid = [[-w, y + 0.02, front], [w, y + 0.02, front], [w, y + 0.6, front - 0.2], [-w, y + 0.6, front - 0.2]]; p.quad(...lid.map(([a, b, c]) => [a, b, c - 0.025]).reverse(), hex).quad(...lid, hex);
  p.quad([-w, y + 0.6, front - 0.225], [w, y + 0.6, front - 0.225], [w, y + 0.6, front - 0.2], [-w, y + 0.6, front - 0.2], hex); for (const s of [-1, 1]) tube(p, [s * 0.52, y, front - 0.05], [s * 0.52, y + 0.42, front - 0.16], 0.012, OLD, 4);
  // A sack of something, a box, and the end of a tool with a red handle: he has been to the bazaar, or he is going.
  const n = near.from(x, z, turn); n.made('cloth').ball(-0.3, y + 0.06, -1.6, 0.24, 0.13, 0.2, '#cdbb93', 0.12, 3); n.made('wood').box(0.24, y + 0.03, -1.62, 0.42, 0.16, 0.3, '#a07448'); for (let i = 0; i < 5; i += 1) n.made('leaf').ball(0.12 + (i % 3) * 0.12, y + 0.2, -1.68 + (i % 2) * 0.12, 0.06, 0.06, 0.06, i % 2 ? '#5f9147' : '#c94f4f', 0.1, i); plain(n);
  tube(n, [-0.05, y + 0.02, -1.86], [0.02, y + 0.1, -1.4], 0.016, '#b8433a', 5); plain(p);
}

/** An old wall of cement along the street, with a coping, and the wet up the bottom of it. */
function cement(pen, near, solids, xa, xb, z, h, hex) {
  const [m, l] = [(xa + xb) / 2, xb - xa]; pen.box(m, 0, z, l, h, 0.2, hex).box(m, h, z, l + 0.06, 0.08, 0.3, hex, 'B'); const n = Math.max(1, Math.round(l / 2.2));
  for (let i = 0; i <= n; i += 1) near.box(xa + (l * i) / n, 0, z, 0.26, h - 0.01, 0.26, hex, 't'); solids.wall(...pen.world(xa, z), ...pen.world(xb, z), 0.2, h);
}

/* Everything where it belongs: the yard is laid with slabs and swept, there are roses, and the boot of the
   car is open, because he has either just come or is just going. The swing, a ball and a small bicycle
   are not where they belong. */
function merabs(blocks, solids, views, plot) {
  const [hw, hd] = [plot.w / 2, plot.d / 2];
  const pen = blocks.at(plot.x, plot.z, plot.yaw).on('solid');
  const near = blocks.at(plot.x, plot.z, plot.yaw).on('near');
  ground(blocks, pen, [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]], 0.012, '#8fb761', 0.35);
  const home = soldiers(pen, near, solids, views, dice(7401)); const { built } = home;
  if (blocks.grained) { drained(home.near, built, [[built.body.x - built.w / 2 + 0.12, built.wallFront, 1], [built.body.x - built.w / 2 + 0.12, built.wallBack, -1], [built.body.x + built.w / 2 - 0.12, built.wallBack, -1]]); dish(home.near.from(built.body.x - built.w / 2, 0, -Math.PI / 2), 0.6, built.eaves - 0.7, 0.5, 0.36); }
  const back = smallHouse(pen, near, solids, views, dice(7402), { x: 4.75, z: -4.6, w: 3.4, d: 3.2 });

  // Slabs, as far as the grass on the right; and out through the gate, tar.
  const SLABS = '#b9af9c'; const [gl, gr, gx] = [0.9, 3.9, 3.05];
  ground(blocks, pen, [[-hw + 0.1, hd - 0.12], [4.15, hd - 0.12], [4.15, 1.4], [-hw + 0.1, 1.4]], 0.02, SLABS, 0.06, 0.6); ground(blocks, pen, [[1.95, 1.45], [4.15, 1.45], [6.3, -1.95], [1.95, -4.4]], 0.0204, SLABS, 0.1, 0.6);
  ground(blocks, pen, [[gl - 0.25, hd + 0.75], [gr + 0.25, hd + 0.75], [gr, hd - 0.15], [gl, hd - 0.15]], 0.024, '#8f8c84', 0.12, 0.5);

  /* The gate is white, and one half of it is open. It has been since Vato was old enough to swing on it. */
  const WHITE = '#f2ede0'; const WALL = '#8c887c'; const H = 1.62;
  for (const x of [gl - 0.14, gr + 0.14]) { pen.box(x, 0, hd, 0.26, 1.72, 0.26, WHITE).box(x, 1.72, hd, 0.36, 0.07, 0.36, '#c9c2b2', 'B'); solids.post(...pen.world(x, hd), 0.18, 1.72); }
  scrolled(pen.from(gl, hd), near.from(gl, hd), 1.48, H, WHITE); { const [a, b] = [pen, near].map((q) => q.from(gr, hd - 0.02, -1.42)); scrolled(a, b, -1.48, H, WHITE); }
  solids.wall(...pen.world(gl, hd), ...pen.world(gl + 1.48, hd), 0.12, 1.6, 'gates'); solids.wall(...pen.world(gr - 0.2, hd - 1.46), ...pen.world(gr, hd - 0.1), 0.1, 1.6, 'gates');
  cement(pen, near, solids, -hw, gl - 0.28, hd, 0.82, WALL); cement(pen, near, solids, gr + 0.28, hw, hd, 0.82, WALL);
  gas(blocks, pen, hw, hd + 0.17, [[gl - 0.3, gr + 0.3]], plot.shares);
  if (plot.shares !== 'l') railFence(pen, solids, -hw, hd, -hw, -hd, '#a99c84');
  if (plot.shares !== 'r') railFence(pen, solids, hw, hd, hw, -hd, '#a99c84');
  railFence(pen, solids, -hw, -hd, hw, -hd, '#a99c84');

  /* Along under the windows a bed with an edge of bricks to it: two round bushes, a pink one that is
     nearly a tree, and roses. */
  const [bx, bz, bw, bd] = [-1.95, 1.98, 3.9, 0.72];
  pen.made('soil').box(bx, 0, bz, bw, 0.13, bd, '#8c6a48'); pen.made('brick'); for (const s of [-1, 1]) pen.box(bx, 0, bz + (s * bd) / 2, bw + 0.1, 0.17, 0.1, '#a8553f'); for (const s of [-1, 1]) pen.box(bx + (s * bw) / 2, 0, bz, 0.1, 0.17, bd, '#a8553f');
  if (blocks.grove) for (const [how, x, h, sprig] of [['bush', -3.35, 1.4, 'oval'], ['bush', -0.55, 1.45, 'oval'], ['rose', -2.0, 1.6, 'rosepink'], ['rose', -2.75, 0.75, 'rosered'], ['rose', -1.25, 0.75, 'rosegold']]) blocks.grove.plant(how, pen.world(x, bz), { h, yaw: x, seed: 7405, sprig });
  else {
    pen.made('leaf').ball(-3.4, 0.72, bz, 0.36, 0.7, 0.34, '#4b7a45', 0.06, 2).ball(-0.5, 0.76, bz, 0.37, 0.74, 0.34, '#4b7a45', 0.06, 4).ball(-2.0, 0.82, bz, 0.42, 0.62, 0.34, '#5f9147', 0.25, 6).ball(-2.75, 0.33, bz + 0.1, 0.22, 0.2, 0.2, '#5c8a40', 0.3, 8).ball(-1.25, 0.33, bz + 0.08, 0.24, 0.2, 0.2, '#5c8a40', 0.3, 9);
    near.made('painted').of(KIND.blooms()); for (let i = 0; i < 26; i += 1) { const t = i * 2.4; const u = 0.5 + 0.5 * Math.sin(i * 1.7); near.ball(-2.0 + Math.cos(t) * 0.42, 0.66 + u * 0.72, bz + 0.12 + Math.abs(Math.sin(t)) * 0.24, 0.055, 0.05, 0.055, '#e58aa6', 0.2, i); }
    for (let i = 0; i < 12; i += 1) near.ball((i % 2 ? -2.75 : -1.25) + Math.cos(i * 2.1) * 0.17, 0.42 + (i % 3) * 0.05, bz + 0.12 + Math.sin(i * 2.1) * 0.13, 0.05, 0.045, 0.05, i % 2 ? '#c94f4f' : '#e3b23c', 0.2, i);
  }
  plain(near); plain(pen); solids.box(...pen.world(bx, bz), bw, bd, plot.yaw, 0.7, 'flowers');

  /* The car stands before the garage and along the house, away from the gate; its boot is the end that one comes to. */
  const car = [-4.2, 3.5]; const nose = -Math.PI / 2; openBoot(pen, near, ...car, nose, '#f1f0ea');

  // An arch of wire where the path goes through to the back, with something climbing up it that will be white in May.
  const AX = 2.47; for (const z of [-2.55, -2.1]) for (let i = 0; i < 8; i += 1) { const [a, b] = [i, i + 1].map((k) => (k / 8) * Math.PI); tube(pen, [AX - Math.cos(a) * 0.48, 1.6 + Math.sin(a) * 0.48, z], [AX - Math.cos(b) * 0.48, 1.6 + Math.sin(b) * 0.48, z], 0.02, WHITE, 4); }
  for (const x of [AX - 0.48, AX + 0.48]) for (const z of [-2.55, -2.1]) tube(pen, [x, 0, z], [x, 1.6, z], 0.02, WHITE, 4); solids.wall(...pen.world(AX - 0.48, -2.32), ...pen.world(AX + 0.48, -2.32), 0.1, 0.9, 'arch');
  scrolled(pen.from(AX - 0.45, -2.12), near.from(AX - 0.45, -2.12), 0.9, 0.95, WHITE); // and a gate in it, for the hens
  if (blocks.grove) vines(pen, AX - 0.55, -2.65, AX + 0.55, -2, 2.06, 7403, false); else pen.of(KIND.leaf(0.3)).box(AX, 2.04, -2.32, 1.1, 0.16, 0.6, '#5f9147', 'B').of(1);

  /* The swing: two legs at each end, a bar, two seats, one of them lower. Of square tube,
     which has wider sides than a round one: it is to be seen from the corner, and what
     is too thin to see is not drawn. */
  const sw = pen.from(5.45, 2.55, -Math.PI / 2 + 0.08);
  const IRON = '#2f5f8a';
  for (const s of [-1, 1]) for (const f of [-1, 1]) tube(sw, [s * 1.3, 0, f * 0.75], [s * 1.12, 2, 0], 0.05, IRON, 4);
  tube(sw, [-1.2, 2, 0], [1.2, 2, 0], 0.05, IRON, 4);
  for (const [x, y] of [[-0.55, 0.5], [0.55, 0.38]]) {
    for (const s of [-1, 1]) tube(sw, [x + s * 0.2, y, 0], [x + s * 0.2, 2, 0], 0.009, OLD, 4);
    sw.box(x, y - 0.02, 0, 0.46, 0.04, 0.2, x < 0 ? '#c94f4f' : '#e3b23c', 'B');
  }
  for (const s of [-1, 1]) solids.wall(...sw.world(s * 1.25, -0.7), ...sw.world(s * 1.25, 0.7), 0.1, 1.9, 'swing');
  // A ball, and a bicycle lying where somebody got off it.
  pen.made('painted').globe(0.1, 0.13, 4.7, 0.12, 0.12, 0.12, '#e8e4d8', { sides: 10, rings: 7 });
  plain(pen);
  const bike = near.from(-0.9, 5.55, 0.9);
  for (const x of [-0.36, 0.36]) {
    let was = null;
    for (let i = 0; i <= 14; i += 1) { const a = (i / 14) * Math.PI * 2; const p = [x + Math.sin(a) * 0.2, 0.05, Math.cos(a) * 0.2]; if (was) tube(bike, was, p, 0.014, RUBBER, 4); was = p; }
  }
  for (const [a, b] of [[[-0.36, 0.05, 0], [-0.08, 0.08, 0.26]], [[-0.08, 0.08, 0.26], [0.3, 0.08, 0.24]], [[0.3, 0.08, 0.24], [0.36, 0.05, 0]], [[-0.08, 0.08, 0.26], [0.02, 0.07, 0]], [[0.02, 0.07, 0], [0.3, 0.08, 0.24]], [[-0.36, 0.05, 0], [0.02, 0.07, 0]], [[0.3, 0.08, 0.24], [0.27, 0.1, 0.4]]]) tube(bike, a, b, 0.016, '#c4502f', 5);

  // The washing, down the side as far as the kitchen: a great deal of it is small, and one lot is green.
  const [wx, wz, long] = [6.2, -0.25, 1.35]; const line = pen.from(wx, wz, Math.PI / 2);
  for (const s of [-1, 1]) { line.box(s * long, 0, 0, 0.07, 1.75, 0.07, OLD); solids.post(...line.world(s * long, 0), 0.08, 1.7, 'line'); }
  const wet = near.from(wx, wz, Math.PI / 2);
  if (blocks.grained) washing(wet, -long + 0.05, long - 0.05, 1.68, 0, 743);
  else for (let i = 0; i < 4; i += 1) for (const f of ['f', 'k']) wet.panel(f, 0, 0, (f === 'f' ? 1 : -1) * (-0.95 + i * 0.62), 1.1, 0.42, 0.56, 0, ['#f4f4f0', '#c9574b', '#6c7350', '#e6c65a'][i]);

  for (const [x, z, kind, h] of [[5.9, 5.55, 'magnolia', 4.4], [2.5, -5.7, 'fruit', 3.3]]) standing(solids, views, ...pen.world(x, z), tree(pen.from(x, z, x), kind, h, 7400 + h * 10), kind, h);
  // The bench is of the same cement as the wall, and has been warmed by the same people for forty years.
  const seat = [-0.45, hd + 0.4]; pen.box(seat[0], 0, seat[1], 1.5, 0.37, 0.34, WALL, 't').box(seat[0], 0.37, seat[1], 1.62, 0.08, 0.42, '#a59d8f', 'B'); solids.box(...pen.world(...seat), 1.6, 0.4, plot.yaw, 0.45, 'bench');
  const [cx, cz] = pen.world(...car);
  return known(blocks, plot, pen, home, [gx, hd + 0.75], {
    ...back, cars: [{ kind: 'saloon', x: cx, z: cz, yaw: plot.yaw + nose, paint: '#f1f0ea' }],
    places: {
      gate: post(pen, 4.75, hd + 0.62, -0.35), path: post(pen, 0.6, 5.05, -0.4), boot: post(pen, -1.62, 3.5, -Math.PI / 2, { how: 'work' }),
      line: post(pen, wx - 0.55, wz + 0.3, 1.57, { how: 'hang' }), lawn: post(pen, 4.3, 4.55, 2.2),
      red: post(sw, -0.55, 0, 0, { high: 0.5, stand: [-0.55, 0.8] }), yellow: post(sw, 0.55, 0, 0, { high: 0.38, stand: [0.55, 0.8] }),
      // On the bench by the gate: hers is the end from which both ways can be seen.
      bench: post(pen, seat[0] - 0.34, hd + 0.46, 0, { high: 0.45, stand: [seat[0] - 0.34, hd + 1.18] }), beside: post(pen, seat[0] + 0.32, hd + 0.46, 0, { high: 0.45, guest: true, stand: [seat[0] + 0.32, hd + 1.18] }),
    },
  });
}

/* -------------------------------------------------------------------- */
/* Beside them: Zurab's, with the table                                   */
/* -------------------------------------------------------------------- */

/* Nobody gets by without being seen from the table: there is nothing along the front but
   bars. The gate is held open, for good, with a piece of somebody's car. (To the rest of
   the game he is `shalva`, which was his name before; every farm that has been saved knows him by it.) */
function shalvas(blocks, solids, views, plot) {
  const [hw, hd] = [plot.w / 2, plot.d / 2];
  const pen = blocks.at(plot.x, plot.z, plot.yaw).on('solid');
  const near = blocks.at(plot.x, plot.z, plot.yaw).on('near');
  ground(blocks, pen, [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]], 0.012, '#7dac54', 0.35);
  const home = zurabs(pen, near, solids, views, dice(7502)); const { built, hole } = home;
  if (blocks.grained) { drained(home.near, built, [[built.w / 2 - 0.12, built.wallFront, 1], [-built.w / 2 + 0.12, built.wallBack, -1]]); dish(home.near.from(built.w / 2, 0, Math.PI / 2), -0.1, built.eaves - 0.75, -0.5, 0.38); }

  // From the gate to the garage it is laid with cement, and there is a car on that which goes on Sundays; under the table it is trodden bare.
  const [gl, gr, gx] = [-1.1, 2.1, -0.32]; const T = { x: 3.56, z: -2.75, long: 4.6 };
  ground(blocks, pen, [[gl + 0.05, hd + 0.75], [gr - 0.05, hd + 0.75], [1.3, -2.2], [-1.35, -2.2]], 0.024, '#b7b0a2', 0.16, 0.6);
  ground(blocks, pen, [[1.35, -6.4], [1.4, 1.1], [5.9, 1.2], [5.9, -6.5]], 0.02, '#b39f80', 0.4, 0.7);
  const car = [1.32, 4.5];

  /* The gate: grey, of bars and rings, on two round posts. One half is shut, since there is the car behind it. The other
     has been open for years, and what holds it is round, of iron, with teeth. */
  const GREY = IRONWORK; const H = 1.75; pen.made('concrete');
  const posts = [-hw + 0.12, -3.5, gl - 0.16, gr + 0.16]; for (const x of posts) { pen.drum(x, 0, hd, 0.15, 0.15, 1.8, '#b9b3a6', 9, false).drum(x, 1.8, hd, 0.2, 0.05, 0.16, '#b9b3a6', 9); solids.post(...pen.world(x, hd), 0.17, 1.8); } pen.made();
  scrolled(pen.from(gr, hd), near.from(gr, hd), -1.58, H, GREY); { const [a, b] = [pen, near].map((q) => q.from(gl, hd - 0.03, 1.3)); scrolled(a, b, 1.58, H, GREY); }
  solids.wall(...pen.world(gr, hd), ...pen.world(gr - 1.58, hd), 0.12, 1.7, 'gates'); solids.wall(...pen.world(gl + 0.4, hd - 1.52), ...pen.world(gl, hd - 0.1), 0.1, 1.7, 'gates');
  const [px, pz] = [gl + 0.62, hd - 1.52]; pen.drum(px, 0, pz, 0.2, 0.2, 0.09, '#6d7378', 14).drum(px, 0.09, pz, 0.12, 0.1, 0.16, '#6d7378', 10);
  for (let i = 0; i < 14; i += 1) near.box(px + Math.sin(i * 0.449) * 0.21, 0.01, pz + Math.cos(i * 0.449) * 0.21, 0.05, 0.07, 0.05, '#6d7378');
  // To the left of it the same bars go on, over a foot of cement; to the right it is a wall of river stones, with brick at the end of it.
  for (const [a, b] of [[posts[0], posts[1]], [posts[1], posts[2]]]) { pen.box((a + b) / 2, 0, hd, b - a, 0.34, 0.2, '#b7b0a2'); scrolled(pen.from(a + 0.15, hd, 0, 0.26), near.from(a + 0.15, hd, 0, 0.26), b - a - 0.3, 1.42, GREY); }
  solids.wall(...pen.world(posts[0], hd), ...pen.world(posts[2], hd), 0.18, 1.6);
  { const [a, b] = [gr + 0.8, hw]; pen.made('rubble').box((a + b) / 2, 0, hd, b - a, 1.12, 0.34, '#b5aea0').made().box((a + b) / 2, 1.12, hd, b - a, 0.09, 0.46, '#8c887c', 'B'); pen.made('brick').box(a - 0.22, 0, hd, 0.46, 1.2, 0.4, '#a8553f').made().box(a - 0.22, 1.2, hd, 0.52, 0.07, 0.5, '#8c887c', 'B'); solids.wall(...pen.world(a - 0.45, hd), ...pen.world(b, hd), 0.36, 1.25); }
  // And before that the stones that were left over, or that the grass has not got round to yet.
  pen.made('rock'); [[2.75, 0.62, 0.24], [3.3, 0.5, 0.17], [4.3, 0.66, 0.28], [4.85, 0.52, 0.18], [5.5, 0.6, 0.22]].forEach(([x, z, r], i) => { pen.ball(x, r * 0.45, hd + z, r * 1.2, r * 0.75, r, i % 2 ? '#a5a196' : '#96938a', 0.28, i + 3); solids.post(...pen.world(x, hd + z), r, 0.3, 'rock'); }); pen.made();
  gas(blocks, pen, hw, hd + 0.24, [[gl - 0.35, gr + 0.35]], plot.shares);
  // Between him and next door sheets of green iron, which are the only thing here that he has ever painted.
  { const [a, b] = [pen, near].map((q) => q.from(-hw, 0, Math.PI / 2)); frontFence(a, b, solids, -hd + 0.1, hd - 0.1, 0, 'sheet', '#4f7a55'); }
  if (plot.shares !== 'r') railFence(pen, solids, hw, hd - 0.3, hw, -hd, '#8e8d86');
  railFence(pen, solids, -hw, -hd, hw, -hd, '#8e8d86');

  /* The table under the vines. */
  arbour(blocks, pen, solids, views, 1.36, -6.3, 5.86, 0.75, 2.45, 751, true);
  const top = 0.76;
  for (const z of [-1, 1]) for (const s of [-1, 1]) pen.box(T.x + s * 0.34, 0, T.z + z * (T.long / 2 - 0.3), 0.08, top - 0.05, 0.08, '#7a5636');
  pen.box(T.x, top - 0.05, T.z, 0.95, 0.05, T.long, '#9a7148', 'B');
  pen.made('cloth').box(T.x, top, T.z, 0.99, 0.008, T.long + 0.1, '#f1ece0');
  for (const s of ['l', 'r']) pen.from(T.x, T.z).panel(s, 0.99, T.long + 0.1, 0, top - 0.2, T.long + 0.1, 0.2, 0.004, '#f1ece0');
  plain(pen);
  solids.box(...pen.world(T.x, T.z), 1, T.long + 0.1, plot.yaw, 0.8, 'table');
  const seats = []; // four a side
  for (const s of [-1, 1]) {
    const x = T.x + s * 0.92;
    pen.box(x, 0.4, T.z, 0.3, 0.05, T.long - 0.4, '#9a7148', 'B');
    for (const e of [-1, 0, 1]) pen.box(x, 0, T.z + e * (T.long / 2 - 0.6), 0.24, 0.4, 0.08, '#7a5636', 't');
    solids.box(...pen.world(x, T.z), 0.3, T.long - 0.4, plot.yaw, 0.45, 'bench');
    for (const e of [-1.35, -0.45, 0.45, 1.35]) seats.push(post(pen, x, T.z + e, -s * (Math.PI / 2), { high: 0.45, guest: true, stand: [x + s * 0.6, T.z + e] }));
  }
  // His own, at the head of it, from where the street can be seen; and one that is always free.
  chair(pen, solids, T.x, T.z - T.long / 2 - 0.42, 0, '#7a5636');
  chair(pen, solids, T.x + 0.1, T.z + T.long / 2 + 0.5, Math.PI - 0.3, '#c0c4c4');
  // What is on it.
  const r = dice(752);
  for (let i = 0; i < 9; i += 1) {
    const z = T.z - T.long / 2 + 0.35 + i * 0.48;
    for (const s of [-1, 1]) {
      near.made('painted').drum(T.x + s * 0.33, top + 0.008, z + r.range(-0.04, 0.04), 0.07, 0.115, 0.016, '#e8e4d8', 8);
      near.drum(T.x + s * 0.17, top + 0.008, z + 0.12, 0.022, 0.032, 0.1, '#cfdcdc', 5, false);
    }
    const what = i % 4; const x = T.x + r.range(-0.06, 0.06);
    if (what === 0) { near.drum(x, top + 0.008, z, 0.036, 0.036, 0.2, i ? GLASS : '#d7e2e2', 6).drum(x, top + 0.208, z, 0.034, 0.013, 0.05, i ? GLASS : '#d7e2e2', 6).drum(x, top + 0.258, z, 0.013, 0.013, 0.05, i ? GLASS : '#d7e2e2', 5); }
    else if (what === 1) { near.made('soil').drum(x, top + 0.008, z, 0.06, 0.085, 0.11, '#8f4f33', 7, false).drum(x, top + 0.118, z, 0.085, 0.045, 0.07, '#8f4f33', 7, false).drum(x, top + 0.188, z, 0.045, 0.055, 0.04, '#8f4f33', 7); }
    else if (what === 2) { near.made('wood').drum(x, top + 0.008, z, 0.15, 0.15, 0.02, '#9a7148', 8); near.made('earth').ball(x, top + 0.06, z, 0.12, 0.045, 0.1, '#d9a050', 0.12, i); }
    else { near.made('painted'); for (let k = 0; k < 4; k += 1) near.ball(x + Math.sin(k * 1.6) * 0.06, top + 0.05, z + Math.cos(k * 1.6) * 0.06, 0.045, 0.04, 0.045, k % 3 ? '#c8372b' : '#5d8f3f', 0.05, k); }
  }
  plain(near);
  // A string of bulbs, from post to post under the leaves.
  const bulbs = [];
  for (const x of [1.6, 5.7]) for (let i = 0; i < 6; i += 1) bulbs.push([x, 2.2 - Math.sin((((i * 1.27) % 3.2) / 3.2) * Math.PI) * 0.12, -6 + i * 1.3]);
  for (const x of [1.6, 5.7]) { const p = bulbs.filter((b) => b[0] === x); for (let i = 1; i < p.length; i += 1) tube(near, [x, p[i - 1][1] + 0.07, p[i - 1][2]], [x, p[i][1] + 0.07, p[i][2]], 0.007, '#2b2d30', 3); }
  near.of(KIND.lamp()).made('painted');
  for (const b of bulbs) near.ball(...b, 0.045, 0.06, 0.045, '#ffe2a0');
  plain(near);

  /* What it comes out of. Barrels at the end of the table; under the stair big bottles on the way to being
     empty; and in the ground, under lids, the jars that it is made in. */
  barrel(pen, solids, 2.4, -7.75); barrel(pen, solids, 3.15, -7.85); barrel(pen, solids, 3.9, -7.75);
  [[-5.1, -1.8, 1], [-4.65, -1.95, 1.15], [-4.2, -1.75, 0.9], [-4.85, -1.45, 0.85]].forEach(([x, z, k]) => demijohn(pen, x, 0, z, k));
  for (const [x, z] of [[3.05, 2.3], [4.25, 2.15], [5.3, 2.5]]) {
    pen.made('concrete').drum(x, 0, z, 0.42, 0.38, 0.1, '#bdb7aa', 9).drum(x, 0.1, z, 0.27, 0.27, 0.06, '#8f8a7e', 8);
    plain(pen);
    solids.post(...pen.world(x, z), 0.42, 0.18, 'jar');
  }
  // The iron box the meat is done over.
  const spit = [-2.85, 3.5, 0.2]; const g = pen.from(...spit); const gn = near.from(...spit);
  for (const s of [-1, 1]) for (const f of [-1, 1]) g.box(s * 0.42, 0, f * 0.13, 0.035, 0.66, 0.035, '#5a5f66');
  g.box(0, 0.62, 0, 0.95, 0.18, 0.34, RUST, 'tB').box(0, 0.66, 0, 0.9, 0.06, 0.29, '#2b2826');
  for (let i = 0; i < 5; i += 1) { tube(gn, [-0.36 + i * 0.18, 0.82, -0.3], [-0.36 + i * 0.18, 0.82, 0.3], 0.006, OLD, 4); gn.made('soil').box(-0.36 + i * 0.18, 0.79, 0, 0.05, 0.05, 0.24, '#7b3f26', 'B').made(); }
  solids.box(...g.world(0, 0), 1, 0.4, g.yaw, 0.85, 'grill');

  // Two palms that his father planted, for a bet; and to the right of the gate what gives the shade.
  for (const [x, z, kind, h] of [[-4.6, 5.9, 'palm', 5.4], [-4.75, 1.9, 'palm', 4.6], [4.3, 5.6, 'round', 8.6]]) standing(solids, views, ...pen.world(x, z), tree(pen.from(x, z, x), kind, h, 7500 + h * 10), kind, h);
  const [lx, lz] = pen.world(T.x, T.z); const [cx, cz] = pen.world(...car);
  return known(blocks, plot, pen, home, [gx, hd + 0.75], {
    door: hole, deep: 0.9, lamps: [{ x: lx, z: lz, y: 2.2, r: 4.4, home: true }], cars: [{ kind: 'saloon', x: cx, z: cz, yaw: plot.yaw, paint: '#e9e6dc' }],
    places: {
      gate: post(pen, gl - 0.75, hd + 0.66, 0.3), grill: post(pen, -2.74, 4.15, Math.PI + 0.2, { how: 'work' }),
      head: post(pen, T.x, T.z - T.long / 2 - 0.4, 0, { high: 0.46, stand: [T.x + 0.2, T.z - T.long / 2 - 1.15] }),
      free: post(pen, T.x + 0.1, T.z + T.long / 2 + 0.48, Math.PI - 0.3, { high: 0.46, guest: true, stand: [T.x + 0.1, T.z + T.long / 2 + 1.15] }),
      ...Object.fromEntries(seats.map((s, i) => [`seat${i}`, s])),
    },
  });
}

/* -------------------------------------------------------------------- */
/* Next door: Gela's, with the cars                                       */
/* -------------------------------------------------------------------- */

/** A car nobody has seen for eleven years: what there is to see is the sheet. */
function covered(pen, solids, x, z, turn) {
  const p = pen.from(x, z, turn);
  p.made('cloth');
  // How it lies: along the middle, along the edge of the roof, and out at the ground.
  const S = [[-2.02, 0.7, 0.66, 0.66], [-1.94, 0.92, 0.88, 0.7], [-1.22, 0.97, 0.93, 0.74], [-0.92, 1.36, 1.3, 0.58], [-0.2, 1.47, 1.41, 0.58], [0.48, 1.41, 1.35, 0.58], [0.98, 0.98, 0.93, 0.74], [1.86, 0.88, 0.82, 0.71], [1.98, 0.62, 0.6, 0.66]];
  const ring = ([along, mid, edge, wide], i) => { const f = 0.85 + 0.045 * Math.sin(i * 2.3); return [[-f, 0.02], [-0.81, 0.6], [-wide, edge], [0, mid - 0.02 * (i % 2)], [wide, edge], [0.81, 0.6], [f + 0.02, 0.02]].map(([a, y]) => [a, Math.min(y, mid), along]); };
  const rings = S.map(ring);
  for (let i = 0; i < rings.length - 1; i += 1) for (let k = 0; k < 6; k += 1) p.tone(0.94 + 0.1 * Math.abs(Math.sin(i * 3.1 + k))).quad(rings[i + 1][k], rings[i + 1][k + 1], rings[i][k + 1], rings[i][k], CANVAS);
  const cap = (q, back) => { for (let k = 1; k < 6; k += 1) if (back) p.tri(q[0], q[k + 1], q[k], CANVAS); else p.tri(q[0], q[k], q[k + 1], CANVAS); };
  cap(rings[0], false); cap(rings.at(-1), true);
  plain(p);
  // A rope round it, and a brick on each corner.
  for (const s of [-1, 1]) for (const e of [-1, 1]) p.box(s * 0.98, 0, e * 1.6, 0.2, 0.1, 0.12, '#a8553f');
  solids.box(...p.world(0, 0), 1.9, 4.2, p.yaw, 1.4, 'covered');
}

/** What an engine comes out with: three legs, a chain, and the engine. */
function hoist(pen, near, solids, x, z) {
  const p = pen.from(x, z);
  for (let i = 0; i < 3; i += 1) { const a = i * 2.094 + 0.3; tube(p, [Math.sin(a) * 0.95, 0, Math.cos(a) * 0.95], [0, 2.35, 0], 0.04, '#6d7378', 6); solids.post(...p.world(Math.sin(a) * 0.85, Math.cos(a) * 0.85), 0.1, 2, 'hoist'); }
  tube(p, [0, 1.25, 0], [0, 2.3, 0], 0.016, OLD, 4);
  p.box(0, 0.72, 0, 0.36, 0.36, 0.56, '#4a4d50', 'B').box(0, 1.08, 0, 0.24, 0.14, 0.5, '#6d7378').box(0, 0.6, 0.04, 0.28, 0.12, 0.44, '#3a3c3f', 'B');
  const n = near.from(x, z);
  for (let i = 0; i < 4; i += 1) tube(n, [0.18, 1.02, -0.19 + i * 0.125], [0.3, 0.9, -0.19 + i * 0.125], 0.026, RUST, 6);
  solids.post(...p.world(0, 0), 0.36, 1.3, 'engine');
}

/* No fence to speak of: an open way in as wide as two cars, a tyre on the post,
   which is all the sign there is. Under a roof of tin, a car up on ramps. The
   ground is what forty years of oil have made of it. */
function gelas(blocks, solids, views, plot) {
  const pen = blocks.at(plot.x, plot.z, plot.yaw).on('solid');
  const near = blocks.at(plot.x, plot.z, plot.yaw).on('near');
  ground(blocks, pen, [ROUND[1], ROUND[2], ROUND[3], ROUND[4], [9, 0.4]], 0.012, '#86b45a', 0.35);
  ground(blocks, pen, [[-9.8, 0.2], [8.8, -0.6], [8.8, 8.9], [-9.8, 8.9]], 0.02, '#a59d8f', 0.45, 0.6);
  ground(blocks, pen, [[-3.4, 10.4], [3.4, 10.4], [3.6, 8.7], [-3.6, 8.7]], 0.022, '#a59d8f', 0.3, 0.6);
  for (const [x, z, r] of [[-1.2, 2.6, 0.7], [0.4, 5.6, 0.45], [3.1, 4.4, 0.6], [-3.6, 5.8, 0.5], [-6.2, 5.6, 0.55], [1.6, 7.8, 0.35]]) spilt(blocks, pen, x, z, r);
  const o = { kind: 'cottage', w: 7.6, d: 6, wall: '#d2dfc6', roof: '#a3a9ae', trim: '#f2ede0', sx: -0.8 };
  const home = put(blocks, solids, views, pen, near, cottage, 4.2, -4.3, o, 6303);

  const WIRE = '#8e8d86';
  for (let i = 0; i < ROUND.length - 1; i += 1) railFence(pen, solids, ...ROUND[i], ...ROUND[i + 1], WIRE);
  railFence(pen, solids, -10, 8.8, -3.9, 8.8, WIRE);
  railFence(pen, solids, 3.9, 8.8, 8.7, 8.8, WIRE);
  for (const s of [-1, 1]) { pen.box(s * 3.8, 0, 8.8, 0.24, 2.05, 0.24, '#bdb7aa'); solids.post(...pen.world(s * 3.8, 8.8), 0.17, 2.05); }
  // The two leaves of it, back against the fence since there were leaves.
  for (const s of [-1, 1]) pen.box(s * 4.95, 0.12, 8.62, 2.1, 1.5, 0.06, '#2f5f8a');
  tyre(pen, -3.8, 1.42, 8.93, { flat: false, wide: 0.17 });
  tyre(pen, 3.8, 0, 9.35, {}); tyre(pen, 3.78, 0.2, 9.38, {}); // and what there was no room for inside
  solids.post(...pen.world(3.8, 9.36), 0.33, 0.5, 'tyres');

  /* The shed: posts, a wall behind and one at the side, and tin over it that
     slopes to the back. */
  const [x0, x1, z0, z1] = [-9.5, -3.5, 0.3, 5.2];
  const roofAt = (z) => 2.35 + ((z - z0) / (z1 - z0)) * 0.5;
  for (const x of [x0 + 0.1, x1 - 0.1]) for (const z of [z0 + 0.1, z1 - 0.1]) { pen.box(x, 0, z, 0.13, roofAt(z), 0.13, '#7a5636', 't'); solids.post(...pen.world(x, z), 0.12, 2.4, 'post'); }
  pen.box((x0 + x1) / 2, 0.05, z0 + 0.05, x1 - x0, 2.3, 0.05, '#a3a9ae').box(x0 + 0.05, 0.05, (z0 + z1) / 2, 0.05, 2.3, z1 - z0, '#8f9a92');
  solids.wall(...pen.world(x0, z0), ...pen.world(x1, z0), 0.16, 2.3); solids.wall(...pen.world(x0, z0), ...pen.world(x0, z1), 0.16, 2.3);
  const [e, y0, y1] = [0.35, roofAt(z0 - 0.35), roofAt(z1 + 0.35)];
  pen.quad([x0 - e, y1 + 0.05, z1 + e], [x1 + e, y1 + 0.05, z1 + e], [x1 + e, y0 + 0.05, z0 - e], [x0 - e, y0 + 0.05, z0 - e], '#a3a9ae');
  pen.quad([x1 + e, y1, z1 + e], [x0 - e, y1, z1 + e], [x0 - e, y0, z0 - e], [x1 + e, y0, z0 - e], '#8f9a92');
  pen.box((x0 + x1) / 2, y1 - 0.06, z1 + e - 0.03, x1 - x0 + e * 2, 0.12, 0.05, '#7a5636', 'B');
  views.box(...pen.world((x0 + x1) / 2, (z0 + z1) / 2), x1 - x0 + 0.6, z1 - z0 + 0.6, plot.yaw, 3, 'shed').y0 = 2.2;
  views.box(...pen.world((x0 + x1) / 2, z0 + 0.05), x1 - x0, 0.1, plot.yaw, 2.4, 'shed'); views.box(...pen.world(x0 + 0.05, (z0 + z1) / 2), 0.1, z1 - z0, plot.yaw, 2.4, 'shed');

  // His bench, down the side of it: a vice, tins, and what came off something.
  pen.box(-8.95, 0.82, 2.6, 0.75, 0.07, 3.6, '#7a5636', 'B');
  for (const z of [1, 2.6, 4.2]) for (const x of [-9.2, -8.7]) pen.box(x, 0, z, 0.08, 0.82, 0.08, '#7a5636', 't');
  solids.box(...pen.world(-8.95, 2.6), 0.78, 3.6, plot.yaw, 0.9, 'workbench');
  pen.box(-8.85, 0.89, 4, 0.16, 0.13, 0.3, '#2f5f8a').box(-8.85, 1.02, 3.92, 0.2, 0.09, 0.07, '#6d7378').box(-8.85, 1.02, 4.09, 0.2, 0.09, 0.07, '#6d7378');
  pen.box(-9.05, 0.89, 1.5, 0.34, 0.26, 0.46, '#4a4d50').drum(-9, 1.15, 1.42, 0.09, 0.09, 0.08, '#6d7378', 9);
  [['#c4502f', 2.2], ['#d9b13a', 2.42], ['#2f5f8a', 2.62], ['#e8e4d8', 2.86]].forEach(([hex, z]) => near.made('painted').drum(-9.15, 0.89, z, 0.07, 0.07, 0.17, hex, 9));
  // Spanners on the wall over it, from the large to the small.
  for (let i = 0; i < 9; i += 1) { const l = 0.34 - i * 0.026; near.made('iron').from(-9.42, 0).box(0, 1.72 - l, 1.1 + i * 0.17, 0.012, l, 0.035 - i * 0.002, '#c0c4c4', 'B').box(0, 1.7, 1.1 + i * 0.17, 0.014, 0.06, 0.07 - i * 0.004, '#c0c4c4', 'B'); }
  plain(near);
  // His lamp, which hangs in the front of it.
  tube(near, [-6.4, 2.5, 4.6], [-6.4, 2.16, 4.6], 0.008, '#2b2d30', 4);
  near.made('painted').drum(-6.4, 2.08, 4.6, 0.15, 0.04, 0.1, '#35608a', 10).of(KIND.lamp()).ball(-6.4, 2.06, 4.6, 0.05, 0.05, 0.05, '#ffe9b0');
  plain(near);
  // The ramps, under the front wheels of what is on them.
  for (const s of [-1, 1]) {
    const [x, z] = [-6.05 + s * 0.66, 4.05];
    pen.box(x, 0, z, 0.26, 0.2, 0.5, '#c4502f').quad([x - 0.13, 0, z - 0.95], [x - 0.13, 0.2, z - 0.25], [x + 0.13, 0.2, z - 0.25], [x + 0.13, 0, z - 0.95], '#c4502f');
  }

  hoist(pen, near, solids, -1.5, 2.3);
  covered(pen, solids, 7.2, 3.1, 0.04);
  for (const [x, z, n] of [[-2.9, 6.9, 4], [-2.2, 7.3, 2], [8.1, 7.6, 5]]) {
    for (let i = 0; i < n; i += 1) tyre(pen, x + Math.sin(i * 5) * 0.03, i * 0.205, z + Math.cos(i * 7) * 0.03, { under: i < n - 1 });
    solids.post(...pen.world(x, z), 0.33, n * 0.2, 'tyres');
  }
  oil(pen, solids, -2.9, 0.5, '#2f5f8a'); oil(pen, solids, -2.2, 0.3, '#c4502f');
  // A door, a bonnet and a bumper, leaning on the side of the house till they are wanted.
  const leaning = pen.from(0.15, -3.2, -Math.PI / 2);
  leaning.quad([-1.6, 0.02, 0.3], [-0.6, 0.02, 0.3], [-0.6, 1.05, 0.06], [-1.6, 0.95, 0.06], '#7a1f24').quad([-0.4, 0.02, 0.34], [0.9, 0.02, 0.34], [0.86, 1.1, 0.06], [-0.36, 1.1, 0.06], '#e8e4d8');
  solids.box(...leaning.world(-0.35, 0.16), 2.6, 0.4, leaning.yaw, 1.1, 'doors');

  const car = (kind, x, z, turn, paint, more = {}) => { const [a, b] = pen.world(x, z); return { kind, x: a, z: b, yaw: plot.yaw + turn, paint, ...more }; };
  for (const [x, z, kind, h] of [[-0.9, -7, 'round', 5.6]]) standing(solids, views, ...pen.world(x, z), tree(pen.from(x, z, x), kind, h, 6300 + h * 10), kind, h);
  const [lx, lz] = pen.world(-6.4, 4.9);
  return known(blocks, plot, pen, { ...home, o }, [0.4, 9.6], {
    ring: [...ROUND, [9, 8.8]],
    cars: [car('saloon', -6.05, 2.75, 0, '#5f6a44', { pitch: 0.085 }), car('hatch', 3.4, 4.4, 0.22, '#6e7f95')],
    lamps: [{ x: lx, z: lz, y: 2.1, r: 4.6, home: true, works: true }],
    places: {
      gate: post(pen, 1.4, 9.3), bench: post(pen, -8.28, 3.2, -1.57, { how: 'work' }), under: post(pen, -6.05, 5.42, Math.PI, { how: 'under' }),
      hoist: post(pen, -0.86, 2.75, -2.2, { how: 'work' }), sheet: post(pen, 5.6, 3.4, 1.57),
    },
  });
}

/* -------------------------------------------------------------------- */
/* Over the side street: Zhuzhuna's, by herself                            */
/* -------------------------------------------------------------------- */

/* A fence that cannot be seen over, and a gate that is shut. Bars downstairs,
   shutters up; one of those is open, on the side of number 7. Not a leaf on the
   ground. On the balcony, a chair, and every ball that ever came over. */
function zhuzhunas(blocks, solids, views, plot) {
  const [hw, hd] = [plot.w / 2, plot.d / 2];
  const pen = blocks.at(plot.x, plot.z, plot.yaw).on('solid');
  const near = blocks.at(plot.x, plot.z, plot.yaw).on('near');
  ground(blocks, pen, [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]], 0.012, '#7dac54', 0.35);
  const o = { kind: 'twoStorey', w: 8.2, d: 6.8, wall: '#cfc6b4', lower: '#cfc6b4', roof: '#4f6152', trim: '#6b5a4a', side: -1 };
  const home = put(blocks, solids, views, pen, near, twoStorey, 0.5, -2.4, o, 503);
  const gx = home.doorX + 0.4;
  // Swept, all of it, to the fence.
  ground(blocks, pen, [[-hw + 0.3, 1.1], [hw - 0.3, 1.1], [hw - 0.3, hd - 0.15], [-hw + 0.3, hd - 0.15]], 0.02, '#c9bfa8', 0.12, 0.8);

  const TALL = 1.95;
  const sheet = (a, b) => {
    pen.box((a + b) / 2, 0.08, hd, b - a, TALL - 0.08, 0.05, RUST);
    for (let i = 0; i <= Math.round((b - a) / 2.2); i += 1) pen.box(a + ((b - a) * i) / Math.round((b - a) / 2.2), 0, hd - 0.06, 0.09, TALL + 0.05, 0.09, '#5a5f66');
    for (let x = a + 0.25; x < b - 0.1; x += 0.42) near.tone(0.85).panel('f', 0, hd * 2, x, 0.1, 0.06, TALL - 0.12, 0.035, RUST).tone(1);
  };
  sheet(-hw, gx - 0.75); sheet(gx + 0.75, hw);
  solids.wall(...pen.world(-hw, hd), ...pen.world(hw, hd), 0.16, TALL);
  views.box(...pen.world(0, hd), plot.w, 0.12, plot.yaw, TALL, 'fence');
  // Shut. A slot for letters, and a chain.
  for (const s of [-1, 1]) pen.box(gx + s * 0.82, 0, hd, 0.2, 2.15, 0.2, '#8a8f92');
  pen.box(gx, 0.06, hd + 0.02, 1.44, TALL - 0.02, 0.06, '#5d3529');
  near.made('iron').box(gx, 1.12, hd + 0.055, 0.3, 0.05, 0.014, '#2b2d30', 'B').box(gx + 0.55, 0.96, hd + 0.065, 0.09, 0.12, 0.035, '#c0a04a', 'B');
  plain(near);
  gas(blocks, pen, hw, hd + 0.14, [[gx - 1.05, gx + 1.05]], plot.shares);
  const WIRE = '#8e8d86';
  if (plot.shares !== 'l') railFence(pen, solids, -hw, hd, -hw, -hd, WIRE);
  if (plot.shares !== 'r') railFence(pen, solids, hw, hd, hw, -hd, WIRE);
  railFence(pen, solids, -hw, -hd, hw, -hd, WIRE);

  /* On the front of the house, by where twoStorey() puts its windows. */
  const [H, Hn] = [home.house, near.from(0.5, -2.4)];
  const wall = home.built.wallFront - 1.5 + 0.02;
  const doorAt = o.w * 0.12;
  for (let u = -o.w / 2 + 1; u <= o.w / 2 - 0.9; u += 1.95) {
    if (Math.abs(u - doorAt) > 1.15) {
      for (let i = -3; i <= 3; i += 1) tube(Hn, [u + i * 0.14, 0.78, wall + 0.1], [u + i * 0.14, 1.84, wall + 0.1], 0.011, '#2b2d30', 5);
      for (const y of [0.95, 1.65]) tube(Hn, [u - 0.48, y, wall + 0.1], [u + 0.48, y, wall + 0.1], 0.011, '#2b2d30', 5);
    }
    if (Math.abs(u + (o.w / 2 - 1.5)) > 1.15) {
      const open = u > o.w / 2 - 2.6; // the one she looks out of
      for (const s of [-1, 1]) H.box(u + s * (open ? 0.8 : 0.25), 3.08, wall + 0.05, 0.49, 1.24, 0.045, '#3f5a48', 'B');
    }
  }
  // Up there, a chair with a cushion on it, turned to the street.
  const chairPen = home.house.from(2.2, home.built.wallFront - 0.75, 0.5, 2.35);
  chair(chairPen, solids, 0, 0, 0, '#7a5636', false);
  chairPen.made('cloth').box(0, 0.46, 0, 0.38, 0.06, 0.38, '#b8433a');
  plain(chairPen);
  const balls = near.from(0.5, -2.4, 0, 2.35).made('painted');
  [[0.55, 0, '#e8e4d8'], [0.85, 0.12, '#c4502f'], [0.72, -0.2, '#2f5f8a'], [1.12, -0.06, '#e8e4d8'], [0.82, -0.02, '#d9b13a', 0.2]].forEach(([x, z, hex, y = 0]) => balls.globe(x, 0.12 + y, home.built.wallFront - 0.9 + z, 0.12, 0.12, 0.12, hex, { sides: 10, rings: 7 }));
  plain(balls);
  // The broom, by the door; and pots, in which nothing has been let grow out of line.
  tube(H, [doorAt + 0.85, 0.2, wall + 0.28], [doorAt + 0.75, 1.5, wall + 0.06], 0.016, '#9a7148', 5);
  H.made('wood').drum(doorAt + 0.86, 0.02, wall + 0.29, 0.13, 0.05, 0.32, '#c49a68', 7);
  plain(H);
  for (let i = 0; i < 5; i += 1) {
    const [x, z] = [gx + 1.6 + i * 0.62, hd - 0.75];
    pen.made('soil').drum(x, 0, z, 0.13, 0.17, 0.26, '#a8553f', 9);
    pen.made('leaf').ball(x, 0.4, z, 0.14, 0.17, 0.14, '#4b7a45', 0.08, 3); plain(pen);
  }
  solids.box(...pen.world(gx + 2.84, hd - 0.75), 2.9, 0.4, plot.yaw, 0.5, 'pots');
  // Wood for three winters, to the inch.
  pen.box(5.75, 0, -4.6, 0.8, 1.6, 4.4, '#a1794f').box(5.75, 1.6, -4.6, 1, 0.05, 4.7, '#a3a9ae', 'B');
  for (let i = 0; i < 60; i += 1) near.tone(i % 2 ? 0.8 : 1.1).from(5.75, -4.6).panel('l', 0.8, 0, -2.05 + (i % 12) * 0.37, 0.08 + Math.floor(i / 12) * 0.3, 0.3, 0.24, 0.015, '#c49a68');
  plain(near);
  solids.box(...pen.world(5.75, -4.6), 0.9, 4.5, plot.yaw, 1.6, 'woodpile');

  for (const [x, z, kind, h] of [[-5.6, 5.4, 'cypress', 6.6], [-5.7, 2.4, 'cypress', 6.1]]) standing(solids, views, ...pen.world(x, z), tree(pen.from(x, z, x), kind, h, 500 + h * 10), kind, h);
  /* Upstairs is not to be walked to by anybody: she comes out of the door up
     there, along the balcony, and that is all the way there is. */
  const deck = home.built.wallFront - 0.75;
  return known(blocks, plot, pen, { ...home, o }, [gx, hd + 0.7], {
    shut: true,
    places: {
      gate: post(pen, gx + 0.1, hd + 0.62, 0, { how: 'cross' }),
      balcony: { ...post(home.house, 2.2, deck, 0.5, { high: 0.5, stand: [1.5, deck + 0.25] }), up: 2.35, from: { ...post(home.house, -(o.w / 2 - 1.5), home.built.wallFront - 1.2) } },
      // By the side of number 7, where there is nothing to stop anybody looking in.
      fence: { ...post(pen, 0, 0, 0, { how: 'cross' }), ...NOSY },
    },
  });
}

const BUILD = { merab: merabs, shalva: shalvas, gela: gelas, zhuzhuna: zhuzhunas };
export const buildNextDoor = (blocks, solids, views, plot) => BUILD[plot.who](blocks, solids, views, plot);
