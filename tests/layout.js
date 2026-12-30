/* What is laid over the picture where it is held in a hand, and what is wrong with
   that: out of a thumb's reach, too small for one, over something else, off the
   glass, or more of it than anybody asked for. `safe` is how much of the glass is
   lost to a notch and to round corners. */
export const layout = (page, safe = {}) => page.evaluate(({ top = 0, left = 0, right = 0, bottom = 0 }) => {
  const [W, H] = [innerWidth, innerHeight]; const m = new Uint8Array(W * H);
  const seen = (e) => !!e && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 0;
  /* What it hides, round where it is round. */
  const paint = (e, inset = 0) => {
    const b = e.getBoundingClientRect(); const [w, h, l, t] = [b.width - inset * 2, b.height - inset * 2, b.left + inset, b.top + inset]; const by = getComputedStyle(e).borderTopLeftRadius;
    const r = inset ? w / 2 : Math.min(parseFloat(by) * (by.endsWith('%') ? w / 100 : 1) || 0, w / 2, h / 2);
    for (let y = Math.max(0, Math.floor(t)); y < Math.min(H, t + h); y += 1) for (let x = Math.max(0, Math.floor(l)); x < Math.min(W, l + w); x += 1) { const [dx, dy] = [Math.max(l + r - x, x - (l + w - r), 0), Math.max(t + r - y, y - (t + h - r), 0)]; if (dx * dx + dy * dy <= r * r) m[y * W + x] = 1; }
  };
  const all = (qs) => qs.flatMap((q) => [...document.querySelectorAll(q)]).filter(seen);
  all(['.stats', '#townMap', '.ap-face', '.ap-say', '#seedHand', '#menuBtn', '.errand-note', '.street-name', '.where-now']).forEach((e) => paint(e)); all(['#driveStick']).forEach((e) => paint(e, 32));
  const far = (e) => { const b = (e.querySelector('.ap-face') ?? e).getBoundingClientRect(); const [x, y] = [(b.left + b.right) / 2, (b.top + b.bottom) / 2]; return Math.min(Math.hypot(x, H - y), Math.hypot(W - x, H - y)); };
  const played = all(['#driveStick', '#actionPrompt', '#seedHand', '#menuBtn']); const others = all(['#townMap', '.errand-note:not(.here)', '#wholeBtn', '.seed-btn', '.tab-btn', '.farmer-feed-btn']);
  const wrong = [];
  for (const e of played) if (far(e) > 200 + Math.max(left, right, bottom)) wrong.push(`${e.id} is ${far(e).toFixed(0)} px off`);
  for (const e of [...played, ...others]) { const b = e.getBoundingClientRect(); if (Math.min(b.width, b.height) < 44) wrong.push(`${e.id || e.className} is ${b.width.toFixed(0)} by ${b.height.toFixed(0)}`); }
  if (played.length + others.length > 5) wrong.push(`there are ${played.length + others.length} of them: ${[...played, ...others].map((e) => e.id || e.className)}`);
  const walk = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const p = walk.currentNode.parentElement; const b = p.getBoundingClientRect(); if (!walk.currentNode.textContent.trim() || !seen(p) || b.width < 2 || b.bottom < 0 || b.top > H || getComputedStyle(p).clipPath !== 'none') continue; const f = parseFloat(getComputedStyle(p).fontSize); if (f < 12) wrong.push(`letters of ${f} px in ${p.id || p.className}`); }
  const boxes = all(['.stats', '#townMap', '#actionPrompt', '#seedHand', '#menuBtn', '.errand-note', '.street-name', '.where-now', '#driveStick', '#sleepBtn', '#farmerFeedBtn', '.first-steps', '.toast', '.speech']).map((e) => [e.id || e.className, e.getBoundingClientRect()]);
  // For as long as somebody is talking that is what is being read, and may be over whatever else is: but the coins and the clock are over it.
  const read = (p, q) => p.startsWith('speech') && q !== 'stats';
  boxes.forEach(([p, a], i) => {
    if (a.left < left - 0.5 || a.right > W - right + 0.5 || a.top < top - 0.5 || a.bottom > H - bottom + 0.5) wrong.push(`${p} is off the screen`);
    for (const [q, b] of boxes.slice(i + 1)) if (!(read(p, q) || read(q, p)) && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) wrong.push(`${p} is over ${q}`);
  });
  return { covered: (100 * m.reduce((a, b) => a + b, 0)) / (W * H), there: [...played, ...others].map((e) => e.id || e.className), wrong };
}, safe);
