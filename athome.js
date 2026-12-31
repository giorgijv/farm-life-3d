/* athome.js — the four neighbours at home: Merab's, where there are five of them and
 * everything has its hook; Zhuzhuna's, where nothing has been sat on since it was bought;
 * Gela's, where the car is still going on indoors; and Zurab's, which is one long table.
 *
 * Nobody is gone in to who has not opened the door. Who does that is always the same one in
 * each house, and comes in behind her if they were outside; and whoever else is in the room
 * is whoever is not anywhere else just then (`where` in neighbours.js). The furniture is
 * homekit.js's, and the names, like everybody's here, are made up.
 */
import * as THREE from 'three';
import { NEIGHBOURS, inTheHills } from './neighbours.js';
import { STYLE } from './folk.js';
import { atTable, callsRound } from './howfar.js';
import { noise } from './interiors.js';
import { FRONT, PI, SERIF, canvasOf, clayFloor, limewash, photo, write } from './roomkit.js';
import { parquet } from './khonitown.js';
import { HOUSEHOLD, darkness, household } from './homekit.js';

/* -------------------------------------------------------------------- */
/* Who is in                                                             */
/* -------------------------------------------------------------------- */

const school = (n) => n.weekday >= 1 && n.weekday <= 5 && n.hour < 14.2;
/** At home, and up: not at any of the places that they have out of doors. */
const isIn = (id, from, to, not = () => false) => (n) => !!n && n.hour >= from && n.hour < to && !not(n) && !atTable(n) && NEIGHBOURS[id].where(n) === null;
/** One of them as they are out in the street, but for what they wear to go to work in. */
const as = (id, more = {}) => ({ as: { ...NEIGHBOURS[id].look({ hour: 21, weekday: 0 }), ...more }, bits: STYLE });

/* Who opens. `out` is why nobody does, if nobody does. */
const NOBODY = (n) => (atTable(n) ? '🍇 Nobody is in. They are all at your table, and there is a place free.' : null);
export const OPENS = {
  'k-merab': { who: 'nestan', out: NOBODY },
  'k-zhuzhuna': { who: 'zhuzhuna', out: NOBODY },
  'k-gela': { who: 'gela', out: (n) => NOBODY(n) ?? (n.feast?.at === 'laid' && n.feast.day === n.day && n.hour >= 16 ? '🚗 Nobody is in. Gela is at the bus station, with a clean shirt on.' : null) },
  'k-shalva': { who: 'shalva', out: (n) => NOBODY(n) ?? (callsRound(n) ? '🍷 Nobody is in. Zurab is at your gate, with something behind his back.' : null) },
};

/* -------------------------------------------------------------------- */
/* What is drawn on things                                               */
/* -------------------------------------------------------------------- */

const ink = (g, colour) => { g.fillStyle = colour; };
const DRAWS = {
  /* Who does what: five names down, seven days across, and Vato has put himself down for the ice cream. */
  duties(g, c) {
    const { x, y, w, h } = c; ink(g, '#f7f1e0'); g.fillRect(x, y, w, h); ink(g, '#4c5a3a'); g.fillRect(x, y, w, h * 0.17); ink(g, '#f7f1e0'); write(g, 'დღის განრიგი', x + w / 2, y + h * 0.09, h * 0.1, w - 16);
    g.strokeStyle = 'rgba(60,60,40,0.5)'; g.lineWidth = 1.5; const [a, b, cw, ch] = [x + w * 0.24, y + h * 0.2, w * 0.105, h * 0.15];
    ['მერაბი', 'ნესტანი', 'ციალა', 'თაკო', 'ვატო'].forEach((who, i) => { ink(g, '#3a3a30'); write(g, who, x + w * 0.12, b + ch * (i + 0.5), h * 0.075, w * 0.22); for (let k = 0; k < 7; k += 1) { g.strokeRect(a + k * cw, b + i * ch, cw, ch); const v = noise(i * 7.3 + k * 2.9); if (v > 0.45) { ink(g, ['#5f7f45', '#b8452f', '#3f6fa8', '#d99a2b'][(i + k) % 4]); g.beginPath(); g.arc(a + (k + 0.5) * cw, b + (i + 0.5) * ch, cw * 0.24, 0, PI * 2); g.fill(); } } });
  },
  /* A tank? No: a cow. It is signed. */
  drawing(g, c, spec, n) {
    const { x, y, w, h } = c; ink(g, '#fdfbf2'); g.fillRect(x, y, w, h); g.lineCap = 'round'; const u = w / 100; const at = (a, b) => [x + a * u, y + (b * h) / 70];
    const line = (col, t, ...pts) => { g.strokeStyle = col; g.lineWidth = t * u; g.beginPath(); pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...at(...q))); g.stroke(); };
    line('#5f9a45', 4, [4, 62], [30, 60], [62, 63], [96, 60]); g.fillStyle = '#f0c030'; g.beginPath(); g.arc(...at(84, 14), 8 * u, 0, PI * 2); g.fill(); for (let i = 0; i < 7; i += 1) line('#f0c030', 1.6, [84 + Math.cos(i * 0.9) * 11, 14 + Math.sin(i * 0.9) * 11], [84 + Math.cos(i * 0.9) * 15, 14 + Math.sin(i * 0.9) * 15]);
    if (n) { line('#b8452f', 3.4, [18, 34], [38, 18], [58, 34], [58, 58], [18, 58], [18, 34], [58, 34]); line('#5a3a22', 3, [34, 58], [34, 44], [43, 44], [43, 58]); for (let i = 0; i < 4; i += 1) { const a = 66 + i * 8; line(['#3f6fa8', '#b8452f', '#333333', '#d99a2b'][i], 2.4, [a, 42 + i * 3], [a, 54]); line('#333333', 1.5, [a - 3, 60], [a, 54], [a + 3, 60]); g.strokeStyle = '#333333'; g.beginPath(); g.arc(...at(a, 38 + i * 3), 3 * u, 0, PI * 2); g.stroke(); } } else { line('#333333', 3, [22, 30], [62, 28], [66, 46], [24, 48], [22, 30]); for (const a of [27, 36, 54, 62]) line('#333333', 3, [a, 47], [a, 60]); g.beginPath(); g.arc(...at(74, 28), 7 * u, 0, PI * 2); g.stroke(); line('#333333', 2, [22, 32], [13, 44]); g.fillStyle = '#333333'; for (const [a, b] of [[32, 36], [46, 40], [56, 34]]) { g.beginPath(); g.arc(...at(a, b), 4 * u, 0, PI * 2); g.fill(); } }
  },
  /* How tall everybody was, and when. One of them stood on his toes. */
  heights(g, c) { const { x, y, w, h } = c; ink(g, '#e9dcc0'); g.fillRect(x, y, w, h); for (let i = 0; i < 24; i += 1) { ink(g, '#7a6a50'); g.fillRect(x, y + h * (1 - i / 24), i % 4 ? w * 0.22 : w * 0.42, 1.5); } [[0.42, '#b8452f'], [0.5, '#b8452f'], [0.585, '#b8452f'], [0.6, '#3f6fa8'], [0.69, '#3f6fa8'], [0.76, '#3f6fa8'], [0.665, '#b8452f']].forEach(([v, col], i) => { ink(g, col); g.fillRect(x + w * 0.4, y + h * (1 - v), w * 0.6, 3); write(g, String(2 + i), x + w * 0.78, y + h * (1 - v) - 9, 13, w * 0.4); }); },
  /* The hills, by how high they are, and a red thread on them that comes back to where it has been. */
  trail(g, c) {
    const { x, y, w, h } = c; ink(g, '#e4dfc2'); g.fillRect(x, y, w, h); const at = (a, b) => [x + a * w, y + b * h];
    for (const [a, b, n, s] of [[0.3, 0.36, 6, 1], [0.7, 0.62, 5, 0.9], [0.78, 0.16, 3, 0.6]]) for (let k = 0; k < n; k += 1) { ink(g, ['#d3d6ad', '#c4ca98', '#b9b886', '#b39f70', '#a8875d', '#efece2'][k]); g.strokeStyle = 'rgba(110,80,40,0.55)'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i <= 40; i += 1) { const t = (i / 40) * PI * 2; const r = (0.27 - k * 0.045) * s * (1 + 0.16 * Math.sin(t * 3 + a * 9) + 0.08 * Math.sin(t * 5 + k * 0.4)); const p = at(a + Math.cos(t) * r * 0.86, b + Math.sin(t) * r * 1.15); g[i ? 'lineTo' : 'moveTo'](...[Math.max(x, Math.min(x + w, p[0])), Math.max(y, Math.min(y + h, p[1]))]); } g.fill(); g.stroke(); }
    g.lineCap = 'round'; g.strokeStyle = '#5d8fb0'; g.lineWidth = 3; g.beginPath(); g.moveTo(...at(0.02, 0.86)); g.bezierCurveTo(...at(0.25, 0.7), ...at(0.42, 0.98), ...at(0.98, 0.93)); g.stroke();
    g.strokeStyle = '#c0241c'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(...at(0.1, 0.78)); g.bezierCurveTo(...at(0.16, 0.4), ...at(0.3, 0.3), ...at(0.5, 0.42)); for (let i = 0; i <= 44; i += 1) { const t = -PI * 0.75 + (i / 44) * PI * 4.2; g.lineTo(...at(0.62 + Math.cos(t) * (0.15 + i * 0.0008), 0.52 + Math.sin(t) * (0.2 + i * 0.001))); } g.stroke();
    for (const [a, b, col] of [[0.1, 0.78, '#2f6fae'], [0.86, 0.3, '#e0b030'], [0.62, 0.3, '#c0241c']]) { ink(g, 'rgba(0,0,0,0.25)'); g.beginPath(); g.arc(at(a, b)[0] + 2, at(a, b)[1] + 3, 6, 0, PI * 2); g.fill(); ink(g, col); g.beginPath(); g.arc(...at(a, b), 6, 0, PI * 2); g.fill(); }
  },
  /* Volume fourteen: left is when, right is who, and nothing is said of why. */
  notes(g, c) { const { x, y, w, h } = c; ink(g, '#f6efd9'); g.fillRect(x, y, w, h); ink(g, 'rgba(80,50,30,0.3)'); g.fillRect(x + w / 2 - 2, y, 4, h); for (let i = 0; i < 10; i += 1) for (const s of [0, 1]) { const a = x + 9 + s * (w / 2); const b = y + 12 + i * ((h - 18) / 10); ink(g, '#8a2f2a'); write(g, `${7 + i + s * 5}.${String(Math.floor(noise(i * 3 + s) * 59)).padStart(2, '0')}`, a, b, 9, 30, { align: 'left' }); g.strokeStyle = '#2f3a52'; g.lineWidth = 1.5; g.beginPath(); for (let u = 34; u < w / 2 - 16; u += 5) g[u === 34 ? 'moveTo' : 'lineTo'](a + u, b + Math.sin(u * 1.7 + i) * 2.4); g.stroke(); } },
  /* On a white card, in capitals. */
  card(g, c, spec, text) { const { x, y, w, h } = c; ink(g, '#fbf8ec'); g.fillRect(x, y, w, h); g.strokeStyle = '#5a4a3a'; g.lineWidth = 2; g.strokeRect(x + 4, y + 4, w - 8, h - 8); ink(g, '#2a2a30'); write(g, text, x + w / 2, y + h / 2, h * 0.42, w - 18, { family: SERIF, weight: 'normal' }); },
  /* Every one of them is a day on which he has not touched it. There are four. */
  calendar(g, c) { const { x, y, w, h } = c; ink(g, '#f4efe2'); g.fillRect(x, y, w, h); ink(g, '#3b5876'); g.fillRect(x, y, w, h * 0.42); ink(g, '#c8d6dc'); g.fillRect(x, y, w, h * 0.26); ink(g, '#b8362a'); g.beginPath(); g.roundRect(x + w * 0.18, y + h * 0.2, w * 0.64, h * 0.12, 8); g.fill(); g.beginPath(); g.roundRect(x + w * 0.32, y + h * 0.11, w * 0.34, h * 0.11, 8); g.fill(); ink(g, '#1c1c1e'); for (const u of [0.32, 0.68]) { g.beginPath(); g.arc(x + w * u, y + h * 0.32, h * 0.045, 0, PI * 2); g.fill(); } for (let i = 0; i < 30; i += 1) { const [a, b] = [x + w * (0.13 + (i % 7) * 0.123), y + h * (0.52 + Math.floor(i / 7) * 0.095)]; ink(g, i % 7 === 6 ? '#b8362a' : '#33302a'); write(g, String(i + 1), a, b, h * 0.055, 20); if ([3, 11, 12, 25].includes(i)) { g.strokeStyle = '#3f8a4a'; g.lineWidth = 2.5; g.beginPath(); g.arc(a, b, h * 0.042, 0, PI * 2); g.stroke(); } } },
  /* What is on the table at Gela's instead of a cloth. */
  sheet(g, c) { const { x, y, w, h } = c; ink(g, '#e6e0cf'); g.fillRect(x, y, w, h); ink(g, '#2c2a26'); write(g, 'ხონის ამბები', x + w * 0.3, y + h * 0.1, h * 0.09, w * 0.5, { family: SERIF }); for (let k = 0; k < 4; k += 1) for (let i = 0; i < 15; i += 1) { ink(g, 'rgba(40,38,34,0.42)'); g.fillRect(x + 10 + (k * (w - 16)) / 4, y + h * 0.2 + i * h * 0.05, (w / 4 - 14) * (0.7 + noise(i * 3 + k * 5) * 0.3), 2.5); } for (const [a, b, r] of [[0.62, 0.5, 20], [0.3, 0.7, 13], [0.8, 0.25, 9]]) { ink(g, 'rgba(45,34,22,0.45)'); g.beginPath(); g.ellipse(x + a * w, y + b * h, r, r * 0.8, a, 0, PI * 2); g.fill(); } },
  /* The first four words of every toast that he has made, so that he does not make it twice. */
  toasts(g, c) { const { x, y, w, h } = c; ink(g, '#e8d3a6'); g.fillRect(x, y, w, h); g.strokeStyle = '#7a4a26'; g.lineWidth = 6; g.strokeRect(x + 5, y + 5, w - 10, h - 10); ink(g, '#5a2320'); ['მშვიდობას', 'საქართველოს', 'მეზობლებს', 'დედებს', 'ვაზს', 'სტუმარს'].forEach((s, i) => write(g, `${i + 1}. ${s}`, x + 22, y + h * (0.16 + i * 0.137), h * 0.095, w - 40, { align: 'left', family: SERIF })); },
};

