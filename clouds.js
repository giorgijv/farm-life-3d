/* clouds.js — clouds with an inside.
 *
 * A cloud is a lump of air that lets some light through, and what one looks like
 * is how much: white where the sun gets at it, grey where there is a kilometre of
 * it in the way, and burning at the edge when the sun is behind. That is worked
 * out here by going along the way one looks, in steps, and asking at each how much
 * cloud there is and how much sun has reached it.
 *
 * It is far too much to do for a whole sky in every picture, and clouds are in no
 * hurry. So the sky is kept as a picture of its own, all the way round, and done
 * again a strip at a time: when the last strip is finished the old sky fades into
 * the new one, and the next is begun. What is kept is how much sun and how much
 * sky each part of it catches, not what colour that is, so an evening can go red
 * faster than the clouds are drawn.
 */
import * as THREE from 'three';

/* Looking up its place in the picture: all the way round, and up. Most of the
   rows are low down, which is where one looks. */
export const CLOUD_MAP = /* glsl */`
  uniform sampler2D cloudWas;
  uniform sampler2D cloudNow;
  uniform float cloudFade;
  vec4 cloudsAt( vec3 dir ) {
    float up = asin( clamp( dir.y, 0.0, 1.0 ) ) / 1.57079633;
    vec2 at = vec2( atan( dir.z, dir.x ) / 6.2831853 + 0.5, sqrt( up ) );
    // It was done with a little noise in it, dot by dot, which between four goes away.
    vec2 dot1 = 0.9 / vec2( textureSize( cloudNow, 0 ) );
    vec4 a = vec4( 0.0 ); vec4 b = vec4( 0.0 );
    for ( int k = 0; k < 4; k ++ ) {
      vec2 off = at + dot1 * ( vec2( k & 1, k >> 1 ) - 0.5 );
      a += textureLod( cloudWas, off, 0.0 ); b += textureLod( cloudNow, off, 0.0 );
    }
    vec4 c = mix( a, b, cloudFade ) * 0.25;
    return vec4( c.rg * c.rg * 4.0, c.ba );
  }
`;

/** The same questions as heavens.js's CLOUD_SHAPE answers, answered from that. */
export const CLOUD_HIDES = /* glsl */`
  ${CLOUD_MAP}
  float farmCloudHash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float farmCloudNoise( vec2 p ) {
    vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( farmCloudHash( i ), farmCloudHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( farmCloudHash( i + vec2( 0.0, 1.0 ) ), farmCloudHash( i + vec2( 1.0 ) ), f.x ), f.y );
  }
  vec2 farmCloudDrift() { return vec2( 0.0 ); }
  float farmCloudFbm( vec2 p ) { return 0.0; }
  float farmCloudAmount( float shape, vec3 dir ) { return cloudsAt( dir ).a; }
`;

