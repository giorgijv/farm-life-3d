/* khonipublic.js — what is behind the doors that belong to everybody: the two schools, the
 * hospital, the police, and the shop at the petrol station.
 *
 * Rooms as the others in Khoni are (khonirooms.js has the list of them all), in the same
 * frame and out of the same kit; the houses round them are in landmarks.js. What there is
 * to be had is in counters.js, and what comes of it in deeds.js. None of them is what it
 * really looks like in there: nobody has been in to see, and it is nobody's business.
 */
import * as THREE from 'three';
import { hello, noise } from './interiors.js';
import { PI, FRONT, SERIF, board, canvasOf, label, pieces, write } from './roomkit.js';
import { mural, parquet } from './khonitown.js';
import { darkness, household } from './homekit.js';

const TAU = PI * 2;
const line = (g, ink, thick, points) => { g.strokeStyle = ink; g.lineWidth = thick; g.lineJoin = g.lineCap = 'round'; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const dot = (g, ink, x, y, r, ry = r) => { g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU); g.fill(); };

/* -------------------------------------------------------------------- */
/* What they are painted with, and what one walks on                     */
/* -------------------------------------------------------------------- */

/** One colour as far up as hands reach, a line, and another over it. */
const halfway = (low, line2, high, at = 1.3) => () => mural(1.2, 3.4, (g, w, h) => {
  g.fillStyle = high; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i += 1) dot(g, i % 2 ? 'rgba(255,255,255,0.13)' : 'rgba(70,70,60,0.03)', noise(i * 3.7) * w, at + 0.1 + noise(i * 5.9) * 1.8, 0.05 + noise(i) * 0.12, 0.03 + noise(i * 2) * 0.05);
  g.fillStyle = low; g.fillRect(0, 0, w, at); for (let i = 0; i < 22; i += 1) dot(g, i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(20,40,50,0.04)', noise(i * 2.3) * w, 0.15 + noise(i * 4.1) * (at - 0.2), 0.1 + noise(i) * 0.13, 0.05 + noise(i * 3) * 0.08);
  g.fillStyle = line2; g.fillRect(0, at - 0.02, w, 0.04); g.fillRect(0, 0, w, 0.11);
});
/** Squares of something that can be wiped, with a fleck in it. */
const wiped = (a, b, fleck) => () => {
  const [c, g] = canvasOf(256, 256);
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * 128, y * 128, 128, 128); }
  for (let i = 0; i < 500; i += 1) { g.fillStyle = fleck[i % fleck.length]; g.fillRect(noise(i * 1.3) * 254, noise(i * 2.7 + 3) * 254, 1 + noise(i) * 2.4, 1 + noise(i * 5) * 1.6); }
  g.strokeStyle = 'rgba(40,44,46,0.22)'; g.lineWidth = 1.5; g.strokeRect(0.7, 0.7, 127, 127); g.strokeRect(128.7, 0.7, 127, 127); g.strokeRect(0.7, 128.7, 127, 127); g.strokeRect(128.7, 128.7, 127, 127); return c;
};

/* -------------------------------------------------------------------- */
/* What is written, and what is drawn                                    */
/* -------------------------------------------------------------------- */

const LETTERS = [...'აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ'];
const DRAWS = {
  /* The third lesson. The sum is right; who drew the cow has not owned up. */
  slate(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#23463a'; g.fillRect(x, y, w, h); for (let i = 0; i < 16; i += 1) { g.save(); g.translate(x + noise(i * 3) * w, y + noise(i * 5) * h); g.rotate(noise(i) * 0.6 - 0.3); dot(g, 'rgba(230,240,232,0.05)', 0, 0, 60 + noise(i * 2) * 60, 14); g.restore(); }
    const CHALK = '#f1f3ea'; g.fillStyle = CHALK; write(g, 'ხონი', x + w * 0.24, y + h * 0.2, h * 0.17, w * 0.4, { family: SERIF, weight: 'italic' }); line(g, 'rgba(241,243,234,0.7)', 2.5, [[x + w * 0.1, y + h * 0.31], [x + w * 0.38, y + h * 0.305]]);
    ['37 × 4 =', '30 × 4 = 120', '7 × 4 =   28', '= 148'].forEach((t, i) => { g.fillStyle = i === 3 ? '#f6d976' : CHALK; write(g, t, x + w * 0.08, y + h * (0.44 + i * 0.135), h * 0.105, w * 0.4, { family: SERIF, weight: 'normal', align: 'left' }); });
    // It has five legs, or a tail that has slipped.
    const [a, b] = [x + w * 0.7, y + h * 0.52]; line(g, CHALK, 3, [[a - 62, b - 18], [a + 44, b - 22], [a + 50, b + 20], [a - 60, b + 22], [a - 62, b - 18]]); for (const u of [-50, -30, 18, 40]) line(g, CHALK, 3, [[a + u, b + 20], [a + u - 2, b + 58]]); line(g, CHALK, 3, [[a - 62, b - 12], [a - 78, b + 26]]);
    line(g, CHALK, 3, [[a + 46, b - 20], [a + 78, b - 38], [a + 96, b - 20], [a + 80, b - 6], [a + 50, b + 2]]); line(g, CHALK, 3, [[a + 76, b - 38], [a + 70, b - 56]]); line(g, CHALK, 3, [[a + 84, b - 34], [a + 92, b - 52]]); dot(g, CHALK, a + 80, b - 24, 3); dot(g, 'rgba(241,243,234,0.6)', a - 20, b, 15, 10); dot(g, 'rgba(241,243,234,0.6)', a + 20, b - 6, 10, 8);
    g.fillStyle = '#f0a9b4'; write(g, 'მუ!', a + 112, b - 62, h * 0.12, 90, { family: SERIF });
  },
  /** All thirty-three of them. */
  alphabet(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#fbf5e2'; g.fillRect(x, y, w, h); g.strokeStyle = '#b8863a'; g.lineWidth = 7; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
    const [n, m] = [11, 3]; const [cw, ch] = [(w - 32) / n, (h - 32) / m]; const inks = ['#c8392f', '#2f6fb0', '#2f7d4a', '#c9801e', '#7a4a86'];
    LETTERS.forEach((t, i) => { const [a, b] = [x + 16 + (i % n) * cw, y + 16 + Math.floor(i / n) * ch]; g.fillStyle = i % 2 ? '#f2e7c6' : '#fffdf5'; g.fillRect(a + 1.5, b + 1.5, cw - 3, ch - 3); g.fillStyle = inks[(i * 2 + Math.floor(i / n)) % 5]; write(g, t, a + cw / 2, b + ch * 0.5, ch * 0.62, cw - 4); });
  },
  /* What one brings home from school. */
  drawing(g, c, spec, i) {
    const { x, y, w, h } = c; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = ['#eaf4fb', '#fdf3d8', '#e6f1e2', '#f7e6ea'][i]; g.fillRect(x, y, w, h);
    dot(g, '#f6c92f', x + w * 0.84, y + h * 0.2, h * 0.12); for (let k = 0; k < 8; k += 1) line(g, '#f6c92f', 3, [[x + w * 0.84 + Math.cos(k * 0.785) * h * 0.16, y + h * 0.2 + Math.sin(k * 0.785) * h * 0.16], [x + w * 0.84 + Math.cos(k * 0.785) * h * 0.24, y + h * 0.2 + Math.sin(k * 0.785) * h * 0.24]]);
    g.fillStyle = '#6fae4e'; g.fillRect(x, y + h * 0.76, w, h * 0.24);
    if (i === 0) { g.fillStyle = '#e08a5a'; g.fillRect(x + w * 0.16, y + h * 0.44, w * 0.36, h * 0.36); g.fillStyle = '#b23a32'; g.beginPath(); g.moveTo(x + w * 0.1, y + h * 0.46); g.lineTo(x + w * 0.34, y + h * 0.16); g.lineTo(x + w * 0.58, y + h * 0.46); g.fill(); g.fillStyle = '#5a3a24'; g.fillRect(x + w * 0.3, y + h * 0.58, w * 0.09, h * 0.22); }
    if (i === 1) { dot(g, '#7a4a2c', x + w * 0.4, y + h * 0.58, w * 0.2, h * 0.14); dot(g, '#7a4a2c', x + w * 0.62, y + h * 0.44, w * 0.08, h * 0.09); for (const u of [0.26, 0.34, 0.46, 0.54]) line(g, '#7a4a2c', 6, [[x + w * u, y + h * 0.66], [x + w * u, y + h * 0.84]]); }
    if (i === 2) { for (const [u, s, ink] of [[0.24, 1, '#c8392f'], [0.42, 0.95, '#2f6fb0'], [0.58, 0.6, '#c9801e']]) { dot(g, '#efc39a', x + w * u, y + h * (0.8 - 0.44 * s), h * 0.075 * s); line(g, ink, 13 * s, [[x + w * u, y + h * (0.8 - 0.3 * s)], [x + w * u, y + h * (0.8 - 0.16 * s)]]); for (const e of [-1, 1]) { line(g, '#3a3a44', 4, [[x + w * u, y + h * (0.8 - 0.14 * s)], [x + w * (u + e * 0.03), y + h * 0.82]]); line(g, '#efc39a', 4, [[x + w * u, y + h * (0.8 - 0.3 * s)], [x + w * (u + e * 0.075), y + h * (0.8 - 0.22 * s)]]); } } }
    if (i === 3) for (let k = 0; k < 5; k += 1) { const u = x + w * (0.12 + k * 0.17); line(g, '#3f8a3a', 4, [[u, y + h * 0.84], [u + 3, y + h * 0.52]]); for (let q = 0; q < 6; q += 1) dot(g, ['#c8392f', '#d9669a', '#e8a23a'][k % 3], u + 3 + Math.cos(q * 1.05) * 8, y + h * 0.48 + Math.sin(q * 1.05) * 8, 5.5); dot(g, '#f6e27a', u + 3, y + h * 0.48, 5); }
    g.restore();
  },
  /** Who is winning. Nobody has put it back since. */
  score(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#1f3f5c'; g.fillRect(x, y, w, h); g.strokeStyle = '#f2ead2'; g.lineWidth = 4; g.strokeRect(x + 6, y + 6, w - 12, h - 12);
    for (const [u, a, b] of [[0.27, '8 ა', '41'], [0.73, '8 ბ', '39']]) { g.fillStyle = '#f2d777'; write(g, a, x + w * u, y + h * 0.25, h * 0.22, w * 0.4); g.fillStyle = '#12283c'; g.fillRect(x + w * (u - 0.17), y + h * 0.42, w * 0.34, h * 0.44); g.fillStyle = '#fbf8ee'; write(g, b, x + w * u, y + h * 0.65, h * 0.4, w * 0.3); }
    g.fillStyle = '#f2ead2'; write(g, ':', x + w / 2, y + h * 0.62, h * 0.3, 40);
  },
  /** To be read from over there, with one hand over one eye. */
  eyes(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#fdfdf8'; g.fillRect(x, y, w, h); g.strokeStyle = '#8fb0b0'; g.lineWidth = 5; g.strokeRect(x + 3, y + 3, w - 6, h - 6); g.fillStyle = '#1c2022';
    [['ხ', 0.2], ['ო ნ', 0.13], ['ი წ ყ', 0.095], ['ა ლ ი თ', 0.07], ['ს ი მ ი ნ', 0.05], ['დ ი ვ ა შ ლ ი', 0.036]].reduce((at, [t, s]) => { write(g, t, x + w / 2, y + h * (at + s / 2), h * s, w - 30); return at + s + 0.055; }, 0.08);
  },
  /** One number, and it is the only one that anybody has to know. */
  number(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#1f4f86'; g.fillRect(x, y, w, h); g.fillStyle = '#ffffff'; write(g, '112', x + w / 2, y + h * 0.42, h * 0.56, w - 26); g.fillStyle = '#cfe0f0'; write(g, 'დღე და ღამე', x + w / 2, y + h * 0.82, h * 0.15, w - 26);
  },
  /** The way to the sea, the way to the mountains, and a ring where somebody put down a glass. */
  roads(g, c) {
    const { x, y, w, h } = c; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#e8ecd2'; g.fillRect(x, y, w, h); g.fillStyle = '#a9cfe0'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.13, y + h * 0.1); g.quadraticCurveTo(x + w * 0.05, y + h * 0.5, x + w * 0.16, y + h); g.lineTo(x, y + h); g.fill();
    for (let i = 0; i < 26; i += 1) { const [a, b] = [x + w * (0.2 + noise(i * 3.1) * 0.78), y + h * (0.03 + noise(i * 7.3) * 0.26)]; g.fillStyle = '#cdbf9c'; g.beginPath(); g.moveTo(a - 13, b + 9); g.lineTo(a, b - 9); g.lineTo(a + 13, b + 9); g.fill(); }
    const road = (ink, t, pts) => { line(g, '#fffdf2', t + 4, pts); line(g, ink, t, pts); }; const at = (u, v) => [x + w * u, y + h * v];
    line(g, '#7fb3cf', 4, [at(0.98, 0.5), at(0.6, 0.62), at(0.4, 0.78), at(0.14, 0.72)]); road('#d9a441', 5, [at(0.45, 0.46), at(0.62, 0.48)]); road('#d9a441', 5, [at(0.45, 0.46), at(0.36, 0.34)]); road('#d9a441', 5, [at(0.45, 0.46), at(0.42, 0.7)]); road('#c8483a', 6, [at(0.14, 0.62), at(0.42, 0.7), at(0.62, 0.48), at(0.98, 0.66)]);
    for (const [t, u, v, s] of [['ხონი', 0.45, 0.46, 1.5], ['ქუთაისი', 0.62, 0.48, 1.1], ['სამტრედია', 0.42, 0.7, 1], ['მარტვილი', 0.36, 0.34, 1], ['ზღვა', 0.07, 0.4, 1]]) { if (t !== 'ზღვა') dot(g, t === 'ხონი' ? '#c8302b' : '#2a2a2a', ...at(u, v), 5 * s); g.fillStyle = '#26302f'; write(g, t, ...at(u, v - 0.075), 15 * s, w * 0.3); }
    g.strokeStyle = 'rgba(120,70,30,0.35)'; g.lineWidth = 4; g.beginPath(); g.arc(...at(0.8, 0.82), 22, 0, TAU); g.stroke(); g.restore(); g.strokeStyle = '#2f7d54'; g.lineWidth = 8; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
  },
};
const drawing = (i) => ({ kind: 'drawing', key: `drawing:${i}`, w: 176, h: 124, arg: i });

