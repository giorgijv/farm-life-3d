/* journey.js — a day in Kutaisi.
 *
 * The town itself is not here to be walked about in, and nothing pretends that it is: the
 * picture goes dark, and what comes back from there is a postcard. There are four, each
 * day there another, and then they begin again. They are painted here, when one is wanted,
 * and what is told of the town on them is so.
 *
 * All that is to be settled is settled before the card is looked at: whoever puts the game
 * away over it has had their day, and has been paid for it.
 */
const DEG = Math.PI / 180;
const [W, H] = [900, 600];
const noise = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const wait = (s) => new Promise((done) => { setTimeout(done, s * 1000); });

/* -------------------------------------------------------------------- */
/* What they are painted with                                            */
/* -------------------------------------------------------------------- */
const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const oval = (g, c, x, y, a, b = a, turn = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, Math.PI * 2); g.fill(); };
const shape = (g, c, points) => { g.fillStyle = c; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const line = (g, c, wide, points) => { g.strokeStyle = c; g.lineWidth = wide; g.lineCap = g.lineJoin = 'round'; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const curve = (g, c, wide, [a, b, m, n, e, f]) => { g.strokeStyle = c; g.lineWidth = wide; g.lineCap = 'round'; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(m, n, e, f); g.stroke(); };
const down = (g, y0, y1, ...stops) => { const s = g.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => s.addColorStop(i / (stops.length - 1), c)); return s; };

function sky(g, to, ...colours) {
  g.fillStyle = down(g, 0, to, ...colours); g.fillRect(0, 0, W, to + 2);
  for (let i = 0; i < 5; i += 1) { const [x, y, s] = [noise(i * 3 + to) * W, 40 + noise(i * 5 + to) * to * 0.36, 0.6 + noise(i * 7) * 0.8]; for (let k = 0; k < 6; k += 1) oval(g, 'rgba(255,250,238,0.34)', x + (k - 2.5) * 26 * s, y + Math.sin(k * 2.1) * 6 * s, 34 * s, 13 * s); }
}
/** A hill, or a line of trees, from one side of the card to the other. */
function ridge(g, c, y, high, step, seed) {
  g.fillStyle = c; g.beginPath(); g.moveTo(0, H); g.lineTo(0, y);
  for (let x = 0; x <= W; x += step) g.lineTo(x, y - (Math.sin(x * 0.006 + seed) * 0.5 + 0.5) * high - noise(x + seed) * high * 0.22);
  g.lineTo(W, H); g.fill();
}
function tree(g, x, y, r, seed, [dark, mid, light] = ['#3f6438', '#55803f', '#7ba052']) {
  rect(g, '#6a4a30', x - r * 0.08, y - r * 0.6, r * 0.16, r * 0.72);
  for (const [c, s, dx, dy] of [[dark, 1, 0.06, 0.08], [mid, 0.8, -0.06, -0.06], [light, 0.42, -0.24, -0.26]]) for (let i = 0; i < 9; i += 1) { const t = i * 40 * DEG + seed; oval(g, c, x + (Math.cos(t) * 0.52 * s + dx) * r, y - r * 1.25 + (Math.sin(t) * 0.42 * s + dy) * r, r * 0.4 * s, r * 0.34 * s); }
}
/** Somebody, from as far off as people are on a postcard. */
function person(g, x, y, h, [coat, legs = '#3b3a42', hair = '#3a281c', skin = '#dba982'], { bag, turn = 1 } = {}) {
  oval(g, 'rgba(40,30,20,0.24)', x + h * 0.1, y, h * 0.24, h * 0.05);
  rect(g, legs, x - h * 0.09, y - h * 0.47, h * 0.075, h * 0.47); rect(g, legs, x + h * 0.02, y - h * 0.47, h * 0.075, h * 0.47);
  g.fillStyle = coat; g.beginPath(); g.moveTo(x - h * 0.1, y - h * 0.84); g.quadraticCurveTo(x, y - h * 0.88, x + h * 0.1, y - h * 0.84); g.lineTo(x + h * 0.13, y - h * 0.42); g.lineTo(x - h * 0.13, y - h * 0.42); g.fill();
  line(g, coat, h * 0.06, [[x - h * 0.1, y - h * 0.79], [x - h * 0.15, y - h * 0.5]]); line(g, coat, h * 0.06, [[x + h * 0.1, y - h * 0.79], [x + h * 0.16 * turn, y - h * 0.52]]);
  oval(g, skin, x, y - h * 0.93, h * 0.062, h * 0.076); g.fillStyle = hair; g.beginPath(); g.arc(x - turn * h * 0.008, y - h * 0.95, h * 0.071, 150 * DEG, 372 * DEG); g.fill();
  if (bag) shape(g, bag, [[x + h * 0.1 * turn, y - h * 0.48], [x + h * 0.25 * turn, y - h * 0.48], [x + h * 0.27 * turn, y - h * 0.26], [x + h * 0.08 * turn, y - h * 0.26]]);
}
/** The front of a house in an old town: so many windows by so many, and a roof. */
function house(g, x, y, w, h, [wall, roof, trim = '#f6efdf'], cols, rows, { balcony } = {}) {
  rect(g, wall, x, y - h, w, h); g.fillStyle = 'rgba(60,40,20,0.10)'; g.fillRect(x + w * 0.86, y - h, w * 0.14, h); shape(g, roof, [[x - 5, y - h], [x + w + 5, y - h], [x + w - 12, y - h - 24], [x + 12, y - h - 24]]); rect(g, trim, x - 3, y - h, w + 6, 5);
  const [a, b] = [w / cols, h / rows];
  for (let c = 0; c < cols; c += 1) for (let r = 0; r < rows; r += 1) { const [u, v] = [x + (c + 0.5) * a, y - h + (r + 0.24) * b]; rect(g, trim, u - a * 0.23, v - 3, a * 0.46, b * 0.58 + 5); rect(g, '#5b7480', u - a * 0.18, v, a * 0.36, b * 0.56); rect(g, 'rgba(255,255,255,0.3)', u - a * 0.18, v, a * 0.15, b * 0.56); rect(g, trim, u - 1, v, 2, b * 0.56); }
  if (balcony) { const v = y - h + b * 0.92; rect(g, balcony, x + w * 0.1, v, w * 0.8, 6); for (let i = 0; i <= 16; i += 1) rect(g, balcony, x + w * 0.1 + (w * 0.8 * i) / 16 - 1, v - 22, 2.4, 22); rect(g, balcony, x + w * 0.1, v - 25, w * 0.8, 4); }
}

/* -------------------------------------------------------------------- */
/* The four of them                                                      */
/* -------------------------------------------------------------------- */
const GOLD = ['#8a5f16', '#cf9a2c', '#f6d777'];
/** Something with four legs, out of gold: what it is goes by what it has on its head. */
function beast(g, x, y, s, way, horns) {
  for (const [c, o] of [[GOLD[0], 2.4], [GOLD[1], 0]]) {
    for (const l of [-0.3, -0.18, 0.2, 0.32]) line(g, c, s * 0.075, [[x + o + l * s * way, y - s * 0.3], [x + o + (l + 0.02) * s * way, y]]);
    oval(g, c, x + o, y - s * 0.44, s * 0.42, s * 0.17); line(g, c, s * 0.16, [[x + o + s * 0.32 * way, y - s * 0.5], [x + o + s * 0.47 * way, y - s * 0.82]]); oval(g, c, x + o + s * 0.56 * way, y - s * 0.86, s * 0.14, s * 0.082, 0.35 * way); line(g, c, s * 0.05, [[x + o - s * 0.4 * way, y - s * 0.5], [x + o - s * 0.52 * way, y - s * 0.3]]);
    if (horns === 'deer') for (const e of [0, 0.12]) { line(g, c, s * 0.035, [[x + o + (0.46 + e) * s * way, y - s * 0.92], [x + o + (0.4 + e) * s * way, y - s * 1.24], [x + o + (0.5 + e) * s * way, y - s * 1.36]]); line(g, c, s * 0.03, [[x + o + (0.42 + e) * s * way, y - s * 1.1], [x + o + (0.54 + e) * s * way, y - s * 1.16]]); }
    if (horns === 'ram') { g.strokeStyle = c; g.lineWidth = s * 0.06; g.beginPath(); g.arc(x + o + s * 0.44 * way, y - s * 0.86, s * 0.11, 0, 300 * DEG); g.stroke(); }
    if (horns === 'mane') line(g, c, s * 0.1, [[x + o + s * 0.24 * way, y - s * 0.56], [x + o + s * 0.4 * way, y - s * 0.95]]);
  }
  curve(g, GOLD[2], s * 0.035, [x - s * 0.3, y - s * 0.56, x, y - s * 0.63, x + s * 0.3, y - s * 0.56]);
}
function fountain(g) {
  sky(g, 380, '#8fbbd2', '#cfe2e2', '#f4ead2'); ridge(g, '#8ba79a', 330, 40, 30, 2);
  house(g, -30, 400, 190, 190, ['#e9d5b0', '#a4604a'], 4, 3, { balcony: '#6f4a30' }); house(g, 160, 400, 150, 160, ['#dfe4dc', '#8f9aa0'], 3, 2); house(g, 590, 400, 160, 175, ['#e8bfa4', '#a4604a'], 3, 3, { balcony: '#54705f' }); house(g, 750, 400, 190, 205, ['#efe4c8', '#77858c'], 4, 3);
  for (const [x, r, s] of [[60, 52, 1], [205, 44, 2], [330, 38, 3], [590, 40, 4], [715, 48, 5], [860, 56, 6]]) tree(g, x, 408, r, s);
  rect(g, down(g, 400, H, '#d9cbb0', '#c1ae8e'), 0, 400, W, 200); g.strokeStyle = 'rgba(110,85,55,0.16)'; g.lineWidth = 2; for (let i = -9; i < 20; i += 1) { g.beginPath(); g.moveTo(450 + (i - 5) * 46, 400); g.lineTo(450 + (i - 5) * 128, H); g.stroke(); } for (const y of [412, 430, 456, 492, 540]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  for (const [x, y, h, c, more] of [[110, 446, 62, ['#a8463a', '#2f3440'], { bag: '#e0c25a' }], [150, 448, 58, ['#3f6a86', '#2b2f3a', '#c9c3ba']], [770, 442, 60, ['#6a7f4a', '#3a3630', '#7a4a26'], { turn: -1 }], [806, 446, 42, ['#e0a03a', '#4a5a86']], [838, 445, 61, ['#7a4468', '#7a4468', '#2a1a14']]]) person(g, x, y, h, c, more);
  // Three basins, one over another; and all of it that is gold was once in the ground.
  oval(g, 'rgba(70,50,30,0.22)', 462, 520, 296, 46); const basin = (y, a, b, up) => { oval(g, '#b3a489', 450, y + up, a, b); rect(g, down(g, y, y + up, '#efe6d2', '#c6b795'), 450 - a, y, a * 2, up); oval(g, '#efe6d2', 450, y, a, b); oval(g, '#6fa9bb', 450, y, a - 13, b - 6); oval(g, '#a7d0d8', 450 - a * 0.2, y - b * 0.12, a * 0.48, b * 0.34); };
  basin(474, 276, 44, 32); for (const [x, y, s, way, kind] of [[238, 474, 54, 1, 'ram'], [312, 500, 60, -1, 'deer'], [592, 500, 60, 1, 'ram'], [664, 474, 54, -1, 'deer']]) beast(g, x, y, s, way, kind);
  basin(392, 158, 26, 30); for (const [x, y, s, way, kind] of [[340, 396, 46, -1, 'deer'], [410, 410, 46, -1, 'mane'], [494, 410, 46, 1, 'ram'], [562, 396, 46, 1, 'deer']]) beast(g, x, y, s, way, kind);
  basin(312, 84, 15, 26); rect(g, '#d8c9a8', 436, 258, 28, 56); oval(g, '#efe6d2', 450, 258, 42, 9);
  // The water, from every one of them into the next.
  for (let i = 0; i < 26; i += 1) { const t = (i / 26) * 360 * DEG; const [c, s] = [Math.cos(t), Math.sin(t)]; const w = 0.2 + noise(i * 3) * 0.3; curve(g, `rgba(240,250,252,${w})`, 2.6, [450 + c * 40, 260 + s * 7, 450 + c * 74, 236 + s * 9, 450 + c * 80, 312 + s * 13]); curve(g, `rgba(240,250,252,${w})`, 3, [450 + c * 84, 314 + s * 13, 450 + c * 132, 300 + s * 18, 450 + c * 150, 392 + s * 22]); curve(g, `rgba(240,250,252,${w * 0.95})`, 3.4, [450 + c * 158, 396 + s * 23, 450 + c * 226, 378 + s * 30, 450 + c * 256, 474 + s * 38]); }
  // And at the very top the two that are on all the cards.
  beast(g, 424, 252, 74, -1, 'mane'); beast(g, 478, 252, 74, 1, 'mane');
  person(g, 206, 566, 116, ['#3a5a4a', '#33363f', '#4a2c1e'], { bag: '#b5523f' }); person(g, 262, 560, 78, ['#d9843a', '#4f6a8a']);
}
/** The whole of a country's past, in one colour of clay. */
function relief(g, x, y, w, h) {
  rect(g, down(g, y, y + h, '#c47a4c', '#a95f37'), x, y, w, h); const [lit, dim] = ['#e0a274', '#84452a'];
  const put = (draw) => { g.save(); g.translate(3, 3); draw(dim); g.restore(); draw(lit); };
  put((c) => { oval(g, c, x + 74, y + 44, 21); for (let i = 0; i < 12; i += 1) { const t = i * 30 * DEG; line(g, c, 4, [[x + 74 + Math.cos(t) * 28, y + 44 + Math.sin(t) * 28], [x + 74 + Math.cos(t) * 41, y + 44 + Math.sin(t) * 41]]); } });
  // A ship that came from the sea for something; and whoever had it.
  put((c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + 136, y + h - 46); g.quadraticCurveTo(x + 206, y + h - 4, x + 292, y + h - 52); g.lineTo(x + 274, y + h - 26); g.quadraticCurveTo(x + 206, y + h + 12, x + 152, y + h - 24); g.fill(); line(g, c, 5, [[x + 212, y + h - 34], [x + 212, y + 22]]); shape(g, c, [[x + 218, y + 30], [x + 274, y + 88], [x + 218, y + 96]]); shape(g, c, [[x + 206, y + 38], [x + 160, y + 92], [x + 206, y + 98]]); for (let i = 0; i < 6; i += 1) line(g, c, 3, [[x + 162 + i * 19, y + h - 26], [x + 154 + i * 19, y + h - 6]]); });
  const walks = (at, kind) => put((c) => { oval(g, c, at, y + 38, 9.5, 11); shape(g, c, [[at - 13, y + 52], [at + 13, y + 52], [at + 18, y + h - 26], [at - 18, y + h - 26]]); line(g, c, 6, [[at - 7, y + h - 28], [at - 11, y + h - 6]]); line(g, c, 6, [[at + 7, y + h - 28], [at + 11, y + h - 6]]); if (kind === 0) { line(g, c, 4, [[at + 22, y + 16], [at + 22, y + h - 8]]); shape(g, c, [[at + 15, y + 26], [at + 22, y + 8], [at + 29, y + 26]]); } if (kind === 1) { line(g, c, 5, [[at + 12, y + 62], [at + 27, y + 44]]); g.beginPath(); g.fillStyle = c; g.moveTo(at + 20, y + 44); g.quadraticCurveTo(at + 38, y + 40, at + 34, y + 20); g.lineTo(at + 27, y + 22); g.quadraticCurveTo(at + 27, y + 36, at + 18, y + 38); g.fill(); } if (kind === 2) for (let i = 0; i < 6; i += 1) oval(g, c, at + 21 + (i % 3) * 7, y + 62 + Math.floor(i / 3) * 8, 4.4); });
  for (let i = 0; i < 4; i += 1) walks(x + 336 + i * 48, i % 3);
  put((c) => { const [a, b] = [x + 566, y + h - 8]; for (const l of [-34, -22, 20, 32]) line(g, c, 7, [[a + l, b - 38], [a + l + 3, b]]); oval(g, c, a, b - 50, 46, 19); line(g, c, 17, [[a + 36, b - 58], [a + 54, b - 90]]); oval(g, c, a + 64, b - 94, 16, 9, 0.35); g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); g.arc(a + 48, b - 94, 13, 0, 300 * DEG); g.stroke(); });
  for (let i = 0; i < 3; i += 1) walks(x + 654 + i * 45, (i + 1) % 3);
  rect(g, '#e9d9bb', x - 6, y - 8, w + 12, 9); rect(g, '#e9d9bb', x - 6, y + h, w + 12, 9);
}
function bazaar(g) {
  sky(g, 200, '#9cc3d3', '#dbe6dd', '#f4ead2'); ridge(g, '#7f9f86', 150, 60, 24, 5); house(g, -20, 330, 80, 250, ['#e6cfa6', '#a4604a'], 2, 3); house(g, 852, 330, 90, 240, ['#dfe0d4', '#8a959c'], 2, 3);
  rect(g, down(g, 86, 400, '#efe3c6', '#d9c8a4'), 46, 86, 808, 320); rect(g, '#7e8a83', 34, 74, 832, 15); relief(g, 62, 106, 776, 142);
  // In under it: arches, and inside it is dark and smells of everything at once.
  for (let i = 0; i < 6; i += 1) { const x = 76 + i * 128; g.fillStyle = '#3a3b33'; g.beginPath(); g.moveTo(x, 420); g.lineTo(x, 320); g.arc(x + 54, 320, 54, Math.PI, 0); g.lineTo(x + 108, 420); g.fill(); for (let k = 0; k < 14; k += 1) oval(g, ['#8f6a34', '#6f8a48', '#9a4a34', '#b08a40'][k % 4], x + 14 + noise(i * 9 + k) * 80, 360 + noise(i * 5 + k * 3) * 44, 6); oval(g, '#f7dc98', x + 54, 306, 6); }
  rect(g, down(g, 400, H, '#c9bda2', '#a89a7e'), 0, 400, W, 200);
  for (const [x, y, h, c, more] of [[128, 436, 74, ['#4a6a88', '#2f323c', '#c9c3ba'], { bag: '#d8b24a' }], [352, 432, 70, ['#8a3f58', '#8a3f58', '#3a281c'], { turn: -1, bag: '#e9dfc8' }], [470, 436, 76, ['#5f7a4a', '#33363f', '#2a1a14']], [716, 432, 72, ['#c9742e', '#3a3a44', '#7a4a26'], { turn: -1 }], [768, 436, 50, ['#3f8a86', '#5a4a6a']]]) person(g, x, y, h, c, more);
  // And out here everybody who had no room in there: awnings, and what is under them.
  const stall = (x, y, w, [a, b], heaps, who) => {
    rect(g, '#6f4a2c', x + 6, y - 116, 7, 118); rect(g, '#6f4a2c', x + w - 13, y - 116, 7, 118); if (who) person(g, x + w * 0.5, y + 6, 106, who); const n = Math.round(w / 24);
    for (let i = 0; i < n; i += 1) { const [p, q] = [(w / n) * i, (w / n) * (i + 1)]; shape(g, i % 2 ? a : b, [[x + 10 + p * 0.93, y - 148], [x + 10 + q * 0.93, y - 148], [x + q, y - 112], [x + p, y - 112]]); g.fillStyle = i % 2 ? a : b; g.beginPath(); g.arc(x + (p + q) / 2, y - 112, (q - p) / 2, 0, Math.PI); g.fill(); }
    rect(g, '#8a5f3a', x, y - 34, w, 58); rect(g, '#a87a4c', x - 4, y - 40, w + 8, 9); const m = (w - 12) / heaps.length;
    heaps.forEach((c, i) => { const mid = x + 6 + (i + 0.5) * m; rect(g, '#7a532f', mid - m * 0.46, y - 52, m * 0.92, 14); for (let k = 0; k < 26; k += 1) { const row = Math.floor(k / 8); oval(g, k % 5 === 0 ? 'rgba(255,255,255,0.35)' : c, mid - m * 0.36 + ((k % 8) + row * 0.5) * m * 0.098, y - 54 - row * 8, 6.2, 5.8); } });
  };
  stall(22, 520, 236, ['#b8432f', '#f7efdc'], ['#d1452e', '#7a9c42', '#e8a13a'], ['#efe4cc', '#efe4cc', '#8a8378']); stall(330, 548, 256, ['#2f7a62', '#f7efdc'], ['#8a5a32', '#c9a064', '#6d3148', '#e0b23c'], ['#54688a', '#54688a', '#3a281c']); stall(652, 522, 230, ['#c98a24', '#f7efdc'], ['#5f8a3a', '#e9dfc8', '#c8553a'], ['#7a4468', '#7a4468', '#c9c3ba']);
  person(g, 292, 584, 128, ['#7a5a9a', '#4a6a94', '#2f1f16'], { bag: '#d8b24a' }); person(g, 616, 588, 132, ['#4f6f5a', '#33363f', '#5a3a26'], { turn: -1, bag: '#b8432f' });
}
function bridge(g) {
  sky(g, 330, '#86b4cf', '#c9dfe0', '#f2e6cc'); ridge(g, '#92ad9d', 250, 70, 30, 1); ridge(g, '#6f9068', 292, 34, 14, 3);
  for (const [x, w, h, c, n, r, more] of [[-10, 130, 150, ['#e8cfa2', '#a85c42'], 3, 2, { balcony: '#6f4a30' }], [118, 104, 176, ['#dfe6df', '#8b979c'], 2, 3, {}], [220, 120, 138, ['#e6b698', '#a85c42'], 3, 2, { balcony: '#54705f' }], [600, 110, 150, ['#f0e4c4', '#a85c42'], 3, 2, { balcony: '#6f4a30' }], [708, 92, 182, ['#d6c3cf', '#8b979c'], 2, 3, {}], [798, 130, 146, ['#e9d09a', '#a85c42'], 3, 2, { balcony: '#54705f' }]]) house(g, x, 356, w, h, c, n, r, more);
  for (const [x, r, s] of [[344, 40, 1], [560, 42, 2], [84, 34, 4]]) tree(g, x, 366, r, s); shape(g, '#7f8f62', [[0, 352], [W, 352], [W, 402], [560, 414], [330, 414], [0, 398]]); shape(g, '#a89f8a', [[0, 384], [330, 404], [560, 404], [W, 388], [W, 416], [0, 412]]);
  // The river, and in it what the bridge has its name from.
  rect(g, down(g, 404, H, '#7fb0b4', '#4f8a92', '#3f7580'), 0, 404, W, 196); for (let i = 0; i < 40; i += 1) { const y = 418 + noise(i * 3.3) * 172; const d = (y - 404) / 196; const x = noise(i * 7.1) * W; line(g, 'rgba(232,246,244,0.38)', 1.4 + d * 2, [[x, y], [x + 30 + d * 60, y + 1]]); }
  for (let i = 0; i < 58; i += 1) { const d = noise(i * 5.7) ** 0.8; const [x, y, r] = [noise(i * 9.3) * W, 420 + d * 170, 7 + d * 20 + noise(i) * 8]; oval(g, 'rgba(30,70,78,0.4)', x + 3, y + r * 0.34, r * 1.1, r * 0.42); oval(g, '#d9d6ca', x, y, r, r * 0.5, noise(i * 2) * 0.4); oval(g, '#f8f6ee', x - r * 0.16, y - r * 0.12, r * 0.72, r * 0.3, noise(i * 2) * 0.4); }
  // Of iron, painted white every other year, and for nobody who is in a hurry.
  const deck = (x) => 372 - Math.sin((x / W) * Math.PI) * 34; const along = (dy) => Array.from({ length: 46 }, (_, i) => [i * 20, deck(i * 20) + dy]);
  for (const x of [262, 648]) { rect(g, '#b9b2a2', x - 17, deck(x) + 10, 34, 76); rect(g, '#d6cfbd', x - 17, deck(x) + 10, 12, 76); rect(g, '#cfc8b6', x - 23, deck(x) + 8, 46, 8); } line(g, 'rgba(40,60,64,0.35)', 12, along(18)); line(g, '#e9ebe6', 13, along(8)); line(g, '#aab2ae', 3, along(15));
  for (const [x, h, c, more] of [[118, 78, ['#a8463a', '#33363f'], { bag: '#e9dfc8' }], [566, 80, ['#5a4a7a', '#2f323c', '#2a1a14']], [598, 76, ['#4f7a5a', '#4a463f', '#7a4a26'], { turn: -1 }], [786, 74, ['#c98a34', '#3a3a44', '#c9c3ba'], { turn: -1 }]]) person(g, x, deck(x) + 4, h, c, more);
  line(g, '#fbfcf8', 5, along(-40)); line(g, '#fbfcf8', 2.4, along(-6)); for (let x = 0; x <= W; x += 25) { const y = deck(x); line(g, '#fbfcf8', x % 100 ? 2.2 : 5, [[x, y + 2], [x, y - 40]]); if (x < W) { line(g, 'rgba(251,252,248,0.9)', 1.6, [[x, y - 6], [x + 25, deck(x + 25) - 38]]); line(g, 'rgba(251,252,248,0.9)', 1.6, [[x, y - 38], [x + 25, deck(x + 25) - 6]]); } }
  // He has been sitting there since the film: in bronze, with a hat in each hand.
  const [bx, by] = [398, deck(398) - 42]; const [dim, lit] = ['#4a3a26', '#8a7146'];
  for (const [c, o] of [[dim, 2], [lit, 0]]) { line(g, c, 12, [[bx + o, by - 2], [bx + o + 22, by + 2], [bx + o + 25, by + 34]]); line(g, c, 11, [[bx + o - 4, by - 2], [bx + o + 13, by + 5], [bx + o + 13, by + 38]]); shape(g, c, [[bx + o - 13, by + 3], [bx + o + 10, by + 3], [bx + o + 11, by - 40], [bx + o - 10, by - 41]]); oval(g, c, bx + o + 2, by - 53, 9.5, 11.5); for (const [hx, hy] of [[bx + o + 40, by - 40], [bx + o - 34, by - 14]]) { line(g, c, 7, [[bx + o + (hx > bx ? 7 : -7), by - 34], [hx - (hx > bx ? 10 : -10), hy + 5]]); oval(g, c, hx, hy, 18, 4.6); g.fillStyle = c; g.beginPath(); g.ellipse(hx, hy - 2, 10, 11, 0, Math.PI, 0); g.fill(); } }
  oval(g, lit, bx - 1, by - 60, 9.5, 5.5);
}
function hill(g) {
  sky(g, 380, '#6fa3c8', '#b8d3dc', '#f6dfb6'); ridge(g, '#9fb3b4', 336, 60, 26, 4); ridge(g, '#7f9c84', 366, 40, 18, 6);
  g.fillStyle = down(g, 270, 520, '#86a35a', '#5f8547'); g.beginPath(); g.moveTo(0, 440); g.quadraticCurveTo(170, 330, 330, 306); g.lineTo(640, 302); g.quadraticCurveTo(790, 326, W, 424); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  // Up there since the year 1003, and for a long time without its roof.
  const [stone, shade, roof, rib] = ['#efe2c2', '#cdbb92', '#4f9484', '#3b776b']; oval(g, 'rgba(50,60,30,0.28)', 500, 312, 230, 16);
  const block = (x, w, h, gable) => { rect(g, stone, x, 306 - h, w, h); rect(g, shade, x + w * 0.72, 306 - h, w * 0.28, h); if (gable) { shape(g, stone, [[x, 306 - h], [x + w, 306 - h], [x + w / 2, 306 - h - w * 0.3]]); shape(g, shade, [[x + w * 0.72, 306 - h], [x + w, 306 - h], [x + w * 0.72, 306 - h - w * 0.17]]); line(g, roof, 9, [[x - 8, 309 - h], [x + w / 2, 300 - h - w * 0.3], [x + w + 8, 309 - h]]); } };
  const arch = (x, y, w, h) => { g.fillStyle = '#5a5244'; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - h); g.arc(x, y - h, w / 2, Math.PI, 0); g.lineTo(x + w / 2, y); g.fill(); };
  block(302, 366, 78); shape(g, roof, [[294, 230], [676, 230], [650, 196], [320, 196]]); for (let i = 0; i <= 18; i += 1) line(g, rib, 1.6, [[298 + i * 21, 230], [322 + i * 18.2, 196]]); block(410, 150, 128, true); for (const x of [438, 485, 532]) { arch(x, 300, 22, 66); line(g, shade, 3, [[x - 18, 304], [x - 18, 212], [x, 196], [x + 18, 212], [x + 18, 304]]); } for (const x of [340, 380, 590, 632]) arch(x, 296, 15, 34);
  rect(g, stone, 438, 112, 94, 56); rect(g, shade, 502, 112, 30, 56); for (let i = 0; i < 6; i += 1) { arch(449 + i * 14.4, 158, 7, 28); line(g, shade, 1.8, [[441.6 + i * 14.4, 164], [441.6 + i * 14.4, 120]]); } rect(g, '#f8efd8', 432, 106, 106, 8); shape(g, roof, [[428, 108], [542, 108], [485, 50]]); shape(g, rib, [[506, 108], [542, 108], [485, 50]]); for (const x of [446, 466]) line(g, rib, 1.6, [[x, 108], [485, 52]]); line(g, '#e6bf52', 3.4, [[485, 52], [485, 27]]); line(g, '#e6bf52', 3.4, [[478, 36], [485, 34], [492, 36]]);
  // A tower beside it; the wall; and everybody's cypresses.
  rect(g, stone, 236, 206, 46, 98); rect(g, shade, 268, 206, 14, 98); arch(259, 252, 15, 26); shape(g, roof, [[228, 208], [290, 208], [259, 164]]); line(g, '#d9c9a2', 13, [[100, 372], [200, 330], [300, 312]]); line(g, '#d9c9a2', 13, [[676, 308], [780, 334], [860, 372]]); for (const [x, y, h] of [[206, 338, 74], [716, 320, 82], [742, 328, 66], [174, 352, 58]]) { oval(g, '#33533a', x, y - h / 2, h * 0.13, h * 0.52); oval(g, '#4a7048', x - h * 0.03, y - h / 2, h * 0.06, h * 0.42); }
  for (const [x, y, r, s] of [[60, 452, 44, 1], [140, 424, 36, 2], [330, 404, 30, 3], [560, 398, 32, 4], [812, 420, 40, 6], [690, 392, 28, 5]]) tree(g, x, y, r, s);
  curve(g, '#e6d8b4', 9, [476, 312, 420, 356, 520, 392]); curve(g, '#e6d8b4', 11, [520, 392, 640, 430, 452, 474]);
  // Under it the old town, red roof by red roof, down to the river.
  for (let i = 0; i < 26; i += 1) { const row = i < 13 ? 0 : 1; const x = -30 + (i % 13) * 76 + row * 36; const y = 516 + row * 42 + noise(i * 3) * 12; const w = 62 + noise(i) * 22; const h = 38 + noise(i * 7) * 18; house(g, x, y, w, h, [['#efdcb4', '#e8c6a2', '#dfe2d6', '#f2e8cf'][i % 4], ['#b1563c', '#a44c36', '#bf6546'][i % 3]], 3, 1); if (i % 5 === 2) tree(g, x + w, y + 2, 21, i); }
  rect(g, down(g, 562, H, '#5f9aa2', '#3f7680'), 0, 566, W, 34); for (let i = 0; i < 16; i += 1) line(g, 'rgba(235,247,246,0.5)', 2, [[noise(i * 4) * W, 574 + noise(i * 6) * 22], [noise(i * 4) * W + 44, 575 + noise(i * 6) * 22]]);
}

