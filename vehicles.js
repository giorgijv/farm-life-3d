/* vehicles.js — what drives about Khoni, and what is parked there.
 *
 * Five sorts of thing: a square old saloon, a hatchback, a four-by-four, the
 * minibus that everybody calls a marshrutka, and a small truck with a load
 * on. No make of anything, only the shapes of what is on such roads.
 *
 * They are drawn the way the people are (folk.js): each sort is one mesh,
 * drawn once for every one of it that a camera can see, moving or parked,
 * with its colour, its wheels' turning and its lights coming along with it.
 */
import * as THREE from 'three';

/** Half its length, half its width and its height; how quick it gets away;
    and how often one is seen, on the move and parked. */
export const KINDS = {
  saloon: { long: 1.95, wide: 0.77, high: 1.44, pull: 2.4, often: 4, parked: 5 },
  hatch: { long: 1.86, wide: 0.8, high: 1.5, pull: 2.6, often: 3, parked: 4 },
  jeep: { long: 1.86, wide: 0.82, high: 1.71, pull: 2.8, often: 3, parked: 2 },
  van: { long: 2.6, wide: 0.88, high: 2.4, pull: 1.8, often: 1, parked: 1 },
  truck: { long: 2.6, wide: 0.86, high: 2.06, pull: 1.6, often: 1, parked: 1 },
};
/* The shapes below were drawn when a car here was the size of a bath. They are
   let out to the size of one somebody could get into. */
const DRAWN = { saloon: [1.26, 0.68, 1.12], hatch: [1.08, 0.66, 1.14], jeep: [1.3, 0.76, 1.42], van: [1.95, 0.82, 1.86], truck: [1.95, 0.82, 1.62] };
export const PAINT = {
  saloon: ['#e9e6dc', '#7d1f24', '#2c4a6e', '#5f6a44', '#c9b48a', '#8f9498'],
  hatch: ['#d8dadb', '#b3322d', '#2f7f8d', '#2a2d33', '#d9a23a', '#6e7f95'],
  jeep: ['#22252a', '#f0eee8', '#4b5345', '#8c9196', '#5a1f22'],
  van: ['#f2f0ea', '#e8d35a', '#dfe3e6'],
  truck: ['#4d7a9b', '#5f7d4e', '#a8553a'],
};
const PART = { paint: 0, fixed: 1, glass: 2, head: 3, tail: 4, left: 5, right: 6 };

/* `plain` is for seeing from far off: the same body on wheels that are only
   the outsides of wheels. */
