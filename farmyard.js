/* farmyard.js — what is built behind and beside the house at number 7, besides
 * the two buildings one can walk into (garage.js and longhouse.js): the boards
 * round the beds and the hoops that go over them in winter, the fence of the
 * farm and the gates in it, the sheep's fold, the crib the maize is kept in, the
 * haystacks, the arbour with the vines on it, and the dog's kennel.
 *
 * It is a yard of the west of Georgia. The ground is wet there, so what has to
 * keep dry stands on legs: the maize crib is a room of slats on four posts,
 * with the wind going through it. Vines are grown over whatever one walks
 * under. Hay is built up round a pole into a cone, and eaten from the bottom.
 *
 * All of it is drawn with the pen the rest of the town is (blocks.js), in the
 * yard's own ground plan (plot.js, which has where everything goes: the middle of
 * the beds is nought, the house is towards +z), and is one mesh for each thing
 * that ever changes by itself.
 */
import * as THREE from 'three';
import { Blocks, KIND } from './blocks.js';
import { madeOf } from './surfaces.js';
import { dice } from './khonihomes.js';
import { PLOT_LONG, PLOT_WIDE } from './crops.js';
import { HOUSE, LEAVES, PLAN, areaInYard, inYard } from './plot.js';

export const BOARDS = ['#9c8463', '#8b7555', '#a89070', '#7f6b4f', '#94795a'];
const RUST = ['#9d4b36', '#a8563d', '#8c4130', '#b0634a', '#94513f'];
const SLATE = ['#a3a49e', '#94968f', '#b0b0a8', '#8b8f86', '#9da08f'];
const STONE = ['#a19d8f', '#8f8d82', '#b3ac9b', '#7f7f76'];
const IRON = '#7d8084';
madeOf('wood', BOARDS, '#6b5a48', '#8d7a5e', '#97835f', '#7b6a50', '#a08a66', '#86714f', '#74604a', '#6a5642', '#a8865a', '#8a6d47', '#9a7a50', '#b08d5c', '#8f7148');
madeOf('sheet', RUST);
madeOf('slate', SLATE);
madeOf('rock', STONE);
madeOf('iron', IRON, '#cfd4d6', '#8f9498', '#a9b0b5', '#9aa1a6', '#b4bbc0', '#8d9499', '#a9adae');
madeOf('earth', '#a4926a');
madeOf('soil', '#4a3a26');
madeOf('concrete', '#9a978c');
madeOf('straw', '#c9ab5e', '#d4b86a', '#bd9f55', '#cdb878', '#dcc47c');
madeOf('cloth', '#c9b083', '#b39a6c');

/** One mesh out of whatever `draw(pen, roll)` draws at nought. */
export function made(name, material, seed, draw) {
  const blocks = new Blocks(400);
  draw(blocks.at(0, 0).on('solid'), dice(seed));
  const mesh = blocks.build({ solid: material }).children[0];
  mesh.name = name;
  mesh.matrixAutoUpdate = true;
  mesh.removeFromParent();
  return mesh;
}

/** The same four corners seen from both sides. */
export const both = (pen, a, b, c, d, hex) => pen.quad(a, b, c, d, hex).quad(d, c, b, a, hex);

/** Boards on end, side by side, from `x0` to `x1` along the pen's own x, both
    faces of them, `t` apart. `y0` and `y1` may each be a function of x, which is
    how a gable is closed. */
export function planks(pen, roll, x0, x1, y0, y1, t, wide = 0.32) {
  const n = Math.max(1, Math.round((x1 - x0) / wide));
  const low = typeof y0 === 'function' ? y0 : () => y0;
  const high = typeof y1 === 'function' ? y1 : () => y1;
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n];
    const hex = roll.pick(BOARDS);
    pen.tone(roll.range(0.86, 1.08));
    const gap = 0.012;
    pen.quad([a + gap, low(a), t / 2], [b - gap, low(b), t / 2], [b - gap, high(b), t / 2], [a + gap, high(a), t / 2], hex);
    pen.tone(roll.range(0.7, 0.84));
    pen.quad([b, low(b), -t / 2], [a, low(a), -t / 2], [a, high(a), -t / 2], [b, high(b), -t / 2], hex);
  }
  pen.tone(1);
}

/** A roof in two slopes, its ridge along z at the height `top`, in sheets no two
    of which have weathered alike. `out` is how far it reaches either side. */
export function sheetRoof(pen, roll, { left, right, eaves, top, z0, z1, colours = RUST, wide = 0.95 }) {
  const n = Math.round((z1 - z0) / wide);
  for (const [edge, side] of [[left, -1], [right, 1]]) {
    for (let i = 0; i < n; i += 1) {
      const [a, b] = [z0 + ((z1 - z0) * i) / n, z0 + ((z1 - z0) * (i + 1)) / n];
      const mid = 0.52;
      const [mx, my] = [edge * mid, top + (eaves - top) * mid];
      for (const [xa, ya, xb, yb, lift] of [[0, top, mx, my, 0.02], [mx, my, edge, eaves, 0]]) {
        pen.tone(roll.range(0.88, 1.08));
        const hex = roll.pick(colours);
        const p = [[xa, ya + lift, a], [xa, ya + lift, b], [xb, yb + lift, b], [xb, yb + lift, a]];
        if (side > 0) pen.quad(p[0], p[1], p[2], p[3], hex); else pen.quad(p[3], p[2], p[1], p[0], hex);
        pen.tone(0.6);
        const q = p.map(([x, y, z]) => [x, y - lift - 0.05, z]);
        if (side > 0) pen.quad(q[3], q[2], q[1], q[0], '#6b5a48'); else pen.quad(q[0], q[1], q[2], q[3], '#6b5a48');
      }
    }
    // The edge of it, at the eaves and up both ends.
    pen.tone(0.8);
    both(pen, [edge, eaves - 0.06, z0], [edge, eaves - 0.06, z1], [edge, eaves + 0.01, z1], [edge, eaves + 0.01, z0], colours[0]);
    for (const z of [z0, z1]) both(pen, [0, top - 0.06, z], [edge, eaves - 0.06, z], [edge, eaves + 0.02, z], [0, top + 0.03, z], colours[0]);
  }
  pen.tone(0.95).box(0, top - 0.01, (z0 + z1) / 2, 0.22, 0.06, z1 - z0 + 0.04, colours[2], 'B');
  pen.tone(1);
}

/** Field stones along the foot of a wall. */
export function footing(pen, roll, x0, x1, h, t) {
  for (let x = x0; x < x1 - 0.05;) {
    const w = Math.min(x1 - x, roll.range(0.3, 0.62));
    pen.tone(roll.range(0.85, 1.08)).box(x + w / 2, 0, 0, w - 0.02, h * roll.range(0.85, 1), t, roll.pick(STONE), 'l');
    x += w;
  }
  pen.tone(1);
}