/* What each of them is, and what there is to be told of the day. */
export const CARDS = [
  { id: 'bazaar', ka: 'მწვანე ბაზარი', name: 'The Green Bazaar', paint: bazaar, tells: (sold) => ['Your place is between somebody with walnuts and somebody with one very large fish.', `On the wall outside, all of old Colchis goes by in clay, out of the stories and into history. It is one of the largest pictures of its kind, and nobody looks up at it, because they are all looking at ${sold ? 'what you have brought' : 'the fish'}.`] },
  { id: 'fountain', ka: 'კოლხური შადრევანი', name: 'The Colchis Fountain', paint: fountain, tells: () => ['It stands on the square in the middle of the town, with some thirty golden beasts in it. All of them were found in the ground round about, and a good deal smaller.', 'Somebody beside you says that the two horses at the top look at whoever has a bus to catch. They did look.'] },
  { id: 'bridge', ka: 'თეთრი ხიდი', name: 'The White Bridge', paint: bridge, tells: () => ['It is called after the stones that lie under it in the river, and it is only for walking.', 'On the rail sits a boy in bronze with two hats, out of a film that everybody here knows. You offered him some of your bread. He was very nice about it.'] },
  { id: 'hill', ka: 'ბაგრატის ტაძარი', name: 'Up the hill', paint: hill, tells: () => ['There was still an hour until the bus, and so you went up to the cathedral. An old inscription says that the floor was laid in the year 1003.', 'From the wall one sees all of the town, and the river, and quite small, down at the station, a bus. Then you ran.'] },
];

