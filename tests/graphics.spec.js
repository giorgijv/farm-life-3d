import { test, expect } from '@playwright/test';
import { buildAir, shed, SKY_H, SKY_W } from '../air.js';

/* The picture, and the light in it (docs/GRAPHICS_PLAN.md). These machines have
   no graphics card, and what everybody else sees is asked for by its name in
   the address: ?graphics=medium. It is slow here, so one page is drawn as few
   times as will answer the question. */

const SAVE_KEY = 'farmLife3dSave_v1';
const PICTURE_KEY = 'farmLife3dGraphics';
const DEG = Math.PI / 180;

const makeSave = (overrides = {}) => ({
  coins: 100, day: 1, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female',
  farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...overrides,
});

async function load(page, address = '/', save = makeSave()) {
  await page.addInitScript(([k, v]) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.setItem(k, JSON.stringify(v));
    sessionStorage.setItem('seeded', '1');
  }, [SAVE_KEY, save]);
  await page.goto(address);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
}
const stopClock = (page, hour) => page.evaluate((h) => {
  window.hourNow = h;
  Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => window.hourNow, set() {}, configurable: true });
}, hour);
/* Whatever draws the rich picture has 300 seconds. With no graphics card it is
   half a minute before there is one, and GitHub's machines are not all as quick:
   what took 114 seconds on one took more than 150 on the next. */
const picturesOn = (page, n) => page.evaluate((k) => new Promise((done) => {
  let i = 0;
  const next = () => { i += 1; if (i > k) done(); else requestAnimationFrame(next); };
  next();
}), n);

test.describe('the air', () => {
  const air = buildAir();
  const luma = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  const table = (alt) => { const t = new Float32Array(SKY_W * SKY_H * 4); air.paint(t, alt * DEG); return t; };
  const at = (t, i, j) => Array.from(t.slice((j * SKY_W + i) * 4, (j * SKY_W + i) * 4 + 3));

  test('the sun dims and reddens as it goes down, and is out once it has set', () => {
    const suns = [60, 30, 15, 5, 1].map((alt) => air.sunlight(alt * DEG));
    for (let i = 1; i < suns.length; i += 1) {
      expect(luma(suns[i])).toBeLessThan(luma(suns[i - 1]));
      expect(suns[i][0] / suns[i][2]).toBeGreaterThan(suns[i - 1][0] / suns[i - 1][2]);
    }
    // What is left of it an hour before it sets is still most of it.
    expect(luma(suns[2]) / luma(suns[0])).toBeGreaterThan(0.5);
    expect(luma(air.sunlight(-2 * DEG))).toBeLessThan(1e-3);
  });

  test('the sky is blue overhead, paler low down, and red round a setting sun', () => {
    const noon = table(55);
    const top = at(noon, 16, SKY_H - 1);
    const low = at(noon, 16, 2);
    expect(top[2] / top[0]).toBeGreaterThan(2.5);
    expect(low[2] / low[0]).toBeLessThan(top[2] / top[0] / 1.5);
    expect(luma(low)).toBeGreaterThan(luma(top) * 2);

    const evening = table(1);
    const bySun = at(evening, 1, 3);
    const behind = at(evening, SKY_W - 2, 3);
    expect(bySun[0]).toBeGreaterThan(bySun[2] * 3);
    expect(luma(bySun)).toBeGreaterThan(luma(behind) * 3);
  });

  test('worked out a few rows at a time it is the same sky', () => {
    const whole = table(24);
    const parts = new Float32Array(whole.length);
    for (let row = 0; row < SKY_H; row += 5) air.paint(parts, 24 * DEG, row, Math.min(SKY_H, row + 5));
    expect(Array.from(parts)).toEqual(Array.from(whole));
  });

  test('what it sheds comes from above, more from where the sun is, and turns with it', () => {
    const t = table(20);
    // Light on a face turned that way, by the nine numbers a light probe holds.
    const on = (sh, [x, y, z]) => {
      const w = [0.886227, 1.023328 * y, 1.023328 * z, 1.023328 * x, 0.858086 * x * y, 0.858086 * y * z, 0.743125 * z * z - 0.247708, 0.858086 * x * z, 0.429043 * (x * x - y * y)];
      return w.reduce((sum, k, i) => sum + k * sh[i * 3 + 1], 0);
    };
    const east = shed(t).sh;
    expect(on(east, [0, 1, 0])).toBeGreaterThan(on(east, [0, -1, 0]) * 3);
    expect(on(east, [1, 0, 0])).toBeGreaterThan(on(east, [-1, 0, 0]) * 1.2);
    const south = shed(t, { toward: [0, 1] }).sh;
    expect(on(south, [0, 0, 1])).toBeCloseTo(on(east, [1, 0, 0]), 4);
    expect(on(south, [0, 1, 0])).toBeCloseTo(on(east, [0, 1, 0]), 4);
    // And the ground sends its own colour up under things.
    const { sh } = shed(t, { ground: [0, 0.5, 0] });
    expect(on(sh, [0, -1, 0])).toBeGreaterThan(on(east, [0, -1, 0]) + 0.5);
  });
});

