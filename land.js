/* land.js — the ground of the country, wherever it is not grass.
 *
 * The roads were ribbons of plain grey with a white line ruled down each side,
 * and every one had its lines carried straight across every other. These are
 * the town's (khoni.js): tarmac that is worn where the wheels go, with an edge
 * that crumbles into what grows beside it, and paint only along the ones that go
 * from one place to another, and none where they meet.
 *
 * And beyond the last hill the world stopped. Now there are fields, as far as
 * one can see, and the road to Khoni goes on through them.
 */
import * as THREE from 'three';
import { madeOf } from './surfaces.js';

const TAR = '#727377'; // as in the town: the road through, and a side street
const TAR_LANE = '#85837b';
const NEW = '#66676b';
const OLD = '#7d7e81';
const VERGE = '#93a05c';
const PAINT = '#f1eee2';
madeOf('asphalt', TAR, TAR_LANE, NEW, OLD, '#77756e', '#918f86');
madeOf('grass', VERGE);
madeOf('line', PAINT);

const LIFT = 0.06; // of the middle of a road, over the ground
const LOW = -0.055; // and of the grass at the end of its verge
const SHOULDER = 1.05; // how far it takes to get from one to the other
const RUNG = 0.8;
const chance = (x, z, salt) => { const s = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453123; return s - Math.floor(s); };

/** `roads`: { id, samples: [{ x, z, nx, nz }], length, half, through, open }, of
    which the ones that go `through` have a line down the middle, and an end that
    is `open` is not the end of it, and with no paint near any of `bare` where
    there is some of another sort. `heightAt` is the ground as it is drawn;
    `next(road, x, z)` is how far it is from there to the middle of any other
    road, and half how wide that is. `rest` is waited for every so often. */
