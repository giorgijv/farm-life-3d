/* What there is to hear (sounds.js). Nobody listens to a test, so the first half of
   this renders it without a loudspeaker and measures what comes out; the second asks
   the game what it is letting her hear, and where she was at the time. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

/* -------------------------------------------------------------------- */

/** A page with nothing in it but the sounds, and something to listen with. */
async function booth(page) {
  await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>.</title>' }));
  await page.goto('/blank.html');
  await page.evaluate(async () => {
    // The same dice every time: it is the sounds that are being tried, and not the luck.
    let seed = 7; Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    window.M = await import('/sounds.js'); const rate = 24000;
    /** So many seconds of it: `at` is [when, what to do], and things are as `is` says all through. */
    window.hear = async (seconds, is, at = []) => {
      const ctx = new OfflineAudioContext(2, seconds * rate, rate); const s = window.M.buildSounds(ctx); const now = typeof is === 'function' ? is : () => is;
      const tell = (t, dt) => { const w = now(t); if (w) s.frame(dt, { volume: 1, ears: { x: 0, z: 0, yaw: 0 }, cars: [], ...w }); };
      tell(0, 0.1); const when = new Map(); for (let t = 0.25; t < seconds - 0.05; t += 0.25) when.set(t.toFixed(3), []);
      for (const [t, f] of at) { const k = t.toFixed(3); when.set(k, [...(when.get(k) ?? []), f]); }
      for (const [t, fs] of when) ctx.suspend(+t).then(() => { tell(+t, 0.25); for (const f of fs) f(s); ctx.resume(); });
      const got = await ctx.startRendering(); return { l: got.getChannelData(0), r: got.getChannelData(1), s };
    };
    window.spectrum = (a) => { // power, by a Fourier transform of the next power of two
      let n = 1; while (n < a.length) n *= 2; const re = new Float64Array(n); const im = new Float64Array(n); re.set(a);
      for (let i = 1, j = 0; i < n; i += 1) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
      for (let len = 2; len <= n; len *= 2) for (let k = 0; k < len / 2; k += 1) { const [c, d] = [Math.cos((-2 * Math.PI * k) / len), Math.sin((-2 * Math.PI * k) / len)]; for (let i = k; i < n; i += len) { const j = i + len / 2; const [x, y] = [re[j] * c - im[j] * d, re[j] * d + im[j] * c]; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } }
      return { of: (lo, hi) => { let e = 0; for (let i = Math.ceil((lo * n) / rate); i < Math.min(n / 2, (hi * n) / rate); i += 1) e += re[i] ** 2 + im[i] ** 2; return e / n; } };
    };
    window.dB = (a, from = 0, to = 1e9) => { let e = 0; const [i, j] = [Math.floor(from * rate), Math.min(a.length, Math.floor(to * rate))]; for (let k = i; k < j; k += 1) e += a[k] ** 2; return 10 * Math.log10(e / (j - i) + 1e-14); };
    /** How many times a second it comes round again: the soonest that it is as like itself as it ever is. */
    window.turns = (a) => { const like = []; for (let lag = Math.floor(rate / 120); lag < rate / 15; lag += 1) { let x = 0; for (let k = 0; k < rate * 0.6; k += 1) x += a[k] * a[k + lag]; like.push([lag, x]); } const most = Math.max(...like.map((q) => q[1])); return rate / like.find((q, i) => q[1] > most * 0.85 && q[1] >= (like[i + 1]?.[1] ?? 0))[0]; };
    window.rate = rate;
  });
}

