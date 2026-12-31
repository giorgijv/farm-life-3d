import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/* Number 7, St. Nino Street (nino7.js): the place in the photograph, on its
   plot in Khoni. Points are given in its own ground plan, as nino7.js has them:
   x along the street, to the right of whoever looks at the house, and z towards
   the street, which is past z = 14. */

const SAVE_KEY = 'farmLife3dSave_v1';

const makeSave = (overrides = {}) => ({
  coins: 100,
  day: 1,
  hour: 12,
  clock: 'quick',
  clockAsked: true, story: { at: 'told' },
  selectedSeed: null,
  unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true,
  cows: [],
  chickens: [],
  sheep: [],
  nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 },
  unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true,
  musicOn: false,
  volume: 0.7,
  onboarded: true,
  farmer: 'female',
  farmerFedUntil: Date.now() + 9e8,
  lastSeenAt: Date.now(),
  ...overrides,
});

/** The farm, loaded, with every message it announces kept. */
async function load(page, save = makeSave()) {
  await page.addInitScript(([k, v]) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.setItem(k, JSON.stringify(v));
    sessionStorage.setItem('seeded', '1');
  }, [SAVE_KEY, save]);
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(() => window.Farm3DScene.solidsReady());
  await page.evaluate(() => {
    window.said = [];
    const b = window.Farm3DBridge;
    const say = b.announce;
    b.announce = (t) => { window.said.push(t); say(t); };
  });
}

/** Stops the day at an hour. One goes by here in a minute, and a test that
    wants to see the evening can take longer than that to look. */
const stopClock = (page, hour) => page.evaluate((h) => {
  Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => h, set() {}, enumerable: true, configurable: true });
}, hour);

