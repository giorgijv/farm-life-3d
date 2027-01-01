/* What fingers do on the picture (thumbs.js), and going somewhere by herself
   because she was asked to (going.js). The fingers are real ones, put down through
   the browser, since that is where a thumb and a finger get mixed up; and the long
   ways are walked with her own clock run on (walkOn), since nobody has the time. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const ripe = (crop) => ({ crop, plantedAt: Date.now() / 1000 - 3e5, spoilsAt: null, rotten: false });
const save = {
  coins: 100, day: 3, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 16,
  plots: Array.from({ length: 16 }, () => ripe('wheat')),
  pasture: true, cows: [{ id: 1, state: 'hungry', feedAt: null }], chickens: [], sheep: [], nextAnimalId: 2,
  inventory: { wheat: 9, corn: 9, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'green_thumb'],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function load(page, more = {}, whole = true) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, ...more, lastSeenAt: Date.now() }]);
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }));
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => window.Farm3DScene.solidsReady());
  if (whole) await page.evaluate(() => document.body.classList.contains('whole') || document.getElementById('wholeBtn').click());
}
/** Fingers: each `[x, y]` a finger, in the order they came down. */
async function hand(page) {
  const cdp = await page.context().newCDPSession(page);
  const say = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
  return { down: (...at) => say('touchStart', at), move: (...at) => say('touchMove', at), up: () => say('touchEnd', []) };
}
const her = (page) => page.evaluate(() => window.Farm3DScene.farmerAt());
const going = (page) => page.evaluate(() => window.Farm3DScene.going());
/** Stands her somewhere, with the camera behind her. */
const stand = (page, x, z, yaw) => page.evaluate((p) => { const s = window.Farm3DScene; s.putHerAt(...p); s.khoniStandBehind(...p); }, [x, z, yaw]);
/** Down the street outside number 7, which is straight there. */
async function inTheStreet(page) {
  await page.evaluate(() => {
    const s = window.Farm3DScene; const [a, b] = [s.nino7At(-9, 17), s.nino7At(9, 17)];
    s.khoniTrafficOut(true); s.khoniFolkOut(true);
    s.putHerAt(...s.nino7At(0, 17), Math.atan2(a[0] - b[0], a[1] - b[1])); s.khoniStandBehind(...s.nino7At(0, 17), Math.atan2(a[0] - b[0], a[1] - b[1]));
  });
}
/** Until the camera has come to rest: where things are in the picture is where they were. */
async function still(page) {
  await page.evaluate(async () => {
    let was = null; let same = 0;
    for (let i = 0; i < 240 && same < 4; i += 1) { await new Promise((r) => requestAnimationFrame(r)); const v = window.Farm3DScene.khoniView(); const now = [v.from.x, v.from.z, v.distance].map((n) => n.toFixed(2)).join(); same = now === was ? same + 1 : 0; was = now; }
  });
}
async function bare(page) {
  await page.route('**/bare.html', async (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto('/bare.html');
}

test('a little is a stroll, all of it a walk, past the edge a run, and straight up is the mark', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const T = await import('/thumbs.js');
    const at = (x, z, low = 0, high = 1.7, wide = 0.25) => ({ x, z, low, high, wide });
    // Ten pixels to the metre, looked at from in front.
    const screen = (x, y, z) => ({ x: 200 + x * 10, y: 300 - y * 10, ahead: z > 0, away: z, metre: 10 });
    const [near, far, behind] = [at(0, 4), at(1, 30), at(0, -4)];
    const pick = (things, x, y) => things.indexOf(T.touched(things, x, y, screen));
    return {
      ring: T.RING, half: T.pushed(0, -22), edge: T.pushed(44, 0), past: T.pushed(30, 60), still: T.pushed(0, 0),
      mark: [T.onMark(0, -T.RING.mark), T.onMark(10, -170), T.onMark(0, -60), T.onMark(80, -T.RING.mark), T.onMark(0, T.RING.mark)],
      stick: [T.forTheStick(100, 600, 390, 780), T.forTheStick(300, 600, 390, 780), T.forTheStick(100, 200, 390, 780), T.forTheStick(200, 200, 844, 390), T.forTheStick(500, 300, 844, 390)],
      on: pick([far, near, behind], 203, 290), aside: pick([far, near, behind], 212, 290), off: pick([near], 260, 290), back: pick([behind], 200, 290), head: pick([near], 200, 268),
    };
  });
  expect(got.half.z).toBeCloseTo(-0.5, 5); expect(got.half.run).toBe(false);
  expect(got.edge.x).toBeCloseTo(1, 5); expect(got.edge.run).toBe(false);
  expect(Math.hypot(got.past.x, got.past.z)).toBeCloseTo(1, 5); expect(got.past.run).toBe(true); expect(got.past.x / got.past.z).toBeCloseTo(0.5, 5);
  expect([got.still.x, got.still.z]).toEqual([0, 0]);
  expect(got.mark).toEqual([true, true, false, false, false]);
  expect(got.stick).toEqual([true, false, false, true, false]);
  expect(got.on).toBe(1); // the nearer of two that are both under the finger
  expect(got.aside).toBe(0); // and the one it is on, of two
  expect(got.off).toBe(-1); expect(got.back).toBe(-1); expect(got.head).toBe(0); // a finger is as wide as it is
});

