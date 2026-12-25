/* longhouse.js — the building down the right-hand side of the yard, in four
 * parts: the toilet next to the farm, then the pig, the cow, and the chickens
 * nearest the street. That is how it was drawn by hand (plot.js).
 *
 * One has to be able to see into it. The whole point of buying a cow is watching
 * it be there, from across the yard, so the side towards the yard has no wall: a
 * row of posts under the eave, with boards as high as a pig in front of the pig
 * and wire in front of the hens. The cows, who are tied to where the hay is,
 * have nothing in front of them at all. The toilet has a door (privy.js).
 *
 * What it is made of is what its neighbours in Khoni are: a low wall of stones
 * and lime, boards above that, and a roof of sheet iron that was painted red
 * once, like the one on the house.
 *
 * What goes back to scene.js is what garage.js gives it, so the scene treats both
 * the same: `walls` are the rectangles that stop her, `inside` the floor,
 * `shell` what is to be hidden and which way it faces, and `roof` comes off when
 * she is under it. Each of those is one mesh.
 */
import * as THREE from 'three';
import { KIND } from './blocks.js';
import { madeOf } from './surfaces.js';
import { made, planks, sheetRoof, footing, netting } from './farmyard.js';
import { PLAN } from './plot.js';

const { x: AX, z: AZ, w: W, d: D, ends } = PLAN.long;
const [HALF_W, HALF_D] = [W / 2, D / 2];
/** Thicker than boards are, because it is also what stops her. */
const WALL = 0.3;
const WALL_TOP = 2.45;
const HEIGHT = 3.75;
const FLOOR_Y = 0.08;
/* How far the roof reaches past the posts on the open side, which is what keeps
   the weather out. */
const OVERSAIL = 0.6;
/* Stones and lime to here: the height of a cow's back. */
const LOW = 1.15;

/** Where each part begins and ends, about the building's own middle. */
export const PARTS = (() => {
  const out = {}; let z = -HALF_D;
  for (const [kind, end] of Object.entries(ends)) { out[kind] = { minX: -HALF_W, maxX: HALF_W - WALL, minZ: z, maxZ: end - AZ }; z = end - AZ; }
  return out;
})();
/** The whole of the inside, from the line of the posts to the back wall. */
export const LONG_INSIDE = { minX: -HALF_W, maxX: HALF_W - WALL, minZ: -HALF_D + WALL, maxZ: HALF_D - WALL };
/** How far in the toilet goes; behind it is where the firewood is. */
export const TOILET_DEEP = 2.1;

const LIME = '#cfc5ae';
const POST = '#6b563d';
const RAIL = '#8a7452';
const FLOOR = '#7a6848';
const STRAW = ['#cfae55', '#dabd68', '#c39f48'];
madeOf('plaster', LIME);
madeOf('wood', POST, RAIL);
madeOf('earth', FLOOR);
madeOf('straw', STRAW, '#a99a56', '#b7a75c', '#9fa355', '#c4b266');
madeOf('iron', '#8f9498');

/** Straw thrown down over a rectangle, about `many` wisps of it. */
function litter(pen, roll, { minX, maxX, minZ, maxZ }, y, many) {
  for (let i = 0; i < many; i += 1) {
    const [x, z, a] = [roll.range(minX, maxX), roll.range(minZ, maxZ), roll() * Math.PI * 2];
    const [c, s] = [Math.cos(a) * 0.2, Math.sin(a) * 0.2];
    const p = [[x - c, y, z - s], [x + s * 0.12, y + 0.02, z - c * 0.12], [x + c, y, z + s]];
    const hex = roll.pick(STRAW);
    pen.tone(roll.range(0.85, 1.15)).tri(...p, hex).tri(p[2], p[1], p[0], hex);
  }
  pen.tone(1);
}

