import { test, expect } from '@playwright/test';

/* What the streets of Khoni are called (khonimap.js), the posts at their corners
   that say so (plates.js), and the map that does (townmap.js). */

const SAVE_KEY = 'farmLife3dSave_v1';
const makeSave = (more = {}) => ({
  coins: 100, day: 1, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  onboarded: true, farmer: 'female', muted: true, farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});

async function inKhoni(page) {
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave()]);
  await page.goto('/?graphics=simple');
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(async () => { const s = window.Farm3DScene; await s.solidsReady(); s.board(); s.travel('khoni'); s.alight(); });
  await page.waitForFunction(() => !!window.Farm3DScene.khoniPlates());
}

/* As they are on a map: the first four by the picture that the town was traced
   from, then by the open street map, and the last seven by Google's. */
const KNOWN = {
  japaridze: 'Al. Japaridze Street', nino: 'St. Nino Street', kakabadze: 'P. Kakabadze Street', martvili: 'Khoni–Matkhoji–Martvili road',
  main: 'Solomon Meori Street', chavchavadze: 'Ilia Chavchavadze Street', akhalgazrdoba: 'Akhalgazrdoba Street', gorgasali: 'Gorgasali Street',
  tamar: 'Tamar Mepe Street', gegia: 'Gegia Street', bagrationi: 'Bagrationi Street',
  gogebashvili: 'I. Gogebashvili Street', tsereteli: 'Akaki Tsereteli Street', dumbadze: 'N. Dumbadze Street', rustaveli: 'Sh. Rustaveli Street',
  bakhtadze: 'V. Bakhtadze Street', khvichia: 'Ip. Khvichia Street', jorjiashvili: 'Jorjiashvili Street',
  senaki: 'Senaki–Bandza–Khoni road', kutaisi: 'Khoni–Kutaisi road', samtredia: 'Khoni–Samtredia road',
};

test('every street has a name, one all along it, and one that no map has is a lane or a dead end of one that has', async ({ page }) => {
  await page.goto('/404.html');
  const { streets, names } = await page.evaluate(async () => {
    const { buildStreets, streetName } = await import('/khonimap.js');
    const { edges } = buildStreets();
    return { streets: edges.map(({ id, a, b, cls, name, beyond }) => ({ id, a, b, cls, name, beyond })), names: Object.fromEntries([...new Set(edges.map((e) => e.name))].filter(Boolean).map((k) => [k, streetName(k)])) };
  });
  // All but the way through the yard of the bus station.
  expect(streets.filter((e) => !e.name).map((e) => e.id)).toEqual(['BI-BO']);
  const ours = Object.entries(names).filter(([, n]) => n.ours);
  expect(Object.fromEntries(Object.entries(names).filter(([, n]) => !n.ours).map(([k, n]) => [k, n.en]))).toEqual(KNOWN);
  for (const [key, n] of ours) {
    const [, of, how, i] = /^(\w+)([/.])(\d)$/.exec(key);
    expect(n.en, key).toBe(`${KNOWN[of].replace(' Street', '')} ${i}${['st', 'nd', 'rd'][i - 1] ?? 'th'} ${how === '/' ? 'Lane' : 'Dead End'}`);
    expect(n.ka.endsWith(how === '/' ? 'შესახვევი' : 'ჩიხი'), key).toBe(true);
    // It leaves that one somewhere, or another lane off it, and there is none left out in the counting.
    const at = (test) => new Set(streets.filter((e) => e.name && test(e.name)).flatMap((e) => [e.a, e.b]));
    const theirs = at((k) => k !== key && k.split(/[/.]/)[0] === of);
    expect([...at((k) => k === key)].some((id) => theirs.has(id)), `${key} off ${of}`).toBe(true);
    if (i > 1 && !(of === 'akhalgazrdoba' && i === '2')) expect(names[`${of}${how}${i - 1}`], `before ${key}`).toBeTruthy(); // the first there is just off the picture
  }
  // They are few by now: what goes on to somewhere and is any length has a name of its own.
  expect(ours.length).toBeLessThan(19);
  expect(new Set(Object.values(names).map((n) => n.en)).size).toBe(Object.keys(names).length);
  expect(new Set(Object.values(names).map((n) => n.ka)).size).toBe(Object.keys(names).length);
  // And one name is one street: all the pieces of it hang together.
  for (const key of Object.keys(names)) {
    const left = streets.filter((e) => e.name === key);
    // Khvichia Street goes across Gorgasali Street, a few steps further along than it came to it.
    if (key === 'khvichia') left.push(streets.find((e) => e.id === 'R-S' && e.name === 'gorgasali'));
    const seen = new Set([left[0].a, left[0].b]);
    for (let n = -1; n !== seen.size;) { n = seen.size; for (const e of left) if (seen.has(e.a) || seen.has(e.b)) { seen.add(e.a); seen.add(e.b); } }
    expect(left.filter((e) => !seen.has(e.a)).map((e) => e.id), key).toEqual([]);
  }
});

