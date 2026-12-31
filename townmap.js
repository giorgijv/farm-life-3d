/* townmap.js — the little map in the corner, and the name of the street.
 *
 * Khoni is too big to know by heart on a first visit and has a hundred
 * corners that look alike, so the corner of the picture
 * carries a map: the traced streets, drawn the way up the map they came from
 * is, with her on it, which way she is going, where she has just come from, a
 * pin where her car stands, and a mark each for the farm house and the bazaar. Pressing it opens the whole of it. Out of town it is the
 * country round Farm City instead.
 *
 * It is a button, in the page rather than in the picture, so it can be
 * reached with a keyboard and has a name; and the street she is on is written under it as
 * well. Each of the two is drawn once, on a canvas nobody sees. After that
 * a frame costs one copy of a small piece of it, one arrow and a pin.
 */
import { PARK_NAME, streetName } from './khonimap.js';

const INK = {
  land: '#e9e4d3', street: '#ffffff', edge: '#c9c1ab', main: '#f4c95d', mainEdge: '#c9982f',
  green: '#a9d48f', building: '#cdbfa5', her: '#d8433b', car: '#2f6fd0', text: '#4a4232', place: '#8a3f2a',
};

/* Which way somebody is going, in eighths of the way round from north by east; and in
   words. On the line between two it is whichever it was, or it would be the one and the
   other as she walks. */
export const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export function windOf(heading, north, was = null) {
  const [x, z] = [Math.sin(heading), Math.cos(heading)];
  const k = (Math.atan2(z * north.x - x * north.z, x * north.x + z * north.z) / (Math.PI / 4) + 8) % 8;
  if (was !== null && Math.abs(((k - was + 12) % 8) - 4) < 0.65) return was;
  return Math.round(k) % 8;
}

/** What goes on the map: every street, the longest first, with all the places it
    could be written at, `at`: along itself, the way it runs there, from the middle of its
    longest stretch outwards; and the places there are to find. */
export function mapLabels(streets, places = []) {
  const runs = new Map();
  for (const e of streets.edges) if (e.name && !e.beyond) runs.set(e.name, [...runs.get(e.name) ?? [], e]);
  const out = [];
  for (const [key, run] of runs) {
    const at = run.sort((a, b) => b.length - a.length).flatMap(({ samples: list }) => {
      const mid = (list.length - 1) / 2;
      return list.filter((_, i) => i % 3 === Math.floor(mid) % 3).sort((a, b) => Math.abs(a.s - list[Math.floor(mid)].s) - Math.abs(b.s - list[Math.floor(mid)].s));
    }).map((s) => { const turn = Math.atan2(-s.nx, s.nz); return { x: s.x, z: s.z, turn: turn > Math.PI / 2 ? turn - Math.PI : turn < -Math.PI / 2 ? turn + Math.PI : turn }; });
    const { en, ours } = streetName(key);
    out.push({ text: en, key, ...at[0], at, small: true, lane: !!ours, long: run.reduce((a, e) => a + e.length, 0) });
  }
  const hers = ['gogebashvili', 'nino']; // her own before any, and then the one behind it
  out.sort((a, b) => hers.indexOf(b.key) - hers.indexOf(a.key) || a.lane - b.lane || b.long - a.long);
  const first = out.splice(0, 3); // those and the longest, which is the main road: before the places, that find room round them
  const park = streets.greens.park;
  const mid = (i) => park.reduce((a, p) => a + p[i], 0) / park.length;
  out.unshift({ text: PARK_NAME.en, x: mid(0), z: mid(1), small: true });
  return [...first, ...places.map((p) => ({ text: p.label, x: p.x, z: p.z, up: p.up ? 11 : -11, small: true, place: true, when: p.when })), ...out];
}

/** The one or the other of them on paper: what there is and how big it is, and what is
    written on it. `reach` is how much of it there is on the small one. */
