/* fireworks.js — what goes up at New Year: the town's own, over the park at midnight, one
 * here and there out of somebody's yard the whole evening before, and hers.
 *
 * A rocket is settled the moment that it is lit: where it will burst, and where each spark
 * of it is at any time after that, which is only a sum (it is thrown, the air holds it back,
 * and it falls). So all of them are written down once, and the graphics card does the sum;
 * nothing here moves them. Each star is followed by a few fainter ones on the same way a
 * little later, and that is its tail.
 *
 * It is seen before it is heard: a third of a second for every hundred metres.
 */
import * as THREE from 'three';

const MOST = 9000; const G = 5.2; const SOUND = 340;
const INKS = { red: '#ff3b2a', green: '#42e66a', blue: '#5b86ff', gold: '#ffb84a', white: '#fff1d6', violet: '#c86bff', orange: '#ff8324' };
/* What each sort is: how many stars, how fast they start, how the air holds them (the less,
   the further), how long they last, how many follow each, and how far behind. */
export const SORTS = {
  peony: { n: 130, v: 21, hold: 1.55, life: 1.9, tail: 3, after: 0.045, inks: [['red', 'gold'], ['green', 'white'], ['blue', 'white'], ['violet', 'gold'], ['orange', 'green']], heart: 34 },
  willow: { n: 84, v: 12, hold: 0.85, life: 3.3, tail: 7, after: 0.075, inks: [['gold', 'gold'], ['orange', 'gold']] },
  ring: { n: 60, v: 19, hold: 1.5, life: 1.8, tail: 2, after: 0.05, inks: [['blue', 'gold'], ['green', 'red'], ['violet', 'white']], heart: 40, flat: true },
  palm: { n: 11, v: 19, hold: 1.1, life: 2.5, tail: 16, after: 0.035, inks: [['orange', 'gold'], ['green', 'gold']] },
  crackle: { n: 150, v: 18, hold: 1.7, life: 2.3, tail: 1, after: 0, inks: [['gold', 'white'], ['white', 'white']], crackles: true },
};

const VERT = /* glsl */`
  attribute vec3 way; attribute vec3 ink;
  attribute vec4 when; // lit at, lasts, how the air holds it, how large; less than nought: it crackles
  uniform float uNow; uniform float uHigh; uniform float uFar;
  varying vec3 vInk;
  void main() {
    float t = uNow - when.x; float f = t / when.y; vInk = vec3( 0.0 );
    gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); gl_PointSize = 1.0;
    if ( f > 0.0 && f < 1.0 ) {
      float held = ( 1.0 - exp( - when.z * t ) ) / when.z;
      vec3 at = position + way * held; at.y -= ${G.toFixed(1)} / when.z * ( t - held );
      vec4 p = modelViewMatrix * vec4( at, 1.0 ); float off = length( p.xyz );
      // Further off than there is anything to see it is drawn as far as that, and as small as it would be.
      float near = min( 1.0, uFar * 0.92 / off ); p.xyz *= near;
      gl_Position = projectionMatrix * p;
      float size = abs( when.w ); float bright = 1.0 - smoothstep( 0.3, 1.0, f );
      if ( when.w < 0.0 ) { float beat = fract( sin( dot( way, vec3( 12.99, 78.23, 37.72 ) ) + floor( uNow * 17.0 ) ) * 43758.5 ); bright *= f < 0.3 ? 0.5 : step( 0.62, beat ) * 2.2; }
      float dots = 2.0 * size * near * uHigh * projectionMatrix[ 1 ][ 1 ] * 0.5 / max( 0.1, - p.z );
      float least = max( 3.5, uHigh / 170.0 ); // smaller than that there is nothing of it between the dots of the screen
      gl_PointSize = clamp( dots, least, 140.0 );
      // White while it is hottest, and then whatever there is in it.
      vInk = mix( ink, vec3( 1.0, 0.93, 0.8 ), 1.0 - smoothstep( 0.02, 0.11, f ) ) * bright * min( 1.0, 0.45 + 0.55 * dots / gl_PointSize );
    }
  }`;
