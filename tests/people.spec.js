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
    // The two farmers have three ways to wear their hair in there, and one of them on.
    const more = ['her', 'him'].includes(f.name);
    expect(f.parts[0], f.name).toBeLessThan(more ? 9600 : 9000);
    expect(f.parts[1], f.name).toBeLessThan(f.parts[0] * 0.45);
    expect(f.parts[2], f.name).toBeLessThan(f.parts[1] * (more ? 0.5 : 0.45));
  }
  // Legs are bare below a skirt and nowhere else.
  expect(got.filter((f) => f.shins > 20).map((f) => f.name).sort()).toEqual(['bebia', 'lali', 'nana']);
});

/* Two things that nobody saw until the old ladies were sat down in an armchair. Their long skirt was
   inside out, so that what one saw of it was the far side, and in a chair the chair; and the white
   blouse under their jacket had sleeves, which came through the jacket's wherever an arm was bent. */
test('what they wear is the right way out, and what is under a jacket has no sleeves', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => [...window.stock.figures.values()].map((f) => {
    const { position: P, kind, bone } = f.geo.attributes; const index = f.geo.index.array; const [WHITE, BOTTOM] = [6, 3]; let sleeves = 0;
    const inwards = f.parts.map(([from, count]) => {
      let wrong = 0; let all = 0;
      for (let k = from; k < from + count; k += 3) {
        const at = [index[k], index[k + 1], index[k + 2]]; const ink = kind.getX(at[0]) % 16;
        if (ink === WHITE && at.every((i) => bone.getX(i) >= 8 && bone.getX(i) <= 13)) sleeves += 1;
        if (ink !== BOTTOM) continue;
        const [a, b, c] = at.map((i) => [P.getX(i), P.getY(i), P.getZ(i)]); const u = b.map((v, j) => v - a[j]); const v = c.map((w, j) => w - a[j]);
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const big = Math.hypot(...n);
        all += big; if (n[0] * (a[0] + b[0] + c[0]) + n[2] * (a[2] + b[2] + c[2]) < 0) wrong += big;
      }
      return all ? wrong / all : 0;
    });
    return { name: f.name, sleeves, inwards };
  }));
  expect(got).toHaveLength(16);
  for (const f of got) {
    expect(f.sleeves, f.name).toBe(0);
    // The inside of a trouser leg does face the middle of them: a fifth or so.
    for (const share of f.inwards) expect(share, f.name).toBeLessThan(0.3);
  }
});

/* A shirt of few triangles lies closer than one of many, and hair the same: what is under
   it came through it, and from ten metres off there were people with bare shoulders and a
   bald place. Cloth is green here and hair is blue, and what is red is neither. */
