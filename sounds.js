/* sounds.js — what there is to hear of where she is and what she does.
 *
 * ambience.js has what calls: a cock, an owl, the bell. This is the rest of it, and
 * it is what tells a street from a yard with the eyes shut: what is under her feet,
 * the wind and what it goes through, rain on the ground or on the tin over her, her
 * own engine and everybody else's from where they are, the bazaar from across the
 * road, and what crows and a hen have to say.
 *
 * Nothing is a recording. Noise, cut to shape, is most of it, and a few plain notes.
 *
 * scene.js says how things are, some of the time that it draws them (`frame`), and
 * when a foot comes down (`step`) or something cries out (`call`). If it stops saying,
 * because the tab was changed or the telephone put away, it goes quiet by itself.
 */
import { RATE, UNDERFOOT, footfall, gaitOf, splash } from './steps.js';

export { UNDERFOOT };

const TAU = Math.PI * 2;
const range = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/* -------------------------------------------------------------------- */
/* Feet                                                                   */
/* -------------------------------------------------------------------- */

const LIKE = {
  line: 'asphalt', concrete: 'paving', ashlar: 'paving', rock: 'paving', rubble: 'paving', brick: 'paving', slate: 'paving', plaster: 'paving', iron: 'paving', sheet: 'paving',
  boards: 'wood', painted: 'wood', bark: 'wood', leaf: 'grass', cloth: 'carpet',
};
/** What a foot makes of something in surfaces.js. */
export const footOn = (stuff) => (UNDERFOOT[stuff] ? stuff : LIKE[stuff] ?? 'grass');

/* -------------------------------------------------------------------- */
/* Engines                                                                */
/* -------------------------------------------------------------------- */

const TOPS = [4.4, 8.0, 12.5, 40]; // how fast each gear is let run, in metres a second
/** What gear, and how fast it turns, at `v`, having been in `was`. */
export function revs(v, was = 0) {
  let gear = was; const s = Math.abs(v);
  while (gear < TOPS.length - 1 && s > TOPS[gear] * 0.88) gear += 1;
  while (gear > 0 && s < TOPS[gear - 1] * 0.62) gear -= 1;
  return { gear, rpm: Math.max(820, 700 + (s / Math.min(TOPS[gear], 18)) * 3000) };
}
/* How low, how loud, and how much of it is rattle. */
const ENGINES = {
  saloon: { low: 1, loud: 1, rattle: 0.3 }, hatch: { low: 1.1, loud: 0.85, rattle: 0.25 }, jeep: { low: 0.92, loud: 1.15, rattle: 0.45 },
  van: { low: 0.72, loud: 1.35, rattle: 0.8 }, truck: { low: 0.6, loud: 1.7, rattle: 1 },
};
const NEAR = 4; // so many of them are heard one by one
const EARSHOT = 60;
/** How much there is of something, so many metres off. */
export const reaches = (d) => 1 / (1 + (d / 5) ** 1.7);

/* -------------------------------------------------------------------- */

