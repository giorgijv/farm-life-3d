/* station.js — Khoni's bus station: an open yard of old asphalt in the corner of
 * P. Kakabadze Street, where the map has its pin.
 *
 * One building with the ticket window in it, a clock and the list of what leaves
 * when; a row of kiosks under one flat roof, each painted by whoever has it; a
 * platform with a tin canopy over the benches, which the minibuses pull in along;
 * a tall lamp, some dark conifers in the corner, and flats over the road. What is
 * where was laid out from the shape of the ground and from what stations of this
 * kind are like. It is nobody's photograph, and no sign in it is a copy of one.
 *
 * Everything is set down by (u, v): along the street from the corner, and back
 * from it (`stand` in khonimap.js). `frame` is a pen that stands at that corner
 * looking at the street, so in its own numbers a place is (-u, -v).
 */
import * as THREE from 'three';
import { KIND } from './blocks.js';
import { madeOf } from './surfaces.js';
import { STAND, stand } from './khonimap.js';
import { OUTDOORS, STATION, YARD } from './khonisites.js';
import { dice, doorway, glazing, standing, tree } from './khonihomes.js';

const TAR = '#8b8982';
const [NEWER, OLDER] = ['#7c7a74', '#959389'];
const KERB = '#cfcbbf';
const SLAB = ['#bfb9aa', '#b7b1a2'];
const STEEL = '#5b666b';
const TIN = '#4f8f97';
const WALL = '#e7dcc3';
const YELLOW = '#e2b93f';
const CREAM = '#efe6cf';
/* The kiosks, from the ticket office on, which is the left of them: what each is painted, and whose it is. */
const KIOSKS = [['#3f6fa8', 's-drinks'], ['#3fa79c', 's-khachapuri'], ['#d9843a', 's-papers'], ['#9aa0a3', 's-flowers']];
/** The hatch of one, as stands.js has to know it: how wide, from where up to where, and how far in it stands. */
export const HATCH = { wide: 1.52, low: 0.98, high: 1.98 };
madeOf('asphalt', TAR, NEWER, OLDER);
madeOf('concrete', KERB, '#a7a294');
madeOf('paving', SLAB);
madeOf('iron', STEEL);
madeOf('sheet', TIN, '#8f9598', KIOSKS.map(([c]) => c));
madeOf('plaster', WALL);

/* -------------------------------------------------------------------- */
/* What leaves, and when                                                 */
/* -------------------------------------------------------------------- */

/* To the towns round about, from the first of the day to the last, every so
   many minutes, and from which end of the platform. */
export const LEAVES = [
  { ka: 'ქუთაისი', en: 'Kutaisi', from: 7, to: 20, every: 40, stand: 1 },
  { ka: 'წყალტუბო', en: 'Tskaltubo', from: 7.5, to: 19, every: 60, stand: 1 },
  { ka: 'მარტვილი', en: 'Martvili', from: 7.75, to: 18.5, every: 90, stand: 2 },
  { ka: 'სამტრედია', en: 'Samtredia', from: 8.25, to: 18, every: 120, stand: 3 },
  { ka: 'თბილისი', en: 'Tbilisi', from: 8.5, to: 15, every: 390, stand: 3 },
];

