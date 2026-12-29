/* everybody.js — the rooms of all the other houses of Khoni, and of the flats: a hundred and
 * twenty-five of them, none of which has been drawn.
 *
 * A room is as big as its house is, less the walls, and has its door where the house has it.
 * What stands in it goes by who lives there (households.js) and is put along the walls one
 * thing after another, each where there is still room for it and for somebody in front of it.
 * Then somebody goes through the whole of it, on paper; and if there is a corner that they
 * cannot get to, it is all moved round, and at last something is left out. The furniture is
 * homekit.js's. It comes out the same every time that one goes there.
 */
import * as THREE from 'three';
import { STYLE } from './folk.js';
import { somebody } from './people.js';
import { dice } from './khonihomes.js';
import { lino, planks } from './athome.js';
import { noise } from './interiors.js';
import { parquet } from './khonitown.js';
import { PI, clayFloor, limewash, photo } from './roomkit.js';
import { HOUSEHOLD, darkness, household } from './homekit.js';
import { greets, houseOf, isIn, listed } from './households.js';

/* -------------------------------------------------------------------- */
/* What stands along a wall                                              */
/* -------------------------------------------------------------------- */

/* `w` along the wall and `d` out from it, `off` how far the middle of it is from where it is
   put; `eye` is how high it is: a picture goes over what is `low` or `mid`, and a window only
   over what is `low`. `draw(h, p, turn, o)`: `p(u)` is the place at the wall `u` along from its middle. */
const PIECES = {
  kitchen: {
    w: 2.5, d: 0.62, eye: 'tall', free: 0.6,
    draw(h, p, turn, o) {
      const m = o.flip; h.fridge(...p(-0.92 * m), turn, { ink: o.roll.pick(['enamel', 'enamel', 'mint', 'sky']) }); h.worktop(...p(0.02 * m), turn, 1.24, { sink: -0.24 * m, ink: o.ink, top: o.roll.pick(['wood', 'marble', 'woodDark']) });
      h.stove(...p(0.95 * m), turn, { pot: o.roll.pick(['tomato', 'enamel', 'copper', 'chinaBlue']) }); h.light(...p(0.02 * m), turn, 1.0, [1.2, 1.98], { cloth: o.cloth });
      const f = h.at(...p(0.42 * m), turn); for (let i = 0; i < 4; i += 1) f.drum(['china', 'tomato', 'sky', 'mustard'][(i + o.house.k) % 4], 0.034, 0.028, 0.08, (i % 3) * 0.075 - 0.08, 0.88 + Math.floor(i / 3) * 0.08, 0.2, 9);
    },
  },
  cook: {
    w: 1.72, d: 0.62, eye: 'tall', free: 0.6,
    draw(h, p, turn, o) { const m = o.flip; h.worktop(...p(-0.3 * m), turn, 1.06, { sink: 0.2 * m, ink: o.ink, top: 'wood' }); h.stove(...p(0.55 * m), turn, { pot: o.roll.pick(['enamel', 'copper', 'soot']) }); h.light(...p(-0.3 * m), turn, 0.86, [1.2, 1.95], { cloth: o.cloth }); const [x, z] = p(-0.66 * m); h.jar(x + (turn % 2 ? 0.16 * (turn === 1 ? 1 : -1) : 0), 0.88, z + (turn % 2 ? 0 : 0.16), 'pickle'); },
  },
  fire: { w: 1.24, d: 0.74, off: 0.25, eye: 'tall', free: 0.5, draw(h, p, turn) { h.fire(...p(-0.25), turn, {}); } },
  sofa: {
    w: 1.86, d: 0.84, eye: 'low', free: 0.42,
    draw(h, p, turn, o) { h.sofa(...p(0), turn, { w: 1.76, ink: o.cover, dark: o.wood, cushions: o.roll.pick([['mustard', 'linen'], ['rose', 'cream'], ['tomato', 'sand'], ['chinaBlue', 'linen']]) }); if (o.family.old) { const f = h.at(...p(0), turn); f.box('quilt', [-0.62, 0.5], [0.47, 0.5], [0.26, 0.84]).box('quilt', [-0.62, 0.5], [0.24, 0.5], [0.82, 0.85]).box('quiltPale', [-0.4, -0.3], [0.24, 0.503], [0.26, 0.853]).box('quiltPale', [0.16, 0.26], [0.24, 0.503], [0.26, 0.853]); } },
  },
  armchair: { w: 0.94, d: 0.78, eye: 'mid', free: 0.42, draw(h, p, turn, o) { h.armchair(...p(0), turn, { ink: o.cover, dark: o.wood, cloth: o.family.old ? 'linen' : null }); } },
  telly: { w: 1.1, d: 0.47, eye: 'mid', free: 0.5, draw(h, p, turn, o) { h.telly(...p(0), turn, { stand: o.wood }); } },
  bed: { w: 1.06, d: 2.08, eye: 'mid', free: 0, draw(h, p, turn, o) { h.bed(...p(0), turn, { ink: o.wood, covers: o.roll.pick([['quilt', 'quiltPale'], ['denim', 'linen'], ['moss', 'cream'], ['rose', 'linen']]), made: o.house.k % 5 > 0 }); } },
  wardrobe: { w: 1.18, d: 0.6, eye: 'tall', free: 0.5, draw(h, p, turn, o) { h.wardrobe(...p(0), turn, { ink: o.wood, face: o.wood === 'woodLight' ? 'cream' : 'wood' }); } },
  dresser: { w: 1.34, d: 0.56, eye: 'tall', free: 0.5, draw(h, p, turn, o) { h.worktop(...p(0), turn, 1.28, { ink: o.wood, top: 'woodDark' }); h.dresser(...p(0), turn, 1.28, { y: 0.98, ink: o.wood, from: o.house.k % 3 }); } },
  shelf: { w: 1.1, d: 0.34, eye: 'tall', free: 0.45, draw(h, p, turn, o) { const f = h.shelves(...p(0), turn, 1.04, [0.1, 0.48, 0.86, 1.24, 1.62], { ink: o.wood }); [0.1, 0.48, 0.86, 1.24, 1.62].forEach((y, i) => h.books(f, i % 2 ? [-0.48, 0.2 + (i % 3) * 0.1] : [-0.3 + (i % 3) * 0.1, 0.48], y + 0.028, 0.15, o.house.k + i * 7)); f.drum('chinaBlue', 0.05, 0.06, 0.16, 0.36, 0.508, 0.16, 10); } },
  desk: {
    w: 1.0, d: 0.98, eye: 'low', free: 0,
    draw(h, p, turn, o) { const f = h.at(...p(0), turn); f.box(o.wood, [-0.48, 0.48], [0.68, 0.72], [0, 0.5]).box(o.wood, [-0.46, -0.42], [0, 0.68], [0.02, 0.48]).box(o.wood, [0.42, 0.46], [0, 0.68], [0.02, 0.48]).box('linen', [-0.12, 0.12], [0.72, 0.735], [0.18, 0.42]).drum('tomato', 0.035, 0.035, 0.09, 0.36, 0.72, 0.12, 9).stands('desk', [-0.48, 0.48], [0, 0.95], 0.75); h.books(f, [-0.44, -0.18], 0.72, 0.09, o.house.k); h.chair(...f.go(0, 0.72), (turn + 2) % 4, { ink: o.wood, seat: 'sky' }); },
  },
  chest: { w: 0.96, d: 0.5, eye: 'low', free: 0.4, draw(h, p, turn, o) { const f = h.at(...p(0), turn); f.box(o.wood, [-0.45, 0.45], [0.04, 0.46], [0.03, 0.46]).box('brassDark', [-0.05, 0.05], [0.34, 0.42], [0.46, 0.468]); for (const u of [-0.3, 0.3]) f.box('iron', [u - 0.02, u + 0.02], [0.04, 0.47], [0.025, 0.465]); ['quilt', 'cream', 'denim', 'mustard'].forEach((c, i) => f.box(c, [-0.36 + i * 0.02, 0.36 - i * 0.03], [0.47 + i * 0.075, 0.54 + i * 0.075], [0.06, 0.42])); f.stands('chest', [-0.46, 0.46], [0, 0.48], 0.8); } },
  shut: { w: 0.98, d: 0.04, eye: 'tall', free: 0.62, draw(h, p, turn, o) { h.shut(...p(0), turn, { ink: o.door, trim: o.wood }); } },
  plant: { w: 0.42, d: 0.42, eye: 'mid', free: 0, draw(h, p, turn, o) { const f = h.at(...p(0), turn); const [x, z] = f.go(0, 0.21); h.plant(x, 0, z, 0.92, o.roll.pick(['tomato', 'rose', null, 'yellow'])); f.stands('plant', [-0.19, 0.19], [0, 0.4], 0.9); } },
};

