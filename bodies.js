/* bodies.js — the people, as people: bodies, faces, hair and clothes.
 *
 * Sixteen figures were made beforehand (tools/people/) and are fetched as two
 * files, hers and his before the rest, and two sheets of what they are covered with. Which of them somebody
 * is, what they have on their head and what colour their clothes are is made
 * of the same few facts that the old figures were drawn from (people.js,
 * `somebody`), so the town has the same people in it either way.
 *
 * How somebody is standing is worked out here, not on the graphics card
 * (gait.js), and handed over as rows of a picture: one person to a row, twenty
 * bones of three dots each, and then their colours. A figure is drawn once for
 * everybody who has it, so sixty people are a dozen or two things to draw.
 *
 * Only a machine with a graphics card gets any of this, and not in its first
 * picture: until it has come, and if it never does, the old figures stand in
 * (folk.js, farmer.js).
 */
import * as THREE from 'three';
import { buildFeet, spring, stepOut, wrapped } from './legs.js';
import { bear, measure, MORE, POSE, runOf, strideOf, jointAt } from './gait.js';
import { hanging, swing } from './hair.js';

const FROM = './people/';
const BONES = 20;
const INKS = 5;
const BROW = 7;
const ROW = BONES * 3 + INKS + 1;
/* How far off a figure is made of fewer triangles, and then of very few. */
const LEVELS = [8, 22]; // unless graphics.js says that it is to be nearer
/* What can be put on, by the number it has in the file. */
const HAIR_A = 1; const HAIR_B = 2; const HAIR_C = 3; const SCARF = 4; const CAP = 5; const MOUSTACHE = 7; const BAG = 8; const APRON = 9; const TIGHTS = 10;

/* -------------------------------------------------------------------- */
/* Fetching them                                                         */
/* -------------------------------------------------------------------- */

/** What the file holds, unwound: each list in it is written as the steps
    between one and the next, low halves apart from high, because that packs. */
export function unwind(bytes, f, reach, middle, know = measure) {
  let at = f.at; const { n } = f;
  const small = (c, of, Out, wide = c) => {
    const o = new Out(of * wide);
    for (let k = 0; k < c; k += 1) { let v = 0; for (let i = 0; i < of; i += 1) { v = (v + bytes[at]) & 255; at += 1; o[i * wide + k] = v; } }
    return o;
  };
  const large = (c, of, Out, wide = c) => {
    const o = new Out(of * wide); const high = at + of * c;
    for (let k = 0; k < c; k += 1) {
      let v = 0;
      for (let i = 0; i < of; i += 1) { const j = k * of + i; const z = bytes[at + j] | (bytes[high + j] << 8); v = (v + ((z >> 1) ^ -(z & 1))) & 0xffff; o[i * wide + k] = v; }
    }
    at += 2 * of * c;
    return o;
  };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(large(3, n, Int16Array, 4), 4, true));
  geo.setAttribute('normal', new THREE.BufferAttribute(small(3, n, Int8Array, 4), 4, true));
  geo.setAttribute('uv', new THREE.BufferAttribute(large(2, n, Uint16Array), 2, true));
  geo.setAttribute('bone', new THREE.BufferAttribute(small(4, n, Uint8Array), 4));
  geo.setAttribute('pull', new THREE.BufferAttribute(small(4, n, Uint8Array), 4, true));
  geo.setAttribute('kind', new THREE.BufferAttribute(small(4, n, Uint8Array), 4));
  geo.setIndex(new THREE.BufferAttribute(large(1, f.lods.reduce((a, b) => a + b), Uint16Array), 1));
  let from = 0;
  const parts = f.lods.map((count) => { const p = [from, count]; from += count; return p; });
  return { ...f, ...know(f), geo, parts, reach, middle };
}

/** One grey dot, to stand in for a sheet while there is none. */
function plain() {
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const g = c.getContext('2d'); g.fillStyle = '#b0a090'; g.fillRect(0, 0, 1, 1);
  return c;
}

/** Sheets at half size are a quarter of the memory. */
async function sheet(name, size, more) {
  const res = await fetch(FROM + name);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  const blob = await res.blob();
  const opened = () => createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(size < 2048 ? { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' } : {}) });
  const t = new THREE.Texture(await opened());
  Object.assign(t, { flipY: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, ...more });
  /* The card has it once it has been handed over, and nobody else needs it. If
     the card loses it, it is opened again. */
  const hand = () => { const picture = t.image; t.needsUpdate = true; t.onUpdate = () => { picture.close(); t.onUpdate = null; }; };
  t.userData.gone = () => { t.onUpdate = null; t.dispose(); t.image = plain(); };
  t.userData.again = async () => { const picture = await opened(); t.dispose(); t.image = picture; hand(); };
  hand();
  return t;
}

/** One of the two files of them: hers and his, or everybody else's. */
const wound = async (name) => {
  const res = await fetch(FROM + name);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
};
/** Unwinds a file into `figures`, one of them at a time, with a breath between. */
async function openOut(file, figures) {
  const long = new DataView(file).getUint32(0, true);
  const { reach, middle, folk } = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long)));
  const bytes = new Uint8Array(file, 4 + long);
  for (const f of folk) {
    if (figures.size) await new Promise((done) => { setTimeout(done, 0); });
    const one = unwind(bytes, f, reach, middle); one.hangs = hanging(one); figures.set(f.name, one);
  }
  return { reach, middle };
}

