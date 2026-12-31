/* strays.js — the animals that are loose in Khoni: cows, which nobody has
 * shut in and which everybody drives round, and the street dogs, each with
 * the tag in its ear that says it has been seen to.
 *
 * A cow walks from one bit of verge to another, grazes, and now and then
 * stops in the middle of the road to think, where the traffic waits for it.
 * If it is waited for long enough it moves on. A dog trots about, lies down
 * where it is warm, gets out of the way of a car, and if she goes by may get
 * up and come along with her for a while.
 *
 * They are drawn as the people are: one mesh of each sort, one draw. Where the
 * machine can, they are the real ones (beasts.js), and what is here says only
 * where each is and what it is about.
 */
import * as THREE from 'three';
import { atGrass, coat, stir, WOLF } from './beasts.js';
import { BONES, bearBeast, placeOf } from './paces.js';

const SORTS = {
  cow: { most: 4, wide: 0.55, pace: 0.55, coats: ['#7a4a2c', '#2b2522', '#b98d5c', '#8f3f22', '#d8cdbb'] },
  dog: { most: 7, wide: 0.24, pace: 1.35, coats: ['#b98a52', '#2a2624', '#d9d2c4', '#6b4a30', '#8a7a68'] },
};
const TAU = Math.PI * 2;
const HAND = 0.78; // from her to the dog she is petting, and
const PETTED = 4.6; // for how many seconds
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function shape(kind) {
  const cow = kind === 'cow';
  const pos = [];
  const nor = [];
  const ink = []; // rgb, and how much of the coat's own colour
  const rig = []; // pivot y and z, which part, and which way it swings
  const c = new THREE.Color();
  const tri = (a, b, d, part, hex, coat) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    c.set(hex);
    for (const p of [a, b, d]) {
      pos.push(...p);
      nor.push(n[0] / l, n[1] / l, n[2] / l);
      ink.push(c.r, c.g, c.b, coat);
      rig.push(...part);
    }
  };
  /* A box between two ends, each { x, y, z, w, h }, from the back forward. */
  const limb = (p, q, part, hex = '#ffffff', coat = 1) => {
    const ring = (e) => [[-e.w, -e.h], [e.w, -e.h], [e.w, e.h], [-e.w, e.h]].map(([u, v]) => (e.flat ? [e.x + u, e.y, e.z + v] : [e.x + u, e.y + v, e.z]));
    const [a, b] = [ring(p), ring(q)];
    for (let i = 0; i < 4; i += 1) {
      const j = (i + 1) % 4;
      tri(a[j], b[j], b[i], part, hex, coat);
      tri(a[j], b[i], a[i], part, hex, coat);
    }
    tri(a[2], a[1], a[0], part, hex, coat); tri(a[3], a[2], a[0], part, hex, coat);
    tri(b[0], b[1], b[2], part, hex, coat); tri(b[0], b[2], b[3], part, hex, coat);
  };
  const body = [0, 0, 0, 0];
  if (cow) {
    limb({ x: 0, y: 0.86, z: -0.72, w: 0.2, h: 0.24 }, { x: 0, y: 0.84, z: -0.3, w: 0.3, h: 0.3 }, body);
    limb({ x: 0, y: 0.84, z: -0.3, w: 0.3, h: 0.3 }, { x: 0, y: 0.86, z: 0.36, w: 0.29, h: 0.29 }, body);
    limb({ x: 0, y: 0.86, z: 0.36, w: 0.29, h: 0.29 }, { x: 0, y: 0.92, z: 0.66, w: 0.17, h: 0.21 }, body);
    const patch = [[0.305, 0.9, 0.05], [-0.305, 0.86, -0.12]];
    for (const [x, y, z] of patch) limb({ x, y, z: z - 0.16, w: 0.006, h: 0.13 }, { x, y, z: z + 0.16, w: 0.006, h: 0.1 }, body, '#efe9dc', 0);
    limb({ x: 0, y: 0.56, z: -0.42, w: 0.11, h: 0.05 }, { x: 0, y: 0.56, z: -0.18, w: 0.09, h: 0.05 }, body, '#d9a394', 0);
    const head = [0.98, 0.6, 1, 0];
    limb({ x: 0, y: 0.98, z: 0.56, w: 0.12, h: 0.15 }, { x: 0, y: 1.1, z: 0.84, w: 0.1, h: 0.13 }, head);
    limb({ x: 0, y: 1.12, z: 0.8, w: 0.12, h: 0.13 }, { x: 0, y: 1.0, z: 1.14, w: 0.085, h: 0.08 }, head);
    limb({ x: 0, y: 1.0, z: 1.14, w: 0.09, h: 0.075 }, { x: 0, y: 0.985, z: 1.2, w: 0.075, h: 0.06 }, head, '#c99a86', 0);
    for (const s of [-1, 1]) {
      limb({ x: s * 0.13, y: 1.19, z: 0.82, w: 0.07, h: 0.035 }, { x: s * 0.2, y: 1.18, z: 0.86, w: 0.05, h: 0.03 }, head);
      limb({ x: s * 0.1, y: 1.25, z: 0.85, w: 0.02, h: 0.02 }, { x: s * 0.16, y: 1.36, z: 0.92, w: 0.012, h: 0.012 }, head, '#e2d9c2', 0);
      limb({ x: s * 0.108, y: 1.1, z: 0.95, w: 0.012, h: 0.02 }, { x: s * 0.108, y: 1.1, z: 0.99, w: 0.01, h: 0.018 }, head, '#17120f', 0);
    }
    for (const [x, z, way] of [[0.19, 0.42, 1], [-0.19, 0.42, -1], [0.19, -0.5, -1], [-0.19, -0.5, 1]]) {
      const leg = [0.66, z, 2, way];
      limb({ x, y: 0.7, z, w: 0.085, h: 0.1, flat: true }, { x, y: 0.09, z, w: 0.05, h: 0.055, flat: true }, leg);
      limb({ x, y: 0.09, z, w: 0.058, h: 0.066, flat: true }, { x, y: 0, z, w: 0.062, h: 0.07, flat: true }, leg, '#2a211b', 0);
    }
    const tail = [1.04, -0.72, 3, 0];
    limb({ x: 0, y: 1.04, z: -0.73, w: 0.022, h: 0.022, flat: true }, { x: 0, y: 0.5, z: -0.8, w: 0.018, h: 0.018, flat: true }, tail);
    limb({ x: 0, y: 0.5, z: -0.8, w: 0.04, h: 0.04, flat: true }, { x: 0, y: 0.34, z: -0.81, w: 0.02, h: 0.02, flat: true }, tail, '#241c17', 0);
  } else {
    limb({ x: 0, y: 0.4, z: -0.28, w: 0.075, h: 0.085 }, { x: 0, y: 0.41, z: 0.24, w: 0.095, h: 0.115 }, body);
    const head = [0.47, 0.22, 1, 0];
    limb({ x: 0, y: 0.47, z: 0.2, w: 0.06, h: 0.07 }, { x: 0, y: 0.57, z: 0.33, w: 0.055, h: 0.06 }, head);
    limb({ x: 0, y: 0.6, z: 0.29, w: 0.075, h: 0.07 }, { x: 0, y: 0.59, z: 0.43, w: 0.06, h: 0.055 }, head);
    limb({ x: 0, y: 0.57, z: 0.43, w: 0.036, h: 0.034 }, { x: 0, y: 0.56, z: 0.54, w: 0.028, h: 0.026 }, head);
    limb({ x: 0, y: 0.575, z: 0.54, w: 0.016, h: 0.014 }, { x: 0, y: 0.575, z: 0.556, w: 0.014, h: 0.012 }, head, '#17120f', 0);
    for (const s of [-1, 1]) {
      limb({ x: s * 0.052, y: 0.665, z: 0.32, w: 0.024, h: 0.018, flat: true }, { x: s * 0.06, y: 0.75, z: 0.33, w: 0.008, h: 0.008, flat: true }, head);
      limb({ x: s * 0.045, y: 0.61, z: 0.427, w: 0.011, h: 0.011 }, { x: s * 0.045, y: 0.61, z: 0.438, w: 0.01, h: 0.01 }, head, '#17120f', 0);
    }
    // The tag.
    limb({ x: 0.072, y: 0.7, z: 0.325, w: 0.004, h: 0.018 }, { x: 0.072, y: 0.7, z: 0.355, w: 0.004, h: 0.018 }, head, '#f0c419', 0);
    for (const [x, z, way] of [[0.06, 0.18, 1], [-0.06, 0.18, -1], [0.06, -0.22, -1], [-0.06, -0.22, 1]]) {
      limb({ x, y: 0.36, z, w: 0.032, h: 0.045, flat: true }, { x, y: 0, z, w: 0.022, h: 0.028, flat: true }, [0.35, z, 2, way]);
    }
    limb({ x: 0, y: 0.46, z: -0.27, w: 0.022, h: 0.022, flat: true }, { x: 0, y: 0.68, z: -0.4, w: 0.012, h: 0.012, flat: true }, [0.46, -0.27, 3, 0]);
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('ink', new THREE.Float32BufferAttribute(ink, 4));
  geo.setAttribute('rig', new THREE.Float32BufferAttribute(rig, 4));
  return geo;
}

