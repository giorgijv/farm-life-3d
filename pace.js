/* pace.js — how fast it is going.
 *
 * The scene says how long it was from each picture to the next, and this keeps the
 * last half minute of them. What a player feels is not the average of those: it is
 * how long most of them take, and how long the bad ones do. So that is what is
 * read out, on the Market tab, under what the picture is drawn at; and nobody is
 * told but whoever is reading it.
 */
const KEPT = 900; // half a minute of them, at the most there are

export function buildPace(most = KEPT) {
  const last = new Float32Array(most);
  let n = 0;
  return {
    took(ms) { last[n % most] = ms; n += 1; },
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