function onPaper({ streets, labels, north, reach, called, PX = 2.4 /* canvas pixels to a metre */, PAD = 14 }) {
  const { bounds } = streets;
  const sheet = document.createElement('canvas');
  sheet.width = Math.round((bounds.maxX - bounds.minX + PAD * 2) * PX);
  sheet.height = Math.round((bounds.maxZ - bounds.minZ + PAD * 2) * PX);
  const X = (x) => (x - bounds.minX + PAD) * PX;
  const Z = (z) => (z - bounds.minZ + PAD) * PX;

  function drawSheet(buildings = []) {
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = INK.land;
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.fillStyle = INK.green;
    for (const poly of Object.values(streets.greens)) {
      ctx.beginPath();
      poly.forEach(([x, z], i) => (i ? ctx.lineTo(X(x), Z(z)) : ctx.moveTo(X(x), Z(z))));
      ctx.fill();
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const wide = (e) => e.cls === 'main' || e.cls === 'highway';
    const road = (e, width, ink) => {
      ctx.strokeStyle = ink;
      ctx.lineWidth = width * PX;
      ctx.beginPath();
      e.samples.forEach((s, i) => (i ? ctx.lineTo(X(s.x), Z(s.z)) : ctx.moveTo(X(s.x), Z(s.z))));
      ctx.stroke();
    };
    // Every edge first and then every road, so no road's edge crosses another.
    for (const e of streets.edges) road(e, e.half * 2 + 1.4, wide(e) ? INK.mainEdge : INK.edge);
    for (const e of streets.edges) if (!wide(e)) road(e, e.half * 2, INK.street);
    for (const e of streets.edges) if (wide(e)) road(e, e.half * 2, INK.main);
    ctx.fillStyle = INK.building;
    for (const b of buildings) {
      ctx.save();
      ctx.translate(X(b.x), Z(b.z));
      ctx.rotate(-b.yaw);
      ctx.fillRect(-b.w * PX / 2, -b.d * PX / 2, b.w * PX, b.d * PX);
      ctx.restore();
    }
  }
  drawSheet();
  return { sheet, bounds, PAD, PX, X, Z, drawSheet, labels, north, reach, called };
}

/** Outside the town, for `country` below: the roads there are, which are named after where
    they go, and whatever stands by them that is as big as a stall. */
const ROADS = { market: 'Road to the market', house: 'Road to the Country House', villa: 'Road to the Villa', city: 'Road to Farm City', 'high-street': 'High Street', 'town-road': 'Road to Farm City', khoni: 'Road to Khoni' };
export function countryMap({ routes, half, boxes, places, squares, north }) {
  const bounds = { minX: -36, maxX: 47, minZ: -45, maxZ: 46 };
  const { market, khoni, city, house, villa, hall } = places;
  const label = (p, text, up) => ({ text, x: p.at[0], z: p.at[1], up, small: true, place: true });
  return {
    streets: { bounds, greens: {}, edges: routes.map((r) => ({ cls: ['market', 'khoni'].includes(r.id) ? 'main' : 'street', half, samples: r.samples })) },
    labels: [label(market, 'Market', -11), label(khoni, 'To Khoni', 11), label(city, 'Farm City', 11), label(hall, 'City Hall', 11), label(house, house.label, 11), label(villa, villa.label, 11)],
    north, reach: 64, PX: 5, PAD: 4, called: 'the country',
    buildings: () => boxes().filter((b) => b.id !== 'stair' && Math.min(b.maxX - b.minX, b.maxZ - b.minZ) > 1.6).map((b) => ({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2, w: b.maxX - b.minX, d: b.maxZ - b.minZ, yaw: 0 })),
    /** What to call where somebody is, out there. */
    nameOf: (x, z, road) => squares.find((s) => Math.hypot(s.x - x, s.z - z) < s.r)?.name ?? ROADS[road] ?? '',
  };
}

/** `country` is the same for outside the town: its roads as `streets`, what stands there,
    and what it is called. */
export function buildTownMap({ host, streets, labels, north, country = null, onPlace = null }) {
  const papers = { khoni: onPaper({ streets, labels, north, reach: 120, called: 'Khoni' }), country: country && onPaper({ reach: 64, ...country }) };
  let on = papers.khoni;

  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'townMap';
  button.className = 'town-map';
  button.hidden = true;
  const view = document.createElement('canvas');
  button.appendChild(view);
  host.appendChild(button);
  /* Under it, for as long as it is there: the street, which way she is going, and how
     far off her car is. A reader of the page has the street from the line below, once. */
  const here = document.createElement('span');
  here.className = 'where-now';
  here.setAttribute('aria-hidden', 'true');
  const [hereStreet, hereWay] = [document.createElement('b'), document.createElement('span')];
  here.append(hereStreet, hereWay);
  button.appendChild(here);
  let wind = null; let askedAt = -1e9;

  const street = document.createElement('p');
  street.className = 'street-name';
  street.id = 'streetName';
  street.setAttribute('role', 'status');
  street.hidden = true;
  host.appendChild(street);

  let open = false;
  function setOpen(next) {
    open = next;
    button.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', `${open ? 'Close' : 'Open'} the map of ${on.called}`);
    button.classList.toggle('wide', on === papers.country);
    feet.hidden = !open || !onPlace || on !== papers.khoni;
  }
  /* Open, a place on it that is touched is somewhere to go; and the corner with
     the cross in it, or a key, or anywhere there is no going to, puts it away. */
  const feet = document.createElement('span');
  feet.className = 'map-feet';
  feet.textContent = 'Touch where you want to go';
  button.appendChild(feet);
  let placeAt = null; let onIt = null;
  setOpen(false);
  button.addEventListener('click', (e) => {
    const b = view.getBoundingClientRect();
    const [x, y] = [e.clientX - b.left, e.clientY - b.top];
    const cross = x > b.width - 52 && y < 52;
    if (open && e.detail > 0 && !cross && onPlace && placeAt && on === papers.khoni) onPlace(...placeAt(x, y));
    setOpen(!open);
  });
  button.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) setOpen(false); });

  const dot = (ctx, x, y, r, ink) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, r + 1.6, 0, 7); ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  };

  function cross(ctx, x, y, dpr) {
    ctx.fillStyle = 'rgba(50, 40, 28, 0.82)';
    ctx.beginPath(); ctx.arc(x, y, 16 * dpr, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6 * dpr;
    ctx.lineCap = 'round';
    const r = 5.4 * dpr;
    ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke();
  }
  /* A pin: its point is on the spot, and what it is about is in its head, the right way
     up however it leans. `r` is how big the head is. */
  function pin(ctx, x, y, r, lean, dpr) {
    const [high, a] = [r * 1.75, Math.acos(1 / 1.75)];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, -high, r, Math.PI / 2 + a, Math.PI / 2 - a); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.lineWidth = 3 * dpr; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.fillStyle = INK.car; ctx.fill();
    ctx.translate(0, -high); ctx.rotate(-lean);
    // A car from the side: the roof, the body, and a wheel at either end.
    const u = r / 10; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(-3.6 * u, -0.6 * u); ctx.lineTo(-2.2 * u, -4 * u); ctx.lineTo(2.2 * u, -4 * u); ctx.lineTo(3.9 * u, -0.6 * u); ctx.closePath(); ctx.fill();
    ctx.fillRect(-6 * u, -1 * u, 12 * u, 3.6 * u);
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 3.3 * u, 2.7 * u, 1.7 * u, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  /* The two places one is always on the way to: a disc, and on it a house or a stall with an
     awning. With a ring round it, of the ink of an errand, that is where she is wanted. */
  const SPOTS = { home: { ink: '#d9731f', says: 'Farm house' }, bazaar: { ink: '#2f8f4e', says: 'Bazaar' } };
  function badge(ctx, kind, x, y, r, dpr, ring) {
    const disc = (rr, ink) => { ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(0, 0, rr, 0, 7); ctx.fill(); };
    const poly = (...p) => { ctx.beginPath(); p.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fill(); };
    const { ink } = SPOTS[kind];
    ctx.save(); ctx.translate(x, y);
    if (ring) disc(r + 4 * dpr, ring);
    disc(r + 1.6 * dpr, '#ffffff'); disc(r, ink);
    ctx.scale(r / 10, r / 10); ctx.fillStyle = '#ffffff';
    if (kind === 'home') { poly([-7, 0.2], [0, -6.6], [7, 0.2]); ctx.fillRect(-4.8, -0.4, 9.6, 6); ctx.fillStyle = ink; ctx.fillRect(-1.4, 1.6, 2.8, 4); } else {
      poly([-5.2, -5.8], [5.2, -5.8], [7, -1.4], [-7, -1.4]); for (const c of [-4.67, 0, 4.67]) { ctx.beginPath(); ctx.arc(c, -1.4, 2.33, 0, Math.PI); ctx.fill(); }
      ctx.fillRect(-5.6, 0, 1.4, 6); ctx.fillRect(4.2, 0, 1.4, 6); ctx.fillRect(-5.6, 2.8, 11.2, 1.7);
    }
    ctx.restore();
  }
  /* Something said beside something, on the big one. Never off the edge of it. */
  function tag(ctx, text, x, y, ink, dpr, w) {
    ctx.font = `700 ${11.5 * dpr}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const long = ctx.measureText(text).width / 2 + 7 * dpr; const cx = Math.max(long + 4 * dpr, Math.min(w - long - 4 * dpr, x));
    ctx.fillStyle = ink; ctx.beginPath(); ctx.roundRect(cx - long, y - 9.5 * dpr, long * 2, 19 * dpr, 9.5 * dpr); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillText(text, cx, y + 0.5 * dpr);
  }
  /* Where she has been, a little way back: and not across from one place to another. */
  const been = [];
  function goes(x, z, far) {
    const last = been.at(-1);
    if (last && Math.hypot(last[0] - x, last[1] - z) > 12) been.length = 0;
    if (!last || !been.length || Math.hypot(last[0] - x, last[1] - z) > far) been.push([x, z]);
    if (been.length > 18) been.shift();
  }
  let round = false; let shownCar = null; let shownSpots = []; const signs = []; let dots = 1;
  let marked = [];
  let written = {}; // where the names go, on a map of this size
  let shown = null;
  let shownUntil = 0;

  return {
    drawSheet: papers.khoni.drawSheet,
    /** Shows the map of the town, or the one of the country, if there is one. */
    show(inTown) {
      const to = inTown ? papers.khoni : papers.country;
      if (button.hidden === !to && (!to || on === to)) return;
      button.hidden = !to;
      if (to) on = to;
      if (to && to === papers.country) to.drawSheet(country.buildings()); // Farm City is not put up before somebody goes there
      been.length = 0; wind = null; askedAt = -1e9; written = {};
      setOpen(false); street.hidden = true; shown = null;
    },
    isOpen: () => open,
    /** Where in the town a point on it is, in pixels from its corner. */
    placeAt: (x, y) => placeAt?.(x, y) ?? null,
    /** And the other way about. */
    onIt: (x, z) => onIt?.(x, z) ?? null,
    /** Four times a second: the lines under it. `place` is what the street is called. */
    where({ x, z, heading, car, place, now }) {
      if (button.hidden || now - askedAt < 250) return;
      askedAt = now;
      wind = windOf(heading, on.north, wind);
      const far = car ? Math.hypot(car.x - x, car.z - z) : 0;
      const [a, b] = [place ?? '', `${WINDS[wind]}${far > 12 ? ` · car ${far < 100 ? Math.round(far / 5) * 5 : Math.round(far / 10) * 10} m` : ''}`];
      if (hereStreet.textContent !== a) hereStreet.textContent = a;
      if (hereWay.textContent !== b) hereWay.textContent = b;
    },
    /** Once a frame: her, the car, which way she faces, any marks — [{ x, z, ink }] — worth
        finding, and the `spots` that are always on it: [{ kind, x, z, side }], and to which side
        of it that is said on the big one. */
    draw({ x, z, heading, car, marks = [], spots = [], wheels = false }) {
      if (button.hidden) return;
      const { sheet, bounds, PAD, PX, X, Z, labels } = on;
      marked = marks;
      goes(x, z, wheels ? 4 : 2);
      const dpr = Math.min(window.devicePixelRatio || 1, 2); dots = dpr;
      const w = Math.round(button.clientWidth * dpr);
      const h = Math.round(button.clientHeight * dpr);
      if (!w || !h) return;
      if (view.width !== w || view.height !== h) { view.width = w; view.height = h; round = getComputedStyle(view).borderTopLeftRadius.endsWith('%'); }
      const ctx = view.getContext('2d');
      ctx.fillStyle = INK.land;
      ctx.fillRect(0, 0, w, h);
      /* Closed, as far round her as the next few corners are; open, the whole town. */
      const scale = open ? Math.min(w / sheet.width, h / sheet.height) : w / (on.reach * PX);
      const cx = open ? sheet.width / 2 : X(x);
      const cz = open ? sheet.height / 2 : Z(z);
      const px = (vx) => (X(vx) - cx) * scale + w / 2;
      const pz = (vz) => (Z(vz) - cz) * scale + h / 2;
      onIt = (vx, vz) => [px(vx) / dpr, pz(vz) / dpr];
      placeAt = (x, y) => [((x * dpr - w / 2) / scale + cx) / PX + bounds.minX - PAD, ((y * dpr - h / 2) / scale + cz) / PX + bounds.minZ - PAD];
      ctx.drawImage(sheet, w / 2 - cx * scale, h / 2 - cz * scale, sheet.width * scale, sheet.height * scale);
      if (open) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        const shows = labels.filter((l) => !l.when || l.when()); // a house, once she knows whose it is
        const font = (l) => `600 ${Math.round((l.lane ? 8 : l.small ? 9.5 : 11.5) * dpr)}px sans-serif`;
        /* What is said of the two places and of her car: each over what it is about, and over the
           other one where two are together, as they are when the car is at home. The bazaar's is beside it. */
        signs.length = 0;
        if (car) signs.push({ x: px(car.x), y: pz(car.z) - 18 * dpr, long: 12 * dpr, high: 18 * dpr }); // the pin itself, and the two discs
        signs.push(...spots.map((s) => ({ x: px(s.x), y: pz(s.z), long: 12 * dpr, high: 12 * dpr })));
        const sign = (text, x0, y0, ink, side = 0) => {
          ctx.font = `700 ${11.5 * dpr}px sans-serif`; const long = ctx.measureText(text).width / 2 + 7 * dpr; const high = 9.5 * dpr;
          const x1 = Math.max(long + 4 * dpr, Math.min(w - long - 4 * dpr, x0 + side * (long + 15 * dpr))); let y1 = y0;
          while (signs.some((s) => Math.abs(s.x - x1) < s.long + long && Math.abs(s.y - y1) < s.high + high + dpr)) y1 -= 2 * dpr;
          signs.push({ text, x: x1, y: y1, long, high, ink });
        };
        if (car) sign('Your car', px(car.x), pz(car.z) - 46 * dpr, INK.car);
        for (const { kind, x: sx, z: sz, side } of spots) sign(SPOTS[kind].says, px(sx), pz(sz) - (side ? 0 : 25 * dpr), SPOTS[kind].ink, side);
        const key = `${w} ${h} ${shows.length} ${signs.map((s) => [s.x, s.y].map(Math.round)).join(' ')}`;
        if (written.key !== key) {
          /* Nothing is written over anything else, nor over the edge. A street that
             finds no room for it along the whole of itself goes without; a place is
             written above it or below, or beside it, wherever there is most room. */
          const taken = [[w - 26 * dpr, 26 * dpr], [26 * dpr, 26 * dpr], ...signs.flatMap(({ x: a, y: b, long, high }) => { const [m, n] = [long, high].map((v) => Math.ceil(v / (9 * dpr))); return Array.from({ length: (m + 1) * (n + 1) }, (_, i) => [a + long * ((i % (m + 1)) * 2 / m - 1), b + (high - 4 * dpr) * (Math.floor(i / (m + 1)) * 2 / n - 1)]); })]; const boxes = [];
          const beside = (l, long) => {
            const [x, y] = [px(l.x), pz(l.z)]; const side = l.up < 0 ? 1 : -1; const [step, high] = [11 * dpr, 6 * dpr]; let best = null;
            for (const [i, [a, b]] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0.4, 1], [-0.4, 1], [0.4, -1], [-0.4, -1], [0.8, 1], [-0.8, 1], [0.8, -1], [-0.8, -1], [0, 2], [0, -2], [0.5, 2], [-0.5, 2], [0.5, -2], [-0.5, -2], ...[1, -1].flatMap((b) => [1.6, -1.6, 2.4, -2.4].map((a) => [a, b])), [-1.7, 0], [1.7, 0], [0, -3], [-1, -3], [1, -3], [0, 3], [-1, 3], [1, 3]].entries()) {
              const [u, v] = [Math.max(long + 3 * dpr, Math.min(w - long - 3 * dpr, x + a * (long + 9 * dpr))), y + b * side * step];
              const over = boxes.reduce((n, [c, d, far]) => n + Math.max(0, long + far + 8 * dpr - Math.abs(c - u)) * Math.max(0, high * 2 - Math.abs(d - v)), 0)
                + taken.filter(([c, d]) => Math.abs(c - u) < long + 6 * dpr && Math.abs(d - v) < 10 * dpr).length * 90 * dpr + i * 0.01;
              if (!best || over < best[0]) best = [over, u, v];
              if (over < 1) break;
            }
            boxes.push([best[1], best[2], long]); return [best[1], best[2], 0];
          };
          written = { key, list: [] };
          for (const l of shows) {
            ctx.font = font(l);
            const long = ctx.measureText(l.text).width / 2;
            const n = Math.ceil(long / (6 * dpr));
            if (l.at && long * 2 > l.long * scale * PX * (l.lane ? 1.1 : 1.7)) continue; // longer than the street is
            for (const [at, near] of l.at ? [9, ...(l.lane ? [] : [8])].flatMap((r) => l.at.map((s) => [s, r * dpr])) : [[l, 0]]) { // a street proper has a second try, a little closer in
              const [x0, y0, turn] = l.at ? [px(at.x), pz(at.z), at.turn] : beside(l, long);
              const spots = Array.from({ length: 2 * n + 1 }, (_, i) => [x0 + Math.cos(turn) * long * (i / n - 1), y0 + Math.sin(turn) * long * (i / n - 1)]);
              if (near && spots.some(([a, b]) => a < 0 || a > w || b < 0 || b > h || taken.some(([c, d]) => Math.abs(a - c) < near && Math.abs(b - d) < near))) continue;
              taken.push(...spots);
              written.list.push({ l, x: x0, y: y0, turn, spots });
              break;
            }
          }
        }
        for (const { l, x: x0, y: y0, turn } of written.list) {
          ctx.font = font(l);
          ctx.fillStyle = l.place ? INK.place : INK.text;
          ctx.save();
          ctx.translate(x0, y0);
          ctx.rotate(turn);
          ctx.lineWidth = 3 * dpr;
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.strokeText(l.text, 0, 0);
          ctx.fillText(l.text, 0, 0);
          ctx.restore();
        }
      }
      /* Off the edge of the small map, a mark waits at the edge, on the side
         it is to be found. */
      const edge = (dx, dz, rim) => { const d = Math.max(1e-6, Math.hypot(dx, dz)); return round ? w / 2 - rim : Math.min((w / 2 - rim) / Math.max(1e-6, Math.abs(dx) / d), (h / 2 - rim) / Math.max(1e-6, Math.abs(dz) / d)); }; // how far off that is, that way
      const held = (dx, dz, rim) => Math.min(1, edge(dx, dz, rim) / Math.max(1e-6, Math.hypot(dx, dz)));
      /* Her car: where the point of its pin is, and how it leans. From off the small one it
         leans out over the edge, on the side that the car is to be found. */
      shownCar = null; let pinned = null; const head = (open ? 12 : w < 115 * dpr ? 8 : 9) * dpr;
      if (car) {
        const [dx, dz] = [px(car.x) - w / 2, pz(car.z) - h / 2]; const off = Math.hypot(dx, dz);
        const rim = 5 * dpr; const k = open ? 1 : held(dx, dz, rim);
        const lean = open || off < 1 ? 0 : Math.atan2(-dx, dz) * Math.max(0, Math.min(1, 1 - (edge(dx, dz, rim) - off) / (26 * dpr)));
        pinned = [w / 2 + dx * k, h / 2 + dz * k, lean]; shownCar = { x: pinned[0] / dpr, y: pinned[1] / dpr, held: k < 1, lean };
      }
      /* The house and the bazaar. At the edge each keeps clear of what is there already, a
         little way round: of the car's pin, the letter for north, and the other of the two. */
      const size = (open ? 11 : w < 115 * dpr ? 7.5 : 9) * dpr; const north = edge(on.north.x, on.north.z, 9 * dpr);
      const busy = open ? [] : [[w / 2 + on.north.x * north, h / 2 + on.north.z * north, 6 * dpr]];
      if (pinned) busy.push([pinned[0] + Math.sin(pinned[2]) * head * 1.75, pinned[1] - Math.cos(pinned[2]) * head * 1.75, head]);
      shownSpots = spots.map(({ kind, x: sx, z: sz, side }) => {
        const [dx, dz] = [px(sx) - w / 2, pz(sz) - h / 2]; const rim = size + 3 * dpr; const far = !open && held(dx, dz, rim) < 1;
        let at = [w / 2 + dx, h / 2 + dz];
        if (far) for (let i = 0; i < 28; i += 1) {
          const a = Math.atan2(dz, dx) + Math.ceil(i / 2) * (i % 2 ? 0.1 : -0.1); const [c, s] = [Math.cos(a), Math.sin(a)]; const d = edge(c, s, rim); const p = [w / 2 + c * d, h / 2 + s * d];
          if (!i) at = p; // if there is no room anywhere
          if (busy.every(([bx, by, r]) => Math.hypot(p[0] - bx, p[1] - by) > r + size + dpr)) { at = p; break; }
        }
        busy.push([...at, size]);
        return { kind, side, x: at[0], y: at[1], held: far, ring: null };
      });
      for (const m of marks) {
        const [dx, dz] = [px(m.x) - w / 2, pz(m.z) - h / 2];
        const k = held(dx, dz, 11 * dpr);
        // Where one of those is, it has a ring round it and no dot on it.
        const same = shownSpots.find((s, i) => Math.hypot(px(spots[i].x) - px(m.x), pz(spots[i].z) - pz(m.z)) < (s.held && k < 1 ? 30 : 10) * dpr);
        if (same) { same.ring = m.ink; continue; }
        dot(ctx, w / 2 + dx * k, h / 2 + dz * k, (k < 1 ? 5 : 6) * dpr, m.ink);
      }
      for (const s of shownSpots) {
        badge(ctx, s.kind, s.x, s.y, size, dpr, s.ring);
        s.x /= dpr; s.y /= dpr;
      }
      // Which way north is, at the edge of the small one and in a corner of the other.
      ctx.save();
      const [nx, nz] = open ? [26 * dpr - w / 2, 26 * dpr - h / 2] : [on.north.x, on.north.z].map((v) => v * edge(on.north.x, on.north.z, 9 * dpr));
      ctx.translate(w / 2 + nx, h / 2 + nz);
      if (open) { ctx.fillStyle = 'rgba(255, 250, 240, 0.92)'; ctx.beginPath(); ctx.arc(0, 0, 16 * dpr, 0, 7); ctx.fill(); }
      if (open) { ctx.save(); ctx.rotate(Math.atan2(on.north.x, -on.north.z)); ctx.fillStyle = INK.her; ctx.beginPath(); ctx.moveTo(0, -15 * dpr); ctx.lineTo(4 * dpr, -9 * dpr); ctx.lineTo(-4 * dpr, -9 * dpr); ctx.fill(); ctx.restore(); }
      ctx.font = `800 ${12 * dpr}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.lineWidth = 3 * dpr; ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'; ctx.strokeText('N', 0, 0.5 * dpr); ctx.fillStyle = INK.text; ctx.fillText('N', 0, 0.5 * dpr);
      ctx.restore();
      been.forEach(([a, b], i) => {
        ctx.globalAlpha = (0.65 * (i + 1)) / been.length; ctx.fillStyle = INK.her;
        ctx.beginPath(); ctx.arc(px(a), pz(b), 1.7 * dpr, 0, 7); ctx.fill();
      });
      ctx.globalAlpha = 1;
      /* What she sees, as a light in front of her. */
      ctx.save();
      ctx.translate(px(x), pz(z));
      ctx.rotate(Math.PI - heading);
      const far = (open ? 40 : 34) * dpr; const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, far);
      glow.addColorStop(0, 'rgba(216, 67, 59, 0.62)'); glow.addColorStop(1, 'rgba(216, 67, 59, 0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, far, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); ctx.fill();
      ctx.restore();
      if (pinned) pin(ctx, pinned[0], pinned[1], head, pinned[2], dpr);
      if (open) for (const s of signs) if (s.text) tag(ctx, s.text, s.x, s.y, s.ink, dpr, w);
      ctx.save();
      ctx.translate(px(x), pz(z));
      ctx.rotate(Math.PI - heading);
      const r = (open ? 12 : 10) * dpr;
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.72, r * 0.8); ctx.lineTo(0, r * 0.4); ctx.lineTo(-r * 0.72, r * 0.8);
      ctx.closePath();
      ctx.fillStyle = INK.her;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 * dpr;
      ctx.stroke();
      ctx.fill();
      ctx.restore();
      if (open) {
        tag(ctx, 'You', px(x), pz(z) + 27 * dpr, INK.her, dpr, w);
        cross(ctx, w - 26 * dpr, 26 * dpr, dpr);
        ctx.font = `${7.5 * dpr}px sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillStyle = INK.text;
        if (on === papers.khoni) ctx.fillText('Street names © OpenStreetMap contributors', 10 * dpr, h - 7 * dpr);
      }
    },
    /** The name of where she is, for a few seconds each time it changes. */
    name(place, now) {
      if (place && place.id !== shown) {
        shown = place.id;
        shownUntil = now + 4500;
        street.textContent = '';
        const ka = document.createElement('span');
        ka.lang = 'ka';
        ka.textContent = place.ka;
        const en = document.createElement('span');
        en.textContent = place.en;
        street.append(ka, en);
        street.hidden = false;
      }
      if (!street.hidden && now > shownUntil) street.hidden = true;
    },
    state: () => ({ hidden: button.hidden, open, of: on.called, here: [hereStreet.textContent, hereWay.textContent], wind: wind === null ? null : WINDS[wind], car: shownCar, spots: shownSpots, signs: open ? signs.filter((s) => s.text).map((s) => ({ ...s, x: s.x / dots, y: s.y / dots, long: s.long / dots, high: s.high / dots })) : [], dots, been: been.length, round, street: street.hidden ? null : street.textContent, marks: marked, names: (written.list ?? []).map((e) => e.l.text), written: (written.list ?? []).map(({ l, spots }) => ({ text: l.text, street: !!l.at, spots })) }),
  };
}
