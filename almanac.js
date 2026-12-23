'use strict';

/* almanac.js — where the sun, the moon and the stars are over Khoni.

   A plain script, loaded before script.js, because the page's own sky and the
   3D one both need it and only one of them is a module. Nothing in here knows
   about the game: it is given a time and says what is overhead.

   The sums are the short ones printed in the Astronomical Almanac for people
   who need the sun to a hundredth of a degree and the moon to a third of one.
   The sun is half a degree across, so nobody standing in a garden could tell.

   Everything handed back is in degrees. Azimuth is from north round by east,
   as a compass has it: 90 is east, 180 is south. */
const Almanac = (() => {
  const RAD = Math.PI / 180;
  const sin = (d) => Math.sin(d * RAD);
  const cos = (d) => Math.cos(d * RAD);
  const turn = (d) => ((d % 360) + 360) % 360;

  /** Khoni, by its park. */
  const KHONI = { lat: 42.323, lon: 42.42, utc: 4 };
  const DAY = 86_400_000;
  const J2000 = Date.UTC(2000, 0, 1, 12);
  /** Days since noon on the first of January 2000, which is what the sums count in. */
  const daysAt = (ms) => (ms - J2000) / DAY;

  /** The sun's place on the ecliptic. `mean` is where it would be if the year ran evenly. */
  function sunAt(d) {
    const g = 357.529 + 0.98560028 * d;
    const mean = 280.459 + 0.98564736 * d;
    return { lon: turn(mean + 1.915 * sin(g) + 0.02 * sin(2 * g)), mean: turn(mean) };
  }

  /** The moon's, with how far off the ecliptic it is. */
  function moonAt(d) {
    const t = d / 36525;
    return {
      lon: turn(218.32 + 481267.881 * t
        + 6.29 * sin(135 + 477198.87 * t) - 1.27 * sin(259.3 - 413335.36 * t)
        + 0.66 * sin(235.7 + 890534.22 * t) + 0.21 * sin(269.9 + 954397.74 * t)
        - 0.19 * sin(357.5 + 35999.05 * t) - 0.11 * sin(186.5 + 966404.03 * t)),
      lat: 5.13 * sin(93.3 + 483202.02 * t) + 0.28 * sin(228.2 + 960400.89 * t)
        - 0.28 * sin(318.3 + 6003.15 * t) - 0.17 * sin(217.6 - 407332.21 * t),
    };
  }

  /** From the ecliptic to right ascension and declination. */
  const TILT = 23.4365;
  function equatorial({ lon, lat = 0 }) {
    return {
      ra: turn(Math.atan2(sin(lon) * cos(TILT) - Math.tan(lat * RAD) * sin(TILT), cos(lon)) / RAD),
      dec: Math.asin(sin(lat) * cos(TILT) + cos(lat) * sin(TILT) * sin(lon)) / RAD,
    };
  }

  /** And to where that is in the sky, with the stars turned as far round as `sidereal`. */
  function overhead({ ra, dec }, sidereal) {
    const h = sidereal - ra;
    const alt = Math.asin(sin(KHONI.lat) * sin(dec) + cos(KHONI.lat) * cos(dec) * cos(h)) / RAD;
    const az = turn(180 + Math.atan2(sin(h), cos(h) * sin(KHONI.lat) - Math.tan(dec * RAD) * cos(KHONI.lat)) / RAD);
    return { alt, az };
  }

  /* The moon is near enough that standing on the ground and not at the middle
     of the earth lowers it by up to a degree. And air bends light upward near
     the horizon, which lifts both by about their own width as they rise and set. */
  const PARALLAX = 0.95;
  function refracted(alt) {
    const lift = (a) => 1.02 / Math.tan((a + 10.3 / (a + 5.11)) * RAD) / 60;
    // Nobody can see it once it is down; it is let go of over a few degrees.
    if (alt < -1) return alt + lift(-1) * Math.max(0, (alt + 4) / 3);
    return alt + lift(alt);
  }

  /**
   * What is over Khoni.
   *
   * `season` is the day the sun's height comes from, and `month` the day the
   * moon's age does, both in days since 2000; `hour` is the time on a clock
   * there. In life the first two are one and the same, and `now` below passes
   * them so. A farm whose year goes by in four weeks needs them apart: its
   * summer comes round in a fortnight, and its moon should not come round
   * thirteen times as fast as well.
   */
  function sky({ season, month = season, hour }) {
    const sun = sunAt(season);
    const place = equatorial(sun);
    /* The sun is due south at noon by a sundial, which in Khoni is some time
       after one: the clock there keeps the time of a meridian eighteen degrees
       further east. */
    const equation = ((sun.mean - place.ra + 540) % 360) - 180;
    const angle = (hour - KHONI.utc) * 15 - 180 + KHONI.lon + equation;
    const sidereal = turn(place.ra + angle);

    const moon = moonAt(month);
    const elongation = turn(moon.lon - sunAt(month).lon);
    const m = overhead(equatorial({ lon: sun.lon + elongation, lat: moon.lat }), sidereal);
    const s = overhead(place, sidereal);
    return {
      sun: { alt: refracted(s.alt), az: s.az },
      moon: {
        alt: refracted(m.alt - PARALLAX * cos(m.alt)),
        az: m.az,
        elongation, // 0 new, 90 first quarter, 180 full
        lit: (1 - cos(elongation) * cos(moon.lat)) / 2, // the share of its face
      },
      sidereal, // how far round the stars are
    };
  }

  /** What is over Khoni at a moment, given in milliseconds as a clock keeps them. */
  function now(ms) {
    const d = daysAt(ms);
    return sky({ season: d, hour: (((ms / 3_600_000 + KHONI.utc) % 24) + 24) % 24 });
  }

  /**
   * When the sun is at a height, on a day: [going up, coming down], in hours by
   * the clock there. Nothing at all on a day it never is.
   */
  function sunTimes(season, alt = -0.833) {
    const place = equatorial(sunAt(season));
    const c = (sin(alt) - sin(KHONI.lat) * sin(place.dec)) / (cos(KHONI.lat) * cos(place.dec));
    if (Math.abs(c) > 1) return null;
    const half = Math.acos(c) / RAD / 15;
    const equation = ((sunAt(season).mean - place.ra + 540) % 360) - 180;
    const noon = 12 + KHONI.utc - (KHONI.lon + equation) / 15;
    return [noon - half, noon + half];
  }

  /* How far into night it is, 0 to 1, for everything that dims or lights up.
     Broad day until the sun is ten degrees up; half way as it sets; and dark
     once it is fourteen below, which is an hour and a quarter after, near
     enough when the last of the light goes from a western sky. */
  const NIGHTFALL = [[10, 0], [4, 0.16], [0, 0.42], [-4, 0.62], [-8, 0.84], [-14, 1]];
  function night(sunAlt) {
    if (sunAlt >= NIGHTFALL[0][0]) return 0;
    for (let i = 1; i < NIGHTFALL.length; i += 1) {
      const [a, n] = NIGHTFALL[i];
      const [b, was] = NIGHTFALL[i - 1];
      if (sunAlt >= a) return n + ((sunAlt - a) / (b - a)) * (was - n);
    }
    return 1;
  }

  return { KHONI, daysAt, sky, now, sunTimes, night };
})();

if (typeof module !== 'undefined') module.exports = Almanac;