test('what was looked up lies where it was found: a name on another map, and the street of the town under it', async ({ page }) => {
  await page.goto('/404.html');
  // Where Google Maps puts the name, in degrees, on the 30th of December 2026.
  const FOUND = {
    gogebashvili: [42.331992, 42.430033], tsereteli: [42.335377, 42.429897], dumbadze: [42.330184, 42.428885], rustaveli: [42.327248, 42.423707], bakhtadze: [42.328223, 42.423744],
    khvichia: [42.329636, 42.420883], jorjiashvili: [42.332178, 42.42054], gorgasali: [42.333398, 42.420729],
  };
  const near = await page.evaluate(async (found) => {
    const { buildStreets, toWorld } = await import('/khonimap.js'); const { nearest } = buildStreets(); const out = {};
    // Degrees to pixels of the picture that the town was traced from: so many metres to one, and turned by so much. It was laid
    // on the open street map by all of its roads, half of them to within 2.4 metres.
    const [size, turn, east, north] = [0.928, 0.232365, 378.48, 1007.22];
    const pixel = (lat, lon) => { const [n, e] = [(lat - 42.322) * 111_200 - north, (lon - 42.421) * 111_320 * Math.cos((42.322 * Math.PI) / 180) - east]; return [540 + (n * Math.cos(turn) - e * Math.sin(turn)) / size, 965 + (n * Math.sin(turn) + e * Math.cos(turn)) / size]; };
    for (const [key, at] of Object.entries(found)) { const n = nearest(...toWorld(pixel(...at)), 60); out[key] = [n?.edge.name, Math.round(n?.distance * 10) / 10]; }
    return out;
  }, FOUND);
  for (const [key, [name, off]] of Object.entries(near)) { expect(name, key).toBe(key); expect(off, key).toBeLessThan(5); }
});

test('there is a post at the corners with a plate for each street, off the road and out of everybody’s way', async ({ page }) => {
  await inKhoni(page);
  const r = await page.evaluate(() => {
    const s = window.Farm3DScene; const { nodes, edges } = s.khoniStreets(); const posts = s.khoniPlates();
    const of = (id) => edges.filter((e) => e.cls !== 'yard' && (e.a === id || e.b === id));
    const crossings = nodes.filter((n) => new Set(of(n.id).map((e) => e.name)).size > 1).map((n) => n.id);
    return {
      crossings, posts: posts.map((p) => {
        const n = nodes.find((k) => k.id === p.node);
        // Which way each of the streets goes from there, and which way its plate points.
        const astray = p.plates.map((w) => { const e = of(n.id).find((k) => k.name === w.key); const pts = e.a === n.id ? e.pts : [...e.pts].reverse(); const q = pts[Math.min(4, pts.length - 1)]; const d = Math.hypot(q[0] - n.x, q[1] - n.z); return ((q[0] - n.x) * w.dx + (q[1] - n.z) * w.dz) / d; });
        return { node: p.node, off: Math.hypot(p.x - n.x, p.z - n.z), road: s.khoniOnRoad(p.x, p.z, 0.2), keys: p.plates.map((w) => w.key).sort(), all: [...new Set(of(n.id).map((e) => e.name))].sort(), astray, solid: s.blocked(p.x, p.z) };
      }),
    };
  });
  // Nearly all of them: where two are a few steps apart there is one post for both.
  expect(r.posts.length).toBeGreaterThan(r.crossings.length * 0.85);
  expect(r.posts.map((p) => p.node)).toEqual(expect.arrayContaining(['NIN', 'X', 'Y', 'H1']));
  for (const p of r.posts) {
    expect(p.keys, p.node).toEqual(p.all);
    expect(p.road, p.node).toBe(false);
    expect(p.off, p.node).toBeLessThan(15);
    expect(p.solid, p.node).toBeTruthy();
    for (const c of p.astray) expect(c, p.node).toBeGreaterThan(0.9);
  }
});

