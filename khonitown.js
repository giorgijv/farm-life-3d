/* khonitown.js — the insides of what in Khoni belongs to everybody: the church, the
 * museum, the theatre and the town hall.
 *
 * They are rooms as the shops' are (khonirooms.js), in the same frame and out of the same
 * kit, and fetched with them. What is different is that something goes on in them: a
 * candle that somebody has put up is there until the evening, a curtain is open or it is
 * not. That is made and moved by `moves`, once for every picture drawn. And that there
 * are things to be looked at (`looks`): what there is to say about them is in counters.js.
 */
import * as THREE from 'three';
import { PLAYS, playOf } from './counters.js';
import { hello, noise, topLabelled, wallQuad } from './interiors.js';
import { PI, FRONT, SERIF, canvasOf, flags, limewash, photo, pieces, write } from './roomkit.js';
import { labelledBox } from './signs.js';

const PER = 256 / 1.2; // dots to a metre of wall (WALL_TILE in interiors.js)
/** A wall that is painted from one end to the other, and not over and over: so many metres
    of it before it comes again. It is drawn in metres, and up from the floor. */
export function mural(wide, high, draw) {
  const [c, g] = canvasOf(Math.round(wide * PER), Math.round(high * PER));
  g.translate(0, c.height); g.scale(c.width / wide, -c.height / high);
  draw(g, wide, high);
  return c;
}
/** Dressed stone, no two of it alike, that meets itself where the wall begins again. */
function courses(g, wide, [y0, y1], [r, gr, b], joint, h = 0.34, long = 0.62) {
  g.fillStyle = joint; g.fillRect(0, y0, wide, y1 - y0);
  const n = Math.round(wide / long);
  for (let row = 0; y0 + row * h < y1 - 0.02; row += 1) {
    const cut = (k) => (k + (row % 2) / 2 + (noise(row * 7.3 + (((k % n) + n) % n) * 3.1) - 0.5) * 0.45) * (wide / n);
    for (let k = -1; k <= n; k += 1) {
      const t = 0.9 + noise(row * 5.7 + (((k % n) + n) % n) * 1.9) * 0.17;
      g.fillStyle = `rgb(${Math.min(255, r * t) | 0},${Math.min(255, gr * t) | 0},${Math.min(255, b * t) | 0})`;
      g.fillRect(cut(k) + 0.008, y0 + row * h + 0.008, cut(k + 1) - cut(k) - 0.016, Math.min(h, y1 - y0 - row * h) - 0.016);
    }
  }
}
const round = (g, x, y, rx, ry = rx, ink = null) => { if (ink) g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI * 2); g.fill(); };
const shape = (g, ink, points) => { g.fillStyle = ink; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const line = (g, ink, thick, points) => { g.strokeStyle = ink; g.lineWidth = thick; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };

/** A piece of wall that is round, seen from inside it: from one angle to another about
    (x, z), with a picture on it. */
function hollow(kit, key, r, [a, b], [y0, y1], x, z, seg = 14) {
  const { u0, u1, v0, v1 } = kit.A.uv[key]; const [at, uv, way] = [[], [], []];
  for (let i = 0; i < seg; i += 1) {
    const [s, t] = [i / seg, (i + 1) / seg];
    const put = (k, up) => { const w = a + (b - a) * k; at.push(x + Math.cos(w) * r, up ? y1 : y0, z + Math.sin(w) * r); uv.push(u0 + (u1 - u0) * k, up ? v1 : v0); way.push(-Math.cos(w), 0, -Math.sin(w)); };
    for (const [k, up] of [[s, 0], [t, 0], [t, 1], [s, 0], [t, 1], [s, 1]]) put(k, up);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [['position', at, 3], ['normal', way, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.userData.stalk = true; // nobody is ever behind it
  kit.parts.atlas.push(g);
}

/* -------------------------------------------------------------------- */
/* The church                                                            */
/* -------------------------------------------------------------------- */

const CHURCH = { tall: 3.4, deep: 10.4, half: 3.8, wall: 4.8 };
/* Where a candle is put up: on the round stand before St. George for whoever is living,
   and in the sand by the wall for whoever is not. */
const UP = { x: 1.7, z: -6.55, y: 0.98, r: 0.27 };
const DOWN = { x: [-3.72, -3.12], z: [-5.15, -4.15], y: 0.76 };
const upAt = (i) => { const t = i * 2.4 + 0.3; const r = UP.r * (0.35 + 0.55 * ((i * 0.618) % 1)); return [UP.x + Math.cos(t) * r, UP.y, UP.z + Math.sin(t) * r]; };
const downAt = (i) => [DOWN.x[0] + 0.12 + (i % 4) * 0.12, DOWN.y, DOWN.z[0] + 0.14 + (Math.floor(i / 4) * 0.2) + (i % 2) * 0.06];

/** Somebody who was painted there a long time ago, and is not as bright as they were. */
function saint(g, x, { robe, cloak, hair, holds }) {
  round(g, x, 2.31, 0.19, 0.19, '#7b4a26'); round(g, x, 2.31, 0.175, 0.175, '#c79a3d');
  shape(g, robe, [[x - 0.13, 2.12], [x - 0.23, 2.02], [x - 0.27, 1.06], [x + 0.27, 1.06], [x + 0.23, 2.02], [x + 0.13, 2.12]]);
  shape(g, cloak, [[x - 0.23, 2.03], [x - 0.08, 2.12], [x + 0.13, 1.84], [x + 0.02, 1.5], [x - 0.12, 1.12], [x - 0.29, 1.16]]);
  for (const [a, b] of [[-0.16, -0.2], [-0.05, -0.06], [0.08, 0.1], [0.17, 0.2]]) line(g, 'rgba(30,18,12,0.35)', 0.012, [[x + a, 1.86], [x + b, 1.08]]);
  round(g, x, 2.3, 0.078, 0.108, '#b48759'); round(g, x, 2.36, 0.09, 0.075, hair); round(g, x, 2.295, 0.066, 0.075, '#b48759');
  if (holds !== 'cross') round(g, x, 2.215, 0.055, 0.05, hair);
  line(g, '#5c3a20', 0.009, [[x - 0.038, 2.325], [x - 0.012, 2.33]]); line(g, '#5c3a20', 0.009, [[x + 0.012, 2.33], [x + 0.038, 2.325]]); line(g, '#8a5f3a', 0.009, [[x, 2.32], [x, 2.28]]);
  if (holds === 'book') { shape(g, '#7a2e24', [[x + 0.02, 1.62], [x + 0.18, 1.62], [x + 0.18, 1.84], [x + 0.02, 1.84]]); line(g, '#d4ad55', 0.012, [[x + 0.1, 1.66], [x + 0.1, 1.8]]); line(g, '#d4ad55', 0.012, [[x + 0.05, 1.74], [x + 0.15, 1.74]]); }
  if (holds === 'scroll') { shape(g, '#e4d5ae', [[x + 0.06, 1.3], [x + 0.16, 1.3], [x + 0.16, 1.78], [x + 0.06, 1.78]]); for (let y = 1.36; y < 1.74; y += 0.06) line(g, '#8a7350', 0.008, [[x + 0.08, y], [x + 0.14, y]]); }
  if (holds === 'cross') { line(g, '#e0c27a', 0.022, [[x + 0.12, 1.58], [x + 0.12, 1.98]]); line(g, '#e0c27a', 0.022, [[x + 0.04, 1.86], [x + 0.2, 1.86]]); }
  round(g, x + 0.11, 1.7, 0.035, 0.03, '#b48759');
}
const SAINTS = [
  { robe: '#8f7a4e', cloak: '#7d3a2c', hair: '#8f8577', holds: 'book' }, { robe: '#66745c', cloak: '#a07b3a', hair: '#4e3626', holds: 'cross' },
  { robe: '#93604a', cloak: '#4f5f6b', hair: '#a39a8c', holds: 'scroll' }, { robe: '#596878', cloak: '#8a4a34', hair: '#3f2c20', holds: 'cross' },
];
const churchWall = () => mural(CHURCH.wall, CHURCH.tall, (g, wide, high) => {
  const stone = [217, 201, 165];
  courses(g, wide, [0, high], stone, '#a89672');
  // What is left of the plaster, and what was painted on it: blue above, and green where they stand.
  g.fillStyle = '#4a5f6a'; g.fillRect(0, 1.0, wide, 1.7); g.fillStyle = '#66704e'; g.fillRect(0, 1.0, wide, 0.32);
  for (const y of [0.98, 2.68]) { g.fillStyle = '#7b3226'; g.fillRect(0, y, wide, 0.06); g.fillStyle = '#d8c48c'; g.fillRect(0, y + 0.06, wide, 0.014); }
  SAINTS.forEach((s, i) => saint(g, 0.6 + i * 1.2, s));
  for (let i = 0; i < 4; i += 1) { g.fillStyle = '#7b3226'; g.fillRect(i * 1.2 - 0.022, 1.0, 0.044, 1.7); }
  g.fillStyle = 'rgba(222,206,170,0.2)'; g.fillRect(0, 0.98, wide, 1.76);
  // Where it has come down, there is the stone again: mostly along its edges, and never in one piece.
  for (let k = 0; k < 13; k += 1) {
    const [x, y] = [((k + 0.2 + noise(k * 3.7) * 0.6) / 13) * wide, k % 4 === 3 ? 1.35 + noise(k * 9.7) * 1.1 : k % 2 ? 0.99 : 2.73];
    for (let j = 0; j < 9; j += 1) {
      const [a, b, r] = [x + (noise(k * 7 + j) - 0.5) * 0.34, y + (noise(k * 5 + j * 3) - 0.5) * (k % 4 === 3 ? 0.16 : 0.1), 0.012 + noise(k + j * 1.7) * 0.045];
      for (const o of [-wide, 0, wide]) shape(g, j % 3 ? '#cfbe96' : '#bfae86', Array.from({ length: 6 }, (_, i) => { const t = (i / 6) * PI * 2 + k; const q = r * (0.7 + noise(i * 3 + j + k) * 0.8); return [a + o + Math.cos(t) * q * 1.5, b + Math.sin(t) * q]; }));
    }
  }
  for (let k = 0; k < 26; k += 1) { const [x, y] = [noise(k * 4.3) * wide, 1.05 + noise(k * 6.1) * 1.5]; line(g, 'rgba(40,30,20,0.28)', 0.006, [[x, y], [x + 0.05 * (noise(k) - 0.5), y + 0.09], [x + 0.12 * (noise(k * 2) - 0.5), y + 0.2]]); }
  // Over it all along the wall a vine, cut into the stone.
  g.fillStyle = '#e3d6b4'; g.fillRect(0, 2.86, wide, 0.24); g.fillStyle = '#a89672'; g.fillRect(0, 2.845, wide, 0.015); g.fillRect(0, 3.1, wide, 0.015);
  const vine = Array.from({ length: 97 }, (_, i) => [(i / 96) * wide, 2.98 + Math.sin((i / 96) * PI * 2 * 8) * 0.06]); line(g, '#a08a5e', 0.022, vine);
  for (let i = 0; i < 16; i += 1) { const x = ((i + 0.5) / 16) * wide; const up = i % 2 ? 1 : -1; if (i % 4 < 2) for (const [a, b] of [[0, 0], [-0.03, 0.03], [0.03, 0.03]]) round(g, x + a, 2.98 + up * (0.045 - b), 0.02, 0.02, '#a08a5e'); else round(g, x, 2.98 + up * 0.04, 0.05, 0.035, '#a08a5e'); }
});

/** On gold, one of them: who it is, is in what they wear and what they have with them. */
function icon(g, c, spec, who) {
  const { x, y, w, h } = c; const m = x + w / 2; const at = (v) => y + h * v; const s = w / 128;
  g.fillStyle = '#3f2714'; g.fillRect(x, y, w, h); g.fillStyle = '#8a5a24'; g.fillRect(x + 5 * s, y + 5 * s, w - 10 * s, h - 10 * s);
  g.fillStyle = '#c99c3c'; g.fillRect(x + 11 * s, y + 11 * s, w - 22 * s, h - 22 * s); g.fillStyle = '#b98a2e'; g.fillRect(x + 11 * s, at(0.86), w - 22 * s, h * 0.14 - 11 * s);
  g.save(); g.beginPath(); g.rect(x + 11 * s, y + 11 * s, w - 22 * s, h - 22 * s); g.clip();
  const halo = (hx, v, r) => { round(g, hx, at(v), r * s, r * s, '#7b3a1e'); round(g, hx, at(v), (r - 2.5) * s, (r - 2.5) * s, '#e6c262'); };
  const face = (hx, v, r, hair, beard) => { round(g, hx, at(v) - r * 0.3 * s, r * 1.1 * s, r * 1.15 * s, hair); round(g, hx, at(v), r * 0.78 * s, r * 1.02 * s, '#c19263'); if (beard) round(g, hx, at(v) + r * 0.78 * s, r * 0.55 * s, r * 0.5 * s, hair); g.strokeStyle = '#5c3a20'; g.lineWidth = 1.4 * s; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(hx + e * r * 0.18 * s, at(v) - r * 0.1 * s); g.lineTo(hx + e * r * 0.55 * s, at(v) - r * 0.1 * s); g.stroke(); } };
  const body = (hx, v, r, robe, cloak) => { shape(g, robe, [[hx - r * 0.8 * s, at(v)], [hx - r * 1.9 * s, at(v + 0.09)], [hx - r * 2.3 * s, y + h], [hx + r * 2.3 * s, y + h], [hx + r * 1.9 * s, at(v + 0.09)], [hx + r * 0.8 * s, at(v)]]); shape(g, cloak, [[hx - r * 1.95 * s, at(v + 0.08)], [hx - r * 0.5 * s, at(v)], [hx + r * 0.6 * s, at(v + 0.3)], [hx - r * 0.3 * s, y + h], [hx - r * 2.35 * s, y + h]]); };
  const cross = (hx, v, r, droop, ink) => { g.strokeStyle = ink; g.lineWidth = 4.5 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, at(v) - r * s); g.lineTo(hx, at(v) + r * 1.5 * s); g.moveTo(hx - r * 0.75 * s, at(v) - (r * 0.1 - droop) * s); g.quadraticCurveTo(hx, at(v) - r * 0.5 * s, hx + r * 0.75 * s, at(v) - (r * 0.1 - droop) * s); g.stroke(); };
  if (who === 'christ') { halo(m, 0.3, 31); body(m, 0.45, 17, '#7a2e2a', '#33506a'); face(m, 0.31, 15, '#4a2e1c', true); shape(g, '#7a2e24', [[m + 6 * s, at(0.66)], [m + 34 * s, at(0.64)], [m + 36 * s, at(0.88)], [m + 8 * s, at(0.9)]]); cross(m + 21 * s, 0.75, 7, 0, '#e6c262'); }
  else if (who === 'mother') { halo(m + 5 * s, 0.29, 30); body(m + 4 * s, 0.44, 17, '#33506a', '#7a2a36'); round(g, m + 5 * s, at(0.285), 19 * s, 22 * s, '#7a2a36'); round(g, m + 4 * s, at(0.305), 11 * s, 15 * s, '#c19263'); halo(m - 20 * s, 0.53, 15); body(m - 20 * s, 0.62, 8, '#d8a94a', '#b9862e'); face(m - 20 * s, 0.54, 7.5, '#5a3a20'); for (const [a, v] of [[5, 0.16], [30, 0.52]]) round(g, m + a * s, at(v), 2.6 * s, 2.6 * s, '#e6c262'); }
  else if (who === 'nino') { halo(m, 0.3, 30); body(m, 0.45, 17, '#76805c', '#8a5a3a'); round(g, m, at(0.3), 19 * s, 23 * s, '#ece2c8'); shape(g, '#ece2c8', [[m - 18 * s, at(0.32)], [m + 18 * s, at(0.32)], [m + 27 * s, at(0.58)], [m - 27 * s, at(0.58)]]); round(g, m, at(0.315), 11 * s, 15 * s, '#c19263'); cross(m + 20 * s, 0.68, 17, 9, '#5a3218'); }
  else if (who === 'giorgi') { g.strokeStyle = '#5a3218'; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(m + 33 * s, y + h); g.lineTo(m + 33 * s, at(0.13)); g.stroke(); cross(m + 33 * s, 0.17, 8, 0, '#efe2b4'); halo(m - 4 * s, 0.31, 29); body(m - 4 * s, 0.45, 17, '#8f8a78', '#a8322a'); face(m - 4 * s, 0.32, 14, '#4e2f1a'); for (let k = 0; k < 4; k += 1) { g.strokeStyle = 'rgba(50,40,28,0.55)'; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(m + 2 * s, at(0.6 + k * 0.07)); g.lineTo(m + 26 * s, at(0.6 + k * 0.07)); g.stroke(); } round(g, m - 30 * s, at(0.8), 17 * s, 21 * s, '#7a2e24'); cross(m - 30 * s, 0.79, 9, 0, '#e6c262'); }
  else { // one of the two with wings
    const e = who === 'left' ? 1 : -1;
    for (const k of [-1, 1]) shape(g, k * e > 0 ? '#7d4a2a' : '#8f5a34', [[m + k * 12 * s, at(0.46)], [m + k * 40 * s, at(0.3)], [m + k * 47 * s, at(0.6)], [m + k * 34 * s, y + h], [m + k * 14 * s, at(0.8)]]);
    halo(m, 0.29, 28); body(m, 0.44, 15, who === 'left' ? '#4f6a72' : '#8a3a30', '#c79a3d'); face(m, 0.3, 14, '#5a3a20'); g.strokeStyle = '#efe2b4'; g.lineWidth = 3.5 * s; g.beginPath(); g.moveTo(m + e * 25 * s, y + h); g.lineTo(m + e * 25 * s, at(0.4)); g.stroke();
  }
  g.restore();
}
const CHURCH_DRAWS = {
  icon,
  /* Nobody is asked in: it is open. */
  mat(g, c) { const { x, y, w, h } = c; g.fillStyle = '#5a4632'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,0.16)'; for (let k = 0; k < h; k += 4) g.fillRect(x, y + k, w, 1); g.strokeStyle = '#3f3022'; g.lineWidth = 8; g.strokeRect(x + 6, y + 6, w - 12, h - 12); },
  /* What is cut into the stone of the screen: a cross in a ring of plaited work. */
  boss(g, c) {
    const { x, y, w, h } = c; const [cx, cy] = [x + w / 2, y + h / 2];
    g.fillStyle = '#d2c39d'; g.fillRect(x, y, w, h); round(g, cx, cy, w * 0.45, h * 0.45, '#9c8658'); round(g, cx, cy, w * 0.39, h * 0.39, '#dccda6');
    g.strokeStyle = '#9c8658'; g.lineWidth = w * 0.045; for (let i = 0; i < 12; i += 1) { const t = (i / 12) * PI * 2; g.beginPath(); g.arc(cx + Math.cos(t) * w * 0.33, cy + Math.sin(t) * h * 0.33, w * 0.085, 0, PI * 2); g.stroke(); }
    g.fillStyle = '#8c774c'; g.fillRect(cx - w * 0.035, cy - h * 0.2, w * 0.07, h * 0.4); g.fillRect(cx - w * 0.2, cy - h * 0.035, w * 0.4, h * 0.07);
  },
  /* What the altar stands in: her with her hands held up, and two who bow to her. */
  apse(g, c) {
    const { x, y, w, h } = c; const m = x + w / 2; const at = (v) => y + h * v;
    g.fillStyle = '#d6c69e'; g.fillRect(x, y, w, h); g.fillStyle = '#34495c'; g.fillRect(x, y, w, h * 0.74); g.fillStyle = '#7b3226'; g.fillRect(x, at(0.73), w, h * 0.025);
    for (let i = 0; i < 40; i += 1) { g.fillStyle = '#d4ad55'; const [a, b] = [x + noise(i * 3.1) * w, y + noise(i * 5.3) * h * 0.68]; g.fillRect(a - 2, b - 0.6, 4, 1.2); g.fillRect(a - 0.6, b - 2, 1.2, 4); }
    const who = (cx, s, robe, cloak, up) => { round(g, cx, at(0.2), 21 * s, 21 * s, '#e0b64e'); shape(g, robe, [[cx - 14 * s, at(0.27)], [cx - 30 * s, at(0.72)], [cx + 30 * s, at(0.72)], [cx + 14 * s, at(0.27)]]); shape(g, cloak, [[cx - 20 * s, at(0.28)], [cx + 20 * s, at(0.28)], [cx + 13 * s, at(0.55)], [cx - 13 * s, at(0.55)]]); if (up) for (const e of [-1, 1]) { line(g, cloak, 12 * s, [[cx + e * 16 * s, at(0.32)], [cx + e * 36 * s, at(0.4)], [cx + e * 40 * s, at(0.24)]]); round(g, cx + e * 41 * s, at(0.2), 5 * s, 6 * s, '#c19263'); } round(g, cx, at(0.195), 13 * s, 16 * s, cloak); round(g, cx, at(0.205), 8.5 * s, 11.5 * s, '#c19263'); };
    who(m, 1.15, '#4f6a82', '#7a2a36', true);
    for (const e of [-1, 1]) { shape(g, '#a8763a', [[m + e * w * 0.27, at(0.3)], [m + e * w * 0.38, at(0.2)], [m + e * w * 0.36, at(0.6)]]); who(m + e * w * 0.27, 0.86, '#8f7a4e', '#a5443a', false); }
    for (let i = 0; i < 9; i += 1) { const cx = x + ((i + 0.5) / 9) * w; g.fillStyle = 'rgba(123,50,38,0.55)'; g.fillRect(cx - 2, at(0.8), 4, h * 0.14); g.fillRect(cx - 9, at(0.845), 18, 4); }
    g.fillStyle = 'rgba(222,206,170,0.14)'; g.fillRect(x, y, w, h);
  },
  runner(g, c) {
    const { x, y, w, h } = c;
    g.fillStyle = '#7a2328'; g.fillRect(x, y, w, h); g.fillStyle = '#c9a24a'; for (const e of [7, w - 11]) g.fillRect(x + e, y, 4, h);
    g.fillStyle = '#5c181d'; g.fillRect(x + 16, y, 3, h); g.fillRect(x + w - 19, y, 3, h);
    for (let i = 0; i < 9; i += 1) { const cy = y + ((i + 0.5) / 9) * h; g.fillStyle = '#5c181d'; g.beginPath(); g.moveTo(x + w / 2, cy - 22); g.lineTo(x + w / 2 + 20, cy); g.lineTo(x + w / 2, cy + 22); g.lineTo(x + w / 2 - 20, cy); g.fill(); g.fillStyle = '#c9a24a'; g.fillRect(x + w / 2 - 2, cy - 11, 4, 22); g.fillRect(x + w / 2 - 9, cy - 5, 18, 4); }
  },
  curtain(g, c) {
    const { x, y, w, h } = c;
    for (let i = 0; i < w; i += 1) { const t = 0.72 + 0.28 * Math.sin((i / w) * PI * 2 * 6.5); g.fillStyle = `rgb(${118 * t | 0},${24 * t | 0},${36 * t | 0})`; g.fillRect(x + i, y, 1, h); }
    g.fillStyle = '#d4ad55'; g.fillRect(x + w / 2 - 4, y + h * 0.24, 8, h * 0.36); g.fillRect(x + w / 2 - 20, y + h * 0.33, 40, 8); g.fillRect(x, y + h - 14, w, 5); g.fillRect(x, y + h - 6, w, 2);
  },
  vine(g, c) {
    const { x, y, w, h } = c;
    g.fillStyle = '#dccda6'; g.fillRect(x, y, w, h); g.strokeStyle = '#9c8658'; g.lineWidth = 3.4; g.beginPath(); for (let i = 0; i <= w; i += 4) g.lineTo(x + i, y + h / 2 + Math.sin((i / w) * PI * 2 * 9) * h * 0.24); g.stroke();
    g.fillStyle = '#9c8658'; for (let i = 0; i < 18; i += 1) { const cx = x + ((i + 0.5) / 18) * w; const e = i % 2 ? -1 : 1; if (i % 3) round(g, cx, y + h / 2 + e * h * 0.2, 7, 4.5); else for (const [a, b] of [[0, 0], [-4, -4], [4, -4]]) round(g, cx + a, y + h / 2 + e * (h * 0.24 + b * 0.8), 3, 3); }
  },
};

function church(kit, spec) {
  const { minX, maxX, back } = spec.room; const high = CHURCH.tall;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  const cut = (g) => p.add(g, 'cut');

  // The far end of it is round. What is left of the corners is wall, and cut through as the others are.
  const az = -8.95; const ar = az - back;
  hollow(kit, 'apse', ar, [PI, PI * 2], [0, high], 0, az, 18);
  for (const [a, b] of [[minX, -ar], [ar, maxX]]) kit.parts.wall.push(wallQuad(a, az, b, az, 0, high, a < 0 ? 0 : 1.2, high));
  { const s = new THREE.Shape(); s.moveTo(minX, 0); s.lineTo(-ar, 0); s.absarc(0, 0, ar, PI, 0, true); s.lineTo(maxX, 0); s.lineTo(maxX, ar); s.lineTo(minX, ar); s.closePath(); cut(new THREE.ShapeGeometry(s, 18).rotateX(-PI / 2).translate(0, high + 0.02, az)); }
  // The altar, of which one sees over the screen what one is meant to.
  block('linen', [-0.62, 0.62], [0, 1.02], [-9.75, -9.05]); block('goldLeaf', [-0.64, 0.64], [0.86, 0.92], [-9.77, -9.03]); block('wine', [-0.66, 0.66], [1.02, 1.05], [-9.79, -9.01]);
  for (const x of [-0.45, 0.45]) { cylinder('brass', 0.03, 0.06, 0.3, x, 1.05, -9.4, 8); cylinder('waxPale', 0.016, 0.016, 0.18, x, 1.35, -9.4, 6); }
  block('goldLeaf', [-0.022, 0.022], [1.05, 1.62], [-9.5, -9.46]); block('goldLeaf', [-0.16, 0.16], [1.38, 1.42], [-9.5, -9.46]); block('goldLeaf', [-0.17, 0.17], [1.05, 1.11], [-9.28, -9.12]);

  // The screen: stone, breast high, with columns on it and a beam, and somebody in every opening.
  const [sz0, sz1] = [-7.95, -7.7]; const mid = (sz0 + sz1) / 2;
  for (const [a, b] of [[minX, -0.52], [0.52, maxX]]) { block('limestone', [a, b], [0, 0.72], [sz0, sz1]); block('limestoneDark', [a, b], [0, 0.1], [sz0 - 0.03, sz1 + 0.05]); block('limestonePale', [a, b], [0.72, 0.8], [sz0 - 0.03, sz1 + 0.04]); }
  for (const x of [-3.7, -2.63, -1.57, -0.55, 0.55, 1.57, 2.63, 3.7]) { cylinder('limestonePale', 0.055, 0.07, 0.86, x, 0.8, mid, 10); block('limestone', [x - 0.09, x + 0.09], [1.64, 1.74], [mid - 0.09, mid + 0.09]); }
  for (const e of [-1, 1]) for (const k of [0, 1, 2]) { const x0 = 0.64 + k * 1.03; for (const u of [0.32, 0.7]) p.sign('boss', 0.3, 0.3, e * (x0 + u - 0.03), 0.41, sz1 + 0.006, 0, 'limestone'); }
  block('limestonePale', [minX, maxX], [1.74, 1.98], [sz0 - 0.02, sz1 + 0.02]); for (const e of [-1, 1]) p.sign('vine', 3.7, 0.18, e * 1.88, 1.86, sz1 + 0.012, 0, 'limestone');
  block('goldLeaf', [-0.02, 0.02], [1.98, 2.5], [mid - 0.02, mid + 0.02]); block('goldLeaf', [-0.14, 0.14], [2.28, 2.32], [mid - 0.02, mid + 0.02]);
  ['left', 'nino', 'mother', 'christ', 'giorgi', 'right'].forEach((who, i) => p.sign(`icon:${who}`, 0.7, 0.84, [-3.17, -2.1, -1.06, 1.06, 2.1, 3.17][i], 1.21, mid + 0.02, 0, 'woodDark'));
  p.sign('curtain', 1.0, 1.74, 0, 0.87, mid, 0, 'wine');
  // And a small oil lamp between each two of them, that does not go out: before them it would hang in their faces.
  for (const x of [-2.63, -1.57, -0.55, 0.55, 1.57, 2.63]) { block('brassDark', [x - 0.003, x + 0.003], [1.5, 1.76], [sz1 + 0.13, sz1 + 0.136]); block('brassDark', [x - 0.004, x + 0.004], [1.75, 1.76], [sz1, sz1 + 0.14]); cylinder('tomato', 0.032, 0.016, 0.055, x, 1.45, sz1 + 0.133, 8); kit.bulb(x, 1.512, sz1 + 0.133, 0.012); }
  // Somebody has put a flower under the one on the right.
  cylinder('china', 0.03, 0.022, 0.09, 2.36, 0.8, sz1 - 0.02, 8); cylinder('leaf', 0.004, 0.004, 0.13, 2.36, 0.88, sz1 - 0.02, 4); p.ball('tomato', 0.032, 2.36, 1.02, sz1 - 0.02, [1, 0.8, 1], 3, 1);
  solid('screen', [minX, maxX], [back, sz1 + 0.02], 2);

  // What carries the roof stands along the walls.
  for (const [x0, x1] of [[minX, minX + 0.4], [maxX - 0.4, maxX]]) for (const [z0, z1] of [[-3.55, -2.95], [-6.35, -5.75]]) {
    block('limestone', [x0, x1], [0, high], [z0, z1]); block('limestoneDark', [x0 - 0.02, x1 + 0.02], [0, 0.16], [z0 - 0.03, z1 + 0.03]);
    block('limestonePale', [x0 - 0.02, x1 + 0.02], [2.84, 3.1], [z0 - 0.04, z1 + 0.04]); block('cut', [x0, x1], [high, high + 0.03], [z0, z1]); solid('pier', [x0, x1], [z0 - 0.03, z1 + 0.03], high);
  }
  // From the door to before the screen: something soft to walk on, and at the end of it the book-rest.
  p.top('runner', 1.15, 5.5, 0, 0, -3.62, 0.012, 'wine');
  cylinder('woodDark', 0.05, 0.05, 0.86, 0, 0, -6.62, 8); block('woodDark', [-0.24, 0.24], [0, 0.05], [-6.82, -6.42]);
  p.add(new THREE.BoxGeometry(0.56, 0.05, 0.5).rotateX(0.42).translate(0, 0.98, -6.62), 'wood'); p.add(new THREE.BoxGeometry(0.42, 0.03, 0.56).rotateX(0.42).translate(0, 1.015, -6.62), 'wine'); block('wine', [-0.21, 0.21], [0.62, 0.92], [-6.41, -6.39]); block('goldLeaf', [-0.21, 0.21], [0.64, 0.67], [-6.392, -6.38]);
  p.add(new THREE.BoxGeometry(0.32, 0.025, 0.36).rotateX(0.42).translate(0, 1.04, -6.6), 'goldLeaf'); p.add(new THREE.BoxGeometry(0.24, 0.028, 0.28).rotateX(0.42).translate(0, 1.043, -6.6), 'madder');
  solid('book-rest', [-0.3, 0.3], [-6.86, -6.36], 1.1);

  // Two places for candles.
  cylinder('brassDark', 0.2, 0.24, 0.05, UP.x, 0, UP.z, 14); cylinder('brass', 0.03, 0.04, 0.84, UP.x, 0.05, UP.z, 8); p.ball('brass', 0.07, UP.x, 0.5, UP.z, [1, 0.8, 1]);
  cylinder('brass', UP.r + 0.05, UP.r - 0.06, 0.07, UP.x, 0.89, UP.z, 20); cylinder('sand', UP.r + 0.02, UP.r + 0.02, 0.012, UP.x, 0.955, UP.z, 20); p.ring('brass', UP.r + 0.05, 0.014, UP.x, 0.96, UP.z, 20);
  solid('stand-living', [UP.x - 0.28, UP.x + 0.28], [UP.z - 0.28, UP.z + 0.28], 1.1);
  block('woodDark', DOWN.x, [0.62, 0.74], DOWN.z); p.legs('woodDark', DOWN.x, 0.62, DOWN.z, 0.03); block('sand', [DOWN.x[0] + 0.03, DOWN.x[1] - 0.03], [0.74, 0.755], [DOWN.z[0] + 0.03, DOWN.z[1] - 0.03]);
  for (const [a, b] of [[DOWN.x[0], DOWN.x[0] + 0.02], [DOWN.x[1] - 0.02, DOWN.x[1]]]) block('wood', [a, b], [0.7, 0.8], DOWN.z); for (const [a, b] of [[DOWN.z[0], DOWN.z[0] + 0.02], [DOWN.z[1] - 0.02, DOWN.z[1]]]) block('wood', DOWN.x, [0.7, 0.8], [a, b]);
  block('woodDark', [minX, minX + 0.05], [0.95, 2.05], [-4.69, -4.61]); block('woodDark', [minX, minX + 0.05], [1.66, 1.74], [-5.0, -4.3]); block('woodDark', [minX, minX + 0.05], [1.88, 1.93], [-4.78, -4.52]);
  solid('stand-gone', DOWN.x, DOWN.z, 0.9);

  // The cross of vine wood, on the pier at the left, with its arms hanging.
  {
    const [x, y, z] = [minX + 0.45, 1.86, -6.05]; const arm = (g, ink) => p.add(g.translate(x, y, z), ink);
    arm(new THREE.CylinderGeometry(0.026, 0.034, 1.02, 7).translate(0, -0.2, 0), 'vineWood');
    for (const e of [-1, 1]) arm(new THREE.CylinderGeometry(0.022, 0.028, 0.36, 7).translate(0, 0.17, 0).rotateX(e * (PI / 2 + 0.32)), 'vineWood');
    for (const k of [0, 1, 2]) arm(new THREE.TorusGeometry(0.037, 0.009, 5, 12).rotateX(PI / 2).rotateX((k - 1) * 0.5).translate(0, 0.01, 0), 'horn');
  }

  // The font, under the window on the right: eight sides, out of one stone.
  cylinder('limestoneDark', 0.3, 0.34, 0.12, 2.92, 0, -4.65, 8); cylinder('limestone', 0.15, 0.2, 0.42, 2.92, 0.12, -4.65, 8); cylinder('limestonePale', 0.4, 0.24, 0.3, 2.92, 0.54, -4.65, 8); cylinder('limestone', 0.42, 0.42, 0.05, 2.92, 0.84, -4.65, 8); cylinder('brassDark', 0.31, 0.33, 0.03, 2.92, 0.89, -4.65, 16); cylinder('brass', 0.03, 0.05, 0.05, 2.92, 0.92, -4.65, 8);
  solid('font', [2.56, 3.28], [-5.01, -4.29], 1);

  // By the door on the right, where one gets them.
  const [tx, tz] = [[1.72, 3.5], [-1.95, -1.42]];
  block('wood', tx, [0, 0.8], tz); for (let i = 0; i < 4; i += 1) block('woodDark', [tx[0] + 0.07 + i * 0.43, tx[0] + 0.42 + i * 0.43], [0.12, 0.7], [tz[1], tz[1] + 0.015]); block('woodDark', [tx[0] - 0.03, tx[1] + 0.03], [0.8, 0.84], [tz[0] - 0.03, tz[1] + 0.03]);
  [[1.9, 0.18, 0.006, 26], [2.24, 0.24, 0.007, 22], [2.62, 0.3, 0.008, 18]].forEach(([x, long, r, n], b) => {
    block('woodDark', [x - 0.13, x + 0.15], [0.84, 0.87], [tz[0] + 0.05, tz[0] + 0.05 + long + 0.06]);
    for (let i = 0; i < n; i += 1) { const g = new THREE.CylinderGeometry(r, r, long, 4).rotateX(PI / 2).translate(x - 0.105 + (i % 9) * 0.028, 0.88 + Math.floor(i / 9) * 0.014, tz[0] + 0.08 + long / 2 + noise(i + b * 9) * 0.02); g.userData.stalk = true; p.add(g, i % 5 ? 'waxPale' : 'wax'); }
  });
  block('madder', [3.02, 3.3], [0.84, 1.02], [tz[0] + 0.1, tz[0] + 0.3]); block('black', [3.1, 3.22], [1.02, 1.024], [tz[0] + 0.18, tz[0] + 0.2]); block('goldLeaf', [3.145, 3.175], [0.88, 0.98], [tz[0] + 0.3, tz[0] + 0.306]); block('goldLeaf', [3.12, 3.2], [0.935, 0.955], [tz[0] + 0.3, tz[0] + 0.306]);
  solid('candle-desk', [tx[0] - 0.02, maxX], tz, 1); solid('behind-desk', [tx[0] - 0.02, maxX], [-2.93, tz[0]], 1);
  block('wood', [tx[0] - 0.02, tx[0] + 0.02], [0, 0.8], [-2.75, tz[0]]); p.stool(3.35, -2.5, 'woodDark');

  // Where one sits who cannot stand so long any more.
  block('wood', [minX + 0.02, minX + 0.42], [0.42, 0.47], [-2.8, -0.95]); block('woodDark', [minX, minX + 0.04], [0.47, 0.95], [-2.8, -0.95]); for (const z of [-2.7, -1.9, -1.05]) block('woodDark', [minX + 0.05, minX + 0.38], [0, 0.42], [z - 0.03, z + 0.03]);
  solid('bench', [minX, minX + 0.44], [-2.85, -0.9], 0.9);

  // Windows as wide as a hand, in walls as thick as an arm is long.
  const slits = [];
  for (const [x, e] of [[minX, 1], [maxX, -1]]) for (const z of [-4.65, -7.0]) { if (z === -4.65 && e > 0) continue; block('limestonePale', [Math.min(x, x + e * 0.02), Math.max(x, x + e * 0.02)], [1.75, 2.84], [z - 0.3, z + 0.3]); slits.push([x + e * 0.024, e, z]); }

  // The ring that hangs in the middle, under the drum, with eight lights on it.
  const [rx, ry, rz, rr] = [0, 2.42, -4.65, 0.82];
  for (const [r, y] of [[rr, ry], [rr * 0.55, ry + 0.24]]) p.ring('brass', r, 0.02, rx, y, rz, 28);
  for (let i = 0; i < 4; i += 1) { const t = (i / 4) * PI * 2 + 0.4; const long = Math.hypot(rr, 0.8); const g = new THREE.CylinderGeometry(0.006, 0.006, long, 4).rotateZ(Math.atan2(rr, 0.8)).translate(rr / 2, 0.4, 0).rotateY(-t).translate(rx, ry, rz); g.userData.stalk = true; p.add(g, 'brassDark'); }
  for (let i = 0; i < 8; i += 1) { const t = (i / 8) * PI * 2; const [x, z] = [rx + Math.cos(t) * rr, rz + Math.sin(t) * rr]; cylinder('waxPale', 0.018, 0.022, 0.1, x, ry + 0.02, z, 7); kit.bulb(x, ry + 0.15, z, 0.03); }

  return {
    keeper: { x: 2.55, z: -2.42, figure: 'female', who: { figure: 'bebia', tall: 1.58, build: 1.0, scarf: true }, look: { shirt: 0x4a4552, apron: 0x3a3a44, trousers: 0x2e2c34, hair: 0xa39c92 } },
    guests: [
      { at: [minX + 0.24, -1.75, -1], seat: 0.47, talks: 2, sort: 'bebia', style: { figure: 'bebia', scarf: true, top: 0x3a3540, bottom: 0x2c2a30, extra: 0x26242a, hair: 0xb0aaa0 }, from: 7, to: 12 },
      { at: [0.95, -5.7], yaw: PI + 0.25, does: 'still', talks: 2, sort: 'woman', style: { figure: 'eka', scarf: true, top: 0x6a5a6e, bottom: 0x3a3844, extra: 0xb9a48a, hair: 0x4a3020 }, from: 11, to: 15 },
      { at: [-1.35, -5.4], yaw: PI - 0.1, does: 'still', talks: 2, sort: 'papa', style: { figure: 'papa', top: 0x5a5548, bottom: 0x3f3c38, hair: 0xb8b4aa }, from: 16, to: 19 },
      // At nine and at five, when the bell goes (scene.js): three who sing, and whom they sing it with.
      ...[[-2.35, -6.75, PI + 0.9, 'zaza', 0x3f4650], [-2.62, -6.2, PI / 2 - 0.1, 'gio', 0x5a4a3c], [-1.75, -6.95, PI + 1.7, 'levan', 0x4a5248]].flatMap(([x, z, yaw, figure, top]) => [[9, 10], [17, 18.5]].map(([from, to]) => ({ at: [x, z], yaw, does: 'still', talks: -2, sort: 'man', style: { figure, top, bottom: 0x33323a, hair: 0x33261e }, from, to }))),
    ],
    lamps: [[rx, 2.2, rz], [0, 1.95, -8.9], [2.6, 1.9, -1.6]], lampPower: 0.62, lampColour: 0xffc27a, daylight: 0.55, fill: 0.9,
    counter: { x: 2.6, z: -0.9 }, counterZone: { x: [1.55, 3.7], z: [-1.4, -0.3] },
    looks: [
      { id: 'cross', name: 'the cross of vine wood', at: [minX + 0.45, 1.8, -6.05], from: [minX + 1.05, -5.85] },
      { id: 'paintings', name: 'the paintings', at: [minX, 1.7, -3.9], from: [minX + 0.8, -3.85] },
      { id: 'giorgi', name: 'St. George', at: [2.1, 1.2, sz1], from: [2.35, -7.1] },
    ],
    moves: ({ group, material, A, mats }) => churchMoves({ group, material, A, mats, slits, floorY: 0.016 }),
    greeting: () => '🕯️ It is cool in here, and nobody says anything.',
  };
}

/* What burns in there, all day and not only by night; what comes in at the windows; and
   the light that comes down from the drum. */
const MOST = 14;
function churchMoves({ group, material, slits }) {
  const wax = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0055, 0.0065, 1, 6).translate(0, 0.5, 0), material('wax', { color: 0xe9d9a8, roughness: 0.6 }), MOST * 2 + 6);
  const fire = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.012, 1).scale(1, 2.4, 1).translate(0, 0.024, 0), new THREE.MeshBasicMaterial({ color: 0xffd489, toneMapped: false }), MOST * 2 + 6);
  wax.name = 'candles'; fire.name = 'flames';
  for (const m of [wax, fire]) { m.frustumCulled = false; group.add(m); }
  const lights = [[UP.x, UP.y + 0.62, UP.z + 0.12], [(DOWN.x[0] + DOWN.x[1]) / 2 + 0.16, DOWN.y + 0.66, (DOWN.z[0] + DOWN.z[1]) / 2]].map(([x, y, z]) => { const l = new THREE.PointLight(0xffa44a, 0, 4, 2); l.position.set(x, y, z); group.add(l); return l; });

  const pane = material('daylight', { color: 0x20262c, emissive: 0xeaf0ff, emissiveIntensity: 1 });
  const at = []; const ink = [];
  for (const [x, e, z] of slits) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.9).rotateY(e * PI / 2), pane); m.position.set(x, 2.3, z); group.add(m);
  }
  /* Down from the drum: brightest along the middle and nothing at the edges, the further
     down the wider, and where they come down it is light. */
  const quad = (pts, cols) => { for (const k of [0, 1, 2, 0, 2, 3]) { at.push(...pts[k]); ink.push(cols[k], cols[k] * 0.93, cols[k] * 0.76); } };
  for (const [x, z, w, b] of [[-0.75, -5.0, 0.6, 0.5], [0.35, -4.5, 0.85, 0.7]]) {
    const [tx, tz] = [x + 0.95, z + 0.9]; const soft = [[0, 1], [0.35, 0.78], [0.7, 0.28], [1, 0]];
    for (const e of [-1, 1]) for (let i = 0; i < 3; i += 1) { const [[p, a], [q, c]] = [soft[i], soft[i + 1]]; quad([[x + e * w * 0.35 * p, 3.4, z], [x + e * w * 0.35 * q, 3.4, z], [tx + e * w * q, 0.03, tz], [tx + e * w * p, 0.03, tz]], [b * a * 0.15, b * c * 0.15, b * c * 0.8, b * a * 0.8]); }
    const n = 24; const rim = (t, r) => [tx + Math.cos(t) * w * 1.1 * r, 0.02, tz + Math.sin(t) * w * 0.7 * r];
    for (let i = 0; i < n; i += 1) for (let k = 0; k < 3; k += 1) { const [p, q] = [((i + 1) / n) * PI * 2, (i / n) * PI * 2]; const [[r0, a], [r1, c]] = [soft[k], soft[k + 1]]; quad([rim(p, r0), rim(q, r0), rim(q, r1), rim(p, r1)], [b * a, b * a, b * c, b * c]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 3));
  const beam = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const shafts = new THREE.Mesh(g, beam); shafts.name = 'shafts'; shafts.renderOrder = 3; group.add(shafts);

  const m = new THREE.Matrix4(); const [pos, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  let known = ''; let burning = [];
  return ({ kept = {}, day = 0, hour = 12, lit = 0, clock = 0, flicker }) => {
    const mine = kept.candles?.day === day ? kept.candles : { up: 0, down: 0 };
    /* How many others there are goes by the hour. Hers are the long ones, and are seen among them. */
    const many = (peak, off) => Math.max(2, Math.round(peak * (0.35 + 0.65 * Math.max(0, Math.sin(((hour - 7 + off) / 13) * PI)) ** 0.7)));
    const key = [Math.floor(hour * 2), mine.up, mine.down, day].join();
    if (key !== known) {
      known = key; burning = [];
      const [up, down] = [many(10, 0), many(9, 1)];
      for (let i = 0; i < up; i += 1) burning.push([...upAt(i), 0.07 + 0.13 * noise(i * 3.1 + Math.floor(hour) * 0.7 + day)]);
      for (let i = 0; i < down; i += 1) burning.push([...downAt(i + (i > 5 ? 1 : 0)), 0.05 + 0.1 * noise(i * 5.3 + Math.floor(hour) * 0.9 + day)]);
      for (let i = 0; i < mine.up; i += 1) burning.push([UP.x + (i - 1) * 0.07, UP.y, UP.z + 0.17, 0.27]);
      for (let i = 0; i < mine.down; i += 1) burning.push([DOWN.x[1] - 0.09, DOWN.y, DOWN.z[1] - 0.2 - i * 0.12, 0.24]);
      wax.count = fire.count = burning.length;
      burning.forEach(([x, y, z, h], i) => wax.setMatrixAt(i, m.compose(pos.set(x, y, z), turn, size.set(1, h, 1)))); wax.instanceMatrix.needsUpdate = true;
    }
    burning.forEach(([x, y, z, h], i) => { const f = flicker(clock, i); fire.setMatrixAt(i, m.compose(pos.set(x, y + h, z), turn, size.set(0.8 + 0.3 * f, 0.7 + 0.5 * f, 0.8 + 0.3 * f))); });
    fire.instanceMatrix.needsUpdate = true;
    lights.forEach((l, i) => { l.intensity = (0.6 + 1.1 * lit) * (0.75 + 0.35 * flicker(clock * 0.6, i + 3)); });
    pane.emissiveIntensity = 1.1 * (1 - lit);
    beam.opacity = 0.3 * (1 - lit); shafts.visible = lit < 0.98;
    return { burning: burning.length, hers: mine.up + mine.down };
  };
}

/* -------------------------------------------------------------------- */
/* The museum                                                            */
/* -------------------------------------------------------------------- */

/** Something flat that slopes towards whoever stands before it, with a picture on top. */
const sloping = (kit, key, w, d, x, y, z, lean, edge, h = 0.02) => kit.parts.atlas.push(topLabelled(w, h, d, kit.A.uv[key], kit.sw(edge)).rotateX(lean).translate(x, y, z));
/** A case: something to stand on, and glass over it. */
function cased({ block, solid }, kit, id, [x0, x1], [z0, z1], [low, high], colour = 'cream') {
  block(colour, [x0, x1], [0, low], [z0, z1]); block('woodDark', [x0 - 0.02, x1 + 0.02], [low, low + 0.04], [z0 - 0.02, z1 + 0.02]); block('black', [x0 + 0.02, x1 - 0.02], [0, 0.07], [z1, z1 + 0.004]);
  kit.pane([x0 + 0.01, x1 - 0.01], [low + 0.04, high], [z0 + 0.01, z1 - 0.01]); for (const x of [x0 + 0.01, x1 - 0.01]) for (const z of [z0 + 0.01, z1 - 0.01]) block('brassDark', [x - 0.008, x + 0.008], [low + 0.04, high], [z - 0.008, z + 0.008]);
  solid(id, [x0 - 0.02, x1 + 0.02], [z0 - 0.02, z1 + 0.02], high);
}
/* The town, as khoni.js has put it up, on a table: so many of our metres to one of its.
   It lies along the table and not across it, with the north away from the door. */
const TABLE = { x: 0.3, z: -3.48, w: 2.9, d: 1.66, y: 0.86, k: 0.0079 };
const onTable = (x, z) => [TABLE.x + z * TABLE.k, TABLE.z - x * TABLE.k];
const ROOFS = ['roofRed', 'roofBrown', 'roofGreen', 'roofGrey'];
function modelTown(p, town, home) {
  const { k, y } = TABLE;
  const roofed = (b, h, colour, wall, rise = 0.45) => {
    const [x, z] = onTable(b.x, b.z); const yaw = Math.atan2(b.s, b.c) + PI / 2; const [w, d] = [b.hx * 2 * k, b.hz * 2 * k]; const tall = h * k * 1.5;
    p.add(new THREE.BoxGeometry(w, tall, d).translate(0, tall / 2, 0).rotateY(yaw).translate(x, y, z), wall);
    const along = w >= d; const [l, a] = [Math.max(w, d) * 1.08, Math.min(w, d) * 1.14]; const up = a * rise;
    const roof = new THREE.CylinderGeometry(a / Math.sqrt(3), a / Math.sqrt(3), l, 3, 1).rotateX(PI / 2).rotateZ(PI); const box = new THREE.Box3().setFromBufferAttribute(roof.getAttribute('position'));
    roof.translate(0, -box.min.y, 0).scale(a / (box.max.x - box.min.x), up / (box.max.y - box.min.y), 1); if (along) roof.rotateY(PI / 2);
    p.add(roof.translate(0, tall, 0).rotateY(yaw).translate(x, y, z), colour);
    return [x, z, tall + up];
  };
  // The town goes on where the table ends: a house is on it with all of its corners, or not at all.
  const fits = (b) => { const [x, z] = onTable(b.x, b.z); const r = b.hx === undefined ? 0.03 : Math.hypot(b.hx, b.hz) * k * 1.1; return Math.abs(x - TABLE.x) < TABLE.w / 2 - r && Math.abs(z - TABLE.z) < TABLE.d / 2 - r; };
  let n = 0;
  for (const b of town.solids.all.filter(fits)) {
    if (b.hx === undefined) { if (b.id === 'tree' && (n += 1) % 3 === 0) { const [x, z] = onTable(b.x, b.z); p.ball(n % 2 ? 'herb' : 'leaf', 0.017 + noise(n) * 0.009, x, y + 0.024, z, [1, 1.25, 1], 0, 0); } continue; }
    if (b.id === 'house') { n += 1; roofed(b, 4 + noise(b.x) * 1.6, ROOFS[Math.floor(noise(b.x * 1.7 + b.z) * 4)], 'cream'); }
    else if (['shop', 'theatre', 'townhall', 'market', 'guesthouse', 'station', 'longhouse', 'garage'].includes(b.id)) roofed(b, Math.min(b.h, 8), b.id === 'theatre' || b.id === 'shop' ? 'roofRed' : 'roofGrey', ['theatre', 'townhall'].includes(b.id) ? 'gold' : 'linen', 0.36);
    else if (b.id === 'museum') roofed(b, 4.2, 'roofGreen', 'mint', 0.4);
    else if (b.id === 'flats') { const [x, z] = onTable(b.x, b.z); p.add(new THREE.BoxGeometry(b.hx * 2 * k, 15 * k * 1.2, b.hz * 2 * k).translate(0, 7.5 * k * 1.2, 0).rotateY(Math.atan2(b.s, b.c) + PI / 2).translate(x, y, z), 'stone'); }
  }
  const c = town.centre.places.find((q) => q.id === 'church');
  if (c) { const [x, z] = onTable(c.x, c.z); for (const [w, d, h] of [[9.5, 5.2, 6.3], [4.7, 13, 6.3], [9, 10, 4.2]]) p.add(new THREE.BoxGeometry(w * k, h * k * 1.5, d * k).translate(0, h * k * 0.75, 0).rotateY(c.yaw + PI / 2).translate(x, y, z), 'limestone'); p.cylinder('limestonePale', 1.75 * k, 1.75 * k, 0.045, x, y + 0.07, z, 10); p.cylinder('roofBrown', 0, 2.2 * k, 0.045, x, y + 0.115, z, 10); }
  // Where one lives.
  const [hx, hz] = onTable(home.x, home.z);
  p.cylinder('steelDark', 0.005, 0.005, 0.3, hx, y, hz, 5); p.ball('torchRed', 0.04, hx, y + 0.32, hz, [1, 1, 1], 0, 2);
}
/* The name of the town, as it was written first, as it was written after that, and as it
   is now. They are drawn and not typed: hardly any telephone has the first two. */
const SCRIPTS = [
  [[[[0.06, 0], [0.06, 1]], [[0.06, 0], [0.6, 0]], [[0.68, 1], [0.68, 0.72], [0.5, 0.5], [0.06, 0.46]]], // ხ
    [[[0.45, 1], [0.12, 0.85], [0, 0.55], [0.14, 0.2], [0.45, 0.05], [0.76, 0.2], [0.9, 0.55], [0.78, 0.85], [0.45, 1]], [[0.6, 0.08], [0.62, -0.12], [0.8, -0.14], [0.88, 0]]], // ო
    [[[0.06, 0], [0.06, 0.8], [0.22, 1], [0.6, 1]], [[0.06, 0.5], [0.3, 0.64], [0.56, 0.6], [0.66, 0.4], [0.66, 0]]], // ნ
    [[[0, 0.98], [0, 0.88], [0.5, 0.88], [0.5, 0]]]], // ი
  [[[[0.2, 0.9], [0.06, 0.05], [0.1, -0.16], [0.4, -0.24]], [[0.68, 0.9], [0.6, 0.36], [0.44, 0.2], [0.1, 0.16]]],
    [[[0.18, 0.9], [0.05, 0.14], [0.2, 0.06], [0.52, 0.22]], [[0.56, 0.9], [0.46, 0.14], [0.6, 0.06], [0.92, 0.22]], [[1, 0.9], [0.88, 0.06]]],
    [[[0.04, 0.04], [0.16, 0.8], [0.12, 1.02], [0.3, 1.2], [0.6, 1.16], [0.58, 1.04]], [[0.12, 0.62], [0.46, 0.84], [0.66, 0.8], [0.52, 0.04]]],
    [[[0, 0.42], [0.08, 0.86]], [[0.06, 0.66], [0.36, 0.84], [0.6, 0.8], [0.48, 0.04]]]],
  [[[[0.06, 1.1], [0.06, 0.3], [0.16, 0.06], [0.38, 0], [0.56, 0.14], [0.6, 0.4], [0.5, 0.64], [0.3, 0.7], [0.06, 0.6]]],
    [[[0.2, 0], [0.02, 0.24], [0, 0.52], [0.14, 0.72], [0.34, 0.68], [0.45, 0.5], [0.46, 0.26]], [[0.45, 0.5], [0.58, 0.68], [0.78, 0.72], [0.92, 0.52], [0.9, 0.24], [0.7, 0]]],
    [[[0.52, 1.1], [0.2, 1.08], [0.06, 0.94], [0.06, 0.3], [0.16, 0.06], [0.36, 0], [0.54, 0.14], [0.58, 0.4], [0.48, 0.64], [0.3, 0.7], [0.06, 0.6]]],
    [[[0.12, 0], [0.02, 0.26], [0.04, 0.54], [0.26, 0.74], [0.48, 0.54], [0.5, 0.26], [0.4, 0]]]],
];
const MUSEUM_DRAWS = {
  town(g, c, spec) {
    const { x, y, w, h } = c; const { town } = spec;
    g.fillStyle = '#b9c08c'; g.fillRect(x, y, w, h); for (let i = 0; i < 160; i += 1) { g.fillStyle = i % 2 ? 'rgba(120,140,80,0.16)' : 'rgba(225,220,170,0.16)'; g.beginPath(); g.ellipse(x + noise(i) * w, y + noise(i * 3) * h, 10 + noise(i * 5) * 26, 5 + noise(i * 7) * 14, 0, 0, PI * 2); g.fill(); }
    const per = w / TABLE.w; const at = (a, b) => { const [u, v] = onTable(a, b); return [x + (u - TABLE.x + TABLE.w / 2) * per, y + (v - TABLE.z + TABLE.d / 2) * per]; };
    if (!town) return;
    g.fillStyle = '#87a564'; for (const poly of Object.values(town.streets.greens)) { g.beginPath(); for (const [a, b] of poly) g.lineTo(...at(a, b)); g.fill(); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [more, ink] of [[1.6, '#a59a7c'], [0, null]]) for (const e of town.streets.edges) { g.strokeStyle = ink ?? (e.cls === 'main' || e.cls === 'highway' ? '#8d8a84' : '#efe8d4'); g.lineWidth = (e.half * 2 + more) * TABLE.k * per; g.beginPath(); for (const s of e.samples) g.lineTo(...at(s.x, s.z)); g.stroke(); }
  },
  /* What is beside each of them: which one it is, and what it is called. */
  card(g, c, spec, [n, ka]) {
    const { x, y, w, h } = c; g.fillStyle = '#f7f3e6'; g.fillRect(x, y, w, h); g.strokeStyle = '#2f5c52'; g.lineWidth = 4; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
    round(g, x + h * 0.5, y + h / 2, h * 0.3, h * 0.3, '#2f5c52'); g.fillStyle = '#fff'; write(g, String(n), x + h * 0.5, y + h / 2 + 2, h * 0.4, h * 0.5); g.fillStyle = '#24312d'; write(g, ka, x + h * 0.88 + (w - h) / 2, y + h / 2 + 1, h * 0.36, w - h - 8);
  },
  scripts(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#b3a88f'; g.fillRect(x, y, w, h);
    for (let i = 0; i < 70; i += 1) round(g, x + noise(i * 1.3) * w, y + noise(i * 2.9) * h, 3 + noise(i) * 14, 2 + noise(i * 5) * 8, i % 2 ? 'rgba(90,78,54,0.08)' : 'rgba(255,250,230,0.09)');
    SCRIPTS.forEach((letters, row) => {
      const s = h * 0.17; const base = y + h * (0.285 + row * 0.305); const wide = [0.98, 1.04, 0.88][row] * s; const x0 = x + w / 2 - (wide * 4 - s * 0.24) / 2;
      letters.forEach((strokes, i) => { for (const [ink, off, thick] of [['rgba(255,248,226,0.65)', 1.6, 0.125], ['#4a3f2c', 0, 0.115]]) for (const pts of strokes) line(g, ink, s * thick, pts.map(([a, b]) => [x0 + i * wide + a * s + off, base - b * s * 0.88 + off])); });
      if (row) { g.fillStyle = 'rgba(74,63,44,0.4)'; g.fillRect(x + w * 0.14, y + h * (0.065 + row * 0.305), w * 0.72, 2); }
    });
  },
  /* Two pages of him: two columns to a page, and a red letter where each begins. */
  pages(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#e7d9b4'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(90,60,30,0.28)'; g.fillRect(x + w / 2 - 3, y, 6, h);
    for (let col = 0; col < 4; col += 1) { const x0 = x + w * (0.06 + col * 0.235) + (col > 1 ? w * 0.03 : 0); for (let r = 0; r < 11; r += 1) { let at = x0; const y0 = y + h * (0.13 + r * 0.07); g.fillStyle = r === 0 ? '#8f2f24' : '#4a3620'; if (r === 0) g.fillRect(x0, y0 - 5, 7, 14); while (at < x0 + w * 0.17) { const l = 3 + noise(at + r * 7) * 9; g.fillRect(at + (r === 0 ? 9 : 0), y0, l, 3); at += l + 3; } } }
  },
  /* On the wall over it: her, and what she had to do with it. */
  silk(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#efe6cf'; g.fillRect(x, y, w, h); g.strokeStyle = '#8a6a3a'; g.lineWidth = 5; g.strokeRect(x + 5, y + 5, w - 10, h - 10);
    g.fillStyle = '#5f7f45'; for (const [a, b, r] of [[0.3, 0.3, 0.5], [0.58, 0.22, -0.4], [0.44, 0.5, 0.1]]) { g.save(); g.translate(x + a * w, y + b * h); g.rotate(r); g.beginPath(); g.moveTo(0, -h * 0.15); g.bezierCurveTo(w * 0.2, -h * 0.13, w * 0.16, h * 0.1, 0, h * 0.14); g.bezierCurveTo(-w * 0.16, h * 0.1, -w * 0.2, -h * 0.13, 0, -h * 0.15); g.fill(); g.strokeStyle = '#46602f'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -h * 0.12); g.lineTo(0, h * 0.2); g.stroke(); g.restore(); }
    for (const [a, b] of [[0.7, 0.44], [0.24, 0.62], [0.62, 0.66]]) { for (let i = 0; i < 6; i += 1) round(g, x + a * w + i * 6 - 15, y + b * h + Math.sin(i) * 3, 5, 5, i % 2 ? '#e9e4d3' : '#d8d1ba'); }
    for (let i = 0; i < 5; i += 1) round(g, x + w * (0.2 + i * 0.15), y + h * 0.84, 13, 8, i % 2 ? '#fbf6e6' : '#f1e2b4');
  },
};
/* Oak, laid like the bones of a herring: every board ends against the side of the next,
   and eight pairs of them go once round, across as well as down. */
