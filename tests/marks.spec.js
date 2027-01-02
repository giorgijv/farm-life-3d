/* The picture as it is held in a hand (docs/ART_BIBLE.md §100): how near she is, the
   marks over it (marks.js), what gets between her and the lens, and how often there is one. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const KEY = 'farmLife3dSave_v1';
const ripe = (crop) => ({ crop, plantedAt: Date.now() / 1000 - 3e5, spoilsAt: null, rotten: false });
const makeSave = (more = {}) => ({
  coins: 500, day: 3, hour: 11, clock: 'khoni', clockAsked: true, story: { at: 'told' }, selectedSeed: 'pumpkin', unlockedPlots: 16,
  plots: Array.from({ length: 16 }, () => ripe('carrot')),
  pasture: true, cows: [{ id: 1, state: 'hungry', feedAt: null }], chickens: [{ id: 2, state: 'hungry', feedAt: null }], sheep: [{ id: 3, state: 'hungry', feedAt: null }], nextAnimalId: 4,
  inventory: { wheat: 9, corn: 9, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'green_thumb', 'master_farmer', 'rancher', 'poultry_farmer', 'shepherd'],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 }, difficulty: 'normal',
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
async function load(page, more, { dots = 0.4 } = {}) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [KEY, makeSave(more)]);
  await page.addInitScript((d) => {
    Object.defineProperty(window, 'devicePixelRatio', { get: () => d });
    window.pictures = async (n) => { for (let k = 0; k < n; k += 1) await new Promise((r) => requestAnimationFrame(r)); };
    /** Where the marks are, as somebody looking at it would say. */
    window.marked = () => {
      const [w, h] = [innerWidth, innerHeight];
      const at = (m) => new DOMMatrix(getComputedStyle(m).transform);
      const up = (c) => [...document.querySelectorAll(`.mark-${c}`)].filter((m) => !m.hidden && getComputedStyle(m).visibility !== 'hidden' && getComputedStyle(m).display !== 'none' && +getComputedStyle(m).opacity > 0.02);
      const bed = up('corner').map(at).map((m) => [m.e, m.f]);
      const [point] = up('point').map(at).map((m) => [m.e, m.f]);
      const [way] = up('way').map((m) => ({ x: at(m).e, y: at(m).f, says: m.textContent, turn: m.classList.contains('round') ? parseFloat(m.style.getPropertyValue('--turn')) : null }));
      return { w, h, bed, point: point ?? null, way: way ?? null };
    };
  }, dots);
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => window.Farm3DScene.solidsReady());
  /* Her clock is Khoni's own, and these are looked at whenever they are looked at: at
     eleven at night there is nobody standing about. So it is stopped where it was asked to be. */
  await page.evaluate((h) => Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => h, set() {}, enumerable: true, configurable: true }), more?.hour ?? 11);
}
/** How much of the picture's height she is, from her soles to the top of her head. */
const share = (page) => page.evaluate(() => { const s = window.Farm3DScene; const [a, b] = [s.herOnScreen(0), s.herOnScreen(1.72)]; return (a.y - b.y) / innerHeight; });

test('a mark that would be out of the middle of the picture goes round the edge of that, on the side to turn to', async ({ page }) => {
  await page.goto('/'); // where three.js is, is written there
  const got = await page.evaluate(async () => {
    const { within } = await import('/marks.js');
    const out = {};
    for (const [w, h] of [[390, 780], [320, 568], [844, 390]]) {
      const all = []; for (let a = 0; a < 6.28; a += 0.2) for (const r of [10, 90, 400, 3000]) for (const ahead of [true, false]) all.push(within(ahead ? w / 2 + Math.cos(a) * r : Math.cos(a) * r, ahead ? h / 2 + Math.sin(a) * r : Math.abs(Math.sin(a) * r), ahead, w, h));
      out[`${w}x${h}`] = { x: [Math.min(...all.map((q) => q.x)) / w, Math.max(...all.map((q) => q.x)) / w], y: [Math.min(...all.map((q) => q.y)) / h, Math.max(...all.map((q) => q.y)) / h] };
    }
    return { out, middle: within(195, 330, true, 390, 780), right: within(900, 330, true, 390, 780), left: within(-900, 330, true, 390, 780), behind: within(0.01, 5, false, 390, 780), behindRight: within(5, 1, false, 390, 780) };
  });
  expect(got.middle).toEqual({ x: 195, y: 330, turn: null });
  expect(got.right.turn).toBeCloseTo(90, 0); expect(got.right.x).toBeGreaterThan(340); expect(got.right.x).toBeLessThan(390);
  expect(got.left.turn).toBeCloseTo(-90, 0); expect(got.left.x).toBeLessThan(50);
  expect(Math.abs(got.behind.turn)).toBeGreaterThan(178); // straight behind her
  expect(got.behindRight.turn).toBeGreaterThan(90); expect(got.behindRight.turn).toBeLessThan(115);
  for (const { x, y } of Object.values(got.out)) { expect(x[0]).toBeGreaterThan(0.05); expect(x[1]).toBeLessThan(0.95); expect(y[0]).toBeGreaterThan(0.12); expect(y[1]).toBeLessThan(0.8); }
});

