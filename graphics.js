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
   `glow`: how many sizes of glow there are round what is bright.
   `sight`: how far one can see, in metres.
   `sheets`: what everything is made of (surfaces.js): dots across a sheet, and
   how far off square it can be seen and still be sharp. */
const SPECS = {
  medium: { ratio: 2, dots: 0.9, samples: 4, near: 1536, far: 1024, taps: 5, contact: false, corners: 1, glow: 4, sight: 150, sheets: { size: 256, lean: 4 }, plants: { near: 14, sprigs: 256, lean: 4, turf: { map: 1024, far: 26, near: 6, thick: 34 } } },
  high: { ratio: 2, dots: 2.3, samples: 4, near: 2048, far: 2048, taps: 8, contact: true, corners: 2, glow: 5, sight: 210, sheets: { size: 512, lean: 8 }, plants: { near: 26, sprigs: 384, lean: 8, turf: { map: 1536, far: 40, near: 9, thick: 44 } } },
  ultra: { ratio: 3, dots: 8, samples: 8, near: 4096, far: 2048, taps: 14, contact: true, corners: 3, glow: 6, sight: 300, sheets: { size: 1024, lean: 16 }, plants: { near: 48, sprigs: 512, lean: 16, turf: { map: 2048, far: 60, near: 14, thick: 60 } } },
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
const TIRED = 'farmLife3dGraphicsTired';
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
  return { level, asked: ask, card: m.card, software: m.software, spec: SPECS[level] ?? null };
}
