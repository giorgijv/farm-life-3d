/* At the wheel with two thumbs (wheel.js, and buildPedals in thumbs.js): what the
   car does by itself, and what it leaves to them. The hand that drives here is out
   by as much as a hand is: a quarter of a second late, and a corner is asked for a
   good deal too soon or too late. Nobody waits for it: see driveAhead in scene.js. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const KEY = 'farmLife3dSave_v1';
const save = {
  coins: 500, day: 3, hour: 11, clock: 'khoni', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 4,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })),
  pasture: false, cows: [], chickens: [], sheep: [], nextAnimalId: 1, inventory: { wheat: 9, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'green_thumb'], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8,
};
async function load(page, { empty = true } = {}) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [KEY, { ...save, lastSeenAt: Date.now() }]);
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }));
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => window.Farm3DScene.solidsReady());
  await page.waitForFunction(() => !!window.Farm3DScene.khoniPlates(), null, { timeout: 60_000 }); // and with it the help there is (outthere.js)
  if (empty) await page.evaluate(() => { window.Farm3DScene.khoniTrafficOut(true); window.Farm3DScene.khoniFolkOut(true); });
  await page.evaluate(() => window.Farm3DScene.board());
}
const car = (page) => page.evaluate(() => window.Farm3DScene.car());
/** Fingers, each with the name it keeps for as long as it is down. */
async function fingers(page) {
  const cdp = await page.context().newCDPSession(page); const on = new Map();
  const say = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...on].map(([id, [x, y]]) => ({ x, y, id })) });
  return {
    down: async (id, x, y) => { on.set(id, [x, y]); await say('touchStart'); },
    move: async (id, x, y) => { on.set(id, [x, y]); await say('touchMove'); },
    up: async (id) => { const [x, y] = on.get(id); on.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x, y, id }] }); },
  };
}
const middle = async (page, what) => { const b = await page.locator(what).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };

