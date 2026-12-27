/* evening.js — an evening in the theatre.
 *
 * Whoever has bought a seat has the time go on until seven, sits in the second row, sees
 * what is on from the first word to the last, and comes out when it is late. By the clock
 * in Khoni nobody can have time go on: there they are about to go through the whole of it
 * just then, and afterwards it is a minute later and no more.
 *
 * It is paid for when it is bought. Who gets up in the middle has missed the end of it,
 * and nothing else.
 *
 * What is said is in counters.js (PLAYS), and the hall and the two of them in khonitown.js.
 * scene.js has the seat and the camera (`sitIn`), and script.js the clock.
 */
const FROM = 19;
const TO = 21.5;
const THEY = ['Ia', 'Dato'];
const wait = (s) => new Promise((done) => { setTimeout(done, s * 1000); });
/** How long it takes to say it, and for whoever reads it to have read it. */
export const takes = (text) => 1.3 + text.length * 0.045;
/** So long, or until the picture is touched: who has read it already need not wait. */
const read = (scene, s) => new Promise((done) => {
  const t = setTimeout(end, s * 1000);
  function end() { clearTimeout(t); scene.further(null); done(); }
  scene.further(end);
});

let on = false;
/** `dark(work)` is the picture going dark for as long as `work` takes; `pass(hours)` lets
    so many go by, and says what has come of it at home. */
export async function evening(play, { scene, dark, real, hour, pass, clock, say, first }) {
  if (on) return false;
  on = true;
  try {
    let done = null;
    await wait(2.4); // for the list to be put away, and what she said to be read
    if (!await dark(() => { if (!real() && hour() < FROM) done = pass(FROM + 0.02 - hour()); scene.sitIn(true); }) || !scene.sitsIn()) return false;
    if (first) say('🎭 Touch the picture when you have read it, and they go on.');
    await wait(2.4); // and the curtain goes up
    for (const [who, text] of play.lines) {
      if (!scene.sitsIn()) return false;
      const s = takes(text);
      scene.onStage(who, THEY[who], text, s);
      await read(scene, s + 0.25);
    }
    if (!scene.sitsIn()) return false;
    scene.onStage(null);
    await read(scene, 3.4); // what one hears is the hall
    if (!scene.sitsIn()) return false;
    await dark(() => { if (!real() && hour() < TO) done = pass(TO - hour()) || done; scene.sitIn(false); });
    say(`🎭 ${real() ? 'That was it, and out here it is as it was' : `It is ${clock()}, and still warm out`}. You will sleep well on that.${done ? ` ${done[0].toUpperCase()}${done.slice(1)}.` : ''}`);
    return true;
  } finally { on = false; }
}
