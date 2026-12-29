/* lamps.js — lamps that light what is round them.
 *
 * There are a couple of hundred lights in Khoni after dark, and a graphics card
 * asked to add up two hundred lights at every dot of the picture would do little
 * else. But no dot has more than a few of them near it, and which few does not
 * change: the lamps stand still. So the town is laid out in squares, and for each
 * is written down, once, which lamps reach it. A dot looks up its square and adds
 * up those (daylight.js puts the sum in every material there is).
 *
 * What moves is told every picture: the headlamps nearest to her, and the people,
 * who are in the way of the light and have a shadow on the far side from it. A
 * real shadow of each lamp would want the town drawn again for each; a person is
 * near enough to a post for the shadow of one to be worked out.
 */
import * as THREE from 'three';

const CELL = 5; // metres, along a square

/* What kinds there are: a street lamp has a lid, a globe has none, and a window
   throws its light outwards. The last is on while its glass is (townlook.js),
   and carries the number that goes by. */
export const LAMP = { street: 0, globe: 1, window: 2 };

export const lampPars = ({ each, folk, beams }) => /* glsl */`
#ifndef LAMPS
#define LAMPS
uniform highp sampler2D lampGrid;  // which lamps reach each square
uniform highp sampler2D lampList;  // where each is and how far it reaches; its colour and kind; which way it faces
uniform vec3 lampAt;    // the corner of the first square, and squares to a metre
uniform vec4 lampOn;    // the street's, what share of windows, how bright those are, and whether there is any at all
uniform vec4 lampFolk[ ${folk} ];  // x, z, the top of the head, how wide
uniform vec4 beamAt[ ${beams} ];   // x, y, z, how bright
uniform vec4 beamWay[ ${beams} ];  // which way
/* How much of a lamp gets past whoever is standing between it and here. */
float lampPast( vec3 at, vec3 to ) {
  float open = 1.0;
  float l2 = max( dot( to.xz, to.xz ), 1e-4 );
  for ( int i = 0; i < ${folk}; i ++ ) {
    vec4 f = lampFolk[ i ];
    vec2 q = f.xy - at.xz;
    float t = clamp( dot( q, to.xz ) / l2, 0.0, 1.0 );
    float off = length( q - to.xz * t );
    float soft = 0.05 + 0.05 * t * sqrt( l2 );
    float dark = 1.0 - smoothstep( f.w - soft, f.w + soft, off );
    dark *= 1.0 - smoothstep( f.z - 0.25, f.z + 0.05, at.y + to.y * t );
    // Nobody is in their own light; but the ground at their feet is.
    dark *= max( smoothstep( f.w * 1.5, f.w * 2.6, length( q ) ), 1.0 - smoothstep( 0.03, 0.16, at.y - f.z + 1.72 ) );
    open *= 1.0 - dark * 0.92;
  }
  return open;
}
#endif
`;

/** How much of the street's light there is in the air at a place, whichever way it
    is going: for rain in it, and mist. */
export const LAMP_WASH = /* glsl */`
vec3 lampWash( vec3 p ) {
  if ( lampOn.x <= 0.0 ) return vec3( 0.0 );
  ivec2 cell = ivec2( floor( ( p.xz - lampAt.xy ) * lampAt.z ) ); ivec2 size = textureSize( lampGrid, 0 );
  if ( cell.x < 0 || cell.y < 0 || cell.x >= size.x || cell.y >= size.y ) return vec3( 0.0 );
  vec4 four = texelFetch( lampGrid, cell, 0 ); vec3 sum = vec3( 0.0 );
  for ( int i = 0; i < 3; i ++ ) {
    int k = int( four[ i ] ) - 1; if ( k < 0 ) break;
    vec4 a = texelFetch( lampList, ivec2( k, 0 ), 0 ); vec4 b = texelFetch( lampList, ivec2( k, 1 ), 0 );
    if ( b.w > 1.5 ) continue;
    vec3 to = a.xyz - p; float d2 = dot( to, to ); float end = max( 0.0, 1.0 - d2 / ( a.w * a.w ) );
    sum += b.rgb * end * end / ( d2 + 1.2 ) * ( b.w < 0.5 ? smoothstep( -0.05, 0.4, to.y / sqrt( d2 + 0.01 ) ) : 1.0 );
  }
  return sum * lampOn.x;
}
`;

