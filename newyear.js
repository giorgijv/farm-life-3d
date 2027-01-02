/* newyear.js — New Year in Khoni, from the twentieth of December to the nineteenth of January.
 *
 * A fir by the round in the park, with a hundred and some lights going up round it and a
 * star on top; a string of them from lamp to lamp over the main road, and a star under the
 * arm of every lamp there; one under the eaves of every third house; and at Eldar's table
 * in the covered hall what goes into the houses, the shaved tree (chichilaki.js). If there
 * is a string of her own, that is along her balcony.
 *
 * Every light in it is a point, and all of them together are one draw. By day a point is a
 * bead of coloured glass; after dark, when the street lamps are on, it is lit, and has a
 * little of itself in the air round it. Nothing of this is fetched before there is any of
 * it, and the rest of the year nothing of it is drawn.
 *
 * What is in the real park at New Year there was no picture of. This is made up.
 */
import * as THREE from 'three';
import { Blocks, KIND } from './blocks.js';
import { dice } from './khonihomes.js';
import { HOUSE, PLAN, houseToTown } from './plot.js';
import { shaved } from './chichilaki.js';
import { madeOf } from './surfaces.js';

const TAU = Math.PI * 2;
const [WARM, RED, GREEN, BLUE, GOLD] = ['#ffcf7a', '#ff4a36', '#46d267', '#5a8cff', '#ffb02e'];
const MIXED = [WARM, RED, GOLD, GREEN, WARM, BLUE];
const BOX = ['#b8412f', '#2f6a4a', '#d9a93c', '#3d6d8c'];
madeOf('painted', '#a5382c', '#f1ece0', BOX);
const BEAD = 0.034;

/** A star: round the edge of it, `n` lights to each of its ten sides. */
function star(out, [x, y, z], r, yaw, hex, n, size = BEAD) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)]; const tip = (k) => { const a = (k / 10) * TAU; const q = k % 2 ? r * 0.42 : r; return [Math.sin(a) * q, Math.cos(a) * q]; };
  for (let k = 0; k < 10; k += 1) for (let i = 0; i < n; i += 1) {
    const [p, q] = [tip(k), tip((k + 1) % 10)]; const f = i / n; const [u, v] = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    out.push({ at: [x + u * c, y + v, z - u * s], hex, size, beat: 0.15, when: (x * 0.37 + z * 0.61) % TAU });
  }
}
/** A string hung from one place to another, and the lights on it. */
function string(out, wires, a, b, sag, gap, hexes, { size = BEAD, beat = 0.25, from = 0 } = {}) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  const n = Math.max(2, Math.round(long / gap)); const bits = Math.max(1, Math.ceil(n / 3));
  for (let i = 0; i < bits; i += 1) wires.push(...at(i / bits), ...at((i + 1) / bits));
  for (let i = 0; i < n; i += 1) { const [x, y, z] = at((i + 0.5) / n); out.push({ at: [x, y - 0.05, z], hex: hexes[(i + from) % hexes.length], size, beat, when: i * 1.3 }); }
}

/* The fir where there is no grown one (trees.js): from where, how far out, and how far up each of its skirts goes. */
const SKIRTS = [[0.125, 0.265, 0.34], [0.3, 0.21, 0.31], [0.48, 0.155, 0.28], [0.66, 0.1, 0.34]];
/** How far out the boughs of it are at that share of its height (spire, trees.js). */
const reach = (h, f, grown) => h * (grown ? 0.235 * (1 - Math.min(1, Math.max(0, (f - 0.1) / 0.85) ** 1.11)) ** 0.85 + 0.03 : Math.max(0, ...SKIRTS.map(([y, r, tall]) => (f >= y - 0.02 && f <= y + tall ? r * (1 - Math.max(0, (f - y) / tall)) : 0))));

const VERT = /* glsl */`
  attribute vec3 ink;
  attribute vec3 what; // how large, how far it goes up and down, and when
  uniform float uHigh; uniform float uTime; uniform float uLamp; uniform float uFar;
  varying vec3 vInk; varying float vBead; varying float vOn;
  void main() {
    vec4 p = modelViewMatrix * vec4( position, 1.0 ); float off = max( 0.1, - p.z );
    gl_Position = projectionMatrix * p;
    vOn = uLamp * ( 1.0 - what.y + what.y * sin( uTime * 1.9 + what.z ) );
    float wide = what.x * mix( 1.0, 6.5, uLamp ); // across the whole of it, with what is in the air
    float dots = 2.0 * wide * uHigh * projectionMatrix[ 1 ][ 1 ] * 0.5 / off;
    gl_PointSize = clamp( dots, mix( 1.0, 2.5, uLamp ), 96.0 );
    vBead = what.x / wide;
    float away = 1.0 - smoothstep( uFar * 0.45, uFar * 1.15, off );
    // Smaller than a dot of the picture there is less of it, and not a smaller dot.
    vInk = ink * away * mix( min( 1.0, dots / gl_PointSize ), min( 1.0, pow( dots / gl_PointSize, 0.7 ) ), uLamp );
    vOn *= step( 0.004, away );
  }`;
