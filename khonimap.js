/* khonimap.js — the street plan of Khoni, and nothing else.
 *
 * Khoni is a town in Imereti, in the west of Georgia. This is the part of it
 * that was on the map screenshot the request came with: every street and
 * lane, and the green areas, traced by hand in the screenshot's own pixels,
 * each point then moved to the middle of the road it sat on. Scored against
 * the picture, 98.9% of the trace lies on road and it accounts for 96.4% of
 * the road there is; docs/KHONI_PLAN.md says what was left out and why.
 *
 * So the numbers below are pixels, not world units, on purpose: they can be
 * checked against the map they came from. buildStreets() is where they turn
 * into a town — scaled, smoothed, and joined into a network that knows
 * which streets meet where.
 *
 * It gives the streets, and the names of some of them; docs/STREETS_PLAN.md
 * says where the rest are from. It does not say what stands where, so that is
 * not in this file.
 *
 * And a second picture came later, with a pin in it: where the bus station is.
 * It is of the same town, a little smaller and turned by a third of a right
 * angle, and the pin is just outside the first one, off its left-hand edge. The
 * block it stands in is traced from there and laid on to the first by four
 * corners that are in both (N_WEST, below).
 *
 * No three.js in here, and nothing about the scene: this is the one part of
 * the town a test can hold up against the map by itself.
 */

/* The picture, and what of life there is in it. A pixel of it is 0.928 metres of
   Khoni: that was measured against the open street map, to within a metre over
   the whole of it. And a distance here is `life` of what it is there. People, cars,
   houses and the width of a road are as large as they are; it is only how far one
   thing is from the next that is less, so that there is still room between two
   streets for the gardens that are there, and nobody has to walk for an hour.
   All of the town hangs on that one number. North is to the right of the picture
   and nine degrees down, by its own compass. */
export const MAP = { width: 1080, height: 1930, metres: 0.928, life: 0.5, north: { x: 0.988, z: 0.156 } };
MAP.scale = MAP.metres * MAP.life;
const mid = { x: MAP.width / 2, y: MAP.height / 2 };
export const toWorld = ([px, py]) => [(px - mid.x) * MAP.scale, (py - mid.y) * MAP.scale];
export const toPixel = (x, z) => [x / MAP.scale + mid.x, z / MAP.scale + mid.y];

/* What the streets are called: the first three as the picture prints them, the next
   seven from the open street map, © OpenStreetMap contributors, and the last seven
   looked up on Google Maps in December 2026. `main` is the main road, which is what
   anybody calls it. */
const STREETS = {
  japaridze: ['Al. Japaridze', 'ალ. ჯაფარიძის'], nino: ['St. Nino', 'წმ. ნინოს'], kakabadze: ['P. Kakabadze', 'პ. კაკაბაძის'],
  main: ['Solomon Meori', 'სოლომონ მეორის'], chavchavadze: ['Ilia Chavchavadze', 'ილია ჭავჭავაძის'], akhalgazrdoba: ['Akhalgazrdoba', 'ახალგაზრდობის'],
  gorgasali: ['Gorgasali', 'გორგასლის'], tamar: ['Tamar Mepe', 'თამარ მეფის'], gegia: ['Gegia', 'გეგიას'], bagrationi: ['Bagrationi', 'ბაგრატიონის'],
  gogebashvili: ['I. Gogebashvili', 'ი. გოგებაშვილის'], tsereteli: ['Akaki Tsereteli', 'აკაკი წერეთლის'], dumbadze: ['N. Dumbadze', 'ნ. დუმბაძის'], rustaveli: ['Sh. Rustaveli', 'შ. რუსთაველის'],
  bakhtadze: ['V. Bakhtadze', 'ვ. ბახტაძის'], khvichia: ['Ip. Khvichia', 'იპ. ხვიჩიას'], jorjiashvili: ['Jorjiashvili', 'ჯორჯიაშვილის'],
};
const HIGHWAYS = {
  martvili: ['Khoni–Matkhoji–Martvili', 'ხონი-მათხოჯი-მარტვილი'], senaki: ['Senaki–Bandza–Khoni', 'სენაკი-ბანძა-ხონი'],
  kutaisi: ['Khoni–Kutaisi', 'ხონი-ქუთაისი'], samtredia: ['Khoni–Samtredia', 'ხონი-სამტრედია'],
};
/** A street's name by its key, { en, ka }. `tamar/1` is a lane off Tamar Mepe Street
    and `main.1` a dead end off the main road: no map has a name for those, so they
    have the one that such a street gets here, after the one that it leaves and with
    a number, and `ours` says so. */