export const parquet = (oak, gap) => {
  const [c, g] = canvasOf(256, 256); const [w, l] = [32, 128]; const ink = [1, 3, 5].map((q) => parseInt(oak.slice(q, q + 2), 16));
  g.lineWidth = 1.2; g.strokeStyle = gap;
  for (let i = 0; i < 8; i += 1) for (const down of [0, 1]) {
    const t = 0.86 + noise(i * 3.3 + down * 1.7) * 0.22; const [x, y, a, b] = down ? [i * w, (i + 1) * w, w, l] : [i * w, i * w, l, w];
    for (const dx of [-256, 0]) for (const dy of [-256, 0]) {
      g.fillStyle = `rgb(${ink.map((v) => Math.round(v * t)).join(',')})`; g.fillRect(x + dx, y + dy, a, b);
      g.fillStyle = 'rgba(70,40,16,0.13)'; for (let k = 0; k < 4; k += 1) { const at = 5 + noise(i * 7 + k * 2.3 + down) * 21; if (down) g.fillRect(x + dx + at, y + dy, 1.5, b); else g.fillRect(x + dx, y + dy + at, a, 1.5); }
      g.strokeRect(x + dx, y + dy, a, b);
    }
  }
  return c;
};

function museum(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  const card = (n, x, y, z, yaw = 0) => p.sign(`card:${n}`, 0.34, 0.15, x, y, z, yaw, 'brassDark');
  // Over what hangs or stands against the back wall: a brass arm out of it, and light under the end of it.
  const over = (x, y, w, out = 0.3) => { for (const e of [-1, 1]) block('brassDark', [x + e * w * 0.3 - 0.006, x + e * w * 0.3 + 0.006], [y, y + 0.012], [back, back + out]); p.lying('brass', 0.028, w, x, y + 0.004, back + out, 'x', 10); for (const e of [-0.3, 0, 0.3]) kit.bulb(x + e * w, y - 0.022, back + out, 0.016); };

  // Where one pays, by the door on the left, and what one could have in one's hand after it.
  const [tx, tz] = [[minX + 0.06, -2.55], [-1.98, -1.42]];
  block('green', tx, [0, 0.9], tz); for (let i = 0; i < 4; i += 1) block('greenDark', [tx[0] + 0.08 + i * 0.42, tx[0] + 0.42 + i * 0.42], [0.14, 0.78], [tz[1], tz[1] + 0.012]); block('woodLight', [tx[0], tx[1] + 0.03], [0.9, 0.94], [tz[0] - 0.02, tz[1] + 0.04]);
  p.till(-3.85, 0.94, -1.72); for (let i = 0; i < 4; i += 1) block(['roseDark', 'sky', 'mint', 'yellow'][i], [-3.42 + i * 0.13, -3.32 + i * 0.13], [0.94, 0.945 + i * 0.004], [-1.72, -1.56]); for (let i = 0; i < 6; i += 1) block(['paper', 'linen'][i % 2], [-2.86, -2.66], [0.94 + i * 0.012, 0.952 + i * 0.012], [-1.74, -1.58]);
  cylinder('chinaBlue', 0.035, 0.03, 0.08, -3.05, 0.94, -1.84, 10); p.stool(-3.95, -2.55, 'woodDark'); block('green', [tx[1] - 0.04, tx[1]], [0, 0.9], [-2.85, tz[0]]);
  solid('ticket-desk', [minX, tx[1] + 0.03], [tz[0] - 0.02, tz[1] + 0.05], 1); solid('behind-desk', [minX, tx[1]], [-2.9, tz[0]], 1);
  p.sign('photo:street', 0.62, 0.45, minX + 0.03, 1.72, -1.9, PI / 2); p.sign('photo:hills', 0.62, 0.45, minX + 0.03, 1.72, -3.55, PI / 2); p.sign('photo:family', 0.62, 0.45, minX + 0.03, 1.72, -4.35, PI / 2);

  // One: the town, on a table, and nobody is to lean on it.
  { const { x, z, w, d, y } = TABLE; const [X, Z] = [[x - w / 2, x + w / 2], [z - d / 2, z + d / 2]];
    block('woodDark', X, [y - 0.2, y - 0.012], Z); for (const a of [X[0] + 0.12, x, X[1] - 0.12]) for (const b of [Z[0] + 0.12, Z[1] - 0.12]) block('woodDark', [a - 0.05, a + 0.05], [0, y - 0.2], [b - 0.05, b + 0.05]);
    p.top('town', w, d, x, y - 0.012, z, 0.012, 'wood'); for (const [a, b] of [[[X[0] - 0.05, X[0]], [Z[0] - 0.05, Z[1] + 0.05]], [[X[1], X[1] + 0.05], [Z[0] - 0.05, Z[1] + 0.05]], [X, [Z[0] - 0.05, Z[0]]], [X, [Z[1], Z[1] + 0.05]]]) block('wood', a, [y - 0.24, y + 0.03], b);
    if (spec.town) modelTown(p, spec.town, spec.home ?? { x: 0, z: 0 });
    solid('town', [X[0] - 0.05, X[1] + 0.05], [Z[0] - 0.05, Z[1] + 0.05], 1); card(1, x, y - 0.1, Z[1] + 0.066); }

  // Two: the axe. It lies on something green, turned to whoever stands before it.
  { const [x, z] = [3.35, -1.62]; cased(p, kit, 'axe', [x - 0.42, x + 0.42], [z - 0.32, z + 0.32], [0.86, 1.36]);
    p.add(new THREE.BoxGeometry(0.74, 0.03, 0.5).rotateX(0.5).translate(x, 1.03, z), 'greenDark');
    const s = new THREE.Shape(); [[-0.3, 0.02], [-0.27, 0.055], [-0.1, 0.035], [0.02, 0.05], [0.14, 0.1], [0.23, 0.17], [0.275, 0.08], [0.285, -0.02], [0.265, -0.12], [0.21, -0.17], [0.14, -0.09], [0.02, -0.045], [-0.1, -0.03], [-0.27, -0.045], [-0.3, -0.02]].forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); s.closePath();
    const lie = (g) => g.rotateX(-PI / 2 + 0.5).translate(x, 1.055, z + 0.01); p.add(lie(new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, steps: 1 })), 'bronze');
    for (let i = 0; i < 9; i += 1) p.add(lie(new THREE.BoxGeometry(0.034, 0.005, 0.004).rotateZ(i % 2 ? 0.9 : -0.9).translate(-0.1 + i * 0.022, 0.002, 0.033)), 'bronzeDark'); for (const [a, b, r] of [[0.16, 0.03, 0.4], [0.2, -0.04, 0], [0.16, -0.09, -0.4]]) p.add(lie(new THREE.TorusGeometry(0.026, 0.003, 4, 12).rotateZ(r).translate(a, b, 0.032)), 'bronzeDark');
    card(2, x, 0.7, z + 0.345); }

  // Three: the jar, in the ground that it stands in, and both of them cut in half.
  { const [x, z1, top] = [2.95, -5.62, 1.36]; const jar = [[0.04, 0.06], [0.14, 0.13], [0.27, 0.38], [0.36, 0.72], [0.345, 0.98], [0.25, 1.18], [0.185, 1.29], [0.21, 1.36]]; const inner = jar.map(([r, y], i) => [Math.max(0.02, r - 0.035), i ? y : y + 0.03]);
    const path = (of) => { const s = new THREE.Path(); of.forEach(([r, y], i) => (i ? s.lineTo(r, y) : s.moveTo(r, y))); [...of].reverse().forEach(([r, y]) => s.lineTo(-r, y)); s.closePath(); return s; };
    const face = new THREE.Shape([[-0.72, 0], [0.72, 0], [0.72, top], [-0.72, top]].map(([a, b]) => new THREE.Vector2(a, b))); face.holes.push(path(jar.map(([r, y], i) => (i === jar.length - 1 ? [r, top - 0.001] : [r, y]))));
    const put = (g, ink) => p.add(g.translate(x, 0, z1), ink); put(new THREE.ShapeGeometry(face), 'earthBrown');
    const shell = new THREE.Shape(path(jar).getPoints()); shell.holes.push(path(inner.map(([r, y], i) => (i === inner.length - 1 ? [r, 1.355] : [r, y])))); put(new THREE.ShapeGeometry(shell).translate(0, 0, 0.004), 'clay');
    const half = (pts, ink) => put(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 14, PI / 2, PI), ink); const level = 0.86; const cutAt = inner.findIndex(([, y]) => y > level); const between = [(inner[cutAt - 1][0] + inner[cutAt][0]) / 2, level];
    half([[0.001, inner[0][1]], ...inner.slice(0, cutAt), between], 'wineDark'); half([between, ...inner.slice(cutAt)], 'wax'); put(new THREE.CircleGeometry(between[0], 14, 0, PI).rotateX(-PI / 2).translate(0, level, 0), 'wineRed');
    block('earthBrown', [x - 0.72, x - 0.7], [0, top], [back, z1]); block('earthBrown', [x + 0.7, x + 0.72], [0, top], [back, z1]); block('leaf', [x - 0.72, x - 0.24], [top, top + 0.02], [back, z1]); block('leaf', [x + 0.24, x + 0.72], [top, top + 0.02], [back, z1]); block('leaf', [x - 0.24, x + 0.24], [top, top + 0.02], [back, z1 - 0.24]);
    for (let i = 0; i < 26; i += 1) { const [a, b] = [(noise(i * 3.1) - 0.5) * 1.36, 0.08 + noise(i * 1.7) * 1.2]; const r = jar.reduce((q, [rr, yy]) => (Math.abs(yy - b) < 0.18 ? Math.max(q, rr) : q), 0); if (Math.abs(a) > r + 0.05) p.ball(i % 3 ? 'stoneDark' : 'sand', 0.018 + noise(i) * 0.022, x + a, b, z1, [1.3, 0.8, 0.5], 0, 0); }
    cylinder('stone', 0.27, 0.28, 0.05, x + 0.42, top + 0.02, back + 0.3, 14); solid('wine-jar', [x - 0.74, x + 0.74], [back, z1 + 0.02], 1.5); card(3, x - 0.42, 1.18, z1 + 0.02); }

  // Four: the stone, and his book before it.
  { const [x, z] = [-1.55, back + 0.14]; block('stoneDark', [x - 0.62, x + 0.62], [0, 0.2], [back, back + 0.42]); p.sign('scripts', 0.96, 1.34, x, 0.87, z + 0.1, 0, 'stone'); block('stone', [x - 0.48, x + 0.48], [0.2, 1.54], [back + 0.04, z + 0.09]);
    block('woodDark', [x + 0.86, x + 0.94], [0, 0.82], [back + 0.3, back + 0.38]); block('woodDark', [x + 0.68, x + 1.12], [0, 0.05], [back + 0.14, back + 0.54]); p.add(new THREE.BoxGeometry(0.6, 0.04, 0.46).rotateX(0.5).translate(x + 0.9, 0.92, back + 0.36), 'wood'); sloping(kit, 'pages', 0.5, 0.36, x + 0.9, 0.963, back + 0.37, 0.5, 'paper', 0.035);
    solid('stone', [x - 0.64, x + 1.22], [back, back + 0.62], 1.4); card(4, x, 0.1, back + 0.44); }

  // Five: what the town was known for.
  { const x = -3.55; const [z0, z1] = [back + 0.05, back + 0.95]; const z = (z0 + z1) / 2; cased(p, kit, 'silk', [x - 0.5, x + 0.5], [z0, z1], [0.16, 2.0], 'woodLight');
    const turned = (pts, ink, from = 0, by = PI * 2) => p.add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 18, from, by).translate(x, 0.2, z), ink);
    turned([[0.33, 0.03], [0.3, 0.28], [0.22, 0.66], [0.13, 0.94]], 'silkRed'); turned([[0.335, 0.03], [0.332, 0.08]], 'goldLeaf'); turned([[0.13, 0.94], [0.155, 1.12], [0.17, 1.26], [0.12, 1.36], [0.05, 1.4], [0.045, 1.5], [0.001, 1.52]], 'silkRed'); turned([[0.137, 0.92], [0.14, 0.99]], 'goldLeaf');
    for (const e of [-1, 1]) p.add(new THREE.CylinderGeometry(0.05, 0.1, 0.62, 10, 1, true).rotateZ(e * 0.22).translate(x + e * 0.23, 1.17, z + 0.02), 'silkRed'); block('goldLeaf', [x - 0.03, x + 0.03], [0.34, 1.12], [z + 0.2, z + 0.215]);
    turned([[0.3, 0.42], [0.24, 0.9], [0.2, 1.3], [0.1, 1.56], [0.07, 1.6]], 'linen', PI * 0.72, PI * 0.56); cylinder('silkRed', 0.075, 0.07, 0.06, x, 1.72, z, 14); cylinder('goldLeaf', 0.077, 0.077, 0.015, x, 1.74, z, 14);
    for (let i = 0; i < 9; i += 1) p.ball(i % 3 ? 'linen' : 'cheese', 0.024, x - 0.36 + (i % 3) * 0.055, 0.225, z1 - 0.2 + Math.floor(i / 3) * 0.04, [1.5, 0.9, 0.9], i, 1); for (let i = 0; i < 3; i += 1) p.ring(['cheese', 'linen', 'silkRed'][i], 0.055, 0.02, x + 0.2 + i * 0.09, 0.225 + (i % 2) * 0.02, z1 - 0.16, 12);
    p.sign('silk', 0.5, 0.62, x + 0.95, 1.6, back + 0.03); card(5, x, 0.08, z1 + 0.03); }

  // Six: four strings, and who sang to them.
  { const x = 1.02; block('wine', [x - 0.6, x + 0.6], [0.25, 2.3], [back, back + 0.05]); block('woodDark', [x - 0.63, x + 0.63], [2.3, 2.34], [back, back + 0.07]); block('woodDark', [x - 0.63, x + 0.63], [0.2, 0.25], [back, back + 0.12]);
    p.add(new THREE.SphereGeometry(1, 16, 10).scale(0.17, 0.25, 0.1).translate(x, 0.86, back + 0.1), 'woodLight'); p.add(new THREE.CylinderGeometry(0.155, 0.155, 0.012, 20).rotateX(PI / 2).scale(1, 1.46, 1).translate(x, 0.87, back + 0.19), 'cheeseDark'); p.add(new THREE.CylinderGeometry(0.03, 0.03, 0.014, 12).rotateX(PI / 2).translate(x, 0.9, back + 0.192), 'black');
    block('wood', [x - 0.02, x + 0.02], [1.08, 1.86], [back + 0.13, back + 0.17]); p.add(new THREE.BoxGeometry(0.075, 0.17, 0.03).rotateX(-0.25).translate(x, 1.93, back + 0.13), 'woodDark'); for (const [a, b] of [[-1, 1.9], [1, 1.9], [-1, 1.97], [1.1, 1.5]]) p.lying('horn', 0.008, 0.07, x + a * 0.05, b, back + 0.14, 'x', 6); for (const a of [-0.011, -0.004, 0.004, 0.011]) block('linen', [x + a - 0.0012, x + a + 0.0012], [0.76, 1.92], [back + 0.198, back + 0.2]); block('woodDark', [x - 0.05, x + 0.05], [0.75, 0.765], [back + 0.19, back + 0.2]);
    p.sign('photo:family', 0.36, 0.27, x - 0.36, 1.62, back + 0.07); p.sign('photo:hills', 0.36, 0.27, x + 0.36, 1.62, back + 0.07); solid('chonguri', [x - 0.63, x + 0.63], [back, back + 0.3], 2.3); card(6, x, 0.4, back + 0.066); }

  // To sit down and think about it; and what has been dug up in people's gardens since.
  block('woodLight', [maxX - 0.42, maxX - 0.04], [0.42, 0.47], [-4.1, -2.7]); for (const z of [-4.0, -2.8]) block('woodDark', [maxX - 0.4, maxX - 0.06], [0, 0.42], [z - 0.03, z + 0.03]); solid('bench', [maxX - 0.44, maxX], [-4.13, -2.67], 0.5);
  p.shelves('finds', [maxX - 0.3, maxX], [-5.35, -4.45], [0.5, 0.95, 1.4], { colour: 'woodLight', h: 1.75, posts: 1, facing: 'x-' });
  for (const [i, y] of [0.5, 0.95, 1.4].entries()) for (let k = 0; k < 3; k += 1) { const z = -5.15 + k * 0.28; if ((i + k) % 3 === 0) p.jug(maxX - 0.16, y, z, 0.85, k % 2 ? 'clayPale' : 'clay'); else if ((i + k) % 3 === 1) { cylinder('clayPale', 0.07, 0.04, 0.05, maxX - 0.16, y, z, 12); } else p.ball('clayDark', 0.055, maxX - 0.16, y + 0.045, z, [1, 0.8, 1], k); }
  p.plant(1.5, 0, -0.62, 1.15); solid('plant', [1.3, 1.7], [-0.82, FRONT], 0.9);
  over(1.02, 2.42, 0.7); over(-1.55, 1.92, 0.7, 0.36); over(2.95, 1.98, 0.8, 0.5); over(-3.55, 2.3, 0.6, 0.5); p.lamp(-3.3, 2.3, -1.72, 'greenDark');

  return {
    keeper: { x: -3.35, z: -2.42, figure: 'female', who: { figure: 'ana', tall: 1.66, build: 1.02 }, look: { shirt: 0x7a3a44, apron: 0x2f5c52, trousers: 0x33333c, hair: 0x8f8578 } },
    guests: [
      // Somebody's class, before lunch; and an old man who comes about the jar.
      { at: [0.95, -2.2], yaw: PI + 0.1, does: 'idle', talks: 0.8, sort: 'girl', style: { figure: 'gogo', top: 0xc45a6a, bottom: 0x3a4a6a, hair: 0x3a2618 }, from: 10, to: 13 },
      { at: [-0.5, -2.24], yaw: PI - 0.2, does: 'idle', talks: 0.9, sort: 'boy', style: { figure: 'bichi', top: 0x3f6f8a, bottom: 0x4a4438, hair: 0x2c1f16 }, from: 10, to: 13 },
      { at: [0.35, -4.72], yaw: 0, does: 'serve', talks: -0.2, sort: 'woman', style: { figure: 'eka', top: 0x4a6a5a, bottom: 0x3a3844, hair: 0x5a3a24 }, from: 10, to: 13 },
      { at: [2.6, -4.85], yaw: PI + 0.2, does: 'still', talks: 2, sort: 'papa', style: { figure: 'papa', top: 0x6a5f4c, bottom: 0x3f3c38, hair: 0xc4c0b6 }, from: 14.5, to: 17.5 },
    ],
    lamps: [[-0.4, 2.2, -3.4], [3.2, 2.1, -1.4], [2.2, 2.1, -4.9], [-2.6, 2.1, -4.8], [-3.3, 2.1, -1.4]], lampPower: 0.62, lampColour: 0xffdcae,
    counter: { x: -3.35, z: -0.85 }, counterZone: { x: [-4.3, -2.4], z: [-1.38, -0.3] },
    looks: [
      { id: 'town', name: 'the town', at: [TABLE.x, 0.95, TABLE.z], from: [0.25, -2.25], wide: 1.3 }, { id: 'axe', name: 'the axe', at: [3.35, 1.1, -1.62], from: [3.35, -0.85] },
      { id: 'jar', name: 'the wine jar', at: [2.95, 0.9, -5.6], from: [3.0, -5.0] }, { id: 'letters', name: 'the letters', at: [-1.4, 1, back + 0.3], from: [-1.4, -5.1] },
      { id: 'silk', name: 'the dress', at: [-3.55, 1.1, back + 0.5], from: [-3.5, -4.75] }, { id: 'chonguri', name: 'the chonguri', at: [1.02, 1.1, back + 0.1], from: [1.0, -5.3] },
    ],
    greeting: (hour) => `🏛️ “${hello(hour)}! It’s all in the one room, so nobody has ever got lost.”`,
  };
}

