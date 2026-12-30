/* surfaces.js — what everything is made of.
 *
 * A face of the town has a colour, and it had nothing else: a wall was one
 * flat beige from the ground to the eaves. Here is what a plastered wall is,
 * and a brick one, and a road: how its colour varies, how its surface stands
 * up and lies down, how much it shines, and in what order its paint comes off.
 *
 * None of it is a photograph and none of it is fetched. Each is drawn on the
 * graphics card once, as the game starts, from a sheet of random numbers, and
 * repeats every metre or three without a seam. There are two pictures of each,
 * kept in two stacks of them:
 *
 *   tint   what to multiply the face's own colour by (128 is once), and how
 *          high that point stands
 *   form   which way the surface leans there, how rough it is, and its cover:
 *          where that is low is where the paint goes first
 *
 * What a face is made of goes by what colour it was painted, since the town's
 * palettes were made that way to begin with: see madeOf(). A machine without a
 * graphics card has none of this, and draws the colours.
 */
import * as THREE from 'three';
import { WET_PARS, wetness } from './rain.js';

/* -------------------------------------------------------------------- */
/* What there is                                                         */
/* -------------------------------------------------------------------- */

/* The pictures, in the order they are stacked, and how many metres of the
   thing one of them shows. */
export const SHEETS = {
  plain: 1.5, plaster: 3, brick: 2, rubble: 2.4, rock: 1.2, block: 2, concrete: 3, sheet: 2, tile: 2, boards: 2, wood: 1.5,
  painted: 1.5, iron: 1.5, asphalt: 2, gravel: 2, paving: 2.4, soil: 2, earth: 3, grass: 1.6, straw: 1.2, leaf: 1.2, bark: 1, cloth: 1, flags: 3,
};
const SHEET_NAMES = Object.keys(SHEETS);

/* What things are made of. Each is one of those pictures, and how it ages:
   `under` is what shows where the cover is gone; `wear` how much of it is gone
   everywhere, and `more` how much more in the worst places; `damp` how much a
   wall of it draws up out of the ground, and streaks; `moss` what grows on the
   top of it. `along` is which way round it goes: with the grain along the
   longest side of a thing, unless it says 'level' or 'up'. */
export const STUFF = {
  plain: { sheet: 'plain' },
  plaster: { sheet: 'plaster', under: '#b3a898', wear: -0.12, more: 0.4, damp: 1, along: 'level' },
  brick: { sheet: 'brick', under: '#b9ae9d', wear: 0.2, damp: 0.7, moss: 0.3, along: 'level' },
  rubble: { sheet: 'rubble', under: '#8f8777', wear: 0.2, damp: 0.5, moss: 0.7, along: 'level' },
  rock: { sheet: 'rock', under: '#6f745a', wear: 0.1, more: 0.25, damp: 0.4, moss: 0.6, along: 'level' },
  block: { sheet: 'block', under: '#98938a', wear: 0.2, damp: 0.8, moss: 0.4, along: 'level' },
  ashlar: { sheet: 'block', under: '#a89c82', wear: 0.2, damp: 0.6, moss: 0.3, along: 'level' },
  concrete: { sheet: 'concrete', under: '#77736a', wear: -0.06, more: 0.26, damp: 0.7, moss: 0.35, along: 'level' },
  sheet: { sheet: 'sheet', under: '#7d4a2c', wear: -0.02, more: 0.4, along: 'level' },
  slate: { sheet: 'sheet', under: '#5f6152', wear: 0.05, more: 0.25, moss: 0.5, along: 'level' },
  tile: { sheet: 'tile', under: '#5d4a3c', wear: 0.04, more: 0.08, moss: 0.45, along: 'level' },
  boards: { sheet: 'boards', under: '#77695a', wear: -0.02, more: 0.36, damp: 0.6, along: 'level' },
  planks: { sheet: 'boards', under: '#77695a', wear: -0.02, more: 0.36, damp: 0.6, along: 'up' },
  wood: { sheet: 'wood', under: '#5d5044', wear: 0.02, more: 0.14, damp: 0.3 },
  painted: { sheet: 'painted', under: '#8f8270', wear: -0.08, more: 0.36, damp: 0.3 },
  iron: { sheet: 'iron', under: '#77452a', wear: -0.08, more: 0.36, damp: 0.2 },
  asphalt: { sheet: 'asphalt', under: '#3f3e3c', wear: 0.2, along: 'level' },
  line: { sheet: 'asphalt', under: '#6d6c6a', wear: 0.3, more: 0.25, along: 'level' },
  gravel: { sheet: 'gravel', under: '#8b7452', wear: 0.2, more: 0.2, along: 'level' },
  paving: { sheet: 'paving', under: '#6c6a55', wear: 0.2, moss: 0.25, along: 'level' },
  soil: { sheet: 'soil', along: 'level' },
  earth: { sheet: 'earth', along: 'level' },
  grass: { sheet: 'grass', under: '#6d5f40', wear: 0.05, more: 0.2, along: 'level' },
  straw: { sheet: 'straw', under: '#7a6238', wear: 0.12, along: 'level' },
  leaf: { sheet: 'leaf', along: 'level' },
  bark: { sheet: 'bark', moss: 0.2 },
  cloth: { sheet: 'cloth', along: 'level' },
  flags: { sheet: 'flags', under: '#6f6549', wear: 0.2, more: 0.1, moss: 0.2, along: 'level' },
};
export const STUFF_NAMES = Object.keys(STUFF);

/* What each colour is a colour of. */
const made = new Map();
/** These colours are what `name` is painted, wherever they are used. */
export function madeOf(name, ...hexes) {
  const id = STUFF_NAMES.indexOf(name);
  if (id < 0) throw new Error(`nothing is made of ${name}`);
  for (const hex of hexes.flat()) made.set(hex, id);
}
export const stuffOf = (hex) => made.get(hex) ?? 0;
/** Steps to a sheet, in what a corner says of where it was cut from. */
export const FINE = 1024;

/* -------------------------------------------------------------------- */
/* Drawing them                                                          */
/* -------------------------------------------------------------------- */

const DRAW = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D dice;
in vec2 at;
layout( location = 0 ) out vec4 outTint; // and how high it stands, in metres
layout( location = 1 ) out vec4 outForm; // how rough, and how well covered

/* Four random numbers for a square of a sheet that comes round again. */
vec4 rnd( ivec2 c, ivec2 per, int seed ) {
  c = ( ( c % per ) + per ) % per;
  return texelFetch( dice, ( c + ivec2( seed * 37, seed * 91 ) ) & 255, 0 );
}
vec4 soft( vec2 p, ivec2 per, int seed ) {
  ivec2 i = ivec2( floor( p ) );
  vec2 f = fract( p );
  f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
  return mix( mix( rnd( i, per, seed ), rnd( i + ivec2( 1, 0 ), per, seed ), f.x ),
    mix( rnd( i + ivec2( 0, 1 ), per, seed ), rnd( i + ivec2( 1, 1 ), per, seed ), f.x ), f.y );
}
/* Rough at every size at once. About a half, seldom under a quarter. */
vec4 rough( vec2 u, ivec2 per, int times, float keep, int seed ) {
  vec4 s = vec4( 0.0 );
  float amp = 1.0;
  float sum = 0.0;
  for ( int o = 0; o < 7; o ++ ) {
    if ( o >= times ) break;
    s += amp * soft( u * vec2( per ), per, seed + o );
    sum += amp;
    amp *= keep;
    per *= 2;
  }
  return s / sum;
}
float wide( float v, float k ) { return clamp( ( v - 0.5 ) * k + 0.5, 0.0, 1.0 ); }