test('by its sound alone, one can tell what she is walking on', async ({ page }) => {
  await booth(page);
  const got = await page.evaluate(async () => {
    const N = 8; const floors = Object.keys(window.M.UNDERFOOT); const steps = [];
    for (const on of floors) {
      const { l, r } = await window.hear(N * 0.5 + 0.5, {}, Array.from({ length: N }, (_, i) => [0.25 + i * 0.5, (s) => s.step({ on, foot: i % 2 })]));
      for (let i = 0; i < N; i += 1) {
        const a = Math.floor((0.25 + i * 0.5) * window.rate); const m = Float64Array.from({ length: Math.floor(0.4 * window.rate) }, (_, k) => (l[a + k] + r[a + k]) / 2);
        /* What there is of it from one third of an octave to the next, above what a
           telephone's loudspeaker has nothing of; how much; and how long it goes on. */
        const s = window.spectrum(m); const bands = []; for (let f = 350; f < 11000; f *= 1.55) bands.push(5 * Math.log10(s.of(f, f * 1.55) + 1e-9));
        const w = Math.floor(0.02 * window.rate); let run = 0; const e = []; for (let k = 0; k + w < m.length; k += w) { let q = 0; for (let j = 1; j < w; j += 1) q += (m[k + j] - 0.9 * m[k + j - 1]) ** 2; e.push(q); } const all = e.reduce((x, y) => x + y, 0);
        const by = (share) => { run = 0; return (e.findIndex((v) => (run += v) >= share * all) / e.length) * 50; };
        steps.push({ on, is: [...bands, 7 * Math.log10(s.of(350, 11000) + 1e-9), by(0.5), by(0.9)] });
      }
    }
    // Somebody who has heard all the others says what each one was.
    const mean = (list) => list[0].is.map((_, k) => list.reduce((x, q) => x + q.is[k], 0) / list.length);
    const own = steps[0].is.map((_, k) => 0.3 + Math.sqrt(floors.reduce((x, on) => { const mine = steps.filter((q) => q.on === on); const m = mean(mine); return x + mine.reduce((y, q) => y + (q.is[k] - m[k]) ** 2, 0) / mine.length; }, 0) / floors.length));
    const wrong = []; for (const q of steps) { const near = floors.map((on) => { const m = mean(steps.filter((p) => p.on === on && p !== q)); return [q.is.reduce((x, v, k) => x + ((v - m[k]) / own[k]) ** 2, 0), on]; }).sort((x, y) => x[0] - y[0])[0][1]; if (near !== q.on) wrong.push(`${q.on} for ${near}`); }
    return { floors: floors.length, steps: steps.length, wrong };
  });
  expect(got.floors).toBeGreaterThanOrEqual(11);
  expect(got.wrong.length, got.wrong.join(', ')).toBeLessThanOrEqual(got.steps * 0.12);
});

