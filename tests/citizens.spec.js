/* Who there is in Farm City (citizens.js). They are people.js's, and what those
   do with their arms and legs is asked in Khoni; here it is whether there is
   somebody, everywhere there should be, and what they make of her and her car. */
const { test, expect } = require('@playwright/test');

test.use({ serviceWorkers: 'block' });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  day: 3, hour: 11, coins: 500, unlockedPlots: 16, plots: [], cows: [], chickens: [], sheep: [], wolves: [], thieves: [],
  inventory: { wheat: 30, greens: 0, corn: 0, cucumber: 0, carrot: 5, tomato: 10, pumpkin: 5, aubergine: 0, milk: 0, egg: 0, wool: 0 },
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function outThere(page, { hour = 11, address = '/', at = [2, -30.6, 0] } = {}) {
  await page.setViewportSize({ width: 360, height: 420 });
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, { ...save, hour, lastSeenAt: Date.now() }]);
  await page.goto(address);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async (at) => {
    const s = window.Farm3DScene;
    s.giveWay(5);
    await s.citizens();
    s.toOldFarm();
    s.putFarmerAt(...at);
    s.citizensAnew();
    s.citizensRun(0.2);
  }, at);
}
/* Within the page: is there a wall, or anything as high as a face, between two points? */
const SIGHT = `window.sight = (() => { const walls = Farm3DScene.solids().boxes.filter((b) => b.maxY > 1.3 && b.maxX - b.minX > 0.7 && !['stall', 'sign', 'car/sedan'].includes(b.id));
  return ([x, y, z], p) => { for (let i = 0; i <= 80; i += 1) { const f = i / 80; const [u, h, v] = [x + (p.x - x) * f, y + (1.3 - y) * f, z + (p.z - z) * f];
    if (walls.some((b) => u > b.minX && u < b.maxX && v > b.minZ && v < b.maxZ && h < b.maxY)) return false; } return true; }; })()`;

test('from the square, by day, there is somebody in the picture whichever way she looks', async ({ page }) => {
  test.setTimeout(240_000);
  await outThere(page);
  await page.evaluate(SIGHT);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene;
    const looks = Array.from({ length: 8 }, () => 0);
    let times = 0;
    for (const [x, z] of [[2, -30.6], [15, -26.4]]) {
      s.putFarmerAt(x, z);
      s.citizensAnew();
      for (let t = 0; t < 8; t += 1) {
        const who = s.citizensRun(7, 0.1).filter((p) => Math.hypot(p.x - x, p.z - z) < 45);
        times += 1;
        for (let k = 0; k < 8; k += 1) {
          const a = (k / 8) * Math.PI * 2;
          // From over her shoulder, or as near to there as there is room for.
          let eye = null;
          for (let r = 5.2; r > 0.9; r -= 0.4) { eye = [x - Math.sin(a) * r, 1.4 + r * 0.21, z - Math.cos(a) * r]; if (window.sight(eye, { x, z })) break; }
          if (who.some((p) => { const d = Math.atan2(p.x - eye[0], p.z - eye[2]) - a; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.61 && window.sight(eye, p); })) looks[k] += 1;
        }
      }
    }
    return { looks: looks.map((n) => n / times), sight: s.citizensNow().inSight, people: s.citizensNow().people };
  });
  expect(got.looks.reduce((a, b) => a + b) / 8, JSON.stringify(got)).toBeGreaterThan(0.9);
  for (const n of got.looks) expect(n, JSON.stringify(got)).toBeGreaterThan(0.55);
  // Out of a door or round a corner, all of them.
  expect(got.sight).toBe(0);
});

test('there is somebody behind every stall while there is a market, and hardly anybody about at night', async ({ page }) => {
  test.setTimeout(240_000);
  await outThere(page);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene;
    const out = {};
    for (const hour of [11, 23.6]) {
      state.hour = hour;
      for (const [name, x, z] of [['city', 6, -29], ['market', 3, 38], ['the old farm', 5, 9]]) {
        s.putFarmerAt(x, z);
        s.citizensAnew();
        const who = s.citizensRun(3, 0.1);
        const near = s.citizenSpots().filter((p) => p.kind === 'sell' && Math.hypot(p.x - x, p.z - z) < 14);
        out[`${name} ${Math.floor(hour)}`] = { stalls: near.length, minded: near.filter((p) => p.by).length, about: who.filter((p) => Math.hypot(p.x - x, p.z - z) < 30).length };
      }
    }
    return out;
  });
  for (const [where, stalls] of [['city', 1], ['market', 2], ['the old farm', 1]]) {
    expect(got[`${where} 11`], JSON.stringify(got)).toMatchObject({ stalls, minded: stalls });
    expect(got[`${where} 23`].minded, JSON.stringify(got)).toBe(0);
  }
  // In 200 goes there were from 16 to 36, and never more than 2.
  expect(got['city 11'].about).toBeGreaterThan(12);
  expect(got['city 23'].about).toBeLessThan(8);
  // It is the road between two fields, and not a town: 2 to 9.
  expect(got['the old farm 11'].about).toBeLessThan(13);
});

