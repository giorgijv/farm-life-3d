/* khonishops.js — the other rooms along Khoni's main road: where one is given something
 * for it, has something done, or sends something off. Put together as those in
 * khonirooms.js are, which has the list of them all, out of the same pieces (roomkit.js).
 */
import * as THREE from 'three';
import { hello, noise } from './interiors.js';
import { PI, SERIF, FRONT, limewash, tiledWall, flags, canvasOf, write, board, photo, label, pieces } from './roomkit.js';

const TAU = PI * 2;
/** Books, side by side: along x or along z, and some of them leaning on the others. */
const BINDINGS = ['velvet', 'greenDark', 'chinaBlue', 'goldDark', 'paper', 'plum', 'teal', 'walnutBrown', 'torchRed', 'linen'];
const books = (p, [a, b], y, [c, d], along, seed, high = 0.27) => {
  for (let at = a, k = seed; at < b - 0.03; k += 1) {
    const w = 0.024 + noise(k) * 0.036; const h = high * (0.72 + noise(k + 0.4) * 0.28); const deep = d - (d - c) * noise(k + 0.8) * 0.2;
    if (at + w > b) break;
    if (noise(k * 2.3) < 0.94) { const colour = BINDINGS[Math.floor(noise(k * 1.7) * BINDINGS.length)]; if (along === 'x') p.block(colour, [at, at + w], [y, y + h], [c, deep]); else p.block(colour, [c, deep], [y, y + h], [at, at + w]); }
    at += w + 0.003;
  }
};
const pile = (p, x, y, z, n, seed) => { let at = y; for (let k = 0; k < n; k += 1) { const h = 0.025 + noise(seed + k) * 0.03; const [w, d] = [0.1 + noise(seed + k * 3) * 0.03, 0.075 + noise(seed + k * 5) * 0.02]; const g = new THREE.BoxGeometry(w * 2, h, d * 2).rotateY((noise(seed + k * 7) - 0.5) * 0.7).translate(x, at + h / 2, z); p.add(g, BINDINGS[Math.floor(noise(seed + k * 11) * BINDINGS.length)]); at += h; } return at; };

/* -------------------------------------------------------------------- */
/* The pharmacy                                                          */
/* -------------------------------------------------------------------- */

/* One of those that was one before anybody here was born: a wall of small drawers with a
   brass knob on each, and only she knows what is in which. */
function pharmacy(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  // The drawers, and over them the jars.
  const [dx, top] = [[-2.3, maxX], 1.02];
  block('walnutBrown', dx, [0, top], [back, back + 0.42]); block('marble', [dx[0] - 0.02, dx[1]], [top, top + 0.03], [back, back + 0.46]);
  for (let r = 0; r < 4; r += 1) for (let k = 0; k < 19; k += 1) {
    const x = dx[0] + 0.05 + k * 0.359;
    block((r + k) % 5 ? 'wood' : 'woodLight', [x, x + 0.33], [0.1 + r * 0.225, 0.3 + r * 0.225], [back + 0.42, back + 0.435]); block('brass', [x + 0.15, x + 0.18], [0.185 + r * 0.225, 0.215 + r * 0.225], [back + 0.435, back + 0.462]); block('paper', [x + 0.09, x + 0.24], [0.24 + r * 0.225, 0.275 + r * 0.225], [back + 0.435, back + 0.438]);
  }
  p.shelves('jars', dx, [back, back + 0.26], [1.36, 1.7, 2.04], { colour: 'walnutBrown', h: 2.32, posts: 4 });
  for (const [r, y] of [1.05, 1.36, 1.7, 2.04].entries()) for (let x = dx[0] + 0.14, k = r * 40; x < dx[1] - 0.12; k += 1) {
    const s = 0.8 + noise(k) * 0.5; const z = back + 0.14;
    if (noise(k * 1.9) < 0.42) p.jar(x, y, z, 'china', noise(k) > 0.5 ? 'china' : 'brass', s * 1.15); else if (noise(k * 1.9) < 0.75) p.bottle(x, y, z, ['bottleBrown', 'bottleBlue', 'bottle'][k % 3], s * 0.9); else p.jar(x, y, z, ['honey', 'herb', 'hay', 'velvet'][k % 4], 'glass', s);
    x += 0.13 + noise(k * 3.1) * 0.1;
  }
  // The counter, with a front of glass for what needs no asking.
  const [cx, cz] = [[-2.3, maxX], [-3.75, -3.1]];
  block('walnutBrown', cx, [0, 0.4], [cz[0] + 0.05, cz[1] - 0.04]); block('linen', cx, [0.4, 0.92], [cz[0] + 0.05, cz[0] + 0.1]); for (const y of [0.4, 0.66]) block('icing', cx, [y, y + 0.012], [cz[0] + 0.08, cz[1] - 0.06]);
  for (const [y, s] of [[0.412, 3], [0.672, 90]]) p.packed([cx[0] + 0.1, cx[1] - 0.1], y, -3.38, 'x', s, ['pill', 'mint', 'sky', 'icing', 'medGreen', 'rose', 'yellow'], 0.2);
  kit.pane([cx[0] + 0.02, cx[1]], [0.4, 0.92], [cz[1] - 0.05, cz[1] - 0.035]); for (let x = cx[0]; x < cx[1]; x += 1.37) block('brass', [x, x + 0.025], [0.38, 0.92], [cz[1] - 0.05, cz[1] - 0.02]);
  block('marble', [cx[0] - 0.03, cx[1]], [0.92, 0.96], cz);
  // Two great bottles with coloured water in them, for no reason but that there always were.
  for (const [x, colour] of [[-1.95, 'carboyRed'], [3.95, 'carboyGreen']]) { p.ball(colour, 0.16, x, 1.13, -3.42, [1, 1.05, 1], 0, 2); cylinder(colour, 0.035, 0.05, 0.14, x, 1.26, -3.42, 10); p.ball('glass', 0.05, x, 1.44, -3.42, [1, 1.3, 1]); cylinder('brass', 0.12, 0.13, 0.02, x, 0.96, -3.42, 14); }
  // A balance, a mortar, and the drops that are being counted.
  cylinder('brass', 0.09, 0.11, 0.03, -0.7, 0.96, -3.45, 14); cylinder('brass', 0.012, 0.012, 0.34, -0.7, 0.99, -3.45, 7); block('brass', [-0.93, -0.47], [1.3, 1.315], [-3.457, -3.443]);
  for (const s of [-0.22, 0.22]) { cylinder('brass', 0.085, 0.03, 0.022, -0.7 + s, 1.08, -3.45, 14); for (const a of [-0.07, 0.07]) p.add(new THREE.CylinderGeometry(0.003, 0.003, 0.22, 4).rotateZ(a * 4).translate(-0.7 + s + a * 0.5, 1.2, -3.45), 'brass'); }
  cylinder('china', 0.085, 0.055, 0.1, 0.0, 0.96, -3.4, 14); p.add(new THREE.CylinderGeometry(0.014, 0.02, 0.2, 7).rotateZ(-0.6).translate(0.06, 1.1, -3.4), 'china');
  for (let k = 0; k < 4; k += 1) p.bottle(0.45 + k * 0.11, 0.96, -3.5 + (k % 2) * 0.12, k % 2 ? 'bottleBrown' : 'bottleBlue', 0.62); p.till(2.9, 0.96, -3.45);
  p.gate([minX, cx[0]], -3.4, 'mint');
  solid('counter', [minX, maxX], cz, 1.1); solid('behind-counter', [minX, maxX], [back, cz[0]], 1.3);
  // What one is weighed on, and somewhere to wait.
  const [wx, wz] = [-1.2, -0.75];
  block('icing', [wx - 0.24, wx + 0.24], [0, 0.12], [wz - 0.26, wz + 0.26]); block('steelDark', [wx - 0.18, wx + 0.18], [0.12, 0.13], [wz - 0.1, wz + 0.22]); block('icing', [wx - 0.05, wx + 0.05], [0.12, 1.36], [wz - 0.24, wz - 0.16]); block('silver', [wx - 0.27, wx + 0.27], [1.32, 1.37], [wz - 0.22, wz - 0.18]); block('iron', [wx + 0.08, wx + 0.15], [1.29, 1.4], [wz - 0.23, wz - 0.17]); solid('weighing', [wx - 0.28, wx + 0.28], [wz - 0.3, wz + 0.28], 1.4);
  const seats = [];
  for (const z of [-2.35, -1.65, -0.95]) { p.chair(maxX - 0.32, z, 1, 'walnutBrown', 'mint'); seats.push([maxX - 0.32, z, 1]); } solid('chairs', [maxX - 0.62, maxX], [-2.65, -0.65], 1);
  p.plant(maxX - 0.35, 0, -0.32, 1.2); p.plant(minX + 0.4, 0, -2.9, 1.7); solid('plant', [minX, minX + 0.68], [-3.1, -2.6], 1.2);
  // The green cross, which is lit; what can be had; and how far down one can still read.
  for (const [w, h] of [[0.2, 0.066], [0.066, 0.2]]) block('medGreen', [-3.42 - w, -3.42 + w], [2.2 - h, 2.2 + h], [back, back + 0.05]);
  for (const [w, h] of [[0.15, 0.022], [0.022, 0.15]]) kit.glowBox([-3.42 - w, -3.42 + w], [2.2 - h, 2.2 + h], [back + 0.05, back + 0.062]);
  p.sign('board', 1.2, 0.77, -3.42, 1.5, back + 0.03); p.sign('eyes', 0.56, 0.84, minX + 0.03, 1.6, -1.75, PI / 2, 'steelDark'); p.sign('photo:family', 0.5, 0.36, maxX - 0.03, 1.75, -1.65, -PI / 2);
  p.lamp(-1.6, 2.15, -2.0, 'icing'); p.lamp(1.7, 2.15, -2.0, 'icing'); p.lamp(0.6, 2.2, -4.35, 'icing');
  return {
    keeper: { x: 0.9, z: -4.45, figure: 'female', who: { figure: 'nana', tall: 1.66, build: 1.02 }, look: { shirt: 0xf4f6f5, apron: 0xf4f6f5, trousers: 0x4a5560, hair: 0x55402e } },
    guests: [
      { at: seats[1], sort: 'bebia', style: { figure: 'bebia', top: '#6a5a72', bottom: '#3d3842', hair: '#c4beb4' }, from: 8, to: 13 },
      { at: seats[0], sort: 'man', style: { figure: 'zaza', top: '#5b6b4a', bottom: '#3b3b40', hair: '#3a2d22' }, from: 16, to: 19 },
    ],
    lamps: p.lamps, lampPower: 0.95, counter: { x: 0.9, z: -2.6 }, counterZone: { x: [-2.2, 4.0], z: [-3.1, -2.3] },
    greeting: (hour) => `💊 “${hello(hour)}. You look well. That’s how it always starts.”`,
  };
}

/* -------------------------------------------------------------------- */
/* The hairdresser                                                       */
/* -------------------------------------------------------------------- */