export function streetName(key) {
  if (!key) return null;
  if (HIGHWAYS[key]) return { en: `${HIGHWAYS[key][0]} road`, ka: HIGHWAYS[key][1] };
  const [, of, how, n] = /^(\w+)(\W?)(\d?)$/.exec(key);
  const [en, ka] = STREETS[of];
  if (!how) return { en: `${en} Street`, ka: `${ka} ქუჩა` };
  const lane = how === '/';
  return { en: `${en} ${n}${['st', 'nd', 'rd'][n - 1] ?? 'th'} ${lane ? 'Lane' : 'Dead End'}`, ka: `${ka} ${['I', 'II', 'III', 'IV', 'V'][n - 1]} ${lane ? 'შესახვევი' : 'ჩიხი'}`, ours: true };
}
export const STATION_NAME = { ka: 'ავტოსადგური', en: 'Bus station' };
/* What else has a name of its own to stand in. */
export const GREEN_NAMES = { stadium: { ka: 'სტადიონი', en: 'Stadium' }, graveyard: { ka: 'ძველი სასაფლაო', en: 'The Old Cemetery' } };
export const PARK_NAME = { ka: 'ხონის ბაღი', en: 'Khoni Park' };

/* Where streets meet, and where they end. */
const N = {
  hwN: [394, 0], hwS0: [272, 208], H1: [112, 463], J0: [43, 577], hwL: [0, 548], wq: [0, 392],
  A: [208, 517], B: [222, 627], C: [168, 672], WS: [150, 650], D: [238, 742], LP1: [222, 722],
  LP2: [268, 790], G1: [322, 845], V0: [368, 963], G: [426, 1188], X: [576, 1360],
  NIN: [846, 1518], BR: [898, 1533], RD: [872, 1524], mE: [1080, 1570], wE: [0, 1378],
  E: [290, 657], E2: [298, 638], F: [363, 572], K: [422, 493], P: [561, 367], L: [652, 286],
  M: [831, 55], N: [877, 5], O: [1006, 77], oE: [1080, 60],
  t1: [723, 22], t2: [626, 0], Q: [765, 576], R: [869, 627], S: [893, 636], sE: [1080, 659],
  s2: [1080, 466], T: [826, 717], U: [788, 793], V: [690, 994], W: [616, 1231], Y: [743, 1863],
  jpS: [450, 700], Z: [486, 712], jpE: [1080, 852], ln2: [778, 1043], ln3: [980, 1169],
  a: [1003, 1175], b: [1072, 1180], bE: [1080, 1180], c: [1067, 1243], d: [1014, 1380],
  dl: [921, 1348], l1: [225, 1508], l1b: [360, 1561], I1: [160, 1788], swL: [0, 1706],
  sw: [250, 1860], swB: [244, 1910], ninB: [732, 1905], rlE: [1080, 1780], F1: [413, 592],
  jpS1: [439, 750], dl1: [910, 1311], ln2b: [743, 1135], ln3b: [990, 1094], l1u: [390, 1475],
  l1d: [459, 1721], G1b: [432, 823],
};
/* The stretches between them: from, to, what kind of road, the key of its name
   (streetName), the bends on the way. Where the phone's own buttons
   covered the map it is as the open street map has it. */