test('nobody walks into one: every way there was past them is there still', async ({ page }) => {
  await inKhoni(page);
  const near = await page.evaluate(() => {
    const s = window.Farm3DScene; const out = [];
    for (const p of s.khoniPlates()) { // on every side of it that somebody walks, there and back
      const at = [[2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4]].map(([a, b]) => [p.x + a, p.z + b]).filter(([x, z]) => s.putHerAt(x, z));
      out.push(at.length);
    }
    return out;
  });
  expect(Math.min(...near)).toBeGreaterThan(0);
  const stuck = await page.evaluate(() => {
    const s = window.Farm3DScene; s.putHerAt(...s.khoniStreets().edges.find((e) => e.id === 'NIN-Y').pts[3]);
    for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) WebGL2RenderingContext.prototype[k] = () => {};
    s.khoniPeopleRun(120, 0.1);
    return s.khoniPeople().who.filter((p) => s.khoniPlates().some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 0.2)).length;
  });
  expect(stuck).toBe(0);
});

test('the open map says what they are called: her own street and the main road, none of them twice, over one another or off the edge', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await inKhoni(page);
  await page.evaluate(() => { Element.prototype.requestFullscreen = () => Promise.resolve(); document.querySelector('#wholeBtn').click(); });
  await page.evaluate(() => document.querySelector('#townMap').click());
  await expect.poll(() => page.evaluate(() => window.Farm3DScene.townMap().names.length)).toBeGreaterThan(20);
  const { names, at, size } = await page.evaluate(() => { const m = window.Farm3DScene.townMap(); const c = document.querySelector('#townMap canvas'); return { names: m.names, at: m.written, size: [c.width, c.height] }; });
  expect(names).toEqual(expect.arrayContaining(['St. Nino Street', 'Solomon Meori Street', 'I. Gogebashvili Street', 'Akaki Tsereteli Street', 'N. Dumbadze Street', 'Gorgasali Street']));
  expect(new Set(names).size).toBe(names.length);
  const streets = at.filter((w) => w.street);
  expect(streets.filter((w) => w.spots.some(([x, y]) => x < 0 || y < 0 || x > size[0] || y > size[1])).map((w) => w.text)).toEqual([]);
  const over = streets.flatMap((w) => at.filter((v) => v !== w && w.spots.some(([x, y]) => v.spots.some(([a, b]) => Math.hypot(x - a, y - b) < 8))).map((v) => `${w.text} over ${v.text}`));
  expect(over).toEqual([]);
  // Nor is a place: they stand close together round the park. All of them are there, and all of each.
  const places = at.filter((w) => !w.street); expect(places.length).toBe(16); // the house and the bazaar have a mark each, with its own name on it: map.spec.js
  expect(places.flatMap((w) => places.filter((v) => v !== w && w.spots.some(([x, y]) => v.spots.some(([a, b]) => Math.abs(x - a) < 6 && Math.abs(y - b) < 9))).map((v) => `${w.text} over ${v.text}`))).toEqual([]);
  expect(places.filter((w) => w.spots.some(([x]) => x < 0 || x > size[0])).map((w) => w.text)).toEqual([]);
});

test('there are a tenth fewer people about than there were; and fewer than that where there is less to do', async ({ page }) => {
  test.setTimeout(240_000);
  await inKhoni(page);
  /* How many there were about in all, on an average of five looks, before that was asked
     for (v120): while she is by the park, among the shops, and in Japaridze Street. By day
     there is only room for so many; late in the evening it is how many care to be out. The
     town was a good third as long then: what there was to go to has been drawn apart since. */
  const before = { 12: [66.6, 65.6, 64.6], 21.5: [57.6, 48.4, 40.4] };
  const now = await page.evaluate((hours) => {
    for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) WebGL2RenderingContext.prototype[k] = () => {};
    const s = window.Farm3DScene; const out = {};
    for (const hour of hours) {
      state.hour = hour;
      out[hour] = ['H1-A', 'G1-V0', 'Z-U'].map((id) => {
        const p = s.khoniStreets().edges.find((e) => e.id === id).pts; s.putHerAt(...p[Math.floor(p.length / 2)]); let n = 0;
        for (let k = 0; k < 5; k += 1) { s.khoniPeopleRun(k ? 20 : 45, 0.25); n += s.khoniPeople().who.length / 5; }
        return n;
      });
    }
    return out;
  }, [12, 21.5]);
  const sum = (o) => o.reduce((a, b) => a + b, 0);
  for (const hour of [12, 21.5]) {
    expect(sum(now[hour]) / sum(before[hour]), JSON.stringify(now)).toBeLessThan(0.95);
    expect(now[hour][0] / before[hour][0], JSON.stringify(now)).toBeGreaterThan(0.82);
    expect(Math.min(...now[hour]), JSON.stringify(now)).toBeGreaterThan(10);
  }
});