for (const [name, level] of [['with no graphics card', 'simple'], ['with one', 'medium']]) {
  test(`${name} she is a fifth of the picture from the first moment, at home and in the street`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.addInitScript((l) => localStorage.setItem('farmLife3dGraphics', l), level); // and not in the address, which is for looking at the page
    await load(page, {}, { dots: 0.25 });
    expect(await page.evaluate(() => document.documentElement.dataset.picture)).toBe(level);
    await page.evaluate(() => window.pictures(4)); await expect.poll(() => share(page), { timeout: 60_000 }).toBeGreaterThan(0.2);
    expect(await share(page)).toBeLessThan(0.36);
    await page.evaluate(() => { const s = window.Farm3DScene; const [x, z] = s.nino7At(-14, 19); s.putHerAt(x, z, 2); s.khoniStandBehind(x, z, 2); return window.pictures(3); });
    await expect.poll(() => share(page), { timeout: 30_000 }).toBeGreaterThan(0.24);
  });
}

test('four corners lie round the very bed the button is about, from wherever one looks', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const out = [];
    for (const id of [1, 6, 9, 14]) for (const yaw of [0.3, 1.9, 3.4, 5]) {
      const [x, z] = s.yardPoint(s.plotAt(id).x, s.plotAt(id).z); const back = [x - Math.sin(yaw) * 0.6, z - Math.cos(yaw) * 0.6];
      if (!s.putHerAt(...back, yaw)) continue; s.khoniStandBehind(...back, yaw); await window.pictures(4);
      const t = s.reachable(); const { bed, point } = window.marked(); if (t?.type !== 'plot') continue;
      const beds = s.touchable().filter((q) => q.is === 'plot' && q.ahead); const mid = [0, 1].map((k) => bed.reduce((n, c) => n + c[k], 0) / 4);
      const near = beds.sort((a, b) => Math.hypot(a.x - mid[0], a.y - mid[1]) - Math.hypot(b.x - mid[0], b.y - mid[1]))[0];
      out.push({ of: t.plot, corners: bed.length, on: near?.id, point });
    }
    return out;
  });
  expect(got.length).toBeGreaterThan(10);
  expect(new Set(got.map((g) => g.of)).size).toBeGreaterThan(3);
  for (const g of got) if (g.corners === 4) { expect(g.on).toBe(g.of); expect(g.point).toBe(null); }
  expect(got.filter((g) => g.corners === 4).length).toBeGreaterThan(got.length * 0.8); // or a corner of it is behind the lens
});