/* -------------------------------------------------------------------- */
/* School No. 1: a classroom                                             */
/* -------------------------------------------------------------------- */

/** Something that stays where it has been put, with water in it that is warm in the winter. */
const radiator = (p, x, z, turn, long) => { const f = p.at(x, z, turn); for (let u = -long / 2; u <= long / 2; u += 0.09) f.box('white', [u - 0.034, u + 0.034], [0.14, 0.72], [0.04, 0.16]); f.box('white', [-long / 2, long / 2], [0.1, 0.15], [0.08, 0.12]); return f; };
const clockOn = (p, x, y, z, yaw = 0) => p.sign('clock', 0.36, 0.36, x, y, z, yaw);

function classroom(kit, spec) {
  const { minX, maxX, back } = spec.room; const p = household(kit); const { block, cylinder, solid } = p;

  /* ---- The board, and hers ---- */
  p.sign('slate', 3.1, 1.24, 0.1, 1.62, back + 0.04, 0, 'wood'); block('wood', [-1.4, 1.6], [0.94, 0.97], [back, back + 0.13]); for (let i = 0; i < 4; i += 1) p.lying(['white', 'yellow', 'white', 'rose'][i], 0.011, 0.08, -0.9 + i * 0.13, 0.985, back + 0.08, 'x', 6); block('chinaBlue', [0.9, 1.06], [0.97, 1.02], [back + 0.04, back + 0.11]); clockOn(p, 2.2, 2.42, back + 0.03);
  const [dx, dz] = [[-0.62, 0.86], [-4.62, -4.0]]; block('wood', dx, [0.72, 0.77], dz); block('woodLight', [dx[0] + 0.05, dx[1] - 0.05], [0.16, 0.72], [dz[1] - 0.05, dz[1] - 0.02]); for (const x of [dx[0] + 0.03, dx[1] - 0.38]) block('woodLight', [x, x + 0.35], [0, 0.72], [dz[0] + 0.03, dz[1] - 0.05]); solid('counter', dx, dz, 0.9);
  // The register; what she corrects with; and an apple, which is not from anybody in particular.
  block('greenDark', [-0.16, 0.24], [0.77, 0.795], [-4.5, -4.2]); block('paper', [-0.15, 0.23], [0.795, 0.8], [-4.49, -4.21]); for (let i = 0; i < 5; i += 1) block(['chinaBlue', 'olive', 'rose', 'sand', 'mint'][i], [-0.55 + (i % 2) * 0.012, -0.29 + (i % 2) * 0.012], [0.77 + i * 0.016, 0.784 + i * 0.016], [-4.52, -4.18]); cylinder('tomato', 0.03, 0.026, 0.1, 0.42, 0.77, -4.48, 9); for (let i = 0; i < 3; i += 1) block(['tomato', 'black', 'chinaBlue'][i], [0.405 + i * 0.012, 0.411 + i * 0.012], [0.84, 0.93], [-4.485, -4.479]);
  p.ball('torchRed', 0.042, 0.66, 0.81, -4.2, [1, 0.92, 1], 0, 1); block('leaf', [0.66, 0.69], [0.848, 0.853], [-4.205, -4.19]); cylinder('brass', 0.06, 0.07, 0.035, 0.66, 0.77, -4.46, 12); cylinder('brass', 0.012, 0.03, 0.05, 0.66, 0.805, -4.46, 8); // the bell, for when there is no electricity

  /* ---- Theirs, two by two ---- */
  const rows = [-1.35, -2.3, -3.25];
  for (const x of [-3.3, -1.8, 1.8, 3.3]) rows.forEach((z, r) => {
    block('woodLight', [x - 0.58, x + 0.58], [0.64, 0.67], [z - 0.4, z]); block('mint', [x - 0.56, x + 0.56], [0.46, 0.62], [z - 0.39, z - 0.375]); for (const u of [-0.5, 0.5]) { block('steelDark', [x + u - 0.015, x + u + 0.015], [0, 0.64], [z - 0.3, z - 0.27]); block('steelDark', [x + u - 0.015, x + u + 0.015], [0, 0.03], [z - 0.38, z + 0.34]); block('steelDark', [x + u - 0.015, x + u + 0.015], [0, 0.4], [z + 0.2, z + 0.23]); }
    block('woodLight', [x - 0.56, x + 0.56], [0.38, 0.41], [z + 0.06, z + 0.38]); block('woodLight', [x - 0.56, x + 0.56], [0.58, 0.72], [z + 0.37, z + 0.39]); for (const u of [-0.5, 0.5]) block('steelDark', [x + u - 0.013, x + u + 0.013], [0.4, 0.72], [z + 0.35, z + 0.372]); solid(`desk-${x}-${r}`, [x - 0.6, x + 0.6], [z - 0.4, z + 0.4], 0.8);
    for (const u of [-0.29, 0.29]) { const k = noise(x * 3 + z * 7 + u); if (k < 0.22) continue; const ink = ['chinaBlue', 'tomato', 'olive', 'yellow', 'plum'][Math.floor(k * 4.99)]; block('white', [x + u - 0.13, x + u + 0.13], [0.67, 0.678], [z - 0.28, z - 0.09]); if (k > 0.5) block(ink, [x + u - 0.1, x + u + 0.1], [0.67, 0.7], [z - 0.37, z - 0.31]); if (k > 0.7) { block(ink, [x + u - 0.15, x + u + 0.15], [0.02, 0.36], [z + 0.41, z + 0.53]); } }
  });

  /* ---- Round them ---- */
  for (const z of [-1.6, -3.7]) { p.light(maxX, z, 3, 1.5, [1.0, 2.36], { cloth: ['linen', 'cream'], trim: 'white', drawn: 0.08 }); radiator(p, maxX, z, 3, 1.3); }
  p.plant(maxX - 0.1, 0.96, -1.3, 0.55, 'torchRed'); p.plant(maxX - 0.1, 0.96, -3.4, 0.5); p.plant(maxX - 0.1, 0.96, -4.0, 0.6, 'rose'); // every one of them has a class that waters it
  p.sign('alphabet', 2.3, 0.74, minX + 0.03, 2.1, -2.2, PI / 2, 'wood'); for (let i = 0; i < 4; i += 1) p.sign(`drawing:${i}`, 0.44, 0.31, minX + 0.03, 1.46, -1.3 - i * 0.58, PI / 2, 'white');
  // What there is to be shown: the world, and what lives in it.
  const [bx, bz] = [[minX, minX + 0.42], [-5.7, -4.3]]; block('woodLight', bx, [0, 0.86], bz); block('wood', [bx[0], bx[1] + 0.02], [0.86, 0.9], [bz[0], bz[1] + 0.02]); for (const z of [-5.36, -4.64]) { block('wood', [bx[1], bx[1] + 0.012], [0.08, 0.8], [z - 0.32, z + 0.32]); p.ball('brass', 0.018, bx[1] + 0.02, 0.46, z + (z < -5 ? 0.26 : -0.26)); } solid('cupboard', bx, bz, 1.4);
  const [gx, gz] = [minX + 0.22, -4.72]; cylinder('woodDark', 0.09, 0.11, 0.03, gx, 0.9, gz, 14); cylinder('brass', 0.01, 0.01, 0.08, gx, 0.93, gz, 6); p.ball('chinaBlue', 0.17, gx, 1.18, gz, [1, 1, 1], 0, 2); for (const [a, b, r] of [[0.6, 0.4, 0.07], [1.1, -0.1, 0.06], [0.2, -0.3, 0.05], [1.7, 0.5, 0.075], [2.5, 0.1, 0.06]]) p.ball('olive', r, gx + Math.cos(a) * Math.cos(b) * 0.125, 1.18 + Math.sin(b) * 0.125, gz + Math.sin(a) * Math.cos(b) * 0.125, [1, 1, 1], a, 1); p.add(new THREE.TorusGeometry(0.19, 0.008, 5, 20, PI).rotateZ(-PI / 2).rotateY(0.6).translate(gx, 1.18, gz), 'brass');
  p.books(p.at(minX, -5.32, 1), [-0.3, 0.3], 0.9, 0.18, 4); cylinder('glass', 0.07, 0.07, 0.2, gx, 0.9, -5.12, 12); cylinder('leaf', 0.05, 0.05, 0.1, gx, 0.92, -5.12, 9); // cress. It is a trial, with a result that is known
  p.hooks(minX, -0.62, 1, ['tomato', 'chinaBlue', 'olive']);
  p.lamp(-2.3, 2.5, -2.4, 'galv'); p.lamp(2.3, 2.5, -2.4, 'galv'); p.lamp(0.1, 2.5, -4.9, 'galv');
  const at = (x, r, u) => [x + u, rows[r] + 0.2]; const pupil = (x, r, u, sort, top, bottom, hair, talks) => ({ at: at(x, r, u), yaw: PI, does: 'sit', seat: 0.41, talks, sort, style: { figure: sort === 'girl' ? 'gogo' : 'bichi', top, bottom, hair }, from: 9, to: 14 });
  return {
    keeper: { x: 0.12, z: -5.1, figure: 'female', who: { figure: 'nana', tall: 1.63, build: 1.02 }, look: { shirt: 0x5f7f8f, apron: 0x5f7f8f, trousers: 0x3a3844, hair: 0x6a5a50 } },
    guests: [pupil(-1.8, 2, 0.28, 'girl', 0xd9a03a, 0x3f4f78, 0x35231a, 0.4), pupil(1.8, 2, -0.28, 'boy', 0x3f6f8a, 0x4a4438, 0x2c1f16, 0.2), pupil(1.8, 1, 0.28, 'girl', 0xc45a6a, 0x3a4a6a, 0x4a2f1c, 1.4), pupil(3.3, 1, -0.28, 'boy', 0x4f7f4a, 0x3a3f4a, 0x3a2618, 1.6), pupil(-3.3, 0, 0.28, 'boy', 0xb0563c, 0x44484f, 0x2a1d15, 0.8)],
    lamps: p.lamps, lampPower: 0.7, lampColour: 0xfff0d8, counter: { x: 0.12, z: -3.55 }, counterZone: { x: [-0.9, 1.05], z: [-3.95, -3.2] },
    looks: [{ id: 'letters', name: 'the letters', at: [minX + 0.05, 1.95, -2.2], from: [-2.55, -0.55], wide: 0.7 }, { id: 'slate', name: 'the blackboard', at: [0.9, 1.6, back + 0.05], from: [1.7, -4.75], wide: 0.7 }],
    moves: darkness(p.panes),
    greeting: (hour) => (hour >= 9 && hour < 14 ? `🔔 “${hello(hour)}. Everybody stand up. … No, not you. You may stay as you are.”` : `🔔 “${hello(hour)}. They have all gone home. Come in, I can hear you now.”`),
  };
}

