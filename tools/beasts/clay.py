"""clay.py - shapes along a skeleton, melted together, and the one skin over them.

A loft is a tube along a curve whose section is an ellipse, wider here and
deeper there. How far a point is from one is only nearly right, which is near
enough: what is wanted is where that is nought. An animal is a list of them,
each melted into what came before it by so much, and each saying which bones it
goes with and which way the hair on it lies."""
import numpy as np
F = np.float32

def spline(C, m):
    """Through every row of C, m steps to a span."""
    C = np.asarray(C, float); n = len(C)
    if n < 3 or m == 1: 
        t = np.linspace(0, n - 1, (n - 1) * max(m, 1) + 1); i = np.minimum(t.astype(int), n - 2); f = (t - i)[:, None]
        return C[i] * (1 - f) + C[i + 1] * f, t
    P = np.vstack([2 * C[0] - C[1], C, 2 * C[-1] - C[-2]]); t = np.linspace(0, n - 1, (n - 1) * m + 1); i = np.minimum(t.astype(int), n - 2); f = (t - i)[:, None]
    a, b, c, d = P[i], P[i + 1], P[i + 2], P[i + 3]
    # Kept from overshooting between two that are alike.
    m1 = (c - a) / 2; m2 = (d - b) / 2; s = c - b
    lim = lambda q: np.where(q * s <= 0, 0, np.sign(q) * np.minimum(np.abs(q), 3 * np.abs(s)))
    k1, k2 = np.array(m1), np.array(m2); k1[:, 3:] = lim(m1)[:, 3:]; k2[:, 3:] = lim(m2)[:, 3:]
    f2, f3 = f * f, f * f * f
    return (2 * f3 - 3 * f2 + 1) * b + (f3 - 2 * f2 + f) * k1 + (-2 * f3 + 3 * f2) * c + (f3 - f2) * k2, t

