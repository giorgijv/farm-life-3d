import { test, expect } from '@playwright/test';

/* Khoni's bus station: the block the map has its pin in (khonimap.js), what
   stands in it (station.js), and the minibuses that call there (traffic.js). */

const SAVE_KEY = 'farmLife3dSave_v1';
const makeSave = (more = {}) => ({
  coins: 100, day: 1, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
const frames = (page, n = 3) => page.evaluate((k) => new Promise((done) => { const tick = () => (k-- > 0 ? requestAnimationFrame(tick) : done()); tick(); }), n);

async function load(page, { hour = 12, ...save } = {}) {
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave(save)]);
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(() => window.Farm3DScene.solidsReady());
  await page.evaluate((h) => Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => h, set() {}, enumerable: true, configurable: true }), hour);
}

/** On foot on the platform, or at another place in the yard. */
async function atStation(page, { from = null, run = 1, ...save } = {}) {
  await load(page, save);
  await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); });
  expect(await page.evaluate((p) => { const s = window.Farm3DScene; const { x, z } = s.khoniCentre().station; return p ? s.putHerAt(...p) : s.putHerAt(x, z); }, from)).toBe(true);
  await frames(page, 2);
  if (run) await page.evaluate((t) => { window.Farm3DScene.khoniPeopleRun(t); }, run);
}

test.describe('The bus station: the ground', () => {
  test('is where the pin is on the map, off the street the map says it is off, and nobody’s house has moved for it', async ({ page }) => {
    await load(page);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const streets = s.khoniStreets();
      return { streets: { ...streets, edges: streets.edges.filter((e) => !e.beyond) }, pin: s.khoniPlaceName(-114.3, -121.6), homes: s.khoniHomes(), station: s.khoniCentre().station, places: s.khoniCentre().places.map((p) => p.id), said: s.khoniPlaces().map((p) => p.where), past: [[-120, -120], [-120, -40], [-99, 100], [90, 170], [-141, -151]].map((p) => s.khoniPast(...p)) };
    });
    // The point of the pin, on the second map laid over the first.
    expect(r.pin).toEqual({ id: 'station', ka: 'ავტოსადგური', en: 'Bus station' });
    expect(r.places).toEqual(expect.arrayContaining(['station', 'flatsC']));
    expect(r.streets.edges.filter((e) => e.name === 'kakabadze').length).toBe(5);
    // And everybody has a name for every place there.
    expect(r.said.filter((w) => /undefined/.test(w))).toEqual([]);
    expect(r.said).toContain('the ticket office at the bus station');
    /* What it adds to the town is one corner of it, and the street there. */
    expect(r.past[0]).toBe(0);
    expect(r.past[1]).toBeGreaterThan(20);
    expect(r.past[2]).toBeGreaterThan(1);
    expect(r.past.slice(3)).toEqual([0, 0]);
    /* Every house but one stands where it did, by a sum over all of them that
       was taken before there was a station; and Gela's, next door to number 7,
       which has been turned round since to open on her street. */
    const old = r.homes.filter((h) => h.id < 1000);
    expect(old.length).toBe(116);
    expect(old.filter((k) => k.moved).map((k) => k.who)).toEqual(['gela']);
    expect(old.filter((k) => !k.moved).reduce((a, k) => a + Math.round(k.x * 100) * (k.id + 1) + Math.round(k.z * 100) * (k.id + 7), 0)).toBe(16203868);
    expect(r.homes.length - old.length).toBeGreaterThan(4);
  });

  test('she can walk from the street to the platform, the ticket office and every kiosk, and not out of town', async ({ page }) => {
    await atStation(page);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const { station, places } = s.khoniCentre();
      const w = s.khoniWalks();
      const near = (x, z) => w.nodes.reduce((a, n) => Math.min(a, n[2] ? Math.hypot(n[0] - x, n[1] - z) : 99), 99);
      const door = places.find((p) => p.id === 'station').door;
      const seats = s.khoniCentre().seats.filter((q) => q.stop && Math.hypot(q.x - station.x, q.z - station.z) < 14);
      return { lost: w.lostAt, station: near(station.x, station.z), door: near(door.x, door.z), seats: seats.length, sits: seats.map((q) => near(q.x + Math.sin(q.yaw) * 0.7, q.z + Math.cos(q.yaw) * 0.7)) };
    });
    expect(r.lost).toEqual([]);
    expect(r.station).toBeLessThan(1.8);
    expect(r.door).toBeLessThan(0.6);
    expect(r.seats).toBe(4);
    for (const d of r.sits) expect(d).toBeLessThan(1.8);
    /* The new corner of the town has a corner of its own to it: held against
       each side of it, she goes along it and never over. */
    const out = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const seen = [];
      // The stick held so that she goes that way on the ground, however the camera is.
      const push = (yaw) => { const c = -s.cameraYaw(); const [x, z] = [Math.sin(yaw), Math.cos(yaw)]; s.drive(x * Math.cos(c) + z * Math.sin(c), z * Math.cos(c) - x * Math.sin(c)); };
      const { west, core } = s.khoniStreets();
      for (const [x, z, yaw] of [[core.minX - 8, west.maxZ - 1, 0], [west.minX + 1, -90, -Math.PI / 2], [core.minX + 1.5, -58, -Math.PI / 2]]) {
        let put = false;
        for (let k = 0; k < 12 && !put; k += 1) put = s.putHerAt(x + (yaw ? 0 : -k * 2), z + (yaw ? k * 2 * (x < core.minX ? 1 : -0.4) : 0), yaw);
        const t0 = performance.now();
        const began = s.farmerAt();
        let worst = 0;
        while (performance.now() - t0 < 1500) { push(yaw); await new Promise(requestAnimationFrame); const a = s.farmerAt(); worst = Math.max(worst, s.khoniPast(a.x, a.z)); }
        s.drive(0, 0);
        const a = s.farmerAt();
        // Straight at the edge she is stopped by it, and not put somewhere else that is in town.
        seen.push([put, worst, yaw ? 0 : Math.abs(a.x - began.x), yaw ? 0 : core.minX - a.x]);
      }
      return seen;
    });
    expect(out.map(([put]) => put)).toEqual([true, true, true]);
    for (const [, worst, aside] of out) { expect(worst).toBeLessThan(0.01); expect(aside).toBeLessThan(3); }
    expect(out[0][3]).toBeGreaterThan(4);
  });
});

