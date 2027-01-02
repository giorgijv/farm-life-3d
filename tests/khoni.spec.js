import { test, expect } from '@playwright/test';
import fs from 'node:fs';

/* Khoni: the town at the end of the road east (khonimap.js, khoni.js,
   townmap.js, blocks.js). It has a scene of its own, so it has a file of its
   own. Everything here is asked of the running game, through Farm3DScene. */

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

const readSave = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE_KEY);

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

/** And in Khoni, at the wheel, without the drive. */
async function arrive(page, save) {
  await load(page, save);
  await page.evaluate(() => { window.Farm3DScene.board(); window.Farm3DScene.travel('khoni'); });
  expect(await page.evaluate(() => window.Farm3DScene.place())).toBe('khoni');
  await frames(page);
}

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
    /* On to the next when she is at one, or has gone by it: on a machine that
       draws three pictures a second a car is four metres on in each, and it
       would go back for it. */
    const past = ([ax, az], [bx, bz]) => (c.x - ax) * (bx - ax) + (c.z - az) * (bz - az) > 0;
    while (i < path.length - 1 && (Math.hypot(path[i][0] - c.x, path[i][1] - c.z) < 4 || past(path[i], path[i + 1]))) i += 1;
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

test.describe('Khoni: the map', () => {
  test('is the town on the map: its size, its streets, and what they are called', async ({ page }) => {
    await load(page);
    const s = await page.evaluate(() => window.Farm3DScene.khoniStreets());
    const streets = s.edges.filter((e) => !e.beyond);

    // 1080 by 1930 pixels of map, at 0.928 of a metre each (docs/STREETS_PLAN.md), and half of that.
    expect(s.core.maxX - s.core.minX).toBeCloseTo(501.1, 1);
    expect(s.core.maxZ - s.core.minZ).toBeCloseTo(895.5, 1);
    // And on the side the bus station is on, a piece of the second one (station.spec.js).
    expect(s.bounds).toEqual({ ...s.core, minX: s.west.minX });
    expect(s.core.minX - s.bounds.minX).toBeCloseTo(116, 0);
    const length = (cls) => streets.filter((e) => !e.west && (!cls || e.cls === cls)).reduce((a, e) => a + e.length, 0);
    expect(length()).toBeGreaterThan(6900);
    expect(length()).toBeLessThan(7300);
    expect(length('main')).toBeGreaterThan(650);

    const names = await page.evaluate(() => {
      const t = window.Farm3DScene;
      const mid = (name) => {
        const e = t.khoniStreets().edges.filter((k) => k.name === name && !k.beyond)
          .reduce((a, b) => (b.length > a.length ? b : a));
        return e.pts[Math.floor(e.pts.length / 2)];
      };
      return ['main', 'japaridze', 'nino', 'gogebashvili', 'tamar.1'].map((n) => t.khoniPlaceName(...mid(n)));
    });
    expect(names.map((n) => n.ka)).toEqual(['სოლომონ მეორის ქუჩა', 'ალ. ჯაფარიძის ქუჩა', 'წმ. ნინოს ქუჩა', 'ი. გოგებაშვილის ქუჩა', 'თამარ მეფის I ჩიხი']);
    expect(names.map((n) => n.en)).toEqual(['Solomon Meori Street', 'Al. Japaridze Street', 'St. Nino Street', 'I. Gogebashvili Street', 'Tamar Mepe 1st Dead End']);
  });

  test('is one network: every street can be driven to from the road in', async ({ page }) => {
    await load(page);
    const { nodes, edges, exits } = await page.evaluate(() => window.Farm3DScene.khoniStreets());
    const at = Object.fromEntries(nodes.map((n) => [n.id, n]));
    const seen = new Set([exits[0].id]);
    const next = [exits[0].id];
    while (next.length) {
      const id = next.pop();
      for (const e of edges.filter((k) => k.a === id || k.b === id)) {
        const other = e.a === id ? e.b : e.a;
        if (!seen.has(other)) { seen.add(other); next.push(other); }
      }
    }
    expect(nodes.filter((n) => !seen.has(n.id)).map((n) => n.id)).toEqual([]);

    /* And drawn as one: every street ends where its junction is, and no two
       cross anywhere there is not one. */
    for (const e of edges) {
      const [a, b] = [e.pts[0], e.pts[e.pts.length - 1]];
      expect(Math.hypot(a[0] - at[e.a].x, a[1] - at[e.a].z), `${e.id} starts off its junction`).toBeLessThan(0.01);
      expect(Math.hypot(b[0] - at[e.b].x, b[1] - at[e.b].z), `${e.id} ends off its junction`).toBeLessThan(0.01);
    }
    const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const legs = edges.filter((e) => !e.beyond)
      .flatMap((e) => e.pts.slice(1).map((q, i) => ({ e, p: e.pts[i], q })));
    const crossings = [];
    for (let i = 0; i < legs.length; i += 1) {
      for (let j = i + 1; j < legs.length; j += 1) {
        const [m, n] = [legs[i], legs[j]];
        if (m.e === n.e) continue;
        if (side(m.p, m.q, n.p) * side(m.p, m.q, n.q) >= 0 || side(n.p, n.q, m.p) * side(n.p, n.q, m.q) >= 0) continue;
        const shared = [m.e.a, m.e.b].filter((k) => k === n.e.a || k === n.e.b);
        if (shared.some((k) => Math.hypot(at[k].x - m.p[0], at[k].z - m.p[1]) < 5)) continue;
        crossings.push(`${m.e.id} x ${n.e.id}`);
      }
    }
    expect(crossings).toEqual([]);
  });

  test('nothing solid stands in any street', async ({ page }) => {
    await arrive(page);
    /* The car's own answer, down the middle of every street and a car's
       width to either side where the street is wide enough for two. */
    const stopped = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const out = [];
      const { parkedAt } = s.khoniTraffic();
      s.khoniTrafficOut(true); // the streets, and not what is driving down them
      for (const e of s.khoniStreets().edges.filter((k) => !k.beyond)) {
        e.pts.forEach(([x, z], i) => {
          const [px, pz] = e.pts[Math.max(0, i - 1)];
          const [qx, qz] = e.pts[Math.min(e.pts.length - 1, i + 1)];
          const l = Math.hypot(qx - px, qz - pz);
          // The middle, each lane where there are two, and as near each edge as it goes.
          const lane = Math.min(e.half / 2, e.half - 1.2);
          for (const off of [0, lane, -lane, e.half - 1.2, 1.2 - e.half]) {
            const cx = x - ((qz - pz) / l) * off;
            const cz = z + ((qx - px) / l) * off;
            if (s.khoniPast(cx, cz) > 0) continue;
            // A car parked at the edge is nearer than that, a van being near five metres long; none is in either lane.
            if (Math.abs(off) > lane && parkedAt.some((p) => Math.hypot(p.x - cx, p.z - cz) < 3.7)) continue;
            if (s.carBlockedAt(cx, cz)) out.push(`${e.id} at ${cx.toFixed(1)}, ${cz.toFixed(1)}`);
          }
        });
      }
      s.khoniTrafficOut(false);
      return out;
    });
    expect(stopped).toEqual([]);
  });
});

test.describe('Khoni: the road there', () => {
  test('driving out east past the turning brings her into Khoni, and back up the highway takes her out again', async ({ page }) => {
    test.slow();
    await load(page, makeSave({ inventory: { wheat: 3, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 } }));
    await page.evaluate(() => window.Farm3DScene.board());
    const loaded = await page.evaluate(() => window.Farm3DScene.car().cargo);
    expect(loaded).toBe(1);
    // Out of town with it first, and then back in the way anybody arrives.
    await page.evaluate(() => window.Farm3DScene.travel('country'));

    const road = await page.evaluate(() => window.Farm3DScene.roadNetwork().find((r) => r.id === 'khoni').pts);
    // It branches off the market road, and does not end short of the edge.
    const edge = await page.evaluate(() => window.Farm3DScene.worldEdge());
    expect(road[road.length - 1][0]).toBeGreaterThan(edge - 1);
    await page.evaluate(([x, z]) => window.Farm3DScene.putCarAt(x, z, Math.PI / 2), road[40]);
    const last = road[road.length - 1];
    const out = await driveAlong(page, [...road.filter((_, i) => i % 20 === 0 && i > 40), [last[0] + 6, last[1]]], 'khoni');
    expect(out.place).toBe('khoni');

    /* Put down at the top of the highway, on the right-hand side of it, which
       is the side Georgia drives on, and heading into town. */
    const gate = await page.evaluate(() => window.Farm3DScene.khoniGate());
    const s = await page.evaluate(() => window.Farm3DScene.khoniStreets());
    const highway = s.edges.find((e) => e.a === s.exits[0].id && !e.beyond);
    const k = highway.pts.reduce((b, p, i) => (Math.hypot(p[0] - gate.x, p[1] - gate.z)
      < Math.hypot(highway.pts[b][0] - gate.x, highway.pts[b][1] - gate.z) ? i : b), 0);
    const [ax, az] = highway.pts[k];
    const [bx, bz] = highway.pts[k + 1];
    const l = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / l, (bz - az) / l];
    const right = (gate.x - ax) * -dz + (gate.z - az) * dx;
    expect(right).toBeGreaterThan(1);
    expect(right).toBeLessThan(highway.half - 1);
    expect(Math.sin(gate.heading) * dx + Math.cos(gate.heading) * dz).toBeGreaterThan(0.95);
    // The load is still in the back.
    expect(await page.evaluate(() => window.Farm3DScene.car().cargo)).toBe(loaded);
    /* And the time the town took to build was not time the car was moving:
       one frame credited with it would be a car thrown down the road. */
    expect(Math.hypot(out.next.x - gate.x, out.next.z - gate.z)).toBeLessThan(1.5 + 12 * out.after);

    const x = s.exits[0];
    await page.evaluate(([px, pz, h]) => window.Farm3DScene.putCarAt(px, pz, h),
      [highway.pts[14][0], highway.pts[14][1], Math.atan2(-dx, -dz)]);
    // With the road to herself: down the middle of it, one car coming in and one going out would have her stuck between them.
    await page.evaluate(() => window.Farm3DScene.khoniTrafficOut(true));
    const home = await driveAlong(page,
      [...highway.pts.slice(0, 13).reverse(), [x.x + x.dx * 6, x.z + x.dz * 6]], 'country');
    expect(home.place).toBe('country');
    // As she came out, and not wherever she had rolled to by the time anybody asked.
    const h = await page.evaluate((car) => ({ car, on: window.Farm3DScene.onRoute('khoni', car.x, car.z) }), home.car);
    expect(h.on.distance).toBeLessThan(2.5);
    expect(h.on.along).toBeGreaterThan(0.3);
    // Facing west, along the road to everywhere else, and not the way she just came.
    expect(Math.sin(h.car.heading)).toBeLessThan(-0.7);
  });

  test('a place on the farm is not in reach from the same spot in Khoni', async ({ page }) => {
    await arrive(page, makeSave({
      coins: 9000, inventory: { wheat: 5, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
    }));
    /* The two places have their own coordinates and the numbers overlap: the
       market square, the villa and a ripe plot all have a spot in Khoni with
       the same numbers. None of them is there. */
    const got = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const wait = () => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))); });
      // As near to it as there is room for a car: Khoni has houses of its own.
      const near = ({ x, z }) => {
        for (let r = 0; r < 3; r += 0.5) {
          for (let t = 0; t < 6.2; t += 0.5) if (s.putCarAt(x + Math.sin(t) * r, z + Math.cos(t) * r, 0)) return true;
        }
        return false;
      };
      await wait();
      window.said.length = 0; // what was said getting in, and on the way
      const put = [near(s.market())];
      await wait();
      put.push(near(s.dreamSites().villa));
      await wait();
      return { put, reach: s.reachable(), said: window.said };
    });
    expect(got.put).toEqual([true, true]);
    expect(got.said.join(' ')).not.toMatch(/market|Sold/);
    expect(got.reach).toEqual({ type: 'park', distance: 0 });
    const save = await readSave(page);
    expect(save.inventory.wheat).toBe(5);
    expect(save.seenHomes?.villa).toBeFalsy();
  });

  test('nor is a plot, on foot', async ({ page }) => {
    await load(page, makeSave({ coins: 500, selectedSeed: 'wheat' }));
    const reach = () => page.evaluate(() => window.Farm3DScene.reachable()?.type ?? null);
    const spots = await page.evaluate(() => Array.from({ length: 8 }, (_, i) => window.Farm3DScene.plotAt(i)));
    await page.evaluate(() => window.Farm3DScene.travel('khoni'));
    // The first plot whose spot in Khoni is one she can stand on.
    let on = null;
    for (const p of spots) if (!on && await page.evaluate(([x, z]) => window.Farm3DScene.putHerAt(x, z), [p.x, p.z])) on = p;
    expect(on).not.toBeNull();
    await frames(page);
    expect(await reach()).toBeNull();
    // It is only the place that is different: the plot does want sowing.
    expect(await page.evaluate(() => window.Farm3DBridge.plotIntent(0))).not.toBeNull();
  });

  test('a road out of town stops the car at the edge, and she is told why', async ({ page }) => {
    await arrive(page);
    const s = await page.evaluate(() => window.Farm3DScene.khoniStreets());
    const x = s.exits.find((e) => e.id === 'mE');
    // The road goes on, to be seen going on; the car does not.
    expect(s.edges.some((e) => e.beyond && e.a === 'mE' && e.length > 100)).toBe(true);
    await page.evaluate(([px, pz, h]) => window.Farm3DScene.putCarAt(px, pz, h),
      [x.x - x.dx * 14, x.z - x.dz * 14, Math.atan2(x.dx, x.dz)]);
    const r = await driveAlong(page, [[x.x + x.dx * 12, x.z + x.dz * 12]], null, 6000);
    expect(r.top).toBeGreaterThan(4);
    expect(r.place).toBe('khoni');
    expect(r.car.x).toBeLessThanOrEqual(s.bounds.maxX);
    expect(r.car.x).toBeGreaterThan(s.bounds.maxX - 3);
    expect((await page.evaluate(() => window.said)).filter((t) => /edge of Khoni/.test(t)).length).toBe(1);
  });
});

test.describe('Khoni: the road there, slowly', () => {
  test('a machine that draws three pictures a second is taken in and out of town all the same', async ({ page }) => {
    test.slow();
    await load(page);
    await page.evaluate(() => { window.Farm3DScene.board(); window.Farm3DScene.travel('country'); });
    /* The car is at the edge of the map, and stopped by it, within a picture;
       and there the road has to take her on. */
    const slowly = (x, z, heading) => page.evaluate(([px, pz, h]) => new Promise((done) => {
      const s = window.Farm3DScene;
      const from = s.place();
      s.khoniTrafficOut(true);
      s.putCarAt(px, pz, h);
      let n = 0;
      const tick = () => {
        s.drive(0, -1);
        const until = performance.now() + 330;
        while (performance.now() < until); // nothing else gets done
        n += 1;
        if (s.place() !== from || n > 14) { s.drive(0, 0); done({ place: s.place(), n }); } else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }), [x, z, heading]);
    const road = await page.evaluate(() => window.Farm3DScene.roadNetwork().find((r) => r.id === 'khoni').pts);
    const [[ax, az], [bx, bz]] = [road[road.length - 30], road[road.length - 1]];
    expect((await slowly(ax, az, Math.atan2(bx - ax, bz - az))).place).toBe('khoni');
    const s = await page.evaluate(() => window.Farm3DScene.khoniStreets());
    const highway = s.edges.find((e) => e.a === s.exits[0].id && !e.beyond).pts;
    const [[cx, cz], [dx, dz]] = [highway[5], highway[0]];
    expect((await slowly(cx, cz, Math.atan2(dx - cx, dz - cz))).place).toBe('country');
    // But stood there with her foot off it, she is let stand.
    await page.evaluate(([x, z, h]) => { window.Farm3DScene.drive(0, 0); window.Farm3DScene.putCarAt(x, z, h); }, [bx - 0.5, bz, Math.atan2(bx - ax, bz - az)]);
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => window.Farm3DScene.place())).toBe('country');
  });
});

