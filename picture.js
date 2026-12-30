/* picture.js — from light to a picture: what a camera does, after the scene
 * has been drawn and before it is seen.
 *
 * The scene is drawn as light, to as many times brighter than white as it
 * likes. Then, in order: the dark that gathers in corners and under things;
 * the glow round what is too bright to look at; and the curve film has, which
 * keeps the detail in a white wall and in the shade beside it at once.
 *
 * It also decides how fine the picture is. When a machine falls behind, the
 * picture is drawn a little smaller and stretched to fit, which is hard to
 * see; when it catches up it is given back. Nothing is switched off until
 * there is nothing left to give there.
 */
import * as THREE from 'three';
import { lampPars, LAMP_WASH } from './lamps.js';
import { WET_PARS } from './rain.js';

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

/* How much of the sky each dot can see past what is near it. Two ways across
   the picture (or more), four steps along each, and the highest thing in the
   way on either side: Jimenez, "Practical Real-Time Strategies for Accurate
   Indirect Occlusion" (2016). At half the size, and turned from dot to dot in
   a pattern of sixteen that the blur after it exactly undoes. */
/* And, in the same pass, since it has found out how far off everything is: how much
   light there is in the air between here and that. By day the sun's, where nothing
   stands in its way, which is what shafts of light are; after dark the lamps', in
   mist or rain. */
const AIRY = (lamps, steps) => /* glsl */`
precision highp sampler2DShadow;
${lampPars(lamps)}
${LAMP_WASH}
uniform sampler2DShadow airNear;
uniform sampler2DShadow airFar;
uniform mat4 toNear;
uniform mat4 toFar;
uniform mat4 back;   // from the camera to the world
uniform vec4 airy;   // how much the sun lights the air, how much the lamps do, how high that goes, how far to look
uniform vec3 sunAt;
float airLight( vec2 uv, float z ) {
  if ( airy.x + airy.y <= 0.0 ) return 0.0;
  vec3 way = mat3( back ) * vec3( ( uv * 2.0 - 1.0 + aside ) * lens.xy, - 1.0 );
  float per = length( way ); float end = min( z, airy.w / per );
  vec2 cell = floor( mod( gl_FragCoord.xy, 4.0 ) ); float start = ( mod( cell.x * 4.0 + cell.y * 7.0 + mod( cell.x, 2.0 ) * 2.0, 16.0 ) + 0.5 ) / 16.0;
  float sum = 0.0;
  for ( float i = 0.0; i < ${steps.toFixed(1)}; i ++ ) {
    float s = ( i + start ) / ${steps.toFixed(1)}; float t = end * s * s; float each = end * 2.0 * s / ${steps.toFixed(1)} * per;
    vec3 p = back[ 3 ].xyz + way * t;
    float here = exp( - max( p.y, 0.0 ) / airy.z ) * each;
    if ( airy.x > 0.0 ) {
      vec3 a = ( toNear * vec4( p, 1.0 ) ).xyz; vec2 q = abs( a.xy - 0.5 );
      float open;
      if ( max( q.x, q.y ) < 0.48 ) open = texture( airNear, a );
      else { a = ( toFar * vec4( p, 1.0 ) ).xyz; q = abs( a.xy - 0.5 ); open = max( q.x, q.y ) < 0.49 ? texture( airFar, a ) : 1.0; }
      sum += open * here * airy.x;
    } else sum += dot( lampWash( p ), vec3( 0.4, 0.5, 0.1 ) ) * here * airy.y;
  }
  if ( airy.x > 0.0 ) { float c = dot( way / per, sunAt ); float k = 1.42 - 1.29 * c; sum *= 0.08 + 0.58 / ( k * sqrt( k ) ) * 0.21; }
  return 1.0 - exp( - sum );
}`;