/** The next `n` to leave after `hour`: tomorrow's first, when today's have gone. */
export function departures(hour, n = 5) {
  const all = [];
  for (const l of LEAVES) for (let at = l.from; at <= l.to + 1e-6; at += l.every / 60) all.push({ ...l, at });
  const wait = (l) => (l.at - hour + 24) % 24;
  return all.sort((a, b) => wait(a) - wait(b)).slice(0, n);
}
const said = (h) => { const m = Math.round(h * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

/* The board and the clock over it: one picture, painted again every five
   minutes of the game's day, and only while there is somebody near to read it. */
const FONT = '"Noto Sans Georgian", "Sylfaen", "BPG Glaho", "DejaVu Sans", system-ui, sans-serif';
const [BOARD_W, BOARD_H, FACE] = [384, 256, 128];
function buildBoard(pen, { board, clock }, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = BOARD_W + FACE;
  canvas.height = BOARD_H;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const pos = [];
  const uv = [];
  const put = ([x, y, z, w, h], [u0, v0, u1, v1]) => {
    const at = [[x - w / 2, y, u0, v0], [x + w / 2, y, u1, v0], [x + w / 2, y + h, u1, v1], [x - w / 2, y + h, u0, v1]]
      .map(([a, b, u, v]) => { const [wx, wz] = pen.world(a, z); return [wx, b, wz, u, v]; });
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(at[k][0], at[k][1], at[k][2]); uv.push(at[k][3], at[k][4]); }
  };
  const wide = BOARD_W / canvas.width;
  put(board, [0, 0, wide, 1]);
  put(clock, [wide, 1 - FACE / BOARD_H, 1, 1]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.4, alphaTest: 0.5, name: 'station-board' }));
  mesh.name = 'station-board';

  let shows = null;
  function paint(hour) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#20362c';
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);
    ctx.textBaseline = 'middle';
    const write = (text, x, y, size, ink, align = 'left', width = 400) => {
      let s = size;
      do { ctx.font = `bold ${s}px ${FONT}`; s -= 1; } while (ctx.measureText(text).width > width && s > 9);
      ctx.fillStyle = ink; ctx.textAlign = align; ctx.fillText(text, x, y);
    };
    write('გასვლა', 14, 24, 23, '#f2d777', 'left', 150);
    write('DEPARTURES', BOARD_W - 14, 25, 18, '#f2d777', 'right', 150);
    departures(hour).forEach((l, i) => {
      const y = 66 + i * 41;
      ctx.fillStyle = i % 2 ? '#20362c' : '#2a4438';
      ctx.fillRect(6, y - 19, BOARD_W - 12, 38);
      write(said(l.at), 14, y, 23, '#f7f3e3', 'left', 80);
      write(l.ka, 98, y, 21, '#f7f3e3', 'left', 132);
      write(l.en, 238, y, 17, '#cfd9cb', 'left', 102);
      write(String(l.stand), BOARD_W - 18, y, 22, '#f2d777', 'right', 30);
    });
    const [cx, cy, r] = [BOARD_W + FACE / 2, FACE / 2, FACE / 2 - 3];
    ctx.fillStyle = '#3d4347'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#fbf7ec'; ctx.beginPath(); ctx.arc(cx, cy, r - 5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#24272d'; ctx.lineCap = 'round';
    const hand = (turn, from, to, thick) => {
      const [s, c] = [Math.sin(turn * 2 * Math.PI), -Math.cos(turn * 2 * Math.PI)];
      ctx.lineWidth = thick; ctx.beginPath(); ctx.moveTo(cx + s * from, cy + c * from); ctx.lineTo(cx + s * to, cy + c * to); ctx.stroke();
    };
    for (let i = 0; i < 12; i += 1) hand(i / 12, r - (i % 3 ? 14 : 18), r - 10, i % 3 ? 3 : 5);
    hand((hour % 12) / 12, -6, r * 0.5, 7);
    hand(hour % 1, -8, r * 0.76, 4);
    map.needsUpdate = true;
  }
  return {
    mesh,
    /** `hour` of the day, `lamp` how dark it is, `near` whether there is anybody to read it. */
    update(hour, lamp, near) {
      mesh.material.emissiveIntensity = 0.4 + 0.45 * lamp;
      const now = Math.floor(hour * 12) / 12;
      if (now === shows || (shows !== null && !near)) return;
      shows = now;
      paint(now);
    },
    shows: () => ({ hour: shows, lines: departures(shows ?? 0).map((l) => `${said(l.at)} ${l.en} ${l.stand}`) }),
  };
}

/* -------------------------------------------------------------------- */
/* The yard, and what is in it                                           */
/* -------------------------------------------------------------------- */

/** Built into the same blocks as the rest of the town. `flats` and
    `bench` are the centre's own (khonicentre.js), and `say` writes a door down. */
