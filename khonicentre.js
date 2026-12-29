/* khonicentre.js — the middle of Khoni, and what lights the town at night.
 *
 * The park with its fountain, St. George's in its garden, the theatre, the
 * museum, the town hall, the bazaar, the shops along the main road, two
 * blocks of flats and a guest house; and the lamps and wires along every
 * street. Where each stands is in khonisites.js.
 *
 * Khoni has all of these. None of them is drawn from the real one: they are
 * the kind of building it would be, in the way this game draws buildings.
 */
import * as THREE from 'three';
import { KIND } from './blocks.js';
import { madeOf } from './surfaces.js';
import { GREEN_NAMES, inside, toWorld, within } from './khonimap.js';
import { SITES, HIGH_STREET, BAZAAR, CORNER, OUTDOORS, STALLS_AT, corners, overlap } from './khonisites.js';
import { pane, roomOf } from './behind.js';
import { slatted } from './wares.js';
import { downpipe, putUp, washing } from './fittings.js';
import { buildStation } from './station.js';
import { buildLandmarks } from './landmarks.js';
import { dice, glazing, doorway, railFence, tree, standing, twoStorey, LEAF, ROOF, PLASTER, thrown } from './khonihomes.js';

const PALE = '#efe8d6';
const TRIM = '#fbf7ec';
const GREY = '#b9b4a8';
const STONE = '#d9c79e'; // the yellow stone churches are built of here
const STONE_DEEP = '#c4ae82';
const IRON = '#3d4347';
const WOOD = '#8a5f3b';
const PRODUCE = ['#d94f3d', '#e58a2f', '#e6c33c', '#7fae3f', '#7a3f73', '#b83a3a', '#efe2b8', '#4f8a3a'];
const CLOTH = ['#c9473c', '#3f7fb0', '#e0a63a', '#4d9a6a', '#f0ead8', '#a4548a'];
const GRAVEL = ['#d8cbb0', '#d2c4a6'];
madeOf('plaster', PALE, '#ecd9ad', '#e9c9a6', '#dfe2cf', '#d9cfb4', '#d8b49a', '#c9d3d6');
madeOf('painted', TRIM, '#e8e0cc', '#8d887c', '#5c6b70', '#8fa7a5', '#b98f6a', '#9fb4b4', '#d9d2bd', '#8c9c84', '#c7a27c', '#4f5a5f', '#2f5c52', '#6d3a34');
madeOf('concrete', GREY, '#cfc8b8', '#b3ab9b', '#9d988c', '#a9a597', '#b9b4a6', '#aaa598', '#b7b2a4', '#a39f94', '#c9cccb', '#d9d3c4', '#e6e1d3', '#bfb9aa', '#bdb3a0', '#b6ac99', '#c2b9a6');
madeOf('ashlar', STONE, STONE_DEEP, '#d6cdb8', '#cfd3cf', '#dcc9b0');
madeOf('sheet', '#8d7f74', '#7d8a86', '#9c5344', '#7fa3b5', '#dfe6e6');
madeOf('iron', IRON, '#d5d8d8', '#6f8fa0', '#c9cfd0', '#dfe3e3', '#7d8588', '#b08a3a');
madeOf('wood', WOOD, '#6b4226', '#5b3a24', '#6b2f2a', '#a9835a', '#8a6a48', '#c6a270', '#5d3a20', '#9a7247', '#a08a6c', '#8a7356');
madeOf('cloth', CLOTH, '#f4efe2');
madeOf('soil', '#6d5136');
madeOf('leaf', '#4f8a40');
madeOf('paving', '#b9af9c');
madeOf('gravel', GRAVEL);

/* -------------------------------------------------------------------- */
/* Signs                                                                 */
/* -------------------------------------------------------------------- */

/* What is written over each door: Georgian first, as it would be. */
const SIGNS = {
  townhall: ['მერია', 'TOWN HALL', '#23405f'],
  theatre: ['თეატრი', 'THEATRE', '#7a2f2b'],
  museum: ['მუზეუმი', 'MUSEUM', '#5a4a2f'],
  market: ['ბაზარი', 'BAZAAR', '#2f6b45'],
  guesthouse: ['სასტუმრო', 'GUEST HOUSE', '#355c7d'],
  school1: ['სკოლა №1', 'SCHOOL', '#7a4a2f'],
  school2: ['სკოლა №2', 'SCHOOL', '#7a4a2f'],
  hospital: ['საავადმყოფო', 'HOSPITAL', '#2f6f74'],
  police: ['პოლიცია', 'POLICE', '#23405f'],
  petrol: ['ბენზინი', 'PETROL', '#2f7d54'],
  bread: ['თონე', 'BREAD', '#a8622a'],
  pharmacy: ['აფთიაქი', 'PHARMACY', '#2f7d54'],
  shop: ['მაღაზია', 'SHOP', '#b23a32'],
  cafe: ['კაფე', 'CAFÉ', '#5b3a29'],
  khachapuri: ['ხაჭაპური', 'KHACHAPURI', '#c98a1e'],
  salon: ['სალონი', 'SALON', '#8d4b86'],
  post: ['ფოსტა', 'POST', '#c08a12'],
  bank: ['ბანკი', 'BANK', '#274b74'],
  books: ['წიგნები', 'BOOKS', '#3d5a6c'],
  flowers: ['ყვავილები', 'FLOWERS', '#a33d62'],
  meat: ['ხორცი', 'MEAT', '#8f2f2f'],
  wine: ['ღვინო', 'WINE', '#5e2340'],
  shoes: ['ფეხსაცმელი', 'SHOES', '#54473a'],
  sweets: ['საკონდიტრო', 'CAKES', '#b0567a'],
  clothes: ['ტანსაცმელი', 'CLOTHES', '#38706e'],
  canteen: ['სასადილო', 'CANTEEN', '#71602c'],
  station: ['ავტოსადგური', 'BUS STATION', '#2c5a86'],
  tickets: ['სალარო', 'TICKETS', '#2c5a86'],
  drinks: ['წყლები', 'DRINKS', '#27507f'],
  papers: ['გაზეთები', 'PAPERS', '#8f4d1c'],
  stand1: ['1 ქუთაისი', 'KUTAISI', '#2f5c52'],
  stand2: ['2 მარტვილი', 'MARTVILI', '#2f5c52'],
  stand3: ['3 სამტრედია', 'SAMTREDIA', '#2f5c52'],
  cheese: ['ყველი', 'CHEESE', '#a8791f'],
  honey: ['თაფლი', 'HONEY', '#a85f14'],
  spice: ['სანელებლები', 'SPICES', '#8e3a1c'],
  nuts: ['კაკალი', 'WALNUTS', '#5f4327'],
};
const TRADES = ['bread', 'pharmacy', 'shop', 'cafe', 'khachapuri', 'salon', 'post', 'bank', 'books', 'flowers', 'meat', 'wine', 'shoes', 'sweets', 'clothes', 'canteen', 'shop'];
const SIGN_W = 384;
const SIGN_H = 72;
const SIGN_ROWS = Math.ceil(Object.keys(SIGNS).length / 2);
const FONT = '"Noto Sans Georgian", "Sylfaen", "BPG Glaho", "DejaVu Sans", system-ui, sans-serif';

