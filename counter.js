/* The list at the counter, and the card beside a thing that one stands before.
 *
 * What there is, what it costs and what it does, one under another, under the awning
 * of the shop it is in. One touch buys a line of it; the coins it takes and what is in
 * the bag are at the foot. It is the same everywhere, on a phone and on a table: only
 * where it stands is not (counter.css).
 *
 * It is not a page. Whoever walks away from the counter has put it down.
 *
 * A card is the same thing with something to read on it in place of the list, or with
 * the one line that has to be bought first.
 *
 * This comes with the first shop that is gone into, and none of it before. What there
 * is where is in counters.js; whether it can be had, and what comes of it, is
 * script.js's, through the bridge.
 */
import { COUNTERS, LOOKS } from './counters.js';

const make = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};

export async function buildCounter(bridge) {
  // The clothes before the body: without them it would be there for a moment as it is.
  await new Promise((done) => {
    const link = make('link');
    link.rel = 'stylesheet';
    link.href = new URL('./counter.css', import.meta.url).href;
    link.onload = done;
    link.onerror = done;
    document.head.append(link);
  });

  const box = make('section', 'counter');
  box.id = 'counter';
  box.hidden = true;
  box.tabIndex = -1;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-labelledby', 'counterName');
  const awning = make('div', 'counter-awning');
  awning.setAttribute('aria-hidden', 'true');
  const name = make('h2');
  name.id = 'counterName';
  const says = make('p', 'counter-says');
  says.setAttribute('role', 'status');
  says.setAttribute('aria-live', 'polite');
  const shutBtn = make('button', 'counter-shut');
  shutBtn.type = 'button';
  shutBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const head = make('header', 'counter-head');
  head.append(name, says, shutBtn);
  const card = make('div', 'counter-card');
  card.id = 'counterCard';
  card.tabIndex = 0; // where it is longer than there is room for, the arrow keys go down it
  const list = make('ul', 'counter-list');
  const purse = make('p', 'counter-purse');
  box.append(awning, head, card, list, purse);
  document.getElementById('farmScene').append(box);

  let at = null; // whose counter, while it is up
  let where = null; // and for what, if it was for a thing: { id, name, look, spot }
  let drawn = '';
  let took = { id: null, until: 0 };

  /** The lines there are; and in one that is written in, what has been written. */
  const linesNow = (now) => (at?.has(now) ?? []).map((line) => (line.write === undefined ? line : { ...line, does: { [line.id]: written || line.write } }));

  function draw() {
    const now = bridge.counter.now();
    const lines = linesNow(now).map((line) => ({ ...line, why: bridge.counter.whyNot(line.does), short: Math.max(0, line.price - now.coins) }));
    const key = JSON.stringify([lines, now.coins, now.bag, took.id]);
    if (key === drawn) return;
    drawn = key;
    /* The lines stay the buttons that they are, with somebody's finger or their
       keyboard on one of them: only what is written on them changes. */
    while (list.children.length > lines.length) list.lastChild.remove();
    lines.forEach((line, i) => {
      if (!list.children[i]) {
        const li = make('li');
        const b = make('button', 'counter-line');
        b.type = 'button';
        const [face, text, price] = [make('span', 'counter-face'), make('span', 'counter-text'), make('span', 'counter-price')];
        face.setAttribute('aria-hidden', 'true');
        text.append(make('b'), make('small'));
        b.append(face, text, price);
        b.addEventListener('click', () => buy(b.dataset.id));
        li.append(b);
        list.append(li);
      }
      const b = list.children[i].querySelector('button');
      pen(list.children[i], line);
      const [face, text, price] = b.children;
      const no = !!line.why || line.short > 0;
      b.dataset.id = line.id;
      b.classList.toggle('no', no);
      b.classList.toggle('took', took.id === line.id);
      b.setAttribute('aria-disabled', String(no));
      face.textContent = line.emoji;
      text.children[0].textContent = line.name;
      text.children[1].textContent = line.why || line.tells;
      const back = line.gives !== undefined;
      price.textContent = line.costs ?? `${back ? `+${line.gives}` : line.price}💰`; // something else than money, where it is
      price.classList.toggle('short', line.short > 0);
      b.setAttribute('aria-label', `${line.name}, ${line.costs ?? (back ? `${line.gives} coins for you` : `${line.price} coins`)}. ${line.why || (line.short ? `${line.short} coins more than you have. ` : '') + line.tells}`);
    });
    if (!at.card) purse.replaceChildren(make('b', '', `${now.coins}💰`), ` in your purse${now.bag.length ? `, and ${now.bag.map((g) => `${g.n} ${g.emoji}`).join(' ')} in the bag` : ''}`);
  }

  /* Something that is written in, for whoever knows what they want it to say: over the
     line that it belongs to, and with something in it already. */
  let written = '';
  function pen(li, line) {
    let field = li.querySelector('input');
    if (line.write === undefined) { field?.remove(); return; }
    if (field) return;
    field = make('input', 'counter-write');
    field.type = 'text';
    field.maxLength = 22;
    field.autocomplete = 'off';
    field.spellcheck = false;
    field.setAttribute('aria-label', line.name);
    field.value = written || line.write || line.suggest[bridge.counter.now().day % line.suggest.length];
    written = field.value;
    field.addEventListener('input', () => { written = field.value; drawn = ''; });
    // Whoever writes a 1 has not asked for the first line, nor the stick for a step.
    field.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); field.blur(); buy(line.id); } if (e.key === 'Escape') { field.blur(); box.focus({ preventScroll: true }); } });
    field.addEventListener('keyup', (e) => e.stopPropagation());
    li.prepend(field);
  }

  function buy(id) {
    const line = linesNow(bridge.counter.now()).find((l) => l.id === id);
    if (!line) return;
    const { done, says: word } = bridge.counter.buy(line.price, line.does);
    says.textContent = word || (done ? at.thanks ?? 'There you are.' : '');
    says.classList.toggle('no', !done);
    took = done ? { id, until: performance.now() + 900 } : took;
    if (done) bridge.feel?.(14);
    if (done && line.write !== undefined) { written = linesNow(bridge.counter.now()).find((l) => l.id === id)?.write ?? ''; const field = list.querySelector('input'); if (field) field.value = written; } // as it is in her book now
    /* What is sat over takes its time, and that is not spent in front of a list. But
       there is time to read what they said first (sitAWhile in script.js). */
    if (done && ['sit', 'seat', 'journey', 'night', 'roof'].some((k) => (line.does.daily?.[1] ?? line.does)[k])) setTimeout(shut, 2200);
    // What it was wanted for is there to be read.
    if (done && at?.card) { show(where); return; }
    if (at) draw();
  }

  function show(what) {
    const { id, name: called, look = null, spot = null } = what;
    const theirs = COUNTERS[id]; const thing = look && LOOKS[id]?.[look];
    if (!theirs || (look && !thing)) return false;
    const now = bridge.counter.now();
    const needs = look && LOOKS[id].needs; const first = needs && bridge.counter.whyNot({ [needs]: 1 }) === '' ? needs : null; // there would be some use in buying it
    at = look ? { ...theirs, card: true, has: (n) => (first ? theirs.has(n).filter((l) => l.id === first) : []) } : theirs;
    where = { id, name: called, look, spot };
    drawn = '';
    took = { id: null, until: 0 };
    box.style.setProperty('--paint', theirs.paint);
    box.style.setProperty('--stripe', theirs.stripe);
    box.classList.toggle('card', !!look);
    if (look) box.setAttribute('aria-describedby', card.id); else box.removeAttribute('aria-describedby');
    shutBtn.setAttribute('aria-label', look ? 'Enough of that' : 'Leave the counter');
    const word = typeof theirs.says === 'function' ? theirs.says(now) : theirs.says;
    says.textContent = !look ? `${theirs.who}: “${word}”` : first ? `${theirs.who}: “${LOOKS[id].asks}”` : '';
    says.hidden = !!look && !first;
    says.classList.remove('no');
    let text = look && !first ? (typeof thing.says === 'function' ? thing.says(now) : thing.says) : [];
    name.textContent = look ? thing.name ?? text[0] : called; if (look && !thing.name) text = text.slice(1); // each of them has its own
    card.replaceChildren(...text.map((t) => make('p', '', t)));
    card.hidden = !text.length;
    card.scrollTop = 0;
    list.hidden = !!look && !first;
    // And how many of them that is, where somebody has counted.
    const { seen = 0, of = 0 } = (text.length && look && bridge.counter.saw?.(id, look)) || {};
    if (look) purse.replaceChildren(...(of ? [make('b', '', `${seen} of ${of}`), seen === of ? `. ${theirs.who}: “${LOOKS[id].all}”` : ' seen'] : []));
    purse.hidden = !!look && !of;
    draw();
    box.hidden = false;
    document.body.classList.add('at-counter');
    list.scrollTop = 0;
    /* On to the list and not to the first thing on it: the space bar that has asked for
       it may be down still, and would have bought that. */
    box.focus({ preventScroll: true });
    // With a page round the picture, that is pushed up to where the list leaves it to be seen.
    const host = box.parentElement;
    if (host.getBoundingClientRect().bottom > box.getBoundingClientRect().top && getComputedStyle(box).position === 'fixed') host.scrollIntoView({ block: 'start' });
    return true;
  }
  function shut() {
    if (!at) return;
    at = null; where = null;
    const had = box.contains(document.activeElement);
    box.hidden = true;
    document.body.classList.remove('at-counter');
    if (had) document.getElementById('actionPrompt').focus({ preventScroll: true });
  }
  shutBtn.addEventListener('click', shut);
  /* What a finger or a wheel does on it is about the list, and not about the picture. */
  for (const kind of ['pointerdown', 'touchstart', 'touchmove', 'wheel']) box.addEventListener(kind, (e) => e.stopPropagation(), { passive: true });
  document.addEventListener('keydown', (e) => {
    if (!at || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.key === 'Escape') { shut(); return; }
    const line = list.children[Number(e.key) - 1]?.querySelector('button');
    if (line) { e.preventDefault(); line.focus({ preventScroll: true }); buy(line.dataset.id); }
  });
  // What it costs, and what of it there is any use for, goes on changing while one reads.
  setInterval(() => {
    if (!at) return;
    if (took.id && performance.now() > took.until) took = { id: null, until: 0 };
    draw();
  }, 300);

  /** How much of the picture it covers, for the camera to keep out from behind it. */
  function covers() {
    const b = box.getBoundingClientRect();
    const host = box.parentElement.getBoundingClientRect();
    const of = (much, most) => Math.min(most, Math.max(0, much));
    if (b.width > host.width * 0.8) return { bottom: of((host.bottom - b.top) / host.height, 0.75) };
    return { right: of((host.right - b.left) / host.width, 0.6) };
  }
  return { show, shut, covers, open: () => !!at, spot: () => where?.spot ?? null };
}
