/* khonirooms.js — the insides of the shops along Khoni's main road.
 *
 * Each is put together by interiors.js as Farm City's are, in the same frame: x along
 * the front, z nought at the face of the wall and less the further in one goes. What is
 * here is what makes it that shop and no other: what its walls and floor are of, where
 * everything stands, who is behind the counter, and who is sitting there.
 *
 * The side walls are the house's own. The back one is not always: a baker has a store
 * behind the shop, and nobody is shown round it.
 *
 * Fetched when somebody first comes up to a door here, and not before.
 */
import * as THREE from 'three';
import { labelledBox, paint, placed } from './signs.js';
import { ROOM, hello, noise, topLabelled } from './interiors.js';

const { PI } = Math;
const SERIF = 'Georgia, "Times New Roman", "DejaVu Serif", serif';
const SANS = '"Helvetica Neue", Helvetica, Arial, "DejaVu Sans", sans-serif';
const FRONT = -ROOM.wall;

/* -------------------------------------------------------------------- */
/* What it is made of                                                    */
/* -------------------------------------------------------------------- */

const COLOURS = {
  clay: '#a8623c', clayDark: '#7c4327', clayPale: '#c98a5e', lime: '#efe9dc', dough: '#f3e6c8', gold: '#cf8a35', goldDark: '#a5672a',
  cheese: '#f7e7a6', cheeseDark: '#e8c867', yolk: '#f2a31c', copper: '#b8683a', copperDark: '#8a4a28', sand: '#d9b77e',
  tileWhite: '#eef1ef', tileBlue: '#4d7f9b', tileRed: '#a83a34', checkRed: '#c4473c', olive: '#5e6b3a', green: '#2f5c52', greenDark: '#1f4038',
  velvet: '#8d3a4e', rose: '#e9b9bd', roseDark: '#c47f88', ribbon: '#b8324a', mint: '#a9d4c2', sky: '#8fb9d4', walnutBrown: '#5a3a26',
  meat: '#b5534a', meatPale: '#d98d80', sausage: '#8f3a2e', smoked: '#6b2f24', fat: '#f0dcc8', ember: '#ff7a2a', steelDark: '#5f666b',
  grape: '#4a2348', grapeGreen: '#a9b552', stoneDark: '#7d776c', horn: '#3a2a20', wax: '#7a3b1c', waxDark: '#4e2413', amber: '#c9771f',
  tin: '#b9bfc4', torchRed: '#c8302b', yellow: '#efc23a', teal: '#2f8a82', plum: '#6d3a5e', paper: '#e9dcc0', black: '#1a1716', keys: '#f6f3ea',
};

const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const WALL = [256, 576];
const up = (h) => WALL[1] - (h / ROOM.height) * WALL[1];