const CORNERS = (ways, air) => /* glsl */`
uniform sampler2D depths;
uniform vec2 dot1;   // one of the depth picture's dots
uniform vec4 lens;   // half the view across and up, near, far
uniform vec2 aside;  // how far off its middle it is looked at
varying vec2 vUv;
#include <packing>
${air}
float deep( vec2 at ) {
  float d = textureLod( depths, at, 0.0 ).x;
  return lens.z * lens.w / ( lens.w - d * ( lens.w - lens.z ) );
}
vec3 spot( vec2 at ) { float z = deep( at ); return vec3( ( at * 2.0 - 1.0 + aside ) * lens.xy * z, - z ); }
void main() {
  // The middle of one of its dots: half way between two, it is anyone's guess which is read.
  vec2 uv = ( floor( gl_FragCoord.xy ) * 2.0 + 0.5 ) * dot1;
  vec3 p = spot( uv );
  float z = - p.z;
  /* Its root, for there are 256 steps to write it down in, and where it is dark the first
     of them, from none at all to a little, is an edge that one sees. */
  float lightThere = sqrt( airLight( uv, z ) );
  if ( z > 70.0 ) { gl_FragColor = vec4( 1.0, packDepthToRG( clamp( z / lens.w, 0.0, 0.9999 ) ), lightThere ); return; }
  // Which way it faces, from whichever neighbours are on the same thing.
  vec3 l = p - spot( uv - vec2( dot1.x, 0.0 ) ); vec3 r = spot( uv + vec2( dot1.x, 0.0 ) ) - p;
  vec3 d = p - spot( uv - vec2( 0.0, dot1.y ) ); vec3 u = spot( uv + vec2( 0.0, dot1.y ) ) - p;
  vec3 n = normalize( cross( abs( l.z ) < abs( r.z ) ? l : r, abs( d.z ) < abs( u.z ) ? d : u ) );
  vec3 v = normalize( - p );
  const float WIDE = 0.55; // metres: any wider, and somebody by a wall has a cloud on it all round them
  float reach = clamp( WIDE / ( z * lens.y * 2.0 ), 3.0 * dot1.y, 0.22 );
  vec2 cell = floor( mod( gl_FragCoord.xy, 4.0 ) );
  float turn = ( mod( cell.x + cell.y, 4.0 ) * 4.0 + cell.x + 0.5 ) / 16.0;
  float jump = ( mod( cell.y - cell.x + 4.0, 4.0 ) + 0.5 ) / 4.0;
  float seen = 0.0;
  for ( float i = 0.0; i < ${ways.toFixed(1)}; i ++ ) {
    float a = ( i + turn ) * 3.14159265 / ${ways.toFixed(1)};
    vec2 way = vec2( cos( a ), sin( a ) );
    vec3 flat3 = vec3( way, 0.0 );
    vec3 side = normalize( cross( flat3, v ) );
    vec3 np = n - side * dot( n, side );
    float len = length( np );
    vec3 tangent = cross( v, side );
    float lean = sign( dot( np, tangent ) ) * acos( clamp( dot( np, v ) / max( len, 1e-4 ), -1.0, 1.0 ) );
    vec2 high = vec2( -1.0 );
    for ( float s = 0.0; s < 4.0; s ++ ) {
      float t = ( s + jump ) / 4.0; t = t * t * reach + dot1.y * 1.5;
      vec2 off = way * t * vec2( lens.y / lens.x, 1.0 );
      vec3 q1 = spot( uv + off ) - p; vec3 q2 = spot( uv - off ) - p;
      float l1 = length( q1 ); float l2 = length( q2 );
      // What is well in front of it is not beside it.
      high.x = max( high.x, mix( -1.0, dot( q1, v ) / l1, clamp( 2.0 - l1 / WIDE * 1.6, 0.0, 1.0 ) ) );
      high.y = max( high.y, mix( -1.0, dot( q2, v ) / l2, clamp( 2.0 - l2 / WIDE * 1.6, 0.0, 1.0 ) ) );
    }
    float h1 = lean + min( acos( clamp( high.x, -1.0, 1.0 ) ) - lean, 1.5707963 );
    float h2 = lean + max( - acos( clamp( high.y, -1.0, 1.0 ) ) - lean, -1.5707963 );
    seen += len * 0.25 * ( ( - cos( 2.0 * h1 - lean ) + cos( lean ) + 2.0 * h1 * sin( lean ) ) + ( - cos( 2.0 * h2 - lean ) + cos( lean ) + 2.0 * h2 * sin( lean ) ) );
  }
  seen = clamp( seen / ${ways.toFixed(1)}, 0.0, 1.0 );
  seen = mix( seen, 1.0, smoothstep( 40.0, 70.0, z ) );
  gl_FragColor = vec4( seen, packDepthToRG( clamp( z / lens.w, 0.0, 0.9999 ) ), lightThere );
}`;

