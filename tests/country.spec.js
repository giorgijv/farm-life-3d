import { test, expect } from '@playwright/test';

/* The country between Khoni and Farm City, in the town's own hand (country.js,
   land.js; docs/ART_BIBLE.md §85). It was a kit of toy houses on a square of
   lawn with nothing round it. What is asked here is what a picture cannot be
   relied on to show: that nothing floats, that the ground does not end, that
   the roads are on top of it, and that none of the kit is so much as sent for. */

const SAVE_KEY = 'farmLife3dSave_v1';
const makeSave = (more = {}) => ({
  coins: 100, day: 1, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female',
  farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});

async function load(page, address = '/') {
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, makeSave()]);
  await page.goto(address);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async () => { const s = window.Farm3DScene; await s.solidsReady(); s.toOldFarm(); });
}

test('all that is still sent for out here is what grows, and her car', async ({ page }) => {
  const sent = [];
  page.on('request', (r) => { const m = r.url().match(/assets\/models\/(.+)\.glb/); if (m) sent.push(m[1]); });
  await load(page);
  await page.evaluate(() => window.Farm3DScene.foliageReady());
  const kits = [...new Set(sent.map((id) => id.split('/')[0]))].sort();
  expect(kits.filter((k) => /city|suburban|commercial|survival|fantasy/.test(k))).toEqual([]);
  expect(sent.filter((id) => id.startsWith('car/'))).toEqual(['car/sedan']);
  // And every house, stall and barrel is there all the same.
  const { boxes } = await page.evaluate(() => window.Farm3DScene.solids());
  const count = (id) => boxes.filter((b) => b.id === id).length;
  expect([count('terrace'), count('pharmacy'), count('house'), count('stall'), count('police-car')]).toEqual([4, 1, 5, 4, 2]);
});

test('the houses stand on the ground, and not over it', async ({ page }) => {
  await load(page);
  const houses = await page.evaluate(() => {
    const s = window.Farm3DScene;
    return s.solids().boxes.filter((b) => ['house', 'terrace', 'pharmacy', 'stall', 'barrel', 'crate', 'chest', 'signpost'].includes(b.id) && b.model).map((b) => {
      let [lo, hi] = [Infinity, -Infinity];
      for (let i = 0; i <= 8; i += 1) for (let j = 0; j <= 8; j += 1) { const y = s.groundAt(b.minX + ((b.maxX - b.minX) * i) / 8, b.minZ + ((b.maxZ - b.minZ) * j) / 8); lo = Math.min(lo, y); hi = Math.max(hi, y); }
      return { what: `${b.model} at ${b.minX.toFixed(0)}, ${b.minZ.toFixed(0)}`, foot: b.minY, top: b.maxY, lo, hi };
    });
  });
  expect(houses.length).toBeGreaterThan(20);
  for (const h of houses) {
    // Down to the lowest of the ground there is under it, and up out of the highest.
    expect(h.foot, `${h.what}: daylight under it`).toBeLessThan(h.lo + 0.13);
    expect(h.top, `${h.what}: under the ground`).toBeGreaterThan(h.hi + 0.3);
  }
});

test('nothing of a building stands out on the pavement in front of it', async ({ page }) => {
  await load(page);
  // The terrace's own course of stone once ran down the middle, knee high, as far from the wall as the terrace is deep.
  const found = await page.evaluate(() => {
    const out = [];
    for (let x = 5.13; x < 26; x += 0.5) for (let z = -32.2; z < -31; z += 0.05) for (const h of window.Farm3DScene.countryGround(x, z, true)) if (h.y < 2) out.push([+x.toFixed(2), +z.toFixed(2), +h.y.toFixed(2)]);
    return [out.length, ...out.slice(0, 5)];
  });
  expect(found).toEqual([0]);
});

test('the roads lie on the ground, wide and whole, and are painted nowhere that two meet', async ({ page }) => {
  test.slow();
  await load(page);
  const r = await page.evaluate(() => {
    const s = window.Farm3DScene;
    const roads = s.roadNetwork();
    const off = (id, x, z) => Math.min(...roads.filter((o) => o.id !== id).flatMap((o) => o.pts.map(([a, b]) => Math.hypot(a - x, b - z))));
    const out = { buried: [], thin: [], crossed: [], painted: {}, asked: 0 };
    for (const { id, pts } of roads) {
      for (let i = 6; i < pts.length - 6; i += 7) {
        const [x, z] = pts[i]; const [ax, az] = pts[i - 1]; const [bx, bz] = pts[i + 1]; const l = Math.hypot(bx - ax, bz - az);
        const [nx, nz] = [(bz - az) / l, -(bx - ax) / l];
        for (const d of [-1.9, -0.9, 0, 0.9, 1.9]) {
          const [px, pz] = [x + nx * d, z + nz * d]; const lies = s.countryGround(px, pz); out.asked += 1;
          const at = `${id} at ${px.toFixed(1)}, ${pz.toFixed(1)}`;
          const tar = lies.findIndex((q) => q.what === 'asphalt'); const earth = lies.findIndex((q) => q.what === 'terrain' || q.what === 'fields');
          if (tar < 0) out.thin.push(at); else if (tar > earth) out.buried.push(at);
          if (lies[0]?.what === 'line') { out.painted[id] = (out.painted[id] ?? 0) + 1; if (off(id, px, pz) < 2.2) out.crossed.push(at); }
        }
      }
    }
    return out;
  });
  expect(r.asked).toBeGreaterThan(1200);
  expect(r.thin).toEqual([]);
  expect(r.buried).toEqual([]);
  expect(r.crossed).toEqual([]);
  // The lanes to somebody's gate have none; the ways from place to place have.
  expect(Object.keys(r.painted).sort()).toEqual(['city', 'high-street', 'khoni', 'market', 'town-road']);
});