test('it keeps to the right by itself, goes round the corner that is meant, and stops at the end of a road', async ({ page }) => {
  await page.route('**/bare.html', async (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto('/bare.html');
  const got = await page.evaluate(async () => {
    const [{ buildWheel }, { turned }] = await Promise.all([import('/wheel.js'), import('/thumbs.js')]);
    const line = (a, b, n = 20) => Array.from({ length: n + 1 }, (_, i) => ({ x: a[0] + ((b[0] - a[0]) * i) / n, z: a[1] + ((b[1] - a[1]) * i) / n }));
    const H = 2.4; const roads = [['S', [0, -40], [0, 0]], ['N', [0, 0], [0, 30]], ['W', [-30, 0], [0, 0]], ['E', [0, 0], [30, 0]]].map(([id, a, b]) => ({ id, half: H, top: 9, samples: line(a, b) }));
    // Heading north, which is +z here, so that the right of it is -x.
    const run = (asks, { x = -0.4, z = -30, s = 9, speed = 5, on = roads, clear, see } = {}) => {
      const w = buildWheel(on); const c = { x, z, heading: 0, speed }; let off = 0; let slow = 99;
      for (let t = 0; t < s; t += 1 / 30) {
        const r = w.help({ ...c, steer: asks(c) }, clear); c.speed = r.top < c.speed ? Math.max(r.top, c.speed - 0.7) : Math.min(r.top, c.speed + 0.25); see?.(c);
        c.heading -= (r.steer * 1.5 * Math.min(1, c.speed / 3)) / 30; c.x += (Math.sin(c.heading) * c.speed) / 30; c.z += (Math.cos(c.heading) * c.speed) / 30; if (c.z > -4) slow = Math.min(slow, c.speed);
        for (const [u, v] of [[-0.7, 0.85], [0.7, 0.85], [-0.7, -0.85], [0.7, -0.85]]) { const [px, pz] = [c.x + Math.cos(c.heading) * u + Math.sin(c.heading) * v, c.z - Math.sin(c.heading) * u + Math.cos(c.heading) * v]; if (Math.abs(px) > H && Math.abs(pz) > H) off += 1; }
      }
      return { ...c, off, slow };
    };
    const until = (from, sign) => { let done = false; return (c) => { if (Math.abs(c.heading) > 1.2) done = true; return c.z > -from && !done ? sign * 0.7 : 0; }; };
    const back = (() => { const w = buildWheel(roads); const c = { x: -1, z: -10, heading: 0.3 }; for (let t = 0; t < 4; t += 1 / 30) { const r = w.back({ ...c, steer: 0 }); c.heading += (r.steer * 1.5) / 30; c.x -= (Math.sin(c.heading) * 3) / 30; c.z -= (Math.cos(c.heading) * 3) / 30; } return c; })();
    return {
      on: run(() => 0, { s: 4 }), right: [9, 6, 3].map((k) => run(until(k, 1), { s: 6 })), left: [9, 6, 3].map((k) => run(until(k, -1), { s: 6 })), end: run(() => 0, { s: 12 }), out: run(() => 1, { z: -25, s: 1.2 }), back,
      held: run((c) => (c.z > -6 ? 0.7 : 0), { s: 7 }), 
      // Round into the one to the right and on to the end of it with the wheel still over, where there is another to the right.
      waits: run((c) => (c.z > -6 ? 0.7 : 0), { s: 14, on: [...roads.filter((r) => 'SW'.includes(r.id)), { id: 'R', half: H, top: 9, samples: line([-30, 0], [-30, -40]) }] }),
      // Stood at the end of one, half round into the next, with the wheel over again.
      half: (() => { const on = roads.filter((r) => 'SE'.includes(r.id)); const w = buildWheel(on); w.help({ x: -1.2, z: -9, heading: 0, speed: 5, steer: 0 }); const c = { x: 0.2, z: -0.6, heading: 1.2, speed: 0 }; return ['', '', ''].map(() => { const r = w.help({ ...c, steer: -0.7 }); return r.top; }).pop(); })(),
      // Over the end of one, if that is what is meant.
      over: (() => { const w = buildWheel(roads.filter((r) => r.id === 'S')); const c = { x: -1.2, z: -0.6, heading: 0, speed: 0, steer: 0 }; const [a, b] = [w.help(c), w.help({ ...c, over: true })]; return [a.top, a.ends, b.top, b.ends]; })(),
      // Something stood where she would have gone.
      round: (() => { let least = -9; const { off } = run(() => 0, { s: 4, clear: (p) => Math.hypot(p.x + 1.4, p.z + 15) > 1.6, see: (c) => { if (Math.abs(c.z + 15) < 1) least = Math.max(least, c.x); } }); return { least, off }; })(),
      // A lane, just wide enough, that goes round to the right.
      lane: (() => { const arc = Array.from({ length: 9 }, (_, i) => ({ x: -5 + 5 * Math.cos((i * Math.PI) / 16), z: 5 * Math.sin((i * Math.PI) / 16) })); let most = 0; const c = run(() => 0, { s: 7, on: [{ id: 'L', half: 1.6, top: 6.5, samples: [...line([0, -30], [0, 0]).slice(0, -1), ...arc, ...line([-5, 5], [-30, 5]).slice(1)] }], see: (k) => { most = Math.max(most, k.z < 0 ? Math.abs(k.x) : k.x > -5 ? Math.abs(Math.hypot(k.x + 5, k.z) - 5) : Math.abs(k.z - 5)); } }); return { most, x: c.x }; })(), nudge: run((c) => (c.z > -25 ? 0.2 : 0), { s: 3 }), thumb: [turned(0), turned(4), turned(-80), turned(30)],
    };
  });
  expect(got.on.x).toBeCloseTo(-1.2, 1); expect(got.on.heading).toBeCloseTo(0, 1); // the middle of its own side
  for (const r of got.right) { expect(r.off).toBe(0); expect(r.x).toBeLessThan(-6); expect(r.z).toBeCloseTo(-1.2, 0); expect(r.slow).toBeLessThan(4.5); }
  for (const r of got.left) { expect(r.off).toBe(0); expect(r.x).toBeGreaterThan(5); expect(r.z).toBeCloseTo(1.2, 0); }
  expect(got.end.speed).toBeLessThan(0.1); expect(got.end.z).toBeGreaterThan(27); expect(got.end.z).toBeLessThan(30); // and no further, with nobody's thumb on it
  expect(got.out.off).toBeGreaterThan(0); expect(got.out.x).toBeLessThan(-2.6); // right over is off the road, where there is no other
  expect(got.back.x).toBeLessThan(-0.6); expect(got.back.x).toBeGreaterThan(-1.7); expect(Math.abs(got.back.heading)).toBeLessThan(0.1);
  expect(got.held.off).toBe(0); expect(got.held.x).toBeLessThan(-6); // one turn of the wheel is one corner, however long it is held
  expect(got.waits.z).toBeLessThan(-8); expect(got.waits.x).toBeLessThan(-28); // stood at the end of one with the wheel over, that is which way
  expect(got.half).toBeGreaterThan(2); // and it goes
  expect(got.over[0]).toBeLessThan(1); expect(got.over[1]).toBe(true); expect(got.over[2]).toBeGreaterThan(5); expect(got.over[3]).toBe(false);
  expect(got.round.least).toBeGreaterThan(-0.9); expect(got.round.off).toBe(0);
  expect(got.lane.x).toBeLessThan(-11); expect(got.lane.most).toBeLessThan(0.6);
  expect(got.nudge.off).toBe(0); expect(got.nudge.x).toBeLessThan(got.on.x + 0.05); // a little is a little over, and still on it
  expect(got.thumb[0]).toBeCloseTo(0); expect(got.thumb[1]).toBeCloseTo(0); expect(got.thumb[2]).toBe(-1); expect(got.thumb[3]).toBeGreaterThan(0.2); expect(got.thumb[3]).toBeLessThan(0.43);
});

test('from number 7 to the bazaar and back, with a hand that is out by as much as a hand is', async ({ page }) => {
  await load(page, { empty: false });
  const trips = await page.evaluate(() => {
    const S = window.Farm3DScene; const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const g = S.khoniStreets(); const E = g.edges.filter((e) => !e.beyond); const gate = S.nino7().gate; const stop = S.khoniCentre().stop;
    const near = (x, z) => { let b = null; for (const e of E) e.pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (!b || d < b.d) b = { d, e, i }; }); return b; };
    // The shortest way by the streets.
    const [a, b] = [near(gate.x, gate.z), near(stop.x, stop.z)]; const D = {}; const from = {}; const left = new Set(g.nodes.map((n) => n.id)); for (const n of left) D[n] = Infinity;
    D[a.e.a] = (a.i / a.e.pts.length) * a.e.length; D[a.e.b] = a.e.length - D[a.e.a];
    while (left.size) { let u = null; for (const n of left) if (u === null || D[n] < D[u]) u = n; left.delete(u); for (const e of E) { const v = e.a === u ? e.b : e.b === u ? e.a : null; if (v && D[u] + e.length < D[v]) { D[v] = D[u] + e.length; from[v] = [u, e]; } } }
    const at = (b.i / b.e.pts.length) * b.e.length; let c = D[b.e.a] + at < D[b.e.b] + b.e.length - at ? b.e.a : b.e.b;
    let way = c === b.e.a ? b.e.pts.slice(0, b.i + 1) : b.e.pts.slice(b.i).reverse(); while (from[c]) { const [u, e] = from[c]; way = [...(e.a === u ? e.pts : [...e.pts].reverse()), ...way]; c = u; }
    way = [...(c === a.e.a ? a.e.pts.slice(0, a.i + 1).reverse() : a.e.pts.slice(a.i)), ...way]; way = way.filter((p, i) => !i || Math.hypot(p[0] - way[i - 1][0], p[1] - way[i - 1][1]) > 0.01);
    const trips = [];
    for (let run = 0; run < 2; run += 1) for (const pts of [way, [...way].reverse()]) {
      let sd = 11 + run * 17; const rnd = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
      const F = [0]; for (let i = 1; i < pts.length; i += 1) F.push(F[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = F[F.length - 1];
      const P = (s) => { let i = 1; while (i < pts.length - 1 && F[i] < s) i += 1; const l = F[i] - F[i - 1]; const f = Math.min(1, Math.max(0, (s - F[i - 1]) / l)); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f, (pts[i][0] - pts[i - 1][0]) / l, (pts[i][1] - pts[i - 1][1]) / l]; };
      let s = 3; const [x, z, dx, dz] = P(s); const h = Math.atan2(dx, dz); S.khoniTrafficOut(true); /* or there is somebody where it is to stand, and it stays where it was, the wrong way round */ const put = S.putCarAt(x - Math.cos(h) * 0.6, z + Math.sin(h) * 0.6, h); S.khoniTrafficOut(false); let stood = 0; let still = 0; let longest = 0; const seen = []; let steer = 0; let slip = 0; let off = 0; let used = 0; let steps = 0;
      const took = S.driveAhead(240, () => {
        const c2 = S.car(); for (let k = s; k < Math.min(L, s + 5); k += 0.25) { const p = P(k); const q = P(s); if (Math.hypot(p[0] - c2.x, p[1] - c2.z) < Math.hypot(q[0] - c2.x, q[1] - c2.z)) s = k; }
        if (s > L - 4 || Math.hypot(P(s)[0] - c2.x, P(s)[1] - c2.z) > 14) return false;
        steps += 1; if (S.wheelsOff()) off += 1; if (Math.abs(c2.speed) < 0.3) { stood += 1 / 30; still += 1 / 30; longest = Math.max(longest, still); } else still = 0;
        slip = (slip + (rnd() - 0.5) * 0.05) * 0.985; const m = P(Math.min(L, s + 4.5 + c2.speed * 0.5)); const o = S.khoniOnRoad(m[0] - m[3] * 0.9, m[1] + m[2] * 0.9, -0.9) ? 0.9 : 0.2; // on its own side, where there is room for two
        seen.push(-wrap(Math.atan2(m[0] - m[3] * o - c2.x, m[1] + m[2] * o - c2.z) - c2.heading)); const saw = seen[Math.max(0, seen.length - 9)] + slip;
        const aim = Math.abs(saw) > 0.4 ? Math.sign(saw) * Math.min(1, 0.55 + Math.abs(saw) * 0.5) : Math.abs(saw) > 0.2 ? saw * 0.8 : 0; steer += Math.max(-0.12, Math.min(0.12, aim - steer)); if (Math.abs(steer) > 0.05) used += 1;
        S.handDrive({ steer, pedal: 1 }); return true;
      });
      trips.push({ put, longest, left: Math.round(L - s), off: off / 30, took: took - stood, stood, used: used / steps, L });
    }
    return trips;
  });
  expect(trips).toHaveLength(4);
  /* Whom she meets on the way is another matter every time: in 640 trips she stood for
     twelve seconds at the longest, and one in fifty took as long as this. */
  for (const t of trips) { expect(t.put).toBe(true); expect(t.left).toBeLessThan(5); expect(t.longest).toBeLessThan(40); expect(t.off).toBeLessThan(12); /* going round whoever she has waited for */ expect(t.L).toBeGreaterThan(200); }
  expect(trips.map((t) => t.took).sort((a, b) => a - b)[1]).toBeLessThan(72);
  expect(trips.reduce((a, t) => a + t.used, 0) / 4).toBeLessThan(0.5); // most of the way it is left alone
  expect(trips.filter((t) => t.off === 0).length).toBeGreaterThan(1); // somebody may have had to be gone round
});

/* One trip in thirteen ended for good at some corner of the way: she waited for somebody
   who was waiting for her. Who that was, one after the other, and how long it takes now. */
test('whoever is in the way of her car is not in it for ever: somebody on foot, a cow, a dog, a car nose to nose with a queue behind it, and two that are in one another\'s', async ({ page }) => {
  const lend = async (file, from, to) => page.route(`**/${file}`, async (r) => { const res = await r.fetch(); const was = await res.text(); if (was.split(from).length !== 2) throw new Error(`${file}: ${from}`); await r.fulfill({ response: res, body: was.replace(from, to) }); });
  await lend('people.js', 'const people = [];', 'const people = []; (window.folk ??= []).push(people);'); await lend('strays.js', 'const list = [];', 'const list = window.herd = [];');
  /* One parked at the side of St. Nino Street, of the test's own: whether the town leaves one
     there is by the dice, and they fall differently with every house that is built. */
  const own = "((e, k) => { const q = e.samples.find((n) => n.s > 41); const o = e.half + k.wide + 0.08; return { kind: 'saloon', x: q.x + q.nx * o, z: q.z + q.nz * o, yaw: Math.atan2(q.nz, -q.nx), paint: PAINT.saloon[0] }; })(streets.edges.find((e) => e.id === 'NIN-Y'), KINDS.saloon)";
  await page.route('**/traffic.js', async (r) => { const res = await r.fetch(); let text = await res.text();
    for (const [from, to] of [['const out = [...centre.station.parked, ...besides];', `const out = [...centre.station.parked, ...besides, ${own}];`],
      ['const cars = [];', 'const cars = window.town = []; window.put = (...a) => put(...a); window.claim = (...a) => claim(...a); window.lanes = () => lanes;']]) { if (text.split(from).length !== 2) throw new Error(`traffic.js: ${from}`); text = text.replace(from, () => to); }
    await r.fulfill({ response: res, body: text }); });
  await load(page, { empty: false });
  const got = await page.evaluate(() => {
    const S = window.Farm3DScene; const { town, put, herd } = window; const folk = window.folk.find((l) => l.length === S.khoniPeople().who.length); const out = {};
    let [go, come] = [1, -1].map((dir) => window.lanes().filter((l) => l.edge?.id === 'NIN-Y').find((l) => { const [p, q] = l.pts; return Math.sign(q.z - p.z) === -dir; }));
    const at = (l, s) => { let i = 1; while (i < l.pts.length - 1 && l.pts[i].s < s) i += 1; const [p, q] = [l.pts[i - 1], l.pts[i]]; const f = (s - p.s) / (q.s - p.s); return { x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f, yaw: Math.atan2(q.x - p.x, q.z - p.z) }; };
    const by = (l) => S.khoniTraffic().parkedAt.find((p) => l.pts.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 2.4) && Math.cos(p.yaw - at(l, 9).yaw) > 0.9); // on that side of it
    if (!by(go)) [go, come] = [come, go]; const parked = by(go); // hers is the way on which one is parked
    /* With the pedal down: how long until she is `far` on from where she stood, and how far
       back she and each of those has been meanwhile. */
    const drive = (far, those = [], long = 60, look = () => {}) => {
      const c0 = S.car(); const [s, k] = [Math.sin(c0.heading), Math.cos(c0.heading)]; const along = (o) => (o.x - c0.x) * s + (o.z - c0.z) * k; const was = those.map(along); const back = [0, ...those.map(() => 0)]; let near = 99;
      const took = S.driveAhead(long, () => { const c = S.car(); back[0] = Math.max(back[0], -along(c)); those.forEach((o, i) => { back[i + 1] = Math.max(back[i + 1], along(o) - was[i]); }); if (those[1]) near = Math.min(near, Math.hypot(those[0].x - those[1].x, those[0].z - those[1].z)); look(); if (along(c) > far) return false; S.handDrive({ steer: 0, pedal: 1 }); return true; });
      S.handDrive({ steer: 0, pedal: 0 }); return { took, back, near };
    };
    /* Between her and one that is parked at the side: there is no getting out of the way on
       that side. As the two of them stood when a boy was there for four minutes. */
    const beside = () => { S.khoniTrafficOut(true); const near = go.pts.reduce((a, p) => (Math.hypot(p.x - parked.x, p.z - parked.z) < Math.hypot(a.x - parked.x, a.z - parked.z) ? p : a)); const { yaw } = at(go, near.s); const [sn, cs] = [Math.sin(yaw), Math.cos(yaw)];
      const spot = (d, o, from) => ({ x: from.x + sn * d - cs * o, z: from.z + cs * d + sn * o }); const p = spot(-1.98, -2.09, parked); return { put1: S.putCarAt(p.x, p.z, yaw), spot: (d, o) => spot(d, o, p) }; };
    const alone = () => { folk.length = 0; herd.length = 0; };
    S.khoniStraysAnew(); S.khoniPeopleRun(0.2); const [cow, dog] = ['cow', 'dog'].map((k) => herd.find((b) => b.kind === k)); const who = folk.find((p) => p.do === 'walk' && !p.exit && !p.enter);
    { const { put1, spot } = beside(); folk.splice(0, folk.length, who); herd.length = 0; Object.assign(who, spot(1.6, 1.05)); out.foot = { put1, ...drive(5) }; }
    /* A cow standing there; one bent on going through under her car, whatever it is told; a dog,
       that gets out on the open side of the road and not at the parked one; and one that
       does not stop half way because she moves. */
    for (const [name, b, d, o, on] of [['cow', cow, 2.4, 0.9], ['bent', cow, 1.75, 0.75, true], ['dog', dog, 1.4, 0.3], ['half', dog, 2.6, 1.2]]) {
      const { put1, spot } = beside(); alone(); herd.push(Object.assign(b, spot(d, o), { do: on ? 'walk' : 'stand', until: 1e9, way: null, leg: 0, lie: 0, mate: 0, goes: 0, pinned: 0, v: 0, yaw: S.car().heading }));
      const c0 = S.car(); let over = 0; out[name] = { put1, ...drive(5, [], 60, () => { if (on && !b.goes) { b.do = 'walk'; b.way = [spot(-9, 0)]; b.leg = 0; } over = Math.max(over, (c0.x - b.x) * Math.cos(c0.heading) - (c0.z - b.z) * Math.sin(c0.heading) - o); }) }; out[name].over = over;
    }
    // And nose to nose, on the wrong side of the road: with room behind it, with another behind it, and with no room behind either.
    const LONG = 1.76; const long = (c) => c.k.long;
    for (const [name, s, more] of [['room', 16, 0], ['queue', 16, 1], ['none', 0, 1]]) {
      S.khoniTrafficOut(true); alone(); const those = []; if (more) those.push(put(come, s || 0.05, 'hatch')); const first = put(come, s + (more ? long(those[0]) * 2 + 0.5 : 0), 'hatch'); those.unshift(first); for (const c of those) c.v = 0;
      const p = at(come, first.s + long(first) + LONG + 0.4); const put1 = S.putCarAt(p.x, p.z, p.yaw + Math.PI); out[name] = { put1, ...drive(9, those) };
    }
    /* And two of the town's own: one out over the middle, past the parked one, with hers
       close behind it, and one already standing where that means to go. She only looks on.
       Three times, for who goes back is by the dice. */
    out.two = { put1: true, took: 0, gives: 0 };
    for (let i = 0; i < 3; i += 1) { S.khoniTrafficOut(true); alone(); const near = go.pts.reduce((a, p) => (Math.hypot(p.x - parked.x, p.z - parked.z) < Math.hypot(a.x - parked.x, a.z - parked.z) ? p : a)); const a = put(go, near.s - 0.5, 'hatch'); a.off = a.wantOff = 1; a.out = 0; window.claim(a, 1, 9);
      const q = at(go, near.s + 4.6); const b = put(come, come.pts.reduce((m, p) => (Math.hypot(p.x - q.x, p.z - q.z) < Math.hypot(m.x - q.x, m.z - q.z) ? p : m)).s, 'hatch', { past: window.lanes().flatMap((l) => (l.next ?? []).filter((n) => n.to === come).map((n) => [n, l]))[0] }); a.v = b.v = 0;
      const p = at(go, a.s - long(a) - LONG - 0.6); const put1 = S.putCarAt(p.x, p.z, p.yaw); const [s, k] = [Math.sin(p.yaw), Math.cos(p.yaw)];
      const took = S.driveAhead(60, () => { S.handDrive({ steer: 0, pedal: 0 }); alone(); // or it is a cow that they are waiting for
         return (a.x - b.x) * s + (a.z - b.z) * k < 1; }); out.two = { put1: put1 && out.two.put1, took: Math.max(out.two.took, took), gives: out.two.gives + (a.gives ?? 0) }; }
    return out;
  });
  for (const it of Object.values(got)) expect(it.put1).toBe(true);
  for (const [who, most] of [['foot', 6], ['cow', 22], ['bent', 22], ['dog', 5.4], ['half', 3], ['room', 14], ['queue', 16], ['none', 28], ['two', 40]]) expect(got[who].took, who).toBeLessThan(most);
  expect(got.dog.over).toBeLessThan(0.3);
  expect(got.room.back[1]).toBeGreaterThan(1); for (const by of [1, 2]) expect(got.queue.back[by]).toBeGreaterThan(1); // they make room, the one behind as well
  expect(got.none.back[0]).toBeGreaterThan(1); expect(got.none.back[1]).toBeLessThan(0.3); // and where they cannot, she does
  expect(got.two.gives).toBe(0); // the one behind the stretch it was promised is not the one to go back
  for (const both of [got.queue, got.none]) expect(both.near).toBeGreaterThan(2.5); // and not into one another
});

