/* The animals of graphics step six (beasts.js, paces.js, pens.js, beasts/). What
   can be asked of the file, of the sums and of what they do all day is asked on an
   empty page; one page has the game in it, as small as it goes. */
const { test, expect } = require('@playwright/test');

test.use({ serviceWorkers: 'block' });
const SAVE_KEY = 'farmLife3dSave_v1';
const now = Date.now();
const some = (n, id, hungry = []) => Array.from({ length: n }, (_, i) => ({ id: id + i, state: hungry.includes(i) ? 'hungry' : 'producing', feedAt: now }));
const save = {
  day: 3, hour: 11, coins: 500, unlockedPlots: 16, plots: [], pasture: true, nextAnimalId: 99,
  cows: some(2, 1, [1]), chickens: some(4, 20), sheep: some(2, 40), dogs: some(1, 60), cats: some(1, 70), pigs: some(1, 80), wolves: [], thieves: [],
  inventory: { wheat: 30, greens: 0, corn: 30, cucumber: 0, carrot: 5, tomato: 10, pumpkin: 5, aubergine: 0, milk: 0, egg: 0, wool: 0 },
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: now + 9e8, lastSeenAt: now,
};
/** Everybody on that farm. */
const ALL = ['cows', 'chickens', 'sheep', 'dogs', 'cats', 'pigs'].reduce((n, k) => n + save[k].length, 0);
async function load(page, address) {
  await page.setViewportSize({ width: 360, height: 420 });
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, { ...save, lastSeenAt: Date.now() }]);
  await page.route('**/people/*', (r) => r.abort()); // people.spec.js is about them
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
    window.B = await import('/beasts.js');
    window.P = await import('/paces.js');
    window.stock = await window.B.fetchBeasts();
    /* The lowest any of it is, and its trunk, stood as `b`. */
    window.lowest = (kind, b) => {
      const f = window.stock.figures.get(kind); const { position, bone, pull, kind: what } = f.geo.attributes; const { reach, middle } = window.stock;
      const rows = window.P.bearBeast(f, { ...window.B.atGrass(kind), ...b }, new Float32Array(window.P.BONES * 12)); let [all, trunk] = [9, 9];
      for (let i = 0; i < position.count; i += 1) {
        const p = [position.getX(i) * reach, position.getY(i) * reach + middle, position.getZ(i) * reach]; let [y, w] = [0, 0];
        for (let k = 0; k < 4; k += 1) { const by = pull.getComponent(i, k); if (!by) continue; const o = bone.getComponent(i, k) * 12 + 4; y += by * (rows[o] * p[0] + rows[o + 1] * p[1] + rows[o + 2] * p[2] + rows[o + 3]); w += by; }
        y /= w; if (what.getX(i) !== 5) all = Math.min(all, y); // but for what a cow lies on
        if (what.getX(i) === 0 && bone.getX(i) < (f.hen ? 1 : 3) && pull.getX(i) > 0.8) trunk = Math.min(trunk, y);
      }
      return { all, trunk };
    };
  });
}

