/* midnight.js — the two nights that there are rockets, New Year and the old New Year a
 * fortnight after it: one here and one there out of somebody's yard from the evening on, more of
 * them towards twelve, and then everybody's at once. And hers, out of a box from Zaur.
 *
 * What one of them looks like is in fireworks.js. This is when they go up and from where:
 * from behind the houses that are round about wherever she is, and off the grass in
 * the park, where the town has its own.
 */
import * as THREE from 'three';
import { buildFireworks } from './fireworks.js';

/** How long it is from one to the next, in seconds: by the hour on the eve, and by how far into it one is at night. */
export function gapOf(eve, hour, long) {
  if (eve === 'eve') return hour < 18 ? null : hour < 21 ? [18, 45] : hour < 23 ? [9, 26] : [4, 12];
  if (eve !== 'night' || hour >= 3) return null;
  const f = hour / long; return f < 0.1 ? [0.3, 0.8] : f < 0.86 ? [0.5, 1.6] : f < 1 ? [0.2, 0.5] : [12, 40];
}
const SET = 1.9; const LIT = 1.35; const FUSE = 5.4; // she is down for so long; it is lit at so much of that; and then there is so long to get away
const TO_IT = 0.62; export const BACK = 3.6; const LEAN = 19;

export function buildMidnight({ town, call, far, random = Math.random }) {
  const range = (a, b) => a + (b - a) * random(); const sky = buildFireworks({ far, call, random });
  const group = new THREE.Group(); group.name = 'midnight'; group.add(sky.mesh);

  /* Where there is grass in the park and nobody on it: some way from the fir, and from each other. */
  const lawns = [];
  { const p = town.centre.park; for (let i = 0; i < 400 && lawns.length < 4; i += 1) { const a = i * 2.39996; const q = 7 + (i % 37) * 0.75; const at = { x: p.x + Math.cos(a) * q, z: p.z + Math.sin(a) * q, y: 0.3 };
    if (Math.hypot(at.x - p.fir.x, at.z - p.fir.z) > 9 && lawns.every((l) => Math.hypot(l.x - at.x, l.z - at.z) > 13) && !town.solids.hit(at.x, at.z, 1.6) && !town.streets.onRoad(at.x, at.z, 2) && !town.walks.nodes.some((n) => Math.hypot(n.x - at.x, n.z - at.z) < 2.2)) lawns.push(at); } }
  const yards = town.homes.map((h) => ({ x: h.house.x, z: h.house.z, y: 4 })); // behind the house: one sees it from the roof up
  /** From somewhere that is to be seen from where she is, and most often the way that she is looking. */
  function from(her, way) {
    const seen = (p) => { const d = Math.hypot(p.x - her.x, p.z - her.z); return { p, d, f: ((p.x - her.x) * way.x + (p.z - her.z) * way.z) / Math.max(0.1, d) }; };
    const park = lawns.map(seen).filter((s) => s.d > 11 && s.d < 150); const all = yards.map(seen).filter((s) => s.d > 30 && s.d < 120);
    const some = park.length && random() < 0.5 ? park : all.length ? all : park; const before = some.filter((s) => s.f > 0.72); const out = before.length && random() < 0.8 ? before : some;
    return out.length ? out[Math.floor(random() * out.length)].p : null;
  }

  /* Hers: a tube on a stick, stood up before her. */
  const tube = new THREE.Group(); tube.name = 'a rocket'; tube.visible = false;
  const ink = (color) => new THREE.MeshLambertMaterial({ color }); const part = (geo, color, y) => { const m = new THREE.Mesh(geo, ink(color)); m.position.y = y; m.castShadow = true; tube.add(m); };
  part(new THREE.CylinderGeometry(0.006, 0.006, 0.62, 6), '#b08a5a', 0.31); part(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 12), '#b3241f', 0.5); part(new THREE.CylinderGeometry(0.033, 0.033, 0.05, 12), '#e6b53c', 0.52); part(new THREE.ConeGeometry(0.04, 0.09, 12), '#2f5d8a', 0.665);
  group.add(tube);
  let mine = null; let due = 0; const told = { lit: 0, hers: 0 }; let was = null;

  return {
    group, sky,
    /** `eve` is 'eve', 'night' or null, and `long` how many hours of the night it goes on for; `way` which way the picture looks. */
    update(dt, { eve, hour, long, her, way, sparing = false }) {
      const gap = gapOf(eve, hour, long);
      if (gap) {
        if (was === null || due > gap[1]) due = was === null ? gap[0] * 0.3 : Math.min(due, gap[1]);
        for (due -= dt; due <= 0; due += range(...gap) * (sparing ? 1.7 : 1)) { const p = from(her, way); if (p) { sky.light({ ...p, high: range(30, 46) - p.y, large: eve === 'night' && hour < long ? range(0.9, 1.25) : range(0.6, 1) }); told.lit += 1; } if (due < -3) due = 0; }
        was = eve;
      } else was = null;
      if (mine?.lit) {
        mine.t += dt; const left = SET - LIT + FUSE - mine.t;
        if (left > 0) { mine.spit += dt * 70; for (; mine.spit > 1; mine.spit -= 1) sky.spit(mine.x, 0.4, mine.z); }
        else if (!mine.up) { mine.up = sky.light({ x: mine.x, y: 0.35, z: mine.z, high: 27, lean: [mine.way.x * LEAN, mine.way.z * LEAN], large: 1.15 }); mine.over = mine.up.in + 2.4; tube.visible = false; told.hers += 1; }
        else { mine.over -= dt; if (mine.over <= 0) mine = null; }
      }
      sky.step(dt, her);
    },
    /** Why not here; or '' when there is room for one. */
    whyNot(at, yaw) {
      const p = { x: at.x + Math.sin(yaw) * TO_IT, z: at.z + Math.cos(yaw) * TO_IT };
      if (town.streets.onRoad(p.x, p.z, 0.3)) return 'Not in the road. Somebody is coming along it, sooner or later.';
      if (town.solids.hit(p.x, p.z, 0.3)) return 'Not against that. It has to have room all round it.';
      if ([0, 2, 4].some((k) => town.over({ x: p.x + Math.sin(yaw) * k, y: 1.5, z: p.z + Math.cos(yaw) * k }) < 14)) return 'Not under there. Nothing but sky over it, it says on the box.';
      if (town.people.people.some((q) => !q.gone && Math.hypot(q.x - p.x, q.z - p.z) < 1.8)) return 'Somebody is standing there. Let them go by first.';
      return this.away(at, yaw) ? '' : 'There is nowhere here to get away from it to.';
    },
    /** Where she goes when it is lit: straight back, or as near to that as there is room. */
    away(at, yaw) {
      for (const turn of [0, 0.45, -0.45, 0.9, -0.9, 1.25, -1.25]) { const [s, c] = [-Math.sin(yaw + turn), -Math.cos(yaw + turn)]; if ([1, 2, 2.9, BACK].every((k) => !town.solids.hit(at.x + s * k, at.z + c * k, 0.34))) return { x: at.x + s * BACK, z: at.z + c * BACK }; }
      return null;
    },
    /** One stood up before her. It is hers still until there is a match to it. */
    begin(at, yaw) { if (mine) return false; mine = { t: 0, yaw, lit: false, up: null, spit: 0, x: at.x + Math.sin(yaw) * TO_IT, z: at.z + Math.cos(yaw) * TO_IT, way: { x: Math.sin(yaw), z: Math.cos(yaw) }, back: this.away(at, yaw) }; tube.position.set(mine.x, 0.02, mine.z); return true; },
    busy: () => !!mine, setting: () => !!mine && !mine.lit,
    /** She is down at it. Says what there is to do next: nothing yet, 'lit' once, or 'off' when she would rather not. */
    down(dt, off) {
      if (!mine || mine.lit) return null; if (off) { mine = null; tube.visible = false; return 'off'; }
      mine.t += Math.min(dt, 0.1); tube.visible = mine.t > 0.55; if (mine.t < LIT) return 'down';
      mine.lit = true; mine.t = 0; call('match', mine, 1, 0); return 'lit';
    },
    back: () => mine?.back ?? null,
    /** Which way it is from her, while there is something to look at; and then how high up. */
    face: (at) => { if (!mine?.lit) return null; const p = mine.up ?? mine; return Math.atan2(p.x - at.x, p.z - at.z); },
    state: () => ({ ...told, lawns: lawns.length, mine: mine && { lit: mine.lit, x: mine.x, z: mine.z, t: mine.t, up: mine.up, back: mine.back }, tube: tube.visible, due, sky: sky.state() }),
  };
}