let stock = null;
/** The two farmers, once, and what everybody is covered with: `figures`. The rest
    of them come after, with `rest`; `send` has them sent for before they are
    wanted. Comes to nothing if they cannot be had. */
export function fetchBodies({ size = 1024, lean = 4, light = 1, straight = false, near = LEVELS } = {}) {
  stock ??= (async () => {
    if (typeof DecompressionStream === 'undefined') return null;
    const [file, skin, cloth] = await Promise.all([
      wound('hers.bin'),
      sheet('skin.webp', size, { colorSpace: THREE.SRGBColorSpace, anisotropy: lean }),
      sheet('cloth.webp', size, { format: THREE.RedFormat, anisotropy: lean }),
    ]);
    const figures = new Map();
    const { reach, middle } = await openOut(file, figures);
    let coming = null; let all = null;
    const send = () => { if (!coming) { coming = wound('theirs.bin'); coming.catch(() => {}); } return coming; };
    return { figures, skin, cloth, reach, middle, size, light, straight, near, send,
      rest: () => (all ??= send().then((more) => openOut(more, figures)).then(() => true, (err) => { console.warn('farm: the people did not come, so the old ones stay', err); return false; })),
      /** The card has been taken away, and the sheets with it; and it is back. */
      gone: () => { for (const t of [skin, cloth]) t.userData.gone(); },
      again: () => Promise.all([skin, cloth].map((t) => t.userData.again())) };
  })().catch((err) => { console.warn('farm: the farmers did not come, so the old ones stay', err); stock = null; return null; });
  return stock;
}

/* -------------------------------------------------------------------- */
/* Which of them somebody is                                             */
/* -------------------------------------------------------------------- */

const c = new THREE.Color();
const linear = (ink) => (Array.isArray(ink) ? ink : c.set(ink).toArray());
/* A sheet of skin is a colour already. What somebody's own does is move it a
   little way from there. */
const PLAIN_SKIN = linear('#d9a57e');
/* And nobody's shirt is as bright as a painted one. */
const worn = (ink) => { const [r, g, b] = linear(ink); const l = 0.3 * r + 0.59 * g + 0.11 * b; return [r, g, b].map((v) => (l + (v - l) * 0.68) * 0.94); };
const skinOf = (ink) => linear(ink).map((v, i) => 1 + (v / PLAIN_SKIN[i] - 1) * 0.55);

/* What each sort is called in the file, and what it does with its hair. `on` is
   people.js's list of what is worn, as numbers. */
const SORTS = {
  woman: (w, on, cold) => (on.skirt ? (cold || w < 0.5 ? 'lali' : 'nana') : cold || w < 0.3 ? 'eka' : 'ana'),
  man: (w, on, cold) => (on.coat || (cold && w < 0.7) ? 'levan' : w < 0.42 ? 'gio' : w < 0.74 ? 'zaza' : 'levan'),
  bebia: () => 'bebia',
  papa: () => 'papa',
  girl: (w, on, cold) => (cold || w < 0.35 ? 'zurab' : 'gogo'),
  boy: (w, on, cold) => (cold || w < 0.35 ? 'zurab' : 'bichi'),
};
/* How stout each sort was said to be (people.js), against which one of them is
   more or less so than the figure already is. */
const STOUT = { woman: 1, man: 1.07, bebia: 1.16, papa: 1.11, girl: 0.99, boy: 0.99 };
const TWO_WAYS = new Set(['ana', 'lali', 'nana', 'eka', 'gio', 'zaza', 'levan', 'gogo', 'bichi', 'zurab']);
const METRES = 1.66;

/** Somebody, from what people.js says of them: which figure, what is put on
    it, their colours, and how big they are. */