const frames = (page, n = 3) => page.evaluate((k) => new Promise((done) => {
  let i = 0;
  const tick = () => { i += 1; if (i >= k) done(); else requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}), n);

/** Drives along a list of points with the stick until the last of them, or
    until she is somewhere else, and says where that left her. */
const driveAlong = (page, pts, until = null, ms = 40000) => page.evaluate(([path, place, limit]) => new Promise((done) => {
  const s = window.Farm3DScene;
  const t0 = performance.now();
  let i = 0;
  let top = 0;
  const tick = () => {
    const c = s.car();
    top = Math.max(top, c.speed);
    while (i < path.length - 1 && Math.hypot(path[i][0] - c.x, path[i][1] - c.z) < 4) i += 1;
    const there = i === path.length - 1 && Math.hypot(path[i][0] - c.x, path[i][1] - c.z) < 3;
    if (there || s.place() === place || performance.now() - t0 > limit) {
      s.drive(0, 0);
      // Where it is a couple of frames on, and how long those really took.
      const t1 = performance.now();
      requestAnimationFrame(() => requestAnimationFrame(() => done({ car: c, place: s.place(), there, top, next: s.car(), after: (performance.now() - t1) / 1000 })));
      return;
    }
    const e = Math.atan2(path[i][0] - c.x, path[i][1] - c.z) - c.heading;
    const turn = Math.atan2(Math.sin(e), Math.cos(e));
    s.drive(Math.max(-1, Math.min(1, -turn * 2.4)), Math.abs(turn) > 0.6 ? -0.3 : -1);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}), [pts, until, ms]);

/** Puts her down there on foot, and waits for the camera to have settled. */
const standAt = (page, x, z) => page.evaluate(async ([px, pz]) => {
  const s = window.Farm3DScene;
  if (!s.putHerAt(px, pz)) return null;
  /* Settled is not having moved for a third of a second, and for some frames,
     since on a slow machine a third of a second can be only one. */
  const t0 = performance.now();
  let last = -1;
  let since = t0;
  let still = 0;
  for (let i = 0; performance.now() - t0 < 25000; i += 1) {
    await new Promise((r) => requestAnimationFrame(r));
    const v = s.khoniView();
    still += 1;
    if (Math.abs(v.distance - last) > 0.004) { last = v.distance; since = performance.now(); still = 0; }
    if (i > 5 && still > 4 && performance.now() - since > 330) return v;
  }
  return s.khoniView();
}, [x, z]);

/** Walks her at a point until she is there, or is getting no nearer: how long
    that takes is a matter of the machine. */
const walkTo = (page, x, z) => page.evaluate(([px, pz]) => new Promise((done) => {
  const s = window.Farm3DScene;
  const t0 = performance.now();
  let was = s.farmerAt();
  let best = Infinity;
  let since = t0;
  let still = 0;
  const tick = () => {
    const p = s.farmerAt();
    const dx = px - p.x;
    const dz = pz - p.z;
    const d = Math.hypot(dx, dz);
    // How near this last step went to it, which on a slow machine is a long one.
    const [sx, sz] = [p.x - was.x, p.z - was.z];
    const k = Math.max(0, Math.min(1, ((px - was.x) * sx + (pz - was.z) * sz) / (sx * sx + sz * sz || 1)));
    const near = Math.hypot(px - was.x - sx * k, pz - was.z - sz * k);
    was = p;
    still += 1;
    if (d < best - 0.02) { best = d; since = performance.now(); still = 0; }
    if (near < 0.35 || (still > 12 && performance.now() - since > 1200) || performance.now() - t0 > 40_000) {
      s.drive(0, 0);
      done({ x: p.x, z: p.z, left: near });
      return;
    }
    // The stick is read across the screen, so the way there is turned by the camera.
    const yaw = s.cameraYaw();
    s.drive((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d, (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}), [x, z]);

/** Points of its ground plan, on the town's. */
const plan = (page, ...pts) => page.evaluate((list) => list.map(([x, z]) => window.Farm3DScene.nino7At(x, z)), pts);
/** Her, or the car, on its ground plan. */
const onPlan = (page, p) => page.evaluate(([x, z]) => {
  const { lot } = window.Farm3DScene.nino7();
  const [c, s] = [Math.cos(lot.yaw), Math.sin(lot.yaw)];
  return { x: (x - lot.x) * c - (z - lot.z) * s, z: (x - lot.x) * s + (z - lot.z) * c };
}, [p.x, p.z]);
const gates = (page) => page.evaluate(() => Object.groupBy(window.Farm3DScene.nino7().gates, (g) => (g.car ? 'wide' : 'narrow')));
const open = async (page, which) => Math.min(...(await gates(page))[which].map((g) => g.open));

/** In Khoni, on foot, at a point of the plan. */
async function atNumberSeven(page, x, z, save) {
  await load(page, save);
  await page.evaluate(() => { window.Farm3DScene.board(); window.Farm3DScene.travel('khoni'); window.Farm3DScene.alight(); });
  await frames(page);
  const [[a, b]] = await plan(page, [x, z]);
  expect(await standAt(page, a, b)).not.toBeNull();
}

test.describe('Number 7, St. Nino Street', () => {
  test('it stands in St. Nino Street, on ground nobody else has, with its drive clear', async ({ page }) => {
    await load(page);
    const n = await page.evaluate(() => window.Farm3DScene.nino7());
    for (const d of n.doorsteps) {
      expect((await page.evaluate(([x, z]) => window.Farm3DScene.khoniPlaceName(x, z), [d.x, d.z]))?.en).toBe('St. Nino Street');
    }
    // Nobody's gate, door or house is on it, and nobody's plot is.
    const others = await page.evaluate(() => {
      const s = window.Farm3DScene;
      return s.khoniHomes().filter((h) => {
        const [c, k] = [Math.cos(h.yaw), Math.sin(h.yaw)];
        for (let u = -h.w / 2; u <= h.w / 2; u += 1) for (let v = -h.d / 2; v <= h.d / 2; v += 1) if (s.inNino7(h.x + u * c + v * k, h.z - u * k + v * c)) return true;
        return false;
      }).map((h) => h.id);
    });
    expect(others).toEqual([]);
    // From the middle of the road to the gate there is nothing in a car's way.
    const way = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const hits = [];
      for (let z = 12.9; z < 18; z += 0.3) for (const x of [-5.3, -4.3, -3.3]) { const h = s.khoniHit(...s.nino7At(x, z)); if (h) hits.push([x, z, h.id]); }
      return hits;
    });
    expect(way).toEqual([]);
    // And it is on the map of the town, by the name it has for her: the mark of it has a test in map.spec.js.
    await page.evaluate(() => {
      window.lettered = [];
      const write = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (t, ...at) { window.lettered.push(t); return write.call(this, t, ...at); };
      window.Farm3DScene.board();
      window.Farm3DScene.travel('khoni');
    });
    await page.locator('#townMap').focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => window.lettered)).toContain('Farm house');
  });

  test('the narrow gate opens for somebody on foot and shuts behind them; the wide one is not for them', async ({ page }) => {
    test.slow(); // half a minute of it on CI, and more if she has to be waited for
    await atNumberSeven(page, -6.7, 18.5);
    // Nobody going by just then, whom she would have to let pass: it is about the gate.
    await page.evaluate(() => { const s = window.Farm3DScene; s.khoniTrafficOut(true); s.khoniFolkOut(true); });
    expect(await open(page, 'narrow')).toBe(0);
    const [[ax, az], [bx, bz], [cx, cz]] = await plan(page, [-6.7, 13.6], [-6.7, 10.8], [-4, 8.4]);
    const [[mx, mz]] = await plan(page, [-4, 10.5]); // round the foot of the stair
    expect((await walkTo(page, ax, az)).left).toBeLessThan(0.4);
    await expect.poll(() => open(page, 'narrow')).toBeGreaterThan(0.9);
    expect(await open(page, 'wide')).toBe(0);
    expect((await walkTo(page, bx, bz)).left).toBeLessThan(0.4);
    for (const [x, z] of [[mx, mz], [cx, cz]]) expect((await walkTo(page, x, z)).left).toBeLessThan(0.4);
    await expect.poll(() => open(page, 'narrow')).toBe(0);
    // Out again by the wide one: it is shut, and stays shut.
    const [[dx, dz], [ex, ez]] = await plan(page, [-4.3, 10.5], [-4.3, 15]);
    await walkTo(page, dx, dz);
    const p = await onPlan(page, await walkTo(page, ex, ez));
    expect(p.z).toBeLessThan(12.1);
    expect(await open(page, 'wide')).toBe(0);
  });

  test('the wide gate opens for the car, stays open while it is in the way, and shuts behind it', async ({ page }) => {
    /* Driven in real time, and a machine that draws two pictures a second has the car
       and the gate go at a fifth of their speed: so a small picture, and an empty road. */
    test.slow();
    await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.3 }));
    await load(page);
    await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.khoniTrafficOut(true); s.khoniFolkOut(true); });
    const [[x, z], [u, v], [k, l]] = await plan(page, [-4.3, 19], [-4.3, 12.6], [-3.6, 8.6]);
    const heading = Math.atan2(u - x, v - z);
    await page.evaluate(([a, b, h]) => window.Farm3DScene.putCarAt(a, b, h), [x, z, heading]);
    await expect.poll(() => open(page, 'wide'), { timeout: 30_000 }).toBeGreaterThan(0.95);
    expect(await open(page, 'narrow')).toBe(0);
    // Got out of in the gateway, the gate does not shut on it.
    await page.evaluate(([a, b, h]) => { window.Farm3DScene.putCarAt(a, b, h); window.Farm3DScene.alight(); }, [u, v, heading]);
    await page.waitForTimeout(1500);
    expect(await open(page, 'wide')).toBeGreaterThan(0.95);
    // Driven in off the road, and left on the drive.
    await page.evaluate(([a, b, h]) => { window.Farm3DScene.board(); window.Farm3DScene.putCarAt(a, b, h); }, [x, z, heading]);
    const r = await driveAlong(page, [[u, v], [k, l]], null, 60_000);
    expect(r.there, `${JSON.stringify(r.car)}`).toBe(true);
    expect((await onPlan(page, r.next)).z).toBeLessThan(12);
    // How far up the drive that was is a matter of its brakes. Parked:
    await page.evaluate(([a, b, h]) => { window.Farm3DScene.putCarAt(a, b, h); window.Farm3DScene.alight(); }, [k, l, heading]);
    await expect.poll(() => open(page, 'wide'), { timeout: 30_000 }).toBe(0);
  });

  test('she can walk round the house to the back of it, and through no wall, fence or tree', async ({ page }) => {
    test.slow();
    await atNumberSeven(page, -2, 11);
    // Up the drive, and between the stair behind the house and the grapes.
    const round = await plan(page, [-2.4, 7.2], [-2.2, -1.95], [-7.6, -1.95], [-11.4, -1.95]);
    for (const [i, [x, z]] of round.entries()) expect((await walkTo(page, x, z)).left, `leg ${i}`).toBeLessThan(0.4);
    // The house itself; then the stone wall; then the wire at the back.
    const [[hx, hz], [ix, iz], [wx, wz], [ox, oz], [fx, fz], [bx, bz]] = await plan(page, [-2.4, 2.6], [-7.6, 2.6], [0.2, 12.4], [0.2, 16], [-5.3, -12], [-5.3, -17]);
    for (const [from, to, axis, side] of [[[hx, hz], [ix, iz], 'x', -3.2], [[wx, wz], [ox, oz], 'z', 13.7], [[fx, fz], [bx, bz], 'z', -14]]) {
      expect(await standAt(page, ...from)).not.toBeNull();
      const p = await onPlan(page, await walkTo(page, ...to));
      expect(Math.abs(p[axis])).toBeLessThan(Math.abs(side) + (axis === 'x' ? 0.8 : 0));
      if (axis === 'x') expect(p.x).toBeGreaterThan(-3.2);
    }
  });

  test('from the street it is the place in the photograph', async ({ page }) => {
    await atNumberSeven(page, 4, 18);
    await stopClock(page, 12);
    // Nobody drives by or is about; and nobody has left a car before the wall.
    expect(await page.evaluate(() => { const s = window.Farm3DScene; s.khoniTrafficOut(true); s.khoniFolkOut(true); const [[x, z], [a, b]] = [s.nino7At(0, 15), s.nino7At(1, 15)]; return s.khoniTraffic().parkedAt.filter((c) => { const [u, v] = [(c.x - x) * (a - x) + (c.z - z) * (b - z), (c.z - z) * (a - x) - (c.x - x) * (b - z)]; return Math.abs(u) < 14 && Math.abs(v) < 2.5; }).length; })).toBe(0);
    /* From over the road: how much of each half of the picture is what. The
       roof's rust and the doors' pink are the only reds there are; the tree is
       on the left of the gate and the palm on the right of everything, taller
       than the roof. */
    const seen = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const a = s.nino7At(-3.2, 22.5);
      const b = s.nino7At(-1.6, 0);
      const img = new Image();
      img.src = s.khoniPicture([a[0], 2.3, a[1]], [b[0], 2.6, b[1]], 62);
      await img.decode();
      const [w, h] = [200, Math.round((200 * img.height) / img.width)];
      const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
      g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data;
      const find = (is) => {
        const at = { n: 0, x: 0, y: 0, top: 1 };
        for (let i = 0; i < d.length; i += 4) {
          if (!is(d[i], d[i + 1], d[i + 2])) continue;
          const [x, y] = [(i / 4) % w, Math.floor(i / 4 / w)];
          at.n += 1; at.x += x / w; at.y += y / h; at.top = Math.min(at.top, y / h);
        }
        return { share: at.n / (w * h), x: at.x / at.n, y: at.y / at.n, top: at.top };
      };
      const leaf = (r, k, q) => k > r * 1.25 && k > q * 1.25;
      return {
        roof: find((r, k, q) => r > 65 && r > k * 1.8 && r > q * 1.8),
        doors: find((r, k, q) => r > 70 && r > k * 1.24 && r < k * 1.6 && k - q > 0 && k - q < 12),
        green: find(leaf),
      };
    });
    expect(seen.roof.share).toBeGreaterThan(0.004);
    expect(seen.roof.y).toBeLessThan(0.5);
    expect(seen.doors.share).toBeGreaterThan(0.002);
    expect(seen.doors.y).toBeGreaterThan(seen.roof.y);
    expect(seen.green.share).toBeGreaterThan(0.13); // the great tree has lost the boughs that hung over the steps
    expect(seen.green.top).toBeLessThan(0.1);
  });

  test('and it does not cost more to stand at than the rest of the town', async ({ page }) => {
    await atNumberSeven(page, -5, 17);
    for (const [name, x, z] of [['the gate', -5, 17], ['the house', 1, 9], ['up the road', 20, 18], ['down the road', -22, 18]]) {
      const [[a, b]] = await plan(page, [x, z]);
      const worst = await page.evaluate(([px, pz]) => {
        const s = window.Farm3DScene;
        /* The place, and nobody in it: who is going by is a matter of luck, and has a test
           of their own in khoni.spec.js. With them in it, this was one time in so many a
           few hundred over, whatever had been done to the place. */
        s.khoniPeopleRun(60);
        s.khoniFolkOut(true);
        const most = { calls: 0, triangles: 0 };
        for (let k = 0; k < 12; k += 1) {
          const [u, v] = [Math.sin((k * Math.PI) / 6), Math.cos((k * Math.PI) / 6)];
          const c = s.drawCostFrom([px - u * 8.5, 3.6, pz - v * 8.5], [px + u * 3, 1.1, pz + v * 3]);
          most.calls = Math.max(most.calls, c.calls);
          most.triangles = Math.max(most.triangles, c.triangles);
        }
        s.khoniFolkOut(false);
        return most;
      }, [a, b]);
      expect(worst.calls, name).toBeLessThan(140); // more gardens about, each a call or two; and a tenth fewer triangles
      // 113,000 before what is too thin to see was left out: see the last of these tests.
      expect(worst.triangles, name).toBeLessThan(100_000);
    }
  });
});

