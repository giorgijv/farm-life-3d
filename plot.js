/* plot.js — the ground plan of number 7, St. Nino Street: numbers, and nothing
 * that draws.
 *
 * It is laid out as it was drawn by hand. From the street: a wall with a white
 * gate in it, and a yard of trees and roses. The house is on the left. Behind it
 * is a yard of hanging grapes, and that is the way into the farm. Beside the
 * grapes, straight up the drive from the gate, a large garage. Across the whole
 * of the back is the farm, where the vegetables are. And down the right-hand
 * side stands one long building in four parts: the toilet next to the farm, then
 * the pig, the cow, and the chickens nearest the street.
 *
 *      beds         | hay, maize crib             | sheep
 *      -------- in here --+--------+--- fence ----+------
 *      g r a p e s        | garage |  lane | toilet
 *                         |        |       | pig
 *                                          |
 *          house           drive           | cow
 *                                          |
 *                                          | chickens
 *      oak    y a r d :  trees and roses     palm
 *      ====| gate |=================================  wall
 *                 St. Nino Street
 *
 * The beds are behind the grapes and not behind the garage, because whoever
 * works there is looked at from behind: under vines there is room for that, and
 * in a wall there is none.
 *
 * Two frames. The plot's own: x along the street, to the right as the house is
 * looked at; z towards the street; nought in the middle. And the yard's, which
 * is the same with its nought in the middle of the beds, and is what scene.js
 * lays the farm out in.
 */
import { GROUND, flight } from './legs.js';
import { toWorld } from './khonimap.js';

/** Where it is, on the town's map, and which way it looks: a hundred metres down
    St. Nino Street from the main road, in life, on the right. */
const [X, Z] = toWorld([781.5, 1609.1]);
export const LOT = { x: X, z: Z, w: 26, d: 28, yaw: 1.307 };

const HW = LOT.w / 2;
const HD = LOT.d / 2;
const [COS, SIN] = [Math.cos(LOT.yaw), Math.sin(LOT.yaw)];
/** From the plot's own ground plan to the town's, and back. */
export const lotToTown = (x, z) => [LOT.x + x * COS + z * SIN, LOT.z - x * SIN + z * COS];
export const townToLot = (x, z) => [(x - LOT.x) * COS - (z - LOT.z) * SIN, (x - LOT.x) * SIN + (z - LOT.z) * COS];

/* The house by its outside walls, left, right, behind (`k`) and in front, from a
   nought of its own: its middle, before it was made larger. */
const NOUGHT = { x: -7.6, z: 3.3 };
const SIDE = { l: -4.4, r: 4.8, k: -3.8, f: 3.3 };
const MID = [(SIDE.l + SIDE.r) / 2, (SIDE.k + SIDE.f) / 2];

