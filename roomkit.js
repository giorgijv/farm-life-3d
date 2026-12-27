/* roomkit.js — what the rooms along Khoni's main road are put together from: walls and
 * floors as canvases, what is written and drawn on things, and the pieces that more than
 * one of them has. khonirooms.js has those where one eats and khonishops.js the others.
 */
import * as THREE from 'three';
import { labelledBox, paint, placed } from './signs.js';
import { ROOM, noise, topLabelled } from './interiors.js';

export const { PI } = Math;
export const SERIF = 'Georgia, "Times New Roman", "DejaVu Serif", serif';
export const SANS = '"Helvetica Neue", Helvetica, Arial, "DejaVu Sans", sans-serif';
export const FRONT = -ROOM.wall;

/* -------------------------------------------------------------------- */
/* What it is made of                                                    */
/* -------------------------------------------------------------------- */

export const COLOURS = {
  clay: '#a8623c', clayDark: '#7c4327', clayPale: '#c98a5e', lime: '#efe9dc', dough: '#f3e6c8', gold: '#cf8a35', goldDark: '#a5672a',
  cheese: '#f7e7a6', cheeseDark: '#e8c867', yolk: '#f2a31c', copper: '#b8683a', copperDark: '#8a4a28', sand: '#d9b77e',
  tileWhite: '#eef1ef', tileBlue: '#4d7f9b', tileRed: '#a83a34', checkRed: '#c4473c', olive: '#5e6b3a', green: '#2f5c52', greenDark: '#1f4038',
  velvet: '#8d3a4e', rose: '#e9b9bd', roseDark: '#c47f88', ribbon: '#b8324a', mint: '#a9d4c2', sky: '#8fb9d4', walnutBrown: '#5a3a26',
  meat: '#b5534a', meatPale: '#d98d80', sausage: '#8f3a2e', smoked: '#6b2f24', fat: '#f0dcc8', ember: '#ff7a2a', steelDark: '#5f666b',
  grape: '#4a2348', grapeGreen: '#a9b552', stoneDark: '#7d776c', horn: '#3a2a20', wax: '#7a3b1c', waxDark: '#4e2413', amber: '#c9771f',
  tin: '#b9bfc4', torchRed: '#c8302b', yellow: '#efc23a', teal: '#2f8a82', plum: '#6d3a5e', paper: '#e9dcc0', black: '#1a1716', keys: '#f6f3ea',
};

export const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const WALL = [256, 576];
const up = (h) => WALL[1] - (h / ROOM.height) * WALL[1];

