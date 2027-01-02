/* indoors.js — the inside of the farm house: its two floors.
 *
 * Each has the plan that was drawn for it by hand (HOUSE in plot.js), with a door
 * in front and a door behind. Above are the long room, two bedrooms and two halls.
 * Below, its floor half a metre under the ground, are the kitchen of the house, a
 * living room that the door behind opens straight into, and a store for the winter
 * with the wine in its floor. Before either door there it is dug out: two steps go
 * down to that outside, under the balcony, and one more inside.
 *
 * Each floor is a room as a shop's is (interiors.js): a scene of its own, drawn
 * instead of the town while she is in it, and standing where the house stands.
 * It is looked down into over its front wall, which is cut away, and so are the
 * walls between the rooms: to where a hand would rest on them, so that the plan
 * of it can be seen, and her in it wherever she goes.
 *
 * In the house's own frame: x along the front, to the right as it is looked at;
 * z towards the street; and nought on the floor.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { labelledBox, outsides, paint, placed } from './signs.js';
import { checkerCanvas, floorCanvas, floorQuad, handled, lampsLit, makeAtlas, makeKit, noise, tiled, topLabelled, wallCanvas, wallQuad } from './interiors.js';
import { Solids } from './khoni.js';
import { furnish } from './furnish.js';
import { buildLarder } from './larder.js';
import { HOUSE, LOT, PLAN, RISE, SILL, STAIR_OUT, doorSteps, facingTown, houseToTown, townToHouse } from './plot.js';

const { l: HL, r: HR, k: HK, f: HF } = HOUSE.side;
const T = HOUSE.thick;
const [L, R, K, F] = [HL + T, HR - T, HK + T, HF - T]; // the faces of the walls outside, seen from in here
const t2 = HOUSE.inner / 2;
/** How high the walls stand that are not cut away, and those that are. */
const HIGH = { up: 2.6, low: 2.2 };
const CUT = { front: 0.5, inner: 0.62 };
const BENEATH = HOUSE.up; // from the upper floor down to the ground

/* What the house is painted, besides what a shop is. */
const PAINT = {
  lime: '#d8d2c4', limeDark: '#b9b1a0', cream2: '#eadcb8', plaster2: '#cfc8b9', plasterLow: '#a49d8e', pink2: '#c98f93', plank: '#7d6650', plankDark: '#5a4636',
  walnut: '#6a4429', walnutDark: '#4a2e1b', oak: '#a87b4a', enamel: '#eef0ec', enamelBlue: '#9fc3cf', quilt: '#a8433f', quiltDark: '#7e2f31', quiltBlue: '#5f7f9e', quiltGreen: '#6f8a5c', gingham: '#c2655a', pillow: '#f6f2e8', sheet: '#e9e4d8', stoveIron: '#3a3a3c', ember: '#ff8a3a',
  clay: '#b4623f', clayDark: '#8d4a30', sand: '#c4ad84', barrel: '#8d5c33', barrelDark: '#6f4526', hoop: '#4b4c50', wineRed: '#5a1526', firewood: '#8b6844', firewoodEnd: '#cfa873', sofa: '#7a5240', sofaDark: '#5e3d30', settee: '#64808f', setteeDark: '#4c6471', cushion: '#c8973f', screen: '#22282b', tin: '#9fa6a8', walnuts: '#6b4a35', grape: '#46284e', bootBlack: '#23262a', coat: '#4a5a6a', coat2: '#7a4a3a', broom: '#c8a85a', jeans: '#4d5f7d', honeyJar: '#c98a1c', cloth: '#f4efe2', redCloth: '#a63c34', slate: '#5a5f63', rakeWood: '#b08a5a', churchkhela: '#6d2b2b', churchkhela2: '#8f5a2a',
};