export function dress(who, bits, cold = false) {
  const on = Object.fromEntries(Object.entries(bits).map(([name, b]) => [name, (who.style & b) !== 0]));
  on.beard ||= !!who.whiskers;
  const w = ((who.beat ?? 0) / (Math.PI * 2)) % 1; const other = (w * 7.31) % 1 < 0.45;
  const figure = who.figure ?? (on.robe ? 'mamao' : SORTS[who.sort]?.(w, on, cold) ?? 'gio');
  const wear = new Set();
  const second = TWO_WAYS.has(figure); // of doing their hair
  if (on.robe) wear.add(CAP).add(HAIR_A);
  else if (on.cap) wear.add(CAP);
  else if (on.scarf || (figure === 'eka' && cold && other)) wear.add(SCARF);
  else if (!on.bald) {
    // The one child's figure is a boy's or a girl's, and the ponytail is the girl's.
    const tied = figure === 'zurab' ? who.sort === 'girl' : who.sort === 'woman' ? on.bun : other;
    wear.add(second && tied ? HAIR_B : HAIR_A);
  }
  if (on.moustache || (on.beard && !on.robe)) wear.add(MOUSTACHE);
  if (on.bag) wear.add(BAG);
  if (on.apron || who.apron) wear.add(APRON);
  if (who.whiskers) wear.add(MOUSTACHE);
  if (figure === 'bebia' || (cold && on.skirt)) wear.add(TIGHTS);
  return {
    figure,
    wear: [...wear].reduce((a, i) => a + 2 ** i, 0),
    scalp: on.bald ? 0 : 0.92, beard: on.beard ? 0.92 : 0, lip: on.beard || on.moustache ? 0.85 : 0,
    inks: [skinOf(who.skin), linear(who.hair), worn(who.top), worn(who.bottom), worn(who.extra ?? who.top)],
    tall: who.tall ?? METRES * who.height, girth: who.build ?? 1 + (who.girth - (STOUT[who.sort] ?? 1)) * 0.6,
    apart: on.skirt || on.robe ? 0.9 : who.sort === 'woman' || who.sort === 'girl' ? 1.05 : 1.5,
    hip: who.sort === 'woman' ? 1.25 : who.sort === 'bebia' ? 1.1 : 1, // how much they go from side to side
  };
}

/* -------------------------------------------------------------------- */
/* Drawing them                                                          */
/* -------------------------------------------------------------------- */

const BENT = /* glsl */`
attribute vec4 bone; attribute vec4 pull; attribute vec4 kind; attribute float row;
uniform highp sampler2D stand; uniform vec2 bodyReach;
mat4 bodyBone( int i ) {
  int y = int( row + 0.5 );
  return transpose( mat4( texelFetch( stand, ivec2( i * 3, y ), 0 ), texelFetch( stand, ivec2( i * 3 + 1, y ), 0 ), texelFetch( stand, ivec2( i * 3 + 2, y ), 0 ), vec4( 0.0, 0.0, 0.0, 1.0 ) ) );
}
vec4 bodyInk( int i ) { return texelFetch( stand, ivec2( ${BONES * 3} + i, int( row + 0.5 ) ), 0 ); }
void body( out vec3 at, out vec3 facing ) {
  mat4 m = bodyBone( int( bone.x ) ) * pull.x;
  if ( pull.y > 0.0 ) m += bodyBone( int( bone.y ) ) * pull.y;
  if ( pull.z > 0.0 ) m += bodyBone( int( bone.z ) ) * pull.z;
  if ( pull.w > 0.0 ) m += bodyBone( int( bone.w ) ) * pull.w;
  m /= m[ 3 ].w;
  vec3 cut = position.xyz * bodyReach.x + vec3( 0.0, bodyReach.y, 0.0 );
  /* His trousers are wide, and hang about his feet. In a boot there is a leg, and round
     it as much room as a boot has: about the middle of his shin, where it is in the file. */
  if ( bone.x > 13.5 && cut.y < 0.44 && bodyInk( 1 ).a > 1.5 && abs( mod( kind.x, 16.0 ) - 3.0 ) < 0.5 ) {
    float up = clamp( ( cut.y - 0.1 ) / 0.46, 0.0, 1.0 );
    vec2 shin = vec2( sign( cut.x ) * mix( 0.083, 0.0923, up ), mix( - 0.021, - 0.012, up ) );
    vec2 from = cut.xz - shin;
    float into = smoothstep( 0.44, 0.33, cut.y );
    cut.xz = shin + from * mix( 1.0, min( 1.0, mix( 0.043, 0.062, smoothstep( 0.1, 0.32, cut.y ) ) / max( length( from ), 0.001 ) ), into );
    cut.y -= 0.045 * smoothstep( 0.2, 0.08, cut.y );
  }
  at = ( m * vec4( cut, 1.0 ) ).xyz;
  facing = normalize( mat3( m ) * normal.xyz );
  // What of their hair hangs free, and how far the end of it is from where it hung (hair.js).
  if ( kind.y > 0.5 && kind.y < 3.5 ) at += vec3( bodyInk( 2 ).a, bodyInk( 3 ).a, bodyInk( 4 ).a ) * kind.z / 255.0;
  // What is not being worn is nowhere, all of it in the one place.
  if ( kind.y > 0.5 && mod( floor( bodyInk( ${INKS} ).x / exp2( kind.y ) ), 2.0 ) < 0.5 ) at = bodyBone( 0 )[ 3 ].xyz;
}`;