/* Boards, one over the other, that have been oiled once and have seen a lot of smoke. */
export const planks = (of = [156, 112, 70]) => { const [c, g] = canvasOf(256, 576); for (let i = 0; i < 16; i += 1) { const t = 0.86 + noise(i * 3.1) * 0.26; g.fillStyle = `rgb(${of.map((v) => Math.round(v * t)).join(',')})`; g.fillRect(0, i * 36, 256, 36); for (let k = 0; k < 7; k += 1) { g.fillStyle = 'rgba(70,42,20,0.13)'; g.fillRect(0, i * 36 + 4 + noise(i * 5 + k) * 28, 256, 1.4); } for (const x of [40, 168]) { g.fillStyle = 'rgba(60,34,14,0.35)'; g.beginPath(); g.ellipse((x + noise(i) * 60) % 250, i * 36 + 18, 5, 3, 0, 0, PI * 2); g.fill(); } g.fillStyle = 'rgba(40,22,10,0.55)'; g.fillRect(0, i * 36 + 34, 256, 2); } return c; };
/* Squares of linoleum, two colours of it, and worn where he goes from the table to the stove. */
export const lino = (a, b) => { const [c, g] = canvasOf(256, 256); for (let i = 0; i < 4; i += 1) for (let k = 0; k < 4; k += 1) { g.fillStyle = (i + k) % 2 ? a : b; g.fillRect(i * 64, k * 64, 64, 64); for (let n = 0; n < 14; n += 1) { g.fillStyle = 'rgba(40,34,26,0.07)'; g.fillRect(i * 64 + noise(n + i * 7) * 60, k * 64 + noise(n * 3 + k * 5) * 60, 5, 2); } } return c; };

/* -------------------------------------------------------------------- */
/* Merab's: across the street                                            */
/* -------------------------------------------------------------------- */

