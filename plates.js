/* plates.js — what the streets are called, at their corners.
 *
 * A post where one street meets another, and on it a plate for each of them,
 * pointing the way it goes: white on blue, in Georgian and under that in Latin
 * letters. What it says is khonimap.js's business (streetName).
 *
 * It all comes after the first picture (outthere.js), so a post has to find a
 * place in a town that is there already: off the road and the pavement, where
 * there is nothing yet, and where nobody walks.
 */
import * as THREE from 'three';
import { streetName } from './khonimap.js';

const [WIDE, HIGH] = [1.44, 0.36]; // a plate
const [CELL_W, CELL_H, COLS] = [256, 64, 4];
const TALL = 2.95;

/** The posts there are to be: [{ x, z, plates: [{ key, dx, dz }] }], one to a corner
    of every crossing of streets that are called something different. */
export function cornerPosts({ streets, solids, walks, doors }) {
  const out = [];
  const free = (x, z) => {
    if (streets.gap(x, z) < 0.35 || solids.hit(x, z, 0.4)) return false;
    if (doors.some((d) => Math.hypot(d.x - x, d.z - z) < 1.9)) return false;
    // Not on anybody's way: no nearer to it than somebody is wide.
    return !walks.near(x, z, 4).some((n) => n.links.some(({ to }) => {
      const [dx, dz] = [to.x - n.x, to.z - n.z];
      const f = Math.max(0, Math.min(1, ((x - n.x) * dx + (z - n.z) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(n.x + dx * f - x, n.z + dz * f - z) < 0.55;
    }));
  };
  for (const node of Object.values(streets.nodes)) {
    const ways = node.edges.filter((e) => !e.yard).map((e) => {
      const s = e.a === node.id ? e.samples : [...e.samples].reverse();
      const q = s[Math.min(4, s.length - 1)];
      const d = Math.hypot(q.x - node.x, q.z - node.z) || 1;
      return { key: e.name, dx: (q.x - node.x) / d, dz: (q.z - node.z) / d };
    });
    if (new Set(ways.map((w) => w.key)).size < 2) continue;
    // Whichever corner has room for it nearest to the middle of the crossing.
    let at = null;
    for (let r = 3; r < 15 && !at; r += 0.5) {
      for (let k = 0; k < 24 && !at; k += 1) {
        const [x, z] = [node.x + Math.sin((k / 12) * Math.PI) * r, node.z + Math.cos((k / 12) * Math.PI) * r];
        if (streets.gap(x, z) < 1.6 && free(x, z)) at = { x, z };
      }
    }
    // Two crossings a few steps apart have one post between them.
    if (!at || out.some((p) => Math.hypot(p.x - at.x, p.z - at.z) < 7)) continue;
    const plates = ways.filter((w, i) => ways.findIndex((v) => v.key === w.key) === i);
    out.push({ ...at, node: node.id, plates });
  }
  return out;
}

function atlas(keys, anisotropy) {
  const rows = Math.ceil((keys.length + 1) / COLS);
  const canvas = document.createElement('canvas');
  canvas.width = CELL_W * COLS;
  canvas.height = CELL_H * rows;
  const g = canvas.getContext('2d');
  g.fillStyle = '#8d9396'; // the last of them is the post
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  keys.forEach((key, i) => {
    const [x, y] = [(i % COLS) * CELL_W, Math.floor(i / COLS) * CELL_H];
    const { en, ka } = streetName(key);
    g.fillStyle = '#f6f7f4';
    g.fillRect(x, y, CELL_W, CELL_H);
    g.fillStyle = '#1d4a86';
    g.fillRect(x + 3, y + 3, CELL_W - 6, CELL_H - 6);
    g.fillStyle = '#ffffff';
    for (const [text, at, size] of [[ka, 21, 25], [en, 47, 20]]) {
      g.font = `600 ${size}px "Noto Sans Georgian", "Sylfaen", "Helvetica Neue", Arial, sans-serif`;
      g.fillText(text, x + CELL_W / 2, y + at, CELL_W - 18);
    }
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  return { map, cell: (i) => [(i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / rows, 1 / COLS, 1 / rows] };
}

/** Puts them up: { mesh, posts }. */
export function buildPlates({ streets, solids, walks, doors, anisotropy = 1 }) {
  const posts = cornerPosts({ streets, solids, walks, doors });
  const keys = [...new Set(posts.flatMap((p) => p.plates.map((w) => w.key)))];
  const { map, cell } = atlas(keys, anisotropy);
  const [pos, uv, idx] = [[], [], []];
  const quad = (corners, [u, v, w, h]) => {
    const n = pos.length / 3;
    corners.forEach((p) => pos.push(...p));
    uv.push(u, v, u + w, v, u + w, v + h, u, v + h);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const [pu, pv, pw, ph] = cell(COLS * Math.ceil((keys.length + 1) / COLS) - 1);
  const grey = [pu + pw * 0.4, pv + ph * 0.4, pw * 0.2, ph * 0.2];
  for (const p of posts) {
    for (let k = 0; k < 6; k += 1) {
      const [a, b] = [k, k + 1].map((i) => [p.x + Math.sin((i / 3) * Math.PI) * 0.045, p.z + Math.cos((i / 3) * Math.PI) * 0.045]);
      quad([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], TALL, b[1]], [a[0], TALL, a[1]]], grey);
    }
    p.plates.forEach(({ key, dx, dz }, i) => {
      const y = TALL - 0.06 - HIGH - i * (HIGH + 0.04);
      const [from, to] = [0.05, 0.05 + WIDE];
      const face = cell(keys.indexOf(key));
      // Both sides of it, each a finger's breadth out, and the way it is read from there.
      for (const s of [1, -1]) {
        const [ox, oz] = [-dz * 0.012 * s, dx * 0.012 * s];
        const at = (u, v) => [p.x + dx * u + ox, y + v, p.z + dz * u + oz];
        const [l, r] = s > 0 ? [from, to] : [to, from];
        quad([at(l, 0), at(r, 0), at(r, HIGH), at(l, HIGH)], face);
      }
    });
    solids.post(p.x, p.z, 0.06, TALL, 'street sign');
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.3, name: 'khoni-plates' }));
  mesh.name = 'plates';
  return { mesh, posts };
}
