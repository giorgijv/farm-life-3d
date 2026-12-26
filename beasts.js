/* beasts.js — the animals, with a coat on.
 *
 * Six shapes were sculpted beforehand (tools/beasts/) and come as one file.
 * There is no picture on any of them. What an animal looks like is worked out
 * for each dot of it, from where on the animal it is: the lie of the hair, the
 * stripes on a cat, one feather over another, the slot in a sheep's eye. So it
 * is as sharp close to as it is far off, and no two need be the same.
 *
 * How each is standing is worked out in paces.js and handed over in rows of a
 * picture, as the people are (bodies.js).
 */
import * as THREE from 'three';
import { unwind } from './bodies.js';
import { bearBeast, BONES, learn, strideOf } from './paces.js';

const FROM = './beasts/beasts.bin';
const INKS = 6;
const ROW = BONES * 3 + INKS;
const KINDS = ['cow', 'sheep', 'dog', 'cat', 'hen', 'pig'];
/* How far off, in its own heights, each is made of fewer triangles. */
const LEVELS = [14, 40];

let stock = null;
/** All of them, once. Comes to nothing if they cannot be had. */
export function fetchBeasts() {
  stock ??= (async () => {
    if (typeof DecompressionStream === 'undefined') return null;
    const res = await fetch(FROM);
    if (!res.ok) throw new Error(`beasts.bin: ${res.status}`);
    const file = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const long = new DataView(file).getUint32(0, true); const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))); const bytes = new Uint8Array(file, 4 + long);
    return { reach: head.reach, middle: head.middle, figures: new Map(head.folk.map((f) => [f.name, unwind(bytes, f, head.reach, head.middle, learn)])) };
  })().catch((err) => { console.warn('farm: the animals did not come, so the old ones stay', err); stock = null; return null; });
  return stock;
}

/* -------------------------------------------------------------------- */
/* What each has on                                                      */
/* -------------------------------------------------------------------- */

/* [how it is marked, how often, its coat, what it is marked with, its skin, its eyes, how big] */
const COATS = {
  cow: [
    [1, 5, '#7d4a2e', '#4a281a', '#b98b78', '#2c1a10'], // red all over, and darker before
    [1, 2, '#9c6f45', '#5f3d26', '#c49a84', '#2c1a10'],
    [2, 2, '#221c1a', '#d9d2c6', '#8a7068', '#1c120c'], // black and white
    [2, 1, '#71432b', '#ddd5c8', '#c49a84', '#2c1a10'],
    [3, 1, '#4a2c1c', '#d8cfc0', '#b08a78', '#24160e'], // brown, white in the face and under
  ],
  sheep: [[1, 6, '#cdc3ae', '#d9d0bd', '#c79f8e', '#b08a3c'], [1, 2, '#c8bda6', '#3a2e28', '#4a3a34', '#b08a3c'], [1, 1, '#4e4038', '#2c2420', '#3c302c', '#a07a34']],
  dog: [[1, 3, '#a87848', '#d8c4a4', '#241c1a', '#5a3418'], [2, 3, '#a8743e', '#2c241f', '#1c1614', '#4a2c16'], [3, 2, '#cfc4b2', '#3a2c24', '#241c1a', '#5a3418'], [1, 1, '#2a2523', '#6a5a4c', '#181412', '#3a2414'], [3, 1, '#c9b89c', '#8a5a34', '#2a201c', '#5a3418']],
  cat: [[1, 3, '#8d7c66', '#2e2620', '#a8685c', '#8a9a3c'], [2, 2, '#c07a3c', '#8a4a1c', '#c98474', '#b08a34'], [3, 2, '#25211f', '#dcd5ca', '#4a3a36', '#9aa03c']],
  pig: [
    [1, 4, '#dcc4a8', '#a98768', '#d6a08c', '#3a2416'], // pale, with the skin showing through
    [2, 3, '#d8bb9c', '#2b2320', '#cf9884', '#3a2416'], // the same with black patches
    [3, 2, '#4a372c', '#1f1713', '#6e4e44', '#2a180e'], // nearly the wild one
    [4, 2, '#9a5e36', '#5e341e', '#a9705c', '#3a2010'], // ginger
  ],
  hen: [[1, 4, '#8a4a22', '#33190e', '#b41c1c', '#c2701c'], [2, 2, '#d8d2c4', '#b8ad98', '#b81e1e', '#c2701c'], [3, 2, '#c9c2b4', '#2a2624', '#a81a1a', '#c2701c'], [4, 1, '#1c1b20', '#1f3a34', '#a81a1a', '#c2701c'], [1, 2, '#b27a3c', '#5a2c14', '#b41c1c', '#c2701c']],
};
const c = new THREE.Color();
const linear = (hex, by = 1) => c.set(hex).toArray().map((v) => v * by);
/** A wolf is a dog of another colour, and more of it. */
export const WOLF = { kind: 'dog', marks: 2, seed: 0.42, inks: [linear('#8d8272'), linear('#453f39'), linear('#1a1715'), linear('#b58a3a')], size: 1.26 };
/** One of them, from two numbers of its own between nought and one. */
export function coat(kind, a, b = (a * 7.13) % 1) {
  const list = COATS[kind]; let k = a * list.reduce((n, l) => n + l[1], 0); const [marks, , main, other, skin, eye] = list.find((l) => (k -= l[1]) < 0) ?? list[0]; const by = 0.88 + 0.24 * b;
  return { kind, marks, seed: (a * 13.7 + b * 3.1) % 1, inks: [linear(main, by), linear(other, by), linear(skin), linear(eye)] };
}

