/* Her own house (indoors.js, furnish.js): up the stair and in at the front door, and
   down into the half cellar under it, by the half balcony before either of its doors. Points in it are in the house's
   own frame, as plot.js has them: u to the right of whoever looks at it from the
   street, v towards the street. Ways are walked with her own clock run on. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 100, day: 3, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 16,
  plots: Array.from({ length: 16 }, () => ({ crop: 'wheat', plantedAt: Date.now() / 1000 - 3e5, spoilsAt: null, rotten: false })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 9, corn: 9, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'green_thumb'],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function load(page, more = {}, whole = true) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message));
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, ...more, lastSeenAt: Date.now() }]);
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }));
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async () => {
    await window.Farm3DScene.solidsReady();
    window.plan = await import('/plot.js');
    const s = window.Farm3DScene;
    window.at = () => { const a = s.farmerAt(); const [u, v] = window.plan.townToHouse(a.x, a.z); return { u, v, feet: s.farmerFeet(), ...s.house() }; };
    window.put = (u, v, yaw = 0, below = false) => s.putHerAt(...window.plan.houseToTown(u, v), window.plan.LOT.yaw + yaw, below);
    window.go = (u, v, how) => s.goTo(...window.plan.houseToTown(u, v), how);
    /** The stick, by which way it is to be over the ground, for so many seconds. */
    window.push = (u, v, seconds) => { const yaw = s.cameraYaw() - window.plan.LOT.yaw; return s.pushOn(u * Math.cos(yaw) - v * Math.sin(yaw), u * Math.sin(yaw) + v * Math.cos(yaw), seconds); };
    window.said = []; const b = window.Farm3DBridge; const say = b.announce; b.announce = (t) => { window.said.push(t); say(t); };
  });
  if (whole) await page.evaluate(() => document.body.classList.contains('whole') || document.getElementById('wholeBtn').click());
}
const at = (page) => page.evaluate(() => window.at());
const frames = (page, n = 3) => page.evaluate((k) => new Promise((done) => { let i = 0; const tick = () => { i += 1; if (i >= k) done(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }), n);
const settled = (page) => page.waitForTimeout(400); // a door is not gone through twice in one push
const prompt = (page) => page.locator('#actionPrompt');
const stopClock = (page, hour) => page.evaluate((h) => { Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => h, set() {}, enumerable: true, configurable: true }); }, hour);

test('the plan of it is the one that was drawn: a half cellar, and a floor over it with three rooms and two halls', async ({ page }) => {
  await load(page, {}, false);
  const got = await page.evaluate(() => {
    const { HOUSE, PLAN } = window.plan; const s = window.Farm3DScene; const out = { down: HOUSE.down, up: HOUSE.up, low: PLAN.house.low, high: PLAN.house.high, parts: {}, inner: {}, none: {}, two: {}, doors: HOUSE.doors };
    // Whose room each piece of the floor is, and that it is somebody's, and one's only.
    for (const floor of ['up', 'low']) {
      let none = 0; let two = 0;
      for (let u = HOUSE.side.l + 0.1; u < HOUSE.side.r; u += 0.1) for (let v = HOUSE.side.k + 0.1; v < HOUSE.side.f; v += 0.1) {
        const n = Object.values(HOUSE.parts[floor]).filter((all) => all.some(([a, b, c, d]) => u > a && u < b && v > c && v < d)).length;
        if (!n) none += 1; else if (n > 1) two += 1;
      }
      out.none[floor] = none; out.two[floor] = two; out.parts[floor] = Object.keys(HOUSE.parts[floor]).sort();
      out.inner[floor] = HOUSE.walls[floor].filter((w) => w.door).map((w) => w.id).sort();
    }
    return out;
  });
  // Half a metre under the ground and no more, and one can stand up in it.
  expect(got.down).toBe(-0.5); expect(got.low).toBeGreaterThan(1.85);
  expect(got.up).toBeGreaterThan(1.3); expect(got.high).toBeGreaterThan(2.5);
  // Below there is no hall behind: that door opens into the room.
  expect(got.parts).toEqual({ up: ['back', 'back hall', 'front', 'front hall', 'long'], low: ['back', 'front', 'front hall', 'long'] });
  expect(got.two).toEqual({ up: 0, low: 0 }); for (const n of Object.values(got.none)) expect(n).toBeLessThan(260); // the lines between them
  // Each floor from the street's side and from the other, and both of the back ones to the right.
  const by = (floor, side) => Object.values(got.doors).filter((d) => d.floor === floor && d.side === side);
  for (const floor of ['up', 'low']) for (const side of [1, -1]) expect(by(floor, side), `${floor} ${side}`).toHaveLength(1);
  expect(got.doors.front.u).toBeGreaterThan(1); expect(got.doors.back.u).toBeGreaterThan(2); expect(got.doors.under.u).toBeGreaterThan(2);
  // One bedroom is gone into from the other, too; and below, the store from the kitchen.
  expect(got.inner).toEqual({ up: ['back hall', 'before', 'behind', 'between', 'front hall', 'middle'], low: ['before', 'between', 'front hall', 'middle'] });
  expect(page.broke).toEqual([]);
});

test('up the stair with the stick, a step at a time and not over its side, in at the front door, and out again', async ({ page }) => {
  await load(page);
  await page.evaluate(() => window.put(1.75, 7.2, Math.PI)); await frames(page);
  // Up it, and never more than a step in a step.
  const up = await page.evaluate(() => { const all = []; for (let i = 0; i < 40 && window.at().v > 4.5; i += 1) { window.push(0, -1, 0.1); all.push([window.at().v, window.at().up]); } return all; });
  expect(up.at(-1)[1]).toBeGreaterThan(1.5);
  for (let i = 1; i < up.length; i += 1) { expect(up[i][1]).toBeGreaterThanOrEqual(up[i - 1][1] - 1e-6); expect(up[i][1] - up[i - 1][1]).toBeLessThan(0.45); }
  // Nor over the rail, halfway up: she would be two metres in the air.
  const side = await page.evaluate(() => { window.put(1.75, 5.2, 0); const all = []; for (const s of [-1, 1]) { window.put(1.75, 5.2, 0); window.push(s, 0, 0.8); all.push(window.at()); } window.put(1.75, 4.6, Math.PI); return all; });
  for (const k of side) { expect(Math.abs(k.u - 1.75)).toBeLessThan(0.75); expect(k.up).toBeGreaterThan(0.6); }
  await settled(page); await page.evaluate(() => window.push(0, -1, 0.7)); await frames(page);
  let now = await at(page);
  expect(now.floor).toBe('up'); expect(now.room).toBe('front hall'); expect(now.feet).toBeCloseTo(0, 2);
  await expect(prompt(page)).toContainText('Out at the front');
  expect(await page.evaluate(() => window.said.filter((t) => t.includes('A table for guests')).length)).toBe(1);
  // Out by the same, and she is up on the landing and not on the ground before it.
  // (She has to turn round first, and that is not done at a run.)
  await settled(page); await page.evaluate(() => { for (let i = 0; i < 14 && window.at().floor; i += 1) window.push(0, 1, 0.05); }); await frames(page);
  now = await at(page);
  expect(now.floor).toBeNull(); expect(now.feet).toBeCloseTo(await page.evaluate(() => window.plan.HOUSE.up), 1); // as high as the floor she has come off
  expect(now.v).toBeGreaterThan(3.3);
  await expect(prompt(page)).toContainText('Go in');
  expect(page.broke).toEqual([]);
});

test('by the back: along the wall, up, and in, and there is a way through to the front', async ({ page }) => {
  await load(page);
  await page.evaluate(() => window.put(-0.6, -4.3, Math.PI / 2)); await frames(page);
  await page.evaluate(() => { for (let i = 0; i < 60 && window.at().u < 3.4; i += 1) window.push(1, 0, 0.1); }); await frames(page);
  let now = await at(page); expect(now.up).toBeGreaterThan(1.8); expect(now.floor).toBeNull();
  await expect(prompt(page)).toContainText('Go in');
  await settled(page); await page.evaluate(() => window.push(0, 1, 0.45)); await frames(page);
  now = await at(page); expect([now.floor, now.room]).toEqual(['up', 'back hall']);
  await expect(prompt(page)).toContainText('Out at the back');
  // Sent to the front hall, and straight through the long room to it, by the door there is behind it now.
  const rooms = await page.evaluate(() => { window.go(1.75, 2.6); const seen = [window.at().room]; for (let t = 0; t < 20 && window.Farm3DScene.going().on; t += 0.1) { window.Farm3DScene.walkOn(0.1); const { room } = window.at(); if (room && room !== seen.at(-1)) seen.push(room); } return seen; });
  expect(rooms).toEqual(['back hall', 'long', 'front hall']);
  expect(page.broke).toEqual([]);
});

