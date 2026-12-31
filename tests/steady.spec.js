import { test, expect } from '@playwright/test';

/* What keeps still. A road seen from as low as she sees it is mostly things that are
   smaller than a dot of the picture, and whatever is that small is in one dot now and in
   the next one after the least movement: it glitters, and there is nothing in a street
   that does. So here a camera creeps along, and what jumps up and back is counted.

   These machines have no graphics card, and GitHub's are four times as slow at it as the
   one that this was written on: few pictures, and small ones, of a piece of the road with
   the dots as fine as they would be on a whole screen. And while one is looked at nothing
   else is drawn: with the game going on behind it, every step of that waited for a picture
   of the game. */

const SAVE_KEY = 'farmLife3dSave_v1';
const makeSave = (overrides = {}) => ({
  coins: 100, day: 10, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female',
  farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...overrides,
});

test.use({ viewport: { width: 300, height: 400 }, deviceScaleFactor: 1 });
const LENS = 28.5; // so that a dot is a seven hundredth of the height of what she sees, as on a telephone

/** In Saint Nino Street, on a day at an hour, with whatever is wrong with a shader written down. */
async function street(page, { day = 10, hour = 12 } = {}) {
  const wrong = [];
  page.on('console', (m) => { if (/program not valid|Shader Error|INVALID_/.test(m.text())) wrong.push(m.text().slice(0, 300)); });
  await page.addInitScript(([k, v]) => { localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, makeSave({ day })]);
  /* A slow machine draws fewer dots and stretches them, and how slow this one is today is not
     what is asked here. */
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window); let waiting = null;
    window.requestAnimationFrame = (f) => { if (!waiting) return ask(f); waiting.push(f); return 0; };
    window.held = async (work) => { waiting = []; try { return await work(); } finally { const all = waiting; waiting = null; all.forEach((f) => ask(f)); } };
    Element.prototype.requestFullscreen = () => Promise.resolve(); // of a window that is as large as it can be the size cannot be changed any more
  });
  let held = false;
  await page.route('**/picture.js', async (route) => { const got = await route.fetch(); const text = await got.text(); held = text.includes('behind = gap > 43 ?'); await route.fulfill({ response: got, body: text.replace('behind = gap > 43 ?', 'behind = gap > 1e9 ?') }); });
  await page.goto('/?graphics=medium');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 120_000 });
  await page.evaluate(async ([h, lens]) => {
    const s = window.Farm3DScene; window.hourNow = h;
    Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => window.hourNow, set() {}, configurable: true });
    if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click(); // all of the window
    await s.solidsReady();
    s.board(); s.travel('khoni'); s.alight();
    const [x, z] = s.nino7At(-3, 15.6); s.putHerAt(x, z);
    s.khoniTrafficOut(true); s.khoniPeopleOut(true); // the street alone: whoever is in it is meant to move
    /* Pictures from [u, height, v] at [u, height, v] of the plan of number 7, all in the one
       moment, so that nobody in them has moved: `n` of them, each `step` further on. */
    window.along = ({ from, at, step = 0, n = 1, main = false, town = false, wide = lens }) => window.held(() => {
      let [a, b] = [from, at];
      if (main) { const d = s.shopDoors(); const [p, q] = ['k-books', 'k-pharmacy'].map((id) => d.find((k) => k.id === id).outside); a = [p.x + 5, 1.75, p.z]; b = [q.x + 5, 1.75 - Math.hypot(q.x - p.x, q.z - p.z) * Math.tan(0.258), q.z]; } // out on the road
      else if (!town) [a, b] = [from, at].map(([u, y, v]) => { const [x1, z1] = s.nino7At(u, v); return [x1, y, z1]; });
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]); const d = [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
      const urls = []; for (let i = 0; i < n; i += 1) { const m = i * step; urls.push(s.khoniPicture([a[0] + d[0] * m, a[1], a[2] + d[1] * m], [b[0] + d[0] * m, b[1], b[2] + d[1] * m], wide)); }
      return Promise.all(urls.map(async (url) => {
        const im = await createImageBitmap(await (await fetch(url)).blob()); const c = new OffscreenCanvas(im.width, im.height).getContext('2d'); c.drawImage(im, 0, 0);
        const { data } = c.getImageData(0, 0, im.width, im.height); const light = new Float32Array(im.width * im.height);
        for (let i = 0; i < light.length; i += 1) light[i] = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255;
        return { w: im.width, h: im.height, light };
      }));
    });
    /* A part of a picture, in shares of it. */
    window.part = ({ w, h, light }, [x0, y0, x1, y1]) => { const out = []; for (let y = Math.floor(y0 * h); y < Math.floor(y1 * h); y += 1) for (let x = Math.floor(x0 * w); x < Math.floor(x1 * w); x += 1) out.push(light[y * w + x]); return out; };
    /* How many in a hundred dots jump by more than `by`, and back again. */
    window.blinks = (pics, box, by) => { const all = pics.map((p) => window.part(p, box)); let n = 0; for (let i = 2; i < all.length; i += 1) for (let j = 0; j < all[0].length; j += 1) { const [a, b] = [all[i - 1][j] - all[i - 2][j], all[i][j] - all[i - 1][j]]; if (a * b < 0 && Math.min(Math.abs(a), Math.abs(b)) > by) n += 1; } return (100 * n) / ((all.length - 2) * all[0].length); };
    /* And how many are unlike all eight round them, when those are all alike. */
    window.lonely = ({ w, h, light }, [x0, y0, x1, y1]) => { let n = 0; let of = 0; for (let y = Math.floor(y0 * h) + 1; y < y1 * h - 1; y += 1) for (let x = Math.floor(x0 * w) + 1; x < x1 * w - 1; x += 1) { const r = []; for (const j of [-1, 0, 1]) for (const i of [-1, 0, 1]) if (i || j) r.push(light[(y + j) * w + x + i]); const [lo, hi] = [Math.min(...r), Math.max(...r)]; const c = light[y * w + x]; of += 1; if ((c > hi + 0.012 || c < lo - 0.012)) n += 1; } return (100 * n) / of; };
  }, [hour, LENS]);
  expect(held, 'where picture.js counts how far behind it is').toBe(true);
  return wrong;
}
/** The weather, and a moment for it to come. */
async function weather(page, hour, w = {}) {
  await page.evaluate(([h, more]) => { window.hourNow = h; window.Farm3DScene.weather({ rain: 0, wet: 0, grey: 0, cover: 0.3, mist: 0, ...more }); }, [hour, w]);
  // An eye takes its time over another light, and by pictures as much as by the clock.
  await page.evaluate(() => new Promise((done) => { let n = 0; const from = performance.now(); const f = () => { n += 1; if (n > 14 && performance.now() - from > 4000) done(); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
}
/** Walking by: what blinks, and what lies alone. A cloud goes over, and leaves move, and
    neither is what is asked about: so if it is more than it may be she goes by again, and a
    third time, and what counts is the stillest of them. */
async function walked(page, { blink, by, lone }, most) {
  const all = []; const least = (what) => Math.min(...all.map((r) => r[what]));
  for (let k = 0; k < 3 && !(k && least('blinks') < most.blinks && least('lonely') < most.lonely); k += 1) {
    if (k) await page.waitForTimeout(1200);
    all.push(await page.evaluate(async ([v, b, over, l]) => { const pics = await window.along({ ...v, step: 0.008, n: 5 }); pics.shift(); return { blinks: window.blinks(pics, b, over), lonely: window.lonely(pics[0], l), size: Math.min(pics[0].w, pics[0].h) }; }, [LOW, blink, by, lone]));
  }
  return { blinks: least('blinks'), lonely: least('lonely'), size: least('size'), n: all.length };
}
const LOW = { from: [-13, 1.75, 15.6], at: [6, -3.27, 15.6] }; // down on the road, and not along it

/* The street is a while in coming, and these are all of it, on the one day: so it comes once. */
test.describe('on the one day', () => {
test.describe.configure({ mode: 'serial', timeout: 480_000 });
let page; let wrong;
test.beforeAll(async ({ browser }) => {
  test.setTimeout(480_000);
  page = await browser.newPage({ viewport: { width: 300, height: 400 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  wrong = await street(page);
});
test.afterAll(() => page?.close());

test('the asphalt does not glitter as she walks along it, at noon or with the sun low', async () => {
  /* What blinks: the part of the road with nothing else in it, to the right of the gutter and the grit, two to four metres on. At the
     foot of the picture a stone is bigger than a dot, and far off there is grass along the edge. */
  const look = { blink: [0.7, 0.43, 1, 0.675], by: 0.03, lone: [0.7, 0.43, 1, 0.85] };
  // With the stones as sharp as they come: 0.07 and 2.1 in a hundred at noon, 2.1 and 5.0 in the evening. As it is: 0.01 and 1.0, 0.36 and 2.2.
  const [atNoon, atSix] = [{ blinks: 0.05, lonely: 1.6 }, { blinks: 0.8, lonely: 3.4 }];
  await weather(page, 12); const noon = await walked(page, look, atNoon);
  await weather(page, 18); const low = await walked(page, look, atSix);
  console.log(JSON.stringify({ noon, low }));
  expect(noon.size).toBe(300);
  expect(noon.blinks).toBeLessThan(atNoon.blinks); expect(noon.lonely).toBeLessThan(atNoon.lonely);
  expect(low.blinks).toBeLessThan(atSix.blinks); expect(low.lonely).toBeLessThan(atSix.lonely);
  expect(wrong).toEqual([]);
});

/* What gathers in corners is worked out with a scatter that is smoothed away after; and was
   not, on a road that goes away from the eye, where each row of dots is a metre further off
   than the last: it lay there in stripes, eight dots apart, that went along with her. */
test('and there are no stripes across it further on', async () => {
  await weather(page, 11);
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; const out = [];
    for (const e of s.khoniStreets().edges.filter((q) => q.cls === 'street' && !q.beyond && q.length > 45).slice(0, 12)) {
      const k = e.pts.findIndex(([x, z]) => Math.hypot(x - e.pts[0][0], z - e.pts[0][1]) > 6); const [a, b] = [e.pts[k], e.pts[k + 3]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const far = e.pts.find(([x, z]) => Math.hypot(x - a[0], z - a[1]) > 26 && (x - a[0]) * d[0] + (z - a[1]) * d[1] > 0); if (!far || Math.abs((far[0] - a[0]) * d[1] - (far[1] - a[1]) * d[0]) > 1) continue; // one that is straight
      const [{ w, h, light }] = await window.along({ town: true, from: [a[0], 1.7, a[1]], at: [a[0] + d[0] * 8, 1.0, a[1] + d[1] * 8], wide: 58 });
      /* The middle of the road from nine to twenty metres on, row by row; and how uneven that is
         from one row to the next few. */
      const rows = []; for (let y = Math.floor(h * 0.525); y < h * 0.62; y += 1) { let sum = 0; for (let x = Math.floor(w * 0.47); x < w * 0.53; x += 1) sum += light[y * w + x] / (Math.ceil(w * 0.53) - Math.floor(w * 0.47)); rows.push(sum); }
      const off = rows.map((v, i) => v - rows.slice(Math.max(0, i - 4), i + 5).reduce((n, q) => n + q, 0) / rows.slice(Math.max(0, i - 4), i + 5).length).slice(4, -4);
      out.push([e.id, +(100 * Math.sqrt(off.reduce((n, q) => n + q * q, 0) / off.length)).toFixed(2)]); if (out.length > 4) break;
    }
    return out;
  });
  console.log(JSON.stringify(r));
  expect(r.length).toBeGreaterThan(2);
  const each = r.map(([, v]) => v).sort((a, b) => a - b); expect(each[Math.floor(each.length / 2)], JSON.stringify(r)).toBeLessThan(1); // shade may lie on one of them
  expect(wrong).toEqual([]);
});

test('and while she stands the picture stands, and so does whoever holds the camera', async () => {
  await weather(page, 15);
  const r = await page.evaluate(async (v) => {
    const s = window.Farm3DScene;
    /* The same place again and again in the one moment. Not the first of them, in which the
       shadows are still those of where she is. */
    const pics = await window.along({ ...v, n: 4 }); let most = 0;
    pics[1].light.forEach((x, i) => { most = Math.max(most, Math.abs(x - pics[2].light[i]), Math.abs(x - pics[3].light[i])); });
    // Where a post at the end of the street is in the picture, for as long as it takes to breathe in and out.
    const [x, z] = s.nino7At(-3, 15.6); s.khoniStandBehind(x, z, s.nino7().lot.yaw + 1.57);
    const [px, pz] = s.nino7At(25, 15.6); const seen = [];
    const from = performance.now(); let drawn = 0;
    while (seen.length < 4 || performance.now() - from < 7000) { await new Promise((q) => requestAnimationFrame(q)); drawn += 1; if (drawn > 6 && performance.now() - from > 4000) { const p = s.onScreen(px, 1.5, pz); seen.push([p.x, p.y]); } }
    const spread = [0, 1].map((k) => Math.max(...seen.map((q) => q[k])) - Math.min(...seen.map((q) => q[k])));
    return { most, spread, n: seen.length, size: [pics[0].w, pics[0].h] };
  }, LOW);
  console.log(JSON.stringify(r));
  expect(r.most).toBe(0);
  expect(r.n).toBeGreaterThan(2);
  expect(Math.max(...r.spread)).toBeLessThan(0.05); // it was a whole dot, up and down
});

test('a wet street at night has a lamp in it, not a white field, and no grid of dots', async () => {
  await weather(page, 23, { wet: 1 });
  const r = await page.evaluate(async (v) => {
    // What is seen in the wet has to be in the picture itself: for the first of them she looks up from the road.
    const [, far] = await window.along({ ...v, at: [6, 0.2, 15.6], n: 2 }); const near = await window.along({ main: true, step: 2.2, n: 8 });
    const road = [0, 0.24, 1, 0.99]; const walk = await window.along({ main: true, step: 0.03, n: 7 }); walk.shift();
    return { blinks: window.blinks(walk, [0, 0.71, 0.41, 0.95], 0.2), lonely: window.lonely(far, [0.56, 0.46, 1, 0.68]), white: Math.max(...near.map((p) => { const l = window.part(p, road); return (100 * l.filter((x) => x > 0.86).length) / l.length; })), lit: Math.max(...near.map((p) => Math.max(...window.part(p, road)))) };
  }, LOW);
  console.log(JSON.stringify(r));
  expect(r.lit).toBeGreaterThan(0.4);
  expect(r.white).toBeLessThan(0.6);
  /* Of the road, and not of her or the fence or the car beyond it, whose edges are such dots
     as well: with those in it there were 0.55 of them once with nothing wrong. */
  expect(r.lonely).toBeLessThan(0.15); // it is 0.03, and was 0.4
  expect(r.blinks).toBeLessThan(1); // it was 9
  expect(wrong).toEqual([]);
});

test('in the house the walls between the rooms have clean edges, and no dots along them', async () => {
  await page.setViewportSize({ width: 640, height: 500 });
  await page.evaluate(async () => { window.plan = await import('/plot.js'); window.hourNow = 11; window.Farm3DScene.weather({ rain: 0, wet: 0, grey: 0, cover: 0.3, mist: 0 }); });
  for (const door of ['front', 'cellar']) {
    await page.evaluate((d) => { const s = window.Farm3DScene; if (s.house().floor) s.leave(); s.enter(d); s.putHerAt(...window.plan.houseToTown(2, 2.6), window.plan.LOT.yaw); }, door);
    await page.evaluate(() => new Promise((done) => { let n = 0; const from = performance.now(); const f = () => { n += 1; if (n > 6 && performance.now() - from > 2500) done(); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
    const shot = (await page.screenshot()).toString('base64');
    /* The top of the wall down the middle is dark, and its sides are pale: how many dots of
       the one there are that look like the other. The outermost along each edge are half floor,
       and how pale that is depends on what stands there: they are left out. And what stands
       there shades it: with a couch along it the top is half as light as without, but for its
       far edge, and the sides are three times as light as that. */
    const r = await page.evaluate(async (b) => {
      const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${b}`)).blob()); const c = new OffscreenCanvas(im.width, im.height).getContext('2d'); c.drawImage(im, 0, 0); const { data } = c.getImageData(0, 0, im.width, im.height);
      const pic = document.getElementById('farmCanvas').getBoundingClientRect(); const at = (u, v) => { const [x, z] = window.plan.houseToTown(u, v); const p = window.Farm3DScene.onScreen(x, 0.65, z); return [p.x + pic.left, p.y + pic.top]; };
      const seen = new Map();
      for (let v = -0.3; v < 1; v += 0.01) { const [[left, y], [right]] = [at(0.54, v), at(0.66, v)]; for (let x = Math.ceil(left + 1); x <= Math.floor(right - 1); x += 1) { const i = 4 * (Math.round(y) * im.width + x); seen.set(i, (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255); } }
      const all = [...seen.values()].sort((a, z) => a - z); const mid = all[all.length >> 1]; return { of: all.length, mid, pale: (100 * all.filter((x) => x > 0.2).length) / all.length };
    }, shot);
    console.log(door, JSON.stringify(r));
    expect(r.of).toBeGreaterThan(200); expect(r.mid).toBeLessThan(0.2);
    // It was nine of them, which is three in a hundred.
    expect(r.pale).toBeLessThan(0.7);
  }
  expect(wrong).toEqual([]);
});
});

test('the shade of a winter tree has no comb in it, and fresh snow does not crackle', async ({ page }) => {
  test.setTimeout(480_000);
  const wrong = await street(page, { day: 24 });
  await weather(page, 13);
  const most = { lonely: 0.6, blinks: 0.09 }; // it was 1.3 and 0.14
  const r = await walked(page, { blink: [0, 0.33, 1, 0.99], by: 0.1, lone: [0.5, 0.15, 1, 0.99] }, most);
  console.log(JSON.stringify(r));
  expect(r.lonely).toBeLessThan(most.lonely);
  expect(r.blinks).toBeLessThan(most.blinks);
  expect(wrong).toEqual([]);
});

test('of whatever is closed only the outside is drawn, and a sheet is there once for each side', async ({ page }) => {
  await page.goto('/');
  const times = await page.evaluate(async () => {
    const THREE = await import('three'); const { labelledBox, outsides } = await import('/signs.js');
    const all = { u0: 0, u1: 1, v0: 0, v1: 1 }; const corner = new THREE.Shape([[0, 0], [1, 0], [0.4, 1]].map((p) => new THREE.Vector2(...p)));
    const lidless = new THREE.BoxGeometry(1, 1, 0.01).toNonIndexed(); for (const a of Object.values(lidless.attributes)) { a.array = a.array.slice(6 * a.itemSize); a.count -= 6; }
    const things = {
      box: new THREE.BoxGeometry(1, 2, 3), board: new THREE.BoxGeometry(1.2, 0.8, 0.004).translate(40, 1, -30), paper: new THREE.BoxGeometry(1.2, 0.8, 0.0005).translate(4, 1, -3),
      rod: new THREE.BoxGeometry(0.02, 2, 0.02).rotateZ(0.4).rotateY(1).translate(-4, 1, 3), ball: new THREE.SphereGeometry(0.1, 12, 8), stone: new THREE.IcosahedronGeometry(0.1, 1),
      drum: new THREE.CylinderGeometry(0.1, 0.2, 0.3, 9), cone: new THREE.ConeGeometry(0.1, 0.2, 6), hoop: new THREE.TorusGeometry(0.2, 0.01, 5, 16),
      cut: new THREE.ExtrudeGeometry(corner, { depth: 0.1, bevelEnabled: false }), label: labelledBox(1, 1, 0.01, { front: all, back: all }, all),
      sheet: new THREE.PlaneGeometry(1, 1), pipe: new THREE.CylinderGeometry(0.1, 0.1, 0.3, 9, 1, true), shade: new THREE.ConeGeometry(0.1, 0.2, 9, 1, true),
      basket: new THREE.CylinderGeometry(0.2, 0.1, 0.3, 9, 1, true), dome: new THREE.SphereGeometry(0.1, 12, 8, 0, 2 * Math.PI, 0, 1.2), lidless, insideOut: new THREE.BoxGeometry(1, 1, 1).scale(-1, 1, 1),
      water: new THREE.CircleGeometry(0.1, 10).rotateX(-Math.PI / 2), ceiling: new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2), slope: new THREE.PlaneGeometry(1, 1).rotateX(-1.4),
      stalk: Object.assign(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 3, 1, true), { userData: { stalk: true } }),
    };
    const faces = (g) => { const p = g.getAttribute('position'); const n = g.getAttribute('normal'); const t = g.getAttribute('uv'); const [a, b, c, u, v] = Array.from({ length: 5 }, () => new THREE.Vector3()); const out = [];
      for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); u.crossVectors(b, c); v.fromBufferAttribute(n, i); out.push([...u.toArray(), ...v.toArray(), [0, 1, 2].reduce((s, k) => s + t.getX(i + k) + 7 * t.getY(i + k), 0)]); } return out; };
    return Object.fromEntries(Object.entries(things).map(([name, g]) => { const got = outsides([g]); if (got.length === 1) return [name, 1]; const [one, two] = got.map(faces); return [name, one.length === two.length && one.every((f, i) => f.every((x, k) => Math.abs(k < 6 ? x + two[i][k] : x - two[i][k]) < 1e-5)) ? 2 : 'not its other side']; }));
  });
  expect(times).toEqual({ box: 1, board: 1, paper: 1, rod: 1, ball: 1, stone: 1, drum: 1, cone: 1, hoop: 1, cut: 1, label: 1, sheet: 2, pipe: 2, shade: 2, basket: 2, dome: 2, lidless: 2, insideOut: 2, water: 1, ceiling: 2, slope: 2, stalk: 1 });
});

test('it does not get darker when the sun comes up, nor lighter when it has gone', async ({ page }) => {
  await page.goto('/');
  const shade = await page.evaluate(async () => {
    const { eyeOpen } = await import('/daylight.js'); const { buildAir, shed, SKY_W, SKY_H } = await import('/air.js');
    const air = buildAir(); const raw = new Float32Array(SKY_W * SKY_H * 4); const luma = (v) => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; const out = [];
    for (let alt = -8; alt <= 12.01; alt += 0.25) { air.paint(raw, (alt * Math.PI) / 180, 0, SKY_H); const sky = luma(shed(raw).level); out.push([alt, sky * eyeOpen(alt, luma(air.sunlight((alt * Math.PI) / 180)), sky)]); }
    return out;
  });
  // What is not in the sun has the sky's light, and that only ever grows till it is day.
  let most = 0;
  for (const [alt, v] of shade) { most = Math.max(most, v); expect(v, `${alt} degrees`).toBeGreaterThan(most * 0.9); }
  expect(shade.at(-1)[1]).toBeGreaterThan(0.45); expect(shade[0][1]).toBeLessThan(0.2);
});
