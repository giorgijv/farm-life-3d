/* turf.js — the grass one walks on, blade by blade.
 *
 * The ground of Khoni is a picture of grass, and from a street away that is all
 * one can tell. Near her feet there are blades. A picture of the whole town from
 * straight above is taken when the season turns: what colour the ground is at
 * each place, and whether anything grows there, which is not where there is a
 * road, a house or a bed. The blades are then put wherever the camera happens to
 * be looking, and each asks that picture what it is to be. So nothing about
 * them is worked out by the game itself, from one moment to the next, but which
 * squares of the ground are in view.
 *
 * They come in handfuls (the 'grass' in sprigs.js). As many of them are drawn
 * as there is anything to see of, which is fewer and fewer going off, each a
 * little wider, until they lie down altogether and it is the picture again.
 *
 * Nobody mows along a wall. There they stand twice as high.
 */
import * as THREE from 'three';
import { SPRIGS, buildSprigs, sprigAt } from './sprigs.js';

const SQUARE = 3; // metres
const BUNCH = 24;
const EDGE = 22; // how far past the last house there is any
const EDGES = 0.42; // and how far from a wall it is left to itself

/* How high the ground is, and which way it faces, on a sheet of dots so far apart. */
function lieOf({ from, step, n, at }) {
  const dots = new Uint16Array(n * n * 4);
  const h = Float32Array.from({ length: n * n }, (_, i) => at(from + (i % n) * step, from + Math.floor(i / n) * step));
  const half = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const y = (a, b) => h[Math.max(0, Math.min(n - 1, b)) * n + Math.max(0, Math.min(n - 1, a))];
      const k = (j * n + i) * 4;
      dots[k] = half(h[j * n + i]); dots[k + 1] = half((y(i - 1, j) - y(i + 1, j)) / (2 * step)); dots[k + 2] = half((y(i, j - 1) - y(i, j + 1)) / (2 * step)); dots[k + 3] = half(1);
    }
  }
  const t = new THREE.DataTexture(dots, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return { texture: t, at: new THREE.Vector4(from, from, 1 / (step * n), 0.5 / n), high: h.reduce((a, b) => Math.max(a, b), 0), low: h.reduce((a, b) => Math.min(a, b), 0) };
}

/** `ground` is the meshes that lie flat, `solids` what stands on them. `far` is
    where the last of it lies down, `thick` how many handfuls to a square metre
    `near` her. Ground that is not level says so in `lie`: `at(x, z)` is how high
    it is drawn, asked at `n` by `n` places `step` apart. `covers` is what else
    there is that nothing grows through, whatever its colour. `around` is for a
    place too large for one picture: that much of it each way from her, drawn again
    when she has got near the edge of that; and `ground` is then asked for each time. */
