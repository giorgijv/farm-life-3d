/* folk.js — a crowd, drawn in one go.
 *
 * The farmer is some forty meshes on a skeleton, which is right for the one
 * figure who is always in the middle of the picture. Thirty of her would be
 * twelve hundred draws. So a townsperson is one shape with every joint, every
 * hat and every head of hair in it, and all of them together are one mesh
 * drawn once per person: what differs from one to the next — where they are,
 * how each joint is bent, how tall, in what clothes and colours — comes with
 * the person, and the vertex shader does the bending.
 *
 * They are built to the farmer's own proportions (BUILD, in farmer.js), so
 * that she looks like someone from there.
 *
 * This file knows what people look like and nothing of what they do: that is
 * people.js.
 */
import * as THREE from 'three';
import { BUILD } from './farmer.js';

const { HU, HIP_Y, HIP_DROP, CHEST_UP, NECK_UP, HEAD_UP, SHIN, THIGH, UPPER_ARM, FOREARM, SHOULDER_X, HIP_X, BOOT_H } = BUILD;

const BONE = { hips: 0, chest: 1, head: 2, armL: 3, armR: 4, foreL: 5, foreR: 6, thighL: 7, thighR: 8, shinL: 9, shinR: 10, lap: 11, hem: 12 };
/* Which of a person's five colours a face takes. The two after them are the
   same for everybody. */
const TINT = { skin: 0, hair: 1, top: 2, bottom: 3, extra: 4, dark: 5, shoe: 6, lip: 7 };

/** What someone can have or not have. Each is a bit; add them up. */
export const STYLE = {
  long: 1, bun: 2, scarf: 4, cap: 8, skirt: 16, robe: 32, beard: 64, moustache: 128, apron: 256, bag: 512, bald: 1024, coat: 2048,
};

/* -------------------------------------------------------------------- */
/* The shape                                                             */
/* -------------------------------------------------------------------- */

/* What there is no seeing from far off. */
const SMALL = [STYLE.moustache, STYLE.beard, STYLE.bun, STYLE.apron];
/* `plain` is the same person for seeing from far off: fewer sides to an arm,
   a head with fewer faces to it and no eyes or eyebrows. */