test('a step is a heel, and then the ball of the foot, and no two of them are the same', async ({ page }) => {
  await booth(page);
  const got = await page.evaluate(async () => {
    const S = await import('/steps.js'); const R = S.RATE; const N = 10; const out = {};
    for (const on of Object.keys(S.UNDERFOOT)) {
      const of = (gait) => Array.from({ length: N }, () => S.footfall(on, gait));
      // How loud, every four thousandths of a second, over ten of them, with what is too low for a telephone left out.
      const course = (all) => { const e = Array.from({ length: 80 }, () => 0); for (const a of all) for (let i = 1; i < 80 * 0.004 * R; i += 1) e[Math.floor(i / (0.004 * R))] += (a[i] - 0.95 * a[i - 1]) ** 2; return e.map((v) => Math.sqrt(v / N)); };
      const walk = of('walk'); const run = of('run'); const e = course(walk); const q = course(run); const top = (c, a, b) => { const l = c.slice(a / 4, b / 4); const m = Math.max(...l); return [a + l.indexOf(m) * 4, m]; };
      const alike = (a, b) => { let [x, y, z] = [0, 0, 0]; for (let i = 0; i < a.length; i += 1) { x += a[i] * b[i]; y += a[i] ** 2; z += b[i] ** 2; } return x / Math.sqrt(y * z); };
      const s = window.spectrum(walk[0]); const share = (lo, hi) => s.of((lo * window.rate) / R, (hi * window.rate) / R); // it reckons by the booth's rate
      out[on] = { heel: top(e, 0, 48), dip: Math.min(...e.slice(12, 22)), ball: top(e, 80, 160), later: e.slice(40, 75).reduce((a, v) => a + v, 0) / e.slice(0, 40).reduce((a, v) => a + v, 0), second: top(q, 24, 100), high: share(2000, 12000) / share(60, 12000), alike: Math.max(...walk.slice(1).map((a) => Math.abs(alike(a, walk[0])))), most: Math.max(...walk.concat(run).map((a) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0))), ends: Math.max(...walk.map((a) => Math.max(Math.abs(a[0]), Math.abs(a.at(-1))))), odd: walk.some((a) => a.some((v) => !Number.isFinite(v))) };
    }
    return out;
  });
  const FIRM = ['asphalt', 'paving', 'tile', 'wood', 'earth', 'carpet']; // and in grass or on gravel it goes on from the one to the other
  for (const on of FIRM) {
    const k = got[on]; expect.soft(k.heel[0], `${on}: the heel, at once`).toBeLessThan(40);
    expect.soft(k.ball[0], `${on}: and the rest a tenth of a second later`).toBeGreaterThan(84); expect.soft(k.ball[0], on).toBeLessThan(150);
    expect.soft(k.dip, `${on}: with less between the two`).toBeLessThan(0.75 * k.ball[1]); expect.soft(k.ball[1], `${on}: and not as loud as the heel`).toBeLessThan(k.heel[1]);
  }
  for (const [on, k] of Object.entries(got)) {
    expect.soft(k.alike, `${on}: no two alike`).toBeLessThan(0.97); expect.soft(k.most, `${on}: nothing is cut off at the top`).toBeLessThan(1); expect.soft(k.ends, `${on}: nor clicks`).toBeLessThan(0.02); expect.soft(k.odd).toBe(false);
  }
  // A shoe on a street is a low thing. What hisses is what is loose.
  for (const on of FIRM) expect.soft(got[on].high, on).toBeLessThan(0.12);
  expect(got.gravel.high).toBeGreaterThan(5 * got.earth.high); expect(got.snow.later).toBeGreaterThan(3 * got.tile.later);
  // At a run the rest of the foot is there almost with the heel.
  for (const on of FIRM) expect.soft(got[on].second[0], on).toBeLessThan(70);
});

test('each foot is heard as it gets there, once, however long a picture takes', async ({ page }) => {
  await booth(page);
  const got = await page.evaluate(async () => {
    const S = await import('/steps.js'); const out = [];
    for (const [lo, hi] of [[0.016, 0.017], [0.03, 0.05], [0.05, 0.15]]) {
      const next = S.buildTread(); let [t, gone, rate] = [0, 0.3, 0.95]; const truth = []; const said = []; next(gone, 0.03, true);
      while (t < 40) {
        const dt = lo + Math.random() * (hi - lo); rate += (0.95 + 0.15 * Math.sin(t) - rate) * 0.5; const was = gone; gone += rate * dt;
        for (let n = Math.floor(was * 2) + 1; n <= Math.floor(gone * 2); n += 1) truth.push([t + (n / 2 - was) / rate, n % 2]);
        t += dt; const down = next(gone % 1, dt); if (down) said.push([t + down.soon, down.foot]);
      }
      // One may be said already, at the end, that has not come.
      const off = truth.map(([at, foot], i) => (said[i]?.[1] === foot ? Math.abs(said[i][0] - at) : 9)); out.push({ truth: truth.length, said: said.length, off: Math.sqrt(off.reduce((a, v) => a + v * v, 0) / off.length), worst: Math.max(...off) });
    }
    // She stands, and is off again from the middle of a step: that is no step yet.
    const next = S.buildTread(); next(0.9, 0.03, true); const stood = [next(0.3, 0.03, true), next(0.3, 0.03), next(0.33, 0.03)]; const first = []; for (let p = 0.36; p < 0.56; p += 0.03) first.push(next(p, 0.03)?.foot ?? null);
    return { out, stood, first: first.filter((f) => f !== null) };
  });
  for (const k of got.out) { expect(k.said - k.truth).toBeGreaterThanOrEqual(0); expect(k.said - k.truth).toBeLessThanOrEqual(1); }
  expect(got.out[0].worst).toBeLessThan(0.003); expect(got.out[1].off).toBeLessThan(0.006); expect(got.out[2].off).toBeLessThan(0.03);
  expect(got.stood).toEqual([null, null, null]); expect(got.first).toEqual([1]);
});