/** Limewash, a little uneven, with a darker foot to it where the broom goes. */
export function limewash({ wall, foot }) {
  const [c, g] = canvasOf(...WALL);
  g.fillStyle = wall; g.fillRect(0, 0, ...WALL);
  for (let k = 0; k < 90; k += 1) {
    const [a, b, d] = [noise(k * 3.3), noise(k * 7.1 + 2), noise(k * 1.7 + 5)];
    g.fillStyle = d > 0.5 ? `rgba(255,255,255,${0.05 + a * 0.08})` : `rgba(90,60,30,${0.02 + a * 0.035})`;
    for (const x of [a * 256, a * 256 - 256]) { g.beginPath(); g.ellipse(x, b * 576, 16 + d * 40, 8 + a * 16, 0, 0, PI * 2); g.fill(); }
  }
  g.fillStyle = foot; g.fillRect(0, up(0.42), 256, 576);
  g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(0, up(0.42), 256, 3);
  return c;
}
/** Tiles up to `to`, with a coloured course on top of them, and plaster over that. */
export function tiledWall({ wall, tile, line, to = 1.5, across = 8 }) {
  const [c, g] = canvasOf(...WALL);
  g.fillStyle = wall; g.fillRect(0, 0, ...WALL);
  const s = 256 / across;
  for (let y = 576; y > up(to); y -= s) {
    for (let k = 0; k < across; k += 1) {
      g.fillStyle = tile; g.fillRect(k * s, y - s, s, s);
      g.fillStyle = `rgba(20,40,50,${0.02 + noise(k * 5 + y) * 0.05})`; g.fillRect(k * s, y - s, s, s);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(k * s + 3, y - s + 3, s - 8, 2);
      g.fillStyle = 'rgba(60,70,74,0.28)'; g.fillRect(k * s, y - s, s, 1.5); g.fillRect(k * s, y - s, 1.5, s);
    }
  }
  const top = up(to) - ((up(to)) % s);
  g.fillStyle = line; g.fillRect(0, Math.min(top, up(to)) - 4, 256, 12);
  return c;
}
/** Old narrow brick, laid long and short. */
export function brickWall({ brick, mortar }) {
  const [c, g] = canvasOf(...WALL);
  g.fillStyle = mortar; g.fillRect(0, 0, ...WALL);
  const [r, green, b] = [1, 3, 5].map((i) => parseInt(brick.slice(i, i + 2), 16));
  for (let row = 0; row < 36; row += 1) {
    for (let k = -1; k < 5; k += 1) {
      const t = 0.72 + noise(row * 11 + ((k + 5) % 5) * 3.7) * 0.5;
      g.fillStyle = `rgb(${Math.min(255, r * t) | 0},${Math.min(255, green * t) | 0},${Math.min(255, b * t) | 0})`;
      g.fillRect(k * 51.2 + (row % 2 ? 25.6 : 0) + 1.5, row * 16 + 1.5, 48.4, 13);
    }
  }
  return c;
}
/** Six-sided tiles of baked clay. */
export function clayFloor(a, b) {
  const [c, g] = canvasOf(256, 256);
  g.fillStyle = b; g.fillRect(0, 0, 256, 256);
  const [w, h] = [64, 64];
  for (let row = -1; row < 6; row += 1) {
    for (let k = -1; k < 5; k += 1) {
      const [x, y] = [k * w + (((row + 4) % 2) ? w / 2 : 0), row * h * 0.75 + (row * 0)];
      g.fillStyle = a; g.globalAlpha = 0.86 + noise(((row + 4) % 4) * 7 + ((k + 4) % 4) * 3) * 0.14;
      g.beginPath();
      for (let i = 0; i < 6; i += 1) { const t = (i / 6) * PI * 2 + PI / 6; g.lineTo(x + Math.cos(t) * 34.5, y + Math.sin(t) * 34.5); }
      g.fill();
    }
  }
  g.globalAlpha = 1;
  return c;
}
/** Flags, laid as they came out of the river bed. */
export function flags(light, dark) {
  const [c, g] = canvasOf(256, 256);
  g.fillStyle = dark; g.fillRect(0, 0, 256, 256);
  const [r, gr, b] = [1, 3, 5].map((i) => parseInt(light.slice(i, i + 2), 16));
  [[0, 0, 96, 78], [96, 0, 92, 60], [188, 0, 68, 100], [0, 78, 62, 94], [62, 78, 70, 94], [96, 60, 92, 18], [132, 78, 56, 94], [188, 100, 68, 72], [0, 172, 110, 84], [110, 172, 66, 84], [176, 172, 80, 84]].forEach(([x, y, w, h], i) => {
    const t = 0.86 + noise(i * 5 + 1) * 0.24;
    g.fillStyle = `rgb(${r * t | 0},${gr * t | 0},${b * t | 0})`;
    g.beginPath(); g.roundRect(x + 2.5, y + 2.5, w - 5, h - 5, 7); g.fill();
  });
  return c;
}

/* -------------------------------------------------------------------- */
/* What is written or drawn on things                                    */
/* -------------------------------------------------------------------- */

