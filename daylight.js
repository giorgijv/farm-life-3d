/* daylight.js — the light a machine with a graphics card draws by.
 *
 * One sum (air.js) says what the sun and the sky are at this minute. From it
 * come the light that casts shadows, the light in the shade, what is mirrored
 * in anything smooth, and the haze down the street: here they are put where
 * every material in the game can reach them.
 *
 * All of that is done by rewriting four of three.js's own pieces of shader,
 * before any material has been made from them. So a hen, a bus and a church
 * are lit alike, whoever built them, and none of them had to be told.
 *
 * The brightness of things is the brightness a camera would give them: white
 * paint in the noon sun is about 1. As the sun goes down the light goes much
 * faster than the picture does, as it does for an eye, which opens. By night
 * it is the lamps and the moon, at the strengths they have always had.
 */
import * as THREE from 'three';
import { buildAir, shed, SKY_W, SKY_H } from './air.js';
import { buildClouds, CLOUD_MAP } from './clouds.js';
import { buildLamps, lampPars, lampLight } from './lamps.js';

/* How bright a picture is, by how high the sun is: 1 at noon. What it is
   judged by is partly the ground and partly a wall that faces the sun, which
   is as bright an hour before sunset as it was at noon. The first of the sun is
   a tenfold more than the sky, and lies on nothing yet but the tops of things: an
   eye that shut on that made the street darker at sunrise, and lighter again
   once the sun had set. So it is let in as fast there as the light comes. */
const KEY = [[-16, 0], [-12, 0.012], [-9, 0.029], [-6, 0.046], [-4, 0.06], [-2, 0.078], [-0.3, 0.1], [0, 0.146], [0.25, 0.23], [1, 0.323], [2, 0.42], [3, 0.5], [5, 0.67], [10, 0.83], [20, 0.92], [40, 1]];
const NOON = 4.4;
const judged = (alt) => 0.35 + 0.65 * Math.max(0, Math.sin(alt * DEG));
const LOWEST = -8; // below which the sky's shape is taken to stay as it is
const DEG = Math.PI / 180;

function along(stops, x) {
  if (x <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i += 1) {
    const [a, l] = stops[i];
    const [b, was] = stops[i - 1];
    if (x <= a) return was + ((x - b) / (a - b)) * (l - was);
  }
  return stops[stops.length - 1][1];
}
/** How far an eye is open: what the light is to be multiplied by, with the sun so
    high, and so much light from it and from the sky. */
export const eyeOpen = (alt, sun, sky) => { const all = sun * judged(alt) + sky; return all > 0 ? (NOON * along(KEY, alt)) / all : 0; };
const luma = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;

/* A value every material holds the same one of. three.js gives each material
   its own copy of a uniform, made with clone(); so these, asked for a copy,
   hand over themselves. */
const shared = (v) => { v.clone = () => v; return v; };