test('all six are whole, stand on their feet, and are made of less far off', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => [...window.stock.figures.values()].map((f) => {
    const { bone, pull, kind } = f.geo.attributes; const index = f.geo.index.array;
    const o = { name: f.name, parts: f.parts.map(([, n]) => n / 3), astray: 0, untied: 0, unboned: 0, sorts: new Set(), ...window.lowest(f.name, { still: true }) };
    for (const i of index) if (i >= bone.count) o.astray += 1;
    for (let i = 0; i < bone.count; i += 1) { if (Math.abs(pull.getX(i) + pull.getY(i) + pull.getZ(i) + pull.getW(i) - 1) > 0.02) o.untied += 1; if (bone.getX(i) >= f.joints.length) o.unboned += 1; o.sorts.add(kind.getX(i)); }
    return { ...o, sorts: [...o.sorts].sort((a, b) => a - b), eyes: f.eyes.length };
  }));
  expect(got.map((f) => f.name).sort()).toEqual(['cat', 'cow', 'dog', 'hen', 'pig', 'sheep']);
  for (const f of got) {
    expect(f, f.name).toMatchObject({ astray: 0, untied: 0, unboned: 0, eyes: 2 });
    expect(f.sorts, f.name).toContain(1); // eyes, and something for a nose or a beak
    expect(Math.abs(f.all), f.name).toBeLessThan(0.012);
    expect(f.parts, f.name).toHaveLength(3);
    expect(f.parts[0], f.name).toBeLessThan(9600);
    expect(f.parts[1], f.name).toBeLessThan(f.parts[0] * 0.5);
    expect(f.parts[2], f.name).toBeLessThan(f.parts[1] * 0.45);
  }
  const has = Object.fromEntries(got.map((f) => [f.name, f.sorts]));
  expect(has.cow).toEqual(expect.arrayContaining([3, 4, 5, 6])); // horns, hooves, an udder and the end of a tail
  expect(has.dog).toContain(8); // the tag in its ear
  // From its eye to the end of its nose, which was as long as an anteater's; and an ear is as broad seen from the side as from before.
  const dog = await page.evaluate(() => { const f = window.stock.figures.get('dog'); const { position, bone, pull, kind } = f.geo.attributes; const { reach } = window.stock; let nose = -9; const ear = [[9, -9], [9, -9]];
    for (let i = 0; i < position.count; i += 1) { const [x, z] = [position.getX(i) * reach, position.getZ(i) * reach]; if (kind.getX(i) === 7) nose = Math.max(nose, z); if (!kind.getX(i) && bone.getX(i) === 26 && pull.getX(i) > 0.8) [x, z].forEach((v, k) => { ear[k] = [Math.min(ear[k][0], v), Math.max(ear[k][1], v)]; }); }
    return { muzzle: nose - f.eyes[0][0][2], ear: ear.map(([a, b]) => b - a) }; });
  expect(dog.muzzle).toBeGreaterThan(0.08); expect(dog.muzzle).toBeLessThan(0.125); for (const broad of dog.ear) expect(broad).toBeGreaterThan(0.045);
  expect(has.pig).toEqual(expect.arrayContaining([4, 7])); // trotters, and a snout
  expect(has.hen).toEqual(expect.arrayContaining([9, 10, 11, 12]));
});

test('a foot that is down stays where it was put, at a walk and at a trot', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => {
    const out = []; const { bearBeast, feetOf, placeOf, strideOf, BONES } = window.P;
    const speeds = { cow: [0.3, 0.6, 1], sheep: [0.4, 0.9, 2.2], dog: [0.6, 1.4, 3.4], cat: [0.4, 0.8, 1.9], hen: [0.2, 0.42, 1.2], pig: [0.35, 0.8, 1.9] };
    for (const f of window.stock.figures.values()) for (const speed of speeds[f.name]) {
      const rows = new Float32Array(BONES * 12); const feet = feetOf(f); const b = { ...window.B.atGrass(f.name), stride: 1, speed }; const dt = 1 / 240; const n = Math.round(strideOf(f, speed) / speed / dt);
      let was = null; let [slid, down, worst, low, air, nought] = [0, 0, 0, 9, 0, 0];
      for (let i = 0; i <= n; i += 1) {
        b.phase = (i / n) % 1; b.t += dt; b.z += speed * dt; bearBeast(f, b, rows);
        if (rows.some((v) => !Number.isFinite(v))) nought += 1;
        const at = feet.map(([bone, p]) => placeOf(rows, 0, bone, p)); const on = at.map((p) => p[1] < (f.hen ? 0.0052 : 1e-5)); low = Math.min(low, ...at.map((p) => p[1])); if (!on.some(Boolean)) air += 1;
        if (was) at.forEach((p, k) => { if (on[k] && was.on[k]) { const by = Math.hypot(p[0] - was.at[k][0], p[2] - was.at[k][2]); slid += by; down += dt; worst = Math.max(worst, by / dt); } });
        was = { at, on };
      }
      out.push({ who: `${f.name} at ${speed}`, speed, down: down / (n * dt * feet.length), first: speed === speeds[f.name][0], slid: slid / down, worst, low, air: air / n, nought });
    }
    return out;
  });
  expect(got).toHaveLength(18);
  for (const g of got) {
    expect(g.nought, g.who).toBe(0);
    expect(g.low, g.who).toBeGreaterThan(-0.004);
    expect(g.down, g.who).toBeGreaterThan(g.first ? 0.5 : 0.3); // a leg stretched too far does not slide: it does not get there
    expect(g.slid, g.who).toBeLessThan(Math.max(0.03, g.speed * 0.06));
    expect(g.worst, g.who).toBeLessThan(Math.max(0.1, g.speed * 0.16));
    if (g.first) expect(g.air, g.who).toBe(0); // at a walk there is always one down
  }
});

