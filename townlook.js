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

export function buildLook() {
  const u = {
    uLit: { value: 0 }, // the share of the town's windows with a light on
    uGlow: { value: 0 }, // and how much that light shows, against the day
    uLamp: { value: 0 }, // the street lamps: off, or on
    uDay: { value: 1 },
    uSnow: { value: 0 },
    uAutumn: { value: 0 },
    uWinter: { value: 0 },
    uSpring: { value: 0 },
    uTime: { value: 0 },
    uWind: { value: 1 },
  };

  const solid = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'khoni-solid' });
  solid.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying float vUp;
        uniform float uTime;
        uniform float uWind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vUp = normal.y;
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
        bool isLeaf = kind >= 0.45 && kind < 0.95;
        if ( isLeaf ) {
          float v = kind < 0.72 ? ( kind - 0.5 ) / 0.2 : ( kind - 0.75 ) / 0.15;
          float bright = dot( diffuseColor.rgb, vec3( 0.35, 0.55, 0.1 ) ) * 5.0;
          vec3 turned = mix( vec3( 0.62, 0.36, 0.05 ), vec3( 0.55, 0.13, 0.03 ), v ) * bright;
          diffuseColor.rgb = mix( diffuseColor.rgb, turned, uAutumn * ( 0.55 + 0.45 * fract( v * 7.0 ) ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.22, 0.18, 0.13 ) * bright, uWinter * 0.8 );
          diffuseColor.rgb = mix( diffuseColor.rgb, kind > 0.72 ? vec3( 0.95, 0.60, 0.70 ) : diffuseColor.rgb * vec3( 1.25, 1.2, 0.95 ),
            uSpring * ( kind > 0.72 ? 0.7 : 1.0 ) );
        }
        bool isLamp = kind >= 0.95 && kind < 0.99;
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.85, 0.92 ),
          isGlass || isLamp ? 0.0 : uSnow * smoothstep( 0.3, 0.75, vUp ) * ( isLeaf ? 0.55 : 0.9 ) );`)
      /* The farm's sky lights the shaded side of a thing from below with the
         green of a field. Here there is pale road and pavement at the foot of
         every wall, and that is what it throws back. */
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix( vec3( 2.0, 1.75, 1.7 ), vec3( 1.2 ), clamp( vUp, 0.0, 1.0 ) );`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if ( isLamp ) totalEmissiveRadiance += vec3( 1.0, 0.72, 0.36 ) * 1.3 * uLamp;
        if ( isGlass ) {
          float v = ( kind - 0.02 ) / 0.4;
          float on = 1.0 - smoothstep( uLit - 0.02, uLit + 0.001, v );
          // A warm lamp in most rooms, and the blue of a television in some.
          vec3 lamp = fract( v * 23.0 ) > 0.86 ? vec3( 0.3, 0.5, 1.0 ) : mix( vec3( 1.0, 0.42, 0.1 ), vec3( 1.0, 0.56, 0.22 ), fract( v * 11.0 ) );
          totalEmissiveRadiance += lamp * on * uGlow;
        }`);
  };

  const ground = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'khoni-ground' });
  ground.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n\tuniform float uSnow;\n\tuniform float uAutumn;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        // Whatever is grass goes the colour the farm's own does in autumn.
        float grassy = clamp( ( diffuseColor.g - max( diffuseColor.r, diffuseColor.b ) ) / max( diffuseColor.g, 0.01 ) * 4.0, 0.0, 1.0 );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.75, 0.62, 0.14 ) * diffuseColor.g, uAutumn * grassy * 0.8 );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.85, 0.92 ), uSnow * ( 1.0 - vColor.a ) );
        diffuseColor.a = 1.0;`);
  };

  return {
    materials: { ground, solid, near: solid },
    uniforms: u,
    /** The town at this hour (0 to 24), this far into night, this season. */
    update({ hour, night, season, now, wind = 1 }) {
      u.uLit.value = windowsLit(hour);
      u.uLamp.value = THREE.MathUtils.smoothstep(night, 0.34, 0.5);
      u.uDay.value = 1 - night;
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

/* The share of the town's windows that are lit through a day. Nobody has a
   lamp on in daylight; most of the town is home and up by eight; the last few
   go off after midnight, and a few are on before it is light. */
const EVENING = [
  [0, 0.22], [1, 0.12], [2, 0.06], [5, 0.06], [6, 0.24], [7, 0.3], [7.8, 0], [17, 0],
  [18, 0.3], [19, 0.62], [20, 0.78], [22, 0.66], [23, 0.42], [24, 0.22],
];
export function windowsLit(hour) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < EVENING.length - 2 && h > EVENING[i + 1][0]) i += 1;
  const [a, from] = EVENING[i];
  const [b, to] = EVENING[i + 1];
  return from + (to - from) * Math.min(1, Math.max(0, (h - a) / (b - a)));
}
