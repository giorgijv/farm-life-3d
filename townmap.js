/* townmap.js — the little map in the corner, and the name of the street.
 *
 * Khoni is too big to know by heart on a first visit and has a hundred
 * corners that look alike, so while she is there the corner of the picture
 * carries a map: the traced streets, drawn the way up the map they came from
 * is, with her on it. Pressing it opens the whole town.
 *
 * It is a button, in the page rather than in the picture, so it can be
 * reached with a keyboard and has a name; and the street she is on is said as
 * well as shown. The town is drawn once, on a canvas nobody sees. After that
 * a frame costs one copy of a small piece of it and one arrow.
 */
const INK = {
  land: '#e9e4d3', street: '#ffffff', edge: '#c9c1ab', main: '#f4c95d', mainEdge: '#c9982f',
  green: '#a9d48f', building: '#cdbfa5', her: '#d8433b', car: '#2f6fd0', text: '#4a4232', place: '#8a3f2a',
};
const PX = 5; // canvas pixels to a unit of the town

export function buildTownMap({ host, streets, labels, onPlace = null }) {
  const { bounds } = streets;
  const PAD = 14;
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

  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'townMap';
  button.className = 'town-map';
  button.hidden = true;
  const view = document.createElement('canvas');
  button.appendChild(view);
  host.appendChild(button);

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
    button.setAttribute('aria-label', open ? 'Close the map of Khoni' : 'Open the map of Khoni');
    feet.hidden = !open || !onPlace;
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
    if (open && e.detail > 0 && !cross && onPlace && placeAt) onPlace(...placeAt(x, y));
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
  let marked = [];
  let shown = null;
  let shownUntil = 0;

  return {
    drawSheet,
    /** Shows the map, or puts it away. */
    show(on) {
      if (button.hidden === !on) return;
      button.hidden = !on;
      if (!on) { setOpen(false); street.hidden = true; shown = null; }
    },
    isOpen: () => open,
    /** Where in the town a point on it is, in pixels from its corner. */
    placeAt: (x, y) => placeAt?.(x, y) ?? null,
    /** And the other way about. */
    onIt: (x, z) => onIt?.(x, z) ?? null,
    /** Once a frame: her, the car, which way she faces, and any marks —
        [{ x, z, ink }] — worth finding. */
    draw({ x, z, heading, car, marks = [] }) {
      if (button.hidden) return;
      marked = marks;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(button.clientWidth * dpr);
      const h = Math.round(button.clientHeight * dpr);
      if (!w || !h) return;
      if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
      const ctx = view.getContext('2d');
      ctx.fillStyle = INK.land;
      ctx.fillRect(0, 0, w, h);
      /* Closed, the sixty-odd units round her; open, the whole town. */
      const scale = open ? Math.min(w / sheet.width, h / sheet.height) : w / (66 * PX);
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
        for (const l of labels) {
          if (l.when && !l.when()) continue; // a house, once she knows whose it is
          ctx.font = `600 ${Math.round((l.small ? 9.5 : 11.5) * dpr)}px sans-serif`;
          ctx.fillStyle = l.place ? INK.place : INK.text;
          ctx.save();
          ctx.translate(px(l.x), pz(l.z) - (l.up ?? 0) * dpr);
          ctx.rotate(l.turn ?? 0);
          ctx.lineWidth = 3 * dpr;
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.strokeText(l.text, 0, 0);
          ctx.fillText(l.text, 0, 0);
          ctx.restore();
        }
      }
      /* Off the edge of the small map, a mark waits at the edge, on the side
         it is to be found. */
      for (const m of marks) {
        const rim = 11 * dpr;
        const [dx, dz] = [px(m.x) - w / 2, pz(m.z) - h / 2];
        const k = Math.min(1, (w / 2 - rim) / Math.max(1, Math.abs(dx)), (h / 2 - rim) / Math.max(1, Math.abs(dz)));
        dot(ctx, w / 2 + dx * k, h / 2 + dz * k, (k < 1 ? 5 : 6) * dpr, m.ink);
      }
      if (car) dot(ctx, px(car.x), pz(car.z), 3.4 * dpr, INK.car);
      ctx.save();
      ctx.translate(px(x), pz(z));
      ctx.rotate(Math.PI - heading);
      const r = 7 * dpr;
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.72, r * 0.8); ctx.lineTo(0, r * 0.4); ctx.lineTo(-r * 0.72, r * 0.8);
      ctx.closePath();
      ctx.fillStyle = INK.her;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 * dpr;
      ctx.stroke();
      ctx.fill();
      ctx.restore();
      if (open) cross(ctx, w - 26 * dpr, 26 * dpr, dpr);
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
    state: () => ({ hidden: button.hidden, open, street: street.hidden ? null : street.textContent, marks: marked }),
  };
}