/* -------------------------------------------------------------------- */
/* The theatre                                                           */
/* -------------------------------------------------------------------- */

/** Something drawn in metres and up from the floor, into a place on a sheet. */
function inMetres(g, { x, y, w, h }, wide, high, draw) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y + h); g.scale(w / wide, -h / high); draw(g, wide, high); g.restore();
}
/* What is behind them on the stage, for each of the three plays there are (PLAYS in
   counters.js says which it is tonight). Canvas, painted by somebody who had a big brush,
   and to be seen from the twelfth seat. */
const vines = (g, x0, x1, y, s, ink) => { for (let x = x0; x < x1; x += 0.24 * s) { line(g, '#6a4d30', 0.022 * s, [[x, y], [x, y + 0.24 * s]]); for (let i = 0; i < 4; i += 1) round(g, x + (noise(x * 7 + i) - 0.5) * 0.2 * s, y + (0.18 + noise(x * 3 + i) * 0.12) * s, 0.07 * s, 0.05 * s, i % 2 ? ink : '#5d7a35'); } };
const hut = (g, x, y, s, roof) => { shape(g, '#efe2c6', [[x - 0.26 * s, y], [x + 0.26 * s, y], [x + 0.26 * s, y + 0.3 * s], [x - 0.26 * s, y + 0.3 * s]]); shape(g, roof, [[x - 0.34 * s, y + 0.28 * s], [x + 0.34 * s, y + 0.28 * s], [x + 0.2 * s, y + 0.5 * s], [x - 0.2 * s, y + 0.5 * s]]); shape(g, '#4a5f7a', [[x - 0.15 * s, y + 0.1 * s], [x - 0.04 * s, y + 0.1 * s], [x - 0.04 * s, y + 0.22 * s], [x - 0.15 * s, y + 0.22 * s]]); shape(g, '#6a4528', [[x + 0.06 * s, y], [x + 0.16 * s, y], [x + 0.16 * s, y + 0.21 * s], [x + 0.06 * s, y + 0.21 * s]]); };
const fade = (g, w, y0, y1, a, b) => { const d = g.createLinearGradient(0, y1, 0, y0); d.addColorStop(0, a); d.addColorStop(1, b); g.fillStyle = d; g.fillRect(0, y0, w, y1 - y0); };
const SCENES = {
  /* One river, and a bridge to each side of the quarrel. */
  bridges(g, w, h) {
    fade(g, w, 0, h, '#e8a765', '#f7e3b4'); round(g, 4.95, 1.98, 0.2, 0.2, '#fdf3cf');
    shape(g, '#8d9db4', [[0, 1.3], [0.8, 1.9], [1.5, 1.6], [2.4, 2.1], [3.3, 1.66], [4.4, 2.0], [5.4, 1.6], [w, 1.94], [w, 1], [0, 1]]);
    shape(g, '#7f9a62', [[0, 1.42], [1.2, 1.52], [2.7, 1.24], [3.6, 1.24], [5.1, 1.5], [w, 1.4], [w, 0], [0, 0]]);
    shape(g, '#6fa6bd', [[2.85, 1.25], [3.5, 1.25], [3.75, 0.8], [4.5, 0], [1.8, 0], [2.6, 0.8]]);
    for (let i = 0; i < 16; i += 1) { const y = 0.06 + i * 0.07; const m = 3.17 + (noise(i) - 0.5) * 0.5; line(g, 'rgba(240,250,250,0.55)', 0.016, [[m - 0.16, y], [m + 0.2, y]]); }
    shape(g, '#b7a98f', [[2.2, 1.0], [2.75, 1.22], [3.6, 1.22], [4.15, 1.0], [4.15, 0.86], [3.72, 0.88], [3.5, 1.06], [2.85, 1.06], [2.62, 0.88], [2.2, 0.86]]); line(g, '#857a64', 0.02, [[2.2, 1.0], [2.75, 1.22], [3.6, 1.22], [4.15, 1.0]]);
    for (let i = 0; i < 17; i += 1) shape(g, i % 2 ? '#8f6236' : '#a87443', [[1.62 + i * 0.185, 0.36], [1.79 + i * 0.185, 0.36], [1.79 + i * 0.185, 0.52], [1.62 + i * 0.185, 0.52]]);
    for (const y of [0.72, 0.86]) line(g, '#6d4724', 0.028, [[1.55, y], [4.85, y]]); for (let i = 0; i < 7; i += 1) line(g, '#6d4724', 0.034, [[1.6 + i * 0.54, 0.4], [1.6 + i * 0.54, 0.92]]);
    hut(g, 0.85, 0.98, 1.1, '#a8452f'); hut(g, 5.5, 0.98, 1.1, '#3f6f8a'); for (const [y, s] of [[0.72, 0.8], [0.4, 1], [0.04, 1.25]]) { vines(g, 0.05, 1.42, y, s, '#7a2f4a'); vines(g, 4.98, w, y, s, '#c9b04a'); }
  },
  /* Somebody's kitchen, at night, and the door has not been shut. */
  goat(g, w, h) {
    g.fillStyle = '#d8b884'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 0.32) { g.fillStyle = `rgba(90,55,25,${0.05 + noise(x * 9) * 0.1})`; g.fillRect(x, 0, 0.31, h); line(g, 'rgba(70,42,18,0.5)', 0.012, [[x, 0], [x, h]]); }
    g.fillStyle = '#8a5a30'; g.fillRect(0, 0, w, 0.1); g.fillRect(0, h - 0.14, w, 0.14);
    shape(g, '#6a4528', [[0.95, 0.95], [2.05, 0.95], [2.05, 2.0], [0.95, 2.0]]); shape(g, '#1d2d52', [[1.03, 1.03], [1.97, 1.03], [1.97, 1.92], [1.03, 1.92]]); round(g, 1.72, 1.66, 0.12, 0.12, '#f6ecc4'); for (const [x, y] of [[1.2, 1.8], [1.36, 1.5], [1.52, 1.84], [1.16, 1.3]]) round(g, x, y, 0.014, 0.014, '#fff'); line(g, '#6a4528', 0.04, [[1.5, 1.0], [1.5, 1.95]]); line(g, '#6a4528', 0.04, [[1.0, 1.46], [2.0, 1.46]]);
    for (const e of [-1, 1]) shape(g, '#b23a35', [[1.5 + e * 0.62, 2.06], [1.5 + e * 0.2, 2.06], [1.5 + e * 0.5, 1.4], [1.5 + e * 0.62, 0.9]]);
    // On the wall: a rug, as there is one on everybody's.
    shape(g, '#8f2a30', [[2.55, 1.0], [3.7, 1.0], [3.7, 2.05], [2.55, 2.05]]); g.strokeStyle = '#e0b352'; g.lineWidth = 0.05; g.strokeRect(2.62, 1.07, 1.01, 0.91); for (const [r, ink] of [[0.34, '#e0b352'], [0.25, '#24405f'], [0.13, '#f0e2c0']]) shape(g, ink, [[3.12 - r, 1.525], [3.12, 1.525 - r * 1.1], [3.12 + r, 1.525], [3.12, 1.525 + r * 1.1]]);
    // The door, and who is in it.
    shape(g, '#5a3a1e', [[4.2, 0], [5.4, 0], [5.4, 2.14], [4.2, 2.14]]); shape(g, '#16223f', [[4.3, 0], [5.3, 0], [5.3, 2.05], [4.3, 2.05]]); shape(g, '#a06a38', [[5.3, 0], [5.95, -0.1], [5.95, 2.2], [5.3, 2.05]]); round(g, 5.42, 1.0, 0.04, 0.04, '#e0b352');
    shape(g, '#f4eee0', [[4.55, 0], [5.25, 0], [5.3, 0.72], [4.92, 0.98], [4.64, 0.7]]); round(g, 4.72, 1.12, 0.2, 0.27, '#f8f3e7'); round(g, 4.58, 0.98, 0.15, 0.12, '#f1e6d2'); shape(g, '#e6dcc4', [[4.5, 0.9], [4.66, 0.9], [4.55, 0.62]]);
    for (const e of [0, 1]) { line(g, '#8b7a5c', 0.055, [[4.68 + e * 0.14, 1.34], [4.76 + e * 0.17, 1.6], [4.92 + e * 0.17, 1.72]]); round(g, 4.93 + e * 0.02, 1.22 - e * 0.02, 0.13, 0.05, '#e9dfc8'); } round(g, 4.66, 1.18, 0.032, 0.032, '#e8b93a'); round(g, 4.66, 1.18, 0.012, 0.03, '#111'); round(g, 4.49, 1.0, 0.018, 0.018, '#5a3a2a');
    // A stove, with something on it that was for somebody else.
    shape(g, '#e9e2d2', [[0.12, 0], [0.78, 0], [0.78, 0.8], [0.12, 0.8]]); shape(g, '#e2702a', [[0.26, 0.14], [0.64, 0.14], [0.64, 0.42], [0.26, 0.42]]); shape(g, '#f7c65a', [[0.32, 0.14], [0.58, 0.14], [0.45, 0.38]]); round(g, 0.45, 0.93, 0.2, 0.14, '#4c5a63'); line(g, '#9a948a', 0.13, [[0.45, 1.06], [0.45, h]]);
  },
  /* The stop at the edge of the town, a while after the time that is written on it. */
  bus(g, w, h) {
    fade(g, w, 0, h, '#131f42', '#53638f'); for (let i = 0; i < 46; i += 1) round(g, noise(i * 1.7) * w, 1.1 + noise(i * 4.3) * 1.4, 0.008 + noise(i) * 0.012, 0.008 + noise(i) * 0.012, 'rgba(255,255,240,0.9)');
    round(g, 1.25, 1.95, 0.36, 0.36, 'rgba(250,240,200,0.12)'); round(g, 1.25, 1.95, 0.24, 0.24, '#f7edc6'); round(g, 1.18, 2.0, 0.05, 0.05, 'rgba(180,170,130,0.35)'); round(g, 1.33, 1.88, 0.035, 0.035, 'rgba(180,170,130,0.35)');
    shape(g, '#2a3a63', [[0, 0.9], [1.1, 1.3], [2.3, 1.06], [3.6, 1.42], [4.7, 1.1], [w, 1.34], [w, 0.6], [0, 0.6]]); shape(g, '#1e3040', [[0, 0.76], [w, 0.8], [w, 0], [0, 0]]);
    shape(g, '#5a5f6b', [[2.9, 0.77], [3.12, 0.77], [5.4, 0], [1.5, 0]]); for (const [y0, y1] of [[0.02, 0.2], [0.3, 0.42], [0.5, 0.58]]) shape(g, '#d8d2b8', [[3.0 + (0.77 - y0) * 0.5 - 0.03, y0], [3.0 + (0.77 - y0) * 0.5 + 0.04, y0], [3.0 + (0.77 - y1) * 0.5 + 0.025, y1], [3.0 + (0.77 - y1) * 0.5 - 0.02, y1]]);
    for (const [x, s] of [[0.35, 1.25], [0.85, 1.05], [1.95, 0.8], [2.35, 0.66], [3.65, 0.64], [4.05, 0.82]]) { round(g, x, 0.62 + 0.5 * s, 0.13 * s, 0.62 * s, '#15283a'); round(g, x - 0.03, 0.66 + 0.5 * s, 0.05 * s, 0.5 * s, '#21405a'); }
    for (const e of [-1, 1]) { round(g, 3.02 + e * 0.06, 0.86, 0.1, 0.1, 'rgba(255,220,130,0.25)'); round(g, 3.02 + e * 0.06, 0.86, 0.034, 0.034, '#ffe9a8'); }
    shape(g, 'rgba(255,224,140,0.3)', [[5.42, 2.02], [4.55, 0], [6.2, 0]]); line(g, '#20262e', 0.055, [[5.42, 0], [5.42, 2.02]]); round(g, 5.42, 2.04, 0.11, 0.08, '#ffe7a0'); line(g, '#c9ced6', 0.03, [[4.72, 0], [4.72, 1.25]]); shape(g, '#d8b43a', [[4.44, 1.2], [5.0, 1.2], [5.0, 1.52], [4.44, 1.52]]); shape(g, '#1c2c55', [[4.48, 1.24], [4.96, 1.24], [4.96, 1.48], [4.48, 1.48]]);
    g.save(); g.translate(4.72, 1.36); g.scale(0.01, -0.01); g.fillStyle = '#f4e3a0'; write(g, 'ქუთაისი', 0, 0, 12, 44); g.restore();
  },
};
const WIDE = 6.4; const TALL = 2.48;
const THEATRE_DRAWS = {
  /* What is on, as it hangs by the way in: the picture is the one on the stage. */
  poster(g, c, spec, [scene, ka, en]) {
    const { x, y, w, h } = c; g.fillStyle = '#f3e6c8'; g.fillRect(x, y, w, h); inMetres(g, { x: x + 10, y: y + 10, w: w - 20, h: h * 0.56 }, 3.4, 2.48, (q) => { q.translate({ bridges: -1.5, goat: -2.7, bus: -2.4 }[scene], 0); SCENES[scene](q, WIDE, TALL); });
    g.fillStyle = '#7a1d2a'; write(g, ka, x + w / 2, y + h * 0.69, h * 0.12, w - 24, { family: SERIF }); g.fillStyle = '#4a3a2a'; write(g, en, x + w / 2, y + h * 0.81, h * 0.07, w - 24, { family: SERIF, weight: 'italic' }); write(g, '19:00', x + w / 2, y + h * 0.92, h * 0.075, w - 24); g.strokeStyle = '#7a1d2a'; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
  },
  tonight(g, c) { const { x, y, w, h } = c; g.fillStyle = '#c79a3d'; g.fillRect(x, y, w, h); g.fillStyle = '#4a1018'; write(g, 'ამაღამ', x + w / 2, y + h / 2 + 1, h * 0.62, w - 10); },
  /* Where one can sit, and what is gone already. */
  plan(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#fbf6e6'; g.fillRect(x, y, w, h); g.fillStyle = '#7a1d2a'; g.fillRect(x + w * 0.16, y + 6, w * 0.68, h * 0.14); g.fillStyle = '#fbf6e6'; write(g, 'სცენა', x + w / 2, y + 7 + h * 0.07, h * 0.1, w * 0.5);
    for (let r = 0; r < 3; r += 1) for (let i = 0; i < 8; i += 1) { g.fillStyle = noise(r * 9 + i * 4.1) > 0.62 ? '#7a1d2a' : '#d8c9a4'; g.fillRect(x + w * (0.1 + i * 0.09 + (i > 3 ? 0.08 : 0)), y + h * (0.34 + r * 0.2), w * 0.07, h * 0.12); }
  },
  carpet(g, c) { const { x, y, w, h } = c; g.fillStyle = '#7d1f2d'; g.fillRect(x, y, w, h); g.fillStyle = '#c79a3d'; for (const e of [0.07, 0.9]) g.fillRect(x + w * e, y, w * 0.03, h); for (let i = 0; i < 9; i += 1) { const [a, b] = [x + w / 2, y + h * (i + 0.5) / 9]; shape(g, i % 2 ? '#a83a44' : '#9b2f3b', [[a - w * 0.2, b], [a, b - h * 0.04], [a + w * 0.2, b], [a, b + h * 0.04]]); } },
  music(g, c) { const { x, y, w, h } = c; g.fillStyle = '#f8f3e3'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(40,30,20,0.75)'; for (let r = 0; r < 4; r += 1) { for (let l = 0; l < 5; l += 1) g.fillRect(x + 6, y + 8 + r * h * 0.23 + l * 4, w - 12, 0.9); for (let i = 0; i < 9; i += 1) { const [a, b] = [x + 14 + i * (w - 28) / 8, y + 8 + r * h * 0.23 + noise(r * 7 + i) * 16]; round(g, a, b, 3, 2.3, 'rgba(30,20,14,0.9)'); g.fillRect(a + 2, b - 11, 1.2, 11); } } },
};
/** Damask, over a dado: the paper in the hall, which was good once and has been looked after. */
const damask = () => mural(1.2, 3.4, (g, w, h) => {
  g.fillStyle = '#e2cb98'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 6; r += 1) for (let k = -1; k < 4; k += 1) { const [x, y] = [(k + (r % 2) / 2) * 0.4 + 0.1, 1.3 + r * 0.36]; for (const e of [-1, 1]) { g.fillStyle = '#d2b679'; g.beginPath(); g.moveTo(x, y - 0.16); g.bezierCurveTo(x + e * 0.17, y - 0.1, x + e * 0.13, y + 0.08, x, y + 0.16); g.bezierCurveTo(x + e * 0.05, y + 0.02, x + e * 0.05, y - 0.06, x, y - 0.16); g.fill(); } round(g, x, y + 0.01, 0.03, 0.055, '#c7a663'); }
  g.fillStyle = '#6f1c29'; g.fillRect(0, 0, w, 1.02); for (let k = 0; k < 2; k += 1) { g.strokeStyle = '#c79a3d'; g.lineWidth = 0.014; g.strokeRect(0.07 + k * 0.6, 0.2, 0.46, 0.64); }
  g.fillStyle = '#c79a3d'; g.fillRect(0, 1.02, w, 0.045); g.fillStyle = '#54141f'; g.fillRect(0, 0, w, 0.1); g.fillStyle = '#c79a3d'; g.fillRect(0, 3.2, w, 0.03); g.fillStyle = '#efe0bb'; g.fillRect(0, 3.23, w, 0.2);
});
/* When there is somebody on the stage: at the rehearsal, and in the evening. */
const REHEARSAL = [15, 17]; const EVENING = [19, 21.25];
const playing = (hour) => [REHEARSAL, EVENING].some(([a, b]) => hour >= a && hour < b);
const THEATRE = { half: 5.84, deep: 5.84 };
const STAGE = { half: 3.6, edge: -3.85, h: 0.62 };