/* What is drawn and not built: pictures, a clock, the carpets. */
const DRAWN = {
  /* A carpet as they are woven here, to hang on a wall or lie before a table: a
     border, and three stars in a red field. */
  carpet(ctx, { x, y, w, h }, spec, [ground, line, star]) {
    ctx.fillStyle = line; ctx.fillRect(x, y, w, h);
    const m = h * 0.05;
    ctx.fillStyle = '#20232c'; ctx.fillRect(x + m, y + m, w - 2 * m, h - 2 * m);
    ctx.fillStyle = star;
    for (let k = 0; k < 26; k += 1) { const a = x + m * 1.6 + (k * (w - 3.2 * m)) / 25; for (const b of [y + m * 1.9, y + h - m * 1.9]) { ctx.beginPath(); ctx.moveTo(a, b - m * 0.6); ctx.lineTo(a + m * 0.45, b); ctx.lineTo(a, b + m * 0.6); ctx.lineTo(a - m * 0.45, b); ctx.fill(); } }
    ctx.fillStyle = ground; ctx.fillRect(x + m * 3, y + m * 3, w - 6 * m, h - 6 * m);
    ctx.strokeStyle = line; ctx.lineWidth = 3; ctx.strokeRect(x + m * 3.4, y + m * 3.4, w - 6.8 * m, h - 6.8 * m);
    const [cy, r] = [y + h / 2, h * 0.26];
    for (const f of [0.22, 0.5, 0.78]) {
      const cx = x + w * f;
      for (const [k, hex] of [[1, '#20232c'], [0.82, star], [0.55, ground], [0.32, line]]) {
        ctx.fillStyle = hex; ctx.beginPath();
        for (let i = 0; i < 16; i += 1) { const a = (i / 16) * Math.PI * 2; const q = r * k * (i % 2 ? 0.72 : 1); ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
        ctx.fill();
      }
      for (const [a, b] of [[-0.14, -1], [0.14, -1], [-0.14, 1], [0.14, 1]]) { ctx.fillStyle = star; ctx.fillRect(cx + w * a - 3, cy + b * h * 0.24 - 3, 7, 7); }
    }
  },
  /* A photograph of some people who are not alive any more, or a view. */
  photo(ctx, { x, y, w, h }, spec, what) {
    ctx.fillStyle = '#4a2e1b'; ctx.fillRect(x, y, w, h);
    const m = 8; const [a, b, c, d] = [x + m, y + m, w - 2 * m, h - 2 * m];
    ctx.fillStyle = '#e9e2cf'; ctx.fillRect(a, b, c, d);
    const [e, f, g, k] = [a + 6, b + 6, c - 12, d - 12];
    ctx.save(); ctx.beginPath(); ctx.rect(e, f, g, k); ctx.clip();
    if (what === 'hills') {
      ctx.fillStyle = '#b9d3dd'; ctx.fillRect(e, f, g, k);
      for (const [hex, base, amp, n] of [['#8fa9b4', 0.5, 0.2, 3], ['#6f8f6a', 0.68, 0.12, 2], ['#4f7a4a', 0.84, 0.08, 4]]) { ctx.fillStyle = hex; ctx.beginPath(); ctx.moveTo(e, f + k); for (let i = 0; i <= 24; i += 1) ctx.lineTo(e + (g * i) / 24, f + k * (base - amp * Math.abs(Math.sin((i / 24) * Math.PI * n)))); ctx.lineTo(e + g, f + k); ctx.fill(); }
    } else {
      ctx.fillStyle = '#b8a888'; ctx.fillRect(e, f, g, k);
      const heads = what === 'two' ? [[0.34, 0.42, 1, '#4a3c2c'], [0.68, 0.46, 0.94, '#6b5a42']] : [[0.22, 0.44, 0.8, '#54442f'], [0.5, 0.36, 0.95, '#40331f'], [0.78, 0.45, 0.8, '#6b5a42'], [0.37, 0.66, 0.55, '#7a684c'], [0.64, 0.68, 0.5, '#5a4a34']];
      for (const [p, q, s, hex] of heads) { const r = k * 0.15 * s; ctx.fillStyle = hex; ctx.beginPath(); ctx.ellipse(e + g * p, f + k * q + r * 3, r * 1.7, r * 2.3, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(e + g * p - r * 1.7, f + k * q + r * 3 - 1, r * 3.4, k); ctx.fillStyle = '#d9c4a0'; ctx.beginPath(); ctx.arc(e + g * p, f + k * q, r, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = hex; ctx.beginPath(); ctx.arc(e + g * p, f + k * q - r * 0.25, r * 1.04, Math.PI, 0); ctx.fill(); }
    }
    ctx.restore();
  },
  clock(ctx, { x, y, w, h }) {
    ctx.fillStyle = '#4a2e1b'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#f4efe2'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#23201c'; ctx.lineWidth = 3;
    for (let i = 0; i < 12; i += 1) { const a = (i / 12) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x + w / 2 + Math.cos(a) * w * 0.34, y + h / 2 + Math.sin(a) * w * 0.34); ctx.lineTo(x + w / 2 + Math.cos(a) * w * 0.4, y + h / 2 + Math.sin(a) * w * 0.4); ctx.stroke(); }
  },
  /* What is on of an evening: somebody with the news. */
  news(ctx, { x, y, w, h }) {
    const sky = ctx.createLinearGradient(x, y, x + w, y + h); sky.addColorStop(0, '#5b9bd0'); sky.addColorStop(1, '#234f8c');
    ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#a9d2ea'; ctx.beginPath(); ctx.moveTo(x + w * 0.06, y + h * 0.3); for (const [a, b] of [[0.2, 0.16], [0.34, 0.24], [0.44, 0.2], [0.46, 0.42], [0.3, 0.52], [0.14, 0.46]]) ctx.lineTo(x + w * a, y + h * b); ctx.fill();
    const [cx, r] = [x + w * 0.68, h * 0.15];
    ctx.fillStyle = '#262c3a'; ctx.beginPath(); ctx.ellipse(cx, y + h * 0.84, r * 2.1, r * 2, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f1ede2'; ctx.beginPath(); ctx.moveTo(cx - r * 0.5, y + h * 0.52); ctx.lineTo(cx + r * 0.5, y + h * 0.52); ctx.lineTo(cx, y + h * 0.78); ctx.fill();
    ctx.fillStyle = '#4a2f22'; ctx.beginPath(); ctx.ellipse(cx, y + h * 0.31, r * 1.05, r * 1.25, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e3ad88'; ctx.beginPath(); ctx.ellipse(cx, y + h * 0.36, r * 0.82, r * 1.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b63a30'; ctx.fillRect(x, y + h * 0.8, w, h * 0.2);
    ctx.fillStyle = '#f6f1e6'; ctx.fillRect(x + w * 0.06, y + h * 0.86, w * 0.52, h * 0.045); ctx.fillRect(x + w * 0.06, y + h * 0.93, w * 0.34, h * 0.03);
  },
  /* A page a day, torn off. */
  calendar(ctx, { x, y, w, h }) {
    ctx.fillStyle = '#f7f3e8'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#a63c34'; ctx.fillRect(x, y, w, h * 0.24);
    ctx.fillStyle = '#3a342c'; for (let r = 0; r < 4; r += 1) for (let k = 0; k < 7; k += 1) ctx.fillRect(x + w * (0.1 + k * 0.12), y + h * (0.36 + r * 0.15), w * 0.055, h * 0.06);
  },
};
const CELLS = [
  { kind: 'carpet', key: 'carpet', w: 384, h: 192, arg: ['#8c2a2c', '#e2c98d', '#d9a441'] },
  { kind: 'carpet', key: 'carpet2', w: 320, h: 192, arg: ['#2f4a63', '#d9c79a', '#b9503a'] },
  { kind: 'photo', key: 'photo:two', w: 128, h: 160, arg: 'two' },
  { kind: 'photo', key: 'photo:all', w: 192, h: 144, arg: 'all' },
  { kind: 'photo', key: 'photo:hills', w: 192, h: 144, arg: 'hills' },
  { kind: 'clock', w: 96, h: 96 },
  { kind: 'calendar', w: 96, h: 128 },
  { kind: 'news', w: 160, h: 96 },
];

/* Stone laid by hand and limewashed every other spring; and what the cellar's
   floor is, which is old brick laid flat. */
function limeCanvas() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c9c2b2'; ctx.fillRect(0, 0, 256, 512);
  let n = 1;
  for (let y = 0; y < 512;) {
    const h = 34 + noise(n) * 22;
    for (let x = -noise(n + 3) * 60; x < 256;) {
      const w = 46 + noise(n * 1.7) * 52; n += 1;
      const v = 206 + Math.round(noise(n * 2.3) * 22);
      ctx.fillStyle = `rgb(${v},${v - 5},${v - 17})`;
      ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 9); ctx.fill();
      x += w;
    }
    y += h;
  }
  // The wash has come off low down, where it is damp.
  for (let k = 0; k < 90; k += 1) { const y = 512 - noise(k * 3.3) ** 2 * 230; ctx.fillStyle = `rgba(110,98,78,${0.05 + noise(k) * 0.07})`; ctx.beginPath(); ctx.ellipse(noise(k * 7.1) * 256, y, 14 + noise(k * 5) * 30, 8 + noise(k * 9) * 16, 0, 0, Math.PI * 2); ctx.fill(); }
  return c;
}
function brickCanvas() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6f5d4b'; ctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r += 1) for (let k = -1; k < 4; k += 1) {
    const v = noise(r * 9 + k * 3 + 1); const s = 128 + Math.round(v * 34);
    ctx.fillStyle = `rgb(${s},${Math.round(s * 0.7)},${Math.round(s * 0.54)})`;
    ctx.fillRect(k * 64 + (r % 2 ? 32 : 0) + 2, r * 32 + 2, 60, 28);
  }
  return c;
}
function lawnCanvas() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6f9a48'; ctx.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2600; k += 1) {
    const [x, y, s] = [noise(k * 1.3) * 256, noise(k * 2.9) * 256, noise(k * 5.1)];
    ctx.fillStyle = s < 0.5 ? 'rgba(58,92,34,0.4)' : 'rgba(158,190,96,0.34)';
    ctx.fillRect(x, y, 1.4, 5 + s * 6);
  }
  return c;
}