/** Where things stand in it. */
export const PLAN = {
  lotHalf: { w: HW, d: HD },
  wall: HD - 0.35, // the line of the wall on the street
  gate: { z: HD - 1.9, x0: -6, x1: -2.6 }, // set back, as the photograph has it
  wicket: { x0: -7.45, x1: -6 },
  /* Two floors: a half cellar, `down` under the ground and no more, and over it
     the one that is lived on, `low` above the ground. See HOUSE, below. */
  house: { x: NOUGHT.x + MID[0], z: NOUGHT.z + MID[1], w: SIDE.r - SIDE.l, d: SIDE.f - SIDE.k, low: 1.9, high: 2.85, down: 0.5 },
  door: 1.75, // along the front of the house, from its nought
  oak: { x: -10.7, z: 9.7, h: 9.4 },
  palm: { x: 6.9, z: 11.1, h: 8.6 },
  /* The grapes, over the whole of the yard behind the house. */
  grapes: { minX: -12.4, maxX: -3.9, minZ: -6.85, maxZ: -2.55, h: 2.35 },
  garage: { x: -0.1, z: -4.75, w: 6.6, d: 4.9 },
  /* The long building: its middle, its size, and where each of its parts ends,
     going from the farm towards the street. */
  long: { x: 9.7, z: -1.2, w: 6, d: 12, ends: { toilet: -5.4, pig: -2.6, cow: 1.5, chicken: 4.8 } },
  /* The farm is everything behind this line, and has one way in. */
  farm: { z: -7.2, in: { x0: -6.4, x1: -4.2 } },
  fold: { minX: 6.9, maxX: HW - 0.25, minZ: -HD + 0.25, maxZ: -7.45, gate: { z0: -10.1, z1: -9 } },
  crib: { x: 3.7, z: -12.2 },
  stacks: [{ x: -1.9, z: -12.3, r: 1.02, h: 2.9 }, { x: 0.7, z: -12.6, r: 0.92, h: 2.5 }],
  table: { x: -8.1, z: -4 },
  kennel: { x: 3.4, z: 12.2 },
  // The middle of the beds, which is the yard's own nought.
  yard: { x: -9.8, z: -11 },
  /* Where the car stands: up the drive, in front of the garage, with its nose to
     the gate; and the way from the one to the other. */
  drive: { x: 0.1, z: 2.4 },
  track: [[-4.3, 12.1], [-3.95, 10.6], [-2.8, 8.7], [-1.5, 7.1], [-0.6, 5.4], [-0.1, 3.4], [-0.1, -2.2]],
  /* The yard in front is full of trees and roses. What fruits, on the lawn, in no
     particular rows; the hazels along the wire; and the roses: bushes behind the
     wall, under the windows, down the side of the drive and round in a bed by
     themselves, two on stems, not before the cellar's door, and those that climb, with the way
     the wall they are on looks. */
  fruit: [
    ['apple', 2.6, 8.4, 3.9], ['cherry', 9.6, 7.1, 4.5], ['plum', 11.3, 10.3, 4.1],
    ['pear', 4.6, 5.9, 3.9], ['persimmon', 6.6, 7.9, 4.3], ['quince', 0.4, 11.9, 3.5],
    ['pomegranate', 5, 3.3, 3], ['peach', 4.6, 10.1, 3.4], ['fig', -12.1, -1.1, 3],
  ],
  hazel: [
    [11.9, 12.5, 3.5], [9.3, 12.4, 2.9], [12.1, 6, 3.3], [12, 8.3, 3.7],
    [-12.4, 5.1, 3.1], [-12.4, 1.2, 3.2], [-12.2, 12.2, 2.3],
  ],
  roses: [
    ['red', -1.2, 12.9, 1.65], ['white', -0.1, 12.95, 1.5], ['pink', 1, 12.9, 1.75], ['red', 2.05, 12.95, 1.55], ['gold', 4.8, 12.9, 1.65], ['red', 5.9, 12.95, 1.75], ['pink', 7.8, 12.9, 1.6],
    ['pink', -8.5, 12.9, 1.65], ['red', -9.6, 12.95, 1.5],
    ['white', -11.4, 7.2, 1.05], ['red', -10.5, 7.15, 1.15], ['pink', -9.6, 7.2, 1.05], ['red', -9.75, 8.15, 1.1], ['gold', -3.65, 7.1, 1],
    ['red', -1.8, 10.15, 1.05], ['pink', -1.05, 9.15, 1.1], ['white', -0.1, 8, 1], ['red', 0.9, 6.9, 1.1], ['gold', 1.5, 5.8, 1.05], ['pink', 1.8, 4.7, 1.1],
    ['red', 7.5, 5.45, 1.15], ['white', 8.6, 5.5, 1.05], ['pink', 10.8, 5.5, 1.15],
    // The round bed.
    ['white', 3, 2.1, 1.05], ['red', 3.75, 1.95, 1.2], ['pink', 3.6, 1.2, 1.1], ['gold', 2.75, 1.3, 1],
  ],
  standards: [['red', -9.2, 10.95, 1.5], ['white', -9.35, 9.05, 1.45]],
  /* And four beds along the left of the path that are dug and have nothing in them.
     What is bought in the flower shop goes there, and it is out after a week: a
     sort that has never heard of winter. */
  bought: { beds: [['red', -8.2, 11.35, 1.15], ['pink', -8.4, 10.4, 1.1], ['gold', -8.6, 9.45, 1.15], ['white', -8.7, 8.5, 1.1]], out: 7 },
  hive: { x: 9.7, z: 10.7, yaw: -Math.PI / 2 - 0.5 }, // for the bees, once there are any (hive.js): its door to the drive
  scarecrow: { x: -6.55, z: -12.6, yaw: 0.35 }, // at the far corner of the beds, for as long as there is one (scarecrow.js)
  climbers: [['pink', -2.72, 2.25, Math.PI / 2, 2.5], ['red', -11.9, 6.68, 0, 2.6], ['white', 8.2, 4.93, 0, 2.2]],
  // Where she stands of a morning: at the near end of the beds.
  morning: { x: -8.3, z: -7.95 },
};