/* A floor of stones: the one this point is in. */
struct Stone { float edge; float near; vec2 to; vec4 id; };
Stone stones( vec2 p, ivec2 per, float loose, int seed ) {
  ivec2 i = ivec2( floor( p ) );
  vec2 f = fract( p );
  Stone s;
  s.near = 9.0;
  ivec2 which = ivec2( 0 );
  for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) {
    ivec2 g = ivec2( x, y );
    vec2 v = vec2( g ) + 0.5 + ( rnd( i + g, per, seed ).xy - 0.5 ) * loose - f;
    float d = dot( v, v );
    if ( d < s.near ) { s.near = d; s.to = v; which = g; }
  }
  s.edge = 9.0;
  for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) {
    ivec2 g = which + ivec2( x, y );
    if ( x == 0 && y == 0 ) continue;
    vec2 v = vec2( g ) + 0.5 + ( rnd( i + g, per, seed ).xy - 0.5 ) * loose - f;
    s.edge = min( s.edge, dot( 0.5 * ( s.to + v ), normalize( v - s.to ) ) );
  }
  s.near = sqrt( s.near );
  s.id = rnd( i + which, per, seed + 7 );
  return s;
}

/* A heap of long thin things lying every way: blades, straws, leaves. What is
   on top here: how high, how far across it, how far along it, and which. */
struct Blade { float high; float across; float along; vec4 id; };
Blade heap( vec2 u, ivec2 per, float reach, float breadth, int seed ) {
  Blade b;
  b.high = 0.0; b.across = 0.0; b.along = 0.0; b.id = vec4( 0.5 );
  for ( int l = 0; l < 4; l ++ ) {
    vec2 p = u * vec2( per );
    ivec2 i = ivec2( floor( p ) );
    vec2 f = fract( p );
    for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) {
      ivec2 g = ivec2( x, y );
      vec4 r = rnd( i + g, per, seed + l * 5 );
      vec4 q = rnd( i + g, per, seed + l * 5 + 2 );
      vec2 v = f - vec2( g ) - r.xy;
      float a = r.z * 6.2831853;
      vec2 d = vec2( cos( a ), sin( a ) );
      float t = dot( v, d ) / ( reach * ( 0.6 + 0.4 * q.y ) );
      float s = dot( v, vec2( - d.y, d.x ) ) + ( t * t - 0.3 ) * ( q.z - 0.5 ) * reach * 0.5;
      float w = breadth * ( 1.0 - t * t );
      if ( abs( t ) >= 1.0 || abs( s ) >= w ) continue;
      float high = ( float( l ) + r.w ) * 0.2 + 0.2 * ( 1.0 - s * s / ( w * w ) );
      if ( high > b.high ) { b.high = high; b.across = s / w; b.along = t; b.id = q; }
    }
    per += ivec2( 5, 7 );
  }
  return b;
}

/* Bricks, blocks and slabs: which, and how far in from its edge, in metres. */
vec4 laid( vec2 u, ivec2 n, float shift, float size, out vec4 id ) {
  vec2 p = u * vec2( n );
  p.x += shift * mod( floor( p.y ), 2.0 );
  vec2 f = fract( p );
  id = rnd( ivec2( floor( p ) ), n, 3 );
  vec2 in_ = min( f, 1.0 - f ) * size / vec2( n );
  return vec4( in_, f );
}