function signTexture(anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = SIGN_W * 2;
  canvas.height = SIGN_H * SIGN_ROWS;
  const ctx = canvas.getContext('2d');
  Object.values(SIGNS).forEach(([ka, en, back], i) => {
    const x = (i % 2) * SIGN_W;
    const y = Math.floor(i / 2) * SIGN_H;
    ctx.fillStyle = back;
    ctx.fillRect(x, y, SIGN_W, SIGN_H);
    ctx.fillStyle = '#fff8e6';
    ctx.textBaseline = 'middle';
    const fit = (text, size, weight, width) => {
      let s = size;
      do { ctx.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (ctx.measureText(text).width > width && s > 12);
    };
    fit(ka, 46, 'bold', SIGN_W * 0.58);
    ctx.textAlign = 'left';
    ctx.fillText(ka, x + 18, y + SIGN_H * 0.52);
    fit(en, 25, 'bold', SIGN_W * 0.31);
    ctx.textAlign = 'right';
    ctx.globalAlpha = 0.85;
    ctx.fillText(en, x + SIGN_W - 18, y + SIGN_H * 0.54);
    ctx.globalAlpha = 1;
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

class SignPainter {
  constructor() { this.pos = []; this.uv = []; this.names = Object.keys(SIGNS); }

  /** A sign on the front of whatever `pen` is drawing, `z` out from it. */
  put(pen, id, x, y, z, w) {
    const i = this.names.indexOf(id);
    const h = (w * SIGN_H) / SIGN_W;
    const p = [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]]
      .map(([a, b]) => { const [u, v] = pen.world(a, z); return [u, pen.y + b, v]; });
    const u0 = (i % 2) / 2 + 0.002;
    const v1 = 1 - Math.floor(i / 2) / SIGN_ROWS - 0.001;
    const t = [[u0, v1 - 1 / SIGN_ROWS + 0.002], [u0 + 0.496, v1 - 1 / SIGN_ROWS + 0.002], [u0 + 0.496, v1], [u0, v1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { this.pos.push(...p[k]); this.uv.push(...t[k]); }
    // Its board, a little bigger, for it to be painted on.
    pen.box(x, y - 0.06, z - 0.06, w + 0.12, h + 0.12, 0.1, '#e8e0cc', 'kB');
  }

  build(anisotropy) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.computeVertexNormals();
    const map = signTexture(anisotropy);
    const mat = new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.45, name: 'khoni-signs' });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'signs';
    return mesh;
  }
}

/* -------------------------------------------------------------------- */
/* Pieces                                                                */
/* -------------------------------------------------------------------- */

/** A bench, its back to -z, and the place on it. */
export function bench(pen, solids, list, x, z, yaw) {
  const b = pen.from(x, z, yaw);
  b.box(0, 0.4, 0.02, 1.7, 0.07, 0.42, WOOD, 'B');
  b.box(0, 0.62, -0.22, 1.7, 0.3, 0.06, WOOD, 'B');
  for (const s of [-1, 1]) {
    b.box(s * 0.68, 0, 0, 0.09, 0.4, 0.4, IRON, 't');
    b.box(s * 0.68, 0.4, -0.23, 0.07, 0.5, 0.07, IRON);
  }
  const [wx, wz] = b.world(0, 0);
  const turned = Math.atan2(b.s, b.c);
  solids.box(wx, wz, 1.7, 0.5, turned, 0.9, 'bench');
  list.push({ x: wx, z: wz, yaw: turned, seats: 2, back: true });
}

const LAMP = KIND.lamp();

/** A lamp of the park's sort: a globe on an iron post. */
function lampPost(pen, solids, lamps, x, z, h = 3.1) {
  pen.box(x, 0, z, 0.3, 0.22, 0.3, IRON);
  pen.drum(x, 0.2, z, 0.075, 0.05, h - 0.2, IRON, 6, false);
  pen.of(LAMP).ball(x, h + 0.18, z, 0.24, 0.25, 0.24, '#f4ecd2').of(1);
  pen.box(x, h + 0.42, z, 0.22, 0.05, 0.22, IRON, 'B');
  const [wx, wz] = pen.world(x, z);
  solids.post(wx, wz, 0.16, h, 'lamp');
  lamps.push({ x: wx, z: wz, y: h, r: 3.6, globe: true });
}

/* Paving in front of a door, `w` wide and `deep` out from `z`. It lies under
   the pavement and the road, which cover what of it reaches them. */
function apron(blocks, pen, w, z, deep, hex = '#c2b9a6') {
  blocks.flat('ground', pen.world(-w / 2, z), pen.world(w / 2, z), pen.world(w / 2, z + deep), pen.world(-w / 2, z + deep), 0.028, hex);
}

function flowerbed(pen, near, x, z, r, roll) {
  pen.drum(x, 0, z, r, r - 0.08, 0.16, GREY, 9);
  pen.drum(x, 0.16, z, r - 0.14, r - 0.3, 0.05, '#6d5136', 9);
  const { grove } = pen.blocks;
  if (grove) { grove.plant(roll.pick(['pinks', 'golds', 'daisies']), [pen.wx(x, z), 0.18, pen.wz(x, z)], { h: (r - 0.2) * 2, yaw: roll() * 6, seed: Math.floor(roll() * 999) }); thrown(roll, 11); return; }
  const colour = roll.pick([['#e6503c', '#f2c641'], ['#d94f8a', '#f6efe0'], ['#8a5cc4', '#f2c641'], ['#f08a3c', '#fff3d8']]);
  for (let i = 0; i < 13; i += 1) {
    const a = i * 2.4;
    const q = (r - 0.35) * Math.sqrt(i / 13);
    near.drum(x + Math.cos(a) * q, 0.18, z + Math.sin(a) * q, 0.05, 0.13, roll.range(0.16, 0.3), i % 3 ? colour[0] : colour[1], 5);
  }
}

/* A front with columns: a portico as wide as `w`, `d` deep, before z. */
function portico(pen, solids, x, z, w, d, h, n, roof) {
  pen.box(x, 0, z + d / 2, w + 0.5, 0.07, d + 0.5, '#cfc8b8');
  for (let i = 0; i < n; i += 1) {
    const cx = x - w / 2 + 0.35 + (i * (w - 0.7)) / (n - 1);
    pen.box(cx, 0.07, z + d - 0.35, 0.62, 0.2, 0.62, TRIM);
    pen.drum(cx, 0.27, z + d - 0.35, 0.24, 0.2, h - 0.5, TRIM, 9, false);
    pen.box(cx, h - 0.24, z + d - 0.35, 0.58, 0.24, 0.58, TRIM, 'B');
    solids.post(...pen.world(cx, z + d - 0.35), 0.34, h, 'column');
  }
  pen.box(x, h, z + d / 2, w + 0.3, 0.55, d + 0.2, TRIM, 'B');
  // The pediment: a gable with its end to the front.
  const g = pen.from(x, z + d / 2, Math.PI / 2);
  g.roof(0, h + 0.55, 0, d + 0.6, w + 0.7, w * 0.17, d + 0.6, roof, TRIM, 0.14);
}

/* -------------------------------------------------------------------- */
/* The public buildings                                                  */
/* -------------------------------------------------------------------- */

/* A church of the kind Georgia has built for a thousand years: a cross under
   one roof, and over the crossing a drum with narrow windows and a cone. */
function church(pen, solids, views, site) {
  const { w, d, yaw } = site;
  const roof = '#8d7f74';
  const stone = pen;
  const aw = w * 0.52; // how wide an arm of the cross is
  const ad = d * 0.4;
  const low = 4.1;
  const high = 6.3;
  // The corners between the arms, then the arms.
  stone.box(0, 0, 0, w, low, d * 0.8, STONE);
  stone.roof(0, low, 0, w + 0.3, d * 0.8 + 0.3, 0.9, w * 0.4, roof);
  const long = pen.from(0, 0, Math.PI / 2);
  long.tone(1.03).box(0, 0, 0, d, high, aw, STONE);
  long.roof(0, high, 0, d + 0.5, aw + 0.6, 1.7, d + 0.5, roof, STONE, 0.14);
  stone.tone(0.99).box(0, 0, 0, w + 0.5, high, ad, STONE);
  stone.roof(0, high, 0, w + 0.9, ad + 0.6, 1.7, w + 0.9, roof, STONE, 0.14);
  stone.tone(1);
  // The apse, round, at the far end from the door.
  stone.drum(0, 0, -d / 2 + 0.1, aw * 0.4, aw * 0.4, high - 1.7, STONE, 10, false);
  stone.drum(0, high - 1.8, -d / 2 + 0.1, aw * 0.4, aw * 0.46, 0.12, STONE_DEEP, 10, false);
  stone.drum(0, high - 1.68, -d / 2 + 0.1, aw * 0.46, 0, 1.1, roof, 10);
  // The drum and its cone.
  const y = high + 1.2;
  stone.drum(0, y, 0, 1.75, 1.75, 3.0, STONE, 12, false);
  // Each course wider than the one below it, so there is no gap to see under.
  stone.drum(0, y + 2.86, 0, 1.75, 2.02, 0.32, STONE_DEEP, 12, false);
  stone.drum(0, y + 3.18, 0, 2.02, 0, 2.75, roof, 12);
  for (let i = 0; i < 8; i += 1) {
    const f = pen.from(0, 0, (i / 8) * Math.PI * 2);
    f.of(1).panel('f', 0, 3.46, 0, y + 0.55, 0.62, 2.0, 0.02, STONE_DEEP);
    f.of(KIND.glass(0.12)).panel('f', 0, 3.46, 0, y + 0.7, 0.28, 1.7, 0.06, '#33424c');
  }
  const top = y + 5.88;
  pen.of(1).box(0, top - 0.1, 0, 0.09, 1.15, 0.09, '#e8c55a').box(0, top + 0.55, 0, 0.62, 0.1, 0.09, '#e8c55a', 'B');
  // Windows in the arms, each in a carved arch.
  const slot = (p, side, bw, bd, u, y0, h) => {
    p.of(1).panel(side, bw, bd, u, y0 - 0.18, 0.95, h + 0.4, 0.03, STONE_DEEP);
    p.of(KIND.glass(0.1)).panel(side, bw, bd, u, y0, 0.42, h, 0.07, '#33424c');
    p.of(1);
  };
  slot(pen, 'f', w, d, 0, 4.0, 1.5);
  for (const side of ['l', 'r']) slot(pen, side, w + 0.5, ad, 0, 2.6, 2.1);
  for (const side of ['l', 'r']) for (const u of [-d * 0.3, d * 0.3]) slot(pen, side, w, d * 0.8, u, 1.7, 1.3);
  // The door, under a round-headed arch, and a step.
  pen.box(0, 0, d / 2 + 0.5, 2.9, 0.09, 1.2, GREY);
  pen.panel('f', 0, d, 0, 0, 2.1, 3.1, 0.04, STONE_DEEP).panel('f', 0, d, 0, 0, 1.3, 2.55, 0.08, '#6b4226');
  solids.box(...pen.world(0, 0), w + 0.5, d * 0.8, yaw, top, 'church');
  solids.box(...pen.world(0, 0), aw, d, yaw, high, 'church');
  solids.post(...pen.world(0, -d / 2 + 0.1), aw * 0.4, high, 'church');
  views.box(...pen.world(0, 0), w + 0.8, d + 0.6, yaw, high + 1.4, 'church').y0 = low;
  return { door: [0, d / 2 + 1.4], leaf: d / 2 };
}

/* A bell tower: two open storeys on a square base. */
function belfry(pen, solids, views, x, z, yaw) {
  const p = pen.from(x, z, yaw);
  p.box(0, 0, 0, 2.6, 3.4, 2.6, STONE).box(0, 3.4, 0, 2.9, 0.22, 2.9, STONE_DEEP, 'B');
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.box(a * 0.95, 3.62, b * 0.95, 0.5, 2.1, 0.5, STONE);
  p.box(0, 5.72, 0, 2.7, 0.3, 2.7, STONE_DEEP, 'B');
  p.drum(0, 4.35, 0, 0.42, 0.16, 0.62, '#b08a3a', 8);
  p.box(0, 4.95, 0, 0.06, 0.8, 0.06, IRON);
  p.roof(0, 6.02, 0, 3.1, 3.1, 1.9, 0, '#8d7f74');
  p.panel('f', 0, 2.6, 0, 0, 0.95, 2.0, 0.03, '#6b4226');
  solids.box(...p.world(0, 0), 2.7, 2.7, Math.atan2(p.s, p.c), 7.9, 'belfry');
  views.box(...p.world(0, 0), 3, 3, Math.atan2(p.s, p.c), 7.9, 'belfry').y0 = 3.4;
}

function windowsAcross(pen, wall, side, w, y, count, ww, wh, trim, roll, skip = () => false) {
  for (let i = 0; i < count; i += 1) {
    const u = -w / 2 + (w * (i + 0.5)) / count;
    if (!skip(u)) glazing(pen, wall, side, u, y, ww, wh, trim, roll);
  }
}

/* White, with a red cross and four small ones: the flag. */
function flag(pen, x, z, h, poleRadius = 0.05) {
  pen.drum(x, 0, z, poleRadius, poleRadius * 0.7, h, '#d5d8d8', 6);
  const [w, t] = [1.5, 1.0];
  for (const face of [1, -1]) {
    const q = (u0, y0, u1, y1, out, hex) => {
      const zz = z + face * out;
      const [a, b] = face > 0 ? [u0, u1] : [u1, u0];
      pen.quad([x + 0.06 + a, h - t + y0, zz], [x + 0.06 + b, h - t + y0, zz], [x + 0.06 + b, h - t + y1, zz], [x + 0.06 + a, h - t + y1, zz], hex);
    };
    q(0, 0, w, t, 0.005, '#f8f6f0');
    q(w * 0.43, 0, w * 0.57, t, 0.02, '#d62a2f');
    q(0, t * 0.4, w, t * 0.6, 0.02, '#d62a2f');
    for (const [u, v] of [[0.21, 0.2], [0.79, 0.2], [0.21, 0.8], [0.79, 0.8]]) {
      q(w * u - 0.09, t * v - 0.025, w * u + 0.09, t * v + 0.025, 0.02, '#d62a2f');
      q(w * u - 0.025, t * v - 0.09, w * u + 0.025, t * v + 0.09, 0.02, '#d62a2f');
    }
  }
}

function townHall(pen, solids, views, signs, site, roll) {
  const { w, d, yaw } = site;
  const h = 6.6;
  const body = { w, d: d - 2.4, x: 0, z: -1.2 };
  const wall = '#ecd9ad';
  const front = d / 2 - 2.4;
  pen.box(0, 0, body.z, w + 0.3, 0.6, body.d + 0.3, GREY, 't');
  pen.box(0, 0.6, body.z, w, h - 0.6, body.d, wall, 'tB');
  pen.box(0, 3.45, body.z, w + 0.16, 0.18, body.d + 0.16, TRIM, 'B');
  pen.box(0, h, body.z, w + 0.7, 0.4, body.d + 0.7, TRIM, 'B');
  pen.roof(0, h + 0.4, body.z, w + 0.6, body.d + 0.6, 1.7, w - body.d + 1, '#7d8a86');
  portico(pen, solids, 0, front, 6.2, 2.2, 5.4, 4, '#7d8a86');
  doorway(pen, { ...body, d: body.d + 0.34 }, 'f', 0, 0.08, 1.5, 2.6, TRIM, '#5b3a24');
  signs.put(pen, 'townhall', 0, 5.48, front + 2.34, 2.9);
  for (const y of [1.1, 4.1]) {
    windowsAcross(pen, body, 'f', w, y, 7, 1.05, 1.75, TRIM, roll, (u) => y < 2 && Math.abs(u) < 1.5);
    windowsAcross(pen, body, 'k', w, y, 6, 1.05, 1.75, TRIM, roll);
    for (const s of ['l', 'r']) windowsAcross(pen, body, s, body.d, y, 3, 1.05, 1.75, TRIM, roll);
  }
  flag(pen, -w / 2 + 0.6, d / 2 + 0.7, 6.8);
  solids.post(...pen.world(-w / 2 + 0.6, d / 2 + 0.7), 0.1, 6, 'flagpole');
  solids.box(...pen.world(0, body.z), w, body.d, yaw, h + 2, 'townhall');
  views.box(...pen.world(0, 0), w + 0.7, d, yaw, h + 1.6, 'townhall').y0 = h - 0.2;
  return { door: [0, front + 0.6], leaf: front };
}

function theatre(pen, solids, views, signs, site, roll) {
  const { w, d, yaw } = site;
  const h = 6.0;
  const body = { w, d: d - 2, x: 0, z: -1 };
  const front = d / 2 - 2;
  const wall = '#e9c9a6';
  pen.box(0, 0, body.z, w, h, body.d, wall, 't');
  pen.box(0, h, body.z, w + 0.6, 0.4, body.d + 0.6, TRIM, 'B');
  pen.roof(0, h + 0.4, body.z, w + 0.5, body.d + 0.5, 1.5, w - body.d, '#9c5344');
  // The stage has to be taller than the hall.
  pen.box(w * 0.3, h, body.z, w * 0.3, 2.4, body.d - 0.6, wall).box(w * 0.3, h + 2.4, body.z, w * 0.3 + 0.4, 0.22, body.d - 0.2, TRIM, 'B');
  portico(pen, solids, 0, front, 7.4, 1.9, 4.9, 6, '#9c5344');
  for (const u of [-1.9, 0, 1.9]) doorway(pen, body, 'f', u, 0.08, 1.15, 2.4, TRIM, '#6b2f2a');
  signs.put(pen, 'theatre', 0, 4.98, front + 2.04, 2.7);
  for (const u of [-w / 2 + 1.1, w / 2 - 1.1]) {
    // A playbill each side: what is on.
    pen.panel('f', 0, front * 2, u, 1.1, 1.1, 1.7, 0.05, TRIM);
    pen.panel('f', 0, front * 2, u, 1.2, 0.95, 1.5, 0.08, roll.pick(['#b5483b', '#3d6a8a', '#d3a035']));
    pen.panel('f', 0, front * 2, u, 2.0, 0.6, 0.45, 0.1, '#f4e8cc');
  }
  for (const s of ['l', 'r']) windowsAcross(pen, body, s, body.d, 3.4, 2, 0.95, 1.5, TRIM, roll);
  windowsAcross(pen, body, 'k', w, 3.2, 4, 0.95, 1.4, TRIM, roll);
  solids.box(...pen.world(0, body.z), w, body.d, yaw, h + 2, 'theatre');
  views.box(...pen.world(0, 0), w + 0.6, d, yaw, h + 1.6, 'theatre').y0 = h - 0.2;
  return { door: [0, front + 0.6], leaf: front };
}

function museum(pen, solids, views, signs, site, roll) {
  const { w, d, yaw } = site;
  const h = 4.1;
  const body = { w, d, x: 0, z: 0 };
  pen.box(0, 0, 0, w + 0.2, 0.45, d + 0.2, GREY, 't').box(0, 0.45, 0, w, h - 0.45, d, '#dfe2cf', 'tB');
  pen.box(0, h, 0, w + 0.5, 0.3, d + 0.5, TRIM, 'B');
  pen.roof(0, h + 0.3, 0, w + 0.7, d + 0.7, 1.5, w - d + 0.8, '#6f8f69');
  doorway(pen, { ...body, d: d + 0.24 }, 'f', 0, 0.05, 1.25, 2.3, TRIM, WOOD);
  signs.put(pen, 'museum', 0, 2.75, d / 2 + 0.16, 2.4);
  for (const u of [-3.3, -1.75, 1.75, 3.3]) glazing(pen, body, 'f', u, 1.05, 0.95, 1.9, TRIM, roll);
  for (const s of ['l', 'r']) windowsAcross(pen, body, s, d, 1.05, 3, 0.95, 1.9, TRIM, roll);
  windowsAcross(pen, body, 'k', w, 1.05, 4, 0.95, 1.9, TRIM, roll);
  // Two old wine jars, half as tall as she is, by the door.
  for (const u of [-1.05, 1.05]) {
    pen.drum(u * 1.25, 0, d / 2 + 0.75, 0.16, 0.42, 0.62, '#b0663f', 9, false).drum(u * 1.25, 0.62, d / 2 + 0.75, 0.42, 0.2, 0.42, '#b0663f', 9);
    solids.post(...pen.world(u * 1.25, d / 2 + 0.75), 0.42, 1, 'jar');
  }
  solids.box(...pen.world(0, 0), w, d, yaw, h + 1.5, 'museum');
  views.box(...pen.world(0, 0), w + 0.7, d + 0.7, yaw, h + 1.4, 'museum').y0 = h - 0.2;
  return { door: [0, d / 2 + 0.7], leaf: d / 2 };
}

/* The covered market: a roof on posts, open at the front, stalls beneath. */
/* The four tables in the hall, two and two: whoever stands behind them has to get there,
   and somebody is 68 centimetres wide in the walks (walks.js). */
const TABLES = [-4.8, -1.3, 1.3, 4.8];
const GAP = (TABLES[2] + TABLES[3]) / 2;
function market(pen, near, solids, views, signs, stalls, site, roll, lamps) {
  const { w, d, yaw } = site;
  const h = 4.2;
  pen.box(0, 0, 0, w, 0.04, d, '#b3ab9b');
  pen.box(0, 0, -d / 2 + 0.15, w, h, 0.3, '#d9cfb4', 't');
  for (const s of [-1, 1]) pen.box(s * (w / 2 - 0.15), 0, -0.9, 0.3, h, d - 1.9, '#d9cfb4', 't');
  for (let i = 0; i < 5; i += 1) {
    const x = -w / 2 + 0.2 + (i * (w - 0.4)) / 4;
    pen.box(x, 0, d / 2 - 0.2, 0.26, h, 0.26, '#6f8fa0', 't');
    solids.post(...pen.world(x, d / 2 - 0.2), 0.2, h, 'column');
  }
  pen.box(0, h, 0, w + 0.9, 0.22, d + 0.9, '#c9cfd0', 'B');
  const g = pen.from(0, 0, Math.PI / 2);
  g.roof(0, h + 0.22, 0, d + 0.9, w + 0.9, 1.9, d + 0.9, '#7fa3b5', '#dfe6e6', 0.12);
  signs.put(pen, 'market', 0, h + 0.5, d / 2 + 0.52, 3.4);
  solids.box(...pen.world(0, -d / 2 + 0.15), w, 0.3, yaw, h, 'market');
  for (const s of [-1, 1]) solids.box(...pen.world(s * (w / 2 - 0.15), -0.9), 0.3, d - 1.9, yaw, h, 'market');
  const roofed = views.box(...pen.world(0, 0), w + 0.9, d + 0.9, yaw, h + 2, 'market');
  roofed.y0 = h - 0.1;
  /* Inside it is as such halls are: oil paint to the shoulder, that can be washed
     down of an evening, and whitewash over it. */
  const wall = pen.from(0, 0).made('plain');
  for (const [y, tall, thick, hex] of [[0.04, 1.5, 0.025, '#93b7aa'], [1.54, 0.05, 0.035, '#5d8577'], [1.59, h - 1.59, 0.015, '#eae5d6']]) {
    wall.box(0, y, -d / 2 + 0.3 + thick / 2, w - 0.6, tall, thick, hex, 'klrB');
    for (const s of [-1, 1]) wall.box(s * (w / 2 - 0.3 - thick / 2), y, -0.75, thick, tall, d - 2.2, hex, s < 0 ? 'lB' : 'rB');
  }
  /* A lamp over each table, and two over whoever comes in. */
  for (const [x, z] of [...TABLES.map((x) => [x, -2.75]), [-GAP, 1.5], [GAP, 1.5]]) {
    for (const e of [-0.5, 0.5]) pen.box(x + e, 3.42, z, 0.015, h - 3.42, 0.015, '#3d4347', 'tB');
    pen.box(x, 3.36, z, 1.3, 0.06, 0.17, '#e4e6e2').of(KIND.lamp()).box(x, 3.32, z, 1.2, 0.04, 0.1, '#f4ecd2', 't').of(1);
    const [lx, lz] = pen.world(x, z); lamps.push({ x: lx, z: lz, y: 3.1, r: 3.6, globe: true });
  }
  // Four tables, each with somebody's own name for it, and its sign hung over it from a pole.
  pen.box(0, 2.95, -1.7, w - 0.6, 0.06, 0.06, '#6f8fa0', 'B');
  Object.keys(OUTDOORS).slice(0, 4).forEach((id, i) => {
    const x = TABLES[i];
    stall(pen.from(x, -2.2), near.from(x, -2.2), solids, stalls, roll, false, id);
    signs.put(pen, OUTDOORS[id].sign, x, 2.5, -1.64, 1.9);
    views.box(...pen.world(x, -1.7), 2, 0.14, yaw, 2.9, 'hall sign').y0 = 2.42;
    for (const e of [-0.8, 0.8]) pen.box(x + e, 2.86, -1.7, 0.02, 0.1, 0.02, '#3d4347');
  });
  /* In under it, and between the tables to where one stands behind them: what is second
     to last on either side is before the gap. */
  return { door: [0, d / 2 + 0.6], ways: [[-GAP, -3.15], [-GAP, -1.2], [0, 0.5], [GAP, -1.2], [GAP, -3.15]] };
}

/** A stall: a table of crates, and an awning if it is out in the open. The
    seller stands behind it, at -z, and the customer in front. `id`, if it is one of OUTDOORS. */
export function stall(pen, near, solids, stalls, roll, awning = true, id = null) {
  const wares = pen.blocks.wares;
  wares?.at(pen, 'stall', { sort: OUTDOORS[id]?.wares });
  const w = 2.4;
  pen.box(0, 0.72, 0, w, 0.08, 0.95, '#a9835a', 'B');
  for (const s of [-1, 1]) pen.box(s * (w / 2 - 0.1), 0, 0, 0.09, 0.72, 0.8, '#8a6a48', 't');
  const cloth = roll.pick(CLOTH);
  pen.panel('f', 0, 0.95, 0, 0.2, w, 0.58, 0.01, cloth);
  for (let i = 0; i < 3; i += 1) {
    const x = -0.78 + i * 0.78;
    const hue = roll.pick(PRODUCE);
    if (wares) slatted(near, x, 0.8, 0.05, 0.68, 0.7, 0.13);
    else pen.box(x, 0.8, 0.05, 0.68, 0.15, 0.7, '#c6a270');
    for (let k = 0; k < 6; k += 1) {
      if (wares) roll(); else near.tone(roll.range(0.88, 1.12)).drum(x - 0.2 + (k % 3) * 0.2, 0.93, -0.1 + Math.floor(k / 3) * 0.28, 0.12, 0.05, 0.13, hue, 5);
    }
  }
  near.tone(1);
  if (awning) {
    const stripe = roll.pick(CLOTH.filter((c) => c !== '#f0ead8'));
    for (const s of [-1, 1]) {
      pen.box(s * (w / 2 + 0.1), 0, 0.72, 0.06, 2.0, 0.06, '#dfe3e3', 't');
      pen.box(s * (w / 2 + 0.1), 0, -0.85, 0.06, 2.35, 0.06, '#dfe3e3', 't');
    }
    const n = 6;
    for (let i = 0; i < n; i += 1) {
      const a = -w / 2 - 0.2 + ((w + 0.4) * i) / n;
      const b = a + (w + 0.4) / n;
      const c = i % 2 ? '#f4efe2' : stripe;
      pen.quad([a, 2.0, 0.95], [b, 2.0, 0.95], [b, 2.4, -0.95], [a, 2.4, -0.95], c);
      pen.quad([b, 1.98, 0.95], [a, 1.98, 0.95], [a, 2.38, -0.95], [b, 2.38, -0.95], c);
      pen.quad([a, 1.78, 0.95], [b, 1.78, 0.95], [b, 2.0, 0.95], [a, 2.0, 0.95], c);
    }
  }
  const yaw = Math.atan2(pen.s, pen.c);
  const [x, z] = pen.world(0, 0);
  solids.box(x, z, w, 0.95, yaw, 0.95, 'stall');
  const [sx, sz] = pen.world(0, -0.85);
  const [bx, bz] = pen.world(0, 0.95);
  stalls.push({ id, x, z, yaw, seller: { x: sx, z: sz, yaw }, buyer: { x: bx, z: bz, yaw: yaw + Math.PI } });
}

/* Flats, of the sort every town in the country has a few of: panels, four
   floors, and balconies that the people who live there have each finished
   in their own way. */
function flats(pen, near, solids, views, seats, site, roll) {
  const { w, d, yaw } = site;
  const floor = 2.65;
  const floors = 4;
  const h = 0.6 + floors * floor;
  const wall = roll.pick(['#d6cdb8', '#cfd3cf', '#dcc9b0']);
  const body = { w, d, x: 0, z: 0 };
  pen.box(0, 0, 0, w + 0.1, 0.6, d + 0.1, '#9d988c', 't').box(0, 0.6, 0, w, h - 0.6, d, wall, 'tB');
  pen.box(0, h, 0, w + 0.4, 0.35, d + 0.4, '#a9a597', 'B');
  for (const x of [-w * 0.3, w * 0.28]) pen.box(x, h + 0.35, 0, 1.8, 1.1, 2.2, '#b9b4a6');
  for (let k = 1; k < floors; k += 1) {
    pen.tone(0.86).box(0, 0.6 + k * floor - 0.05, 0, w + 0.03, 0.1, d + 0.03, wall, 'tB').tone(1);
  }
  const doors = [-w / 4, w / 4];
  const cols = 10;
  for (let k = 0; k < floors; k += 1) {
    const y = 0.6 + k * floor;
    for (let i = 0; i < cols; i += 1) {
      const u = -w / 2 + (w * (i + 0.5)) / cols;
      const stairwell = doors.some((x) => Math.abs(u - x) < w / cols / 2 + 0.05);
      const balcony = k > 0 && (i % 5 === 0 || i % 5 === 4);
      if (!(k === 0 && stairwell) && !balcony) glazing(pen, body, 'f', u, y + 0.85, stairwell ? 0.8 : 1.25, stairwell ? 1.0 : 1.3, TRIM, roll);
      glazing(pen, body, 'k', u, y + 0.85, 1.2, 1.3, TRIM, roll);
      if (!balcony) continue;
      const bw = w / cols - 0.15;
      const z = d / 2 + 0.5;
      pen.box(u, y - 0.02, z, bw, 0.12, 1.0, '#aaa598', 'kB');
      const made = roll();
      if (made < 0.38) {
        // Left as it was built: a rail, and usually some washing.
        pen.box(u, y + 0.1, z + 0.46, bw, 0.85, 0.06, roll.pick(['#b7b2a4', '#8fa7a5', '#b98f6a']));
        for (const s of [-1, 1]) pen.box(u + s * (bw / 2 - 0.03), y + 0.1, z, 0.06, 0.85, 0.95, '#b7b2a4');
        for (let c = 0; c < 3; c += 1) if (roll.chance(0.6)) { const cloth = roll.pick(CLOTH); if (!pen.blocks.grained) near.panel('f', 0, (z + 0.52) * 2, u - 0.6 + c * 0.55, y + 0.45, 0.42, 0.8, 0.01, cloth); }
        if (pen.blocks.grained) { near.bar(u - bw / 2, z + 0.62, u + bw / 2, z + 0.62, y + 1.33, 0.012, 0.012, '#8b8f8c'); washing(near, u - bw / 2 + 0.05, u + bw / 2 - 0.05, y + 1.34, z + 0.62, i * 31 + k * 7 + Math.round(site.x), 0.7); }
        glazing(pen, body, 'f', u, y + 0.5, 1.2, 1.6, TRIM, roll);
      } else {
        // Shut in: boards or tin below, glass above.
        const skin = roll.pick(['#b98f63', '#9fb4b4', '#d9d2bd', '#8c9c84', '#c7a27c']);
        const box = { w: bw, d: 0.95, x: u, z };
        pen.box(u, y + 0.1, z, bw, 2.2, 0.95, skin, 'k');
        glazing(pen, box, 'f', 0, y + 1.0, bw - 0.25, 1.1, TRIM, roll, 3);
      }
    }
  }
  if (pen.blocks.grained) {
    // Pipes down between the stairs, and on every other window a dish or a box that hums.
    const top = 0.6 + floors * floor + 0.1;
    for (const u of [-w / 2 + 0.3, w / 2 - 0.3]) for (const s of [1, -1]) downpipe(near, u, top, s * (d / 2 + 0.1), s, s * (d / 2), 0.2);
    const spots = [];
    for (let k = 0; k < floors; k += 1) for (let i = 0; i < cols; i += 1) { const u = -w / 2 + (w * (i + 1)) / cols; if (i < cols - 1) { spots.push(['k', u, 0.6 + k * floor + 1.3]); if (i % 5 !== 0 && i % 5 !== 4 && i % 5 !== 3) spots.push(['f', u, 0.6 + k * floor + 1.3]); } }
    putUp(near, body, Math.round(site.x * 7 + site.z), spots, { dishes: 0.24, coolers: 0.2 });
  }
  for (const x of doors) {
    doorway(pen, { ...body, d: d + 0.14 }, 'f', x, 0.05, 1.3, 2.2, '#8d887c', '#5c6b70');
    pen.box(x, 2.55, d / 2 + 0.7, 2.3, 0.14, 1.4, '#a9a597', 'B');
    for (const s of [-1, 1]) pen.box(x + s * 1.0, 0, d / 2 + 1.25, 0.1, 2.55, 0.1, IRON, 't');
    bench(pen, solids, seats, x + 2.1, d / 2 + 1.5, 0);
  }
  solids.box(...pen.world(0, 0), w, d, yaw, h, 'flats');
  views.box(...pen.world(0, 0.4), w + 0.4, d + 1.6, yaw, h + 1, 'flats').y0 = 2.9;
  return { door: [doors[0], d / 2 + 0.8], doors: doors.map((x) => [x, d / 2 + 0.8]) };
}

/* -------------------------------------------------------------------- */
/* The shops on the main road                                            */
/* -------------------------------------------------------------------- */

const SHOPS = 14; // one of each
/* How wide and how deep each of them is: what is inside was drawn for that (khonirooms.js,
   khonishops.js), and an oven does not get any smaller. */
const SIZE = { bread: [9.4, 7.4], pharmacy: [9.4, 7.4], shop: [7.8, 7.4], cafe: [7.8, 6.2], khachapuri: [9.4, 7.4], salon: [7.8, 5.2], post: [9.4, 7.4], bank: [7.8, 7.4], books: [9.4, 7.4], flowers: [7.8, 7.4], meat: [6.4, 5.2], wine: [9.4, 7.4], shoes: [7.8, 5.2], sweets: [9.4, 7.4] };
/** Where the shops go: both sides of the main road from the park down. Before
    the houses, which then keep clear of them. */
export function layShops(streets) {
  const taken = Object.values(SITES).map((s) => corners(s, 0.6));
  const kept = [...Object.values(streets.greens), BAZAAR];
  const shops = [];
  for (const id of HIGH_STREET) {
    const e = streets.edges.find((k) => k.id === id);
    if (!e) continue;
    const at = (s) => {
      const f = Math.max(0, Math.min(1, s / e.length)) * (e.samples.length - 1);
      const i = Math.min(e.samples.length - 2, Math.floor(f));
      const p = e.samples[i];
      const q = e.samples[i + 1];
      return [p.x + (q.x - p.x) * (f - i), p.z + (q.z - p.z) * (f - i)];
    };
    for (const side of [1, -1]) {
      const roll = dice(shops.length * 17 + (side > 0 ? 5 : 2) + Math.round(e.length));
      let s = 0;
      while (s < e.length - 3 && shops.length < SHOPS) {
        let placed = null;
        const trade = TRADES[shops.length];
        const [w, d] = SIZE[trade];
        if (s + w <= e.length + 3) {
          const [ax, az] = at(s);
          const [bx, bz] = at(s + w);
          const l = Math.hypot(bx - ax, bz - az);
          const ox = (-(bz - az) / l) * side;
          const oz = ((bx - ax) / l) * side;
          if (l >= w * 0.7) {
            for (const more of [0.12, 0.5, 1]) {
              const back = e.half + e.pave + more + d / 2;
              const shop = { x: (ax + bx) / 2 + ox * back, z: (az + bz) / 2 + oz * back, w, d, yaw: Math.atan2(-ox, -oz), street: id };
              const c = corners(shop);
              const greenBy = within(kept, shop.x, shop.z, w + d);
              const clear = [0, 1, 2, 3].every((i) => {
                const p = c[i];
                const q = c[(i + 1) % 4];
                for (let k = 0; k < 8; k += 1) {
                  const x = p[0] + ((q[0] - p[0]) * k) / 8;
                  const z = p[1] + ((q[1] - p[1]) * k) / 8;
                  if (streets.gap(x, z) < 0.05 || greenBy.some((poly) => inside(poly, x, z))) return false;
                }
                return true;
              });
              if (!clear || taken.some((t) => overlap(t, c))) continue;
              placed = shop;
              break;
            }
          }
        }
        if (!placed) { s += 0.8; continue; }
        placed.id = shops.length;
        placed.trade = trade;
        shops.push(placed);
        taken.push(corners(placed));
        s += placed.w + (roll.chance(0.25) ? 1.6 : 0.15);
      }
    }
  }
  return shops;
}

function buildShop(blocks, solids, views, signs, shop) {
  const { w, d, yaw, trade } = shop;
  const roll = dice(shop.id * 11 + 401);
  const pen = blocks.at(shop.x, shop.z, yaw).on('solid');
  const near = blocks.at(shop.x, shop.z, yaw).on('near');
  const two = roll.chance(0.62);
  const h0 = 3.1;
  const h = two ? 5.9 : 3.5;
  const wall = roll.pick([...PLASTER, '#d8b49a', '#c9d3d6']);
  const body = { w, d, x: 0, z: 0 };
  blocks.snow = 0.5;
  apron(blocks, pen, w, d / 2, 1.3);
  pen.box(0, 0, 0, w, h, d, wall, 't');
  // The front of the shop: a door to one side, and glass across the rest.
  const door = (w / 2 - 1.1) * roll.pick([-1, 1]);
  const frame = roll.pick(['#f4efe2', '#4f5a5f', '#7b4b2d', '#2f5c52']);
  const g0 = door > 0 ? -w / 2 + 0.35 : door + 0.85;
  const g1 = door > 0 ? door - 0.85 : w / 2 - 0.35;
  const panes = Math.max(2, Math.round((g1 - g0) / 1.4));
  // A shop is lit in lamplight; the blue in the windows is for televisions.
  let glow = roll.range(0.05, 0.5);
  while ((glow * 23) % 1 > 0.8) glow -= 0.012;
  if (blocks.grained) pane(pen, body, 'f', (g0 + g1) / 2, 0.45, g1 - g0, 1.95, frame, glow, { panes, sort: roomOf(trade), sill: 0.45, bar: 0.07, proud: 0.07 });
  else pen.panel('f', w, d, (g0 + g1) / 2, 0.45, g1 - g0, 1.95, 0.03, frame).of(KIND.glass(glow));
  for (let i = 0; i < panes && !blocks.grained; i += 1) {
    const pw = (g1 - g0 - 0.12) / panes;
    pen.panel('f', w, d, g0 + 0.06 + pw * (i + 0.5), 0.55, pw - 0.1, 1.75, 0.05, '#6f8a96');
  }
  pen.of(1);
  doorway(pen, body, 'f', door, 0.03, 1.05, 2.15, frame, roll.pick(['#7b4b2d', '#35608a', '#2f6e52', '#6d3a34']));
  signs.put(pen, trade, 0, 2.62, d / 2 + 0.14, Math.min(3.6, w - 1.2));
  // An awning, on some.
  if (roll.chance(0.55)) {
    const c = roll.pick(CLOTH);
    const [y1, y0, out] = [2.56, 2.2, 1.1];
    const n = Math.round((g1 - g0) / 0.5);
    views.box(...pen.world((g0 + g1) / 2, d / 2 + 0.06 + out / 2), g1 - g0, out, yaw, 2.5, 'awning').y0 = y0 - 0.2;
    for (let i = 0; i < n; i += 1) {
      const a = g0 + ((g1 - g0) * i) / n;
      const b = g0 + ((g1 - g0) * (i + 1)) / n;
      const hex = i % 2 ? '#f4efe2' : c;
      const z = d / 2 + 0.06;
      pen.quad([a, y0, z + out], [b, y0, z + out], [b, y1, z], [a, y1, z], hex);
      pen.quad([b, y0 - 0.02, z + out], [a, y0 - 0.02, z + out], [a, y1 - 0.02, z], [b, y1 - 0.02, z], hex);
      pen.quad([a, y0 - 0.2, z + out], [b, y0 - 0.2, z + out], [b, y0, z + out], [a, y0, z + out], hex);
    }
  }
  if (two) {
    pen.box(0, h0 + 0.25, 0, w + 0.14, 0.16, d + 0.14, TRIM, 'B');
    const n = Math.max(2, Math.round(w / 2.3));
    windowsAcross(pen, body, 'f', w, h0 + 0.95, n, 1.05, 1.45, TRIM, roll);
    windowsAcross(pen, body, 'k', w, h0 + 0.95, n, 1.0, 1.3, TRIM, roll);
    if (roll.chance(0.5)) {
      // A balcony upstairs, with an iron rail.
      const bw = w * 0.5;
      pen.box(0, h0 + 0.38, d / 2 + 0.42, bw, 0.1, 0.84, GREY, 'kB');
      pen.box(0, h0 + 1.15, d / 2 + 0.8, bw, 0.06, 0.05, IRON, 'B');
      for (const s of [-1, 1]) pen.box(s * (bw / 2 - 0.03), h0 + 1.15, d / 2 + 0.42, 0.05, 0.06, 0.8, IRON, 'B');
      for (let i = 0; i <= Math.round(bw / 0.3); i += 1) near.panel('f', 0, d + 1.6, -bw / 2 + 0.03 + i * 0.3, h0 + 0.48, 0.05, 0.68, 0, IRON);
    }
  }
  if (roll.chance(0.6)) pen.roof(0, h, 0, w + 0.6, d + 0.6, 1.4, Math.max(0.5, w - d + 0.6), roll.pick(ROOF));
  else {
    pen.box(0, h, 0, w + 0.2, 0.12, d + 0.2, '#a39f94', 'B');
    for (const [x, z, a, b] of [[0, d / 2, w + 0.2, 0.2], [0, -d / 2, w + 0.2, 0.2], [w / 2, 0, 0.2, d], [-w / 2, 0, 0.2, d]]) pen.box(x, h + 0.12, z, a, 0.42, b, wall);
    if (roll.chance(0.6)) pen.box(w * 0.2, h + 0.12, -d * 0.2, 0.9, 0.7, 0.7, '#c9cccb');
  }
  solids.box(shop.x, shop.z, w, d, yaw, h, 'shop');
  views.box(shop.x, shop.z, w + 0.4, d + 0.4, yaw, h + 0.8, 'shop').y0 = h - 0.2;

  if (blocks.grained) {
    // The rain off the roof, and what cools the place, at the ends of the front and round the back.
    downpipe(near, (shop.id % 2 ? 1 : -1) * (w / 2 - 0.16), h, d / 2 + 0.06, 1, d / 2, 0.12);
    const up = h > 4.5; putUp(near, { w, d, x: 0, z: 0 }, shop.id * 17 + 3, [['l', 0.6, up ? 3.6 : 1.9], ['r', -0.6, up ? 3.6 : 1.9], ['k', w * 0.2, 2.2], ['k', -w * 0.25, up ? 4.4 : 2.0], ...(up ? [['f', w / 2 - 0.75, h - 1.1]] : [])], { dishes: 0.35, coolers: 0.4 });
  }

  // Things put out on the pavement, against the wall and out of the way.
  if (trade === 'flowers' || trade === 'shop' || trade === 'bread') {
    const wares = blocks.wares;
    if (wares) wares.at(pen, trade === 'flowers' ? 'flowers' : 'crates', { at: [0, 1, 2].map((i) => (g0 + g1) / 2 - 0.8 + i * 0.8), z: d / 2 + 0.3 });
    for (let i = 0; i < 3; i += 1) {
      const x = (g0 + g1) / 2 - 0.8 + i * 0.8;
      if (wares) {
        for (let k = 0; k < 4; k += 1) roll();
        if (trade !== 'flowers') { pen.box(x, 0, d / 2 + 0.3, 0.55, 0.3, 0.4, '#b98f63', 'tB'); slatted(near, x, 0.3, d / 2 + 0.3, 0.55, 0.4, 0.13, '#b98f63'); }
        continue;
      }
      pen.box(x, 0, d / 2 + 0.3, 0.55, 0.4, 0.4, '#b98f63');
      for (let k = 0; k < 4; k += 1) near.drum(x - 0.16 + (k % 2) * 0.32, 0.4, d / 2 + 0.22 + Math.floor(k / 2) * 0.18, 0.05, 0.14, trade === 'flowers' ? 0.34 : 0.14, roll.pick(PRODUCE), 5);
    }
    solids.box(...pen.world((g0 + g1) / 2, d / 2 + 0.3), 2.2, 0.42, yaw, 0.5, 'crates');
  }
  const [dx, dz] = pen.world(door, d / 2 + 0.5);
  const [wx, wz] = pen.world((g0 + g1) / 2, d / 2);
  return { window: { x: wx, z: wz, yaw, wide: g1 - g0, goes: glow }, id: `${trade}-${shop.id}`, trade, name: SIGNS[trade][1], ka: SIGNS[trade][0], x: shop.x, z: shop.z, w, d, yaw, h, door: { x: dx, z: dz, yaw } };
}

/* -------------------------------------------------------------------- */
/* The park and the garden                                               */
/* -------------------------------------------------------------------- */

function park(blocks, solids, views, seats, lamps, streets, water) {
  const poly = streets.greens.park;
  const roll = dice(77);
  const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
  const cz = poly.reduce((a, p) => a + p[1], 0) / poly.length;
  const pen = blocks.at(cx, cz).on('solid');
  const near = blocks.at(cx, cz).on('near');
  blocks.snow = 0.7;
  const [PATH] = GRAVEL;
  blocks.disc('ground', cx, cz, 7.4, 0.05, PATH, 28);
  /* And a walk all the way round, half way out. */
  const ROUND = 21;
  for (let i = 0; i < 48; i += 1) {
    const [a, b] = [i, i + 1].map((k) => (k / 48) * Math.PI * 2);
    const at = (r, g) => [cx + Math.cos(g) * r, cz + Math.sin(g) * r];
    blocks.flat('ground', at(ROUND - 1.05, a), at(ROUND + 1.05, a), at(ROUND + 1.05, b), at(ROUND - 1.05, b), 0.047, PATH);
  }
  /* Paths to the edge, one to each side long enough to want a way in. */
  const ways = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l < 7) return;
    const [mx, mz] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const a = Math.atan2(mz - cz, mx - cx);
    if (ways.some((w) => Math.abs(Math.atan2(Math.sin(w.a - a), Math.cos(w.a - a))) < 0.6)) return;
    ways.push({ a, x: mx, z: mz, i });
    const [nx, nz] = [-Math.sin(a) * 1.05, Math.cos(a) * 1.05];
    blocks.flat('ground', [cx + nx, cz + nz], [mx + nx, mz + nz], [mx - nx, mz - nz], [cx - nx, cz - nz], 0.045, PATH);
  });
  /* A low hedge round it, open where the paths come in. */
  const hedge = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.max(1, Math.round(l / 1.7));
    for (let k = 0; k < n; k += 1) {
      /* In from the outline by a twentieth, and by more where the outline cuts
         across a bend and the road is nearer than that. */
      const at = (f) => {
        const [ex, ez] = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
        let u = 0.05;
        while (u < 0.4 && streets.gap(ex + (cx - ex) * u, ez + (cz - ez) * u) < 0.7) u += 0.01;
        return [ex + (cx - ex) * u, ez + (cz - ez) * u];
      };
      const [a, b] = [at(k / n), at((k + 1) / n)];
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      /* Off the path itself, wherever along it the hedge has been pulled in to:
         told by how far it is from the outline, it was shut all the way round. */
      if (ways.some((w) => Math.cos(w.a) * (m[0] - cx) + Math.sin(w.a) * (m[1] - cz) > 0 && Math.abs(Math.cos(w.a) * (m[1] - cz) - Math.sin(w.a) * (m[0] - cx)) < 1.75)) continue;
      const tone = roll.range(0.92, 1.06);
      if (blocks.grove) {
        pen.tone(tone * 0.6).bar(a[0] - cx, a[1] - cz, b[0] - cx, b[1] - cz, 0, 0.5, 0.36, '#566b3c').tone(1);
        const along = Math.hypot(b[0] - a[0], b[1] - a[1]);
        blocks.grove.plant('hedge', m, { h: along * 1.04, yaw: -Math.atan2(b[1] - a[1], b[0] - a[0]), seed: i * 31 + k });
      } else pen.tone(tone).bar(a[0] - cx, a[1] - cz, b[0] - cx, b[1] - cz, 0, 0.62, 0.55, '#4f8a40').tone(1);
      solids.wall(...a, ...b, 0.55, 0.62, 'hedge');
      hedge.push(m);
    }
  });
  /* The fountain: a wide basin, a smaller one above it, and its water. */
  pen.drum(0, 0, 0, 2.7, 2.7, 0.55, '#d9d3c4', 18, false);
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2;
    const b = ((i + 1) / 18) * Math.PI * 2;
    const p = (r, t, y) => [Math.sin(t) * r, y, Math.cos(t) * r];
    pen.quad(p(2.7, a, 0.55), p(2.7, b, 0.55), p(2.3, b, 0.55), p(2.3, a, 0.55), '#e6e1d3');
    pen.quad(p(2.3, b, 0.2), p(2.3, a, 0.2), p(2.3, a, 0.55), p(2.3, b, 0.55), '#bfb9aa');
  }
  pen.drum(0, 0.2, 0, 0.42, 0.3, 1.0, '#d9d3c4', 10, false).drum(0, 1.2, 0, 0.35, 1.15, 0.3, '#e6e1d3', 14);
  pen.drum(0, 1.5, 0, 0.16, 0.12, 0.7, '#d9d3c4', 8).ball(0, 2.3, 0, 0.2, 0.2, 0.2, '#e6e1d3');
  solids.post(cx, cz, 2.75, 1.5, 'fountain');
  Object.assign(water, { x: cx, z: cz, pools: [[0, 0.44, 2.3], [0, 1.53, 1.0]], jet: [2.45, 1.0] });

  /* Benches round it, looking in, and a lamp between each pair; and the same by the
     walk further out. */
  const off = (a, most) => !ways.some((w) => Math.abs(Math.atan2(Math.sin(w.a - a), Math.cos(w.a - a))) < most);
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2 + 0.1;
    const [x, z] = [Math.cos(a) * (ROUND + 1.7), Math.sin(a) * (ROUND + 1.7)];
    if (!off(a, 0.12)) continue;
    if (i % 2) bench(pen, solids, seats, x, z, Math.atan2(-x, -z)); else lampPost(pen, solids, lamps, x, z);
  }
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    if (off(a, 0.3)) {
      const [x, z] = [Math.cos(a) * 6.3, Math.sin(a) * 6.3];
      bench(pen, solids, seats, x, z, Math.atan2(-x, -z));
    }
    if (i % 2) continue;
    const b = a + Math.PI / 8;
    if (off(b, 0.22)) lampPost(pen, solids, lamps, Math.cos(b) * 7.6, Math.sin(b) * 7.6);
  }

  /* Trees, beds and two tables for backgammon, in the quarters between. */
  const spots = [];
  const free = (x, z, r) => inside(poly, x, z) && Math.hypot(x - cx, z - cz) > 8 + r && Math.abs(Math.hypot(x - cx, z - cz) - ROUND) > r + 1.4 && !solids.hit(x, z, r)
    && poly.every((p, i) => {
      const q = poly[(i + 1) % poly.length];
      const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
      const f = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - p[0] - dx * f, z - p[1] - dz * f) > r + 0.9;
    })
    && ways.every((w) => {
      const t = Math.max(0, (x - cx) * Math.cos(w.a) + (z - cz) * Math.sin(w.a));
      return Math.hypot(x - cx - t * Math.cos(w.a), z - cz - t * Math.sin(w.a)) > r + 1.1;
    })
    && !spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < s[2] + r);
  const place = (r) => {
    for (let k = 0; k < 60; k += 1) {
      const [x, z] = roll.within(poly);
      if (!free(x, z, r)) continue;
      spots.push([x, z, r]);
      return [x - cx, z - cz];
    }
    return null;
  };
  for (let i = 0; i < 3; i += 1) {
    const p = place(1.7);
    if (!p) continue;
    pen.drum(p[0], 0, p[1], 0.12, 0.12, 0.66, IRON, 6, false).box(p[0], 0.66, p[1], 0.8, 0.07, 0.8, WOOD, 'B');
    near.box(p[0], 0.73, p[1], 0.62, 0.05, 0.42, '#5d3a20').box(p[0], 0.78, p[1], 0.03, 0.01, 0.42, '#e8d5a8');
    solids.box(cx + p[0], cz + p[1], 0.8, 0.8, 0, 0.8, 'table');
    for (const s of [-1, 1]) {
      pen.box(p[0] + s * 0.85, 0, p[1], 0.42, 0.42, 0.42, '#9a7247');
      solids.box(cx + p[0] + s * 0.85, cz + p[1], 0.42, 0.42, 0, 0.42, 'stool');
      seats.push({ x: cx + p[0] + s * 0.85, z: cz + p[1], yaw: s > 0 ? -Math.PI / 2 : Math.PI / 2, seats: 1, game: true });
    }
  }
  for (let i = 0; i < 9; i += 1) {
    const p = place(1.0);
    // In a little, if the hedge comes in there to be clear of the road.
    for (let k = 0; p && k < 20 && hedge.some((m) => Math.hypot(m[0] - cx - p[0], m[1] - cz - p[1]) < 1.75); k += 1) { p[0] *= 0.98; p[1] *= 0.98; }
    if (p) { flowerbed(pen, near, p[0], p[1], 0.95, roll); solids.post(cx + p[0], cz + p[1], 0.95, 0.4, 'bed'); }
  }
  for (let i = 0; i < 52; i += 1) {
    const type = roll.pick(['magnolia', 'round', 'round', 'cypress', 'pine']);
    const p = place(type === 'round' ? 1.7 : 1.2);
    if (!p) continue;
    const h = roll.range(...{ round: [5.5, 7.5], magnolia: [4.5, 5.6], cypress: [6, 8], pine: [6, 8] }[type]);
    const r = tree(pen.from(p[0], p[1], roll() * 6), type, h, 3300 + i);
    standing(solids, views, cx + p[0], cz + p[1], r, type, h);
  }
  return { x: cx, z: cz, ways: ways.map(({ x, z }) => ({ x, z })) };
}