test('every corner in Khoni from every way in, asked for too soon or too late, and every street of it both ways', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const { buildWheel } = await import('/wheel.js'); const S = window.Farm3DScene; const g = S.khoniStreets(); const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const TOP = { highway: 12, main: 11, street: 9, lane: 6.5, yard: 4.5 }; const roads = g.edges.map((e) => ({ id: e.id, half: e.half, top: TOP[e.cls], samples: e.pts.map(([x, z]) => ({ x, z })) })); const of = (id) => g.edges.find((e) => e.id === id);
    let [n, right, clean] = [0, 0, 0];
    for (const node of g.nodes) { const all = node.edges.map(of); if (all.length < 3) continue; for (const a of all) for (const b of all) {
      if (a === b || a.beyond || b.beyond || a.length < 14 || b.length < 14) continue;
      const inn = (a.b === node.id ? a.pts : [...a.pts].reverse()).slice(-10); const out = (e) => (e.a === node.id ? e.pts : [...e.pts].reverse()); const h0 = Math.atan2(inn[1][0] - inn[0][0], inn[1][1] - inn[0][1]); const [p, q] = [inn[inn.length - 3], inn[inn.length - 1]]; const end = Math.atan2(q[0] - p[0], q[1] - p[1]);
      const by = (e) => { const o = out(e); const k = o[Math.min(o.length - 1, 4)]; return -wrap(Math.atan2(k[0] - o[0][0], k[1] - o[0][1]) - end); }; const turn = by(b); if (Math.abs(turn) < 0.6 || Math.abs(turn) > 2.2 || all.filter((e) => e !== a && by(e) * turn > 0 && Math.abs(by(e)) > 0.45).length > 1) continue;
      const w = buildWheel(roads, { half: 0.75 }); const c = { x: inn[0][0] - Math.cos(h0) * a.half * 0.4, z: inn[0][1] + Math.sin(h0) * a.half * 0.4, heading: h0, speed: 5 }; const from = 4 + ((n * 7) % 5); let off = 0; let landed = null; let done = false; n += 1;
      for (let t = 0; t < 14; t += 1 / 30) {
        const to = Math.hypot(node.x - c.x, node.z - c.z); if (Math.abs(-wrap(c.heading - end) - turn) < 0.4) done = true; const r = w.help({ ...c, steer: to < from && !done ? Math.sign(turn) * 0.8 : 0 });
        c.speed = r.top < c.speed ? Math.max(r.top, c.speed - 0.7) : Math.min(r.top, c.speed + 0.25); c.heading -= (r.steer * 1.5 * Math.min(1, c.speed / 3)) / 30; c.x += (Math.sin(c.heading) * c.speed) / 30; c.z += (Math.cos(c.heading) * c.speed) / 30;
        if ([[-0.7, 0.85], [0.7, 0.85], [-0.7, -0.85], [0.7, -0.85]].some(([u, v]) => !S.khoniOnRoad(c.x + Math.cos(c.heading) * u + Math.sin(c.heading) * v, c.z - Math.sin(c.heading) * u + Math.cos(c.heading) * v, 0.02))) off += 1;
        if (done && to > 9) { landed = w.onWhich(c.x, c.z, c.heading)?.road.id; break; }
      }
      if (landed === b.id) { right += 1; if (off < 5) clean += 1; }
    } }
    /* And along every road there, both ways, with the wheel left alone, turned a little
       with every bend as people do, and turned well over for it. */
    const along = {};
    for (const [how, thumb] of [['alone', () => 0], ['with it', (k) => Math.max(-0.3, Math.min(0.3, k * 0.7))], ['over', (k) => (Math.abs(k) > 0.35 ? Math.sign(k) * 0.7 : 0)]]) { let [km, off] = [0, 0];
      for (const e of g.edges) { if (e.beyond || e.length < 10) continue; for (const pts of [e.pts, [...e.pts].reverse()]) {
        const dir = (i) => Math.atan2(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); const step = e.length / (pts.length - 1); const own = e.half < 2 ? 0.2 : e.half / 2; const c = { x: pts[1][0] - Math.cos(dir(1)) * own, z: pts[1][1] + Math.sin(dir(1)) * own, heading: dir(1), speed: 4 }; const w = buildWheel(roads, { half: 0.75 }); let i = 1;
        for (let t = 0; t < 60 && (pts.length - 1 - i) * step > 4; t += 1 / 30) {
          while (i < pts.length - 1 && Math.hypot(pts[i + 1][0] - c.x, pts[i + 1][1] - c.z) < Math.hypot(pts[i][0] - c.x, pts[i][1] - c.z)) i += 1;
          const r = w.help({ ...c, steer: thumb(-wrap(dir(Math.min(pts.length - 1, i + Math.round(6 / step))) - c.heading)) }); c.speed = r.top < c.speed ? Math.max(r.top, c.speed - 0.7) : Math.min(r.top, c.speed + 0.25); c.heading -= (r.steer * 1.5 * Math.min(1, c.speed / 3)) / 30; c.x += (Math.sin(c.heading) * c.speed) / 30; c.z += (Math.cos(c.heading) * c.speed) / 30; km += c.speed / 30000;
          if (i * step > 4 && [[-0.7, 0.85], [0.7, 0.85], [-0.7, -0.85], [0.7, -0.85]].some(([u, v]) => !S.khoniOnRoad(c.x + Math.cos(c.heading) * u + Math.sin(c.heading) * v, c.z - Math.sin(c.heading) * u + Math.cos(c.heading) * v, 0.05))) off += 1 / 30;
        }
      } }
      along[how] = { km, off };
    }
    return { n, right: right / n, clean: clean / n, along };
  });
  for (const how of ['alone', 'with it', 'over']) { expect(got.along[how].km).toBeGreaterThan(4); expect(got.along[how].off).toBeLessThan(0.4); }
  expect(got.n).toBeGreaterThan(120);
  expect(got.right).toBeGreaterThan(0.95); // into the one that was meant
  expect(got.clean).toBeGreaterThan(0.9); // and with no wheel over the edge of it for a sixth of a second
});