void main() {
  vec2 u = at;
  vec3 tint = vec3( 1.0 );
  float h = 0.0;      // metres
  float r = 0.9;
  float cover = 1.0;
  vec4 big = rough( u, ivec2( 3 ), 5, 0.5, 1 );
  vec4 grit = soft( u * 220.0, ivec2( 220 ), 9 );

  #if SHEET == 0 // plain
    vec4 n = rough( u, ivec2( 12 ), 4, 0.55, 5 );
    h = 0.0012 * n.x;
    tint *= 0.95 + 0.10 * big.y;
    r = 0.62 + 0.12 * n.y;
  #elif SHEET == 1 // plaster
    vec2 w = u + ( big.xy - 0.5 ) * 0.08;
    vec4 trowel = rough( w, ivec2( 9, 24 ), 3, 0.5, 5 );
    float line = abs( rough( w, ivec2( 4 ), 4, 0.55, 21 ).x - 0.5 );
    float crack = ( 1.0 - smoothstep( 0.0, 0.006, line ) ) * smoothstep( 0.5, 0.6, big.w );
    h = 0.010 * big.x + 0.0045 * trowel.x + 0.0012 * grit.x - 0.004 * crack;
    tint *= ( 0.86 + 0.28 * big.y ) * ( 0.95 + 0.10 * trowel.y ) * ( 1.0 - 0.35 * crack );
    tint *= mix( vec3( 1.03, 1.0, 0.95 ), vec3( 0.97, 1.0, 1.04 ), trowel.z );
    r = 0.90 + 0.08 * trowel.w;
    cover = wide( rough( u, ivec2( 3 ), 6, 0.55, 31 ).x, 2.6 ) - 0.2 * crack;
  #elif SHEET == 2 // brick
    vec4 id;
    vec4 e = laid( u, ivec2( 8, 24 ), 0.5, 2.0, id );
    vec4 n = rough( u, ivec2( 36 ), 3, 0.55, 4 );
    float body = smoothstep( 0.002, 0.009, min( e.x, e.y ) + ( n.x - 0.5 ) * 0.008 );
    h = body * ( 0.008 + 0.004 * id.x ) + 0.004 * n.y;
    tint = mix( vec3( 1.0 ), ( 0.68 + 0.55 * id.y ) * mix( vec3( 1.10, 0.96, 0.88 ), vec3( 0.90, 1.0, 1.10 ), id.z ) * ( 0.84 + 0.32 * n.z ), body );
    r = 0.88 + 0.1 * n.w;
    cover = body * ( 0.55 + 0.6 * n.x );
  #elif SHEET == 3 // rubble, set in mortar
    vec4 n = rough( u, ivec2( 18 ), 4, 0.55, 8 );
    Stone s = stones( u * vec2( 8, 11 ) + ( rough( u, ivec2( 9 ), 2, 0.5, 2 ).xy - 0.5 ) * 0.7, ivec2( 8, 11 ), 0.75, 3 );
    float body = smoothstep( 0.03, 0.15, s.edge + ( n.w - 0.5 ) * 0.08 );
    h = body * ( 0.022 + 0.022 * s.id.x + dot( s.to, s.id.yz - 0.5 ) * 0.03 ) + 0.014 * n.x;
    tint = mix( vec3( 1.0 ), ( 0.6 + 0.75 * s.id.w ) * mix( vec3( 1.10, 1.0, 0.86 ), vec3( 0.94, 1.0, 1.04 ), s.id.y ) * ( 0.75 + 0.5 * n.z ), body );
    r = 0.9 + 0.08 * n.y;
    cover = body * 0.9;
  #elif SHEET == 4 // the face of one stone
    vec4 n = rough( u, ivec2( 6 ), 6, 0.58, 8 );
    Stone s = stones( u * 5.0 + ( n.xy - 0.5 ) * 1.4, ivec2( 5 ), 0.9, 3 );
    h = 0.030 * n.x + dot( s.to, s.id.yz - 0.5 ) * 0.05 + 0.002 * grit.x;
    tint *= ( 0.6 + 0.8 * n.y ) * ( 0.9 + 0.2 * s.id.w ) * mix( vec3( 1.06, 1.0, 0.9 ), vec3( 0.95, 1.0, 1.04 ), n.z );
    r = 0.9;
    cover = wide( rough( u, ivec2( 5 ), 5, 0.6, 31 ).x, 2.4 );
  #elif SHEET == 5 // concrete blocks
    vec4 id;
    vec4 e = laid( u, ivec2( 5, 10 ), 0.5, 2.0, id );
    vec4 n = rough( u, ivec2( 50 ), 3, 0.6, 4 );
    float body = smoothstep( 0.003, 0.012, min( e.x, e.y ) + ( n.x - 0.5 ) * 0.008 );
    h = body * ( 0.008 + 0.004 * id.x ) + 0.006 * n.y - 0.004 * smoothstep( 0.62, 0.7, n.z );
    tint = mix( vec3( 1.0 ), vec3( 0.84 + 0.3 * id.y ) * ( 0.8 + 0.4 * n.w ), body );
    r = 0.95;
    cover = body * ( 0.6 + 0.5 * n.x );
  #elif SHEET == 6 // concrete, cast
    vec4 n = rough( u, ivec2( 14 ), 5, 0.55, 8 );
    float pit = smoothstep( 0.76, 0.88, soft( u * 150.0, ivec2( 150 ), 12 ).x ); // bubbles in it
    float line = abs( rough( u + ( big.zw - 0.5 ) * 0.1, ivec2( 3 ), 4, 0.5, 21 ).x - 0.5 );
    float crack = ( 1.0 - smoothstep( 0.0, 0.004, line ) ) * smoothstep( 0.52, 0.6, big.z );
    h = 0.006 * big.x + 0.005 * n.x - 0.0022 * pit - 0.006 * crack + 0.001 * grit.y;
    tint *= ( 0.78 + 0.44 * big.y ) * ( 0.88 + 0.24 * n.y ) * ( 1.0 - 0.4 * crack ) * ( 1.0 - 0.2 * pit );
    tint *= mix( vec3( 1.04, 1.0, 0.94 ), vec3( 0.97, 1.0, 1.03 ), n.z );
    r = 0.88 + 0.1 * n.w;
    cover = wide( rough( u, ivec2( 4 ), 6, 0.6, 31 ).x, 2.4 );
  #elif SHEET == 7 // sheet iron, in ridges up the slope
    float x = abs( fract( u.x * 10.0 ) - 0.5 ) * 2.0;
    float ridge = ( 1.0 - smoothstep( 0.42, 0.62, x ) );
    vec4 n = rough( u, ivec2( 5 ), 5, 0.55, 8 );
    vec4 run = rough( u, ivec2( 36, 2 ), 4, 0.6, 14 );
    float lap = fract( u.y + 0.25 + 0.004 * ( n.x - 0.5 ) );
    float over = smoothstep( 0.0, 0.004, lap );
    vec2 screw = vec2( ( fract( u.x * 5.0 + 0.5 ) - 0.5 ) * 0.4, ( lap - 0.03 ) * 2.0 );
    float head = 1.0 - smoothstep( 0.008, 0.013, length( screw ) );
    h = 0.020 * ridge + 0.004 * over * ( 1.0 - lap ) + 0.004 * head + 0.003 * n.x;
    tint *= ( 0.86 + 0.28 * n.y ) * ( 0.88 + 0.24 * run.y ) * mix( 0.72, 1.0, smoothstep( 0.0, 0.025, lap ) ) * ( 0.94 + 0.1 * ridge );
    r = 0.42 + 0.3 * n.z;
    cover = wide( n.w * 0.5 + run.x * 0.5, 3.2 ) * ( 0.55 + 0.45 * smoothstep( 0.0, 0.22, lap + 0.1 * run.z ) ) * ( 1.0 - 0.7 * ( 1.0 - smoothstep( 0.012, 0.03, length( screw * vec2( 1.0, 0.4 ) ) ) ) );
  #elif SHEET == 8 // roof tiles
    vec2 p = u * vec2( 9, 6 );
    vec4 id = rnd( ivec2( floor( p ) ), ivec2( 9, 6 ), 3 );
    vec2 f = fract( p );
    vec4 n = rough( u, ivec2( 24 ), 4, 0.55, 8 );
    float round_ = sqrt( max( 0.0, 1.0 - pow( abs( f.x - 0.42 ) / 0.42, 2.0 ) ) );
    h = 0.030 * ( 1.0 - f.y ) + 0.034 * round_ + 0.003 * n.x + 0.006 * id.x;
    tint *= ( 0.68 + 0.6 * id.y ) * mix( vec3( 1.08, 0.97, 0.9 ), vec3( 0.93, 1.0, 1.05 ), id.z ) * ( 0.8 + 0.4 * n.y );
    tint *= mix( 0.45, 1.0, smoothstep( 0.0, 0.10, f.y ) ) * mix( 0.55, 1.0, smoothstep( 0.0, 0.3, round_ ) );
    r = 0.8 + 0.15 * n.z;
    cover = wide( n.w, 2.0 ) * smoothstep( 0.0, 0.12, f.y + 0.1 );
  #elif SHEET == 9 // boards, side by side
    float row = floor( u.y * 16.0 );
    float f = fract( u.y * 16.0 );
    vec4 id = rnd( ivec2( 0, int( row ) ), ivec2( 1, 16 ), 3 );
    vec2 w = vec2( u.x + id.x, u.y );
    vec4 grain = rough( w + vec2( 0.0, ( big.x - 0.5 ) * 0.03 ), ivec2( 3, 120 ), 3, 0.6, 5 );
    float in_ = min( f, 1.0 - f ) * 0.125;
    float butt = abs( fract( u.x + id.y ) - 0.5 ) * 2.0;
    float gap = smoothstep( 0.001, 0.006, min( in_, butt ) );
    h = gap * ( 0.010 + 0.006 * id.z ) + 0.0022 * grain.x + ( f - 0.5 ) * 0.004 * ( id.w - 0.5 );
    tint *= mix( 0.35, 1.0, gap ) * ( 0.78 + 0.44 * id.y ) * ( 0.74 + 0.52 * grain.y );
    r = 0.78 + 0.18 * grain.z;
    cover = wide( rough( w, ivec2( 3, 30 ), 4, 0.6, 31 ).x, 2.6 );
  #elif SHEET == 10 // a piece of timber
    Stone k = stones( u * vec2( 3, 9 ), ivec2( 3, 9 ), 0.9, 3 );
    float knot = k.id.x > 0.72 ? exp( - dot( k.to * vec2( 5.0, 3.6 ), k.to * vec2( 5.0, 3.6 ) ) ) : 0.0;
    vec2 w = u + vec2( 0.0, ( big.x - 0.5 ) * 0.05 + knot * 0.05 * sign( k.to.y ) );
    vec4 grain = rough( w, ivec2( 2, 60 ), 4, 0.62, 5 );
    float split = ( 1.0 - smoothstep( 0.0, 0.02, abs( rough( w, ivec2( 2, 22 ), 3, 0.5, 17 ).x - 0.5 ) ) ) * smoothstep( 0.5, 0.62, big.w );
    h = 0.0035 * grain.x - 0.004 * split + 0.002 * knot;
    tint *= ( 0.62 + 0.76 * grain.y ) * ( 0.85 + 0.3 * big.y ) * ( 1.0 - 0.45 * knot ) * ( 1.0 - 0.5 * split );
    tint *= mix( vec3( 1.06, 0.99, 0.9 ), vec3( 0.95, 1.0, 1.05 ), grain.z );
    r = 0.8 + 0.18 * grain.w;
    cover = wide( rough( u, ivec2( 3, 9 ), 5, 0.6, 31 ).x, 2.0 );
  #elif SHEET == 11 // the same, painted
    vec4 grain = rough( u + vec2( 0.0, ( big.x - 0.5 ) * 0.04 ), ivec2( 2, 50 ), 4, 0.6, 5 );
    h = 0.0016 * grain.x + 0.001 * big.z;
    tint *= ( 0.91 + 0.18 * big.y ) * ( 0.94 + 0.12 * grain.y );
    r = 0.52 + 0.24 * grain.z;
    cover = wide( rough( u, ivec2( 4, 14 ), 5, 0.62, 31 ).x, 2.7 );
  #elif SHEET == 12 // iron, painted
    vec4 n = rough( u, ivec2( 16 ), 5, 0.6, 5 );
    h = 0.0022 * n.x + 0.002 * big.x;
    tint *= ( 0.90 + 0.2 * big.y ) * ( 0.93 + 0.14 * n.y );
    r = 0.42 + 0.26 * n.z;
    cover = wide( rough( u, ivec2( 5 ), 6, 0.66, 31 ).x, 2.8 );
  #elif SHEET == 13 // tarmac
    Stone s = stones( u * 96.0, ivec2( 96 ), 0.95, 3 );
    Stone k = stones( u * 3.0 + ( rough( u, ivec2( 6 ), 5, 0.6, 12 ).xy - 0.5 ) * 1.3, ivec2( 3 ), 0.9, 11 );
    float crack = ( 1.0 - smoothstep( 0.004, 0.022, k.edge ) ) * smoothstep( 0.44, 0.56, big.w );
    h = 0.006 * ( 1.0 - smoothstep( 0.1, 0.6, s.near ) ) * ( 0.4 + s.id.x ) + 0.006 * big.x - 0.012 * crack;
    tint *= ( 0.80 + 0.40 * big.y ) * ( 0.72 + 0.56 * s.id.y ) * ( 1.0 - 0.55 * crack );
    tint *= mix( vec3( 1.04, 1.0, 0.95 ), vec3( 0.97, 1.0, 1.04 ), s.id.z );
    r = 0.86 + 0.12 * s.id.w;
    cover = ( 0.35 + 0.65 * wide( rough( u, ivec2( 10 ), 5, 0.65, 31 ).x, 2.4 ) ) * ( 1.0 - crack );
  #elif SHEET == 14 // stones trodden into dirt
    vec4 n = rough( u, ivec2( 8 ), 5, 0.6, 8 );
    Stone a = stones( u * 22.0 + ( n.xy - 0.5 ), ivec2( 22 ), 0.95, 3 );
    Stone b = stones( u * 56.0, ivec2( 56 ), 0.95, 6 );
    float ka = ( 1.0 - smoothstep( 0.25, 0.42, a.near ) ) * step( 0.45, a.id.x );
    float kb = ( 1.0 - smoothstep( 0.25, 0.45, b.near ) ) * step( 0.25, b.id.x ) * ( 1.0 - ka );
    h = 0.012 * n.x + ka * 0.016 * ( 0.5 + a.id.w ) + kb * 0.007;
    tint = vec3( 0.80 + 0.36 * n.y );
    tint = mix( tint, ( 0.85 + 0.7 * a.id.y ) * mix( vec3( 1.02, 1.0, 0.96 ), vec3( 0.96, 1.02, 1.12 ), a.id.z ), ka );
    tint = mix( tint, ( 0.75 + 0.7 * b.id.y ) * mix( vec3( 1.02, 1.0, 0.96 ), vec3( 0.96, 1.02, 1.10 ), b.id.z ), kb );
    r = 0.95 - 0.15 * ka;
    cover = clamp( ka + kb + 0.25 + 0.4 * n.w, 0.0, 1.0 );
  #elif SHEET == 15 // slabs
    vec4 id;
    vec4 e = laid( u, ivec2( 6 ), 0.0, 2.4, id );
    vec4 n = rough( u, ivec2( 22 ), 5, 0.58, 8 );
    float body = smoothstep( 0.003, 0.012, min( e.x, e.y ) + ( n.x - 0.5 ) * 0.010 );
    h = body * ( 0.010 + 0.007 * id.x + dot( e.zw - 0.5, id.yz - 0.5 ) * 0.012 ) + 0.004 * n.y;
    tint = mix( vec3( 1.0 ), vec3( 0.80 + 0.34 * id.y ) * ( 0.82 + 0.36 * n.z ) * mix( vec3( 1.05, 1.0, 0.93 ), vec3( 0.97, 1.0, 1.03 ), id.w ), body );
    r = 0.86 + 0.1 * n.w;
    cover = body * ( 0.7 + 0.4 * n.x );
  #elif SHEET == 16 // dug earth
    vec4 n = rough( u, ivec2( 7 ), 6, 0.62, 8 );
    Stone a = stones( u * 17.0 + ( n.xy - 0.5 ) * 1.6, ivec2( 17 ), 0.95, 3 );
    Stone b = stones( u * 44.0 + ( n.zw - 0.5 ) * 1.6, ivec2( 44 ), 0.95, 6 );
    float lump = smoothstep( 0.0, 0.42, a.edge ) * ( 0.35 + 0.65 * a.id.x ) + 0.35 * smoothstep( 0.0, 0.4, b.edge ) * b.id.x;
    h = 0.034 * lump + 0.022 * n.x;
    tint *= ( 0.52 + 0.62 * lump ) * ( 0.72 + 0.56 * n.y ) * ( 0.88 + 0.24 * a.id.y );
    r = 0.97;
  #elif SHEET == 17 // trodden earth
    vec4 n = rough( u, ivec2( 7 ), 6, 0.55, 8 );
    Stone a = stones( u * 30.0 + ( n.xy - 0.5 ), ivec2( 30 ), 0.95, 3 );
    float pebble = ( 1.0 - smoothstep( 0.2, 0.36, a.near ) ) * step( 0.86, a.id.x );
    h = 0.018 * n.x + 0.008 * pebble + 0.0016 * grit.x;
    tint *= ( 0.68 + 0.64 * n.y ) * ( 0.86 + 0.28 * big.y ) * mix( vec3( 1.04, 1.0, 0.94 ), vec3( 0.98, 1.0, 1.02 ), n.z );
    tint = mix( tint, vec3( 0.9 + 0.6 * a.id.y ), pebble );
    r = 0.95;
  #elif SHEET == 18 // turf, from above
    vec4 n = rough( u, ivec2( 5 ), 4, 0.6, 8 );
    Blade b = heap( u, ivec2( 34 ), 0.95, 0.13, 3 );
    h = 0.035 * b.high + 0.010 * n.x;
    tint *= ( 0.42 + 0.72 * b.high ) * ( 0.78 + 0.44 * b.id.x ) * ( 0.8 + 0.4 * n.y ) * ( 0.92 + 0.16 * ( 1.0 - abs( b.across ) ) );
    tint *= mix( vec3( 1.14, 1.0, 0.72 ), vec3( 0.90, 1.0, 1.06 ), smoothstep( 0.05, 0.6, b.id.w ) );
    r = 0.80 + 0.12 * n.z;
    cover = clamp( b.high * 1.1 + 0.15, 0.0, 1.0 ) * ( 0.5 + 0.8 * n.w );
  #elif SHEET == 19 // straw
    Blade b = heap( u, ivec2( 20 ), 1.0, 0.055, 3 );
    h = 0.02 * b.high;
    tint *= ( 0.45 + 0.75 * b.high ) * ( 0.76 + 0.48 * b.id.x );
    r = 0.78;
    cover = b.high > 0.0 ? 1.0 : 0.0;
  #elif SHEET == 20 // leaves, a hedge of them
    Blade b = heap( u, ivec2( 13 ), 0.9, 0.36, 3 );
    float rib = 1.0 - smoothstep( 0.0, 0.12, abs( b.across ) );
    h = 0.05 * b.high - 0.002 * rib;
    tint *= ( 0.28 + 0.92 * b.high ) * ( 0.76 + 0.48 * b.id.x ) * ( 1.0 + 0.16 * rib );
    tint *= mix( vec3( 1.10, 1.0, 0.74 ), vec3( 0.88, 1.0, 1.0 ), b.id.w );
    r = 0.62 + 0.2 * b.id.z;
  #elif SHEET == 21 // bark, up the trunk
    vec4 n = rough( u, ivec2( 6, 18 ), 4, 0.6, 8 );
    Stone s = stones( u * vec2( 5, 16 ) + ( n.xy - 0.5 ) * 1.2, ivec2( 5, 16 ), 0.9, 3 );
    float plate = smoothstep( 0.02, 0.24, s.edge );
    h = 0.018 * plate * ( 0.6 + 0.6 * s.id.x ) + 0.006 * n.x;
    tint *= ( 0.5 + 0.58 * plate ) * ( 0.75 + 0.5 * n.y ) * ( 0.86 + 0.28 * s.id.y );
    r = 0.95;
  #elif SHEET == 23 // flat stones, broken anyhow, and earth between
    vec4 n = rough( u, ivec2( 14 ), 4, 0.55, 8 );
    Stone s = stones( u * 5.0 + ( n.xy - 0.5 ) * 0.1, ivec2( 5 ), 0.96, 5 );
    float body = smoothstep( 0.018, 0.06, s.edge + ( n.w - 0.5 ) * 0.03 );
    h = body * ( 0.012 + 0.006 * s.id.x + dot( s.to, s.id.yz - 0.5 ) * 0.008 ) + 0.005 * n.x;
    tint = mix( vec3( 0.62, 0.55, 0.42 ), ( 0.8 + 0.36 * s.id.w ) * mix( vec3( 1.06, 1.0, 0.92 ), vec3( 0.93, 1.0, 1.07 ), s.id.y ) * ( 0.84 + 0.32 * n.z ), body );
    r = 0.8 + 0.14 * n.y;
    cover = body * 0.95;
  #else // cloth
    // Canvas: threads too fine to see but as a sort of grain; and the creases it was folded in.
    float crease = 1.0 - abs( 2.0 * rough( u + 0.03 * big.yx, ivec2( 3, 5 ), 4, 0.5, 12 ).y - 1.0 );
    h = 0.0085 * big.x + 0.0036 * crease * crease * crease;
    tint *= ( 0.90 + 0.20 * big.y ) * ( 0.94 + 0.12 * crease ) * ( 0.96 + 0.08 * rough( u, ivec2( 96, 24 ), 2, 0.5, 13 ).x );
    r = 0.92;
  #endif
  outTint = vec4( tint, h );
  outForm = vec4( r, cover, 0.0, 1.0 );
}`;

/* The first picture is that, averaged to once. */
const TINT = /* glsl */`
precision highp float;
uniform highp sampler2D tints;
uniform float level;
uniform float deep;
in vec2 at;
layout( location = 0 ) out vec4 o;
void main() {
  vec4 c = textureLod( tints, at, 0.0 );
  o = vec4( c.rgb * level * 0.5, clamp( c.a / deep, 0.0, 1.0 ) );
}`;
/* And the second is which way the first one's heights slope. */
const FORM = /* glsl */`
precision highp float;
uniform highp sampler2D tints;
uniform highp sampler2D forms;
uniform float dot_; // a dot of it, in metres
in vec2 at;
layout( location = 0 ) out vec4 o;
void main() {
  ivec2 n = textureSize( tints, 0 );
  ivec2 p = ivec2( gl_FragCoord.xy );
  #define H( x, y ) texelFetch( tints, ( p + ivec2( x, y ) + n ) % n, 0 ).a
  vec2 s = vec2( H( 1, 0 ) - H( -1, 0 ), H( 0, 1 ) - H( 0, -1 ) ) * 0.25
    + vec2( H( 1, 1 ) - H( -1, 1 ) + H( 1, -1 ) - H( -1, -1 ), H( 1, 1 ) - H( 1, -1 ) + H( -1, 1 ) - H( -1, -1 ) ) * 0.125;
  vec3 up = normalize( vec3( - s / dot_, 1.0 ) );
  vec2 f = texelFetch( forms, p, 0 ).rg;
  o = vec4( up.xy * 0.5 + 0.5, f );
}`;
/* What is different from one house to the next, and from one end of a street
   to the other: four sorts of patchiness, that come round again. */
const GRIME = DRAW.replace(/void main\(\) \{[\s\S]*$/, /* glsl */`
void main() {
  outTint = vec4( wide( rough( at, ivec2( 6 ), 6, 0.55, 1 ).x, 2.0 ), wide( rough( at, ivec2( 9 ), 5, 0.6, 11 ).y, 2.0 ),
    wide( rough( at, ivec2( 40, 8 ), 4, 0.6, 21 ).z, 2.4 ), wide( rough( at, ivec2( 20 ), 5, 0.65, 31 ).w, 2.0 ) );
}`).replace('layout( location = 1 ) out vec4 outForm;', '');

const ACROSS = /* glsl */`
in vec3 position;
uniform vec2 start;
out vec2 at;
void main() { at = position.xy * 0.5 + 0.5 + start; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

/* How bright each came out, so that a wall is on average the colour it was
   painted; and how high the highest of it stands. Measured, by
   tests/surfaces.spec.js, which says so if one of them changes. */
export const LEVELS = {
  brick: 1.06, rubble: 1.04, tile: 1.13, boards: 1.07, soil: 1.4, grass: 1.38, straw: 1.64, leaf: 1.1, bark: 1.25, cloth: 0.952, flags: 1.1,
};
export const DEEP = {
  plain: 0.0012, plaster: 0.016, brick: 0.016, rubble: 0.07, rock: 0.06, block: 0.018, concrete: 0.014, sheet: 0.03, tile: 0.075, boards: 0.02,
  wood: 0.0055, painted: 0.0026, iron: 0.0042, asphalt: 0.014, gravel: 0.036, paving: 0.024, soil: 0.066, earth: 0.028, grass: 0.045, straw: 0.02,
  leaf: 0.05, bark: 0.03, cloth: 0.013, flags: 0.024,
};

/* What a face looks like that has nothing on it yet. */
const BLANK = /* glsl */`
precision highp float;
uniform vec4 blank;
in vec2 at;
layout( location = 0 ) out vec4 o;
void main() { o = blank; }`;

/** Draws them all: `size` dots across, and `lean` how far off square a face
    can be seen and still be sharp. The card is asked to get ready to draw
    each, which can take some of them a second or two between them, and draws
    them as it is: nothing waits for it, and until then a face is the plain
    colour it was painted. `ready` is a promise of that. `draw` does it all
    again, for a card that was taken away and has come back with nothing on it.
    `start` is where on a sheet its corner is: they come round again, so it can
    be anywhere, which is how a test finds a seam. */
export function buildSurfaces(renderer, { size, lean, start = [0, 0] }) {
  const count = SHEET_NAMES.length;
  const dice = new Uint8Array(256 * 256 * 4);
  let a = 20250707;
  for (let i = 0; i < dice.length; i += 1) {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    dice[i] = (t ^ (t >>> 14)) >>> 24;
  }

  const stack = () => {
    const target = new THREE.WebGLArrayRenderTarget(size, size, count, { depthBuffer: false });
    Object.assign(target.texture, {
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter,
      generateMipmaps: false, anisotropy: Math.min(lean, renderer.capabilities.getMaxAnisotropy()), colorSpace: THREE.NoColorSpace,
    });
    return target;
  };
  const tint = stack();
  const form = stack();
  const grime = new THREE.WebGLRenderTarget(256, 256, {
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false,
  });
  const it = { tint, form, grime, count, took: 0, bytes: Math.round((size * size * 4 * count * 2 + 256 * 256 * 4) * 1.333), ready: null, drawn: 0, draw, wet: wetness() };

  /* Smaller ones for further off. three.js makes them for a picture and not
     for a stack of them. */
  function smaller() {
    const gl = renderer.getContext();
    for (const { texture } of [tint, form]) {
      renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(texture).__webglTexture);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
    renderer.state.unbindTexture();
  }

  let turn = 0;
  function draw() {
    turn += 1;
    const mine = turn;
    const from = performance.now();
    it.drawn = 0;
    const diceTexture = new THREE.DataTexture(dice, 256, 256, THREE.RGBAFormat);
    diceTexture.needsUpdate = true;
    const work = new THREE.WebGLRenderTarget(size, size, {
      count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false,
    });
    const pass = (fragmentShader, uniforms, defines = {}) => new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: ACROSS, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false,
    });
    const diced = { dice: { value: diceTexture }, start: { value: new THREE.Vector2(...start) } };
    const toWork = SHEET_NAMES.map((name, i) => pass(DRAW, diced, { SHEET: i }));
    const toTint = pass(TINT, { tints: { value: work.textures[0] }, level: { value: 1 }, deep: { value: 1 } });
    const toForm = pass(FORM, { tints: { value: work.textures[0] }, forms: { value: work.textures[1] }, dot_: { value: 1 } });
    const toGrime = pass(GRIME, diced);
    const toBlank = pass(BLANK, { blank: { value: new THREE.Vector4() } });
    const all = [...toWork, toTint, toForm, toGrime];
    const across = new THREE.BufferGeometry();
    across.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const mesh = new THREE.Mesh(across);
    mesh.frustumCulled = false;
    const camera = new THREE.Camera();
    const run = (material, target, layer = 0) => {
      const was = renderer.getRenderTarget();
      mesh.material = material;
      renderer.setRenderTarget(target, layer);
      renderer.render(mesh, camera);
      renderer.setRenderTarget(was);
    };
    const blank = (target, ...v) => {
      toBlank.uniforms.blank.value.set(...v);
      for (let i = 0; i < count; i += 1) run(toBlank, target, i);
    };
    blank(tint, 0.5, 0.5, 0.5, 0.5);
    blank(form, 0.5, 0.5, 0.85, 1);
    smaller();

    // All asked for at once, and each drawn when it can be, one at a time.
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(work); // which is part of what a program is made for
    for (const material of all) { mesh.material = material; renderer.compile(mesh, camera); }
    renderer.setRenderTarget(was);
    const can = (material) => renderer.properties.get(material).currentProgram?.isReady() ?? true;
    const left = SHEET_NAMES.map((_, i) => i);
    let grimed = false;
    it.ready = new Promise((done) => {
      const over = () => {
        for (const thing of [...all, toBlank, work, across, diceTexture]) thing.dispose();
        done();
      };
      const next = () => {
        if (mine !== turn || renderer.getContext().isContextLost()) { over(); return; }
        if (can(toTint) && can(toForm) && can(toGrime)) {
          if (!grimed) { run(toGrime, grime); grimed = true; }
          const at = left.findIndex((i) => can(toWork[i]));
          if (at >= 0) {
            const [i] = left.splice(at, 1);
            const name = SHEET_NAMES[i];
            run(toWork[i], work);
            toTint.uniforms.level.value = LEVELS[name] ?? 1;
            toTint.uniforms.deep.value = DEEP[name];
            toForm.uniforms.dot_.value = SHEETS[name] / size;
            run(toTint, tint, i);
            run(toForm, form, i);
            it.drawn += 1;
          }
        }
        if (left.length) { setTimeout(next, 4); return; }
        smaller();
        it.took = performance.now() - from;
        over();
      };
      setTimeout(next, 0);
    });
  }
  draw();
  return it;
}