test('an arrow points at anything else: an animal, a bench, somebody, the car', async ({ page }) => {
  await load(page);
  for (const [is, more] of [['animal', 1], ['animal', 2], ['seat'], ['person'], ['car']]) {
    const got = await page.evaluate(async ([is, id]) => {
      const s = window.Farm3DScene; const began = s.farmerAt();
      for (const yaw of [null, 0, 1.6, 3.1, 4.7]) {
      // What is to be touched is what is in the picture: if there is none in it, she looks round.
      if (yaw !== null) { s.putHerAt(began.x, began.z, yaw); s.khoniStandBehind(began.x, began.z, yaw); await window.pictures(5); }
      for (const t of s.touchable().filter((q) => q.is === is && (!id || q.id === id))) for (const r of [1.2, 0.6, 1.8]) for (let a = 0; a < 6.2; a += 0.6) {
        const p = [t.at.x + Math.sin(a) * r, t.at.z + Math.cos(a) * r]; if (!s.putHerAt(...p, a + Math.PI)) continue;
        const same = () => { const now = s.reachable(); return now && (is === 'person' ? now.p?.id === t.id || now.id === t.id : is === 'seat' ? now.what === 'sit' : now.type === is && (!id || now.id === id)); }; if (!same()) continue;
        s.khoniStandBehind(...p, a + Math.PI); await window.pictures(5);
        // Until the picture holds still: on a slow machine it swings a good way between one and the next.
        for (let k = 0, was = null; k < 60; k += 1) { const { point } = window.marked(); if (was && point && Math.hypot(point[0] - was[0], point[1] - was[1]) < 1) break; was = point; await window.pictures(2); }
        // Of the two places on a bench it is the one that she would sit down on.
        const which = is === 'seat' ? s.reachable()?.spot?.id : t.id; const got = [];
        // Who goes on walking is a picture ahead of it, and where there are few of those that is a good way: so the middle of five.
        for (let k = 0; k < 5; k += 1) {
          const it = s.touchable().find((q) => q.is === is && q.id === which); const m = window.marked(); if (!it?.ahead || !m.point || !same()) break; // somebody else has come nearer meanwhile, or that one has walked on, and it points there now
          got.push({ off: m.point[0] - it.x, above: it.y - m.point[1], corners: m.bed.length }); await window.pictures(1);
        }
        if (got.length < 5) continue;
        return got.sort((a, b) => Math.abs(a.off) - Math.abs(b.off))[2];
      }
      }
      return null;
    }, [is, more]);
    expect(got, `${is} ${more ?? ''}`).not.toBe(null);
    expect(Math.abs(got.off), is).toBeLessThan(45); expect(got.above, is).toBeGreaterThan(0); expect(got.corners).toBe(0);
  }
});

test('while she goes round them by herself it is on the one she is going to', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const [x, z] = s.yardPoint(s.plotAt(9).x, s.plotAt(9).z); s.putHerAt(x, z, 0); await window.pictures(3);
    s.goRound({ type: 'plot', intent: 'harvest', plot: 9 }); const out = [];
    for (let k = 0; k < 90; k += 1) {
      s.walkOn(0.1); await window.pictures(1); const now = s.nextJob?.(); const { bed } = window.marked(); if (now?.type !== 'plot' || bed.length < 4) continue;
      const mid = [0, 1].map((i) => bed.reduce((n, c) => n + c[i], 0) / 4); const near = s.touchable().filter((q) => q.is === 'plot').sort((a, b) => Math.hypot(a.x - mid[0], a.y - mid[1]) - Math.hypot(b.x - mid[0], b.y - mid[1]))[0]; out.push([now.plot, near.id]);
    }
    return out;
  });
  expect(got.length).toBeGreaterThan(8); expect(new Set(got.map((g) => g[0])).size).toBeGreaterThan(2);
  expect(got.filter(([a, b]) => a !== b).length).toBeLessThan(got.length * 0.15); // it may have been done while the picture was
});

test('where she is wanted there is a mark over it, or round the edge on that side; and how far is as on the slip', async ({ page }) => {
  await load(page, { day: 1, story: { at: 'way', first: true, picked: 0, earned: 0 } });
  const look = (turn) => page.evaluate(async (turn) => {
    const s = window.Farm3DScene; const [x, z] = s.nino7At(-40, 19); s.putHerAt(x, z, 0); const g = s.marksNow().wanted ?? await window.pictures(3).then(() => s.marksNow().wanted); const yaw = Math.atan2(g.x - x, g.z - z) + turn;
    s.putHerAt(x, z, yaw); s.khoniStandBehind(x, z, yaw); await window.pictures(4); return { ...window.marked().way, far: g.far, slip: document.querySelector('.errand-note')?.textContent ?? '' };
  }, turn);
  const [on, left, right, behind] = [await look(0), await look(-1.4), await look(1.4), await look(Math.PI)];
  expect(on.turn).toBe(null); expect(Math.abs(on.x - 195)).toBeLessThan(90);
  expect(left.turn).not.toBe(null); expect(right.turn).not.toBe(null); expect(Math.sign(left.turn)).toBe(-Math.sign(right.turn));
  expect(Math.sign(left.x - 195)).toBe(Math.sign(left.turn)); expect(Math.sign(right.x - 195)).toBe(Math.sign(right.turn));
  expect(Math.abs(behind.turn)).toBeGreaterThan(140); expect(behind.y).toBeGreaterThan(390);
  expect(on.far).toBeGreaterThan(20); expect(on.says).toMatch(/^\d+0 m$/); expect(on.slip).toContain(on.says);
});