export function buildSounds(ctx, out = ctx.destination) {
  const at0 = () => ctx.currentTime;
  /* Noise. Kept: a few seconds of it goes round without anybody noticing. */
  function noise(seconds, make, rate = ctx.sampleRate) { const b = ctx.createBuffer(1, Math.ceil(seconds * rate), rate); make(b.getChannelData(0), rate); return b; }
  const white = noise(2.3, (d) => { for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1; });
  const pink = noise(5.1, (d) => { // an octave down is twice as much
    let [a, b, c] = [0, 0, 0];
    for (let i = 0; i < d.length; i += 1) { const w = Math.random() * 2 - 1; a = 0.99765 * a + w * 0.0990460; b = 0.96300 * b + w * 0.2965164; c = 0.57000 * c + w * 1.0526913; d[i] = (a + b + c + w * 0.1848) * 0.22; }
    const n = Math.floor(0.2 * ctx.sampleRate); for (let i = 0; i < n; i += 1) { const k = i / n; d[i] = d[i] * k + d[d.length - n + i] * (1 - k); } // so that it closes
  });
  let drops = null; // rain on tin: so many little rings of it, one on another
  const onTin = () => (drops ??= noise(3.7, (d, rate) => {
    for (let k = 0; k < 3.7 * 170; k += 1) {
      const from = Math.floor(Math.random() * d.length); const f = range(700, 3400) * TAU / rate; const loud = Math.random() ** 3; const dies = Math.exp(-1 / (rate * range(0.002, 0.011)));
      let e = loud; for (let i = 0; i < 0.03 * rate; i += 1) { d[(from + i) % d.length] += Math.sin(i * f) * e; e *= dies; }
    }
  }, 22050)); // nothing in it is higher than that will hold, and it is half the work
  let talk = null; // a good many people at once: voices, and never a word
  const babble = () => (talk ??= noise(4.7, (d, rate) => {
    const VOWELS = [[700, 1150], [450, 1900], [320, 2300], [500, 900], [360, 780]];
    for (let who = 0; who < 7; who += 1) {
      const pitch = who % 2 ? range(170, 235) : range(95, 140); let ph = 0; let i = Math.floor(Math.random() * rate * 0.4); const st = [0, 0, 0, 0];
      while (i < d.length) {
        const n = Math.floor(rate * range(0.09, 0.24)); const [f1, f2] = VOWELS[Math.floor(Math.random() * VOWELS.length)]; const rise = range(0.9, 1.18); const loud = range(0.3, 1);
        const c = [f1, f2].map((f) => { const r = Math.exp((-Math.PI * 110) / rate); return [2 * r * Math.cos((TAU * f) / rate), -r * r]; });
        for (let k = 0; k < n && i < d.length; k += 1, i += 1) {
          const u = k / n; ph += (pitch * (rise + (1 - rise) * u)) / rate; let g = 0; if (ph >= 1) { ph -= 1; g = 1; }
          const x = g * Math.sin(Math.PI * u) * loud; const y = x + c[0][0] * st[0] + c[0][1] * st[1]; st[1] = st[0]; st[0] = y;
          const z = x + c[1][0] * st[2] + c[1][1] * st[3]; st[3] = st[2]; st[2] = z; d[i] += (y + 0.5 * z) * 0.05;
        }
        i += Math.floor(rate * (Math.random() < 0.25 ? range(0.2, 0.9) : range(0.01, 0.06)));
      }
    }
  }, 22050));

  /* What it all goes through. Everything out there goes through whatever is
     between it and her: nothing, a car's doors, a wall. */
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filter = (type, f, Q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = Q; n.connect(to); return n; };
  const press = ctx.createDynamicsCompressor(); press.threshold.value = -20; press.ratio.value = 14; press.knee.value = 12; press.attack.value = 0.002; press.release.value = 0.2; press.connect(out); let plugged = true; let unplug = 0;
  const master = gain(0, press); const close = gain(1, master); const feet = gain(1, close); const walls = filter('lowpass', 18000, 0.3, master); const outside = gain(1, walls);
  const loop = (buffer, to) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.connect(to); s.start(0, Math.random() * buffer.duration); return s; };
  const ease = (param, v, tau = 0.08) => param.setTargetAtTime(v, at0(), tau);
  const side = (to) => { if (!ctx.createStereoPanner) { const g = gain(1, to); return { node: g, pan: null }; } const p = ctx.createStereoPanner(); p.connect(to); return { node: p, pan: p.pan }; };

  /* What comes back of a step, off what is round about: a good deal in a room, some
     between two rows of houses, and out in a garden nothing. */
  const back = gain(0, close); const hall = ctx.createConvolver(); hall.normalize = false; hall.connect(filter('lowpass', 3400, 0.3, back)); feet.connect(hall);
  hall.buffer = noise(0.42, (d, rate) => { for (let i = Math.floor(0.011 * rate); i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (0.075 * rate)) * 0.075; }, ctx.sampleRate);

  /* The air. */
  const low = gain(0, outside); const lowAt = filter('lowpass', 380, 0.4, low); loop(pink, lowAt);
  const high = gain(0, outside); loop(pink, filter('bandpass', 950, 1.6, high));
  const leaves = gain(0, outside); loop(white, filter('bandpass', 4300, 0.45, leaves));
  const falls = gain(0, outside); loop(white, filter('highpass', 1700, 0.3, filter('lowpass', 7800, 0.3, falls)));
  const hum = gain(0, outside); loop(pink, filter('bandpass', 210, 0.5, hum));
  let tin = null; const roofed = () => (tin ??= (() => { const g = gain(0, close); const f = filter('bandpass', 1500, 0.5, g); loop(onTin(), f); const w = gain(0.16, f); loop(white, w); return { g, f }; })());
  let crowd = null; const people = () => (crowd ??= (() => { const p = side(outside); const g = gain(0, p.node); const f = filter('lowpass', 2600, 0.3, g); loop(babble(), f); return { ...p, g, f }; })());

  /* An engine: what goes bang so many times a second, half as often and a little
     unevenly, let through more of as it works harder; and tyres. */
  function engine(to) {
    const p = side(to); const level = gain(0, p.node); const far = filter('lowpass', 9000, 0.3, level);
    /* The bottom of it is for whoever has the loudspeakers. A telephone's give nothing
       below three or four hundred, and what tells an engine there is its pipe. */
    const body = filter('lowpass', 500, 0.7, filter('highpass', 48, 0.5, far)); const pipe = gain(1.5, filter('bandpass', 620, 1.1, far)); const a = ctx.createOscillator(); const b = ctx.createOscillator(); a.type = 'sawtooth'; b.type = 'square';
    for (const [o, much] of [[a, 0.40], [b, 0.25]]) { const g = gain(much, body); g.connect(pipe); o.connect(g); } a.start(); b.start();
    const uneven = gain(0, a.detune); loop(pink, filter('lowpass', 24, 0.3, uneven)); uneven.gain.value = 260;
    const rattle = gain(0, far); const shut = gain(0, filter('bandpass', 1900, 0.8, rattle)); loop(white, shut); b.connect(shut.gain); // noise, as often as it fires
    const tyres = gain(0, far); const tread = filter('bandpass', 850, 0.5, tyres); loop(pink, tread);
    return {
      set({ rpm, load, v, how, pan, loud, dull, toward = 0, loose = 0 }, tau = 0.09) {
        const f = (rpm / 30) * how.low * (1 + toward / 343);
        ease(a.frequency, f, tau * 0.7); ease(b.frequency, f / 2, tau * 0.7); ease(body.frequency, 420 + rpm * 0.13 + load * 1100, tau); ease(rattle.gain, 0.22 * how.rattle * (0.5 + 0.5 * load), tau);
        ease(tyres.gain, clamp(Math.abs(v) / 13) ** 1.5 * (0.9 + 1.6 * loose), tau); ease(tread.frequency, loose ? 1900 : 850, tau); ease(far.frequency, dull, tau); ease(level.gain, loud * how.loud, tau); if (p.pan) ease(p.pan, pan, tau);
      },
      quiet(tau = 0.12) { ease(level.gain, 0, tau); },
    };
  }
  const others = []; let own = null;

  /* -------------------------------------------------------------- */
  let ears = { x: 0, z: 0, yaw: 0 };
  /** Which side of her something is on, how far, and how much of it comes. */
  function from({ x, z }) {
    const [dx, dz] = [x - ears.x, z - ears.z]; const d = Math.hypot(dx, dz);
    return { d, pan: d < 0.01 ? 0 : 0.85 * Math.min(1, d / 2.5) * ((-dx * Math.cos(ears.yaw) + dz * Math.sin(ears.yaw)) / d), much: reaches(d), dull: 700 + 11000 / (1 + (d / 9) ** 1.5) };
  }
  const told = { steps: {}, calls: {}, cars: [], own: null, air: null };
  let said = -1; let t = 0;

  /** How things are. `ears` is where she is and which way she looks; `under` what is
      over her, 'tin', 'car', 'shop' or nothing; `among` how much there is standing
      round about for a sound to come back off, and the wind to go over; `behind`
      whether there is a fence and a house between her and the road; `cars` what is on the road, each with a
      `key` of its own; `own` her engine; `leaves` how much there is about for the
      wind to go through; `crowd` how many are talking, and where. */
  function frame(dt, is) {
    t += dt; ears = is.ears; const now = at0();
    if (now - said < 0.05 && said >= 0) return;
    said = now; if (!plugged) { press.connect(out); plugged = true; } clearTimeout(unplug);
    const p = master.gain; p.cancelScheduledValues(now); p.setTargetAtTime(is.volume * 0.55, now, 0.08); p.setTargetAtTime(0, now + 1.6, 0.15); // unless it is said again
    const { under = null, wind = 0, rain = 0, among = 0, behind = 0 } = is; const shut = { tin: [1, 18000], car: [0.42, 1100], shop: [0.16, 600] }[under] ?? [1, 18000];
    ease(outside.gain, shut[0]); ease(walls.frequency, shut[1]);

    const gust = clamp(0.62 + 0.30 * Math.sin(t * 0.53) + 0.22 * Math.sin(t * 0.91 + 1.3) + 0.12 * Math.sin(t * 2.3 + 0.4), 0.1, 1.2); const blows = wind * gust * (1 - 0.45 * among);
    const air = { low: 0.017 * blows ** 1.45, high: 0.010 * Math.max(0, blows - 0.9) ** 1.5, leaves: 0.011 * blows ** 1.4 * (is.leaves ?? 0), hum: 0, rain: under === 'tin' ? 0.022 * rain : 0.045 * rain ** 1.2, roof: under && under !== 'shop' ? 0.24 * rain ** 1.1 : under === 'shop' ? 0.05 * rain : 0 };
    ease(back.gain, under === 'shop' ? 0.50 : under === 'tin' ? 0.36 : 0.20 * among, 0.15);
    ease(low.gain, air.low, 0.25); ease(lowAt.frequency, 260 + 170 * blows, 0.3); ease(high.gain, air.high, 0.25); ease(leaves.gain, air.leaves, 0.2); ease(falls.gain, air.rain, 0.3);
    if (air.roof > 0 || tin) { const r = roofed(); ease(r.g.gain, air.roof, 0.2); ease(r.f.frequency, under === 'car' ? 800 : under === 'shop' ? 600 : 1700, 0.1); }

    /* Everybody else, the nearest few one by one: each keeps the voice it has for as
       long as it is one of them. */
    const all = is.cars.map((c) => ({ c, ...from(c) })).sort((p, q) => p.d - q.d); const near = all.filter((h) => h.d < EARSHOT).slice(0, NEAR);
    // And what the rest of them come to, from over the roofs.
    air.hum = 0.045 * (1 - 0.6 * behind) * Math.min(1, all.slice(near.length).reduce((n, h) => n + (h.c.v > 1 ? 1 / (1 + (h.d / 60) ** 2) : 0), 0) / 6 + 0.5 * among); ease(hum.gain, air.hum, 0.6);
    for (const o of others) if (o.key !== null && !near.some((h) => h.c.key === o.key)) { o.key = null; o.voice.quiet(); o.free = now + 0.35; }
    told.cars = [];
    for (const { c, d, pan, much, dull } of near) {
      let o = others.find((k) => k.key === c.key);
      if (!o) { o = others.find((k) => k.key === null && k.free <= now); if (!o && others.length < NEAR + 2) { o = { voice: engine(outside), key: null, free: 0 }; others.push(o); } if (!o) continue; Object.assign(o, { key: c.key, gear: 0, was: d, v: c.v }); }
      const r = revs(c.v, o.gear); const load = clamp(0.25 + ((c.v - o.v) / Math.max(dt, 0.05)) * 0.25); const toward = clamp((o.was - d) / Math.max(dt, 0.05), -20, 20);
      Object.assign(o, { gear: r.gear, was: d, v: c.v }); const how = ENGINES[c.kind] ?? ENGINES.saloon; const loud = 0.34 * much * (0.45 + 0.55 * clamp(c.v / 8)) * (1 - 0.72 * behind);
      o.voice.set({ rpm: r.rpm, load, v: c.v, how, pan, loud, dull: dull * (1 - 0.65 * behind), toward }); told.cars.push({ key: c.key, d, pan, loud: loud * how.loud, rpm: r.rpm, kind: c.kind });
    }
    if (is.own) {
      own ??= { voice: engine(close), gear: 0, on: false }; const r = revs(is.own.v, own.gear); if (!own.on) { own.on = true; turnOver(); }
      const slip = own.gear === 0 ? 500 * clamp(is.own.push) * (1 - clamp(is.own.v / 3)) : 0; own.gear = r.gear;
      own.voice.set({ rpm: r.rpm + slip, load: clamp(Math.abs(is.own.push)), v: is.own.v, how: ENGINES[is.own.kind] ?? ENGINES.saloon, pan: 0, loud: 0.085, dull: 5200, loose: is.own.loose }); told.own = { rpm: r.rpm + slip, gear: r.gear };
    } else if (own?.on) { own.on = false; own.voice.quiet(0.25); told.own = null; }
    if ((is.crowd?.many > 0 && from(is.crowd).d < 90) || crowd) { const p = people(); const h = is.crowd ? from(is.crowd) : { much: 0, pan: 0, d: 99 }; const near2 = 1 / (1 + (Math.max(0, h.d - 9) / 13) ** 1.8); air.crowd = is.crowd ? 0.36 * clamp(is.crowd.many / 25) ** 0.6 * near2 : 0; ease(p.g.gain, air.crowd, 0.3); ease(p.f.frequency, 700 + 2600 * near2, 0.3); if (p.pan) ease(p.pan, h.pan * (1 - near2 * 0.7), 0.3); }
    told.air = air;
  }
  function turnOver() { // the starter, and then it catches
    const now = at0(); const g = gain(0, close); const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(88, now); o.frequency.linearRampToValueAtTime(112, now + 0.5); o.connect(filter('bandpass', 760, 1.2, g));
    for (let k = 0; k < 5; k += 1) { g.gain.setValueAtTime(0.005, now + k * 0.1); g.gain.linearRampToValueAtTime(0.07, now + k * 0.1 + 0.035); g.gain.linearRampToValueAtTime(0.005, now + k * 0.1 + 0.095); } g.gain.linearRampToValueAtTime(0, now + 0.56); o.start(now); o.stop(now + 0.6);
  }

  /* -------------------------------------------------------------- */
  /* What happens once                                                 */
  /* -------------------------------------------------------------- */

  function burst(to, when, [type, f, Q, level, long], how = 1, attack = 0.002) {
    const g = ctx.createGain(); g.connect(to); g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(level * how, when + attack); g.gain.exponentialRampToValueAtTime(0.0001, when + attack + long);
    const s = ctx.createBufferSource(); s.buffer = white; s.connect(filter(type, f, Q, g)); s.start(when, Math.random() * 2, attack + long + 0.05); return s;
  }
  function thud(to, when, [f, level, long], how = 1) {
    const g = ctx.createGain(); g.connect(to); g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(level * how, when + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, when + long + 0.004);
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(f * range(1.1, 1.35), when); o.frequency.exponentialRampToValueAtTime(f * 0.62, when + long); o.connect(g); o.start(when); o.stop(when + long + 0.03);
  }
  /* So many of each, and never the same one twice running. The first is worked out as it
     is wanted, and the others one at a time after that, while she walks. */
  const MANY = 6; const lots = new Map();
  function one(key, make) {
    const lot = lots.get(key) ?? { all: [], last: -1, busy: false }; lots.set(key, lot);
    const more = () => { const d = make(); const b = ctx.createBuffer(1, d.length, RATE); b.getChannelData(0).set(d); lot.all.push(b); };
    if (!lot.all.length) more(); else if (lot.all.length < MANY && !lot.busy) { lot.busy = true; setTimeout(() => { lot.busy = false; more(); }, 60); }
    const n = lot.all.length; let i = Math.floor(Math.random() * n); if (i === lot.last) i = (i + 1) % n; lot.last = i; return lot.all[i];
  }
  /** A foot comes down in `soon` seconds: on what, at how many metres a second, which foot, how
      wet it is, how much of a run it is, and whether it is on a stair, and up or down. */
  function step({ on = 'grass', speed = 1.4, foot = 0, wet = 0, run = speed > 2.2 ? 1 : 0, climb = 0, soon = 0 } = {}) {
    const ground = UNDERFOOT[on] ? on : 'grass'; const gait = gaitOf(run, climb); const when = at0() + 0.005 + soon; const hard = range(0.84, 1.14) * (0.58 + 0.29 * Math.min(3.6, speed));
    const { node, pan } = side(feet); if (pan) pan.value = foot ? 0.09 : -0.09;
    const play = (buffer, loud, to) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.playbackRate.value = range(0.95, 1.05); s.connect(gain(loud, to)); s.start(when); };
    // Put down softly it is not only less of it, it is duller.
    play(one(`${ground} ${gait}`, () => footfall(ground, gait)), 0.27 * hard, filter('lowpass', 2400 + 4600 * hard, 0.3, node));
    if (wet > 0.15) play(one('wet', splash), 0.27 * hard * wet, node);
    told.steps[on] = (told.steps[on] ?? 0) + 1; told.last = { on, wet, foot, gait, soon };
  }

  /** One note that slides: [frequency, seconds to get there], ... */
  function note(to, when, path, { type = 'sawtooth', level, attack = 0.015, tail = 0.05, rough = null }) {
    const g = ctx.createGain(); g.connect(to); const o = ctx.createOscillator(); o.type = type; let at = when; o.frequency.setValueAtTime(path[0][0], when);
    for (const [f, dt] of path.slice(1)) { at += dt; o.frequency.exponentialRampToValueAtTime(f, at); }
    g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(level, when + attack); g.gain.setValueAtTime(level, Math.max(when + attack, at - tail)); g.gain.exponentialRampToValueAtTime(0.0001, at + tail);
    if (rough) { const [f, much] = rough; const m = ctx.createGain(); m.gain.value = 1 - much / 2; const r = ctx.createOscillator(); r.frequency.value = f; r.connect(gain(much / 2, m.gain)); r.start(when); r.stop(at + tail + 0.02); m.connect(g); o.connect(m); } else o.connect(g);
    o.start(when); o.stop(at + tail + 0.02); return at + tail;
  }
  const IN_HERE = new Set(['claps', 'chonguri']); // and not from outside, through the wall
  const CRIES = {
    claps(to, now) { // some twenty people, and no two of them together
      for (let k = 0; k < 80; k += 1) { const u = Math.random(); burst(to, now + 0.2 + 2.8 * u, ['bandpass', range(900, 2100), 1.1, range(0.3, 0.9) * Math.sin(Math.PI * (0.1 + 0.88 * u)), 0.024]); }
    },
    chonguri(to, now) { // its four strings, and over before one has got to know it
      for (const [at, f, how] of [[0, 196, 0.8], [0.03, 294, 1], [0.06, 392, 1], [0.42, 440, 0.9], [0.70, 494, 1], [0.72, 330, 0.7], [1.12, 440, 0.9], [1.40, 392, 1], [1.43, 294, 0.8], [1.46, 196, 0.9]]) {
        const g = ctx.createGain(); g.connect(to); g.gain.setValueAtTime(0.0001, now + at); g.gain.linearRampToValueAtTime(0.5 * how, now + at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, now + at + 1.3);
        for (const [n, much] of [[1, 1], [2, 0.45], [3, 0.2]]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f * n * 1.0006 ** (n * n); o.connect(gain(much, g)); o.start(now + at); o.stop(now + at + 1.4); }
        burst(to, now + at, ['bandpass', 2600, 0.9, 0.16 * how, 0.012]);
      }
    },
    caw(to, now) {
      const f = range(430, 520); const throat = filter('bandpass', 1450, 0.9, to); let at = now;
      for (let k = 0, n = 1 + Math.floor(range(1, 3.6)); k < n; k += 1) { burst(throat, at, ['bandpass', 1700, 0.7, 0.16, 0.24], 1, 0.02); at = note(throat, at, [[f * 0.92, 0], [f, 0.05], [f * 0.80, 0.21]], { level: 0.80, tail: 0.04, rough: [range(62, 84), 0.9] }) + range(0.10, 0.24); }
    },
    hammer(to, now) { // on something that was round once
      let at = now; const f = range(1500, 2300);
      for (let k = 0, n = 3 + Math.floor(range(0, 5)); k < n; k += 1) { thud(to, at, [170, 0.34, 0.06]); burst(to, at, ['bandpass', f, 14, 0.9, 0.22]); burst(to, at, ['bandpass', f * 2.41, 18, 0.5, 0.12]); at += range(0.30, 0.42) + (Math.random() < 0.15 ? 0.5 : 0); }
    },
    wings(to, now) { let at = now; for (let k = 0; k < 7; k += 1) { burst(to, at, ['bandpass', range(480, 720), 0.7, 1.6 * (1 - k * 0.09), 0.08], 1, 0.02); at += range(0.10, 0.135); } },
    bark(to, now) {
      const f = range(290, 380); const throat = filter('lowpass', 1500, 1.1, to); let at = now;
      for (let k = 0, n = 2 + Math.floor(range(0, 3)); k < n; k += 1) { burst(throat, at, ['bandpass', 950, 0.8, 0.22, 0.07]); note(throat, at, [[f, 0], [f * 1.5, 0.035], [f * 0.72, 0.09]], { level: 0.50, attack: 0.008, tail: 0.035, rough: [47, 0.5] }); at += range(0.24, 0.40); }
    },
    boom(to, now) { // a rocket, bursting: in the chest first, and then off the houses, and once more off the hills
      thud(to, now, [58, 2.6, 0.55]); thud(to, now, [120, 1.3, 0.2]); burst(to, now, ['lowpass', 900, 0.5, 1.9, 0.5], 1, 0.003); burst(to, now + range(0.1, 0.2), ['lowpass', 420, 0.5, 0.7, 0.8], 1, 0.04); burst(to, now + range(0.9, 1.5), ['lowpass', 210, 0.5, 0.5, 1.6], 1, 0.3);
    },
    crackle(to, now) { thud(to, now, [66, 1.7, 0.4]); burst(to, now, ['lowpass', 800, 0.5, 1.2, 0.4], 1, 0.003); for (let k = 0; k < 46; k += 1) burst(to, now + 0.35 + 1.5 * Math.random() ** 0.8, ['bandpass', range(1900, 5200), 1.1, range(0.25, 0.9), 0.014]); },
    whoosh(to, now) { burst(to, now, ['bandpass', 1500, 0.8, 0.7, 1.1], 1, 0.03); burst(to, now, ['highpass', 3600, 0.5, 0.2, 0.7], 1, 0.02); if (Math.random() < 0.4) note(to, now + 0.1, [[700, 0], [2300, 0.75], [2000, 0.35]], { type: 'sine', level: 0.12, attack: 0.05, tail: 0.1 }); },
    match(to, now) { burst(to, now, ['highpass', 2600, 0.6, 0.5, 0.22], 1, 0.03); for (let k = 0; k < 9; k += 1) burst(to, now + 0.25 + k * 0.45, ['highpass', range(3800, 5200), 0.5, range(0.10, 0.2), 0.42], 1, 0.06); },
    pant(to, now) { // a dog that is made a fuss of
      let at = now + 0.1; for (let k = 0; k < 14; k += 1) { burst(to, at, ['bandpass', k % 2 ? 1250 : 2100, 1.3, (k % 2 ? 0.20 : 0.12) * range(0.7, 1), 0.10], 1, 0.03); at += range(0.12, 0.16); }
    },
    cluck(to, now) {
      let at = now; const throat = filter('bandpass', 1050, 0.9, to); const f = range(420, 540);
      for (let k = 0, n = 2 + Math.floor(range(0, 5)); k < n; k += 1) at = note(throat, at, [[f * 1.25, 0], [f * 0.8, 0.045]], { level: 0.26, attack: 0.006, tail: 0.02 }) + range(0.09, 0.32);
      if (Math.random() < 0.3) note(throat, at, [[f, 0], [f * 1.9, 0.10], [f * 1.5, 0.26]], { level: 0.30, tail: 0.06, rough: [58, 0.4] });
    },
    moo(to, now) { const f = range(104, 128); const throat = filter('lowpass', 620, 1.6, to); note(throat, now, [[f * 0.85, 0], [f * 1.3, 0.45], [f * 1.24, 0.6], [f * 0.9, 0.5]], { level: 0.55, attack: 0.18, tail: 0.18, rough: [23, 0.2] }); note(filter('bandpass', 640, 1.8, to), now, [[f * 0.85, 0], [f * 1.3, 0.45], [f * 1.24, 0.6], [f * 0.9, 0.5]], { level: 0.7, attack: 0.25, tail: 0.18 }); },
    unbolt(to, now) { thud(to, now, [240, 0.24, 0.10]); burst(to, now + 0.05, ['bandpass', 1900, 5, 0.30, 0.12]); burst(to, now + 0.32, ['bandpass', 620, 7, 0.20, 0.55], 1, 0.2); },
    iron(to, now) { burst(to, now, ['bandpass', 560, 7, 0.16, 0.8], 1, 0.4); thud(to, now + 1.5, [120, 0.5, 0.28]); burst(to, now + 1.5, ['bandpass', 980, 4, 0.30, 0.40]); burst(to, now + 1.62, ['bandpass', 1700, 5, 0.16, 0.12]); },
    latch(to, now) { thud(to, now, [190, 0.30, 0.09]); burst(to, now + 0.10, ['bandpass', 2300, 3, 0.24, 0.05]); burst(to, now + 0.16, ['bandpass', 1700, 3, 0.20, 0.04]); },
    water(to, now) { // out of a tank up on the wall, and down
      burst(to, now, ['bandpass', 900, 0.6, 0.34, 1.9], 1, 0.12); burst(to, now + 0.2, ['bandpass', 420, 1.2, 0.30, 2.2], 1, 0.3); burst(to, now + 1.4, ['bandpass', 2600, 1.4, 0.06, 2.6], 1, 0.5);
    },
    grunt(to, now) {
      let at = now; const throat = filter('lowpass', 880, 1.4, to); const nose = filter('bandpass', 1250, 1.1, to); const f = range(78, 104);
      for (let k = 0, n = 2 + Math.floor(range(0, 3)); k < n; k += 1) { burst(nose, at, ['bandpass', 620, 0.9, 0.16, 0.10]); at = Math.max(note(throat, at, [[f * 0.9, 0], [f * 1.35, 0.05], [f * 0.8, 0.15]], { level: 0.60, attack: 0.015, tail: 0.05, rough: [31, 0.7] }), at + 0.18) + range(0.10, 0.30); }
    },
    baa(to, now) { const f = range(255, 330); const throat = filter('bandpass', 950, 0.8, to); note(throat, now, [[f, 0], [f * 1.08, 0.12], [f * 0.94, range(0.45, 0.8)]], { level: 0.46, attack: 0.04, tail: 0.09, rough: [range(7.5, 9.5), 0.75] }); },
  };
  /** Something cries out, from where it is. */
  /* What is not for the one street only; and it comes `later`, by as much as it is further off. */
  const ALOFT = new Set(['boom', 'crackle', 'whoosh']);
  function call(what, where, how = 1, later = 0) {
    if (!CRIES[what] || said < 0) return false; // nobody is listening
    const { d, pan, much: near, dull: air } = from(where); const aloft = ALOFT.has(what); const much = aloft ? 1 / (1 + d / 45) : near; const dull = aloft ? 900 + 9000 / (1 + d / 40) : air; told.calls[what] = (told.calls[what] ?? 0) + 1; told.lastCall = { what, d, pan, later };
    const loud = how * 0.20 * Math.max(much, 0.02 * (d < 80 ? 1 : 0)); if (loud < 0.002) return true;
    const s = side(IN_HERE.has(what) ? feet : outside); if (s.pan) s.pan.value = pan; CRIES[what](filter('lowpass', dull, 0.3, gain(loud, s.node)), at0() + 0.01 + later); return true;
  }

  return { frame, step, call, state: () => JSON.parse(JSON.stringify(told)), 
    /** Not a sound, and nothing being worked out for nobody to hear, until it is told how things are again. */
    hush() {
      if (said < 0) return;
      const now = at0(); master.gain.cancelScheduledValues(now); master.gain.setTargetAtTime(0, now, 0.05); said = -1;
      clearTimeout(unplug); unplug = setTimeout(() => { if (said < 0) { press.disconnect(); plugged = false; } }, 400);
    },
    on: () => plugged, ctx };
}