/* -------------------------------------------------------------------- */
/* Putting them on                                                       */
/* -------------------------------------------------------------------- */

const ink = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

/** The uniforms, the same ones for everything made of any of it. */
export function surfaceUniforms({ tint, form, grime, wet }) {
  const under = STUFF_NAMES.map((n) => new THREE.Vector4(...ink(STUFF[n].under ?? '#000000'), SHEET_NAMES.indexOf(STUFF[n].sheet)));
  const ways = STUFF_NAMES.map((n) => {
    const { under: shows, wear = 0, more = 0, damp = 0, moss = 0 } = STUFF[n];
    return new THREE.Vector4(shows ? wear : -1, more, damp, moss);
  });
  return { surfTint: { value: tint.texture }, surfForm: { value: form.texture }, surfGrime: { value: grime.texture }, surfUnder: { value: under }, surfWay: { value: ways }, ...wet };
}

/** For the vertex shader. What is not made of blocks says what it is itself:
    `stuff` a name, laid square to the map. */
const VERTEX_PARS = (stuff) => /* glsl */`
  ${stuff ? '' : 'attribute vec4 made;'}
  varying vec3 vGrain; // where on the sheet, and how frayed
  varying vec3 vWhere;
  flat varying int vStuff;`;
const VERTEX = (stuff, at) => /* glsl */`
  vec4 where = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    where = instanceMatrix * where;
  #endif
  vWhere = ( modelMatrix * where ).xyz;
  ${stuff ? `vGrain = vec3( ${at ?? 'vWhere.xz'} / ${SHEETS[STUFF[stuff].sheet].toFixed(1)}, 0.0 ); vStuff = ${STUFF_NAMES.indexOf(stuff)};`
    : `vGrain = vec3( made.xy / ${FINE}.0, ( made.w - 1.0 ) / 1000.0 ); vStuff = int( made.z + 0.5 );
  #ifdef USE_INSTANCING
    vGrain.xy += instanceMatrix[ 3 ].xz * 0.137; // no two of them off the same piece
  #endif`}`;

