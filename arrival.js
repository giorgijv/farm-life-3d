/* arrival.js — off the bus, and the way from there to number 7.
 *
 * What the story is, and how far it has got, is script.js's business (STORY).
 * This is what is out in the town because of it: how anybody in the street would
 * say to go, what the neighbour at the gate says, where the minibus sets somebody
 * down, and the bag on their back.
 */
import * as THREE from 'three';
import { stand, STAND, streetName } from './khonimap.js';

/* -------------------------------------------------------------------- */
/* Which way                                                             */
/* -------------------------------------------------------------------- */

/** The way on foot by the streets, from one point to another: the streets it
    goes along, one after another, each with which way to turn into it, and how
    far it is in all. Null from anywhere there is no street near. */
export function wayTo(streets, from, to) {
  const near = (p) => streets.nearest(p.x, p.z, 60, (e) => e.beyond);
  const [a, b] = [near(from), near(to)];
  if (!a || !b) return null;
  if (a.edge === b.edge) return { turns: [{ name: b.edge.name, turn: null }], points: [a, b], length: Math.abs(a.s - b.s) };
  /* How far to every corner, nearest first. There are eighty of them. */
  const far = new Map([[a.edge.a, a.s], [a.edge.b, a.edge.length - a.s]]);
  const by = new Map();
  const done = new Set();
  for (;;) {
    let at = null;
    for (const [id, d] of far) if (!done.has(id) && (at === null || d < far.get(at))) at = id;
    if (at === null) break;
    done.add(at);
    for (const edge of streets.nodes[at].edges) {
      if (edge.beyond) continue;
      const on = edge.a === at ? edge.b : edge.a;
      const d = far.get(at) + edge.length;
      if (d < (far.get(on) ?? Infinity)) { far.set(on, d); by.set(on, { edge, on, at }); }
    }
  }
  const ends = [[b.edge.a, b.s], [b.edge.b, b.edge.length - b.s]].map(([id, s]) => ({ id, d: (far.get(id) ?? Infinity) + s }));
  const end = ends[0].d < ends[1].d ? ends[0] : ends[1];
  if (!Number.isFinite(end.d)) return null;
  // Every stretch of it, and which way along: [edge, from this corner, to that].
  const legs = [{ edge: b.edge, at: end.id, on: end.id === b.edge.a ? b.edge.b : b.edge.a }];
  for (let id = end.id; by.has(id); id = by.get(id).at) legs.unshift(by.get(id));
  const first = legs[0].at;
  if (legs[0].edge !== a.edge) legs.unshift({ edge: a.edge, on: first, at: first === a.edge.a ? a.edge.b : a.edge.a });
  /* The way it points going in at one end, and coming out at the other. */
  const heading = ({ edge, at }, coming) => {
    const s = edge.a === at ? edge.samples : [...edge.samples].reverse();
    const [p, q] = coming ? [s[Math.max(0, s.length - 5)], s[s.length - 1]] : [s[0], s[Math.min(4, s.length - 1)]];
    return Math.atan2(q.x - p.x, q.z - p.z);
  };
  const turns = [];
  const points = []; // and every step of it, for what it goes past
  legs.forEach(({ edge, at }) => points.push(...(edge.a === at ? edge.samples : [...edge.samples].reverse())));
  legs.forEach((leg, i) => {
    if (i && leg.edge.name === legs[i - 1].edge.name) return;
    const by1 = i ? heading(leg, false) - heading(legs[i - 1], true) : 0;
    const swing = Math.atan2(Math.sin(by1), Math.cos(by1));
    turns.push({ name: leg.edge.name, turn: !i || Math.abs(swing) < 0.45 ? null : swing > 0 ? 'left' : 'right' });
  });
  return { turns, points, length: end.d };
}

/** A street as anybody would say it. */
export const called = (key) => (key === 'main' ? 'the main road' : streetName(key).en);
const MINUTES = ['A minute', 'Two minutes', 'Three minutes', 'Four minutes', 'Five minutes'];
/** The same in words, as somebody would say it. `sights` are the places anybody
    would know, [{ x, z, words }]: the first it goes past, a little way on, is said. */