/* -------------------------------------------------------------------- */
/* School No. 2: the hall with the wall bars                             */
/* -------------------------------------------------------------------- */

function gym(kit, spec) {
  const { minX, maxX, back } = spec.room; const p = household(kit); const { block, cylinder, solid } = p;

  // What is painted on the floor, for a game that is longer than the hall.
  const lines = [[[minX + 0.5, minX + 0.56], [back + 0.4, -0.5]], [[maxX - 0.56, maxX - 0.5], [back + 0.4, -0.5]], [[minX + 0.5, maxX - 0.5], [back + 0.4, back + 0.46]], [[-1.3, -1.24], [back + 0.46, back + 3.3]], [[1.24, 1.3], [back + 0.46, back + 3.3]], [[-1.3, 1.3], [back + 3.24, back + 3.3]]]; for (const [a, b] of lines) block('white', a, [0.0, 0.006], b);
  // The bars. There are fourteen of them one over the other, and everybody has once been at the top.
  for (let i = 0; i < 4; i += 1) { const z = -1.2 - i * 0.92; for (const e of [0, 0.92]) block('woodLight', [minX, minX + 0.16], [0, 2.7], [z - e - 0.025, z - e + 0.025]); for (let k = 0; k < 14; k += 1) p.lying('wood', 0.018, 0.88, minX + 0.13, 0.22 + k * 0.18, z - 0.46, 'z', 7); } solid('bars', [minX, minX + 0.18], [-4.92, -1.17], 2.7);
  // The hoop.
  block('white', [-0.62, 0.62], [2.32, 3.16], [back + 0.24, back + 0.28]); for (const [a, b] of [[[-0.62, 0.62], [2.32, 2.36]], [[-0.62, 0.62], [3.12, 3.16]], [[-0.62, -0.58], [2.32, 3.16]], [[0.58, 0.62], [2.32, 3.16]], [[-0.24, 0.24], [2.46, 2.49]], [[-0.24, 0.24], [2.78, 2.81]], [[-0.24, -0.21], [2.46, 2.81]], [[0.21, 0.24], [2.46, 2.81]]]) block('torchRed', a, b, [back + 0.28, back + 0.286]); for (const x of [-0.4, 0.4]) block('iron', [x - 0.02, x + 0.02], [2.5, 2.54], [back, back + 0.24]); p.ring('torchRed', 0.22, 0.012, 0, 2.44, back + 0.53, 20); for (let i = 0; i < 10; i += 1) { const t = (i / 10) * TAU; p.add(new THREE.BoxGeometry(0.008, 0.36, 0.008).rotateZ(Math.cos(t) * 0.24).rotateX(-Math.sin(t) * 0.24).translate(Math.cos(t) * 0.18, 2.26, back + 0.53 + Math.sin(t) * 0.18), 'linen'); }
  // Something to be jumped over, and what one lands on.
  const [vx, vz] = [3.1, -5.2]; for (let i = 0; i < 4; i += 1) { const [a, b] = [0.72 - i * 0.05, 0.3 - i * 0.03]; block(i % 2 ? 'wood' : 'woodLight', [vx - a, vx + a], [i * 0.22, i * 0.22 + 0.205], [vz - b, vz + b]); } block('leather', [vx - 0.58, vx + 0.58], [0.88, 1.0], [vz - 0.21, vz + 0.21]); solid('box', [vx - 0.75, vx + 0.75], [vz - 0.32, vz + 0.32], 1);
  block('chinaBlue', [2.2, 4.0], [0, 0.07], [-4.55, -3.45]); for (const z of [-4.15, -3.85]) block('navy', [2.2, 4.0], [0.07, 0.073], [z - 0.01, z + 0.01]); for (let i = 0; i < 4; i += 1) block(i % 2 ? 'chinaBlue' : 'tomato', [minX + 0.1, minX + 1.5], [i * 0.075, i * 0.075 + 0.07], [back + 0.1, back + 1.0]); solid('mats', [minX, minX + 1.55], [back, back + 1.05], 0.4);
  // Two ropes, with the knot tied up where nobody small can get at it.
  for (const z of [-2.0, -2.7]) { cylinder('sack', 0.02, 0.02, 2.2, maxX - 0.9, 1.2, z, 7); p.ball('sack', 0.055, maxX - 0.9, 1.22, z, [1, 1.3, 1], 0, 1); }
  // The balls, in their net, and one that has got out.
  const [nx, nz] = [-2.6, back + 0.45]; [[0, 0.16, 0], [0.27, 0.16, 0.06], [-0.25, 0.16, 0.1], [0.1, 0.17, 0.3], [0, 0.4, 0.09], [0.2, 0.42, 0.22]].forEach(([a, b, c], i) => { p.ball(['crate', 'tomato', 'cream', 'crate', 'yellow', 'cream'][i], 0.14, nx + a, b, nz + c, [1, 1, 1], i, 2); }); solid('balls', [nx - 0.42, nx + 0.44], [back, nz + 0.5], 0.6); p.ball('crate', 0.12, 1.75, 0.12, -1.5, [1, 1, 1], 0, 2);
  // Where one waits for one's turn, in a row, and does not push.
  for (const [a, b] of [[-3.35, -1.0]]) { block('woodLight', [maxX - 0.36, maxX - 0.06], [0.38, 0.42], [a, b]); for (const z of [a + 0.2, (a + b) / 2, b - 0.2]) block('wood', [maxX - 0.32, maxX - 0.1], [0, 0.38], [z - 0.03, z + 0.03]); solid('bench', [maxX - 0.38, maxX], [a, b], 0.45); }
  // His: a table, with a whistle, a watch, and a jacket over the chair that is older than most of them.
  const [tx, tz] = [[-0.62, 0.86], [-4.45, -3.88]]; block('woodLight', tx, [0.7, 0.75], tz); p.legs('steelDark', tx, 0.7, tz); solid('counter', tx, tz, 0.9); block('greenDark', [-0.42, -0.08], [0.75, 0.77], [-4.32, -4.08]); block('paper', [-0.41, -0.09], [0.77, 0.774], [-4.31, -4.09]); p.lying('chrome', 0.018, 0.045, 0.2, 0.768, -4.1, 'x', 9); p.ring('black', 0.05, 0.004, 0.3, 0.755, -4.14, 14); cylinder('chrome', 0.034, 0.034, 0.014, 0.5, 0.75, -4.2, 14); cylinder('white', 0.028, 0.028, 0.003, 0.5, 0.764, -4.2, 14);
  cylinder('goldLeaf', 0.03, 0.05, 0.04, 0.72, 0.75, -4.3, 10); cylinder('goldLeaf', 0.055, 0.02, 0.12, 0.72, 0.79, -4.3, 12); for (const e of [-1, 1]) p.add(new THREE.TorusGeometry(0.03, 0.006, 5, 10).translate(0.72 + e * 0.062, 0.86, -4.3), 'goldLeaf');
  p.sign('score', 1.3, 0.72, -2.55, 2.4, back + 0.04, 0, 'wood'); clockOn(p, 2.0, 2.6, back + 0.03);
  for (const z of [-2.1, -4.6]) p.light(maxX, z, 3, 1.6, [2.1, 3.0], { cloth: null, trim: 'white', bars: true }); for (let i = 0; i < 3; i += 1) p.sign(`drawing:${i + 1}`, 0.4, 0.28, maxX - 0.03, 1.5, -1.2 - i * 0.9, -PI / 2, 'white');
  p.shut(2.9, back, 0, { ink: 'mint', trim: 'white' }); // where one changes; and it is always the other half's turn
  p.lamp(-2.4, 2.6, -2.8, 'galv'); p.lamp(2.4, 2.6, -2.8, 'galv'); p.lamp(0, 2.6, -5.4, 'galv');
  return {
    keeper: { x: 0.12, z: -4.95, figure: 'male', who: { figure: 'zaza', tall: 1.78, build: 1.1, moustache: true }, look: { shirt: 0x2f5f9a, apron: 0x2f5f9a, trousers: 0x26364f, hair: 0x8a847c } },
    guests: [
      { at: [maxX - 0.24, -1.5], yaw: -PI / 2, does: 'sit', seat: 0.42, talks: 0.7, sort: 'boy', style: { figure: 'bichi', top: 0xe6e2d4, bottom: 0x2f4f86, hair: 0x2c1f16 }, from: 9, to: 14 },
      { at: [maxX - 0.24, -2.1], yaw: -PI / 2, does: 'sit', seat: 0.42, talks: 1.6, sort: 'girl', style: { figure: 'gogo', top: 0xe6e2d4, bottom: 0x9a3f3a, hair: 0x4a2f1c }, from: 9, to: 14 },
      { at: [1.2, -1.15], yaw: PI - 0.5, does: 'idle', talks: 1.1, sort: 'boy', style: { figure: 'bichi', top: 0xe6e2d4, bottom: 0x2f4f86, hair: 0x3a2618 }, from: 9, to: 17 }, // whose ball it is
    ],
    lamps: p.lamps, lampPower: 0.8, lampColour: 0xfff0d8, counter: { x: 0.12, z: -3.45 }, counterZone: { x: [-0.9, 1.05], z: [-3.85, -3.0] },
    looks: [{ id: 'score', name: 'the score', at: [-2.55, 2.4, back + 0.05], from: [-2.0, -5.0], wide: 0.7 }, { id: 'bars', name: 'the wall bars', at: [minX + 0.1, 1.5, -3.0], from: [minX + 0.85, -2.6], wide: 0.9 }],
    moves: darkness(p.panes),
    greeting: (hour) => (hour >= 9 && hour < 14 ? `🏀 “${hello(hour)}. Not in those boots! … Well. On the line, then, and nowhere else.”` : `🏀 “${hello(hour)}. It is quiet in here now. I do not like it either.”`),
  };
}

