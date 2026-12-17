import math
pi = math.pi
M = None

def register(mod):
    global M
    M = mod
    mod.CLIPS.update({
        'idle': (mod.c_idle, 48, True), 'fly': (c_fly, 24, True), 'wave': (c_wave, 36, False),
        'point': (c_point, 24, False), 'draw': (c_draw, 48, True), 'cheer': (c_cheer, 36, False),
        'think': (c_think, 48, True), 'oops': (c_oops, 24, False),
        'carry': (c_carry, 24, True), 'place': (c_place, 36, False), 'explain': (c_explain, 48, True), 'hint': (c_hint, 36, False),
        'draw_line': (c_draw_line, 36, False), 'draw_circle': (c_draw_circle, 48, False), 'draw_scribble': (c_draw_scribble, 48, True),
        'grabbed': (c_grabbed, 48, True), 'land': (c_land, 36, False), 'poke': (c_poke, 24, False), 'poke2': (c_poke2, 36, False)})

def setv(d, **kw):
    for k, v in kw.items(): d[k] = M.V(*v) if isinstance(v, (tuple, list)) else v

def c_wave(f, N=36):
    V = M.V; A = M.base_pose(); B = M.base_pose()
    setv(B['R'], t=(-0.65, -0.16, 1.05), pole=(-0.5, 0.5, -0.8), hrot=(0, 0, 0))
    B['fk']['body']['rot'] += V(0, 3, 0); B['fk']['head']['rot'] += V(-3, -7, -8)
    w = M.keys(f, [(0, 0), (3, -0.10), (10, 1, 'back'), (27, 1), (36, 0)])
    P = M.hover(M.lerp(A, B, w), 2 * pi * f / N)
    env = float(M.ss(9, 12, f) * (1 - M.ss(25, 29, f)))
    P['R']['t'][0] += 0.05 * env * math.sin(2 * pi * (f - 10) / 7.5)
    P['R']['hrot'][2] += 24 * env * math.sin(2 * pi * (f - 11.3) / 7.5)
    return P, ('open' if 6 <= f <= 30 else 'grin')

def point_pose():
    V = M.V; B = M.base_pose()
    setv(B['L'], t=(0.55, -0.2, 0.62), pole=(0.3, 0.8, 0.5), aim=(0.74, -0.30, -0.60), tipw=(0.74, -0.16, 0.55), tipk=1.0)
    setv(B['R'], t=(-0.33, -0.10, 0.60), pole=(-0.8, 0.6, 0.2))
    B['fk']['body']['rot'] += V(0, 5, 2); B['fk']['head']['rot'] += V(4, 5, 0)
    B['glow'] = 1.2
    return B

def c_point(f, N=24):
    A = M.base_pose(); B = point_pose()
    w = M.keys(f, [(0, 0), (4, -0.14), (12, 1, 'back'), (24, 1)])
    P = M.lerp(A, B, w); P['L']['tipk'] = max(0.0, min(1.0, w)) if f < 12 else w
    amp = 1 - 0.6 * float(M.ss(4, 14, f))
    P = M.hover(P, 2 * pi * f / 48, amp)
    return P, 'grin'

def c_draw(f, N=48):
    P = point_pose(); ph = 2 * pi * f / N
    P['L']['tipw'] = M.V(0.69 + 0.06 * math.sin(ph), -0.16, 0.56 + 0.032 * math.sin(4 * ph) + 0.01 * math.sin(ph))
    P['fk']['head']['rot'][2] += 3 * math.sin(ph - 0.3); P['fk']['head']['rot'][0] += 1.5 * math.sin(4 * ph - 0.5)
    P['glow'] = 1.3 + 0.35 * math.sin(4 * ph)
    P['blink'] = M.blink_at(f, 36)
    P = M.hover(P, ph, 0.45)
    return P, 'grin'

def c_think(f, N=48):
    V = M.V; P = M.base_pose(); ph = 2 * pi * f / N
    setv(P['R'], t=(-0.11, -0.28, 0.90), pole=(-0.6, 0.1, -0.8), hrot=(0, 0, 0))
    setv(P['L'], t=(0.34, -0.20, 0.62), pole=(0.6, 0.7, -0.2), aim=(0.15, -0.55, 0.82))
    P['fk']['head']['rot'] += V(-11, 7, -5); P['fk']['body']['rot'] += V(-2, -2, 0)
    P['fk']['head']['rot'] += V(0, 2 * math.sin(ph), 3 * math.sin(ph - 0.8))
    P['R']['hrot'][0] += 7 * max(0.0, math.sin(2 * ph)) ** 2
    P['blink'] = M.blink_at(f, 20)
    P['flame'] = 0.6
    return M.hover(P, ph, 0.8), 'hmm'

