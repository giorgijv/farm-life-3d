/* furnish.js — what stands in the farm house, upstairs and down.
 *
 * Where it stands and what it is made of, piece by piece, in the house's own
 * frame (indoors.js, which hands over what to build it with): x along the front,
 * z towards the street, and the floor at nought. Every way through was left
 * wide enough for somebody first, and the furniture put where there was room.
 */
import * as THREE from 'three';
import { paint, placed } from './signs.js';
import { noise, topLabelled } from './interiors.js';
import { HOUSE } from './plot.js';

const { PI } = Math;
/* What books are bound in. */
const BOUND = ['redCloth', 'quiltBlue', 'cream', 'quiltGreen', 'cushion', 'quiltDark', 'enamelBlue', 'walnutDark', 'clay', 'leaf', 'oak'];

export function furnish(h, floor) {
  const { kit, turned } = h;
  const { block, cylinder, solid, sw } = kit;
  const add = (g, colour) => kit.parts.atlas.push(paint(g, sw(colour)));
  /** A drum on its side, from one end to the other along z, or along x. */
  const lying = (colour, r, long, x, y, z, along = 'z', seg = 10, bulge = 0) => {
    const g = new THREE.CylinderGeometry(r, r, long, seg, bulge ? 4 : 1);
    if (bulge) { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i += 1) { const k = 1 + bulge * (1 - (p.getY(i) / (long / 2)) ** 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); }
    if (along === 'z') g.rotateX(PI / 2); else g.rotateZ(PI / 2);
    add(g.translate(x, y, z), colour);
  };
  const ring = (colour, r, t, x, y, z, flat = true, yaw = 0, seg = 16) => { const g = new THREE.TorusGeometry(r, t, 5, seg); if (flat) g.rotateX(PI / 2); else g.rotateY(yaw); add(g.translate(x, y, z), colour); };
  const ball = (colour, r, x, y, z, sy = 1) => add(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), colour);
  /** Fire: a tongue of it, or what it stands in. It has a stuff of its own, which is never still. */
  const tongue = (x, y, z, r, tall) => kit.parts.flame.push(new THREE.ConeGeometry(r, tall, 6).toNonIndexed().scale(0.7, 1, 1).translate(x, y + tall / 2, z));
  const embers = ([x0, x1], [y0, y1], [z0, z1]) => kit.parts.flame.push(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed().translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  const mat = (key, x, z, w, d) => kit.parts.atlas.push(placed(topLabelled(w, 0.012, d, kit.A.uv[key], sw('walnutDark')), x, 0.006, z));
  const legs = (colour, [x0, x1], y, [z0, z1], t = 0.03) => { for (const x of [x0 + t + 0.02, x1 - t - 0.02]) for (const z of [z0 + t + 0.02, z1 - t - 0.02]) block(colour, [x - t, x + t], [0, y], [z - t, z + t]); };
  const chair = (x, z, yaw, colour = 'walnut') => {
    const put = turned(x, z, yaw);
    put(colour, [-0.2, 0.2], [0.42, 0.46], [-0.2, 0.2]);
    for (const a of [-0.17, 0.17]) { put(colour, [a - 0.02, a + 0.02], [0, 0.42], [0.14, 0.18]); put(colour, [a - 0.02, a + 0.02], [0, 0.94], [-0.2, -0.16]); }
    for (const y of [0.62, 0.8]) put(colour, [-0.17, 0.17], [y, y + 0.09], [-0.195, -0.17]);
  };
  const pot = (x, y, z) => { cylinder('terracotta', 0.075, 0.055, 0.12, x, y, z, 8); for (let k = 0; k < 6; k += 1) ball(k % 3 ? 'leaf' : 'berry', 0.05, x + Math.cos(k) * 0.055, y + 0.17 + (k % 3) * 0.045, z + Math.sin(k) * 0.055); };
  /** A bed for one: the middle of its head, and which way it goes from there. */
  const bedstead = (x, z, yaw, wide, long, cover, dark) => {
    const put = turned(x, z, yaw); const [c, n] = [Math.cos(yaw), Math.sin(yaw)]; const w = wide / 2;
    put('walnut', [-w, w], [0, 0.86], [0, 0.06]); put('walnut', [-w, w], [0, 0.52], [long - 0.06, long]); put('walnutDark', [-w + 0.04, w - 0.04], [0.2, 0.34], [0.06, long - 0.06]);
    put('sheet', [-w + 0.03, w - 0.03], [0.34, 0.48], [0.06, long - 0.07]); put(cover, [-w, w], [0.46, 0.53], [0.62, long - 0.07]); for (const s of [-1, 1]) put(cover, [s * w - 0.012, s * w + 0.012], [0.24, 0.5], [0.62, long - 0.07]); put('pillow', [-w, w], [0.48, 0.54], [0.52, 0.64]);
    for (let k = 0; k < 3; k += 1) put(dark, [-w, w], [0.53, 0.534], [0.84 + k * 0.32, 0.92 + k * 0.32]);
    ball('pillow', 0.17, x + 0.32 * n, 0.53, z + 0.32 * c, 0.42); put('pillow', [-0.25, 0.25], [0.48, 0.58], [0.15, 0.47]);
  };
  /** What stands by a bed, with a lamp on it; `x` is its middle and `z` its back. */
  const nightTable = (x, z) => {
    block('walnut', [x - 0.19, x + 0.19], [0, 0.55], [z, z + 0.38]); block('oak', [x - 0.15, x + 0.15], [0.3, 0.48], [z + 0.38, z + 0.39]); cylinder('brass', 0.03, 0.06, 0.16, x, 0.55, z + 0.14, 8); cylinder('cream', 0.05, 0.1, 0.13, x, 0.71, z + 0.14, 10, true); kit.bulb(x, 0.74, z + 0.14, 0.035);
    block('redCloth', [x + 0.03, x + 0.13], [0.55, 0.58], [z + 0.22, z + 0.36]);
    solid('night table', [x - 0.21, x + 0.21], [z - 0.02, z + 0.4], 0.6);
  };
  const drawers = () => {
    block('oak', [-2.37, -1.27], [0.06, 0.84], [0.27, 0.68]); block('walnut', [-2.39, -1.25], [0.84, 0.88], [0.27, 0.71]);
    for (const y of [0.12, 0.36, 0.6]) for (const x of [-2.34, -1.8]) { block('walnut', [x, x + 0.5], [y, y + 0.2], [0.68, 0.69]); block('brass', [x + 0.22, x + 0.28], [y + 0.09, y + 0.12], [0.69, 0.71]); }
    { const put = turned(-2.05, 0.34, -0.1); put('walnutDark', [-0.13, 0.13], [0.88, 1.12], [-0.02, 0]); put('silver', [-0.1, 0.1], [0.91, 1.09], [0, 0.004]); }
    kit.basket(-1.52, 0.88, 0.48, 0.1, 'lemon');
    solid('drawers', [-2.41, -1.23], [0.26, 0.73], 0.9);
  };
  /** All that `fn` puts down, so much further along and back: what stands against a wall is given
      from where that wall was before the house was made larger. */
  const moved = (x, z, fn) => {
    const from = Object.fromEntries(Object.entries(kit.parts).map(([key, list]) => [key, list.length])); const n = kit.solids.length;
    fn();
    for (const [key, list] of Object.entries(kit.parts)) for (const g of list.slice(from[key] ?? 0)) g.translate(x, 0, z);
    for (const s of kit.solids.slice(n)) { s.x0 += x; s.x1 += x; s.z0 += z; s.z1 += z; }
  };
  /** Books, with their back to a wall: the middle of that and which way they look, how wide it is and
      how deep, how high each board of it is and the top, in how many bays, and which books. */
  const bookcase = (x, z, yaw, wide, deep, rows, high, bays, seed) => {
    const put = turned(x, z, yaw); const w = wide / 2; const bay = (wide - 0.035) / bays;
    put('walnutDark', [-w, w], [0, high], [0, 0.015]); put('walnut', [-w, w], [0, rows[0]], [0.015, deep - 0.03]); put('walnutDark', [-w - 0.02, w + 0.02], [high, high + 0.04], [0, deep]);
    for (let k = 0; k <= bays; k += 1) put('walnut', [k * bay - w, k * bay - w + 0.035], [rows[0], high], [0.015, deep - 0.02]);
    for (const y of rows.slice(1)) put('walnut', [0.035 - w, w - 0.035], [y - 0.025, y], [0.015, deep - 0.03]);
    rows.forEach((y, row) => { for (let side = 0; side < bays; side += 1) {
      const from = side * bay - w + 0.045; const n = seed + row * 40 + side * 20; const till = from + bay - 0.055 - 0.2 * noise(n + 5); let a = from;
      for (let k = 0; a < till; k += 1) {
        const [thick, tall] = [0.024 + noise(n + k * 3) * 0.026, 0.19 + noise(n + k * 7) * 0.085];
        put(BOUND[Math.floor(noise(n + k * 11) * BOUND.length)], [a, a + thick - 0.003], [y, y + tall], [0.05, deep - 0.11 + noise(n + k) * 0.03]); a += thick;
      }
      // The last of a row leans on the others.
      if (a < from + bay - 0.14) add(new THREE.BoxGeometry(0.032, 0.23, deep - 0.17).rotateZ(0.26).translate(a + 0.05, y + 0.118, deep / 2 - 0.025).rotateY(yaw).translate(x, 0, z), BOUND[n % BOUND.length]);
    } });
  };
  /** An upright piano, black, with its back to the wall behind: the middle of that, and where the wall is. */
  const piano = (x, z) => {
    const black = ([x0, x1], [y0, y1], [z0, z1]) => kit.parts.lacquer.push(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed().translate(x + (x0 + x1) / 2, (y0 + y1) / 2, z + (z0 + z1) / 2));
    const on = (colour, [x0, x1], ys, [z0, z1]) => block(colour, [x + x0, x + x1], ys, [z + z0, z + z1]);
    black([-0.7, 0.7], [0.03, 1.16], [0.02, 0.29]); black([-0.76, 0.76], [1.16, 1.195], [0, 0.37]); black([-0.7, 0.7], [0, 0.1], [0.02, 0.33]);
    for (const s of [-1, 1]) { const a = s * 0.72; black([a - 0.025, a + 0.025], [0, 1.16], [0, 0.35]); black([a - 0.025, a + 0.025], [0.56, 0.76], [0.35, 0.6]); black([a - 0.025, a + 0.025], [0, 0.56], [0.53, 0.59]); }
    // What the keys lie on, the lid of them put up, and the ledge the music stands on.
    black([-0.7, 0.7], [0.56, 0.64], [0.29, 0.6]); black([-0.7, 0.7], [0.68, 0.84], [0.31, 0.335]); black([-0.7, 0.7], [0.84, 0.86], [0.29, 0.38]); on('redCloth', [-0.67, 0.67], [0.64, 0.672], [0.4, 0.412]);
    // Fifty-two of the one, and thirty-six of the other: twos and threes, as from an A.
    const wide = 1.34 / 52;
    for (let k = 0; k < 52; k += 1) { const a = -0.67 + k * wide; on('china', [a + 0.0012, a + wide - 0.0012], [0.64, 0.668], [0.412, 0.575]); if (k < 51 && ![1, 4].includes(k % 7)) on('screen', [a + wide - 0.007, a + wide + 0.007], [0.668, 0.681], [0.412, 0.512]); }
    for (const a of [-0.1, 0, 0.1]) on('brass', [a - 0.022, a + 0.022], [0.05, 0.065], [0.33, 0.44]);
    // Two pages of something, a cloth over the top with what keeps the time on it, and somebody in a frame.
    for (const s of [-1, 1]) { const put = turned(x + s * 0.118, z + 0.345, s * -0.12); put('pillow', [-0.112, 0.112], [0.862, 1.15], [0, 0.004]); for (let k = 0; k < 5; k += 1) put('iron', [-0.09, 0.09], [0.905 + k * 0.048, 0.912 + k * 0.048], [0.004, 0.006]); }
    on('cloth', [-0.62, -0.16], [1.195, 1.2], [0.03, 0.375]); on('cloth', [-0.62, -0.16], [1.08, 1.2], [0.372, 0.377]);
    add(new THREE.CylinderGeometry(0.028, 0.075, 0.2, 4).rotateY(PI / 4).translate(x - 0.5, 1.3, z + 0.18), 'walnut'); on('brass', [-0.504, -0.496], [1.24, 1.38], [0.238, 0.242]);
    { const put = turned(x - 0.28, z + 0.16, 0.12); put('brass', [-0.08, 0.08], [1.2, 1.41], [-0.012, 0]); put('cream', [-0.062, 0.062], [1.22, 1.39], [0, 0.004]); put('sofaDark', [-0.035, 0.035], [1.24, 1.34], [0.004, 0.007]); }
    solid('piano', [x - 0.76, x + 0.76], [z, z + 0.61], 1.2);
    // And its stool, which goes up and down.
    cylinder('quiltDark', 0.17, 0.17, 0.06, x, 0.47, z + 0.84, 16); kit.parts.lacquer.push(new THREE.CylinderGeometry(0.185, 0.17, 0.04, 16).toNonIndexed().translate(x, 0.45, z + 0.84), new THREE.CylinderGeometry(0.03, 0.045, 0.36, 8).toNonIndexed().translate(x, 0.26, z + 0.84));
    for (const a of [0.5, 2.6, 4.7]) { const g = new THREE.BoxGeometry(0.04, 0.04, 0.24).translate(0, 0.06, 0.1).rotateX(0.25).rotateY(a).toNonIndexed(); kit.parts.lacquer.push(g.translate(x, 0.03, z + 0.84)); }
    solid('piano stool', [x - 0.19, x + 0.19], [z + 0.65, z + 1.03], 0.52);
  };
  let keys = null; // where the piano is, for whoever sits down at it
  const lamps = [];
  const lamp = (x, y, z, shade = 'cream', bright = 1) => {
    const top = floor === 'up' ? 2.6 : 2.2;
    block('cord', [x - 0.006, x + 0.006], [y + 0.16, top], [z - 0.006, z + 0.006]);
    cylinder(shade, 0.05, 0.19, 0.16, x, y, z, 12, true);
    kit.bulb(x, y + 0.02, z);
    lamps.push([x, y, z, bright]);
  };

  if (floor === 'up') {
    /* ---- The long room, where a table can be laid for as many as come ---- */
    // In the middle of it, so that there is a way round it: to the piano, and to all three doors.
    moved(0, 0.3, () => {
      mat('carpet2', 2.62, -0.2, 2.5, 1.55);
      const [tx, tz] = [[2.02, 3.22], [-0.6, 0.2]];
      legs('walnut', tx, 0.72, tz, 0.035);
      block('cloth', [tx[0] - 0.03, tx[1] + 0.03], [0.72, 0.755], [tz[0] - 0.03, tz[1] + 0.03]);
      block('cloth', [tx[0] - 0.03, tx[1] + 0.03], [0.5, 0.72], [tz[1] + 0.015, tz[1] + 0.03]);
      block('redCloth', [tx[0] - 0.032, tx[1] + 0.032], [0.53, 0.56], [tz[1] + 0.016, tz[1] + 0.034]);
      block('redCloth', [2.48, 2.76], [0.755, 0.76], [tz[0] - 0.03, tz[1] + 0.03]);
      for (const x of [2.27, 2.97]) { chair(x, 0.42, PI); chair(x, -0.82, 0); for (const z of [-0.42, 0.02]) { cylinder('china', 0.11, 0.09, 0.012, x, 0.757, z, 12); cylinder('china', 0.028, 0.02, 0.07, x + 0.17, 0.757, z, 6); } }
      kit.basket(2.62, 0.76, -0.2, 0.15, 'apple');
      cylinder('clay', 0.05, 0.075, 0.2, 2.36, 0.757, -0.3, 8); cylinder('clayDark', 0.035, 0.045, 0.06, 2.36, 0.957, -0.3, 8);
      solid('table', [1.99, 3.25], [-0.98, 0.58], 0.8);
    });
    /* Books, in the corner by the door. As high as her shoulder and no higher: she is to
       be seen over it when she is in the hall behind. */
    bookcase(1.32, -1.79, 0, 1.24, 0.34, [0.07, 0.43, 0.78, 1.12], 1.44, 2, 0);
    for (const [k, c] of [[0, 'quiltDark'], [1, 'enamelBlue'], [2, 'cream']]) block(c, [0.8 + k * 0.015, 1.06 - k * 0.02], [1.48 + k * 0.035, 1.515 + k * 0.035], [-1.72, -1.53]);
    cylinder('brass', 0.025, 0.07, 0.05, 1.6, 1.48, -1.62, 10); ball('quiltBlue', 0.1, 1.6, 1.64, -1.62); ring('brass', 0.115, 0.007, 1.6, 1.64, -1.62, false, 0.5, 18);
    solid('bookcase', [0.66, 1.96], [-1.79, -1.45], 1.48);
    // Then the door to the hall behind, and on the other side of it what is played on.
    piano(3.71, -1.79); keys = [3.71, -1.79];
    // Under the window on the right a sideboard, with what is listened to.
    {
      const [x, z] = [4.56, 1.2]; const put = turned(x, z, -PI / 2);
      put('walnut', [-0.41, 0.41], [0.08, 0.8], [0, 0.38]); put('walnutDark', [-0.42, 0.42], [0.8, 0.84], [0, 0.41]);
      for (const s of [-1, 1]) { put('oak', [s * 0.185 - 0.165, s * 0.185 + 0.165], [0.14, 0.74], [0.38, 0.39]); put('brass', [s * 0.05 - 0.015, s * 0.05 + 0.015], [0.44, 0.48], [0.39, 0.41]); }
      put('oak', [-0.31, 0.05], [0.84, 1.04], [0.07, 0.24]); put('cream', [-0.28, -0.11], [0.87, 1.01], [0.24, 0.245]); for (const a of [-0.06, 0.01]) put('brass', [a - 0.014, a + 0.014], [0.92, 0.948], [0.24, 0.255]);
      pot(x - 0.2, 0.84, z + 0.25);
      solid('sideboard', [4.15, 4.56], [z - 0.42, z + 0.42], 0.84);
    }
    // The cupboard for the good china, between the two windows.
    moved(0.4, 0, () => {
      block('walnut', [3.78, 4.16], [0, 0.85], [-0.6, 0.6]); block('walnut', [3.86, 4.16], [0.85, 1.9], [-0.6, 0.6]); block('walnutDark', [3.74, 4.16], [1.9, 1.96], [-0.64, 0.64]);
      for (const z of [-0.29, 0.29]) { block('screen', [3.85, 3.86], [0.95, 1.82], [z - 0.24, z + 0.24]); for (const y of [1.02, 1.32, 1.6]) for (const k of [-0.13, 0, 0.13]) { const g = new THREE.CylinderGeometry(0.055, 0.055, 0.012, 10); g.rotateZ(PI / 2 - 0.25); add(g.translate(3.842, y, z + k), k ? 'china' : 'chinaBlue'); } block('oak', [3.77, 3.78], [0.1, 0.78], [z - 0.24, z + 0.24]); }
      solid('cupboard', [3.76, 4.16], [-0.62, 0.62], 1.96);
    });
    h.hang('r', 0, 2.24, 0.3, 0.3, kit.A.uv.clock);
    /* And the couch, with its back to the bedrooms: from the door there as far as leaves
       room to come round it from the door in front. */
    {
      const [mid, half] = [0.43, 0.76]; const put = turned(0.66, mid, PI / 2);
      put('sofaDark', [-half, half], [0.1, 0.3], [0, 0.55]); put('sofaDark', [-half, half], [0.3, 0.82], [0, 0.16]);
      for (const s of [-1, 1]) { put('sofaDark', [s * (half - 0.08) - 0.08, s * (half - 0.08) + 0.08], [0.1, 0.58], [0, 0.57]); put('sofa', [s * 0.3 - 0.295, s * 0.3 + 0.295], [0.3, 0.43], [0.15, 0.56]); put('sofa', [s * 0.3 - 0.285, s * 0.3 + 0.285], [0.43, 0.79], [0.14, 0.23]); }
      for (const [a, c, k] of [[-0.42, 'cushion', 0.22], [0.4, 'redCloth', -0.18]]) add(new THREE.BoxGeometry(0.34, 0.32, 0.09).rotateX(-0.28).rotateY(PI / 2 + k).translate(0.66 + 0.31, 0.58, mid - a), c);
      for (const a of [-half + 0.07, half - 0.07]) for (const c of [0.06, 0.49]) put('walnutDark', [a - 0.025, a + 0.025], [0, 0.1], [c - 0.025, c + 0.025]);
      solid('couch', [0.66, 1.24], [mid - half - 0.02, mid + half + 0.02], 0.82);
    }

    /* ---- The other bedroom, for whoever comes to stay: two beds in it ------- */
    mat('carpet', -1.95, -1.12, 1.7, 0.85);
    bedstead(-3.7, -3.54, 0, 0.9, 1.94, 'quiltBlue', 'cream'); solid('bed by the window', [-4.16, -3.24], [-3.56, -1.58], 0.6);
    bedstead(-4.14, -0.28, PI / 2, 0.84, 1.94, 'quiltGreen', 'cushion'); solid('bed by the wall', [-4.16, -2.18], [-0.72, 0.14], 0.6);
    block('walnut', [-4.14, -3.84], [0, 0.52], [-1.06, -0.75]); cylinder('brass', 0.025, 0.05, 0.13, -3.99, 0.52, -0.9, 8); cylinder('cream', 0.045, 0.085, 0.11, -3.99, 0.65, -0.9, 10, true); kit.bulb(-3.99, 0.68, -0.9, 0.03);
    // Under the window what they came with, and a chair to put a coat over.
    moved(0, -0.5, () => {
      block('leather', [-3.04, -2.42], [0.02, 0.24], [-3.02, -2.66]); for (const x of [-2.9, -2.56]) block('brass', [x - 0.03, x + 0.03], [0.12, 0.18], [-2.66, -2.645]); block('coat2', [-2.98, -2.48], [0.24, 0.38], [-3.0, -2.7]); block('brass', [-2.8, -2.66], [0.38, 0.42], [-2.86, -2.83]);
      solid('suitcase', [-3.06, -2.4], [-3.06, -2.64], 0.4);
    });
    // The sewing machine, on its own table; and what is being let out for the third time.
    block('oak', [-1.42, -0.42], [0.68, 0.72], [-1.79, -1.36]); legs('stoveIron', [-1.42, -0.42], 0.68, [-1.79, -1.36], 0.018); block('stoveIron', [-1.36, -0.48], [0.14, 0.17], [-1.62, -1.5]);
    block('iron', [-1.12, -0.74], [0.72, 0.75], [-1.68, -1.5]); block('iron', [-0.82, -0.74], [0.75, 0.96], [-1.63, -1.55]); block('iron', [-1.12, -0.74], [0.92, 0.98], [-1.63, -1.55]); block('iron', [-1.12, -1.06], [0.78, 0.98], [-1.63, -1.55]); ring('brass', 0.07, 0.012, -0.71, 0.92, -1.59, false, PI / 2, 14);
    block('cushion', [-1.4, -1.14], [0.72, 0.735], [-1.62, -1.38]); block('cushion', [-1.4, -1.14], [0.46, 0.72], [-1.365, -1.355]);
    solid('sewing table', [-1.44, -0.4], [-1.79, -1.34], 0.9);
    chair(-0.14, -1.55, -PI / 2); solid('sewing chair', [-0.36, 0.08], [-1.78, -1.32], 0.5);
    // Low, beside the door to the other bedroom: books nobody has taken back.
    block('oak', [-2.14, -1.26], [0, 0.5], [-0.12, 0.13]); block('walnut', [-2.16, -1.24], [0.5, 0.53], [-0.14, 0.13]);
    for (let k = 0; k < 9; k += 1) { if (noise(k * 7) < 0.14) continue; const tall = 0.17 + noise(k * 3) * 0.07; block(['redCloth', 'enamelBlue', 'cream', 'leaf', 'cushion', 'quiltDark'][Math.floor(noise(k * 5) * 6)], [-2.1 + k * 0.062, -2.05 + k * 0.062], [0.53, 0.53 + tall], [-0.08, 0.07]); }
    kit.basket(-1.4, 0.53, -0.01, 0.1, 'garlic');
    solid('bookshelf', [-2.17, -1.23], [-0.16, 0.14], 0.7);
    h.hang('l', -2.62, 1.6, 0.3, 0.38, kit.A.uv['photo:two']); h.hang('l', -0.4, 1.55, 0.46, 0.34, kit.A.uv['photo:hills']);

    /* ---- The bedroom ------------------------------------------------------ */
    mat('carpet', -1.35, 1.2, 1.7, 0.85);
    block('walnut', [-4.14, -2.9], [0, 0.98], [0.28, 0.36]); block('walnut', [-4.14, -2.9], [0, 0.6], [2.22, 2.29]); block('walnutDark', [-4.1, -2.94], [0.2, 0.34], [0.36, 2.22]);
    block('sheet', [-4.09, -2.95], [0.34, 0.5], [0.36, 2.2]); block('quilt', [-4.12, -2.92], [0.48, 0.55], [0.82, 2.22]); block('quilt', [-2.94, -2.91], [0.24, 0.5], [0.82, 2.22]); block('pillow', [-4.12, -2.92], [0.5, 0.56], [0.72, 0.84]);
    for (let a = 0; a < 4; a += 1) for (let b = 0; b < 3; b += 1) { const put = turned(-3.84 + b * 0.32, 1.04 + a * 0.32, PI / 4); put((a + b) % 2 ? 'quiltDark' : 'cushion', [-0.075, 0.075], [0.55, 0.555], [-0.075, 0.075]); }
    for (const x of [-3.81, -3.24]) { ball('pillow', 0.17, x, 0.56, 0.56, 0.45); block('pillow', [x - 0.22, x + 0.22], [0.5, 0.6], [0.4, 0.7]); }
    solid('bed', [-4.16, -2.88], [0.26, 2.31], 0.6);
    nightTable(-2.65, 0.28);
    drawers();
    block('barrelDark', [0, 0.53], [0, 0.42], [0.92, 1.72]); block('barrel', [-0.02, 0.54], [0.42, 0.5], [0.9, 1.74]); for (const z of [1.08, 1.56]) block('iron', [-0.025, 0.545], [0, 0.505], [z - 0.02, z + 0.02]);
    solid('chest', [-0.04, 0.54], [0.88, 1.76], 0.5);
    chair(-3.78, 2.74, PI, 'oak'); block('jeans', [-3.93, -3.63], [0.46, 0.5], [2.62, 2.88]); solid('chair', [-4, -3.56], [2.52, 2.96], 0.5);

    /* ---- And the halls --------------------------------------------------- */
    mat('carpet2', 0.9, 2.52, 2.6, 0.55);
    moved(0.4, 0, () => {
      block('walnut', [4.1, 4.16], [1.62, 1.72], [2.05, 2.95]);
      for (const [z, c, long] of [[2.2, 'coat', 0.78], [2.48, 'coat2', 0.62], [2.76, 'coat', 0.5]]) { block('brass', [4.06, 4.12], [1.66, 1.69], [z - 0.015, z + 0.015]); block(c, [3.98, 4.1], [1.66 - long, 1.62], [z - 0.11, z + 0.11]); }
      for (const z of [2.2, 2.32]) { block('bootBlack', [3.98, 4.12], [0, 0.07], [z - 0.04, z + 0.04]); block('bootBlack', [4.05, 4.12], [0.07, 0.26], [z - 0.04, z + 0.04]); }
    });
    block('oak', [2.7, 3.75], [0.4, 0.44], [1.92, 2.2]); legs('oak', [2.7, 3.75], 0.4, [1.92, 2.2]); ball('cushion', 0.13, 3.1, 0.47, 2.05, 0.35);
    solid('hall bench', [2.68, 3.77], [1.91, 2.22], 0.44);
    cylinder('wicker', 0.11, 0.09, 0.4, 2.2, 0, 2.05, 10, true); for (const k of [0, 1]) block(k ? 'iron' : 'redCloth', [2.16 + k * 0.05, 2.19 + k * 0.05], [0.05, 0.8], [2.03 + k * 0.03, 2.06 + k * 0.03]); solid('umbrellas', [2.08, 2.32], [1.92, 2.18], 0.8);
    /* The hall behind is wide enough for one more to sleep in: a bed along the wall under the
       window, and past it still the way from the door to the bedroom. */
    bedstead(-0.84, -3.1, PI / 2, 0.9, 2, 'quilt', 'cushion'); solid('bed in the hall', [-0.86, 1.18], [-3.56, -2.64], 0.6);
    /* More books, right of the door behind: a tall one between it and the corner, and a low one
       along the wall, with what has just come in from the garden put down on it. */
    bookcase(4.32, -3.56, 0, 0.44, 0.3, [0.07, 0.4, 0.73, 1.06, 1.39], 1.72, 1, 300); solid('books in the hall', [4.08, 4.56], [-3.56, -3.26], 1.76);
    bookcase(4.56, -2.46, -PI / 2, 0.98, 0.28, [0.07, 0.4], 0.72, 2, 600); solid('low books in the hall', [4.28, 4.56], [-2.97, -1.95], 0.76);
    kit.basket(4.42, 0.76, -2.7, 0.13, 'tomato'); kit.basket(4.42, 0.76, -2.24, 0.13, 'cabbage');
    for (const z of [2.45, 2.57]) { block('hose', [z - 0.04, z + 0.04], [0, 0.07], [-3.52, -3.36]); block('hose', [z - 0.04, z + 0.04], [0.07, 0.3], [-3.52, -3.44]); }
    block('rakeWood', [2.2, 2.225], [0.1, 1.5], [-3.54, -3.515]); block('broom', [2.1, 2.325], [0, 0.26], [-3.55, -3.5]);
    h.hang('k', -1.4, 1.55, 0.5, 0.38, kit.A.uv['photo:all']); h.hang('k', 2.35, 1.72, 0.46, 0.34, kit.A.uv['photo:hills']);
    for (const [side, along] of HOUSE.panes) h.window(side, along);
    lamp(2.62, 1.98, 0.1, 'redCloth', 0.62); lamp(-2.7, 2.02, -1.3); lamp(-2.3, 2.02, 1.5); lamp(-0.4, 2.1, 2.46);
    return { lamps, power: 0.8, keys };
  }

  /** Half a drum up against the wall to the right, its round side to the room. */
  const bow = (colour, r, tall, x, y, z, seg = 12) => add(new THREE.CylinderGeometry(r, r, tall, seg, 1, false, PI, PI).translate(x, y + tall / 2, z), colour);
  /** Three litres of something, with the fruit that is in it showing, and a tin lid. */
  const compote = (x, y, z, colour) => { cylinder(colour, 0.078, 0.074, 0.19, x, y, z, 9); cylinder('glass', 0.046, 0.076, 0.04, x, y + 0.19, z, 9, true); cylinder('tin', 0.052, 0.052, 0.02, x, y + 0.222, z, 9); };
  const stool = (x, z) => { cylinder('walnut', 0.17, 0.17, 0.04, x, 0.42, z, 10); for (const a of [0.4, 2.5, 4.6]) { const [c, n] = [Math.cos(a) * 0.11, Math.sin(a) * 0.11]; block('walnut', [x + c - 0.018, x + c + 0.018], [0, 0.42], [z + n - 0.018, z + n + 0.018]); } solid('stool', [x - 0.18, x + 0.18], [z - 0.18, z + 0.18], 0.46); };

  /* ---- Below: the kitchen, as it was drawn, and it is the only one ------------ */
  /* Down the left wall, first, what is eaten off: a cupboard with doors to the
     height of a table, and over it a rack that goes back as it goes up, with plates
     leaning in it and cups on hooks under its edges. */
  {
    const [mid, half] = [-2.7, 0.79]; const put = turned(-4.16, mid, PI / 2);
    put('oak', [-half, half], [0.06, 0.84], [0, 0.44]); put('walnut', [-half - 0.02, half + 0.02], [0.84, 0.88], [0, 0.48]);
    for (let k = 0; k < 4; k += 1) { const x = -half + 0.03 + k * 0.385; put('enamelBlue', [x, x + 0.365], [0.12, 0.78], [0.44, 0.452]); put('brass', [x + (k % 2 ? 0.03 : 0.31), x + (k % 2 ? 0.055 : 0.335)], [0.46, 0.54], [0.452, 0.475]); }
    put('walnutDark', [-half, half], [0.88, 1.9], [0, 0.015]); put('oak', [-half - 0.02, half + 0.02], [1.9, 1.93], [0, 0.06]);
    for (const x of [-half, half]) for (const [y0, y1, deep] of [[0.88, 1.22, 0.25], [1.22, 1.58, 0.19], [1.58, 1.9, 0.05]]) put('oak', [x - 0.018, x + 0.018], [y0, y1], [0, deep]);
    const plate = (x, y, z, r, c) => { const g = new THREE.CylinderGeometry(r, r * 0.66, 0.018, 16).rotateZ(-PI / 2 + 0.62); add(g.translate(-4.16 + z, y + r * 0.84, mid - x), c); };
    for (const [y, deep, r, first] of [[1.2, 0.25, 0.125, 0], [1.56, 0.19, 0.105, 1]]) {
      put('oak', [-half, half], [y, y + 0.022], [0, deep]); put('walnut', [-half, half], [y + 0.022, y + 0.05], [deep - 0.014, deep]);
      const n = first ? 7 : 6; for (let k = 0; k < n; k += 1) plate(-0.63 + (k * 1.26) / (n - 1), y + 0.022, 0.115, r, (k + first) % 2 ? 'china' : 'chinaBlue');
      for (let k = 0; k < 8; k += 1) { const x = -0.68 + k * 0.195; cylinder(['china', 'enamelBlue', 'china', 'redCloth'][(k + first) % 4], 0.036, 0.03, 0.065, -4.16 + deep + 0.02, y - 0.075, mid - x, 8); }
    }
    // On the top of it a pile of plates, bowls one in another, the jug, and at the near end of it cups.
    for (let k = 0; k < 6; k += 1) cylinder(k % 2 ? 'chinaBlue' : 'china', 0.115, 0.09, 0.013, -3.83, 0.88 + k * 0.014, -3.24, 14);
    for (let k = 0; k < 3; k += 1) cylinder(k % 2 ? 'mint' : 'cream', 0.1, 0.06, 0.06, -3.82, 0.88 + k * 0.022, -2.92, 12); cylinder('clay', 0.05, 0.08, 0.2, -3.83, 0.88, -2.62, 9); cylinder('clayDark', 0.035, 0.045, 0.05, -3.83, 1.08, -2.62, 8);
    for (const [x, z] of [[-3.8, -2.36], [-3.9, -2.28], [-3.79, -2.18], [-3.9, -2.08], [-3.79, -2]]) cylinder(x < -3.85 ? 'chinaBlue' : 'china', 0.04, 0.03, 0.07, x, 0.88, z, 9);
    solid('dish cupboard', [-4.16, -3.67], [mid - half - 0.03, mid + half + 0.03], 1.94);
  }
  // In front of it on the same wall the gas: four rings and an oven, and the kettle on.
  {
    const put = turned(-4.16, -0.4, PI / 2); const at = (x, z) => [-4.16 + z, -0.4 - x];
    put('iron', [-0.29, 0.29], [0, 0.06], [0.03, 0.58]); put('enamel', [-0.31, 0.31], [0.06, 0.87], [0.02, 0.62]); put('iron', [-0.31, 0.31], [0.87, 0.89], [0.02, 0.62]); put('enamel', [-0.31, 0.31], [0.89, 1.1], [0.02, 0.05]);
    put('white', [-0.28, 0.28], [0.14, 0.62], [0.62, 0.636]); put('screen', [-0.19, 0.19], [0.24, 0.5], [0.636, 0.642]); put('chrome', [-0.22, 0.22], [0.65, 0.675], [0.655, 0.68]); for (const x of [-0.2, 0.2]) put('chrome', [x - 0.012, x + 0.012], [0.65, 0.675], [0.62, 0.66]);
    for (let k = 0; k < 5; k += 1) put(k === 2 ? 'sprayYellow' : 'iron', [-0.235 + k * 0.105, -0.185 + k * 0.105], [0.75, 0.8], [0.62, 0.65]);
    for (const x of [-0.145, 0.145]) for (const z of [0.18, 0.46]) { const [a, b] = at(x, z); ring('soot', 0.075, 0.012, a, 0.905, b); put('soot', [x - 0.105, x + 0.105], [0.905, 0.918], [z - 0.007, z + 0.007]); put('soot', [x - 0.007, x + 0.007], [0.905, 0.918], [z - 0.105, z + 0.105]); }
    { const [a, b] = at(-0.145, 0.46); ring('carboyBlue', 0.05, 0.011, a, 0.9, b, true, 0, 12); cylinder('enamelBlue', 0.07, 0.105, 0.14, a, 0.92, b, 12); cylinder('enamelBlue', 0.02, 0.066, 0.035, a, 1.06, b, 12); ball('iron', 0.016, a, 1.1, b); ring('iron', 0.075, 0.008, a, 1.07, b, false, 0, 12); }
    { const [a, b] = at(0.145, 0.18); cylinder('silver', 0.125, 0.125, 0.17, a, 0.92, b, 14); cylinder('steel', 0.13, 0.13, 0.015, a, 1.09, b, 14); ball('iron', 0.018, a, 1.12, b); for (const k of [-1, 1]) block('iron', [a - 0.02, a + 0.02], [1.02, 1.04], [b + k * 0.14 - 0.015, b + k * 0.14 + 0.015]); }
    solid('gas oven', [-4.16, -3.52], [-0.72, -0.08], 0.9);
    // It comes out of the wall in a yellow pipe, by way of a tap and what counts it.
    block('sprayYellow', [-4.155, -4.13], [0.5, 1.5], [-0.955, -0.93]); block('sprayYellow', [-4.155, -4.13], [0.5, 0.525], [-0.94, -0.7]); block('redCloth', [-4.14, -4.06], [0.86, 0.885], [-0.955, -0.93]);
    block('galv', [-4.155, -4.0], [1.32, 1.6], [-1.09, -0.8]); block('white', [-4, -3.995], [1.44, 1.53], [-1.03, -0.86]); block('sprayYellow', [-4.155, -4.13], [1.6, 2.2], [-0.955, -0.93]);
    // And two pans on their nails over it.
    for (const [z, r] of [[-0.56, 0.1], [-0.28, 0.125]]) { const g = new THREE.CylinderGeometry(r, r * 0.86, 0.035, 14).rotateZ(-PI / 2); add(g.translate(-4.13, 1.42, z), 'soot'); block('soot', [-4.145, -4.125], [1.42 + r, 1.42 + r + 0.18], [z - 0.014, z + 0.014]); }
  }
  /* Under the window, and on from it to the corner, one long top: what is kept cold
     and what is kept dry under the one end, and the sink in the other. */
  moved(0, -0.5, () => {
    block('white', [-3.0, 0.06], [0.06, 0.86], [-3.06, -2.52]); block('iron', [-3.0, 0.06], [0, 0.06], [-3.06, -2.58]); block('marble', [-3.02, 0.08], [0.86, 0.9], [-3.06, -2.47]); block('marble', [-3.02, 0.08], [0.9, 0.98], [-3.06, -3.045]);
    block('enamel', [-2.98, -2.42], [0.08, 0.84], [-2.52, -2.485]); block('chrome', [-2.5, -2.47], [0.5, 0.76], [-2.485, -2.455]); block('steel', [-2.98, -2.42], [0.62, 0.63], [-2.485, -2.482]); block('chromeDark', [-2.93, -2.8], [0.74, 0.77], [-2.485, -2.48]);
    for (let k = 0; k < 5; k += 1) { const x = -2.4 + k * 0.49; block('enamelBlue', [x, x + 0.47], [0.1, 0.82], [-2.52, -2.505]); block('chrome', [x + (k % 2 ? 0.05 : 0.38), x + (k % 2 ? 0.09 : 0.42)], [0.6, 0.72], [-2.505, -2.48]); }
    block('steel', [-1.3, -0.08], [0.9, 0.907], [-2.98, -2.55]); block('chromeDark', [-1.24, -0.72], [0.907, 0.911], [-2.93, -2.6]); block('soot', [-1.0, -0.96], [0.911, 0.913], [-2.78, -2.74]); for (let k = 0; k < 7; k += 1) block('chromeDark', [-0.62 + k * 0.075, -0.606 + k * 0.075], [0.907, 0.912], [-2.92, -2.6]);
    block('chrome', [-0.99, -0.965], [0.9, 1.18], [-3.02, -2.995]); block('chrome', [-0.99, -0.965], [1.155, 1.18], [-3.02, -2.8]); for (const [x, c] of [[-1.06, 'carboyBlue'], [-0.895, 'redCloth']]) ball(c, 0.022, x, 0.94, -3.0);
    // What has been washed up, stood to dry; and the brush.
    for (let k = 0; k < 5; k += 1) { const g = new THREE.CylinderGeometry(0.105, 0.08, 0.012, 14).rotateZ(PI / 2 - 0.12); add(g.translate(-0.5 + k * 0.06, 1.01, -2.77), k % 2 ? 'chinaBlue' : 'china'); } cylinder('pinkIcing', 0.034, 0.03, 0.08, -0.16, 0.907, -2.68, 8); cylinder('medGreen', 0.026, 0.03, 0.13, -0.68, 0.907, -2.99, 8);
    // And on the dry end bread, what goes with it, and something green in the window.
    block('oak', [-2.92, -2.52], [0.9, 0.92], [-2.9, -2.6]); lying('crust', 0.062, 0.26, -2.74, 0.975, -2.76, 'x', 9, 0.12); block('silver', [-2.62, -2.46], [0.92, 0.924], [-2.665, -2.64]); kit.basket(-2.2, 0.9, -2.72, 0.13, 'tomato'); pot(-1.98, 0.9, -2.94); pot(-2.42, 0.9, -2.95);
    cylinder('clay', 0.055, 0.045, 0.13, -1.66, 0.9, -2.9, 9); for (const [x, z, t] of [[-1.68, -2.9, 0.27], [-1.64, -2.92, 0.3], [-1.66, -2.87, 0.25]]) block('rakeWood', [x - 0.008, x + 0.008], [0.95, 0.9 + t], [z - 0.008, z + 0.008]); kit.jar(-1.5, 0.9, -2.93, 'honeyJar', 'cream');
    solid('sink', [-3.02, 0.08], [-3.06, -2.46], 0.9);
    // What was threaded and dipped in the autumn, and what was plaited, hung over it to dry.
    block('oak', [-1.36, -0.12], [1.86, 1.89], [-3.06, -3.01]);
    for (let k = 0; k < 5; k += 1) { cylinder(k % 2 ? 'churchkhela' : 'churchkhela2', 0.02, 0.026, 0.36, -1.3 + k * 0.075, 1.46, -3.02, 6); block('cord', [-1.304 + k * 0.075, -1.296 + k * 0.075], [1.8, 1.87], [-3.024, -3.016]); }
    for (let k = 0; k < 9; k += 1) ball('garlic', 0.036, -0.72 + (k % 2) * 0.05, 1.8 - k * 0.045, -3.01); for (let k = 0; k < 11; k += 1) { const g = new THREE.ConeGeometry(0.016, 0.085, 5).rotateX(PI).rotateZ((k % 2 ? 1 : -1) * 0.7); add(g.translate(-0.32 + (k % 2) * 0.04, 1.8 - k * 0.036, -3.01), 'berry'); }
  });
  h.hang('l', -1.2, 1.62, 0.2, 0.27, kit.A.uv.calendar, 'white');
  /* The fire, in the corner to the living room: a round hearth of brick, knee high
     and open on every side but that of the wall. What there was of a hood over it has been
     cut away where the walls are, or there would be nothing to see of it. */
  {
    const [x, y, z] = [0.54, 0.4, -0.42]; // `y` is what the fire lies on
    bow('stone', 0.54, 0.35, x, 0, z, 14); bow('limeDark', 0.58, 0.05, x, 0.35, z, 14); bow('soot', 0.43, 0.012, x, y, z, 14);
    for (let k = 0; k < 11; k += 1) { const a = PI * (1 + (k + 0.5) / 11); const g = new THREE.BoxGeometry(0.135, 0.075, 0.09).rotateY(a); add(g.translate(x + Math.sin(a) * 0.49, y + 0.037, z + Math.cos(a) * 0.49), k % 3 === 1 ? 'terracotta' : 'brick'); }
    block('soot', [0.46, 0.54], [y, 0.62], [z - 0.44, z + 0.44]); for (const s of [-1, 1]) { block('brick', [0.32, 0.54], [y, 0.62], [z + s * 0.5 - 0.06, z + s * 0.5 + 0.06]); block('cut', [0.31, 0.54], [0.62, 0.65], [z + s * 0.5 - 0.07, z + s * 0.5 + 0.07]); } block('cut', [0.45, 0.54], [0.62, 0.65], [z - 0.44, z + 0.44]);
    // Two dogs of iron, three logs across them, and what comes of it.
    for (const s of [-1, 1]) { block('iron', [0.16, 0.4], [y + 0.04, y + 0.06], [z + s * 0.15 - 0.012, z + s * 0.15 + 0.012]); block('iron', [0.15, 0.175], [y + 0.01, y + 0.17], [z + s * 0.15 - 0.012, z + s * 0.15 + 0.012]); }
    for (const [a, up] of [[0.34, 0.11], [0.23, 0.11], [0.285, 0.2]]) { lying('firewood', 0.052, 0.5, a, y + up, z, 'z', 7); for (const s of [-1, 1]) lying('firewoodEnd', 0.044, 0.01, a, y + up, z + s * 0.252, 'z', 7); }
    embers([0.17, 0.42], [y + 0.012, y + 0.045], [z - 0.2, z + 0.2]); [[-0.19, 0.055, 0.26], [-0.1, 0.075, 0.42], [0, 0.085, 0.52], [0.1, 0.07, 0.38], [0.19, 0.05, 0.24]].forEach(([d, r, tall], k) => { tongue(0.3 - (k % 2) * 0.07, y + 0.11, z + d, r, tall); if (k % 2) tongue(0.37, y + 0.11, z + d * 0.6, r * 0.8, tall * 0.8); });
    // Beans, which have been on since the morning.
    cylinder('clayDark', 0.085, 0.07, 0.13, 0.12, y + 0.012, z - 0.31, 10); cylinder('clay', 0.05, 0.09, 0.03, 0.12, y + 0.142, z - 0.31, 10);
    solid('fireplace', [-0.04, 0.54], [z - 0.58, 0.14], 0.65);
    cylinder('wicker', 0.18, 0.15, 0.26, 0.32, 0, -1.19, 12, true); cylinder('wickerDark', 0.15, 0.15, 0.02, 0.32, 0.01, -1.19, 12); ring('wickerDark', 0.18, 0.016, 0.32, 0.26, -1.19); for (const [a, b, r, tall] of [[0.24, -1.27, 0.048, 0.4], [0.34, -1.29, 0.05, 0.44], [0.42, -1.2, 0.048, 0.38], [0.25, -1.16, 0.052, 0.42], [0.36, -1.1, 0.048, 0.4], [0.32, -1.2, 0.044, 0.46]]) { cylinder('firewood', r, r, tall, a, 0.03, b, 7); cylinder('firewoodEnd', r * 0.86, r * 0.86, 0.006, a, 0.03 + tall, b, 7); }
    solid('log basket', [0.13, 0.54], [-1.38, -1.0], 0.48);
  }
  // Along the wall to the front where dough is rolled out, and two things to sit on by it.
  // As far to the left as leaves the door clear that goes through there to the store.
  moved(-0.14, 0, () => {
    block('oak', [-2.72, -1.32], [0.72, 0.76], [-0.44, 0.12]); legs('oak', [-2.72, -1.32], 0.72, [-0.44, 0.12], 0.03); block('flour', [-2.36, -1.86], [0.76, 0.762], [-0.36, 0.04]); cylinder('flour', 0.16, 0.17, 0.03, -2.12, 0.762, -0.16, 14); lying('rakeWood', 0.024, 0.3, -2.12, 0.81, -0.14, 'x', 8);
    cylinder('cream', 0.13, 0.08, 0.09, -1.62, 0.76, -0.16, 12); cylinder('flour', 0.11, 0.11, 0.01, -1.62, 0.84, -0.16, 12); cylinder('crust', 0.15, 0.15, 0.025, -2.55, 0.76, -0.12, 14); cylinder('honey', 0.115, 0.115, 0.01, -2.55, 0.785, -0.12, 14); for (const [x, z] of [[-1.42, -0.3], [-1.4, -0.2]]) ball('cream', 0.034, x, 0.79, z, 1.25);
    solid('kitchen table', [-2.74, -1.3], [-0.46, 0.14], 0.76); stool(-2.42, -0.72); stool(-1.62, -0.7);
  });

  /* ---- The living room: from the door behind to the hall, and nothing between --- */
  mat('carpet2', 2.8, -0.4, 2.1, 1.7);
  // A round table in the middle of it, and two chairs that were never a pair.
  {
    const [x, z] = [2.8, -0.4];
    cylinder('oak', 0.46, 0.46, 0.035, x, 0.705, z, 24); cylinder('cloth', 0.47, 0.47, 0.012, x, 0.74, z, 24); cylinder('cloth', 0.47, 0.49, 0.17, x, 0.575, z, 24, true); ring('redCloth', 0.484, 0.008, x, 0.6, z, true, 0, 24); ring('redCloth', 0.39, 0.006, x, 0.752, z, true, 0, 24);
    cylinder('walnut', 0.05, 0.075, 0.6, x, 0.1, z, 10); for (const a of [0.78, 2.35, 3.92, 5.49]) { const put = turned(x, z, a); put('walnut', [-0.035, 0.035], [0.02, 0.1], [0, 0.34]); }
    kit.basket(x, 0.752, z, 0.15, 'apple'); cylinder('clay', 0.05, 0.075, 0.2, x - 0.26, 0.752, z - 0.12, 9); cylinder('clayDark', 0.035, 0.045, 0.06, x - 0.26, 0.952, z - 0.12, 8);
    for (const a of [0.2, 1.75, 3.3]) { const [c, n] = [Math.sin(a) * 0.32, Math.cos(a) * 0.32]; cylinder('china', 0.07, 0.055, 0.01, x + c, 0.752, z + n, 12); cylinder('honeyJar', 0.03, 0.022, 0.06, x + c, 0.762, z + n, 8); }
    for (const [a, b] of [[0.18, 0.46], [0.34, 0.34], [0.46, 0.18]]) solid('round table', [x - a, x + a], [z - b, z + b], 0.75);
    for (const [a, b, yaw, c] of [[x + 0.05, z - 0.8, 0.06, 'walnut'], [x + 0.03, z + 0.78, PI + 0.05, 'oak']]) { chair(a, b, yaw, c); solid('table chair', [a - 0.23, a + 0.23], [b - 0.23, b + 0.23], 0.9); }
  }
  // The couch, the whole of its back to the kitchen's wall.
  {
    const [mid, half] = [-0.36, 1.06]; const put = turned(0.66, mid, PI / 2);
    put('setteeDark', [-half, half], [0.08, 0.36], [0, 0.74]); put('setteeDark', [-half, half], [0.36, 0.84], [0, 0.19]); for (const s of [-1, 1]) { put('settee', [s * (half - 0.08) - 0.09, s * (half - 0.08) + 0.09], [0.08, 0.6], [0, 0.76]); }
    for (let k = 0; k < 3; k += 1) { const x = -0.87 + k * 0.585; put('settee', [x, x + 0.57], [0.36, 0.47], [0.17, 0.76]); put('settee', [x + 0.01, x + 0.56], [0.47, 0.82], [0.16, 0.27]); }
    for (const [x, c, t] of [[-0.66, 'cushion', 0.25], [0.6, 'redCloth', -0.2], [0.34, 'cream', 0.15]]) { const g = new THREE.BoxGeometry(0.36, 0.34, 0.1).rotateX(-0.28).rotateY(PI / 2 + t); add(g.translate(0.66 + 0.36, 0.63, mid - x), c); }
    // A rug over the near arm of it, for one's knees.
    put('quilt', [-half - 0.005, -half + 0.185], [0.6, 0.612], [0.16, 0.6]); put('quilt', [-half - 0.012, -half], [0.28, 0.612], [0.16, 0.6]); for (const z of [0.24, 0.38, 0.52]) put('cushion', [-half - 0.016, -half], [0.28, 0.614], [z - 0.02, z + 0.02]);
    for (const x of [-half + 0.08, half - 0.08]) for (const z of [0.06, 0.68]) put('walnutDark', [x - 0.025, x + 0.025], [0, 0.08], [z - 0.025, z + 0.025]);
    solid('couch', [0.66, 1.43], [mid - half - 0.02, mid + half + 0.02], 0.84);
  }
  /* Opposite, on the wall to the right, what is watched from it, turned a little to
     the table; and to the right of that the one window there is on this side. */
  {
    const mid = -0.5;
    moved(0.4, 0, () => {
      const put = turned(4.16, mid, -PI / 2);
      put('walnut', [-0.68, 0.68], [0.08, 0.46], [0.02, 0.38]); put('walnutDark', [-0.7, 0.7], [0.46, 0.5], [0.01, 0.41]); for (const x of [-0.6, 0.6]) put('walnutDark', [x - 0.03, x + 0.03], [0, 0.08], [0.08, 0.32]);
      for (let k = 0; k < 3; k += 1) { const x = -0.65 + k * 0.435; put('oak', [x, x + 0.42], [0.13, 0.42], [0.38, 0.392]); put('brass', [x + 0.19, x + 0.24], [0.26, 0.29], [0.392, 0.41]); }
      const yaw = -PI / 2 + 0.3; const [x, z] = [3.95, mid]; const on = turned(x, z, yaw);
      on('iron', [-0.2, 0.2], [0.5, 0.52], [-0.11, 0.11]); on('iron', [-0.04, 0.04], [0.52, 0.6], [-0.03, 0.02]); on('iron', [-0.5, 0.5], [0.57, 1.17], [-0.05, 0.05]); on('screen', [-0.475, 0.475], [0.6, 1.145], [0.05, 0.055]); h.telly(x, 0.872, z, yaw, 0.95, 0.545);
      solid('television', [3.75, 4.16], [mid - 0.71, mid + 0.71], 1.17);
      pot(4.0, 0.5, mid - 0.6);
    });
    h.hang('r', mid, 1.68, 0.46, 0.34, kit.A.uv['photo:hills']);
  }
  // By the window something that likes the light; and at the end of the couch what is being knitted.
  moved(0.4, 0, () => {
    cylinder('terracotta', 0.16, 0.12, 0.26, 3.9, 0, 1.52, 12); cylinder('soot', 0.145, 0.145, 0.01, 3.9, 0.25, 1.52, 12); block('barrelDark', [3.885, 3.915], [0.25, 0.75], [1.505, 1.535]); for (let k = 0; k < 13; k += 1) { const a = k * 2.4; const [r, y] = [0.07 + (k % 4) * 0.045, 0.5 + k * 0.045]; const g = new THREE.IcosahedronGeometry(0.1, 0).scale(1.25, 0.4, 0.7).rotateZ(0.5).rotateY(a); add(g.translate(3.9 + Math.cos(a) * r, y, 1.52 - Math.sin(a) * r), k % 3 ? 'leaf' : 'herb'); }
    solid('plant', [3.72, 4.16], [1.34, 1.79], 0.9);
  });
  cylinder('wicker', 0.17, 0.13, 0.2, 0.88, 0, 0.98, 12, true); cylinder('wickerDark', 0.13, 0.13, 0.02, 0.88, 0.01, 0.98, 12); ring('wickerDark', 0.17, 0.014, 0.88, 0.2, 0.98); for (const [a, b, c] of [[0.82, 0.95, 'redCloth'], [0.95, 0.94, 'cream'], [0.88, 1.05, 'quiltBlue']]) ball(c, 0.075, a, 0.2, b); for (const t of [0.5, -0.4]) { const g = new THREE.CylinderGeometry(0.006, 0.006, 0.34, 5).rotateZ(t); add(g.translate(0.88, 0.3, 0.98), 'silver'); }
  solid('knitting', [0.68, 1.07], [0.79, 1.17], 0.3);
  // Along the wall behind what is laid on the table on a Sunday, and who sat at it once; and over it a carpet, which is where a good one goes.
  moved(0, -0.5, () => {
    block('walnut', [0.98, 2.42], [0.06, 0.76], [-3.06, -2.68]); block('walnutDark', [0.96, 2.44], [0.76, 0.8], [-3.06, -2.65]); for (let k = 0; k < 3; k += 1) { block('oak', [1.01 + k * 0.465, 1.46 + k * 0.465], [0.12, 0.7], [-2.68, -2.668]); block('brass', [1.21 + k * 0.465, 1.26 + k * 0.465], [0.42, 0.46], [-2.668, -2.65]); }
    block('oak', [1.06, 1.46], [0.8, 1.02], [-2.98, -2.8]); block('cream', [1.09, 1.27], [0.83, 0.99], [-2.8, -2.795]); for (const x of [1.33, 1.4]) cylinder('brass', 0.016, 0.016, 0.02, x, 0.88, -2.79, 6);
    for (const [x, yaw] of [[1.72, 0.12], [1.94, -0.1]]) { const put = turned(x, -2.86, yaw); put('brass', [-0.08, 0.08], [0.8, 1.01], [-0.012, 0]); put('cream', [-0.062, 0.062], [0.82, 0.99], [0, 0.004]); put('sofaDark', [-0.035, 0.035], [0.84, 0.94], [0.004, 0.007]); }
    cylinder('glass', 0.05, 0.035, 0.17, 2.24, 0.8, -2.86, 9); for (let k = 0; k < 7; k += 1) { const a = k * 0.9; block('leaf', [2.238 + Math.cos(a) * 0.03, 2.246 + Math.cos(a) * 0.03], [0.86, 1.04 + (k % 3) * 0.04], [-2.864 + Math.sin(a) * 0.03, -2.856 + Math.sin(a) * 0.03]); ball(k % 2 ? 'cushion' : 'berry', 0.038, 2.24 + Math.cos(a) * 0.06, 1.05 + (k % 3) * 0.04, -2.86 + Math.sin(a) * 0.05, 0.8); }
    solid('sideboard', [0.94, 2.46], [-3.06, -2.64], 0.8);
  });
  h.hang('k', 1.7, 1.52, 1.56, 0.78, kit.A.uv.carpet, 'redCloth');
  // By the door one comes in at from the grapes: where one's feet are wiped, and one's coat hung.
  moved(0.4, -0.4, () => {
    block('walnut', [4.1, 4.16], [1.62, 1.72], [-2.36, -1.56]); for (const [z, c, long] of [[-2.2, 'coat2', 0.6], [-1.95, 'jeans', 0.78], [-1.7, 'coat', 0.52]]) { block('brass', [4.06, 4.12], [1.66, 1.69], [z - 0.015, z + 0.015]); block(c, [3.98, 4.1], [1.66 - long, 1.62], [z - 0.11, z + 0.11]); }
    for (const z of [-2.12, -2]) { block('hose', [3.98, 4.12], [0, 0.07], [z - 0.04, z + 0.04]); block('hose', [4.05, 4.12], [0.07, 0.3], [z - 0.04, z + 0.04]); }
  });

  /* ---- The store: what is put by for the winter -------------------------------- */
  /* Along the wall in front, across the room from the kitchen, compotes in three-litre
     jars; and jam, and what was pickled, beside the door to the kitchen: with two boards
     over it for what she puts by herself (larder.js). */
  for (const [x0, x1, z0, n, id] of [[-4.12, -2.19, 2.71, 4, 'compotes'], [-0.4, 0.5, 0.26, 4, 'jams']]) { // one more in front, where the lower ones are behind the wall
    for (let k = 0; k < n; k += 1) block('oak', [x0, x1], [0.05 + k * 0.3, 0.08 + k * 0.3], [z0 + 0.01, z0 + 0.34]);
    for (const x of [x0 + 0.03, (x0 + x1) / 2, x1 - 0.03]) for (const z of [z0 + 0.03, z0 + 0.32]) block('barrelDark', [x - 0.025, x + 0.025], [0, n * 0.3 - 0.22], [z - 0.02, z + 0.02]);
    solid(id, [x0 - 0.02, x1 + 0.02], [z0, z0 + 0.35], n * 0.3);
  }
  const fruit = ['jamRed', 'marmalade', 'wineRed', 'honey', 'berry', 'grape', 'lemon', 'fig'];
  [0.08, 0.38, 0.68, 0.98].forEach((y, i) => { for (let k = 0; k < 10; k += 1) { if (i < 3 && noise(k * 5 + i * 31) < 0.08) continue; compote(-4.02 + k * 0.192, y, i === 3 ? 2.82 : 2.95, fruit[(Math.floor(k / 2) + i * 3) % 8]); if (i === 3 && k !== 4 && k < 9) compote(-3.93 + k * 0.192, y, 2.965, fruit[(k + 5) % 8]); } });
  const put = ['pickle', 'jamRed', 'tomato', 'honeyJar', 'marmalade', 'wineRed', 'cabbage'];
  [0.08, 0.38].forEach((y, i) => { for (let k = 0; k < 7; k += 1) { if (noise(k * 3 + i * 41) < 0.07) continue; const c = put[(Math.floor(k / 2) + i * 2) % 7]; for (const z of [0.44, 0.54]) kit.jar(-0.35 + k * 0.133, y, z, c, ['tin', 'gingham', 'cream'][(i + Math.floor(k / 3)) % 3]); } });
  // The wine, over against it by the kitchen's wall: three jars as big as a child, sunk to the neck in sand. One is open, and two are shut with a slab of slate and clay round it.
  block('sand', [-4.12, -2.5], [0, 0.04], [0.28, 1.6]);
  [[-3.68, 0.66], [-2.94, 0.66], [-3.32, 1.24]].forEach(([x, z], i) => {
    ring('clay', 0.27, 0.055, x, 0.06, z, true, 0, 18); cylinder(i ? 'slate' : 'wineRed', i ? 0.29 : 0.23, i ? 0.29 : 0.23, i ? 0.05 : 0.02, x, i ? 0.08 : 0.03, z, 16);
    if (i) { ring('clayDark', 0.29, 0.03, x, 0.08, z, true, 0, 18); ball('stone', 0.09, x + 0.03, 0.17, z + 0.02, 0.7); }
  });
  solid('wine jars', [-4.02, -2.6], [0.3, 1.56], 0.2); block('rakeWood', [-4.12, -4.09], [0.02, 1.5], [0.3, 0.33]); cylinder('clayDark', 0.09, 0.05, 0.12, -4.05, 0.04, 1.44, 8);
  // Up the wall between the two corn, garlic and peppers; and under them what is in crates.
  for (const [z, kind] of [[2.18, 'corn'], [2.4, 'garlic'], [2.62, 'berry'], [2.84, 'corn']]) { block('cord', [-4.12, -4.112], [1.0, 1.8], [z - 0.004, z + 0.004]); for (let k = 0; k < 7; k += 1) ball(kind, kind === 'corn' ? 0.045 : 0.038, -4.1, 1.72 - k * 0.1, z + (k % 2 ? 0.035 : -0.035), kind === 'garlic' ? 0.9 : 1.6); }
  kit.crate([-4.12, -3.62], 0, [1.86, 2.2], 'potato', 0.26); kit.crate([-4.12, -3.62], 0, [2.24, 2.58], 'onion', 0.26); solid('crates', [-4.16, -3.6], [1.84, 2.6], 0.35);
  // A barrel lying on its beam against the wall to the living room, as there has always been; and sacks.
  for (const x of [-0.12, 0.38]) block('barrelDark', [x - 0.05, x + 0.05], [0, 0.14], [1.06, 1.72]);
  lying('barrel', 0.29, 0.8, 0.13, 0.46, 1.39, 'x', 14, 0.13); for (const x of [-0.16, 0, 0.26, 0.42]) { const g = new THREE.TorusGeometry(x === -0.16 || x === 0.42 ? 0.305 : 0.328, 0.013, 4, 16).rotateY(PI / 2); add(g.translate(x, 0.46, 1.39), 'hoop'); }
  lying('oak', 0.27, 0.01, -0.275, 0.46, 1.39, 'x', 14); block('brass', [-0.34, -0.27], [0.27, 0.31], [1.37, 1.41]); cylinder('clayDark', 0.07, 0.05, 0.1, -0.33, 0, 1.39, 8); solid('barrel', [-0.4, 0.54], [1.04, 1.74], 0.8);
  for (const [x, z] of [[-1.48, 1.58], [-1.08, 1.56]]) { add(new THREE.CylinderGeometry(0.14, 0.19, 0.5, 9).translate(x, 0.25, z), 'sack'); add(new THREE.CylinderGeometry(0.06, 0.14, 0.1, 9).translate(x, 0.54, z), 'sack'); } ball('carboyGreen', 0.16, -0.68, 0.16, 1.6, 0.95); cylinder('carboyGreen', 0.035, 0.05, 0.14, -0.68, 0.29, 1.6, 8);
  solid('meal', [-1.7, -0.5], [1.36, 1.79], 0.6);

  /* ---- And the hall in front, with the wood in it ------------------------------ */
  for (let r = 0; r < 4; r += 1) for (let k = 0; k < 9 - (r % 2); k += 1) { const n = noise(r * 17 + k * 5); const [x, y] = [2.78 + k * 0.145 + (r % 2) * 0.072, 0.07 + r * 0.122]; lying(n > 0.5 ? 'firewood' : 'barrelDark', 0.062 + n * 0.012, 0.32, x, y, 2.09, 'z', 7); lying('firewoodEnd', 0.05 + n * 0.012, 0.01, x, y, 2.255, 'z', 7); }
  solid('firewood', [2.68, 4.04], [1.91, 2.28], 0.55);
  moved(0.4, 0, () => {
    block('rakeWood', [4.1, 4.125], [0.05, 1.6], [2.68, 2.705]); block('steel', [4.07, 4.14], [0, 0.24], [2.6, 2.78]); block('rakeWood', [4.1, 4.125], [0.05, 1.55], [2.9, 2.925]); block('iron', [4.06, 4.14], [0.02, 0.06], [2.78, 3.04]);
  });
  cylinder('galv', 0.14, 0.1, 0.24, 2.2, 0, 2.1, 12, true); cylinder('galvDark', 0.1, 0.1, 0.01, 2.2, 0.01, 2.1, 12); solid('pail', [2.04, 2.36], [1.92, 2.26], 0.25);
  for (const [side, along] of HOUSE.slits) if (side !== 'f') h.window(side, along);
  // It is low down here: each of them hangs over something that is not walked under.
  lamp(2.8, 1.72, -0.4, 'redCloth', 0.9); lamp(-1.7, 1.9, -2.7, 'cream', 1.05); lamp(-3.1, 1.9, 2.84, 'galv', 1.05); lamp(-0.6, 1.76, 1.97, 'galv', 0.8);
  return { lamps, power: 0.8, candles: [[0.12, 0.75, -0.42]], shelves: { by: [-2.8, 2.24], at: [-2.8, 2.88] },
    // Where there is something to be cooked on: the free ring of the gas, and the table, between the two stools.
    jars: { by: [-0.68, 0.84], at: [0.05, 0.26] }, stove: [-3.7, -0.545], board: [-2.16, -0.2] };
}