/** The card itself, on the good paper. */
export function paint(card, wide = 1200) {
  const c = document.createElement('canvas'); c.width = wide; c.height = Math.round((wide * H) / W); const g = c.getContext('2d'); g.scale(wide / W, wide / W);
  card.paint(g);
  // As it comes out of the machine: a little warmer than the day was, and with a white edge.
  g.fillStyle = 'rgba(255,214,140,0.10)'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(60,30,10,0.035)'; for (let i = 0; i < 900; i += 1) g.fillRect(noise(i * 1.7) * W, noise(i * 3.1) * H, 2, 2);
  const edge = 20; g.lineJoin = 'miter'; g.strokeStyle = '#fbf6e8'; g.lineWidth = edge; g.strokeRect(edge / 2, edge / 2, W - edge, H - edge);
  g.font = '700 27px "Noto Serif Georgian", Georgia, "DejaVu Serif", serif'; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; const words = `ქუთაისი · ${card.ka}`; const long = g.measureText(words).width; g.fillStyle = '#fbf6e8'; g.fillRect(W - edge - long - 26, H - edge - 40, long + 30, 44); g.fillStyle = '#6b2c22'; g.fillText(words, W - edge - 10, H - edge - 10);
  return c;
}

const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text !== undefined) el.textContent = text; return el; };
/** Held up until it has been read: there is no hurry, and nothing else to press. */
function show(card, sold, name) {
  return new Promise((done) => {
    const box = make('dialog', 'postcard'); box.id = 'postcard'; box.setAttribute('aria-labelledby', 'postcardName'); box.setAttribute('aria-describedby', 'postcardText');
    const picture = paint(card, Math.min(1500, Math.max(720, Math.round(Math.min(window.innerWidth, 760) * Math.min(2, window.devicePixelRatio || 1))))); picture.setAttribute('role', 'img'); picture.setAttribute('aria-label', `A postcard: ${card.name}, in Kutaisi`);
    const back = make('div', 'postcard-back'); const text = make('div', 'postcard-text'); text.id = 'postcardText'; const h = make('h2', '', card.name); h.id = 'postcardName';
    text.append(...card.tells(!!sold).map((t) => make('p', '', t))); if (sold) text.append(make('p', 'postcard-sold', sold));
    const go = make('button', 'postcard-go', `🚌 ${name}`); go.type = 'button'; back.append(h, text, go); box.append(picture, back); document.body.append(box);
    // Nobody walks about in the dark with it: the keys are for this, and for nothing behind it.
    const hold = (e) => { e.stopPropagation(); if (!box.contains(document.activeElement)) go.focus({ preventScroll: true }); if (e.type === 'keydown' && e.key === 'Escape') { e.preventDefault(); end(); } };
    let over = false;
    function end() { if (over) return; over = true; for (const kind of ['keydown', 'keyup']) window.removeEventListener(kind, hold, true); box.classList.add('away'); setTimeout(() => { box.close?.(); box.remove(); }, 260); done(); }
    for (const kind of ['keydown', 'keyup']) window.addEventListener(kind, hold, true);
    box.addEventListener('cancel', (e) => { e.preventDefault(); end(); }); go.addEventListener('click', end);
    if (box.showModal) box.showModal(); else box.setAttribute('open', '');
    go.focus({ preventScroll: true });
  });
}

let on = false;
/** `nth` is how many times they have been there before. `dark(work)` is the picture going
    dark for as long as `work` takes, `sell()` is what they had with them turned into money
    and says so, and `pass()` lets the hours go by and says what has come of it at home. */
export async function journey(nth, { dark, sell, pass, home, say, clock }) {
  if (on) return false;
  on = true;
  try {
    await wait(2.4); // for the list to be put away, and what he said to be read
    let [sold, done] = ['', null];
    if (!await dark(async () => { sold = sell(); done = pass(); home(); await wait(0.1); await show(CARDS[nth % CARDS.length], sold, 'Back to Khoni'); })) return false;
    say(`🚌 Khoni again, and it is ${clock()}.${sold ? ` ${sold}` : ''}${done ? ` ${done[0].toUpperCase()}${done.slice(1)}.` : ''}`);
    return true;
  } finally { on = false; }
}