test('nor does anything come through from further off, where they are made of less', async ({ page }) => {
  test.setTimeout(240_000);
  await bare(page);
  const got = await page.evaluate(async () => {
    const T = await import('three'); const { STYLE } = await import('/folk.js'); const { B, stock } = window;
    const canvas = document.createElement('canvas'); const gl = new T.WebGLRenderer({ canvas, preserveDrawingBuffer: true }); gl.setSize(220, 400, false);
    const scene = new T.Scene(); scene.background = new T.Color('#000000'); scene.add(new T.AmbientLight('#ffffff', 3));
    const cam = new T.PerspectiveCamera(30, 220 / 400, 0.1, 20);
    const at = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); at.canvas.width = 220; at.canvas.height = 400;
    const kinds = () => { at.drawImage(canvas, 0, 0); const { data } = at.getImageData(0, 0, 220, 400); const out = new Uint8Array(220 * 400);
      for (let i = 0; i < out.length; i += 1) { const [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]; const most = Math.max(r, g, b); out[i] = most < 12 ? 0 : g === most ? 1 : b === most ? 2 : 3; } return out; };
    const out = [];
    for (const f of stock.figures.values()) {
      const sort = f.has.includes(1) ? 'woman' : 'man'; const farmer = { her: 'female', him: 'male' }[f.name];
      const as = farmer ? B.dress(B.FARMERS[farmer], STYLE) : B.dress({ sort, figure: f.name, style: f.name === 'mamao' ? STYLE.robe : 0, height: 1, girth: 1, beat: 1, skin: '#c99468', hair: '#2e2018', top: '#46607a', bottom: '#3a3f4a' }, STYLE);
      const fig = B.buildFigure(stock, as, {}); const flat = (c) => { const { r, g, b } = new T.Color(c); return Array.isArray(as.inks[1]) ? [r, g, b] : new T.Color(c); };
      as.inks = [as.inks[0], flat('#0000c0'), flat('#00c000'), flat('#00c000'), flat('#00c000')];
      scene.add(fig.object); const levels = [];
      for (const far of [0, 12, 40]) { const pics = []; fig.play(0.02, { far });
        for (const a of [0.3, 1.8, 3.3, 4.8]) { cam.position.set(Math.sin(a) * 4, 1.4, Math.cos(a) * 4); cam.lookAt(0, 0.95, 0); gl.render(scene, cam); pics.push(kinds()); } levels.push(pics); }
      scene.remove(fig.object);
      for (const k of [1, 2]) { const n = [0, 0, 0, 0]; levels[0].forEach((pic) => pic.forEach((v) => { n[v] += 1; })); let through = 0; let bald = 0; levels[0].forEach((pic, p) => pic.forEach((v, i) => { if (levels[k][p][i] === 3) { if (v === 1) through += 1; if (v === 2) bald += 1; } }));
        out.push({ who: `${f.name}, ${k}`, cloth: n[1], hair: n[2], skin: n[3], through: through / n[1], bald: bald / Math.max(200, n[2]) }); }
    }
    return out;
  });
  expect(got).toHaveLength(32);
  for (const g of got) {
    expect(g.cloth, g.who).toBeGreaterThan(30_000);
    expect(g.hair, g.who).toBeGreaterThan(1000);
    // It was up to 0.031 of the cloth, and up to 0.31 of the hair. Since a parting is no gap any more, close to, there is more of that to be without.
    expect(g.through, g.who).toBeLessThan(0.022);
    expect(g.bald, g.who).toBeLessThan(0.07);
  }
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

/* Against how people have been measured to walk and to run: how far a knee and a hip
   bend, and when, and how high they are carried. Not to the degree, but nobody who is
   standing up straight does it on a bent knee. */
test('a leg is straight to stand on, gives on landing, and is behind them as they push off', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => {
    const { bear, jointAt, measure, BONES, POSE } = window.G; const rows = new Float32Array(BONES.length * 12); const deg = 180 / Math.PI;
    const legs = (f, tall, more) => { bear(f, { x: 0, y: 0, z: 0, yaw: 0, tall, girth: 1, p: new Float32Array(POSE), phase: 0, stride: 0, speed: 0, sat: 0, crouch: 0, t: 0, beat: 1, apart: 1.2, ...more }, rows, 0);
      return ['L', 'R'].map((s) => { const [h, k, a] = ['thigh', 'shin', 'foot'].map((n) => [...jointAt(f, rows, 0, n + s)]); const [u, v] = [k.map((q, i) => q - h[i]), a.map((q, i) => q - k[i])];
        const o = BONES.indexOf(`foot${s}`) * 12; const n = Math.hypot(rows[o + 4], rows[o + 5], rows[o + 6]);
        return { knee: Math.acos(Math.min(1, u.reduce((q, w, i) => q + w * v[i], 0) / Math.hypot(...u) / Math.hypot(...v))) * deg, hip: Math.atan2(u[2], -u[1]) * deg, foot: Math.asin(rows[o + 6] / n) * deg, high: jointAt(f, rows, 0, 'hips')[1], ankle: a[1] }; }); };
    return ['him', 'her', 'bebia', 'gogo'].map((name) => {
      const it = window.stock.figures.get(name); const f = it.of ?? measure(it); const tall = f.tall; const all = (more) => Array.from({ length: 100 }, (_, i) => legs(f, tall, { stride: 1, phase: i / 100, ...more })[0]);
      const stood = []; for (let t = 0; t < 21; t += 0.7) stood.push(legs(f, tall, { t }));
      const [w, r] = [all({ speed: 1.3 }), all({ speed: 4.2 })]; const most = (a, k) => Math.max(...a.map((q) => q[k])); const least = (a, k) => Math.min(...a.map((q) => q[k])); const when = (a, k, v) => a.findIndex((q) => q[k] === v);
      return { name, stand: Math.max(...stood.map((s) => Math.min(s[0].knee, s[1].knee))), rest: Math.max(...stood.flatMap((s) => s.map((q) => q.knee))),
        walk: { land: w[0].knee, over: w[35].knee, swing: most(w, 'knee'), at: when(w, 'knee', most(w, 'knee')), behind: least(w, 'hip'), ahead: most(w, 'hip'), heel: w[0].foot, toe: least(w, 'foot'), upDown: most(w, 'high') - least(w, 'high'), low: Math.min(w[0].high, w[50].high) < w[30].high - 0.015 },
        run: { gives: Math.max(...r.slice(5, 22).map((q) => q.knee)), swing: most(r, 'knee'), behind: least(r, 'hip'), low: when(r, 'high', least(r, 'high')) % 50, up: when(r, 'high', most(r, 'high')) % 50 } };
    });
  });
  for (const g of got) {
    expect(g.stand, g.name).toBeLessThan(9); expect(g.rest, g.name).toBeLessThan(26); // the one with no weight on it gives
    expect(g.walk.land, g.name).toBeLessThan(10); expect(g.walk.over, g.name).toBeLessThan(12);
    expect(g.walk.swing, g.name).toBeGreaterThan(50); expect(g.walk.swing, g.name).toBeLessThan(75); expect(g.walk.at, g.name).toBeGreaterThan(64); expect(g.walk.at, g.name).toBeLessThan(82);
    expect(g.walk.behind, g.name).toBeLessThan(-6); expect(g.walk.ahead, g.name).toBeGreaterThan(18);
    // Down on the heel, off from the toe; and lower with both feet on the ground than over one of them.
    expect(g.walk.heel, g.name).toBeGreaterThan(10); expect(g.walk.toe, g.name).toBeLessThan(-40);
    expect(g.walk.low, g.name).toBe(true); expect(g.walk.upDown, g.name).toBeLessThan(0.06);
    // Running, the other way about: lowest with a foot under them, and highest with neither.
    expect(g.run.gives, g.name).toBeGreaterThan(30); expect(g.run.gives, g.name).toBeLessThan(55); expect(g.run.swing, g.name).toBeGreaterThan(85); expect(g.run.behind, g.name).toBeLessThan(-14);
    expect(g.run.low, g.name).toBeGreaterThan(8); expect(g.run.low, g.name).toBeLessThan(21); expect(g.run.up, g.name).toBeGreaterThan(33); expect(g.run.up, g.name).toBeLessThan(46);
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
      tail: ['boy', 'girl'].map((s) => [...new Set(all.filter(([t, d]) => t === s && d.figure === 'zurab').map(([, d]) => Math.floor(d.wear / 4) % 2))].sort()),
      hair: [0, bits.bald, bits.cap].map((on) => window.B.dress(who('man', on), bits).wear & 6),
      red: [r, g, b],
    };
  });
  expect(got.unknown).toBe(0);
  expect(got.by).toEqual({ woman: ['ana', 'eka', 'lali', 'nana'], man: ['gio', 'levan', 'zaza'], bebia: ['bebia'], papa: ['papa'], girl: ['gogo', 'zurab'], boy: ['bichi', 'zurab'] });
  expect(got.tights).toEqual([true, false, false, true]);
  // One figure is a boy and a girl, and the ponytail is hers.
  expect(got.tail[0]).toEqual([0]); expect(got.tail[1]).toContain(1);
  expect(got.hair[0]).toBeGreaterThan(0);
  expect(got.hair.slice(1)).toEqual([0, 0]);
  // Nobody's shirt is as red as red paint.
  expect(got.red[0]).toBeLessThan(0.8);
  expect(got.red[1]).toBeGreaterThan(0.03);
});