const WALLS = {
  long: { wall: '#e6d3a6', dado: '#8d6440', rail: '#6d4a2d', pattern: 'floral', bloom: '#b3543f', bloom2: '#c98a3a', leaf: '#7f8a55' },
  back: { wall: '#dfe5d3', dado: '#efe9dc', rail: '#cfd6bf', pattern: 'floral', bloom: '#8aa36f', bloom2: '#c9a24e', leaf: '#9db08a' },
  front: { wall: '#dbe0e8', dado: '#efe9dc', rail: '#d7cdb8', pattern: 'floral', bloom: '#c97a92', bloom2: '#7f97c4', leaf: '#8aa07a' },
  hall: { wall: '#e0c995', dado: '#87967a', rail: '#66745a' },
  kitchen: { wall: '#e4e7d8', dado: '#8fb3aa', rail: '#f4f1e6', clean: true },
  living: { wall: '#eadfc6', dado: '#8d6440', rail: '#6d4a2d' },
};

/* -------------------------------------------------------------------- */
/* Walls, windows and doors                                              */
/* -------------------------------------------------------------------- */

/** A box standing somewhere, turned: x across it, z towards its front. */
const turnedKit = (kit, x, z, yaw) => {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return (colour, [x0, x1], [y0, y1], [z0, z1]) => {
    const [a, b] = [(x0 + x1) / 2, (z0 + z1) / 2];
    kit.parts.atlas.push(placed(paint(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), kit.sw(colour)), x + a * c + b * s, (y0 + y1) / 2, z - a * s + b * c, yaw));
  };
};
/** Something flat with a picture on it, on a wall: `side` is k (behind), l or r. */
function hang(kit, side, u, y, w, h, uv, edge = 'walnutDark') {
  const g = labelledBox(w, h, 0.025, { front: uv, back: kit.sw(edge) }, kit.sw(edge));
  if (side === 'k') kit.parts.atlas.push(placed(g, u, y, K + 0.014));
  else kit.parts.atlas.push(placed(g, side === 'l' ? L + 0.014 : R - 0.014, y, u, side === 'l' ? Math.PI / 2 : -Math.PI / 2));
}

/** The picture on a television, a hair before its glass: there when it is on. */
function telly(kit, x, y, z, yaw, w, h) {
  const g = new THREE.PlaneGeometry(w, h).toNonIndexed(); const uv = g.getAttribute('uv'); const { u0, u1, v0, v1 } = kit.A.uv.news;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  kit.parts.telly.push(placed(g.translate(0, 0, 0.058), x, y, z, yaw));
}

/* The walls all round and between, and the floor. What is cut away is capped
   dark, as a model's walls are. */
function shell(kit, floor) {
  const high = HIGH[floor];
  const up = floor === 'up';
  const { parts, block } = kit;
  const into = (room) => (parts[`wall-${room}`] ??= []);
  // `hu` is where the room at the back ends, and `bv` where the long one begins.
  const [bv, fv, hu, nv] = up ? [-1.85, 1.85, -1.76, 0.2] : [K, 1.85, 0.6, 0.2];
  const face = up ? ['back', 'hall', 'long', 'front', 'hall'] : ['kitchen', 'living', 'living', 'lime', 'lime'];
  // Behind, from left to right; down the left; and down the right.
  into(face[0]).push(wallQuad(L, K, hu, K, 0, high));
  into(face[1]).push(wallQuad(hu, K, R, K, 0, high));
  into(face[3]).push(wallQuad(L, F, L, nv, 0, high));
  into(face[0]).push(wallQuad(L, nv, L, K, 0, high));
  if (bv > K) into(face[1]).push(wallQuad(R, K, R, bv, 0, high));
  into(face[2]).push(wallQuad(R, bv, R, fv, 0, high));
  into(face[4]).push(wallQuad(R, fv, R, F, 0, high));
  block('cut', [HL, HR], [high, high + 0.03], [HK, K]);
  block('cut', [HL, L], [high, high + 0.03], [K, HF]);
  block('cut', [R, HR], [high, high + 0.03], [K, HF]);
  block('cut', [HL, L], [CUT.front, high], [F, HF]);
  block('cut', [R, HR], [CUT.front, high], [F, HF]);
  // In front, cut down; with a gap in it where the door is.
  const [door] = Object.values(HOUSE.doors).filter((d) => d.floor === floor && d.side > 0);
  const plaster = up ? 'cream2' : 'lime';
  for (const [a, b] of [[L, door.u - door.w / 2], [door.u + door.w / 2, R]]) {
    block(plaster, [a, b], [0, CUT.front], [F, HF]);
    block('cut', [a, b], [CUT.front, CUT.front + 0.03], [F, HF]);
  }
  // Between the rooms.
  for (const { a, b, door: gap } of HOUSE.walls[floor]) {
    const along = a[1] === b[1];
    const [from, to] = along ? [a[0], b[0]] : [a[1], b[1]];
    const at = along ? a[1] : a[0];
    const ends = [Math.max(from, along ? L : K), Math.min(to, along ? R : F)];
    const pieces = gap ? [[ends[0], from + gap[0] - gap[1] / 2], [from + gap[0] + gap[1] / 2, ends[1]]] : [ends];
    for (const [p, q] of pieces) {
      const [xs, zs] = along ? [[p, q], [at - t2, at + t2]] : [[at - t2, at + t2], [p, q]];
      block(plaster, xs, [0, CUT.inner], zs);
      block('cut', xs, [CUT.inner, CUT.inner + 0.03], zs);
      kit.solid('wall', [xs[0], xs[1]], [zs[0], zs[1]], high);
    }
    if (!gap) continue;
    // Its frame, as high as a door is; and a sill.
    const lintel = up ? 2.05 : 1.85;
    for (const s of [-1, 1]) {
      const p = from + gap[0] + s * (gap[1] / 2 + 0.02);
      const [xs, zs] = along ? [[p - 0.03, p + 0.03], [at - 0.08, at + 0.08]] : [[at - 0.08, at + 0.08], [p - 0.03, p + 0.03]];
      block(up ? 'white' : 'plankDark', xs, [0, lintel], zs);
    }
    const [p, q] = [from + gap[0] - gap[1] / 2 - 0.05, from + gap[0] + gap[1] / 2 + 0.05];
    const [xs, zs] = along ? [[p, q], [at - 0.08, at + 0.08]] : [[at - 0.08, at + 0.08], [p, q]];
    block(up ? 'white' : 'plankDark', xs, [lintel, lintel + 0.07], zs);
    block(up ? 'oak' : 'stone', xs, [0, 0.012], zs);
  }
  // What she walks into is thicker than what is seen: nobody goes through it.
  kit.solid('outside', [HL - 1, HR + 1], [HK - 1, K], high);
  kit.solid('outside', [HL - 1, HR + 1], [F, HF + 1], high);
  kit.solid('outside', [HL - 1, L], [HK, HF], high);
  kit.solid('outside', [R, HR + 1], [HK, HF], high);
}

