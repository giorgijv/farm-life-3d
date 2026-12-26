/* furnish.js — what stands in the farm house, upstairs and in the cellar.
 *
 * Where it stands and what it is made of, piece by piece, in the house's own
 * frame (indoors.js, which hands over what to build it with): x along the front,
 * z towards the street, and the floor at nought. Every way through was left
 * wide enough for somebody first, and the furniture put where there was room.
 */
import * as THREE from 'three';
import { paint, placed } from './signs.js';
import { noise, topLabelled } from './interiors.js';

const { PI } = Math;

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
  const mat = (key, x, z, w, d) => kit.parts.atlas.push(placed(topLabelled(w, 0.012, d, kit.A.uv[key], sw('walnutDark')), x, 0.006, z));
  const legs = (colour, [x0, x1], y, [z0, z1], t = 0.03) => { for (const x of [x0 + t + 0.02, x1 - t - 0.02]) for (const z of [z0 + t + 0.02, z1 - t - 0.02]) block(colour, [x - t, x + t], [0, y], [z - t, z + t]); };
  const chair = (x, z, yaw, colour = 'walnut') => {
    const put = turned(x, z, yaw);
    put(colour, [-0.2, 0.2], [0.42, 0.46], [-0.2, 0.2]);
    for (const a of [-0.17, 0.17]) { put(colour, [a - 0.02, a + 0.02], [0, 0.42], [0.14, 0.18]); put(colour, [a - 0.02, a + 0.02], [0, 0.94], [-0.2, -0.16]); }
    for (const y of [0.62, 0.8]) put(colour, [-0.17, 0.17], [y, y + 0.09], [-0.195, -0.17]);
  };
  const pot = (x, y, z) => { cylinder('terracotta', 0.075, 0.055, 0.12, x, y, z, 8); for (let k = 0; k < 6; k += 1) ball(k % 3 ? 'leaf' : 'berry', 0.05, x + Math.cos(k) * 0.055, y + 0.17 + (k % 3) * 0.045, z + Math.sin(k) * 0.055); };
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
    // Along the wall behind it: a sideboard, with what is watched and what is listened to.
    block('walnut', [1.3, 3.2], [0.08, 0.8], [-1.79, -1.38]); block('walnutDark', [1.28, 3.22], [0.8, 0.84], [-1.79, -1.35]);
    for (let k = 0; k < 4; k += 1) { block('oak', [1.34 + k * 0.465, 1.76 + k * 0.465], [0.14, 0.74], [-1.38, -1.37]); block('brass', [1.7 + k * 0.465, 1.73 + k * 0.465], [0.44, 0.48], [-1.37, -1.35]); }
    block('iron', [1.95, 2.6], [0.88, 1.32], [-1.72, -1.6]); block('screen', [1.98, 2.57], [0.91, 1.29], [-1.6, -1.595]); block('iron', [2.12, 2.43], [0.84, 0.88], [-1.76, -1.55]);
    block('oak', [1.42, 1.78], [0.84, 1.04], [-1.72, -1.55]); block('cream', [1.45, 1.62], [0.87, 1.01], [-1.55, -1.545]); for (const x of [1.67, 1.74]) cylinder('brass', 0.016, 0.016, 0.02, x, 0.92, -1.54, 6);
    pot(2.95, 0.84, -1.58);
    solid('sideboard', [1.28, 3.22], [-1.79, -1.35], 0.84);
    // A stove of sheet iron with its pipe, and what goes into it.
    block('stoveIron', [0.7, 1.08], [0.14, 0.62], [0.25, 0.72]); legs('stoveIron', [0.7, 1.08], 0.14, [0.25, 0.72], 0.02); block('iron', [0.68, 1.1], [0.62, 0.65], [0.23, 0.74]);
    kit.glowBox([0.8, 0.98], [0.24, 0.4], [0.72, 0.726]); block('iron', [0.78, 1], [0.4, 0.42], [0.72, 0.74]);
    cylinder('stoveIron', 0.05, 0.05, 1.95, 0.8, 0.65, 0.42, 8); cylinder('enamelBlue', 0.09, 0.1, 0.13, 0.96, 0.65, 0.55, 10); cylinder('enamelBlue', 0.02, 0.09, 0.03, 0.96, 0.78, 0.55, 8);
    solid('stove', [0.66, 1.1], [0.22, 0.75], 0.7);
    // The cupboard for the good china, between the two windows.
    block('walnut', [3.78, 4.16], [0, 0.85], [-0.6, 0.6]); block('walnut', [3.86, 4.16], [0.85, 1.9], [-0.6, 0.6]); block('walnutDark', [3.74, 4.16], [1.9, 1.96], [-0.64, 0.64]);
    for (const z of [-0.29, 0.29]) { block('screen', [3.85, 3.86], [0.95, 1.82], [z - 0.24, z + 0.24]); for (const y of [1.02, 1.32, 1.6]) for (const k of [-0.13, 0, 0.13]) { const g = new THREE.CylinderGeometry(0.055, 0.055, 0.012, 10); g.rotateZ(PI / 2 - 0.25); add(g.translate(3.842, y, z + k), k ? 'china' : 'chinaBlue'); } block('oak', [3.77, 3.78], [0.1, 0.78], [z - 0.24, z + 0.24]); }
    solid('cupboard', [3.76, 4.16], [-0.62, 0.62], 1.96);
    h.hang('r', 0, 2.24, 0.3, 0.3, kit.A.uv.clock);
    // And the couch, with its back to whoever is looking in.
    block('sofa', [2.15, 3.95], [0.1, 0.42], [1.22, 1.74]); block('sofaDark', [2.15, 3.95], [0.42, 0.82], [1.62, 1.79]);
    for (const x of [2.15, 3.77]) block('sofaDark', [x, x + 0.18], [0.1, 0.6], [1.22, 1.7]);
    for (const [x, c] of [[2.5, 'cushion'], [3.55, 'redCloth']]) { const put = turned(x, 1.52, PI); put(c, [-0.18, 0.18], [0.42, 0.74], [-0.09, 0.02]); }
    solid('couch', [2.12, 3.98], [1.2, 1.79], 0.82);
    for (const v of [-1.5, 1.5]) h.window('r', v);

    /* ---- The kitchen ----------------------------------------------------- */
    block('enamel', [-4.16, -3.6], [0, 0.88], [-3.06, -2.5]); block('iron', [-4.12, -3.64], [0.88, 0.9], [-3.0, -2.56]); block('screen', [-4.06, -3.7], [0.2, 0.62], [-2.5, -2.495]); block('chrome', [-4.06, -3.7], [0.68, 0.7], [-2.5, -2.47]);
    for (const [x, z] of [[-4, -2.88], [-3.76, -2.88], [-4, -2.68], [-3.76, -2.68]]) ring('soot', 0.07, 0.012, x, 0.915, z);
    for (let k = 0; k < 4; k += 1) block('iron', [-4.05 + k * 0.1, -4.01 + k * 0.1], [0.76, 0.8], [-2.5, -2.47]);
    cylinder('silver', 0.12, 0.12, 0.15, -4, 0.92, -2.86, 12); cylinder('steel', 0.125, 0.125, 0.015, -4, 1.07, -2.86, 12);
    cylinder('redCloth', 0.06, 0.1, 0.13, -3.75, 0.92, -2.68, 10); block('iron', [-3.79, -3.71], [1.09, 1.11], [-2.69, -2.67]);
    block('white', [-3.6, -2.64], [0, 0.85], [-3.06, -2.52]); block('marble', [-3.6, -2.62], [0.85, 0.9], [-3.06, -2.48]);
    for (let k = 0; k < 2; k += 1) { block('enamelBlue', [-3.56 + k * 0.46, -3.15 + k * 0.46], [0.1, 0.8], [-2.52, -2.505]); block('chrome', [-3.24 + k * 0.46, -3.2 + k * 0.46], [0.6, 0.72], [-2.505, -2.48]); }
    block('steel', [-3.18, -2.68], [0.9, 0.906], [-2.95, -2.6]); block('chromeDark', [-3.13, -2.73], [0.906, 0.91], [-2.91, -2.64]); block('chrome', [-2.94, -2.92], [0.9, 1.14], [-2.99, -2.97]); block('chrome', [-2.94, -2.92], [1.12, 1.14], [-2.99, -2.82]);
    block('oak', [-3.56, -3.24], [0.9, 0.93], [-2.92, -2.64]); lying('crust', 0.06, 0.22, -3.4, 0.98, -2.78, 'x', 8, 0.1);
    solid('kitchen', [-4.16, -2.62], [-3.06, -2.48], 0.9);
    // A shelf over the stove; and what was threaded and dipped in the autumn, hung to dry.
    block('oak', [-4.12, -3.62], [1.52, 1.55], [-3.06, -2.86]); for (let k = 0; k < 4; k += 1) kit.jar(-4.04 + k * 0.12, 1.55, -2.96, ['pickle', 'honey', 'jamRed', 'walnuts'][k]);
    block('oak', [-2.22, -1.84], [1.82, 1.85], [-3.06, -3.0]); for (let k = 0; k < 5; k += 1) { cylinder(k % 2 ? 'churchkhela' : 'churchkhela2', 0.02, 0.026, 0.36, -2.18 + k * 0.075, 1.42, -3.01, 6); block('cord', [-2.184 + k * 0.075, -2.176 + k * 0.075], [1.78, 1.83], [-3.014, -3.006]); }
    block('enamel', [-4.16, -3.58], [0.03, 1.52], [-0.46, 0.13]); block('chrome', [-3.58, -3.55], [0.8, 1.2], [-0.42, -0.39]); block('steel', [-3.585, -3.575], [1.08, 1.09], [-0.46, 0.13]); kit.basket(-3.86, 1.52, -0.16, 0.14, 'onion');
    solid('fridge', [-4.16, -3.55], [-0.48, 0.14], 1.52);
    h.hang('l', -0.78, 1.55, 0.26, 0.36, kit.A.uv.calendar, 'white');
    // Where two people have breakfast.
    block('oak', [-4.12, -3.4], [0.72, 0.76], [-1.92, -1.02]); legs('oak', [-4.12, -3.4], 0.72, [-1.92, -1.02]);
    for (const z of [-1.7, -1.22]) { cylinder('china', 0.1, 0.08, 0.012, -3.58, 0.762, z, 12); cylinder('chinaBlue', 0.035, 0.028, 0.08, -3.75, 0.762, z + 0.13, 8); cylinder('walnut', 0.17, 0.17, 0.04, -3.1, 0.42, z, 10); for (const a of [0, 2.1, 4.2]) block('walnut', [-3.1 + Math.cos(a) * 0.11 - 0.018, -3.1 + Math.cos(a) * 0.11 + 0.018], [0, 0.42], [z + Math.sin(a) * 0.11 - 0.018, z + Math.sin(a) * 0.11 + 0.018]); solid('stool', [-3.26, -2.94], [z - 0.16, z + 0.16], 0.46); }
    cylinder('crust', 0.13, 0.13, 0.03, -3.9, 0.762, -1.46, 12); kit.jar(-3.95, 0.76, -1.15, 'honeyJar', 'cream');
    solid('breakfast', [-4.16, -3.38], [-1.94, -1], 0.76);
    block('oak', [-1.5, 0.1], [0.05, 0.78], [-0.3, 0.13]); block('walnut', [-1.52, 0.12], [0.78, 0.82], [-0.32, 0.13]);
    for (let k = 0; k < 9; k += 1) kit.jar(-1.42 + k * 0.1, 0.82, 0.03, ['jamRed', 'pickle', 'honeyJar', 'marmalade'][k % 4]);
    cylinder('flour', 0.14, 0.09, 0.1, -0.25, 0.82, -0.05, 12); cylinder('clay', 0.05, 0.08, 0.22, 0, 0.82, -0.08, 8);
    solid('dresser', [-1.54, 0.14], [-0.34, 0.14], 0.82);
    kit.crate([-0.95, -0.4], 0, [-1.78, -1.42], 'potato', 0.26); kit.crate([-0.36, 0.2], 0, [-1.78, -1.42], 'onion', 0.26); solid('crates', [-0.97, 0.22], [-1.79, -1.4], 0.35);
    h.window('k', -2.9, 'gingham'); h.window('l', -1.5, 'gingham');

    /* ---- The bedroom ------------------------------------------------------ */
    mat('carpet', -1.35, 1.2, 1.7, 0.85);
    block('walnut', [-4.14, -2.9], [0, 0.98], [0.28, 0.36]); block('walnut', [-4.14, -2.9], [0, 0.6], [2.22, 2.29]); block('walnutDark', [-4.1, -2.94], [0.2, 0.34], [0.36, 2.22]);
    block('sheet', [-4.09, -2.95], [0.34, 0.5], [0.36, 2.2]); block('quilt', [-4.12, -2.92], [0.48, 0.55], [0.82, 2.22]); block('quilt', [-2.94, -2.91], [0.24, 0.5], [0.82, 2.22]); block('pillow', [-4.12, -2.92], [0.5, 0.56], [0.72, 0.84]);
    for (let a = 0; a < 4; a += 1) for (let b = 0; b < 3; b += 1) { const put = turned(-3.84 + b * 0.32, 1.04 + a * 0.32, PI / 4); put((a + b) % 2 ? 'quiltDark' : 'cushion', [-0.075, 0.075], [0.55, 0.555], [-0.075, 0.075]); }
    for (const x of [-3.81, -3.24]) { ball('pillow', 0.17, x, 0.56, 0.56, 0.45); block('pillow', [x - 0.22, x + 0.22], [0.5, 0.6], [0.4, 0.7]); }
    solid('bed', [-4.16, -2.88], [0.26, 2.31], 0.6);
    block('walnut', [-2.84, -2.46], [0, 0.55], [0.28, 0.66]); block('oak', [-2.8, -2.5], [0.3, 0.48], [0.66, 0.67]); cylinder('brass', 0.03, 0.06, 0.16, -2.65, 0.55, 0.42, 8); cylinder('cream', 0.05, 0.1, 0.13, -2.65, 0.71, 0.42, 10, true); kit.bulb(-2.65, 0.74, 0.42, 0.035);
    block('redCloth', [-2.62, -2.52], [0.55, 0.58], [0.5, 0.64]);
    solid('night table', [-2.86, -2.44], [0.26, 0.68], 0.6);
    block('oak', [-1.3, -0.2], [0.06, 0.84], [0.27, 0.68]); block('walnut', [-1.32, -0.18], [0.84, 0.88], [0.27, 0.71]);
    for (const y of [0.12, 0.36, 0.6]) for (const x of [-1.27, -0.73]) { block('walnut', [x, x + 0.5], [y, y + 0.2], [0.68, 0.69]); block('brass', [x + 0.22, x + 0.28], [y + 0.09, y + 0.12], [0.69, 0.71]); }
    { const put = turned(-0.98, 0.34, -0.1); put('walnutDark', [-0.13, 0.13], [0.88, 1.12], [-0.02, 0]); put('silver', [-0.1, 0.1], [0.91, 1.09], [0, 0.004]); }
    kit.basket(-0.45, 0.88, 0.48, 0.1, 'lemon');
    solid('drawers', [-1.34, -0.16], [0.26, 0.73], 0.9);
    block('barrelDark', [0, 0.53], [0, 0.42], [0.92, 1.72]); block('barrel', [-0.02, 0.54], [0.42, 0.5], [0.9, 1.74]); for (const z of [1.08, 1.56]) block('iron', [-0.025, 0.545], [0, 0.505], [z - 0.02, z + 0.02]);
    solid('chest', [-0.04, 0.54], [0.88, 1.76], 0.5);
    chair(-3.78, 2.74, PI, 'oak'); block('jeans', [-3.93, -3.63], [0.46, 0.5], [2.62, 2.88]); solid('chair', [-4, -3.56], [2.52, 2.96], 0.5);
    h.window('l', 1.5);

    /* ---- And the halls --------------------------------------------------- */
    mat('carpet2', 0.9, 2.52, 2.6, 0.55);
    block('walnut', [4.1, 4.16], [1.62, 1.72], [2.05, 2.95]);
    for (const [z, c, long] of [[2.2, 'coat', 0.78], [2.48, 'coat2', 0.62], [2.76, 'coat', 0.5]]) { block('brass', [4.06, 4.12], [1.66, 1.69], [z - 0.015, z + 0.015]); block(c, [3.98, 4.1], [1.66 - long, 1.62], [z - 0.11, z + 0.11]); }
    for (const z of [2.2, 2.32]) { block('bootBlack', [3.98, 4.12], [0, 0.07], [z - 0.04, z + 0.04]); block('bootBlack', [4.05, 4.12], [0.07, 0.26], [z - 0.04, z + 0.04]); }
    block('oak', [2.7, 3.75], [0.4, 0.44], [1.92, 2.2]); legs('oak', [2.7, 3.75], 0.4, [1.92, 2.2]); ball('cushion', 0.13, 3.1, 0.47, 2.05, 0.35);
    solid('hall bench', [2.68, 3.77], [1.91, 2.22], 0.44);
    cylinder('wicker', 0.11, 0.09, 0.4, 2.2, 0, 2.05, 10, true); for (const k of [0, 1]) block(k ? 'iron' : 'redCloth', [2.16 + k * 0.05, 2.19 + k * 0.05], [0.05, 0.8], [2.03 + k * 0.03, 2.06 + k * 0.03]); solid('umbrellas', [2.08, 2.32], [1.92, 2.18], 0.8);
    block('oak', [-0.7, 0.4], [0.4, 0.44], [-3.06, -2.76]); legs('oak', [-0.7, 0.4], 0.4, [-3.06, -2.76]); kit.basket(-0.4, 0.44, -2.92, 0.14, 'tomato'); kit.basket(0.05, 0.44, -2.92, 0.15, 'cabbage'); solid('back bench', [-0.72, 0.42], [-3.06, -2.74], 0.5);
    for (const z of [2.55, 2.67]) { block('hose', [z - 0.04, z + 0.04], [0, 0.07], [-3.02, -2.86]); block('hose', [z - 0.04, z + 0.04], [0.07, 0.3], [-3.02, -2.94]); }
    block('rakeWood', [2.25, 2.275], [0.1, 1.5], [-3.04, -3.015]); block('broom', [2.15, 2.375], [0, 0.26], [-3.05, -3.0]);
    h.hang('k', -0.85, 1.55, 0.5, 0.38, kit.A.uv['photo:all']); h.hang('k', -0.15, 1.6, 0.3, 0.38, kit.A.uv['photo:two']); h.hang('k', 2.35, 1.72, 0.46, 0.34, kit.A.uv['photo:hills']);
    h.window('k', 1.2);
    lamp(2.62, 1.98, -0.2, 'redCloth', 0.62); lamp(-2.7, 2.02, -1.3); lamp(-2.3, 2.02, 1.5); lamp(-0.4, 2.1, 2.46);
    return { lamps, power: 0.8, bed: true };
  }

  /* ---- The cellar: the wine ------------------------------------------------ */
  /* Three jars as big as a child, sunk in the floor to the neck in sand: one
     that is open, and two shut with a slab of slate and clay round it. */
  block('sand', [1.25, 3.62], [0, 0.04], [-1.72, -0.62]);
  [1.72, 2.44, 3.16].forEach((x, i) => {
    ring('clay', 0.27, 0.055, x, 0.06, -1.17, true, 0, 18);
    cylinder(i ? 'slate' : 'wineRed', i ? 0.29 : 0.23, i ? 0.29 : 0.23, i ? 0.05 : 0.02, x, i ? 0.08 : 0.03, -1.17, 16);
    if (i) { ring('clayDark', 0.29, 0.03, x, 0.08, -1.17, true, 0, 18); ball('stone', 0.09, x + 0.03, 0.17, -1.15, 0.7); }
  });
  solid('wine jars', [1.38, 3.5], [-1.5, -0.84], 0.2);
  block('rakeWood', [3.72, 3.75], [0.02, 1.5], [-1.76, -1.73]); cylinder('clayDark', 0.09, 0.05, 0.12, 3.74, 0, -1.7, 8);
  // Two barrels lying on their beam and one on top of them.
  for (const z of [0.15, 1.25]) block('barrelDark', [3.35, 4.12], [0, 0.14], [z - 0.05, z + 0.05]);
  for (const [z, y] of [[0.33, 0.48], [1.09, 0.48], [0.71, 1.1]]) {
    lying('barrel', 0.31, 0.82, 3.72, y, z, 'x', 14, 0.13);
    for (const x of [3.42, 3.58, 3.86, 4.02]) { const g = new THREE.TorusGeometry(x === 3.42 || x === 4.02 ? 0.325 : 0.348, 0.013, 4, 16).rotateY(PI / 2); add(g.translate(x, y, z), 'hoop'); }
    lying('oak', 0.29, 0.01, 3.305, y, z, 'x', 14); block('brass', [3.24, 3.31], [y - 0.2, y - 0.16], [z - 0.02, z + 0.02]);
  }
  solid('barrels', [3.24, 4.16], [-0.06, 1.48], 1.4);
  // The press; a table with a jug on it and something to drink out of; glass in wicker.
  cylinder('barrelDark', 0.4, 0.42, 0.12, 2.32, 0.16, 0.85, 14); for (const a of [0.6, 2.7, 4.8]) block('barrelDark', [2.32 + Math.cos(a) * 0.3 - 0.035, 2.32 + Math.cos(a) * 0.3 + 0.035], [0, 0.16], [0.85 + Math.sin(a) * 0.3 - 0.035, 0.85 + Math.sin(a) * 0.3 + 0.035]);
  for (let k = 0; k < 16; k += 1) { const a = (k / 16) * PI * 2; const put = turned(2.32 + Math.sin(a) * 0.29, 0.85 + Math.cos(a) * 0.29, a); put(k % 2 ? 'barrel' : 'oak', [-0.045, 0.045], [0.28, 0.82], [-0.012, 0.012]); }
  for (const y of [0.38, 0.7]) ring('hoop', 0.305, 0.014, 2.32, y, 0.85); cylinder('grape', 0.27, 0.27, 0.4, 2.32, 0.3, 0.85, 12); cylinder('iron', 0.025, 0.025, 1.0, 2.32, 0.3, 0.85, 8); block('barrelDark', [2.12, 2.52], [0.72, 0.8], [0.79, 0.91]); block('iron', [1.97, 2.67], [1.22, 1.25], [0.835, 0.865]);
  solid('press', [1.94, 2.7], [0.47, 1.23], 1.2);
  block('oak', [0.68, 1.06], [0.66, 0.7], [0.3, 1.02]); legs('oak', [0.68, 1.06], 0.66, [0.3, 1.02]); cylinder('clay', 0.05, 0.09, 0.2, 0.84, 0.7, 0.5, 10); cylinder('clayDark', 0.05, 0.035, 0.07, 0.84, 0.9, 0.5, 8); for (const [x, z] of [[0.98, 0.62], [0.86, 0.76], [0.98, 0.86]]) cylinder('clay', 0.045, 0.025, 0.045, x, 0.7, z, 8); cylinder('candle', 0.022, 0.022, 0.12, 0.98, 0.72, 0.42, 8); cylinder('brass', 0.05, 0.05, 0.02, 0.98, 0.7, 0.42, 8); kit.flame(0.98, 0.84, 0.42);
  solid('tasting table', [0.66, 1.08], [0.28, 1.04], 0.7);
  for (const [x, z, c] of [[2.75, 1.58, 'carboyGreen'], [3.1, 1.6, 'wineRed']]) { cylinder('wicker', 0.17, 0.15, 0.26, x, 0, z, 10); ball(c, 0.165, x, 0.3, z, 0.9); cylinder(c, 0.035, 0.045, 0.14, x, 0.42, z, 8); cylinder('crust', 0.03, 0.03, 0.04, x, 0.56, z, 6); }
  solid('demijohns', [2.56, 3.3], [1.4, 1.79], 0.55);

  /* ---- What is put by for the winter --------------------------------------- */
  for (const y of [0.36, 0.8, 1.24]) block('oak', [-4.12, -2.54], [y - 0.03, y], [-3.06, -2.74]);
  for (const x of [-4.13, -3.33, -2.53]) block('barrelDark', [x - 0.03, x + 0.03], [0, 1.3], [-3.06, -2.74]);
  const put = ['pickle', 'jamRed', 'marmalade', 'honeyJar', 'tomato', 'wineRed', 'cabbage'];
  [0.36, 0.8, 1.24].forEach((y, i) => { for (let k = 0; k < 12; k += 1) { if (noise(k * 3 + i * 41) < 0.12) continue; const c = put[(Math.floor(k / 3) + i * 2) % 7]; for (const z of [-2.82, -2.96]) kit.jar(-4.03 + k * 0.127, y, z, c, ['gingham', 'cream', 'tin'][i]); } });
  solid('shelves', [-4.16, -2.5], [-3.06, -2.7], 1.3);
  const rows = [['pumpkin', 'pumpkin'], ['apple', 'potato'], ['potato', 'carrot'], ['onion', 'cabbage']];
  rows.forEach(([a, b], k) => { const z = -2.3 + k * 0.56; kit.crate([-4.13, -3.62], 0.02, [z, z + 0.52], a, 0.24); if (k > 0) { block('crateDark', [-4.13, -4.1], [0.26, 0.5], [z, z + 0.52]); kit.crate([-4.13, -3.8], 0.5, [z, z + 0.52], b, 0.14); } });
  solid('crates', [-4.16, -3.6], [-2.32, -0.08], 0.7);
  for (const [x, z, k] of [[-1.42, -0.12, 1], [-0.98, -0.1, 0.92], [-0.52, -0.13, 1.05]]) { add(new THREE.CylinderGeometry(0.15, 0.21, 0.56 * k, 9).translate(x, 0.28 * k, z), 'sack'); add(new THREE.CylinderGeometry(0.07, 0.15, 0.1, 9).translate(x, 0.56 * k + 0.04, z), 'sack'); block('cord', [x - 0.07, x + 0.07], [0.56 * k + 0.05, 0.56 * k + 0.07], [z - 0.07, z + 0.07]); }
  solid('sacks', [-1.66, -0.28], [-0.36, 0.14], 0.65);
  kit.basket(0.1, 0, -1.55, 0.2, 'garlic'); kit.basket(-0.45, 0, -1.55, 0.21, 'appleGreen'); solid('baskets', [-0.68, 0.32], [-1.79, -1.33], 0.3);
  h.window('k', -2.9); h.window('l', -1.6);

  /* ---- The bench, and wood for the stove ----------------------------------- */
  block('barrel', [-4.16, -3.52], [0.78, 0.86], [0.72, 2.72]); for (const z of [0.82, 2.62]) block('barrelDark', [-4.1, -3.58], [0, 0.78], [z - 0.05, z + 0.05]); block('barrelDark', [-4.12, -3.6], [0.2, 0.24], [0.82, 2.62]);
  block('iron', [-3.66, -3.46], [0.86, 0.98], [0.9, 1.06]); block('iron', [-3.72, -3.4], [0.9, 0.94], [0.97, 0.99]); block('rakeWood', [-3.98, -3.7], [0.86, 0.89], [1.4, 1.43]); block('iron', [-3.72, -3.68], [0.86, 0.93], [1.36, 1.47]); block('steel', [-3.95, -3.93], [0.86, 0.98], [1.7, 2.15]); block('oak', [-3.99, -3.89], [0.86, 0.98], [2.15, 2.28]);
  for (const [z, c] of [[2.42, 'boxRed'], [2.56, 'boxBlue']]) cylinder(c, 0.055, 0.055, 0.12, -3.75, 0.86, z, 10); block('boxRed', [-4.02, -3.66], [0.24, 0.42], [1.0, 1.44]); cylinder('jerryGreen', 0.12, 0.12, 0.3, -3.85, 0.24, 1.9, 10);
  solid('workbench', [-4.16, -3.44], [0.7, 2.74], 0.95);
  // Over it, each on its nail.
  block('oak', [-4.16, -4.13], [1.1, 1.34], [2.02, 2.96]); for (const [z, c, a, b] of [[2.12, 'iron', 1.0, 1.28], [2.32, 'rakeWood', 0.98, 1.24], [2.5, 'steel', 1.02, 1.3], [2.72, 'rakeWood', 0.96, 1.28]]) { block(c, [-4.13, -4.11], [a, b], [z - 0.014, z + 0.014]); block('iron', [-4.13, -4.1], [b, b + 0.05], [z - 0.06, z + 0.05]); }
  ring('hoop', 0.16, 0.012, -4.13, 1.2, 0.5, false, PI / 2, 14);
  for (let r = 0; r < 6; r += 1) for (let k = 0; k < 13 - (r % 2); k += 1) { const n = noise(r * 17 + k * 5); const [x, y] = [-1.55 + k * 0.145 + (r % 2) * 0.072, 0.07 + r * 0.122]; lying(n > 0.5 ? 'firewood' : 'barrelDark', 0.062 + n * 0.012, 0.36, x, y, 0.47, 'z', 7); lying('firewoodEnd', 0.05 + n * 0.012, 0.01, x, y, 0.655, 'z', 7); }
  solid('firewood', [-1.66, 0.36], [0.26, 0.68], 0.8);
  cylinder('firewood', 0.2, 0.22, 0.4, -1.95, 0, 1.15, 12); cylinder('firewoodEnd', 0.185, 0.185, 0.012, -1.95, 0.4, 1.15, 12); block('iron', [-2.03, -1.89], [0.39, 0.5], [1.13, 1.16]); { const g = new THREE.BoxGeometry(0.03, 0.62, 0.03); add(g.rotateZ(-0.9).translate(-1.72, 0.66, 1.145), 'rakeWood'); }
  solid('chopping block', [-2.15, -1.7], [0.95, 1.35], 0.45);
  // Somebody's bicycle, that wants a tyre.
  for (const z of [0.98, 1.6]) { ring('tyre', 0.28, 0.018, 0.4, 0.3, z, false, PI / 2, 18); ring('steel', 0.26, 0.007, 0.4, 0.3, z, false, PI / 2, 18); }
  for (const [y0, z0, y1, z1] of [[0.3, 0.98, 0.62, 1.14], [0.62, 1.14, 0.62, 1.5], [0.3, 1.6, 0.7, 1.5], [0.32, 1.28, 0.62, 1.14], [0.32, 1.28, 0.62, 1.5], [0.3, 0.98, 0.32, 1.28]]) { const long = Math.hypot(y1 - y0, z1 - z0); add(new THREE.BoxGeometry(0.026, 0.026, long).rotateX(-Math.atan2(y1 - y0, z1 - z0)).translate(0.4, (y0 + y1) / 2, (z0 + z1) / 2), 'chinaBlue'); }
  block('leather', [0.35, 0.45], [0.7, 0.75], [1.02, 1.2]); block('steel', [0.18, 0.54], [0.8, 0.825], [1.5, 1.53]);
  solid('bicycle', [0.2, 0.54], [0.7, 1.79], 0.8);
  h.window('l', 1.6);

  /* ---- Its halls ------------------------------------------------------------ */
  for (const [x, c] of [[2.95, 'galv'], [3.3, 'galv']]) { cylinder(c, 0.14, 0.1, 0.24, x, 0, 2.12, 12, true); cylinder('galvDark', 0.1, 0.1, 0.01, x, 0.01, 2.12, 12); }
  kit.crate([3.5, 4.1], 0, [1.94, 2.28], 'potato', 0.26); solid('pails', [2.78, 4.16], [1.91, 2.3], 0.3);
  block('rakeWood', [4.1, 4.125], [0.05, 1.6], [2.68, 2.705]); block('steel', [4.07, 4.14], [0, 0.24], [2.6, 2.78]); block('rakeWood', [4.1, 4.125], [0.05, 1.55], [2.9, 2.925]); block('iron', [4.06, 4.14], [0.02, 0.06], [2.78, 3.04]);
  for (const [x, z] of [[-0.55, -2.88], [-0.1, -2.87], [0.32, -2.89]]) { add(new THREE.CylinderGeometry(0.14, 0.19, 0.5, 9).translate(x, 0.25, z), 'sack'); add(new THREE.CylinderGeometry(0.06, 0.14, 0.1, 9).translate(x, 0.54, z), 'sack'); }
  solid('meal', [-0.78, 0.55], [-3.06, -2.68], 0.6);
  cylinder('clay', 0.12, 0.17, 0.42, 1.5, 0, -2.86, 12); cylinder('clayDark', 0.07, 0.12, 0.12, 1.5, 0.42, -2.86, 10); cylinder('clay', 0.1, 0.14, 0.34, 1.86, 0, -2.88, 12); solid('jugs', [1.3, 2.04], [-3.06, -2.66], 0.55);
  h.window('k', -0.7);
  lamp(2.4, 1.72, -0.1, 'galv'); lamp(-2.7, 1.74, -1.2, 'galv'); lamp(-2.2, 1.74, 1.6, 'galv'); lamp(-0.6, 1.76, 2.5, 'galv');
  return { lamps, power: 0.72, candles: [[0.98, 0.84, 0.42]], shelves: { x: -3.2, z: -2.4 } };
}