const HEAD = `
  attribute vec4 ink;
  attribute vec4 rig;
  attribute vec4 iAt;   // x, z, which way, size
  attribute vec4 iGo;   // legs, head down, tail, lying down
  attribute vec4 iCoat; // colour, and lamplight
  void stand( inout vec3 p, inout vec3 n ) {
    float a = 0.0;
    float b = 0.0;
    if ( rig.z > 0.5 && rig.z < 1.5 ) a = iGo.y;
    if ( rig.z > 1.5 && rig.z < 2.5 ) a = iGo.x * rig.w + iGo.w * ( rig.y > 0.0 ? - 1.45 : 1.45 );
    if ( rig.z > 2.5 ) b = iGo.z;
    vec2 at = p.yz - rig.xy;
    float c = cos( a ); float s = sin( a );
    p.yz = vec2( at.x * c - at.y * s, at.x * s + at.y * c ) + rig.xy;
    n.yz = vec2( n.y * c - n.z * s, n.y * s + n.z * c );
    p.x += b * abs( p.y - rig.x ) * step( 2.5, rig.z );
    p.y -= iGo.w * DROP;
    p *= iAt.w;
    c = cos( iAt.z ); s = sin( iAt.z );
    p = vec3( p.x * c + p.z * s + iAt.x, p.y + 0.04, p.z * c - p.x * s + iAt.y );
    n = vec3( n.x * c + n.z * s, n.y, n.z * c - n.x * s );
  }`;