test('they reach the grass, lie down on the ground and not in it, and a dog can sit', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => Object.fromEntries([...window.stock.figures.values()].map((f) => {
    const rows = new Float32Array(window.P.BONES * 12); const mouth = f.hen ? [3, [0, 0.366, 0.165]] : [5, f.way.mouth];
    const at = (nod) => { window.P.bearBeast(f, { ...window.B.atGrass(f.name), nod, still: true }, rows); return window.P.placeOf(rows, 0, ...mouth)[1]; };
    const half = window.P.nodTo(f, f.high * 0.5);
    return [f.name, { up: at(0), down: at(1), half: at(half) / f.high, stood: window.lowest(f.name, { still: true }), lies: window.lowest(f.name, { lie: 1, still: true }), sits: f.way?.sit ? window.lowest(f.name, { sit: 1, still: true }) : null, high: f.high }];
  })));
  for (const [kind, g] of Object.entries(got)) {
    expect(g.up, kind).toBeGreaterThan(g.high * 0.8);
    expect(g.down, kind).toBeLessThan(0.075);
    expect(g.down, kind).toBeGreaterThan(-0.01);
    if (kind !== 'hen') expect(g.half, kind).toBeCloseTo(0.5, 1); // and as far as anybody likes in between
    expect(g.lies.all, kind).toBeGreaterThan(-0.02);
    expect(g.lies.trunk, kind).toBeLessThan(0.03);
    expect(g.lies.trunk, kind).toBeLessThan(g.stood.trunk * 0.25);
  }
  for (const kind of ['dog', 'cat']) { expect(got[kind].sits.all, kind).toBeGreaterThan(-0.01); expect(got[kind].sits.trunk, kind).toBeLessThan(0.05); }
});

test('no two need look alike, and the same one always looks the same', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => Object.fromEntries(['cow', 'sheep', 'dog', 'cat', 'hen', 'pig'].map((kind) => {
    const all = Array.from({ length: 60 }, (_, i) => window.B.coat(kind, (i + 0.5) / 60, (i * 0.37) % 1));
    const again = JSON.stringify(window.B.coat(kind, 0.31, 0.77)) === JSON.stringify(window.B.coat(kind, 0.31, 0.77));
    return [kind, { sorts: new Set(all.map((c) => c.marks + c.inks[0].map((v) => Math.sign(v - c.inks[1][0])).join())).size, marks: new Set(all.map((c) => c.marks)).size, again, bright: Math.max(...all.flatMap((c) => c.inks.slice(0, 2).flat())) }];
  })));
  for (const [kind, g] of Object.entries(got)) { expect(g.again, kind).toBe(true); expect(g.marks, kind).toBeGreaterThanOrEqual(kind === 'sheep' ? 1 : 3); expect(g.sorts, kind).toBeGreaterThan(1); expect(g.bright, kind).toBeLessThan(0.95); }
});