/* -------------------------------------------------------------------- */
/* And where what they make is made                                      */
/* -------------------------------------------------------------------- */

const bench = (f, ink, h, y, d) => { f.box(ink, [-h, h], [y - 0.05, y], [0.02, d]); for (const u of [-h + 0.05, h - 0.05]) for (const v of [0.07, d - 0.05]) f.box(ink, [u - 0.03, u + 0.03], [0, y - 0.05], [v - 0.03, v + 0.03]); return f; };
const CORNERS = {
  honey: { w: 1.36, d: 0.5, draw(h, f) {
    bench(f, 'wood', 0.64, 0.82, 0.44).box('wood', [-0.62, 0.62], [1.36, 1.39], [0, 0.22]); for (let i = 0; i < 6; i += 1) h.jar(...put(f, -0.54 + i * 0.13, 0.82, 0.16 + (i % 2) * 0.12), i % 3 ? 'honey' : 'amber', 'cream', 1.1); for (let i = 0; i < 8; i += 1) h.jar(...put(f, -0.54 + i * 0.15, 1.39, 0.11), i % 2 ? 'honey' : 'waxDark', 'brass');
    f.drum('steel', 0.055, 0.075, 0.17, 0.36, 0.82, 0.22, 12).drum('steelDark', 0.02, 0.055, 0.1, 0.36, 0.99, 0.22, 10).box('waxDark', [0.45, 0.53], [0.84, 0.98], [0.15, 0.28]); for (let i = 0; i < 4; i += 1) f.box('woodLight', [-0.5 + i * 0.09, -0.47 + i * 0.09], [0.02, 0.36], [0.06, 0.42]).box('honey', [-0.495 + i * 0.09, -0.475 + i * 0.09], [0.06, 0.32], [0.1, 0.38]);
    f.drum('cream', 0.11, 0.24, 0.05, 0.22, 0.12, 0.22, 16).ball('cream', 0.12, 0.22, 0.17, 0.22, [1, 0.8, 1]).drum('wicker', 0.24, 0.2, 0.12, 0.22, 0, 0.22, 14);
  } },
  cheese: { w: 1.36, d: 0.6, draw(h, f) {
    bench(f, 'woodLight', 0.64, 0.8, 0.5).box('linen', [-0.6, 0.18], [0.8, 0.806], [0.06, 0.5]); for (let i = 0; i < 5; i += 1) f.drum(i % 2 ? 'cheese' : 'linen', 0.1, 0.105, 0.055, -0.48 + (i % 3) * 0.23, 0.806 + Math.floor(i / 3) * 0.055, 0.2 + (i % 2) * 0.12, 16); f.ball('linen', 0.15, 0.4, 0.87, 0.27, [1.1, 0.62, 1.1], 0, 2);
    f.drum('copperDark', 0.27, 0.23, 0.3, -0.26, 0.06, 0.28, 18, true).drum('cream', 0.25, 0.25, 0.01, -0.26, 0.3, 0.28, 18).drum('tin', 0.13, 0.11, 0.26, 0.36, 0, 0.3, 14).drum('tin', 0.08, 0.13, 0.07, 0.36, 0.26, 0.3, 14); f.box('wood', [-0.34, 0.3], [1.74, 1.78], [0, 0.1]).ball('linen', 0.11, -0.12, 1.44, 0.12, [1, 1.35, 1], 0, 1).drum('linen', 0.012, 0.05, 0.16, -0.12, 1.58, 0.1, 8);
  } },
  strings: { w: 1.5, d: 0.56, draw(h, f) {
    for (const u of [-0.7, 0.7]) f.box('woodDark', [u - 0.025, u + 0.025], [0, 1.98], [0.2, 0.25]); f.box('woodDark', [-0.74, 0.74], [1.94, 1.99], [0.2, 0.25]); for (let i = 0; i < 9; i += 1) { const u = -0.58 + i * 0.145; f.drum('cord', 0.004, 0.004, 0.14, u, 1.8, 0.225, 4); for (let k = 0; k < 5; k += 1) f.ball(['wax', 'grape', 'walnutBrown'][i % 3], 0.034, u, 1.77 - k * 0.062, 0.225, [0.85, 1.05, 0.85], k * 0.7, 0); }
    f.drum('iron', 0.2, 0.2, 0.02, -0.2, 0.3, 0.28, 14).drum('copper', 0.26, 0.2, 0.26, -0.2, 0.32, 0.28, 18, true).drum('grape', 0.24, 0.24, 0.01, -0.2, 0.52, 0.28, 18); for (const a of [0, 2.1, 4.2]) f.box('iron', [-0.21 + Math.cos(a) * 0.17, -0.19 + Math.cos(a) * 0.17], [0, 0.3], [0.27 + Math.sin(a) * 0.17, 0.29 + Math.sin(a) * 0.17]);
    f.box('wood', [-0.02, 0.0], [0.4, 0.95], [0.3, 0.33]).drum('wicker', 0.19, 0.15, 0.2, 0.44, 0, 0.3, 14); for (let i = 0; i < 9; i += 1) f.ball('walnutBrown', 0.045, 0.44 + Math.cos(i * 2.3) * 0.1, 0.2, 0.3 + Math.sin(i * 2.3) * 0.1, [1, 0.9, 1], 0, 0);
  } },
  jars: { w: 1.3, d: 0.36, draw(h, f, o) {
    const at = [0.08, 0.46, 0.84, 1.22, 1.6]; for (const u of [-0.62, 0.62]) f.box(o.wood, [u - 0.018, u + 0.018], [0, 1.96], [0, 0.32]); f.box(o.wood, [-0.62, 0.62], [1.94, 1.97], [0, 0.32]); at.forEach((y, k) => { f.box(o.wood, [-0.62, 0.62], [y, y + 0.028], [0.005, 0.32]); for (let i = 0; i < 8; i += 1) if (noise(i * 3.1 + k * 1.7 + o.house.k) > 0.1) h.jar(...put(f, -0.54 + i * 0.155, y + 0.028, 0.16), ['plum', 'tomato', 'herb', 'marmalade', 'jamRed', 'pickle', 'aubergine'][(i + k * 3) % 7], k % 2 ? 'cream' : 'brass', 1.3); });
  } },
  wool: { w: 1.36, d: 0.72, draw(h, f) {
    const [x, z] = f.go(-0.28, 0.34); const ring = (g, ink) => h.add(g.rotateY(f.yaw).translate(x, 0.62, z), ink); ring(new THREE.TorusGeometry(0.27, 0.022, 6, 26), 'walnutBrown'); for (let i = 0; i < 4; i += 1) ring(new THREE.CylinderGeometry(0.009, 0.009, 0.54, 6).rotateZ((i * PI) / 4), 'wood');
    f.box('wood', [-0.5, 0.06], [0.2, 0.25], [0.24, 0.44]); for (const [u, v] of [[-0.46, 0.27], [-0.46, 0.41], [0.02, 0.34]]) f.box('wood', [u - 0.018, u + 0.018], [0, 0.2], [v - 0.018, v + 0.018]); for (const v of [0.28, 0.4]) f.box('wood', [-0.295, -0.265], [0.25, 0.66], [v - 0.012, v + 0.012]); f.box('wood', [0.0, 0.03], [0.25, 0.62], [0.33, 0.36]).ball('cream', 0.055, 0.015, 0.66, 0.345, [0.8, 1.5, 0.8]);
    f.drum('wicker', 0.21, 0.16, 0.2, 0.42, 0, 0.36, 14, true); ['tomato', 'mustard', 'cream', 'chinaBlue', 'moss', 'walnutBrown'].forEach((c, i) => f.ball(c, 0.078, 0.42 + Math.cos(i * 1.05) * 0.1, 0.17 + (i % 2) * 0.03, 0.36 + Math.sin(i * 1.05) * 0.1)); f.box('woodDark', [-0.5, 0.5], [1.5, 1.53], [0, 0.06]); ['tomato', 'cream', 'moss', 'mustard', 'chinaBlue'].forEach((c, i) => f.box(c, [-0.44 + i * 0.19, -0.32 + i * 0.19], [1.16, 1.5], [0.02, 0.07]));
  } },
  wood: { w: 1.5, d: 0.62, draw(h, f) {
    bench(f, 'woodLight', 0.7, 0.84, 0.56).box('wood', [-0.66, 0.66], [0.2, 0.23], [0.06, 0.5]).box('wood', [-0.55, -0.31], [0.84, 0.91], [0.2, 0.28]).box('iron', [-0.45, -0.41], [0.88, 0.97], [0.22, 0.26]).box('walnutBrown', [0.12, 0.34], [0.84, 0.9], [0.32, 0.39]).box('woodDark', [0.46, 0.66], [0.72, 0.9], [0.56, 0.6]).roll('iron', 0.012, 0.18, 0.56, 0.8, 0.6, false, 7);
    for (let i = 0; i < 11; i += 1) f.ball(i % 3 ? 'woodLight' : 'sand', 0.045, -0.6 + noise(i) * 1.2, 0.02, 0.15 + noise(i * 2.7) * 0.4, [1.2, 0.5, 0.8], i, 0); for (const [u, l, ink] of [[-0.5, 0.44, 'steel'], [-0.3, 0.3, 'steel'], [-0.14, 0.36, 'steelDark'], [0.06, 0.26, 'steel'], [0.24, 0.4, 'steelDark']]) f.box(ink, [u - 0.022, u + 0.022], [1.62 - l, 1.62], [0.02, 0.03]).box('wood', [u - 0.028, u + 0.028], [1.62, 1.74], [0.015, 0.045]);
    for (const u of [0.42, 0.62]) f.box('wood', [u - 0.016, u + 0.016], [0.23, 0.7], [0.12, 0.15]); f.box('wood', [0.42, 0.62], [0.42, 0.45], [0.1, 0.3]);
  } },
  boots: { w: 1.4, d: 0.6, draw(h, f) {
    f.box('wood', [-0.66, 0.66], [1.0, 1.03], [0, 0.26]).box('wood', [-0.66, 0.66], [1.4, 1.43], [0, 0.26]); for (const y of [1.03, 1.43]) for (let i = 0; i < 5; i += 1) for (const e of [-1, 1]) { const ink = ['soot', 'walnutBrown', 'jamRed', 'olive', 'soot'][(i + (y > 1.2 ? 2 : 0)) % 5]; f.ball(ink, 0.05, -0.52 + i * 0.26 + e * 0.045, y + 0.035, 0.14, [0.7, 0.7, 1.7], 0, 1).drum(ink, 0.034, 0.036, 0.09, -0.52 + i * 0.26 + e * 0.045, y + 0.04, 0.08, 8); }
    bench(f, 'woodDark', 0.42, 0.52, 0.5).box('iron', [-0.05, 0.05], [0.52, 0.6], [0.22, 0.32]).drum('iron', 0.02, 0.035, 0.2, 0, 0.6, 0.27, 8).ball('iron', 0.05, 0, 0.82, 0.29, [0.7, 0.4, 1.7]).ball('walnutBrown', 0.055, -0.25, 0.56, 0.3, [0.8, 0.7, 1.8], 0.5).drum('tin', 0.05, 0.05, 0.06, 0.27, 0.52, 0.16, 10).box('steel', [0.16, 0.2], [0.52, 0.535], [0.24, 0.44]); const [x, z] = f.go(-0.56, 0.4); h.stool(x, z, 'wood');
  } },
  song: { w: 1.3, d: 0.62, draw(h, f, o) {
    f.ball('walnutBrown', 0.15, -0.32, 1.16, 0.08, [1, 1.35, 0.42], 0, 2).box('wood', [-0.345, -0.295], [1.32, 1.98], [0.07, 0.1]).ball('soot', 0.03, -0.32, 1.2, 0.142, [1, 1, 0.3], 0, 1).box('walnutBrown', [-0.36, -0.28], [1.98, 2.07], [0.06, 0.1]); for (let i = 0; i < 3; i += 1) f.box('cream', [-0.335 + i * 0.012, -0.332 + i * 0.012], [1.08, 1.98], [0.143, 0.146]);
    f.box('soot', [0.05, 0.62], [0.5, 1.06], [0.05, 0.34]).box('keys', [0.09, 0.58], [0.74, 0.78], [0.34, 0.42]).box('soot', [0.05, 0.62], [0.68, 0.74], [0.32, 0.44]).box('brass', [0.12, 0.55], [0.86, 0.98], [0.34, 0.345]); for (const u of [0.09, 0.58]) f.box('soot', [u - 0.03, u + 0.03], [0, 0.5], [0.08, 0.32]); for (let i = 0; i < 8; i += 1) if (i % 4 !== 2) f.box('black', [0.12 + i * 0.058, 0.145 + i * 0.058], [0.78, 0.792], [0.34, 0.39]);
    h.chair(...f.go(-0.34, 0.36), o.turn, { ink: 'woodDark', seat: 'velvet' });
  } },
  bread: { w: 1.42, d: 0.68, draw(h, f) {
    f.box('stoneDark', [-0.66, 0.24], [0, 0.34], [0.02, 0.62]).box('stone', [-0.69, 0.27], [0.34, 0.39], [0, 0.66]).box('soot', [-0.5, 0.08], [0.04, 0.28], [0.62, 0.625]); for (const [u, v, n] of [[-0.42, 0.3, 4], [0.02, 0.3, 2]]) for (let i = 0; i < n; i += 1) f.drum(i % 2 ? 'clay' : 'clayDark', 0.17, 0.14, 0.05, u, 0.39 + i * 0.055, v, 16); f.drum('gold', 0.13, 0.13, 0.03, 0.02, 0.5, 0.3, 14);
    f.box('soot', [-0.5, 0.1], [0.39, 1.5], [0, 0.03]).box('wood', [0.32, 0.7], [0.02, 0.24], [0.08, 0.6]).ball('dough', 0.17, 0.51, 0.24, 0.34, [0.9, 0.45, 1.3], 0, 1); f.box('wood', [-0.66, 0.66], [1.56, 1.59], [0, 0.2]); for (let i = 0; i < 6; i += 1) f.drum(['clay', 'tin', 'clayDark'][i % 3], 0.05, 0.045, 0.12, -0.54 + i * 0.21, 1.59, 0.1, 10); const [x, z] = f.go(-0.24, 0.63); h.kitGlow(x, 0.12, z, o => o);
  } },
  stitch: { w: 1.3, d: 0.74, draw(h, f, o) {
    for (const u of [-0.42, 0.36]) f.box('woodDark', [u - 0.02, u + 0.02], [0, 1.02], [0.2, 0.24]).box('woodDark', [u - 0.02, u + 0.02], [0, 0.04], [0.08, 0.38]); f.box('woodDark', [-0.44, 0.38], [0.98, 1.02], [0.2, 0.24]).box('woodDark', [-0.44, 0.38], [0.5, 0.54], [0.2, 0.24]).box('linen', [-0.4, 0.34], [0.54, 0.98], [0.215, 0.225]);
    for (const e of [-1, 1]) f.box('tileBlue', [-0.03 + e * 0.32 - 0.02, -0.03 + e * 0.32 + 0.02], [0.56, 0.96], [0.225, 0.23]).ball('tileBlue', 0.045, -0.03 + e * 0.17, 0.74, 0.23, [1.5, 0.8, 0.15], 0, 1).ball('tileBlue', 0.02, -0.03 + e * 0.11, 0.78, 0.23, [1, 1, 0.2], 0, 1); f.box('tileBlue', [-0.045, -0.015], [0.6, 0.84], [0.225, 0.23]).ball('tileBlue', 0.06, -0.03, 0.88, 0.23, [1.2, 0.8, 0.12], 0, 1).box('tileBlue', [-0.38, 0.32], [0.57, 0.59], [0.225, 0.23]);
    f.drum('wicker', 0.13, 0.1, 0.13, 0.52, 0, 0.3, 12, true); ['tileBlue', 'tomato', 'mustard', 'herb'].forEach((c, i) => f.drum(c, 0.03, 0.03, 0.07, 0.52 + Math.cos(i * 1.6) * 0.055, 0.09, 0.3 + Math.sin(i * 1.6) * 0.055, 8)); h.chair(...f.go(-0.04, 0.52), (o.turn + 2) % 4, { ink: 'woodDark', seat: 'rose' });
  } },
  seeds: { w: 1.34, d: 0.46, draw(h, f, o) {
    h.light(...f.go(0, 0), o.turn, 1.1, [1.12, 1.96], { cloth: null }); for (const [y, d] of [[0.42, 0.42], [0.86, 0.36]]) f.box('wood', [-0.62, 0.62], [y, y + 0.03], [0.02, d]); for (const u of [-0.6, 0.6]) f.box('wood', [u - 0.02, u + 0.02], [0, 0.86], [0.03, 0.38]);
    for (const y of [0.45, 0.89]) for (let i = 0; i < 8; i += 1) { const u = -0.53 + i * 0.152; f.drum(['china', 'terracotta', 'sky'][i % 3], 0.045, 0.036, 0.075, u, y, 0.2, 9).ball('soil', 0.036, u, y + 0.07, 0.2, [1, 0.25, 1], 0, 0); const s = 0.6 + noise(i * 2.3 + y * 9) * 0.7; f.drum('leaf', 0.005, 0.007, 0.12 * s, u, y + 0.075, 0.2, 5); for (const e of [-1, 1]) f.ball('lettuce', 0.03 * s, u + e * 0.028, y + 0.08 + 0.11 * s, 0.17, [1.3, 0.45, 0.9], e, 0); }
    f.drum('tin', 0.1, 0.12, 0.2, 0.36, 0, 0.24, 12).roll('tin', 0.014, 0.22, 0.2, 0.14, 0.24, true, 7); for (let i = 0; i < 3; i += 1) f.box('sack', [-0.5 + i * 0.2, -0.34 + i * 0.2], [0, 0.24 - i * 0.04], [0.1, 0.24]);
  } },
  herbs: { w: 1.36, d: 0.5, draw(h, f) {
    f.box('woodDark', [-0.66, 0.66], [2.06, 2.13], [0.12, 0.19]); for (let i = 0; i < 9; i += 1) { const u = -0.58 + i * 0.145; const ink = ['herb', 'olive', 'leaf', 'marmalade', 'moss', 'lettuce', 'yellow'][i % 7]; f.drum('cord', 0.012, 0.012, 0.06, u, 1.99, 0.155, 5); for (let k = 0; k < 4; k += 1) f.ball(ink, 0.05, u + Math.cos(k * 1.6) * 0.022, 1.93 - k * 0.055, 0.155 + Math.sin(k * 1.6) * 0.022, [0.8, 1.2, 0.8], k, 0); }
    bench(f, 'wood', 0.6, 0.8, 0.42).drum('stone', 0.085, 0.06, 0.12, -0.36, 0.8, 0.2, 14).drum('stoneDark', 0.018, 0.026, 0.17, -0.33, 0.86, 0.2, 8); for (let i = 0; i < 5; i += 1) h.jar(...put(f, -0.1 + i * 0.14, 0.8, 0.13 + (i % 2) * 0.05), ['herb', 'marmalade', 'olive', 'yellow', 'plum'][i], 'wood', 1.05); f.box('linen', [-0.02, 0.4], [0.8, 0.806], [0.25, 0.4]); for (let i = 0; i < 12; i += 1) f.ball(i % 2 ? 'yellow' : 'herb', 0.018, 0.02 + noise(i) * 0.36, 0.812, 0.27 + noise(i * 3) * 0.11, [1, 0.5, 1], 0, 0);
  } },
  radio: { w: 1.5, d: 0.6, draw(h, f) {
    bench(f, 'woodDark', 0.7, 0.76, 0.54).box('wood', [-0.7, 0.7], [1.28, 1.31], [0, 0.24]); const set = (u, y, v, w, t, d, ink) => { f.box(ink, [u - w / 2, u + w / 2], [y, y + t], [v, v + d]).box('sand', [u - w * 0.44, u + w * 0.08], [y + t * 0.16, y + t * 0.86], [v + d, v + d + 0.006]).box('honey', [u + w * 0.14, u + w * 0.44], [y + t * 0.5, y + t * 0.82], [v + d, v + d + 0.006]).ball('brass', 0.016, u + w * 0.2, y + t * 0.25, v + d + 0.006, [1, 1, 0.6], 0, 0).ball('brass', 0.016, u + w * 0.36, y + t * 0.25, v + d + 0.006, [1, 1, 0.6], 0, 0); };
    set(-0.46, 0.76, 0.1, 0.4, 0.26, 0.2, 'walnutBrown'); set(0.02, 0.76, 0.08, 0.34, 0.22, 0.18, 'cream'); set(-0.5, 1.31, 0.02, 0.32, 0.2, 0.16, 'jamRed'); set(-0.12, 1.31, 0.02, 0.3, 0.18, 0.16, 'wood'); set(0.24, 1.31, 0.02, 0.28, 0.22, 0.16, 'chinaBlue'); set(0.55, 1.31, 0.02, 0.22, 0.15, 0.14, 'soot'); f.box('soot', [0.3, 0.62], [0.76, 0.8], [0.14, 0.42]); for (let i = 0; i < 7; i += 1) f.drum(i % 2 ? 'glass' : 'copper', 0.018, 0.02, 0.055, 0.34 + (i % 4) * 0.08, 0.8, 0.2 + Math.floor(i / 4) * 0.12, 7);
    f.box('steel', [0.5, 0.506], [1.46, 2.1], [0.08, 0.086]).box('sky', [-0.36, 0.3], [1.66, 2.1], [0.005, 0.015]).box('lettuce', [-0.2, 0.1], [1.78, 2.0], [0.015, 0.02]).box('lettuce', [-0.32, -0.14], [1.84, 2.06], [0.015, 0.02]); for (let i = 0; i < 9; i += 1) f.ball('tomato', 0.011, -0.3 + noise(i * 1.3) * 0.54, 1.7 + noise(i * 2.9) * 0.34, 0.024, [1, 1, 1], 0, 0);
  } },
  hens: { w: 1.2, d: 0.62, draw(h, f) {
    f.box('crate', [-0.52, 0.2], [0.02, 0.06], [0.06, 0.56]); for (const v of [0.06, 0.54]) f.box('crate', [-0.52, 0.2], [0.02, 0.3], [v - 0.012, v + 0.012]); for (const u of [-0.52, 0.2]) f.box('crateDark', [u - 0.012, u + 0.012], [0.02, 0.3], [0.05, 0.55]); f.box('sand', [-0.5, 0.18], [0.06, 0.11], [0.08, 0.53]);
    for (let i = 0; i < 9; i += 1) { const [u, v] = [-0.42 + (i % 4) * 0.17 + noise(i) * 0.05, 0.17 + Math.floor(i / 4) * 0.14 + noise(i * 3) * 0.04]; const ink = i === 5 ? 'soot' : 'corn'; f.ball(ink, 0.042, u, 0.145, v, [1, 0.9, 1.1], i, 1).ball(ink, 0.026, u + Math.cos(i) * 0.03, 0.19, v + Math.sin(i) * 0.03, [1, 1, 1], 0, 1).ball('orange', 0.008, u + Math.cos(i) * 0.058, 0.188, v + Math.sin(i) * 0.055, [1, 1, 1], 0, 0); }
    f.box('woodDark', [-0.18, -0.14], [0.3, 1.0], [0.02, 0.06]).box('woodDark', [-0.18, -0.14], [0.96, 1.0], [0.02, 0.32]).drum('tin', 0.03, 0.12, 0.09, -0.16, 0.78, 0.3, 12, true); const [x, z] = f.go(-0.16, 0.3); h.bulb(x, 0.78, z); f.drum('tin', 0.15, 0.12, 0.26, 0.42, 0, 0.28, 14, true).drum('corn', 0.13, 0.13, 0.01, 0.42, 0.2, 0.28, 14); f.drum('wicker', 0.14, 0.11, 0.1, 0.42, 0.62, 0.16, 12).box('wood', [0.24, 0.6], [0.59, 0.62], [0, 0.3]); for (let i = 0; i < 6; i += 1) f.ball(i % 2 ? 'cream' : 'crust', 0.035, 0.42 + Math.cos(i * 1.05) * 0.06, 0.73, 0.16 + Math.sin(i * 1.05) * 0.06, [0.85, 1.1, 0.85], 0, 1);
  } },
  silk: { w: 1.36, d: 0.6, draw(h, f) {
    for (const u of [-0.63, 0.63]) for (const v of [0.05, 0.53]) f.box('wood', [u - 0.022, u + 0.022], [0, 1.62], [v - 0.022, v + 0.022]); [0.3, 0.72, 1.14, 1.56].forEach((y, k) => { f.box('woodLight', [-0.62, 0.62], [y, y + 0.025], [0.04, 0.54]).box('woodLight', [-0.62, 0.62], [y + 0.025, y + 0.06], [0.53, 0.545]); if (k === 3) return;
      for (let i = 0; i < 16; i += 1) f.ball(i % 3 ? 'leaf' : 'herb', 0.055, -0.54 + noise(i * 1.7 + k) * 1.08, y + 0.035, 0.1 + noise(i * 3.3 + k) * 0.38, [1.2, 0.16, 1], i, 0); for (let i = 0; i < 12; i += 1) f.ball('linen', 0.013, -0.52 + noise(i * 2.9 + k * 3) * 1.04, y + 0.052, 0.1 + noise(i * 4.1 + k) * 0.38, [2.6, 0.9, 0.9], i * 1.3, 0); });
    for (let i = 0; i < 9; i += 1) f.box('crateDark', [-0.55 + i * 0.13, -0.54 + i * 0.13], [1.585, 1.86 + noise(i) * 0.14], [0.14 + noise(i * 2) * 0.24, 0.15 + noise(i * 2) * 0.24]); for (let i = 0; i < 11; i += 1) f.ball(i % 4 ? 'cream' : 'corn', 0.024, -0.52 + noise(i * 1.9) * 1.02, 1.66 + noise(i * 2.7) * 0.18, 0.16 + noise(i * 3.7) * 0.22, [0.8, 1.3, 0.8], 0, 1);
  } },
  baskets: { w: 1.44, d: 0.72, draw(h, f) {
    for (const [u, v, r, t, y] of [[-0.46, 0.34, 0.24, 0.3, 0], [-0.46, 0.34, 0.2, 0.16, 0.3], [-0.45, 0.33, 0.16, 0.12, 0.46]]) f.drum('wicker', r, r * 0.78, t, u, y, v, 16, true).drum('wickerDark', r + 0.012, r + 0.012, 0.03, u, y + t - 0.02, v, 16, true); f.drum('wickerDark', 0.18, 0.18, 0.02, 0.06, 0.03, 0.42, 14); for (let i = 0; i < 12; i += 1) { const a = (i * PI) / 6; f.box('wicker', [0.06 + Math.cos(a) * 0.18 - 0.007, 0.06 + Math.cos(a) * 0.18 + 0.007], [0.03, 0.36], [0.42 + Math.sin(a) * 0.18 - 0.007, 0.42 + Math.sin(a) * 0.18 + 0.007]); } for (let i = 0; i < 4; i += 1) f.drum('wicker', 0.19, 0.187, 0.024, 0.06, 0.04 + i * 0.027, 0.42, 14, true);
    f.drum('tin', 0.16, 0.13, 0.28, 0.5, 0, 0.26, 14); for (let i = 0; i < 16; i += 1) f.box(i % 3 ? 'olive' : 'wickerDark', [0.5 + Math.cos(i * 2.4) * 0.1 - 0.006, 0.5 + Math.cos(i * 2.4) * 0.1 + 0.006], [0.1, 0.95 + noise(i) * 0.4], [0.26 + Math.sin(i * 2.4) * 0.1 - 0.006, 0.26 + Math.sin(i * 2.4) * 0.1 + 0.006]); f.box('woodDark', [-0.66, 0.24], [1.6, 1.64], [0, 0.05]); for (let i = 0; i < 3; i += 1) f.drum('wicker', 0.12, 0.09, 0.14, -0.5 + i * 0.3, 1.44, 0.14, 12, true).drum('wickerDark', 0.126, 0.126, 0.02, -0.5 + i * 0.3, 1.57, 0.14, 12, true);
  } },
  beasts: { w: 1.1, d: 0.5, draw(h, f, o) {
    f.box('white', [-0.5, 0.5], [0.05, 0.9], [0.02, 0.44]).box(o.wood, [-0.53, 0.53], [0.9, 0.94], [0, 0.47]); for (const u of [-0.25, 0.25]) f.box('linen', [u - 0.22, u + 0.22], [0.12, 0.84], [0.44, 0.452]).ball('steel', 0.016, u + (u < 0 ? 0.17 : -0.17), 0.5, 0.46, [1, 1, 1], 0, 0);
    f.box('soot', [-0.42, 0.0], [0.94, 1.15], [0.12, 0.36]).box('black', [-0.4, -0.02], [1.15, 1.2], [0.18, 0.3]).roll('soot', 0.012, 0.16, -0.21, 1.26, 0.24, true, 7).box('brass', [-0.23, -0.19], [1.12, 1.16], [0.36, 0.366]); for (let i = 0; i < 4; i += 1) h.bottle(...put(f, 0.1 + i * 0.11, 0.94, 0.16 + (i % 2) * 0.1), ['greenDark', 'waxDark', 'glass', 'greenDark'][i], 0.85); f.box('glass', [-0.45, 0.45], [1.42, 1.44], [0, 0.18]); for (let i = 0; i < 7; i += 1) f.drum(['white', 'waxDark', 'sky', 'greenDark'][i % 4], 0.03, 0.034, 0.1, -0.38 + i * 0.125, 1.44, 0.09, 8);
  } },
  dogs: { w: 1.36, d: 0.84, draw(h, f) {
    f.drum('wicker', 0.44, 0.4, 0.16, -0.16, 0, 0.42, 20, true).drum('wickerDark', 0.455, 0.455, 0.04, -0.16, 0.13, 0.42, 20, true).drum('quilt', 0.4, 0.4, 0.06, -0.16, 0.02, 0.42, 18); [['crust', 0, 1], ['soot', 1.65, 0.86], ['cream', 3.2, 0.95], ['walnutBrown', 4.7, 0.8]].forEach(([ink, a, s]) => { const [u, v] = [-0.16 + Math.cos(a) * 0.2, 0.42 + Math.sin(a) * 0.2]; f.ball(ink, 0.14 * s, u, 0.14, v, [1.35, 0.75, 0.95], a, 2); const [p, q] = [u + Math.cos(a + 1.1) * 0.13 * s, v + Math.sin(a + 1.1) * 0.13 * s]; f.ball(ink, 0.075 * s, p, 0.235, q, [1, 0.9, 1], a, 1).ball('soot', 0.014, p + Math.cos(a + 1.1) * 0.075 * s, 0.235, q + Math.sin(a + 1.1) * 0.075 * s, [1, 1, 1], 0, 0); for (const e of [-1, 1]) f.ball(ink === 'soot' ? 'walnutBrown' : ink, 0.032 * s, p + Math.cos(a + 1.1 + e * 1.4) * 0.06 * s, 0.275, q + Math.sin(a + 1.1 + e * 1.4) * 0.06 * s, [0.7, 1.4, 0.5], a, 0); });
    f.ball('tomato', 0.07, -0.16, 0.17, 0.42, [1.3, 0.7, 1], 0, 1).drum('tin', 0.11, 0.09, 0.05, 0.5, 0, 0.36, 14).drum('chinaBlue', 0.1, 0.085, 0.05, 0.5, 0, 0.62, 14).drum('walnutBrown', 0.08, 0.08, 0.01, 0.5, 0.04, 0.36, 12); f.box('woodDark', [-0.4, 0.4], [1.5, 1.55], [0, 0.03]); ['jamRed', 'walnutBrown', 'chinaBlue'].forEach((c, i) => f.box('brassDark', [-0.3 + i * 0.26, -0.29 + i * 0.26], [1.47, 1.5], [0.03, 0.06]).box(c, [-0.31 + i * 0.26, -0.28 + i * 0.26], [1.0 + i * 0.06, 1.48], [0.035, 0.05]));
  } },
  worms: { w: 1.32, d: 0.62, draw(h, f) {
    f.box('crate', [-0.58, 0.12], [0.03, 0.56], [0.05, 0.56]).box('crateDark', [-0.6, 0.14], [0.56, 0.6], [0.02, 0.58]).box('iron', [-0.28, -0.18], [0.5, 0.54], [0.56, 0.575]); for (const y of [0.18, 0.36]) f.box('crateDark', [-0.585, 0.125], [y, y + 0.012], [0.045, 0.565]); f.drum('soil', 0.13, 0.1, 0.03, 0.4, 0.2, 0.3, 14).drum('tin', 0.15, 0.12, 0.22, 0.4, 0, 0.3, 14, true).box('wood', [0.4, 0.42], [0.2, 0.62], [0.2, 0.22]);
    f.ball('pumpkin', 0.2, -0.24, 0.75, 0.3, [1.15, 0.8, 1.15], 0.4, 2).drum('olive', 0.018, 0.026, 0.07, -0.24, 0.9, 0.3, 6); f.box('wood', [-0.42, 0.42], [1.42, 1.45], [0, 0.18]); for (let i = 0; i < 4; i += 1) f.drum('brassDark', 0.035, 0.045, 0.03, -0.3 + i * 0.2, 1.45, 0.09, 10).drum('brass', 0.012, 0.014, 0.06, -0.3 + i * 0.2, 1.48, 0.09, 8).drum('brass', 0.05, 0.022, 0.08, -0.3 + i * 0.2, 1.54, 0.09, 12, true);
  } },
  books: { w: 1.5, d: 0.36, draw(h, f, o) {
    const at = [0.1, 0.46, 0.82, 1.18, 1.54]; for (const u of [-0.72, 0, 0.72]) f.box(o.wood, [u - 0.018, u + 0.018], [0, 1.92], [0, 0.3]); f.box(o.wood, [-0.74, 0.74], [1.9, 1.94], [0, 0.31]); at.forEach((y, k) => { f.box(o.wood, [-0.72, 0.72], [y, y + 0.026], [0.005, 0.3]); h.books(f, [-0.68, k === 2 ? -0.32 : -0.04], y + 0.026, 0.15, o.house.k + k * 5); h.books(f, [0.04, k === 3 ? 0.34 : 0.68], y + 0.026, 0.15, o.house.k + k * 9 + 3); });
    f.drum('brassDark', 0.05, 0.06, 0.02, -0.16, 0.846, 0.16, 10).ball('tileBlue', 0.085, -0.16, 0.96, 0.16, [1, 1, 1], 0, 2).ball('lettuce', 0.07, -0.13, 0.98, 0.185, [1, 0.8, 1], 0, 1); for (let i = 0; i < 5; i += 1) f.box(['cream', 'sky', 'cream', 'rose', 'cream'][i], [0.42, 0.64], [1.206 + i * 0.022, 1.226 + i * 0.022], [0.06, 0.26]);
  } },
};
/** A place in a frame, with its height, for what homekit.js puts down by itself. */
const put = (f, u, y, v) => { const [x, z] = f.go(u, v); return [x, y, z]; };