test('there are none with anything up over the farm, and none in the page', async ({ page }) => {
  await load(page, { day: 1, story: { at: 'way', first: true, picked: 0, earned: 0 } });
  const count = () => page.evaluate(async () => { await window.pictures(3); const m = window.marked(); return m.bed.length + (m.point ? 1 : 0) + (m.way ? 1 : 0); });
  await page.evaluate(() => { const s = window.Farm3DScene; const [x, z] = s.nino7At(-40, 19); s.putHerAt(x, z, 0); });
  await expect.poll(count).toBeGreaterThan(0);
  for (const [open, shut] of [[() => openMenu(true), () => openMenu(false)], [() => setActiveTab('market'), () => setActiveTab('farm')], [() => document.querySelector('.town-map').click(), () => document.querySelector('.town-map').click()]]) {
    await page.evaluate(open); await expect.poll(count).toBe(0);
    await page.evaluate(shut); await expect.poll(count).toBeGreaterThan(0);
  }
  await page.evaluate(() => document.body.classList.remove('whole')); await expect.poll(count).toBe(0);
});

test('a van that has stopped for her, right behind, is not what the picture is of', async ({ page }) => {
  await page.goto('/'); // where three.js is, is written there
  const sums = await page.evaluate(async () => {
    const { clearOfCars } = await import('/khoni.js'); const her = { x: 0, y: 1.46, z: 0 }; const lens = { x: 0, y: 2.4, z: -4.2 };
    const car = (z, h, more = {}) => ({ x: 0, z, hx: 0.9, hz: 2.6, c: 1, s: 0, h, ...more });
    return { none: clearOfCars([], her, lens), van: clearOfCars([car(-4, 2.4)], her, lens), saloon: clearOfCars([car(-4, 1.44)], her, lens), aside: clearOfCars([car(-4, 2.4, { x: 3 })], her, lens), across: clearOfCars([car(-4, 2.4, { c: 0, s: 1 })], her, lens), beside: clearOfCars([car(0, 2.4, { x: 1.05 })], her, lens), atHerBack: clearOfCars([car(-2.8, 2.4)], her, lens) };
  });
  expect([sums.none, sums.saloon, sums.aside]).toEqual([1, 1, 1]);
  expect(sums.beside).toBe(1); // she walks along it, and it is not between them
  expect(sums.atHerBack * 4.2).toBeLessThan(0.4);
  expect(sums.van * 4.2).toBeLessThan(1.15); expect(sums.van).toBeGreaterThan(0.1); // in front of its nose, which is 1.4 m off
  expect(sums.across * 4.2).toBeGreaterThan(2.3); expect(sums.across).toBeLessThan(0.75);
  await load(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const out = []; s.putHerAt(...s.nino7At(-14, 19));
    for (let k = 0; k < 40 && out.length < 3; k += 1) {
      s.khoniPeopleRun(4);
      for (const v of s.khoniTraffic().cars.filter((c) => ['van', 'truck'].includes(c.kind) && c.cls !== 'turn' && !out.some((o) => o.id === c.id))) {
        const p = [v.x + Math.sin(v.yaw) * (v.long + 1.3), v.z + Math.cos(v.yaw) * (v.long + 1.3)]; if (!s.putHerAt(...p, v.yaw)) continue;
        s.khoniStandBehind(...p, v.yaw); await new Promise((r) => setTimeout(r, 700)); await window.pictures(2); // it has come to a stop, and so has the lens
        const now = s.khoniTraffic().cars.find((c) => c.id === v.id); const { from } = s.khoniView(); if (!now) continue;
        // From the lens to between her shoulders: is it, anywhere, in the van?
        const inIt = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8].some((k) => { const q = { x: from.x + (p[0] - from.x) * k, y: from.y + (1.3 - from.y) * k, z: from.z + (p[1] - from.z) * k }; const [dx, dz] = [q.x - now.x, q.z - now.z]; return q.y < now.high && Math.abs(dx * Math.cos(now.yaw) - dz * Math.sin(now.yaw)) < now.wide && Math.abs(dx * Math.sin(now.yaw) + dz * Math.cos(now.yaw)) < now.long; });
        out.push({ id: v.id, kind: v.kind, inIt, far: Math.hypot(from.x - p[0], from.z - p[1]) }); break;
      }
    }
    return out;
  });
  expect(got.length).toBeGreaterThan(0); expect(got.filter((g) => g.inIt), JSON.stringify(got)).toEqual([]);
});

