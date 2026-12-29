"""bake.py - the people of Khoni, out of MakeHuman's CC0 bodies and clothes.
python3 -I bake.py <this dir> <ara3d-data assets> <meshoptimizer dir> <work dir> <out dir>"""
import sys; sys.path.insert(0, sys.argv[1])
import json, os, subprocess, gzip, struct, numpy as np
from PIL import Image, ImageDraw
from body import Kit
from pose import Rest, mapping, MINE, unit
from forms import FORMS
Image.MAX_IMAGE_PIXELS = None
HERE, ROOT, MESHOPT, WORK, OUT = sys.argv[1:6]
only = sys.argv[6].split(',') if len(sys.argv) > 6 else None
os.makedirs(WORK, exist_ok=True); os.makedirs(OUT, exist_ok=True)
K = Kit(ROOT); C = mapping(K.bones, {b['name']: b['parent'] for b in K.meta['bones']}); AT = {n: i for i, n in enumerate(MINE)}
TINT = dict(skin=0, hair=1, top=2, bottom=3, extra=4, own=5, white=6, brow=7)
WEAR = dict(always=0, hairA=1, hairB=2, hairC=3, scarf=4, cap=5, beard=6, moustache=7, bag=8, apron=9)
rng = np.random.default_rng(5)
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))