function salon(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p; const seats = [];
  // Three places at the mirrors, each with its bulbs, and what is needed at each.
  block('icing', [maxX - 0.42, maxX], [0.74, 0.79], [-4.45, -0.55]); block('brass', [maxX - 0.43, maxX - 0.41], [0.735, 0.795], [-4.45, -0.55]);
  for (const z of [-3.75, -2.5, -1.25]) {
    block('brass', [maxX - 0.03, maxX], [0.98, 2.08], [z - 0.48, z + 0.48]); block('mirror', [maxX - 0.04, maxX - 0.03], [1.02, 2.04], [z - 0.44, z + 0.44]);
    p.add(new THREE.BoxGeometry(0.004, 1.1, 0.07).rotateX(0.5).translate(maxX - 0.043, 1.55, z - 0.12), 'pill'); p.add(new THREE.BoxGeometry(0.004, 0.8, 0.03).rotateX(0.5).translate(maxX - 0.043, 1.5, z + 0.04), 'pill');
    for (const s of [-0.51, 0.51]) for (let k = 0; k < 4; k += 1) kit.bulb(maxX - 0.05, 1.12 + k * 0.28, z + s, 0.032);
    p.bottle(maxX - 0.15, 0.79, z - 0.36, 'rose', 0.8); p.bottle(maxX - 0.24, 0.79, z - 0.28, 'mint', 0.65); cylinder('glass', 0.035, 0.03, 0.1, maxX - 0.16, 0.79, z + 0.33, 9); for (let k = 0; k < 3; k += 1) p.add(new THREE.CylinderGeometry(0.004, 0.006, 0.17, 5).rotateZ(-0.2 + k * 0.2).translate(maxX - 0.17 + k * 0.012, 0.92, z + 0.33), ['iron', 'torchRed', 'sky'][k]);
    p.ball('velvet', 0.03, maxX - 0.28, 0.82, z + 0.18, [1.8, 0.7, 0.8], 0.6);
    // The chair: it goes up and down and round, and she does not let one do it oneself.
    const x = maxX - 1.22;
    cylinder('chrome', 0.25, 0.27, 0.03, x, 0, z, 18); cylinder('chrome', 0.04, 0.05, 0.33, x, 0.03, z, 10); block('velvet', [x - 0.23, x + 0.23], [0.36, 0.46], [z - 0.24, z + 0.24]);
    block('velvet', [x - 0.29, x - 0.21], [0.46, 0.98], [z - 0.22, z + 0.22]); for (const s of [-0.27, 0.27]) { block('chrome', [x - 0.24, x + 0.14], [0.63, 0.66], [z + s - 0.02, z + s + 0.02]); block('chrome', [x + 0.1, x + 0.13], [0.42, 0.63], [z + s - 0.015, z + s + 0.015]); }
    block('chrome', [x + 0.3, x + 0.42], [0.1, 0.125], [z - 0.14, z + 0.14]); seats.push([x, z, -1]);
  }
  solid('places', [maxX - 1.55, maxX], [-4.45, -0.85], 1.1);
  // The hoods, along the back, where one sits for forty minutes and hears everything.
  for (const x of [-0.65, 0.35, 1.3]) {
    const z = back + 0.5; block('rose', [x - 0.25, x + 0.25], [0.36, 0.47], [z - 0.23, z + 0.25]); block('rose', [x - 0.25, x + 0.25], [0.47, 0.95], [z - 0.3, z - 0.22]); for (const s of [-0.28, 0.28]) { block('icing', [x + s - 0.03, x + s + 0.03], [0.58, 0.63], [z - 0.28, z + 0.2]); block('chrome', [x + s - 0.015, x + s + 0.015], [0, 0.58], [z - 0.05, z - 0.02]); }
    cylinder('chrome', 0.018, 0.018, 1.75, x + 0.34, 0, z - 0.25, 7); p.add(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 6).rotateZ(PI / 2 - 0.5).translate(x + 0.18, 1.7, z - 0.2), 'chrome');
    p.add(new THREE.SphereGeometry(0.2, 16, 9, 0, TAU, 0, PI * 0.58).translate(x, 1.42, z - 0.02), 'hood'); p.ring('chrome', 0.194, 0.014, x, 1.37, z - 0.02, 18); seats.push([x, z, 0]);
  }
  solid('hoods', [-1.0, 1.72], [back, back + 0.95], 1.4);
  // Where one is written down, and what there is to take home.
  const [cx, cz] = [[minX + 0.55, -1.55], [-3.75, -3.2]];
  block('icing', cx, [0, 0.95], [cz[0] + 0.05, cz[1] - 0.04]); for (let k = 0; k < 3; k += 1) block('hood', [cx[0] + 0.08 + k * 0.53, cx[0] + 0.53 + k * 0.53], [0.14, 0.82], [cz[1] - 0.045, cz[1] - 0.025]); block('marble', [cx[0] - 0.03, cx[1] + 0.03], [0.95, 0.99], cz);
  p.till(cx[0] + 0.3, 0.99, -3.5); block('linen', [-2.45, -2.1], [0.99, 1.005], [-3.6, -3.36]); block('velvet', [-2.28, -2.27], [1.005, 1.008], [-3.6, -3.36]); cylinder('china', 0.05, 0.04, 0.13, -1.78, 0.99, -3.5, 9); for (let k = 0; k < 5; k += 1) p.ball(k % 2 ? 'petalPink' : 'petalWhite', 0.04, -1.78 + Math.cos(k * 1.3) * 0.055, 1.2 + (k % 2) * 0.04, -3.5 + Math.sin(k * 1.3) * 0.055, undefined, 0, 1);
  p.gate([minX, cx[0]], -3.47, 'icing'); solid('counter', [minX, cx[1]], cz, 1.1); solid('behind-counter', [minX, -1.2], [back, cz[0]], 1.2);
  for (const y of [1.0, 1.36, 1.72]) block('icing', [minX, -1.6], [y - 0.025, y], [back, back + 0.24]);
  p.packed([minX + 0.08, -1.7], 1.0, back + 0.13, 'x', 7, ['rose', 'mint', 'sky', 'plum', 'hood', 'lemonIcing'], 0.24); p.packed([minX + 0.08, -1.7], 1.36, back + 0.13, 'x', 31, ['velvet', 'icing', 'rose', 'teal', 'amber'], 0.22); for (let k = 0; k < 5; k += 1) for (let n = 0; n < 3; n += 1) block(['rose', 'mint', 'linen'][(k + n) % 3], [minX + 0.12 + k * 0.38, minX + 0.42 + k * 0.38], [1.72 + n * 0.06, 1.775 + n * 0.06], [back + 0.03, back + 0.22]);
  // A basin to lean back into, a trolley, and hair that has been somebody's.
  const [bx, bz] = [minX + 0.35, -1.75]; block('icing', [minX, minX + 0.42], [0.5, 0.82], [bz - 0.3, bz + 0.3]); block('steelDark', [minX + 0.1, minX + 0.4], [0.8, 0.824], [bz - 0.22, bz + 0.22]); block('chrome', [minX + 0.02, minX + 0.18], [0.94, 0.965], [bz - 0.012, bz + 0.012]); block('icing', [bx - 0.3, bx - 0.1], [0, 0.5], [bz - 0.12, bz + 0.12]); solid('basin', [minX, minX + 0.5], [bz - 0.32, bz + 0.32], 0.9);
  for (const y of [0.3, 0.62]) block('chrome', [0.75, 1.15], [y, y + 0.02], [-2.05, -1.75]); for (const [x, z] of [[0.77, -2.03], [1.13, -2.03], [0.77, -1.77], [1.13, -1.77]]) block('chrome', [x - 0.01, x + 0.01], [0.05, 0.75], [z - 0.01, z + 0.01]); for (let k = 0; k < 6; k += 1) p.lying(['hood', 'mint', 'lemonIcing'][k % 3], 0.02, 0.09, 0.83 + (k % 3) * 0.11, 0.66, -1.95 + Math.floor(k / 3) * 0.1); p.bottle(0.9, 0.32, -1.9, 'teal', 0.8); solid('trolley', [0.72, 1.18], [-2.08, -1.72], 0.8);
  for (let k = 0; k < 26; k += 1) p.add(new THREE.BoxGeometry(0.07 + noise(k) * 0.05, 0.004, 0.012).rotateY(noise(k * 3) * PI).translate(maxX - 1.35 + (noise(k * 5) - 0.5) * 0.9, 0.006, -1.25 + (noise(k * 7) - 0.5) * 0.9), k % 4 ? 'walnutBrown' : 'black');
  p.sign('board', 1.1, 0.71, 2.55, 2.2, back + 0.03, 0, 'brass'); p.sign('heads', 1.5, 0.5, 0.35, 2.12, back + 0.03, 0, 'brass'); p.sign('photo:street', 0.62, 0.45, minX + 0.03, 1.75, -2.75, PI / 2, 'brass');
  p.plant(minX + 0.35, 0, -0.5, 1.4, 'petalPink'); solid('plant', [minX, minX + 0.6], [-0.8, FRONT], 1);
  p.lamp(-2.4, 2.15, -2.3, 'hood'); p.lamp(0.2, 2.15, -2.4, 'hood');
  return {
    keeper: { x: -2.35, z: -4.3, figure: 'female', who: { figure: 'lali', tall: 1.68, build: 1.0 }, look: { shirt: 0xd98aa8, apron: 0x3a2f3c, trousers: 0x2f2a33, hair: 0x8c3c17 } },
    guests: [
      { at: seats[1], sort: 'woman', style: { figure: 'ana', top: '#e6dfe6', bottom: '#4a5068', hair: '#3a261a' }, from: 9.5, to: 13 },
      { at: seats[3], sort: 'woman', style: { figure: 'eka', top: '#e6dfe6', bottom: '#5a4a4a', hair: '#6a4a30' }, from: 10, to: 12.5 },
      { at: seats[4], sort: 'bebia', style: { figure: 'nana', top: '#cfd8d4', bottom: '#4a4450', hair: '#a8a29a' }, from: 10, to: 15 },
      { at: seats[0], sort: 'man', style: { figure: 'gio', top: '#dfe3e6', bottom: '#3a3d46', hair: '#2a211b' }, from: 16, to: 18.5 },
    ],
    lamps: [[maxX - 0.6, 1.7, -2.5], ...p.lamps], lampPower: 0.85, lampColour: 0xffd9b0, counter: { x: -2.35, z: -2.7 }, counterZone: { x: [minX + 0.3, -1.2], z: [-3.2, -2.35] },
    greeting: (hour) => `✂️ “${hello(hour)}! Sit anywhere. Not there, that’s hers, she’s only gone to move her car.”`,
  };
}

/* -------------------------------------------------------------------- */
/* The shoemaker                                                         */
/* -------------------------------------------------------------------- */