/* -------------------------------------------------------------------- */
/* The hospital, as far as one gets by oneself                           */
/* -------------------------------------------------------------------- */

function hospital(kit, spec) {
  const { minX, maxX, back } = spec.room; const p = household(kit); const { block, cylinder, solid } = p;

  const [cx, cz] = [[-0.9, 1.9], [-3.5, -2.92]]; block('white', cx, [0, 1.0], [cz[0] + 0.06, cz[1] - 0.05]); block('mint', cx, [0.16, 0.3], [cz[1] - 0.05, cz[1] - 0.036]); block('mint', cx, [0.8, 0.86], [cz[1] - 0.05, cz[1] - 0.036]); block('woodLight', [cx[0] - 0.05, cx[1] + 0.05], [1.0, 1.045], cz); block('white', [cx[1] - 0.06, cx[1]], [0, 1.0], [back + 1.3, cz[0]]); block('white', [cx[1] - 0.12, cx[1] + 0.05], [1.0, 1.04], [back + 1.3, cz[0]]); solid('counter', [cx[0] - 0.05, cx[1] + 0.05], cz, 1.1); solid('behind-counter', [cx[0], cx[1]], [back, cz[0]], 1.1);
  // Who is here, and since when; a lamp; and the bowl of sweets, which is not for the children.
  block('greenDark', [0.1, 0.62], [1.045, 1.06], [-3.42, -3.06]); for (const e of [0, 0.25]) block('paper', [0.12 + e, 0.35 + e], [1.06, 1.075], [-3.4, -3.08]); block('black', [-0.62, -0.38], [1.045, 1.12], [-3.4, -3.24]); p.lying('black', 0.022, 0.24, -0.5, 1.16, -3.32, 'x', 8); for (const e of [-1, 1]) p.ball('black', 0.034, -0.5 + e * 0.11, 1.15, -3.32, [1, 0.85, 1.2], 0, 1);
  cylinder('glass', 0.11, 0.06, 0.06, 1.1, 1.045, -3.12, 14); for (let i = 0; i < 7; i += 1) p.ball(['torchRed', 'yellow', 'mint', 'plum'][i % 4], 0.022, 1.1 + Math.cos(i * 0.9) * 0.06, 1.1, -3.12 + Math.sin(i * 0.9) * 0.06, [1.3, 0.8, 0.9], i, 0); cylinder('steelDark', 0.07, 0.08, 0.02, 1.55, 1.045, -3.36, 12); cylinder('steelDark', 0.009, 0.009, 0.3, 1.55, 1.06, -3.36, 6); p.lying('mint', 0.05, 0.22, 1.55, 1.38, -3.32, 'x', 10); kit.glowBox([1.47, 1.63], [1.322, 1.332], [-3.35, -3.29]);
  // Everybody in this town has a card in here, and the thick ones know each other.
  block('white', [-0.5, 1.5], [0, 1.86], [back, back + 0.36]); for (let i = 0; i < 5; i += 1) for (let k = 0; k < 6; k += 1) { const [x, y] = [-0.47 + i * 0.39, 0.1 + k * 0.29]; block(k % 2 ? 'cream' : 'linen', [x, x + 0.36], [y, y + 0.26], [back + 0.36, back + 0.375]); block('steelDark', [x + 0.13, x + 0.23], [y + 0.17, y + 0.185], [back + 0.375, back + 0.4]); } p.sign('board', 1.3, 0.84, 0.5, 2.36, back + 0.03, 0, 'white');
  // Through there nobody goes before their name is called; and it swings, so as not to be in the way of a bed.
  const [gx, gw] = [-2.3, 0.62]; block('mintDark', [gx - gw - 0.08, gx + gw + 0.08], [0, 2.26], [back, back + 0.03]); for (const e of [-1, 1]) { const [a, b] = e < 0 ? [gx - gw, gx - 0.012] : [gx + 0.012, gx + gw]; block('white', [a, b], [0.02, 2.18], [back + 0.03, back + 0.055]); block('steel', [a, b], [0.02, 0.36], [back + 0.055, back + 0.06]); cylinder('steel', 0.01, 0.01, 0.01, 0, -1, back); p.add(new THREE.CylinderGeometry(0.15, 0.15, 0.016, 20).rotateX(PI / 2).translate((a + b) / 2, 1.58, back + 0.062), 'steelDark'); p.add(new THREE.CylinderGeometry(0.125, 0.125, 0.02, 20).rotateX(PI / 2).translate((a + b) / 2, 1.58, back + 0.064), 'sky'); block('steel', [gx + e * 0.07 - 0.015, gx + e * 0.07 + 0.015], [0.95, 1.2], [back + 0.06, back + 0.09]); }
  p.label('ward', 0.7, 0.16, gx, 2.42, back + 0.02, 0, 'mintDark');

  // Behind the screen: where one lies down and says that it is nothing.
  const [bx, bz] = [[2.55, maxX - 0.08], [back + 0.1, back + 0.86]]; block('steel', bx, [0.44, 0.48], bz); p.legs('steel', bx, 0.44, bz); block('mintDark', bx, [0.48, 0.58], bz); block('white', [bx[0] + 0.05, bx[1] - 0.02], [0.58, 0.59], [bz[0] + 0.05, bz[1] - 0.05]); p.ball('white', 0.17, bx[1] - 0.26, 0.63, back + 0.48, [1, 0.4, 1.5], 0, 2); solid('couch', [bx[0], maxX], [back, bz[1]], 0.7);
  for (let i = 0; i < 3; i += 1) { const x = 2.42 + i * 0.62; const z = -4.35 + (i % 2) * 0.12; const y2 = 1.72; for (const e of [0, 0.6]) block('steel', [x + e - 0.012, x + e + 0.012], [0.04, y2], [z - 0.012 + (e ? (i % 2 ? -0.12 : 0.12) : 0), z + 0.012 + (e ? (i % 2 ? -0.12 : 0.12) : 0)]); const g = new THREE.BoxGeometry(0.6, 1.4, 0.012); p.add(g.rotateY((i % 2 ? 1 : -1) * 0.197).translate(x + 0.3, 0.98, z + (i % 2 ? -0.06 : 0.06)), i % 2 ? 'mint' : 'linen'); } solid('screen', [2.4, maxX], [-4.42, -4.15], 1.8);
  p.sign('eyes', 0.56, 0.86, maxX - 0.03, 1.72, -3.2, -PI / 2, 'white');
  // To be weighed on, with one's shoes, which everybody says are heavy.
  const [sx, sz] = [maxX - 0.36, -2.35]; block('white', [sx - 0.2, sx + 0.2], [0, 0.09], [sz - 0.26, sz + 0.26]); block('black', [sx - 0.16, sx + 0.16], [0.09, 0.1], [sz - 0.2, sz + 0.2]); block('white', [sx + 0.13, sx + 0.19], [0.09, 1.42], [sz - 0.03, sz + 0.03]); block('steel', [sx + 0.1, sx + 0.22], [1.42, 1.47], [sz - 0.3, sz + 0.3]); block('steelDark', [sx + 0.08, sx + 0.24], [1.39, 1.5], [sz - 0.08, sz - 0.01]); block('steel', [sx + 0.15, sx + 0.17], [1.47, 2.06], [sz - 0.012, sz + 0.012]); solid('scales', [sx - 0.22, maxX], [sz - 0.3, sz + 0.3], 1.4);
  p.light(maxX, -1.15, 3, 1.4, [1.0, 2.3], { cloth: ['white', 'linen'], trim: 'white', drawn: 0.12 }); radiator(p, maxX, -1.15, 3, 1.2);
  // Where one waits. There are four chairs, and one of them is always free: that one.
  const row = [-3.5, -2.85, -2.2, -1.55]; for (const z of row) { block('mintDark', [minX + 0.12, minX + 0.54], [0.42, 0.47], [z - 0.24, z + 0.24]); block('mintDark', [minX + 0.06, minX + 0.11], [0.54, 0.94], [z - 0.24, z + 0.24]); } block('steelDark', [minX + 0.28, minX + 0.34], [0.34, 0.42], [row[0] - 0.24, row[3] + 0.24]); for (const z of [row[0], row[3]]) { block('steelDark', [minX + 0.28, minX + 0.34], [0, 0.36], [z - 0.03, z + 0.03]); block('steelDark', [minX + 0.08, minX + 0.54], [0, 0.03], [z - 0.03, z + 0.03]); } solid('chairs', [minX, minX + 0.56], [row[0] - 0.28, row[3] + 0.28], 0.95);
  p.sign('number', 0.62, 0.42, minX + 0.03, 1.86, -3.2, PI / 2, 'white'); clockOn(p, minX + 0.03, 1.86, -1.9, PI / 2); p.plant(minX + 0.3, 0, -0.72, 1.7);
  // One on wheels, for whoever would rather not walk back.
  { const [wx, wz] = [minX + 0.45, -4.75]; for (const e of [-0.27, 0.27]) { p.add(new THREE.TorusGeometry(0.29, 0.017, 6, 22).translate(wx, 0.31, wz + e), 'black'); for (let i = 0; i < 6; i += 1) p.add(new THREE.BoxGeometry(0.005, 0.56, 0.005).rotateZ((i / 6) * PI).translate(wx, 0.31, wz + e), 'chrome'); block('steel', [wx - 0.22, wx - 0.19], [0.34, 0.92], [wz + e * 0.85 - 0.012, wz + e * 0.85 + 0.012]); block('black', [wx - 0.2, wx + 0.2], [0.66, 0.69], [wz + e * 0.9 - 0.025, wz + e * 0.9 + 0.025]); p.add(new THREE.TorusGeometry(0.075, 0.016, 5, 12).translate(wx + 0.42, 0.09, wz + e * 0.8), 'black'); block('steel', [wx + 0.2, wx + 0.44], [0.28, 0.3], [wz + e * 0.8 - 0.01, wz + e * 0.8 + 0.01]); } block('navy', [wx - 0.19, wx + 0.24], [0.44, 0.48], [wz - 0.22, wz + 0.22]); block('navy', [wx - 0.215, wx - 0.195], [0.48, 0.9], [wz - 0.22, wz + 0.22]); block('steelDark', [wx + 0.42, wx + 0.56], [0.12, 0.135], [wz - 0.2, wz + 0.2]); solid('wheelchair', [minX, wx + 0.58], [wz - 0.32, wz + 0.32], 0.9); }
  p.lamp(-1.8, 2.45, -1.9, 'white'); p.lamp(1.6, 2.45, -1.9, 'white'); p.lamp(0.4, 2.45, -4.4, 'white');
  return {
    keeper: { x: 0.36, z: -4.15, figure: 'female', who: { figure: 'nana', tall: 1.66, build: 1.0 }, look: { shirt: 0xf1f4f2, apron: 0xf1f4f2, trousers: 0x5f8f94, hair: 0x4a3a30 } },
    guests: [
      { at: [minX + 0.33, row[0]], yaw: PI / 2, does: 'sit', seat: 0.47, talks: 0.7, sort: 'bebia', style: { figure: 'bebia', top: 0x6a5a72, bottom: 0x2f2c38, hair: 0xc9c3ba, scarf: true }, from: 8, to: 13 },
      { at: [minX + 0.33, row[1]], yaw: PI / 2, does: 'sit', seat: 0.47, talks: 1.5, sort: 'papa', style: { figure: 'papa', top: 0x7a6f58, bottom: 0x403c36, hair: 0xd8d4ca }, from: 9, to: 12 },
      { at: [minX + 0.33, row[3]], yaw: PI / 2, does: 'sit', seat: 0.47, talks: 0.9, sort: 'man', style: { figure: 'gio', top: 0x5b6b4a, bottom: 0x3b3b40, hair: 0x3a2d22 }, from: 15, to: 19 },
      { at: [-1.35, -3.9], yaw: 0.6, does: 'idle', talks: 1.2, sort: 'woman', style: { figure: 'lali', top: 0x9fcfc6, bottom: 0x9fcfc6, hair: 0x2f221a }, from: 8, to: 20 },
    ],
    lamps: p.lamps, lampPower: 0.85, lampColour: 0xf6fbff, counter: { x: 0.4, z: -2.45 }, counterZone: { x: [-0.9, 1.9], z: [-2.9, -2.0] },
    looks: [{ id: 'eyes', name: 'the letters on the wall', at: [maxX - 0.05, 1.7, -3.2], from: [2.6, -3.15], wide: 0.6 }, { id: 'doors', name: 'the doors that swing', at: [gx, 1.5, back + 0.05], from: [gx, -5.55], wide: 0.8 }],
    moves: darkness(p.panes),
    greeting: (hour) => `🩺 “${hello(hour)}. ${hour >= 21 || hour < 6 ? 'Quietly. They are asleep, all but the one in number four.' : 'Sit down. No, not there: that one is taken, he is only having his blood pressure explained to him.'}”`,
  };
}

