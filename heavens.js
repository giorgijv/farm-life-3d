/* heavens.js — the stars and the moon, hung on whatever sky is being drawn.
 *
 * almanac.js says where everything is; the dome (scene.js) paints the air;
 * this draws the two things that are beyond it. Neither is lit by anything in
 * the scene and neither has a place in it: both go round with the camera, at
 * the very back of the picture, so a roof or a hill is always in front.
 *
 * Two draw calls at most, and none at all when there is nothing up.
 */
import * as THREE from 'three';

const RAD = Math.PI / 180;

/* How thick the cloud is, looking a given way. The dome paints its clouds by
   this, and what is above them has to be hidden by the same ones. */
export const CLOUD_SHAPE = /* glsl */`
  uniform float farmCloudTime;
  uniform float farmCloudCover;
  float farmCloudHash( vec2 p ) {
    p = fract( p * vec2( 123.34, 456.21 ) );
    p += dot( p, p + 45.32 );
    return fract( p.x * p.y );
  }
  float farmCloudNoise( vec2 p ) {
    vec2 i = floor( p );
    vec2 f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    float a = farmCloudHash( i );
    float b = farmCloudHash( i + vec2( 1.0, 0.0 ) );
    float c = farmCloudHash( i + vec2( 0.0, 1.0 ) );
    float d = farmCloudHash( i + vec2( 1.0, 1.0 ) );
    return mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );
  }
  float farmCloudFbm( vec2 p ) {
    float total = 0.0;
    float amp = 0.5;
    for ( int i = 0; i < FARM_CLOUD_OCTAVES; i ++ ) {
      total += amp * farmCloudNoise( p );
      p = p * 2.03 + vec2( 17.3, 9.1 );
      amp *= 0.5;
    }
    return total;
  }
  vec2 farmCloudDrift() {
    return vec2( farmCloudTime * 0.010, farmCloudTime * 0.0045 );
  }
  /* Thicker cover lowers the bar a patch of noise has to clear to be
     cloud, which is what makes a clear day and an overcast one the
     same field of noise seen at two thresholds rather than two
     different skies. */
  float farmCloudAmount( float shape, vec3 dir ) {
    float bar = mix( 0.58, 0.24, farmCloudCover );
    /* A short fade at the very bottom, only wide enough to hide the
       join where the dome meets the fogged hills. The dome mapping
       doesn't need the tall fade the flat slab did — there is no
       resolution cliff to hide any more — and a tall one here would
       cost exactly the band the game's camera looks at. */
    return smoothstep( bar, bar + 0.16, shape ) * smoothstep( 0.005, 0.055, dir.y );
  }
`;

/* -------------------------------------------------------------------- */
/* The stars                                                              */
/* -------------------------------------------------------------------- */

/* The bright ones, where they really are: right ascension and declination in
   degrees, and magnitude. Everything that clears the roofs of Khoni, which is
   far enough north never to see the Southern Cross. */
