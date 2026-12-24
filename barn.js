/* barn.js — the storehouse, which she can walk into.
 *
 * It is built here because no authored building can be walked into: every
 * model there is of one is an outside, closed, with a door painted on it. What
 * a building with an inside needs is four walls that stop her, one gap that
 * does not, a floor, and a roof that gets out of the camera's way when she is
 * under it. Built here, the rectangles she is stopped by are the walls one can
 * see and not a box round the lot.
 *
 * It was a red barn with a gambrel roof while the farm was nowhere in
 * particular. In a yard in Khoni it is what stands in such a yard: boards on
 * end on a footing of field stones, gone grey and brown, under a slate-grey
 * sheet roof, with its two doors folded back against the front of it. It is
 * lower than the house, as it should be.
 *
 * The parts that matter to scene.js come back with it: `walls` are the
 * rectangles, `doorway` the gap, `inside` the floor, and `shell` what the
 * camera has to be able to see past. Each part of the shell is one mesh, so the
 * whole building is six draws.
 */
import * as THREE from 'three';
import { KIND } from './blocks.js';
import { madeOf } from './surfaces.js';
import { made, planks, sheetRoof, footing, both } from './farmyard.js';

/* The size it has always been across and deep, because of what is round it: the
   beds on one side and the fence on the other, and a room of 5.7 by 7.8 that
   takes a winter's stores without the camera having to squeeze. */
export const BARN_WIDTH = 6.3;
export const BARN_DEPTH = 8.4;
export const BARN_HEIGHT = 4.5;

/* Thicker than boards are, on purpose: this is also what stops her, and at 0.3
   no step she can take in a frame goes over it. */
const WALL = 0.3;
/* The doorway, as a share of the front: wide enough that nobody has to aim. */
const DOOR_FRACTION = 0.34;
const WALL_TOP = 2.65;
const FOOT = 0.34;

const POST = '#6b563d';
const GREY = ['#a0a19b', '#91938c', '#adada5', '#888c83', '#9a9c94'];
madeOf('wood', POST, '#7a6547', '#5f4e38', '#8b7455', '#a88a60');
madeOf('slate', GREY);
madeOf('iron', '#8b9196');
madeOf('cloth', '#a98c5a', '#b79a66');

