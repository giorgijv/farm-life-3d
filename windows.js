/* windows.js — the rooms seen through the High Street's shop windows.
 *
 * Every shop's room is built at its real place, behind its own shopfront
 * (interiors.js), so the glass knows exactly what is on the other side of
 * it: a box, from the window to the back wall, the floor to the top of the
 * walls. What the glass cannot have is the room's draw calls. A room costs
 * about eighty and the street, seen from the pavement, twenty-five; six of
 * them drawn behind their windows would be the street several times over.
 *
 * So each room is photographed instead, off screen, from across the road
 * where the street's camera stands, and the glass looks the photograph up.
 * For each pixel of glass the shader follows the line of sight on through
 * the window into the room's box, finds the wall or the floor it meets
 * there, and asks the photograph what is at that point. The walls and the
 * floor are where they really are, so they move behind the glass the way a
 * room does as the camera goes past; what stands in the room is printed
 * onto them as the photograph saw it — exactly right from where it was
 * taken, and a little off from anywhere else.
 *
 * Two photographs a shop: the lamps off and the lamps on. Every light in a
 * room is a straight line in one number, lampsLit (interiors.js), so the
 * two mixed by that number are the room at any hour, not an approximation
 * of it.
 *
 * Except what stands right behind the glass. A window display printed on
 * the floor behind it slides across that floor as the camera moves, so a
 * room's display is left out of its photographs and given a pair of its
 * own, of the display alone on nothing, drawn on a plane in front of the
 * room: the line of sight meets the display first, and sees the room
 * through its gaps.
 *
 * Nothing here reaches into the scene. buildShopWindow takes a shopfront
 * and the room behind it and hands back the glass and the means to
 * photograph the room for it; scene.js decides when.
 */
import * as THREE from 'three';
import { ROOM, DISPLAY_LAYER } from './interiors.js';
import { FRONT } from './highstreet.js';

/* Where a room is photographed from, in its shop's frame: x along the
   frontage, +z out to the street, y up from the pavement. This is the
   street's own camera with her outside the door — 14 behind her and 5.8
   above her feet, her 0.7 out from the wall — which is the view of a
   shopfront the game gives most. */
export const VANTAGE = { x: 0, y: 5.8, z: 14.7 };

/* And where the camera stands when that spot cannot see the shop — across
   the road from the Restaurant it is behind the Pharmacy, and across it
   from the Pharmacy it is in among the blocks on the far side. This is the
   camera as it comes out of a shop, brought in to 7.5 from her at the
   door, which is the view of those two shopfronts a player has. */
export const VANTAGE_NEAR = { x: 0, y: 3.5, z: 7.8 };

/* The photograph's longer side, in texels, at most. */
export const PHOTO_SIZE = 512;

/* And at least, for a picture too small to need more. */
export const PHOTO_MIN = 128;

/* Photograph texels wanted per row of the picture, to have one texel for
   every pixel of the window seen largest. That is the Pharmacy's from its
   doorstep: 0.9 pixels to the texel of a 512 photograph, in a picture 647
   rows tall (ART_BIBLE section 57). The camera's field of view is fixed
   top to bottom, so how large a shopfront is on the screen goes with the
   picture's height, whatever its width — a phone held upright, its
   picture tall and narrow, shows it in as many pixels as a desktop
   picture of the same height. */
const TEXELS_PER_ROW = (512 * 0.9) / 647;

/* The photograph's longer side for a picture `rows` device pixels tall: a
   texel to the pixel, in steps of 64, no more than PHOTO_SIZE and no less
   than PHOTO_MIN. */
export function photoSizeFor(rows) {
  return Math.min(PHOTO_SIZE, Math.max(PHOTO_MIN, 64 * Math.ceil((TEXELS_PER_ROW * rows) / 64)));
}

/* The darkroom: the one multisampled target every photograph is taken in,
   and from which it is copied into the plain texture the glass reads.

   A render target smoothed at its edges holds, besides its picture, a
   buffer four samples deep for colour and another for depth, and keeps
   them for as long as it lives. Given to each photograph, they were
   seven-eighths of what the windows held on the GPU: 106 MB for the six
   shops on a desktop, of which the pictures themselves were 13.7
   (ART_BIBLE section 57). The photographs are taken one at a time, so one set of
   those buffers will do for all of them, and none at all between
   photographs: release() gives it back, and the next photograph makes it
   again. */