const BRIGHT = `
101.3,-16.7,-1.4 213.9,19.2,-0.1 279.2,38.8,0 79.2,46,0.1 78.6,-8.2,0.2 114.8,5.2,0.4 88.8,7.4,0.5 297.7,8.9,0.8
69,16.5,0.9 201.3,-11.2,1 247.4,-26.4,1.1 116.3,28,1.2 344.4,-29.6,1.2 310.4,45.3,1.2 152.1,12,1.4 104.7,-29,1.5
113.6,31.9,1.6 263.4,-37.1,1.6 81.3,6.3,1.6 81.6,28.6,1.6 84.1,-1.2,1.7 85.2,-1.9,1.7 193.5,56,1.8 276,-34.4,1.8
51.1,49.9,1.8 165.9,61.8,1.8 107.1,-26.4,1.8 206.9,49.3,1.9 89.9,44.9,1.9 99.4,16.4,1.9 264.3,-43,1.9 38,89.3,2
95.7,-18,2 141.9,-8.7,2 155,19.8,2 31.8,23.5,2 10.9,-18,2 283.8,-26.3,2 211.7,-36.4,2.1 2.1,29.1,2.1
222.7,74.2,2.1 17.4,35.6,2.1 86.9,-9.7,2.1 263.7,12.6,2.1 47,41,2.1 31,42.3,2.1 177.3,14.6,2.1 120.9,-40,2.2
233.7,26.7,2.2 201,54.9,2.2 305.6,40.3,2.2 137,-43.4,2.2 269.2,51.5,2.2 10.1,56.5,2.2 83,-0.3,2.2 14.2,60.7,2.2
2.3,59.1,2.3 165.5,56.4,2.3 240.1,-22.6,2.3 252.5,-34.3,2.3 221.2,27.1,2.4 326,9.9,2.4 6.6,-42.3,2.4 178.5,53.7,2.4
257.6,-15.7,2.4 345.9,28.1,2.4 111,-29.3,2.4 319.6,62.6,2.5 346.2,15.2,2.5 45.6,4.1,2.5 311.6,34,2.5 83.2,-17.8,2.6
184,-17.5,2.6 236.1,6.4,2.6 168.5,20.5,2.6 241.4,-19.8,2.6 229.3,-9.4,2.6 285.7,-29.9,2.6 89.9,37.2,2.6 21.5,60.2,2.7
188.6,-23.4,2.7 74.2,33.2,2.7 275.2,-29.8,2.7 296.6,10.6,2.7 222.7,-16,2.8 265.9,4.6,2.8 258.7,14.4,2.8 82.1,-20.8,2.8
277,-25.4,2.8 3.3,15.2,2.8 58.5,31.9,2.9 59.5,40,2.9 56.9,24.1,2.9 195.5,11,2.9 44.6,-40.3,2.9 296.2,45.1,2.9
187.5,-16.5,2.9 95.7,22.5,2.9 101,25.1,3 230.2,71.8,3 331.4,-0.3,3 59.5,-13.5,3 182.5,-22.6,3 292.7,28,3
322.2,70.6,3.2 284.7,32.7,3.2 183.9,57,3.3 168.6,15.4,3.3 28.6,63.7,3.4 282.5,33.4,3.5 83.8,9.9,3.5 57.3,24.1,3.6
211.1,64.4,3.7 298.8,6.4,3.7 56.2,24.1,3.7 56.5,24.4,3.9 201.3,55,4 56.6,23.9,4.1 56.3,24.5,4.3
`.trim().split(/\s+/).map((s) => s.split(',').map(Number));

/* And the faint ones, which are nobody's in particular: as many more of each
   magnitude as there really are, crowding toward the Milky Way as they do. */
const FAINT = 1100;
const FAINTEST = 5.6;

/** Where a star is, on a globe with the north star at the top. */
function onGlobe(ra, dec, out = new THREE.Vector3()) {
  const c = Math.cos(dec * RAD);
  return out.set(c * Math.cos(ra * RAD), c * Math.sin(ra * RAD), Math.sin(dec * RAD));
}

function starField() {
  const position = [];
  const star = []; // magnitude, colour, twinkle
  const v = new THREE.Vector3();
  let seed = 71;
  const roll = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const [ra, dec, mag] of BRIGHT) {
    onGlobe(ra, dec, v);
    position.push(v.x, v.y, v.z);
    star.push(mag, WARM.has(ra) ? 1 : roll() * 0.35, roll());
  }
  const pole = onGlobe(192.86, 27.13); // of the Milky Way
  while (position.length < (BRIGHT.length + FAINT) * 3) {
    v.set(roll() * 2 - 1, roll() * 2 - 1, roll() * 2 - 1);
    const l = v.length();
    if (l > 1 || l < 0.05) continue;
    v.divideScalar(l);
    if (v.z < -0.76) continue; // never up in Khoni
    const off = Math.abs(v.dot(pole));
    if (roll() > 0.22 + 0.78 * Math.exp(-off * 6)) continue;
    // Three times and a bit as many with every magnitude.
    const mag = FAINTEST + Math.log10(Math.max(1e-3, roll())) / 0.51;
    if (mag < 3.4) continue;
    position.push(v.x, v.y, v.z);
    star.push(mag, roll() * 0.6, roll());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('star', new THREE.Float32BufferAttribute(star, 3));
  return g;
}
/* The ones anybody can see are not white: Betelgeuse, Arcturus, Aldebaran,
   Antares, Pollux, and a few others the same. */
