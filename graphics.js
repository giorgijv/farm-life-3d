/* graphics.js — how much picture this machine is asked for.
 *
 * Four levels. `simple` is for a machine with no graphics card, and is what
 * the game drew before the graphics plan (docs/GRAPHICS_PLAN.md). The other
 * three are one renderer at three sizes: the same light, the same surfaces,
 * more or less of them.
 *
 * The machine picks, and a player may pick instead. That choice is about the
 * machine and not about the farm, so it is kept apart from the save: a farm
 * carried to another phone does not bring a desktop's choice with it. It is
 * made on the Market tab: see setPicture in script.js.
 */

export const LEVELS = ['simple', 'medium', 'high', 'ultra'];
const KEPT = 'farmLife3dGraphics';

/* What each is made of.
   `ratio`: at most this many of the screen's own dots to each of the page's.
   `dots`: at most this many drawn, in millions, however big it is shown.
   `samples`: how many times each dot's edges are looked at.
   `near`, `far`: how many dots across the two shadow pictures are.
   `taps`: how many places in one of them a dot's shadow is read from.
   `contact`: whether a shadow is sharp at the foot and soft at the far end.
   `corners`: how finely the dark in corners is worked out, 0 for not at all.
   `shafts`: in how many places along the way to a thing the air is looked at.
   `mirror`: how many steps up from a puddle to what is seen in it.
   `focus`: how many places a dot that is out of focus is made up from.
   `glow`: how many sizes of glow there are round what is bright.
   `sight`: how far one can see, in metres.
   `sheets`: what everything is made of (surfaces.js): dots across a sheet, and
   how far off square it can be seen and still be sharp.
   `lamps`: after dark, how many a dot adds up, how many people can stand in
   their light, and how many cars have headlamps that light anything.
   `clouds`: how big the picture of the sky is, how many steps through a cloud,
   how many of those towards the sun, and over how many pictures it is spread.
   `hills`: how finely the mountains are looked at, the once.
   `rain`: how many drops there are to be seen, how many land, and how finely
   what is under a roof is told from what is not.
   `people`: how big the sheets are that their skin and clothes are on, and how
   far off square those can be seen (bodies.js). */
const SPECS = {
  medium: { ratio: 2, dots: 0.9, samples: 4, near: 1536, far: 1024, taps: 5, contact: false, corners: 1, shafts: 8, mirror: 14, focus: 5, glow: 4, sight: 150, sheets: { size: 256, lean: 4 }, lamps: { each: 3, folk: 4, beams: 2 }, clouds: { wide: 1024, high: 256, steps: 26, light: 4, strips: 64 }, hills: { wide: 2048, high: 160, steps: 64 }, rain: { drops: 2600, splashes: 260, roofs: 1024 }, people: { size: 1024, lean: 4 }, plants: { near: 14, sprigs: 256, lean: 4, turf: { map: 1024, far: 26, near: 6, thick: 34 } } },
  high: { ratio: 2, dots: 2.3, samples: 4, near: 2048, far: 2048, taps: 8, contact: true, corners: 2, shafts: 12, mirror: 20, focus: 11, glow: 5, sight: 210, sheets: { size: 512, lean: 8 }, lamps: { each: 4, folk: 8, beams: 3 }, clouds: { wide: 2048, high: 384, steps: 36, light: 5, strips: 64 }, hills: { wide: 4096, high: 224, steps: 96 }, rain: { drops: 5200, splashes: 500, roofs: 1536 }, people: { size: 2048, lean: 8 }, plants: { near: 26, sprigs: 384, lean: 8, turf: { map: 1536, far: 40, near: 9, thick: 44 } } },
  ultra: { ratio: 3, dots: 8, samples: 8, near: 4096, far: 2048, taps: 14, contact: true, corners: 3, shafts: 20, mirror: 28, focus: 22, glow: 6, sight: 300, sheets: { size: 1024, lean: 16 }, lamps: { each: 4, folk: 12, beams: 4 }, clouds: { wide: 3072, high: 640, steps: 48, light: 6, strips: 64 }, hills: { wide: 6144, high: 320, steps: 140 }, rain: { drops: 9000, splashes: 900, roofs: 2048 }, people: { size: 2048, lean: 16 }, plants: { near: 48, sprigs: 512, lean: 16, turf: { map: 2048, far: 60, near: 14, thick: 60 } } },
};