const FRAG = /* glsl */`
  uniform float uLamp; uniform float uAir;
  varying vec3 vInk; varying float vBead; varying float vOn;
  void main() {
    float r = length( gl_PointCoord * 2.0 - 1.0 );
    if ( r > 1.0 ) discard;
    float bead = 1.0 - smoothstep( vBead * 0.75, vBead * 1.1, r );
    float round = exp( -5.5 * r * r ) * ( 1.0 - r * r );
    vec3 lit = mix( vInk, vec3( dot( vInk, vec3( 0.34 ) ) ) + vInk * 0.7, 0.45 ) * bead * 1.9 + vInk * round * uAir;
    gl_FragColor = vec4( lit * vOn + vInk * 0.42 * bead * ( 1.0 - uLamp ), bead * mix( 0.95, 0.6, uLamp ) * step( 0.002, dot( vInk, vec3( 1.0 ) ) ) );
    #include <colorspace_fragment>
  }`;

/** `town` is khoni.js's. */
export function buildNewYear({ town, materials, uniforms, far = 110 }) {
  const group = new THREE.Group(); group.name = 'new year'; group.visible = false;
  const lights = []; const wires = []; const roll = dice(2412);
  const { fir } = town.centre.park; const { x: X, z: Z, h: H } = fir; const grown = fir.tree?.() ?? null;

  /* ---- The fir ---- */
  const blocks = new Blocks(900); const pen = blocks.at(X, Z, 0.35).on('solid');
  if (!grown) { pen.of(1).drum(0, 0, 0, 0.17, 0.12, H * 0.3, '#5d4a3a', 6, false); SKIRTS.forEach(([y, r, tall], i) => pen.drum(0, H * y, 0, H * r, 0, H * tall, i % 2 ? '#3c6b47' : '#35613f', 11)); }
  // What it stands in: a box with a white lath round the top of it, and what has been put down by it.
  pen.made('painted'); pen.box(0, 0, 0, 1.3, 0.62, 1.3, '#a5382c', 'B').box(0, 0.54, 0, 1.38, 0.09, 1.38, '#f1ece0', 'B');
  for (const t of [0, 1, 2, 3]) { const side = pen.from(0, 0, (t * Math.PI) / 2); for (const u of [-0.42, 0, 0.42]) side.box(u, 0.06, 0.66, 0.08, 0.48, 0.02, '#f1ece0', 'B'); }
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU + roll.range(-0.2, 0.2); const q = roll.range(1.02, 1.3); const [w, h, d] = [roll.range(0.22, 0.42), roll.range(0.16, 0.36), roll.range(0.22, 0.36)]; const hex = BOX[i % 4]; const tie = i % 4 === 2 ? '#b8412f' : '#f1ece0';
    const one = pen.from(Math.sin(a) * q, Math.cos(a) * q, a + roll.range(-0.4, 0.4)); one.made('painted').box(0, 0, 0, w, h, d, hex, 'B').box(0, 0, 0, w + 0.008, h + 0.006, 0.05, tie, 'B').box(0, 0, 0, 0.05, h + 0.007, d + 0.008, tie, 'B');
  }
  // Glass balls on it, and the star.
  pen.made('plain');
  const turns = 7.5; const [low, top] = grown ? [0.2, 0.95] : [0.14, 0.95];
  for (let i = 0; i < 46; i += 1) { const f = low + (top - low - 0.06) * (i / 46) ** 0.92; const a = i * 2.39996; const q = reach(H, f, !!grown) * 0.93; pen.ball(Math.cos(a) * q, f * H - 0.12, Math.sin(a) * q, 0.085, 0.085, 0.085, [RED, GOLD, '#dfe6ee', '#c03a6a'][i % 4]); }
  const N = 176; const [s0, c0] = [Math.sin(0.35), Math.cos(0.35)];
  for (let i = 0; i < N; i += 1) {
    // As many to a metre at the top as at the bottom.
    const f = low + (top - low) * (1 - Math.sqrt(1 - (i / N) * 0.985)); const a = (1 - Math.sqrt(1 - (i / N) * 0.985)) * turns * TAU; const q = reach(H, f, !!grown) * 1.02 + 0.03; const [u, w] = [Math.cos(a) * q, Math.sin(a) * q];
    lights.push({ at: [X + u * c0 + w * s0, f * H, Z - u * s0 + w * c0], hex: MIXED[i % MIXED.length], size: 0.045, beat: 0.4, when: (i % 4) * 1.57 });
  }
  for (const turn of [0, Math.PI / 2]) {
    const one = pen.from(0, 0, turn, H * 0.985); one.of(KIND.lamp());
    const tip = (k) => { const a = (k / 10) * TAU; const q = k % 2 ? 0.15 : 0.36; return [Math.sin(a) * q, 0.3 + Math.cos(a) * q, 0]; };
    for (let k = 0; k < 10; k += 1) for (const e of [1, -1]) { const [a, b] = e > 0 ? [tip((k + 1) % 10), tip(k)] : [tip(k), tip((k + 1) % 10)]; one.tri([0, 0.3, e * 0.07], a, b, GOLD); }
    one.of(1);
  }
  lights.push({ at: [X, H * 0.985 + 0.3, Z], hex: GOLD, size: 0.17, beat: 0.12, when: 0 });
  const stands = blocks.build({ solid: materials.near }); stands.children.forEach((m) => { m.castShadow = m.receiveShadow = true; }); group.add(stands);

  /* ---- Over the main road ---- */
  const posts = town.centre.lamps.filter((l) => l.post); let hung = 0;
  posts.forEach((l, i) => {
    const { x, z, yaw, street } = l.post; const arm = [x + Math.sin(yaw) * 0.8, z + Math.cos(yaw) * 0.8];
    star(lights, [arm[0], l.y - 0.5, arm[1]], 0.4, yaw - Math.PI / 2, i % 2 ? WARM : '#dfe9ff', 2);
    const next = posts[i + 1]; if (!next || Math.hypot(next.x - l.x, next.z - l.z) > 34) return;
    // From the one stretch of it to the next as well, where there is nothing between them but the road.
    if (next.post.street !== street && [1, 2, 3, 4, 5, 6, 7].some((k) => !town.streets.onRoad(l.x + ((next.x - l.x) * k) / 8, l.z + ((next.z - l.z) * k) / 8, 1.5))) return;
    string(lights, wires, [l.x, l.y - 0.05, l.z], [next.x, next.y - 0.05, next.z], 0.55, 0.85, MIXED, { from: i * 3 }); hung += 1;
  });
  /* ---- And at home ---- */
  let eaves = 0;
  (town.homes ?? []).forEach((h, i) => { if (!h.drop || i % 3) return; const [x, y, z] = h.drop; star(lights, [x, y - 0.42, z], 0.26, Math.atan2(h.gate.x - x, h.gate.z - z), [WARM, '#dfe9ff', RED][(i / 3) % 3], 1, 0.03); wires.push(x, y, z, x, y - 0.16, z); eaves += 1; });
  const theirs = lights.length; const theirWires = wires.length / 3;
  /* Her own string: under the eaves in front, from one corner to the other, and along the
     rail of the balcony. */
  {
    const { w, d, low: up, high } = PLAN.house; const [mu, mv] = HOUSE.mid; const at = (u, v, y) => { const [x, z] = houseToTown(u, v); return [x, y, z]; };
    const [l, r, v, y] = [mu - w / 2 - 0.45, mu + w / 2 + 0.45, mv + d / 2 + 0.5, up + high + 0.02];
    for (let k = 0; k < 4; k += 1) string(lights, wires, at(l + ((r - l) * k) / 4, v, y), at(l + ((r - l) * (k + 1)) / 4, v, y), 0.12, 0.3, MIXED, { from: k * 2 });
    const [a, b, , f] = HOUSE.landings.front; const rail = up + 1.02; const { u: su, w: sw } = HOUSE.stairs.front;
    for (const [p, q] of [[a + 0.03, su - sw / 2], [su + sw / 2, b - 0.03]]) if (q - p > 0.4) string(lights, wires, at(p, f - 0.03, rail), at(q, f - 0.03, rail), 0.08, 0.26, [WARM, GOLD], {});
  }

  const geo = new THREE.BufferGeometry(); const ink = new THREE.Color(); const [pos, inks, what] = [[], [], []];
  for (const b of lights) { ink.set(b.hex); pos.push(...b.at); inks.push(ink.r, ink.g, ink.b); what.push(b.size, b.beat, b.when); }
  for (const [name, list] of [['position', pos], ['ink', inks], ['what', what]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  const high = { value: 900 };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    name: 'new-year-lights', vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false, fog: false,
    uniforms: { uHigh: high, uTime: uniforms.uTime, uLamp: uniforms.uLamp, uFar: { value: far }, uAir: { value: grown ? 0.42 : 0.2 } },
    // What is glass hides what is behind it, and what is light is added to it.
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  const size = new THREE.Vector2();
  points.onBeforeRender = (renderer) => { high.value = renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(size).y; };
  points.frustumCulled = false; points.renderOrder = 3; points.name = 'new year lights'; group.add(points);
  const thread = new THREE.BufferGeometry(); thread.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  const lines = new THREE.LineSegments(thread, new THREE.LineBasicMaterial({ color: '#23301f', fog: true })); lines.frustumCulled = false; lines.name = 'new year strings'; group.add(lines);

  /* What it all throws on the ground round the fir. */
  const pool = new THREE.Mesh(new THREE.CircleGeometry(6.2, 28).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    name: 'new-year-pool', transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    uniforms: { uLamp: uniforms.uLamp, uTime: uniforms.uTime },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `uniform float uLamp; uniform float uTime; varying vec2 vAt;
      void main() { float r = length( vAt ); float s = pow( max( 0.0, 1.0 - r ), 1.7 ); vec3 c = vec3( 0.46, 0.25, 0.1 ) + 0.05 * sin( uTime * 1.9 + vec3( 0.0, 1.57, 3.1 ) );
        gl_FragColor = vec4( c * s * 0.55 * uLamp, 1.0 );
        #include <colorspace_fragment>
      }`,
  }));
  pool.position.set(X, 0.075, Z); pool.name = 'new year pool'; group.add(pool);

  /* What goes into the houses, stood out in front of Eldar's table. */
  const shop = town.centre.stalls.find((s) => s.id === 'm-nuts'); let rack = null; const sold = [];
  if (shop) {
    const [s, c] = [Math.sin(shop.yaw), Math.cos(shop.yaw)];
    for (const [u, v, k] of [[-1.35, 0.5, 1], [-1.62, 0.95, 0.72], [-1.2, 1.1, 0.55], [1.35, 0.5, 0.92], [1.6, 0.98, 0.62], [1.22, 1.12, 0.5]]) { const [x, z] = [shop.x + u * c + v * s, shop.z - u * s + v * c]; if (!town.solids.hit(x, z, 0.16)) sold.push({ x, z, k }); }
    rack = new THREE.InstancedMesh(shaved(1.5, 7), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), Math.max(1, sold.length)); rack.count = sold.length; rack.name = 'chichilakis'; rack.castShadow = rack.receiveShadow = true;
    const [m, q, p, one, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
    sold.forEach(({ x, z, k }, i) => rack.setMatrixAt(i, m.compose(p.set(x, 0, z), q.setFromAxisAngle(up, i * 1.7), one.setScalar(k)))); rack.computeBoundingSphere(); group.add(rack);
  }
  group.traverse((o) => { if (o.material) o.material.toneMapped = false; });

  /* ---- There, or not ---- */
  let there = false; let solid = [];
  function put(on) {
    if (on === there) return; there = on; group.visible = on; if (grown) grown.reach = on ? 1e9 : 0;
    solid.forEach((s) => town.solids.drop(s)); solid = [];
    if (on) solid = [town.solids.post(X, Z, 1.25, H, 'fir'), ...sold.map(({ x, z, k }) => town.solids.post(x, z, 0.2 * k, 1.5 * k, 'chichilaki'))];
  }
  return {
    group,
    /** `holiday` is how many days it is since the last of December, or null when nothing is up; `hers` whether there is a string on her balcony. */
    update({ holiday, hers, her }) {
      put(holiday !== null && holiday !== undefined); if (!there) return;
      geo.setDrawRange(0, hers ? lights.length : theirs); thread.setDrawRange(0, hers ? wires.length / 3 : theirWires);
      if (rack) rack.visible = Math.hypot(her.x - shop.x, her.z - shop.z) < 45;
    },
    state: () => ({ there: group.visible, lights: geo.drawRange.count, hers: lights.length - theirs, strings: hung, stars: posts.length, eaves, fir: { x: X, z: Z, h: H, grown: !!grown, reach: grown?.reach ?? null }, sold: sold.length, own: lights.slice(theirs).map((l) => l.at) }),
    /** Where each of them is that is up. */
    lights: () => lights.slice(0, geo.drawRange.count).map((l) => l.at),
  };
}
