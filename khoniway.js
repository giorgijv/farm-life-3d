/* khoniway.js — for whoever is only passing through Khoni: the ticket office at the bus
 * station, and the guest house.
 *
 * Rooms as the shops' are (khonirooms.js has the list of them all), in the same frame and
 * out of the same kit. What there is to be had in them is in counters.js, and what comes of
 * it in deeds.js: the day in Kutaisi is journey.js's. In the guest house one can also wake
 * up: `rest` is where one is standing then.
 */
import * as THREE from 'three';
import { hello, noise, topLabelled, wallQuad } from './interiors.js';
import { PI, FRONT, SERIF, board, canvasOf, label, photo, pieces, write } from './roomkit.js';
import { mural, parquet } from './khonitown.js';

const line = (g, ink, thick, points) => { g.strokeStyle = ink; g.lineWidth = thick; g.lineJoin = g.lineCap = 'round'; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const dot = (g, ink, x, y, r) => { g.fillStyle = ink; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); };
/** A window to the outside, with whatever there is of sky in it, and curtains to either side. */
function lookOut({ block }, [x0, x1], [y0, y1], back, cloth, trim = 'cream') {
  const mid = (x0 + x1) / 2;
  block('sky', [x0, x1], [y0, y1], [back, back + 0.02]); block('leaf', [x0, x1], [y0, y0 + (y1 - y0) * 0.24], [back + 0.02, back + 0.024]);
  for (const x of [x0, mid, x1]) block(trim, [x - 0.03, x + 0.03], [y0 - 0.03, y1 + 0.03], [back, back + 0.05]); for (const y of [y0, y0 + (y1 - y0) * 0.62, y1]) block(trim, [x0, x1], [y - 0.03, y + 0.03], [back, back + 0.05]);
  block(trim, [x0 - 0.1, x1 + 0.1], [y0 - 0.07, y0 - 0.03], [back, back + 0.17]); block('brassDark', [x0 - 0.3, x1 + 0.3], [y1 + 0.13, y1 + 0.155], [back + 0.1, back + 0.125]);
  for (const e of [-1, 1]) for (let i = 0; i < 5; i += 1) { const x = (e < 0 ? x0 : x1) + e * (0.2 - i * 0.085); block(cloth[i % 2], [x - 0.045, x + 0.045], [y0 - 0.32, y1 + 0.13], [back + 0.085 + (i % 2) * 0.03, back + 0.115 + (i % 2) * 0.03]); }
}

/** What is behind the panes when it is dark: nobody shuts here at night. */
const nightfall = (panes, z) => ({ group }) => {
  const dark = new THREE.MeshBasicMaterial({ color: 0x0b1322, transparent: true, opacity: 0 });
  for (const [[x0, x1], [y0, y1]] of panes) { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z), dark); m.name = 'night'; group.add(m); }
  return ({ lit = 0 }) => { dark.opacity = 0.94 * lit; return { dark: lit }; };
};

/* -------------------------------------------------------------------- */
/* The ticket office                                                     */
/* -------------------------------------------------------------------- */

/* Where they go from here, as it is drawn on the wall: how far along and up the picture. */
const LINES = [
  ['ქუთაისი', 'Kutaisi', [0.63, 0.55], '#c8392f'], ['წყალტუბო', 'Tskaltubo', [0.52, 0.27], '#2f7fb0'],
  ['მარტვილი', 'Martvili', [0.2, 0.2], '#3f8a4c'], ['სამტრედია', 'Samtredia', [0.22, 0.83], '#d08a1e'], ['თბილისი', 'Tbilisi', [0.9, 0.78], '#7a4a86'],
];
const OFFICE_DRAWS = {
  /* All of them begin here, in the middle of the world. */
  lines(g, c) {
    const { x, y, w, h } = c; const at = ([u, v]) => [x + w * u, y + h * v]; const here = at([0.33, 0.5]);
    g.fillStyle = '#f3ecd6'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(120,150,120,0.16)'; for (let i = 0; i < 9; i += 1) { g.beginPath(); g.ellipse(x + noise(i * 3) * w, y + noise(i * 7) * h, w * (0.06 + noise(i) * 0.1), h * (0.05 + noise(i * 5) * 0.09), noise(i * 2), 0, PI * 2); g.fill(); }
    g.strokeStyle = '#3f5f73'; g.lineWidth = 9; g.strokeRect(x + 5, y + 5, w - 10, h - 10); g.fillStyle = '#3f5f73'; write(g, 'საიდან — საით', x + w * 0.56, y + h * 0.9, h * 0.085, w * 0.32);
    for (const [, , to, ink] of LINES) { const [a, b] = at(to); const bend = [here[0] + (a - here[0]) * 0.45, Math.abs(b - here[1]) < h * 0.1 ? b : here[1] + (b - here[1]) * 0.45]; line(g, '#fffdf4', 13, [here, bend, [a, b]]); line(g, ink, 8, [here, bend, [a, b]]); }
    for (const [ka, en, to, ink] of LINES) { const [a, b] = at(to); dot(g, ink, a, b, 12); dot(g, '#fffdf4', a, b, 6.5); const up = to[1] < 0.5 ? -1 : 1; g.fillStyle = '#24323a'; write(g, ka, a, b + up * 27, 22, w * 0.24); g.fillStyle = '#5a6a70'; write(g, en, a, b + up * 46, 15, w * 0.24, { family: SERIF, weight: 'italic' }); }
    dot(g, '#c8392f', ...here, 21); dot(g, '#fffdf4', ...here, 14); dot(g, '#c8392f', ...here, 8); g.fillStyle = '#a02a22'; write(g, 'ხონი', here[0] - 52, here[1] + 4, 27, w * 0.2);
  },
  /* What somebody thought that a town looks like from a bus. */
  poster(g, c) {
    const { x, y, w, h } = c; const sky = g.createLinearGradient(0, y, 0, y + h * 0.7); sky.addColorStop(0, '#e9a65a'); sky.addColorStop(1, '#f6e0b0'); g.fillStyle = sky; g.fillRect(x, y, w, h);
    g.fillStyle = '#7f9a8a'; g.beginPath(); g.moveTo(x, y + h * 0.56); g.quadraticCurveTo(x + w * 0.3, y + h * 0.4, x + w * 0.62, y + h * 0.5); g.quadraticCurveTo(x + w * 0.85, y + h * 0.56, x + w, y + h * 0.46); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill();
    g.fillStyle = '#4f7a5a'; g.beginPath(); g.moveTo(x, y + h * 0.7); g.quadraticCurveTo(x + w * 0.5, y + h * 0.5, x + w, y + h * 0.68); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill();
    // On the hill the one that they are proud of; and under it the river, with a bridge.
    const m = x + w * 0.5; const b = y + h * 0.585; g.fillStyle = '#f7ecd2'; g.fillRect(m - w * 0.2, b - h * 0.1, w * 0.4, h * 0.11); g.fillRect(m - w * 0.07, b - h * 0.19, w * 0.14, h * 0.1); g.fillStyle = '#3f8a78'; g.beginPath(); g.moveTo(m - w * 0.09, b - h * 0.19); g.lineTo(m, b - h * 0.3); g.lineTo(m + w * 0.09, b - h * 0.19); g.fill();
    g.beginPath(); g.moveTo(m - w * 0.23, b - h * 0.1); g.lineTo(m - w * 0.07, b - h * 0.145); g.lineTo(m + w * 0.07, b - h * 0.145); g.lineTo(m + w * 0.23, b - h * 0.1); g.fill(); g.fillStyle = '#8a6a4a'; for (const e of [-0.13, 0, 0.13]) { g.beginPath(); g.arc(m + w * e, b - h * 0.03, w * 0.022, PI, 0); g.rect(m + w * (e - 0.022), b - h * 0.03, w * 0.044, h * 0.035); g.fill(); }
    g.fillStyle = '#4f8fa8'; g.fillRect(x, y + h * 0.75, w, h * 0.11); g.fillStyle = '#e8f2f0'; for (let i = 0; i < 16; i += 1) { g.beginPath(); g.ellipse(x + noise(i * 3.1) * w, y + h * (0.765 + noise(i * 7.7) * 0.085), 5, 2.6, 0, 0, PI * 2); g.fill(); } line(g, '#fdf8ea', 5, [[x, y + h * 0.745], [x + w, y + h * 0.745]]); for (let i = 0; i < 12; i += 1) line(g, '#fdf8ea', 2, [[x + (i / 11) * w, y + h * 0.7], [x + (i / 11) * w, y + h * 0.745]]); line(g, '#fdf8ea', 2.5, [[x, y + h * 0.7], [x + w, y + h * 0.7]]);
    g.fillStyle = '#7a2f24'; g.fillRect(x, y + h * 0.86, w, h * 0.14); g.fillStyle = '#fbeecb'; write(g, 'ქუთაისი', m, y + h * 0.932, h * 0.1, w - 18); g.strokeStyle = '#fbf3dc'; g.lineWidth = 7; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
  },
};
/** Oil paint as far up as a shoulder rubs against it, and whitewash over that. */
const oilPaint = () => mural(1.2, 2.7, (g, w, h) => {
  g.fillStyle = '#ece5d0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 30; i += 1) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.14)' : 'rgba(120,100,60,0.035)'; g.beginPath(); g.ellipse(noise(i * 3.7) * w, 1.5 + noise(i * 5.9) * 1.1, 0.05 + noise(i) * 0.12, 0.03 + noise(i * 2) * 0.05, 0, 0, PI * 2); g.fill(); }
  g.fillStyle = '#7599a3'; g.fillRect(0, 0, w, 1.36); for (let i = 0; i < 26; i += 1) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(20,45,55,0.05)'; g.beginPath(); g.ellipse(noise(i * 2.3) * w, 0.15 + noise(i * 4.1) * 1.1, 0.09 + noise(i) * 0.13, 0.04 + noise(i * 3) * 0.08, 0, 0, PI * 2); g.fill(); }
  g.fillStyle = '#3f5f6b'; g.fillRect(0, 1.34, w, 0.035); g.fillRect(0, 0, w, 0.12);
});
/** Chips of marble in cement, ground down until they are as good as marble. */
const terrazzo = () => {
  const [c, g] = canvasOf(256, 256); g.fillStyle = '#b9b2a2'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i += 1) { const [x, y, r] = [noise(i * 1.31) * 256, noise(i * 2.77 + 4) * 256, 0.9 + noise(i * 3.9) * 2.7]; g.fillStyle = ['#8f8878', '#d9d2c0', '#a3927a', '#6f746e', '#e6dfcd', '#9a7f6a'][i % 6]; for (const [a, b] of [[0, 0], [256, 0], [0, 256], [-256, 0], [0, -256]]) { g.beginPath(); g.ellipse(x + a, y + b, r, r * 0.68, i, 0, PI * 2); g.fill(); } }
  g.strokeStyle = '#8d8574'; g.lineWidth = 2.5; g.strokeRect(0, 0, 256, 256); return c;
};

