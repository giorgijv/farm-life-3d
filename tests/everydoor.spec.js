import { test, expect } from '@playwright/test';

/* Every door there is, gone in at by somebody with nothing but a finger: one touch on the
   door, one on whoever sells there, one on a line of the list, and one on the way out. What
   is behind each of them has a file of its own; this is only that not one of them has been
   forgotten, and that there is something to be had behind all of them. */

test.describe.configure({ timeout: 420_000 });
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const KNOWN = Object.fromEntries(['merab', 'nestan', 'tsiala', 'tako', 'vato', 'zhuzhuna', 'gela', 'shalva'].map((id) => [id, { met: 8, last: 8, told: { first: 'thanks' } }]));
const TALES = Object.fromEntries(['merab', 'zhuzhuna', 'gela', 'shalva'].map((id) => [id, { part: 0, on: 8, at: { fault: 60 }, want: null, away: null }]));
const save = () => ({
  coins: 90_000, day: 13, hour: 14, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50, inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8, neighbours: KNOWN, tales: TALES,
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 60_000, lastSeenAt: Date.now(),
});
/** A dry Saturday afternoon at two, on which everybody is at home or at work: in Khoni, or in Farm City. */
async function anAfternoonIn(page, town) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message)); page.on('console', (m) => { if (m.type() === 'warning' && /farm:/.test(m.text())) page.broke.push(m.text()); });
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, save()]);
  await page.addInitScript(() => { Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }); Element.prototype.requestFullscreen = () => Promise.resolve(); });
  await page.goto('/?graphics=simple'); await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async (where) => {
    const b = window.Farm3DBridge; const st = b.getState(); window.st = st; window.itIs = 14; Object.defineProperty(st, 'hour', { get: () => window.itIs, set() {}, enumerable: true, configurable: true });
    if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    await b.counter.ready(); st.unlockedAchievements = ACHIEVEMENTS.map((a) => a.id); st.subsidiesPaid = 1e6;
    const s = window.Farm3DScene; await s.solidsReady(); s.weather({ cover: 0, rain: 0, wet: 0, grey: 0, mist: 0 }); s.board(); s.travel(where); s.alight();
    if (where === 'khoni') { s.khoniTrafficOut(true); s.khoniFolkOut(true); await s.roomsReady(); } else { await s.citizens(); s.citizensOut(true); await s.officesReady(); }
    const pictures = async (n) => { for (let k = 0; k < n; k += 1) await new Promise((r) => requestAnimationFrame(r)); };
    /* What there is to be had, once it lies open. Hardware & Feed is the oldest of them all, and has its tools on a page of the game's own. */
    const list = () => {
      const c = document.getElementById('counter'); if (c && !c.hidden) return { c, lines: [...c.querySelectorAll('.counter-line')], shut: c.querySelector('.counter-shut') };
      const t = document.getElementById('cityTab'); return t.classList.contains('hidden') ? null : { c: t, lines: [...t.querySelectorAll('#upgradeList button')], shut: document.getElementById('sheetDown') };
    };
    /* A touch on something, and she goes there until `there` says that she is: in her own time,
       for there are others about who have to have theirs to step out of her way. */
    const touch = async (what, there) => {
      let t = s.touchable().find(what); let none = 0;
      // What is not in the picture nobody can touch. Where whoever sells is an arrow at the side of it has to say, and she goes that way until
      // they are in it; and the door is where she came in, which she knows by herself.
      for (let k = 0; k < 20 && s.interior() && t?.ahead && (t.x < 0 || t.x > innerWidth); k += 1) {
        const arrow = document.querySelector('.mark-way.round:not([hidden])')?.getBoundingClientRect(); if (t.is === 'counter') { if (!arrow) { none += 1; if (none > 3) return false; await pictures(2); t = s.touchable().find(what); continue; } window.arrows += 1; }
        s.touchAt(t.x < 0 ? 40 : innerWidth - 40, arrow ? arrow.top + arrow.height / 2 + 60 : t.y); for (let n = 0; n < 40 && s.going().on; n += 1) await pictures(1); s.halt?.(); t = s.touchable().find(what);
      }
      if (there()) return true; if (!t?.ahead) return false; const { metre } = s.onScreen(t.at.x, 1, t.at.z);
      // Where somebody stands before it the finger is on them, and so it goes to the side of them.
      for (const [dx, dy] of [[0, 0], [-0.4, 0], [0.4, 0], [0, 0.8], [-0.4, 0.8], [0.4, 0.8]]) { s.touchAt(t.x + dx * metre, t.y - dy * metre); if (there() || s.going().then === t.is) break; }
      const since = performance.now(); let still = since; while (!there() && performance.now() - since < 15_000 && performance.now() - still < 1500) { await pictures(1); if (s.going().on) still = performance.now(); } return !!there(); };
    // What takes her somewhere else, or is written with the keys, is bought in the files that go about it.
    window.arrows = 0;
    const AWAY = ['seat', 'journey', 'night', 'nap', 'roof', 'name'];
    const { COUNTERS } = await import('./counters.js');
    window.through = async (id) => {
      const at = performance.now(); const o = { id }; const d = [...s.shopDoors(), ...s.homeDoors()].find((q) => q.id === id); st.coins = 90_000; delete st.kept.had; delete st.kept.lost;
      st.farmerFedUntil = Date.now() + 60_000; st.quick = null; // hungry again, and tired, which is what most people have something for
      const put = where === 'khoni' ? s.putHerAt : s.putFarmerAt; const yaw = Math.atan2(-d.out.x, -d.out.z); const toast = document.getElementById('toast'); const upTo = () => [2.4, 1.8, 1.2, 0.9].find((k) => put(d.x + d.out.x * k, d.z + d.out.z * k, yaw) !== false && Math.hypot(s.farmerAt().x - d.x - d.out.x * k, s.farmerAt().z - d.z - d.out.z * k) < 0.1);
      // Somebody who walks by between her and the door has the finger on them, and is talked to: then she waits until they are past.
      for (o.tries = 1; o.tries < 7; o.tries += 1) {
        if (!upTo()) { await new Promise((r) => setTimeout(r, 600)); continue; } s.khoniStandBehind(s.farmerAt().x, s.farmerAt().z, yaw); await pictures(2); // or it is seen from where she was, and along a row of shops every door has another before it
        toast.textContent = '';
        if (await touch((q) => q.is === 'enter' && q.id === id, () => s.interior()?.id === id)) break;
      }
      if (!s.interior()) { const a = s.farmerAt(); return { ...o, bad: `not let in: ${toast.textContent} (${document.getElementById('actionPrompt').textContent}) ${Math.hypot(a.x - d.outside.x, a.z - d.outside.z).toFixed(2)} ${JSON.stringify(s.going())} ${s.khoniPeople().who.map((q) => [q.name, +Math.hypot(q.x - a.x, q.z - a.z).toFixed(2)]).sort((e, f) => e[1] - f[1]).slice(0, 2)}` }; }
      await pictures(2); const does = (l) => Object.keys(COUNTERS[id]?.has(b.counter.now()).find((h) => h.id === l.dataset.id)?.does ?? {});
      if (!await touch((q) => q.is === 'counter', list)) o.bad = 'not got to the counter'; else {
        const { c, lines, shut } = list(); const free = lines.filter((l) => !l.classList.contains('no') && !l.disabled && !does(l).some((k) => AWAY.includes(k)));
        // Of what is on every list there has to be something that anybody can use who walks in tired, hungry and with money.
        const line = free.find((l) => /^\d/.test(l.querySelector('.counter-price')?.textContent ?? '')) ?? free[0] ?? null; o.has = lines.length; o.bought = line && (line.dataset.id ?? line.textContent.trim()); if (line) { line.click(); await pictures(1); o.paid = 90_000 - st.coins; } else o.why = lines.map((l) => l.textContent.trim().slice(0, 160));
        const thumb = [...lines, shut].map((l) => { const r = l.getBoundingClientRect(); return Math.min(r.width, r.height); }); o.thumb = Math.round(Math.min(...thumb)); o.wide = c.scrollWidth - c.clientWidth;
        shut.click(); await pictures(1);
      }
      if (!await touch((q) => q.is === 'leave', () => !s.interior())) return { ...o, bad: `${o.bad ?? ''} not let out` };
      const p = s.farmerAt(); o.off = +Math.hypot(p.x - d.outside.x, p.z - d.outside.z).toFixed(2); await pictures(1); o.ms = Math.round(performance.now() - at); return o;
    };
    /* From everywhere in it that can be got to from the door, half a metre apart: does she get to the counter? It is asked
       without a picture being drawn, and so it takes no longer than the sums do. */
    window.everywhere = async (id) => {
      const d = [...s.shopDoors(), ...s.homeDoors()].find((q) => q.id === id); (where === 'khoni' ? s.putHerAt : s.putFarmerAt)(d.outside.x, d.outside.z); if (!s.enter(id)) return { id, shut: true };
      await pictures(2); const { walk } = s.interior(); const inn = s.farmerAt(); const seen = new Set(['0,0']); const line = [[0, 0]]; const caught = []; let n = 0;
      while (line.length) {
        const [i, j] = line.shift(); const [x, z] = [inn.x + i * 0.5, inn.z + j * 0.5];
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
          const [p, q] = [inn.x + a * 0.5, inn.z + b * 0.5]; if (seen.has(`${a},${b}`)) continue; seen.add(`${a},${b}`);
          if (!s.blocked(p, q) && p >= walk.minX && p <= walk.maxX && q >= walk.minZ && q <= walk.maxZ) line.push([a, b]);
        }
        s.putFarmerAt(x, z); const t = s.touchable().find((q) => q.is === 'counter'); s.touchAt(t.x, t.y); for (let k = 0; k < 300 && s.going().on; k += 1) s.walkOn(0.05); n += 1;
        if (s.reachable()?.type !== 'counter') { const e = s.farmerAt(); caught.push([x, z, e.x, e.z].map((v) => +v.toFixed(2)).join(' ')); }
      }
      s.halt(); s.putFarmerAt(inn.x, inn.z); s.leave(id); await new Promise((r) => setTimeout(r, 380)); return { id, n, caught };
    };
  }, town);
}
const all = async (page, town, which) => {
  await anAfternoonIn(page, town); const out = []; const ids = await page.evaluate((k) => { const s = window.Farm3DScene; return s[k]().map((d) => d.id); }, which);
  return { ids, go: async (some) => { for (const id of some) out.push(await page.evaluate((k) => window.through(k), id)); return out; } };
};
const right = (r) => { for (const o of r) { expect(o, o.id).not.toHaveProperty('bad'); expect(o.off, o.id).toBeLessThan(1.5); expect(o.thumb, `${o.id}: for a thumb`).toBeGreaterThanOrEqual(44); expect(o.wide, o.id).toBeLessThanOrEqual(0); expect(o.bought, `${o.id}: ${o.why}`).toBeTruthy(); expect(o.paid, `${o.id} ${o.bought}`).toBeGreaterThan(0); } };

