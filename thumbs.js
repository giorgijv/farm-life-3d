/* thumbs.js — what fingers do on the picture.
 *
 * There used to be a ring in the corner, and a thumb had to find it without
 * looking and stay on it. Now the ring comes to the thumb: anywhere in the
 * lower left-hand part of the picture is the stick, and where the thumb comes
 * down is the middle of it. Everywhere else a finger that moves looks round, as
 * it always did, and that is OrbitControls' business. A finger that does not
 * move has touched something.
 *
 *   a little way from the middle   she strolls
 *   to the edge of the ring        she walks
 *   past the edge                  she runs
 *   up on to the mark, and let go  she keeps going by herself
 *
 * Nothing here knows what there is to walk to. It is told where to say things:
 *   drive(x, z, run)  the stick, -1 to 1 each way
 *   keepOn()          the stick was let go of on the mark
 *   tapped(x, y)      a touch, in CSS pixels from the picture's corner
 *   canLock()         is keeping on a thing she could do now?
 *   tick(ms)          something a finger should feel
 *   wheel(), steer(x) is she at the wheel; and there, which way and how far
 */

/** How far the knob goes, how far out running begins, and how far the ring lets
    a thumb get before it goes after it. In pixels. */
export const RING = { edge: 44, run: 60, mark: 112, near: 30, leash: 150 };
const STILL = 9; // a finger that has gone no further than this has not moved
const SHORT = 260; // and one that has stayed no longer than this was a touch
const HELD = 170; // after which a thumb that does nothing is a thumb on the stick
const TOGETHER = 150; // two fingers that come down within this are for looking

/** What a thumb this far from the middle of the ring is asking for. */
export function pushed(dx, dy) {
  const far = Math.hypot(dx, dy) || 1;
  const much = Math.min(1, far / RING.edge);
  return { x: (dx / far) * much, z: (dy / far) * much, run: far >= RING.run, far };
}

/** What one so far (px) to the side of where it came down on the wheel is asking for. Fine near the middle. */
export function turned(px, reach = 58) {
  const k = Math.max(0, Math.min(reach, Math.abs(px) - 5)) / reach;
  return Math.sign(px) * k ** 1.35;
}

/** Whether it is on the mark, which is straight up from the middle; or as good as. */
export const onMark = (dx, dy) => Math.hypot(dx, dy + RING.mark) < RING.near || (dy < -RING.mark && Math.abs(dx) < RING.near + (-dy - RING.mark) * 0.5);

/** Whether a finger put down here, in a picture this big, is a thumb for the stick. */
export const forTheStick = (x, y, w, h) => (w > h ? x < w * 0.42 && y > h * 0.32 : x < w * 0.5 && y > h * 0.52);

/** Which of `things` a finger at (x, y) is on: { x, z, low, high, wide } each,
    in metres. `onScreen(x, y, z)` says where that is, and how long a metre is
    there. A finger is as wide as it is, whatever it is pointing at. */
const FINGER = 22;
export function touched(things, x, y, onScreen) {
  let best = null; let least = Infinity;
  for (const t of things) {
    const [a, b] = [onScreen(t.x, t.low, t.z), onScreen(t.x, t.high, t.z)];
    if (!a.ahead || !b.ahead) continue;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const k = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    const off = Math.max(0, Math.hypot(a.x + dx * k - x, a.y + dy * k - y) - t.wide * a.metre);
    // One that is under it before one that is only near it, and the nearer to her of two.
    const score = off + (off > 0 ? 8 : 0) + a.away * 0.4;
    if (off <= FINGER && score < least) { best = t; least = score; }
  }
  return best;
}

