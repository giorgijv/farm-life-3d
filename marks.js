/* marks.js — which thing it is.
 *
 * The large button says "Harvest", and there may be three beds she could be
 * standing at. So there is a mark on the one it is about: round a bed four
 * corners that lie on its edge, over anything else a small arrow pointing at
 * it. And one where she is wanted, with how far that is; out of the picture it
 * goes round the edge of it, on the side she would have to turn to.
 *
 * They are in the page and not in the picture, as what is said is: sharp at any
 * size, nothing more to draw, and never behind her own back.
 *
 *   about(null | { x, y, z } | { bed: [[x, y, z] four times round] })
 *   wanted(null | { x, y, z, ink, far })   both of them once a picture
 *   draw(camera)                           and then where that is
 */
import * as THREE from 'three';

const NS = 'http://www.w3.org/2000/svg';
const ARM = 0.34; // how long the corners' arms are, in metres

/** Where a mark goes that would be at (x, y): there, or if that is out of the
    middle of the picture, on the edge of that. `turn` is which way it is from
    there, in degrees round from straight up, or null if it is in it. The middle
    is what thumbs and all they play with leave free. What is not `ahead` is in no
    picture: of that, `x` is how far to the right it is and `y` how far behind. */
export function within(x, y, ahead, w, h) {
  const tall = h > w;
  const [cx, cy] = [w / 2, h * (tall ? 0.42 : 0.46)];
  const [rx, ry] = tall ? [w / 2 - 34, h * 0.2] : [w * 0.27, h * 0.3];
  let [dx, dy] = [x - cx, y - cy];
  if (!ahead) [dx, dy] = [x, Math.max(y, 0.01)];
  const k = Math.hypot(dx / rx, dy / ry);
  if (ahead && k <= 1) return { x, y, turn: null };
  return { x: cx + dx / k, y: cy + dy / k, turn: (Math.atan2(dx, -dy) * 180) / Math.PI };
}

export function buildMarks({ host }) {
  const el = (cls, inside) => {
    const e = document.createElement('div');
    e.className = `mark ${cls}`;
    e.setAttribute('aria-hidden', 'true');
    e.hidden = true;
    if (inside) e.append(...inside);
    host.appendChild(e);
    return e;
  };
  const drawn = (size, ...paths) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    for (const [d, cls] of paths) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', cls); svg.append(p); }
    return svg;
  };
  const CORNER = 'M3 24 V6 Q3 3 6 3 H24';
  const corners = Array.from({ length: 4 }, () => el('mark-corner', [drawn(24, [CORNER, 'under'], [CORNER, 'over'])]));
  const POINT = 'M4 7 L12 17 L20 7 Q12 10.5 4 7 Z';
  const point = el('mark-point', [drawn(24, [POINT, 'both'])]);
  const far = document.createElement('span');
  const way = el('mark-way', [drawn(24, ['M12 1.5 L20.5 12 L12 22.5 L3.5 12 Z', 'both']), drawn(24, ['M12 2 L19 15 Q12 11 5 15 Z', 'both arrow']), far]);

  const p = new THREE.Vector3();
  let w = 0; let h = 0;
  const seen = (camera, [x, y, z]) => {
    p.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    const ahead = p.z < -0.25;
    if (!ahead) return { x: p.x, y: p.z, ahead };
    p.applyMatrix4(camera.projectionMatrix);
    return { x: (p.x * 0.5 + 0.5) * w, y: (0.5 - p.y * 0.5) * h, ahead };
  };
  let on = null; let to = null; let said = '';
  const show = (e, is) => { if (e.hidden === is) e.hidden = !is; };

  return {
    about(what) { on = what; },
    wanted(where) { to = where; },
    draw(camera) {
      w = host.clientWidth; h = host.clientHeight;
      if (!w || !h) return;
      const bed = on?.bed;
      for (let i = 0; i < 4; i += 1) {
        let is = false;
        if (bed) {
          /* Each corner lies along the two edges that meet there, as the bed
             does: what is a square of the page's is laid on the ground. */
          const at = bed[i];
          const along = (q) => { const l = Math.hypot(q[0] - at[0], q[2] - at[2]) || 1; const k = Math.min(0.42, ARM / l); return [at[0] + (q[0] - at[0]) * k, at[1], at[2] + (q[2] - at[2]) * k]; };
          const [o, a, b] = [at, along(bed[(i + 1) % 4]), along(bed[(i + 3) % 4])].map((q) => seen(camera, q));
          is = o.ahead && a.ahead && b.ahead;
          if (is) corners[i].style.transform = `matrix(${[(a.x - o.x) / 24, (a.y - o.y) / 24, (b.x - o.x) / 24, (b.y - o.y) / 24, o.x, o.y].map((v) => v.toFixed(3)).join(',')})`;
        }
        show(corners[i], is);
      }
      const top = on && !bed ? seen(camera, [on.x, on.y, on.z]) : null;
      // Taller than the picture it is at the top of it; to one side of it, not there.
      const there = !!top?.ahead && top.x > 0 && top.x < w && top.y < h;
      show(point, there);
      if (there) point.style.transform = `translate(${Math.max(16, Math.min(w - 16, top.x)).toFixed(1)}px, ${Math.max(44, top.y).toFixed(1)}px)`;

      show(way, !!to);
      if (!to) return;
      const s = seen(camera, [to.x, to.y, to.z]);
      const at = within(s.x, s.y, s.ahead, w, h);
      way.classList.toggle('round', at.turn !== null);
      way.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
      way.style.setProperty('--ink', to.ink);
      if (at.turn !== null) way.style.setProperty('--turn', `${at.turn.toFixed(0)}deg`);
      const says = `${to.far < 15 ? Math.round(to.far) : Math.round(to.far / 10) * 10} m`; // as on the slip
      if (says !== said) { said = says; far.textContent = says; }
    },
    state: () => ({ about: on, wanted: to }),
  };
}