const E = [
  ['hwN', 'hwS0', 'highway', 'chavchavadze', [[391.7, 12], [323, 120]]],
  ['hwS0', 'H1', 'highway', 'chavchavadze', [[240, 255], [220, 289], [156, 392]]],
  ['H1', 'J0', 'highway', 'chavchavadze', []],
  ['hwL', 'J0', 'highway', 'martvili', []],
  ['J0', 'WS', 'main', 'main', [[111.9, 628.7]]],
  ['WS', 'C', 'main', 'main', []],
  ['C', 'LP1', 'main', 'main', [[190, 690]]],
  ['LP1', 'D', 'main', 'main', []],
  ['D', 'LP2', 'main', 'main', []],
  ['LP2', 'G1', 'main', 'main', []],
  ['G1', 'V0', 'main', 'main', [[345, 895]]],
  ['V0', 'G', 'main', 'main', [[377.1, 1020.7], [414, 1150]]],
  ['G', 'X', 'main', 'main', [[462, 1250], [484, 1276], [520, 1310]]],
  ['X', 'NIN', 'main', 'main', [[680, 1422], [720, 1445], [800, 1494]]],
  ['NIN', 'RD', 'main', 'main', []],
  ['RD', 'BR', 'main', 'main', []],
  ['BR', 'mE', 'main', 'main', [[979.9, 1546.5], [1040.8, 1554.6]]],
  ['wq', 'H1', 'street', 'kakabadze', [[37, 417], [78, 443]]],
  ['H1', 'A', 'street', 'kakabadze', [[122.1, 469.8], [176.5, 497.9]]],
  ['A', 'B', 'street', 'kakabadze', [[230, 533], [236.6, 548.7], [240, 568], [236.5, 589.6], [227.2, 609.8]]],
  ['B', 'C', 'street', 'kakabadze', [[199.4, 646.2]]],
  ['B', 'E2', 'lane', 'kakabadze/2', [[250.2, 640.5], [285.1, 638.5]]],
  ['A', 'K', 'lane', 'kakabadze/1', [[243, 443], [256.9, 436], [270, 440], [302, 436], [338, 435], [353, 443]]],
  ['WS', 'wE', 'street', 'rustaveli', [[143, 663], [112.5, 719.8], [86.5, 782.8], [60.2, 848.3], [47, 922], [44.5, 973.9], [31, 1045.8], [21, 1078.3], [15.5, 1102.1], [12, 1138], [9, 1210], [11, 1270], [11, 1322], [7, 1350]]],
  ['D', 'E', 'street', 'bakhtadze', [[280.9, 668.7]]],
  ['E', 'E2', 'street', 'bakhtadze', []],
  ['E2', 'F', 'street', 'bakhtadze', [[351.9, 580.9]]],
  ['F', 'K', 'street', 'bakhtadze', []],
  ['K', 'P', 'street', 'bakhtadze', [[468.4, 449.4], [508.7, 410.8]]],
  ['P', 'L', 'street', 'bakhtadze', []],
  ['L', 'M', 'street', 'bakhtadze', [[671, 255], [771, 120], [804.5, 81.6]]],
  ['M', 'N', 'street', 'bakhtadze', []],
  ['F', 'F1', 'lane', 'bakhtadze.1', []],
  ['hwS0', 't2', 'street', 'akhalgazrdoba', [[363, 255], [432, 289], [445, 295], [477, 255], [569, 120]]],
  ['t2', 't1', 'street', 'akhalgazrdoba/2', []],
  ['t1', 'M', 'street', 'akhalgazrdoba/2', []],
  ['N', 'O', 'street', 'bakhtadze/2', [[949, 46]]],
  ['O', 'oE', 'street', 'jorjiashvili', [[1023, 51], [1041, 38]]],
  ['O', 'Q', 'street', 'jorjiashvili', [[986, 120], [937, 256], [928, 288], [868, 390], [842.9, 432.5], [819.1, 479.5]]],
  ['L', 'P', 'lane', 'bakhtadze/1', [[692, 324], [698, 370], [694.2, 401.1], [636, 387]]],
  ['K', 'Q', 'lane', 'khvichia', [[447, 507], [492.8, 527.5], [532.9, 540.5], [578, 552.5], [712.1, 553.5]]],
  ['Q', 'R', 'lane', 'khvichia', [[852.2, 619.6]]],
  ['R', 'S', 'lane', 'gorgasali', []],
  ['S', 'sE', 'lane', 'khvichia', [[912.1, 642.5], [970, 657], [1044, 660]]],
  ['S', 's2', 'street', 'gorgasali', [[913.6, 605.7], [960, 552], [1036, 474], [1051.9, 464.5]]],
  ['E', 'jpS', 'street', 'japaridze', [[314.8, 668.5], [360.1, 679.5], [430, 693]]],
  ['jpS', 'Z', 'street', 'japaridze', [[467, 707]]],
  ['Z', 'U', 'street', 'japaridze', [[520, 750], [536.8, 760.5], [612.4, 793.1], [642.2, 802], [664, 805], [695.9, 803], [760, 797]]],
  ['U', 'jpE', 'street', 'japaridze', [[828, 793], [880, 801], [920, 811], [960, 820], [1036.2, 835], [1068, 846]]],
  ['Z', 'T', 'street', 'japaridze/1', [[503, 691.5], [560.4, 705.5], [594.1, 713.5], [648.1, 720], [690, 723], [723.9, 711.5], [750, 706], [770, 705], [791.9, 707.5]]],
  ['jpS', 'jpS1', 'lane', 'japaridze.1', []],
  ['R', 'T', 'street', 'gorgasali', []],
  ['T', 'U', 'street', 'gorgasali', [[796, 780]]],
  ['U', 'V', 'street', 'gorgasali', [[734.2, 899.1]]],
  ['V', 'W', 'street', 'gorgasali', [[659.1, 1049.6], [645.5, 1083.8], [631, 1137.8]]],
  ['W', 'X', 'street', 'gorgasali', [[588.6, 1335.6]]],
  ['X', 'Y', 'street', 'gogebashvili', [[557.9, 1396.4], [555, 1414], [565.5, 1448.2], [579, 1480], [582, 1538], [595.5, 1592.1], [604, 1636], [617.2, 1681.1], [625.9, 1697.4], [688.7, 1790.2], [725.2, 1842.6]]],
  ['V0', 'V', 'street', 'tamar', [[480, 958], [540, 957], [590, 960], [630, 969]]],
  ['V', 'ln2', 'street', 'tamar', [[739.5, 1018.9], [768, 1034]]],
  ['ln2', 'ln3', 'street', 'tamar', [[788.6, 1051.4], [803.6, 1069.3], [830, 1095], [904, 1142], [939.8, 1159.5]]],
  ['ln3', 'a', 'street', 'tamar', []],
  ['a', 'b', 'street', 'tamar', [[1032, 1178.5]]],
  ['b', 'bE', 'street', 'tamar', []],
  ['a', 'c', 'street', 'tamar/1', [[1014, 1200], [1030.1, 1219.3]]],
  ['b', 'c', 'street', 'tsereteli', []],
  ['c', 'd', 'street', 'tsereteli', [[1066.5, 1286.2], [1059.6, 1309.5], [1040.7, 1345.8]]],
  ['d', 'BR', 'street', 'tsereteli', [[976, 1434], [932, 1484]]],
  ['W', 'dl', 'lane', 'gorgasali/1', [[670, 1249], [731.8, 1272.5], [768, 1289], [884, 1338], [898.1, 1342.5], [903.9, 1342.5]]],
  ['dl', 'd', 'lane', 'gorgasali/1', []],
  ['dl', 'dl1', 'lane', 'gorgasali.1', [[912.5, 1326.1]]],
  ['ln2', 'ln2b', 'lane', 'tamar.1', [[762.1, 1085.3]]],
  ['ln3', 'ln3b', 'lane', 'tamar.2', []],
  ['NIN', 'Y', 'street', 'nino', [[837, 1553.7], [820, 1618], [805.4, 1674.4], [786, 1732], [778, 1768], [760.5, 1816.2]]],
  ['Y', 'ninB', 'street', 'nino', [[733, 1895.7]]],
  ['RD', 'rlE', 'street', 'gegia', [[880.8, 1553.4], [916, 1576], [940, 1596], [986, 1648], [1020, 1696]]],
  ['G', 'l1', 'street', 'dumbadze', [[371.7, 1227.6], [348, 1250], [324, 1278], [302.8, 1309.1], [283.7, 1331.6], [258.2, 1353.4], [239.1, 1387.5], [228, 1414], [226, 1450]]],
  ['l1', 'I1', 'street', 'dumbadze', [[225, 1590], [223.5, 1647.9], [213.5, 1675.8], [196, 1710]]],
  ['swL', 'I1', 'street', 'dumbadze/1', [[46, 1730]]],
  ['I1', 'sw', 'street', 'dumbadze/1', [[215, 1822]]],
  ['sw', 'swB', 'street', 'dumbadze/2', []],
  ['l1', 'l1b', 'lane', 'dumbadze.1', [[259.8, 1517.5], [319.8, 1542.5]]],
  ['l1b', 'l1u', 'lane', 'dumbadze.1', []],
  ['l1b', 'l1d', 'lane', 'dumbadze.1', [[428, 1594], [435.2, 1600.6], [442, 1614.3], [447.5, 1640.1]]],
  ['sw', 'ninB', 'lane', 'dumbadze/1', [[286, 1865], [308, 1858], [330, 1846], [361.9, 1836.5], [392, 1837], [434, 1843], [507.8, 1867.5], [582, 1901], [650, 1925]]],
  ['LP1', 'LP2', 'street', 'main/1', [[199.7, 747.6], [184.9, 745.5], [168.7, 755.5], [160.5, 766.9], [167.4, 782.7], [181, 795.9], [193.2, 804.5], [201.8, 805.5], [223, 816], [233, 815]]],
  ['G1', 'G1b', 'lane', 'main.1', [[372.9, 809.5]]],
];