/* -------------------------------------------------------------------- */
/* Where all of it goes                                                  */
/* -------------------------------------------------------------------- */

const rect = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });
const meet = (a, b) => a.x0 < b.x1 - 1e-6 && a.x1 > b.x0 + 1e-6 && a.z0 < b.z1 - 1e-6 && a.z1 > b.z0 + 1e-6;
const HER = 0.29; // a little more than she is across (scene.js), and than anybody is
const CELL = 0.1;

const WALLS = {
  back: { turn: 0, p: (r, c) => (u) => [c + u, r.back], out: [0, 1], span: (r) => [r.minX, r.maxX] },
  left: { turn: 1, p: (r, c) => (u) => [r.minX, c - u], out: [1, 0], span: (r) => [r.back, -0.1] },
  right: { turn: 3, p: (r, c) => (u) => [r.maxX, c + u], out: [-1, 0], span: (r) => [r.back, -0.1] },
};
const box = (r, wall, c, w, d0, d1) => (wall === 'back' ? rect(c - w / 2, c + w / 2, r.back + d0, r.back + d1) : wall === 'left' ? rect(r.minX + d0, r.minX + d1, c - w / 2, c + w / 2) : rect(r.maxX - d1, r.maxX - d0, c - w / 2, c + w / 2));

/** What a household has, the most needed first. */
function wanted({ family, make, kind }, roll) {
  const flat = kind === 'flat'; const child = family.with.some(([, , where]) => where === 'desk');
  const all = [family.old === 2 && !flat ? 'cook' : 'kitchen', 'corner']; if (!flat && family.old) all.push('fire');
  all.push(...(family.bed ? ['bed', 'armchair'] : ['sofa']), ...(child ? ['desk'] : []), ...(family.with.some(([, , where]) => where === 'easy') ? ['armchair'] : []), 'shut');
  const more = family.old === 2 ? ['dresser', 'chest', 'telly', 'shut', 'plant'] : family.old ? ['telly', 'dresser', 'shut', 'plant'] : ['telly', make === 'books' ? 'wardrobe' : 'shelf', 'shut', 'wardrobe', 'plant', 'armchair'];
  if (roll.chance(0.5)) more.push(more.shift()); return [...all, ...more];
}