/** What a shader needs to ask what colour the sky is that way. */
export const PARS = /* glsl */`
#ifndef AIR
#define AIR
uniform sampler2D airSky;
uniform vec3 airToward;  // the way to the sun, along the ground
uniform vec3 airGround;  // what the ground sends back up
uniform vec4 airHaze;    // how thick, how far one sees, how much is mirrored, whether to squeeze
uniform vec3 airMist;    // how thick that is on the ground, how high it goes, and whether there is snow
/* How much mist there is along the way from the camera: thick at the ankles, and
   none to speak of over the roofs. */
float airMisty( vec3 way, float far ) {
  float k = clamp( way.y * far / airMist.y, -40.0, 40.0 );
  return airMist.x * far * exp( - max( cameraPosition.y, 0.0 ) / airMist.y ) * ( abs( k ) < 0.001 ? 1.0 : ( 1.0 - exp( - k ) ) / k );
}
vec3 airAt( vec3 dir, float soft ) {
  float up = asin( clamp( dir.y, 0.0, 1.0 ) );
  vec2 flatly = dir.xz + vec2( 1e-5, 0.0 );
  float turn = acos( clamp( dot( normalize( flatly ), airToward.xz ), -1.0, 1.0 ) );
  vec2 at = sqrt( vec2( turn / 3.14159265, up / 1.57079633 ) );
  return textureLod( airSky, ( at * ${(SKY_W - 1).toFixed(1)} + 0.5 ) / ${SKY_W.toFixed(1)}, soft ).rgb;
}
/* What there is at the end of a street, past where the town stops being drawn: the
   plain, five kilometres of it, or the sky if one is looking over that. */
float airBumps( float a, float n ) { // round the horizon, n to the circle
  float i = floor( a * n ); float f = a * n - i; f = f * f * ( 3.0 - 2.0 * f );
  vec2 h = fract( sin( mod( vec2( i, i + 1.0 ), n ) * 12.9898 + n ) * 43758.547 );
  return mix( h.x, h.y, f );
}
float airCrowns( float a, float n ) { // trees in a row, with round tops
  float q = a * n; float f = fract( q ) * 2.0 - 1.0;
  float h = fract( sin( mod( floor( q ), n ) * 78.233 + n ) * 43758.547 );
  return ( 0.3 + 0.7 * h ) * sqrt( 1.0 - 0.75 * f * f );
}
float airLeaves( vec2 p ) {
  vec2 i = floor( p ); vec2 f = p - i; f = f * f * ( 3.0 - 2.0 * f );
  vec4 h = fract( sin( vec4( dot( i, vec2( 12.99, 78.23 ) ), dot( i + vec2( 1.0, 0.0 ), vec2( 12.99, 78.23 ) ), dot( i + vec2( 0.0, 1.0 ), vec2( 12.99, 78.23 ) ), dot( i + 1.0, vec2( 12.99, 78.23 ) ) ) ) * 43758.547 );
  return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y );
}
/* Rows of trees between the fields, one behind another, in front of whatever is there. */
vec3 airWoods( vec3 c, vec3 way, vec3 sky ) {
  if ( abs( way.y ) > 0.07 ) return c;
  float round1 = atan( way.z, way.x ) * 0.15915494 + 0.5;
  float eye = max( cameraPosition.y, 1.5 );
  float soft = 0.0004 + 0.8 * fwidth( way.y );
  for ( float k = 0.0; k < 4.0; k ++ ) {
    float off = 2500.0 * pow( 0.52, k ) * ( 0.84 + 0.32 * airBumps( round1 + k * 0.21, 23.0 + k * 6.0 ) );
    float there = smoothstep( 0.42, 0.47, airBumps( round1 + k * 0.31, floor( 61.0 - 9.0 * k ) ) + 0.16 * airBumps( round1, 400.0 ) );
    if ( there <= 0.0 ) continue;
    float foot = - eye / off;
    if ( way.y < foot - soft || way.y > foot + 19.0 / off + soft ) continue;
    float n = floor( 6.0 * 2500.0 * pow( 0.52, k ) / 8.0 );
    float tall = max( airCrowns( round1, n ), 0.92 * airCrowns( round1 + 0.37 / n, floor( n * 1.61 ) ) );
    // Leaves, a stride across, until they are too small to see.
    vec2 on = vec2( round1 * 6.2831853, way.y ) * off; float fine = 1.0 - smoothstep( 0.35, 1.2, fwidth( way.y ) * off );
    float leafy = mix( 0.5, airLeaves( on * 0.55 ) * 0.6 + airLeaves( on * 1.7 ) * 0.4, fine );
    float high = ( way.y - foot ) * off;
    float top = ( 2.5 + 13.5 * tall ) * there + ( leafy - 0.5 ) * 5.0 * there;
    float in_ = ( 1.0 - smoothstep( top - soft * off, top + soft * off, high ) ) * smoothstep( foot - soft, foot + soft, way.y );
    float lit = clamp( high / 14.0 + ( leafy - 0.5 ) * 0.9 + 0.35 * ( tall - 0.5 ), 0.0, 1.0 );
    vec3 wood = airGround * mix( mix( vec3( 0.13, 0.24, 0.07 ), vec3( 0.46, 0.78, 0.20 ), lit ), vec3( 0.3 + 0.35 * lit ), airMist.z );
    c = mix( c, mix( wood, sky, 1.0 - exp( - airHaze.x * off * 0.85 ) ), in_ );
  }
  return c;
}
vec3 airBeyond( vec3 way ) {
  vec3 sky = airAt( vec3( way.x, max( way.y, 0.012 ), way.z ), 0.0 );
  if ( way.y > 0.07 ) return sky;
  vec3 c = sky;
  if ( way.y < 0.0 ) {
    // Fields to the foot of the hills, each with something else in it.
    float d = max( cameraPosition.y, 1.5 ) / max( - way.y, 0.0002 );
    vec2 g = ( cameraPosition.xz + way.xz * d ) * mat2( 0.88, 0.47, - 0.47, 0.88 ) / vec2( 74.0, 190.0 );
    vec2 h = fract( sin( vec2( dot( floor( g ), vec2( 127.1, 311.7 ) ), dot( floor( g ), vec2( 269.5, 183.3 ) ) ) ) * 43758.547 );
    float clear = exp( - d * 0.0011 );
    vec3 field = mix( vec3( 0.86, 1.30, 0.46 ), h.x > 0.72 ? vec3( 1.42, 1.22, 0.56 ) : h.x < 0.2 ? vec3( 0.60, 0.92, 0.34 ) : vec3( 0.88, 1.36, 0.46 ) * ( 0.85 + 0.3 * h.y ), 0.75 * clear );
    vec3 land = airGround * mix( field, vec3( 1.0 ), airMist.z );
    c = mix( land, sky, 1.0 - exp( - airHaze.x * min( d, 9000.0 ) * 0.8 ) );
  }
  return airWoods( c, way, sky );
}
/* A dot on an edge is the average of what is on either side of it, and the
   average of a white wall in the sun and a dark door is nearly the wall: the
   edge comes out in steps. So light is written down squeezed, all of it into
   0 to 1, averaged like that, and let out again in picture.js. */
vec3 airSqueeze( vec3 c ) { c = max( c, 0.0 ); return c / ( 1.0 + airHaze.w * max( c.r, max( c.g, c.b ) ) ); }
#endif
`;