/* -------------------------------------------------------------------- */
/* Drawing them                                                          */
/* -------------------------------------------------------------------- */

const BENT = /* glsl */`
attribute vec4 bone; attribute vec4 pull; attribute vec4 kind; attribute float row;
uniform highp sampler2D stand; uniform vec2 bodyReach;
mat4 beastBone( int i ) {
  int y = int( row + 0.5 );
  return transpose( mat4( texelFetch( stand, ivec2( i * 3, y ), 0 ), texelFetch( stand, ivec2( i * 3 + 1, y ), 0 ), texelFetch( stand, ivec2( i * 3 + 2, y ), 0 ), vec4( 0.0, 0.0, 0.0, 1.0 ) ) );
}
void beast( out vec3 at, out vec3 facing ) {
  mat4 m = beastBone( int( bone.x ) ) * pull.x;
  if ( pull.y > 0.0 ) m += beastBone( int( bone.y ) ) * pull.y;
  if ( pull.z > 0.0 ) m += beastBone( int( bone.z ) ) * pull.z;
  if ( pull.w > 0.0 ) m += beastBone( int( bone.w ) ) * pull.w;
  m /= m[ 3 ].w;
  at = ( m * vec4( position.xyz * bodyReach.x + vec3( 0.0, bodyReach.y, 0.0 ), 1.0 ) ).xyz;
  facing = normalize( mat3( m ) * normal.xyz );
}`;

const PASSED = /* glsl */`
varying vec3 vRest; varying vec3 vRestN; varying vec4 vKind; varying vec2 vLie; varying float vRow;`;

const COAT = /* glsl */`
uniform highp sampler2D stand;
${PASSED}
vec4 inkOf( int i ) { return texelFetch( stand, ivec2( ${BONES * 3} + i, int( vRow + 0.5 ) ), 0 ); }
float hash3( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float some( vec3 p ) {
  vec3 i = floor( p ); vec3 f = p - i; f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( hash3( i ), hash3( i + vec3( 1, 0, 0 ) ), f.x ), mix( hash3( i + vec3( 0, 1, 0 ) ), hash3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( hash3( i + vec3( 0, 0, 1 ) ), hash3( i + vec3( 1, 0, 1 ) ), f.x ), mix( hash3( i + vec3( 0, 1, 1 ) ), hash3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
/* Hair: long one way, and that is back along the body or down a leg. */
float hair( vec3 p, float lay, float fine, float along ) {
  float a = lay > 0.95 ? 0.0 : some( vec3( p.x, p.y + 0.35 * p.z, p.z * along ) * fine );
  float b = lay < 0.05 ? 0.0 : some( vec3( p.x, p.y * along, p.z ) * fine );
  return mix( a, b, smoothstep( 0.05, 0.95, lay ) );
}
/* One feather over the next. How far down its own one this is, how far across,
   and which it is; smaller at the head than at the tail. */
vec3 feather( vec2 at, float least, float more ) {
  float u = log( 1.0 + more * at.x / least ) / more; float size = least + more * at.x; vec2 found = vec2( 0.0 ); float id = 0.0; bool got = false;
  for ( int i = 2; i >= 0; i -- ) {
    float r = floor( u ) - float( i ); float d = u - r; float v = at.y / size + mod( r, 2.0 ) * 0.5; float n = floor( v ); float x = v - n - 0.5; float tip = max( 0.0, ( d - 1.5 ) / 1.1 );
    if ( ! got && abs( x ) < 0.60 && tip * tip + x * x / 0.36 < 1.0 && d < 2.6 ) { found = vec2( d / 2.6, x ); id = hash3( vec3( r, n, 3.0 ) ); got = true; }
  }
  return vec3( found, id );
}
vec3 coatColour; float coatRough; float coatBump; float coatFuzz; float coatShade; float coatMetal;`;