/* The block with the bus station in it, in the first picture's pixels, which
   are less than nought here. The station stands in the corner of P. Kakabadze
   Street and the street that crosses it, and it has a road of its own: in at one
   end of the yard, past the platform, and out at the other. `stand(u, v)` is a
   point of that yard: `u` along the street from the corner, and `v` back from it,
   in world units. */
const CORNER = [-84, 334];
export const STAND = (() => {
  const [x, z] = toWorld(CORNER);
  const along = [-0.8403, -0.5421]; // the way the street goes, west from the corner
  return { x, z, along, back: [-along[1], along[0]], yaw: Math.atan2(along[1], -along[0]) };
})();
export const stand = (u, v) => [STAND.x + STAND.along[0] * u + STAND.back[0] * v, STAND.z + STAND.along[1] * u + STAND.back[1] * v];
const pin = (u, v) => toPixel(...stand(u, v));
const N_WEST = {
  KB: CORNER, HB: [-150, 419], NS: [-44, 283], nS: [-142, 120.6],
  BI: pin(8.5, 0), BO: pin(28.5, 0),
  wK: [-250, 226.9], wM: [-250, 346], wH: [-250, 523],
};
const E_WEST = [
  ['KB', 'wq', 'street', 'kakabadze', []],
  ['BI', 'KB', 'street', 'kakabadze', []],
  ['BO', 'BI', 'street', 'kakabadze', []],
  ['wK', 'BO', 'street', 'kakabadze', []],
  ['HB', 'hwL', 'highway', 'senaki', [[-52, 506]]],
  ['wH', 'HB', 'highway', 'samtredia', [[-209, 498]]],
  ['wM', 'HB', 'main', 'kutaisi', [[-205, 379]]],
  ['KB', 'HB', 'street', 'senaki', []],
  ['KB', 'NS', 'street', 'senaki', []],
  ['NS', 'nS', 'street', 'bagrationi', [[-93, 202]]],
  ['BI', 'BO', 'yard', null, [pin(9, 4.4), pin(10.6, 7.4), pin(13.4, 8.4), pin(23.6, 8.4), pin(26.4, 7.4), pin(28, 4.4)]],
];
/* As far as one can go that way: a piece on the side of the town, not a whole
   strip down it. */