test('the way is round what is there, by the gap there is, and on down a street past everybody\'s gate', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const G = await import('/going.js');
    // A wall from (0, -30) to (0, 12), that has to be gone round the end of.
    const wall = (x, z, room) => Math.abs(x) < 0.3 + room && z < 12 + room && z > -30;
    const way = G.across({ x: -4, z: 0 }, { x: 4, z: 0 }, wall);
    let long = 0; let through = false; let here = { x: -4, z: 0 };
    for (const p of way) { long += Math.hypot(p.x - here.x, p.z - here.z); for (let k = 0; k <= 20; k += 1) if (wall(here.x + ((p.x - here.x) * k) / 20, here.z + ((p.z - here.z) * k) / 20, 0)) through = true; here = p; }
    // A street with a bend in it, a gate off it, and a crossing at the end.
    const node = (x, z) => ({ x, z, links: [] }); const tie = (a, b) => { a.links.push({ to: b }); b.links.push({ to: a }); };
    const [a, b, gate, c, d, e, f] = [node(0, 0), node(0, 10), node(1, 12), node(3, 19), node(6, 28), node(16, 28), node(-9, 28)];
    tie(a, b); tie(b, gate); tie(b, c); tie(c, d); tie(d, e); tie(d, f); tie(e, node(26, 28)); tie(f, node(-19, 28));
    const go = G.buildGoing(); go.on(0, a);
    const seen = []; let me = { x: 0, z: -6 };
    for (let i = 0; i < 400; i += 1) { const w = go.aim(me, 0.2, i > 150 ? Math.PI / 2 : null); if (!w) break; const s = Math.min(0.2, w.left); me = { x: me.x + w.x * s, z: me.z + w.z * s }; go.took(s, 0.2, 0.04); if (i % 30 === 0) seen.push([me.x, me.z]); }
    // Somebody who gets nowhere gives it up, though not at once.
    const held = G.buildGoing(); held.set([{ x: 5, z: 0 }]); let t = 0; let tries = 0; while (t < 30) { t += 0.05; if (held.took(0, 0.2, 0.05)) { if (!held.again()) break; tries += 1; } }
    // For a car or a cow she waits, half a minute of it, standing.
    const patient = G.buildGoing(); patient.set([{ x: 5, z: 0 }]); let waited = 0; let stood = 0;
    while (waited < 90) { waited += 0.05; if (patient.waits(0.05)) { stood += 0.05; continue; } if (patient.took(0, 0.2, 0.05)) { if (!patient.again(true)) break; patient.wait(0.7); } }
    const round = G.buildGoing(); round.set([{ x: 1, z: 0 }, { x: 2, z: 0 }, { x: 9, z: 0 }]); const did = round.round({ x: 0, z: 0 }, (p, q) => [{ x: 1, z: 3 }, q]);
    return { long, through, end: way[way.length - 1], seen, me, t, tries, did, left: round.state().left, waited, stood };
  });
  expect(got.through).toBe(false); expect(got.end).toEqual({ x: 4, z: 0 });
  expect(got.long).toBeGreaterThan(24); expect(got.long).toBeLessThan(28);
  expect(got.me.x).toBeGreaterThan(14); expect(got.me.z).toBeGreaterThan(27); // looked right at the crossing, and went right
  expect(got.t).toBeGreaterThan(2); expect(got.t).toBeLessThan(6); expect(got.tries).toBeGreaterThan(3);
  expect(got.did).toBe(true); expect(got.left).toBe(2);
  expect(got.waited).toBeGreaterThan(20); expect(got.waited).toBeLessThan(45); expect(got.stood).toBeGreaterThan(got.waited / 3);
});

test('out of a gap no wider than she is, and up to a gate that is shut and not into it', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const [{ buildWays }, { wayTo }] = [await import('/ways.js'), await import('/going.js')];
    const area = { minX: -4, maxX: 4, minZ: -4, maxZ: 4 }; const me = { x: 0.08, z: 0.12 };
    // Stood between a car and a lamp: free where she is, and nowhere within half a metre of that.
    const car = (x, z) => { const d = Math.hypot(x - 0.1, z - 0.1); return d > 0.1 && d < 0.5; };
    const out = buildWays({ area, blocked: () => false }).find(me, { x: 3, z: 3 }, car);
    // With a wall right behind it, and what is free on the other side of that: not through the wall.
    const wall = (x, z, room) => Math.abs(x - 0.55) < 0.05 + room;
    const no = buildWays({ area, blocked: wall }).find(me, { x: 3, z: 0.1 }, (x, z) => x < 0.55 && Math.hypot(x - 0.1, z - 0.1) > 0.1);
    // A path that goes in at a gate, which is shut; and the gate is what is gone to.
    const nodes = [0, 10, 20, 30, 37, 40].map((x) => ({ x, z: 0, on: true }));
    const walks = { near: (x, z, r, ok) => nodes.filter((n) => Math.hypot(n.x - x, n.z - z) < r && ok(n)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)), clear: () => true, way: (a, b) => nodes.slice(nodes.indexOf(a), nodes.indexOf(b) + 1) };
    const gate = (shut) => (x, z, room = 0) => shut && Math.abs(x - 40) < 0.35 + room;
    const to = (shut) => wayTo({ x: 0, z: 0 }, { x: 40, z: 0 }, { blocked: gate(shut), walks });
    return { out, no, shut: to(true), open: to(false) };
  });
  expect(got.out.at(-1).x).toBeCloseTo(3, 1); expect(got.out.at(-1).z).toBeCloseTo(3, 1);
  for (const p of got.no) expect(p.x).toBeLessThan(0.55);
  for (const p of got.shut) expect(p.x).toBeLessThan(39.65);
  expect(got.shut.at(-1).x).toBeGreaterThan(38.8); expect(got.open.at(-1)).toEqual({ x: 40, z: 0 });
});

test('a car that has stopped beside her at the corner of St. Nino Street, with a lamp on the other side, is gone round', async ({ page }) => {
  await load(page, { story: { at: 'way' } });
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; s.khoniTrafficOut(true); const out = [];
    for (const [x, z, yaw] of [[137.1, 271.3, -0.3], [136.9, 271.6, -0.3], [136.9, 271.3, -0.2]]) {
      s.khoniStood([]); s.putHerAt(126, 253.3, 1); document.getElementById('storyGo').click(); let t = 0; let put = false;
      for (; t < 60 && s.going().on; t += 0.1) {
        const f = s.farmerAt(); if (!put && Math.hypot(f.x - 136, f.z - 272.6) < 1.1) { put = true; s.khoniStood([{ x, z, hx: 0.82, hz: 1.86, c: Math.cos(yaw), s: Math.sin(yaw), h: 1.4, id: 'traffic' }]); }
        s.walkOn(0.1);
      }
      out.push({ put, t, near: s.arrival().mark.near });
    }
    return out;
  });
  for (const g of got) { expect(g.put).toBe(true); expect(g.near, JSON.stringify(got)).toBe(true); expect(g.t).toBeLessThan(25); }
});