/** One way of furnishing it, or null if somebody would not get everywhere. */
function furnish(r, door, house, roll, less) {
  const [W, D] = [r.maxX - r.minX, -r.back]; const solids = []; const clear = [rect(door - 0.62, door + 0.62, -1.15, 0.1)]; const put_ = [];
  // The table in the middle, whoever opens behind it, and whoever comes in before it.
  const tw = W > 7.4 ? 1.5 : 1.25; const ends = W > 6.4 ? 2 : 1; const side = roll.pick([-1, 1]); const reach = Math.max(0, W / 2 - 1.5 - tw / 2 - (ends > 1 ? 0.4 : 0.2)); const tx = (r.minX + r.maxX) / 2 + roll.range(-reach, reach); const tz = r.back + 1.8 + roll.range(0, Math.max(0, D - 4.1)) * 0.6;
  const table = { x: tx, z: tz, w: tw, d: 0.8 }; const seats = [{ at: [tx + side * (tw / 2 + 0.26), tz], turn: side < 0 ? 1 : 3 }]; if (ends > 1) seats.push({ at: [tx - side * (tw / 2 + 0.26), tz], turn: side < 0 ? 3 : 1 });
  solids.push(rect(tx - tw / 2, tx + tw / 2, tz - 0.4, tz + 0.4)); for (const s of seats) solids.push(rect(s.at[0] - 0.22, s.at[0] + 0.22, tz - 0.22, tz + 0.22));
  const keeper = { x: tx + roll.range(-0.3, 0.3), z: tz - 0.4 - 0.36 }; clear.push(rect(tx - tw / 2, tx + tw / 2, tz - 0.4 - 0.66, tz - 0.4), rect(tx - tw / 2, tx + tw / 2, tz + 0.4, tz + 1.12));
  const its = { ...CORNERS[house.make], eye: 'tall', free: 0.5 };
  for (const id of wanted(house, roll).filter((k, i) => i < 14 - less)) {
    const piece = id === 'corner' ? its : PIECES[id]; const walls = id === 'kitchen' || id === 'cook' ? (roll.chance(W > 7 ? 0.35 : 0.12) ? [roll.pick(['left', 'right']), 'back'] : ['back']) : id === 'shut' ? ['back', 'left', 'right'] : id === 'sofa' || id === 'telly' ? [...roll.pick([['left', 'right'], ['right', 'left']]), 'back'] : roll.pick([['left', 'right', 'back'], ['right', 'left', 'back'], ['back', 'right', 'left']]);
    let found = null;
    for (const wall of walls) {
      const [a, b] = WALLS[wall].span(r); const [lo, hi] = [a + piece.w / 2 + 0.02, b - piece.w / 2 - 0.02]; if (hi < lo) continue;
      // In a corner, or close beside something; and if not there, then anywhere.
      const at = [lo, hi]; for (const q of put_) if (q.wall === wall) at.push(q.c + (q.piece.w + piece.w) / 2 + 0.05, q.c - (q.piece.w + piece.w) / 2 - 0.05); if (roll.chance(0.5)) at.reverse(); for (let i = 0; i < 8; i += 1) at.push(roll.range(lo, hi));
      found = at.find((c) => c >= lo - 1e-9 && c <= hi + 1e-9 && ![...solids, ...clear].some((q) => meet(q, box(r, wall, c, piece.w, 0, piece.d))) && !solids.some((q) => meet(q, box(r, wall, c, piece.w * 0.86, piece.d, piece.d + piece.free))));
      if (found !== undefined) { put_.push({ id, wall, c: found, piece }); if (piece.d > 0.1) solids.push(box(r, wall, found, piece.w, 0, piece.d)); if (piece.free) clear.push(box(r, wall, found, piece.w * 0.86, piece.d, piece.d + piece.free)); break; }
    }
    if (found === undefined && ['kitchen', 'cook', 'corner'].includes(id)) return null;
  }

  /* And through it, on paper: from the door to all of the floor that is not stood on. */
  const nx = Math.floor((W - 2 * HER) / CELL); const nz = Math.floor((D - 2 * HER) / CELL); const at = (i, k) => [r.minX + HER + (i + 0.5) * CELL, r.back + HER + (k + 0.5) * CELL];
  const off = (x, z, q) => Math.hypot(Math.max(q.x0 - x, 0, x - q.x1), Math.max(q.z0 - z, 0, z - q.z1)); const open = (x, z) => x > r.minX + HER && x < r.maxX - HER && z > r.back + HER && z < -0.05 && Math.hypot(x - keeper.x, z - keeper.z) > HER + 0.3 && !solids.some((q) => off(x, z, q) < HER);
  const free = []; for (let k = 0; k < nz; k += 1) for (let i = 0; i < nx; i += 1) free.push(open(...at(i, k)));
  const first = (nz - 1) * nx + Math.max(0, Math.min(nx - 1, Math.floor((door - r.minX - HER) / CELL))); if (!free[first]) return null; const seen = new Set([first]); const todo = [first];
  while (todo.length) { const q = todo.pop(); const [i, k] = [q % nx, Math.floor(q / nx)]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (k + b) * nx + i + a; if (i + a >= 0 && i + a < nx && k + b >= 0 && k + b < nz && free[n] && !seen.has(n)) { seen.add(n); todo.push(n); } } }
  let lost = 0; free.forEach((f, q) => { if (f && !seen.has(q) && at(q % nx, Math.floor(q / nx))[1] > tz - 0.4) lost += 1; }); if (lost > 3) return null;
  /** Where one can stand to look at something: as near as may be to (x, z). */
  const near = (x, z) => { let best = null; let least = Infinity; for (const q of seen) { const [a, b] = at(q % nx, Math.floor(q / nx)); const d = Math.hypot(a - x, b - z); if (d < least) { least = d; best = [a, b]; } } return best; };
  return { table, seats, keeper, put: put_, near, solids };
}
/** The first that will do, with less and less in it. */
export function layOut(r, door, house) {
  for (let go = 0; go < 90; go += 1) { const roll = dice(house.look + go * 13); roll(); const plan = furnish(r, door, house, roll, Math.floor(go / 12)); if (plan) return { ...plan, go, roll }; }
  return null;
}

