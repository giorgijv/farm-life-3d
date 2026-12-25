"""bake.py <folder of meshoptimizer> <where to work> <where to> [kinds]: the animals, sculpted (clay.py and one file to
each), thinned to three levels, and written to one file that beasts.js reads. A minute."""
import sys, os, json, gzip, struct, subprocess, importlib, time
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
for v in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS'): os.environ[v] = '1'
import numpy as np, clay
MESHOPT, WORK, OUT = [os.path.abspath(p) for p in sys.argv[1:4]]; KINDS = sys.argv[4].split(',') if len(sys.argv) > 4 else ['cow', 'sheep', 'dog', 'cat', 'hen', 'pig']
FINE = float(os.environ.get('FINE', 1))
SORTS = dict(coat=0, eye=1, dark=2, horn=3, hoof=4, teat=5, tuft=6, nose=7, claw=4, tag=8, quill=9, comb=10, beak=11, shank=12)
# How many triangles of each of those: close to, from a little way off, and from far.
FEW = dict(eye=(90, 40, 0), dark=(150, 0, 0), horn=(200, 80, 32), hoof=(420, 130, 40), teat=(110, 40, 0), tuft=(90, 40, 20), nose=(110, 40, 0), claw=(200, 0, 0), tag=(60, 24, 10), quill=(60, 26, 8), comb=(420, 130, 24), beak=(70, 24, 8), shank=(620, 200, 60))

def tidy(P, T, many):
    """The ripple taken out of it without its getting any thinner."""
    for _ in range(many):
        for by in (.55, -.58): P = clay.eased(len(P), T, 1, P, by=by)[0]
    return P
def sculpt(kind):
    t0 = time.time(); S = importlib.import_module(kind).SPEC; parts = S['flesh'](); cell = S['cell'] * FINE; rough = S.get('rough'); eyes = S['eyes']()
    P, T = clay.skin(parts, cell, rough); n = len(P); N = clay.slope(parts, P, cell * (.7 if rough else 1.4), rough)
    A = clay.shut_in(parts, P, N, S['size']); B, Fl, al, _ = clay.belongs(parts, P, S['bones'], S['soft'])
    P = tidy(P, T, 1 if rough else 5); N = clay.eased(n, T, 7 if rough else 3, N)[0]; A = clay.eased(n, T, 14 if rough else 3, A)[0]; B, Fl = clay.eased(n, T, 10, B, Fl)
    # Along the back or down a leg: which way the hair lies there.
    lay = np.clip(-Fl[:, 1] / (np.abs(Fl[:, 1]) + np.abs(Fl[:, 2]) + 1e-6), 0, 1)
    wool = S['fleece'](P) if 'fleece' in S else np.zeros(n)
    out = [dict(P=P, N=N, T=T, A=A[:, 0], B=B, uv=np.c_[al[:, 0], np.abs(al[:, 1]) * al[:, 2]], sort=0, lay=lay, more=wool, want=S['want'])]
    for what, c, ps in S['bits']():
        p, tr = clay.skin(ps, c * FINE); m = len(p); nn = clay.slope(ps, p, c * .7); b, fl, a, _ = clay.belongs(ps, p, S['bones'], S['soft'] * .3); p = tidy(p, tr, 2); uv = np.c_[a[:, 0], np.abs(a[:, 1]) * a[:, 2]]
        if what == 'eye':
            for at, r, way in eyes: # how far across it and how far up it, for the pupil
                way = np.array(way) / np.linalg.norm(way); near = np.linalg.norm(p - np.array(at), axis=1) < r * 1.6; ax = np.cross((0, 1, 0), way); ax /= np.linalg.norm(ax); up = np.cross(way, ax); q = (p[near] - np.array(at)) / r; uv[near] = np.c_[(q @ ax) * .25 + .5, (q @ up) * .25 + .5]
                uv[np.flatnonzero(near)[(q @ way) < 0]] = 0
        out.append(dict(P=p, N=nn, T=tr, A=clay.shut_in(parts, p, nn, S['size']) if what not in ('eye', 'dark') else np.full(m, .9), B=b, uv=uv, sort=SORTS[what], lay=np.full(m, .5), more=np.full(m, np.linalg.norm(p[:, [0, 2]]) * 0), want=FEW[what], what=what))
    print(kind, n, len(T), f'{time.time() - t0:.0f}s', flush=True); return kind, out, [list(map(float, j)) for j in S['joints']()], [[list(map(float, a)), r] for a, r, w in eyes]