function shoes(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  const shoe = (x, y, z, yaw, colour, kind = 'flat') => {
    const at = (dx, dz) => [x + dx * Math.cos(yaw) + dz * Math.sin(yaw), z - dx * Math.sin(yaw) + dz * Math.cos(yaw)];
    const [hx, hz] = at(0, -0.055); const [tx, tz] = at(0, 0.045);
    p.ball(colour, 0.05, tx, y + 0.035, tz, [0.86, 0.66, 1.65], yaw); p.ball(colour, 0.045, hx, y + 0.045, hz, [0.82, 1, 1.1], yaw, 0);
    p.add(new THREE.BoxGeometry(0.075, 0.014, 0.23).rotateY(yaw).translate(x, y + 0.007, z), 'soot');
    if (kind === 'boot') { cylinder(colour, 0.05, 0.042, 0.21, hx, y + 0.05, hz, 9); cylinder('soot', 0.04, 0.04, 0.004, hx, y + 0.258, hz, 9); } else cylinder('soot', 0.026, 0.026, 0.004, hx, y + 0.088, hz, 8);
  };
  const pair = (x, y, z, yaw, colour, kind) => { const c = Math.cos(yaw) * 0.052; const s = Math.sin(yaw) * 0.052; shoe(x - c, y, z + s, yaw, colour, kind); shoe(x + c, y, z - s, yaw, colour, kind); };
  const HIDES = ['leather', 'black', 'walnutBrown', 'suede', 'velvet', 'icing', 'greenDark', 'chinaBlue'];
  // Everybody's, on the wall: what is for sale, and what somebody forgot to come back for.
  const sx = [-1.65, 2.35]; p.shelves('pairs', sx, [back, back + 0.32], [0.42, 0.8, 1.18, 1.56], { colour: 'wood', h: 1.98, posts: 3 });
  [0.42, 0.8, 1.18, 1.56].forEach((y, r) => { for (let k = 0; k < 14; k += 1) { const x = sx[0] + 0.17 + k * 0.281; if (noise(k * 3 + r * 17) < 0.9) pair(x, y, back + 0.18, (noise(k + r * 5) - 0.5) * 0.3, HIDES[Math.floor(noise(k * 1.3 + r * 7) * HIDES.length)], r === 0 || noise(k + r) > 0.75 ? 'boot' : 'flat'); } });
  for (let k = 0; k < 9; k += 1) { const x = sx[0] + 0.25 + k * 0.42; block(['crate', 'paper', 'sand'][k % 3], [x - 0.18, x + 0.18], [2.02, 2.15], [back + 0.03, back + 0.29]); if (k % 2) block(['paper', 'crateDark'][(k >> 1) % 2], [x - 0.16, x + 0.17], [2.15, 2.27], [back + 0.04, back + 0.28]); }
  // The counter, with the good ones on it.
  const [cx, cz] = [[-1.1, 1.75], [-3.7, -3.1]];
  block('woodLight', cx, [0, 0.9], [cz[0] + 0.05, cz[1] - 0.05]); for (let x = cx[0] + 0.08; x < cx[1] - 0.3; x += 0.69) block('wood', [x, x + 0.6], [0.12, 0.8], [cz[1] - 0.055, cz[1] - 0.035]); block('woodDark', [cx[0] - 0.03, cx[1] + 0.03], [0.9, 0.95], cz);
  block('velvet', [-0.75, 0.25], [0.95, 0.96], [-3.58, -3.22]); pair(-0.5, 0.96, -3.4, 0.5, 'leather', 'boot'); pair(0.0, 0.96, -3.4, -0.3, 'black', 'boot');
  for (let k = 0; k < 5; k += 1) { cylinder(['black', 'leather', 'suede', 'icing', 'torchRed'][k], 0.045, 0.045, 0.028, 0.5 + (k % 3) * 0.11, 0.95 + (k > 2 ? 0.028 : 0), -3.45, 12); } block('wood', [0.86, 1.04], [0.95, 0.98], [-3.42, -3.36]); block('black', [0.86, 1.04], [0.98, 1.005], [-3.415, -3.365]); p.till(1.42, 0.95, -3.42);
  p.gate([cx[1], maxX], -3.4, 'crate'); solid('counter', [cx[0], maxX], cz, 1.05); solid('behind-counter', [-1.75, maxX], [back, cz[0]], 1.2);
  /* His corner: the bench he sits at, an iron foot, and the machine that was his father's. */
  const [bx, bz] = [[-3.35, -2.25], [-3.05, -2.4]];
  block('wood', bx, [0.52, 0.58], bz); p.legs('woodDark', bx, 0.52, bz, 0.04); for (const [a, b] of [[[bx[0], bx[1]], [bz[0], bz[0] + 0.03]], [[bx[0], bx[0] + 0.03], bz], [[bx[1] - 0.03, bx[1]], bz]]) block('woodDark', a, [0.58, 0.63], b);
  cylinder('iron', 0.07, 0.09, 0.03, -2.65, 0.58, -2.7, 9); cylinder('iron', 0.02, 0.02, 0.2, -2.65, 0.61, -2.7, 7); p.ball('iron', 0.05, -2.65, 0.83, -2.66, [0.8, 0.4, 1.9], 0.3); shoe(-2.65, 0.86, -2.66, 0.3, 'leather');
  p.add(new THREE.CylinderGeometry(0.011, 0.014, 0.24, 6).rotateX(PI / 2).translate(-2.95, 0.6, -2.65), 'woodLight'); block('iron', [-3.0, -2.9], [0.585, 0.62], [-2.8, -2.765]); for (let k = 0; k < 9; k += 1) p.ball('brass', 0.009, -3.18 + noise(k) * 0.14, 0.585, -2.9 + noise(k * 3) * 0.14, undefined, 0, 0); for (let k = 0; k < 3; k += 1) p.lying(['rope', 'black', 'torchRed'][k], 0.03, 0.07, -2.4, 0.61, -2.92 + k * 0.1, 'x', 9);
  solid('bench', bx, bz, 0.9);
  const [mx, mz] = [-3.25, -4.15]; block('woodDark', [mx - 0.4, mx + 0.4], [0.7, 0.75], [mz - 0.24, mz + 0.24]); for (const s of [-0.34, 0.34]) block('iron', [mx + s - 0.02, mx + s + 0.02], [0, 0.7], [mz - 0.2, mz + 0.2]); block('iron', [mx - 0.24, mx + 0.24], [0.06, 0.09], [mz - 0.13, mz + 0.13]);
  block('iron', [mx - 0.25, mx + 0.27], [0.75, 0.79], [mz - 0.08, mz + 0.08]); block('iron', [mx + 0.14, mx + 0.25], [0.79, 1.02], [mz - 0.06, mz + 0.06]); block('iron', [mx - 0.24, mx + 0.25], [0.99, 1.08], [mz - 0.05, mz + 0.05]); block('iron', [mx - 0.26, mx - 0.18], [0.84, 1.06], [mz - 0.045, mz + 0.045]); block('brass', [mx - 0.1, mx + 0.1], [1.025, 1.05], [mz + 0.05, mz + 0.054]); p.lying('iron', 0.1, 0.03, mx + 0.29, 1.03, mz, 'x', 16); p.lying('brass', 0.03, 0.04, mx + 0.3, 1.03, mz, 'x', 9); p.lying('iron', 0.17, 0.025, mx + 0.4, 0.38, mz, 'x', 18); solid('machine', [mx - 0.45, mx + 0.5], [mz - 0.3, mz + 0.3], 1.1);
  // Hides on a rail, wooden feet on a line, and knives that nobody else may touch.
  for (let k = 0; k < 5; k += 1) p.add(new THREE.BoxGeometry(0.014, 0.75 + noise(k) * 0.25, 0.34).rotateX((noise(k * 3) - 0.5) * 0.12).translate(minX + 0.05 + k * 0.012, 1.55 - noise(k) * 0.12, -3.75 + k * 0.34), ['leather', 'suede', 'walnutBrown', 'black', 'sand'][k]); block('iron', [minX + 0.02, minX + 0.1], [1.98, 2.0], [-4.0, -2.15]);
  for (let k = 0; k < 7; k += 1) { const z = -1.85 + k * 0.17; p.add(new THREE.CylinderGeometry(0.003, 0.003, 0.2 + (k % 2) * 0.1, 4).translate(minX + 0.09, 1.88, z), 'rope'); p.ball('woodLight', 0.05, minX + 0.09, 1.68 - (k % 2) * 0.08, z, [0.8, 1.9, 0.75], 0, 1); } block('woodDark', [minX, minX + 0.12], [1.96, 2.0], [-1.95, -0.7]);
  // A bench to try them on at, a slope to see them in, and a rug, so that nothing gets a scratch.
  p.top('rug', 2.0, 1.2, 0.35, 0.002, -1.35, 0.01); const [tx, tz] = [[-0.35, 1.05], [-1.55, -1.15]]; block('velvet', tx, [0.36, 0.46], tz); p.legs('woodDark', tx, 0.36, tz, 0.03); solid('try-on', tx, tz, 0.5);
  pair(0.7, 0.012, -0.85, 0.2, 'greenDark'); p.add(new THREE.BoxGeometry(0.5, 0.42, 0.02).rotateX(-0.35).translate(-0.95, 0.22, -1.0), 'mirror'); p.add(new THREE.BoxGeometry(0.56, 0.48, 0.018).rotateX(-0.35).translate(-0.95, 0.215, -1.015), 'woodDark'); solid('mirror', [-1.25, -0.65], [-1.15, -0.85], 0.5);
  p.sign('board', 1.1, 0.71, -2.55, 1.75, back + 0.03); p.sign('photo:family', 0.55, 0.4, maxX - 0.03, 1.75, -2.35, -PI / 2);
  p.stool(-2.8, -2.05, 'wood'); solid('stool', [-3.0, -2.6], [-2.25, -1.85], 0.5);
  p.lamp(-2.8, 1.95, -2.7, 'greenDark'); p.lamp(0.4, 2.15, -2.4, 'greenDark');
  return {
    keeper: { x: 0.3, z: -4.2, figure: 'male', who: { figure: 'zaza', tall: 1.72, build: 1.08 }, look: { shirt: 0x5a6a7a, apron: 0x6b3b2a, trousers: 0x3a342e, hair: 0x8a8378 } },
    guests: [{ at: [0.0, -1.35, 0], sort: 'man', style: { figure: 'levan', top: '#6f4a3a', bottom: '#3c4048', hair: '#2f261e' }, from: 11, to: 16 }],
    lamps: p.lamps, lampPower: 1, counter: { x: 0.3, z: -2.65 }, counterZone: { x: [-1.1, 2.6], z: [-3.1, -2.3] },
    greeting: (hour) => `👞 “${hello(hour)}. No, don’t take them off. I heard them on the pavement.”`,
  };
}

/* -------------------------------------------------------------------- */
/* Flowers                                                               */
/* -------------------------------------------------------------------- */