/** What is wanted: a level, or 'auto'. An address with ?graphics= in it wins. */
export function wanted() {
  const asked = new URLSearchParams(window.location.search).get('graphics');
  if (LEVELS.includes(asked)) return asked;
  try {
    const kept = window.localStorage.getItem(KEPT);
    if (LEVELS.includes(kept)) return kept;
  } catch { /* no storage, no choice */ }
  return 'auto';
}

/* A machine that could not keep up with the level it was given, drawn as
   small as that goes, is given the next one down when the page next starts.
   For a week: it may have been the heat, or something else it was doing. */
const TIRED = 'farmLife3dGraphicsTired2'; // the first was written by a clock that was wrong (isDue, in pace.js)
const WEEK = 7 * 24 * 3600 * 1000;
export function tooMuch(level) {
  const next = LEVELS[LEVELS.indexOf(level) - 1];
  if (!next) return;
  try { window.localStorage.setItem(TIRED, JSON.stringify({ level: next, at: Date.now() })); } catch { /* then it will find out again */ }
}
function tired() {
  try {
    const { level, at } = JSON.parse(window.localStorage.getItem(TIRED) ?? '{}');
    if (LEVELS.includes(level) && Date.now() - at < WEEK && at <= Date.now()) return level;
  } catch { /* nothing kept, or nothing that can be read */ }
  return null;
}

/* What the machine has to draw with, asked of a canvas that is thrown away:
   the game's own has to be made knowing the answer. */
export function machine() {
  const none = { card: '', software: true, floats: false };
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (!gl) return none;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const card = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    const floats = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { card, software: /swiftshader|llvmpipe|softwarerasterizer|software/i.test(card), floats };
  } catch {
    return { ...none, software: false }; // It will not say: assume it has one, and measure.
  }
}

/* Who the people are does not go with the level. A phone that was given the
   simplest picture because it could not keep up with a better one had people
   with heads like boxes in it, and it can draw a real one as well as any other:
   it is the light, the shadows and the air that it could not do. So there are real
   people wherever there is a card, and the old figures (folk.js) are for a machine
   that has none. An address with ?people=real or ?people=plain in it wins.
   There is no sky about them there to light a face from in front, and so they are
   `light` times as bright as they would be. And they are drawn `straight` on to
   the page, where whatever is half there lets the page show through it. */
const SIMPLY = { size: 1024, lean: 2, light: 1.3, straight: true, near: [3.5, 9] };
export function peopleFor(level, m) {
  const asked = new URLSearchParams(window.location.search).get('people');
  if (SPECS[level]) return SPECS[level].people;
  return asked === 'real' || (asked !== 'plain' && !m.software) ? SIMPLY : null;
}

/** The level this machine gets, and what that is made of (null for simple). */
export function choose(m = machine(), ask = wanted()) {
  let level = ask;
  if (ask === 'auto') {
    const small = window.matchMedia?.('(pointer: coarse)').matches || (navigator.deviceMemory ?? 8) <= 4;
    level = m.software ? 'simple' : small ? 'medium' : 'high';
    const most = tired();
    if (most && LEVELS.indexOf(most) < LEVELS.indexOf(level)) level = most;
  }
  // Light brighter than white has to be kept somewhere that can hold it.
  if (level !== 'simple' && !m.floats) level = 'simple';
  return { level, asked: ask, card: m.card, software: m.software, spec: SPECS[level] ?? null, people: peopleFor(level, m) };
}
