/* rain.js — rain and snow coming down, and what is out in it getting wet.
 *
 * A drop is a line of light a few hands long, and there are some thousands of them
 * in a box that goes about with the camera. Where each is comes from its own
 * number and the time, in the card, and nothing is sent there from one picture to
 * the next.
 *
 * What makes it rain and not a pattern on the glass is that it stops at a roof. The
 * town is looked at once from straight above, and how high the top of everything is
 * is written down. A drop below that is not there, the ground below that is dry,
 * and so is the wall under the eaves. Snow asks the same.
 */
import * as THREE from 'three';
import { lampPars, LAMP_WASH } from './lamps.js';

/** For anything that wants to know how wet it is: `wetHow` is how wet, how hard it
    is raining, the time, and whether it is snow. */
export const WET_PARS = /* glsl */`
#ifndef WET
#define WET
uniform vec4 wetHow;
uniform highp sampler2D roofMap;
uniform vec4 roofAt; // a corner of it, and one over how big it is
float roofOver( vec3 p ) { // the height of whatever is over that spot
  vec2 at = ( p.xz - roofAt.xy ) * roofAt.zw;
  return any( greaterThan( abs( at - 0.5 ), vec2( 0.5 ) ) ) ? -100.0 : textureLod( roofMap, at, 0.0 ).x;
}
/* Whether there is one is asked of each of the four squares of the map round about,
   and the answers averaged. The height between a roof and a yard is the height of
   nothing at all. */
float outOfDoors( vec3 p ) {
  vec2 at = ( p.xz - roofAt.xy ) * roofAt.zw;
  if ( any( greaterThan( abs( at - 0.5 ), vec2( 0.498 ) ) ) ) return 1.0;
  ivec2 size = textureSize( roofMap, 0 );
  vec2 q = at * vec2( size ) - 0.5; ivec2 i = ivec2( floor( q ) ); vec2 f = smoothstep( 0.0, 1.0, fract( q ) );
  vec4 h = vec4( texelFetch( roofMap, i, 0 ).x, texelFetch( roofMap, i + ivec2( 1, 0 ), 0 ).x, texelFetch( roofMap, i + ivec2( 0, 1 ), 0 ).x, texelFetch( roofMap, i + ivec2( 1 ), 0 ).x );
  h = 1.0 - smoothstep( vec4( 0.35 ), vec4( 0.8 ), h - p.y );
  return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y );
}
float wetHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
/* Rings going out from where a drop has just gone in: which way the water leans. */
vec2 wetRings( vec2 p, float t, float hard ) {
  vec2 sum = vec2( 0.0 );
  for ( float k = 0.0; k < 2.0; k ++ ) {
    vec2 q = p * ( 3.1 + k * 1.7 ) + k * 7.3; vec2 cell = floor( q );
    float own = wetHash( cell + k * 19.0 ); float at = t * 1.7 + own; float life = fract( at );
    if ( wetHash( cell + floor( at ) * 3.7 ) > 0.25 + 0.7 * hard ) continue;
    vec2 mid = 0.3 + 0.4 * vec2( wetHash( cell + floor( at ) ), wetHash( cell.yx + floor( at ) + 5.0 ) );
    vec2 d = fract( q ) - mid; float r = length( d ); float w = r - life * 0.42;
    sum += d / max( r, 0.01 ) * sin( clamp( w * 34.0, -6.283, 6.283 ) ) * exp( - w * w * 420.0 ) * ( 1.0 - life );
  }
  return sum;
}
#endif
`;