const one = /* glsl */`
      directLight.direction = normalize( ( viewMatrix * vec4( lampTo, 0.0 ) ).xyz );
      directLight.visible = true;
      lampRound += directLight.color * 0.045;
      #ifdef THROUGH
        reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3( 1.1, 1.1, 0.6 ) * 0.09;
      #endif
      /* A lamp is a hand or two across, and worked out as if it were a point: in a
         puddle that would be a pin with no end to how bright it is, and on a road that is
         only wet a white field with ragged edges, which jumps as she walks. It is as wide
         as it is, and there is an end to it. */
      #ifdef STANDARD
        lampShone = reflectedLight.directSpecular; lampDull = material.roughness; material.roughness = max( lampDull, 0.17 );
      #endif
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      #ifdef STANDARD
        material.roughness = lampDull; lampShone = reflectedLight.directSpecular - lampShone;
        reflectedLight.directSpecular -= lampShone * ( 1.0 - 1.0 / ( 1.0 + dot( lampShone, vec3( 0.2126, 0.7152, 0.0722 ) ) / 0.45 ) );
      #endif`;

/** Goes after the rest of what lights a dot. */
export const lampLight = ({ each, beams }) => /* glsl */`
#if defined( RE_Direct )
if ( lampOn.w > 0.0 ) {
  vec3 lampHere = geometryPosition * mat3( viewMatrix ) + cameraPosition;
  vec3 lampRound = vec3( 0.0 ); // what comes back off everything else that is lit
  vec3 lampShone; float lampDull;
  ivec2 lampCell = ivec2( floor( ( lampHere.xz - lampAt.xy ) * lampAt.z ) );
  ivec2 lampCells = textureSize( lampGrid, 0 );
  if ( lampCell.x >= 0 && lampCell.y >= 0 && lampCell.x < lampCells.x && lampCell.y < lampCells.y ) {
    vec4 four = texelFetch( lampGrid, lampCell, 0 );
    for ( int i = 0; i < ${each}; i ++ ) {
      int k = int( four[ i ] ) - 1;
      if ( k < 0 ) break;
      vec4 a = texelFetch( lampList, ivec2( k, 0 ), 0 );
      vec3 lampTo = a.xyz - lampHere;
      float d2 = dot( lampTo, lampTo );
      float end = d2 / ( a.w * a.w );
      if ( end >= 1.0 ) continue;
      vec4 b = texelFetch( lampList, ivec2( k, 1 ), 0 );
      float d = sqrt( d2 );
      end = 1.0 - end * end;
      float much = end * end / ( d2 + 0.6 );
      if ( b.w < 0.5 ) much *= lampOn.x * smoothstep( -0.05, 0.5, lampTo.y / d ); // a lid over it
      else if ( b.w < 1.5 ) much *= lampOn.x;
      else {
        vec3 way = texelFetch( lampList, ivec2( k, 2 ), 0 ).xyz;
        much *= lampOn.z * ( 1.0 - smoothstep( lampOn.y - 0.02, lampOn.y + 0.001, b.w - 2.0 ) ) * clamp( - dot( lampTo, way ) / d * 1.25, 0.0, 1.0 );
      }
      if ( much * max( b.r, b.g ) < 0.002 ) continue;
      directLight.color = b.rgb * much * lampPast( lampHere, lampTo );
      ${one}
    }
  }
  for ( int i = 0; i < ${beams}; i ++ ) {
    vec4 a = beamAt[ i ];
    if ( a.w <= 0.0 ) continue;
    vec3 lampTo = a.xyz - lampHere;
    float on = - dot( lampTo, beamWay[ i ].xyz );
    if ( on < 0.05 ) continue;
    if ( beamWay[ i ].w > 0.5 ) { // one round one, that is held in a hand
      float d2 = dot( lampTo, lampTo );
      float round = on / sqrt( d2 );
      float shed = a.w * ( 0.12 * smoothstep( 0.80, 0.92, round ) + smoothstep( 0.90, 0.985, round ) ) / ( d2 + 3.0 ) * ( 1.0 - smoothstep( 9.0, 22.0, on ) );
      if ( shed < 0.002 ) continue;
      directLight.color = vec3( 1.0, 0.94, 0.80 ) * shed * lampPast( lampHere, lampTo );
      ${one}
      continue;
    }
    // Two lamps, a hand's width of dark between them close to, dipped: a line
    // above which there is hardly any.
    float side = dot( lampTo.xz, vec2( beamWay[ i ].z, - beamWay[ i ].x ) );
    vec2 off = vec2( max( abs( side ) - 0.62, 0.0 ), - lampTo.y ) / on;
    float low = off.y + 0.012;
    float much = exp( - off.x * off.x * 7.0 ) * ( off.y > -0.012 ? exp( - low * low * 256.0 ) * 0.94 + 0.06 : exp( - low * low * 17.64 ) );
    much *= a.w / ( on * on * 0.55 + 3.0 ) * ( 1.0 - smoothstep( 20.0, 46.0, on ) );
    if ( much < 0.002 ) continue;
    directLight.color = vec3( 1.0, 0.92, 0.76 ) * much * lampPast( lampHere, lampTo );
    ${one}
  }
  #if defined( RE_IndirectDiffuse )
    irradiance += lampRound;
  #endif
}
#endif
`;