const WEST = { minX: toWorld([-250, 0])[0], minZ: toWorld([0, 120.6])[1], maxZ: toWorld([0, 598])[1] };

/* The green areas: Khoni Park; the bigger one beside it that carries the
   attraction pin, which is the football ground; and the corner of a third, cut off
   by the picture's edge. The old cemetery, as the open street map has it. And the
   ground that St. George's stands in. */
const GREENS = {
  park: [[117, 486], [136, 487], [180, 508], [214, 530], [228, 560], [231, 590], [224, 608], [194, 648], [172, 656], [100, 603], [60, 572], [63, 562]],
  stadium: [[208, 426], [243, 440], [257, 427], [264, 430], [268, 414], [290, 423], [338, 440], [353, 446], [417, 493], [355, 572], [221, 524], [179, 494]],
  grove: [[0, 366], [33, 328], [38, 392], [26, 391], [0, 378]],
  graveyard: [[404, 1222], [420, 1240], [430, 1309], [413, 1358], [392, 1403], [372, 1427], [388, 1440], [383, 1465], [399, 1471], [460, 1505], [469, 1476], [459, 1414], [474, 1378], [459, 1277], [426, 1210]],
  churchyard: [[262, 537], [348, 568], [326, 596], [300, 624], [264, 620], [270, 580]],
};

/* What each kind of road is, in world units: half the carriageway, and the
   pavement beside it, if it has one. */
export const ROADS = {
  highway: { half: 4.0, pave: 1.7 },
  main: { half: 3.6, pave: 2.0 },
  street: { half: 2.4, pave: 0 },
  lane: { half: 1.6, pave: 0 },
  // Where the minibuses go in the yard of the station: not a street, and nobody else's.
  yard: { half: 1.7, pave: 0 },
};
/* The streets round the centre have pavements too. Further out there is a
   grass verge, as there is. */
const PAVED = new Set(['H1-A', 'A-B', 'B-C', 'D-E', 'E-E2', 'E2-F', 'F-K', 'E-jpS', 'jpS-Z', 'Z-U', 'U-jpE', 'V0-V']);
const STREET_PAVE = 1.3;