test.describe('Number 7: the car comes', () => {
  /* The service worker begins when she can be let in, which is about when the car is sent
     for: three times in seven it was the worker that fetched it, and nothing was seen here. */
  test.use({ serviceWorkers: 'block' });

  test('the car is in the yard, however long it was in coming', async ({ page }) => {
    let come; const wait = new Promise((r) => { come = r; });
    let asked = 0;
    await page.route(/sedan/, async (route) => { asked += 1; await wait; await route.continue(); });
    await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [SAVE_KEY, JSON.stringify(makeSave())]);
    await page.goto('/');
    await page.waitForFunction(() => window.Farm3DScene?.place() === 'khoni');
    // It is sent for when there is a picture up (pace.spec.js), and not before.
    await expect.poll(() => asked, { timeout: 40_000 }).toBeGreaterThan(0);
    expect((await page.evaluate(() => window.Farm3DScene.car())).stands).toBe(null);
    come();
    await page.waitForFunction(() => window.Farm3DScene.car().stands);
    const car = await page.evaluate(() => window.Farm3DScene.car());
    expect(car.stands[0]).toBeCloseTo(car.x, 3);
    expect(car.stands[1]).toBeCloseTo(car.z, 3);
  });
});

test.describe('Number 7: the farm is here', () => {
  test('a game begins in the yard, with everything there that the farm had', async ({ page }) => {
    const now = Date.now();
    const had = makeSave({
      coins: 1234, day: 9, barn: 'small', unlockedPlots: 12, nextAnimalId: 5,
      cows: [{ id: 1, state: 'producing', feedAt: now }, { id: 2, state: 'hungry', feedAt: null }],
      chickens: [{ id: 3, state: 'producing', feedAt: now }],
      dogs: [{ id: 4, state: 'producing', feedAt: now }],
      plots: Array.from({ length: 16 }, (_, i) => (i < 5 ? { crop: 'corn', plantedAt: now, spoilsAt: null } : { crop: null, plantedAt: null })),
      inventory: { wheat: 7, corn: 6, carrot: 5, pumpkin: 4, milk: 3, egg: 2, wool: 1 },
    });
    await load(page, had);
    await frames(page, 6);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      return { place: s.place(), home: s.atHome(), yard: s.yardAt(), wheel: s.atWheel(), car: s.car(), house: s.nino7().house, garage: s.garage(), long: s.longHouse(), beasts: s.penAnimals(), stock: s.inStore(), state: JSON.parse(JSON.stringify(s && window.Farm3DBridge.getState())) };
    });
    expect([r.place, r.home, r.wheel]).toEqual(['khoni', true, false]);
    // Beside the beds, behind the house.
    expect(Math.abs(r.yard.x)).toBeLessThan(3);
    expect(Math.abs(r.yard.z)).toBeLessThan(3.4);
    expect((await onPlan(page, await page.evaluate(() => window.Farm3DScene.farmerAt()))).z).toBeLessThan(-2);
    // The car is beside it, at the top of the drive, before the garage.
    const [car, door] = [await onPlan(page, r.car), await onPlan(page, await page.evaluate((d) => { const [x, z] = window.Farm3DScene.yardPoint(d.x, d.z); return { x, z }; }, r.garage.door))];
    expect(Math.abs(car.x - door.x)).toBeLessThan(0.6);
    expect(car.z - door.z).toBeGreaterThan(2);
    expect(car.z - door.z).toBeLessThan(6);
    // And not a carrot of it has been lost on the way.
    for (const key of ['barn', 'unlockedPlots', 'nextAnimalId']) expect(r.state[key], key).toEqual(had[key]);
    expect(r.state.inventory).toMatchObject(had.inventory);
    expect(r.state.cows.map((c) => c.id)).toEqual([1, 2]);
    expect(r.state.plots.filter((p) => p.crop === 'corn')).toHaveLength(5);
    expect(r.garage.walls).toBe(5);
    expect(r.long.parts).toEqual(['toilet', 'pig', 'cow', 'chicken']);
    await expect.poll(() => page.evaluate(() => Object.values(window.Farm3DScene.penAnimals()).flat().filter((a) => a.home).length)).toBe(4);
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.inStore())).toBeGreaterThan(3);
  });

  test('the beds, the long house and the garage are inside the wall, and clear of the house and each other', async ({ page }) => {
    await load(page);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const n = s.nino7();
      const walls = s.yardWalls();
      const box = (id) => walls.filter((w) => w.id === id).reduce((a, w) => ({ minX: Math.min(a.minX, w.minX), maxX: Math.max(a.maxX, w.maxX), minZ: Math.min(a.minZ, w.minZ), maxZ: Math.max(a.maxZ, w.maxZ) }), { minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 });
      const plots = Array.from({ length: 16 }, (_, i) => s.plotAt(i));
      const beds = { minX: Math.min(...plots.map((p) => p.x)) - 0.5, maxX: Math.max(...plots.map((p) => p.x)) + 0.5, minZ: Math.min(...plots.map((p) => p.z)) - 0.5, maxZ: Math.max(...plots.map((p) => p.z)) + 0.5 };
      const parts = { beds, longhouse: box('longhouse'), garage: box('garage') };
      const out = [];
      const solidsHit = [];
      for (const [name, b] of Object.entries(parts)) {
        for (const x of [b.minX, b.maxX]) for (const z of [b.minZ, b.maxZ]) if (!s.inNino7(...s.yardPoint(x, z))) out.push(name);
        // What the town has standing in it, other than itself: the house, a tree, a fence.
        for (let x = b.minX; x <= b.maxX; x += 0.3) for (let z = b.minZ; z <= b.maxZ; z += 0.3) {
          const h = s.khoniHit(...s.yardPoint(x, z), 0.05);
          // The farm's fence ends on the corners of both.
          if (h && h.id !== name && h.id !== 'farm fence') solidsHit.push([name, h.id, +x.toFixed(1), +z.toFixed(1)]);
        }
      }
      const apart = parts.garage.minX > beds.maxX + 1 && parts.longhouse.minX > parts.garage.maxX + 1;
      return { out, solidsHit, apart, house: n.house };
    });
    expect(r.out).toEqual([]);
    expect(r.solidsHit).toEqual([]);
    expect(r.apart).toBe(true);
  });

  test('she and the beds are in the picture the game opens on', async ({ page }) => {
    await load(page);
    await frames(page, 30);
    const v = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const her = s.farmerAt();
      const view = s.khoniView();
      const cam = s.cameraAt();
      const corners = [0, 3, 12, 15].map((i) => s.yardPoint(s.plotAt(i).x, s.plotAt(i).z));
      // Across the picture, as an angle off its middle.
      const off = ([x, z]) => { const a = Math.atan2(x - cam.x, z - cam.z) - Math.atan2(her.x - cam.x, her.z - cam.z); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
      return { view, off: corners.map(off), nearer: corners.map(([x, z]) => Math.hypot(x - cam.x, z - cam.z)), her: Math.hypot(her.x - cam.x, her.z - cam.z) };
    });
    // Nothing between the camera and her: it is where it was put.
    expect(v.view.distance).toBeGreaterThan(11);
    for (const a of v.off) expect(a).toBeLessThan(0.5); // of the 0.65 there is
    expect(Math.min(...v.nearer)).toBeLessThan(v.her);
  });

  test('the car is loaded at home, and keeps its load anywhere else', async ({ page }) => {
    await load(page, makeSave({ inventory: { wheat: 3, corn: 2, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 } }));
    const cargo = () => page.evaluate(() => window.Farm3DScene.car().cargo);
    // On foot beside it, the button offers to load it.
    const [[a, b]] = await plan(page, [-1.6, 2.4]);
    expect(await standAt(page, a, b)).not.toBeNull();
    await expect(page.locator('#actionPrompt')).toHaveText(/Load up/);
    await page.locator('#actionPrompt').click();
    expect(await cargo()).toBe(2);
    // Out in the street, with something more come into the garage meanwhile.
    const [[k, l], ...street] = await plan(page, [0.1, 2.4], [-4.3, 19], [-14, 19], [4, 19], [12, 19]);
    expect(await page.evaluate((spots) => {
      const s = window.Farm3DScene;
      // Wherever there is not somebody driving past just then.
      if (!spots.some(([p, q]) => s.putCarAt(p, q, 0))) return false;
      s.alight();
      window.Farm3DBridge.getState().inventory.egg = 5;
      s.board();
      return true;
    }, street)).toBe(true);
    expect(await cargo()).toBe(2);
    await page.evaluate(([p, q]) => { const s = window.Farm3DScene; s.putCarAt(p, q, 0); s.alight(); s.board(); }, [k, l]);
    expect(await cargo()).toBe(3);
  });

  test('asked from in front of the house, or from the lawn, or from behind it, she finds the way to the beds', async ({ page }) => {
    test.slow();
    await load(page, makeSave({ coins: 500, selectedSeed: 'wheat', unlockedPlots: 16, farmer: 'female' }));
    for (const [i, [x, z]] of [[-4.3, 9], [3, 4.5], [-10, -1.3]].entries()) {
      const [[a, b]] = await plan(page, [x, z]);
      expect(await page.evaluate((p) => window.Farm3DScene.putHerAt(...p), [a, b])).toBe(true);
      await page.locator('#plotsGrid > *').nth(i + 5).evaluate((el) => el.click());
      await expect.poll(() => page.evaluate((k) => window.Farm3DBridge.getState().plots[k].crop, i + 5), { timeout: 25_000, message: `from ${x}, ${z}` }).toBe('wheat');
    }
  });

  test('where the farm was is a meadow now, with nothing of it left to walk into', async ({ page }) => {
    await load(page);
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      await s.solidsReady();
      await s.foliageReady();
      s.travel('country');
      const { boxes } = s.solids();
      const there = (b) => b.maxX > -13 && b.minX < 14 && b.maxZ > -6 && b.minZ < 4.5;
      return { place: s.place(), ids: boxes.filter(there).map((b) => b.id), signs: Object.values(s.signPlaces()).map((p) => p.label), walls: boxes.filter((b) => ['garage', 'longhouse'].includes(b.id)).length };
    });
    expect(r.place).toBe('country');
    expect(r.walls).toBe(0);
    expect(r.ids.filter((id) => !/stall|sedan/.test(id))).toEqual([]);
    // And nothing on the way there says that it is still a farm.
    expect(r.signs).toContain('Orchard');
    expect(r.signs).not.toContain('Farm');
    expect(await page.evaluate(() => window.Farm3DScene.reachable()?.type ?? null)).not.toBe('plot');
  });
});