/* -------------------------------------------------------------------- */
/* And what is hung up between it                                        */
/* -------------------------------------------------------------------- */

function hangings(r, plan, roll) {
  const taken = { back: [], left: [], right: [] }; for (const q of plan.put) taken[q.wall].push({ c: q.c, w: q.piece.w, eye: q.piece.eye, d: q.piece.d });
  return (w, walls, over = ['low', 'mid']) => {
    for (const wall of walls) {
      const [a, b] = WALLS[wall].span(r); const at = []; for (let c = a + w / 2 + 0.12; c <= b - w / 2 - 0.12; c += 0.08) if (!taken[wall].some((q) => !over.includes(q.eye) && Math.abs(q.c - c) < (q.w + w) / 2 + 0.03)) at.push(c);
      if (!at.length) continue;
      // Over the middle of something, best, or in the middle of what is left.
      const mids = taken[wall].filter((q) => over.includes(q.eye)).map((q) => q.c); const c = mids.map((m) => at.reduce((n, q) => (Math.abs(q - m) < Math.abs(n - m) ? q : n), at[0])).find((q, i) => Math.abs(q - mids[i]) < 0.05) ?? at[Math.floor(at.length * roll.range(0.35, 0.65))];
      const d = Math.max(0, ...taken[wall].filter((q) => Math.abs(q.c - c) < (q.w + w) / 2).map((q) => q.d)); taken[wall].push({ c, w, eye: 'hung', d: 0 });
      return { wall, c, d, turn: WALLS[wall].turn, p: WALLS[wall].p(r, c) };
    }
    return null;
  };
}