test.describe('The bus station: what goes on there', () => {
  test('the board says what leaves next, and the clock over it what time it is', async ({ page }) => {
    await atStation(page, { hour: 9.8 });
    const board = () => page.evaluate(() => window.Farm3DScene.khoniCentre().station.board);
    await expect.poll(async () => (await board()).hour).toBeCloseTo(9.75, 5);
    const now = await board();
    expect(now.lines.length).toBe(5);
    expect(now.lines[0]).toBe('10:15 Samtredia 3'); // the 9:40 has gone, and the 10:20 is after it
    // In the order they leave, and all of them still to come.
    const at = now.lines.map((l) => +l.slice(0, 2) * 60 + +l.slice(3, 5));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    // After the last one, it is the first ones of the next day.
    const late = await page.evaluate(async () => (await import('./station.js')).departures(22.5).map((l) => l.at));
    expect(late[0]).toBe(7);
    expect(Math.max(...late)).toBeLessThan(9);
  });

  test('a minibus comes along the platform and stops there, goes on to the bazaar, and out of town', async ({ page }) => {
    await atStation(page, { hour: 11 });
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const id = s.khoniBus('station');
      const { platform, stops } = s.khoniTraffic();
      const { station } = s.khoniCentre();
      const seen = { id, start: null, stood: [0, 0], order: [], off: 99, gone: false, uninvited: 0 };
      const by = (list, b) => Math.min(...list.map((q) => Math.hypot(q.x - b.x, q.z - b.z)));
      // Three minutes, as a rule; and more behind a cow.
      for (let t = 0; t < 420; t += 0.5) {
        s.khoniPeopleRun(0.49, 0.07);
        const b = s.khoniTraffic().cars.find((c) => c.id === id);
        if (!b) { seen.gone = true; break; }
        seen.start ??= [b.x, b.z];
        if (b.v > 0.05 || !(b.stopped > 0.5)) continue;
        const which = by([platform], b) < 3 ? 0 : by(stops, b) < 3 ? 1 : 2;
        seen.stood[which] = (seen.stood[which] ?? 0) + 0.5;
        if (seen.order.at(-1) !== which) seen.order.push(which);
        if (!which) seen.off = Math.hypot(b.x - station.x, b.z - station.z);
      }
      ({ uninvited: seen.uninvited, how: seen.how } = s.khoniTraffic());
      return seen;
    });
    expect(r.id).not.toBeNull();
    expect(Math.hypot(r.start[0] + 124, r.start[1] + 131)).toBeGreaterThan(50);
    expect(r.order).toEqual([0, 1]);
    expect(r.stood[0]).toBeGreaterThan(10);
    expect(r.stood[0]).toBeLessThan(25);
    expect(r.stood[1]).toBeGreaterThan(5);
    // Near enough to the platform to step into, though it has gone round somebody.
    expect(r.off).toBeLessThan(4.4);
    expect(r.gone).toBe(true);
    expect(r.uninvited, JSON.stringify(r.how)).toBe(0);
  });

  test('nobody else drives in there, and people wait on the benches', async ({ page }) => {
    await atStation(page, { hour: 11, run: 40 });
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const seen = { others: 0, by: 0, waiting: 0 };
      const { seats, station } = s.khoniCentre();
      const benches = seats.filter((q) => q.stop && Math.hypot(q.x - station.x, q.z - station.z) < 14);
      for (let t = 0; t < 240; t += 1) {
        s.khoniPeopleRun(0.99, 0.09);
        for (const c of s.khoniTraffic().cars) {
          if (c.edge === 'BI-BO' && !c.bus) seen.others += 1;
          if (Math.hypot(c.x - station.x, c.z - station.z) < 30) seen.by += 1;
        }
        if (t % 20 === 0) seen.waiting = Math.max(seen.waiting, s.khoniPeople().who.filter((p) => benches.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 1.4)).length);
      }
      return seen;
    });
    expect(r.by).toBeGreaterThan(20); // there is traffic in the street
    expect(r.others).toBe(0);
    expect(r.waiting).toBeGreaterThan(0);
  });

  test('she waves there and one comes there, and it takes her home', async ({ page }) => {
    await atStation(page, { hour: 2 });
    await frames(page);
    await expect(page.locator('#actionPrompt')).toHaveText('🚐 Wave for the minibus');
    await page.evaluate(() => document.getElementById('actionPrompt').click());
    /* It is pressed as soon as the button says so. It stands there for seven seconds, and on
       a slow machine that is three pictures. */
    const bus = await page.evaluate(async () => {
      const s = window.Farm3DScene; const button = document.getElementById('actionPrompt');
      const { platform } = s.khoniTraffic();
      const now = () => s.khoniTraffic().cars.find((c) => c.bus);
      let t = 0;
      for (; t < 110 && !(now()?.stopped > 0.3); t += 0.25) s.khoniPeopleRun(0.24, 0.05);
      const b = now(); if (!b) return null;
      const off = Math.hypot(b.x - platform.x, b.z - platform.z); const target = s.khoniLife().target?.what;
      for (let i = 0; i < 20 && !button.textContent.includes('Get on'); i += 1) await new Promise((r) => requestAnimationFrame(r));
      const says = button.textContent; button.click();
      return { t, off, target, says, then: [s.place(), s.atHome()] };
    });
    expect(bus).not.toBeNull();
    expect(bus.off).toBeLessThan(1);
    expect(bus.target).toBe('ride'); // from where she stood on the platform
    expect(bus.says).toBe('🚐 Get on, and home');
    expect(bus.then).toEqual(['khoni', true]);
  });
});