def wound(v):
    """The steps from one to the next, of each column by itself."""
    v = np.asarray(v).astype(np.int64); v = v[:, None] if v.ndim == 1 else v
    return np.diff(v, axis=0, prepend=np.zeros((1, v.shape[1]), np.int64))
def small(v): return (wound(v) & 255).astype(np.uint8).T.tobytes()
def large(v):
    d = wound(v); d = ((d + 32768) & 65535) - 32768; z = ((d << 1) ^ (d >> 63)) & 65535; return (z & 255).astype(np.uint8).T.tobytes() + (z >> 8).astype(np.uint8).T.tobytes()

if __name__ == '__main__':
    os.makedirs(WORK, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    with Pool(4) as pool: done = pool.map(sculpt, KINDS, chunksize=1)
    jobs, blob, at = [], [], 0
    def put(a):
        global at
        b = np.ascontiguousarray(a).tobytes(); blob.append(b); o = at; at += len(b); return o
    for kind, bits, _, _ in done:
        for b in bits: jobs.append(dict(n=len(b['P']), m=b['T'].size, pos=put(b['P'].astype('<f4')), att=put(np.c_[b['N'] * (.6 if b['sort'] == 0 else .3), b['A'] * .5, b['more']].astype('<f4')), idx=put(b['T'].astype('<u4')), want=list(b['want']), loose=b['sort'] != 0))
    json.dump(jobs, open(f'{WORK}/jobs.json', 'w')); open(f'{WORK}/in.bin', 'wb').write(b''.join(blob))
    told = json.loads(subprocess.run(['node', os.path.join(HERE, '..', 'people', 'thin.mjs'), MESHOPT, f'{WORK}/jobs.json', f'{WORK}/in.bin', f'{WORK}/out.bin'], check=True, capture_output=True, text=True).stdout)
    thin = np.fromfile(f'{WORK}/out.bin', '<u4'); o = 0; g = 0; head = dict(reach=0, middle=0, folk=[]); body = b''; reach = max(np.abs(b['P'] - (0, .6, 0)).max() for _, bs, _, _ in done for b in bs) * 1.001; head['reach'], head['middle'] = float(reach), .6
    for kind, bits, joints, eyes in done:
        level = [[], [], []]; V = []; base = 0
        for b in bits:
            idx = []
            for k in range(3): c = told[g][k]; idx.append(thin[o:o + c].astype(np.int64)); o += c
            g += 1; used = np.unique(np.concatenate(idx)); new = np.full(len(b['P']), -1); new[used] = np.arange(len(used)) + base; base += len(used)
            for k in range(3): level[k].append(new[idx[k]])
            w = b['B'][used]; top = np.argsort(-w, 1)[:, :4]; w = np.take_along_axis(w, top, 1); w[w < .02] = 0; w /= w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); top[q == 0] = 0
            n = b['N'][used]; n = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
            V.append(dict(p=np.round((b['P'][used] - (0, .6, 0)) / reach * 32767), n=np.round(n * 127), uv=np.round(np.clip(b['uv'][used] / (1 if b['sort'] == 1 else 2.5), 0, 1) * 65535), bone=top, pull=q, kind=np.c_[np.full(len(used), b['sort']), np.round(np.clip(b['A'][used], 0, 1) * 255), np.round(np.clip(b['lay'][used], 0, 1) * 255), np.round(np.clip(b['more'][used], 0, 1) * 255)].astype(int)))
        I = [np.concatenate(l) for l in level]
        # In the order they are first asked for, which packs, and is kind to the card.
        flat = np.concatenate(I); _, first = np.unique(flat, return_index=True); order = flat[np.sort(first)]; new = np.empty(base, int); new[order] = np.arange(base); C = {k: np.concatenate([v[k] for v in V])[order] for k in V[0]}
        begin = len(body); body += large(C['p']) + small(C['n']) + large(C['uv']) + small(C['bone']) + small(C['pull']) + small(C['kind']) + large(new[flat])
        head['folk'].append(dict(name=kind, at=begin, n=base, lods=[len(i) for i in I], joints=[[round(v, 4) for v in j] for j in joints], eyes=eyes)); print(kind, 'points', base, 'triangles', [len(i) // 3 for i in I])
    j = json.dumps(head, separators=(',', ':')).encode(); raw = struct.pack('<I', len(j)) + j + body; z = gzip.compress(raw, 9, mtime=0); open(OUT + '/beasts.bin', 'wb').write(z); print('beasts.bin', len(raw), '->', len(z))
