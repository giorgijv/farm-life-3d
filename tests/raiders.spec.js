/* What comes for the crops and the animals (raiders.js), and the hurricane
   (gale.js): in the garden, and not on the glass in front of it. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block' });
const SAVE_KEY = 'farmLife3dSave_v1';
const long = Date.now() + 9e8;
const field = (n) => Array.from({ length: 16 }, (_, i) => (i < n ? { crop: 'wheat', plantedAt: Date.now() / 1000 - 9e5, spoilsAt: null } : { crop: null, plantedAt: null }));
const sheep = [{ id: 7, state: 'hungry', feedAt: null }, { id: 8, state: 'hungry', feedAt: null }];
const on = (id) => [{ id, state: 'producing', feedAt: Date.now() }];
const home = () => ({
  coins: 100, day: 2, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, unlockedPlots: 16, plots: field(0), pasture: true, cows: [], chickens: [], sheep: [], dogs: [], cats: [], nextAnimalId: 99,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 }, stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 }, muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: long, lastSeenAt: Date.now(),
  nextWolfRaidAt: long, nextPestRaidAt: long,
});
async function load(page, more = {}, address = '/') {
  await page.setViewportSize({ width: 360, height: 420 });
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, { ...home(), ...more }]);
  await page.route('**/people/*', (r) => r.abort());
  await page.goto(address);
  await page.waitForFunction(() => window.Farm3DScene?.mayBeRaided(), null, { timeout: 150_000 }); // they are the last thing to come: a minute and more, with the better picture on a slow machine
  await page.evaluate(() => {
    window.Farm3DScene.giveWay(5);
    /* Nothing is left to the dice, and nothing to how fast this machine draws. */
    window.raid = (what, luck = 0.999) => { const dice = Math.random; Math.random = () => luck; try { state[what === 'wolf' ? 'nextWolfRaidAt' : 'nextPestRaidAt'] = Date.now(); updateRaids(); } finally { Math.random = dice; } return window.Farm3DScene.raidState(); };
    window.put = (x, z) => { const s = window.Farm3DScene; return s.putHerAt(...s.yardPoint(x, z)); };
  });
}
const cutOuts = (page) => page.locator('#fxLayer .raid-actor, #stormLayer .debris');

test('crows come down to the bed itself, and what they ate is there until they have', async ({ page }) => {
  await load(page, { plots: field(1) });
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene; window.put(12.8, 17); const bed = s.plotAt(0); const o = { bed, first: window.raid('crow'), planted: state.plots[0].crop };
    o.down = s.raidAhead(5.6); o.second = window.raid('crow'); o.standing = s.raidState().crows.length;
    o.gone = s.raidAhead(6); o.after = s.raidAhead(14); return o;
  });
  expect(got.planted).toBeNull(); // the books are settled before a feather is seen
  expect(got.first).toMatchObject({ kind: 'crow', defended: false });
  for (const c of got.first.crows) { expect(c.y).toBeGreaterThan(6); expect(Math.hypot(c.x - got.bed.x, c.z - got.bed.z)).toBeGreaterThan(18); } // over the roofs
  expect(got.down.crows.length).toBeGreaterThan(4);
  for (const c of got.down.crows) { expect(c.mode).toBe('on'); expect(c.y).toBeLessThan(0.4); expect(c.y).toBeGreaterThan(0.04); expect(c.put).toBeGreaterThan(0.8); expect(Math.hypot(c.x - got.bed.x, c.z - got.bed.z)).toBeLessThan(1.5); }
  expect(got.standing).toBe(got.down.crows.length); // one lot at a time
  for (const c of got.gone.crows) { expect(c.mode).toBe('go'); expect(c.y).toBeGreaterThan(1); }
  expect(got.gone.eaten).toBe(true);
  expect(got.after).toBeNull();
  await expect(cutOuts(page)).toHaveCount(0);
});

