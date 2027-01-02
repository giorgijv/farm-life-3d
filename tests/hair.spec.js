/* What hangs from a head, and how it swings (hair.js). Asked of the figures by
   themselves on an empty page, and then once in the game, of the doll that a machine
   without a graphics card has. */
const { test, expect } = require('@playwright/test');

test.use({ serviceWorkers: 'block' });
async function bare(page) {
  await page.route('**/bare.html', async (r) => {
    const index = await (await page.request.get('/index.html')).text();
    r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` });
  });
  await page.goto('/bare.html');
  await page.evaluate(async () => {
    const [B, H, L] = await Promise.all([import('/bodies.js'), import('/hair.js'), import('/legs.js')]); const stock = await B.fetchBodies({ size: 64 }); Object.assign(window, { B, H, L, stock });
    /* She goes about for so long as `does` says ({ t, speed, turn, act, crouch }), and each sixtieth of a
       second it is written down how far the end of her hair is from where it hung: to the side, up, and ahead. */
    window.goes = (does, { cut = 0, gender = 'female', secs = 6, dt = 1 / 60, most = 1 } = {}) => {
      const f = B.buildFigure(stock, B.asTheyAre(gender, { hair: { cut, colour: 0, beard: 0 } }), {}); const at = { x: 3, z: -2, yaw: 0.7 }; const out = [];
      for (let t = 0; t < secs; t += dt) {
        const now = [...does].reverse().find((d) => t >= d.t); at.yaw += (now.turn ?? 0) * dt; const gone = now.speed * dt; at.x += Math.sin(at.yaw) * gone; at.z += Math.cos(at.yaw) * gone;
        f.play(Math.min(dt, most), { does: now.act ?? 'idle', crouch: now.crouch ?? 0, speed: now.speed, gone, at: { ...at, since: dt }, goal: now.speed }); out.push([t, ...[11, 15, 19].map((i) => f.crowd.rows[240 + i])]);
      }
      f.crowd.undo(); return out;
    };
    window.span = (list, from, to, k) => { const v = list.filter(([t]) => t >= from && t < to).map((o) => o[k]); return [Math.min(...v), Math.max(...v)]; };
  });
}

test('what hangs is a ponytail, hair cut at the chin and long hair; a man’s does not, and nobody’s does above where it is tied', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    await window.stock.rest(); const out = {};
    for (const [name, f] of window.stock.figures) {
      const { position: p, kind } = f.geo.attributes; const head = f.J[4][1];
      out[name] = f.hangs.slice(1).map((one, i) => { let high = -9; let most = 0; let still = 0; for (let v = 0; v < kind.count; v += 1) { if (kind.getY(v) !== i + 1) continue; const free = kind.getZ(v); const y = p.array[v * 4 + 1] / 32767 * f.reach + f.middle - head; if (free) { high = Math.max(high, y); most = Math.max(most, free); } else still += 1; } return one ? [+one.lo.toFixed(2), +high.toFixed(2), most, still] : [most]; });
    }
    return out;
  });
  const her = got.her; expect(her[0][0]).toBeLessThan(-0.15); expect(her[1][0]).toBeGreaterThan(-0.14); expect(her[2][0]).toBeLessThan(-0.4);
  for (const [lo, high, most, still] of her) { expect(high).toBeLessThan(0.08); expect(lo).toBeLessThan(high); expect(most).toBe(255); expect(still).toBeGreaterThan(200); }
  expect(got.him).toEqual([[0], [0], [0]]); // all of his hair is on his head
  expect(Object.values(got).flat().filter((one) => one.length > 1).length).toBeGreaterThan(10); // and not only hers does
});

test('a ponytail goes from side to side as she walks, trails as she runs, and hangs still when she stands', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => {
    const [walk, run] = [1.4, 3.6].map((speed) => window.goes([{ t: 0, speed: 0 }, { t: 1, speed }, { t: 4, speed: 0 }], { secs: 9 })); const { span } = window;
    return { before: span(walk, 0.3, 1, 1), walk: [span(walk, 2, 4, 1), span(walk, 2, 4, 3)], run: [span(run, 2, 4, 1), span(run, 2, 4, 3), span(run, 2, 4, 2)], stops: span(walk, 4, 5, 1), after: [1, 2, 3].map((k) => span(walk, 8, 9, k)) };
  });
  // Standing she shifts from foot to foot, and that is all there is in it.
  for (const v of [...got.before, ...got.after.flat()]) expect(Math.abs(v)).toBeLessThan(0.03);
  const [[left, right], [back, on]] = got.walk; expect(left).toBeLessThan(-0.03); expect(right).toBeGreaterThan(0.03); expect(left).toBeGreaterThan(-0.12); expect(right).toBeLessThan(0.12); expect(back).toBeGreaterThan(-0.07); expect(on).toBeLessThan(0.016);
  // Running, all of it is behind her, and the end of it is higher than it was.
  const [[l, r], [far, near], [low]] = got.run; expect(l).toBeLessThan(-0.03); expect(r).toBeGreaterThan(0.03); expect(near).toBeLessThan(-0.02); expect(far).toBeLessThan(-0.07); expect(far).toBeGreaterThan(-0.2); expect(low).toBeGreaterThan(0);
  expect(Math.max(...got.stops.map(Math.abs))).toBeGreaterThan(0.02); // stopped, and it is still going
});

test('it flies out on a turn and up as she gets down, and never goes into her back', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => {
    const { span } = window; const out = [];
    for (const cut of [0, 1, 2]) {
      const turns = [1, -1].map((way) => { const one = window.goes([{ t: 0, speed: 1.4 }, { t: 2, speed: 1.4, turn: 3.4 * way }, { t: 2.9, speed: 1.4 }], { cut, secs: 4 }); return [span(one, 2.3, 2.9, 1), span(one, 0.2, 4, 3)[1]]; });
      const down = window.goes([{ t: 0, speed: 0 }, { t: 1, speed: 0, act: 'pick-up', crouch: 1 }], { cut, secs: 4 }); const wild = window.goes([{ t: 0, speed: 5 }, { t: 1, speed: 0, turn: 9 }, { t: 1.3, speed: 5, turn: -9 }, { t: 1.8, speed: 0 }], { cut, secs: 4 });
      out.push({ turns, up: span(down, 1, 1.6, 2)[1], settled: span(down, 3, 4, 3), wild: [span(wild, 0, 4, 1), span(wild, 0, 4, 3)], odd: wild.flat().filter((v) => !Number.isFinite(v)).length });
    }
    return out;
  });
  const near = [0.016, 0.015, 0.005]; const most = [0.215, 0.025, 0.175];
  got.forEach((one, cut) => {
    for (const [, on] of one.turns) expect(on, `cut ${cut}`).toBeLessThan(near[cut] + 0.004);
    expect(one.odd).toBe(0); expect(Math.max(...one.wild.flat().map(Math.abs))).toBeLessThan(most[cut] + 0.005);
    expect(one.settled[1]).toBeLessThan(near[cut] + 0.004);
  });
  for (const cut of [0, 2]) { const [[a], [b]] = got[cut].turns; expect(Math.min(...a)).toBeLessThan(-0.05); expect(Math.max(...b)).toBeGreaterThan(0.05); expect(got[cut].up).toBeGreaterThan(0.03); } // to the outside of it, either way
});

test('it is the same at twenty pictures a second as at sixty, and somebody put down elsewhere arrives with it hanging', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => {
    const does = [{ t: 0, speed: 0 }, { t: 0.5, speed: 1.4 }]; const { span, H } = window; const wide = [1 / 60, 1 / 20].map((dt) => { const [a, b] = span(window.goes(does, { dt, secs: 6 }), 3, 6, 1); return b - a; });
    // A picture that was long in coming moves her legs by less than that (scene.js), and her hair is not to think her three times as fast.
    const behind = [1, 1 / 30].map((most) => { const all = window.goes(does, { dt: 1 / 10, secs: 6, most }).filter(([t]) => t > 3); return all.reduce((a, o) => a + o[3], 0) / all.length; });
    const sway = H.buildSway(); const how = { quick: 6.6, slow: 2, blown: 0.3, near: 0.015, most: 0.21 }; const at = (x) => [[x, 1.7, 0], [x, 1.4, -0.03], [0, 0, -0.03], 0, 1];
    for (let i = 0; i < 40; i += 1) sway(how, ...at(i * 0.06), 1 / 60); const before = [...sway(how, ...at(2.4), 1 / 60)]; const there = [...sway(how, ...at(90), 1 / 60)];
    // With hardly two pictures in a second she is two metres on in the next of them, and has run there.
    const few = H.buildSway(); let ran = null; for (let i = 0; i < 8; i += 1) ran = [...few(how, ...at(i * 2.4), 0.6)];
    // And what a gust does to somebody who stands.
    H.air.x = 4; let blown = 0; for (let i = 0; i < 90; i += 1) blown = Math.max(blown, sway(how, ...at(90), 1 / 60)[0]); H.air.x = 0; for (let i = 0; i < 400; i += 1) sway(how, ...at(90), 1 / 60);
    return { wide, behind, before, there, ran, blown, calm: Math.hypot(...sway(how, ...at(90), 1 / 60)) };
  });
  expect(got.wide[1] / got.wide[0]).toBeGreaterThan(0.7); expect(got.wide[1] / got.wide[0]).toBeLessThan(1.4);
  expect(Math.abs(got.behind[0] - got.behind[1]), got.behind.join(' ')).toBeLessThan(0.025);
  expect(Math.abs(got.before[0])).toBeGreaterThan(0.02); expect(got.there).toEqual([0, 0, 0]); expect(Math.abs(got.ran[0])).toBeGreaterThan(0.05);
  expect(got.blown).toBeGreaterThan(0.05); expect(got.calm).toBeLessThan(0.002);
});

test('people in the street have it too, near enough to be seen, and nobody has somebody else’s', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const { B, L, stock } = window; await stock.rest(); const crowd = B.buildCrowd(stock, { most: 4 });
    const who = [['nana', 4], ['nana', 4], ['him', 2]].map(([figure, wear], i) => ({ as: { ...B.asTheyAre('female'), figure, wear }, b: { ...B.atEase(), x: i * 3, yaw: 1.2, feet: L.buildFeet() } })); const ends = [[], [], []];
    for (let t = 0; t < 4; t += 1 / 60) {
      crowd.begin();
      who.forEach(({ as, b }, i) => { b.t = t; const gone = 1.3 / 60; b.x += Math.sin(b.yaw) * gone; b.z += Math.cos(b.yaw) * gone; L.stepOut(b, 1 / 60, 1.3, gone, false, 1.3, 0, b); b.feet.at(b.x, b.z, b.yaw, 1 / 60, false, true); crowd.add(as, b, i === 1 ? 30 : 4); ends[i].push([11, 15, 19].map((k) => crowd.rows[crowd.at(i) + 240 + k])); });
      crowd.end();
    }
    const c = Math.cos(1.2); const s = Math.sin(1.2); const side = ends[0].slice(120).map(([x, , z]) => x * c - z * s); return { side: [Math.min(...side), Math.max(...side)], far: ends[1].flat().some(Boolean), him: ends[2].flat().some(Boolean) };
  });
  expect(got.side[0]).toBeLessThan(-0.02); expect(got.side[1]).toBeGreaterThan(0.02); expect(got.far).toBe(false); expect(got.him).toBe(false);
});

test('and the doll’s swings, which is who walks about without a graphics card, and out of doors there is a breath of wind', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('farmLife3dSave_v1', JSON.stringify({ day: 13, hour: 12, coins: 300, unlockedPlots: 16, plots: [], cows: [], chickens: [], sheep: [], wolves: [], thieves: [], inventory: {}, upgrades: {}, muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', story: { at: 'told', read: [] }, lastSeenAt: Date.now() })));
  await page.goto('/'); await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60000 });
  await page.evaluate(async () => { if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click(); await window.Farm3DScene.solidsReady(); });
  await expect.poll(() => page.evaluate(() => window.Farm3DScene.hairSwing()?.length ?? 0), { timeout: 30000 }).toBe(3);
  // On St. Nino Street, with nothing before her: by so many pictures and not by the clock, for some machines have one in a second.
  await page.evaluate(() => { const s = window.Farm3DScene; const { pts } = s.khoniStreets().edges.find((k) => k.name === 'nino' && !k.beyond); const yaw = Math.atan2(pts[6][0] - pts[3][0], pts[6][1] - pts[3][1]); s.putHerAt(...pts[3], yaw); s.khoniStandBehind(...pts[3], yaw); });
  const spread = (stick, pictures) => page.evaluate(([way, most]) => new Promise((done) => { const all = []; if (way) window.Farm3DScene.drive(...way); const look = () => { all.push(window.Farm3DScene.hairSwing()); if (all.length > most) done([0, 1, 2].map((k) => [Math.min(...all.map((o) => o[k])), Math.max(...all.map((o) => o[k]))])); else requestAnimationFrame(look); }; requestAnimationFrame(look); }), [stick, pictures]);
  await page.waitForTimeout(1500); const stood = await spread(null, 8); const going = await spread([0, -1], 12); const turning = await spread([1, 0], 12); await page.evaluate(() => window.Farm3DScene.drive(0, 0));
  for (const [a, b] of stood) { expect(a).toBeGreaterThan(-0.3); expect(b).toBeLessThan(0.3); }
  expect(going[0][1]).toBeGreaterThan(stood[0][1] + 0.1); // it has come away from her back
  expect(turning[2][1] - turning[2][0]).toBeGreaterThan(0.1); // and flies out to the side of it
  const wind = await page.evaluate(async () => (await import('/hair.js')).air.x);
  expect(wind).toBeGreaterThan(0.3);
});