test.describe('how much picture', () => {
  test('a machine is given what it can draw, and a player what they ask for', async ({ page }) => {
    await load(page);
    // This one has no card, and is drawn for as it always was.
    expect(await page.evaluate(() => window.Farm3DScene.graphics().level)).toBe('simple');

    const got = await page.evaluate(async () => {
      const { choose, tooMuch, LEVELS } = await import('/graphics.js');
      const pc = { card: 'A card', software: false, floats: true };
      const level = (m, ask) => choose({ ...pc, ...m }, ask).level;
      const real = window.matchMedia;
      const out = { pc: level({}, 'auto') };
      window.matchMedia = (q) => ({ matches: q.includes('coarse') });
      out.phone = level({}, 'auto');
      window.matchMedia = real;
      out.none = level({ software: true }, 'auto');
      out.old = level({ floats: false }, 'auto');
      out.oldAsked = level({ floats: false }, 'ultra');
      out.asked = LEVELS.map((l) => level({ software: true }, l));
      out.bare = choose({ ...pc, software: true }, 'auto').spec;
      // Real people do not go with the level: anything with a card has them.
      out.people = LEVELS.map((l) => !!choose(pc, l).people); out.dolls = [choose({ ...pc, software: true }, 'auto').people, choose({ ...pc, software: true }, 'medium').people !== null];
      tooMuch('high'); // it could not keep up
      out.tired = level({}, 'auto');
      out.tiredAsked = level({}, 'high');
      const kept = JSON.parse(localStorage.getItem('farmLife3dGraphicsTired2'));
      localStorage.setItem('farmLife3dGraphicsTired2', JSON.stringify({ ...kept, at: Date.now() - 8 * 24 * 3600e3 }));
      out.rested = level({}, 'auto');
      return out;
    });
    expect(got).toEqual({
      pc: 'high', phone: 'medium', none: 'simple', old: 'simple', oldAsked: 'simple', asked: ['simple', 'medium', 'high', 'ultra'],
      bare: null, tired: 'medium', tiredAsked: 'high', rested: 'high',
      people: [true, true, true, true], dolls: [null, true],
    });
  });

  test('the choice is on the Market tab, and is about the machine and not the farm', async ({ page }) => {
    test.setTimeout(300_000); // it is opened twice, the second time with everything on
    await page.setViewportSize({ width: 360, height: 420 });
    await load(page, '/?graphics=simple');
    await page.click('.tab-btn[data-tab="market"]');
    const chosen = page.locator('#pictureChoice [aria-pressed="true"]');
    await expect(page.locator('#pictureChoice button')).toHaveCount(5);
    await expect(chosen).toHaveAttribute('data-picture', 'auto');
    await expect(page.locator('#pictureNow')).toContainText('Simple');

    await page.click('#pictureChoice [data-picture="medium"]');
    // It starts again, at an address that no longer asks for something else.
    await page.waitForFunction(() => window.Farm3DScene?.graphics().level === 'medium', null, { timeout: 60_000 });
    expect(new URL(page.url()).search).toBe('');
    // What was chosen has the whole screen, and the tabs are behind the button.
    await expect(page.locator('body')).toHaveClass(/drawn/, { timeout: 60_000 });
    await expect(page.locator('body')).toHaveClass(/whole/);
    await page.click('#menuBtn');
    await page.click('.tab-btn[data-tab="market"]');
    await expect(chosen).toHaveAttribute('data-picture', 'medium');
    await expect(page.locator('#pictureNow')).toContainText('Medium');
    const kept = await page.evaluate(([a, b]) => [localStorage.getItem(a), localStorage.getItem(b)], [PICTURE_KEY, SAVE_KEY]);
    expect(kept[0]).toBe('medium');
    expect(kept[1]).not.toContain('medium');
  });

  test('falling behind it draws smaller, then without the dark in corners, then says so', async ({ page }) => {
    await load(page);
    const got = await page.evaluate(async () => {
      const THREE = await import('three');
      const { buildPicture } = await import('/picture.js');
      const { choose } = await import('/graphics.js');
      const { buildDaylight } = await import('/daylight.js');
      const { wetness } = await import('/rain.js');
      const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') });
      renderer.setSize(400, 200, false);
      const { spec } = choose({ software: false, floats: true }, 'high');
      let said = 0;
      const daylight = buildDaylight(renderer, spec, { sun: new THREE.DirectionalLight() });
      const p = buildPicture(renderer, spec, { pixelRatio: 1, daylight, wet: wetness(), tooMuch: () => { said += 1; } });
      p.setSize(400, 200);
      const run = (ms, seconds) => { for (let t = 0; t < seconds * 1000; t += ms) p.took(ms); return { ...p.state(), said }; };
      const out = { start: p.state(), keeping: run(33, 20), stall: run(900, 0.5), after: run(33, 5), slower: run(55, 3), back: run(33, 12), again: run(55, 3) };
      out.sameAgain = run(33, 12); // it could not hold that twice now, and waits longer
      out.worst = run(120, 5);
      out.last = run(120, 2);
      const scene = new THREE.Scene();
      p.render(scene, new THREE.PerspectiveCamera(50, 2, 0.1, 100)); // and still draws
      out.fine = renderer.getContext().getError();
      /* And what is in no corner is no darker for there being none: a grey wall, seen
         straight on, with them and without. */
      const wall = new THREE.Scene();
      wall.add(new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x6a6a6a })));
      const eye = new THREE.PerspectiveCamera(50, 2, 0.1, 100);
      eye.position.z = 6;
      const grey = (to) => {
        p.giveWay(to);
        p.render(wall, eye);
        const gl = renderer.getContext();
        const dot = new Uint8Array(4);
        gl.readPixels(200, 100, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
        return dot[1];
      };
      out.grey = [grey(0), grey(4), grey(5)];
      out.gone = p.state().corners;
      // A great wall of a screen is not drawn dot for dot.
      p.giveWay(0);
      p.setSize(4000, 2000);
      out.wall = p.state();
      p.dispose();
      renderer.dispose();
      return out;
    });
    expect(got.start).toMatchObject({ share: 1, width: 400, height: 200, corners: 2 });
    expect(got.keeping.share).toBe(1);
    expect(got.stall.share).toBe(1); // once is not falling behind
    expect(got.after.share).toBe(1);
    expect(got.slower.share).toBeLessThan(1);
    expect(got.slower.width).toBeLessThan(400);
    expect(got.back.share).toBe(1);
    expect(got.again.share).toBeLessThan(1);
    expect(got.sameAgain.share).toBe(got.again.share);
    expect(got.worst).toMatchObject({ share: 0.52, corners: 0 });
    expect(got.last.said).toBe(1);
    expect(got.fine).toBe(0);
    expect(got.gone).toBe(0);
    expect(got.grey[0]).toBeGreaterThan(40);
    for (const g of got.grey) expect(Math.abs(g - got.grey[0])).toBeLessThan(6);
    expect(got.wall.width * got.wall.height).toBeLessThan(2.4e6);
  });
});