/* -------------------------------------------------------------------- */
/* The police, behind glass                                              */
/* -------------------------------------------------------------------- */

function station(kit, spec) {
  const { minX, maxX, back } = spec.room; const p = household(kit); const { block, cylinder, solid } = p;

  // One can look in from three sides, and so they tidy up.
  for (const [x, turn] of [[minX, 1], [maxX, 3]]) for (const z of [-1.3, -3.0, -4.7]) p.light(x, z, turn, 1.5, [0.32, 2.8], { cloth: null, trim: 'steelDark' });
  const [cx, cz] = [[-1.7, 1.7], [-3.45, -2.8]]; block('white', cx, [0.1, 1.02], [cz[0] + 0.05, cz[1] - 0.04]); block('black', [cx[0] + 0.05, cx[1] - 0.05], [0, 0.1], [cz[0] + 0.1, cz[1] - 0.12]); block('policeBlue', cx, [0.62, 0.84], [cz[1] - 0.04, cz[1] - 0.028]); block('steel', [cx[0] - 0.03, cx[1] + 0.03], [1.02, 1.06], cz); solid('counter', [cx[0] - 0.05, cx[1] + 0.05], cz, 1.1);
  for (const x of [-1.05, 1.05]) { block('black', [x - 0.26, x + 0.26], [1.2, 1.52], [-3.22, -3.19]); block('steelDark', [x - 0.03, x + 0.03], [1.06, 1.22], [-3.2, -3.17]); block('steelDark', [x - 0.12, x + 0.12], [1.06, 1.075], [-3.28, -3.1]); kit.glowBox([x - 0.24, x + 0.24], [1.22, 1.5], [-3.225, -3.221]); }
  block('greenDark', [-0.3, 0.06], [1.06, 1.08], [-3.14, -2.9]); block('paper', [-0.29, 0.05], [1.08, 1.085], [-3.13, -2.91]); p.lying('chinaBlue', 0.006, 0.14, 0.18, 1.07, -3.0, 'x', 6); cylinder('white', 0.036, 0.03, 0.08, 0.42, 1.06, -3.08, 12); cylinder('honey', 0.031, 0.031, 0.005, 0.42, 1.135, -3.08, 12);
  p.sign('number', 1.05, 0.66, 0, 2.2, back + 0.04, 0, 'policeBlue'); p.sign('board', 1.3, 0.84, -2.4, 1.86, back + 0.04, 0, 'white'); clockOn(p, 1.05, 2.3, back + 0.03);
  block('white', [-0.9, 0.9], [0.08, 0.92], [back, back + 0.42]); block('steel', [-0.92, 0.92], [0.92, 0.95], [back, back + 0.45]); for (let i = 0; i < 4; i += 1) { block('linen', [-0.88 + i * 0.445, -0.46 + i * 0.445], [0.12, 0.88], [back + 0.42, back + 0.432]); block('steelDark', [-0.52 + i * 0.445, -0.5 + i * 0.445], [0.44, 0.6], [back + 0.432, back + 0.45]); } solid('files', [-0.95, 0.95], [back, back + 0.47], 1.1);
  // What keeps the peace: a kettle, four glasses, and somebody's jam.
  cylinder('chrome', 0.075, 0.1, 0.2, -0.55, 0.95, back + 0.22, 14); p.ball('black', 0.022, -0.55, 1.17, back + 0.22, [1, 1, 1], 0, 0); p.add(new THREE.TorusGeometry(0.07, 0.011, 5, 12, PI).translate(-0.55, 1.13, back + 0.22), 'black'); for (let i = 0; i < 4; i += 1) p.glass(-0.24 + i * 0.1, 0.95, back + 0.2 + (i % 2) * 0.06, i === 2 ? 'honey' : 'glass'); p.jar(0.3, 0.95, back + 0.22, 'plum', 'linen'); p.plate(0.56, 0.95, back + 0.22, 0.11); for (let i = 0; i < 4; i += 1) p.ball('gold', 0.032, 0.52 + (i % 2) * 0.07, 0.985, back + 0.19 + Math.floor(i / 2) * 0.07, [1.2, 0.6, 1], i, 0);
  // A room that is all of glass as well: whatever is said in there is said where everybody can see that it is.
  const [rx, rz] = [2.05, -4.05]; for (const z of [rz, back + 0.03]) block('steelDark', [rx - 0.03, rx + 0.03], [0, 2.6], [z - 0.03, z + 0.03]); block('steelDark', [rx - 0.03, rx + 0.03], [2.54, 2.6], [back, rz]); kit.pane([rx - 0.006, rx + 0.006], [0.06, 2.54], [back + 0.06, rz - 0.03]); for (const x of [3.05, maxX - 0.03]) block('steelDark', [x - 0.03, x + 0.03], [0, 2.6], [rz - 0.03, rz + 0.03]); block('steelDark', [rx, maxX], [2.54, 2.6], [rz - 0.03, rz + 0.03]); kit.pane([3.08, maxX - 0.06], [0.06, 2.54], [rz - 0.006, rz + 0.006]); solid('glass-room', [rx - 0.05, maxX], [back, rz + 0.05], 2.6);
  { const [a, b] = [[2.75, 3.75], [-5.4, -4.85]]; block('woodLight', a, [0.7, 0.74], b); p.legs('steelDark', a, 0.7, b); p.chair(2.5, -5.12, 1, { ink: 'steelDark', seat: 'policeBlue' }); p.chair(4.0, -5.12, 3, { ink: 'steelDark', seat: 'policeBlue' }); block('paper', [3.1, 3.32], [0.74, 0.745], [-5.24, -4.96]); cylinder('glass', 0.05, 0.05, 0.16, 3.52, 0.74, -5.2, 12); }
  // Where one waits, and does not have to for long.
  for (const z of [-1.0, -1.62]) { const x = maxX - 0.55; block('policeBlue', [x - 0.22, x + 0.2], [0.42, 0.47], [z - 0.24, z + 0.24]); block('policeBlue', [x + 0.2, x + 0.25], [0.52, 0.92], [z - 0.24, z + 0.24]); for (const a of [-0.17, 0.2]) for (const b of [-0.19, 0.19]) block('steel', [x + a - 0.012, x + a + 0.012], [0, 0.42], [z + b - 0.012, z + b + 0.012]); } solid('chairs', [maxX - 0.8, maxX - 0.28], [-1.88, -0.74], 0.9);
  p.plant(minX + 0.36, 0, -0.62, 1.8); p.plant(maxX - 0.36, 0, -2.3, 1.5);
  // Hers is the mat by the door, by nobody's order.
  const [mx, mz] = [-3.45, -2.35]; block('wickerDark', [mx - 0.62, mx + 0.62], [0, 0.025], [mz - 0.42, mz + 0.42]); solid('dog', [mx - 0.5, mx + 0.5], [mz - 0.3, mz + 0.3], 0.4); cylinder('steel', 0.13, 0.1, 0.06, mx + 0.85, 0, mz + 0.25, 14); cylinder('sky', 0.11, 0.11, 0.005, mx + 0.85, 0.05, mz + 0.25, 14); solid('bowl', [mx + 0.7, mx + 1.0], [mz + 0.1, mz + 0.4], 0.1);
  p.lamp(-2.2, 2.5, -1.9, 'white'); p.lamp(2.2, 2.5, -1.9, 'white'); p.lamp(0, 2.5, -4.6, 'white');
  return {
    keeper: { x: 0.12, z: -4.15, figure: 'male', who: { figure: 'keeper', tall: 1.8, build: 1.0 }, look: { shirt: 0x24344e, apron: 0x24344e, trousers: 0x1b2434, hair: 0x2a211b } },
    guests: [
      { at: [1.05, -3.95], yaw: 0.25, does: 'idle', talks: 1.3, sort: 'woman', style: { figure: 'lali', top: 0x24344e, bottom: 0x1b2434, hair: 0x3a2618 }, from: 7, to: 19 },
      { at: [maxX - 0.56, -1.62], yaw: -PI / 2, does: 'sit', seat: 0.47, talks: 0.6, sort: 'man', style: { figure: 'gio', top: 0x6f4a3a, bottom: 0x3c4048, hair: 0x33261c }, from: 10, to: 16 },
    ],
    lamps: p.lamps, lampPower: 0.85, lampColour: 0xf4f8ff, counter: { x: 0.12, z: -2.3 }, counterZone: { x: [-1.7, 1.7], z: [-2.76, -1.85] },
    looks: [{ id: 'dog', name: 'who is asleep on the mat', at: [mx, 0.25, mz], from: [mx + 0.55, -1.5], wide: 0.7 }, { id: 'board', name: 'what has been handed in', at: [-2.4, 1.86, back + 0.05], from: [-2.4, -4.9], wide: 0.7 }],
    moves: ({ group, material, ...more }) => {
      const night = darkness(p.panes)({ group, material, ...more });
      // Asleep: in and out; and there is a tag in her ear, that says that she has been seen to.
      const fur = material('police-dog', { color: 0xb98a52, roughness: 1 }); const pale = material('police-dog-pale', { color: 0xead9bd, roughness: 1 }); const tag = material('police-dog-tag', { color: 0xf2c230, roughness: 0.6 }); const d = new THREE.Group(); d.name = 'dog'; d.position.set(mx, 0.025, mz); d.rotation.y = 0.35;
      const ball = (r, x, y, z, s, m = fur) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10).scale(...s), m); b.position.set(x, y, z); b.castShadow = true; d.add(b); return b; };
      const side = ball(0.2, 0, 0.13, 0, [1.55, 0.72, 0.95]); ball(0.15, -0.24, 0.12, -0.02, [1, 0.85, 1.05]); ball(0.105, 0.33, 0.115, 0.14, [1.05, 0.85, 0.95]); ball(0.056, 0.42, 0.085, 0.2, [1.4, 0.8, 0.9], pale); ball(0.017, 0.485, 0.1, 0.225, [1, 1, 1], material('police-dog-nose', { color: 0x1c1816, roughness: 0.5 })); for (const [x, z] of [[0.26, 0.24], [0.36, 0.06]]) ball(0.05, x, 0.16, z, [0.8, 1.1, 0.35]); ball(0.018, 0.28, 0.17, 0.262, [1, 1, 0.4], tag);
      for (const [x, z] of [[0.2, 0.27], [0.1, 0.24], [-0.2, 0.22]]) ball(0.045, x, 0.045, z, [2.3, 0.8, 0.9]); for (let k = 0; k < 8; k += 1) ball(0.032, -0.37 + k * 0.03, 0.05, 0.07 + Math.sin(k * 0.4) * 0.13, [1, 1, 1], k > 5 ? pale : fur); group.add(d);
      let t = 0; return (now) => { t += Math.min(now.dt ?? 0, 0.25); side.scale.set(1, 1 + 0.045 * Math.sin(t * 1.5), 1 + 0.02 * Math.sin(t * 1.5)); return night(now); };
    },
    greeting: (hour) => `🚓 “${hello(hour)}. ${hour >= 21 || hour < 6 ? 'You are up late, or early. We do not write that down.' : 'Is it a cow? It is mostly a cow.'}”`,
  };
}