test('of her steps less comes back than there was: hardly anything in a street, more in a room', async ({ page }) => {
  await booth(page);
  const got = await page.evaluate(async () => {
    const loud = async (is) => { const { l, r } = await window.hear(4, { wind: 0, ...is }, Array.from({ length: 6 }, (_, i) => [0.5 + i * 0.5, (s) => s.step({ on: 'tile', speed: 1.4, foot: i % 2 })])); const m = l.map((v, i) => (v + r[i]) / 2); let [first, after] = [0, 0]; for (let i = 0; i < 6; i += 1) { first += 10 ** (window.dB(m, 0.5 + i * 0.5, 0.58 + i * 0.5) / 10) * 0.08; after += 10 ** (window.dB(m, 0.66 + i * 0.5, 0.95 + i * 0.5) / 10) * 0.29; } return after / first; };
    return { yard: await loud({ among: 0 }), room: await loud({ among: 0, under: 'shop' }), tin: await loud({ among: 0, under: 'tin' }) };
  });
  expect(got.room).toBeGreaterThan(1.3 * got.yard); expect(got.tin).toBeGreaterThan(1.05 * got.yard); expect(got.room).toBeLessThan(0.045);
});

test('what is to her left is heard on the left, and farther off it is less, and duller', async ({ page }) => {
  await booth(page);
  const got = await page.evaluate(async () => {
    const car = (x, z, more = {}, yaw = 0) => window.hear(2, { ears: { x: 0, z: 0, yaw }, cars: [{ key: 1, x, z, v: 8, kind: 'saloon', ...more }] });
    const of = ({ l, r }) => { const m = l.map((v, i) => (v + r[i]) / 2); const s = window.spectrum(m.slice(window.rate)); return { side: window.dB(r, 1) - window.dB(l, 1), loud: window.dB(m, 1), dull: s.of(60, 400) / s.of(2500, 8000), turns: window.turns(m.slice(window.rate)) }; };
    const caw = async (x, z) => of(await window.hear(2, {}, [[1, (s) => s.call('caw', { x, z })]]));
    // Looking along +z, +x is on the left.
    return { left: of(await car(8, 0)), right: of(await car(-8, 0)), round: of(await car(8, 0, {}, Math.PI)), ahead: of(await car(0, 8)), far: of(await car(0, 35)), truck: of(await car(0, 8, { kind: 'truck' })), crow: [await caw(6, 1), await caw(-6, 1)] };
  });
  expect(got.left.side).toBeLessThan(-8); expect(got.right.side).toBeGreaterThan(8); expect(got.round.side).toBeGreaterThan(8); expect(Math.abs(got.ahead.side)).toBeLessThan(1.5);
  expect(got.crow[0].side).toBeLessThan(-8); expect(got.crow[1].side).toBeGreaterThan(8);
  expect(got.far.loud).toBeLessThan(got.ahead.loud - 12); expect(got.far.dull).toBeGreaterThan(got.ahead.dull * 1.3);
  // And a lorry is not a saloon.
  expect(got.truck.turns).toBeLessThan(got.ahead.turns * 0.75); expect(got.truck.loud).toBeGreaterThan(got.ahead.loud + 1.5);
});