def c_oops(f, N=24):
    V = M.V; A = M.base_pose(); B = M.base_pose()
    setv(B['R'], t=(-0.58, -0.2, 0.82), pole=(-0.2, 0.6, -0.8), sh=(0, 0, 0.04), hrot=(0, 0, 0))
    setv(B['L'], t=(0.58, -0.2, 0.82), pole=(0.2, 0.6, -0.8), sh=(0, 0, 0.04), aim=(0.75, -0.35, 0.56))
    B['fk']['head']['rot'] += V(-2, 12, 0); B['fk']['body']['loc'] += V(0, 0, -0.012)
    w = M.keys(f, [(0, 0), (3, -0.15), (9, 1, 'back'), (17, 1), (24, 0)])
    P = M.lerp(A, B, w)
    P['fk']['head']['rot'][1] += 2.0 * math.sin(2 * pi * (f - 9) / 8) * float(M.ss(9, 11, f) * (1 - M.ss(15, 18, f)))
    P['blink'] = min(P['blink'], M.blink_at(f, 6))
    return M.hover(P, 2 * pi * f / N, 0.6), ('oops' if 4 <= f <= 20 else 'grin')

def c_cheer(f, N=36):
    V = M.V; A = M.base_pose(); B = M.base_pose()
    setv(B['L'], t=(0.55, -0.10, 1.10), pole=(0.5, 0.5, -0.8), aim=(0.35, -0.25, 0.9))
    setv(B['R'], t=(-0.55, -0.10, 1.10), pole=(-0.5, 0.5, -0.8))
    B['fk']['head']['rot'] += V(-9, 0, 0)
    for s in 'LR':
        B['fk']['thigh.' + s]['rot'] += V(-38, 0, 0); B['fk']['shin.' + s]['rot'] += V(55, 0, 0)
    u = M.keys(f, [(0, 0), (5, -0.22), (11, 1, 'back'), (24, 1), (32, 0), (36, 0)])
    P = M.lerp(A, B, u)
    P['fk']['root']['loc'][2] += M.keys(f, [(0, 0), (6, -0.07), (15, 0.13, 'out'), (26, -0.035, 'in'), (31, 0.008), (36, 0)])
    sy = M.keys(f, [(0, 1), (6, 0.94), (9, 1.05), (14, 1.0), (25, 1.0), (27, 0.96), (31, 1.01), (36, 1)])
    P['fk']['root']['scale'] = V(1 / math.sqrt(sy), sy, 1 / math.sqrt(sy))
    P['fk']['root']['rot'][2] += 360 * M.keys(f, [(8, 0), (25, 1)])
    P['fk']['hood']['rot'][0] += 14 * math.sin(pi * float(M.ss(8, 26, f)))
    P['flame'] = 0.75 + 0.9 * math.sin(pi * float(M.ss(5, 16, f)))
    return P, ('open' if 7 <= f <= 30 else 'grin')

def c_fly(f, N=24):
    V = M.V; P = M.base_pose(); ph = 2 * pi * f / N; s = math.sin
    P['fk']['root']['rot'] = V(0, 0, 22); P['fk']['root']['loc'] = V(-0.02, 0.0, -0.04 + 0.02 * s(ph))
    P['fk']['body']['rot'] = V(40 + 2 * s(ph - 0.6), 0, 0)
    P['fk']['head']['rot'] = V(-30 + 2 * s(ph - 1.2), 0, -4)
    P['fk']['hood']['rot'] = V(16 + 7 * s(2 * ph - 1.0), 0, 0)
    for i, sd in enumerate('LR'):
        P['fk']['str.%s.1' % sd]['rot'] = V(-22 + 7 * s(2 * ph - 0.6 - i), 4 * s(2 * ph - i), 0)
        P['fk']['str.%s.2' % sd]['rot'] = V(14 + 12 * s(2 * ph - 1.6 - i), 6 * s(2 * ph - 1 - i), 0)
        P['fk']['thigh.' + sd]['rot'] = V(22 + 7 * s(ph - 1.0 - 3.14 * i), 0, 0)
        P['fk']['shin.' + sd]['rot'] = V(16 + 8 * s(ph - 1.7 - 3.14 * i), 0, 0)
        P['fk']['foot.' + sd]['rot'] = V(38, 0, 0)
    setv(P['L'], t=(0.37, -0.36 + 0.01 * s(ph - 1), 1.10), pole=(0.6, 0.6, -0.5), aim=(0.1, -0.75, 0.65))
    setv(P['R'], t=(-0.37, 0.14, 0.50 + 0.012 * s(ph - 1.5)), pole=(-0.8, 0.5, 0.3))
    P['flame'] = 1.55; P['flamew'] = 1.1; P['glow'] = 0.9
    return P, 'open'