const PETALS = ['petalPink', 'petalWhite', 'petalRed', 'petalYellow', 'petalViolet', 'petalOrange'];
function flowers(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  /** A bunch that stands in something: stalks, leaves, and heads on them. */
  const bunch = (x, y, z, colour, seed, { n = 11, r = 0.13, h = 0.3, head = 0.036, tulip = false } = {}) => {
    for (let k = 0; k < n; k += 1) {
      const a = k * 2.4 + seed; const out = Math.sqrt((k + 0.5) / n); const up = h * (1.08 - out * 0.28 + noise(seed + k) * 0.12);
      const [tx, tz] = [Math.cos(a) * out * r, Math.sin(a) * out * r];
      const stalk = new THREE.CylinderGeometry(0.0035, 0.004, up, 3, 1, true).translate(0, up / 2, 0).rotateZ(-tx / h * 0.7).rotateX(tz / h * 0.7).translate(x + tx * 0.3, y, z + tz * 0.3);
      stalk.userData.stalk = true; p.add(stalk, 'herb');
      p.ball(noise(seed + k * 3) > 0.86 ? 'petalWhite' : colour, head * (0.85 + noise(seed * 3 + k) * 0.4), x + tx, y + up, z + tz, tulip ? [0.8, 1.35, 0.8] : [1, 0.75, 1], a, 0);
      if (k % 2) p.ball(k % 3 ? 'leaf' : 'herb', 0.045, x + tx * 0.85, y + up * 0.62, z + tz * 0.85, [1.2, 0.5, 0.8], a, 0);
    }
  };
  const bucket = (x, y, z, colour, seed, how) => { cylinder(seed % 3 ? 'galv' : 'zinc', 0.13, 0.1, 0.25, x, y, z, 12, true); p.add(new THREE.CircleGeometry(0.115, 10).rotateX(-PI / 2).translate(x, y + 0.2, z), 'sky'); bunch(x, y + 0.14, z, colour, seed, how); };
  // Steps up the left-hand wall, with buckets on them, one colour at a time.
  for (const [k, [x0, x1, h]] of [[minX, minX + 0.42, 0.74], [minX + 0.42, minX + 0.84, 0.44], [minX + 0.84, minX + 1.26, 0.14]].entries()) {
    block('crate', [x0, x1], [h - 0.04, h], [-4.7, -0.6]); for (const z of [-4.68, -2.67, -0.65]) block('crateDark', [x0 + 0.02, x1 - 0.02], [0, h - 0.04], [z - 0.02, z + 0.02]);
    for (let i = 0; i < 12; i += 1) bucket((x0 + x1) / 2, h, -4.5 + i * 0.335, PETALS[(i + k * 2) % 6], i * 3 + k * 41, { tulip: (i + k) % 3 === 1, n: 8 });
  }
  solid('steps', [minX, minX + 1.3], [-4.7, -0.55], 1.1);
  // Where they are tied: paper on a roll, ribbon on nails, and one that is half done.
  const [cx, cz] = [[-1.35, 1.9], [-4.05, -3.4]];
  block('zinc', cx, [0, 0.88], [cz[0] + 0.05, cz[1] - 0.05]); block('greenDark', cx, [0.1, 0.8], [cz[1] - 0.05, cz[1] - 0.035]); block('wood', [cx[0] - 0.04, cx[1] + 0.04], [0.88, 0.94], cz);
  p.lying('paperBrown', 0.07, 0.62, -0.85, 1.03, -3.85, 'x', 12); for (const s of [-1.18, -0.52]) block('iron', [s - 0.012, s + 0.012], [0.94, 1.06], [-3.88, -3.82]); p.add(new THREE.BoxGeometry(0.5, 0.006, 0.42).rotateY(0.35).translate(0.15, 0.945, -3.7), 'paperBrown');
  for (let k = 0; k < 9; k += 1) { const x = 0.0 + k * 0.034; p.add(new THREE.CylinderGeometry(0.004, 0.004, 0.36, 4).rotateX(PI / 2 - 0.12).rotateY(0.5 + (k - 4) * 0.06).translate(x, 0.965, -3.68), 'herb'); p.ball(PETALS[k % 3], 0.04, x + 0.09 + (k - 4) * 0.012, 1.0 + (k % 2) * 0.03, -3.52 + (k % 3) * 0.02, [1, 0.8, 1], k); }
  p.add(new THREE.BoxGeometry(0.02, 0.008, 0.2).rotateY(0.9).translate(0.72, 0.95, -3.62), 'steelDark'); p.add(new THREE.BoxGeometry(0.02, 0.008, 0.2).rotateY(0.5).translate(0.72, 0.957, -3.62), 'steelDark'); for (let k = 0; k < 4; k += 1) cylinder(['ribbon', 'petalYellow', 'mint', 'petalViolet'][k], 0.045, 0.045, 0.035, 1.0 + (k % 2) * 0.1, 0.94 + (k > 1 ? 0.035 : 0), -3.7, 12); p.till(1.55, 0.94, -3.75);
  p.gate([cx[1], maxX], -3.72, 'crate'); p.gate([minX + 1.26, cx[0]], -3.72, 'crate'); solid('counter', [minX + 1.26, maxX], cz, 1.05); solid('behind-counter', [minX, maxX], [back, cz[0]], 1.2);
  // Vases and pots behind her, and it is damp there all the year.
  for (const y of [0.92, 1.34]) { block('wood', [-2.2, 2.7], [y - 0.03, y], [back, back + 0.34]); for (const x of [-2.1, 0.25, 2.6]) block('iron', [x - 0.012, x + 0.012], [y - 0.16, y - 0.03], [back, back + 0.28]); }
  for (let k = 0; k < 11; k += 1) { const x = -2.0 + k * 0.44; const s = 0.7 + noise(k) * 0.5; if (k % 3 === 1) { cylinder(['china', 'chinaBlue', 'clay', 'mint'][k % 4], 0.05 * s, 0.075 * s, 0.24 * s, x, 0.92, back + 0.18, 11); bunch(x, 0.92 + 0.2 * s, back + 0.18, PETALS[k % 6], k * 7, { n: 6, r: 0.08, h: 0.16 }); } else p.plant(x, 0.92, back + 0.18, 0.7, k % 2 ? 'petalRed' : 'petalPink'); if (k % 2) p.plant(x, 1.34, back + 0.18, 0.75); else p.jug(x, 1.34, back + 0.18, 1.1 * s, ['clay', 'china', 'teal'][k % 3]); }
  // Hanging, so that one goes under them.
  for (const [x, z, c] of [[-0.9, -2.6, 'petalPink'], [0.9, -2.75, 'petalViolet'], [2.75, -4.4, 'petalRed']]) { for (const a of [0, 2.1, 4.2]) p.add(new THREE.CylinderGeometry(0.004, 0.004, 0.5, 4).rotateZ(Math.cos(a) * 0.3).rotateX(-Math.sin(a) * 0.3).translate(x + Math.cos(a) * 0.075, 2.42, z + Math.sin(a) * 0.075), 'rope'); p.ball('wicker', 0.17, x, 2.13, z, [1, 0.62, 1]); for (let k = 0; k < 15; k += 1) { const a = k * 2.4; const r = 0.09 + (k % 3) * 0.05; p.ball(k % 3 ? 'leaf' : c, k % 3 ? 0.07 : 0.045, x + Math.cos(a) * r, 2.2 - (k % 4) * 0.055, z + Math.sin(a) * r, undefined, a, 0); } }
  // Roses in pots, for whoever has a yard; and what is left of the morning on the floor.
  block('crate', [-0.75, 1.15], [0.14, 0.18], [-1.85, -1.05]); for (const [x, z] of [[-0.7, -1.8], [1.1, -1.8], [-0.7, -1.1], [1.1, -1.1]]) block('crateDark', [x - 0.03, x + 0.03], [0, 0.14], [z - 0.03, z + 0.03]);
  for (let k = 0; k < 10; k += 1) { const [x, z] = [-0.55 + (k % 5) * 0.37, k < 5 ? -1.66 : -1.24]; cylinder('terracotta', 0.105, 0.075, 0.16, x, 0.18, z, 10); for (let i = 0; i < 6; i += 1) { const a = i * 1.05 + k; p.ball(i % 2 ? 'leaf' : 'herb', 0.075, x + Math.cos(a) * 0.07, 0.4 + (i % 3) * 0.06, z + Math.sin(a) * 0.07, undefined, a, 0); if (i % 2) p.ball(['petalRed', 'petalPink', 'petalWhite'][k % 3], 0.045, x + Math.cos(a) * 0.09, 0.5 + (i % 3) * 0.05, z + Math.sin(a) * 0.09, undefined, a, 1); } }
  solid('roses', [-0.8, 1.2], [-1.9, -1.0], 0.65);
  for (let k = 0; k < 14; k += 1) p.ball(k % 2 ? PETALS[k % 6] : 'leaf', 0.028, -1.2 + noise(k) * 2.8, 0.004, -2.9 + noise(k * 3) * 0.7, [1.2, 0.12, 0.8], k, 0);
  cylinder('galv', 0.12, 0.13, 0.24, maxX - 0.4, 0, -2.9, 12); p.add(new THREE.CylinderGeometry(0.014, 0.018, 0.34, 6).rotateZ(-0.9).translate(maxX - 0.6, 0.22, -2.9), 'galv'); p.add(new THREE.TorusGeometry(0.1, 0.011, 5, 12, PI).translate(maxX - 0.4, 0.24, -2.9), 'galvDark'); for (const s of [0.24, 0.31, 0.38]) p.ring('hose', s * 0.8, 0.018, maxX - 0.42, 0.02 + (s - 0.24) * 0.2, -2.25, 20); solid('watering', [maxX - 0.75, maxX], [-3.1, -1.9], 0.4);
  p.sign('board', 1.1, 0.71, -0.55, 2.1, back + 0.03, 0, 'greenDark'); p.sign('photo:hills', 0.62, 0.45, maxX - 0.03, 1.7, -2.5, -PI / 2);
  p.lamp(-0.1, 2.1, -2.1, 'zinc'); p.lamp(1.9, 2.1, -4.6, 'zinc');
  return {
    keeper: { x: 0.4, z: -4.6, figure: 'female', who: { figure: 'bebia', tall: 1.6, build: 1.04 }, look: { shirt: 0x7f9a5a, apron: 0x3f5f3a, trousers: 0x4a4038, hair: 0x9a9088 } },
    lamps: p.lamps, lampPower: 0.95, counter: { x: 0.4, z: -2.9 }, counterZone: { x: [-1.3, 2.3], z: [-3.4, -2.6] },
    greeting: (hour) => `💐 “${hello(hour)}! Who has died? … Good. Then it’s a birthday, or you’ve done something.”`,
  };
}

/* -------------------------------------------------------------------- */
/* Books                                                                 */
/* -------------------------------------------------------------------- */