test.describe('Khoni: on foot', () => {
  test('she gets out, walks, goes round the car and gets back in', async ({ page }) => {
    await arrive(page);
    await page.locator('#actionPrompt').click();
    const before = await page.evaluate(() => ({ her: window.Farm3DScene.farmerAt(), car: window.Farm3DScene.car() }));
    expect(Math.hypot(before.her.x - before.car.x, before.her.z - before.car.z)).toBeLessThan(2.2);

    /* Held against the car for a second and a half: she ends up against it,
       or past it, and never in it. */
    const nearest = await page.evaluate(() => new Promise((done) => {
      const s = window.Farm3DScene;
      const t0 = performance.now();
      let least = Infinity;
      const tick = () => {
        const a = s.farmerAt();
        const c = s.car();
        // Into the car's own frame: how far inside its body she is, if at all.
        const dx = a.x - c.x;
        const dz = a.z - c.z;
        const lx = Math.abs(dx * Math.cos(c.heading) - dz * Math.sin(c.heading));
        const lz = Math.abs(dx * Math.sin(c.heading) + dz * Math.cos(c.heading));
        least = Math.min(least, Math.max(lx - 0.75, lz - 1.28));
        const yaw = s.cameraYaw();
        const d = Math.hypot(dx, dz) || 1;
        const [wx, wz] = [-dx / d, -dz / d];
        s.drive(wx * Math.cos(yaw) - wz * Math.sin(yaw), wx * Math.sin(yaw) + wz * Math.cos(yaw));
        if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
        else { s.drive(0, 0); done(least); }
      };
      requestAnimationFrame(tick);
    }));
    expect(nearest).toBeGreaterThan(0.1);

    await frames(page);
    await expect(page.locator('#actionPrompt')).toHaveText(/Take the car out/);
    await page.locator('#actionPrompt').click();
    await frames(page);
    expect((await page.evaluate(() => window.Farm3DScene.reachable()))?.type).toBe('park');
  });

  test('the edge of town is as far as she can walk', async ({ page }) => {
    await arrive(page);
    await page.evaluate(() => window.Farm3DScene.alight());
    const { bounds } = await page.evaluate(() => window.Farm3DScene.khoniStreets());
    // Right up to it, and pushed at it.
    const r = await page.evaluate((b) => new Promise((done) => {
      const s = window.Farm3DScene;
      // Wherever along it there is nobody's garden in the way.
      const free = (z) => [1, 0.75, 0.5, 0.25, 0].every((d) => !s.khoniHit(b.maxX - d, z));
      const z = Array.from({ length: 80 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2)).find(free);
      const put = z !== undefined && s.putHerAt(b.maxX - 1, z);
      const t0 = performance.now();
      const tick = () => {
        const yaw = s.cameraYaw();
        s.drive(Math.cos(yaw), Math.sin(yaw)); // east, whatever the camera
        if (performance.now() - t0 < 2500) requestAnimationFrame(tick);
        else { s.drive(0, 0); done({ put, at: s.farmerAt() }); }
      };
      requestAnimationFrame(tick);
    }), bounds);
    expect(r.put).toBe(true);
    expect(r.at.x).toBeCloseTo(bounds.maxX, 3);
  });

  test('a job for the yard, asked for from the edge of town, waits until she is home', async ({ page }) => {
    await load(page, makeSave({ coins: 500, selectedSeed: 'wheat' }));
    await page.evaluate(() => { window.Farm3DScene.board(); window.Farm3DScene.travel('khoni'); window.Farm3DScene.alight(); });
    const at = await page.evaluate(() => window.Farm3DScene.farmerAt());
    await page.locator('#plotsGrid .plot').first().evaluate((el) => el.click());
    await page.waitForTimeout(600);
    const now = await page.evaluate(() => ({ at: window.Farm3DScene.farmerAt(), jobs: window.Farm3DScene.pendingActions() }));
    expect(now.jobs).toBe(1);
    expect(Math.hypot(now.at.x - at.x, now.at.z - at.z)).toBeLessThan(0.01);
    await expect(page.locator('#toast')).toHaveText('📝 Noted, for when you are home.');
    // In at the gate of number 7, and she goes and does it.
    await page.evaluate(() => { const s = window.Farm3DScene; s.putHerAt(...s.nino7At(-6.7, 11)); });
    await expect.poll(async () => (await readSave(page)).plots[0].crop, { timeout: 25_000 }).toBe('wheat');
  });
});

