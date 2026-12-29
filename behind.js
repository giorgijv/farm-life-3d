/* behind.js — what is behind the windows of Khoni.
 *
 * A window was a dark blue square. Now there is a room behind it: a floor with
 * a rug on it, papered walls, a cupboard, a table, a lamp hanging, net curtains
 * and heavy ones, pots on the sill; and behind the front of a shop, its shelves
 * and its counter, and what it sells set out in the window.
 *
 * None of it is there. The glass is a flat pane, and each dot of it works out
 * where a look through that dot would end up in a room so wide and so deep, and
 * what it would find there. So a room costs nothing until a window is in the
 * picture, and then only as much as there is of the window; and as she walks by,
 * what is inside moves behind the frame as it should. No two rooms are the same,
 * and each is always the same one.
 *
 * It is lit by what there is: by day from the window, and by the sun if it gets
 * in; by night from the lamp, if there is anybody up. In front of all that the
 * glass has the other side of the street in it.
 *
 * It wants a graphics card. Without one a window is the square it was
 * (townlook.js).
 */
import * as THREE from 'three';
import { KIND } from './blocks.js';

/** What sorts of room there are. */
export const ROOM = { home: 0, office: 1, shop: 2, bread: 3, cakes: 4, meat: 5, flowers: 6, shoes: 7, salon: 8, cafe: 9, pharmacy: 10, phones: 11, clothes: 12, bank: 13, books: 14, wine: 15 };
const TRADE = { khachapuri: 'cafe', canteen: 'cafe', post: 'bank', sweets: 'cakes' };
/** What a shop's is, by its trade. */
export const roomOf = (trade) => ROOM[TRADE[trade] ?? trade] ?? ROOM.shop;

/** Two triangles just drawn by `pen` are glass: said on them is where in the
    window each corner is, and what the room is like. `at` is [across, up from the
    floor] for the corners as quad() takes them. */
function told(pen, at, { w, h, sill, sort }) {
  const part = pen.part();
  const [a, b, c, d] = at;
  [a, b, c, a, c, d].forEach(([x, y], i) => {
    const o = (part.n - 2) * 12 + i * 4;
    part.col[o] = Math.round(Math.min(1, Math.max(0, x / 16 + 0.5)) * 65535);
    part.col[o + 1] = Math.round(Math.min(1, Math.max(0, y / 8)) * 65535);
    part.col[o + 2] = Math.round((sort / 255) * 65535);
    part.made[o] = Math.round(w * 1000); part.made[o + 1] = Math.round(h * 1000); part.made[o + 2] = Math.round(sill * 1000);
  });
}

/** A window in the side of `wall`, as khonihomes.js's glazing() has it, but with
    something behind it: the frame stands out from the glass by a hand, and there
    is a sill. */
export function pane(pen, wall, side, u, y, w, h, trim, v, { panes = 2, sort = ROOM.home, sill = h > 1.55 ? 0.42 : 0.85, bar = 0.1, ledge = true, proud = 0.055, over = 0 } = {}) {
  const p = wall.x || wall.z ? pen.from(wall.x || 0, wall.z || 0) : pen;
  // Drawn as if every side were the front.
  const turn = { f: 0, r: Math.PI / 2, k: Math.PI, l: -Math.PI / 2 }[side];
  const deep = side === 'f' || side === 'k' ? wall.d : wall.w;
  const q = p.from(0, 0, turn);
  const z = deep / 2;
  const clear = { w: w - 0.02, h: h - 0.02 };
  q.on('panes').of(KIND.glass(v));
  const pw = (w - bar * (panes + 1)) / panes;
  for (let i = 0; i < panes; i += 1) {
    const [a, b] = [-w / 2 + bar + i * (pw + bar) - 0.004, -w / 2 + bar + i * (pw + bar) + pw + 0.004];
    const [c, e] = [y + bar - 0.004, y + h - bar + 0.004];
    q.quad([u + a, c, z + 0.012], [u + b, c, z + 0.012], [u + b, e, z + 0.012], [u + a, e, z + 0.012], '#ffffff');
    told(q, [[a, c - y + sill], [b, c - y + sill], [b, e - y + sill], [a, e - y + sill]], { w: clear.w, h: clear.h, sill, sort });
  }
  q.on('solid').of(1);
  const piece = (x, y0, pwide, tall, out = proud, open = 'k') => q.box(u + x, y0, z + out / 2, pwide, tall, out, trim, open);
  piece(0, y + h - bar, w, bar, proud, 'k');
  piece(0, y, w, bar, proud, 'kB');
  for (let i = 0; i <= panes; i += 1) piece(-w / 2 + bar / 2 + i * (pw + bar), y + bar, bar * (i && i < panes ? 0.8 : 1), h - bar * 2, proud * (i && i < panes ? 0.8 : 1), 'ktB');
  if (ledge) q.box(u, y - 0.06, z + 0.075, w + 0.16, 0.06, 0.15, trim, 'kB');
  if (over) q.box(u, y + h, z + 0.06, w + 0.2, 0.09, 0.12, trim, 'kB');
}

/* -------------------------------------------------------------------- */
/* Drawing it                                                            */
/* -------------------------------------------------------------------- */

const VERTEX_PARS = /* glsl */`
  attribute vec4 made;
  varying vec2 vAt; varying vec3 vStands; varying vec3 vOut; flat varying vec4 vRoom; flat varying float vWhose;`;
const VERTEX = /* glsl */`
  vAt = vec2( ( color.r - 0.5 ) * 16.0, color.g * 8.0 );
  vRoom = vec4( made.xyz / 1000.0, floor( color.b * 255.0 + 0.5 ) );
  vWhose = ( color.a - 0.02 ) / 0.4;
  vStands = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
  vOut = mat3( modelMatrix ) * normal;`;

