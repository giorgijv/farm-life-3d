/* neighbours.js — the people in the four houses round number 7.
 *
 * Everybody else in Khoni is somebody for as long as they are in sight. These
 * are always the same ones: where each of them is depends on the hour and the
 * day of the week, and that is in here. Their houses are nextdoor.js's, their legs
 * are people.js's, and what they say is sayings.js's, which comes later: nobody has
 * said anything yet when the first picture is up.
 *
 * `n` is what there is to know when one asks after them:
 *   hour, weekday (0 is Sunday), season, rain   as it is in the town
 *   day                                         how many the farm has had
 *   farm: { hens, cows, sheep, pigs, dogs, cats, ripe, rotten, coins, eggs, can, home }
 *   has                                         what the farmer has brought along
 *   tales, helping                              how far the houses have got (howfar.js)
 *
 * The names are made up. Nobody else in the town has them (talk.js).
 */
import { STYLE } from './folk.js';
import { atTable, callsRound, isAway } from './howfar.js';

const wear = (...bits) => bits.reduce((a, b) => a + STYLE[b], 0);
/** One of them, to look at: see somebody() in people.js, which throws dice for it. */
const looks = (more) => ({ height: 1, girth: 1, style: 0, pace: 1.3, warm: 1, beat: 1, ...more });

export const atWork = (n) => n.weekday >= 1 && n.weekday <= 5;
const between = (n, a, b) => n.hour >= a && n.hour < b;
const wet = (n) => n.rain > 0.4;
export const inTheHills = (n) => isAway(n.tales?.merab, n.day);
/* Whoever is first in the list that the hour is in. */
const at = (n, ...list) => list.find(([a, b, , when = true]) => between(n, a, b) && when)?.[2] ?? null;

/* -------------------------------------------------------------------- */
/* Who they are, and where they would be                                 */
/* -------------------------------------------------------------------- */

/* `where` gives the name of a place at their own house (nextdoor.js), or null:
   indoors, or away at work. */
