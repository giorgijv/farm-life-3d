/* offices.js — what is behind the two doors in Farm City that are not a shop's: the City
 * Hall's at the end of High Street, and the Police Station's.
 *
 * civic.js has put them up, and says where their doors are and how large they are from
 * outside; these are the same, less the walls. They are rooms as the ones in Khoni are
 * (khonirooms.js), out of the same kit, and nobody has them who has not been near one of
 * the doors. What there is over the counters is in counters.js, and what it does in
 * deeds.js.
 *
 * Both of them have something in them that goes. In the City Hall it is the works of the
 * clock in the tower, which hang all the way down into the hall; and it keeps the same
 * time in here as it does outside.
 */
import * as THREE from 'three';
import { hello, noise } from './interiors.js';
import { COLOURS, DRAWN, FRONT, PI, SERIF, canvasOf, write } from './roomkit.js';
import { darkness, household } from './homekit.js';
import { mural } from './khonitown.js';

const TAU = PI * 2;
const round = (g, x, y, rx, ry = rx, ink = null) => { if (ink) g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
const shape = (g, ink, points) => { g.fillStyle = ink; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };

/* -------------------------------------------------------------------- */
/* What is painted, and what is written                                  */
/* -------------------------------------------------------------------- */

/* Those who have sat upstairs, one after another. None of them has ever been anybody. */
const MAYORS = [
  { years: '1911 – 1924', coat: '#2c2a30', hair: '#4a3a2c', skin: '#dcb894', back: '#5a5040', beard: 1, hat: 1 },
  { years: '1924 – 1948', coat: '#3a3f33', hair: '#6a6a68', skin: '#e2c3a4', back: '#4a5a58', moustache: 1 },
  { years: '1948 – 1949', coat: '#4a3040', hair: '#2a2420', skin: '#d8b08c', back: '#6a5a48', bow: 1 },
  { years: '1949 – 1983', coat: '#2f4458', hair: '#c9c4ba', skin: '#e6c8ae', back: '#5b4a4a', bun: 1 },
  { years: '1983 –', coat: '#5a3a2a', hair: '#8a5a32', skin: '#dbb592', back: '#48584a', moustache: 1 },
];
const OF_THE_HALL = {
  /** In oils, and paid for by the one before. */
  mayor(g, c, spec, i) {
    const { x, y, w, h } = c; const m = MAYORS[i]; const cx = x + w / 2; const hy = y + h * 0.37;
    const v = g.createRadialGradient(cx, y + h * 0.4, 6, cx, y + h * 0.45, h * 0.7); v.addColorStop(0, m.back); v.addColorStop(1, '#1d1914'); g.fillStyle = v; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    if (m.bun) round(g, cx, y + h * 0.17, w * 0.12, h * 0.07, m.hair);
    round(g, cx, y + h * 0.92, w * 0.44, h * 0.33, m.coat); shape(g, '#efe9da', [[cx - w * 0.1, y + h * 0.58], [cx + w * 0.1, y + h * 0.58], [cx, y + h * 0.8]]); shape(g, m.skin, [[cx - w * 0.075, y + h * 0.46], [cx + w * 0.075, y + h * 0.46], [cx + w * 0.085, y + h * 0.62], [cx - w * 0.085, y + h * 0.62]]);
    if (m.bow) { shape(g, '#a8323a', [[cx, y + h * 0.63], [cx - w * 0.1, y + h * 0.59], [cx - w * 0.1, y + h * 0.67]]); shape(g, '#a8323a', [[cx, y + h * 0.63], [cx + w * 0.1, y + h * 0.59], [cx + w * 0.1, y + h * 0.67]]); } else shape(g, '#23303c', [[cx - w * 0.025, y + h * 0.6], [cx + w * 0.025, y + h * 0.6], [cx + w * 0.03, y + h * 0.78], [cx - w * 0.03, y + h * 0.78]]);
    round(g, cx, hy - h * 0.045, w * 0.188, h * 0.165, m.hair); round(g, cx, hy, w * 0.165, h * 0.155, m.skin); round(g, cx, hy - h * 0.125, w * 0.16, h * 0.055, m.hair); round(g, cx - w * 0.17, hy + h * 0.005, w * 0.024, h * 0.032, m.skin); round(g, cx + w * 0.17, hy + h * 0.005, w * 0.024, h * 0.032, m.skin);
    if (m.beard) { round(g, cx, hy + h * 0.115, w * 0.15, h * 0.085, m.hair); round(g, cx, hy + h * 0.07, w * 0.06, h * 0.02, m.skin); }
    for (const e of [-1, 1]) { round(g, cx + e * w * 0.066, hy - h * 0.012, w * 0.027, h * 0.013, '#f4efe4'); round(g, cx + e * w * 0.064, hy - h * 0.012, w * 0.013, h * 0.012, '#2b221a'); g.strokeStyle = m.hair; g.lineWidth = w * 0.02; g.beginPath(); g.moveTo(cx + e * w * 0.035, hy - h * 0.045); g.lineTo(cx + e * w * 0.1, hy - h * 0.05); g.stroke(); }
    g.strokeStyle = 'rgba(90,50,30,0.55)'; g.lineWidth = w * 0.014; g.beginPath(); g.moveTo(cx - w * 0.004, hy); g.lineTo(cx - w * 0.02, hy + h * 0.045); g.lineTo(cx + w * 0.012, hy + h * 0.05); g.stroke(); g.beginPath(); g.moveTo(cx - w * 0.042, hy + h * 0.086); g.quadraticCurveTo(cx, hy + h * (i === 2 ? 0.105 : 0.08), cx + w * 0.042, hy + h * 0.084); g.stroke();
    if (m.moustache) round(g, cx, hy + h * 0.066, w * 0.075, h * 0.017, m.hair);
    if (m.hat) { round(g, cx, hy - h * 0.145, w * 0.27, h * 0.026, '#17151a'); g.fillStyle = '#17151a'; g.fillRect(cx - w * 0.16, hy - h * 0.3, w * 0.32, h * 0.155); }
    g.fillStyle = 'rgba(255,240,200,0.07)'; shape(g, 'rgba(255,240,200,0.07)', [[x, y], [x + w * 0.5, y], [x, y + h * 0.6]]);
    g.fillStyle = '#b8923a'; g.fillRect(x + w * 0.2, y + h * 0.9, w * 0.6, h * 0.075); g.fillStyle = '#2c2008'; write(g, m.years, cx, y + h * 0.938, h * 0.056, w * 0.54, { family: SERIF });
    g.restore();
  },
  /** The city's own: a sheaf on green, as it is on the front of the building. */
  sheaf(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#2f5f45'; g.fillRect(x, y, w, h); g.fillStyle = '#e4c35a'; g.fillRect(x, y + h * 0.06, w, h * 0.05); g.fillRect(x, y + h * 0.89, w, h * 0.05);
    const [u, v] = [x + w / 2, y + h * 0.52]; g.strokeStyle = '#e4c35a'; g.lineCap = 'round';
    for (let i = -4; i <= 4; i += 1) { g.lineWidth = h * 0.022; g.beginPath(); g.moveTo(u + i * h * 0.03, v + h * 0.27); g.quadraticCurveTo(u + i * h * 0.012, v, u + i * h * 0.075, v - h * 0.24); g.stroke(); for (let k = 0; k < 3; k += 1) round(g, u + i * h * (0.052 + k * 0.012), v - h * (0.13 + k * 0.055), h * 0.017, h * 0.03, '#f0d678'); }
    g.fillStyle = '#a8323a'; g.fillRect(u - h * 0.1, v + h * 0.04, h * 0.2, h * 0.05);
  },
  runner(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#27445f'; g.fillRect(x, y, w, h); g.fillStyle = '#c9a24a'; for (const e of [0.07, 0.86]) g.fillRect(x + w * e, y, w * 0.07, h); g.fillStyle = 'rgba(255,255,255,0.05)'; for (let k = 0; k < h; k += 5) g.fillRect(x, y + k, w, 2);
  },
  /** What hangs over the counter, and what is by the stairs. */
  words(g, c, spec, [text, sub, ground, ink]) {
    const { x, y, w, h } = c; g.fillStyle = ground; g.fillRect(x, y, w, h); g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(x + 6, y + 6, w - 12, h - 12);
    g.fillStyle = ink; write(g, text, x + w / 2, y + h * (sub ? 0.38 : 0.52), h * (sub ? 0.34 : 0.42), w - 34, { family: SERIF }); if (sub) write(g, sub, x + w / 2, y + h * 0.72, h * 0.2, w - 34, { family: SERIF, weight: 'italic' });
  },
  papers(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#8a6a44'; g.fillRect(x, y, w, h);
    [[0.04, 0.06, 0.28, 0.42, '#f4efe0', 'FAIR'], [0.36, 0.05, 0.26, 0.3, '#f1e2b0', 'LOST'], [0.67, 0.08, 0.28, 0.4, '#dfe9e4', 'WATER'], [0.05, 0.55, 0.3, 0.38, '#f0dccf', 'CHOIR'], [0.4, 0.42, 0.24, 0.5, '#f4efe0', 'RATES'], [0.69, 0.56, 0.26, 0.36, '#f6ecd0', 'GEESE']].forEach(([a, b, p, q, ink, head], i) => {
      const [u, v, W, H] = [x + a * w, y + b * h, p * w, q * h]; g.save(); g.translate(u + W / 2, v + H / 2); g.rotate((noise(i * 3.1) - 0.5) * 0.09); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-W / 2 + 2, -H / 2 + 3, W, H); g.fillStyle = ink; g.fillRect(-W / 2, -H / 2, W, H); g.fillStyle = '#33302a'; write(g, head, 0, -H * 0.33, H * 0.15, W - 10);
      g.fillStyle = 'rgba(50,46,40,0.5)'; for (let k = 0; k < 5; k += 1) g.fillRect(-W * 0.38, -H * 0.13 + k * H * 0.11, W * (0.5 + noise(k + i * 7) * 0.26), 2); round(g, 0, -H / 2 + 5, 4, 4, ['#c8302b', '#2f6fb0', '#3f8a4a'][i % 3]); g.restore();
    });
  },
};
const OF_THE_POLICE = {
  words: OF_THE_HALL.words,
  /** Seen, and known by more than one name. */
  crow(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#efe4c4'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(120,90,40,0.10)'; for (let i = 0; i < 9; i += 1) round(g, x + noise(i * 3) * w, y + noise(i * 5) * h, 12 + noise(i) * 24, 8 + noise(i * 2) * 16);
    g.fillStyle = '#2a221a'; write(g, 'WANTED', x + w / 2, y + h * 0.11, h * 0.13, w - 26, { family: SERIF }); g.strokeStyle = '#2a221a'; g.lineWidth = 3; g.strokeRect(x + w * 0.13, y + h * 0.2, w * 0.74, h * 0.46);
    g.save(); g.beginPath(); g.rect(x + w * 0.13, y + h * 0.2, w * 0.74, h * 0.46); g.clip(); g.fillStyle = '#cfd6d2'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(60,70,70,0.35)'; g.lineWidth = 1.5; for (let k = 0; k < 6; k += 1) { g.beginPath(); g.moveTo(x, y + h * (0.24 + k * 0.08)); g.lineTo(x + w, y + h * (0.24 + k * 0.08)); g.stroke(); }
    const [u, v] = [x + w * 0.48, y + h * 0.47]; round(g, u, v + h * 0.03, w * 0.19, h * 0.095, '#8d9295'); shape(g, '#1f2226', [[u - w * 0.04, v - h * 0.04], [u - w * 0.36, v + h * 0.1], [u - w * 0.1, v + h * 0.1]]); round(g, u + w * 0.17, v - h * 0.07, w * 0.1, h * 0.065, '#1c1e22'); round(g, u + w * 0.1, v - h * 0.01, w * 0.09, h * 0.06, '#1c1e22'); shape(g, '#1c1e22', [[u + w * 0.25, v - h * 0.095], [u + w * 0.38, v - h * 0.06], [u + w * 0.25, v - h * 0.045]]); round(g, u + w * 0.2, v - h * 0.08, w * 0.02, h * 0.013, '#f4e7a8'); round(g, u + w * 0.203, v - h * 0.08, w * 0.01, h * 0.008, '#000');
    g.strokeStyle = '#1c1e22'; g.lineWidth = 4; for (const e of [-0.03, 0.05]) { g.beginPath(); g.moveTo(u + w * e, v + h * 0.11); g.lineTo(u + w * e, v + h * 0.19); g.stroke(); } g.restore();
    g.fillStyle = '#2a221a'; write(g, 'answers to “Peter”', x + w / 2, y + h * 0.74, h * 0.062, w - 30, { family: SERIF, weight: 'italic' }); write(g, 'REWARD: corn', x + w / 2, y + h * 0.86, h * 0.085, w - 30, { family: SERIF });
  },
  bill(g, c, spec, [head, lines, ink]) {
    const { x, y, w, h } = c; g.fillStyle = '#f4efe2'; g.fillRect(x, y, w, h); g.fillStyle = ink; g.fillRect(x, y, w, h * 0.26); g.fillStyle = '#fffaf0'; write(g, head, x + w / 2, y + h * 0.135, h * 0.13, w - 20);
    g.fillStyle = '#2d2a26'; lines.forEach((t, i) => write(g, t, x + w / 2, y + h * (0.4 + i * 0.16), h * 0.1, w - 18, { family: SERIF, weight: 'normal' }));
  },
  /** The district, with pins in it. */
  district(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#dfe5c8'; g.fillRect(x, y, w, h); g.fillStyle = '#c6d3a2'; for (let i = 0; i < 12; i += 1) round(g, x + noise(i * 2.3) * w, y + noise(i * 4.1) * h, 26 + noise(i) * 40, 18 + noise(i * 3) * 30); g.lineCap = 'round';
    for (const [ink, thick] of [['#8f8a78', 11], ['#fbf6e4', 7]]) { g.strokeStyle = ink; g.lineWidth = thick; for (const l of [[[0, 0.3], [0.3, 0.28], [0.62, 0.27], [0.98, 0.27]], [[0.32, 0.28], [0.36, 0.6], [0.3, 1]], [[0.62, 0.27], [0.66, 0.6], [0.94, 0.8]], [[0.36, 0.6], [0.66, 0.6]]]) { g.beginPath(); l.forEach(([a, b], i) => (i ? g.lineTo(x + a * w, y + b * h) : g.moveTo(x + a * w, y + b * h))); g.stroke(); } }
    for (let i = 0; i < 15; i += 1) { g.fillStyle = i % 4 ? '#b07a5a' : '#5a6f8a'; g.fillRect(x + w * (0.1 + (i % 8) * 0.105), y + h * (i < 8 ? 0.16 : 0.34), 15, 13); } round(g, x + w * 0.17, y + h * 0.72, w * 0.08, h * 0.08, '#7fb0c4');
    for (const [a, b, ink] of [[0.2, 0.5, '#c8302b'], [0.44, 0.44, '#c8302b'], [0.75, 0.5, '#2f6fb0'], [0.52, 0.8, '#c8302b'], [0.56, 0.84, '#c8302b'], [0.49, 0.86, '#c8302b'], [0.86, 0.7, '#2f6fb0']]) { round(g, x + a * w + 2, y + b * h + 3, 7, 6, 'rgba(0,0,0,0.3)'); round(g, x + a * w, y + b * h, 6.5, 6.5, ink); round(g, x + a * w - 2, y + b * h - 2, 2, 2, '#fff'); }
    g.strokeStyle = '#5d3b20'; g.lineWidth = 8; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
  },
};
const words = (key, w, h, ...arg) => ({ kind: 'words', key, w, h, arg });