export const write = (g, text, x, y, size, room, { family = SANS, weight = 'bold', align = 'center' } = {}) => {
  g.textAlign = align; g.textBaseline = 'middle';
  let s = size;
  do { g.font = `${weight} ${s}px ${family}`; s -= 1; } while (s > 8 && g.measureText(text).width > room);
  g.fillText(text, x, y);
};
export const DRAWN = {
  /* What one wipes one's feet on, in the language of the street outside. */
  mat(g, c) {
    const { x, y, w, h } = c;
    g.fillStyle = '#94714a'; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(0,0,0,0.12)'; for (let k = 0; k < h; k += 4) g.fillRect(x, y + k, w, 1);
    g.strokeStyle = '#5a3f24'; g.lineWidth = 8; g.strokeRect(x + 6, y + 6, w - 12, h - 12);
    g.fillStyle = '#46301c'; write(g, 'მობრძანდით', x + w / 2, y + h / 2, 40, w - 44);
  },
  /* What there is, on a board over the counter: in Georgian, and under it in English. */
  board(g, c, spec, { title, sub, lines, ground, ink, soft }) {
    const { x, y, w, h } = c;
    g.fillStyle = ground; g.fillRect(x, y, w, h);
    g.strokeStyle = soft; g.lineWidth = 4; g.strokeRect(x + 9, y + 9, w - 18, h - 18);
    g.fillStyle = ink; write(g, title, x + w / 2, y + h * 0.17, h * 0.16, w - 40);
    g.fillStyle = soft; write(g, sub, x + w / 2, y + h * 0.31, h * 0.075, w - 60, { family: SERIF, weight: 'italic' });
    const each = (h * 0.58) / lines.length;
    lines.forEach(([ka, en], i) => {
      const at = y + h * 0.41 + each * (i + 0.5);
      g.fillStyle = ink; write(g, ka, x + 26, at, Math.min(24, each * 0.62), w * 0.45, { align: 'left' });
      g.fillStyle = soft; write(g, en, x + w - 26, at, Math.min(20, each * 0.5), w * 0.42, { align: 'right', family: SERIF, weight: 'italic' });
    });
  },
  /* A photograph on a wall: hills, a street with its poplars, or the family that had the shop. */
  photo(g, c, spec, what) {
    const { x, y, w, h } = c;
    g.fillStyle = '#3a2a1c'; g.fillRect(x, y, w, h);
    g.fillStyle = '#e8dcc0'; g.fillRect(x + 8, y + 8, w - 16, h - 16);
    const [a, b, W, H] = [x + 18, y + 16, w - 36, h - 32];
    g.save(); g.beginPath(); g.rect(a, b, W, H); g.clip();
    g.fillStyle = '#cdbb95'; g.fillRect(a, b, W, H);
    if (what === 'family') {
      g.fillStyle = '#a8946d'; g.fillRect(a, b + H * 0.72, W, H);
      [[0.2, 0.4, 1], [0.36, 0.32, 1.12], [0.54, 0.36, 1.05], [0.7, 0.44, 0.9], [0.83, 0.58, 0.62]].forEach(([u, v, s], i) => {
        g.fillStyle = i % 2 ? '#4c3c28' : '#6b5638'; g.beginPath(); g.ellipse(a + W * u, b + H * (v + 0.42 * s), W * 0.085 * s, H * 0.34 * s, 0, 0, PI * 2); g.fill();
        g.fillStyle = '#e0cda4'; g.beginPath(); g.arc(a + W * u, b + H * v, W * 0.042 * s, 0, PI * 2); g.fill();
        g.fillStyle = '#4c3c28'; g.beginPath(); g.arc(a + W * u, b + H * v - W * 0.014, W * 0.043 * s, PI, 0); g.fill();
      });
    } else {
      for (const [hi, col] of [[0.34, '#b3a07a'], [0.5, '#93805b'], [0.68, '#6f5f41']]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(a, b + H);
        for (let i = 0; i <= 12; i += 1) g.lineTo(a + (W * i) / 12, b + H * (hi + (what === 'street' ? 0.12 : 0.24) * (noise(i * 3 + hi * 40) - 0.5)));
        g.lineTo(a + W, b + H); g.fill();
      }
      if (what === 'street') {
        g.fillStyle = '#d9c9a4'; g.beginPath(); g.moveTo(a + W * 0.42, b + H * 0.6); g.lineTo(a + W * 0.56, b + H * 0.6); g.lineTo(a + W * 0.86, b + H); g.lineTo(a + W * 0.16, b + H); g.fill();
        g.fillStyle = '#5a4a30';
        for (let i = 0; i < 5; i += 1) { const s = 0.4 + i * 0.22; for (const e of [-1, 1]) { g.beginPath(); g.ellipse(a + W * (0.49 + e * (0.09 + i * 0.085)), b + H * (0.62 - s * 0.16), W * 0.03 * s, H * 0.3 * s, 0, 0, PI * 2); g.fill(); } }
      }
    }
    g.restore();
  },
  /* The board one plays nardi on. */
  nardi(g, c) {
    const { x, y, w, h } = c;
    g.fillStyle = '#4e2f1b'; g.fillRect(x, y, w, h);
    g.fillStyle = '#c79a5e'; g.fillRect(x + 8, y + 8, w / 2 - 12, h - 16); g.fillRect(x + w / 2 + 4, y + 8, w / 2 - 12, h - 16);
    const p = (w / 2 - 12) / 6;
    for (const side of [0, 1]) for (let i = 0; i < 6; i += 1) for (const top of [0, 1]) {
      const at = x + 8 + side * (w / 2 - 4) + i * p; g.fillStyle = (i + top) % 2 ? '#5a2f1c' : '#ecd9ae';
      g.beginPath(); g.moveTo(at, top ? y + 8 : y + h - 8); g.lineTo(at + p, top ? y + 8 : y + h - 8); g.lineTo(at + p / 2, y + h * (top ? 0.44 : 0.56)); g.fill();
    }
    for (const [i, top, n, col] of [[0, 1, 4, '#231a14'], [5, 0, 3, '#f4ecd8'], [8, 1, 3, '#f4ecd8'], [11, 0, 5, '#231a14'], [3, 0, 2, '#231a14'], [9, 0, 2, '#f4ecd8']]) {
      for (let k = 0; k < n; k += 1) { g.fillStyle = col; g.beginPath(); g.arc(x + 8 + (i > 5 ? w / 2 - 4 : 0) + ((i % 6) + 0.5) * p, top ? y + 8 + p * (0.45 + k * 0.8) : y + h - 8 - p * (0.45 + k * 0.8), p * 0.42, 0, PI * 2); g.fill(); }
    }
  },
  /* A rug from the hills: a border, and lozenges one inside another. */
  rug(g, c, spec, [ground, light, dark]) {
    const { x, y, w, h } = c;
    g.fillStyle = dark; g.fillRect(x, y, w, h);
    g.fillStyle = light; for (let i = 0; i < w; i += 14) { g.fillRect(x + i, y + 7, 7, 7); g.fillRect(x + i + 7, y + h - 14, 7, 7); }
    for (let i = 0; i < h; i += 14) { g.fillRect(x + 7, y + i, 7, 7); g.fillRect(x + w - 14, y + i + 7, 7, 7); }
    g.fillStyle = ground; g.fillRect(x + 22, y + 22, w - 44, h - 44);
    const n = 3;
    for (let i = 0; i < n; i += 1) {
      const [cx, cy] = [x + 22 + ((w - 44) * (i + 0.5)) / n, y + h / 2];
      [[1, dark], [0.76, light], [0.52, dark], [0.28, light]].forEach(([s, col]) => { g.fillStyle = col; g.beginPath(); g.moveTo(cx - s * (w - 44) / n / 2, cy); g.lineTo(cx, cy - s * (h - 52) / 2); g.lineTo(cx + s * (w - 44) / n / 2, cy); g.lineTo(cx, cy + s * (h - 52) / 2); g.fill(); });
    }
  },
  /* A cloth in squares. */
  checked(g, c, spec, [a, b]) {
    const { x, y, w, h } = c; const s = w / 8;
    g.fillStyle = a; g.fillRect(x, y, w, h); g.fillStyle = b; g.globalAlpha = 0.55;
    for (let i = 0; i < 8; i += 2) { g.fillRect(x + i * s, y, s, h); g.fillRect(x, y + i * s, w, s); }
    g.globalAlpha = 1;
  },
  /* What is printed on a sack, a tin or a box. */
  label(g, c, spec, [text, ground, ink]) {
    const { x, y, w, h } = c;
    g.fillStyle = ground; g.fillRect(x, y, w, h); g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(x + 7, y + 7, w - 14, h - 14);
    g.fillStyle = ink; write(g, text, x + w / 2, y + h / 2, h * 0.42, w - 30);
  },
  clock(g, c) {
    const { x, y, w, h } = c; const [cx, cy, r] = [x + w / 2, y + h / 2, w / 2];
    g.fillStyle = '#3a2a1c'; g.fillRect(x, y, w, h); g.fillStyle = '#f6f1e2'; g.beginPath(); g.arc(cx, cy, r * 0.88, 0, PI * 2); g.fill();
    g.fillStyle = '#2a211b'; for (let i = 0; i < 12; i += 1) { const t = (i / 12) * PI * 2; g.beginPath(); g.arc(cx + Math.sin(t) * r * 0.74, cy - Math.cos(t) * r * 0.74, i % 3 ? 2 : 4, 0, PI * 2); g.fill(); }
    g.strokeStyle = '#2a211b'; g.lineCap = 'round';
    for (const [t, l, k] of [[-0.9, 0.42, 6], [1.05, 0.62, 4]]) { g.lineWidth = k; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(t) * r * l, cy - Math.cos(t) * r * l); g.stroke(); }
  },
};
export const board = (title, sub, lines, ground, ink, soft) => ({ kind: 'board', w: 448, h: 288, arg: { title, sub, lines, ground, ink, soft } });
export const photo = (what) => ({ kind: 'photo', key: `photo:${what}`, w: 176, h: 128, arg: what });
export const label = (key, ...arg) => ({ kind: 'label', key, w: 128, h: 72, arg });