const wetDay = (n) => n.rain > 0.4;
function merabs(kit, spec) {
  const { minX, maxX, back } = spec.room; const h = household(kit); const { block, solid, at } = h;
  // Along the back: a door that is shut, because behind it nobody has made their bed; what one looks at, what one sits by, and what is cold.
  h.shut(minX + 0.62, back, 0); h.telly(-0.84, back, 0); h.fire(0.38, back, 0);
  const fridge = h.fridge(1.72, back, 0); fridge.sign('drawing', 0.4, 0.28, -0.03, 0.92, 0.6, 'linen'); fridge.sign('drawing:1', 0.4, 0.28, 0.02, 1.27, 0.6, 'linen'); h.plant(2.42, 0, back + 0.26, 0.9, 'tomato'); solid('plant', [2.24, 2.6], [back, back + 0.42], 0.9);
  // On both sides the windows that the house has there: those on the left look at the street.
  const panes = { cloth: null }; for (const z of [-1.18, -2.75, -4.72]) h.light(minX, z, 1, 0.86, [1.0, 2.05], panes); for (const z of [-1.55, -3.5]) h.light(maxX, z, 3, 0.86, [1.0, 2.05], panes);

  // The table, and four chairs to it, one with a cushion for whoever is still too short.
  const [tx, tz] = [-0.3, -3.12]; const top = h.table(tx, tz, 1.7, 0.86, { cloth: 'oilcloth', edge: 'checkRed' }); solid('table', [tx - 0.87, tx + 0.87], [tz - 0.45, tz + 0.45], 0.8);
  for (const [x, z, turn] of [[tx - 0.5, tz - 0.62, 0], [tx + 0.5, tz - 0.62, 0], [tx - 1.1, tz, 1], [tx + 1.1, tz, 3]]) h.chair(x, z, turn, { ink: 'wood', seat: 'woodLight' }); solid('chair', [tx - 1.32, tx - 0.87], [tz - 0.22, tz + 0.22], 0.9); solid('chair', [tx + 0.87, tx + 1.32], [tz - 0.22, tz + 0.22], 0.9);
  block('tomato', [tx + 0.33, tx + 0.67], [0.46, 0.53], [tz - 0.8, tz - 0.46]);
  h.cylinder('wood', 0.17, 0.12, 0.08, tx + 0.12, top, tz - 0.02, 14); for (let i = 0; i < 7; i += 1) h.ball(i % 3 ? 'apple' : 'appleGreen', 0.05, tx + 0.12 + Math.cos(i * 1.05) * (i ? 0.08 : 0), top + 0.09 + (i ? 0 : 0.05), tz - 0.02 + Math.sin(i * 1.05) * (i ? 0.08 : 0));
  h.plate(tx - 0.42, top, tz + 0.16, 0.15); for (let i = 0; i < 3; i += 1) h.ball('goldDark', 0.075, tx - 0.42 + (i - 1) * 0.08, top + 0.035, tz + 0.16, [1, 0.35, 1.3], 0.3); h.jug(tx + 0.5, top, tz + 0.1, 1.1, 'chinaBlue'); block('newsprint', [tx + 0.5, tx + 0.78], [top, top + 0.008], [tz - 0.36, tz - 0.1]);

  // On the left, between two windows, a desk for two, and over it who does what this week.
  const desk = at(minX, -3.73, 1); desk.box('wood', [-0.52, 0.52], [0.68, 0.72], [0, 0.5]).box('wood', [-0.5, -0.46], [0, 0.68], [0.02, 0.48]).box('wood', [0.46, 0.5], [0, 0.68], [0.02, 0.48]).stands('desk', [-0.53, 0.53], [0, 0.52], 0.75);
  desk.box('linen', [-0.36, -0.12], [0.72, 0.73], [0.16, 0.42]).box('linen', [0.1, 0.36], [0.72, 0.74], [0.18, 0.44]).drum('chinaBlue', 0.04, 0.035, 0.09, 0.45, 0.72, 0.12, 9).sign('duties', 0.92, 0.6, 0, 1.52, 0.02); for (let i = 0; i < 4; i += 1) desk.drum(['tomato', 'yellow', 'greenDark', 'chinaBlue'][i], 0.006, 0.006, 0.17, 0.43 + i * 0.013, 0.74, 0.12 + (i % 2) * 0.02, 5);
  h.books(desk, [-0.48, -0.24], 0.72, 0.09, 3); h.chair(minX + 0.72, -3.73, 3, { ink: 'wood', seat: 'sky' });
  /* Nearer to the door, his: the box that he came home with, that has been up every hill there is and on
     two carts. His cap is on it, with nothing on that, and the lamp, and what he eats out of when it rains. */
  const box = at(minX, -1.96, 1); box.box('olive', [-0.44, 0.44], [0.05, 0.4], [0.04, 0.46]).box('greenDark', [-0.46, 0.46], [0.4, 0.45], [0.02, 0.48]).stands('chest', [-0.47, 0.47], [0, 0.5], 0.46); for (const u of [-0.3, 0.3]) box.box('woodDark', [u - 0.025, u + 0.025], [0.05, 0.452], [0.035, 0.484]).box('brass', [u - 0.03, u + 0.03], [0.31, 0.38], [0.484, 0.492]); for (const u of [-0.44, 0.44]) for (const v of [0.05, 0.45]) box.box('iron', [u - 0.02, u + 0.02], [0.05, 0.452], [v - 0.02, v + 0.02]);
  box.drum('moss', 0.115, 0.1, 0.075, -0.24, 0.45, 0.25, 14).box('moss', [-0.33, -0.15], [0.452, 0.462], [0.32, 0.42]).drum('steel', 0.075, 0.07, 0.11, 0.08, 0.45, 0.2, 12).drum('steelDark', 0.078, 0.078, 0.014, 0.08, 0.56, 0.2, 12).drum('tomato', 0.055, 0.065, 0.05, 0.31, 0.45, 0.26, 10).drum('glass', 0.045, 0.05, 0.1, 0.31, 0.5, 0.26, 10).drum('tomato', 0.03, 0.05, 0.04, 0.31, 0.6, 0.26, 10).sign('photo:hills', 0.5, 0.37, 0, 1.6, 0.02, 'wood');
  // By the door: how tall they were, a hook for everybody, and the boots by size. That is an order, and the only one that is kept.
  at(minX, -0.42, 1).sign('heights', 0.16, 1.44, 0, 0.98, 0.02, 'wood');
  h.hooks(maxX, -0.62, 3, ['moss', 'tomato', 'chinaBlue', 'mustard']); h.shoes(maxX - 0.05, -0.2, 3, [['soot', 1.25], ['walnutBrown', 1.05], ['soot', 1], ['tomato', 0.85]]); at(maxX, -0.62, 3).box('coir', [-0.5, 0.5], [0, 0.012], [0.02, 0.36]);

  // On the right it is Tsiala's: the warm side, a chair that nobody else sits in, and what it is going to be this time.
  h.armchair(maxX, -4.36, 3, { ink: 'jamRed', dark: 'woodDark', cloth: 'lace' }); h.cylinder('wicker', 0.2, 0.15, 0.18, 1.66, 0, -4.14, 14, true); for (const [i, c] of ['rose', 'chinaBlue', 'mustard', 'cream', 'tomato'].entries()) h.ball(c, 0.075, 1.66 + Math.cos(i * 1.26) * 0.09, 0.17 + (i % 2) * 0.04, -4.14 + Math.sin(i * 1.26) * 0.09, [1, 1, 1], i, 1); solid('wool', [1.46, 1.86], [-4.34, -3.94], 0.3);
  at(maxX, -4.36, 3).sign('photo:street', 0.44, 0.32, 0, 1.6, 0.02);
  // And for everybody the sofa. Over it, where one can see it from the table, the hills, and how he once went round them.
  h.sofa(maxX, -2.72, 3, { w: 1.72, ink: 'denim', dark: 'chinaBlue', cushions: ['mustard', 'rose'] }); h.top('rug', 1.5, 0.9, 1.35, 0, -1.62, 0.012, 'olive'); at(maxX, -2.52, 3).sign('trail', 0.94, 0.7, 0, 1.62, 0.02, 'wood');
  // What Vato has been told to put away, and has put away as far as here.
  for (const [i, c] of ['tomato', 'yellow', 'chinaBlue', 'green'].entries()) block(c, [1.0 + (i % 2) * 0.11 + (i > 1 ? 0.05 : 0), 1.09 + (i % 2) * 0.11 + (i > 1 ? 0.05 : 0)], [Math.floor(i / 2) * 0.09 + 0.012, Math.floor(i / 2) * 0.09 + 0.1], [-1.42, -1.33]); h.ball('tomato', 0.11, 1.66, 0.12, -1.86, [1, 1, 1], 0, 2);
  h.lamp(tx - 0.35, 1.98, tz + 0.3, 'tomato'); h.lamp(1.5, 2.24, -1.9, 'linen');
  const child = { does: 'sit', seat: 0.46, talks: 0.1 }; const he = isIn('merab', 6.5, 23, (n) => inTheHills(n) || !!n.helping || (n.weekday >= 1 && n.weekday <= 5 && n.hour >= 8 && n.hour < 17.4));
  return {
    keeper: { x: tx, z: tz - 1.08, figure: 'female', who: as('nestan'), look: { shirt: 0xb9553f, trousers: 0x2f3c52, hair: 0x4a2f22 } },
    guests: [
      { at: [tx + 1.1, tz], yaw: -PI / 2, does: 'sit', seat: 0.46, talks: 0.3, ...as('merab'), there: he },
      { at: [maxX - 0.42, -4.36], yaw: -PI / 2, does: 'sit', seat: 0.44, talks: 0.7, ...as('tsiala'), there: isIn('tsiala', 6, 21.6) },
      { at: [minX + 0.72, -3.73], yaw: -PI / 2, ...child, talks: 2, ...as('tako'), there: isIn('tako', 7, 21, school) },
      { at: [tx + 0.5, tz - 0.62], yaw: 0, ...child, seat: 0.53, ...as('vato'), there: isIn('vato', 7, 20.6, school) },
    ],
    lamps: h.lamps, lampPower: 0.72, lampColour: 0xffd9a6, counter: { x: tx, z: tz + 0.85 }, counterZone: { x: [tx - 0.95, tx + 0.95], z: [tz + 0.45, tz + 1.15] },
    looks: [
      { id: 'yarn', ask: '🎖️ Ask Merab about the army', at: [tx + 1.1, 1.0, tz], from: [tx + 1.5, tz + 0.62], wide: 0.6, there: he },
      { id: 'chest', name: 'his box from the army', at: [minX + 0.3, 0.4, -1.96], from: [minX + 1.05, -1.9], wide: 0.6 },
      { id: 'trail', name: 'the map of the hills', at: [maxX - 0.03, 1.62, -2.52], from: [maxX - 1.14, -1.5], wide: 0.6 },
      { id: 'duties', name: 'who does what', at: [minX + 0.03, 1.5, -3.73], from: [minX + 0.86, -2.86], wide: 0.6 },
      { id: 'heights', name: 'how tall they were', at: [minX + 0.03, 1.0, -0.42], from: [minX + 0.72, -0.62], wide: 0.6 },
    ],
    moves: darkness(h.panes),
    greeting: (hour, n) => (n && inTheHills(n) ? '🧒 “Come in, come in! He’s up in the hills until they send him home, and the house is so quiet that one can hear Vato.”'
      : hour < 11 ? '🧒 “Come in! Mind the boots. There’s tea, and there’s one chair that nobody has spilled anything on yet.”'
        : hour >= 20 ? '🧒 “Come in, but softly. One of them is asleep, and the other one says he is.”' : n && wetDay(n) ? '🧒 “In with you, out of the wet! We’re all indoors today. You’ll have noticed.”' : '🧒 “Come in, the door was open, it’s always open! Sit. Have you eaten?”'),
  };
}

