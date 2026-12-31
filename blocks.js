/* blocks.js — builds a town's worth of small solid shapes into a few meshes.
 *
 * Khoni has a couple of hundred houses, a fence round every yard and a tree
 * in most of them. Drawn one object at a time that is thousands of draw
 * calls. So nothing in the town is an object: everything that stands still is
 * written, triangle by triangle, into the mesh for the forty-unit square of
 * ground it stands on, and a square costs one draw for each kind of surface
 * in it — solid things, leaves, glass — however much is there.
 *
 * Colour rides on the vertices, so there are no textures to load and no
 * material per colour. Shading is flat, like everything else in this game:
 * each face carries its own normal, and faces share no vertices.
 *
 * A vertex colour has a fourth part, and since nothing here is transparent it
 * is free to say what a face is made of: see KIND. That is how the glass of
 * two hundred houses can light up at dusk, and every leaf in the town turn in
 * autumn, without either being a mesh of its own.
 *
 * Nor is it all: on a machine with a graphics card a face also carries what it
 * is made of, and where on a sheet of that it was cut from (surfaces.js), so
 * that bricks lie level, boards run along a wall and the ridges of a roof run
 * down it, whichever way the house stands.
 *
 * A pen writes in one place. blocks.at(x, z, yaw) returns one, and what it
 * draws is in its own frame: x across, y up, z out towards the front. That is
 * how a house is described once and stood on any street at any angle.
 */
import * as THREE from 'three';
import { FINE, SHEETS, STUFF, STUFF_NAMES, stuffOf } from './surfaces.js';

const colourCache = new Map();
const inks = new Map(); // and back again, from what is on a face to what it is made of
const inkOf = (r, g, b) => (r * 65536 + g) * 65536 + b;
/* A colour as linear 0..65535 components. Sixteen bits rather than eight:
   light falls off so steeply in linear terms that eight bits leave only a
   handful of steps for everything darker than a doorway. */
function linear(hex) {
  let c = colourCache.get(hex);
  if (!c) {
    const k = new THREE.Color(hex);
    c = [k.r, k.g, k.b];
    c.made = stuffOf(hex);
    colourCache.set(hex, c);
    inks.set(inkOf(...c.map((v) => Math.min(65535, Math.round(v * 65535)))), c.made);
  }
  return c;
}

/* What the fourth part of a colour says about a solid face.

   `glass(v)`: a window. It is lit when more than `v` of the town's windows
   are, so a window with a low number is the first on and the last off.
   `leaf(v)`: leaves, and which way they turn in autumn, gold to red.
   `fruit(v)`: leaves again, of the trees that flower in spring.
   `lamp()`: a street lamp's glass, lit from dusk to dawn.
   `dry()`: under a roof, where no snow lies on it.
   Anything else is 1, and plain.

   And at number 7, where one stands under the trees and not across the street
   from them, what comes and goes with the year. Out of its season none of this
   is drawn at all:
   `falls(v)`: leaves again, that are gone in winter.
   `flowers(v)`: the same, of a tree that flowers in spring.
   `bare()`: the twigs that were under them.
   `summer()`, `autumn()`: what is ripe then, and gone after.
   `late()`: what hangs on the bare tree into the winter, as persimmons do.
   `blooms()`: roses, which are there until it is winter.

   On the ground it says something else: how much of the snow it sheds. */
export const KIND = {
  glass: (v) => 0.02 + 0.4 * v,
  leaf: (v) => 0.5 + 0.2 * v,
  fruit: (v) => 0.75 + 0.15 * v,
  lamp: () => 0.97,
  dry: () => 0.995,
  falls: (v) => 0.905 + 0.01 * v,
  flowers: (v) => 0.918 + 0.006 * v,
  bare: () => 0.928,
  summer: () => 0.932,
  autumn: () => 0.936,
  late: () => 0.94,
  blooms: () => 0.944,
};

/* A stuff's sheet, in metres, and which way round it goes. */
const CUT = STUFF_NAMES.map((name) => ({ size: SHEETS[STUFF[name].sheet], along: STUFF[name].along ?? 'grain' }));
const TARMAC = STUFF_NAMES.indexOf('asphalt');