export async function layRoads(blocks, roads, { heightAt, next, rest = () => {} }) {
  const D = 0.35;
  const leanAt = (x, z) => {
    const [nx, nz] = [heightAt(x - D, z) - heightAt(x + D, z), heightAt(x, z - D) - heightAt(x, z + D)];
    const l = Math.hypot(nx, 2 * D, nz);
    return [nx / l, (2 * D) / l, nz / l];
  };
  for (const [order, road] of roads.entries()) {
    const { samples, length, half, through } = road;
    /* One of any two is over the other, all through where they meet; and a lane is
       under whatever it comes out on, and stops there. */
    const lift = (through ? LIFT : LIFT - 0.02) + order * 0.002;
    const tar = through ? TAR : TAR_LANE;
    const shed = through ? 0.15 : 0.35;
    const last = samples.length - 1;
    const n = Math.min(last, Math.ceil(length / RUNG));
    const rungs = Array.from({ length: n + 1 }, (_, i) => { const u = Math.round((i / n) * last); return { ...samples[u], s: (u / last) * length }; });
    const over = (d) => (Math.abs(d) <= half ? lift : THREE.MathUtils.lerp(lift, LOW, Math.min(1, (Math.abs(d) - half) / SHOULDER)));
    /* So far along and so far from the middle: where that is, how high, and which way the ground faces. */
    const spot = (r, d, up = 0) => { const [x, z] = [r.x + r.nx * d, r.z + r.nz * d]; return { p: [x, heightAt(x, z) + over(d) + up, z], n: leanAt(x, z), t: [r.s, d] }; };
    const strip = (a, b, d0, d1, hex, { up = 0, fray = null, shade = 1 } = {}) => {
      const c = [spot(a, d0, up), spot(a, d1, up), spot(b, d1, up), spot(b, d0, up)];
      blocks.drape('ground', c.map((q) => q.p), hex, { shade, cut: c.map((q) => q.t), lean: c.map((q) => q.n), fray });
    };
    const ACROSS = 6;
    const out = [0, 1, 1, 0]; // frayed on the side that is farther from the middle
    const free = (r, d) => { const o = next(road, r.x + r.nx * d, r.z + r.nz * d); return o.distance > o.half; };
    for (let i = 0; i < n; i += 1) {
      if (i % 8 === 0) await rest();
      const [a, b] = [rungs[i], rungs[i + 1]];
      blocks.snow = shed;
      const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, nx: a.nx, nz: a.nz };
      for (let k = 0; k < ACROSS; k += 1) {
        const [d0, d1] = [half * ((k * 2) / ACROSS - 1), half * (((k + 1) * 2) / ACROSS - 1)];
        if (!through) { const o = next(road, mid.x + mid.nx * (d0 + d1) / 2, mid.z + mid.nz * (d0 + d1) / 2); if (o.distance < o.half - 0.6) continue; }
        strip(a, b, d0, d1, tar);
      }
      for (const side of [1, -1]) {
        // The verge, trodden and dusty; and neither it nor the tarmac stops at a line.
        if (!free(mid, side * (half - 0.5))) continue; // out on another road
        /* Two that come together have a wedge between them, narrower and narrower,
           that everybody has always cut across. */
        const shut = [0.1, 0.7, SHOULDER, 1.6, 2.2, 2.8].find((d) => !free(mid, side * (half + d)));
        if (shut) {
          blocks.snow = shed;
          strip(a, b, side * half, side * (half + shut + 1), tar, { up: -0.002 });
          continue;
        }
        blocks.snow = 0.8;
        strip(a, b, side * (half - 0.12), side * (half + 0.55), VERGE, { up: -0.012 });
        if (blocks.grained) {
          strip(a, b, side * (half + 0.55), side * (half + SHOULDER), VERGE, { up: -0.012, fray: out });
          blocks.snow = shed;
          strip(a, b, side * half, side * (half + 0.42), tar, { up: -0.002, fray: out });
        }
      }
      const o = next(road, mid.x, mid.z);
      const clear = o.distance > o.half + 1.3 && !(road.bare ?? []).some((q) => Math.hypot(q.x - mid.x, q.z - mid.z) < 2.4);
      blocks.snow = shed;
      if (through && clear && i % 5 < 2) strip(a, b, 0.06, -0.06, PAINT, { up: 0.012 });
      if (clear) {
        const c = chance(mid.x, mid.z, 11);
        if (c < 0.09) { // mended
          const d = (chance(mid.x, mid.z, 12) - 0.5) * half * 1.4;
          const w = 0.25 + chance(mid.x, mid.z, 13) * 0.4;
          strip(a, b, Math.max(-half, d - w), Math.min(half, d + w), c < 0.05 ? (through ? NEW : '#77756e') : (through ? OLD : '#918f86'), { up: 0.006 });
        }
      }
    }
    /* Where one of them simply stops, it does not stop at a line either. */
    if (blocks.grained) for (const [end, r, way] of [['start', rungs[0], -1], ['end', rungs[n], 1]]) {
      const o = next(road, r.x, r.z);
      if (road.open === end || o.distance < o.half + 0.5) continue;
      const on = { ...r, x: r.x - r.nz * way * 0.7, z: r.z + r.nx * way * 0.7, s: r.s + way * 0.7 };
      blocks.snow = shed;
      for (let k = 0; k < ACROSS; k += 1) strip(r, on, half * ((k * 2) / ACROSS - 1), half * (((k + 1) * 2) / ACROSS - 1), tar, { up: -0.002, fray: [0, 0, 1, 1] });
    }
  }
}

/* -------------------------------------------------------------------- */
/* Beyond                                                                 */
/* -------------------------------------------------------------------- */

const FIELD = [26, 34]; // metres: one family's, and the next one's
const CROPS = ['#b9b45c', '#8a9c3c', '#a59a58']; // hay, maize, and what has been cut

/** The fields past the edge of the hills. The hills are `half` across each way in
    squares of `step`, and go on for `rim` squares more, lower and lower, until it
    is level; and then it is level for as far as one can see, which is `sight`.
    `paint(colour, x, z, up, season)` is what colour grass is. */
