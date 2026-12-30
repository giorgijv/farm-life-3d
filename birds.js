/* birds.js — the birds of Khoni park, and the pigeons before the church.
 *
 * Pigeons have the round by the monument, and walk about on it as if they paid for it.
 * Whoever comes too near has them all up at once: they go round over the trees, and
 * come down again where nobody is. Whoever throws them something has them all at
 * their feet. Sparrows go in little hops under the benches; and from spring until
 * autumn there are swallows over the lot of it. At dusk they have gone to bed, all of
 * them, up in the leaves.
 *
 * All of them are one mesh, one draw: a body, a head and two wings that open. What
 * each is about is worked out only while somebody is there to see it.
 */
import * as THREE from 'three';

const TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/* How big, how fast on its feet and in the air, how near one may come, and what it wears:
   [the back, what is in front, how many of a hundred look like that]. */
const SORTS = {
  pigeon: { size: 1, pace: 0.42, fast: 8.5, shy: 1.9, wears: [['#8b94a1', '#4f6660', 60], ['#5d646e', '#3f5650', 18], ['#8a6a58', '#6d4a40', 12], ['#e4e2dc', '#d5d2ca', 10]] },
  sparrow: { size: 0.5, pace: 0.9, fast: 7.5, shy: 2.4, wears: [['#7d5f42', '#b9ab95', 100]] },
  swallow: { size: 0.62, wears: [['#1f2942', '#e6ddcf', 100]] },
};
const MOST = 64;

/* A bird a third of a metre long with its beak to +z. `rig`: which part it is, and for a
   wing how far out along it, how far across it, and on which side. `ink`: how light, how
   much of what it has in front, beak and eyes, and legs. */
