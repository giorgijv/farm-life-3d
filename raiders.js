/* raiders.js — crows on the beds, and a wolf in the yard.
 *
 * What a raid costs is settled in script.js, and saved, before any of this
 * begins: here is only what there is to see of it. The crows are the ones there
 * are in Khoni, grey with a black hood and black wings. They come in over the
 * roofs, put their feet down round what they are after and are at it until a cat
 * comes, or she does, or it is gone. The wolf comes over the back fence, and over
 * the next one too if it is not a sheep that it is after.
 *
 * Everything is in the yard's own metres (scene.js): the middle of the beds is
 * nought, the house is at the top and the back fence at the bottom.
 */
import * as THREE from 'three';
import { PLAN, WAYS_IN, inYard } from './plot.js';

const TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const range = (a, b) => a + Math.random() * (b - a);
const ease = (v, to, how, dt) => v + (to - v) * (1 - Math.exp(-how * dt));

/* -------------------------------------------------------------------- */
/* A crow                                                                */
/* -------------------------------------------------------------------- */

const MIDDLE = 0.165; // how high the middle of it is, standing
const SHOULDER = [0.04, 0.022, 0.06];
const SPAN = 0.44; // one wing
const HIP = [0.022, -0.03, -0.012];

/* In metres, from the middle of the bird, bill forward along z. What a wing is
   when it is out and what it is put away are both there, and the drawing goes
   from the one to the other. */