function bookshop(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  const YS = [0.12, 0.5, 0.88, 1.26, 1.64, 2.0];
  p.shelves('back-wall', [minX, 1.55], [back, back + 0.3], YS, { colour: 'walnutBrown', h: 2.36, posts: 6 });
  for (const [r, y] of YS.entries()) books(p, [minX + 0.34, 1.5], y, [back + 0.05, back + 0.26], 'x', r * 97 + 5, r === 5 ? 0.29 : 0.32);
  p.shelves('left-wall', [minX, minX + 0.3], [back + 0.3, -1.45], YS, { colour: 'walnutBrown', h: 2.36, posts: 4, facing: 'x' });
  for (const [r, y] of YS.entries()) books(p, [back + 0.36, -1.5], y, [minX + 0.05, minX + 0.26], 'z', r * 61 + 11, r === 5 ? 0.29 : 0.32);
  // A ladder, for the ones that nobody has asked for since it was put there.
  for (const s of [-0.2, 0.2]) p.add(new THREE.BoxGeometry(0.035, 2.25, 0.05).rotateX(-0.24).translate(-1.1 + s, 1.1, back + 0.62), 'woodLight'); for (let k = 0; k < 7; k += 1) block('woodLight', [-1.3, -0.9], [0.24 + k * 0.29, 0.27 + k * 0.29], [back + 0.8 - k * 0.071, back + 0.85 - k * 0.071]); solid('ladder', [-1.35, -0.85], [back + 0.3, back + 0.98], 2);
  // His counter, where he is in the middle of something.
  const [cx, cz] = [[1.55, 3.55], [-4.25, -3.6]];
  block('walnutBrown', cx, [0, 0.92], [cz[0] + 0.05, cz[1] - 0.05]); for (let k = 0; k < 3; k += 1) block('woodDark', [cx[0] + 0.08 + k * 0.65, cx[0] + 0.64 + k * 0.65], [0.14, 0.8], [cz[1] - 0.055, cz[1] - 0.035]); block('wood', [cx[0] - 0.04, cx[1] + 0.04], [0.92, 0.97], cz);
  p.till(cx[0] + 0.3, 0.97, -3.95); for (const s of [-1, 1]) p.add(new THREE.BoxGeometry(0.17, 0.02, 0.24).rotateZ(s * 0.12).translate(2.55 + s * 0.085, 0.995, -3.9), 'linen'); pile(p, 3.2, 0.97, -3.95, 6, 33); p.glass(2.95, 0.97, -3.75); cylinder('chinaBlue', 0.05, 0.05, 0.012, 2.95, 0.965, -3.75, 12);
  p.gate([cx[1], maxX], -3.95, 'walnutBrown'); solid('counter', [cx[0], maxX], cz, 1.1); solid('behind-counter', [1.55, maxX], [back, cz[0]], 1.2);
  for (const y of [1.02, 1.42]) { block('walnutBrown', [1.75, maxX], [y - 0.03, y], [back, back + 0.26]); books(p, [1.8, y === 1.42 ? 3.2 : maxX - 0.1], y, [back + 0.03, back + 0.23], 'x', y * 50, 0.3); }
  cylinder('brass', 0.09, 0.1, 0.02, 3.75, 1.42, back + 0.14, 12); cylinder('brass', 0.01, 0.01, 0.06, 3.75, 1.44, back + 0.14, 6); p.ball('globe', 0.13, 3.75, 1.62, back + 0.14, undefined, 0, 2); p.ball('sand', 0.132, 3.75, 1.62, back + 0.14, [0.75, 0.7, 1.0], 0.7, 1);
  // What is new, and it is on a table by itself because there is not much of it.
  const [tx, tz] = [[-1.7, 0.75], [-3.05, -2.05]];
  block('wood', tx, [0.7, 0.75], tz); p.legs('woodDark', tx, 0.7, tz, 0.04); block('velvet', [tx[0] + 0.15, tx[1] - 0.15], [0.75, 0.756], [tz[0] + 0.1, tz[1] - 0.1]);
  for (let k = 0; k < 8; k += 1) pile(p, tx[0] + 0.36 + (k % 4) * 0.57, 0.756, k < 4 ? -2.78 : -2.34, 1 + Math.floor(noise(k * 5) * 5), k * 13); solid('new-books', tx, tz, 1.05);
  // A chair to read it in before buying it, which he does not mind. The cat was there first.
  const [ax, az] = [-3.35, -1.95]; p.top('rug', 2.1, 1.3, -3.0, 0.002, -1.9, 0.01);
  block('leather', [ax - 0.36, ax + 0.3], [0.16, 0.42], [az - 0.34, az + 0.34]); block('leather', [ax - 0.42, ax - 0.26], [0.16, 0.98], [az - 0.36, az + 0.36]); for (const s of [-0.4, 0.4]) block('leather', [ax - 0.4, ax + 0.3], [0.1, 0.62], [az + s - 0.08, az + s + 0.08]); solid('armchair', [ax - 0.45, ax + 0.32], [az - 0.5, az + 0.5], 1);
  cylinder('brass', 0.13, 0.15, 0.02, -3.75, 0, -1.2, 14); cylinder('brass', 0.012, 0.012, 1.5, -3.75, 0.02, -1.2, 7); cylinder('icing', 0.09, 0.2, 0.2, -3.75, 1.46, -1.2, 14, true); kit.bulb(-3.75, 1.55, -1.2, 0.05); solid('lamp', [-3.95, -3.55], [-1.4, -1.0], 1.6);
  cylinder('wood', 0.22, 0.22, 0.025, -2.75, 0.5, -1.3, 16); cylinder('wood', 0.03, 0.03, 0.5, -2.75, 0, -1.3, 8); p.glass(-2.8, 0.525, -1.27); pile(p, -2.68, 0.525, -1.38, 3, 71); solid('side-table', [-2.97, -2.53], [-1.52, -1.08], 0.6);
  const [kx, ky, kz] = [0.3, 0.77, -2.55]; p.ball('cat', 0.13, kx, ky + 0.065, kz, [1.35, 0.62, 1.0], 0.3, 2); p.ball('cat', 0.062, kx + 0.14, ky + 0.09, kz + 0.07, [1, 0.9, 1], 0, 1); for (const s of [-0.03, 0.035]) p.add(new THREE.ConeGeometry(0.018, 0.035, 4).translate(kx + 0.15 + s * 0.6, ky + 0.15, kz + 0.07 - s), 'cat'); for (let k = 0; k < 9; k += 1) p.ball(k % 3 === 2 ? 'icing' : 'cat', 0.024, kx + 0.02 + Math.cos(0.4 + k * 0.24) * 0.17, ky + 0.025, kz + Math.sin(0.4 + k * 0.24) * 0.14, undefined, 0, 0);
  // A postcard stand, and the ones for a coin each, by the door, in the rain if need be.
  cylinder('iron', 0.16, 0.18, 0.02, 1.35, 0, -0.95, 12); cylinder('iron', 0.012, 0.012, 1.4, 1.35, 0.02, -0.95, 6); for (let r = 0; r < 4; r += 1) for (let k = 0; k < 5; k += 1) { const a = k * (TAU / 5) + r * 0.5; p.add(new THREE.BoxGeometry(0.13, 0.17, 0.006).rotateX(-0.12).translate(0, 0, 0.13).rotateY(a).translate(1.35, 0.55 + r * 0.24, -0.95), ['sky', 'petalOrange', 'herb', 'teal', 'sand', 'rose'][(k * 2 + r) % 6]); } solid('postcards', [1.12, 1.58], [-1.18, -0.72], 1.4);
  block('crate', [-0.95, 0.35], [0, 0.3], [-1.05, -0.55]); books(p, [-0.92, 0.32], 0.12, [-1.02, -0.82], 'x', 501, 0.28); books(p, [-0.92, 0.32], 0.12, [-0.78, -0.58], 'x', 601, 0.28); solid('a-coin-each', [-0.95, 0.35], [-1.05, -0.55], 0.45);
  p.sign('board', 1.1, 0.71, 2.65, 2.18, back + 0.03, 0, 'brass'); p.sign('photo:hills', 0.62, 0.45, maxX - 0.03, 1.7, -2.9, -PI / 2); p.sign('photo:street', 0.62, 0.45, maxX - 0.03, 1.7, -2.05, -PI / 2);
  p.lamp(-0.5, 2.2, -2.5, 'greenDark'); p.lamp(1.75, 2.2, -3.35, 'greenDark'); p.lamps.push([-3.7, 1.75, -1.25]);
  return {
    keeper: { x: 2.5, z: -4.85, figure: 'male', who: { figure: 'levan', tall: 1.8, build: 0.92 }, look: { shirt: 0x6a5a4a, apron: 0x2f3a4a, trousers: 0x33333a, hair: 0x4a4038 } },
    guests: [
      { at: [ax + 0.02, az, 1.0001 - 2], sort: 'papa', style: { figure: 'papa', top: '#7a6f58', bottom: '#403c36', hair: '#d8d4ca' }, from: 11, to: 18.5 },
    ],
    lamps: p.lamps, lampPower: 0.9, counter: { x: 2.4, z: -3.1 }, counterZone: { x: [1.4, 3.8], z: [-3.6, -2.75] },
    greeting: (hour) => `📚 “${hello(hour)}. Don’t mind the cat. She’s read it.”`,
  };
}

/* -------------------------------------------------------------------- */
/* The post office                                                       */
/* -------------------------------------------------------------------- */