def pieces(tri):
    n = tri.max() + 1; p = np.arange(n)
    def f(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for a, b, c in tri: p[f(a)] = f(b); p[f(b)] = f(c)
    r = np.array([f(a) for a in tri[:, 0]]); u, c = np.unique(r, return_counts=True)
    return [r == k for k in u[np.argsort(-c, kind='stable')]]
def normals(V, tri):
    n = np.cross(V[tri[:, 1]] - V[tri[:, 0]], V[tri[:, 2]] - V[tri[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, tri[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def grid(rows, cols, wrap):
    t = []
    for i in range(rows - 1):
        for j in range(cols if wrap else cols - 1):
            a, b, c, d = i * cols + j, i * cols + (j + 1) % cols, (i + 1) * cols + (j + 1) % cols, (i + 1) * cols + j
            t += [(a, d, c), (a, c, b)]
    return np.array(t)

# ---- pictures made here ----------------------------------------------------
def noise(h, w, cells, seed):
    r = np.random.default_rng(seed); g = r.random((cells[0], cells[1])); g = np.pad(g, ((0, 1), (0, 1)), mode='wrap')
    return np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), float) / 255
def made():
    y, x = np.mgrid[0:512, 0:512]
    weave = 0.5 + 0.25 * np.sin(x * 2 * np.pi / 4) * np.sin(y * 2 * np.pi / 4) + 0.12 * (rng.random((512, 512)) - 0.5)
    fold = noise(512, 512, (2, 14), 3) * 0.7 + noise(512, 512, (5, 9), 4) * 0.3
    plain = Image.fromarray((255 * np.clip(0.80 + 0.05 * (weave - 0.5) + 0.20 * (fold - 0.5), 0, 1)).astype(np.uint8))
    # whiskers: v is how thick they are, and a hair is there or it is not
    n = rng.random((256, 256)); n = np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((256, 256)).crop((0, 0, 256, 128)).resize((256, 256), Image.BICUBIC), float) / 255
    a = np.clip((np.linspace(1.15, -0.15, 256)[:, None] - n) * 6 + 0.5, 0, 1); g = 0.45 + 0.4 * noise(256, 256, (30, 90), 8)
    wh = np.zeros((256, 256, 4), np.uint8); wh[..., :3] = (255 * g)[..., None]; wh[..., 3] = 255 * a
    return {'plain': plain, 'whiskers': Image.fromarray(wh)}
MADE = made(); got = {}
def brows(name):
    a = np.asarray(Image.open(f'{ROOT}/textures/{name}').convert('RGBA'), float).copy(); a[..., 3] = np.clip(a[..., 3] * 1.9, 0, 255); a[..., :3] = 120 + 0.4 * a[..., :3]; return Image.fromarray(a.clip(0, 255).astype(np.uint8))
def picture(name):
    if name not in got and name.startswith('eyebrow'): got[name] = brows(name)
    if name not in got: got[name] = (MADE[name] if name in MADE else Image.open(f'{ROOT}/textures/{name}')).convert('RGBA')
    return got[name]

# ---- somebody ----------------------------------------------------------------
class Somebody:
    def __init__(self, spec):
        self.s = spec; self.P = P = K.shape(**spec['shape']); self.rest = Rest(K, P); self.J = self.rest.joints(); self.parts = []
        self.R = self.rest.points(P, K.W)  # everybody's every point, stood up
        gone = np.zeros(len(P), bool)
        for h in spec['hide']: gone[K.proxy(h)['extra']['deleteVerts']] = True
        tri, tuv, uv = K.body(); N = normals(self.R[:13380], tri)
        W = K.W; tongue = W[:, [i for i, b in enumerate(K.bones) if b.startswith('tongue')]].sum(1) > 0.5
        reg = K.base['regions']; ok = ~gone[tri].any(1) if spec.get('tight') else ~gone[tri].all(1); ok &= ~tongue[tri].any(1)
        for r in spec.get('bare_not', []): ok &= ~(reg[tri] == r).any(1)
        # Nothing of a body that is under its clothes goes any further than this.
        # Of what is between the neck and the knees there is only what an open collar shows.
        low = self.J[AT['chest']][1]; mid = self.R[tri].mean(1); kid = spec['shape']['age'] < 0.6
        collar = (mid[:, 1] > low + (1.0 if kid else 0.35)) & (np.abs(mid[:, 0]) < (0.5 if kid else 0.62) + 0.55 * np.clip(mid[:, 1] - low - 1.3, 0, 2)) & (mid[:, 2] > self.J[AT['chest']][2])
        collar |= (mid[:, 1] > low + 1.7) | ((mid[:, 1] > low + 1.15) & (np.abs(mid[:, 0]) < 1.15) & (not kid)) # a neck goes on down inside a collar that stands away from it
        knee = (reg[tri] == 7).any(1) & ~np.isin(reg[tri], (2, 3)).any(1) & (mid[:, 1] < self.J[AT['shinL']][1] + 1.5)
        ok &= ~(np.isin(reg[tri], (2, 3, 7)).any(1) & ~collar & ~(knee & (8 not in spec.get('bare_not', []))))
        b20 = (W @ C)[:13380]
        hd = (reg[tri] == 0).all(1); q = spec.get('fine', 1)
        for nm, m, want in (('head', hd, (int(1150 * q), 430, 170)), ('skin', ~hd, (int(700 * q), 230, 80))): self.add(nm, self.R[:13380], tri[ok & m], tuv[ok & m], uv, spec['skin'], 'skin', b20, want=want, N=N, dens=1150, lock=True, prune=False)
        for p, tex, tint, want in [('eyes_low-poly', 'eyes_%s.png' % spec.get('eyes', 'brown'), 'own', (172, 44, 0)), ('eyebrows_' + spec['brow'], 'eyebrows_%s.png' % spec['brow'], 'brow', (110, 36, 0)), ('eyelashes_eyelashes01', 'eyelashes_eyelashes01.png', 'own', (150, 0, 0))][:3 if spec['shape']['male'] < 0.6 else 2]:
            self.proxy(p, tex, tint, want=want, dens=1500, head=True)
            if p.startswith('eyebrows'): # as they come they make everybody cross
                V = self.parts[-1]['V']; far = np.clip((np.abs(V[:, 0]) - .10) / .60, 0, 1); V[:, 1] += .042 * (1 - 2.1 * far) + .02
        for w in spec['wear']: w = dict(w); getattr(self, w.pop('make', 'proxy'))(**w)
        self.spec = spec; self.covered()

    def covered(self):
        """skin with cloth straight in front of it, or that would come a hair's breadth through it, is never seen: not so much as kept. (Cloth that is over it faces the way it does: a shirt's side a hand's breadth from a bare arm is not over the arm.) Hands are not under anything; nor, below a skirt, are shins"""
        from_ = lambda names: np.concatenate([q['V'][q['tri']] for q in self.parts if q['wear'] == 0 and q['name'].startswith(names)])
        loose = any(w.get('skirt') or w.get('make') == 'skirt' for w in self.spec['wear']); knee = self.J[AT['shinL']][1] + .25
        def hidden(q, names, low=None, by=None, back=-.14):
            T = from_(names) if by is None else np.concatenate([p['V'][p['tri']] for p in by]); a, e1, e2 = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; nn = np.cross(e1, e2); nn /= np.maximum(1e-9, np.linalg.norm(nn, axis=1, keepdims=True)); hid = np.zeros(len(q['V']), bool); held = q['W'][:, [AT['handL'], AT['handR']]].sum(1) > .15
            for i in np.unique(q['tri']):
                o, d = q['V'][i], q['N'][i]
                if held[i] or (low is not None and o[1] < low): continue
                h = np.cross(d, e2); det = (e1 * h).sum(1); ok = np.abs(det) > 1e-9; f = np.where(ok, 1 / np.where(ok, det, 1), 0); s = o - a; u = f * (s * h).sum(1); r = np.cross(s, e1); v = f * (r * d).sum(1); t = f * (e2 * r).sum(1); same = nn @ d
                hid[i] = (ok & (u >= -.01) & (v >= -.01) & (u + v <= 1.01) & (((t > -.02) & (t < .5) & (same > 0)) | ((t > back) & (t <= 0) & (same > .4)))).any()
            return hid
        # a shirt inside a pair of trousers, and then trousers under what is left of a shirt
        up = [p for p in self.parts if p['name'].startswith('outfit') and p['tint'] == TINT['top']]; down = [p for p in self.parts if p['name'].startswith('outfit') and p['tint'] == TINT['bottom']]
        if self.spec.get('tucked'):
            for p in up:
                h = hidden(p, None, None, down, -.14) & (p['W'][:, [AT[b + c] for b in ('arm', 'fore', 'hand') for c in 'LR']].sum(1) < .1); keep = ~h[p['tri']].all(1); p['tri'], p['tuv'] = p['tri'][keep], p['tuv'][keep]
        q = next(p for p in self.parts if p['name'] == 'skin'); hid = hidden(q, ('outfit', 'skirt', 'vest'), knee if loose else None) | hidden(q, ('shoes',))
        if loose: # a leg goes no further up than just inside the hem: more of it, and a stride puts a knee through the front
            legs = [AT[b + c] for b in ('thigh', 'shin') for c in 'LR']; hem = min(p['V'][np.unique(p['tri'])][:, 1].min() for p in self.parts if p['name'].startswith(('outfit', 'skirt')) and p['W'][:, legs].sum(1).max() > .5); hid |= (q['V'][:, 1] > hem + .35) & (q['W'][:, legs].sum(1) > .5)
        q['far'] = np.where((q['V'][q['tri']][:, :, 1] > self.J[AT['neck']][1] - 2.5).all(1), hid[q['tri']].all(1), hid[q['tri']].sum(1) > 1) # from further off nobody does, and there a shirt of few triangles would let a shoulder through, and a hem a knee
        hid &= q['V'][:, 1] < self.J[AT['neck']][1] - .75 # and one can see down inside a collar
        if any(p['name'] == 'vest' for p in self.parts): hid |= hidden(q, ('vest',))
        feet = [AT['footL'], AT['footR']]; hid |= (q['W'][:, feet].sum(1) > .6) & (q['V'][:, 2] > self.J[feet][:, 2].mean() + .75) # toes, in a shoe
        for p, h in [(q, hid)] + [(p, hidden(p, ('outfit', 'skirt'))) for p in self.parts if p['name'] == 'vest']: keep = ~h[p['tri']].all(1); p['tri'], p['tuv'] = p['tri'][keep], p['tuv'][keep]; p['far'] = p['far'][keep] if 'far' in p else None

    def add(self, name, V, tri, tuv, uv, tex, tint, W, wear='always', want=(400, 120, 30), N=None, dens=430, sheet=None, loose=False, prune=True, lift=0, lock=False):
        if N is None: N = normals(V, tri)
        if lift: V = V + N * lift
        self.parts.append(dict(name=name, V=V, N=N, tri=tri, tuv=tuv, uv=np.asarray(uv, float), tex=tex, tint=TINT[tint], W=W, wear=WEAR[wear], want=want, dens=dens, sheet=sheet or ('cloth' if tint in ('top', 'bottom', 'extra', 'white') else 'skin'), loose=loose, prune=prune, lock=lock))
        return self.parts[-1]

    def proxy(self, p, tex, tint, piece=None, wear='always', want=(2200, 700, 180), dens=430, head=False, hair=False, skirt=False, white=(), only=None, lift=0, up=0):
        if hair: want = (*want[:2], max(want[2], 260)) # any fewer, and there is a bald place in it
        px = K.proxy(p); V = K.fit(px, self.P); W = K.weights(px); V = self.rest.points(V, W); W = W @ C
        tri, tuv = px['tri'], px['tuv']; ps = pieces(tri)
        if head: W[:] = 0; W[:, AT['head']] = 1
        if skirt: W = self.cloth(V, W)
        if up: # drawn up a little at the waist, to meet what is above
            top = V[np.unique(tri[np.logical_or.reduce([ps[i] for i in (piece or range(len(ps)))])])][:, 1].max(); t = smooth(top - 1.6, top - 0.1, V[:, 1]); V[:, 1] += up * t; V[:, 0] *= 1 - .07 * t; c = V[np.unique(tri[ps[(piece or [0])[0]]])][:, 2]; V[:, 2] += (np.median(c) - V[:, 2]) * .07 * t
        if not head and not hair: V = self.pits(V, tri)
        N = normals(V, tri)
        if hair:
            c = self.J[AT['head']] + [0, 0.75, 0.25]; o = V - c; o /= np.linalg.norm(o, axis=1, keepdims=True)
            s = np.sign((N * o).sum(1, keepdims=True)); N = N * np.where(s == 0, 1, s) * 0.35 + o * 0.65; N /= np.linalg.norm(N, axis=1, keepdims=True)
        sel = np.zeros(len(tri), bool)
        for i in (range(len(ps)) if piece is None else piece): sel |= ps[i]
        if only: # the part of it between two heights
            y = V[tri][:, :, 1].mean(1); with_ = only[1](self.J) > 90; arm = W[tri][:, :, AT['armL']:AT['handR'] + 1].sum(2).mean(1) > (.4 if with_ else .12); sel &= np.where(arm, with_, (y > only[0](self.J)) & (y < only[1](self.J)))
        for w, mask in (('white', sum((ps[i] for i in white), np.zeros(len(tri), bool)) & sel), (None, None)):
            m = mask if w else sel & ~sum((ps[i] for i in white), np.zeros(len(tri), bool))
            if m.any(): self.add(p, V, tri[m], tuv[m], px['uv'], tex, w or tint, W, wear, want if not w else tuple(int(t * m.sum() / max(1, sel.sum())) + 8 for t in want), N, dens, loose=hair, prune=not hair, lift=lift, lock=only is not None)

    def pits(self, V, tri, times=14):
        """clothes are cut for somebody with their arms out, and bringing the arms down leaves a knot of cloth in each armpit: ease it out"""
        near = np.zeros(len(V))
        for S, s in (('L', 1), ('R', -1)):
            c = self.J[AT['arm' + S]] + [-.12 * s, -1.05, 0]; d = (V - c) / [1.0, 1.35, 1.25]; near = np.maximum(near, 1 - smooth(.45, 1.1, np.linalg.norm(d, axis=1)))
        if not (near > 0).any(): return V
        e = np.unique(np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1), axis=0); e = e[(near[e] > 0).any(1)]
        n = np.bincount(e.ravel(), minlength=len(V)); n = np.maximum(n, 1); V = V.copy()
        for _ in range(times):
            m = np.zeros_like(V); np.add.at(m, e[:, 0], V[e[:, 1]]); np.add.at(m, e[:, 1], V[e[:, 0]]); m /= n[:, None]
            V += (m - V) * (near * .6)[:, None]
        return V

    def cloth(self, V, W, soft=.55):
        """what hangs from the hips goes with both legs, and most with the one it is nearest"""
        J = self.J; hy = J[AT['thighL']][1]; ky = J[AT['shinL']][1]; out = W.copy()
        l = smooth(-soft, soft, V[:, 0]); leg = smooth(hy + 0.6, hy - 1.6, V[:, 1]) if False else 1 - smooth(hy - 1.6, hy + 0.5, V[:, 1]); shin = (1 - smooth(ky - 1.1, ky + 1.0, V[:, 1])) * 0.75
        keep = np.zeros_like(W); keep[:, :3] = W[:, :3]; keep /= np.maximum(keep.sum(1, keepdims=True), 1e-6); none = W[:, :3].sum(1) < 0.05; keep[none] = 0; keep[none, 0] = 1
        out = keep * (1 - leg)[:, None]
        for s, w in (('L', l), ('R', 1 - l)): out[:, AT['thigh' + s]] += leg * w * (1 - shin); out[:, AT['shin' + s]] += leg * w * shin
        return out
    def torso(self, V):
        J = self.J; y = V[:, 1]; W = np.zeros((len(V), len(MINE))); a = smooth(J[1][1] - .5, J[1][1] + .4, y); b = smooth(J[2][1] - .5, J[2][1] + .6, y)
        W[:, 0] = 1 - a; W[:, 1] = a * (1 - b); W[:, 2] = a * b; return W

    def skirt(self, to, tex='plain', tint='bottom', full=1.0, want=(1400, 420, 120), wear='always', top=0.35):
        """a long one: round the body as wide as it is, and in folds further down"""
        H = self.P[18002:18722]; H = np.stack([H[:, 0], H[:, 1], H[:, 2]], 1); J = self.J
        y0 = J[AT['waist']][1] + top; y1 = self.ground + to * 10; rows, cols = 16, 44; V = []
        shift = 0
        body = np.concatenate([q['V'][np.unique(q['tri'])] for q in self.parts if q['name'].startswith('outfit')] + [self.R[13380:13380]])
        for i in range(rows):
            t = i / (rows - 1); y = y0 + (y1 - y0) * t
            near = H[np.abs(H[:, 1] - max(y, H[:, 1].min() + .3)) < 0.55]; cz = (near[:, 2].min() + near[:, 2].max()) / 2; hx = near[:, 0].max(); hz = (near[:, 2].max() - near[:, 2].min()) / 2
            wide = 1 + (full - 1) * smooth(0.1, 1, t); deep = 0.02 + 0.34 * smooth(0.12, 1, t)
            for j in range(cols):
                a = j / cols * 2 * np.pi; f = np.sin(a * 11 + 0.7 * np.sin(3 * a)) * 0.6 + np.sin(a * 5 + 1.3) * 0.4
                r = (1 if t > 0.16 else 1.0) ; V.append([np.sin(a) * (hx * wide * r + deep * f * .8), y, cz + np.cos(a) * (hz * wide * r + deep * f * .8)])
        V = np.array(V); tri = grid(rows, cols, True); uvv = np.stack([np.tile(np.arange(cols + 1) / cols, rows), np.repeat(1 - np.arange(rows) / (rows - 1), cols + 1)], 1)
        tuv = np.array([[(v // cols) * (cols + 1) + (v % cols) for v in t] for t in tri])
        for t, u in zip(tri, tuv): # the seam
            c = t % cols
            if c.max() == cols - 1 and c.min() == 0: u[c == 0] += cols
        W = self.cloth(V, self.torso(V), 2.1); self.add('skirt', V, tri, tuv, uvv, tex, tint, W, wear, want, dens=300)

    def headpoints(self):
        r = K.base['regions'][:13380]; return self.R[:13380][(r == 0) | (r == 1)], self.R[:13380][r == 0]

    def scarf(self, tint='extra', want=(700, 260, 80)):
        A, H = self.headpoints(); H = H[H[:, 2] > -99]; c = np.array([0, H[:, 1].max() - 1.05 * self.big, H[:, 2].mean() * 0.4 + 0.25]); D = A - c; L = np.linalg.norm(D, axis=1); D = D / L[:, None]
        rows, cols = 13, 28; V = []; ax = unit(np.array([0, -0.10, 1.0]))
        for i in range(rows):
            t = i / (rows - 1)
            for j in range(cols):
                s = j / cols * 2 * np.pi; up, side = np.cos(s), np.sin(s)
                a0 = np.radians(40 if up > 0 else 0) * max(up, 0) ** 2 + np.radians(76) * max(-up, 0) ** 2 + np.radians(66) * side * side
                a = a0 + (np.pi - a0) * t; d = np.array([side * np.sin(a), up * np.sin(a), 0]) + ax * np.cos(a); d = unit(d)
                near = D @ d; r = (L * smooth(np.cos(0.34), np.cos(0.10), near)).max(); r = min(r, 1.62 * self.big)
                if i == 0: r = L[near > np.cos(0.07)].mean() - .20 if (near > np.cos(0.07)).any() else r - .2 # its edge goes in under the skin: seen from in front there was daylight between the two
                V.append(c + d * (r + 0.13 + 0.05 * (t > 0)))
        V = np.array(V); G = V.reshape(rows, cols, 3)
        for _ in range(3): G[1:-1] = (G[1:-1] * 2 + G[:-2] + G[2:] + np.roll(G, 1, 1)[1:-1] + np.roll(G, -1, 1)[1:-1]) / 6
        G[:, :, 1] = np.maximum(G[:, :, 1], self.J[AT['neck']][1] - 0.15)
        self.plain('scarf', G, True, tint, 'scarf', want, lambda V: self.on('head', V, neck=True))
        # tied under the chin
        k = H[:, 1].min() - .10; near = lambda x, y: max([p[2] for p in A if abs(p[0] - x) < .22 and abs(p[1] - y) < .22] or [-9]); on = lambda x, y: max(near(x, y), self.front(x, y, .22)) + .07
        a = np.linspace(0, 2 * np.pi, 8, endpoint=False); G = np.array([[[np.sin(v) * .17 * r, k - .16 + np.cos(v) * .13 * r, on(0, k - .16) - .04 + h] for v in a] for r, h in ((1, 0), (.8, .09), (.01, .13))]); self.plain('knot', G, True, tint, 'scarf', (20, 8, 0), lambda V: self.on('head', V, neck=True))
        for s in (-1, 1):
            g = np.array([[[x := s * (.05 + .30 * t) + w * (.05 + .13 * t), y := k - .20 - t * .62 + .06 * s * w * t, on(x, y) + .03 * (1 - w * w)] for w in (-1, 0, 1)] for t in (0, .33, .66, 1)]); self.plain('knot', g, False, tint, 'scarf', (12, 6, 0), lambda V: self.on('neck', V), two=True)

    def on(self, bone, V, neck=False):
        W = np.zeros((len(V), len(MINE))); W[:, AT[bone]] = 1
        if neck:
            j = self.J[AT['head']][1]; n = 1 - smooth(j - 0.5, j + 0.2, V[:, 1]); W[:, AT['head']] = 1 - n; W[:, AT['neck']] = n
        return W

    def plain(self, name, G, wrap, tint, wear, want, weigh, tex='plain', two=False, uvs=None, dens=300):
        rows, cols = G.shape[:2]; V = G.reshape(-1, 3); tri = grid(rows, cols, wrap); cu = cols + 1 if wrap else cols
        uvv = np.stack([np.tile(np.arange(cu) / (cu - 1), rows), np.repeat(1 - np.arange(rows) / (rows - 1), cu)], 1) if uvs is None else uvs
        tuv = tri // cols * cu + tri % cols
        if wrap:
            for t, u in zip(tri, tuv):
                c = t % cols
                if c.max() == cols - 1 and c.min() == 0: u[c == 0] += cols
        n = np.cross(V[tri[:, 1]] - V[tri[:, 0]], V[tri[:, 2]] - V[tri[:, 0]]); o = V[tri].mean(1) - V.mean(0)
        if (n * o).sum() < 0: tri = tri[:, ::-1]; tuv = tuv[:, ::-1]
        self.add(name, V, tri, tuv, uvv, tex, tint, weigh(V), wear, want, dens=dens)
        if two: self.add(name, V, tri[:, ::-1], tuv[:, ::-1], uvv, tex, tint, weigh(V), wear, want, dens=dens)

    def cap(self, tint='extra', kind='flat'):
        A, H = self.headpoints(); top = H[:, 1].max(); b = self.big; ring = H[(H[:, 1] > top - 0.95 * b) & (H[:, 1] < top - 0.45 * b)]
        hx = np.abs(ring[:, 0]).max() + 0.10; z0, z1 = ring[:, 2].min() - 0.10, ring[:, 2].max() + 0.08; cz, hz = (z0 + z1) / 2, (z1 - z0) / 2; y = top - 0.72 * b
        rows = [(1.0, -.04), (1.03, .10), (1.12, .24), (1.17, .38), (1.09, .54), (.74, .70), (.36, .79), (.004, .80)] if kind == 'flat' else [(1.0, -.1), (1.02, .4), (1.05, .85), (1.03, .96), (.6, 1.0), (.004, 1.02)]
        G = np.array([[[np.sin(a) * hx * r, y + h * b + (-0.34 * h * b * np.cos(a) * r if kind == 'flat' and h > 0 else 0), cz + np.cos(a) * hz * r + (0.30 * h * b if kind == 'flat' and h > .0 else 0)] for a in np.linspace(0, 2 * np.pi, 20, endpoint=False)] for r, h in rows])
        self.plain('cap', G, True, tint, 'cap', (400, 120, 40), lambda V: self.on('head', V))
        if kind == 'tall': # and what hair there is, is below it
            for p in self.parts:
                if p['name'].startswith('hair_'): keep = p['V'][p['tri']][:, :, 1].min(1) < y + .02 * b; p['tri'], p['tuv'] = p['tri'][keep], p['tuv'][keep]; over = p['V'][:, 1] > y; p['V'][over, 1] = y; c = np.array([0, cz]); p['V'][np.ix_(over, [0, 2])] = c + (p['V'][np.ix_(over, [0, 2])] - c) * .9
        if kind == 'flat':
            G = np.array([[[np.sin(a) * (hx * (1 + .02 * t)), y + (0.06 - 0.20 * t * np.cos(a) ** .5) * b, cz + np.cos(a) * hz * (1.02 + .40 * t)] for a in np.linspace(-1.2, 1.2, 9)] for t in (0, .5, 1)]); self.plain('peak', G, False, tint, 'cap', (40, 16, 6), lambda V: self.on('head', V), two=True)

    def whiskers(self, wear, want=(420, 0, 0)):
        """a beard or a moustache: the face again, a little further out, where one would grow"""
        P0 = K.P0[:13380]; tri, _, _ = K.body(); r = K.base['regions'][:13380]; x, y, z = np.abs(P0[:, 0]), P0[:, 1], P0[:, 2]
        lip = np.hypot(x / 0.34, (y - 6.62) / 0.13)  # the mouth is here in the plain body
        if wear == 'moustache': d = smooth(.0, .3, 1 - np.hypot(x / 0.44, (y - (6.785 - 0.12 * (x / .3) ** 2)) / 0.095)) * (z > 1.1) * (y < 6.88) * smooth(.04, .12, np.maximum(x, (6.80 - y) * 2))
        else:
            line = 6.70 + 0.62 * smooth(0.35, 0.80, x)  # up to in front of the ears
            d = smooth(0, .22, line - y) * smooth(5.95, 6.20, y) * smooth(0.05, 0.35, z - 0.1 * 0) * smooth(1.0, 1.55, lip)
            d = np.maximum(d, smooth(.0, .5, 1 - np.hypot(x / 0.42, (y - (6.80 - 0.12 * (x / .3) ** 2)) / 0.10)) * (z > 1.1))
        d = d * (r == 0); ok = (d[tri] > 0.02).any(1); uvv = np.stack([P0[:, 0] * 1.3 + 0.5 + z * .35, np.clip(d, 0.01, 0.99)], 1); uvv[:, 0] = (uvv[:, 0] - uvv[:, 0][np.unique(tri[ok])].min()) / np.ptp(uvv[:, 0][np.unique(tri[ok])])
        N = normals(self.R[:13380], tri); V = self.R[:13380] + N * (0.02 + 0.075 * d[:, None])
        self.add(wear, V, tri[ok], tri[ok], uvv, 'whiskers', 'hair', (K.W @ C)[:13380], wear, want, N, dens=900)

    def front(self, x, y, reach=0.35):
        z = -9
        for q in self.parts:
            if q['name'].startswith(('outfit', 'skirt')):
                V = q['V'][np.unique(q['tri'])]; m = (np.abs(V[:, 0] - x) < reach) & (np.abs(V[:, 1] - y) < reach)
                if m.any(): z = max(z, V[m][:, 2].max())
        return z
    def under(self, tint='white', deep=.7, wide=.16):
        """a vest: what an open collar shows, in cloth"""
        P = self.R[:13380]; tri, _, _ = K.body(); reg = K.base['regions'][:13380]; mid = P[tri].mean(1); J = self.J; N = normals(P, tri)
        line = J[AT['neck']][1] - .15; ok = np.isin(reg[tri], (1, 2)).all(1) & (mid[:, 2] > J[AT['chest']][2] + .3) & (np.abs(mid[:, 0]) < wide + .36 * (mid[:, 1] - J[AT['chest']][1] - deep)) & (mid[:, 1] > J[AT['chest']][1] + deep) & (P[tri][:, :, 1].min(1) < line)
        P = P.copy(); P[:, 1] = np.minimum(P[:, 1], line) # its edge is a line, and not the teeth of a saw
        uvv = np.stack([P[:, 0] * .12 + .5, (P[:, 1] - P[:, 1].min()) / 30 + .2], 1); self.add('vest', P + N * .06, tri[ok], tri[ok], uvv, 'plain', tint, (K.W @ C)[:13380], 'always', (70, 30, 14), N, dens=250)
    def apron(self, tint='extra'):
        J = self.J; y0 = J[AT['chest']][1] + 1.0; y1 = J[AT['shinL']][1] + 1.0; ww = J[AT['waist']][1]; G = []
        for t in np.linspace(0, 1, 12):
            y = y0 + (y1 - y0) * t; w = (0.85 + 0.75 * (1 - float(smooth(ww - .2, ww + 1.2, y)))) * self.big; G.append([[u * w, y, self.front(u * w, y) + 0.09] for u in np.linspace(-1, 1, 9)])
        G = np.array(G); 
        for _ in range(3): G[1:-1, 1:-1, 2] = np.maximum(G[1:-1, 1:-1, 2], (G[:-2, 1:-1, 2] + G[2:, 1:-1, 2] + G[1:-1, :-2, 2] + G[1:-1, 2:, 2]) / 4)
        self.plain('apron', G, False, tint, 'apron', (180, 80, 24), lambda V: self.cloth(V, self.torso(V)), two=True)
    def bag(self, tint='extra'):
        h = self.J[AT['handR']]; c = h + [0, -3.6, 0.35]; G = []
        for t, r in ((0, .02), (0, 1.0), (.35, 1.06), (.7, 1.0), (1, .86), (1, .02)):
            G.append([[c[0] + np.sin(a) * .55 * r * (1 if t < 1 else .9), c[1] + 1.5 - t * 3.0, c[2] + np.sign(np.cos(a)) * abs(np.cos(a)) ** .6 * 1.55 * r] for a in np.linspace(0, 2 * np.pi, 12, endpoint=False)])
        w = lambda V: self.on('handR', V); self.plain('bag', np.array(G), True, tint, 'bag', (110, 60, 24), w)
        for s in (-1, 1):
            G = np.array([[[c[0] + s * .22 + d[0], c[1] + 1.45 + np.sin(u) * 1.35, c[2] + np.cos(u) * .75 + d[1]] for d in ((.05, 0), (-.05, 0))] for u in np.linspace(0, np.pi, 7)]); self.plain('strap', G, False, tint, 'bag', (24, 0, 0), w, two=True)
    @property
    def big(self):
        A, H = self.headpoints(); return (H[:, 1].max() - H[:, 1].min()) / 2.33
    @property
    def ground(self): return self.R[:13380][K.base['regions'][:13380] == 9][:, 1].min()

def hairy():
    """how much hair grows where on a head: what is painted on under the rest of it. The scalp; and beard and moustache, half a byte each"""
    P = K.P0[:13380]; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; head = K.base['regions'][:13380] == 0
    d = P - np.array([0, 7.25, .25]); d /= np.linalg.norm(d, axis=1, keepdims=True); a = np.degrees(np.arccos(np.clip(d[:, 2], -1, 1))); s = np.arctan2(np.abs(d[:, 0]), d[:, 1]); edge = np.where(s < np.pi / 2, 31 * np.cos(s) ** 2 + 69 * np.sin(s) ** 2, 69 + 20 * np.cos(s) ** 2)
    scalp = smooth(-3, 7, a - edge) * smooth(6.55, 6.80, y + .35 * smooth(.2, -.4, z) if False else y + .35 * (1 - smooth(-.4, .2, z)))
    ear = (x > .70) & (z > -.18) & (z < .42) & (y > 6.75) & (y < 7.55); scalp = np.where(ear, 0, scalp)
    lip = np.hypot(x / 0.36, (y - 6.62) / 0.12); line = 6.70 + 0.62 * smooth(0.35, 0.80, x)
    beard = smooth(0, .25, line - y) * smooth(5.95, 6.25, y) * smooth(.05, .35, z) * smooth(1.0, 1.35, lip); mo = smooth(0, .35, 1 - np.hypot(x / .46, (y - (6.79 - .12 * (x / .3) ** 2)) / .10)) * (z > 1.1) * (y < 6.88)
    beard = np.maximum(beard, mo * .9); n = lambda v: np.round(np.clip(v, 0, 1) * 15).astype(int) * head
    return np.stack([np.round(np.clip(scalp, 0, 1) * 255).astype(int) * head, n(beard) + 16 * n(mo)], 1)
HAIRY = hairy()
folk = []
for f in FORMS:
    if only and f['name'] not in only: continue
    s = Somebody(f); folk.append(s); print(f['name'], [(p['name'][:16], len(p['tri'])) for p in s.parts], flush=True)

# ---- the two sheets -------------------------------------------------------------
class Sheet:
    def __init__(self, name, wide, high): self.name, self.w, self.h, self.isl = name, wide, high, []
    def gather(self, parts):
        by = {}
        for p in parts: by.setdefault(p['tex'], []).append(p)
        for tex, ps in by.items():
            im = picture(tex); size = np.array(im.size); tris, area, dens = [], [], []
            for p in ps:
                u = np.round(p['uv'][p['tuv']], 5); v = p['V'][p['tri']]; tris.append(u); area.append(np.linalg.norm(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]), axis=1) / 200); dens.append(np.full(len(u), p['dens']))
            u = np.concatenate(tris); a = np.concatenate(area); d = np.concatenate(dens)
            key = np.unique(u.reshape(-1, 2), axis=0, return_inverse=True)[1].reshape(-1, 3); own = np.zeros(len(u), int)
            for k, m in enumerate(pieces(key)): own[m] = k
            at = 0
            for p, t in zip(ps, tris): p['isl'] = own[at:at + len(t)]; at += len(t); p['tuvR'] = t
            for k in range(own.max() + 1):
                m = own == k; q = u[m]; lo, hi = q.reshape(-1, 2).min(0), q.reshape(-1, 2).max(0)
                e1, e2 = (q[:, 1] - q[:, 0]) * size, (q[:, 2] - q[:, 0]) * size; px = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) / 2
                n = max(1, sum(1 for _ in [0])); s = min(1.0, d[m].max() * np.sqrt(a[m].sum() / max(px.sum(), 1e-6)))
                self.isl.append(dict(tex=tex, k=k, lo=lo, hi=hi, s=s, tris=np.unique(q.reshape(-1, 6), axis=0).reshape(-1, 3, 2), size=size))
        for p in parts: p['islands'] = {i['k']: i for i in self.isl if i['tex'] == p['tex']}
    def pack(self):
        pad = 3
        def go(f):
            box = []
            for i in self.isl:
                wh = np.maximum(np.ceil((i['hi'] - i['lo']) * i['size'] * i['s'] * f), 2).astype(int); r = wh[0] < wh[1] and False; box.append((wh[1], wh[0], i))
            box.sort(key=lambda b: (-b[0], -b[1])); sky = np.zeros(self.w + 1, int); spot = []
            for h, w, i in box:
                w2, h2 = w + 2 * pad, h + 2 * pad
                if w2 > self.w: return None
                # the lowest place along the skyline, tried every few dots
                win = np.lib.stride_tricks.sliding_window_view(sky[:self.w], w2)[::4].max(1); x = int(np.argmin(win)) * 4; y = int(win[x // 4])
                if y + h2 > self.h: return None
                sky[x:x + w2] = y + h2; spot.append((i, x + pad, y + pad, w, h))
            return spot
        lo, hi = 0.1, 2.0; best = None
        for _ in range(12):
            f = (lo + hi) / 2; s = go(f)
            if s: best, lo = s, f
            else: hi = f
        print(self.name, 'finer than asked by', round(lo, 2), len(self.isl), 'islands')
        A = np.zeros((self.h, self.w, 4), np.float32); M = np.zeros((self.h, self.w), np.float32); O = np.zeros((self.h, self.w), bool)
        for i, x, y, w, h in best:
            i['at'] = (x, y, w, h); im = picture(i['tex']); W, H = im.size
            bx = (i['lo'][0] * W, (1 - i['hi'][1]) * H, i['hi'][0] * W, (1 - i['lo'][1]) * H)
            t = im.resize((w, h), Image.BOX if (bx[2] - bx[0]) > w * 1.5 else Image.BICUBIC, box=(max(0, bx[0]), max(0, bx[1]), min(W, max(bx[2], bx[0] + .5)), min(H, max(bx[3], bx[1] + .5))))
            m = Image.new('L', (w + 2 * pad, h + 2 * pad)); dr = ImageDraw.Draw(m)
            for tr in i['tris']:
                q = [((u - i['lo'][0]) / max(1e-9, i['hi'][0] - i['lo'][0]) * w + pad, (i['hi'][1] - v) / max(1e-9, i['hi'][1] - i['lo'][1]) * h + pad) for u, v in tr]; dr.polygon(q, fill=255, outline=255)
            m = np.asarray(m, np.float32) / 255; t = np.pad(np.asarray(t, np.float32), ((pad, pad), (pad, pad), (0, 0)), mode='edge'); S = np.s_[y - pad:y + h + pad, x - pad:x + w + pad]
            A[S] = np.where(m[..., None] > 0, t, A[S]); M[S] = np.maximum(M[S], m)
            if np.asarray(im)[..., 3].min() > 200: O[S] = 1
        self.A = fill(A, M); self.A[O, 3] = 255
    def uv(self, p):
        out = np.zeros((len(p['tri']), 3, 2))
        for k in np.unique(p['isl']):
            i = p['islands'][k]; x, y, w, h = i['at']; m = p['isl'] == k; q = (p['tuvR'][m] - i['lo']) / np.maximum(i['hi'] - i['lo'], 1e-9)
            out[m] = np.stack([(x + q[..., 0] * w) / self.w, (y + (1 - q[..., 1]) * h) / self.h], -1)
        return out

def fill(A, M):
    """what is outside the shapes takes the nearest colour, so that nothing bleeds in from far off"""
    sure = M * np.clip((A[..., 3] - 90) / 100, 0, 1); col = A[..., :3] * sure[..., None]; w = sure; lv = [(col, w)] # the edge of a lock of hair is painted on white, and that is not its colour
    while min(lv[-1][1].shape) > 1:
        c, k = lv[-1]; c2 = c[0::2, 0::2] + c[1::2, 0::2] + c[0::2, 1::2] + c[1::2, 1::2]; k2 = k[0::2, 0::2] + k[1::2, 0::2] + k[0::2, 1::2] + k[1::2, 1::2]; q = np.maximum(k2, 1); lv.append((c2 / q[..., None], k2 / q))
    c, k = lv[-1]; full = c / np.maximum(k, 1e-6)[..., None]
    for c, k in reversed(lv[:-1]):
        up = full.repeat(2, 0).repeat(2, 1); q = np.clip(k, 0, 1)[..., None]; full = np.where(q > 0.999, c, c + up * (1 - q)) if True else up
    out = A.copy(); out[..., :3] = full; out[..., 3] = A[..., 3] * M; return out

parts = [p for s in folk for p in s.parts]
skin, cloth = Sheet('skin', 2048, 2048), Sheet('cloth', 2048, 2048)
skin.gather([p for p in parts if p['sheet'] == 'skin']); cloth.gather([p for p in parts if p['sheet'] == 'cloth']); skin.pack(); cloth.pack()
Image.fromarray(np.clip(skin.A + .5, 0, 255).astype(np.uint8)).save(WORK + '/skin.png'); Image.fromarray(np.clip(cloth.A[..., 1] + .5, 0, 255).astype(np.uint8)).save(WORK + '/cloth.png')

# ---- fewer triangles ---------------------------------------------------------------
jobs, blob, at = [], [], 0
def put(a):
    global at
    b = a.tobytes(); blob.append(b); o = at; at += len(b); return o
for p in parts:
    uv = (skin if p['sheet'] == 'skin' else cloth).uv(p); key = np.concatenate([p['tri'].reshape(-1, 1).astype(float), np.round(uv.reshape(-1, 2) * 16384)], 1)
    u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = p['tri'].reshape(-1)[first]; p['o'] = dict(V=p['V'][vi] / 10, N=p['N'][vi], T=uv.reshape(-1, 2)[first], W=p['W'][vi], H=(HAIRY[vi] if p['name'] == 'head' else np.zeros((len(vi), 2), int)))
    att = np.concatenate([p['o']['N'], p['o']['T'] * 4], 1).astype(np.float32); idx = inv.reshape(-1).astype(np.uint32)
    far = p.get('far'); keep = idx if far is None else inv.reshape(-1, 3)[~far].reshape(-1).astype(np.uint32)
    jobs.append(dict(n=len(vi), m=len(idx), pos=put(p['o']['V'].astype(np.float32)), att=put(att), idx=put(idx), far=None if far is None else [put(keep), len(keep)], want=p['want'], loose=p['loose'], prune=p['prune'], lock=p['lock'], face=p['name'] in ('head', 'skin')))
json.dump(jobs, open(WORK + '/jobs.json', 'w')); open(WORK + '/jobs.bin', 'wb').write(b''.join(blob))
told = json.loads(subprocess.run(['node', HERE + '/thin.mjs', MESHOPT, WORK + '/jobs.json', WORK + '/jobs.bin', WORK + '/lods.bin'], check=True, capture_output=True, text=True).stdout)
L = np.fromfile(WORK + '/lods.bin', np.uint32); at = 0
for p, t in zip(parts, told):
    p['lod'] = []
    for n in t: p['lod'].append(L[at:at + n].reshape(-1, 3)); at += n

# ---- a parting is not a gap -----------------------------------------------------------
for p in parts:
    if not p['loose']: continue
    o = p['o']; V = o['V']; tri = p['lod'][0]; _, at_ = np.unique(np.round(V * 1e5).astype(np.int64), axis=0, return_inverse=True); at_ = at_.reshape(-1)
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]); mid = np.tile(V[tri].mean(1), (3, 1))
    def count(k): _, i, n = np.unique(np.sort(k, 1), axis=0, return_inverse=True, return_counts=True); return n[i.reshape(-1)] # in how many triangles each edge is
    seam = (count(e) == 1) & (count(at_[e]) > 1); a, b = V[e[seam, 0]], V[e[seam, 1]]; along = b - a; along /= np.maximum(1e-9, np.linalg.norm(along, axis=1, keepdims=True)); out = (a + b) / 2 - mid[seam]; out -= along * (out * along).sum(1, keepdims=True); out /= np.maximum(1e-9, np.linalg.norm(out, axis=1, keepdims=True))
    push = np.zeros_like(V); np.add.at(push, e[seam, 0], out); np.add.at(push, e[seam, 1], out); l = np.linalg.norm(push, axis=1, keepdims=True); o['V'] = V + push / np.maximum(l, 1e-9) * (l > .3) * .004 # the picture on it is gone just before its edge, so the two halves go over one another

# ---- written out ---------------------------------------------------------------------
REACH = 1.2
def planes(a, order):
    """differences, and all the low bytes before all the high ones: what gzip likes"""
    a = np.asarray(a); d = np.diff(a.astype(np.int64), axis=0, prepend=np.zeros((1,) + a.shape[1:], np.int64))
    if a.dtype in (np.int16, np.uint16):
        d = d.astype(np.int64) & 0xffff; z = d.astype(np.uint16); s = z.astype(np.int16).astype(np.int32); z = ((s << 1) ^ (s >> 15)).astype(np.uint16); z = z.reshape(len(a), -1).T; return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()
    return (d & 255).astype(np.uint8).reshape(len(a), -1).T.tobytes()
head, body = [], b''
for s in folk:
    V, N, T, Wt, B, G, ids, n = [], [], [], [], [], [], [[], [], []], 0
    for p in s.parts:
        o = p['o']; use = []; seen = set()
        for l in p['lod']:
            for i in l.reshape(-1):
                if i not in seen: seen.add(int(i)); use.append(int(i))
        if not use: continue
        use = np.array(use); re = np.full(len(o['V']), -1); re[use] = np.arange(len(use)) + n
        for k, l in enumerate(p['lod']): ids[k].append(re[l].reshape(-1))
        w = o['W'][use]; b = np.argsort(-w, 1, kind='stable')[:, :4]; v = np.take_along_axis(w, b, 1); v = v / np.maximum(v.sum(1, keepdims=True), 1e-9); q = np.floor(v * 255 + 0.5).astype(int); q[:, 0] += 255 - q.sum(1); b = np.where(q > 0, b, 0)
        V.append(o['V'][use]); N.append(o['N'][use]); T.append(o['T'][use]); B.append(b); Wt.append(q); G.append(np.concatenate([np.tile([p['tint'] + (16 if p['sheet'] == 'cloth' else 0), p['wear']], (len(use), 1)), o['H'][use]], 1)); n += len(use)
    V, N, T, B, Wt, G = map(np.concatenate, (V, N, T, B, Wt, G)); foot = V[:, 1][(G[:, 1] == 0)].min(); V = V - [0, foot, 0]; J = s.J / 10 - [0, foot, 0]
    tall = float((s.R[:13380, 1].max()) / 10 - foot); pos = np.round((V - [0, .9, 0]) / REACH * 32767).astype(np.int16); assert np.abs((V - [0, .9, 0])).max() < REACH, np.abs((V - [0, .9, 0])).max()
    nor = np.round(N * 127).astype(np.int8); uv = np.round(np.clip(T, 0, 1) * 65535).astype(np.uint16); idx = np.concatenate([np.concatenate(i) if i else np.zeros(0, int) for i in ids]).astype(np.uint16); counts = [int(sum(len(x) for x in i)) for i in ids]; assert n < 65536
    blobs = [planes(pos, 0), planes(nor.astype(np.uint8), 0), planes(uv, 0), planes(B.astype(np.uint8), 0), planes(Wt.astype(np.uint8), 0), planes(G.astype(np.uint8), 0), planes(idx[:, None], 0)]
    head.append(dict(name=s.s['name'], n=n, lods=counts, at=len(body), tall=round(tall, 4), joints=[[round(float(c), 4) for c in j] for j in J], has=sorted({int(g) for g in G[:, 1]}))); body += b''.join(blobs)
    print(s.s['name'], n, 'points', [c // 3 for c in counts], 'triangles', round(tall, 2), 'm', flush=True)
# Hers and his by themselves: she is what is wanted first, and is not to wait for a town.
ends = [h['at'] for h in head[1:]] + [len(body)]
def put(name, some):
    folk, bits = [], b''
    for h, end in zip(head, ends):
        if some(h['name']): folk.append(dict(h, at=len(bits))); bits += body[h['at']:end]
    j = json.dumps(dict(reach=REACH, middle=.9, bones=MINE, parents=[-1, 0, 1, 2, 3, 4, 2, 2, 6, 7, 8, 9, 10, 11, 0, 0, 14, 15, 16, 17], folk=folk), separators=(',', ':')).encode(); raw = struct.pack('<I', len(j)) + j + bits
    z = gzip.compress(raw, 9, mtime=0); open(OUT + '/' + name, 'wb').write(z); print(name, len(raw), '->', len(z))
FARMERS = ('her', 'him')
put('hers.bin', lambda n: n in FARMERS); put('theirs.bin', lambda n: n not in FARMERS)
skinI, clothI = Image.open(WORK + '/skin.png'), Image.open(WORK + '/cloth.png')
skinI.save(OUT + '/skin.webp', quality=74, alpha_quality=70, method=6, exact=True); clothI.save(OUT + '/cloth.webp', quality=72, method=6)
print({f: os.path.getsize(OUT + '/' + f) for f in os.listdir(OUT)})