function office(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;

  // He sits behind glass, as everybody has who ever sold a ticket, and there is a hole in it.
  const [cx, cz, gz] = [[-0.62, maxX], [-2.24, -1.72], -1.86];
  block('teal', cx, [0, 0.93], [cz[0] + 0.06, cz[1] - 0.05]); for (let i = 0; i < 4; i += 1) block('tealPale', [cx[0] + 0.1 + i * 0.85, cx[0] + 0.83 + i * 0.85], [0.14, 0.8], [cz[1] - 0.05, cz[1] - 0.036]);
  block('woodLight', [cx[0] - 0.04, cx[1]], [0.93, 0.98], cz); const posts = [cx[0] + 0.03, 0.44, 1.28, maxX - 0.03];
  for (const x of posts) block('wood', [x - 0.03, x + 0.03], [0.98, 2.04], [gz - 0.03, gz + 0.03]); block('wood', cx, [2.04, 2.12], [gz - 0.04, gz + 0.04]); block('wood', [posts[1], posts[2]], [1.36, 1.4], [gz - 0.025, gz + 0.025]);
  for (const [a, b, y] of [[posts[0], posts[1], 0.98], [posts[1], posts[2], 1.4], [posts[2], posts[3], 0.98]]) kit.pane([a + 0.03, b - 0.03], [y, 2.04], [gz - 0.006, gz + 0.006]);
  // The end of it, with a door that has not been shut since the spring.
  block('teal', [cx[0] - 0.03, cx[0] + 0.03], [0, 0.98], [-2.55, cz[0]]); kit.pane([cx[0] - 0.006, cx[0] + 0.006], [0.98, 2.04], [-2.52, gz]); block('wood', [cx[0] - 0.03, cx[0] + 0.03], [2.04, 2.12], [back, gz]); for (const z of [-2.55, back + 0.03]) block('wood', [cx[0] - 0.03, cx[0] + 0.03], [0, 2.12], [z - 0.03, z + 0.03]);
  solid('counter', [cx[0] - 0.05, maxX], cz, 1.1); solid('behind-counter', [cx[0] - 0.05, maxX], [back, cz[0]], 1.2);
  // What he sells them off, what he stamps them with, and what he drinks.
  for (let i = 0; i < 3; i += 1) { p.lying(['rose', 'mint', 'yellow'][i], 0.052, 0.045, 1.42 + i * 0.075, 1.04, -2.08, 'x', 14); } p.till(2.2, 0.98, -2.05); cylinder('woodDark', 0.028, 0.021, 0.06, 0.6, 0.995, -2.02, 9); p.ball('woodDark', 0.026, 0.6, 1.075, -2.02, [1, 1.1, 1], 0, 1); block('plum', [0.67, 0.77], [0.98, 1.0], [-2.07, -1.99]);
  cylinder('glass', 0.034, 0.028, 0.085, 0.28, 0.985, -2.04, 10); cylinder('honey', 0.03, 0.026, 0.05, 0.28, 0.987, -2.04, 10); cylinder('china', 0.06, 0.04, 0.012, 0.28, 0.98, -2.04, 14); block('paper', [0.9, 1.16], [0.98, 1.0], [-2.1, -1.93]); block('brass', [0.74, 0.98], [0.98, 0.99], [-1.84, -1.74]);
  block('black', [-0.42, -0.18], [0.98, 1.06], [-2.13, -1.97]); p.lying('black', 0.022, 0.24, -0.3, 1.1, -2.05, 'x', 8); for (const e of [-1, 1]) p.ball('black', 0.034, -0.3 + e * 0.11, 1.09, -2.05, [1, 0.85, 1.2], 0, 1); cylinder('silver', 0.045, 0.045, 0.008, -0.3, 1.062, -2.0, 12);
  // And behind him what leaves when, and everything that he has had to file since he came.
  p.sign('board', 1.24, 0.8, 1.98, 1.78, back + 0.03); p.sign('clock', 0.36, 0.36, 0.98, 2.1, back + 0.03);
  block('wood', [-0.5, 0.62], [1.42, 1.45], [back, back + 0.26]); block('wood', [-0.5, 0.62], [1.88, 1.91], [back, back + 0.26]); for (const y of [1.45, 1.91]) for (let i = 0; i < 11; i += 1) if (noise(i * 3 + y * 9) > 0.16) block(['olive', 'teal', 'wine', 'sand', 'plum'][Math.floor(noise(i * 5 + y) * 5)], [-0.47 + i * 0.097, -0.385 + i * 0.097], [y, y + 0.27 + noise(i + y) * 0.07], [back + 0.02, back + 0.22]);
  block('woodLight', [-0.5, maxX], [0.72, 0.76], [back, back + 0.4]); block('teal', [-0.48, maxX], [0, 0.72], [back, back + 0.36]); cylinder('silver', 0.1, 0.11, 0.17, 2.5, 0.77, back + 0.2, 14); p.ball('silver', 0.1, 2.5, 0.94, back + 0.2, [1, 0.45, 1], 0, 1); p.lying('black', 0.012, 0.16, 2.5, 1.05, back + 0.2, 'x', 6); block('torchRed', [1.62, 2.02], [0.76, 0.98], [back + 0.06, back + 0.22]); cylinder('silver', 0.07, 0.07, 0.01, 1.74, 0.87, back + 0.222, 12);
  // The key to the one out at the back. It is on a plank, so that it comes home again.
  block('woodLight', [1.36, 1.5], [1.18, 1.62], [back + 0.02, back + 0.05]); block('brass', [1.42, 1.44], [1.1, 1.2], [back + 0.05, back + 0.06]);

  // To be read while one waits: where one could go.
  p.sign('lines', 1.76, 1.18, -1.72, 1.66, back + 0.03, 0, 'wood');

  // What has been left behind, and by whom nobody knows.
  const [lx, lz] = [[minX, minX + 0.36], [-3.02, -1.42]]; const shelves = [0.42, 0.86, 1.3];
  p.shelves('lost', lx, lz, shelves, { colour: 'woodLight', h: 1.74, posts: 1, facing: 'x' }); p.sign('lost', 1.0, 0.3, minX + 0.03, 1.98, -2.22, PI / 2, 'wood'); const on = lx[0] + 0.19;
  block('walnutBrown', [on - 0.15, on + 0.14], [0.0, 0.36], [-2.95, -2.36]); for (const z of [-2.86, -2.45]) block('brass', [on - 0.155, on + 0.145], [0.0, 0.365], [z - 0.02, z + 0.02]); block('steelDark', [on - 0.03, on + 0.03], [0.36, 0.4], [-2.72, -2.58]);
  p.ball('cream', 0.13, on, 0.13, -1.72, [1, 1, 1], 0.4, 1); p.ball('black', 0.05, on + 0.09, 0.2, -1.72, [0.6, 1, 1], 0, 0); // a ball
  cylinder('black', 0.115, 0.12, 0.13, on, 0.42, -2.82, 16); cylinder('black', 0.2, 0.2, 0.014, on, 0.42, -2.82, 18); cylinder('wine', 0.122, 0.122, 0.03, on, 0.436, -2.82, 16); // a hat, for somebody important
  for (const e of [0, 0.13]) { block('horn', [on - 0.1, on + 0.13], [0.42, 0.5], [-2.44 + e, -2.35 + e]); if (!e) cylinder('horn', 0.05, 0.05, 0.22, on - 0.06, 0.46, -2.395, 10); } // of one pair of boots, one and a half
  for (const [i, ink] of ['chinaBlue', 'wine', 'olive', 'sand'].entries()) block(ink, [on - 0.1, on + 0.1], [0.42 + i * 0.035, 0.452 + i * 0.035], [-1.98 + i * 0.012, -1.72 - i * 0.01]);
  // An accordion. It has been asked after once, on the telephone, and very quietly.
  block('torchRed', [on - 0.12, on + 0.12], [0.86, 1.16], [-2.94, -2.84]); block('torchRed', [on - 0.12, on + 0.12], [0.86, 1.16], [-2.58, -2.48]); for (let i = 0; i < 6; i += 1) block(i % 2 ? 'linen' : 'black', [on - 0.11, on + 0.11], [0.87, 1.15], [-2.84 + i * 0.043, -2.8 + i * 0.043]); block('keys', [on + 0.12, on + 0.135], [0.88, 1.14], [-2.56, -2.5]);
  cylinder('galv', 0.1, 0.1, 0.2, on, 0.86, -2.2, 14); for (let i = 0; i < 8; i += 1) { const t = (i / 8) * PI * 2; block('brass', [on + Math.cos(t) * 0.12 - 0.004, on + Math.cos(t) * 0.12 + 0.004], [0.86, 1.14], [-1.82 + Math.sin(t) * 0.12 - 0.004, -1.82 + Math.sin(t) * 0.12 + 0.004]); } cylinder('brass', 0.125, 0.125, 0.014, on, 0.86, -1.82, 14); p.ball('brass', 0.12, on, 1.14, -1.82, [1, 0.5, 1], 0, 1); // a cage, and nobody in it
  p.ball('chocolate', 0.085, on, 1.39, -2.8, [1, 1, 0.9], 0, 1); p.ball('chocolate', 0.062, on + 0.02, 1.51, -2.8, [1, 0.95, 1], 0, 1); for (const e of [-1, 1]) p.ball('chocolate', 0.024, on, 1.56, -2.8 + e * 0.05, [1, 1, 1], 0, 0); // somebody small is still crying for this one
  for (let i = 0; i < 4; i += 1) p.add(new THREE.CylinderGeometry(0.016 + (i % 2) * 0.012, 0.03, 0.74, 7).rotateX(0.12 * (i % 2 ? 1 : -1)).rotateZ(-0.1).translate(minX + 0.5, 0.4, -1.32 + i * 0.05), ['black', 'plum', 'olive', 'checkRed'][i]); block('china', [on - 0.09, on + 0.09], [1.3, 1.36], [-2.42, -2.2]); p.ball('silver', 0.06, on, 1.38, -1.95, [1.3, 0.6, 0.9], 0, 1); for (let i = 0; i < 4; i += 1) block(['yellow', 'sky', 'rose', 'mint'][i], [on - 0.07, on + 0.07], [1.3, 1.31 + i * 0.012], [-1.72 + i * 0.05, -1.68 + i * 0.05]);
  for (const x of [minX + 0.14, minX + 0.2]) p.add(new THREE.BoxGeometry(0.02, 2.15, 0.09).rotateZ(-0.04).translate(x, 1.08, -3.16), 'torchRed'); // and two skis, both of them left ones

  // Where one waits, with everything one has.
  const bx = [maxX - 0.48, maxX - 0.08]; for (const x of [bx[0] + 0.05, bx[0] + 0.18, bx[0] + 0.31]) block('woodLight', [x - 0.055, x + 0.055], [0.42, 0.46], [-1.58, -0.24]); for (const y of [0.62, 0.8]) block('woodLight', [maxX - 0.09, maxX - 0.05], [y, y + 0.11], [-1.58, -0.24]); for (const z of [-1.45, -0.37]) { block('iron', [bx[0] + 0.02, bx[0] + 0.06], [0, 0.42], [z - 0.025, z + 0.025]); block('iron', [maxX - 0.09, maxX - 0.05], [0, 0.92], [z - 0.025, z + 0.025]); } solid('bench', [bx[0] - 0.02, maxX], [-1.6, -0.2], 0.9);
  block('chinaBlue', [1.62, 2.18], [0, 0.42], [-0.52, -0.2]); for (let i = 0; i < 4; i += 1) { block('checkRed', [1.66 + i * 0.14, 1.71 + i * 0.14], [0, 0.424], [-0.524, -0.196]); block('cream', [1.62, 2.184], [0.06 + i * 0.1, 0.075 + i * 0.1], [-0.526, -0.194]); } for (const x of [1.78, 2.02]) p.add(new THREE.TorusGeometry(0.075, 0.011, 5, 12, PI).translate(x, 0.42, -0.36), 'black'); // everybody has one of these
  // Hers has a ticket of its own.
  block('crateDark', [0.98, 1.44], [0, 0.03], [-0.56, -0.2]); for (const y of [0.09, 0.2, 0.31]) for (const z of [-0.555, -0.205]) block('crate', [0.98, 1.44], [y, y + 0.055], [z - 0.01, z + 0.01]); for (const x of [0.99, 1.43]) for (const y of [0.09, 0.2, 0.31]) block('crate', [x - 0.01, x + 0.01], [y, y + 0.055], [-0.55, -0.21]); for (const x of [1.0, 1.42]) for (const z of [-0.545, -0.215]) block('crateDark', [x - 0.018, x + 0.018], [0, 0.38], [z - 0.018, z + 0.018]);
  p.ball('hay', 0.16, 1.21, 0.05, -0.38, [1.25, 0.35, 0.9], 0, 0); p.ball('white', 0.1, 1.19, 0.19, -0.38, [1.35, 1, 0.95], 0, 1); p.ball('white', 0.048, 1.31, 0.33, -0.38, [1, 1.15, 1], 0, 1); p.ball('torchRed', 0.022, 1.31, 0.39, -0.38, [1.4, 1, 0.5], 0, 0); p.ball('yellow', 0.013, 1.36, 0.33, -0.38, [1.8, 0.8, 0.8], 0, 0); solid('luggage', [0.95, 2.2], [-0.58, FRONT], 0.5);
  p.sign('poster', 0.62, 0.86, maxX - 0.03, 1.66, -0.92, -PI / 2, 'wood');
  p.lamp(-1.7, 2.28, -1.35, 'galv'); p.lamp(1.5, 2.28, -1.2, 'galv'); p.lamp(1.0, 2.3, -2.75, 'greenDark');
  return {
    keeper: { x: 0.86, z: -2.72, figure: 'male', who: { figure: 'papa', tall: 1.72, build: 1.12, moustache: true, cap: true, extra: 0x27384a }, look: { shirt: 0x8ba4b6, apron: 0x8ba4b6, trousers: 0x2c323c, hair: 0xb9b4aa } },
    guests: [
      { at: [maxX - 0.3, -1.18], yaw: -PI / 2, does: 'sit', seat: 0.46, talks: 0.6, sort: 'bebia', style: { figure: 'bebia', top: 0x5a3f5e, bottom: 0x2f2c38, hair: 0xc9c3ba, scarf: true }, from: 6, to: 12.5 },
      { at: [maxX - 0.3, -0.62], yaw: -PI / 2, does: 'sit', seat: 0.46, talks: 0.2, sort: 'girl', style: { figure: 'gogo', top: 0xd9a03a, bottom: 0x4a5a86, hair: 0x35231a }, from: 6, to: 12.5 },
      { at: [maxX - 0.3, -1.05], yaw: -PI / 2, does: 'sit', seat: 0.46, talks: 1.4, sort: 'man', style: { figure: 'gio', top: 0x4f6f5a, bottom: 0x35373f, hair: 0x2a1d15 }, from: 13.5, to: 20 },
    ],
    lamps: p.lamps, lampPower: 0.78, lampColour: 0xffe2b8, counter: { x: 0.86, z: -1.3 }, counterZone: { x: [-0.5, 2.15], z: [-1.72, -0.8] },
    looks: [{ id: 'lines', name: 'where they go', at: [-1.72, 1.6, back + 0.05], from: [-1.6, -2.95], wide: 0.9 }, { id: 'lost', name: 'the lost property', at: [minX + 0.2, 1.1, -2.2], from: [minX + 0.72, -1.95], wide: 0.8 }],
    greeting: (hour) => (hour < 12 ? `🎫 “${hello(hour)}. Kutaisi, stand one. If it is Tbilisi, you ought to have got up earlier.”` : `🎫 “${hello(hour)}. If it is about the hen: she has a ticket.”`),
  };
}