/** What of a picture is what: the share of it that each of these is true of. */
const shares = (page, { from, to, fov = 56, box = [0, 0, 1, 1] }, tests) => page.evaluate(async ([a, b, f, [x0, y0, x1, y1], list]) => {
  const s = window.Farm3DScene;
  const [p, q] = [s.nino7At(a[0], a[2]), s.nino7At(b[0], b[2])];
  const img = new Image();
  img.src = s.khoniPicture([p[0], a[1], p[1]], [q[0], b[1], q[1]], f);
  await img.decode();
  const [w, h] = [240, Math.round((240 * img.height) / img.width)];
  const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
  g.drawImage(img, 0, 0, w, h);
  const [bx, by, bw, bh] = [Math.round(x0 * w), Math.round(y0 * h), Math.round((x1 - x0) * w), Math.round((y1 - y0) * h)];
  const d = g.getImageData(bx, by, bw, bh).data;
  const out = {};
  for (const [name, body] of Object.entries(list)) {
    const is = new Function('r', 'g', 'b', `return ${body}`); // eslint-disable-line no-new-func
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (is(d[i], d[i + 1], d[i + 2])) n += 1;
    out[name] = n / (d.length / 4);
  }
  return out;
}, [from, to, fov, box, tests]);

/** Puts her at a point of the yard's own plan. */
const inYard = (page, x, z) => page.evaluate(([a, b]) => window.Farm3DScene.putHerAt(...window.Farm3DScene.yardPoint(a, b)), [x, z]);

/** And in the middle of the garage. */
const inTheGarage = async (page) => { const g = await page.evaluate(() => window.Farm3DScene.garage().inside); expect(await inYard(page, (g.minX + g.maxX) / 2, (g.minZ + g.maxZ) / 2)).toBe(true); };

const KINDS = ['wheat', 'greens', 'corn', 'cucumber', 'carrot', 'tomato', 'pumpkin', 'aubergine'];