test('with cows all round her she stands and waits, and goes on when they have gone; and by herself up to the gate without leaning on it', async ({ page }) => {
  await load(page, { story: { at: 'way' } }); await inTheStreet(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; s.khoniTrafficOut(true); const [x, z] = s.nino7At(-14, 19); s.putHerAt(x, z, 2);
    const { mark } = s.arrival(); const out = {};
    const go = (most) => { let still = 0; let longest = 0; let rests = 0; let was = s.farmerAt(); let t = 0; for (; t < most && s.going().on; t += 0.05) { s.walkOn(0.05); const now = s.farmerAt(); still = Math.hypot(now.x - was.x, now.z - was.z) < 0.005 ? still + 0.05 : 0; longest = Math.max(longest, still); if (s.onFoot().speed < 0.1) rests += 0.05; was = now; } return { t, longest, rests, on: s.going().on, off: Math.hypot(was.x - mark.x, was.z - mark.z), gone: Math.hypot(was.x - x, was.z - z) }; };
    s.khoniStood(Array.from({ length: 12 }, (_, k) => ({ x: x + Math.sin(k / 12 * Math.PI * 2) * 1.5, z: z + Math.cos(k / 12 * Math.PI * 2) * 1.5, r: 0.55 })));
    document.getElementById('storyGo').click(); out.set = s.going().on; out.held = go(12); s.khoniStood([]); out.free = go(60);
    return out;
  });
  expect(got.set).toBe(true);
  expect(got.held.on).toBe(true); expect(got.held.gone).toBeLessThan(1.5); expect(got.held.longest).toBeGreaterThan(0.6);
  expect(got.held.rests, JSON.stringify(got)).toBeGreaterThan(3); // on both feet, and not walking on the spot
  expect(got.free.on).toBe(false); expect(got.free.off).toBeLessThan(1.6); expect(got.free.longest).toBeLessThan(0.8);
});