/* What is too thin to be drawn, a metre off: a line of a picture 512 high. */
const THIN = (2 * Math.tan((48 / 2) * (Math.PI / 180))) / 512;

class Part {
  constructor(grained) {
    this.n = 0; // triangles
    this.room = 256;
    this.made = grained ? new Int16Array(this.room * 12) : null; // where on the sheet, of what, and how frayed
    this.pos = new Float32Array(this.room * 9);
    this.nor = new Int8Array(this.room * 12);
    this.col = new Uint16Array(this.room * 12);
    this.step = new Uint8Array(this.room);
  }

  /* Twice the room, when it runs out: a square of the town holds anything
     from a dozen triangles to ten thousand. */
  grow() {
    this.room *= 2;
    for (const [k, Type] of [['pos', Float32Array], ['nor', Int8Array], ['col', Uint16Array], ['step', Uint8Array], ['made', Int16Array]]) {
      if (!this[k]) continue;
      const more = new Type(this[k].length * 2);
      more.set(this[k]);
      this[k] = more;
    }
  }

  /** `cut` is where each corner is on what it is made of, in metres, and
      `made` what that is; `fray` how near each is to the end of it. */
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, c, shade, alpha = 1, cut = null, made = c.made, fray = null) {
    /* Where it is dug out the ground is laid round that. */
    if (this.pits && ay > 0) {
      const on = (i) => [...(cut ? [cut[i * 2], cut[i * 2 + 1]] : [0, 0]), fray ? fray[i] : 0];
      const left = around([[ax, az, ...on(0)], [bx, bz, ...on(1)], [cx, cz, ...on(2)]], this.pits);
      if (left) {
        const { pits } = this; this.pits = null;
        for (const [p, q, r] of left) this.tri(p[0], ay, p[1], q[0], ay, q[1], r[0], ay, r[1], c, shade, alpha, cut && Object.assign([p, q, r].flatMap((k) => [k[2], k[3]]), { across: cut.across }), made, fray && [p[4], q[4], r[4]]);
        this.pits = pits; return;
      }
    }
    const ux = bx - ax; const uy = by - ay; const uz = bz - az;
    const vx = cx - ax; const vy = cy - ay; const vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (l < 1e-9) return;
    const long = Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2);
    nx = Math.round((nx / l) * 127);
    ny = Math.round((ny / l) * 127);
    nz = Math.round((nz / l) * 127);
    if (this.n === this.room) this.grow();
    const { pos, nor, col } = this;
    this.step[this.n] = stepOf(l / Math.sqrt(long));
    let p = this.n * 9;
    pos[p] = ax; pos[p + 1] = ay; pos[p + 2] = az;
    pos[p + 3] = bx; pos[p + 4] = by; pos[p + 5] = bz;
    pos[p + 6] = cx; pos[p + 7] = cy; pos[p + 8] = cz;
    const r = Math.min(65535, Math.round(c[0] * shade * 65535));
    const g = Math.min(65535, Math.round(c[1] * shade * 65535));
    const b = Math.min(65535, Math.round(c[2] * shade * 65535));
    const a = Math.round(alpha * 65535);
    p = this.n * 12;
    for (let i = 0; i < 12; i += 4) {
      nor[p + i] = nx; nor[p + i + 1] = ny; nor[p + i + 2] = nz;
      col[p + i] = r; col[p + i + 1] = g; col[p + i + 2] = b; col[p + i + 3] = a;
    }
    if (this.made) {
      const k = 1 / CUT[made].size;
      // As near nought as it can be without moving: a sheet repeats.
      const u0 = Math.floor(Math.min(cut[0], cut[2], cut[4]) * k);
      /* So far from the middle of a street says how it has worn; what is not a
         street is a long way from the middle of one. */
      const v0 = cut.across ? 0 : Math.floor(Math.min(cut[1], cut[3], cut[5]) * k) - (made === TARMAC ? 16 : 0);
      for (let i = 0; i < 3; i += 1) {
        this.made[p + i * 4] = Math.min(32767, Math.round((cut[i * 2] * k - u0) * FINE));
        this.made[p + i * 4 + 1] = Math.min(32767, Math.round((cut[i * 2 + 1] * k - v0) * FINE));
        this.made[p + i * 4 + 2] = made;
        this.made[p + i * 4 + 3] = 1 + Math.round((fray ? fray[i] : 0) * 1000);
      }
    }
    this.n += 1;
  }
}