test('the wheat is drawn while they are at it, and not once they have gone', async ({ page }) => {
  await load(page, { plots: field(1) });
  const stage = () => page.evaluate(() => window.Farm3DScene.cropStageAt(0));
  await expect.poll(stage, { timeout: 30_000 }).not.toBeNull();
  await page.evaluate(() => { window.put(12.8, 17); window.raid('crow'); window.Farm3DScene.raidAhead(4.6); });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await page.evaluate(() => [state.plots[0].crop, window.Farm3DScene.raidState()?.eaten])).toEqual([null, false]);
  expect(await stage()).not.toBeNull();
  await page.evaluate(() => window.Farm3DScene.raidAhead(9));
  await expect.poll(stage, { timeout: 30_000 }).toBeNull();
});

test('they are off as soon as she comes near', async ({ page }) => {
  await load(page, { plots: field(1) });
  const got = await page.evaluate(() => {
    const s = window.Farm3DScene; window.put(12.8, 17); window.raid('crow'); s.raidAhead(5.4); const before = s.raidState().crows.map((c) => c.mode);
    const bed = s.plotAt(0); window.put(bed.x, bed.z + 0.75); return { before, after: s.raidAhead(0.6).crows.map((c) => c.mode) };
  });
  expect(new Set(got.before)).toEqual(new Set(['on']));
  expect(new Set(got.after)).toEqual(new Set(['go']));
});

for (const [kind, key] of [['cow', 'cows'], ['sheep', 'sheep'], ['pig', 'pigs'], ['chicken', 'chickens']]) {
  test(`a wolf comes over the back fence, and the ${kind} is off and out of the gate before it`, async ({ page }) => {
    await load(page, { [key]: sheep });
    const got = await page.evaluate((key) => {
      const s = window.Farm3DScene; window.put(12.8, 17); const first = window.raid('wolf'); const steps = []; const into = new Set();
      const o = s.planAt(0, 0); const plan = (b) => ({ ...b, x: b.x - o.x, z: b.z - o.z });
      for (let i = 0; i < 700; i += 1) {
        const r = s.raidAhead(0.05); if (!r) break; steps.push({ part: r.part, beasts: r.beasts.map(plan) });
        for (const b of r.beasts) { const hit = b.y < 0.45 && s.khoniHit(...s.yardPoint(b.x, b.z), 0.1); if (hit && hit.id !== 'gate') into.add(`${b.kind} into ${hit.id} at ${(b.x - o.x).toFixed(1)}, ${(b.z - o.z).toFixed(1)}`); }
      }
      const { lot, gate } = s.nino7(); const [c, k] = [Math.cos(lot.yaw), Math.sin(lot.yaw)]; const g = [gate.x - lot.x, gate.z - lot.z];
      return { left: state[key].length, first: first.beasts.map(plan), steps, into: [...into], over: s.raidState(), d: lot.d / 2, gate: g[0] * c - g[1] * k, way: plan(s.waysIn()[{ cows: 'cow', chickens: 'chicken', pigs: 'pig' }[key] ?? key]), long: plan({ x: s.longHouse().inside.minX, z: 0 }).x };
    }, key);
    expect(got.left).toBe(1); expect(got.over).toBeNull(); expect(got.steps.length).toBeLessThan(500);
    expect(got.first[0]).toMatchObject({ kind: 'wolf' }); expect(got.first[0].z).toBeLessThan(-got.d - 3); // out in the field
    const wolf = got.steps.map((s) => s.beasts.find((b) => b.kind === 'wolf')); const prey = got.steps.filter((s) => s.part === 'after').map((s) => s.beasts.find((b) => b.kind === kind));
    const atFence = wolf.filter((w) => Math.abs(w.z + got.d) < 0.12); expect(atFence.length).toBeGreaterThan(0); for (const w of atFence) expect(w.y).toBeGreaterThan(0.55);
    // To the open side of the long house, or no further than the fold.
    if (kind === 'sheep') expect(Math.max(...got.steps.filter((s) => s.part === 'comes').map((s) => s.beasts[0].z))).toBeLessThan(-8);
    else expect(wolf.some((w) => Math.hypot(w.x - got.long, w.z - got.way.z) < 3.4 && w.y < 0.3)).toBe(true);
    // It is never caught: no nearer than a length, all the way out of the gate.
    const chase = got.steps.filter((s) => s.part === 'after').map((s) => Math.hypot(s.beasts[0].x - s.beasts[1].x, s.beasts[0].z - s.beasts[1].z));
    expect(chase.length).toBeGreaterThan(40); expect(Math.min(...chase)).toBeGreaterThan(1.2);
    expect(prey.at(-1).z).toBeGreaterThan(got.d + 3);
    expect(prey.some((p) => Math.abs(p.x - got.gate) < 0.6 && Math.abs(p.z - 12.1) < 0.5)).toBe(true); // by the gate, and not over the wall
    // The wolf does not go in after it, to come out again by the way it went: it takes up the run from where the door is.
    if (kind !== 'sheep') expect(Math.max(...got.steps.filter((s) => s.part === 'after').map((s) => s.beasts.find((b) => b.kind === 'wolf').x))).toBeLessThan(got.long + 0.1);
    // And neither of them goes through anything on the way.
    expect(got.into).toEqual([]);
    await expect(cutOuts(page)).toHaveCount(0);
  });
}

