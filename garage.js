/* garage.js — the large garage at the end of the drive, which is the storehouse
 * too: she can walk into it, and there is room in the middle for the car.
 *
 * It is built here because no authored building can be walked into: every model
 * there is of one is an outside, closed, with a door painted on it. What a
 * building with an inside needs is four walls that stop her, one gap that does
 * not, a floor, and a roof that gets out of the camera's way when she is under
 * it. Built here, the rectangles she is stopped by are the walls one can see and
 * not a box round the lot.
 *
 * It is what stands at the end of such a drive in Khoni: block walls somebody
 * plastered once and brick at the corners where they did not, a sheet roof, and
 * two leaves of sheet iron for a door, painted green.
 *
 * The doors are shut at night, and when there is nobody at home, and open for
 * whoever comes; `doors` says how, and scene.js when.
 *
 * The parts that matter to scene.js come back with it: `walls` are the
 * rectangles, `doorway` the gap, `inside` the floor, and `shell` what the
 * camera has to be able to see past. Each part of the shell is one mesh.
 */
import * as THREE from 'three';
import { KIND } from './blocks.js';
import { madeOf } from './surfaces.js';
import { made, planks, sheetRoof, both } from './farmyard.js';
import { PLAN } from './plot.js';

const { w: W, d: D } = PLAN.garage;
const [HALF_W, HALF_D] = [W / 2, D / 2];
/* Thicker than such a wall is, on purpose: this is also what stops her, and at
   0.3 no step she can take in a frame goes over it. */
const WALL = 0.3;
const WALL_TOP = 2.7;
const HEIGHT = 3.95;
const FLOOR_Y = 0.08;
/** The door: wide enough for a car, and so that nobody has to aim. */
const DOOR = { w: 3.2, h: 2.3 };
/** How far back a car can be put, from the middle: what is in the crates starts
    there, and there is a beam across the floor to stop its wheels. */
export const CAR_STOPS = -HALF_D + 0.98;
/* How far a leaf turns, from shut to flat against the wall beside it. */
const FOLDED = Math.PI - 0.03;

const PLASTER = '#c2b8a4';
const PATCH = '#a49a88';
const BRICK = '#a5644c';
const POST = '#6b563d';
const IRON = '#6d8a78';
const IRON_DARK = '#5e7a69';
const GREY = ['#a0a19b', '#91938c', '#adada5', '#888c83', '#9a9c94'];
madeOf('plaster', PLASTER, PATCH);
madeOf('brick', BRICK);
madeOf('iron', IRON, IRON_DARK, '#8b9196', '#7f6a55');
madeOf('wood', POST, '#7a6547', '#5f4e38', '#a88a60');
madeOf('slate', GREY);
madeOf('concrete', '#97938a', '#8c887f', '#a19d93');
madeOf('cloth', '#a98c5a', '#b79a66');