/** A window in one of the walls that stand, with what is outside it: nothing but
    the light. Upstairs it has a sill and curtains; below it is a slit with bars. */
function windowIn(kit, side, u, floor, cloth = 'lace') {
  const up = floor === 'up';
  const [w, y0, y1] = up ? [0.95, 0.82, 2.18] : [0.72, 1.44, 1.9];
  const put = side === 'k' ? turnedKit(kit, u, K, 0) : turnedKit(kit, side === 'l' ? L : R, u, side === 'l' ? Math.PI / 2 : -Math.PI / 2);
  const g = new THREE.PlaneGeometry(w, y1 - y0).toNonIndexed();
  const [x, z, yaw] = side === 'k' ? [u, K + 0.012, 0] : side === 'l' ? [L + 0.012, u, Math.PI / 2] : [R - 0.012, u, -Math.PI / 2];
  kit.parts.sky.push(placed(g, x, (y0 + y1) / 2, z, yaw));
  const trim = up ? 'white' : 'plankDark';
  for (const s of [-1, 1]) put(trim, [s * (w / 2 + 0.03) - 0.035, s * (w / 2 + 0.03) + 0.035], [y0 - 0.06, y1 + 0.06], [0, 0.05]);
  for (const y of [y0 - 0.03, y1 + 0.03]) put(trim, [-w / 2, w / 2], [y - 0.035, y + 0.035], [0, 0.05]);
  if (!up) { for (const b of [-0.2, 0, 0.2]) put('iron', [b - 0.012, b + 0.012], [y0, y1], [0.012, 0.03]); return; }
  put(trim, [-0.02, 0.02], [y0, y1], [0.01, 0.04]);
  put(trim, [-w / 2, w / 2], [y1 - 0.42, y1 - 0.38], [0.01, 0.04]);
  put(trim, [-w / 2 - 0.1, w / 2 + 0.1], [y0 - 0.1, y0 - 0.06], [0, 0.16]);
  // A rod, and a curtain drawn back to each end of it, in folds.
  put('walnutDark', [-w / 2 - 0.24, w / 2 + 0.24], [y1 + 0.16, y1 + 0.19], [0.07, 0.1]);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k += 1) { const c = s * (w / 2 + 0.17 - k * 0.075); put(cloth, [c - 0.034, c + 0.034], [y0 - 0.2, y1 + 0.17], [0.055 + (k % 2) * 0.03, 0.09 + (k % 2) * 0.03]); }
  put('terracotta', [-0.28, -0.14], [y0 - 0.06, y0 + 0.06], [0.05, 0.15]);
  put('leaf', [-0.3, -0.12], [y0 + 0.06, y0 + 0.2], [0.03, 0.16]); put('berry', [-0.27, -0.22], [y0 + 0.18, y0 + 0.23], [0.12, 0.17]);
}