test.describe('the light', () => {
  test('sun and shade, evening and night, and nothing said in the console', async ({ page }) => {
    test.setTimeout(480_000);
    const said = [];
    page.on('console', (m) => { if (/error|warning/.test(m.type()) && /THREE|GL_INVALID|shader|program/i.test(m.text())) said.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => said.push(e.message));
    await page.setViewportSize({ width: 320, height: 420 });
    await load(page, '/?graphics=medium', makeSave({ day: 3 }));
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await stopClock(page, 12);
    const info = await page.evaluate(() => window.Farm3DScene.graphics());
    expect(info).toMatchObject({ level: 'medium', corners: 1 });
    expect(await page.evaluate(() => window.Farm3DScene.lighting().shadows)).toBe(true);

    /* From high over the yard, looking straight down at the grass before the
       house, on the side the noon sun leaves it in; and at the sky. */
    const look = async (hour) => {
      await page.evaluate((h) => { window.hourNow = h; }, hour);
      await picturesOn(page, 4);
      return page.evaluate(async () => {
        const s = window.Farm3DScene;
        const [hx, hz] = s.nino7At(0, 0);
        const shot = async (from, to, fov) => {
          const img = new Image();
          img.src = s.khoniPicture(from, to, fov);
          await img.decode();
          const c = new OffscreenCanvas(img.width, img.height);
          const g = c.getContext('2d');
          g.drawImage(img, 0, 0);
          const { data, width, height } = g.getImageData(0, 0, c.width, c.height);
          return { data, width, height };
        };
        const mean = ({ data }, pick) => {
          const sum = [0, 0, 0, 0];
          for (let i = 0; i < data.length; i += 4) if (!pick || pick(data[i], data[i + 1], data[i + 2])) { sum[0] += data[i]; sum[1] += data[i + 1]; sum[2] += data[i + 2]; sum[3] += 1; }
          return { rgb: sum.slice(0, 3).map((v) => v / Math.max(1, sum[3])), n: sum[3] };
        };
        // The road, which is one grey all over but for what falls on it.
        const down = await shot([hx, 60, hz + 0.1], [hx, 0, hz], 40);
        const grass = [];
        for (let i = 0; i < down.data.length; i += 4) { const [r, g, b] = down.data.slice(i, i + 3); if (g > r * 1.08 && g > b * 1.3) grass.push(g); }
        grass.sort((a, b) => a - b);
        const up = mean(await shot([hx, 30, hz], [hx + 1, 90, hz], 30)).rgb;
        return { grass: [0.08, 0.9].map((q) => grass[Math.floor(grass.length * q)]), n: grass.length / (down.data.length / 4), all: mean(down).rgb, up };
      });
    };
    const noon = await look(13);
    const evening = await look(18.5); // it sets at about seven
    const dusk = await look(20);
    const night = await look(24);
    const bright = ({ all }) => (all[0] + all[1] + all[2]) / 3;

    test.info().annotations.push({ type: 'seen', description: JSON.stringify({ noon, evening, dusk, night }) });
    // Grass in the sun is far brighter than grass in the shade of something.
    expect(noon.n).toBeGreaterThan(0.1);
    expect(noon.grass[1] / Math.max(1, noon.grass[0])).toBeGreaterThan(1.6);
    // The sky is blue at noon, and there is still something to see by at night.
    expect(noon.up[2]).toBeGreaterThan(noon.up[0] * 1.15);
    expect(bright(noon)).toBeGreaterThan(80);
    expect(bright(evening)).toBeLessThan(bright(noon));
    expect(bright(dusk)).toBeLessThan(bright(evening) * 0.8);
    expect(bright(night)).toBeLessThan(bright(dusk));
    expect(bright(night)).toBeGreaterThan(8);
    expect(said).toEqual([]);
  });

  test('indoors, in the country and back, it is drawn without complaint', async ({ page }) => {
    test.setTimeout(300_000);
    const said = [];
    page.on('console', (m) => { if (/error|warning/.test(m.type()) && /THREE|GL_INVALID|shader|program/i.test(m.text())) said.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => said.push(e.message));
    await page.setViewportSize({ width: 320, height: 420 });
    await load(page, '/?graphics=medium');
    const spread = () => page.evaluate(() => new Promise((done) => {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const c = document.getElementById('farmCanvas');
        const o = new OffscreenCanvas(48, 48);
        const g = o.getContext('2d');
        requestAnimationFrame(function look() {
          g.drawImage(c, 0, 0, 48, 48);
          const { data } = g.getImageData(0, 0, 48, 48);
          let lo = 255; let hi = 0;
          for (let i = 0; i < data.length; i += 4) { const v = (data[i] + data[i + 1] + data[i + 2]) / 3; lo = Math.min(lo, v); hi = Math.max(hi, v); }
          if (hi > lo + 20) done(hi - lo); else requestAnimationFrame(look); // a canvas is only there to be read in the frame it is drawn in
        });
      }));
    }));
    expect(await spread()).toBeGreaterThan(20);
    await page.evaluate(() => { window.Farm3DScene.toOldFarm(); window.Farm3DScene.enter(window.Farm3DScene.shopDoors()[0].id); });
    expect(await spread()).toBeGreaterThan(20);
    await page.evaluate(() => window.Farm3DScene.leave());
    expect(await spread()).toBeGreaterThan(20);
    await page.evaluate(() => window.Farm3DScene.travel('khoni'));
    expect(await spread()).toBeGreaterThan(20);
    expect(await page.evaluate(() => window.Farm3DScene.place())).toBe('khoni');
    expect(said).toEqual([]);
  });
});