test('one turn of the wheel at the gate is home, and into the garage; and backwards out of it again', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(() => {
    const S = window.Farm3DScene; const G = S.nino7().gate; const yard = S.yardPoint(0, 0); const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const [E, i] = S.khoniStreets().edges.flatMap((e) => e.pts.map((p, k) => [e, k, Math.hypot(p[0] - G.x, p[1] - G.z)])).sort((a, b) => a[2] - b[2])[0]; const out = [];
    for (const way of [1, -1]) for (const early of [7, 3]) {
      const j = i - way * 11; const [p, q] = [E.pts[j], E.pts[j + way]]; const h = Math.atan2(q[0] - p[0], q[1] - p[1]); S.putCarAt(p[0] - Math.cos(h) * 1.1, p[1] + Math.sin(h) * 1.1, h); const side = Math.sign(-wrap(Math.atan2(yard[0] - p[0], yard[1] - p[1]) - h)); let done = false; let last = null; let slid = 0;
      const t = S.driveAhead(20, () => { const c = S.car(); if (last) { const [dx, dz] = [c.x - last.x, c.z - last.z]; const on = Math.abs(dx * Math.sin(c.heading) + dz * Math.cos(c.heading)); slid = Math.max(slid, Math.abs(dx * Math.cos(c.heading) - dz * Math.sin(c.heading)) - on); } last = c; if (Math.abs(wrap(c.heading - h)) > 1.1) done = true; S.handDrive({ steer: Math.hypot(E.pts[i][0] - c.x, E.pts[i][1] - c.z) < early && !done ? side * 0.8 : 0, pedal: 1 }); return !(S.garage().car && Math.abs(c.speed) < 0.02); });
      out.push({ in: S.garage().car, t, side, slid });
    }
    S.driveAhead(12, () => { S.handDrive({ steer: 0, pedal: -1 }); }); const c = S.car(); const back = { street: Math.hypot(E.pts[i][0] - c.x, E.pts[i][1] - c.z), on: S.khoniOnRoad(c.x, c.z), speed: c.speed };
    S.handDrive({ steer: 0, pedal: 0 }); return { out, back };
  });
  expect(new Set(got.out.map((o) => o.side)).size).toBe(2); // from both ends of the street
  for (const o of got.out) { expect(o.slid).toBeLessThan(0.003); // no quicker to the side than on
    expect(o.in).toBe(true); expect(o.t).toBeLessThan(14); }
  expect(got.back.on).toBe(true); expect(got.back.street).toBeLessThan(3); expect(got.back.speed).toBeCloseTo(0, 1); // the middle of the street, and waits
});

