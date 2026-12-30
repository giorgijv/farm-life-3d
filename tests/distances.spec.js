import { test, expect } from '@playwright/test';

/* How far it is from one place in Khoni to another, against how far it is in life;
   what there is behind number 7; and that a town of that size is only drawn where
   somebody is (yards.js, turf.js, rain.js). See docs/STREETS_PLAN.md. */

const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 100, day: 1, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })), onboarded: true, farmer: 'female', muted: true,
  farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function inKhoni(page, query = '') {
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, save]);
  await page.goto(`/${query}`);
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(async () => { const s = window.Farm3DScene; await s.solidsReady(); s.board(); s.travel('khoni'); s.alight(); s.khoniTrafficOut(true); });
}

test('it is half as far as in life from one end of the town to the other, whichever way one goes', async ({ page }) => {
  await inKhoni(page);
  /* Where these are by the open street map (© OpenStreetMap contributors): degrees north and
     east. The corner is that of St. Nino Street and the main road, and there it is the petrol
     station on it. None of this was used to lay the town out. */
  const life = { church: [42.328293, 42.4219541], pitch: [42.328337, 42.420979], park: [42.327295, 42.422148], station: [42.324487, 42.4198918], corner: [42.334876, 42.4308066] };
  const game = await page.evaluate(() => {
    const s = window.Farm3DScene; const { nodes, greens } = s.khoniStreets(); const { places, station } = s.khoniCentre();
    const mid = (p) => [0, 1].map((i) => p.reduce((a, q) => a + q[i], 0) / p.length); const xz = (p) => [p.x, p.z];
    return { church: xz(places.find((p) => p.id === 'church')), pitch: mid(greens.stadium), park: mid(greens.park), station: xz(station), corner: xz(nodes.find((n) => n.id === 'NIN')) };
  });
  const metres = ([a, b], [c, d]) => Math.hypot((a - c) * 111_200, (b - d) * 111_320 * Math.cos((42.325 * Math.PI) / 180));
  const share = {}; const names = Object.keys(life);
  names.forEach((a, i) => names.slice(i + 1).forEach((b) => {
    const far = metres(life[a], life[b]);
    // Of two that are a street apart, where in each of them the pin is says more than the distance does.
    if (far > 300) share[`${a} to ${b}`] = +(Math.hypot(game[a][0] - game[b][0], game[a][1] - game[b][1]) / far).toFixed(3);
  }));
  expect(Object.keys(share).length).toBe(7);
  expect(Math.min(...Object.values(share)), JSON.stringify(share)).toBeGreaterThan(0.44);
  expect(Math.max(...Object.values(share)), JSON.stringify(share)).toBeLessThan(0.53);
});

test('behind number 7 there are gardens for as far as one can see, and no street', async ({ page }) => {
  await inKhoni(page);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene; const roads = s.khoniStreets().edges.filter((e) => e.name !== 'nino');
    const back = Array.from({ length: 9 }, (_, i) => s.nino7At(-12 + i * 3, -15)); // along the back fence
    const to = (e, [x, z]) => Math.min(...e.pts.map(([a, b]) => Math.hypot(a - x, b - z)));
    const nearest = roads.filter((e) => e.name !== 'main').map((e) => [e.id, Math.min(...back.map((p) => to(e, p)))]).sort((a, b) => a[1] - b[1])[0];
    // Straight back from the fence, across the whole of the lot: what one walks over, and what stands there.
    let street = 0; const stands = new Set();
    for (let v = -16; v > -70; v -= 1) for (let u = -16; u <= 16; u += 1) { const p = s.nino7At(u, v); if (s.khoniOnRoad(...p)) street += 1; const h = s.khoniHit(...p); if (h) stands.add(`${h.id} ${h.x.toFixed(1)},${h.z.toFixed(1)}`); }
    const gate = s.nino7At(0, 14); const main = roads.filter((e) => e.name === 'main').map((e) => to(e, gate)).sort((a, b) => a - b)[0];
    const near = s.khoniHomes().filter((h) => { const [a, b] = s.nino7At(0, 0); return Math.hypot(h.x - a, h.z - b) < 60; }).map((h) => h.who ?? h.street);
    return { nearest, street, stands: stands.size, main, near };
  });
  // In life the street behind is 190 m from the gate, and it was 11 from the fence here.
  expect(got.nearest[1], JSON.stringify(got)).toBeGreaterThan(50);
  expect(got.street).toBe(0);
  // It is not a lawn either: other people's fences, trees and hay.
  expect(got.stands).toBeGreaterThan(7);
  // 97 m up the street to the main road.
  expect(got.main).toBeGreaterThan(40); expect(got.main).toBeLessThan(65);
  // And round it the four that were drawn there.
  expect(got.near).toEqual(expect.arrayContaining(['merab', 'shalva', 'gela', 'zhuzhuna']));
});

