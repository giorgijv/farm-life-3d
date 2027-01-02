/* khoni.js — Khoni, as a place: its ground, its streets, and what holds a
 * person or a car to them.
 *
 * The town has a scene of its own. The farm's ground is full from edge to
 * edge, and a town two hundred units by three hundred and fifty is fourteen
 * times the size of it, so Khoni is somewhere else, the way the inside of a
 * shop is: scene.js swaps which scene is drawn when she drives out along the
 * road that leads here, and carries the sun, the sky, the car and the farmer
 * across with her. Nothing here costs the farm a draw call, and nothing on
 * the farm is drawn while she is here.
 *
 * The streets come from khonimap.js, which is the traced map. What this file
 * adds is what a map leaves out: how wide a road is, where the pavement stops
 * for a side street, which way is open and which is a wall.
 *
 * The ground is flat, because Khoni's is: it stands on the plain, with the
 * hills on the horizon. So there is no terrain height to ask about anywhere
 * in here, and everything on the ground differs only by the few hundredths of
 * a unit that keep one surface from fighting another.
 */
import * as THREE from 'three';
import { dugOut, inSquares } from './squares.js';
import { Blocks } from './blocks.js';
import { madeOf } from './surfaces.js';
import { buildLook } from './townlook.js';
import { PARS as AIR_PARS } from './daylight.js';
import { buildYards } from './yards.js';
import { layPlots, buildGarden, buildPlot, gutters, plantGaps } from './khonihomes.js';
import { behind, buildNextDoor, neighbours, VISITS } from './nextdoor.js';
import { NEIGHBOURS } from './neighbours.js';
import { buildNino7 } from './nino7.js';
import { LOT, pits, townToLot } from './plot.js';
import { layShops, buildCentre } from './khonicentre.js';
import { BAZAAR, SITES, YARD } from './khonisites.js';
import { layWalks } from './walks.js';
import { buildPeople } from './people.js';
import { parkCars, buildTraffic } from './traffic.js';
import { buildGrove } from './trees.js';
import { buildTurf } from './turf.js';
import { lampOf, windowLamp } from './lamps.js';
import { buildWares } from './wares.js';
import { buildMountains } from './mountains.js';
import { buildStreets, GREEN_NAMES, inside, MAP, PARK_NAME, ROADS, STATION_NAME, streetName } from './khonimap.js';

/* The layers of the ground, lowest first. Far enough apart that they do not
   flicker at the far end of a street, near enough that none reads as a step. */
const LAY = { green: 0.012, verge: 0.02, lane: 0.034, street: 0.046, main: 0.058, highway: 0.058, paint: 0.068 };
const PAVE_Y = 0.075;
const KERB_Y = 0.12;
const KERB_W = 0.2;

const INK = {
  highway: '#6a6b70',
  main: '#727377',
  street: '#85837b',
  lane: '#c0a77d',
  mend: { highway: '#5f6065', main: '#66676b', street: '#77756e' },
  worn: { highway: '#73747a', main: '#7d7e81', street: '#918f86' },
  line: '#f1eee2',
  pave: '#cbc5b7',
  kerb: '#e0dbcd',
  verge: '#93a05c',
  grit: '#a39a86',
  green: '#7cb255',
  greenDeep: '#66a24d',
};

madeOf('asphalt', INK.highway, INK.main, INK.street, Object.values(INK.mend), Object.values(INK.worn));
madeOf('gravel', INK.lane, INK.grit);
madeOf('grass', INK.verge, INK.green, INK.greenDeep);
madeOf('paving', INK.pave);
madeOf('concrete', INK.kerb);
madeOf('line', INK.line);

/* How far one can see: past the end of any street she is standing in, and
   short of the edge of the ground. */
export const HAZE = { near: 46, far: 122 };

/* What it fades to: the sky's own colour just over the hills, measured off
   the drawn sky all round the compass and averaged. The farm fogs to a bluer
   colour of its own, which its hills hide; here the ground runs level out to
   the horizon, and any other colour is a stripe along it. Each is against how
   high the sun is, in degrees; the last is a night with no moon, and a full
   one makes it MOONLIT. */
const HAZE_STOPS = [
  [39, '#dde1e2'], [17, '#cfd2d2'], [10, '#c3c2bf'], [5.7, '#c6b8ac'], [3.1, '#c1ae9e'], [0.6, '#b19588'],
  [-2, '#a28687'], [-4.3, '#917b87'], [-6.4, '#786e86'], [-9.1, '#566083'], [-11.9, '#3a4766'], [-15.5, '#192032'],
].map(([at, hex]) => [at, new THREE.Color(hex)]);
const MOONLIT = new THREE.Color('#29334d');

function hazeAt(sunAlt, moonlight, out) {
  let i = 0;
  while (i < HAZE_STOPS.length - 2 && sunAlt < HAZE_STOPS[i + 1][0]) i += 1;
  const [a, from] = HAZE_STOPS[i];
  const [b, to] = HAZE_STOPS[i + 1];
  out.copy(from).lerp(to, Math.min(1, Math.max(0, (sunAlt - a) / (b - a))));
  return out.lerp(MOONLIT, moonlight * THREE.MathUtils.smoothstep(-sunAlt, 10, 15));
}