test('where a road ends she is told so, a second press drives on over it, and in the country it is the same', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(() => {
    const S = window.Farm3DScene; const b = window.Farm3DBridge; const said = []; const say = b.announce; b.announce = (t) => { said.push(t); return say(t); };
    const go = (s, pedal) => { S.handDrive({ steer: 0, pedal: 0 }); S.driveAhead(0.5); S.driveAhead(s, () => { S.handDrive({ steer: 0, pedal }); }); const c = S.car(); return { x: c.x, z: c.z, v: c.speed, said: said.splice(0).filter((t) => /road ends/.test(t)) }; };
    const street = go(9, 1); const again = go(2, 1);
    // Out of town, where there is no traffic to ask about: into the first thing there is, by either thumb.
    S.handDrive({ steer: 0, pedal: 0 }); S.travel('farmcity'); S.board(); const country = go(14, 1); const on = go(20, 1); const back = go(6, -1);
    return { street, again, moved: Math.hypot(again.x - street.x, again.z - street.z), country, over: Math.hypot(on.x - country.x, on.z - country.z), back: Math.hypot(back.x - on.x, back.z - on.z) };
  });
  expect(got.street.v).toBeCloseTo(0, 1); expect(got.street.said).toEqual(['🛣️ The road ends here. Turn the wheel, or press Go once more to drive on.']);
  expect(got.moved).toBeGreaterThan(1); expect(got.again.said).toEqual([]);
  expect(got.country.v).toBeCloseTo(0, 1); expect(got.over).toBeGreaterThan(5); expect(got.back).toBeGreaterThan(1);
});