test('an engine turns faster as the car does, and drops when it changes up', async ({ page }) => {
  await booth(page);
  const got = await page.evaluate(async () => {
    const run = []; let gear = 0; for (let v = 0; v <= 12; v += 0.1) { const r = window.M.revs(v, gear); gear = r.gear; run.push({ v, ...r }); }
    const down = []; for (let v = 12; v >= 0; v -= 0.1) { const r = window.M.revs(v, gear); gear = r.gear; down.push({ v, ...r }); }
    const own = async (v, push, more) => {
      const { l, s: is } = await window.hear(3, { own: { v, push, kind: 'jeep', ...more } }); const a = l.slice(window.rate); const s = window.spectrum(a);
      // Whether it comes round again as often as it says it does: twice in a turn of four cylinders, and every other one a little different.
      const again = (hz) => { const lag = Math.round(window.rate / hz); let [x, y] = [0, 0]; for (let k = 0; k < window.rate; k += 1) { x += a[k] * a[k + lag]; y += a[k] * a[k]; } return x / y; }; const rpm = is.state().own.rpm; const f = (rpm / 60) * 0.92;
      return { rpm, on: again(f), off: again(f * 1.31), loud: window.dB(l, 1), grit: s.of(1600, 4000) / s.of(500, 1000) };
    };
    return { run, down, idle: await own(0, 0), going: await own(3.4, 1), road: await own(11, 0.4), loose: await own(11, 0.4, { loose: 1 }) };
  });
  const ups = got.run.filter((r, i) => i && r.gear > got.run[i - 1].gear); expect(ups.length).toBeGreaterThanOrEqual(2);
  for (let i = 1; i < got.run.length; i += 1) { const [a, b] = [got.run[i - 1], got.run[i]]; if (a.gear === b.gear) expect(b.rpm).toBeGreaterThanOrEqual(a.rpm); else expect(b.rpm).toBeLessThan(a.rpm * 0.85); }
  for (const r of [...got.run, ...got.down]) { expect(r.rpm).toBeGreaterThanOrEqual(800); expect(r.rpm).toBeLessThan(4200); }
  // It does not hunt: going down through the speed it changed at, it is still in the higher one.
  for (const u of ups) expect(got.down.find((d) => Math.abs(d.v - u.v) < 0.06).gear).toBe(u.gear);
  for (const k of [got.idle, got.going]) { expect(k.on).toBeGreaterThan(0.5); expect(k.off).toBeLessThan(k.on - 0.4); }
  expect(got.going.rpm).toBeGreaterThan(got.idle.rpm * 1.8); expect(got.going.loud).toBeGreaterThan(got.idle.loud + 2);
  expect(got.loose.grit, JSON.stringify([got.loose.grit, got.road.grit])).toBeGreaterThan(got.road.grit * 6);
});

test('rain drums on the tin over her, hisses in the open, and is a long way off in a shop', async ({ page }) => {
  await booth(page);
  const got = await page.evaluate(async () => {
    const of = async (is) => { const { l, r } = await window.hear(3, { wind: 1, ...is }); const m = l.map((v, i) => (v + r[i]) / 2).slice(window.rate); const s = window.spectrum(m); return { loud: window.dB(m), high: s.of(4000, 11000) / s.of(200, 11000) }; };
    return { dry: await of({}), open: await of({ rain: 0.8 }), tin: await of({ rain: 0.8, under: 'tin' }), shop: await of({ rain: 0.8, under: 'shop' }), gust: await of({ wind: 5, leaves: 1 }) };
  });
  expect(got.open.loud).toBeGreaterThan(got.dry.loud + 3); expect(got.tin.loud).toBeGreaterThan(got.open.loud + 3); expect(got.shop.loud).toBeLessThan(got.open.loud - 6);
  expect(got.open.high).toBeGreaterThan(got.tin.high * 2); expect(got.gust.loud).toBeGreaterThan(got.dry.loud + 10);
});

test('with everything going at once it is never too loud, and it stops when nobody says that it goes on', async ({ page }) => {
  await booth(page);
  const got = await page.evaluate(async () => {
    const cars = [1, 2, 3, 4, 5, 6].map((k) => ({ key: k, x: k * 2, z: 3, v: 9, kind: 'truck' })); const all = { wind: 6, leaves: 1, rain: 1, under: 'car', own: { v: 10, push: 1, kind: 'jeep' }, crowd: { many: 30, x: 2, z: 3 }, cars };
    const cries = ['caw', 'bark', 'moo', 'baa', 'cluck', 'wings', 'pant'].map((c) => [1, (s) => s.call(c, { x: 1, z: 1 })]); const { l, r } = await window.hear(3, all, cries); let most = 0; for (const c of [l, r]) for (const v of c) most = Math.max(most, Math.abs(v));
    const left = await window.hear(5, (t) => (t < 1.5 ? all : null)); return { most, during: window.dB(left.l, 0.8, 1.5), after: window.dB(left.l, 4.2, 5) };
  });
  expect(got.most).toBeLessThan(0.62); expect(got.during).toBeGreaterThan(-35); expect(got.after).toBeLessThan(got.during - 45);
  // And a hen that clucks when it has been told to be quiet clucks to nobody.
  const said = await page.evaluate(async () => { const { s } = await window.hear(1, {}, [[0.5, (q) => { q.hush(); q.call('cluck', { x: 1, z: 1 }); }]]); return s.state().calls; });
  expect(said).toEqual({});
});

