/* khonisites.js — where Khoni's public buildings stand.
 *
 * The map this town is traced from shows streets and green areas and does not
 * say what stands where, so every one of these places was chosen by eye. What
 * they are is Khoni's: it has a cathedral of St. George beside the central
 * park, a town hall, a theatre, a museum of its own history, a bazaar. Where
 * and what like is this game's.
 *
 * `x, z` is the middle of the building, `w` along its front and `d` back from
 * it, and `yaw` the way its front looks (0 is +z). They are here, by
 * themselves, because two things have to agree on them: whatever builds them
 * and whatever must not build there.
 */
export const SITES = {
  church: { x: -41, z: -83.5, w: 9, d: 13, yaw: 2.985 }, // its door to the west, as they are
  theatre: { x: -26.3, z: -59.9, w: 12, d: 8, yaw: -0.262 },
  museum: { x: -46.1, z: -70.8, w: 9, d: 6.4, yaw: 1.309 },
  townhall: { x: -88.6, z: -52.2, w: 14, d: 10, yaw: 2.54 },
  market: { x: -91, z: -32.5, w: 14, d: 8.6, yaw: 1.178 },
  flatsA: { x: -13, z: -15.5, w: 22, d: 8, yaw: 0 },
  flatsB: { x: 12, z: -15.5, w: 22, d: 8, yaw: 0 },
  guesthouse: { x: 79.5, z: 140, w: 12, d: 9, yaw: 2.225 },
};

/* The stretch of the main road that is shops on both sides, from the park to
   the bend past the turning, by the names of its pieces. No house has its
   gate on it. */
export const HIGH_STREET = ['J0-WS', 'WS-C', 'C-LP1', 'LP1-D', 'D-LP2', 'LP2-G1', 'G1-V0', 'V0-G'];

/* The bazaar and the minibus stand: the ground inside the little loop and the
   strip between it and the street behind. */
export const BAZAAR = [[-74, -50], [-63, -44], [-51, -31], [-55, -23], [-70, -22], [-76, -30]];

/** An oriented rectangle's four corners. */
export function corners({ x, z, w, d, yaw }, pad = 0) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const hx = w / 2 + pad;
  const hz = d / 2 + pad;
  return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
}

/** Do two convex shapes, given by their corners, overlap? */
export function overlap(a, b) {
  for (let which = 0; which < 2; which += 1) {
    const poly = which ? b : a;
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const nx = q[1] - p[1];
      const nz = p[0] - q[0];
      let a0 = Infinity; let a1 = -Infinity; let b0 = Infinity; let b1 = -Infinity;
      for (let k = 0; k < a.length; k += 1) { const t = a[k][0] * nx + a[k][1] * nz; if (t < a0) a0 = t; if (t > a1) a1 = t; }
      for (let k = 0; k < b.length; k += 1) { const t = b[k][0] * nx + b[k][1] * nz; if (t < b0) b0 = t; if (t > b1) b1 = t; }
      if (a1 <= b0 + 1e-6 || b1 <= a0 + 1e-6) return false;
    }
  }
  return true;
}