const WARM = new Set([88.8, 213.9, 69, 247.4, 116.3, 222.7, 31.8, 141.9, 17.4, 165.9]);

/** The faintest star there is to be seen, with the sun this high. */
export function faintestStar(sunAlt, moonlight = 0) {
  const at = [[-3, -1.6], [-6, 0.2], [-9, 2.2], [-12, 4], [-16, 5.6]];
  let m = at[at.length - 1][1];
  if (sunAlt >= at[0][0]) return -9;
  for (let i = 1; i < at.length; i += 1) {
    if (sunAlt >= at[i][0]) {
      const k = (sunAlt - at[i][0]) / (at[i - 1][0] - at[i][0]);
      m = at[i][1] + (at[i - 1][1] - at[i][1]) * k;
      break;
    }
  }
  return m - 1.7 * moonlight;
}

const STARS_VERT = (CLOUDS) => /* glsl */`
  attribute vec3 star;
  uniform mat3 uTurn;
  uniform float uFaintest;
  uniform float uPixel;
  uniform float uTime;
  varying vec3 vInk;
  ${CLOUDS}
  void main() {
    vec3 dir = uTurn * position;
    float shown = clamp( ( uFaintest - star.x ) * 0.55 + 0.12, 0.0, 1.0 );
    // Thick air low down: fewer of them, and the ones there are dance.
    float low = 1.0 - smoothstep( 0.02, 0.42, dir.y );
    shown *= smoothstep( 0.012, 0.2, dir.y );
    shown *= 1.0 - ( 0.12 + 0.4 * low ) * ( 0.5 + 0.5 * sin( uTime * ( 5.0 + 6.0 * star.z ) + star.z * 80.0 ) );
    if ( shown > 0.004 ) {
      vec2 plane = dir.xz / ( dir.y + 0.22 );
      float cloud = farmCloudAmount( farmCloudFbm( plane * 1.60 + farmCloudDrift() ), dir );
      shown *= 1.0 - cloud;
    }
    // Brighter ones are bigger, down to a size where only the light can go down.
    float size = 1.45 + 1.0 * max( 0.0, 3.2 - star.x );
    float dim = pow( 10.0, -0.16 * max( 0.0, star.x - 2.6 ) );
    vInk = mix( vec3( 0.86, 0.92, 1.0 ), vec3( 1.0, 0.72, 0.46 ), star.y ) * shown * dim;
    gl_PointSize = size * uPixel;
    gl_Position = projectionMatrix * viewMatrix * vec4( cameraPosition + dir * 50.0, 1.0 );
    gl_Position.z = gl_Position.w * 0.999999;
    if ( shown <= 0.004 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
  }
`;
const STARS_FRAG = /* glsl */`
  varying vec3 vInk;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float a = exp( -2.6 * dot( p, p ) );
    gl_FragColor = vec4( vInk * a, 1.0 );
    #include <colorspace_fragment>
  }
`;

/* -------------------------------------------------------------------- */
/* The moon                                                               */
/* -------------------------------------------------------------------- */

/* It and the sun are the same size in the sky, a little over half a degree.
   Drawn at that it is nine points of light; drawn as big as people remember
   it being, it is this. The sun's disc in the dome is made to match. */
export const DISC = 0.95 * RAD;
const HALO = 5; // how many times wider than it is the glow round it goes