/* -------------------------------------------------------------------- */
/* The guest house                                                       */
/* -------------------------------------------------------------------- */

/* The world, as well as it can be done with a pair of scissors: along it and up it, in degrees. */
const LANDS = [
  [[-165, 65], [-125, 70], [-85, 73], [-62, 58], [-56, 48], [-80, 30], [-97, 25], [-88, 16], [-78, 8], [-105, 20], [-117, 32], [-124, 45], [-135, 58]], [[-50, 60], [-22, 70], [-25, 82], [-62, 80]],
  [[-80, 8], [-60, 9], [-36, -7], [-42, -23], [-58, -36], [-70, -54], [-74, -40], [-71, -18], [-81, -4]], [[-16, 14], [-8, 34], [10, 37], [32, 31], [43, 11], [51, 11], [40, -14], [31, -29], [18, -34], [12, -16], [9, 4]],
  [[-10, 37], [-1, 49], [8, 56], [12, 66], [28, 71], [60, 69], [100, 77], [140, 73], [178, 67], [160, 58], [140, 52], [127, 38], [121, 28], [107, 12], [98, 17], [80, 8], [72, 20], [57, 25], [45, 13], [35, 31], [27, 37], [14, 42]], [[113, -23], [131, -12], [143, -12], [153, -27], [144, -38], [116, -34]],
];
/* Where somebody has come from, who has slept here. */
const PINS = [[44.8, 41.7], [30, 50], [2, 49], [13, 52], [-0.5, 51.5], [21, 52], [139, 36], [-74, 41], [-58, -34], [151, -34], [18, 59], [37, 55], [28, 41], [51, 36], [-3.7, 40], [12.5, 42], [-33, 27]];
const GUEST_DRAWS = {
  world(g, c) {
    const { x, y, w, h } = c; const at = ([a, b]) => [x + 14 + ((a + 180) / 360) * (w - 28), y + 14 + ((84 - b) / 144) * (h - 28)];
    g.fillStyle = '#5a3a22'; g.fillRect(x, y, w, h); g.fillStyle = '#cfe0dd'; g.fillRect(x + 11, y + 11, w - 22, h - 22); g.strokeStyle = 'rgba(80,120,125,0.3)'; g.lineWidth = 1; for (let i = 1; i < 12; i += 1) { const a = x + 11 + ((w - 22) * i) / 12; g.beginPath(); g.moveTo(a, y + 11); g.lineTo(a, y + h - 11); g.stroke(); } for (let i = 1; i < 6; i += 1) { const b = y + 11 + ((h - 22) * i) / 6; g.beginPath(); g.moveTo(x + 11, b); g.lineTo(x + w - 11, b); g.stroke(); }
    LANDS.forEach((land, i) => { g.fillStyle = ['#e2c078', '#efe9d8', '#b9c98a', '#dba070', '#d3c79a', '#d8a48a'][i]; g.beginPath(); land.forEach((q, k) => (k ? g.lineTo(...at(q)) : g.moveTo(...at(q)))); g.closePath(); g.fill(); g.strokeStyle = '#8a7350'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke(); });
    const home = at([42.4, 42.3]); for (const q of PINS) { const to = at(q); g.strokeStyle = 'rgba(168,40,34,0.55)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(...home); g.quadraticCurveTo((home[0] + to[0]) / 2, Math.min(home[1], to[1]) - 14, ...to); g.stroke(); dot(g, '#fff', ...to, 4.4); dot(g, '#2f6fb0', ...to, 3.3); }
    dot(g, '#fff', ...home, 8); dot(g, '#c8302b', ...home, 6.2);
  },
  /* On the hooks, those that are at home. */
  keys(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#6b452a'; g.fillRect(x, y, w, h); g.strokeStyle = '#4a2d1a'; g.lineWidth = 7; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7); g.fillStyle = '#e8d3a0'; write(g, 'ოთახები', x + w / 2, y + h * 0.14, h * 0.13, w - 60);
    for (let i = 0; i < 8; i += 1) {
      const [u, v] = [x + w * (0.15 + (i % 4) * 0.235), y + h * (0.31 + Math.floor(i / 4) * 0.36)]; dot(g, '#c9a24a', u, v, 4.5); g.fillStyle = '#e8d3a0'; write(g, String(i + 1), u - 21, v + 1, 19, 30); if (i === 2 || i === 5) continue;
      g.strokeStyle = '#cdd2d4'; g.lineWidth = 4; g.beginPath(); g.arc(u, v + 13, 8, 0, PI * 2); g.stroke(); line(g, '#cdd2d4', 4, [[u, v + 21], [u, v + 45], [u + 8, v + 45]]); line(g, '#cdd2d4', 4, [[u, v + 37], [u + 6, v + 37]]); g.fillStyle = '#c23b30'; g.beginPath(); g.moveTo(u + 9, v + 15); g.lineTo(u + 27, v + 25); g.lineTo(u + 21, v + 37); g.lineTo(u + 6, v + 23); g.fill();
    }
  },
  bath(g, c) { const { x, y, w, h } = c; g.fillStyle = '#eef2ef'; g.fillRect(x, y, w, h); g.strokeStyle = '#355c7d'; g.lineWidth = 5; g.strokeRect(x + 5, y + 5, w - 10, h - 10); g.fillStyle = '#355c7d'; write(g, 'აბანო', x + w / 2, y + h * 0.52, h * 0.5, w - 24); },
  /* The house itself, by somebody who was here for three weeks, and could not pay for the last one. */
  house(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#c9a24a'; g.fillRect(x, y, w, h); g.fillStyle = '#bcd6dd'; g.fillRect(x + 10, y + 10, w - 20, h * 0.5); g.fillStyle = '#8fae6a'; g.fillRect(x + 10, y + h * 0.62, w - 20, h * 0.38 - 10); g.fillStyle = '#7f9a74'; for (let i = 0; i < 6; i += 1) { g.beginPath(); g.ellipse(x + 20 + (i / 5) * (w - 40), y + h * 0.58, w * 0.12, h * 0.12, 0, 0, PI * 2); g.fill(); }
    const [a, b, W, H] = [x + w * 0.2, y + h * 0.36, w * 0.6, h * 0.42]; g.fillStyle = '#efe0bf'; g.fillRect(a, b, W, H); g.fillStyle = '#6a8596'; g.beginPath(); g.moveTo(a - 10, b); g.lineTo(a + W * 0.2, b - h * 0.16); g.lineTo(a + W * 0.8, b - h * 0.16); g.lineTo(a + W + 10, b); g.fill(); g.fillStyle = '#8a6a4a'; g.fillRect(a, b + H * 0.46, W, 5); for (let i = 0; i <= 6; i += 1) g.fillRect(a + (W * i) / 6 - 2, b, 4, H); g.fillStyle = '#4a5f6a'; for (let i = 0; i < 5; i += 1) for (const v of [0.12, 0.6]) g.fillRect(a + W * (0.07 + i * 0.185), b + H * v, W * 0.09, H * 0.24);
    g.fillStyle = '#e3d9bd'; g.fillRect(x + w * 0.42, y + h * 0.78, w * 0.12, h * 0.17); for (let i = 0; i < 18; i += 1) dot(g, i % 2 ? '#c8456a' : '#f2e6c0', x + 18 + noise(i * 3) * (w - 36), y + h * (0.8 + noise(i * 5) * 0.12), 3);
  },
  page(g, c) { const { x, y, w, h } = c; g.fillStyle = '#f5ecd4'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(90,60,30,0.25)'; g.fillRect(x + w / 2 - 3, y, 6, h); for (let i = 0; i < 9; i += 1) for (const s of [0, 1]) { const a = x + 10 + s * (w / 2); let u = a; while (u < a + w / 2 - 30) { const l = 6 + noise(u + i * 9) * 15; line(g, ['#33507a', '#4a3020', '#7a2a30'][(i + s) % 3], 1.6, [[u, y + 13 + i * 13], [u + l * 0.5, y + 10 + i * 13 + noise(u) * 5], [u + l, y + 13 + i * 13]]); u += l + 5; } } },
};

function guesthouse(kit, spec) {
  const { minX, maxX, back } = spec.room; const high = spec.tall; const door = spec.door.x;
  const p = pieces(kit); const { block, cylinder, solid } = p; const W = kit.parts.wall;
  const chair = (x, z, way) => { block('wood', [x - 0.2, x + 0.2], [0.42, 0.46], [z - 0.2, z + 0.2]); block('checkRed', [x - 0.18, x + 0.18], [0.46, 0.49], [z - 0.18, z + 0.18]); for (const a of [-0.17, 0.17]) for (const b of [-0.17, 0.17]) block('wood', [x + a - 0.018, x + a + 0.018], [0, b * way < 0 ? 0.94 : 0.42], [z + b - 0.018, z + b + 0.018]); for (const y of [0.62, 0.8]) block('wood', [x - 0.17, x + 0.17], [y, y + 0.09], [z - way * 0.17 - 0.012, z - way * 0.17 + 0.012]); };
  const T = 0.06; const [L, R, BATH] = [-1.4, 2.62, -4.7]; // two walls across it, and what is behind the third
  /** A wall from front to back, papered on both of its sides. */
  const across = (x, z0, z1, y0 = 0, y1 = high) => { W.push(wallQuad(x - T, z0, x - T, z1, y0, y1, 0, high), wallQuad(x + T, z1, x + T, z0, y0, y1, 0, high)); };

  // The hall in the middle, and behind it the bath, which has a door, and that is all of it that there is to be seen.
  W.push(wallQuad(L, BATH, R, BATH, 0, high, 0, high)); block('cut', [L - T, R + T], [high, high + 0.03], [back, BATH]);
  across(L, back, -4.05); block('cut', [L - T, L + T], [high, high + 0.03], [BATH, -4.05]); block('wood', [L - T - 0.015, L + T + 0.015], [0, high], [-4.08, -4.03]); solid('wall', [L - T, L + T], [back, -4.03], high);
  const [d0, d1] = [-2.42, -1.48]; across(R, back, d0); across(R, d0, d1, 2.02); across(R, d1, FRONT); block('cut', [R - T, R + T], [high, high + 0.03], [BATH, FRONT]); block('cut', [R - T, R + T], [0.5, high], [FRONT - 0.01, 0]);
  for (const z of [d0, d1]) block('wood', [R - T - 0.02, R + T + 0.02], [0, 2.08], [z - 0.04, z + 0.04]); block('wood', [R - T - 0.02, R + T + 0.02], [2.02, 2.1], [d0 - 0.04, d1 + 0.04]); solid('wall', [R - T, R + T], [back, d0], high); solid('wall', [R - T, R + T], [d1, FRONT], high); solid('bath', [L, R], [back, BATH], high);
  // Its door stands open, against the wall.
  block('cream', [R + T + 0.02, R + T + 0.06], [0.02, 2.0], [d0 - 0.88, d0 - 0.03]); for (const [a, b] of [[0.16, 0.94], [1.08, 1.86]]) block('linen', [R + T + 0.06, R + T + 0.072], [a, b], [d0 - 0.77, d0 - 0.14]); p.ball('brass', 0.03, R + T + 0.09, 1.0, d0 - 0.8, [1, 1, 1], 0, 1); solid('leaf', [R + T, R + T + 0.09], [d0 - 0.88, d0], 2);
  // The one to the bath, with towels by it.
  block('wood', [-1.24, -0.36], [0, 2.08], [BATH, BATH + 0.03]); block('sky', [-1.18, -0.42], [0.02, 2.02], [BATH + 0.03, BATH + 0.05]); for (const [a, b] of [[0.16, 0.94], [1.08, 1.88]]) block('skyPale', [-1.06, -0.54], [a, b], [BATH + 0.05, BATH + 0.062]); p.ball('brass', 0.032, -0.5, 1.02, BATH + 0.09, [1, 1, 1], 0, 1); p.sign('bath', 0.42, 0.17, -0.8, 2.22, BATH + 0.03, 0, 'chinaBlue');
  p.lying('brass', 0.013, 0.46, 0.02, 1.36, BATH + 0.09, 'x', 7); for (const [i, ink] of ['white', 'sky', 'rose'].entries()) block(ink, [-0.19 + i * 0.15, -0.06 + i * 0.15], [0.82 + (i % 2) * 0.1, 1.38], [BATH + 0.075, BATH + 0.11]);

  // Where one says who one is; and behind it the keys.
  const [cx, cz] = [[0.5, 2.3], [-3.42, -2.92]];
  block('walnutBrown', cx, [0, 1.0], [cz[0] + 0.03, cz[1] - 0.03]); for (let i = 0; i < 3; i += 1) block('wood', [cx[0] + 0.09 + i * 0.57, cx[0] + 0.57 + i * 0.57], [0.14, 0.88], [cz[1] - 0.03, cz[1] - 0.016]); block('woodDark', [cx[0] - 0.04, cx[1] + 0.04], [1.0, 1.05], [cz[0] - 0.01, cz[1] + 0.05]); p.gate([cx[1], R - T], -3.17, 'walnutBrown'); solid('desk', [cx[0] - 0.03, R - T], [cz[0], cz[1] + 0.04], 1.05); solid('behind-counter', [cx[0], R - T], [BATH, cz[0]], 1.1);
  p.sign('keys', 1.16, 0.72, 1.42, 1.72, BATH + 0.03, 0, 'woodDark'); cylinder('brassDark', 0.05, 0.055, 0.012, 0.8, 1.05, -3.08, 14); p.ball('brass', 0.044, 0.8, 1.06, -3.08, [1, 0.85, 1], 0, 1); p.ball('brass', 0.009, 0.8, 1.105, -3.08, [1, 1, 1], 0, 0); // to be rung, once
  block('wine', [1.18, 1.56], [1.05, 1.08], [-3.29, -3.03]); block('paper', [1.2, 1.54], [1.08, 1.085], [-3.27, -3.05]); cylinder('china', 0.055, 0.04, 0.17, 2.06, 1.05, -3.16, 12); for (let i = 0; i < 8; i += 1) { const t = i * 2.4; block('herb', [2.06 + Math.cos(t) * 0.035 - 0.004, 2.06 + Math.cos(t) * 0.035 + 0.004], [1.2, 1.37], [-3.16 + Math.sin(t) * 0.035 - 0.004, -3.16 + Math.sin(t) * 0.035 + 0.004]); p.ball(['roseDark', 'yellow', 'cream'][i % 3], 0.04, 2.06 + Math.cos(t) * 0.075, 1.4 + (i % 3) * 0.035, -3.16 + Math.sin(t) * 0.075, [1, 0.8, 1], t, 0); }
  cylinder('brass', 0.02, 0.075, 0.05, 0.62, 1.05, -3.27, 12); cylinder('brass', 0.01, 0.01, 0.26, 0.62, 1.08, -3.27, 8); cylinder('linen', 0.06, 0.115, 0.13, 0.62, 1.3, -3.27, 14, true); kit.bulb(0.62, 1.34, -3.27, 0.03);
  p.top('rug', 1.9, 1.15, door, 0, -1.55, 0.012, 'wine'); p.sign('house', 0.62, 0.48, -0.08, 1.92, BATH + 0.03, 0, 'goldLeaf');
  // Coats, and what does not fit under a bed.
  cylinder('woodDark', 0.025, 0.03, 1.72, 2.3, 0, -0.62, 8); cylinder('woodDark', 0.19, 0.21, 0.03, 2.3, 0, -0.62, 12); for (let i = 0; i < 5; i += 1) { const t = i * 1.257; block('woodDark', [2.3 + Math.cos(t) * 0.08 - 0.02, 2.3 + Math.cos(t) * 0.08 + 0.02], [1.6, 1.68], [-0.62 + Math.sin(t) * 0.08 - 0.02, -0.62 + Math.sin(t) * 0.08 + 0.02]); } p.add(new THREE.CylinderGeometry(0.06, 0.16, 0.8, 9).scale(1, 1, 0.6).translate(2.2, 1.2, -0.58), 'olive'); p.add(new THREE.CylinderGeometry(0.05, 0.13, 0.66, 9).scale(1, 1, 0.6).translate(2.38, 1.26, -0.7), 'checkRed'); solid('coats', [2.08, 2.5], [-0.84, FRONT], 1.7);
  block('walnutBrown', [0.1, 0.62], [0.02, 0.44], [-0.5, -0.28]); for (const x of [0.2, 0.5]) block('sand', [x - 0.02, x + 0.02], [0.02, 0.445], [-0.505, -0.275]); block('teal', [-0.3, 0.02], [0.02, 0.62], [-0.52, -0.26]); for (const y of [0.2, 0.42]) block('tealPale', [-0.305, 0.025], [y, y + 0.02], [-0.525, -0.255]); block('steelDark', [-0.2, -0.08], [0.62, 0.8], [-0.4, -0.38]); solid('luggage', [-0.33, 0.65], [-0.55, FRONT], 0.7);
  // The book: whoever goes writes in it, and whoever comes reads it.
  cylinder('woodDark', 0.03, 0.04, 0.9, -1.05, 0, -0.62, 10); cylinder('woodDark', 0.17, 0.2, 0.03, -1.05, 0, -0.62, 14); kit.parts.atlas.push(topLabelled(0.52, 0.04, 0.36, kit.A.uv.page, kit.sw('wine')).rotateX(0.24).translate(-1.05, 0.95, -0.62)); solid('book', [-1.32, -0.78], [-0.82, -0.42], 1);

  // Where they all sit at one table, whether they know each other or not.
  const [tx, tz] = [[-4.75, -2.25], [-3.95, -3.08]];
  block('walnutBrown', tx, [0.72, 0.76], tz); p.legs('walnutBrown', tx, 0.72, tz, 0.04); block('linen', [tx[0] - 0.02, tx[1] + 0.02], [0.76, 0.766], [tz[0] - 0.02, tz[1] + 0.02]); for (const z of tz) block('lace', [tx[0] - 0.02, tx[1] + 0.02], [0.6, 0.766], [z + (z < -3.5 ? -0.026 : 0.02), z + (z < -3.5 ? -0.02 : 0.026)]); block('checkRed', [tx[0] - 0.02, tx[1] + 0.02], [0.767, 0.769], [-3.66, -3.37]);
  const seats = [-4.25, -3.5, -2.75]; for (const x of seats) { chair(x, tz[0] - 0.36, 1); chair(x, tz[1] + 0.36, -1); for (const z of [tz[0] + 0.17, tz[1] - 0.17]) { p.plate(x, 0.766, z, 0.12); p.glass(x + 0.19, 0.766, z + (z < -3.5 ? 0.04 : -0.04), 'honey'); } }
  solid('table', [tx[0], tx[1]], [tz[0] - 0.55, tz[1] + 0.55], 0.9);
  for (let i = 0; i < 6; i += 1) p.ball(i % 3 ? 'gold' : 'goldDark', 0.055, -3.9 + (i % 3) * 0.085, 0.81 + Math.floor(i / 3) * 0.05, -3.51 + (i % 2) * 0.04, [1.3, 0.65, 0.9], i, 1); cylinder('wicker', 0.17, 0.13, 0.07, -3.81, 0.766, -3.51, 14, true); p.jug(-3.32, 0.768, -3.54, 1.25, 'china'); p.jar(-3.1, 0.768, -3.48, 'jamRed', 'gingham', 0.9); p.jar(-2.98, 0.768, -3.55, 'honey', 'gingham', 0.9); cylinder('china', 0.1, 0.08, 0.03, -2.6, 0.768, -3.52, 14); for (let i = 0; i < 5; i += 1) p.ball(i % 2 ? 'cream' : 'clayPale', 0.028, -2.6 + Math.cos(i * 1.26) * 0.045, 0.815, -3.52 + Math.sin(i * 1.26) * 0.045, [1, 1.25, 1], 0, 1); cylinder('china', 0.11, 0.09, 0.025, -4.45, 0.768, -3.52, 14); for (let i = 0; i < 4; i += 1) block('cheese', [-4.52 + i * 0.035, -4.495 + i * 0.035], [0.79, 0.84], [-3.56, -3.47]);
  // The long cupboard, the thing that hums on it, and the garden behind it.
  block('walnutBrown', [-5.35, -3.05], [0.08, 0.86], [back, back + 0.46]); for (let i = 0; i < 4; i += 1) { block('wood', [-5.3 + i * 0.57, -4.79 + i * 0.57], [0.16, 0.8], [back + 0.46, back + 0.474]); p.ball('brass', 0.02, -4.86 + i * 0.57 - (i % 2) * 0.37, 0.5, back + 0.49, [1, 1, 1], 0, 0); } block('woodDark', [-5.39, -3.01], [0.86, 0.9], [back, back + 0.5]); solid('cupboard', [-5.4, -3.0], [back, back + 0.5], 1.2);
  cylinder('brass', 0.07, 0.09, 0.05, -3.38, 0.9, back + 0.25, 14); cylinder('brass', 0.13, 0.08, 0.13, -3.38, 0.95, back + 0.25, 16); cylinder('brass', 0.12, 0.13, 0.17, -3.38, 1.08, back + 0.25, 16); p.ball('brass', 0.12, -3.38, 1.25, back + 0.25, [1, 0.4, 1], 0, 1); cylinder('china', 0.05, 0.065, 0.09, -3.38, 1.29, back + 0.25, 12); for (const e of [-1, 1]) block('brassDark', [-3.38 + e * 0.15 - 0.012, -3.38 + e * 0.15 + 0.012], [1.1, 1.2], [back + 0.24, back + 0.26]); p.ball('brassDark', 0.02, -3.38, 1.0, back + 0.4, [0.7, 0.7, 1.6], 0, 0); // a samovar
  for (let k = 0; k < 7; k += 1) p.plate(-5.1, 0.9 + k * 0.016, back + 0.26, 0.13); for (let i = 0; i < 6; i += 1) p.glass(-4.8 + (i % 3) * 0.09, 0.9, back + 0.18 + Math.floor(i / 3) * 0.1); for (let i = 0; i < 4; i += 1) p.jar(-4.36 + i * 0.13, 0.9, back + 0.2 + (i % 2) * 0.06, ['jamRed', 'marmalade', 'pickle', 'grape'][i], 'gingham', 1.1); kit.basket(-3.76, 0.9, back + 0.25, 0.14, 'apple');
  const panes = [[[-4.95, -3.55], [1.3, 2.1]], [[3.62, 4.86], [1.36, 2.12]]];
  lookOut(p, ...panes[0], back, ['rose', 'roseDark']); p.sign('world', 1.16, 0.78, -2.2, 1.62, back + 0.03, 0, 'woodDark');
  // A clock as tall as whoever winds it, and pictures of people whom only Tamriko knows.
  block('walnutBrown', [minX, minX + 0.3], [0, 1.95], [-3.86, -3.4]); block('woodDark', [minX, minX + 0.33], [1.95, 2.03], [-3.89, -3.37]); block('black', [minX + 0.3, minX + 0.306], [0.42, 1.36], [-3.75, -3.51]); p.sign('clock', 0.3, 0.3, minX + 0.32, 1.68, -3.63, PI / 2, 'walnutBrown'); block('brass', [minX + 0.306, minX + 0.312], [0.62, 1.28], [-3.638, -3.622]); p.ball('brass', 0.06, minX + 0.31, 0.62, -3.63, [0.25, 1, 1], 0, 1); solid('clock', [minX, minX + 0.34], [-3.9, -3.36], 2);
  p.sign('photo:family', 0.56, 0.41, minX + 0.03, 1.74, -2.72, PI / 2); p.sign('photo:hills', 0.46, 0.34, minX + 0.03, 1.66, -5.05, PI / 2);
  // And by the window to the street, for afterwards.
  const [ax, az] = [-4.86, -1.12]; const arm = (colour, a, y, b) => { const g = new THREE.BoxGeometry(a[1] - a[0], y[1] - y[0], b[1] - b[0]).translate((a[0] + a[1]) / 2, (y[0] + y[1]) / 2, (b[0] + b[1]) / 2).rotateY(0.62).translate(ax, 0, az); p.add(g, colour); }; arm('green', [-0.36, 0.36], [0.12, 0.42], [-0.34, 0.34]); arm('green', [-0.36, 0.36], [0.42, 1.0], [-0.42, -0.26]); for (const e of [-1, 1]) arm('greenDark', e < 0 ? [-0.46, -0.32] : [0.32, 0.46], [0.12, 0.62], [-0.4, 0.34]); arm('linen', [-0.16, 0.16], [0.72, 0.95], [-0.26, -0.24]); solid('armchair', [ax - 0.52, ax + 0.5], [az - 0.5, az + 0.52], 0.9);
  cylinder('walnutBrown', 0.24, 0.24, 0.03, -4.0, 0.5, -0.62, 16); cylinder('walnutBrown', 0.03, 0.05, 0.5, -4.0, 0, -0.62, 8); cylinder('walnutBrown', 0.14, 0.16, 0.03, -4.0, 0, -0.62, 12); for (const [i, ink] of ['chinaBlue', 'paper', 'tomato'].entries()) block(ink, [-4.12 + i * 0.01, -3.92 + i * 0.01], [0.53 + i * 0.014, 0.543 + i * 0.014], [-0.74, -0.6]); p.glass(-3.88, 0.53, -0.5, 'honey'); solid('side-table', [-4.24, -3.76], [-0.86, -0.38], 0.6);
  cylinder('brassDark', 0.13, 0.15, 0.03, -5.35, 0, -0.42, 12); cylinder('brass', 0.013, 0.013, 1.5, -5.35, 0.03, -0.42, 8); cylinder('linen', 0.1, 0.2, 0.22, -5.35, 1.44, -0.42, 16, true); kit.bulb(-5.35, 1.54, -0.42, 0.045); p.plant(-2.05, 0, -0.42, 1.25, 'pinkIcing'); solid('plant', [-2.28, -1.82], [-0.66, FRONT], 1); p.top('rug2', 2.0, 1.2, -4.0, 0, -1.5, 0.012, 'chinaBlue');

  // The room, with everything there has to be in one.
  const [bx, bz] = [[3.46, 5.02], [back + 0.06, back + 2.12]]; const m = (bx[0] + bx[1]) / 2;
  block('walnutBrown', bx, [0.1, 0.34], bz); block('walnutBrown', [bx[0] - 0.05, bx[1] + 0.05], [0, 1.14], [bz[0] - 0.05, bz[0] + 0.02]); block('wood', [bx[0] + 0.06, bx[1] - 0.06], [0.6, 1.06], [bz[0] + 0.02, bz[0] + 0.035]); block('walnutBrown', [bx[0] - 0.05, bx[1] + 0.05], [0, 0.58], [bz[1] - 0.02, bz[1] + 0.05]); block('white', [bx[0] + 0.02, bx[1] - 0.02], [0.34, 0.56], [bz[0] + 0.03, bz[1] - 0.04]);
  // A cover that took a winter, turned back for whoever it is for tonight.
  for (let i = 0; i < 6; i += 1) for (let k = 0; k < 5; k += 1) block([['rose', 'linen', 'sky'], ['cream', 'roseDark', 'mint']][k % 2][(i + k) % 3], [bx[0] + 0.0 + i * 0.26, bx[0] + 0.26 + i * 0.26], [0.555, 0.598 + ((i + k) % 2) * 0.006], [bz[0] + 0.76 + k * 0.252, bz[0] + 1.012 + k * 0.252]); for (const e of [0, 1]) block('linen', e ? [bx[1] - 0.012, bx[1] + 0.022] : [bx[0] - 0.022, bx[0] + 0.012], [0.3, 0.594], [bz[0] + 0.78, bz[1] - 0.08]); block('white', [bx[0], bx[1]], [0.56, 0.612], [bz[0] + 0.6, bz[0] + 0.8]);
  for (const e of [-1, 1]) p.add(new THREE.IcosahedronGeometry(0.2, 2).scale(1.62, 0.46, 0.98).translate(m + e * 0.37, 0.63, bz[0] + 0.32), 'white'); block('sky', [m - 0.17, m + 0.17], [0.6, 0.64], [bz[1] - 0.52, bz[1] - 0.28]); block('white', [m - 0.13, m + 0.13], [0.64, 0.67], [bz[1] - 0.5, bz[1] - 0.3]); block('chocolate', [m - 0.03, m + 0.03], [0.67, 0.685], [bz[1] - 0.42, bz[1] - 0.38]); solid('bed', [bx[0] - 0.06, bx[1] + 0.06], [back, bz[1] + 0.05], 0.7);
  for (const x of [3.12, 5.32]) { block('walnutBrown', [x - 0.2, x + 0.2], [0, 0.56], [back + 0.04, back + 0.42]); block('wood', [x - 0.16, x + 0.16], [0.3, 0.5], [back + 0.42, back + 0.43]); p.ball('brass', 0.016, x, 0.4, back + 0.44, [1, 1, 1], 0, 0); cylinder('china', 0.05, 0.07, 0.17, x, 0.56, back + 0.2, 12); cylinder('linen', 0.07, 0.14, 0.15, x, 0.74, back + 0.2, 14, true); kit.bulb(x, 0.79, back + 0.2, 0.032); } solid('night-table', [2.9, 3.34], [back, back + 0.45], 0.6); solid('night-table', [5.1, 5.54], [back, back + 0.45], 0.6);
  lookOut(p, ...panes[1], back, ['skyPale', 'sky']);
  block('walnutBrown', [maxX - 0.56, maxX], [0.06, 2.02], [-3.62, -2.36]); for (const [a, b] of [[-3.58, -3.01], [-2.97, -2.4]]) block('wood', [maxX - 0.574, maxX - 0.56], [0.14, 1.94], [a, b]); block('woodDark', [maxX - 0.6, maxX], [2.02, 2.1], [-3.66, -2.32]); for (const z of [-3.05, -2.93]) p.ball('brass', 0.02, maxX - 0.59, 1.05, z, [1, 1, 1], 0, 0); solid('wardrobe', [maxX - 0.6, maxX], [-3.66, -2.32], 2);
  block('walnutBrown', [R + T, R + T + 0.42], [0, 0.8], [-4.62, -3.72]); for (const y of [0.1, 0.34, 0.57]) block('wood', [R + T + 0.42, R + T + 0.434], [y, y + 0.2], [-4.57, -3.77]); block('marble', [R + T, R + T + 0.45], [0.8, 0.83], [-4.65, -3.69]); cylinder('china', 0.16, 0.1, 0.09, R + T + 0.22, 0.83, -4.32, 18); p.jug(R + T + 0.2, 0.83, -3.95, 1.4, 'china'); solid('washstand', [R + T, R + T + 0.46], [-4.65, -3.69], 0.9);
  block('goldLeaf', [R + T, R + T + 0.025], [1.12, 1.86], [-4.46, -3.88]); block('glass', [R + T + 0.025, R + T + 0.03], [1.17, 1.81], [-4.41, -3.93]);
  p.top('rug3', 1.7, 1.05, m - 0.1, 0, -3.45, 0.012, 'olive'); for (const x of [m - 0.3, m - 0.17]) block('checkRed', [x - 0.05, x + 0.05], [0.012, 0.06], [-3.98, -3.74]); chair(4.9, -1.15, 1); block('linen', [4.72, 5.08], [0.49, 0.55], [-1.32, -1.02]); solid('chair', [4.68, 5.12], [-1.38, -0.93], 0.9); p.sign('photo:street', 0.6, 0.44, maxX - 0.03, 1.66, -1.4, -PI / 2);
  p.plant(3.0, 0, -0.44, 1.1, 'lemonIcing'); solid('plant', [2.78, 3.22], [-0.66, FRONT], 1);

  p.lamp(0.6, 2.2, -1.9, 'linen'); p.lamp(-3.5, 1.98, -3.51, 'rose'); p.lamp(3.2, 2.24, -1.65, 'linen');
  const eats = (x, side, more) => ({ at: [x, side < 0 ? tz[0] - 0.36 : tz[1] + 0.36], yaw: side < 0 ? 0 : PI, does: 'sit', seat: 0.49, talks: 0.35, ...more }); const [early, late] = [{ from: 7.25, to: 10.5 }, { from: 18, to: 21.5 }];
  return {
    keeper: { x: 1.36, z: -3.94, figure: 'female', who: { figure: 'nana', tall: 1.61, build: 1.14 }, look: { shirt: 0xb35a4a, apron: 0xf2ead8, trousers: 0x3a3440, hair: 0x4a2c1e } },
    guests: [
      eats(-4.25, -1, { sort: 'man', style: { figure: 'levan', top: 0xc9742e, bottom: 0x4a4a3f, hair: 0xb98a4a, beard: true }, ...early }), eats(-3.5, -1, { sort: 'woman', style: { figure: 'eka', top: 0x2f7f7a, bottom: 0x4a463f, hair: 0x7a4a26 }, ...early }), eats(-2.75, 1, { sort: 'papa', style: { figure: 'papa', top: 0x4a5a70, bottom: 0x33333a, hair: 0xd2cec6 }, ...early }),
      eats(-3.5, -1, { sort: 'papa', style: { figure: 'papa', top: 0x4a5a70, bottom: 0x33333a, hair: 0xd2cec6 }, ...late }), eats(-2.75, -1, { sort: 'woman', style: { figure: 'ana', top: 0x6a3f6a, bottom: 0x2f2c38, hair: 0x2a1a14 }, ...late }), eats(-4.25, 1, { sort: 'man', style: { figure: 'gio', top: 0x3f6a86, bottom: 0x3a3630, hair: 0x33241a }, ...late }),
      { at: [ax, az], yaw: 0.62, does: 'sit', seat: 0.44, talks: 2, sort: 'papa', style: { figure: 'papa', top: 0x4a5a70, bottom: 0x33333a, hair: 0xd2cec6 }, from: 13, to: 17.75 },
    ],
    lamps: [...p.lamps, [5.32, 1.0, back + 0.5]], lampPower: 0.72, lampColour: 0xffd9a6, counter: { x: 1.36, z: -2.4 }, counterZone: { x: [0.45, 2.3], z: [-2.9, -2.05] },
    looks: [{ id: 'book', name: 'the guest book', at: [-1.05, 1.0, -0.62], from: [-1.05, -1.2], wide: 0.75 }, { id: 'world', name: 'the map with the pins', at: [-2.2, 1.6, back + 0.05], from: [-2.2, -5.55], wide: 0.85 }],
    rest: { at: [m - 0.1, -3.62], yaw: 0 }, moves: nightfall(panes, back + 0.03),
    greeting: (hour) => (hour < 11 && hour >= 5 ? `🛏️ “${hello(hour)}! Come in, there is a place at the table, and there is always one more egg.”` : hour >= 20 || hour < 5 ? `🛏️ “${hello(hour)}. It is made up already. You look like somebody who has earned it.”` : `🛏️ “${hello(hour)}! The rooms are being aired. The bath is hot, the bath is always hot.”`),
  };
}

/** For khonirooms.js, which has the list. */
export const WAYS = {
  station: {
    design: office, deep: 3.44, underfoot: 'tile', wall: oilPaint, floor: terrazzo, colours: { paint: '#e7dcc3', trim: '#4f6b84' },
    cells: [
      board('გასვლა', 'and they do leave', [['ქუთაისი', 'every 40 minutes'], ['წყალტუბო', 'every hour'], ['მარტვილი', 'every hour and a half'], ['სამტრედია', 'every two hours'], ['თბილისი', 'twice a day']], '#20362c', '#f7f3e3', '#f2d777'),
      { kind: 'lines', w: 480, h: 322 }, { kind: 'poster', w: 170, h: 236 }, { ...label('lost', 'დაკარგული ნივთები', '#f2e6c4', '#7a3a2a'), w: 208, h: 62 },
    ],
    draw: OFFICE_DRAWS, more: { tealPale: '#5fa39c', wine: '#6e1c26' },
  },
  guesthouse: {
    design: guesthouse, deep: 6.3, half: 5.6, tall: 2.5, underfoot: 'wood', floor: () => parquet('#b08455', 'rgba(70,42,18,0.5)'),
    colours: { wall: '#f1e3c6', dado: '#d9cfae', rail: '#8a6a45', pattern: 'floral', bloom: '#c98a7a', bloom2: '#d8b266', leaf: '#93a378', paint: '#e4d3ae', trim: '#e9dfc6' },
    cells: [
      { kind: 'world', w: 352, h: 236 }, { kind: 'keys', w: 300, h: 186 }, { kind: 'bath', w: 128, h: 52 }, { kind: 'house', w: 176, h: 136 }, { kind: 'page', w: 184, h: 128 }, photo('family'), photo('hills'), photo('street'),
      { kind: 'rug', w: 288, h: 174, arg: ['#8f2f35', '#e3c98f', '#2f3a52'] }, { kind: 'rug', key: 'rug2', w: 256, h: 154, arg: ['#35566f', '#e8dcc0', '#7a2f38'] }, { kind: 'rug', key: 'rug3', w: 256, h: 158, arg: ['#6f7a4a', '#efe2bf', '#8a4a30'] },
    ],
    draw: GUEST_DRAWS, more: { wine: '#6e1c26', skyPale: '#c9dde6', goldLeaf: '#d1a63f', tealPale: '#5fa39c' },
  },
};