const SHEETS = /* glsl */`
uniform sampler2D skins; uniform sampler2D cloths;
varying vec2 vBody; varying vec4 vPaint; varying vec4 vSort; varying float vBoot;`;
/* Hair and lashes are pictures with holes in them; what is cloth has none. */
const COVER = /* glsl */`
  vec4 covering = texture2D( skins, vBody );
  float woven = texture2D( cloths, vBody ).r;
  float isCloth = step( 0.5, vSort.x );
  covering = mix( covering, vec4( vec3( woven * woven * 1.12 ), 1.0 ), isCloth );`;

/** Room for `most` of them at once, drawn wherever `add` says they are.
    `flat` is for a room, whose colours are not squeezed (interiors.js). */
export function buildCrowd({ figures, skin, cloth, reach, middle, light = 1, straight = false, near = LEVELS }, { most = 1, name = 'bodies', toneMapped = true, aside = false, lined = false } = {}) {
  const rows = new Float32Array(ROW * most * 4);
  const table = new THREE.DataTexture(rows, ROW, most, THREE.RGBAFormat, THREE.FloatType);
  table.needsUpdate = true;
  const uniforms = { stand: { value: table }, bodyReach: { value: new THREE.Vector2(reach, middle) }, skins: { value: skin }, cloths: { value: cloth } };

  const paint = new THREE.MeshStandardMaterial({ name: 'bodies', roughness: 0.8, metalness: 0, alphaTest: 0.5, alphaToCoverage: !straight, toneMapped });
  /* What one has on has an inside: a jumper parts from the trousers when a hip goes out, and
     what was seen in there was the street behind. Only for who is looked at from close to. */
  if (lined) { paint.side = THREE.DoubleSide; paint.shadowSide = THREE.BackSide; }
  paint.color.setScalar(light); // more than all of it, where the sky lights nobody's face (graphics.js)
  paint.defines = { ...paint.defines, FLESH: 1 };
  paint.customProgramCacheKey = () => `bodies${aside ? '-aside' : ''}${lined ? '-lined' : ''}${straight ? '-straight' : ''}`;
  paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${BENT}\nvarying vec2 vBody; varying vec4 vPaint; varying vec4 vSort; varying float vBoot;${aside ? ' varying float vHere;' : ''}`)
      .replace('#include <beginnormal_vertex>', `vec3 bodyAt; vec3 objectNormal; body( bodyAt, objectNormal );${aside ? ' vHere = bodyInk( 0 ).a;' : ''}`)
      .replace('#include <begin_vertex>', `vec3 transformed = bodyAt;
        vBody = uv;
        {
          int ink = int( mod( kind.x, 16.0 ) + 0.5 );
          vec4 grown = bodyInk( ${INKS} ); // what is worn; and how much hair there is on the scalp, the chin and the lip
          bool brow = ink == ${BROW};
          vec3 tone = brow ? bodyInk( 1 ).rgb : ink < ${INKS} ? bodyInk( ink ).rgb : vec3( 1.0 );
          float hairy = max( ( kind.y < 0.5 ? kind.z : 0.0 ) / 255.0 * grown.y, max( mod( kind.w, 16.0 ) / 15.0 * grown.z, floor( kind.w / 16.0 ) / 15.0 * grown.w ) );
          bool tights = ink == 0 && bone.x > 13.5 && mod( floor( grown.x / ${2 ** TIGHTS}.0 ), 2.0 ) > 0.5;
          if ( tights ) tone = vec3( 0.035, 0.032, 0.036 );
          vPaint = vec4( mix( tone, bodyInk( 1 ).rgb * 0.8, hairy ), brow ? 1.0 : 0.0 );
          float onHead = step( 3.5, bone.x ) * step( bone.x, 5.5 );
          vSort = vec4( step( 15.5, kind.x ), ink == 0 && ! tights ? 1.0 - hairy : 0.0, ink == 5 ? onHead : 0.0, ink == 1 || brow ? 1.0 : hairy );
          // Boots go over the shoes there are, and up the leg as far as that is less than so high.
          vBoot = bodyInk( 1 ).a < 0.5 || bone.x < 13.5 ? 0.0 : ink == 5 ? 1.0 : ink == 3 ? 0.84 - ( position.y * bodyReach.x + bodyReach.y ) : 0.0;
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SHEETS}`)
      .replace('#include <map_fragment>', `${COVER}
        ${lined ? 'if ( ! gl_FrontFacing ) { if ( isCloth < 0.5 ) discard; covering.rgb *= 0.35; }' : ''}
        diffuseColor = vec4( covering.rgb * vPaint.rgb * diffuse, covering.a );
        if ( vBoot > 0.5 ) diffuseColor.rgb = ( 0.25 + 0.75 * dot( covering.rgb, vec3( 0.34 ) ) ) * vec3( 0.115, 0.05, 0.022 ) * ( vBoot < 0.53 ? 1.9 : 1.0 ) * diffuse;`)
      // Stepped aside, for the lens: all of them alike, a dot here and a dot there on the way (people.js).
      .replace('void main() {', aside ? `varying float vHere;\nvoid main() {\n  if ( vHere < 0.99 && vHere <= fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) ) discard;` : 'void main() {')
      // A lock of hair is there or it is not; but a brow thins out into the skin it is on.
      .replace('#include <alphatest_fragment>', `if ( vPaint.a > 0.5 ) { diffuseColor.a *= 0.9; if ( diffuseColor.a < ${straight ? 0.42 : 0.05} ) discard; }
        else {\n#include <alphatest_fragment>\n}`)
      /* Skin has a little oil on it and an eye is wet. */
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness;
        roughnessFactor = mix( roughnessFactor, 0.52, vSort.y ); roughnessFactor = mix( roughnessFactor, 0.12, vSort.z ); roughnessFactor = mix( roughnessFactor, 0.55, vSort.w * ( 1.0 - isCloth ) ); if ( vBoot > 0.5 ) roughnessFactor = 0.42;`);
  };
  const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5, name: 'bodies-shade' });
  shade.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${BENT}\nvarying vec2 vBody; varying vec4 vPaint; varying vec4 vSort; varying float vBoot;`)
      .replace('#include <begin_vertex>', 'vec3 transformed; vec3 unused; body( transformed, unused ); vBody = uv; vPaint = vec4( 1.0 ); vSort = vec4( step( 15.5, kind.x ), 0.0, 0.0, 0.0 ); vBoot = 0.0;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SHEETS}`)
      .replace('#include <map_fragment>', `${COVER}\n\tdiffuseColor.a = covering.a;`);
  };

  const group = new THREE.Group();
  group.name = name;
  /* A figure at a level is a thing to draw only once somebody has it. */
  const sets = new Map();
  function setFor(figure, level) {
    const key = `${figure.name}:${level}`;
    let set = sets.get(key);
    if (!set) {
      const geo = new THREE.InstancedBufferGeometry();
      for (const [n, a] of Object.entries(figure.geo.attributes)) geo.setAttribute(n, a);
      geo.setIndex(figure.geo.index);
      geo.setDrawRange(...figure.parts[level]);
      const row = new THREE.InstancedBufferAttribute(new Float32Array(most), 1);
      row.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('row', row);
      geo.instanceCount = 0;
      const mesh = new THREE.Mesh(geo, paint);
      Object.assign(mesh, { name: `${name}:${key}`, frustumCulled: false, castShadow: true, receiveShadow: true, customDepthMaterial: shade, visible: false });
      mesh.layers.mask = group.layers.mask;
      set = { mesh, geo, row, n: 0, was: 0, triangles: figure.parts[level][1] / 3 };
      sets.set(key, set);
      group.add(mesh);
    }
    return set;
  }

  let n = 0;
  let triangles = 0;
  return {
    group, most, uniforms, paint, table,
    figure: (id) => figures.get(id),
    begin() { n = 0; triangles = 0; for (const s of sets.values()) s.n = 0; },
    /** Gone for good. Only what is their own: the figure itself is everybody's, and is taken off them first. */
    undo() {
      for (const { geo } of sets.values()) { for (const a of Object.keys(geo.attributes)) if (a !== 'row') geo.deleteAttribute(a); geo.setIndex(null); geo.dispose(); }
      sets.clear(); group.clear(); table.dispose(); paint.dispose(); shade.dispose();
    },
    /** One more: `as` is from `dress`, `b` is what gait.js wants to know, and
        `far` is how many metres off they are, `here` how much they are there at
        all. Gives back which row is theirs, or -1 if there is no room. */
    add(as, b, far = 0, here = 1) {
      const figure = figures.get(as.figure);
      if (n >= most || !figure) return -1;
      const row = n; const at = row * ROW * 4;
      bear(figure, b, rows, at);
      let o = at + BONES * 12;
      rows[o + 3] = here;
      for (const ink of as.inks) { rows[o] = ink[0]; rows[o + 1] = ink[1]; rows[o + 2] = ink[2]; o += 4; }
      rows[at + BONES * 12 + 7] = as.boots ?? 0;
      const hair = far < 9 ? figure.hangs[as.wear & 8 ? 3 : as.wear & 4 ? 2 : as.wear & 2 ? 1 : 0] : null; // and of whoever is further off it is not to be seen
      if (hair) swing(b, hair, b.tall / figure.tall, rows, at, at + BONES * 12 + 11); else for (let i = 0; i < 3; i += 1) rows[at + BONES * 12 + 11 + i * 4] = 0;
      rows[o] = as.wear; rows[o + 1] = as.scalp; rows[o + 2] = as.beard; rows[o + 3] = as.lip;
      const set = setFor(figure, far < near[0] ? 0 : far < near[1] ? 1 : 2);
      set.row.array[set.n] = row;
      set.n += 1; n += 1; triangles += set.triangles;
      return row;
    },
    end() {
      for (const s of sets.values()) {
        s.mesh.visible = s.n > 0; s.geo.instanceCount = s.n;
        if (s.n) s.row.needsUpdate = true;
      }
      if (n) table.needsUpdate = true;
      return n;
    },
    /** Where the bones of whoever has this row have got to, for what they are holding. */
    rows, at: (row) => row * ROW * 4,
    count: () => ({ people: n, triangles, meshes: [...sets.values()].filter((s) => s.n).length }),
  };
}