test('the ring comes to the thumb, and what it does depends on how far that goes', async ({ page }) => {
  await load(page); await inTheStreet(page);
  const h = await hand(page); const ring = page.locator('#driveStick');
  const home = await ring.boundingBox();
  await h.down([150, 600]); await h.move([150, 578]);
  await expect(ring).toHaveClass(/held/);
  const there = await ring.boundingBox();
  expect(there.x + there.width / 2).toBeCloseTo(150, 0); expect(there.y + there.height / 2).toBeCloseTo(600, 0);
  /* How fast, by her own watch and the ground she covers: by the pictures, since a
     step is taken for each and is as long as that took. Fourteen metres are enough where
     they are slow: there is a corner not far on. */
  const pace = () => page.evaluate(() => new Promise((done) => {
    const s = window.Farm3DScene; let from = null; const seen = [];
    const tick = (now) => { const p = s.farmerAt(); if (!from || p.x !== from.x || p.z !== from.z) { seen.push([now, p]); from = p; } if (seen.length > 38 || (seen.length > 8 && Math.hypot(p.x - seen[2][1].x, p.z - seen[2][1].z) > 14)) { const [a, b] = [seen[2], seen.at(-1)]; done(Math.hypot(b[1].x - a[1].x, b[1].z - a[1].z) / ((b[0] - a[0]) / 1000)); } else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }));
  // She sets off from standing, and from there to a pace is none yet: how many pictures that is depends on the machine.
  const settled = (over) => page.waitForFunction((least) => { const { speed } = window.Farm3DScene.onFoot(); const same = speed > least && Math.abs(speed - window.wasAt) < 1e-6; window.wasAt = speed; return same; }, over);
  await settled(0.5); const stroll = await pace();
  await h.move([150, 556]); await settled(2); const walk = await pace();
  await expect(ring).not.toHaveClass(/running/);
  await h.move([150, 530]); await expect(ring).toHaveClass(/running/); await settled(5); const run = await pace();
  // Half way out is a walk, at 1.4 metres a second; to the edge it is 4.2, and past it 6.3.
  expect(stroll / walk).toBeGreaterThan(0.29); expect(stroll / walk).toBeLessThan(0.36);
  expect(run / walk).toBeGreaterThan(1.4); expect(run / walk).toBeLessThan(1.6);
  await h.up();
  await expect(ring).not.toHaveClass(/held/);
  const back = await ring.boundingBox(); expect(back.x).toBeCloseTo(home.x, 0); expect(back.y).toBeCloseTo(home.y, 0);
  // And she stands: with the step she was in the middle of put down, and not another.
  const letGo = await her(page); let at = null;
  await expect.poll(async () => { const was = at; at = await her(page); return !!was && was.x === at.x && was.z === at.z; }, { timeout: 5000, intervals: [150] }).toBe(true);
  expect(Math.hypot(at.x - letGo.x, at.z - letGo.z)).toBeLessThan(2.2); // out of six metres a second it is two, however many pictures there are; and the later one asks, the less of it is left
  await page.waitForTimeout(400); expect(await her(page)).toEqual(at);
});

test('up on to the mark and let go, she keeps going, until she is told', async ({ page }) => {
  await load(page); await inTheStreet(page);
  const h = await hand(page); const ring = page.locator('#driveStick'); const button = page.locator('#actionPrompt');
  await h.down([150, 640]); await h.move([150, 560]); await expect(ring).toHaveClass(/lockable/);
  await h.move([150, 530]); await expect(ring).toHaveClass(/locked/);
  await h.up();
  await expect.poll(async () => (await going(page)).kind).toBe('on');
  await expect(button).toHaveText('✋ Stop here');
  const a = await her(page); await page.evaluate(() => window.Farm3DScene.walkOn(6)); const b = await her(page);
  expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(18); // with nobody's hand on it
  await button.tap(); await expect.poll(async () => (await going(page)).on).toBe(false);
  await expect(button.filter({ visible: true, hasText: 'Stop here' })).toHaveCount(0);
  // And a thumb on the stick has the last word.
  await page.evaluate(() => window.Farm3DScene.keepOn()); expect((await going(page)).on).toBe(true);
  await h.down([150, 640]); await h.move([150, 660]); await expect.poll(async () => (await going(page)).on).toBe(false); await h.up();
  // Slid off the side of it, that was only a run.
  await h.down([150, 640]); await h.move([150, 530]); await expect(ring).toHaveClass(/locked/); await h.move([220, 560]); await expect(ring).not.toHaveClass(/locked/); await h.up();
  await page.waitForTimeout(250); expect((await going(page)).on).toBe(false);
});

test('one thumb walks while the other looks round, and two at once only look', async ({ page }) => {
  await load(page); await inTheStreet(page);
  const h = await hand(page);
  const yaw = () => page.evaluate(() => { const v = window.Farm3DScene.khoniView(); return Math.atan2(v.from.x - v.to.x, v.from.z - v.to.z); });
  await h.down([120, 640]); await h.move([120, 610]); await page.waitForTimeout(250);
  const [at, was] = [await her(page), await yaw()];
  await h.down([120, 610], [330, 400]); for (let i = 1; i <= 8; i += 1) await h.move([120, 610], [330 - i * 14, 400]);
  await expect.poll(async () => Math.abs(Math.sin((await yaw()) - was))).toBeGreaterThan(0.3);
  const now = await her(page); expect(Math.hypot(now.x - at.x, now.z - at.z)).toBeGreaterThan(0.3);
  expect(await page.evaluate(() => window.Farm3DScene.thumbs().held)).toBe(true);
  await h.up(); await inTheStreet(page); await still(page);
  // Two fingers down together, one of them where the stick would be: further off, and not a step.
  const far = () => page.evaluate(() => window.Farm3DScene.khoniView().full);
  const [stood, away] = [await her(page), await far()];
  await h.down([80, 640], [300, 420]); for (let i = 1; i <= 8; i += 1) await h.move([80 + i * 9, 640 - i * 9], [300 - i * 9, 420 + i * 9]);
  await expect.poll(far).toBeGreaterThan(away * 1.4);
  await h.up();
  const after = await her(page); expect(Math.hypot(after.x - stood.x, after.z - stood.z)).toBeLessThan(0.05); expect((await going(page)).on).toBe(false);
});

test('beds are done in the order they are touched, and a cow is fed', async ({ page }) => {
  await load(page);
  // With room behind her for the lens: with her back to the house it looks from beside her.
  await page.evaluate(() => { const s = window.Farm3DScene; const [a, b] = [s.yardPoint(-0.6, 6), s.yardPoint(-0.6, 0)]; const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); s.putHerAt(...a, yaw); s.khoniStandBehind(...a, yaw); });
  await still(page);
  // Between one touch and the next no time goes by, or she would be done with the first of them.
  const three = await page.evaluate(() => {
    const s = window.Farm3DScene; const beds = s.touchable().filter((t) => t.is === 'plot' && t.ahead && t.id > 11 && t.x > 14 && t.x < 376); if (beds.length !== 3) return beds.length;
    // The one on the right first, up in the wheat of it, which is before two rows of others; and then one that is not the next to it.
    const [a, b, c] = [beds[2], beds[0], beds[1]]; s.touchAt(a.x, a.y - 20); s.touchAt(b.x, b.y); s.touchAt(c.x, c.y); const { jobs } = s.going();
    s.touchAt(b.x, b.y); return { ids: [a.id, b.id, c.id], jobs, again: s.going().jobs }; // that one is down already
  });
  expect(three).toMatchObject({ jobs: 3, again: 3 });
  const order = await page.evaluate(() => {
    const s = window.Farm3DScene; const seen = [];
    for (let k = 0; k < 400 && s.going().jobs; k += 1) { s.walkOn(0.1); window.Farm3DBridge.getState().plots.forEach((p, i) => { if (!p.crop && !seen.includes(i)) seen.push(i); }); }
    return seen;
  });
  expect(order).toEqual(three.ids);

  // The cow, from wherever round her there is to stand and she is to be seen from.
  const cow = await page.evaluate(async () => {
    const s = window.Farm3DScene; const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const c = s.touchable().find((t) => t.is === 'animal');
    for (let k = 0; k < 24; k += 1) {
      const yaw = (k * Math.PI) / 4; const r = 2.4 + Math.floor(k / 8) * 0.9; const at = [c.at.x - Math.sin(yaw) * r, c.at.z - Math.cos(yaw) * r];
      if (s.khoniHit(...at, 0.4)) continue;
      s.putHerAt(...at, yaw); s.khoniStandBehind(...at, yaw); await frame();
      const t = s.touchable().find((o) => o.is === 'animal');
      if (t.ahead && t.seen && t.x > 20 && t.x < 370 && t.y > 60 && t.y < 740) { const done = s.touchAt(t.x + 10, t.y - 6); const { jobs } = s.going(); s.walkOn(25); return { done, jobs, state: window.Farm3DBridge.getState().cows[0].state }; }
    }
    return null;
  });
  expect(cow).toEqual({ done: true, jobs: 1, state: 'producing' });
});

test('a telephone with its hands full hears late that the finger is up, and it was a touch all the same', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => { // by itself, on a sheet of nothing
    const { buildThumbs } = await import('/thumbs.js');
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;inset:0;z-index:99999';
    const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    const stick = document.createElement('div'); stick.style.cssText = 'position:absolute;left:10px;bottom:10px;width:120px;height:120px'; const knob = document.createElement('div'); stick.append(knob); host.append(canvas, stick); document.body.append(host);
    const touched = []; const pushed = [];
    buildThumbs({ host, canvas, stick, knob, keepOn() {}, drive: (x, z) => pushed.push([x, z]), tapped: (x, y) => touched.push([x, y]) });
    const ev = (type, x, at) => { const e = new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 7, button: 0, pointerType: 'touch', clientX: x, clientY: innerHeight - 150 }); Object.defineProperty(e, 'timeStamp', { value: at }); canvas.dispatchEvent(e); };
    const out = {};
    for (const [side, x] of [['stick', 90], ['camera', 300]]) for (const [what, long, moves] of [['short', 90, 0], ['long', 390, 0], ['stroke', 90, 40]]) {
      touched.length = 0; // with the times written on it: up after 90 ms, of which it hears after 400
      ev('pointerdown', x, 1000); await new Promise((r) => { setTimeout(r, 400); });
      if (moves) ev('pointermove', x + moves, 1050);
      ev('pointerup', x + moves, 1000 + long); out[`${side}, ${what}`] = touched.length;
    }
    host.remove(); return out;
  });
  expect(got).toEqual({ 'stick, short': 1, 'stick, long': 0, 'stick, stroke': 0, 'camera, short': 1, 'camera, long': 0, 'camera, stroke': 0 });
});