/* A number from 0 to 1 that is always the same for the same place. */
export function chance(x, z, salt = 0) {
  const s = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

/* -------------------------------------------------------------------- */
/* What cannot be walked through                                          */
/* -------------------------------------------------------------------- */

/* Boxes at any angle, and posts, filed by the eight-unit squares they touch.
   The farm keeps its solids in a list and looks at all of them; a list is
   the right thing for sixty and the wrong one for two thousand fences.

   Unlike the farm's, a box here can be turned, because a house stands square
   to its street and the streets run every way there is. */
export class Solids {
  constructor() {
    this.cell = 8;
    this.cells = new Map();
    this.count = 0;
    this.all = [];
  }

  file(s, reach) {
    this.count += 1;
    this.all.push(s);
    const x0 = Math.floor((s.x - reach) / this.cell);
    const x1 = Math.floor((s.x + reach) / this.cell);
    const z0 = Math.floor((s.z - reach) / this.cell);
    const z1 = Math.floor((s.z + reach) / this.cell);
    for (let i = x0; i <= x1; i += 1) {
      for (let j = z0; j <= z1; j += 1) {
        const k = i * 4096 + j;
        if (!this.cells.has(k)) this.cells.set(k, []);
        this.cells.get(k).push(s);
      }
    }
    return s;
  }

  /** Something that was only there for a while. */
  drop(s) {
    const i = this.all.indexOf(s);
    if (i < 0) return;
    this.all.splice(i, 1); this.count -= 1;
    for (const c of this.cells.values()) { const k = c.indexOf(s); if (k >= 0) c.splice(k, 1); }
  }

  /** `w` across and `d` deep about (x, z), turned by `yaw`, `h` high. */
  box(x, z, w, d, yaw = 0, h = 2, id = 'wall') {
    return this.file({
      x, z, hx: w / 2, hz: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), h, id,
    }, Math.hypot(w, d) / 2 + 1.2);
  }

  /** A wall from one point to another. */
  wall(xa, za, xb, zb, t = 0.2, h = 1.2, id = 'fence') {
    const d = Math.hypot(xb - xa, zb - za);
    return this.box((xa + xb) / 2, (za + zb) / 2, d, t, Math.atan2(-(zb - za), xb - xa), h, id);
  }

  post(x, z, r, h = 2, id = 'post') {
    return this.file({ x, z, r, h, id }, r + 1.2);
  }

  near(x, z) {
    return this.cells.get(Math.floor(x / this.cell) * 4096 + Math.floor(z / this.cell)) ?? NONE;
  }

  /** The first solid a circle at (x, z) overlaps, or null; `but` are the kinds
      of them that this one can get up on, or is over or under. */
  hit(x, z, r, but = null) {
    for (const s of this.near(x, z)) {
      if (but !== null && but.includes(s.id)) continue;
      const dx = x - s.x;
      const dz = z - s.z;
      if (s.r !== undefined) {
        if (dx * dx + dz * dz < (s.r + r) ** 2) return s;
        continue;
      }
      const lx = Math.abs(dx * s.c - dz * s.s);
      const lz = Math.abs(dx * s.s + dz * s.c);
      if (lx >= s.hx + r || lz >= s.hz + r) continue;
      // Past a corner, the corner is what there is to touch.
      if (lx > s.hx && lz > s.hz && (lx - s.hx) ** 2 + (lz - s.hz) ** 2 >= r * r) continue;
      return s;
    }
    return null;
  }

  /** Moves a circle out of whatever it is in, the shortest way, into `out`.
      Three times round, since getting out of a wall can be getting into a
      post. `extra` is whatever else there is that is not filed here,
      because it moves: cars, and cows. */
  push(x, z, r, out, extra = null, but = null) {
    out.x = x;
    out.z = z;
    for (let turn = 0; turn < 3; turn += 1) {
      let moved = false;
      for (const s of this.near(out.x, out.z)) if (!but?.includes(s.id) && pushOut(s, r, out)) moved = true;
      if (extra) for (const s of extra) if (pushOut(s, r, out)) moved = true;
      if (!moved) return;
    }
  }
}
const NONE = [];

/** How much of the way from `a` to `b` is clear to see along, 0 to 1.

    Two things can be in the way. `walls` is what cannot be walked through: a
    wall of that is as high as it goes, and matters if it is as high as a face
    and more than a post. `views` is what is up in the air, a roof or a crown
    or an arbour, and each of those has a bottom, `y0`, as well as a height:
    the camera may look under a tree. A building is one of each. It used to be
    one box, as wide as its roof, and whoever stood under the eaves was inside
    it; and since a camera cannot get out from under what somebody is in, the
    whole house was let off, and it looked at her through that.

    What has to be clear is a cone, 30 cm round `a` and wider by six
    centimetres for every metre from it. A line would do to see her by, but a
    lens with the edge of a roof beside it has a picture that is a third roof.
    What is `slim` is a post, and nobody goes round one for the sake of a
    camera: see postBefore. It stops at 1.2 m, which is as far off as anything in `views` is filed;
    and beside a wall she is walking along, short of the wall. */
const LENS_ROOM = 0.06;
const inTheWay = (s) => s.h >= 1.5 && (s.r ?? Math.max(s.hx, s.hz)) > 0.3;
const asideOf = (s, x, z) => {
  const [dx, dz] = [x - s.x, z - s.z];
  if (s.r !== undefined) return Math.max(0, Math.hypot(dx, dz) - s.r);
  return Math.hypot(Math.max(0, Math.abs(dx * s.c - dz * s.s) - s.hx), Math.max(0, Math.abs(dx * s.s + dz * s.c) - s.hz));
};
/** Is there a post between the two? From four metres off she is as wide as a
    lamp-post is from a metre and a half, and it need not be all of her. With a
    `wide` it need not be before her either: the nearer the lens, the more of the
    picture it is. */
export function postBefore(filed, a, b, wide = 0) {
  const [ux, uz] = [a.x - b.x, a.z - b.z];
  const long = Math.hypot(ux, uz) || 1;
  const far = long - 0.3;
  // What is filed is filed by a metre round itself, so ask at every two.
  const asks = Math.max(1, Math.ceil(far / 2));
  for (let i = 0; i <= asks; i += 1) {
    const k = i / asks;
    for (const s of filed.near(b.x + (ux / long) * far * k, b.z + (uz / long) * far * k)) {
      if (s.h < 1.5 || s.y0 !== undefined || inTheWay(s)) continue;
      const along = ((s.x - b.x) * ux + (s.z - b.z) * uz) / long;
      if (along < 0 || along > far) continue;
      if (Math.abs((s.x - b.x) * uz - (s.z - b.z) * ux) / long < (s.r ?? 0.1) + 0.12 + wide * (long - along)) return true;
    }
  }
  return false;
}
export function clearView(views, a, b, walls = null) {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const long = Math.hypot(d, b.y - a.y);
  const steps = Math.max(2, Math.ceil(d / 0.2));
  /* How near each may come: all the room there is, or most of what it began with. */
  const room = new Map();
  const roomBy = (s) => {
    if (room.has(s)) return room.get(s);
    const off = asideOf(s, a.x, a.z);
    const within = off === 0 && a.y > (s.y0 ?? 0) - 0.1 && a.y < s.h + 0.25;
    const least = within ? -1 : off > 0 ? Math.max(0.05, off * 0.7) : Infinity;
    room.set(s, least);
    return least;
  };
  const touches = (s, x, y, z, most) => {
    const r = Math.min(most, roomBy(s));
    // What is overhead may come nearer than what is beside: it is only the top of the picture.
    if (r < 0 || y < (s.y0 ?? 0) + 0.2 - Math.min(r, 0.25) || y > s.h - 0.05 + r) return false;
    const dx = x - s.x;
    const dz = z - s.z;
    if (s.r !== undefined) return dx * dx + dz * dz < (s.r + r) ** 2;
    return Math.abs(dx * s.c - dz * s.s) < s.hx + r && Math.abs(dx * s.s + dz * s.c) < s.hz + r;
  };
  for (let i = 1; i <= steps; i += 1) {
    const f = i / steps;
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f;
    const z = a.z + (b.z - a.z) * f;
    const r = Math.min(1.2, 0.3 + LENS_ROOM * long * f);
    for (const s of views.near(x, z)) if (!s.slim && touches(s, x, y, z, r)) return (i - 1) / steps;
    if (walls) for (const s of walls.near(x, z)) if (inTheWay(s) && touches(s, x, y, z, r)) return (i - 1) / steps;
  }
  return 1;
}

const LEAVES = new Set(['crown', 'arbour']);
/** Is there no house and no wall between `a` and `b`? By the line itself, without the
    room a lens wants round it: leaves and posts are seen past. */