const CORNERS_BLUR = /* glsl */`
uniform sampler2D from;
uniform vec2 dot1;
varying vec2 vUv;
#include <packing>
float nearness( vec2 at ) { return 1.0 / max( unpackRGToDepth( texture2D( from, at ).yz ), 0.0002 ); }
float least( float a, float b ) { return abs( a ) < abs( b ) ? a : b; }
void main() {
  vec4 here = texture2D( from, vUv );
  /* What is on the same thing counts. On a road seen from low down the next row of dots is a
     metre further off, and all the same it is the same road: so not how far off it is, but
     whether it is where the ground would be there. One over the depth goes evenly along
     anything flat. Without that the scatter stays in the road, as stripes eight dots apart. */
  float z = nearness( vUv );
  vec2 lean = vec2( least( nearness( vUv + vec2( dot1.x, 0.0 ) ) - z, z - nearness( vUv - vec2( dot1.x, 0.0 ) ) ), least( nearness( vUv + vec2( 0.0, dot1.y ) ) - z, z - nearness( vUv - vec2( 0.0, dot1.y ) ) ) );
  vec2 sum = vec2( 0.0 ); float k = 0.0;
  for ( float y = -1.5; y < 2.0; y ++ ) for ( float x = -1.5; x < 2.0; x ++ ) {
    vec2 off = vec2( x, y ) + 0.5; vec4 s = texture2D( from, vUv + off * dot1 );
    float w = max( 0.0, 1.0 - abs( 1.0 / max( unpackRGToDepth( s.yz ), 0.0002 ) - z - dot( lean, off ) ) / ( z * 0.05 ) ) + 0.0001;
    s.w *= s.w; sum += s.xw * w; k += w;
  }
  gl_FragColor = vec4( sum.x / k, here.yz, sqrt( sum.y / k ) );
}`;

/* Light, let out again after it was squeezed (daylight.js). Now and then a dot of it is no
   number at all, because somewhere a sum had no answer; and one of those, spread by the glow,
   is a square eighty dots across, black on one machine and six times too bright on another.
   Nothing is less than such a dot and nothing is more, so it fails to be either, and is
   dark: one dot. */
const OPEN = /* glsl */`
vec3 open( vec3 c ) {
  if ( ! all( lessThan( abs( c ), vec3( 1e5 ) ) ) ) return vec3( 0.0 );
  c = max( c, 0.0 );
  return c / max( 1.0 - squeezed * max( c.r, max( c.g, c.b ) ), 0.016 );
}`;

const GLOW_DOWN = /* glsl */`
uniform sampler2D from;
uniform vec2 dot1;
uniform float first;
uniform float squeezed;
varying vec2 vUv;
${OPEN}
vec3 at( float x, float y ) { vec3 c = texture2D( from, vUv + vec2( x, y ) * dot1 ).rgb; return first > 0.5 ? open( c ) : c; }
void main() {
  vec3 a = at( -1.0, -1.0 ) + at( 1.0, -1.0 ) + at( -1.0, 1.0 ) + at( 1.0, 1.0 );
  vec3 b = at( -2.0, 0.0 ) + at( 2.0, 0.0 ) + at( 0.0, -2.0 ) + at( 0.0, 2.0 );
  vec3 d = at( -2.0, -2.0 ) + at( 2.0, -2.0 ) + at( -2.0, 2.0 ) + at( 2.0, 2.0 );
  vec3 c = at( 0.0, 0.0 ) * 0.125 + a * 0.125 + b * 0.0625 + d * 0.03125;
  // One dot of glass catching the sun is not a lamp.
  if ( first > 0.5 ) c /= 1.0 + max( c.r, max( c.g, c.b ) ) * 0.12;
  gl_FragColor = vec4( c, 1.0 );
}`;
const GLOW_UP = /* glsl */`
uniform sampler2D from;
uniform vec2 dot1;
uniform float share;
varying vec2 vUv;
void main() {
  vec3 c = texture2D( from, vUv ).rgb * 4.0;
  for ( float i = -1.0; i < 2.0; i += 2.0 ) {
    c += ( texture2D( from, vUv + vec2( i, 0.0 ) * dot1 ).rgb + texture2D( from, vUv + vec2( 0.0, i ) * dot1 ).rgb ) * 2.0;
    c += texture2D( from, vUv + vec2( i, i ) * dot1 ).rgb + texture2D( from, vUv + vec2( i, - i ) * dot1 ).rgb;
  }
  gl_FragColor = vec4( c / 16.0 * share, 1.0 );
}`;