/* The sun's shadow: from the sharp picture of what is round her, and past the
   edge of that from the wide one. */
const shade = ({ taps, contact }) => /* glsl */`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2
uniform highp sampler2DShadow airNear;
uniform highp sampler2DShadow airFar;
uniform vec4 airNearSize; // a dot, across, deep, and how fast an edge softens
uniform vec4 airFarSize;
float airNoise( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
vec2 airSpot( float i, float n, float turn ) {
  float a = i * 2.39996323 + turn;
  return sqrt( ( i + 0.5 ) / n ) * vec2( cos( a ), sin( a ) );
}
/* How the thing being lit slopes, as the sun sees it: without that a wide
   soft edge finds the thing itself in its own way. */
vec2 airSlope( vec3 at ) {
  vec3 a = dFdx( at ); vec3 b = dFdy( at );
  float det = a.x * b.y - a.y * b.x;
  return abs( det ) < 1e-14 ? vec2( 0.0 ) : vec2( b.y * a.z - a.y * b.z, a.x * b.z - b.x * a.z ) / det;
}
/* Each dot looks in its own few places. So do the three it shares a square
   with, and between them they have a much better idea. */
vec2 airAgree( vec2 v ) {
  vec2 q = 1.0 - 2.0 * mod( floor( gl_FragCoord.xy ), 2.0 );
  v += dFdx( v ) * q.x * 0.5;
  return v + dFdy( v ) * q.y * 0.5;
}
float airByChance = 0.0; // how far the four dots of a square have looked in different places
float airShade( highp sampler2DShadow picture, vec3 at, vec2 slope, vec4 size, float turn, float found ) {
  slope = clamp( slope, - 6.0 * size.y / size.z, 6.0 * size.y / size.z );
  at.z -= ( abs( slope.x ) + abs( slope.y ) ) * size.x; // a dot of it is one depth all over
  float wide = max( found, size.x * 1.3 );
  /* An edge a dot or two across is even without every dot of ours looking in places of its
     own: that is for the wide soft ones, and on a sharp one it is a comb, which jumps as she walks. */
  float chance = smoothstep( 2.0, 5.0, wide / size.x );
  turn *= chance; airByChance = max( airByChance, chance );
  float lit = 0.0;
  for ( float i = 0.0; i < ${taps.toFixed(1)}; i ++ ) {
    vec2 off = airSpot( i, ${taps.toFixed(1)}, turn ) * wide;
    lit += texture( picture, vec3( at.xy + off, at.z + dot( slope, off ) ) );
  }
  return lit / ${taps.toFixed(1)};
}
#if ${contact ? 1 : 0}
/* How far off is whatever is in the way? The further, the softer its edge. */
float airFind( sampler2D depths, vec3 at, vec2 slope, vec4 size, float turn ) {
  slope = clamp( slope, - 6.0 * size.y / size.z, 6.0 * size.y / size.z );
  float search = min( 0.3, size.w * 26.0 ) / size.y + size.x;
  vec2 sum = vec2( 0.0 ); // of how far off they are, and how many
  for ( float i = 0.0; i < 6.0; i ++ ) {
    vec2 off = airSpot( i, 6.0, turn ) * search;
    float over = at.z + dot( slope, off ) - unpackRGBAToDepth( texture2D( depths, at.xy + off ) );
    if ( over > 0.00006 + ( abs( slope.x ) + abs( slope.y ) ) * size.x ) sum += vec2( over, 1.0 );
  }
  sum = airAgree( sum );
  return sum.y < 0.1 ? 0.0 : min( ( sum.x / sum.y ) * size.z * size.w, 0.45 ) / size.y;
}
#endif
float airShadow( bool facing ) {
  /* The four dots of a square look in four directions a quarter turn apart, and the ones
     that lie crosswise in opposite ones. airAgree() is told by some cards how the upper two
     differ and not how the lower two do, and then the fourth is only right if either
     crossing pair comes to the same. */
  vec2 one = mod( floor( gl_FragCoord.xy ), 2.0 );
  float turn = ( airNoise( floor( gl_FragCoord.xy * 0.5 ) ) + 0.5 * one.y + 0.25 * abs( one.x - one.y ) ) * 6.2831853;
  vec3 a = vDirectionalShadowCoord[ 0 ].xyz; a.z += directionalLightShadows[ 0 ].shadowBias;
  vec3 b = vDirectionalShadowCoord[ 1 ].xyz; b.z += directionalLightShadows[ 1 ].shadowBias;
  vec2 sa = airSlope( a ); vec2 sb = airSlope( b );
  float lit = 0.0;
  if ( facing ) {
    vec2 q = abs( a.xy - 0.5 ) * 2.0; float edge = max( q.x, q.y );
    float over = smoothstep( 0.84, 0.97, edge );
    lit = 1.0;
    if ( over < 1.0 && a.z < 1.0 ) {
      float found = 0.0;
      #if ${contact ? 1 : 0}
        found = airFind( directionalShadowMap[ 0 ], a, sa, airNearSize, turn );
      #endif
      lit = airShade( airNear, a, sa, airNearSize, turn, found );
    }
    if ( over > 0.0 ) {
      vec2 r = abs( b.xy - 0.5 ) * 2.0; float end = max( r.x, r.y );
      float wide = end < 1.0 && b.z < 1.0 ? airShade( airFar, b, sb, airFarSize, turn, 0.0 ) : 1.0;
      lit = mix( lit, mix( wide, 1.0, smoothstep( 0.85, 1.0, end ) ), over );
    }
  }
  return clamp( mix( lit, airAgree( vec2( lit ) ).x, airByChance ), 0.0, 1.0 );
}
#endif
`;