const MOON_VERT = /* glsl */`
  uniform vec3 uMoon;
  uniform vec3 uPole;
  uniform float uSize;
  varying vec2 vAt;
  varying vec3 vRight;
  varying vec3 vUp;
  void main() {
    // Its own north is up, and its north leans as it crosses the sky.
    vRight = normalize( cross( uMoon, uPole ) );
    vUp = cross( vRight, uMoon );
    vAt = position.xy * 2.0 * ${HALO.toFixed(1)};
    vec3 at = uMoon + ( vRight * vAt.x + vUp * vAt.y ) * uSize;
    gl_Position = projectionMatrix * viewMatrix * vec4( cameraPosition + at * 50.0, 1.0 );
    gl_Position.z = gl_Position.w * 0.999998;
  }
`;
const MOON_FRAG = (CLOUDS) => /* glsl */`
  uniform vec3 uMoon;
  uniform vec3 uSun;
  uniform float uDark;
  uniform float uLit;
  varying vec2 vAt;
  varying vec3 vRight;
  varying vec3 vUp;
  ${CLOUDS}
  float sea( vec2 at, vec2 middle, float r ) {
    vec2 d = ( at - middle ) / r;
    return exp( -dot( d, d ) * 1.5 );
  }
  void main() {
    float r = length( vAt );
    vec3 dir = normalize( uMoon + ( vRight * vAt.x + vUp * vAt.y ) * ${DISC.toFixed(5)} );
    float edge = fwidth( r );
    float disc = 1.0 - smoothstep( 1.0 - edge, 1.0 + edge, r );
    /* Which part of it the sun is on is worked out and not chosen: here is a
       ball, there is the sun, and the shape and the tilt of what is lit are
       the phase it has to be. */
    vec3 n = vRight * vAt.x + vUp * vAt.y - uMoon * sqrt( max( 0.0, 1.0 - r * r ) );
    float day = smoothstep( -0.03, 0.12, dot( n, uSun ) );
    // The seas, as they are laid out: Rains, Serenity, Tranquillity, Storms...
    float seas = sea( vAt, vec2( -0.32, 0.50 ), 0.34 ) + sea( vAt, vec2( 0.28, 0.46 ), 0.22 )
      + sea( vAt, vec2( 0.44, 0.14 ), 0.27 ) + sea( vAt, vec2( -0.66, 0.12 ), 0.36 )
      + sea( vAt, vec2( -0.22, -0.34 ), 0.25 ) + sea( vAt, vec2( 0.80, 0.29 ), 0.12 )
      + sea( vAt, vec2( 0.70, -0.10 ), 0.19 ) + sea( vAt, vec2( -0.60, -0.40 ), 0.15 );
    float face = 0.84 - 0.42 * min( 1.0, seas ) + 0.10 * sea( vAt, vec2( -0.12, -0.68 ), 0.12 );
    face *= 0.94 + 0.12 * farmCloudNoise( vAt * 7.0 );
    // The dark of a thin moon is just to be seen, by the light of the earth.
    float ashen = 0.035 * uDark * ( 1.0 - uLit );
    float light = disc * face * max( day * mix( 0.42, 0.98, uDark ), ashen );
    /* The glow is round what is lit, which on a thin moon is well to one side
       of the middle, and it is in front of the moon as well as behind it. */
    vec2 lean = vec2( dot( uSun, vRight ), dot( uSun, vUp ) );
    lean *= 0.8 * ( 1.0 - uLit ) / max( 0.001, length( lean ) );
    float halo = exp( -max( 0.0, length( vAt - lean ) - 0.6 ) * 1.35 ) * 0.13 * uLit * uDark;
    halo *= 1.0 - smoothstep( 0.6, 1.0, r / ${HALO.toFixed(1)} );
    vec2 plane = dir.xz / ( dir.y + 0.22 );
    float cloud = farmCloudAmount( farmCloudFbm( plane * 1.60 + farmCloudDrift() ), dir );
    // Through thin cloud it shows, and lights the cloud round it.
    light *= 1.0 - 0.9 * cloud;
    halo *= 1.0 + 0.9 * cloud;
    // Yellow as it comes up, for the same reason the sun is red.
    vec3 ink = mix( vec3( 1.0, 0.70, 0.40 ), vec3( 0.98, 0.97, 0.92 ), smoothstep( 0.0, 0.32, dir.y ) );
    float up = smoothstep( -0.004, 0.012, dir.y );
    gl_FragColor = vec4( ink * ( light + halo ) * up, 1.0 );
    #include <colorspace_fragment>
  }
`;

/**
 * `clouds` is the dome's own uniforms, so that what is in front of the stars
 * is the cloud that is painted there; `octaves` how finely it is drawn. `hides`
 * is where to ask instead, if the clouds there are real ones (clouds.js).
 */