/** What is left of a flat piece, by its corners [x, z, whatever else goes with them…], round the
    `pits`, each a ring of corners as well: in threes; or null if there is none of them under it. */
export function around(piece, pits) {
  const least = (list, k, how) => how(...list.map((p) => p[k]));
  const over = (a, b) => [0, 1].every((k) => least(a, k, Math.max) > least(b, k, Math.min) && least(a, k, Math.min) < least(b, k, Math.max));
  if (!pits.some((pit) => over(piece, pit))) return null;
  let all = [piece];
  for (const pit of pits) {
    const next = [];
    const way = Math.sign(pit.reduce((s, [x, z], i) => { const [u, v] = pit[(i + 1) % pit.length]; return s + x * v - u * z; }, 0));
    for (let p of all) {
      if (!over(p, pit)) { next.push(p); continue; }
      // Along each side of it in turn: what is out past that stays, and with the rest one goes on.
      pit.forEach(([x, z], i) => {
        const [u, v] = pit[(i + 1) % pit.length]; const off = (q) => way * ((u - x) * (q[1] - z) - (v - z) * (q[0] - x));
        const half = (s) => p.flatMap((a, k) => {
          const b = p[(k + 1) % p.length]; const [m, n] = [s * off(a), s * off(b)]; const out = m >= 0 ? [a] : [];
          if ((m > 0 && n < 0) || (m < 0 && n > 0)) out.push(a.map((w, j) => w + ((b[j] - w) * m) / (m - n)));
          return out;
        });
        const [out, rest] = [half(-1), half(1)];
        if (out.length > 2) next.push(out);
        p = rest;
      });
    }
    all = next;
  }
  return all.flatMap((p) => p.slice(2).map((c, i) => [p[0], p[i + 1], c]));
}

/* How thin a face is — its height off its longest side — in steps of a quarter of a doubling from a centimetre up:
   not its area, since a rail ten metres long and four centimetres high is gone
   from the picture as soon as its four centimetres are. */
const STEPS = 48;
const stepOf = (thin) => Math.max(0, Math.min(STEPS - 1, Math.floor(4 * Math.log2(thin * 100))));

/** The same faces, the thinnest last, and how many there are of each step or
    thicker: `atLeast[step]`. */
function thickestFirst({ n, pos, nor, col, step, made }) {
  const atLeast = new Uint32Array(STEPS + 1);
  for (let i = 0; i < n; i += 1) atLeast[step[i]] += 1;
  for (let s = STEPS - 1; s >= 0; s -= 1) atLeast[s] += atLeast[s + 1];
  const next = atLeast.slice(1); // where the next face of each step goes
  const out = { pos: new Float32Array(n * 9), nor: new Int8Array(n * 12), col: new Uint16Array(n * 12), made: made && new Int16Array(n * 12), atLeast };
  for (let i = 0; i < n; i += 1) {
    const to = next[step[i]];
    next[step[i]] += 1;
    for (let k = 0; k < 9; k += 1) out.pos[to * 9 + k] = pos[i * 9 + k];
    for (let k = 0; k < 12; k += 1) { out.nor[to * 12 + k] = nor[i * 12 + k]; out.col[to * 12 + k] = col[i * 12 + k]; if (made) out.made[to * 12 + k] = made[i * 12 + k]; }
  }
  return out;
}

export class Blocks {
  /** Whether faces are to say what they are made of: set by townlook.js. */
  static grained = false;

  constructor(cell = 40, grained = Blocks.grained) {
    this.cell = cell;
    this.grained = grained;
    this.parts = new Map(); // 'i,j' -> Map(layer -> Part)
    this.meshes = [];
    this.snow = 0; // how much snow lies on what is drawn flat, 0 to 1
    this.pits = null; // where the ground is dug out, each by its corners
  }

  part(x, z, layer) {
    const k = `${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}`;
    let byLayer = this.parts.get(k);
    if (!byLayer) { byLayer = new Map(); this.parts.set(k, byLayer); }
    let p = byLayer.get(layer);
    if (!p) { p = new Part(this.grained); byLayer.set(layer, p); }
    if (layer === 'ground') p.pits = this.pits;
    return p;
  }