function theatre(kit, spec) {
  const { minX, maxX, back } = spec.room; const { half, edge, h } = STAGE;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  const gilt = (x0, x1, y0, y1, z) => { for (const [a, b, c, d] of [[x0, x1, y0, y0 + 0.02], [x0, x1, y1 - 0.02, y1], [x0, x0 + 0.02, y0, y1], [x1 - 0.02, x1, y0, y1]]) block('goldLeaf', [a, b], [c, d], [z, z + 0.012]); };

  // The stage, between two pillars, and a rod across from the one to the other.
  for (let i = 0; i < 9; i += 1) block(i % 2 ? 'woodLight' : 'wood', [-half, half], [h - 0.05, h], [back + (i * (edge - back)) / 9, back + ((i + 1) * (edge - back)) / 9]);
  block('wine', [-half, half], [0, h - 0.05], [edge - 0.06, edge]); block('goldLeaf', [-half, half], [h - 0.06, h + 0.015], [edge, edge + 0.05]); for (let i = 0; i < 6; i += 1) gilt(-half + 0.12 + i * 1.18, -half + 1.18 + i * 1.18, 0.1, h - 0.14, edge);
  for (const e of [-1, 1]) {
    const x = e * (half + 0.05); block('wine', [x - 0.05, x + 0.05], [0, 3.2], [back, edge - 0.1]);
    cylinder('goldLeaf', 0.09, 0.1, 2.5, x, h + 0.12, edge - 0.02, 14); cylinder('cream', 0.16, 0.18, h + 0.12, x, 0, edge - 0.02, 14); cylinder('goldLeaf', 0.17, 0.1, 0.16, x, 3.12, edge - 0.02, 14); for (const y of [1.0, 2.1]) p.ring('goldLeaf', 0.1, 0.018, x, y, edge - 0.02, 12);
    // A box on either side, for whoever would rather be looked at.
    const [a, b] = e < 0 ? [minX, -half - 0.1] : [half + 0.1, maxX]; block('wine', [a, b], [0.8, 0.88], [back, edge]); block('cream', [a, b], [0, 1.4], [edge - 0.05, edge + 0.02]); block('velvet', [a, b], [1.4, 1.47], [edge - 0.12, edge + 0.08]);
    gilt(a + 0.14, b - 0.14, 0.16, 0.74, edge + 0.02); for (let i = 0; i < 3; i += 1) { const at = a + ((i + 0.5) * (b - a)) / 3; p.add(new THREE.TorusGeometry(0.17, 0.02, 5, 14, PI).rotateZ(PI).translate(at, 1.26, edge + 0.03), 'goldLeaf'); p.ball('goldLeaf', 0.035, at, 1.08, edge + 0.035, [1, 1.3, 0.6], 0, 1); }
    for (const at of [a + 0.62, b - 0.62]) { block('curtain', [at - 0.23, at + 0.23], [1.26, 1.34], [-4.75, -4.3]); block('curtain', [at - 0.23, at + 0.23], [1.34, 1.86], [-4.83, -4.75]); for (const u of [-0.21, 0.21]) for (const v of [-4.72, -4.33]) block('goldLeaf', [at + u - 0.018, at + u + 0.018], [0.88, 1.26], [v - 0.018, v + 0.018]); }
  }
  p.lying('brass', 0.02, half * 2 + 0.1, 0, 3.22, edge - 0.1, 'x', 8);
  for (let i = 0; i < 9; i += 1) p.add(new THREE.CircleGeometry(0.4, 10, PI, PI).scale(1, 0.62, 1).translate(-half + 0.4 + i * 0.8, 3.12, back + 0.1 + (i % 2) * 0.012), i % 2 ? 'curtainDark' : 'curtain'); block('goldLeaf', [-half, half], [3.1, 3.18], [back + 0.1, back + 0.14]); block('curtain', [-half, half], [3.18, 3.4], [back + 0.06, back + 0.12]);
  solid('stage', [minX, maxX], [back, edge + 0.08], 1.4);

  // For all three of them: something to sit on, and something to put a jug on.
  block('woodDark', [-2.35, -1.25], [h + 0.4, h + 0.45], [-5.15, -4.8]); for (const x of [-2.25, -1.35]) block('woodDark', [x - 0.03, x + 0.03], [h, h + 0.4], [-5.1, -4.85]);
  cylinder('woodDark', 0.36, 0.36, 0.035, 1.7, h + 0.68, -5.05, 16); cylinder('woodDark', 0.03, 0.05, 0.68, 1.7, h, -5.05, 8); cylinder('woodDark', 0.17, 0.2, 0.03, 1.7, h, -5.05, 12); p.jug(1.62, h + 0.715, -5.1, 1.1); p.glass(1.86, h + 0.715, -4.96, 'cream');

  // Twenty-four seats, and the way between them.
  for (const [r, z] of [-2.85, -2.07, -1.29].entries()) for (const e of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) { const x = e * (0.79 + i * 0.6); block('curtain', [x - 0.25, x + 0.25], [0.4, 0.5], [z - 0.23, z + 0.2]); block(i % 2 ? 'curtain' : 'curtainDark', [x - 0.25, x + 0.25], [0.44, 0.98], [z + 0.2, z + 0.28]); block('goldLeaf', [x - 0.03, x + 0.03], [0.86, 0.91], [z + 0.28, z + 0.288]); }
    for (let i = 0; i < 5; i += 1) { const x = e * (0.49 + i * 0.6); block('woodDark', [x - 0.03, x + 0.03], [0, 0.66], [z - 0.2, z + 0.26]); }
    solid(`row${r}`, e < 0 ? [-2.94, -0.44] : [0.44, 2.94], [z - 0.26, z + 0.42], 1);
  }
  p.top('carpet', 0.8, 2.9, 0, 0, -2.3, 0.01, 'wine');
  p.ring('brass', 0.5, 0.018, 0, 2.95, -0.95, 24); p.ring('brass', 0.27, 0.014, 0, 3.12, -0.95, 18); block('cord', [-0.008, 0.008], [2.95, 3.4], [-0.958, -0.942]); for (let i = 0; i < 8; i += 1) { const t = (i / 8) * PI * 2; kit.bulb(Math.cos(t) * 0.5, 2.9, -0.95 + Math.sin(t) * 0.5, 0.036); }

  // Where one pays, on the left by the door, and what one can have in the interval.
  const [tx, tz] = [[minX + 0.06, -3.9], [-1.78, -1.24]];
  block('wine', tx, [0, 0.98], tz); for (let i = 0; i < 4; i += 1) gilt(tx[0] + 0.08 + i * 0.45, tx[0] + 0.46 + i * 0.45, 0.16, 0.84, tz[1]); block('woodDark', [tx[0], tx[1] + 0.03], [0.98, 1.02], [tz[0] - 0.02, tz[1] + 0.05]); block('wine', [tx[1] - 0.05, tx[1]], [0, 0.98], [-2.7, tz[0]]);
  p.till(-5.4, 1.02, -1.55); p.top('plan', 0.42, 0.26, -4.72, 1.02, -1.42, 0.006, 'woodDark'); for (let i = 0; i < 5; i += 1) block(['roseDark', 'yellow', 'mint'][i % 3], [-4.36, -4.24], [1.02 + i * 0.012, 1.03 + i * 0.012], [-1.7, -1.6]);
  for (let i = 0; i < 3; i += 1) p.bottle(-4.12 + i * 0.09, 1.02, -1.66 + (i % 2) * 0.05, ['bottle', 'yolk', 'tomato'][i]); p.plate(-4.14, 1.02, -1.4, 0.13); for (let i = 0; i < 4; i += 1) p.ball(['berry', 'gold', 'cheese'][i % 3], 0.036, -4.19 + (i % 2) * 0.09, 1.056, -1.44 + Math.floor(i / 2) * 0.08, [1, 0.7, 1], i, 1);
  p.stool(-5.4, -2.35, 'woodDark'); p.lamp(-4.7, 2.45, -1.6, 'greenDark'); solid('box-office', [minX, tx[1] + 0.03], [tz[0] - 0.02, tz[1] + 0.05], 1.1); solid('behind-office', [minX, tx[1]], [-2.72, tz[0]], 1);
  // Coats: whose they are nobody knows, they have been there since the spring.
  p.lying('brass', 0.016, 0.9, minX + 0.2, 1.72, -3.25, 'z', 8); for (const z of [-3.68, -2.82]) block('brassDark', [minX, minX + 0.2], [1.71, 1.73], [z - 0.01, z + 0.01]); [['plum', -3.6], ['steelDark', -3.4], ['olive', -3.22], ['checkRed', -3.04]].forEach(([ink, z]) => { p.add(new THREE.CylinderGeometry(0.07, 0.17, 0.86, 9).scale(1, 1, 0.52).translate(minX + 0.21, 1.22, z), ink); p.ball(ink, 0.1, minX + 0.21, 1.64, z, [1.5, 0.7, 0.55], 0, 1); }); solid('coats', [minX, minX + 0.4], [-3.76, -2.76], 1.7);

  // What is on, and a bench to change one's mind on.
  PLAYS.forEach(({ id }, i) => p.sign(`poster:${id}`, 0.64, 0.9, maxX - 0.03, 1.74, -1.0 - i * 0.82, -PI / 2, 'goldLeaf'));
  block('curtain', [maxX - 0.46, maxX - 0.05], [0.36, 0.46], [-2.55, -0.9]); block('woodDark', [maxX - 0.44, maxX - 0.07], [0.3, 0.36], [-2.52, -0.93]); for (const z of [-2.45, -1.0]) for (const x of [maxX - 0.4, maxX - 0.1]) block('goldLeaf', [x - 0.02, x + 0.02], [0, 0.3], [z - 0.02, z + 0.02]); solid('bench', [maxX - 0.48, maxX], [-2.57, -0.88], 0.5);
  // The piano, which is older than the theatre.
  const [px, pz] = [4.6, -3.5]; block('black', [px - 0.72, px + 0.72], [0.1, 1.2], [pz - 0.2, pz + 0.08]); block('black', [px - 0.72, px + 0.72], [0.6, 0.72], [pz + 0.08, pz + 0.36]); block('black', [px - 0.76, px + 0.76], [1.2, 1.24], [pz - 0.22, pz + 0.12]); for (const e of [-1, 1]) block('black', [px + e * 0.68 - 0.04, px + e * 0.68 + 0.04], [0, 0.72], [pz + 0.08, pz + 0.36]);
  block('keys', [px - 0.62, px + 0.62], [0.72, 0.735], [pz + 0.14, pz + 0.34]); for (let i = 0; i < 24; i += 1) if (![2, 6].includes(i % 7)) block('black', [px - 0.585 + i * 0.05, px - 0.56 + i * 0.05], [0.735, 0.75], [pz + 0.14, pz + 0.25]);
  p.sign('music', 0.34, 0.24, px, 0.98, pz + 0.12, 0, 'woodDark'); block('brass', [px - 0.5, px - 0.44], [1.24, 1.42], [pz - 0.08, pz - 0.02]); kit.bulb(px - 0.47, 1.46, pz - 0.05, 0.03); cylinder('curtainDark', 0.19, 0.19, 0.07, px, 0.44, pz + 0.68, 14); cylinder('black', 0.03, 0.16, 0.44, px, 0, pz + 0.68, 8); solid('piano', [px - 0.78, px + 0.78], [pz - 0.3, pz + 0.92], 1.25);

  const evening = { hours: [EVENING] }; const both = { hours: [REHEARSAL, EVENING] };
  const row = (r, x, more) => ({ at: [x, [-2.88, -2.1, -1.32][r]], yaw: PI, seat: 0.5, talks: 2, ...evening, ...more });
  return {
    keeper: { x: -4.75, z: -2.2, figure: 'female', who: { figure: 'nana', tall: 1.62, build: 1.05 }, look: { shirt: 0x5a2f56, apron: 0x5a2f56, trousers: 0x2c2a33, hair: 0x5a2d1c } },
    guests: [
      { at: [-0.95, -4.55], yaw: 0.55, up: h, part: 0, does: ['idle', 'serve', 'idle', 'folded'], talks: -0.1, sort: 'woman', style: { figure: 'lali', top: 0xa3283a, bottom: 0x6f1d2a, hair: 0x241812, skirt: true }, ...both },
      { at: [0.95, -4.6], yaw: -0.55, up: h, part: 1, does: ['folded', 'idle', 'serve'], talks: 0.1, sort: 'man', style: { figure: 'levan', top: 0x6d7f8c, bottom: 0x2f2a28, hair: 0x2a1c14, moustache: true, cap: true }, ...both },
      { at: [4.6, -2.84], yaw: PI, does: 'sit', seat: 0.5, talks: 2, sort: 'papa', style: { figure: 'papa', top: 0x2a2a30, bottom: 0x24242a, hair: 0xd2cec6 }, ...both },
      { at: [-0.79, -2.88], yaw: PI, does: 'sit', seat: 0.5, talks: -0.4, sort: 'man', style: { figure: 'keeper', top: 0x3f4a3a, bottom: 0x3a3430, hair: 0x5a5048 }, hours: [REHEARSAL] }, // and has something to say about all of it
      row(0, 1.39, { sort: 'bebia', style: { figure: 'bebia', top: 0x3f4f6a, bottom: 0x2c3040, hair: 0xd8d4cc } }), row(0, -1.99, { sort: 'woman', style: { figure: 'eka', top: 0x4a7a6a, bottom: 0x2a3a38, hair: 0x6a4428 } }),
      row(1, -0.79, { sort: 'man', style: { figure: 'gio', top: 0x6a4a34, bottom: 0x2c2c34, hair: 0x33261c } }), row(1, -1.39, { sort: 'girl', style: { figure: 'gogo', top: 0xd0a040, bottom: 0x3a3450, hair: 0x3a2618 }, seat: 0.5 }), row(1, 1.99, { sort: 'papa', style: { figure: 'papa', top: 0x4a4a52, bottom: 0x33333a, hair: 0xc8c4bc } }),
      { at: [-5.1, -4.52], up: 0.88, yaw: 0.9, seat: 0.46, talks: 0.7, sort: 'woman', style: { figure: 'ana', top: 0x2f4f7a, bottom: 0x24344f, hair: 0x8a5a30 }, ...evening },
    ],
    lamps: [[0, 2.9, -2.0], [-4.7, 2.3, -1.5], [4.6, 2.2, -1.7]], lampPower: 0.72, lampColour: 0xffc98a, daylight: 0.5, fill: 0.85,
    counter: { x: -4.75, z: -0.85 }, counterZone: { x: [-5.6, -3.7], z: [-1.2, -0.3] },
    looks: [{ id: 'stage', name: 'the stage', at: [0, 1.3, -4.7], from: [0, -3.35] }, { id: 'posters', name: 'what is on', at: [maxX - 0.1, 1.6, -1.82], from: [4.95, -1.7], wide: 1.1 }],
    // The second row, on the aisle, for whoever has a seat (evening.js).
    show: { hour: 19.5, seat: [0.79, -2.1, 0.5], out: [0, -2.1], from: [0.5, 2.5, 1.0], at: [0, 1.5, -4.6], both: 1.55, heads: [[-0.95, h + 1.72, -4.55], [0.95, h + 1.8, -4.6]] },
    moves: theatreMoves,
    greeting: (hour) => (hour >= EVENING[0] && hour < EVENING[1] ? '🎭 “Shh. It has begun.”' : hour >= REHEARSAL[0] && hour < REHEARSAL[1] ? '🎭 “Good afternoon! They are only trying it out. It is better in the evening, and it is lit.”' : `🎭 “${hello(hour)}! The curtain goes up at seven.”`),
  };
}