/** Wire netting along the pen's own x, which can be seen through. */
export function netting(pen, x0, x1, y0, y1) {
  const quad = (a, b, c, d) => both(pen, [a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0], '#a9adae');
  const rows = Math.max(1, Math.round((y1 - y0) / 0.3));
  for (let i = 0; i <= rows; i += 1) { const y = y0 + ((y1 - y0) * i) / rows; quad(x0, x1, y - 0.006, y + 0.006); }
  const n = Math.max(1, Math.round((x1 - x0) / 0.2));
  for (let i = 1; i < n; i += 1) { const x = x0 + ((x1 - x0) * i) / n; quad(x - 0.007, x + 0.007, y0, y1); }
}

/* -------------------------------------------------------------------- */
/* The beds                                                              */
/* -------------------------------------------------------------------- */

/** How high the soil of a raised bed stands. */
export const BED_HIGH = 0.2;

/** The boards of one plot's length of bed, and the one across its end. */
export function bedBoards(material) {
  return {
    sides: made('bed-boards', material, 901, (pen, roll) => {
      for (const s of [-1, 1]) {
        pen.tone(roll.range(0.92, 1.06)).box(0, 0, s * (PLOT_WIDE / 2 + 0.03), PLOT_LONG, BED_HIGH + 0.06, 0.06, BOARDS[s > 0 ? 0 : 3]);
        pen.tone(0.85).box(-PLOT_LONG / 2 + 0.06, 0, s * (PLOT_WIDE / 2 + 0.08), 0.07, BED_HIGH + 0.1, 0.05, BOARDS[1]);
      }
    }),
    end: made('bed-ends', material, 902, (pen) => {
      pen.box(0, 0, 0, 0.06, BED_HIGH + 0.06, PLOT_WIDE + 0.12, BOARDS[2]);
    }),
  };
}

/* In winter there are hoops over the beds with film on them, or nothing would
   grow at all. It is let down behind and over the top and rolled up in front,
   where she works. */
export function bedCover(material) {
  const [half, high] = [PLOT_WIDE / 2 + 0.06, 1.62];
  const at = (t) => [high * Math.sin(t) ** 0.8, -Math.cos(t) * half]; // from the back, over, to the front
  const N = 9;
  const pts = Array.from({ length: N + 1 }, (_, i) => at((i / N) * Math.PI));
  const hoops = made('hoops', material, 903, (pen) => {
    for (const x of [-PLOT_LONG / 2 + 0.02, 0]) {
      for (let i = 0; i < N; i += 1) {
        const [[ya, za], [yb, zb]] = [pts[i], pts[i + 1]];
        both(pen, [x - 0.016, ya, za], [x + 0.016, ya, za], [x + 0.016, yb, zb], [x - 0.016, yb, zb], '#cfd4d6');
      }
    }
    const [y, z] = pts[6];
    pen.box(0, y - 0.05, z + 0.03, PLOT_LONG, 0.09, 0.09, '#e6eaea', 'B');
  });
  const film = made('film', new THREE.MeshLambertMaterial({
    name: 'film', color: 0xeaf4f8, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false,
  }), 904, (pen) => {
    for (let i = 0; i < 6; i += 1) {
      const [[ya, za], [yb, zb]] = [pts[i], pts[i + 1]];
      pen.quad([-PLOT_LONG / 2, ya + 0.01, za], [PLOT_LONG / 2, ya + 0.01, za], [PLOT_LONG / 2, yb + 0.01, zb], [-PLOT_LONG / 2, yb + 0.01, zb], '#ffffff');
    }
  });
  return { hoops, film };
}

/* -------------------------------------------------------------------- */
/* The fence of the farm, the fold, and the gates                         */
/* -------------------------------------------------------------------- */

const FARM = { ...inYard({ x: 0, z: PLAN.farm.z }), west: inYard({ x: -PLAN.lotHalf.w, z: 0 }).x };
const IN = { x0: inYard({ x: PLAN.farm.in.x0, z: 0 }).x, x1: inYard({ x: PLAN.farm.in.x1, z: 0 }).x };
const FOLD = (() => { const { gate, ...f } = PLAN.fold; const g = areaInYard({ minX: 0, maxX: 0, minZ: gate.z0, maxZ: gate.z1 }); return { ...areaInYard(f), gate: { z0: g.minZ, z1: g.maxZ } }; })();
/** The pieces of fence there are, from here to there: [xa, za, xb, zb]. */
const FENCES = (() => {
  const g = PLAN.garage; const l = PLAN.long;
  const [left, right, long] = [g.x - g.w / 2, g.x + g.w / 2, l.x - l.w / 2].map((x) => inYard({ x, z: 0 }).x);
  return [
    [FARM.west, FARM.z, IN.x0, FARM.z], [IN.x1, FARM.z, left, FARM.z], [right, FARM.z, long, FARM.z],
    [FOLD.minX, FOLD.minZ, FOLD.minX, FOLD.gate.z0], [FOLD.minX, FOLD.gate.z1, FOLD.minX, FARM.z],
  ];
})();
const PICKET = 1.05;

/** Split palings on two rails, sharpened, no two the same height. */
function palings(pen, roll, x0, x1, high = PICKET) {
  const n = Math.max(1, Math.round((x1 - x0) / 0.155));
  for (let i = 0; i < n; i += 1) {
    const [x, w] = [x0 + ((x1 - x0) * (i + 0.5)) / n, 0.1 * roll.range(0.85, 1.1)];
    const h = high * roll.range(0.93, 1.05); const hex = roll.pick(BOARDS);
    pen.tone(roll.range(0.85, 1.12)).box(x, 0.06, 0.035, w, h - 0.14, 0.025, hex, 't');
    both(pen, [x - w / 2, h - 0.08, 0.035], [x + w / 2, h - 0.08, 0.035], [x + 0.01, h, 0.035], [x - 0.01, h, 0.035], hex);
  }
  pen.tone(0.92);
  for (const y of [0.3, high - 0.3]) pen.box((x0 + x1) / 2, y, 0, x1 - x0, 0.08, 0.05, '#7b6a50', 'B');
  pen.tone(1);
}

function fences(pen, roll) {
  for (const [xa, za, xb, zb] of FENCES) {
    const l = Math.hypot(xb - xa, zb - za);
    const p = pen.from((xa + xb) / 2, (za + zb) / 2, Math.atan2(-(zb - za), xb - xa));
    palings(p, roll, -l / 2, l / 2);
    const n = Math.max(1, Math.round(l / 1.9));
    for (let i = 0; i <= n; i += 1) p.box(-l / 2 + (l * i) / n, 0, -0.05, 0.11, PICKET + 0.1, 0.11, '#6b5a48');
  }
  // Two taller posts either side of the way in, for the vines to go over.
  for (const x of [IN.x0, IN.x1]) pen.box(x, 0, FARM.z, 0.13, 1.5, 0.13, '#6b5a48');
}