function post(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  const parcel = (x, y, z, w, h, d, yaw = 0, colour = 'paperBrown') => { for (const [c, a, b, e] of [[colour, w, h, d], ['rope', 0.012, h + 0.006, d + 0.006], ['rope', w + 0.006, h + 0.006, 0.012]]) p.add(new THREE.BoxGeometry(a, b, e).rotateY(yaw).translate(x, y + h / 2, z), c); p.add(new THREE.BoxGeometry(w * 0.34, 0.003, d * 0.26).translate(w * 0.24, h + 0.002, d * 0.28).rotateY(yaw).translate(x, y, z), 'linen'); };
  // The counter, and three windows in the glass over it. One of them is open.
  const [cx, cz] = [[-2.55, 2.6], [-3.75, -3.1]];
  block('woodLight', cx, [0, 0.94], [cz[0] + 0.05, cz[1] - 0.05]); for (let k = 0; k < 7; k += 1) block('wood', [cx[0] + 0.06 + k * 0.735, cx[0] + 0.68 + k * 0.735], [0.12, 0.82], [cz[1] - 0.055, cz[1] - 0.035]); block('postBlue', cx, [0.86, 0.94], [cz[1] - 0.05, cz[1] - 0.03]); block('wood', [cx[0] - 0.03, cx[1] + 0.03], [0.94, 0.99], cz);
  const w = (cx[1] - cx[0]) / 3; const gz = -3.5;
  for (let k = 0; k < 4; k += 1) block('woodLight', [cx[0] + k * w - 0.035, cx[0] + k * w + 0.035], [0.99, 1.95], [gz - 0.03, gz + 0.03]); for (const k of [0, 2]) block('woodLight', [cx[0] + k * w - 0.035, cx[0] + (k + 1) * w + 0.035], [1.88, 1.99], [gz - 0.04, gz + 0.04]);
  for (const k of [0, 2]) { kit.pane([cx[0] + k * w + 0.035, cx[0] + (k + 1) * w - 0.035], [1.17, 1.88], [gz - 0.006, gz + 0.006]); block('woodLight', [cx[0] + k * w, cx[0] + (k + 1) * w], [1.13, 1.17], [gz - 0.02, gz + 0.02]); block(k ? 'linen' : 'postYellow', [cx[0] + (k + 0.5) * w - 0.24, cx[0] + (k + 0.5) * w + 0.24], [1.3, 1.44], [gz + 0.008, gz + 0.012]); }
  p.sign('win1', 0.62, 0.15, cx[0] + w * 0.5, 2.07, gz + 0.02, 0, 'postBlue'); p.sign('win2', 0.62, 0.15, cx[0] + w * 1.5, 0.76, cz[1] - 0.015, 0, 'postBlue'); p.sign('win3', 0.62, 0.15, cx[0] + w * 2.5, 2.07, gz + 0.02, 0, 'postBlue');
  p.gate([cx[1], maxX], -3.42, 'crate'); p.gate([minX, cx[0]], -3.42, 'crate'); solid('counter', [minX, maxX], cz, 1.1); solid('behind-counter', [minX, maxX], [back, cz[0]], 1.3);
  // What she stamps with, and what she weighs on.
  block('steelDark', [-1.95, -1.55], [0.99, 1.03], [-3.4, -3.14]); cylinder('chrome', 0.13, 0.13, 0.012, -1.75, 1.09, -3.27, 16); cylinder('steelDark', 0.03, 0.05, 0.06, -1.75, 1.03, -3.27, 8); parcel(-1.75, 1.102, -3.27, 0.22, 0.13, 0.16, 0.3);
  block('soot', [0.3, 0.44], [0.99, 1.008], [-3.32, -3.22]); block('velvet', [0.31, 0.43], [1.008, 1.012], [-3.31, -3.23]); cylinder('woodLight', 0.018, 0.022, 0.09, 0.56, 0.99, -3.27, 8); p.ball('woodLight', 0.024, 0.56, 1.1, -3.27, undefined, 0, 1); for (let k = 0; k < 9; k += 1) p.add(new THREE.BoxGeometry(0.2, 0.006, 0.12).rotateY((noise(k) - 0.5) * 0.5).translate(-0.42, 0.993 + k * 0.006, -3.28), k % 4 === 1 ? 'sky' : 'linen');
  // Every street has a hole of its own.
  const [hx, hy] = [[-1.9, 3.1], [0.82, 2.02]]; block('wood', hx, hy, [back, back + 0.02]);
  for (let r = 0; r <= 5; r += 1) block('woodLight', hx, [hy[0] + r * 0.24 - 0.01, hy[0] + r * 0.24 + 0.01], [back, back + 0.28]); for (let k = 0; k <= 16; k += 1) { const x = hx[0] + (k * (hx[1] - hx[0])) / 16; block('woodLight', [x - 0.01, x + 0.01], hy, [back, back + 0.28]); }
  for (let r = 0; r < 5; r += 1) for (let k = 0; k < 16; k += 1) { const n = Math.floor(noise(r * 31 + k * 7) * 5); const x = hx[0] + ((k + 0.5) * (hx[1] - hx[0])) / 16; for (let i = 0; i < n; i += 1) p.add(new THREE.BoxGeometry(0.02, 0.13 + noise(i + k) * 0.05, 0.19).rotateZ(-0.3).translate(x - 0.07 + i * 0.035, hy[0] + r * 0.24 + 0.09, back + 0.13), ['linen', 'linen', 'paper', 'sky', 'paperBrown'][(i + k + r) % 5]); }
  block('wood', [hx[0], hx[1]], [0.74, 0.8], [back, back + 0.5]); p.legs('woodDark', hx, 0.74, [back, back + 0.5], 0.03); for (let k = 0; k < 6; k += 1) parcel(hx[0] + 0.4 + k * 0.82, 0, back + 0.26, 0.4 + noise(k) * 0.2, 0.2 + noise(k * 3) * 0.3, 0.3, (noise(k * 5) - 0.5) * 0.3, k % 3 ? 'paperBrown' : 'crate');
  // Going out tonight: a heap that somebody will have to carry.
  for (const [x, y, z, a, b, c, t] of [[-3.95, 0, -5.2, 0.7, 0.42, 0.5, 0.1], [-3.2, 0, -5.25, 0.5, 0.5, 0.45, -0.15], [-3.9, 0.42, -5.2, 0.55, 0.3, 0.42, -0.1], [-3.22, 0.5, -5.22, 0.36, 0.24, 0.34, 0.3], [-3.85, 0.72, -5.18, 0.3, 0.22, 0.28, 0.4], [-2.55, 0, -5.2, 0.42, 0.3, 0.4, 0.2]]) parcel(x, y, z, a, b, c, t, y ? 'paperBrown' : 'crate'); p.sack(3.75, -5.2, 0.24, 'linen', 'mail'); p.sack(4.15, -4.65, 0.22, 'linen');
  // Two boxes to shout to Tbilisi from. The left one works.
  for (const [k, z] of [-2.55, -1.6].entries()) {
    const [x0, x1] = [minX, minX + 0.92]; const [z0, z1] = [z - 0.44, z + 0.44];
    block('woodDark', [x0, x1], [2.12, 2.2], [z0 - 0.02, z1 + 0.02]); block('wood', [x0, x1], [0, 0.05], [z0, z1]); for (const e of [z0, z1 - 0.04]) block('wood', [x0, x1], [0.05, 2.12], [e, e + 0.04]);
    block('wood', [x1 - 0.04, x1], [0.05, 0.85], [z0, z1]); block('wood', [x1 - 0.04, x1], [1.98, 2.12], [z0, z1]); for (const e of [z0, z1 - 0.09]) block('wood', [x1 - 0.04, x1], [0.85, 1.98], [e, e + 0.09]); kit.pane([x1 - 0.025, x1 - 0.015], [0.85, 1.98], [z0 + 0.09, z1 - 0.09]); p.ball('brass', 0.025, x1 + 0.02, 1.02, z1 - 0.12, undefined, 0, 1);
    block('soot', [x0 + 0.02, x0 + 0.14], [1.28, 1.62], [z - 0.12, z + 0.12]); cylinder('chrome', 0.06, 0.06, 0.02, x0 + 0.15, 1.44, z, 10); p.lying('soot', 0.022, 0.24, x0 + 0.17, 1.66, z, 'z', 8); if (k) block('linen', [x1, x1 + 0.006], [1.3, 1.5], [z - 0.15, z + 0.15]); kit.bulb(x0 + 0.45, 2.06, z, 0.035);
  }
  solid('telephones', [minX, minX + 0.96], [-3.05, -1.1], 2.1);
  // Somewhere to write it, standing up, with a pen on a string.
  const [tx, tz] = [[-0.55, 1.25], [-1.55, -0.95]]; block('wood', tx, [0.98, 1.02], tz); p.legs('woodDark', tx, 0.98, tz, 0.035); block('woodDark', [tx[0] + 0.05, tx[1] - 0.05], [0.24, 0.27], [tz[0] + 0.05, tz[1] - 0.05]); block('woodLight', [tx[0], tx[1]], [1.02, 1.2], [-1.265, -1.235]);
  for (const [k, x] of [-0.25, 0.4, 0.95].entries()) { block('linen', [x - 0.1, x + 0.1], [1.02, 1.026 + k * 0.004], [-1.17, -1.0]); cylinder('bottleBlue', 0.028, 0.032, 0.045, x + 0.18, 1.02, -1.12, 8); p.add(new THREE.CylinderGeometry(0.004, 0.006, 0.17, 5).rotateZ(-0.5).translate(x + 0.21, 1.1, -1.12), 'woodDark'); } solid('desk', tx, tz, 1.1);
  // The box, the clocks and the wall that is for reading while one waits.
  block('postYellow', [maxX - 0.26, maxX], [0.8, 1.42], [-2.75, -2.25]); block('postBlue', [maxX - 0.268, maxX - 0.26], [1.2, 1.24], [-2.68, -2.32]); block('postBlue', [maxX - 0.28, maxX], [1.42, 1.47], [-2.78, -2.22]); block('steelDark', [maxX - 0.2, maxX - 0.1], [0, 0.8], [-2.56, -2.44]); solid('letterbox', [maxX - 0.3, maxX], [-2.78, -2.22], 1.5);
  for (const [k, x] of [-0.35, 0.45, 1.25].entries()) { p.sign('clock', 0.3, 0.3, x, 2.4, back + 0.04, 0, 'woodDark'); p.sign(['khoni', 'tbilisi', 'sea'][k], 0.42, 0.1, x, 2.17, back + 0.04, 0, 'woodDark'); }
  p.sign('board', 1.2, 0.77, -3.4, 1.9, back + 0.03, 0, 'postBlue'); p.sign('stamps', 0.8, 0.55, maxX - 0.03, 1.75, -1.55, -PI / 2, 'postBlue');
  block('woodLight', [2.2, 3.4 - 0.45], [0.4, 0.45], [-1.6, -1.2]); p.legs('woodDark', [2.2, 2.95], 0.4, [-1.6, -1.2], 0.03); solid('bench', [2.2, 2.95], [-1.6, -1.2], 0.5);
  p.lamp(-1.9, 2.25, -2.3, 'postBlue'); p.lamp(1.6, 2.25, -2.3, 'postBlue'); p.lamp(0.2, 2.3, -4.7, 'postBlue');
  return {
    keeper: { x: 0.02, z: -4.3, figure: 'female', who: { figure: 'eka', tall: 1.63, build: 1.03 }, look: { shirt: 0x4279b2, apron: 0x2d5f94, trousers: 0x2f3a4a, hair: 0x6a4a34 } },
    guests: [{ at: [2.58, -1.42, 0], sort: 'woman', style: { figure: 'lali', top: '#a86a4a', bottom: '#4a4a55', hair: '#2f221a' }, from: 10, to: 14 }],
    lamps: p.lamps, lampPower: 0.95, counter: { x: 0.0, z: -2.6 }, counterZone: { x: [-2.5, 2.6], z: [-3.1, -2.25] },
    greeting: (hour) => `✉️ “${hello(hour)}. If it’s about the parcel from Tuesday, I know as much as you do.”`,
  };
}

/* -------------------------------------------------------------------- */
/* The bank                                                              */
/* -------------------------------------------------------------------- */