/** The long table that there is one evening (feast.js): between two rows of the posts that hold the vines up, and as
    long to the one side of the middle one as to the other. */
export const LONG = { x: -9.45, z: -3.7, long: 4.4, deep: 1.25, top: 0.77, bench: 0.92 };

const { x: YX, z: YZ } = PLAN.yard;
/** From the plot's plan to the yard's, for a point and for a rectangle. */
export const inYard = ({ x, z, ...more }) => ({ ...more, x: x - YX, z: z - YZ });
export const areaInYard = ({ minX, maxX, minZ, maxZ, ...more }) => ({ ...more, minX: minX - YX, maxX: maxX - YX, minZ: minZ - YZ, maxZ: maxZ - YZ });

/* -------------------------------------------------------------------- */
/* Who lives where                                                       */
/* -------------------------------------------------------------------- */

const { long: L, fold: F, grapes: G } = PLAN;
/** The open side of the long building, and the wall at the back of it. */
const [front, back] = [L.x - L.w / 2, L.x + L.w / 2];

/** The floor each kind has, in the yard's plan. `manger` is how far along it
    there is one, with everybody's head to it. */
export const BAYS = {
  cow: areaInYard({ minX: front + 1.2, maxX: back - 1.5, minZ: L.ends.pig + 0.35, maxZ: L.ends.cow - 0.35, manger: back - 0.52 - YX }),
  pig: { ...areaInYard({ minX: front + 0.95, maxX: back - 0.95, minZ: L.ends.toilet + 0.55, maxZ: L.ends.pig - 0.45 }), trough: inYard({ x: front + 0.45, z: L.ends.toilet + 0.82 }) },
  chicken: areaInYard({ minX: front + 0.5, maxX: back - 1.35, minZ: L.ends.cow + 0.4, maxZ: L.ends.chicken - 0.65 }),
  sheep: areaInYard({ minX: F.minX + 0.6, maxX: F.maxX - 1, minZ: F.minZ + 0.6, maxZ: F.maxZ - 0.65, manger: F.maxX - 0.42 - YX }),
  dog: areaInYard({ minX: -1.4, maxX: 2.6, minZ: 10.4, maxZ: 11.5 }),
  cat: areaInYard({ minX: G.minX + 0.4, maxX: -9.3, minZ: G.minZ + 0.4, maxZ: G.maxZ - 0.3 }),
};

/** What opens by itself for whoever comes, away from them: a leaf hung at
    (x, z), `w` wide, lying along `yaw` when it is shut. In the plot's plan. */
export const LEAVES = [
  { id: 'farm', kind: 'pickets', x: PLAN.farm.in.x0 + 0.04, z: PLAN.farm.z, w: 1.04, h: 1.1, yaw: 0 },
  { id: 'farm', kind: 'pickets', x: PLAN.farm.in.x1 - 0.04, z: PLAN.farm.z, w: 1.04, h: 1.1, yaw: Math.PI },
  { id: 'sheep', kind: 'pickets', x: F.minX, z: F.gate.z1, w: 1.04, h: 1.1, yaw: Math.PI / 2 },
  { id: 'pig', kind: 'boards', x: front + 0.06, z: L.ends.pig - 0.22, w: 1.04, h: 0.95, yaw: Math.PI / 2 },
  { id: 'chicken', kind: 'wire', x: front + 0.06, z: L.ends.chicken - 0.4, w: 1.04, h: 1.75, yaw: Math.PI / 2 },
];
/** And who is let through where, on a line straight through the middle of it. */
export const WAYS_IN = Object.fromEntries(LEAVES.filter((l) => l.id !== 'farm').map((l) => [l.id, { x: l.x, z: l.z - l.w / 2 }]));
WAYS_IN.cow = { x: front, z: (L.ends.pig + L.ends.cow) / 2 };
WAYS_IN.farm = { x: (PLAN.farm.in.x0 + PLAN.farm.in.x1) / 2, z: PLAN.farm.z };

