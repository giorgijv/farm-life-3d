/* How many tests each of GitHub's parts is to have, so that all of them take
   as long: they are cut from one list in its order, and by number alone the
   longest took four times what the shortest did.

     node tools/parts.mjs <folder of logs> [parts]

   The logs are the parts' own, of one push or of several (gh api
   repos/<owner>/<name>/actions/jobs/<id>/logs), one file each. What comes out
   is PWTEST_SHARD_WEIGHTS in .github/workflows/ci.yml. It only has to be about
   right: every test is in one part and no more, whatever the numbers are. */
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, count = 20] = process.argv.slice(2);
const WORKERS = 2;
const UNIT = { ms: 0.001, s: 1, m: 60 };
const median = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];

const runs = readdirSync(dir).filter((f) => f.endsWith('.log')).map((f) => {
  const took = new Map();
  for (const line of readFileSync(join(dir, f), 'utf8').replace(/\x1b\[[0-9;]*m/g, '').split('\n')) {
    const m = /[✓✘]\s+\d+ \[chromium\] › (?:tests\/)?([\w.-]+):\d+:\d+ › (.*?) \((\d+(?:\.\d+)?)(ms|s|m)\)\s*$/.exec(line);
    if (m) took.set(`${m[1]} ${m[2]}`, m[3] * UNIT[m[4]]);
  }
  return { took, speed: 1 };
}).filter((r) => r.took.size);

// One machine is not like the next, and a test is not slow for having been on a slow one.
const usual = new Map();
for (let i = 0; i < 40; i += 1) {
  const all = new Map();
  for (const { took, speed } of runs) for (const [k, s] of took) { if (!all.has(k)) all.set(k, []); all.get(k).push(s / speed); }
  for (const [k, l] of all) usual.set(k, median(l));
  for (const r of runs) r.speed = median([...r.took].filter(([, s]) => s > 3).map(([k, s]) => s / usual.get(k))) || 1;
  const mid = median(runs.map((r) => r.speed));
  for (const r of runs) r.speed /= mid;
}

const cost = execSync('npx playwright test --list', { encoding: 'utf8', maxBuffer: 1e8 }).split('\n')
  .map((l) => /\[chromium\] › (?:tests\/)?([\w.-]+):\d+:\d+ › (.*)$/.exec(l)).filter(Boolean)
  .map((m) => usual.get(`${m[1]} ${m[2]}`) ?? 15); // a new one: as long as most
const minutes = (from, to) => {
  const w = Array(WORKERS).fill(0);
  for (let i = from; i < to; i += 1) w[w.indexOf(Math.min(...w))] += cost[i];
  return Math.max(...w) / 60;
};
const cut = (most) => {
  const parts = [];
  for (let i = 0; i < cost.length; i += parts.at(-1)) { let j = i + 1; while (j < cost.length && minutes(i, j + 1) <= most) j += 1; parts.push(j - i); }
  return parts;
};
let [lo, hi] = [0, 600];
for (let i = 0; i < 30; i += 1) { const mid = (lo + hi) / 2; if (cut(mid).length <= count) hi = mid; else lo = mid; }
const parts = cut(hi);
while (parts.length < count) parts.push(0);
const even = Array.from({ length: +count }, (_, i) => minutes(Math.floor((i * cost.length) / count), Math.floor(((i + 1) * cost.length) / count)));
console.log(`${cost.length} tests from ${runs.length} logs. The longest part is ${Math.max(...even).toFixed(1)} minutes by number, and ${hi.toFixed(1)} like this:`);
console.log(parts.join(':'));