/** The long building at nought, its open side towards -x. */
export function buildLongHouse(material) {
  const root = new THREE.Group();
  root.name = 'longhouse';

  /* Stones, lime over them, and boards. The pen's +z is the outside. */
  const wall = (pen, roll, x0, x1) => {
    footing(pen, roll, x0, x1, 0.3, WALL + 0.06);
    const T = WALL - 0.04;
    for (const [z, a, b, tone] of [[T / 2, x0, x1, 1], [-T / 2, x1, x0, 0.8]]) pen.tone(tone).quad([a, 0.2, z], [b, 0.2, z], [b, LOW, z], [a, LOW, z], LIME);
    pen.tone(0.95).box((x0 + x1) / 2, LOW, 0, x1 - x0, 0.07, WALL + 0.04, POST, 'B').tone(1);
    planks(pen, roll, x0, x1, LOW + 0.06, WALL_TOP, WALL - 0.12, 0.3);
    pen.box((x0 + x1) / 2, WALL_TOP - 0.1, 0, x1 - x0, 0.12, WALL, POST, 'B');
    for (const x of [x0 + 0.08, x1 - 0.08]) pen.box(x, LOW, 0, 0.16, WALL_TOP - LOW, WALL - 0.02, POST, 't');
  };
  const back = made('long-back', material, 961, (pen, roll) => {
    const p = pen.from(HALF_W - WALL / 2, 0, Math.PI / 2);
    wall(p, roll, -HALF_D, HALF_D);
    // A post in it at every partition, and a slot under the eave to breathe by.
    for (const { maxZ } of Object.values(PARTS)) if (maxZ < HALF_D) p.box(-maxZ, LOW, 0, 0.12, WALL_TOP - LOW, WALL - 0.03, POST, 't');
    for (const kind of ['pig', 'cow', 'chicken']) {
      const u = -(PARTS[kind].minZ + PARTS[kind].maxZ) / 2;
      for (const s of [WALL / 2 - 0.05, -WALL / 2 + 0.05]) p.box(u, 1.72, s, 0.75, 0.3, 0.02, '#33404a');
      p.box(u, 1.68, 0, 0.85, 0.05, WALL + 0.02, POST, 'B').box(u, 2.02, 0, 0.85, 0.05, WALL + 0.02, POST, 'B');
    }
  });
  const gable = (name, s, seed) => made(name, material, seed, (pen, roll) => {
    wall(pen.from(-WALL / 2, s * (HALF_D - WALL / 2), s > 0 ? 0 : Math.PI), roll, -HALF_W + WALL / 2, HALF_W - WALL / 2);
  });
  const north = gable('long-north', -1, 962);
  const south = gable('long-south', 1, 963);

  /* The posts and the beam along the open side, what divides it, what is in
     front of the pig and the hens, and the floor. */
  const posts = [];
  const X = -HALF_W + 0.1; // the line of what is in front
  const { toilet: T, pig: P, cow: C, chicken: K } = PARTS;
  const fabric = made('long-fabric', material, 964, (pen, roll) => {
    pen.of(KIND.dry());
    pen.quad([-HALF_W - 0.3, FLOOR_Y, HALF_D], [HALF_W, FLOOR_Y, HALF_D], [HALF_W, FLOOR_Y, -HALF_D], [-HALF_W - 0.3, FLOOR_Y, -HALF_D], FLOOR);
    pen.tone(0.8).quad([-HALF_W - 0.3, 0, -HALF_D], [-HALF_W - 0.3, 0, HALF_D], [-HALF_W - 0.3, FLOOR_Y, HALF_D], [-HALF_W - 0.3, FLOOR_Y, -HALF_D], FLOOR).tone(1);
    for (const z of [-HALF_D + 0.16, T.maxZ, P.maxZ, C.maxZ, HALF_D - 0.16]) {
      posts.push([X, z]);
      pen.box(X, FLOOR_Y, z, 0.18, WALL_TOP - FLOOR_Y, 0.18, POST, 't');
      // A brace up to the beam, each side of it.
      for (const s of [-1, 1]) {
        if (Math.abs(z + s * 0.6) > HALF_D || (s < 0 && z === T.maxZ) || z < -HALF_D + 0.2) continue;
        const p = [[X - 0.04, WALL_TOP - 0.7, z], [X - 0.04, WALL_TOP - 0.57, z], [X - 0.04, WALL_TOP - 0.02, z + s * 0.56], [X - 0.04, WALL_TOP - 0.16, z + s * 0.56]];
        pen.quad(...p, POST).quad(...p.slice().reverse(), POST);
      }
    }
    pen.box(X, WALL_TOP - 0.16, 0, 0.2, 0.18, D, POST, 'B');

    // Along (x0..x1) at z, whichever of the two neighbours it is seen from.
    const across = (z) => pen.from(0, z);
    /* The toilet is a room: boards from the floor to the eave, all round. */
    planks(across(T.maxZ), roll, -HALF_W + 0.1, HALF_W - WALL, FLOOR_Y, WALL_TOP, 0.1, 0.28);
    planks(pen.from(-HALF_W + TOILET_DEEP, (T.minZ + T.maxZ) / 2 + 0.12, -Math.PI / 2), roll, -(T.maxZ - T.minZ) / 2 + 0.15, (T.maxZ - T.minZ) / 2 - 0.15, FLOOR_Y, WALL_TOP, 0.08, 0.26);
    const face = pen.from(X, (T.minZ + T.maxZ) / 2, -Math.PI / 2);
    const [half, door, high] = [(T.maxZ - T.minZ) / 2, 0.43, 1.98];
    planks(face, roll, -half + 0.1, -door, FLOOR_Y, WALL_TOP - 0.1, 0.1, 0.26);
    planks(face, roll, door, half - 0.05, FLOOR_Y, WALL_TOP - 0.1, 0.1, 0.26);
    planks(face, roll, -door, door, high, WALL_TOP - 0.1, 0.1, 0.26);
    for (const s of [-1, 1]) face.box(s * door, FLOOR_Y, 0, 0.09, high, 0.15, POST);
    face.box(0, high - 0.03, 0, door * 2 + 0.2, 0.1, 0.16, POST, 'B');
    /* Its door is not here, because it opens (privy.js). Inside there is a seat
       with its lid down, boxed in from wall to wall, and paper on a nail. */
    const seat = pen.from(-HALF_W + TOILET_DEEP - 0.34, (T.minZ + T.maxZ) / 2 + 0.12, -Math.PI / 2);
    const across2 = T.maxZ - T.minZ - 0.3;
    seat.box(0, FLOOR_Y, 0, across2, 0.42, 0.56, '#94795a').box(0, FLOOR_Y + 0.42, 0.01, across2, 0.04, 0.6, RAIL);
    seat.drum(0, FLOOR_Y + 0.46, 0, 0.21, 0.21, 0.035, '#b9a27c', 14, true).box(0, FLOOR_Y + 0.495, 0.02, 0.05, 0.05, 0.05, POST);
    seat.box(-across2 / 2 + 0.03, FLOOR_Y + 0.78, 0.2, 0.05, 0.14, 0.12, '#e9e4d6');

    /* Between the pig and the cow a wall she can look over, and so can they. */
    for (const z of [P.maxZ, C.maxZ]) {
      const p = across(z);
      planks(p, roll, -HALF_W + 0.1, HALF_W - WALL, FLOOR_Y, LOW, 0.1, 0.28);
      p.box((-WALL + 0.1) / 2, LOW - 0.02, 0, W - WALL - 0.1, 0.08, 0.16, RAIL, 'B');
      p.box(-0.3, FLOOR_Y, 0, 0.13, WALL_TOP + 0.6, 0.13, POST, 't');
      posts.push([-0.3, z]);
    }
    netting(across(C.maxZ), -HALF_W + 0.1, HALF_W - WALL, LOW + 0.06, WALL_TOP - 0.12);

    /* In front of the pig: boards, with a gate in them that is not here (it
       opens). In front of the hens: a board along the foot, and wire. */
    const { gap, stub } = frontOf(P);
    for (const [a, b] of [[P.minZ, gap], [stub, P.maxZ]]) {
      const p = pen.from(X, (a + b) / 2, -Math.PI / 2);
      for (const y of [0.12, 0.4, 0.68]) p.tone(roll.range(0.88, 1.08)).box(0, y, 0, b - a, 0.22, 0.06, roll.pick([RAIL, '#7d6748', '#94795a']), 'B');
      p.tone(1);
    }
    for (const z of [gap, stub]) pen.box(X, FLOOR_Y, z, 0.12, 1.02, 0.12, POST);
    const hens = frontOf(K);
    for (const [a, b] of [[K.minZ, hens.gap], [hens.stub, K.maxZ]]) {
      const p = pen.from(X, (a + b) / 2, -Math.PI / 2);
      p.box(0, FLOOR_Y, 0, b - a, 0.3, 0.06, RAIL, 'B');
      netting(p, -(b - a) / 2, (b - a) / 2, 0.36, WALL_TOP - 0.16);
    }
    for (const z of [hens.gap, hens.stub]) { pen.box(X, FLOOR_Y, z, 0.1, WALL_TOP - FLOOR_Y - 0.1, 0.1, POST, 't'); posts.push([X, z]); }
    netting(pen.from(X, (hens.gap + hens.stub) / 2, -Math.PI / 2), -(hens.stub - hens.gap) / 2, (hens.stub - hens.gap) / 2, 1.86, WALL_TOP - 0.16);

    /* For the hens: boxes to lay in along the back, with straw in, two rows of
       them; two poles to sleep on in front of those; and a dish of water. */
    const [n, bw] = [5, 0.52];
    const wide = n * bw;
    const mid = (K.minZ + K.maxZ - 0.1) / 2;
    for (const y of [0.42, 0.98]) {
      const b = pen.from(HALF_W - WALL - 0.26, mid, -Math.PI / 2, y);
      b.box(0, 0, 0, wide, 0.04, 0.5, RAIL, 'B').box(0, 0.46, 0, wide, 0.04, 0.54, RAIL, 'B').box(0, 0.04, 0.24, wide, 0.12, 0.03, RAIL);
      for (let i = 0; i <= n; i += 1) b.box(-wide / 2 + i * bw, 0.04, 0, 0.04, 0.42, 0.5, '#7d6748');
      for (let i = 0; i < n; i += 1) b.ball(-wide / 2 + (i + 0.5) * bw, 0.08, 0.02, 0.21, 0.06, 0.2, roll.pick(STRAW), 0.3, i + y * 9);
    }
    for (const [x, y] of [[HALF_W - 1.15, 0.62], [HALF_W - 0.95, 1.25]]) {
      pen.box(x, y, mid, 0.06, 0.06, K.maxZ - K.minZ - 0.6, '#9a7a50', 'B');
    }
    for (const z of [K.minZ + 0.32, K.maxZ - 0.5]) pen.box(HALF_W - 1.05, FLOOR_Y, z, 0.07, 1.3, 0.07, POST);
    pen.drum(-HALF_W + 1.15, FLOOR_Y, K.minZ + 0.55, 0.19, 0.22, 0.09, '#8f9498', 10, true);
    litter(pen, roll, { minX: -HALF_W + 0.4, maxX: HALF_W - 0.9, minZ: K.minZ + 0.2, maxZ: K.maxZ - 0.5 }, FLOOR_Y + 0.015, 60);
    // The pig's trough, inside its boards.
    const t = pen.from(-HALF_W + 0.45, (P.minZ + gap) / 2 + 0.05, -Math.PI / 2);
    t.box(0, FLOOR_Y, 0, 1.15, 0.2, 0.34, '#8a7452', 't').quad([-0.55, 0.22, 0.15], [0.55, 0.22, 0.15], [0.55, 0.22, -0.15], [-0.55, 0.22, -0.15], '#6f6248');
  });

  const roof = new THREE.Group();
  roof.name = 'long-roof';
  roof.add(made('long-sheets', material, 965, (pen, roll) => {
    const eaves = WALL_TOP - 0.1;
    sheetRoof(pen, roll, { left: -HALF_W - OVERSAIL, right: HALF_W + 0.25, eaves, top: HEIGHT, z0: -HALF_D - 0.25, z1: HALF_D + 0.25 });
    const line = (x) => HEIGHT - 0.07 - (x < 0 ? -x / (HALF_W + OVERSAIL) : x / (HALF_W + 0.25)) * (HEIGHT - eaves);
    planks(pen.from(0, HALF_D - WALL / 2), roll, -HALF_W, HALF_W, WALL_TOP, line, 0.12, 0.3);
    planks(pen.from(0, -HALF_D + WALL / 2, Math.PI), roll, -HALF_W, HALF_W, WALL_TOP, (x) => line(-x), 0.12, 0.3);
  }));

  /* What the money buys: straw under the cow and the pig, and hay in front of
     her. The building is there before that, swept and empty. */
  const bedding = made('long-bedding', material, 966, (pen, roll) => {
    pen.of(KIND.dry());
    for (const [{ minZ, maxZ }, x0, x1] of [[C, -HALF_W + 1.0, HALF_W - WALL - 0.45], [P, -HALF_W + 1.9, HALF_W - WALL - 0.15]]) {
      const [a, b] = [minZ + 0.25, maxZ - 0.25];
      pen.box((x0 + x1) / 2, FLOOR_Y, (a + b) / 2, x1 - x0, 0.05, b - a, STRAW[0]);
      litter(pen, roll, { minX: x0, maxX: x1, minZ: a, maxZ: b }, FLOOR_Y + 0.065, 70);
    }
    const l = C.maxZ - C.minZ - 0.5;
    const m = pen.from(HALF_W - WALL - 0.22, (C.minZ + C.maxZ) / 2, -Math.PI / 2);
    m.box(0, FLOOR_Y + 0.12, 0, l, 0.36, 0.38, RAIL, 'tB');
    m.quad([-l / 2, 0.5, 0.19], [l / 2, 0.5, 0.19], [l / 2, 0.5, -0.19], [-l / 2, 0.5, -0.19], '#a99a56');
    for (let i = 0; i < 13; i += 1) m.ball(-l / 2 + (l * (i + 0.5)) / 13, 0.52, roll.range(-0.06, 0.06), l / 24, 0.08, 0.17, roll.pick(['#b7a75c', '#9fa355', '#c4b266']), 0.3, i);
  });

  root.add(fabric, back, north, south, roof, bedding);

  const [pg, kg] = [frontOf(P), frontOf(K)];
  const line = (a, b, h) => ({ minX: X - 0.05, maxX: X + 0.05, minZ: a, maxZ: b, h });
  return {
    object: root,
    walls: [
      { minX: HALF_W - WALL, maxX: HALF_W, minZ: -HALF_D, maxZ: HALF_D },
      { minX: -HALF_W, maxX: HALF_W, minZ: -HALF_D, maxZ: -HALF_D + WALL },
      { minX: -HALF_W, maxX: HALF_W, minZ: HALF_D - WALL, maxZ: HALF_D },
      // Round the toilet, and what is behind it.
      { minX: -HALF_W, maxX: HALF_W, minZ: T.maxZ - 0.06, maxZ: T.maxZ + 0.06 },
      line(T.minZ, T.maxZ, WALL_TOP),
      // What can be seen over.
      ...[P.maxZ, C.maxZ].map((z) => ({ minX: -HALF_W, maxX: HALF_W, minZ: z - 0.06, maxZ: z + 0.06, h: LOW })),
      line(P.minZ, pg.gap, 1), line(pg.stub, P.maxZ, 1),
      // And through.
      line(K.minZ, kg.gap, 1.2), line(kg.stub, K.maxZ, 1.2),
      { minX: HALF_W - WALL - 0.55, maxX: HALF_W - WALL, minZ: K.minZ, maxZ: K.maxZ, h: 1.45 },
    ],
    inside: { ...LONG_INSIDE },
    shell: [
      { mesh: back, normal: { x: 1, z: 0 } },
      { mesh: north, normal: { x: 0, z: -1 } },
      { mesh: south, normal: { x: 0, z: 1 } },
    ],
    roof,
    posts,
    bedding,
    parts: Object.keys(PARTS),
    width: W, depth: D,
    floorY: FLOOR_Y,
    wallTop: WALL_TOP,
    height: HEIGHT,
  };
}

/** Where in front of a part the gate is: from `gap` to `stub`. */
function frontOf(part) {
  const leaf = part === PARTS.pig ? 0.22 : 0.4;
  return { gap: part.maxZ - leaf - 1.04, stub: part.maxZ - leaf };
}