/** The door in the wall behind; the one in front is a gap, with its frame cut. */
function doorsOut(kit, floor) {
  const up = floor === 'up';
  const sill = up ? 0 : RISE; // the last of the three steps down: the other two are outside
  for (const d of Object.values(HOUSE.doors)) {
    if (d.floor !== floor) continue;
    const front = d.side > 0;
    const [a, b] = [d.u - d.w / 2, d.u + d.w / 2];
    if (!front) {
      const top = up ? 2.08 : 2.09;
      kit.block(up ? 'walnut' : 'plank', [a, b], [sill, top], [K, K + 0.04]);
      if (up) {
        kit.parts.sky.push(new THREE.PlaneGeometry(d.w - 0.3, 0.78).toNonIndexed().translate(d.u, 1.5, K + 0.046));
        kit.block('walnutDark', [a + 0.12, b - 0.12], [0.16, 0.86], [K + 0.04, K + 0.05]);
      } else for (let k = 1; k < 4; k += 1) kit.block('plankDark', [a + k * d.w / 4 - 0.008, a + k * d.w / 4 + 0.008], [sill, top], [K + 0.04, K + 0.045]);
      for (const x of [a - 0.05, b + 0.05]) kit.block(up ? 'white' : 'plankDark', [x - 0.05, x + 0.05], [sill, top + 0.05], [K, K + 0.07]);
      if (up) kit.block('white', [a - 0.1, b + 0.1], [top, top + 0.1], [K, K + 0.07]);
      kit.block('brass', [b - 0.13, b - 0.08], [sill + 0.95, sill + 1.08], [K + 0.04, K + 0.1]);
    } else {
      for (const x of [a, b]) kit.block(up ? 'white' : 'plankDark', [x - 0.05, x + 0.05], [0, CUT.front + 0.14], [F - 0.02, HF + 0.02]);
      kit.block('stone', [a, b], [0, up ? 0.02 : sill], [F, HF]);
    }
    kit.parts.atlas.push(placed(topLabelled(d.w - 0.1, 0.012, 0.5, kit.A.uv.mat, kit.sw('coir')), d.u, 0.007, front ? F - 0.36 : K + 0.36));
  }
}
const TALL = 1.62; // from her crown to her heels, lying down
/** The step down into the cellar that somebody is on there, or next to. */
export function stepsBy(u, v) {
  for (const d of Object.values(HOUSE.doors)) { const s = d.side > 0 ? F - v : v - K; if (d.floor === 'low' && Math.abs(u - d.u) < d.w / 2 + 0.12 && s < SILL.end + 0.9) return { s, u: 0, v: -d.side, f: SILL }; }
  return null;
}
/** And how far above its floor they are there. */
export const stepsUp = (u, v) => { const q = stepsBy(u, v); return q ? q.f.up(q.s) : 0; };

/* What is round the house: grass, as far as one would look; and above, the front
   of it down to that, and the stair one came up by. */
function around(kit, floor) {
  const up = floor === 'up';
  const y = up ? -BENEATH : PLAN.house.down;
  const [X, Z] = [11, 9.5];
  const ring = (x0, z0, x1, z1, a) => {
    const g = new THREE.BufferGeometry();
    // Each corner of the four pieces: at the house it is grass, and further off nothing.
    const p = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z], i) => ({ x, z, a: a[i] }));
    const q = [p[0], p[3], p[2], p[0], p[2], p[1]];
    g.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap((c) => [c.x, y, c.z]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(q.flatMap((c) => [c.x / 2.2, -c.z / 2.2]), 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(q.flatMap((c) => [1, 1, 1, c.a]), 4));
    g.computeVertexNormals();
    kit.parts.lawn.push(g);
  };
  // Before the half cellar's door it is dug out, and there are the two steps.
  const { area: [p0, p1, , p2], step: [s0, , , s1] } = HOUSE.porches.front;
  if (up) ring(HL, HF, HR, HF + 2.6, [1, 1, 0.7, 0.7]);
  else {
    ring(HL, HF, p0, HF + 2.6, [1, 1, 0.7, 0.7]); ring(p1, HF, HR, HF + 2.6, [1, 1, 0.7, 0.7]); ring(p0, s1, p1, HF + 2.6, [0.8, 0.8, 0.7, 0.7]); ring(p0, p2, s0, s1, [0.85, 0.85, 0.8, 0.8]);
    kit.block('stone', [p0, p1], [-0.02, RISE], [HF, p2]); kit.block('slate', [s0, p1], [-0.02, 2 * RISE], [p2, s1]);
    // The low wall round it, sawn off as the stair is.
    kit.block('limeDark', [p0, p0 + 0.12], [0, y + 0.16], [HF, p2]); kit.block('limeDark', [p0, s0], [0, y + 0.16], [p2 - 0.12, p2]);
    kit.block('walnut', [p0 + 0.17, p0 + 0.47], [RISE, RISE + 0.44], [HF + 0.17, HF + 1.19]);
  }
  ring(HL, HF + 2.6, HR, Z, [0.7, 0.7, 0, 0]);
  ring(HL, -Z, HR, HK, [0, 0, 1, 1]);
  ring(-X, HK, HL, HF, [0, 1, 1, 0]); ring(HR, HK, X, HF, [1, 0, 0, 1]);
  ring(-X, -Z, HL, HK, [0, 0, 1, 0]); ring(HR, -Z, X, HK, [0, 0, 0, 1]);
  ring(-X, HF, HL, HF + 2.6, [0, 1, 0.7, 0]); ring(HR, HF, X, HF + 2.6, [1, 0, 0, 0.7]);
  ring(-X, HF + 2.6, HL, Z, [0, 0.7, 0, 0]); ring(HR, HF + 2.6, X, Z, [0.7, 0, 0, 0]);
  const { u, w, deck, run, n } = HOUSE.stairs.front;
  const [a, b] = [u - w / 2, u + w / 2];
  if (!up) {
    // The foot of the stair, sawn off, so as not to be in the way of looking in.
    kit.block('stone', [a, b], [RISE, y + 0.2], [HF, HF + STAIR_OUT]);
    kit.block('slate', [a + 0.03, b - 0.03], [y + 0.2, y + 0.23], [HF, HF + STAIR_OUT - 0.03]);
    const [, r] = HOUSE.landings.front;
    kit.block('stone', [b, r], [y, y + 0.2], [HF, HF + deck]); kit.block('slate', [b - 0.03, r - 0.03], [y + 0.2, y + 0.23], [HF, HF + deck - 0.03]);
    return;
  }
  kit.block('plasterLow', [HL, HR], [y, -0.14], [F, HF]);
  kit.block('plaster2', [HL - 0.05, HR + 0.05], [-0.14, 0], [F, HF + 0.05]);
  // The landing, and to the left of it a balcony; what is below that is in its shade, behind a low wall.
  const [l, r, , edge] = HOUSE.landings.front;
  kit.block('stone', [a, r], [y, -0.01], [HF, edge]); kit.block('stone', [l, a], [-0.16, -0.01], [HF, edge]);
  kit.block('slate', [l, a], [y, y + 0.02], [HF, edge]);
  kit.block('limeDark', [l, l + 0.12], [y, y + 0.5], [HF, edge]); kit.block('limeDark', [l, s0], [y, y + 0.5], [edge - 0.12, edge]);
  for (const x of [l + 0.06, s0 - 0.06]) kit.block('white', [x - 0.05, x + 0.05], [y + 0.5, -0.16], [edge - 0.11, edge - 0.01]);
  const bar = (x, z) => kit.block('white', [x - 0.012, x + 0.012], [0, 0.86], [z - 0.012, z + 0.012]);
  for (let k = 0; k < 8; k += 1) for (const x of [l + 0.05, r - 0.05]) bar(x, HF + 0.06 + (k * (deck - 0.11)) / 7);
  for (let k = 1; k < 13; k += 1) bar(l + 0.05 + (k * (a - l)) / 13, edge - 0.05); bar((b + r) / 2, edge - 0.05);
  for (const [xs, zs] of [[[l + 0.03, l + 0.07], [HF, edge - 0.03]], [[r - 0.07, r - 0.03], [HF, edge - 0.03]], [[l + 0.03, a + 0.06], [edge - 0.07, edge - 0.03]], [[b - 0.06, r - 0.03], [edge - 0.07, edge - 0.03]]]) kit.block('white', xs, [0.84, 0.885], zs);
  for (let i = 0; i < n - 1; i += 1) kit.block(i % 2 ? 'stone' : 'plaster2', [a, b], [y, y + BENEATH * (1 - (i + 1) / n)], [HF + deck + i * run, HF + deck + (i + 1) * run]);
  for (const x of [a + 0.04, b - 0.04]) {
    for (let k = 0; k < 10; k += 1) {
      const at = (i) => edge + (i * (STAIR_OUT - deck - 0.06)) / 9;
      const z = at(k);
      const foot = -BENEATH * ((z - edge) / (STAIR_OUT - deck));
      kit.block('white', [x - 0.012, x + 0.012], [foot, foot + 0.86], [z - 0.012, z + 0.012]);
      if (k < 9) {
        const z1 = at(k + 1); const f1 = -BENEATH * ((z1 - edge) / (STAIR_OUT - deck));
        const long = Math.hypot(z1 - z, f1 - foot);
        kit.parts.atlas.push(paint(new THREE.BoxGeometry(0.045, 0.045, long), kit.sw('white')).rotateX(-Math.atan2(f1 - foot, z1 - z)).translate(x, (foot + f1) / 2 + 0.86, (z + z1) / 2));
      }
    }
  }
}