const shared = (v) => { v.clone = () => v; return v; };
/** One of each of the numbers above, for every material to hold. */
export function wetness() {
  const none = shared(new THREE.DataTexture(new Float32Array([-100, 0, 0, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType));
  none.needsUpdate = true;
  return { wetHow: { value: shared(new THREE.Vector4()) }, roofMap: { value: none }, roofAt: { value: shared(new THREE.Vector4(1e6, 1e6, 1, 1)) } };
}

const FALL = (lamps) => /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
${WET_PARS}
${lampPars(lamps)}
attribute vec4 own;
uniform vec3 blown;
uniform vec3 fog_;
uniform vec4 airHaze;
uniform float much;
// As everything else in the picture has it: see airSqueeze in daylight.js.
vec3 written( vec3 c ) { return c / ( 1.0 + airHaze.w * max( c.r, max( c.g, c.b ) ) ); }
varying vec2 vAt;
varying vec3 vLight;
varying float vSeen;
${LAMP_WASH}
void main() {
  vAt = position.xy;
  bool snow = wetHow.w > 0.5;
  vec3 box = vec3( 22.0, 13.0, 22.0 );
  float t = wetHow.z;
  vec3 go = snow ? vec3( blown.x * 0.35, - 0.85 - own.w * 0.5, blown.z * 0.35 ) : vec3( blown.x, - 8.5 - own.w * 2.0, blown.z );
  vec3 p = own.xyz * box + go * t;
  if ( snow ) p.xz += vec2( sin( t * ( 0.7 + own.w ) + own.x * 40.0 ), cos( t * ( 0.6 + own.x ) + own.z * 40.0 ) ) * 0.35;
  vec3 low = cameraPosition - box * vec3( 0.5, 0.45, 0.5 );
  p = low + mod( p - low, box );
  vec3 to = p - cameraPosition; float far = length( to );
  vSeen = step( own.w, much ) * smoothstep( 0.35, 1.0, far ) * ( 1.0 - smoothstep( 8.0, 11.0, far ) );
  vSeen *= step( roofOver( p ), p.y );
  vec3 along = snow ? vec3( 0.0, 1.0, 0.0 ) : normalize( go );
  vec3 side = normalize( cross( along, to ) );
  if ( snow ) along = normalize( cross( to, side ) );
  // Never thinner than a dot, only fainter.
  float thin = snow ? 0.018 + 0.022 * own.x : 0.0035; float least = far * ( snow ? 0.0019 : 0.0011 );
  float w = max( thin, least ); vSeen *= snow ? min( 1.0, thin / least * 1.3 ) : mix( 0.55, 1.0, thin / w );
  p += side * position.x * w + along * position.y * ( snow ? w : 0.19 + 0.1 * own.x );
  vLight = written( fog_ + min( lampWash( p ), 12.0 ) * ( snow ? 0.22 : 0.075 ) );
  gl_Position = vSeen > 0.0 ? projectionMatrix * viewMatrix * vec4( p, 1.0 ) : vec4( 0.0, 0.0, 2.0, 1.0 );
}`;
const FALL_FRAG = /* glsl */`
precision highp float;
uniform vec4 wetHow;
varying vec2 vAt;
varying vec3 vLight;
varying float vSeen;
void main() {
  // Thinner than a dot, it is asked about from beside itself.
  vec2 at = clamp( vAt, -1.0, 1.0 );
  float a = wetHow.w > 0.5 ? ( 1.0 - smoothstep( 0.25, 1.0, length( at ) ) ) * 0.85 : ( 1.0 - at.x * at.x * 0.8 ) * ( 1.0 - smoothstep( 0.1, 1.0, abs( at.y ) ) ) * 0.34;
  gl_FragColor = vec4( vLight, a * vSeen );
}`;

/* What it does when it gets there: up, out, and gone, in a tenth of a second or two. */
const SPLASH = (lamps) => FALL(lamps).slice(0, FALL(lamps).indexOf('void main() {')) + /* glsl */`
void main() {
  float beat = wetHow.z * ( 3.6 + own.w ) + own.x; float n = floor( beat ); float life = fract( beat );
  vec2 q = vec2( wetHash( own.xz * 91.0 + n * 1.31 ), wetHash( own.zx * 57.0 + n * 2.17 ) );
  vec2 low = cameraPosition.xz - 8.0;
  vec3 p = vec3( low + q * 16.0, 0.0 ).xzy;
  p.y = max( roofOver( p ), 0.03 );
  vec3 to = p - cameraPosition; float far = length( to );
  vSeen = step( own.w, much ) * ( 1.0 - life ) * ( 1.0 - smoothstep( 6.0, 8.0, far ) ) * step( p.y, cameraPosition.y ) * step( wetHow.w, 0.5 ) * step( 0.7, far );
  vec3 side = normalize( cross( vec3( 0.0, 1.0, 0.0 ), to ) );
  float size = ( 0.02 + 0.035 * own.y ) * ( 0.35 + life );
  vAt = position.xy;
  p += side * position.x * size * 1.2 + vec3( 0.0, ( position.y * 0.5 + 0.5 ) * size * 1.3, 0.0 );
  vLight = written( fog_ * 1.15 + min( lampWash( p ), 12.0 ) * 0.12 );
  gl_Position = vSeen > 0.0 ? projectionMatrix * viewMatrix * vec4( p, 1.0 ) : vec4( 0.0, 0.0, 2.0, 1.0 );
}`;
const SPLASH_FRAG = /* glsl */`
precision highp float;
varying vec2 vAt;
varying vec3 vLight;
varying float vSeen;
void main() {
  // A crown of it: two horns, seen from the side.
  vec2 at = clamp( vAt, -1.0, 1.0 );
  float y = at.y * 0.5 + 0.5; float horn = ( abs( at.x ) - 0.25 - 0.55 * y ) * 6.0; horn = exp( - horn * horn ) * ( 1.0 - y );
  gl_FragColor = vec4( vLight, clamp( horn * 0.8 + 0.5 * exp( - y * 9.0 ) * ( 1.0 - at.x * at.x ), 0.0, 1.0 ) * vSeen * 0.6 );
}`;

/** `drops` and `splashes`: how many at the most. `wet`: wetness(), as everything
    has it. `light`: the uniforms the light is in (daylight.js). */
export function buildRain({ drops, splashes, roofs }, { wet, light, lamps, air }) {
  const group = new THREE.Group();
  group.name = 'rain';
  const own = (n) => {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const seeds = new Float32Array(n * 4);
    // Spread by the golden ratio and its cousins, so that there are no clumps.
    for (let i = 0; i < n; i += 1) seeds.set([(i * 0.8191725134) % 1, (i * 0.6710436067) % 1, (i * 0.5497004779) % 1, (i * 0.6180339887) % 1], i * 4);
    geo.setAttribute('own', new THREE.InstancedBufferAttribute(seeds, 4));
    geo.instanceCount = n;
    return geo;
  };
  const uniforms = { ...light, ...wet, blown: { value: new THREE.Vector3() }, fog_: { value: new THREE.Vector3() }, much: { value: 0 } };
  const made = (name, vertexShader, fragmentShader, n) => {
    const m = new THREE.Mesh(own(n), new THREE.ShaderMaterial({ name, vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    m.name = name;
    m.frustumCulled = false;
    m.renderOrder = 6;
    group.add(m);
    return m;
  };
  const fall = made('rain-fall', FALL(lamps), FALL_FRAG, drops);
  const splash = made('rain-splash', SPLASH(lamps), SPLASH_FRAG, splashes);
  group.visible = false;

  /* The roofs, from above. */
  let kept = null;
  const heights = new THREE.ShaderMaterial({
    name: 'roofs', side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 color; varying float vY; varying float vKind; void main() { vec4 p = modelMatrix * vec4( position, 1.0 ); vY = p.y; vKind = color.a; gl_Position = projectionMatrix * viewMatrix * p; }',
    // What is leaves keeps some of it off, but not so that one would notice.
    fragmentShader: 'varying float vY; varying float vKind; void main() { if ( vKind > 0.45 && vKind < 0.945 ) discard; gl_FragColor = vec4( vY, 0.0, 0.0, 1.0 ); }',
  });
  /* A lamp on its post is over the pavement and no use to anybody in the rain. So
     nothing counts as a roof that is not more than a metre across: what is there
     is first narrowed by half that all round, and then let out again. */
  const HALF = 0.55; // metres
  const sieve = new THREE.ShaderMaterial({
    name: 'roofs-sieve', depthTest: false, depthWrite: false,
    uniforms: { was: { value: null }, step1: { value: new THREE.Vector2() }, out_: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D was; uniform vec2 step1; uniform float out_;
      void main() {
        float h = texture2D( was, vUv ).x;
        for ( float y = -3.0; y < 3.5; y ++ ) for ( float x = -3.0; x < 3.5; x ++ ) {
          if ( x * x + y * y > 12.0 ) continue;
          float v = texture2D( was, vUv + vec2( x, y ) * step1 ).x;
          h = out_ > 0.5 ? max( h, v ) : min( h, v );
        }
        gl_FragColor = vec4( h, 0.0, 0.0, 1.0 );
      }`,
  });
  const screen = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sieve);
  quad.frustumCulled = false;
  screen.add(quad);
  const flatOn = new THREE.Camera();

  const ROUND = 130; // metres each way
  let mid = null;
  /** Looks at `thing` from above: at as much of it as there is round `at`. */
  function look(renderer, thing, at) {
    mid = { x: at.x, z: at.z };
    const [minX, maxX, minZ, maxZ] = [at.x - ROUND, at.x + ROUND, at.z - ROUND, at.z + ROUND];
    const [w, d] = [maxX - minX, maxZ - minZ];
    kept ??= new THREE.WebGLRenderTarget(roofs, Math.round((roofs * d) / w), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    shared(kept.texture);
    const above = new THREE.OrthographicCamera(-w / 2, w / 2, d / 2, -d / 2, 1, 120);
    above.position.set((minX + maxX) / 2, 100, (minZ + maxZ) / 2);
    above.up.set(0, 0, -1);
    above.lookAt(above.position.x, 0, above.position.z);
    const flat = new THREE.Scene();
    flat.overrideMaterial = heights;
    const home = thing.parent;
    const shown = [];
    thing.traverse((o) => { if (!o.visible) { o.visible = true; shown.push(o); } });
    flat.add(thing);
    const [was, auto, xr, due, alpha] = [renderer.getRenderTarget(), renderer.autoClear, renderer.shadowMap.autoUpdate, renderer.shadowMap.needsUpdate, renderer.getClearAlpha()];
    const old = renderer.getClearColor(new THREE.Color());
    renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(kept);
    renderer.render(flat, above);
    const spare = new THREE.WebGLRenderTarget(kept.width, kept.height, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    sieve.uniforms.step1.value.set(HALF / 3 / w, HALF / 3 / d);
    for (const [from, to, out] of [[kept, spare, 0], [spare, kept, 1]]) {
      sieve.uniforms.was.value = from.texture;
      sieve.uniforms.out_.value = out;
      renderer.setRenderTarget(to);
      renderer.render(screen, flatOn);
    }
    renderer.setRenderTarget(was);
    renderer.setClearColor(old, alpha);
    renderer.autoClear = auto;
    renderer.shadowMap.autoUpdate = xr;
    renderer.shadowMap.needsUpdate = due;
    home?.add(thing);
    for (const o of shown) o.visible = false;
    spare.dispose();
    wet.roofMap.value = kept.texture;
    // North is up in it, so down the picture is on along z.
    wet.roofAt.value.set(minX, maxZ, 1 / w, -1 / d);
  }

  return {
    group, look,
    /** No roofs here that anybody knows of. */
    open() { mid = null; wet.roofAt.value.set(1e6, 1e6, 1, 1); },
    /** Has somebody there come far from the middle of what was looked at? */
    left: (at) => !!mid && Math.hypot(at.x - mid.x, at.z - mid.z) > 50,
    /** Before each picture. `still` for somebody who has asked for less moving about. */
    update({ rain, wet: how, snow, now, wind = 1, still = false }) {
      const t = (now / 1000) % 3600;
      wet.wetHow.value.set(how, snow ? 0 : rain, t, snow ? 1 : 0);
      group.visible = rain > 0.01 && !still;
      uniforms.much.value = Math.min(1, 0.15 + rain * 0.95);
      const lean = 0.5 + rain * 1.6 + (wind - 1) * 1.2;
      uniforms.blown.value.set(lean, 0, lean * 0.45);
      const { x, y, z } = air.lit.level;
      uniforms.fog_.value.set(x, y, z).multiplyScalar(snow ? 0.5 : 0.33);
    },
    state: () => ({ falling: group.visible ? Math.round(drops * uniforms.much.value) : 0, wet: wet.wetHow.value.x, rain: wet.wetHow.value.y, snow: wet.wetHow.value.w > 0.5, roofs: kept ? [kept.width, kept.height] : null }),
    /** For a test: how high the top of whatever is there is, or 0. */
    roof(renderer, x, z) {
      if (!kept) return null;
      const dot = new Uint16Array(4);
      const at = wet.roofAt.value;
      renderer.readRenderTargetPixels(kept, Math.floor((x - at.x) * at.z * kept.width), Math.floor((z - at.y) * at.w * kept.height), 1, 1, dot);
      return THREE.DataUtils.fromHalfFloat(dot[0]);
    },
    meshes: [fall, splash],
  };
}