test('a touch on the ground is somewhere to go, and there is a way round', async ({ page }) => {
  // Out of sight is not gone: whoever comes by there would be what is touched, or would stand where she is going to. So there is nobody.
  await page.route('**/people.js', async (r) => { const res = await r.fetch(); const was = await res.text(); const from = 'const people = [];'; if (was.split(from).length !== 2) throw new Error(from); await r.fulfill({ response: res, body: was.replace(from, `${from} (window.folk ??= []).push(people);`) }); });
  await load(page); await inTheStreet(page); await still(page); await page.evaluate(() => window.folk.forEach((l) => { l.length = 0; }));
  const a = await her(page); await page.touchscreen.tap(290, 500);
  const g = await going(page); expect(g.on).toBe(true); expect(g.far).toBe(false);
  expect(Math.hypot(g.end.x - a.x, g.end.z - a.z)).toBeGreaterThan(1);
  await page.evaluate(() => window.Farm3DScene.walkOn(20)); const b = await her(page);
  expect(Math.hypot(g.end.x - b.x, g.end.z - b.z)).toBeLessThan(0.1); expect((await going(page)).on).toBe(false);
  // Herself is a way of saying stop.
  await page.evaluate(() => { const s = window.Farm3DScene; const p = s.farmerAt(); s.goTo(p.x + 60, p.z + 20); });
  expect((await going(page)).on).toBe(true);
  await expect.poll(async () => { // she is walking, and may be out from under the finger by the time it is down
    const me = await page.evaluate(() => window.Farm3DScene.herOnScreen());
    await page.touchscreen.tap(me.x, me.y); return (await going(page)).on;
  }).toBe(false);
  // From behind her house to the street, which is round it and out at the gate.
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const out = [];
    for (const [from, to] of [[s.yardPoint(0, 5), s.nino7At(-5, 17)], [s.nino7At(-5, 17), s.yardPoint(0, 0)]]) {
      s.putHerAt(...from); const [x, z] = to; const ok = s.goTo(x, z); for (let k = 0; k < 120 && s.going().on; k += 1) { s.walkOn(0.4); await new Promise((r) => requestAnimationFrame(r)); } const p = s.farmerAt(); // the gate is opened by the pictures
      out.push({ ok, off: Math.hypot(p.x - x, p.z - z) });
    }
    return out;
  });
  for (const t of got) { expect(t.ok).toBe(true); expect(t.off).toBeLessThan(2.5); }
});

test('from number 7 to the bazaar and into the garden by the fountain, by touching the map', async ({ page }) => {
  await load(page); await inTheStreet(page);
  const map = page.locator('#townMap');
  await map.tap(); await expect(map).toHaveAttribute('aria-expanded', 'true'); await expect(page.locator('.map-feet')).toBeVisible();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const box = await map.boundingBox();
  // The corner with the cross in it only puts it away.
  await page.touchscreen.tap(box.x + box.width - 26, box.y + 26); await expect(map).toHaveAttribute('aria-expanded', 'false'); expect((await going(page)).on).toBe(false);
  await map.tap(); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const [stop, spot] = await page.evaluate(() => { const s = window.Farm3DScene; const p = s.khoniCentre().stop; return [{ x: p.x, z: p.z }, s.onTownMap(p.x, p.z)]; });
  const inner = await map.locator('canvas').boundingBox();
  await page.touchscreen.tap(inner.x + spot[0], inner.y + spot[1]);
  await expect(map).toHaveAttribute('aria-expanded', 'false');
  const g = await going(page); expect(g.on).toBe(true); expect(g.far).toBe(true); expect(Math.hypot(g.end.x - stop.x, g.end.z - stop.z)).toBeLessThan(4);
  const way = await page.evaluate(() => { const s = window.Farm3DScene; let long = 0; let road = 0; let was = s.farmerAt(); for (let i = 0; i < 240 && s.going().on; i += 1) { const p = s.walkOn(0.5); s.khoniPeopleRun(0.5, 0.25); long += Math.hypot(p.x - was.x, p.z - was.z); if (s.khoniOnRoad(p.x, p.z, -0.6)) road += 1; was = p; } return { long, road, p: s.farmerAt(), end: s.going() }; });
  expect(way.end.on).toBe(false); expect(Math.hypot(way.p.x - stop.x, way.p.z - stop.z)).toBeLessThan(4.6); expect(way.long).toBeGreaterThan(150);
  // The garden was shut in by its own hedge, all the way round.
  const seats = await page.evaluate(() => {
    const s = window.Farm3DScene; const { park } = s.khoniCentre(); const from = s.farmerAt();
    return s.khoniSpots().filter((k) => k.kind === 'sit' && Math.hypot(k.x - park.x, k.z - park.z) < 9).map((k) => { s.putHerAt(from.x, from.z); s.goTo(k.stand.x, k.stand.z); s.walkOn(60); const p = s.farmerAt(); s.halt(); return Math.hypot(p.x - k.stand.x, p.z - k.stand.z); });
  });
  expect(seats.length).toBeGreaterThanOrEqual(8); for (const off of seats) expect(off).toBeLessThan(0.6);
});

