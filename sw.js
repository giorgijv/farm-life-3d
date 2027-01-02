/* Farm Life service worker.
 *
 * The game is a handful of static files plus a set of vendored 3D models, all
 * served from this origin, so the whole app shell is precached on install and
 * the game runs fully offline.
 *
 * Bump CACHE_VERSION whenever the shell changes, and data-version in index.html
 * with it; the activate step clears every older cache.
 */

const CACHE_VERSION = 'farm-life-3d-v151'; // and in index.html, which says it as well

// Relative so the worker works both at a domain root and under a project
// path such as /farm-game/ on GitHub Pages.
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './hand.css',
  './sheets.css',
  './icons.js',
  './almanac.js',
  './ambience.js',
  './script.js',
  './scene.js',
  './heavens.js',
  './signs.js',
  './highstreet.js',
  './civic.js',
  './streetscape.js',
  './interiors.js',
  './windows.js',
  './khoni.js',
  './khonimap.js',
  './khonihomes.js',
  './yards.js',
  './nino7.js',
  './nextdoor.js',
  './across.js',
  './feast.js',
  './neighbours.js',
  './sayings.js',
  './presents.js',
  './tales.js',
  './yarns.js',
  './howfar.js',
  './khonisites.js',
  './khonicentre.js',
  './khonipark.js',
  './station.js',
  './landmarks.js',
  './arrival.js',
  './walks.js',
  './going.js',
  './legs.js',
  './thumbs.js',
  './wheel.js',
  './traffic.js',
  './vehicles.js',
  './strays.js',
  './birds.js',
  './meadow.js',
  './squares.js',
  './talk.js',
  './speech.js',
  './people.js',
  './bodies.js',
  './gait.js',
  './hair.js',
  './coachwork.js',
  './riders.js',
  './behind.js',
  './shoulder.js',
  './wares.js',
  './counter.js',
  './counter.css',
  './piano.js',
  './piano.css',
  './tunes.js',
  './reach.js',
  './recipes.js',
  './cook.js',
  './larder.js',
  './orchard.js',
  './cook.css',
  './counters.js',
  './khonirooms.js',
  './khonishops.js',
  './khonitown.js',
  './khoniway.js',
  './khonipublic.js',
  './athome.js',
  './everybody.js',
  './households.js',
  './homekit.js',
  './journey.js',
  './evening.js',
  './nameplate.js',
  './hive.js',
  './newyear.js',
  './midnight.js',
  './fireworks.js',
  './chichilaki.js',
  './offices.js',
  './scarecrow.js',
  './kiosks.js',
  './roomkit.js',
  './deeds.js',
  './fittings.js',
  './beasts.js',
  './paces.js',
  './pens.js',
  './raiders.js',
  './gale.js',
  './sounds.js',
  './steps.js',
  './folk.js',
  './townlook.js',
  './graphics.js',
  './daylight.js',
  './air.js',
  './picture.js',
  './surfaces.js',
  './sprigs.js',
  './trees.js',
  './turf.js',
  './weather.js',
  './lamps.js',
  './rain.js',
  './clouds.js',
  './mountains.js',
  './townmap.js',
  './plates.js',
  './marks.js',
  './blocks.js',
  './country.js',
  './outthere.js',
  './indoors.js',
  './furnish.js',
  './citizens.js',
  './land.js',
  './pace.js',
  './farmer.js',
  './garage.js',
  './crops.js',
  './farmyard.js',
  './longhouse.js',
  './privy.js',
  './plot.js',
  './ways.js',
  './assets.js',
  './vendor/three.module.js',
  './assets/manifest.json',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './door/female.webp',
  './door/male.webp',
  './door/tall.webp',
  './door/wide.webp',
];

/* And what only a machine with a graphics card has any use for, which is a good
   half of everything again: put by when the page says that it is one. */
const DRAWN = [
  './people/hers.bin',
  './people/theirs.bin',
  './people/skin.webp',
  './people/cloth.webp',
  './beasts/beasts.bin',
];

/* The models and three.js's own jsm modules are listed in
   assets/manifest.json rather than here, because tools/vendor.mjs writes that
   file and would otherwise be editing this one too. The models are under 2 MB
   all told (see docs/ART_BIBLE.md), which is what makes precaching the set
   reasonable rather than loading it lazily and losing the offline promise for
   anyone who hasn't walked past a cow yet. */
async function assetUrls() {
  try {
    const res = await fetch('./assets/manifest.json', { cache: 'no-cache' });
    if (!res.ok) return [];
    const manifest = await res.json();
    return [manifest.files, manifest.vendor].flatMap((l) => (Array.isArray(l) ? l : []));
  } catch {
    // An install that can't read the manifest still gets a playable shell.
    return [];
  }
}

