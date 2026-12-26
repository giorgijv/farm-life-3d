/* pace.js — how fast it is going.
 *
 * The scene says how long it was from each picture to the next, and this keeps the
 * last half minute of them. What a player feels is not the average of those: it is
 * how long most of them take, and how long the bad ones do. So that is what is
 * read out, on the Market tab, under what the picture is drawn at; and nobody is
 * told but whoever is reading it.
 */
const KEPT = 900; // half a minute of them, at the most there are

/** Is the next picture due, `every` so many ms? A screen shows one when it is ready
    to, sixty times a second or ninety, and never to the hair: two of its turns are
    33.33 ms, or 33.31. Asked for 33.33 and no less, that is a turn too soon, and the
    picture comes at the third, 50 ms after the last. So most of a turn is let go. */
export const isDue = (now, last, every) => now - last >= every - 4;

/* How often there is to be one, which is for whoever is holding it to say. Every one
   costs the same, so a third fewer of them is a third less for the battery. */
export const HOW_OFTEN = { sparing: 1000 / 20, even: 1000 / 30, smooth: 1000 / 60 };
/** Sparing, with nobody touching it for so long, and she stands: fewer yet. */
export const NOBODY = { after: 20_000, every: 1000 / 10 };

export function buildPace(most = KEPT) {
  const last = new Float32Array(most);
  let n = 0;
  return {
    took(ms) { last[n % most] = ms; n += 1; },
    /** How many there have been. */
    count: () => n,
    /** The last few of them, in ms. */
    last(few) { return Array.from({ length: Math.min(few, n, most) }, (_, i) => last[(n - 1 - i) % most]); },
    /** `often`: pictures a second, by the middle one; `slow`: how long in ms the
        slowest one in a hundred takes, or longer; `worst`; and of how `many`. */
    read() {
      const many = Math.min(n, most);
      if (!many) return { many, often: 0, slow: 0, worst: 0 };
      const some = last.slice(0, many).sort();
      return { many, often: 1000 / some[many >> 1], slow: some[Math.floor((many - 1) * 0.99)], worst: some[many - 1] };
    },
  };
}