/** Teaches every material made after this to be lit by it. */
function teach(uniforms, spec) {
  const C = THREE.ShaderChunk;
  C.lights_pars_begin = `${PARS}\n${lampPars(spec.lamps)}\n${C.lights_pars_begin}`;
  C.shadowmap_pars_fragment = `${C.shadowmap_pars_fragment}\n${shade(spec)}`;
  /* The two shadow pictures belong to one sun, not two. */
  const loop = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
  C.lights_fragment_begin = C.lights_fragment_begin.replace(loop, /* glsl */`
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && defined( RE_Direct )
    {
      directLight.color = directionalLights[ 0 ].color;
      directLight.direction = directionalLights[ 0 ].direction;
      directLight.visible = true;
      #ifdef THROUGH
        // A leaf has light on it whichever way it is turned, and lets some by:
        // most of it straight on, which is why a tree is brightest against the sun.
        directLight.color *= airShadow( true );
        float by = 0.16 + 0.5 * pow( clamp( - dot( geometryViewDir, directLight.direction ), 0.0, 1.0 ), 5.0 );
        by *= 1.0 - 0.6 * clamp( dot( geometryNormal, directLight.direction ), 0.0, 1.0 );
        reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3( 1.25, 1.2, 0.5 ) * by;
      #else
      if ( receiveShadow ) directLight.color *= airShadow( dot( geometryNormal, directLight.direction ) > 0.0 );
      #endif
      #ifdef FLESH
        /* With the sun behind somebody, what of a sleeve or a lip it still gets to is thinner
           than a dot, and came out as a row of them that sparkled as they went. In hair it is right. */
        float behind = - dot( geometryViewDir, directLight.direction );
        float edge = smoothstep( 0.4, 0.9, dot( geometryNormal, directLight.direction ) ) * ( 1.0 - smoothstep( 0.5, 0.85, behind ) );
        directLight.color *= mix( 1.0, edge, smoothstep( 0.1, 0.5, behind ) * ( 1.0 - vSort.w ) );
        // Light goes a little way into skin, and what comes out again where it turns away is red.
        directLight.color *= mix( vec3( 1.0 ), vec3( 1.4, 0.9, 0.78 ), vSort.y * ( 1.0 - smoothstep( 0.0, 0.5, dot( geometryNormal, directLight.direction ) ) ) );
      #endif
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    }
    #endif
    #if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && ! ( defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 )`);
  C.lights_fragment_begin += lampLight(spec.lamps);
  /* What is smooth mirrors the sky, or the ground if it faces that way. */
  C.lights_fragment_maps += /* glsl */`
    #if defined( RE_IndirectSpecular ) && ! defined( USE_ENVMAP )
    {
      vec3 mirrored = inverseTransformDirection( reflect( - geometryViewDir, geometryNormal ), viewMatrix );
      vec3 seen = airAt( mirrored, material.roughness * 4.0 );
      #ifdef COACH
        // Along a street what a car has in its side is roofs and trees, against the sky.
        float along = atan( mirrored.z, mirrored.x ) * 0.15915494 + 0.5 + ( vStands.x + vStands.z ) * 0.004; along -= floor( along );
        float roofs = 0.07 + 0.17 * airBumps( along, 11.0 ) + 0.05 * airBumps( along, 37.0 );
        float blurred = 0.02 + material.roughness * 0.35;
        seen = mix( airGround * vec3( 0.62, 0.66, 0.60 ), seen, smoothstep( roofs - blurred, roofs + blurred, mirrored.y ) );
      #endif
      #ifdef PANES
        seen = streetIn( mirrored, seen );
        radiance += seen * airHaze.z;
      #else
      radiance += mix( airGround, seen, smoothstep( -0.12 - material.roughness * 0.5, 0.06 + material.roughness * 0.5, mirrored.y ) ) * airHaze.z;
      #endif
    }
    #endif`;
  C.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying vec3 vAirRay;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n\tvAirRay = mvPosition.xyz * mat3( viewMatrix );\n#endif';
  C.fog_pars_fragment = `${PARS}\n#ifdef USE_FOG\n\tvarying vec3 vAirRay;\n#endif`;
  C.fog_fragment = /* glsl */`
    #ifdef USE_FOG
    {
      float far = length( vAirRay );
      vec3 way = vAirRay / max( far, 0.001 );
      // It lies low, so there is less of it looking up.
      float gone = 1.0 - exp( - airHaze.x * far * ( 1.0 - 0.55 * clamp( way.y * 3.0, 0.0, 1.0 ) ) - ( airMist.x > 0.0 ? airMisty( way, far ) : 0.0 ) );
      if ( far > airHaze.y * 0.62 ) gl_FragColor.rgb = mix( gl_FragColor.rgb, airBeyond( way ), smoothstep( airHaze.y * 0.62, airHaze.y * 0.97, far ) );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, airAt( vec3( way.x, max( way.y, 0.012 ), way.z ), 0.0 ), gone );
    }
    #endif
    gl_FragColor.rgb = airSqueeze( gl_FragColor.rgb );`;
  for (const name of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'points']) {
    Object.assign(THREE.ShaderLib[name].uniforms, uniforms);
  }
  Object.assign(THREE.UniformsLib.fog, uniforms); // for a shader of our own that asks for the haze
}