function shape(plain = false) {
  const pos = [];
  const nor = [];
  const rig = [];
  /* One face, in the frame of the bone it hangs from. `when` is the style it
     belongs to: 0 for everybody, a bit for those who have it, and minus a bit
     for those who have not. */
  const tri = (bone, tint, when, a, b, c, round = null) => {
    if (plain && SMALL.includes(when)) return;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    [a, b, c].forEach((p, i) => {
      pos.push(...p);
      nor.push(...(round?.[i] ?? [n[0] / l, n[1] / l, n[2] / l]));
      rig.push(Array.isArray(bone) ? bone[i] : bone, tint, when);
    });
  };
  /* `round`: which way each corner faces, for what has no edges to it: a head, a
     sleeve. Without that every face of it is flat, and a head is a cut stone. */
  const quad = (bone, tint, when, a, b, c, d, round = null) => {
    const k = Array.isArray(bone) ? bone : [bone, bone, bone, bone];
    tri([k[0], k[1], k[2]], tint, when, a, b, c, round && [round[0], round[1], round[2]]);
    tri([k[0], k[2], k[3]], tint, when, a, c, d, round && [round[0], round[2], round[3]]);
  };

  /** A tapered prism hanging down from (x, y, z). */
  const prism = (bone, tint, when, { x = 0, y = 0, z = 0, top, bottom, length, sides = 6, depth = 1, twist = 0, cap = false, foot = false, back = 0 }) => {
    if (plain && sides !== 4) { sides = sides > 5 ? 4 : 3; twist = sides === 4 ? Math.PI / 4 : 0; }
    if (plain) { cap = cap && y > 0; foot = false; }
    const ring = (r, yy, dz) => Array.from({ length: sides }, (_, i) => {
      const t = (i / sides) * Math.PI * 2 + twist;
      return [x + Math.sin(t) * r, yy, z + dz + Math.cos(t) * r * depth];
    });
    const out = (i) => { const t = (i / sides) * Math.PI * 2 + twist; const v = [Math.sin(t) * depth, (bottom - top) / length * depth, Math.cos(t)]; const l = Math.hypot(...v); return v.map((q) => q / l); };
    const up = ring(top, y, 0);
    const down = ring(bottom, y - length, back);
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      // A bone for the top of it and another for the bottom, if it is cloth.
      quad(Array.isArray(bone) ? [bone[1], bone[1], bone[0], bone[0]] : bone, tint, when, down[i], down[j], up[j], up[i], [out(i), out(j), out(j), out(i)]);
      if (cap) tri(bone, tint, when, up[i], up[j], [x, y, z]);
      if (foot) tri(bone, tint, when, down[j], down[i], [x, y - length, z + back]);
    }
  };
  /** A ball, or the part of one from `from` to `to` down it, in turns of pi. */
  const ball = (bone, tint, when, { x = 0, y = 0, z = 0, rx, ry = rx, rz = rx, around = 8, down = 5, from = 0, to = 1, tip = 0 }) => {
    if (plain) { around = 5; down = Math.max(2, down - 2); }
    const at = (i, j) => {
      const t = (i / around) * Math.PI * 2;
      const f = (from + (to - from) * (j / down)) * Math.PI;
      const p = [Math.sin(f) * Math.sin(t) * rx, Math.cos(f) * ry, Math.sin(f) * Math.cos(t) * rz];
      return [x + p[0], y + p[1] * Math.cos(tip) - p[2] * Math.sin(tip), z + p[1] * Math.sin(tip) + p[2] * Math.cos(tip)];
    };
    for (let j = 0; j < down; j += 1) {
      for (let i = 0; i < around; i += 1) {
        const [a, b, c, d] = [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)];
        const out = ([px, py, pz]) => { // square to an egg, tipped as it is
          const [u, v] = [py - y, pz - z]; const [cy, cz] = [u * Math.cos(tip) + v * Math.sin(tip), v * Math.cos(tip) - u * Math.sin(tip)];
          const n = [(px - x) / rx ** 2, cy / ry ** 2, cz / rz ** 2]; const l = Math.hypot(...n) || 1;
          return [n[0] / l, (n[1] * Math.cos(tip) - n[2] * Math.sin(tip)) / l, (n[1] * Math.sin(tip) + n[2] * Math.cos(tip)) / l];
        };
        const [oa, ob, oc, od] = [out(a), out(b), out(c), out(d)];
        // At the top and at the bottom of it the four corners are three.
        if (from === 0 && j === 0) tri(bone, tint, when, a, b, d, [oa, ob, od]);
        else if (to === 1 && j === down - 1) tri(bone, tint, when, a, c, d, [oa, oc, od]);
        else quad(bone, tint, when, a, b, c, d, [oa, ob, oc, od]);
      }
    }
  };
  const box = (bone, tint, when, x, y, z, w, h, d, faces = 'fkrlt') => {
    const [x0, x1, y0, y1, z0, z1] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2];
    if (faces.includes('f')) quad(bone, tint, when, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    if (faces.includes('k')) quad(bone, tint, when, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (faces.includes('r')) quad(bone, tint, when, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (faces.includes('l')) quad(bone, tint, when, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (faces.includes('t')) quad(bone, tint, when, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
  };

  const { hips, chest, head } = BONE;
  const q = Math.PI / 4;
  // The body.
  prism(hips, TINT.bottom, 0, { y: 0.3 * HU, top: 0.58 * HU, bottom: 0.54 * HU, length: 0.98 * HU, sides: 6, depth: 0.72, twist: Math.PI / 6, foot: true });
  prism(chest, TINT.top, 0, { y: NECK_UP, top: 0.78 * HU, bottom: 0.55 * HU, length: CHEST_UP * 0.95, sides: 8, depth: 0.60, twist: q / 2, cap: true });
  prism(chest, TINT.top, -STYLE.coat, { y: NECK_UP - CHEST_UP * 0.95, top: 0.55 * HU, bottom: 0.84 * HU, length: CHEST_UP * 0.6, sides: 8, depth: 0.74, twist: q / 2 });
  if (!plain) prism(chest, TINT.skin, 0, { y: NECK_UP + 0.34 * HU, top: 0.2 * HU, bottom: 0.25 * HU, length: 0.36 * HU, sides: 6 });
  /* The head: a skull and a jaw below it that is narrower, two eyes, a brow over
     each, a nose, a mouth, and an ear on either side. */
  ball(head, TINT.skin, 0, { y: 0.06 * HU, z: 0.0, rx: 0.42 * HU, ry: 0.49 * HU, rz: 0.49 * HU, around: 10, down: 6 });
  if (!plain) {
    ball(head, TINT.skin, 0, { y: -0.20 * HU, z: 0.10 * HU, rx: 0.31 * HU, ry: 0.36 * HU, rz: 0.36 * HU, around: 9, down: 5 });
    ball(head, TINT.skin, 0, { y: -0.04 * HU, z: 0.48 * HU, rx: 0.055 * HU, ry: 0.12 * HU, rz: 0.09 * HU, around: 6, down: 4 });
    ball(head, TINT.lip, 0, { y: -0.27 * HU, z: 0.425 * HU, rx: 0.105 * HU, ry: 0.032 * HU, rz: 0.04 * HU, around: 6, down: 3 });
  }
  for (const s of plain ? [] : [-1, 1]) {
    ball(head, TINT.dark, 0, { x: s * 0.155 * HU, y: 0.045 * HU, z: 0.425 * HU, rx: 0.052 * HU, ry: 0.036 * HU, rz: 0.04 * HU, around: 6, down: 3 });
    ball(head, TINT.hair, 0, { x: s * 0.165 * HU, y: 0.135 * HU, z: 0.425 * HU, rx: 0.085 * HU, ry: 0.016 * HU, rz: 0.03 * HU, around: 6, down: 3 });
    ball(head, TINT.skin, 0, { x: s * 0.42 * HU, y: 0.0, z: -0.02 * HU, rx: 0.04 * HU, ry: 0.11 * HU, rz: 0.07 * HU, around: 6, down: 3 });
  }
  // Hair, on everyone who has any and nothing over it.
  ball(head, TINT.hair, -(STYLE.scarf + STYLE.bald), { y: 0.08 * HU, z: -0.02 * HU, rx: 0.455 * HU, ry: 0.52 * HU, rz: 0.53 * HU, to: 0.5, around: 10, down: 4, tip: -0.5 });
  prism(head, TINT.hair, STYLE.long, { y: 0.24 * HU, z: -0.22 * HU, top: 0.47 * HU, bottom: 0.36 * HU, length: 1.02 * HU, sides: 8, twist: Math.PI / 8, depth: 0.62, foot: true });
  ball(head, TINT.hair, STYLE.bun, { y: 0.28 * HU, z: -0.54 * HU, rx: 0.19 * HU, around: 7, down: 4 });
  // A headscarf, tied under the chin.
  ball(head, TINT.extra, STYLE.scarf, { y: 0.06 * HU, z: -0.02 * HU, rx: 0.48 * HU, ry: 0.54 * HU, rz: 0.55 * HU, to: 0.54, around: 10, down: 4, tip: -0.5 });
  prism(head, TINT.extra, STYLE.scarf, { y: 0.1 * HU, z: -0.13 * HU, top: 0.47 * HU, bottom: 0.33 * HU, length: 0.75 * HU, sides: 9, depth: 0.8 });
  // A flat cap.
  prism(head, TINT.extra, STYLE.cap, { y: 0.56 * HU, z: 0.0, top: 0.40 * HU, bottom: 0.52 * HU, length: 0.22 * HU, sides: 10, cap: true, depth: 1.1 });
  ball(head, TINT.extra, STYLE.cap, { y: 0.33 * HU, z: 0.46 * HU, rx: 0.34 * HU, ry: 0.03 * HU, rz: 0.28 * HU, around: 8, down: 3, tip: 0.12 });
  ball(head, TINT.hair, STYLE.beard, { y: -0.17 * HU, z: 0.10 * HU, rx: 0.34 * HU, ry: 0.43 * HU, rz: 0.385 * HU, from: 0.60, to: 1, around: 9, down: 3 });
  ball(head, TINT.hair, STYLE.moustache, { y: -0.195 * HU, z: 0.445 * HU, rx: 0.15 * HU, ry: 0.032 * HU, rz: 0.05 * HU, around: 8, down: 3 });
  // A skirt to below the knee, or a robe to the ground, over the legs.
  const { lap, hem } = BONE;
  const knee = HIP_DROP + THIGH;
  prism([hips, lap], TINT.bottom, STYLE.skirt + STYLE.robe, { y: 0.05 * HU, top: 0.6 * HU, bottom: 0.72 * HU, length: knee + 0.05 * HU, sides: 8, depth: 0.78 });
  prism([lap, hem], TINT.bottom, STYLE.skirt, { y: -knee, top: 0.72 * HU, bottom: 0.76 * HU, length: 0.4 * HU, sides: 8, depth: 0.8 });
  prism([lap, hem], TINT.bottom, STYLE.robe, { y: -knee, top: 0.72 * HU, bottom: 0.8 * HU, length: SHIN * 0.96, sides: 8, depth: 0.82 });
  // A coat's or a long jacket's tail.
  prism(hips, TINT.top, STYLE.coat, { y: 0.82 * HU, top: 0.58 * HU, bottom: 1.24 * HU, length: 1.95 * HU, sides: 4, depth: 0.66, twist: q });
  box(chest, TINT.extra, STYLE.apron, 0, NECK_UP - CHEST_UP * 0.55, 0.44 * HU, 0.62 * HU, CHEST_UP * 0.8, 0.02, 'f');
  box(hips, TINT.extra, STYLE.apron, 0, -0.55 * HU, 0.63 * HU, 0.95 * HU, 1.5 * HU, 0.02, 'fk');

  for (const side of [1, -1]) {
    const S = side > 0 ? 'L' : 'R';
    prism(BONE[`arm${S}`], TINT.top, 0, { top: 0.24 * HU, bottom: 0.185 * HU, length: UPPER_ARM, cap: !plain });
    prism(BONE[`fore${S}`], TINT.top, 0, { y: 0.03 * HU, top: 0.19 * HU, bottom: 0.15 * HU, length: FOREARM * (plain ? 1.1 : 0.86) });
    if (!plain) prism(BONE[`fore${S}`], TINT.skin, 0, { y: -FOREARM * 0.82, top: 0.13 * HU, bottom: 0.12 * HU, length: 0.5 * HU, sides: 6, depth: 0.62, foot: true });
    prism(BONE[`thigh${S}`], TINT.bottom, 0, { y: 0.1 * HU, top: 0.32 * HU, bottom: 0.24 * HU, length: THIGH + 0.1 * HU });
    prism(BONE[`shin${S}`], TINT.bottom, 0, { y: 0.06 * HU, top: 0.235 * HU, bottom: 0.17 * HU, length: SHIN + 0.04 * HU });
    box(BONE[`shin${S}`], TINT.shoe, 0, 0, -SHIN, 0.16 * HU, 0.42 * HU, BOOT_H, 0.88 * HU, plain ? 'ft' : undefined);
  }
  // A shopping bag, from the right hand.
  box(BONE.foreR, TINT.extra, STYLE.bag, -0.04 * HU, -FOREARM - 0.75 * HU, 0, 0.28 * HU, 0.72 * HU, 0.62 * HU, plain ? 'fkrl' : undefined);

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('rig', new THREE.Float32BufferAttribute(rig, 3));
  return geo;
}

/* -------------------------------------------------------------------- */
/* The bending                                                           */
/* -------------------------------------------------------------------- */

const f = (n) => n.toFixed(5);
const BEND = `
  attribute vec3 rig;
  attribute vec4 iPlace;  // x, y, z, which way
  attribute vec4 iBuild;  // height, girth, style, how much lamplight
  attribute vec4 iLegs;   // thigh left and right, knee left and right
  attribute vec4 iArms;   // shoulder left and right, elbow left and right
  attribute vec4 iBody;   // lean, head turned, head tipped, hips up or down
  attribute vec4 iMore;   // arms out left and right, chest turned, body rolled
  attribute vec4 iSkin;   // and how much they are there at all
  attribute vec3 iHair;
  attribute vec3 iTop;
  attribute vec3 iBottom;
  attribute vec3 iExtra;

  void turnX( inout vec3 p, inout vec3 n, float a ) {
    float c = cos( a ); float s = sin( a );
    p.yz = vec2( p.y * c - p.z * s, p.y * s + p.z * c );
    n.yz = vec2( n.y * c - n.z * s, n.y * s + n.z * c );
  }
  void turnY( inout vec3 p, inout vec3 n, float a ) {
    float c = cos( a ); float s = sin( a );
    p.xz = vec2( p.x * c + p.z * s, p.z * c - p.x * s );
    n.xz = vec2( n.x * c + n.z * s, n.z * c - n.x * s );
  }
  void turnZ( inout vec3 p, inout vec3 n, float a ) {
    float c = cos( a ); float s = sin( a );
    p.xy = vec2( p.x * c - p.y * s, p.x * s + p.y * c );
    n.xy = vec2( n.x * c - n.y * s, n.x * s + n.y * c );
  }
  bool wears( float when ) {
    if ( when == 0.0 ) return true;
    float style = iBuild.z;
    bool has = false;
    float bits = abs( when );
    for ( int i = 0; i < 12; i ++ ) {
      float b = exp2( float( i ) );
      if ( mod( floor( bits / b + 0.01 ), 2.0 ) > 0.5 && mod( floor( style / b + 0.01 ), 2.0 ) > 0.5 ) has = true;
    }
    return when > 0.0 ? has : ! has;
  }
  void bend( inout vec3 p, inout vec3 n ) {
    float bone = floor( rig.x + 0.5 );
    if ( ! wears( rig.z ) ) { p = vec3( 0.0, - 9.0, 0.0 ); return; }
    bool chest = false;
    if ( bone > 10.5 ) {
      // Cloth over both knees: it goes with the pair of them, and is wide
      // enough for whichever is in front.
      p.z *= 1.0 + 0.7 * abs( iLegs.x - iLegs.y );
      p.y += ${f(HIP_DROP)};
      if ( bone > 11.5 ) {
        p.y += ${f(THIGH)};
        turnX( p, n, 0.42 * ( iLegs.z + iLegs.w ) );
        p.y -= ${f(THIGH)};
      }
      turnX( p, n, 0.5 * ( iLegs.x + iLegs.y ) );
      p.y -= ${f(HIP_DROP)};
    } else if ( bone > 6.5 ) {
      float side = mod( bone, 2.0 ) > 0.5 ? 1.0 : - 1.0;
      if ( bone > 8.5 ) {
        turnX( p, n, side > 0.0 ? iLegs.z : iLegs.w );
        p.y -= ${f(THIGH)};
      }
      turnX( p, n, side > 0.0 ? iLegs.x : iLegs.y );
      p += vec3( ${f(HIP_X)} * side, - ${f(HIP_DROP)}, 0.0 );
    } else if ( bone > 2.5 ) {
      float side = mod( bone, 2.0 ) > 0.5 ? 1.0 : - 1.0;
      if ( bone > 4.5 ) {
        turnX( p, n, side > 0.0 ? iArms.z : iArms.w );
        p.y -= ${f(UPPER_ARM)};
      }
      turnX( p, n, side > 0.0 ? iArms.x : iArms.y );
      turnZ( p, n, side * ( side > 0.0 ? iMore.x : iMore.y ) );
      p += vec3( ${f(SHOULDER_X)} * side, ${f(NECK_UP * 0.92)}, 0.0 );
      chest = true;
    } else if ( bone > 1.5 ) {
      turnX( p, n, iBody.z );
      turnY( p, n, iBody.y );
      p.y += ${f(NECK_UP + HEAD_UP)};
      chest = true;
    } else if ( bone > 0.5 ) {
      chest = true;
    }
    if ( chest ) {
      turnY( p, n, iMore.z );
      turnX( p, n, iBody.x );
      p.y += ${f(CHEST_UP)};
    }
    turnZ( p, n, iMore.w );
    p.y += ${f(HIP_Y)} + iBody.w;
    p *= vec3( iBuild.y, 1.0, iBuild.y ) * iBuild.x;
    turnY( p, n, iPlace.w );
    p += iPlace.xyz;
  }`;

/** A crowd of up to `most`. `set(i, person)` puts one in it, `count(n)` says
    how many of them are to be drawn. */
export function buildFolk(most, uniforms) {
  /* Two of everything: the people near enough to have a face, and the rest. */
  const layers = [false, true].map((plain) => {
    const geo = shape(plain);
    const attrs = {};
    for (const [name, size] of [['iPlace', 4], ['iBuild', 4], ['iLegs', 4], ['iArms', 4], ['iBody', 4], ['iMore', 4], ['iSkin', 4], ['iHair', 3], ['iTop', 3], ['iBottom', 3], ['iExtra', 3]]) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      attrs[name] = a;
    }
    geo.instanceCount = 0;
    return { geo, attrs, n: 0 };
  });

  const mat = new THREE.MeshLambertMaterial({ name: 'khoni-folk', toneMapped: false });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDay = uniforms.uDay;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vFolk;
        varying float vLamp;
        varying float vUp; varying float vHere;
        ${BEND}`)
      .replace('#include <beginnormal_vertex>', `
        vec3 objectNormal = normal;
        vec3 folkAt = position;
        bend( folkAt, objectNormal );
        vUp = objectNormal.y; vHere = iSkin.a;
        vLamp = iBuild.w * smoothstep( - 0.6, 1.0, objectNormal.y + 0.5 );
        float t = floor( rig.y + 0.5 );
        vFolk = t < 0.5 ? iSkin.rgb : t < 1.5 ? iHair : t < 2.5 ? iTop : t < 3.5 ? iBottom : t < 4.5 ? iExtra
          : t < 5.5 ? vec3( 0.02, 0.014, 0.01 ) : t < 6.5 ? vec3( 0.045, 0.03, 0.022 ) : iSkin.rgb * vec3( 0.72, 0.44, 0.42 );`)
      .replace('#include <begin_vertex>', 'vec3 transformed = folkAt;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vFolk;
        varying float vLamp;
        varying float vUp;`)
      // Stepped aside, for the lens (people.js).
      .replace('void main() {', `varying float vHere;\nvoid main() {\n  if ( vHere < 0.99 && vHere <= fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) ) discard;`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vFolk;')
      // The same light off the pavement that the walls get (townlook.js).
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix( mix( vec3( 2.0, 1.75, 1.7 ), vec3( 2.9, 2.5, 2.35 ), clamp( - vUp * 1.4, 0.0, 1.0 ) ), vec3( 1.3 ), clamp( vUp, 0.0, 1.0 ) );`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vFolk * vec3( 1.0, 0.74, 0.42 ) * vLamp;`);
  };

  /* The same bending again for their shadows, which are drawn with a
     material of their own. */
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${BEND}`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        vec3 folkNormal = normal;
        bend( transformed, folkNormal );`);
  };
  layers.forEach((l, i) => {
    l.mesh = new THREE.Mesh(l.geo, mat);
    l.mesh.name = i ? 'folk-far' : 'folk';
    l.mesh.frustumCulled = false; // it is wherever its people are
    l.mesh.customDepthMaterial = depth;
    l.mesh.castShadow = true;
  });

  /* A soft dark patch under each pair of feet. Where there are no shadows it
     is all that keeps them on the ground, and where there are it fills in
     the middle of one. */
  const patch = new THREE.CircleGeometry(0.42, 10).rotateX(-Math.PI / 2);
  const under = new THREE.InstancedMesh(patch, new THREE.MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false, toneMapped: false, name: 'khoni-underfoot',
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
  }), most + 1);
  under.name = 'underfoot';
  under.frustumCulled = false;
  under.count = 0;
  under.renderOrder = 1;
  const m = new THREE.Matrix4();

  const c = new THREE.Color();
  const inks = new Map();
  const ink = (hex) => {
    if (!inks.has(hex)) { c.set(hex); inks.set(hex, [c.r, c.g, c.b]); }
    return inks.get(hex);
  };

  let n = 0;
  let feet = 0; // patches, of which one may be somebody's who is drawn elsewhere
  return {
    meshes: [...layers.map((l) => l.mesh), under],
    triangles: layers[0].geo.attributes.position.count / 3,
    plain: layers[1].geo.attributes.position.count / 3,
    /** A person's five colours, ready to be written out. */
    inks: ({ skin, hair, top, bottom, extra }) => [ink(skin), ink(hair), ink(top), ink(bottom), ink(extra)],
    begin() { n = 0; feet = 0; for (const l of layers) l.n = 0; },
    /** One more person: where, which way they face, how they are built, how
        much lamplight is on them, and how they are standing. `p` is the
        shader's own sixteen numbers in its own order. `far` is whether they
        are too far off for a face. */
    add(x, y, z, yaw, height, girth, style, lamp, inks, p, far = false, here = 1) {
      if (n >= most) return;
      const { attrs, n: i } = layers[far ? 1 : 0];
      layers[far ? 1 : 0].n += 1;
      attrs.iPlace.setXYZW(i, x, y, z, yaw);
      attrs.iBuild.setXYZW(i, height, girth, style, lamp);
      attrs.iLegs.setXYZW(i, p[0], p[1], p[2], p[3]);
      attrs.iArms.setXYZW(i, p[4], p[5], p[6], p[7]);
      attrs.iBody.setXYZW(i, p[8], p[9], p[10], p[11]);
      attrs.iMore.setXYZW(i, p[12], p[13], p[14], p[15]);
      attrs.iSkin.setXYZW(i, ...inks[0], here);
      attrs.iHair.setXYZ(i, ...inks[1]);
      attrs.iTop.setXYZ(i, ...inks[2]);
      attrs.iBottom.setXYZ(i, ...inks[3]);
      attrs.iExtra.setXYZ(i, ...inks[4]);
      if (here > 0) this.shade(x, y, z, height * here);
      n += 1;
    },
    patches: () => under.count,
    /** The patch alone, for someone who is drawn elsewhere. */
    shade(x, y, z, height = 1) {
      m.makeScale(height, 1, height).setPosition(x, y + 0.03, z);
      under.setMatrixAt(feet, m);
      feet += 1;
    },
    end() {
      for (const l of layers) {
        l.geo.instanceCount = l.n;
        l.mesh.visible = l.n > 0;
        if (l.n) for (const a of Object.values(l.attrs)) a.needsUpdate = true;
      }
      under.count = feet;
      under.instanceMatrix.needsUpdate = true;
      return n;
    },
  };
}