const shared = (v) => { v.clone = () => v; return v; };

/** The sum's own numbers, and what keeps them right. `each`: how many lamps a dot
    adds up; `folk`: how many people can be in the way; `beams`: how many cars'. */
export function buildLamps({ each = 4, folk = 6, beams = 2 } = {}) {
  const none = shared(new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType));
  none.needsUpdate = true;
  const far = () => new THREE.Vector4(1e6, 1e6, -10, 0.2);
  const uniforms = {
    lampGrid: { value: none },
    lampList: { value: none },
    lampAt: { value: shared(new THREE.Vector3(0, 0, 1 / CELL)) },
    lampOn: { value: shared(new THREE.Vector4(0, 0, 0, 0)) },
    lampFolk: { value: Array.from({ length: folk }, far) },
    beamAt: { value: Array.from({ length: beams }, () => new THREE.Vector4()) },
    beamWay: { value: Array.from({ length: beams }, () => new THREE.Vector4(0, 0, 1, 0)) },
  };
  /* Every material has its own copy of a uniform, and a texture cannot be handed
     over to all of them at once; but one picture can have another's in it. So
     there are only ever these two, as big as the biggest place needs. */
  const list = shared(new THREE.DataTexture(new Float32Array(MOST * 3 * 4), MOST, 3, THREE.RGBAFormat, THREE.FloatType));
  const grid = shared(new THREE.DataTexture(new Float32Array(WIDE * LONG * 4), WIDE, LONG, THREE.RGBAFormat, THREE.FloatType));
  uniforms.lampGrid.value = grid;
  uniforms.lampList.value = list;

  /** Works out, for a place, which of its lamps reach each square of it. */
  function plan(lamps) {
    if (lamps.length > MOST) console.warn(`lamps: ${lamps.length} is more than ${MOST}`);
    const all = lamps.slice(0, MOST);
    const min = [Infinity, Infinity]; const max = [-Infinity, -Infinity];
    for (const l of all) for (const [i, v] of [l.x, l.z].entries()) { min[i] = Math.min(min[i], v - l.reach); max[i] = Math.max(max[i], v + l.reach); }
    const need = [0, 1].map((i) => Math.ceil((max[i] - min[i]) / CELL) || 1);
    if (need[0] > WIDE || need[1] > LONG) console.warn(`lamps: ${need} squares are more than ${WIDE},${LONG}: the far end is dark`);
    const [w, h] = [Math.min(WIDE, need[0]), Math.min(LONG, need[1])];
    const cells = new Float32Array(WIDE * LONG * 4);
    let [full, most] = [0, 0];
    for (let j = 0; j < h; j += 1) {
      for (let i = 0; i < w; i += 1) {
        const [x, z] = [min[0] + (i + 0.5) * CELL, min[1] + (j + 0.5) * CELL];
        const near = [];
        all.forEach((l, k) => {
          const dx = Math.max(0, Math.abs(l.x - x) - CELL / 2); const dz = Math.max(0, Math.abs(l.z - z) - CELL / 2);
          const d2 = dx * dx + dz * dz;
          if (d2 >= l.reach * l.reach) return;
          // A window does not light what is behind it.
          if (l.way && (x - l.x) * l.way[0] + (z - l.z) * l.way[1] < -CELL * 0.71) return;
          const e = 1 - (d2 / (l.reach * l.reach)) ** 2;
          near.push([k + 1, (l.bright * e * e) / (d2 + l.y * l.y * 0.5 + 0.6)]);
        });
        near.sort((a, b) => b[1] - a[1]);
        most = Math.max(most, near.length);
        if (near.length > each) full += 1;
        near.slice(0, 4).forEach(([k], n) => { cells[(j * WIDE + i) * 4 + n] = k; });
      }
    }
    const rows = new Float32Array(MOST * 3 * 4);
    all.forEach((l, k) => {
      rows.set([l.x, l.y, l.z, l.reach], k * 4);
      rows.set([...l.hue.map((v) => v * l.bright), l.kind === LAMP.window ? 2 + l.goes : l.kind], (MOST + k) * 4);
      if (l.way) rows.set([l.way[0], l.down ?? -0.25, l.way[1], 0], (MOST * 2 + k) * 4);
    });
    return { cells, rows, at: min, count: all.length, squares: [w, h], wide: WIDE, need, full, most };
  }

  let using = null;
  /** The place she is in: what plan() gave for it, or null for none lit. */
  function use(place) {
    if (place === using) return;
    using = place;
    if (!place) return;
    grid.image.data.set(place.cells);
    list.image.data.set(place.rows);
    uniforms.lampAt.value.x = place.at[0];
    uniforms.lampAt.value.y = place.at[1];
    grid.needsUpdate = list.needsUpdate = true;
  }

  /** Each picture: how far on the street's lamps are, what share of windows are
      lit and how bright; who is about, nearest first, and whose headlamps. */
  function set({ street = 0, windows = 0, glow = 0, people = [], cars = [] }) {
    const on = using ? street : 0;
    const lit = using && street > 0 ? windows : 0;
    uniforms.lampOn.value.set(on, lit, glow, on > 0 || cars.length ? 1 : 0);
    uniforms.lampFolk.value.forEach((v, i) => {
      const p = people[i];
      if (p) v.set(p.x, p.z, p.y + p.high, p.wide ?? 0.2); else v.set(1e6, 1e6, -10, 0.2);
    });
    uniforms.beamAt.value.forEach((v, i) => {
      const c = cars[i];
      if (!c) { v.w = 0; return; }
      const [sx, sz] = [Math.sin(c.yaw), Math.cos(c.yaw)];
      v.set(c.x + sx * c.long, c.high ?? 0.68, c.z + sz * c.long, c.bright ?? 34);
      // How far a torch is pointed down; a car's two are level, and dipped by what they are.
      const down = c.down ?? 0; const flat = Math.cos(down);
      uniforms.beamWay.value[i].set(sx * flat, -Math.sin(down), sz * flat, down ? 1 : 0);
    });
  }

  return { uniforms, plan, use, set, spec: { each, folk, beams }, state: () => ({ on: uniforms.lampOn.value.toArray(), lamps: using?.count ?? 0, full: using?.full ?? 0, most: using?.most ?? 0, squares: using?.squares ?? [0, 0], need: using?.need ?? [0, 0], wide: [WIDE, LONG] }) };
}
const MOST = 512;
const [WIDE, LONG] = [144, 208]; // squares: 720 metres by 1,040

/** What a lamp of each sort is, by where it is and what it hangs from. */
export function lampOf({ x, z, y, r = 5, globe = false, side = false, home = false }) {
  if (home) return { x, y, z, kind: LAMP.globe, hue: [1, 0.66, 0.34], bright: 7, reach: 8 };
  if (globe) return { x, y: y + 0.18, z, kind: LAMP.globe, hue: [1, 0.76, 0.46], bright: 17, reach: 10 };
  // The main road has new ones; the side streets have what they have had for years.
  if (side) return { x, y, z, kind: LAMP.street, hue: [1, 0.62, 0.29], bright: 105, reach: 17 };
  return { x, y, z, kind: LAMP.street, hue: [1, 0.8, 0.55], bright: 120 * (r / 6.2), reach: 19 };
}
/** And a shop's window: `goes` is which of the town's windows it is. */
export function windowLamp({ x, z, y = 1.45, yaw, wide, goes }) {
  return { x: x + Math.sin(yaw) * 0.15, y, z: z + Math.cos(yaw) * 0.15, kind: LAMP.window, way: [Math.sin(yaw), Math.cos(yaw)], hue: [1, 0.62, 0.3], bright: 5.5 * Math.min(2, wide / 2.2), reach: 8, goes };
}
