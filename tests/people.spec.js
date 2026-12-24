/* The figures of graphics step five (bodies.js, gait.js, people/). What can be
   asked of the files and of the sums is asked on an empty page; one page has the
   game in it, at the least level that draws them, as small as it goes. */
const { test, expect } = require('@playwright/test');

test.use({ serviceWorkers: 'block' });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  day: 3, hour: 11, coins: 500, unlockedPlots: 16, plots: [], cows: [], chickens: [], sheep: [], wolves: [], thieves: [],
  inventory: { wheat: 30, greens: 0, corn: 0, cucumber: 0, carrot: 5, tomato: 10, pumpkin: 5, aubergine: 0, milk: 0, egg: 0, wool: 0 },
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function load(page, address) {
  await page.setViewportSize({ width: 360, height: 420 });
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, { ...save, lastSeenAt: Date.now() }]);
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
  await page.evaluate(async () => {
    window.B = await import('/bodies.js');
    window.G = await import('/gait.js');
    window.stock = await window.B.fetchBodies({ size: 256 });
    await window.stock.rest();
  });
}

test('everybody in the file is whole, has clothes on, and nothing under them', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => [...window.stock.figures.values()].map((f) => {
    const { bone, pull, kind } = f.geo.attributes;
    const index = f.geo.index.array;
    const out = { name: f.name, parts: f.parts.map(([, n]) => n / 3), astray: 0, untied: 0, skin: 0, bareBody: 0, cloth: 0, shins: 0 };
    for (const i of index) if (i >= bone.count) out.astray += 1;
    const shin = 16;
    for (let i = 0; i < bone.count; i += 1) {
      const sum = pull.getX(i) + pull.getY(i) + pull.getZ(i) + pull.getW(i);
      if (Math.abs(sum - 1) > 0.02) out.untied += 1;
      const ink = kind.getX(i) % 16;
      if (kind.getX(i) >= 16) out.cloth += 1;
      // Which of the twenty it goes with most: from the hips to the chest there is to be no skin at all but at a collar.
      if (ink === 0) { out.skin += 1; const b = bone.getX(i); if (b === 0 || b === 1) out.bareBody += 1; if (b >= shin && b < shin + 2) out.shins += 1; }
    }
    return out;
  }));
  expect(got.map((f) => f.name).sort()).toEqual(['ana', 'bebia', 'bichi', 'eka', 'gio', 'gogo', 'her', 'him', 'keeper', 'lali', 'levan', 'mamao', 'nana', 'papa', 'zaza', 'zurab']);
  for (const f of got) {
    expect(f, f.name).toMatchObject({ astray: 0, untied: 0, bareBody: 0 });
    expect(f.skin, f.name).toBeGreaterThan(200); // a face and two hands
    expect(f.cloth, f.name).toBeGreaterThan(200);
    // Close to, across the road, and further off than that.
    expect(f.parts).toHaveLength(3);
    expect(f.parts[0], f.name).toBeLessThan(9000);
    expect(f.parts[1], f.name).toBeLessThan(f.parts[0] * 0.45);
    expect(f.parts[2], f.name).toBeLessThan(f.parts[1] * 0.45);
  }
  // Legs are bare below a skirt and nowhere else.
  expect(got.filter((f) => f.shins > 20).map((f) => f.name).sort()).toEqual(['bebia', 'lali', 'nana']);
});

test('a foot that is down stays where it was put, and nobody is off the ground', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => {
    const { bear, jointAt, strideOf, POSE } = window.G;
    const out = [];
    for (const f of window.stock.figures.values()) for (const speed of [0, 0.7, 1.35, 3.4]) {
      const b = { ...window.B.atEase(), tall: f.tall, p: new Float32Array(POSE), stride: speed ? 1 : 0, speed, apart: 1.2 };
      const rows = new Float32Array(20 * 12);
      const k = f.tall / 1.7;
      let x = 0; let was = null; let slid = 0; let down = 0; let low = 9; let high = 0; let steps = 0; let nought = 0;
      const dt = 1 / 240;
      const n = speed ? Math.round(strideOf(speed, f.tall) / speed / dt) : 60;
      for (let i = 0; i <= n; i += 1) {
        b.phase = (i / n) % 1; b.t += dt; x += speed * dt;
        bear(f, b, rows, 0);
        if (rows.some((v) => !Number.isFinite(v))) nought += 1;
        const feet = ['footL', 'footR'].map((name) => { const p = jointAt(f, rows, 0, name); return [p[0], p[1], p[2] + x]; });
        const lowest = Math.min(feet[0][1], feet[1][1]);
        low = Math.min(low, lowest); high = Math.max(high, lowest);
        // Flat on the ground, an ankle is as high as it is stood still.
        if (was) feet.forEach((p, s) => { if (p[1] < f.ankle + 0.003 * k && was[s][1] < f.ankle + 0.003 * k) { down += dt; slid += Math.abs(p[2] - was[s][2]); steps += 1; } });
        was = feet;
      }
      out.push({ who: `${f.name} at ${speed}`, speed, slid: down ? slid / down : 0, down: down / (n * dt * 2), low: low - f.ankle, high: high - f.ankle, nought });
    }
    return out;
  });
  expect(got).toHaveLength(64);
  for (const g of got) {
    expect(g.nought, g.who).toBe(0);
    expect(g.low, g.who).toBeGreaterThan(-0.01); // nor through it
    if (g.speed < 2) expect(g.high, g.who).toBeLessThan(0.045); // one foot or the other is always on it
    expect(g.slid, g.who).toBeLessThan(Math.max(0.02, g.speed * 0.07));
    if (g.speed && g.speed < 2) expect(g.down, g.who).toBeGreaterThan(0.12);
  }
});