/** The light, and everything that carries it. `sun` is the light that is there
    already. */
export function buildDaylight(renderer, spec, { sun }) {
  const air = buildAir();
  /* Two of them, so that one can be worked out a few rows a frame while the
     other is being looked at. */
  let raw = new Float32Array(SKY_W * SKY_H * 4);
  let next = new Float32Array(SKY_W * SKY_H * 4);
  const seen = new Float32Array(SKY_W * SKY_H * 4);

  const levels = [];
  for (let w = SKY_W; w >= 4; w /= 2) levels.push({ data: new Uint16Array(w * w * 4), width: w, height: w });
  const skyTexture = shared(new THREE.DataTexture(levels[0].data, SKY_W, SKY_H, THREE.RGBAFormat, THREE.HalfFloatType));
  skyTexture.mipmaps = levels;
  skyTexture.minFilter = THREE.LinearMipmapLinearFilter;
  skyTexture.magFilter = THREE.LinearFilter;
  skyTexture.generateMipmaps = false;

  /* The wide shadow: another light, pointed the same way, that lights
     nothing. It is there for its picture. */
  const wide = new THREE.DirectionalLight(0xffffff, 0);
  wide.name = 'sun-wide';
  const NEAR_HALF = 24;
  const FAR_HALF = 130;
  const shadows = [[sun, spec.near, NEAR_HALF], [wide, spec.far, FAR_HALF]].map(([light, dots, half]) => {
    light.castShadow = true;
    const { shadow } = light;
    shadow.mapSize.set(dots, dots);
    const depth = shared(new THREE.DepthTexture(dots, dots));
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = THREE.LinearFilter;
    depth.magFilter = THREE.LinearFilter;
    shadow.map = new THREE.WebGLRenderTarget(dots, dots, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: depth });
    renderer.initRenderTarget(shadow.map); // a picture nothing has been drawn in yet is not one that can be compared with
    Object.assign(shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 320 });
    shadow.camera.updateProjectionMatrix();
    shadow.autoUpdate = false;
    shadow.bias = -0.00003;
    shadow.normalBias = half === NEAR_HALF ? 0.008 : 0.1;
    /* The sun is half a degree across, and an edge softens by about a
       hundredth of how far off it is. */
    return { light, depth, half, size: shared(new THREE.Vector4(1 / dots, half * 2, 319, 0.0115)) };
  });

  const u = {
    airSky: { value: skyTexture },
    airToward: { value: shared(new THREE.Vector3(1, 0, 0)) },
    airGround: { value: shared(new THREE.Vector3()) },
    airHaze: { value: shared(new THREE.Vector4(0.0012, spec.sight, 1, 0)) },
    airMist: { value: shared(new THREE.Vector3(0, 2.2, 0)) },
    airNear: { value: shadows[0].depth },
    airFar: { value: shadows[1].depth },
    airNearSize: { value: shadows[0].size },
    airFarSize: { value: shadows[1].size },
  };
  const lamps = buildLamps(spec.lamps);
  Object.assign(u, lamps.uniforms);
  teach(u, spec);

  const probe = new THREE.LightProbe();
  probe.name = 'sky-light';
  const clouds = buildClouds(renderer, spec.clouds);
  const lit = { sun: new THREE.Vector3(), high: new THREE.Vector3(), toward: new THREE.Vector3(0, 1, 0), level: new THREE.Vector3(), rim: new THREE.Color(), alt: 90, key: 1 };

  /* ---------------------------------------------------------------- */
  /* The dome                                                           */
  /* ---------------------------------------------------------------- */

  const dome = new THREE.ShaderMaterial({
    name: 'sky',
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      ...clouds.uniforms,
      airSky: u.airSky, airToward: u.airToward, airGround: u.airGround, airHaze: u.airHaze, airMist: u.airMist,
      sunPosition: { value: new THREE.Vector3(0, 1, 0) },
      airSun: { value: lit.sun },
      airLevel: { value: lit.level },
      airHigh: { value: lit.high },
    },
    vertexShader: /* glsl */`
      varying vec3 vWay;
      void main() {
        vWay = ( modelMatrix * vec4( position, 1.0 ) ).xyz - cameraPosition;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
        gl_Position.z = gl_Position.w * 0.99999; // behind everything, but not past the end
      }`,
    fragmentShader: /* glsl */`
      ${PARS}
      ${CLOUD_MAP}
      uniform vec3 airHigh;
      uniform vec3 sunPosition;
      uniform vec3 airSun;
      uniform vec3 airLevel;
      varying vec3 vWay;
      void main() {
        vec3 way = normalize( vWay );
        vec3 sunward = normalize( sunPosition );
        vec3 sky = airBeyond( way );
        float c = dot( way, sunward );
        float clear = 1.0;
        if ( way.y > 0.0 ) {
          vec4 k = cloudsAt( way ); // how much sun it catches, how much sky, how far off, how much of it
          if ( k.a > 0.002 ) {
            vec3 cloud = airHigh * k.r * 0.26 + airLevel * k.g * 0.33;
            // It goes the way of the hills: into the air, with distance.
            cloud = mix( sky, cloud, exp( - k.b * 1.5 ) );
            sky = mix( sky, cloud, k.a * smoothstep( 0.0, 0.03, way.y ) );
            clear = 1.0 - k.a;
          }
        }
        // The sun itself, far brighter than anything it falls on.
        float disc = smoothstep( 0.99990, 0.99997, c );
        sky += airSun * disc * 14.0 * clear * smoothstep( -0.01, 0.004, way.y );
        // The mist is between here and that, and there is no end to it lying flat.
        if ( airMist.x > 0.0 ) sky = mix( airAt( vec3( way.x, max( way.y, 0.012 ), way.z ), 0.0 ), sky, exp( - airMisty( way, 400.0 ) ) );
        gl_FragColor = vec4( airSqueeze( sky ), 1.0 );
      }`,
  });

  /* ---------------------------------------------------------------- */
  /* Keeping it up to date                                              */
  /* ---------------------------------------------------------------- */

  let paintedAt = null; // the sun's height the table in use was worked out for
  let paintingAt = null; // and the one being worked out
  let row = 0;
  const STEP = 0.25; // degrees
  const ROWS = 6; // a frame
  let toldBy = '';

  /** `alt` in degrees; `toward` the way to the sun; `cloud` 1 for a clear sky,
      less in a storm; `moonlight` 0 to 1; `snow` whether the ground is white. */
  function update({ alt, toward, cloud = 1, moonlight = 0, dark = 0, snow = false, mirror = true, grey = 0, rain = 0, mist = 0 }) {
    const a = Math.max(LOWEST, alt);
    if (paintedAt === null) { air.paint(raw, a * DEG); paintedAt = a; }
    if (paintingAt === null && Math.abs(a - paintedAt) > STEP) { paintingAt = a; row = 0; }
    let fresh = false;
    if (paintingAt !== null) {
      // A clock put forward is not a sun going down: straight there, then.
      const jumped = Math.abs(paintingAt - paintedAt) > 3;
      const to = jumped ? SKY_H : Math.min(SKY_H, row + ROWS);
      air.paint(next, paintingAt * DEG, row, to);
      row = to;
      if (row >= SKY_H) { [raw, next] = [next, raw]; paintedAt = paintingAt; paintingAt = null; fresh = true; }
    }
    const h = Math.hypot(toward.x, toward.z) || 1;
    const [tx, tz] = [toward.x / h, toward.z / h];
    u.airToward.value.set(tx, 0, tz);
    lit.toward.copy(toward).normalize();
    u.airHaze.value.z = mirror ? 1 : 0;
    u.airHaze.value.x = mirror ? 0.0012 + 0.0014 * grey + 0.0075 * rain * (snow ? 1.7 : 1) : 0;
    u.airMist.value.x = mirror ? 0.016 * mist * mist + 0.003 * rain : 0;
    u.airMist.value.z = snow ? 1 : 0;
    airy.set({ grey, rain, mist, alt });
    const told = [paintedAt, alt.toFixed(1), cloud.toFixed(2), moonlight.toFixed(2), dark.toFixed(2), grey.toFixed(2), snow, tx.toFixed(2), tz.toFixed(2)].join();
    if (!fresh && told === toldBy) return lit;
    toldBy = told;

    const bare = shed(raw);
    const beam = air.sunlight(a * DEG);
    const share = judged(a);
    const flat = luma(beam) * share + luma(bare.level);
    const key = along(KEY, alt) * (snow ? 0.74 : 1); // and an eye narrows on snow
    const much = eyeOpen(alt, luma(beam), luma(bare.level)) * (snow ? 0.74 : 1);
    /* And an eye takes the colour of the light for white, though not all the
       way: a red evening is still red. */
    const tint = [0, 1, 2].map((c) => (beam[c] * share + bare.level[c]) / flat);
    const k = tint.map((t) => much * t ** -0.38);

    /* Fair-weather cloud covers about a third of it, and throws its light
       about evenly. A storm covers all of it. */
    const cover = Math.min(1, 0.32 + (1 - cloud) * 1.1);
    // Late in it the red goes out of the west, and what is left is blue.
    const late = along([[-13, 1], [-3, 0]], alt);
    // An eye opens to a dull day, though never so far that it is not one.
    const veil = [0, 1, 2].map((c) => ((beam[c] * Math.max(0.12, Math.sin(a * DEG)) * 0.34 + bare.level[c]) / Math.PI) * k[c] * (0.35 + 0.65 * cloud + 0.62 * grey));
    // By night it is never quite black, and a full moon doubles it.
    for (let j = 0; j < SKY_H; j += 1) {
      const up = j / (SKY_H - 1);
      const share = cover * Math.min(1, up * 1.6);
      for (let i = 0; i < SKY_W; i += 1) {
        const at = (j * SKY_W + i) * 4;
        for (let c = 0; c < 3; c += 1) {
          const night = (NIGHT_LOW[c] + (NIGHT_TOP[c] - NIGHT_LOW[c]) * up) * dark + NIGHT_MOON[c] * moonlight * (1.25 - 0.6 * up * up);
          const pale = raw[at] * 0.2 + raw[at + 1] * 0.5 + raw[at + 2] * 0.3;
          const clear = (raw[at + c] + (pale * BLUE[c] - raw[at + c]) * late * 0.8) * k[c] * (0.3 + 0.7 * cloud);
          // Under a lid of cloud it is one colour all over, and a little brighter overhead.
          seen[at + c] = clear + (veil[c] * (0.72 + 0.5 * up) - clear) * grey * 0.94 + night;
        }
        seen[at + 3] = share;
      }
    }
    fill(levels, seen);
    skyTexture.needsUpdate = true;

    // Through a lid of cloud there is hardly a shadow.
    const sunRGB = beam.map((v, c) => v * k[c] * cloud * (1 - 0.88 * grey));
    const day = shed(seen);
    const level = day.level.map((v, c) => v + (veil[c] * Math.PI - v) * cover * 0.6);
    const albedo = snow ? [0.7, 0.72, 0.75] : [0.23, 0.215, 0.17];
    const sin = Math.max(0, Math.sin(alt * DEG));
    // Only some of the ground is in the sun.
    const ground = albedo.map((al, c) => (al * (sunRGB[c] * sin * 0.6 + level[c])) / Math.PI);
    u.airGround.value.set(...ground);
    // What falls into the shade: this sky, with those clouds in it.
    for (let i = 0; i < seen.length; i += 4) {
      const s = seen[i + 3];
      for (let c = 0; c < 3; c += 1) seen[i + c] += (Math.max(veil[c], seen[i + c] * 0.5) - seen[i + c]) * s;
    }
    const { sh } = shed(seen, { ground, toward: [tx, tz] });
    /* Snow is white and there is a townful of it: what falls into the shade there
       is blue, but nothing like as blue as the sky it comes from. */
    if (snow) for (let i = 0; i < 27; i += 3) { const l = luma([sh[i], sh[i + 1], sh[i + 2]]); for (let c = 0; c < 3; c += 1) sh[i + c] += (l - sh[i + c]) * 0.42; }
    for (let i = 0; i < 9; i += 1) probe.sh.coefficients[i].set(sh[i * 3], sh[i * 3 + 1], sh[i * 3 + 2]);

    lit.sun.set(...sunRGB);
    lit.level.set(...level);
    /* A kilometre up the sun sets later, and through less air. */
    const high = air.sunlight(Math.max(LOWEST, a + 2.2) * DEG);
    const last = along([[-6, 0], [-1, 1]], alt);
    lit.high.set(...high.map((v, c) => v * k[c] * (0.35 + 0.65 * cloud) * last));
    lit.rim.setRGB(...day.rim);
    lit.alt = alt;
    lit.key = key;
    return lit;
  }

  /* ---------------------------------------------------------------- */
  /* Where the shadows are drawn                                        */
  /* ---------------------------------------------------------------- */

  const across = new THREE.Vector3();
  const upward = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const dir = new THREE.Vector3();
  /** The card has been taken away and given back, and has nothing on it. */
  function again() { wideFor.scene = null; clouds.again(); }
  const wideFor = { x: 1e9, z: 1e9, dir: new THREE.Vector3(), frames: 0, scene: null };

  /* The light that is in the air itself: see AIRY in picture.js. */
  const airy = {
    uniforms: { toNear: { value: sun.shadow.matrix }, toFar: { value: wide.shadow.matrix }, back: { value: new THREE.Matrix4() }, airy: { value: new THREE.Vector4(0, 0, 9, 46) }, sunAt: { value: lit.toward } },
    ink: { value: new THREE.Vector3() },
    sun: 0, lamp: 0,
    from(camera, outside) {
      this.uniforms.back.value.copy(camera.matrixWorld);
      this.uniforms.airy.value.x = outside ? this.sun : 0;
      this.uniforms.airy.value.y = outside && !this.sun ? this.lamp : 0;
    },
    /** By how high the sun is and what is in the air. */
    set({ grey, rain, mist, alt }) {
      const low = along([[0, 0], [3, 1], [14, 0.75], [35, 0.4]], alt);
      this.sun = low * (0.012 + 0.008 * mist) * (1 - 0.97 * grey);
      this.lamp = lamps.uniforms.lampOn.value.x * (0.0006 + 0.006 * mist + 0.0035 * rain);
      if (this.sun) this.ink.value.copy(lit.sun).multiplyScalar(0.3); else this.ink.value.set(1.0, 0.7, 0.4);
    },
  };

  function stand({ light, half: h, size }, x, z, y = 0) {
    middle.set(x, y, z);
    /* Moved a whole dot at a time, or every edge crawls as she walks. */
    across.set(0, 1, 0).cross(dir).normalize();
    upward.copy(dir).cross(across);
    const dot = h * 2 * size.x;
    for (const axis of [across, upward]) {
      const d = middle.dot(axis);
      middle.addScaledVector(axis, Math.round(d / dot) * dot - d);
    }
    light.target.position.copy(middle);
    light.position.copy(middle).addScaledVector(dir, 160);
    light.target.updateMatrixWorld();
    light.updateMatrixWorld();
  }

  /** Points both at what is to be seen: `x`, `z` is where she is, and `yaw`
      which way the camera looks. The near picture is drawn every frame. The
      wide one is of a town that stands still, under a sun that hardly moves,
      so it is drawn when either has, and with nobody in it. */
  function aim(scene, toSun, x, z, yaw, movers) {
    dir.copy(toSun).normalize();
    stand(shadows[0], x - Math.sin(yaw) * 13, z - Math.cos(yaw) * 13);
    wideFor.frames += 1;
    const cx = Math.round(x / 24) * 24; const cz = Math.round(z / 24) * 24;
    const due = scene !== wideFor.scene || cx !== wideFor.x || cz !== wideFor.z
      || dir.dot(wideFor.dir) < 0.99997 || wideFor.frames > 240;
    sun.shadow.needsUpdate = !due || scene !== wideFor.scene;
    wide.shadow.needsUpdate = due;
    if (!due) return () => {};
    Object.assign(wideFor, { x: cx, z: cz, frames: 0, scene });
    wideFor.dir.copy(dir);
    stand(shadows[1], cx, cz);
    const stood = [];
    for (const m of movers) m?.traverse((o) => { if (o.castShadow) { o.castShadow = false; stood.push(o); } });
    return () => { for (const o of stood) o.castShadow = true; };
  }

  /** Has a shader of our own write its light down squeezed, like the rest. */
  function squeeze(material) {
    if (!material.isShaderMaterial || material.uniforms.airHaze) return;
    Object.assign(material.uniforms, u);
    const end = material.fragmentShader.lastIndexOf('}');
    material.fragmentShader = `${PARS}\n${material.fragmentShader.slice(0, end)}  gl_FragColor.rgb = airSqueeze( gl_FragColor.rgb );\n}`;
    material.needsUpdate = true;
  }

  /** Everything in `thing` told what it needs to be told: that, and to cast
      its shadow from the side the sun is on. three.js draws the far side of a
      thing into a shadow picture, so that nothing shades itself by mistake,
      and light then gets in under whatever stands on the ground. Here a face
      knows how it slopes, and does not make that mistake. */
  function adopt(thing) {
    thing.traverse((o) => {
      for (const m of [o.material ?? []].flat()) {
        squeeze(m);
        if (o.castShadow) m.shadowSide = m.side === THREE.FrontSide ? THREE.FrontSide : THREE.DoubleSide;
      }
    });
  }

  return { airy, pars: PARS, renderer, hills: spec.hills, lamps, clouds, dome, probe, adopt, wide, uniforms: u, update, aim, again, lit, shadows, sight: spec.sight };
}

