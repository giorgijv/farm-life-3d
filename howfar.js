/* howfar.js — how far the four houses round number 7 have got, without a word of it.
 *
 * What they ask and what is said to it is tales.js's, which comes when somebody opens
 * their mouth. Where they are, whether they are away, who is waiting for what and where
 * that goes on the map has to be known from the first picture on, and that is this.
 */

/** Out of town, on that day. */
export const isAway = (t, day) => !!t?.away && day >= t.away.from && day <= t.away.to;

/** The evening under the grapes, and whether they are all there. */
export const TABLE_FROM = 17;
export const TABLE_TO = 23;
export const atTable = (n) => !!n.feast && (n.feast.at === 'laid' || n.feast.at === 'over') && n.feast.day === n.day && n.hour >= TABLE_FROM && n.hour < TABLE_TO;

/** The mornings that he has been going to look in for long enough, one in two of
    them: he is at the gate of number 7 with it, and not at his own. */
export const callsRound = (n) => {
  const t = n.tales?.shalva;
  return !!t && t.part === 1 && n.day >= t.on + 2 && (n.day - t.on) % 2 === 0 && n.hour >= 9 && n.hour < 12 && t.at.bottle !== n.day && !(n.rain > 0.4);
};

/** In which part of its story a house could do with something, and who it is that says so. */
export const WAITS = { merab: { 2: 'nestan' }, zhuzhuna: { 0: 'zhuzhuna' } };
/** And in which of his Gela is short of three things, that are not grown. */
export const SHORT = 1;
export const PIECES = { belt: 'the belt', hinge: 'the hinge', plug: 'the plug' };
export const missing = (t) => Object.keys(PIECES).filter((k) => !t?.seek?.[k]);

/** What is still to be got for the car under the sheet, and at whose house: a name of
    one of the four, or null for what is not in Khoni. */
export const sought = (tales) => (tales?.gela?.seek && tales.gela.part === SHORT
  ? { have: 3 - missing(tales.gela).length, at: [...missing(tales.gela).map((k) => ({ belt: 'merab', hinge: 'shalva', plug: null })[k]), ...(missing(tales.gela).length ? [] : ['gela'])] } : null);

/** Everything that somebody is waiting for: [{ home, by, want }]. */
export const wanted = (tales) => Object.entries(tales ?? {})
  .filter(([home, t]) => t.want && WAITS[home]?.[t.part])
  .map(([home, t]) => ({ home, by: WAITS[home][t.part], want: t.want }));