test('from a field behind the gardens she finds the path that is nearest, and on the map a garden that is shut in all round is as good as the street before it', async ({ page }) => {
  await load(page); await inTheStreet(page);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene; const out = { far: 0, tried: 0, lost: [], off: [], slow: 0 }; const c = s.khoniCentre(); let seed = 7; const roll = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >>> 8) / 0x7fffff; };
    const nodes = s.khoniWalks().nodes.filter((n) => n[2]); const near = (x, z) => nodes.reduce((d, n) => Math.min(d, Math.hypot(n[0] - x, n[1] - z)), Infinity);
    const free = () => { for (;;) { const [x, z] = [-230 + roll() * 430, -400 + roll() * 800]; if (!s.khoniHit(x, z, 0.5) && near(x, z) > 12) return [x, z]; } };
    for (let k = 0; k < 60; k += 1) {
      const p = free(); if (!s.putHerAt(...p, 0)) continue;
      // Out of it, if there is a way out: some of them are shut in all round.
      const on = s.goTo(c.stop.x, c.stop.z); const { end } = s.going(); s.halt(); if (on) { out.far += 1; /* shut in, and the bazaar in sight: she goes up to the fence, and nowhere else */ if (Math.hypot(end.x - c.stop.x, end.z - c.stop.z) > 1 && s.goTo(c.station.x, c.station.z)) out.off.push(p); s.halt(); }
      // And to it from the street, or as near as one gets.
      s.putHerAt(c.stop.x, c.stop.z, 0); const t = performance.now(); if (!s.goTo(...p)) out.lost.push(p); out.slow = Math.max(out.slow, performance.now() - t); s.halt(); out.tried += 1;
    }
    return out;
  });
  expect(got.tried).toBeGreaterThan(40); expect(got.far).toBeGreaterThan(20); expect(got.off).toEqual([]); expect(got.lost).toEqual([]); expect(got.slow).toBeLessThan(3000);
});

test('there is a way out of her own yard to anywhere, and home to the beds from anywhere', async ({ page }) => {
  test.setTimeout(240_000);
  await load(page);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene; const c = s.khoniCentre(); const out = { from: 0, none: [], back: [] };
    for (let a = -13; a <= 13; a += 1) for (let b = -16; b <= 14; b += 1) {
      const [x, z] = s.nino7At(a, b);
      // Not in the hand's breadth along a fence, where she never is.
      if (![[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].every(([i, k]) => s.isHome(x + i, z + k) && s.putHerAt(x + i, z + k, 0))) continue;
      s.putHerAt(x, z, 0); out.from += 1; if (!s.goTo(c.stop.x, c.stop.z)) out.none.push([a, b]); s.halt();
    }
    const beds = [0, 5, 10, 15].map((i) => s.yardPoint(s.plotAt(i).x, s.plotAt(i).z));
    // From where the minibus stops at the station.
    s.putHerAt(c.station.x, c.station.z, 0);
    for (const [x, z] of beds) { const on = s.goTo(x, z); const { end } = s.going(); out.back.push(on && Math.hypot(end.x - x, end.z - z) < 1); s.halt(); }
    // And that is walked, and not only found: from the last bed to the street, by the gate.
    s.putHerAt(...beds[3], 0); s.goTo(c.stop.x, c.stop.z); for (let k = 0; k < 40 && s.isHome(s.farmerAt().x, s.farmerAt().z); k += 1) s.walkOn(1);
    return { ...out, still: s.isHome(s.farmerAt().x, s.farmerAt().z), on: s.going().on };
  });
  expect(got.from).toBeGreaterThan(150); expect(got.none).toEqual([]); expect(got.back).toEqual([true, true, true, true]);
  expect(got.still).toBe(false); expect(got.on).toBe(true);
});

test('sent by the slip, stopped, and told to keep on instead, she keeps on; and only who is sent to bed is put there', async ({ page }) => {
  await load(page, { hour: 21, day: 4, story: { at: 'pick', first: true, picked: 0, earned: 0 }, onboarded: true });
  // On the far side of the beds from the street.
  expect(await page.evaluate(() => { const s = window.Farm3DScene; const [x, z] = s.nino7At(-6, 17); const [bed] = s.touchable().filter((t) => t.is === 'plot').sort((p, q) => Math.hypot(q.at.x - x, q.at.z - z) - Math.hypot(p.at.x - x, p.at.z - z)); const far = Math.hypot(bed.at.x - x, bed.at.z - z); return [2, 2.5, 3, 1.5].some((k) => s.putHerAt(bed.at.x + ((bed.at.x - x) / far) * k, bed.at.z + ((bed.at.z - z) / far) * k, 0)); })).toBe(true);
  await expect(page.locator('#storyNote')).toContainText('Pick', { timeout: 15_000 });
  const sent = await page.evaluate(() => { const s = window.Farm3DScene; const was = s.arrival().mark; document.getElementById('storyGo').click(); const { on } = s.going(); s.halt(); s.putHerAt(...s.nino7At(-6, 17), 1.8); return { was, on, now: s.arrival().mark, kept: s.keepOn() }; });
  // The nearest ripe bed is another one from here, which is not to turn her round.
  expect(sent.kept).toBe(true); expect(Math.hypot(sent.was.x - sent.now.x, sent.was.z - sent.now.z)).toBeGreaterThan(2);
  await page.waitForTimeout(1200); const end = await page.evaluate(() => { const s = window.Farm3DScene; s.walkOn(0.2); const g = s.going(); s.halt(); return g.on ? g.end : 'nowhere'; });
  expect(end === null || (end !== 'nowhere' && Math.hypot(end.x - sent.now.stand.x, end.z - sent.now.stand.z) > 1.5)).toBe(true);
  const day = () => page.evaluate(() => window.Farm3DBridge.getState().day); expect(await day()).toBe(4);
  // Home by a touch on it is only home; and sent there to bed it is bed.
  const home = (bed) => page.evaluate((b) => { const s = window.Farm3DScene; const { door } = s.nino7(); s.putHerAt(...s.nino7At(-6, 17), 0); if (b) s.goToBed(); else s.goTo(door.x, door.z); for (let k = 0; k < 60 && s.going().on; k += 1) s.walkOn(1); return s.isHome(s.farmerAt().x, s.farmerAt().z); }, bed);
  expect(await home(false)).toBe(true); await page.waitForTimeout(1200); expect(await day()).toBe(4);
  expect(await home(true)).toBe(true); await expect.poll(day, { timeout: 10_000 }).toBe(5);
});