/* What it is made of here, and what colour that is. */
const WEAR = /* glsl */`
{
  int sort = int( vKind.x + 0.5 ); float shut = vKind.y / 255.0; float lay = vKind.z / 255.0; float wool = vKind.w / 255.0;
  vec4 i0 = inkOf( 0 ), i1 = inkOf( 1 ), i2 = inkOf( 2 ), i3 = inkOf( 3 ), i4 = inkOf( 4 ), i5 = inkOf( 5 );
  int marks = int( i0.w + 0.5 ); float seed = i1.w * 57.0; float high = i2.w; int beast = int( i5.z + 0.5 );
  vec3 p = vRest; vec3 q = p / high; vec3 up = normalize( vRestN ); float px = length( fwidth( p ) ); vec3 A = i0.rgb, B = i1.rgb;
  coatColour = A; coatRough = 0.75; coatBump = 0.0; coatFuzz = 0.3; coatMetal = 0.0;
  if ( sort == 0 || sort == 6 ) {
    float under = smoothstep( 0.25, - 0.65, up.y ) * smoothstep( 0.42, 0.55, q.y );
    if ( beast == 0 ) { // the cow
      float cloud = some( p * 2.1 + seed ) * 0.65 + some( p * 5.3 + seed ) * 0.35; float before = smoothstep( 0.30, 0.85, q.z ) + smoothstep( 0.55, 0.15, q.y ); float ring = smoothstep( 1.215, 1.245, p.z - ( p.y - 0.96 ) * 0.6 ) * step( 0.8, p.y );
      if ( marks == 1 ) coatColour = mix( A, B, 0.75 * clamp( before + ( cloud - 0.5 ) * 0.6, 0.0, 1.0 ) );
      if ( marks == 2 ) coatColour = mix( A, B, smoothstep( 0.50, 0.53, cloud + under * 0.25 - before * 0.02 + 0.6 * smoothstep( 0.42, 0.20, q.y ) ) );
      if ( marks == 3 ) coatColour = mix( A, B, smoothstep( 0.50, 0.56, ( under + smoothstep( 0.72, 0.60, p.y ) * smoothstep( 0.42, 0.55, q.y ) ) * 0.9 * smoothstep( 0.86, 0.74, p.z ) + smoothstep( 0.075, 0.045, abs( p.x ) + 0.05 * ( cloud - 0.5 ) ) * smoothstep( 1.0, 1.06, p.z ) * step( 0.95, p.y ) * smoothstep( - 0.2, 0.2, up.z + up.y ) + 0.5 * cloud * smoothstep( 0.40, 0.18, q.y ) + 0.2 * ( cloud - 0.5 ) ) );
      coatColour = mix( coatColour, mix( coatColour, vec3( 0.62, 0.52, 0.42 ), 0.6 ), ring ); coatColour = mix( coatColour, i2.rgb, 0.75 * smoothstep( 0.60, 0.56, p.y ) * smoothstep( - 0.22, - 0.28, p.z ) * step( abs( p.x ), 0.095 ) );
      if ( sort == 6 ) coatColour = B * 0.35;
      float h = hair( p, lay, 260.0, 0.10 ) * 0.6 + hair( p + 3.0, lay, 90.0, 0.12 ) * 0.4; float seen = 1.0 - smoothstep( 0.002, 0.007, px ); coatColour *= 1.0 + ( h - 0.5 ) * ( 0.10 + 0.42 * seen ); coatBump = h * 0.0016 * seen; coatRough = 0.56; coatFuzz = 0.22;
    } else if ( beast == 1 ) { // the sheep
      vec3 face = B; float w = smoothstep( 0.25, 0.6, wool ); float lock = some( p * 58.0 + 1.6 * some( p * 31.0 ) ); float curl = 1.0 - abs( 2.0 * some( p * 118.0 + 2.2 * lock ) - 1.0 ); curl = curl * curl * ( 1.65 - 1.1 * curl ) + lock * 0.45; float seen = 1.0 - smoothstep( 0.002, 0.006, px );
      float h = hair( p, lay, 330.0, 0.14 ); vec3 fleece = A * mix( 0.66, 1.04, smoothstep( 0.2, 0.95, shut ) ) * ( 1.0 + ( curl - 0.5 ) * 0.42 * seen ) * mix( vec3( 1.0, 0.90, 0.74 ), vec3( 1.0 ), smoothstep( 0.35, 0.75, some( p * 7.0 + seed ) ) );
      coatColour = mix( face * ( 1.0 + ( h - 0.5 ) * 0.35 * seen ), fleece, w ); coatBump = mix( h * 0.0010, curl * 0.0015, w ) * seen; coatRough = mix( 0.7, 0.95, w ); coatFuzz = mix( 0.25, 0.75, w );
      coatColour = mix( coatColour, i2.rgb, 0.5 * ( 1.0 - w ) * smoothstep( 0.60, 0.622, p.z ) );
    } else if ( beast == 2 ) { // the dog
      float cloud = some( p * 5.0 + seed ) * 0.65 + some( p * 12.0 + seed ) * 0.35; float muzzle = smoothstep( 0.505, 0.56, p.z ) * step( 0.55, p.y );
      if ( marks == 1 ) coatColour = mix( A, B, clamp( 0.75 * under + 0.6 * smoothstep( 0.30, 0.10, q.y ) + 0.35 * muzzle, 0.0, 1.0 ) );
      if ( marks == 2 ) coatColour = mix( mix( A, A * 1.5 + 0.06, 0.6 * under ), B, smoothstep( 0.45, 0.62, up.y * 0.25 + q.y - 0.62 + ( cloud - 0.5 ) * 0.35 ) * smoothstep( 0.45, 0.36, p.z + 0.03 * cloud ) + 0.7 * muzzle );
      if ( marks == 3 ) coatColour = mix( A, B, smoothstep( 0.52, 0.56, cloud + 0.35 * smoothstep( 0.36, 0.42, p.z ) * step( 0.022, abs( p.x ) ) * step( 0.6, p.y ) ) );
      float h = hair( p, lay, 300.0, 0.09 ) * 0.55 + hair( p + 3.0, lay, 95.0, 0.13 ) * 0.45; float seen = 1.0 - smoothstep( 0.0015, 0.006, px ); coatColour *= 1.0 + ( h - 0.5 ) * ( 0.15 + 0.65 * seen ); coatBump = h * 0.0030 * seen; coatRough = 0.70; coatFuzz = 0.45;
    } else if ( beast == 3 ) { // the cat
      float wave = some( p * 26.0 + seed ); float gap = some( p * vec3( 34.0, 34.0, 62.0 ) + seed * 1.7 ) * 0.75 + 0.25 * some( p * 150.0 ); float stripe; // round the legs and the tail, across the back, and along the brow
      float body = sin( p.z * 165.0 + 5.0 * wave + 9.0 * abs( p.x ) ); float leg = sin( p.y * 230.0 + 2.0 * wave ); float brow = sin( abs( p.x ) * 520.0 + 1.5 * wave ); float tail = sin( p.z * 170.0 + 1.2 * wave );
      stripe = mix( body, leg, smoothstep( 0.150, 0.125, p.y ) ); stripe = mix( stripe, tail, smoothstep( - 0.195, - 0.205, p.z ) ); stripe = mix( stripe, brow, smoothstep( 0.300, 0.312, p.y ) * step( 0.16, p.z ) );
      stripe = max( stripe, smoothstep( 0.012, 0.006, abs( p.x ) ) * smoothstep( 0.4, 0.8, up.y ) * step( p.z, 0.16 ) ); float white = marks == 2 ? smoothstep( 0.0, 0.25, under + smoothstep( 0.045, 0.030, p.y ) + smoothstep( 0.298, 0.288, p.y ) * smoothstep( 0.225, 0.240, p.z ) - 0.35 * wave + 0.10 * ( some( p * 210.0 ) - 0.5 ) ) : 0.0;
      if ( marks < 3 ) coatColour = mix( mix( A * mix( 1.0, 1.45, under ), B, 0.78 * smoothstep( - 0.25, 0.75, stripe - 1.5 * smoothstep( 0.52, 0.80, gap ) ) * ( 1.0 - 0.6 * under ) ), vec3( 0.74, 0.70, 0.64 ), white );
      else coatColour = mix( A, B, smoothstep( 0.35, 0.45, under + 0.9 * smoothstep( 0.050, 0.034, p.y ) + smoothstep( 0.298, 0.286, p.y - abs( p.x ) * 0.35 ) * smoothstep( 0.215, 0.235, p.z ) - 0.25 * wave ) );
      float h = hair( p, lay, 620.0, 0.08 ) * 0.55 + hair( p + 3.0, lay, 210.0, 0.12 ) * 0.45; float seen = 1.0 - smoothstep( 0.0008, 0.0035, px ); coatColour *= 1.0 + ( h - 0.5 ) * ( 0.15 + 0.6 * seen ); coatBump = h * 0.0014 * seen; coatRough = 0.68; coatFuzz = 0.55;
      coatColour = mix( coatColour, i2.rgb, 0.6 * smoothstep( 0.33, 0.35, p.y ) * smoothstep( 0.55, 0.30, shut ) );
    } else if ( beast == 4 ) { // the hen
      vec2 on = vLie * 2.5; vec3 f = feather( on, 0.0085, 0.030 ); float seen = ( 1.0 - smoothstep( 0.0012, 0.0045, px ) ) * ( 1.0 - smoothstep( 1.8, 3.2, length( fwidth( on ) ) / px ) ); float edge = max( smoothstep( 0.80, 0.97, f.x ), smoothstep( 0.42, 0.56, abs( f.y ) ) * smoothstep( 0.35, 0.8, f.x ) ); float barb = some( vec3( f.y * 34.0 + f.x * 26.0 * sign( f.y ), f.z * 50.0, 0.0 ) );
      float neck = smoothstep( 0.245, 0.30, p.y ) * step( 0.05, p.z ); float tail = smoothstep( - 0.07, - 0.13, p.z ); vec3 one = A * ( 0.80 + 0.42 * f.z );
      if ( marks == 1 ) coatColour = mix( mix( one, one * vec3( 1.35, 1.15, 0.85 ), neck ), B, max( 0.75 * edge * seen + 0.25 * ( 1.0 - seen ), 0.75 * tail ) );
      if ( marks == 2 ) coatColour = mix( one, B, 0.35 * edge * seen );
      if ( marks == 3 ) coatColour = mix( mix( A, B, 0.55 ), mix( A, B, 0.15 + 0.75 * smoothstep( 0.42, 0.58, abs( 2.0 * fract( mix( length( p - vec3( 0.0, 0.33, 0.13 ) ) * 88.0, f.x * 2.2 + 0.1, step( 0.5, seen ) ) ) - 1.0 ) ) ), 1.0 - smoothstep( 0.0012, 0.0045, px ) );
      if ( marks == 4 ) coatColour = mix( one, B * 1.4, 0.55 * pow( 1.0 - abs( normalize( vViewPosition ).z * 0.0 + dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 2.0 ) + 0.15 );
      coatColour *= mix( 1.0, ( 0.82 + 0.36 * barb ) * mix( 0.62, 1.0, smoothstep( 0.36, 0.62, f.x ) ), seen ) * mix( 1.0, 0.75, smoothstep( 0.035, 0.0, abs( f.y ) ) * seen * 0.5 );
      coatBump = ( f.x * 0.0030 + barb * 0.0003 ) * seen; coatRough = marks == 4 ? 0.42 : 0.62; coatFuzz = 0.2;
    } else { // the pig: bristles, thick along the back, and between them you can see her
      float cloud = some( p * 4.2 + seed ) * 0.65 + some( p * 10.0 + seed ) * 0.35; float back = smoothstep( 0.05, 0.0, abs( p.x ) + 0.03 * ( cloud - 0.5 ) ) * smoothstep( 0.35, 0.85, up.y ) * smoothstep( 0.52, 0.40, p.z ); float bare = max( under, max( smoothstep( 0.590, 0.668, p.z ), smoothstep( 0.62, 0.65, p.y ) * smoothstep( 0.42, 0.46, p.z ) * smoothstep( 0.75, 0.45, shut ) ) );
      vec3 skin = i2.rgb * ( 0.86 + 0.28 * cloud ); float thick = marks == 3 ? 0.92 : marks == 4 ? 0.80 : 0.58; vec3 bristle = marks == 2 ? mix( A, B, smoothstep( 0.52, 0.56, cloud + 0.10 * smoothstep( 0.1, - 0.3, p.z ) ) ) : mix( A, B, 0.75 * back + 0.35 * smoothstep( 0.42, 0.12, q.y ) );
      float h = hair( p, lay, 230.0, 0.07 ) * 0.6 + hair( p + 3.0, lay, 85.0, 0.10 ) * 0.4; float seen = 1.0 - smoothstep( 0.0018, 0.0065, px ); float cover = clamp( thick * ( 1.0 - 0.75 * bare ) + 0.4 * back + ( h - 0.5 ) * 0.9 * seen, 0.0, 1.0 );
      coatColour = mix( skin, bristle * ( 1.0 + ( h - 0.5 ) * 0.7 * seen ), cover ); coatBump = h * mix( 0.0006, 0.0024, cover ) * seen; coatRough = mix( 0.52, 0.68, cover ); coatFuzz = mix( 0.15, 0.50, cover );
    }
  } else if ( sort == 1 ) { // an eye
    vec2 e = ( vLie - 0.5 ) * 4.0; float r = length( e ); float iris = beast == 4 ? 0.80 : beast == 3 ? 0.92 : beast == 2 ? 0.80 : 0.92; vec2 slot = beast == 3 ? vec2( e.x * 3.4, e.y * 0.95 ) : beast < 2 ? vec2( e.x * 1.15, e.y * 2.6 ) : e * ( beast == 4 ? 1.9 : 1.75 ); float open = length( slot );
    float rays = 0.75 + 0.5 * some( vec3( atan( e.y, e.x ) * 7.0, r * 3.0, seed ) ); coatColour = mix( beast == 4 ? i3.rgb * 0.5 : vec3( 0.30, 0.25, 0.22 ), i3.rgb * rays * ( 1.25 - 0.55 * r ), smoothstep( iris + 0.05, iris - 0.05, r ) ); coatColour *= mix( 0.35, 1.0, smoothstep( 0.0, 0.10, abs( r - iris ) ) ); coatColour = mix( vec3( 0.004 ), coatColour, smoothstep( 0.72, 0.84, open ) ); coatRough = 0.05; coatFuzz = 0.0; shut = 1.0;
  } else if ( sort == 2 ) { coatColour = mix( A * 0.35, vec3( 0.022, 0.017, 0.015 ), 0.7 ); coatRough = 0.4;
  } else if ( sort == 3 ) { float t = vLie.x * 2.5; coatColour = mix( vec3( 0.60, 0.53, 0.40 ), vec3( 0.09, 0.075, 0.065 ), smoothstep( 0.12, 0.20, t ) ) * ( 0.85 + 0.25 * some( vec3( t * 220.0, 0.0, seed ) ) ); coatRough = 0.42; coatBump = some( vec3( t * 220.0, 0.0, seed ) ) * 0.0006; coatFuzz = 0.0;
  } else if ( sort == 4 ) { coatColour = mix( vec3( 0.045, 0.036, 0.030 ), vec3( 0.16, 0.13, 0.10 ), 0.5 * some( vec3( p.y * 260.0, p.x * 20.0, p.z * 20.0 ) ) ); coatRough = 0.5; coatFuzz = 0.0;
  } else if ( sort == 5 ) { coatColour = i2.rgb; coatRough = 0.6;
  } else if ( sort == 7 ) { coatColour = i2.rgb * ( beast == 1 ? 0.45 : beast == 3 ? 1.0 : beast == 5 ? 0.85 : 0.6 ) * ( 0.8 + 0.4 * some( p * 900.0 ) ); coatBump = some( p * 900.0 ) * 0.0004; coatRough = 0.30; coatFuzz = 0.0;
  } else if ( sort == 8 ) { coatColour = vec3( 0.82, 0.52, 0.01 ); coatRough = 0.45; coatFuzz = 0.0;
  } else if ( sort == 9 ) { // a tail feather
    float t = vLie.x * 2.5 / 0.12; float x = vLie.y * 2.5; float barb = some( vec3( t * 60.0, x * 900.0, seed ) ); coatColour = ( marks == 1 ? B * 0.8 : marks == 3 ? mix( A, B, step( 0.5, fract( t * 5.0 ) ) ) : marks == 4 ? B : A ) * ( 0.75 + 0.4 * barb ); coatRough = 0.5; coatBump = barb * 0.0003;
  } else if ( sort == 10 ) { coatColour = i2.rgb * ( 0.75 + 0.45 * some( p * 700.0 ) ); coatBump = some( p * 700.0 ) * 0.0006; coatRough = 0.42; coatFuzz = 0.35;
  } else if ( sort == 11 ) { coatColour = mix( vec3( 0.42, 0.29, 0.13 ), vec3( 0.55, 0.44, 0.26 ), some( p * 300.0 ) ); coatRough = 0.38; coatFuzz = 0.0;
  } else { float ring = fract( p.y * 330.0 ); coatColour = vec3( 0.52, 0.35, 0.09 ) * ( 0.78 + 0.32 * smoothstep( 0.0, 0.3, ring ) ); coatRough = 0.55; coatBump = smoothstep( 0.0, 0.4, ring ) * 0.0004; coatFuzz = 0.0; }
  // Mud, from the ground up; and rain.
  float mud = i5.x * smoothstep( 0.55, 0.08, q.y + 0.35 * some( p * 22.0 + seed ) - 0.18 ) * ( sort == 1 ? 0.0 : 1.0 ); coatColour = mix( coatColour, vec3( 0.13, 0.095, 0.062 ), 0.75 * mud ); coatRough = mix( coatRough, 0.9, mud );
  float wet = i5.y * ( sort == 1 ? 0.0 : 1.0 ); coatColour *= 1.0 - 0.42 * wet; coatRough = mix( coatRough, 0.30, 0.65 * wet );
  coatShade = mix( 0.30, 1.0, shut ); coatColour *= mix( 0.62, 1.0, shut ); coatColour = mix( coatColour, i4.rgb, i4.w );
}`;