test('houses and gardens are there before she can see them, and gone when she is long past', async ({ page }) => {
  await inKhoni(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const later = () => new Promise((r) => { let i = 0; const f = () => { i += 1; if (i > 2) r(); else requestAnimationFrame(f); }; f(); });
    const homes = s.khoniHomes(); const out = [];
    const drawn = () => { const all = []; s.khoniScene().traverse((o) => { if (o.isMesh && o.geometry?.boundingBox && ['solid', 'near'].includes(o.userData.layer)) all.push(o.geometry.boundingBox); }); return all; };
    const { edges } = s.khoniStreets();
    for (const id of ['H1-A', 'G1-V0', 'NIN-Y', 'X-Y', 'Z-U', 'WS-wE']) {
      const p = edges.find((e) => e.id === id).pts; const [x, z] = p[Math.floor(p.length / 2)];
      if (!s.putHerAt(x, z)) { out.push([id, 'nowhere to stand']); continue; }
      // The camera takes a moment to come after her, and it is where that is that counts.
      await new Promise((r) => setTimeout(r, 1500)); await later(); const boxes = drawn(); const eye = s.cameraAt();
      // Is there anything as high as a roof where the house is said to be?
      const is = (h) => boxes.some((b) => b.max.y > 2.4 && h.house.x > b.min.x - 1 && h.house.x < b.max.x + 1 && h.house.z > b.min.z - 1 && h.house.z < b.max.z + 1);
      const off = (h) => Math.hypot(h.house.x - eye.x, h.house.z - eye.z);
      out.push([id, homes.filter((h) => off(h) < 110 && !is(h)).map((h) => h.id), s.khoni().yards.drawn, Math.round(s.khoni().bytes / 1e6)]);
    }
    return { out, squares: s.khoni().yards.squares, places: s.khoni().yards.places };
  });
  for (const [id, missing] of got.out) expect(missing, id).toEqual([]);
  expect(got.places).toBeGreaterThan(1000);
  // Never the whole town, however far she has gone.
  // (Twenty-five million bytes of it at the most until the houses were of brick and the fences of bars; and with those, 33.)
  for (const [id, , drawn, mb] of got.out) { expect(drawn, id).toBeLessThan(got.squares * 0.4); expect(mb, id).toBeLessThan(36); }
});

test('there is a way round the whole town for her, and grass and dry roofs wherever she gets to', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 480, height: 320 });
  await inKhoni(page, '?graphics=medium');
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const later = () => new Promise((r) => { let i = 0; const f = () => { i += 1; if (i > 2) r(); else requestAnimationFrame(f); }; f(); });
    const homes = s.khoniHomes(); const out = [];
    // The house nearest to each corner of the town, which are ten windows of grass apart.
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const h = homes.reduce((m, q) => (q.x * a * 1.5 + q.z * b > m.x * a * 1.5 + m.z * b ? q : m)); const out7 = [Math.sin(h.yaw), Math.cos(h.yaw)];
      const at = [h.gate.x + out7[0] * 0.8, h.gate.z + out7[1] * 0.8]; const stood = s.putHerAt(...at); await later(); await later();
      const t = s.turfState(); const e = s.khoniStreets().edges.find((k) => k.id === h.street); const road = e.pts.reduce((m, p) => (Math.hypot(p[0] - at[0], p[1] - at[1]) < Math.hypot(m[0] - at[0], m[1] - at[1]) ? p : m));
      out.push({ stood, blades: t.handfuls, on: s.turfAt(...road)[3], lawn: [[2, 2], [-2, 2], [3, 0], [-3, 0], [0, 3]].map(([u, v]) => s.turfAt(h.x + (h.gate.x - h.x) * 0.6 + u, h.z + (h.gate.z - h.z) * 0.6 + v)[3]).sort((p, q) => q - p)[0], roof: s.roofAt(h.house.x, h.house.z), street: s.roofAt(...road) });
    }
    return { out };
  });
  for (const g of got.out) {
    expect(g.stood, JSON.stringify(got)).toBe(true);
    expect(g.blades).toBeGreaterThan(500); expect(g.lawn, JSON.stringify(got)).toBeGreaterThan(0.5); expect(g.on, JSON.stringify(got)).toBe(0);
    expect(g.roof, JSON.stringify(got)).toBeGreaterThan(2.4); expect(g.street, JSON.stringify(got)).toBeLessThan(1);
  }
});
