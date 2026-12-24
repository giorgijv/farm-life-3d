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
import { CLOUD_SHAPE } from './heavens.js';

/* How bright a picture is, by how high the sun is: 1 at noon. What it is
   judged by is partly the ground and partly a wall that faces the sun, which
   is as bright an hour before sunset as it was at noon. */
const KEY = [[-16, 0], [-12, 0.012], [-9, 0.029], [-6, 0.046], [-4, 0.06], [-2, 0.078], [0, 0.105], [2, 0.4], [5, 0.67], [10, 0.83], [20, 0.92], [40, 1]];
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
vec3 airAt( vec3 dir, float soft ) {
  float up = asin( clamp( dir.y, 0.0, 1.0 ) );
  vec2 flatly = dir.xz + vec2( 1e-5, 0.0 );
  float turn = acos( clamp( dot( normalize( flatly ), airToward.xz ), -1.0, 1.0 ) );
  vec2 at = sqrt( vec2( turn / 3.14159265, up / 1.57079633 ) );
  return textureLod( airSky, ( at * ${(SKY_W - 1).toFixed(1)} + 0.5 ) / ${SKY_W.toFixed(1)}, soft ).rgb;
}
/* A dot on an edge is the average of what is on either side of it, and the
   average of a white wall in the sun and a dark door is nearly the wall: the
   edge comes out in steps. So light is written down squeezed, all of it into
   0 to 1, averaged like that, and let out again in picture.js. */
vec3 airSqueeze( vec3 c ) { return c / ( 1.0 + airHaze.w * max( c.r, max( c.g, c.b ) ) ); }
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
float airShade( highp sampler2DShadow picture, vec3 at, vec2 slope, vec4 size, float turn, float found ) {
  slope = clamp( slope, - 6.0 * size.y / size.z, 6.0 * size.y / size.z );
  at.z -= ( abs( slope.x ) + abs( slope.y ) ) * size.x; // a dot of it is one depth all over
  float wide = max( found, size.x * 1.3 );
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
  float turn = airNoise( gl_FragCoord.xy ) * 6.2831853;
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
  return clamp( airAgree( vec2( lit ) ).x, 0.0, 1.0 );
}
#endif
`;

/** Teaches every material made after this to be lit by it. */
function teach(uniforms, spec) {
  const C = THREE.ShaderChunk;
  C.lights_pars_begin = `${PARS}\n${C.lights_pars_begin}`;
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
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    }
    #endif
    #if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && ! ( defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 )`);
  /* What is smooth mirrors the sky, or the ground if it faces that way. */
  C.lights_fragment_maps += /* glsl */`
    #if defined( RE_IndirectSpecular ) && ! defined( USE_ENVMAP )
    {
      vec3 mirrored = inverseTransformDirection( reflect( - geometryViewDir, geometryNormal ), viewMatrix );
      vec3 seen = airAt( mirrored, material.roughness * 4.0 );
      radiance += mix( airGround, seen, smoothstep( -0.12 - material.roughness * 0.5, 0.06 + material.roughness * 0.5, mirrored.y ) ) * airHaze.z;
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
      float gone = 1.0 - exp( - airHaze.x * far * ( 1.0 - 0.55 * clamp( way.y * 3.0, 0.0, 1.0 ) ) );
      gone = max( gone, smoothstep( airHaze.y * 0.62, airHaze.y * 0.97, far ) );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, airAt( vec3( way.x, max( way.y, 0.012 ), way.z ), 0.0 ), gone );
    }
    #endif
    gl_FragColor.rgb = airSqueeze( gl_FragColor.rgb );`;
  for (const name of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'points']) {
    Object.assign(THREE.ShaderLib[name].uniforms, uniforms);
  }
  Object.assign(THREE.UniformsLib.fog, uniforms); // for a shader of our own that asks for the haze
}

/** The light, and everything that carries it. `clouds` is the uniforms the
    sky's clouds are drawn from, and `sun` the light that is there already. */