/* -------------------------------------------------------------------- */
/* One floor of it                                                       */
/* -------------------------------------------------------------------- */

/** `floor` is 'up' or 'low'. What comes back is what a shop's room is, as far as
    she and the camera are concerned; but it has two doors, and is walked about in
    by the town's sums (`filed`), since a house here does not stand square to
    anything but its street. */
export function buildFloor(floor, { anisotropy = 1, shadows = false, rich = false } = {}) {
  const up = floor === 'up';
  const spec = {
    id: `house-${floor}`, cells: CELLS, draw: DRAWN, paint: PAINT,
    colours: { paint: '#8fb3aa', trim: '#f4f1e6' },
  };
  const kit = makeKit(makeAtlas(spec));
  Object.assign(kit.parts, { sky: [], lawn: [], telly: [], lacquer: [] });
  shell(kit, floor);
  doorsOut(kit, floor);
  around(kit, floor);
  const windows = [];
  const h = { kit, turned: (x, z, yaw) => turnedKit(kit, x, z, yaw), hang: (...a) => hang(kit, ...a), window: (side, u, cloth) => { windows.push([side, u]); windowIn(kit, side, u, floor, cloth); }, telly: (...a) => telly(kit, ...a) };
  const made = furnish(h, floor);
  // The floors of the rooms: boards above, and tiles by the back door; below old
  // brick, and tiles where there is cooking, and boards where there is sitting.
  const lay = (key, [x0, x1, z0, z1]) => (kit.parts[key] ??= []).push(floorQuad(x0, x1, z0, z1, 0, 1.6));
  if (up) {
    lay('boards', [-1.76, HR, 1.85, F]); lay('boards', [0.6, R, -1.85, 1.85]); lay('boards', [L, -1.76, 0.2, F]); lay('boards', [-1.76, 0.6, 0.2, 1.85]);
    lay('boards', [L, -1.76, K, 0.2]); lay('boards', [-1.76, 0.6, -1.85, 0.2]); lay('tiles', [-1.76, R, K, -1.85]);
  } else {
    lay('brick', [-1.76, HR, 1.85, F]); lay('brick', [L, -1.76, 0.2, F]); lay('brick', [-1.76, 0.6, 0.2, 1.85]);
    lay('tiles', [L, 0.6, K, 0.2]); lay('boards', [0.6, R, K, 1.85]);
  }

  const material = (name, opts, feel = null) => {
    const m = new THREE.MeshStandardMaterial({ name: `indoors-${name}`, roughness: 0.84, metalness: 0, ...opts });
    m.toneMapped = false;
    if (rich && feel) handled(m, feel);
    return m;
  };
  const atlas = new THREE.CanvasTexture(kit.A.canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = anisotropy;
  const mats = {
    atlas: () => material('atlas', { map: atlas, roughness: 0.76, shadowSide: THREE.DoubleSide }, 'atlas'), // of `outsides` only
    front: () => mats.atlas,
    boards: () => material('boards', { map: tiled(floorCanvas(), anisotropy) }, 'floor'),
    tiles: () => material('tiles', { map: tiled(checkerCanvas('#d9cfb8', '#a9b9ab'), anisotropy), roughness: 0.55 }, 'floor'),
    brick: () => material('brick', { map: tiled(brickCanvas(), anisotropy), roughness: 0.95 }, 'floor'),
    lawn: () => material('lawn', { map: tiled(lawnCanvas(), anisotropy), roughness: 1, vertexColors: true, transparent: true, depthWrite: false }),
    glow: () => material('glow', { color: 0xfff1d6, emissive: 0xffc77a, emissiveIntensity: 1, polygonOffset: true, polygonOffsetFactor: 1 }), // as in interiors.js
    glass: () => material('glass', { color: 0xe6f2f2, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
    lacquer: () => material('lacquer', { color: 0x0c0c0f, roughness: 0.24 }), // a piano
    flame: () => material('flame', { color: 0x5a2a0c, emissive: 0xff8a2c, emissiveIntensity: 1.7 }),
    sky: () => { const m = new THREE.MeshBasicMaterial({ name: 'indoors-sky' }); m.toneMapped = false; return m; },
    telly: () => { const m = new THREE.MeshBasicMaterial({ name: 'indoors-telly', map: atlas }); m.toneMapped = false; return m; },
  };
  for (const [room, colours] of Object.entries(WALLS)) mats[`wall-${room}`] = () => material(`wall-${room}`, { map: tiled(wallCanvas(colours), anisotropy, false), roughness: 0.93 }, 'wall');
  mats['wall-lime'] = () => material('wall-lime', { map: tiled(limeCanvas(), anisotropy, false), roughness: 0.96 }, 'wall');

  const group = new THREE.Group();
  group.name = `indoors:${floor}`;
  const [gx, gz] = houseToTown(0, 0);
  group.position.set(gx, 0, gz);
  group.rotation.y = LOT.yaw;
  let triangles = 0;
  const meshes = {};
  for (const [key, list] of Object.entries(kit.parts)) {
    if (!list.length) continue;
    const merged = mergeGeometries(['atlas', 'front'].includes(key) ? outsides(list) : list.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    for (const g of list) g.dispose();
    if (typeof mats[key] === 'function') mats[key] = mats[key]();
    const mesh = new THREE.Mesh(merged, mats[key]);
    mesh.name = `indoors-${floor}-${key}`;
    mesh.receiveShadow = !['glass', 'sky', 'lawn', 'telly'].includes(key);
    mesh.castShadow = key === 'atlas' || key === 'lacquer';
    if (key === 'glass') mesh.renderOrder = 1;
    if (key === 'lawn') mesh.renderOrder = -1;
    meshes[key] = mesh;
    group.add(mesh);
    triangles += merged.getAttribute('position').count / 3;
  }

  /* The light: a sky and floor for all of it, day from over the wall that is not
     there, a lamp in every room, and downstairs less of everything but lamps. */
  const hemi = new THREE.HemisphereLight(up ? 0xfff4e6 : 0xe8ecef, 0x5a4330, 1);
  const sun = new THREE.DirectionalLight(0xfff3df, 1.4);
  sun.position.set(3.2, 7.5, 5.5);
  group.add(hemi, sun, sun.target);
  if (shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 5.5, bottom: -5.5, near: 0.5, far: 18 });
    sun.shadow.bias = -0.001;
  }
  const lamps = made.lamps.map(([x, y, z]) => { const l = new THREE.PointLight(0xffcf8a, 3, 7, 2); l.position.set(x, y - 0.05, z); group.add(l); return l; });
  const candles = (made.candles ?? []).map(([x, y, z]) => { const l = new THREE.PointLight(0xffb060, 0, 3, 2); l.position.set(x, y + 0.12, z); group.add(l); return l; });

  const scene = new THREE.Scene();
  scene.name = `indoors-scene:${floor}`;
  scene.background = new THREE.Color(0x15110e);
  scene.add(group);
  group.updateMatrixWorld(true);

  /* What is in the way in here, filed as the town files it. */
  const filed = new Solids();
  for (const s of kit.solids) {
    const [x, z] = houseToTown((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2);
    filed.box(x, z, s.x1 - s.x0, s.z1 - s.z0, LOT.yaw, s.h, s.id);
  }
  const spot = (u, v) => { const [x, z] = houseToTown(u, v); return { x, z }; };
  const outWay = (side) => ({ x: side * Math.sin(LOT.yaw), z: side * Math.cos(LOT.yaw) });
  const doors = Object.entries(HOUSE.doors).filter(([, d]) => d.floor === floor).map(([id, d]) => {
    const { at, out, in: within } = doorSteps(id);
    return { id, u: d.u, side: d.side, half: d.w / 2, inside: spot(...within), outside: spot(...out), at: spot(...at), out: outWay(d.side) };
  });
  /* And from room to room: where the middle of each is, and how wide. */
  const doorways = HOUSE.walls[floor].filter((w) => w.door).map(({ a, b, door: [on, w] }) => (a[1] === b[1]
    ? { at: spot(a[0] + on, a[1]), out: outWay(1), half: w / 2 }
    : { at: spot(a[0], a[1] + on), out: { x: Math.cos(LOT.yaw), z: -Math.sin(LOT.yaw) }, half: w / 2 }));
  /* One piece of a step at a time, out of whatever it would be in. */
  const step = { x: 0, z: 0 };
  function move(fromX, fromZ, toX, toZ, r, out) {
    const [dx, dz] = [toX - fromX, toZ - fromZ];
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1));
    let [x, z] = [fromX, fromZ];
    for (let i = 0; i < n; i += 1) {
      filed.push(x + dx / n, z + dz / n, r, step);
      if (filed.hit(step.x, step.z, r - 0.01) && !filed.hit(x, z, r - 0.01)) break;
      ({ x, z } = step);
    }
    out.x = x; out.z = z;
  }
  const local = (x, z) => { const [u, v] = townToHouse(x, z); return { x: u, z: v }; };
  /** Where on the floor somebody means who looks from `eye` along `way`: up
      against a wall, if it is one of those that stand. */
  function under(eye, way) {
    const [u, v] = townToHouse(eye.x, eye.z); const [p, q] = townToHouse(eye.x + way.x, eye.z + way.z);
    const [du, dv] = [p - u, q - v];
    let far = way.y < -0.004 ? -eye.y / way.y : Infinity;
    for (const [from, by, wall, across, on, ends] of [[v, dv, K, u, du, [L, R]], [u, du, L, v, dv, [K, F]], [u, du, R, v, dv, [K, F]]]) {
      if (Math.abs(by) < 1e-6 || Math.sign(by) !== Math.sign(wall)) continue;
      const k = (wall - from) / by; const y = eye.y + way.y * k;
      const [hits, [a, b]] = [across + on * k, ends];
      if (k > 0 && k < far && y > 0 && y < HIGH[floor] && hits > a && hits < b) far = k;
    }
    return far < 60 ? { x: eye.x + way.x * far, z: eye.z + way.z * far } : null;
  }
  const holds = (x, z) => { const [u, v] = townToHouse(x, z); return u > L - 0.05 && u < R + 0.05 && v > K - 0.05 && v < F + 0.05; };
  /** Which room somebody is in who stands there. */
  function roomAt(x, z) {
    const [u, v] = townToHouse(x, z);
    const parts = HOUSE.parts[floor];
    return Object.keys(parts).find((id) => parts[id].some(([a, b, c, d]) => u >= a && u <= b && v >= c && v <= d)) ?? null;
  }

  const larder = made.jars ? buildLarder({ x: made.jars.at[0], z: made.jars.at[1] }) : null; if (larder) group.add(larder.group);
  /* At New Year there is a shaved tree upstairs, in the corner between the piano and the
     cupboard, if she has bought one (chichilaki.js). */
  const CORNER = [4.27, -0.9]; const tree = { is: null, coming: false, post: null };
  function shavings(there) {
    if (there && !tree.is && !tree.coming) {
      tree.coming = true;
      import('./chichilaki.js').then((m) => { tree.is = new THREE.Mesh(m.shaved(1.45, 3), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); tree.is.name = 'chichilaki'; tree.is.position.set(CORNER[0], 0, CORNER[1]); tree.is.visible = false; group.add(tree.is); }, () => { tree.coming = false; });
    }
    if (!tree.is || tree.is.visible === there) return;
    tree.is.visible = there;
    if (there) { const p = spot(...CORNER); tree.post = filed.post(p.x, p.z, 0.16, 1.4, 'chichilaki'); } else if (tree.post) { filed.drop(tree.post); tree.post = null; }
  }
  let lit = 0; let clock = 0;
  const day = new THREE.Color('#d7e8f3'); const night = new THREE.Color('#1c2740');
  const green = new THREE.Color(0xffffff); const white = new THREE.Color('#eef2f6');
  /** `dark` is nought by day and one at midnight, `dt` seconds, `season` what lies
      on the grass. */
  function update(dark, dt, season = 'summer', hour = 12, { kept, holiday = null } = {}) {
    larder?.show(kept?.jars); if (up) shavings(holiday !== null && !!kept?.chichilaki);
    lit = lampsLit(dark);
    clock += Math.min(dt, 0.25);
    sun.intensity = (0.16 + 1.5 * (1 - lit)) * (up ? 1 : 0.62);
    hemi.intensity = (0.5 + 0.55 * (1 - lit)) * (up ? 1 : 0.8);
    // Down there one needs a lamp at noon as well.
    const least = up ? 0.12 : 0.42;
    lamps.forEach((l, i) => { l.intensity = 9 * (least + (1 - least) * lit) * made.power * made.lamps[i][3]; });
    if (mats.glow.isMaterial) mats.glow.emissiveIntensity = 0.8 + 2.2 * Math.max(lit, least);
    if (mats.flame.isMaterial) mats.flame.emissiveIntensity = 1.7 + 0.25 * Math.sin(clock * 13.7) * Math.sin(clock * 5.1);
    candles.forEach((l) => { l.intensity = (0.5 + 0.7 * lit) * (0.86 + 0.14 * Math.sin(clock * 13.7) * Math.sin(clock * 5.1)); });
    // It is on when the lamps are; and what is on keeps still.
    if (meshes.telly) meshes.telly.visible = lit > 0.5;
    mats.sky.color.copy(day).lerp(night, Math.min(1, dark * 1.4));
    mats.lawn.color.copy(season === 'winter' ? white : green).multiplyScalar(season === 'winter' ? 1.7 : season === 'autumn' ? 0.9 : 1).multiplyScalar(1 - 0.82 * Math.min(1, dark * 1.2));
  }
  update(0, 0);

  /** `turn` is how far round from the front it looks out; `back` and `aside` where she is put when she has done. */
  function at([x, z], turn, { in: near, back, aside = 0, ...more }) {
    const [s, c] = [Math.sin(turn), Math.cos(turn)]; const to = (along, off) => spot(x + along * c + off * s, z - along * s + off * c); const p = to(0, 0); const [a, o] = [to(1, 0), to(0, 1)];
    return { at: p, across: { x: a.x - p.x, z: a.z - p.z }, out: { x: o.x - p.x, z: o.z - p.z }, seat: { ...to(0, near), yaw: LOT.yaw + Math.PI + turn, high: 0.45, ...more, stand: to(aside, back) } };
  }
  const beds = HOUSE.beds.filter((b) => b.floor === floor).map((b) => ({ id: b.id, ...spot(...b.by), feet: spot(b.head[0] + Math.sin(b.turn) * TALL, b.head[1] + Math.cos(b.turn) * TALL), yaw: LOT.yaw + b.turn }));
  return {
    house: true, floor, scene, filed, middle: spot(0, 0), doors, doorways, move, under, holds, roomAt, toLocal: local, update,
    height: (x, z) => (up ? 0 : stepsUp(...townToHouse(x, z))), stair: (x, z) => (up ? null : facingTown(stepsBy(...townToHouse(x, z)))),
    underfoot: (x, z) => { const room = roomAt(x, z); return (up ? room === 'back hall' : room !== 'long') ? 'tile' : 'wood'; },
    beds,
    // Where one stands before what is put by, and where that is.
    // What she does something at: where it is, which way is along it and which way out of it, and where she is for that.
    piano: made.keys ? at(made.keys, 0, { in: 0.86, high: 0.5, back: 1.4 }) : null,
    stove: made.stove ? at(made.stove, Math.PI / 2, { in: 0.52, stands: true, back: 0.56, aside: 0.5 }) : null, // the gas, and the table, where she is on her feet
    board: made.board ? at(made.board, Math.PI, { in: 0.54, stands: true, back: 0.8, aside: 0 }) : null,
    shelves: made.shelves ? { ...spot(...made.shelves.by), at: spot(...made.shelves.at) } : null,
    jars: made.jars ? { ...spot(...made.jars.by), at: spot(made.jars.at[0], made.jars.at[1] + 0.2) } : null, // and before her own
    larder: () => larder?.state() ?? null, chichilaki: () => !!tree.is?.visible,
    stock() {}, atCounter: () => false,
    state: () => ({ lit, telly: meshes.telly?.visible ?? null, sun: sun.intensity, lamps: lamps.map((l) => l.intensity), sky: mats.sky.color.getHexString() }),
    report: {
      id: spec.id, name: up ? 'the house' : 'downstairs', floor, underfoot: up ? 'wood' : 'tile', triangles, draws: Object.keys(meshes).length,
      doors, furniture: [...new Set(kit.furniture)].filter((id) => !['wall', 'outside'].includes(id)), beds,
      stands: Object.fromEntries(kit.solids.map((s) => [s.id, [s.x0, s.x1, s.z0, s.z1, s.h]])), // what stands where, in the house's own frame
      windows,
      atlas: { width: kit.A.width, height: kit.A.height },
    },
  };
}
