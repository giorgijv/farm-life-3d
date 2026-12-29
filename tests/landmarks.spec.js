import { test, expect } from '@playwright/test';

/* What the open street map has in Khoni besides houses and shops (landmarks.js): two
   schools, the hospital, the police, the petrol station and the old cemetery. That they
   are where they are, that one gets to them, and what comes of what they have
   (deeds.js). Their rooms are gone into with all the others, in khonirooms.spec.js. */

test.use({ serviceWorkers: 'block' });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 500, day: 10, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })), onboarded: true, farmer: 'female', muted: true,
  farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
const FIVE = ['school1', 'school2', 'hospital', 'police', 'petrol'];
async function inKhoni(page, more = {}) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, ...more }]);
  await page.goto('/?graphics=simple');
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(async () => { const s = window.Farm3DScene; await s.solidsReady(); s.board(); s.travel('khoni'); s.alight(); s.khoniTrafficOut(true); s.khoniFolkOut(true); });
}

test('the schools, the hospital, the police and the old cemetery are where the open street map has them', async ({ page }) => {
  await inKhoni(page);
  /* © OpenStreetMap contributors: degrees north and east. By the first five the one map is laid over
     the other, turned and made smaller and nothing else; and by that the others are looked for. */
  const life = { church: [42.328293, 42.4219541], pitch: [42.328337, 42.420979], park: [42.327295, 42.422148], station: [42.324487, 42.4198918], petrol: [42.334876, 42.4308066] };
  const others = { school1: [42.326032, 42.421477], school2: [42.32803, 42.423174], hospital: [42.329054, 42.426158], police: [42.328319, 42.424651], graveyard: [42.330898, 42.430293] };
  const game = await page.evaluate(() => {
    const s = window.Farm3DScene; const { greens } = s.khoniStreets(); const { places, station } = s.khoniCentre(); const mid = (p) => [0, 1].map((i) => p.reduce((a, q) => a + q[i], 0) / p.length);
    return { ...Object.fromEntries(places.map((p) => [p.id, [p.x, p.z]])), pitch: mid(greens.stadium), park: mid(greens.park), graveyard: mid(greens.graveyard), station: [station.x, station.z] };
  });
  const flat = ([n, e]) => [(e - 42.422) * 111_320 * Math.cos((42.325 * Math.PI) / 180), -(n - 42.328) * 111_200];
  const pairs = Object.keys(life).map((k) => [flat(life[k]), game[k]]); const mean = (i, j) => pairs.reduce((a, p) => a + p[i][j], 0) / pairs.length; const [u, v, x, z] = [mean(0, 0), mean(0, 1), mean(1, 0), mean(1, 1)];
  let [re, im, all] = [0, 0, 0]; for (const [[a, b], [c, d]] of pairs) { re += (a - u) * (c - x) + (b - v) * (d - z); im += (a - u) * (d - z) - (b - v) * (c - x); all += (a - u) ** 2 + (b - v) ** 2; } re /= all; im /= all;
  expect(Math.hypot(re, im)).toBeGreaterThan(0.44); expect(Math.hypot(re, im)).toBeLessThan(0.53);
  const off = Object.fromEntries(Object.entries(others).map(([k, at]) => { const [a, b] = flat(at); const [p, q] = [x + re * (a - u) - im * (b - v), z + im * (a - u) + re * (b - v)]; return [k, Math.round(Math.hypot(p - game[k][0], q - game[k][1]))]; }));
  for (const [k, far] of Object.entries(off)) expect(far, `${k} in ${JSON.stringify(off)}`).toBeLessThan(28); // and the hospital alone is twenty long
});