/* Roads that run off the picture. The first is the way in from the farm.
   Each carries on past the edge of town as far as anyone can see. */
const EXITS = ['hwN', 'wE', 'swL', 'swB', 'mE', 'rlE', 'bE', 'jpE', 'sE', 's2', 'oE', 'N', 't2', 'wM', 'wH', 'wK', 'nS'];
const BEYOND = 116;

/* Rounds the corners off a polyline without moving its ends: each corner is
   replaced by two points a quarter of the way along either side of it. */
function rounded(pts, times = 2) {
  let p = pts;
  for (let k = 0; k < times && p.length > 2; k += 1) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i += 1) {
      const [ax, az] = p[i];
      const [bx, bz] = p[i + 1];
      if (i > 0) q.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25]);
      if (i < p.length - 2) q.push([ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}

/* A polyline as evenly spaced samples, each with the road's own sideways
   direction there: (nx, nz) points to the right of the way it is drawn. */
export function sampled(pts, step) {
  const legs = [];
  let length = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    legs.push({ from: length, d });
    length += d;
  }
  const n = Math.max(1, Math.round(length / step));
  const at = (s) => {
    let i = 0;
    while (i < legs.length - 1 && s > legs[i].from + legs[i].d) i += 1;
    const f = legs[i].d ? Math.min(1, Math.max(0, (s - legs[i].from) / legs[i].d)) : 0;
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
  };
  const out = [];
  for (let i = 0; i <= n; i += 1) {
    const s = (length * i) / n;
    const [x, z] = at(s);
    const [ax, az] = at(Math.max(0, s - 0.6));
    const [bx, bz] = at(Math.min(length, s + 0.6));
    const d = Math.hypot(bx - ax, bz - az) || 1;
    out.push({ x, z, s, nx: -(bz - az) / d, nz: (bx - ax) / d });
  }
  return { samples: out, length };
}

/** What road is this? For any roads at all: `edges` is what buildStreets makes
    them, each with its `samples` and `half` how wide it is. */
export function askRoads(edges) {
  /* Every leg of every road, filed by the ten-unit squares it passes
     through, so "what road is this?" looks at a few dozen legs, not two
     thousand. Asked several times a frame, by her car and by everyone
     else's. */
  const CELL = 10;
  const cells = new Map();
  const key = (i, j) => i * 4096 + j;
  edges.forEach((e) => {
    for (let i = 0; i < e.samples.length - 1; i += 1) {
      const p = e.samples[i];
      const q = e.samples[i + 1];
      const leg = { e, i, p, q };
      const x0 = Math.floor(Math.min(p.x, q.x) / CELL);
      const x1 = Math.floor(Math.max(p.x, q.x) / CELL);
      const z0 = Math.floor(Math.min(p.z, q.z) / CELL);
      const z1 = Math.floor(Math.max(p.z, q.z) / CELL);
      for (let a = x0; a <= x1; a += 1) {
        for (let b = z0; b <= z1; b += 1) {
          const k = key(a, b);
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push(leg);
        }
      }
    }
  });

  /* `skip` leaves some roads out of the question: "is there another road
     here?" is how a pavement knows to stop at a side street. */
  function nearest(x, z, reach = 12, skip = null) {
    let best = null;
    let bestD = reach * reach;
    const x0 = Math.floor((x - reach) / CELL);
    const x1 = Math.floor((x + reach) / CELL);
    const z0 = Math.floor((z - reach) / CELL);
    const z1 = Math.floor((z + reach) / CELL);
    for (let a = x0; a <= x1; a += 1) {
      for (let b = z0; b <= z1; b += 1) {
        for (const leg of cells.get(key(a, b)) ?? []) {
          if (skip && skip(leg.e)) continue;
          const dx = leg.q.x - leg.p.x;
          const dz = leg.q.z - leg.p.z;
          const l2 = dx * dx + dz * dz || 1;
          const f = Math.max(0, Math.min(1, ((x - leg.p.x) * dx + (z - leg.p.z) * dz) / l2));
          const px = leg.p.x + dx * f;
          const pz = leg.p.z + dz * f;
          const d = (x - px) ** 2 + (z - pz) ** 2;
          if (d < bestD) { bestD = d; best = { leg, f, px, pz }; }
        }
      }
    }
    if (!best) return null;
    const { leg, f, px, pz } = best;
    return {
      edge: leg.e, distance: Math.sqrt(bestD), x: px, z: pz,
      s: leg.p.s + (leg.q.s - leg.p.s) * f,
      dx: leg.p.nz + (leg.q.nz - leg.p.nz) * f, dz: -(leg.p.nx + (leg.q.nx - leg.p.nx) * f),
    };
  }

  /* On the tarmac at all: inside any road's edge, by `margin`. Not the same
     as the nearest road's edge — at a junction the nearest middle line can
     be the lane's while the ground is the main road's. */
  function onRoad(x, z, margin = 0) {
    const x0 = Math.floor((x - 5) / CELL);
    const x1 = Math.floor((x + 5) / CELL);
    const z0 = Math.floor((z - 5) / CELL);
    const z1 = Math.floor((z + 5) / CELL);
    for (let a = x0; a <= x1; a += 1) {
      for (let b = z0; b <= z1; b += 1) {
        for (const leg of cells.get(key(a, b)) ?? []) {
          const dx = leg.q.x - leg.p.x;
          const dz = leg.q.z - leg.p.z;
          const l2 = dx * dx + dz * dz || 1;
          const f = Math.max(0, Math.min(1, ((x - leg.p.x) * dx + (z - leg.p.z) * dz) / l2));
          const r = leg.e.half + margin;
          if ((x - leg.p.x - dx * f) ** 2 + (z - leg.p.z - dz * f) ** 2 < r * r) return true;
        }
      }
    }
    return false;
  }
  return { nearest, onRoad };
}

