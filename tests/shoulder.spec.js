/* Graphics step eight: how she is followed and what is in focus (shoulder.js,
   picture.js), and the picture on the whole of the screen (wholeScreen in
   script.js). The sums and the lens are asked on an empty page; what is laid over
   the picture is asked at every size of screen there is a rule for. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block' });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 100, day: 3, hour: 11, clock: 'quick', clockAsked: true, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function load(page, address, more = {}) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, ...more, lastSeenAt: Date.now() }]);
  await page.route(/\/(people|beasts)\//, (r) => r.abort());
  await page.goto(address);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => window.Farm3DScene.giveWay(5));
}
/* What is asked is where things are on the screen and not how fine the picture is,
   and drawn by a processor a whole screen of it is most of a second. */
const coarse = (page) => page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.3 }));
async function bare(page) {
  await page.route('**/bare.html', async (r) => {
    const index = await (await page.request.get('/index.html')).text();
    r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` });
  });
  await page.goto('/bare.html');
}

test('the camera settles behind her, stays out of the ground, and is held by somebody', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const H = await import('/shoulder.js');
    // From where a visit begins, thirty pictures a second and five.
    const come = (fps, secs) => { let at = { up: 0.36, away: 11.2 }; for (let i = 0; i < fps * secs; i += 1) at = H.settle(at, H.SHOULDER, 1 / fps); return at; };
    const low = [2.2, 4.2, 9, 26].map((away) => { const y = 1.1; const polar = H.lowest(y, away); return y + Math.cos(polar) * away; });
    const hands = (pace) => { let most = 0; let jump = 0; let was = null; for (let t = 0; t < 30; t += 1 / 30) { const h = H.held(t, pace * t, pace, 1); most = Math.max(most, ...Object.values(h).map(Math.abs)); if (was) jump = Math.max(jump, ...Object.keys(h).map((k) => Math.abs(h[k] - was[k]))); was = h; } return { most, jump }; };
    const across = (aspect, near = 1) => 2 * Math.atan(Math.tan((H.wide(aspect, near) * Math.PI) / 360) * aspect) * (180 / Math.PI);
    return {
      smooth: come(30, 4), slow: come(5, 4), half: [come(30, 0.6), come(5, 0.6)], low, still: hands(0), walking: hands(1.4), running: hands(4), far: H.held(3.3, 5, 2, 0),
      near: [2, 4.2, 7, 12].map(H.nearness), fov: [0.5, 1, 1.78].map((a) => H.wide(a, 0)), across: across(0.5), square: across(1),
      aside: [H.lookAt(1, 0.5).right, H.lookAt(1, 1.78).right, H.lookAt(0, 1.78).right], focus: [H.focused(4.2, 1), H.focused(4.2, 1, 1), H.focused(12, 0), H.focused(4.2, 1, 0, 1)],
    };
  });
  for (const at of [got.smooth, got.slow]) { expect(at.away).toBeGreaterThan(4.19); expect(at.away).toBeLessThan(4.25); expect(at.up).toBeCloseTo(0.227, 2); }
  expect(Math.abs(got.smooth.away - got.slow.away)).toBeLessThan(0.01); // on any machine
  for (const at of got.half) { expect(at.away).toBeGreaterThan(6); expect(at.away).toBeLessThan(7.6); } // in its own time
  expect(Math.abs(got.half[0].away - got.half[1].away)).toBeLessThan(0.01);
  for (const y of got.low) expect(y).toBeGreaterThan(0.4); // over the grass, from anywhere
  expect(got.low[1]).toBeLessThan(0.6); // and low enough to look up from
  expect(got.still.most).toBeGreaterThan(0.001); expect(got.still.most).toBeLessThan(0.004); // a tenth of a degree or two
  expect(got.still.jump).toBeLessThan(0.0002);
  expect(got.walking.most).toBeGreaterThan(got.still.most); expect(got.running.most).toBeGreaterThan(got.walking.most);
  expect(got.running.most).toBeLessThan(0.009);
  expect(Object.values(got.far).every((v) => Math.abs(v) < 1e-9)).toBe(true); // from up there it is on a tripod, as it was
  expect(got.near[0]).toBe(1); expect(got.near[1]).toBe(1); expect(got.near[2]).toBeGreaterThan(0.2); expect(got.near[2]).toBeLessThan(0.8); expect(got.near[3]).toBe(0);
  expect(got.fov[1]).toBeLessThan(got.fov[0]); expect(got.fov[2]).toBe(48); // as it always was, on a screen on its side
  expect(got.across).toBeGreaterThan(36); // a street and not a slot, on a phone held up
  expect(got.aside[0]).toBe(0); expect(got.aside[1]).toBeGreaterThan(0.3); expect(got.aside[2]).toBe(0);
  expect(got.focus[2][1]).toBe(0); expect(got.focus[1][1]).toBeLessThan(got.focus[0][1] * 0.6); expect(got.focus[3][1]).toBeGreaterThan(got.focus[0][1]);
});

test('what is behind is out of focus, she is not, and nothing sharp is smeared over it', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const THREE = await import('three');
    const { buildPicture } = await import('/picture.js'); const { buildDaylight } = await import('/daylight.js'); const { choose } = await import('/graphics.js'); const { wetness } = await import('/rain.js');
    const N = 240; const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') }); renderer.setSize(N, N, false);
    const out = {};
    for (const level of ['medium', 'high']) {
      const { spec } = choose({ software: false, floats: true }, level); const daylight = buildDaylight(renderer, spec, { sun: new THREE.DirectionalLight() });
      daylight.update({ alt: 40, toward: new THREE.Vector3(0.4, 0.6, 0.3) });
      const p = buildPicture(renderer, spec, { pixelRatio: 1, daylight, wet: wetness() }); p.setSize(N, N);
      const flat = (fragmentShader) => new THREE.ShaderMaterial({ fragmentShader, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }' });
      const stripes = (n) => flat(`varying vec2 vAt; void main() { gl_FragColor = vec4( vec3( step( 0.5, fract( vAt.x * ${n}.0 ) ) * 0.42 + 0.02 ), 1.0 ); }`);
      const scene = new THREE.Scene(); const far = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).translate(0, 0, -40), stripes(40)); const her = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2).translate(-0.6, -1.0, -4), stripes(12));
      const red = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.8).translate(1.1, -1.0, -4), flat('void main() { gl_FragColor = vec4( 0.45, 0.0, 0.0, 1.0 ); }')); scene.add(far, her, red);
      const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200); camera.updateMatrixWorld(); const target = new THREE.WebGLRenderTarget(N, N);
      const take = (focus) => { p.render(scene, camera, { target, squeeze: false, focus }); const px = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(target, 0, 0, N, N, px); return px; };
      // How sharply each place differs from the one beside it. Squared: an edge that is
      // spread out is as big a step as it was, taken in more and smaller ones.
      const edge = (px, x0, x1, y0, y1) => { let s = 0; let n = 0; for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) { s += (px[(y * N + x) * 4 + 1] - px[(y * N + x + 1) * 4 + 1]) ** 2; n += 1; } return s / n; };
      const at = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return [Math.round((v.x * 0.5 + 0.5) * N), Math.round((v.y * 0.5 + 0.5) * N)]; };
      const [hx0, hy0] = at(-1.3, -1.5, -4); const [hx1, hy1] = at(0.1, -0.5, -4); const [rx, ry] = at(1.1 + 0.25, -1.0, -4);
      const sharp = take(null); const soft = take([4, 0.012, 0.6]); const same = take([4, 0, 0.6]); const wide = take([4, 0.06, 0.2]);
      const mean = (px) => { let s = 0; for (let i = 1; i < px.length; i += 4) s += (px[i] / 255) ** 2.2; return s / (N * N); }; // as light, not as numbers
      const redBeside = (px) => { let s = 0; for (let x = rx + 2; x < rx + 8; x += 1) s += px[(ry * N + x) * 4] - px[(ry * N + x) * 4 + 1]; return s / 6; };
      out[level] = { far: edge(soft, 20, 220, 150, 230) / edge(sharp, 20, 220, 150, 230), her: edge(soft, hx0, hx1, hy0, hy1) / edge(sharp, hx0, hx1, hy0, hy1), light: mean(soft) / mean(sharp), off: same.reduce((s, v, i) => s + Math.abs(v - sharp[i]), 0) / same.length, red: redBeside(wide) - redBeside(sharp) };
    }
    return { out, error: renderer.getContext().getError() };
  });
  expect(got.error).toBe(0);
  for (const [level, o] of Object.entries(got.out)) {
    expect(o.far, level).toBeLessThan(0.75);
    expect(o.her, level).toBeGreaterThan(0.9);
    // It moves light about, and makes none: what is over is the curve the picture is put through, which is not undone here.
    expect(o.light, level).toBeGreaterThan(0.92); expect(o.light, level).toBeLessThan(1.1);
    expect(o.off, level).toBeLessThan(1); // nothing but the grain
    expect(o.red, level).toBeLessThan(14); // she has no halo
  }
});

test('it ducks under an arbour, and leaves between it and her are put aside', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const THREE = await import('three');
    const { Solids, overhead } = await import('/khoni.js'); const { HER, sprigPaint } = await import('/trees.js');
    const views = new Solids();
    views.box(0, 0, 4, 3, 0.4, 2.5, 'arbour').y0 = 2.1; views.post(10, 0, 2, 6, 'crown').y0 = 2.6; views.box(-10, 0, 4, 4, 0, 5, 'house');
    const low = [[0, 0], [10, 1], [-10, 0], [5, 5]].map(([x, z]) => overhead(views, { x, y: 1.5, z }));

    // A hedge two metres off, and her two metres behind it.
    const N = 128; const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') }); renderer.setSize(N, N, false);
    const leaf = new THREE.DataTexture(new Uint8Array(16).fill(255), 2, 2); leaf.needsUpdate = true;
    const scene = new THREE.Scene(); scene.add(new THREE.AmbientLight(0xffffff, 3)); const hedge = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), sprigPaint({ map: leaf })); scene.add(hedge);
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 50); const target = new THREE.WebGLRenderTarget(N, N);
    const shot = (away, her) => { hedge.position.z = -away; HER.value.set(...her); renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera); const px = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(target, 0, 0, N, N, px); const at = (x, y) => px[(y * N + x) * 4 + 1] > 20; let all = 0; for (let i = 1; i < px.length; i += 4) all += px[i] > 20 ? 1 : 0; return { middle: at(N / 2, N / 2), edge: at(6, 6), all: all / (N * N) }; };
    return { low, between: shot(2, [0, 0, -4, 1]), behind: shot(5, [0, 0, -4, 1]), far: shot(2, [0, 0, -4, 0]), against: shot(0.4, [0, 0, -4, 0]) };
  });
  expect(got.low.map((v) => v ?? Infinity)).toEqual([2.1, 2.6, Infinity, Infinity]); // a house is not something to duck under
  expect(got.between.middle).toBe(false); expect(got.between.edge).toBe(true); expect(got.between.all).toBeGreaterThan(0.6);
  expect(got.behind.all).toBe(1); // what is beyond her is where it was
  expect(got.far.all).toBe(1); // and from up there, so is all of it
  expect(got.against.middle).toBe(false);
});

test('it comes down when she walks, and stays where it is put', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 360, height: 420 });
  await load(page, '/?graphics=medium');
  const held = () => page.evaluate(() => window.Farm3DScene.handheld());
  await page.waitForTimeout(600);
  const first = await held();
  expect(first.on).toBe(false);
  expect(first.away).toBeGreaterThan(9); // the whole garden, to begin with
  await page.evaluate(() => { const s = window.Farm3DScene; s.putHerAt(-33, -5, 0.5); s.drive(0, -1); });
  await expect.poll(async () => (await held()).on, { timeout: 40_000 }).toBe(true);
  await page.evaluate(() => window.Farm3DScene.drive(0, 0));
  await expect.poll(async () => { const h = await held(); return h.want.away === 4.2 && h.near > 0.95 && h.focus[1] > 0; }, { timeout: 60_000 }).toBe(true);
  // A little further off and higher among her own beds.
  await page.evaluate(() => window.Farm3DScene.putHerAt(...window.Farm3DScene.nino7At(0.5, -4), 0));
  await expect.poll(async () => (await held()).want.away, { timeout: 20_000 }).toBe(5.6);
  await page.evaluate(() => window.Farm3DScene.putHerAt(-33, -5, 0.5));
  await expect.poll(async () => (await held()).want.away, { timeout: 20_000 }).toBe(4.2);
  // Pinched back, or wheeled: it is left there, and she walks on.
  await page.locator('#farmCanvas').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const box = await page.locator('#farmCanvas').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
  for (let i = 0; i < 12; i += 1) await page.mouse.wheel(0, 400);
  await expect.poll(async () => (await held()).want.away, { timeout: 30_000 }).toBeGreaterThan(7);
  const { want } = await held();
  await page.evaluate(() => window.Farm3DScene.drive(0, -1));
  await page.waitForTimeout(2500);
  expect((await held()).want.away).toBeCloseTo(want.away, 5);
});

const SIZES = [['held up', 390, 780], ['small', 360, 640], ['smallest', 320, 568], ['on its side', 844, 390], ['small, on its side', 640, 340], ['a computer', 1280, 800]];
for (const [name, width, height] of SIZES) {
  test(`the picture on the whole of the screen: ${name}`, async ({ page }) => {
    test.slow(); // it is loaded twice
    await page.setViewportSize({ width, height });
    await coarse(page);
    await load(page, '/');
    const btn = page.locator('#wholeBtn');
    const size = async (sel) => { const b = await page.locator(sel).boundingBox(); return b && { x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height, w: b.width, h: b.height }; };
    const clear = async (list) => { // that none of what is there is over any other of it, or off the edge
      const there = []; for (const sel of list) { const b = await size(sel); if (b && (await page.locator(sel).isVisible())) there.push([sel, b]); }
      for (const [i, [a, p]] of there.entries()) {
        expect(p.x0 >= -0.5 && p.y0 >= -0.5 && p.x1 <= width + 0.5 && p.y1 <= height + 0.5, `${a} is on the screen: ${JSON.stringify(p)}`).toBe(true);
        for (const [b, q] of there.slice(i + 1)) expect(p.x0 < q.x1 - 0.5 && q.x0 < p.x1 - 0.5 && p.y0 < q.y1 - 0.5 && q.y0 < p.y1 - 0.5, `${a} is over ${b}: ${JSON.stringify([p, q])}`).toBe(false);
      }
      return there.map(([a]) => a);
    };
    await expect(btn).toBeVisible();
    await page.evaluate(() => { document.documentElement.requestFullscreen = () => Promise.resolve(); }); // the browser's part of it is the browser's
    await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    const scene = await size('#farmScene');
    expect([scene.x0, scene.y0, scene.w, scene.h]).toEqual([0, 0, width, height]);
    await expect(page.locator('.tabbar')).toBeHidden();
    await expect(page.locator('#coinsLabel')).toBeVisible(); await expect(page.locator('#dayLabel')).toBeVisible();
    // Something to do, somewhere to go, and at home the seeds.
    await page.evaluate(() => { const b = document.getElementById('actionPrompt'); b.hidden = false; b.textContent = 'Harvest'; });
    const all = await clear(['#coinsLabel', '#dayLabel', '#seedBar', '#driveStick', '#actionPrompt', '#wholeBtn', '.town-map']);
    expect(all).toContain('#seedBar');
    for (const sel of ['#wholeBtn', '#seedBar .seed-btn:nth-child(1)', '#seedBar .seed-btn:nth-child(8)']) { await expect.poll(async () => { const b = await size(sel); return b && Math.min(b.w, b.h); }, { message: sel }).toBeGreaterThanOrEqual(44); }
    // They can be pressed, and it is them that are.
    await page.locator('#seedBar .seed-btn').first().click();
    await expect(page.locator('#seedBar .seed-btn').first()).toHaveClass(/selected/);
    // Out of the garden there are none.
    await page.evaluate(() => window.Farm3DScene.putHerAt(-33, -5, 0));
    await expect(page.locator('#seedBar')).toBeHidden({ timeout: 20_000 });
    // It is kept, and Escape gives the page back.
    await page.reload(); await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
    await expect(page.locator('body')).toHaveClass(/whole/);
    await page.keyboard.press('Escape');
    await expect(page.locator('.tabbar')).toBeVisible();
    // The button is clear of what else is on the picture there, too.
    await page.locator('#farmScene').evaluate((e) => e.scrollIntoView({ block: 'end' }));
    await clear(['#wholeBtn', '#driveStick', '#actionPrompt', '.town-map']);
    // Another tab opens over it as it always did.
    await page.keyboard.press('f'); await expect(page.locator('.tabbar')).toBeHidden();
    await page.evaluate(() => document.querySelector('.tab-btn[data-tab="market"]').click());
    await expect(page.locator('.tabbar')).toBeVisible(); await expect(page.locator('#marketTab')).toBeVisible();
    await page.locator('.tab-btn[data-tab="farm"]').click(); await expect(page.locator('.tabbar')).toBeHidden();
  });
}

test('tired, or at bedtime, there is a button for it over the picture', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.addInitScript(() => localStorage.setItem('farmLife3dWhole', 'yes'));
  await coarse(page);
  await load(page, '/', { hour: 22.5, day: 3 });
  await expect(page.locator('body')).toHaveClass(/whole/);
  await expect(page.locator('#sleepBtn')).toBeVisible();
  const [bed, whole, scene] = await Promise.all(['#sleepBtn', '#wholeBtn', '#farmScene'].map((s) => page.locator(s).boundingBox()));
  expect(bed.y + bed.height).toBeLessThanOrEqual(whole.y + 0.5);
  expect(scene.height).toBe(780);
  expect(await page.evaluate(() => { const b = document.getElementById('sleepBtn').getBoundingClientRect(); return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.id; })).toBe('sleepBtn');
});

/* A shader is made for one kind of picture to be drawn on. Asked for in advance
   for the wrong kind, all of them were made twice, one after another, while
   whoever it was looked at an empty field. */
test('what is made ready while it loads is what is then drawn with', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 420 });
  await page.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype; const list = []; const of = new Map(); window.__made = list;
    const after = (f, what) => { const g = P[f]; P[f] = function (...a) { const r = g.apply(this, a); what(...a); return r; }; };
    const src = new WeakMap(); const parts = new WeakMap();
    after('shaderSource', (s, text) => src.set(s, text));
    after('attachShader', (p, s) => parts.set(p, (parts.get(p) ?? '') + src.get(s)));
    after('linkProgram', (p) => { const e = { name: /#define SHADER_NAME (\S.*)/.exec(parts.get(p))?.[1] ?? '', uses: 0 }; list.push(e); of.set(p, e); });
    after('useProgram', (p) => { if (p) of.get(p).uses += 1; });
  });
  await load(page, '/?graphics=medium');
  await page.waitForTimeout(1500);
  const made = await page.evaluate(() => window.__made);
  const used = new Set(made.filter((e) => e.uses && e.name).map((e) => e.name));
  expect([...used]).toEqual(expect.arrayContaining(['khoni-solid', 'khoni-ground', 'leaves', 'boughs', 'turf']));
  // Something not in sight yet is ready and waiting. A second one, of what is, is not.
  expect(made.filter((e) => !e.uses && used.has(e.name)).map((e) => e.name)).toEqual([]);
});

/* Getting into the car where it is kept, with the house at its back bumper:
   the camera was on its roof, among the crates, looking at planks. */
test('in the car, with the house close behind it, she is seen from over it and not from on it', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 780 });
  await coarse(page);
  await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.resolve(); });
  await load(page, '/?graphics=medium');
  await page.evaluate(() => window.wholeScreen(true));
  await expect(page.locator('#seedBar')).toBeVisible();
  const map = page.locator('.town-map');
  await map.click();
  for (const over of ['#seedBar', '.topbar', '#wholeBtn']) await expect(page.locator(over)).toBeHidden(); // nothing lies on it
  await map.click();
  await expect(page.locator('#seedBar')).toBeVisible();

  await page.evaluate(() => window.Farm3DScene.board());
  await expect(page.locator('#seedBar')).toBeHidden(); // nobody plants anything from in there
  const above = () => page.evaluate(() => {
    const [cam, car] = [window.Farm3DScene.cameraAt(), window.Farm3DScene.car()];
    return { up: cam.y, off: Math.hypot(cam.x - car.x, cam.z - car.z) };
  });
  // Its roof, with a load on, is about two metres up.
  await expect.poll(async () => { const { up, off } = await above(); return off > 3.2 || up > 3.2; }, { timeout: 15000 }).toBe(true);
  await page.waitForTimeout(1500);
  const { up, off } = await above();
  expect(off > 3.2 || up > 3.2, `${up.toFixed(2)} up, ${off.toFixed(2)} off`).toBe(true);
});
