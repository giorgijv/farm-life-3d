"""What anything on four legs has: its bones, in this order."""
HIPS, BACK, CHEST, NECK, NAPE, HEAD, JAW = range(7)
LEG = lambda q, j: 7 + q * 4 + j   # fore left, fore right, hind left, hind right; and which part of it
TAIL = lambda j: 23 + j
EAR = lambda s: 26 if s > 0 else 27
NB = 28
def set_out(spine, fore, hind, tail, ear):
    """Where they are: seven down the middle; the four of a left leg, before and
    behind; three of the tail; and the left ear."""
    j = [None] * NB; j[:7] = [tuple(p) for p in spine]
    for k in range(4):
        for s, q in ((1, 0), (-1, 1)): j[LEG(q, k)] = (s * fore[k][0], *fore[k][1:])
        for s, q in ((1, 2), (-1, 3)): j[LEG(q, k)] = (s * hind[k][0], *hind[k][1:])
    for k in range(3): j[TAIL(k)] = tuple(tail[k])
    for s in (1, -1): j[EAR(s)] = (s * ear[0], *ear[1:])
    return j
def barrel(rows, bones, mid=.5, **more):
    """A trunk, from a side view of it: how far back, its top, its bottom, half its breadth."""
    from clay import Loft
    c = lambda t, b: b + (t - b) * mid
    return Loft([(0, c(t, b), z, w, t - c(t, b), c(t, b) - b) for z, t, b, w in rows], bones, **{'flow': -1, 'droop': .4, 'm': 12, **more})
def legs(rows, bones, pair, k):
    """Both of a pair: the rows are of the left one."""
    from clay import Loft
    return [Loft([(s * r[0], *r[1:]) for r in rows], [b if b < 7 else LEG(q, b - 7) for b in bones], k) for s, q in ((1, pair), (-1, pair + 1))]