/* -------------------------------------------------------------------- */
/* Zhuzhuna's: over the side street                                      */
/* -------------------------------------------------------------------- */

function zhuzhunas(kit, spec) {
  const { minX, maxX, back } = spec.room; const h = household(kit); const { block, cylinder, solid, at } = h; const door = spec.door.x;
  // The good china, twelve of everything. It has been counted, and it has never been eaten off.
  h.worktop(-2.72, back, 0, 1.7, { ink: 'walnutBrown', top: 'woodDark' }); h.dresser(-2.72, back, 0, 1.7, { y: 0.98, ink: 'walnutBrown', from: 1 }); const glass = at(-2.72, back, 0); for (const u of [-0.84, 0, 0.84]) glass.box('woodDark', [u - 0.02, u + 0.02], [0.98, 1.66], [0.26, 0.285]); glass.box('woodDark', [-0.86, 0.86], [1.64, 1.72], [0, 0.3]).ball('brass', 0.02, 0.05, 1.3, 0.3, [1, 1, 1], 0, 0).sign('card:hands', 0.44, 0.16, 0.42, 0.55, 0.52, 'linen');
  // A piano with its lid down, and lace on the lid, so that it stays down.
  const piano = at(-0.72, back, 0); piano.box('soot', [-0.72, 0.72], [0, 1.18], [0.04, 0.42]).box('black', [-0.76, 0.76], [1.18, 1.22], [0.02, 0.46]).box('black', [-0.72, 0.72], [0.68, 0.78], [0.42, 0.7]).box('soot', [-0.7, -0.62], [0, 0.68], [0.6, 0.68]).box('soot', [0.62, 0.7], [0, 0.68], [0.6, 0.68]).box('lace', [-0.6, 0.6], [1.22, 1.226], [0.1, 0.47]).box('lace', [-0.6, 0.6], [1.08, 1.226], [0.462, 0.468]).box('brassDark', [-0.05, 0.05], [0.03, 0.05], [0.42, 0.52]).stands('piano', [-0.76, 0.76], [0, 0.72], 1.2);
  for (const e of [-1, 1]) piano.drum('brass', 0.045, 0.06, 0.02, e * 0.5, 1.226, 0.24, 10).drum('brass', 0.012, 0.014, 0.14, e * 0.5, 1.246, 0.24, 7).drum('linen', 0.013, 0.013, 0.13, e * 0.5, 1.386, 0.24, 7); piano.sign('photo:family', 0.34, 0.25, 0, 1.37, 0.2, 'brass').drum('soot', 0.16, 0.16, 0.05, 0, 0.44, 1.0, 14).drum('soot', 0.03, 0.05, 0.44, 0, 0, 1.0, 8).sign('photo:street', 0.62, 0.45, 0, 1.94, 0.02, 'brass'); h.solid('piano-stool', [-0.9, -0.54], [back + 0.82, back + 1.18], 0.5);
  h.shut(0.7, back, 0, { ink: 'walnutBrown', trim: 'woodDark' });
  // Two clocks. They do not agree, and she is waiting to see which of them gives in.
  const tall = at(1.55, back, 0); tall.box('walnutBrown', [-0.2, 0.2], [0, 1.86], [0, 0.3]).box('woodDark', [-0.24, 0.24], [1.86, 1.94], [0, 0.33]).box('black', [-0.12, 0.12], [0.4, 1.28], [0.3, 0.306]).box('brass', [-0.008, 0.008], [0.62, 1.2], [0.306, 0.312]).ball('brass', 0.055, 0, 0.6, 0.315, [1, 1, 0.3]).sign('clock', 0.27, 0.27, 0, 1.6, 0.31, 'walnutBrown').stands('clock', [-0.24, 0.24], [0, 0.34], 1.9); at(2.62, back, 0).sign('clock', 0.24, 0.24, 0, 1.98, 0.02, 'brass');
  // The kitchen, in the far corner, as if it had been told to stand there.
  h.stove(3.6, back, 0, { pot: 'enamel' }); h.worktop(2.64, back, 0, 1.3, { sink: 0.3, ink: 'linen', top: 'marble' }); for (let i = 0; i < 6; i += 1) h.jar(2.1 + i * 0.12, 0.88, back + 0.16 + (i % 2) * 0.04, ['pickle', 'herb', 'plum', 'pickle', 'jamRed', 'herb'][i], 'gingham', 1.05); h.fridge(maxX, back + 1.05, 3, { tall: 1.3 });

  // One place laid, at a table for six, and a cloth over the cloth.
  const [tx, tz] = [0.42, -2.42]; const top = h.table(tx, tz, 1.5, 0.92, { ink: 'walnutBrown', cloth: 'lace' }); block('glass', [tx - 0.72, tx + 0.72], [top, top + 0.004], [tz - 0.43, tz + 0.43]); solid('table', [tx - 0.77, tx + 0.77], [tz - 0.48, tz + 0.48], 0.8); h.chair(tx, tz - 0.66, 0, { ink: 'walnutBrown', seat: 'velvet' });
  h.plate(tx + 0.2, top + 0.004, tz - 0.2, 0.12); cylinder('china', 0.035, 0.026, 0.055, tx - 0.12, top + 0.004, tz - 0.14, 12); h.plate(tx - 0.12, top + 0.002, tz - 0.14, 0.06); cylinder('copper', 0.045, 0.055, 0.08, tx - 0.4, top + 0.004, tz - 0.05, 12); h.at(tx - 0.4, tz - 0.05, 0).box('soot', [-0.008, 0.008], [top + 0.06, top + 0.075], [0.04, 0.2]); cylinder('china', 0.05, 0.04, 0.16, tx + 0.48, top + 0.004, tz + 0.06, 12); for (let i = 0; i < 5; i += 1) h.ball('roseDark', 0.035, tx + 0.48 + Math.cos(i * 1.26) * 0.05, top + 0.2 + (i % 2) * 0.03, tz + 0.06 + Math.sin(i * 1.26) * 0.05, [1, 1, 1], 0, 0);

  // On the left, the window on number 7: a hard chair, a small table, and what one needs.
  h.light(minX, -2.35, 1, 1.16, [0.95, 1.9], { cloth: ['lace', 'white'], bars: true, trim: 'walnutBrown', drawn: 0.62 }); h.chair(minX + 0.62, -2.1, 3, { ink: 'walnutBrown', seat: 'velvet' }); solid('chair', [minX + 0.4, minX + 0.85], [-2.32, -1.88], 0.9);
  const spy = at(minX, -2.85, 1); spy.box('walnutBrown', [-0.24, 0.24], [0.66, 0.7], [0.12, 0.62]).drum('walnutBrown', 0.03, 0.05, 0.66, 0, 0, 0.37, 8).drum('walnutBrown', 0.15, 0.17, 0.03, 0, 0, 0.37, 12).flat('notes', 0.36, 0.25, 0.02, 0.7, 0.36, 'plum').stands('notes', [-0.26, 0.26], [0, 0.64], 0.8); for (const e of [-1, 1]) spy.roll('black', 0.024, 0.08, -0.17 + e * 0.028, 0.74, 0.2, false, 10); spy.roll('brass', 0.008, 0.07, -0.17, 0.74, 0.2, true, 6);
  // Every ball that has ever come over the fence, with the day that it came.
  const inks = ['tomato', 'yellow', 'chinaBlue', 'orange', 'green', 'white', 'sprayYellow', 'boxBlue'];
  h.shelves(minX, -0.98, 1, 1.24, [0.14, 0.52, 0.9, 1.28], { d: 0.32, ink: 'walnutBrown', n: 5, put: (f, u, y, i) => { const r = 0.075 + noise(i * 2.3) * 0.035; if (i !== 13) f.ball(inks[Math.floor(noise(i * 3.7 + 1) * inks.length)], r, u, y + r, 0.17, [1, 1, 1], i, 2); f.box('linen', [u - 0.045, u + 0.045], [y - 0.045, y - 0.005], [0.3, 0.306]); } });

  // And on the right what nobody has sat on: the covers are still on it, and somebody is on the covers who is not there.
  h.sofa(maxX, -1.62, 3, { w: 1.9, ink: 'white', dark: 'linen', cushions: ['lace'] }); at(maxX, -1.62, 3).sign('card:sit', 0.4, 0.15, 0.1, 0.62, 0.32, 'linen').sign('photo:hills', 0.62, 0.45, 0, 1.62, 0.02, 'brass');
  const cat = at(maxX - 0.02, -1.0, 3); cat.ball('galvDark', 0.17, 0, 0.55, 0.52, [1.35, 0.62, 1], 0.3, 2).ball('galvDark', 0.085, 0.17, 0.6, 0.66, [1, 0.9, 1], 0, 2).ball('white', 0.04, 0.2, 0.575, 0.72, [1, 0.8, 1], 0, 1); for (const e of [-1, 1]) cat.ball('galvDark', 0.03, 0.17 + e * 0.05, 0.68, 0.65, [0.7, 1.3, 0.6], 0, 0); for (let i = 0; i < 5; i += 1) cat.ball('galvDark', 0.035, -0.17 + i * 0.05, 0.5, 0.68 + Math.sin(i * 0.8) * 0.03, [1, 1, 1], 0, 0);
  h.top('rug', 1.7, 1.02, 2.1, 0, -1.7, 0.012, 'wine');
  // Newspaper, from the mat to the table, for as long as there are visitors.
  for (let i = 0; i < 4; i += 1) h.top('sheet', 0.52, 0.38, door - 0.02 - i * 0.1, 0.012 + (i % 2) * 0.003, -0.5 - i * 0.37, 0.004, 'newsprint');
  h.plant(-1.67, 0, back + 0.22, 0.8, null); solid('plant', [-1.85, -1.49], [back, back + 0.38], 0.9);
  h.lamp(tx + 0.3, 2.02, tz + 0.3, 'rose');
  return {
    keeper: { x: tx - 0.2, z: tz - 1.2, figure: 'female', who: as('zhuzhuna'), look: { shirt: 0x23252b, trousers: 0x1f1f23, hair: 0x77716c } },
    guests: [], lamps: h.lamps, lampPower: 0.66, lampColour: 0xffdcae, counter: { x: tx, z: tz + 0.85 }, counterZone: { x: [tx - 0.85, tx + 0.95], z: [tz + 0.48, tz + 1.2] },
    looks: [{ id: 'notes', name: 'the book by the window', at: [minX + 0.37, 0.72, -2.85], from: [minX + 1.0, -2.85], wide: 0.6 }, { id: 'balls', name: 'the balls', at: [minX + 0.16, 0.9, -0.98], from: [minX + 0.95, -0.98], wide: 0.8 }, { id: 'cat', name: 'the cat', at: [maxX - 0.54, 0.56, -1.0], from: [maxX - 1.22, -0.95], wide: 0.5 }],
    moves: darkness(h.panes),
    greeting: (hour, n) => (n?.tales?.zhuzhuna?.gossip === n?.day && n ? '😒 “You’ve come about what I said. I’ve said it. Shoes.”' : hour < 10 ? '😒 “At this hour. … Well, you’re letting the heat out. On the newspaper, please, not beside it.”' : hour >= 20 ? '😒 “I was just going to bed. I’ve been just going to bed since seven. On the newspaper.”' : '😒 “I suppose you’ll want to come in. … There’s newspaper down. One walks on it, that’s what it’s for.”'),
  };
}

