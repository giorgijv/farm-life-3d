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

/** Where it is, on the town's map, and which way it looks. */
export const LOT = { x: 32.6, z: 113.1, w: 26, d: 28, yaw: 1.307 };

const HW = LOT.w / 2;
const HD = LOT.d / 2;
const [COS, SIN] = [Math.cos(LOT.yaw), Math.sin(LOT.yaw)];
/** From the plot's own ground plan to the town's, and back. */
export const lotToTown = (x, z) => [LOT.x + x * COS + z * SIN, LOT.z - x * SIN + z * COS];
export const townToLot = (x, z) => [(x - LOT.x) * COS - (z - LOT.z) * SIN, (x - LOT.x) * SIN + (z - LOT.z) * COS];

/** Where things stand in it. */
export const PLAN = {
  lotHalf: { w: HW, d: HD },
  wall: HD - 0.35, // the line of the wall on the street
  gate: { z: HD - 1.9, x0: -6, x1: -2.6 }, // set back, as the photograph has it
  wicket: { x0: -7.45, x1: -6 },
  house: { x: -7.6, z: 2.8, w: 8.8, d: 6.6, low: 1.75, high: 2.85 },
  door: 1.75, // along the front of the house, from its middle
  oak: { x: -10.7, z: 9.7, h: 9.4 },
  palm: { x: 6.9, z: 11.1, h: 8.6 },
  /* The grapes, over the whole of the yard behind the house. */
  grapes: { minX: -12.4, maxX: -3.9, minZ: -6.85, maxZ: -2.3, h: 2.35 },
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
  track: [[-4.3, 12.1], [-4.15, 10.6], [-3.2, 8.7], [-1.7, 7.1], [-0.6, 5.4], [-0.1, 3.4], [-0.1, -2.2]],
  /* The yard in front is full of trees and roses. What fruits, on the lawn, in no
     particular rows; the hazels along the wire; and the roses: bushes behind the
     wall, under the windows, down the side of the drive and round in a bed by
     themselves, two on stems by the path, and those that climb, with the way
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
    ['white', -11.4, 6.7, 1.05], ['red', -10.3, 6.65, 1.15], ['pink', -9.2, 6.7, 1.05], ['red', -8.15, 6.65, 1.1], ['gold', -3.7, 6.6, 1],
    ['red', -1.9, 10.1, 1.05], ['pink', -1.1, 9.1, 1.1], ['white', -0.1, 8, 1], ['red', 0.9, 6.9, 1.1], ['gold', 1.5, 5.8, 1.05], ['pink', 1.8, 4.7, 1.1],
    ['red', 7.5, 5.45, 1.15], ['white', 8.6, 5.5, 1.05], ['pink', 10.8, 5.5, 1.15],
    // The round bed.
    ['white', 3, 2.1, 1.05], ['red', 3.75, 1.95, 1.2], ['pink', 3.6, 1.2, 1.1], ['gold', 2.75, 1.3, 1],
  ],
  standards: [['red', -7.25, 10.4, 1.5], ['white', -7.05, 9.2, 1.45]],
  climbers: [['pink', -3.12, 2.25, Math.PI / 2, 2.5], ['red', -11.9, 6.18, 0, 2.6], ['white', 8.2, 4.93, 0, 2.2]],
  // Where she stands of a morning: at the near end of the beds.
  morning: { x: -8.3, z: -7.95 },
};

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