export function buildThumbs({ host, canvas, stick, knob, drive, keepOn, tapped, canLock = () => true, tick = () => {}, wheel = () => false, steer = () => {} }) {
  let thumb = null; // the one on the stick, or that may be
  let looking = null; // the first of whatever fingers are looking round
  const touches = new Map(); // where each came down, for telling a touch from a drag
  let marked = false;
  let given = false; // while one is being handed to the camera

  /* When it was, and not when one gets round to it: a telephone with its hands full
     hears of a quick touch late, and it was a quick touch all the same. */
  const when = (event) => event.timeStamp || performance.now();
  const spot = (event) => { const b = host.getBoundingClientRect(); return { x: event.clientX - b.left, y: event.clientY - b.top, w: b.width, h: b.height }; };
  const home = () => { const [b, k] = [host.getBoundingClientRect(), stick.getBoundingClientRect()]; return { x: k.left - b.left + k.width / 2 - moved.x, y: k.top - b.top + k.height / 2 - moved.y }; };
  const moved = { x: 0, y: 0 };
  const put = (x, y) => { moved.x = x; moved.y = y; stick.style.translate = x || y ? `${x.toFixed(1)}px ${y.toFixed(1)}px` : ''; };

  function mark(on) {
    if (on === marked) return;
    marked = on;
    stick.classList.toggle('locked', on);
    if (on) tick(14);
  }
  function show(dx, dy) {
    const { far } = pushed(dx, dy);
    const k = Math.min(1, RING.edge / (far || 1));
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const running = far >= RING.run;
    if (running && !stick.classList.contains('running')) tick(8);
    stick.classList.toggle('running', running);
    const may = running && canLock();
    stick.classList.toggle('lockable', may && dy < 0 && Math.abs(dx) < -dy * 0.9);
    mark(may && onMark(dx, dy));
  }
  const spokes = stick.querySelector('.drive-wheel');
  function push(at) {
    if (thumb.wheel) { // at the wheel it is that, and only which side of where it came down
      const most = 64;
      if (Math.abs(at.x - thumb.x) > most) thumb.x = at.x - Math.sign(at.x - thumb.x) * most; // so that back is at once back
      const by = turned(at.x - thumb.x);
      if (spokes) spokes.style.rotate = `${(by * 95).toFixed(1)}deg`;
      steer(by);
      return;
    }
    let [dx, dy] = [at.x - thumb.x, at.y - thumb.y];
    show(dx, dy);
    // The ring goes after a thumb that has left it behind; but not off up to the mark.
    const far = Math.hypot(dx, dy);
    if (far > RING.leash && thumb.floats && !marked) {
      const by = 1 - RING.leash / far;
      thumb.x += dx * by; thumb.y += dy * by;
      put(thumb.x - thumb.home.x, thumb.y - thumb.home.y);
      [dx, dy] = [at.x - thumb.x, at.y - thumb.y];
    }
    const p = pushed(dx, dy);
    drive(p.x, p.z, p.run);
  }
  /** It is a thumb on the stick, and no longer only one that may be. */
  function take() {
    thumb.sure = true;
    thumb.wheel = wheel();
    clearTimeout(thumb.wait);
    stick.classList.add('held');
    if (thumb.floats) put(thumb.x - thumb.home.x, thumb.y - thumb.home.y);
  }
  function letGo(cancelled = false) {
    if (!thumb) return;
    const on = marked && !cancelled;
    const steered = thumb.wheel;
    clearTimeout(thumb.wait);
    thumb = null;
    marked = false;
    stick.classList.remove('held', 'running', 'lockable', 'locked');
    knob.style.transform = '';
    put(0, 0);
    if (spokes) spokes.style.rotate = '';
    if (steered) steer(0); else drive(0, 0, false);
    if (on) keepOn();
  }

  function down(event) {
    if (event.button > 0 || given) return;
    const at = spot(event);
    const onRing = stick.contains(event.target);
    const finger = event.pointerType !== 'mouse';
    if (event.target !== canvas && !onRing) return;
    if (!thumb) {
      const pair = looking && when(event) - looking.since < TOGETHER;
      if (onRing || (finger && !pair && forTheStick(at.x, at.y, at.w, at.h) && stick.checkVisibility?.({ visibilityProperty: true }) !== false)) {
        const h = home();
        thumb = { id: event.pointerId, ...(finger ? { x: at.x, y: at.y } : h), home: h, floats: finger, since: when(event), from: at, sure: false, event };
        /* A touch is implicitly captured by what it came down on; a mouse is not. */
        if (!finger) { stick.setPointerCapture(event.pointerId); take(); push(at); } else thumb.wait = setTimeout(() => { if (thumb && !thumb.sure) { take(); thumb.still = true; } }, HELD);
        event.stopPropagation();
        event.preventDefault();
        return;
      }
    } else if (!thumb.sure && finger && when(event) - thumb.since < TOGETHER) {
      /* Two at once are for looking closer: the first of them is given back. */
      const first = thumb;
      clearTimeout(first.wait);
      thumb = null;
      given = true;
      canvas.dispatchEvent(new PointerEvent('pointerdown', first.event));
      given = false;
      touches.set(first.id, { ...first.from, since: first.since, alone: false });
      looking = { id: first.id, since: first.since };
    }
    if (!looking) looking = { id: event.pointerId, since: when(event) };
    touches.set(event.pointerId, { ...at, since: when(event), alone: touches.size === 0 });
    if (touches.size > 1) for (const t of touches.values()) t.alone = false;
  }
  function move(event) {
    if (thumb && event.pointerId === thumb.id) {
      const at = spot(event);
      if (!(thumb.sure && !thumb.still) && Math.hypot(at.x - thumb.from.x, at.y - thumb.from.y) > STILL) { thumb.still = false; if (!thumb.sure) take(); }
      if (thumb.sure) push(at);
      event.stopPropagation();
      return;
    }
    const t = touches.get(event.pointerId);
    if (t && t.alone) { const at = spot(event); if (Math.hypot(at.x - t.x, at.y - t.y) > STILL) t.alone = false; }
  }
  function up(event) {
    if (thumb && event.pointerId === thumb.id) {
      const { sure, still, from, since } = thumb;
      letGo(event.type !== 'pointerup');
      if ((!sure || (still && when(event) - since < HELD)) && event.type === 'pointerup') tapped(from.x, from.y);
      event.stopPropagation();
      return;
    }
    if (looking?.id === event.pointerId) looking = null;
    const t = touches.get(event.pointerId);
    touches.delete(event.pointerId);
    if (t?.alone && event.type === 'pointerup' && when(event) - t.since < SHORT) tapped(t.x, t.y);
  }

  /* Before anything on the picture hears of it: a thumb for the stick is not a
     finger for the camera. */
  host.addEventListener('pointerdown', down, true);
  host.addEventListener('pointermove', move, true);
  for (const type of ['pointerup', 'pointercancel']) host.addEventListener(type, up, true);
  stick.addEventListener('lostpointercapture', (event) => { if (thumb && !thumb.floats && event.pointerId === thumb.id) letGo(true); });

  return { letGo: () => letGo(true), held: () => !!thumb?.sure, state: () => ({ held: !!thumb?.sure, at: thumb && { x: thumb.x, y: thumb.y }, marked }) };
}