/* -------------------------------------------------------------------- */
/* Gela's: next door but one                                             */
/* -------------------------------------------------------------------- */

function gelas(kit, spec) {
  const { minX, maxX, back } = spec.room; const h = household(kit); const { block, cylinder, solid, at } = h;
  const wheel = (f, r, u, y, v) => { const [x, z] = f.go(u, v); h.add(new THREE.TorusGeometry(r, r * 0.3, 7, 16).rotateX(PI / 2).translate(x, y, z), 'tyre'); };
  // To cook on, to wash up in, and what is being washed up is a carburettor.
  h.fridge(-3.3, back, 0, { ink: 'boxBlue' }); at(-3.3, back, 0).box('chrome', [-0.24, 0.1], [0.5, 0.53], [0.585, 0.61]).box('soot', [-0.12, 0.22], [1.16, 1.2], [0.585, 0.605]); // which is the door of something else
  h.worktop(-2.3, back, 0, 1.36, { sink: -0.2, ink: 'jerryGreen', top: 'wood' }); const sink = at(-2.5, back, 0); sink.box('steelDark', [-0.1, 0.08], [0.89, 1.0], [0.2, 0.36]).drum('chrome', 0.05, 0.05, 0.07, 0.02, 1.0, 0.28, 10).drum('copper', 0.018, 0.018, 0.14, -0.13, 0.9, 0.3, 7); h.stove(-1.3, back, 0, { pot: null });
  { const f = at(-1.3, back, 0); f.drum('tractorRed', 0.09, 0.105, 0.13, -0.13, 0.892, 0.18, 12).ball('soot', 0.02, -0.13, 1.04, 0.18, [1, 0.8, 1], 0, 0); } h.light(-2.3, back, 0, 1.08, [1.2, 1.98], { cloth: null, trim: 'white' });
  // The wall that is for hanging things on, by size, and it is the one tidy thing in the house.
  const wall = at(-0.06, back, 0); wall.box('woodLight', [-0.72, 0.72], [1.02, 1.96], [0, 0.02]); for (let i = 0; i < 9; i += 1) { const u = -0.62 + i * 0.105; const l = 0.13 + i * 0.026; wall.box('chrome', [u - 0.012, u + 0.012], [1.86 - l, 1.86], [0.02, 0.034]).drum('chrome', 0.028, 0.028, 0.014, u, 1.84, 0.028, 6); } for (let i = 0; i < 5; i += 1) { const u = 0.38 + (i % 3) * 0.12; const y = 1.62 - Math.floor(i / 3) * 0.34; wall.box(['tractorRed', 'yellow', 'chinaBlue', 'tractorRed', 'soot'][i], [u - 0.02, u + 0.02], [y, y + 0.12], [0.02, 0.055]).box('chrome', [u - 0.007, u + 0.007], [y - 0.13, y], [0.03, 0.044]); } wall.box('wood', [-0.66, 0.1], [1.12, 1.16], [0.02, 0.12]); for (let i = 0; i < 6; i += 1) wall.drum(['tin', 'amber', 'tin', 'tractorRed', 'tin', 'greenDark'][i], 0.04, 0.04, 0.09, -0.58 + i * 0.115, 1.16, 0.07, 9);
  { const f = at(-0.06, back, 0); f.box('woodDark', [-0.7, 0.7], [0.72, 0.78], [0, 0.44]); for (const u of [-0.64, 0.64]) f.box('iron', [u - 0.03, u + 0.03], [0, 0.72], [0.04, 0.4]); f.box('steelDark', [0.4, 0.62], [0.78, 0.9], [0.12, 0.3]).box('chrome', [0.34, 0.68], [0.88, 0.92], [0.17, 0.25]).box('tractorRed', [-0.6, -0.2], [0.78, 0.96], [0.08, 0.32]).box('soot', [-0.46, -0.34], [0.96, 1.0], [0.18, 0.22]).stands('bench', [-0.72, 0.72], [0, 0.46], 0.8); wheel(f, 0.24, -0.34, 0.09, 0.24); wheel(f, 0.24, -0.32, 0.24, 0.24); f.box('jerryGreen', [0.14, 0.42], [0, 0.42], [0.1, 0.28]); }
  h.fire(1.35, back, 0, { wood: true });

  // His bed is where he fell into it. The lamp beside it can be seen from two hundred metres.
  h.bed(maxX, -3.42, 3, { w: 0.94, l: 1.9, covers: ['chinaBlue', 'denim'], ink: 'iron', made: false }); const by = at(maxX, -2.62, 3); by.box('tractorRed', [-0.2, 0.2], [0, 0.5], [0.04, 0.4]).box('soot', [-0.16, 0.16], [0.3, 0.44], [0.4, 0.41]).drum('chrome', 0.05, 0.07, 0.05, 0, 0.5, 0.2, 10).ball('chrome', 0.1, 0, 0.62, 0.18, [1, 1, 0.7], 0, 2).stands('night-table', [-0.22, 0.22], [0, 0.42], 0.6); { const [x, z] = by.go(0, 0.26); kit.bulb(x, 0.62, z, 0.06); h.lamps.push([x - 0.1, 0.75, z]); }
  at(maxX, -3.42, 3).sign('photo:street', 0.5, 0.37, 0, 1.62, 0.02);
  // The back seat of something with four doors; and a table that is ready to be fitted.
  const seat = at(maxX, -1.18, 3); seat.box('soot', [-0.78, 0.78], [0.05, 0.16], [0.08, 0.76]).box('leather', [-0.8, 0.8], [0.16, 0.42], [0.06, 0.8]).box('leather', [-0.8, 0.8], [0.42, 0.94], [0.04, 0.24]); for (let i = 0; i < 5; i += 1) seat.box('clayDark', [-0.66 + i * 0.32, -0.645 + i * 0.32], [0.42, 0.424], [0.24, 0.8]).box('clayDark', [-0.66 + i * 0.32, -0.645 + i * 0.32], [0.46, 0.92], [0.24, 0.244]); for (const u of [-0.4, 0.4]) seat.box('leather', [u - 0.13, u + 0.13], [0.97, 1.1], [0.08, 0.2]).box('soot', [u - 0.03, u + 0.03], [0.42, 0.45], [0.36, 0.44]); seat.ball('checkRed', 0.17, 0.52, 0.56, 0.36, [1, 1, 0.45], 0, 1).stands('seat', [-0.82, 0.82], [0, 0.82], 0.94);
  { const f = at(1.92, -1.2, 0); for (const y of [0.1, 0.27]) wheel(f, 0.27, 0, y, 0); cylinder('glass', 0.36, 0.36, 0.02, 1.92, 0.37, -1.2, 20); cylinder('chrome', 0.05, 0.05, 0.1, 1.84, 0.39, -1.14, 10); block('paper', [1.94, 2.14], [0.39, 0.4], [-1.36, -1.1]); solid('tyres', [1.56, 2.28], [-1.56, -0.84], 0.45); }

  // The table. One corner of it is for eating at.
  const [tx, tz] = [-0.95, -2.2]; const top = h.table(tx, tz, 1.7, 0.9, { ink: 'wood' }); solid('table', [tx - 0.87, tx + 0.87], [tz - 0.47, tz + 0.47], 0.8); h.top('sheet', 1.18, 0.78, tx + 0.22, top, tz, 0.004, 'newsprint');
  block('steelDark', [tx + 0.12, tx + 0.52], [top + 0.05, top + 0.3], [tz - 0.2, tz + 0.12]); block('galvDark', [tx + 0.08, tx + 0.56], [top + 0.3, top + 0.35], [tz - 0.23, tz + 0.15]); for (let i = 0; i < 4; i += 1) cylinder('chromeDark', 0.036, 0.036, 0.05, tx + 0.16 + i * 0.105, top + 0.35, tz - 0.04, 10); block('soot', [tx + 0.1, tx + 0.54], [top + 0.004, top + 0.05], [tz - 0.18, tz + 0.1]); cylinder('chrome', 0.07, 0.07, 0.03, tx + 0.56, top + 0.16, tz - 0.04, 12);
  for (let i = 0; i < 7; i += 1) cylinder('chrome', 0.018, 0.018, 0.022, tx - 0.22 + (i % 4) * 0.055, top + 0.004, tz + 0.16 + Math.floor(i / 4) * 0.06, 6); h.lying('tractorRed', 0.018, 0.13, tx - 0.12, top + 0.02, tz - 0.22, 'x', 7); h.lying('chrome', 0.006, 0.14, tx + 0.01, top + 0.02, tz - 0.22, 'x', 6);
  h.plate(tx - 0.62, top, tz + 0.1, 0.12); h.ball('gold', 0.06, tx - 0.62, top + 0.03, tz + 0.1, [1.2, 0.5, 0.9]); cylinder('tractorRed', 0.045, 0.045, 0.17, tx - 0.7, top, tz - 0.16, 10); cylinder('chrome', 0.036, 0.036, 0.06, tx - 0.7, top + 0.17, tz - 0.16, 10); cylinder('soot', 0.034, 0.028, 0.07, tx - 0.52, top, tz - 0.12, 9);
  h.chair(tx - 0.5, tz - 0.66, 0, { ink: 'wood', seat: 'soot' }); { const f = at(tx + 0.5, tz - 0.68, 0); wheel(f, 0.19, 0, 0.08, 0); wheel(f, 0.19, 0, 0.21, 0); wheel(f, 0.19, 0, 0.34, 0); cylinder('checkRed', 0.18, 0.18, 0.05, tx + 0.5, 0.4, tz - 0.68, 14); }

  // Along the left, what there will certainly be a use for.
  h.shelves(minX, -1.72, 1, 1.72, [0.12, 0.56, 1.0, 1.44], { d: 0.34, ink: 'woodLight', n: 6, put: (f, u, y, i) => {
    const k = Math.floor(noise(i * 4.1 + 2) * 6);
    if (k === 0) f.box('crate', [u - 0.11, u + 0.11], [y, y + 0.16], [0.05, 0.3]).ball('chrome', 0.05, u - 0.03, y + 0.17, 0.16).ball('steelDark', 0.045, u + 0.05, y + 0.17, 0.2);
    else if (k === 1) { f.drum('chrome', 0.1, 0.1, 0.05, u, y, 0.17, 14).drum('glass', 0.08, 0.08, 0.02, u, y + 0.05, 0.17, 14); }
    else if (k === 2) f.drum(['tractorYellow', 'greenDark', 'chinaBlue'][i % 3], 0.07, 0.07, 0.2, u, y, 0.17, 11).drum('steel', 0.025, 0.025, 0.03, u + 0.03, y + 0.2, 0.17, 7);
    else if (k === 3) { const [x, z] = f.go(u, 0.17); h.add(new THREE.TorusGeometry(0.09, 0.03, 6, 14).rotateX(PI / 2).translate(x, y + 0.03, z), 'steelDark'); h.add(new THREE.TorusGeometry(0.075, 0.025, 6, 14).rotateX(PI / 2).translate(x, y + 0.085, z), 'copper'); }
    else if (k === 4) f.box('soot', [u - 0.1, u + 0.1], [y, y + 0.17], [0.07, 0.27]).drum('tractorRed', 0.018, 0.018, 0.03, u - 0.05, y + 0.17, 0.17, 7).drum('brass', 0.018, 0.018, 0.03, u + 0.05, y + 0.17, 0.17, 7);
    else f.box('tin', [u - 0.09, u + 0.09], [y, y + 0.1], [0.08, 0.28]);
  } });
  h.hooks(minX, -0.44, 1, ['denim', 'boxBlue']); { const f = at(minX, -3.16, 1); f.sign('calendar', 0.42, 0.58, 0, 1.58, 0.02, 'linen'); wheel(f, 0.26, 0, 0.1, 0.32); f.box('chrome', [-0.3, 0.3], [0.24, 0.27], [0.1, 0.6]); }
  // What there is to tell the time by has come out of a dashboard; what lights the table, off the front of a lorry.
  at(0.95, back, 0).sign('clock', 0.24, 0.24, -0.02, 2.12, 0.02, 'chrome'); h.lamp(tx - 0.1, 1.98, tz + 0.4, 'chrome'); h.lamp(1.3, 2.2, -1.6, 'chrome');
  return {
    keeper: { x: tx + 0.02, z: tz - 1.02, who: as('gela'), look: { shirt: 0x3b5876, trousers: 0x2c3a4c, hair: 0x2a211c } },
    guests: [], lamps: h.lamps, lampPower: 0.7, lampColour: 0xffe0b0, counter: { x: tx, z: tz + 0.85 }, counterZone: { x: [tx - 0.95, tx + 0.95], z: [tz + 0.47, tz + 1.2] },
    looks: [{ id: 'calendar', name: 'the calendar', at: [minX + 0.03, 1.58, -3.16], from: [minX + 0.78, -2.92], wide: 0.7 }, { id: 'engine', name: 'what is on the table', at: [tx + 0.32, 1.0, tz], from: [tx + 1.32, tz + 0.1], wide: 0.7 }, { id: 'seat', name: 'the sofa', at: [maxX - 0.42, 0.6, -1.18], from: [1.5, -0.62], wide: 0.9 }],
    moves: darkness(h.panes),
    greeting: (hour, n) => (n?.loud ? '🔧 “What? … Wait. … That was the hammer. Come in, come in! Not on that, that’s a gearbox.”' : hour < 10 ? '🔧 “Come in! There’s coffee. It’s the cup on the left. The one on the right is brake fluid.”' : hour >= 20 ? '🔧 “Come in! I was just finishing. I have been just finishing for eleven years.”' : '🔧 “Come in, it isn’t locked, the lock’s in pieces! Move anything you like. No. Not that.”'),
  };
}

