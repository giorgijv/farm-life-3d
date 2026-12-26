/* townlook.js — how Khoni's surfaces look at a given hour and season.
 *
 * Two materials draw the whole of the town that stands still: one for the
 * ground and one for everything on it. Both take their colours from the
 * vertices (blocks.js), and both share the handful of numbers below, so that
 * dusk is one number changing and not two hundred windows.
 *
 * What each face is comes with its colour — glass, leaf or plain, see KIND in
 * blocks.js — and the shader does the rest: the glass lights up, the leaves
 * turn, and what faces up gathers snow.
 */
import * as THREE from 'three';
import { Blocks } from './blocks.js';
import { putSurfacesOn, surfaceUniforms } from './surfaces.js';
import { buildPanes } from './behind.js';

/* What of number 7's trees and vines is there at all at this time of year: see
   KIND in blocks.js. Shadows ask too, or a bare tree would have a full one. */
const COMES_AND_GOES = `
        uniform float uSpring;
        uniform float uAutumn;
        uniform float uWinter;
        bool isOut( float k ) {
          if ( k < 0.9035 || k > 0.946 ) return true;
          if ( k > 0.942 ) return uWinter < 0.5;
          if ( k < 0.926 ) return uWinter < 0.5;
          if ( k < 0.930 ) return uWinter > 0.5;
          if ( k < 0.934 ) return uSpring + uAutumn + uWinter < 0.5;
          if ( k < 0.938 ) return uAutumn > 0.5;
          return uAutumn + uWinter > 0.5;
        }`;

/** The same for what comes into the town from outside it, and was made for the
    farm: her, her animals, her car. Their undersides were lit by a green
    field, and half of her face was as dark as a beard. */