/* -------------------------------------------------------------------- */

const SAVE_KEY = 'farmLife3dSave_v1';
const long = Date.now() + 9e8;
const some = (n) => Array.from({ length: n }, (_, i) => ({ id: 10 + i, state: 'hungry', feedAt: null }));
const home = () => ({
  coins: 100, day: 9, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, unlockedPlots: 16, plots: Array.from({ length: 16 }, (_, i) => (i < 2 ? { crop: 'wheat', plantedAt: Date.now() / 1000 - 9e5, spoilsAt: null } : { crop: null, plantedAt: null })), pasture: true,
  cows: [], chickens: some(2), sheep: [], dogs: [], cats: [], nextAnimalId: 99, inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 }, stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 }, muted: false, natureOn: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: long, lastSeenAt: Date.now(), nextWolfRaidAt: long, nextPestRaidAt: long,
});
async function load(page, more = {}, address = '/') {
  await page.setViewportSize({ width: 360, height: 420 });
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, { ...home(), ...more }]);
  await page.route('**/people/*', (r) => r.abort());
  await page.goto(address);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => {
    const s = window.Farm3DScene; window.put = (x, z) => s.putHerAt(...s.yardPoint(x, z)); window.after = (ms) => new Promise((r) => setTimeout(r, ms));
    /** So many metres of walking, and what her feet were heard to be on. However far
        one picture takes her there is one step to be heard in it: `told` is the metres less that. */
    window.walk = async (dx, dz, metres) => { const [a, was] = [s.farmerAt(), s.heard()?.steps ?? {}]; s.drive(dx, dz); const give = performance.now() + 20000; let went = 0; let told = 0; let p = a; while (went < metres && performance.now() < give) { await new Promise(requestAnimationFrame); const q = s.farmerAt(); const d = Math.hypot(q.x - p.x, q.z - p.z); went += d; told += Math.min(d, 0.9); p = q; } s.drive(0, 0); await window.after(250); const now = s.heard()?.steps ?? {}; const on = {}; for (const [k, v] of Object.entries(now)) if (v > (was[k] ?? 0)) on[k] = v - (was[k] ?? 0); return { went, told, on, steps: Object.values(on).reduce((x, y) => x + y, 0) }; };
  });
}
const touch = async (page) => { await page.mouse.click(4, 4); await page.waitForFunction(() => window.Farm3DScene.heard()?.on, null, { timeout: 20_000 }); };

test('not a sound before the page is touched; then the yard; and none at another tab, or with it switched off', async ({ page }) => {
  await load(page);
  await page.waitForTimeout(500); expect(await page.evaluate(() => window.Farm3DScene.heard())).toBeNull();
  await touch(page);
  expect((await page.evaluate(() => window.Farm3DScene.heard())).air.leaves).toBeGreaterThan(0);
  const quiet = (yes) => expect.poll(() => page.evaluate(() => !window.Farm3DScene.heard().on), { timeout: 15_000 }).toBe(yes);
  await page.evaluate(() => document.querySelector('.tab-btn[data-tab="market"]').click()); await quiet(true);
  await page.evaluate(() => document.querySelector('.tab-btn[data-tab="farm"]').click()); await quiet(false);
  await page.evaluate(() => { state.natureOn = false; }); await quiet(true);
  await page.evaluate(() => { state.natureOn = true; }); await quiet(false);
  await page.evaluate(() => { state.muted = true; }); await quiet(true);
});