/* -------------------------------------------------------------------- */
/* The City Hall                                                         */
/* -------------------------------------------------------------------- */

const marble = () => {
  const [c, g] = canvasOf(256, 256);
  for (let i = 0; i < 2; i += 1) for (let k = 0; k < 2; k += 1) {
    const dark = (i + k) % 2; g.fillStyle = dark ? '#7d8da0' : '#e7e3d8'; g.fillRect(i * 128, k * 128, 128, 128); g.save(); g.beginPath(); g.rect(i * 128, k * 128, 128, 128); g.clip();
    for (let n = 0; n < 7; n += 1) { g.strokeStyle = dark ? 'rgba(236,241,246,0.18)' : 'rgba(116,112,108,0.17)'; g.lineWidth = 0.8 + noise(n * 3 + i + k * 5) * 2.4; g.beginPath(); for (let q = 0; q < 5; q += 1) { const [a, b] = [i * 128 + q * 36 - 8, k * 128 + noise(n * 9 + q * 2.1 + i * 5 + k * 3) * 128]; if (q) g.lineTo(a, b); else g.moveTo(a, b); } g.stroke(); }
    g.restore(); g.strokeStyle = 'rgba(40,40,46,0.35)'; g.lineWidth = 1.5; g.strokeRect(i * 128 + 0.7, k * 128 + 0.7, 126.6, 126.6);
  }
  g.fillStyle = '#b08d3a'; for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256], [128, 128], [128, 0], [0, 128], [256, 128], [128, 256]]) shape(g, '#b08d3a', [[x, y - 11], [x + 11, y], [x, y + 11], [x - 11, y]]);
  return c;
};
/** Oak up to one's shoulder, and over it a blue that somebody chose in 1911. */
const panelled = () => mural(1.2, 3.4, (g, w, h) => {
  g.fillStyle = '#c3d2d6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 24; i += 1) round(g, noise(i * 3.7) * w, 1.4 + noise(i * 5.9) * 1.7, 0.05 + noise(i) * 0.1, 0.03 + noise(i * 2) * 0.05, i % 2 ? 'rgba(255,255,255,0.13)' : 'rgba(70,90,100,0.035)');
  g.fillStyle = '#7a5233'; g.fillRect(0, 0, w, 1.3);
  for (let k = 0; k < 2; k += 1) { const x = 0.06 + k * 0.6; for (const [a, b, ink] of [[0, 0, '#53351d'], [0.02, 0.02, '#8a5f3c'], [0.055, 0.055, '#6b4629'], [0.07, 0.07, '#7f5636']]) g.fillRect(...((g.fillStyle = ink), [x + a, 0.22 + b, 0.48 - a * 2, 0.9 - b * 2])); }
  g.fillStyle = 'rgba(50,28,12,0.12)'; for (let i = 0; i < 26; i += 1) g.fillRect(noise(i * 2.9) * w, 0.14, 0.006, 1.1);
  g.fillStyle = '#4c301a'; g.fillRect(0, 0, w, 0.13); g.fillStyle = '#5f3e22'; g.fillRect(0, 1.24, w, 0.05); g.fillStyle = '#8f6540'; g.fillRect(0, 1.29, w, 0.035);
  g.fillStyle = '#eef0ea'; g.fillRect(0, 3.02, w, 0.38); g.fillStyle = '#aebfc4'; g.fillRect(0, 3.0, w, 0.03); g.fillStyle = '#d3d8d2'; for (let k = 0; k < 12; k += 1) g.fillRect(k * 0.1 + 0.02, 3.12, 0.06, 0.1); g.fillStyle = '#b08d3a'; g.fillRect(0, 3.28, w, 0.02);
});