function churchyard(blocks, solids, views, seats, lamps, streets, doorOfChurch) {
  const poly = streets.greens.churchyard;
  const roll = dice(78);
  const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
  const cz = poly.reduce((a, p) => a + p[1], 0) / poly.length;
  const pen = blocks.at(cx, cz).on('solid');
  const near = blocks.at(cx, cz).on('near');
  const { church: c } = SITES;
  /* A path all round the church, and from a corner of that to the nearest street. */
  blocks.snow = 0.7;
  const [, PATH] = GRAVEL;
  const ring = corners(c, 1.9);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % 4];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [nx, nz] = [(-(q[1] - p[1]) / l) * 0.75, ((q[0] - p[0]) / l) * 0.75];
    blocks.flat('ground', [p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz], [p[0] - nx, p[1] - nz], 0.046, PATH);
  });
  const [{ from, gate }] = ring.map(([x, z]) => ({ from: { x, z }, gate: streets.nearest(x, z, 40) ?? doorOfChurch })).sort((a, b) => a.gate.distance - b.gate.distance);
  for (const [p, q, w] of [[from, gate, 1.1], [doorOfChurch, { x: (ring[2][0] + ring[3][0]) / 2, z: (ring[2][1] + ring[3][1]) / 2 }, 1.4]]) {
    const l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    const [nx, nz] = [(-(q.z - p.z) / l) * w, ((q.x - p.x) / l) * w];
    blocks.flat('ground', [p.x + nx, p.z + nz], [q.x + nx, q.z + nz], [q.x - nx, q.z - nz], [p.x - nx, p.z - nz], 0.047, PATH);
  }

  const clear = (x, z, r) => inside(poly, x, z) && streets.gap(x, z) > r + 0.4
    && !overlap(corners(c, 2.9 + r), [[x - 0.1, z - 0.1], [x + 0.1, z - 0.1], [x + 0.1, z + 0.1], [x - 0.1, z + 0.1]])
    && Math.hypot(x - doorOfChurch.x, z - doorOfChurch.z) > r + 3.5
    && (() => {
      const [dx, dz] = [gate.x - from.x, gate.z - from.z];
      const f = Math.max(0, Math.min(1, ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - from.x - dx * f, z - from.z - dz * f) > r + 1.2;
    })();
  const spots = [];
  const place = (r) => {
    for (let k = 0; k < 120; k += 1) {
      const [x, z] = roll.within(poly);
      if (!clear(x, z, r) || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < s[2] + r)) continue;
      spots.push([x, z, r]);
      return [x - cx, z - cz];
    }
    return null;
  };
  const tower = place(2.6);
  if (tower) belfry(pen, solids, views, tower[0], tower[1], SITES.church.yaw);
  for (let i = 0; i < 4; i += 1) {
    const p = place(1.3);
    if (p) bench(pen, solids, seats, p[0], p[1], Math.atan2(c.x - cx - p[0], c.z - cz - p[1]));
  }
  for (let i = 0; i < 4; i += 1) { const p = place(0.6); if (p) lampPost(pen, solids, lamps, p[0], p[1]); }
  for (let i = 0; i < 4; i += 1) { const p = place(1.0); if (p) { flowerbed(pen, near, p[0], p[1], 0.9, roll); solids.post(cx + p[0], cz + p[1], 0.9, 0.4, 'bed'); } }
  for (let i = 0; i < 14; i += 1) {
    const type = roll.pick(['cypress', 'cypress', 'magnolia', 'round', 'pine']);
    const p = place(type === 'round' ? 1.8 : 1.1);
    if (!p) continue;
    const h = roll.range(...{ round: [5.5, 7.5], magnolia: [4.5, 5.5], cypress: [6, 8.5], pine: [6, 8] }[type]);
    const r = tree(pen.from(p[0], p[1], roll() * 6), type, h, 3400 + i);
    standing(solids, views, cx + p[0], cz + p[1], r, type, h);
  }
}