test('her feet are heard on what is there: paving, tarmac or grass', async ({ page }) => {
  await load(page);
  const on = await page.evaluate(async () => {
    const s = window.Farm3DScene; const { units } = await s.highStreet(); const { plaza } = await s.civic();
    const road = s.roadNetwork().find((r) => r.id === 'market').pts[120];
    return {
      doors: units.map((u) => s.groundUnder(u.door.x + u.faceX * 0.9, u.door.z + u.faceZ * 0.9)),
      square: s.groundUnder((plaza.minX + plaza.maxX) / 2 + 3, plaza.maxZ - 1), road: s.groundUnder(...road), field: s.groundUnder(-20, 14),
    };
  });
  expect(on).toEqual({ doors: Array(6).fill('paving'), square: 'paving', road: 'asphalt', field: 'grass' });
});

test('the ground does not end, and there is no gap in it nor step up to it', async ({ page }) => {
  await load(page);
  const r = await page.evaluate(() => {
    const s = window.Farm3DScene; const out = { gone: [], steps: [], asked: 0 };
    // Out along twenty-four ways, as far as the haze: something is there all along.
    for (let k = 0; k < 24; k += 1) {
      const a = (k / 24) * Math.PI * 2 + 0.013;
      let was = null;
      for (let d = 40; d < 104; d += 0.37) {
        const [x, z] = [Math.cos(a) * d, Math.sin(a) * d]; const g = s.countryGround(x, z).find((q) => q.what === 'terrain' || q.what === 'fields'); out.asked += 1;
        if (!g) { out.gone.push([+x.toFixed(1), +z.toFixed(1)]); was = null; continue; }
        if (was !== null && Math.abs(g.y - was) > 0.37 * 0.9) out.steps.push([+x.toFixed(1), +z.toFixed(1), +(g.y - was).toFixed(2)]);
        was = g.y;
      }
    }
    return out;
  });
  expect(r.asked).toBeGreaterThan(4000);
  expect(r.gone).toEqual([]);
  expect(r.steps).toEqual([]);
});

test('the mountains are the same mountains, and are to the north of both', async ({ page }) => {
  await load(page);
  const there = await page.evaluate(() => window.Farm3DScene.horizonNow());
  expect(there.in).toBe('country');
  // Khoni's north, turned as they have been, is this map's, which is straight up it.
  const [c, k] = there.turn; const [x, z] = there.north;
  expect(c * x - k * z).toBeCloseTo(0, 5);
  expect(k * x + c * z).toBeCloseTo(-1, 5);
  const back = await page.evaluate(() => { window.Farm3DScene.board(); window.Farm3DScene.travel('khoni'); return window.Farm3DScene.horizonNow(); });
  expect(back.in).toBe('khoni');
  expect(back.turn[0]).toBeCloseTo(1, 5);
});

test('with a card there is grass, on the grass, and on nothing else', async ({ page }) => {
  test.setTimeout(240_000);
  await load(page, '/?graphics=medium');
  await page.evaluate(() => window.Farm3DScene.foliageReady());
  const r = await page.evaluate(() => {
    const s = window.Farm3DScene;
    const seen = !!s.countryPicture([1.5, 1.9, 13.5], [-4, 1.2, 5], 58);
    const high = (x, z) => s.lawnAt(x, z)[3];
    const road = s.roadNetwork().find((q) => q.id === 'market').pts;
    return {
      seen, state: s.lawnState(),
      grass: [[-10, 2], [-12, 30], [12, 12], [-20, 14], [30, -10]].map((p) => high(...p)),
      road: [40, 100, 160, 220, 280].map((i) => high(...road[i])),
      pond: high(-0.65, 6.3), paving: high(12, -32.2), house: high(37.4, -6.8),
      wall: high(-6 - 3.2 - 0.3, 36.5),
    };
  });
  expect(r.seen).toBe(true);
  expect(r.state.handfuls).toBeGreaterThan(5000);
  for (const h of r.grass) expect(h).toBeGreaterThan(0.4);
  expect(r.road).toEqual([0, 0, 0, 0, 0]);
  expect([r.pond, r.paving, r.house]).toEqual([0, 0, 0]);
  // Nobody mows along a wall.
  expect(r.wall).toBeGreaterThan(0.8);
});