/* -------------------------------------------------------------------- */
/* Pieces that more than one of them has                                 */
/* -------------------------------------------------------------------- */

export function pieces(kit) {
  const { block, cylinder, solid, sw } = kit;
  const add = (g, colour) => kit.parts.atlas.push(paint(g, sw(colour)));
  const ball = (colour, r, x, y, z, [a, b, c] = [1, 1, 1], yaw = 0, fine = 1) => add(new THREE.IcosahedronGeometry(r, fine).scale(a, b, c).rotateY(yaw).translate(x, y, z), colour);
  /** A drum on its side, along x or along z. */
  const lying = (colour, r, long, x, y, z, along = 'x', seg = 10, bulge = 0) => {
    const g = new THREE.CylinderGeometry(r, r, long, seg, bulge ? 4 : 1);
    if (bulge) { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i += 1) { const k = 1 + bulge * (1 - (p.getY(i) / (long / 2)) ** 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } }
    if (along === 'z') g.rotateX(PI / 2); else g.rotateZ(PI / 2);
    add(g.translate(x, y, z), colour);
  };
  const ring = (colour, r, t, x, y, z, seg = 18) => add(new THREE.TorusGeometry(r, t, 5, seg).rotateX(PI / 2).translate(x, y, z), colour);
  const sign = (key, w, h, x, y, z, yaw = 0, edge = 'woodDark') => kit.parts.atlas.push(placed(labelledBox(w, h, 0.03, { front: kit.A.uv[key], back: sw(edge) }, sw(edge)), x, y, z, yaw));
  const top = (key, w, d, x, y, z, h = 0.012, edge = 'woodDark') => kit.parts.atlas.push(placed(topLabelled(w, h, d, kit.A.uv[key], sw(edge)), x, y + h / 2, z));
  const legs = (colour, [x0, x1], y, [z0, z1], t = 0.025) => { for (const x of [x0 + t + 0.02, x1 - t - 0.02]) for (const z of [z0 + t + 0.02, z1 - t - 0.02]) block(colour, [x - t, x + t], [0, y], [z - t, z + t]); };
  const stool = (x, z, colour = 'wood') => { cylinder(colour, 0.17, 0.17, 0.04, x, 0.43, z, 12); for (const [a, b] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) block(colour, [x + a - 0.015, x + a + 0.015], [0, 0.43], [z + b - 0.015, z + b + 0.015]); };
  /** A chair with its back to `side` of x: they sit looking the other way. */
  const chair = (x, z, side, colour = 'woodDark', seat = colour) => {
    block(seat, [x - 0.19, x + 0.19], [0.42, 0.46], [z - 0.19, z + 0.19]);
    for (const a of [-0.16, 0.16]) for (const b of [-0.16, 0.16]) block(colour, [x + a - 0.018, x + a + 0.018], [0, a * side > 0 ? 0.92 : 0.42], [z + b - 0.018, z + b + 0.018]);
    for (const y of [0.6, 0.78]) block(colour, [x + side * 0.16 - 0.012, x + side * 0.16 + 0.012], [y, y + 0.09], [z - 0.16, z + 0.16]);
  };
  const glass = (x, y, z, colour = 'glass') => cylinder(colour, 0.03, 0.022, 0.08, x, y, z, 8);
  const plate = (x, y, z, r = 0.12, colour = 'china') => cylinder(colour, r, r * 0.7, 0.014, x, y, z, 14);
  const jug = (x, y, z, s = 1, colour = 'clay') => { cylinder(colour, 0.055 * s, 0.075 * s, 0.13 * s, x, y, z, 10); cylinder(colour, 0.03 * s, 0.055 * s, 0.05 * s, x, y + 0.13 * s, z, 10); cylinder(colour, 0.042 * s, 0.03 * s, 0.035 * s, x, y + 0.18 * s, z, 10); add(new THREE.TorusGeometry(0.045 * s, 0.01 * s, 4, 10).translate(x + 0.07 * s, y + 0.11 * s, z), colour); };
  const bottle = (x, y, z, colour = 'bottle', s = 1) => { cylinder(colour, 0.036 * s, 0.036 * s, 0.17 * s, x, y, z, 8); cylinder(colour, 0.013 * s, 0.03 * s, 0.05 * s, x, y + 0.17 * s, z, 8); cylinder(colour, 0.013 * s, 0.013 * s, 0.05 * s, x, y + 0.22 * s, z, 6); };
  const jar = (x, y, z, contents, lid = 'brass', s = 1) => { cylinder(contents, 0.05 * s, 0.05 * s, 0.12 * s, x, y, z, 9); cylinder(lid, 0.053 * s, 0.053 * s, 0.025 * s, x, y + 0.12 * s, z, 9); };
  const plant = (x, y, z, s = 1, flower = null) => { cylinder('terracotta', 0.13 * s, 0.1 * s, 0.2 * s, x, y, z, 10); for (let k = 0; k < 9; k += 1) ball(k % 3 ? 'leaf' : 'herb', (0.09 + noise(k + x) * 0.04) * s, x + Math.cos(k * 2.4) * 0.12 * s, y + (0.3 + (k % 4) * 0.1) * s, z + Math.sin(k * 2.4) * 0.12 * s, [1, 1.3, 1]); if (flower) for (let k = 0; k < 5; k += 1) ball(flower, 0.035 * s, x + Math.cos(k * 1.3) * 0.16 * s, y + (0.42 + (k % 3) * 0.1) * s, z + Math.sin(k * 1.3) * 0.16 * s, undefined, 0, 0); };
  const sack = (x, z, r, contents, face = null) => { cylinder('sack', r * 1.05, r * 0.9, r * 1.7, x, 0, z, 12); ring('sack', r * 1.02, r * 0.13, x, r * 1.7, z, 12); cylinder(contents, r * 0.95, r * 0.95, 0.03, x, r * 1.7, z, 12); ball(contents, r * 0.85, x, r * 1.68, z, [1, 0.3, 1]); if (face) kit.parts.atlas.push(placed(labelledBox(r * 1.1, r * 0.62, 0.006, { front: kit.A.uv[face], back: sw('sack') }, sw('sack')), x, r * 0.95, z + r * 1.01)); };
  /** A lamp on a cord: a bulb that hides nothing, and a tin hat on it if it wants one. */
  const lamps = [];
  const lamp = (x, y, z, hat = null) => {
    block('cord', [x - 0.006, x + 0.006], [y + 0.08, 2.68], [z - 0.006, z + 0.006]);
    if (hat) cylinder(hat, 0.03, 0.17, 0.11, x, y + 0.02, z, 12, true);
    kit.bulb(x, y, z, 0.055); lamps.push([x, y - 0.1, z]);
  };
  /** A wall of shelves, from the floor to `h`: its boards, for things to be put on. */
  const shelves = (id, [x0, x1], [z0, z1], ys, { colour = 'wood', h = 2.2, posts = 2, facing = 'z' } = {}) => {
    block(colour, facing === 'z' ? [x0, x1] : facing === 'x' ? [x0, x0 + 0.02] : [x1 - 0.02, x1], [0.06, h], facing === 'z' ? [z0, z0 + 0.02] : [z0, z1]);
    for (const y of ys) block(colour, [x0, x1], [y - 0.03, y], [z0, z1]);
    block(colour, [x0 - 0.02, x1 + 0.02], [h, h + 0.04], [z0 - 0.01, z1 + 0.02]);
    for (let i = 0; i <= posts; i += 1) { const k = i / posts; if (facing === 'z') { const x = x0 + (x1 - x0) * k; block(colour, [x - 0.02, x + 0.02], [0, h], [z0, z1]); } else { const z = z0 + (z1 - z0) * k; block(colour, [x0, x1], [0, h], [z - 0.02, z + 0.02]); } }
    solid(id, [x0, x1], [z0, z1], h);
  };
  /** Things in packets and tins, side by side along x or z, no two of them alike. */
  const packed = ([a, b], y, c, along, seed, colours, most = 0.24) => {
    let at = a; let k = seed;
    while (at < b - 0.05) {
      const w = 0.07 + noise(k) * 0.08; const h = 0.1 + noise(k + 0.4) * (most - 0.1); const d = 0.05 + noise(k + 0.7) * 0.05; const colour = colours[Math.floor(noise(k * 1.7) * colours.length)];
      if (at + w > b) break;
      if (noise(k * 2.3) > 0.55) cylinder(colour, w / 2, w / 2, h, along === 'x' ? at + w / 2 : c, y, along === 'x' ? c : at + w / 2, 9);
      else if (along === 'x') block(colour, [at, at + w], [y, y + h], [c - d, c + d]); else block(colour, [c - d, c + d], [y, y + h], [at, at + w]);
      at += w + 0.015 + (noise(k + 3) > 0.86 ? 0.1 : 0); k += 1;
    }
  };
  const till = (x, y, z) => { block('iron', [x - 0.16, x + 0.16], [y, y + 0.1], [z - 0.15, z + 0.15]); block('steelDark', [x - 0.14, x + 0.14], [y + 0.1, y + 0.22], [z - 0.14, z + 0.02]); block('mint', [x - 0.09, x + 0.09], [y + 0.14, y + 0.2], [z + 0.02, z + 0.03]); for (let i = 0; i < 6; i += 1) block('cream', [x - 0.11 + (i % 3) * 0.08, x - 0.05 + (i % 3) * 0.08], [y + 0.1, y + 0.112], [z + 0.045 + Math.floor(i / 3) * 0.05, z + 0.08 + Math.floor(i / 3) * 0.05]); };
  /** What keeps whoever is not from here on this side of the counter. */
  const gate = ([x0, x1], z, colour) => { block(colour, [x0, x1], [0.12, 0.86], [z - 0.02, z + 0.02]); block('wood', [x0, x1], [0.86, 0.9], [z - 0.05, z + 0.05]); };
  return { add, ball, lying, ring, sign, top, legs, stool, chair, glass, plate, jug, bottle, jar, plant, sack, lamp, lamps, shelves, packed, till, gate, block, cylinder, solid };
}