/* The floors as plot.js has them, and a day on them at ten times the speed. */
test('each kind keeps to its bay and out of the others\' way, and a hungry one waits', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const { buildPens } = await import('/pens.js'); const { BAYS } = await import('/plot.js');
    const herd = { figure: (k) => window.stock.figures.get(k), begin() {}, add() {}, end() {} };
    const pens = buildPens(herd, { bays: BAYS, high: { cow: 0.54, sheep: 0.66, pig: 0.32 }, floor: () => 0.1 });
    const make = (n, id, hungry) => Array.from({ length: n }, (_, i) => ({ id: id + i, state: hungry === i ? 'hungry' : 'producing' }));
    const herds = { cow: make(6, 1, 3), sheep: make(5, 20, 2), pig: make(4, 30, 3), dog: make(1, 40), cat: make(2, 50, 1), chicken: make(6, 60, 4) };
    let night = false; const of = (kind) => ({ down: night && kind !== 'dog' && kind !== 'cat', held: false }); const her = { x: 0, z: 0 };
    const out = { out: [], close: [], moved: {}, went: {}, fast: 0, feeds: 0, grazes: 0, walks: 0, does: {} }; const at = {}; const path = {};
    for (let t = 0; t < 6000; t += 1) {
      pens.step(0.1, herds, of, her);
      for (const [kind, list] of Object.entries(pens.pens)) {
        const r = BAYS[kind];
        list.forEach((o, i) => {
          const { b } = o; const id = `${kind}${i}`;
          if (b.x < r.minX - 1e-6 || b.x > r.maxX + 1e-6 || b.z < r.minZ - 1e-6 || b.z > r.maxZ + 1e-6 || !Number.isFinite(b.x + b.z + b.yaw)) out.out.push(id);
          if (at[id]) { const by = Math.hypot(b.x - at[id][0], b.z - at[id][1]); path[id] = (path[id] ?? 0) + by; out.fast = Math.max(out.fast, by / 0.1); }
          at[id] = [b.x, b.z]; (out.does[kind] ??= new Set()).add(o.mode); if (o.mode === 'feed') out.feeds += 1; if (o.mode === 'graze') out.grazes += 1; if (o.mode === 'walk') out.walks += 1;
          if (t > 100) for (const q of list.slice(i + 1)) if (kind !== 'cow') out.close.push([kind, Math.hypot(q.b.x - b.x, q.b.z - b.z)]);
        });
      }
    }
    out.close = Object.fromEntries(['sheep', 'pig', 'cat', 'chicken'].map((k) => { const l = out.close.filter(([w]) => w === k).map(([, d]) => d).sort((a, b) => a - b); return [k, l[Math.floor(l.length / 200)]]; }));
    out.went = path; out.does = Object.fromEntries(Object.entries(out.does).map(([k, set]) => [k, [...set].sort()]));
    // Where the cows are: every one alongside the next, and the first of them at the manger.
    out.cows = pens.pens.cow.map(({ b }) => [b.x, b.z, b.yaw]);
    night = true; for (let t = 0; t < 200; t += 1) pens.step(0.1, herds, of, her);
    out.lying = Object.fromEntries(Object.entries(pens.pens).map(([k, l]) => [k, l.map(({ b }) => +(b.lie > 0.95))]));
    // And two of them: she can get beside either.
    herds.cow = make(2, 1); night = false; for (let t = 0; t < 400; t += 1) pens.step(0.1, herds, of, her);
    out.beside = [0, 1].map((i) => { const { stand } = pens.slot('cow', i); return Math.min(...pens.solids().map((o) => Math.hypot(o.x - stand.x, o.z - stand.z) - o.r)); });
    const { b: c0 } = pens.pens.cow[0]; const by = { x: c0.x - 0.85, z: c0.z - 0.4 }; const near = pens.slot('cow', 0, by); out.reach = Math.hypot(near.x - by.x, near.z - by.z);
    out.gone = pens.slot('cow', 5).x === pens.slot('cow', 1).x; out.none = pens.slot('sheep', 9) !== null;
    return out;
  });
  expect(got.out).toEqual([]);
  expect(got.fast).toBeLessThan(3);
  for (const [kind, least] of [['sheep', 0.42], ['pig', 0.4], ['cat', 0.16], ['chicken', 0.16]]) expect(got.close[kind], kind).toBeGreaterThan(least);
  // The ones that were not fed have not gone looking.
  for (const id of ['cow3', 'sheep2', 'pig3', 'cat1', 'chicken4']) expect(got.went[id], id).toBeLessThan(1.6);
  for (const id of ['sheep0', 'sheep1', 'pig0', 'pig1', 'dog0', 'cat0', 'chicken0', 'chicken1']) expect(got.went[id], id).toBeGreaterThan(8);
  expect(Math.min(got.feeds, got.grazes, got.walks)).toBeGreaterThan(500);
  // Each does what it can, which for a pig is not sitting: it eats at its trough, roots about and lies in the straw.
  expect(got.does.pig).toEqual(['feed', 'graze', 'lie', 'stand', 'walk']);
  expect(Object.keys(got.does).filter((k) => got.does[k].includes('sit')).sort()).toEqual(['cat', 'dog']);
  // At the manger, and with room for her between any two.
  for (const [i, a] of got.cows.entries()) { expect(Math.abs(Math.sin(a[2]) - 1)).toBeLessThan(0.02); for (const b of got.cows.slice(i + 1)) expect(Math.abs(a[0] - b[0]) > 1.9 || Math.abs(a[1] - b[1]) > 1.3).toBe(true); }
  expect(got.lying).toEqual({ cow: [1, 1, 1, 0, 1, 1], sheep: [1, 1, 0, 1, 1], pig: [1, 1, 1, 0], dog: [0], cat: [expect.any(Number), 1], chicken: [1, 1, 1, 1, 0, 1] });
  expect(Math.min(...got.beside)).toBeGreaterThan(0.12);
  expect(got.reach).toBeLessThan(0.5);
  expect([got.gone, got.none]).toEqual([true, true]);
});