test('they come when the town is up, hold what they carry, and are there when the card has been away', async ({ page }) => {
  test.setTimeout(540_000);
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

test('on the simplest picture too it is real people, and nobody is a doll while they are on their way', async ({ page }) => {
  test.setTimeout(240_000);
  let send = null; const held = new Promise((done) => { send = done; });
  await page.route('**/people/theirs.bin', async (r) => { await held; await r.continue(); });
  await load(page, '/?graphics=simple&people=real');
  const now = () => page.evaluate(async () => { for (let i = 0; i < 3; i += 1) await new Promise(requestAnimationFrame); const s = window.Farm3DScene; const p = s.khoniPeople(); return { level: s.graphics().level, there: p.people, drawn: p.drawn, dolls: s.khoniDolls(), bodies: p.bodies?.people ?? null }; });
  // She is there, and the town has people in it, but none of them is to be seen yet.
  await expect.poll(async () => (await now()).there, { timeout: 60_000 }).toBeGreaterThan(5);
  const before = await now(); send();
  expect(await page.evaluate(() => window.Farm3DScene.peopled())).toBe(true);
  await expect.poll(async () => (await now()).bodies, { timeout: 30_000 }).toBeGreaterThan(0);
  const after = await now();
  /* Made of less from nearer to than anywhere else, but not she herself, who is what is looked at. */
  const { crowd, her } = await page.evaluate(async () => { const B = await import('/bodies.js'); const { peopleFor } = await import('/graphics.js'); const spec = peopleFor('simple', { software: false }); const stock = await B.fetchBodies(spec);
    const crowd = B.buildCrowd(stock); const she = B.buildFigure(stock, B.dress(B.FARMERS.female, (await import('/folk.js')).STYLE), {}); she.play(0.02, { far: 6 });
    const one = (far) => { crowd.begin(); crowd.add(she.as, she.b, far); crowd.end(); return crowd.count().triangles; };
    return { crowd: [2, 6, 12].map(one), her: she.crowd.count().triangles }; });
  expect(crowd[1]).toBeLessThan(crowd[0] * 0.45); expect(crowd[2]).toBeLessThan(crowd[1] * 0.46); expect(her).toBe(crowd[0]);
  expect(before).toMatchObject({ level: 'simple', drawn: 0, dolls: 0, bodies: null });
  expect(after.dolls).toBe(0); expect(after.drawn).toBe(after.bodies);
  /* They are drawn straight on to the page there, and it is not to be seen through anybody's
     hair: light specks all over her, and most on the back of her head. */
  const seen = await page.evaluate(async () => {
    const s = window.Farm3DScene; const at = s.farmerAt(); const [x, y, z] = [at.x, 1.5, at.z]; const out = [];
    for (const a of [0, 1.6, 3.1, 4.7]) { const url = s.khoniPicture([x + Math.sin(a) * 1.4, y + 0.1, z + Math.cos(a) * 1.4], [x, y, z]);
      const im = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none' }); const c = new OffscreenCanvas(im.width, im.height).getContext('2d'); c.drawImage(im, 0, 0);
      const { data } = c.getImageData(0, 0, im.width, im.height); let n = 0; for (let i = 3; i < data.length; i += 4) if (data[i] < 255) n += 1; out.push(n); }
    return out;
  });
  expect(seen).toEqual([0, 0, 0, 0]);
});

test('without the files the old ones stay, and a machine that cannot draw them never asks', async ({ page }) => {
  test.setTimeout(240_000);
  let asked = 0;
  await page.route('**/people/*', (r) => { asked += 1; return r.abort(); });
  await load(page, '/?graphics=medium');
  expect(await page.evaluate(() => window.Farm3DScene.peopled())).toBe(false);
  expect(asked).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.Farm3DScene.khoniPeople().bodies)).toBeNull();
  await expect.poll(() => page.evaluate(() => window.Farm3DScene.khoniDolls()), { timeout: 12_000 }).toBeGreaterThan(0); // nobody is waited for any more

  asked = 0;
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  expect(await page.evaluate(() => window.Farm3DScene.graphics().level)).toBe('simple');
  expect(await page.evaluate(() => window.Farm3DScene.peopled())).toBe(false);
  expect(asked).toBe(0);
});