/* -------------------------------------------------------------------- */
/* Whoever is there                                                      */
/* -------------------------------------------------------------------- */

/* As in the street (people.js), but that one takes one's hat off, and hangs up one's coat and one's bag; and
   an old lady who is in black out there has a cardigan for the house. */
const CARDIGANS = ['#5a4a72', '#7a4038', '#3f6468', '#6a5a3a', '#4a5f7a', '#7a4a5e', '#3a3340'];
const OFF = STYLE.cap | STYLE.coat | STYLE.bag;
const atHome = (roll, sort) => { const who = somebody(roll, sort, false); return { ...who, style: who.style & ~OFF, ...(sort === 'bebia' && { top: roll.pick(CARDIGANS) }) }; };

/* -------------------------------------------------------------------- */
/* The room                                                              */
/* -------------------------------------------------------------------- */

function room(kit, spec) {
  const { house } = spec; const { family } = house; const r = spec.room; const plan = layOut(r, spec.door.x, house); const { table, seats, keeper } = plan; const roll = dice(house.look * 3 + 5); roll();
  const h = household(kit); h.bulb = (x, y, z) => { kit.bulb(x, y, z, 0.045); }; h.kitGlow = (x, y, z) => kit.glowBox([x - 0.12, x + 0.12], [y, y + 0.05], [z - 0.012, z + 0.012]);
  const o = { house, family, roll, flip: roll.pick([-1, 1]), wood: roll.pick(family.old ? ['walnutBrown', 'woodDark', 'wood'] : ['wood', 'woodLight', 'walnutBrown']), ink: roll.pick(['cream', 'mint', 'linen', 'sky', 'sand', 'moss']), cover: roll.pick(['denim', 'moss', 'velvet', 'walnutBrown', 'plum', 'greenDark', 'sand']), cloth: roll.pick([['tomato', 'linen'], ['linen', 'cream'], ['mustard', 'cream'], ['sky', 'linen'], ['checkRed', 'linen']]), door: roll.pick(['cream', 'linen', 'mint', 'wood']) };

  for (const { id, wall, c, piece } of plan.put) {
    const { turn } = WALLS[wall]; const p = WALLS[wall].p(r, c);
    if (id === 'corner') { const f = h.at(...p(0), turn); piece.draw(h, f, { ...o, turn }); f.stands('corner', [-piece.w / 2, piece.w / 2], [0, piece.d], 1.4); } else piece.draw(h, p, turn, o);
  }
  // The table, with what there is on it for whoever comes.
  const { x: tx, z: tz, w: tw, d: td } = table; const cloth = roll.pick(['oilcloth', 'linen', null, 'sky', 'cream']); const top = h.table(tx, tz, tw, td, { ink: o.wood, cloth, edge: cloth ? roll.pick(['checkRed', 'tileBlue', 'mustard', cloth]) : null }); h.solid('table', [tx - tw / 2, tx + tw / 2], [tz - td / 2, tz + td / 2], 0.8);
  seats.forEach(({ at: [x, z], turn }, i) => { h.chair(x, z, turn, { ink: o.wood, seat: i ? 'woodLight' : o.wood }); h.solid('chair', [x - 0.22, x + 0.22], [z - 0.22, z + 0.22], 0.9); });
  h.cylinder('wood', 0.16, 0.11, 0.08, tx + 0.14, top, tz, 14); for (let i = 0; i < 6; i += 1) h.ball([['apple', 'appleGreen'], ['orange', 'lemon'], ['grape', 'grapeGreen']][house.k % 3][i % 2], 0.045, tx + 0.14 + Math.cos(i * 1.05) * 0.075, top + 0.09, tz + Math.sin(i * 1.05) * 0.075);
  h.jug(tx - tw / 2 + 0.3, top, tz + 0.1, 1.1, roll.pick(['chinaBlue', 'clay', 'cream'])); h.plate(tx - 0.16, top, tz - 0.14, 0.11); h.glass(tx + tw / 2 - 0.2, top, tz + 0.18); h.plate(tx + tw / 2 - 0.26, top, tz - 0.12, 0.09); h.ball('gold', 0.05, tx - 0.16, top + 0.03, tz - 0.14, [1.4, 0.6, 1]);

  // Windows, the photograph, a clock; and by the door what one comes in with.
  const hang = hangings(r, plan, roll); const sides = roll.pick([['left', 'right'], ['right', 'left']]);
  for (const wall of sides) { const q = hang(1.24, [wall], ['low']); if (q) h.light(...q.p(0), q.turn, 0.94, [1.04, 1.9], { cloth: o.cloth }); }
  const by = spec.door.x > (r.minX + r.maxX) / 2 ? 'right' : 'left'; const hooks = hang(0.9, [by, by === 'left' ? 'right' : 'left']); if (hooks) h.hooks(...hooks.p(0), hooks.turn, family.with.length > 1 ? ['moss', 'tomato', 'chinaBlue'] : [o.cover === 'moss' ? 'denim' : 'moss', 'walnutBrown']);
  const picture = hang(0.52, ['back', ...sides]) ?? hang(0.52, ['back', ...sides], ['low', 'mid', 'hung']); const f = h.at(...picture.p(0), picture.turn); f.sign(`photo:${['family', 'hills', 'street'][house.told % 3]}`, 0.46, 0.34, 0, 1.58, 0.02, roll.pick(['woodDark', 'brass', 'soot']));
  const clock = hang(0.34, [...sides, 'back']); if (clock) h.at(...clock.p(0), clock.turn).sign('clock', 0.27, 0.27, 0, 1.78, 0.02, 'brass');
  h.top('rug2', 2.5, 1.7, Math.max(r.minX + 1.3, Math.min(r.maxX - 1.3, tx)), 0, Math.min(-1.15, tz + 0.42), 0.012, 'wine');
  const sofa = plan.put.find((q) => q.id === 'sofa'); const over = sofa ?? plan.put.find((q) => q.id === 'armchair'); if (over) { const [x, z] = h.at(...WALLS[over.wall].p(r, over.c)(0), WALLS[over.wall].turn).go(0, over.piece.d + 0.3); h.top('rug', 1.4, 0.85, Math.max(r.minX + 0.75, Math.min(r.maxX - 0.75, x)), 0, Math.max(r.back + 0.5, Math.min(-0.5, z)), 0.012, 'wine'); }
  h.lamp(tx - 0.1, 1.98, tz + 0.3, roll.pick(['tomato', 'linen', 'copper', 'moss', 'mustard'])); if (over) { const [x, z] = h.at(...WALLS[over.wall].p(r, over.c)(0), WALLS[over.wall].turn).go(0, 0.8); h.lamp(x, 2.22, Math.min(-0.8, z), 'linen'); }

  /* Who else lives there, each where they like to be: `end` is at the table. */
  const free = [...seats]; const guests = [];
  for (const [sort, how, where] of family.with) {
    let at = null; const easy = plan.put.find((q) => q.id === 'armchair') ?? sofa; const desk = plan.put.find((q) => q.id === 'desk');
    if (where === 'easy' && easy && !easy.sat) { easy.sat = true; const q = h.at(...WALLS[easy.wall].p(r, easy.c)(easy === sofa ? 0.36 : 0), WALLS[easy.wall].turn); at = { at: q.go(0, 0.46), yaw: q.yaw, seat: 0.44, talks: 0.7 }; } else if (where === 'desk' && desk) { const q = h.at(...WALLS[desk.wall].p(r, desk.c)(0), WALLS[desk.wall].turn); at = { at: q.go(0, 0.72), yaw: q.yaw + PI, seat: 0.46, talks: 2 }; } else if (free.length) { const s = free.shift(); at = { at: s.at, yaw: (s.turn * PI) / 2, seat: 0.46, talks: 0.35 }; }
    if (!at) continue; guests.push({ ...at, does: 'sit', as: atHome(roll, sort), bits: STYLE, there: isIn(how) });
  }
  const who = atHome(roll, family.opens[0]); const she = ['woman', 'bebia'].includes(who.sort);
  const corner = plan.put.find((q) => q.id === 'corner'); const cf = h.at(...WALLS[corner.wall].p(r, corner.c)(0), WALLS[corner.wall].turn); const its = listed(house);
  return {
    keeper: { ...keeper, figure: she ? 'female' : 'male', who: { as: who, bits: STYLE }, look: { shirt: who.top, trousers: who.bottom, hair: who.hair } },
    guests, lamps: h.lamps, lampPower: 0.72, lampColour: roll.pick([0xffd9a6, 0xffcf96, 0xffe0b8]),
    counter: { x: tx, z: tz + td / 2 + 0.42 }, counterZone: { x: [tx - tw / 2, tx + tw / 2], z: [tz + td / 2 + 0.03, tz + td / 2 + 0.72] },
    looks: [
      { id: 'photo', name: 'the photograph', at: put(f, 0, 1.58, 0.03), from: plan.near(...f.go(0, picture.d + 0.55)), wide: 0.6 },
      { id: 'corner', name: its.card[0].replace(/^(The|What|A) /, (m) => m.toLowerCase()), at: put(cf, 0, 0.95, corner.piece.d * 0.6), from: plan.near(...cf.go(0, corner.piece.d + 0.5)), wide: 0.9 },
    ],
    moves: darkness(h.panes), greeting: greets(house),
  };
}