test('they keep out of the walls and out of the road, and cross where it is painted', async ({ page }) => {
  test.setTimeout(240_000);
  await outThere(page);
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene;
    const { boxes } = s.solids();
    const tall = boxes.filter((b) => b.maxY > 1.3 && b.id !== 'stall' && b.id !== 'car/sedan');
    const over = [];
    const out = { inside: [], road: 0, all: 0, over };
    for (let t = 0; t < 300; t += 1) {
      for (const p of s.citizensRun(0.4, 0.1)) {
        if (p.passing) continue;
        out.all += 1;
        const b = tall.find((q) => p.x > q.minX && p.x < q.maxX && p.z > q.minZ && p.z < q.maxZ);
        if (b) out.inside.push([b.id, p.do, +p.x.toFixed(1), +p.z.toFixed(1)]);
        if (p.onRoad) out.road += 1;
        // In the middle of High Street, and not at either end of it, where the lanes come in.
        if (Math.abs(p.z + 28.4) < 0.5 && p.x > 10 && p.x < 25) over.push(p.x);
      }
    }
    return out;
  });
  expect(got.inside).toEqual([]);
  expect(got.road / got.all, JSON.stringify([got.road, got.all])).toBeLessThan(0.16);
  for (const x of got.over) expect(Math.abs(x - 20.4), `over the road at ${x}`).toBeLessThan(2.6);
});

test('she can talk to them, and they have something to say about where they are', async ({ page }) => {
  test.setTimeout(240_000);
  await outThere(page, { at: [-0.4, -25.5, -Math.PI / 2] });
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene;
    const later = (ms) => new Promise((r) => setTimeout(r, ms));
    await later(400);
    const t = s.khoniLife().target;
    const said = [];
    for (let i = 0; i < 6; i += 1) {
      const now = s.khoniLife().target;
      if (now?.what === 'talk') document.getElementById('actionPrompt')?.click();
      await later(200);
      said.push(s.khoniLife().said);
    }
    return { t, said, offer: s.khoniLife().offer };
  });
  expect(got.t, JSON.stringify(got)).toMatchObject({ type: 'town', what: 'talk' });
  expect(got.t.label).toMatch(/^💬 Talk to \S+/);
  expect(got.said[0], JSON.stringify(got)).toMatchObject({ name: got.t.label.split(' ').pop(), ka: expect.any(String) });
  expect(new Set(got.said.map((q) => q.text)).size).toBeGreaterThan(2);
  // Not that they are at the bazaar, nor that the minibus is late.
  expect(got.said.map((q) => q.text).join(' ')).toMatch(/round here|bargains|the box|Khoni|Hardware|City Hall|market|farm/);
  // What is wanted, and where, is all in Khoni.
  expect(got.offer).toBeNull();
});

test('they stand on the pavement and not in it, and so does she', async ({ page }) => {
  test.setTimeout(240_000);
  await outThere(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene;
    const stood = {};
    for (const [name, x, z] of [['pavement', 12, -31.4], ['road', 12, -28.4], ['plaza', 33, -23], ['grass', -9, -24]]) {
      s.putFarmerAt(x, z);
      await new Promise((r) => setTimeout(r, 1500));
      stood[name] = +(s.beds().feet - s.groundAt(x, z)).toFixed(3);
    }
    s.putFarmerAt(2, -30.6);
    return { stood, off: s.citizensRun(0.2).filter((p) => p.do === 'cafe').map((p) => +(p.y - s.groundAt(p.x, p.z)).toFixed(3)) };
  });
  expect(got.stood).toEqual({ pavement: 0.06, road: 0.06, plaza: 0.06, grass: 0 });
  expect(got.off.length).toBeGreaterThan(1);
  for (const y of got.off) expect(y).toBe(0.06);
});

test('driven at whoever it may be, however hard, her car stops short of them', async ({ page }) => {
  test.setTimeout(240_000);
  await outThere(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene;
    s.khoniDeaf(true); // they take no notice, and it is all up to the car
    const runs = [];
    /* At somebody on their feet, with the way clear behind them as well: so that
       nothing would stop it but them, and not the bench they are sitting on. There are not
       many who talk, nor much of a clear way to them: it may be a while until there is one. */
    for (let go = 0; go < 600 && runs.length < 2; go += 1) for (const p of s.citizensRun(3, 0.1).filter((q) => q.do === 'talk')) {
      if (runs.length > 1) break;
      const others = s.citizensNow().who.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1.8);
      let from = null;
      for (let a = 0; a < 6.2 && !from; a += 0.2) {
        let open = true;
        for (let d = -4; d < 9 && open; d += 0.5) {
          const [x, z] = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d];
          open = !s.carBlockedAt(x, z) && !others.some((q) => Math.hypot(q.x - x, q.z - z) < 1.9);
        }
        if (open) from = { x: p.x + Math.sin(a) * 8, z: p.z + Math.cos(a) * 8, heading: a + Math.PI };
      }
      if (!from) continue;
      s.board();
      s.putCarAt(from.x, from.z, from.heading);
      const run = { at: p.do, least: 9, went: 0 };
      const t0 = performance.now();
      while (performance.now() - t0 < 4000) {
        s.drive(0, -1);
        await new Promise((r) => { requestAnimationFrame(r); });
        const c = s.car();
        run.went = Math.hypot(c.x - from.x, c.z - from.z);
        for (const q of s.citizensNow().who) {
          const [dx, dz] = [q.x - c.x, q.z - c.z];
          const u = Math.abs(dx * Math.sin(c.heading) + dz * Math.cos(c.heading)) - 1.28;
          const v = Math.abs(dx * Math.cos(c.heading) - dz * Math.sin(c.heading)) - 0.75;
          run.least = Math.min(run.least, Math.max(u, v));
        }
      }
      s.drive(0, 0);
      s.alight();
      runs.push(run);
    }
    return runs;
  });
  expect(got.length, JSON.stringify(got)).toBeGreaterThan(0);
  for (const run of got) {
    expect(run.went, JSON.stringify(got)).toBeGreaterThan(2.5);
    expect(run.least, JSON.stringify(got)).toBeGreaterThan(0);
  }
});