function crowShape() {
  const at = []; const nor = []; const put = []; const putN = []; const rig = []; const index = [];
  const vertex = (p, n, part, s = 0, side = 0, q = p, m = n) => { at.push(...p); nor.push(...n); put.push(...q); putN.push(...m); rig.push(part, s, side); return at.length / 3 - 1; };

  // Tail end to bill: how far along, how high its middle is, half as wide and half as high.
  const rings = [
    [-0.125, 0.012, 0.010, 0.009], [-0.10, 0.008, 0.030, 0.026], [-0.06, 0.002, 0.048, 0.044], [-0.015, 0, 0.058, 0.055], [0.03, 0, 0.060, 0.058], [0.07, 0.004, 0.053, 0.053],
    [0.10, 0.014, 0.042, 0.044], [0.122, 0.026, 0.035, 0.037], [0.145, 0.037, 0.0345, 0.035], [0.168, 0.041, 0.032, 0.0315], [0.188, 0.038, 0.022, 0.022], [0.200, 0.035, 0.0115, 0.0135], [0.222, 0.032, 0.0085, 0.0115], [0.245, 0.027, 0.005, 0.0075], [0.258, 0.021, 0.0012, 0.002],
  ];
  const ROUND = 10; const first = [];
  rings.forEach(([z, y, w, h], i) => {
    const [a, b] = [rings[Math.max(0, i - 1)], rings[Math.min(rings.length - 1, i + 1)]];
    const slope = -((b[2] + b[3]) - (a[2] + a[3])) / 2 / (b[0] - a[0]);
    first.push(at.length / 3);
    for (let k = 0; k < ROUND; k += 1) {
      const t = (k / ROUND) * TAU; const [cx, cy] = [Math.sin(t), Math.cos(t)];
      const l = Math.hypot(cx, cy, slope) || 1;
      vertex([cx * w, y + cy * h, z], [cx / l, cy / l, slope / l], z > 0.11 ? 1 : 0, step(0.10, 0.145, z));
    }
  });
  for (let i = 0; i + 1 < rings.length; i += 1) for (let k = 0; k < ROUND; k += 1) { const [a, b] = [first[i] + k, first[i] + ((k + 1) % ROUND)]; index.push(a, a + ROUND, b, b, a + ROUND, b + ROUND); }

  // The tail: feathers side by side, the middle ones longest.
  for (let f = -3; f <= 3; f += 1) {
    const [lie, long] = [f * 0.085, 0.175 - Math.abs(f) * 0.010];
    const o = [f * 0.0055, 0.012 - Math.abs(f) * 0.0012, -0.095];
    const ends = [[-1, 0], [1, 0], [-1, 0.93], [1, 0.93], [0, 1]].map(([u, v]) => { const w = 0.0085 + 0.0075 * v; const [x, z] = [u * w, -v * long]; return vertex([o[0] + x * Math.cos(lie) - z * Math.sin(lie), o[1] - v * 0.012, o[2] + z * Math.cos(lie) + x * Math.sin(lie)], [0, 1, 0], 2, v, u); });
    index.push(ends[0], ends[1], ends[2], ends[1], ends[3], ends[2], ends[2], ends[3], ends[4]);
  }

  for (const side of [1, -1]) {
    /* `s` out along the wing and `c` back across it, each from nought to one. */
    const put1 = (s, c) => [side * (0.030 + 0.030 * Math.sqrt(Math.max(0, 1 - s)) + 0.004 * (1 - c)), 0.034 - c * 0.062 * (1 - 0.86 * s), 0.078 - 0.315 * s - c * 0.02];
    const wing = (x, y, z, s, c) => vertex([side * (SHOULDER[0] + x), SHOULDER[1] + y, SHOULDER[2] + z], [0, 1, 0], 3, s, side * (1 + c), put1(s, c), [side * 0.86, 0.5, 0]);
    const lead = (s) => 0.03 * Math.sin(Math.min(1, s / 0.42) * Math.PI * 0.5) - 0.05 * Math.max(0, s - 0.42);
    const chord = (s) => 0.150 + 0.018 * Math.sin(s * Math.PI) - 0.05 * Math.max(0, s - 0.45);
    const grid = []; const [NS, NC] = [8, 3]; const ARM = 0.60;
    for (let i = 0; i <= NS; i += 1) for (let j = 0; j <= NC; j += 1) {
      const [s, c] = [(i / NS) * ARM, j / NC];
      grid.push(wing(s * SPAN, 0.014 * Math.sin(c * Math.PI) * (1 - s), lead(s) - c * chord(s), s, c));
    }
    for (let i = 0; i < NS; i += 1) for (let j = 0; j < NC; j += 1) { const a = i * (NC + 1) + j; const b = a + NC + 1; index.push(...(side > 0 ? [grid[a], grid[a + 1], grid[b], grid[b], grid[a + 1], grid[b + 1]] : [grid[a], grid[b], grid[a + 1], grid[b], grid[b + 1], grid[a + 1]])); }
    // The fingers: seven, from straight out to nearly straight back.
    for (let f = 0; f < 7; f += 1) {
      const t = f / 6; const turn = mix(0.06, 1.18, t ** 0.85); const long = mix(0.190, 0.115, t) * (f === 0 ? 0.9 : 1);
      const [ox, oz] = [ARM * SPAN - 0.012 - 0.02 * t, lead(ARM) - 0.008 - t * (chord(ARM) - 0.022)];
      const [dx, dz] = [Math.cos(turn), -Math.sin(turn)]; const [nx, nz] = [-dz, dx];
      const q = [];
      for (const [v, w] of [[0, 0.0145], [0.45, 0.0165], [0.86, 0.0115], [1, 0.0020]]) for (const u of [1, -1]) {
        const [x, z] = [ox + dx * long * v + nx * w * u, oz + dz * long * v + nz * w * u];
        q.push(wing(x, -0.002 * f, z, Math.min(1, ARM + (1 - ARM) * v * (1 - 0.55 * t)), Math.min(1, t * 0.55 + (u < 0 ? 0.45 : 0))));
      }
      for (let i = 0; i < 3; i += 1) { const a = i * 2; index.push(...(side > 0 ? [q[a], q[a + 1], q[a + 2], q[a + 2], q[a + 1], q[a + 3]] : [q[a], q[a + 2], q[a + 1], q[a + 2], q[a + 3], q[a + 1]])); }
    }
    // A leg, and four toes. `s` is how far down it.
    const bone = (a, b, w, v) => { const r = [[-w, 0], [w, 0], [0, w * 1.7]].flatMap(([x, z]) => [[a[0] + x, a[1], a[2] + z], [b[0] + x * 0.8, b[1], b[2] + z * 0.8]]).map((p) => vertex(p, [0, 0.4, 0.9], 4, v, side)); for (let k = 0; k < 3; k += 1) { const [i, j] = [k * 2, ((k + 1) % 3) * 2]; index.push(r[i], r[i + 1], r[j], r[j], r[i + 1], r[j + 1]); } };
    const [hx, hy, hz] = [side * HIP[0], HIP[1], HIP[2]]; const [knee, foot] = [[hx, hy - 0.052, hz - 0.012], [hx * 1.15, -MIDDLE + 0.006, hz + 0.012]];
    bone([hx, hy + 0.01, hz], knee, 0.011, 0); bone(knee, foot, 0.0035, 1);
    for (const [a, l] of [[0, 0.042], [0.5, 0.036], [-0.5, 0.036], [Math.PI, 0.028]]) bone(foot, [foot[0] + Math.sin(a) * l, -MIDDLE + 0.003, foot[2] + Math.cos(a) * l], 0.003, 1);
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('put', new THREE.Float32BufferAttribute(put, 3)); geo.setAttribute('putN', new THREE.Float32BufferAttribute(putN, 3)); geo.setAttribute('rig', new THREE.Float32BufferAttribute(rig, 3));
  geo.setIndex(index);
  return geo;
}

/* `iGo` is the beat of its wings, how far they are put away, how far its head is
   down and its nose up; `iMore` how far behind the hand is of the arm, how far it
   leans over, how big it is and how much lamplight there is on it. */
const FLYING = /* glsl */`
attribute vec3 put; attribute vec3 putN; attribute vec3 rig;
attribute vec4 iAt; attribute vec4 iGo; attribute vec4 iMore;
vec2 swing( vec2 v, float a ) { float c = cos( a ); float s = sin( a ); return vec2( v.x * c - v.y * s, v.x * s + v.y * c ); }
void crow( out vec3 p, out vec3 n ) {
  p = position; n = normal; float away = iGo.y;
  if ( rig.x > 2.5 && rig.x < 3.5 ) {
    float side = sign( rig.z ); vec2 o = vec2( ${SHOULDER[0]} * side, ${SHOULDER[1]} ); float a = ( iGo.x + iMore.x * rig.y * rig.y ) * side;
    p.xy = swing( p.xy - o, a ) + o; n.xy = swing( n.xy, a );
    p = mix( p, put, away ); n = normalize( mix( n, putN, away ) );
  } else if ( rig.x > 3.5 ) {
    vec2 o = vec2( ${HIP[1]}, ${HIP[2]} ); float a = 1.45 * ( 1.0 - away ); p.yz = swing( p.yz - o, a ) + o; n.yz = swing( n.yz, a );
  } else if ( rig.x > 0.5 && rig.x < 1.5 ) {
    vec2 o = vec2( 0.012, 0.095 ); float a = iGo.z * rig.y; p.yz = swing( p.yz - o, a ) + o; n.yz = swing( n.yz, a );
  } else if ( rig.x > 1.5 ) { p.x *= mix( 1.35, 0.55, away ); }
  if ( rig.x < 3.5 ) { p.yz = swing( p.yz, - iGo.w ); n.yz = swing( n.yz, - iGo.w ); }
  p.xy = swing( p.xy, iMore.y ); n.xy = swing( n.xy, iMore.y );
  p = p * iMore.z; p.y += ${MIDDLE} * iMore.z;
  float c = cos( iAt.w ); float s = sin( iAt.w );
  p = vec3( p.x * c + p.z * s, p.y, p.z * c - p.x * s ) + iAt.xyz; n = vec3( n.x * c + n.z * s, n.y, n.z * c - n.x * s );
}`;

const PLUMAGE = /* glsl */`
varying vec3 vRest; varying vec3 vRig; varying float vLamp;
float speck( vec2 p ) { p = fract( p * vec2( 123.34, 345.45 ) ); p += dot( p, p + 34.345 ); return fract( p.x * p.y ); }
vec3 crowInk; float crowRough;
void plumage() {
  vec3 black = vec3( 0.012, 0.012, 0.015 ); vec3 grey = vec3( 0.360, 0.345, 0.320 ); crowRough = 0.42;
  if ( vRig.x < 1.5 ) {
    // The hood comes down on to its breast, and is ragged where it stops.
    float hood = vRest.z + max( 0.0, - vRest.y ) * 0.9 + ( speck( floor( vRest.xy * 260.0 ) ) - 0.5 ) * 0.012; float is = smoothstep( 0.098, 0.110, hood );
    float lie = 0.86 + 0.28 * speck( floor( vec2( atan( vRest.x, vRest.y ) * 9.0, vRest.z * 90.0 ) ) );
    crowInk = mix( grey * lie, black, is ); crowRough = mix( 0.78, 0.42, is );
    if ( vRest.z > 0.192 ) { crowInk = vec3( 0.020, 0.019, 0.019 ); crowRough = 0.30; }
    // An eye, which is nothing but where the light is on it.
    float eye = length( vec2( vRest.z - 0.172, vRest.y - 0.047 ) ); if ( eye < 0.0065 && abs( vRest.x ) > 0.015 ) { crowInk = vec3( 0.006 ); crowRough = 0.05; if ( length( vec2( vRest.z - 0.174, vRest.y - 0.0495 ) ) < 0.0018 ) crowInk = vec3( 0.7 ); }
  } else if ( vRig.x < 2.5 ) { crowInk = black * ( 1.0 - 0.45 * smoothstep( 0.55, 1.0, abs( vRig.z ) ) );
  } else if ( vRig.x < 3.5 ) {
    float c = abs( vRig.z ) - 1.0; float on = fract( vRig.y * 17.0 + c * 0.7 ); float edge = smoothstep( 0.80, 0.98, on ) * smoothstep( 0.18, 0.40, c ); crowInk = black * ( 1.25 - 0.75 * edge ); crowInk += vec3( 0.010, 0.010, 0.012 ) * smoothstep( 0.35, 0.15, c );
  } else { crowInk = mix( black * 2.0, vec3( 0.016 ), vRig.y ); crowRough = 0.6; }
}`;

const MOST = 7;
/** Room for a few crows. `soft` is for a machine without a card. */
export function buildCrows({ soft = false } = {}) {
  const geo = crowShape(); const sets = {};
  for (const name of ['iAt', 'iGo', 'iMore']) { sets[name] = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, sets[name]); }
  geo.instanceCount = 0;
  const paint = soft ? new THREE.MeshLambertMaterial({ name: 'crows', side: THREE.DoubleSide, toneMapped: false }) : new THREE.MeshStandardMaterial({ name: 'crows', side: THREE.DoubleSide, roughness: 0.5, metalness: 0, toneMapped: false });
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${FLYING}\nvarying vec3 vRest; varying vec3 vRig; varying float vLamp;`)
      .replace('#include <beginnormal_vertex>', 'vec3 crowAt; vec3 objectNormal; crow( crowAt, objectNormal ); vRest = position; vRig = rig; vLamp = iMore.w;')
      .replace('#include <begin_vertex>', 'vec3 transformed = crowAt;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${PLUMAGE}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nplumage(); diffuseColor.rgb = crowInk;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = crowRough;')
      // Black that is blue where the light runs along it.
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += crowInk * vec3( 1.0, 0.74, 0.42 ) * vLamp;`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        if ( crowRough < 0.6 ) material.specularColor = mix( material.specularColor, vec3( 0.050, 0.058, 0.105 ), 0.7 );`);
  };
  paint.customProgramCacheKey = () => `crows${soft ? '-soft' : ''}`;
  const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, name: 'crows-shade' });
  shade.onBeforeCompile = (shader) => { shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${FLYING}`).replace('#include <begin_vertex>', 'vec3 transformed; vec3 unused; crow( transformed, unused );'); };
  shade.customProgramCacheKey = () => 'crows-shade';
  const mesh = new THREE.Mesh(geo, paint);
  Object.assign(mesh, { name: 'crows', frustumCulled: false, castShadow: true, receiveShadow: true, customDepthMaterial: shade, visible: false });
  let n = 0;
  return {
    mesh, most: MOST, triangles: geo.index.count / 3,
    begin() { n = 0; },
    add({ x, y, z, yaw, beat = 0, put = 1, nod = 0, nose = 0.45, bend = 0, lean = 0, size = 1, lit = 0 }) {
      if (n >= MOST) return;
      sets.iAt.setXYZW(n, x, y, z, yaw); sets.iGo.setXYZW(n, beat, put, nod, nose); sets.iMore.setXYZW(n, bend, lean, size, lit); n += 1;
    },
    end() { geo.instanceCount = n; mesh.visible = n > 0; if (n) for (const a of Object.values(sets)) a.needsUpdate = true; return n; },
  };
}