/* The football ground, which is what most of the green by the park is: the pitch
   where the open street map has it, a rail round that, and some steps to sit on. */
function stadium(blocks, solids, views, seats, streets) {
  const roll = dice(80);
  const [x0, z0] = toWorld([307, 497]);
  const [W, D, YAW] = [50, 34, -0.18]; // all that there is room for between the lanes, the rail and the steps included
  const pen = blocks.at(x0, z0, YAW).on('solid');
  const near = blocks.at(x0, z0, YAW).on('near');
  blocks.snow = 0.9;
  const flat = (u0, v0, u1, v1, y, hex) => blocks.flat('ground', ...[[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([a, b]) => pen.world(a, b)), y, hex);
  for (let i = 0; i < 10; i += 1) flat(-W / 2 - 1 + i * (W + 2) / 10, -D / 2 - 1, -W / 2 - 1 + (i + 1) * (W + 2) / 10, D / 2 + 1, 0.016, i % 2 ? '#7fb155' : '#74a64c');
  const LINE = '#eef0e6'; const y = 0.024;
  const box = (u0, v0, u1, v1) => { for (const v of [v0, v1]) flat(u0, v - 0.05, u1, v + 0.05, y, LINE); for (const u of [u0, u1]) flat(u - 0.05, v0, u + 0.05, v1, y, LINE); };
  box(-W / 2, -D / 2, W / 2, D / 2); flat(-0.05, -D / 2, 0.05, D / 2, y, LINE);
  for (const s of [-1, 1]) { box(s > 0 ? W / 2 - 7.5 : -W / 2, -9, s > 0 ? W / 2 : 7.5 - W / 2, 9); }
  for (let i = 0; i < 28; i += 1) { const at = (k, r) => pen.world(Math.cos((k / 28) * 6.2832) * r, Math.sin((k / 28) * 6.2832) * r); blocks.flat('ground', at(i, 4.95), at(i, 5.05), at(i + 1, 5.05), at(i + 1, 4.95), y, LINE); }
  // A goal at each end.
  for (const s of [-1, 1]) {
    const u = (s * W) / 2;
    for (const v of [-2.5, 2.5]) { pen.box(u, 0, v, 0.1, 2.1, 0.1, '#f4f4f0', 't'); solids.post(...pen.world(u, v), 0.09, 2.1, 'goal'); near.bar(u, v, u + s * 1.1, v, 0.0, 0.05, 0.05, '#cfd3d0').bar(u + s * 1.1, v, u + s * 1.1, -v, 0, 0.05, 0.05, '#cfd3d0'); }
    pen.box(u, 2.1, 0, 0.1, 0.1, 5.1, '#f4f4f0', 'B');
  }
  // The rail, open at the corners.
  const [ru, rv] = [W / 2 + 2.4, D / 2 + 2.2];
  for (const s of [-1, 1]) railFence(pen, solids, s * ru, -rv + 2.5, s * ru, rv - 2.5, '#dfe6e6');
  for (const [a, b, v] of [[2.5 - ru, ru - 2.5, -rv], [2.5 - ru, -14.8, rv], [8.8, ru - 2.5, rv]]) railFence(pen, solids, a, v, b, v, '#dfe6e6'); // and not before the steps: one gets to them over the grass
  // Three steps of concrete, on the side of the church.
  for (let i = 0; i < 3; i += 1) pen.box(-3, 0, rv + 1.5 + i * 0.8, 22, 0.42 * (i + 1), 0.8, '#bdb7aa', 'B');
  solids.box(...pen.world(-3, rv + 2.3), 22, 2.4, YAW, 1.26, 'steps');
  for (const u of [-10, -5.5, 0.5, 5]) { const [x, z] = pen.world(u, rv + 1.35); seats.push({ x, z, yaw: YAW + Math.PI, seats: 2 }); }
  const poly = streets.greens.stadium;
  for (let i = 0, put = 0; i < 300 && put < 34; i += 1) {
    const [x, z] = roll.within(poly);
    const [dx, dz] = [x - x0, z - z0]; const [u, v] = [dx * Math.cos(YAW) - dz * Math.sin(YAW), dx * Math.sin(YAW) + dz * Math.cos(YAW)];
    if ((Math.abs(u) < ru + 1.6 && Math.abs(v) < rv + 1.6) || (Math.abs(u + 3) < 13 && v > 0 && v < rv + 5) || streets.gap(x, z) < 1.8 || solids.hit(x, z, 1.7)) continue;
    const type = roll.pick(['round', 'poplar', 'poplar', 'pine']); const h = roll.range(5.5, 8.5);
    standing(solids, views, x, z, tree(blocks.at(x, z, roll() * 6).on('solid'), type, h, 3500 + i), type, h); put += 1;
  }
}

/* -------------------------------------------------------------------- */
/* The bazaar outdoors, and the minibus stand                            */
/* -------------------------------------------------------------------- */

/** Where one waits for the minibus, `p` in the middle of it: a roof on four legs, glass
    behind, and a bench that three can sit on. */
function shelter(p, yaw, solids, views, seats) {
  p.box(0, 0, -0.7, 3.4, 2.3, 0.08, '#7fa3b5').box(0, 2.3, 0, 3.8, 0.1, 2.0, '#e8b53c', 'B');
  for (const s of [-1, 1]) p.box(s * 1.65, 0, 0.75, 0.08, 2.3, 0.08, IRON, 't').box(s * 1.65, 0, -0.35, 0.05, 2.0, 0.7, '#7fa3b5');
  p.box(0, 0.42, -0.42, 2.8, 0.07, 0.42, WOOD, 'B');
  for (const s of [-1, 1]) p.box(s * 1.2, 0, -0.42, 0.1, 0.42, 0.36, IRON, 't');
  solids.box(...p.world(0, -0.55), 3.5, 0.6, yaw, 2.3, 'shelter');
  views.box(...p.world(0, 0), 3.8, 2.0, yaw, 2.4, 'shelter').y0 = 2.3;
  const [x, z] = p.world(0, -0.42);
  seats.push({ x, z, yaw, seats: 3, stop: true });
}

function bazaar(blocks, solids, views, seats, lamps, stalls, streets) {
  const roll = dice(79);
  const [cx, cz] = STALLS_AT;
  const yaw = 0.62; // along the main road, here
  const frame = blocks.at(cx, cz, yaw).on('solid');
  const nearFrame = blocks.at(cx, cz, yaw).on('near');
  const fits = (u, v, w, d, pad) => {
    for (const [a, b] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [0, 0]]) {
      const [x, z] = frame.world(u + (a * w) / 2, v + (b * d) / 2);
      if (!inside(BAZAAR, x, z) || streets.gap(x, z) < pad) return false;
    }
    return true;
  };
  // Paved ground under it all, where it is not road.
  blocks.snow = 0.45;
  blocks.fan('ground', [cx, cz], BAZAAR, 0.014, '#b9af9c');
  const FLAG = 1.5;
  for (let u = -48; u < 36; u += FLAG) {
    for (let v = -30; v < 30; v += FLAG) {
      // Under the edge of the road, which is drawn over it.
      if (!fits(u + FLAG / 2, v + FLAG / 2, FLAG, FLAG, -0.8)) continue;
      blocks.flat('ground', ...[[u, v], [u + FLAG, v], [u + FLAG, v + FLAG], [u, v + FLAG]].map(([a, b]) => frame.world(a, b)), 0.017, chanceOf(u, v) < 0.5 ? '#bdb3a0' : '#b6ac99');
    }
  }
  // The shelter for the minibus first, since it matters where that is.
  let stand = null;
  for (let r = 0; r < 16 && !stand; r += 0.6) {
    for (let k = 0; k < 24 && !stand; k += 1) {
      const u = 10 + Math.cos(k / 24 * 6.283) * r;
      const v = 7 + Math.sin(k / 24 * 6.283) * r;
      if (fits(u, v, 4.2, 2.6, 0.5)) stand = [u, v];
    }
  }
  if (stand) {
    shelter(frame.from(...stand), yaw, solids, views, seats);
  }
  const out = [];
  for (const v of [-6.4, -1.4, 3.6]) {
    for (let u = -10.3; u < 9; u += 2.95) {
      if (!fits(u, v, 2.7, 2.5, 0.4)) continue;
      if (stand && Math.abs(u - stand[0]) < 3.9 && Math.abs(v - stand[1]) < 3.0) continue;
      stall(frame.from(u, v), nearFrame.from(u, v), solids, stalls, roll);
      views.box(...frame.world(u, v), 2.9, 2.1, yaw, 2.5, 'awning').y0 = 1.75;
      for (const a of [-1.3, 1.3]) for (const b of [0.72, -0.85]) views.post(...frame.world(u + a, v + b), 0.05, 2.2, 'awning post').slim = true;
      out.push([u, v]);
    }
  }
  const [lx, lz] = [0, 0];
  for (const [u, v] of [[-8, -4], [2, 1], [9, -4], [-4, 7]]) {
    for (let k = 0; k < 20; k += 1) {
      const a = [u + (k % 5) * 0.8 - 1.6 + lx, v + Math.floor(k / 5) * 0.9 - 1.3 + lz];
      if (!fits(a[0], a[1], 0.6, 0.6, 0.35) || solids.hit(...frame.world(...a), 0.75)) continue;
      lampPost(frame, solids, lamps, a[0], a[1]);
      break;
    }
  }
  // A few to stand in the shade of, on the ground by the hall.
  for (let i = 0, put = 0; i < 200 && put < 9; i += 1) {
    const [x, z] = roll.within(BAZAAR);
    const h = roll.range(5.2, 7);
    if (streets.gap(x, z) < 1.6 || solids.hit(x, z, 2.6) || Math.hypot(x - cx, z - cz) < 14 || overlap(corners(SITES.market, 2), [[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]])) continue;
    standing(solids, views, x, z, tree(blocks.at(x, z, roll() * 6).on('solid'), 'round', h, 3600 + i), 'round', h); put += 1;
  }
  const at = stand ? frame.world(stand[0], stand[1] + 1.1) : [cx, cz];
  // What it was all brought in, and has to go home in.
  const vans = [[-9, 9, 'van', '#dfe3e6'], [-5.6, 9.4, 'saloon', '#7b8a94'], [-2.2, 9, 'van', '#8a9a5b'], [4.6, 11, 'van', '#f2f0ea']].map(([u, v, kind, paint], i) => { const [x, z] = frame.world(u, v); return { kind, paint, x, z, yaw: yaw + [0.06, 3.1, -0.05, 1.6][i] }; });
  return { stop: { x: at[0], z: at[1], yaw }, stalls: out.length, vans };
}

