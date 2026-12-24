"""pose.py - stand somebody up straight with their arms at their sides, and say
how each point of them goes with the twenty bones the game bends."""
import numpy as np

MINE = ['hips', 'waist', 'chest', 'neck', 'head', 'jaw', 'clavL', 'clavR', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR']
PARENT = [-1, 0, 1, 2, 3, 4, 2, 2, 6, 7, 8, 9, 10, 11, 0, 0, 14, 15, 16, 17]

def unit(v): return v / np.linalg.norm(v)
def about(axis, a):
    x, y, z = unit(np.asarray(axis, float)); c, s = np.cos(a), np.sin(a); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])
def frame(d, s):
    d = unit(d); s = unit(s - d * (s @ d)); return np.stack([d, s, np.cross(d, s)], 1)
def onto(d0, s0, d1, s1): return frame(d1, s1) @ frame(d0, s0).T
def between(a, b):
    a, b = unit(a), unit(b); v = np.cross(a, b); s = np.linalg.norm(v)
    return np.eye(3) if s < 1e-8 else about(v, np.arctan2(s, a @ b))
def part_of(R, t):
    """t of the way from no turn to R"""
    a = np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1))
    if a < 1e-6: return np.eye(3)
    return about([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]], a * t)

class Rest:
    def __init__(self, kit, P):
        self.kit = kit; bones = kit.meta['bones']; self.par = {b['name']: b['parent'] for b in bones}
        J = lambda b, e='head': P[kit.meta['joints'][f'{b}____{e}']].mean(0)
        self.J = J; R = {}
        want = {}  # the whole turn a bone has had, in the end
        for S, s in (('L', 1), ('R', -1)):
            b = lambda n: f'{n}.{S}'
            up = J(b('lowerarm01')) - J(b('upperarm01')); fo = J(b('wrist')) - J(b('lowerarm01')); ha = J(b('finger3-1')) - J(b('wrist'))
            A = onto(up, fo, np.array([0.09 * s, -1, -0.02]), np.array([-0.12 * s, 0, 1.0]))
            want[b('clavicle')] = about([0, 0, 1], -0.07 * s)
            want[b('shoulder01')] = part_of(A, 0.38); want[b('upperarm01')] = part_of(A, 0.93); want[b('upperarm02')] = A
            F = between(A @ fo, np.array([0.05 * s, -1, 0.03])) @ A
            across = J(b('finger2-1')) - J(b('finger5-1'))
            H = onto(ha, across, np.array([-0.01 * s, -1, 0.10]), np.array([-0.30 * s, 0, 1.0]))
            want[b('lowerarm01')] = F; want[b('lowerarm02')] = part_of(H @ F.T, 0.45) @ F; want[b('wrist')] = H
            # fingers: a hand at rest is half shut, and the little finger more than the first
            palm = np.cross(ha, across) * s
            if palm @ (P[kit.meta['joints'][b('finger1-3') + '____tail']].mean(0) - J(b('wrist'))) < 0: palm = -palm
            for f in range(2, 6):
                d = J(b(f'finger{f}-3')) - J(b(f'finger{f}-1')); ax = np.cross(d, palm); tot = 0
                for k, a in ((1, 16 + 4 * (f - 2)), (2, 30 + 3 * (f - 2)), (3, 18)):
                    tot += a; want[b(f'finger{f}-{k}')] = H @ about(ax, np.radians(tot))
            d = J(b('finger1-3')) - J(b('finger1-1')); ax = np.cross(d, palm + 0.5 * unit(-across) * np.linalg.norm(palm))
            for k, a in ((1, 6), (2, 16), (3, 30)): want[b(f'finger1-{k}')] = H @ about(ax, np.radians(a))
            th = J(b('lowerleg01')) - J(b('upperleg01')); sh = J(b('foot')) - J(b('lowerleg01'))
            T = between(th, np.array([-0.055 * s, -1, 0.0])); want[b('upperleg01')] = part_of(T, 0.8); want[b('upperleg02')] = T
            want[b('lowerleg01')] = between(T @ sh, np.array([-0.02 * s, -1, -0.03])) @ T
            want[b('foot')] = about([0, 1, 0], 0.05 * s)
        self.M = {}; done = {}
        order = []
        def visit(n):
            if n in done: return
            if self.par[n]: visit(self.par[n])
            done[n] = 1; order.append(n)
        for n in self.par: visit(n)
        W = {}
        for n in order:
            p = self.par[n]; Wp = W[p] if p else np.eye(3); Mp = self.M[p] if p else np.eye(4)
            W[n] = want.get(n, Wp); h = J(n); t = Mp[:3, :3] @ h + Mp[:3, 3]
            M = np.eye(4); M[:3, :3] = W[n]; M[:3, 3] = t - W[n] @ h; self.M[n] = M
        self.stack = np.stack([self.M[n] for n in kit.bones])
    def points(self, V, W):
        W = W / np.maximum(W.sum(1, keepdims=True), 1e-9); M = np.tensordot(W, self.stack, 1)
        return np.einsum('nij,nj->ni', M[:, :3, :3], V) + M[:, :3, 3]
    def joint(self, b, end='head'):
        """where a joint has got to"""
        p = b if end == 'tail' else (self.par[b] or b); M = self.M[p]; h = self.J(b, end); return M[:3, :3] @ h + M[:3, 3]
    def joints(self):
        j = self.joint; out = {'waist': j('spine04'), 'chest': j('spine02'), 'neck': j('neck01'), 'head': j('head'), 'jaw': j('jaw')}
        for S in 'LR':
            for a, b in (('clav', 'clavicle'), ('arm', 'upperarm01'), ('fore', 'lowerarm01'), ('hand', 'wrist'), ('thigh', 'upperleg01'), ('shin', 'lowerleg01'), ('foot', 'foot')): out[a + S] = j(f'{b}.{S}')
        out['hips'] = (out['thighL'] + out['thighR']) / 2
        return np.array([out[n] for n in MINE])