test.describe('Khoni: the picture', () => {
  test('the country is not drawn while she is here, and costs nothing', async ({ page }) => {
    await arrive(page);
    await frames(page, 8);
    const cost = await page.evaluate(() => window.Farm3DScene.drawCost());
    expect(cost.calls).toBeGreaterThan(5);
    expect(cost.calls).toBeLessThan(120);
    // And driving out of town, it is the country and not this.
    await page.evaluate(() => window.Farm3DScene.travel('farm'));
    await frames(page, 8);
    const farm = await page.evaluate(() => ({ cost: window.Farm3DScene.drawCost(), place: window.Farm3DScene.place() }));
    expect(farm.place).toBe('country');
    expect(farm.cost.calls).toBeGreaterThan(20);
  });

  for (const [when, hour] of [['noon', 12], ['sunset', 19.1], ['dusk', 19.6], ['midnight', 0]]) {
    test(`the ground meets the sky without a stripe along it, at ${when}`, async ({ page }) => {
      await arrive(page);
      await stopClock(page, hour);
      await frames(page, 6);
      /* Level ground a long way out, against the haze it fades into and the
         foot of the hills it runs up to: read down one column of a picture
         taken across the fields, the biggest step within three rows, from
         just under the hills' tops to just this side of the haze. */
      const { step, off } = await page.evaluate(async () => {
        const s = window.Farm3DScene;
        /* From the western edge of town, wherever along it no tree stands in
           the part of the picture that is read. Below the corner with the bus
           station in it, where three roads go out across those fields. */
        const west = s.khoniStreets().core.minX - 8;
        let from = null;
        for (let z = -50; z <= 150 && from === null; z += 5) {
          let open = true;
          for (const a of [0.05, 0.08, 0.11, 0.14]) {
            for (let d = 1; d < 80 && open; d += 1) open = !s.khoniHit(west - d, z + 0.02 * d + a * d, 1.8);
          }
          if (open) from = z;
        }
        if (from === null) return { step: null, off: null };
        const url = s.khoniPicture([west, 4, from], [west - 100, 3, from + 2], 20);
        const im = new Image();
        im.src = url;
        await im.decode();
        const c = document.createElement('canvas');
        c.width = im.width;
        c.height = im.height;
        const ctx = c.getContext('2d');
        ctx.drawImage(im, 0, 0);
        const row = (y) => {
          const d = ctx.getImageData(Math.round(im.width * 0.3), Math.round(y), 40, 1).data;
          const sum = [0, 0, 0];
          for (let i = 0; i < 40; i += 1) for (let k = 0; k < 3; k += 1) sum[k] += d[i * 4 + k] / 40;
          return sum;
        };
        const rows = [];
        for (let y = Math.round(im.height * 0.555); y < im.height * 0.66; y += 1) rows.push(row(y));
        let worst = 0;
        for (let i = 3; i < rows.length; i += 1) {
          worst = Math.max(worst, Math.max(...[0, 1, 2].map((k) => Math.abs(rows[i][k] - rows[i - 3][k]))));
        }
        /* And the haze itself, on the line where the ground has gone, against
           the sky well over the hills. */
        const y = im.height * (0.5 + Math.tan(0.0225) / (2 * Math.tan(Math.PI / 18)));
        const [haze, sky] = [row(y), row(im.height * 0.12)];
        return { step: worst, off: Math.max(...haze.map((v, k) => Math.abs(v - sky[k]))) };
      });
      expect(step, 'somewhere to look from').not.toBeNull();
      // Bare fog over grass makes a step of 12 at noon; a line makes 20 to 50.
      expect(step).toBeLessThan(18);
      expect(off).toBeLessThan(when === 'dusk' ? 60 : 30);
    });
  }

  test('the corner map opens to the whole town, and names the street', async ({ page }) => {
    await load(page);
    const map = page.locator('#townMap');
    await page.evaluate(() => { window.Farm3DScene.board(); window.Farm3DScene.travel('country'); });
    await expect(map).toHaveAccessibleName('Open the map of the country'); // that is another one (map.spec.js)
    await page.evaluate(() => window.Farm3DScene.travel('khoni'));
    await expect(map).toBeVisible();
    await expect(map).toHaveAccessibleName('Open the map of Khoni');
    const small = await map.boundingBox();
    expect(Math.min(small.width, small.height)).toBeGreaterThanOrEqual(44);

    await map.focus();
    await page.keyboard.press('Enter');
    await expect(map).toHaveAttribute('aria-expanded', 'true');
    const big = await map.boundingBox();
    const scene = await page.locator('#farmScene').boundingBox();
    expect(big.height).toBeGreaterThan(scene.height * 0.9);
    // Something is drawn on it, and in more than one colour.
    await frames(page, 3);
    const inks = await map.locator('canvas').evaluate((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const seen = new Set();
      for (let i = 0; i < d.length; i += 40) seen.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`);
      return seen.size;
    });
    expect(inks).toBeGreaterThan(5);
    await page.keyboard.press('Escape');
    await expect(map).toHaveAttribute('aria-expanded', 'false');

    // Onto a street the map names.
    await page.evaluate(() => {
      const s = window.Farm3DScene;
      const e = s.khoniStreets().edges.filter((k) => k.name === 'japaridze' && !k.beyond)
        .reduce((a, b) => (b.length > a.length ? b : a));
      const p = e.pts[Math.floor(e.pts.length / 2)];
      s.putCarAt(p[0], p[1], 0);
    });
    await expect(page.locator('#streetName')).toContainText('Al. Japaridze Street');
    await expect(page.locator('#streetName [lang="ka"]')).toHaveText('ალ. ჯაფარიძის ქუჩა');

    await page.evaluate(() => window.Farm3DScene.travel('farm'));
    await expect(map).toHaveAccessibleName('Open the map of the country');
    await expect(page.locator('#streetName')).toBeHidden();
  });
});

/** Puts her somewhere on foot, and waits for the camera to have settled. */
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

/** Walks her at a point until she is there or the time is up. */
const walkTo = (page, x, z, ms = 12000) => page.evaluate(([px, pz, limit]) => new Promise((done) => {
  const s = window.Farm3DScene;
  const t0 = performance.now();
  const tick = () => {
    const p = s.farmerAt();
    const dx = px - p.x;
    const dz = pz - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.35 || s.interior() || performance.now() - t0 > limit) {
      s.drive(0, 0);
      done({ x: p.x, z: p.z, left: d, in: s.interior()?.id ?? null });
      return;
    }
    /* The stick is read across the screen, so the way there is turned by the camera; and it
       is pushed less when there is less to go. All the way, at three pictures a second she
       is a metre and a half further on in the next one, past it and back again. */
    const yaw = s.cameraYaw();
    const push = Math.min(1, Math.max(0.12, d / 2.2)) / d;
    s.drive((dx * Math.cos(yaw) - dz * Math.sin(yaw)) * push, (dx * Math.sin(yaw) + dz * Math.cos(yaw)) * push);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}), [x, z, ms]);

/** The colours of a picture of the town, as numbers. */
const pixels = (page, from, at) => page.evaluate(async ([p, t]) => {
  const img = new Image();
  img.src = window.Farm3DScene.khoniPicture(p, t, 50);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 120;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, 160, 120);
  const d = g.getImageData(0, 0, 160, 120).data;
  let warm = 0;
  const low = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] > 190 && d[i] - d[i + 2] > 60) warm += 1;
    if (i > d.length * 0.8) for (let k = 0; k < 3; k += 1) low[k] += d[i + k] / (d.length * 0.2 / 4);
  }
  return { warm, low: low.map(Math.round) };
}, [from, at]);

test.describe('Khoni: the houses', () => {
  test('three hundred and more homes, each on its own street, none in the road or in another', async ({ page }) => {
    await load(page);
    const { homes, streets } = await page.evaluate(() => ({
      homes: window.Farm3DScene.khoniHomes(), streets: window.Farm3DScene.khoniStreets(),
    }));
    expect(homes.length).toBeGreaterThan(320);
    expect(homes.length).toBeLessThan(400);
    const kinds = homes.reduce((n, h) => ({ ...n, [h.kind]: (n[h.kind] ?? 0) + 1 }), {});
    for (const k of ['oda', 'twoStorey', 'cottage']) expect(kinds[k], k).toBeGreaterThan(15);
    // And most of all the one that there is most of in Khoni: brick over render, or white.
    expect(kinds.brick).toBeGreaterThan(homes.length * 0.4);

    // The gate gives on to the street the house is on.
    const far = homes.filter((h) => {
      const e = streets.edges.find((s) => s.id === h.street);
      return Math.min(...e.pts.map(([x, z]) => Math.hypot(x - h.gate.x, z - h.gate.z))) > e.half + e.pave + 4;
    });
    expect(far.map((h) => h.id)).toEqual([]);

    const corners = ({ x, z, w, d, yaw }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
      const [u, v] = [(a * w) / 2, (b * d) / 2];
      return [x + u * Math.cos(yaw) + v * Math.sin(yaw), z - u * Math.sin(yaw) + v * Math.cos(yaw)];
    });
    const apart = (a, b) => [a, b].some((poly) => poly.some((p, i) => {
      const q = poly[(i + 1) % 4];
      const on = (list) => list.map(([x, z]) => x * (q[1] - p[1]) - z * (q[0] - p[0]));
      const [s, t] = [on(a), on(b)];
      return Math.max(...s) <= Math.min(...t) + 0.01 || Math.max(...t) <= Math.min(...s) + 0.01;
    }));
    const shapes = homes.map((h) => corners(h.house));
    const touching = [];
    shapes.forEach((a, i) => shapes.slice(i + 1).forEach((b, j) => { if (!apart(a, b)) touching.push([i, i + 1 + j]); }));
    expect(touching).toEqual([]);

    const onRoad = await page.evaluate((list) => list.filter((c) => c.some(([x, z]) => window.Farm3DScene.khoniOnRoad(x, z))).length, shapes);
    expect(onRoad).toBe(0);
  });

  test('hardly a stretch of an ordinary street has nothing on it, and there is a gutter along it, with a slab before each gate', async ({ page }) => {
    await load(page);
    const got = await page.evaluate(async () => {
      const [map, sites, { layPlots }, { LOT }, next, { layShops }] = await Promise.all(['khonimap', 'khonisites', 'khonihomes', 'plot', 'nextdoor', 'khonicentre'].map((name) => import(`/${name}.js`)));
      const st = map.buildStreets(); const kept = [...Object.values(st.greens), sites.BAZAAR, sites.YARD.poly ?? sites.YARD]; const taken = [...layShops(st), ...[...sites.KEPT, sites.CORNER].map((k) => ({ ...k, w: k.w + 12, d: k.d + 12 })), LOT, ...next.neighbours(), ...next.behind()]; const plots = layPlots(st, [], taken); taken.push(...plots, ...plots.gardens);
      const on = (x, z) => taken.some((p) => { const [a, b] = [x - p.x, z - p.z]; return Math.abs(a * Math.cos(p.yaw) - b * Math.sin(p.yaw)) < p.w / 2 + 0.3 && Math.abs(a * Math.sin(p.yaw) + b * Math.cos(p.yaw)) < p.d / 2 + 0.3; });
      const inside = (poly, x, z) => poly.reduce((y, [ax, az], i) => { const [bx, bz] = poly[(i + poly.length - 1) % poly.length]; return (az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !y : y; }, false);
      const [all, bare, at] = [{ street: 0, lane: 0 }, { street: 0, lane: 0 }, {}];
      for (const e of st.edges) if (e.cls in all && !e.beyond && !e.yard && e.id !== 'LP1-LP2' && !sites.HIGH_STREET.includes(e.id)) for (let i = 1, run = { 1: 0, [-1]: 0 }; i < e.samples.length; i += 1) {
        const [p, q] = [e.samples[i - 1], e.samples[i]]; const l = Math.hypot(q.x - p.x, q.z - p.z);
        for (const side of [1, -1]) {
          const off = side * (e.half + e.pave + 3); const [x, z] = [(p.x + q.x) / 2 + p.nx * off, (p.z + q.z) / 2 + p.nz * off];
          // Not where another road comes in, and not along a park or the bazaar.
          const other = st.nearest(x, z, 12, (r) => r === e);
          if ((other && other.distance - other.edge.half - other.edge.pave < 5) || kept.some((poly) => inside(poly, x, z))) { run[side] = 0; continue; }
          all[e.cls] += l; if (on(x, z)) { run[side] = 0; continue; }
          bare[e.cls] += l; run[side] += l; if (run[side] > 9) at[`${e.id} ${side} ${Math.round(p.s)}`] = Math.round(run[side]);
        }
      }
      const s = window.Farm3DScene; const ditch = new Set(st.edges.filter((e) => (e.cls === 'street' || e.cls === 'lane') && !e.pave && !e.beyond && !e.yard).map((e) => e.id));
      return { all, bare, at, gutter: s.khoni().gutter, gates: s.khoniHomes().filter((h) => ditch.has(h.street)).length };
    });
    expect(got.all.street + got.all.lane).toBeGreaterThan(5000);
    expect((got.bare.street + got.bare.lane) / (got.all.street + got.all.lane), JSON.stringify(got)).toBeLessThan(0.06);
    expect(got.gutter.metres, JSON.stringify(got)).toBeGreaterThan((got.all.street + got.all.lane) * 0.5);
    expect(got.gutter.slabs).toBeGreaterThan(got.gates * 1.15); // and before the wide ones
  });

  test('the fences are of six sorts, all of them often; and there is grit along the tarmac', async ({ page }) => {
    await load(page);
    const got = await page.evaluate(() => {
      const s = window.Farm3DScene; s.travel('khoni'); const homes = s.khoniHomes().filter((h) => !h.who); const count = (list) => list.reduce((n, k) => ({ ...n, [k]: (n[k] ?? 0) + 1 }), {});
      // What lies a hand's breadth past the edge of the tarmac, along every street without a pavement.
      const edge = s.khoniStreets().edges.filter((e) => e.cls === 'street' && !e.pave && !e.beyond && e.length > 20).slice(0, 14).flatMap((e) => e.pts.slice(3, -3).filter((_, i) => i % 6 === 0).map(([x, z], i, all) => {
        const [a, b] = [all[Math.max(0, i - 1)], all[Math.min(all.length - 1, i + 1)]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return s.groundUnder(x + ((b[1] - a[1]) / l) * (e.half + 0.15), z - ((b[0] - a[0]) / l) * (e.half + 0.15));
      }));
      return { fences: count(homes.map((h) => h.fence)), homes: homes.length, edge: count(edge) };
    });
    expect(Object.keys(got.fences).sort(), JSON.stringify(got)).toEqual(['iron', 'panel', 'picket', 'sheet', 'stone', 'wall']);
    for (const [k, n] of Object.entries(got.fences)) { expect(n, k).toBeGreaterThan(got.homes * 0.06); expect(n, k).toBeLessThan(got.homes * 0.4); }
    expect(Object.keys(got.edge).filter((k) => k !== 'asphalt' && k !== 'gravel' && k !== 'concrete'), JSON.stringify(got.edge)).toEqual([]);
    expect(got.edge.gravel).toBeGreaterThan(20);
  });

  test('every gate can be walked through, as far as the door', async ({ page }) => {
    await load(page);
    const shut = await page.evaluate(() => {
      const s = window.Farm3DScene;
      // One of the neighbours keeps hers shut, and one has a car on a hoist in the
      // way: neighbours.spec.js goes all about theirs.
      return s.khoniHomes().filter((h) => !h.who).filter(({ gate, door }) => {
        const n = Math.ceil(Math.hypot(door.x - gate.x, door.z - gate.z) / 0.1);
        for (let i = 0; i <= n; i += 1) {
          if (s.khoniHit(gate.x + ((door.x - gate.x) * i) / n, gate.z + ((door.z - gate.z) * i) / n)) return true;
        }
        return false;
      }).map((h) => h.id);
    });
    expect(shut).toEqual([]);
  });

  test('she goes in at a gate and in at the door, and neither the fence nor the wall lets her through', async ({ page }) => {
    await load(page);
    await page.evaluate(() => window.Farm3DScene.travel('khoni'));
    const h = (await page.evaluate(() => window.Farm3DScene.khoniHomes())).find((k) => k.kind === 'oda' && k.w > 12);
    const out = [Math.sin(h.yaw), Math.cos(h.yaw)];
    await standAt(page, h.gate.x + out[0] * 0.4, h.gate.z + out[1] * 0.4);
    // It is the middle of the day, and there is somebody at home: she has only to walk up to it.
    await page.evaluate(() => window.Farm3DScene.roomsReady());
    expect((await walkTo(page, h.door.x, h.door.z)).in).toBe(`h-${h.id}`);
    await page.evaluate(() => window.Farm3DScene.leave());
    // But two metres along from the door she is stopped at the front of the house.
    const front = [Math.sin(h.house.yaw), Math.cos(h.house.yaw)];
    const beside = await page.evaluate(([[x, z], [a, b]]) => [2, -2, 2.6, -2.6].map((k) => [x + a * 0.6 + b * k, z + b * 0.6 - a * k]).find((p) => !window.Farm3DScene.khoniHit(...p)) ?? null, [[h.door.x, h.door.z], front]);
    expect(beside).not.toBeNull();
    await standAt(page, ...beside);
    const wall = await walkTo(page, h.house.x, h.house.z, 1500);
    expect(wall.in).toBeNull();
    expect((wall.x - h.house.x) * front[0] + (wall.z - h.house.z) * front[1]).toBeGreaterThan(h.house.d / 2);
    /* And out through the fence, at a stretch of it with nothing else near
       on either side, so that it is the fence that stops her. */
    const side = [out[1], -out[0]];
    const at = (along, deep) => [h.x + side[0] * along + out[0] * deep, h.z + side[1] * along + out[1] * deep];
    const across = (h.gate.x - h.x) * side[0] + (h.gate.z - h.z) * side[1];
    let spot = null;
    for (let a = -h.w / 2 + 0.8; a < h.w / 2 - 0.8 && spot === null; a += 0.2) {
      if (Math.abs(a - across) < 1.6) continue;
      const pts = [-1.4, -1, -0.6, 0.6, 1, 1.4].map((d) => at(a, h.d / 2 + d));
      const clear = await page.evaluate(([list, [x, z]]) => window.Farm3DScene.khoniHit(x, z)?.id !== 'gates'
        && !list.some(([u, v]) => window.Farm3DScene.khoniHit(u, v)), [pts, at(a, h.d / 2)]);
      if (clear) spot = a;
    }
    expect(spot).not.toBeNull();
    await standAt(page, ...at(spot, h.d / 2 - 1));
    const p = await walkTo(page, ...at(spot, h.d / 2 + 3), 2000);
    expect((p.x - h.x) * out[0] + (p.z - h.z) * out[1]).toBeLessThan(h.d / 2);
  });

  test('its windows are dark by day, lit in the evening, and mostly out by three', async ({ page }) => {
    test.setTimeout(120_000);
    const seen = {};
    for (const [name, hour] of [['noon', 12], ['evening', 20], ['small hours', 3]]) {
      const p = await page.context().newPage();
      await load(p);
      await stopClock(p, hour);
      await p.evaluate(() => window.Farm3DScene.travel('khoni'));
      await frames(p, 3);
      const { uLit } = await p.evaluate(() => window.Farm3DScene.khoniLook());
      const h = (await p.evaluate(() => window.Farm3DScene.khoniHomes())).find((k) => k.kind === 'twoStorey');
      const from = [h.gate.x + Math.sin(h.yaw) * 5, 3, h.gate.z + Math.cos(h.yaw) * 5];
      seen[name] = await pixels(p, from, [h.house.x, 2.4, h.house.z]);
      seen[name].lit = uLit;
      await p.close();
    }
    expect(seen.noon.lit).toBe(0);
    expect(seen.evening.lit).toBeGreaterThan(0.6);
    expect(seen['small hours'].lit).toBeLessThan(0.1);
    expect(seen.evening.warm).toBeGreaterThan(seen.noon.warm + 40);
  });

  test('autumn turns the leaves and winter lies on the roofs', async ({ page }) => {
    test.setTimeout(120_000);
    const look = {};
    for (const [season, day] of [['summer', 8], ['autumn', 15], ['winter', 22]]) {
      const p = await page.context().newPage();
      await load(p, makeSave({ day }));
      await p.evaluate(() => window.Farm3DScene.travel('khoni'));
      await frames(p, 3);
      look[season] = await p.evaluate(() => window.Farm3DScene.khoniLook());
      // Straight down on a yard, which is mostly grass.
      const h = await p.evaluate(() => {
        const far = (q) => Math.hypot(q.x - 156.7, q.z + 208.5);
        return window.Farm3DScene.khoniHomes().reduce((a, b) => (far(b) < far(a) ? b : a));
      });
      look[season].ground = (await pixels(p, [h.x, 26, h.z + 10], [h.x, 0, h.z])).low;
      await p.close();
    }
    expect([look.summer.uAutumn, look.autumn.uAutumn, look.winter.uSnow]).toEqual([0, 1, 1]);
    /* Measured at 90/117/61 in summer, 104/108/56 in autumn, 158/164/160 in
       winter: green, then as much red in it as green, then no colour at all. */
    const green = ([r, g]) => g - r;
    expect(green(look.summer.ground)).toBeGreaterThan(18);
    expect(green(look.autumn.ground)).toBeLessThan(12);
    expect(Math.max(...look.winter.ground) - Math.min(...look.winter.ground)).toBeLessThan(20);
    expect(look.winter.ground[2]).toBeGreaterThan(look.summer.ground[2] + 50);
  });
});

test.describe('Khoni: the camera', () => {
  /* She could always be seen from it; but coming out of her own gate, she was
     seen past the corner of her own roof, which was a third of the picture. */
  test('it wants room round the lens, and not only a line to see her along', async ({ page }) => {
    await load(page);
    const clear = await page.evaluate(async () => {
      const { Solids, clearView } = await import('/khoni.js');
      const her = { x: 0, y: 1.1, z: 0 };
      const lens = { x: 0, y: 8, z: 12 };
      // A wall as high as the camera and higher, `off` to the side of a line from her to it, `at` metres along.
      return Object.fromEntries([['by the lens', 0.7, 11], ['by her', 0.7, 1.5], ['well clear of it', 1.3, 11], ['in the way', 0, 11], ['under it', 0, 11, 5]].map(([what, off, at, h = 12]) => {
        const views = new Solids();
        views.box(off + 1, at, 2, 1.5, 0, h);
        return [what, clearView(views, her, lens)];
      }));
    });
    expect(clear['by the lens']).toBeLessThan(0.95);
    expect(clear['by her']).toBe(1);
    expect(clear['well clear of it']).toBe(1);
    expect(clear['in the way']).toBeLessThan(0.9);
    expect(clear['under it']).toBe(1);
  });

  /* It used to come after her by a share of the way every picture drawn, so on
     a telephone that drew eight a second it took four times as long about it. */
  test('it keeps up with her on a machine that draws eight pictures a second', async ({ page }) => {
    await page.setViewportSize({ width: 560, height: 420 });
    await page.addInitScript(() => { window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 125); });
    await load(page);
    // On the football pitch, where there is nothing for a camera to keep out of.
    await page.evaluate(() => { const s = window.Farm3DScene; s.travel('khoni'); const p = s.khoniStreets().greens.stadium; s.putHerAt(...[0, 1].map((k) => p.reduce((a, q) => a + q[k], 0) / p.length), 0); });
    await frames(page, 24);
    const behind = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const from = s.cameraAt();
      const her = s.farmerAt();
      // Eight paces on from there.
      const [x, z] = [her.x + 5, her.z - 6.2]; s.putHerAt(x, z);
      const t0 = performance.now();
      while (performance.now() - t0 < 1000) await new Promise((r) => requestAnimationFrame(r));
      const to = s.cameraAt();
      return 1 - Math.hypot(to.x - from.x, to.z - from.z) / Math.hypot(x - her.x, z - her.z);
    });
    // A fiftieth of the way is left to go, and by the picture it was a third.
    expect(Math.abs(behind)).toBeLessThan(0.15);
  });

  test('nothing comes between it and her, and it goes back to where it was put', async ({ page }) => {
    test.setTimeout(240_000); // nine places, and the camera let settle at each
    // A small picture, since what is measured is where the camera is.
    await page.setViewportSize({ width: 560, height: 420 });
    await load(page);
    await page.evaluate(() => window.Farm3DScene.travel('khoni'));
    const homes = await page.evaluate(() => window.Farm3DScene.khoniHomes());
    const spots = homes.filter((_, i) => i % 17 === 4);
    let pulled = 0;
    // On the open road she arrives by, with nothing behind her.
    await frames(page, 4);
    const { full, share } = await page.evaluate(() => window.Farm3DScene.khoniView());
    expect(share).toBe(1);
    expect(full).toBeGreaterThan(8);
    for (const h of spots) {
      const v = await standAt(page, h.gate.x + Math.sin(h.yaw) * 0.9, h.gate.z + Math.cos(h.yaw) * 0.9);
      expect(v, `gate ${h.id}`).not.toBeNull();
      // Or it is as near to her as it ever comes, in a gateway as wide as she is, with nothing standing in it.
      if (v.clear < 1) {
        expect(v.distance, `gate ${h.id}`).toBeLessThan(1.71);
        expect(await page.evaluate(({ from, to }) => [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].filter((k) => window.Farm3DScene.khoniHit(to.x + (from.x - to.x) * k, to.z + (from.z - to.z) * k, 0.05)), v), `gate ${h.id}`).toEqual([]);
      }
      // The arm itself is as long as ever, whatever it has been folded to.
      expect(v.full, `gate ${h.id}`).toBeCloseTo(full, 0);
      if (v.share < 0.95) pulled += 1;
    }
    // At four gates in ten there is something behind her; of these eight, one.
    expect(pulled).toBeGreaterThan(0);
  });

  test('it comes round after her as she walks across it, not as she walks away', async ({ page }) => {
    await load(page);
    await page.evaluate(() => window.Farm3DScene.travel('khoni'));
    await frames(page);
    const turn = (x, z) => page.evaluate(async ([a, b]) => {
      const s = window.Farm3DScene;
      const from = s.cameraYaw();
      s.drive(a, b);
      const t0 = performance.now();
      while (performance.now() - t0 < 1200) await new Promise((r) => requestAnimationFrame(r));
      s.drive(0, 0);
      const d = s.cameraYaw() - from;
      return Math.atan2(Math.sin(d), Math.cos(d));
    }, [x, z]);
    expect(Math.abs(await turn(0, -1))).toBeLessThan(0.12);
    const right = await turn(1, 0);
    const left = await turn(-1, 0);
    expect(right).toBeLessThan(-0.4);
    expect(left).toBeGreaterThan(0.4);
  });
});

test.describe('Khoni: the centre', () => {
  test('its public buildings and its shops all have a door that can be walked up to', async ({ page }) => {
    await load(page);
    const { places, shops } = await page.evaluate(() => window.Farm3DScene.khoniCentre());
    expect(places.map((p) => p.id).sort()).toEqual(
      ['church', 'flatsA', 'flatsB', 'flatsC', 'guesthouse', 'hospital', 'market', 'museum', 'petrol', 'police', 'school1', 'school2', 'station', 'theatre', 'townhall'],
    );
    expect(shops.length).toBeGreaterThan(10);
    // More than a handful of trades, and each of them written in Georgian first.
    expect(new Set(shops.map((s) => s.trade)).size).toBeGreaterThan(8);
    for (const s of shops) expect(s.ka, s.id).toMatch(/^[\u10d0-\u10ff]+$/);

    /* From the street to every door, by any way that is clear: a flood out
       from the door over half-unit squares until it touches a road. */
    const shut = await page.evaluate(([list]) => {
      const s = window.Farm3DScene;
      return list.filter(({ door }) => {
        if (s.khoniHit(door.x, door.z)) return true;
        const seen = new Set(['0,0']);
        const next = [[0, 0]];
        while (next.length && seen.size < 30000) {
          const [i, j] = next.shift();
          const [x, z] = [door.x + i * 0.4, door.z + j * 0.4];
          if (s.khoniOnRoad(x, z)) return false;
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const k = `${i + a},${j + b}`;
            if (seen.has(k)) continue;
            seen.add(k);
            if (!s.khoniHit(x + a * 0.4, z + b * 0.4)) next.push([i + a, j + b]);
          }
        }
        return true;
      }).map((p) => p.id);
    }, [[...places, ...shops]]);
    expect(shut).toEqual([]);
  });

  test('there is somewhere to stand in front of every bench and every stall', async ({ page }) => {
    await load(page);
    const { seats, stalls } = await page.evaluate(() => window.Farm3DScene.khoniCentre());
    expect(seats.length).toBeGreaterThan(12);
    expect(stalls.length).toBeGreaterThan(8);
    const blocked = await page.evaluate(([list, tables]) => {
      const s = window.Farm3DScene;
      return [
        ...list.filter((b) => !b.game && s.khoniHit(b.x + Math.sin(b.yaw) * 0.75, b.z + Math.cos(b.yaw) * 0.75)),
        ...tables.filter((t) => s.khoniHit(t.buyer.x, t.buyer.z) || s.khoniHit(t.seller.x, t.seller.z)),
      ].map((b) => [b.x, b.z]);
    }, [seats, stalls]);
    expect(blocked).toEqual([]);
  });

  test('the lamps come on at dusk, light the road, and leave no street dark', async ({ page }) => {
    await load(page);
    await stopClock(page, 12);
    await page.evaluate(() => window.Farm3DScene.travel('khoni'));
    await frames(page, 3);
    expect((await page.evaluate(() => window.Farm3DScene.khoniLook())).uLamp).toBe(0);
    // Nor is there any of it to draw on the ground, though it is ready for the evening.
    const onTheGround = (at) => at.evaluate(() => { const m = window.Farm3DScene.khoniScene().getObjectByName('lamplight'); return m.visible && m.geometry.drawRange.count; });
    expect(await onTheGround(page)).toBe(0);

    // Nowhere on any street is more than a dozen steps from a pool of light.
    const { lamps } = await page.evaluate(() => window.Farm3DScene.khoniCentre());
    const { bounds: b, edges } = await page.evaluate(() => window.Farm3DScene.khoniStreets());
    const furthest = edges.filter((e) => !e.beyond).flatMap((e) => e.pts)
      .filter(([x, z]) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ)
      .map(([x, z]) => Math.min(...lamps.map((k) => Math.hypot(k.x - x, k.z - z) - k.r)));
    expect(Math.max(...furthest)).toBeLessThan(16);

    /* At nine in the evening, the ground at a lamp's foot, and the same
       ground with the lamps put out. */
    const p = await page.context().newPage();
    await load(p);
    await stopClock(p, 21);
    await p.evaluate(() => window.Farm3DScene.travel('khoni'));
    await frames(p, 3);
    expect((await p.evaluate(() => window.Farm3DScene.khoniLook())).uLamp).toBe(1);
    expect(await onTheGround(p)).toBe(Infinity);
    const l = lamps.at(-1);
    const bright = async () => (await pixels(p, [l.x, 4, l.z + 0.4], [l.x, 0, l.z])).low.reduce((x, y) => x + y, 0);
    const lit = await bright();
    await p.evaluate(() => window.Farm3DScene.khoniLampsOut(true));
    expect(lit).toBeGreaterThan((await bright()) * 1.6);
  });

  test('from anywhere in town, it draws within its budget', async ({ page }) => {
    await arrive(page);
    /* Both ways along every street, from behind the wheel. Measured at 70
       draws and 75,000 triangles at most; the farm's own ceilings are 300 and
       100,000. */
    const worst = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const out = { calls: 0, triangles: 0 };
      for (const e of s.khoniStreets().edges.filter((k) => !k.beyond && k.length > 8)) {
        const i = Math.floor(e.pts.length / 2);
        const [x, z] = e.pts[i];
        const [u, v] = e.pts[i + 1];
        const l = Math.hypot(u - x, v - z);
        for (const f of [1, -1]) {
          const [dx, dz] = [((u - x) / l) * f, ((v - z) / l) * f];
          const c = s.drawCostFrom([x - dx * 8.5, 3.6, z - dz * 8.5], [x + dx * 3, 1.1, z + dz * 3]);
          out.calls = Math.max(out.calls, c.calls);
          out.triangles = Math.max(out.triangles, c.triangles);
        }
      }
      return out;
    });
    expect(worst.calls).toBeGreaterThan(20);
    expect(worst.calls).toBeLessThan(85);
    expect(worst.triangles).toBeLessThan(90_000);
  });
});

/** In Khoni on foot at a given place, with the town's people having had `run`
    seconds to get on with things. */
async function among(page, [x, z], { hour = 12, run = 20, ...save } = {}) {
  await load(page, makeSave(save));
  await stopClock(page, hour);
  await page.evaluate(() => { window.Farm3DScene.board(); window.Farm3DScene.travel('khoni'); window.Farm3DScene.alight(); });
  expect(await page.evaluate(([a, b]) => window.Farm3DScene.putHerAt(a, b), [x, z])).toBe(true);
  await frames(page, 2);
  return page.evaluate((s) => window.Farm3DScene.khoniPeopleRun(s), run);
}

test.describe('Khoni: the people', () => {
  test('there is a way on foot to every gate, front door, shop and public building', async ({ page }) => {
    await load(page);
    const w = await page.evaluate(() => window.Farm3DScene.khoniWalks());
    expect(w.lostAt).toEqual([]);
    expect(w.gates.length).toBeGreaterThan(100);
    // All of it one web: nowhere that can only be got to from itself.
    const cut = [...w.gates.flatMap((g) => [[g.id, g.gate], [g.id, g.door]]), ...w.doors.map((d) => [d.id, d.node])]
      .filter(([, i]) => !w.nodes[i][2]);
    expect(cut).toEqual([]);
    // And no part of it goes through anything.
    const through = await page.evaluate((joins) => joins.filter(([[ax, az], [bx, bz]]) => {
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3);
      for (let i = 0; i <= n; i += 1) if (window.Farm3DScene.khoniHit(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, 0.22)) return true;
      return false;
    }).length, w.joins.map(([a, b]) => [w.nodes[a], w.nodes[b]]));
    expect(through).toBe(0);
  });

  test('by day the bazaar is busy, and in the small hours hardly anyone is about', async ({ page }) => {
    const noon = await among(page, [-149.5, -85.1]);
    expect(noon.length).toBeGreaterThan(40);
    const doing = (k) => noon.filter((p) => p.do === k).length;
    expect(doing('walk')).toBeGreaterThan(12);
    expect(doing('sell')).toBeGreaterThan(5);
    expect(new Set(noon.map((p) => p.sort)).size).toBeGreaterThan(4);

    const late = await page.context().newPage();
    const night = await among(late, [-149.5, -85.1], { hour: 2.5 });
    expect(night.length).toBeLessThan(10);
    expect(night.filter((p) => p.do === 'sell' || p.do === 'talk')).toEqual([]);
  });

  test('they are where they should be: on the seats, behind the stalls, and off the main road', async ({ page }) => {
    await among(page, [-149.5, -85.1]);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const out = { sat: 0, sold: 0, wrong: [], walked: 0, road: 0, inside: [], leapt: 0 };
      const spots = new Map(s.khoniSpots().map((k) => [k.id, k]));
      const last = new Map(); const green = s.khoniStreets().greens.park; const mid = [0, 1].map((i) => green.reduce((a, q) => a + q[i], 0) / green.length);
      for (let t = 0; t < 50; t += 0.1) {
        // By the stalls, and then in the park, which is somewhere else: beside the fountain.
        if (t > 25 && !out.park) { out.park = [[9, 0], [0, 9], [-9, 0], [0, -9]].some(([u, v]) => s.putHerAt(mid[0] + u, mid[1] + v)); s.khoniPeopleRun(20); last.clear(); }
        for (const p of s.khoniPeopleRun(0.099)) {
          const at = spots.get(p.spot);
          const off = at ? Math.hypot(at.x - p.x, at.z - p.z) : 0;
          if (['sit', 'gate', 'game', 'wait'].includes(p.do)) {
            out.sat += 1;
            if (!p.seated || off > 0.05) out.wrong.push([p.do, off]);
          } else if (p.do === 'sell') {
            out.sold += 1;
            if (off > 0.4) out.wrong.push([p.do, off]);
          } else if (p.do === 'walk') {
            out.walked += 1;
            if (p.onRoad) out.road += 1;
          }
          // Never in a wall, a fence, a stall or a bench they are not sitting on.
          const hit = !p.seated && !p.passing && !p.rising && p.do !== 'sitting' && s.khoniHit(p.x, p.z, 0.15);
          if (hit) out.inside.push([p.id, p.do, p.x.toFixed(2), p.z.toFixed(2), hit.id]);
          const was = last.get(p.id);
          if (was && Math.hypot(was[0] - p.x, was[1] - p.z) > 0.62) out.leapt += 1;
          last.set(p.id, [p.x, p.z]);
        }
      }
      return out;
    });
    expect(r.park).toBe(true);
    expect(r.sat).toBeGreaterThan(1000);
    expect(r.sold).toBeGreaterThan(1000);
    expect(r.wrong).toEqual([]);
    expect(r.inside).toEqual([]);
    expect(r.leapt).toBe(0);
    // Measured at a twelfth of their time: crossing it, or in a lane that has no pavement.
    expect(r.road / r.walked).toBeLessThan(0.2);
  });

  test('between a car and a wall, nobody is put into the wall', async ({ page }) => {
    await among(page, [-194.4, -121]);
    /* Her own car, stood where somebody is walking by a wall, a fence or a parked
       car, so that there is not room for them in between. */
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const out = { squeezed: 0, inside: [] };
      s.board();
      // As many as come by a wall, and it can take them a while: there are not so many of them as there were.
      for (let go = 0; go < 240 && out.squeezed < 12; go += 1) {
        const who = s.khoniPeopleRun(go < 60 ? 1 : 3).filter((p) => p.do === 'walk' && !p.passing && !p.rising);
        for (const p of who) {
          if (s.khoniHit(p.x, p.z, 0.2) || !s.khoniHit(p.x, p.z, 0.42)) continue;
          const wall = [...Array(24)].map((_, i) => (i / 24) * Math.PI * 2).find((a) => s.khoniHit(p.x + Math.sin(a) * 0.42, p.z + Math.cos(a) * 0.42, 0.02));
          if (wall === undefined || !s.putCarAt(p.x - Math.sin(wall) * 0.95, p.z - Math.cos(wall) * 0.95, wall + Math.PI / 2)) continue;
          out.squeezed += 1;
          for (let i = 0; i < 12; i += 1) {
            const q = s.khoniPeopleRun(0.05).find((o) => o.id === p.id);
            const hit = q && q.do === 'walk' && !q.passing && !q.rising && s.khoniHit(q.x, q.z, 0.15);
            if (hit) out.inside.push([q.id, q.x.toFixed(2), q.z.toFixed(2), hit.id]);
          }
          break;
        }
      }
      return out;
    });
    console.log(`${r.squeezed} between a car and a wall`);
    expect(r.squeezed).toBeGreaterThan(5);
    expect(r.inside).toEqual([]);
  });

  test('nobody comes from nowhere, or goes nowhere, in front of her', async ({ page }) => {
    await among(page, [-85.1, -12.9], { run: 5 });
    const total = { moves: 0, doors: 0 };
    // The high street, the bazaar and the park, each with a long view.
    for (const [x, z] of [[-85.1, -12.9], [-128.2, -65.7], [-170.1, -193.3]]) {
      await page.evaluate(([a, b]) => window.Farm3DScene.putHerAt(a, b), [x, z]);
      await frames(page, 4);
      const [before, after] = await page.evaluate(() => {
        const s = window.Farm3DScene;
        s.khoniPeopleRun(2);
        const a = s.khoniPeople();
        s.khoniPeopleRun(75);
        return [a, s.khoniPeople()];
      });
      total.moves += after.came - before.came + after.went - before.went;
      total.doors += after.doors - before.doors;
      expect(after.inSight - before.inSight, `${x}, ${z}: ${after.last}`).toBe(0);
    }
    expect(total.moves).toBeGreaterThan(50);
    expect(total.doors, 'some go in and out at doors').toBeGreaterThan(6);
  });

  test('they turn to look at her, some say hello, and they let her by', async ({ page }) => {
    await among(page, [-149.5, -85.1]);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const out = { looked: 0, missed: [], angles: 0, asked: 0, hello: 0, least: 9, pushed: 0 };
      for (let k = 0; k < 25; k += 1) {
        // Up to somebody who is standing talking, from in front of them.
        const p = s.khoniPeople().who.filter((q) => q.do === 'talk' && !q.fright && q.speed < 0.02)[k % 8]; // and not still on the last step to there
        if (!p) { s.khoniPeopleRun(5); continue; }
        const [dx, dz] = [Math.sin(p.yaw + 0.8), Math.cos(p.yaw + 0.8)];
        if (!s.putHerAt(p.x + dx * 1.6, p.z + dz * 1.6)) { s.khoniPeopleRun(1); continue; }
        s.khoniPeopleRun(1);
        const q = s.khoniPeople().who.find((o) => o.id === p.id);
        if (!q || q.do !== 'talk') continue;
        out.asked += 1;
        // From where they are now: they may only just have got there, and be turning.
        const her = s.farmerAt();
        const to = Math.atan2(her.x - q.x, her.z - q.z) - q.yaw;
        const off = Math.max(-1.15, Math.min(1.15, Math.atan2(Math.sin(to), Math.cos(to))));
        if (Math.abs(off) > 0.6) out.angles += 1;
        if (Math.abs(q.look - off) < 0.35) out.looked += 1; else out.missed.push({ off, was: p, is: q });
        if (s.khoniPeople().who.some((o) => o.hello)) out.hello += 1;
        // And then right to where they are standing.
        if (!s.putHerAt(p.x + dx * 0.1, p.z + dz * 0.1)) continue;
        s.khoniPeopleRun(0.3);
        const o = s.khoniPeople().who.find((n) => n.id === p.id);
        if (!o) continue;
        out.pushed += 1;
        out.least = Math.min(out.least, Math.hypot(o.x - p.x - dx * 0.1, o.z - p.z - dz * 0.1));
      }
      return out;
    });
    expect(r.asked).toBeGreaterThan(5);
    expect(r.missed).toEqual([]);
    expect(r.looked).toBe(r.asked);
    expect(r.angles, 'most of them had to turn their heads to').toBeGreaterThan(r.asked / 2);
    expect(r.hello).toBeGreaterThan(1);
    expect(r.pushed).toBeGreaterThan(5);
    expect(r.least).toBeGreaterThan(0.45);
  });

  test('driven at flat out, they get out of the way, and the car stops short of them', async ({ page }) => {
    await among(page, [-149.5, -85.1]);
    /* From eight units off, at somebody standing in the open. Then the same
       at somebody on a bench, who will not be getting up in time. */
    const drives = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const next = () => new Promise((r) => { requestAnimationFrame(r); });
      const out = [];
      s.khoniTrafficOut(true); // a car that has stopped before hers is in the way as well, and there is a test of its own for that
      /* And once more at people who take no notice, when it is all up to
         the car. */
      for (const kind of ['talk', 'sit', 'deaf']) {
        s.khoniDeaf(kind === 'deaf');
        let tries = 0;
        // If nobody of those there are stands where one can be driven at, the next that come may.
        for (let round = 0; round < 24 && tries < 2; round += 1) for (const p of (round ? s.khoniPeopleRun(6) : s.khoniPeople().who).filter((q) => q.do === (kind === 'deaf' ? 'talk' : kind))) {
          if (tries > 1) break;
          let from = null;
          // Nor with anybody else on the way, who would stop it first.
          const others = s.khoniPeople().who.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1.6);
          for (let a = 0; a < 6.2 && !from; a += 0.3) {
            let open = true;
            for (let d = kind === 'sit' ? 2.4 : 0; d < 9 && open; d += 0.5) {
              const [x, z] = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d];
              open = !s.carBlockedAt(x, z) && !others.some((q) => Math.hypot(q.x - x, q.z - z) < 1.9);
            }
            if (open) from = { x: p.x + Math.sin(a) * 8, z: p.z + Math.cos(a) * 8, heading: a + Math.PI };
          }
          if (!from) continue;
          tries += 1;
          s.board();
          s.putCarAt(from.x, from.z, from.heading);
          const t0 = performance.now();
          const run = { kind, least: 9, stood: 9, fright: 0, top: 0, went: 0 };
          // Four seconds, and on a machine that hardly draws in them so many pictures.
          for (let n = 0; performance.now() - t0 < (n < 40 ? 12000 : 4000); n += 1) {
            s.drive(0, -1);
            await next();
            const c = s.car();
            run.top = Math.max(run.top, c.speed);
            run.went = Math.hypot(c.x - from.x, c.z - from.z);
            for (const q of s.khoniPeople().who) {
              const [dx, dz] = [q.x - c.x, q.z - c.z];
              const u = Math.abs(dx * Math.sin(c.heading) + dz * Math.cos(c.heading)) - 1.28;
              const v = Math.abs(dx * Math.cos(c.heading) - dz * Math.sin(c.heading)) - 0.75;
              if (c.speed < 0.3) { run.stood = Math.min(run.stood, Math.max(u, v)); } // who walks past it then may come as near as they like
              else if (Math.max(u, v) < run.least) { run.least = Math.max(u, v); run.at = { is: q.id === p.id, do: q.do, seated: q.seated, rising: q.rising, fright: q.fright, on: [dx, dz].map((k) => +k.toFixed(2)), speed: +c.speed.toFixed(2), n }; }
              if (q.id === p.id) run.fright = Math.max(run.fright, q.fright);
            }
          }
          s.drive(0, 0);
          out.push(run);
        }
      }
      return out;
    });
    expect(drives.length).toBeGreaterThan(3);
    expect(drives.some((d) => d.kind === 'deaf')).toBe(true);
    for (const d of drives) {
      // Under way: or there and stopped again before anybody could look, if a picture took a second.
      expect(Math.max(d.top, d.went / 2), JSON.stringify(d)).toBeGreaterThan(1.5);
      expect(d.least, JSON.stringify(d)).toBeGreaterThan(0.1); expect(d.stood, JSON.stringify(d)).toBeGreaterThan(0);
    }
    expect(Math.max(...drives.filter((d) => d.kind === 'talk').map((d) => d.fright))).toBeGreaterThan(0.5);
  });

  test('however many there are, they are three draws', async ({ page }) => {
    await among(page, [-149.5, -85.1]);
    const costs = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const here = [[-140, 3, -78], [-150, 1, -88]];
      const all = s.drawCostFrom(...here);
      const had = s.khoniPeople().who.length;
      s.khoniFolkOut(true, false);
      const none = s.drawCostFrom(...here);
      s.khoniFolkOut(false, false);
      return { all, none, had };
    });
    expect(costs.had).toBeGreaterThan(40);
    expect(costs.all.triangles - costs.none.triangles).toBeGreaterThan(5000);
    expect(costs.all.triangles - costs.none.triangles).toBeLessThan(26_000); // 22,000 was the most in twelve crowds
    // Those near by, those further off, and the soft shade under their feet.
    expect(costs.all.calls - costs.none.calls).toBeLessThanOrEqual(3);
  });
});

/* ------------------------------------------------------------------ */

/** Runs the town for a while, a step at a time, and looks at it after each:
    what is touching what, who has leapt, and whatever `watch` wants to know. */
const observe = (page, seconds, dt = 0.05) => page.evaluate(([limit, step]) => {
  const s = window.Farm3DScene;
  const corner = (c, u, v) => Math.abs((Math.cos(c.yaw) * u - Math.sin(c.yaw) * v) * c.wide) + Math.abs((Math.sin(c.yaw) * u + Math.cos(c.yaw) * v) * c.long);
  const apart = (a, b) => {
    let gap = -Infinity;
    for (const yaw of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) {
      const [u, v] = [Math.sin(yaw), Math.cos(yaw)];
      gap = Math.max(gap, Math.abs((a.x - b.x) * u + (a.z - b.z) * v) - corner(a, u, v) - corner(b, u, v));
    }
    return gap;
  };
  const from = (c, q) => {
    const [dx, dz] = [q.x - c.x, q.z - c.z];
    return Math.max(Math.abs(dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)) - c.wide, Math.abs(dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) - c.long);
  };
  const out = { steps: 0, cars: 0, moving: 0, speeds: {}, touching: [], leaps: [], wrongSide: 0, onLane: 0, turning: 0, crossing: 0, waited: 0, born: 0, onTop: [] };
  let before = new Map(); let loose = null;
  for (let t = 0; t < limit; t += step) {
    s.khoniPeopleRun(step * 0.99, step);
    const { cars, crossing } = s.khoniTraffic();
    const { who } = s.khoniPeople();
    out.crossing += crossing;
    const strays = s.khoniStrays();
    out.steps += 1;
    out.cars += cars.length;
    cars.forEach((c, i) => {
      if (c.v > 0.5) out.moving += 1;
      if (c.cls === 'turn') out.turning += 1;
      out.speeds[c.cls] = Math.max(out.speeds[c.cls] ?? 0, c.v);
      out.waited = Math.max(out.waited, c.waited);
      if (c.lane !== null && Math.abs(c.off) < 0.05) { out.onLane += 1; if (c.lane < 0.1) out.wrongSide += 1; }
      const was = before.get(c.id);
      if (was && Math.hypot(c.x - was.x, c.z - was.z) > Math.max(c.v, was.v) * step * 1.6 + 0.08) out.leaps.push([was.x, was.z, c.x, c.z]);
      for (const o of cars.slice(i + 1)) if (Math.hypot(o.x - c.x, o.z - c.z) < 5 && apart(c, o) < -0.08) out.touching.push(`${c.kind} ${o.kind}`);
      for (const q of who) if (from(c, q) < 0.1) out.touching.push(`${c.kind} ${q.sort}`);
      for (const b of strays) if (from(c, b) < (b.kind === 'cow' ? 0.2 : 0)) out.touching.push(`${c.kind} ${b.kind}`);
    });
    // Whatever is new, and whether it was put down beside, or under, what was not looked for.
    if (loose) for (const c of cars) for (const b of strays) {
      if (before.has(c.id) && loose.has(b.id)) continue;
      out.born += 1;
      if (Math.max(from(c, b), 0) < 1.5) out.onTop.push(`${before.has(c.id) ? `a ${b.kind} by a ${c.kind}` : `a ${c.kind} by a ${b.kind}`}, ${from(c, b).toFixed(2)} m`);
    }
    loose = new Set(strays.map((b) => b.id));
    before = new Map(cars.map((c) => [c.id, c]));
  }
  return out;
}, [seconds, dt]);

test.describe('Khoni: the traffic', () => {
  test('it keeps right, at a town\'s pace, and nothing touches anything', async ({ page }) => {
    await among(page, [-80, -14], { hour: 11 }); // on the pavement: in the road, half of them wait for her
    const r = await observe(page, 40);
    expect(r.cars / r.steps).toBeGreaterThan(6);
    // Most of them, most of the time, getting somewhere.
    expect(r.moving / r.cars).toBeGreaterThan(0.6);
    expect(r.touching).toEqual([]);
    expect(r.leaps).toEqual([]);
    expect(r.onLane).toBeGreaterThan(500);
    expect(r.wrongSide / r.onLane).toBeLessThan(0.01);
    expect(r.speeds.main).toBeLessThan(8);
    expect(r.speeds.street).toBeLessThan(5.5);
    expect(r.speeds.lane ?? 0).toBeLessThan(3.5);
    // And one lot at a time through a junction, with nobody kept for ever.
    expect(r.turning).toBeGreaterThan(100);
    expect(r.crossing).toBe(0);
    expect(r.waited).toBeLessThan(30);
  });

  test('nobody goes into a junction that is not theirs, in ten minutes of it', async ({ page }) => {
    /* Two of them in one junction at once came of this about once in ten runs
       of the test above. One that goes in unasked is a good deal commoner. */
    await among(page, [-85.1, -12.9], { hour: 11 });
    const [cars, uninvited] = await page.evaluate(() => {
      const s = window.Farm3DScene;
      for (let k = 0; k < 6; k += 1) s.khoniPeopleRun(100, 0.1);
      const t = s.khoniTraffic();
      return [t.came, t.uninvited];
    });
    expect(cars).toBeGreaterThan(60);
    expect(uninvited).toBe(0);
  });

  test('no car comes from nowhere, or goes nowhere, in front of her', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 11, run: 5 });
    let moves = 0;
    for (const [x, z] of [[-85.1, -12.9], [-128.2, -65.7], [-170.1, -193.3], [-55.4, 78.1]]) {
      await page.evaluate(([a, b]) => window.Farm3DScene.putHerAt(a, b), [x, z]);
      await frames(page, 4);
      const [before, after] = await page.evaluate(() => {
        const s = window.Farm3DScene;
        s.khoniPeopleRun(2);
        const a = s.khoniTraffic();
        s.khoniPeopleRun(75, 0.08);
        return [a, s.khoniTraffic()];
      });
      moves += after.came - before.came + after.went - before.went;
      expect(after.inSight - before.inSight, `${x}, ${z}`).toBe(0);
    }
    expect(moves).toBeGreaterThan(30);
  });

  test('one stops for her, waits, and goes on when she is out of the way', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 11 });
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      /* Out in front of the first that is coming along the main road with
         room to stop in, and not so near that nobody could. */
      for (let k = 0; k < 600; k += 1) {
        s.khoniPeopleRun(0.09, 0.05);
        const c = s.khoniTraffic().cars.find((q) => q.cls === 'main' && q.v > 4 && q.why === '' && !q.bus && Math.abs(q.off) < 0.05);
        if (!c) continue;
        const d = c.long + 9;
        if (!s.putHerAt(c.x + Math.sin(c.yaw) * d, c.z + Math.cos(c.yaw) * d)) continue;
        const her = s.farmerAt();
        const now = () => s.khoniTraffic().cars.find((q) => q.id === c.id);
        let least = Infinity;
        const seen = [];
        for (let t = 0; t < 5; t += 0.05) {
          s.khoniPeopleRun(0.04, 0.05);
          const q = now();
          if (!q) break;
          const [dx, dz] = [her.x - q.x, her.z - q.z];
          least = Math.min(least, Math.max(Math.abs(dx * Math.cos(q.yaw) - dz * Math.sin(q.yaw)) - q.wide, Math.abs(dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw)) - q.long));
          if (seen.length < 1 && q.v < 0.05) seen.push({ why: q.why, brake: q.brake });
        }
        // It turned off before it got to her, or there was somebody else in its way first.
        if (!seen.length || (seen[0].why !== 'her' && k < 500)) continue;
        const at = now();
        // Well away, wherever that is not inside a house: refused, she stays in the road.
        const away = [[40, 40], [-40, 40], [40, -40], [-40, -40], [40, 0], [-40, 0], [0, 40], [0, -40]];
        if (!away.some(([x, z]) => s.putHerAt(her.x + x, her.z + z))) continue;
        let went = 0;
        for (let t = 0; t < 20 && went <= 3; t += 0.5) { // there may be a dog there next
          s.khoniPeopleRun(0.49, 0.05);
          const on = now();
          went = on ? Math.hypot(on.x - at.x, on.z - at.z) : 99;
        }
        return { least, seen: seen[0], went };
      }
      return null;
    });
    expect(r).not.toBeNull();
    expect(r.seen.why).toBe('her');
    expect(r.seen.brake).toBeGreaterThan(0.5);
    // It never touched her, and pulled away once she had gone.
    expect(r.least).toBeGreaterThan(0.35);
    expect(r.went).toBeGreaterThan(3);
  });

  test('her own car is stopped behind, gone round, and never driven through', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 11, run: 2 });
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      /* Left standing in the right-hand lane of the main road, in a long
         straight piece of it. */
      const e = s.khoniStreets().edges.filter((k) => k.cls === 'main' && !k.beyond).sort((a, b) => b.pts.length - a.pts.length)[0];
      const i = Math.floor(e.pts.length / 2);
      const [[ax, az], [bx, bz]] = [e.pts[i], e.pts[i + 1]];
      const l = Math.hypot(bx - ax, bz - az);
      const [dx, dz] = [(bx - ax) / l, (bz - az) / l];
      s.board();
      // Right of the way it is drawn is the side for going that way.
      const put = s.putCarAt(ax - dz * e.half * 0.5, az + dx * e.half * 0.5, Math.atan2(dx, dz));
      await new Promise((q) => requestAnimationFrame(() => requestAnimationFrame(q)));
      const c = s.car();
      let least = Infinity;
      let stopped = 0;
      let round = 0;
      // Until somebody has come up behind it and been round, and a while longer.
      for (let t = 0, more = 20; t < 150 && more > 0; t += 0.05) {
        if (stopped && round) more -= 0.05;
        s.khoniPeopleRun(0.04, 0.05);
        for (const q of s.khoniTraffic().cars) {
          const [ux, uz] = [q.x - c.x, q.z - c.z];
          if (Math.hypot(ux, uz) > 7) continue;
          let gap = -Infinity;
          for (const yaw of [q.yaw, q.yaw + Math.PI / 2, c.heading, c.heading + Math.PI / 2]) {
            const [u, v] = [Math.sin(yaw), Math.cos(yaw)];
            const ext = (a, long, wide) => Math.abs((Math.sin(a) * u + Math.cos(a) * v) * long) + Math.abs((Math.cos(a) * u - Math.sin(a) * v) * wide);
            gap = Math.max(gap, Math.abs(ux * u + uz * v) - ext(q.yaw, q.long, q.wide) - ext(c.heading, 1.28, 0.75));
          }
          least = Math.min(least, gap);
          if (q.why === 'hers' && q.v < 0.1) stopped += 1;
          if (q.off > 1 && gap < 1.5) round += 1;
        }
      }
      return { put, least, stopped, round };
    });
    expect(r.put).toBe(true);
    expect(r.stopped).toBeGreaterThan(0);
    expect(r.round).toBeGreaterThan(0);
    expect(r.least).toBeGreaterThan(0);
  });

  test('a car left in somebody\'s way is walked round, not stood against', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 11, run: 4 });
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const out = { met: 0, stood: 0 };
      s.board();
      // It is at the edge of town, and with her in it so is she: nobody is about in a street she is not near.
      let here = false;
      for (let k = 0; k < 400 && !here; k += 1) here = s.putCarAt(-85.1 + (3 + k * 0.06) * Math.cos(k), -12.9 + (3 + k * 0.06) * Math.sin(k), 0);
      out.here = here;
      for (let k = 0; k < 60 && out.met < 10; k += 1) {
        const walking = s.khoniPeople().who.filter((q) => q.do === 'walk' && q.speed > 0.9 && !q.fright);
        const p = walking[(k * 7) % walking.length];
        // Broadside on, across the way they are going.
        if (!s.putCarAt(p.x + Math.sin(p.yaw) * 2.2, p.z + Math.cos(p.yaw) * 2.2, p.yaw + Math.PI / 2)) { s.khoniPeopleRun(1); continue; }
        const c = s.car();
        let still = 0;
        let met = false;
        for (let t = 0; t < 7; t += 0.1) {
          s.khoniPeopleRun(0.09, 0.05);
          const o = s.khoniPeople().who.find((q) => q.id === p.id);
          if (!o || o.do !== 'walk') break;
          const [dx, dz] = [o.x - c.x, o.z - c.z];
          const beside = Math.max(Math.abs(dx * Math.cos(c.heading) - dz * Math.sin(c.heading)) - 0.75, Math.abs(dx * Math.sin(c.heading) + dz * Math.cos(c.heading)) - 1.28);
          if (beside < 0.6) met = true;
          still = beside < 0.6 && o.speed < 0.25 && !o.waiting ? still + 0.1 : 0;
          out.stood = Math.max(out.stood, still);
        }
        if (met) out.met += 1;
      }
      return out;
    });
    expect(r.here).toBe(true);
    expect(r.met).toBeGreaterThan(7);
    /* A moment to see which way there is room, and not all seven seconds of
       walking at it. The longest of ten is mostly under two, and now and then
       over three. */
    expect(r.stood).toBeLessThan(4.5);
  });

  test('nor can she drive through one, but she can always back away', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 11, run: 2 });
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const frame = () => new Promise((q) => requestAnimationFrame(q));
      const from = s.khoniTraffic().parkedAt;
      const out = [];
      for (const p of from) {
        // Up behind one that is parked, with room behind for the run at it.
        const back = 6.5;
        const [x, z] = [p.x - Math.sin(p.yaw) * back, p.z - Math.cos(p.yaw) * back];
        s.board();
        if (!s.putCarAt(x, z, p.yaw)) continue;
        let clear = true;
        for (let d = 1; d < 3; d += 0.5) if (s.carBlockedAt(x + Math.sin(p.yaw) * d, z + Math.cos(p.yaw) * d)) clear = false;
        if (!clear) continue;
        const t0 = performance.now();
        while (performance.now() - t0 < 2500) { s.drive(0, -1); await frame(); }
        const c = s.car();
        const near = Math.hypot(c.x - p.x, c.z - p.z);
        const t1 = performance.now();
        while (performance.now() - t1 < 1800) { s.drive(0, 1); await frame(); }
        s.drive(0, 0);
        const b = s.car();
        out.push({ near, back: Math.hypot(b.x - p.x, b.z - p.z) });
        if (out.length === 2) break;
      }
      /* And one that has only stopped for a moment: the minibus, at its stop,
         from behind it or whichever side there is room to come at it from. */
      const id = s.khoniBus();
      const bus = () => s.khoniTraffic().cars.find((c) => c.id === id);
      for (let t = 0; t < 120 && !(bus()?.stopped > 0.2); t += 0.2) s.khoniPeopleRun(0.19, 0.05);
      const p = bus();
      for (const turn of [0, Math.PI, 0.5, -0.5, Math.PI - 0.5, Math.PI + 0.5]) {
        const yaw = p.yaw + turn;
        if (!s.putCarAt(p.x - Math.sin(yaw) * 6.5, p.z - Math.cos(yaw) * 6.5, yaw)) continue;
        const t0 = performance.now();
        let near = 99;
        while (performance.now() - t0 < 2500 || (near > 4.4 && performance.now() - t0 < 12000 && bus()?.stopped > 0)) { // as long as it takes, where few pictures are drawn
          s.drive(0, -1);
          await frame();
          const [c, b] = [s.car(), bus()];
          if (b?.stopped > 0) near = Math.min(near, Math.hypot(c.x - b.x, c.z - b.z));
        }
        s.drive(0, 0);
        out.push({ near, back: 99, bus: true });
        break;
      }
      return out;
    });
    expect(r.length).toBe(3);
    // She got up to the minibus, too, or it says nothing.
    expect(r[2].near).toBeLessThan(4.5);
    for (const k of r) {
      expect(k.near).toBeGreaterThan(1.9);
      expect(k.back).toBeGreaterThan(k.near + 0.5);
    }
  });

  test('nor through one in a single bound, when the page has stalled for a moment', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 11, run: 2 });
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const frame = () => new Promise((q) => requestAnimationFrame(q));
      s.board();
      const out = [];
      for (const p of s.khoniTraffic().parkedAt) {
        const [dx, dz] = [Math.sin(p.yaw), Math.cos(p.yaw)];
        if (!s.putCarAt(p.x - dx * 6.5, p.z - dz * 6.5, p.yaw)) continue;
        if ([1, 2, 3].some((d) => s.carBlockedAt(p.x - dx * (6.5 - d), p.z - dz * (6.5 - d)))) continue;
        await frame();
        s.drive(0, -1);
        const t0 = performance.now();
        while (performance.now() - t0 < 2500) { /* nothing is drawn, and time goes by */ }
        await frame();
        await frame();
        // How far on she is of where it stands: short of it, or past it.
        const along = () => (s.car().x - p.x) * dx + (s.car().z - p.z) * dz;
        // The first frames after it may have been of the time before.
        for (let i = 0; i < 12 && along() < -6.4; i += 1) await frame();
        s.drive(0, 0);
        // Somebody at its nose, who is waited for: another one, then.
        if (along() < -6.4) continue;
        out.push(along());
        if (out.length === 3) break;
      }
      return out;
    });
    expect(r.length).toBe(3);
    for (const along of r) {
      expect(along).toBeGreaterThan(-6.4); // she did set off
      expect(along).toBeLessThan(-1.9);
    }
  });

  test('the minibus comes in, waits at its stop by the bazaar, and leaves town', async ({ page }) => {
    await among(page, [-118.6, -77.3], { hour: 11, run: 1 });
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const id = s.khoniBus();
      const { stops } = s.khoniTraffic();
      const seen = { id, start: null, stood: 0, gone: false };
      // Three minutes, as a rule; and more behind a cow.
      for (let t = 0; t < 420; t += 0.5) {
        s.khoniPeopleRun(0.49, 0.07);
        const b = s.khoniTraffic().cars.find((c) => c.id === id);
        if (!b) { seen.gone = true; break; }
        seen.start ??= [b.x, b.z];
        // At the stop, and not wherever else it has had to wait for somebody.
        if (b.v < 0.05 && b.stopped > 0.5 && Math.min(...stops.map((q) => Math.hypot(q.x - b.x, q.z - b.z))) < 3) seen.stood += 0.5;
      }
      return seen;
    });
    expect(r.id).not.toBeNull();
    // In from outside the town.
    expect(Math.hypot(r.start[0] + 46, r.start[1] + 30)).toBeGreaterThan(100);
    expect(r.stood).toBeGreaterThan(5);
    expect(r.stood).toBeLessThan(20);
    expect(r.gone).toBe(true);
  });

  /* What it took to bring the whole town to a stop, which it did sometimes
     after five minutes and sometimes after four hours for as long as there had
     been traffic in it: one car at a line with a junction beyond it in its
     pocket, that the one in its way needed. */
  test('a junction is given back by whoever is clear of it, though their way comes round to it again', async ({ page }) => {
    await among(page, [-118.6, -77.3], { hour: 11, run: 1 });
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const seen = { streets: [], late: 0 };
      // The three lanes at the corner of the park, twice, and no other car on them.
      s.khoniTrafficOut(true);
      const id = s.khoniRound('LP1-LP2');
      for (let t = 0; t < 180; t += 0.25) {
        s.khoniPeopleRun(0.24, 0.06);
        const c = s.khoniTraffic().cars.find((q) => q.id === id);
        if (!c || seen.streets.length > 6) break;
        if (c.edge && seen.streets.at(-1) !== c.edge) seen.streets.push(c.edge);
        seen.late += c.late;
      }
      return seen;
    });
    expect(new Set(r.streets.slice(0, 6)).size).toBe(3);
    expect(r.streets.length).toBeGreaterThan(5);
    expect(r.late).toBe(0);
  });

  /* Two vans came nose to nose at the mouth of a lane too narrow for both, and
     stood there for good, with the main road behind them. */
  test('in the narrow lanes nobody meets anybody, and no street is cut off by that', async ({ page }) => {
    await among(page, [-118.6, -77.3], { hour: 11, run: 1 });
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const met = s.khoniMeetings(60);
      const both = [];
      for (let t = 0; t < 150; t += 0.5) {
        s.khoniPeopleRun(0.49, 0.07);
        const { cars } = s.khoniTraffic();
        for (const c of cars) if (c.cls === 'lane' && cars.some((o) => o.edge === c.edge && o.dir !== c.dir)) both.push(c.edge);
      }
      return { met, both, ways: s.khoniLanes() };
    });
    // One lane has traffic both ways, at the end of St. Nino Street: whoever comes out is let out first.
    expect(r.met.length).toBeGreaterThan(1);
    expect(r.met.filter((m) => m.s > 30)).toEqual([]);
    expect(r.both).toEqual([]);
    // Every other one has a way in and a way out, and so has every street.
    expect(r.ways.shared).toEqual(['sw-ninB']);
    expect(r.ways.oneWay.length).toBeGreaterThan(8);
    expect(r.ways.noWayOut).toEqual([]);
    expect(r.ways.noWayIn).toEqual(['sE-sE+']); // that road is one she can go out by, and they do not
  });

  test('nobody waits at a junction with another one in its pocket, and nobody is there all day', async ({ page }) => {
    await among(page, [-118.6, -77.3], { hour: 11, run: 1 });
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const seen = { waits: 0, kept: 0, longest: 0 };
      for (let t = 0; t < 420; t += 0.5) {
        if (t % 90 === 0) s.khoniBus();
        s.khoniPeopleRun(0.49, 0.07);
        for (const c of s.khoniTraffic().cars) {
          seen.longest = Math.max(seen.longest, c.waited);
          if (c.why !== 'junction' || c.v > 0 || c.waited < 0.5 || c.cls === 'turn') continue;
          seen.waits += 1;
          if (c.keeps) seen.kept += 1;
        }
      }
      return { ...seen, uninvited: s.khoniTraffic().uninvited, how: s.khoniTraffic().how };
    });
    expect(r.waits).toBeGreaterThan(50);
    expect(r.kept).toBe(0);
    expect(r.longest).toBeLessThan(150);
    expect(r.uninvited, JSON.stringify(r.how)).toBe(0);
  });

  /* Once in a few hours of it a dog came into the town under a car, or a car on
     top of a dog: each asked after cows and its own kind and not the other. */
  test('nothing comes into the town on top of what is there already', async ({ page }) => {
    test.slow();
    await among(page, [-85.1, -12.9], { hour: 11 });
    const r = await observe(page, 120, 0.07);
    expect(r.born).toBeGreaterThan(100);
    expect(r.onTop).toEqual([]);
    // It is not often that a dog is new, so all of them are, and all the cows: a hundred and fifty times.
    const anew = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const out = { put: 0, under: [] };
      for (let k = 0; k < 150; k += 1) {
        s.khoniStraysAnew(); s.khoniPeopleRun(0.0495, 0.05);
        const { cars } = s.khoniTraffic();
        for (const b of s.khoniStrays()) {
          out.put += 1;
          for (const c of cars) {
            const [dx, dz] = [b.x - c.x, b.z - c.z];
            if (Math.abs(dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)) < c.wide + 1 && Math.abs(dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) < c.long + 1.5) out.under.push(`a ${b.kind} by a ${c.kind}`);
          }
        }
      }
      return out;
    });
    expect(anew.put).toBeGreaterThan(900);
    expect(anew.under).toEqual([]);
  });

  test('few are out at three in the morning, and those have their lights on', async ({ page }) => {
    const about = {};
    for (const [name, hour] of [['midday', 12], ['night', 3]]) {
      const p = await page.context().newPage();
      await among(p, [-85.1, -12.9], { hour, run: 25 });
      about[name] = await p.evaluate(() => {
        const k = window.Farm3DScene.khoniTraffic();
        return { n: k.cars.filter((c) => !c.bus).length, lit: k.cars.filter((c) => c.lights > 0.5).length, all: k.cars.length };
      });
      await p.close();
    }
    expect(about.midday.n).toBeGreaterThan(7);
    expect(about.midday.lit).toBe(0);
    expect(about.night.n).toBeLessThan(5);
    expect(about.night.lit).toBe(about.night.all);
  });

  /* One stood in front of a minibus, on its own way on underneath it, for as
     long as anybody watched. */
  test('a dog that a car is standing waiting for gets up and lets it by', async ({ page }) => {
    await among(page, [-118.6, -77.3], { hour: 11, run: 10 });
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const cars = s.khoniTraffic().cars.map((c) => ({ x: c.x, z: c.z, heading: c.yaw, speed: 0, long: c.long, wide: c.wide }));
      const all = (waited, under) => cars.map((c) => s.khoniDogBefore({ ...c, waited }, under, 15));
      const corner = cars.flatMap((c) => [1, -1].map((side) => s.khoniDogBefore({ ...c, waited: 1 }, true, 15, side * (c.wide + 0.5))));
      return { waited: [...all(1, false), ...all(1, true)], parked: all(0, false), corner };
    });
    expect(r.waited.length).toBeGreaterThan(10);
    /* Up, and out from in front of it, in two seconds as a rule: one in a
       hundred has a wall on either side, or is there again, crossing. */
    const often = (list, is) => list.filter(is).length / list.length;
    expect(often(r.waited, (s) => s > 7)).toBeLessThan(0.15);
    // Nor walking into the side of it at the corner, and out again, and in.
    expect(often(r.corner, (s) => s > 4)).toBeLessThan(0.2);
    // One that is only parked is nothing to get up for.
    expect(often(r.parked, (s) => s > 14)).toBeGreaterThan(0.7);
  });

  test('cows and dogs are loose in it, and it waits for a cow', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 11 });
    const { herd, r } = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const herd = s.khoniStrays().map((b) => b.kind);
      const seen = { walked: 0, lay: 0 };
      const was = new Map();
      for (let t = 0; t < 300 && (seen.walked < 10 || !seen.lay); t += 0.1) {
        s.khoniPeopleRun(0.09, 0.05);
        for (const b of s.khoniStrays()) {
          const p = was.get(b.id);
          if (p) seen.walked += Math.hypot(b.x - p.x, b.z - p.z);
          if (b.lie > 0.5) seen.lay += 1;
          was.set(b.id, b);
        }
      }
      return { herd, r: seen };
    });
    expect(herd.filter((k) => k === 'cow').length).toBeGreaterThan(0);
    expect(herd.filter((k) => k === 'dog').length).toBeGreaterThan(2);
    expect(r.walked).toBeGreaterThan(10);
    expect(r.lay).toBeGreaterThan(0);

    // No car is put down where one is standing.
    expect(await page.evaluate(() => {
      const s = window.Farm3DScene;
      const free = s.khoniStreets().edges.flatMap((e) => e.pts).find(([x, z]) => s.khoniRoom(x, z));
      s.khoniCow(...free, 1);
      return s.khoniRoom(...free);
    })).toBe(false);

    // And one that stops to think in front of a car.
    const w = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const her = s.farmerAt(); // near her, or the cow is tidied away
      let c = null;
      for (let k = 0; k < 400 && !c; k += 1) {
        s.khoniPeopleRun(0.1, 0.05);
        c = s.khoniTraffic().cars.find((q) => q.v > 3 && q.cls !== 'turn' && q.why === '' && q.off === 0 && q.soon
          && Math.hypot(q.soon.x - her.x, q.soon.z - her.z) < 35);
      }
      if (!c) return null;
      const verge = s.khoniStrays().find((b) => b.kind === 'cow');
      s.khoniCow(c.soon.x, c.soon.z, 60);
      const out = { stopped: 0, nearest: Infinity, after: 0 };
      for (let t = 0; t < 60 && !(out.after > 2); t += 0.05) {
        s.khoniPeopleRun(0.049, 0.05);
        const now = s.khoniTraffic().cars.find((q) => q.id === c.id);
        if (!now) break;
        const cow = s.khoniStrays().find((b) => b.kind === 'cow');
        if (out.stopped < 20) out.nearest = Math.min(out.nearest, Math.hypot(cow.x - now.x, cow.z - now.z));
        if (now.v < 0.2 && now.why === 'cow') out.stopped += 1; // and not for somebody crossing first
        if (out.stopped === 20) s.khoniCow(verge.x, verge.z, 5); // and has thought
        /* Going on is going on once it has stood there. One time in six hundred
           it had just let somebody cross, and was slow for the cow's sake for
           two hundredths of a second on its way up to it. */
        if (out.stopped >= 20) out.after = Math.max(out.after, now.v);
      }
      return out;
    });
    expect(w).not.toBeNull();
    expect(w.stopped).toBeGreaterThan(10);
    expect(w.nearest).toBeGreaterThan(2);
    // Then it goes on.
    expect(w.after).toBeGreaterThan(2);
  });

  test('with all of it about, the busiest corners still cost what a phone can pay', async ({ page }) => {
    test.slow(); // forty-eight pictures of a crossroads, and GitHub's machine takes a second to each
    await among(page, [-170.1, -221.7], { hour: 12 });
    const drawn = { near: 0, far: 0 };
    for (const [x, z] of [[-170.1, -221.7], [-55.4, 78.1], [-180.4, -128.4], [-85.1, -12.9]]) {
      await page.evaluate(([a, b]) => window.Farm3DScene.putHerAt(a, b), [x, z]);
      await frames(page, 2);
      const worst = await page.evaluate(([a, b]) => {
        const s = window.Farm3DScene;
        s.khoniPeopleRun(12);
        const most = { calls: 0, triangles: 0 };
        for (let k = 0; k < 12; k += 1) {
          const [u, v] = [Math.sin((k * Math.PI) / 6), Math.cos((k * Math.PI) / 6)];
          const c = s.drawCostFrom([a - u * 8.5, 3.6, b - v * 8.5], [a + u * 3, 1.1, b + v * 3]);
          most.calls = Math.max(most.calls, c.calls);
          most.triangles = Math.max(most.triangles, c.triangles);
        }
        return most;
      }, [x, z]);
      expect(worst.calls, `${x}, ${z}`).toBeLessThan(130);
      expect(worst.triangles, `${x}, ${z}`).toBeLessThan(95_000);
      await frames(page, 2);
      const { shown } = await page.evaluate(() => window.Farm3DScene.khoniTraffic());
      drawn.near += shown.near;
      drawn.far += shown.far;
    }
    // One comes by before long, if there was none just then.
    for (let k = 0; k < 40 && !drawn.near; k += 1) {
      await page.evaluate(() => window.Farm3DScene.khoniPeopleRun(1));
      await frames(page, 1);
      const { shown } = await page.evaluate(() => window.Farm3DScene.khoniTraffic());
      drawn.near += shown.near;
      drawn.far += shown.far;
    }
    // What is a way off is drawn as if it were. How many of each there are is
    // who happens to be out: it was nine and nine, once.
    expect(drawn.near).toBeGreaterThan(0);
    expect(drawn.far).toBeGreaterThan(0);
  });
});

/* What she can do there. The prompt is the page's own button, so it is
   pressed as a player presses it. */
const life = (page) => page.evaluate(() => window.Farm3DScene.khoniLife());
/* Once the button has caught up with where she is. */
const press = async (page) => {
  await frames(page);
  await page.evaluate(() => document.getElementById('actionPrompt').click());
};

/** Puts her in front of somebody doing one of `kinds`, near enough to talk
    and looking at them. Their id, or null if there was nobody. */
const upTo = (page, kinds, not = []) => page.evaluate(([list, no]) => {
  const s = window.Farm3DScene;
  for (let k = 0; k < 20; k += 1) {
    for (const p of s.khoniPeople().who) {
      if (!list.includes(p.do) || no.includes(p.id) || p.passing || p.rising || p.onRoad) continue;
      for (const d of [1.1, 1.4, 1.6]) {
        const [x, z] = [p.x + Math.sin(p.yaw) * d, p.z + Math.cos(p.yaw) * d];
        if (s.putHerAt(x, z, Math.atan2(p.x - x, p.z - z)) && s.khoniLife().target?.person === p.id) return p.id;
      }
    }
    s.khoniPeopleRun(1);
  }
  return null;
}, [kinds, not]);
const personNow = (page, id) => page.evaluate((i) => window.Farm3DScene.khoniPeople().who.find((p) => p.id === i) ?? null, id);

/* An errand of a known kind, to a gate that is a known way from (x, z). */
const errandTo = (page, more, [x, z]) => page.evaluate(([e, a, b]) => {
  const s = window.Farm3DScene;
  const place = s.khoniPlaces().filter((p) => p.home).sort((p, q) => Math.abs(Math.hypot(p.x - a, p.z - b) - 40) - Math.abs(Math.hypot(q.x - a, q.z - b) - 40))[0];
  return { place, taken: window.Farm3DBridge.khoni.take({ who: 'Natela', ka: 'ნათელა', sort: 'bebia', pay: 30, place: place.id, where: place.where, ...e }) };
}, [more, x, z]);

test.describe('Khoni: on a phone', () => {
  test('out of town, nothing of it is left on the graphics card, nor of the country in town', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await load(page);
    const kept = () => page.evaluate(() => window.Farm3DScene.drawCost().geometries);
    await page.evaluate(() => window.Farm3DScene.travel('farm'));
    await frames(page, 4);
    const before = await kept();
    await page.evaluate(() => window.Farm3DScene.travel('khoni'));
    await frames(page, 4);
    const there = await kept();
    expect(there).toBeGreaterThan(40);
    await page.evaluate(() => window.Farm3DScene.travel('farm'));
    await frames(page, 4);
    // Each time only what is in sight there, and none of the other.
    expect(await kept()).toBeLessThan(before * 1.15);

    // And it is all there again next time.
    await page.evaluate(() => window.Farm3DScene.travel('khoni'));
    await frames(page, 4);
    expect((await page.evaluate(() => window.Farm3DScene.drawCost())).triangles).toBeGreaterThan(20_000);
    expect(await kept()).toBeLessThan(there * 1.15);
  });

  test('of the ground, only what is in the picture is drawn', async ({ page }) => {
    await among(page, [0, 0], { hour: 12 });
    // Up at the sky, from the middle of town, and then straight down at it.
    const [up, down, whole] = await page.evaluate(() => {
      const s = window.Farm3DScene;
      s.khoniFolkOut(true); // who are not ground, and there are more of them some days
      s.khoniTrafficOut(true);
      return [s.drawCostFrom([0, 60, 0], [0, 200, 1]).triangles, s.drawCostFrom([0, 60, 0], [0, 0, 1]).triangles, s.khoni().ground];
    });
    expect(whole).toBeGreaterThan(12_000);
    expect(up).toBeLessThan(whole * 0.6);
    expect(down).toBeGreaterThan(up);
  });

  test('she stands on the street, with a shade at her feet like anybody else', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 12 });
    // Clear of the tarmac, which is six centimetres up from the ground it is laid on.
    const feet = await page.evaluate(() => window.Farm3DScene.farmerFeet());
    expect(feet).toBeGreaterThan(0.055);
    expect(feet).toBeLessThan(0.09);
    const shades = () => page.evaluate(() => {
      const [people, cars] = [window.Farm3DScene.khoniPeople(), window.Farm3DScene.khoniTraffic()];
      return [people.drawn, people.patches - people.drawn, cars.shades - cars.shown.near - cars.shown.far];
    });
    // Hers is laid down as the picture is drawn, and there may not have been one since.
    await expect.poll(async () => (await shades()).slice(1)).toEqual([1, 1]);
    expect((await shades())[0]).toBeGreaterThan(2);
    // Behind the wheel there are no feet to have one.
    await page.evaluate(() => {
      const [s, c] = [window.Farm3DScene, window.Farm3DScene.car()];
      s.putHerAt(c.x + Math.cos(c.heading) * 1.7, c.z - Math.sin(c.heading) * 1.7);
      s.board();
    });
    await expect.poll(async () => (await shades()).slice(1)).toEqual([0, 1]);
  });
});

test.describe('Khoni: living there', () => {
  test('somebody she speaks to stops, turns to her, answers, and then goes on', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 15 });
    /* Read and pressed in the one instant: somebody walking does not wait to
       be spoken to, and on a slow machine is gone by the next. */
    let met = null;
    for (let k = 0; k < 12 && !met; k += 1) {
      expect(await upTo(page, ['walk'])).not.toBeNull();
      met = await page.evaluate(async () => {
        const s = window.Farm3DScene;
        const button = document.getElementById('actionPrompt');
        for (let i = 0; i < 30; i += 1) {
          await new Promise((q) => requestAnimationFrame(q));
          const { target } = s.khoniLife();
          if (button.hidden || target?.what !== 'talk' || button.textContent !== target.label) continue;
          // Nobody stops in the middle of a road to talk. Somebody else, then.
          if (s.khoniPeople().who.find((p) => p.id === target.person)?.crossing) return null;
          button.click();
          const label = button.textContent;
          const { said } = s.khoniLife();
          /* And what they do in the next second and a bit, before the page has
             gone on without the test for longer than it takes to say. */
          const her = s.farmerAt();
          s.khoniPeopleRun(1.2);
          return { id: target.person, label, said, her, there: s.khoniPeople().who.find((p) => p.id === target.person) };
        }
        return null;
      });
    }
    expect(met).not.toBeNull();
    expect(met.label).toMatch(/^💬 Talk to \S+/);
    const id = met.id;
    const name = met.label.replace('💬 Talk to ', '');
    const said = met;
    expect(said.said.name).toBe(name);
    expect(said.said.ka).toBe('გამარჯობა!');
    expect(said.said.text).toMatch(/^Hello! .{8,}/);
    // Said out loud as well, in words a reader in English can say.
    await expect(page.locator('#townSaid')).toHaveText(`${name}: ${said.said.text}`);
    await expect(page.locator('.speech-said .ka')).toHaveAttribute('lang', 'ka');

    const { her, there } = met;
    expect(there.speed).toBeLessThan(0.1);
    expect(Math.cos(Math.atan2(her.x - there.x, her.z - there.z) - there.yaw)).toBeGreaterThan(0.95);
    // Not kept there: on their way again when they have said it.
    // Which takes one or two of them a while, round her on a narrow pavement.
    const gone = await page.evaluate(([i, x, z]) => {
      const s = window.Farm3DScene;
      for (let k = 0; k < 12; k += 1) {
        s.khoniPeopleRun(4);
        const p = s.khoniPeople().who.find((q) => q.id === i);
        if (!p || Math.hypot(p.x - x, p.z - z) > 3 || p.do !== 'walk') return (k + 1) * 4;
      }
      return null;
    }, [id, there.x, there.z]);
    expect(gone).not.toBeNull();
  });

  test('whoever the button names stays in reach a moment longer than their feet do', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 15 });
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const person = () => s.khoniLife().target?.person ?? null;
      for (let k = 0; k < 20; k += 1) {
        for (const p of s.khoniPeople().who) {
          if (p.passing || p.rising || p.onRoad) continue;
          const [u, v] = [Math.sin(p.yaw), Math.cos(p.yaw)];
          const back = Math.atan2(-u, -v);
          // Well out of reach from where she is going to be, and then in it, and then there.
          if (!s.putHerAt(p.x + u * 3, p.z + v * 3, back) || person() !== null) continue;
          if (!s.putHerAt(p.x + u * 1.4, p.z + v * 1.4, back) || person() !== p.id) continue;
          s.putHerAt(p.x + u * 3, p.z + v * 3, back);
          const still = person() === p.id;
          const [px, pz] = [p.x, p.z];
          await new Promise((q) => setTimeout(q, 1700));
          // She is in front of them, and they may have been on their way: then it was them that came.
          const now = s.khoniPeople().who.find((q) => q.id === p.id);
          if (now && Math.hypot(now.x - px, now.z - pz) > 0.3) continue;
          return { still, later: person() === p.id };
        }
        s.khoniPeopleRun(1);
      }
      return null;
    });
    expect(r).toEqual({ still: true, later: false });
  });

  test('before long somebody asks for something, and it can be taken on or left', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 15, inventory: { wheat: 40, corn: 40, carrot: 40, pumpkin: 40, milk: 0, egg: 0, wool: 0 } });
    const met = [];
    const ask = async () => {
      for (let k = 0; k < 8; k += 1) {
        const id = await upTo(page, ['talk', 'sit', 'gate', 'wait', 'keep', 'walk'], met);
        expect(id).not.toBeNull();
        met.push(id);
        await press(page);
        const l = await life(page);
        if (l.offer) return l;
      }
      return null;
    };
    const first = await ask();
    expect(first).not.toBeNull();
    // What is asked is what is said: how much of it, and what it pays.
    expect(first.said.text).toContain(`${first.offer.pay} coins`);
    expect(first.said.text).toContain(first.offer.where);
    await frames(page);
    await expect(page.locator('#actionPrompt')).toHaveText(/^👍 Yes/);
    // Walked away from, it is not hers.
    await page.evaluate(() => window.Farm3DScene.putHerAt(-85.1, -12.9));
    expect((await life(page)).offer).toBeNull();
    expect((await readSave(page)).errand).toBeNull();

    const next = await ask();
    expect(next).not.toBeNull();
    await press(page);
    const saved = (await readSave(page)).errand;
    expect(saved.pay).toBe(next.offer.pay);
    expect(saved.place).toBe(next.offer.place);
    const places = await page.evaluate(() => window.Farm3DScene.khoniPlaces());
    expect(places.map((p) => p.id)).toContain(saved.place);
    // No goods this farm could not bring: it has no animals, so it is something that grows.
    if (saved.kind === 'fetch') expect(await page.evaluate(() => Object.keys(window.Farm3DBridge.CROPS))).toContain(saved.good);
    await frames(page);
    await expect(page.locator('#errandNote')).toBeVisible();
    await expect(page.locator('#errandNote')).toContainText(saved.who);
    // One at a time: nobody asks for a second.
    for (let k = 0; k < 4; k += 1) {
      met.push(await upTo(page, ['talk', 'sit', 'gate', 'wait', 'walk'], met));
      await press(page);
      expect((await life(page)).offer).toBeNull();
    }
    // And it can be given back.
    await page.getByRole('button', { name: /^Give up the errand/ }).click();
    await expect(page.locator('#errandNote')).toBeHidden();
    expect((await readSave(page)).errand).toBeNull();
  });

  test('what was asked for is waited for at the gate, handed over, and paid for once', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 11, coins: 500, inventory: { wheat: 0, corn: 0, carrot: 3, pumpkin: 0, milk: 0, egg: 0, wool: 0 } });
    const { place, taken } = await errandTo(page, { kind: 'fetch', good: 'carrot', qty: 5 }, [-85.1, -12.9]);
    expect(taken).toBe(true);
    // The town is told of it as it is on the way in: here, by coming in again.
    const stand = async () => {
      await page.evaluate(() => { const s = window.Farm3DScene; s.travel('farm'); s.travel('khoni'); });
      await page.evaluate(([x, z]) => { const s = window.Farm3DScene; for (let r = 6; r < 14; r += 0.5) for (let a = 0; a < 6.2; a += 0.4) if (s.putHerAt(x + Math.sin(a) * r, z + Math.cos(a) * r)) return; }, [place.x, place.z]);
      await frames(page, 2);
      await page.evaluate(() => window.Farm3DScene.khoniPeopleRun(25));
      return page.evaluate(() => {
        const s = window.Farm3DScene;
        const { waitingAt: w, waiting } = s.khoniLife();
        for (let r = 0.8; r < 2; r += 0.2) for (let a = 0; a < 6.2; a += 0.4) if (s.putHerAt(w.x + Math.sin(a) * r, w.z + Math.cos(a) * r, a + Math.PI)) return { waiting, who: s.khoniPeople().who.find((p) => p.id === waiting) };
        return null;
      });
    };
    // What she has with her is what counts, not what is in the storehouse.
    await page.evaluate(() => window.Farm3DBridge.load.take());
    let there = await stand();
    expect(there.who).toMatchObject({ do: 'meet', sort: 'bebia', name: 'Natela' });
    // Every time, and there when she comes: they said so.
    expect(await page.evaluate(([x, z]) => { const s = window.Farm3DScene; let n = 0; for (let k = 0; k < 14; k += 1) { s.travel('farm'); s.travel('khoni'); for (let a = 0; a < 6.2; a += 0.4) if (s.putHerAt(x + Math.sin(a) * 7, z + Math.cos(a) * 7)) break; s.khoniPeopleRun(3); if (s.khoniLife().waiting !== null) n += 1; } return n; }, [place.x, place.z])).toBe(14);
    there = await stand();
    expect(Math.hypot(there.who.x - place.x, there.who.z - place.z)).toBeLessThan(1.5);
    expect(there.who.onRoad).toBe(false);
    // Three of five is not five.
    expect((await life(page)).target.label).toContain('3 of 5');
    await frames(page);
    await press(page);
    expect((await readSave(page)).errand).not.toBeNull();
    expect((await readSave(page)).inventory.carrot).toBe(3);

    // Nor is it paid by asking the till directly.
    expect(await page.evaluate(() => window.Farm3DBridge.khoni.finish())).toBeNull();
    expect((await readSave(page)).coins).toBe(500);

    await page.evaluate(() => { const b = window.Farm3DBridge; b.load.putBack(); b.load.unloadCar(); b.getState().inventory.carrot = 7; });
    there = await stand();
    await page.evaluate(() => window.Farm3DBridge.load.unloadCar());
    expect((await life(page)).target.label).toBe('🏠 The 5 carrots: still at home');
    await frames(page);
    await press(page);
    expect((await readSave(page)).errand).not.toBeNull();
    // In the car, and the car somewhere else, is not here either.
    await page.evaluate(() => window.Farm3DBridge.load.stow(true));
    expect((await life(page)).target.label).toBe('🚗 The 5 carrots: in the car');
    await page.evaluate(() => { const b = window.Farm3DBridge; b.load.unloadCar(); b.load.take(); });
    await frames(page);
    await expect(page.locator('#actionPrompt')).toHaveText('🥕 Hand over the 5 carrots');
    // Twice, as fast as a double tap: paid once.
    await page.evaluate(() => { const b = document.getElementById('actionPrompt'); b.click(); b.click(); });
    const done = await readSave(page);
    expect(done.errand).toBeNull();
    expect(done.inventory.carrot).toBe(2);
    expect(done.coins).toBe(530);
    expect(done.stats.errandsRun).toBe(1);
    expect((await life(page)).said.text).toContain('30 coins');
  });

  test('something to be taken across town is carried there in her arms', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 11 });
    expect((await life(page)).parcel).toBe(false);
    const { place } = await errandTo(page, { kind: 'carry', thing: 'a jar of tkemali', emoji: '🫙' }, [-85.1, -12.9]);
    await frames(page, 3);
    expect(await life(page)).toMatchObject({ parcel: true, clip: 'hold' });
    await expect(page.locator('#errandNote')).toContainText('🫙 → Natela');
    // Not out in the country, and not at the wheel.
    await page.evaluate(() => window.Farm3DScene.travel('farm'));
    await frames(page, 3);
    expect((await life(page)).parcel).toBe(false);
    await expect(page.locator('#errandNote')).toContainText('in Khoni');
    await page.evaluate(([x, z, yaw]) => {
      const s = window.Farm3DScene;
      s.travel('khoni');
      for (const d of [1.2, 0.8, 1.6, 0]) if (s.putHerAt(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d)) return;
    }, [place.x, place.z, place.yaw]);
    await frames(page, 3);
    await expect(page.locator('#actionPrompt')).toHaveText('🫙 Hand over the jar of tkemali');
    await press(page);
    await frames(page, 3);
    expect((await life(page)).parcel).toBe(false);
    expect((await readSave(page)).coins).toBe(130);
  });

  test('an errand is still there after a reload, and a made-up one is not', async ({ page, browser }) => {
    test.slow(); // three games are started for it
    const good = { kind: 'fetch', good: 'egg', qty: 3, pay: 24, who: 'Otar', ka: 'ოთარი', sort: 'papa', place: 'church', where: 'St. George’s' };
    const asked = async (errand) => {
      /* A browser of its own each: as a tab shuts it puts its own game by, and that has
         been known to come after the next one had been given its. */
      const context = await browser.newContext();
      const p = await context.newPage();
      await load(p, makeSave({ errand }));
      const got = await p.evaluate(() => window.Farm3DBridge.khoni.errand());
      const note = await p.locator('#errandNote').textContent();
      const shown = await p.locator('#errandNote').isVisible();
      await context.close();
      return { got, note, shown };
    };
    const kept = await asked(good);
    expect(kept.got).toMatchObject({ ...good, have: 0, ready: false });
    expect(kept.shown).toBe(true);
    expect(kept.note).toContain('0/3 → Otar');
    const spoilt = await asked({ ...good, pay: 1e9 });
    expect(spoilt.got).toBeNull();
    expect(spoilt.shown).toBe(false);
    // The rest by the same sieve, without starting the game for each.
    await load(page, makeSave());
    for (const bad of [{ pay: 1e9 }, { pay: 1.5 }, { good: 'gold' }, { good: '__proto__' }, { qty: 0 }, { qty: -3 }, { who: 'x'.repeat(200) }, { who: { a: 1 } }, { kind: 'steal' }]) {
      expect(await page.evaluate((e) => window.Farm3DBridge.khoni.take(e), { ...good, ...bad }), JSON.stringify(bad)).toBe(false);
    }
    expect(await page.evaluate((e) => window.Farm3DBridge.khoni.take(e), good)).toBe(true);
  });

  test('the bazaar pays a quarter more than the gate, and three quarters more for one thing a day', async ({ page }) => {
    const price = { wheat: 3, greens: 5, corn: 6, cucumber: 8, carrot: 10, tomato: 13, pumpkin: 16, aubergine: 20, milk: 9, egg: 5, wool: 14 };
    const goods = Object.fromEntries(Object.keys(price).map((key) => [key, 10]));
    // As many days as there are goods: every one of them wished for, once.
    // With every award won already, or some of what comes in is prizes.
    const awards = [...fs.readFileSync('script.js', 'utf8').matchAll(/^    id: '(\w+)', emoji/gm)].map((m) => m[1]);
    expect(awards.length).toBeGreaterThan(12); // all of them, however many that is by now
    await among(page, [-85.1, -12.9], { hour: 12, inventory: goods, coins: 0, unlockedAchievements: awards });
    const pays = await page.evaluate((all) => {
      const b = window.Farm3DBridge;
      const st = b.getState();
      const out = [];
      b.load.unloadCar(); // which she had come in with
      for (let day = 1; day <= Object.keys(all).length; day += 1) {
        st.day = day;
        Object.assign(st.inventory, all);
        const { key } = b.khoni.wish();
        // None of it for what is at home; all of it for what is in the car.
        const nothing = b.khoni.sell(true);
        b.load.stow(true);
        out.push({ key, nothing, worth: b.load.worth(true), paid: b.khoni.sell(true) });
      }
      st.day = 1;
      Object.assign(st.inventory, all);
      return out;
    }, goods);
    const sum = (wish) => 10 * Object.entries(price).reduce((n, [key, each]) => n + Math.round(each * (key === wish ? 1.75 : 1.25)), 0);
    for (const { key, nothing, worth, paid } of pays) expect({ nothing, worth, paid }, key).toEqual({ nothing: 0, worth: sum(key), paid: sum(key) });
    expect(new Set(pays.map((p) => p.key)).size).toBe(Object.keys(price).length);

    // At a stall, with somebody behind it; and nowhere else.
    const at = await page.evaluate(() => {
      const s = window.Farm3DScene;
      window.Farm3DBridge.load.take();
      const { stalls } = s.khoniCentre();
      s.putHerAt(stalls[0].buyer.x, stalls[0].buyer.z);
      s.khoniPeopleRun(20);
      for (const q of stalls) {
        const keeper = s.khoniSpots().find((k) => k.kind === 'sell' && k.by !== null && Math.hypot(k.x - q.seller.x, k.z - q.seller.z) < 0.1);
        if (keeper && s.putHerAt(q.buyer.x, q.buyer.z, q.buyer.yaw)) return s.khoniLife().target;
      }
      return null;
    });
    expect(at.what).toBe('sell');
    await frames(page);
    await expect(page.locator('#actionPrompt')).toHaveText(/^🧺 Sell it all for \d+💰$/);
    const says = Number((await page.locator('#actionPrompt').textContent()).match(/\d+/)[0]);
    const before = (await readSave(page)).coins;
    await press(page);
    const after = await readSave(page);
    expect(after.coins - before).toBe(says);
    // An armful, and it was the dearest; what is at home is there still.
    const gone = Object.entries(after.inventory).map(([key, n]) => [key, 10 - n]);
    expect(gone.reduce((n, [, q]) => n + q, 0)).toBe(24);
    expect(Math.min(...gone.filter(([, q]) => q).map(([key]) => price[key]))).toBeGreaterThan(9);
    await frames(page);
    expect((await life(page)).target?.what).not.toBe('sell');
  });

  test('she can sit on a bench, keeps her place, and gets up when she is asked to move', async ({ page }) => {
    await among(page, [-85.1, -12.9], { hour: 15 });
    const tried = [];
    const upToOne = () => page.evaluate((not) => {
      const s = window.Farm3DScene;
      for (const k of s.khoniSpots()) {
        if (k.kind !== 'sit' || k.by !== null || k.coming || not.includes(k.id)) continue; // nobody on the way to it, who would be there first
        if (!s.putHerAt(k.stand.x, k.stand.z, k.yaw + Math.PI)) continue;
        if (s.khoniLife().target?.spot === k.id) return k;
      }
      return null;
    }, tried);
    let asked = await upToOne();
    expect(asked).not.toBeNull();
    await frames(page);
    /* Somebody going by may have a word with her first, and then the button is about them. Or
       sit down at the other end and stay, and then it is for as long as they do: so after six
       looks at it she goes to another bench, as anybody would. */
    let looks = 0;
    await expect.poll(async () => {
      if (await page.locator('#actionPrompt').textContent() === '🪑 Sit down') { looks = 0; await press(page); } else if (!(await page.evaluate(() => window.Farm3DScene.khoniLife().spot)) && (looks += 1) > 6) { looks = 0; tried.push(asked.id); asked = (await upToOne()) ?? asked; }
      return page.evaluate(() => window.Farm3DScene.khoniLife().seated);
    }, { timeout: 40_000 }).toBeTruthy();
    // Or have set out for that end of the bench, and then she has the other.
    const spot = (await page.evaluate(() => window.Farm3DScene.khoniSpots())).find((k) => k.by === 'her');
    expect(Math.hypot(asked.x - spot.x, asked.z - spot.z)).toBeLessThan(1.4);
    const her = await page.evaluate(() => window.Farm3DScene.farmerAt());
    expect(Math.hypot(her.x - spot.x, her.z - spot.z)).toBeLessThan(0.01);
    await frames(page, 3);
    expect((await life(page)).clip).toBe('sit');
    // There is a wall behind most seats, and the camera is not in it.
    await page.waitForFunction((k) => {
      const v = window.Farm3DScene.khoniView();
      const front = (v.from.x - k.x) * Math.sin(k.yaw) + (v.from.z - k.z) * Math.cos(k.yaw);
      return v.clear > 0.99 && v.distance > 4 && front > 2;
    }, spot, { timeout: 15_000 });
    // Nobody sits in her lap, however long she stays.
    await page.evaluate(() => window.Farm3DScene.khoniPeopleRun(90, 0.09));
    const seats = await page.evaluate(() => window.Farm3DScene.khoniSpots());
    expect(seats.find((k) => k.id === spot.id).by).toBe('her');
    const near = await page.evaluate(([x, z]) => Math.min(...window.Farm3DScene.khoniPeople().who.map((p) => Math.hypot(p.x - x, p.z - z))), [her.x, her.z]);
    expect(near).toBeGreaterThan(0.5);
    // Up, by the stick, and standing somewhere she can stand.
    await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const t0 = performance.now();
      while (performance.now() - t0 < 900) { s.drive(0, 1); await new Promise((r) => requestAnimationFrame(r)); }
      s.drive(0, 0);
    });
    await frames(page, 3);
    const up = await life(page);
    expect(up.spot).toBeNull();
    expect((await page.evaluate(() => window.Farm3DScene.khoniSpots())).find((k) => k.id === spot.id).by).toBeNull();
    const [x, z] = await page.evaluate(() => { const a = window.Farm3DScene.farmerAt(); return [a.x, a.z]; });
    expect(await page.evaluate(([a, b]) => window.Farm3DScene.khoniHit(a, b, 0.2), [x, z])).toBeNull();
  });

  for (const kept of [null, 'nose']) test(`the minibus comes when it is waved for, waits for her, and takes her home${kept ? ', where the car has been in the garage all along' : ''}`, async ({ page }) => {
    await among(page, [-118.6, -77.3], { hour: 2, run: 1 });
    await page.evaluate((k) => { state.garaged = k; }, kept);
    // Two in the morning, when none would be running.
    await page.evaluate(() => {
      const s = window.Farm3DScene;
      const { stop } = s.khoniCentre();
      for (let r = 0.5; r < 3; r += 0.3) for (let a = 0; a < 6.2; a += 0.4) if (s.putHerAt(stop.x + Math.sin(a) * r, stop.z + Math.cos(a) * r, a) && s.khoniLife().target?.what === 'wave') return;
    });
    await frames(page);
    await expect(page.locator('#actionPrompt')).toHaveText('🚐 Wave for the minibus');
    await press(page);
    const bus = await page.evaluate(() => {
      const s = window.Farm3DScene;
      let t = 0;
      const now = () => s.khoniTraffic().cars.find((c) => c.bus);
      for (; t < 80 && !(now()?.stopped > 0.3); t += 0.25) s.khoniPeopleRun(0.24, 0.05);
      const b = now();
      if (!b) return null;
      // Over to its door, on whichever side there is somewhere to stand.
      let on = false;
      for (const side of [-1, 1]) for (const d of [1.7, 2.1, 2.5]) if (!on) on = s.putHerAt(b.x + Math.cos(b.yaw) * d * side, b.z - Math.sin(b.yaw) * d * side) && s.khoniLife().target?.what === 'answer';
      // It does not go without her.
      s.khoniPeopleRun(15, 0.05);
      return { t, on, still: s.khoniLife().target?.what, stopped: now()?.stopped };
    });
    expect(bus).not.toBeNull();
    expect(bus.t).toBeLessThan(45);
    expect(bus.on).toBe(true);
    expect(bus.stopped).toBeGreaterThan(12);
    expect(bus.still).toBe('answer'); // and it asks her where to
    await frames(page);
    await expect(page.locator('#answers button')).toHaveCount(2); // the bus station, or home
    await page.evaluate(() => document.querySelector('#answers button[data-key="home"]').click());
    await frames(page);
    expect(await page.evaluate(() => [window.Farm3DScene.place(), window.Farm3DScene.atHome()])).toEqual(['khoni', true]);
    const home = await page.evaluate(() => ({ her: window.Farm3DScene.farmerAt(), car: window.Farm3DScene.car() }));
    // The car is home too, and she is beside it and not in it: or beside where it stands when it is out.
    const drive = await page.evaluate(() => window.Farm3DScene.nino7At(0.1, 2.4));
    expect(await page.evaluate(() => window.Farm3DScene.garage().car)).toBe(!!kept);
    expect(await page.evaluate(() => state.garaged)).toBe(kept);
    if (!kept) expect(Math.hypot(home.car.x - drive[0], home.car.z - drive[1])).toBeLessThan(0.1);
    expect(Math.hypot(home.her.x - drive[0], home.her.z - drive[1])).toBeGreaterThan(1.2);
    expect(Math.hypot(home.her.x - drive[0], home.her.z - drive[1])).toBeLessThan(3);
    if (kept) return;
    await frames(page);
    await expect(page.locator('#actionPrompt')).toHaveText(/Take the car out|Load up/);
  });

  test('on a phone, what is said fits in the picture, and the errand goes beside the map', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await among(page, [-85.1, -12.9], { hour: 15 });
    const met = [];
    for (let k = 0; k < 4; k += 1) {
      met.push(await upTo(page, ['talk', 'sit', 'gate', 'walk', 'wait'], met));
      await press(page);
      await frames(page, 12);
      const box = await page.evaluate(() => {
        const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
        const over = (a, b) => +getComputedStyle(document.querySelector(a)).zIndex - +getComputedStyle(document.querySelector(b)).zIndex;
        const button = document.getElementById('actionPrompt');
        button.hidden = false;
        button.textContent = '🧺 Something much longer than a button ought to say';
        return { said: r('.speech-said'), scene: r('#farmScene'), map: r('#townMap'), stick: r('#driveStick'), button: r('#actionPrompt'), over: over('.speech-said', '#townMap') };
      });
      // Read over the map if it comes to that, not under it; and no button is
      // so long that the stick is on top of it.
      expect(box.over).toBeGreaterThan(0);
      expect(box.button[0]).toBeGreaterThan(box.stick[2]);
      expect(box.said[2] - box.said[0]).toBeGreaterThan(60);
      expect(box.said[0]).toBeGreaterThanOrEqual(box.scene[0]);
      expect(box.said[1]).toBeGreaterThanOrEqual(box.scene[1]);
      expect(box.said[2]).toBeLessThanOrEqual(box.scene[2]);
      expect(box.said[3]).toBeLessThanOrEqual(box.scene[3]);
    }
    await errandTo(page, { kind: 'carry', thing: 'a jar of tkemali', emoji: '🫙' }, [-85.1, -12.9]);
    await frames(page, 3);
    const drop = await page.locator('.errand-drop').boundingBox();
    expect(drop.width).toBeGreaterThanOrEqual(44);
    expect(drop.height).toBeGreaterThanOrEqual(44);
    const note = await page.locator('#errandNote').boundingBox();
    const map = await page.locator('#townMap').boundingBox();
    // Where the street's name would be, which is not said meanwhile.
    expect(note.x + note.width).toBeLessThanOrEqual(map.x);
    await expect(page.locator('.street-name')).toBeHidden();
  });
});