/* What is on the walls and underfoot: in an old house boards or limewash, in a newer one paper. */
const PAPER = [
  { wall: '#e9e0cc', dado: '#b9ab8c', rail: '#6f5a40', bloom: '#b5686a', bloom2: '#c9a04a', leaf: '#8d967a' }, { wall: '#dfe5dc', dado: '#9fae98', rail: '#5a6b54', bloom: '#d9a0a8', bloom2: '#8aa3b8', leaf: '#7a9a7a' }, { wall: '#ece4e0', dado: '#b8a09a', rail: '#70504a', bloom: '#8a9ab8', bloom2: '#c98a90', leaf: '#9aa38a' },
  { wall: '#f0e6c4', dado: '#c2a870', rail: '#7a5f34', bloom: '#c9803a', bloom2: '#a8563f', leaf: '#8a9a5a' }, { wall: '#dbe2ea', dado: '#93a4b4', rail: '#4f6070', bloom: '#6f8ab0', bloom2: '#d0b070', leaf: '#8fa098' },
];
const LIME = [['#f1e6cf', '#b8a888'], ['#dfe8e0', '#93aa9c'], ['#f0dcc6', '#b98a6a'], ['#dce4ec', '#8a9fb4'], ['#efe9dc', '#a7a08c'], ['#ecdfc0', '#8f9a68']];
const BOARDS = [undefined, [176, 142, 96], [126, 96, 70], [150, 164, 138]];
const OAK = [['#b88c5a', 'rgba(70,42,18,0.4)'], ['#9a6c40', 'rgba(50,28,12,0.45)'], ['#c49c6c', 'rgba(90,58,28,0.35)'], ['#7f5836', 'rgba(40,22,10,0.5)']];
const LINO = [['#a9b0a4', '#c9c5b2'], ['#b08a6a', '#d0b894'], ['#8fa0a8', '#c4ccc8'], ['#a4785a', '#8c6248']];