/** The garage at nought, its doorway towards +z. */
export function buildGarage(material) {
  const root = new THREE.Group();
  root.name = 'garage';

  /* A wall: plaster, with a course of concrete at the foot and along the top,
     and brick to be seen where it has come off. The pen's +z is the outside. */
  const wall = (pen, roll, x0, x1, bare = 1) => {
    const [mid, long] = [(x0 + x1) / 2, x1 - x0];
    pen.box(mid, 0, 0, long, WALL_TOP, WALL - 0.04, PLASTER, 't');
    pen.box(mid, 0, 0, long, 0.28, WALL + 0.04, '#97938a');
    pen.box(mid, WALL_TOP - 0.14, 0, long, 0.16, WALL + 0.02, '#97938a', 'B');
    for (let i = 0; i < bare; i += 1) {
      const [w, h] = [roll.range(0.35, 0.8), roll.range(0.3, 0.7)];
      const [x, y] = [roll.range(x0 + 0.5, x1 - 0.5), roll.range(0.45, 1.6)];
      pen.tone(roll.range(0.85, 1)).box(x, y, WALL / 2 - 0.022, w, h, 0.012, BRICK);
      pen.box(x + w * 0.1, y - 0.12, WALL / 2 - 0.022, w * 1.25, 0.14, 0.008, PATCH).tone(1);
    }
  };
  const corner = (pen, x) => { for (let k = 0; k < 9; k += 1) pen.tone(k % 2 ? 0.92 : 1.05).box(x, 0.28 + k * 0.253, 0, k % 2 ? 0.34 : 0.42, 0.245, WALL + 0.03, BRICK); pen.tone(1); };
  const window = (pen, u) => {
    for (const s of [1, -1]) both(pen, [u - 0.36, 1.5, s * (WALL / 2 + 0.01)], [u + 0.36, 1.5, s * (WALL / 2 + 0.01)], [u + 0.36, 2.05, s * (WALL / 2 + 0.01)], [u - 0.36, 2.05, s * (WALL / 2 + 0.01)], '#33404a');
    pen.box(u, 1.5, 0, 0.04, 0.55, WALL + 0.05, POST).box(u, 1.76, 0, 0.72, 0.04, WALL + 0.05, POST);
    pen.box(u, 1.44, 0, 0.84, 0.06, WALL + 0.1, '#97938a', 'B').box(u, 2.05, 0, 0.84, 0.1, WALL + 0.06, '#97938a', 'B');
  };
  const north = made('garage-north', material, 951, (pen, roll) => {
    const p = pen.from(0, -HALF_D + WALL / 2, Math.PI);
    wall(p, roll, -HALF_W, HALF_W, 3);
    for (const x of [-HALF_W + 0.2, HALF_W - 0.2]) corner(p, x);
  });
  const side = (s, seed) => made(s > 0 ? 'garage-east' : 'garage-west', material, seed, (pen, roll) => {
    const p = pen.from(s * (HALF_W - WALL / 2), 0, (s * Math.PI) / 2);
    wall(p, roll, -HALF_D + WALL / 2, HALF_D - WALL / 2, 2);
    window(p, 0);
  });
  const east = side(1, 952);
  const west = side(-1, 953);
  const front = made('garage-front', material, 954, (pen, roll) => {
    const p = pen.from(0, HALF_D - WALL / 2);
    const half = DOOR.w / 2;
    wall(p, roll, -HALF_W, -half, 1);
    wall(p, roll, half, HALF_W, 1);
    for (const x of [-HALF_W + 0.2, -half - 0.18, half + 0.18, HALF_W - 0.2]) corner(p, x);
    p.box(0, DOOR.h, 0, DOOR.w + 0.1, WALL_TOP - DOOR.h, WALL + 0.03, '#97938a', 'B');
  });
  /* One leaf of the door, from its hinge at nought: sheet with ribs in it, a
     frame on the side that is inside when it is shut, a bolt and a handle, and
     a patch where it rusted through. The one on the right is the other turned
     over. */
  const leaves = [-1, 1].map((s, k) => {
    const leaf = made(`garage-leaf-${k}`, material, 957 + k, (pen, roll) => {
      const w = DOOR.w / 2 - 0.02;
      const x = (u) => -s * u; // away from the hinge, shut
      pen.box(x(w / 2), 0.1, 0, w - 0.02, DOOR.h - 0.14, 0.04, IRON);
      for (let i = 0; i < 6; i += 1) for (const f of [1, -1]) pen.tone(i % 2 ? 0.94 : 1.04).box(x((w * (i + 0.5)) / 6), 0.14, f * 0.026, w / 6 - 0.06, DOOR.h - 0.24, 0.018, IRON);
      pen.tone(1);
      for (const y of [0.12, 1.12, DOOR.h - 0.13]) pen.box(x(w / 2), y, -0.035, w - 0.02, 0.08, 0.035, IRON_DARK, 'B');
      pen.box(x(w - 0.1), 1.16, -0.07, 0.035, 0.3, 0.035, '#8b9196').box(x(w - 0.12), 1.02, 0.055, 0.03, 0.22, 0.04, '#8b9196');
      pen.box(x(roll.range(0.4, 0.9)), 0.2, 0.038, 0.34, 0.2, 0.004, '#7f6a55');
    });
    leaf.position.set(s * (DOOR.w / 2), 0, HALF_D + 0.08);
    return leaf;
  });
  const swung = (k) => { leaves[0].rotation.y = -FOLDED * k; leaves[1].rotation.y = FOLDED * k; };
  swung(1);

  const roof = new THREE.Group();
  roof.name = 'garage-roof';
  roof.add(made('garage-sheets', material, 955, (pen, roll) => {
    const eaves = WALL_TOP - 0.13;
    const out = 0.35;
    sheetRoof(pen, roll, { left: -HALF_W - out, right: HALF_W + out, eaves, top: HEIGHT, z0: -HALF_D - 0.3, z1: HALF_D + 0.45, colours: GREY, wide: 1.05 });
    const line = (x) => HEIGHT - 0.07 - (Math.abs(x) / (HALF_W + out)) * (HEIGHT - eaves);
    planks(pen.from(0, HALF_D - WALL / 2), roll, -HALF_W, HALF_W, WALL_TOP, line, 0.14, 0.34);
    planks(pen.from(0, -HALF_D + WALL / 2, Math.PI), roll, -HALF_W, HALF_W, WALL_TOP, line, 0.14, 0.34);
    // Three pairs of rafters, and what they stand on.
    for (const z of [-HALF_D * 0.55, 0, HALF_D * 0.55]) {
      pen.box(0, WALL_TOP - 0.06, z, W - 0.2, 0.13, 0.1, POST, 'B');
      pen.box(0, WALL_TOP + 0.07, z, 0.1, HEIGHT - WALL_TOP - 0.3, 0.1, POST);
    }
    // The hatch to the loft.
    pen.box(0, WALL_TOP + 0.3, HALF_D - 0.06, 0.7, 0.6, 0.06, '#5f4e38');
  }));

  /* The floor, a hair above the ground, and what stands on it whatever is
     hidden: a bench, tools on the wall, and last autumn's wine. */
  const fabric = made('garage-fabric', material, 956, (pen, roll) => {
    pen.of(KIND.dry());
    const [n, m] = [3, 2];
    for (let i = 0; i < n; i += 1) for (let k = 0; k < m; k += 1) {
      const [a, b] = [-HALF_W + (W * i) / n, -HALF_W + (W * (i + 1)) / n];
      const [c, d] = [-HALF_D + (D * k) / m, -HALF_D + (D * (k + 1)) / m];
      pen.tone(roll.range(0.9, 1.05)).quad([a + 0.012, FLOOR_Y, d - 0.012], [b - 0.012, FLOOR_Y, d - 0.012], [b - 0.012, FLOOR_Y, c + 0.012], [a + 0.012, FLOOR_Y, c + 0.012], '#97938a');
    }
    pen.tone(0.75).quad([-HALF_W, FLOOR_Y - 0.004, HALF_D], [HALF_W, FLOOR_Y - 0.004, HALF_D], [HALF_W, FLOOR_Y - 0.004, -HALF_D], [-HALF_W, FLOOR_Y - 0.004, -HALF_D], '#8c887f');
    // Up over the edge of it, for wheels.
    pen.tone(0.9);
    both(pen, [-DOOR.w / 2, 0.012, HALF_D + 0.5], [DOOR.w / 2, 0.012, HALF_D + 0.5], [DOOR.w / 2, FLOOR_Y, HALF_D - 0.02], [-DOOR.w / 2, FLOOR_Y, HALF_D - 0.02], '#8c887f');
    pen.tone(1);
    // As far as a car goes in: a beam on the floor, for its wheels.
    pen.box(0, FLOOR_Y, CAR_STOPS + 0.62, 1.9, 0.11, 0.14, '#5f4e38', 't');
    // Tools, along the west side.
    const x = -HALF_W + WALL + 0.06;
    for (let i = 0; i < 4; i += 1) {
      const z = -0.62 + i * 0.36;
      pen.box(x, 0.1, z, 0.04, 1.3, 0.04, '#a88a60');
      if (i % 2) pen.box(x, 0.1, z, 0.05, 0.26, 0.24, '#8b9196');
      else for (let k = -1; k < 2; k += 1) pen.box(x, 0.1, z + k * 0.08, 0.03, 0.24, 0.025, '#8b9196');
    }
    // And two demijohns in their baskets, with last autumn in them.
    for (const [px, pz, k] of [[-HALF_W + 0.72, 1.25, 1], [-HALF_W + 0.7, 1.86, 0.86]]) {
      pen.drum(px, FLOOR_Y, pz, 0.24 * k, 0.3 * k, 0.2 * k, '#a98c5a', 8, false).drum(px, FLOOR_Y + 0.2 * k, pz, 0.3 * k, 0.24 * k, 0.22 * k, '#b79a66', 8, false);
      pen.drum(px, FLOOR_Y + 0.42 * k, pz, 0.23 * k, 0.06 * k, 0.16 * k, '#3f6b52', 8, false).drum(px, FLOOR_Y + 0.58 * k, pz, 0.055 * k, 0.055 * k, 0.12 * k, '#4c7a5f', 6, true);
    }
  });

  root.add(fabric, north, east, west, front, roof, ...leaves);

  return {
    object: root,
    walls: [
      { minX: -HALF_W, maxX: HALF_W, minZ: -HALF_D, maxZ: -HALF_D + WALL },
      { minX: HALF_W - WALL, maxX: HALF_W, minZ: -HALF_D, maxZ: HALF_D },
      { minX: -HALF_W, maxX: -HALF_W + WALL, minZ: -HALF_D, maxZ: HALF_D },
      { minX: -HALF_W, maxX: -DOOR.w / 2, minZ: HALF_D - WALL, maxZ: HALF_D },
      { minX: DOOR.w / 2, maxX: HALF_W, minZ: HALF_D - WALL, maxZ: HALF_D },
    ],
    /* The two leaves of its door, and how far open they are: nought is shut. */
    doors: { leaves, open: swung },
    /* The gap, as a point and a width: scene.js aims her at this and not at the
       middle of the building, which is behind a wall. */
    doorway: { x: 0, z: HALF_D, width: DOOR.w },
    inside: { minX: -HALF_W + WALL, maxX: HALF_W - WALL, minZ: -HALF_D + WALL, maxZ: HALF_D - WALL },
    /* Each with the way it faces, so that only those between her and the camera
       need go. */
    shell: [
      { mesh: north, normal: { x: 0, z: -1 } },
      { mesh: east, normal: { x: 1, z: 0 } },
      { mesh: west, normal: { x: -1, z: 0 } },
      { mesh: front, normal: { x: 0, z: 1 } },
    ],
    roof,
    posts: [],
    width: W, depth: D,
    floorY: FLOOR_Y,
    wallTop: WALL_TOP,
    height: HEIGHT,
  };
}