test('they come when the town is up, she goes to one and feeds it, and they are there when the card has been away', async ({ page }) => {
  test.setTimeout(240_000);
  const said = [];
  page.on('console', (m) => { if (/error|warning/.test(m.type()) && /GL_INVALID|INVALID_OP|shader error|program/i.test(m.text()) && !/CONTEXT_LOST|context lost/i.test(m.text())) said.push(m.text().slice(0, 300)); });
  await load(page, '/?graphics=medium');
  expect(await page.evaluate(() => window.Farm3DScene.herded())).toBe(true);
  await page.evaluate(() => { window.pictures = (n) => new Promise((done) => { let i = 0; const next = () => { i += 1; if (i > n) done(); else requestAnimationFrame(next); }; next(); }); });
  await page.evaluate(() => window.pictures(3));
  const first = await page.evaluate(() => ({ herds: window.Farm3DScene.herds(), pens: window.Farm3DScene.penAnimals() }));
  expect(first.herds.home.beasts).toBe(ALL);
  expect(first.herds.old).toBe(0);
  expect(Object.values(first.pens).map((l) => l.length)).toEqual([2, 2, 1, 1, 1, 4]);
  expect(Object.values(first.pens).flat().every((a) => a.home)).toBe(true);
  expect(first.herds.home.triangles).toBeLessThan(70_000);

  // The second cow has had nothing to eat. She is sent to it, stands beside it, and it is fed.
  const fed = await page.evaluate(async () => {
    const s = window.Farm3DScene; const cow = () => window.Farm3DBridge.getState().cows.find((c) => c.id === 2);
    document.querySelector('button[data-tab="animals"]').click(); await window.pictures(1);
    document.querySelectorAll('#cowList .animal-btn')[1].click(); let near = 9;
    for (let i = 0; i < 900 && cow().state === 'hungry'; i += 1) { await window.pictures(1); const [at, it] = [s.yardAt(), s.penAnimals().cow[1]]; near = Math.hypot(at.x - it.x, at.z - it.z); }
    return { state: cow().state, near };
  });
  expect(fed.state).toBe('producing');
  expect(fed.near).toBeLessThan(1.4);
  expect(fed.near).toBeGreaterThan(0.45); // and not in it

  await page.evaluate(async () => {
    const canvas = document.getElementById('farmCanvas');
    const lose = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    const back = new Promise((r) => canvas.addEventListener('webglcontextrestored', r, { once: true }));
    lose.loseContext();
    await new Promise((r) => setTimeout(r, 200));
    lose.restoreContext();
    await back;
    await window.pictures(4);
  });
  expect((await page.evaluate(() => window.Farm3DScene.herds())).home.beasts).toBe(ALL);
  // In town as well: three cows and six dogs, wherever they have got to.
  const loose = await page.evaluate(async () => { const s = window.Farm3DScene; const cow = s.khoniStrays().find((b) => b.kind === 'cow'); s.putHerAt(cow.x + 2, cow.z + 2); await window.pictures(4); return { herds: s.herds(), strays: s.khoniStrays().length }; });
  expect(loose.strays).toBeGreaterThan(5);
  expect(loose.herds.town.beasts).toBeGreaterThan(0);
  expect(said).toEqual([]);
});

test('without the file the old ones stay, and a machine that cannot draw them never asks', async ({ page }) => {
  test.setTimeout(240_000);
  let asked = 0;
  await page.route('**/beasts/*', (r) => { asked += 1; return r.abort(); });
  await load(page, '/?graphics=medium');
  expect(await page.evaluate(() => window.Farm3DScene.herded())).toBe(false);
  expect(asked).toBeGreaterThan(0);
  // Which are not sent for until it is known that they are wanted.
  await expect.poll(() => page.evaluate(() => window.Farm3DScene.herds()), { timeout: 40_000 }).toEqual({ town: null, home: null, old: ALL });

  asked = 0;
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  expect(await page.evaluate(() => window.Farm3DScene.graphics().level)).toBe('simple');
  expect(await page.evaluate(() => window.Farm3DScene.herded())).toBe(false);
  expect(asked).toBe(0);
});