class Loft:
    """rows: x, y, z, half across, half to the front (or up), half to the back (or
    down). bones: one to a row. `side` is which way across is."""
    def __init__(s, rows, bones, k=0.03, side=(1, 0, 0), m=6, flow=1, droop=0.0, cut=False, cap=1.0, keep=None):
        rows = [list(r) + [r[-1]] * (6 - len(r)) for r in rows]
        D, s.t = spline(rows, m); s.A, s.B = D[:-1], D[1:]; s.k, s.cut, s.cap = k, cut, cap
        s.bones = bones if isinstance(bones, (list, tuple)) else [bones] * len(rows)
        T = np.gradient(D[:, :3], axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; s.L = np.linalg.norm(s.B[:, :3] - s.A[:, :3], axis=1) + 1e-9
        # The section turns with the curve, so that one slice of it meets the next.
        W = np.broadcast_to(np.asarray(side, float), T.shape); W = W - T * (W * T).sum(1)[:, None]; W = W / np.linalg.norm(W, axis=1)[:, None]; s.T, s.S, s.U = T, W, np.cross(T, W)
        s.flow, s.droop, s.keep = flow, droop, keep
        r = D[:, 3:].max() + 0.0; s.lo, s.hi = D[:, :3].min(0) - r, D[:, :3].max(0) + r
        s.len = np.r_[0, np.cumsum(s.L)]
    def far(s, P, full=False):
        n = len(P); best = np.full(n, 9e9, F); out = None
        if full: out = np.zeros((n, 7), F)
        for i in range(len(s.L)):
            q = P - s.A[i, :3].astype(F); da = q @ s.T[i].astype(F); db = (P - s.B[i, :3].astype(F)) @ s.T[i + 1].astype(F)
            t = np.where(da <= 0, 0, np.where(db >= 0, 1, da / np.maximum(da - db, 1e-9))).astype(F); r = s.A[i, 3:] + 0.0; e = s.B[i, 3:] - r
            w = F(r[0]) + t * F(e[0]); hu = F(r[1]) + t * F(e[1]); hd = F(r[2]) + t * F(e[2]); q = q - t[:, None] * (s.B[i, :3] - s.A[i, :3]).astype(F)
            u = q @ s.S[i].astype(F) * (1 - t) + q @ s.S[i + 1].astype(F) * t; v = q @ s.U[i].astype(F) * (1 - t) + q @ s.U[i + 1].astype(F) * t
            a = np.where(da <= 0, da, np.where(db >= 0, db, 0)); h = np.where(v > 0, hu, hd); c = np.minimum(w, h) * F(s.cap)
            x, y, z = u / w, v / h, a / c; k0 = np.sqrt(x * x + y * y + z * z); k1 = np.sqrt((x / w) ** 2 + (y / h) ** 2 + (z / c) ** 2) + F(1e-6)
            d = np.maximum(k0 * (k0 - 1) / k1, -np.minimum(w, h))
            near = d < best; best = np.where(near, d, best)
            if full: out[near] = np.c_[np.full(n, s.t[i]) + t * (s.t[i + 1] - s.t[i]), np.broadcast_to(s.T[i], (n, 3)), np.full(n, s.len[i]) + t * s.L[i], np.arctan2(u, v), (w + h) / 2][near]
        return (best, out) if full else best

def ball(c, r, bone, k=0.03, **more):
    """An egg: r is half its size each way; long along z, or `along`."""
    c = np.asarray(c, float); r = [r] * 3 if np.isscalar(r) else r; along = np.asarray(more.pop('along', (0, 0, 1)), float); along /= np.linalg.norm(along); e = max(r[2] - min(r[0], r[1]), 1e-4)
    q = np.array([0.0, 0.5, 1.0]); rows = [[*(c + along * (2 * t - 1) * e * 0.8), *(np.array([r[0], r[1]]) * (0.72 if t != 0.5 else 1))] for t in q]
    return Loft(rows, bone, k, **{'m': 3, **more})

def both(make):
    return [make(1), make(-1)]

def melt(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k * F(1 / 6)

def whole(parts, P, rough=None):
    d = np.full(len(P), 9e9, F)
    for p in parts:
        m = p.k * 1.5 + 0.0
        if p.cut:
            near = np.all((P > p.lo - m) & (P < p.hi + m), axis=1)
            if near.any(): d[near] = -melt(-d[near], p.far(P[near]), F(p.k))
            continue
        # Far from it, how far is no matter, so long as it is far.
        gap = np.maximum(np.maximum(p.lo - P, P - p.hi), 0); g = np.sqrt((gap * gap).sum(1)); near = g < 0.06 + m
        v = (g + 0.02).astype(F); v[near] = p.far(P[near]); d = melt(d, v, F(p.k))
    if rough is not None: d = d + rough(P, d)
    return d

def skin(parts, cell, rough=None, pad=3):
    """Surface nets: one point in every cell the skin goes through."""
    lo = np.min([p.lo for p in parts if not p.cut], 0) - pad * cell - 0.01; hi = np.max([p.hi for p in parts if not p.cut], 0) + pad * cell + 0.01
    B = 6; n = np.ceil((hi - lo) / (cell * B)).astype(int) + 1; G = np.stack(np.meshgrid(*[np.arange(v) for v in n], indexing='ij'), -1).reshape(-1, 3)
    C = (lo + (G + 0.5) * cell * B).astype(F); d = whole(parts, C, None); keep = np.abs(d) < cell * B * 1.6 + 0.012
    N = n * B; V = np.full(N + 1, 9e9, F); inside = d < 0
    for b in G[inside & ~keep]: V[tuple(slice(v * B, v * B + B + 1) for v in b)] = -9e9
    o = np.stack(np.meshgrid(*[np.arange(B + 1)] * 3, indexing='ij'), -1).reshape(-1, 3); K = G[keep]
    for i in range(0, len(K), 1500):
        I = (K[i:i + 1500, None] * B + o[None]).reshape(-1, 3); V[tuple(I.T)] = whole(parts, (lo + I * cell).astype(F), rough)
    s = V < 0; c8 = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]
    cut = lambda q: s[q[0]:s.shape[0] - 1 + q[0], q[1]:s.shape[1] - 1 + q[1], q[2]:s.shape[2] - 1 + q[2]]
    tot = sum(cut(q).astype(np.int8) for q in c8); I = np.argwhere((tot > 0) & (tot < 8)); at = -np.ones(tot.shape, np.int32); at[tuple(I.T)] = np.arange(len(I))
    val = np.stack([V[I[:, 0] + a, I[:, 1] + b, I[:, 2] + c] for a, b, c in c8], 1); acc = np.zeros((len(I), 3)); cnt = np.zeros(len(I))
    for i, p in enumerate(c8):
        for j, q in enumerate(c8):
            if j <= i or sum(abs(x - y) for x, y in zip(p, q)) != 1: continue
            x = (val[:, i] < 0) != (val[:, j] < 0); t = val[x, i] / (val[x, i] - val[x, j]); t = np.clip(np.nan_to_num(t, nan=0.5), 0, 1); acc[x] += np.array(p) + t[:, None] * (np.array(q) - np.array(p)); cnt[x] += 1
    pos = lo + (I + acc / cnt[:, None]) * cell; tri = []
    for ax in range(3):
        e = np.zeros(3, int); e[ax] = 1; u, w = np.eye(3, dtype=int)[(ax + 1) % 3], np.eye(3, dtype=int)[(ax + 2) % 3]
        a = s[1:-1, 1:-1, 1:-1]; b = s[1 + e[0]:s.shape[0] - 1 + e[0], 1 + e[1]:s.shape[1] - 1 + e[1], 1 + e[2]:s.shape[2] - 1 + e[2]]
        for way in (0, 1):
            E = np.argwhere(a & ~b if way else ~a & b) + 1; q = [at[tuple((E - o1).T)] for o1 in (0 * e, u, u + w, w)]
            Q = np.stack(q if way else q[::-1], 1); tri += [Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]
    return pos.astype(F), np.concatenate(tri).astype(np.uint32)

def seat(parts, at, way, proud):
    """From `at`, out (or in) along `way`, to where it stands `proud` of the skin."""
    way = np.asarray(way, float); way /= np.linalg.norm(way); t = np.linspace(-.04, .05, 400); P = (np.asarray(at) + t[:, None] * way).astype(F); d = whole(parts, P)
    i = np.argmax(d > proud) if (d > proud).any() else 200; return tuple(np.asarray(at) + t[i] * way)

def slope(parts, P, e, rough=None):
    g = np.stack([whole(parts, (P + v).astype(F), rough) - whole(parts, (P - v).astype(F), rough) for v in np.eye(3, dtype=F) * e], 1); return g / (np.linalg.norm(g, axis=1)[:, None] + 1e-9)

def shut_in(parts, P, N, size, more=()):
    """How much of the sky a place on it does not see, for the animal being in the way."""
    dark = np.zeros(len(P)); parts = list(parts) + list(more)
    for h, w in ((0.02, .30), (0.05, .28), (0.11, .24), (0.22, .18)):
        h *= size; d = whole(parts, (P + N * h).astype(F)); dark += w * np.clip((h - d) / h, 0, 1)
    return np.clip(1 - 1.15 * dark, 0, 1)

def belongs(parts, P, nb, soft):
    """Which bones each place goes with and how much, which way its hair lies, and
    how far along and round it is on whatever it is nearest to."""
    solid = [p for p in parts if not p.cut]; D = np.full((len(P), len(solid)), 9e9, F); got = []
    for i, p in enumerate(solid):
        gap = np.maximum(np.maximum(p.lo - P, P - p.hi), 0); near = np.sqrt((gap * gap).sum(1)) < 0.05 + 3 * soft; o = np.zeros((len(P), 7), F)
        if near.any(): D[near, i], o[near] = p.far(P[near], True)
        got.append(o)
    best = D.min(1, keepdims=True); w = np.exp(-((D - best) / soft) ** 2); w /= w.sum(1, keepdims=True); B = np.zeros((len(P), nb)); Fl = np.zeros((len(P), 3)); along = np.zeros((len(P), 3)); first = D.argmin(1)
    for i, p in enumerate(solid):
        t = got[i][:, 0]; a = np.minimum(t.astype(int), len(p.bones) - 1); b = np.minimum(a + 1, len(p.bones) - 1); f = np.clip(t - a, 0, 1); f = f * f * (3 - 2 * f); bn = np.array(p.bones)
        np.add.at(B, (np.arange(len(P)), bn[a]), w[:, i] * (1 - f)); np.add.at(B, (np.arange(len(P)), bn[b]), w[:, i] * f)
        fl = got[i][:, 1:4] * p.flow; fl[:, 1] -= p.droop; Fl += w[:, i:i + 1] * fl; q = first == i; along[q] = got[i][q][:, 4:7]
        if p.flow < 0: along[q, 0] = p.len[-1] - along[q, 0]   # from where its hair starts
    return B, Fl, along, first

def eased(V, tri, many, *vals, by=0.5):
    """Each place made more like its neighbours, so many times over."""
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); n = np.bincount(e[:, 0], minlength=V)[:, None] + 1e-9; out = []
    for v in vals:
        v = np.asarray(v, float); v = v[:, None] if v.ndim == 1 else v
        for _ in range(many): v = v * (1 - by) + by * np.stack([np.bincount(e[:, 0], v[e[:, 1], c], V) for c in range(v.shape[1])], 1) / n
        out.append(v)
    return out