/* The house, as it was drawn by hand. Three rooms and two halls on the upper
   floor; a door in front and a door behind, both to the right. Seen from above,
   the street at the bottom:

        +--------------------------== door ==+
        |      :        hall behind          |
        |      :----------------- door ------|
        |   back room       |                |
        |                 door   long room   |
        |------------ door -|                |
        |   front room      |                |
        |      :----------------- door ------|
        |      :        hall in front        |
        +-----------------------== door =====+

   (The dotted ends of the halls have a door in them each.) The half cellar under
   it was the same to begin with, and was then drawn again, with nothing between
   the door behind and the room it opens into:

        +---- ( window ) ----+------== door ==+
        | cupboard    sink   :                |
        |                    :                |
        |      kitchen       |            tv  |
        | gas          fire )|   living       |
        |----------- door ---|   room    window
        |   the winter's     |                |
        |      store   :-------- door --------|
        |              :     hall in front    |
        +--------------------== door ==-------+

   In the house's own frame: `u` along the front of it, to the right as it is
   looked at, and `v` towards the street. */
const { low: LOW, down: DOWN } = PLAN.house;
const { l: HL, r: HR, k: HK, f: HF } = SIDE;
const DECK = 0.05; // what lies on the top of a stair
/* What is alike on both floors, which is all of it towards the street: the walls,
   and the parts between them. The wall between has a door on each, and never quite in the same place. */