for (const [name, level, some] of [['', 'simple', 2], [', with every hair on them', 'medium', 1]]) test(`whoever stands between her and the lens steps aside, and whoever is with her does not${name}`, async ({ page }) => {
  test.setTimeout(420_000);
  await page.addInitScript((l) => localStorage.setItem('farmLife3dGraphics', l), level);
  await load(page, { hour: 12 }, { dots: level === 'simple' ? 1 : 0.4 });
  const { out: seen, no, took } = await page.evaluate(async (some) => {
    const s = window.Farm3DScene; s.khoniTrafficOut(true); s.putHerAt(-154.7, -64.4); s.khoniPeopleRun(5); await window.pictures(3);
    if (some === 1) while (s.khoniPeople().bodies === null) await window.pictures(1); // the finer figures, which come later
    const canvas = document.querySelector('canvas'); const w = canvas.width; const h = canvas.height; const out = [];
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); const x = c.getContext('2d', { willReadFrequently: true });
    let bit = null; // of the picture: where whoever it is about is in it
    // The very dots of the next picture there is, where they are. A frame of the browser's may be without one; and three of them for each took a slow machine seven minutes.
    const dots = async () => { const was = s.drawn(); while (s.drawn() === was) await window.pictures(1); x.drawImage(canvas, 0, 0); return x.getImageData(...bit).data; };
    const who = (id) => s.khoniPeople().who.find((q) => q.id === id);
    // It is a quarter of a second, and on a slow machine that is one picture.
    const settled = async (id) => { await window.pictures(1); for (let k = 0; k < 12 && ![0, 1].includes(who(id)?.here ?? 0); k += 1) await window.pictures(1); return who(id); };
    const other = (one, two) => { let n = 0; for (let i = 0; i < one.length; i += 4) if (Math.abs(one[i] - two[i]) + Math.abs(one[i + 1] - two[i + 1]) + Math.abs(one[i + 2] - two[i + 2]) > 60) n += 1; return n / (one.length / 4); };
    // Until the light and the sharpness of it have come round to where it is.
    const still = async () => { let was = await dots(); for (let k = 0; k < 6; k += 1) { const now = await dots(); if (other(was, now) < 0.03) return; was = now; } };
    // It comes round to where there is more room, some time after she has stopped: until it has.
    const moved = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    const atRest = async () => { let was = s.cameraAt(); let since = performance.now(); for (let k = 0; k < 60 && performance.now() - since < 700; k += 1) { await window.pictures(1); const now = s.cameraAt(); if (moved(was, now) > 0.01) { was = now; since = performance.now(); } } return s.cameraAt(); };
    // Grown people: a child is seen over, and stays. And whoever stands there now: on a slow machine this takes minutes, and those of the beginning have gone home.
    const here = s.farmerAt(); const next = (tried) => s.khoniPeople().who.filter((q) => q.speed < 0.05 && q.height > 0.85 && !tried.has(q.id)).sort((a, b) => Math.hypot(a.x - here.x, a.z - here.z) - Math.hypot(b.x - here.x, b.z - here.z))[0];
    const no = {}; const not = (why) => { no[why] = (no[why] ?? 0) + 1; }; // and why not the others
    const began = performance.now(); const late = () => performance.now() - began > 120_000;
    for (const back of [2.6, 0.9]) for (let p, tried = new Set(); (p = next(tried)); tried.add(p.id)) {
      const got = out.filter((o) => o.back === back).length; if (got >= some || (got && late())) break;
      for (let yaw = 0.2; yaw < 6.2; yaw += 0.7) {
        const stays = who(p.id); if (!stays || Math.hypot(stays.x - p.x, stays.z - p.z) > 0.2) { not('left'); break; }
        const at = [p.x + Math.sin(yaw) * back, p.z + Math.cos(yaw) * back]; if (!s.putHerAt(...at, yaw)) continue;
        s.inTheirWay(true); s.khoniStandBehind(...at, yaw); if (s.khoniView().clear < 0.99) { not('wall'); continue; }
        /* Nobody is drawn but the one it is about: of three who stand and talk one may be with
           her and another before the lens, and whoever stands beyond her has no reason to go. */
        s.onlyThem(p.id); const eye = await atRest();
        /* As much of the picture as they take up, reckoned first: a picture may take a second. It was
           the middle of it, whoever they were, and a small grandmother is under that. */
        const [feet, head] = [0.05, 1.7 * p.height].map((y) => s.onScreen(p.x, y, p.z)); const [W, H] = [canvas.clientWidth, canvas.clientHeight]; const half = 0.2 * feet.metre;
        const [x0, x1, y0, y1] = [Math.max(0, feet.x - half) / W, Math.min(W, feet.x + half) / W, Math.max(0, head.y) / H, Math.min(H, feet.y) / H];
        if (!feet.ahead || !head.ahead || x1 - x0 < 0.12 || y1 - y0 < 0.12) { not('small'); continue; }
        bit = [Math.round(x0 * w), Math.round(y0 * h), Math.round((x1 - x0) * w), Math.round((y1 - y0) * h)];
        /* Each beside one of nobody that is taken straight after it, since the lens is
           never quite still. Whoever says something to her does not step aside. */
        await still(); const inWay = await dots(); s.onlyThem(-1); const nobody = await dots(); const moves = other(nobody, await dots()); s.onlyThem(p.id); s.inTheirWay(false);
        const would = other(inWay, nobody); if (would < 0.12 || moves > would * 0.3) { not(would < 0.12 ? 'unseen' : 'restless'); continue; } // they are indoors, or sit; or something else went by
        const now = await settled(p.id); if (!now || now.says || Math.hypot(now.x - p.x, now.z - p.z) > 0.2) { not('gone'); continue; }
        const left = await dots(); s.onlyThem(-1); const does = other(left, await dots());
        const after = who(p.id); if (!after || after.says || after.here !== now.here) { not('changed'); continue; }
        if (moved(eye, s.cameraAt()) > 0.1) { not('lens'); continue; } // from somewhere else it is another picture
        // With a wall behind it, it may have come up against the back of the one who is with her: then they do step aside.
        if (back < 1 && Math.hypot(eye.x - after.x, eye.z - after.z) < 2.15) { not('close'); continue; }
        out.push({ back, here: now.here, would, does, moves }); break;
      }
      s.onlyThem(null);
    }
    return { out, no, took: Math.round((performance.now() - began) / 1000) };
  }, some);
  const [far, near] = [2.6, 0.9].map((b) => seen.filter((o) => o.back === b)); const said = JSON.stringify([seen, no, took]);
  expect(far.length, said).toBeGreaterThan(0); expect(near.length, said).toBeGreaterThan(0);
  expect(far.map((o) => o.here), said).toEqual(far.map(() => 0)); expect(near.map((o) => o.here), said).toEqual(near.map(() => 1));
  // And that is what is to be seen. The best of them: a car may go by from one picture to the next, and leaves move.
  expect(Math.min(...far.map((o) => o.does / o.would)), said).toBeLessThan(0.6); expect(Math.max(...near.map((o) => o.does / o.would)), said).toBeGreaterThan(0.65);
});