  /** A pen at a place, facing `yaw` — its +z is that way — and `y` up. */
  at(x, z, yaw = 0, y = 0) {
    return new Pen(this, x, z, yaw, y);
  }

  /** A flat four-sided piece of ground, corners in order, facing up. What it
      is made of lies square to the map, unless `cut` says where each corner is
      on it: so far along a street, and so far from the middle of it. `fray`
      is how near each corner is to the end of it: at 1 there is none left. */
  flat(layer, a, b, c, d, y, hex, shade = 1, cut = null, fray = null) {
    const p = this.part((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, layer);
    const col = linear(hex);
    // Whichever way round the corners came, the top is up.
    const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
    const [q, s] = up ? [b, d] : [d, b];
    if (!p.made) {
      p.tri(a[0], y, a[1], q[0], y, q[1], c[0], y, c[1], col, shade, 1 - this.snow);
      p.tri(a[0], y, a[1], c[0], y, c[1], s[0], y, s[1], col, shade, 1 - this.snow);
      return;
    }
    const [ca, cb, cc, cd] = cut ?? [a, b, c, d];
    const [cq, cs] = up ? [cb, cd] : [cd, cb];
    const [fa, fb, fc, fd] = fray ?? [0, 0, 0, 0];
    const [fq, fs] = up ? [fb, fd] : [fd, fb];
    const one = [...ca, ...cq, ...cc];
    const two = [...ca, ...cc, ...cs];
    one.across = two.across = Boolean(cut);
    p.tri(a[0], y, a[1], q[0], y, q[1], c[0], y, c[1], col, shade, 1 - this.snow, one, col.made, [fa, fq, fc]);
    p.tri(a[0], y, a[1], c[0], y, c[1], s[0], y, s[1], col, shade, 1 - this.snow, two, col.made, [fa, fc, fs]);
  }

  /** The same on ground that is not level: each corner is [x, y, z], and `lean`
      which way the ground there faces, so that a road over a hill is as round
      as the hill is. */
  drape(layer, corners, hex, { shade = 1, cut = null, fray = null, lean = null } = {}) {
    const [a, b, c, d] = corners;
    const p = this.part((a[0] + c[0]) / 2, (a[2] + c[2]) / 2, layer);
    const col = linear(hex);
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
    const flat = cut ?? corners.map((q) => [q[0], q[2]]);
    for (const [i, j, k] of up ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) {
      const [q, r, t] = [corners[i], corners[j], corners[k]];
      const on = p.made && [...flat[i], ...flat[j], ...flat[k]];
      if (on && cut) on.across = true;
      const n = p.n;
      p.tri(...q, ...r, ...t, col, shade, 1 - this.snow, on, col.made, fray && [fray[i], fray[j], fray[k]]);
      if (lean && p.n > n) [i, j, k].forEach((m, v) => { for (let e = 0; e < 3; e += 1) p.nor[n * 12 + v * 4 + e] = Math.round(lean[m][e] * 127); });
    }
  }

  /** A strip round a piece of ground, `wide` across, where it gives way to
      what it lies on: grass into a path, a path into grass. */
  frayed(layer, ring, y, hex, wide, shade = 1) {
    if (!this.grained) return;
    const n = ring.length;
    const area = ring.reduce((s, p, i) => s + p[0] * ring[(i + 1) % n][1] - ring[(i + 1) % n][0] * p[1], 0);
    const side = Math.sign(area) || 1;
    const out = ring.map((p, i) => {
      const a = ring[(i + n - 1) % n];
      const b = ring[(i + 1) % n];
      const l0 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1;
      const l1 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
      const nx = ((p[1] - a[1]) / l0 + (b[1] - p[1]) / l1) * side;
      const nz = (-(p[0] - a[0]) / l0 - (b[0] - p[0]) / l1) * side;
      const k = (wide * 2) / Math.max(1, nx * nx + nz * nz);
      return [p[0] + nx * k, p[1] + nz * k];
    });
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      this.flat(layer, ring[i], ring[j], out[j], out[i], y, hex, shade, null, [0, 0, 1, 1]);
    }
  }