const BETWEEN = { id: 'between', a: [HL, 0.2], b: [0.6, 0.2] };
const IN_FRONT = [
  { id: 'before', a: [-1.76, 1.85], b: [HR, 1.85], door: [3, 0.94] },
  { id: 'front hall', a: [-1.76, 1.85], b: [-1.76, HF], door: [0.62, 0.86] },
];
const TOWARDS = {
  'front hall': [[-1.76, HR, 1.85, HF]],
  front: [[HL, -1.76, 0.2, HF], [-1.76, 0.6, 0.2, 1.85]],
};
export const HOUSE = {
  nought: NOUGHT,
  side: SIDE,
  mid: MID,
  thick: 0.24, // the walls outside, and those inside
  inner: 0.12,
  up: LOW + DECK, // how high above the ground the upper floor is, and the lower
  down: -DOWN,
  /* The walls inside, floor by floor, by their middles: from, to, and the doorway
     in it, by how far along it its middle is from the first end and how wide. */
  walls: {
    up: [
      { id: 'back hall', a: [-1.76, HK], b: [-1.76, -1.85], door: [1.4, 0.86] },
      { id: 'behind', a: [-1.76, -1.85], b: [HR, -1.85], door: [4.2, 0.86] },
      { id: 'middle', a: [0.6, -1.85], b: [0.6, 1.85], door: [0.95, 0.94] },
      { ...BETWEEN, door: [3.65, 0.86] },
      ...IN_FRONT,
    ],
    low: [{ id: 'middle', a: [0.6, HK], b: [0.6, 1.85], door: [1.7, 0.94] }, { ...BETWEEN, door: [3.46, 0.86] }, ...IN_FRONT],
  },
  /* What each part of it is, by a piece or two of the plan: [u0, u1, v0, v1].
     Below, `long` is the living room, `back` the kitchen, `front` the store. */
  parts: {
    up: {
      'back hall': [[-1.76, HR, HK, -1.85]],
      long: [[0.6, HR, -1.85, 1.85]],
      back: [[HL, -1.76, HK, 0.2], [-1.76, 0.6, -1.85, 0.2]],
      ...TOWARDS,
    },
    low: { long: [[0.6, HR, HK, 1.85]], back: [[HL, 0.6, HK, 0.2]], ...TOWARDS },
  },
  /* The doors outside: which floor, where along that side of the house, which
     side (1 is the street's), how wide; and how far out one stands before it. */
  doors: {
    front: { floor: 'up', u: PLAN.door, side: 1, w: 1.1, off: 0.5 },
    back: { floor: 'up', u: 3.5, side: -1, w: 0.94, off: 0.48 },
    cellar: { floor: 'low', u: 0.15, side: 1, w: 0.94, off: 0.5 }, // each below the landing of the one above it
    under: { floor: 'low', u: 3.5, side: -1, w: 0.94, off: 0.48 },
  },
  /* The beds: on which floor, where one stands beside it, where the crown of her
     head is on the pillow, and which way she lies from there (nought: to the
     street). The first is her own, and what going home to bed means. */
  beds: [
    { id: 'hers', floor: 'up', by: [-2.4, 1.4], head: [-3.52, 0.52], turn: 0 },
    { id: 'window', floor: 'up', by: [-2.8, -2.2], head: [-3.7, -3.38], turn: 0 },
    { id: 'wall', floor: 'up', by: [-2.7, -1.12], head: [-3.98, -0.28], turn: Math.PI / 2 },
    { id: 'hall', floor: 'up', by: [0.15, -2.28], head: [-0.68, -3.1], turn: Math.PI / 2 },
  ],
  /* The windows upstairs, but for those in front. */
  panes: [['k', -2.9], ['k', -0.35], ['k', 1.2], ['l', -1.5], ['l', 1.5], ['r', -1.5], ['r', 1.5]],
  /* And of the half cellar, seen from outside and from in it: which side
     (`f` in front, `k` behind, `l` and `r` as one looks at the front), and where
     along it. The one in front is in the wall that is cut away. */
  slits: [['k', -2.19], ['l', 1.6], ['r', 1.1], ['f', -2.95]],
  /* The stairs outside. Each has a landing before its door, `deck` along the way
     down from it, and `n` rises of `run`. The one in front comes straight down
     towards the street; the one behind goes along the wall, to the left. */
  stairs: {
    front: { u: PLAN.door, w: 1.7, deck: 1.3, run: 0.26, n: 10 },
    back: { u0: 2.3, u1: 4.1, w: 1, run: 0.27, n: 10 },
  },
  /* The landings, each a balcony, wider than its stair: and under each of them half of
     one, two steps down in the open, out of which the door goes into the half cellar.
     All as [u0, u1, v0, v1]: the floor above; what is dug out below it, and the step
     down into that; and the edge one goes down from, and which way that is. */
  landings: { front: [-1.3, 2.95, HF, HF + 1.3], back: [2.3, 4.1, HK - 1, HK] },
  porches: {
    front: { door: 'cellar', area: [-1.3, 0.9, HF, HF + 1.3], step: [-0.1, 0.9, HF + 1.3, HF + 1.6], from: [0.4, HF + 1.6], way: [0, -1] },
    back: { door: 'under', area: [2.3, 4.1, HK - 1, HK], step: [4.1, 4.4, HK - 0.92, HK], from: [4.4, HK - 0.46], way: [-1, 0] },
  },
};
/** How far the stair in front comes out, and where the one behind ends. */
export const STAIR_OUT = HOUSE.stairs.front.deck + (HOUSE.stairs.front.n - 1) * HOUSE.stairs.front.run;
export const STAIR_END = HOUSE.stairs.back.u0 - (HOUSE.stairs.back.n - 1) * HOUSE.stairs.back.run;
const ALOFT = HOUSE.up - GROUND;
const [FRONT, BACK] = [HOUSE.stairs.front, HOUSE.stairs.back].map(({ n, run }) => flight(ALOFT, n, run)); // from where she walks up to the floor inside
/* From there to the half cellar's floor it is three steps, all alike: two of them
   outside, and the last over the sill. */
export const RISE = (GROUND + DOWN) / 3;
export const SUNK = 2 * RISE;
const DIP = flight(SUNK, 2, 0.3);
export const SILL = flight(RISE, 1, 0.3);
const within = ([a, b, c, d], u, v) => u >= a && u <= b && v >= c && v <= d;
/** Which of the two is under that, if there is one: there one can be as high as the
    upper floor or lower than the ground, and it takes a `high` to say. */