def c_carry(f, N=24):
    P, _ = c_fly(f); ph = 2 * pi * f / N
    setv(P['L'], t=(0.30, -0.40, 1.10), pole=(0.6, 0.6, -0.5), aim=(-0.3, -0.6, 0.74))
    setv(P['R'], t=(-0.26, -0.44 + 0.01 * math.sin(ph - 1), 1.06), pole=(-0.6, 0.6, -0.5))
    return P, 'open', {'tool': 'chip', 'aimw': 1}

REL = 20
def c_place(f, N=36):
    V = M.V; A = M.base_pose(); B = M.base_pose(); C = M.base_pose()
    setv(A['L'], t=(0.30, -0.36, 0.86), pole=(0.6, 0.6, -0.5), aim=(-0.3, -0.75, 0.6))
    setv(A['R'], t=(-0.22, -0.38, 0.80), pole=(-0.6, 0.6, -0.4))
    setv(B['L'], t=(0.45, -0.25, 0.60), pole=(0.4, 0.8, 0.3), aim=(-0.1, -0.5, 0.86), tipw=(0.58, -0.25, 0.47), tipk=1.0)
    setv(B['R'], t=(-0.36, -0.12, 0.62), pole=(-0.7, 0.6, 0.1))
    B['fk']['body']['rot'] += V(4, 6, 3); B['fk']['head']['rot'] += V(6, 5, 2)
    setv(C['L'], t=(0.42, -0.14, 0.62), pole=(0.5, 0.8, -0.2), aim=(0.5, -0.6, 0.6))
    if f <= REL:
        w = M.keys(f, [(0, 0), (4, -0.1), (16, 1), (REL, 1)]); P = M.lerp(A, B, w); P['L']['tipk'] = max(0.0, min(1.0, w))
    else:
        w = M.keys(f, [(REL, 0), (23, -0.06), (33, 1), (36, 1)]); P = M.lerp(B, C, w); P['L']['tipk'] = max(0.0, 1 - w * 3)
    P = M.hover(P, 2 * pi * f / N, 0.5)
    return P, ('open' if 14 <= f <= 28 else 'grin'), {'tool': 'chip' if f <= REL else 'open', 'aimw': 1}