export function buildDarkroom() {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    colorSpace: THREE.SRGBColorSpace,
    samples: 4,
    generateMipmaps: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  target.texture.name = 'shop-window:darkroom';
  // Only the corner being drawn in is cleared.
  target.scissorTest = true;
  let held = false;
  /* The copy: a quad over the photograph, read texel for texel from the
     corner of the darkroom the picture was taken in. Read as light and
     written as light, both sides stored as sRGB, so the picture comes
     through unchanged — and the alpha with it, for a display's. */
  const copy = new THREE.ShaderMaterial({
    name: 'shop-window:copy',
    uniforms: { uFrom: { value: null }, uScale: { value: new THREE.Vector2(1, 1) } },
    vertexShader: /* glsl */ `
      uniform vec2 uScale;
      varying vec2 vUv;
      void main() {
        vUv = uv * uScale;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uFrom;
      varying vec2 vUv;
      void main() {
        gl_FragColor = texture2D(uFrom, vUv);
      }
    `,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  });
  copy.toneMapped = false;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copy);
  quad.frustumCulled = false;
  const copyScene = new THREE.Scene();
  copyScene.add(quad);
  const copyCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /* A target of the darkroom's kind, a texel in size, bound while shaders
     are compiled for it, without making the darkroom's own buffers to do
     it: see compile(). */
  const kind = new THREE.WebGLRenderTarget(1, 1, { colorSpace: THREE.SRGBColorSpace, depthBuffer: false });
  // The shaders and states the darkroom has drawn with (see warm).
  const warmed = new Set();
  return {
    /* The shaders a photograph of `scene` will be drawn with, compiled in
       the background, where the browser can do that
       (KHR_parallel_shader_compile): a promise that settles when they are
       ready, or null where it cannot, and they are sent to be compiled
       by shaderKeys(), in the first frame that warms the room, and
       finished a frame at a time by warm(). Compiled with a target of the
       darkroom's kind bound, because what a shader is compiled for
       includes where it draws — a picture on the screen is tone mapped
       and turned into sRGB by its shaders, a photograph is not — and
       compiled with nothing bound, every one of a room's shaders was
       compiled again by its first photograph (ART_BIBLE section 57). The
       copy's own shader with them. */
    compile(renderer, scene, camera) {
      if (!renderer.extensions.has('KHR_parallel_shader_compile')) return null;
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(kind);
      const pending = Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(copyScene, copyCamera)]);
      renderer.setRenderTarget(prev);
      return pending;
    },
    /* Every shader `scene` will be drawn with into the darkroom sent to be
       compiled — not waited for — and a key for each material: its shader
       and the state it is drawn in, which together are what a renderer
       has to make ready the first time it draws with them. */
    shaderKeys(renderer, scene, camera) {
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(kind);
      renderer.compile(scene, camera);
      renderer.compile(copyScene, copyCamera);
      renderer.setRenderTarget(prev);
      return (m) => {
        const program = renderer.properties.get(m).currentProgram;
        return [program ? program.id : m.uuid, m.side, m.transparent, m.blending, m.depthTest, m.depthWrite, m.colorWrite].join('/');
      };
    },
    // Whether the darkroom has drawn with this key since it was made, or since the context was lost.
    isWarm: (key) => warmed.has(key),
    forget() {
      warmed.clear();
    },
    /* Part of `scene` drawn into a corner of the darkroom a few pixels
       across: the things in it whose material is one of `materials`, the
       rest hidden for the draw and put back. What this buys is the first
       draw with each shader, which is where a renderer finishes it for
       the target it is drawing into — and on the software renderer, where
       a first photograph's shaders had been compiled ahead of it, that
       first draw was still a frame of 300 to 600 ms. A room drawn a shader
       at a time ahead of its photographs is that cost in pieces (ART_BIBLE
       section 57). `key` is theirs, from shaderKeys. */
    warm(renderer, scene, camera, materials, key) {
      const hidden = [];
      scene.traverse((o) => {
        if (!o.visible || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if (mats.some((m) => materials.has(m))) return;
        o.visible = false;
        hidden.push(o);
      });
      const prev = renderer.getRenderTarget();
      target.viewport.set(0, 0, Math.min(4, target.width), Math.min(4, target.height));
      target.scissor.copy(target.viewport);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(prev);
      for (const o of hidden) o.visible = true;
      warmed.add(key);
      held = true;
    },
    /* `scene` through `camera` into the plain target `into`, at its size. */
    develop(renderer, scene, camera, into) {
      const { width: w, height: h } = into;
      if (target.width < w || target.height < h) target.setSize(Math.max(target.width, w), Math.max(target.height, h));
      target.viewport.set(0, 0, w, h);
      target.scissor.set(0, 0, w, h);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      copy.uniforms.uFrom.value = target.texture;
      copy.uniforms.uScale.value.set(w / target.width, h / target.height);
      renderer.setRenderTarget(into);
      renderer.render(copyScene, copyCamera);
      held = true;
    },
    release() {
      if (!held) return;
      target.dispose();
      held = false;
    },
    report: () => ({
      held,
      size: [target.width, target.height],
      /* While held: colour and depth four samples deep, the picture they
         resolve to, and the depth three.js gives that picture too. */
      bytes: held ? target.width * target.height * (4 * 4 + 4 * 4 + 4 + 4) : 0,
    }),
    dispose() {
      target.dispose();
      kind.dispose();
      copy.dispose();
      quad.geometry.dispose();
    },
  };
}