export function buildStrays({ town, uniforms, seed = 23 }) {
  const { walks, streets, solids, people } = town;
  let s0 = seed;
  const roll = () => {
    s0 = (Math.imul(s0, 1103515245) + 12345) & 0x7fffffff;
    return (s0 >>> 8) / 0x7fffff;
  };
  const range = (a, b) => a + (b - a) * roll();
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(roll() * list.length))];

  const meshes = [];
  const drawn = {};
  for (const [kind, sort] of Object.entries(SORTS)) {
    const geo = shape(kind);
    const attrs = {};
    for (const name of ['iAt', 'iGo', 'iCoat']) {
      attrs[name] = new THREE.InstancedBufferAttribute(new Float32Array(sort.most * 4), 4).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, attrs[name]);
    }
    geo.instanceCount = 0;
    const head = HEAD.replace('DROP', kind === 'cow' ? '0.46' : '0.26');
    const mat = new THREE.MeshLambertMaterial({ name: `khoni-${kind}`, toneMapped: false });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${head}\nvarying vec3 vInk; varying float vLit; varying float vUp;`)
        .replace('#include <beginnormal_vertex>', `
          vec3 objectNormal = normal;
          vec3 beastAt = position;
          stand( beastAt, objectNormal );
          vUp = objectNormal.y;
          vInk = mix( ink.rgb, iCoat.rgb, ink.a );
          vLit = iCoat.a;`)
        .replace('#include <begin_vertex>', 'vec3 transformed = beastAt;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vInk; varying float vLit; varying float vUp;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vInk;')
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix( vec3( 2.0, 1.75, 1.7 ), vec3( 1.3 ), clamp( vUp, 0.0, 1.0 ) );')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vInk * vec3( 1.0, 0.74, 0.42 ) * vLit;');
    };
    mat.customProgramCacheKey = () => `khoni-${kind}`;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${head}`)
        .replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 beastN = normal; stand( transformed, beastN );');
    };
    depth.customProgramCacheKey = () => `khoni-${kind}-shade`;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `strays-${kind}`;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.customDepthMaterial = depth;
    meshes.push(mesh);
    drawn[kind] = { geo, attrs, mesh };
  }

  const list = [];
  let nextId = 1;
  let clock = 0;
  let tidyAt = 0;
  let filled = false;
  let cars = [];
  const her = { x: 0, z: 0, foot: true };
  const out = { x: 0, z: 0 };

  /* Where each belongs: cows on the small streets with grass beside them,
     dogs anywhere, and more of them about the middle. */
  const verge = walks.nodes.filter((n) => n.on && n.edge && !n.edge.pave && n.edge.cls !== 'highway' && !streets.onRoad(n.x, n.z, 0.3));
  const anywhere = walks.nodes.filter((n) => n.on && (n.edge || n.open));

  /** Of the one and of the other, what there is from so near to so far of a place. */
  const about = (kind, { x, z }, near, far) => (kind === 'cow' ? verge : anywhere).filter((n) => { const d = Math.hypot(n.x - x, n.z - z); return d >= near && d <= far; });

  /** Is there no car there, nor just coming? */
  const room = (x, z) => !cars.some((c) => Math.hypot(c.x - x, c.z - z) < c.long + 5);
  function made(kind, x, z) {
    nextId += 1;
    return {
      id: nextId - 1, kind, wide: SORTS[kind].wide, x, z, yaw: roll() * TAU, size: range(0.9, 1.12), coat: new THREE.Color(pick(SORTS[kind].coats)),
      do: 'stand', until: clock + range(1, 9), way: null, leg: 0, phase: roll() * TAU, stride: 0, v: 0, nod: 0, lie: 0, beat: roll() * TAU, mate: 0, fright: 0, lit: 0,
      solid: { x, z, r: SORTS[kind].wide, h: 1, id: kind },
    };
  }
  function add(kind, filling) {
    const from = about(kind, her, 7, 72);
    for (let k = 0; k < 14 && from.length; k += 1) {
      const n = pick(from);
      if (!filling && people.seen(n.x, n.z)) continue;
      if (!room(n.x, n.z)) continue;
      const b = made(kind, n.x, n.z);
      list.push(b);
      return b;
    }
    return null;
  }

  function wander(b) {
    const from = about(b.kind, b, 6, b.kind === 'cow' ? 26 : 45);
    for (let k = 0; k < 8 && from.length; k += 1) {
      const n = pick(from);
      const a = walks.start(b.x, b.z);
      const way = a && walks.way(a, n);
      if (!way || way.length < 2) continue;
      b.way = way; b.leg = 0; b.do = 'walk';
      // Somewhere on the way, perhaps, a cow will stop in the road.
      b.pause = b.kind === 'cow' ? roll() < 0.6 : roll() < 0.2;
      return;
    }
    b.until = clock + 4;
  }

  function step(b, dt) {
    const sort = SORTS[b.kind];
    const cow = b.kind === 'cow';
    const near = her.foot ? Math.hypot(her.x - b.x, her.z - b.z) : 99;
    let [tx, tz, pace] = [null, null, sort.pace * b.size * (b.hurry > clock ? 1.7 : 1)];
    b.fright = Math.max(0, b.fright - dt);

    /* A dog gets out from in front of a car, and from in front of one that has stopped
       for it, once that has been standing there a little: whose own way went on under
       the minibus pushed at it, sat down and pushed at it again, and the two of them were
       there for two minutes. A cow has never seen why; but nor does anybody wait for one
       for ever, and that much it does see. */
    let dodging = false;
    for (const c of cars) {
      const [dx, dz] = [b.x - c.x, b.z - c.z];
      if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue;
      const waits = c.speed < 0.8;
      if (!b.goes && (waits ? !(c.waited > (cow ? 5 : 2)) : cow)) continue; // on its way already, it goes on
      const [s, k] = [Math.sin(c.heading), Math.cos(c.heading)];
      const along = dx * s + dz * k;
      const across = dx * k - dz * s;
      if (along < (waits ? 0 : -c.long) || along > c.long + (waits ? 1.6 : c.speed * 1.5 + 1) || Math.abs(across) > c.wide + (waits ? 1.2 : 0.6)) continue;
      if (b.pinned > (cow ? 3 : 0.8)) { b.goes *= -1; b.pinned = 0; } // there is a wall on that side
      let side = Math.sign(across) || 1;
      if (solids.hit(b.x + k * side * 1.3, b.z - s * side * 1.3, 0.4)) side = -side;
      side = b.goes ||= side; // and keeps to it: past the middle of the car as well
      [tx, tz, pace] = [b.x + k * side * 3, b.z - s * side * 3, cow ? pace * 1.7 : waits ? 2.2 : 4.6];
      b.fright = 0.4;
      dodging = true;
      if (waits && b.mate) { b.mate = 0; b.had = clock; } // or it would be back in front of it beside her
      b.do = 'walk'; b.way = null; b.until = clock + 1;
      break;
    }
    if (dodging) b.fuss = false;
    let round = 0; // how far it has turned where it stands
    if (tx === null) {
      if (b.fuss) { // up to her hand, and there it stays
        b.do = 'stand'; b.way = null; b.until = clock + 3;
        if (near > HAND + 0.1) { [tx, tz] = [her.x, her.z]; pace = Math.min(1.7, 0.35 + (near - HAND) * 2.4); }
        else { round = wrap(Math.atan2(her.x - b.x, her.z - b.z) - b.yaw) * (1 - Math.exp(-6 * dt)); b.yaw += round; }
      } else if (b.mate > 0 && her.foot) { // along with her
        b.mate -= dt;
        if (near > 1.7) { [tx, tz] = [her.x, her.z]; pace = near > 4 ? 3.4 : 1.7; }
        if (near > 14 || b.mate <= 0) { b.mate = 0; b.do = 'stand'; b.until = clock + 3; b.had = clock; }
      } else if (b.do === 'walk' && b.way) {
        while (b.leg < b.way.length - 1 && Math.hypot(b.way[b.leg].x - b.x, b.way[b.leg].z - b.z) < 0.7) b.leg += 1;
        const n = b.way[b.leg];
        [tx, tz] = [n.x, n.z];
        if (b.leg === b.way.length - 1 && Math.hypot(n.x - b.x, n.z - b.z) < 0.7) { tx = null; rest(b); }
        else if (b.pause && streets.onRoad(b.x, b.z, -1) && roll() < dt * 0.9) { b.pause = false; tx = null; b.do = 'stand'; b.until = clock + range(5, 12); }
      } else {
        // Hurried along, if it is in somebody's way.
        if (cow && b.do !== 'walk' && streets.onRoad(b.x, b.z, 0) && cars.some((c) => c.stopped && Math.hypot(c.x - b.x, c.z - b.z) < 4.5)) { b.until = Math.min(b.until, clock + 3.5); b.shooed = true; }
        if (clock > b.until) { wander(b); if (b.shooed) { b.pause = false; b.hurry = clock + 9; } b.shooed = false; }
        if (!cow && near < 4 && !b.mate && clock - (b.had ?? -99) > 40 && roll() < dt * 0.35) b.mate = range(14, 34);
      }
    }

    let v = 0;
    if (tx !== null) {
      const want = Math.atan2(tx - b.x, tz - b.z);
      b.yaw += wrap(want - b.yaw) * (1 - Math.exp(-(cow ? 2.2 : 7) * dt));
      const face = Math.max(0, Math.cos(wrap(want - b.yaw)));
      v = pace * face;
    }
    b.v += (v - b.v) * (1 - Math.exp(-(cow ? 3 : 9) * dt));
    if (b.lie > 0.05 && v > 0) b.v = 0; // up first
    const [ox, oz] = [b.x, b.z];
    b.x += Math.sin(b.yaw) * b.v * dt;
    b.z += Math.cos(b.yaw) * b.v * dt;
    solids.push(b.x, b.z, cow ? 0.42 : 0.2, out);
    b.x = out.x; b.z = out.z;
    // Along the side of a car, not through it.
    let pushed = false;
    for (const c of cars) {
      const [s, k] = [Math.sin(c.heading), Math.cos(c.heading)];
      const [dx, dz] = [b.x - c.x, b.z - c.z];
      if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue;
      const [lx, lz] = [dx * k - dz * s, dx * s + dz * k];
      const [ox, oz] = [c.wide + b.wide * 0.8 - Math.abs(lx), c.long + b.wide * 0.8 - Math.abs(lz)];
      if (ox <= 0 || oz <= 0) continue;
      pushed = true;
      const by = Math.min(ox < oz ? ox : oz, (cow ? 2.5 : 7) * dt);
      const [px, pz] = ox < oz ? [Math.sign(lx || 1) * by, 0] : [0, Math.sign(lz || 1) * by];
      b.x += px * k + pz * s;
      b.z += pz * k - px * s;
    }
    // She can lean on a cow. A dog makes room.
    const room = b.fuss ? HAND : 0.55; const back = near > 1e-3 && near < room ? Math.min(room - near, b.fuss ? dt : 1) / near : 0;
    if (!cow && back) { b.x += (b.x - her.x) * back; b.z += (b.z - her.z) * back; }
    const went = Math.hypot(b.x - ox, b.z - oz);
    if (dodging) b.pinned = went < 0.2 * dt && b.lie < 0.05 ? (b.pinned ?? 0) + dt : 0; else b.goes = 0;
    // Into the side of a car and out again is not getting anywhere either.
    if (b.do === 'walk' && b.way && (pushed || went < b.v * dt * 0.25)) { b.stuck = (b.stuck ?? 0) + dt; if (b.stuck > 3) { b.stuck = 0; rest(b); } } else b.stuck = 0;

    b.phase = (b.phase + (went / ((cow ? 0.95 : 0.42) * b.size)) * TAU) % TAU;
    b.stride += (Math.min(1, b.v / (sort.pace * 0.7)) - b.stride) * (1 - Math.exp(-8 * dt));
    const down = b.do === 'graze' ? 0.95 + 0.06 * Math.sin(clock * 3 + b.beat) : b.do === 'sniff' ? 0.75 : b.lie > 0.5 ? 0.15 + 0.1 * Math.sin(clock * 0.8 + b.beat) : 0.08 * Math.sin(clock * 0.9 + b.beat);
    b.nod += (down - b.nod) * (1 - Math.exp(-3 * dt));
    if (!herd) b.lie += ((b.do === 'lie' && !b.mate ? 1 : 0) - b.lie) * (1 - Math.exp(-3.5 * dt));
    if (herd) {
      const p = poseOf(b); const sits = b.fuss ? b.held && b.id % 2 > 0 : !cow && b.do === 'stand' && Math.sin(b.id * 7 + Math.floor(b.until)) > 0.1 && b.until - clock < 60 && !b.fright;
      const eyes = her.foot && near < 5 && (b.mate || b.do === 'stand') ? wrap(Math.atan2(her.x - b.x, her.z - b.z) - b.yaw) : null;
      Object.assign(p, { x: b.x, z: b.z, yaw: b.yaw });
      stir(herd.figure(b.kind), p, dt, {
        does: b.do === 'lie' && !b.mate ? 'lie' : b.do === 'graze' ? 'graze' : b.do === 'sniff' ? 'eat' : sits && !b.mate ? 'sit' : 'stand', down: 0.92,
        speed: Math.max(went, Math.abs(round) * 0.25) / dt, look: b.fuss ? -0.3 + 0.1 * Math.sin(clock * 2.3) : 0, towards: tx === null ? null : Math.atan2(tx - b.x, tz - b.z), turn: eyes === null ? null : Math.max(-1.2, Math.min(1.2, eyes + (b.held ? 0.22 * Math.sin(clock * 1.7 + b.beat) : 0))), glad: b.fuss || b.mate > 0,
      });
      b.lie = p.lie; b.wet = Math.max(0, Math.min(1, (b.wet ?? 0) + (raining ? 0.06 : -0.01) * dt));
    }
    b.tail = cow ? 0.35 * Math.sin(clock * 1.7 + b.beat) * Math.max(0, Math.sin(clock * 0.5 + b.beat)) : (b.mate || b.fuss ? 0.8 : 0.25) * Math.sin(clock * (b.mate || b.fuss ? 17 : 6) + b.beat);
    Object.assign(b.solid, { x: b.x, z: b.z });
  }
  function rest(b) {
    b.way = null;
    const road = streets.onRoad(b.x, b.z, 0.1);
    const r = roll();
    if (b.kind === 'cow') { b.do = road ? 'stand' : r < 0.6 ? 'graze' : r < 0.8 ? 'lie' : 'stand'; b.until = clock + (b.do === 'stand' ? range(4, 10) : range(14, 45)); }
    else { b.do = road ? 'stand' : r < 0.4 ? 'lie' : r < 0.7 ? 'sniff' : 'stand'; b.until = clock + (b.do === 'lie' ? range(15, 50) : range(2, 7)); }
  }

  let herd = null;
  let guests = [];
  const AS = { wolf: 'dog', chicken: 'hen' };
  let raining = false;
  /** How one is standing, for the herd. */
  const poseOf = (b) => (b.pose ??= Object.assign(atGrass(b.kind, b.size, b.beat), { x: b.x, y: 0.05, z: b.z, yaw: b.yaw, lie: b.lie }));
  const coatOf = (b) => (b.as ??= coat(b.kind, (b.id * 0.6180339 + 0.31) % 1, (b.beat * 3.7) % 1));

  /** Where her hand goes on that one: from between its ears down the back of its neck, and up again. */
  const bones = new Float32Array(BONES * 12); const [brow, neck] = [[0, 0, 0], [0, 0, 0]];
  function stroke(b) {
    if (!herd) return null;
    bearBeast(herd.figure('dog'), poseOf(b), bones); const k = 0.5 - 0.5 * Math.cos(clock * 3.6);
    placeOf(bones, 0, 5, [0, 0.70, 0.42], brow); placeOf(bones, 0, 4, [0, 0.66, 0.31], neck);
    return brow.map((v, i) => v + (neck[i] - v) * k);
  }
  let last = null; // the dog that could be petted, a moment ago
  const api = {
    meshes,
    /** The dog that whoever stands there and faces that way could pet, and how near to hand it is
        (as people.nearby; but there is hardly anything that does not come first). One that has only just gone by still hears that it is wanted. */
    dog(x, z, yaw) {
      let best = null;
      for (const b of list) {
        if (b.kind !== 'dog' || b.goes || b.v > 2.6) continue;
        const [d, a] = [Math.hypot(b.x - x, b.z - z), Math.abs(wrap(Math.atan2(b.x - x, b.z - z) - yaw))];
        if (d > 1.9 || (a > 1.4 && d > 0.8)) continue;
        const score = 1 + d * 0.6 + Math.min(a, 1.5) * 0.4;
        if (!best || score < best.score) best = { b, score };
      }
      if (best) last = { b: best.b, till: clock + 1.2 };
      else if (last && clock < last.till && list.includes(last.b) && !last.b.goes && Math.hypot(last.b.x - x, last.b.z - z) < 3) best = { b: last.b, score: 2 };
      return best;
    },
    /** She makes a fuss of that one. It comes to her hand, and she gets down to it; `step` is
        a little later, with where she is and whether she is wanted elsewhere, and says which way
        she faces (it is a little to her right, where that hand is) and whether she is down. Null when it is over. */
    fuss(b) {
      let [t, held] = [0, 0]; b.fuss = true; b.held = false; b.mate = 0;
      const over = () => { if (b.fuss && held > 1) { b.mate = range(14, 34); b.had = clock; } b.fuss = b.held = false; return null; };
      return { b, step(dt, { x, z }, wanted) {
        t += dt;
        const off = Math.hypot(b.x - x, b.z - z);
        // A car came, or it is held up behind something, or she has other things to do.
        if (!b.fuss || wanted || !list.includes(b) || off > 4 || (!held && t > 5) || held > PETTED) return over();
        const yaw = Math.atan2(b.x - x, b.z - z);
        if (held || (off < HAND + 0.13 && Math.abs(wrap(yaw + Math.PI - b.yaw)) < 0.4)) { held += dt; b.held = true; }
        return { yaw: yaw + 0.32, down: held > 0, first: held > 0 && held <= dt, on: held ? stroke(b) : null };
      } };
    },
    get herd() { return herd; },
    /** The real ones have come. */
    embody(it) {
      herd = it;
      for (const m of meshes) m.visible = false;
      meshes.push(it.group);
    },
    each(f) { list.forEach(f); },
    /** Others that are only passing through, and are somebody else's business
        (raiders.js): drawn with the rest, wherever they are said to be. */
    visit(those, dt, put) {
      guests = those;
      for (const g of those) {
        const [x, z, yaw] = put(g); const kind = AS[g.kind] ?? g.kind;
        g.seen ??= { kind, as: g.as ?? (g.kind === 'wolf' ? WOLF : coat(kind, 0.3)), size: g.kind === 'wolf' ? WOLF.size : 1, phase: 0, stride: 0, coat: new THREE.Color(g.kind === 'wolf' ? '#6f675c' : '#7a4a2c') };
        const s = g.seen; Object.assign(s, { x, z, yaw }); s.lit = people.lampAt(x, z);
        s.phase = (s.phase + (g.v * dt * TAU) / (0.42 * s.size)) % TAU; s.stride = Math.min(1, g.v);
        if (!herd) continue;
        s.pose ??= Object.assign(atGrass(kind, s.size, 1.7), { low: g.kind === 'wolf' ? 1 : 0 }); Object.assign(s.pose, { x, y: 0.05 + g.y, z, yaw });
        stir(herd.figure(kind), s.pose, dt, { speed: g.v, towards: g.towards === null || g.v < 0.1 ? null : g.towards + yaw - g.yaw });
      }
    },
    arrive() { list.length = 0; filled = false; },
    /** Stands a cow somewhere for a while, or a dog: what a car does about it is a thing
        to be tested, and they are seldom where they are wanted. */
    stand(x, z, seconds, kind = 'cow') {
      const b = list.find((k) => k.kind === kind);
      if (b) Object.assign(b, { x, z, do: 'stand', until: clock + seconds, lie: 0, way: null });
      return !!b;
    },
    near: (x, z, r = 4) => list.filter((b) => b.kind === 'cow' && Math.abs(b.x - x) < r && Math.abs(b.z - z) < r).map((b) => b.solid),
    /** Is there one within `r`, of any sort? */
    close: (x, z, r) => list.some((b) => Math.hypot(b.x - x, b.z - z) < r),
    /** As people.ahead. */
    ahead(x, z, heading, long, wide) {
      const [s, k] = [Math.sin(heading), Math.cos(heading)];
      let best = Infinity;
      for (const b of list) {
        const [dx, dz] = [b.x - x, b.z - z];
        const along = dx * s + dz * k;
        if (along > 0 && along < 24 && Math.abs(dx * k - dz * s) < wide + b.wide + 0.1) best = Math.min(best, along - long - b.wide - 0.1);
      }
      return best;
    },
    update(dt, now) {
      Object.assign(her, now.her);
      cars = now.cars;
      raining = (now.rain ?? 0) > 0.05;
      const want = { cow: 3, dog: 6 };
      if (!filled) {
        filled = true;
        for (const kind of Object.keys(want)) for (let i = 0; i < want[kind]; i += 1) { const b = add(kind, true); if (b && roll() < 0.6) { rest(b); b.lie = b.do === 'lie' ? 1 : 0; } }
      }
      let left = Math.min(dt, 0.6);
      while (left > 1e-4) {
        const d = Math.min(left, 0.1);
        left -= d;
        clock += d;
        for (const b of list) step(b, d);
        if (clock > tidyAt) {
          tidyAt = clock + 1.3;
          for (let i = list.length - 1; i >= 0; i -= 1) {
            const b = list[i];
            const r = Math.hypot(b.x - her.x, b.z - her.z);
            if (r > 92 || (r > 74 && !people.seen(b.x, b.z))) list.splice(i, 1);
          }
          for (const kind of Object.keys(want)) if (list.filter((b) => b.kind === kind).length < want[kind]) add(kind, false);
          for (const b of list) b.lit = people.lampAt(b.x, b.z);
        }
      }
      api.look(now.camera);
    },
    look(camera) {
      if (herd) {
        herd.begin();
        for (const b of list) {
          const far = Math.hypot(b.x - camera.position.x, b.z - camera.position.z);
          if (far < 85 && people.inPicture(b.x, b.z, 0.1)) herd.add(coatOf(b), poseOf(b), far, { lit: b.lit, wet: b.wet ?? 0, muck: b.kind === 'cow' ? 0.5 : 0.35 });
        }
        for (const { seen: s } of guests) herd.add(s.as, s.pose, Math.hypot(s.x - camera.position.x, s.z - camera.position.z), { lit: s.lit, muck: 0.3 });
        herd.end();
        return;
      }
      for (const [kind, d] of Object.entries(drawn)) {
        let n = 0;
        for (const b of list) {
          if (b.kind !== kind || Math.hypot(b.x - camera.position.x, b.z - camera.position.z) > 85 || !people.inPicture(b.x, b.z, 0.1)) continue;
          d.attrs.iAt.setXYZW(n, b.x, b.z, b.yaw, b.size);
          d.attrs.iGo.setXYZW(n, Math.sin(b.phase) * 0.5 * b.stride * (kind === 'dog' ? 1.3 : 0.8), b.nod, b.tail ?? 0, b.lie);
          d.attrs.iCoat.setXYZW(n, b.coat.r, b.coat.g, b.coat.b, b.lit);
          n += 1;
        }
        for (const { seen: s } of guests) {
          if (s.kind !== kind || n >= SORTS[kind].most) continue;
          d.attrs.iAt.setXYZW(n, s.x, s.z, s.yaw, s.size); d.attrs.iGo.setXYZW(n, Math.sin(s.phase) * 0.6 * s.stride, 0.1, 0, 0); d.attrs.iCoat.setXYZW(n, s.coat.r, s.coat.g, s.coat.b, s.lit);
          n += 1;
        }
        d.geo.instanceCount = n;
        d.mesh.visible = n > 0;
        if (n) for (const a of Object.values(d.attrs)) a.needsUpdate = true;
      }
    },
    /** A dog a step in front of that car, lying there or on its way under it; or
        `across` from the corner of it, on its way through. How long, of so many
        seconds, it was where the car would go; and if it is being `petted`, whether it still is. */
    before(car, under, seconds, across = 0, petted = false) {
      const [was, theirs] = [clock, cars];
      const [s, k] = [Math.sin(car.heading), Math.cos(car.heading)];
      const at = (along) => ({ x: car.x + s * along, z: car.z + k * along });
      const { x, z } = at(across ? car.long - 0.3 : car.long + 0.7);
      const b = Object.assign(made('dog', x + k * across, z - s * across), { until: clock + 1e3 }, under ? { do: 'walk', way: [across ? { x: x - k * across * 4, z: z + s * across * 4 } : at(-car.long - 6)] } : { do: 'lie', lie: 1 }, petted && { fuss: true });
      let there = 0;
      for (let t = 0; t < seconds; t += 0.05) {
        cars = [{ ...car, waited: car.waited && car.waited + t }]; clock += 0.05; step(b, 0.05);
        const [dx, dz] = [b.x - car.x, b.z - car.z];
        const [aside, ahead] = [Math.abs(dx * k - dz * s) - car.wide, dx * s + dz * k - car.long];
        if (aside < 0.4 && ahead > -1.2 && ahead < 1.7) there += 0.05;
      }
      [clock, cars] = [was, theirs];
      return petted ? [there, b.fuss] : there;
    },
    state: () => list.map((b) => ({ id: b.id, kind: b.kind, do: b.do, x: b.x, z: b.z, yaw: b.yaw, v: b.v, lie: b.lie, mate: b.mate > 0, fuss: !!b.fuss, held: !!b.held, sit: b.pose?.sit ?? 0, onRoad: streets.onRoad(b.x, b.z, -0.2) })),
  };
  return api;
}