/* Under the right thumb, at the wheel: go, and stop. One thumb does both, rolled
   from the one to the other without coming up. Pushed on up off the top of Go and
   let go of there, it stays down, like the ring does for walking; and Stop, or Go
   again, has it up. Stood still, Stop is for going backwards. */
const STAYS = 34;
export function buildPedals({ box, go, stop, press, tick = () => {} }) {
  let id = null;
  let on = 0; // 1 for going, -1 for stopping, and 0
  let stays = false;
  let marked = false;
  const set = (v) => {
    if (v === on) return;
    on = v;
    go.classList.toggle('down', v > 0);
    stop.classList.toggle('down', v < 0);
    if (v) tick(8);
    press(v);
  };
  const mark = (v) => { if (v === marked) return; marked = v; box.classList.toggle('stays', v || stays); if (v) tick(14); };
  const which = (e) => {
    const far = (el) => { const b = el.getBoundingClientRect(); return Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) - b.width / 2; };
    return far(go) <= far(stop) ? 1 : -1;
  };
  function down(e) {
    if (e.button > 0 || id !== null) return;
    id = e.pointerId;
    box.setPointerCapture?.(id);
    stays = false;
    box.classList.remove('stays');
    set(which(e));
    e.preventDefault();
    e.stopPropagation();
  }
  function move(e) {
    if (e.pointerId !== id) return;
    const over = on > 0 && e.clientY < go.getBoundingClientRect().top - STAYS;
    if (!over) set(which(e));
    mark(over);
  }
  function up(e) {
    if (e.pointerId !== id) return;
    id = null;
    stays = marked && e.type === 'pointerup';
    mark(false);
    if (!stays) set(0);
  }
  box.addEventListener('pointerdown', down);
  box.addEventListener('pointermove', move);
  for (const what of ['pointerup', 'pointercancel']) box.addEventListener(what, up);
  box.addEventListener('contextmenu', (e) => e.preventDefault());
  const letGo = () => { id = null; stays = false; marked = false; box.classList.remove('stays'); set(0); };
  return { letGo, state: () => ({ on, stays }) };
}