test('through her waist there is nothing to be seen of the street, whichever hip she stands on', async ({ page }) => {
  await bare(page);
  const holes = await page.evaluate(async () => {
    const T = await import('three'); const { STYLE } = await import('/folk.js'); const { B, stock } = window; const out = {};
    const canvas = document.createElement('canvas'); const gl = new T.WebGLRenderer({ canvas, preserveDrawingBuffer: true }); const size = 260; gl.setSize(size, size, false); gl.setClearColor('#ff00ff');
    const camera = new T.PerspectiveCamera(14, 1, 0.1, 20);
    for (const lined of [true, false]) {
      const scene = new T.Scene(); scene.add(new T.AmbientLight('#ffffff', 1)); const f = B.buildFigure(stock, B.dress(B.FARMERS.female, STYLE), lined ? {} : { lined }); /* as she is, and without */ scene.add(f.object); out[lined] = 0;
      for (let k = 0; k < 12; k += 1) {
        for (let i = 0; i < 40; i += 1) f.play(0.05, { gone: 0, at: { x: 0, z: 0, yaw: 0 }, arms: -1.5 }); // out before her, or there is a hole between each and her side
        const a = Math.PI + (k % 3 - 1) * 0.5; camera.position.set(Math.sin(a) * 2, 1.45, Math.cos(a) * 2); camera.lookAt(0, 0.98, 0); gl.render(scene, camera);
        const c = gl.getContext(); const px = new Uint8Array(size * size * 4); c.readPixels(0, 0, size, size, c.RGBA, c.UNSIGNED_BYTE, px); const none = (i) => px[i * 4] > 240 && px[i * 4 + 1] < 12 && px[i * 4 + 2] > 240;
        // From the edge of the picture inwards: what is not come to is a hole.
        const seen = new Uint8Array(size * size); const next = []; for (let i = 0; i < size; i += 1) next.push(i, size * (size - 1) + i, i * size, i * size + size - 1);
        while (next.length) { const i = next.pop(); if (seen[i] || !none(i)) continue; seen[i] = 1; const x = i % size; if (x) next.push(i - 1); if (x < size - 1) next.push(i + 1); if (i >= size) next.push(i - size); if (i < size * (size - 1)) next.push(i + size); }
        for (let y = Math.round(size * 0.35); y < size * 0.75; y += 1) for (let x = Math.round(size * 0.33); x < size * 0.67; x += 1) if (none(y * size + x) && !seen[y * size + x]) out[lined] += 1;
      }
    }
    return out;
  });
  expect(holes.true, JSON.stringify(holes)).toBe(0); expect(holes.false, JSON.stringify(holes)).toBeGreaterThan(5); // and without a lining there were
});