/* -------------------------------------------------------------------- */
/* Zurab's: over the road, to the left                                  */
/* -------------------------------------------------------------------- */

function shalvas(kit, spec) {
  const { minX, maxX, back } = spec.room; const h = household(kit); const { block, cylinder, solid, at } = h;
  // One long table, and round it chairs of which no two have ever met before. He says there are eleven. At the near end there is none: somebody has to be able to get round to him.
  const [tx, tz] = [-0.22, -2.62]; const top = h.table(tx, tz, 3.7, 0.92, { ink: 'walnutBrown' }); block('checkRed', [tx - 1.86, tx + 1.86], [top, top + 0.003], [tz - 0.17, tz + 0.17]); solid('table', [tx - 1.88, tx + 1.88], [tz - 0.48, tz + 0.48], 0.8);
  const seats = [-1.5, -0.75, 0, 0.75, 1.5]; seats.forEach((u, i) => { if (i !== 2) h.chair(tx + u, tz - 0.66, 0, { ink: ['wood', 'woodDark', 'wood', 'olive', 'woodLight'][i], seat: ['wood', 'tomato', 'wood', 'woodLight', 'mustard'][i] }); }); h.chair(tx + 2.14, tz, 3, { ink: 'woodDark', seat: 'velvet' }); solid('chair', [tx + 1.9, tx + 2.36], [tz - 0.22, tz + 0.22], 0.9);
  for (const [i, u] of [-1.5, -0.75, 0.75, 1.5].entries()) { h.plate(tx + u, top, tz - 0.29, 0.12); h.glass(tx + u + 0.17, top, tz - 0.24, i % 2 ? 'grape' : 'glass'); } for (const u of [-1.1, 0.1, 1.2]) { h.plate(tx + u, top, tz + 0.27, 0.12); h.glass(tx + u - 0.17, top, tz + 0.25, 'glass'); }
  h.jug(tx - 0.42, top, tz + 0.02, 1.5); h.jug(tx + 1.05, top, tz - 0.03, 1.3, 'clayDark'); cylinder('wood', 0.2, 0.15, 0.06, tx + 0.35, top, tz, 16); for (let i = 0; i < 5; i += 1) h.ball(i % 2 ? 'gold' : 'crust', 0.1, tx + 0.3 + (i % 3) * 0.06, top + 0.08 + Math.floor(i / 3) * 0.05, tz - 0.03 + (i % 2) * 0.07, [1.5, 0.45, 0.8], i * 0.7); h.plate(tx - 1.1, top + 0.002, tz, 0.15, 'clayPale'); for (let i = 0; i < 6; i += 1) h.ball(['herb', 'tomato', 'aubergine'][i % 3], 0.045, tx - 1.1 + Math.cos(i) * 0.07, top + 0.04, tz + Math.sin(i) * 0.07, [1, 0.8, 1], 0, 0);

  // On the right the hearth, between the two windows of that side, and what hangs in the smoke of it.
  const high = spec.tall ?? 2.6; const fire = at(maxX, -3.1, 3); fire.box('stoneDark', [-0.86, -0.5], [0, 1.22], [0, 0.56]).box('stoneDark', [0.5, 0.86], [0, 1.22], [0, 0.56]).box('stone', [-0.92, 0.92], [1.2, 1.36], [0, 0.66]).box('soot', [-0.5, 0.5], [0, 1.2], [0, 0.08]).box('stone', [-0.9, 0.9], [0, 0.09], [0.1, 0.84]).box('stoneDark', [-0.52, 0.52], [1.36, high], [0, 0.46]); for (let i = 0; i < 9; i += 1) fire.box('stone', [-0.84 + (i % 3) * 0.02, -0.54 - (i % 2) * 0.03], [0.06 + i * 0.125, 0.15 + i * 0.125], [0.56, 0.58]).box('stone', [0.54 + (i % 2) * 0.03, 0.84 - (i % 3) * 0.02], [0.06 + i * 0.125, 0.15 + i * 0.125], [0.56, 0.58]);
  for (const [u, v, a] of [[-0.12, 0.34, true], [0.14, 0.3, true], [0, 0.42, true]]) fire.roll('woodDark', 0.055, 0.5, u, 0.15 + v * 0.1, v, a, 8); { const [a, b] = fire.go(0, 0.36); kit.glowBox([a - 0.12, a + 0.12], [0.1, 0.17], [b - 0.2, b + 0.2]); h.ball('ember', 0.07, a, 0.24, b, [1, 1.7, 1], 0, 1); h.lamps.push([a - 0.35, 0.55, b]); } fire.box('iron', [-0.006, 0.006], [0.62, 1.2], [0.33, 0.342]).drum('iron', 0.15, 0.12, 0.2, 0, 0.42, 0.336, 14).stands('hearth', [-0.94, 0.94], [0, 0.86], 1.3);
  fire.drum('copper', 0.06, 0.08, 0.13, -0.66, 1.36, 0.3, 12).sign('photo:family', 0.44, 0.32, 0.06, 1.56, 0.5, 'brass').drum('brass', 0.03, 0.05, 0.2, 0.66, 1.36, 0.32, 10);

  /* Along the back: the horns that one cannot put down until they are empty; a cupboard for jugs; and what is
     hung up to dry. No other door: he sleeps where he falls asleep. Down to the barrels goes a hatch, and one
     does not shut it on him. */
  const cloth = { cloth: ['checkRed', 'linen'], trim: 'woodLight' }; for (const x of [-2.3, 2.3]) h.light(x, back, 0, 1.02, [0.95, 2.05], cloth); for (const [x, turn] of [[minX, 1], [maxX, 3]]) for (const z of [-1.55, -4.65]) h.light(x, z, turn, 1.02, [0.95, 2.05], cloth);
  const horns = at(0, back, 0); horns.box('woodDark', [-1.25, 1.25], [1.96, 2.04], [0, 0.05]); for (let i = 0; i < 7; i += 1) { const u = -1.02 + i * 0.34; const s = 1.15 + noise(i * 2.1) * 0.45; const g = new THREE.TorusGeometry(0.16 * s, 0.044 * s, 8, 14, 2.5); const p = g.getAttribute('position'); for (let k = 0; k < p.count; k += 1) { const t = Math.atan2(p.getY(k), p.getX(k)); const f = 0.35 + 0.85 * Math.max(0, Math.min(1, t / 2.5)); const r = Math.hypot(p.getX(k), p.getY(k)); const m = 0.16 * s + (r - 0.16 * s) * f; p.setXYZ(k, Math.cos(t) * m, Math.sin(t) * m, p.getZ(k) * f); } const [x, z] = horns.go(u, 0.08); h.add(g.rotateZ(-0.5 + (i % 2) * 0.1).translate(x, 1.7, z), i % 3 ? 'horn' : 'waxDark'); h.add(new THREE.TorusGeometry(0.05 * s, 0.012, 5, 12).rotateX(PI / 2).rotateZ(-0.6).translate(x + Math.cos(2.02) * 0.16 * s, 1.7 + Math.sin(2.02) * 0.16 * s, z), 'steel'); horns.box('iron', [u - 0.005, u + 0.005], [1.8, 1.96], [0.05, 0.06]); }
  const board = at(0, back, 0); board.box('walnutBrown', [-1.1, 1.1], [0.06, 0.88], [0.02, 0.46]).box('woodDark', [-1.14, 1.14], [0.88, 0.93], [0, 0.5]); for (let i = 0; i < 4; i += 1) board.box('wood', [-1.05 + i * 0.53, -0.57 + i * 0.53], [0.14, 0.8], [0.46, 0.475]).ball('brass', 0.018, -0.63 + i * 0.53 - (i % 2) * 0.36, 0.5, 0.49, [1, 1, 1], 0, 0); board.stands('sideboard', [-1.14, 1.14], [0, 0.5], 1.1); for (let i = 0; i < 6; i += 1) h.jug(-0.92 + i * 0.33, 0.93, back + 0.24 + (i % 2) * 0.05, [1.5, 1.1, 1.3, 0.9, 1.6, 1.2][i], ['clay', 'clayDark', 'clayPale', 'clay', 'clayDark', 'clay'][i]);
  { const f = at(1.0, back, 0); f.ball('walnutBrown', 0.13, 0.45, 1.24, 0.08, [1, 1.35, 0.42], 0, 2).box('wood', [0.43, 0.47], [1.38, 1.94], [0.07, 0.1]).ball('soot', 0.03, 0.45, 1.26, 0.135, [1, 1, 0.3], 0, 1); } // three strings, and he can play it on two
  block('woodDark', [1.5, 3.2], [2.3, 2.35], [back + 0.3, back + 0.35]); for (let i = 0; i < 11; i += 1) { const x = 1.58 + i * 0.152; if (i % 3 === 0) { for (let k = 0; k < 6; k += 1) h.ball(k % 2 ? 'garlic' : 'cream', 0.035, x + (k % 2 ? 0.02 : -0.02), 2.24 - k * 0.05, back + 0.32, [1, 1, 1], 0, 0); } else if (i % 3 === 1) cylinder(['grape', 'walnutBrown'][i % 2], 0.022, 0.026, 0.3, x, 1.96, back + 0.32, 7); else for (let k = 0; k < 7; k += 1) h.ball(k % 3 ? 'tomato' : 'torchRed', 0.026, x + Math.sin(k * 2) * 0.025, 2.22 - k * 0.045, back + 0.32, [0.7, 1.5, 0.7], 0, 0); }
  { const [a, b] = [-2.3, back + 1.02]; block('woodDark', [a - 0.5, a + 0.5], [0, 0.014], [b - 0.44, b + 0.44]); for (let i = 0; i < 5; i += 1) block(i % 2 ? 'wood' : 'woodLight', [a - 0.46 + i * 0.186, a - 0.29 + i * 0.186], [0.014, 0.03], [b - 0.4, b + 0.4]); for (const u of [-0.3, 0.3]) block('iron', [a + u - 0.03, a + u + 0.03], [0.03, 0.038], [b - 0.38, b + 0.1]); h.add(new THREE.TorusGeometry(0.07, 0.013, 6, 14).rotateX(PI / 2).translate(a, 0.045, b + 0.28), 'iron'); }

  // And what has come up out of it, and is still to be drunk.
  const demijohn = (x, z, s = 1) => { cylinder('wicker', 0.21 * s, 0.24 * s, 0.34 * s, x, 0, z, 14); cylinder('greenDark', 0.13 * s, 0.215 * s, 0.13 * s, x, 0.34 * s, z, 14); cylinder('greenDark', 0.045 * s, 0.1 * s, 0.08 * s, x, 0.47 * s, z, 10); cylinder('wood', 0.03 * s, 0.03 * s, 0.06 * s, x, 0.55 * s, z, 8); };
  demijohn(maxX - 0.3, back + 0.34); demijohn(maxX - 0.8, back + 0.3, 1.1); demijohn(maxX - 0.42, back + 0.8, 0.9); solid('demijohns', [maxX - 1.06, maxX], [back, back + 1.04], 0.6); { const b = at(1.62, back, 0); b.roll('wood', 0.3, 0.72, 0, 0.4, 0.4, false, 16); for (const v of [0.12, 0.4, 0.66]) b.roll('iron', 0.31, 0.035, 0, 0.4, v, false, 16); b.box('woodDark', [-0.24, 0.24], [0, 0.12], [0.14, 0.24]).box('woodDark', [-0.24, 0.24], [0, 0.12], [0.56, 0.66]).roll('brass', 0.014, 0.1, 0, 0.24, 0.8, false, 7).stands('barrel', [-0.34, 0.34], [0, 0.82], 0.75); }
  at(minX, -2.72, 1).sign('toasts', 0.62, 0.86, 0, 1.6, 0.02, 'woodDark'); at(minX, -3.62, 1).sign('photo:hills', 0.46, 0.34, 0, 1.4, 0.02).sign('clock', 0.27, 0.27, 0, 1.86, 0.02, 'brass');
  // Where one lies down for a moment.
  h.sofa(maxX, -0.98, 3, { w: 1.5, ink: 'walnutBrown', dark: 'woodDark', cushions: ['checkRed', 'mustard'] }); { const f = at(maxX, -0.98, 3); f.box('quilt', [-0.5, 0.42], [0.47, 0.5], [0.28, 0.84]).box('quilt', [-0.5, 0.42], [0.2, 0.5], [0.82, 0.85]).box('quiltPale', [-0.34, -0.26], [0.2, 0.502], [0.28, 0.852]).box('quiltPale', [0.18, 0.26], [0.2, 0.502], [0.28, 0.852]); }
  h.top('rug', 1.9, 1.1, 0.9, 0, -1.05, 0.012, 'wine');
  h.lamp(tx - 1.0, 1.96, tz + 0.42, 'copper'); h.lamp(tx + 1.0, 1.96, tz + 0.42, 'copper');
  const round = (u, front, more) => ({ at: [tx + u, front ? tz + 0.66 : tz - 0.66], yaw: front ? PI : 0, does: 'sit', seat: 0.46, talks: 0.15, ...more, there: (n) => !!n && wetDay(n) && !atTable(n) && n.hour >= 13 && n.hour < 23 }); // when it is not a day for the vines
  return {
    keeper: { x: tx, z: tz - 1.0, who: as('shalva'), look: { shirt: 0x8c3b35, trousers: 0x3f3a34, hair: 0xb9b3aa } },
    guests: [round(-1.5, false, { sort: 'man', style: { figure: 'zaza', top: 0x4a5f7a, bottom: 0x3a3630, hair: 0x5a4a3a, moustache: true } }), round(0.75, false, { sort: 'papa', style: { figure: 'papa', top: 0x6f7a4a, bottom: 0x33333a, hair: 0xd8d4cc } }), round(1.5, false, { sort: 'man', style: { figure: 'levan', top: 0x7a3f2f, bottom: 0x2f2c38, hair: 0x2a1a14, beard: true } })],
    lamps: h.lamps, lampPower: 0.7, lampColour: 0xffcf96, counter: { x: tx, z: tz + 0.85 }, counterZone: { x: [tx - 1.4, tx + 1.05], z: [tz + 0.48, tz + 1.25] },
    looks: [
      { id: 'yarn', ask: '🥂 Ask what he is drinking to', at: [tx + 1.3, 1.0, tz], from: [tx + 1.62, tz + 0.8], wide: 0.55 },
      { id: 'toasts', name: 'the list on the wall', at: [minX + 0.03, 1.6, -2.72], from: [minX + 0.62, -2.72], wide: 0.55 },
      { id: 'horns', name: 'the horns', at: [0, 1.7, back + 0.08], from: [0.75, back + 1.0], wide: 0.7 },
      { id: 'hatch', name: 'the hatch', at: [-2.3, 0.3, back + 1.1], from: [-1.52, back + 1.3], wide: 0.5 },
      { id: 'clock', name: 'the clock', at: [minX + 0.03, 1.86, -3.62], from: [minX + 0.62, -3.66], wide: 0.45 },
    ],
    moves: darkness(h.panes),
    greeting: (hour, n) => (n && wetDay(n) && hour >= 13 ? '🍷 “Come in, come in! It’s raining on the vines, so they’re drinking as well! There is a chair. There is always a chair!”' : hour < 11 ? '🍷 “Is it day? … Then good morning! Come in, sit, not so loud. There’s cold khachapuri, and that is the best sort.”' : '🍷 “A neighbour! At my own door! Come in, that chair is yours, it has always been yours, it only didn’t know it!”'),
  };
}

