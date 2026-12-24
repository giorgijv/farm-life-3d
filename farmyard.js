/* farmyard.js — what is built in the yard behind number 7, besides the two
 * buildings one can walk into (barn.js and stable.js): the boards round the
 * beds, the hen run, the crib the maize is kept in, the haystacks, the arbour
 * with the vines on it, and the hoops that go over the beds in winter.
 *
 * It is a yard of the west of Georgia. The ground is wet there, so what has to
 * keep dry stands on legs: the maize crib is a room of slats on four posts,
 * with the wind going through it. Vines are grown over whatever one walks
 * under. Hay is built up round a pole into a cone, and eaten from the bottom.
 *
 * All of it is drawn with the pen the rest of the town is (blocks.js), in the
 * yard's own ground plan (see `yard` in scene.js: the middle of the beds is
 * nought, the house is towards +z), and is one mesh for each thing that ever
 * changes by itself.
 */
import * as THREE from 'three';
import { Blocks, KIND } from './blocks.js';
import { madeOf } from './surfaces.js';
import { dice } from './khonihomes.js';
import { PLOT_LONG, PLOT_WIDE } from './crops.js';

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
/* The hens                                                              */
/* -------------------------------------------------------------------- */

/** Where the hen run is. The way in is on the side of the beds. */
export const RUN = { minX: 3.95, maxX: 6.75, minZ: -5.3, maxZ: -1.1, door: { z0: -2.5, z1: -1.4 }, coop: 1.15 };
/** Where in it a hen may walk. */
export const HENS = { minX: RUN.minX + 0.4, maxX: RUN.maxX - 0.35, minZ: RUN.minZ + RUN.coop + 0.45, maxZ: RUN.maxZ - 0.35 };

function henRun(pen, roll) {
  const { minX, maxX, minZ, maxZ, door, coop } = RUN;
  const h = 1.05;
  const wire = (xa, za, xb, zb) => {
    const l = Math.hypot(xb - xa, zb - za);
    const n = Math.max(1, Math.round(l / 1.1));
    for (let i = 0; i <= n; i += 1) {
      pen.tone(roll.range(0.85, 1.1)).box(xa + ((xb - xa) * i) / n, 0, za + ((zb - za) * i) / n, 0.07, h + roll.range(0.02, 0.12), 0.07, '#8d7a5e');
    }
    const m = Math.round(l / 0.2);
    pen.tone(1);
    const quad = (p, q, y0, y1) => both(pen, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], '#a9adae');
    for (const y of [0.12, 0.42, 0.72, 1.02]) quad([xa, za], [xb, zb], y, y + 0.012);
    const [dx, dz] = [((xb - xa) / l) * 0.008, ((zb - za) / l) * 0.008];
    for (let i = 1; i < m; i += 1) {
      const [x, z] = [xa + ((xb - xa) * i) / m, za + ((zb - za) * i) / m];
      quad([x - dx, z - dz], [x + dx, z + dz], 0.05, 1.03);
    }
  };
  wire(minX, minZ, minX, door.z0);
  wire(minX, door.z1, minX, maxZ);
  wire(minX, maxZ, maxX, maxZ);
  wire(maxX, maxZ, maxX, minZ);
  wire(maxX, minZ, minX, minZ);
  // Its gate, left open against the wire.
  const gate = pen.from(minX - 0.05, door.z0, -Math.PI / 2 - 0.25);
  for (const y of [0.1, 0.55, 0.95]) gate.box(-0.52, y, 0, 1.02, 0.05, 0.04, '#97835f', 'B');
  for (const x of [-0.02, -1.02]) gate.box(x, 0.06, 0, 0.05, 1, 0.045, '#97835f', 'B');
  // Scratched bare, with a dish of water and some straw about.
  pen.on('solid').quad([minX, 0.03, maxZ], [maxX, 0.03, maxZ], [maxX, 0.03, minZ], [minX, 0.03, minZ], '#a4926a');
  pen.drum(5.9, 0.03, -1.7, 0.17, 0.2, 0.08, '#8f9498', 8, true);
  for (let i = 0; i < 16; i += 1) {
    const [x, z, a] = [roll.range(minX + 0.2, maxX - 0.2), roll.range(minZ + 1.3, maxZ - 0.2), roll() * 6.28];
    const [c, s] = [Math.cos(a) * 0.16, Math.sin(a) * 0.16];
    pen.tri([x - c, 0.036, z - s], [x + s * 0.12, 0.036, z - c * 0.12], [x + c, 0.036, z + s], '#d6bd72');
    pen.tri([x - c, 0.036, z - s], [x + c, 0.036, z + s], [x + s * 0.12, 0.036, z - c * 0.12], '#d6bd72');
  }
  // The hen house, on legs, with its board to walk up.
  const w = maxX - minX - 0.5;
  const house = pen.from((minX + maxX) / 2, minZ + coop / 2 + 0.08);
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [-coop / 2 + 0.1, coop / 2 - 0.1]) house.box(x, 0, z, 0.09, 0.5, 0.09, '#7b6a50');
  house.box(0, 0.42, 0, w, 0.06, coop, '#7b6a50', 'B');
  const slope = (z) => 1.52 - ((z + coop / 2) / coop) * 0.3;
  planks(house.from(0, coop / 2), roll, -w / 2, w / 2, 0.48, slope(coop / 2), 0.05, 0.26);
  planks(house.from(0, -coop / 2, Math.PI), roll, -w / 2, w / 2, 0.48, slope(-coop / 2), 0.05, 0.26);
  planks(house.from(w / 2, 0, Math.PI / 2), roll, -coop / 2, coop / 2, 0.48, (u) => slope(-u), 0.05, 0.26);
  planks(house.from(-w / 2, 0, -Math.PI / 2), roll, -coop / 2, coop / 2, 0.48, (u) => slope(u), 0.05, 0.26);
  house.box(-w * 0.22, 0.5, coop / 2 + 0.03, 0.34, 0.42, 0.02, '#2c241c');
  for (const x of [w * 0.12, w * 0.3]) house.box(x, 0.78, coop / 2 + 0.03, 0.26, 0.24, 0.02, '#3b3229');
  const ramp = [[-w * 0.22 - 0.14, 0.5, coop / 2], [-w * 0.22 + 0.14, 0.5, coop / 2], [-w * 0.22 + 0.14, 0.04, coop / 2 + 0.95], [-w * 0.22 - 0.14, 0.04, coop / 2 + 0.95]];
  both(house, ...ramp, '#a08a66');
  for (let i = 1; i < 6; i += 1) house.box(-w * 0.22, 0.5 - (i / 6) * 0.46, coop / 2 + (i / 6) * 0.95, 0.28, 0.03, 0.03, '#7b6a50');
  const n = 4;
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [-w / 2 - 0.12 + ((w + 0.24) * i) / n, -w / 2 - 0.12 + ((w + 0.24) * (i + 1)) / n];
    house.tone(roll.range(0.88, 1.08));
    both(house, [a, 1.28, coop / 2 + 0.2], [b, 1.28, coop / 2 + 0.2], [b, 1.6, -coop / 2 - 0.12], [a, 1.6, -coop / 2 - 0.12], roll.pick(RUST));
  }
}