test('a browser that will not have it goes on without, and draws as it did', async ({ page }) => {
  await page.addInitScript(() => { AudioContext.prototype.createConvolver = () => { throw new Error('no such thing here'); }; });
  const warned = []; page.on('console', (m) => { if (/nothing to hear/.test(m.text())) warned.push(m.text()); }); const broke = []; page.on('pageerror', (e) => broke.push(e.message));
  await load(page); await page.mouse.click(4, 4); await expect.poll(() => warned.length, { timeout: 15_000 }).toBe(1);
  const drawn = await page.evaluate(async () => { const s = window.Farm3DScene; await window.after(400); return { calls: s.drawCost().calls, heard: s.heard(), ...(await window.walk(0, 1, 1)) }; });
  expect(drawn.calls).toBeGreaterThan(5); expect(drawn.heard).toBeNull(); expect(drawn.went).toBeGreaterThanOrEqual(1); expect(warned.length).toBe(1); expect(broke).toEqual([]);
});

test('her feet are heard on what they are on, and as often as they come down', async ({ page }) => {
  await load(page); await touch(page);
  const under = await page.evaluate(() => { const s = window.Farm3DScene; const at = (x, z) => s.groundUnder(...s.nino7At(x, z)); return { bed: at(-9.8, -12), garage: at(-0.1, -4.75), byre: at(8.5, 0), path: at(-5.3, -4.6), grass: at(3.4, 4.6), street: at(-6.8, 15 + 4) }; });
  expect(under).toEqual({ bed: 'soil', garage: 'paving', byre: 'straw', path: 'earth', grass: 'grass', street: 'asphalt' });
  // Along the street, and it is the street all the way.
  const got = await page.evaluate(async () => { const s = window.Farm3DScene; s.putHerAt(...s.nino7At(-6.8, 19)); await window.after(300); return window.walk(1, 0, 6); });
  expect(got.went).toBeGreaterThan(5.5);
  // As long as a step is, at any pace she has: and there may be all but one more than was heard, for it is only four or five of them.
  expect(got.told / got.steps).toBeGreaterThan(0.45); expect(got.told / (got.steps + 1)).toBeLessThan(1.5);
  // Winter lies on the grass, and not on what is driven over.
  const winter = await page.evaluate(() => { const s = window.Farm3DScene; const of = (x, z) => s.groundUnder(...s.nino7At(x, z)); const days = []; for (let d = 1; d < 40; d += 1) { state.day = d; if (window.Farm3DBridge.currentSeason() === 'winter') { days.push(of(3.4, 4.6), of(-6.8, 19), of(-0.1, -4.75)); break; } } return days; });
  expect(winter).toEqual(['snow', 'asphalt', 'paving']);
});

test('with the eyes shut, one can tell the town from the yard', async ({ page }) => {
  // Where she is and what is about is the game's; and it is heard in the booth.
  await load(page); await touch(page);
  const kept = await page.evaluate(async () => {
    const s = window.Farm3DScene; const o = {}; for (const [name, x, z] of [['beds', ...s.yardPoint(0, -1)], ['path', ...s.nino7At(2.8, 7)], ['bazaar', -170.1, -85.1], ['square', -149.5, -170.1], ['verge', -77.3, -116]]) { s.putHerAt(x, z, 0); await window.after(1400);
      // She is there from one moment to the next, and those who are about come walking.
      for (let i = 0; i < 100 && name === 'bazaar' && !(s.ears().crowd?.many > 4); i += 1) await window.after(100);
      const is = s.ears(); o[name] = { ...is, ears: { ...is.ears }, own: null, cars: is.cars.map((c, i) => ({ ...c, key: i })) }; }
    return o;
  });
  await page.unrouteAll({ behavior: 'ignoreErrors' }); await booth(page);
  const mid = await page.evaluate(async (places) => { const o = {}; for (const [k, is] of Object.entries(places)) { const { l, r } = await window.hear(2.5, is); const s = window.spectrum(l.map((v, i) => (v + r[i]) / 2).slice(window.rate)); o[k] = [[350, 3000], [5000, 11000]].map((f) => +(10 * Math.log10(s.of(...f))).toFixed(1)); } return o; }, kept);
  // Leaves in the yard, and next to none anywhere in the town, whether or not there is a car about; and people at the bazaar.
  const { beds, path, bazaar, square, verge } = mid; const said = JSON.stringify(mid);
  expect(Math.min(beds[1], path[1]), said).toBeGreaterThan(Math.max(bazaar[1], square[1], verge[1]) + 7); expect(bazaar[0], said).toBeGreaterThan(Math.max(beds[0], path[0]) + 5);
  test.info().annotations.push({ type: 'heard', description: said });
});