/* -------------------------------------------------------------------- */
/* What they do                                                          */
/* -------------------------------------------------------------------- */

/* Round what they have come for, most of them on the side it is seen from: how far
   round from there, and how far out. */
const PERCHES = [[-0.95, 0.80], [0.30, 0.66], [1.05, 0.86], [-0.30, 0.92], [2.3, 0.70], [-2.2, 0.74]];
/* The way of a wolf, on the plot's plan (plot.js): from behind the big tree in
   the field, over the back fence between the maize crib and the fold, and either
   no further than the sheep or over the next fence too, to the long house. */
const P = (x, z) => { const q = inYard({ x, z }); return [q.x, q.z]; };
const BACK = inYard({ x: 0, z: -PLAN.lotHalf.d }).z;
const NEXT = inYard({ x: 0, z: PLAN.farm.z }).z;
const FIELD = [P(5.8, -20.6), P(5.6, -16), P(5.6, -12)];
const ALLEY = [P(5.2, -9.4), P(4.9, -5.6)];
/* And out by the front, for whatever has it behind it: from the long house over
   the lawn, between the apple tree and the roses; from the fold under the
   grapes, between the garage and the stair behind the house and down the drive;
   and through the gate. */
const GATE = [P(-4.3, 13.6), P(-4.3, 19.5)];
const LAWN = [P(2.6, 7.2), P(0.2, 9.8), P(-1.6, 11.4), P(-3.6, 11.6), ...GATE];
const ROUND = [P(4.4, -8.6), P(-4.4, -8.6), P(-5.3, -6.6), P(-5.2, -3), P(-4.4, -2.05), P(-3, -1.95), P(-2.3, -0.6), P(-2.2, 6), P(-3.3, 9.2), P(-4.3, 11), ...GATE];
/** How high it is off the ground: over a fence, in the one place there is one. */
const hop = (z, at) => 0.95 * Math.max(0, 1 - ((z - at) / 1.25) ** 2);
const over = (x, z) => Math.max(hop(z, BACK), x > P(3.2, 0)[0] && x < P(6.7, 0)[0] ? hop(z, NEXT) : 0);
/** Where it stops, and the way out past it, for an animal of that kind. */
function wayFor(kind, at) {
  if (kind === 'sheep') { const g = P(WAYS_IN.sheep.x, WAYS_IN.sheep.z); return { way: [...FIELD.slice(1), P(5.7, -11.7)], out: [[g[0] + 0.7, g[1]], [g[0] - 0.9, g[1] + 0.3], ...ROUND] }; }
  const door = P(WAYS_IN[kind].x, WAYS_IN[kind].z);
  if (kind === 'cow') door[1] = at.z; // all of that side is open
  return { way: [...FIELD.slice(1), ...ALLEY, [door[0] - 1.5, door[1] - 2.7]], out: [[door[0] + 0.6, door[1]], [door[0] - 1.3, door[1] + 0.3], P(3.9, 4.2), ...LAWN] };
}