function chanceOf(a, b) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/* -------------------------------------------------------------------- */
/* Along the streets: lamps, poles, wires                                */
/* -------------------------------------------------------------------- */

/** Lamps down the pavements of the main road and the highway, and on the
    electricity poles of the side streets, with the wires between them. */
function streetLamps(blocks, solids, lamps, streets, keepClear, homes = []) {
  const wires = [];
  const posts = []; // the tops of them
  let poles = 0;
  const ok = (e, x, z) => {
    const other = streets.nearest(x, z, 9, (o) => o === e);
    if (other && other.distance < other.edge.half + other.edge.pave + 0.5) return false;
    if (keepClear.some((g) => Math.hypot(g.x - x, g.z - z) < (g.r ?? 1.9))) return false;
    return !solids.hit(x, z, 0.3);
  };
  for (const e of streets.edges) {
    if (e.beyond || e.yard) continue; // the station has lamps of its own
    const big = e.cls === 'main' || e.cls === 'highway';
    const gapBetween = big ? 23 : e.cls === 'street' ? 33 : 37;
    const n = big ? Math.max(1, Math.round(e.length / gapBetween)) : Math.max(1, Math.ceil(e.length / gapBetween - 0.1)); // and none left dark at the ends
    let last = null;
    for (let k = 0; k < n; k += 1) {
      let put = null;
      for (const nudge of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6.5, -6.5, 9, -9]) {
        const s = ((k + 0.5) * e.length) / n + nudge;
        if (s < 1 || s > e.length - 1) continue;
        const f = (s / e.length) * (e.samples.length - 1);
        const i = Math.min(e.samples.length - 2, Math.floor(f));
        const p = e.samples[i];
        const q = e.samples[i + 1];
        const g = f - i;
        const side = big && k % 2 ? -1 : 1;
        const out = side * (big ? e.half + 0.42 : e.half + 0.5);
        const [nx, nz] = [p.nx + (q.nx - p.nx) * g, p.nz + (q.nz - p.nz) * g];
        const x = p.x + (q.x - p.x) * g + nx * out;
        const z = p.z + (q.z - p.z) * g + nz * out;
        if (ok(e, x, z)) { put = { x, z, yaw: Math.atan2(-nx * side, -nz * side) }; break; }
      }
      if (!put) { last = null; continue; }
      poles += 1;
      const pen = blocks.at(put.x, put.z, put.yaw).on('solid');
      const h = big ? 5.4 : 5.9;
      if (big) {
        pen.drum(0, 0, 0, 0.11, 0.07, h, '#7d8588', 6, false);
        pen.bar(0, 0, 0, 1.5, h - 0.06, 0.08, 0.08, '#7d8588');
        pen.box(0, h - 0.12, 1.55, 0.3, 0.12, 0.62, '#7d8588');
        pen.of(LAMP).box(0, h - 0.18, 1.55, 0.22, 0.06, 0.5, '#fff4d6', 'B').of(1);
      } else {
        pen.drum(0, 0, 0, 0.13, 0.09, h, '#a08a6c', 6);
        pen.box(0, h - 0.55, 0, 1.2, 0.09, 0.09, '#8a7356', 'B');
        pen.bar(0, 0, 0, 0.85, h - 1.25, 0.05, 0.05, '#7d8588');
        pen.box(0, h - 1.36, 0.95, 0.34, 0.12, 0.34, '#7d8588');
        pen.of(LAMP).box(0, h - 1.44, 0.95, 0.24, 0.08, 0.24, '#fff4d6', 'B').of(1);
        // Not across the inside of a bend.
        if (last && Math.hypot(last.x - put.x, last.z - put.z) < 48 && streets.onRoad((last.x + put.x) / 2, (last.z + put.z) / 2, 2.2)) {
          for (const u of [-0.5, 0.5]) {
            const [ax, az] = last.pen.world(u, 0);
            const [bx, bz] = pen.world(u, 0);
            for (let j = 0; j < 6; j += 1) {
              const at = (t) => [ax + (bx - ax) * t, h - 0.42 - 4 * 0.6 * t * (1 - t), az + (bz - az) * t];
              wires.push(...at(j / 6), ...at((j + 1) / 6));
            }
          }
        }
        last = { ...put, pen };
        posts.push([put.x, h - 0.42, put.z]);
      }
      solids.post(put.x, put.z, 0.14, h, 'pole');
      const [gx, gz] = pen.world(0, big ? 1.5 : 0.95);
      lamps.push({ x: gx, z: gz, y: big ? h - 0.2 : h - 1.45, r: big ? 7.4 : 5.6, side: !big });
    }
  }
  /* And from the nearest pole to every house: down to a corner of its eaves. */
  for (const { drop } of homes) {
    if (!drop) continue;
    const [x, y, z] = drop;
    const [from] = posts.filter((p) => Math.hypot(p[0] - x, p[2] - z) < 32).sort((a, b) => (a[0] - x) ** 2 + (a[2] - z) ** 2 - (b[0] - x) ** 2 - (b[2] - z) ** 2);
    if (!from) continue;
    const at = (t) => [from[0] + (x - from[0]) * t, from[1] + (y - from[1]) * t - 4 * 0.35 * t * (1 - t), from[2] + (z - from[2]) * t];
    for (let j = 0; j < 7; j += 1) wires.push(...at(j / 7), ...at((j + 1) / 7));
  }
  return { wires, poles };
}