/* -------------------------------------------------------------------- */

const pic = (kind, w, h, more = {}) => ({ kind, w, h, ...more });
const RUG = (...arg) => ({ kind: 'rug', w: 256, h: 154, arg });
export const HOMES = {
  merab: {
    design: merabs, deep: 5.4, tall: 2.7, underfoot: 'wood', wall: () => limewash({ wall: '#f3e7cc', foot: '#b9c4a0' }), floor: () => parquet('#b88c5a', 'rgba(70,42,18,0.4)'), colours: { paint: '#e9dcc0', trim: '#7f8a5a' },
    cells: [pic('duties', 320, 208), pic('drawing', 144, 100, { arg: 0 }), pic('drawing', 144, 100, { key: 'drawing:1', arg: 1 }), pic('heights', 48, 432), pic('trail', 288, 216), photo('hills'), photo('street'), RUG('#5e6b3a', '#efe2bf', '#8a4a30')], draw: DRAWS, more: { ...HOUSEHOLD, mustard: '#d1a03a' },
  },
  zhuzhuna: {
    design: zhuzhunas, deep: 5.14, underfoot: 'wood', floor: () => parquet('#8f6238', 'rgba(50,28,12,0.5)'), colours: { wall: '#e6dcc6', dado: '#b7a98c', rail: '#5d4630', pattern: 'floral', bloom: '#a8868a', bloom2: '#b59a6a', leaf: '#8d967a', paint: '#cfc6b4', trim: '#6b5a4a' },
    cells: [pic('notes', 208, 144), pic('card', 160, 60, { key: 'card:hands', arg: 'NOT TO BE TOUCHED' }), pic('card', 160, 60, { key: 'card:sit', arg: 'NOT TO BE SAT ON' }), pic('sheet', 208, 152), photo('family'), photo('hills'), photo('street'), RUG('#5a2f3a', '#d9c9a8', '#2f2a34')], draw: DRAWS, more: { ...HOUSEHOLD, wine: '#6e1c26', mustard: '#d1a03a' },
  },
  gela: {
    design: gelas, deep: 4.64, underfoot: 'tile', wall: () => limewash({ wall: '#dfe3d2', foot: '#6f8a92' }), floor: () => lino('#a9b0a4', '#c9c5b2'), colours: { paint: '#d2dfc6', trim: '#4f6b84' },
    cells: [pic('calendar', 160, 220), pic('sheet', 288, 190), photo('street')], draw: DRAWS, more: { ...HOUSEHOLD, mustard: '#d1a03a' },
  },
  shalva: {
    design: shalvas, deep: 5.6, tall: 2.6, underfoot: 'wood', wall: planks, floor: () => clayFloor('#9a6a48', '#6f4a30'), colours: { paint: '#6f9ba0', trim: '#5d3b20' },
    cells: [pic('toasts', 192, 264), photo('family'), photo('hills'), RUG('#8f2f35', '#e3c98f', '#2f3a52')], draw: DRAWS, more: { ...HOUSEHOLD, wine: '#6e1c26', mustard: '#d1a03a' },
  },
};
