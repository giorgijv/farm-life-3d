/* yards.js — the houses, gardens and orchards of Khoni, of which there are some
 * six hundred, and of which nobody sees more than a few dozen at once.
 *
 * Where everything stands is known from the start, all over the town: every wall
 * and gate, for whoever walks by a quarter of a mile away. But what it looks like is
 * made of triangles, a good three thousand to a house, and so is only drawn up when
 * somebody comes near enough to see it, a square of the town at a time; and is
 * thrown away again behind them. It is always done past where the haze is thickest.
 *
 * So each is built twice over by the same hand, which throws the same dice: once as
 * a plan, with nobody drawing, and once as a picture, with nobody filing.
 */
import * as THREE from 'three';
import { Blocks } from './blocks.js';

const SQUARE = 48;
const BEFORE = 45; // so far beyond what can be seen it is begun
const AFTER = 100; // and so far beyond that it is let go

// A sheet that is written on and never looked at: for two faces, which is as far back as anybody goes.
const none = (made) => ({ n: 2, made, nor: new Int8Array(24), col: new Uint16Array(24), idle: true, tri() {} });
const [PLAIN, GRAINED] = [none(null), none(new Int16Array(24))];
/** Blocks to build with where only what is filed matters. */
class Plan extends Blocks {
  part() { return this.grained ? GRAINED : PLAIN; }
}
const NOWHERE = { box: () => ({}), post: () => ({}), wall: () => ({}), hit: () => null };

export function buildYards(blocks, solids, views) {
  const plan = Object.assign(new Plan(), { grove: blocks.grove, wares: blocks.wares });
  const squares = new Map();
  let into = null; // the group, the materials, and what is done to each mesh

  /** One place: `{ x, z, w, d }`, and the hand that builds it. What it gives back is
      what the rest of the town knows it by. */
  function put(what, build) {
    const k = `${Math.floor(what.x / SQUARE)},${Math.floor(what.z / SQUARE)}`;
    if (!squares.has(k)) squares.set(k, { all: [], box: new THREE.Box3(), begun: null, n: 0, meshes: null, off: 0 });
    const q = squares.get(k);
    const r = Math.hypot(what.w, what.d) / 2 + 1;
    q.box.expandByPoint({ x: what.x - r, y: 0, z: what.z - r }).expandByPoint({ x: what.x + r, y: 9, z: what.z + r });
    q.all.push([what, build]);
    return build(plan, solids, views, what);
  }

  /** So many more of the places in it, and all of it once there are no more. */
  function draw(q, many) {
    q.begun ??= Object.assign(new Blocks(1e9), { grove: blocks.grove && { plant: () => ({}) }, wares: blocks.wares });
    for (; many > 0 && q.n < q.all.length; many -= 1, q.n += 1) q.all[q.n][1](q.begun, NOWHERE, NOWHERE, q.all[q.n][0]);
    if (q.n < q.all.length) return;
    const made = q.begun.build(into.materials, into.prepare);
    q.meshes = q.begun.meshes;
    if (q.meshes.length) into.group.add(...made.children);
    blocks.meshes.push(...q.meshes);
    q.begun = null;
  }
  function drop(q) {
    const gone = new Set(q.meshes);
    for (const m of gone) { into.group.remove(m); m.geometry.dispose(); }
    blocks.meshes = blocks.meshes.filter((m) => !gone.has(m));
    q.meshes = null; q.n = 0;
  }

  return {
    put,
    /** Where the pictures go: what the rest of the town was built into. */
    open(group, materials, prepare) { into = { group, materials, prepare }; },
    /** Before each picture: whatever can be seen from there is there, `far` being as far
        as anything can; and one more place of what soon will be. */
    look(from, far) {
      let next = null;
      for (const q of squares.values()) {
        q.off = q.box.distanceToPoint(from);
        if (q.meshes) { if (q.off > far + AFTER) drop(q); } else if (q.off < far + 4) draw(q, Infinity); else if (q.off < far + BEFORE && (!next || q.off < next.off)) next = q;
      }
      if (next) draw(next, 1);
    },
    /** `sent`: of how many meshes the card has the shape, since they have been in a picture
        (which is when three.js starts to listen for their end). */
    state: () => ({ places: [...squares.values()].reduce((n, q) => n + q.all.length, 0), squares: squares.size, drawn: [...squares.values()].filter((q) => q.meshes).length, sent: [...squares.values()].flatMap((q) => q.meshes ?? []).filter((m) => m.geometry._listeners?.dispose?.length).length }),
  };
}