/* -------------------------------------------------------------------- */
/* The maize crib                                                        */
/* -------------------------------------------------------------------- */

/** Where it stands: its middle, and how big it is on the ground. */
export const CRIB = { x: 5.35, z: 1.5, w: 1.35, d: 2.5 };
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

export const STACKS = [{ x: -10.9, z: -4.35, r: 1.02, h: 2.9 }, { x: -8.35, z: -4.45, r: 0.92, h: 2.5 }];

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

/** Vines over the way from the byre to the house, and a table under them. */
export const ARBOUR = { minX: -4.4, maxX: 0.7, minZ: 3.75, maxZ: 5.65, h: 2.35, posts: 3 };
export const TABLE = { x: -3.05, z: 4.95, w: 1.3, d: 0.62 };

/** What there is to see by after dark: a bulb over the table, and one under the
    eaves of the byre and of the storehouse. The light they throw is thrown
    with the street lamps' (khonicentre.js). */
export const BULBS = [
  { x: -1.85, y: 2.12, z: 4.7, r: 4 },
  { x: -5.3, y: 2.15, z: 1.4, r: 3.8 },
  { x: 8.85, y: 2.3, z: 3.25, r: 3.2 },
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
  const { minX, maxX, minZ, maxZ, h, posts } = ARBOUR;
  for (let i = 0; i < posts; i += 1) {
    const x = minX + ((maxX - minX) * i) / (posts - 1);
    for (const z of [minZ, maxZ]) {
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
  }
  for (const z of [minZ, (minZ + maxZ) / 2, maxZ]) pen.box((minX + maxX) / 2, h + 0.06, z, maxX - minX + 0.3, 0.05, 0.05, IRON, 'B');
  // Rods along the wires, which are all there is to see in winter.
  for (let i = 0; i < 15; i += 1) {
    const z = roll.range(minZ - 0.1, maxZ + 0.1);
    const x = roll.range(minX, maxX - 1.2);
    const [b, w] = [roll.range(-0.3, 0.3), roll.range(1, 1.9)];
    both(pen, [x, h + 0.12, z], [x, h + 0.16, z], [x + w, h + 0.18 + b * 0.1, z + b], [x + w, h + 0.15 + b * 0.1, z + b], '#74604a');
  }
  // The leaves: a rough roof of them, thin enough to see the sky through.
  const greens = ['#6f9f45', '#7dad4e', '#5f8f3c', '#8aba58'];
  for (let i = 0; i < (leaves ? 330 : 0); i += 1) {
    const over = i % 5 !== 0;
    const x = roll.range(minX - 0.35, maxX + 0.35);
    const z = over ? roll.range(minZ - 0.35, maxZ + 0.35) : (i % 2 ? minZ - 0.25 : maxZ + 0.25);
    const y = over ? h + roll.range(0.08, 0.34) : h + roll.range(-0.35, 0.15);
    const a = roll() * Math.PI * 2;
    const k = roll.range(0.24, 0.4);
    const tip = [x + Math.sin(a) * k, y - k * roll.range(0.1, 0.55), z + Math.cos(a) * k];
    const [c, s] = [Math.cos(a) * k * 0.62, -Math.sin(a) * k * 0.62];
    const [l, r] = [[x + c, y, z + s], [x - c, y, z - s]];
    pen.of(KIND.falls(roll())).tone(roll.range(0.85, 1.15));
    const hex = roll.pick(greens);
    pen.tri(l, tip, r, hex).tri(r, tip, l, hex);
  }
  // And in autumn, what they are for: black, and some white.
  for (let i = 0; i < (pen.blocks.grained ? 0 : 26); i += 1) { // where the vines are grown, so are these (khonihomes.js)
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
    henRun(pen, roll);
    maizeCrib(pen, roll);
    for (const { x, z, h } of STACKS) pen.drum(x, 0, z, 0.05, 0.035, h + 0.45, '#7b6a50', 5, true);
    arbour(pen, roll, vines);
    bulbs(pen);
  });
}