const FRAGMENT_PARS = /* glsl */`
  varying vec2 vAt; varying vec3 vStands; varying vec3 vOut; flat varying vec4 vRoom; flat varying float vWhose;
  uniform float uLit; uniform float uGlow; uniform float uOpen; uniform float uTime;
  float own( float n ) { return fract( sin( n * 91.7 + vWhose * 4391.3 ) * 43758.5453 ); } // of this window
  float any1( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
  float any2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }`;

/* After daylight.js has said what the sky and the ground are. */
const FRAGMENT_ROOMS = /* glsl */`
  /* The other side of the street, as the glass has it: houses, a fence, a tree
     between, each where it would be from here. */
  vec3 streetIn( vec3 m, vec3 sky ) {
    vec3 N = normalize( vOut ); vec3 T = vec3( N.z, 0.0, - N.x );
    float go = dot( m, N ); if ( go < 0.03 ) return sky;
    float s = 14.0 / go; float q = dot( vStands, T ) + dot( m, T ) * s; float h = vStands.y + m.y * s;
    if ( h < 0.0 ) return airGround * mix( vec3( 0.55 ), vec3( 0.7, 0.9, 0.45 ), smoothstep( 0.62, 0.7, vStands.y / ( vStands.y - h ) ) );
    float cell = 11.5; float row = floor( dot( vStands, N ) / 17.0 ); float i = floor( q / cell ); float g = ( fract( q / cell ) - 0.5 ) * cell;
    vec2 k = vec2( i, row ); float e = max( fwidth( h ), 0.02 );
    float hw = 3.1 + 1.3 * any2( k ); float eaves = 3.1 + 2.9 * any2( k + 7.0 );
    float a = abs( g ); vec3 c = sky;
    // A tree at the end of the yard.
    float lump = airLeaves( vec2( q, h ) * 1.6 ); vec2 crown = vec2( cell * 0.5 - a, h - 3.4 - 1.2 * any2( k + 3.0 ) );
    c = mix( c, airGround * mix( vec3( 0.22, 0.36, 0.10 ), vec3( 0.62, 0.86, 0.28 ), lump * 0.6 + 0.12 * crown.y ), 1.0 - smoothstep( 2.0 - e, 2.0 + e, length( crown * vec2( 1.0, 0.85 ) ) + ( lump - 0.5 ) * 0.9 ) );
    float roof = eaves + 1.7 * clamp( 1.0 - a / ( hw + 0.5 ), 0.0, 1.0 ) + 0.16;
    if ( a < hw + 0.5 ) c = mix( c, airGround * ( any2( k + 1.0 ) > 0.45 ? vec3( 1.15, 0.42, 0.28 ) : vec3( 0.62, 0.70, 0.78 ) ), 1.0 - smoothstep( roof - e, roof + e, h ) );
    if ( a < hw ) {
      float t = any2( k + 2.0 ); vec3 wall = t < 0.4 ? vec3( 1.45, 1.38, 1.22 ) : t < 0.6 ? vec3( 0.80, 1.05, 1.0 ) : t < 0.8 ? vec3( 1.25, 0.62, 0.42 ) : vec3( 1.2, 1.22, 1.24 );
      vec2 w = vec2( fract( ( g + hw ) / 1.9 ) - 0.5, fract( ( h - 0.3 ) / 2.8 ) - 0.5 ); wall *= 1.0 - 0.8 * step( abs( w.x ), 0.24 ) * step( abs( w.y ), 0.22 );
      c = mix( c, airGround * wall, 1.0 - smoothstep( eaves - e, eaves + e, h ) );
    }
    vec3 fence = any2( k + 5.0 ) > 0.5 ? vec3( 0.25, 0.50, 0.36 ) : vec3( 0.75, 0.62, 0.45 );
    return mix( c, airGround * fence * ( 0.8 + 0.2 * step( 0.5, fract( q * 2.5 ) ) ), 1.0 - smoothstep( 1.6 - e, 1.6 + e, h ) );
  }

  struct Look { float t; vec3 n; float what; };
  /* A box in the room: nearer than whatever was found before? */
  void meet( vec3 o, vec3 d, vec3 mid, vec3 half_, float what, inout Look l ) {
    vec3 inv = 1.0 / d; vec3 a = ( mid - half_ - o ) * inv; vec3 b = ( mid + half_ - o ) * inv;
    vec3 lo = min( a, b ); vec3 hi = max( a, b ); float near = max( lo.x, max( lo.y, lo.z ) ); float far = min( hi.x, min( hi.y, hi.z ) );
    if ( near < far && near > 0.0 && near < l.t ) { l.t = near; l.what = what; l.n = - sign( d ) * step( lo.yzx, lo.xyz ) * step( lo.zxy, lo.xyz ); }
  }
  float line( float x, float w, float e ) { return 1.0 - smoothstep( w, w + e, abs( x ) ); }
  vec3 oneOf( float r, vec3 a, vec3 b, vec3 c, vec3 d ) { return r < 0.3 ? a : r < 0.55 ? b : r < 0.8 ? c : d; }

  /* A rug, on the floor or, as often, on the wall: a border, and lozenges down the middle of it. */
  vec3 rug( vec2 p, vec2 size, float r ) {
    vec2 q = abs( p ) / size; float edge = max( q.x, q.y );
    vec3 red = mix( vec3( 0.30, 0.03, 0.03 ), vec3( 0.24, 0.05, 0.10 ), r ); vec3 dark = vec3( 0.03, 0.03, 0.06 ); vec3 pale = vec3( 0.55, 0.42, 0.26 );
    float zig = abs( fract( ( p.x + p.y ) * 7.0 ) - 0.5 ) + abs( fract( ( p.x - p.y ) * 7.0 ) - 0.5 );
    if ( edge > 0.93 ) return dark;
    if ( edge > 0.76 ) return zig > 0.55 ? red : pale;
    if ( edge > 0.72 ) return dark;
    float along = size.x > size.y ? p.x : p.y; float side = size.x > size.y ? p.y : p.x; float l = min( size.x, size.y ) * 0.72;
    float loz = abs( fract( along / ( l * 1.5 ) ) - 0.5 ) * 2.0 + abs( side ) / l;
    return loz < 0.35 ? pale : loz < 0.6 ? dark : loz < 0.72 ? pale : red;
  }

  /* What stands on a shelf, seen from in front: which it is, how it is turned to the light, and whether it is there at all. */
  vec4 goods( vec2 p, float sort, float row, out vec3 lean ) {
    lean = vec3( 0.0, 0.0, 1.0 );
    float wide = sort == 3.0 ? 0.30 : sort == 4.0 ? 0.26 : sort == 7.0 ? 0.32 : sort == 6.0 ? 0.34 : sort == 11.0 ? 0.16 : sort == 10.0 ? 0.11 : sort == 12.0 ? 0.34 : sort == 14.0 ? 0.045 : sort == 15.0 ? 0.11 : 0.15;
    float i = floor( p.x / wide ); float x = ( fract( p.x / wide ) - 0.5 ) * wide; vec2 k = vec2( i, row + sort * 13.0 ); float r = any2( k ); float r2 = any2( k + 31.0 );
    if ( sort == 3.0 ) { // loaves, long and round
      vec2 q = vec2( x / 0.135, ( p.y - 0.055 ) / ( 0.05 + 0.03 * r ) ); float d = dot( q, q ); if ( d > 1.0 ) return vec4( 0.0 );
      lean = vec3( q * 0.9, sqrt( 1.0 - d * 0.8 ) ); return vec4( mix( vec3( 0.62, 0.32, 0.10 ), vec3( 0.80, 0.55, 0.26 ), r + 0.4 * step( 0.72, fract( p.x * 22.0 ) ) * step( 0.0, q.y ) ), 1.0 );
    }
    if ( sort == 4.0 ) { // cakes on stands
      if ( p.y < 0.05 ) return abs( x ) < 0.012 ? vec4( vec3( 0.8 ), 1.0 ) : vec4( 0.0 );
      if ( abs( x ) > 0.105 || p.y > 0.16 + 0.03 * r ) { vec2 q = vec2( x, p.y - 0.18 - 0.03 * r ); return length( q ) < 0.016 ? vec4( 0.6, 0.03, 0.05, 1.0 ) : vec4( 0.0 ); }
      lean = vec3( x / 0.105, 0.0, 0.6 ); vec3 c = oneOf( r, vec3( 0.85, 0.72, 0.58 ), vec3( 0.18, 0.07, 0.04 ), vec3( 0.88, 0.50, 0.55 ), vec3( 0.90, 0.88, 0.80 ) );
      return vec4( mix( c, vec3( 0.92, 0.88, 0.80 ), step( 0.13, p.y - 0.012 * sin( x * 160.0 ) ) ), 1.0 );
    }
    if ( sort == 6.0 ) { // a bucket, and flowers in it
      if ( p.y < 0.2 && abs( x ) < 0.075 + 0.12 * p.y ) { lean = vec3( x * 9.0, 0.0, 0.6 ); return vec4( oneOf( r2, vec3( 0.2, 0.4, 0.35 ), vec3( 0.5 ), vec3( 0.15, 0.22, 0.4 ), vec3( 0.55, 0.5, 0.4 ) ), 1.0 ); }
      vec2 q = vec2( x / 0.165, ( p.y - 0.34 ) / 0.17 ); vec2 c = floor( vec2( x, p.y ) * 24.0 ); float f = any2( c + k ); vec2 in_ = fract( vec2( x, p.y ) * 24.0 ) - 0.5;
      if ( dot( q, q ) > 0.85 + 0.3 * f || p.y < 0.17 ) return vec4( 0.0 );
      vec3 bloom = oneOf( r, vec3( 0.75, 0.03, 0.06 ), vec3( 0.9, 0.85, 0.75 ), vec3( 0.85, 0.35, 0.5 ), vec3( 0.9, 0.6, 0.06 ) );
      lean = vec3( q, 0.8 ); return vec4( f > 0.45 && dot( in_, in_ ) < 0.2 ? bloom : vec3( 0.07, 0.17, 0.04 ), 1.0 );
    }
    if ( sort == 7.0 ) { // a pair of shoes
      float s = x < 0.0 ? - 1.0 : 1.0; vec2 q = vec2( ( abs( x ) - 0.065 ), p.y ); float top = 0.055 + 0.055 * smoothstep( 0.02, - 0.05, q.x * s + 0.0 );
      if ( abs( q.x ) > 0.055 || p.y > top ) return vec4( 0.0 );
      lean = vec3( q.x * 14.0, 0.5, 0.7 ); return vec4( p.y < 0.012 ? vec3( 0.03 ) : oneOf( r, vec3( 0.03 ), vec3( 0.24, 0.10, 0.04 ), vec3( 0.5, 0.06, 0.06 ), vec3( 0.75, 0.72, 0.66 ) ), 1.0 );
    }
    if ( sort == 12.0 ) { // hanging in a row
      float drop = 0.05 + 0.02 * r; if ( abs( x ) > 0.15 - 0.03 * smoothstep( 0.0, 0.34, p.y ) || p.y < drop ) return vec4( 0.0 );
      lean = vec3( sin( x * 60.0 ) * 0.6, 0.0, 0.8 ); return vec4( oneOf( r, vec3( 0.12, 0.2, 0.42 ), vec3( 0.55, 0.08, 0.10 ), vec3( 0.75, 0.70, 0.60 ), vec3( 0.10, 0.28, 0.18 ) ) * ( 0.8 + 0.4 * r2 ), 1.0 );
    }
    if ( sort == 14.0 ) { // books
      if ( r2 > 0.93 || p.y > 0.19 + 0.08 * r2 ) return vec4( 0.0 ); lean = vec3( x * 20.0, 0.0, 0.8 );
      return vec4( oneOf( r, vec3( 0.30, 0.06, 0.05 ), vec3( 0.12, 0.18, 0.28 ), vec3( 0.60, 0.52, 0.36 ), vec3( 0.12, 0.22, 0.14 ) ) * ( abs( p.y - 0.15 ) < 0.012 ? 1.9 : 1.0 ), 1.0 );
    }
    // Tins, boxes, bottles.
    float high = sort == 11.0 ? 0.17 : mix( 0.12, 0.27, r2 ); bool bottle = sort == 15.0 || sort != 11.0 && sort != 10.0 && r > 0.55; if ( sort == 15.0 ) high = 0.29; float half_ = wide * ( bottle ? 0.30 : 0.44 );
    if ( bottle && p.y > high * 0.62 ) half_ *= 0.36;
    if ( abs( x ) > half_ || p.y > high ) return vec4( 0.0 );
    vec3 c = oneOf( fract( r * 7.3 ), vec3( 0.62, 0.06, 0.05 ), vec3( 0.75, 0.55, 0.10 ), vec3( 0.10, 0.28, 0.45 ), vec3( 0.80, 0.78, 0.72 ) ); if ( sort == 10.0 ) c = mix( c, vec3( 0.85, 0.9, 0.9 ), 0.65 ); if ( sort == 11.0 ) c = r > 0.5 ? vec3( 0.04 ) : vec3( 0.75 );
    if ( bottle ) { c = oneOf( r2, vec3( 0.05, 0.16, 0.05 ), vec3( 0.28, 0.12, 0.03 ), vec3( 0.55, 0.06, 0.02 ), vec3( 0.45, 0.5, 0.45 ) ); lean = vec3( x / half_, 0.0, 0.7 ); }
    float label = step( high * 0.18, p.y ) * step( p.y, high * 0.48 ); return vec4( mix( c, vec3( 0.8, 0.76, 0.66 ), label * ( sort == 11.0 ? 0.0 : 0.75 ) ), 1.0 );
  }

  vec3 behindIt( vec3 w, vec3 N, float off ) {
    vec3 T = vec3( N.z, 0.0, - N.x ); vec3 d = vec3( dot( w, T ), w.y, max( 0.03, - dot( w, N ) ) ); vec3 o = vec3( vAt, 0.0 );
    d += vec3( equal( d, vec3( 0.0 ) ) ) * 1e-5;
    float W = vRoom.x; float H = vRoom.y; float sill = vRoom.z; float sort = vRoom.w; bool shop = sort > 1.5; bool office = sort == 1.0;
    float wide = shop ? W + 0.9 : max( W + 1.4, mix( 3.0, 4.3, own( 1.0 ) ) ); float shift = shop ? 0.0 : ( own( 2.0 ) - 0.5 ) * ( wide - W - 0.7 );
    float tall = max( sill + H + 0.28, shop ? 2.9 : 2.55 ); float deep = shop ? 4.4 : mix( 2.9, 4.0, own( 3.0 ) ); float fine = off * 0.0012;
    vec3 far = ( vec3( shift + ( d.x > 0.0 ? 0.5 : - 0.5 ) * wide, d.y > 0.0 ? tall : 0.0, deep ) - o ) / d;
    Look l; l.t = min( far.x, min( far.y, far.z ) ); l.what = 0.0;
    l.n = l.t == far.z ? vec3( 0.0, 0.0, - 1.0 ) : l.t == far.x ? vec3( - sign( d.x ), 0.0, 0.0 ) : vec3( 0.0, - sign( d.y ), 0.0 );
    float lampY = tall - ( shop ? 0.05 : 0.62 ); vec3 lampAt = vec3( shift, lampY, deep * 0.5 );
    float side = own( 4.0 ) > 0.5 ? 1.0 : - 1.0;
    if ( shop ) {
      meet( o, d, vec3( W * 0.08 * side, 0.5, 2.75 ), vec3( W * 0.36, 0.5, 0.3 ), 4.0, l ); // the counter
      if ( sort != 8.0 && sort != 9.0 && sort != 13.0 ) meet( o, d, vec3( 0.0, sill * 0.5 + 0.02, 0.5 ), vec3( W * 0.5, sill * 0.5 + 0.02, 0.34 ), 5.0, l ); // and the step things are set out on
      if ( sort == 8.0 || sort == 9.0 ) for ( float i = - 1.0; i < 1.5; i ++ ) { meet( o, d, vec3( i * W * 0.32, 0.72, 1.35 ), vec3( 0.36, 0.025, 0.36 ), 1.0, l ); meet( o, d, vec3( i * W * 0.32, 0.35, 1.35 ), vec3( 0.03, 0.35, 0.03 ), 6.0, l ); for ( float s = - 1.0; s < 1.5; s += 2.0 ) { meet( o, d, vec3( i * W * 0.32 + s * 0.55, 0.23, 1.35 ), vec3( 0.19, 0.22, 0.19 ), 6.0, l ); meet( o, d, vec3( i * W * 0.32 + s * 0.72, 0.68, 1.35 ), vec3( 0.02, 0.24, 0.19 ), 6.0, l ); } }
    } else {
      float cup = shift + side * ( wide * 0.5 - 0.62 );
      meet( o, d, vec3( cup, 0.98, deep - 0.24 ), vec3( 0.58, 0.98, 0.24 ), 2.0, l ); // a cupboard
      meet( o, d, vec3( shift - side * 0.2, 0.72, deep * 0.5 ), vec3( office ? 0.7 : 0.62, 0.03, 0.42 ), office ? 1.0 : 3.0, l ); // a table, and the cloth down over it
      if ( ! office ) meet( o, d, vec3( shift - side * 0.2, 0.60, deep * 0.5 ), vec3( 0.60, 0.11, 0.40 ), 3.0, l ); else meet( o, d, vec3( shift - side * 0.2, 0.36, deep * 0.5 + 0.3 ), vec3( 0.66, 0.36, 0.02 ), 1.0, l );
      meet( o, d, vec3( shift - side * 0.2 - 0.86, 0.68, deep * 0.5 ), vec3( 0.02, 0.27, 0.2 ), 6.0, l ); meet( o, d, vec3( shift - side * 0.2 + 0.86, 0.68, deep * 0.5 ), vec3( 0.02, 0.27, 0.2 ), 6.0, l ); // and chairs to it
      meet( o, d, vec3( shift - side * ( wide * 0.5 - 0.42 ), 0.40, deep - 1.0 ), vec3( 0.42, 0.22, 0.9 ), 7.0, l ); meet( o, d, vec3( shift - side * ( wide * 0.5 - 0.09 ), 0.72, deep - 1.0 ), vec3( 0.09, 0.3, 0.9 ), 7.0, l ); // somewhere to sit
    }
    vec3 p = o + d * l.t; vec3 n = l.n; vec3 c; float glows = 0.0;

    /* What it is. */
    vec3 paper = shop ? oneOf( own( 6.0 ), vec3( 0.72, 0.70, 0.64 ), vec3( 0.62, 0.70, 0.66 ), vec3( 0.75, 0.66, 0.52 ), vec3( 0.66, 0.70, 0.74 ) ) : oneOf( own( 6.0 ), vec3( 0.68, 0.60, 0.44 ), vec3( 0.44, 0.54, 0.44 ), vec3( 0.62, 0.42, 0.36 ), vec3( 0.44, 0.52, 0.60 ) );
    if ( l.what == 0.0 ) {
      if ( n.y > 0.5 ) { // the floor: boards, and a rug
        if ( shop ) { vec2 q = p.xz / 0.4; c = mix( vec3( 0.52, 0.49, 0.44 ), vec3( 0.40, 0.36, 0.32 ), mod( floor( q.x ) + floor( q.y ), 2.0 ) ) ; }
        else { float b = p.x / 0.13; c = mix( vec3( 0.30, 0.15, 0.06 ), vec3( 0.40, 0.22, 0.09 ), any1( floor( b ) + 50.0 ) ) * ( 1.0 - 0.6 * line( fract( b ) - 0.5, 0.0, 0.0 ) ); vec2 q = p.xz - vec2( shift - side * 0.2, deep * 0.5 ); if ( own( 7.0 ) > 0.2 && abs( q.x ) < 1.15 && abs( q.y ) < 0.8 ) c = rug( q, vec2( 1.15, 0.8 ), own( 8.0 ) ); }
      } else if ( n.y < - 0.5 ) { c = vec3( 0.78, 0.76, 0.72 ); if ( shop ) { vec2 q = vec2( abs( p.x ) - W * 0.22, mod( p.z, 1.5 ) - 0.75 ); if ( abs( q.x ) < W * 0.12 && abs( q.y ) < 0.05 ) glows = 1.0; } }
      else {
        float x = n.z < - 0.5 ? p.x - shift : p.z - deep * 0.5; float room = n.z < - 0.5 ? wide : deep; c = paper;
        if ( ! shop && ! office ) { // paper, in stripes or sprigs
          float s = own( 9.0 ); vec2 q = vec2( x, p.y ) * 6.5; float f = 1.0 - smoothstep( 0.02, 0.05, fine );
          c *= s > 0.5 ? 1.0 + 0.10 * f * sign( sin( x * 34.0 ) ) : 1.0 - 0.28 * f * step( length( fract( q + vec2( 0.0, 0.5 * mod( floor( q.x ), 2.0 ) ) ) - 0.5 ), 0.2 );
        }
        if ( office && p.y < 1.25 ) c = vec3( 0.30, 0.42, 0.36 );
        if ( p.y < 0.09 ) c = vec3( 0.32, 0.18, 0.09 );
        if ( n.z < - 0.5 && ! shop ) {
          float door = - side * ( wide * 0.5 - 0.75 ) + 0.0; vec2 q = vec2( abs( x - door ), p.y );
          if ( q.x < 0.46 && q.y < 2.1 ) { c = mix( vec3( 0.52, 0.46, 0.36 ), vec3( 0.36, 0.19, 0.08 ), own( 10.0 ) ); c *= q.x > 0.39 || q.y > 2.03 ? 1.25 : ( abs( q.x - 0.0 ) < 0.27 && abs( fract( q.y / 0.98 ) - 0.5 ) < 0.38 ? 0.9 : 1.0 ); }
          else if ( ! office && own( 11.0 ) > 0.6 ) { vec2 r = vec2( x + side * - 0.25, p.y - 1.62 ); if ( abs( r.x ) < 0.62 && abs( r.y ) < 0.42 ) c = rug( r, vec2( 0.62, 0.42 ), own( 12.0 ) ); }
          else for ( float i = 0.0; i < 2.0; i ++ ) { vec2 r = abs( vec2( x + side * ( - 0.05 - i * 0.62 ), p.y - 1.62 - 0.08 * i ) ); vec2 s = vec2( 0.17 + 0.09 * own( 13.0 + i ), 0.21 ); if ( r.x < s.x && r.y < s.y ) c = r.x > s.x - 0.03 || r.y > s.y - 0.03 ? vec3( 0.20, 0.11, 0.05 ) : mix( vec3( 0.55, 0.50, 0.40 ), mix( vec3( 0.15, 0.25, 0.30 ), vec3( 0.30, 0.26, 0.12 ), own( 15.0 + i ) ), smoothstep( 0.6, 0.2, length( r / s ) ) ); }
        } else if ( ! shop && ! office && own( 16.0 ) > 0.45 && p.y > 1.15 ) { vec2 r = vec2( x + 0.2, p.y - 1.68 ); if ( abs( r.x ) < 0.95 && abs( r.y ) < 0.5 ) c = rug( r, vec2( 0.95, 0.5 ), own( 17.0 ) ); }
        if ( shop && sort != 8.0 && sort != 9.0 && sort != 13.0 && p.y > 0.25 && p.y < 2.35 ) { // shelves, to the ceiling
          float row = floor( ( p.y - 0.25 ) / 0.42 ); float up = mod( p.y - 0.25, 0.42 ); vec3 lean; c = vec3( 0.36, 0.24, 0.14 ) * 0.7;
          float kind = sort == 3.0 && row > 2.0 ? 2.0 : sort == 4.0 || sort == 5.0 || sort == 6.0 ? 2.0 : sort;
          if ( up < 0.03 || line( fract( x / 1.2 ) - 0.5, 0.012, 0.004 ) > 0.5 ) c = vec3( 0.45, 0.32, 0.20 ); else { vec4 g = goods( vec2( x, up - 0.03 ), kind, row + ( n.x == 0.0 ? 0.0 : 40.0 ), lean ); if ( g.a > 0.5 ) { c = g.rgb * ( 0.7 + 0.5 * lean.y + 0.3 * lean.z ); } }
        } else if ( ( sort == 8.0 ) && n.z < - 0.5 && p.y > 0.9 && p.y < 2.0 && fract( x / 1.5 ) > 0.18 ) c = vec3( 0.55, 0.62, 0.64 ); // looking glasses
        else if ( sort == 9.0 && n.z < - 0.5 && p.y > 1.5 && p.y < 2.2 && abs( x ) < W * 0.3 ) { vec2 q = vec2( x * 34.0, p.y * 11.0 ); vec2 l2 = fract( q ) - vec2( 0.5, 0.42 ); float r = any2( floor( q ) ); float chalk = r < 0.22 ? 0.0 : 1.0 - smoothstep( 0.05, 0.16 + fine * 9.0, abs( length( l2 * vec2( 1.0, 1.6 ) ) - 0.26 - 0.1 * r ) ) ; c = mix( vec3( 0.03, 0.05, 0.04 ), vec3( 0.6 ), chalk * step( abs( x ), W * 0.27 ) * ( 0.5 + 0.5 * r ) ); } // what there is today, in chalk
      }
    } else if ( l.what == 1.0 ) c = vec3( 0.42, 0.25, 0.12 );
    else if ( l.what == 2.0 ) { // a cupboard with the good glasses in it
      vec2 q = vec2( p.x - ( shift + side * ( wide * 0.5 - 0.62 ) ), p.y ); c = mix( vec3( 0.26, 0.12, 0.05 ), vec3( 0.42, 0.26, 0.12 ), own( 18.0 ) );
      if ( n.z < - 0.5 ) { float half_ = abs( abs( q.x ) - 0.28 ); if ( q.y > 0.85 && q.y < 1.86 && half_ < 0.23 ) { float row = floor( ( q.y - 0.85 ) / 0.33 ); float up = mod( q.y - 0.85, 0.33 ); vec3 lean; vec4 g = goods( vec2( q.x, up - 0.02 ), 10.0, row + own( 19.0 ) * 50.0, lean ); c = up < 0.02 ? c : g.a > 0.5 ? mix( g.rgb, vec3( 0.7, 0.75, 0.78 ), 0.5 ) : c * 0.5; } else c *= 1.0 - 0.45 * line( q.x, 0.004, 0.004 ) - 0.3 * line( half_ - 0.24, 0.006, 0.006 ); }
    } else if ( l.what == 3.0 ) { c = mix( vec3( 0.80, 0.78, 0.72 ), oneOf( own( 20.0 ), vec3( 0.55, 0.10, 0.10 ), vec3( 0.80, 0.78, 0.72 ), vec3( 0.20, 0.32, 0.50 ), vec3( 0.75, 0.62, 0.30 ) ), step( 0.5, n.y ) * step( 0.5, fract( p.x * 7.0 ) ) * step( 0.5, fract( p.z * 7.0 ) ) ); }
    else if ( l.what == 4.0 ) { // a counter, with a glass front if there is something to see in it
      c = oneOf( own( 21.0 ), vec3( 0.40, 0.26, 0.15 ), vec3( 0.70, 0.68, 0.62 ), vec3( 0.24, 0.36, 0.34 ), vec3( 0.52, 0.36, 0.22 ) );
      if ( n.z < - 0.5 && p.y > 0.38 && p.y < 0.92 && ( sort == 3.0 || sort == 4.0 || sort == 5.0 ) ) { float up = mod( p.y - 0.38, 0.27 ); vec3 lean; vec4 g = goods( vec2( p.x, up - 0.015 ), sort == 5.0 ? 4.0 : sort, floor( ( p.y - 0.38 ) / 0.27 ), lean ); c = vec3( 0.55, 0.58, 0.58 ); if ( g.a > 0.5 ) c = sort == 5.0 ? mix( vec3( 0.45, 0.06, 0.06 ), vec3( 0.75, 0.55, 0.48 ), any2( floor( p.xy * 30.0 ) ) ) : g.rgb; glows = 0.12; }
      if ( n.y > 0.5 ) c = vec3( 0.62, 0.60, 0.56 );
    } else if ( l.what == 5.0 ) c = mix( vec3( 0.72, 0.69, 0.62 ), vec3( 0.42, 0.28, 0.16 ), step( n.y, 0.5 ) );
    else if ( l.what == 7.0 ) c = oneOf( own( 22.0 ), vec3( 0.34, 0.10, 0.08 ), vec3( 0.16, 0.22, 0.32 ), vec3( 0.40, 0.32, 0.20 ), vec3( 0.18, 0.26, 0.16 ) );
    else c = vec3( 0.22, 0.12, 0.06 );

    /* What light there is on it. From the window, as much of the sky as it can see of that; */
    vec3 outside = ( airAt( normalize( vec3( N.x, 0.9, N.z ) ), 5.0 ) * 0.55 + airGround * 0.45 ) * airHaze.z;
    float area = W * H; vec3 to = vec3( 0.0, sill + H * 0.55, 0.0 ) - p; float r2 = dot( to, to ) + 0.05; vec3 way = to / sqrt( r2 );
    float seen = area * max( dot( n, way ) * 0.85 + 0.15, 0.0 ) * max( - way.z, 0.0 ) / ( 3.1416 * r2 + area * 0.5 );
    vec3 light = outside * ( 1.5 * seen + 0.035 * area / ( 0.6 + 0.4 * area ) );
    // in the corners, less of any;
    vec3 near = vec3( wide * 0.5 - abs( p.x - shift ), min( p.y, tall - p.y ), deep - p.z ) + abs( n ) * 9.0; light *= 0.45 + 0.55 * smoothstep( 0.0, 0.55, min( near.x, min( near.y, near.z ) ) );
    // from the sun, if it is round this side;
    #if NUM_DIR_LIGHTS > 0
      vec3 sun = inverseTransformDirection( directionalLights[ 0 ].direction, viewMatrix ); vec3 s = vec3( dot( sun, T ), sun.y, - dot( sun, N ) );
      vec3 beam = directionalLights[ 0 ].color * 0.3183;
      if ( s.z < - 0.05 && l.what != 2.0 ) { vec2 q = ( p + s * ( p.z / - s.z ) ).xy - vec2( 0.0, sill + H * 0.5 ); vec2 in_ = smoothstep( vec2( 0.0 ), vec2( 0.05 + 0.02 * p.z ), vec2( W, H ) * 0.5 - 0.1 - abs( q ) ); light += beam * max( dot( n, s ), 0.0 ) * in_.x * in_.y * smoothstep( 0.02, 0.07, abs( q.x ) ) * 0.8; }
    #endif
    // and from the lamp.
    float v = vWhose; bool telly = ! shop && ! office && fract( v * 23.0 ) > 0.86; float on = shop ? max( uOpen, 1.0 - smoothstep( uLit - 0.02, uLit + 0.001, v ) ) : 1.0 - smoothstep( uLit - 0.02, uLit + 0.001, v );
    vec3 lamp = shop ? vec3( 1.0, 0.86, 0.66 ) : telly ? vec3( 0.32, 0.52, 1.0 ) * ( 0.75 + 0.25 * sin( uTime * 2.3 + sin( uTime * 5.1 + v * 90.0 ) * 1.7 ) ) : office ? vec3( 1.0, 0.86, 0.68 ) : mix( vec3( 1.0, 0.50, 0.17 ), vec3( 1.0, 0.64, 0.32 ), fract( v * 11.0 ) );
    float power = on * uGlow * ( shop ? 2.3 : 2.9 ); if ( telly ) lampAt = vec3( shift, 1.1, deep * 0.55 );
    vec3 toLamp = lampAt - p; float l2 = dot( toLamp, toLamp ); light += lamp * power * ( 0.10 + 0.55 * max( dot( n, toLamp / sqrt( l2 ) ), 0.0 ) / ( 0.45 + l2 * ( shop ? 0.22 : 0.42 ) ) );
    vec3 c2 = c * light + lamp * power * glows * 0.9;

    /* The lamp itself, on its flex. */
    if ( ! shop && ! telly ) {
      vec3 a = o - lampAt; vec3 e = vec3( 1.0 / 0.2, 1.0 / 0.13, 1.0 / 0.2 ); vec3 ae = a * e; vec3 de = d * e; float A = dot( de, de ); float B = dot( ae, de ); float C = dot( ae, ae ) - 1.0; float D = B * B - A * C;
      if ( D > 0.0 ) { float t = ( - B - sqrt( D ) ) / A; if ( t > 0.0 && t < l.t ) { vec3 q = ae + de * t; l.t = t; c2 = mix( vec3( 0.75, 0.68, 0.55 ), vec3( 0.62, 0.30, 0.18 ), own( 23.0 ) ) * ( outside * 0.16 + lamp * power * ( 0.75 + 0.35 * - q.y ) ); } }
      vec2 f = o.xz - lampAt.xz; float t = lampAt.z / d.z - o.z / d.z; vec3 q = o + d * t; if ( t < l.t && abs( q.x - lampAt.x ) < 0.006 + fine && q.y > lampAt.y ) c2 *= 0.4;
    }

    /* Set out in the shop's window. */
    if ( shop && sort != 8.0 && sort != 9.0 && sort != 13.0 ) {
      for ( float i = 1.0; i >= 0.0; i -- ) { float t = ( 0.32 + 0.3 * i ) / d.z; vec3 q = o + d * t; float base = sill + 0.04; if ( t < l.t && abs( q.x ) < W * 0.5 && q.y > base ) { vec3 lean; vec4 g = goods( vec2( q.x + 0.07 * i, q.y - base ), sort == 5.0 ? 2.0 : sort, 60.0 + i, lean ); if ( g.a > 0.5 ) { c2 = g.rgb * ( outside * ( 0.30 + 0.25 * lean.y + 0.2 * lean.z ) + lamp * power * ( 0.18 + 0.2 * max( lean.y, 0.0 ) ) ); l.t = t; } } }
      if ( sort == 5.0 ) { float t = 0.9 / d.z; vec3 q = o + d * t; float i = floor( q.x / 0.42 ); float x = ( fract( q.x / 0.42 ) - 0.5 ) * 0.42; float h = 2.25 - q.y; float w2 = 0.05 + 0.05 * smoothstep( 0.1, 0.6, h ); // hung up in a row
        if ( t < l.t && any1( i + 70.0 ) > 0.35 && h > 0.0 && h < 0.75 && abs( x ) < ( h < 0.12 ? 0.006 : w2 ) ) c2 = mix( vec3( 0.40, 0.09, 0.07 ), vec3( 0.72, 0.55, 0.45 ), smoothstep( 0.3, 0.7, any2( floor( vec2( x * 40.0, h * 14.0 ) ) ) ) ) * ( outside * 0.25 + lamp * power * 0.22 ); }
    }

    /* Curtains: nets, and heavy ones drawn back, or across at night. */
    if ( ! shop ) {
      vec3 q = o + d * ( 0.13 / d.z ); float hem = own( 24.0 ) > 0.3 ? sill - 0.75 : sill - 0.12; float half_ = W * 0.5; float folds = 1.0 - smoothstep( 0.012, 0.04, fine );
      // By day it hangs in what comes in; by night it glows with what is in there.
      vec3 fromIn = lamp * power * 0.16 / ( 0.5 + 0.35 * dot( lampAt - q, lampAt - q ) ) * 2.6;
      if ( q.y > hem && own( 25.0 ) > ( office ? 0.7 : 0.22 ) ) { // nets
        float f = sin( q.x * 74.0 + 2.0 * sin( q.x * 9.0 ) ); float lace = smoothstep( 0.32, 0.18, abs( length( fract( vec2( q.x, q.y ) * 8.0 ) - 0.5 ) - 0.27 ) ) * folds;
        float a = mix( 0.36, 0.74, own( 37.0 ) ) + 0.13 * f * folds + 0.16 * lace * step( q.y, sill + H * 0.45 ); c2 = mix( c2, vec3( 0.80, 0.79, 0.75 ) * ( outside * ( 0.78 + 0.13 * f * folds ) + fromIn ), a );
      }
      float shut = uGlow > 0.6 && own( 26.0 ) < 0.42 ? 0.985 : mix( 0.10, 0.42, own( 27.0 ) ); float in_ = half_ + 0.16 - abs( q.x );
      if ( own( 28.0 ) > 0.18 && ! office && in_ < shut * ( half_ + 0.16 ) && q.y > hem ) { // and heavy ones
        float f = sin( q.x * 52.0 + 3.0 * sin( q.x * 5.0 + own( 29.0 ) * 6.0 ) ); vec3 cloth = oneOf( own( 30.0 ), vec3( 0.42, 0.10, 0.08 ), vec3( 0.52, 0.40, 0.22 ), vec3( 0.16, 0.28, 0.22 ), vec3( 0.55, 0.50, 0.42 ) );
        if ( own( 31.0 ) > 0.6 ) cloth = mix( cloth, vec3( 0.62, 0.55, 0.42 ), step( length( fract( q.xy * vec2( 7.0, 6.0 ) ) - 0.5 ), 0.24 ) );
        c2 = cloth * ( outside * ( 0.40 + 0.18 * f * folds ) + fromIn * 1.1 * ( 1.0 + 0.25 * f * folds ) );
      }
      /* Something growing on the sill. */
      if ( ! office && own( 32.0 ) > 0.55 ) for ( float i = 0.0; i < 2.0; i ++ ) {
        vec3 g = o + d * ( 0.055 / d.z ) - vec3( ( own( 33.0 + i ) - 0.5 ) * W * 0.7, sill + 0.1, 0.0 );
        if ( g.y > 0.0 && g.y < 0.11 && abs( g.x ) < 0.048 + 0.2 * g.y ) c2 = vec3( 0.42, 0.17, 0.08 ) * ( outside * ( 0.5 - 4.0 * abs( g.x ) ) + fromIn * 0.3 );
        else { vec2 leaf = floor( g.xy * 46.0 ); float r = any2( leaf + own( 35.0 ) * 40.0 ); if ( length( ( g.xy - vec2( 0.0, 0.2 ) ) / vec2( 0.13, 0.115 ) ) < 0.72 + 0.4 * r && g.y > 0.08 ) c2 = ( r > 0.80 ? oneOf( own( 36.0 + i ), vec3( 0.62, 0.05, 0.06 ), vec3( 0.75, 0.30, 0.42 ), vec3( 0.80, 0.76, 0.70 ), vec3( 0.62, 0.05, 0.06 ) ) : mix( vec3( 0.05, 0.12, 0.03 ), vec3( 0.14, 0.27, 0.07 ), r ) ) * ( outside * 0.55 + fromIn * 0.3 ); }
      }
    }
    return c2;
  }`;

/** The glass. `u` is townlook.js's numbers. */
export function buildPanes(u) {
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, name: 'khoni-panes', roughness: 0.03, metalness: 0 });
  glass.defines = { ...glass.defines, PANES: 1 };
  glass.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uLit: u.uLit, uGlow: u.uGlow, uOpen: u.uOpen, uTime: u.uTime });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_PARS}`)
      .replace('#include <lights_pars_begin>', `#include <lights_pars_begin>\n${FRAGMENT_ROOMS}`)
      .replace('#include <color_fragment>', 'diffuseColor = vec4( vec3( 0.012 ), 1.0 );') // but for the dust on it
      // Two panes, two faces to each: about a tenth of what is in front of it, and more from the side.
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n\tmaterial.specularColor = vec3( 0.10 );')
      .replace('#include <emissivemap_fragment>', /* glsl */`
        vec3 outOf = vStands - cameraPosition; float off = length( outOf ); vec3 facing = normalize( vOut );
        float grazing = 1.0 - clamp( - dot( outOf / off, facing ), 0.0, 1.0 );
        totalEmissiveRadiance += behindIt( outOf / off, facing, off ) * ( 0.90 - 0.85 * pow( grazing, 4.0 ) );`);
  };
  return glass;
}