test('and if they are what is in its way, they let it by', async ({ page }) => {
  test.setTimeout(240_000);
  await outThere(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene;
    const runs = [];
    // Close up to somebody who is standing there talking, and has no thought of going: once forwards and once in reverse.
    for (const back of [false, true]) {
      let from = null;
      for (let t = 0; t < 300 && !from; t += 1) {
        const who = s.citizensRun(2, 0.1);
        for (const p of who.filter((q) => q.do === 'talk')) {
          // But for whoever they are talking to, who is asked to let it by as well.
          const others = who.filter((q) => { const d = Math.hypot(q.x - p.x, q.z - p.z); return d > 1.8 && d < 9; });
          for (let a = 0; a < 6.2 && !from; a += 0.2) {
            let open = true;
            for (let d = -5; d < 4 && open; d += 0.5) {
              const [x, z] = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d];
              open = !s.carBlockedAt(x, z) && !others.some((q) => Math.hypot(q.x - x, q.z - z) < 2.4);
            }
            if (open) from = { x: p.x + Math.sin(a) * 1.9, z: p.z + Math.cos(a) * 1.9, heading: a + (back ? 0 : Math.PI) };
          }
        }
      }
      s.board();
      s.putCarAt(from.x, from.z, from.heading);
      const t0 = performance.now();
      let went = 0;
      while (went < 3.5 && performance.now() - t0 < 9000) {
        s.drive(0, back ? 1 : -1);
        await new Promise((r) => { requestAnimationFrame(r); });
        const c = s.car();
        went = Math.hypot(c.x - from.x, c.z - from.z);
      }
      s.drive(0, 0);
      s.alight();
      runs.push({ back, went });
    }
    return runs;
  });
  for (const run of got) expect(run.went, JSON.stringify(got)).toBeGreaterThan(3.5);
});

test('with another tab open she is held up by nobody, since nobody can get out of her way', async ({ page }) => {
  test.setTimeout(240_000);
  await outThere(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene;
    const next = () => new Promise((r) => { requestAnimationFrame(r); });
    let from = null;
    for (let t = 0; t < 300 && !from; t += 1) {
      for (const p of s.citizensRun(2, 0.1).filter((q) => q.do === 'talk')) {
        for (let a = 0; a < 6.2 && !from; a += 0.2) {
          let open = true;
          for (let d = -5; d < 4 && open; d += 0.5) open = !s.carBlockedAt(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d);
          if (open) from = { x: p.x + Math.sin(a) * 1.9, z: p.z + Math.cos(a) * 1.9, heading: a + Math.PI };
        }
      }
    }
    s.board();
    s.putCarAt(from.x, from.z, from.heading);
    document.querySelector('.tab-btn[data-tab="market"]').click();
    await next(); await next();
    const were = s.citizensNow().who.map((p) => [p.x, p.z]);
    const t0 = performance.now();
    let went = 0;
    while (went < 3.5 && performance.now() - t0 < 5000) {
      s.drive(0, -1);
      await next();
      const c = s.car();
      went = Math.hypot(c.x - from.x, c.z - from.z);
    }
    s.drive(0, 0);
    return { went, stood: JSON.stringify(were) === JSON.stringify(s.citizensNow().who.map((p) => [p.x, p.z])) };
  });
  expect(got.stood).toBe(true); // they are not drawn, and do not move
  expect(got.went).toBeGreaterThan(3.5);
});

test('where the card can draw them they are bodies, one lot of them for both places', async ({ page }) => {
  test.setTimeout(300_000);
  await outThere(page, { address: '/?graphics=medium' });
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene;
    await s.peopled();
    s.citizensRun(0.2);
    const later = (ms) => new Promise((r) => setTimeout(r, ms));
    await later(1200);
    const here = { ...s.citizensNow(), who: undefined, where: s.bodiesAre() };
    s.travel('khoni');
    await later(1200);
    return { here, there: s.bodiesAre(), town: s.khoniPeople().bodies };
  });
  expect(got.here.bodies?.people, JSON.stringify(got)).toBeGreaterThan(2);
  expect(got.here.where).toBe('country');
  expect(got.there).toBe('khoni');
});