const FRAGMENT_PARS = /* glsl */`
  ${WET_PARS}
  varying vec3 vGrain;
  varying vec3 vWhere;
  flat varying int vStuff;
  uniform highp sampler2DArray surfTint;
  uniform highp sampler2DArray surfForm;
  uniform sampler2D surfGrime;
  uniform vec4 surfUnder[ ${STUFF_NAMES.length} ]; // what shows where the cover is gone, and which sheet
  uniform vec4 surfWay[ ${STUFF_NAMES.length} ];   // worn, worn at worst, damp, moss
  vec2 surfLean = vec2( 0.0 );
  float surfRough = 0.9;
  float surfHigh = 0.5;
  float surfOpen = 1.0; // to the sky
  // Most in the middle, and not by pow(), which has no answer for less than nothing.
  float surfBand( float v ) { return exp( - v * v ); }
  float surfMirror = 0.0; // how good a mirror it is, for picture.js
  float surfFresh = 0.0; // how much new snow lies where there is none all winter
  /* Snow has a shape of its own, which is softer than that of what is under it,
     and here and there a flake of it faces the right way to flash. */
  vec3 snowOn( vec3 c, float much, vec3 p ) {
    if ( much <= 0.0 ) return c;
    vec4 wide = texture2D( surfGrime, p.xz * 0.11 + p.y * 0.3 );
    vec4 close_ = texture2D( surfGrime, p.xz * 0.61 + p.y * 0.3 );
    surfLean = mix( surfLean, ( wide.xy - 0.5 ) * 0.34 + ( close_.xy - 0.5 ) * 0.26, much );
    surfRough = mix( surfRough, 0.8, much );
    vec3 snow = vec3( 0.87, 0.875, 0.895 ) * ( 0.90 + 0.10 * wide.z + 0.08 * close_.z );
    vec3 to = cameraPosition - p; float far = length( to );
    vec2 dots = fwidth( p.xz ) * 70.0; // a flake smaller than a dot of the picture blinks: none of those
    if ( far < 14.0 ) {
      float own = wetHash( floor( p.xz * 70.0 ) );
      float turned = fract( own * 57.0 + dot( to / far, vec3( 5.0, 9.0, 7.0 ) ) );
      snow *= 1.0 + 2.2 * ( 1.0 - smoothstep( 0.35, 0.9, max( dots.x, dots.y ) ) ) * step( 0.93, own ) * ( 1.0 - smoothstep( 0.0, 0.09, abs( turned - 0.5 ) ) ) * ( 1.0 - far / 14.0 );
    }
    return mix( c, snow, much );
  }`;

