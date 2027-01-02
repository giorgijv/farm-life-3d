/* tunes.js — what there is to play on the piano upstairs (piano.js).
 *
 * Written down as one would say it: a note and how many beats it is long, and whatever
 * follows without saying is as long as the one before. `-` is a rest, `_` holds what
 * is sounding, `+` ties notes into one chord, and between two strokes is a bar.
 * `right` is the tune, one note at a time, for that is what is learnt; `left` is
 * everything else.
 *
 * Two of them were made for here. The others have belonged to everybody for a long
 * time: whoever wrote them has been dead for more than a hundred years, or is not known.
 */
const WALTZ = { Am: 'A2:1 E3+C4 E3+C4', Dm: 'D3:1 F3+A3 F3+A3', G: 'G2:1 F3+B3 F3+B3', C: 'C3:1 E3+G3 E3+G3', E: 'E2:1 D3+G#3 D3+G#3', F: 'F2:1 C3+A3 C3+A3' };
const waltz = (chords) => chords.split(' ').map((c) => WALTZ[c]).join(' | ');
const EVENING = 'A4:1 C5 E5 | E5:2 D5:1 | F5 E5 D5 | A4:3';
const HOME = `${EVENING} | G#4:1 B4 D5 | F5:2 E5:1 | C5 B4 G#4 | A4:3`;
const ELISE = 'E5 D#5 E5 B4 D5 C5 | A4:.5 -:.25 C4 E4 A4 | B4:.5 -:.25 E4 G#4 B4 | C5:.5 -:.25 E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4:.5 -:.25 C4 E4 A4 | B4:.5 -:.25 E4 C5 B4';
const UNDER = '-:1.5 | A2:.25 E3 A3 -:.75 | E2:.25 E3 G#3 -:.75 | A2:.25 E3 A3 -:.75 | -:1.5 | A2:.25 E3 A3 -:.75 | E2:.25 E3 G#3 -:.75';
const MINUET = 'D5:1 G4:.5 A4 B4 C5 | D5:1 G4 G4 | E5 C5:.5 D5 E5 F#5 | G5:1 G4 G4 | C5 D5:.5 C5 B4 A4 | B4:1 C5:.5 B4 A4 G4';
const SLOW = Array.from({ length: 8 }, () => 'G2:1 B3+D4+F#4:2 | D2:1 A3+C#4+F#4:2').join(' | ');

