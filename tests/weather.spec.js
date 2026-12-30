import { test, expect } from '@playwright/test';

/* The sky, the weather and the night (clouds.js, mountains.js, weather.js,
   rain.js, lamps.js; docs/GRAPHICS_PLAN.md step 4). */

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
  await page.setViewportSize({ width: 360, height: 420 });
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, { ...save, lastSeenAt: Date.now() }]);
  /* As small a picture as there is, from the start: a machine with no card gets there
     anyway, and it is not to happen between one measurement and the next. And the old
     figures, which are here sooner; people.spec.js is about the others. */
  await page.route(/\/(people|beasts)\//, (r) => r.abort());
  await page.goto(address);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => window.Farm3DScene.giveWay(5));
  await page.evaluate(() => {
    let hour = 12;
    Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => hour, set() {}, configurable: true });
    window.pictures = (n) => new Promise((done) => { let i = 0; const next = () => { i += 1; if (i > n) done(); else requestAnimationFrame(next); }; next(); });
    window.at = async (h, weather) => { hour = h; window.Farm3DScene.weather(weather); await window.pictures(4); };
    /* How bright it is at the middle of a picture from here to there, out of 255. */
    window.bright = async (from, to, fov = 12) => {
      const img = new Image();
      img.src = window.Farm3DScene.khoniPicture(from, to, fov);
      await img.decode();
      const o = new OffscreenCanvas(32, 24);
      const g = o.getContext('2d');
      g.drawImage(img, 0, 0, 32, 24);
      const { data } = g.getImageData(8, 6, 16, 12);
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) sum += data[i] * 0.3 + data[i + 1] * 0.6 + data[i + 2] * 0.1;
      return sum / (data.length / 4);
    };
  });
}
async function bare(page) {
  await page.route('**/bare.html', async (r) => {
    const index = await (await page.request.get('/index.html')).text();
    r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` });
  });
  await page.goto('/bare.html');
}

test('the weather is the same every time a day is come back to, and starts fine', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const { weather, showers } = await import('/weather.js');
    const seasons = ['spring', 'summer', 'autumn', 'winter'];
    const days = Array.from({ length: 1200 }, (_, i) => i + 1);
    const season = (d) => seasons[Math.floor((d - 1) / 7) % 4];
    const out = { clear: 0, dull: 0, wetDays: 0, first: [], jumps: 0, driest: 1, early: [], late: [], same: true };
    let was = null; // from one midnight over the next as well
    for (const day of days) {
      const list = showers(day, season(day));
      const noon = weather({ day, hour: 12, season: season(day), before: season(day - 1) });
      if (noon.cover < 0.25) out.clear += 1;
      if (noon.cover > 0.5) out.dull += 1;
      if (list.length) out.wetDays += 1;
      for (let hour = 0; hour < 24; hour += 0.1) {
        const w = weather({ day, hour, season: season(day), before: season(day - 1) });
        for (const k of ['cover', 'rain', 'wet', 'mist', 'grey']) if (!(w[k] >= 0 && w[k] <= 1)) throw new Error(`${k} ${w[k]} on day ${day}`);
        if (day <= 3) out.first.push(w.rain);
        // Nothing happens all at once, and it does not rain out of a clear sky.
        if (was && (Math.abs(w.rain - was.rain) > 0.4 || Math.abs(w.cover - was.cover) > 0.2)) out.jumps += 1;
        if (w.rain > 0.3) out.driest = Math.min(out.driest, w.cover, w.grey);
        was = w;
      }
      for (const [, to] of list) if (to < 20 && !list.some(([a]) => a > to)) {
        out.early.push(weather({ day, hour: to + 0.2, season: season(day) }).wet);
        if (to < 13) out.late.push(weather({ day, hour: to + 9, season: season(day) }).wet);
      }
    }
    out.same = JSON.stringify(weather({ day: 21, hour: 8, season: 'autumn' })) === JSON.stringify(weather({ day: 21, hour: 8, season: 'autumn' }));
    out.storm = weather({ day: 2, hour: 12, season: 'spring', storm: 0.9 });
    return out;
  });
  expect(got.same).toBe(true);
  expect(Math.max(...got.first)).toBe(0);
  expect(got.wetDays / 1200).toBeGreaterThan(0.28);
  expect(got.wetDays / 1200).toBeLessThan(0.45);
  expect(got.jumps).toBe(0);
  // Some days there is hardly a cloud, and some there is hardly anything else.
  expect(got.clear).toBeGreaterThan(120);
  expect(got.dull).toBeGreaterThan(120);
  expect(got.driest).toBeGreaterThan(0.85);
  // A street is wet when it has just stopped, and not by the evening.
  expect(Math.min(...got.early)).toBeGreaterThan(0.7);
  expect(Math.max(...got.late)).toBeLessThan(0.1);
  expect(got.storm.rain).toBe(1);
  expect(got.storm.cover).toBe(1);
});

test('each square of the town knows the lamps that light it best', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const { buildLamps, lampOf, windowLamp } = await import('/lamps.js');
    const lamps = buildLamps({ each: 4, folk: 2, beams: 1 });
    // Lamps down two streets that cross, and a shop on the corner.
    const list = [];
    for (let i = -6; i <= 6; i += 1) list.push(lampOf({ x: i * 15, z: 4, y: 5.2, r: 6.2 }), lampOf({ x: 4, z: i * 21 + 9, y: 4.5, r: 4.8, side: true }));
    list.push(windowLamp({ x: 10, z: 8, yaw: 0, wide: 3, goes: 0.2 }));
    const plan = lamps.plan(list);
    const WIDE = plan.wide;
    const listed = (x, z) => {
      const [i, j] = [Math.floor((x - plan.at[0]) / 5), Math.floor((z - plan.at[1]) / 5)];
      if (i < 0 || j < 0 || i >= plan.squares[0] || j >= plan.squares[1]) return [];
      return [...plan.cells.slice((j * WIDE + i) * 4, (j * WIDE + i) * 4 + 4)].filter(Boolean).map((k) => k - 1);
    };
    const missed = [];
    for (let n = 0; n < 4000; n += 1) {
      const [x, z] = [((n * 0.7548776662) % 1) * 220 - 110, ((n * 0.5698402909) % 1) * 300 - 150];
      const lit = list.map((l, k) => [k, Math.hypot(l.x - x, l.y, l.z - z), l]).filter(([, d, l]) => d < l.reach * 0.7 && l.kind !== 2).sort((a, b) => b[2].bright / b[1] ** 2 - a[2].bright / a[1] ** 2);
      if (lit.length && !listed(x, z).includes(lit[0][0])) missed.push([x, z]);
    }
    return { missed, inFront: listed(10, 11).includes(list.length - 1), behind: listed(10, -4).includes(list.length - 1), empty: listed(80, 120).length };
  });
  expect(got.missed).toEqual([]);
  expect(got.inFront).toBe(true);
  expect(got.behind).toBe(false); // it is the back wall of the shop
  expect(got.empty).toBe(0);
});

test('after dark a lamp lights what is under it, and whoever is under it is in the way', async ({ page }) => {
  test.setTimeout(480_000);
  await load(page, '/?graphics=medium');
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene;
    await s.surfacesReady();
    s.khoniTrafficOut(true); s.khoniFolkOut(true);
    const dry = { rain: 0, wet: 0, grey: 0, mist: 0, cover: 0.3 };
    // One over a road, well away from anything else that is lit.
    const lamps = s.khoniCentre().lamps;
    const lamp = lamps.filter((l) => !l.globe && !l.home && s.khoniOnRoad(l.x, l.z, -0.5)).sort((a, b) => {
      const alone = (l) => Math.min(...lamps.filter((o) => o !== l).map((o) => Math.hypot(o.x - l.x, o.z - l.z)));
      return alone(b) - alone(a);
    })[0];
    // From lower than the lamp, or that is what one would be looking at.
    const down = (x, z) => window.bright([x, 3.6, z + 0.01], [x, 0, z], 14);
    const out = { state: null };
    await window.at(23, dry);
    out.state = s.lampState();
    out.under = await down(lamp.x, lamp.z);
    const far = [[0, 11], [11, 0], [0, -11], [-11, 0], [8, 8], [-8, 8], [8, -8], [-8, -8]].map(([a, b]) => [lamp.x + a, lamp.z + b]);
    out.off = [];
    for (const [x, z] of far) if (s.khoniOnRoad(x, z, -0.5)) out.off.push(await down(x, z));
    /* And with her between it and the road: the same bit of road, with her there and
       with her gone. */
    const [ux, uz] = (() => { const [x, z] = far.find(([a, b]) => s.khoniOnRoad(a, b, -0.5)); const d = Math.hypot(x - lamp.x, z - lamp.z); return [(x - lamp.x) / d, (z - lamp.z) / d]; })();
    const hers = [lamp.x + ux * 3, lamp.z + uz * 3];
    const spot = [lamp.x + ux * 4.1, lamp.z + uz * 4.1];
    out.put = s.putHerAt(...hers, 0);
    await window.at(23, dry);
    out.shaded = await down(...spot);
    // Out of the way, on whichever side there is room.
    out.gone = [[-6, 0], [-3, 6], [-3, -6], [9, 0], [0, 7], [0, -7]].some(([a, b]) => s.putHerAt(lamp.x + ux * a - uz * b, lamp.z + uz * a + ux * b, 0));
    await window.at(23, dry);
    out.clear = await down(...spot);
    await window.at(12, dry);
    out.noon = s.lampState().on;
    // And so do those at every end of the town, and hers.
    const plain = lamps.filter((l) => !l.globe && !l.home && s.khoniOnRoad(l.x, l.z, -0.5)); const home = s.nino7At(0, 17);
    const ends = [(l) => l.x, (l) => -l.x, (l) => l.z, (l) => -l.z, (l) => Math.hypot(l.x - home[0], l.z - home[1])].map((by) => plain.reduce((a, l) => (by(l) < by(a) ? l : a)));
    out.ends = [];
    for (const l of ends) { s.putHerAt(l.x + 6, l.z + 6, 0); await window.at(23, dry); out.ends.push([await down(l.x, l.z), l.x, l.z]); }
    return out;
  });
  expect(got.state.on[0]).toBe(1);
  expect(got.state.lamps).toBeGreaterThan(150);
  expect(got.noon[3]).toBe(0); // nothing to add up by day
  expect(got.off.length).toBeGreaterThan(0);
  expect(got.under).toBeGreaterThan(Math.min(...got.off) * 1.5);
  expect(got.put).toBe(true); expect(got.gone).toBe(true);
  expect(got.shaded).toBeLessThan(got.clear * 0.8);
  expect(got.state.need[0]).toBeLessThanOrEqual(got.state.wide[0]); expect(got.state.need[1]).toBeLessThanOrEqual(got.state.wide[1]);
  for (const [lit, x, z] of got.ends) expect(lit, `${x},${z}`).toBeGreaterThan(Math.min(...got.off) * 1.5);
});

test('there are clouds, as many as there are said to be, and mountains to the north', async ({ page }) => {
  test.setTimeout(480_000);
  await load(page, '/?graphics=medium');
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene;
    const share = () => { const at = [0.3, 0.45, 0.6, 0.8].map((v) => s.cloudRow(v)); const all = at.flatMap((row) => row.filter((_, i) => i % 4 === 3)); return all.reduce((a, v) => a + v, 0) / all.length / 255; };
    const out = {};
    await window.at(12, { cover: 0.2, grey: 0, rain: 0, wet: 0, mist: 0 });
    out.few = share();
    await window.at(12, { cover: 0.6, grey: 0, rain: 0, wet: 0, mist: 0 });
    out.some = share();
    await window.at(12, { cover: 1, grey: 1, rain: 0.8, wet: 1, mist: 0 });
    out.all = share();
    const before = s.cloudState().cycles;
    // Seventy pictures is as long as it can take, and on a slow machine that is minutes.
    for (let i = 0; i < 35 && s.cloudState().cycles === before; i += 1) await window.pictures(2);
    out.turned = s.cloudState().cycles - before;
    out.north = [-20, 0, 20].map((a) => s.hillsSeen(a));
    out.west = [-100, -90, -80].map((a) => s.hillsSeen(a));
    return out;
  });
  expect(got.few).toBeLessThan(0.25);
  expect(got.some).toBeGreaterThan(got.few + 0.1);
  expect(got.all).toBeGreaterThan(0.9);
  expect(got.turned).toBeGreaterThan(0); // it is kept up with
  for (const m of got.north) { expect(m.up).toBeGreaterThan(0.045); expect(m.km).toBeGreaterThan(20); }
  // The plain goes to the sea.
  for (const m of got.west) expect(m.up).toBeLessThan(0.02);
});

test('rain falls on what is out in it, and not under a roof', async ({ page }) => {
  test.setTimeout(480_000);
  await load(page, '/?graphics=medium');
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene;
    await s.surfacesReady();
    s.khoniTrafficOut(true); s.khoniFolkOut(true);
    const [x, z] = s.nino7At(0, 0);
    const road = Array.from({ length: 2000 }, (_, i) => [x + Math.cos(i * 2.4) * i * 0.03, z + Math.sin(i * 2.4) * i * 0.03])
      .find(([a, b]) => [0, 1, 2, 3].every((k) => s.khoniOnRoad(a + Math.cos(k * 1.571) * 1.5, b + Math.sin(k * 1.571) * 1.5, 0)));
    // One in twenty, all over the town: it is looked at from above anew for whatever is out of the last picture of it.
    const homes = s.khoniHomes().filter((_, i) => i % 20 === 0).map((h) => s.roofAt(h.house.x, h.house.z));
    const down = () => window.bright([road[0], 6, road[1] + 0.01], [road[0], 0, road[1]], 20);
    const out = { homes, street: s.roofAt(...road) };
    const dull = { cover: 1, grey: 1, mist: 0 };
    await window.at(12, { ...dull, rain: 0, wet: 0 });
    out.dry = await down();
    out.still = s.weather({ ...dull, rain: 0, wet: 0 }).falling;
    await window.at(12, { ...dull, rain: 0, wet: 0.8 });
    out.wet = await down();
    await window.at(12, { ...dull, rain: 0.9, wet: 1 });
    out.falling = s.weather({ ...dull, rain: 0.9, wet: 1 }).falling;
    s.weather(null);
    return out;
  });
  expect(got.homes.length).toBeGreaterThan(10);
  for (const h of got.homes) expect(h).toBeGreaterThan(2.5);
  expect(got.street).toBeLessThan(0.3);
  expect(got.wet).toBeLessThan(got.dry * 0.86);
  expect(got.still).toBe(0);
  expect(got.falling).toBeGreaterThan(1500);
});

test('what stands behind a puddle is in it, upside down, and is not when it has dried', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const THREE = await import('three');
    const { buildPicture } = await import('/picture.js');
    const { buildDaylight } = await import('/daylight.js');
    const { choose } = await import('/graphics.js');
    const { wetness } = await import('/rain.js');
    const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') });
    renderer.setSize(200, 200, false);
    const { spec } = choose({ software: false, floats: true }, 'medium');
    const wet = wetness();
    const daylight = buildDaylight(renderer, spec, { sun: new THREE.DirectionalLight() });
    daylight.update({ alt: 40, toward: new THREE.Vector3(0.4, 0.6, 0.3) });
    const p = buildPicture(renderer, spec, { pixelRatio: 1, daylight, wet });
    p.setSize(200, 200);
    /* A black floor which says how much of a mirror it is, half of it all and half
       not at all; and across the whole of it, further off, a red wall two metres high. */
    const scene = new THREE.Scene();
    const flat = (fragmentShader) => new THREE.ShaderMaterial({ fragmentShader, vertexShader: 'varying vec3 vAt; void main() { vAt = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vAt, 1.0 ); }' });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), flat('varying vec3 vAt; void main() { gl_FragColor = vec4( vec3( 0.0 ), step( 0.0, vAt.x ) ); }'));
    const wall = new THREE.Mesh(new THREE.BoxGeometry(30, 2, 0.4).translate(0, 1, -8), flat('void main() { gl_FragColor = vec4( 0.32, 0.01, 0.01, 1.0 ); }'));
    scene.add(floor, wall);
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    camera.position.set(0, 1.4, 2);
    camera.lookAt(0, 0.6, -8);
    camera.updateMatrixWorld();
    const out = new THREE.WebGLRenderTarget(200, 200);
    const red = (x, y, z) => { // how red the picture is where that place is in it
      const at = new THREE.Vector3(x, y, z).project(camera);
      const dot = new Uint8Array(4);
      renderer.readRenderTargetPixels(out, Math.round((at.x * 0.5 + 0.5) * 200), Math.round((at.y * 0.5 + 0.5) * 200), 1, 1, dot);
      return dot[0] - dot[2];
    };
    const look = (how) => { wet.wetHow.value.set(how, 0, 0, 0); p.render(scene, camera, { target: out }); return { wall: red(-1.5, 1, -7.8), wetSide: red(-1.5, 0, -6), drySide: red(1.5, 0, -6), nearer: red(-0.6, 0, -0.6) }; };
    return { wet: look(1), dry: look(0), fine: renderer.getContext().getError() };
  });
  expect(got.fine).toBe(0);
  expect(got.wet.wall).toBeGreaterThan(100);
  expect(got.wet.wetSide).toBeGreaterThan(40);
  expect(got.wet.drySide).toBeLessThan(10);
  // From close to, what one would see in it is over the top of the wall.
  expect(got.wet.nearer).toBeLessThan(10);
  expect(got.dry.wetSide).toBeLessThan(10);
});

test('a machine that cannot draw any of that has the sky it always had', async ({ page }) => {
  await load(page, '/?graphics=simple');
  const got = await page.evaluate(() => [window.Farm3DScene.lampState(), window.Farm3DScene.cloudState(), window.Farm3DScene.weather(null).falling]);
  expect(got).toEqual([null, null, undefined]);
});