/* The curtain, what is behind it, and the light, which goes from the hall to the stage. */
function theatreMoves({ group, material, mats, A, hall }) {
  const { half, edge, h } = STAGE; const back = -THEATRE.deep;
  const [c, g] = canvasOf(1024, 396); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const paint = material('scenery', { map, roughness: 1 });
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 - 0.1, TALL), paint); canvas.position.set(0, h + TALL / 2, back + 0.05); canvas.name = 'scenery'; group.add(canvas);

  const cloth = material('curtain', { vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }); const [W, H, FOLDS] = [half + 0.02, 2.56, 13];
  const sheet = new THREE.PlaneGeometry(W, H, FOLDS * 8, 5).translate(W / 2, H / 2, 0); const at = sheet.getAttribute('position'); const ink = [];
  for (let i = 0; i < at.count; i += 1) { const t = (at.getX(i) / W) * FOLDS * PI * 2; const y = at.getY(i); if (y > 0.05 && y < H * 0.25) at.setY(i, 0.07); at.setZ(i, Math.sin(t) * 0.05 * (1 - 0.35 * (y / H))); const lit = 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(t)); const [r, gr, b] = at.getY(i) < 0.06 ? [0.6, 0.36, 0.07] : [0.32, 0.012, 0.026]; ink.push(r * lit, gr * lit, b * lit); }
  sheet.setAttribute('color', new THREE.Float32BufferAttribute(ink, 3)); sheet.computeVertexNormals();
  const halves = [-1, 1].map((e) => { const m = new THREE.Mesh(sheet, cloth); m.position.set(e * half, h + 0.02, edge - 0.1); m.name = 'curtain'; m.castShadow = m.receiveShadow = true; group.add(m); return [m, -e]; });

  const shell = material('footlights', { color: 0x3a2c18, emissive: 0xffd08a, emissiveIntensity: 0 });
  const feet = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 10, 5, 0, PI * 2, 0, PI / 2).rotateX(-0.5), shell, 11); const m = new THREE.Matrix4(); for (let i = 0; i < 11; i += 1) feet.setMatrixAt(i, m.makeTranslation(-3 + i * 0.6, h + 0.01, edge - 0.0)); feet.frustumCulled = false; group.add(feet);
  const lights = [-1.5, 1.5].map((x) => { const l = new THREE.PointLight(0xffe2b4, 0, 6.5, 2); l.position.set(x, 2.55, edge + 0.35); group.add(l); return l; });
  // And under the picture of what is on tonight it says so.
  const plate = new THREE.Mesh(labelledBox(0.36, 0.1, 0.02, { front: A.uv.tonight, back: A.swatch.brass }, A.swatch.brass), mats.atlas); plate.rotation.y = -PI / 2; plate.name = 'tonight'; group.add(plate);
  let open = null; let shown = ''; let light = 1;
  return ({ day = 0, hour = 12, dt = 0 }) => {
    const on = playing(hour); const play = playOf(day).id;
    if (open === null) { open = on ? 1 : 0; light = on ? 0 : 1; }
    open += ((on ? 1 : 0) - open) * (1 - Math.exp(-dt * 1.5)); if (Math.abs(open - (on ? 1 : 0)) < 0.004) open = on ? 1 : 0;
    // At the rehearsal nobody turns the lights down in the hall.
    const dark = on && hour >= EVENING[0] ? 0.3 : 1; light += (dark - light) * (1 - Math.exp(-dt * 1.2)); hall.light = light;
    // Another canvas is hung while nobody can see it.
    plate.position.set(THEATRE.half - 0.05, 1.21, -1.0 - 0.82 * PLAYS.findIndex((q) => q.id === play));
    if (play !== shown && (open < 0.02 || !shown)) { shown = play; inMetres(g, { x: 0, y: 0, w: c.width, h: c.height }, WIDE, TALL, SCENES[play]); map.needsUpdate = true; }
    for (const [half1, way] of halves) half1.scale.set(way * (1 - open * 0.86), 1, 1 + open * 1.5);
    const much = open * (hour >= EVENING[0] ? 1 : 0.55); for (const l of lights) l.intensity = 7.5 * much; shell.emissiveIntensity = 2.2 * much;
    paint.color.setScalar(0.07 + 0.93 * open); // and behind the curtain there is nothing to be seen
    return { open, light, shown };
  };
}