/** The storehouse at nought, its doorway towards +z. */
export function buildBarn(material) {
  const [W, D, H] = [BARN_WIDTH, BARN_DEPTH, BARN_HEIGHT];
  const [halfW, halfD] = [W / 2, D / 2];
  const doorW = W * DOOR_FRACTION;
  const doorH = 2.15;

  const root = new THREE.Group();
  root.name = 'barn';

  /* A wall: stones, boards, and a rail along the top of them. */
  const wall = (pen, roll, x0, x1) => {
    planks(pen, roll, x0, x1, FOOT, WALL_TOP, WALL - 0.08, 0.34);
    footing(pen, roll, x0, x1, FOOT, WALL + 0.06);
    pen.tone(0.9).box((x0 + x1) / 2, WALL_TOP - 0.12, 0, x1 - x0, 0.14, WALL + 0.02, POST, 'B').tone(1);
  };
  const north = made('barn-north', material, 951, (pen, roll) => wall(pen.from(0, -halfD + WALL / 2, Math.PI), roll, -halfW, halfW));
  const side = (s, seed) => made(s > 0 ? 'barn-east' : 'barn-west', material, seed, (pen, roll) => {
    const p = pen.from(s * (halfW - WALL / 2), 0, (s * Math.PI) / 2);
    wall(p, roll, -halfD + WALL / 2, halfD - WALL / 2);
    for (const u of [-halfD * 0.45, halfD * 0.45]) {
      // A small window with a cross in it.
      both(p, [u - 0.3, 1.45, WALL / 2 + 0.01], [u + 0.3, 1.45, WALL / 2 + 0.01], [u + 0.3, 1.95, WALL / 2 + 0.01], [u - 0.3, 1.95, WALL / 2 + 0.01], '#33404a');
      p.box(u, 1.45, WALL / 2 + 0.02, 0.04, 0.5, 0.03, POST).box(u, 1.68, WALL / 2 + 0.02, 0.6, 0.04, 0.03, POST);
    }
  });
  const east = side(1, 952);
  const west = side(-1, 953);
  const front = made('barn-front', material, 954, (pen, roll) => {
    const p = pen.from(0, halfD - WALL / 2);
    wall(p, roll, -halfW, -doorW / 2);
    wall(p, roll, doorW / 2, halfW);
    planks(p, roll, -doorW / 2, doorW / 2, doorH, WALL_TOP, WALL - 0.08, 0.34);
    p.box(0, WALL_TOP - 0.12, 0, doorW, 0.14, WALL + 0.02, POST, 'B');
    p.box(0, doorH - 0.04, 0, doorW + 0.3, 0.14, WALL + 0.06, POST, 'B');
    for (const s of [-1, 1]) {
      p.box(s * (doorW / 2 + 0.05), 0, 0, 0.12, doorH, WALL + 0.05, POST);
      // Its door, folded right back.
      const leaf = p.from(s * (doorW / 2 + 0.14 + doorW / 4), WALL / 2 + 0.1);
      planks(leaf, roll, -doorW / 4, doorW / 4, 0.12, doorH - 0.08, 0.06, 0.27);
      for (const y of [0.4, 1.65]) leaf.box(0, y, 0.05, doorW / 2 - 0.05, 0.13, 0.04, '#7a6547', 'B');
      const [a, b] = s > 0 ? [-1, 1] : [1, -1];
      leaf.quad([a * (doorW / 4 - 0.08) - 0.07, 0.53, 0.072], [a * (doorW / 4 - 0.08) + 0.07, 0.53, 0.072], [b * (doorW / 4 - 0.08) + 0.07, 1.65, 0.072], [b * (doorW / 4 - 0.08) - 0.07, 1.65, 0.072], '#7a6547');
    }
  });

  const roof = new THREE.Group();
  roof.name = 'barn-roof';
  roof.add(made('barn-sheets', material, 955, (pen, roll) => {
    const eaves = WALL_TOP - 0.16;
    sheetRoof(pen, roll, { left: -halfW - 0.4, right: halfW + 0.4, eaves, top: H, z0: -halfD - 0.35, z1: halfD + 0.45, colours: GREY, wide: 1.05 });
    const line = (x) => H - 0.07 - (Math.abs(x) / (halfW + 0.4)) * (H - eaves);
    planks(pen.from(0, halfD - WALL / 2), roll, -halfW, halfW, WALL_TOP, line, 0.14, 0.34);
    planks(pen.from(0, -halfD + WALL / 2, Math.PI), roll, -halfW, halfW, WALL_TOP, line, 0.14, 0.34);
    // The hatch to the loft.
    pen.box(0, WALL_TOP + 0.45, halfD - 0.06, 0.8, 0.75, 0.06, '#5f4e38');
  }));

  /* The floor, a hair above the ground, and what stands on it whatever is
     hidden: two posts, so that an empty room is a room, and a shelf along the
     side with nothing on it that anybody will miss. */
  const fabric = made('barn-fabric', material, 956, (pen, roll) => {
    pen.of(KIND.dry());
    const n = 12;
    for (let i = 0; i < n; i += 1) {
      const [a, b] = [-halfW + (W * i) / n, -halfW + (W * (i + 1)) / n];
      pen.tone(roll.range(0.86, 1.05)).quad([a + 0.01, 0.08, halfD], [b - 0.01, 0.08, halfD], [b - 0.01, 0.08, -halfD], [a + 0.01, 0.08, -halfD], '#8b7455');
    }
    pen.tone(0.7).box(0, 0, halfD - 0.02, doorW, 0.08, 0.1, '#8b7455');
    pen.tone(1);
    for (const s of [1, -1]) {
      pen.box(s * (halfW - 1.1), 0.08, -halfD + 2.2, 0.2, WALL_TOP - 0.2, 0.2, POST, 't');
      pen.box(s * (halfW - 1.1), 0.08, halfD - 2.4, 0.2, WALL_TOP - 0.2, 0.2, POST, 't');
    }
    // Tools, along the west side.
    const x = -halfW + WALL + 0.06;
    for (let i = 0; i < 4; i += 1) {
      const z = 0.4 + i * 0.42;
      pen.box(x, 0.1, z, 0.04, 1.5, 0.04, '#a88a60');
      if (i % 2) pen.box(x, 0.1, z, 0.05, 0.26, 0.24, '#8b9196');
      else for (let k = -1; k < 2; k += 1) pen.box(x, 0.1, z + k * 0.08, 0.03, 0.24, 0.025, '#8b9196');
    }
    // And two demijohns in their baskets, with last autumn in them.
    for (const [px, pz, k] of [[halfW - 0.75, 0.9, 1], [halfW - 0.8, 1.75, 0.86]]) {
      pen.drum(px, 0.08, pz, 0.24 * k, 0.3 * k, 0.2 * k, '#a98c5a', 8, false).drum(px, 0.08 + 0.2 * k, pz, 0.3 * k, 0.24 * k, 0.22 * k, '#b79a66', 8, false);
      pen.drum(px, 0.08 + 0.42 * k, pz, 0.23 * k, 0.06 * k, 0.16 * k, '#3f6b52', 8, false).drum(px, 0.08 + 0.58 * k, pz, 0.055 * k, 0.055 * k, 0.12 * k, '#4c7a5f', 6, true);
    }
  });

  root.add(fabric, north, east, west, front, roof);

  return {
    object: root,
    walls: [
      { minX: -halfW, maxX: halfW, minZ: -halfD, maxZ: -halfD + WALL },
      { minX: halfW - WALL, maxX: halfW, minZ: -halfD, maxZ: halfD },
      { minX: -halfW, maxX: -halfW + WALL, minZ: -halfD, maxZ: halfD },
      { minX: -halfW, maxX: -doorW / 2, minZ: halfD - WALL, maxZ: halfD },
      { minX: doorW / 2, maxX: halfW, minZ: halfD - WALL, maxZ: halfD },
    ],
    /* The gap, as a point and a width: scene.js aims her at this and not at the
       middle of the building, which is behind a wall. */
    doorway: { x: 0, z: halfD, width: doorW },
    inside: { minX: -halfW + WALL, maxX: halfW - WALL, minZ: -halfD + WALL, maxZ: halfD - WALL },
    /* Each with the way it faces, so that only those between her and the camera
       need go. */
    shell: [
      { mesh: north, normal: { x: 0, z: -1 } },
      { mesh: east, normal: { x: 1, z: 0 } },
      { mesh: west, normal: { x: -1, z: 0 } },
      { mesh: front, normal: { x: 0, z: 1 } },
    ],
    roof,
    posts: [1, -1].flatMap((s) => [[s * (halfW - 1.1), -halfD + 2.2], [s * (halfW - 1.1), halfD - 2.4]]),
    floorY: 0.08,
    wallTop: WALL_TOP,
    height: H,
  };
}