/* As it is on the server now, and not as the browser has it from ten minutes ago. */
const asItIs = (what) => new Request(what, { cache: 'no-cache' });
/* And with a word on it that it is to be asked for each time. A browser has a memory of its
   own besides, and for those ten minutes gives a page what it gave the one before it, and
   nobody here is asked: a script of the last version, among those of this one. */
function toAsk(response) {
  const headers = new Headers(response.headers); headers.set('Cache-Control', 'no-cache');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
async function putBy(cache, url) {
  const response = await fetch(asItIs(url));
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  await cache.put(url, toAsk(response));
}
const numberOf = (name) => Number(/-v(\d+)$/.exec(name ?? '')?.[1] ?? 0);

/* The page that is open may be of a newer version than this worker: it came from the net,
   and its own worker is not there yet. Then all it asks for is fetched as well, and put
   by where that worker will look for it. Which version that is, is written down, for a
   worker is stopped whenever it has nothing to do. */
const WRITTEN = './newer-than-this';
let newer = null;
const whose = () => {
  newer ??= caches.open(CACHE_VERSION).then((own) => own.match(WRITTEN)).then((note) => note?.text() ?? null, () => null);
  return newer;
};
async function belongsTo(own, name) {
  newer = Promise.resolve(name);
  if (name) await own.put(WRITTEN, new Response(name)); else await own.delete(WRITTEN);
}
/* What is put by is fetched again behind it, in case it was put by wrong; but only for
   the minute after a page that was the same on the server as here. Later there may be
   something else on the server, and half of one version and half of another is worse
   than either. */
let same = 0;
const A_MINUTE = 60_000;

/** Which version a page says that it is of, in its first lines. */
async function versionOf(response) {
  const reader = response.body?.getReader(); const words = new TextDecoder();
  let [text, says] = ['', null];
  while (reader && !says && text.length < 2000) {
    const { done, value } = await reader.read();
    if (done) break;
    text += words.decode(value, { stream: true });
    says = /data-version="(v\d+)"/.exec(text);
  }
  reader?.cancel().catch(() => {});
  return says && `farm-life-3d-${says[1]}`;
}

/* A page: from the net, so that what is new is there on the first visit after it; and
   what was put by if there is no net, or none to speak of. */
const PATIENCE = 6000;
async function pageFor(request) {
  const own = await caches.open(CACHE_VERSION);
  const net = (async () => {
    const response = await fetch(new Request(request.url, { cache: 'no-cache', redirect: 'manual' }));
    if (response.status >= 500) throw new Error(`the server says ${response.status}`);
    const name = await versionOf(response.clone());
    const ahead = numberOf(name) > numberOf(CACHE_VERSION);
    if (response.ok && (ahead || name === CACHE_VERSION)) await (ahead ? await caches.open(name) : own).put(request, response.clone()).catch(() => {});
    return { response, name, ahead };
  })();
  const got = await Promise.race([net.catch(() => null), new Promise((r) => { setTimeout(r, PATIENCE, null); })]);
  const kept = !got && ((await own.match(request)) || (await own.match('./index.html')));
  if (kept) { await belongsTo(own, null); return kept; }
  const { response, name, ahead } = got ?? (await net);
  if (name === CACHE_VERSION) same = Date.now();
  await belongsTo(own, ahead ? name : null);
  return response;
}

/* And everything else: from what was put by with this version; or, for a page that is
   newer than this, with that one. */
async function thingFor(request) {
  const name = await whose();
  const cache = await caches.open(name ?? CACHE_VERSION);
  const hit = await cache.match(request);
  if (hit && (name || Date.now() - same > A_MINUTE)) return hit;
  const network = fetch(asItIs(request)).then((response) => {
    const out = toAsk(response);
    if (response.ok) cache.put(request, out.clone()).catch(() => {});
    return out;
  });
  if (hit) { network.catch(() => {}); return hit; }
  // Most things are the same in two versions: better the last one's than none.
  return network.catch(async (e) => { const old = await caches.match(request); if (old) return old; throw e; });
}

/* It is all fetched, and then this waits. Whoever is playing goes on with the version
   that they began with, all of it, until their page says that it may take over. */
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      const urls = [...SHELL, ...(await assetUrls())];
      // Individually, so one failed entry cannot abort the whole install.
      await Promise.allSettled(urls.map((url) => putBy(cache, url)));
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'take over') { event.waitUntil(self.skipWaiting()); return; }
  if (event.data !== 'drawn') return;
  event.waitUntil(caches.open(CACHE_VERSION).then((cache) => Promise.allSettled(
    DRAWN.map(async (url) => (await cache.match(url)) || putBy(cache, url)),
  )));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_VERSION && numberOf(k) <= numberOf(CACHE_VERSION)).map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(request.mode === 'navigate' ? pageFor(request) : thingFor(request));
});