/* -------------------------------------------------------------------- */
/* The town hall                                                         */
/* -------------------------------------------------------------------- */

const HALL_DRAWS = {
  /* As it is on the table in the museum, but flat, and with every house that pays its rates. */
  town(g, c, spec) {
    MUSEUM_DRAWS.town(g, c, spec); if (!spec.town) return;
    const { x, y, w, h } = c; const per = w / TABLE.w; const s = TABLE.k * per; const at = (a, b) => { const [u, v] = onTable(a, b); return [x + (u - TABLE.x + TABLE.w / 2) * per, y + (v - TABLE.z + TABLE.d / 2) * per]; };
    const INK = { house: '#c08a5e', longhouse: '#c08a5e', garage: '#c08a5e', shop: '#b0533f', theatre: '#8a4a6a', townhall: '#8a4a6a', museum: '#8a4a6a', church: '#8a4a6a', market: '#b0533f', station: '#5a6f8a', flats: '#8f8a80', guesthouse: '#5a6f8a' };
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    for (const b of spec.town.solids.all) if (b.hx !== undefined && INK[b.id]) { g.save(); g.translate(...at(b.x, b.z)); g.rotate(-Math.atan2(b.s, b.c) - PI / 2); g.fillStyle = INK[b.id]; g.fillRect(-b.hx * s, -b.hz * s, b.hx * 2 * s, b.hz * 2 * s); g.restore(); }
    for (const [q, ink] of [[spec.town.centre.places.find((k) => k.id === 'townhall'), '#c8302b'], [spec.home, '#2f6fb0']]) if (q) { const [u, v] = at(q.x, q.z); round(g, u, v, 15, 15, '#fff'); round(g, u, v, 11, 11, ink); }
    g.fillStyle = '#fffdf4'; g.fillRect(x + w - 62, y + h - 96, 50, 84); g.fillStyle = '#24424f'; write(g, 'ჩ', x + w - 37, y + h - 32, 32, 40); shape(g, '#24424f', [[x + w - 42, y + h - 52], [x + w - 42, y + h - 70], [x + w - 50, y + h - 70], [x + w - 37, y + h - 88], [x + w - 24, y + h - 70], [x + w - 32, y + h - 70], [x + w - 32, y + h - 52]]);
    g.restore();
  },
  /* White, with one large cross and four small ones. */
  flag(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#f7f5f0'; g.fillRect(x, y, w, h); g.fillStyle = '#d2232a'; g.fillRect(x + w / 2 - h * 0.1, y, h * 0.2, h); g.fillRect(x, y + h * 0.4, w, h * 0.2);
    for (const [a, b] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) { const [u, v, r] = [x + w * a, y + h * b, h * 0.1]; for (const t of [0, 1, 2, 3]) { g.save(); g.translate(u, v); g.rotate((t * PI) / 2); g.beginPath(); g.moveTo(-r * 0.16, 0); g.lineTo(-r * 0.42, -r); g.lineTo(r * 0.42, -r); g.lineTo(r * 0.16, 0); g.fill(); g.restore(); } }
  },
  /* A leaf of the tree that the town lived by: the flag of nobody but this one. */
  ours(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#2f6a4a'; g.fillRect(x, y, w, h); g.fillStyle = '#e8c65a'; g.fillRect(x, y + h * 0.82, w, h * 0.06); const [u, v] = [x + w / 2, y + h * 0.4];
    g.fillStyle = '#f1ead2'; g.beginPath(); g.moveTo(u, v - h * 0.3); g.bezierCurveTo(u + h * 0.34, v - h * 0.2, u + h * 0.26, v + h * 0.2, u, v + h * 0.26); g.bezierCurveTo(u - h * 0.26, v + h * 0.2, u - h * 0.34, v - h * 0.2, u, v - h * 0.3); g.fill(); g.strokeStyle = '#2f6a4a'; g.lineWidth = 2.5; for (const [a, b] of [[0, -0.24], [0.16, -0.08], [-0.16, -0.08], [0.13, 0.08], [-0.13, 0.08]]) { g.beginPath(); g.moveTo(u, v + h * 0.2); g.lineTo(u + a * h, v + b * h); g.stroke(); }
  },
  window(g, c, spec, [n, ka]) { const { x, y, w, h } = c; g.fillStyle = '#24424f'; g.fillRect(x, y, w, h); g.fillStyle = '#e8c65a'; g.beginPath(); g.arc(x + h * 0.5, y + h / 2, h * 0.34, 0, PI * 2); g.fill(); g.fillStyle = '#24424f'; write(g, String(n), x + h * 0.5, y + h / 2 + 2, h * 0.46, h * 0.5); g.fillStyle = '#f3ecd6'; write(g, ka, x + h + (w - h) / 2 - 4, y + h / 2 + 1, h * 0.34, w - h - 14); },
  /* Everybody who has ever waited in a public office has seen this one. */
  away(g, c) { const { x, y, w, h } = c; g.fillStyle = '#fbf8ee'; g.fillRect(x, y, w, h); g.strokeStyle = '#b32a2a'; g.lineWidth = 5; g.strokeRect(x + 6, y + 6, w - 12, h - 12); g.fillStyle = '#b32a2a'; write(g, 'ტექნიკური', x + w / 2, y + h * 0.3, h * 0.2, w - 30); write(g, 'შესვენება', x + w / 2, y + h * 0.53, h * 0.2, w - 30); g.fillStyle = '#4a4438'; write(g, '15 წუთი', x + w / 2, y + h * 0.78, h * 0.15, w - 30, { weight: 'normal' }); },
  now(g, c) { const { x, y, w, h } = c; g.fillStyle = '#1a0f0f'; g.fillRect(x, y, w, h); g.fillStyle = '#ff5a3a'; write(g, '047', x + w / 2, y + h / 2 + 2, h * 0.74, w - 12); },
  /* What has been pinned up since the summer before last. */
  notices(g, c) {
    const { x, y, w, h } = c; g.fillStyle = '#b98a55'; g.fillRect(x, y, w, h); for (let i = 0; i < 220; i += 1) { g.fillStyle = i % 2 ? 'rgba(80,45,15,0.18)' : 'rgba(255,230,180,0.18)'; g.fillRect(x + noise(i) * w, y + noise(i * 3.3) * h, 3, 3); }
    const said = [['#fdfbf2', 'წყალი', '#24424f'], ['#fff2b8', 'ვენახი', '#5a3a1a'], ['#f8d9d4', 'დაიკარგა ძაღლი', '#7a1d2a'], ['#e2efe0', 'ბაზარი 7–18', '#2f5c3a'], ['#fdfbf2', 'ქორწილი!', '#8a2f5a'], ['#dfe9f2', 'ავტობუსი', '#24427a']];
    said.forEach(([paper, text, ink], i) => { const [u, v] = [x + w * (0.18 + (i % 3) * 0.32), y + h * (0.29 + Math.floor(i / 3) * 0.44)]; g.save(); g.translate(u, v); g.rotate((noise(i * 5.1) - 0.5) * 0.16); const [a, b] = [w * 0.27, h * 0.37]; g.fillStyle = 'rgba(40,20,5,0.3)'; g.fillRect(-a / 2 + 4, -b / 2 + 5, a, b); g.fillStyle = paper; g.fillRect(-a / 2, -b / 2, a, b); g.fillStyle = ink; write(g, text, 0, -b * 0.28, b * 0.2, a - 10); g.fillStyle = 'rgba(60,50,40,0.45)'; for (let k = 0; k < 4; k += 1) g.fillRect(-a * 0.4, -b * 0.08 + k * b * 0.13, a * (0.8 - noise(i + k) * 0.35), 2.5); g.fillStyle = '#c8302b'; g.beginPath(); g.arc(0, -b * 0.44, 4.5, 0, PI * 2); g.fill(); g.restore(); });
  },
  clock(g, c) { const { x, y, w, h } = c; const r = Math.min(w, h) / 2; const [u, v] = [x + w / 2, y + h / 2]; g.fillStyle = '#e9e2cf'; g.fillRect(x, y, w, h); g.fillStyle = '#fbf9f1'; g.beginPath(); g.arc(u, v, r - 2, 0, PI * 2); g.fill(); g.strokeStyle = '#3a2f22'; g.lineWidth = 5; g.stroke(); for (let i = 0; i < 12; i += 1) { const t = (i / 12) * PI * 2; line(g, '#2a231a', i % 3 ? 2.5 : 5, [[u + Math.sin(t) * r * 0.72, v - Math.cos(t) * r * 0.72], [u + Math.sin(t) * r * 0.86, v - Math.cos(t) * r * 0.86]]); } },
  carpet: THEATRE_DRAWS.carpet,
};
/** Marble, or something that was sold as marble: large squares of two sorts, with a small dark one where they meet. */
const marble = (a, b, dot) => {
  const [c, g] = canvasOf(256, 256);
  for (const [i, k] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.fillStyle = (i + k) % 2 ? a : b; g.fillRect(i * 128, k * 128, 128, 128); g.save(); g.beginPath(); g.rect(i * 128, k * 128, 128, 128); g.clip(); for (let n = 0; n < 6; n += 1) line(g, (i + k) % 2 ? 'rgba(120,105,85,0.16)' : 'rgba(235,240,235,0.17)', 1 + noise(n * 3 + i) * 2.4, [0, 1, 2, 3].map((q) => [i * 128 + q * 44, k * 128 + noise(n * 9 + q * 2.3 + i * 5 + k * 7) * 128])); g.restore(); g.strokeStyle = 'rgba(40,36,30,0.35)'; g.lineWidth = 1.4; g.strokeRect(i * 128, k * 128, 128, 128); }
  g.fillStyle = dot; for (const [x, y] of [[0, 0], [128, 128], [128, 0], [0, 128], [256, 0], [0, 256], [256, 128], [128, 256], [256, 256]]) { g.beginPath(); g.moveTo(x, y - 17); g.lineTo(x + 17, y); g.lineTo(x, y + 17); g.lineTo(x - 17, y); g.fill(); }
  return c;
};
const official = () => mural(1.2, 3.1, (g, w, h) => {
  g.fillStyle = '#efe6cd'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i += 1) round(g, noise(i * 3.7) * w, 1.2 + noise(i * 5.9) * 1.8, 0.05 + noise(i) * 0.1, 0.03 + noise(i * 2) * 0.05, i % 2 ? 'rgba(255,255,255,0.12)' : 'rgba(130,100,60,0.035)');
  g.fillStyle = '#5f8472'; g.fillRect(0, 0, w, 1.12); g.fillStyle = '#51735f'; for (let k = 0; k < 2; k += 1) g.fillRect(0.06 + k * 0.6, 0.18, 0.48, 0.78); g.fillStyle = '#64897a'; for (let k = 0; k < 2; k += 1) g.fillRect(0.075 + k * 0.6, 0.195, 0.45, 0.75);
  g.fillStyle = '#f3ecd6'; g.fillRect(0, 1.12, w, 0.05); g.fillStyle = '#3f5a4c'; g.fillRect(0, 0, w, 0.11); g.fillStyle = '#e0d3b0'; g.fillRect(0, 2.86, w, 0.05); g.fillStyle = '#faf5e6'; g.fillRect(0, 2.91, w, 0.2);
});