export function directions(way, sights = []) {
  const walk = `${MINUTES[Math.max(0, Math.min(4, Math.round(way.length / 250)))]} on foot.`;
  const named = way.turns.filter((t) => t.name);
  const last = named[named.length - 1];
  if (!last || named.length < 2 && way.length < 45) return 'It’s just there: the iron gate, with the grapes behind it.';
  if (named.length < 2) return last.turn ? `Keep along here, and ${called(last.name)} is on the ${last.turn}. ${walk}` : `Keep along here to the iron gate. ${walk}`;
  const on = named[named.length - 2];
  const from = way.points[0];
  let sight = null;
  for (const p of way.points) {
    if (Math.hypot(p.x - from.x, p.z - from.z) < 30) continue;
    sight = sights.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 24 && Math.hypot(q.x - from.x, q.z - from.z) > 24);
    if (sight) break;
  }
  const out = way.turns[0].name === on.name ? `Follow ${called(on.name)}` : `Get out on to ${called(on.name)} and follow it`;
  return `${out} ${sight ? `past ${sight.words}` : 'right along'}. ${called(last.name)} is ${last.turn ? `on the ${last.turn}` : 'at the end'}. ${walk}`;
}

/* -------------------------------------------------------------------- */
/* What is said about it                                                 */
/* -------------------------------------------------------------------- */

const ASKED = ['Number 7? ', 'St. Nino Street? ', 'The house with all the grapes? '];
/** Somebody who has been asked the way, whoever it is: `k` tells one from another. */
export const asked = (k, way, sights) => ({ ka: null, en: ASKED[Math.floor(k * ASKED.length)] + directions(way, sights) });

/** The neighbour at the gate, with the key; and to somebody who has been here before. */
export const withTheKey = (first) => (first
  ? { ka: 'მობრძანდი!', en: 'Come in, come in! You have your grandmother’s walk. Here’s the key. Up the drive, and in under the grapes: the beds are behind. I’ve kept one going for you. And for the bazaar, the minibus stops at the corner.' }
  : { ka: 'მობრძანდი!', en: 'Come in! You know the way: up the drive, and in under the grapes.' });

/* -------------------------------------------------------------------- */
/* Off the bus                                                           */
/* -------------------------------------------------------------------- */

/** Where the minibus sets somebody down, and which way they are looking then: along
    the platform, to the church and the mountains, which is the way into the town. */
export function setDown() {
  const [x, z] = stand(24.8, 11.1);
  return { x, z, yaw: STAND.yaw + Math.PI / 2 };
}

/* What a new game opens on, until somebody has been chosen: over the yard to the
   platform, the kiosks and the mountains, to and fro (atTheDoor in scene.js). It
   looks the way they will be looking, and goes in behind them. `upright` is how
   much further round and down it looks in a picture that is taller than it is wide. */
const over = (u, y, v) => { const [x, z] = stand(u, v); return [x, y, z]; };
const LOOK = over(18.2, 2.2, 17.1);
export const AT_THE_STATION = {
  from: over(32.6, 2.1, 5.3), to: over(31.4, 2.4, 4.5), look: LOOK, upright: over(18.5, 0.1, 14).map((v, i) => v - LOOK[i]),
};

/** The bag, on the back of whoever has come with it. In its own numbers it hangs from
    the shoulders, which are at nought, and is behind them. */
export function buildBag() {
  const cloth = new THREE.MeshStandardMaterial({ name: 'bag', color: 0x8a8650, roughness: 0.94, flatShading: true, toneMapped: false });
  const strap = new THREE.MeshStandardMaterial({ name: 'bag-strap', color: 0x9a6a3c, roughness: 0.8, toneMapped: false });
  const blanket = new THREE.MeshStandardMaterial({ name: 'bag-blanket', color: 0xb8564a, roughness: 1, toneMapped: false });
  const bag = new THREE.Group();
  bag.name = 'bag';
  const put = (geometry, material, x, y, z, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    bag.add(m);
  };
  // Fuller below than above, as a bag is.
  const body = new THREE.CylinderGeometry(0.155, 0.185, 0.4, 10, 3);
  body.scale(1, 1, 0.62);
  put(body, cloth, 0, -0.23, -0.115);
  const flap = new THREE.SphereGeometry(0.17, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  flap.scale(1, 0.42, 0.68);
  put(flap, cloth, 0, -0.045, -0.115);
  const pocket = new THREE.BoxGeometry(0.2, 0.16, 0.07);
  put(pocket, cloth, 0, -0.32, -0.235);
  for (const x of [-0.055, 0.055]) put(new THREE.BoxGeometry(0.024, 0.22, 0.012), strap, x, -0.12, -0.235, 0.14);
  const roll = new THREE.CylinderGeometry(0.068, 0.068, 0.4, 10);
  put(roll, blanket, 0, 0.055, -0.1, 0, Math.PI / 2);
  // Over the shoulders, and down in front of them.
  for (const x of [-0.115, 0.115]) {
    const over = new THREE.TorusGeometry(0.125, 0.017, 5, 10, Math.PI);
    over.rotateY(Math.PI / 2);
    put(over, strap, x, -0.045, 0.02);
    put(new THREE.BoxGeometry(0.032, 0.24, 0.012), strap, x, -0.16, 0.142, -0.08);
  }
  return bag;
}