test('a dog runs out at the wolf and a cat at the crows, and they go home after', async ({ page }) => {
  test.slow();
  await page.addInitScript(() => {
    Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.3 });
    const g = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function named(q) { return q === 37446 ? 'Apple GPU' : g.call(this, q); };
    const P = WebGL2RenderingContext.prototype; const [source, attach, link] = [P.shaderSource, P.attachShader, P.linkProgram]; const text = new Map(); const parts = new Map(); window.made = [];
    P.shaderSource = function kept(s, t) { text.set(s, t); return source.call(this, s, t); };
    P.attachShader = function kept(p, s) { parts.set(p, (parts.get(p) ?? '') + text.get(s)); return attach.call(this, p, s); };
    P.linkProgram = function kept(p) { window.made.push(/#define SHADER_NAME (\S.*)/.exec(parts.get(p))?.[1] ?? ''); return link.call(this, p); };
  });
  await load(page, { plots: field(3), sheep, dogs: on(21), cats: on(22) }, '/?graphics=medium');
  expect(await page.evaluate(() => window.Farm3DScene.herded())).toBe(true);
  await page.evaluate(() => window.Farm3DScene.peopled());
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; window.put(12.8, 17); const o = {};
    /* What draws a crow, a wolf and a storm is ready before there is one: nobody waits for it.
       Theirs, by name. The shadow of the first car that goes by outside is made when it does, and that may be at any time. */
    const theirs = (from) => [...new Set(window.made.slice(from).filter((n) => /^(crows|beasts|gale)/.test(n)))].sort();
    const drawn = async () => { const to = s.drawn() + 3; while (s.drawn() < to) await new Promise((r) => requestAnimationFrame(r)); }; // pictures: a frame of the browser's may be without one
    await drawn(); const ready = window.made.length; o.ready = theirs(0);
    window.raid('crow', 0); s.raidAhead(4); await drawn(); s.raidAhead(40); window.raid('wolf', 0); s.raidAhead(3); await drawn(); s.raidAhead(40); s.storm(4); s.galeAhead(1.5); await drawn(); s.galeAhead(5);
    o.late = theirs(ready);
    for (const [what, kind] of [['wolf', 'dog'], ['crow', 'cat']]) {
      const place = () => { const { x, z, home } = s.penAnimals()[kind][0]; return { x, z, home }; };
      const from = place(); window.raid(what, 0); let [out, near, t] = [0, 99, 0]; let raided = null;
      for (; s.raidState() && t < 40; t += 0.05) { const r = s.raidAhead(0.05); raided ??= r && { defended: r.defended }; const p = place(); out = Math.max(out, Math.hypot(p.x - from.x, p.z - from.z)); for (const b of r ? [...r.beasts, ...r.crows.filter((c) => c.mode !== 'come')] : []) near = Math.min(near, Math.hypot(b.x - p.x, b.z - p.z)); }
      s.raidAhead(28); o[kind] = { raided, from, out, near, t, after: place() }; // the dog has the length of the drive to walk
    }
    return { ...o, sheep: state.sheep.length, wheat: state.plots.filter((p) => p.crop).length };
  });
  expect(got.ready).toEqual(['beasts', 'beasts-shade', 'crows', 'crows-shade', 'gale']); expect(got.late).toEqual([]);
  expect(got.sheep).toBe(2); expect(got.wheat).toBe(3);
  for (const kind of ['dog', 'cat']) {
    const g = got[kind]; expect(g.raided, kind).toEqual({ defended: true });
    expect(g.from.home, kind).toBe(true); expect(g.out, kind).toBeGreaterThan(kind === 'dog' ? 12 : 3); // off its own ground
    expect(g.near, kind).toBeLessThan(3.4); expect(g.t, kind).toBeLessThan(30);
    expect(g.after.home, kind).toBe(true); // and back on it
  }
  await expect(cutOuts(page)).toHaveCount(0);
});