  /** A flat polygon with a middle everything in it can be seen from. */
  fan(layer, centre, ring, y, hex, shade = 1) {
    const p = this.part(centre[0], centre[1], layer);
    const col = linear(hex);
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const up = (a[1] - centre[1]) * (b[0] - centre[0]) - (a[0] - centre[0]) * (b[1] - centre[1]) > 0;
      const [q, s] = up ? [a, b] : [b, a];
      p.tri(centre[0], y, centre[1], q[0], y, q[1], s[0], y, s[1], col, shade, 1 - this.snow, p.made && [...centre, ...q, ...s]);
    }
  }

  disc(layer, x, z, r, y, hex, sides = 14) {
    const ring = [];
    for (let i = 0; i < sides; i += 1) {
      const t = (i / sides) * Math.PI * 2;
      ring.push([x + Math.cos(t) * r, z + Math.sin(t) * r]);
    }
    this.fan(layer, [x, z], ring, y, hex);
  }

  /** Everything written so far, as meshes. `materials` is layer -> material;
      `prepare(mesh, layer)` is called on each. */
  build(materials, prepare = () => {}) {
    const group = new THREE.Group();
    for (const [k, byLayer] of this.parts) {
      for (const [layer, p] of byLayer) {
        if (!p.n) continue;
        const geo = new THREE.BufferGeometry();
        const { pos, nor, col, made, atLeast } = thickestFirst(p);
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
        geo.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
        if (made) geo.setAttribute('made', new THREE.BufferAttribute(made, 4));
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, materials[layer]);
        mesh.name = `${layer}:${k}`;
        mesh.userData.layer = layer;
        mesh.userData.atLeast = atLeast;
        mesh.matrixAutoUpdate = false;
        prepare(mesh, layer);
        group.add(mesh);
        this.meshes.push(mesh);
      }
    }
    this.parts.clear();
    return group;
  }

  /** Leaves out the squares further than `range` from the camera: past the
      fog there is nothing to see, and the camera's own far plane is set for
      the farm's sky, a good deal further off. `ranges` is a shorter one for
      any layer that has one: a fence's pickets are gone well before that.

      And in the squares that are left, the faces too thin to see from here:
      `fine` is how thin that is a metre off. A window's sill eighty metres
      away is less than a line of the screen high. It costs what a wall does,
      and all that is seen of it is that it comes and goes as one walks. On the
      plainest picture a little sooner: the bars of a fence forty metres off,
      for six triangles in a hundred. */
  cull(from, range, ranges = {}, fine = this.grained ? THIN : THIN * 1.28) {
    for (const m of this.meshes) {
      const d = m.geometry.boundingBox.distanceToPoint(from);
      m.visible = d < (ranges[m.userData.layer] ?? range);
      if (m.visible) m.geometry.setDrawRange(0, 3 * m.userData.atLeast[stepOf(Math.max(0.01, d * fine))]);
    }
  }

  /** What is uppermost of a layer that lies flat, at (x, z): its name in
      surfaces.js, or null where there is nothing. For a foot coming down, twice
      a second at the most: it looks at every face of the square it is in. */
  under(layer, x, z) {
    let [high, of] = [-Infinity, null];
    for (const m of this.meshes) {
      const { min, max } = m.geometry.boundingBox;
      if (m.userData.layer !== layer || x < min.x || x > max.x || z < min.z || z > max.z || max.y < high) continue;
      const { position: { array: p }, color: { array: c }, made } = m.geometry.attributes;
      for (let i = 0; i < p.length; i += 9) {
        if (p[i + 1] < high) continue;
        const [ax, az, bx, bz, cx, cz] = [p[i] - x, p[i + 2] - z, p[i + 3] - x, p[i + 5] - z, p[i + 6] - x, p[i + 8] - z];
        const [u, v, w] = [ax * bz - az * bx, bx * cz - bz * cx, cx * az - cz * ax];
        if (!((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0))) continue;
        const k = (i / 9) * 12;
        if (made && made.array[k + 3] > 500) continue; // the frayed end of something, and there is more of what it lies on
        high = p[i + 1]; of = made ? made.array[k + 2] : inks.get(inkOf(c[k], c[k + 1], c[k + 2])) ?? 0;
      }
    }
    return of === null ? null : STUFF_NAMES[of];
  }

  /** What one face of a mesh of these is made of, by its name in surfaces.js. */
  made({ geometry }, face) {
    const { color: { array: c }, made } = geometry.attributes;
    return STUFF_NAMES[made ? made.array[face * 12 + 2] : inks.get(inkOf(c[face * 12], c[face * 12 + 1], c[face * 12 + 2])) ?? 0];
  }

  triangles() {
    return this.meshes.reduce((n, m) => n + m.geometry.attributes.position.count / 3, 0);
  }

  bytes() {
    return this.meshes.reduce((n, m) => n + m.geometry.attributes.position.count * (this.grained ? 32 : 24), 0);
  }
}