test.describe('Number 7: the kitchen garden', () => {
  test('four long beds, with a plot dug in them for every one she has', async ({ page }) => {
    await load(page, makeSave({ unlockedPlots: 6 }));
    await frames(page, 4);
    const beds = () => page.evaluate(() => window.Farm3DScene.beds());
    const six = await beds();
    expect([six.dug, six.rough]).toEqual([6, 10]);
    expect(six.high).toBeGreaterThan(0.12);
    // Four plots to a bed, end to end, and room to walk between one bed and the next.
    const at = await page.evaluate(() => Array.from({ length: 16 }, (_, i) => window.Farm3DScene.plotAt(i)));
    for (let i = 0; i < 16; i += 1) {
      if (i % 4) expect(at[i].x - at[i - 1].x).toBeCloseTo(six.stepX, 3);
      if (i > 3) expect(at[i].z - at[i - 4].z).toBeCloseTo(six.stepZ, 3);
    }
    expect(six.stepX).toBeGreaterThan(1.3);
    // Up onto one, and down again on the path beside it.
    expect(await inYard(page, at[1].x, at[1].z)).toBe(true);
    await expect.poll(async () => { const b = await beds(); return [b.on, b.feet > 0.12]; }).toEqual([true, true]);
    expect(await inYard(page, at[1].x, at[1].z + six.stepZ / 2)).toBe(true);
    await expect.poll(async () => { const b = await beds(); return [b.on, b.feet < 0.08]; }).toEqual([false, true]);
    await page.evaluate(() => { window.Farm3DBridge.getState().unlockedPlots = 16; });
    await expect.poll(async () => { const b = await beds(); return [b.dug, b.rough]; }).toEqual([16, 0]);
  });

  test('on the paths between them there is a plot in reach wherever she stands', async ({ page }) => {
    await load(page, makeSave({ coins: 500, selectedSeed: 'wheat', unlockedPlots: 16 }));
    // To begin with, before she has taken a step.
    await expect(page.locator('#actionPrompt')).toHaveText(/Plant/);
    const out = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const none = [];
      const got = new Set();
      for (const z of [-1.5, 0, 1.5, 2.95]) { // and none behind the last, which is by the fence
        for (let x = -2.7; x <= 2.7; x += 0.18) {
          if (!s.putHerAt(...s.yardPoint(x, z))) { none.push(['cannot stand', x, z]); continue; }
          const r = s.reachable();
          if (r?.type !== 'plot') none.push([r?.type, x, z]); else got.add(r.plot);
        }
      }
      return { none, got: got.size };
    });
    expect(out.none).toEqual([]);
    expect(out.got).toBe(16);
  });

  test('eight things can be sown, and each comes up as itself, ripens and is picked', async ({ page }) => {
    await load(page, makeSave({ coins: 2000, unlockedPlots: 16, unlockedAchievements: ['first_harvest'] }));
    await expect(page.locator('.seed-btn')).toHaveCount(8);
    const said = await page.locator('.seed-btn').allTextContents();
    // Cheapest first, by the name a cook would use.
    const cost = said.map((t) => Number(t.match(/(\d+)💰/)[1]));
    expect(cost).toEqual([...cost].sort((a, b) => a - b));
    for (const k of KINDS) expect(said.join(' ').toLowerCase()).toContain(k);
    const stages = (after) => page.evaluate(async ([kinds, hours]) => {
      const b = window.Farm3DBridge;
      const day = b.getState();
      kinds.forEach((crop, i) => Object.assign(day.plots[i], { crop, plantedAt: Date.now() / 1000 - hours, spoilsAt: null }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return kinds.map((_, i) => window.Farm3DScene.cropStageAt(i));
    }, [KINDS, after]);
    expect(new Set(await stages(2))).toEqual(new Set(['sprout']));
    expect(await stages(200)).toEqual(KINDS.map((k) => `${k}-ripe`));
    // Every one of them is there to be seen.
    const sizes = await page.evaluate(async (kinds) => {
      const [s, plots] = [window.Farm3DScene, window.Farm3DBridge.getState().plots];
      const out = [];
      for (const [i] of kinds.entries()) {
        const was = plots.map((p) => ({ ...p }));
        plots.forEach((p, j) => { if (j !== i) Object.assign(p, { crop: null, plantedAt: null }); });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const p = s.plotAt(i);
        const [x, z] = s.yardPoint(p.x, p.z);
        out.push(s.cropCostFrom([x + 0.3, 3.4, z], [x, 0, z]));
        plots.forEach((q, j) => Object.assign(q, was[j]));
      }
      return out;
    }, KINDS);
    for (const [i, n] of sizes.entries()) expect(n, KINDS[i]).toBeGreaterThan(100);
    // And picked, by her, standing at it: an aubergine as well as anything.
    const i = KINDS.indexOf('aubergine');
    const p = await page.evaluate((k) => window.Farm3DScene.plotAt(k), i);
    expect(await inYard(page, p.x, p.z)).toBe(true);
    await expect(page.locator('#actionPrompt')).toHaveText(/Harvest/);
    await page.locator('#actionPrompt').click();
    await expect.poll(() => page.evaluate(() => window.Farm3DBridge.getState().inventory.aubergine)).toBeGreaterThan(2);
  });

  test('the hens keep to their part of the long house, and she gets in to them by its gate and by nowhere else', async ({ page }) => {
    await load(page, makeSave({ nextAnimalId: 20, chickens: Array.from({ length: 6 }, (_, i) => ({ id: i + 1, state: 'producing', feedAt: Date.now() })), inventory: { wheat: 9, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 } }));
    const [bay, way, house] = await page.evaluate(() => { const s = window.Farm3DScene; return [s.bays().chicken, s.waysIn().chicken, s.longHouse().inside]; });
    // Three of them, where there is no graphics card; all six where there is.
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.penAnimals().chicken.length)).toBeGreaterThan(2);
    const out = await page.evaluate(async (r) => {
      let strays = 0;
      const t = performance.now();
      while (performance.now() - t < 4000) {
        await new Promise((f) => requestAnimationFrame(f));
        strays += window.Farm3DScene.penAnimals().chicken.filter((h) => h.x < r.minX || h.x > r.maxX || h.z < r.minZ || h.z > r.maxZ).length;
      }
      return strays;
    }, bay);
    expect(out).toBe(0);
    // Nor is there anywhere outside it that they would think of going.
    const thoughts = await page.evaluate(() => Array.from({ length: 400 }, () => window.Farm3DScene.wander('chicken')));
    expect(thoughts.filter((h) => h.x < bay.minX || h.x > bay.maxX || h.z < bay.minZ || h.z > bay.maxZ)).toEqual([]);
    expect(Math.max(...thoughts.map((h) => h.z)) - Math.min(...thoughts.map((h) => h.z))).toBeGreaterThan(1);
    const from = async (x, z, tx, tz) => {
      expect(await inYard(page, x, z), `at ${x}, ${z}`).toBe(true);
      const [a, b] = await page.evaluate((p) => window.Farm3DScene.yardPoint(...p), [tx, tz]);
      await walkTo(page, a, b);
      const at = await page.evaluate(() => window.Farm3DScene.yardAt());
      return at.x > house.minX + 0.3 && at.z > bay.minZ - 0.4 && at.z < bay.maxZ + 0.4;
    };
    expect(await from(way.x - 1, way.z, way.x + 1.2, way.z), 'by the gate').toBe(true);
    expect(await from(way.x - 1, way.z - 1.3, way.x + 1.2, way.z - 1.3), 'through the wire').toBe(false);
    expect(await from(way.x + 1.4, bay.minZ - 1.1, way.x + 1.4, bay.minZ + 0.8), 'over from the cows').toBe(false);
  });

  test('she gets to every job from wherever she is, through gates and doorways', async ({ page }) => {
    test.setTimeout(240_000);
    await load(page, makeSave({
      coins: 900, selectedSeed: 'wheat', unlockedPlots: 16, nextAnimalId: 20,
      cows: [{ id: 1, state: 'hungry', feedAt: null }], chickens: [{ id: 2, state: 'hungry', feedAt: null }, { id: 3, state: 'hungry', feedAt: null }], pigs: [{ id: 4, state: 'hungry', feedAt: null }],
      inventory: { wheat: 9, greens: 9, corn: 9, carrot: 9, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
    }));
    const fed = (kind, id) => page.evaluate(([k, n]) => window.Farm3DBridge.getState()[k].find((a) => a.id === n).state, [kind, id]);
    const feed = async (list, i) => {
      await page.locator('button[data-tab="animals"]').click();
      await page.locator(`#${list} .animal-btn`).nth(i).click();
      await page.locator('button[data-tab="farm"]').click();
    };
    // Out of the garage by its door and in to the hens by their gate.
    await inTheGarage(page);
    await feed('chickenList', 0);
    await expect.poll(() => fed('chickens', 2), { timeout: 25_000 }).toBe('producing');
    // Away from them, over the yard and in at the garage door for an armful.
    await page.evaluate(() => { document.getElementById('loadUpBtn').disabled = false; document.getElementById('loadUpBtn').click(); });
    await expect.poll(() => page.evaluate(() => window.Farm3DBridge.load.arms().length), { timeout: 25_000 }).toBeGreaterThan(0);
    // In to the cow, for which she puts it down again.
    await feed('cowList', 0);
    await expect.poll(() => fed('cows', 1), { timeout: 25_000 }).toBe('producing');
    expect(await page.evaluate(() => window.Farm3DBridge.load.arms())).toEqual([]);
    // Out from the cow, and in at the next gate to the pig.
    await feed('pigList', 0);
    await expect.poll(() => fed('pigs', 4), { timeout: 25_000 }).toBe('producing');
    // From behind the garage to the far end of the furthest bed, and from there back to the hens.
    { const [[a, b]] = await plan(page, [2.4, -8.6]); expect(await page.evaluate((p) => window.Farm3DScene.putHerAt(...p), [a, b])).toBe(true); }
    await page.locator('#plotsGrid > *').nth(0).evaluate((el) => el.click());
    await expect.poll(() => page.evaluate(() => window.Farm3DBridge.getState().plots[0].crop), { timeout: 25_000 }).toBe('wheat');
    await feed('chickenList', 1);
    await expect.poll(() => fed('chickens', 3), { timeout: 25_000 }).toBe('producing');
  });

  test('the toilet: in at the door, which shuts behind her, and out when she is wanted', async ({ page }) => {
    test.setTimeout(240_000);
    await load(page, makeSave({ coins: 300, selectedSeed: 'wheat' }));
    const at = () => page.evaluate(() => { const s = window.Farm3DScene; const p = s.yardAt(); const o = s.planAt(0, 0); return { x: p.x - o.x, z: p.z - o.z, ...s.privyState() }; });
    const put = (x, z) => page.evaluate(([a, b]) => { const s = window.Farm3DScene; const p = s.planAt(a, b); return s.putHerAt(...s.yardPoint(p.x, p.z)); }, [x, z]);
    const prompt = page.locator('#actionPrompt');
    /* A wall with a door in it, and shut: not to be walked in at. */
    expect(await put(5.6, -6.3)).toBe(true);
    await expect(prompt).toHaveText(/Use the toilet/);
    await page.evaluate(async () => { const s = window.Farm3DScene; for (let i = 0; i < 25; i += 1) { s.driveInYard(1, 0); await new Promise((r) => requestAnimationFrame(r)); } s.drive(0, 0); });
    expect((await at()).x).toBeLessThan(6.6);

    const seen = page.evaluate(() => new Promise((done) => {
      const s = window.Farm3DScene; const o = s.planAt(0, 0); const out = []; const t0 = performance.now();
      const tick = () => { const p = s.privyState(); out.push({ ...p, x: s.yardAt().x - o.x }); if (p.done || performance.now() - t0 > 40_000) done(out); else requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }));
    await prompt.click();
    const steps = await seen;
    const parts = steps.map((s) => s.part).filter((p, i, l) => p && p !== l[i - 1]);
    // She is a step from it: where a picture takes a second that is over before anybody has seen it.
    expect(parts.filter((p, i) => i || p !== 'to')).toEqual(['in', 'shut', 'there']);
    // The door is open for as long as she is in it, and she is not there to be seen once it is shut.
    for (const s of steps.filter((k) => k.part === 'in' && k.x > 6.5 && k.x < 7.1)) expect(s.open).toBe(1);
    for (const s of steps.filter((k) => k.part === 'there').slice(1)) expect(s).toMatchObject({ open: 0, seen: false });
    for (const s of steps.filter((k) => k.part === 'to' || k.part === 'in').slice(1)) expect(s.seen).toBe(true);
    expect((await at()).x).toBeGreaterThan(7.4);
    // Whoever is looking has stayed outside, and looks at the door and not through it.
    const view = await page.evaluate(() => window.Farm3DScene.khoniView());
    expect((await onPlan(page, view.from)).x).toBeLessThan(6.6);
    expect((await onPlan(page, view.to)).x).toBeLessThan(6.4);
    await expect(prompt).toHaveText(/Come out/);
    await prompt.click();
    await expect.poll(async () => (await at()).part, { timeout: 20_000 }).toBeNull();
    let now = await at();
    expect(now.seen).toBe(true);
    expect(now.x).toBeLessThan(6);
    expect(now.open).toBe(0);

    // And something to do gets her out of it without being told.
    await prompt.click();
    await expect.poll(async () => (await at()).part, { timeout: 20_000 }).toBe('there');
    await page.locator('#plotsGrid > *').nth(0).evaluate((el) => el.click());
    await expect.poll(() => page.evaluate(() => window.Farm3DBridge.getState().plots[0].crop), { timeout: 40_000 }).toBe('wheat');
    now = await at();
    expect(now.seen).toBe(true);
    expect(now.part).toBeNull();
  });

  test('the yard is full of trees and roses, and none of them is in the way of anything', async ({ page }) => {
    await load(page, makeSave());
    const { PLAN, LOT } = await page.evaluate(() => import('/plot.js').then((plot) => ({ PLAN: plot.PLAN, LOT: plot.LOT })));
    expect(PLAN.fruit.length + PLAN.hazel.length + 2).toBeGreaterThan(15);
    const bushes = [...PLAN.roses, ...PLAN.standards].map(([colour, x, z]) => ({ colour, x, z }));
    expect(bushes.length).toBeGreaterThan(25);
    expect(new Set(bushes.map((b) => b.colour)).size).toBe(4);
    const { house: H, garage: G, long: L, grapes: V, track, gate, wicket } = PLAN;
    const boxes = [H, G, L].map((b) => [b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2]).concat([[V.minX, V.maxX, V.minZ, V.maxZ]]);
    const trees = [PLAN.oak, PLAN.palm, ...[...PLAN.fruit, ...PLAN.hazel].map(([, x, z]) => ({ x, z }))];
    for (const [i, b] of bushes.entries()) {
      const name = `${b.colour} at ${b.x}, ${b.z}`;
      // On her own side of the wall, and not in at anybody's window.
      expect(Math.abs(b.x), name).toBeLessThan(LOT.w / 2 - 0.4);
      expect(b.z, name).toBeLessThan(PLAN.wall - 0.4);
      for (const [x0, x1, z0, z1] of boxes) expect(Math.hypot(Math.max(x0 - b.x, 0, b.x - x1), Math.max(z0 - b.z, 0, b.z - z1)), name).toBeGreaterThan(0.4);
      // Room for a car up the drive, and for the gate to open.
      for (let k = 1; k < track.length; k += 1) {
        const [[ax, az], [bx, bz]] = [track[k - 1], track[k]];
        const t = Math.max(0, Math.min(1, ((b.x - ax) * (bx - ax) + (b.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
        expect(Math.hypot(b.x - ax - t * (bx - ax), b.z - az - t * (bz - az)), name).toBeGreaterThan(1.6);
      }
      expect(b.x < wicket.x0 || b.x > gate.x1 || b.z < gate.z - 1.5, name).toBe(true);
      for (const o of bushes.slice(i + 1)) expect(Math.hypot(b.x - o.x, b.z - o.z), name).toBeGreaterThan(0.6);
      for (const t of trees) expect(Math.hypot(b.x - t.x, b.z - t.z), name).toBeGreaterThan(0.8);
    }
    // And each of them there, to be walked round. The four beds by the path are empty until something is bought for them.
    const there = await page.evaluate(() => window.Farm3DScene.khoniSolids().filter((q) => q.id === 'rose').map((q) => Math.abs(q.x) < 1e5));
    expect(there.filter((so) => so)).toHaveLength(bushes.length);
    expect(there.filter((so) => !so)).toHaveLength(PLAN.bought.beds.length);
  });

  test('the crib is as full as there is maize, and the hay goes down over the winter', async ({ page }) => {
    await load(page, makeSave({ day: 10, inventory: { wheat: 0, corn: 30, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 } }));
    const keeping = (day, corn) => page.evaluate(async ([d, c]) => {
      Object.assign(window.Farm3DBridge.getState(), { day: d });
      window.Farm3DBridge.getState().inventory.corn = c;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return window.Farm3DScene.keeping();
    }, [day, corn]);
    const [full, some, none] = [await keeping(10, 30), await keeping(10, 12), await keeping(10, 0)];
    expect(full.maize).toBeCloseTo(1, 2);
    expect(some.maize).toBeGreaterThan(0.2);
    expect(some.maize).toBeLessThan(0.7);
    expect(none.maize).toBe(0);
    const [summer, autumn, winter, spring] = [await keeping(10, 0), await keeping(17, 0), await keeping(24, 0), await keeping(31, 0)].map((k) => k.hay);
    expect(summer).toBeGreaterThan(autumn);
    expect(autumn).toBeGreaterThan(winter);
    expect(winter).toBeGreaterThan(spring);
    expect(spring).toBeGreaterThan(0.1);
  });

  test('the orchard is in blossom, in leaf, in colour and bare, and the beds are covered for the winter', async ({ page }) => {
    test.setTimeout(240_000); // four seasons, waited for and photographed twice each: 17 s here, and once over 60 on a slow runner
    await load(page, makeSave({ unlockedPlots: 16 }));
    await stopClock(page, 13);
    const look = async (day) => {
      // With whatever hurricane there was on the way there gone by: this is not a picture of one.
      await page.evaluate((d) => { Object.assign(window.Farm3DBridge.getState(), { day: d, hurricanesSeen: Math.floor((d - 1) / 14) }); }, day);
      await frames(page, 12);
      // From the way in, over the lawn to the long house.
      const seen = await shares(page, { from: [-2.4, 3.2, 11.4], to: [7, 1.8, 7], fov: 62 }, {
        blossom: 'r > 150 && r > g * 1.08 && b > g * 0.98 && b > 120',
        leaf: 'g > r * 1.25 && g > b * 1.25',
        turned: 'r > 90 && r > g * 1.08 && g > b * 1.9',
      });
      const near = await shares(page, { from: [9.3, 3, 10.4], to: [9.6, 2.9, 7.1], fov: 40 }, { cherries: 'r > 90 && r > g * 2.2 && r > b * 1.8' });
      // And down on the red one half way up the drive, from across it.
      const drive = await shares(page, { from: [-1.1, 1.7, 7.4], to: [0.9, 0.6, 6.9], fov: 40 }, { roses: 'r > 70 && r > g * 2.6 && r > b * 1.7' });
      return { ...seen, ...near, ...drive, covered: (await page.evaluate(() => window.Farm3DScene.beds())).covered };
    };
    const [spring, summer, autumn, winter] = [await look(3), await look(10), await look(17), await look(24)];
    expect(spring.blossom).toBeGreaterThan(0.05);
    for (const other of [summer, autumn, winter]) expect(other.blossom).toBeLessThan(spring.blossom / 5);
    expect(summer.leaf).toBeGreaterThan(spring.leaf);
    expect(summer.cherries).toBeGreaterThan(0.003);
    for (const other of [spring, winter]) expect(other.cherries).toBeLessThan(summer.cherries / 4);
    // Roses are out from the spring until it is winter.
    for (const other of [spring, summer, autumn]) expect(other.roses).toBeGreaterThan(0.01);
    expect(winter.roses).toBeLessThan(0.001);
    expect(autumn.turned).toBeGreaterThan(0.05);
    expect(autumn.turned).toBeGreaterThan(5 * Math.max(summer.turned, winter.turned));
    expect(winter.leaf).toBeLessThan(summer.leaf / 8);
    expect([spring, summer, autumn, winter].map((s) => s.covered)).toEqual([false, false, false, true]);
  });

  test('what she has in store is there to be seen, by whoever could see it', async ({ page }) => {
    const all = Object.fromEntries([...KINDS, 'milk', 'egg', 'wool'].map((k) => [k, 0]));
    await load(page, makeSave({ inventory: all }));
    const stock = (inv) => page.evaluate(async (more) => {
      Object.assign(window.Farm3DBridge.getState().inventory, more);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return { put: window.Farm3DScene.inStore(), drawn: window.Farm3DScene.keeping().storesDrawn };
    }, inv);
    expect((await stock({})).put).toBe(0);
    // One crate or jar or basket each, and more as there is more.
    for (const [i, k] of Object.keys(all).entries()) expect((await stock({ [k]: 1 })).put, k).toBe(i + 1);
    expect((await stock({ tomato: 9 })).put).toBe(13);
    // Behind four walls, for nobody; and there when she goes in.
    expect(await inYard(page, 0, 2.6)).toBe(true);
    await frames(page, 4);
    expect((await stock({})).drawn).toBe(false);
    await inTheGarage(page);
    await frames(page, 4);
    expect((await stock({})).drawn).toBe(true);
  });

  test('in the shade of the house her chin is as much her own colour as the rest of her', async ({ page }) => {
    /* Lit from below by the green of a field, as she was made to be, she had
       what looked like a beard. */
    await load(page, makeSave({ day: 10 }));
    await stopClock(page, 11);
    // At the back of it, looking away from it.
    const [[u, v]] = await plan(page, [-8.4, -1.25]);
    expect(await page.evaluate(([a, b]) => window.Farm3DScene.putHerAt(a, b, window.Farm3DScene.nino7().lot.yaw + Math.PI), [u, v])).toBe(true);
    await frames(page, 20);
    const chin = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const her = s.farmerAt();
      let sum = 0;
      for (const turn of [-0.4, 0, 0.4]) {
        const a = s.nino7().lot.yaw + Math.PI + turn;
        const img = new Image();
        img.src = s.khoniPicture([her.x + Math.sin(a) * 1.2, 1.62, her.z + Math.cos(a) * 1.2], [her.x, 1.62, her.z], 26);
        await img.decode();
        const g = Object.assign(document.createElement('canvas'), { width: 90, height: 90 }).getContext('2d');
        g.drawImage(img, (img.width - img.height) / 2, 0, img.height, img.height, 0, 0, 90, 90);
        const d = g.getImageData(42, 76, 6, 3).data;
        for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / (d.length / 4) / 3;
      }
      return sum;
    });
    expect(chin).toBeGreaterThan(203); // 232, and 172 as it was
  });

  test('after dark there is a light to work by where there is work, and none by day', async ({ page }) => {
    await load(page);
    const lit = async (hour) => {
      await page.evaluate((h) => { window.Farm3DBridge.getState().hour = h; }, hour);
      await frames(page, 12);
      return (await shares(page, { from: [3, 5, 5], to: [2.6, 0, -2.4], fov: 50 }, { warm: 'r > 90 && r > b * 1.3 && g > b * 1.1', bright: 'r + g + b > 210' }));
    };
    const night = await lit(23);
    expect(night.warm).toBeGreaterThan(0.04);
    // Not everywhere: the far end of the farm is as dark as it was.
    expect(night.bright).toBeLessThan(0.6);
    const at = (...pts) => page.evaluate((l) => { const s = window.Farm3DScene; return l.map(([x, z]) => s.lampAt(...s.nino7At(x, z))); }, pts);
    // Before the garage, before the cows, over the table under the grapes, and at the way in to the farm.
    const work = [[-0.1, -1.4], [5.8, -0.5], [-7.9, -3], [-5.3, -7.8]];
    const lamps = await at(...work, [1, -13], [11, -11]);
    for (const [i, v] of lamps.slice(0, 4).entries()) expect(v, `${work[i]}`).toBeGreaterThan(0.4);
    expect(lamps.slice(4)).toEqual([0, 0]);
    await lit(13);
    expect(await at(...work)).toEqual([0, 0, 0, 0]);
  });
});

/** At a stall that somebody is behind, with or without something to sell. */
/* Out on the square. Those under the roof have something of their own to sell, and say that first (stalls.spec.js). */
const atStall = (page, near = null) => page.evaluate((to) => {
  const s = window.Farm3DScene;
  const stalls = s.khoniCentre().stalls.filter((q) => !q.id);
  if (s.place() !== 'khoni') s.travel('khoni');
  s.putHerAt(stalls[0].buyer.x, stalls[0].buyer.z);
  s.khoniPeopleRun(20);
  const list = [...stalls].sort((a, b) => (to ? Math.hypot(a.buyer.x - to[0], a.buyer.z - to[1]) - Math.hypot(b.buyer.x - to[0], b.buyer.z - to[1]) : 0));
  for (const q of list) {
    const keeper = s.khoniSpots().some((k) => k.kind === 'sell' && k.by !== null && Math.hypot(k.x - q.seller.x, k.z - q.seller.z) < 0.1);
    if (keeper && s.putHerAt(q.buyer.x, q.buyer.z, q.buyer.yaw)) return s.khoniLife().target;
  }
  return null;
}, near);

test.describe('Number 7: to market', () => {
  const GOODS = { wheat: 30, greens: 0, corn: 0, cucumber: 0, carrot: 0, tomato: 10, pumpkin: 5, aubergine: 0, milk: 0, egg: 0, wool: 0 };
  const has = (page) => page.evaluate(() => { const { arms, car, home } = window.Farm3DBridge.load; const put = (l) => Object.fromEntries(l.map((g) => [g.key, g.qty])); return { arms: put(arms()), car: put(car()), home: put(home()) }; });
  const coins = (page) => page.evaluate(() => window.Farm3DBridge.getState().coins);
  const press = async (page) => { await frames(page); await page.evaluate(() => document.getElementById('actionPrompt').click()); await frames(page); };

  test('an armful is the dearest there is, in crates, off the shelves and back again', async ({ page }) => {
    await load(page, makeSave({ inventory: GOODS }));
    await stopClock(page, 11);
    await inTheGarage(page);
    await frames(page, 4);
    const shelves = () => page.evaluate(() => window.Farm3DScene.inStore());
    const before = await shelves();
    await expect(page.locator('#actionPrompt')).toHaveText('🧺 Load up for the bazaar');
    await press(page);
    expect(await has(page)).toEqual({ arms: { pumpkin: 5, tomato: 10, wheat: 9 }, car: {}, home: { wheat: 21 } });
    // A crate each of the two there is most of.
    expect(await page.evaluate(() => window.Farm3DScene.armful())).toEqual({ drawn: true, crates: ['tomato', 'wheat'] });
    expect(await shelves()).toBeLessThan(before);
    // Carried is not sold: it is all hers still.
    expect(await page.evaluate(() => window.Farm3DBridge.getState().inventory)).toMatchObject({ wheat: 30, tomato: 10, pumpkin: 5 });
    expect((await page.evaluate(() => window.said)).at(-1)).toBe('🧺 9🌾 10🍅 5🎃 to carry. The bazaar is open until 18:00.');
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.khoniLife().clip)).toBe('heft');
    const walking = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const seen = new Set();
      s.drive(0, 1);
      for (let i = 0; i < 12; i += 1) { await new Promise((r) => requestAnimationFrame(r)); seen.add(s.khoniLife().clip); }
      s.drive(0, 0);
      return [...seen];
    });
    expect(walking).toContain('lug');
    await inTheGarage(page);
    await frames(page, 4);
    await expect(page.locator('#actionPrompt')).toHaveText('🧺 Put it all back');
    await press(page);
    expect((await has(page)).home).toEqual({ wheat: 30, tomato: 10, pumpkin: 5 });
    expect(await page.evaluate(() => window.Farm3DScene.armful())).toEqual({ drawn: false, crates: [] });
    expect(await shelves()).toBe(before);
  });

  test('she puts it down to dig, and what somebody is waiting for goes in first', async ({ page }) => {
    await load(page, makeSave({ selectedSeed: 'wheat', inventory: { ...GOODS, pumpkin: 40 } }));
    await stopClock(page, 11);
    await page.evaluate(() => window.Farm3DBridge.load.take());
    expect((await has(page)).arms).toEqual({ pumpkin: 24 });
    const bed = await page.evaluate(() => window.Farm3DScene.plotAt(5));
    expect(await inYard(page, bed.x, bed.z)).toBe(true);
    await frames(page, 4);
    await expect(page.locator('#actionPrompt')).toHaveText(/Plant/);
    await press(page);
    expect(await page.evaluate(() => window.Farm3DBridge.getState().plots.filter((p) => p.crop).length)).toBe(1);
    expect((await has(page)).arms).toEqual({});
    await page.evaluate(() => { window.Farm3DBridge.khoni.take({ kind: 'fetch', good: 'wheat', qty: 7, who: 'Natela', ka: 'ნათელა', sort: 'bebia', pay: 30, place: window.Farm3DScene.khoniPlaces()[0].id, where: 'there' }); window.Farm3DBridge.load.take(); });
    expect((await has(page)).arms).toEqual({ wheat: 7, pumpkin: 17 });
  });

  test('the Market tab says what the bazaar pays, and sends her for a load', async ({ page }) => {
    await load(page, makeSave({ inventory: GOODS }));
    await stopClock(page, 11);
    await page.locator('button[data-tab="market"]').click();
    await expect(page.locator('#bazaarSays')).toHaveText(/three quarters more for 🥕 carrot\. It is open from 07:00 to 18:00\. The farmer can carry 24 things there/);
    const card = (name) => page.locator('.market-item').filter({ hasText: name });
    await expect(card('Pumpkin').locator('.market-price')).toHaveText('16💰 each');
    await expect(card('Pumpkin').locator('.market-bazaar')).toHaveText('🧺 20💰');
    await expect(card('Carrot').locator('.market-bazaar')).toHaveText('🧺 18💰');
    await expect(page.locator('.market-item.wished')).toHaveCount(1);
    const button = page.locator('#loadUpBtn');
    await expect(button).toHaveText('🧺 Load up at the storehouse');
    await button.click();
    await expect(page.locator('button[data-tab="farm"]')).toHaveClass(/active/);
    expect((await has(page)).arms).toEqual({}); // she has to get there first
    await expect.poll(async () => Object.keys((await has(page)).arms).length, { timeout: 25_000 }).toBe(3);
    await page.locator('button[data-tab="market"]').click();
    await expect(button).toHaveText('🧺 On the way there: 9🌾 10🍅 5🎃');
    await expect(button).toBeDisabled();
  });

  test('what she has with her is what she sells at a stall, in its opening hours', async ({ page }) => {
    // With every award won already, or some of what comes in is prizes.
    const awards = [...fs.readFileSync('script.js', 'utf8').matchAll(/^    id: '(\w+)', emoji/gm)].map((m) => m[1]);
    await load(page, makeSave({ coins: 0, inventory: GOODS, unlockedAchievements: awards }));
    await stopClock(page, 11);
    // Nothing with her, and all of it at home.
    expect(await atStall(page)).toMatchObject({ what: 'bare' });
    await press(page);
    expect(await coins(page)).toBe(0);
    expect((await page.evaluate(() => window.said)).at(-1)).toContain('it is at home');
    await page.evaluate(() => window.Farm3DBridge.load.take());
    // By 24 things, and at a quarter more: five pumpkins, ten tomatoes, nine sheaves.
    const worth = 5 * 20 + 10 * 16 + 9 * 4;
    expect(await atStall(page)).toMatchObject({ what: 'sell', label: `🧺 Sell it all for ${worth}💰` });
    await press(page);
    expect(await page.evaluate(() => window.Farm3DBridge.getState().inventory)).toMatchObject({ wheat: 21, tomato: 0, pumpkin: 0 });
    expect(await coins(page)).toBe(worth);
    expect(await page.evaluate(() => window.Farm3DScene.armful().crates)).toEqual([]);
    // Where there is nobody behind the stall, it says that. (There is one most days.)
    await page.evaluate(() => window.Farm3DBridge.load.take());
    const empty = await page.evaluate(() => {
      const s = window.Farm3DScene;
      for (const q of s.khoniCentre().stalls.filter((k) => !k.id)) {
        if (s.khoniSpots().some((k) => k.kind === 'sell' && k.by !== null && Math.hypot(k.x - q.seller.x, k.z - q.seller.z) < 0.1)) continue;
        if (s.putHerAt(q.buyer.x, q.buyer.z, q.buyer.yaw) && s.khoniLife().target?.what !== 'talk') return s.khoniLife().target;
      }
      return null;
    });
    if (empty) expect(empty).toMatchObject({ what: 'away', label: '🧺 Nobody at this stall' });
    // And after six in the evening, to nobody.
    await page.evaluate(() => window.Farm3DBridge.load.take());
    await stopClock(page, 19);
    await atStall(page);
    const shut = await page.evaluate(() => { const s = window.Farm3DScene; const q = s.khoniCentre().stalls[6].buyer; s.putHerAt(q.x, q.z, q.yaw); return s.khoniLife().target; });
    expect(shut).toMatchObject({ what: 'shut', label: '🔒 The bazaar opens at 07:00' });
    await press(page);
    expect((await has(page)).arms).toEqual({ wheat: 21 });
  });

  test('the car takes the lot on its roof, and is sold out of only where it is by', async ({ page }) => {
    await load(page, makeSave({ coins: 0, inventory: GOODS }));
    await stopClock(page, 11);
    const [[a, b]] = await plan(page, [-1.6, 2.4]);
    expect(await standAt(page, a, b)).not.toBeNull();
    await press(page);
    expect(await has(page)).toEqual({ arms: {}, car: { wheat: 30, tomato: 10, pumpkin: 5 }, home: {} });
    const roof = await page.evaluate(() => window.Farm3DScene.car().roof);
    expect(new Set(roof)).toEqual(new Set(['pumpkin', 'tomato', 'wheat']));
    // Left in the street outside, it is a long way from the stalls.
    const street = await plan(page, [-4.3, 19], [-14, 19], [4, 19], [12, 19]);
    expect(await page.evaluate((spots) => { const s = window.Farm3DScene; const put = spots.some(([p, q]) => s.putCarAt(p, q, 0)); return put && s.alight(); }, street)).toBe(true);
    expect(await atStall(page)).toMatchObject({ what: 'far' });
    await press(page);
    expect((await page.evaluate(() => window.said)).at(-1)).toContain('too far to carry');
    expect(await coins(page)).toBe(0);
    // Up by the stalls, it is all to be had.
    const by = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const { stop } = s.khoniCentre();
      for (let r = 0; r < 9; r += 1) for (let a = 0; a < 6.2; a += 0.5) if (s.putCarAt(stop.x + Math.sin(a) * r, stop.z + Math.cos(a) * r, 0)) return [s.car().x, s.car().z];
      return null;
    });
    expect(by).not.toBeNull();
    const worth = 30 * 4 + 10 * 16 + 5 * 20;
    expect(await atStall(page, by)).toMatchObject({ what: 'sell', label: `🧺 Sell it all for ${worth}💰` });
    await press(page);
    expect(await coins(page)).toBeGreaterThanOrEqual(worth);
    expect(await has(page)).toEqual({ arms: {}, car: {}, home: {} });
    await frames(page);
    expect(await page.evaluate(() => window.Farm3DScene.car().roof)).toEqual([]);
  });

  test('with something to sell, the map says which way the bazaar is', async ({ page }) => {
    await load(page, makeSave({ inventory: GOODS }));
    await stopClock(page, 11);
    const marks = async () => { await frames(page, 4); return page.evaluate(() => window.Farm3DScene.townMap().marks); };
    expect(await marks()).toEqual([]);
    await page.evaluate(() => window.Farm3DBridge.load.take());
    const [mark, ...more] = await marks();
    expect(more).toEqual([]);
    // It is a stall, and to be stood before.
    const stalls = await page.evaluate(() => window.Farm3DScene.khoniCentre().stalls);
    const [stall] = stalls.filter((s) => Math.hypot(s.seller.x - mark.x, s.seller.z - mark.z) < 0.01);
    expect(stall).toBeTruthy(); expect(Math.hypot(stall.buyer.x - mark.stand.x, stall.buyer.z - mark.stand.z)).toBeLessThan(0.01);
    const stop = await page.evaluate(() => window.Farm3DScene.khoniCentre().stop);
    expect(Math.hypot(mark.x - stop.x, mark.z - stop.z)).toBeLessThan(24);
  });
});