const FRAG = /* glsl */`
  varying vec3 vInk;
  void main() {
    float r = length( gl_PointCoord * 2.0 - 1.0 ); if ( r > 1.0 ) discard;
    gl_FragColor = vec4( vInk * ( 1.1 * ( 1.0 - smoothstep( 0.2, 0.55, r ) ) + 0.5 * exp( -3.0 * r * r ) * ( 1.0 - r * r ) ), 1.0 );
    #include <colorspace_fragment>
  }`;

/** `call` is for what is to be heard: what, where, how loud, and how soon. */
export function buildFireworks({ far = 110, call = () => {}, random = Math.random }) {
  const range = (a, b) => a + (b - a) * random(); const pick = (l) => l[Math.floor(random() * l.length)];
  const geo = new THREE.BufferGeometry(); const lists = {};
  for (const [name, n] of [['position', 3], ['way', 3], ['ink', 3], ['when', 4]]) { const a = new THREE.BufferAttribute(new Float32Array(MOST * n), n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); lists[name] = a; }
  lists.when.array.fill(-1e3);
  const u = { uNow: { value: 0 }, uHigh: { value: 900 }, uFar: { value: far } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ name: 'fireworks', vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false; points.renderOrder = 4; points.visible = false; points.name = 'fireworks'; const size = new THREE.Vector2(); let drawn = 0;
  points.onBeforeRender = (renderer) => { drawn += 1; u.uHigh.value = renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(size).y; };

  let now = 0; let next = 0; let fresh = 0; // and how many of the last ones the card has not been told of yet
  lists.when.onUpload(() => { fresh = 0; });
  let lastOut = -1; const up = []; const c = new THREE.Color(); const told = { lit: 0, burst: 0, heard: 0, sorts: {} };
  function put(x, y, z, vx, vy, vz, hex, k, at, life, hold, large) {
    const i = next; next = (next + 1) % MOST; c.set(hex);
    lists.position.setXYZ(i, x, y, z); lists.way.setXYZ(i, vx, vy, vz); lists.ink.setXYZ(i, c.r * k, c.g * k, c.b * k); lists.when.setXYZW(i, at, life, hold, large); if (fresh < MOST) fresh += 1; if (at + life > lastOut) lastOut = at + life;
  }
  /** Lights one: where it stands, how high it goes, and which of SORTS it is. It says where and when it bursts. */
  function light({ x, y = 0.3, z, high = range(26, 38), sort = pick(Object.keys(SORTS)), lean = [range(-2, 2), range(-2, 2)], fuse = 0, large = 1 }) {
    const s = SORTS[sort]; const rise = 0.9 + high * 0.022; const t0 = now + fuse; const hold = 0.9;
    // It is going fastest as it leaves, and has all but stopped by the time that it bursts.
    const held = (1 - Math.exp(-hold * rise)) / hold; const speed = (high + (G / hold) * (rise - held)) / held; const [vx, vz] = [lean[0] / held, lean[1] / held];
    put(x, y, z, vx, speed, vz, INKS.gold, 1, t0, rise, hold, 0.34);
    for (let i = 0; i < 46; i += 1) {
      const t = (i / 46) ** 1.3 * rise; const h = (1 - Math.exp(-hold * t)) / hold; put(x + vx * h, y + speed * h - (G / hold) * (t - h), z + vz * h, range(-0.5, 0.5), range(-1.6, -0.2), range(-0.5, 0.5), i % 3 ? INKS.orange : INKS.gold, 0.6, t0 + t, range(0.35, 0.8), 1.4, 0.07);
    }
    const [X, Y, Z] = [x + lean[0], y + high, z + lean[1]]; const at = t0 + rise; const [one, two] = pick(s.inks).map((k) => INKS[k]);
    const [ta, tb] = [range(0, 6.28), range(0.2, 1.1)]; // how a ring lies
    const many = Math.round(s.n * (large < 1 ? 0.55 : 1));
    for (let i = 0; i < many; i += 1) {
      const b = Math.acos(1 - (2 * (i + 0.5)) / many); const a = i * 2.39996; let d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
      if (s.flat) { const q = (i / many) * Math.PI * 2; const [p, r] = [Math.cos(q), Math.sin(q)]; d = [p * Math.cos(ta) - r * Math.sin(tb) * Math.sin(ta), r * Math.cos(tb), p * Math.sin(ta) + r * Math.sin(tb) * Math.cos(ta)]; }
      if (sort === 'palm') { const q = (i / many) * Math.PI * 2; d = [Math.cos(q) * 0.72, 0.62 + 0.2 * (i % 2), Math.sin(q) * 0.72]; }
      const v = s.v * Math.sqrt(large) * (s.flat ? 1 : range(0.9, 1.06)); const life = s.life * range(0.82, 1.08);
      for (let k = 0; k <= s.tail; k += 1) put(X, Y, Z, d[0] * v, d[1] * v, d[2] * v, k && sort !== 'willow' ? two : one, k ? 0.5 * (1 - k / (s.tail + 1)) : 1, at + k * s.after, life, s.hold, (s.crackles ? -1 : 1) * (k ? 0.22 : 0.42) * (0.6 + 0.4 * large));
    }
    for (let i = 0; i < (s.heart ?? 0); i += 1) { const b = Math.acos(1 - (2 * (i + 0.5)) / s.heart); const a = i * 2.39996 + 1; const v = s.v * 0.42; put(X, Y, Z, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v, two, 0.9, at, s.life * 0.8, s.hold, 0.34); }
    put(X, Y, Z, 0, 0, 0, INKS.white, 0.8, at, 0.3, 1, 4.5 * large); // and for a moment there is a light in the middle of it all
    up.push({ x: X, y: Y, z: Z, at, ink: one, sort, large, from: { x, z }, t0, went: false, out: false }); told.lit += 1; told.sorts[sort] = (told.sorts[sort] ?? 0) + 1; points.visible = true;
    return { x: X, y: Y, z: Z, in: fuse + rise };
  }
  /** What comes off a match that is burning down, at that place. */
  function spit(x, y, z) { put(x, y, z, range(-0.9, 0.9), range(0.3, 1.9), range(-0.9, 0.9), random() < 0.5 ? INKS.gold : INKS.white, 0.8, now, range(0.18, 0.42), 2.4, 0.04); points.visible = true; }
  const flash = { much: 0, ink: new THREE.Color() }; let shone = -9;
  return {
    mesh: points, light, spit,
    /* What there is to see of it on whatever it shines on: how much, and what colour. Never
       oftener than twice in a second, however many there are: more than that is bad for some people. */
    flash,
    step(dt, her) {
      now += dt; u.uNow.value = now; flash.much = 0;
      if (fresh) for (const a of Object.values(lists)) {
        a.clearUpdateRanges(); const first = (next - fresh + MOST) % MOST; const one = Math.min(fresh, MOST - first);
        if (fresh < MOST) { a.addUpdateRange(first * a.itemSize, one * a.itemSize); if (fresh > one) a.addUpdateRange(0, (fresh - one) * a.itemSize); } a.needsUpdate = true;
      }
      for (const r of up) {
        const off = Math.hypot(r.x - her.x, r.y, r.z - her.z);
        if (!r.went && now >= r.t0) { r.went = true; call('whoosh', r.from, r.large, off / SOUND); }
        if (!r.out && now >= r.at) { r.out = true; told.burst += 1; if (now - shone > 0.5) { shone = now; r.shines = true; } told.last = { sort: r.sort, off, x: r.x, y: r.y, z: r.z, heardIn: off / SOUND }; call(SORTS[r.sort].crackles ? 'crackle' : 'boom', r, r.large, off / SOUND); told.heard += 1; }
        const t = now - r.at; if (r.shines && t > 0 && t < 1.6) { const much = r.large * (t < 0.06 ? t / 0.06 : Math.exp(-(t - 0.06) * 3.2)) / (1 + (off / 70) ** 2); if (much > flash.much) { flash.much = much; flash.ink.set(r.ink); } }
      }
      while (up.length && now > up[0].at + 5) up.shift();
      if (now > lastOut) points.visible = false;
    },
    state: () => ({ now, up: up.length, seen: points.visible, drawn, flash: flash.much, ...JSON.parse(JSON.stringify(told)) }),
  };
}