/* The curve is Hajime Uchimura's ("HDR theory and practice", 2017): straight
   in the middle, so that paint is the colour it was mixed, with a toe that
   keeps shade dark and a shoulder that lets a white wall in the sun still
   have something in it. It is taken in the wider colours of AgX (Troy
   Sobotka's, as three.js has them), where bright things go pale instead of
   going a wrong colour, and a sunset does not turn yellow. */
const DEVELOP = ({ corners, glow, mirror, focus, pars }) => /* glsl */`
uniform sampler2D light;
uniform sampler2D depths;
uniform sampler2D corners;
uniform sampler2D glow;
uniform vec2 dot1;       // of the light
uniform vec2 dotC;       // of the corners
uniform float cornered;  // whether there are any, or they have been given up
uniform vec4 lens;
uniform vec2 aside;
uniform vec4 look;       // exposure, sharpness, how dark the toe is, colour
uniform vec3 focus;      // how far off it is focused, how much blur there is, and what passes for sharp
uniform float squeezed;
uniform vec3 airInk; // what colour the light in the air is
varying vec2 vUv;
${OPEN}
vec3 lit( vec2 at ) { return open( texture2D( light, at ).rgb ); }
#include <packing>
const mat3 IN = mat3( 0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859 );
const mat3 OUT = mat3( 1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405 );
const mat3 TO2020 = mat3( vec3( 0.6274, 0.0691, 0.0164 ), vec3( 0.3293, 0.9195, 0.0880 ), vec3( 0.0433, 0.0113, 0.8956 ) );
const mat3 FROM2020 = mat3( vec3( 1.6605, -0.1246, -0.0182 ), vec3( -0.5876, 1.1329, -0.1006 ), vec3( -0.0728, -0.0083, 1.1187 ) );
vec3 film( vec3 c ) {
  c = max( IN * ( TO2020 * c ), 0.0 );
  const float M = 0.22;            // where the toe ends and it runs straight
  const float S = M + ( 1.0 - M ) * 0.36; // and where the shoulder begins
  vec3 toe = M * pow( c / M, vec3( look.z ) );
  vec3 top = 1.0 - ( 1.0 - S ) * exp( - ( c - S ) / ( 1.0 - S ) );
  c = mix( mix( toe, c, step( M, c ) ), top, step( S, c ) );
  c = OUT * pow( c, vec3( 1.0 / 2.2 ) );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c = pow( max( l + ( c - l ) * look.w, 0.0 ), vec3( 2.2 ) );
  return clamp( FROM2020 * c, 0.0, 1.0 );
}
float deep( vec2 at ) { float d = textureLod( depths, at, 0.0 ).x; return lens.z / ( lens.w - d * ( lens.w - lens.z ) ); }
#if ${mirror ? 1 : 0}
precision highp sampler2DArray;
${pars}
${WET_PARS}
uniform mat4 back;
/* What is seen in a wet street. The ground has said how much of a mirror it is
   (surfaces.js), and it lies flat, so from there the way is followed up until it
   goes behind something that is in the picture. What is not in the picture is
   not found, and then it is the sky that is in it, which it has already. */
vec3 gleam( vec3 c, float much ) {
  float z = deep( vUv ) * lens.w;
  vec3 p = vec3( ( vUv * 2.0 - 1.0 + aside ) * lens.xy, - 1.0 ) * z;
  vec3 v = normalize( p );
  vec3 there = ( back * vec4( p, 1.0 ) ).xyz;
  float sharp = smoothstep( 0.42, 0.9, much );
  /* Close to, every dot sets out along its own way from a little further on, which is
     how rough water is. Far off one of them would find a house in it that the next one
     misses, and that is a grid of dots: there they all set out alike. */
  float noise = mix( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), 0.5, smoothstep( 4.0, 10.0, z ) );
  vec2 lean = wetHow.y > 0.0 && z < 16.0 ? wetRings( there.xz, wetHow.z, wetHow.y ) * 0.055 * ( 1.0 - smoothstep( 7.0, 16.0, z ) ) * sharp : vec2( 0.0 );
  lean += ( noise - 0.5 ) * 0.09 * ( 1.0 - sharp );
  vec3 n = normalize( vec3( lean.x, 1.0, lean.y ) * mat3( back ) );
  vec3 r = reflect( v, n );
  float f = 0.02 + 0.98 * pow( 1.0 - clamp( - dot( v, n ), 0.0, 1.0 ), 5.0 );
  float t = 0.0; float step1 = 0.1 + z * 0.012; float was = 0.0; vec2 at = vec2( -1.0 );
  for ( int i = 0; i < ${mirror}; i ++ ) {
    was = t; t += step1 * ( i == 0 ? 0.4 + noise : 1.0 ); step1 *= 1.27;
    vec3 q = p + r * t;
    if ( - q.z < lens.z ) break;
    vec2 uv = ( q.xy / ( - q.z * lens.xy ) - aside ) * 0.5 + 0.5;
    if ( any( greaterThan( abs( uv - 0.5 ), vec2( 0.5 ) ) ) ) break;
    float over = - q.z - deep( uv ) * lens.w;
    if ( over > 0.0 && over < 0.3 + step1 * 1.4 ) {
      float a = was; float b = t;
      for ( int k = 0; k < 5; k ++ ) {
        float m = ( a + b ) * 0.5; q = p + r * m; uv = ( q.xy / ( - q.z * lens.xy ) - aside ) * 0.5 + 0.5;
        if ( - q.z - deep( uv ) * lens.w > 0.0 ) b = m; else a = m;
      }
      at = uv; break;
    }
  }
  if ( at.x < 0.0 ) return c;
  vec3 seen = min( mix( texture2D( glow, at ).rgb / ${(glow ? Array.from({ length: glow }, (_, i) => 0.75 ** i).reduce((a, v) => a + v) : 1).toFixed(3)}, lit( at ), sharp ), vec3( 14.0 ) );
  vec2 edge = 1.0 - smoothstep( vec2( 0.42 ), vec2( 0.5 ), abs( at - 0.5 ) );
  vec3 sky = airAt( mat3( back ) * r, 0.0 );
  f *= much * edge.x * edge.y;
  // No more sky is taken out of it than went in: too much, and what is left is red.
  vec3 out1 = sky * f; vec3 of = c * 0.8 / max( out1, vec3( 1e-5 ) );
  return c - out1 * min( 1.0, min( of.x, min( of.y, of.z ) ) ) + seen * f;
}
#endif
void main() {
  vec3 here = lit( vUv );
  vec3 c = here; float soft = 0.0;
  #if ${mirror ? 1 : 0}
  if ( wetHow.x > 0.0 && wetHow.w < 0.5 ) { float much = 1.0 - texture2D( light, vUv ).a; if ( much > 0.03 ) c = gleam( c, much ); }
  #endif
  #if ${corners ? 1 : 0}
  if ( cornered > 0.5 ) {
    // The four nearest, by how near to this in depth each is.
    float z = deep( vUv );
    vec2 at = vUv / dotC - 0.5; vec2 f = fract( at ); at = ( floor( at ) + 0.5 ) * dotC;
    vec2 sum = vec2( 0.0 ); float k = 0.0;
    for ( float y = 0.0; y < 2.0; y ++ ) for ( float x = 0.0; x < 2.0; x ++ ) {
      vec4 s = texture2D( corners, at + vec2( x, y ) * dotC );
      float w = ( x > 0.5 ? f.x : 1.0 - f.x ) * ( y > 0.5 ? f.y : 1.0 - f.y ) + 0.01;
      w *= 1.0 / ( 0.002 + abs( unpackRGToDepth( s.yz ) - z ) / z );
      s.w *= s.w; sum += s.xw * w; k += w;
    }
    float seen = sum.x / k;
    // It is the sky's light it keeps out, and not much of the sun's.
    float bright = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
    c *= mix( mix( seen * seen, seen, 0.5 ), 1.0, smoothstep( 0.25, 1.2, bright ) * 0.7 );
    c = c * ( 1.0 - sum.y / k * 0.6 ) + airInk * sum.y / k;
  }
  #endif
  #if ${glow ? 1 : 0}
  c = mix( c, texture2D( glow, vUv ).rgb, 0.045 );
  #endif
  #if ${focus}
  if ( focus.y > 0.0 ) {
    // How far out of focus it is: nought at what is looked at, and for a way on either side.
    float z = deep( vUv ) * lens.w; float blur = min( max( abs( z - focus.x ) / z - focus.z, 0.0 ), 1.3 ) * focus.y;
    if ( blur > dot1.y * 0.5 ) {
      float turn = 6.2832 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
      vec3 sum = here; float k = 1.0; float back = step( focus.x, z );
      for ( int i = 0; i < ${focus}; i ++ ) {
        float f = float( i ) + 0.5; float r = sqrt( f / ${focus}.0 ) * blur; float a = turn + f * 2.3999632;
        vec2 at = vUv + r * vec2( cos( a ) * lens.y / lens.x, sin( a ) );
        // Nothing that is sharp, and nearer, is spread over what is not.
        float q = deep( at ) * lens.w; float w = max( 0.02, mix( 1.0, clamp( ( max( abs( q - focus.x ) / q - focus.z, 0.0 ) * focus.y ) / max( r, 1e-5 ), 0.0, 1.0 ), step( q, z ) * back ) );
        sum += min( lit( at ), vec3( 12.0 ) ) * w; k += w;
      }
      const vec3 seenAs = vec3( 0.2126, 0.7152, 0.0722 ); // and the dark in its corners, and what a puddle has in it, stay as they were
      c = sum / k * min( ( dot( c, seenAs ) + 0.004 ) / ( dot( here, seenAs ) + 0.004 ), 6.0 ); soft = min( 1.0, blur / dot1.y - 0.5 );
    }
  }
  #endif
  if ( look.y > 0.0 && soft < 1.0 ) {
    vec3 near4 = lit( vUv + vec2( dot1.x, 0.0 ) ) + lit( vUv - vec2( dot1.x, 0.0 ) ) + lit( vUv + vec2( 0.0, dot1.y ) ) + lit( vUv - vec2( 0.0, dot1.y ) );
    vec3 more = ( here - near4 * 0.25 ) * look.y * ( 1.0 - soft );
    c = max( c + clamp( more, - c * 0.35, c * 0.35 ), 0.0 );
  }
  c = film( c * look.x );
  vec2 edge = vUv - 0.5;
  c *= 1.0 - dot( edge, edge ) * 0.28;
  c = mix( c * 12.92, 1.055 * pow( max( c, 1e-6 ), vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) );
  // A sky has more shades of blue in it than a screen has.
  c += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 170.0;
  gl_FragColor = vec4( c, 1.0 );
}`;