test('down into the cellar and up again, at both ends of it, and there is no way from there to the floor over it', async ({ page }) => {
  await load(page);
  const low = await page.evaluate(() => -window.plan.SUNK);
  // Straight down to the one in front, and from the side to the one behind.
  for (const [door, u, v, yaw, way] of [['cellar', 0.3, 5.4, Math.PI, -1], ['under', 5, -4.2, -Math.PI / 2, 1]]) {
    expect(await page.evaluate((p) => window.put(...p), [u, v, yaw])).toBe(true); await settled(page);
    if (way > 0) await page.evaluate(() => { for (let t = 0; t < 2 && window.at().u > 3.5; t += 0.05) window.push(-1, 0, 0.05); });
    // On until she is in, and two steps more: there is nothing in there behind that would stop her.
    await page.evaluate((w) => { for (let t = 0; t < 1.5 && !window.at().floor; t += 0.1) window.push(0, w, 0.1); window.push(0, w, 0.2); }, way); await frames(page);
    const now = await at(page);
    expect([door, now.floor, now.room]).toEqual([door, 'low', way < 0 ? 'front hall' : 'long']);
    await expect(prompt(page)).toContainText(way < 0 ? 'Up and out at the front' : 'Up and out at the back');
    await prompt(page).tap(); await frames(page);
    const out = await at(page); expect(out.floor).toBeNull(); expect(out.up).toBeCloseTo(low, 6); expect(Math.sign(out.v)).toBe(-way);
  }
  expect(await page.evaluate(() => window.said.filter((t) => t.includes('The kitchen')).length)).toBe(1); // it is said the once
  // Told to go from the one to the other she goes out, and round, and up.
  const got = await page.evaluate(() => { const s = window.Farm3DScene; s.enter('cellar'); s.goToBed(); let out = 0; let high = 0; for (let t = 0; t < 40 && s.going().on; t += 0.1) { s.walkOn(0.1); const k = window.at(); if (!k.floor) { out += 0.1; high = Math.max(high, k.up); } } return { out, high, end: window.at() }; });
  expect(got.out).toBeGreaterThan(1); expect(got.high).toBeGreaterThan(1.7); expect(got.end.floor).toBe('up');
  expect(page.broke).toEqual([]);
});

/* What the half cellar has before each of its doors, below the landing of the one over it. */
const PORCHES = [['front', 'cellar', [0.4, 4.1]], ['back', 'under', [3.3, -4.3]]];
test('below the landing there is half a balcony, two steps down in the open: before the house and behind it', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async (all) => {
    const s = window.Farm3DScene; const { HOUSE, SUNK, houseToTown } = window.plan; const out = { sunk: SUNK, up: HOUSE.up }; const mid = ([a, b, c, d]) => [(a + b) / 2, (c + d) / 2];
    for (const [k, door, [u, v]] of all) {
      const { area, step, way, from } = HOUSE.porches[k]; const land = HOUSE.landings[k];
      window.put(from[0] - way[0], from[1] - way[1]); s.khoniStandBehind(...houseToTown(from[0] - way[0], from[1] - way[1]), window.plan.LOT.yaw + Math.atan2(way[0], way[1])); for (let i = 0; i < 6; i += 1) await new Promise((r) => requestAnimationFrame(r)); // what is not in the picture is not there to be asked
      const ground = s.farmerFeet() - s.house().up;
      const drawn = (p, high = 1) => { const y = s.drawnAt(...houseToTown(...p), ground + high); return y === null ? null : y - ground; };
      const o = { door, under: area[0] >= land[0] && area[1] <= land[1] && area[2] >= land[2] && area[3] <= land[3], way: HOUSE.doors[door].u > area[0] && HOUSE.doors[door].u < area[1] };
      // What is drawn there: all over the floor of it, on the step, and before that; and over it.
      const { u: du } = HOUSE.doors[door]; o.floor = [[du, v], [u, v], [area[0] + 0.7, v], [area[1] - 0.25, v]].map((p) => drawn(p)); o.step = drawn(mid(step)); o.out = drawn([from[0] - way[0] * 0.4, from[1] - way[1] * 0.4]); o.slab = drawn([u, v], 2.2);
      // And how high she stands: on the one, and on the other, which is the same place.
      o.below = [window.put(u, v, 0, true), window.at().up]; o.above = [window.put(u, v), window.at().up]; o.others = s.khoniHit(...houseToTown(u, v), 0.3)?.id;
      out[k] = o;
    }
    return out;
  }, PORCHES);
  // One step or two: each a third of the way to the floor inside, and that is half a metre down.
  expect(got.sunk).toBeGreaterThan(0.3); expect(got.sunk).toBeLessThan(0.45);
  for (const [k, door] of PORCHES) {
    const o = got[k]; expect([o.door, o.under, o.way], k).toEqual([door, true, true]);
    for (const y of o.floor) expect(y, `${k}: ${o.floor}`).toBeCloseTo(-got.sunk, 1);
    expect(o.step, k).toBeCloseTo(-got.sunk / 2, 2); expect(Math.abs(o.out), k).toBeLessThan(0.07); expect(o.slab, k).toBeCloseTo(o.above[1], 2);
    expect(o.below[0], k).toBe(true); expect(o.below[1], k).toBeCloseTo(-got.sunk, 6); expect(o.above[0], k).toBe(true); expect(o.above[1], k).toBeCloseTo(got.up - 0.06, 6); expect(o.others, k).toBe('stair');
  }
  expect(page.broke).toEqual([]);
});

test('whoever is under the balcony does not get up through it nor out over its wall, and whoever is on it does not fall down the steps', async ({ page }) => {
  await load(page);
  const got = await page.evaluate((all) => {
    const { HOUSE } = window.plan; const out = {};
    for (const [k, , [u, v]] of all) {
      const s = k === 'front' ? 1 : -1; const { area } = HOUSE.porches[k]; const side = k === 'front' ? 1 : -1; // where the stair is, and in front the steps are to the street
      const run = (below, a, b) => { window.put(u, v, 0, below); window.push(a, b, 1.6); return window.at(); };
      out[k] = {
        area, stair: run(true, side, 0), wall: [[-side, s], [side, s]].map(([a, b]) => { window.put(k === 'front' ? -0.5 : 3, v, 0, true); window.push(0, b, 1.2); return window.at(); })[0],
        // From above: out over the steps, and along the rail there.
        over: k === 'front' ? run(false, 0, 1) : run(false, 1, 0),
        // And the way it is meant to go, both ways: out at the opening, up the steps.
        out: (() => { window.put(u, v, 0, true); const highs = []; for (let i = 0; i < 24; i += 1) { window.push(k === 'front' ? 0 : 1, k === 'front' ? 1 : 0, 0.05); highs.push(window.at().up); } return { highs, end: window.at() }; })(),
      };
    }
    return out;
  }, PORCHES);
  for (const [k] of PORCHES) {
    const o = got[k]; const [a, b, c, d] = o.area;
    for (const q of [o.stair, o.wall]) { expect(q.floor, k).toBeNull(); expect(q.up, k).toBeLessThan(-0.33); expect(q.u > a && q.u < b && q.v > c && q.v < d, `${k}: ${q.u} ${q.v}`).toBe(true); }
    expect(o.over.up, k).toBeGreaterThan(1.88); expect(o.over.u > a && o.over.u < b && o.over.v > c && o.over.v < d, `${k}: ${o.over.u} ${o.over.v}`).toBe(true);
    // Never more at a time than there is of a step, and never down again.
    expect(o.out.end.up, k).toBeCloseTo(0, 3); expect(o.out.highs[0], k).toBeLessThan(-0.3); o.out.highs.slice(1).forEach((h, i) => { const by = h - o.out.highs[i]; expect(by, `${k}: ${o.out.highs}`).toBeGreaterThan(-1e-6); expect(by, `${k}: ${o.out.highs}`).toBeLessThan(0.27); });
  }
  expect(page.broke).toEqual([]);
});