/* -------------------------------------------------------------------- */
/* Where one pays for what is in the tank                                */
/* -------------------------------------------------------------------- */

function forecourt(kit, spec) {
  const { minX, maxX, back } = spec.room; const p = household(kit); const { block, cylinder, solid } = p; const { shelves } = pieces(kit);

  const [cx, cz] = [[-0.35, maxX], [-2.75, -2.15]]; block('green', cx, [0, 0.92], [cz[0] + 0.05, cz[1] - 0.05]); for (let i = 0; i < 4; i += 1) block('white', [cx[0] + 0.1 + i * 1.04, cx[0] + 1.06 + i * 1.04], [0.14, 0.8], [cz[1] - 0.05, cz[1] - 0.036]); block('steel', [cx[0] - 0.04, cx[1]], [0.92, 0.96], cz); solid('counter', [cx[0] - 0.05, maxX], cz, 1.1); solid('behind-counter', [cx[0] - 0.05, maxX], [back, cz[0]], 1.1);
  p.till(1.0, 0.96, -2.5); // It makes coffee, or a noise; as a rule it is both.
  block('black', [1.85, 2.3], [0.96, 1.48], [-2.7, -2.32]); block('steel', [1.88, 2.27], [0.96, 0.99], [-2.32, -2.22]); block('torchRed', [1.87, 2.28], [1.38, 1.44], [-2.32, -2.31]); for (const x of [1.98, 2.17]) cylinder('steel', 0.02, 0.014, 0.05, x, 1.22, -2.28, 8); cylinder('white', 0.032, 0.026, 0.075, 1.98, 0.99, -2.27, 10); for (let i = 0; i < 6; i += 1) cylinder('white', 0.034, 0.027, 0.02, 2.44, 0.96 + i * 0.02, -2.42, 10); kit.glowBox([2.02, 2.14], [1.3, 1.34], [-2.318, -2.312]);
  // Rolls, and what goes round and round until somebody buys it.
  block('steel', [2.62, 3.22], [0.96, 1.02], [-2.68, -2.3]); for (let i = 0; i < 4; i += 1) p.lying('chrome', 0.022, 0.54, 2.92, 1.045, -2.62 + i * 0.09, 'x', 8); for (let i = 0; i < 3; i += 1) p.lying('sausage', 0.02, 0.2, 2.8 + (i % 2) * 0.24, 1.085, -2.575 + i * 0.09, 'x', 8); kit.pane([2.62, 3.22], [1.02, 1.3], [-2.292, -2.286]); for (const [i, ink] of ['tomato', 'yellow', 'chinaBlue', 'mint', 'plum', 'crate'].entries()) { block('wood', [0.0 + i * 0.105, 0.09 + i * 0.105], [0.96, 1.02], [-2.36, -2.2]); for (let k = 0; k < 3; k += 1) block(ink, [0.012 + i * 0.105, 0.078 + i * 0.105], [1.02, 1.05 + k * 0.012], [-2.35 + k * 0.05, -2.31 + k * 0.05]); }
  // Behind him: what a car drinks when it has everything else.
  shelves('oils', [0.1, maxX - 0.2], [back, back + 0.3], [0.5, 0.95, 1.4, 1.85], { colour: 'steel', h: 2.15 }); for (const [r, y] of [0.5, 0.95, 1.4, 1.85].entries()) for (let i = 0; i < 13; i += 1) { if (noise(r * 11 + i * 3) < 0.14) continue; const x = 0.24 + i * 0.255; const ink = ['green', 'yellow', 'torchRed', 'chinaBlue', 'black', 'white'][Math.floor(noise(r * 5 + Math.floor(i / 3) * 7) * 5.99)]; if (r % 2) cylinder(ink, 0.055, 0.055, 0.19, x, y, back + 0.16, 10); else { block(ink, [x - 0.07, x + 0.07], [y, y + 0.24], [back + 0.1, back + 0.22]); block('white', [x - 0.05, x + 0.05], [y + 0.06, y + 0.15], [back + 0.22, back + 0.224]); cylinder('black', 0.02, 0.02, 0.03, x + 0.035, y + 0.24, back + 0.16, 7); } }
  // Cold, and lit up, so that one gets thirsty.
  const [fx, fz] = [[-1.75, -0.75], [back, back + 0.62]]; block('green', fx, [0, 0.16], fz); block('green', fx, [1.86, 2.08], fz); for (const x of [fx[0], fx[1] - 0.05]) block('green', [x, x + 0.05], [0.16, 1.86], fz); block('white', [fx[0] + 0.05, fx[1] - 0.05], [0.16, 1.86], [back, back + 0.03]); kit.glowBox([fx[0] + 0.08, fx[1] - 0.08], [1.8, 1.83], [back + 0.4, back + 0.46]); for (let r = 0; r < 4; r += 1) { const y = 0.2 + r * 0.41; block('steel', [fx[0] + 0.05, fx[1] - 0.05], [y - 0.015, y], [back + 0.03, back + 0.52]); for (let i = 0; i < 8; i += 1) p.bottle(fx[0] + 0.12 + i * 0.11, y, back + 0.42, [['leaf', 'amber'], ['torchRed', 'yellow'], ['sky', 'glass'], ['plum', 'leaf']][r][i > 3 ? 1 : 0], 1.05); } kit.pane([fx[0] + 0.05, fx[1] - 0.05], [0.16, 1.86], [back + 0.6, back + 0.606]); block('steel', [fx[1] - 0.12, fx[1] - 0.09], [0.8, 1.3], [back + 0.61, back + 0.64]); solid('cold', fx, fz, 2);
  // And ices, in a chest that hums.
  const [ix, iz] = [[minX + 0.06, minX + 0.72], [-3.5, -2.2]]; block('white', ix, [0.08, 0.84], iz); block('chinaBlue', [ix[1], ix[1] + 0.008], [0.3, 0.66], iz); block('steel', [ix[0] - 0.01, ix[1] + 0.01], [0.84, 0.88], [iz[0] - 0.01, iz[1] + 0.01]); kit.pane([ix[0] + 0.05, ix[1] - 0.05], [0.88, 0.9], [iz[0] + 0.05, iz[1] - 0.05]); for (let i = 0; i < 10; i += 1) block(['rose', 'yellow', 'mint', 'tomato', 'cream'][i % 5], [ix[0] + 0.08 + (i % 2) * 0.27, ix[0] + 0.3 + (i % 2) * 0.27], [0.882, 0.892], [iz[0] + 0.1 + Math.floor(i / 2) * 0.23, iz[0] + 0.28 + Math.floor(i / 2) * 0.23]); p.label('ice', 0.6, 0.3, ix[1] + 0.014, 0.48, -2.85, PI / 2, 'white'); solid('ices', ix, iz, 0.9);
  // The rack that one stands at while the others pay.
  const [sx, sz] = [[minX, minX + 0.34], [-1.9, -0.7]]; shelves('rack', sx, sz, [0.3, 0.68, 1.06, 1.44], { colour: 'steel', h: 1.7, posts: 1, facing: 'x' }); for (const [r, y] of [0.3, 0.68, 1.06, 1.44].entries()) p.packed([sz[0] + 0.05, sz[1] - 0.05], y, sx[0] + 0.19, 'z', 21 + r * 5, ['yellow', 'tomato', 'chinaBlue', 'crate', 'mint', 'plum', 'green']);
  // Four of them, that somebody was going to come back for.
  const [tx, tz] = [maxX - 0.45, -0.78]; for (let i = 0; i < 4; i += 1) { p.add(new THREE.TorusGeometry(0.23, 0.095, 8, 20).rotateX(PI / 2).translate(tx + (i % 2) * 0.02, 0.1 + i * 0.185, tz), 'black'); } solid('tyres', [tx - 0.34, maxX], [tz - 0.34, tz + 0.34], 0.8); for (const [i, ink] of ['olive', 'torchRed'].entries()) { const x = 2.55 + i * 0.3; block(ink, [x - 0.1, x + 0.1], [0, 0.42], [-0.72, -0.36]); block(ink, [x - 0.03, x + 0.03], [0.46, 0.49], [-0.66, -0.42]); for (const z of [-0.64, -0.44]) block(ink, [x - 0.02, x + 0.02], [0.42, 0.46], [z - 0.015, z + 0.015]); } solid('cans', [2.42, 3.0], [-0.75, FRONT], 0.5);
  p.sign('roads', 1.5, 1.05, -2.75, 1.66, back + 0.03, 0, 'wood'); p.light(maxX, -1.5, 3, 1.1, [1.0, 2.1], { cloth: null, trim: 'steelDark' }); clockOn(p, -0.3, 2.3, back + 0.03);
  p.lamp(-1.9, 2.35, -1.6, 'white'); p.lamp(1.4, 2.35, -1.5, 'white'); p.lamp(1.4, 2.35, -3.3, 'white');
  return {
    keeper: { x: 1.0, z: -3.25, figure: 'male', who: { figure: 'papa', tall: 1.73, build: 1.14, moustache: true, cap: true, extra: 0x2f7d54 }, look: { shirt: 0x2f7d54, apron: 0x2f7d54, trousers: 0x2c323c, hair: 0x9a948a } },
    guests: [{ at: [-1.2, -2.6], yaw: PI - 0.2, does: 'idle', talks: 0.7, sort: 'man', style: { figure: 'gio', top: 0x8a6a3a, bottom: 0x35373f, hair: 0x2a1d15 }, from: 8, to: 12 }, { at: [-2.55, -2.95], yaw: -PI / 2 + 0.2, does: 'idle', talks: 1.2, sort: 'girl', style: { figure: 'gogo', top: 0xc45a6a, bottom: 0x4a5a86, hair: 0x35231a }, from: 14, to: 19 }],
    lamps: p.lamps, lampPower: 0.85, lampColour: 0xf6faff, counter: { x: 1.0, z: -1.7 }, counterZone: { x: [-0.3, 2.9], z: [-2.12, -1.3] },
    looks: [{ id: 'roads', name: 'the road map', at: [-2.75, 1.6, back + 0.05], from: [-2.4, -3.72], wide: 0.7 }, { id: 'tyres', name: 'the four tyres', at: [tx, 0.5, tz], from: [2.0, -0.85], wide: 0.6 }],
    moves: darkness(p.panes),
    greeting: (hour) => `⛽ “${hello(hour)}. ${hour >= 22 || hour < 6 ? 'Come in, come in. Between two and four it is only me and the moths.' : 'Which pump? … Ah, you’ve come on foot. That I can’t fill up.'}”`,
  };
}

