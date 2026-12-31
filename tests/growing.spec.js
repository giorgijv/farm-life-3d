import { test, expect } from '@playwright/test';

/* What grows (sprigs.js, trees.js, turf.js, docs/GRAPHICS_PLAN.md step 3): the
   sprigs, the trees hung with them, and the turf that is only where there is
   ground for it. */

test.use({ serviceWorkers: 'block' }); // it would fetch what a test means to go without
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 100, day: 9, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function load(page, address, more = {}) {
  // Small, because there may be no card to draw it with, and nothing here is about its size.
  await page.setViewportSize({ width: 360, height: 420 });
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, { ...save, ...more, lastSeenAt: Date.now() }]);
  /* As small a picture as there is, from the start: a machine with no card gets there
     anyway, and it is not to happen between one measurement and the next. And the old
     figures, which are here sooner; people.spec.js is about the others. */
  await page.route('**/people/*', (r) => r.abort());
  await page.goto(address);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => window.Farm3DScene.giveWay(5));
}
async function bare(page) {
  await page.route('**/bare.html', async (r) => {
    const index = await (await page.request.get('/index.html')).text();
    r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` });
  });
  await page.goto('/bare.html');
}

test('every sprig is something to look through as well as at, and has no rim of another colour', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const { SPRIGS, sprigAt, buildSprigs } = await import('/sprigs.js');
    const { image: { data, width, height } } = buildSprigs({ size: 128 });
    return {
      again: buildSprigs({ size: 128 }) === buildSprigs({ size: 128 }),
      sprigs: SPRIGS.map((name) => {
        const [l, b, w, h] = sprigAt(name);
        const [x0, y0] = [Math.round(l * width), Math.round(b * height)];
        let [leaf, foot, rim, edge] = [0, 0, 0, 0];
        for (let y = 0; y < h * height; y += 1) for (let x = 0; x < w * width; x += 1) {
          const i = ((y0 + y) * width + x0 + x) * 4;
          const a = data[i + 3];
          if (a > 127) { leaf += 1; if (y < 5) foot += 1; }
          // What is just outside a leaf: is it anything like the leaves?
          if (a > 8 && a < 100) { edge += 1; if (Math.max(data[i], data[i + 1], data[i + 2]) < 24) rim += 1; }
        }
        return { name, cover: leaf / (w * width * h * height), foot, rim: edge ? rim / edge : 0 };
      }),
    };
  });
  expect(got.again).toBe(true); // drawn once, however many ask
  expect(got.sprigs.length).toBeGreaterThan(20);
  for (const { name, cover, foot, rim } of got.sprigs) {
    if (name === 'plain') { expect(cover).toBe(1); continue; }
    expect(cover, name).toBeGreaterThan(name === 'twig' ? 0.02 : 0.08);
    expect(cover, name).toBeLessThan(0.75);
    expect(foot, `${name} has a foot to hang it by`).toBeGreaterThan(0);
    expect(rim, `${name} has a dark rim`).toBeLessThan(0.05);
  }
});

test('a tree is where it was for a machine that cannot draw one, and as much in the way', async ({ page }) => {
  test.setTimeout(300_000);
  const town = () => page.evaluate(() => {
    const s = window.Farm3DScene;
    return { ...s.khoni(), grove: s.groveState(), standing: s.grove(), things: s.khoniSolids().map((q) => `${q.id} ${q.x.toFixed(2)} ${q.z.toFixed(2)}`) };
  });
  await load(page, '/?graphics=simple');
  const plain = await town();
  await load(page, '/?graphics=medium');
  const rich = await town();
  expect(plain.grove).toBe(null);
  for (const k of ['trees', 'tea', 'homes', 'solids']) expect(rich[k], k).toBe(plain[k]);
  // Nor is a house anywhere else for there being vines on the one before it.
  expect(rich.things).toEqual(plain.things);
  expect(rich.grove.trees).toBeGreaterThan(500);
  expect(rich.grove.forms).toBeGreaterThan(20);
  // Some hundreds of twigs to a tree, and none that is only a few.
  expect(rich.grove.twigs / rich.grove.forms).toBeGreaterThan(100);
  const kinds = new Set(rich.standing.map((t) => t.name.split(':')[0]));
  for (const k of ['round', 'fruit', 'cypress', 'poplar', 'pine', 'magnolia', 'palm', 'oak', 'greatpalm', 'hazel', 'vines', 'tea', 'persimmon', 'pomegranate', 'fig', 'rose', 'standard', 'climber']) expect([...kinds]).toContain(k);
  // The soldier's bed under his windows is planted too: a pink rose nearly as tall as she is, and one on either side.
  const bed = await page.evaluate(() => window.Farm3DScene.nino7At(2.4, 26.52)); const his = rich.standing.filter((t) => /^(rose|bush)/.test(t.name) && Math.hypot(t.x - bed[0], t.z - bed[1]) < 1.6);
  expect(his.map((t) => t.name.split(':')[0]).sort()).toEqual(['bush', 'bush', 'rose', 'rose', 'rose']); expect(Math.max(...his.map((t) => t.tall))).toBeGreaterThan(1.4);
  // And in the yards the trunks are whitewashed, at more houses than not; but nobody paints a palm.
  const houses = await page.evaluate(() => window.Farm3DScene.khoniHomes().filter((h) => !h.who).map((h) => h.house));
  const own = rich.standing.filter((t) => /^(round|fruit)/.test(t.name) && houses.some((h) => Math.hypot(h.x - t.x, h.z - t.z) < 10)); const limed = own.filter((t) => t.limed).length / own.length;
  console.log(JSON.stringify({ own: own.length, limed }));
  expect(own.length).toBeGreaterThan(100); expect(limed).toBeGreaterThan(0.5); expect(limed).toBeLessThan(0.9);
  // The town does its own in the park, whatever they are, but no palm there either.
  const parks = await page.evaluate(() => window.Farm3DScene.khoniCentre().park.trees.map(({ x, z }) => ({ x, z }))); const inThePark = (t) => parks.some((p) => Math.hypot(p.x - t.x, p.z - t.z) < 0.5);
  expect(parks.length).toBeGreaterThan(20);
  expect(rich.standing.filter((t) => t.limed && (inThePark(t) ? /palm/.test(t.name) : !/^(round|fruit)/.test(t.name)))).toEqual([]);
});

test('all of a tree is there close to, and less and less of it going off', async ({ page }) => {
  test.setTimeout(300_000);
  await load(page, '/?graphics=medium');
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene;
    const oak = s.grove().find((t) => t.name.startsWith('oak'));
    const from = (d) => { s.khoniPicture([oak.x + d, 2, oak.z], [oak.x, 4, oak.z], 45); return s.grove().find((t) => t.name.startsWith('oak')).much; };
    return { much: [6, 25, 50, 90].map(from), drawn: s.groveState().drawn };
  });
  expect(got.much[0]).toBe(1);
  for (let i = 1; i < 4; i += 1) expect(got.much[i]).toBeLessThan(got.much[i - 1]);
  expect(got.much[3]).toBeGreaterThan(0.04); // but never none
});

test('no more is drawn of a tree than there are dots to see it with, nor of its shadow', async ({ page }) => {
  test.setTimeout(300_000);
  await load(page, '/?graphics=medium');
  const from = async (height) => {
    await page.setViewportSize({ width: 390, height });
    await page.waitForFunction((h) => Math.abs(document.querySelector('canvas').clientHeight - h) < h * 0.8, height);
    return page.evaluate(async () => {
      const s = window.Farm3DScene; s.giveWay(0); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const oak = s.grove().find((t) => t.name.startsWith('oak'));
      // From that side of it where nothing else that grows is close to the lens.
      const others = s.grove().filter((t) => t !== oak && Math.hypot(t.x - oak.x, t.z - oak.z) < 90); const from = Array.from({ length: 24 }, (_, i) => [Math.cos(i * 0.2618), Math.sin(i * 0.2618)]);
      const clear = ([u, v]) => Math.min(...others.map((t) => Math.hypot(t.x - oak.x - u * 60, t.z - oak.z - v * 60))); const [u, v] = from.reduce((a, b) => (clear(b) > clear(a) ? b : a));
      const at = [8, 60].map((d) => { s.khoniPicture([oak.x + u * d, 2, oak.z + v * d], [oak.x, 4, oak.z], 45); return s.groveState().drawn; });
      // Its shadows, from all eight sides of it: from any one of them there may be a grove just past the edge of the near one.
      const shade = [[0, 0], [0, 0]]; for (let i = 0; i < 8; i += 1) { const [a, b] = [Math.cos(i * 0.7854), Math.sin(i * 0.7854)]; s.khoniPicture([oak.x + a * 60, 2, oak.z + b * 60], [oak.x, 4, oak.z], 45); s.groveState().drawn.shade.forEach(({ twigs, sticks }, k) => { shade[k][0] += twigs; shade[k][1] += sticks; }); }
      s.giveWay(5); return { at, shade };
    });
  };
  const { at: tall, shade } = await from(1000); const { at: low } = await from(300);
  // Six sides to a bough close to, four further off, and three to what is a few dots thick.
  expect(tall[0].sticks[0]).toBeGreaterThan(100); expect(tall[1].sticks[0]).toBeLessThan(tall[0].sticks[0] * 0.2); // gardens all round it, so there is always something near
  for (const at of tall) expect(at.sticks[2]).toBeGreaterThan(at.sticks[0] + at.sticks[1]);
  // The wide shadow has some five times the ground in it that the near one has, and not twice the leaves.
  const [near, wide] = shade; expect(wide[0]).toBeGreaterThan(near[0]); expect(wide[0], shade.join(' ')).toBeLessThan(near[0] * 2); expect(wide[1], shade.join(' ')).toBeLessThan(near[1] * 2.3);
  // A picture a third as high has more of them in it from side to side, and less to draw.
  const sides = ({ sticks: [a, b, c] }) => a * 6 + b * 4 + c * 3;
  for (const k of [0, 1]) { expect(low[k].twigs).toBeLessThan(tall[k].twigs * 0.95); expect(sides(low[k])).toBeLessThan(sides(tall[k]) * 0.8); }
});

test('turf grows on grass and nowhere else, and highest where nobody mows', async ({ page }) => {
  test.setTimeout(300_000);
  await load(page, '/?graphics=medium');
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene;
    await s.surfacesReady();
    await new Promise((r) => { let i = 0; const t = () => { i += 1; if (i > 3) r(); else requestAnimationFrame(t); }; t(); });
    const high = (x, z) => s.turfAt(x, z)[3];
    const [cx, cz] = s.nino7At(0, 0);
    const around = Array.from({ length: 1500 }, (_, i) => [cx + Math.cos(i * 2.4) * i * 0.04, cz + Math.sin(i * 2.4) * i * 0.04]);
    const road = around.filter(([x, z]) => [0, 1, 2, 3].every((k) => s.khoniOnRoad(x + Math.cos(k * 1.571), z + Math.sin(k * 1.571), 0)));
    const home = s.khoniHomes().map((h) => h.house);
    const [bx, bz] = s.yardPoint(0, 0);
    return {
      road: road.map(([x, z]) => high(x, z)),
      homes: home.map((h) => high(h.x, h.z)),
      bed: high(bx, bz),
      under: [s.garage().inside, s.longHouse().inside].map((r) => high(...s.yardPoint((r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2))),
      all: around.map(([x, z]) => high(x, z)),
      state: s.turfState(),
    };
  });
  expect(got.road.length).toBeGreaterThan(30);
  // But for the strip down the middle of a lane, where no wheel goes.
  expect(got.road.filter((v) => v > 0).length / got.road.length).toBeLessThan(0.1);
  expect(got.homes.length).toBeGreaterThan(30);
  expect(Math.max(...got.homes)).toBe(0);
  expect(got.bed).toBe(0);
  expect(got.under).toEqual([0, 0]); // in the garage, and in to the cow
  const mown = got.all.filter((v) => v > 0.45 && v < 0.55).length;
  const rank = got.all.filter((v) => v > 0.8).length;
  expect(mown).toBeGreaterThan(150);
  expect(rank).toBeGreaterThan(60);
  expect(mown + rank).toBeLessThan(1200);
  expect(got.state.handfuls).toBeGreaterThan(1000);
  expect(got.state.handfuls).toBeLessThan(20_000);
});

test('leaves turn, fall, and come after the flowers', async ({ page }) => {
  test.setTimeout(300_000);
  // Through the year, the same tree against the same sky.
  const seen = {};
  await load(page, '/?graphics=medium', { day: 2 });
  for (const [season, day] of [['spring', 2], ['summer', 9], ['autumn', 16], ['winter', 23]]) {
    seen[season] = await page.evaluate(async (now) => {
      const state = window.Farm3DBridge.getState();
      Object.defineProperty(state, 'hour', { get: () => 12, set() {}, configurable: true });
      state.day = now;
      const s = window.Farm3DScene;
      await s.surfacesReady();
      await new Promise((r) => { let i = 0; const t = () => { i += 1; if (i > 4) r(); else requestAnimationFrame(t); }; t(); });
      const tree = s.grove().find((t) => t.name.startsWith('cherry'));
      const img = new Image();
      // Up into the crown of it, from underneath, which is leaves and sky.
      img.src = s.khoniPicture([tree.x + 2.6, 1.2, tree.z], [tree.x, 3.1, tree.z], 40);
      await img.decode();
      const o = new OffscreenCanvas(80, 60);
      const g = o.getContext('2d');
      g.drawImage(img, 0, 0, 80, 60);
      const { data } = g.getImageData(0, 0, 80, 60);
      const n = { green: 0, gold: 0, pale: 0, season: window.Farm3DBridge.currentSeason() };
      for (let i = 0; i < data.length; i += 4) {
        const [r, v, b] = [data[i], data[i + 1], data[i + 2]];
        if (v > r * 1.04 && v > b * 1.15) n.green += 1;
        if (r > v * 1.08 && v > b * 1.25) n.gold += 1;
        if (r > 105 && r > v * 1.01 && b > v * 0.88 && b < r * 1.02) n.pale += 1;
      }
      // And over a red rose, from above it, which is ground and rose.
      const [x, z] = s.nino7At(0.9, 6.9);
      const bush = s.grove().find((t) => t.name.startsWith('rose') && Math.hypot(t.x - x, t.z - z) < 0.1);
      const near = new Image();
      near.src = s.khoniPicture([bush.x + 1.5, 2.1, bush.z], [bush.x, 0.7, bush.z], 45);
      await near.decode();
      // All of its dots: of fewer there were a third more flowers or a third less, as the wind had it.
      const whole = new OffscreenCanvas(near.width, near.height).getContext('2d');
      whole.drawImage(near, 0, 0);
      const close = whole.getImageData(0, 0, near.width, near.height).data;
      n.leafy = 0;
      n.flowers = 0;
      for (let i = 0; i < close.length; i += 4) {
        const [r, v, b] = [close[i], close[i + 1], close[i + 2]];
        if (r > 90 && r > v * 1.5) n.flowers += 1;
        if (v > r * 1.04 && v > b * 1.15) n.leafy += 1;
      }
      for (const k of ['flowers', 'leafy']) n[k] *= 19200 / close.length; // of 80 by 60
      return n;
    }, day);
    expect(seen[season].season).toBe(season);
  }
  expect(seen.summer.green).toBeGreaterThan(seen.autumn.green * 2);
  expect(seen.summer.green).toBeGreaterThan(seen.winter.green * 3);
  expect(seen.autumn.gold).toBeGreaterThan(seen.summer.gold * 2);
  expect(seen.spring.pale).toBeGreaterThan(seen.summer.pale + 100);
  // Roses are not blossom: most of them in summer, some before and after, and in winter only the wood.
  for (const season of ['spring', 'autumn']) expect(seen[season].flowers, season).toBeGreaterThan(20);
  expect(seen.summer.flowers).toBeGreaterThan(seen.spring.flowers * 1.3); // the sun alone makes 1.1 of it
  expect(seen.winter.flowers).toBe(0);
});

test('the grapes are drawn in the autumn, near by, and are nobody\'s work the rest of the year', async ({ page }) => {
  test.setTimeout(240_000);
  await load(page, '/?graphics=medium', { day: 2 });
  const seen = await page.evaluate(async () => {
    const s = window.Farm3DScene; const st = window.Farm3DBridge.getState(); const out = {};
    s.board(); s.travel('khoni'); s.alight();
    for (const [where, x, z] of [['under', ...s.nino7At(-6.5, -4)], ['bazaar', -66, -33]]) {
      s.putHerAt(x, z, 0);
      // The camera comes after her, which takes it a moment from the other end of the town.
      for (let i = 0; i < 200 && Math.hypot(s.cameraAt().x - s.farmerAt().x, s.cameraAt().z - s.farmerAt().z) > 14; i += 1) await new Promise(requestAnimationFrame);
      for (const day of [2, 9, 16, 23]) {
        st.day = day; for (let i = 0; i < 4; i += 1) await new Promise(requestAnimationFrame);
        out[`${where} ${window.Farm3DBridge.currentSeason()}`] = s.khoni().grapes;
      }
    }
    return out;
  });
  // Nine to a bunch and twenty sides to a berry: ten thousand triangles that nobody would have seen.
  expect(seen['under autumn']).toBeGreaterThan(8000); expect(seen['bazaar autumn']).toBeLessThan(2000);
  for (const season of ['spring', 'summer', 'winter']) expect([season, seen[`under ${season}`], seen[`bazaar ${season}`]]).toEqual([season, 0, 0]);
});