export function buildFields({ half, step, rim, sight, heightAt, paint }) {
  const edge = half + rim * step;
  const spots = []; const index = [];
  // What is left of the hills: the same squares, and not the ones there already are.
  const n = Math.round((half * 2) / step) + rim * 2;
  const row = n + 1;
  for (let j = 0; j <= n; j += 1) for (let i = 0; i <= n; i += 1) { const [x, z] = [-edge + i * step, -edge + j * step]; spots.push(x, heightAt(x, z), z); }
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      if (i >= rim && i < n - rim && j >= rim && j < n - rim) continue;
      const a = j * row + i;
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  /* And the level, in larger squares that begin exactly there. Their edges have
     fewer points in them than the hills' have, and between two that ought to meet
     there can be a dot of nothing: so they go on a little way underneath. */
  const under = Math.round(edge / 8);
  const S = edge / under;
  const m = Math.ceil((half + sight + 10) / S);
  const from = spots.length / 3;
  for (let j = -m; j <= m; j += 1) for (let i = -m; i <= m; i += 1) spots.push(i * S, Math.max(Math.abs(i), Math.abs(j)) < under ? -3 : 0, j * S);
  const wide = m * 2 + 1;
  for (let j = -m; j < m; j += 1) {
    for (let i = -m; i < m; i += 1) {
      if (i >= 1 - under && i < under - 1 && j >= 1 - under && j < under - 1) continue;
      const a = from + (j + m) * wide + i + m;
      index.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  /* Where it meets the hills it faces the way they do: the same ground, on
     both sides of a line nobody should be able to find. */
  const up = geo.attributes.normal;
  for (let k = 0; k < from; k += 1) {
    const [x, z] = [spots[k * 3], spots[k * 3 + 2]];
    const v = new THREE.Vector3(heightAt(x - step, z) - heightAt(x + step, z), 2 * step, heightAt(x, z - step) - heightAt(x, z + step)).normalize();
    up.setXYZ(k, v.x, v.y, v.z);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(spots.length), 3));
  const tint = new THREE.Color(); const crop = new THREE.Color();
  function season(now) {
    const c = geo.attributes.color;
    for (let k = 0; k < c.count; k += 1) {
      const [x, z] = [spots[k * 3], spots[k * 3 + 2]];
      paint(tint, x, z, up.getY(k), now);
      const off = Math.max(Math.abs(x), Math.abs(z)) - half;
      if (now !== 'winter' && off > 0) {
        const f = chance(Math.floor(x / FIELD[0]), Math.floor(z / FIELD[1]), 5);
        if (f < 0.66) tint.lerp(crop.set(CROPS[Math.floor(f / 0.22)]), 0.42 * Math.min(1, off / 8));
      }
      c.setXYZ(k, tint.r, tint.g, tint.b);
    }
    c.needsUpdate = true;
  }
  return { geo, season, edge };
}

/** Where trees stand out there: along the edges of the fields, and here and there
    a gap. `clear(x, z)` is whether one may. */
export function hedgerows({ from, to, clear }) {
  const out = [];
  const along = (x, z, k) => {
    const off = Math.max(Math.abs(x), Math.abs(z));
    if (off < from || Math.hypot(x, z) > to || chance(x, z, 3) < 0.42 || !clear(x, z)) return;
    // Thinner, the farther off: from here nobody can count them.
    if (chance(x, z, 4) < (off - from) / (to - from) * 0.6) return;
    out.push({ x: x + (chance(x, z, 6) - 0.5) * 2.4, z: z + (chance(x, z, 7) - 0.5) * 2.4, h: 4.2 + chance(x, z, 8) * 3.6, kind: chance(x, z, 9) < 0.2 ? 'pine' : chance(x, z, 9) < 0.36 ? 'bush' : 'round', k });
  };
  const n = Math.ceil(to / Math.min(...FIELD)) + 1;
  for (let i = -n; i <= n; i += 1) {
    for (let t = -to; t < to; t += 6.4) { along(i * FIELD[0], t + chance(i, t, 1) * 3, 'x'); along(t + chance(i, t, 2) * 3, i * FIELD[1], 'z'); }
  }
  return out;
}