/** Room for `most` of them at once. */
export function buildHerd({ figures, reach, middle }, { most = 12, name = 'herd', toneMapped = false } = {}) {
  const rows = new Float32Array(ROW * most * 4);
  const table = new THREE.DataTexture(rows, ROW, most, THREE.RGBAFormat, THREE.FloatType);
  table.needsUpdate = true;
  const uniforms = { stand: { value: table }, bodyReach: { value: new THREE.Vector2(reach, middle) } };
  const paint = new THREE.MeshStandardMaterial({ name: 'beasts', roughness: 0.8, metalness: 0, toneMapped });
  paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${BENT}\n${PASSED}`)
      .replace('#include <beginnormal_vertex>', 'vec3 beastAt; vec3 objectNormal; beast( beastAt, objectNormal );')
      .replace('#include <begin_vertex>', 'vec3 transformed = beastAt; vRest = position.xyz * bodyReach.x + vec3( 0.0, bodyReach.y, 0.0 ); vRestN = normal.xyz; vKind = kind; vLie = uv; vRow = row;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COAT}`)
      .replace('#include <map_fragment>', `${WEAR}\n\tdiffuseColor.rgb = coatColour;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = coatRough;')
      /* The lie of the hair, as something for the light to catch on. */
      .replace('#include <normal_fragment_maps>', `if ( coatBump != 0.0 ) {
          vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ); float most = length( fwidth( vRest ) ) * 0.55; vec2 dh = clamp( vec2( dFdx( coatBump ), dFdy( coatBump ) ), - most, most ); // no steeper than that: where one hair ends is not a cliff
          vec3 r1 = cross( sy, normal ), r2 = cross( normal, sx ); float det = dot( sx, r1 ) * faceDirection;
          vec3 bent = normalize( ( abs( det ) + 1e-12 ) * normal - sign( det ) * ( dh.x * r1 + dh.y * r2 ) ); normal = normalize( mix( normal, bent, 0.85 ) );
        }`)
      // Hair stands up at the edge of things, and the light comes through it.
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.diffuseColor *= 1.0 + coatFuzz * pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 2.5 );`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= coatShade; reflectedLight.indirectSpecular *= coatShade;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += coatColour * vec3( 1.0, 0.74, 0.42 ) * inkOf( 3 ).w;');
  };
  const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, name: 'beasts-shade' });
  shade.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${BENT}`).replace('#include <begin_vertex>', 'vec3 transformed; vec3 unused; beast( transformed, unused );');
  };

  const group = new THREE.Group();
  group.name = name;
  const sets = new Map();
  function setFor(figure, level) {
    const key = `${figure.name}:${level}`;
    let set = sets.get(key);
    if (!set) {
      const geo = new THREE.InstancedBufferGeometry();
      for (const [n, a] of Object.entries(figure.geo.attributes)) geo.setAttribute(n, a);
      geo.setIndex(figure.geo.index);
      geo.setDrawRange(...figure.parts[level]);
      const row = new THREE.InstancedBufferAttribute(new Float32Array(most), 1).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('row', row);
      geo.instanceCount = 0;
      const mesh = new THREE.Mesh(geo, paint);
      Object.assign(mesh, { name: `${name}:${key}`, frustumCulled: false, castShadow: true, receiveShadow: true, customDepthMaterial: shade, visible: false });
      set = { mesh, geo, row, n: 0, triangles: figure.parts[level][1] / 3 };
      sets.set(key, set);
      group.add(mesh);
    }
    return set;
  }
  let n = 0; let triangles = 0;
  return {
    group, most, uniforms, paint, table, rows,
    figure: (kind) => figures.get(kind),
    begin() { n = 0; triangles = 0; for (const s of sets.values()) s.n = 0; },
    /** One more: `as` is from `coat`, `b` is what paces.js wants to know, and
        `far` how many metres off it is. */
    add(as, b, far = 0, { lit = 0, muck = 0, wet = 0, tint = null, by = 0 } = {}) {
      const figure = figures.get(as.kind);
      if (n >= most || !figure) return -1;
      const at = n * ROW * 4; bearBeast(figure, b, rows, at); let o = at + BONES * 12;
      const more = [as.marks, as.seed, figure.high, lit];
      for (let i = 0; i < 4; i += 1) { rows.set(as.inks[i], o); rows[o + 3] = more[i]; o += 4; }
      rows[o] = tint?.r ?? 0; rows[o + 1] = tint?.g ?? 0; rows[o + 2] = tint?.b ?? 0; rows[o + 3] = tint ? by : 0; o += 4;
      rows[o] = muck; rows[o + 1] = wet; rows[o + 2] = KINDS.indexOf(as.kind); rows[o + 3] = 0;
      const away = far / Math.max(0.3, figure.high * b.size); const set = setFor(figure, away < LEVELS[0] ? 0 : away < LEVELS[1] ? 1 : 2);
      set.row.array[set.n] = n; set.n += 1; triangles += set.triangles; n += 1;
      return n - 1;
    },
    end() {
      for (const s of sets.values()) { s.mesh.visible = s.n > 0; s.geo.instanceCount = s.n; if (s.n) s.row.needsUpdate = true; }
      if (n) table.needsUpdate = true;
      return n;
    },
    count: () => ({ beasts: n, triangles, meshes: [...sets.values()].filter((s) => s.n).length }),
  };
}

/** One standing about: to start from. */
export const atGrass = (kind, size = 1, beat = 0) => ({ kind, x: 0, y: 0, z: 0, yaw: 0, size, phase: 0, stride: 0, speed: 0, nod: 0, lie: 0, sit: 0, turn: 0, look: 0, tail: 0, chew: 0, bend: 0, beat, t: beat * 10 });

const near = (v, to, how, dt) => v + (to - v) * (1 - Math.exp(-how * dt));
/** A little later. `does` is stand, graze, eat (and `down` how far its head is
    for that), lie or sit; `speed` is how fast
    it is going; `towards` which way it is going to face. */
export function stir(figure, b, dt, { does = 'stand', speed = 0, towards = null, glad = false, turn = null, look = 0, down: to = null } = {}) {
  const { hen } = figure; const small = figure.high < .6; b.t += dt; const { t, beat } = b;
  b.speed = near(b.speed, speed, small ? 9 : 4, dt); b.stride = near(b.stride, Math.min(1, speed / b.size / (figure.high * .45)), small ? 10 : 5, dt); if (b.stride < .01 && !speed) b.stride = 0;
  // As fast as it is really going, whatever it looks to be doing: so nothing slides.
  b.phase = (b.phase + (speed / b.size / strideOf(figure, b.speed / b.size) / Math.max(b.stride, .35)) * dt) % 1;
  b.lie = near(b.lie, does === 'lie' ? 1 : 0, does === 'lie' ? 1.6 : 2.4, dt); if (b.lie < .004) b.lie = 0; b.sit = near(b.sit, does === 'sit' ? 1 : 0, 4, dt); if (b.sit < .004) b.sit = 0;
  /* A hen has her head down for a moment, and up again to see who is about. */
  const pecks = hen ? (Math.sin(t * 1.1 + beat * 2) > -.2 ? .62 + .38 * Math.sin(t * 9 + beat) ** 2 : 0) : 1; const down = does === 'graze' ? pecks : does === 'eat' ? (hen ? pecks : to ?? .42) : 0;
  b.nod = near(b.nod, down, hen ? 14 : 2.6, dt);
  // Now and then it looks round at something.
  const glance = Math.sin(t * .37 + beat * 4) + Math.sin(t * .23 + beat * 9); const idle = Math.abs(glance) > .9 ? Math.sign(glance) * .55 : 0;
  b.turn = near(b.turn, turn ?? (speed || down > .5 ? 0 : idle), small ? 5 : 1.8, dt); b.look = near(b.look, look, 4, dt);
  b.chew = near(b.chew, !hen && (down || (does === 'lie' && figure.way.chews && Math.sin(t * .15 + beat) > -.3)) ? 1 : 0, 2, dt);
  b.tail = figure.way.wags ? (glad ? .9 : speed ? .25 : .10) * Math.sin(t * (glad ? 17 : 6) + beat) : .55 * Math.sin(t * 1.9 + beat) * Math.max(0, Math.sin(t * .5 + beat));
  if (towards !== null) { let d = towards - b.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); b.bend = near(b.bend, Math.max(-.5, Math.min(.5, d * .5)) * (speed ? 1 : .4), 4, dt); }
  else b.bend = near(b.bend, 0, 3, dt);
}
