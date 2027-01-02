/* The drawings on what is pressed, where that is pressed with a thumb (hand.css):
   one hand's work, two units thick with round ends, and drawn for this. What the
   telephone itself has for a basket or a bus is another drawing on each of them,
   and on some of them a cartoon.

   FarmIcons.of(target)   which one says what the button would do
   FarmIcons.draw(name)   that, as an <svg>
   FarmIcons.crop(name)   what grows, in its own colours */
(() => {
  const LINES = {
    pick: 'M4 11h16l-1.6 8.2a1 1 0 0 1-1 .8H6.6a1 1 0 0 1-1-.8zM7 11a5 5 0 0 1 10 0M9.5 14.3v2.6M14.5 14.3v2.6',
    sow: 'M12 20v-8M12 12.5c0-4-2.8-6.3-7-6.3 0 4 2.6 6.3 7 6.3zM12 10.4C12 7 14.4 5 18.6 5c0 3.6-2.4 5.4-6.6 5.4M5 20h14',
    spade: 'M12 3v10M9 3h6M8 13h8v3.2a4 4 0 0 1-8 0z',
    open: 'M6 11h12v9H6zM8.5 11V7.6a3.5 3.5 0 0 1 6.7-1.3M12 14.5v2',
    lock: 'M6 11h12v9H6zM8.5 11V7.6a3.5 3.5 0 0 1 7 0V11M12 14.5v2',
    feed: 'M4 12h16a8 8 0 0 1-5 7.4v.6H9v-.6A8 8 0 0 1 4 12zM9 8.8V7M12 8.6V5.2M15 8.8V7',
    milk: 'M6 9h12l-1.5 11h-9zM6 9a6 4.5 0 0 1 12 0M7 13.5h10',
    egg: 'M12 4c3.5 0 6 5 6 9.2a6 6 0 0 1-12 0C6 9 8.5 4 12 4z',
    wool: 'M7 17.5a3.6 3.6 0 0 1-.5-7.1A4.2 4.2 0 0 1 14 8.2a3.7 3.7 0 0 1 4.3 3.9 2.8 2.8 0 0 1-1.3 5.4zM9.5 13c1.2-1.2 3.2-1.1 4.3.2',
    car: 'M4 16.5V13l1.9-4.7A2 2 0 0 1 7.8 7h8.4a2 2 0 0 1 1.9 1.3L20 13v3.5zM4.5 12.5h15M7 16.5V19M17 16.5V19M7.5 14.6h.01M16.5 14.6h.01',
    park: 'M8.5 20V4H13a4.6 4.6 0 0 1 0 9.2H8.5',
    stop: 'M8 13V6.5a1.5 1.5 0 0 1 3 0V11M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6c-3 0-4.2-1.6-5.6-4.3L4 13c1.2-1.2 2.9-.8 4 1.2',
    door: 'M6.5 20V4h11v16M4 20h16M14 12h.01',
    out: 'M12 4h7v16h-7M15 12H4M8 8l-4 4 4 4',
    bed: 'M3.5 19V6M3.5 16h17M20.5 19v-4.5a3 3 0 0 0-3-3H10V16M6.8 12.6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z',
    tools: 'M15.5 3.8a5 5 0 0 0-5.3 6.9L4 17l3 3 6.3-6.2a5 5 0 0 0 6.9-5.3l-3 2.2-2.9-.9-.9-2.9z',
    load: 'M4 12h16v8H4zM9 12v8M15 12v8M12 8.5v-6M9.3 5L12 2.3 14.7 5',
    unload: 'M4 12h16v8H4zM9 12v8M15 12v8M12 2.3v6M9.3 5.8L12 8.5l2.7-2.7',
    wash: 'M3.5 6l2 12L8 9.5l2.5 8.5 2-12M20.5 8a3.3 3.3 0 0 0-5.3 2.6v2.8A3.3 3.3 0 0 0 20.5 16',
    talk: 'M4 5h16v11h-8.5L7 20v-4H4zM8 9h8M8 12h5',
    yes: 'M5 12.5l4.6 4.6L19.5 7',
    give: 'M8 3.5h8v6H8zM12 3.5v6M3 14.5h3.5l4 2h4a1.5 1.5 0 0 1 0 3H8.5L3 18.5M14.5 16.8l4.7-2.5',
    home: 'M4 11.5L12 4l8 7.5M6 10v10h12V10M10 20v-6h4v6',
    key: 'M11.5 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM11.5 12H21v3.5M17 12v3',
    bus: 'M4 6h16v11H4zM4 11.5h16M12 6v5.5M7 17v2M17 17v2M7.5 14.3h.01M16.5 14.3h.01',
    piano: 'M4 5h16v14H4zM4 12h16M9.3 12v7M14.7 12v7M8 12v3.6M10.6 12v3.6M13.4 12v3.6M16 12v3.6',
    seat: 'M7 4v16M7 13h10.5v7M7 16.5h10.5',
    up: 'M12 20V5M6 11l6-6 6 6',
    coins: 'M19 6.5c0 1.7-3.1 3-7 3s-7-1.3-7-3 3.1-3 7-3 7 1.3 7 3zM5 6.5v5.2c0 1.7 3.1 3 7 3s7-1.3 7-3V6.5M5 11.7v5.2c0 1.7 3.1 3 7 3s7-1.3 7-3v-5.2',
    moon: 'M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z',
    seeds: 'M6 4h12v16H6zM6 8h12M12 17.5v-4.3M12 13.2c0-1.9-1.2-2.7-3-2.7 0 1.9 1.1 2.7 3 2.7zM12 12.6c0-1.4 1-2.1 2.7-2.1 0 1.5-1 2.1-2.7 2.1',
    pet: 'M12 12.2c-2.7 0-5.2 2.6-5.2 4.9 0 1.6 1.2 2.6 2.7 2.6 1 0 1.6-.5 2.5-.5s1.5.5 2.5.5c1.5 0 2.7-1 2.7-2.6 0-2.3-2.5-4.9-5.2-4.9zM5 12.8a1.5 1.9 0 1 0 0-3.8 1.5 1.9 0 0 0 0 3.8zM19 12.8a1.5 1.9 0 1 0 0-3.8 1.5 1.9 0 0 0 0 3.8zM9.4 8.3a1.5 1.9 0 1 0 0-3.8 1.5 1.9 0 0 0 0 3.8zM14.6 8.3a1.5 1.9 0 1 0 0-3.8 1.5 1.9 0 0 0 0 3.8z',
    pot: 'M5.5 11h13v6a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3zM5.5 13H3.2M18.5 13h2.3M9 8c-1-1.2 1-2.2 0-3.6M12.2 8c-1-1.2 1-2.2 0-3.6M15.4 8c-1-1.2 1-2.2 0-3.6',
    fruit: 'M8 20.2a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2zM16.6 18.4a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM8.4 13c.3-3.6 2-6.6 5.2-8.6M16.4 12c-.2-3-1-5.6-2.8-7.6M13.6 4.4c2.2-1.4 4.6-1.2 6.4.4-2 1.7-4.5 1.8-6.4-.4z',
    look: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.2 15.2L20 20',
    menu: 'M5 7h14M5 12h14M5 17h14',
  };
  const leaf = (d, c = '#6fae4a') => `<path d="${d}" fill="${c}"/>`;
  const CROPS = {
    wheat: `<path d="M12 22V9" stroke="#b9862a" stroke-width="1.6" stroke-linecap="round"/>${[[12, 5, 0], [9.3, 8.6, -32], [14.7, 8.6, 32], [9.3, 12.6, -32], [14.7, 12.6, 32], [9.3, 16.6, -32], [14.7, 16.6, 32]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="1.8" ry="3" fill="#f2c14e" stroke="#c9952f" stroke-width=".6" transform="rotate(${a} ${x} ${y})"/>`).join('')}`,
    greens: '<circle cx="12" cy="13" r="8.5" fill="#79b851"/><path d="M12 21.5c-5-2-6.5-8-3.5-12.5M12 21.5c5-2 6.5-8 3.5-12.5M12 21.5V8" stroke="#d9efb8" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M4 11c1-5 4.5-7 8-7s7 2 8 7c-2-2-5-3-8-3s-6 1-8 3z" fill="#95cf68"/>',
    corn: `<ellipse cx="12" cy="11" rx="4.6" ry="8.8" fill="#f7cf45"/><path d="M10 4.5v13M12 3v15M14 4.5v13M7.8 8h8.4M7.5 11h9M7.8 14h8.4" stroke="#d9a62c" stroke-width=".8"/>${leaf('M12 22c-6-1-7-7-6.5-12 2.5 3 5 6 6.5 12z')}${leaf('M12 22c6-1 7-7 6.5-12-2.5 3-5 6-6.5 12z', '#5f9c3e')}`,
    cucumber: '<rect x="8.2" y="2.5" width="7.6" height="19" rx="3.8" fill="#4f9a45" transform="rotate(38 12 12)"/><path d="M15.8 7.2l-6.5 8.4M17.4 9l-5.7 7.3M13.6 6.4l-5 6.4" stroke="#8ecb74" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="2.5 2"/>',
    carrot: `<path d="M8.3 8.5c2-1.6 5.4-1.6 7.4 0C16 13 14 19 12 22 10 19 8 13 8.3 8.5z" fill="#f08a34"/><path d="M9 12h2.5M12.5 15H15M10 17.5h1.8" stroke="#c9661b" stroke-width="1" stroke-linecap="round"/>${leaf('M12 8.5C10.5 6 8.5 5 6.5 4.5 8 7 9.5 8.5 12 8.5zM12 8.5c1.5-2.5 3.5-3.5 5.5-4-1.5 2.5-3 4-5.5 4zM12 8.5c-1.2-2.6-1-4.6 0-6.5 1 1.9 1.2 3.9 0 6.5z')}`,
    tomato: `<circle cx="12" cy="13.5" r="8" fill="#e2483a"/><path d="M7.5 11.5a5 5 0 0 1 2.3-2" stroke="#ff9c86" stroke-width="1.6" fill="none" stroke-linecap="round"/>${leaf('M12 9.5c-1.8 0-3.5.8-4.8 0 1.5-1.2 2.6-2 4-2.3L12 4l.9 3.2c1.3.3 2.4 1.1 3.9 2.3-1.3.8-3 0-4.8 0z', '#4f8f3b')}`,
    pumpkin: '<path d="M12 7V4.2c.3-1 1.2-1.6 2.3-1.7" stroke="#5f8a3a" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="7.5" cy="14" rx="4.8" ry="6.8" fill="#e27d22"/><ellipse cx="16.5" cy="14" rx="4.8" ry="6.8" fill="#e27d22"/><ellipse cx="12" cy="14" rx="4.3" ry="7.3" fill="#f59a37"/>',
    aubergine: `<path d="M14.8 7.8c4.2 2.6 5 8.5 1.7 11.7-3.6 3.4-10 2.6-11.6-1.5-1.8-4.7 3.2-5 5.6-8.4z" fill="#6b3f92"/><path d="M8 16c.5-1.5 2.3-2.4 3.5-3.8" stroke="#a982cc" stroke-width="1.5" fill="none" stroke-linecap="round"/>${leaf('M9.8 9.8c-.3-2 .7-3.9 2.8-4.5L14.8 2l1.3 1-1.8 2.9c1.7.7 2.4 2.4 1.9 4.2-1.7-1.7-4.1-1.7-6.4-.3z', '#5d9443')}`,
  };
  const svg = (inside, more = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"${more}>${inside}</svg>`;

  const PLOT = { plant: 'sow', harvest: 'pick', clear: 'spade', unlock: 'open' };
  const GIVES = { cow: 'milk', chicken: 'egg', sheep: 'wool' };
  const TOWN = { talk: 'talk', short: 'talk', accept: 'yes', deliver: 'give', far: 'car', fetch: 'home', key: 'key', ride: 'bus', wave: 'bus', sit: 'seat', play: 'piano', stand: 'up', sell: 'coins', bare: 'pick', away: 'pick', shut: 'lock', pet: 'pet', fruit: 'fruit', cook: 'pot' };
  /** What there is nothing to be done about but to be told: said, and not a button to look at. */
  const TOLD = new Set(['far', 'fetch', 'short', 'away', 'bare', 'shut']);
  function of(t) {
    if (!t) return null;
    if (t.town) return TOWN[t.what] ?? 'talk';
    if (t.type === 'plot') return PLOT[t.intent] ?? 'sow';
    if (t.type === 'animal') return t.intent === 'collect' ? GIVES[t.kind] ?? 'pick' : 'feed';
    if (t.type === 'store') return t.act === 'take' ? 'load' : 'unload';
    if (t.type === 'privy') return t.act === 'in' ? 'wash' : 'out';
    return { car: 'car', park: 'park', halt: 'stop', enter: t.shut ? 'lock' : 'door', leave: 'out', counter: 'tools', look: 'look', bed: 'bed', shelves: 'pick' }[t.type] ?? 'yes';
  }
  window.FarmIcons = {
    names: Object.keys(LINES),
    crops: Object.keys(CROPS),
    of,
    told: (t) => !!t && (t.town ? TOLD.has(t.what) : t.type === 'enter' && !!t.shut),
    draw: (name) => svg(`<path d="${LINES[name] ?? LINES.yes}"/>`, ' class="line-icon"'),
    crop: (name) => svg(CROPS[name] ?? CROPS.wheat, ' class="crop-icon"'),
  };
})();