function shape(kind, plain = false) {
  const [L, W, H] = DRAWN[kind];
  const out = [KINDS[kind].wide / W, KINDS[kind].high / H, KINDS[kind].long / L];
  const pos = [];
  const nor = [];
  const ink = [];
  const rig = []; // wheel's x, y, z, and 1 behind or 2 in front
  const c = new THREE.Color();
  const GLASS = '#25323b';
  const TRIM = '#24262a';
  let wheel = [0, 0, 0, 0];
  const tri = (a, b, d, part, hex) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    c.set(hex);
    for (const p of [a, b, d]) {
      pos.push(...p);
      nor.push(n[0] / l, n[1] / l, n[2] / l);
      ink.push(c.r, c.g, c.b, part);
      rig.push(...wheel);
    }
  };
  const quad = (a, b, d, e, part = PART.paint, hex = '#ffffff') => { tri(a, b, d, part, hex); tri(a, d, e, part, hex); };

  const back = (a, b, d, e, part, hex) => quad(e, d, b, a, part, hex); // the same from behind

  /* A solid between two outlines, front and back, each { z, w, y0, y1 }. */
  const loft = (list, part, hex) => {
    for (let i = 0; i < list.length - 1; i += 1) {
      const [p, q] = [list[i], list[i + 1]]; // from the back forward
      back([p.w, p.y0, p.z], [q.w, q.y0, q.z], [q.w, q.y1, q.z], [p.w, p.y1, p.z], part, hex);
      back([-q.w, q.y0, q.z], [-p.w, p.y0, p.z], [-p.w, p.y1, p.z], [-q.w, q.y1, q.z], part, hex);
      back([-p.w, p.y1, p.z], [p.w, p.y1, p.z], [q.w, q.y1, q.z], [-q.w, q.y1, q.z], part, hex);
    }
    const [b, f] = [list[0], list.at(-1)];
    back([b.w, b.y0, b.z], [b.w, b.y1, b.z], [-b.w, b.y1, b.z], [-b.w, b.y0, b.z], part, hex);
    back([f.w, f.y0, f.z], [-f.w, f.y0, f.z], [-f.w, f.y1, f.z], [f.w, f.y1, f.z], part, hex);
  };
  const box = (x, y, z, w, h, d, part, hex) => {
    const [x0, x1, y0, y1, z0, z1] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], part, hex);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], part, hex);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], part, hex);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], part, hex);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], part, hex);
  };
  /* The part with the windows in: a box that leans in towards the top, from
     (z0, z1) at the bottom to (t0, t1) at the roof, with `panes` windows down
     each side and one at each end. */
  const cab = (z0, z1, w, y0, t0, t1, wt, y1, panes, { back = true } = {}) => {
    const B = [[-w, y0, z0], [w, y0, z0], [w, y0, z1], [-w, y0, z1]];
    const T = [[-wt, y1, t0], [wt, y1, t0], [wt, y1, t1], [-wt, y1, t1]];
    const face = (a, b, d, e, n, lo = 0.1) => {
      quad(a, b, d, e);
      const at = (u, v, out) => [0, 1, 2].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (e[k] * (1 - u) + d[k] * u) * v + out[k] * 0.012);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
      const o = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...o);
      const out = o.map((k) => k / l);
      for (let i = 0; i < n; i += 1) {
        const [p, q] = [0.06 + (0.88 * i) / n + (i ? 0.025 : 0), 0.06 + (0.88 * (i + 1)) / n - (i < n - 1 ? 0.025 : 0)];
        quad(at(p, lo, out), at(q, lo, out), at(q, 0.86, out), at(p, 0.86, out), PART.glass, GLASS);
      }
    };
    face(B[3], B[2], T[2], T[3], 1); // the windscreen
    face(B[2], B[1], T[1], T[2], panes);
    if (back) face(B[1], B[0], T[0], T[1], 1); else quad(B[1], B[0], T[0], T[1]);
    face(B[0], B[3], T[3], T[0], panes);
    quad(T[3], T[2], T[1], T[0]);
  };
  const wheels = (r, x, front, rear) => {
    for (const [z, which] of [[front, 2], [rear, 1]]) {
      for (const s of [-1, 1]) {
        wheel = [s * x, r, z, which];
        const N = plain ? 6 : 9;
        const t = 0.09;
        const rim = (i, k, xx) => [s * x + xx, r + Math.cos((i / N) * Math.PI * 2) * k, z + Math.sin((i / N) * Math.PI * 2) * k];
        for (let i = 0; i < N; i += 1) {
          const o = s * t;
          if (plain) {
            const [p, q] = s > 0 ? [i, i + 1] : [i + 1, i];
            tri(rim(p, r, o), rim(q, r, o), [s * x + o, r, z], PART.fixed, '#3a3c40');
            continue;
          }
          back(rim(i + 1, r, -t), rim(i, r, -t), rim(i, r, t), rim(i + 1, r, t), PART.fixed, '#1b1c1f');
          const tyre = [rim(i, r, o), rim(i + 1, r, o)];
          const hub = [rim(i, r * 0.58, o), rim(i + 1, r * 0.58, o)];
          if (s > 0) back(tyre[1], tyre[0], hub[0], hub[1], PART.fixed, '#1b1c1f');
          else back(tyre[0], tyre[1], hub[1], hub[0], PART.fixed, '#1b1c1f');
          // Every third of the hub is darker, so that it can be seen to turn.
          const m = [s * x + o, r, z];
          if (s > 0) tri(hub[0], hub[1], m, PART.fixed, i % 3 ? '#a9adb0' : '#5c6064');
          else tri(hub[1], hub[0], m, PART.fixed, i % 3 ? '#a9adb0' : '#5c6064');
        }
      }
    }
    wheel = [0, 0, 0, 0];
  };
  const lights = (y, h, w, zf, zb, out) => {
    for (const s of [-1, 1]) {
      quad([s * out - w / 2, y, zf], [s * out + w / 2, y, zf], [s * out + w / 2, y + h, zf], [s * out - w / 2, y + h, zf], PART.head, '#e8e6da');
      quad([s * out + w / 2, y, zb], [s * out - w / 2, y, zb], [s * out - w / 2, y + h, zb], [s * out + w / 2, y + h, zb], PART.tail, '#8c1f1c');
      const side = s > 0 ? PART.left : PART.right; // it faces +z, so its left is +x
      const x = s * (out + w * 0.72);
      quad([x - w * 0.2, y, zf], [x + w * 0.2, y, zf], [x + w * 0.2, y + h, zf], [x - w * 0.2, y + h, zf], side, '#c9772a');
      quad([x + w * 0.2, y, zb], [x - w * 0.2, y, zb], [x - w * 0.2, y + h, zb], [x + w * 0.2, y + h, zb], side, '#c9772a');
    }
  };
  /* A number plate at each end. */
  const plates = (y, zf, zb) => {
    quad([-0.2, y, zf], [0.2, y, zf], [0.2, y + 0.1, zf], [-0.2, y + 0.1, zf], PART.fixed, '#f2f2ee');
    quad([0.2, y, zb], [-0.2, y, zb], [-0.2, y + 0.1, zb], [0.2, y + 0.1, zb], PART.fixed, '#f2f2ee');
  };
  const bumpers = (y, w) => {
    box(0, y, L - 0.02, w * 2, 0.13, 0.1, PART.fixed, kind === 'saloon' ? '#b9bcbd' : TRIM);
    box(0, y, -L + 0.02, w * 2, 0.13, 0.1, PART.fixed, kind === 'saloon' ? '#b9bcbd' : TRIM);
  };

  if (kind === 'saloon') {
    loft([{ z: -L, w: W * 0.95, y0: 0.24, y1: 0.7 }, { z: -L * 0.55, w: W, y0: 0.2, y1: 0.73 }, { z: L * 0.42, w: W, y0: 0.2, y1: 0.73 }, { z: L, w: W * 0.95, y0: 0.24, y1: 0.66 }]);
    cab(-L * 0.62, L * 0.4, W * 0.93, 0.73, -L * 0.42, L * 0.14, W * 0.78, 1.12, 2);
    lights(0.5, 0.13, 0.22, L + 0.005, -L - 0.005, W * 0.62);
  } else if (kind === 'hatch') {
    loft([{ z: -L, w: W * 0.94, y0: 0.24, y1: 0.72 }, { z: -L * 0.5, w: W, y0: 0.2, y1: 0.74 }, { z: L * 0.45, w: W, y0: 0.2, y1: 0.72 }, { z: L, w: W * 0.88, y0: 0.26, y1: 0.58 }]);
    cab(-L * 0.95, L * 0.48, W * 0.93, 0.73, -L * 0.72, L * 0.1, W * 0.77, 1.14, 2);
    lights(0.45, 0.12, 0.2, L + 0.005, -L - 0.005, W * 0.58);
  } else if (kind === 'jeep') {
    loft([{ z: -L, w: W * 0.97, y0: 0.32, y1: 0.88 }, { z: L * 0.42, w: W, y0: 0.3, y1: 0.9 }, { z: L, w: W * 0.96, y0: 0.34, y1: 0.82 }]);
    cab(-L * 0.97, L * 0.42, W * 0.95, 0.9, -L * 0.9, L * 0.2, W * 0.84, 1.4, 3);
    box(0, 0.62, -L - 0.08, 0.46, 0.46, 0.14, PART.fixed, TRIM); // the spare
    lights(0.6, 0.15, 0.2, L + 0.005, -L - 0.005, W * 0.68);
  } else if (kind === 'van') {
    loft([{ z: -L, w: W, y0: 0.26, y1: 1.02 }, { z: L * 0.72, w: W, y0: 0.26, y1: 1.0 }, { z: L, w: W * 0.93, y0: 0.3, y1: 0.84 }]);
    cab(-L, L * 0.78, W, 1.02, -L * 0.98, L * 0.5, W * 0.9, 1.84, 4);
    box(0, 1.84, L * 0.34, 0.7, 0.16, 0.08, PART.fixed, '#f6f6ee'); // where it is going
    box(0, 1.84, -L * 0.45, W * 1.4, 0.07, 1.1, PART.fixed, '#8c9094'); // roof rack
    lights(0.62, 0.16, 0.2, L + 0.005, -L - 0.005, W * 0.7);
  } else {
    // The bed first, then the cab in front of it, and what it is carrying.
    box(0, 0.42, -L * 0.36, W * 1.7, 0.14, L * 1.26, PART.fixed, '#3a3d41');
    for (const s of [-1, 1]) box(s * W * 0.95, 0.56, -L * 0.36, 0.07, 0.4, L * 1.26, PART.paint, '#ffffff');
    box(0, 0.56, -L * 0.98, W * 1.9, 0.4, 0.07, PART.paint, '#ffffff');
    for (let i = 0; i < 6; i += 1) box((i % 2 ? 1 : -1) * W * 0.44, 0.56, -L * 0.82 + Math.floor(i / 2) * 0.72, 0.62, 0.3 + (i % 3) * 0.12, 0.6, PART.fixed, ['#c49a5a', '#a87c46', '#7f9a4a'][i % 3]);
    loft([{ z: L * 0.3, w: W * 0.95, y0: 0.32, y1: 0.94 }, { z: L * 0.86, w: W * 0.95, y0: 0.32, y1: 0.94 }, { z: L, w: W * 0.9, y0: 0.34, y1: 0.84 }]);
    cab(L * 0.3, L * 0.9, W * 0.95, 0.94, L * 0.32, L * 0.68, W * 0.86, 1.6, 1);
    lights(0.56, 0.15, 0.2, L + 0.005, -L - 0.005, W * 0.66);
  }
  const r = { saloon: 0.25, hatch: 0.24, jeep: 0.32, van: 0.29, truck: 0.32 }[kind];
  wheels(r, W - 0.07, L * 0.62, -L * 0.6);
  bumpers(kind === 'jeep' || kind === 'truck' ? 0.36 : 0.28, W * 0.95);
  plates(kind === 'truck' ? 0.4 : 0.32, L + 0.035, -L - 0.035);

  // Let out. A wheel stays round, and is moved to where it goes.
  for (let i = 0; i < pos.length / 3; i += 1) {
    const hub = rig.slice(i * 4, i * 4 + 3); const turns = rig[i * 4 + 3] > 0;
    const k = turns ? [out[0], out[1], out[1]] : out;
    let l = 0;
    for (let j = 0; j < 3; j += 1) {
      pos[i * 3 + j] = turns ? hub[j] * out[j] + (pos[i * 3 + j] - hub[j]) * k[j] : pos[i * 3 + j] * k[j];
      if (turns) rig[i * 4 + j] = hub[j] * out[j];
      nor[i * 3 + j] /= k[j]; l += nor[i * 3 + j] ** 2;
    }
    for (let j = 0; j < 3; j += 1) nor[i * 3 + j] /= Math.sqrt(l) || 1;
  }

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('ink', new THREE.Float32BufferAttribute(ink, 4));
  geo.setAttribute('rig', new THREE.Float32BufferAttribute(rig, 4));
  return geo;
}

