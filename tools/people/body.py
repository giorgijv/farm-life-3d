"""body.py - a person of a given sex, age and build, out of MakeHuman's CC0 base
body and shape targets (npm: ara3d-data 1.4.0), with clothes fitted to them."""
import itertools, json, numpy as np, mhp

class Kit:
    def __init__(self, root):
        self.root = root
        self.meta, self.base = mhp.load(root + '/base.pack')
        self.t, self.ta = mhp.load(root + '/targets.pack')
        self.cat = json.load(open(root + '/catalog.json'))
        self.P0 = self.base['positions'].reshape(-1, 3).astype(np.float64)
        n = len(self.P0)
        bones = [b['name'] for b in self.meta['bones']]
        self.bones = bones
        W = np.zeros((n, len(bones)), np.float32)
        off, wb, wv = self.base['wOff'], self.base['wBone'], self.base['wVal']
        who = np.repeat(np.arange(n), np.diff(off))
        W[who, wb] = wv
        self.W = W

    def add(self, P, name, how):
        a, n, s = self.t['targets'][name]
        k = slice(a, a + n)
        T = self.ta
        i = np.cumsum(T['idx'][k].astype(np.int64)) # each says how far on from the last it is
        d = np.stack([((T[c + 'hi'][k].astype(np.uint16) << 8) | T[c + 'lo'][k]).astype(np.uint16) for c in 'xyz'], 1)
        d = np.cumsum(d, 0, dtype=np.uint16).astype(np.int16).astype(np.float64) # and so are the moves
        np.add.at(P, i, d * s * how)

    def shape(self, male, age, muscle=0.5, weight=0.5, height=0.5, ideal=0.5, details=()):
        """age: 0 a child of ten, 1 a grown person of 25, 2 an old one."""
        P = self.P0.copy()
        G = {'male': male, 'female': 1 - male}
        A = {'child': max(0, 1 - age), 'young': max(0, 1 - abs(age - 1)), 'old': max(0, age - 1)}
        def three(v, lo, mid, hi):
            return {lo: max(0, 1 - 2 * v), mid: 1 - abs(2 * v - 1), hi: max(0, 2 * v - 1)}
        M = three(muscle, 'minmuscle', 'averagemuscle', 'maxmuscle')
        Wt = three(weight, 'minweight', 'averageweight', 'maxweight')
        H = {'minheight': max(0, 1 - 2 * height), 'maxheight': max(0, 2 * height - 1)}
        I = {'uncommonproportions': max(0, 1 - 2 * ideal), 'idealproportions': max(0, 2 * ideal - 1)}
        names = self.t['targets']
        for (g, gw), (a, aw) in itertools.product(G.items(), A.items()):
            if gw * aw < 1e-6: continue
            self.add(P, f'macrodetails/caucasian-{g}-{a}', gw * aw)
            for (m, mw), (w, ww) in itertools.product(M.items(), Wt.items()):
                x = gw * aw * mw * ww
                if x < 1e-6: continue
                for stem, extra in [(f'macrodetails/universal-{g}-{a}-{m}-{w}', {'': 1}), (f'macrodetails/height/{g}-{a}-{m}-{w}-', H), (f'macrodetails/proportions/{g}-{a}-{m}-{w}-', I)]:
                    for e, ew in extra.items():
                        if x * ew > 1e-6 and stem + e in names: self.add(P, stem + e, x * ew)
        for name, how in details:
            if abs(how) > 1e-6: self.add(P, name, how)
        return P

    def proxy(self, name):
        m, a = mhp.load(f'{self.root}/proxies/{name}.pack')
        sizes = a['faceSizes'].astype(int); at = np.concatenate([[0], np.cumsum(sizes)]).astype(int)
        tri, tuv = [], []
        fv, ft = a['faceVerts'], a['faceUVs']
        for i, s in enumerate(sizes):
            v, t = fv[at[i]:at[i + 1]], ft[at[i]:at[i + 1]]
            for k in range(1, s - 1):
                tri.append((v[0], v[k], v[k + 1])); tuv.append((t[0], t[k], t[k + 1]))
        return dict(meta=m, refs=a['refs'].reshape(-1, 3), w=a['weights'].reshape(-1, 3).astype(np.float64), off=a['offsets'].reshape(-1, 3).astype(np.float64),
                    tri=np.array(tri), tuv=np.array(tuv), uv=a['uvs'].reshape(-1, 2), extra={k: v for k, v in a.items() if k not in ('refs', 'weights', 'offsets', 'faceSizes', 'faceVerts', 'faceUVs', 'uvs')})

    def fit(self, px, P):
        s = np.array([1.0 if q is None else abs(P[q[0]][i] - P[q[1]][i]) / q[2] for i, q in enumerate(px['meta'].get('scale') or [None] * 3)])
        return (P[px['refs']] * px['w'][..., None]).sum(1) + px['off'] * s

    def weights(self, px):
        return np.clip((self.W[px['refs']] * px['w'][..., None].astype(np.float32)).sum(1), 0, None)

    def body(self):
        fv = self.base['faceVerts'].reshape(-1, 4); ft = self.base['faceUVs'].reshape(-1, 4)
        tri = np.concatenate([fv[:, [0, 1, 2]], fv[:, [0, 2, 3]]]); tuv = np.concatenate([ft[:, [0, 1, 2]], ft[:, [0, 2, 3]]])
        return tri, tuv, self.base['uvs'].reshape(-1, 2)