export function buildStation({ blocks, solids, views, seats, lamps, signs, anisotropy, bench, flats, say }) {
  const roll = dice(811);
  const frame = blocks.at(STAND.x, STAND.z, STAND.yaw).on('solid');
  const at = (u, v, turn = 0) => frame.from(-u, -v, turn);
  /* A piece of ground from corner to corner. */
  const lay = (u0, v0, u1, v1, y, hex, shade = 1) => blocks.flat('ground', stand(u0, v0), stand(u0, v1), stand(u1, v1), stand(u1, v0), y, hex, shade);

  /* ---- The ground ---- */
  blocks.snow = 0.3;
  blocks.fan('ground', stand(18, 8), YARD, 0.03, TAR);
  // Mended, and mended again.
  for (const [u0, v0, u1, v1, hex] of [[5.2, 3.4, 8.1, 5.6, OLDER], [12.4, 6.9, 16.2, 9.1, NEWER], [21.5, 7.2, 23.8, 10, OLDER], [29.6, 8.6, 33.2, 12.6, NEWER], [24.6, 13.2, 28.3, 14.9, OLDER], [30, 3.3, 32.2, 4.9, OLDER], [14.2, 13.3, 17.1, 14.8, NEWER]]) lay(u0, v0, u1, v1, 0.034, hex);

  /* Between the way in and the way out, a kerb with grass inside it. */
  const [G0, G1] = [12.4, 24.8];
  blocks.snow = 0.8;
  frame.box(-(G0 + G1) / 2, 0, -2.75, G1 - G0, 0.13, 0.75, KERB);
  frame.box(-(G0 + G1) / 2, 0.13, -2.75, G1 - G0 - 0.3, 0.02, 0.45, '#6d5136');
  for (let u = G0 + 0.75; u < G1 - 0.5; u += 1.18) { // clipped, more or less
    const tall = roll.range(0.42, 0.54);
    frame.tone(roll.range(0.9, 1.08)).box(-u, 0.13, -2.75, 1.05, tall, 0.46, '#5c8a40').tone(1);
  }
  solids.box(...stand((G0 + G1) / 2, 2.75), G1 - G0, 0.75, STAND.yaw, 0.6, 'hedge');

  /* The platform: a kerb, slabs, a yellow line to stand behind. */
  const { u0, u1, v0, v1 } = STATION.platform;
  blocks.snow = 0.5;
  for (let u = u0; u < u1 - 0.01; u += 1.5) for (let v = v0 + 0.2; v < v1 - 0.01; v += 1.1) lay(u, v, Math.min(u1, u + 1.5), Math.min(v1, v + 1.1), 0.075, SLAB[Math.round(u + v * 3) % 2], 0.96 + 0.08 * roll());
  lay(u0 + 0.2, v0 + 0.34, u1 - 0.2, v0 + 0.5, 0.079, YELLOW);
  frame.box(-(u0 + u1) / 2, 0, -(v0 + 0.1), u1 - u0, 0.12, 0.2, KERB);
  for (const u of [u0, u1]) frame.box(-u, 0, -(v0 + v1) / 2, 0.12, 0.1, v1 - v0, KERB);
  // Where a bus stands, and which way it goes.
  for (const u of [15, 21.5]) lay(u, 6.62, u + 3.4, 6.74, 0.036, '#f1eee2');
  for (const [u, v, dir] of [[9, 3.6, 1], [28, 3.6, -1]]) {
    lay(u - 0.09, v - 0.7, u + 0.09, v + 0.3, 0.05, '#f1eee2');
    blocks.fan('ground', stand(u, v + 0.45 * dir), [stand(u - 0.36, v + 0.3 * dir), stand(u, v + 1.0 * dir), stand(u + 0.36, v + 0.3 * dir)], 0.05, '#f1eee2');
  }

  /* ---- The canopy, and the benches under it ---- */
  const [c0, c1] = [u0 + 0.6, u1 - 0.6];
  const mid = (c0 + c1) / 2;
  const deep = v1 - v0 - 0.3;
  const back = v0 + 0.15 + deep / 2;
  blocks.snow = 0.9;
  frame.box(-mid, 2.72, -back, c1 - c0, 0.09, deep, TIN, 'B');
  for (const side of [-1, 1]) frame.box(-mid, 2.6, -(back + side * (deep / 2)), c1 - c0, 0.24, 0.07, side < 0 ? '#e8e0cc' : TIN, 'B');
  for (const u of [c0, c1]) frame.box(-u, 2.6, -back, 0.07, 0.24, deep, TIN, 'B');
  const posts = [];
  const bays = 4;
  for (let i = 0; i <= bays; i += 1) {
    const u = c0 + 0.3 + ((c1 - c0 - 0.6) * i) / bays;
    for (const v of [back - deep / 2 + 0.35, back + deep / 2 - 0.2]) {
      frame.box(-u, 0, -v, 0.1, 2.72, 0.1, STEEL, 't');
      solids.post(...stand(u, v), 0.07, 2.7, 'post');
      views.post(...stand(u, v), 0.05, 2.6, 'canopy post').slim = true;
      posts.push([u, v]);
    }
    frame.bar(-u, -(back - deep / 2 + 0.1), -u, -(back + deep / 2 - 0.1), 2.6, 0.12, 0.08, STEEL);
  }
  views.box(...stand(mid, back), c1 - c0, deep, STAND.yaw, 2.85, 'canopy').y0 = 2.55;
  for (let i = 0; i < bays; i += 1) {
    const u = c0 + 0.3 + ((c1 - c0 - 0.6) * (i + 0.5)) / bays;
    const list = [];
    bench(frame, solids, list, -u, -(back + deep / 2 - 0.45), 0);
    seats.push({ ...list[0], stop: true });
  }
  /* Hung from the edge, to be read from either side: who goes from where. */
  for (const [i, u] of [c1 - 2.2, mid, c0 + 2.2].entries()) {
    const id = `stand${i + 1}`;
    signs.put(at(u, back - deep / 2 + 0.12), id, 0, 2.16, 0.02, 1.9);
    signs.put(at(u, back - deep / 2 + 0.12, Math.PI), id, 0, 2.16, 0.06, 1.9);
    views.box(...stand(u, back - deep / 2 + 0.12), 2, 0.16, STAND.yaw, 2.58, 'stand sign').y0 = 2.1;
  }
  // A bin at each end.
  for (const u of [c0 - 0.1, c1 + 0.1]) {
    frame.drum(-u, 0.07, -(v1 - 0.35), 0.17, 0.2, 0.62, '#4f7a5a', 8, false);
    solids.post(...stand(u, v1 - 0.35), 0.2, 0.7, 'bin');
  }

  /* ---- The ticket office ---- */
  const o = STATION.office;
  const pen = blocks.at(o.x, o.z, o.yaw).on('solid');
  const body = { w: o.w, d: o.d, x: 0, z: 0 };
  const h = 3.3;
  blocks.snow = 0.5;
  blocks.flat('ground', pen.world(-o.w / 2 - 0.4, o.d / 2), pen.world(o.w / 2 + 0.4, o.d / 2), pen.world(o.w / 2 + 0.4, o.d / 2 + 1.5), pen.world(-o.w / 2 - 0.4, o.d / 2 + 1.5), 0.06, SLAB[0]);
  pen.box(0, 0, 0, o.w + 0.08, 0.35, o.d + 0.08, '#a7a294', 't').box(0, 0.35, 0, o.w, h - 0.35, o.d, WALL, 'tB');
  pen.box(0, h, 0, o.w + 0.5, 0.16, o.d + 0.7, '#a7a294', 'B');
  pen.box(0, h + 0.16, o.d / 2 + 0.05, 4.4, 0.95, 0.16, WALL, 'B'); // what the name and the clock are on
  doorway(pen, body, 'f', -o.w / 2 + 0.95, 0.04, 1.05, 2.15, '#f4efe2', '#4f6b84');
  glazing(pen, body, 'f', -0.55, 1.0, 1.15, 1.15, '#f4efe2', roll);
  pen.box(-0.55, 0.92, o.d / 2 + 0.14, 1.3, 0.06, 0.3, '#8a5f3b'); // the ledge people lean on
  for (const side of ['l', 'r']) glazing(pen, body, side, 0, 1.0, 1.2, 1.2, '#f4efe2', roll);
  signs.put(pen, 'tickets', -0.55, 2.3, o.d / 2 + 0.1, 1.5);
  signs.put(pen, 'station', -0.45, h + 0.34, o.d / 2 + 0.24, 3.3);
  solids.box(o.x, o.z, o.w, o.d, o.yaw, h, 'station');
  views.box(o.x, o.z, o.w + 0.4, o.d + 0.6, o.yaw, h + 1.1, 'station');
  pen.box(1.65, 0.98, o.d / 2 + 0.03, 2.02, 1.42, 0.06, '#3d4347');
  const board = buildBoard(pen, { board: [1.65, 1.04, o.d / 2 + 0.08, 1.9, 1.27], clock: [1.72, h + 0.23, o.d / 2 + 0.17, 0.82, 0.82] }, anisotropy);
  say('station', pen, o, { door: [-o.w / 2 + 0.95, o.d / 2 + 0.6], leaf: o.d / 2 }, 'BUS STATION', 'ავტოსადგური');

  /* ---- The kiosks ---- */
  const k = STATION.kiosks;
  const row = blocks.at(k.x, k.z, k.yaw).on('solid');
  const each = k.w / KIOSKS.length;
  blocks.snow = 0.9;
  row.box(0, 2.62, 0.15, k.w + 0.3, 0.14, k.d + 0.9, '#8f9598', 'B');
  /* Four walls of tin with a hatch in the front one, and whoever has it stands inside.
     What is on the shelves, and the shutter, are stands.js's. */
  const [wide, front] = [each - 0.08, k.d / 2]; const beside = (wide - HATCH.wide) / 2;
  const kiosks = KIOSKS.map(([hex, id], i) => {
    const one = row.from((i + 0.5) * each - k.w / 2, 0);
    one.box(0, 0, -front + 0.03, wide, 2.62, 0.06, hex, 'tf').box(0, 0, -front + 0.07, wide - 0.12, 2.62, 0.02, CREAM, 'tklr');
    for (const e of [-1, 1]) {
      const [within, wall] = e < 0 ? ['tr', 'tfkl'] : ['tl', 'tfkr'];
      one.box(e * (wide / 2 - 0.03), 0, 0, 0.06, 2.62, k.d, hex, within).box(e * (wide / 2 - 0.07), 0, 0, 0.02, 2.62, k.d - 0.12, CREAM, wall);
      one.box(e * (HATCH.wide + beside) / 2, HATCH.low, front - 0.03, beside, HATCH.high - HATCH.low, 0.06, hex, 't');
    }
    one.box(0, 0, front - 0.03, wide, HATCH.low, 0.06, hex).box(0, HATCH.high, front - 0.03, wide, 2.62 - HATCH.high, 0.06, hex, 'tB');
    one.box(0, 0, 0, wide - 0.14, 0.03, k.d - 0.14, '#8a6a48', 'lrfk');
    one.box(0, 0, front + 0.015, wide - 0.1, 0.92, 0.05, '#e8e0cc'); // tin, below the hatch
    one.box(0, 0.94, front + 0.02, HATCH.wide + 0.1, 0.05, 0.62, '#8a5f3b', 'B'); // and what is put down on, half of it inside
    signs.put(one, OUTDOORS[id].sign, 0, 2.12, front + 0.1, wide - 0.35);
    if (id === 's-flowers') { // and by the pail outside, to either side of whoever is buying
      blocks.wares?.at(one, 'flowers', { at: [-0.64, 0.64], z: front + 0.34 });
      for (const e of [-0.64, 0.64]) {
        solids.post(...one.world(e, front + 0.34), 0.24, 0.6, 'pail');
        if (blocks.wares) continue;
        // Where nothing is drawn close to there is a pail all the same, and something red in it.
        one.drum(e, 0, front + 0.34, 0.11, 0.15, 0.28, '#8f9ba0', 8).box(e, 0.28, front + 0.34, 0.2, 0.16, 0.2, '#4f7d3a', 'B');
        for (const [u, v, hex] of [[-0.08, 0.06, '#c9283c'], [0.07, 0.08, '#f2e6c8'], [0.02, -0.07, '#e8b23a']]) one.box(e + u, 0.42, front + 0.34 + v, 0.11, 0.1, 0.11, hex, 'B');
      }
    }
    const by = (z, turn = 0) => { const [x, y] = one.world(0, z); return { x, z: y, yaw: k.yaw + turn }; };
    return { id, ...by(0), inside: true, seller: by(0.42), buyer: by(front + 0.62, Math.PI) };
  });
  solids.box(k.x, k.z, k.w, k.d + 0.3, k.yaw, 2.7, 'kiosk');
  views.box(k.x, k.z, k.w + 0.3, k.d + 0.9, k.yaw, 2.8, 'kiosk');
  // Two lamps under the edge of the roof, for whoever is buying and what they buy.
  for (const u of [-each, each]) {
    row.of(KIND.lamp()).box(u, 2.55, front + 0.38, 0.9, 0.06, 0.12, '#f4ecd2', 'B').of(1);
    const [lx, lz] = row.world(u, front + 0.38); lamps.push({ x: lx, z: lz, y: 2.45, r: 3, globe: true });
  }

  /* ---- Light, and what grows ---- */
  for (const [u, v] of STATION.lights) {
    const mast = at(u, v);
    const top = 6.4;
    mast.drum(0, 0, 0, 0.15, 0.08, top, '#7d8588', 7, false);
    for (const s of [-1, 1]) { mast.box(s * 0.5, top - 0.1, 0, 1.0, 0.07, 0.07, '#7d8588', 'B'); mast.of(KIND.lamp()).box(s * 0.95, top - 0.16, 0, 0.5, 0.09, 0.24, '#f4ecd2').of(1); }
    solids.post(...stand(u, v), 0.17, top, 'pole');
    views.post(...stand(u, v), 0.12, top, 'pole').slim = true;
    lamps.push({ x: stand(u, v)[0], z: stand(u, v)[1], y: top - 0.2, r: 7.2 });
  }
  for (const u of [c0 + 2.6, c1 - 2.6]) {
    frame.of(KIND.lamp()).box(-u, 2.52, -back, 1.1, 0.07, 0.16, '#f4ecd2').of(1);
    lamps.push({ x: stand(u, back)[0], z: stand(u, back)[1], y: 2.35, r: 3.6, globe: true });
  }
  STATION.trees.forEach(([u, v, type, tall], i) => {
    const [x, z] = stand(u, v);
    const r = tree(blocks.at(x, z, i * 2.1).on('solid'), type, tall, 7700 + i);
    standing(solids, views, x, z, r, type, tall);
  });

  /* The name of the place at the corner, for whoever is coming along the road. */
  const post = at(4.7, 4.1, 0.62);
  for (const s of [-1, 1]) { post.box(s * 1.2, 0, 0, 0.1, 2.9, 0.1, STEEL, 't'); solids.post(...post.world(s * 1.2, 0), 0.08, 2.9, 'sign'); }
  signs.put(post, 'station', 0, 2.2, 0.1, 2.7);
  signs.put(post.from(0, 0, Math.PI), 'station', 0, 2.2, 0.1, 2.7);

  /* ---- Over the road ---- */
  const f = STATION.flats;
  blocks.snow = 0.5;
  const fp = blocks.at(f.x, f.z, f.yaw);
  blocks.flat('ground', fp.world(-f.w / 2, f.d / 2), fp.world(f.w / 2, f.d / 2), fp.world(f.w / 2, f.d / 2 + 2.6), fp.world(-f.w / 2, f.d / 2 + 2.6), 0.028, '#c2b9a6');
  say('flatsC', fp.on('solid'), f, flats(blocks.at(f.x, f.z, f.yaw).on('solid'), blocks.at(f.x, f.z, f.yaw).on('near'), solids, views, seats, f, dice(812)), 'FLATS', 'კორპუსი');

  /* Two that have come in and are not going yet, and a car that brought somebody. */
  const west = Math.atan2(STAND.along[0], STAND.along[1]);
  const parked = STATION.parked.map(({ u, v, kind, paint, turn = 0 }) => ({ kind, x: stand(u, v)[0], z: stand(u, v)[1], yaw: west + turn, paint }));

  const [sx, sz] = stand(...STATION.waits);
  return { x: sx, z: sz, yaw: STAND.yaw, yard: YARD, parked, board, platform: STATION.platform, posts, kiosks };
}