/** Limewash, a little uneven, with a darker foot to it where the broom goes. */
function limewash({ wall, foot }) {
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
function tiledWall({ wall, tile, line, to = 1.5, across = 8 }) {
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
function brickWall({ brick, mortar }) {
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
function clayFloor(a, b) {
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
function flags(light, dark) {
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

const write = (g, text, x, y, size, room, { family = SANS, weight = 'bold', align = 'center' } = {}) => {
  g.textAlign = align; g.textBaseline = 'middle';
  let s = size;
  do { g.font = `${weight} ${s}px ${family}`; s -= 1; } while (s > 8 && g.measureText(text).width > room);
  g.fillText(text, x, y);
};
const DRAWN = {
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
const board = (title, sub, lines, ground, ink, soft) => ({ kind: 'board', w: 448, h: 288, arg: { title, sub, lines, ground, ink, soft } });
const photo = (what) => ({ kind: 'photo', key: `photo:${what}`, w: 176, h: 128, arg: what });
const label = (key, ...arg) => ({ kind: 'label', key, w: 128, h: 72, arg });

/* -------------------------------------------------------------------- */
/* Pieces that more than one of them has                                 */
/* -------------------------------------------------------------------- */

function pieces(kit) {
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
/** A loaf of the bread that is baked here: long, and drawn out to a point at both ends. */
const shoti = (p, x, y, z, yaw = 0, dark = false, s = 1) => { p.ball(dark ? 'goldDark' : 'gold', 0.07 * s, x, y + 0.035 * s, z, [2.9, 0.5, 0.95], yaw); p.ball(dark ? 'gold' : 'dough', 0.045 * s, x, y + 0.055 * s, z, [2.2, 0.35, 0.6], yaw, 0); };

/* -------------------------------------------------------------------- */
/* The bread oven                                                        */
/* -------------------------------------------------------------------- */

/* A room built round a hole. The oven is a clay jar as tall as the baker, sunk to
   its shoulders, with a fire on the bottom of it; the dough is slapped on to the wall
   of it and hangs there until it is bread. From above one can see in. */
function bread(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;

  // The oven, with what is baking in it, and the fire.
  const [ox, oz] = [-2.95, -4.1];
  cylinder('lime', 0.98, 1.1, 0.82, ox, 0, oz, 22, true);
  cylinder('clay', 0.7, 0.56, 0.86, ox, 0.02, oz, 22, true);
  kit.parts.atlas.push(paint(new THREE.RingGeometry(0.69, 0.99, 24).rotateX(-PI / 2), kit.sw('clayPale')).translate(ox, 0.825, oz));
  p.ring('clayDark', 0.71, 0.05, ox, 0.85, oz, 24);
  kit.parts.glow.push(new THREE.CircleGeometry(0.5, 16).rotateX(-PI / 2).toNonIndexed().translate(ox, 0.06, oz));
  for (let i = 0; i < 9; i += 1) p.ball(i % 2 ? 'ember' : 'soot', 0.075, ox + Math.cos(i * 2.4) * 0.09 * (i % 5), 0.09, oz + Math.sin(i * 2.4) * 0.09 * (i % 5), [1.3, 0.6, 1], i, 0);
  for (let i = 0; i < 9; i += 1) {
    const t = (i / 9) * PI * 2 + 0.2; const r = 0.6;
    p.add(new THREE.IcosahedronGeometry(0.075, 1).scale(2.1, 1, 0.45).rotateZ(PI / 2 - 0.25).rotateY(-t + PI / 2).translate(ox + Math.cos(t) * r, 0.55, oz + Math.sin(t) * r), i % 4 === 1 ? 'dough' : i % 3 ? 'gold' : 'goldDark');
  }
  // What he works with: the cushion, the hook and the water, and a winter's worth of vine wood.
  p.ball('linen', 0.17, ox + 1.12, 0.92, oz + 0.35, [1.5, 0.4, 0.9], 0.5);
  block('woodDark', [ox + 0.98, ox + 1.32], [0, 0.86], [oz + 0.14, oz + 0.56]);
  p.add(new THREE.CylinderGeometry(0.014, 0.014, 1.7, 6).rotateX(-0.16).translate(ox + 1.0, 0.86, back + 0.2), 'iron');
  p.add(new THREE.CylinderGeometry(0.014, 0.014, 1.5, 6).rotateX(-0.16).rotateZ(0.05).translate(ox + 1.18, 0.76, back + 0.2), 'wood');
  cylinder('galv', 0.19, 0.15, 0.24, minX + 0.4, 0, -3.35, 12, true); cylinder('sky', 0.17, 0.17, 0.01, minX + 0.4, 0.19, -3.35, 12);
  for (let r = 0; r < 4; r += 1) for (let k = 0; k < 7 - r; k += 1) p.lying(['wood', 'woodDark', 'crateDark'][(r * 3 + k) % 3], 0.055 + noise(r * 7 + k) * 0.02, 0.5, minX + 0.28, 0.07 + r * 0.11, back + 0.2 + r * 0.06 + k * 0.125, 'x', 7);

  // The table where it is kneaded, and laid out under a cloth.
  const [tx, tz] = [[minX + 0.05, -1.95], [-2.85, -2.2]];
  block('woodLight', tx, [0.8, 0.86], tz); p.legs('wood', tx, 0.8, tz, 0.04); block('wood', [tx[0] + 0.1, tx[1] - 0.1], [0.2, 0.24], [tz[0] + 0.06, tz[1] - 0.06]);
  block('flour', [-3.6, -2.5], [0.86, 0.864], [-2.78, -2.28]);
  for (let i = 0; i < 12; i += 1) p.ball('dough', 0.07, -4.3 + (i % 6) * 0.17, 0.9, -2.7 + Math.floor(i / 6) * 0.2, [1, 0.62, 1], i);
  for (let i = 0; i < 4; i += 1) p.ball('dough', 0.07, -3.35 + i * 0.26, 0.885, -2.62, [2.7, 0.35, 1], PI / 2);
  p.lying('woodLight', 0.03, 0.5, -3.0, 0.9, -2.38); block('steelDark', [-2.3, -2.12], [0.86, 0.94], [-2.7, -2.68]);
  // Counter, with a cloth on it, and what has just come out.
  const [cx, cz] = [[-1.95, 2.95], [-2.95, -2.35]];
  block('woodLight', cx, [0, 0.86], [cz[0] + 0.05, cz[1] - 0.05]); block('wood', [cx[0] - 0.02, cx[1] + 0.03], [0.86, 0.91], cz);
  for (let x = cx[0] + 0.1; x < cx[1] - 0.4; x += 0.7) block('crate', [x, x + 0.6], [0.12, 0.76], [cz[1] - 0.06, cz[1] - 0.04]);
  block('linen', [-1.6, 0.75], [0.91, 0.918], [cz[0] + 0.06, cz[1] - 0.04]); block('checkRed', [-1.6, 0.75], [0.918, 0.92], [cz[1] - 0.1, cz[1] - 0.07]);
  for (let i = 0; i < 9; i += 1) shoti(p, -1.4 + (i % 5) * 0.46, 0.92 + (i > 4 ? 0.06 : 0), -2.72 + (i % 2) * 0.09, 0.2 + noise(i) * 0.5, i % 3 === 0);
  // Round ones with beans in, on a board; the scale and the tin the money goes in.
  block('crateDark', [1.0, 1.95], [0.91, 0.93], [cz[0] + 0.1, cz[1] - 0.08]);
  for (let i = 0; i < 3; i += 1) for (let k = 0; k < 3 - i; k += 1) { cylinder('gold', 0.135, 0.14, 0.035, 1.18 + i * 0.29, 0.93 + k * 0.036, -2.66 + (i % 2) * 0.06, 14); cylinder('goldDark', 0.06, 0.06, 0.004, 1.18 + i * 0.29, 0.964 + k * 0.036, -2.66 + (i % 2) * 0.06, 9); }
  p.till(2.55, 0.91, -2.68);
  p.gate([cx[1], maxX - 0.4], -2.62, 'crate');
  solid('kneading-table', tx, tz, 0.9); solid('counter', [cx[0], maxX - 0.4], cz, 1.0); solid('behind-counter', [minX, maxX], [back, -2.95], 1.2);

  // The racks on the back wall, with it standing in rows, and one by the door.
  for (const y of [0.95, 1.38, 1.81]) {
    p.add(new THREE.BoxGeometry(4.5, 0.03, 0.34).rotateX(0.3).translate(1.55, y, back + 0.2), 'wood'); block('woodDark', [-0.7, 3.8], [y - 0.03, y + 0.05], [back + 0.35, back + 0.37]);
    for (let i = 0; i < 16; i += 1) p.add(new THREE.IcosahedronGeometry(0.07, 1).scale(0.9, 2.5, 0.5).rotateX(-0.35).rotateZ((noise(i + y * 9) - 0.5) * 0.3).translate(-0.55 + i * 0.28, y + 0.17, back + 0.2), (i + Math.round(y * 10)) % 4 ? 'gold' : 'goldDark');
  }
  for (const x of [-0.72, 1.55, 3.82]) block('woodDark', [x - 0.03, x + 0.03], [0, 2.15], [back, back + 0.3]);
  for (const y of [0.4, 0.75, 1.1]) { block('wood', [maxX - 0.36, maxX], [y - 0.025, y], [-2.3, -1.25]); for (let i = 0; i < 3; i += 1) shoti(p, maxX - 0.18, y, -2.12 + i * 0.33, 0.1, (i + Math.round(y * 9)) % 3 === 0); }
  for (const z of [-2.3, -1.25]) block('woodDark', [maxX - 0.36, maxX], [0, 1.4], [z - 0.02, z + 0.02]);
  solid('bread-rack', [maxX - 0.38, maxX], [-2.35, -1.2], 1.4);

  // Where one waits: a bench under the window, and flour to lean against.
  block('wood', [-3.3, -1.0], [0.42, 0.47], [-0.72, -0.34]); for (const x of [-3.1, -1.2]) block('woodDark', [x - 0.04, x + 0.04], [0, 0.42], [-0.68, -0.38]);
  solid('bench', [-3.3, -1.0], [-0.74, FRONT], 0.5);
  for (const [x, z, r] of [[-4.2, -0.55, 0.25], [-3.72, -0.48, 0.22], [-4.18, -1.08, 0.23]]) p.sack(x, z, r, 'flour', 'flour');
  solid('flour', [minX, -3.48], [-1.34, FRONT], 0.6);
  p.sign('board', 1.3, 0.84, -1.75, 1.75, back + 0.03); p.sign('photo:family', 0.5, 0.36, minX + 0.03, 1.7, -2.0, PI / 2); p.sign('clock', 0.34, 0.34, 4.18, 1.95, back + 0.03);
  p.lamp(0.6, 2.2, -2.5, 'galv'); p.lamp(-2.6, 2.2, -2.7, 'galv'); p.lamp(3.4, 2.2, -1.3);
  return {
    keeper: { x: 0.4, z: -3.55, figure: 'male', who: { figure: 'zaza', tall: 1.74, build: 1.14 }, look: { shirt: 0xf2eee2, apron: 0xd9cdb4, trousers: 0x4a4a4e, hair: 0x2c211a, beard: true } },
    lamps: [...p.lamps, [ox, 1.0, oz]], lampPower: 0.9, counter: { x: 0.4, z: -1.85 }, counterZone: { x: [-1.8, 2.8], z: [-2.35, -1.55] },
    greeting: (hour) => `🥖 “${hello(hour)}! Stand where you like, it’s warm everywhere. The next lot comes off the wall in four minutes.”`,
  };
}

/* -------------------------------------------------------------------- */
/* Khachapuri                                                            */
/* -------------------------------------------------------------------- */

function khachapuri(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  const round = (x, y, z, r = 0.15) => { cylinder('gold', r, r * 1.03, 0.035, x, y, z, 16); cylinder('cheese', r * 0.86, r * 0.86, 0.008, x, y + 0.034, z, 14); for (let k = 0; k < 4; k += 1) p.ball('goldDark', 0.022, x + Math.cos(k * 1.9) * r * 0.5, y + 0.04, z + Math.sin(k * 1.9) * r * 0.5, [1, 0.25, 1], k, 0); };
  const boat = (x, y, z, yaw = 0, egg = true) => { p.ball('gold', 0.1, x, y + 0.035, z, [2.1, 0.5, 1.05], yaw); p.ball('cheese', 0.075, x, y + 0.062, z, [1.7, 0.4, 0.85], yaw); if (egg) p.ball('yolk', 0.034, x, y + 0.092, z, [1, 0.55, 1]); };

  // The oven, in the corner, of brick and with its mouth open.
  block('brick', [2.35, maxX], [0, 1.55], [back, -4.55]); block('brickDark', [2.3, maxX], [1.55, 1.63], [back, -4.5]);
  block('brick', [3.05, 3.75], [1.63, 2.68], [back, back + 0.55]);
  block('soot', [2.95, 3.95], [0.82, 1.24], [-4.56, -4.535]); kit.glowBox([3.02, 3.88], [0.84, 0.98], [-4.55, -4.525]); block('stone', [2.75, 4.15], [0.74, 0.82], [-4.56, -4.36]);
  for (let i = 0; i < 7; i += 1) { const t = (i / 6) * PI; p.add(new THREE.BoxGeometry(0.13, 0.17, 0.05).rotateZ(t - PI / 2).translate(3.45 - Math.cos(t) * 0.56, 1.2 + Math.sin(t) * 0.2, -4.53), 'brickDark'); }
  p.add(new THREE.CylinderGeometry(0.014, 0.014, 1.5, 6).rotateX(0.5).translate(2.2, 0.95, -4.95), 'woodLight'); p.add(new THREE.BoxGeometry(0.3, 0.02, 0.36).rotateX(0.5).translate(2.2, 1.62, -4.58), 'woodLight');
  // Where they are made: dough, a bowl of cheese, a tray of eggs.
  block('woodLight', [-1.3, 2.05], [0.82, 0.88], [back, back + 0.62]); block('cream', [-1.28, 2.03], [0, 0.82], [back, back + 0.58]);
  for (let i = 0; i < 5; i += 1) p.ball('dough', 0.08, -1.05 + i * 0.2, 0.92, back + 0.3, [1, 0.6, 1], i);
  cylinder('galv', 0.2, 0.13, 0.14, 0.3, 0.88, back + 0.32, 14); p.ball('cheese', 0.17, 0.3, 1.0, back + 0.32, [1, 0.42, 1]);
  for (let i = 0; i < 12; i += 1) p.ball(i % 4 ? 'cream' : 'clayPale', 0.034, 0.75 + (i % 4) * 0.08, 0.92, back + 0.2 + Math.floor(i / 4) * 0.09, [1, 1.2, 1], 0, 0);
  for (let i = 0; i < 4; i += 1) { cylinder('cheeseDark', 0.13, 0.14, 0.09, 1.55, 0.88 + i * 0.092, back + 0.32, 16); cylinder('cheese', 0.125, 0.125, 0.002, 1.55, 0.971 + i * 0.092, back + 0.32, 16); }

  // The counter, and what is ready on it.
  const [cx, cz] = [[-1.7, 3.9], [-3.95, -3.35]];
  block('tileBlue', cx, [0, 0.88], [cz[0] + 0.04, cz[1] - 0.04]); for (let i = 0; i < 9; i += 1) block('tileWhite', [cx[0] + 0.06 + i * 0.62, cx[0] + 0.6 + i * 0.62], [0.14, 0.76], [cz[1] - 0.05, cz[1] - 0.03]);
  block('marble', [cx[0] - 0.02, cx[1]], [0.88, 0.92], cz);
  block('woodLight', [-1.45, 0.2], [0.92, 0.94], [cz[0] + 0.08, cz[1] - 0.08]); for (let i = 0; i < 4; i += 1) round(-1.24 + i * 0.4, 0.94, -3.62 - (i % 2) * 0.06, 0.17);
  block('crateDark', [0.4, 1.95], [0.92, 0.94], [cz[0] + 0.08, cz[1] - 0.08]); for (let i = 0; i < 4; i += 1) boat(0.62 + i * 0.37, 0.94, -3.65, 1.25, i !== 2);
  for (let i = 0; i < 5; i += 1) p.plate(2.35, 0.92 + i * 0.016, -3.65, 0.14); p.till(3.5, 0.92, -3.68); p.jar(2.75, 0.92, -3.6, 'tomato'); p.jar(2.9, 0.92, -3.72, 'olive');
  p.gate([cx[1], maxX], -3.6, 'tileWhite'); block('tileWhite', [cx[0] - 0.06, cx[0]], [0, 1.25], [back, cz[1]]); block('wood', [cx[0] - 0.09, cx[0] + 0.03], [1.25, 1.29], [back, cz[1] + 0.02]);
  solid('counter', [cx[0] - 0.08, maxX], cz, 1.1); solid('behind-counter', [cx[0] - 0.08, maxX], [back, cz[0]], 1.6);

  // Tables with a checked cloth, and what somebody has left on them.
  const seats = [];
  [[0.55, -1.45], [3.15, -1.5], [-3.3, -4.35]].forEach(([x, z], i) => {
    p.legs('wood', [x - 0.42, x + 0.42], 0.7, [z - 0.34, z + 0.34], 0.03); p.top('checked', 0.92, 0.76, x, 0.7, z, 0.03, 'checkRed');
    for (const s of [-1, 1]) { p.chair(x + s * 0.68, z, s, 'wood', 'woodLight'); seats.push([x + s * 0.68, z, s]); }
    p.plate(x - 0.14, 0.73, z + 0.03, 0.17); if (i === 1) round(x - 0.14, 0.745, z + 0.03); else boat(x - 0.14, 0.745, z + 0.03, 0.4);
    p.glass(x + 0.2, 0.73, z - 0.16, 'glass'); p.glass(x + 0.1, 0.73, z + 0.22, 'amber'); p.jug(x + 0.3, 0.73, z + 0.12, 0.9, i === 1 ? 'clay' : 'chinaBlue');
    solid(`table-${i + 1}`, [x - 0.9, x + 0.9], [z - 0.4, z + 0.4], 0.9);
  });
  p.sign('board', 1.45, 0.94, 0.4, 1.78, back + 0.03); p.sign('photo:hills', 0.58, 0.42, minX + 0.03, 1.75, -4.35, PI / 2); p.sign('photo:street', 0.58, 0.42, minX + 0.03, 1.75, -2.4, PI / 2); p.sign('clock', 0.36, 0.36, -2.9, 1.95, back + 0.03);
  p.plant(maxX - 0.32, 0, -0.5, 1.3, 'berry'); solid('plant', [maxX - 0.55, maxX], [-0.75, FRONT], 1);
  p.plant(minX + 0.3, 0, -2.9, 1.1); solid('plant-2', [minX, minX + 0.5], [-3.12, -2.68], 1);
  p.lamp(0.5, 2.15, -1.9, 'tileRed'); p.lamp(3.1, 2.15, -1.9, 'tileRed'); p.lamp(-2.9, 2.15, -3.4, 'tileRed');
  return {
    keeper: { x: 0.9, z: -4.5, figure: 'female', who: { figure: 'nana', tall: 1.6, build: 1.16 }, look: { shirt: 0xc4473c, apron: 0xf4efe2, trousers: 0x3a3a44, hair: 0x3a2a20 } },
    guests: [
      { at: seats[0], sort: 'man', style: { figure: 'gio', top: '#3f5f7a', bottom: '#3a3a3e', hair: '#2a211b' }, from: 9, to: 21.5 },
      { at: seats[2], sort: 'papa', style: { figure: 'papa', top: '#6b6250', bottom: '#4a443a', hair: '#cfcac0' }, from: 10, to: 15 },
      { at: seats[3], sort: 'bebia', style: { figure: 'bebia', top: '#5a3a4e', bottom: '#33303a', hair: '#bdb8b0' }, from: 10, to: 15 },
      { at: seats[4], sort: 'woman', style: { figure: 'eka', top: '#b8763a', bottom: '#4a5568', hair: '#5a3a22' }, from: 17, to: 23 },
    ],
    lamps: [...p.lamps, [3.4, 1.3, -4.1]], lampPower: 0.85, counter: { x: 0.9, z: -2.85 }, counterZone: { x: [-1.6, 3.8], z: [-3.35, -2.5] },
    greeting: (hour) => `🧀 “${hello(hour)}! With an egg or without? Think it over sitting down, it’s ten minutes either way.”`,
  };
}

/* -------------------------------------------------------------------- */
/* The café                                                              */
/* -------------------------------------------------------------------- */

function cafe(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  const cup = (x, y, z, colour = 'china') => { p.plate(x, y, z, 0.055, colour); cylinder(colour, 0.032, 0.024, 0.045, x, y + 0.012, z, 9); cylinder('espresso', 0.027, 0.027, 0.002, x, y + 0.054, z, 8); };

  // The counter; and at the end of it a tray of hot sand, which is how it is made here.
  const [cx, cz] = [[0.35, maxX], [-4.55, -3.95]];
  block('green', cx, [0, 0.96], [cz[0] + 0.05, cz[1] - 0.05]); for (let x = cx[0] + 0.12; x < cx[1] - 0.4; x += 0.66) { block('greenDark', [x, x + 0.54], [0.18, 0.84], [cz[1] - 0.06, cz[1] - 0.04]); block('green', [x + 0.05, x + 0.49], [0.23, 0.79], [cz[1] - 0.05, cz[1] - 0.03]); }
  block('walnutBrown', [cx[0] - 0.04, cx[1]], [0.96, 1.01], cz); block('brass', [cx[0], cx[1]], [0.14, 0.17], [cz[1] + 0.02, cz[1] + 0.05]);
  block('copper', [0.55, 1.35], [1.01, 1.11], [cz[0] + 0.1, cz[1] - 0.08]); block('sand', [0.59, 1.31], [1.11, 1.115], [cz[0] + 0.14, cz[1] - 0.12]);
  for (const [x, z] of [[0.74, -4.32], [0.98, -4.2], [1.18, -4.34]]) { cylinder('copperDark', 0.034, 0.055, 0.09, x, 1.1, z, 10); cylinder('espresso', 0.03, 0.03, 0.003, x, 1.187, z, 9); p.add(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 5).rotateZ(PI / 2 - 0.35).translate(x + 0.13, 1.21, z), 'brass'); }
  for (let i = 0; i < 5; i += 1) cup(1.62 + i * 0.13, 1.01, -4.12 - (i % 2) * 0.12, i % 3 ? 'china' : 'chinaBlue');
  // Under the glass, what there is with it.
  cylinder('china', 0.17, 0.1, 0.05, 2.62, 1.01, -4.25, 16); cylinder('chocolate', 0.13, 0.13, 0.08, 2.62, 1.06, -4.25, 16); cylinder('cream', 0.132, 0.132, 0.012, 2.62, 1.14, -4.25, 16);
  kit.parts.glass.push(new THREE.SphereGeometry(0.17, 12, 6, 0, PI * 2, 0, PI / 2).toNonIndexed().translate(2.62, 1.07, -4.25)); p.ball('brass', 0.02, 2.62, 1.26, -4.25);
  for (let i = 0; i < 4; i += 1) p.bottle(2.98 + i * 0.1, 1.01, -4.32, i % 2 ? 'appleGreen' : 'grapeGreen', 0.95); p.till(3.52, 1.01, -4.25);
  block('greenDark', [cx[0] - 0.05, cx[0] + 0.01], [0, 1.0], [back, cz[1]]);
  solid('counter', cx, cz, 1.1); solid('behind-counter', [cx[0] - 0.05, maxX], [back, cz[0]], 1.2);
  // Behind it: tins of coffee, cups on hooks, jars of what the grandmothers made.
  for (const y of [1.25, 1.62, 1.99]) { block('walnutBrown', [0.6, maxX - 0.1], [y - 0.03, y], [back, back + 0.24]); }
  p.packed([0.7, 2.0], 1.25, back + 0.12, 'x', 3, ['copper', 'greenDark', 'velvet', 'brass'], 0.22); for (let i = 0; i < 9; i += 1) p.jar(2.15 + i * 0.16, 1.25, back + 0.12, ['berry', 'amber', 'grape', 'yolk', 'tomato'][i % 5], 'checkRed');
  for (let i = 0; i < 11; i += 1) cup(0.8 + i * 0.27, 1.62, back + 0.12, i % 4 ? 'china' : 'chinaBlue'); for (let i = 0; i < 12; i += 1) p.bottle(0.8 + i * 0.24, 1.99, back + 0.12, ['bottle', 'amber', 'appleGreen', 'berry'][i % 4], 1.05);

  // The piano that nobody has tuned, against the wall, with what is always on a piano.
  const pz = [-4.55, -3.05];
  block('walnutBrown', [minX, minX + 0.42], [0, 1.2], pz); block('walnutBrown', [minX + 0.42, minX + 0.66], [0.66, 0.74], pz); block('keys', [minX + 0.44, minX + 0.63], [0.74, 0.765], [pz[0] + 0.1, pz[1] - 0.1]);
  for (let i = 0; i < 18; i += 1) if (![2, 6, 9, 13, 16].includes(i)) block('black', [minX + 0.44, minX + 0.55], [0.765, 0.785], [pz[0] + 0.14 + i * 0.07, pz[0] + 0.175 + i * 0.07]);
  for (const z of [pz[0] + 0.05, pz[1] - 0.05]) block('walnutBrown', [minX + 0.56, minX + 0.64], [0, 0.66], [z - 0.04, z + 0.04]);
  block('paper', [minX + 0.42, minX + 0.44], [0.86, 1.1], [-4.0, -3.62]); p.plant(minX + 0.2, 1.2, pz[0] + 0.25, 0.7); p.jug(minX + 0.2, 1.2, pz[1] - 0.25, 1, 'chinaBlue'); p.stool(minX + 0.98, -3.8, 'walnutBrown');
  solid('piano', [minX, minX + 1.16], pz, 1.2);
  // The sofa at the back, and the board on the low table in front of it.
  block('velvet', [-2.95, -0.35], [0.12, 0.44], [back + 0.05, back + 0.8]); block('velvet', [-2.95, -0.35], [0.44, 0.92], [back + 0.05, back + 0.26]);
  for (const x of [-2.95, -0.5]) block('velvet', [x, x + 0.15], [0.12, 0.62], [back + 0.05, back + 0.8]); for (let i = 0; i < 2; i += 1) block('roseDark', [-2.76 + i * 1.14, -1.66 + i * 1.14], [0.44, 0.5], [back + 0.27, back + 0.78]);
  p.ball('sand', 0.15, -2.6, 0.64, back + 0.36, [1.1, 1, 0.5], 0.4); p.ball('green', 0.15, -0.75, 0.64, back + 0.36, [1.1, 1, 0.5], -0.4);
  p.top('rug', 2.5, 1.5, -1.6, 0.002, -4.35, 0.012, 'velvet');
  p.legs('walnutBrown', [-2.1, -1.1], 0.4, [-4.75, -4.15], 0.03); block('walnutBrown', [-2.12, -1.08], [0.4, 0.44], [-4.77, -4.13]); p.top('nardi', 0.62, 0.46, -1.68, 0.44, -4.45, 0.03, 'walnutBrown'); cup(-1.22, 0.44, -4.62); cup(-1.24, 0.44, -4.28, 'chinaBlue');
  block('cream', [-1.72, -1.7], [0.47, 0.49], [-4.5, -4.48]); block('cream', [-1.6, -1.58], [0.47, 0.49], [-4.4, -4.38]);
  solid('sofa', [-2.95, -0.35], [back, back + 0.82], 0.9); solid('nardi', [-2.12, -1.08], [-4.77, -4.13], 0.5);

  // Little round tables in the window, and one by the books.
  const seats = [];
  [[-0.75, -1.35], [1.55, -1.4], [1.3, -2.85]].forEach(([x, z], i) => {
    cylinder('iron', 0.19, 0.21, 0.03, x, 0, z, 12); cylinder('iron', 0.026, 0.026, 0.68, x, 0.03, z, 7); cylinder('marble', 0.34, 0.34, 0.03, x, 0.71, z, 20); p.ring('brass', 0.34, 0.012, x, 0.725, z, 20);
    for (const s of [-1, 1]) { p.chair(x + s * 0.6, z, s, 'black', 'walnutBrown'); seats.push([x + s * 0.6, z, s]); cup(x + s * 0.17, 0.74, z + 0.08 * s, i ? 'china' : 'chinaBlue'); }
    cylinder('glass', 0.022, 0.03, 0.09, x, 0.74, z - 0.16, 8); p.ball(['berry', 'yolk', 'rose'][i], 0.034, x, 0.87, z - 0.16, undefined, 0, 0); p.ball('leaf', 0.028, x + 0.03, 0.84, z - 0.15, undefined, 0, 0);
    solid(`table-${i + 1}`, [x - 0.8, x + 0.8], [z - 0.36, z + 0.36], 0.9);
  });
  p.shelves('books', [maxX - 0.32, maxX], [-3.3, -1.75], [0.35, 0.72, 1.09, 1.46], { colour: 'walnutBrown', h: 1.86, posts: 1, facing: '-x' });
  for (const y of [0.35, 0.72, 1.09, 1.46]) for (let k = 0, z = -3.24; z < -1.84; k += 1) { const w = 0.03 + noise(k + y * 13) * 0.035; block(['velvet', 'greenDark', 'chinaBlue', 'goldDark', 'paper', 'plum'][Math.floor(noise(k * 3 + y) * 6)], [maxX - 0.26, maxX - 0.05], [y, y + 0.2 + noise(k + y) * 0.09], [z, z + w]); z += w + 0.004 + (noise(k * 7 + y) > 0.9 ? 0.09 : 0); }
  p.plant(maxX - 0.3, 0, -0.55, 1.6); solid('plant', [maxX - 0.56, maxX], [-0.85, FRONT], 1.2);
  p.sign('board', 1.2, 0.78, -1.65, 1.85, back + 0.03); p.sign('photo:street', 0.62, 0.45, minX + 0.03, 1.85, -4.15, PI / 2); p.sign('photo:family', 0.5, 0.36, minX + 0.03, 1.8, -3.35, PI / 2); p.sign('photo:hills', 0.62, 0.45, minX + 0.03, 1.75, -1.9, PI / 2);
  p.lamp(-0.7, 2.1, -1.7, 'brass'); p.lamp(1.7, 2.1, -2.1, 'brass'); p.lamp(-1.6, 2.05, -4.3, 'velvet');
  return {
    keeper: { x: 2.0, z: -5.1, figure: 'female', who: { figure: 'ana', tall: 1.67, build: 0.98 }, look: { shirt: 0x2f2a33, apron: 0x2f5c52, trousers: 0x2f3440, hair: 0x4a2f20 } },
    guests: [
      { at: seats[0], sort: 'woman', style: { figure: 'eka', top: '#8a4b5e', bottom: '#3c4454', hair: '#2f221a' }, from: 9, to: 14 },
      { at: seats[1], sort: 'woman', style: { figure: 'lali', top: '#6a8f8a', bottom: '#4b4a55', hair: '#7a5230' }, from: 9, to: 14 },
      { at: seats[3], sort: 'man', style: { figure: 'levan', top: '#4a4f3c', bottom: '#33353a', hair: '#3a3430' }, from: 8.5, to: 20 },
      { at: seats[4], sort: 'papa', style: { figure: 'papa', top: '#7a6a4c', bottom: '#3f3b34', hair: '#d6d2c8' }, from: 15, to: 22.5 },
    ],
    lamps: p.lamps, lampPower: 1, lampColour: 0xffc27a, counter: { x: 2.0, z: -3.5 }, counterZone: { x: [0.4, 3.35], z: [-3.95, -3.3] },
    greeting: (hour) => `☕ “${hello(hour)}! Mind the piano, it’s only resting. Will you have it sweet, or as it comes?”`,
  };
}

/* -------------------------------------------------------------------- */
/* Cakes                                                                 */
/* -------------------------------------------------------------------- */

function sweets(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  const ICING = ['pinkIcing', 'chocolate', 'lemonIcing', 'icing', 'mint', 'berry'];
  const cake = (x, y, z, r, h, k) => {
    cylinder(k % 2 ? 'flour' : 'chocolate', r, r, h * 0.7, x, y, z, 16); cylinder(ICING[k % 6], r * 1.03, r * 1.03, h * 0.34, x, y + h * 0.68, z, 16); p.ring('icing', r * 0.86, r * 0.09, x, y + h * 1.02, z, 14);
    for (let i = 0; i < 6; i += 1) p.ball(['berry', 'yolk', 'chocolate', 'appleGreen'][k % 4], r * 0.13, x + Math.cos(i * 1.05) * r * 0.55, y + h * 1.1, z + Math.sin(i * 1.05) * r * 0.55, undefined, 0, 0);
  };
  /** A box, tied up. */
  const box = (x, y, z, w, h, colour, tie = 'ribbon') => { block(colour, [x - w / 2, x + w / 2], [y, y + h], [z - w / 2, z + w / 2]); block(tie, [x - 0.014, x + 0.014], [y, y + h + 0.004], [z - w / 2 - 0.003, z + w / 2 + 0.003]); block(tie, [x - w / 2 - 0.003, x + w / 2 + 0.003], [y, y + h + 0.004], [z - 0.014, z + 0.014]); for (const s of [-1, 1]) p.ball(tie, 0.028, x + s * 0.03, y + h + 0.018, z, [1.3, 0.6, 0.7], s * 0.4, 0); };

  // The long case, with the glass over it, and all of it to choose from.
  const [cx, cz] = [[-2.3, 3.4], [-3.75, -3.0]];
  block('icing', cx, [0, 0.62], [cz[0] + 0.04, cz[1] - 0.03]); for (let i = 0; i < 8; i += 1) { block('rose', [cx[0] + 0.1 + i * 0.71, cx[0] + 0.7 + i * 0.71], [0.12, 0.52], [cz[1] - 0.04, cz[1] - 0.02]); }
  block('marble', [cx[0] - 0.02, cx[1] + 0.02], [0.62, 0.66], cz); block('brass', [cx[0], cx[1]], [0.56, 0.58], [cz[1] - 0.02, cz[1]]);
  for (let i = 0; i < 11; i += 1) { const x = cx[0] + 0.3 + i * 0.4; if (i % 4 === 3) { block('silver', [x - 0.16, x + 0.16], [0.66, 0.672], [-3.62, -3.12]); for (let k = 0; k < 6; k += 1) { const [a, b] = [x - 0.09 + (k % 2) * 0.17, -3.52 + Math.floor(k / 2) * 0.15]; p.ball('gold', 0.045, a, 0.7, b, [1.5, 0.7, 0.9], 0.3); cylinder(ICING[(i + k) % 6], 0.036, 0.04, 0.012, a, 0.728, b, 8); } } else cake(x, 0.66, -3.37, 0.155, 0.13, i); }
  const g1 = cx[1] - 0.95;
  kit.pane([cx[0] + 0.03, g1], [0.66, 1.14], [cz[1] - 0.03, cz[1] - 0.015]); kit.pane([cx[0] + 0.03, g1], [1.12, 1.135], [cz[0] + 0.12, cz[1] - 0.02]); for (const x of [cx[0] + 0.03, (cx[0] + g1) / 2, g1]) block('brass', [x - 0.01, x + 0.01], [0.66, 1.14], [cz[1] - 0.035, cz[1] - 0.01]);
  block('icing', [g1 + 0.04, cx[1]], [0.66, 0.96], [cz[0] + 0.04, cz[1] - 0.04]); block('marble', [g1 + 0.02, cx[1] + 0.02], [0.96, 1.0], cz); p.till(cx[1] - 0.28, 1.0, -3.4); box(g1 + 0.3, 1.0, -3.36, 0.24, 0.11, 'rose'); cylinder('ribbon', 0.05, 0.05, 0.05, g1 + 0.55, 1.0, -3.2, 12);
  p.gate([minX, cx[0]], -3.35, 'icing'); p.gate([cx[1], maxX], -3.35, 'icing');
  solid('counter', [minX, maxX], cz, 1.1); solid('behind-counter', [minX, maxX], [back, cz[0]], 1.2);

  // Boxes, tied and waiting, and jars of what the children come for.
  for (const y of [0.98, 1.4, 1.82]) { block('icing', [-3.2, 4.1], [y - 0.03, y], [back, back + 0.36]); block('brass', [-3.2, 4.1], [y - 0.024, y - 0.006], [back + 0.36, back + 0.368]); }
  for (let i = 0; i < 17; i += 1) { const x = -3.0 + i * 0.42; box(x, 0.98, back + 0.18, 0.26, 0.1 + (i % 3) * 0.05, ['rose', 'mint', 'icing', 'sky'][i % 4], i % 3 ? 'ribbon' : 'brass'); if (i % 2) box(x, 1.4, back + 0.18, 0.2, 0.12, ['mint', 'rose', 'paper'][i % 3]); else p.jar(x, 1.4, back + 0.18, ICING[(i / 2) % 6], 'brass', 1.8); if (i % 3 !== 1) box(x, 1.82, back + 0.18, 0.28, 0.16, ['icing', 'rose', 'sky'][i % 3], 'velvet'); }
  // In the middle of the shop the one that is for Saturday, and nobody may touch it.
  const [mx, mz] = [0.75, -1.65];
  cylinder('lace', 0.52, 0.6, 0.72, mx, 0, mz, 22); cylinder('icing', 0.53, 0.53, 0.03, mx, 0.72, mz, 22); cylinder('silver', 0.32, 0.32, 0.015, mx, 0.75, mz, 20);
  [[0.27, 0.17], [0.195, 0.16], [0.125, 0.14]].reduce((y, [r, h], i) => { cylinder(i === 1 ? 'pinkIcing' : 'icing', r, r, h, mx, y, mz, 20); p.ring('icing', r, 0.017, mx, y + 0.012, mz, 20); for (let k = 0; k < 9 - i * 2; k += 1) { const t = (k / (9 - i * 2)) * PI * 2; p.ball(k % 3 ? 'rose' : 'berry', 0.026, mx + Math.cos(t) * r, y + h * 0.95, mz + Math.sin(t) * r, undefined, 0, 0); } return y + h; }, 0.765);
  p.ball('ribbon', 0.03, mx - 0.03, 1.27, mz, undefined, 0, 0); p.ball('ribbon', 0.03, mx + 0.03, 1.27, mz, undefined, 0, 0);
  for (let k = 0; k < 8; k += 1) { const t = (k / 8) * PI * 2; p.ball(ICING[k % 6], 0.045, mx + Math.cos(t) * 0.43, 0.775, mz + Math.sin(t) * 0.43, [1, 0.7, 1]); }
  solid('saturday', [mx - 0.6, mx + 0.6], [mz - 0.6, mz + 0.6], 1.3);
  // And a table, for those who cannot wait until they are home.
  const seats = []; const [tx, tz] = [3.3, -1.55];
  cylinder('brass', 0.18, 0.2, 0.03, tx, 0, tz, 12); cylinder('brass', 0.024, 0.024, 0.68, tx, 0.03, tz, 7); cylinder('marble', 0.36, 0.36, 0.03, tx, 0.71, tz, 20);
  for (const s of [-1, 1]) { p.chair(tx + s * 0.62, tz, s, 'icing', 'rose'); seats.push([tx + s * 0.62, tz, s]); p.plate(tx + s * 0.18, 0.74, tz, 0.09); p.ball(s > 0 ? 'chocolate' : 'pinkIcing', 0.05, tx + s * 0.18, 0.785, tz, [1.2, 0.8, 0.7], 0.5, 0); } p.jug(tx, 0.74, tz - 0.2, 0.9, 'china');
  solid('table-1', [tx - 0.85, tx + 0.85], [tz - 0.4, tz + 0.4], 0.9);
  block('brass', [minX, minX + 0.03], [0.7, 2.25], [-2.75, -1.45]); block('glass', [minX + 0.03, minX + 0.04], [0.76, 2.19], [-2.69, -1.51]);
  p.plant(-1.05, 0, -0.5, 1.2, 'pinkIcing'); solid('plant', [-1.3, -0.8], [-0.75, FRONT], 1);
  p.sign('board', 1.1, 0.71, 2.2, 2.28, back + 0.03);
  // A ring of small bulbs over the cake.
  p.ring('brass', 0.42, 0.016, mx, 2.3, -2.2, 22); block('cord', [mx - 0.007, mx + 0.007], [2.3, 2.68], [-2.207, -2.193]); for (let k = 0; k < 7; k += 1) kit.bulb(mx + Math.cos(k * 0.9) * 0.42, 2.27, -2.2 + Math.sin(k * 0.9) * 0.42, 0.036); for (const [a, b] of [[1, 0], [0, 1]]) block('brass', [mx - 0.42 * a - 0.006, mx + 0.42 * a + 0.006], [2.296, 2.306], [-2.2 - 0.42 * b - 0.006, -2.2 + 0.42 * b + 0.006]);
  p.lamp(-3.0, 2.15, -2.0, 'rose'); p.lamp(3.4, 2.15, -2.0, 'rose');
  return {
    keeper: { x: 0.6, z: -4.25, figure: 'female', who: { figure: 'lali', tall: 1.62, build: 1.06 }, look: { shirt: 0xf6efe6, apron: 0xe9b9bd, trousers: 0x5a4a55, hair: 0x7a4a2a } },
    guests: [
      { at: seats[0], sort: 'girl', style: { figure: 'gogo', tall: 1.28, top: '#d98aa0', bottom: '#5a6a8a', hair: '#4a2f1c' }, from: 14, to: 18.5 },
      { at: seats[1], sort: 'woman', style: { figure: 'nana', top: '#4f6f8f', bottom: '#4a4450', hair: '#5f3f28' }, from: 14, to: 18.5 },
    ],
    lamps: [[mx, 2.1, -2.2], ...p.lamps], lampPower: 0.85, counter: { x: 0.6, z: -2.6 }, counterZone: { x: [-2.2, 3.4], z: [-3.0, -2.3] },
    greeting: (hour) => `🍰 “${hello(hour)}! Is it for you, or is it for somebody who’s cross with you? I’ve boxes for both.”`,
  };
}

/* -------------------------------------------------------------------- */
/* The butcher                                                           */
/* -------------------------------------------------------------------- */

function meat(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  /** Links, over a hook. */
  const links = (x, z, n, colour, s = 1) => { for (const e of [-1, 1]) for (let i = 0; i < n; i += 1) p.ball(colour, 0.034 * s, x + e * 0.036, 1.98 - (i + 0.5) * 0.115 * s, z, [0.85, 1.7, 0.85]); p.ball(colour, 0.034 * s, x, 2.0, z, [1.5, 0.8, 0.8]); };

  const [cx, cz] = [[minX, 1.05], [-3.0, -2.35]];
  block('tileWhite', cx, [0, 0.66], [cz[0] + 0.03, cz[1] - 0.03]); block('tileRed', cx, [0.5, 0.56], [cz[1] - 0.03, cz[1] - 0.02]); block('marble', [cx[0], cx[1] + 0.02], [0.66, 0.7], cz);
  const g1 = 0.2;
  for (let i = 0; i < 4; i += 1) { const x = cx[0] + 0.12 + i * 0.78; block('silver', [x, x + 0.68], [0.7, 0.715], [-2.92, -2.46]); block('leaf', [x, x + 0.68], [0.715, 0.76], [-2.46, -2.44]); }
  for (let i = 0; i < 6; i += 1) p.ball(i % 2 ? 'meat' : 'meatPale', 0.075, cx[0] + 0.26 + (i % 3) * 0.2, 0.75, -2.8 + Math.floor(i / 3) * 0.2, [1.3, 0.55, 0.9], i);
  for (let i = 0; i < 8; i += 1) p.lying('sausage', 0.026, 0.3, cx[0] + 1.05 + (i % 4) * 0.13, 0.745 + Math.floor(i / 4) * 0.045, -2.69, 'z', 7);
  for (let i = 0; i < 3; i += 1) { p.lying('smoked', 0.055, 0.36, cx[0] + 1.86 + i * 0.16, 0.77, -2.69, 'z', 10); }
  for (let i = 0; i < 5; i += 1) p.ball('cream', 0.05, cx[0] + 2.55 + (i % 3) * 0.13, 0.75, -2.78 + Math.floor(i / 3) * 0.17, [1.5, 0.6, 0.6], i * 1.3); // the bones
  kit.pane([cx[0] + 0.03, g1], [0.7, 1.12], [cz[1] - 0.03, cz[1] - 0.015]); kit.pane([cx[0] + 0.03, g1], [1.1, 1.115], [cz[0] + 0.1, cz[1] - 0.02]); for (const x of [cx[0] + 0.03, g1]) block('silver', [x - 0.01, x + 0.01], [0.7, 1.12], [cz[1] - 0.035, cz[1] - 0.01]);
  block('tileWhite', [g1 + 0.02, cx[1]], [0.7, 0.94], [cz[0] + 0.03, cz[1] - 0.03]); block('marble', [g1, cx[1] + 0.02], [0.94, 0.98], cz);
  // The scale, and paper to wrap it in.
  block('tileRed', [0.34, 0.62], [0.98, 1.1], [-2.86, -2.6]); cylinder('silver', 0.13, 0.13, 0.015, 0.48, 1.12, -2.73, 16); cylinder('china', 0.09, 0.09, 0.03, 0.48, 1.0, -2.59, 14); p.lying('paper', 0.05, 0.3, 0.86, 1.04, -2.72);
  p.gate([cx[1], maxX], -2.68, 'tileWhite'); solid('counter', [minX, maxX], cz, 1.1); solid('behind-counter', [minX, maxX], [back, cz[0]], 1.2);

  // The rail at the back, and what hangs there.
  p.lying('steel', 0.02, 4.3, -0.78, 2.06, back + 0.26, 'x', 8); for (const x of [-2.85, -0.8, 1.3]) block('steelDark', [x - 0.015, x + 0.015], [2.05, 2.08], [back, back + 0.26]);
  for (let i = 0; i < 9; i += 1) { const x = -2.65 + i * 0.44; const z = back + 0.26; p.add(new THREE.TorusGeometry(0.03, 0.006, 4, 8).translate(x, 2.03, z), 'steelDark'); if (i % 3 === 2) { p.ball('smoked', 0.13, x, 1.66, z, [0.85, 1.35, 0.75]); p.ball('fat', 0.05, x, 1.87, z, [0.7, 1.3, 0.7]); } else if (i % 3 === 1) { cylinder('smoked', 0.05, 0.05, 0.42, x, 1.55, z, 10); p.ball('fat', 0.05, x, 1.97, z, [0.9, 0.4, 0.9]); } else links(x, z, 5, i % 2 ? 'sausage' : 'meat'); }
  // The block, with the cleaver in it; and in the corner what is on the coals for those who are hungry now.
  cylinder('woodLight', 0.3, 0.33, 0.78, 1.55, 0, -3.65, 14); cylinder('wood', 0.29, 0.29, 0.01, 1.55, 0.78, -3.65, 14); p.add(new THREE.BoxGeometry(0.02, 0.16, 0.24).rotateX(0.25).translate(1.5, 0.87, -3.66), 'steel'); p.add(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 6).rotateX(1.35).translate(1.5, 0.94, -3.47), 'woodDark');
  block('brick', [2.1, maxX], [0, 0.72], [back, back + 0.95]); block('soot', [2.18, maxX - 0.08], [0.72, 0.73], [back + 0.1, back + 0.85]); kit.glowBox([2.26, maxX - 0.16], [0.73, 0.745], [back + 0.18, back + 0.77]);
  for (let i = 0; i < 9; i += 1) p.ball(i % 2 ? 'ember' : 'soot', 0.05, 2.34 + (i % 5) * 0.13, 0.755, back + 0.28 + Math.floor(i / 5) * 0.3, [1.2, 0.7, 1], i, 0);
  for (let i = 0; i < 4; i += 1) { const x = 2.36 + i * 0.16; p.lying('steel', 0.007, 0.98, x, 0.86, back + 0.5, 'z', 5); for (let k = 0; k < 5; k += 1) p.ball(k % 2 ? 'meat' : 'goldDark', 0.045, x, 0.865, back + 0.24 + k * 0.12, [0.9, 0.85, 1], k, 0); }

  // On the shop's side: sauces and onions, and a chair for whoever has come only to talk.
  p.shelves('sauces', [maxX - 0.3, maxX], [-1.95, -1.0], [0.5, 0.88, 1.26], { colour: 'woodLight', h: 1.62, posts: 1, facing: '-x' });
  for (const y of [0.5, 0.88, 1.26]) for (let i = 0; i < 6; i += 1) p.bottle(maxX - 0.16, y, -1.85 + i * 0.15, ['olive', 'tomato', 'plum'][Math.round(y * 3 + (i > 2 ? 1 : 0)) % 3], 1.05);
  kit.crate([minX + 0.08, minX + 0.72], 0, [-0.85, -0.3], 'onion', 0.24); kit.crate([minX + 0.8, minX + 1.4], 0, [-0.85, -0.3], 'garlic', 0.24); solid('onions', [minX, minX + 1.45], [-0.88, FRONT], 0.4);
  p.chair(minX + 0.35, -1.5, -1, 'wood', 'tileRed'); solid('chair', [minX, minX + 0.6], [-1.75, -1.25], 0.9);
  p.sign('board', 1.0, 0.64, maxX - 0.03, 1.85, -3.45, -PI / 2); p.sign('clock', 0.32, 0.32, minX + 0.03, 1.85, -1.5, PI / 2);
  p.lamp(-1.0, 2.2, -2.2, 'tileWhite'); p.lamp(1.6, 2.2, -1.8, 'tileWhite');
  return {
    keeper: { x: -0.55, z: -3.6, figure: 'male', who: { figure: 'levan', tall: 1.8, build: 1.2 }, look: { shirt: 0xf4f1ea, apron: 0xa83a34, trousers: 0x3a3f46, hair: 0x4a3a2c } },
    lamps: [...p.lamps, [2.3, 1.35, back + 1.5]], lampPower: 0.72, lampColour: 0xffe2bd, counter: { x: -0.5, z: -1.9 }, counterZone: { x: [minX + 0.3, 1.0], z: [-2.35, -1.6] },
    greeting: (hour) => `🥩 “${hello(hour)}! What’s it for? No, tell me what it’s for, and I’ll tell you what you want.”`,
  };
}

/* -------------------------------------------------------------------- */
/* Wine                                                                  */
/* -------------------------------------------------------------------- */

/* A marani. The jars it is made in are as big as a man and buried up to their
   mouths, so that all there is to be seen of them is a ring of stone in the floor. */
function wine(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  const bunch = (x, y, z, colour, s = 1) => { for (let i = 0; i < 9; i += 1) { const t = i * 2.4; const d = i / 9; p.ball(colour, 0.03 * s, x + Math.cos(t) * 0.05 * (1 - d) * s, y - d * 0.17 * s, z + Math.sin(t) * 0.05 * (1 - d) * s, undefined, 0, 0); } p.ball('leaf', 0.06 * s, x + 0.03, y + 0.04, z, [1.2, 0.3, 1], 1, 0); };

  // The jars in the ground, one of them with its lid off.
  const bed = [[minX, -1.6], [back, -2.75]];
  block('stoneDark', bed[0], [0, 0.03], bed[1]);
  [[-3.95, -4.6], [-2.95, -4.75], [-2.05, -4.45], [-3.6, -3.55], [-2.4, -3.45]].forEach(([x, z], i) => {
    p.ring('stone', 0.36, 0.085, x, 0.06, z, 20);
    if (i === 4) { cylinder('black', 0.31, 0.31, 0.012, x, 0.03, z, 18); cylinder('grape', 0.29, 0.29, 0.004, x, 0.043, z, 18); cylinder('stone', 0.33, 0.33, 0.06, x + 0.12, 0.035, z + 0.66, 18); } else { cylinder('stone', 0.32, 0.32, 0.05, x, 0.06, z, 18); cylinder('clayPale', 0.09, 0.12, 0.05, x, 0.11, z, 10); }
  });
  // A ladle on a pole, for the one that is open; and a rope, for those who do not look where they walk.
  p.add(new THREE.CylinderGeometry(0.016, 0.016, 2.0, 6).rotateX(-0.12).translate(-1.9, 1.0, back + 0.16), 'wood'); p.ball('amber', 0.09, -1.9, 0.1, back + 0.32, [1, 1.1, 1]);
  for (const x of [minX + 0.1, -3.05, -1.6]) { cylinder('woodDark', 0.035, 0.045, 0.72, x, 0, bed[1][1] + 0.04, 8); p.ball('brass', 0.045, x, 0.75, bed[1][1] + 0.04); } for (const [a, b] of [[minX + 0.1, -3.05], [-3.05, -1.6]]) for (let i = 0; i < 6; i += 1) { const y = (t) => 0.66 - 0.55 * t * (1 - t); const [s, e] = [i / 6, (i + 1) / 6]; const w = (b - a) / 6; p.add(new THREE.CylinderGeometry(0.014, 0.014, Math.hypot(w, y(e) - y(s)) + 0.01, 5).rotateZ(PI / 2 + Math.atan2(y(e) - y(s), w)).translate(a + w * (i + 0.5), (y(s) + y(e)) / 2, bed[1][1] + 0.04), 'rope'); }
  solid('jars', bed[0], [bed[1][0], bed[1][1] + 0.1], 0.8);

  // A plank on two barrels.
  const barrel = (x, z, s = 1) => { const g = new THREE.CylinderGeometry(0.27 * s, 0.27 * s, 0.86 * s, 14, 4); const q = g.getAttribute('position'); for (let i = 0; i < q.count; i += 1) { const k = 1 + 0.2 * (1 - (q.getY(i) / (0.43 * s)) ** 2); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } p.add(g.translate(x, 0.43 * s, z), 'wood'); for (const y of [0.1, 0.27, 0.6, 0.77]) p.ring('iron', (0.272 + 0.052 * (1 - ((y - 0.43) / 0.43) ** 2)) * s, 0.012, x, y * s, z, 14); };
  const [cx, cz] = [[-0.95, 2.45], [-3.6, -3.0]];
  barrel(-0.45, -3.3); barrel(1.95, -3.3); block('woodLight', cx, [0.87, 0.93], cz); block('woodDark', [cx[0], cx[1]], [0.86, 0.87], [cz[0] + 0.02, cz[1] - 0.02]);
  for (let i = 0; i < 4; i += 1) p.jug(-0.6 + i * 0.24, 0.93, -3.36 + (i % 2) * 0.1, 1.15, i % 2 ? 'clay' : 'clayDark'); for (let i = 0; i < 5; i += 1) p.glass(0.62 + i * 0.1, 0.93, -3.2 - (i % 2) * 0.09, i % 3 ? 'glass' : 'wine'); p.till(2.12, 0.93, -3.32); p.bottle(1.35, 0.93, -3.3, 'bottle', 1.3); p.bottle(1.5, 0.93, -3.4, 'grape', 1.3);
  p.gate([-1.6, cx[0]], -3.3, 'woodDark'); p.gate([cx[1], 3.45], -3.3, 'woodDark');
  solid('counter', [-1.6, 3.45], cz, 1.0); solid('behind-counter', [-1.6, 3.45], [back, cz[0]], 1.2);

  // The wall of them, lying in their holes.
  const [wx, wy] = [[-1.05, 3.2], [0.35, 2.15]];
  block('soot', wx, wy, [back, back + 0.05]); for (let i = 0; i <= 12; i += 1) { const x = wx[0] + ((wx[1] - wx[0]) * i) / 12; block('wood', [x - 0.014, x + 0.014], wy, [back, back + 0.3]); } for (let i = 0; i <= 6; i += 1) { const y = wy[0] + ((wy[1] - wy[0]) * i) / 6; block('wood', wx, [y - 0.014, y + 0.014], [back, back + 0.3]); }
  for (let i = 0; i < 12; i += 1) for (let k = 0; k < 6; k += 1) if (noise(i * 7 + k * 3.1) > 0.16) { const [x, y] = [wx[0] + ((wx[1] - wx[0]) * (i + 0.5)) / 12, wy[0] + ((wy[1] - wy[0]) * (k + 0.5)) / 6 - 0.06]; p.lying(k % 3 === 1 ? 'amber' : 'bottle', 0.045, 0.24, x, y, back + 0.17, 'z', 8); p.lying(k % 3 === 1 ? 'amber' : 'bottle', 0.017, 0.1, x, y, back + 0.33, 'z', 6); p.lying(['velvet', 'brass'][(i + k) % 2], 0.019, 0.02, x, y, back + 0.385, 'z', 6); }
  for (const [x, c] of [[-0.8, 'grape'], [0.0, 'grapeGreen'], [0.75, 'grape'], [1.5, 'grapeGreen'], [2.3, 'grape'], [3.0, 'grape']]) bunch(x, 2.4, back + 0.2, c, 1.25); p.lying('leaf', 0.02, 4.3, 1.08, 2.46, back + 0.16, 'x', 5); for (let i = 0; i < 16; i += 1) p.ball(i % 3 ? 'leaf' : 'herb', 0.085, -1.0 + i * 0.27, 2.47 + (i % 2) * 0.05, back + 0.18, [1.3, 0.4, 1], i, 0);

  // Barrels on their sides against the wall, two and one.
  for (const [y, z] of [[0.36, -4.6], [0.36, -3.75], [0.36, -2.9], [1.02, -4.18], [1.02, -3.33]]) { p.lying('wood', 0.31, 0.84, maxX - 0.5, y, z, 'x', 16, 0.16); for (const d of [-0.36, -0.17, 0.17, 0.36]) p.add(new THREE.TorusGeometry(0.312 + 0.05 * (1 - (d / 0.42) ** 2), 0.012, 4, 16).rotateY(PI / 2).translate(maxX - 0.5 + d, y, z), 'iron'); p.lying('woodLight', 0.28, 0.02, maxX - 0.92, y, z, 'x', 16); p.lying('brass', 0.02, 0.09, maxX - 0.97, y - 0.19, z, 'x', 6); }
  block('woodDark', [maxX - 0.86, maxX - 0.76], [0, 0.1], [-5.0, -2.45]); block('woodDark', [maxX - 0.24, maxX - 0.14], [0, 0.1], [-5.0, -2.45]); solid('barrels', [maxX - 1.0, maxX], [back, -2.42], 1.4);

  // The table where one tries it, with bread and cheese, and a horn that cannot be put down.
  const [tx, tz] = [[0.35, 2.95], [-1.62, -1.02]];
  block('walnutBrown', tx, [0.7, 0.76], tz); p.legs('walnutBrown', tx, 0.7, tz, 0.045); for (const z of [-1.96, -0.68]) { block('walnutBrown', [tx[0] + 0.1, tx[1] - 0.1], [0.41, 0.45], [z - 0.14, z + 0.14]); for (const x of [tx[0] + 0.3, tx[1] - 0.3]) block('woodDark', [x - 0.03, x + 0.03], [0, 0.41], [z - 0.1, z + 0.1]); }
  p.jug(1.65, 0.76, -1.36, 1.35); p.plate(1.15, 0.76, -1.3, 0.16, 'woodLight'); for (let i = 0; i < 4; i += 1) block('cheese', [1.05 + i * 0.05, 1.09 + i * 0.05], [0.775, 0.83], [-1.37, -1.25]); shoti(p, 0.75, 0.76, -1.2, 0.5); bunch(2.2, 0.93, -1.34, 'grape', 0.9);
  for (const [x, z] of [[0.75, -1.45], [1.45, -1.12], [2.0, -1.5], [2.55, -1.15]]) p.glass(x, 0.76, z, 'wine');
  for (let i = 0; i < 6; i += 1) p.add(new THREE.CylinderGeometry(0.012 + i * 0.006, 0.006 + i * 0.006, 0.07, 8).rotateZ(PI / 2 - 0.5 + i * 0.16).translate(2.5 + i * 0.052, 0.85 - Math.sin(i * 0.5) * 0.03 + i * 0.004, -1.42), i === 5 ? 'brass' : 'horn');
  solid('tasting', [tx[0], tx[1]], [-2.1, -0.54], 0.8);
  cylinder('candle', 0.022, 0.022, 0.13, 1.9, 0.76, -1.2, 8); kit.flame(1.9, 0.89, -1.2); cylinder('candle', 0.022, 0.022, 0.13, 0.25, 0.93, -3.15, 8); kit.flame(0.25, 1.06, -3.15);
  p.sign('board', 1.15, 0.74, minX + 0.03, 1.75, -4.1, PI / 2); p.sign('photo:hills', 0.62, 0.45, minX + 0.03, 1.8, -2.2, PI / 2); p.sign('photo:family', 0.6, 0.43, maxX - 0.03, 1.8, -1.6, -PI / 2);
  p.lamp(0.7, 2.1, -2.5, 'copper'); p.lamp(-2.9, 2.1, -3.2, 'copper'); p.lamp(3.0, 2.1, -1.7, 'copper');
  return {
    keeper: { x: 0.85, z: -4.2, figure: 'male', who: { figure: 'gio', tall: 1.75, build: 1.08 }, look: { shirt: 0x6d2f3e, apron: 0x3a2a20, trousers: 0x3d3a34, hair: 0x5a5048, beard: true } },
    candles: [[1.9, 0.89, -1.2], [0.25, 1.06, -3.15]], lamps: p.lamps, lampPower: 0.85, lampColour: 0xffb866, counter: { x: 0.85, z: -2.55 }, counterZone: { x: [-0.95, 2.45], z: [-3.0, -2.2] },
    greeting: (hour) => `🍇 “${hello(hour)}! Mind the rope, there’s one of them open. Are you driving? Then smell it, that’s allowed.”`,
  };
}

/* -------------------------------------------------------------------- */
/* The general shop                                                      */
/* -------------------------------------------------------------------- */

function shop(kit, spec) {
  const { minX, maxX, back } = spec.room;
  const p = pieces(kit); const { block, cylinder, solid } = p;
  const MIXED = ['torchRed', 'yellow', 'teal', 'chinaBlue', 'cream', 'plum', 'tin', 'olive', 'orange', 'sky'];
  /** Walnuts on a string, dipped until they are as thick as a candle. */
  const string = (x, z, colour) => { block('cord', [x - 0.003, x + 0.003], [1.93, 2.04], [z - 0.003, z + 0.003]); for (let i = 0; i < 6; i += 1) p.ball(colour, 0.032, x, 1.9 - i * 0.055, z, [0.85, 1.15, 0.85], 0, 0); };

  // The counter, with sweets in jars on it and the scale; and over it what the hand goes up to of its own accord.
  const [cx, cz] = [[-2.05, 2.05], [-4.35, -3.75]];
  block('chinaBlue', cx, [0, 0.9], [cz[0] + 0.04, cz[1] - 0.04]); for (let i = 0; i < 6; i += 1) block('sky', [cx[0] + 0.08 + i * 0.67, cx[0] + 0.66 + i * 0.67], [0.14, 0.78], [cz[1] - 0.05, cz[1] - 0.03]); block('woodLight', [cx[0] - 0.03, cx[1] + 0.03], [0.9, 0.95], cz);
  ['torchRed', 'yellow', 'mint', 'orange', 'plum'].forEach((c, i) => p.jar(-1.8 + i * 0.17, 0.95, -4.02, c, 'tin', 1.6)); p.till(1.55, 0.95, -4.05); block('torchRed', [0.35, 0.65], [0.95, 1.08], [-4.18, -3.9]); cylinder('brass', 0.14, 0.12, 0.03, 0.5, 1.1, -4.04, 14); cylinder('china', 0.08, 0.08, 0.02, 0.5, 0.98, -3.9, 12);
  for (let i = 0; i < 3; i += 1) { p.lying('torchRed', 0.028, 0.16, -0.7 + i * 0.2, 0.98, -3.98, 'z', 9); p.lying('tin', 0.042, 0.05, -0.7 + i * 0.2, 0.98, -3.87, 'z', 10); }
  p.lying('wood', 0.014, 3.4, 0, 2.06, -3.72, 'x', 6); for (const x of [-1.6, 1.6]) block('cord', [x - 0.005, x + 0.005], [2.06, 2.68], [-3.725, -3.715]); for (let i = 0; i < 13; i += 1) string(-1.5 + i * 0.25, -3.72, i % 3 === 1 ? 'amber' : i % 2 ? 'wax' : 'waxDark');
  p.gate([minX + 0.42, cx[0]], -4.05, 'sky'); p.gate([cx[1], maxX - 0.42], -4.05, 'sky'); solid('counter', [minX + 0.4, maxX - 0.4], cz, 1.1); solid('behind-counter', [minX, maxX], [back, cz[0]], 1.2);

  // Shelves up to where the ladder goes.
  p.shelves('shelves', [minX + 0.5, maxX - 0.5], [back, back + 0.34], [0.5, 0.92, 1.34, 1.76], { colour: 'cream', h: 2.3, posts: 5 });
  [0.5, 0.92, 1.34, 1.76].forEach((y, i) => p.packed([minX + 0.56, maxX - 0.56], y, back + 0.19, 'x', 20 + i * 31, MIXED, 0.32));
  for (const s of [-0.13, 0.13]) p.add(new THREE.BoxGeometry(0.03, 2.1, 0.05).rotateX(-0.16).translate(2.3 + s, 1.0, back + 0.55), 'woodLight'); for (let i = 0; i < 6; i += 1) block('woodLight', [2.17, 2.43], [0.25 + i * 0.32, 0.28 + i * 0.32], [back + 0.67 - i * 0.052, back + 0.71 - i * 0.052]);
  p.shelves('left-shelves', [minX, minX + 0.36], [-3.55, -1.15], [0.35, 0.77, 1.19, 1.61], { colour: 'cream', h: 2.0, posts: 2, facing: 'x' });
  [0.35, 0.77, 1.19, 1.61].forEach((y, i) => p.packed([-3.48, -1.22], y, minX + 0.2, 'z', 300 + i * 37, MIXED, 0.32));
  // What the garden wants, against the other wall.
  block('wood', [maxX - 0.05, maxX], [1.45, 1.55], [-3.55, -1.6]);
  [['wood', 'steel'], ['woodLight', 'torchRed'], ['wood', 'steelDark'], ['woodLight', 'teal'], ['wood', 'steel']].forEach(([a, b], i) => { const z = -3.38 + i * 0.4; p.add(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 6).rotateZ(0.1).translate(maxX - 0.16, 0.95, z), a); if (i % 2) for (let k = 0; k < 6; k += 1) block(b, [maxX - 0.26, maxX - 0.23], [0.06, 0.2], [z - 0.14 + k * 0.05, z - 0.125 + k * 0.05]); if (i % 2) block(b, [maxX - 0.26, maxX - 0.23], [0.2, 0.22], [z - 0.15, z + 0.15]); else p.add(new THREE.BoxGeometry(0.02, 0.3, 0.2).rotateZ(0.1).translate(maxX - 0.24, 0.16, z), b); });
  for (let i = 0; i < 3; i += 1) cylinder(['galv', 'torchRed', 'teal'][i], 0.15, 0.11, 0.24, maxX - 0.24, i * 0.06, -1.75, 14, true); p.ring('hose', 0.17, 0.03, maxX - 0.35, 0.03, -3.75 + 0.12, 16);
  solid('tools', [maxX - 0.42, maxX], [-3.75, -1.55], 1.6);
  // In the middle of the floor, at the height of a child: soap at one end and biscuits at the other.
  const [gx, gz] = [[-1.75, 1.05], [-2.4, -1.65]];
  block('cream', gx, [0, 0.12], gz); block('cream', gx, [0.12, 1.1], [-2.04, -2.0]); for (const y of [0.45, 0.8]) block('cream', gx, [y - 0.025, y], gz); block('chinaBlue', [gx[0] - 0.02, gx[1] + 0.02], [1.1, 1.14], [gz[0] + 0.1, gz[1] - 0.1]); for (const x of gx) block('cream', [x - 0.015, x + 0.015], [0, 1.1], gz);
  [0.12, 0.45, 0.8].forEach((y, i) => { p.packed([gx[0] + 0.04, gx[1] - 0.04], y, -1.8, 'x', 500 + i * 41, MIXED, 0.27); p.packed([gx[0] + 0.04, gx[1] - 0.04], y, -2.24, 'x', 700 + i * 41, MIXED, 0.27); });
  kit.basket(-1.2, 1.14, -2.02, 0.17, 'lemon'); kit.basket(0.4, 1.14, -2.02, 0.17, 'apple'); solid('gondola', gx, gz, 1.2);
  // By the window what is sold by the bucket.
  [['corn', 'seeds'], ['wheat', 'seeds'], ['potato', 'feed'], ['jerryGreen', 'seeds'], ['gold', 'feed']].forEach(([c, l], i) => p.sack(-3.35 + i * 0.52, -0.5, 0.22, c, l)); solid('sacks', [minX, -0.95], [-0.8, FRONT], 0.6);
  p.sign('board', 1.1, 0.71, maxX - 0.03, 2.1, -2.6, -PI / 2); p.sign('clock', 0.34, 0.34, minX + 0.03, 2.2, -4.5, PI / 2);
  p.lamp(-0.4, 2.2, -3.1, 'chinaBlue'); p.lamp(-1.8, 2.2, -1.2, 'chinaBlue'); p.lamp(2.2, 2.2, -1.9, 'chinaBlue');
  return {
    keeper: { x: 0.0, z: -4.85, figure: 'female', who: { figure: 'bebia', tall: 1.57, build: 1.1 }, look: { shirt: 0x7a5a8a, apron: 0x3f5f9a, trousers: 0x3a3640, hair: 0xb8b2a8 } },
    lamps: p.lamps, lampPower: 0.95, counter: { x: 0.0, z: -3.1 }, counterZone: { x: [-2.1, 2.1], z: [-3.75, -2.8] },
    greeting: (hour) => `🛒 “${hello(hour)}! If you can’t see it, ask. If I can’t find it, you didn’t need it.”`,
  };
}

/* -------------------------------------------------------------------- */
/* All of them                                                           */
/* -------------------------------------------------------------------- */

const COMMON = [{ kind: 'clock', w: 96, h: 96 }];
/* `deep`: how far in the shop goes, where that is less than the house. */
const ROOMS = {
  bread: {
    design: bread, deep: 5.75, underfoot: 'tile', wall: () => limewash({ wall: '#efe6d3', foot: '#b98a5c' }), floor: () => clayFloor('#b9744c', '#7f4e34'), colours: { paint: '#a8622a', trim: '#6d3f1c' },
    cells: [board('თონის პური', 'out of the wall', [['შოთი', 'a long one'], ['ლობიანი', 'with beans'], ['მრგვალი', 'a round one']], '#5a3118', '#f7ecd2', '#e0b878'), photo('family'), label('flour', 'ფქვილი', '#d9c79c', '#7a4a22')],
  },
  khachapuri: {
    design: khachapuri, deep: 5.95, underfoot: 'tile', wall: () => tiledWall({ wall: '#f2d9a0', tile: '#f1f3ee', line: '#4d7f9b', to: 1.2 }), floor: () => clayFloor('#a8573f', '#e3d3b6'), colours: { paint: '#c98a1e', trim: '#8a5a12' },
    cells: [board('ხაჭაპური', 'with cheese, and more cheese', [['იმერული', 'a round one'], ['აჭარული', 'with an egg'], ['მეგრული', 'cheese on top too']], '#2f4f63', '#fdf3d6', '#f0c869'), { kind: 'checked', w: 128, h: 128, arg: ['#f7f1e4', '#c4473c'] }, photo('hills'), photo('street')],
  },
  cafe: {
    design: cafe, deep: 6.05, colours: { wall: '#3f6256', dado: '#5a3a26', rail: '#3a2417', paint: '#5b3a29', trim: '#c9a227' },
    cells: [board('ყავა', 'out of the sand', [['ყავა', 'coffee'], ['ლიმონათი', 'lemonade, green'], ['ნამცხვარი', 'cake']], '#241a14', '#f4e6c8', '#c9a56a'), { kind: 'nardi', w: 224, h: 160 }, { kind: 'rug', w: 320, h: 192, arg: ['#8d3a34', '#e3c48a', '#2f3a4a'] }, photo('family'), photo('hills'), photo('street')],
  },
  sweets: {
    design: sweets, deep: 5.3, floorOf: 'checker', colours: { wall: '#f8e6e2', dado: '#fbf6f0', rail: '#c79a4a', pattern: 'floral', bloom: '#d98a9a', bloom2: '#e6b45a', leaf: '#8fae86', tileA: '#e9c4c4', tileB: '#fbf5ee', paint: '#c47f88', trim: '#c9a227' },
    cells: [board('ტკბილეული', 'by the slice, or in a box', [['ნაპოლეონი', 'in layers'], ['გოზინაყი', 'honey and nuts'], ['ეკლერი', 'filled']], '#fbf3ea', '#8d3a4e', '#c79a4a')],
  },
  meat: {
    design: meat, deep: 4.9, floorOf: 'checker', wall: () => tiledWall({ wall: '#f4f1ea', tile: '#f1f4f3', line: '#a83a34', to: 1.9, across: 9 }), colours: { tileA: '#c9ced0', tileB: '#f0f1ef', paint: '#8f2f2f', trim: '#5e1f1f' },
    cells: [board('ხორცი', 'cut while you wait', [['კუპატი', 'sausage'], ['მწვადი', 'off the coals'], ['ძვლები', 'for the dog']], '#f7f3ea', '#8f2f2f', '#5f666b')],
  },
  wine: {
    design: wine, deep: 5.35, underfoot: 'stone', wall: () => brickWall({ brick: '#a5684a', mortar: '#cbb79a' }), floor: () => flags('#a59b88', '#5f574a'), colours: { paint: '#4a1f2c', trim: '#c9a227' },
    cells: [board('მარანი', 'from under the ground', [['ცოლიკოური', 'white'], ['ოცხანური საფერე', 'red'], ['მაჭარი', 'not quite yet']], '#3a1622', '#f3e2c0', '#c9a227'), photo('hills'), photo('family')],
  },
  shop: {
    design: shop, deep: 5.75, colours: { wall: '#f1e7c9', dado: '#8fb0c4', rail: '#3f6fa8', paint: '#b23a32', trim: '#7a241e' },
    cells: [board('მაღაზია', 'and what else?', [['თესლი', 'seed'], ['საკვები', 'feed'], ['ფარანი', 'a torch']], '#f7f1df', '#b23a32', '#3f6fa8'), label('seeds', 'თესლი', '#efe0b4', '#2f6b35'), label('feed', 'საკვები', '#e6d3a4', '#7a3b1c')],
  },
};
export const HAS_ROOM = Object.keys(ROOMS);

/** What interiors.js is to build, for one of the shops as khonicentre.js has put it up. */
export function roomSpecOf(id, name, at) {
  const room = ROOMS[at.trade];
  if (!room) return null;
  const [s, c] = [Math.sin(at.yaw), Math.cos(at.yaw)];
  const half = at.w / 2 - 0.16;
  // The doorway is half a step in front of the wall, as one stands there.
  const along = (at.door.x - at.x) * c - (at.door.z - at.z) * s;
  return {
    id, name, kind: id, design: room.design,
    /* No two of them on that road are quite square to each other, and a room is walked about in
       as if it were square to the map. It is a picture of its own, so it is: which way it lies
       from the street is a matter for the door (scene.js). */
    x: at.x + s * (at.d / 2), z: at.z + c * (at.d / 2), yaw: 0,
    room: { minX: -half, maxX: half, back: -Math.min(room.deep, at.d - 0.16) },
    door: { x: along, w: 1.05 },
    colours: room.colours, floor: room.floorOf ?? 'boards', underfoot: room.underfoot, walls: room.wall, ground: room.floor,
    cells: [...COMMON, ...room.cells], draw: DRAWN, paint: COLOURS, wide: true,
  };
}