def mapping(bones, parent):
    """how much of each of the 163 is which of the 20"""
    C = np.zeros((len(bones), len(MINE)), np.float32); at = {n: i for i, n in enumerate(MINE)}
    def under(b, top):
        while b:
            if b == top: return True
            b = parent[b]
        return False
    for i, b in enumerate(bones):
        S = b[-1] if b[-2:] in ('.L', '.R') else ''
        def put(**k):
            for n, v in k.items(): C[i, at[n + (S if n not in at else '')]] = v
        if b == 'root' or b.startswith('pelvis'): put(hips=1)
        elif b == 'spine05': put(hips=.55, waist=.45)
        elif b == 'spine04': put(waist=1)
        elif b == 'spine03': put(waist=.5, chest=.5)
        elif b in ('spine02', 'spine01') or b.startswith('breast'): put(chest=1)
        elif b == 'neck01': put(chest=.25, neck=.75)
        elif b == 'neck02': put(neck=1)
        elif b == 'neck03': put(neck=.6, head=.4)
        elif under(b, 'jaw'): put(jaw=1)
        elif under(b, 'head'): put(head=1)
        elif b.startswith('clavicle'): put(clav=1)
        elif b.startswith('shoulder'): put(clav=.55, arm=.45)
        elif b.startswith('upperarm'): put(arm=1)
        elif b.startswith('lowerarm01'): put(fore=1)
        elif b.startswith('lowerarm02'): put(fore=1)
        elif under(b, 'wrist.' + S): put(hand=1)
        elif b.startswith('upperleg'): put(thigh=1)
        elif b.startswith('lowerleg'): put(shin=1)
        elif under(b, 'foot.' + S): put(foot=1)
        else: raise SystemExit('whose is ' + b)
    return C