function shape() {
  const [pos, nor, ink, rig] = [[], [], [], []];
  const tri = (a, b, c, part, paint, flip = false, round = null) => {
    const u = b.map((v, i) => v - a[i]); const v = c.map((q, i) => q - a[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = (Math.hypot(...n) || 1) * (flip ? -1 : 1);
    [a, b, c].forEach((p, i) => { pos.push(...p); nor.push(...(round ? round[i] : [n[0] / l, n[1] / l, n[2] / l])); ink.push(...(Array.isArray(paint[0]) ? paint[i] : paint)); rig.push(...(Array.isArray(part[0]) ? part[i] : part)); });
  };
  /* From ring to ring: [z, y, how wide, how high, paint]. */
  const tube = (rings, part, sides = 8) => {
    const at = (r, i) => { const a = (i / sides) * TAU; return [Math.sin(a) * r[2], r[1] + Math.cos(a) * r[3], r[0]]; };
    // Below, and before, it is another colour.
    const paint = (r, i) => { const under = clamp(0.5 - Math.cos((i / sides) * TAU)); return [r[4][0], Math.max(r[4][1], under * r[4][2]), 0, 0]; };
    // Round, and not cut out of wood: which way it faces is by where on the ring it is.
    const out = (r, i) => { const a = (i / sides) * TAU; const n = [Math.sin(a) / (r[2] + 0.004), Math.cos(a) / (r[3] + 0.004)]; const l = Math.hypot(...n); return [n[0] / l, n[1] / l, 0]; };
    rings.slice(1).forEach((q, k) => { const p = rings[k];
      for (let i = 0; i < sides; i += 1) {
        tri(at(p, i), at(q, i), at(q, i + 1), part, [paint(p, i), paint(q, i), paint(q, i + 1)], false, [out(p, i), out(q, i), out(q, i + 1)]);
        tri(at(p, i), at(q, i + 1), at(p, i + 1), part, [paint(p, i), paint(q, i + 1), paint(p, i + 1)], false, [out(p, i), out(q, i + 1), out(p, i + 1)]);
      } });
  };
  const [back, chest, neck] = [[1, 0, 0.7], [0.96, 0.35, 1], [0.92, 1, 1]];
  tube([[-0.15, 0.135, 0.001, 0.001, back], [-0.1, 0.135, 0.034, 0.028, back], [-0.03, 0.142, 0.055, 0.052, back], [0.04, 0.152, 0.058, 0.06, chest], [0.09, 0.172, 0.043, 0.05, neck], [0.115, 0.2, 0.028, 0.034, neck], [0.12, 0.225, 0.02, 0.02, neck]], [0, 0, 0, 0]);
  tube([[0.085, 0.236, 0.001, 0.001, neck], [0.1, 0.238, 0.021, 0.022, neck], [0.125, 0.238, 0.025, 0.026, neck], [0.145, 0.235, 0.016, 0.016, neck], [0.152, 0.234, 0.001, 0.001, neck]], [1, 0, 0, 0], 6);
  const dark = [0.6, 0, 1, 0]; const head = [1, 0, 0, 0];
  for (const s of [-1, 1]) {
    tri([0, 0.24, 0.146], [s * 0.007, 0.232, 0.146], [0, 0.228, 0.178], head, dark, s < 0);
    tri([s * 0.0245, 0.247, 0.131], [s * 0.0245, 0.238, 0.136], [s * 0.0245, 0.238, 0.126], head, dark, s < 0);
    const leg = [3, 0, 0, 0]; const pink = [1, 0, 0, 1];
    tri([s * 0.02, 0.1, 0.012], [s * 0.026, 0, 0.012], [s * 0.032, 0.1, 0.012], leg, pink); tri([s * 0.02, 0.1, 0.012], [s * 0.032, 0.1, 0.012], [s * 0.026, 0, 0.012], leg, pink);
    tri([s * 0.026, 0.004, 0], [s * 0.017, 0.004, 0.032], [s * 0.035, 0.004, 0.032], leg, pink, s < 0);
    // The wing: how far out, and from where in front to where behind.
    const along = [[0, 0.075, -0.05], [0.34, 0.1, -0.05], [0.68, 0.075, -0.03], [1, 0.005, -0.03]];
    along.slice(1).forEach((q, k) => { const p = along[k]; const tone = [1, 0.94, 0.62][k];
      const [a, b, c, d] = [[p[0], p[1]], [q[0], q[1]], [q[0], q[2]], [p[0], p[2]]].map(([u, w]) => ({ p: [0, 0.16, 0], r: [2, u, w, s] }));
      for (const f of [[a, b, c], [a, c, d]]) { const o = pos.length / 3; tri(f[0].p, f[1].p, f[2].p, f.map((e) => e.r), [tone * (k ? 1 : 0.98), 0, 0, 0]); for (let i = 0; i < 3; i += 1) nor.splice((o + i) * 3, 3, 0, 1, 0); }
    });
  }
  // The tail is a fan, and with a swallow a fork.
  for (const s of [-1, 1]) tri([0, 0.142, -0.1], [s * 0.034, 0.128, -0.21], [0, 0.13, -0.2], [[0, 0, 0, 0], [4, 1, 0, s], [4, 0, 0, s]], [0.72, 0, 0, 0], s > 0);
  const geo = new THREE.InstancedBufferGeometry();
  for (const [name, of, n] of [['position', pos, 3], ['normal', nor, 3], ['ink', ink, 4], ['rig', rig, 4]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(of, n));
  return geo;
}

const HEAD = /* glsl */`
  attribute vec4 ink; attribute vec4 rig;
  attribute vec4 iAt;    // where, and which way
  attribute vec4 iGo;    // wings open, how high they are, head down, over to one side
  attribute vec4 iBack;  // its colour, and how big it is
  attribute vec4 iFront; // what is in front, and how much of a swallow
  void bird( inout vec3 p, inout vec3 n ) {
    float fly = iGo.x; float slim = iFront.a;
    if ( rig.x > 0.5 && rig.x < 1.5 ) { // nods forward as it walks, and down to the ground
      float a = max( iGo.z, 0.0 ) * 1.75; vec2 at = p.yz - vec2( 0.15, 0.06 );
      float c = cos( a ); float s = sin( a );
      p.yz = vec2( at.x * c - at.y * s, at.x * s + at.y * c ) + vec2( 0.15, 0.06 );
      p.z += min( iGo.z, 0.0 ) * 0.03; p.y -= max( iGo.z, 0.0 ) * 0.03;
    } else if ( rig.x > 1.5 && rig.x < 2.5 ) {
      float out_ = rig.y; float a = iGo.y * ( 0.7 + 0.5 * out_ ); float span = mix( 0.31, 0.42, slim );
      vec3 open = vec3( rig.w * ( 0.04 + span * out_ * cos( a ) ), 0.172 + span * out_ * sin( a ), 0.02 + rig.z * mix( 1.0, 0.62, slim ) - out_ * out_ * mix( 0.05, 0.2, slim ) );
      vec3 shut = vec3( rig.w * ( 0.06 - 0.022 * out_ - rig.z * 0.06 ), 0.168 + rig.z * 0.5 - 0.03 * out_, 0.07 - 0.23 * out_ + rig.z * 0.2 );
      p = mix( shut, open, fly );
      n = normalize( mix( vec3( rig.w * 0.9, 0.5, 0.0 ), vec3( - rig.w * sin( a ), cos( a ), 0.0 ), fly ) );
    } else if ( rig.x > 2.5 && rig.x < 3.5 ) { p.y = mix( p.y, 0.11, fly ); p.z -= fly * 0.05 * ( 1.0 - p.y * 8.0 ); }
    else if ( rig.x > 3.5 ) { p.z -= slim * ( rig.y > 0.5 ? 0.12 : - 0.05 ); p.x *= 1.0 + fly * 0.7 * ( 1.0 - slim ); }
    if ( iGo.z > 0.0 && rig.x < 0.5 ) p.y -= iGo.z * 0.25 * ( p.z - 0.0 ); // and leans into it
    float c = cos( iGo.w ); float s = sin( iGo.w );
    vec2 r = vec2( p.x, p.y - 0.15 ); p.xy = vec2( r.x * c - r.y * s, r.x * s + r.y * c + 0.15 ); n.xy = vec2( n.x * c - n.y * s, n.x * s + n.y * c );
    p *= iBack.a;
    c = cos( iAt.w ); s = sin( iAt.w );
    p = vec3( p.x * c + p.z * s, p.y, p.z * c - p.x * s ) + iAt.xyz;
    n = vec3( n.x * c + n.z * s, n.y, n.z * c - n.x * s );
  }`;

function build() {
  const geo = shape();
  const at = {};
  for (const name of ['iAt', 'iGo', 'iBack', 'iFront']) { at[name] = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, at[name]); }
  geo.instanceCount = 0;
  const mat = new THREE.MeshLambertMaterial({ name: 'khoni-birds', toneMapped: false, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${HEAD}\nvarying vec3 vInk; varying float vUp;`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal; vec3 birdAt = position; bird( birdAt, objectNormal ); vUp = objectNormal.y;
        vInk = mix( mix( mix( iBack.rgb, iFront.rgb, ink.g ) * ink.r, vec3( 0.05, 0.045, 0.045 ), ink.b ), vec3( 0.42, 0.13, 0.10 ), ink.a );`)
      .replace('#include <begin_vertex>', 'vec3 transformed = birdAt;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vInk; varying float vUp;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vInk;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix( vec3( 1.9, 1.7, 1.6 ), vec3( 1.3 ), clamp( vUp, 0.0, 1.0 ) );');
  };
  mat.customProgramCacheKey = () => 'khoni-birds';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = (shader) => { shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 birdN = normal; bird( transformed, birdN );'); };
  depth.customProgramCacheKey = () => 'khoni-birds-shade';
  const mesh = new THREE.Mesh(geo, mat);
  Object.assign(mesh, { name: 'birds', frustumCulled: false, castShadow: true, customDepthMaterial: depth, visible: false });
  return { mesh, geo, at };
}

/** `cry(what, x, z)` is for what is heard of them. */
export function buildBirds({ town, cry = () => {}, seed = 41 }) {
  const { centre, solids, walks, streets, people } = town;
  let s0 = seed; const roll = () => { s0 = (Math.imul(s0, 1103515245) + 12345) & 0x7fffffff; return (s0 >>> 8) / 0x800000; };
  const range = (a, b) => a + (b - a) * roll(); const pick = (list) => list[Math.floor(roll() * list.length)];
  const { mesh, geo, at } = build();
  const inks = new Map(); const ink = (hex) => { if (!inks.has(hex)) { const c = new THREE.Color(hex); inks.set(hex, [c.r, c.g, c.b]); } return inks.get(hex); };

  /* Where each lot of them lives, and the ground about there that a bird can stand on. */
  const { park } = centre; const door = walks.doors.find((d) => d.id === 'church');
  const free = (x, z, r = 0.16) => !solids.hit(x, z, r) && !streets.onRoad(x, z, 0.2);
  const home = (kind, x, z, r, n, on = () => true) => { const ground = []; for (let u = -r; u <= r; u += 0.55) for (let v = -r; v <= r; v += 0.55) if (Math.hypot(u, v) <= r && on(x + u, z + v) && free(x + u, z + v)) ground.push([x + u, z + v]); return { kind, x, z, r, n, ground, up: 0, list: [] }; };
  const homes = [
    home('pigeon', park.x, park.z, 7.4, 17, park.trodden),
    home('pigeon', park.basin.x, park.basin.z, 5, 6, park.trodden),
    home('sparrow', park.x - 8.4, park.z + 2, 4.4, 8), home('sparrow', park.play[0].x, park.play[0].z, 6, 6),
    ...(door ? [home('pigeon', door.node.x + Math.sin(door.yaw) * 3.4, door.node.z + Math.cos(door.yaw) * 3.4, 4.6, 9)] : []),
  ].filter((h) => h.ground.length > 6);
  const flock = []; // of swallows
  const her = { x: 1e6, z: 1e6, fast: 0 }; let clock = 0; let out = false; let crumbs = null; let nextId = 0; let peopleAt = [];

  const made = (h) => {
    const sort = SORTS[h.kind]; const [x, z] = pick(h.ground); let k = roll() * 100;
    const [back, front] = sort.wears.find((w) => (k -= w[2]) < 0) ?? sort.wears[0];
    nextId += 1;
    return { id: nextId, kind: h.kind, home: h, x, y: 0, z, vx: 0, vy: 0, vz: 0, yaw: roll() * TAU, bank: 0, size: sort.size * range(0.93, 1.07), back: ink(back), front: ink(front), do: 'stand', until: clock + range(0, 3), to: null, fly: 0, beat: roll() * TAU, nod: 0, wait: 0, turn: roll() * TAU };
  };

  /** Up, all that are near enough to have seen why; and where to, for a while. */
  function scare(h, x, z, seconds = range(6, 11)) {
    if (h.up > clock) return;
    h.up = clock + seconds; h.way = roll() < 0.5 ? 1 : -1;
    let n = 0;
    for (const b of h.list) if (b.do !== 'fly' && b.do !== 'gone') { b.wait = Math.min(0.9, Math.hypot(b.x - x, b.z - z) * 0.07) + roll() * 0.2; b.do = 'off'; b.from = [x, z]; n += 1; }
    if (n > 2 && h.kind === 'pigeon') cry('wings', h.x, h.z);
  }
  /** What is thrown down is for those that saw it come down. */
  const food = (h) => (h.sees ? crumbs : null);
  const landing = (b) => {
    const { ground } = b.home; const seeds = food(b.home); let best = null; let most = -1;
    for (let k = 0; k < 7; k += 1) {
      let [x, z] = pick(ground);
      if (seeds) { const a = roll() * TAU; const q = range(0.7, 2.6); [x, z] = [seeds.x + Math.sin(a) * q, seeds.z + Math.cos(a) * q]; if (!free(x, z)) continue; }
      const off = Math.hypot(x - her.x, z - her.z) + roll() * 2; if (off > most) { most = off; best = [x, z]; }
    }
    return best ?? pick(ground);
  };

  function step(b, dt) {
    const sort = SORTS[b.kind]; const h = b.home; const seeds = food(h); const [dx, dz] = [b.x - her.x, b.z - her.z]; const near = Math.hypot(dx, dz);
    b.nod += ((b.do === 'peck' ? 1 : 0) * (0.55 + 0.45 * Math.sin(clock * 9 + b.id)) - Math.max(0, b.nod)) * Math.min(1, dt * 12);
    if (b.do === 'off') { b.wait -= dt; if (b.wait > 0) return; const [x, z] = b.from; const a = Math.atan2(b.x - x, b.z - z) + range(-0.6, 0.6); b.do = 'fly'; b.to = null; b.vx = Math.sin(a) * 2.4; b.vz = Math.cos(a) * 2.4; b.vy = range(3, 4.4); }
    if (b.do === 'fly') {
      const down = clock > h.up && !(out && b.kind !== 'swallow');
      let [tx, ty, tz] = [0, 0, 0];
      if (out) { [tx, ty, tz] = [h.x + Math.sin(b.turn) * 9, 8, h.z + Math.cos(b.turn) * 9]; if (b.y > 6.5) { b.do = 'gone'; return; } }
      else if (down) { if (!b.to) b.to = landing(b); [tx, tz] = b.to; const d = Math.hypot(tx - b.x, tz - b.z); ty = d < 1.4 ? 0 : Math.min(7, 0.3 + d * 0.42); if (d < 0.35 && b.y < 0.3) { Object.assign(b, { do: 'stand', y: 0, vx: 0, vy: 0, vz: 0, bank: 0, until: clock + range(0.6, 2) }); return; } }
      else { b.turn += h.way * dt * 0.62; const q = b.kind === 'sparrow' ? 6.5 : 13 + (b.id % 5); [tx, ty, tz] = [h.x + Math.sin(b.turn) * q, (b.kind === 'sparrow' ? 3.4 : 8.6) + (b.id % 4) * 0.6, h.z + Math.cos(b.turn) * q]; }
      const [ux, uy, uz] = [tx - b.x, ty - b.y, tz - b.z]; const d = Math.hypot(ux, uy, uz) || 1; const v = down ? Math.min(sort.fast * 0.8, 1.3 + d * 1.5) : sort.fast;
      const k = Math.min(1, dt * (down && d < 4 ? 5 : 2.3));
      b.vx += ((ux / d) * v - b.vx) * k; b.vy += ((uy / d) * v - b.vy) * k; b.vz += ((uz / d) * v - b.vz) * k;
      b.x += b.vx * dt; b.y = Math.max(0, b.y + b.vy * dt); b.z += b.vz * dt;
      const turn = wrap(Math.atan2(b.vx, b.vz) - b.yaw); b.yaw += turn * Math.min(1, dt * 7); b.bank += (clamp(-turn * 1.4, -0.8, 0.8) - b.bank) * Math.min(1, dt * 5);
      b.fly = Math.min(1, b.fly + dt * 7);
      // They clap up, beat along, and brake with all of it coming down.
      b.beat += dt * (b.kind === 'sparrow' ? 62 : b.vy > 1 || (down && d < 3) ? 46 : 30);
      return;
    }
    if (b.do === 'gone') return;
    b.fly = Math.max(0, b.fly - dt * 5); b.y = 0; b.bank = 0;
    const shy = (seeds ? 0.45 : sort.shy) * (her.fast > 5 ? 2.1 : her.fast > 2.6 ? 1.35 : her.fast < 0.3 ? 0.55 : 1);
    if (near < shy) { scare(h, her.x, her.z); return; }
    // On its way somewhere else, out of from under somebody's feet.
    let aside = near < shy + 1.1 && her.fast > 0.3 ? [her.x, her.z] : null;
    if (!aside) for (const p of peopleAt) { const e = Math.hypot(p.x - b.x, p.z - b.z); if (e < 0.9) { aside = [p.x, p.z]; if (e < 0.38) { Object.assign(b, { do: 'off', from: [p.x, p.z], wait: 0 }); return; } break; } } // that one only
    if (aside && (b.do !== 'walk' || !b.hurry)) { const a = Math.atan2(b.x - aside[0], b.z - aside[1]) + range(-0.5, 0.5); const p = [b.x + Math.sin(a) * 1.3, b.z + Math.cos(a) * 1.3]; if (free(...p)) { b.do = 'walk'; b.to = p; b.hurry = true; b.until = clock + 1.6; } }
    if (b.do === 'walk') {
      const [ux, uz] = [b.to[0] - b.x, b.to[1] - b.z]; const d = Math.hypot(ux, uz);
      if (d < 0.08 || clock > b.until) { b.do = roll() < 0.7 ? 'peck' : 'stand'; b.until = clock + range(0.8, 3.2) * (seeds ? 0.7 : 1); b.hurry = false; return; }
      const turn = wrap(Math.atan2(ux, uz) - b.yaw); b.yaw += turn * Math.min(1, dt * 9); const v = sort.pace * (b.hurry || seeds ? 1.9 : 1) * Math.max(0, Math.cos(turn));
      // Round what stands there, and not in under it.
      if (!free(b.x + Math.sin(b.yaw) * 0.14, b.z + Math.cos(b.yaw) * 0.14, 0.06) && free(b.x, b.z, 0.06)) { b.do = 'stand'; b.y = 0; b.until = clock + 0.15; b.hurry = false; return; }
      if (b.kind === 'sparrow') { b.beat += dt * 13; const hop = Math.sin(b.beat); if (hop > -0.2) { b.x += Math.sin(b.yaw) * v * dt; b.z += Math.cos(b.yaw) * v * dt; } b.y = Math.max(0, hop) * 0.045; }
      else { b.x += Math.sin(b.yaw) * v * dt; b.z += Math.cos(b.yaw) * v * dt; b.beat += dt * v * 24; b.nod = -0.5 - 0.5 * Math.sin(b.beat); }
      return;
    }
    if (clock < b.until) return;
    if (roll() < 0.35) { b.do = roll() < 0.6 ? 'peck' : 'stand'; b.until = clock + range(0.7, 2.6); return; }
    // When there is no more of it they go home, by twos and threes.
    if (!seeds && Math.hypot(b.x - h.x, b.z - h.z) > h.r + 2) { Object.assign(b, { do: 'off', from: [her.x, her.z], wait: roll() * 2 }); return; }
    // Somewhere near; or, where there is something to be had, there.
    const a = roll() * TAU; const q = range(0.4, 1.7); const c = seeds ?? b; const p = [c.x + Math.sin(a) * q, c.z + Math.cos(a) * q];
    if (free(...p) && (seeds || Math.hypot(p[0] - h.x, p[1] - h.z) < h.r + 0.6)) { b.do = 'walk'; b.to = p; b.until = clock + 6; } else b.until = clock + 0.3;
  }

  /* Swallows are never at rest: each has a round of its own, in and out of the others'. */
  function swoop(b, dt) {
    const w = 0.42 / b.wide; b.turn += dt * b.way;
    const place = (t) => [park.x + Math.sin(t * w * 2 + b.id) * b.wide * 20 + Math.sin(t * w * 5.1) * 6, b.high + Math.sin(t * 0.9 + b.id) * 3.4, park.z + Math.cos(t * w * 2.6 + b.id * 2) * b.wide * 18 + Math.cos(t * w * 4.3) * 6];
    const [p, q] = [place(b.turn), place(b.turn + 0.05 * b.way)]; const yaw = Math.atan2(q[0] - p[0], q[2] - p[2]); const turn = wrap(yaw - b.yaw);
    [b.x, b.y, b.z] = p; b.yaw = yaw; b.bank += (clamp((-turn / Math.max(dt, 1e-3)) * 0.35, -1, 1) - b.bank) * Math.min(1, dt * 4); b.fly = 1;
    // A few beats, and then a good way without.
    b.beat += dt * (Math.sin(b.turn * 1.7 + b.id) > 0.1 ? 34 : 0); b.still = Math.sin(b.turn * 1.7 + b.id) <= 0.1;
  }

  let clear = 0;
  /** One frame. `now` is what the people are told as well. */
  function update(dt, now) {
    clock += dt; Object.assign(her, { x: now.her.x, z: now.her.z }); her.fast = now.her.foot === false ? 6 : now.her.speed ?? (Math.hypot(her.x - (her.lx ?? her.x), her.z - (her.lz ?? her.z)) / Math.max(dt, 1e-3)); her.lx = her.x; her.lz = her.z;
    if (crumbs && clock > crumbs.until) crumbs = null;
    const night = now.hour < 5.8 || now.hour > 20.7 || (now.rain ?? 0) > 0.75;
    const at_ = Math.hypot(her.x - park.x, her.z - park.z);
    if (clock > clear) { clear = clock + 0.4; peopleAt = people.state().filter((p) => p.do === 'walk' && homes.some((h) => Math.abs(p.x - h.x) < h.r + 2 && Math.abs(p.z - h.z) < h.r + 2)); }
    for (const h of homes) {
      const off = Math.hypot(her.x - h.x, her.z - h.z);
      if (off > 95) { h.list.length = 0; continue; }
      if (!h.list.length && !night) for (let i = 0; i < Math.round(h.n * (now.season === 'winter' ? 0.75 : 1)); i += 1) h.list.push(made(h));
      out = night;
      if (night && h.list.some((b) => b.do !== 'gone' && b.do !== 'fly' && b.do !== 'off')) { h.up = 0; scare(h, h.x, h.z, 3); }
      if (!night) for (const b of h.list) if (b.do === 'gone') Object.assign(b, { do: 'fly', to: null }); // and back in the morning, out of the leaves
      for (const b of h.list) step(b, dt);
      // Nobody stands in anybody else.
      h.list.forEach((b, i) => { if (b.fly > 0.2 || b.do === 'gone') return;
        for (let k = i + 1; k < h.list.length; k += 1) { const q = h.list[k]; const [dx, dz] = [b.x - q.x, b.z - q.z]; const apart = 0.23 * b.size; if (q.fly > 0.2 || Math.abs(dx) > apart || Math.abs(dz) > apart) continue; const d = Math.hypot(dx, dz) || 0.01; if (d >= apart) continue; const by = ((apart - d) / d) * 0.5 * Math.min(1, dt * 5); b.x += dx * by; b.z += dz * by; q.x -= dx * by; q.z -= dz * by; } });
    }
    const warm = (now.season === 'summer' || now.season === 'spring') && !night && !((now.rain ?? 0) > 0.3) && at_ < 130;
    if (!warm) flock.length = 0;
    else while (flock.length < 9) { nextId += 1; const [back, front] = SORTS.swallow.wears[0]; flock.push({ id: nextId, kind: 'swallow', x: 0, y: 0, z: 0, yaw: 0, bank: 0, fly: 1, nod: 0, beat: roll() * TAU, turn: roll() * 400, way: roll() < 0.5 ? 1 : -1, wide: range(0.7, 1.5), high: range(12, 19), size: SORTS.swallow.size * range(0.94, 1.06), back: ink(back), front: ink(front) }); }
    for (const b of flock) swoop(b, dt);
  }

  /** What of them this camera sees. */
  function look(cam) {
    let n = 0; const { x, z } = cam.position;
    const put = (b, slim = 0) => {
      if (n >= MOST || b.do === 'gone') return;
      const d = Math.hypot(b.x - x, b.z - z); if (d > (b.kind === 'pigeon' ? 70 : b.kind === 'sparrow' ? 32 : 120)) return;
      const up = b.fly * (b.still ? 0.12 : Math.sin(b.beat) * (slim ? 0.65 : 0.95) + 0.1);
      at.iAt.array.set([b.x, b.y + (b.kind === 'swallow' ? 0 : 0.055), b.z, b.yaw], n * 4); at.iGo.array.set([b.fly, up, b.nod, b.bank], n * 4);
      at.iBack.array.set([...b.back, b.size], n * 4); at.iFront.array.set([...b.front, slim], n * 4); n += 1;
    };
    for (const h of homes) for (const b of h.list) put(b);
    for (const b of flock) put(b, 1);
    geo.instanceCount = n; mesh.visible = n > 0;
    if (n) for (const a of Object.values(at)) a.needsUpdate = true;
  }

  return {
    mesh, update, look,
    /** She has just come into town, or has been put down somewhere else in it. */
    arrive() { for (const h of homes) { h.list.length = 0; h.up = 0; } flock.length = 0; crumbs = null; },
    /** Something is thrown down at (x, z): how many come for it. */
    feed(x, z, seconds = 40) {
      crumbs = { x, z, until: clock + seconds }; let n = 0;
      for (const h of homes) h.sees = h.kind === 'pigeon' && Math.hypot(h.x - x, h.z - z) < 45;
      for (const h of homes) if (h.sees) { h.up = 0; for (const b of h.list) { if (b.do === 'gone') continue; n += 1; if (Math.hypot(b.x - x, b.z - z) > 5) { b.do = 'fly'; b.to = null; b.vy = Math.max(b.vy, 2.5); } else if (b.do !== 'fly') { b.do = 'stand'; b.until = clock + roll(); } } }
      if (n > 2) cry('wings', x, z);
      return n;
    },
    fed: () => (crumbs ? crumbs.until - clock : 0),
    state: () => ({ drawn: geo.instanceCount, homes: homes.map((h) => ({ kind: h.kind, x: h.x, z: h.z, r: h.r, n: h.list.length, ground: h.ground.length, up: h.up > clock })), birds: [...homes.flatMap((h) => h.list), ...flock].map((b) => ({ id: b.id, kind: b.kind, do: b.do ?? 'swoop', x: b.x, y: b.y, z: b.z, fly: b.fly })) }),
  };
}