const HEAD = `
  attribute vec4 ink;
  attribute vec4 rig;
  attribute vec4 iAt;    // x, z, which way, nose up or down
  attribute vec4 iGo;    // wheels turned, wheels steered, lights, brake
  attribute vec4 iPaint; // its colour, and its indicators: -1 left, 1 right, 2 both
  void place( inout vec3 p, inout vec3 n ) {
    if ( rig.w > 0.5 ) {
      vec3 at = p - rig.xyz;
      float c = cos( iGo.x ); float s = sin( iGo.x );
      at.yz = vec2( at.y * c - at.z * s, at.y * s + at.z * c );
      n.yz = vec2( n.y * c - n.z * s, n.y * s + n.z * c );
      if ( rig.w > 1.5 ) {
        c = cos( iGo.y ); s = sin( iGo.y );
        at.xz = vec2( at.x * c + at.z * s, at.z * c - at.x * s );
        n.xz = vec2( n.x * c + n.z * s, n.z * c - n.x * s );
      }
      p = at + rig.xyz;
    } else {
      p.y += p.z * iAt.w;
    }
    float c = cos( iAt.z ); float s = sin( iAt.z );
    p = vec3( p.x * c + p.z * s + iAt.x, p.y, p.z * c - p.x * s + iAt.y );
    n = vec3( n.x * c + n.z * s, n.y, n.z * c - n.x * s );
  }`;