export function plainSight(views, walls, a, b) {
  const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2));
  for (let i = 1; i < steps; i += 1) {
    const f = i / steps; const [x, y, z] = [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f];
    const hides = (s) => s.r === undefined && !s.slim && !LEAVES.has(s.id) && y > (s.y0 ?? 0) && y < s.h && asideOf(s, x, z) === 0;
    for (const s of views.near(x, z)) if (hides(s)) return false; for (const s of walls.near(x, z)) if (inTheWay(s) && hides(s)) return false;
  }
  return true;
}

/** The same for what drives about and stops where it likes, `cars` as they are to
    be walked into. What can be seen over is left alone, or it would come nearer for
    every car that went by. One she stands right up against is no nearer to the
    lens than to her unless it goes into it. */
export function clearOfCars(cars, a, b) {
  if (!cars.length) return 1;
  const room = cars.map((c) => Math.min(0.3, asideOf(c, a.x, a.z) * 0.8));
  const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.15));
  for (let i = 1; i <= steps; i += 1) {
    const f = i / steps;
    const [x, y, z] = [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f];
    for (let k = 0; k < cars.length; k += 1) if (y < cars[k].h + 0.12 && asideOf(cars[k], x, z) < room[k]) return (i - 1) / steps;
  }
  return 1;
}

/** How low what is over somebody at `a` comes: an arbour, a crown, the roof of
    the market. Infinity out in the open. */
export function overhead(views, a) {
  let low = Infinity;
  for (const s of views.near(a.x, a.z)) {
    if (!(s.y0 > a.y)) continue;
    const [dx, dz] = [a.x - s.x, a.z - s.z];
    const under = s.r !== undefined ? dx * dx + dz * dz < s.r ** 2 : Math.abs(dx * s.c - dz * s.s) < s.hx && Math.abs(dx * s.s + dz * s.c) < s.hz;
    if (under) low = Math.min(low, s.y0);
  }
  return low;
}

/** Moves the circle at `out` clear of one solid. True if it had to. */
export function pushOut(s, r, out) {
  const dx = out.x - s.x;
  const dz = out.z - s.z;
  if (s.r !== undefined) {
    const rim = s.r + r;
    const d = Math.hypot(dx, dz);
    if (d >= rim) return false;
    out.x = s.x + (d > 1e-6 ? (dx / d) * rim : rim);
    out.z = s.z + (d > 1e-6 ? (dz / d) * rim : 0);
    return true;
  }
  let lx = dx * s.c - dz * s.s;
  let lz = dx * s.s + dz * s.c;
  const ox = s.hx + r - Math.abs(lx);
  const oz = s.hz + r - Math.abs(lz);
  if (ox <= 0 || oz <= 0) return false;
  const px = Math.abs(lx) - s.hx;
  const pz = Math.abs(lz) - s.hz;
  if (px > 0 && pz > 0) {
    // Past a corner, the corner is what there is to touch.
    const d = Math.hypot(px, pz);
    if (d >= r) return false;
    lx = Math.sign(lx) * (s.hx + (px / d) * r);
    lz = Math.sign(lz) * (s.hz + (pz / d) * r);
  } else if (ox < oz) lx = (lx < 0 ? -1 : 1) * (s.hx + r);
  else lz = (lz < 0 ? -1 : 1) * (s.hz + r);
  out.x = s.x + lx * s.c + lz * s.s;
  out.z = s.z - lx * s.s + lz * s.c;
  return true;
}

/* The longest piece of a step tried at once: shorter than the thinnest wall
   and a body's half-width together, so nothing is stepped over. */
const PIECE = 0.2;

/* -------------------------------------------------------------------- */
/* The streets, as surfaces                                               */
/* -------------------------------------------------------------------- */