test('two thumbs: go and stop under the one and the wheel under the other', async ({ page }) => {
  await load(page);
  const body = page.locator('body'); const pedals = page.locator('#pedals'); await expect(body).toHaveClass(/at-wheel/);
  await expect(page.locator('#pedalGo')).toBeVisible(); await expect(page.locator('.drive-wheel')).toBeVisible(); await expect(page.locator('#driveKnob')).toBeHidden(); await expect(pedals).toHaveClass(/back/);
  const button = page.locator('#actionPrompt'); await expect(button).toContainText('Park and get out');
  await page.evaluate(() => { const s = window.Farm3DScene; const e = s.khoniStreets().edges.find((k) => k.id === 'X-Y'); const [p, q] = [e.pts[8], e.pts[9]]; const h = Math.atan2(q[0] - p[0], q[1] - p[1]); s.putCarAt(p[0] - Math.cos(h) * 1.2, p[1] + Math.sin(h) * 1.2, h); });
  // What there is to know is said once, the first time.
  const said = () => page.evaluate(() => [...document.querySelectorAll('.toast, #toast')].map((t) => t.textContent).join(' ')); await expect.poll(said, { timeout: 8000 }).toContain('Left thumb steers, right thumb goes');
  const f = await fingers(page); const go = await middle(page, '#pedalGo'); const stop = await middle(page, '#pedalStop');
  await f.down(1, ...go); await expect(page.locator('#pedalGo')).toHaveClass(/down/); await expect(button).toBeHidden(); // she is only waiting for the road
  await expect.poll(async () => (await car(page)).speed).toBeGreaterThan(3); await expect(pedals).not.toHaveClass(/back/);
  // The other, off to the right of where it came down. The wheel is where the thumb is, and is turned.
  const was = (await car(page)).heading; await f.down(2, 100, 640); await f.move(2, 122, 640); await f.move(2, 160, 640);
  const ring = await page.locator('#driveStick').boundingBox(); expect(ring.x + ring.width / 2).toBeCloseTo(100, 0); await expect.poll(() => page.locator('.drive-wheel').evaluate((e) => parseFloat(e.style.rotate))).toBeGreaterThan(60);
  await expect.poll(async () => (await car(page)).heading).toBeLessThan(was - 0.1); await f.up(2);
  await expect.poll(() => page.locator('.drive-wheel').evaluate((e) => e.style.rotate)).toBe('');
  // Rolled over on to the other pedal without coming up.
  await f.move(1, ...stop); await expect(page.locator('#pedalStop')).toHaveClass(/down/); await expect(page.locator('#pedalGo')).not.toHaveClass(/down/);
  await expect.poll(async () => (await car(page)).speed).toBeLessThan(-0.3); await f.up(1); // stood still it is for going back
  await expect.poll(async () => Math.abs((await car(page)).speed)).toBeLessThan(0.05);
  // Pushed on up off the top of Go and let go of, it stays down; and Stop has it up.
  await f.down(1, ...go); await f.move(1, go[0], go[1] - 60); await f.move(1, go[0], go[1] - 110); await f.up(1); expect(await page.evaluate(() => window.Farm3DScene.pedals())).toEqual({ on: 1, stays: true });
  await expect(pedals).toHaveClass(/stays/); await f.down(1, ...stop); await f.up(1); expect(await page.evaluate(() => window.Farm3DScene.pedals())).toEqual({ on: 0, stays: false });
  // Stood against something with Go still down she is not asked whether she would like to get out.
  await page.evaluate(() => { const s = window.Farm3DScene; const { door, inside } = s.garage(); const [x, z] = s.yardPoint(door.x, inside.minZ + 2); const [a, b] = [s.yardPoint(0, 0), s.yardPoint(0, -1)]; s.putCarAt(x, z, Math.atan2(b[0] - a[0], b[1] - a[1])); });
  await f.down(1, ...go); await page.waitForTimeout(1500); expect(Math.abs((await car(page)).speed)).toBeLessThan(0.05); await expect(button).toBeHidden(); await f.up(1); await expect(button).toContainText('get out');
  // And out of the car there is neither.
  await expect.poll(async () => Math.abs((await car(page)).speed)).toBeLessThan(0.05); await button.click(); await expect(body).not.toHaveClass(/at-wheel/); await expect(pedals).toBeHidden(); await expect(page.locator('#driveKnob')).toBeVisible();
  expect(await page.evaluate(() => { window.Farm3DScene.handDrive({ steer: 1, pedal: 1 }); return window.Farm3DScene.atWheel(); })).toBe(false);
});