export function buildTurf({ renderer, bounds, around = 0, ground, solids, covers = [], lie = null, look, surfaces, sprigs = 256, lean = 4, map = 1024, far = 26, near = 6, thick = 34 }) {
  const wide = around ? around * 2 : bounds.maxX - bounds.minX + EDGE * 2;
  const deep = around ? wide : bounds.maxZ - bounds.minZ + EDGE * 2;
  const mid = [(bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2];
  const kept = new THREE.WebGLRenderTarget(map, Math.round((map * deep) / wide), { depthBuffer: true, generateMipmaps: false });
  kept.texture.name = 'turf-map';

  /* ---------------------------------------------------------------- */
  /* The picture from above                                             */
  /* ---------------------------------------------------------------- */

  const above = new THREE.OrthographicCamera(-wide / 2, wide / 2, deep / 2, -deep / 2, 0, 10);
  above.up.set(0, 0, -1);
  above.position.set(mid[0], 5, mid[1]);
  above.lookAt(mid[0], 0, mid[1]);
  const flat = new THREE.Scene();
  const colour = new THREE.ShaderMaterial({
    vertexColors: true,
    vertexShader: `
      varying vec3 vC;
      void main() { vC = color.rgb; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    // Kept as its root, or the dark greens would be a few steps apart. The last number is how high it grows.
    fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4( sqrt( vC ), vC.g > max( vC.r, vC.b ) * 1.04 ? 0.5 : 0.0 ); }',
    toneMapped: false,
  });
  const shut = new THREE.ShaderMaterial({ // paved, or roofed over
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: 'void main() { gl_FragColor = vec4( 0.0 ); }', side: THREE.DoubleSide, toneMapped: false,
  });
  const copies = new THREE.Group();
  flat.add(copies);
  const layGround = () => { copies.clear(); const all = typeof ground === 'function' ? ground() : ground; for (const m of [...all, ...covers]) {
    const copy = new THREE.Mesh(m.geometry, all.includes(m) ? colour : shut);
    copy.frustumCulled = !!around;
    m.updateWorldMatrix(true, false);
    copy.matrixAutoUpdate = false;
    copy.matrix.copy(m.matrixWorld);
    /* What of it is drawn is settled a picture at a time (blocks.js), and this
       wants all of it. */
    let was = 0;
    copy.onBeforeRender = () => { was = m.geometry.drawRange.count; m.geometry.setDrawRange(0, Infinity); };
    copy.onAfterRender = () => m.geometry.setDrawRange(0, was);
    copies.add(copy);
  } };
  if (!around) layGround();
  /* Everything that stands on it, from above: once a bit larger, where the grass
     is let grow, and once as it is, where there is none. */
  const plan = (list, more) => {
    const p = [];
    for (const s of list) {
      const [hx, hz] = s.r !== undefined ? [s.r + more, s.r + more] : [s.hx + more, s.hz + more];
      const [c, k] = s.r !== undefined ? [1, 0] : [s.c, s.s];
      const at = (x, z) => [s.x + x * c + z * k, 0, s.z - x * k + z * c];
      const q = [at(-hx, -hz), at(-hx, hz), at(hx, hz), at(hx, -hz)];
      p.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return g;
  };
  const flood = (alpha) => new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, ${alpha} ); }`,
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.DstAlphaFactor, blendDstAlpha: THREE.OneFactor,
  });
  const tall = flood('0.9');
  const none = flood('0.0');
  Object.assign(none, { blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor });
  const [edges, houses] = [new THREE.Mesh(new THREE.BufferGeometry(), tall), new THREE.Mesh(new THREE.BufferGeometry(), none)];
  edges.renderOrder = 1;
  houses.renderOrder = 2;
  for (const m of [edges, houses]) { m.frustumCulled = false; flat.add(m); }
  const bare = []; // and where there is none though there is nothing to walk into
  let planned = -1;

  const old = new THREE.Color();
  function survey(eye = null) {
    if (around) {
      if (eye) { mid[0] = eye.x; mid[1] = eye.z; above.position.set(eye.x, 5, eye.z); uniforms.turfAt.value.set(mid[0] - wide / 2, mid[1] + deep / 2, 1 / wide, -1 / deep); }
      layGround();
    }
    // Her own yard is put up after the town is: see khoniBuilt in scene.js.
    if (planned !== solids.length + bare.length) {
      planned = solids.length + bare.length;
      for (const [m, list, more] of [
        [edges, solids.filter((s) => s.id !== 'tea' && s.h > 0.3).concat(bare), EDGES],
        [houses, solids.filter((s) => (s.r ?? Math.min(s.hx, s.hz)) > 0.3).concat(bare), 0.02],
      ]) { m.geometry.dispose(); m.geometry = plan(list, more); }
    }
    const [target, auto, xr] = [renderer.getRenderTarget(), renderer.autoClear, renderer.shadowMap.autoUpdate];
    const clear = renderer.getClearAlpha();
    renderer.getClearColor(old);
    const due = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(kept);
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = true;
    renderer.render(flat, above);
    renderer.setRenderTarget(target);
    renderer.setClearColor(old, clear);
    renderer.autoClear = auto;
    renderer.shadowMap.autoUpdate = xr;
    renderer.shadowMap.needsUpdate = due;
  }

  /* ---------------------------------------------------------------- */
  /* The blades                                                         */
  /* ---------------------------------------------------------------- */

  const uniforms = {
    turfMap: { value: kept.texture },
    turfAt: { value: new THREE.Vector4(mid[0] - wide / 2, mid[1] + deep / 2, 1 / wide, -1 / deep) },
    turfEye: { value: new THREE.Vector3() },
    turfHer: { value: new THREE.Vector3(1e6, 0, 1e6) },
    sprigs: { value: buildSprigs({ size: sprigs, lean }) },
    surfGrime: { value: surfaces?.grime.texture ?? null },
  };
  const hilly = lie && lieOf(lie);
  if (hilly) { uniforms.turfLie = { value: hilly.texture }; uniforms.turfLieAt = { value: hilly.at }; }
  const each = Math.ceil((thick * SQUARE * SQUARE) / BUNCH) * BUNCH; // to a square

  const paint = new THREE.MeshStandardMaterial({ name: 'turf', side: THREE.DoubleSide, roughness: 0.8, metalness: 0, alphaTest: 0.4, alphaToCoverage: true });
  paint.defines = { ...paint.defines, THROUGH: 1, ...(hilly && { HILLY: 1 }) };
  const square = (name) => `vec4( ${sprigAt(name).map((v) => v.toFixed(5)).join(', ')} )`;
  paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, look.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 iSquare; // which square of the ground, and the first of its handfuls
        uniform sampler2D turfMap; uniform vec4 turfAt; uniform vec3 turfEye; uniform vec3 turfHer;
        uniform sampler2D surfGrime;
        #ifdef HILLY
          uniform sampler2D turfLie; uniform vec4 turfLieAt;
        #endif
        uniform float uTime; uniform float uWind; uniform float uWinter; uniform float uSpring;
        varying vec2 vSprig; varying vec3 vGround; varying vec2 vUp;
        float chance( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }`)
      .replace('#include <beginnormal_vertex>', `
        float no = iSquare.z + position.z;
        vec2 cell = iSquare.xy;
        vec2 root = ( cell + fract( vec2( 0.7548777, 0.5698403 ) * no + vec2( chance( cell ), chance( cell + 7.3 ) ) ) ) * ${SQUARE.toFixed(1)};
        float r1 = chance( cell * 13.7 + no * 1.37 ); float r2 = chance( cell * 3.1 - no * 2.11 ); float r3 = fract( r1 * 17.3 + r2 * 5.1 );
        vec4 lie_ = vec4( 0.0, 0.0, 0.0, 1.0 ); // how high it is there, and how it slopes
        #ifdef HILLY
          lie_ = textureLod( turfLie, ( root - turfLieAt.xy ) * turfLieAt.z + turfLieAt.w, 0.0 );
        #endif
        float off_ = distance( root, turfEye.xz );
        // How many of them there are at this distance, of those there are at her feet.
        float share = min( 1.0, pow( ${near.toFixed(1)} / max( off_, 0.1 ), 1.7 ) );
        float here = clamp( ( share - ( no + 0.5 ) / ${each.toFixed(1)} ) / ( 0.2 * share ), 0.0, 1.0 );
        here *= smoothstep( ${far.toFixed(1)}, ${(far * 0.55).toFixed(1)}, off_ ) * smoothstep( 0.5, 1.1, distance( vec3( root.x, lie_.x + 0.1, root.y ), turfEye ) );
        vec4 ground_ = textureLod( turfMap, ( root - turfAt.xy ) * turfAt.zw, 0.0 );
        vec4 grime_ = textureLod( surfGrime, root * 0.021, 0.0 );
        vec4 closer_ = textureLod( surfGrime, root * 0.17, 0.0 );
        here *= step( 0.25, ground_.a );
        float edge = smoothstep( 0.55, 0.9, ground_.a );
        // Under snow it is only what was rank that still stands out of it.
        here *= uWinter < 0.5 ? 1.0 : step( r3, mix( 0.05, 0.42, edge ) );
        // Not one height all over: worn in places, and rank in others.
        float high = mix( 0.085, 0.26, smoothstep( 0.35, 0.85, 0.55 * grime_.z + 0.45 * closer_.x ) );
        high = mix( high, 0.36, edge * ( 0.45 + 0.55 * r2 ) ) * mix( 0.7, 1.3, r3 ) * mix( 1.0, 0.6, uWinter );
        vec4 sprig_ = ${square('grass')};
        float own = 0.0; // of a colour of its own
        if ( r1 > mix( 0.985, 0.9, edge ) ) { sprig_ = ${square('hay')}; high *= 1.9; own = 1.0; }
        else if ( r1 < mix( 0.012, 0.05, edge ) && uWinter < 0.5 ) { sprig_ = r2 < 0.6 ? ${square('daisy')} : ${square('weed')}; high = max( high * 1.3, 0.16 ); own = 1.0; }
        float across = max( high * 1.15, 0.2 ) * mix( 1.0, 2.1, 1.0 - share ) * mix( 0.8, 1.2, r2 );
        float turn_ = r2 * 6.2832;
        vec3 side_ = vec3( cos( turn_ ), 0.0, sin( turn_ ) );
        vec3 out_ = vec3( - side_.z, 0.0, side_.x );
        // The blades look a little up, as the ground does, and are lit by what lights it.
        vec3 objectNormal = normalize( vec3( lie_.y, 1.0, lie_.z ) + out_ * ( r3 - 0.5 ) * 0.7 );`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3( root.x, lie_.x + 0.008, root.y );
        if ( here <= 0.0 ) transformed = vec3( 0.0, -99.0, 0.0 );
        else {
          float up_ = position.y * high * here;
          vec2 lean_ = out_.xz * ( r3 - 0.5 ) * 0.5 * up_;
          float t = uTime * 1.6 + root.x * 0.33 + root.y * 0.21;
          lean_ += vec2( 0.7, 0.45 ) * ( sin( t ) + 0.5 * sin( t * 2.3 + r1 * 6.0 ) + 0.4 ) * 0.17 * uWind * up_;
          // It gives way to her.
          vec2 from_ = root - turfHer.xz;
          float by = length( from_ );
          float trod = 1.0 - smoothstep( 0.12, 0.42, by );
          lean_ += from_ / max( by, 0.05 ) * trod * 0.8 * up_;
          up_ *= 1.0 - 0.75 * trod;
          transformed += side_ * position.x * 0.5 * across * mix( 0.5, 1.0, here ) + vec3( lean_.x, up_, lean_.y );
        }
        vSprig = sprig_.xy + sprig_.zw * vec2( ( r3 < 0.5 ? position.x : - position.x ) * 0.495 + 0.5, position.y * 0.992 + 0.004 );
        vGround = ground_.rgb * ground_.rgb * ( 0.86 + 0.16 * grime_.y + 0.12 * closer_.x ) * mix( vec3( 1.16, 1.02, 0.78 ), vec3( 0.80, 0.95, 0.96 ), smoothstep( 0.2, 0.8, 0.6 * grime_.w + 0.4 * closer_.y ) ) * mix( 0.86, 1.16, r1 );
        vUp = vec2( position.y, own );`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D sprigs; uniform float uSnow; uniform float uAutumn;
        varying vec2 vSprig; varying vec3 vGround; varying vec2 vUp;`)
      .replace('#include <map_fragment>', `
        vec4 leafy = texture2D( sprigs, vSprig );
        {
          vec2 q = vSprig * vec2( textureSize( sprigs, 0 ) );
          float lod = 0.5 * log2( max( max( dot( dFdx( q ), dFdx( q ) ), dot( dFdy( q ), dFdy( q ) ) ), 1.0 ) );
          leafy.a *= 1.0 + lod * 0.34;
          vec3 c = mix( vGround, dot( vGround, vec3( 0.36, 0.56, 0.08 ) ) * vec3( 1.06, 1.0, 0.62 ), 0.34 );
          // Dark at the root, where no light gets, and palest at the tip.
          float shade_ = mix( 0.62, 1.22, smoothstep( 0.0, 0.85, vUp.x ) );
          vec3 blade = c * ( 0.45 + 0.55 * dot( leafy.rgb, vec3( 0.3, 0.6, 0.1 ) ) / 0.33 ) * shade_;
          vec3 sprig = mix( leafy.rgb, leafy.rgb * vec3( 1.3, 0.95, 0.6 ), uAutumn * 0.6 ) * shade_;
          diffuseColor = vec4( mix( blade, sprig, vUp.y ), leafy.a );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.87, 0.875, 0.895 ), uSnow * mix( 0.9, 0.45, vUp.x ) );
        }`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;');
  };

  const geo = new THREE.InstancedBufferGeometry();
  {
    const p = [];
    const index = [];
    for (let k = 0; k < BUNCH; k += 1) {
      const o = k * 4;
      p.push(-1, 0, k, 1, 0, k, 1, 1, k, -1, 1, k);
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setIndex(index);
  }
  const reach = Math.ceil(far / SQUARE) + 1;
  const room = Math.ceil((2 * reach + 1) ** 2 * 0.5 + each / BUNCH * 24 + 200) * 2;
  const squares = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3);
  squares.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iSquare', squares);
  geo.instanceCount = 0;
  const mesh = new THREE.Mesh(geo, paint);
  mesh.name = 'turf';
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;

  const seen = new THREE.Frustum();
  const m4 = new THREE.Matrix4();
  const box = new THREE.Box3();
  let surveyed = null;
  const offMid = (p) => Math.max(Math.abs(p.x - mid[0]), Math.abs(p.z - mid[1]));
  /** Which squares to draw, and how much of each: before each picture. */
  function sort(camera, season, her = null) {
    camera.updateMatrixWorld();
    seen.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const eye = uniforms.turfEye.value.setFromMatrixPosition(camera.matrixWorld);
    if (season !== surveyed || solids.length + bare.length !== planned || (around && offMid(eye) > around - far - 6)) { surveyed = season; survey(eye); }
    if (her) uniforms.turfHer.value.set(her.x, 0, her.z);
    let n = 0;
    const [ci, cj] = [Math.floor(eye.x / SQUARE), Math.floor(eye.z / SQUARE)];
    if (eye.y < far) for (let i = ci - reach; i <= ci + reach; i += 1) {
      for (let j = cj - reach; j <= cj + reach; j += 1) {
        const dx = Math.max(i * SQUARE - eye.x, eye.x - (i + 1) * SQUARE, 0);
        const dz = Math.max(j * SQUARE - eye.z, eye.z - (j + 1) * SQUARE, 0);
        const d = Math.hypot(dx, dz);
        if (d > far) continue;
        box.min.set(i * SQUARE - 0.3, hilly?.low ?? 0, j * SQUARE - 0.3);
        box.max.set((i + 1) * SQUARE + 0.3, (hilly?.high ?? 0) + 0.6, (j + 1) * SQUARE + 0.3);
        if (!seen.intersectsBox(box)) continue;
        const bunches = Math.ceil((each / BUNCH) * Math.min(1, (near / Math.max(d, 0.1)) ** 1.7));
        for (let k = 0; k < bunches && n < room; k += 1) { squares.setXYZ(n, i, j, k * BUNCH); n += 1; }
      }
    }
    geo.instanceCount = n;
    squares.clearUpdateRanges();
    squares.addUpdateRange(0, n * 3);
    squares.needsUpdate = true;
  }

  return {
    mesh, sort,
    /** Nothing is to grow in this: a bed, the floor of a barn. */
    keepOff(x, z, w, d = null, yaw = 0) { if (d === null) { bare.push({ x, z, r: w }); return; } bare.push({ x, z, hx: w / 2, hz: d / 2, c: Math.cos(yaw), s: Math.sin(yaw) }); },
    /** The card has been away, and the picture with it. */
    again() { surveyed = null; },
    /** She has gone where none of this is to be seen: a phone has little enough room. */
    rest() { surveyed = null; kept.dispose(); },
    /** What the picture says of a place: its colour, and how high grass is let
        grow there, from none (0) through mown (a half) to by a wall (1). */
    at(x, z) {
      if (around && offMid({ x, z }) > around - 2) survey({ x, z });
      const dot = new Uint8Array(4);
      const u = uniforms.turfAt.value;
      renderer.readRenderTargetPixels(kept, Math.floor((x - u.x) * u.z * kept.width), Math.floor((z - u.y) * u.w * kept.height), 1, 1, dot);
      return [...dot].map((v) => v / 255);
    },
    state: () => ({ handfuls: geo.instanceCount * BUNCH, squares: geo.instanceCount, bytes: kept.width * kept.height * 4 }),
    kinds: SPRIGS,
  };
}