const [HUT_W, HUT_D] = [2.5, 2];
export const HUT = {
  x: FOLD.maxX - HUT_W / 2 - 0.1, z: FOLD.minZ + HUT_D / 2 + 0.1, w: HUT_W, d: HUT_D, low: 2, high: 2.4,
  posts: [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [x * (HUT_W / 2 - 0.08), z * (HUT_D / 2 - 0.08)]),
};
/* The fold: a rack of hay along the one side, a trough, and a bit of roof over
   the corner for when it rains. */
function fold(pen, roll) {
  const { minX, maxX, minZ, maxZ } = FOLD;
  pen.tone(1).made('earth').quad([minX, 0.026, maxZ], [maxX, 0.026, maxZ], [maxX, 0.026, minZ], [minX, 0.026, minZ], '#a4926a').made();
  const rack = pen.from(maxX - 0.24, (minZ + maxZ) / 2 - 0.5, -Math.PI / 2);
  const l = 2.7;
  for (const x of [-l / 2, 0, l / 2]) rack.box(x, 0, 0, 0.08, 0.95, 0.08, '#7b6a50');
  rack.box(0, 0.3, 0.06, l, 0.05, 0.36, '#8a6d47', 'B');
  for (let i = 0; i < 16; i += 1) {
    const x = -l / 2 + (l * (i + 0.5)) / 16;
    both(rack, [x - 0.015, 0.35, 0.12], [x + 0.015, 0.35, 0.12], [x + 0.015, 0.86, 0.3], [x - 0.015, 0.86, 0.3], '#9a7a50');
  }
  rack.box(0, 0.84, 0.3, l, 0.05, 0.05, '#8a6d47', 'B');
  for (let i = 0; i < 9; i += 1) rack.ball(-l / 2 + (l * (i + 0.5)) / 9, 0.6, 0.13, 0.19, 0.24, 0.12, roll.pick(['#b7a75c', '#9fa355', '#c4b266']), 0.3, i);
  // The roof, on four posts, leaning to the back; and she can get in under it.
  const { w, d, low, high } = HUT;
  const hut = pen.from(HUT.x, HUT.z);
  for (const [x, z] of HUT.posts) hut.box(x, 0, z, 0.1, z < 0 ? low : high - 0.05, 0.1, '#7b6a50', 't');
  planks(hut.from(0, -d / 2 + 0.05), roll, -w / 2, w / 2, 0.15, low, 0.05, 0.3);
  const n = 3;
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [-w / 2 - 0.15 + ((w + 0.3) * i) / n, -w / 2 - 0.15 + ((w + 0.3) * (i + 1)) / n];
    hut.tone(roll.range(0.88, 1.08));
    both(hut, [a, high, d / 2 + 0.2], [b, high, d / 2 + 0.2], [b, low, -d / 2 - 0.15], [a, low, -d / 2 - 0.15], roll.pick(RUST));
  }
  hut.tone(1);
  const t = pen.from(minX + 1.5, maxZ - 0.42);
  t.box(0, 0.03, 0, 1.2, 0.26, 0.4, '#8f9498', 't').quad([-0.55, 0.24, 0.16], [0.55, 0.24, 0.16], [0.55, 0.24, -0.16], [-0.55, 0.24, -0.16], '#5d7480');
}

const KENNEL = inYard(PLAN.kennel);
/** The dog's house, by the gate, and its bowl. */
function kennel(pen, roll) {
  const k = pen.from(KENNEL.x, KENNEL.z, -Math.PI / 2 - 0.35);
  const [w, d, h, top] = [0.86, 1.05, 0.62, 0.98];
  const gable = (x) => h + (top - h) * (1 - Math.abs(x) / (w / 2)) - 0.02;
  for (const s of [0, Math.PI]) planks(k.from(0, s ? -d / 2 : d / 2, s), roll, -w / 2, w / 2, 0.08, gable, 0.04, 0.17);
  for (const s of [-1, 1]) planks(k.from((s * w) / 2, 0, (s * Math.PI) / 2), roll, -d / 2, d / 2, 0.08, h, 0.04, 0.2);
  k.box(0, 0.05, 0, w, 0.05, d, '#7b6a50', 'B');
  k.box(0, 0.12, d / 2 + 0.022, 0.4, 0.4, 0.012, '#241d16').drum(0, 0.52, d / 2 + 0.016, 0.2, 0.2, 0.013, '#241d16', 10, true);
  sheetRoof(k, roll, { left: -w / 2 - 0.14, right: w / 2 + 0.14, eaves: h - 0.08, top, z0: -d / 2 - 0.1, z1: d / 2 + 0.2, wide: 0.5 });
  k.drum(0.62, 0.012, d / 2 + 0.35, 0.13, 0.16, 0.07, '#8f9498', 10, true);
}

/** The gates that open by themselves, away from whoever comes, and shut again
    behind them. One mesh for each kind of them there is. */