test.describe('Number 7: what it costs', () => {
  test('from far off, what is too thin to see is not drawn, and is not missed', async ({ page }) => {
    // Twelve views, each of them drawn four times over: 12 s here, and 55 on a slow machine.
    test.slow();
    await load(page);
    await stopClock(page, 11);
    const spots = await plan(page, [-22, 18], [-5, 17], [20, 18]);
    const seen = await page.evaluate(async (from) => {
      const s = window.Farm3DScene;
      const read = async (url) => {
        const i = new Image();
        i.src = url;
        await i.decode();
        const c = document.createElement('canvas');
        [c.width, c.height] = [i.width, i.height];
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(i, 0, 0);
        return g.getImageData(0, 0, c.width, c.height).data;
      };
      const out = [];
      for (const [x, z] of from) {
        for (const k of [1, 4, 7, 10]) {
          const [u, v] = [Math.sin((k * Math.PI) / 6), Math.cos((k * Math.PI) / 6)];
          const view = [[x - u * 8.5, 3.6, z - v * 8.5], [x + u * 3, 1.1, z + v * 3]];
          const whole = s.drawCostFrom(...view, 0).triangles;
          const { triangles } = s.drawCostFrom(...view);
          // One straight after the other, so that nobody has moved in between.
          const pictures = [s.khoniPicture(...view, 48, 0), s.khoniPicture(...view, 48)];
          const [a, b] = [await read(pictures[0]), await read(pictures[1])];
          let changed = 0;
          for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 32) changed += 1;
          out.push({ whole, saved: 1 - triangles / whole, changed: changed / (a.length / 4) });
        }
      }
      return out;
    }, spots);
    // A seventh of the triangles, at the dearest of them, for not one point of the picture in four hundred: a wire or a rail here and there, off where the haze begins.
    const dearest = seen.reduce((a, b) => (b.whole > a.whole ? b : a));
    expect(dearest.whole).toBeGreaterThan(90_000);
    expect(dearest.saved).toBeGreaterThan(0.12);
    for (const { changed } of seen) expect(changed).toBeLessThan(0.003); // the most of it at the soldier's gate, of bars, which stands open and is seen from the side thirty metres down the street
  });

  test('every module is asked for by the page itself, and nothing that is not one', async () => {
    const mapped = (from, name) => {
      if (name === 'three') return 'vendor/three.module.js';
      if (name.startsWith('three/addons/')) return `vendor/jsm/${name.slice('three/addons/'.length)}`;
      return path.posix.normalize(path.posix.join(path.posix.dirname(from), name));
    };
    const wanted = ['scene.js'];
    for (const file of wanted) {
      const source = fs.readFileSync(file, 'utf8');
      for (const [, name] of source.matchAll(/^\s*(?:import|export)\b(?:[^;'"]*?from)?\s*['"]([^'"]+)['"]/gm)) {
        const to = mapped(file, name);
        if (!wanted.includes(to)) wanted.push(to);
      }
    }
    expect(wanted.length).toBeGreaterThan(40);
    const page = fs.readFileSync('index.html', 'utf8');
    const asked = [...page.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(([, href]) => href);
    expect(asked.toSorted()).toEqual(wanted.toSorted());
    // The scripts that work the buttons first, which is all the plain ones there are.
    const plain = [...page.matchAll(/<script src="([^"]+)"><\/script>/g)].map(([, src]) => src);
    const first = [...page.matchAll(/<link rel="preload" as="script" href="([^"]+)">/g)].map(([, href]) => href);
    expect(first).toEqual(plain);
    expect(plain).toContain('script.js');
    expect(page.lastIndexOf('as="script"')).toBeLessThan(page.indexOf('rel="modulepreload"'));
    // After the import map, or a browser takes no notice of the map.
    expect(page.indexOf('type="importmap"')).toBeLessThan(page.indexOf('rel="modulepreload"'));
  });

  test('the first picture does not wait for the country, which is there as soon as it is wanted', async ({ page }) => {
    await page.addInitScript(([k, v]) => {
      localStorage.setItem(k, JSON.stringify(v));
      const t = setInterval(() => {
        const s = window.Farm3DScene;
        if (!s?.drawCost().calls) return;
        clearInterval(t);
        window.atFirst = { cityHall: s.civicClock() !== null, still: s.heldBack() };
        // The first time, driven out of town that very instant.
        if (sessionStorage.getItem('been')) return;
        sessionStorage.setItem('been', '1');
        s.travel('farm');
        window.driven = s.streetscape().then(() => s.civicClock() && s.shopWindows().length);
      }, 1);
    }, [SAVE_KEY, makeSave()]);
    await page.goto('/');
    await page.waitForFunction(() => window.atFirst);
    // She finds it built.
    expect(await page.evaluate(() => window.driven)).toBe(6); // with a room behind every window
    expect(await page.evaluate(() => window.atFirst)).toEqual({ cityHall: false, still: 12 });
    await page.reload();
    await page.waitForFunction(() => window.atFirst);
    // And left where she is, it comes by itself.
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    expect(await page.evaluate(() => window.Farm3DScene.civicClock())).not.toBeNull();
    expect(await page.evaluate(() => window.Farm3DScene.shopWindows().length)).toBe(6);
    // With everybody in the street outside, who were not in that picture either.
    expect(await page.evaluate(() => window.Farm3DScene.heldBack())).toBe(0);
    await page.evaluate(() => { const s = window.Farm3DScene; s.putHerAt(...s.nino7At(-6.2, 18)); s.khoniPeopleRun(30); });
    await frames(page, 4);
    const folk = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const { x, z } = s.farmerAt();
      const drawn = () => [0, 1, 2, 3, 4, 5].map((k) => s.drawCostFrom([x, 4, z], [x + Math.sin(k) * 9, 1, z + Math.cos(k) * 9]).triangles);
      const all = drawn();
      s.khoniFolkOut(true);
      const without = drawn();
      s.khoniFolkOut(false);
      return Math.max(...all.map((n, k) => n - without[k]));
    });
    expect(folk).toBeGreaterThan(200);
    const units = await page.evaluate(() => window.Farm3DScene.highStreet().then((r) => r.units.length));
    expect(units).toBeGreaterThan(5);
  });
});