test('it lifts its foot for what is in front of it, and the stick and the keys are what they were', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(() => {
    const S = window.Farm3DScene; const G = S.nino7().gate; const [o, v] = [S.yardPoint(0, 0), S.yardPoint(0, 1)]; const [ox, oz] = [v[0] - o[0], v[1] - o[1]];
    // Straight at the wall beside the gate, from across the street, with the wheel right over but for a hair.
    const head = Math.atan2(-ox, -oz); const from = [G.x + ox * 7 + oz * 7, G.z + oz * 7 - ox * 7]; const run = (go) => { S.putCarAt(...from, head); let last = 0; let hit = 0; S.driveAhead(6, () => { const s = S.car().speed; if (last > 1.6 && s === 0) hit = Math.max(hit, last); last = s; go(); }); const c = S.car(); return { hit, gone: Math.hypot(c.x - from[0], c.z - from[1]) }; };
    return { thumbs: run(() => S.handDrive({ steer: 0, pedal: 1 })), stick: run(() => S.drive(0, -1)) };
  });
  expect(got.thumbs.hit).toBe(0); expect(got.stick.hit).toBeGreaterThan(3); // a wall is a wall, for a stick
  await page.evaluate(() => window.Farm3DScene.alight());
});

test('her car will not be driven at a cow, however hard the pedal is down; and where everybody has been sent away it does not brake for them either', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene; s.khoniTrafficOut(true); s.board();
    const e = s.khoniStreets().edges.filter((q) => q.name === 'main').sort((p, q) => q.length - p.length)[0]; const k = Math.floor(e.pts.length / 2); const [mid, on] = [e.pts[k - 1], e.pts[k]].map(([x, z]) => ({ x, z })); const yaw = Math.atan2(on.x - mid.x, on.z - mid.z);
    const own = e.half / 2; const at = (d) => [mid.x + Math.sin(yaw) * d - Math.cos(yaw) * own, mid.z + Math.cos(yaw) * d + Math.sin(yaw) * own]; // on its own side
    const drive = () => { s.putCarAt(...at(0), yaw); s.khoniCow(...at(16), 60); let near = 99; s.driveAhead(5, () => { s.handDrive({ steer: 0, pedal: 1 }); const cow = s.khoniStrays().find((b) => b.kind === 'cow'); const c = s.car(); near = Math.min(near, Math.hypot(cow.x - c.x, cow.z - c.z)); }); s.handDrive({ steer: 0, pedal: 0 }); const c = s.car(); return { near, went: Math.hypot(c.x - mid.x, c.z - mid.z), speed: c.speed }; };
    s.khoniFolkOut(false); const about = drive(); s.khoniFolkOut(true); const alone = drive(); return { about, alone };
  });
  expect(got.about.near).toBeGreaterThan(1.8); expect(got.about.went).toBeLessThan(15); expect(got.about.speed).toBeLessThan(0.3);
  expect(got.alone.went).toBeGreaterThan(20); // straight over where it stands
});