function townHall(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  const column = (x, z) => { cylinder('limestonePale', 0.23, 0.25, 0.12, x, 0, z, 16); cylinder('cream', 0.15, 0.175, 2.72, x, 0.12, z, 16); cylinder('limestonePale', 0.24, 0.16, 0.16, x, 2.84, z, 16); block('limestonePale', [x - 0.25, x + 0.25], [3.0, 3.1], [z - 0.25, z + 0.25]); solid('column', [x - 0.24, x + 0.24], [z - 0.24, z + 0.24], 3); };

  // Up to the first floor, which is not for everybody.
  const [sx, sz, n] = [1.55, -4.45, 6]; const deep = 0.27; const rise = 0.165;
  for (let i = 0; i < n; i += 1) { block('limestonePale', [-sx, sx], [i * rise, (i + 1) * rise - 0.03], [back, sz - i * deep]); block('limestone', [-sx - 0.03, sx + 0.03], [(i + 1) * rise - 0.03, (i + 1) * rise], [back, sz - i * deep + 0.03]); block('wine', [-0.62, 0.62], [(i + 1) * rise, (i + 1) * rise + 0.008], [sz - (i + 1) * deep, sz - i * deep + 0.032]); block('wine', [-0.62, 0.62], [i * rise, (i + 1) * rise], [sz - i * deep + 0.03, sz - i * deep + 0.036]); block('brass', [-0.68, 0.68], [i * rise + 0.008, i * rise + 0.022], [sz - i * deep + 0.036, sz - i * deep + 0.05]); }
  const land = n * rise; block('wine', [-0.62, 0.62], [land, land + 0.008], [back, sz - n * deep]);
  for (const e of [-1, 1]) { const x = e * (sx + 0.1); block('limestone', [x - 0.1, x + 0.1], [0, land + 0.05], [back, sz + 0.06]); for (let i = 0; i < 6; i += 1) cylinder('cream', 0.035, 0.05, 0.42, x, land + 0.05, back + 0.18 + i * 0.32, 8); block('limestonePale', [x - 0.09, x + 0.09], [land + 0.47, land + 0.55], [back, sz + 0.04]); p.ball('limestonePale', 0.13, x, land + 0.68, sz - 0.06, [1, 1, 1], 0, 2); }
  for (const e of [-1, 1]) { cylinder('brass', 0.024, 0.024, 0.86, e * 0.86, 0, sz + 0.3, 10); cylinder('brassDark', 0.13, 0.14, 0.03, e * 0.86, 0, sz + 0.3, 14); p.ball('brass', 0.045, e * 0.86, 0.89, sz + 0.3, [1, 1, 1], 0, 1); }
  p.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-0.86, -0.4, 0, 0.4, 0.86].map((x) => new THREE.Vector3(x, 0.6 + 0.24 * (x / 0.86) ** 2, sz + 0.3))), 14, 0.02, 7), 'velvet'); solid('stairs', [-sx - 0.2, sx + 0.2], [back, sz + 0.4], 1.6);
  // At the head of it a window to the garden, and a flag on either side.
  for (let i = 0; i < 3; i += 1) for (let k = 0; k < 4; k += 1) block(['windowSky', 'windowSky', 'yellow', 'mint'][(i * 2 + k * 3) % 7 % 4], [-0.52 + i * 0.36, -0.2 + i * 0.36], [1.32 + k * 0.4, 1.68 + k * 0.4], [back, back + 0.02]); for (const x of [-0.56, -0.18, 0.18, 0.56]) block('cream', [x - 0.022, x + 0.022], [1.28, 2.94], [back, back + 0.05]); for (let k = 0; k < 5; k += 1) block('cream', [-0.58, 0.58], [1.28 + k * 0.4, 1.32 + k * 0.4], [back, back + 0.05]);
  for (const [e, key] of [[-1, 'flag'], [1, 'ours']]) { cylinder('brass', 0.016, 0.018, 1.78, e * 1.2, land, back + 0.28, 8); p.ball('goldLeaf', 0.04, e * 1.2, land + 1.8, back + 0.28, [1, 1.3, 1], 0, 1); cylinder('woodDark', 0.13, 0.16, 0.07, e * 1.2, land, back + 0.28, 12); p.sign(key, 0.68, 0.46, e * 1.2 + e * 0.35 - (e > 0 ? 0.0 : 0), land + 1.5, back + 0.28, 0, 'cream'); }
  for (const [x, z] of [[-2.35, -4.3], [2.35, -4.3]]) column(x, z);

  // Two windows. One of them is open.
  const [wx, wz] = [[minX, -2.6], [-4.25, -3.83]];
  block('greenDark', wx, [0, 0.96], wz); block('wood', [wx[0], wx[1] + 0.04], [0.96, 1.01], [wz[0] - 0.06, wz[1] + 0.09]); for (let i = 0; i < 7; i += 1) block('green', [wx[0] + 0.1 + i * 0.6, wx[0] + 0.58 + i * 0.6], [0.14, 0.84], [wz[1], wz[1] + 0.014]);
  for (const x of [-6.78, -4.76, -2.64]) block('wood', [x - 0.05, x + 0.05], [1.01, 2.12], [-4.09, -3.97]); block('wood', [wx[0], wx[1] + 0.02], [2.12, 2.36], [-4.11, -3.95]); block('greenDark', [wx[1] - 0.06, wx[1]], [0, 1.01], [back, wz[0]]); block('wood', [wx[1] - 0.07, wx[1] + 0.01], [1.01, 1.05], [back, wz[0]]);
  kit.pane([-6.73, -6.1], [1.01, 2.12], [-4.04, -4.02]); kit.pane([-5.44, -4.81], [1.01, 2.12], [-4.04, -4.02]); block('wood', [-6.1, -6.06], [1.01, 2.12], [-4.06, -4.0]); block('wood', [-5.48, -5.44], [1.01, 2.12], [-4.06, -4.0]); kit.pane([-4.71, -2.69], [1.01, 2.12], [-4.04, -4.02]);
  p.sign('window:1', 1.0, 0.2, -5.77, 2.24, -3.93, 0, 'wood'); p.sign('window:2', 1.0, 0.2, -3.7, 2.24, -3.93, 0, 'wood'); p.sign('away', 0.56, 0.42, -3.7, 1.42, -3.99, 0, 'wood'); p.sign('now', 0.42, 0.2, -4.76, 2.5, -3.95, 0, 'black');
  p.till(-5.0, 1.01, -4.17); for (let i = 0; i < 3; i += 1) for (let k = 0; k < 3 + i; k += 1) block(['paper', 'linen'][k % 2], [-6.6 + i * 0.2, -6.44 + i * 0.2], [1.01 + k * 0.014, 1.022 + k * 0.014], [-4.2, -3.98]); cylinder('woodDark', 0.03, 0.022, 0.07, -5.3, 1.03, -3.95, 9); p.ball('woodDark', 0.028, -5.3, 1.12, -3.95, [1, 1, 1], 0, 1); block('tomato', [-5.2, -5.08], [1.01, 1.03], [-4.0, -3.92]);
  p.stool(-6.2, -4.85, 'woodDark'); for (const [a, y] of [[0, 0.5], [1, 1.0], [2, 1.5], [3, 2.0]]) { block('wood', [minX, -2.7], [y - 0.03, y], [back, back + 0.36]); for (let i = 0; i < 26; i += 1) if (noise(i * 3 + a * 11) > 0.1) block(['olive', 'wine', 'tileBlue', 'linen', 'sand'][Math.floor(noise(i * 7 + a * 5) * 5)], [minX + 0.1 + i * 0.155, minX + 0.22 + i * 0.155], [y, y + 0.27 + noise(i + a * 3) * 0.08], [back + 0.05, back + 0.32]); } solid('windows', [minX, wx[1] + 0.05], [back, wz[1] + 0.1], 2.3);

  // Where one waits, with a number in one's hand.
  for (const [a, b] of [[-3.1, -1.3]]) { block('woodLight', [maxX - 0.5, maxX - 0.06], [0.42, 0.47], [a, b]); block('woodLight', [maxX - 0.1, maxX - 0.05], [0.62, 0.95], [a, b]); for (const z of [a + 0.1, (a + b) / 2, b - 0.1]) { block('iron', [maxX - 0.46, maxX - 0.42], [0, 0.42], [z - 0.02, z + 0.02]); block('iron', [maxX - 0.1, maxX - 0.06], [0, 0.95], [z - 0.02, z + 0.02]); } solid('bench', [maxX - 0.52, maxX], [a - 0.03, b + 0.03], 0.9); }
  cylinder('tomato', 0.1, 0.1, 0.2, -2.35, 1.02, -2.7, 14); cylinder('steelDark', 0.03, 0.03, 1.02, -2.35, 0, -2.7, 8); cylinder('steelDark', 0.16, 0.18, 0.03, -2.35, 0, -2.7, 14); block('paper', [-2.38, -2.32], [1.02, 1.09], [-2.61, -2.59]); solid('numbers', [-2.5, -2.2], [-2.85, -2.55], 1.2);
  p.sign('notices', 1.35, 0.9, maxX - 0.03, 1.72, -4.35, -PI / 2, 'wood'); p.plant(maxX - 0.4, 0, -5.5, 1.5, null); solid('plant', [maxX - 0.68, maxX - 0.12], [-5.78, -5.22], 1.2); p.plant(-6.4, 0, -0.62, 1.3); solid('plant', [-6.66, -6.14], [-0.88, FRONT], 1.1);
  // And where all of it is.
  p.sign('town', 2.9, 1.66, 4.35, 1.9, back + 0.04, 0, 'wood'); for (const [a, b, y0, y1] of [[2.84, 5.86, 1.0, 1.07], [2.84, 5.86, 2.73, 2.8], [2.84, 2.9, 1.0, 2.8], [5.8, 5.86, 1.0, 2.8]]) block('woodDark', [a, b], [y0, y1], [back, back + 0.08]); p.sign('clock', 0.42, 0.42, 2.35, 2.42, -4.12, 0, 'cream');
  for (const [w, l, x] of [[1.0, 3.2, 0]]) p.top('carpet', w, l, x, 0, -2.5, 0.01, 'wine');
  p.ring('brass', 0.45, 0.018, 0, 2.72, -1.1, 24); block('cord', [-0.008, 0.008], [2.72, 3.1], [-1.108, -1.092]); for (let i = 0; i < 6; i += 1) { const t = (i / 6) * PI * 2; kit.bulb(Math.cos(t) * 0.45, 2.68, -1.1 + Math.sin(t) * 0.45, 0.04); }

  return {
    keeper: { x: -5.77, z: -4.72, figure: 'female', who: { figure: 'ana', tall: 1.6, build: 1.12 }, look: { shirt: 0x4a5f86, apron: 0x4a5f86, trousers: 0x2c2f3a, hair: 0x7a3a22 } },
    guests: [
      { at: [maxX - 0.3, -2.7], yaw: -PI / 2, does: 'sit', seat: 0.46, talks: 1.2, sort: 'papa', style: { figure: 'papa', top: 0x6a6250, bottom: 0x3a3a3c, hair: 0xcac6be }, from: 9, to: 13.5 },
      { at: [maxX - 0.3, -1.75], yaw: -PI / 2, does: 'sit', seat: 0.46, talks: 0.3, sort: 'bebia', style: { figure: 'bebia', top: 0x7a3f4a, bottom: 0x34303a, hair: 0xb8b2a8, scarf: true }, from: 9.5, to: 16 },
      { at: [3.1, -5.35], yaw: PI - 0.3, does: 'folded', talks: 1.6, sort: 'man', style: { figure: 'gio', top: 0x3f5a7a, bottom: 0x3a3630, hair: 0x2c2018 }, from: 11, to: 16.5 },
    ],
    lamps: [[0, 2.5, -2.3], [-4.8, 2.3, -3.2], [4.4, 2.3, -3.4]], lampPower: 0.66, lampColour: 0xffe0b4,
    counter: { x: -5.77, z: -3.45 }, counterZone: { x: [-6.6, -4.9], z: [-3.75, -2.9] },
    looks: [{ id: 'map', name: 'the map', at: [4.35, 1.7, back + 0.05], from: [4.35, -5.3], wide: 1.0 }, { id: 'notices', name: 'the notices', at: [maxX - 0.05, 1.6, -4.35], from: [5.9, -4.35] }],
    greeting: (hour) => `🏛️ “${hello(hour)}. Window one. Window two is away for a quarter of an hour.”`,
  };
}

