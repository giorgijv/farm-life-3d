// thin.mjs - the same shape in fewer triangles. node thin.mjs <meshoptimizer dir> <in.json> <in.bin> <out.bin>
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [dir, list, bin, out] = process.argv.slice(2);
const { MeshoptSimplifier: S } = await import(pathToFileURL(path.resolve(dir, 'meshopt_simplifier.module.js'))); await S.ready; S.useExperimentalFeatures = true;
const jobs = JSON.parse(fs.readFileSync(list)); const raw = fs.readFileSync(bin); const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
const chunks = [], told = [];
for (const j of jobs) {
  const pos = new Float32Array(buf, j.pos, j.n * 3), att = new Float32Array(buf, j.att, j.n * 5); let idx = new Uint32Array(buf, j.idx, j.m);
  const lods = [];
  for (const [k, want] of j.want.entries()) {
    if (k === 1 && j.far) idx = new Uint32Array(buf, j.far[0], j.far[1]); // begun again, without what is under a shirt
    if (want > 0 && idx.length / 3 > want) {
      let err = 0; [idx, err] = S.simplifyWithAttributes(idx, pos, 3, att, 5, j.face ? [0.5, 0.5, 0.5, 1.6, 1.6] : [0.4, 0.4, 0.4, 0.6, 0.6], null, want * 3, j.loose ? 0.4 : 0.12, [...(j.prune ? ['Prune'] : []), ...(j.lock && want > 150 ? ['LockBorder'] : [])]);
      if (idx.length / 3 > want * 1.35) { const q = S.simplifySloppy ? null : null; if (q) idx = q; }
    }
    lods.push(want > 0 ? new Uint32Array(idx) : new Uint32Array(0));
  }
  told.push(lods.map((l) => l.length)); for (const l of lods) chunks.push(Buffer.from(l.buffer, l.byteOffset, l.byteLength));
}
fs.writeFileSync(out, Buffer.concat(chunks)); console.log(JSON.stringify(told));