function bank(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  /* The door of it, which is the reason that people come in: round, as thick as an arm
     is long, and ajar, so that one sees that it is as thick as that. */
  const [vx, vy, vz] = [-1.75, 1.18, back + 0.02];
  const flat = (colour, r, d, x, y, z, seg = 28) => p.add(new THREE.CylinderGeometry(r, r, d, seg).rotateX(PI / 2).translate(x, y, z), colour);
  block('steelDark', [vx - 1.15, vx + 1.15], [0, 2.36], [back, vz + 0.02]); flat('black', 0.92, 0.03, vx, vy, vz + 0.02); p.add(new THREE.TorusGeometry(0.95, 0.065, 8, 36).translate(vx, vy, vz + 0.05), 'chrome');
  for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; flat('silver', 0.035, 0.04, vx + Math.cos(a) * 1.06, vy + Math.sin(a) * 1.06, vz + 0.04, 10); }
  for (let r = 0; r < 3; r += 1) for (let k = 0; k < 5; k += 1) block(r === 1 ? 'brass' : 'goldDark', [vx - 0.42 + k * 0.17, vx - 0.27 + k * 0.17], [0.52 + r * 0.07, 0.58 + r * 0.07], [vz + 0.02, vz + 0.1]); block('steelDark', [vx - 0.62, vx + 0.62], [0.46, 0.52], [vz + 0.02, vz + 0.12]);
  { // The leaf, swung out on its hinge at the left.
    const [hx, hz, t] = [vx - 0.98, vz + 0.1, 0.95]; const at = (u, y, d) => [hx + u * Math.cos(t) + d * Math.sin(t), y, hz + u * Math.sin(t) - d * Math.cos(t)];
    const disc = (colour, r, d, off, seg = 32) => { const [x, y, z] = at(0.95, vy, off); p.add(new THREE.CylinderGeometry(r, r, d, seg).rotateX(PI / 2).rotateY(-t).translate(x, y, z), colour); };
    disc('chrome', 0.88, 0.2, 0); disc('silver', 0.92, 0.05, -0.1); disc('steel', 0.7, 0.03, -0.14); disc('brass', 0.075, 0.12, -0.2, 14);
    for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; const [x, y, z] = at(0.95 + Math.cos(a) * 0.15, vy + Math.sin(a) * 0.15, -0.24); p.add(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6).rotateZ(a - PI / 2).rotateY(-t).translate(x, y, z), 'brass'); }
    { const [x, y, z] = at(0.95, vy, -0.24); p.add(new THREE.TorusGeometry(0.26, 0.018, 7, 24).rotateY(-t).translate(x, y, z), 'brass'); }
    for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU + 0.2; const [x, y, z] = at(0.95 + Math.cos(a) * 0.93, vy + Math.sin(a) * 0.93, 0.02); p.add(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 8).rotateZ(a - PI / 2).rotateY(-t).translate(x, y, z), 'silver'); }
    block('steelDark', [hx - 0.08, hx + 0.08], [0.55, 1.8], [hz - 0.1, hz + 0.08]);
  }
  // The counter: stone, and brass bars as high as a tall man, with a hole for the money.
  const [cx, cz] = [[minX, 1.7], [-3.9, -3.25]];
  block('marbleGreen', cx, [0, 0.98], [cz[0] + 0.05, cz[1] - 0.05]); for (let k = 0; k < 6; k += 1) block('marble', [cx[0] + 0.12 + k * 0.9, cx[0] + 0.86 + k * 0.9], [0.18, 0.84], [cz[1] - 0.052, cz[1] - 0.034]); block('marble', [cx[0], cx[1] + 0.04], [0.98, 1.03], cz); block('brass', cx, [0.06, 0.09], [cz[1] - 0.05, cz[1] - 0.025]);
  const gz = -3.62; const hole = [-0.15, 0.75]; for (let x = cx[0] + 0.08; x <= cx[1]; x += 0.115) if (x < hole[0] || x > hole[1]) cylinder('brass', 0.009, 0.009, 0.82, x, 1.03, gz, 6); for (const [a, b] of [[cx[0], hole[0]], [hole[1], cx[1] + 0.02]]) for (const y of [1.12, 1.78]) block('brass', [a, b], [y, y + 0.025], [gz - 0.012, gz + 0.012]);
  // Not over the hole: he is behind it, and it is his face that one wants to see.
  for (const [a, b] of [[cx[0], hole[0] + 0.03], [hole[1] - 0.03, cx[1] + 0.04]]) block('walnutBrown', [a, b], [1.84, 1.98], [gz - 0.05, gz + 0.05]); for (const x of [hole[0], hole[1], cx[1]]) block('walnutBrown', [x - 0.03, x + 0.03], [1.03, 1.84], [gz - 0.035, gz + 0.035]); p.sign('till-1', 0.7, 0.16, -0.62, 1.91, gz + 0.065, 0, 'brass');
  p.gate([cx[1], maxX], -3.58, 'walnutBrown'); solid('counter', [minX, maxX], cz, 1.2); solid('behind-counter', [minX, maxX], [back, cz[0]], 1.4);
  // On it: a lamp with a green shade, the book, and somebody's coins in rows.
  cylinder('brass', 0.07, 0.085, 0.02, 1.2, 1.03, -3.45, 12); cylinder('brass', 0.009, 0.009, 0.26, 1.2, 1.05, -3.45, 6); p.lying('medGreen', 0.06, 0.26, 1.2, 1.33, -3.45, 'x', 12); kit.bulb(1.2, 1.29, -3.43, 0.028);
  block('velvet', [0.02, 0.44], [1.03, 1.05], [-3.8, -3.5]); block('linen', [0.04, 0.42], [1.05, 1.075], [-3.79, -3.51]); for (let k = 0; k < 7; k += 1) cylinder(k % 2 ? 'silver' : 'brass', 0.022, 0.022, 0.02 + noise(k) * 0.06, -0.75 - k * 0.06, 1.03, -3.42 + (k % 2) * 0.05, 10);
  // Behind him: drawers for papers, and a safe for what is not in the big one.
  block('walnutBrown', [0.45, 2.3], [0, 1.24], [back, back + 0.42]); for (let r = 0; r < 4; r += 1) for (let k = 0; k < 3; k += 1) { block('wood', [0.5 + k * 0.6, 1.05 + k * 0.6], [0.08 + r * 0.29, 0.33 + r * 0.29], [back + 0.42, back + 0.435]); block('brass', [0.72 + k * 0.6, 0.84 + k * 0.6], [0.19 + r * 0.29, 0.21 + r * 0.29], [back + 0.435, back + 0.45]); }
  for (let k = 0; k < 9; k += 1) block(['velvet', 'greenDark', 'chinaBlue'][k % 3], [0.6 + k * 0.09, 0.67 + k * 0.09], [1.24, 1.54], [back + 0.06, back + 0.32]); p.plant(2.05, 1.24, back + 0.2, 0.85); block('greenDark', [2.65, 3.45], [0, 1.1], [back, back + 0.55]); flat('brass', 0.07, 0.03, 3.05, 0.68, back + 0.565, 14); block('brass', [2.8, 2.84], [0.5, 0.74], [back + 0.55, back + 0.58]);
  // This side of it: a bench that is not for sitting on long, and a palm.
  const bx = [-2.4, -0.55]; block('leather', bx, [0.38, 0.48], [-1.75, -1.25]); block('leather', bx, [0.48, 0.9], [-1.85, -1.74]); p.legs('woodDark', bx, 0.38, [-1.75, -1.25], 0.035); solid('bench', bx, [-1.87, -1.23], 0.9);
  cylinder('marbleGreen', 0.24, 0.2, 0.36, minX + 0.42, 0, -0.75, 14); cylinder('soot', 0.21, 0.21, 0.01, minX + 0.42, 0.35, -0.75, 12); cylinder('crateDark', 0.03, 0.045, 0.75, minX + 0.42, 0.36, -0.75, 8); for (let k = 0; k < 11; k += 1) { const a = k * 2.4; const down = 0.5 + (k % 3) * 0.35; p.add(new THREE.SphereGeometry(0.34, 7, 5).scale(1, 0.045, 0.2).translate(0.32, 0, 0).rotateZ(0.9 - down).rotateY(a).translate(minX + 0.42, 1.12, -0.75), k % 2 ? 'leaf' : 'herb'); } solid('palm', [minX, minX + 0.7], [-1.0, -0.5], 1.4);
  block('walnutBrown', [0.75, 1.65], [0.72, 0.76], [-1.75, -1.25]); p.legs('walnutBrown', [0.75, 1.65], 0.72, [-1.75, -1.25], 0.035); block('marbleGreen', [0.95, 1.45], [0.76, 0.766], [-1.65, -1.35]); block('linen', [1.05, 1.25], [0.766, 0.77], [-1.58, -1.42]); cylinder('brass', 0.03, 0.03, 0.05, 1.5, 0.76, -1.6, 9); p.chair(1.2, -0.98, 1, 'walnutBrown', 'leather'); solid('desk', [0.75, 1.65], [-1.77, -0.78], 0.9);
  for (const x of [minX + 0.02, maxX - 0.02]) for (const z of [-2.7, -1.5]) block('marble', [Math.min(x, x - Math.sign(x) * 0.1), Math.max(x, x - Math.sign(x) * 0.1)], [0, 2.62], [z - 0.13, z + 0.13]);
  p.top('rug', 1.0, 1.7, maxX - 0.95, 0.002, -1.6, 0.01);
  p.sign('board', 1.1, 0.71, 1.38, 2.12, back + 0.03, 0, 'brass'); p.sign('clock', 0.34, 0.34, 3.05, 1.95, back + 0.03, 0, 'brass'); p.sign('photo:street', 0.7, 0.51, minX + 0.03, 1.72, -2.1, PI / 2, 'brass'); p.sign('photo:family', 0.6, 0.44, maxX - 0.03, 1.72, -2.1, -PI / 2, 'brass');
  p.lamp(-1.5, 2.2, -2.2, 'medGreen'); p.lamp(1.5, 2.2, -2.2, 'medGreen'); p.lamp(-0.4, 2.3, -5.0, 'medGreen');
  return {
    keeper: { x: 0.3, z: -4.45, figure: 'male', who: { figure: 'keeper', tall: 1.77, build: 1.0 }, look: { shirt: 0x3a4f48, apron: 0x2c3a36, trousers: 0x23292b, hair: 0x6a665e } },
    guests: [
      { at: [-1.1, -1.5, 0], sort: 'man', style: { figure: 'gio', top: '#5a5148', bottom: '#33363d', hair: '#3a2f26' }, from: 9.5, to: 13 },
      { at: [-1.95, -1.5, 0], sort: 'bebia', style: { figure: 'bebia', top: '#4f5a6e', bottom: '#38343d', hair: '#bdb7ad' }, from: 9, to: 11.5 },
    ],
    lamps: p.lamps, lampPower: 0.9, counter: { x: 0.3, z: -2.75 }, counterZone: { x: [-1.4, 1.9], z: [-3.25, -2.4] },
    greeting: (hour) => `🏦 “${hello(hour)}. Before you ask: yes. All of it. I counted it this morning.”`,
  };
}

/* -------------------------------------------------------------------- */
/* What hangs on their walls                                             */
/* -------------------------------------------------------------------- */