export class Pen {
  constructor(blocks, x, z, yaw, y) {
    this.blocks = blocks;
    this.x = x;
    this.z = z;
    this.y = y;
    this.c = Math.cos(yaw);
    this.s = Math.sin(yaw);
    this.layerName = 'solid';
    this.target = null;
    this.shade = 1;
    this.alpha = 1;
    this.stuff = null;
    this.shapes = 0; // drawn so far, and `one` a shape of several faces
    this.one = false;
  }

  get yaw() { return Math.atan2(this.s, this.c); }

  /** What the next shapes are made of, whatever their colour; or, with no
      name, what that colour usually is. */
  made(name = null) { this.stuff = name === null ? null : STUFF_NAMES.indexOf(name); return this; }

  /** What the next shapes are made of: see KIND. */
  of(alpha = 1) { this.alpha = alpha; return this; }

  /** Which surface the next shapes belong to. */
  on(layer) {
    this.layerName = layer;
    this.target = null;
    return this;
  }

  /** Lightens or darkens what follows, for a little difference between things
      that are otherwise the same. */
  tone(shade) { this.shade = shade; return this; }

  part() {
    if (!this.target) {
      const [x, z] = this.home ?? [this.x, this.z];
      this.target = this.blocks.part(x, z, this.layerName);
    }
    return this.target;
  }

  wx(x, z) { return this.x + x * this.c + z * this.s; }
  wz(x, z) { return this.z - x * this.s + z * this.c; }
  /** A point of this pen's frame, in the world. */
  world(x, z) { return [this.wx(x, z), this.wz(x, z)]; }

  /* Where three points of a face are on a sheet of what it is made of: so far
     along it, level, and so far up its slope. Something with a grain has it
     the long way, and no two pieces are off the same part of the tree. */
  cut(a, b, c, made) {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const flat = Math.hypot(nx, nz);
    const l = Math.hypot(flat, ny) || 1;
    // Along, level; and up, which on the flat is away.
    const [tx, tz] = flat / l < 0.03 ? [1, 0] : [nz / flat, -nx / flat];
    const [bx, by, bz] = [(ny * tz) / l, (nz * tx - nx * tz) / l, (-ny * tx) / l];
    const out = [a, b, c].flatMap((p) => [p[0] * tx + p[2] * tz, p[0] * bx + p[1] * by + p[2] * bz]);
    const { along } = CUT[made];
    const turn = along === 'up' || (along === 'grain'
      && Math.max(out[1], out[3], out[5]) - Math.min(out[1], out[3], out[5]) > Math.max(out[0], out[2], out[4]) - Math.min(out[0], out[2], out[4]));
    if (turn) for (let i = 0; i < 6; i += 2) [out[i], out[i + 1]] = [out[i + 1], -out[i]];
    const [x, z] = this.home ?? [this.x, this.z];
    const s = Math.sin(x * 127.1 + z * 311.7 + (along === 'grain' ? this.shapes * 74.7 : 0)) * 43758.5453;
    const slip = s - Math.floor(s);
    for (let i = 0; i < 6; i += 2) {
      out[i] += slip * 24;
      if (along === 'grain') out[i + 1] += slip * 377;
    }
    return out;
  }

  tri(a, b, c, hex) {
    const part = this.part();
    if (!this.one) this.shapes += 1;
    if (part.idle) return this; // it is only being planned
    const ink = linear(hex);
    const made = this.stuff ?? ink.made;
    part.tri(
      this.wx(a[0], a[2]), this.y + a[1], this.wz(a[0], a[2]),
      this.wx(b[0], b[2]), this.y + b[1], this.wz(b[0], b[2]),
      this.wx(c[0], c[2]), this.y + c[1], this.wz(c[0], c[2]),
      ink, this.shade, this.alpha, part.made && this.cut(a, b, c, made), made,
    );
    return this;
  }