test('in at every door of Farm City, something bought, and out again', async ({ page }) => {
  const { ids, go } = await all(page, 'country', 'shopDoors'); const r = await go(ids); if (process.env.TELL) console.log(r.map((o) => JSON.stringify(o)).join('\n')); expect(ids.length).toBe(8); right(r); expect(page.broke).toEqual([]);
});
test('in at every door of Khoni that says over it what it is, where an arrow shows the way to whoever sells if they cannot be seen, something bought, and out again', async ({ page }) => {
  const { ids, go } = await all(page, 'khoni', 'shopDoors'); const r = await go(ids); if (process.env.TELL) console.log(r.map((o) => JSON.stringify(o)).join('\n')); right(r); expect(await page.evaluate(() => window.arrows)).toBeGreaterThan(1); expect(page.broke).toEqual([]);
});
const PARTS = 12;
for (let part = 0; part < PARTS; part += 1) test(`in at every house and flat of Khoni, something bought, and out again: ${part + 1} of ${PARTS}`, async ({ page }) => {
  const { ids, go } = await all(page, 'khoni', 'homeDoors'); const mine = ids.filter((_, i) => i % PARTS === part); const r = await go(mine); if (process.env.TELL) console.log(ids.length, r.map((o) => JSON.stringify(o)).join('\n')); expect(ids.length).toBeGreaterThan(230); right(r); expect(page.broke).toEqual([]);
});
for (const [town, doors, every, what] of [['country', 'shopDoors', 1, 'in Farm City'], ['khoni', 'shopDoors', 1, 'on the streets of Khoni'], ['khoni', 'homeDoors', 25, 'at people’s homes']]) test(`from wherever one stands in a room there is a way to whoever sells there, and nothing on it that one is caught at: ${what}`, async ({ page }) => {
  await anAfternoonIn(page, town); const ids = await page.evaluate(([k, n]) => window.Farm3DScene[k]().map((d) => d.id).filter((_, i) => i % n === 0), [doors, every]);
  let n = 0; for (const id of ids) { const r = await page.evaluate((k) => window.everywhere(k), id); expect(r, id).toMatchObject({ caught: [] }); expect(r.n, id).toBeGreaterThan(12); n += r.n; }
  if (process.env.TELL) console.log(ids.length, n); expect(page.broke).toEqual([]);
});
