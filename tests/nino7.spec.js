import { test, expect } from '@playwright/test';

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
  clockAsked: true,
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
  for (let i = 0; performance.now() - t0 < 6000; i += 1) {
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
      for (let z = 12.9; z < 18; z += 0.3) for (const x of [-7.2, -6.2, -5.2]) { const h = s.khoniHit(...s.nino7At(x, z)); if (h) hits.push([x, z, h.id]); }
      return hits;
    });
    expect(way).toEqual([]);
    // And it is on the map of the town, by its number.
    await page.evaluate(() => {
      window.lettered = [];
      const write = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (t, ...at) { window.lettered.push(t); return write.call(this, t, ...at); };
      window.Farm3DScene.board();
      window.Farm3DScene.travel('khoni');
    });
    await page.locator('#townMap').focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => window.lettered)).toContain('No. 7');
  });

  test('the narrow gate opens for somebody on foot and shuts behind them; the wide one is not for them', async ({ page }) => {
    test.slow(); // half a minute of it on CI, and more if she has to be waited for
    await atNumberSeven(page, -8.6, 18.5);
    expect(await open(page, 'narrow')).toBe(0);
    const [[ax, az], [bx, bz], [cx, cz]] = await plan(page, [-8.6, 13.6], [-8.6, 10.8], [-6.2, 8.6]);
    expect((await walkTo(page, ax, az)).left).toBeLessThan(0.4);
    await expect.poll(() => open(page, 'narrow')).toBeGreaterThan(0.9);
    expect(await open(page, 'wide')).toBe(0);
    expect((await walkTo(page, bx, bz)).left).toBeLessThan(0.4);
    expect((await walkTo(page, cx, cz)).left).toBeLessThan(0.4);
    await expect.poll(() => open(page, 'narrow')).toBe(0);
    // Out again by the wide one: it is shut, and stays shut.
    const [[dx, dz], [ex, ez]] = await plan(page, [-6.2, 10.5], [-6.2, 15]);
    await walkTo(page, dx, dz);
    const p = await onPlan(page, await walkTo(page, ex, ez));
    expect(p.z).toBeLessThan(12.1);
    expect(await open(page, 'wide')).toBe(0);
  });

  test('the wide gate opens for the car, stays open while it is in the way, and shuts behind it', async ({ page }) => {
    await load(page);
    await page.evaluate(() => { window.Farm3DScene.board(); window.Farm3DScene.travel('khoni'); });
    const [[x, z], [u, v], [k, l]] = await plan(page, [-6.2, 19], [-6.2, 12.6], [-6.2, 7.8]);
    const heading = Math.atan2(u - x, v - z);
    await page.evaluate(([a, b, h]) => window.Farm3DScene.putCarAt(a, b, h), [x, z, heading]);
    await expect.poll(() => open(page, 'wide')).toBeGreaterThan(0.95);
    expect(await open(page, 'narrow')).toBe(0);
    // Got out of in the gateway, the gate does not shut on it.
    await page.evaluate(([a, b, h]) => { window.Farm3DScene.putCarAt(a, b, h); window.Farm3DScene.alight(); }, [u, v, heading]);
    await page.waitForTimeout(1500);
    expect(await open(page, 'wide')).toBeGreaterThan(0.95);
    // Driven in off the road, and left on the drive.
    await page.evaluate(([a, b, h]) => { window.Farm3DScene.board(); window.Farm3DScene.putCarAt(a, b, h); }, [x, z, heading]);
    const r = await driveAlong(page, [[u, v], [k, l]], null, 15_000);
    expect(r.there).toBe(true);
    expect((await onPlan(page, r.next)).z).toBeLessThan(12);
    // How far up the drive that was is a matter of its brakes. Parked:
    await page.evaluate(([a, b, h]) => { window.Farm3DScene.putCarAt(a, b, h); window.Farm3DScene.alight(); }, [k, l, heading]);
    await expect.poll(() => open(page, 'wide'), { timeout: 10_000 }).toBe(0);
  });

  test('she can walk all round the house, and through no wall, fence or tree of it', async ({ page }) => {
    test.slow();
    await atNumberSeven(page, -2, 11);
    // Behind it there is just room to go between it and the stable.
    const round = await plan(page, [1.6, 7.6], [1.6, -2], [-4.4, -2], [-10.6, -2], [-10.6, 3.6]);
    for (const [i, [x, z]] of round.entries()) expect((await walkTo(page, x, z)).left, `leg ${i}`).toBeLessThan(0.4);
    // The house itself; then the stone wall; then the wire at the back.
    const [[hx, hz], [ix, iz], [wx, wz], [ox, oz], [fx, fz], [bx, bz]] = await plan(page, [-10.4, 1.4], [-4.4, 1.4], [0.2, 12.4], [0.2, 16], [4, -12], [4, -17]);
    for (const [from, to, axis, side] of [[[hx, hz], [ix, iz], 'x', -8.8], [[wx, wz], [ox, oz], 'z', 13.7], [[fx, fz], [bx, bz], 'z', -14]]) {
      expect(await standAt(page, ...from)).not.toBeNull();
      const p = await onPlan(page, await walkTo(page, ...to));
      expect(Math.abs(p[axis])).toBeLessThan(Math.abs(side) + (axis === 'x' ? 0.8 : 0));
      if (axis === 'x') expect(p.x).toBeLessThan(-8.8);
    }
  });

  test('from the street it is the place in the photograph', async ({ page }) => {
    await atNumberSeven(page, 4, 18);
    await stopClock(page, 12);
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
    expect(seen.green.share).toBeGreaterThan(0.15);
    expect(seen.green.top).toBeLessThan(0.1);
  });

  test('and it does not cost more to stand at than the rest of the town', async ({ page }) => {
    await atNumberSeven(page, -5, 17);
    for (const [name, x, z] of [['the gate', -5, 17], ['the house', 1, 9], ['up the road', 20, 18], ['down the road', -22, 18]]) {
      const [[a, b]] = await plan(page, [x, z]);
      const worst = await page.evaluate(([px, pz]) => {
        const s = window.Farm3DScene;
        const most = { calls: 0, triangles: 0 };
        for (let k = 0; k < 12; k += 1) {
          const [u, v] = [Math.sin((k * Math.PI) / 6), Math.cos((k * Math.PI) / 6)];
          const c = s.drawCostFrom([px - u * 8.5, 3.6, pz - v * 8.5], [px + u * 3, 1.1, pz + v * 3]);
          most.calls = Math.max(most.calls, c.calls);
          most.triangles = Math.max(most.triangles, c.triangles);
        }
        return most;
      }, [a, b]);
      expect(worst.calls, name).toBeLessThan(130);
      expect(worst.triangles, name).toBeLessThan(92_000);
    }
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
      return { place: s.place(), home: s.atHome(), yard: s.yardAt(), wheel: s.atWheel(), car: s.car(), house: s.nino7().house, barn: s.barn(), stable: s.stable(), beasts: s.penAnimals(), stock: s.barnStock(), state: JSON.parse(JSON.stringify(s && window.Farm3DBridge.getState())) };
    });
    expect([r.place, r.home, r.wheel]).toEqual(['khoni', true, false]);
    // Beside the beds, behind the house.
    expect(Math.abs(r.yard.x)).toBeLessThan(3);
    expect(Math.abs(r.yard.z)).toBeLessThan(3.4);
    expect((await onPlan(page, await page.evaluate(() => window.Farm3DScene.farmerAt()))).z).toBeLessThan(-2);
    // The car is in front of it, on the drive.
    const car = await onPlan(page, r.car);
    expect(car.z).toBeGreaterThan(5);
    expect(car.z).toBeLessThan(12);
    expect(car.x).toBeLessThan(-4.5);
    // And not a carrot of it has been lost on the way.
    for (const key of ['barn', 'unlockedPlots', 'nextAnimalId', 'inventory']) expect(r.state[key], key).toEqual(had[key]);
    expect(r.state.cows.map((c) => c.id)).toEqual([1, 2]);
    expect(r.state.plots.filter((p) => p.crop === 'corn')).toHaveLength(5);
    expect([r.barn.walls, r.stable.walls]).toEqual([5, 3]);
    await expect.poll(() => page.evaluate(() => Object.values(window.Farm3DScene.penAnimals()).flat().filter((a) => a.indoors).length)).toBe(4);
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.barnStock())).toBeGreaterThan(3);
  });

  test('the beds, the stable and the barn are inside the wall, and clear of the house and each other', async ({ page }) => {
    await load(page);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const n = s.nino7();
      const walls = s.yardWalls();
      const box = (id) => walls.filter((w) => w.id === id).reduce((a, w) => ({ minX: Math.min(a.minX, w.minX), maxX: Math.max(a.maxX, w.maxX), minZ: Math.min(a.minZ, w.minZ), maxZ: Math.max(a.maxZ, w.maxZ) }), { minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 });
      const plots = Array.from({ length: 16 }, (_, i) => s.plotAt(i));
      const beds = { minX: Math.min(...plots.map((p) => p.x)) - 0.5, maxX: Math.max(...plots.map((p) => p.x)) + 0.5, minZ: Math.min(...plots.map((p) => p.z)) - 0.5, maxZ: Math.max(...plots.map((p) => p.z)) + 0.5 };
      const parts = { beds, stable: box('stable'), barn: box('barn') };
      const out = [];
      const solidsHit = [];
      for (const [name, b] of Object.entries(parts)) {
        for (const x of [b.minX, b.maxX]) for (const z of [b.minZ, b.maxZ]) if (!s.inNino7(...s.yardPoint(x, z))) out.push(name);
        // What the town has standing in it, other than itself: the house, a tree, a fence.
        for (let x = b.minX; x <= b.maxX; x += 0.3) for (let z = b.minZ; z <= b.maxZ; z += 0.3) {
          const h = s.khoniHit(...s.yardPoint(x, z), 0.05);
          if (h && h.id !== name) solidsHit.push([name, h.id, +x.toFixed(1), +z.toFixed(1)]);
        }
      }
      const apart = parts.stable.maxX < beds.minX - 1 && parts.barn.minX > beds.maxX + 1;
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
    for (const a of v.off) expect(a).toBeLessThan(0.42);
    expect(Math.min(...v.nearer)).toBeLessThan(v.her);
  });

  test('the car is loaded at home, and keeps its load anywhere else', async ({ page }) => {
    await load(page, makeSave({ inventory: { wheat: 3, corn: 2, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 } }));
    const cargo = () => page.evaluate(() => window.Farm3DScene.car().cargo);
    // On foot beside it, the button offers to load it.
    const [[a, b]] = await plan(page, [-4, 8.2]);
    expect(await standAt(page, a, b)).not.toBeNull();
    await expect(page.locator('#actionPrompt')).toHaveText(/Load up/);
    await page.locator('#actionPrompt').click();
    expect(await cargo()).toBe(2);
    // Out in the street, with something more come into the barn meanwhile.
    const [[x, z], [k, l]] = await plan(page, [-6.2, 19], [-6.2, 7.8]);
    await page.evaluate(([p, q]) => { const s = window.Farm3DScene; s.putCarAt(p, q, 0); s.alight(); window.Farm3DBridge.getState().inventory.egg = 5; s.board(); }, [x, z]);
    expect(await cargo()).toBe(2);
    await page.evaluate(([p, q]) => { const s = window.Farm3DScene; s.putCarAt(p, q, 0); s.alight(); s.board(); }, [k, l]);
    expect(await cargo()).toBe(3);
  });

  test('asked from in front of the house, or from beside it, she goes round it to the beds', async ({ page }) => {
    test.slow();
    await load(page, makeSave({ coins: 500, selectedSeed: 'wheat', unlockedPlots: 16, farmer: 'female' }));
    for (const [i, [x, z]] of [[-6.2, 9], [2, 4.5], [-12.4, 1]].entries()) {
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
      return { place: s.place(), ids: boxes.filter(there).map((b) => b.id), signs: Object.values(s.signPlaces()).map((p) => p.label), walls: boxes.filter((b) => ['barn', 'stable'].includes(b.id)).length };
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