/* One finds oneself in a crowd by what one has on: hers is purple, his is green. */
test('nobody in the street has on what the farmer has', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const { somebody } = await import('/people.js'); const { dice } = await import('/khonihomes.js'); const T = await import('three'); const roll = dice(7);
    const hue = (c) => { const h = {}; new T.Color(c).getHSL(h, T.SRGBColorSpace); return h; }; const near = [];
    const tops = new Set(); for (const cold of [false, true]) for (const sort of ['woman', 'man', 'girl', 'boy', 'bebia', 'papa']) for (let i = 0; i < 300; i += 1) tops.add(somebody(roll, sort, cold).top);
    for (const mine of [B.FARMERS.female.top, B.FARMERS.male.top]) for (const top of tops) { const [a, b] = [hue(mine), hue(top)]; const far = Math.abs(((a.h - b.h + 1.5) % 1) - 0.5) * 360; if (far < 20 && b.s > 0.15) near.push([mine, top, Math.round(far)]); }
    return { tops: tops.size, near };
  });
  expect(got.tops).toBeGreaterThan(15); expect(got.near).toEqual([]);
});

/* With the sun low behind somebody all that it still gets to is thinner than a dot: the
   edge of a sleeve, a lip, an ear. That was a row of bright dots, and sparkled. */