/** Somebody standing about with nothing in their hands: to start from. */
export const atEase = () => ({ x: 0, y: 0, z: 0, yaw: 0, tall: 1.7, girth: 1, p: new Float32Array(POSE), phase: 0, stride: 0, speed: 0, sat: 0, seat: 0.45, crouch: 0, bank: 0, push: 0, beat: 0, t: 0, apart: 1.2 });

/* -------------------------------------------------------------------- */
/* One of them, by themselves                                            */
/* -------------------------------------------------------------------- */

/* What the farmer and the shopkeepers do with their arms and backs. The names
   are what farmer.js calls the same things. Each is some of the numbers of a
   pose; the rest are nothing. */
const TAU = Math.PI * 2; const BOTH = [1, 1]; const NONE = [0, 0]; const NOWHERE = [null, null];
const N = { armL: 4, armR: 5, elbowL: 6, elbowR: 7, lean: 8, turn: 9, nod: 10, outL: 12, outR: 13, twist: 14, ...MORE };
const both = (arm, elbow, out, roll, more = {}) => ({ armL: arm, armR: arm, elbowL: elbow, elbowR: elbow, outL: out, outR: out, rollL: roll, rollR: roll, ...more });
const DOES = {
  idle: { armL: 0.02, armR: 0.05, elbowL: -0.20, elbowR: -0.29, outL: 0.095, outR: 0.115, rollL: 0.10, rollR: 0.16 }, // loose, and not the same on both sides
  'pick-up': both(-0.95, -0.50, 0.10, 0.15, { lean: 0.55, nod: 0.25 }),
  pet: { armR: -0.95, elbowR: -0.45, outR: 0.02, rollR: 0.1, armL: -0.62, elbowL: -0.75, outL: 0.08, rollL: 0.3, lean: 0.34, nod: 0.34 }, // one hand for the dog, and one on her knee
  heft: both(-0.40, -0.52, 0.22, 0.05, { lean: -0.05, nod: 0.05 }), // a crate by its ends
  hold: both(-0.20, -0.92, 0.06, 0.02, { lean: -0.02, nod: 0.08 }), // a box by its sides
  sit: both(-0.14, -1.02, 0.09, 0.25, { lean: 0.04 }),
  play: both(-0.34, -1.12, 0.10, 0.20, { lean: 0.07, nod: 0.26 }), // a piano: her hands are where piano.js has them
  serve: both(-0.38, -1.00, 0.10, 0.55, { lean: 0.05 }), // hands on the counter, or near it
  folded: { armL: -0.36, elbowL: -1.30, outL: -0.03, rollL: 1.42, armR: -0.30, elbowR: -1.47, outR: -0.01, rollR: 1.38, nod: 0.04 },
  still: both(-0.30, -1.02, 0.02, 0.62, { nod: 0.16 }), // hands together before them, and looking down a little
  hips: both(0.16, -1.28, 0.67, 1.45, { lean: -0.03 }), // hands on them, as whoever has a field to look at
};
/* What somebody does who has nothing to do, and for how many seconds: nobody stands
   with their arms by their sides for a minute. */
