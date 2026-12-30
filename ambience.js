'use strict';

/* ambience.js — what there is to hear, and when.

   Nothing here is a recording. Each is a handful of notes made as it is
   needed, like everything else the game plays, and most of the work is in
   knowing when: a cock before the sun is up, crickets on a warm night, a bell
   at nine and at five.

   A plain script, loaded before script.js, which tells it what time it is and
   where she is and lends it the loudspeaker. */
const Ambience = (() => {
  const between = ([a, b]) => a + (b - a) * Math.random();

  /* When each is heard, as [seconds at least, seconds at most] between one and
     the next, and how loud. `rising` is whether the sun is on its way up. */
  function voices({ sunAlt, rising, hour, season, rain = 0, place = 'farm', trees = false }) {
    const out = {};
    const dark = sunAlt < -6;
    const dry = rain < 0.35;
    const warm = season === 'summer' || season === 'autumn';
    // The cock starts before there is anything to see, and carries on a while.
    if (rising && sunAlt > -12 && sunAlt < 8) out.cock = { every: [5, 13], level: 1 };
    else if (sunAlt >= 8 && hour < 13) out.cock = { every: [35, 90], level: 0.45 };
    if (dry && !dark) {
      if (season === 'winter') out.bird = { every: [22, 60], level: 0.5 };
      else out.bird = rising && sunAlt < 25 ? { every: [2, 6], level: 1 } : { every: [8, 22], level: 0.7 };
      if (trees && season !== 'winter') out.bird = { every: [1.2, 4.5], level: 1 }; // in the park, there is one in every tree
    }
    if (dry && dark && warm) out.cricket = { every: [3, 3], level: season === 'summer' ? 1 : 0.6 };
    if (dry && dark && season === 'spring') out.frog = { every: [1.5, 6], level: 0.8 };
    if (sunAlt < -10) out.owl = { every: [25, 70], level: 0.7 };
    // Somebody's dog, somewhere, at nothing.
    out.dog = dark ? { every: [16, 50], level: 0.8 } : { every: [45, 120], level: place === 'khoni' ? 0.6 : 0.35 };
    return out;
  }

  /** The church bell: at nine for the morning service and at five for vespers. */
  const BELLS = [9, 17];
  const rings = (before, now) => BELLS.some((h) => (before <= now ? before < h && now >= h : before < h || now >= h));

  /* -------------------------------------------------------------- */
  /* How each is made                                                  */
  /* -------------------------------------------------------------- */

  /** One note that slides through `path`: [frequency, seconds to reach it], ... */
  function slide(ctx, to, at, path, { type = 'sine', level, attack = 0.012, tail = 0.05 }) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(path[0][0], at);
    let t = at;
    for (const [f, dt] of path.slice(1)) { t += dt; osc.frequency.exponentialRampToValueAtTime(f, t); }
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + attack);
    gain.gain.setValueAtTime(level, Math.max(at + attack, t - tail));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + tail);
    osc.connect(gain);
    gain.connect(to);
    osc.start(at);
    osc.stop(t + tail + 0.02);
    return t + tail;
  }
  /** Something for it to go through: a throat, or a hundred metres of air. */
  function through(ctx, type, frequency, Q = 1) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = Q;
    f.connect(ctx.destination);
    return f;
  }

  const MAKE = {
    cock(ctx, t, level) {
      const out = through(ctx, 'bandpass', 1500, 0.8);
      const k = 0.94 + Math.random() * 0.14;
      const by = { type: 'sawtooth', level: 0.085 * level, tail: 0.03 };
      let at = slide(ctx, out, t, [[520 * k, 0], [760 * k, 0.13]], by) + 0.05;
      at = slide(ctx, out, at, [[700 * k, 0], [900 * k, 0.1]], by) + 0.03;
      at = slide(ctx, out, at, [[860 * k, 0], [990 * k, 0.12]], by) + 0.02;
      slide(ctx, out, at, [[960 * k, 0], [1060 * k, 0.12], [1010 * k, 0.4], [600 * k, 0.4]], { ...by, tail: 0.12 });
    },
    bird(ctx, t, level) {
      const f = 2700 + Math.random() * 1900;
      const n = 2 + Math.floor(Math.random() * 5);
      let at = t;
      for (let i = 0; i < n; i += 1) {
        const up = Math.random() < 0.5 ? 1.25 : 0.8;
        at = slide(ctx, ctx.destination, at, [[f, 0], [f * up, 0.05 + Math.random() * 0.06]], { level: 0.014 * level, tail: 0.02 }) + 0.03 + Math.random() * 0.07;
      }
    },
    cricket(ctx, t, level) {
      // Three seconds of it, which is until the next.
      const f = 4250 + Math.random() * 250;
      for (let at = t; at < t + 2.95; at += 0.46) {
        for (let i = 0; i < 3; i += 1) slide(ctx, ctx.destination, at + i * 0.045, [[f, 0], [f * 1.01, 0.02]], { level: 0.0075 * level, attack: 0.006, tail: 0.012 });
      }
    },
    frog(ctx, t, level) {
      const out = through(ctx, 'bandpass', 950, 2);
      const f = 420 + Math.random() * 160;
      const n = 5 + Math.floor(Math.random() * 6);
      for (let i = 0; i < n; i += 1) slide(ctx, out, t + i * 0.038, [[f, 0], [f * 1.5, 0.018]], { type: 'square', level: 0.018 * level, attack: 0.004, tail: 0.008 });
    },
    owl(ctx, t, level) {
      const hoo = (at, dt) => slide(ctx, ctx.destination, at, [[355, 0], [395, 0.08], [370, dt]], { level: 0.028 * level, attack: 0.06, tail: 0.12 });
      hoo(t, 0.4);
      hoo(t + 1.7, 0.1);
      hoo(t + 2.1, 0.1);
      hoo(t + 2.45, 0.75);
    },
    dog(ctx, t, level) {
      const out = through(ctx, 'lowpass', 850);
      const f = 300 + Math.random() * 130;
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i += 1) slide(ctx, out, t + i * (0.3 + Math.random() * 0.1), [[f, 0], [f * 1.3, 0.03], [f * 0.6, 0.09]], { type: 'sawtooth', level: 0.03 * level, tail: 0.04 });
    },
    /* A bell is not a note but a chord that never was one: a hum an octave
       down, a third that is flat, and the rest of it gone in a second. */
    bell(ctx, t, level) {
      const f = 311;
      for (let i = 0; i < 7; i += 1) {
        const at = t + i * 1.9 + Math.random() * 0.05;
        for (const [ratio, share, long] of [[0.5, 0.5, 4], [1, 1, 2.6], [1.19, 0.6, 2], [1.5, 0.4, 1.4], [2, 0.7, 1.1], [2.74, 0.35, 0.6], [4.07, 0.2, 0.3]]) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.value = f * ratio * (i % 2 ? 1.189 : 1); // two of them, a third apart
          gain.gain.setValueAtTime(0.05 * share * level, at);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(at);
          osc.stop(at + long + 0.02);
        }
      }
    },
  };

  /* -------------------------------------------------------------- */
  /* Which, now                                                        */
  /* -------------------------------------------------------------- */

  const due = {}; // when each is next heard, in milliseconds
  const heard = {}; // how many times each has been, for anybody who asks
  let was = null; // the hour it was last

  function play(id, level, ctx) {
    heard[id] = (heard[id] ?? 0) + 1;
    if (!ctx || level <= 0.004) return;
    MAKE[id](ctx, ctx.currentTime + 0.02, level);
  }

  /**
   * Called a few times a second. `is` is what voices() takes, with `bell`, how
   * much of the bell reaches her; `volume` is the player's own.
   */
  function tick(is, { ms, volume, ctx }) {
    const now = voices(is);
    // Through a shop's walls next to none of it.
    const reach = volume * (is.place === 'shop' ? 0.12 : 1);
    for (const id of Object.keys(due)) if (!now[id]) delete due[id];
    for (const [id, { every, level }] of Object.entries(now)) {
      // The first of any of them is not the moment it could be.
      if (due[id] === undefined) due[id] = ms + (every[1] > 5 ? between([every[0] * 0.2, every[1] * 0.6]) : 0) * 1000;
      if (ms < due[id]) continue;
      due[id] = ms + between(every) * 1000;
      play(id, level * reach, ctx);
    }
    if (was !== null && Math.abs(is.hour - was) < 1 && rings(was, is.hour)) play('bell', reach * (is.bell ?? 0.2), ctx);
    was = is.hour;
  }

  return { voices, rings, tick, heard: () => ({ ...heard }) };
})();

if (typeof module !== 'undefined') module.exports = Ambience;