/* How far the glass stands in front of the painted pane it covers. The
   painted pane stays where it was, as what the window shows until its
   room has been photographed. */
const PROUD = 0.005;

// The white between an awning's stripes (highstreet.js's paint).
const AWNING_WHITE = '#f6f4ee';

const vertexShader = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  attribute vec4 pane;
  varying vec3 vWorld;
  varying vec4 vPane;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vPane = pane;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform mat4 uToShop;   // world to the shop's frame
  uniform mat4 uPhoto;    // the shop's frame to the photograph's clip space
  uniform vec3 uBoxMin;   // the room: (left wall, floor, back wall)
  uniform vec3 uBoxMax;   //           (right wall, top of the walls, -)
  uniform float uFront;   // the inner face of the wall the glass is in
  uniform sampler2D uDark;
  uniform sampler2D uLamps;
  uniform mat4 uDisplayPhoto;  // the shop's frame to the display photograph's clip space
  uniform vec4 uDisplayPlane;  // the plane the display is drawn on: n.p = w
  uniform sampler2D uDisplayDark;
  uniform sampler2D uDisplayLamps;
  uniform float uHasDisplay;
  uniform float uLit;
  uniform float uShut;    // 1 when they have locked up and turned the lamps off
  uniform float uDay;     // 1 at noon, 0 at midnight
  uniform vec3 uSky;      // the sky, at the horizon
  uniform vec3 uGround;   // the pavement, lit as it is
  uniform vec3 uReveal;   // the shopfront's paint, for the sides of the opening
  uniform vec4 uAwning;   // its hinge height, drop, distance out at the hinge, reach
  uniform vec4 uAwningSpan; // left, right, its valance's depth, and 1 if it has one
  uniform vec3 uAwningColour;
  uniform int uMode;      // 0 as seen; 1 the room alone; 2 flat magenta; 3 the
                          // sides of the opening, the left red, the right green,
                          // the head and sill blue; 4 what the glass reflects
  varying vec3 vWorld;
  varying vec4 vPane;     // this pane: left, right, bottom, top, in the shop's frame

  vec3 photo(vec3 p) {
    vec4 c = uPhoto * vec4(p, 1.0);
    vec2 uv = clamp(c.xy / c.w * 0.5 + 0.5, 0.0, 1.0);
    return mix(texture2D(uDark, uv).rgb, texture2D(uLamps, uv).rgb, uLit);
  }

  /* What the glass reflects along r from p: the underside of the shop's
     own awning, where the reflection runs up into it — its sloping canvas,
     or the valance hanging from its lip — and otherwise the sky above the
     horizon and the pavement below it. */
  vec3 reflected(vec3 p, vec3 r) {
    if (uAwningSpan.w > 0.5) {
      vec3 under = uAwningColour * (0.1 + 0.3 * uDay);
      float slope = uAwning.y / uAwning.w;
      float den = r.y + slope * r.z;
      if (abs(den) > 1e-4) {
        float t = (uAwning.x + slope * uAwning.z - p.y - slope * p.z) / den;
        vec3 h = p + r * t;
        if (t > 0.0 && h.z >= uAwning.z && h.z <= uAwning.z + uAwning.w
          && h.x >= uAwningSpan.x && h.x <= uAwningSpan.y) return under;
      }
      if (r.z > 1e-4) {
        float lipZ = uAwning.z + uAwning.w;
        float lipY = uAwning.x - uAwning.y;
        vec3 h = p + r * ((lipZ - p.z) / r.z);
        if (h.y <= lipY && h.y >= lipY - uAwningSpan.z
          && h.x >= uAwningSpan.x && h.x <= uAwningSpan.y) return under;
      }
    }
    return r.y > 0.0 ? uSky : uGround;
  }

  void main() {
    if (uMode == 2) {
      gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0);
      return;
    }
    vec3 eye = (uToShop * vec4(cameraPosition, 1.0)).xyz;
    vec3 p = (uToShop * vec4(vWorld, 1.0)).xyz;
    vec3 d = normalize(p - eye);
    // Never a zero to divide by: a component that small meets its wall
    // so far off that one of the others is always nearer.
    d = mix(d, vec3(1e-5), vec3(lessThan(abs(d), vec3(1e-5))));
    // The wall each way the line of sight is heading, and how far to it.
    vec3 t = (mix(uBoxMin, uBoxMax, step(0.0, d)) - p) / d;
    float far = min(min(t.x, t.y), t.z);
    vec3 hit = p + d * far;
    vec3 col;
    if (d.y > 0.0 && t.y <= min(t.x, t.z)) {
      /* The ceiling, which a photograph taken from above the room has no
         picture of: the colour at the top of the back wall over the same
         spot, a shade darker. Only a camera below the head of the window
         looking up ever sees it. */
      col = photo(vec3(hit.x, uBoxMax.y - 0.04, uBoxMin.z)) * 0.72;
    } else {
      col = photo(hit);
    }

    /* The window display, in front of the room: where the line of sight
       meets the plane the display is drawn on, before the wall or floor
       behind it, the display's own photograph — on nothing, so its gaps
       are the room seen through them. Stored as light already weighted by
       how much of each texel is display, which is what lets its edges and
       its glass mix with the room behind correctly. */
    if (uHasDisplay > 0.5) {
      float facing = dot(uDisplayPlane.xyz, d);
      if (abs(facing) > 1e-5) {
        float at = (uDisplayPlane.w - dot(uDisplayPlane.xyz, p)) / facing;
        if (at > 0.0 && at < far) {
          vec4 c = uDisplayPhoto * vec4(p + d * at, 1.0);
          vec2 uv = c.xy / c.w * 0.5 + 0.5;
          if (all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)))) {
            vec4 shelf = mix(texture2D(uDisplayDark, uv), texture2D(uDisplayLamps, uv), uLit);
            col = shelf.rgb + (1.0 - shelf.a) * col;
          }
        }
      }
    }
    // Shut: what the street sends in through the glass, and no more.
    col *= 1.0 - uShut * (0.94 - 0.5 * uDay);
    if (uMode == 1) {
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
      return;
    }

    /* The sides of the opening. The glass is at the front of a wall the
       depth of the shopfront and the room's street wall together; a line
       of sight at a slant that leaves the pane's own rectangle before it
       is through that wall has met the reveal, not the room. Painted as
       the shopfront is, the head in its own shadow, the sill catching the
       sky, and a little of the room's light on all of them. */
    float through = (uFront - p.z) / d.z;
    float tx = ((d.x < 0.0 ? vPane.x : vPane.y) - p.x) / d.x;
    float ty = ((d.y < 0.0 ? vPane.z : vPane.w) - p.y) / d.y;
    float leaves = min(tx, ty);
    bool reveal = leaves < through;
    if (uMode == 3) {
      bool jamb = reveal && tx < ty;
      gl_FragColor = vec4(jamb && d.x < 0.0 ? 1.0 : 0.0, jamb && d.x > 0.0 ? 1.0 : 0.0, reveal && !jamb ? 1.0 : 0.0, 1.0);
      return;
    }
    if (reveal) {
      float face = tx < ty ? 0.8 : (d.y < 0.0 ? 1.0 : 0.45);
      col = uReveal * face * (0.08 + 0.6 * uDay) + col * 0.18;
    }

    /* The glass itself: a little of the light through it lost, and the
       street reflected in it — four parts in a hundred looking straight
       at it, more and more towards a glancing angle, which is Fresnel's
       law for glass by Schlick's sum. */
    float cosi = clamp(-d.z, 0.0, 1.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - cosi, 5.0);
    vec3 r = vec3(d.x, d.y, -d.z);
    if (uMode == 4) {
      gl_FragColor = vec4(reflected(p, r), 1.0);
      #include <colorspace_fragment>
      return;
    }
    col = col * (1.0 - fresnel) * 0.94 + reflected(p, r) * fresnel;

    gl_FragColor = vec4(col, 1.0);
    #include <fog_fragment>
    #include <colorspace_fragment>
  }