export const porchAt = (u, v) => Object.keys(HOUSE.porches).find((id) => within(HOUSE.porches[id].area, u, v)) ?? null;
/** Where one is out of it again: down the stair, or up the two steps. */
export const wayOut = (id, high) => {
  const { front, back } = HOUSE.stairs; const { from: [u, v], way: [a, b] } = HOUSE.porches[id];
  return high ? (id === 'front' ? [front.u, HF + STAIR_OUT + 0.5] : [STAIR_END - 0.5, HK - back.w / 2]) : [u - 0.45 * a, v - 0.45 * b];
};
/** The one that somebody is on who stands there, or a step away from: how far down along it, which way
    that goes, and what it is like (legs.js, `flight`). None where there is no stair. `low` is how far
    under the ground the foot of it is. */
export function stairBy(u, v, high = true) {
  const { front, back } = HOUSE.stairs;
  const id = porchAt(u, v);
  if (!id || !high) {
    for (const { area, step, from, way } of Object.values(HOUSE.porches)) {
      const s = (u - from[0]) * way[0] + (v - from[1]) * way[1];
      const [a, b] = [u - from[0] - s * way[0], v - from[1] - s * way[1]].map(Math.abs);
      if (within(area, u, v) || within(step, u, v) || (s > -0.9 && s < 0 && Math.max(a, b) < 0.5)) return { s, u: way[0], v: way[1], f: DIP, low: SUNK };
    }
  }
  if (Math.abs(u - front.u) < front.w / 2 && v > HF - 0.01 && v < HF + STAIR_OUT + 0.9) return { s: v - HF - front.deck, u: 0, v: 1, f: FRONT };
  if (v < HK + 0.01 && v > HK - back.w && u > STAIR_END - 0.9 && u < back.u1) return { s: back.u0 - u, u: -1, v: 0, f: BACK };
  return null;
}
/** And how far above the street they are there, or below it. */
export const stairAt = (u, v, high = true) => {
  const q = stairBy(u, v, high); if (q) return q.f.up(q.s) - (q.low ?? 0);
  return (high || !porchAt(u, v)) && Object.values(HOUSE.landings).some((l) => within(l, u, v)) ? ALOFT : 0;
};
/** From the house's own frame to the plot's, and to the town's. */
export const houseToTown = (u, v) => lotToTown(NOUGHT.x + u, NOUGHT.z + v);
export const townToHouse = (x, z) => { const [a, b] = townToLot(x, z); return [a - NOUGHT.x, b - NOUGHT.z]; };
/** Where the great tree has a bough, from its foot, `s` big: and it is cut back where it would hang into the
    way to the cellar's door or on to the balcony. */
export function cutBack(x, y, z, s) {
  const [near, low] = [s + 0.25, y - s * 0.8];
  if (low < 3.2) x = Math.min(x, 2.5 - near);
  if (low < 4.4 && x + near > 1.7) z = Math.max(z, near - 1.7);
  return [x, y, z];
}
/** What is dug out of the ground for the half cellar's doors, by its corners in the town, and `more` than that all round. */
export const pits = (more = 0) => Object.values(HOUSE.porches).flatMap(({ area, step }) => [area, step]).map(([a, b, c, d]) => [[a - more, c - more], [b + more, c - more], [b + more, d + more], [a - more, d + more]].map((p) => houseToTown(...p)));
/** Which way a stair of the house goes, in the town. */
export function facingTown(q) { if (q) { const [[a, b], [c, d]] = [houseToTown(q.u, q.v), houseToTown(0, 0)]; q.x = a - c; q.z = b - d; } return q; }
/** Where a door is, and where one stands outside and just inside it, in the house's frame. */
export function doorSteps(id) {
  const { floor, u, side, off } = HOUSE.doors[id];
  // In the cellar it is a step down first.
  const far = floor === 'low' ? 0.8 : 0.55;
  const wall = side > 0 ? HF : HK;
  return { at: [u, wall], out: [u, wall + side * off], in: [u, wall - side * far] };
}