test('with the sun behind her there are no bright dots along her sleeves, and with it before her she is lit', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const T = await import('three'); const { STYLE } = await import('/folk.js'); const { buildDaylight } = await import('/daylight.js'); const { choose } = await import('/graphics.js'); const { B, stock } = window;
    const N = 420; const renderer = new T.WebGLRenderer({ canvas: document.createElement('canvas') }); renderer.setSize(N, N, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.setClearColor(0x000000, 0);
    const sun = new T.DirectionalLight('#ffffff', 3); const sky = buildDaylight(renderer, choose({ software: false, floats: true }, 'medium').spec, { sun });
    const scene = new T.Scene(); const f = B.buildFigure(stock, B.dress(B.FARMERS.female, STYLE)); scene.add(sun, sun.target, sky.wide, sky.wide.target, new T.HemisphereLight('#bcd4ff', '#807060', 0.4), f.object); sky.adopt(scene);
    for (let i = 0; i < 30; i += 1) f.play(0.05, { gone: 0, at: { x: 0, z: 0, yaw: 0 } });
    const camera = new T.PerspectiveCamera(22, 1, 0.1, 50); const target = new T.WebGLRenderTarget(N, N, { type: T.FloatType, samples: 4 }); const out = {};
    for (const [name, a] of [['behind', Math.PI], ['aslant', 2.6], ['beside', Math.PI / 2], ['before', 0.4]]) {
      const toSun = new T.Vector3(Math.sin(a), 0.08, Math.cos(a)).normalize(); sky.update({ alt: 5, toward: toSun }); camera.position.set(0, 1, 2.6); camera.lookAt(0, 0.95, 0); camera.updateMatrixWorld();
      renderer.shadowMap.needsUpdate = true; sky.again(); const back = sky.aim(scene, toSun, 0, 0, 0, []); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera); back();
      const px = new Float32Array(N * N * 4); renderer.readRenderTargetPixels(target, 0, 0, N, N, px); const light = [];
      for (let y = 0; y < N * 0.72; y += 1) for (let x = 0; x < N; x += 1) { const i = (y * N + x) * 4; if (px[i + 3] > 0.9) light.push(px[i] + px[i + 1] + px[i + 2]); } // from her knees to her shoulders
      light.sort((p, q) => p - q); const mid = light[light.length >> 1]; out[name] = { n: light.length, mid, bright: light.filter((v) => v > mid * 4).length, most: light[light.length - 1] / mid };
    }
    return { out, error: renderer.getContext().getError() };
  });
  expect(got.error).toBe(0); const { behind, aslant, beside, before } = got.out; const all = JSON.stringify(got.out);
  expect(behind.bright, all).toBeLessThan(20); expect(behind.most, all).toBeLessThan(10); expect(aslant.bright, all).toBeLessThan(400); // 83, 31 and 1,698 they were
  expect(beside.bright, all).toBeGreaterThan(5000); expect(before.mid, all).toBeGreaterThan(behind.mid * 6);
});