const WAITS = [['idle', 11], ['hips', 8], ['idle', 14], ['folded', 9]]; const ROUND = 42;
const waiting = (t) => { let left = t % ROUND; for (const [does, long] of WAITS) { if (left < long) return does; left -= long; } return 'idle'; };
/** The farmer, or whoever is behind a counter. Their own ground is nought, and
    they face the way the group they are in does. */
export function buildFigure(stock, as, more = {}) {
  const crowd = buildCrowd({ ...stock, near: LEVELS }, { most: 1, name: 'body', lined: true, ...more }); // who is looked at is not to be stinted
  const b = { ...atEase(), tall: as.tall, girth: as.girth, apart: as.apart, hip: as.hip, beat: more.beat ?? 1 };
  const q = Array.from({ length: POSE }, () => ({ x: 0, v: 0 }));
  const look = { x: 0, v: 0 }; let idle = 0; const to = [[0, 0, 0], [0, 0, 0]]; const REACH = [[N.armL, N.elbowL, N.rollL], [N.armR, N.elbowR, N.rollR]]; const SIDES = [['armL', 'handL', -1], ['armR', 'handR', 1]];
  return {
    object: crowd.group, crowd, b, as,
    /** One picture's worth: `does` is a name above; `speed` how fast they are
        going; `sat` and `crouch` how far down they are; `seat` how high what
        they sit on is; `full` whether their arms are; `turn` which way they
        look; `far` how far off they are seen from. Whoever really goes about says
        how far they have `gone` since the last picture and where they are `at`
        ({ x, z, yaw }), and their feet stay on that ground; how fast they mean to go
        (`goal`); and `bank`, `push` and `arms` are what of them is still on its way
        (legs.js, `seen`), and `ahead` how far round their head is already. `hands` is
        what each of them is to be on, the left and the right, or nothing for one that is on nothing. */
    play(dt, { does = 'idle', speed = 0, sat = 0, seat = 0.45, crouch = 0, full = false, turn = 0, ahead = 0, far = 0, talking = false, gone = null, at = null, bank = 0, push = 0, arms = 0, goal, nod = 0, hands = NOWHERE }) {
      b.t += dt;
      idle = does === 'idle' && b.stride < 0.05 && !full ? idle + dt : 0;
      const want = DOES[gone !== null && idle ? waiting(idle) : does];
      const near = (v, to, how) => v + (to - v) * (1 - Math.exp(-how * dt));
      if (gone === null) {
        b.speed = near(b.speed, speed, 12);
        b.stride = sat > 0.3 || crouch > 0.3 ? near(b.stride, 0, 14) : near(b.stride, Math.min(1, speed / 1.1), 10);
        b.phase = (b.phase + (b.speed / strideOf(b.speed, b.tall)) * dt) % 1;
      } else {
        stepOut(b, dt, speed, gone, sat > 0.3 || crouch > 0.3, goal, at ? Math.abs(wrapped(at.yaw - (b.faced ?? at.yaw))) : 0, at); if (at) b.faced = at.yaw;
      }
      b.at = at;
      if (at) { b.feet ??= buildFeet(); b.feet.at(at.x, at.z, at.yaw, dt, sat > 0.05, (b.last ?? null) !== null, at.stair); }
      b.sat = sat; b.seat = seat; b.crouch = crouch; b.bank = bank * (1 - sat); b.push = push * (1 - sat);
      spring(look, turn, 9, 1, dt);
      // From one thing to the next: it starts gently, and it ends gently.
      const soon = does !== 'idle' ? 13 : idle ? 6 : 10;
      for (const [name, i] of Object.entries(N)) b.p[i] = spring(q[i], want[name] ?? 0, soon, 1, dt);
      if (!full) swingArms(b.p, b.phase, b.speed, b.stride, 1, 1, b.run);
      b.free = full ? NONE : BOTH;
      if (!full) { b.p[N.armL] += arms; b.p[N.armR] += arms * 0.9; b.p[N.elbowL] -= Math.max(0, -arms) * 0.5; b.p[N.elbowR] -= Math.max(0, -arms) * 0.5; }
      b.p[N.turn] = (look.x + ahead) * 0.75; b.p[N.twist] += (look.x + ahead) * 0.3;
      b.p[N.nod] += nod;
      for (let s = 0; s < 2; s += 1) for (let i = 0; i < 3; i += 1) { if (!hands[s]) to[s][i] = near(to[s][i], 0, 8); b.p[REACH[s][i]] += to[s][i]; }
      if (talking) b.p[N.mouth] = Math.max(0, 0.45 + 0.35 * Math.sin(b.t * 17) + 0.35 * Math.sin(b.t * 11.3));
      crowd.begin(); crowd.add(as, b, far); crowd.end();
      if (!hands[0] && !hands[1]) return;
      /* A hand to where it is wanted, on her own ground: the elbow as far open as that is off,
         the arm as far up, and turned as far in. What is still wanting goes into the next picture. */
      const f = stock.figures.get(as.figure); const k = 1 - Math.exp(-12 * dt);
      for (const [n, [arm, wrist, in2]] of SIDES.entries()) {
      const hand = hands[n]; if (!hand) continue; const t = to[n]; const [s, h] = [jointAt(f, crowd.rows, 0, arm), jointAt(f, crowd.rows, 0, wrist)];
      const [u, v] = [h, hand].map((q) => { const [x, y, z] = [q[0] - s[0], q[1] - s[1], q[2] - s[2]]; const flat = Math.hypot(y, z); return [Math.atan2(z, -y), Math.hypot(flat, x), Math.atan2(x, flat)]; });
      t[0] -= wrapped(v[0] - u[0]) * k; t[1] = Math.max(-1.7, Math.min(0.4, t[1] + (v[1] - u[1]) * 4 * k)); t[2] = Math.max(-0.4, Math.min(1.3, t[2] + (v[2] - u[2]) * 3 * in2 * k));
      }
    },
    /** Where one of their joints has got to, from the ground they stand on. */
    joint: (name) => jointAt(stock.figures.get(as.figure), crowd.rows, 0, name),
    /** Between their shoulders, from the ground they stand on, which is where a bag hangs from. */
    shoulders() {
      const f = stock.figures.get(as.figure);
      const [l, r] = [jointAt(f, crowd.rows, 0, 'armL'), jointAt(f, crowd.rows, 0, 'armR')];
      return [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, (l[2] + r[2]) / 2];
    },
    /** Half way between their two wrists, from the ground they stand on, which is
        where what they carry is; and how far apart those are. */
    hands() {
      const f = stock.figures.get(as.figure);
      const [l, r] = [jointAt(f, crowd.rows, 0, 'handL'), jointAt(f, crowd.rows, 0, 'handR')];
      return [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, (l[2] + r[2]) / 2, Math.hypot(l[0] - r[0], l[1] - r[1], l[2] - r[2])];
    },
  };
}