test('a cow in the way is gone round, and where there is no going round it she gets by', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene; s.khoniTrafficOut(true); const out = [];
    // In at three gates with one standing in it, where a cow is as wide as there is room; and across the football pitch.
    const homes = s.khoniHomes().filter((h) => !h.who); const pitch = s.khoniStreets().greens.stadium; const mid = [0, 1].map((k) => pitch.reduce((a, p) => a + p[k], 0) / pitch.length);
    const ins = [20, 90, 170].map((n) => { const h = homes[n]; const o = [Math.sin(h.yaw), Math.cos(h.yaw)]; const at = (d) => [h.gate.x + o[0] * d, h.gate.z + o[1] * d]; return [at(1.6), at(-3), at(0)]; });
    for (const [from, to, cow] of [...ins, [[mid[0] - 9, mid[1]], [mid[0] + 9, mid[1] + 1], [mid[0], mid[1] + 0.4]]]) {
      if (!s.putHerAt(...from, 0) || !s.goTo(...to)) { out.push('cannot set off'); continue; }
      s.walkOn(1); s.khoniCow(...cow, 900); let least = 9; let k = 0;
      for (; k < 160 && s.going().on; k += 1) { s.walkOn(0.25); if (k % 2) s.khoniPeopleRun(0.1, 0.1); const h = s.farmerAt(); least = Math.min(least, Math.hypot(h.x - cow[0], h.z - cow[1])); }
      const h = s.farmerAt(); s.halt(); out.push({ off: Math.hypot(h.x - to[0], h.z - to[1]) < 1, met: least < 2.5, long: k * 0.25 < 35 });
    }
    // One she is only walking beside is as wide as ever. (Away from any she has just been leaning on, which is narrow until she has left it.)
    // And she is there herself: whatever strays about far from her is taken away every few seconds, the one that is asked about as well.
    s.stepOnFoot(...s.nino7At(0, 6), ...s.nino7At(0.1, 6)); const [x, z] = s.nino7At(0, 18); s.putHerAt(...s.nino7At(4, 18), 0); s.khoniCow(x, z, 900); s.khoniPeopleRun(0.1, 0.1); const by = s.stepOnFoot(x + 1, z, x + 0.5, z); out.push(Math.hypot(by.x - x, by.z - z) > 0.7);
    return out;
  });
  expect(got).toEqual([...Array(4).fill({ off: true, met: true, long: true }), true]);
});

test('at the edge of town a step is a step, and nobody is thrown to the other end of it', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene; const out = { steps: 0, edge: 0, far: 0, past: 0 }; const { stop } = s.khoniCentre();
    // Outwards from the middle all the way round to where the town ends, and on past that by a little and by more.
    for (let k = 0; k < 720; k += 1) {
      const [u, v] = [Math.sin((k * Math.PI) / 360), Math.cos((k * Math.PI) / 360)]; let r = 0;
      while (r < 400 && s.khoniPast(stop.x + u * r, stop.z + v * r) <= 0) r += 0.5;
      for (const [from, to] of [[r - 0.4, r + 0.2], [r + 0.02, r + 0.3], [r + 0.3, r]]) {
        const [x, z] = [stop.x + u * from, stop.z + v * from]; if (s.khoniHit(x, z)) continue; // in a house, where nobody can be
        const p = s.stepOnFoot(x, z, stop.x + u * to, stop.z + v * to);
        out.steps += 1; out.edge += s.khoniPast(p.x, p.z) < 0.7 ? 1 : 0; out.past += s.khoniPast(x, z) > 0 ? 1 : 0; out.far = Math.max(out.far, Math.hypot(p.x - x, p.z - z));
      }
    }
    return out;
  });
  expect(got.steps).toBeGreaterThan(1200); expect(got.past).toBeGreaterThan(700); expect(got.edge).toBe(got.steps); expect(got.far).toBeLessThan(2);
});

test('a way round something is looked for a few steps on, and never over half the town', async ({ page }) => {
  await page.goto('/');
  const got = await page.evaluate(async () => {
    const { buildGoing } = await import('/going.js'); const g = buildGoing(); const asked = [];
    const find = (a, b) => { asked.push(Math.hypot(b.x - a.x, b.z - a.z)); return [{ x: a.x + 1, z: a.z + 1 }, { x: b.x, z: b.z }]; };
    const me = { x: 0, z: 0 }; const far = [{ x: 0, z: 130 }, { x: 5, z: 140 }];
    g.set(far.map((p) => ({ ...p })), {}); const ok = g.round(me, find); const left = g.state().left;
    g.set([{ x: 0, z: 6 }, { x: 0, z: 130 }], {}); g.round(me, find);
    return { ok, asked, left, end: g.end() };
  });
  expect(got.ok).toBe(true); expect(Math.max(...got.asked)).toBeLessThan(14.01); expect(got.asked[1]).toBeCloseTo(6, 5);
  expect(got.left).toBeGreaterThan(2); expect(got.end).toMatchObject({ x: 0, z: 130 }); // where she is going is what it was
});