test('from the street to the door of each of them nothing stands in the way, and one gets there by a touch', async ({ page }) => {
  await inKhoni(page);
  const got = await page.evaluate(async (ids) => {
    const s = window.Farm3DScene; const { SITES } = await import('/khonisites.js'); const out = [];
    for (const id of ids) {
      const t = SITES[id]; const at = (u, v) => [t.x + Math.cos(t.yaw) * u + Math.sin(t.yaw) * v, t.z - Math.sin(t.yaw) * u + Math.cos(t.yaw) * v]; const o = { id, hits: [], ends: [] };
      const ways = id === 'petrol' ? [[[-3, 19], [-2.6, 13.6]], [[-2.6, 13.6], [2.6, 13.6]], [[2.6, 13.6], [2.6, 10.6]], [[13, 8], [4.6, 10]], [[0, 9.4], [0, 3.3]]] : [[[0, t.to], [0, (t.deep ?? t.d) / 2 + (t.d - (t.deep ?? t.d)) * -0.5 + 1.1]]];
      for (const [i, [[a, b], [c, d]]] of ways.entries()) for (let k = 0; k <= 40; k += 1) { const [u, v] = [a + ((c - a) * k) / 40, b + ((d - b) * k) / 40]; const h = s.khoniHit(...at(u, v), id === 'petrol' && i < 4 ? 0.95 : 0.7); if (h) o.hits.push(`${h.id} at ${u.toFixed(1)}, ${v.toFixed(1)}`); }
      // As far as the pavement, or the road where there is none.
      const near = (x, z) => Math.min(...s.khoniStreets().edges.map((e) => Math.min(...e.pts.map(([p, q]) => Math.hypot(p - x, q - z))) - e.half - (e.pave ?? 0)));
      for (const [u, v] of t.ends) o.ends.push(+near(...at(u, v)).toFixed(1));
      const [u, v] = t.ends[0]; s.putHerAt(...at(u, v)); const d = s.shopDoors().find((k) => k.id === `k-${id}`); s.goTo(d.outside.x, d.outside.z); s.walkOn(20, 1 / 30); const h = s.farmerAt(); o.left = +Math.hypot(h.x - d.outside.x, h.z - d.outside.z).toFixed(1);
      o.name = s.khoniPlaceName(...at(0, 0))?.en ?? null; out.push(o);
    }
    return out;
  }, FIVE);
  for (const o of got) { expect(o.hits, o.id).toEqual([]); expect(Math.max(...o.ends), `${o.id} ${o.ends}`).toBeLessThan(2.6); expect(o.left, o.id).toBeLessThan(1.2); }
});

test('the old cemetery: a way through under the trees from one gate to the other, and nobody’s house or car on it', async ({ page }) => {
  await inKhoni(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const { GROUND } = await import('/khonisites.js'); const { inside } = await import('/khonimap.js'); const poly = s.khoniStreets().greens.graveyard;
    const hits = []; GROUND.way.slice(1).forEach(([x, z], i) => { const [a, b] = GROUND.way[i]; for (let k = 0; k <= 20; k += 1) { const h = s.khoniHit(a + ((x - a) * k) / 20, b + ((z - b) * k) / 20, 0.5); if (h) hits.push(h.id); } });
    const [x0, x1, z0, z1] = [0, 1].flatMap((i) => [Math.min(...poly.map((p) => p[i])), Math.max(...poly.map((p) => p[i]))]); const is = {}; const graves = new Set(); let on = 0;
    for (let x = x0; x < x1; x += 0.8) for (let z = z0; z < z1; z += 0.8) if (inside(poly, x, z)) { if (s.khoniOnRoad(x, z, 0)) on += 1; const h = s.khoniHit(x, z, 0.05); if (h) { is[h.id] = (is[h.id] ?? 0) + 1; if (h.id === 'grave') graves.add(`${h.x.toFixed(1)} ${h.z.toFixed(1)}`); } }
    // In at the one end, and out at the other.
    const [first, last] = [GROUND.way[0], GROUND.way.at(-1)]; s.putHerAt(...first); s.goTo(...last); s.walkOn(60, 1 / 30); const h = s.farmerAt(); const mid = GROUND.way[3];
    return { hits, is, graves: graves.size, on, left: Math.hypot(h.x - last[0], h.z - last[1]), name: s.khoniPlaceName(...mid), homes: s.khoniHomes().filter((q) => inside(poly, q.house.x, q.house.z)).length };
  });
  expect(got.hits).toEqual([]); expect(got.left).toBeLessThan(1.5); expect(got.on).toBe(0); expect(got.homes).toBe(0);
  expect(got.graves, JSON.stringify(got.is)).toBeGreaterThan(60); expect(Object.keys(got.is)).not.toContain('parked'); expect(Object.keys(got.is)).not.toContain('house');
  expect(got.name).toMatchObject({ ka: 'ძველი სასაფლაო', en: 'The Old Cemetery' });
});

test('the schools shut in the evening, and the hospital, the police and the petrol station never do', async ({ page }) => {
  await inKhoni(page);
  const got = await page.evaluate(async (ids) => {
    const s = window.Farm3DScene; await s.roomsReady(); const st = window.Farm3DBridge.getState(); let hour = 12; Object.defineProperty(st, 'hour', { get: () => hour, set() {}, enumerable: true, configurable: true });
    const out = {}; const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
    for (const at of [12, 21.5, 3]) { hour = at; const open = []; for (const id of ids) { const d = s.shopDoors().find((k) => k.id === `k-${id}`); s.putHerAt(d.outside.x, d.outside.z); if (s.enter(`k-${id}`)) { open.push(id); s.leave(`k-${id}`); await pause(700); } } out[at] = open; }
    return out;
  }, FIVE);
  expect(got).toEqual({ 12: FIVE, 21.5: ['hospital', 'police', 'petrol'], 3: ['hospital', 'police', 'petrol'] });
});