test('nothing is shown where there is nobody to see it, or by whoever asked for stillness', async ({ page, browser }) => {
  await load(page, { plots: field(2) });
  const away = await page.evaluate(() => { const s = window.Farm3DScene; const [x, z] = s.yardPoint(2, 70); let i = 0; while (!s.putHerAt(x + i, z) && i < 20) i += 0.5; return { raid: window.raid('crow'), left: state.plots.filter((p) => p.crop).length }; });
  expect(away).toEqual({ raid: null, left: 1 });
  await expect(cutOuts(page)).toHaveCount(0);
  const context = await browser.newContext({ reducedMotion: 'reduce', serviceWorkers: 'block' }); const quiet = await context.newPage();
  await load(quiet, { plots: field(2) });
  expect(await quiet.evaluate(() => { window.put(12.8, 17); return { raid: window.raid('crow'), storm: window.Farm3DScene.storm(), left: state.plots.filter((p) => p.crop).length }; })).toEqual({ raid: null, storm: false, left: 1 });
  await expect(quiet.locator('#toast')).toContainText('Crows ate');
  await context.close();
});

test('a hurricane is in the air round her, and the sky does not clear until it has gone over', async ({ page }) => {
  await load(page);
  const cover = () => page.evaluate(() => window.Farm3DScene.sky().cover);
  const before = await cover(); const calm = await page.evaluate(() => window.Farm3DScene.wind().strength);
  // All in one breath: where a picture takes a second it is over before anybody has gone and looked.
  const mid = await page.evaluate(() => {
    View.hurricane();
    const layer = document.getElementById('stormLayer');
    const seen = { shown: getComputedStyle(layer).display !== 'none', cut: document.querySelectorAll('#fxLayer .raid-actor, #stormLayer .debris').length };
    return { ...seen, ...window.Farm3DScene.galeAhead(2.5) };
  });
  expect(mid).toMatchObject({ shown: true, cut: 0 });
  expect(mid.blowing).toBe(true); expect(mid.strength).toBeGreaterThan(0.9); expect(mid.near).toBeGreaterThan(200);
  // The forecast is already of the next one, a fortnight off.
  await expect.poll(cover, { timeout: 30_000 }).toBeGreaterThan(before + 0.1);
  expect(await page.evaluate(() => window.Farm3DScene.wind().strength)).toBeGreaterThan(calm * 2);
  expect(await page.evaluate(() => window.Farm3DScene.galeAhead(12))).toMatchObject({ blowing: false, strength: 0 });
  // At another tab there is only the page to say so.
  await page.getByRole('button', { name: /Market/ }).click(); await page.evaluate(() => View.hurricane());
  await expect(page.locator('#stormLayer .debris').first()).toBeAttached();
});
