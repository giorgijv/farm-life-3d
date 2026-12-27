/* The list at the counter.
 *
 * What there is, what it costs and what it does, one under another, under the awning
 * of the shop it is in. One touch buys a line of it; the coins it takes and what is in
 * the bag are at the foot. It is the same everywhere, on a phone and on a table: only
 * where it stands is not (counter.css).
 *
 * It is not a page. Whoever walks away from the counter has put it down.
 *
 * This comes with the first shop that is gone into, and none of it before. What there
 * is where is in counters.js; whether it can be had, and what comes of it, is
 * script.js's, through the bridge.
 */
import { COUNTERS } from './counters.js';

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
  shutBtn.setAttribute('aria-label', 'Leave the counter');
  shutBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const head = make('header', 'counter-head');
  head.append(name, says, shutBtn);
  const list = make('ul', 'counter-list');
  const purse = make('p', 'counter-purse');
  box.append(awning, head, list, purse);
  document.getElementById('farmScene').append(box);

  let at = null; // whose counter, while it is up
  let drawn = '';
  let took = { id: null, until: 0 };

  function draw() {
    const now = bridge.counter.now();
    const lines = at.has(now).map((line) => ({ ...line, why: bridge.counter.whyNot(line.does), short: Math.max(0, line.price - now.coins) }));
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
      const b = list.children[i].firstChild;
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
      price.textContent = `${back ? `+${line.gives}` : line.price}💰`;
      price.classList.toggle('short', line.short > 0);
      b.setAttribute('aria-label', `${line.name}, ${back ? `${line.gives} coins for you` : `${line.price} coins`}. ${line.why || (line.short ? `${line.short} coins more than you have. ` : '') + line.tells}`);
    });
    purse.replaceChildren(make('b', '', `${now.coins}💰`), ` in your purse${now.bag.length ? `, and ${now.bag.map((g) => `${g.n} ${g.emoji}`).join(' ')} in the bag` : ''}`);
  }

  function buy(id) {
    const line = at?.has(bridge.counter.now()).find((l) => l.id === id);
    if (!line) return;
    const { done, says: word } = bridge.counter.buy(line.price, line.does);
    says.textContent = word || (done ? at.thanks ?? 'There you are.' : '');
    says.classList.toggle('no', !done);
    took = done ? { id, until: performance.now() + 900 } : took;
    if (done) bridge.feel?.(14);
    /* What is sat over takes its time, and that is not spent in front of a list. But
       there is time to read what they said first (sitAWhile in script.js). */
    if (done && line.does.sit) setTimeout(shut, 2200);
    if (at) draw();
  }

  function show({ id, name: called }) {
    const what = COUNTERS[id];
    if (!what) return false;
    at = what;
    drawn = '';
    took = { id: null, until: 0 };
    box.style.setProperty('--paint', what.paint);
    box.style.setProperty('--stripe', what.stripe);
    name.textContent = called;
    says.textContent = `${what.who}: “${what.says}”`;
    says.classList.remove('no');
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
    at = null;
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
    const line = list.children[Number(e.key) - 1]?.firstChild;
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
  return { show, shut, covers, open: () => !!at };
}