const EXPOSURE = 1.08;

/* The sizes the picture may be drawn at, of the size it is shown at. */
const SHARES = [1, 0.86, 0.74, 0.62, 0.52];

export function buildPicture(renderer, spec, { pixelRatio, daylight, wet, tooMuch = () => {} }) {
  const haze = daylight.uniforms.airHaze;
  const squeezed = { value: 1 };
  const flat = new THREE.Camera();
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const sheet = new THREE.Mesh(tri);
  sheet.frustumCulled = false;
  const made = (name, fragmentShader, uniforms, more = {}) => new THREE.ShaderMaterial({
    name, vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...more,
  });
  const back = { value: new THREE.Matrix4() }; // from the camera to the world
  const v2 = () => ({ value: new THREE.Vector2() });
  const lens = { value: new THREE.Vector4() };
  const aside = { value: new THREE.Vector2() };

  /* How many times a dot's edges can be looked at is a question about this
     kind of dot: a card may do sixteen of the ordinary ones and four of
     these, and asking for more gets no picture at all. */
  const gl = renderer.getContext();
  const can = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) ?? [];
  const samples = Math.min(spec.samples, can.length ? Math.max(...can) : 0);

  const depth = new THREE.DepthTexture(4, 4);
  const light = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthTexture: depth });
  light.texture.name = 'light';
  const small = (type, name) => {
    const t = new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false });
    t.texture.name = name;
    return t;
  };
  const cornersOn = spec.corners > 0;
  const c1 = cornersOn ? small(THREE.UnsignedByteType, 'corners') : null;
  const c2 = cornersOn ? small(THREE.UnsignedByteType, 'corners-soft') : null;
  for (const t of [c1, c2]) if (t) { t.texture.minFilter = THREE.NearestFilter; t.texture.magFilter = THREE.NearestFilter; }
  const glows = Array.from({ length: spec.glow }, (_, i) => small(THREE.HalfFloatType, `glow-${i}`));

  const cornersMat = cornersOn && made('corners', CORNERS(spec.corners, AIRY(spec.lamps, spec.shafts)), { ...daylight.uniforms, ...daylight.airy.uniforms, depths: { value: depth }, dot1: v2(), lens, aside });
  const blurMat = cornersOn && made('corners-blur', CORNERS_BLUR, { from: { value: c1.texture }, dot1: v2() });
  const downMat = made('glow-down', GLOW_DOWN, { from: { value: null }, dot1: v2(), first: { value: 0 }, squeezed });
  const upMat = made('glow-up', GLOW_UP, { from: { value: null }, dot1: v2(), share: { value: 0.75 } }, { transparent: true, blending: THREE.AdditiveBlending });
  const developMat = made('develop', DEVELOP({ corners: cornersOn, glow: spec.glow, mirror: spec.mirror, focus: spec.focus ?? 0, pars: daylight.pars }), {
    ...daylight.uniforms, ...wet, back,
    light: { value: light.texture }, depths: { value: depth }, corners: { value: c2?.texture ?? null }, cornered: { value: 1 }, glow: { value: glows[0]?.texture ?? null },
    dot1: v2(), dotC: v2(), lens, aside, airInk: daylight.airy.ink, look: { value: new THREE.Vector4(EXPOSURE, 0, 1.33, 1.04) }, squeezed,
    focus: { value: new THREE.Vector3(5, 0, 1) },
  });

  function pass(material, target) {
    sheet.material = material;
    renderer.setRenderTarget(target);
    renderer.render(sheet, flat);
  }

  let shown = [4, 4]; // the canvas, in the page's own dots
  let step = 0;
  const drawn = new THREE.Vector2(4, 4);
  function fit() {
    /* As many dots as this level is for, and no more: a phone's window on the
       farm is small and gets all of its own, a wall of a screen does not. */
    const most = Math.sqrt(Math.min(1, (spec.dots * 1e6) / Math.max(1, shown[0] * shown[1] * pixelRatio * pixelRatio)));
    const share = SHARES[step] * most;
    const w = Math.max(4, Math.round(shown[0] * pixelRatio * share));
    const h = Math.max(4, Math.round(shown[1] * pixelRatio * share));
    drawn.set(w, h);
    light.setSize(w, h);
    const [hw, hh] = [Math.max(2, w >> 1), Math.max(2, h >> 1)];
    c1?.setSize(hw, hh);
    c2?.setSize(hw, hh);
    glows.forEach((g, i) => g.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    developMat.uniforms.dot1.value.set(1 / w, 1 / h);
    developMat.uniforms.dotC.value.set(1 / hw, 1 / hh);
    // The smaller it is drawn, the more it wants sharpening when it is stretched.
    developMat.uniforms.look.value.y = 0.12 + (1 - share) * 0.7;
    if (cornersMat) {
      cornersMat.uniforms.dot1.value.set(1 / w, 1 / h);
      blurMat.uniforms.dot1.value.set(1 / hw, 1 / hh);
    }
  }

  /** The scene, through the camera, on to `target` (the canvas, if none).
      `squeeze` is whether its light is written down squeezed (daylight.js):
      not in a room, whose walls stop short of the picture's edge. */
  function render(scene, camera, { target = null, squeeze = true, exposure = 1, focus = null } = {}) {
    if (focus) developMat.uniforms.focus.value.set(...focus); else developMat.uniforms.focus.value.y = 0;
    developMat.uniforms.look.value.x = EXPOSURE * exposure;
    const autoClear = renderer.autoClear;
    const t = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom;
    lens.value.set(t * camera.aspect, t, camera.near, camera.far);
    const over = camera.view?.enabled ? camera.view : null;
    aside.value.set(over ? (2 * over.offsetX) / over.fullWidth : 0, over ? (-2 * over.offsetY) / over.fullHeight : 0);
    back.value.copy(camera.matrixWorld);
    squeezed.value = haze.value.w = squeeze ? 1 : 0;
    renderer.setRenderTarget(light);
    renderer.render(scene, camera);
    haze.value.w = 0;
    if (cornersOn && !bare) { daylight.airy.from(camera, squeeze); pass(cornersMat, c1); pass(blurMat, c2); }
    developMat.uniforms.cornered.value = cornersOn && !bare ? 1 : 0;
    let from = light.texture;
    let size = drawn;
    glows.forEach((g, i) => {
      downMat.uniforms.from.value = from;
      downMat.uniforms.dot1.value.set(1 / size.x, 1 / size.y);
      downMat.uniforms.first.value = i ? 0 : 1;
      pass(downMat, g);
      from = g.texture;
      size = new THREE.Vector2(g.width, g.height);
    });
    renderer.autoClear = false;
    for (let i = glows.length - 1; i > 0; i -= 1) {
      upMat.uniforms.from.value = glows[i].texture;
      upMat.uniforms.dot1.value.set(1 / glows[i].width, 1 / glows[i].height);
      pass(upMat, glows[i - 1]);
    }
    renderer.autoClear = autoClear;
    pass(developMat, target);
    renderer.setRenderTarget(target);
  }

  /* ---------------------------------------------------------------- */
  /* Giving way                                                         */
  /* ---------------------------------------------------------------- */

  /* Drawn at thirty a second and no more, so 33 ms is a machine keeping up.
     It gives way past 43, quickly if it is far past, and is given it back
     when it has kept up for a while: a while three times as long, each time
     it turns out not to be able to hold it. A picture that keeps changing its
     mind is worse than one a little soft.

     When it is as small as it goes, the dark in corners goes too. After that
     there is nothing left to give, and it says so. */
  let bare = false; // whether the corners have been given up
  let least = 0; // no larger than this, if it is to be sparing
  let gap = 0; // the gap between pictures, on average, in ms
  let behind = 0; // and how long it has been too long, or short enough
  let ahead = 0;
  const failed = SHARES.map(() => 0); // how often it could not hold each
  let said = false;
  function took(real, every = 1000 / 30) {
    const ms = (real * (1000 / 30)) / every; // as if it had been asked for thirty
    const m = Math.min(ms, 250); // one long stall is only one
    gap = gap ? gap * 0.9 + m * 0.1 : m;
    behind = gap > 43 ? behind + Math.min(ms, 100) : 0;
    ahead = gap < 36 ? ahead + ms : 0;
    if (behind > (gap > 80 ? 600 : 1800)) {
      if (step < SHARES.length - 1) { failed[step] += 1; step += 1; fit(); }
      else if (cornersOn && !bare) bare = true;
      else if (!said) { said = true; tooMuch(); }
    } else if (step > least && ahead > 9000 * 3 ** (failed[step - 1] - 1)) {
      step -= 1;
      fit();
    } else return;
    gap = behind = ahead = 0; // and see how that goes
  }

  /** Does `ask` as if it were being drawn. A shader is made for where its
      colours are going, and one asked for in advance while they were going to
      the canvas was another shader: for seven steps everything on the farm was
      made ready twice, and the second time while she waited. */
  function asDrawn(ask) {
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(light);
    try { return ask(); } finally { renderer.setRenderTarget(was); }
  }

  return {
    render,
    asDrawn,
    took,
    setSize(w, h) { shown = [w, h]; fit(); },
    look: developMat.uniforms.look.value,
    state: () => ({ share: SHARES[step], width: drawn.x, height: drawn.y, gap, samples, glow: glows.length, corners: bare ? 0 : spec.corners }),
    /** Smaller, and without the dark in corners: about half the dots, and the most
        of what is worked out for each. Whether to, and back again. */
    spare(on) { least = on ? 2 : 0; step = on ? Math.max(step, least) : 0; bare = on; gap = behind = ahead = 0; fit(); },
    /** For a test: which dots of the last picture are no number at all, from the lower left,
        and the most light there is in any that is. */
    flaws() {
      const { x: w, y: h } = drawn;
      const dots = new Uint16Array(w * h * 4);
      renderer.readRenderTargetPixels(light, 0, 0, w, h, dots);
      const none = []; let most = 0;
      for (let i = 0; i < dots.length; i += 4) {
        const v = Math.max(...[0, 1, 2].map((k) => ((dots[i + k] & 0x7c00) === 0x7c00 ? 0xffff : dots[i + k] < 0x8000 ? dots[i + k] : 0)));
        if (v === 0xffff) none.push([(i / 4) % w, Math.floor(i / 4 / w)]); else if (v > most) most = v;
      }
      return { of: w * h, none, brightest: THREE.DataUtils.fromHalfFloat(most) };
    },
    /** For a test, which has no card to be slow on. */
    giveWay(to) { step = Math.max(0, Math.min(SHARES.length - 1, to)); bare = to >= SHARES.length; fit(); },
    dispose() { for (const t of [light, c1, c2, ...glows]) t?.dispose(); },
  };
}