const DRAW = {
  /* Letters that get smaller. The last line says that the shop shuts at ten. */
  eyes(g, c) {
    const { x, y, w, h } = c;
    g.fillStyle = '#f7f6f0'; g.fillRect(x, y, w, h); g.strokeStyle = '#2f7d5b'; g.lineWidth = 5; g.strokeRect(x + 6, y + 6, w - 12, h - 12);
    g.fillStyle = '#1d2422'; [['ხ', 74, 0.18], ['ო ნ', 46, 0.38], ['ი ს წ', 32, 0.53], ['მ ზ ე ა', 22, 0.66], ['თ ბ ი ლ ა', 15, 0.77], ['ათზე ვკეტავთ', 9, 0.87]].forEach(([t, s, at]) => write(g, t, x + w / 2, y + h * at, s, w - 24));
    g.fillStyle = '#a8322c'; g.fillRect(x + 20, y + h * 0.455, w - 40, 2); g.fillStyle = '#2f7d5b'; g.fillRect(x + 20, y + h * 0.595, w - 40, 2);
  },
  /* Six ways of having it, all from the side. */
  heads(g, c) {
    const { x, y, w, h } = c;
    g.fillStyle = '#f8ecef'; g.fillRect(x, y, w, h);
    ['#2a1c16', '#8c3c17', '#b58a4b', '#4a2f20', '#9d9890', '#17120f'].forEach((hair, i) => {
      const [cx, cy, r] = [x + (w * (i + 0.5)) / 6, y + h * 0.46, h * 0.2];
      g.fillStyle = i % 2 ? '#e9b9bd' : '#cfe0d8'; g.fillRect(x + (w * i) / 6 + 3, y + 5, w / 6 - 6, h - 10);
      g.fillStyle = hair; g.beginPath(); g.ellipse(cx - r * 0.15, cy - r * 0.1, r * 1.15, r * 1.2, 0, 0, TAU); g.fill();
      if (i % 3 === 0) { g.beginPath(); g.ellipse(cx - r * 0.75, cy + r * 1.0, r * 0.6, r * 1.6, 0.15, 0, TAU); g.fill(); } else if (i % 3 === 1) { g.beginPath(); g.arc(cx - r * 0.9, cy - r * 1.05, r * 0.55, 0, TAU); g.fill(); } else { g.beginPath(); g.ellipse(cx - r * 0.5, cy + r * 0.55, r * 0.95, r * 0.95, 0, 0, TAU); g.fill(); }
      g.fillStyle = '#e8c4a4'; g.beginPath(); g.ellipse(cx + r * 0.3, cy + r * 0.2, r * 0.68, r * 0.92, -0.1, 0, TAU); g.fill(); g.beginPath(); g.moveTo(cx + r * 0.9, cy); g.lineTo(cx + r * 1.2, cy + r * 0.4); g.lineTo(cx + r * 0.85, cy + r * 0.45); g.fill(); g.fillRect(cx - r * 0.15, cy + r * 0.8, r * 0.5, r * 0.9);
      g.fillStyle = '#a33a4a'; g.fillRect(cx + r * 0.66, cy + r * 0.66, r * 0.24, r * 0.08); g.fillStyle = '#2a1c16'; g.fillRect(cx + r * 0.5, cy + r * 0.02, r * 0.2, r * 0.06);
    });
  },
  /* A sheet of them, with their edges: a grape, a bull, a tower and the sea. */
  stamps(g, c) {
    const { x, y, w, h } = c;
    g.fillStyle = '#e9e2cf'; g.fillRect(x, y, w, h);
    const [sw, sh] = [w / 6, h / 4];
    for (let r = 0; r < 4; r += 1) for (let k = 0; k < 6; k += 1) {
      const [a, b] = [x + k * sw + 4, y + r * sh + 4]; const [W, H] = [sw - 8, sh - 8]; const what = (k + r * 2) % 4;
      g.fillStyle = '#fffdf6'; g.fillRect(a, b, W, H); g.fillStyle = ['#7a4a86', '#b0563a', '#4a7a5a', '#3f78a8'][what]; g.fillRect(a + 3, b + 3, W - 6, H - 6); g.fillStyle = '#fffdf6';
      if (what === 0) for (let i = 0; i < 6; i += 1) { g.beginPath(); g.arc(a + W / 2 + [-5, 0, 5, -2.5, 2.5, 0][i], b + H * 0.36 + [0, 0, 0, 5, 5, 10][i], 3, 0, TAU); g.fill(); }
      else if (what === 1) { g.beginPath(); g.ellipse(a + W / 2, b + H * 0.55, 9, 5, 0, 0, TAU); g.fill(); g.fillRect(a + W / 2 - 8, b + H * 0.55, 2.5, 9); g.fillRect(a + W / 2 + 5, b + H * 0.55, 2.5, 9); g.beginPath(); g.arc(a + W / 2 + 10, b + H * 0.45, 3.5, 0, TAU); g.fill(); }
      else if (what === 2) { g.fillRect(a + W / 2 - 4, b + H * 0.25, 8, H * 0.55); g.fillRect(a + W / 2 - 6, b + H * 0.22, 12, 4); }
      else for (let i = 0; i < 3; i += 1) { g.beginPath(); g.ellipse(a + W / 2, b + H * (0.45 + i * 0.15), W * 0.3, 2, 0, 0, TAU); g.fill(); }
    }
  },
};
const small = (key, text, ground, ink) => ({ kind: 'label', key, w: 160, h: 40, arg: [text, ground, ink] });

const MORE = {
  petalPink: '#e58aa6', petalWhite: '#faf4ee', petalRed: '#c22a3a', petalYellow: '#f2c53a', petalViolet: '#8a62b4', petalOrange: '#ea8a3a', hood: '#d8a0b4', mirror: '#c3d3d6',
  suede: '#a67c52', zinc: '#8f989c', paperBrown: '#c19a66', postBlue: '#2d5f94', postYellow: '#f0c12e', marbleGreen: '#3f5f54', globe: '#4f8ab0', cat: '#d08a3c',
};

/** For khonirooms.js, which has the list. */
export const SHOPS = {
  pharmacy: {
    design: pharmacy, deep: 5.6, floorOf: 'checker', wall: () => tiledWall({ wall: '#eef3ee', tile: '#d5e6da', line: '#2f7d5b', to: 1.35 }), colours: { tileA: '#b9d3c4', tileB: '#f2f4ef', paint: '#2f7d5b', trim: '#1f5a40' }, more: MORE, draw: DRAW,
    cells: [board('აფთიაქი', 'open until ten', [['წვეთები', 'drops, for the nerves'], ['სიროფი', 'syrup, for the legs'], ['მარილი', 'salt, for the cow']], '#1f4a38', '#eef6ef', '#9fd0b4'), { kind: 'eyes', w: 128, h: 192 }, photo('family')],
  },
  salon: {
    design: salon, deep: 5.0, floorOf: 'checker', colours: { wall: '#f6e3e8', dado: '#fbf4f5', rail: '#c9a227', pattern: 'floral', bloom: '#c98aa4', bloom2: '#a9c4b4', leaf: '#8fae86', tileA: '#3a3136', tileB: '#f4e9ea', paint: '#a34d77', trim: '#c9a227' }, more: MORE, draw: DRAW,
    cells: [board('სალონი', 'sit down, we’ll see', [['შეჭრა', 'a cut'], ['შეღებვა', 'a colour'], ['დავარცხნა', 'washed and set']], '#fbf1f4', '#a34d77', '#b98a4a'), { kind: 'heads', w: 384, h: 128 }, photo('street')],
  },
  shoes: {
    design: shoes, deep: 5.0, wall: () => limewash({ wall: '#e8dcc6', foot: '#8a6a4a' }), colours: { paint: '#7a4a2a', trim: '#4e2d18' }, more: MORE, draw: DRAW,
    cells: [board('ფეხსაცმელი', 'made, mended and shone', [['ჩექმები', 'boots'], ['ლანჩა', 'new soles'], ['კრემი', 'a shine']], '#4a2f1e', '#f6e8cf', '#d9ab6a'), { kind: 'rug', w: 320, h: 192, arg: ['#7a3a2a', '#e0c08a', '#2f3a34'] }, photo('family')],
  },
  flowers: {
    design: flowers, deep: 5.5, underfoot: 'stone', wall: () => limewash({ wall: '#e9efe0', foot: '#8fa57a' }), floor: () => flags('#a8aca0', '#5f665c'), colours: { paint: '#5c7f3a', trim: '#3f5a28' }, more: MORE, draw: DRAW,
    cells: [board('ყვავილები', 'in odd numbers', [['თაიგული', 'a bunch'], ['ვარდი', 'a rose, in its pot'], ['მიწა', 'leaf mould']], '#f7f7ea', '#3f6b2f', '#b0476a'), photo('hills')],
  },
  books: {
    design: bookshop, deep: 6.0, colours: { wall: '#53604f', dado: '#4a3220', rail: '#2f1f14', paint: '#3f4a6e', trim: '#c9a227' }, more: MORE, draw: DRAW,
    cells: [board('წიგნები', 'read, and not yet read', [['კალენდარი', 'the almanac'], ['რომანი', 'a novel'], ['საბავშვო', 'for children']], '#2a3048', '#f3ead2', '#c9a86a'), { kind: 'rug', w: 320, h: 192, arg: ['#3f4a6e', '#d9b77e', '#6a2f2a'] }, photo('hills'), photo('street')],
  },
  post: {
    design: post, deep: 5.8, underfoot: 'tile', floorOf: 'checker', colours: { wall: '#eef0e6', dado: '#5f8ab4', rail: '#2d5f94', tileA: '#b9b4a4', tileB: '#d9d4c4', paint: '#2d5f94', trim: '#f0c12e' }, more: MORE, draw: DRAW,
    cells: [board('ფოსტა', 'it will get there', [['ამანათი', 'parcels'], ['განცხადება', 'a line in the paper'], ['ტელეფონი', 'the left one']], '#2d5f94', '#fdfaf0', '#f5d56a'), { kind: 'stamps', w: 224, h: 160 }, label('mail', 'ფოსტა', '#e8e0cc', '#2d5f94'),
      small('win1', 'ამანათები', '#2d5f94', '#fdfaf0'), small('win2', 'ყველაფერი', '#2d5f94', '#fdfaf0'), small('win3', 'შესვენება', '#2d5f94', '#f5d56a'), small('khoni', 'ხონი', '#f4efe0', '#3a2a1c'), small('tbilisi', 'თბილისი', '#f4efe0', '#3a2a1c'), small('sea', 'ზღვა', '#f4efe0', '#3a2a1c')],
  },
  bank: {
    design: bank, deep: 6.1, underfoot: 'tile', floorOf: 'checker', colours: { wall: '#e9e4d6', dado: '#4a5f54', rail: '#c9a227', tileA: '#4f6158', tileB: '#ece8df', paint: '#3a4f48', trim: '#c9a227' }, more: MORE, draw: DRAW,
    cells: [board('ბანკი', 'since before the war', [['შენახვა', 'put by'], ['გატანა', 'fetched'], ['სესხი', 'borrowed']], '#22312c', '#f3ecd6', '#c9a227'), small('till-1', 'სალარო', '#3a2a1c', '#e8d08a'), { kind: 'rug', w: 192, h: 320, arg: ['#6a2f3a', '#d9b77e', '#22312c'] }, photo('street'), photo('family')],
  },
};