export function buildHeavens({ clouds, octaves, hides = null }) {
  const group = new THREE.Group();
  group.name = 'heavens';
  const shared = hides?.uniforms ?? { farmCloudTime: clouds.farmCloudTime, farmCloudCover: clouds.farmCloudCover };
  const defines = { FARM_CLOUD_OCTAVES: octaves };
  const behind = {
    defines, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  };
  const stars = new THREE.Points(starField(), new THREE.ShaderMaterial({
    ...behind,
    uniforms: { ...shared, uTurn: { value: new THREE.Matrix3() }, uFaintest: { value: -9 }, uPixel: { value: 1 }, uTime: { value: 0 } },
    vertexShader: STARS_VERT(hides?.shape ?? CLOUD_SHAPE),
    fragmentShader: STARS_FRAG,
  }));
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    ...behind,
    side: THREE.DoubleSide,
    uniforms: {
      ...shared,
      uMoon: { value: new THREE.Vector3(0, 1, 0) },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uPole: { value: new THREE.Vector3(0, 0, -1) },
      uSize: { value: Math.tan(DISC) },
      uDark: { value: 0 },
      uLit: { value: 0 },
    },
    vertexShader: MOON_VERT,
    fragmentShader: MOON_FRAG(hides?.shape ?? CLOUD_SHAPE),
  }));
  for (const [o, name, order] of [[stars, 'stars', -8], [moon, 'moon', -7]]) {
    o.name = name;
    o.frustumCulled = false; // they are wherever the camera is
    o.renderOrder = order; // behind the glass, the smoke and everything else one can see through
    o.visible = false;
    group.add(o);
  }

  /* From a globe with the pole star on top to the sky over Khoni, turned as
     far round as it is, in whatever frame `east` and `north` are given in. */
  const m = stars.material.uniforms.uTurn.value;
  function turn(sidereal, lat, east, north) {
    const [ct, st] = [Math.cos(sidereal * RAD), Math.sin(sidereal * RAD)];
    const [cl, sl] = [Math.cos(lat * RAD), Math.sin(lat * RAD)];
    // Each row takes (x, y, z) on the globe to east, to north, and to overhead.
    const e = [-st, ct, 0];
    const n = [-sl * ct, -sl * st, cl];
    const u = [cl * ct, cl * st, sl];
    m.set(
      e[0] * east.x + n[0] * north.x, e[1] * east.x + n[1] * north.x, e[2] * east.x + n[2] * north.x,
      u[0], u[1], u[2],
      e[0] * east.z + n[0] * north.z, e[1] * east.z + n[1] * north.z, e[2] * east.z + n[2] * north.z,
    );
  }

  const found = new THREE.Vector3();
  return {
    group,
    stars,
    moon,
    /** Which way a star is, given its right ascension and declination: as it was last drawn. */
    toStar: (ra, dec) => onGlobe(ra, dec, found).applyMatrix3(m),
    /** Where everything is now. `sunDir` and `moonDir` point at them; `dark` is how dark the sky is, 0 to 1. */
    update({ sky, lat, east, north, sunDir, moonDir, moonlight, dark, now, pixel }) {
      const faintest = faintestStar(sky.sun.alt, moonlight);
      stars.visible = faintest > -1.4;
      if (stars.visible) {
        const u = stars.material.uniforms;
        turn(sky.sidereal, lat, east, north);
        u.uFaintest.value = faintest;
        u.uPixel.value = pixel;
        u.uTime.value = (now / 1000) % 1000;
      }
      // The thinnest of them is lost in a bright sky.
      moon.visible = sky.moon.alt > -1 && sky.moon.lit > 0.004 + 0.03 * (1 - dark);
      if (moon.visible) {
        const u = moon.material.uniforms;
        u.uMoon.value.copy(moonDir);
        u.uSun.value.copy(sunDir);
        u.uPole.value.copy(north).multiplyScalar(Math.cos(lat * RAD));
        u.uPole.value.y = Math.sin(lat * RAD);
        u.uDark.value = dark;
        u.uLit.value = sky.moon.lit;
      }
    },
  };
}