  /** Corners anticlockwise, seen from the side that shows. */
  quad(a, b, c, d, hex) {
    this.shapes += 1;
    this.one = true;
    this.tri(a, b, c, hex).tri(a, c, d, hex);
    this.one = false;
    return this;
  }

  /** A box standing on `y0`: centred on (x, z), `w` across, `h` up, `d` deep.
      `open` leaves faces out, by letter: b(ottom) is left out unless asked
      for with 'B', since nearly everything stands on something. */
  box(x, y0, z, w, h, d, hex, open = '') {
    const x0 = x - w / 2; const x1 = x + w / 2;
    const z0 = z - d / 2; const z1 = z + d / 2;
    const y1 = y0 + h;
    if (!open.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], hex);
    if (!open.includes('k')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], hex);
    if (!open.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], hex);
    if (!open.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], hex);
    if (!open.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], hex);
    if (open.includes('B')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], hex);
    return this;
  }

  /** A flat piece on one of the four sides of a box of `w` by `d` centred
      here, seen from outside: `side` is f(ront), k (back), l(eft) or r(ight),
      `u` along it from the middle, `y0` up it, and `out` off it. */
  panel(side, w, d, u, y0, pw, ph, out, hex) {
    const a = u - pw / 2; const b = u + pw / 2;
    const y1 = y0 + ph;
    if (side === 'f') { const z = d / 2 + out; return this.quad([a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z], hex); }
    if (side === 'k') { const z = -d / 2 - out; return this.quad([-a, y0, z], [-b, y0, z], [-b, y1, z], [-a, y1, z], hex); }
    if (side === 'r') { const x = w / 2 + out; return this.quad([x, y0, -a], [x, y0, -b], [x, y1, -b], [x, y1, -a], hex); }
    const x = -w / 2 - out;
    return this.quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a], hex);
  }

  /** The same pen, moved within its own frame and turned further. */
  from(x, z, turn = 0, y = 0) {
    const p = new Pen(this.blocks, this.wx(x, z), this.wz(x, z), 0, this.y + y);
    const c = Math.cos(turn); const s = Math.sin(turn);
    p.c = this.c * c - this.s * s;
    p.s = this.s * c + this.c * s;
    /* Filed with what it was drawn from, not by where it happens to reach:
       a house on the line between two squares is all in one of them. */
    p.home = this.home ?? [this.x, this.z];
    p.shade = this.shade;
    p.stuff = this.stuff;
    p.shapes = this.shapes + 1;
    return p.on(this.layerName);
  }

  /** A box between two points of the ground plan, `t` thick: a wall, a rail. */
  bar(xa, za, xb, zb, y0, h, t, hex) {
    const d = Math.hypot(xb - xa, zb - za) || 1;
    const nx = (-(zb - za) / d) * (t / 2);
    const nz = ((xb - xa) / d) * (t / 2);
    const a = [xa + nx, za + nz]; const b = [xb + nx, zb + nz];
    const c = [xb - nx, zb - nz]; const e = [xa - nx, za - nz];
    const y1 = y0 + h;
    const side = (p, q) => this.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], hex);
    side(a, b); side(b, c); side(c, e); side(e, a);
    return this.quad([a[0], y1, a[1]], [b[0], y1, b[1]], [c[0], y1, c[1]], [e[0], y1, e[1]], hex);
  }

  /** A four-sided roof over a rectangle: `w` by `d` at the eaves, `h` high,
      the ridge running across, `ridge` long. Ridge 0 is a pyramid; ridge w is
      a plain gable, whose ends are closed in `wall`. */
  roof(x, y0, z, w, d, h, ridge, hex, wall = hex, thick = 0.12) {
    const x0 = x - w / 2; const x1 = x + w / 2;
    const z0 = z - d / 2; const z1 = z + d / 2;
    const r0 = x - ridge / 2; const r1 = x + ridge / 2;
    const e = y0 + thick;
    const top = y0 + h;
    // The edge of the roof, then its slopes.
    this.box(x, y0, z, w, thick, d, hex, 'tB');
    this.quad([x0, e, z1], [x1, e, z1], [r1, top, z], [r0, top, z], hex);
    this.quad([x1, e, z0], [x0, e, z0], [r0, top, z], [r1, top, z], hex);
    this.tri([x1, e, z1], [x1, e, z0], [r1, top, z], ridge >= w - 0.01 ? wall : hex);
    return this.tri([x0, e, z0], [x0, e, z1], [r0, top, z], ridge >= w - 0.01 ? wall : hex);
  }

  /** A round post or drum, narrowing from `r0` to `r1`; r1 0 is a cone. */
  drum(x, y0, z, r0, r1, h, hex, sides = 8, cap = true) {
    const y1 = y0 + h;
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * Math.PI * 2;
      const b = ((i + 1) / sides) * Math.PI * 2;
      const ca = Math.sin(a); const sa = Math.cos(a);
      const cb = Math.sin(b); const sb = Math.cos(b);
      if (r1 > 0) {
        this.quad(
          [x + ca * r0, y0, z + sa * r0], [x + cb * r0, y0, z + sb * r0],
          [x + cb * r1, y1, z + sb * r1], [x + ca * r1, y1, z + sa * r1], hex,
        );
        if (cap) this.tri([x + ca * r1, y1, z + sa * r1], [x + cb * r1, y1, z + sb * r1], [x, y1, z], hex);
      } else {
        this.tri([x + ca * r0, y0, z + sa * r0], [x + cb * r0, y0, z + sb * r0], [x, y1, z], hex);
      }
    }
    return this;
  }

  /** A faceted ball, squashed or stretched: a tree's leaves, a bush. Twenty
      faces, each corner pushed in or out a little by `rough`, off `seed`. */
  ball(x, y, z, rx, ry, rz, hex, rough = 0, seed = 0) {
    const pts = BALL.points.map(([a, b, c], i) => {
      const n = Math.sin((i + 1) * 78.233 + seed * 12.9898) * 43758.5453;
      const k = 1 + ((n - Math.floor(n)) - 0.5) * 2 * rough;
      return [x + a * rx * k, y + b * ry * k, z + c * rz * k];
    });
    for (const [a, b, c] of BALL.faces) this.tri(pts[a], pts[b], pts[c], hex);
    return this;
  }

  /** One that is really round: a tomato, seen from as near as one gets to a
      tomato. `ribs` of them go in and out by a twelfth, as a pumpkin does, and
      `taper` is how much narrower it is at the top. */
  globe(x, y, z, rx, ry, rz, hex, { sides = 9, rings = 6, ribs = 0, taper = 0 } = {}) {
    const at = (i, j) => {
      const [a, b] = [(i / sides) * Math.PI * 2, (j / rings) * Math.PI];
      const k = Math.sin(b) * (ribs && i % (sides / ribs) === 0 ? 0.86 : 1) * (1 + taper * Math.cos(b));
      return [Math.sin(a) * k, -Math.cos(b), Math.cos(a) * k];
    };
    const face = (...ps) => {
      this.tri(...ps.map(([a, b, c]) => [x + a * rx, y + b * ry, z + c * rz]), hex);
      const part = this.part();
      ps.forEach(([a, b, c], i) => {
        const n = [a / rx, b / ry, c / rz];
        const l = 127 / Math.hypot(...n);
        part.nor.set([Math.round((n[0] * this.c + n[2] * this.s) * l), Math.round(n[1] * l), Math.round((n[2] * this.c - n[0] * this.s) * l)], (part.n - 1) * 12 + i * 4);
      });
    };
    this.shapes += 1;
    this.one = true;
    for (let i = 0; i < sides; i += 1) {
      for (let j = 0; j < rings; j += 1) {
        const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        if (j) face(a, b, c);
        if (j < rings - 1) face(a, c, d);
      }
    }
    this.one = false;
    return this;
  }
}

/* The icosahedron the leaves are made of. */
const BALL = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t],
    [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  const l = Math.hypot(1, t);
  return {
    points: raw.map((p) => p.map((v) => v / l)),
    faces: [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4],
      [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8],
      [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ],
  };
})();