test('how smoothly it moves is for whoever is holding it to say, at once, and it is remembered', async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window); let was = null; let at = performance.now();
    window.requestAnimationFrame = (then) => real((t) => { if (t !== was) { was = t; at += 1000 / 60; } then(at); });
  });
  await load(page, {}, { dots: 1 });
  const how = () => page.evaluate(() => { const h = window.Farm3DScene.howFast(); return { often: Math.round(h.often), most: Math.round(h.most), dots: h.dots[0] * h.dots[1] }; });
  /* What is asked for, from the times between them: long enough for the old ones to be forgotten. */
  const rate = async () => { await page.evaluate(async () => { const s = window.Farm3DScene; for (let k = 0; k < 12; k += 1) await window.pictures(10); return s; }); return page.evaluate(() => window.Farm3DScene.lastGaps(12)); };
  const even = await how(); expect(even.most).toBe(30);
  await page.evaluate(() => setActiveTab('market', { settings: true })); await expect(page.locator('#oftenChoice [aria-pressed="true"]')).toHaveAttribute('data-often', 'even');
  await page.click('[data-often="smooth"]'); expect((await how()).most).toBe(60); expect((await how()).dots).toBe(even.dots); expect(Math.max(...await rate())).toBeLessThan(18);
  await page.click('[data-often="sparing"]'); const less = await how(); expect(less.most).toBe(20); expect(less.dots / even.dots).toBeLessThan(0.6); expect(less.dots / even.dots).toBeGreaterThan(0.45);
  const some = await rate(); expect(Math.min(...some)).toBeGreaterThan(45); expect(Math.max(...some)).toBeLessThan(55);
  await page.waitForTimeout(21_000); const idle = await rate(); expect(Math.min(...idle)).toBeGreaterThan(95); // nobody is doing anything
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerdown'))); expect(Math.max(...await rate())).toBeLessThan(55);
  await page.reload(); await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 }); const again = await how(); expect(again.most).toBe(20); expect(again.dots).toBe(less.dots);
  await page.evaluate(() => setActiveTab('market', { settings: true })); await page.click('[data-often="even"]'); expect((await how()).dots).toBe(even.dots); expect((await how()).most).toBe(30);
});