/** All of them: `begin`, `add` each, `end`. `most` is of any one kind. */
export function buildVehicles(uniforms, most = 26) {
  const mat = new THREE.MeshLambertMaterial({ name: 'khoni-vehicles', toneMapped: false });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        ${HEAD}
        varying vec3 vInk;
        varying vec3 vGlow;
        varying float vUp;`)
      .replace('#include <beginnormal_vertex>', `
        vec3 objectNormal = normal;
        vec3 carAt = position;
        place( carAt, objectNormal );
        vUp = objectNormal.y;
        float part = floor( ink.a + 0.5 );
        vInk = part < 0.5 ? ink.rgb * iPaint.rgb : ink.rgb;
        vGlow = vec3( 0.0 );
        if ( part > 2.5 && part < 3.5 ) vGlow = vec3( 1.0, 0.93, 0.74 ) * 1.2 * iGo.z;
        if ( part > 3.5 && part < 4.5 ) vGlow = vec3( 1.0, 0.09, 0.05 ) * ( 0.35 * iGo.z + 1.0 * iGo.w );
        float blink = iPaint.a;
        if ( part > 4.5 && part < 5.5 && ( blink < - 0.5 || blink > 1.5 ) ) vGlow = vec3( 1.0, 0.5, 0.08 );
        if ( part > 5.5 && blink > 0.5 ) vGlow = vec3( 1.0, 0.5, 0.08 );`)
      .replace('#include <begin_vertex>', 'vec3 transformed = carAt;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vInk;
        varying vec3 vGlow;
        varying float vUp;`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vInk;')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix( vec3( 2.0, 1.75, 1.7 ), vec3( 1.3 ), clamp( vUp, 0.0, 1.0 ) );`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vGlow;`);
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 carN = normal; place( transformed, carN );');
  };

  const sorts = {};
  const meshes = [];
  for (const kind of Object.keys(KINDS)) {
    sorts[kind] = [false, true].map((plain) => {
      const geo = shape(kind, plain);
      const attrs = {};
      for (const name of ['iAt', 'iGo', 'iPaint']) {
        attrs[name] = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute(name, attrs[name]);
      }
      geo.instanceCount = 0;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `vehicles-${kind}${plain ? '-far' : ''}`;
      mesh.frustumCulled = false;
      mesh.castShadow = !plain;
      mesh.customDepthMaterial = depth;
      mesh.visible = false;
      meshes.push(mesh);
      return { geo, attrs, mesh, n: 0 };
    });
  }
  const every = Object.values(sorts).flat();

  /* The shade under each of them, and in front of those with their lights on
     the light they throw on the road. */
  const flat = (name, material, w, d, z) => {
    const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, 0, z);
    const m = new THREE.InstancedMesh(g, material, most * 3);
    m.name = name;
    m.frustumCulled = false;
    m.count = 0;
    m.renderOrder = 1;
    meshes.push(m);
    return m;
  };
  const soft = (body, more) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, ...more,
    vertexShader: `
      varying vec2 vAt;
      void main() {
        vAt = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: `varying vec2 vAt;\n${body}`,
  });
  const under = flat('under-vehicles', soft('void main() { vec2 q = pow( abs( vAt ), vec2( 3.0 ) ); gl_FragColor = vec4( 0.0, 0.0, 0.0, 0.42 * ( 1.0 - smoothstep( 0.35, 1.0, q.x + q.y ) ) ); }'), 2, 2, 0);
  const beam = flat('headlights', soft(`
      void main() {
        // 0 at the car, 1 at the end of it: and no more than that. A dot on the edge of a thing is
        // asked for at its middle, which may be outside, and a power of less than nothing is no number.
        float far = clamp( 0.5 - 0.5 * vAt.y, 0.0, 1.0 );
        float wide = abs( vAt.x ) / ( 0.32 + 0.68 * far );
        float a = ( 1.0 - smoothstep( 0.2, 1.0, wide ) ) * smoothstep( 0.0, 0.12, far ) * pow( 1.0 - far, 1.3 );
        gl_FragColor = vec4( vec3( 0.42, 0.37, 0.26 ) * a, 1.0 );
        #include <colorspace_fragment>
      }`, { blending: THREE.AdditiveBlending }), 4.6, 8, 4);

  const c = new THREE.Color();
  const paints = new Map();
  const rgb = (hex) => {
    if (!paints.has(hex)) { c.set(hex); paints.set(hex, [c.r, c.g, c.b]); }
    return paints.get(hex);
  };
  const m = new THREE.Matrix4();
  const place = (mesh, x, z, yaw, sx, sz, ahead = 0) => {
    m.makeRotationY(yaw).scale(new THREE.Vector3(sx, 1, sz)).setPosition(x + Math.sin(yaw) * ahead, 0.1, z + Math.cos(yaw) * ahead);
    mesh.setMatrixAt(mesh.count, m);
    mesh.count += 1;
  };

  return {
    meshes,
    triangles: Object.fromEntries(Object.entries(sorts).map(([k, s]) => [k, s.map((q) => q.geo.attributes.position.count / 3)])),
    begin() { for (const s of every) s.n = 0; under.count = 0; beam.count = 0; },
    /** `body` is false for one that is drawn elsewhere: its shade, then, and its beams. */
    add({ kind, x, z, yaw, paint, roll = 0, steer = 0, lights = 0, brake = 0, blink = 0, pitch = 0, far = false, beams = true, body = true }) {
      const k = KINDS[kind];
      place(under, x, z, yaw, k.wide * 1.12, k.long * 1.06);
      if (lights > 0.3 && beams) place(beam, x, z, yaw, 1, 1, k.long);
      const s = sorts[kind][far ? 1 : 0];
      if (!body || s.n >= most) return;
      s.attrs.iAt.setXYZW(s.n, x, z, yaw, pitch);
      s.attrs.iGo.setXYZW(s.n, roll, steer, lights, brake);
      s.attrs.iPaint.setXYZW(s.n, ...rgb(paint), blink);
      s.n += 1;
    },
    shades: () => under.count,
    /** The shade alone, for a car that is drawn elsewhere. */
    shade(x, z, yaw, wide, long) { place(under, x, z, yaw, wide * 1.12, long * 1.06); },
    end() {
      for (const s of every) {
        s.geo.instanceCount = s.n;
        s.mesh.visible = s.n > 0;
        if (s.n) for (const a of Object.values(s.attrs)) a.needsUpdate = true;
      }
      for (const f of [under, beam]) { f.visible = f.count > 0; f.instanceMatrix.needsUpdate = true; }
    },
  };
}
