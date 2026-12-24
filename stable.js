/* stable.js — the byre, where the livestock stands.
 *
 * Built here for the reason the storehouse is (barn.js): one has to be able to
 * see into it. The whole point of buying a cow is watching it be there, from
 * across the yard, so the side towards the beds has no wall at all. It is a row
 * of posts under the eave, which is a building there really is, and from the
 * beds one looks straight into the stalls. Nor is there a door to find or a gap
 * to thread, so she comes to an animal in a straight line.
 *
 * What it is made of is what its neighbours in Khoni are: a low wall of stones
 * and lime, boards above that, and a roof of sheet iron that was painted red
 * once, like the one on the house.
 *
 * What goes back to scene.js is what barn.js gives it, so the scene treats both
 * the same: `walls` are the rectangles that stop her, `inside` the floor,
 * `shell` what is to be hidden and which way it faces, and `roof` comes off when
 * she is under it. Each of those is one mesh.
 */
import * as THREE from 'three';
import { KIND } from './blocks.js';
import { madeOf } from './surfaces.js';
import { made, planks, sheetRoof, footing } from './farmyard.js';

/* Four stalls share the depth, and each has to hold an animal and the floor she
   stands on to reach it: she is stopped two thirds of a unit short of whatever
   she was sent to, so a row right up against the end would put her in the
   wall. */
export const STABLE_WIDTH = 6.0;
export const STABLE_DEPTH = 8.6;
export const STABLE_HEIGHT = 3.75;

/* As thick as the storehouse's, for the same reason. */
export const STABLE_WALL = 0.3;

const WALL_TOP = 2.45;
/* How far the roof reaches past the posts on the open side, which is what keeps
   the weather out of the stalls. */
const OVERSAIL = 0.6;

/** The inside, about the building's own middle. The front is open, so on that
    side it goes right out to the line of the posts. scene.js needs it before
    anything is built. */
export const STABLE_INSIDE = {
  minX: -STABLE_WIDTH / 2 + STABLE_WALL,
  maxX: STABLE_WIDTH / 2,
  minZ: -STABLE_DEPTH / 2 + STABLE_WALL,
  maxZ: STABLE_DEPTH / 2 - STABLE_WALL,
};

/* How much of the width is for walking along rather than for stalls: just what
   she needs to pass, because the building is only six across and every bit of
   this is a bit the animals do not get. */
const WALKWAY = STABLE_WIDTH * 0.16;

/** The stalls themselves: the inside less that. */
export const STABLE_STALLS = { ...STABLE_INSIDE, maxX: STABLE_INSIDE.maxX - WALKWAY };

const LIME = '#cfc5ae';
const POST = '#6b563d';
const RAIL = '#8a7452';
const FLOOR = '#7a6848';
const STRAW = ['#cfae55', '#dabd68', '#c39f48'];
madeOf('plaster', LIME);
madeOf('wood', POST, RAIL);
madeOf('earth', FLOOR);
madeOf('straw', STRAW, '#a99a56', '#b7a75c', '#9fa355', '#c4b266');

/**
 * The byre at nought, its open side towards +x.
 *
 * `rowZ` is where the animals stand and `dividerZ` what is halfway between
 * them. scene.js works both out from its own layout and passes them in: the rows
 * are the truth, and what is drawn follows them.
 */