/* -------------------------------------------------------------------- */

const STONES = { limestone: '#cbbb95', limestoneDark: '#a89a78', limestonePale: '#ded1ae', goldLeaf: '#d1a63f', wine: '#6e1c26' };
const iconCell = (who) => ({ kind: 'icon', key: `icon:${who}`, w: 128, h: 154, arg: who });
export const TOWNS = {
  church: {
    design: church, deep: CHURCH.deep, half: CHURCH.half, tall: CHURCH.tall, door: 1.3, underfoot: 'tile',
    wall: churchWall, floor: () => flags('#cdbf9d', '#8f8264'), sill: 'limestonePale',
    colours: { paint: '#d9c9a5', trim: '#6b4226' }, // what is left of the wall towards the street, and its door
    cells: [
      { kind: 'apse', w: 512, h: 372 }, { kind: 'runner', w: 128, h: 512 }, { kind: 'curtain', w: 128, h: 224 }, ...['left', 'nino', 'mother', 'christ', 'giorgi', 'right'].map(iconCell),
      { kind: 'vine', w: 512, h: 32 }, { kind: 'boss', w: 64, h: 64 },
    ],
    draw: CHURCH_DRAWS,
    more: { ...STONES, waxPale: '#e6d5a4', madder: '#7a2e24', vineWood: '#6b4a2c' },
  },
  museum: {
    design: museum, deep: 6.24, tall: 2.9, underfoot: 'wood', wall: () => limewash({ wall: '#e6e3d3', foot: '#7f9890' }), floor: () => parquet('#a87848', 'rgba(60,34,14,0.55)'),
    colours: { paint: '#dfe2cf', trim: '#5a7a5c' },
    cells: [{ kind: 'town', w: 896, h: 512 }, ...[[1, 'ქალაქი'], [2, 'ცული'], [3, 'ქვევრი'], [4, 'ანბანი'], [5, 'აბრეშუმი'], [6, 'ჩონგური']].map(([n, ka]) => ({ kind: 'card', key: `card:${n}`, w: 162, h: 72, arg: [n, ka] })), { kind: 'scripts', w: 224, h: 312 }, { kind: 'pages', w: 256, h: 184 }, { kind: 'silk', w: 176, h: 218 }, photo('street'), photo('family'), photo('hills')],
    draw: MUSEUM_DRAWS,
    more: { ...STONES, roofRed: '#b0533f', roofBrown: '#8f5a48', roofGreen: '#6f8f69', roofGrey: '#8f979c', gold: '#e0b878', bronze: '#59643c', bronzeDark: '#262b1c', earthBrown: '#7a5538', wineRed: '#8f1f33', wineDark: '#4a0f1c', silkRed: '#a02638' },
  },
  theatre: {
    design: theatre, deep: THEATRE.deep, half: THEATRE.half, tall: 3.4, door: 1.3, underfoot: 'wood', wall: damask, floor: () => parquet('#8a5a34', 'rgba(40,20,8,0.6)'),
    colours: { paint: '#e2cb98', trim: '#6f1c29' },
    cells: [...PLAYS.map(({ id, ka, name }) => ({ kind: 'poster', key: `poster:${id}`, w: 224, h: 316, arg: [id, ka, name] })), { kind: 'tonight', w: 116, h: 34 }, { kind: 'plan', w: 176, h: 108 }, { kind: 'carpet', w: 128, h: 420 }, { kind: 'music', w: 130, h: 92 }],
    draw: THEATRE_DRAWS,
    more: { ...STONES, curtain: '#9b2433', curtainDark: '#7d1a28' },
  },
  townhall: {
    design: townHall, deep: 6.4, half: 6.84, tall: 3.1, door: 1.3, underfoot: 'tile', wall: official, floor: () => marble('#e4dcc8', '#8fa598', '#4a5a52'), sill: 'limestonePale',
    colours: { paint: '#efe6cd', trim: '#3f5a4c' },
    cells: [{ kind: 'town', w: 896, h: 512 }, { kind: 'flag', w: 192, h: 128 }, { kind: 'ours', w: 192, h: 128 }, { kind: 'window', key: 'window:1', w: 260, h: 52, arg: [1, 'მიწა და სახლი'] }, { kind: 'window', key: 'window:2', w: 260, h: 52, arg: [2, 'ყველაფერი სხვა'] }, { kind: 'away', w: 200, h: 150 }, { kind: 'now', w: 110, h: 52 }, { kind: 'notices', w: 384, h: 256 }, { kind: 'clock', w: 120, h: 120 }, { kind: 'carpet', w: 128, h: 420 }],
    draw: HALL_DRAWS,
    more: { ...STONES, windowSky: '#bcd8e6' },
  },
};
