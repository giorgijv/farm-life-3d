import { test, expect } from '@playwright/test';

/* What everything is made of (surfaces.js, docs/GRAPHICS_PLAN.md step 2): the
   sheets themselves, how a face is cut from one, and that they are still there
   when a graphics card has been taken away and given back. */

test.use({ serviceWorkers: 'block' }); // it would fetch what a test means to go without
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 100, day: 3, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function load(page, address) {
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, { ...save, lastSeenAt: Date.now() }]);
  /* As small a picture as there is, from the start: a machine with no card gets there
     anyway, and it is not to happen between one measurement and the next. And the old
     figures, which are here sooner; people.spec.js is about the others. */
  await page.route(/\/(people|beasts)\//, (r) => r.abort());
  await page.goto(address);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => window.Farm3DScene.giveWay(5));
}
/* A page with the import map and none of the game. */
async function bare(page) {
  await page.route('**/bare.html', async (r) => {
    const index = await (await page.request.get('/index.html')).text();
    r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` });
  });
  await page.goto('/bare.html');
}

test('each sheet is as bright as what it is put on, uses its range, and has no seam', async ({ page }) => {
  await bare(page);
  const { sheets, error } = await page.evaluate(async () => {
    const THREE = await import('three');
    const S = await import('/surfaces.js');
    const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') });
    const N = 256;
    // Twice: the second begins somewhere in the middle of each sheet.
    const [over, up] = [96, 152];
    const made = S.buildSurfaces(renderer, { size: N, lean: 1 });
    const moved = S.buildSurfaces(renderer, { size: N, lean: 1, start: [over / N, up / N] });
    await Promise.all([made.ready, moved.ready]);
    const gl = renderer.getContext();
    const error = gl.getError();
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    const read = (target, layer) => {
      const buf = new Uint8Array(N * N * 4);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, renderer.properties.get(target.texture).__webglTexture, 0, layer);
      gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      return buf;
    };
    const sheets = Object.keys(S.SHEETS).map((name, i) => {
      const [t, f] = [read(made.tint, i), read(made.form, i)];
      const sum = [0, 0, 0];
      let [cut, high, lean] = [0, 0, 0];
      for (let k = 0; k < t.length; k += 4) {
        for (let c = 0; c < 3; c += 1) { sum[c] += t[k + c]; if (t[k + c] === 255) cut += 1; }
        high = Math.max(high, t[k + 3]);
        if (Math.max(Math.abs(f[k] - 127.5), Math.abs(f[k + 1] - 127.5)) > 1) lean += 1;
      }
      // Cut from the middle of it, and across where it joins on to itself, it is
      // the same but for that.
      const m = read(moved.tint, i);
      let apart = 0;
      for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
        const [p, q] = [(y * N + x) * 4, (((y + up) % N) * N + ((x + over) % N)) * 4];
        for (let c = 0; c < 4; c += 1) if (Math.abs(m[p + c] - t[q + c]) > 12) { apart += 1; break; }
      }
      return { name, bright: sum.map((v) => v / (N * N) / 127.5), cut: cut / (N * N * 3), high, lean: lean / (N * N), apart: apart / (N * N) };
    });
    return { sheets, error };
  });
  expect(error).toBe(0);
  test.info().annotations.push({ type: 'seen', description: JSON.stringify(sheets.map((q) => [q.name, q.apart, q.lean])) });
  expect(sheets.length).toBeGreaterThan(20);
  for (const s of sheets) {
    const luma = s.bright[0] * 0.3 + s.bright[1] * 0.6 + s.bright[2] * 0.1;
    expect(luma, `${s.name} is as bright as it was painted`).toBeGreaterThan(0.95);
    expect(luma, s.name).toBeLessThan(1.05);
    expect(s.cut, `${s.name} is not burnt out`).toBeLessThan(0.03);
    expect(s.high, `${s.name} stands as high as DEEP says`).toBeGreaterThan(170);
    expect(s.lean, `${s.name} is not flat`).toBeGreaterThan(0.02);
    expect(s.apart, `${s.name} joins on to itself`).toBeLessThan(0.01);
  }
});

test('bricks lie level, ridges run down a roof and a board has its grain along it, whichever way a house stands', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const { Blocks } = await import('/blocks.js');
    const { madeOf, stuffOf, STUFF_NAMES, SHEETS, STUFF, FINE } = await import('/surfaces.js');
    madeOf('brick', '#010203');
    madeOf('sheet', '#010204');
    madeOf('wood', '#010205');
    madeOf('grass', '#010206');
    madeOf('asphalt', '#010207');
    const cutOf = (draw, layer = 'solid', grained = true) => {
      const blocks = new Blocks(400, grained);
      draw(blocks, blocks.at(3, -7, 0.7).on(layer));
      const geo = blocks.build({}).children[0].geometry;
      const at = geo.attributes.made;
      const p = geo.attributes.position;
      if (!at) return null;
      return Array.from({ length: p.count }, (_, i) => {
        const size = SHEETS[STUFF[STUFF_NAMES[at.getZ(i)]].sheet];
        return { x: p.getX(i), y: p.getY(i), z: p.getZ(i), u: (at.getX(i) / FINE) * size, v: (at.getY(i) / FINE) * size, of: STUFF_NAMES[at.getZ(i)], fray: (at.getW(i) - 1) / 1000 };
      });
    };
    // How far two corners of a face are apart, and how far on the sheet.
    const steps = (v) => [0, 1, 2].map((i) => { const [a, b] = [v[i], v[(i + 1) % 3]]; return { flat: Math.hypot(b.x - a.x, b.z - a.z), up: Math.abs(b.y - a.y), u: Math.abs(b.u - a.u), v: Math.abs(b.v - a.v) }; });
    return {
      wall: steps(cutOf((b, pen) => pen.quad([0, 0, 1], [3, 0, 1], [3, 2, 1], [0, 2, 1], '#010203'))),
      // Four along and three up: five up the slope.
      roof: steps(cutOf((b, pen) => pen.tri([0, 0, 4], [6, 0, 4], [6, 3, 0], '#010204'))),
      picket: steps(cutOf((b, pen) => pen.quad([0, 0, 1], [0.1, 0, 1], [0.1, 1.2, 1], [0, 1.2, 1], '#010205'))),
      rail: steps(cutOf((b, pen) => pen.quad([0, 0, 1], [2.4, 0, 1], [2.4, 0.1, 1], [0, 0.1, 1], '#010205'))),
      named: cutOf((b, pen) => pen.made('straw').tri([0, 0, 1], [1, 0, 1], [1, 1, 1], '#010203'))[0].of,
      unnamed: cutOf((b, pen) => pen.tri([0, 0, 1], [1, 0, 1], [1, 1, 1], '#fedcba'))[0].of,
      plain: stuffOf('#fedcba'),
      none: cutOf((b, pen) => pen.tri([0, 0, 1], [1, 0, 1], [1, 1, 1], '#010203'), 'solid', false),
      // The fray goes outwards, whichever way round the corners came.
      frays: [[[0, 0], [4, 0], [4, 4], [0, 4]], [[0, 0], [0, 4], [4, 4], [4, 0]]].map((ring) => cutOf((b) => b.frayed('ground', ring, 0, '#010206', 0.5), 'ground')
        .map((q) => ({ out: q.x < -0.4 || q.x > 4.4 || q.z < -0.4 || q.z > 4.4, in: q.x > -0.01 && q.x < 4.01 && q.z > -0.01 && q.z < 4.01, fray: q.fray }))),
      // The middle of a street is the middle of its sheet; other tarmac is nowhere near one.
      street: cutOf((b) => b.flat('ground', [0, 2], [0, -2], [5, -2], [5, 2], 0, '#010207', 1, [[70, 2], [70, -2], [75, -2], [75, 2]])).map((q) => q.v),
      patch: cutOf((b) => b.flat('ground', [0, 2], [0, -2], [5, -2], [5, 2], 0, '#010207')).map((q) => q.v),
    };
  });
  const near = (a, b) => expect(Math.abs(a - b)).toBeLessThan(0.02);
  for (const s of got.wall) { near(s.u, s.flat); near(s.v, s.up); }
  const [along, up] = got.roof;
  near(along.u, 6); near(along.v, 0);
  near(up.u, 0); near(up.v, 5);
  for (const s of got.picket) { near(s.u, s.up); near(s.v, s.flat); }
  for (const s of got.rail) { near(s.u, s.flat); near(s.v, s.up); }
  expect(got.named).toBe('straw');
  expect(got.unnamed).toBe('plain');
  expect(got.plain).toBe(0);
  expect(got.none, 'a machine without a card is not sent any of it').toBe(null);
  for (const ring of got.frays) for (const q of ring) { expect(q.fray).toBe(q.out ? 1 : 0); expect(q.in).toBe(!q.out); }
  expect(Math.min(...got.street)).toBeCloseTo(-2, 1);
  expect(Math.max(...got.street)).toBeCloseTo(2, 1);
  expect(Math.min(...got.patch)).toBeGreaterThan(20);
});

test('the town is made of something, and still is when the card has been away', async ({ page }) => {
  test.setTimeout(300_000);
  const said = [];
  page.on('console', (m) => { if (/error|warning/.test(m.type()) && /GL_INVALID|INVALID_OP|shader|program/i.test(m.text()) && !/CONTEXT_LOST|context lost/i.test(m.text())) said.push(m.text().slice(0, 300)); });
  await page.setViewportSize({ width: 360, height: 420 });
  await load(page, '/?graphics=medium');
  await page.evaluate(() => {
    Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => 12, set() {}, configurable: true });
    window.pictures = (n) => new Promise((done) => { let i = 0; const next = () => { i += 1; if (i > n) done(); else requestAnimationFrame(next); }; next(); });
    // The street outside, from as high as her eyes, as so many grey dots.
    window.road = async () => {
      const s = window.Farm3DScene;
      const [x, z] = s.nino7At(0, 0);
      // Well in from the edge of it.
      const spots = Array.from({ length: 2000 }, (_, i) => ({ x: x + Math.cos(i * 2.4) * i * 0.03, z: z + Math.sin(i * 2.4) * i * 0.03 }));
      const road = spots.find((q) => [0, 1, 2, 3].every((k) => s.khoniOnRoad(q.x + Math.cos(k * 1.571) * 1.5, q.z + Math.sin(k * 1.571) * 1.5, 0)));
      const img = new Image();
      img.src = s.khoniPicture([road.x, 1.7, road.z + 0.4], [road.x, 0, road.z], 50);
      await img.decode();
      const o = new OffscreenCanvas(96, 72);
      const g = o.getContext('2d');
      g.drawImage(img, 0, 0, 96, 72);
      const { data } = g.getImageData(0, 0, 96, 72);
      return Array.from({ length: 96 * 72 }, (_, i) => (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3);
    };
  });
  const count = await page.evaluate(async () => { await window.Farm3DScene.surfacesReady(); return window.Farm3DScene.graphics().sheets; });
  expect(count).toBeGreaterThan(20);
  // With nobody about, nor the shadow of anybody.
  await page.evaluate(() => { window.Farm3DScene.khoniTrafficOut(true); window.Farm3DScene.khoniFolkOut(true); return window.pictures(6); });
  const before = await page.evaluate(() => window.road());
  // Hardly two dots side by side on it are the same.
  const plain = (dots) => dots.filter((v, i) => i && Math.abs(v - dots[i - 1]) < 0.5).length / dots.length;
  expect(plain(before)).toBeLessThan(0.45);

  await page.evaluate(async () => {
    const canvas = document.getElementById('farmCanvas');
    const lose = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    const back = new Promise((r) => canvas.addEventListener('webglcontextrestored', r, { once: true }));
    lose.loseContext();
    await new Promise((r) => setTimeout(r, 200));
    lose.restoreContext();
    await back;
    await window.Farm3DScene.surfacesReady();
    await window.pictures(6);
  });
  const after = await page.evaluate(() => window.road());
  expect(plain(after)).toBeLessThan(0.45);
  // And it is the same road.
  const apart = before.map((v, i) => Math.abs(v - after[i]));
  expect(apart.reduce((sum, v) => sum + v, 0) / apart.length).toBeLessThan(2);
  expect(said).toEqual([]);
});