`;

// The shop's own frame to the world: turned by its yaw, at its frontage.
function shopMatrix(unit) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(unit.x, 0, unit.z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), unit.yaw),
    new THREE.Vector3(1, 1, 1),
  );
}

/* The glass: a quad over each painted pane, facing the street, in world
   space. Normals for the ambient occlusion pass, which draws every mesh
   with a material of its own that reads them. */
function glassGeometry(unit, panes) {
  const pos = [];
  const nrm = [];
  const rect = [];
  for (const p of panes) {
    const z = p.z + PROUD;
    const quad = [[p.x0, p.y0], [p.x1, p.y0], [p.x1, p.y1], [p.x0, p.y0], [p.x1, p.y1], [p.x0, p.y1]];
    for (const [x, y] of quad) {
      pos.push(x, y, z);
      nrm.push(0, 0, 1);
      // Every corner carries its pane's rectangle, for the reveal.
      rect.push(p.x0, p.x1, p.y0, p.y1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('pane', new THREE.Float32BufferAttribute(rect, 4));
  g.applyMatrix4(shopMatrix(unit));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/* The camera a photograph is taken with: at the vantage, looking at the
   middle of what it is of, and its frustum drawn in tight round that — the
   corners given, in the shop's frame — so that every texel of the
   photograph is of it. */
function photoCamera(unit, corners, vantage) {
  const toWorld = shopMatrix(unit);
  const cam = new THREE.PerspectiveCamera();
  const mid = corners.reduce((a, c) => a.add(c), new THREE.Vector3()).multiplyScalar(1 / corners.length);
  cam.position.set(vantage.x, vantage.y, vantage.z).applyMatrix4(toWorld);
  cam.lookAt(mid.applyMatrix4(toWorld));
  cam.updateMatrixWorld();
  const view = corners.map((c) => c.clone().applyMatrix4(toWorld).applyMatrix4(cam.matrixWorldInverse));
  const near = Math.min(...view.map((v) => -v.z)) * 0.9;
  const far = Math.max(...view.map((v) => -v.z)) * 1.1;
  const xs = view.map((v) => (v.x * near) / -v.z);
  const ys = view.map((v) => (v.y * near) / -v.z);
  const [l, r, b, t] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  cam.near = near;
  cam.far = far;
  cam.projectionMatrix.makePerspective(l, r, t, b, near, far);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const toPhoto = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(toWorld);
  return { cam, toPhoto, aspect: (r - l) / (t - b), span: r - l };
}

// The eight corners of a box in the shop's frame.
const cornersOf = ([x0, y0, z0], [x1, y1, z1]) => {
  const out = [];
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) out.push(new THREE.Vector3(x, y, z));
  return out;
};

/* The plane a window display is drawn on, given the display's extent:
   n.p = w in the shop's frame, the same across the width of the window.
   Through its front at the bottom and its back at the top: the slope a
   display stepped up away from the glass presents to the street, and
   nearly upright for one that is tall and shallow. Measured against an
   upright plane through the display's middle, and against one fitted to
   the faces the photograph sees, this did as well or better on both
   displays that have one (ART_BIBLE section 55). */
function displayPlane({ min, max }) {
  const dy = max[1] - min[1];
  const dz = min[2] - max[2];
  const n = new THREE.Vector3(0, -dz, dy).normalize();
  return new THREE.Vector4(n.x, n.y, n.z, n.y * min[1] + n.z * max[2]);
}

/**
 * The glass for one shop, and its photographs.
 *   unit:  the shopfront, { id, x, z, yaw }
 *   panes: its glass, from highstreet.js's shopGlass
 *   room:  the room behind it, { minX, maxX, back } in the shop's frame
 *   size:  the photograph's longer side, or a function giving it, asked
 *          when the first photograph is taken
 */
export function buildShopWindow({ unit, panes, room, vantage = VANTAGE, size = PHOTO_SIZE }) {
  const shot = photoCamera(unit, cornersOf([room.minX, 0, room.back], [room.maxX, ROOM.height, 0.16]), vantage);
  // The photograph's size, longer side `size`, and texels to the unit across.
  const sized = (aspect, long) => (aspect >= 1
    ? [long, Math.max(32, Math.round(long / aspect))]
    : [Math.max(32, Math.round(long * aspect)), long]);
  let long = 0;
  let width = 0;
  let height = 0;
  /* Eight bits a channel stored as sRGB, and mipmapped; taken in the
     darkroom, smoothed at the edges there, and kept here without the
     darkroom's buffers. sRGB because the photograph holds the room's light
     as it is, before it is turned into a picture, and eight bits of that
     light stored straight band in the dark corners of a room at night;
     sRGB spends its steps where the eye sees them, and is turned back into
     light by the GPU when the glass reads it, before the two photographs
     are mixed — so the mix is still a mix of light. Mipmapped because a
     window seen from the far end of the street is a few dozen pixels of a
     photograph five hundred across, which without them sparkles as the
     camera moves. */
  const target = (which, w, h) => {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      colorSpace: THREE.SRGBColorSpace,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    });
    rt.texture.name = `shop-window:${unit.id}:${which}`;
    return rt;
  };
  /* Made when the first photograph is taken, at the size the picture then
     wants, and kept at that size. */
  let photos = null;
  const taken = { dark: false, lamps: false };
  /* The window display, if the room has one, has a pair of photographs
     of its own, of the display alone on a clear background, taken with
     the room's. Made the first time the room is photographed, which is
     when the display's extent is known. */
  let display = null;

  const material = new THREE.ShaderMaterial({
    name: `shop-window:${unit.id}`,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uToShop: { value: new THREE.Matrix4() },
      uPhoto: { value: new THREE.Matrix4() },
      uBoxMin: { value: new THREE.Vector3() },
      uBoxMax: { value: new THREE.Vector3() },
      uFront: { value: -ROOM.wall },
      uDark: { value: null },
      uLamps: { value: null },
      uDisplayPhoto: { value: new THREE.Matrix4() },
      uDisplayPlane: { value: new THREE.Vector4() },
      uDisplayDark: { value: null },
      uDisplayLamps: { value: null },
      uHasDisplay: { value: 0 },
      uLit: { value: 0 },
      uShut: { value: 0 },
      uDay: { value: 1 },
      uSky: { value: new THREE.Color() },
      uGround: { value: new THREE.Color() },
      uReveal: { value: new THREE.Color() },
      uAwning: { value: new THREE.Vector4() },
      uAwningSpan: { value: new THREE.Vector4() },
      uAwningColour: { value: new THREE.Color() },
      uMode: { value: 0 },
    }]),
    vertexShader,
    fragmentShader,
    fog: true,
  });
  material.toneMapped = false;
  const u = material.uniforms;
  u.uToShop.value.copy(shopMatrix(unit)).invert();
  u.uPhoto.value.copy(shot.toPhoto);
  u.uBoxMin.value.set(room.minX, 0, room.back);
  u.uBoxMax.value.set(room.maxX, ROOM.height, 1);
  /* The shopfront around the glass: its paint, for the reveal, and its
     awning, whose underside is what the top of the window reflects to a
     camera low enough to see it — the stripes and the white between them,
     taken together. */
  u.uReveal.value.set(unit.colours.paint);
  if (unit.awning !== false) {
    const A = FRONT.awning;
    const half = (unit.width - 2 * FRONT.pilaster - 0.06) / 2;
    u.uAwning.value.set(A.hinge, A.drop, A.wall, A.reach);
    u.uAwningSpan.value.set(-half, half, A.valance, 1);
    u.uAwningColour.value.set(unit.colours.stripe).lerp(new THREE.Color(AWNING_WHITE), 0.5);
  }

  const mesh = new THREE.Mesh(glassGeometry(unit, panes), material);
  mesh.name = `shop-window:${unit.id}`;
  // Shown once its photographs are in; the painted window until then.
  mesh.visible = false;

  // The room's pair of photographs, at the size asked for now.
  function setUpPhotos() {
    long = typeof size === 'function' ? size() : size;
    [width, height] = sized(shot.aspect, long);
    photos = { dark: target('dark', width, height), lamps: target('lamps', width, height) };
    u.uDark.value = photos.dark.texture;
    u.uLamps.value = photos.lamps.texture;
  }

  /* The display's camera, plane and pair of photographs, sized so a texel
     covers the same ground as one of the room's. */
  function setUpDisplay(extent) {
    const pad = 0.03;
    const min = extent.min.map((v) => v - pad);
    const max = extent.max.map((v) => v + pad);
    const cam = photoCamera(unit, cornersOf(min, max), vantage);
    cam.cam.layers.set(DISPLAY_LAYER);
    const [w, h] = sized(cam.aspect, Math.min(long, Math.round(long * (cam.span / shot.span) * (shot.cam.near / cam.cam.near))));
    display = {
      shot: cam,
      size: [w, h],
      extent: { min, max },
      plane: displayPlane({ min, max }),
      photos: { dark: target('display-dark', w, h), lamps: target('display-lamps', w, h) },
    };
    u.uDisplayPhoto.value.copy(cam.toPhoto);
    u.uDisplayPlane.value.copy(display.plane);
    u.uDisplayDark.value = display.photos.dark.texture;
    u.uDisplayLamps.value = display.photos.lamps.texture;
    u.uHasDisplay.value = 1;
  }

  /* What the photographs draw, a batch for each frame that warms the room
     ahead of them, and how many of the batches have been drawn. The
     camera sees the window display's layer as well as the room's, so that
     one pass warms both photographs. */
  let batches = null;
  let warmed = 0;
  /* How many shaders were compiled warming the room, and how many by its
     photographs, which once it is warmed should be none. */
  const compiled = { warming: 0, photographs: 0 };
  const shaderCount = (renderer) => renderer.info.programs?.length ?? 0;
  const warmCamera = shot.cam.clone();
  warmCamera.layers.enable(DISPLAY_LAYER);
  /* The room as its photographs have it: the street wall gone, and the
     lamps lit, which is when the most is to be seen (a candle's flame is
     only there after dark). */
  const asPhotographed = (built) => {
    built.forPhoto(true);
    built.update(1, 0);
  };

  const ready = () => taken.dark && taken.lamps;
  const takeAgain = () => { taken.dark = false; taken.lamps = false; };
  let ms = 0;
  let shots = 0;
  /* Being taken again, with the last pair still showing: a window whose
     room has changed keeps the room it had until the new photographs are
     all in, rather than going back to paint for the frames between. */
  let stale = false;
  const clear = new THREE.Color();

  return {
    id: unit.id,
    mesh,
    material,
    camera: shot.cam,
    ready,
    /* Which photograph is still to take, or null. */
    next: () => (!taken.dark ? 'dark' : !taken.lamps ? 'lamps' : null),
    /* The next few of the room's materials drawn in the darkroom, ahead of
       its photographs (buildDarkroom's warm). Returns how many batches are
       still to draw after this one. */
    warm(renderer, built, darkroom) {
      asPhotographed(built);
      const before = shaderCount(renderer);
      if (!batches) {
        /* The first time: every shader the photographs want sent to be
           compiled, and the room's materials put together by the shader
           and the state they will be drawn with, leaving out what the
           darkroom has drawn with already, for another room. */
        const keyOf = darkroom.shaderKeys(renderer, built.scene, warmCamera);
        const groups = new Map();
        built.scene.traverse((o) => {
          if (!o.visible || !o.material || !o.layers.test(warmCamera.layers)) return;
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            const key = keyOf(m);
            if (darkroom.isWarm(key)) continue;
            if (!groups.has(key)) groups.set(key, new Set());
            groups.get(key).add(m);
          }
        });
        batches = [...groups].map(([key, materials]) => ({ key, materials }));
      } else if (warmed < batches.length) {
        const { key, materials } = batches[warmed];
        darkroom.warm(renderer, built.scene, warmCamera, materials, key);
        warmed += 1;
      }
      compiled.warming += shaderCount(renderer) - before;
      built.forPhoto(false);
      return batches.length - warmed;
    },
    /* Takes one of the room's two photographs — 'dark', with its lamps
       off, or 'lamps' — of the room built for this shop, without its
       window display, in the darkroom given; and, in the same frame and
       the same light, the display alone on nothing, which costs only the
       display's own draw. The room's lamps are left as the photograph had
       them; whoever next draws the room sets them again. */
    photograph(renderer, built, which, darkroom) {
      const t0 = performance.now();
      const shadersBefore = shaderCount(renderer);
      if (!photos) setUpPhotos();
      if (!display && built.display) setUpDisplay(built.display);
      const prev = renderer.getRenderTarget();
      built.forPhoto(true);
      built.update(which === 'lamps' ? 1 : 0, 0);
      darkroom.develop(renderer, built.scene, shot.cam, photos[which]);
      if (display) {
        /* On a clear background: the room's own colour taken away, and
           only the display's layer in the camera, so what is not display
           is nothing at all and the glass sees the room through it. */
        const background = built.scene.background;
        const alpha = renderer.getClearAlpha();
        renderer.getClearColor(clear);
        built.scene.background = null;
        renderer.setClearColor(0x000000, 0);
        darkroom.develop(renderer, built.scene, display.shot.cam, display.photos[which]);
        built.scene.background = background;
        renderer.setClearColor(clear, alpha);
      }
      renderer.setRenderTarget(prev);
      built.forPhoto(false);
      taken[which] = true;
      shots += 1;
      compiled.photographs += shaderCount(renderer) - shadersBefore;
      ms += performance.now() - t0;
      if (ready()) stale = false;
      mesh.visible = ready() || stale;
    },
    /* All its photographs to be taken again, the old ones shown meanwhile. */
    retake() {
      if (ready()) stale = true;
      takeAgain();
    },
    /* All its photographs gone — a lost context takes everything a render
       target held, and every shader with it — so the painted window shows
       until the room is warmed and photographed again. */
    forget() {
      takeAgain();
      batches = null;
      warmed = 0;
      stale = false;
      mesh.visible = false;
    },
    /* How far on its lamps are, if it is open. */
    setLit(lit, open = true) {
      u.uLit.value = open ? lit : 0;
      u.uShut.value = open ? 0 : 1;
    },
    /* The street as the glass reflects it: the sky's colour, the pavement's
       as it is lit, and how far into the day it is. */
    setStreet({ sky, ground, day }) {
      u.uSky.value.copy(sky);
      u.uGround.value.copy(ground);
      u.uDay.value = day;
    },
    setMode(mode) {
      u.uMode.value = mode;
    },
    report: () => ({
      id: unit.id,
      ready: ready(),
      taken: { ...taken },
      // Until the first photograph is taken, no size and nothing held.
      size: photos ? [width, height] : null,
      vantage: { ...vantage },
      box: { minX: room.minX, maxX: room.maxX, back: room.back, height: ROOM.height },
      display: display && {
        size: display.size,
        extent: display.extent,
        plane: display.plane.toArray(),
      },
      panes: panes.length,
      // Where the glass is, in the world.
      bounds: {
        min: mesh.geometry.boundingBox.min.toArray(),
        max: mesh.geometry.boundingBox.max.toArray(),
      },
      ms: Math.round(ms),
      // How many times the room has been photographed, all told.
      shots,
      // Of the batches of its materials warmed ahead of the photographs, how many have been drawn.
      warmed: batches ? [warmed, batches.length] : null,
      compiled: { ...compiled },
      /* Every photograph and its mipmaps, which add a third: all a window
         holds on the GPU, the darkroom's buffers being the darkroom's. */
      bytes: Math.round(((width * height) + (display ? display.size[0] * display.size[1] : 0)) * 4 * 2 * (4 / 3)),
    }),
    dispose() {
      for (const rt of [...(photos ? [photos.dark, photos.lamps] : []), ...(display ? [display.photos.dark, display.photos.lamps] : [])]) rt.dispose();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