/* An arm goes with the other leg, and hangs from a shoulder: so the elbow comes
   after the shoulder, and the hand after the elbow. Bent more in front, and going a
   little out behind and across in front; running at a right angle all the way.
   `phase` is as in gait.js, 0 as the left heel comes down; `left` and `right` are how
   free each of them is: whoever has something in a hand swings it less. */
export function swingArms(p, phase, speed, go, left = 1, right = 1, run = runOf(speed)) {
  const fast = Math.min(1, Math.max(0, (speed - 0.7) / 1.4)); const mix = (a, b) => a + (b - a) * run;
  for (let s = 0; s < 2; s += 1) {
    const free = (s ? right : left) * go; if (!free) continue;
    const at = phase + s * 0.5; const wave = (late) => Math.cos(TAU * (at - late)); // 1 is as far back as it goes
    const [shoulder, elbow] = [wave(0.03), wave(mix(0.12, 0.09))];
    p[N.armL + s] += (mix(0.25 + 0.17 * fast, 0.56) * shoulder + mix(0.06, 0.10)) * free;
    p[N.elbowL + s] -= (mix(0.05 + 0.08 * fast, 1.22) + mix(0.15 + 0.13 * fast, 0.24) * (1 - elbow)) * free;
    p[N.outL + s] += (mix(0.0, 0.09) + mix(0.03, 0.04) * wave(0.06)) * free;
    p[N.rollL + s] += (mix(0.02, 0.32) - mix(0.06, 0.22) * wave(0.07)) * free;
    p[N.handL + s] += mix(0.13, 0.07) * Math.sin(TAU * (at - 0.10)) * free;
  }
}