const bounced = new WeakSet();
export function bouncedLight(material, uInTown, rich = false) {
  if (!material || bounced.has(material)) return material;
  bounced.add(material);
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    if (rich) return; // there the light from below is the street's own (daylight.js)
    shader.uniforms.uInTown = uInTown;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uInTown;')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        float bounceUp = clamp( dot( normal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), 0.0, 1.0 );
        reflectedLight.indirectDiffuse *= mix( vec3( 1.0 ), mix( vec3( 3.1, 2.2, 2.5 ), vec3( 1.2 ), bounceUp ), uInTown );`);
  };
  material.needsUpdate = true;
  return material;
}

/* `rich` is for a machine with a graphics card: there a wall is a rough thing
   and a window a smooth one, and each answers to the light as it would; and
   `surfaces` (surfaces.js) is what they are made of. */
export function buildLook({ rich = false, surfaces = null } = {}) {
  Blocks.grained = Boolean(surfaces);
  const sheets = surfaces && surfaceUniforms(surfaces);
  /** Paint with no shine to it: what nearly everything here is covered with. */
  const matte = (more) => (rich
    ? new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, ...more })
    : new THREE.MeshLambertMaterial(more));
  const u = {
    uLit: { value: 0 }, // the share of the town's windows with a light on
    uGlow: { value: 0 }, // and how much that light shows, against the day
    uLamp: { value: 0 }, // the street lamps: off, or on
    uDay: { value: 1 },
    uOpen: { value: 0 }, // whether the shops have their lights on
    uSnow: { value: 0 },
    uAutumn: { value: 0 },
    uWinter: { value: 0 },
    uSpring: { value: 0 },
    uTime: { value: 0 },
    uWind: { value: 1 },
  };

  const solid = matte({ vertexColors: true, name: 'khoni-solid' });
  solid.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying float vUp;
        uniform float uTime;
        uniform float uWind;
        ${COMES_AND_GOES}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vUp = normal.y;
        if ( ! isOut( color.a ) ) transformed = vec3( 0.0 ); // folded up into nothing
        // Leaves lean and come back, a tree at a time, the tops the furthest.
        if ( color.a > 0.45 && color.a < 0.95 ) {
          float gust = sin( uTime * 1.7 + position.x * 0.21 + position.z * 0.17 )
            + 0.5 * sin( uTime * 3.9 + position.x * 0.9 - position.z * 0.7 );
          transformed.xz += vec2( 0.05, 0.03 ) * gust * uWind * smoothstep( 0.8, 4.5, position.y );
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vUp;
        uniform float uLit;
        uniform float uGlow;
        uniform float uLamp;
        uniform float uSnow;
        uniform float uAutumn;
        uniform float uWinter;
        uniform float uSpring;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float kind = vColor.a;
        diffuseColor.a = 1.0;
        bool isGlass = kind < 0.45;
        bool isLeaf = kind >= 0.45 && kind < 0.926;
        if ( isLeaf ) {
          float v = kind < 0.72 ? ( kind - 0.5 ) / 0.2 : kind < 0.902 ? ( kind - 0.75 ) / 0.15 : kind < 0.9165 ? ( kind - 0.905 ) / 0.01 : ( kind - 0.918 ) / 0.006;
          bool flowers = ( kind > 0.72 && kind < 0.902 ) || kind > 0.9165;
          float bright = dot( diffuseColor.rgb, vec3( 0.35, 0.55, 0.1 ) ) * 5.0;
          vec3 turned = mix( vec3( 0.62, 0.36, 0.05 ), vec3( 0.55, 0.13, 0.03 ), v ) * bright;
          diffuseColor.rgb = mix( diffuseColor.rgb, turned, uAutumn * ( 0.55 + 0.45 * fract( v * 7.0 ) ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.22, 0.18, 0.13 ) * bright, uWinter * 0.8 );
          diffuseColor.rgb = mix( diffuseColor.rgb, kind > 0.9165 ? vec3( 1.0, 0.76, 0.82 ) : flowers ? vec3( 0.95, 0.60, 0.70 ) : diffuseColor.rgb * vec3( 1.25, 1.2, 0.95 ),
            uSpring * ( kind > 0.9165 ? 0.93 : flowers ? 0.7 : 1.0 ) );
        }
        bool isLamp = kind >= 0.95 && kind < 0.99;
        ${sheets ? '#surface' : ''}
        float snowed = isGlass || isLamp || ( kind > 0.992 && kind < 0.998 ) ? 0.0 : uSnow * smoothstep( 0.3, 0.75, vUp ) * ( isLeaf ? 0.55 : 0.9 )${sheets ? ' * surfOpen' : ''};
        ${sheets ? 'if ( isGlass ) surfLean = vec2( 0.0 );\n diffuseColor.rgb = snowOn( diffuseColor.rgb, snowed, vWhere );' : 'diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.85, 0.92 ), snowed );'}`)
      /* The farm's sky lights the shaded side of a thing from below with the
         green of a field. Here there is pale road and pavement at the foot of
         every wall, and that is what it throws back. */
      .replace('#include <aomap_fragment>', rich ? '#include <aomap_fragment>' : `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix( vec3( 2.0, 1.75, 1.7 ), vec3( 1.2 ), clamp( vUp, 0.0, 1.0 ) );`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if ( isGlass ) { roughnessFactor = 0.08; diffuseColor.rgb *= 0.35; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if ( isLamp ) totalEmissiveRadiance += vec3( 1.0, 0.72, 0.36 ) * 1.3 * uLamp;
        if ( isGlass ) {
          float v = ( kind - 0.02 ) / 0.4;
          float on = 1.0 - smoothstep( uLit - 0.02, uLit + 0.001, v );
          // A warm lamp in most rooms, and the blue of a television in some.
          vec3 lamp = fract( v * 23.0 ) > 0.86 ? vec3( 0.3, 0.5, 1.0 ) : mix( vec3( 1.0, 0.42, 0.1 ), vec3( 1.0, 0.56, 0.22 ), fract( v * 11.0 ) );
          totalEmissiveRadiance += lamp * on * uGlow;
        }`);
    if (sheets) putSurfacesOn(shader, sheets);
  };

  const ground = matte({ vertexColors: true, name: 'khoni-ground' });
  ground.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n\tuniform float uSnow;\n\tuniform float uAutumn;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${sheets ? '#surface' : ''}
        // Whatever is grass goes the colour the farm's own does in autumn.
        float grassy = clamp( ( diffuseColor.g - max( diffuseColor.r, diffuseColor.b ) ) / max( diffuseColor.g, 0.01 ) * 4.0, 0.0, 1.0 );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.75, 0.62, 0.14 ) * diffuseColor.g, uAutumn * grassy * 0.8 );
        float snowed = uSnow * ( 1.0 - vColor.a )${sheets ? ' * surfOpen' : ''};
        ${sheets ? '// What stands up is the last to go under.\nsnowed = clamp( snowed * 1.5 - 0.5 * surfHigh * ( 1.0 - snowed ), 0.0, 1.0 ) * uSnow;\n snowed = max( snowed, surfFresh * uSnow );\n diffuseColor.rgb = snowOn( diffuseColor.rgb, snowed, vWhere );' : 'diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.85, 0.92 ), snowed );'}
        diffuseColor.a = 1.0;`);
    if (sheets) putSurfacesOn(shader, sheets, { ground: 'mixed' });
  };

  const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, name: 'khoni-shade' });
  shade.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 color;
        ${COMES_AND_GOES}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if ( ! isOut( color.a ) ) transformed = vec3( 0.0 );`);
  };

  /** Makes a sheet of ground that is not blocks out of one stuff, over
      whatever it does already. */
  const spread = (m, stuff) => {
    if (!sheets) return m;
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => { before.call(m, shader, renderer); putSurfacesOn(shader, sheets, { stuff, ground: stuff }); };
    m.customProgramCacheKey = () => `${stuff} ${before}`; // neither of which is in the text of that
    return m;
  };

  return {
    matte,
    spread,
    surfaces,
    sheets,
    materials: { ground, solid, near: solid, ripe: solid, ...(sheets && { panes: buildPanes(u) }) },
    /** For what casts a shadow and is not there all the year round. */
    shade,
    uniforms: u,
    /** The town at this hour (0 to 24), this far into night, this season. */
    update({ hour, night, season, now, wind = 1 }) {
      u.uLit.value = windowsLit(hour, night);
      u.uLamp.value = streetLamps(night);
      u.uDay.value = 1 - night;
      u.uOpen.value = hour > 8.5 && hour < 20 ? 1 : 0;
      u.uGlow.value = 0.35 + 0.85 * Math.min(1, night * 1.6);
      u.uSnow.value = season === 'winter' ? 1 : 0;
      u.uWinter.value = season === 'winter' ? 1 : 0;
      u.uAutumn.value = season === 'autumn' ? 1 : 0;
      u.uSpring.value = season === 'spring' ? 1 : 0;
      u.uTime.value = (now / 1000) % 10000;
      u.uWind.value = wind;
    },
  };
}

/** How far on the street lamps are. Somebody at the electric works throws the
    switch a little after the sun has set, and again a little before it is up. */
export function streetLamps(night) {
  return THREE.MathUtils.smoothstep(night, 0.44, 0.54);
}

/* The share of the town's windows with somebody up behind them, through a
   day: the last few go to bed after midnight, the first are up at six, and
   most of the town is home by eight. How many of those have a lamp on is up
   to the sun, and nobody has one on in daylight. In December the town goes to
   work by lamplight; in June it is still light when supper is over. */
const UP = [
  [0, 0.22], [1, 0.12], [2, 0.06], [5, 0.06], [6, 0.24], [7, 0.46], [8, 0.5], [9, 0.34], [16, 0.34],
  [17, 0.46], [18, 0.56], [19, 0.68], [20, 0.78], [22, 0.66], [23, 0.42], [24, 0.22],
];
export function windowsLit(hour, night = 1) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < UP.length - 2 && h > UP[i + 1][0]) i += 1;
  const [a, from] = UP[i];
  const [b, to] = UP[i + 1];
  const share = from + (to - from) * Math.min(1, Math.max(0, (h - a) / (b - a)));
  return share * THREE.MathUtils.smoothstep(night, 0.2, 0.46);
}