const BLUE = [0.62, 0.86, 1.6];
const NIGHT_LOW = [0.064, 0.090, 0.150];
const NIGHT_TOP = [0.032, 0.052, 0.104];
const NIGHT_MOON = [0.026, 0.040, 0.072];

/* The table as the card has it, and smaller and smaller, for what mirrors it
   less and less clearly. */
function fill(levels, from) {
  let src = from; let w = levels[0].width;
  const put = THREE.DataUtils.toHalfFloat;
  for (let l = 0; l < levels.length; l += 1) {
    if (l) {
      const n = w / 2;
      const to = new Float32Array(n * n * 4);
      for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) for (let c = 0; c < 4; c += 1) {
        let v = 0; let k = 0;
        // Wider than the square itself, so that each is a blur of the last.
        for (let y = -1; y < 3; y += 1) for (let x = -1; x < 3; x += 1) {
          const q = (x === -1 || x === 2 ? 1 : 3) * (y === -1 || y === 2 ? 1 : 3);
          const yy = Math.min(w - 1, Math.max(0, j * 2 + y)); const xx = Math.min(w - 1, Math.max(0, i * 2 + x));
          v += src[(yy * w + xx) * 4 + c] * q; k += q;
        }
        to[(j * n + i) * 4 + c] = v / k;
      }
      src = to; w = n;
    }
    const { data } = levels[l];
    for (let i = 0; i < data.length; i += 1) data[i] = put(Math.min(6e4, src[i]));
  }
}
