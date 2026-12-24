/* mountains.js — what stands behind the town.
 *
 * Khoni is on the edge of a plain. To the north the ground begins to rise at the
 * end of the vineyards: wooded hills, then the bare limestone of Askhi, then, a
 * day's drive off, the snow of the Caucasus. To the south, across forty kilometres
 * of flat, the Meskheti range; to the west nothing, all the way to the sea.
 *
 * None of it is ever any nearer. So the country is made up once, as heights, and
 * looked at once from the middle of the town, all the way round; and what is kept
 * is not the picture but what it is a picture of: for each dot, which way the
 * ground there slopes, how high up it is and how far off. The light falls on that
 * afresh every time it is drawn, and so does the snow.
 */
import * as THREE from 'three';

const TOP = 0.19; // how far up it goes, as a slope

const VERT = /* glsl */`
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

/* A square of rough ground whose edges join. Red has ridges in it, green has not. */
const ROUGH = /* glsl */`
precision highp float;
in vec2 vUv;
out vec4 dots;
uvec2 mixed( uvec2 v ) { v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; return v; }
float grad( vec2 p, float n, float s ) {
  p *= n; vec2 i = floor( p ); vec2 f = p - i; vec2 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ); float v = 0.0;
  for ( int k = 0; k < 4; k ++ ) { vec2 o = vec2( k & 1, k >> 1 ); vec2 w = mix( 1.0 - u, u, o ); float a = float( mixed( uvec2( mod( i + o, n ) + s * 53.0 ) ).x ) / 4294967295.0 * 6.2831853; v += w.x * w.y * dot( vec2( cos( a ), sin( a ) ), f - o ); }
  return v * 1.5;
}
void main() {
  float ridge = 0.0; float amp = 0.55; float was = 1.0; float n = 4.0; float soft = 0.0; float a2 = 0.5;
  for ( int k = 0; k < 7; k ++ ) {
    float r = 1.0 - abs( grad( vUv, n, float( k ) ) ); r *= r; r *= r;
    ridge += r * amp * was; was = clamp( r * 1.7, 0.0, 1.0 ); amp *= 0.5;
    soft += grad( vUv, n, float( k ) + 20.0 ) * a2; a2 *= 0.5; n *= 2.0;
  }
  dots = vec4( ridge, soft * 0.5 + 0.5, 0.0, 1.0 );
}`;

/* Everything in kilometres. x is east, y is north. */
const LOOK = (steps) => /* glsl */`
precision highp float;
in vec2 vUv;
uniform sampler2D rough;
uniform vec2 eastward; // which way east is, in the game's own ground
uniform float wide;
out vec4 dots;
float hump( float x, float at, float half1 ) { float d = ( x - at ) / half1; return exp( - d * d ); }
float high( vec2 p ) {
  float r = textureLod( rough, p * 0.0137 + 0.31, 0.0 ).x; float s = textureLod( rough, p * 0.0071 + 0.77, 0.0 ).y - 0.5;
  float fine = textureLod( rough, p * 0.049, 0.0 ).x;
  float bend = p.y + s * 9.0 + p.x * 0.10;
  float far = length( p );
  float h = 0.0;
  // The hills one can walk to in a morning, and the ones behind them.
  h += smoothstep( 5.0, 17.0, bend ) * ( 0.16 + 0.42 * r ) * ( 1.0 - smoothstep( 24.0, 34.0, bend ) * 0.4 );
  h += hump( bend, 37.0, 8.0 ) * ( 0.65 + 1.75 * r ) * ( 0.7 + 0.5 * hump( p.x, 8.0, 30.0 ) );
  h += hump( bend, 84.0, 17.0 ) * ( 1.5 + 3.7 * r ) * ( 0.82 + 0.3 * hump( p.x, 22.0, 34.0 ) );
  // Racha, to the north-east; and low hills to the east, towards Tkibuli.
  h += hump( length( p - vec2( 62.0, 46.0 ) ), 0.0, 24.0 ) * ( 0.8 + 2.0 * r );
  h += smoothstep( 14.0, 40.0, p.x ) * ( 1.0 - smoothstep( 6.0, 40.0, abs( p.y ) ) ) * ( 0.15 + 0.75 * r );
  // Meskheti, across the plain.
  h += hump( p.y - s * 7.0, -64.0, 13.0 ) * ( 0.7 + 1.9 * r ) * smoothstep( -75.0, -20.0, p.x );
  h += ( fine - 0.35 ) * 0.22 * smoothstep( 0.1, 1.6, h );
  // Bigger than they are, by half: a picture never makes them as big as they look.
  return max( h, 0.0 ) * 1.55 * smoothstep( 4.0, 8.0, far );
}
void main() {
  float a = ( vUv.x - 0.5 ) * 6.2831853;
  vec2 g = vec2( cos( a ), sin( a ) );
  vec2 way = vec2( dot( g, eastward ), dot( g, vec2( eastward.y, - eastward.x ) ) );
  float up = ( vUv.y * 1.06 - 0.06 ) * ${TOP.toFixed(3)};
  float t = 5.0; float was = t; bool hit = false;
  float drop = 1.0 / ( 2.0 * 6371.0 );
  for ( int i = 0; i < ${steps}; i ++ ) {
    float ray = up * t + t * t * drop;
    if ( high( way * t ) > ray ) { hit = true; break; }
    if ( ray > 9.2 ) break;
    was = t; t *= ${(1 + Math.log(125 / 5) / steps * 1.03).toFixed(5)};
  }
  if ( ! hit ) { dots = vec4( 0.0 ); return; }
  for ( int i = 0; i < 6; i ++ ) { float m = ( was + t ) * 0.5; if ( high( way * m ) > up * m + m * m * drop ) t = m; else was = m; }
  vec2 p = way * t; float e = max( 0.05, t * 6.2831853 / wide * 0.8 );
  float hx = high( p + vec2( e, 0.0 ) ) - high( p - vec2( e, 0.0 ) ); float hy = high( p + vec2( 0.0, e ) ) - high( p - vec2( 0.0, e ) );
  vec2 slope = - vec2( hx, hy ) / ( 2.0 * e );
  slope = slope.x * eastward + slope.y * vec2( eastward.y, - eastward.x );
  dots = vec4( slope, high( p ) / 1.55, t );
}`;

/** `wide`, `high`, `steps`: how finely it is looked at. `east` and `north`: which
    way they are, in the town. `pars` and `uniforms`: the light (daylight.js). */
export function buildMountains({ wide, high, steps }, { east, north, pars, uniforms, lit, clouds }) {
  const tile = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, depthBuffer: false });
  Object.assign(tile.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, name: 'rough-ground' });
  const kept = new THREE.WebGLRenderTarget(wide, high, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  kept.texture.name = 'mountains';
  kept.texture.wrapS = THREE.RepeatWrapping;
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const sheet = new THREE.Mesh(tri);
  sheet.frustumCulled = false;
  const flat = new THREE.Camera();
  const made = (name, fragmentShader, u) => new THREE.RawShaderMaterial({ name, glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const rough = made('rough-ground', ROUGH, {});
  const look = made('mountains-look', LOOK(steps), { rough: { value: tile.texture }, eastward: { value: new THREE.Vector2(east.x, east.z) }, wide: { value: wide } });

  /* A band all round, wherever the camera is, just in front of the sky. */
  const RINGS = 48;
  const pos = []; const uv = []; const idx = [];
  for (let i = 0; i <= RINGS; i += 1) {
    const a = (i / RINGS - 0.5) * Math.PI * 2;
    for (const v of [0, 1]) { pos.push(Math.cos(a), (v * 1.06 - 0.06) * TOP, Math.sin(a)); uv.push(i / RINGS, v); }
    if (i < RINGS) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const material = new THREE.ShaderMaterial({
    name: 'mountains', side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false,
    uniforms: {
      ...uniforms, ...clouds, airSun: { value: lit.sun }, airLevel: { value: lit.level },
      kept: { value: kept.texture }, rough: { value: tile.texture }, dots: { value: new THREE.Vector2(wide, high) },
      snowline: { value: 3 }, veil: { value: 0 }, leaves: { value: new THREE.Vector3(0.06, 0.1, 0.035) }, sunAt: { value: lit.toward }, turn: { value: new THREE.Vector2(1, 0) },
    },
    vertexShader: /* glsl */`
      uniform vec2 turn;
      varying vec3 vWay;
      varying vec3 vOwn;
      varying vec2 vAt;
      void main() {
        vOwn = position; vAt = uv;
        vWay = vec3( turn.x * position.x - turn.y * position.z, position.y, turn.y * position.x + turn.x * position.z );
        gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * vWay * 100.0, 1.0 );
        gl_Position.z = gl_Position.w * 0.99995;
      }`,
    fragmentShader: /* glsl */`
      ${pars}
      precision highp sampler2D;
      uniform vec3 airSun;
      uniform vec3 airLevel;
      uniform vec3 sunAt;
      uniform sampler2D kept;
      uniform sampler2D rough;
      uniform vec2 dots;
      uniform float snowline;
      uniform float veil; // rain: 0 to 1
      uniform vec3 leaves;
      uniform vec2 turn;
      varying vec3 vWay; // which way it is, and where in the picture that was
      varying vec3 vOwn;
      varying vec2 vAt;
      void main() {
        vec3 way = normalize( vWay );
        vec3 sky = airAt( vec3( way.x, max( way.y, 0.012 ), way.z ), 0.0 );
        vec2 p = vec2( atan( vOwn.z, vOwn.x ) / 6.2831853 + 0.5, vAt.y ) * dots - 0.5;
        vec2 i = floor( p ); vec2 f = p - i;
        vec4 sum = vec4( 0.0 ); float through = 0.0;
        vec2 bits = textureLod( rough, vec2( p.x / dots.y * 1.1, p.y / dots.y * 1.9 ), 0.0 ).xy;
        for ( int k = 0; k < 4; k ++ ) {
          vec2 o = vec2( k & 1, k >> 1 );
          ivec2 at = ivec2( int( mod( i.x + o.x, dots.x ) ), clamp( int( i.y + o.y ), 0, int( dots.y ) - 1 ) );
          vec4 g = texelFetch( kept, at, 0 );
          float w = ( o.x > 0.5 ? f.x : 1.0 - f.x ) * ( o.y > 0.5 ? f.y : 1.0 - f.y );
          if ( g.w < 1.0 ) continue;
          vec3 n = normalize( vec3( turn.x * g.x - turn.y * g.y, 0.85, turn.y * g.x + turn.x * g.y ) );
          float steep = 1.0 - n.y;
          float h = g.z + ( bits.y - 0.5 ) * 0.7 + ( bits.x - 0.4 ) * 0.25;
          vec3 c = leaves * ( 0.7 + bits.y * 0.6 );
          c = mix( c, vec3( 0.115, 0.125, 0.05 ), smoothstep( 1.75, 2.15, h ) );                       // grass, above the trees
          c = mix( c, vec3( 0.17, 0.155, 0.14 ), max( smoothstep( 2.5, 3.0, h ), smoothstep( 0.24, 0.42, steep ) * smoothstep( 1.0, 1.7, h ) ) ); // and rock above that
          float snow = smoothstep( snowline - 0.35, snowline + 0.35, h - steep * 1.7 + normalize( vec3( g.x, 0.85, g.y ) ).z * 0.15 );
          // In woods it is on the ground, and one sees the trees.
          c = mix( c, vec3( 0.82, 0.86, 0.92 ), snow * mix( 0.45, 1.0, smoothstep( 1.6, 2.1, h ) ) );
          float sun = clamp( dot( n, sunAt ), 0.0, 1.0 );
          sun *= smoothstep( - 0.02, 0.10, sunAt.y + h * 0.012 );
          vec3 light = c * ( airSun * sun * 0.3183 + airLevel * ( 0.24 + 0.1 * n.y ) );
          // Fifty kilometres of air: the far ones are hardly there but for their snow.
          vec3 air = 1.0 - exp( - g.w * vec3( 0.0125, 0.0155, 0.021 ) * airHaze.x * 800.0 );
          sum += vec4( mix( light, sky, air ), 1.0 ) * w; through += air.g * w;
        }
        // The trees out on the plain are nearer than any of it.
        vec3 seen = airWoods( sum.rgb / max( sum.a, 0.004 ), way, sky );
        if ( sum.a < 0.004 ) discard;
        gl_FragColor = vec4( airSqueeze( seen ), ( sum.a - through * veil ) * smoothstep( - 0.004, 0.002, way.y ) );
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'horizon';
  mesh.frustumCulled = false;
  mesh.renderOrder = -6; // over the sky, the stars and the moon; behind anything else one can see through

  let looked = false;
  function draw(renderer, m, target) {
    const [was, xr, auto, due] = [renderer.getRenderTarget(), renderer.shadowMap.autoUpdate, renderer.autoClear, renderer.shadowMap.needsUpdate];
    renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = renderer.autoClear = false;
    sheet.material = m;
    renderer.setRenderTarget(target);
    renderer.render(sheet, flat);
    renderer.setRenderTarget(was);
    renderer.autoClear = auto;
    renderer.shadowMap.autoUpdate = xr;
    renderer.shadowMap.needsUpdate = due;
  }
  const SNOW = { winter: 0.75, spring: 2.1, summer: 3.35, autumn: 2.75 };
  const LEAVES = { winter: [0.085, 0.075, 0.055], spring: [0.075, 0.125, 0.035], summer: [0.05, 0.088, 0.03], autumn: [0.15, 0.095, 0.03] };
  return {
    mesh,
    /** Before each picture. */
    update(renderer, season, rain = 0) {
      if (!looked) { looked = true; draw(renderer, rough, tile); draw(renderer, look, kept); }
      // What it goes away into is the cloud that is behind it, not a clear sky.
      material.uniforms.veil.value = rain;
      material.uniforms.snowline.value = SNOW[season];
      material.uniforms.leaves.value.set(...LEAVES[season]);
    },
    again() { looked = false; },
    /** The town is not laid out square to the compass, and the country round it is.
        `north` is which way that is, where she now is. */
    face(to) { material.uniforms.turn.value.set(north.x * to.x + north.z * to.z, north.x * to.z - north.z * to.x); },
    /** For a test: how far up it goes that way, and how far off what is there is. */
    seen(renderer, x, z) {
      const col = Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 0.5) * wide) % wide;
      const dot = new Uint16Array(4 * high);
      renderer.readRenderTargetPixels(kept, col, 0, 1, high, dot);
      let top = 0; let far = 0;
      for (let j = 0; j < high; j += 1) if (dot[j * 4 + 3]) { top = ((j + 0.5) / high) * 1.06 - 0.06; far = THREE.DataUtils.fromHalfFloat(dot[j * 4 + 3]); }
      return { up: top * TOP, km: far };
    },
    bytes: wide * high * 8 + 512 * 512 * 8,
  };
}