TALK = ['open', 'grin', 'hmm', 'open', 'oops', 'grin', 'open', 'hmm', 'grin', 'open', 'oops', 'open', 'grin', 'hmm', 'open', 'grin']
def c_explain(f, N=48):
    V = M.V; P = M.base_pose(); ph = 2 * pi * f / N; s = math.sin; c = math.cos
    P['fk']['root']['rot'] = V(0, 0, -22)
    setv(P['R'], t=(-0.50 + 0.05 * c(2 * ph), -0.26, 0.82 + 0.06 * s(2 * ph)), pole=(-0.3, 0.5, -0.8), hrot=(0, 0, 12 * s(2 * ph - 0.8)))
    P['fk']['head']['rot'] += V(3 * s(2 * ph - 0.4), 3 * s(ph), 4 * s(ph - 0.6))
    P['fk']['body']['rot'] += V(0, 2 * s(ph - 0.3), 0)
    P['L']['t'] += V(0, 0, 0.02 * s(2 * ph - 1.5))
    P['blink'] = M.blink_at(f, 26)
    return M.hover(P, ph, 0.8), TALK[(f // 3) % 16]

def c_hint(f, N=36):
    V = M.V; A = M.base_pose(); B = M.base_pose()
    A['L']['aim'] = V(0.3, -0.5, 0.8)
    setv(B['L'], t=(0.52, -0.2, 0.64), pole=(0.3, 0.8, 0.5), aim=(0.72, -0.28, -0.63), tipw=(0.70, -0.22, 0.52), tipk=1.0)
    setv(B['R'], t=(-0.33, -0.10, 0.60), pole=(-0.8, 0.6, 0.2))
    B['fk']['body']['rot'] += V(6, 8, 3); B['fk']['head']['rot'] += V(5, 7, 2)
    w = M.keys(f, [(0, 0), (4, -0.12), (12, 1, 'back'), (36, 1)])
    P = M.lerp(A, B, w); P['L']['tipk'] = max(0.0, min(1.0, w))
    P = M.hover(P, 2 * pi * f / 48, 0.5)
    bs = M.keys(f, [(8, 0), (13, 1.3, 'out'), (16, 1.0), (36, 1.0)]) * (1 + 0.05 * math.sin(2 * pi * f / 12))
    return P, ('open' if 10 <= f <= 22 else 'grin'), {'tool': 'finger', 'bang': bs}


# ---- long-arm drawing: body shifted left, tip moves on a camera-facing plane right of the body
CR = (0.914, -0.407, 0.0)   # camera right
DX = -0.45                  # body shift along camera right
def plane(sx, sz): return M.V(CR[0] * sx, -0.2 + CR[1] * sx, sz)
def draw_pose(sx, sz, f, N, k=1.0):
    V = M.V; P = M.base_pose()
    P['fk']['root']['loc'] = V(CR[0] * DX, CR[1] * DX, 0)
    tip = plane(sx, sz); sh = V(CR[0] * DX + 0.255, CR[1] * DX, 0.9); d = tip - sh
    setv(P['L'], t=(0.55, -0.2, 0.75), pole=(0.2, 0.8, -0.6), st=2.1, tipk=k)
    P['L']['tipw'] = tip; P['L']['aim'] = d / (d @ d) ** 0.5 + V(0.1, 0.25, -0.1)
    setv(P['R'], t=(-0.33, -0.10, 0.60), pole=(-0.8, 0.6, 0.2))
    P['fk']['body']['rot'] += V(0, 3 + 4 * (sx - 0.4), 2); P['fk']['head']['rot'] += V(6 - 12 * (sz - 0.9), 4, 2 + 6 * (sx - 0.4))
    P['glow'] = 1.4
    return M.hover(P, 2 * pi * f / N, 0.35)
def c_draw_line(f, N=36):
    u = M.keys(f, [(0, -0.15), (8, 0.0), (24, 1.0, 'ss'), (30, 1.08), (36, 1.08)])
    lift = 0.06 * (1 - float(M.ss(5, 8, f))) + 0.07 * float(M.ss(24, 30, f))
    return draw_pose(0.08 + 0.66 * u, 0.80 + lift, f, N), 'grin', {'aimw': 1}
def c_draw_circle(f, N=48):
    a = 2 * pi * M.keys(f, [(8, 0.0), (40, 1.0)]) + pi
    r = 0.27 + 0.05 * (1 - float(M.ss(4, 8, f))) + 0.05 * float(M.ss(40, 46, f))
    return draw_pose(0.42 + r * math.cos(a), 0.95 + r * math.sin(a), f, N), 'grin', {'aimw': 1}
def c_draw_scribble(f, N=48):
    ph = 2 * pi * f / N
    return draw_pose(0.42 + 0.28 * math.sin(ph), 0.95 + 0.24 * math.sin(5 * ph + 0.6) * (0.75 + 0.25 * math.cos(ph)), f, N), 'open', {'aimw': 1}

# ---- drag & poke reactions
def grab_pose(f, N=48):
    V = M.V; P = M.base_pose(); ph = 2 * pi * f / N; s = math.sin
    P['fk']['root']['rot'] = V(0, 5 * s(ph), 0); P['fk']['root']['loc'] = V(0.03 * s(ph), 0, 0.02)
    P['fk']['body']['rot'] = V(9, 3 * s(ph - 0.5), 0); P['fk']['head']['rot'] = V(-6, 5 * s(ph - 0.9), -6)
    P['fk']['hood']['rot'] = V(34, 0, 0)
    for i, sd in enumerate('LR'):
        P['fk']['thigh.' + sd]['rot'] = V(-6 + 16 * s(2 * ph + 3.14 * i), 3 - 6 * i, 0)
        P['fk']['shin.' + sd]['rot'] = V(14 + 12 * s(2 * ph + 3.14 * i - 0.9), 0, 0)
        P['fk']['foot.' + sd]['rot'] = V(30 + 8 * s(2 * ph + 3.14 * i - 1.6), 0, 0)
        P['fk']['str.%s.1' % sd]['rot'] = V(-8 + 5 * s(ph - 1 - i), 5 * s(ph - 0.5), 0)
    setv(P['L'], t=(0.58, -0.10, 0.74 + 0.04 * s(2 * ph)), pole=(0.3, 0.7, -0.6), aim=(0.7, -0.3, 0.6))
    setv(P['R'], t=(-0.58, -0.10, 0.74 + 0.04 * s(2 * ph + 2)), pole=(-0.3, 0.7, -0.6))
    P['flame'] = 0.0; P['blink'] = M.blink_at(f, 30)
    return P
def c_grabbed(f, N=48): return grab_pose(f), 'open', {'tool': 'open'}
def c_land(f, N=36):
    V = M.V; A = grab_pose(0); B = M.base_pose()
    w = M.keys(f, [(0, 0), (9, 0.35, 'in'), (16, 1.0), (36, 1.0)])
    P = M.lerp(A, B, w)
    P['fk']['root']['loc'][2] += M.keys(f, [(0, 0), (9, -0.13, 'in'), (12, -0.15, 'out'), (18, 0.025), (24, 0)])
    sy = M.keys(f, [(0, 1), (8, 1.04), (12, 0.93), (17, 1.03), (22, 1)])
    P['fk']['root']['scale'] = V(1 / math.sqrt(sy), sy, 1 / math.sqrt(sy))
    P['flame'] = M.keys(f, [(5, 0.0), (9, 1.7, 'out'), (16, 0.9), (24, 0.75)])
    env = float(M.ss(20, 22, f) * (1 - M.ss(30, 33, f)))
    P['fk']['root']['rot'][2] += 9 * env * math.sin(2 * pi * (f - 20) / 4)
    P['fk']['head']['rot'][2] += 8 * env * math.sin(2 * pi * (f - 21) / 4)
    P['fk']['hood']['rot'][0] += 10 * env * math.sin(2 * pi * (f - 21.5) / 4)
    P['blink'] = 0.1 if 21 <= f <= 30 else P['blink']
    return M.hover(P, 2 * pi * f / N, float(M.ss(22, 36, f))), ('open' if f < 12 else 'grin'), {'tool': 'open'}
def c_poke(f, N=24):
    V = M.V; P = M.base_pose()
    P['fk']['root']['loc'][2] += M.keys(f, [(0, 0), (3, -0.03), (8, 0.08, 'out'), (13, -0.015, 'in'), (17, 0)])
    sy = M.keys(f, [(0, 1), (3, 0.95), (6, 1.04), (12, 1.0), (14, 0.97), (17, 1)])
    P['fk']['root']['scale'] = V(1 / math.sqrt(sy), sy, 1 / math.sqrt(sy))
    env = float(M.ss(3, 5, f) * (1 - M.ss(16, 20, f)))
    P['fk']['body']['rot'] += V(-4 * env, 5 * env * math.sin(2 * pi * f / 4), 0)
    P['fk']['head']['rot'] += V(-5 * env, 6 * env * math.sin(2 * pi * (f - 1) / 4), 0)
    P['R']['t'] = P['R']['t'] + (V(-0.2, -0.3, 0.72) - P['R']['t']) * env
    P['L']['t'] += V(-0.06, -0.05, 0.03) * env
    P['blink'] = 1 - 0.92 * env
    return M.hover(P, 2 * pi * f / N, 0.4), ('open' if 3 <= f <= 19 else 'grin')
def c_poke2(f, N=36):
    V = M.V; A = M.base_pose(); B = M.base_pose()
    setv(B['R'], t=(-0.65, -0.16, 1.05), pole=(-0.5, 0.5, -0.8))
    B['fk']['head']['rot'] += V(-3, -7, -8)
    w = M.keys(f, [(0, 0), (11, 0), (17, 1, 'back'), (29, 1), (36, 0)])
    P = M.lerp(A, B, w)
    j = M.keys(f, [(0, 0), (3, 1, 'out'), (9, 1), (13, 0)])
    P['fk']['body']['rot'] += V(-7 * j, 0, 0); P['fk']['head']['rot'] += V(-5 * j, 0, -6 * j); P['fk']['root']['loc'][2] += 0.035 * j
    for sd, sg in (('L', 1), ('R', -1)): P[sd]['t'] += V(0.06 * sg, 0, 0.06) * j * (1 - w)
    env = float(M.ss(16, 18, f) * (1 - M.ss(27, 30, f)))
    P['R']['t'][0] += 0.05 * env * math.sin(2 * pi * (f - 17) / 6); P['R']['hrot'][2] += 24 * env * math.sin(2 * pi * (f - 18.2) / 6)
    P['blink'] = min(M.blink_at(f, 5), M.blink_at(f, 10))
    return M.hover(P, 2 * pi * f / N, 0.6), ('hmm' if 1 <= f <= 13 else ('open' if f <= 31 else 'grin'))