/** What khonirooms.js is to know of one of them, as of any other room; `at` is the house as khonihomes.js has built it. */
export function roomFor(id, at) {
  const house = houseOf(id); if (!house) return null;
  const roll = dice(house.look + 101); roll(); const old = house.kind === 'flat' ? 0 : house.kind === 'twoStorey' ? Math.max(0, house.family.old - 1) : house.family.old;
  const walls = old === 2 ? roll.pick(['boards', 'lime', 'boards']) : old ? roll.pick(['lime', 'lime', 'paper']) : roll.pick(['paper', 'paper', 'lime']); const under = old === 2 ? roll.pick(['oak', 'clay', 'oak']) : house.kind === 'flat' ? roll.pick(['lino', 'oak']) : roll.pick(['oak', 'oak', 'lino']);
  const paint = roll.pick(['#cfc6b4', '#d8cfb8', '#c9d2c4', '#d9c6b0']); const [lime, boards, oak, squares, paper] = [roll.pick(LIME), roll.pick(BOARDS), roll.pick(OAK), roll.pick(LINO), roll.pick(PAPER)];
  const RUGS = [['#5e6b3a', '#efe2bf', '#8a4a30'], ['#8f2f35', '#e3c98f', '#2f3a52'], ['#2f4a6b', '#e6d6b0', '#7a3a2f'], ['#6b3f5a', '#e9d9b8', '#2f3a34']]; const rug = roll.pick([0, 1, 2, 3]);
  return {
    design: room, house, deep: Math.min(at.deep - 0.2, 5.1), tall: old === 2 ? 2.5 : undefined, underfoot: under === 'lino' ? 'tile' : 'wood',
    wall: walls === 'boards' ? () => planks(boards) : walls === 'lime' ? () => limewash({ wall: lime[0], foot: lime[1] }) : undefined, floor: under === 'oak' ? () => parquet(...oak) : under === 'lino' ? () => lino(...squares) : () => clayFloor('#9a6a48', '#6f4a30'),
    colours: { ...(walls === 'paper' && { ...paper, pattern: 'floral' }), paint, trim: roll.pick(['#6b5a4a', '#5d3b20', '#4f6b84', '#5f6b4a']) },
    cells: [photo(['family', 'hills', 'street'][house.told % 3]), { kind: 'rug', w: 256, h: 154, arg: RUGS[rug] }, { kind: 'rug', key: 'rug2', w: 256, h: 174, arg: RUGS[(rug + 1 + (house.k % 3)) % 4] }],
    more: { ...HOUSEHOLD, wine: '#6e1c26', mustard: '#d1a03a', soil: '#3f2c1e' },
  };
}