test('sent from under the balcony on to it she goes round by the stair, and back; and each door is gone in at from where it is', async ({ page }) => {
  await load(page);
  for (const [k, door, [u, v]] of PORCHES) {
    const got = await page.evaluate(([k, u, v]) => {
      const s = window.Farm3DScene; const { HOUSE } = window.plan; const [a, b, c, d] = HOUSE.porches[k].area; window.put(u, v, 0, true); const legs = [];
      for (const high of [true, false]) { const o = { went: window.go(u, v, { high }), out: 0, jump: 0 }; let was = window.at().up; for (let t = 0; t < 25 && s.going().on; t += 0.05) { s.walkOn(0.05); const q = window.at(); if (!(q.u > a && q.u < b && q.v > c && q.v < d)) o.out += 0.05; o.jump = Math.max(o.jump, Math.abs(q.up - was)); was = q.up; } o.end = window.at(); legs.push(o); }
      return legs;
    }, [k, u, v]);
    for (const [i, o] of got.entries()) { expect(o.went, k).toBe(true); expect(o.out, k).toBeGreaterThan(2); expect(o.jump, k).toBeLessThan(0.27); expect(Math.hypot(o.end.u - u, o.end.v - v), k).toBeLessThan(0.35); expect(o.end.up, k).toBeCloseTo(i ? -0.373 : 1.89, 2); }
    // From here it is down that there is to be gone; and from up there, by the other door, in.
    await frames(page); await expect(prompt(page)).toContainText('Down to the living room');
    const { d } = await page.evaluate((k) => ({ d: window.plan.doorSteps(k).out }), k); await page.evaluate(([a, b]) => window.put(a, b), d); await frames(page); await expect(prompt(page)).toContainText('Go in');
    await prompt(page).tap(); await frames(page); expect((await at(page)).floor).toBe('up');
    const back = await page.evaluate((id) => { const s = window.Farm3DScene; s.leave(); s.enter(id); s.leave(); return window.at(); }, door); expect(back.floor).toBeNull(); expect(back.up, door).toBeCloseTo(-0.373, 2);
  }
  expect(page.broke).toEqual([]);
});