/* The works. A pendulum as long as this one goes there and back in two seconds and a half,
   and every tooth of the first wheel is one of those. */
const CLOCK = { z: 0.36, hang: 2.72, long: 1.5, swing: 0.085 };

function cityHall(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = household(kit); const { block, cylinder, solid, add } = p;

  /* ---- The clock ---- */
  const cz = back + CLOCK.z;
  block('oakDark', [-1.12, 1.12], [0, 0.5], [back, cz + 0.34]); block('oak', [-0.94, 0.94], [0.1, 0.4], [cz + 0.34, cz + 0.355]); block('oak', [-1.18, 1.18], [0.5, 0.56], [back, cz + 0.38]);
  block('soot', [-0.98, 0.98], [0.56, 3.06], [back, back + 0.02]); for (const e of [-1, 1]) { block('oakDark', [e * 1.03 - 0.08, e * 1.03 + 0.08], [0.56, 3.1], [back, cz + 0.32]); cylinder('brass', 0.03, 0.03, 2.4, e * 1.03, 0.6, cz + 0.35, 10); for (const y of [0.58, 2.98]) cylinder('brassDark', 0.055, 0.055, 0.05, e * 1.03, y, cz + 0.35, 10); }
  block('oakDark', [-1.2, 1.2], [3.06, 3.22], [back, cz + 0.4]); block('oak', [-1.28, 1.28], [3.22, 3.28], [back, cz + 0.46]); kit.pane([-0.95, 0.95], [0.58, 3.04], [cz + 0.3, cz + 0.31]);
  const wheel = (x, y, r, teeth, z = cz - 0.12, ink = 'brass') => { add(new THREE.TorusGeometry(r, r * 0.09, 5, 26).translate(x, y, z), ink); for (let i = 0; i < 5; i += 1) add(new THREE.BoxGeometry(r * 0.13, r * 1.9, 0.02).rotateZ((i / 5) * PI).translate(x, y, z), ink); for (let i = 0; i < teeth; i += 1) { const t = (i / teeth) * TAU; add(new THREE.BoxGeometry(r * 0.09, r * 0.16, 0.035).rotateZ(-t).translate(x + Math.sin(t) * r * 1.13, y + Math.cos(t) * r * 1.13, z), ink); } add(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.06, 10).rotateX(PI / 2).translate(x, y, z), 'brassDark'); };
  wheel(-0.46, 2.36, 0.3, 24); wheel(0.42, 2.5, 0.22, 18, cz - 0.16, 'brassDark'); wheel(0.6, 1.98, 0.15, 14, cz - 0.1); wheel(-0.68, 1.78, 0.13, 12, cz - 0.15, 'brassDark');
  block('iron', [-0.9, 0.9], [2.7, 2.76], [cz - 0.2, cz + 0.06]); block('iron', [-0.9, 0.9], [1.58, 1.62], [cz - 0.22, cz - 0.16]); cylinder('iron', 0.02, 0.02, 0.6, 0.42, 2.76, cz - 0.1, 8); // and that one goes on up, to the hands
  for (const [x, y, r] of [[-0.78, 0.78, 0.075], [0.8, 1.12, 0.06]]) { cylinder('cord', 0.007, 0.007, 2.7 - y - 0.4, x, y + 0.4, cz - 0.02, 5); cylinder('iron', r, r, 0.4, x, y, cz - 0.02, 12); cylinder('brassDark', r * 0.4, r * 1.02, 0.05, x, y + 0.4, cz - 0.02, 12); }
  solid('clock', [-1.28, 1.28], [back, cz + 0.42], 3.2);

  /* ---- The way up to it ---- */
  const [sx, sz, r, n] = [minX + 1.12, back + 1.12, 0.98, 13]; const rise = 0.225;
  cylinder('iron', 0.055, 0.055, 3.38, sx, 0, sz, 12); const rail = []; const tread = new THREE.ExtrudeGeometry(new THREE.Shape([[0.04, -0.05], [r, -0.24], [r, 0.24], [0.04, 0.05]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.035, bevelEnabled: false }).rotateX(PI / 2);
  for (let i = 0; i < n; i += 1) {
    const t = 0.5 + i * 0.44; const y = (i + 1) * rise; const g = tread.clone().rotateY(t + 0.23 - PI / 2).translate(sx, y, sz); add(g, i % 2 ? 'galv' : 'galvDark');
    const [x, z] = [sx + Math.sin(t + 0.23) * (r - 0.04), sz + Math.cos(t + 0.23) * (r - 0.04)]; if (y < 2.6) { cylinder('iron', 0.012, 0.012, 0.86, x, y, z, 6); rail.push(new THREE.Vector3(x, y + 0.86, z)); }
  }
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), 40, 0.02, 6), 'brass'); solid('stairs', [minX, sx + r + 0.04], [back, sz + r + 0.04], 2.4);
  { // A rope before it: one asks at the counter first.
    const at = [[sx - 0.35, sz + r + 0.26], [sx + 0.55, sz + r + 0.2]]; for (const [x, z] of at) { cylinder('brass', 0.022, 0.022, 0.86, x, 0, z, 10); cylinder('brassDark', 0.13, 0.14, 0.03, x, 0, z, 14); p.ball('brass', 0.045, x, 0.9, z, [1, 1, 1], 0, 1); }
    add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(at[0][0], 0.82, at[0][1]), new THREE.Vector3(sx + 0.1, 0.52, sz + r + 0.24), new THREE.Vector3(at[1][0], 0.82, at[1][1])), 12, 0.02, 7), 'velvet'); solid('rope', [sx - 0.5, sx + 0.7], [sz + r, sz + r + 0.4], 0.9);
    p.sign('tower', 0.62, 0.3, minX + 0.03, 1.72, sz + r + 0.42, PI / 2, 'brass');
  }

  /* ---- The counter, and what is behind it ---- */
  const [c0, c1, zc] = [2.0, maxX, back + 2.55];
  block('oakDark', [c0, c1], [0, 1.0], [zc, zc + 0.4]); for (let i = 0; i < 6; i += 1) block('oak', [c0 + 0.1 + i * 0.6, c0 + 0.6 + i * 0.6], [0.16, 0.86], [zc + 0.4, zc + 0.415]); block('marble', [c0 - 0.05, c1], [1.0, 1.05], [zc - 0.05, zc + 0.47]); block('brass', [c0, c1], [0.05, 0.11], [zc + 0.4, zc + 0.42]);
  block('oakDark', [c0, c0 + 0.32], [0, 1.0], [back, zc]); block('marble', [c0 - 0.05, c0 + 0.36], [1.0, 1.05], [back, zc]); solid('counter', [c0 - 0.05, c1], [zc - 0.05, zc + 0.47], 1.1); solid('counter-end', [c0 - 0.05, c0 + 0.36], [back, zc], 1.1);
  // A lamp with a green hat, a bell, a book as large as a paving stone, and something to stamp with.
  cylinder('brassDark', 0.09, 0.1, 0.025, c0 + 0.5, 1.05, zc + 0.1, 14); cylinder('brass', 0.012, 0.012, 0.34, c0 + 0.5, 1.07, zc + 0.1, 8); p.lying('greenGlass', 0.07, 0.3, c0 + 0.5, 1.42, zc + 0.14, 'x', 12); kit.glowBox([c0 + 0.38, c0 + 0.62], [1.345, 1.36], [zc + 0.1, zc + 0.18]);
  cylinder('oakDark', 0.07, 0.075, 0.02, c1 - 0.62, 1.05, zc + 0.24, 12); p.ball('brass', 0.055, c1 - 0.62, 1.075, zc + 0.24, [1, 0.75, 1], 0, 2); cylinder('brassDark', 0.01, 0.01, 0.03, c1 - 0.62, 1.115, zc + 0.24, 6);
  block('leather', [c1 - 1.86, c1 - 1.06], [1.05, 1.075], [zc - 0.02, zc + 0.36]); for (const e of [-1, 1]) block('paper', [c1 - 1.46 + (e < 0 ? -0.38 : 0.01), c1 - 1.46 + (e < 0 ? -0.01 : 0.38)], [1.075, 1.11], [zc, zc + 0.34]); block('ribbon', [c1 - 1.47, c1 - 1.45], [1.11, 1.114], [zc - 0.02, zc + 0.42]);
  for (let i = 0; i < 4; i += 1) { const t = i * 1.57; const [x, z] = [c0 + 1.05 + Math.sin(t) * 0.07, zc + 0.2 + Math.cos(t) * 0.07]; cylinder(['tomato', 'greenDark', 'walnutBrown', 'black'][i], 0.018, 0.026, 0.05, x, 1.1, z, 8); p.ball('woodDark', 0.018, x, 1.17, z, [1, 1.3, 1], 0, 1); } cylinder('iron', 0.1, 0.1, 0.04, c0 + 1.05, 1.05, zc + 0.2, 14);
  p.sign('counter', 1.5, 0.34, (c0 + c1) / 2 + 0.1, 2.84, back + 0.5, 0, 'brass'); for (const e of [-1, 1]) block('brassDark', [(c0 + c1) / 2 + 0.1 + e * 0.6 - 0.008, (c0 + c1) / 2 + 0.1 + e * 0.6 + 0.008], [3.0, 3.4], [back + 0.49, back + 0.51]);
  // Pigeon holes; and in every one of them something that is being dealt with.
  const [h0, h1, y0, y1] = [c0 + 0.7, c1 - 0.12, 0.86, 2.54]; const [cols, rows] = [9, 6]; const [cw, rh] = [(h1 - h0) / cols, (y1 - y0) / rows];
  block('oakDark', [h0 - 0.05, h1 + 0.05], [0, y0], [back, back + 0.36]); for (let i = 0; i < 4; i += 1) { const w = (h1 - h0) / 4; block('oak', [h0 + i * w + 0.03, h0 + (i + 1) * w - 0.03], [0.1, y0 - 0.1], [back + 0.36, back + 0.375]); p.ball('brass', 0.022, h0 + (i + 0.5) * w, 0.62, back + 0.39, [1, 1, 1], 0, 1); }
  block('oak', [h0 - 0.03, h1 + 0.03], [y0, y1], [back, back + 0.03]); for (let i = 0; i <= cols; i += 1) block('oakDark', [h0 + i * cw - 0.012, h0 + i * cw + 0.012], [y0, y1], [back, back + 0.3]); for (let k = 0; k <= rows; k += 1) block('oakDark', [h0 - 0.02, h1 + 0.02], [y0 + k * rh - 0.012, y0 + k * rh + 0.012], [back, back + 0.3]);
  for (let i = 0; i < cols; i += 1) for (let k = 0; k < rows; k += 1) { const s = noise(i * 7.3 + k * 3.7); const [x, y] = [h0 + (i + 0.5) * cw, y0 + k * rh + 0.012]; if (s < 0.12) continue; if (s < 0.5) for (let q = 0; q < 3; q += 1) p.lying(['paper', 'linen', 'cream'][(q + i) % 3], 0.034, 0.27, x + (q - 1) * 0.066, y + 0.036 + (q === 1 ? 0.03 : 0), back + 0.17, 'z', 7); else for (let q = 0; q < 2 + Math.floor(s * 5); q += 1) block(['paper', 'linen', 'sand', 'mint'][(q * 3 + k) % 4], [x - cw * 0.38, x + cw * (0.3 + noise(q + s * 9) * 0.08)], [y + q * 0.022, y + q * 0.022 + 0.018], [back + 0.04, back + 0.29]); }
  solid('pigeon-holes', [h0 - 0.06, h1 + 0.06], [back, back + 0.38], 2.6);

  /* ---- The city, as it was going to be ---- */
  const [mx, mz, mw, md] = [-2.7, -2.75, 2.3, 1.3]; const T = 0.84;
  block('oakDark', [mx - mw / 2, mx + mw / 2], [T - 0.1, T], [mz - md / 2, mz + md / 2]); p.legs('oakDark', [mx - mw / 2, mx + mw / 2], T - 0.1, [mz - md / 2, mz + md / 2], 0.045); block('lawn', [mx - mw / 2 + 0.05, mx + mw / 2 - 0.05], [T, T + 0.012], [mz - md / 2 + 0.05, mz + md / 2 - 0.05]);
  block('steelDark', [mx - 1.1, mx + 0.98], [T + 0.012, T + 0.016], [mz - 0.24, mz - 0.1]); block('steelDark', [mx - 0.32, mx - 0.2], [T + 0.012, T + 0.016], [mz - 0.1, mz + 0.6]); block('linen', [mx + 0.58, mx + 0.98], [T + 0.012, T + 0.02], [mz - 0.06, mz + 0.24]); cylinder('sky', 0.07, 0.07, 0.02, mx + 0.78, T + 0.02, mz + 0.09, 12); cylinder('linen', 0.012, 0.018, 0.06, mx + 0.78, T + 0.04, mz + 0.09, 6);
  [[-0.98, 0.15, 'tomato'], [-0.79, 0.12, 'cream'], [-0.62, 0.17, 'chinaBlue'], [-0.43, 0.13, 'sand'], [0.02, 0.15, 'teal'], [0.2, 0.12, 'brick'], [0.37, 0.16, 'cream']].forEach(([x, h, ink], i) => { block(ink, [mx + x - 0.075, mx + x + 0.075], [T + 0.012, T + h], [mz - 0.46, mz - 0.29]); block('woodDark', [mx + x - 0.085, mx + x + 0.085], [T + h, T + h + 0.012], [mz - 0.47, mz - 0.28]); if (i < 6) block(['mint', 'rose', 'sand', 'sky', 'cream', 'honey'][i], [mx + x - 0.07, mx + x + 0.07], [T + 0.012, T + 0.09 + (i % 3) * 0.02], [mz - 0.02, mz + 0.12]); });
  block('marble', [mx + 0.62, mx + 0.96], [T + 0.012, T + 0.17], [mz - 0.52, mz - 0.3]); for (let i = 0; i < 5; i += 1) cylinder('white', 0.008, 0.008, 0.13, mx + 0.69 + i * 0.05, T + 0.012, mz - 0.275, 6); block('marble', [mx + 0.75, mx + 0.83], [T + 0.17, T + 0.33], [mz - 0.45, mz - 0.37]); add(new THREE.ConeGeometry(0.055, 0.09, 8).translate(mx + 0.79, T + 0.375, mz - 0.41), 'copper');
  for (let i = 0; i < 26; i += 1) { const [a, b] = [noise(i * 3.3) * 2 - 1, noise(i * 5.7)]; const [x, z] = [mx + a * 1.0, mz + 0.2 + b * 0.36]; if (Math.abs(x - mx + 0.26) < 0.12 || (x > mx + 0.5 && z < mz + 0.3)) continue; cylinder('woodDark', 0.005, 0.005, 0.04, x, T + 0.012, z, 4); p.ball(i % 3 ? 'leaf' : 'herb', 0.03 + noise(i) * 0.014, x, T + 0.07, z, [1, 1.1, 1], 0, 1); }
  for (let i = 0; i < 5; i += 1) block('hayDark', [mx - 0.9, mx - 0.5], [T + 0.012, T + 0.02], [mz + 0.2 + i * 0.07, mz + 0.23 + i * 0.07]); add(new THREE.BoxGeometry(0.1, 0.07, 0.08).translate(mx - 0.98, T + 0.05, mz + 0.4), 'boxRed');
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.ball('brass', 0.028, mx + a * (mw / 2 - 0.02), T + 0.03, mz + b * (md / 2 - 0.02), [1, 1, 1], 0, 1); p.sign('plan', 0.5, 0.13, mx, T - 0.05, mz + md / 2 + 0.012, 0, 'brass'); solid('model', [mx - mw / 2, mx + mw / 2], [mz - md / 2, mz + md / 2], 1.2);

  /* ---- Round the walls ---- */
  MAYORS.forEach((_, i) => { const z = -0.86 - i * 0.7; block('goldLeaf', [minX, minX + 0.03], [1.5, 2.46], [z - 0.31, z + 0.31]); p.sign(`mayor:${i}`, 0.52, 0.86, minX + 0.035, 1.98, z, PI / 2, 'goldLeaf'); });
  for (const z of [-1.15, -2.95]) p.light(maxX, z, 3, 0.98, [1.42, 2.86], { cloth: ['navyCloth', 'navyDark'], trim: 'white', drawn: 0.12 });
  p.sign('papers', 1.16, 0.78, maxX - 0.03, 1.94, -2.05, -PI / 2, 'oakDark');
  block('oak', [maxX - 0.52, maxX - 0.08], [0.42, 0.47], [-2.95, -1.15]); block('oak', [maxX - 0.12, maxX - 0.07], [0.6, 1.0], [-2.95, -1.15]); for (const z of [-2.88, -2.05, -1.22]) { block('oakDark', [maxX - 0.49, maxX - 0.44], [0, 0.42], [z - 0.025, z + 0.025]); block('oakDark', [maxX - 0.12, maxX - 0.07], [0, 1.02], [z - 0.025, z + 0.025]); } solid('bench', [maxX - 0.55, maxX], [-3.0, -1.1], 1);
  for (const e of [-1, 1]) { const x = e * 1.62; cylinder('oakDark', 0.15, 0.18, 0.07, x, 0, back + 0.4, 14); cylinder('brass', 0.016, 0.018, 2.5, x, 0.06, back + 0.4, 8); p.ball('goldLeaf', 0.045, x, 2.6, back + 0.4, [1, 1.4, 1], 0, 1); p.sign('sheaf', 0.5, 0.78, x + e * 0.02, 2.1, back + 0.43, 0, 'greenDark'); block('brass', [x - 0.26, x + 0.3], [2.49, 2.51], [back + 0.42, back + 0.44]); solid('flag', [x - 0.2, x + 0.2], [back, back + 0.6], 2.5); }
  p.plant(maxX - 0.42, 0, -0.62, 1.6); solid('plant', [maxX - 0.72, maxX - 0.12], [-0.92, FRONT], 1.2); p.plant(minX + 0.45, 0, -4.62, 1.35); solid('plant', [minX + 0.18, minX + 0.72], [-4.86, -4.36], 1.1);
  cylinder('brassDark', 0.13, 0.11, 0.5, 1.25, 0, -0.42, 12, true); for (const [x, z, ink, t] of [[1.22, -0.44, 'black', 0.12], [1.29, -0.4, 'ribbon', -0.1]]) add(new THREE.CylinderGeometry(0.018, 0.035, 0.82, 7).rotateZ(t).translate(x, 0.5, z), ink); solid('umbrellas', [1.1, 1.4], [-0.56, -0.28], 0.8);
  p.top('runner', 1.3, 5.6, 0, 0, -3.1, 0.01, 'navyDark');
  for (const [x, z] of [[0, -2.1]]) { p.ring('brass', 0.62, 0.02, x, 2.78, z, 30); p.ring('brass', 0.34, 0.016, x, 3.0, z, 22); block('cord', [x - 0.01, x + 0.01], [3.0, 3.4], [z - 0.01, z + 0.01]); for (let i = 0; i < 8; i += 1) { const t = (i / 8) * TAU; kit.bulb(x + Math.cos(t) * 0.62, 2.84, z + Math.sin(t) * 0.62, 0.042); add(new THREE.CylinderGeometry(0.007, 0.007, 0.5, 4).rotateX(Math.sin(t) * 0.58).rotateZ(-Math.cos(t) * -0.58).translate(x + Math.cos(t) * 0.48, 2.98, z + Math.sin(t) * 0.48), 'brassDark'); } }

  return {
    keeper: { x: (c0 + c1) / 2 + 0.3, z: zc - 0.72, figure: 'female', who: { figure: 'eka', tall: 1.69, build: 1.0 }, look: { shirt: 0x35506b, apron: 0x35506b, trousers: 0x23303f, hair: 0x9a938a } },
    guests: [
      { at: [mx + 0.42, mz + md / 2 + 0.42], yaw: PI + 0.12, does: 'folded', talks: 1.8, sort: 'papa', style: { figure: 'papa', top: 0x6a5a48, bottom: 0x3a3a3c, hair: 0xd2cec6, cap: true }, from: 9, to: 16.5 },
      { at: [maxX - 0.31, -1.6], yaw: -PI / 2, does: 'sit', seat: 0.46, talks: 0.4, sort: 'bebia', style: { figure: 'bebia', top: 0x54688a, bottom: 0x2e3040, hair: 0xc9c4ba, scarf: true }, from: 8.5, to: 15 },
      { at: [maxX - 0.31, -2.42], yaw: -PI / 2, does: 'sit', seat: 0.46, talks: -0.6, sort: 'man', style: { figure: 'gio', top: 0x8a4a34, bottom: 0x33363c, hair: 0x2c2018 }, from: 10, to: 17 },
    ],
    lamps: [[0, 2.6, -2.1], [4.0, 2.5, -3.7], [-3.4, 2.6, -3.9]], lampPower: 0.72, lampColour: 0xffe2b8,
    counter: { x: 3.95, z: zc + 0.92 }, counterZone: { x: [c0 + 0.1, c1 - 0.3], z: [zc + 0.5, zc + 1.35] },
    looks: [
      { id: 'model', name: 'the model', at: [mx, 0.95, mz], from: [mx - 0.45, mz + md / 2 + 0.42], wide: 0.62 }, { id: 'mayors', name: 'the mayors', at: [minX + 0.05, 1.9, -1.7], from: [minX + 0.62, -1.5], wide: 0.8 },
      { id: 'clock', name: 'the works of the clock', at: [0, 1.7, cz], from: [0, back + 1.5], wide: 0.75 },
    ],
    moves: ({ group, material, mats, ...more }) => {
      const night = darkness(p.panes)({ group, material, mats, ...more }); const metal = material('pendulum', { color: 0xc9a227, roughness: 0.32, metalness: 0.55 });
      const rod = new THREE.Group(); rod.name = 'pendulum'; rod.position.set(0, CLOCK.hang, cz + 0.12); rod.add(new THREE.Mesh(new THREE.BoxGeometry(0.035, CLOCK.long, 0.012).translate(0, -CLOCK.long / 2, 0), metal), new THREE.Mesh(new THREE.SphereGeometry(0.2, 22, 12).scale(1, 1, 0.24).translate(0, -CLOCK.long, 0), metal)); group.add(rod);
      // And the wheel that it lets go of, a tooth at a time.
      const first = new THREE.Group(); first.name = 'escapement'; first.position.set(0.02, 2.02, cz - 0.04); first.add(new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.018, 5, 28), metal)); for (let i = 0; i < 4; i += 1) first.add(new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.4, 0.014).rotateZ((i / 4) * PI), metal)); const tooth = new THREE.ConeGeometry(0.016, 0.05, 4); for (let i = 0; i < 30; i += 1) { const m = new THREE.Mesh(tooth, metal); const t = (i / 30) * TAU; m.position.set(Math.sin(t) * 0.24, Math.cos(t) * 0.24, 0); m.rotation.z = -t - 0.5; first.add(m); } group.add(first);
      let t = 0; const PERIOD = TAU * Math.sqrt(CLOCK.long / 9.81);
      return (now) => {
        t += Math.min(now.dt ?? 0, 0.25); const beat = (t / PERIOD) * 2; const half = Math.floor(beat); const k = Math.min(1, (beat - half) / 0.12);
        rod.rotation.z = CLOCK.swing * Math.cos((t / PERIOD) * TAU); first.rotation.z = -((half + k) / 60) * TAU;
        return { ...night(now), pendulum: rod.rotation.z, period: PERIOD };
      };
    },
    greeting: (hour) => `🏛️ “${hello(hour)}. Mind the stairs, they are for the clock. Everything else is at the counter.”`,
  };
}