test('at midnight the schools are dark, and where somebody is up all night there is light in the windows', async ({ page }) => {
  await inKhoni(page, { hour: 0.4 });
  const got = await page.evaluate(async (ids) => {
    const s = window.Farm3DScene; const { SITES } = await import('/khonisites.js'); const out = {}; Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => 0.4, set() {}, configurable: true });
    for (const id of ids) {
      const t = SITES[id]; const [n, r] = [[Math.sin(t.yaw), Math.cos(t.yaw)], [Math.cos(t.yaw), -Math.sin(t.yaw)]]; const front = (t.deep ?? t.d) / 2 - (t.d - (t.deep ?? t.d)) / 2; const at = (v, y, u = 0) => [t.x + n[0] * v + r[0] * u, y, t.z + n[1] * v + r[1] * u];
      s.putHerAt(...[0, 2].map((k) => at(front + 4, 0, 5)[k]), 0); for (let k = 0; k < 6; k += 1) await new Promise((q) => requestAnimationFrame(q));
      const img = new Image(); img.src = s.khoniPicture(at(front + 5.4, 2.4), at(front, 2.2), 75); await img.decode(); const c = new OffscreenCanvas(160, 100).getContext('2d'); c.drawImage(img, 0, 0, 160, 100); const { data } = c.getImageData(0, 0, 160, 100);
      let bright = 0; for (let i = 0; i < data.length; i += 4) if (data[i] > 190 && data[i] > data[i + 2] * 1.25) bright += 1; out[id] = bright / 160;
    }
    return out;
  }, FIVE);
  // Out of a hundred. In a school there is one window at the most, of whoever looks after it.
  for (const id of FIVE) if (id.startsWith('school')) expect(got[id], JSON.stringify(got)).toBeLessThan(4.5); else expect(got[id], JSON.stringify(got)).toBeGreaterThan({ police: 12, petrol: 4 }[id] ?? 2);
});

test('the good petrol is four days of a car that goes a tenth better; and nobody gives blood twice in eight weeks', async ({ page }) => {
  await inKhoni(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const b = window.Farm3DBridge; await b.counter.ready(); const { COUNTERS } = await import('/counters.js'); const st = b.getState(); let day = 10; Object.defineProperty(st, 'day', { get: () => day, set() {}, enumerable: true, configurable: true });
    const buy = (id, line) => { const it = COUNTERS[id].has(b.counter.now()).find((l) => l.id === line); return b.counter.buy(it.price, it.does); }; const top = () => { s.board(); const e = s.khoniStreets().edges.filter((q) => q.name === 'main').sort((p, q) => q.length - p.length)[0]; const [p, q] = [e.pts[1], e.pts[2]]; s.putCarAt(p[0], p[1], Math.atan2(q[0] - p[0], q[1] - p[1])); let most = 0; s.driveAhead(3, () => { most = Math.max(most, s.car().speed); s.handDrive({ steer: 0, pedal: 1 }); }); s.handDrive({ steer: 0, pedal: 0 }); s.halt?.(); return most; };
    const o = { plain: s.carPulls(), slow: top() }; o.tank = buy('k-petrol', 'tank').done; o.again = buy('k-petrol', 'tank'); o.full = s.carPulls(); o.quick = top(); day = 13; o.fourth = s.carPulls(); day = 14; o.after = s.carPulls(); o.more = buy('k-petrol', 'tank').done;
    st.farmerFedUntil = Date.now(); const { coins } = st; o.blood = buy('k-hospital', 'blood').done; o.paid = coins - st.coins; o.fed = st.farmerFedUntil > Date.now() + 1000; o.looks = st.kept.looks; o.twice = buy('k-hospital', 'blood'); day = 69; o.early = buy('k-hospital', 'blood').done; day = 70; o.then = buy('k-hospital', 'blood').done;
    return o;
  });
  expect(got.plain).toBe(1); expect(got.tank).toBe(true); expect(got.again.done).toBe(false); expect(got.again.says).toContain('full'); expect(got.full).toBeCloseTo(1.1, 5); expect(got.quick / got.slow).toBeCloseTo(1.1, 2); // on the road, with two thumbs on it as well
  expect(got.fourth).toBeCloseTo(1.1, 5); expect(got.after).toBe(1); expect(got.more).toBe(true);
  expect(got.blood).toBe(true); expect(got.paid).toBe(0); expect(got.fed).toBe(true); expect(got.looks).toBe(15); expect(got.twice.done).toBe(false); expect(got.twice.says).toContain('56 days'); expect(got.early).toBe(false); expect(got.then).toBe(true);
});