test('ground that is dug out is what there was less the hole, however it lies in it', async ({ page }) => {
  await page.route('**/bare.html', async (r) => { const index = await (await page.request.get('/index.html')).text(); r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` }); }); await page.goto('/bare.html');
  const got = await page.evaluate(async () => {
    const { around } = await import('/blocks.js'); const size = (p) => Math.abs(p.reduce((s, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * z; }, 0)) / 2;
    const pit = [[0, 0], [2, 0.4], [1.8, 1.4], [-0.2, 1]]; const inIt = (x, z, ring) => { const s = ring.map(([a, b], i) => { const [u, v] = ring[(i + 1) % ring.length]; return Math.sign((u - a) * (z - b) - (v - b) * (x - a)); }); return s.every((k) => k === s[0]); };
    const out = [];
    for (const [ring, turned] of [[pit, false], [[...pit].reverse(), true]]) for (const piece of [[[-5, -4], [6, -3], [1, 7]], [[-1, 0.5], [0.8, 0.6], [0.7, 5]], [[0.3, 0.3], [1, 0.4], [0.8, 0.9]], [[5, 5], [6, 5], [5, 6]]]) {
      const left = around(piece.map(([x, z]) => [x, z, x * 3 - z]), [ring]); const area = left ? left.reduce((s, t) => s + size(t), 0) : size(piece);
      let covers = 0; for (let x = -0.2; x < 2; x += 0.05) for (let z = 0; z < 1.4; z += 0.05) if (inIt(x, z, piece) && inIt(x, z, pit)) covers += 0.0025;
      out.push({ turned, none: left === null, whole: size(piece), area, covers, over: (left ?? []).some((t) => inIt((t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3, pit)), kept: (left ?? []).flat().every(([x, z, w]) => Math.abs(w - (x * 3 - z)) < 1e-9) });
    }
    return out;
  });
  for (const o of got) { expect(o.area, JSON.stringify(o)).toBeGreaterThan(o.whole - o.covers - 0.12); expect(o.area, JSON.stringify(o)).toBeLessThan(o.whole - o.covers + 0.12); expect(o.over).toBe(false); expect(o.kept).toBe(true); }
  expect(got.map((o) => o.none)).toEqual([false, false, false, true, false, false, false, true]);
});

test('every room is to be got to from every other, by herself, and never through a wall', async ({ page }) => {
  await load(page, {}, false);
  const wrong = await page.evaluate(() => {
    const s = window.Farm3DScene; const { HOUSE } = window.plan; const out = []; let ways = 0;
    const all = {
      front: { 'back hall': [0.5, -2.27], 'front hall': [0, 2.5], long: [1.2, -0.6], back: [-2.3, -0.9], front: [-1.5, 1.4] },
      under: { 'front hall': [0, 2.5], long: [3.2, 0.9], back: [-2.3, -1.6], front: [-1.5, 1.05] },
    };
    // Which two rooms have a door between them, as it was drawn.
    const doors = ['back hall|back', 'back|long', 'front hall|long', 'front hall|front', 'back|front']; const both = (all) => new Set(all.flatMap((k) => [k, k.split('|').reverse().join('|')]));
    for (const door of ['front', 'under']) {
      const next = both(door === 'front' ? [...doors, 'back hall|long'] : doors);
      const mids = all[door]; s.enter(door);
      for (const a in mids) for (const b in mids) {
        if (a === b) continue;
        window.put(...mids[a]); ways += 1;
        let was = s.house().room; const ok = window.go(...mids[b]);
        for (let t = 0; t < 25 && s.going().on; t += 0.05) { s.walkOn(0.05); const { room } = s.house(); if (room && room !== was) { if (!next.has(`${was}|${room}`)) out.push(`${door}: ${was} to ${room}, where there is no door`); was = room; } }
        if (!ok || was !== b) out.push(`${door}: from ${a} to ${b} she got to ${was}`);
      }
      // And in from outside each door of that floor is somewhere one can stand.
      for (const [id, d] of Object.entries(HOUSE.doors)) if (d.floor === s.house().floor) { const [u, v] = [d.u, window.plan.doorSteps(id).at[1] - d.side * 0.9]; window.put(...mids.long); window.go(u, v); for (let t = 0; t < 25 && s.going().on; t += 0.1) s.walkOn(0.1); const k = window.at(); if (Math.hypot(k.u - u, k.v - v) > 0.5) out.push(`${id}: ${k.u.toFixed(2)} ${k.v.toFixed(2)}`); }
      s.leave(door);
    }
    return { out, ways };
  });
  expect(wrong).toEqual({ out: [], ways: 32 });
});

test('wherever there is room to stand in it, she can be sent', async ({ page }) => {
  await load(page, {}, false);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene; const out = { of: {}, astray: [] };
    for (const door of ['front', 'cellar']) {
      s.enter(door); const spots = []; const { l, r, k, f } = window.plan.HOUSE.side;
      // With a hand's breadth to spare on every side: closer than that to a thing she stops a step short of it.
      for (let v = k + 0.3; v < f; v += 0.2) for (let u = l + 0.3; u < r; u += 0.2) if ([[0, 0], [0.16, 0], [-0.16, 0], [0, 0.16], [0, -0.16]].every(([a, b]) => window.put(u + a, v + b))) spots.push([u, v]);
      for (const [u, v] of spots) {
        window.put(0, 2.5); window.go(u, v); for (let t = 0; t < 14 && s.going().on; t += 0.1) s.walkOn(0.1);
        const now = window.at(); if (Math.hypot(now.u - u, now.v - v) > 0.35) out.astray.push(`${door}: to ${u.toFixed(1)} ${v.toFixed(1)}, and she is in the ${now.room} at ${now.u.toFixed(1)} ${now.v.toFixed(1)}`);
      }
      out.of[door] = spots.length; s.leave(door);
    }
    return out;
  });
  expect(got.astray).toEqual([]); for (const n of Object.values(got.of)) expect(n).toBeGreaterThan(200);
  expect(page.broke).toEqual([]);
});

test('with a finger: in at the door, over to a room, and out by touching the lawn', async ({ page }) => {
  await load(page);
  await page.evaluate(() => { window.put(1.3, 8.5, Math.PI); const [x, z] = window.plan.houseToTown(1.3, 8.5); window.Farm3DScene.khoniStandBehind(x, z, window.plan.LOT.yaw + Math.PI); });
  await expect.poll(() => page.evaluate(() => { const t = window.Farm3DScene.touchable().find((k) => k.is === 'enter' && k.id === 'front'); return t.seen && t.x > 20 && t.x < 370 && t.y > 60 && t.y < 600; })).toBe(true);
  // Whether she goes is asked when the touch has been heard, which on a slow machine may be a while.
  await page.evaluate(() => { window.heard = 0; window.addEventListener('pointerup', () => { window.heard += 1; }); });
  const finger = async (find, arg) => { const [x, y] = await page.evaluate(find, arg); const was = await page.evaluate(() => window.heard); await page.touchscreen.tap(x, y); await page.waitForFunction((n) => window.heard > n, was); await expect.poll(() => page.evaluate(() => { window.Farm3DScene.walkOn(0.5); return window.Farm3DScene.going().on; }), { timeout: 20_000 }).toBe(false); };
  // The camera has a look round first, and where the door is then is asked in the same breath.
  await page.waitForTimeout(2500);
  await finger(() => { const t = window.Farm3DScene.touchable().find((k) => k.is === 'enter' && k.id === 'front'); return [t.x, t.y]; });
  expect((await at(page)).floor).toBe('up');
  const floor = ([u, v]) => { const [x, z] = window.plan.houseToTown(u, v); const p = window.Farm3DScene.onScreen(x, 0.02, z); return [p.x, p.y]; };
  await page.waitForTimeout(900); await finger(floor, [1.35, -0.6]);
  let now = await at(page); expect(now.room).toBe('long'); expect(Math.hypot(now.u - 1.35, now.v + 0.6)).toBeLessThan(0.45);
  await page.waitForTimeout(900); await finger(floor, [2.6, 2.4]);
  now = await at(page); expect(now.room).toBe('front hall'); // the floor by the door, and not the door
  await page.waitForTimeout(900); await finger(floor, [3.1, 4.6]);
  expect((await at(page)).floor).toBeNull();
  expect(page.broke).toEqual([]);
});

test('home to bed from the street is her own bed, and she gets up beside it', async ({ page }) => {
  await load(page, { hour: 21.5 }); await stopClock(page, 21.5);
  await page.evaluate(() => { const s = window.Farm3DScene; s.khoniTrafficOut(true); s.khoniFolkOut(true); s.putHerAt(...s.nino7At(9, 17), 0); }); await frames(page);
  await expect(page.locator('#sleepBtn')).toHaveText(/Home to bed/);
  await page.evaluate(() => { delete window.Farm3DBridge.getState().hour; window.Farm3DBridge.getState().hour = 21.5; });
  await page.locator('#sleepBtn').tap();
  // The veil comes down over somebody who is lying in it.
  await expect.poll(() => page.evaluate(() => { const s = window.Farm3DScene; for (let t = 0; t < 1 && s.going().on; t += 0.25) s.walkOn(0.25); const { floor, room, lying, feet } = window.at(); return [floor, room, lying, lying && feet > 0.5]; }), { timeout: 40_000, intervals: [30] }).toEqual(['up', 'front', true, true]);
  await expect.poll(() => page.evaluate(() => window.Farm3DBridge.getState().day), { timeout: 15_000 }).toBe(4);
  const now = await at(page);
  expect([now.floor, now.room, now.lying]).toEqual(['up', 'front', false]); expect(now.feet).toBeCloseTo(0, 2);
  // And one that is stood beside it at night is asked, once, and not by two buttons.
  await stopClock(page, 22); await expect(prompt(page)).toContainText('Sleep until morning'); await expect(page.locator('#sleepBtn')).toBeHidden();
  expect(page.broke).toEqual([]);
});

test('the only kitchen is below, and the only fire; over it are two bedrooms, and every bed is one to sleep in', async ({ page }) => {
  await load(page, { hour: 22 }); await stopClock(page, 22);
  const floors = await page.evaluate(() => {
    const s = window.Farm3DScene; const { HOUSE, townToHouse } = window.plan; const out = {};
    const room = ([u, v]) => Object.keys(HOUSE.parts.up).find((id) => HOUSE.parts.up[id].some(([a, b, c, d]) => u >= a && u <= b && v >= c && v <= d));
    for (const [floor, door] of [['up', 'front'], ['low', 'cellar']]) {
      s.enter(door); const r = s.interior();
      const beds = r.beds.map((b) => {
        // She stands beside it, and from her crown to her heels there is bed under her; and it is a bed's height, and hers is the one she lies down in.
        const spec = HOUSE.beds.find((k) => k.id === b.id); const [head, feet] = [window.plan.houseToTown(...spec.head), [b.feet.x, b.feet.z]];
        const on = [head, feet, [(head[0] + feet[0]) / 2, (head[1] + feet[1]) / 2]].map(([x, z]) => !s.putHerAt(x, z)); const stood = s.putHerAt(b.x, b.z); const lies = s.abed(true); const now = s.house(); s.abed(false);
        return { id: b.id, room: [...new Set([[b.x, b.z], head, feet].map((k) => room(townToHouse(...k))))].join(' and '), stood, on, lies, bed: now.bed, up: s.house().bed };
      });
      out[floor] = { beds, has: r.furniture }; s.leave(door);
    }
    return out;
  });
  const bed = (id, room) => ({ id, room, stood: true, on: [true, true, true], lies: true, bed: id, up: null });
  expect(floors.up.beds).toEqual([bed('hers', 'front'), bed('window', 'back'), bed('wall', 'back'), bed('hall', 'back hall')]); expect(floors.low.beds).toEqual([]);
  for (const what of ['dish cupboard', 'gas oven', 'sink', 'fireplace']) { expect(floors.low.has, what).toContain(what); expect(floors.up.has, what).not.toContain(what); }
  for (const what of ['stove', 'hearth']) expect(floors.up.has, what).not.toContain(what);
  // One night in the bed for whoever comes to stay, by the button; and in the morning she is where she lay down.
  await page.evaluate(() => { window.Farm3DScene.enter('front'); window.put(-2.8, -2.2); }); await frames(page);
  await expect(prompt(page)).toContainText('Sleep until morning');
  await page.evaluate(() => { delete window.Farm3DBridge.getState().hour; window.Farm3DBridge.getState().hour = 22; });
  await prompt(page).tap();
  await expect.poll(() => page.evaluate(() => window.Farm3DScene.house().bed), { timeout: 15_000, intervals: [30] }).toBe('window');
  await expect.poll(() => page.evaluate(() => window.Farm3DBridge.getState().day), { timeout: 15_000 }).toBe(4);
  const now = await at(page); expect([now.floor, now.room, now.lying]).toEqual(['up', 'back', false]);
  expect(page.broke).toEqual([]);
});

test('it is a little larger than it was, to the front and to the right, and what is round it still has room', async ({ page }) => {
  await load(page, {}, false);
  const got = await page.evaluate(() => {
    const { HOUSE, PLAN, STAIR_OUT } = window.plan; const s = window.Farm3DScene; const { l, r, k, f } = HOUSE.side; const wall = 2 * HOUSE.thick; const H = PLAN.house;
    const free = (x, z) => !s.khoniHit(...s.nino7At(x, z), 0.4);
    // How far the middle of the car keeps from the wall, and from the side of the stair, on its way up the drive.
    const beside = []; const stair = PLAN.door + HOUSE.nought.x + HOUSE.stairs.front.w / 2;
    PLAN.track.slice(1).forEach(([x1, z1], i) => { const [x0, z0] = PLAN.track[i]; for (let t = 0; t <= 1; t += 0.02) { const [x, z] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]; if (z > H.z - H.d / 2 && z < H.z + H.d / 2) beside.push(x - H.x - H.w / 2); else if (z >= H.z + H.d / 2 && z < H.z + H.d / 2 + STAIR_OUT) beside.push(x - stair); } });
    return {
      gained: 2 * ((r - l - wall) * (f - k - wall) - (8.8 - wall) * (6.6 - wall)), sides: [H.x - H.w / 2, H.x + H.w / 2, H.z - H.d / 2, H.z + H.d / 2],
      // By the left of it, and by the right; from the stair in front to the gate; and between the one behind and the garage.
      round: [free(H.x - H.w / 2 - 0.5, H.z), free(H.x + H.w / 2 + 0.95, H.z), free(PLAN.door + HOUSE.nought.x, H.z + H.d / 2 + STAIR_OUT + 0.6), window.put(3.4, -5.35)],
      track: Math.min(...beside),
    };
  });
  // Ten to fifteen square metres were asked for, over both floors.
  expect(got.gained).toBeGreaterThan(10); expect(got.gained).toBeLessThan(15);
  // Where it was: from -12 to -3.2, and from -0.5 to 6.1. Behind and to the left it has not moved.
  for (const [i, x] of [-12, -2.8, -0.5, 6.6].entries()) expect(got.sides[i]).toBeCloseTo(x, 6);
  expect(got.round).toEqual([true, true, true, true]);
  expect(got.track).toBeGreaterThan(1.2); // half a car, and a foot more
  expect(page.broke).toEqual([]);
});

test('and where there is a window in the wall behind, there is one in it from outside', async ({ page }) => {
  await load(page, {}, false); await stopClock(page, 13);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const { HOUSE, PLAN, houseToTown } = window.plan; const { k } = HOUSE.side; const y = PLAN.house.low + 1.45;
    /** How light the wall is a hand to the left of there, looked at from a step before it: in the middle of a window there is a bar. */
    const light = async (u) => {
      const [a, b] = [houseToTown(u, k - 1.1), houseToTown(u, k)]; const im = new Image(); im.src = s.khoniPicture([a[0], y, a[1]], [b[0], y, b[1]], 5); await im.decode();
      const c = new OffscreenCanvas(im.width, im.height).getContext('2d'); c.drawImage(im, 0, 0); const { data } = c.getImageData((im.width >> 1) - 5, (im.height >> 1) - 5, 11, 11);
      let sum = 0; for (let i = 0; i < data.length; i += 4) sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]; return Math.round((400 * sum) / data.length / 255) / 100;
    };
    const panes = HOUSE.panes.filter(([side]) => side === 'k').map(([, u]) => u); const out = { glass: [], wall: [] };
    for (const u of panes) out.glass.push(await light(u + 0.2)); for (const u of [-3.8, -1.7, 2]) out.wall.push(await light(u)); return out;
  });
  console.log(JSON.stringify(got));
  expect(got.glass).toHaveLength(3); expect(Math.max(...got.glass)).toBeLessThan(Math.min(...got.wall) - 0.12);
  expect(page.broke).toEqual([]);
});

test('upstairs: a door between the bedrooms, a black piano at the wall to the hall behind, and a bed under a window in that hall', async ({ page }) => {
  await load(page, { hour: 11 }); await stopClock(page, 11);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene; const { HOUSE } = window.plan; s.enter('front'); const { stands, windows } = s.interior(); const out = { stands, windows, panes: HOUSE.panes };
    const way = HOUSE.walls.up.find((w) => w.id === 'between'); const mid = way.a[0] + way.door[0]; out.door = [mid, way.door[1], way.a[1]]; out.below = HOUSE.walls.low.find((w) => w.id === 'between').door[0]; { const w = HOUSE.walls.up.find((q) => q.id === 'behind'); out.behind = w.a[0] + w.door[0] + w.door[1] / 2; }
    // Straight through it, from the one bedroom to the other and back.
    const through = (from, to) => { window.put(mid, from); const seen = [window.at().room]; window.go(mid, to); for (let t = 0; t < 6 && s.going().on; t += 0.05) { s.walkOn(0.05); const { room } = window.at(); if (room && room !== seen.at(-1)) seen.push(room); } return seen; };
    out.ways = [through(1.1, -0.9), through(-0.9, 1.1)];
    // From the door behind to the bedroom, past the bed; and up to the keys.
    window.put(3.5, -2.6); window.go(-2.4, -2.4); for (let t = 0; t < 12 && s.going().on; t += 0.05) s.walkOn(0.05); out.past = window.at();
    const [a, b, , d] = stands['piano stool']; window.go((a + b) / 2, d + 0.46); for (let t = 0; t < 12 && s.going().on; t += 0.05) s.walkOn(0.05); out.at = window.at(); out.stool = [(a + b) / 2, d];
    return out;
  });
  // In the wall between the two, where the chest of drawers stood; there is one below as well, a little to the left of it.
  expect(got.door[0]).toBeGreaterThan(-1.3); expect(got.door[0]).toBeLessThan(-0.2); expect(got.door[1]).toBeGreaterThan(0.8); expect(got.door[2]).toBe(0.2); expect(got.below).toBeLessThan(3.6);
  expect(got.ways).toEqual([['front', 'back'], ['back', 'front']]);
  for (const what of ['drawers', 'bookshelf']) expect(got.stands[what][1], what).toBeLessThan(got.door[0] - got.door[1] / 2);
  // Ninety centimetres by two metres, along the wall behind, and a window in that wall over the middle of it.
  const [b0, b1, , , bedHigh] = got.stands['bed in the hall']; const bed = got.stands['bed in the hall'];
  expect(b1 - b0).toBeGreaterThan(1.95); expect(b1 - b0).toBeLessThan(2.1); expect(bed[3] - bed[2]).toBeGreaterThan(0.88); expect(bed[3] - bed[2]).toBeLessThan(0.96); expect(bed[2]).toBeCloseTo(-3.56, 2); expect(bedHigh).toBeLessThan(0.7);
  const over = got.windows.filter(([side, u]) => side === 'k' && u > b0 && u < b1); expect(over).toHaveLength(1); expect(Math.abs(over[0][1] - (b0 + b1) / 2)).toBeLessThan(0.6);
  // What is a window inside is one outside: the same list builds both, and there is one more behind than there was.
  expect(got.windows.map(String).sort()).toEqual(got.panes.map(String).sort()); expect(got.panes.filter(([side]) => side === 'k')).toHaveLength(3);
  expect(got.past.room).toBe('back'); expect(Math.hypot(got.at.u - got.stool[0], got.at.v - got.stool[1])).toBeLessThan(0.6);
  // The piano: its back to that wall, between the door in it and the corner, and low enough to look over.
  const [p0, p1, p2, , high] = got.stands.piano; expect(p2).toBeCloseTo(-1.79, 2); expect(p0).toBeGreaterThan(got.behind); expect(p1).toBeLessThan(4.56); expect(p1 - p0).toBeGreaterThan(1.4); expect(high).toBeGreaterThan(1.1); expect(high).toBeLessThan(1.3);
  // And black: in the picture, what is right over the keys (higher up there is music on it, and a cloth), and the keys not.
  await page.setViewportSize({ width: 1000, height: 640 }); await page.evaluate(() => window.put(3.6, 0));
  // When the picture has come to rest: where a thing is in it is asked after it has been taken.
  const where = () => page.evaluate((v) => { const p = window.Farm3DScene.onScreen(window.plan.houseToTown(3.6, v)[0], 0.97, window.plan.houseToTown(3.6, v)[1]); return [p.x, p.y]; }, p2);
  for (let i = 0, same = 0, was = await where(); i < 60 && same < 3; i += 1) { await page.waitForTimeout(150); const now = await where(); same = Math.hypot(now[0] - was[0], now[1] - was[1]) < 0.3 ? same + 1 : 0; was = now; }
  const shot = (await page.screenshot()).toString('base64');
  const tone = await page.evaluate(async ([b64, places]) => {
    const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()); const c = new OffscreenCanvas(im.width, im.height).getContext('2d'); c.drawImage(im, 0, 0); const pic = document.getElementById('farmCanvas').getBoundingClientRect(); const k = im.width / window.innerWidth;
    // The middle one of a dozen along the length of it: the lamp hangs before some of it, and her head may be.
    return places.map(([y, v, u0, u1]) => Array.from({ length: 13 }, (_, i) => { const u = u0 + ((u1 - u0) * i) / 12; const [x, z] = window.plan.houseToTown(u, v); const p = window.Farm3DScene.onScreen(x, y, z); const { data } = c.getImageData(Math.round((p.x + pic.left) * k) - 1, Math.round((p.y + pic.top) * k) - 1, 3, 3); const sum = [0, 0, 0]; for (let i = 0; i < 36; i += 1) if (i % 4 < 3) sum[i % 4] += data[i] / 255 / 9; return { light: 0.2126 * sum[0] + 0.7152 * sum[1] + 0.0722 * sum[2], brown: sum[0] - sum[2] }; }).sort((a, b) => a.light - b.light)[6]);
  }, [shot, [[0.76, p2 + 0.337, p0 + 0.1, p1 - 0.1], [0.668, p2 + 0.55, p0 + 0.12, p1 - 0.12]]]);
  console.log(JSON.stringify(tone));
  expect(tone[0].light).toBeLessThan(0.2); expect(tone[0].brown).toBeLessThan(0.05); expect(tone[1].light).toBeGreaterThan(tone[0].light + 0.35);
  expect(page.broke).toEqual([]);
});

test('upstairs: a couch with its back to the bedrooms, a door between the books and the piano, and more books by the door behind', async ({ page }) => {
  await load(page, {}, false);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene; const { HOUSE } = window.plan; s.enter('front'); const { stands, furniture } = s.interior(); const wall = (id) => HOUSE.walls.up.find((w) => w.id === id);
    const doorIn = (id) => { const w = wall(id); const k = w.a[1] === w.b[1] ? 0 : 1; const mid = w.a[k] + w.door[0]; return [mid - w.door[1] / 2, mid + w.door[1] / 2]; };
    const out = { stands, furniture, behind: doorIn('behind'), middle: doorIn('middle'), before: doorIn('before'), out: HOUSE.doors.back, side: HOUSE.side };
    const walk = (from, to) => { window.put(...from); const seen = [window.at().room]; const ok = window.go(...to); let long = 0; for (let t = 0; t < 12 && s.going().on; t += 0.05) { s.walkOn(0.05); const now = window.at(); long = t; if (now.room && now.room !== seen.at(-1)) seen.push(now.room); } const e = window.at(); return { ok, seen, off: Math.hypot(e.u - to[0], e.v - to[1]), long }; };
    const mid = (out.behind[0] + out.behind[1]) / 2;
    out.ways = [walk([mid, -1.2], [mid, -2.6]), walk([mid, -2.6], [mid, -1.2]), walk([1.24, 2.5], [1.55, 0.4]), walk([0, -0.9], [1.55, 0.4]), walk([1.24, 2.5], [3.4, 1.4])];
    window.put(mid, -1.2); out.mid = mid; return out;
  });
  const { stands: k, side } = got; const right = side.r - 0.24;
  // Green: along the wall to the bedrooms, from the door there towards the hall in front; and nothing is left where it stood.
  expect(k.couch[0]).toBeCloseTo(0.66, 2); expect(k.couch[1] - k.couch[0]).toBeLessThan(0.65); expect(k.couch[3] - k.couch[2]).toBeGreaterThan(1.4); expect(k.couch[2]).toBeGreaterThan(got.middle[1]); expect(k.couch[3]).toBeLessThan(1.79 - 0.5);
  for (const [id, [a, b, , d]] of Object.entries(k)) if (!['wall', 'outside'].includes(id) && b > 1.24 && a < 4.1 && d < 1.85) expect(d, `${id} is where the couch was`).toBeLessThan(1.1);
  // Blue: a door as wide as the others, with the books on one side of it and the piano on the other, and nothing in it on either side.
  expect(got.behind[1] - got.behind[0]).toBeGreaterThan(0.8); expect(got.behind[0]).toBeGreaterThanOrEqual(k.bookcase[1]); expect(got.behind[1]).toBeLessThanOrEqual(k.piano[0]); expect(k.piano[0] - k.bookcase[1]).toBeLessThan(1.05);
  for (const [id, [a, b, c, d]] of Object.entries(k)) if (!['wall', 'outside'].includes(id) && b > got.behind[0] && a < got.behind[1]) expect(d < -2.6 || c > -1, `${id} is before that door`).toBe(true);
  // What stood there, and what is heard from it, is by the window to the right.
  expect(k.sideboard[1]).toBeCloseTo(right, 1); expect(k.sideboard[2]).toBeGreaterThan(k.cupboard[3]);
  // Purple: in the hall behind, between the door out and the corner, and on along the wall; as high as a door, and low.
  const [tall, low] = [k['books in the hall'], k['low books in the hall']]; const edge = got.out.u + got.out.w / 2;
  expect(tall[0]).toBeGreaterThan(edge); expect(tall[1]).toBeCloseTo(right, 1); expect(tall[2]).toBeCloseTo(side.k + 0.24, 1); expect(tall[3]).toBeLessThan(-1.91); expect(tall[4]).toBeGreaterThan(1.5);
  expect(low[1]).toBeCloseTo(right, 1); expect(low[2]).toBeGreaterThan(tall[3]); expect(low[3]).toBeLessThan(-1.91); expect(low[4]).toBeLessThan(0.8); expect(got.furniture).not.toContain('back bench');
  // She goes through it and back; round the couch from the hall in front and from the bedrooms; and to the corner on the right.
  expect(got.ways.map((w) => w.seen)).toEqual([['long', 'back hall'], ['back hall', 'long'], ['front hall', 'long'], ['back', 'long'], ['front hall', 'long']]);
  for (const w of got.ways) { expect(w.ok).toBe(true); expect(w.off).toBeLessThan(0.35); expect(w.long).toBeLessThan(6); }
  // And with a stick, straight through it from the one side to the other.
  await settled(page); await page.evaluate(() => window.push(0, -1, 1)); await frames(page); expect((await at(page)).room).toBe('back hall');
  expect(page.broke).toEqual([]);
});

test('the half cellar is as it was drawn: where the cupboard, the gas, the sink, the window and the fire are, and what there is to sit in front of', async ({ page }) => {
  await load(page, {}, false);
  const { stands, windows, low } = await page.evaluate(() => { const s = window.Farm3DScene; s.enter('under'); const { stands, windows } = s.interior(); return { stands, windows, low: { walls: window.plan.HOUSE.walls.low, slits: window.plan.HOUSE.slits, side: window.plan.HOUSE.side } }; });
  const kitchen = { left: low.side.l + 0.24, right: 0.54, back: low.side.k + 0.24, front: 0.14 };
  const mid = (id) => { const [a, b, c, d] = stands[id]; return [(a + b) / 2, (c + d) / 2]; };
  /** How far along the room something is, from the left and from the back, in hundredths of it. */
  const along = (u) => Math.round((100 * (u - kitchen.left)) / (kitchen.right - kitchen.left)); const down = (v) => Math.round((100 * (v - kitchen.back)) / (kitchen.front - kitchen.back));
  // The cupboard on the wall to the left, in the corner behind; the gas on the same wall, in the corner in front.
  expect(stands['dish cupboard'][0]).toBeCloseTo(kitchen.left, 1); expect(down(mid('dish cupboard')[1])).toBeLessThan(35); expect(stands['gas oven'][0]).toBeCloseTo(kitchen.left, 1); expect(down(mid('gas oven')[1])).toBeGreaterThan(75);
  // The one window in the wall behind, a little to the left of its middle; the sink at that wall, at the end to the right.
  const [behind] = windows.filter(([side]) => side === 'k'); expect(windows.filter(([side]) => side === 'k')).toHaveLength(1); expect(along(behind[1])).toBeGreaterThan(33); expect(along(behind[1])).toBeLessThan(50);
  expect(stands.sink[2]).toBeCloseTo(kitchen.back, 1); expect(along(stands.sink[1])).toBeGreaterThan(85);
  // The way in from the right, between the sink and the fire, which is in the corner in front; and nowhere else.
  const [way] = low.walls.filter((w) => w.id === 'middle'); const door = way.a[1] + way.door[0]; expect(down(door)).toBeGreaterThan(24); expect(down(door)).toBeLessThan(44);
  expect(stands.sink[3]).toBeLessThan(door - 0.25); expect(stands.fireplace[1]).toBeCloseTo(0.54, 1); expect(down(stands.fireplace[2])).toBeGreaterThan(60); expect(stands.fireplace[3]).toBeCloseTo(0.14, 1);
  // A second door, in the wall in front, between the table and the fire: into the room where the barrel is.
  const between = low.walls.find((w) => w.id === 'between'); const [from, to] = [-1, 1].map((s) => between.a[0] + between.door[0] + (s * between.door[1]) / 2);
  expect(to - from).toBeGreaterThan(0.8); expect(from - stands['kitchen table'][1]).toBeGreaterThan(0.03); expect(stands.fireplace[0] - to).toBeGreaterThan(0.3); expect(stands.barrel[1]).toBeGreaterThan(to); expect(stands.barrel[2] - between.a[1]).toBeGreaterThan(0.8);
  for (const [id, [a, b, c, d]] of Object.entries(stands)) if (!['wall', 'outside'].includes(id) && b > from && a < to) expect(d < -0.4 || c > 1.2, `${id} is before that door`).toBe(true);
  // The compotes are across that room from the kitchen, at the wall in front, and the wine at the one behind; the jam is beside the door.
  const front = low.side.f - 0.24; expect(stands.compotes[3]).toBeCloseTo(front, 1); expect(stands.compotes[1]).toBeLessThan(-2); expect(stands['wine jars'][2]).toBeLessThan(0.4); expect(stands.compotes[2] - stands['wine jars'][3]).toBeGreaterThan(1); expect(stands.jams[2]).toBeCloseTo(0.26, 1); expect(stands.jams[0]).toBeGreaterThan(to);
  // The living room: nothing between the door behind and the hall in front.
  for (const w of low.walls) expect(w.a[1] === w.b[1] && w.a[1] < 0 && w.b[0] > 0.6, w.id).toBe(false);
  // The television on the wall to the right, and right of it, to whoever looks at it, a window, and that one only.
  expect(stands.television[1]).toBeCloseTo(low.side.r - 0.24, 1); const right = windows.filter(([side]) => side === 'r'); expect(right).toHaveLength(1); expect(right[0][1] - 0.36).toBeGreaterThan(stands.television[3]); expect(right[0][1]).toBeLessThan(1.8);
  // The couch along the wall over against it, and the table between the two, with room to go by on both sides of it.
  expect(stands.couch[0]).toBeCloseTo(0.66, 1); expect(stands.couch[3] - stands.couch[2]).toBeGreaterThan(1.8); expect(Math.abs(mid('couch')[1] - mid('television')[1])).toBeLessThan(0.4);
  const [table, tv] = [mid('round table'), mid('television')]; expect(Math.abs(table[1] - tv[1])).toBeLessThan(0.4); expect(table[0] - 0.46 - stands.couch[1]).toBeGreaterThan(0.65); expect(stands.television[0] - table[0] - 0.46).toBeGreaterThan(0.65);
  // And from outside there is a slit in the wall wherever there is a window in it.
  expect(windows.map(String).sort()).toEqual(low.slits.filter(([side]) => side !== 'f').map(String).sort());
  expect(page.broke).toEqual([]);
});

test('books in the corner of the room upstairs and nothing to watch in it: that is in the one below, and it is on of an evening', async ({ page }) => {
  await load(page, { hour: 11 }); await stopClock(page, 11);
  await page.evaluate(() => {
    /** The picture as it is on the glass, round a place in the house: how light it is, and how much bluer than red. */
    window.dots = async (b64, u, y, v, r) => {
      const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()); const c = new OffscreenCanvas(im.width, im.height).getContext('2d'); c.drawImage(im, 0, 0);
      const pic = document.getElementById('farmCanvas').getBoundingClientRect(); const [x, z] = window.plan.houseToTown(u, v); const p = window.Farm3DScene.onScreen(x, y, z); const k = im.width / window.innerWidth;
      const { data } = c.getImageData(Math.round((p.x + pic.left) * k) - r, Math.round((p.y + pic.top) * k) - r, 2 * r + 1, 2 * r + 1); const sum = [0, 0, 0]; for (let i = 0; i < data.length; i += 1) if (i % 4 < 3) sum[i % 4] += data[i] / (data.length / 4) / 255;
      return { light: 0.2126 * sum[0] + 0.7152 * sum[1] + 0.0722 * sum[2], blue: sum[2] - sum[0] };
    };
  });
  const has = await page.evaluate(() => {
    const s = window.Farm3DScene; const out = {};
    for (const [floor, door] of [['up', 'front'], ['low', 'cellar']]) {
      s.enter(door); const r = s.interior(); out[floor] = { has: r.furniture, stands: r.stands }; s.leave(door);
    }
    return out;
  });
  expect(has.up.has).toContain('bookcase'); expect(has.up.has).not.toContain('television');
  expect(has.low.has).toContain('television'); expect(has.low.has).not.toContain('bookcase');
  // In the corner between the room at the back and the hall behind, and not in the way through the door that is next to it.
  { const [u0, u1, v0, v1] = has.up.stands.bookcase; expect(u0).toBeCloseTo(0.66, 2); expect(v0).toBeCloseTo(-1.79, 2); expect(u1).toBeLessThan(2.1); expect(v1).toBeLessThan(-1.37); }
  // As high as her shoulder, and no higher: whoever is in the hall behind it is seen over it from the belt up.
  expect(has.up.stands.bookcase[4]).toBeGreaterThan(1.2);
  await page.evaluate(() => { window.Farm3DScene.enter('front'); window.put(1.3, -2.45); }); await page.waitForTimeout(1500);
  const over = await page.evaluate(([, , back, , high]) => { const at = (y, v) => { const [x, z] = window.plan.houseToTown(1.3, v); return window.Farm3DScene.onScreen(x, y, z).y; }; const all = { belt: at(1.05, -2.45), edge: at(high, back), crown: at(1.7, -2.45) }; window.Farm3DScene.leave('front'); return all; }, has.up.stands.bookcase);
  expect(over.belt).toBeLessThan(over.edge); expect(over.crown).toBeLessThan(over.belt - 10);
  // Off by day; on when the lamps are, and then it keeps still.
  await page.evaluate(() => { window.Farm3DScene.enter('cellar'); window.put(1.9, 2.5); }); await page.waitForTimeout(1500);
  const look = async () => { const shot = (await page.screenshot()).toString('base64'); return page.evaluate((b) => window.dots(b, 4.3, 0.9, -0.48, 3), shot); };
  const [day, by] = [await look(), await page.evaluate(() => window.Farm3DScene.house().lights.telly)];
  await stopClock(page, 21); await page.waitForTimeout(2500);
  const night = []; for (let i = 0; i < 3; i += 1) { night.push(await look()); await page.waitForTimeout(350); }
  console.log(JSON.stringify({ over, day, night }));
  expect(by).toBe(false); expect(await page.evaluate(() => window.Farm3DScene.house().lights.telly)).toBe(true);
  expect(day.light).toBeLessThan(0.2);
  for (const n of night) { expect(n.light).toBeGreaterThan(day.light + 0.2); expect(n.blue).toBeGreaterThan(0.1); expect(Math.abs(n.light - night[0].light)).toBeLessThan(0.02); }
  expect(page.broke).toEqual([]);
});

test('what there is to be done in the yard is gone out to, from up there or from the cellar', async ({ page }) => {
  await load(page);
  for (const door of ['front', 'cellar']) {
    const got = await page.evaluate((id) => {
      const s = window.Farm3DScene; const b = window.Farm3DBridge; window.put(1.75, 7.4); s.enter(id); const { room } = s.house();
      const plot = b.getState().plots.findIndex((p) => p.crop); document.querySelectorAll('#plotsGrid .plot')[plot].click();
      let t = 0; for (; t < 60 && s.going().jobs; t += 0.25) s.walkOn(0.25);
      return { room, left: s.going().jobs, crop: b.getState().plots[plot].crop, end: window.at(), t };
    }, door);
    expect(got.room).toBe('front hall'); expect(got.left).toBe(0); expect(got.crop).toBeNull(); expect(got.end.floor).toBeNull(); expect(got.end.up).toBe(0); expect(got.end.v).toBeLessThan(-6);
  }
  expect(page.broke).toEqual([]);
});

test('she is in the picture in every corner of it, clear of the buttons, on any screen', async ({ page }) => {
  test.slow();
  await load(page);
  for (const [w, h] of [[390, 780], [320, 568], [844, 390], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h }); await frames(page, 2);
    for (const door of ['front', 'cellar']) {
      const wrong = await page.evaluate(async ([id, width]) => {
        const s = window.Farm3DScene; s.enter(id); const out = [];
        const box = (q) => { const e = document.querySelector(q); const b = e && !e.hidden && e.getClientRects().length ? e.getBoundingClientRect() : null; return b && b.width ? b : null; };
        const pic = document.getElementById('farmCanvas').getBoundingClientRect();
        for (const [u, v] of id === 'front' ? [[-2.4, -2.5], [-1.2, 1.2], [0, 2.5], [4.2, 2.65], [3.6, -3], [1.3, -0.6], [0, -2.27]] : [[-3.3, -1.7], [-0.75, 0.98], [0, 2.5], [4.2, 2.65], [3.6, -2.6], [1.78, -0.3], [0, -2.6], [-2.15, 2.4], [-3.2, -0.45], [-0.94, 0.2]]) {
          if (!window.put(u, v)) { out.push(`${id} ${u} ${v}: nowhere to stand`); continue; }
          for (let i = 0; i < 3; i += 1) await new Promise((r) => requestAnimationFrame(r)); await new Promise((r) => setTimeout(r, 30));
          for (let i = 0, same = 0; i < 60 && same < 3; i += 1) { const x = () => s.onScreen(...((k) => [k[0], 0, k[1]])(window.plan.houseToTown(u, v))).x; const was = x(); await new Promise((r) => setTimeout(r, 110)); same = Math.abs(was - x()) < 0.4 ? same + 1 : 0; }
          const a = window.plan.houseToTown(u, v); const [feet, head] = [s.onScreen(a[0], 0.05, a[1]), s.onScreen(a[0], 1.6, a[1])];
          for (const p of [feet, head]) if (p.x < 8 || p.x > pic.width - 8 || p.y < 8 || p.y > pic.height - 8) out.push(`${id} ${u} ${v}: off the picture, ${Math.round(p.x)} ${Math.round(p.y)} on ${width}`);
          for (const q of ['#driveStick', '#actionPrompt', '#menuBtn']) { const b = box(q); const y = feet.y + pic.top; const x = feet.x + pic.left; if (b && x > b.left && x < b.right && y > b.top && y < b.bottom) out.push(`${id} ${u} ${v}: under ${q} on ${width}`); }
        }
        s.leave(id); return out;
      }, [door, w]);
      expect(wrong).toEqual([]);
    }
  }
});

test('the number is on the left half of the wide gate, in the middle of its scrolls, and goes with it when it opens', async ({ page }) => {
  await load(page, {}, false); await stopClock(page, 12);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const { PLAN } = window.plan; const { gate, wicket } = PLAN; s.khoniTrafficOut(true); s.khoniFolkOut(true);
    /** How much of what is straight in front of the wall there, a hand's breadth each way, is the blue of it, in hundredths. */
    const blue = async (x, y) => {
      const [a, b] = [s.nino7At(x, gate.z + 3), s.nino7At(x, gate.z)]; const im = new Image(); im.src = s.khoniPicture([a[0], y, a[1]], [b[0], y, b[1]], 6); await im.decode();
      const c = new OffscreenCanvas(im.width, im.height).getContext('2d'); c.drawImage(im, 0, 0); const w = Math.min(im.width, im.height); const { data } = c.getImageData((im.width - w) >> 1, (im.height - w) >> 1, w, w);
      let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i + 2] > data[i] + 40 && data[i + 2] > data[i + 1] + 25) n += 1; return Math.round((400 * n) / data.length);
    };
    const half = (gate.x1 - gate.x0) / 2; const there = [gate.x0 + 0.13 + 0.587 * (half - 0.15), 1.12];
    const near = (car) => s.nino7().gates.filter((g) => g.car === car).map((g) => g.open);
    s.putHerAt(...s.nino7At(9, 17), 0); s.walkOn(6); const out = { shut: near(true), at: await blue(...there), wicket: await blue((wicket.x0 + wicket.x1) / 2, 1.31), right: await blue(gate.x1 - there[0] + gate.x0, 1.12) };
    s.board(); s.putCarAt(...s.nino7At(...PLAN.track[3]), window.plan.LOT.yaw); s.driveAhead(3, () => s.handDrive({ steer: 0, pedal: 0 }));
    out.open = near(true); out.gone = await blue(...there); return out;
  });
  console.log(JSON.stringify(got));
  expect(got.shut).toEqual([0, 0]); expect(got.at).toBeGreaterThan(60); expect(got.wicket).toBe(0); expect(got.right).toBe(0);
  expect(Math.min(...got.open)).toBeGreaterThan(0.8); expect(got.gone).toBeLessThan(5);
  expect(page.broke).toEqual([]);
});

test('to everybody else the stair is something in the way, and in the house nothing of the town is drawn or said', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene; const { houseToTown } = window.plan; const hit = (u, v) => s.khoniHit(...houseToTown(u, v), 0.3)?.id ?? null;
    return { front: hit(1.75, 5), back: hit(2.2, -4.3), beside: hit(1.75, 7.6) };
  });
  expect(got.front).toBe('stair'); expect(got.back).toBe('stair'); expect(got.beside).toBeNull();
  await page.evaluate(() => window.Farm3DScene.enter('front')); await frames(page, 4);
  const inIt = await page.evaluate(() => ({ ...window.Farm3DScene.drawCost(), bubbles: [...document.querySelectorAll('.speech')].filter((e) => !e.hidden && e.getClientRects().length).length }));
  expect(inIt.calls).toBeLessThan(60); expect(inIt.triangles).toBeLessThan(90_000); expect(inIt.bubbles).toBe(0);
  // In and out as often as one likes, and there is no more of it than there was.
  const grew = await page.evaluate(async () => {
    const s = window.Farm3DScene; const turn = async () => { for (const d of ['front', 'cellar']) { if (s.house().floor) s.leave(); s.enter(d); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); s.leave(d); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); } };
    s.leave(); await turn(); const a = s.drawCost(); for (let i = 0; i < 5; i += 1) await turn(); const b = s.drawCost(); return [b.geometries - a.geometries, b.textures - a.textures];
  });
  expect(grew[0]).toBeLessThan(12); expect(grew[1]).toBeLessThan(4);
  expect(page.broke).toEqual([]);
});

test('a little beside a door of it, or beside one between two rooms, and pressed on towards it, she goes through', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const { HOUSE, doorSteps, LOT } = window.plan; const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const out = { wrong: [], outside: {}, between: {} };
    const on = (floor) => Object.entries(HOUSE.doors).find(([, d]) => d.floor === floor)[0];
    for (const [id, { floor, w, side }] of Object.entries(HOUSE.doors)) {
      out.outside[id] = 0; const { at, out: [, v] } = doorSteps(id); const off = Math.abs(v - at[1]);
      for (const inwards of [true, false]) for (const by of [0.15, -0.15, 0.4, -0.4]) {
        if (s.house().floor) s.leave(id); await wait(400); if (!inwards) { s.enter(id); await wait(400); }
        const g = inwards ? -side : side; if (!window.put(at[0] + Math.sign(by) * (w / 2 + Math.abs(by)), at[1] + side * (inwards ? off : -0.9), g > 0 ? 0 : Math.PI, floor === 'low')) continue;
        const was = s.house().floor; window.push(0, g, 2.5); if (s.house().floor === was) out.wrong.push([id, inwards, by]); else out.outside[id] += 1;
      }
    }
    for (const floor of ['up', 'low']) for (const { id, a, b, door } of HOUSE.walls[floor].filter((k) => k.door)) {
      const along = a[1] === b[1]; const [from, mid] = along ? [a[1], a[0] + door[0]] : [a[0], a[1] + door[0]]; const ends = along ? [a[0], b[0]] : [a[1], b[1]]; out.between[`${floor} ${id}`] = 0;
      for (const way of [1, -1]) for (const by of [0.1, -0.1, 0.4, -0.4]) {
        if (s.house().floor !== floor) { if (s.house().floor) s.leave(); await wait(400); s.enter(on(floor)); await wait(400); }
        const l = mid + Math.sign(by) * (door[1] / 2 + Math.abs(by)); if (l < Math.min(...ends) + 0.3 || l > Math.max(...ends) - 0.3) continue; // no wall there
        const [u, v] = along ? [l, from - way * 0.42] : [from - way * 0.42, l]; const [du, dv] = along ? [0, way] : [way, 0]; if (!window.put(u, v, Math.atan2(du, dv), floor === 'low')) continue;
        window.push(du, dv, 1.5); const p = window.at(); const past = ((along ? p.v : p.u) - from) * way; if (past < 0.3) out.wrong.push([floor, id, way, by, past]); else out.between[`${floor} ${id}`] += 1;
      }
    }
    return { ...out, yaw: LOT.yaw };
  });
  expect(got.wrong).toEqual([]);
  for (const [id, n] of Object.entries(got.outside)) expect(n, id).toBeGreaterThan(1);
  expect(Object.values(got.between).filter((n) => n).length, JSON.stringify(got.between)).toBeGreaterThan(5); expect(Object.values(got.between).reduce((a, b) => a + b, 0)).toBeGreaterThan(18);
  expect(page.broke).toEqual([]);
});