/* `ground` is for what lies flat: seen a street at a time, a sheet of it would
   be seen to repeat, so there is another over it four times the size. */
const FRAGMENT = (ground) => /* glsl */`
  {
    vec4 ways = surfWay[ vStuff ];
    vec4 below = surfUnder[ vStuff ];
    ${ground === 'grass' ? /* glsl */`
    // Where it has been painted some other colour than grass, there is none.
    if ( diffuseColor.g < max( diffuseColor.r, diffuseColor.b ) * 1.04 ) { below.w = ${SHEET_NAMES.indexOf('earth')}.0; ways.x = -1.0; ways.y = 0.0; }` : ''}
    vec4 t = texture( surfTint, vec3( vGrain.xy, below.w ), 0.5 );
    vec4 f = texture( surfForm, vec3( vGrain.xy, below.w ), 1.0 );
    /* Patches a street long and patches a stride long. Slanting, so that a
       wall has them as well as the ground, and no two walls the same. */
    vec2 spot = vWhere.xz + vWhere.y * vec2( 0.61, 0.83 );
    vec4 far_ = texture2D( surfGrime, spot * 0.021 );
    vec4 near_ = texture2D( surfGrime, spot * 0.17 );
    ${ground ? /* glsl */`
    if ( vGrain.z > 0.0 && vGrain.z > 0.12 + 0.55 * near_.w + 0.5 * ( t.a - 0.35 ) ) discard;
    vec3 again = texture( surfTint, vec3( mat2( 0.21, 0.13, - 0.13, 0.21 ) * vGrain.xy, below.w ) ).rgb * 2.0;
    t.rgb *= mix( vec3( 1.0 ), again, ${ground === 'grass' ? '0.55' : '0.4'} );` : ''}
    surfHigh = t.a;
    vec3 c = diffuseColor.rgb * t.rgb * 2.0;
    c *= 0.86 + 0.16 * far_.y + 0.12 * near_.x;
    float up = ${ground ? '1.0' : 'vUp'};
    float upright = 1.0 - smoothstep( 0.1, 0.35, abs( up ) );
    // Worn: most where the weather gets at it, and some houses more than others.
    float low = 1.0 - smoothstep( 0.0, 1.1, vWhere.y + 0.5 * near_.y );
    float gone = ways.x + ways.y * ( smoothstep( 0.55, 1.0, far_.x ) + 0.2 * low * upright );
    // A sheet repeats, and what is worn off it had better not.
    float held = ways.y > 0.0 ? mix( f.w, near_.y, 0.35 ) : f.w;
    float bare = 1.0 - smoothstep( gone - 0.05, gone + 0.05, held );
    c = mix( c, below.rgb * ( 0.55 + 0.9 * t.g ), bare );
    surfRough = mix( f.z, 0.95, bare );
    ${ground === 'mixed' ? /* glsl */`
    if ( vStuff == ${STUFF_NAMES.indexOf('asphalt')} ) {
      /* A street is darkest where engines drip and smoothest where wheels go,
         and is the colour of the yards at its edges. */
      float out_ = abs( vGrain.y ) * ${SHEETS.asphalt.toFixed(1)};
      float wheels = surfBand( ( out_ - 0.85 ) / 0.26 ) + surfBand( ( out_ - 2.15 ) / 0.26 );
      float oil = surfBand( ( out_ - 1.5 ) / 0.3 );
      c *= 1.0 - ( 0.13 * oil + 0.07 * wheels ) * ( 0.4 + 0.9 * near_.x );
      surfRough -= 0.12 * wheels;
      c = mix( c, vec3( 0.29, 0.25, 0.19 ) * t.g * 1.6, 0.5 * smoothstep( 0.55, 1.0, far_.w * 0.7 + near_.x * 0.4 ) );
    }` : ''}
    ${ground ? /* glsl */`
    float grassy = clamp( ( diffuseColor.g - max( diffuseColor.r, diffuseColor.b ) ) / max( diffuseColor.g, 0.01 ) * 4.0, 0.0, 1.0 );
    c *= mix( vec3( 1.0 ), mix( vec3( 1.16, 1.02, 0.78 ), vec3( 0.80, 0.95, 0.96 ), smoothstep( 0.2, 0.8, 0.6 * far_.w + 0.4 * near_.y ) ), grassy );
    c = mix( c, vec3( dot( c, vec3( 0.36, 0.56, 0.08 ) ) ) * vec3( 1.06, 1.0, 0.62 ), 0.34 * grassy ); // no grass is as green as paint` : /* glsl */`
    // Damp comes up out of the ground, and runs down from the eaves.
    float foot = low * low * upright * ways.z;
    float runs = smoothstep( 0.55, 0.95, texture2D( surfGrime, vec2( ( vWhere.x + vWhere.z ) * 0.045, vWhere.y * 0.02 ) ).z ) * upright * ways.z;
    c *= mix( vec3( 1.0 ), vec3( 0.52, 0.54, 0.46 ), foot * 0.8 ) * ( 1.0 - 0.26 * runs );
    float moss = ways.w * smoothstep( 0.25, 0.8, up ) * smoothstep( 0.52, 0.75, 0.6 * far_.z + 0.4 * near_.w + 0.25 * ( 0.5 - t.a ) );
    c = mix( c, vec3( 0.085, 0.105, 0.028 ) * ( 0.6 + 0.8 * near_.x ), moss );
    surfRough = mix( surfRough, 0.97, moss );`}
    surfLean = f.xy * 2.0 - 1.0;
    if ( wetHow.x + wetHow.w > 0.0 ) surfOpen = outOfDoors( vWhere );
    if ( wetHow.x * surfOpen > 0.0 && wetHow.w < 0.5 ) {
      /* Water fills what is rough about a thing, and light that goes in does not
         all come out: it is darker, and it shines. */
      ${ground ? /* glsl */`
      float how = wetHow.x * surfOpen;
      float hard = 1.0 - grassy;
      c *= mix( vec3( 1.0 ), mix( vec3( 0.52, 0.52, 0.54 ), vec3( 0.80, 0.84, 0.74 ), grassy ), smoothstep( 0.0, 0.55, how ) );
      surfRough = mix( surfRough, mix( 0.36, 0.7, grassy ), smoothstep( 0.1, 0.7, how ) );
      // It stands where the ground is low, which is the last of it to dry.
      float dip = 0.50 * far_.x + 0.40 * far_.z + 0.22 * near_.y - 0.14 * ( surfHigh - 0.5 );
      // And only where it is level: off a hill it runs.
      float level = smoothstep( 0.9935, 0.9990, abs( dot( normalize( vNormal ), viewMatrix[ 1 ].xyz ) ) );
      float pool = smoothstep( 0.0, 0.11, dip - 0.80 + 0.27 * how ) * hard * level;
      c *= 1.0 - 0.42 * pool;
      surfRough = mix( surfRough, 0.035, pool );
      surfMirror = max( pool, 0.4 * how * hard * level );
      // Long before it is deep enough to be a mirror it has filled the grain.
      surfLean *= ( 1.0 - 0.45 * how * hard ) * ( 1.0 - smoothstep( 0.0, 0.3, pool ) );
      if ( wetHow.y > 0.0 && pool + how * hard > 0.0 ) {
        float near2 = 1.0 - smoothstep( 7.0, 16.0, distance( cameraPosition, vWhere ) );
        if ( near2 > 0.0 ) surfLean += wetRings( vWhere.xz, wetHow.z, wetHow.y ) * 0.055 * near2 * max( pool, 0.25 * how * hard );
      }` : /* glsl */`
      float how = wetHow.x * surfOpen * mix( 0.45, 1.0, smoothstep( 0.1, 0.5, up ) );
      c *= mix( vec3( 1.0 ), vec3( 0.66, 0.66, 0.68 ), smoothstep( 0.0, 0.8, how ) );
      surfRough = mix( surfRough, min( surfRough, 0.3 ), how * smoothstep( 0.1, 0.6, up ) );`}
    }
    ${ground ? /* glsl */`if ( wetHow.w > 0.5 && wetHow.x > 0.0 ) {
      // New snow, and where feet and wheels have been through it since.
      float trod = 0.16 + 0.5 * near_.y;
      ${ground === 'mixed' ? /* glsl */`if ( vStuff == ${STUFF_NAMES.indexOf('asphalt')} ) {
        float out2 = abs( vGrain.y ) * ${SHEETS.asphalt.toFixed(1)};
        trod += 0.75 * ( 1.0 - smoothstep( 0.12, 0.28, min( abs( out2 - 0.85 ), abs( out2 - 2.15 ) ) ) );
      }` : ''}
      surfFresh = smoothstep( -0.10, 0.10, wetHow.x * 1.25 - trod - 0.25 * surfHigh ) * surfOpen;
    }` : ''}
    diffuseColor.rgb = c;
  }`;