/* -------------------------------------------------------------------- */
/* The Police Station                                                    */
/* -------------------------------------------------------------------- */

const lino = () => {
  const [c, g] = canvasOf(256, 256); const inks = ['#6f7f76', '#d9d4c2'];
  for (let i = 0; i < 4; i += 1) for (let k = 0; k < 4; k += 1) { g.fillStyle = inks[(i + k) % 2]; g.fillRect(i * 64, k * 64, 64, 64); g.fillStyle = (i + k) % 2 ? 'rgba(90,80,60,0.14)' : 'rgba(235,240,230,0.16)'; for (let n = 0; n < 16; n += 1) g.fillRect(i * 64 + noise(n * 3 + i * 7 + k) * 60, k * 64 + noise(n * 5 + k * 11 + i) * 60, 4, 2); g.strokeStyle = 'rgba(30,34,30,0.28)'; g.lineWidth = 1; g.strokeRect(i * 64 + 0.5, k * 64 + 0.5, 63, 63); }
  return c;
};
/** In the two colours that such a place is always painted in. */
const gloss = () => mural(1.2, 2.9, (g, w, h) => {
  g.fillStyle = '#e6dfc9'; g.fillRect(0, 0, w, h); for (let i = 0; i < 18; i += 1) round(g, noise(i * 3.1) * w, 1.45 + noise(i * 5.3) * 1.3, 0.05 + noise(i) * 0.09, 0.03 + noise(i * 2) * 0.04, i % 2 ? 'rgba(255,255,255,0.14)' : 'rgba(120,96,50,0.045)');
  g.fillStyle = '#37536a'; g.fillRect(0, 0, w, 1.2); g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 0.62, w, 0.3); g.fillStyle = 'rgba(230,220,200,0.35)'; for (let i = 0; i < 7; i += 1) g.fillRect(noise(i * 4.7) * w, 0.14 + noise(i * 2.9) * 0.4, 0.02 + noise(i) * 0.05, 0.006); g.fillStyle = '#1d2a36'; g.fillRect(0, 1.2, w, 0.035); g.fillRect(0, 0, w, 0.1);
});