const VERT = /* glsl */`
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

/* A box of random numbers whose far side joins its near side. Red: big soft lumps,
   billowing. Green: smaller, for what the wind has taken off the edges. Blue: where
   there is weather at all. Alpha: streaks. */
const NOISE = /* glsl */`
precision highp float;
in vec2 vUv;
uniform float layer;
out vec4 dots;
uvec3 mixed( uvec3 v ) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 rnd( vec3 p, float n, float s ) { return vec3( mixed( uvec3( mod( p, n ) + s * 37.0 ) ) ) / 4294967295.0; }
float puffs( vec3 p, float n, float s ) { // how near the middle of a puff
  p *= n; vec3 i = floor( p ); vec3 f = p - i; float near = 1.0;
  for ( int x = -1; x < 2; x ++ ) for ( int y = -1; y < 2; y ++ ) for ( int z = -1; z < 2; z ++ ) {
    vec3 o = vec3( x, y, z ); vec3 d = o + rnd( i + o, n, s ) - f; near = min( near, dot( d, d ) );
  }
  return 1.0 - sqrt( near );
}
float grad( vec3 p, float n, float s ) {
  p *= n; vec3 i = floor( p ); vec3 f = p - i; vec3 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ); float v = 0.0;
  for ( int k = 0; k < 8; k ++ ) {
    vec3 o = vec3( k & 1, ( k >> 1 ) & 1, k >> 2 );
    vec3 w = mix( 1.0 - u, u, o );
    v += w.x * w.y * w.z * dot( rnd( i + o, n, s ) * 2.0 - 1.0, f - o );
  }
  return v;
}
float field( vec3 p, float n, float s ) { return clamp( ( grad( p, n, s ) + grad( p, n * 2.0, s + 1.0 ) * 0.5 + grad( p, n * 4.0, s + 2.0 ) * 0.25 ) * 0.75 + 0.5, 0.0, 1.0 ); }
void main() {
  vec3 p = vec3( vUv, layer );
  float w1 = puffs( p, 4.0, 1.0 ) * 0.625 + puffs( p, 8.0, 2.0 ) * 0.25 + puffs( p, 16.0, 3.0 ) * 0.125;
  float w2 = puffs( p, 6.0, 4.0 ) * 0.625 + puffs( p, 12.0, 5.0 ) * 0.25 + puffs( p, 20.0, 6.0 ) * 0.125;
  float soft = field( p, 3.0, 7.0 );
  dots = vec4( clamp( ( soft - ( 1.0 - w1 ) * 0.62 ) / ( 1.0 - ( 1.0 - w1 ) * 0.62 ) + 0.18, 0.0, 1.0 ), w2, field( p, 4.0, 11.0 ), field( p, 5.0, 17.0 ) );
}`;

/* Kilometres, throughout: a cloud's flat bottom is a little over one of them up. */
const MARCH = ({ steps, light }) => /* glsl */`
precision highp float;
precision highp sampler3D;
in vec2 vUv;
uniform sampler3D noise;
uniform vec3 sunward;
uniform vec4 wind;  // how far it has all blown, and how long it has been changing
uniform float turn;
uniform vec4 cover; // how much of the sky, how thick, how far up the tops go, how much high thin stuff
out vec4 dots;
const float EARTH = 6371.0;
float reach( float up, float high ) { // how far along the way one looks is that high
  float b = EARTH * up; return sqrt( b * b + high * ( 2.0 * EARTH + high ) ) - b;
}
float much( vec3 p, float h, bool fine ) {
  float where = textureLod( noise, vec3( p.xz * 0.021, 0.37 + wind.w * 0.2 ), 0.0 ).b * 0.7 + textureLod( noise, vec3( p.zx * 0.057, 0.71 ), 0.0 ).b * 0.3;
  where = clamp( ( where - 0.80 + cover.x * 0.64 ) * 3.4, 0.0, 1.0 );
  // Flat underneath, and heaped above that as far as there is anything to heap.
  float heap = smoothstep( 0.0, 0.07, h ) * ( 1.0 - smoothstep( 0.18 + where * 0.4, 0.42 + where * 0.6, h ) );
  float lump = textureLod( noise, p * vec3( 0.17, 0.24, 0.17 ) + vec3( 0.0, wind.w, 0.0 ), 0.0 ).r;
  float d = lump * heap * 1.5 - 1.0 + where * 1.02;
  if ( d <= 0.0 ) return 0.0;
  if ( fine ) {
    float bits = textureLod( noise, p * 0.83 + vec3( 0.0, wind.w * 3.0, 0.0 ), 0.0 ).g;
    d -= ( 1.0 - bits ) * 0.5 * ( 1.0 - smoothstep( 0.0, 0.75, d ) );
    d -= ( 1.0 - textureLod( noise, p * 2.9, 0.0 ).g ) * 0.13;
  }
  return clamp( d * 2.2, 0.0, 1.0 );
}
float lobe( float c, float g ) { float k = 1.0 + g * g - 2.0 * g * c; return ( 1.0 - g * g ) / ( k * sqrt( k ) ); }
void main() {
  float up = vUv.y * vUv.y * 1.57079633;
  float round2 = ( vUv.x - 0.5 ) * 6.2831853;
  vec3 way = vec3( cos( round2 ) * cos( up ), sin( up ), sin( round2 ) * cos( up ) );
  float c = dot( way, sunward );
  float low = 1.15; float top = low + cover.z;
  float from = reach( way.y, low ); float to = min( reach( way.y, top ), from + 20.0 );
  // Straight on through it, and round about it.
  float phase = mix( lobe( c, 0.78 ), lobe( c, -0.2 ), 0.62 ); float phase2 = mix( lobe( c, 0.4 ), 1.0, 0.6 );
  float through = 1.0; vec2 got = vec2( 0.0 ); float how = 0.0; float weight = 0.0;
  if ( from < 95.0 ) {
    float each = ( to - from ) / ${steps.toFixed(1)};
    vec2 q4 = mod( floor( gl_FragCoord.xy ) + vec2( turn, 0.0 ), 2.0 );
    float t = from + each * ( q4.x * 0.5 + abs( q4.x - q4.y ) * 0.25 + 0.125 ); // four different starts to each square of four
    float toSun = max( sunward.y, 0.06 );
    for ( int i = 0; i < ${steps}; i ++, t += each ) {
      vec3 p = way * t; float high = p.y + t * t / ( 2.0 * EARTH ); // the ground curves away
      float h = ( high - low ) / cover.z;
      p.xz += wind.xy;
      float d = much( vec3( p.x, high, p.z ), h, true );
      if ( d < 0.004 ) continue;
      float past = 0.0; float hop = 0.09;
      vec3 q = vec3( p.x, high, p.z );
      for ( int k = 0; k < ${light}; k ++ ) {
        q += normalize( vec3( sunward.x, toSun, sunward.z ) ) * hop;
        past += much( q, ( q.y - low ) / cover.z, k < 2 ) * hop; hop *= 1.9;
      }
      float thick = cover.y * d; past *= cover.y;
      float gone = 1.0 - exp( - thick * each );
      // Light that has been turned about once, and light that has been turned about often.
      float sun = exp( - past ) * phase + exp( - past * 0.22 ) * 0.42 * phase2 + exp( - past * 0.05 ) * 0.1;
      sun *= 1.0 - 0.45 * exp( - d * 5.0 ) * ( 1.0 - max( c, 0.0 ) );
      got += through * gone * vec2( sun, mix( 0.42, 1.0, clamp( h * 1.4, 0.0, 1.0 ) ) );
      how += t * through * gone; weight += through * gone;
      through *= 1.0 - gone;
      if ( through < 0.02 ) break;
    }
  }
  // Lost in what air there is, a long way off.
  float edge = 1.0 - smoothstep( 55.0, 95.0, from );
  through = 1.0 - ( 1.0 - through ) * edge; got *= edge; how *= edge; weight *= edge;
  // And far above that, ice: drawn out by the wind up there, and hardly in the way at all.
  float far = reach( way.y, 9.0 ); vec2 at = way.xz * far * 0.012 + wind.xy * 0.02;
  float bend = textureLod( noise, vec3( at * 0.6, 0.2 ), 0.0 ).b - 0.5;
  float ice = textureLod( noise, vec3( at.x * 0.5 + bend * 0.35, at.y * 2.6 + bend * 0.8, 0.55 ), 0.0 ).a * 0.65 + textureLod( noise, vec3( at.x * 1.7, at.y * 8.0 + bend * 2.0, 0.15 ), 0.0 ).a * 0.35;
  ice = smoothstep( 0.52, 0.95, ice + ( textureLod( noise, vec3( at * 0.33, 0.9 ), 0.0 ).b - 0.5 ) * 0.7 ) * 0.5 * cover.w;
  got += through * ice * vec2( 0.55 + 0.3 * lobe( c, 0.7 ), 1.0 );
  how += 70.0 * through * ice; weight += through * ice;
  through *= 1.0 - ice;
  dots = vec4( sqrt( clamp( got / max( weight, 1e-3 ) * 0.25, 0.0, 1.0 ) ), clamp( how / max( weight, 1e-3 ) / 100.0, 0.0, 1.0 ), 1.0 - through );
}`;

/** `wide`, `high`: how many dots there are to the picture; `steps`: along each
    way one looks; `light`: and from each of those towards the sun; `strips`: how
    many pictures of the game one of the sky is spread over. */
export function buildClouds(renderer, { wide, high, steps, light, strips }) {
  const SIDE = 64;
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const sheet = new THREE.Mesh(tri);
  sheet.frustumCulled = false;
  const flat = new THREE.Camera();
  const made = (name, fragmentShader, uniforms) => new THREE.RawShaderMaterial({
    name, glslVersion: THREE.GLSL3, vertexShader: VERT.replace('out vec2', 'in vec3 position;\nout vec2'), fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  });
  const box = new THREE.WebGL3DRenderTarget(SIDE, SIDE, SIDE, { depthBuffer: false });
  Object.assign(box.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, name: 'cloud-noise' });
  const noise = made('cloud-noise', NOISE, { layer: { value: 0 } });
  const u = {
    noise: { value: box.texture }, sunward: { value: new THREE.Vector3(0, 1, 0) },
    turn: { value: 0 }, wind: { value: new THREE.Vector4() }, cover: { value: new THREE.Vector4(0.45, 7, 1.6, 0.7) },
  };
  const march = made('clouds', MARCH({ steps, light }), u);
  const skies = Array.from({ length: 3 }, (_, i) => {
    const t = new THREE.WebGLRenderTarget(wide, high, { depthBuffer: false });
    Object.assign(t.texture, { wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, name: `sky-${i}` });
    return t;
  });
  const uniforms = { cloudWas: { value: skies[0].texture }, cloudNow: { value: skies[1].texture }, cloudFade: { value: 1 } };

  function draw(material, target, layer = 0) {
    const [was, xr, auto] = [renderer.getRenderTarget(), renderer.shadowMap.autoUpdate, renderer.autoClear];
    const due = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
    renderer.autoClear = false;
    sheet.material = material;
    renderer.setRenderTarget(target, layer);
    renderer.render(sheet, flat);
    renderer.setRenderTarget(was);
    renderer.autoClear = auto;
    renderer.shadowMap.autoUpdate = xr;
    renderer.shadowMap.needsUpdate = due;
  }

  /* Asked for now, while there is a town to be built that takes a second or
     two: the bigger of them is the slowest there is to make ready. */
  for (const [material, target] of [[noise, box], [march, skies[0]]]) {
    const was = renderer.getRenderTarget();
    sheet.material = material;
    renderer.setRenderTarget(target);
    renderer.compile(sheet, flat);
    renderer.setRenderTarget(was);
  }

  let mixed = false; // whether there is anything in the box
  let strip = 0; // the next one to do, of the sky after next
  let cycles = 0;
  const told = { time: null, cover: null, sun: new THREE.Vector3(), begun: null };
  function stripes(from, to) {
    const t = skies[2];
    const [a, b] = [from, to].map((v) => Math.round((v / strips) * high));
    t.scissorTest = true;
    t.scissor.set(0, a, wide, b - a);
    draw(march, t);
  }
  function begin({ time, sun, cover, rain }) {
    u.sunward.value.copy(sun);
    // About ten metres a second, by the game's own clock.
    u.wind.value.set(time * 0.0126, time * 0.0057, 0, time * 0.00021);
    u.cover.value.set(cover, 6.5 + rain * 9, 1.7 + rain * 1.2, Math.max(0, 0.85 - rain));
    u.turn.value = 1 - u.turn.value;
    Object.assign(told, { time, cover });
    told.sun.copy(sun);
  }
  function turn() {
    skies.push(skies.shift()); // the oldest is next to be drawn over
    uniforms.cloudWas.value = skies[0].texture;
    uniforms.cloudNow.value = skies[1].texture;
    cycles += 1;
  }

  /** Before each picture. `time`: the game's, in seconds; `sun`: the way to it;
      `cover`: 0 to 1; `rain`: 0 to 1. */
  function update(now) {
    if (!mixed) {
      mixed = true;
      for (let k = 0; k < SIDE; k += 1) { noise.uniforms.layer.value = (k + 0.5) / SIDE; draw(noise, box, k); }
      told.time = null;
    }
    /* A clock that has been put forward, or a sky nobody has seen yet: all of it,
       now, and no fading. */
    if (told.time === null || Math.abs(now.time - told.time) > 90 || told.sun.dot(now.sun) < 0.995 || Math.abs(told.cover - now.cover) > 0.2) {
      begin(now);
      stripes(0, strips);
      turn();
      uniforms.cloudWas.value = uniforms.cloudNow.value;
      uniforms.cloudFade.value = 1;
      strip = 0;
      return;
    }
    if (strip === 0) begin(now);
    stripes(strip, strip + 1);
    strip += 1;
    uniforms.cloudFade.value = Math.min(1, strip / strips);
    if (strip >= strips) { strip = 0; turn(); uniforms.cloudFade.value = 0; }
  }

  return {
    uniforms, update,
    /** The card has been taken away and given back, and has nothing on it. */
    again() { mixed = false; },
    state: () => ({ wide, high, cycles, strip, fade: uniforms.cloudFade.value, cover: told.cover, bytes: wide * high * 4 * 3 + SIDE ** 3 * 4 }),
    /** For a test: what there is of it along a row, from 0 at the horizon to 1 overhead. */
    row(at) {
      const dots = new Uint8Array(wide * 4);
      renderer.readRenderTargetPixels(skies[1], 0, Math.min(high - 1, Math.floor(at * high)), wide, 1, dots);
      return dots;
    },
  };
}