/** `rise(x, z)` is how high the ground is; `lamp(x, z)` how much light a lamp
    throws there. */
export function buildRaiders({ crows, rise = () => 0, lamp = () => 0, say = () => {} }) {
  let raid = null; let clock = 0; let flock = []; let guests = [];

  /* Crows. ------------------------------------------------------------ */
  function comeDown(i, spot, a) {
    const [round, out] = PERCHES[i]; const e = a + Math.PI + round;
    const [px, pz] = [spot.x + Math.sin(e) * out * 1.1 + range(-0.05, 0.05), spot.z + Math.cos(e) * out * 0.9 + range(-0.05, 0.05)];
    const [dx, dz] = [Math.sin(a), Math.cos(a)]; const off = 23 + i * 1.7; const side = (i - 2) * 1.9 + range(-0.6, 0.6);
    const from = [spot.x + dx * off + dz * side, range(8.5, 11), spot.z + dz * off - dx * side]; const py = rise(px, pz); const b = a + range(-0.5, 0.5);
    return {
      x: from[0], y: from[1], z: from[2], yaw: a + Math.PI, mode: 'come', t: 0, takes: 3.7 + i * 0.25, size: range(1.04, 1.18), ph: range(0, TAU), beat: 0, bend: 0, put: 0, nod: 0, nose: 0, lean: 0, wait: 0, pecks: 0,
      path: [from, [mix(from[0], px, 0.5), 7.4, mix(from[2], pz, 0.5)], [px + Math.sin(b) * 3.0, py + 1.75, pz + Math.cos(b) * 3.0], [px, py, pz]],
    };
  }
  const along = (p, u, k) => { const v = 1 - u; return v * v * v * p[0][k] + 3 * v * v * u * p[1][k] + 3 * v * u * u * p[2][k] + u * u * u * p[3][k]; };
  /** Up and off, away from (x, z), or whichever way it likes. */
  function startle(c, from, after = 0) {
    if (c.mode === 'go' || c.off) return;
    c.off = clock + after; c.from = from;
  }
  function up(c) {
    say('wings', c); if (Math.random() < 0.5) say('caw', c);
    const a = c.from ? Math.atan2(c.x - c.from.x, c.z - c.from.z) + range(-0.45, 0.45) : range(0, TAU);
    Object.assign(c, { mode: 'go', t: 0, away: a, vx: Math.sin(c.yaw) * 0.9, vz: Math.cos(c.yaw) * 0.9, vy: 2.7, climb: range(3.6, 4.6), pace: range(7.6, 9.2) });
  }
  function fly(c, dt, rate, wide) { // one beat after another, the hand behind the arm
    c.ph = (c.ph + rate * TAU * dt) % TAU;
    c.beat = ease(c.beat, wide * Math.sin(c.ph) + 0.16, 30, dt); c.bend = ease(c.bend, -0.62 * wide * Math.cos(c.ph), 30, dt);
  }
  function crow(c, dt, { her, cat }) {
    c.t += dt;
    if (c.mode === 'come') {
      const t = Math.min(1, c.t / c.takes); const u = 1 - (1 - t) ** 1.5; const [ox, oz] = [c.x, c.z];
      [c.x, c.y, c.z] = [0, 1, 2].map((k) => along(c.path, u, k));
      if (Math.hypot(c.x - ox, c.z - oz) > 0.004) { const d = wrap(Math.atan2(c.x - ox, c.z - oz) - c.yaw); c.yaw += d * Math.min(1, 9 * dt); c.lean = ease(c.lean, Math.max(-0.7, Math.min(0.7, -d * 2.4)), 6, dt); }
      // Down the last of it with its feet out and its wings going hard.
      const flare = step(0.80, 0.93, t); const sails = step(0.30, 0.38, t) * (1 - step(0.62, 0.70, t));
      fly(c, dt, mix(4.4, 7.2, flare), mix(0.72 * (1 - 0.93 * sails), 0.95, flare)); c.nose = ease(c.nose, 0.02 + 0.85 * flare, 9, dt); c.put = 0;
      if (t >= 1) Object.assign(c, { mode: 'on', t: 0, wait: range(0.3, 0.8), lean: 0, down: clock });
    } else if (c.mode === 'on') {
      c.put = ease(c.put, 1, 11, dt); c.beat = ease(c.beat, 0.1, 9, dt); c.bend = ease(c.bend, 0, 9, dt); c.lean = ease(c.lean, 0, 8, dt);
      c.wait -= dt;
      if (c.hop) { // a jump of a hand or two
        c.hop.t += dt / 0.24; const h = Math.min(1, c.hop.t); [c.x, c.z] = [mix(c.hop.a[0], c.hop.b[0], h), mix(c.hop.a[1], c.hop.b[1], h)]; c.y = mix(c.hop.y, rise(c.x, c.z), h) + 0.075 * 4 * h * (1 - h); c.yaw += wrap(c.hop.yaw - c.yaw) * Math.min(1, 16 * dt);
        if (h >= 1) { c.hop = null; c.wait = range(0.1, 0.5); }
      } else if (c.pecks > 0) {
        c.peck = (c.peck ?? 0) + dt * 2.6; if (c.peck >= 1) { c.peck = 0; c.pecks -= 1; }
      } else if (c.wait < 0) {
        if (Math.random() < 0.62) { c.pecks = 1 + Math.floor(Math.random() * 3); c.peck = 0; c.wait = range(0.2, 0.7); } else {
          const s = raid.spot; const [hx, hz] = [s.x - c.x, s.z - c.z]; const yaw = Math.atan2(hx, hz) + range(-1.3, 1.3); const l = range(0.12, 0.26); const to = [c.x + Math.sin(yaw) * l, c.z + Math.cos(yaw) * l];
          if (!flock.some((o) => o !== c && Math.hypot(o.x - to[0], o.z - to[1]) < 0.3)) c.hop = { t: 0, a: [c.x, c.z], b: to, y: c.y, yaw }; else c.wait = 0.3;
        }
      }
      const dip = c.pecks > 0 ? Math.sin(Math.min(1, c.peck) * Math.PI) ** 0.7 : 0;
      c.nod = ease(c.nod, 1.15 * dip, 22, dt); c.nose = ease(c.nose, mix(0.46, -0.42, dip), 16, dt);
      const near = [her, cat].find((o, i) => o && Math.hypot(o.x - c.x, o.z - c.z) < [1.7, 2.3][i]);
      if (near) for (const o of flock) startle(o, near, o === c ? 0 : range(0.08, 0.4));
    } else {
      const v = 1 - Math.exp(-2.1 * dt); const climb = c.t < 1.5 ? c.climb : 1.5;
      c.vx += (Math.sin(c.away) * c.pace - c.vx) * v; c.vz += (Math.cos(c.away) * c.pace - c.vz) * v; c.vy += (climb - c.vy) * v;
      c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
      const d = wrap(Math.atan2(c.vx, c.vz) - c.yaw); c.yaw += d * Math.min(1, 7 * dt); c.lean = ease(c.lean, Math.max(-0.8, Math.min(0.8, -d * 1.6)), 6, dt);
      c.put = ease(c.put, 0, 18, dt); c.nod = ease(c.nod, 0, 9, dt); c.nose = ease(c.nose, c.t < 0.9 ? 0.42 : 0.08, 5, dt); fly(c, dt, c.t < 1.6 ? 6.6 : 4.4, c.t < 1.6 ? 1.02 : 0.75);
      return c.t < 6.5;
    }
    if (c.off && clock >= c.off && c.mode === 'on') up(c);
    return true;
  }

  /* What goes on four legs. ------------------------------------------- */
  function go(g, dt) { // along its way, turning as it can
    const to = g.way[g.leg];
    if (!to) { g.v = ease(g.v, 0, 7, dt); return false; }
    const [dx, dz] = [to[0] - g.x, to[1] - g.z]; const far = Math.hypot(dx, dz);
    const want = Math.atan2(dx, dz); const d = wrap(want - g.yaw); g.towards = want;
    g.yaw += Math.sign(d) * Math.min(Math.abs(d), g.turns * dt);
    const last = g.leg === g.way.length - 1; const pace = g.pace * Math.max(0.12, Math.cos(Math.min(1.5, Math.abs(d)))) * (last && g.stops ? Math.min(1, 0.25 + far / 1.6) : 1);
    g.v = ease(g.v, pace, pace < g.v ? 11 : 4.5, dt); g.x += Math.sin(g.yaw) * g.v * dt; g.z += Math.cos(g.yaw) * g.v * dt;
    if (far < Math.max(0.35, g.v * 0.16)) g.leg += 1;
    return true;
  }
  const beast = (kind, x, z, yaw, more) => ({ kind, x, y: 0, z, yaw, v: 0, leg: 0, way: [], pace: 1, turns: 5, towards: null, ...more });

  function wolf(dt, { dog, find }) {
    const w = raid.wolf; const moving = go(w, dt); const t = raid.taken;
    if (raid.part === 'comes') {
      if (dog && Math.hypot(dog.x - w.x, dog.z - w.z) < 3.4) turnTail(w);
      else if (!moving) { raid.part = 'looks'; raid.since = clock; }
    } else if (raid.part === 'looks') {
      w.towards = Math.atan2(raid.at.x - w.x, raid.at.z - w.z); w.yaw += wrap(w.towards - w.yaw) * Math.min(1, 4 * dt);
      if (raid.defended ? clock - raid.since > (dog ? 6 : 3) || (dog && Math.hypot(dog.x - w.x, dog.z - w.z) < 3.4) : clock - raid.since > 1.1) {
        if (raid.defended || !t) turnTail(w);
        else { raid.part = 'after'; Object.assign(w, { way: [], leg: 0, pace: t.pace, stops: false }); Object.assign(t, find?.(t.kind, t.id)); guests = [w, t]; say({ cow: 'moo', sheep: 'baa', pig: 'grunt' }[t.kind] ?? 'cluck', t); }
      }
    } else if (raid.part === 'after') {
      go(t, dt);
      // Where it ran, and not until it is outside its door: a wolf does not know the
      // way to the gate, nor through a fence.
      const [lx, lz] = w.way.at(-1) ?? [t.x, t.z]; if (t.leg > 1 && (!w.way.length || Math.hypot(t.x - lx, t.z - lz) > 0.5)) w.way.push([t.x, t.z]);
      if (!w.way.length) { w.towards = Math.atan2(t.x - w.x, t.z - w.z); w.yaw += wrap(w.towards - w.yaw) * Math.min(1, 5 * dt); }
      // And no nearer than that: it is a hungry animal and not a story about one.
      const gap = Math.hypot(t.x - w.x, t.z - w.z); w.pace = t.pace * Math.min(1.25, Math.max(0, (gap - 1.5) / 1.5));
      if (t.leg >= t.way.length) { guests = []; return false; }
    } else if (!moving) { guests = []; return false; }
    for (const g of guests) g.y = rise(g.x, g.z) + over(g.x, g.z) * Math.min(1, g.v / 2);
    return true;
  }
  function turnTail(w) {
    raid.part = 'runs'; const way = [...FIELD, ...ALLEY].reverse(); const from = way.findIndex(([, z]) => z < w.z - 0.4);
    Object.assign(w, { way: [...way.slice(Math.max(0, from)), P(4.6, -28)], leg: 0, pace: 7, turns: 8, stops: false });
  }

  return {
    crows,
    get on() { return raid; },
    get guests() { return guests; },
    /** Crows on what is planted at `spot`, coming from the side `a`; `plot` is what
        stood there and which it was. Or a wolf, for the `taken` animal at `at`. */
    crowsAt({ spot, a, defended = false, plot = null }) {
      if (raid) return false;
      raid = { kind: 'crow', spot, defended, plot, eaten: false }; flock = PERCHES.map((_, i) => comeDown(i, spot, a)); return true;
    },
    /** `penned` when it can be seen in its pen until it runs (kept, below). */
    wolfAt({ at, kind = 'sheep', defended = false, taken = null, penned = false }) {
      if (raid) return false;
      /* It stands to one side of the way out, whichever that is, so that what runs
         has somewhere to run to. */
      const [x, z] = FIELD[0]; const { way, out } = wayFor(taken?.kind ?? kind, at);
      const w = beast('wolf', x, z, Math.atan2(FIELD[1][0] - x, FIELD[1][1] - z), { way, pace: 3.6, turns: 6, stops: true });
      raid = { kind: 'wolf', at, defended, part: 'comes', wolf: w, out, taken: taken && beast(taken.kind, at.x, at.z, at.yaw ?? 0, { id: taken.id, index: taken.index ?? 0, as: taken.as, way: out, pace: { cow: 4.2, sheep: 4.8, pig: 3.8, chicken: 3.4 }[taken.kind] ?? 4, turns: { cow: 2.8, sheep: 5, pig: 4, chicken: 8 }[taken.kind] ?? 5 }) };
      guests = raid.taken && !penned ? [w, raid.taken] : [w]; return true;
    },
    stop() { raid = null; flock = []; guests = []; crows.begin(); crows.end(); },
    /** The one nearest to (x, z) that is on the ground: what a cat goes for. */
    prey(x, z) { return flock.filter((c) => c.mode === 'on' || (c.mode === 'come' && c.t > c.takes * 0.8)).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0] ?? null; },
    /** What stood on plot `i` before they came, for as long as they are at it. */
    standing: (i) => (raid?.kind === 'crow' && raid.plot?.index === i && !raid.eaten ? raid.plot.was : null),
    /** An animal that is gone from the books and not yet from its place. */
    kept: () => (raid?.kind === 'wolf' && raid.part !== 'after' && raid.part !== 'runs' ? raid.taken : null),
    step(dt, world) {
      if (!raid) return;
      clock += dt;
      if (raid.kind === 'wolf') { if (!wolf(dt, world)) raid = null; return; }
      flock = flock.filter((c) => crow(c, dt, world));
      if (flock.length && Math.random() < dt * (flock[0].mode === 'on' ? 0.25 : 0.7)) say('caw', flock[Math.floor(Math.random() * flock.length)]);
      const down = flock.filter((c) => c.mode === 'on'); const first = Math.min(...down.map((c) => c.down));
      if (down.length && clock - first > (raid.defended ? 6.5 : 5.2)) for (const c of flock) startle(c, null, range(0, 0.6));
      if (flock.some((c) => c.mode === 'go') && !raid.defended) raid.eaten = true;
      crows.begin(); for (const c of flock) crows.add({ ...c, lit: lamp(c.x, c.z) }); crows.end();
      if (!flock.length) raid = null;
    },
    state: () => raid && { kind: raid.kind, part: raid.part ?? null, defended: raid.defended, eaten: !!raid.eaten, crows: flock.map((c) => ({ x: c.x, y: c.y, z: c.z, mode: c.mode, put: c.put })), beasts: guests.map((g) => ({ kind: g.kind, x: g.x, y: g.y, z: g.z, v: g.v })) },
  };
}