/* `beat` is how long one of them is, in seconds, and `bar` how many of them there are to a bar. */
export const TUNES = [
  { id: 'maman', name: 'Ah! vous dirai-je, maman', by: 'French, from before 1761', beat: 0.52, bar: 4,
    right: 'C4:1 C4 G4 G4 | A4 A4 G4:2 | F4:1 F4 E4 E4 | D4 D4 C4:2 | G4:1 G4 F4 F4 | E4 E4 D4:2 | G4:1 G4 F4 F4 | E4 E4 D4:2 | C4:1 C4 G4 G4 | A4 A4 G4:2 | F4:1 F4 E4 E4 | D4 D4 C4:2',
    left: 'C3:2 E3 | F3 E3 | D3 C3 | G2 C3 | E3 D3 | C3 B2 | E3 D3 | C3 B2 | C3 E3 | F3 E3 | D3 C3 | G2 C2+C3' },
  { id: 'joy', name: 'To Joy', by: 'Beethoven, 1824', beat: 0.5, bar: 4,
    right: 'E4:1 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:.5 D4:2 | E4:1 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2 | D4:1 D4 E4 C4 | D4 E4:.5 F4 E4:1 C4 | D4 E4:.5 F4 E4:1 D4 | C4 D4 G3:2 | E4:1 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2',
    left: 'C3:2 G2 | G2 C3:1 G2 | C3:2 G2:1 C3 | G2:4 | C3:2 G2 | G2 C3:1 G2 | C3:2 G2:1 C3 | G2:2 C3 | G2 C3 | G2 C3 | G2 C3:1 G2 | A2 D3 G2:2 | C3 G2 | G2 C3:1 G2 | C3:2 G2:1 C3 | G2:2 C2+C3' },
  { id: 'minuet', name: 'Minuet in G', by: 'Petzold, about 1725', beat: 0.5, bar: 3,
    right: `${MINUET} | F#4:1 G4:.5 A4 B4 G4 | A4:3 | ${MINUET} | A4:1 B4:.5 A4 G4 F#4 | G4:3`,
    left: 'G3+B3+D4:2 A3:1 | B3:3 | C4 | B3 | A3 | G3 | D4:1 B3 G3 | D4 D3:.5 C4 B3 A3 | B3:2 A3:1 | G3 B3 G3 | C4:3 | B3:1 C4:.5 B3 A3 G3 | A3:2 F#3:1 | G3:2 B3:1 | C4 D4 D3 | G3:2 G2:1' },
  { id: 'elise', name: 'For Elise, the beginning of it', by: 'Beethoven, 1810', beat: 0.86, bar: 1.5, up: 0.5,
    right: `E5:.25 D#5 | ${ELISE} | A4:.5 -:.25 B4 C5 D5 | E5:.75 G4:.25 F5 E5 | D5:.75 F4:.25 E5 D5 | C5:.75 E4:.25 D5 C5 | B4:.75 E4:.25 E5 D#5 | ${ELISE} | A4:1.5`,
    left: `-:.5 | ${UNDER} | A2:.25 E3 A3 -:.75 | C3:.25 G3 C4 -:.75 | G2:.25 G3 B3 -:.75 | A2:.25 E3 A3 -:.75 | E2:.25 E3:1.25 | ${UNDER} | A2:.25 E3 A3:1` },
  { id: 'slow', name: 'Gymnopédie, the beginning of it', by: 'Satie, 1888', beat: 0.84, bar: 3,
    right: '-:3 | -:3 | -:1 F#5 A5 | G5 F#5 C#5 | B4 C#5 D5 | A4:3 | F#4 | _ | _ | _ | -:1 F#5 A5 | G5 F#5 C#5 | B4 C#5 D5 | A4:3 | F#4 | _', left: SLOW },
  { id: 'nino', name: 'Evening on St. Nino Street', by: 'a waltz, from number 7', beat: 0.46, bar: 3,
    right: `${EVENING} | B4:1 D5 F5 | F5:2 E5:1 | E5 D5 C5 | B4:3 | ${HOME} | A4:1 C5 F5 | E5:2 C5:1 | G4 C5 E5 | D5:2 C5:1 | A4 D5 F5 | E5:2 C5:1 | B4 A4 G#4 | E5:3 | ${HOME}`,
    left: `${waltz('Am Am Dm Dm G G C E')} | ${waltz('Am Am Dm Dm E E E Am')} | ${waltz('F F C C Dm Am E E')} | ${waltz('Am Am Dm Dm E E E')} | A2+E3+A3:3` },
  { id: 'table', name: 'At the long table', by: 'three voices, in the way they are sung here', beat: 0.78, bar: 4,
    right: 'G4:1 A4 B4:2 | C5:1 B4 A4:2 | G4:1 A4 B4 D5 | C5:2 A4 | B4:1 A4 G4:2 | A4:1 G4 F4:2 | E4:1 F4 G4 A4 | G4:4 | D5:1 D5 C5 B4 | A4:2 G4 | C5:1 C5 B4 A4 | G4:4 | G4:1 A4 B4 D5 | C5:2 A4 | B4:1 A4 G4 F4 | G4:4',
    left: 'G3+D4:1 G3+E4 G3+G4:2 | C3+G4:1 C3+G4 D3+E4:2 | G3+D4:1 F3+C4 G3+D4 D3+A4 | F3+F4:2 D3+D4 | G3+D4:1 F3+C4 C3+D4:2 | D3+D4:1 C3+C4 F3+C4:2 | C3+C4:1 D3+A3 E3+B3 F3+C4 | G3:4 | G3+G4:1 G3+G4 F3+F4 E3+E4 | D3+D4:2 C3+C4 | F3+F4:1 F3+F4 E3+E4 D3+D4 | C3+D4:4 | G3+D4:1 F3+C4 G3+D4 D3+A4 | F3+F4:2 D3+D4 | G3+D4:1 F3+C4 C3+C4 D3+A3 | G3:4' },
];

const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Which key that is, as they are numbered everywhere: 60 is the C in the middle. */
export const keyOf = (name) => { const [, letter, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(name); return STEPS[letter] + (sharp ? 1 : 0) + (+octave + 1) * 12; };
/** A hand of it: { at, key, long } in beats, one after another; and where each bar ends. */
export function read(text) {
  const notes = []; const bars = []; let at = 0; let long = 1;
  for (const word of text.split(/\s+/)) {
    if (word === '|') { bars.push(at); continue; }
    const [what, of] = word.split(':'); if (of) long = Number(of);
    if (what === '_') notes.at(-1).long += long; else if (what !== '-') for (const name of what.split('+')) notes.push({ at, key: keyOf(name), long });
    at += long;
  }
  bars.push(at);
  return { notes, bars, long: at };
}