/* The town's streets in world units, as a network.

   nodes: id -> { id, x, z, edges } — every junction and road end;
   edges: { id, a, b, cls, name, half, pave, samples, length, beyond }
   exits: { id, x, z, dx, dz, half } — where a road leaves town, and which way;
   greens: name -> polygon;
   nearest(x, z, reach): the closest road, how far off its middle that is,
   and how far along it;
   bounds: the whole of it, corner to corner; `past(x, z)` is how far outside the
   town that is, which has a corner out of it, and `keepIn` keeps a step inside. */
export function buildStreets() {
  const at = { ...N, ...N_WEST };
  const nodes = {};
  for (const [id, p] of Object.entries(at)) {
    const [x, z] = toWorld(p);
    nodes[id] = { id, x, z, edges: [] };
  }
  const edges = [];
  const addEdge = (a, b, cls, name, pts, more = {}) => {
    const id = `${a}-${b}`;
    // Out of town nobody is near enough to see how smooth a road is.
    const { samples, length } = sampled(rounded(pts), more.beyond ? 7 : 2.2);
    const edge = {
      id, a, b, cls, name, half: ROADS[cls].half,
      pave: PAVED.has(id) ? STREET_PAVE : ROADS[cls].pave,
      samples, length, beyond: false, west: false, yard: cls === 'yard', ...more,
    };
    edges.push(edge);
    nodes[a].edges.push(edge);
    nodes[b].edges.push(edge);
    return edge;
  };
  for (const [a, b, cls, name, via] of [...E, ...E_WEST]) {
    addEdge(a, b, cls, name, [at[a], ...via, at[b]].map(toWorld), { west: a in N_WEST || b in N_WEST });
  }

  const half = { x: mid.x * MAP.scale, z: mid.y * MAP.scale };
  const core = { minX: -half.x, maxX: half.x, minZ: -half.z, maxZ: half.z };
  const bounds = { ...core, minX: WEST.minX };
  const outOf = (b, x, z) => Math.max(b.minX - x, x - b.maxX, b.minZ - z, z - b.maxZ, 0);
  const side = { ...WEST, maxX: core.minX + 1 };
  const past = (x, z) => Math.min(outOf(core, x, z), outOf(side, x, z));
  /** Where a step that would be out of town is stopped: `to` is put right, to the
      nearest there is of the town. */
  function keepIn(to) {
    if (past(to.x, to.z) <= 0) return to;
    const b = outOf(side, to.x, to.z) < outOf(core, to.x, to.z) ? side : core;
    to.x = Math.max(b.minX, Math.min(b.maxX, to.x));
    to.z = Math.max(b.minZ, Math.min(b.maxZ, to.z));
    return to;
  }
  /** Which way is out, from a place on the edge. */
  const outward = (x, z) => {
    const on = (a, b) => Math.abs(a - b) < 4;
    if (on(x, core.maxX)) return [1, 0];
    if (on(x, bounds.minX) || (on(x, core.minX) && !(z > side.minZ && z < side.maxZ))) return [-1, 0];
    return [0, Math.sign(z)];
  };

  /* The way each of them was heading as it left, carried on. */
  const exits = EXITS.map((id) => {
    const n = nodes[id];
    const e = n.edges[0];
    const s = e.samples;
    const [p, q] = e.b === id ? [s[Math.max(0, s.length - 4)], s[s.length - 1]] : [s[Math.min(s.length - 1, 3)], s[0]];
    let dx = q.x - p.x;
    let dz = q.z - p.z;
    /* More nearly straight out over the edge it is at: some of the roads
       leave the picture at a slant that would run on beside the town. */
    let d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    const [ox, oz] = outward(n.x, n.z);
    dx += ox * 0.8;
    dz += oz * 0.8;
    d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    nodes[`${id}+`] = { id: `${id}+`, x: n.x + dx * BEYOND, z: n.z + dz * BEYOND, edges: [] };
    addEdge(id, `${id}+`, e.cls, e.name, [[n.x, n.z], [n.x + dx * BEYOND, n.z + dz * BEYOND]], { beyond: true, pave: 0 });
    return { id, x: n.x, z: n.z, dx, dz, half: e.half };
  });

  const greens = Object.fromEntries(Object.entries(GREENS).map(([k, poly]) => [k, poly.map(toWorld)]));

  const { nearest, onRoad } = askRoads(edges);

  /* How far (x, z) is from the outer edge of the nearest road, pavement and
     all; less than nothing on it, and never more than GAP_REACH.

     Laying out the town's plots asks this several hundred thousand times, so
     it is worked out once for every unit of the ground, by each leg of each road
     writing to the squares it is near, and read back from there. */
  const GAP_REACH = 5;
  const GAP_STEP = 1;
  const GAP_PAD = 30;
  const [gapX, gapZ] = [bounds.minX - GAP_PAD, bounds.minZ - GAP_PAD];
  const gapW = Math.ceil((bounds.maxX + GAP_PAD - gapX) / GAP_STEP) + 1;
  const gapH = Math.ceil((bounds.maxZ + GAP_PAD - gapZ) / GAP_STEP) + 1;
  const gaps = new Float32Array(gapW * gapH).fill(GAP_REACH);
  const gi = (x) => (x - gapX) / GAP_STEP;
  const gj = (z) => (z - gapZ) / GAP_STEP;
  for (const e of edges) {
    const w = e.half + e.pave;
    const r = w + GAP_REACH;
    for (let k = 0; k < e.samples.length - 1; k += 1) {
      const p = e.samples[k];
      const q = e.samples[k + 1];
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const l2 = dx * dx + dz * dz || 1;
      const i0 = Math.max(0, Math.ceil(gi(Math.min(p.x, q.x) - r)));
      const i1 = Math.min(gapW - 1, Math.floor(gi(Math.max(p.x, q.x) + r)));
      const j0 = Math.max(0, Math.ceil(gj(Math.min(p.z, q.z) - r)));
      const j1 = Math.min(gapH - 1, Math.floor(gj(Math.max(p.z, q.z) + r)));
      for (let j = j0; j <= j1; j += 1) {
        const z = j * GAP_STEP + gapZ;
        for (let i = i0; i <= i1; i += 1) {
          const x = i * GAP_STEP + gapX;
          const f = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / l2));
          const u = x - p.x - dx * f;
          const v = z - p.z - dz * f;
          const d = Math.sqrt(u * u + v * v) - w; // half a million times: hypot takes four times as long
          if (d < gaps[j * gapW + i]) gaps[j * gapW + i] = d;
        }
      }
    }
  }
  function gap(x, z) {
    const u = Math.max(0, Math.min(gapW - 1.001, gi(x)));
    const v = Math.max(0, Math.min(gapH - 1.001, gj(z)));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fu = u - i;
    const fv = v - j;
    const k = j * gapW + i;
    return (gaps[k] * (1 - fu) + gaps[k + 1] * fu) * (1 - fv)
      + (gaps[k + gapW] * (1 - fu) + gaps[k + gapW + 1] * fu) * fv;
  }

  return { nodes, edges, exits, greens, bounds, core, west: side, past, keepIn, nearest, onRoad, gap };
}

/** Those of some polygons that come within `r` of (x, z), or near it: what is
    left to ask about when everything asked is as near as that. */
export function within(polys, x, z, r) {
  return polys.filter((poly) => {
    let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [px, pz] of poly) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); }
    return x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r;
  });
}

/** Is (x, z) inside a polygon of [x, z] points? */
export function inside(poly, x, z) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}