function layStreets(blocks, streets) {
  const { edges, nodes } = streets;
  const off = (q, d) => [q.x + q.nx * d, q.z + q.nz * d];
  const between = (p, q, f) => ({
    x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f,
    nx: p.nx + (q.nx - p.nx) * f, nz: p.nz + (q.nz - p.nz) * f, s: p.s + (q.s - p.s) * f,
  });
  let pavement = 0;

  /* One length of pavement on one side of a road: the paving, the kerb it
     sits behind, and the three edges that show. */
  function flag(e, side, p, q) {
    blocks.snow = 0.6;
    const k0 = e.half;
    const k1 = e.half + KERB_W;
    const k2 = e.half + e.pave;
    const [mx, mz] = off(p, side * k2);
    blocks.flat('ground', off(p, side * k1), off(p, side * k2), off(q, side * k2), off(q, side * k1), PAVE_Y, INK.pave,
      0.95 + 0.1 * chance(Math.round(mx * 0.7), Math.round(mz * 0.7), 3), [[p.s, 0], [p.s, k2 - k1], [q.s, k2 - k1], [q.s, 0]]);
    blocks.flat('ground', off(p, side * k0), off(p, side * k1), off(q, side * k1), off(q, side * k0), KERB_Y, INK.kerb);
    const pen = blocks.at(0, 0).on('ground');
    pen.target = blocks.part(mx, mz, 'ground');
    const at = (r, d, h) => { const [x, z] = off(r, side * d); return [x, h, z]; };
    const face = (d, hi, flip) => {
      const a = at(p, d, 0.02); const b = at(q, d, 0.02); const c = at(q, d, hi); const f = at(p, d, hi);
      if (flip) pen.quad(b, a, f, c, INK.kerb); else pen.quad(a, b, c, f, INK.kerb);
    };
    // Down to the road on one side of the kerb, to the paving on the other,
    // and down to the grass at the back of the pavement.
    face(k0, KERB_Y, side > 0);
    face(k1, KERB_Y, side < 0);
    face(k2, PAVE_Y, side < 0);
    pavement += Math.hypot(q.x - p.x, q.z - p.z);
  }

  for (const e of edges) {
    if (e.yard) continue; // the station's own ground is laid with the rest of it (station.js)
    const y = LAY[e.cls];
    const s = e.samples;
    // What the snow does: worn off where there is traffic, and lying elsewhere.
    const shed = { highway: 0.12, main: 0.15, street: 0.35, lane: 0.55 }[e.cls];
    for (let i = 0; i < s.length - 1; i += 1) {
      const p = s[i];
      const q = s[i + 1];
      blocks.snow = shed;
      blocks.flat('ground', off(p, e.half), off(p, -e.half), off(q, -e.half), off(q, e.half), y, INK[e.cls], 1, [[p.s, e.half], [p.s, -e.half], [q.s, -e.half], [q.s, e.half]]);
      if ((e.cls === 'street' || e.cls === 'lane') && e.id !== 'LP1-LP2') { // the one round the bazaar runs over the bazaar's own paving
        // The worn edge where tarmac gives way to grit and that to grass; a lane is of grit as it is.
        const w = e.half + (e.cls === 'lane' ? 0.35 : 0.3);
        const side0 = e.cls === 'lane' ? INK.verge : INK.grit;
        blocks.snow = 0.8;
        blocks.flat('ground', off(p, w), off(p, -w), off(q, -w), off(q, w), LAY.verge, side0);
        if (blocks.grained) for (const side of [1, -1]) {
          // Neither of them stops at a line.
          const edge = (a, b, h, hex) => blocks.flat('ground', off(p, side * a), off(q, side * a), off(q, side * b), off(p, side * b), h, hex, 1, [[p.s, side * a], [q.s, side * a], [q.s, side * b], [p.s, side * b]], [0, 0, 1, 1]);
          edge(w, w + 0.5, LAY.verge, side0);
          blocks.snow = shed;
          if (!e.pave) edge(e.half, e.half + 0.4, y, INK[e.cls]);
          blocks.snow = 0.8;
        }
      }
      if (e.cls === 'lane') {
        // Two wheel tracks and the grass that grows between them.
        blocks.flat('ground', off(p, 0.28), off(p, -0.28), off(q, -0.28), off(q, 0.28), y + 0.008, INK.verge);
        if (blocks.grained) for (const side of [1, -1]) blocks.flat('ground', off(p, side * 0.28), off(q, side * 0.28), off(q, side * 0.55), off(p, side * 0.55), y + 0.008, INK.verge, 1, null, [0, 0, 1, 1]);
      }
    }

    /* Pavement and kerb, on both sides, for as long as there is not another
       road in the way: they stop at a side street and take up again on the
       far side of it. */
    if (e.pave) {
      for (const side of [1, -1]) {
        const clear = (p) => {
          const [x, z] = off(p, side * (e.half + e.pave / 2));
          const other = streets.nearest(x, z, 7, (o) => o === e);
          return !other || other.distance > other.edge.half + 0.45;
        };
        for (let i = 0; i < s.length - 1; i += 1) {
          const p = s[i];
          const q = s[i + 1];
          /* Whole where all of it is clear, and in quarters where some of it
             is, so that it ends at the side street and not a stride short. */
          const cuts = [0, 0.25, 0.5, 0.75, 1].map((f) => between(p, q, f));
          const open = [0, 1, 2, 3].map((k) => clear(cuts[k]) && clear(cuts[k + 1]));
          if (open.every(Boolean)) flag(e, side, p, q);
          else open.forEach((ok, k) => { if (ok) flag(e, side, cuts[k], cuts[k + 1]); });
        }
      }
    }

    blocks.snow = shed;
    /* The paint: a broken line down the middle of the main road, and a line
       along each edge of the highway. None through a junction. */
    if (e.cls === 'main' || e.cls === 'highway') {
      const clear = (x, z) => {
        const o = streets.nearest(x, z, 9, (r) => r === e || r.cls === 'main' || r.cls === 'highway' || r.beyond);
        return !o || o.distance > o.edge.half + 1.2;
      };
      for (let i = 0; i < s.length - 1; i += 1) {
        const p = s[i];
        const q = s[i + 1];
        if (!clear((p.x + q.x) / 2, (p.z + q.z) / 2)) continue;
        if (i % 3 !== 2) blocks.flat('ground', off(p, 0.07), off(p, -0.07), off(q, -0.07), off(q, 0.07), LAY.paint, INK.line);
        if (e.cls !== 'highway') continue;
        for (const side of [1, -1]) {
          const d = side * (e.half - 0.35);
          blocks.flat('ground', off(p, d + 0.06), off(p, d - 0.06), off(q, d - 0.06), off(q, d + 0.06), LAY.paint, INK.line);
        }
      }
    }

    /* Mends: squares of newer and older tarmac, a few to a street. */
    if (e.cls !== 'lane') {
      for (let i = 2; i < s.length - 3; i += 1) {
        const q = s[i];
        const c = chance(q.x, q.z, 11);
        if (c > 0.12) continue;
        const d = (chance(q.x, q.z, 12) - 0.5) * (e.half * 1.4);
        const w = 0.25 + chance(q.x, q.z, 13) * 0.4;
        const p = s[i - 1];
        blocks.flat('ground', off(p, d + w), off(p, d - w), off(q, d - w), off(q, d + w), y + 0.005, (c < 0.06 ? INK.mend : INK.worn)[e.cls]);
      }
    }
  }

  /* Junctions: a round of the widest road that meets there, which fills the
     wedge two ribbons leave between them. */
  for (const n of Object.values(nodes)) {
    const widest = n.edges.reduce((a, b) => (b.half > a.half ? b : a));
    blocks.snow = widest.cls === 'lane' ? 0.55 : 0.2;
    blocks.disc('ground', n.x, n.z, widest.half, LAY[widest.cls], INK[widest.cls], 18);
  }
  return { pavement };
}

/* -------------------------------------------------------------------- */
/* The horizon                                                           */
/* -------------------------------------------------------------------- */

/* What stands behind the town: low wooded hills all round, and to the north,
   a long way behind them, the snow of the Caucasus. A band that goes wherever
   the camera goes, so it is never any nearer. Where there is a card to draw
   them there are real ones instead: see mountains.js. */