test('that the battery is nearly out is said once, and only if it is not being sparing already', async ({ page }) => {
  await page.addInitScript(() => { const b = new EventTarget(); Object.assign(b, { charging: false, level: 0.5 }); window.battery = b; navigator.getBattery = async () => b; });
  await load(page); const said = () => page.evaluate(() => window.told.filter((t) => /battery/i.test(t)).length);
  await page.evaluate(() => { window.told = []; const t = document.getElementById('toast'); new MutationObserver(() => window.told.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true }); });
  const goes = (level, charging = false) => page.evaluate(([level, charging]) => { Object.assign(window.battery, { level, charging }); window.battery.dispatchEvent(new Event('levelchange')); }, [level, charging]);
  await goes(0.4); await goes(0.15, true); expect(await said()).toBe(0);
  await page.evaluate(() => setHowOften('sparing')); await goes(0.15); expect(await said()).toBe(0);
  await page.evaluate(() => setHowOften('even')); await goes(0.14); await goes(0.13); await goes(0.12); await expect.poll(said).toBe(1);
});

test('two who say hello at once do not say it over each other, and one further along is heard as well', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const [{ buildSpeech }, THREE] = [await import('./speech.js'), await import('three')];
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;inset:0;width:390px;height:780px'; document.body.append(host);
    const speech = buildSpeech({ host }); const camera = new THREE.PerspectiveCamera(50, 390 / 780, 0.1, 100); camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const at = (x, y) => () => ({ x, y, z: -8 }); const say = (en, x, y, now) => speech.pass({ ka: 'გამარჯობა!', en, at: at(x, y), now });
    const up = () => [...host.querySelectorAll('.speech-passing')].filter((b) => !b.hidden && b.style.visibility !== 'hidden').map((b) => b.lastChild.textContent).sort();
    say('first', 0, 0, 0); say('beside it', 0.3, 0.1, 50); say('further along', 0, 2.4, 60); speech.draw(camera, 100, { x: 0, z: 0 }); const both = up();
    speech.draw(camera, 1200, { x: 0, z: 0 }); const still = up(); speech.draw(camera, 1905, { x: 0, z: 0 }); const last = up(); speech.draw(camera, 3000, { x: 0, z: 0 });
    return { both, still, last, end: up() };
  });
  expect(got).toEqual({ both: ['first', 'further along'], still: ['first', 'further along'], last: ['further along'], end: [] });
});