test('she hears her own engine while she is in the car, and the street from where it is', async ({ page }) => {
  await load(page); await touch(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const o = {}; s.putHerAt(...s.nino7At(-6.8, 17.5)); await window.after(600); o.before = s.heard().own; o.cars = [];
    for (let i = 0; i < 12; i += 1) { await window.after(120); const [h, at, list] = [s.heard(), s.farmerAt(), s.khoniTraffic().cars]; o.cars.push({ heard: h.cars.map((c) => c.d), really: list.map((c) => Math.hypot(c.x - at.x, c.z - at.z)).filter((d) => d < 55).sort((a, b) => a - b) }); }
    s.board(); await window.after(500); o.idle = s.heard().own; s.drive(0, 1);
    // By what it has got to and not by the clock: a machine that draws five pictures a second gets there later.
    for (let i = 0; i < 40 && !(o.going?.rpm > 1200); i += 1) { await window.after(200); o.going = s.heard().own; }
    s.drive(0, 0); await window.after(2500); s.alight(); for (let i = 0; i < 20 && (o.after = s.heard().own); i += 1) await window.after(200); return o;
  });
  expect(got.before).toBeNull(); expect(got.after).toBeNull(); expect(got.idle.rpm).toBeLessThan(1000); expect(got.going.rpm).toBeGreaterThan(1200);
  const heard = got.cars.filter((c) => c.really.length); expect(heard.length).toBeGreaterThan(0);
  for (const { heard: h, really } of heard) { expect(h.length).toBeGreaterThanOrEqual(Math.min(3, really.length)); expect(Math.abs(h[0] - really[0])).toBeLessThan(6); }
});

test('a shop has a floor of its own, and shuts the wind out', async ({ page }) => {
  await load(page); await touch(page);
  const got = await page.evaluate(async () => { const s = window.Farm3DScene; s.travel('country'); await window.after(700); const o = { ok: s.enter('grocer') };
    for (let i = 0; i < 40; i += 1) { await window.after(150); if (i > 3 && s.heard().air.leaves === 0) break; } // it dies away, and by pictures
    o.on = s.groundUnder(); o.leaves = s.heard().air.leaves; return o; });
  expect(got).toEqual({ ok: true, on: 'wood', leaves: 0 });
});

test('crows are heard from where they are, and the dog when it is after the wolf', async ({ page }) => {
  await load(page, { sheep: some(1), dogs: [{ id: 40, state: 'producing', feedAt: Date.now() }] }); await touch(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; s.putHerAt(...s.nino7At(-5.3, -8.6)); await window.after(400);
    const raid = (key, luck) => { state[key] = Date.now(); const dice = Math.random; Math.random = () => luck; try { updateRaids(); } finally { Math.random = dice; } };
    const watch = async () => { let near = 99; for (let i = 0; i < 40 && (i < 12 || s.raidState()); i += 1) { s.raidAhead(1); await window.after(40); const c = s.heard().lastCall; if (c?.what === 'caw') near = Math.min(near, c.d); } return { ...s.heard(), near }; };
    raid('nextPestRaidAt', 0.999); const crows = await watch();
    // They caw when they like, and one time in twelve not once while they are down: so another lot, then.
    for (let more = 0; more < 4 && !(crows.near < 16); more += 1) { raid('nextPestRaidAt', 0.999); crows.near = Math.min(crows.near, (await watch()).near); }
    raid('nextWolfRaidAt', 0); return { crows, wolf: await watch() };
  });
  expect(got.crows.calls.caw).toBeGreaterThan(0); expect(got.crows.calls.wings).toBeGreaterThan(0); expect(got.crows.near).toBeLessThan(16); // over the bed, and she is by it
  expect(got.wolf.calls.bark).toBeGreaterThan(0);
});