/* Which way the surface leans at this point. The sheet's own two directions
   are found from how fast one crosses it, from one dot to the next. */
const LEAN = /* glsl */`
  {
    vec3 px = dFdx( - vViewPosition );
    vec3 py = dFdy( - vViewPosition );
    vec2 gx = dFdx( vGrain.xy );
    vec2 gy = dFdy( vGrain.xy );
    vec3 q1 = cross( py, normal );
    vec3 q0 = cross( normal, px );
    vec3 T = q1 * gx.x + q0 * gy.x;
    vec3 B = q1 * gx.y + q0 * gy.y;
    float most = max( dot( T, T ), dot( B, B ) );
    if ( most > 0.0 ) {
      float k = inversesqrt( most ) * faceDirection;
      normal = normalize( T * k * surfLean.x + B * k * surfLean.y + normal * sqrt( max( 0.05, 1.0 - dot( surfLean, surfLean ) ) ) );
    }
  }`;

/** Puts them on a material as it is made. `stuff` for one that is all one
    thing, and `at` where on it a corner is, in metres, if that is not how it
    lies on the map; `ground` for what lies flat. Snow, and whatever else goes over the
    top, comes after `#surface` in the shader if that is in it. */
export function putSurfacesOn(shader, uniforms, { stuff = null, at = null, ground = false } = {}) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${VERTEX_PARS(stuff)}`)
    .replace('#include <project_vertex>', `${VERTEX(stuff, at)}\n#include <project_vertex>`);
  const body = FRAGMENT(ground);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${FRAGMENT_PARS}`)
    .replace(shader.fragmentShader.includes('#surface') ? '#surface' : '#include <color_fragment>', (m) => (m === '#surface' ? body : `${m}\n${body}`))
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = surfRough;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${LEAN}`)
    // How much of the picture is to be found in it is written where how solid it is would be.
    .replace('#include <fog_fragment>', (m) => (ground ? `${m}\n\tgl_FragColor.a = 1.0 - surfMirror;` : m));
}