function buildHorizon() {
  const STEPS = 240;
  const R = 100;
  const north = Math.atan2(MAP.north.x, MAP.north.z);
  const waves = (t, seed, first, rough) => {
    let v = 0;
    let amp = 1;
    let f = first;
    for (let k = 0; k < 5; k += 1) {
      v += amp * Math.sin(t * f + seed * (k + 1) * 1.7);
      amp *= rough;
      f = Math.round(f * 2.1);
    }
    return v;
  };
  // A ridge has points where a wave has humps.
  const peaks = (t) => {
    let v = 0;
    let amp = 1;
    let f = 9;
    for (let k = 0; k < 4; k += 1) {
      v += amp * (1 - Math.abs(Math.sin(t * f + k * 2.3)) * 2);
      amp *= 0.5;
      f = Math.round(f * 2.2);
    }
    return v;
  };
  const away = (t) => Math.abs(Math.atan2(Math.sin(t - north), Math.cos(t - north)));
  // The mountains stand only across the north.
  const alps = (t) => {
    const w = Math.max(0, 1 - away(t) / 1.25);
    return w <= 0 ? -6 : (11.5 + peaks(t) * 1.9 + waves(t, 3.1, 3, 0.5) * 0.8) * Math.sqrt(w);
  };
  const hills = (t) => 3.4 + waves(t, 1.3, 3, 0.5) * 0.7 + Math.max(0, 1 - away(t) / 1.7) * 1.6;
  const foot = () => -8;

  const pos = [];
  const col = [];
  const depth = []; // how much of it the haze has taken
  /* A band all the way round, from the bottom up: each line has a height, a
     colour, and how far into the haze it is. */
  const band = (r, lines) => {
    for (let i = 0; i < STEPS; i += 1) {
      const a = (i / STEPS) * Math.PI * 2;
      const b = ((i + 1) / STEPS) * Math.PI * 2;
      for (let k = 0; k < lines.length - 1; k += 1) {
        const at = (t, line) => {
          pos.push(Math.sin(t) * r, line.y(t), Math.cos(t) * r);
          col.push(line.c.r, line.c.g, line.c.b);
          depth.push(line.haze);
        };
        const [lo, hi] = [lines[k], lines[k + 1]];
        // Wound to be seen from inside the ring.
        at(b, lo); at(a, lo); at(a, hi);
        at(b, lo); at(a, hi); at(b, hi);
      }
    }
  };
  const c = (hex) => new THREE.Color(hex);
  band(R, [
    { y: foot, c: c('#6f8aa3'), haze: 0.9 },
    { y: (t) => alps(t) * 0.42, c: c('#6f8aa3'), haze: 0.62 },
    { y: (t) => alps(t) * 0.6, c: c('#c9d8e6'), haze: 0.4 },
    { y: alps, c: c('#ffffff'), haze: 0.1 },
  ]);
  band(R - 1, [
    { y: foot, c: c('#6d9067'), haze: 1 },
    { y: () => 0, c: c('#6d9067'), haze: 1 },
    { y: hills, c: c('#5d8259'), haze: 0.45 },
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('depth', new THREE.Float32BufferAttribute(depth, 1));
  /* Lit by the hour, not by the lights: `light` is how bright the day is. It
     is drawn a hair in front of the sky, which three.js draws at the far end
     of everything, and so behind all of the town however far off that is. */
  const material = new THREE.ShaderMaterial({
    uniforms: { haze: { value: new THREE.Color() }, light: { value: 1 } },
    vertexShader: `
      attribute vec3 color;
      attribute float depth;
      varying vec3 vInk;
      varying float vDepth;
      void main() {
        vInk = color;
        vDepth = depth;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
        gl_Position.z = gl_Position.w * ( length( position.xz ) > ${(R - 0.5).toFixed(1)} ? 0.99999 : 0.9999 );
      }`,
    fragmentShader: `
      uniform vec3 haze;
      uniform float light;
      varying vec3 vInk;
      varying float vDepth;
      void main() {
        gl_FragColor = vec4( mix( vInk * light, haze, vDepth ), 1.0 );
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'horizon';
  mesh.frustumCulled = false;
  return mesh;
}

/* -------------------------------------------------------------------- */
/* Signs                                                                 */
/* -------------------------------------------------------------------- */

/* The boards at the edge of town, lettered on one small canvas: the name in
   both alphabets, facing whoever is arriving; the way to Farm City; and where the
   main road goes, which is the name the map gives it. */
const BOARDS = [
  { id: 'welcome', lines: ['ხონი', 'KHONI'], back: '#f3f1ea', ink: '#1a1a1a' },
  { id: 'city', lines: ['ფარმ-სითი', 'Farm City'], back: '#1d5236', ink: '#ffffff' },
  { id: 'martvili', lines: ['მათხოჯი · მარტვილი', 'Matkhoji · Martvili'], back: '#1c4c8c', ink: '#ffffff' },
];
const GEORGIAN = '"Noto Sans Georgian", "BPG Glaho", "Helvetica Neue", Arial, "DejaVu Sans", sans-serif';

function boardTexture() {
  const W = 512;
  const H = 192;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H * 4;
  const ctx = canvas.getContext('2d');
  BOARDS.forEach((b, i) => {
    ctx.save();
    ctx.translate(0, i * H);
    ctx.fillStyle = b.back;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = b.ink;
    ctx.lineWidth = 7;
    ctx.strokeRect(9, 9, W - 18, H - 18);
    ctx.fillStyle = b.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    b.lines.forEach((text, k) => {
      let size = 76;
      do {
        ctx.font = `bold ${size}px ${GEORGIAN}`;
        size -= 2;
      } while (ctx.measureText(text).width > W - 60 && size > 20);
      ctx.fillText(text, W / 2, H * (k ? 0.71 : 0.33));
    });
    ctx.restore();
  });
  ctx.fillStyle = '#8c9196';
  ctx.fillRect(0, H * 3, W, H);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBoards(places, solids, anisotropy) {
  const tex = boardTexture();
  tex.anisotropy = anisotropy;
  const W = 3.2;
  const H = 1.2;
  const pos = [];
  const uv = [];
  const idx = [];
  const quad = (corners, u0, v0, u1, v1) => {
    const n = pos.length / 3;
    corners.forEach((p) => pos.push(...p));
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  places.forEach(({ board, x, z, yaw }) => {
    const row = BOARDS.findIndex((b) => b.id === board);
    const v1 = 1 - row / 4;
    const v0 = 1 - (row + 1) / 4;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const w = (lx, y, lz) => [x + lx * c + lz * s, y, z - lx * s + lz * c];
    const y0 = 1.25;
    quad([w(-W / 2, y0, 0.05), w(W / 2, y0, 0.05), w(W / 2, y0 + H, 0.05), w(-W / 2, y0 + H, 0.05)], 0, v0, 1, v1);
    quad([w(W / 2, y0, -0.05), w(-W / 2, y0, -0.05), w(-W / 2, y0 + H, -0.05), w(W / 2, y0 + H, -0.05)], 0.1, 0.05, 0.9, 0.2);
    for (const px of [-W / 2 + 0.35, W / 2 - 0.35]) {
      // Behind the board, which is bolted to them.
      for (const [ax, az, bx, bz] of [[-0.05, -0.06, 0.05, -0.06], [0.05, -0.06, 0.05, -0.16], [0.05, -0.16, -0.05, -0.16], [-0.05, -0.16, -0.05, -0.06]]) {
        quad([w(px + ax, 0, az), w(px + bx, 0, bz), w(px + bx, y0 + H, bz), w(px + ax, y0 + H, az)], 0.1, 0.05, 0.9, 0.2);
      }
    }
    solids.box(x, z, W, 0.3, yaw, 2.4, 'sign');
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  /* A road sign is made to be read whichever side the sun is on, and to throw
     headlamps back at night: so most of its light is its own. */
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
    map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.6, name: 'khoni-boards',
  }));
  mesh.name = 'boards';
  return mesh;
}

/* -------------------------------------------------------------------- */
/* The town                                                              */
/* -------------------------------------------------------------------- */

/** Builds Khoni. `air` is daylight.js's, on a machine that has it: then the
    haze and the hills are lit by that, and one sees as far as it says.
    `groundColour(target, x, z, season)` is the farm's own grass,
    so it is the same season in both places. */
export function buildKhoni({ groundColour, season, anisotropy = 1, hours, look: townLook = buildLook(), air = null, plants = null }) {
  const far = air?.sight ?? HAZE.far;
  const streets = buildStreets();
  const { bounds } = streets;
  const scene = new THREE.Scene();
  scene.name = 'khoni';
  scene.fog = new THREE.Fog(0xbfe4f5, HAZE.near, far);
  const solids = new Solids();
  // What a camera cannot see through, which is not what she cannot walk through.
  const views = new Solids();
  const blocks = new Blocks();
  // Real trees, where there is a card to draw them: see tree() in khonihomes.js.
  const grove = plants && buildGrove({ look: townLook, surfaces: townLook.surfaces, ...plants });
  blocks.grove = grove;

  /* The grass. Its colour is repainted when the season turns, so it is a mesh
     of its own rather than part of the blocks. */
  const STEP = 8;
  const PAD = Math.ceil((far + 10) / STEP) * STEP;
  /* The side the bus station is on reaches further out: in whole squares, so that
     the rest of the grass is where it was. */
  const wider = Math.ceil((streets.core.minX - bounds.minX) / STEP / 2) * 2;
  const nx = Math.ceil((bounds.maxX - streets.core.minX + PAD * 2) / STEP) + wider;
  const nz = Math.ceil((bounds.maxZ - bounds.minZ + PAD * 2) / STEP);
  const grassGeo = new THREE.PlaneGeometry(nx * STEP, nz * STEP, nx, nz).rotateX(-Math.PI / 2).translate((-wider / 2) * STEP, 0, 0);
  dugOut(grassGeo, pits(0.03)); // and the lawn over it as far as the edge
  grassGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(grassGeo.attributes.position.count * 3), 3));
  const tint = new THREE.Color();
  let paintedFor = null;
  function paintGround(now) {
    if (now === paintedFor) return;
    paintedFor = now;
    const p = grassGeo.attributes.position;
    const c = grassGeo.attributes.color;
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i);
      const z = p.getZ(i);
      groundColour(tint, x, z, now);
      // Out of town the fields are hay and maize as well as grass.
      if (streets.past(x, z) > 0 && now !== 'winter') {
        const f = chance(Math.floor(x / 24), Math.floor(z / 30), 5);
        if (f < 0.55) tint.lerp(new THREE.Color(f < 0.28 ? '#b9b45c' : '#8a9c3c'), 0.4);
      }
      c.setXYZ(i, tint.r, tint.g, tint.b);
    }
    c.needsUpdate = true;
  }
  paintGround(season);
  /* Drawn in squares, which share the one sheet of points: whole, it was a
     sixth of everything drawn, most of it behind her. Not left out past the
     haze as the blocks are, though: grass that has gone wholly into the haze
     is still what keeps the sky from showing below the horizon. */
  const grassMaterial = townLook.spread(townLook.matte({ vertexColors: true, name: 'khoni-grass' }), 'grass');
  for (const geo of inSquares(grassGeo, STEP * 16)) {
    const mesh = new THREE.Mesh(geo, grassMaterial);
    mesh.name = 'grass';
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const laid = layStreets(blocks, streets);

  /* The green areas, as lawn. */
  for (const [name, poly] of Object.entries(streets.greens)) {
    const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
    const cz = poly.reduce((a, p) => a + p[1], 0) / poly.length;
    blocks.snow = 0.9;
    blocks.fan('ground', [cx, cz], poly, LAY.green, /yard/.test(name) ? INK.greenDeep : INK.green);
  }

  /* A place on a road out of town: `along` units in from where it leaves, and
     `side` units to the right of someone driving in. Off the road's own
     line, since a road that has just come into town may already be bending. */
  const onExit = (id, along, side) => {
    const e = streets.nodes[id].edges.find((k) => !k.beyond);
    const back = e.b === id;
    const s = back ? e.length - along : along;
    const q = e.samples.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a));
    const f = back ? -1 : 1;
    // (nx, nz) is to the right of the way the road is drawn.
    return {
      x: q.x + q.nx * f * side, z: q.z + q.nz * f * side,
      dx: q.nz * f, dz: -q.nx * f, half: e.half,
    };
  };

  /* The way in from the farm: the first of the exits. Where the car is put
     down on arriving, on its own side of the road, and how near the edge of
     town it has to come, on that road, to be on its way home. */
  const gateExit = streets.exits[0];
  const down = onExit(gateExit.id, 15, 1.9);
  const gate = { x: down.x, z: down.z, heading: Math.atan2(down.dx, down.dz) };
  const leaving = (x, z) => {
    const along = (x - gateExit.x) * gateExit.dx + (z - gateExit.z) * gateExit.dz;
    const across = Math.abs((x - gateExit.x) * gateExit.dz - (z - gateExit.z) * gateExit.dx);
    return along > -3 && across < gateExit.half + 1.5;
  };

  /* A board beside a road, on the right of whoever it faces: those driving
     in, or those driving out. */
  const beside = (id, along, forArrivals) => {
    const f = forArrivals ? 1 : -1;
    const q = onExit(id, along, f * (ROADS.highway.half + 3.9));
    return { x: q.x, z: q.z, yaw: Math.atan2(-q.dx * f, -q.dz * f) };
  };
  const boards = [
    { board: 'welcome', ...beside('hwN', 29, true) },
    { board: 'city', ...beside('hwN', 24, false) },
    { board: 'martvili', ...beside('mE', 14, false) },
    { board: 'welcome', ...beside('mE', 10, true) },
  ];
  scene.add(buildBoards(boards, solids, anisotropy));

  /* The shops along the main road, then the plots along the other streets,
     clear of the shops and the signs, and what grows between them all. */
  const lots = layShops(streets);
  /* And clear of hers: number 7, St. Nino Street; and of the four round that, which
     are somebody's in particular. */
  const [round7, back7] = [neighbours(), behind()];
  const spoken = [...lots, LOT, ...round7, ...back7];
  const plots = layPlots(streets, boards, spoken);
  const yards = buildYards(blocks, solids, views);
  const homes = [...round7.map((plot) => buildNextDoor(blocks, solids, views, plot)), ...plots.map((plot) => yards.put(plot, buildPlot))];
  const nextDoor = homes.filter((h) => h.who);
  for (const garden of [...back7, ...plots.gardens]) yards.put(garden, buildGarden);
  const planted = plantGaps(yards.put, streets, [...plots, ...plots.gardens, ...plots.open], boards, spoken);

  const nino7 = buildNino7({ blocks, solids, views, materials: townLook.materials });
  scene.add(nino7.swing);
  const gates = [...homes, ...nino7.doorsteps.map((gate, i) => ({ gate: { ...gate, wide: i ? 1.4 : 2.6 } }))];
  const wares = blocks.grained ? buildWares() : null; // what is on the stalls
  blocks.wares = wares;
  const centre = buildCentre({
    blocks, solids, views, streets, yards, shops: lots, homes: gates, scene, uniforms: townLook.uniforms, anisotropy,
    lamps: [...nino7.lamps, ...nextDoor.flatMap((h) => h.lamps)],
  });
  // The gutter, round all that; and over it before every gate, hers too.
  const wide = (list, w) => list.map(({ x, z }) => ({ x, z, wide: w }));
  const gutter = gutters(blocks, streets, solids, [...wide(homes.map((h) => h.gate), 1.8), ...wide(solids.all.filter((q) => q.id === 'gates'), 3.5), ...nino7.doorsteps.map((g, i) => ({ ...g, wide: i ? 1.8 : 3.8 }))]);
  const lights = air?.lamps ? air.lamps.plan([...centre.lamps.map(lampOf), ...centre.shops.map((s) => windowLamp(s.window))]) : null;
  if (lights) scene.getObjectByName('lamplight').visible = false; // which is only painted on
  // Before her own wall nobody leaves theirs.
  const free = (x, z) => { const [u, v] = townToLot(x, z); return Math.abs(u) < LOT.w / 2 + 2 && v > LOT.d / 2 && v < LOT.d / 2 + 4; };
  const parked = parkCars({ streets, solids, views, homes: gates, centre, free, besides: [...centre.vans, ...nextDoor.flatMap((h) => h.cars)] });
  // Laid last, since what is in the way is everything above.
  const walks = layWalks({ streets, solids, homes, centre: { ...centre, square: BAZAAR, yard: YARD }, visits: { nino7: VISITS } });
  const inThem = { coming: null, now: null, at: 0 }; // the kiosks
  const shown = (mesh, layer) => {
    mesh.receiveShadow = true;
    mesh.castShadow = layer === 'solid';
    mesh.customDepthMaterial = townLook.shade;
  };
  const stands = blocks.build(townLook.materials, shown);
  yards.open(stands, townLook.materials, shown);
  scene.add(stands);

  if (wares) scene.add(wares.group);
  if (grove) scene.add(grove.build(far));
  const turf = plants && buildTurf({
    look: townLook, surfaces: townLook.surfaces, bounds, around: 80, solids: solids.all, ...plants, ...plants.turf,
    ground: () => [...scene.children.filter((m) => m.name === 'grass'), ...blocks.meshes.filter((m) => m.userData.layer === 'ground')],
  });
  if (turf) {
    const hall = SITES.market; // which has a floor, and is open at the front
    turf.keepOff(hall.x, hall.z, hall.w + 0.3, hall.d + 0.3, hall.yaw);
    scene.add(turf.mesh);
  }

  const north = new THREE.Vector3(MAP.north.x, 0, MAP.north.z).normalize();
  const mountains = air && buildMountains(air.hills, { east: { x: -north.z, z: north.x }, north, pars: AIR_PARS, uniforms: air.uniforms, lit: air.lit });
  const horizon = mountains?.mesh ?? buildHorizon();
  scene.add(horizon);
  /* It is lent to the country round about, where the road out of town goes: the
     same mountains, seen from where the map is square to the compass. */
  let faced = [1, 0];
  const beyond = {
    mesh: horizon,
    turned: () => faced,
    /** `to` is which way north is, wherever it now stands. */
    face(to) {
      faced = [north.x * to.x + north.z * to.z, north.x * to.z - north.z * to.x];
      if (mountains) mountains.face(to);
      else horizon.rotation.y = Math.atan2(to.x, to.z) - Math.atan2(north.x, north.z);
    },
    /** What it all fades to, where there is no card to say. */
    haze(sunAlt, moonlight, out) { if (!air) hazeAt(sunAlt, moonlight, out); },
    at(from) { horizon.position.set(from.x, from.y * (1 - 99 / far), from.z); },
    update({ season: now, night, rain, fog }) {
      if (mountains) { mountains.update(air.renderer, now, rain); return; }
      horizon.material.uniforms.haze.value.copy(fog);
      horizon.material.uniforms.light.value = 0.95 - 0.88 * Math.min(1, night * 1.35);
    },
  };
  scene.traverse((o) => { if (o.material) o.material.toneMapped = false; });

  /* ---------------------------------------------------------------- */
  /* Moving about in it                                                 */
  /* ---------------------------------------------------------------- */

  const step = { x: 0, z: 0 };
  /** One walker's step from here to there: round what is in the way, along
      it if it is a wall, and never past the edge of town. */
  function move(fromX, fromZ, toX, toZ, r, out, extra = null, but = null) {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const pieces = Math.max(1, Math.ceil(Math.hypot(dx, dz) / PIECE));
    let x = fromX;
    let z = fromZ;
    for (let i = 0; i < pieces; i += 1) {
      step.x = x + dx / pieces;
      step.z = z + dz / pieces;
      streets.keepIn(step);
      solids.push(step.x, step.z, r, step, extra, but);
      /* Pushed into a corner with nowhere to go: stay put. Unless she was
         already in something, when moving is the only way out. */
      if (solids.hit(step.x, step.z, r - 0.01, but) && !solids.hit(x, z, r - 0.01, but)) break;
      x = step.x;
      z = step.z;
    }
    out.x = x;
    out.z = z;
  }

  const her = new THREE.Vector3(1e6, 0, 1e6); // where she stands, if she is on foot
  let ripe = season === 'autumn'; // and there are grapes on the vines
  function look(from, thin, camera = null) {
    yards.look(from, far);
    if (camera) { grove?.sort(camera, far); turf?.sort(camera, paintedFor, her); wares?.sort(camera, paintedFor); }
    blocks.cull(from, far + 2, { near: far * 0.48, ripe: ripe ? far * 0.48 : 0 }, thin);
    beyond.at(from);
  }

  const past = (x, z) => streets.past(x, z) > 0;
  /** Can a car not be here? */
  const blocked = (x, z, r) => past(x, z) || solids.hit(x, z, r) !== null;

  /** The road out of town a car is up against, if it is. */
  function exitAt(x, z) {
    return streets.exits.find((e) => Math.hypot(x - e.x, z - e.z) < 6) ?? null;
  }

  /** What to call where someone is standing: a street, the park or the station. */
  function placeName(x, z) {
    if (inside(streets.greens.park, x, z)) return { id: 'park', ...PARK_NAME };
    if (inside(YARD, x, z)) return { id: 'station', ...STATION_NAME };
    for (const id of Object.keys(GREEN_NAMES)) if (inside(streets.greens[id], x, z)) return { id, ...GREEN_NAMES[id] };
    const n = streets.nearest(x, z, 9);
    if (!n || n.distance > n.edge.half + n.edge.pave + 2.4 || !n.edge.name) return null;
    return { id: n.edge.name, ...streetName(n.edge.name) };
  }

  /** And behind a house, or in a garden: the street that is nearest. */
  const streetBy = (x, z) => { const n = streets.nearest(x, z, 60, (e) => !e.name); return n && streetName(n.edge.name); };

  /* What she can go up: the stairs of her own house, and of the two over the way who live upstairs
     (across.js). How far up that is where somebody is, and the stair that is there. */
  const climbs = nextDoor.map((h) => h.climb).filter(Boolean);
  const climbBy = (x, z) => climbs.find((c) => Math.abs(c.x - x) < c.r && Math.abs(c.z - z) < c.r);

  const town = {
    id: 'khoni',
    name: 'Khoni',
    scene,
    grove,
    turf,
    her,
    streets, far, // and how far off there is anything to see
    solids,
    views,
    blocks,
    bounds,
    homes,
    nino7,
    rise: (x, z, up) => climbBy(x, z)?.rise(x, z) || nino7.rise(x, z, up),
    stair: (x, z) => climbBy(x, z)?.stair(x, z) ?? nino7.stair(x, z),
    centre,
    walks,
    gate,
    leaving,
    move,
    blocked,
    onRoad: (x, z, margin = 0) => streets.onRoad(x, z, margin),
    exitAt,
    placeName, streetBy,
    /** Everything that depends on where it is seen from: which squares to
        draw, and the hills. They stand as far off as ever, and at the height
        where the ground has just gone into the haze, so that they come out
        of it there: level with that, whatever height the camera is at. */
    look,
    /** Once a frame drawn: the season on the ground, the haze by the hour,
        and only the squares near the camera. */
    view: (a, b) => clearView(views, a, b, solids),
    plain: (a, b) => plainSight(views, solids, a, b),
    past: (a, b) => clearOfCars(town.traffic?.near(a.x, a.z, 8) ?? [], a, b),
    post: (a, b, wide) => postBefore(solids, a, b, wide) || postBefore(views, a, b, wide),
    over: (a) => overhead(views, a),
    /** As near as it comes to her it may be in the post of a gate: then a little nearer. */
    outOf(a, b, share) {
      for (let k = share; k > share * 0.5; k -= share * 0.05) { const s = solids.hit(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, 0.07); if (!s || s.h < a.y + (b.y - a.y) * k - 0.1) return k; }
      return share;
    },
    /** How far in under the bazaar's roof: 0 is out of doors, 1 is where the day does not reach. */
    roofed(x, z) {
      const { x: mx, z: mz, w, d, yaw } = SITES.market; const [dx, dz, c, s] = [x - mx, z - mz, Math.cos(yaw), Math.sin(yaw)];
      const f = Math.min(1, Math.max(0, Math.min(w / 2 - Math.abs(dx * c - dz * s), d / 2 - Math.abs(dx * s + dz * c)) / 2.2)); return f * f * (3 - 2 * f);
    },
    lampsOut(out) { scene.getObjectByName('lamplight').visible = !out && !lights; },
    /** What there is to see by after dark, where that can be worked out (lamps.js). */
    lights,
    mountains, beyond,
    /** What there is behind the windows and on the stalls, where that is drawn. */
    closeUp: () => ({
      wares: wares?.state() ?? null,
      panes: blocks.meshes.filter((m) => m.userData.layer === 'panes').flatMap((m) => {
        const { position: p, normal: n, color: c, made } = m.geometry.attributes;
        return Array.from({ length: p.count / 6 }, (_, i) => i * 6).map((i) => ({
          x: p.getX(i), y: p.getY(i), z: p.getZ(i), nx: n.getX(i), nz: n.getZ(i), whose: c.getW(i), room: Math.round(c.getZ(i) * 255), w: made?.getX(i) ?? 0, h: made?.getY(i) ?? 0,
        }));
      }),
    }),
    /** Everything that stands still, for whoever wants to look at it from above (rain.js). */
    stands,
    kiosks: () => inThem.now,
    /* The numbers the hour and the season come down to. */
    lookState: () => Object.fromEntries(Object.entries(townLook.uniforms).map(([k, v]) => [k, v.value])),
    update({ season: now, hour, night, sunAlt, moonlight, camera, now: ms, wind, rain }) {
      paintGround(now);
      townLook.update({ hour, night, season: now, now: ms, wind }); ripe = now === 'autumn';
      centre.light(townLook.uniforms.uLamp.value);
      // By day there is none on the ground. It is sent for all the same, with nothing in it, so that
      // the card has it ready by the evening.
      scene.getObjectByName('lamplight').geometry.setDrawRange(0, townLook.uniforms.uLamp.value > 0 ? Infinity : 0);
      centre.station.board.update(hour, townLook.uniforms.uLamp.value, Math.hypot(camera.position.x - centre.station.x, camera.position.z - centre.station.z) < 45);
      // What is in the kiosks comes when somebody is near enough to see that there is any (kiosks.js).
      const { kiosks } = centre.station; const off = Math.hypot(camera.position.x - kiosks[1].x, camera.position.z - kiosks[1].z);
      if (off < 75 && !inThem.coming) inThem.coming = import('./kiosks.js').then((m) => { inThem.now = m.buildKiosks({ materials: townLook.materials, kiosks, hours: hours.kiosks, hour }); scene.add(inThem.now.group); });
      inThem.now?.update(hour, Math.min(0.25, (ms - inThem.at) / 1000), off); inThem.at = ms;
      beyond.haze(sunAlt, moonlight, scene.fog.color);
      beyond.update({ season: now, night, rain, fog: scene.fog.color });
      look(camera.position, undefined, camera);
    },
    /** What is underfoot, by its name in surfaces.js; grass, where there is nothing else. */
    underfoot: (x, z) => blocks.under('ground', x, z) ?? 'grass',
    report: () => ({
      junctions: Object.keys(streets.nodes).filter((k) => !k.endsWith('+')).length,
      roads: streets.edges.filter((e) => !e.beyond).length,
      length: streets.edges.filter((e) => !e.beyond).reduce((a, e) => a + e.length, 0),
      pavement: laid.pavement,
      homes: homes.length,
      ...planted,
      gateBenches: homes.filter((h) => h.bench).length, gutter,
      ...centre.report,
      solids: solids.count,
      meshes: blocks.meshes.length,
      grapes: blocks.meshes.reduce((n, m) => n + (m.userData.layer === 'ripe' && m.visible ? m.geometry.drawRange.count / 3 : 0), 0), // drawn just now
      yards: yards.state(),
      triangles: blocks.triangles() + grassGeo.index.count / 3,
      ground: grassGeo.index.count / 3,
      bytes: blocks.bytes(),
      boards,
    }),
  };
  town.people = buildPeople({ town, uniforms: townLook.uniforms, hours, residents: NEIGHBOURS, visits: { nino7: VISITS } });
  if (lights) town.people.realLamps();
  town.traffic = buildTraffic({ town, uniforms: townLook.uniforms, parked });
  scene.add(...town.people.meshes, ...town.traffic.meshes);
  /** New Year, from the first time that there is any of it (newyear.js): `holiday` is how far into it one is, or null. */
  const feast = { on: false, is: null };
  town.keepNewYear = (now) => {
    if (now.holiday !== null && !feast.on) { feast.on = true; import('./newyear.js').then((m) => { feast.is = m.buildNewYear({ town, materials: townLook.materials, uniforms: townLook.uniforms, far }); scene.add(feast.is.group); }, () => { setTimeout(() => { feast.on = false; }, 9000); }); }
    feast.is?.update(now);
  };
  town.newYear = () => feast.is;
  /** What strays about in it comes a little after it (strays.js, by outthere.js). */
  town.strays = null;
  town.birds = null; // nor do these: birds.js
  town.letOut = (buildStrays, buildBirds, cry) => { town.strays = buildStrays({ town, uniforms: townLook.uniforms }); town.birds = buildBirds({ town, cry }); scene.add(...town.strays.meshes, town.birds.mesh); };
  return town;
}