test('somebody is gone up to and spoken to, a bench is sat on, and a bed is not left for either', async ({ page }) => {
  await load(page);
  const found = await page.evaluate(async () => {
    const s = window.Farm3DScene; const out = {}; s.khoniPeopleRun(20);
    // A bench with nobody on it nor on the way to it, from three metres in front.
    s.khoniFolkOut(true);
    for (const seat of s.khoniSpots().filter((k) => k.kind === 'sit' && k.high && k.by === null && !k.coming)) {
      const at = [seat.stand.x + Math.sin(seat.yaw) * 3, seat.stand.z + Math.cos(seat.yaw) * 3];
      if (s.khoniHit(...at, 0.4)) continue;
      s.putHerAt(...at, seat.yaw + Math.PI); s.khoniStandBehind(...at, seat.yaw + Math.PI);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const t = s.touchable().find((k) => k.is === 'seat' && k.id === seat.id);
      if (t?.ahead && t.seen) return { seat: t };
    }
    return out;
  });
  expect(found.seat).toBeTruthy();
  await page.evaluate(({ x, y }) => window.Farm3DScene.touchAt(x, y), found.seat);
  await page.evaluate(() => window.Farm3DScene.walkOn(12));
  expect(await page.evaluate(() => window.Farm3DScene.isSat())).toBe(true);
  // Touched the ground, she gets up and goes.
  await page.evaluate(() => { const s = window.Farm3DScene; const p = s.farmerAt(); s.goTo(p.x + Math.sin(p.facing) * 3, p.z + Math.cos(p.facing) * 3); });
  expect(await page.evaluate(() => { const s = window.Farm3DScene; s.walkOn(4); return s.isSat(); })).toBe(false);

  const said = await page.evaluate(async () => {
    const s = window.Farm3DScene; s.halt(); const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    // Whoever is about just now may all be round a corner, or in talk with somebody: then it is looked again a little later.
    for (let t = 0; t < 6; t += 1) { if (t) s.khoniPeopleRun(20); for (const w of s.khoniPeople().who.filter((p) => p.do === 'stand' || p.speed > 0.3 || p.do === 'walk')) {
      for (const yaw of [0, 1.57, 3.14, 4.71]) {
        const at = [w.x - Math.sin(yaw) * 4, w.z - Math.cos(yaw) * 4]; if (s.khoniHit(...at, 0.4)) continue;
        s.putHerAt(...at, yaw); s.khoniStandBehind(...at, yaw); await frame();
        const t = s.touchable().find((k) => k.is === 'person' && k.id === w.id); if (!t?.ahead || !t.seen || t.x < 60 || t.x > 330 || t.y < 60 || t.y > 700) continue;
        if (!s.touchAt(t.x, t.y)) continue; if (s.going().then === null) { s.halt(); continue; }
        for (let i = 0; i < 40 && s.going().on; i += 1) { s.walkOn(0.25); s.khoniPeopleRun(0.25, 0.125); }
        const words = document.querySelector('.speech-said')?.textContent; if (words) return words;
      }
    } }
    return null;
  });
  expect(said).toBeTruthy();
});

test('the slip goes there and the letter is in the menu, and in Farm City a door is gone in at', async ({ page }) => {
  await load(page, { story: { at: 'way', first: true, picked: 0, earned: 0 } });
  await page.evaluate(() => { const s = window.Farm3DScene; const c = s.khoniCentre().station; s.putHerAt(c.x, c.z, 0); });
  const note = page.locator('#storyGo'); await expect(note).toBeVisible(); await expect(note).toHaveAccessibleName(/Go there/);
  await note.tap(); const g = await going(page); expect(g.on).toBe(true); expect(g.far).toBe(true);
  await page.evaluate(() => window.Farm3DScene.halt());
  // Somewhere there is to go to, by a touch: but not while the letter is being read.
  const touch = () => page.evaluate(() => { const s = window.Farm3DScene; const at = []; for (let x = 60; x < 380; x += 60) for (let y = 300; y < 760; y += 60) { if (s.touchAt(x, y)) at.push([x, y]); s.halt(); } return at.length; });
  expect(await touch()).toBeGreaterThan(5);
  await page.locator('#menuBtn').tap(); await page.locator('#moreLetter').tap(); await expect(page.locator('#letter')).toBeVisible();
  expect(await touch()).toBe(0);
});

test('in the country she goes round the houses, in at a door, and out again', async ({ page }) => {
  await load(page, { hour: 11 });
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    s.board(); s.travel('country'); s.alight(); await s.citizens(); const from = s.farmerAt();
    const ways = [[6, -8], [-4, -12], [14, 6]].map(([a, b]) => { s.goTo(from.x + a, from.z + b); const { end } = s.going(); s.walkOn(30); const p = s.farmerAt(); s.halt(); return Math.hypot(p.x - end.x, p.z - end.z); });
    await frame(); const kinds = [...new Set(s.touchable().map((t) => t.is))];
    // Round the corner from the pharmacy, and in at its door by touching that.
    const look = async (is, id = null) => { for (let i = 0; i < 90; i += 1) { await frame(); const t = s.touchable().find((o) => o.is === is && o.id === id); if (t?.ahead && t.x > 5 && t.x < 385 && t.y > 5 && t.y < 775) return t; } return null; };
    const walk = async () => { for (let i = 0; i < 90 && s.going().on; i += 1) { s.walkOn(0.4); await frame(); } };
    const { out } = s.shopDoors().find((d) => d.id === 'pharmacy'); const { outside } = s.shopDoors().find((d) => d.id === 'pharmacy');
    s.putFarmerAt(outside.x + out.x * 1.5 + 3, outside.z + out.z * 1.5); s.goTo(outside.x + 1.5, outside.z); await walk();
    const door = await look('enter', 'pharmacy'); if (door) s.touchAt(door.x, door.y); await walk();
    for (let i = 0; i < 90 && !s.interior(); i += 1) await frame();
    const room = s.interior()?.id ?? null;
    const at = s.farmerAt(); s.goTo(at.x + 0.6, at.z + 0.2); await walk(); const moved = Math.hypot(s.farmerAt().x - at.x, s.farmerAt().z - at.z);
    const back = await look('leave'); if (back) s.touchAt(back.x, back.y); await walk(); for (let i = 0; i < 90 && s.interior(); i += 1) await frame();
    // All the ground that is joined on, and not only what she stands on.
    const { villa } = s.dreamSites(); s.putFarmerAt(outside.x, outside.z); s.goTo(villa.x, villa.z); const e = s.going().end; const short = Math.hypot(e.x - villa.x, e.z - villa.z); s.halt();
    return { short, ways, kinds, door: !!door, room, moved, back: !!back, after: s.interior() };
  });
  for (const off of got.ways) expect(off).toBeLessThan(0.3);
  expect(got.short).toBeLessThan(23);
  expect(got.kinds).toContain('enter');
  expect(got.door).toBe(true); expect(got.room).toBe('pharmacy'); expect(got.moved).toBeGreaterThan(0.4); expect(got.back).toBe(true); expect(got.after).toBe(null);
});