/** For khonirooms.js, which has the list. */
export const PUBLICS = {
  school1: {
    design: classroom, deep: 6.3, half: 4.4, tall: 3.0, door: 1.2, underfoot: 'wood', wall: halfway('#a9c4b4', '#5f8a78', '#f3efdf', 1.25), floor: () => parquet('#b08455', 'rgba(70,42,18,0.5)'), colours: { paint: '#e4c3a0', trim: '#8a5a3a' },
    cells: [{ kind: 'slate', w: 512, h: 205 }, { kind: 'alphabet', w: 512, h: 165 }, ...[0, 1, 2, 3].map(drawing)], draw: DRAWS,
  },
  school2: {
    design: gym, deep: 7.4, half: 4.9, tall: 3.4, door: 1.2, underfoot: 'wood', wall: halfway('#9db8cf', '#3f6f9a', '#f4f1e6', 1.5), floor: () => parquet('#c49a63', 'rgba(80,50,22,0.45)'), colours: { paint: '#e3cf9c', trim: '#3f6f9a' },
    cells: [{ kind: 'score', w: 320, h: 178 }, ...[1, 2, 3].map(drawing)], draw: DRAWS, more: { navy: '#22364f', goldLeaf: '#d1a63f', leather: '#7a4a2c' },
  },
  hospital: {
    design: hospital, deep: 6.6, half: 4.4, tall: 2.9, door: 1.2, underfoot: 'tile', wall: halfway('#b9d8d2', '#6fa8a0', '#f6f8f5', 1.35), floor: wiped('#dfe5e2', '#cfd9d6', ['#aebbb8', '#f4f7f5', '#93a8a4']), colours: { paint: '#dbe4e2', trim: '#8fb0b0' },
    cells: [board('საავადმყოფო', 'one after another', [['სართული 1', 'be looked at'], ['სართული 2', 'stay the night'], ['ბაღი', 'get better']], '#f4f8f6', '#2f5f5a', '#6fa8a0'), { kind: 'eyes', w: 200, h: 308 }, { kind: 'number', w: 240, h: 160 }, { ...label('ward', 'მხოლოდ სახელით', '#e8f2ef', '#2f5f5a'), w: 256, h: 58 }],
    draw: DRAWS, more: { mintDark: '#6fa8a0', navy: '#22364f' },
  },
  police: {
    design: station, deep: 6.2, half: 4.6, tall: 3.2, door: 1.2, underfoot: 'tile', wall: halfway('#dfe5ea', '#1f4f86', '#eef2f4', 0.3), floor: wiped('#b9c0c4', '#aeb6bb', ['#98a2a8', '#d2d8db', '#87929a']), colours: { paint: '#dfe3e3', trim: '#4f5a5f' },
    cells: [board('ნაპოვნია', 'handed in, and by whom', [['ქოლგა', 'umbrellas, 4'], ['გასაღები', 'keys, 9'], ['ძროხა', 'a cow, 1']], '#f6f9fb', '#1f4f86', '#6f8aa5'), { kind: 'number', w: 240, h: 160 }],
    draw: DRAWS, more: { policeBlue: '#1f4f86', wickerDark: '#7a5a3a' },
  },
  petrol: {
    design: forecourt, deep: 4.3, half: 3.95, tall: 2.7, door: 1.1, underfoot: 'tile', wall: halfway('#e9eee9', '#2f7d54', '#f6f7f2', 1.1), floor: wiped('#d8d6cc', '#cbc9be', ['#a8a69a', '#ecebe2', '#8f8d82']), colours: { paint: '#eceeea', trim: '#2f7d54' },
    cells: [{ kind: 'roads', w: 400, h: 280 }, { ...label('ice', 'ნაყინი', '#f3fbff', '#2f6fb0'), w: 160, h: 80 }], draw: DRAWS,
  },
};