/** The two farmers, in the clothes they always had. */
export const FARMERS = {
  female: { sort: 'woman', figure: 'her', style: 0, tall: 1.63, build: 1, skin: '#d8a882', hair: '#5a3a22', top: '#8a56ab', bottom: '#4f6180' },
  male: { sort: 'man', figure: 'him', style: 0, tall: 1.74, build: 1, skin: '#c99468', hair: '#35271a', top: '#3f8f5f', bottom: '#6b5a45' },
};
/** The colours that Makvala has in tins (deeds.js), after the one that is their own. */
export const TINS = ['', '#17120f', '#8c3c17', '#b58a4b', '#9d9890'];
/** One of them as they have it now: hair cut and coloured, a beard or none, and
    good boots, for whoever has bought any (`kept` in the save). */
export function asTheyAre(gender, { hair: { cut = 0, colour = 0, beard = 0 } = {}, boots } = {}) {
  const who = FARMERS[gender] ?? FARMERS.female;
  const as = dress({ ...who, hair: TINS[colour] || who.hair }, {});
  as.wear = 2 ** ([HAIR_A, HAIR_B, HAIR_C][cut] ?? HAIR_A);
  if (beard && who.sort === 'man') { as.beard = 0.92; as.lip = 0.85; }
  as.boots = !boots ? 0 : who.sort === 'man' ? 2 : 1; // and 2 is over wide trousers
  return as;
}