function policeStation(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = household(kit); const { block, cylinder, solid, add } = p;

  /* ---- The desk, which is as high as one's chin if one has done something ---- */
  const [d1, z0, z1] = [1.62, -2.98, -2.52];
  block('oakDark', [minX, d1], [0, 1.1], [z0, z1]); for (let i = 0; i < 4; i += 1) block('oak', [minX + 0.08 + i * 0.52, minX + 0.52 + i * 0.52], [0.18, 0.94], [z1, z1 + 0.016]); block('oak', [minX, d1 + 0.05], [1.1, 1.15], [z0 - 0.03, z1 + 0.09]); block('brass', [minX, d1], [0.07, 0.12], [z1, z1 + 0.02]); solid('desk', [minX, d1 + 0.05], [z0 - 0.03, z1 + 0.09], 1.2);
  block('leather', [0.3, 1.0], [1.15, 1.165], [-2.9, -2.56]); for (const e of [-1, 1]) block('paper', [0.65 + (e < 0 ? -0.31 : 0.01), 0.65 + (e < 0 ? -0.01 : 0.31)], [1.165, 1.19], [-2.87, -2.59]); block('black', [-0.32, -0.06], [1.15, 1.22], [-2.86, -2.66]); p.lying('black', 0.026, 0.26, -0.19, 1.27, -2.76, 'x', 10); for (const e of [-1, 1]) p.ball('black', 0.045, -0.19 + e * 0.13, 1.26, -2.76, [0.8, 1, 1], 0, 1); cylinder('cream', 0.05, 0.05, 0.012, -0.19, 1.215, -2.72, 14);
  cylinder('brassDark', 0.08, 0.09, 0.025, 1.36, 1.15, -2.82, 14); cylinder('brass', 0.011, 0.011, 0.32, 1.36, 1.17, -2.82, 8); p.lying('greenGlass', 0.065, 0.28, 1.36, 1.5, -2.78, 'x', 12); kit.glowBox([1.25, 1.47], [1.43, 1.444], [-2.82, -2.74]); cylinder('white', 0.04, 0.034, 0.09, 1.12, 1.15, -2.66, 12); cylinder('espresso', 0.034, 0.034, 0.006, 1.12, 1.235, -2.66, 12); p.plate(0.08, 1.15, -2.64, 0.1); p.lying('crust', 0.035, 0.07, 0.08, 1.195, -2.64, 'x', 10);
  p.gate([d1 + 0.05, 2.28], -2.74, 'oak'); solid('gate', [d1 + 0.05, 2.3], [-2.8, -2.68], 0.9);

  /* ---- Behind it: what is known, and what it was won with ---- */
  p.sign('district', 1.5, 1.05, 0.44, 1.92, back + 0.04, 0, 'woodDark');
  [[-0.24, 1.3], [0.24, 1.3], [0.72, 1.06]].forEach(([x, h], i) => { block('fileGreen', [x - 0.22, x + 0.22], [0.03, h], [back, back + 0.52]); const n = Math.round(h / 0.32); for (let k = 0; k < n; k += 1) { const y = 0.07 + k * (h - 0.08) / n; block('fileDark', [x - 0.2, x + 0.2], [y, y + (h - 0.08) / n - 0.03], [back + 0.52, back + 0.535]); block('steelDark', [x - 0.05, x + 0.05], [y + 0.14, y + 0.16], [back + 0.535, back + 0.56]); block('paper', [x - 0.045, x + 0.045], [y + 0.19, y + 0.23], [back + 0.535, back + 0.54]); } if (i === 1) return; }); solid('files', [-0.48, 0.96], [back, back + 0.58], 1.3);
  // The cup, from the year of the rope.
  cylinder('walnutBrown', 0.09, 0.1, 0.06, 0.72, 1.06, back + 0.26, 14); cylinder('goldLeaf', 0.025, 0.05, 0.1, 0.72, 1.12, back + 0.26, 12); add(new THREE.LatheGeometry([[0.02, 0], [0.08, 0.05], [0.1, 0.13], [0.105, 0.2], [0.095, 0.2]].map(([a, b]) => new THREE.Vector2(a, b)), 18).toNonIndexed().translate(0.72, 1.2, back + 0.26), 'goldLeaf'); for (const e of [-1, 1]) add(new THREE.TorusGeometry(0.05, 0.01, 5, 12).translate(0.72 + e * 0.115, 1.32, back + 0.26), 'goldLeaf');
  p.plant(-0.26, 1.3, back + 0.26, 0.7); // which has seen everything
  // What they are called up on.
  const [rx, rz] = [minX + 0.24, -3.95]; block('wood', [minX, minX + 0.5], [0.68, 0.72], [rz - 0.42, rz + 0.42]); p.legs('woodDark', [minX, minX + 0.5], 0.68, [rz - 0.42, rz + 0.42]); block('fileDark', [minX + 0.04, minX + 0.36], [0.72, 1.06], [rz - 0.32, rz + 0.3]); for (let i = 0; i < 3; i += 1) add(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 12).rotateZ(PI / 2).translate(minX + 0.37, 0.82, rz - 0.2 + i * 0.12), 'cream'); block('black', [minX + 0.36, minX + 0.366], [0.9, 1.02], [rz - 0.02, rz + 0.24]); kit.glowBox([minX + 0.362, minX + 0.37], [0.95, 0.97], [rz - 0.26, rz - 0.08]); cylinder('steelDark', 0.04, 0.045, 0.02, rx + 0.16, 0.72, rz + 0.36, 10); cylinder('steelDark', 0.008, 0.008, 0.18, rx + 0.16, 0.74, rz + 0.36, 6); p.ball('steelDark', 0.03, rx + 0.16, 0.94, rz + 0.36, [1, 1.2, 1], 0, 1); solid('radio', [minX, minX + 0.52], [rz - 0.44, rz + 0.44], 1.1);

  /* ---- The cell. There is somebody in it, and they have asked to be ---- */
  const [c0, cz] = [2.3, -3.42]; const bars = (x, z) => cylinder('iron', 0.0135, 0.0135, 2.34, x, 0.05, z, 6);
  for (let x = c0; x <= maxX - 0.03; x += 0.115) if (x < 2.52 || x > 3.24) bars(x, cz); for (let z = cz - 0.115; z > back + 0.03; z -= 0.115) bars(c0, z); for (const y of [0.05, 1.18, 2.36]) { block('iron', [y === 1.18 ? 3.22 : c0, maxX], [y - 0.025, y + 0.025], [cz - 0.02, cz + 0.02]); if (y === 1.18) block('iron', [c0, 2.52], [y - 0.025, y + 0.025], [cz - 0.02, cz + 0.02]); block('iron', [c0 - 0.02, c0 + 0.02], [y - 0.025, y + 0.025], [back, cz]); }
  // Its door stands open. It has since the lock was oiled, and nobody has said that it should not.
  { const t = 0.3; const go = (u) => [3.27 + Math.cos(t) * u, cz + 0.05 + Math.sin(t) * u]; for (let u = 0.06; u <= 0.72; u += 0.12) bars(...go(u)); for (const y of [0.1, 1.18, 2.3]) { const [x, z] = go(0.36); add(new THREE.BoxGeometry(0.74, 0.05, 0.03).rotateY(-t).translate(x, y, z), 'iron'); } const [x, z] = go(0.67); add(new THREE.BoxGeometry(0.1, 0.18, 0.06).rotateY(-t).translate(x, 1.18, z), 'brassDark'); }
  solid('bars', [c0 - 0.03, maxX], [cz - 0.05, cz + 0.05], 2.4); solid('door-of-it', [3.24, 4.02], [cz, cz + 0.32], 2.4); solid('cell', [c0 - 0.03, maxX], [back, cz], 2.4);
  p.light(maxX, -4.45, 3, 0.7, [1.8, 2.36], { cloth: null, trim: 'steelDark', bars: true });
  block('galvDark', [2.62, maxX - 0.06], [0.36, 0.4], [back + 0.06, back + 0.78]); p.legs('iron', [2.62, maxX - 0.06], 0.36, [back + 0.06, back + 0.78]); block('linen', [2.64, maxX - 0.08], [0.4, 0.5], [back + 0.08, back + 0.76]); block('wine', [2.64, 3.66], [0.5, 0.53], [back + 0.06, back + 0.79]); block('cream', [2.64, 3.66], [0.5, 0.535], [back + 0.6, back + 0.64]); p.ball('white', 0.18, maxX - 0.34, 0.55, back + 0.42, [1, 0.42, 1.4], 0, 2);
  p.sign('home', 0.6, 0.4, 3.3, 1.72, back + 0.03, 0, 'wood'); cylinder('terracotta', 0.1, 0.07, 0.05, 2.62, 0.03, -3.72, 12); cylinder('meat', 0.08, 0.08, 0.01, 2.62, 0.07, -3.72, 12); cylinder('white', 0.09, 0.07, 0.04, 2.9, 0.03, -3.68, 12); cylinder('sky', 0.075, 0.075, 0.008, 2.9, 0.062, -3.68, 12);
  // And a bicycle, that nobody has asked for since the spring.
  { const [bx, bz] = [maxX - 0.2, -4.35]; for (const z of [bz - 0.5, bz + 0.5]) { add(new THREE.TorusGeometry(0.31, 0.018, 6, 24).rotateY(PI / 2).translate(bx, 0.33, z), 'tyre'); for (let i = 0; i < 6; i += 1) add(new THREE.BoxGeometry(0.006, 0.6, 0.006).rotateX((i / 6) * PI).translate(bx, 0.33, z), 'chrome'); }
    const tube = (a, b, ink = 'boxRed', r = 0.014) => { const [u, v] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]; const g = new THREE.CylinderGeometry(r, r, u.distanceTo(v), 7); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().sub(u).normalize())); const m = u.add(v).multiplyScalar(0.5); add(g.translate(m.x, m.y, m.z), ink); };
    tube([bx, 0.33, bz - 0.5], [bx, 0.8, bz - 0.36]); tube([bx, 0.75, bz - 0.36], [bx, 0.36, bz + 0.06]); tube([bx, 0.74, bz - 0.36], [bx, 0.78, bz + 0.24]); tube([bx, 0.36, bz + 0.06], [bx, 0.33, bz + 0.5]); tube([bx, 0.36, bz + 0.06], [bx, 0.8, bz + 0.26]); tube([bx, 0.33, bz + 0.5], [bx, 0.76, bz + 0.25]); tube([bx, 0.78, bz - 0.35], [bx, 0.92, bz - 0.33], 'chrome'); tube([bx - 0.22, 0.95, bz - 0.28], [bx + 0.12, 0.95, bz - 0.28], 'chrome', 0.011); p.ball('leather', 0.1, bx, 0.84, bz + 0.28, [0.6, 0.35, 1.2], 0, 1); block('paper', [bx - 0.05, bx + 0.05], [0.6, 0.7], [bz - 0.02, bz - 0.014]); }

  /* ---- On this side of the desk ---- */
  block('oak', [maxX - 0.46, maxX - 0.06], [0.42, 0.47], [-2.7, -1.05]); block('oak', [maxX - 0.1, maxX - 0.05], [0.62, 0.98], [-2.7, -1.05]); for (const z of [-2.62, -1.88, -1.13]) { block('iron', [maxX - 0.43, maxX - 0.39], [0, 0.42], [z - 0.02, z + 0.02]); block('iron', [maxX - 0.1, maxX - 0.06], [0, 0.98], [z - 0.02, z + 0.02]); } solid('bench', [maxX - 0.48, maxX], [-2.75, -1.0], 1);
  block('wickerDark', [maxX - 0.03, maxX], [1.3, 2.42], [-2.72, -1.02]); p.sign('crow', 0.62, 0.92, maxX - 0.035, 1.87, -1.44, -PI / 2, 'paper'); p.sign('bill:lamb', 0.42, 0.42, maxX - 0.035, 2.12, -2.06, -PI / 2, 'paper'); p.sign('bill:bell', 0.42, 0.42, maxX - 0.035, 1.62, -2.1, -PI / 2, 'paper'); p.sign('bill:storm', 0.36, 0.44, maxX - 0.035, 1.96, -2.5, -PI / 2, 'paper');
  // Something that says that it makes coffee.
  const [kx, kz] = [minX + 0.32, -0.62]; block('fileDark', [minX + 0.02, minX + 0.6], [0, 1.72], [kz - 0.3, kz + 0.32]); block('boxRed', [minX + 0.6, minX + 0.62], [1.2, 1.66], [kz - 0.28, kz + 0.3]); kit.glowBox([minX + 0.62, minX + 0.628], [1.34, 1.54], [kz - 0.2, kz + 0.22]); block('black', [minX + 0.6, minX + 0.612], [0.62, 1.02], [kz - 0.2, kz + 0.08]); cylinder('white', 0.035, 0.028, 0.08, kx + 0.3, 0.64, kz - 0.06, 10); for (let i = 0; i < 4; i += 1) block('cream', [minX + 0.6, minX + 0.625], [0.7 + i * 0.09, 0.75 + i * 0.09], [kz + 0.15, kz + 0.25]); p.sign('coffee', 0.4, 0.12, minX + 0.632, 1.44, kz + 0.01, PI / 2, 'boxRed'); solid('machine', [minX, minX + 0.66], [kz - 0.32, FRONT], 1.8);
  block('steelDark', [minX, minX + 0.03], [1.5, 1.62], [-1.95, -1.2]); [['navyCloth', -1.32], ['navyDark', -1.55], ['ribbon', -1.8]].forEach(([ink, z], i) => add(new THREE.CylinderGeometry(0.05, 0.14, 0.72 - i * 0.14, 9).scale(0.6, 1, 1).translate(minX + 0.12, 1.18 + i * 0.07, z), ink)); add(new THREE.CylinderGeometry(0.11, 0.12, 0.07, 14).translate(minX + 0.14, 1.66, -1.32), 'navyDark'); add(new THREE.CylinderGeometry(0.15, 0.15, 0.014, 16).translate(minX + 0.17, 1.625, -1.32), 'black');
  p.sign('clock', 0.4, 0.4, 1.86, 2.36, back + 0.03, 0, 'cream');

  const [fx, fz, fy] = [0.24, back + 0.26, 1.3]; cylinder('steelDark', 0.1, 0.12, 0.03, fx, fy, fz, 16); cylinder('chromeDark', 0.013, 0.013, 0.24, fx, fy + 0.03, fz, 8);
  const cat = [2.98, 0.55, back + 0.42];
  return {
    keeper: { x: 0.62, z: -3.58, figure: 'male', who: { figure: 'zaza', tall: 1.79, build: 1.16, moustache: true, cap: true, extra: 0x1f2c44 }, look: { shirt: 0x2f4466, apron: 0x2f4466, trousers: 0x1f2a3c, hair: 0x5a5048 } },
    guests: [
      { at: [maxX - 0.27, -1.42], yaw: -PI / 2, does: 'sit', seat: 0.46, talks: 0.5, sort: 'man', style: { figure: 'keeper', top: 0x7a6a3f, bottom: 0x3a3a34, hair: 0x4a3a2c, cap: true }, from: 9, to: 19 },
      { at: [1.42, back + 1.0], yaw: PI + 0.5, does: 'idle', talks: 1.5, sort: 'woman', style: { figure: 'lali', top: 0x2f4466, bottom: 0x1f2a3c, hair: 0x3a2618 }, from: 8, to: 20 },
    ],
    lamps: [[1.7, 2.4, -1.75], [0.7, 2.3, -3.9], [3.3, 2.2, -4.2]], lampPower: 0.62, lampColour: 0xfff0d4,
    counter: { x: 0.62, z: -2.02 }, counterZone: { x: [minX + 0.3, d1], z: [z1 + 0.12, -1.55] },
    looks: [
      { id: 'board', name: 'the board', at: [maxX - 0.05, 1.8, -1.8], from: [maxX - 0.95, -1.75], wide: 0.6 },
      { id: 'cup', name: 'the cup', at: [0.72, 1.35, back + 0.3], from: [1.96, -2.2], wide: 0.4 }, { id: 'cell', name: 'whoever is in the cell', at: [3.0, 0.7, -4.6], from: [2.62, -2.98], wide: 0.55 },
    ],
    moves: ({ group, material, mats, ...more }) => {
      const night = darkness(p.panes)({ group, material, mats, ...more });
      // It looks over the whole room, from the one side to the other, and has never found anything.
      const steel = material('fan', { color: 0xb9bec0, roughness: 0.35, metalness: 0.4 }); const teal = material('fan-blades', { color: 0x4f9a94, roughness: 0.5 }); const fan = new THREE.Group(); fan.name = 'fan'; fan.position.set(fx, fy + 0.4, fz); const of = (g, m = steel, into = fan) => { const one = new THREE.Mesh(g, m); one.castShadow = true; into.add(one); return one; };
      of(new THREE.CylinderGeometry(0.05, 0.035, 0.13, 12).rotateX(PI / 2).translate(0, 0, -0.03), teal); for (const [r, z] of [[0.17, 0.09], [0.17, 0.03], [0.11, 0.115], [0.055, 0.125]]) of(new THREE.TorusGeometry(r, 0.005, 5, 26).translate(0, 0, z)); for (let i = 0; i < 6; i += 1) of(new THREE.BoxGeometry(0.34, 0.005, 0.005).rotateZ((i / 6) * PI).translate(0, 0, 0.11));
      const blades = new THREE.Group(); blades.position.z = 0.06; fan.add(blades); for (let i = 0; i < 4; i += 1) of(new THREE.CircleGeometry(0.07, 12).scale(1, 0.72, 1).rotateX(0.5).translate(0.085, 0, 0).rotateZ((i / 4) * TAU), teal, blades); teal.side = THREE.DoubleSide; group.add(fan);
      // Asleep, and it goes in and out.
      const fur = material('cat', { color: 0xc98a4a, roughness: 1 }); const pale = material('cat-pale', { color: 0xf0e4cf, roughness: 1 }); const c = new THREE.Group(); c.name = 'cat'; c.position.set(...cat); c.rotation.y = 0.5;
      const ball = (r, x, y, z, s, m = fur, into = c) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10).scale(...s), m); b.position.set(x, y, z); into.add(b); return b; };
      const side = ball(0.17, 0, 0.1, 0, [1.3, 0.68, 1]); ball(0.082, 0.19, 0.09, 0.09, [1, 0.88, 1]); ball(0.036, 0.255, 0.07, 0.125, [1, 0.7, 1], pale); for (const e of [-0.045, 0.04]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.05, 4), fur); ear.position.set(0.19 - e * 0.5, 0.17, 0.09 + e); c.add(ear); } for (let k = 0; k < 11; k += 1) ball(0.03, 0.02 + Math.cos(0.3 + k * 0.23) * 0.225, 0.045, Math.sin(0.3 + k * 0.23) * 0.185, [1, 1, 1], k > 8 || k === 4 ? pale : fur); for (const x of [-0.08, 0.02]) ball(0.02, x, 0.205, 0, [0.9, 0.35, 5], pale); group.add(c);
      let t = 0;
      return (now) => { t += Math.min(now.dt ?? 0, 0.25); fan.rotation.y = 0.35 + 0.85 * Math.sin(t * 0.6); blades.rotation.z = -t * 19; side.scale.set(1, 1 + 0.05 * Math.sin(t * 1.7), 1 + 0.02 * Math.sin(t * 1.7)); return { ...night(now), fan: fan.rotation.y }; };
    },
    greeting: (hour) => `🚓 “${hello(hour)}. Has something happened? … No? Then come in, and shut the door.”`,
  };
}

