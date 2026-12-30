/* Houses and shops close to, graphics step seven (behind.js, wares.js,
   fittings.js). What a window, a heap of tomatoes or a gutter is made of is asked
   for by itself, on an empty page; two pages have the game in them, one with a
   graphics card's town and one without, to see that it is the same town. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block' });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 100, day: 3, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function load(page, address) {
  await page.setViewportSize({ width: 360, height: 420 });
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, { ...save, lastSeenAt: Date.now() }]);
  await page.route(/\/(people|beasts)\//, (r) => r.abort()); // they have tests of their own
  await page.goto(address);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => window.Farm3DScene.giveWay(5));
}
/* A page with the import map and none of the game, and a pen that writes what a
   graphics card can use. */
async function bare(page) {
  await page.route('**/bare.html', async (r) => {
    const index = await (await page.request.get('/index.html')).text();
    r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` });
  });
  await page.goto('/bare.html');
  await page.evaluate(async () => {
    window.THREE = await import('three');
    window.B = await import('/blocks.js');
    window.P = await import('/behind.js');
    window.W = await import('/wares.js');
    window.F = await import('/fittings.js');
    window.MAP = (await import('/khonimap.js')).MAP;
    /* What `draw` draws, as a list of corners for each layer. */
    window.drawn = (draw, at = [0, 0, 0]) => {
      const blocks = new B.Blocks(400, true); draw(blocks.at(...at).on('near').of(1).tone(1));
      const out = {}; const plain = new THREE.MeshBasicMaterial(); blocks.build(new Proxy({}, { get: () => plain }));
      for (const m of blocks.meshes) { const p = m.geometry.attributes.position; (out[m.userData.layer] ??= []).push(...Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)])); }
      return out;
    };
  });
}

test('a pane of glass knows which window it is in, and where in it', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => ['f', 'r', 'k', 'l'].map((side) => {
    const blocks = new B.Blocks(400, true); const pen = blocks.at(0, 0);
    P.pane(pen, { w: 8, d: 6 }, side, 1.5, 0.9, 1.4, 1.2, '#ffffff', 0.37, { panes: 3, sort: P.ROOM.bread, sill: 0.85 });
    blocks.build(new Proxy({}, { get: () => new THREE.MeshBasicMaterial() }));
    const glass = blocks.meshes.find((m) => m.userData.layer === 'panes').geometry.attributes; const frame = blocks.meshes.find((m) => m.userData.layer === 'solid').geometry.attributes.position;
    const corners = Array.from({ length: glass.position.count }, (_, i) => ({ u: (glass.color.getX(i) - 0.5) * 16, v: glass.color.getY(i) * 8, room: Math.round(glass.color.getZ(i) * 255), whose: glass.color.getW(i), size: [glass.made.getX(i), glass.made.getY(i), glass.made.getZ(i)], at: [glass.position.getX(i), glass.position.getY(i), glass.position.getZ(i)], n: [glass.normal.getX(i), glass.normal.getZ(i)] }));
    // How far out of the wall: along the way it faces, less half the house.
    const way = corners[0].n; const half = side === 'f' || side === 'k' ? 3 : 4; const out = (p) => p[0] * way[0] + p[2] * way[1] - half;
    return { side, corners, glassOut: Math.max(...corners.map((c) => out(c.at))), frameOut: Math.max(...Array.from({ length: frame.count }, (_, i) => out([frame.getX(i), frame.getY(i), frame.getZ(i)]))) };
  }));
  const faces = { f: [0, 1], r: [1, 0], k: [0, -1], l: [-1, 0] };
  for (const { side, corners, glassOut, frameOut } of got) {
    expect(corners, side).toHaveLength(3 * 6);
    for (const c of corners) {
      expect(c.n.map(Math.round), side).toEqual(faces[side]);
      expect(c.room).toBe(3);
      expect(c.whose).toBeCloseTo(0.02 + 0.4 * 0.37, 3);
      expect(c.size).toEqual([1380, 1180, 850]);
      expect(Math.abs(c.u)).toBeLessThan(0.7);
      expect(c.v).toBeCloseTo(c.at[1] - 0.9 + 0.85, 2); // so high above the floor of the room as it is above the sill of the window
    }
    expect(Math.min(...corners.map((c) => c.u))).toBeLessThan(-0.55);
    expect(Math.max(...corners.map((c) => c.u))).toBeGreaterThan(0.55);
    expect(glassOut, side).toBeGreaterThan(0); // in front of the wall
    expect(frameOut, side).toBeGreaterThan(glassOut + 0.03); // and its frame in front of it
  }
});

test('behind the glass there is a room, lit when somebody is up', async ({ page }) => {
  const said = []; page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) said.push(m.text()); });
  await bare(page);
  const got = await page.evaluate(async () => {
    const { buildDaylight } = await import('/daylight.js'); const { choose } = await import('/graphics.js');
    const N = 160; const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') }); renderer.setSize(N, N, false);
    const { spec } = choose({ software: false, floats: true }, 'medium'); const sky = buildDaylight(renderer, spec, { sun: new THREE.DirectionalLight() }); // what stands in the street is lit by it
    const hour = (alt, dark) => sky.update({ alt, toward: new THREE.Vector3(0.4, Math.max(0.05, Math.sin(alt / 57.3)), 0.7), dark });
    const u = { uLit: { value: 0 }, uGlow: { value: 1 }, uOpen: { value: 0 }, uTime: { value: 0 } }; const material = P.buildPanes(u);
    const target = new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType });
    /* The window `v`, seen from (x, 1.6, 3): what is seen at the same places on its
       glass whoever looks, as [r, g, b] each. */
    const look = (v, sort, x, sun) => {
      const blocks = new B.Blocks(400, true); P.pane(blocks.at(0, 0), { w: 6, d: 0 }, 'f', 0, 0.6, 2.2, 1.8, '#ffffff', v, { panes: 1, sort, sill: 0.42 });
      const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#ffffff', 100, 400); scene.add(blocks.build(new Proxy({}, { get: (_, layer) => (layer === 'panes' ? material : new THREE.MeshBasicMaterial({ color: 0 })) })));
      const light = new THREE.DirectionalLight('#ffffff', sun * 3); light.position.set(3, 6, 5); scene.add(light, new THREE.HemisphereLight('#bcd4ff', '#807060', sun));
      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50); camera.position.set(x, 1.6, 3); camera.lookAt(0, 1.5, 0); camera.updateMatrixWorld();
      renderer.setRenderTarget(target); renderer.render(scene, camera); const px = new Float32Array(N * N * 4); renderer.readRenderTargetPixels(target, 0, 0, N, N, px);
      const seen = [];
      for (let a = -0.85; a <= 0.86; a += 0.1) for (let b = 0.85; b <= 2.16; b += 0.1) {
        const p = new THREE.Vector3(a, b, 0.012).project(camera); const o = (Math.floor((p.y * 0.5 + 0.5) * N) * N + Math.floor((p.x * 0.5 + 0.5) * N)) * 4;
        seen.push([0, 1, 2].map((i) => px[o + i]));
      }
      return seen;
    };
    const mean = (l) => l.flat().reduce((x, y) => x + y, 0) / l.length / 3; const hue = (l, i) => l.reduce((x, y) => x + y[i], 0) / l.length;
    const apart = (l, m) => mean(l.map((c, i) => c.map((x, k) => Math.abs(x - m[i][k])))) / (mean(l) + mean(m)) * 2;
    const error = () => renderer.getContext().getError();
    hour(-20, 1); u.uLit.value = 0.5; const up = look(0.2, P.ROOM.home, 0, 0); const abed = look(0.8, P.ROOM.home, 0, 0); const telly = look(0.13, P.ROOM.home, 0, 0); // 0.13 × 23 = 2.99
    hour(45, 0); u.uLit.value = 0; u.uGlow.value = 0.35; const day = look(0.2, P.ROOM.home, 0, 1); const other = look(0.6, P.ROOM.home, 0, 1);
    u.uOpen.value = 1; const open = look(0.4, P.ROOM.shop, -1.2, 1); u.uOpen.value = 0; const shut = look(0.4, P.ROOM.shop, -1.2, 1);
    // And after dark, when there is nothing in the glass but what is behind it.
    hour(-20, 1); u.uGlow.value = 1.2; u.uOpen.value = 1; const shop = look(0.4, P.ROOM.shop, -1.2, 0); const shopAgain = look(0.4, P.ROOM.shop, -1.2, 0); const shopBeside = look(0.4, P.ROOM.shop, 1.2, 0); const shoes = look(0.4, P.ROOM.shoes, -1.2, 0);
    return { error: error(), up: mean(up), warm: hue(up, 0) / hue(up, 2), telly: hue(telly, 0) / hue(telly, 2), abed: mean(abed), day: mean(day), other: apart(day, other), again: apart(shop, shopAgain), beside: apart(shop, shopBeside), trade: apart(shop, shoes), open: mean(open), shut: mean(shut) };
  });
  expect(said.filter((l) => /shader|THREE|GL_/i.test(l))).toEqual([]);
  expect(got.error).toBe(0);
  expect(got.up).toBeGreaterThan(got.abed * 8);
  expect(got.warm).toBeGreaterThan(1.3); // a lamp
  expect(got.telly).toBeLessThan(0.95); // and a television
  expect(got.day).toBeGreaterThan(0.004); // by day it is dim in there, and not black
  expect(got.other).toBeGreaterThan(0.12); // no two alike
  expect(got.again).toBe(0);
  expect(got.beside).toBeGreaterThan(0.2); // it is a room: from beside it, other things are seen through the same glass
  expect(got.trade).toBeGreaterThan(0.12); // shoes are not groceries
  expect(got.open).toBeGreaterThan(got.shut * 1.2);
});

test('what is for sale is what is ripe, lies in its crate, and is less far off', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => {
    const wares = W.buildWares(); const blocks = new B.Blocks(400, true);
    for (let i = 0; i < 12; i += 1) wares.at(blocks.at(i * 3, 0), 'stall'); // side by side
    const camera = new THREE.PerspectiveCamera(); const seasons = {};
    const settle = (season) => { let most = 0; for (let i = 0; i < 40; i += 1) { const before = wares.state().map((s) => s.level).join(); const had = wares.places.reduce((n, p) => n + p.made.slice(0, 2).filter(Boolean).length, 0); wares.sort(camera, season); most = Math.max(most, wares.places.reduce((n, p) => n + p.made.slice(0, 2).filter(Boolean).length, 0) - had); if (i > 12 && before === wares.state().map((s) => s.level).join()) break; } return most; };
    for (const season of ['spring', 'summer', 'autumn', 'winter']) {
      camera.position.set(16, 1.6, 3); const most = settle(season);
      const levels = wares.state().map((s) => s.level); const where = wares.places.map((p) => Math.hypot(p.x - 16, 0.6, 3)); const out = [];
      for (const p of wares.places) if (p.level === 0) {
        const g = p.mesh.geometry; const at = g.attributes.position; let low = 9; let high = -9; let wide = 0; let bad = 0;
        for (let i = 0; i < at.count; i += 1) { const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]; if (![x, y, z].every(Number.isFinite)) bad += 1; if (Math.abs(x) < 1.15) { low = Math.min(low, y); high = Math.max(high, y); wide = Math.max(wide, Math.abs(z - 0.05)); } }
        out.push({ sort: p.sort, low, high, wide, bad, triangles: g.index.count / 3 });
      }
      seasons[season] = { stock: wares.state().map((s) => [s.sort, s.stock]), most, levels, where, out };
    }
    // The same stall, from further and further.
    const far = [2.5, 12, 40, 80].map((d) => { camera.position.set(0, 1.6, d); settle('winter'); const [s] = wares.state(); return { level: s.level, triangles: s.triangles, shown: wares.places[0].mesh.visible, shade: wares.places[0].mesh.castShadow }; });
    return { seasons, far, levels: W.WARE_LEVELS };
  });
  const names = Object.keys(got.seasons);
  for (const name of names) {
    const s = got.seasons[name];
    expect(s.most, name).toBeLessThanOrEqual(2); // no picture waits for more
    for (const [i, d] of s.where.entries()) expect(s.levels[i], `${name} ${d}`).toBe(got.levels.findIndex((l) => d < l));
    expect(s.out.length, name).toBeGreaterThan(2);
    for (const o of s.out) {
      expect(o.bad, `${name} ${o.sort}`).toBe(0);
      expect(o.low, `${name} ${o.sort}`).toBeGreaterThan(0.78); // on the table, and not through it
      expect(o.high, `${name} ${o.sort}`).toBeLessThan(1.45);
      expect(o.wide, `${name} ${o.sort}`).toBeLessThan(0.5);
      expect(o.triangles, `${name} ${o.sort}`).toBeLessThan(60_000);
    }
  }
  // Nobody has the same on the table in January as in August.
  const fresh = (name) => JSON.stringify(got.seasons[name].stock.filter(([sort]) => ['salad', 'fruit', 'orchard'].includes(sort)));
  expect(new Set(names.map(fresh)).size).toBe(4);
  const all = (name) => got.seasons[name].stock.flatMap(([, stock]) => stock);
  expect(all('summer')).toContain('peach'); expect(all('winter')).not.toContain('peach');
  expect(all('winter')).toContain('mandarin'); expect(all('summer')).not.toContain('mandarin');
  expect(got.far.map((f) => f.level)).toEqual([0, 1, 2, -1]);
  expect(got.far[3].shown).toBe(false);
  expect(got.far.slice(0, 3).map((f) => f.shade)).toEqual([true, false, false]); // each tomato's shade costs as much as the tomato, and from twelve metres it is the crate's one sees
  expect(got.far[1].triangles).toBeLessThan(got.far[0].triangles * 0.6);
  expect(got.far[2].triangles).toBeLessThan(got.far[1].triangles * 0.25);
});

test('gutters, pipes and dishes hang on the house they are for', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => {
    const span = (l, i) => [Math.min(...l.map((p) => p[i])), Math.max(...l.map((p) => p[i]))]; const box = (l) => [0, 1, 2].map((i) => span(l, i));
    const pipe = box(drawn((pen) => F.downpipe(pen, 2, 3.2, 4.4, 1, 4)).near);
    const gutter = box(drawn((pen) => F.gutter(pen, -3, 3, 3.2, 4.4, 1)).near);
    const tube = drawn((pen) => F.tube(pen, [0, 0, 0], [1, 2, 3], 0.05, '#ffffff')).near;
    const line = [1, 2, 3].map((v) => v / Math.hypot(1, 2, 3)); const off = tube.map((p) => { const t = p.reduce((s, v, i) => s + v * line[i], 0); return Math.hypot(...p.map((v, i) => v - line[i] * t)); });
    /* Every dish there would be on the four sides of a house turned so: how far
       the way it looks is from the south, which is where they all are to look. */
    const south = new THREE.Vector3(-MAP.north.x, 0, -MAP.north.z).normalize(); const dishes = [];
    for (const yaw of [0, 0.8, 1.7, 2.9, 4.4, 5.6]) for (const side of ['f', 'r', 'k', 'l']) {
      const l = drawn((pen) => F.putUp(pen, { w: 8, d: 6 }, 7, [[side, 0, 2]], { dishes: 1, coolers: 0 }), [0, 0, yaw]).near; if (!l) continue;
      const looks = new THREE.Vector3(); const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
      for (let i = 0; i < l.length; i += 3) { a.set(...l[i]); b.set(...l[i + 1]).sub(a); c.set(...l[i + 2]).sub(a); b.cross(c); if (b.length() > 0.011) looks.add(b.multiplyScalar(Math.sign(b.y))); } // the bowl of it, whichever face
      looks.setY(0).normalize(); dishes.push({ yaw, side, off: looks.angleTo(south) });
    }
    return { pipe, gutter, off: [Math.min(...off), Math.max(...off)], dishes };
  });
  expect(got.pipe[1][0]).toBeGreaterThan(0.05); // nearly to the ground
  expect(got.pipe[1][0]).toBeLessThan(0.25);
  expect(got.pipe[1][1]).toBeCloseTo(3.14, 1); // from under the gutter
  expect(got.pipe[2][0]).toBeGreaterThan(3.99); // never into the wall at 4
  expect(got.gutter[0]).toEqual([-3, 3]);
  expect(got.gutter[2][0]).toBeCloseTo(4.4, 2); // hung on the edge of the roof
  expect(got.off[0]).toBeCloseTo(0.05, 3); expect(got.off[1]).toBeCloseTo(0.05, 3);
  expect(new Set(got.dishes.map((d) => d.yaw)).size).toBe(6);
  for (const d of got.dishes) expect(d.off, `${d.side} of a house at ${d.yaw}`).toBeLessThan(0.2);
});

test('the town is the same town, with a card and without one', async ({ browser }) => {
  test.setTimeout(240_000);
  const ask = async (address) => {
    const page = await browser.newPage(); const said = []; page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load/.test(m.text())) said.push(m.text()); }); page.on('pageerror', (e) => said.push(String(e)));
    await load(page, address);
    const got = await page.evaluate(async () => { const s = window.Farm3DScene; await s.solidsReady(); const { market } = (await import('/khonisites.js')).SITES;
      const c = s.khoniCentre(); s.putHerAt(c.stalls[4].buyer.x, c.stalls[4].buyer.z, 0); for (let i = 0; i < 30 && s.khoniCloseUp().wares && !(s.khoniCloseUp().wares.some((w) => w.level === 0)); i += 1) await new Promise((r) => { setTimeout(r, 400); });
      const at = (u, v) => [market.x + Math.cos(market.yaw) * u + Math.sin(market.yaw) * v, market.z - Math.sin(market.yaw) * u + Math.cos(market.yaw) * v]; const floor = [];
      if (s.turfAt(0, 0)) for (const u of [-0.35, 0, 0.35]) for (const v of [-0.35, 0, 0.35]) floor.push(s.turfAt(...at(u * market.w, v * market.d))[3]);
      return { homes: s.khoniHomes(), solids: s.khoniSolids(), centre: c, close: s.khoniCloseUp(), floor, look: s.khoniLook() }; });
    await page.close(); return { ...got, said };
  };
  const [plain, rich] = await Promise.all([ask('/'), ask('/?graphics=medium')]);
  expect(plain.said).toEqual([]); expect(rich.said).toEqual([]);
  // Nobody's house moved for having a gutter put on it, and nothing new is in the way.
  for (const h of rich.homes) { expect(h.drop, `home ${h.id}`).toHaveLength(3); delete h.drop; } // where its cable comes in
  expect(rich.homes).toEqual(plain.homes);
  expect(rich.solids).toEqual(plain.solids);
  expect(rich.centre).toEqual(plain.centre);
  // Without a card there is none of it to pay for.
  expect(plain.close.panes).toEqual([]);
  expect(plain.close.wares).toBeNull();
  const { panes, wares } = rich.close;
  expect(panes.length).toBeGreaterThan(500);
  for (const p of panes) { expect(p.w).toBeGreaterThan(300); expect(p.h).toBeGreaterThan(300); expect(p.whose).toBeGreaterThan(0.01); expect(p.whose).toBeLessThan(0.43); }
  expect(new Set(panes.map((p) => p.room)).size).toBeGreaterThan(10); // homes, offices, and a dozen trades
  expect(new Set(panes.map((p) => p.whose.toFixed(4))).size).toBeGreaterThan(200);
  expect(wares.filter((w) => w.what === 'stall').length).toBe(rich.centre.stalls.length);
  expect(wares.some((w) => w.level === 0)).toBe(true); // she is at one
  expect(Math.max(...rich.floor)).toBe(0); // grass came up through the floor of the covered market once
  expect(rich.look.uOpen).toBe(1); // it is eleven in the morning
});
