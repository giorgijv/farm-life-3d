/* speech.js — what is said in Khoni, over the head of whoever says it, and
 * the note of what she has been asked to do.
 *
 * All of it is in the page rather than in the picture, as the prompt and the
 * map are: it stays sharp at any size, it can be read out, and Georgian is
 * drawn by the browser's own letters. There are three things.
 *
 * What somebody says to her, one at a time, in a bubble that follows them and
 * is always wholly inside the picture. It is said as well as shown.
 *
 * What people say as she passes, a word or two, which is only shown: a street
 * read out loud would be nothing but good mornings. Nobody says it over
 * somebody else's.
 *
 * And the note under the map: what, for whom, where, and a way to give it
 * back.
 */
import * as THREE from 'three';

const PASSING = 3; // how many can be saying hello at once
const LEFT = 8; // m: from further off than this nobody is heard who is not to be seen

export function buildSpeech({ host, onDrop, onGo }) {
  const bubble = (cls) => {
    const el = document.createElement('div');
    el.className = `speech ${cls}`;
    el.hidden = true;
    host.appendChild(el);
    return { el, until: 0, at: null, w: 0, h: 0 };
  };
  const line = (tag, text, cls, lang) => {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    if (lang) el.lang = lang;
    return el;
  };

  const main = bubble('speech-said');
  main.el.setAttribute('aria-hidden', 'true');
  const passing = Array.from({ length: PASSING }, () => {
    const b = bubble('speech-passing');
    b.el.setAttribute('aria-hidden', 'true');
    return b;
  });
  const mark = bubble('speech-mark');
  mark.el.setAttribute('aria-hidden', 'true');

  /* What is said to her, for anyone who cannot see it. */
  const heard = document.createElement('p');
  heard.className = 'sr-only';
  heard.id = 'townSaid';
  heard.setAttribute('role', 'status');
  heard.setAttribute('aria-live', 'polite');
  host.appendChild(heard);

  const note = document.createElement('div');
  note.className = 'errand-note';
  note.id = 'errandNote';
  note.hidden = true;
  note.setAttribute('role', 'group');
  note.setAttribute('aria-label', 'Your errand');
  const noteText = document.createElement('button'); // and she goes there
  noteText.type = 'button';
  noteText.className = 'errand-go';
  noteText.addEventListener('click', () => onGo?.());
  const drop = document.createElement('button');
  drop.type = 'button';
  drop.className = 'errand-drop';
  drop.textContent = '✕';
  drop.addEventListener('click', () => onDrop?.());
  note.append(noteText, drop);
  host.appendChild(note);

  const p = new THREE.Vector3();
  /** Where a point in the town is in the box the picture fills, or null if
      it is behind the camera. */
  function onScreen(at, camera, w, h) {
    p.set(at.x, at.y, at.z).applyMatrix4(camera.matrixWorldInverse);
    if (p.z > -0.3) return null;
    p.applyMatrix4(camera.projectionMatrix);
    return { x: (p.x * 0.5 + 0.5) * w, y: (0.5 - p.y * 0.5) * h };
  }

  /* What lies over the top of the picture: the bar along it, where that is the
     whole of the screen, and the map in its corner. */
  function above() {
    const box = host.getBoundingClientRect();
    const of = (el) => { const r = el?.getBoundingClientRect(); return r?.width ? { left: r.left - box.left, bottom: r.bottom - box.top } : null; };
    const bar = document.body.classList.contains('whole') ? of(document.querySelector('.topbar')) : null;
    const map = of(host.querySelector('.town-map:not(.open)')); const under = of(host.querySelector('.town-map:not(.open) .where-now'));
    return { bar: bar ? Math.max(8, bar.bottom + 6) : 8, map: map && under ? { left: Math.min(map.left, under.left), bottom: under.bottom } : map };
  }

  /** Where it has been put; nothing, where it is not to be seen. */
  function put(b, camera, w, h, keep) {
    const s = onScreen(b.at(), camera, w, h);
    const away = !s || s.x < -40 || s.x > w + 40 || s.y < -40 || s.y > h + 40;
    if (away && !keep) { b.el.style.visibility = 'hidden'; return null; }
    b.el.style.visibility = '';
    /* Its size is only asked for when what it says changes: to ask after
       moving it would have the page laid out again on every frame. */
    if (!b.w) {
      b.w = b.el.offsetWidth; b.h = b.el.offsetHeight; if (keep) b.above = above();
      const st = getComputedStyle(b.el); [b.roof, b.right, b.left] = [st.scrollMarginTop, st.scrollMarginRight, st.scrollMarginLeft].map((v) => Math.max(8, parseFloat(v) || 0));
    }
    const x = away ? w / 2 : s.x;
    const y = away ? h * 0.42 : s.y;
    const { bar, map } = b.above ?? { bar: 8, map: null };
    let left = Math.max(b.left, Math.min(w - b.w - b.right, x - b.w / 2));
    let top = Math.max(b.roof, bar, Math.min(h - b.h - 8, y - b.h - 12)); // and under the coins and the clock, where those are
    // Beside the map, or where there is no room for that, under it.
    if (map && top < map.bottom && left + b.w > map.left - 6) {
      if (map.left - 6 - b.w >= b.left) left = map.left - 6 - b.w;
      else top = Math.min(h - b.h - 8, map.bottom + 6);
    }
    b.el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    b.el.style.setProperty('--tail', `${Math.max(16, Math.min(b.w - 16, x - left)).toFixed(1)}px`);
    b.el.classList.toggle('adrift', away);
    return { left, top, right: left + b.w, bottom: top + b.h };
  }
  const over = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const hush = (b) => { b.el.hidden = true; b.at = null; b.until = 0; };

  let noted = '';
  return {
    /** Somebody speaking to her. `at` says where their head is. */
    say({ name, ka, en, at, now, seconds = 2.4 + en.length * 0.055 }) {
      const words = [line('strong', name)];
      if (ka) words.push(line('span', ka, 'ka', 'ka'));
      words.push(line('span', en));
      main.el.replaceChildren(...words);
      main.el.hidden = false;
      Object.assign(main, { at, until: now + seconds * 1000, w: 0 });
      heard.textContent = `${name}: ${en}`;
    },
    /** A word from somebody she is walking past. Whether there was room for it; and with a `camera`,
        whether whoever says it is in the picture. */
    pass({ ka, en, at, now, ms = 1900, camera = null }) {
      const b = passing.find((k) => !k.at); const s = camera && onScreen(at(), camera, host.clientWidth, host.clientHeight);
      if (!b || (camera && !(s && s.x > 0 && s.x < host.clientWidth && s.y > 0 && s.y < host.clientHeight))) return false;
      b.el.replaceChildren(line('span', ka, 'ka', 'ka'), line('span', en));
      b.el.hidden = false;
      Object.assign(b, { at, until: now + ms, w: 0 });
      return true;
    },
    /** What she is bringing, over the head of whoever is waiting for it. */
    waiting(emoji, at) {
      if (!emoji) { if (mark.at) hush(mark); return; }
      if (mark.el.textContent !== emoji) { mark.el.replaceChildren(line('span', emoji)); mark.w = 0; }
      mark.el.hidden = false;
      mark.at = at;
    },
    /** What she has been asked to do: { emoji, what, who, where, have, qty },
        or null; and whether the map is there above it. */
    note(errand, inTown) {
      const key = errand ? `${JSON.stringify(errand)}${inTown}` : '';
      if (key === noted) return;
      noted = key;
      note.hidden = !errand;
      if (!errand) return;
      note.classList.toggle('in-town', inTown);
      const count = errand.qty ? ` ${errand.have}/${errand.qty}` : '';
      noteText.replaceChildren(
        line('strong', `${errand.emoji}${count} → ${errand.who}`),
        line('span', inTown ? errand.where : `${errand.where}, in Khoni`),
      );
      noteText.disabled = !inTown;
      drop.setAttribute('aria-label', `Give up the errand: ${errand.what} for ${errand.who}`);
    },
    /** Once a frame. `her` is where she is, on the ground. */
    draw(camera, now, her) {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      for (const b of [main, ...passing]) if (b.at && now > b.until) hush(b);
      const said = [];
      for (const b of passing.filter((k) => k.at).sort((p1, p2) => p1.until - p2.until)) {
        b.el.classList.toggle('under', !!main.at); // one at a time
        const at = put(b, camera, w, h, false);
        if (at && said.some((s) => over(at, s))) hush(b); // whoever was first
        else if (at) said.push(at);
      }
      if (mark.at) {
        mark.el.classList.toggle('under', !!main.at);
        put(mark, camera, w, h, false);
      }
      // On a narrow screen there is not room for what is said and the note as well.
      note.classList.toggle('under', !!main.at && w < 560);
      if (!main.at) return;
      put(main, camera, w, h, true);
      // Whoever she has walked away from, and has behind her, is not listened to any more.
      const from = main.at();
      if (main.el.classList.contains('adrift') && Math.hypot(from.x - her.x, from.z - her.z) > LEFT) hush(main);
    },
    /** Nobody is saying anything. */
    quiet() { for (const b of [main, mark, ...passing]) if (b.at) hush(b); },
    talking: () => !!main.at,
    state: () => ({
      said: main.at ? { name: main.el.querySelector('strong').textContent, text: main.el.lastChild.textContent, ka: main.el.querySelector('.ka')?.textContent ?? null } : null,
      passing: passing.filter((b) => b.at).map((b) => b.el.firstChild.textContent),
      mark: mark.at ? mark.el.textContent : null,
      note: note.hidden ? null : noteText.textContent,
      heard: heard.textContent,
    }),
  };
}
