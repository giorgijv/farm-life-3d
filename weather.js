/* weather.js — what the sky is up to over Khoni, on any day at any hour.
 *
 * It rains there more than almost anywhere else in Georgia: some days in three. A
 * shower comes up, does what it came to do, and goes over, and the street is wet
 * for a couple of hours after. None of this touches the rules of the farm: no crop
 * grows faster for it, and what flattens them is still the hurricane, which is
 * script.js's.
 *
 * Which days, and when, comes out of the day's own number and nothing else, so the
 * same day has the same weather however often it is come back to, and nothing has to
 * be written down in the save.
 */

const fract = (v) => v - Math.floor(v);
/** The same number every time for the same two. */
const chance = (day, k) => fract(Math.sin(day * 127.1 + k * 311.7 + 4.2) * 43758.5453);
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// How likely rain is on a day, and how hard. Winters there are wet, and summers are not dry.
const RAINY = { spring: 0.36, summer: 0.27, autumn: 0.4, winter: 0.42 };

/** The showers of a day, as [from, to, how hard], in hours. A game begins with
    three fine days: nobody's first sight of the place should be of rain. */
export function showers(day, season) {
  if (day <= 3 || chance(day, 1) > (RAINY[season] ?? 0.33)) return [];
  const n = chance(day, 2) > 0.55 ? 2 : 1;
  return Array.from({ length: n }, (_, i) => {
    const from = n === 1 ? 3 + chance(day, 3) * 15 : [2, 13][i] + chance(day, 4 + i) * 6;
    return [from, Math.min(24, from + 1.6 + chance(day, 6 + i) * 3.6), 0.35 + 0.65 * chance(day, 8 + i)];
  });
}

const DRIES = 2.4; // hours, near enough

/** What it is like: `cover` of the sky, `rain` (or snow) coming down, how `wet` what
    it has come down on is, and `mist` lying low, each 0 to 1. `storm` is how near a
    hurricane is, which has its own way whatever the day had in mind; `before`, what
    season it was yesterday. */
export function weather({ day, hour, season, before = season, storm = 0 }) {
  let rain = 0; let grey = 0; let wet = 0;
  // Yesterday's too: an evening's rain is still on the road at midnight.
  for (const back of [0, 1]) {
    for (const [from, to, hard] of showers(day - back, back ? before : season)) {
      const h = hour + back * 24;
      grey = Math.max(grey, smooth(from - 1.6, from - 0.1, h) * (1 - smooth(to - 0.1, to + 1.8, h)));
      const now = smooth(from, from + 0.6, h) * (1 - smooth(to - 0.5, to, h)) * hard;
      rain = Math.max(rain, now);
      if (h > from) wet = Math.max(wet, h < to ? smooth(from, from + 0.7, h) : Math.exp(-(h - to) / DRIES));
    }
  }
  /* Fair weather is not no clouds: some days have more than others, and one goes
     over into the next, from noon to noon. */
  const noon = Math.floor((hour - 12) / 24);
  const past = smooth(0, 1, (hour - 12) / 24 - noon);
  const fair = 0.16 + 0.44 * (chance(day + noon, 12) * (1 - past) + chance(day + noon + 1, 12) * past);
  /* On a still morning when the air is damp there is mist on the ground until the
     sun has been up an hour or two. */
  const damp = season === 'summer' ? 0.25 : 0.75;
  const early = smooth(3, 5.5, hour) * (1 - smooth(7.2, 9.6, hour));
  const mist = early * (day > 3 && chance(day, 14) < damp ? 0.35 + 0.65 * chance(day, 15) : 0.12) * (1 - rain);
  const blown = Math.min(1, storm);
  return {
    cover: Math.max(fair + (1 - fair) * grey, blown > 0 ? Math.min(1, 0.45 + blown * 0.9) : 0),
    rain: Math.max(rain, blown > 0.02 ? Math.min(1, blown * 1.4) : 0),
    wet: Math.max(wet < 0.03 ? 0 : wet, Math.min(1, blown * 2)),
    grey: Math.max(grey, blown),
    mist,
    snow: season === 'winter',
  };
}