export const NEIGHBOURS = {
  merab: {
    home: 'merab', sort: 'man', name: ['Merab', 'მერაბი'],
    /* In uniform to and from his work, and on that there is nobody's badge. */
    look: (n) => (atWork(n) && (n.hour < 9 || between(n, 17, 18.5))
      ? looks({ height: 1.07, girth: 1.04, beat: 2.1, skin: '#d9a47c', hair: '#33271f', top: '#5d6448', bottom: '#4c523a', extra: '#50573e', style: wear('cap') })
      : looks({ height: 1.07, girth: 1.04, beat: 2.1, skin: '#d9a47c', hair: '#33271f', top: '#e4e0d4', bottom: '#3c4636', extra: '#50573e' })),
    where: (n) => (n.helping ? `nino7.bed${n.helping.row}` : wet(n) || inTheHills(n) ? null : atWork(n)
      ? at(n, [7, 8, 'gate'], [17.4, 18.4, 'gate'], [18.4, 20.8, 'boot'])
      : at(n, [9, 11.5, 'boot'], [11.5, 13, 'path'], [15, 17, 'gate'], [17, 20.8, 'path'])),
  },
  nestan: {
    home: 'merab', sort: 'woman', name: ['Nestan', 'ნესტანი'],
    look: () => looks({ height: 0.98, girth: 0.98, beat: 4.2, skin: '#e3b48f', hair: '#4a2f22', top: '#b9553f', bottom: '#2f3c52', extra: '#e0d6bd', style: wear('bun') }),
    where: (n) => (wet(n) ? null : at(n, [8.5, 11, 'line'], [17.5, 20, 'lawn'])),
  },
  tako: {
    home: 'merab', sort: 'girl', name: ['Tako', 'თაკო'],
    look: () => looks({ child: true, height: 0.8, girth: 0.97, pace: 1.6, beat: 2.9, skin: '#e3b48f', hair: '#4a2f22', top: '#5b84b1', bottom: '#3a3f55', extra: '#d99a2b', style: wear('long') }),
    where: (n) => (wet(n) ? null : at(n, [10, 13, 'yellow', !atWork(n)], [15, 19.5, 'yellow'])),
  },
  vato: {
    home: 'merab', sort: 'boy', name: ['Vato', 'ვატო'],
    look: () => looks({ child: true, height: 0.67, girth: 1.02, pace: 1.6, beat: 3.3, skin: '#d9a47c', hair: '#33271f', top: '#d2603a', bottom: '#46603f', extra: '#3f6fa8' }),
    where: (n) => (wet(n) ? null : at(n, [10, 13, 'red', !atWork(n)], [14.5, 19.5, 'red'])),
  },
  tsiala: {
    home: 'merab', sort: 'bebia', name: ['Tsiala', 'ციალა'],
    look: () => looks({ height: 0.91, girth: 1.14, pace: 0.85, stoop: 0.14, beat: 5.1, skin: '#dcb08c', hair: '#cfcac2', top: '#3a3340', bottom: '#26262a', extra: '#7a2f3a', style: wear('skirt', 'scarf') }),
    where: (n) => (wet(n) ? null : at(n, [9.5, 12.6, 'bench'], [15.5, 20.4, 'bench'])),
  },
  zhuzhuna: {
    home: 'zhuzhuna', sort: 'bebia', name: ['Zhuzhuna', 'ჟუჟუნა'],
    look: () => looks({ height: 0.94, girth: 1.08, pace: 0.95, stoop: 0.08, warm: 0, beat: 2.7, skin: '#d6ab88', hair: '#77716c', top: '#23252b', bottom: '#1f1f23', extra: '#4a4d55', style: wear('skirt', 'bun') }),
    // Upstairs there is a roof over her, and nothing is missed for rain.
    where: (n) => at(n, [7, 8.6, 'gate', !wet(n)], [8.6, 12.4, 'balcony'], [13.6, 15, 'gate', !wet(n)], [15, 16.4, 'fence', !wet(n)], [16.4, 21.6, 'balcony']),
  },
  gela: {
    home: 'gela', sort: 'man', name: ['Gela', 'გელა'],
    look: () => looks({ height: 1.04, girth: 1.12, pace: 1.35, beat: 3.4, skin: '#cf9a74', hair: '#2a211c', top: '#3b5876', bottom: '#2c3a4c', extra: '#26282e', style: wear('moustache') }),
    // Sundays as well. The bench is under the roof, so rain is no reason either.
    where: (n) => at(n, [8, 10.5, 'under'], [10.5, 13, wet(n) ? 'bench' : 'hoist'], [13.8, 17, 'under'], [17, 22.4, 'bench']),
  },
  shalva: {
    home: 'shalva', sort: 'papa', name: ['Zurab', 'ზურაბი'],
    look: () => looks({ height: 1.0, girth: 1.22, pace: 0.95, stoop: 0.03, beat: 3.9, skin: '#d8937a', hair: '#b9b3aa', top: '#8c3b35', bottom: '#3f3a34', extra: '#4a4238', style: wear('moustache', 'cap') }),
    where: (n) => (wet(n) ? null : callsRound(n) ? 'nino7.gate' : at(n, [11, 12.6, 'gate'], [12.6, 18, 'head'], [18, 19.3, 'grill'], [19.3, 23.6, 'head'])),
  },
};
/* Whose table it is, or was. She lives by the sea now; when she is here, it is at
   Tsiala's, and on a Sunday afternoon she is on the bench, on the left. */
NEIGHBOURS.natela = {
  home: 'merab', sort: 'bebia', name: ['Natela', 'ნათელა'],
  look: () => looks({ height: 0.9, girth: 1.04, pace: 0.8, stoop: 0.1, beat: 5.6, skin: '#dcae8a', hair: '#e4e1db', top: '#54708c', bottom: '#3b3f4d', extra: '#e8e2d2', style: wear('skirt', 'bun') }),
  where: (n) => (n.feast?.at === 'over' && n.day > n.feast.day && n.weekday === 0 && !wet(n) ? at(n, [15.5, 18.6, 'beside']) : null),
};
/* Where each of them sits, the one evening that they are all there. */
const SITS = { natela: 'end', shalva: 'head', tsiala: 'back0', merab: 'back1', gela: 'back2', zhuzhuna: 'back3', nestan: 'front1', tako: 'front2', vato: 'front3' };
for (const [id, seat] of Object.entries(SITS)) { const { where } = NEIGHBOURS[id]; NEIGHBOURS[id].where = (n) => (atTable(n) ? `nino7.${seat}` : where(n)); }
// What sort of person somebody is says most about how they look (bodies.js).
for (const n of Object.values(NEIGHBOURS)) { const { look, sort } = n; n.look = (now) => ({ sort, ...look(now) }); }

/** Whether all of what is wanted is there. */
export const hasAll = (has, want) => Object.entries(want).every(([k, q]) => (has?.[k] ?? 0) >= q);