/** The light the lamps throw on the ground: one mesh, added to the picture
    and not painted over it, so it costs one draw and no lights at all. */
function lampLight(lamps, uniforms) {
  const SIDES = 14;
  const pos = [];
  const strength = [];
  for (const l of lamps) {
    for (let i = 0; i < SIDES; i += 1) {
      const a = (i / SIDES) * Math.PI * 2;
      const b = ((i + 1) / SIDES) * Math.PI * 2;
      pos.push(l.x, 0.13, l.z, l.x + Math.sin(a) * l.r, 0.13, l.z + Math.cos(a) * l.r, l.x + Math.sin(b) * l.r, 0.13, l.z + Math.cos(b) * l.r);
      strength.push(1, 0, 0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('strength', new THREE.Float32BufferAttribute(strength, 1));
  const mat = new THREE.ShaderMaterial({
    name: 'khoni-lamplight',
    transparent: true,
    depthWrite: false,
    // Above the kerbs, and drawn as if a little higher still.
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -8,
    blending: THREE.AdditiveBlending,
    uniforms: { uLamp: uniforms.uLamp, far: { value: 110 } },
    vertexShader: `
      attribute float strength;
      varying float vStrength;
      varying float vAway;
      void main() {
        vStrength = strength;
        vec4 p = modelViewMatrix * vec4( position, 1.0 );
        vAway = - p.z;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float uLamp;
      uniform float far;
      varying float vStrength;
      varying float vAway;
      void main() {
        float s = vStrength * vStrength * ( 3.0 - 2.0 * vStrength );
        float haze = 1.0 - smoothstep( far * 0.35, far, vAway );
        gl_FragColor = vec4( vec3( 0.34, 0.24, 0.115 ) * s * uLamp * haze, 1.0 );
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'lamplight';
  mesh.renderOrder = 2;
  return mesh;
}

/* -------------------------------------------------------------------- */

/** The fountain's water, which moves, and so is a mesh of its own. */
function fountainWater(at, uniforms) {
  const pos = [];
  const kind = [];
  const SIDES = 20;
  for (const [, y, r] of at.pools) {
    for (let i = 0; i < SIDES; i += 1) {
      const a = (i / SIDES) * Math.PI * 2;
      const b = ((i + 1) / SIDES) * Math.PI * 2;
      pos.push(0, y, 0, Math.sin(a) * r, y, Math.cos(a) * r, Math.sin(b) * r, y, Math.cos(b) * r);
      kind.push(0, 0, 0);
    }
  }
  // Twelve arcs of water from the top, out and down into the wide basin.
  const [top, reach] = at.jet;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const [sx, cz] = [Math.sin(a), Math.cos(a)];
    const p = (t) => {
      const r = 0.1 + t * (reach + 0.85);
      return [sx * r, top + 0.55 * 4 * t * (0.42 - t) + (t > 0.42 ? -(t - 0.42) * 2.1 : 0), cz * r];
    };
    for (let k = 0; k < 6; k += 1) {
      const [u, v] = [p(k / 6), p((k + 1) / 6)];
      const [wx, wz] = [cz * 0.05, -sx * 0.05];
      pos.push(u[0] - wx, u[1], u[2] - wz, u[0] + wx, u[1], u[2] + wz, v[0] + wx, v[1], v[2] + wz);
      pos.push(u[0] - wx, u[1], u[2] - wz, v[0] + wx, v[1], v[2] + wz, v[0] - wx, v[1], v[2] - wz);
      const [q0, q1] = [1 + k / 6, 1 + (k + 1) / 6];
      kind.push(q0, q0, q1, q0, q1, q1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1));
  const mat = new THREE.ShaderMaterial({
    name: 'khoni-water',
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: { uTime: uniforms.uTime, uDay: uniforms.uDay },
    vertexShader: `
      attribute float kind;
      varying float vKind;
      varying vec2 vAt;
      void main() {
        vKind = kind;
        vAt = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uDay;
      varying float vKind;
      varying vec2 vAt;
      void main() {
        vec3 c;
        float a;
        if ( vKind < 0.5 ) {
          float d = length( vAt );
          float ring = sin( d * 9.0 - uTime * 5.0 ) * 0.5 + 0.5;
          c = mix( vec3( 0.10, 0.34, 0.42 ), vec3( 0.42, 0.66, 0.72 ), ring * 0.35 );
          a = 0.92;
        } else {
          float run = fract( ( vKind - 1.0 ) * 3.0 - uTime * 1.6 );
          c = vec3( 0.72, 0.86, 0.92 );
          a = 0.35 + 0.45 * step( 0.45, run );
        }
        gl_FragColor = vec4( c * mix( 0.16, 0.9, uDay ), a );
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'water';
  mesh.position.set(at.x, 0, at.z);
  return mesh;
}

/* -------------------------------------------------------------------- */

/** Everything above, built. `homes` and `shops` are already laid out, and
    `scene` takes what is not part of the blocks. */
export function buildCentre({ blocks, solids, views, streets, yards, shops, homes, scene, uniforms, anisotropy, lamps = [] }) {
  const signs = new SignPainter();
  const seats = [];
  const stalls = [];
  const water = {};
  const places = [];
  const at = (id) => {
    const s = SITES[id];
    return [blocks.at(s.x, s.z, s.yaw).on('solid'), blocks.at(s.x, s.z, s.yaw).on('near'), s];
  };
  /* `door` is where one stands before it, and `leaf`, for those that can be gone into
     (khonitown.js), how far out from the middle the wall is that it hangs in. */
  const say = (id, pen, s, made, name = SIGNS[id]?.[1] ?? '', ka = SIGNS[id]?.[0] ?? '') => {
    const [x, z] = pen.world(...made.door);
    places.push({ id, name, ka, x: s.x, z: s.z, w: s.w, d: s.d, yaw: s.yaw, door: { x, z, yaw: s.yaw }, doors: made.doors?.map((p) => pen.world(...p)), ...(made.leaf && { face: made.leaf, along: made.door[0] }) });
    return { x, z };
  };

  const [cp, , cs] = at('church');
  const churchDoor = say('church', cp, cs, church(cp, solids, views, cs), 'ST. GEORGE’S', 'წმინდა გიორგი');
  // Each public building has paving out to its street.
  blocks.snow = 0.5;
  for (const [id, w, deep] of [['theatre', 9, 4.2], ['museum', 3, 4.6], ['townhall', 8, 6], ['market', 14, 2.2], ['guesthouse', 5, 4], ['flatsA', 20, 2.6], ['flatsB', 20, 2.6]]) {
    const s = SITES[id];
    apron(blocks, blocks.at(s.x, s.z, s.yaw), w, id === 'townhall' || id === 'theatre' ? s.d / 2 - 2 : s.d / 2, deep);
  }
  const [tp, , ts] = at('theatre');
  say('theatre', tp, ts, theatre(tp, solids, views, signs, ts, dice(301)));
  const [mp, , ms] = at('museum');
  say('museum', mp, ms, museum(mp, solids, views, signs, ms, dice(302)));
  const [hp, , hs] = at('townhall');
  say('townhall', hp, hs, townHall(hp, solids, views, signs, hs, dice(303)));
  const [bp, bn, bs] = at('market');
  const hall = market(bp, bn, solids, views, signs, stalls, bs, dice(304), lamps); say('market', bp, bs, hall);
  for (const id of ['flatsA', 'flatsB']) {
    const [fp, fn, fs] = at(id);
    say(id, fp, fs, flats(fp, fn, solids, views, seats, fs, dice(id === 'flatsA' ? 305 : 306)), 'FLATS', 'კორპუსი');
  }
  const [gp, gn, gs] = at('guesthouse');
  {
    const made = twoStorey(gp, gn, solids, dice(307), { w: gs.w, d: gs.d });
    signs.put(gp, 'guesthouse', 0, 2.36, gs.d / 2 + 0.1, 3.4);
    // One can walk in under the balcony, between the posts that it stands on, and go in at the door.
    const { body } = made.built; const front = body.z + body.d / 2;
    solids.box(...gp.world(0, body.z), gs.w, body.d, gs.yaw, made.top, 'guesthouse');
    for (const u of made.posts) solids.post(...gp.world(u, gs.d / 2 - 0.16), 0.17, 2.3, 'column');
    solids.box(...gp.world(made.sx, gs.d / 2 + made.out / 2), 1.1, made.out, gs.yaw, 1, 'stair');
    views.box(gs.x, gs.z, gs.w + 0.8, gs.d + 0.8, gs.yaw, made.top, 'guesthouse').y0 = made.built.eaves - 0.1;
    say('guesthouse', gp, gs, { door: [made.door, front + 0.6], leaf: front });
  }

  const stood = buildLandmarks({ yards, blocks, solids, views, streets, signs, seats, lamps, say, bench, flag, lampPost });
  const shopfronts = shops.map((s) => buildShop(blocks, solids, views, signs, s));
  const green = park(blocks, solids, views, seats, lamps, streets, water);
  churchyard(blocks, solids, views, seats, lamps, streets, churchDoor);
  stadium(blocks, solids, views, seats, streets);
  const stand = bazaar(blocks, solids, views, seats, lamps, stalls, streets);
  // And another at the corner of St. Nino Street, with something under it to stand on.
  const nino = blocks.at(CORNER.x, CORNER.z, CORNER.yaw).on('solid');
  blocks.flat('ground', ...[[-2.2, -1.2], [2.2, -1.2], [2.2, 2.1], [-2.2, 2.1]].map((p) => nino.world(...p)), 0.02, '#b3aa98');
  shelter(nino, CORNER.yaw, solids, views, seats);
  const [cornerX, cornerZ] = nino.world(0, 1.1);
  const station = buildStation({ blocks, solids, views, seats, lamps, signs, anisotropy, bench, flats, say });
  const doors = [...homes.map((h) => h.gate), ...shopfronts.map((s) => s.door), ...places.map((p) => p.door)];
  // Nor where somebody getting up from a bench would walk into it.
  const knees = seats.map((s) => ({ x: s.x + Math.sin(s.yaw) * 0.75, z: s.z + Math.cos(s.yaw) * 0.75, r: 0.8 }));
  const { wires, poles } = streetLamps(blocks, solids, lamps, streets, [...doors, ...knees, ...stood.ends], homes);

  const signMesh = signs.build(anisotropy);
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  const wireMesh = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x2b2f33, transparent: true, opacity: 0.55, name: 'khoni-wires' }));
  wireMesh.name = 'wires';
  scene.add(signMesh, wireMesh, station.board.mesh, lampLight(lamps, uniforms), fountainWater(water, uniforms));

  /* The ones worth finding on a map, and what it calls them. */
  const label = { church: 'St. George’s', theatre: 'Theatre', museum: 'Museum', townhall: 'Town Hall', market: 'Bazaar', flatsA: 'Flats', guesthouse: 'Guest House', station: 'Bus station', school1: 'School No. 1', school2: 'School No. 2', hospital: 'Hospital', police: 'Police', petrol: 'Petrol station' };
  const landmarks = places.filter((p) => label[p.id])
    .map((p) => ({ label: label[p.id], x: p.x, z: p.z, up: p.id === 'church' }));
  for (const [id, { en }] of Object.entries(GREEN_NAMES)) { const all = streets.greens[id]; const mid = (k) => all.reduce((a, p) => a + p[k] / all.length, 0); landmarks.push({ label: en, x: mid(0), z: mid(1) }); }
  landmarks.push({ label: 'Bus stop', x: cornerX, z: cornerZ, up: true });

  return {
    landmarks,
    places, hall: hall.ways.map((p) => bp.world(...p)), shops: shopfronts, seats, lamps, stalls, park: green, stop: stand.stop, corner: { x: cornerX, z: cornerZ, yaw: CORNER.yaw }, vans: [...stand.vans, ...stood.vans], ends: stood.ends, station,
    /** What sells something of its own, out here: the four in the hall, and the kiosks. */
    counters: [...stalls.filter((s) => s.id), ...station.kiosks].map((s) => Object.assign(s, OUTDOORS[s.id], { open: s.inside ? 'kiosks' : 'bazaar' })),
    /** The signs are lit from after dusk until the last shop shuts. */
    light(lamp) { signMesh.material.emissiveIntensity = 0.45 + 0.45 * lamp; },
    report: { shops: shopfronts.length, places: places.length, lamps: lamps.length, poles, stalls: stalls.length, benches: seats.length, wires: wires.length / 6 },
  };
}