/** What of it is in her way, as rectangles on the yard's plan. */
export const WORKS = (() => {
  const t = 0.05;
  const box = (id, minX, maxX, minZ, maxZ, maxY) => ({ id, minX, maxX, minZ, maxZ, minY: 0, maxY });
  const round = (id, x, z, rx, rz, h) => box(id, x - rx, x + rx, z - rz, z + rz, h);
  const list = [
    box('hen run', RUN.minX - t, RUN.minX + t, RUN.minZ, RUN.door.z0, 1.1),
    box('hen run', RUN.minX - t, RUN.minX + t, RUN.door.z1, RUN.maxZ, 1.1),
    box('hen run', RUN.minX, RUN.maxX, RUN.maxZ - t, RUN.maxZ + t, 1.1),
    box('hen run', RUN.maxX - t, RUN.maxX + t, RUN.minZ, RUN.maxZ, 1.1),
    box('hen house', RUN.minX, RUN.maxX, RUN.minZ - t, RUN.minZ + RUN.coop + 0.1, 1.6),
    round('crib', CRIB.x, CRIB.z, CRIB.w / 2, CRIB.d / 2, 2.1),
    ...STACKS.map((s) => round('haystack', s.x, s.z, s.r * 0.86, s.r * 0.86, s.h)),
    round('table', TABLE.x, TABLE.z + 0.2, TABLE.w / 2, TABLE.d / 2 + 0.24, 0.75),
  ];
  const { minX, maxX, minZ, maxZ, h, posts } = ARBOUR;
  for (let i = 0; i < posts; i += 1) for (const z of [minZ, maxZ]) list.push(round('arbour', minX + ((maxX - minX) * i) / (posts - 1), z, 0.07, 0.07, h));
  return list;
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
/* What is in the storehouse                                              */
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
    (barn.js) with its floor for nought. */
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
    milk: Array.from({ length: most }, (_, i) => ({ x: side - (i % 2) * 0.4, y: 0, z: -2.85 + Math.floor(i / 2) * 0.42 })),
    egg: pile(side + 0.05, -1.3, 0.17),
    wool: pile(side, -0.5, 0.25),
  };
  crops.forEach((key, i) => { spots[key] = pile((i - (crops.length - 1) / 2) * 0.67, back, CRATE.h + 0.02); });
  return Object.entries(what).map(([key, draw], i) => ({ key, mesh: made(`store-${key}`, material, 991 + i, (pen, roll) => draw(pen.of(KIND.dry()), roll)), spots: spots[key] }));
}