export function buildDaylight(renderer, spec, { sun, clouds, octaves }) {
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
    airNear: { value: shadows[0].depth },
    airFar: { value: shadows[1].depth },
    airNearSize: { value: shadows[0].size },
    airFarSize: { value: shadows[1].size },
  };
  teach(u, spec);

  const probe = new THREE.LightProbe();
  probe.name = 'sky-light';
  const lit = { sun: new THREE.Vector3(), level: new THREE.Vector3(), rim: new THREE.Color(), alt: 90, key: 1 };

  /* ---------------------------------------------------------------- */
  /* The dome                                                           */
  /* ---------------------------------------------------------------- */

  const dome = new THREE.ShaderMaterial({
    name: 'sky',
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    defines: { FARM_CLOUD_OCTAVES: octaves },
    uniforms: {
      ...clouds,
      airSky: u.airSky, airToward: u.airToward, airGround: u.airGround, airHaze: u.airHaze,
      sunPosition: { value: new THREE.Vector3(0, 1, 0) },
      airSun: { value: lit.sun },
      airLevel: { value: lit.level },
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
      ${CLOUD_SHAPE}
      uniform vec3 sunPosition;
      uniform vec3 airSun;
      uniform vec3 airLevel;
      varying vec3 vWay;
      void main() {
        vec3 way = normalize( vWay );
        vec3 sunward = normalize( sunPosition );
        vec3 sky = airAt( vec3( way.x, max( way.y, 0.012 ), way.z ), 0.0 );
        float c = dot( way, sunward );
        float clear = 1.0;
        if ( way.y > 0.0 ) {
          vec2 plane = way.xz / ( way.y + 0.22 );
          vec2 drift = farmCloudDrift();
          float shape = farmCloudFbm( plane * 1.60 + drift );
          float amount = farmCloudAmount( shape, way );
          if ( amount > 0.0 ) {
            float toward = farmCloudFbm( ( plane + sunward.xz * 0.17 ) * 1.60 + drift );
            float side = clamp( ( shape - toward ) * 2.6 + 0.55, 0.0, 1.0 );
            // White where the sun is on it, whiter still round the sun.
            vec3 bright = airSun * ( 0.15 + 0.17 * pow( max( c, 0.0 ), 6.0 ) ) + airLevel * 0.40;
            vec3 dull = airSun * 0.045 + airLevel * 0.34;
            vec3 cloud = mix( dull, bright, side );
            amount *= 0.94 * ( 1.0 - exp( - way.y * 11.0 ) );
            sky = mix( sky, cloud, amount );
            clear = 1.0 - amount;
          }
        }
        // The sun itself, far brighter than anything it falls on.
        float disc = smoothstep( 0.99990, 0.99997, c );
        sky += airSun * disc * 14.0 * clear * smoothstep( -0.01, 0.004, way.y );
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
  function update({ alt, toward, cloud = 1, moonlight = 0, dark = 0, snow = false, mirror = true }) {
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
    u.airHaze.value.z = mirror ? 1 : 0;
    const told = [paintedAt, alt.toFixed(1), cloud.toFixed(2), moonlight.toFixed(2), dark.toFixed(2), snow, tx.toFixed(2), tz.toFixed(2)].join();
    if (!fresh && told === toldBy) return lit;
    toldBy = told;

    const bare = shed(raw);
    const beam = air.sunlight(a * DEG);
    const share = judged(a);
    const flat = luma(beam) * share + luma(bare.level);
    const key = along(KEY, alt) * (snow ? 0.74 : 1); // and an eye narrows on snow
    const much = flat > 0 ? (NOON * key) / flat : 0;
    /* And an eye takes the colour of the light for white, though not all the
       way: a red evening is still red. */
    const tint = [0, 1, 2].map((c) => (beam[c] * share + bare.level[c]) / flat);
    const k = tint.map((t) => much * t ** -0.38);

    /* Fair-weather cloud covers about a third of it, and throws its light
       about evenly. A storm covers all of it. */
    const cover = Math.min(1, 0.32 + (1 - cloud) * 1.1);
    // Late in it the red goes out of the west, and what is left is blue.
    const late = along([[-13, 1], [-3, 0]], alt);
    const veil = [0, 1, 2].map((c) => ((beam[c] * Math.max(0.12, Math.sin(a * DEG)) * 0.34 + bare.level[c]) / Math.PI) * k[c] * (0.35 + 0.65 * cloud));
    // By night it is never quite black, and a full moon doubles it.
    for (let j = 0; j < SKY_H; j += 1) {
      const up = j / (SKY_H - 1);
      const share = cover * Math.min(1, up * 1.6);
      for (let i = 0; i < SKY_W; i += 1) {
        const at = (j * SKY_W + i) * 4;
        for (let c = 0; c < 3; c += 1) {
          const night = (NIGHT_LOW[c] + (NIGHT_TOP[c] - NIGHT_LOW[c]) * up) * dark + NIGHT_MOON[c] * moonlight * (1.25 - 0.6 * up * up);
          const grey = raw[at] * 0.2 + raw[at + 1] * 0.5 + raw[at + 2] * 0.3;
          seen[at + c] = (raw[at + c] + (grey * BLUE[c] - raw[at + c]) * late * 0.8) * k[c] * (0.3 + 0.7 * cloud) + night;
        }
        seen[at + 3] = share;
      }
    }
    fill(levels, seen);
    skyTexture.needsUpdate = true;

    const sunRGB = beam.map((v, c) => v * k[c] * cloud);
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
    for (let i = 0; i < 9; i += 1) probe.sh.coefficients[i].set(sh[i * 3], sh[i * 3 + 1], sh[i * 3 + 2]);

    lit.sun.set(...sunRGB);
    lit.level.set(...level);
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
  function again() { wideFor.scene = null; }
  const wideFor = { x: 1e9, z: 1e9, dir: new THREE.Vector3(), frames: 0, scene: null };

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

  return { dome, probe, adopt, wide, uniforms: u, update, aim, again, lit, shadows, sight: spec.sight };
}

const BLUE = [0.62, 0.86, 1.6];
const NIGHT_LOW = [0.044, 0.061, 0.105];
const NIGHT_TOP = [0.021, 0.034, 0.071];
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