export function buildStable({ rowZ = [], dividerZ = [], material } = {}) {
  const [W, D, H] = [STABLE_WIDTH, STABLE_DEPTH, STABLE_HEIGHT];
  const [halfW, halfD] = [W / 2, D / 2];
  const floorY = 0.08;

  const root = new THREE.Group();
  root.name = 'stable';

  /* Stones, lime over them to the height of a cow's back, and boards. */
  const LOW = 1.15;
  const wall = (pen, roll, x0, x1) => {
    footing(pen, roll, x0, x1, 0.3, STABLE_WALL + 0.06);
    const T = STABLE_WALL - 0.04;
    for (const [z, a, b, tone] of [[T / 2, x0, x1, 1], [-T / 2, x1, x0, 0.8]]) pen.tone(tone).quad([a, 0.2, z], [b, 0.2, z], [b, LOW, z], [a, LOW, z], LIME);
    pen.tone(0.95).box((x0 + x1) / 2, LOW, 0, x1 - x0, 0.07, STABLE_WALL + 0.04, POST, 'B').tone(1);
    planks(pen, roll, x0, x1, LOW + 0.06, WALL_TOP, STABLE_WALL - 0.12, 0.3);
    pen.box((x0 + x1) / 2, WALL_TOP - 0.1, 0, x1 - x0, 0.12, STABLE_WALL, POST, 'B');
    for (const x of [x0 + 0.08, x1 - 0.08]) pen.box(x, LOW, 0, 0.16, WALL_TOP - LOW, STABLE_WALL - 0.02, POST, 't');
  };
  const west = made('stable-west', material, 961, (pen, roll) => {
    const p = pen.from(-halfW + STABLE_WALL / 2, 0, -Math.PI / 2);
    wall(p, roll, -halfD, halfD);
    for (const z of dividerZ) p.box(z, LOW, 0, 0.12, WALL_TOP - LOW, STABLE_WALL - 0.03, POST, 't');
  });
  const gable = (name, s, seed) => made(name, material, seed, (pen, roll) => {
    wall(pen.from(STABLE_WALL / 2, s * (halfD - STABLE_WALL / 2), s > 0 ? 0 : Math.PI), roll, -halfW + STABLE_WALL / 2, halfW - STABLE_WALL / 2);
  });
  const north = gable('stable-north', -1, 962);
  const south = gable('stable-south', 1, 963);

  /* The posts, the rails between the stalls, and the floor. None of the first
     two stop her: they are there to say "stalls", low enough to see over, and
     they end short of the open side, so there is a way along it past all of
     them. */
  let partitions = 0;
  const posts = [];
  const fabric = made('stable-fabric', material, 964, (pen, roll) => {
    pen.of(KIND.dry());
    pen.quad([-halfW, floorY, halfD], [halfW + 0.3, floorY, halfD], [halfW + 0.3, floorY, -halfD], [-halfW, floorY, -halfD], FLOOR);
    pen.tone(0.8).quad([halfW + 0.3, 0, halfD], [halfW + 0.3, 0, -halfD], [halfW + 0.3, floorY, -halfD], [halfW + 0.3, floorY, halfD], FLOOR).tone(1);
    const x = halfW - 0.16;
    for (const z of [-halfD + 0.16, ...dividerZ.filter((_, i) => i === 0 || i === dividerZ.length - 1), halfD - 0.16]) {
      posts.push([x, z]);
      pen.box(x, floorY, z, 0.18, WALL_TOP - floorY, 0.18, POST, 't');
      // A brace up to the beam, each side of it.
      for (const s of [-1, 1]) {
        if (Math.abs(z + s * 0.6) > halfD) continue;
        const p = [[x + 0.04, WALL_TOP - 0.7, z], [x + 0.04, WALL_TOP - 0.57, z], [x + 0.04, WALL_TOP - 0.02, z + s * 0.56], [x + 0.04, WALL_TOP - 0.16, z + s * 0.56]];
        pen.quad(...p, POST).quad(...p.slice().reverse(), POST);
      }
    }
    pen.box(x, WALL_TOP - 0.16, 0, 0.2, 0.18, D, POST, 'B');
    const long = W - STABLE_WALL - WALKWAY;
    for (const z of dividerZ) {
      const mid = -halfW + STABLE_WALL + long / 2;
      for (const y of [0.3, 0.62]) pen.tone(roll.range(0.88, 1.08)).box(mid, y, z, long, 0.12, 0.06, RAIL, 'B');
      pen.tone(1);
      for (const u of [-long / 2 + 0.05, 0, long / 2 - 0.05]) pen.box(mid + u, floorY, z, 0.1, 0.74, 0.1, POST);
      partitions += 1;
    }
  });

  const roof = new THREE.Group();
  roof.name = 'stable-roof';
  roof.add(made('stable-sheets', material, 965, (pen, roll) => {
    const eaves = WALL_TOP - 0.1;
    sheetRoof(pen, roll, { left: -halfW - 0.25, right: halfW + OVERSAIL, eaves, top: H, z0: -halfD - 0.25, z1: halfD + 0.25 });
    const line = (x) => H - 0.07 - (x < 0 ? -x / (halfW + 0.25) : x / (halfW + OVERSAIL)) * (H - eaves);
    planks(pen.from(0, halfD - STABLE_WALL / 2), roll, -halfW, halfW, WALL_TOP, line, 0.12, 0.3);
    planks(pen.from(0, -halfD + STABLE_WALL / 2, Math.PI), roll, -halfW, halfW, WALL_TOP, (x) => line(-x), 0.12, 0.3);
  }));

  /* What the money buys: a bed of straw and a manger with hay in it, for every
     row. The building is there before that, swept and empty, as an empty byre
     is. */
  const step = rowZ.length > 1 ? rowZ[1] - rowZ[0] : D / 5;
  const bedW = W - STABLE_WALL - WALKWAY - 0.5;
  const bedding = made('stable-bedding', material, 966, (pen, roll) => {
    pen.of(KIND.dry());
    for (const z of rowZ) {
      const deep = step - 0.3;
      const x0 = -halfW + STABLE_WALL + 0.25;
      pen.box(x0 + bedW / 2, floorY, z, bedW, 0.06, deep, STRAW[0]);
      for (let i = 0; i < 26; i += 1) {
        const [x, w] = [x0 + roll() * bedW, z + roll.range(-0.5, 0.5) * deep];
        const a = roll() * Math.PI * 2;
        const [c, s] = [Math.cos(a) * 0.2, Math.sin(a) * 0.2];
        const y = floorY + 0.075;
        const p = [[x - c, y, w - s], [x + s * 0.12, y + 0.02, w - c * 0.12], [x + c, y, w + s]];
        const hex = roll.pick(STRAW);
        pen.tone(roll.range(0.85, 1.15)).tri(...p, hex).tri(p[2], p[1], p[0], hex);
      }
      pen.tone(1);
      const m = pen.from(-halfW + STABLE_WALL + 0.19, z).of(KIND.dry());
      const l = step - 0.75;
      m.box(0, floorY + 0.12, 0, 0.36, 0.36, l, RAIL, 'tB');
      m.quad([-0.18, 0.5, l / 2], [0.18, 0.5, l / 2], [0.18, 0.5, -l / 2], [-0.18, 0.5, -l / 2], '#a99a56');
      for (let i = 0; i < 5; i += 1) m.ball(roll.range(-0.06, 0.06), 0.52, -l / 2 + (l * (i + 0.5)) / 5, 0.17, 0.08, l / 9, roll.pick(['#b7a75c', '#9fa355', '#c4b266']), 0.3, i + z);
    }
  });

  root.add(fabric, west, north, south, roof, bedding);

  return {
    object: root,
    /* Three, and not four: the open side is as open to her as it is to the
       eye. */
    walls: [
      { minX: -halfW, maxX: -halfW + STABLE_WALL, minZ: -halfD, maxZ: halfD },
      { minX: -halfW, maxX: halfW, minZ: -halfD, maxZ: -halfD + STABLE_WALL },
      { minX: -halfW, maxX: halfW, minZ: halfD - STABLE_WALL, maxZ: halfD },
    ],
    opening: { x: halfW, z: 0, width: D - STABLE_WALL * 2 },
    inside: { ...STABLE_INSIDE },
    shell: [
      { mesh: west, normal: { x: -1, z: 0 } },
      { mesh: north, normal: { x: 0, z: -1 } },
      { mesh: south, normal: { x: 0, z: 1 } },
    ],
    roof,
    posts,
    bedding,
    stallCount: partitions + 1,
    floorY,
    wallTop: WALL_TOP,
    height: H,
  };
}