/* -------------------------------------------------------------------- */

const MORE = { oak: '#8a5f3c', oakDark: '#53351d', goldLeaf: '#d1a63f', wine: '#6e1c26', navyCloth: '#2f4a6b', navyDark: '#22364f', greenGlass: '#2c7a54', lawn: '#8fae62', fileGreen: '#5f7064', fileDark: '#4a5850' };
const CELLS = [{ kind: 'mat', w: 256, h: 104 }];
const OFFICES = {
  hall: {
    design: cityHall, tall: 3.4, door: 1.5, underfoot: 'tile', walls: panelled, ground: marble, sill: 'oak', colours: { paint: '#cfc7b2', trim: '#53351d' },
    cells: [...MAYORS.map((_, i) => ({ kind: 'mayor', key: `mayor:${i}`, w: 190, h: 314, arg: i })), { kind: 'sheaf', w: 160, h: 250 }, { kind: 'runner', w: 128, h: 448 }, { kind: 'papers', w: 420, h: 282 }, words('counter', 400, 90, 'ALL MATTERS', 'one after another, please', '#24384c', '#e6cf8a'), words('tower', 250, 120, 'TO THE CLOCK', 'and the roof', '#d8bd6a', '#2c2008'), words('plan', 260, 68, 'FARM CITY, one day', null, '#d8bd6a', '#2c2008')],
    draw: OF_THE_HALL,
  },
  police: {
    design: policeStation, tall: 2.9, door: 1.2, from: -0.5, underfoot: 'tile', walls: gloss, ground: lino, sill: 'oak', colours: { paint: '#8e3b2a', trim: '#22364f' }, // the other half of the house is where the cars are
    cells: [{ kind: 'crow', w: 250, h: 372 }, { kind: 'district', w: 448, h: 314 }, { kind: 'clock', w: 120, h: 120 }, { kind: 'bill', key: 'bill:lamb', w: 200, h: 200, arg: ['LOST', ['One lamb, white.', 'Follows anybody.', 'Has been found.'], '#3f7a4a'] }, { kind: 'bill', key: 'bill:bell', w: 200, h: 200, arg: ['HAVE YOU', ['got a bell on', 'your bicycle?', 'We have.'], '#a8323a'] }, { kind: 'bill', key: 'bill:storm', w: 170, h: 208, arg: ['STORM', ['Animals in.', 'Washing in.', 'You as well.'], '#2f4a6b'] }, words('home', 250, 166, 'Home', 'sweet home', '#f4ecd8', '#a8323a'), words('coffee', 200, 60, 'COFFEE', null, '#a8323a', '#fff4dc')],
    draw: OF_THE_POLICE,
  },
};