export function yardGates(material) {
  const group = new THREE.Group();
  group.name = 'yard-gates';
  const drawn = {
    pickets: (pen, roll) => {
      palings(pen, roll, 0.03, 1.02, 1.02);
      both(pen, [0.05, 0.3, -0.03], [0.14, 0.3, -0.03], [1, 0.72, -0.03], [0.91, 0.72, -0.03], '#7b6a50');
    },
    boards: (pen, roll) => {
      for (const y of [0.1, 0.38, 0.66]) pen.tone(roll.range(0.9, 1.08)).box(0.52, y, 0, 0.98, 0.22, 0.05, roll.pick(BOARDS), 'B');
      pen.tone(1);
      for (const x of [0.12, 0.92]) pen.box(x, 0.08, 0.035, 0.09, 0.84, 0.03, '#7b6a50');
    },
    wire: (pen) => {
      for (const y of [0.12, 0.86, 1.62]) pen.box(0.52, y, 0, 1, 0.08, 0.045, '#97835f', 'B');
      for (const x of [0.05, 0.99]) pen.box(x, 0.12, 0, 0.07, 1.58, 0.05, '#97835f');
      netting(pen, 0.05, 0.99, 0.2, 1.62);
    },
  };
  const leaves = LEAVES.map((l) => ({ ...inYard(l), open: 0, way: 1 }));
  const M = new THREE.Matrix4();
  const meshes = Object.entries(drawn).map(([kind, draw], i) => {
    const own = leaves.filter((l) => l.kind === kind);
    const one = made(`gate-${kind}`, material, 905 + i, draw);
    const mesh = new THREE.InstancedMesh(one.geometry, one.material, own.length);
    mesh.name = one.name;
    group.add(mesh);
    return { mesh, own };
  });
  const turn = (l) => l.yaw + l.way * l.open * 1.62;
  function put() {
    for (const { mesh, own } of meshes) {
      own.forEach((l, i) => mesh.setMatrixAt(i, M.makeRotationY(turn(l)).setPosition(l.x, 0, l.z)));
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  put();
  for (const { mesh } of meshes) mesh.computeBoundingSphere();
  // As far as one of them can reach, open or shut.
  for (const { mesh } of meshes) mesh.boundingSphere.radius += 1.1;
  return {
    group,
    /** `who` is everybody who might be going through, on the yard's plan. */
    update(dt, who) {
      let moved = false;
      for (const l of leaves) {
        const [c, s] = [Math.cos(l.yaw), Math.sin(l.yaw)];
        let near = null;
        for (const p of who) if (p && Math.hypot(p.x - l.x - (c * l.w) / 2, p.z - l.z + (s * l.w) / 2) < 1.5) { near = p; break; }
        const want = near ? 1 : 0;
        /* Which side of it they are, and so which way it goes: turned by more
           than its own yaw, a leaf goes towards -z of its own. */
        if (near && l.open < 0.02) l.way = (near.x - l.x) * s + (near.z - l.z) * c > 0 ? 1 : -1;
        if (l.open === want) continue;
        l.open += (want - l.open) * (1 - Math.exp(-(want ? 9 : 3.2) * dt));
        if (Math.abs(want - l.open) < 0.004) l.open = want;
        moved = true;
      }
      if (moved) put();
      return moved;
    },
    state: () => leaves.map(({ id, open, way }) => ({ id, open, way })),
  };
}

/* -------------------------------------------------------------------- */
/* The maize crib                                                        */
/* -------------------------------------------------------------------- */

/** Where it stands: its middle, and how big it is on the ground. */
export const CRIB = { ...inYard(PLAN.crib), w: 1.35, d: 2.5 };
const CRIB_FLOOR = 0.75;
const CRIB_HIGH = 1.35;

function maizeCrib(at, roll) {
  const { w, d } = CRIB;
  const pen = at.from(CRIB.x, CRIB.z);
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) {
    for (const z of [-d / 2 + 0.14, d / 2 - 0.14]) {
      pen.box(x, 0, z, 0.26, 0.14, 0.26, roll.pick(STONE));
      pen.box(x, 0.14, z, 0.12, CRIB_FLOOR - 0.28, 0.12, '#7f6b4f');
      // A round slab on each leg, which a mouse cannot get past.
      pen.drum(x, CRIB_FLOOR - 0.16, z, 0.2, 0.2, 0.05, '#9a978c', 8, true);
      pen.box(x, CRIB_FLOOR - 0.12, z, 0.1, CRIB_HIGH + 0.12, 0.1, '#7f6b4f', 'B');
    }
  }
  pen.box(0, CRIB_FLOOR - 0.1, 0, w, 0.1, d, '#86714f', 'B');
  // Slats, with as much gap between them as there is slat.
  const N = 8;
  for (let i = 0; i < N; i += 1) {
    const y = CRIB_FLOOR + 0.03 + (i / N) * CRIB_HIGH;
    pen.tone(roll.range(0.85, 1.1));
    for (const s of [-1, 1]) {
      pen.box(s * (w / 2 - 0.02), y, 0, 0.035, 0.085, d, roll.pick(BOARDS), 'B');
      pen.box(0, y, s * (d / 2 - 0.02), w, 0.085, 0.035, roll.pick(BOARDS), 'B');
    }
  }
  pen.tone(1);
  const [eaves, top] = [CRIB_FLOOR + CRIB_HIGH + 0.03, CRIB_FLOOR + CRIB_HIGH + 0.62];
  for (const s of [0, Math.PI]) planks(pen.from(0, s ? -d / 2 + 0.05 : d / 2 - 0.05, s), roll, -w / 2, w / 2, eaves - 0.05, (x) => top - 0.05 - (Math.abs(x) / (w / 2)) * (top - eaves), 0.04, 0.24);
  sheetRoof(pen, roll, { left: -w / 2 - 0.28, right: w / 2 + 0.28, eaves: eaves - 0.12, top, z0: -d / 2 - 0.3, z1: d / 2 + 0.3, wide: 0.8 });
}

/** The maize in it, cobs lying every way: a heap with its foot at nought, to be
    made as high as there is maize in store. */
export function maizeCobs(material) {
  const { w, d } = CRIB;
  const cobs = made('cobs', material, 922, (pen, roll) => {
    const yellows = ['#f0c040', '#e8b030', '#f6d05a', '#dca22c', '#e9b95a'];
    const [a, b] = [w / 2 - 0.07, d / 2 - 0.07];
    pen.box(0, 0, 0, a * 2 - 0.04, CRIB_HIGH, b * 2 - 0.04, '#a87a24');
    const face = (at, half) => {
      for (let y = 0; y < 9; y += 1) {
        for (let u = -half + 0.12; u < half - 0.05; u += 0.21) {
          const k = u + roll.range(-0.03, 0.03);
          const v = 0.02 + y * (CRIB_HIGH / 9);
          pen.tone(roll.range(0.85, 1.12)).quad(at(k - 0.1, v), at(k + 0.1, v + roll.range(-0.02, 0.04)), at(k + 0.09, v + 0.12), at(k - 0.09, v + 0.11), roll.pick(yellows));
        }
      }
    };
    face((u, y) => [u, y, b], a);
    face((u, y) => [-u, y, -b], a);
    face((u, y) => [a, y, -u], b);
    face((u, y) => [-a, y, u], b);
    pen.tone(1);
  });
  cobs.position.set(CRIB.x, CRIB_FLOOR, CRIB.z);
  return cobs;
}

/* -------------------------------------------------------------------- */
/* Hay                                                                    */
/* -------------------------------------------------------------------- */

export const STACKS = PLAN.stacks.map(inYard);

/** The haystacks: thrown up round a pole and combed down, so the rain runs off
    them. They stand on their feet, to be made lower as they are eaten; the
    poles are with the rest of the yard, and stay. */
export function haystacks(material) {
  const hay = made('hay', material, 941, (at, roll) => STACKS.forEach((k, i) => haystack(at.from(k.x, k.z), roll, k, 941 + i)));
  if (Blocks.grained) rounded(hay.geometry);
  return hay;
}

function haystack(pen, roll, { r, h }, seed) {
  if (pen.blocks.grained) { combed(pen, roll, r, h, seed); return; }
  const rings = [[0, 0.9], [0.13, 1.03], [0.34, 0.95], [0.6, 0.66], [0.82, 0.34], [1, 0.05]];
  const S = 11;
  const pt = (k, i) => {
    const [y, f] = rings[k];
    const a = (i / S) * Math.PI * 2 + k * 0.28;
    const n = Math.sin((i % S) * 12.99 + k * 78.2 + seed) * 43758.5;
    const f1 = f * (0.94 + 0.12 * (n - Math.floor(n)));
    return [Math.sin(a) * r * f1, y * h, Math.cos(a) * r * f1];
  };
  for (let k = 0; k < rings.length - 1; k += 1) {
    for (let i = 0; i < S; i += 1) {
      pen.tone(roll.range(0.86, 1.1));
      pen.quad(pt(k, i), pt(k, i + 1), pt(k + 1, i + 1), pt(k + 1, i), roll.pick(['#c9ab5e', '#d4b86a', '#bd9f55', '#cdb878']));
    }
  }
  // Ends of it, sticking out.
  for (let i = 0; i < 34; i += 1) {
    const a = roll() * Math.PI * 2;
    const y = roll.range(0.05, 0.75);
    const f = (y < 0.3 ? 1 : 1 - (y - 0.3) * 1.12) * r;
    const [c, s] = [Math.sin(a), Math.cos(a)];
    const l = roll.range(0.14, 0.3);
    both(pen, [c * f - s * 0.02, y * h, s * f + c * 0.02], [c * f + s * 0.02, y * h, s * f - c * 0.02], [c * (f + 0.1), y * h - l, s * (f + 0.1)], [c * (f + 0.1), y * h - l, s * (f + 0.1)], '#dcc47c');
  }
  pen.tone(1);
}

/* Nothing about hay has a flat side to it: every face is lit as the round of
   the stack it lies on, and leans only a little by itself. */
function rounded(geo) {
  const { position: p, normal: n } = geo.attributes;
  const v = new THREE.Vector3(); const own = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const s = STACKS.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
    v.set(x - s.x, 0, z - s.z).normalize().setY(0.12 + 0.75 * Math.min(1, Math.max(0, y / s.h - 0.2))).normalize();
    own.fromBufferAttribute(n, i);
    v.lerp(own, own.dot(v) > 0 ? 0.28 : 0).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
}

/* The same stack where there is a card to draw it with: rounder, never quite
   round, and the hay of it to be seen, combed down all over and coming out at
   the foot. */
function combed(pen, roll, r, h, seed) {
  const S = 36; const RINGS = 16; const hues = ['#b89a55', '#c4a862', '#a88b4a', '#bfab70', '#9c8350'];
  const wide = (y) => (y < 0.3 ? 0.9 + 0.13 * Math.sin((y / 0.3) * 2.2) : Math.max(0.035, 1.005 * (1 - ((y - 0.3) / 0.7) ** 1.35) * (1 + 0.14 * Math.sin(((y - 0.3) / 0.7) * Math.PI))));
  const bulge = (a, y) => 1 + 0.035 * Math.sin(a * 2 + seed) + 0.028 * Math.sin(a * 5 + y * 9 + seed * 2) + 0.018 * Math.sin(a * 11 - y * 21 + seed);
  const at = (a, y, out = 0) => { const f = r * wide(y) * bulge(a, y) + out; return [Math.sin(a) * f, y * h, Math.cos(a) * f]; };
  pen.made('straw');
  for (let k = 0; k < RINGS; k += 1) for (let i = 0; i < S; i += 1) {
    const [a, b, y0, y1] = [(i / S) * Math.PI * 2, ((i + 1) / S) * Math.PI * 2, (k / RINGS) ** 1.1, ((k + 1) / RINGS) ** 1.1];
    pen.tone(0.97 + 0.03 * Math.sin(i * 1.7 + k * 2.3)).quad(at(a, y0), at(b, y0), at(b, y1), at(a, y1), '#a98d50');
  }
  // The hay itself: every wisp starts in it, and ends lying down the outside of it.
  for (let i = 0; i < 1700; i += 1) {
    const a = roll() * Math.PI * 2; const y = 0.04 + 0.92 * roll() ** 1.2; const long = roll.range(0.16, 0.42) / h; const side = roll.range(-0.16, 0.16) / Math.max(0.3, wide(y)); const y1 = Math.max(-0.0, y - long); const w = roll.range(0.004, 0.011);
    const foot = y1 < 0.03 ? roll.range(0.05, 0.2) : 0; const [p, q, m] = [at(a, y, -0.01), at(a + side, y1, 0.012 + foot + roll.range(0, 0.035)), at(a + side * 0.45, y - long * 0.5, 0.03)]; const [c, s] = [Math.cos(a) * w, -Math.sin(a) * w];
    pen.tone(roll.range(0.8, 1.22)); const hex = roll.pick(hues); const [ml, mr] = [[m[0] - c, m[1], m[2] - s], [m[0] + c, m[1], m[2] + s]];
    pen.tri(ml, mr, p, hex).tri(q, mr, ml, hex);
  }
  pen.tone(1).made();
}

/* -------------------------------------------------------------------- */
/* The arbour                                                             */
/* -------------------------------------------------------------------- */

/** Vines over the whole of the yard behind the house, and a table under them.
    `xs` and `zs` are where the posts are; the way into the farm is between the
    last two of the first. */
export const ARBOUR = (() => {
  const a = areaInYard(PLAN.grapes); const n = 3;
  const inner = inYard({ x: PLAN.farm.in.x0 - 0.1, z: 0 }).x;
  return { ...a, xs: [...Array.from({ length: n }, (_, i) => a.minX + ((inner - a.minX) * i) / (n - 1)), a.maxX], zs: [a.minZ + 0.1, (a.minZ + a.maxZ) / 2, a.maxZ] };
})();
export const TABLE = { ...inYard(PLAN.table), w: 1.3, d: 0.62 };

/** What there is to see by after dark: a bulb over the table, one over the
    garage door, one in front of the cows and one at the way into the farm. The
    light they throw is thrown with the street lamps' (khonicentre.js). */
export const BULBS = [
  { ...inYard({ x: PLAN.table.x + 0.2, z: PLAN.table.z }), y: 2.12, r: 3.8 },
  { ...inYard({ x: PLAN.garage.x, z: PLAN.garage.z + PLAN.garage.d / 2 + 0.3 }), y: 2.42, r: 4 },
  { ...inYard({ x: PLAN.long.x - PLAN.long.w / 2 - 0.25, z: (PLAN.long.ends.pig + PLAN.long.ends.cow) / 2 }), y: 2.15, r: 4 },
  { ...inYard({ x: (PLAN.farm.in.x0 + PLAN.farm.in.x1) / 2, z: PLAN.farm.z + 0.35 }), y: 2.12, r: 3.6 },
  // Under the two balconies, beside the doors into the half cellar.
  ...[[-0.72, HOUSE.side.f + 0.2], [2.72, HOUSE.side.k - 0.2]].map(([u, v]) => ({ ...inYard({ x: HOUSE.nought.x + u, z: HOUSE.nought.z + v }), y: 1.48, r: 2.2 })),
];

function bulbs(pen) {
  for (const { x, y, z } of BULBS) {
    pen.of(1).tone(1).box(x, y + 0.07, z, 0.03, 0.22, 0.03, '#2c2a28').drum(x, y + 0.06, z, 0.13, 0.03, 0.07, '#50606a', pen.blocks.grained ? 16 : 7, true);
    if (pen.blocks.grained) pen.of(KIND.lamp()).globe(x, y + 0.005, z, 0.036, 0.05, 0.036, '#f3e2b8', { sides: 10, rings: 8, taper: 0.25 });
    else pen.of(KIND.lamp()).ball(x, y, z, 0.06, 0.075, 0.06, '#f3e2b8');
  }
  pen.of(1);
}

/* Its vines are somebody else's to grow where they can be (nino7.js). */
function arbour(pen, roll, leaves) {
  const { minX, maxX, minZ, maxZ, h, xs, zs } = ARBOUR;
  xs.forEach((x, i) => {
    for (const z of zs) {
      pen.of(1).tone(1).box(x, 0, z, 0.09, h, 0.09, IRON);
      // The vine itself, as thick as an arm at the foot and never straight.
      let [px, pz] = [x + 0.12, z];
      let t = 0.055;
      for (let k = 0; k < 6; k += 1) {
        const [qx, qz] = [x + Math.sin(k * 1.9 + i + z) * 0.11, z + Math.cos(k * 1.9 + i + z) * 0.11];
        const [y0, y1] = [(k / 6) * h, ((k + 1) / 6) * h];
        for (const [ux, uz] of [[1, 0], [0, 1]]) {
          both(pen, [px - ux * t, y0, pz - uz * t], [px + ux * t, y0, pz + uz * t], [qx + ux * t * 0.85, y1, qz + uz * t * 0.85], [qx - ux * t * 0.85, y1, qz - uz * t * 0.85], '#6a5642');
        }
        [px, pz] = [qx, qz];
        t *= 0.88;
      }
    }
    pen.box(x, h, (minZ + maxZ) / 2, 0.06, 0.07, maxZ - minZ + 0.3, IRON, 'B');
  });
  for (const z of [zs[0], (zs[0] + zs[1]) / 2, zs[1], (zs[1] + zs[2]) / 2, zs[2]]) pen.box((minX + maxX) / 2, h + 0.06, z, maxX - minX + 0.3, 0.05, 0.05, IRON, 'B');
  // Rods along the wires, which are all there is to see in winter.
  for (let i = 0; i < 46; i += 1) {
    const z = roll.range(minZ - 0.1, maxZ + 0.1);
    const x = roll.range(minX, maxX - 1.2);
    const [b, w] = [roll.range(-0.3, 0.3), roll.range(1, 1.9)];
    both(pen, [x, h + 0.12, z], [x, h + 0.16, z], [x + w, h + 0.18 + b * 0.1, z + b], [x + w, h + 0.15 + b * 0.1, z + b], '#74604a');
  }
  // The leaves: a rough roof of them, thin enough to see the sky through.
  const greens = ['#6f9f45', '#7dad4e', '#5f8f3c', '#8aba58'];
  for (let i = 0; i < (leaves ? 760 : 0); i += 1) {
    const over = i % 5 !== 0;
    const x = roll.range(minX - 0.35, maxX + 0.35);
    const z = over ? roll.range(minZ - 0.35, maxZ + 0.35) : (i % 2 ? minZ - 0.25 : maxZ + 0.25);
    const y = over ? h + roll.range(0.08, 0.34) : h + roll.range(-0.35, 0.15);
    const a = roll() * Math.PI * 2;
    const k = roll.range(0.3, 0.48);
    const tip = [x + Math.sin(a) * k, y - k * roll.range(0.1, 0.55), z + Math.cos(a) * k];
    const [c, s] = [Math.cos(a) * k * 0.62, -Math.sin(a) * k * 0.62];
    const [l, r] = [[x + c, y, z + s], [x - c, y, z - s]];
    pen.of(KIND.falls(roll())).tone(roll.range(0.85, 1.15));
    const hex = roll.pick(greens);
    pen.tri(l, tip, r, hex).tri(r, tip, l, hex);
  }
  // And in autumn, what they are for: black, and some white.
  for (let i = 0; i < (pen.blocks.grained ? 0 : 84); i += 1) { // where the vines are grown, so are these (khonihomes.js)
    const x = roll.range(minX + 0.1, maxX - 0.1);
    const z = roll.range(minZ + 0.1, maxZ - 0.1);
    const white = i % 4 === 0;
    const y = h - 0.02 - roll.range(0, 0.08);
    pen.of(KIND.autumn()).tone(roll.range(0.85, 1.15));
    pen.drum(x, y - 0.1, z, 0.075, 0.05, 0.1, white ? '#c9c65a' : '#4a2a56', 5, false);
    const hex = white ? '#b5b54c' : '#3d2149';
    for (let n = 0; n < 5; n += 1) {
      const [a, b] = [(n / 5) * Math.PI * 2, ((n + 1) / 5) * Math.PI * 2];
      pen.tri([x + Math.sin(b) * 0.075, y - 0.1, z + Math.cos(b) * 0.075], [x + Math.sin(a) * 0.075, y - 0.1, z + Math.cos(a) * 0.075], [x, y - 0.3, z], hex);
    }
  }
  pen.of(1).tone(1);
  // A table and a bench, and a jug on it.
  const t = pen.from(TABLE.x, TABLE.z);
  t.box(0, 0.7, 0, TABLE.w, 0.05, TABLE.d, '#a8865a', 'B');
  for (const x of [-TABLE.w / 2 + 0.1, TABLE.w / 2 - 0.1]) t.box(x, 0, 0, 0.08, 0.7, TABLE.d - 0.12, '#8a6d47');
  t.box(0, 0.4, 0.6, TABLE.w, 0.05, 0.28, '#9a7a50', 'B');
  for (const x of [-TABLE.w / 2 + 0.14, TABLE.w / 2 - 0.14]) t.box(x, 0, 0.6, 0.07, 0.4, 0.22, '#8a6d47');
  t.drum(0.28, 0.75, 0.05, 0.055, 0.085, 0.1, '#a5532f', 7, false).drum(0.28, 0.85, 0.05, 0.085, 0.035, 0.1, '#a5532f', 7, true);
  t.drum(-0.2, 0.75, -0.06, 0.13, 0.15, 0.035, '#e9e4d6', 8, true);
  for (const [x, z, hex] of [[-0.25, -0.1, '#d8402c'], [-0.15, -0.02, '#e0503a'], [-0.18, -0.12, '#7fae4f']]) t.ball(x, 0.82, z, 0.045, 0.042, 0.045, hex);
}

/* -------------------------------------------------------------------- */
/* All of it, and what it stops                                           */
/* -------------------------------------------------------------------- */

/** Everything there that never changes but by the season, in one mesh. */
export function yardWorks(material, { vines = true } = {}) {
  return made('yard-works', material, 971, (pen, roll) => {
    fences(pen, roll);
    fold(pen, roll);
    maizeCrib(pen, roll);
    for (const { x, z, h } of STACKS) pen.drum(x, 0, z, 0.05, 0.035, h + 0.45, '#7b6a50', 5, true);
    arbour(pen, roll, vines);
    kennel(pen, roll);
    bulbs(pen);
  });
}

/** What of it is in her way, as rectangles on the yard's plan. */
export const WORKS = (() => {
  const t = 0.06;
  const box = (id, minX, maxX, minZ, maxZ, maxY) => ({ id, minX, maxX, minZ, maxZ, minY: 0, maxY });
  const round = (id, x, z, rx, rz, h) => box(id, x - rx, x + rx, z - rz, z + rz, h);
  const { maxX } = FOLD;
  return [
    ...FENCES.map(([xa, za, xb, zb]) => box('farm fence', Math.min(xa, xb) - (xa === xb ? t : 0), Math.max(xa, xb) + (xa === xb ? t : 0), Math.min(za, zb) - (za === zb ? t : 0), Math.max(za, zb) + (za === zb ? t : 0), PICKET)),
    box('hay rack', maxX - 0.6, maxX, (FOLD.minZ + FOLD.maxZ) / 2 - 1.9, (FOLD.minZ + FOLD.maxZ) / 2 + 0.9, 0.95),
    ...HUT.posts.map(([x, z]) => round('fold post', HUT.x + x, HUT.z + z, 0.06, 0.06, z < 0 ? HUT.low : HUT.high)),
    box('fold hut', HUT.x - HUT.w / 2, HUT.x + HUT.w / 2, HUT.z - HUT.d / 2, HUT.z - HUT.d / 2 + 0.1, HUT.low),
    round('crib', CRIB.x, CRIB.z, CRIB.w / 2, CRIB.d / 2, 2.1),
    ...STACKS.map((s) => round('haystack', s.x, s.z, s.r * 0.86, s.r * 0.86, s.h)),
    round('table', TABLE.x, TABLE.z + 0.2, TABLE.w / 2, TABLE.d / 2 + 0.24, 0.75),
    round('kennel', KENNEL.x, KENNEL.z, 0.55, 0.55, 0.95),
    ...ARBOUR.xs.flatMap((x) => ARBOUR.zs.map((z) => round('arbour', x, z, 0.07, 0.07, ARBOUR.h))),
  ];
})();

/* -------------------------------------------------------------------- */
/* The ground of the beds                                                 */
/* -------------------------------------------------------------------- */

/** A plot of dug soil in its bed, and a plot nobody has dug yet: white, to be
    given its colour where it is put. No snow lies on the first. */
export function plotGround(material) {
  const lay = (pen, roll, high, ridge) => {
    const [N, M] = [8, 4];
    const y = (i) => (i === 0 || i === N ? 0 : high + (i % 2 ? ridge : 0));
    for (let i = 0; i < N; i += 1) {
      for (let k = 0; k < M; k += 1) {
        const [x0, x1] = [PLOT_LONG * (k / M - 0.5), PLOT_LONG * ((k + 1) / M - 0.5)];
        const [z0, z1] = [PLOT_WIDE * (i / N - 0.5), PLOT_WIDE * ((i + 1) / N - 0.5)];
        pen.tone(roll.range(0.86, 1.08)).quad([x0, y(i + 1), z1], [x1, y(i + 1), z1], [x1, y(i), z0], [x0, y(i), z0], '#ffffff');
      }
    }
    pen.tone(1);
  };
  return {
    soil: made('soil', material, 981, (pen, roll) => lay(pen.of(KIND.dry()).made('soil'), roll, BED_HIGH - 0.03, 0.035)),
    turf: made('turf', material, 982, (pen, roll) => lay(pen.made('grass'), roll, 0.05, 0.012)),
  };
}

/* -------------------------------------------------------------------- */
/* What is in the garage                                                  */
/* -------------------------------------------------------------------- */

/** The rack on the roof of her car, at nought: two bars across on their feet,
    and slats along them for the crates to stand on. */
export function roofRack(material) {
  return made('roof-rack', material, 1021, (pen) => {
    for (const z of [-0.3, 0.3]) {
      pen.box(0, -0.02, z, 0.92, 0.035, 0.035, IRON);
      for (const x of [-0.4, 0.4]) pen.box(x, -0.08, z, 0.04, 0.07, 0.05, '#55585b');
    }
    for (let i = 0; i < 5; i += 1) pen.box((i - 2) * 0.21, 0.013, 0, 0.09, 0.02, 0.8, BOARDS[i % 3]);
    for (const x of [-0.47, 0.47]) pen.box(x, 0.03, 0, 0.025, 0.07, 0.8, IRON);
  });
}

const CRATE = { w: 0.6, d: 0.44, h: 0.24 };

/** One container of each thing there is to sell, standing on nought, and where
    in the storehouse the first, second and third of them go, on its own plan
    (garage.js) with its floor for nought. */
export function stores(material, { width, depth }, most = 6) {
  const crate = (pen, roll) => {
    const { w, d, h } = CRATE;
    pen.tone(1);
    for (const y of [0.015, 0.13]) pen.tone(roll.range(0.9, 1.08)).box(0, y, 0, w, 0.1, d, '#b08d5c', 'tb');
    for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) pen.tone(0.85).box(x * (w / 2 - 0.02), 0, z * (d / 2 - 0.02), 0.06, h + 0.01, 0.06, '#8f7148');
    pen.tone(1).quad([-w / 2, h - 0.05, d / 2], [w / 2, h - 0.05, d / 2], [w / 2, h - 0.05, -d / 2], [-w / 2, h - 0.05, -d / 2], '#4a3a26');
  };
  /* A crate of something, laid in it in rows. */
  const of = (across, deep, item) => (pen, roll) => {
    crate(pen, roll);
    for (let i = 0; i < across; i += 1) {
      for (let k = 0; k < deep; k += 1) {
        const at = pen.from((i - (across - 1) / 2) * ((CRATE.w - 0.12) / across) + roll.range(-0.012, 0.012), (k - (deep - 1) / 2) * ((CRATE.d - 0.08) / deep), 0, CRATE.h - 0.02);
        item(at.of(KIND.dry()).tone(roll.range(0.86, 1.12)), roll, i + k * across);
      }
    }
  };
  const tuft = (pen, roll, x, z, n, long, hexes) => {
    for (let i = 0; i < n; i += 1) {
      const a = roll() * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const tip = [x + c * long * 0.6, long * roll.range(0.5, 1), z + s * long * 0.6];
      both(pen, [x - s * 0.03, 0, z + c * 0.03], [x + s * 0.03, 0, z - c * 0.03], tip, tip, roll.pick(hexes));
    }
  };
  const what = {
    wheat: (pen) => {
      pen.ball(0, 0.125, 0, 0.32, 0.135, 0.24, '#c9b083', 0.05, 3);
      for (const s of [-1, 1]) pen.box(s * 0.3, 0.09, 0, 0.07, 0.08, 0.1, '#b39a6c', 'B');
      for (let i = 0; i < 4; i += 1) {
        const [x, y] = [(i - 1.5) * 0.045, 0.1 + (i % 2) * 0.035];
        pen.quad([x - 0.02, y, 0.246], [x + 0.02, y, 0.246], [x + 0.02, y + 0.05, 0.25], [x - 0.02, y + 0.05, 0.25], '#b8862a');
      }
    },
    greens: of(4, 2, (pen, roll) => tuft(pen, roll, 0, 0, 5, 0.17, ['#5f9f3c', '#76b34a', '#8cc45c', '#7a3f6a'])),
    corn: of(4, 2, (pen, roll) => {
      pen.ball(0, 0.02, 0, 0.05, 0.05, 0.12, roll.pick(['#f0c040', '#e8b030', '#f6d05a']));
      pen.tri([-0.05, 0.02, -0.03], [0.05, 0.02, -0.03], [0, 0.07, -0.15], '#a8b56a');
    }),
    cucumber: of(5, 2, (pen, roll) => pen.ball(0, 0.02, 0, 0.042, 0.042, 0.1, roll.pick(['#3f7d36', '#4c8c3e', '#356f31']))),
    carrot: of(5, 1, (pen, roll) => {
      pen.drum(0, -0.02, 0.1, 0.05, 0.038, 0.06, '#ea7a24', 6, true);
      pen.ball(0, 0.02, 0.02, 0.045, 0.04, 0.16, roll.pick(['#ea7a24', '#f08a34', '#dd6d1c']));
      tuft(pen, roll, 0, -0.15, 2, 0.14, ['#5f9f3c', '#76b34a']);
    }),
    tomato: of(4, 3, (pen, roll) => pen.ball(0, 0.02, 0, 0.062, 0.055, 0.06, roll.pick(['#d8402c', '#e0503a', '#c93622', '#e4702f']))),
    pumpkin: of(2, 1, (pen, roll) => {
      pen.ball(0, 0.07, 0, 0.15, 0.115, 0.15, roll.pick(['#e8842a', '#f09236', '#dc7620'])).ball(0, 0.07, 0, 0.12, 0.12, 0.155, '#e88a30');
      pen.box(0, 0.17, 0, 0.035, 0.07, 0.035, '#6f7a3a');
    }),
    aubergine: of(4, 2, (pen, roll) => {
      pen.ball(0, 0.02, 0.01, 0.052, 0.05, 0.1, roll.pick(['#43245a', '#512c6a', '#381d4c']));
      pen.ball(0, 0.03, -0.075, 0.034, 0.034, 0.03, '#5b7f3d');
    }),
    milk: (pen) => {
      pen.drum(0, 0, 0, 0.16, 0.16, 0.4, '#a9b0b5', 9, false).drum(0, 0.4, 0, 0.16, 0.085, 0.1, '#9aa1a6', 9, false).drum(0, 0.5, 0, 0.085, 0.1, 0.07, '#b4bbc0', 9, true);
      pen.drum(0, 0.3, 0, 0.168, 0.168, 0.03, '#8d9499', 9, false);
      for (const s of [-1, 1]) pen.box(s * 0.13, 0.45, 0, 0.03, 0.09, 0.06, '#8d9499', 'B');
    },
    egg: (pen, roll) => {
      pen.drum(0, 0, 0, 0.18, 0.23, 0.15, '#b8955c', 9, false).drum(0, 0.13, 0, 0.24, 0.24, 0.035, '#a58350', 9, false);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const r = i === 7 ? 0 : 0.135;
        pen.ball(Math.sin(a) * r, 0.15, Math.cos(a) * r, 0.05, 0.062, 0.05, roll.pick(['#f1e7d6', '#e4c9a2', '#faf4ea']));
      }
    },
    wool: (pen) => {
      for (const [x, z, k] of [[-0.13, 0.02, 1], [0.13, -0.02, 1.05], [0, 0.03, 1.12]]) pen.ball(x, 0.13, z, 0.2 * k, 0.135 * k, 0.21, '#f0ebdf', 0.14, x * 9 + 2);
      pen.box(0, 0.115, 0, 0.62, 0.03, 0.44, '#c4a878', 'tb');
    },
  };
  /* The vegetables along the back, in crates one on another; and down the side
     of the room what the animals give, out of the sun. */
  const [back, side] = [-depth / 2 + 0.62, width / 2 - 0.65];
  const crops = ['wheat', 'greens', 'corn', 'cucumber', 'carrot', 'tomato', 'pumpkin', 'aubergine'];
  const pile = (x, z, up) => Array.from({ length: most }, (_, i) => ({ x, y: up * i, z }));
  const spots = {
    milk: Array.from({ length: most }, (_, i) => ({ x: side - (i % 2) * 0.4, y: 0, z: -depth / 2 + 1.4 + Math.floor(i / 2) * 0.42 })),
    egg: pile(side + 0.05, -depth / 2 + 2.85, 0.17),
    wool: pile(side, -depth / 2 + 3.6, 0.25),
  };
  crops.forEach((key, i) => { spots[key] = pile((i - (crops.length - 1) / 2) * 0.67, back, CRATE.h + 0.02); });
  return Object.entries(what).map(([key, draw], i) => ({ key, mesh: made(`store-${key}`, material, 991 + i, (pen, roll) => draw(pen.of(KIND.dry()), roll)), spots: spots[key] }));
}