test('who somebody is, how old and what is on says which of them they are', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => {
    const bits = { long: 1, bun: 2, scarf: 4, cap: 8, skirt: 16, robe: 32, beard: 64, moustache: 128, apron: 256, bag: 512, bald: 1024, coat: 2048 };
    const who = (sort, on = 0, beat = 1) => ({ sort, style: on, beat, height: 1, girth: 1, skin: '#d9a57e', hair: '#2e2018', top: '#ff0000', bottom: '#3b3f47' });
    const all = [];
    for (const sort of ['woman', 'man', 'bebia', 'papa', 'girl', 'boy']) for (const on of Object.values(bits)) for (let b = 0; b < 6; b += 0.7) for (const cold of [false, true]) all.push([sort, window.B.dress(who(sort, on, b), bits, cold)]);
    const tights = (sort, on, cold) => Math.floor(window.B.dress(who(sort, on), bits, cold).wear / 1024) % 2 === 1;
    const [r, g, b] = window.B.dress(who('man'), bits).inks[2];
    return {
      unknown: all.filter(([, d]) => !window.stock.figures.has(d.figure)).length,
      by: Object.fromEntries(['woman', 'man', 'bebia', 'papa', 'girl', 'boy'].map((s) => [s, [...new Set(all.filter(([t]) => t === s).map(([, d]) => d.figure))].filter((n) => n !== 'mamao').sort()])),
      tights: [tights('woman', bits.skirt, true), tights('woman', bits.skirt, false), tights('woman', 0, true), tights('bebia', 0, false)],
      hair: [0, bits.bald, bits.cap].map((on) => window.B.dress(who('man', on), bits).wear & 6),
      red: [r, g, b],
    };
  });
  expect(got.unknown).toBe(0);
  expect(got.by).toEqual({ woman: ['ana', 'eka', 'lali', 'nana'], man: ['gio', 'levan', 'zaza'], bebia: ['bebia'], papa: ['papa'], girl: ['gogo', 'zurab'], boy: ['bichi', 'zurab'] });
  expect(got.tights).toEqual([true, false, false, true]);
  expect(got.hair[0]).toBeGreaterThan(0);
  expect(got.hair.slice(1)).toEqual([0, 0]);
  // Nobody's shirt is as red as red paint.
  expect(got.red[0]).toBeLessThan(0.8);
  expect(got.red[1]).toBeGreaterThan(0.03);
});

test('they come when the town is up, hold what they carry, and are there when the card has been away', async ({ page }) => {
  test.setTimeout(150_000);
  const said = [];
  page.on('console', (m) => { if (/error|warning/.test(m.type()) && /GL_INVALID|INVALID_OP|shader error|program/i.test(m.text()) && !/CONTEXT_LOST|context lost/i.test(m.text())) said.push(m.text().slice(0, 300)); });
  await load(page, '/?graphics=medium');
  expect(await page.evaluate(() => window.Farm3DScene.peopled())).toBe(true);
  await page.evaluate(() => { window.pictures = (n) => new Promise((done) => { let i = 0; const next = () => { i += 1; if (i > n) done(); else requestAnimationFrame(next); }; next(); }); });
  const seen = () => page.evaluate(async () => {
    await window.pictures(3);
    const p = window.Farm3DScene.khoniPeople();
    return { drawn: p.drawn, bodies: p.bodies.people, triangles: p.bodies.triangles, dolls: window.Farm3DScene.khoniDolls() };
  });
  const first = await seen();
  expect(first.drawn).toBeGreaterThan(0);
  expect(first.bodies).toBe(first.drawn);
  expect(first.dolls).toBe(0);
  expect(first.triangles).toBeLessThan(110_000);

  // A crate between two hands, and at the height of them.
  const held = await page.evaluate(async () => {
    window.Farm3DBridge.load.take();
    for (let i = 0; i < 40; i += 1) { await window.pictures(1); if (window.Farm3DScene.inHerHands().settled) break; }
    return window.Farm3DScene.inHerHands();
  });
  expect(held.apart).toBeGreaterThan(0.4); // as wide as a crate is long
  expect(held.apart).toBeLessThan(0.75);
  expect(Math.abs(held.crate[1] - held.hands[1])).toBeLessThan(0.15);
  expect(held.crate[2]).toBeGreaterThan(held.hands[2] - 0.05);
  expect(held.hands[1]).toBeGreaterThan(0.6);

  await page.evaluate(async () => {
    const canvas = document.getElementById('farmCanvas');
    const lose = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    const back = new Promise((r) => canvas.addEventListener('webglcontextrestored', r, { once: true }));
    lose.loseContext();
    await new Promise((r) => setTimeout(r, 200));
    lose.restoreContext();
    await back;
    await window.pictures(6);
  });
  const after = await seen();
  expect(after.drawn).toBeGreaterThan(0);
  expect(after.bodies).toBe(after.drawn);
  expect(said).toEqual([]);
});

test('without the files the old ones stay, and a machine that cannot draw them never asks', async ({ page }) => {
  test.setTimeout(120_000);
  let asked = 0;
  await page.route('**/people/*', (r) => { asked += 1; return r.abort(); });
  await load(page, '/?graphics=medium');
  expect(await page.evaluate(() => window.Farm3DScene.peopled())).toBe(false);
  expect(asked).toBeGreaterThan(0);
  const old = await page.evaluate(() => [window.Farm3DScene.khoniPeople().bodies, window.Farm3DScene.khoniDolls()]);
  expect(old[0]).toBeNull();
  expect(old[1]).toBeGreaterThan(0);

  asked = 0;
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  expect(await page.evaluate(() => window.Farm3DScene.graphics().level)).toBe('simple');
  expect(await page.evaluate(() => window.Farm3DScene.peopled())).toBe(false);
  expect(asked).toBe(0);
});