/** The room behind one of the two: `at` is what civic.js says of the house (report). */
export function officeOf(id, name, at) {
  const o = OFFICES[id]; const half = at.half - 0.16;
  const [s, c] = [at.faceX, at.faceZ]; const out = at.half === undefined ? 0 : at.deep / 2;
  return {
    id, name, kind: id, design: o.design,
    x: at.x + s * out, z: at.z + c * out, yaw: Math.atan2(s, c),
    room: { minX: o.from ?? -half, maxX: half, back: 0.16 - at.deep }, tall: o.tall, sill: o.sill, door: { x: at.along, w: o.door },
    colours: o.colours, floor: 'boards', underfoot: o.underfoot, walls: o.walls, ground: o.ground,
    cells: [...CELLS, ...o.cells], draw: { ...DRAWN, ...o.draw, mat: welcome }, paint: { ...COLOURS, ...MORE }, wide: true,
  };
}
function welcome(g, c) {
  const { x, y, w, h } = c; g.fillStyle = '#8a7a5c'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let k = 0; k < h; k += 4) g.fillRect(x, y + k, w, 1); g.strokeStyle = '#4a3f2c'; g.lineWidth = 7; g.strokeRect(x + 6, y + 6, w - 12, h - 12); g.fillStyle = '#3a3122'; write(g, 'FARM CITY', x + w / 2, y + h / 2, 38, w - 44, { family: SERIF });
}
