# RTS mascot: build + rig + pose + render.  blender -b --python mascot.py -- <mode> ...
import bpy, bmesh, math, sys, os, json, time
import numpy as np
from mathutils import Vector, Matrix, Euler, Quaternion
from bpy_extras.object_utils import world_to_camera_view

SCR = os.path.dirname(os.path.abspath(__file__))
BLEND = os.path.join(SCR, 'mascot.blend')
pi = math.pi


def V(*a): return np.array(a, float)
def ss(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
def lin(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (a,)


# ------------------------------------------------------------------ constants
ZC, HH, ECC, Y0 = 1.47, 0.47, 0.54, 0.0
HBOT = 0.54
_ph = np.linspace(0, pi, 2000)
_RMAX = 1.0
HA, HB = 0.50, 0.45
HS = 1.35  # hand scale

S_L = Vector((0.255, 0.0, 0.895))
E_L = S_L + 0.25 * Vector((0.74, 0.10, -0.66)).normalized()
H_L = E_L + 0.23 * Vector((0.70, -0.16, -0.69)).normalized()
MX = Matrix.Diagonal((-1, 1, 1))
def mir(v): return Vector((-v[0], v[1], v[2]))
def frame(pos, y, n):
    y = Vector(y).normalized(); n = Vector(n)
    z = (n - n.dot(y) * y).normalized(); x = y.cross(z)
    M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = Vector(pos); return M
ARM = {}
for side, f in (('L', lambda v: v), ('R', mir)):
    S, E, H = f(S_L), f(E_L), f(H_L)
    n = (H - S).cross(E - S).normalized()
    zref = f(Vector((0.69, -0.10, 0.72)))
    ARM[side] = dict(S=S, E=E, H=H, n=n, a=(E - S).length, b=(H - E).length,
                     Fu=frame(S, E - S, n), Ff=frame(E, H - E, n), Fh=frame(H, H - E, zref))
GRIP_ROT = Matrix.Rotation(math.radians(45), 4, 'Z')
GRIP_PIV = Vector((0, 0.02, 0))
def grip(v):  # fist-local -> hand-local (marker 45deg to forearm)
    return (GRIP_ROT @ (Vector(v) - GRIP_PIV) + GRIP_PIV) * HS
MK_AX = Vector((1, 0, 0)); MK_O = Vector((0, 0.072, -0.062)); MK_TIP = 0.212
TIP_REST = ARM['L']['Fh'] @ grip(MK_O + MK_AX * MK_TIP)
MK_DIR_REST = (ARM['L']['Fh'].to_3x3() @ (GRIP_ROT.to_3x3() @ MK_AX)).normalized()
F_L = ARM['L']['Fh']
FTIP_REST = F_L @ (Vector((0.04, 0.215, -0.012)) * HS); FDIR_REST = (F_L.to_3x3() @ Vector((0, 1, 0))).normalized()
CHIP_LC = Vector((0, 0.085, -0.06)) * HS
CHIP_C_REST = F_L @ CHIP_LC; CHIP_N_REST = (F_L.to_3x3() @ Vector((0, 0, -1))).normalized()
TOOLS = {'marker': (TIP_REST, MK_DIR_REST, ['Hand.L', 'MarkerCap', 'MarkerBody', 'MarkerNeck', 'MarkerNib', 'Glow']),
         'finger': (FTIP_REST, FDIR_REST, ['Hand.L_point']),
         'chip': (CHIP_C_REST, CHIP_N_REST, ['Hand.L_open', 'Chip']),
         'open': (CHIP_C_REST, CHIP_N_REST, ['Hand.L_open'])}
NOZ = {'L': Vector((0.24, 0.31, 0.43)), 'R': Vector((-0.24, 0.31, 0.43))}
MOUTHS = {
    'grin': dict(w=0.175, h=0.085, c=0.055, v0=-0.305, u0=0.0, teeth='full', depth=0.016),
    'open': dict(w=0.155, h=0.14, c=0.04, v0=-0.29, u0=0.0, teeth='top', tongue=True, depth=0.03),
    'oops': dict(w=0.105, h=0.042, c=-0.006, v0=-0.33, u0=0.02, teeth='full', depth=0.012, tilt=-0.12),
    'hmm':  dict(w=0.06, h=0.032, c=0.006, v0=-0.34, u0=0.05, teeth=None, depth=0.014, tilt=0.15),
}
EYE = dict(az=0.63, phi=1.72, La=0.225, Lb=0.165, tilt=math.radians(24), hgt=0.034)

# ------------------------------------------------------------------ mesh utils
COLL = None
def cr(ctrl, m):
    ctrl = np.asarray(ctrl, float); N = len(ctrl); out = []
    for t in np.linspace(0, N - 1, m):
        i = min(int(t), N - 2); u = t - i
        p0, p1, p2, p3 = ctrl[max(i - 1, 0)], ctrl[i], ctrl[i + 1], ctrl[min(i + 2, N - 1)]
        out.append(0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
    return np.array(out)

def grid(P, wrap=True, cap0=None, cap1=None):
    """P (m,n,3). cap: True (ring mean) or explicit point."""
    m, n = P.shape[:2]; verts = [tuple(p) for p in P.reshape(-1, 3)]; faces = []
    nn = n if wrap else n - 1
    for i in range(m - 1):
        for j in range(nn):
            faces.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    for cap, row in ((cap0, 0), (cap1, m - 1)):
        if cap is None or cap is False: continue
        c = P[row].mean(axis=0) if cap is True else np.asarray(cap, float)
        verts.append(tuple(c)); ci = len(verts) - 1
        for j in range(nn):
            faces.append((ci, row * n + j, row * n + (j + 1) % n))
    return verts, faces

def mkobj(name, verts, faces, mat=None, smooth=True, sharp=None, flip_hint=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if flip_hint is not None:
        c = Vector(flip_hint); s = sum(f.normal.dot(f.calc_center_median() - c) for f in bm.faces)
        if s < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.to_mesh(me); bm.free()
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
    ob = bpy.data.objects.new(name, me); COLL.objects.link(ob)
    if mat: me.materials.append(mat)
    return ob

def add_rest_attr(ob):
    me = ob.data; a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
    co = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); a.data.foreach_set('vector', co)

def skin(ob, groups, subsurf=0, smooth_mod=0):
    n = len(ob.data.vertices)
    for bone, w in groups.items():
        vg = ob.vertex_groups.new(name=bone)
        if np.isscalar(w): vg.add(list(range(n)), float(w), 'REPLACE')
        else:
            for i, x in enumerate(w):
                if x > 1e-4: vg.add([i], float(x), 'REPLACE')
    if smooth_mod:
        s = ob.modifiers.new('Smooth', 'SMOOTH'); s.factor = 0.5; s.iterations = smooth_mod
    m = ob.modifiers.new('Armature', 'ARMATURE'); m.object = bpy.data.objects['Rig']
    if subsurf:
        s = ob.modifiers.new('Subsurf', 'SUBSURF'); s.levels = subsurf; s.render_levels = subsurf
    ob.parent = bpy.data.objects['Rig']

_QS = {}
def quadsphere(n):
    if n in _QS: return _QS[n]
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2.0)
    if n > 1: bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=n - 1, use_grid_fill=True)
    bm.verts.index_update()
    d = np.array([v.co[:] for v in bm.verts]); d = np.tan(d * pi / 4)
    d /= np.linalg.norm(d, axis=1)[:, None]
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free()
    _QS[n] = (d, faces); return _QS[n]

def ellipsoid(name, c, r, mat, rot=None, n=10, power=1.0):
    d, faces = quadsphere(n)
    p = np.sign(d) * np.abs(d) ** power * np.asarray(r)
    if rot is not None: p = p @ np.array(rot).T
    return mkobj(name, p + np.asarray(c), faces, mat)

def tube(ctrl_pts, ctrl_r, m, seg, ref):
    c = cr(np.hstack([np.asarray(ctrl_pts, float), np.asarray(ctrl_r, float)[:, None]]), m)
    C, R = c[:, :3], c[:, 3]
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    ref = np.asarray(ref, float); U = ref[None, :] - (T @ ref)[:, None] * T; U /= np.linalg.norm(U, axis=1)[:, None]
    W = np.cross(T, U); a = np.linspace(0, 2 * pi, seg, endpoint=False)
    P = C[:, None, :] + R[:, None, None] * (np.cos(a)[None, :, None] * U[:, None, :] + np.sin(a)[None, :, None] * W[:, None, :])
    return P

def lathe(profile, cx, cy, seg=40):
    pr = np.asarray(profile, float); a = np.linspace(0, 2 * pi, seg, endpoint=False)
    P = np.zeros((len(pr), seg, 3))
    P[:, :, 0] = cx + pr[:, 1:2] * np.cos(a); P[:, :, 1] = cy + pr[:, 1:2] * np.sin(a); P[:, :, 2] = pr[:, 0:1]
    return P

def meta_mesh(balls, res=0.007):
    mb = bpy.data.metaballs.new('tmpmb'); mb.resolution = res; mb.render_resolution = res; mb.threshold = 0.6
    for p, r in balls:
        el = mb.elements.new(type='BALL'); el.co = Vector(p); el.radius = r / 0.575; el.stiffness = 2.0
    ob = bpy.data.objects.new('tmpmb', mb); COLL.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    verts = [v.co.copy() for v in me.vertices]; faces = [tuple(p.vertices) for p in me.polygons]
    bpy.data.objects.remove(ob); bpy.data.metaballs.remove(mb); bpy.data.meshes.remove(me)
    return verts, faces

def seg_balls(p0, p1, r, n):
    p0, p1 = Vector(p0), Vector(p1)
    return [(p0.lerp(p1, i / max(n - 1, 1)), r) for i in range(n)]

# ------------------------------------------------------------------ materials
MAT = {}
def new_mat(name):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); MAT[name] = m
    return m, nt, out

def pbr(name, color, rough=0.5, **kw):
    m, nt, out = new_mat(name)
    b = nt.nodes.new('ShaderNodeBsdfPrincipled'); b.name = 'P'
    b.inputs['Base Color'].default_value = lin(color) if isinstance(color, str) else color
    b.inputs['Roughness'].default_value = rough
    for k, v in kw.items(): b.inputs[k].default_value = v
    nt.links.new(b.outputs[0], out.inputs[0]); return m

def cloth(name, color, sheen_tint, bump=0.35, scale=160):
    m = pbr(name, color, 0.82, **{'Sheen Weight': 0.7, 'Sheen Roughness': 0.45, 'Sheen Tint': lin(sheen_tint)})
    nt = m.node_tree; b = nt.nodes['P']
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'rest'
    no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = scale; no.inputs['Detail'].default_value = 2.0
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.004
    nt.links.new(at.outputs['Vector'], no.inputs['Vector']); nt.links.new(no.outputs[0], bp.inputs['Height'])
    nt.links.new(bp.outputs[0], b.inputs['Normal']); return m

def emis(name, color, strength, soft=0.0, grad=None):
    """soft>0: facing falloff alpha. grad: list of (pos,hex) along generated Z + alpha fade at tip."""
    m, nt, out = new_mat(name)
    e = nt.nodes.new('ShaderNodeEmission'); e.name = 'E'; e.inputs['Strength'].default_value = strength
    e.inputs['Color'].default_value = lin(color)
    if not soft and not grad:
        nt.links.new(e.outputs[0], out.inputs[0]); return m
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.5
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0
    pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = soft or 1.0
    nt.links.new(lw.outputs['Facing'], inv.inputs[1]); nt.links.new(inv.outputs[0], pw.inputs[0])
    alpha = pw.outputs[0]
    if grad:
        tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(tc.outputs['Generated'], sp.inputs[0])
        rp = nt.nodes.new('ShaderNodeValToRGB'); el = rp.color_ramp.elements
        el[0].position, el[0].color = grad[0][0], lin(grad[0][1]); el[1].position, el[1].color = grad[-1][0], lin(grad[-1][1])
        for p, c in grad[1:-1]:
            x = el.new(p); x.color = lin(c)
        nt.links.new(sp.outputs['Z'], rp.inputs[0]); nt.links.new(rp.outputs[0], e.inputs['Color'])
        fz = nt.nodes.new('ShaderNodeMapRange'); fz.inputs[1].default_value = 0.0; fz.inputs[2].default_value = 0.55
        fz.interpolation_type = 'SMOOTHSTEP'
        nt.links.new(sp.outputs['Z'], fz.inputs[0])
        mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'
        nt.links.new(alpha, mu.inputs[0]); nt.links.new(fz.outputs[0], mu.inputs[1]); alpha = mu.outputs[0]
    nt.links.new(alpha, mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(e.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0]); return m

SKIN_KW = {'Subsurface Weight': 0.35, 'Subsurface Radius': (0.25, 0.35, 0.06), 'Subsurface Scale': 0.12,
           'Coat Weight': 0.35, 'Coat Roughness': 0.15}
def make_materials():
    pbr('Skin', '#BAEE2A', 0.38, **SKIN_KW)
    # head: skin + mouth/teeth/tongue by point attribute
    m = pbr('SkinHead', '#BAEE2A', 0.38, **SKIN_KW); nt = m.node_tree; b = nt.nodes['P']
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'feat'
    sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(at.outputs['Color'], sp.inputs[0])
    prev = None; cols = [lin('#BAEE2A'), lin('#3a0f2c'), lin('#ffffff'), lin('#ff6b8f')]
    last = None
    for i, ch in enumerate(('Red', 'Green', 'Blue')):
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = 0.42; mr.inputs[2].default_value = 0.58
        nt.links.new(sp.outputs[ch], mr.inputs[0])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
        nt.links.new(mr.outputs[0], mx.inputs[0])
        if last is None: mx.inputs[6].default_value = cols[0]
        else: nt.links.new(last, mx.inputs[6])
        mx.inputs[7].default_value = cols[i + 1]; last = mx.outputs[2]
        if i == 0: dark = mr.outputs[0]
    nt.links.new(last, b.inputs['Base Color'])
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0
    nt.links.new(dark, inv.inputs[1])
    mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 0.35
    nt.links.new(inv.outputs[0], mu.inputs[0]); nt.links.new(mu.outputs[0], b.inputs['Subsurface Weight'])
    pbr('Eye', (0.004, 0.002, 0.012, 1), 0.05, **{'Coat Weight': 1.0, 'Coat Roughness': 0.03, 'Specular IOR Level': 0.9})
    emis('Glint', '#ffffff', 1.6)
    cloth('Hoodie', '#7A30F5', '#c9a8ff')
    cloth('Pants', '#2a1c5e', '#8f7bd6', bump=0.2)
    pbr('White', '#f3f1fa', 0.45)
    pbr('String', '#f6f4ff', 0.7)
    pbr('Aglet', '#d9d6e6', 0.3, Metallic=0.6)
    pbr('ShoeUp', '#f6f5fb', 0.5, **{'Coat Weight': 0.2})
    pbr('Sole', '#B6F52A', 0.5)
    pbr('PurpleHard', '#6f2bea', 0.35, **{'Coat Weight': 0.4})
    pbr('LimeHard', '#B6F52A', 0.35, **{'Coat Weight': 0.4})
    pbr('Dark', '#2b2440', 0.35, Metallic=0.7)
    pbr('Pink', '#ff4d8d', 0.4)
    emis('Nib', '#d6ff4a', 2.2)
    emis('Glow', '#c8ff3a', 1.6, soft=2.2)
    emis('FlameOut', '#ff8a1f', 1.5, soft=1.1, grad=[(0.0, '#ff3d1f'), (0.45, '#ff8a1f'), (1.0, '#ffd23a')])
    emis('FlameIn', '#eaff7a', 2.0, soft=0.9, grad=[(0.0, '#c8ff3a'), (0.5, '#e6ff6a'), (1.0, '#ffffd0')])
    emis('Spark', '#ffcf4a', 2.5)
    emis('BangM', '#BBFF2C', 1.25)
    pbr('ChipNavy', '#2b2f7a', 0.25, **{'Coat Weight': 0.6})

# ------------------------------------------------------------------ head
def head_P(phi, az):
    c = np.cos(phi); t = np.clip(-c, 0, 1)
    rho = np.sin(phi) * (1 - ECC * t * t)
    return np.stack([HA * rho * np.sin(az), -HB * rho * np.cos(az) + Y0, ZC + np.where(c > 0, HH, HBOT) * c], -1)

def head_N(phi, az, e=1e-3):
    a = head_P(phi, az + e) - head_P(phi, az - e); b = head_P(phi + e, az) - head_P(phi - e, az)
    n = np.cross(b, a); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n

def build_head(expr, mp):
    d, faces = quadsphere(104)
    phi = np.arccos(np.clip(d[:, 2], -1, 1)); az = np.arctan2(d[:, 0], -d[:, 1])
    p = head_P(phi, az)
    u = p[:, 0] - mp['u0']; v = p[:, 2] - ZC - mp['v0']
    t = mp.get('tilt', 0.0); u, v = u * math.cos(t) + v * math.sin(t), -u * math.sin(t) + v * math.cos(t)
    uu = u / mp['w']; shape = np.clip(1 - uu ** 2, 0, None)
    U = mp['c'] * uu ** 2; L = U - mp['h'] * shape ** 0.85
    dd = np.minimum(v - L, U - v); dd[np.abs(uu) >= 1] = -0.03; dd[d[:, 1] > -0.2] = -0.03
    border = 0.009
    R = np.clip(dd / 0.008 + 0.5, 0, 1)
    if mp.get('teeth') == 'full': dt = dd - border
    elif mp.get('teeth') == 'top': dt = np.minimum(dd - border * 0.6, v - (U - 0.045))
    else: dt = np.full_like(dd, -0.03)
    G = np.clip(dt / 0.008 + 0.5, 0, 1)
    if mp.get('tongue'):
        cz = -mp['h'] - 0.012
        dg = np.minimum(dd - border, 0.07 - np.sqrt((u * 0.8) ** 2 + (v - cz) ** 2))
    else: dg = np.full_like(dd, -0.03)
    B = np.clip(dg / 0.008 + 0.5, 0, 1)
    carve = mp['depth'] * ss(-0.004, 0.014, dd) - 0.65 * mp['depth'] * ss(-0.002, 0.007, dt) - 0.4 * mp['depth'] * ss(0, 0.02, dg)
    # soft lip rim just outside the mouth
    carve -= 0.004 * ss(-0.02, -0.004, dd) * (1 - ss(-0.004, 0.0, dd)) * (dd > -0.029)
    rad = p - np.array([0, Y0, ZC - 0.05]); rad /= np.linalg.norm(rad, axis=1)[:, None]
    p = p - rad * carve[:, None]
    ob = mkobj('Head_' + expr, p, faces, MAT['SkinHead'])
    ca = ob.data.color_attributes.new('feat', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', np.stack([R, G, B, np.ones_like(R)], 1).astype(np.float32).ravel())
    skin(ob, {'head': 1.0}, subsurf=1)
    return ob

_ec = None
def eye_consts():
    global _ec
    if _ec: return _ec
    e = 1e-3; p0 = np.array(EYE['phi']); a0 = np.array(EYE['az'])
    s_az = np.linalg.norm(head_P(p0, a0 + e) - head_P(p0, a0 - e)) / (2 * e)
    s_ph = np.linalg.norm(head_P(p0 + e, a0) - head_P(p0 - e, a0)) / (2 * e)
    _ec = (s_az, s_ph); return _ec

def eye_surf(side, du, dv, lift=0.0):
    """tangent offsets (du toward outer side, dv up) -> world pts on the eye lens."""
    s_az, s_ph = eye_consts(); t = EYE['tilt']
    lu = du * math.cos(t) + dv * math.sin(t); lv = -du * math.sin(t) + dv * math.cos(t)
    a = np.clip(lu / EYE['La'], -1, 1)
    hb = np.clip(1 - a * a, 0, None) ** 0.6 * (1 + 0.14 * a)
    q = np.clip(lv / (EYE['Lb'] * np.maximum(hb, 1e-4)), -1, 1)
    az = EYE['az'] + du / s_az; phi = EYE['phi'] - dv / s_ph
    base = head_P(phi, az); n = head_N(phi, az)
    bul = EYE['hgt'] * np.sqrt(np.clip(1 - a * a, 0, 1)) ** 0.9 * np.sqrt(np.clip(1 - q * q, 0, 1)) - 0.004 + lift
    p = base + n * bul[..., None]
    if side < 0: p = p * np.array([-1, 1, 1])
    return p

def build_eye(sname, side):
    t = EYE['tilt']
    a = -np.cos(np.linspace(0, pi, 57)); q = -np.cos(np.linspace(0, pi, 37))
    A, Q = np.meshgrid(a, q, indexing='ij')
    hb = np.clip(1 - A * A, 0, None) ** 0.6 * (1 + 0.14 * A)
    lu = A * EYE['La']; lv = Q * EYE['Lb'] * hb
    du = lu * math.cos(t) - lv * math.sin(t); dv = lu * math.sin(t) + lv * math.cos(t)
    P = eye_surf(side, du, dv)
    c = eye_surf(side, np.array(0.0), np.array(0.0))
    hc = np.array([0, Y0, ZC])
    verts, faces = grid(P, wrap=False)
    ob = mkobj('Eye.' + sname, verts, faces, MAT['Eye'], flip_hint=hc)
    skin(ob, {'eye.' + sname: 1.0})
    # glints: same screen side on both eyes (toward -X / up)
    for k, (gx, gz, rx, rz) in enumerate([(-0.07, 0.062, 0.04, 0.032), (0.058, -0.058, 0.016, 0.014)]):
        gdu = gx * side  # world -X for both eyes
        rr = np.linspace(0.05, 1, 6); th = np.linspace(0, 2 * pi, 24, endpoint=False)
        RR, TH = np.meshgrid(rr, th, indexing='ij')
        du = gdu + RR * np.cos(TH) * rx; dv = gz + RR * np.sin(TH) * rz
        G = eye_surf(side, du, dv, lift=0.0025)
        gc = eye_surf(side, np.array(gdu), np.array(gz), lift=0.003)
        verts, faces = grid(G, wrap=True, cap0=gc)
        g = mkobj('Glint%d.%s' % (k, sname), verts, faces, MAT['Glint'], flip_hint=hc)
        g.visible_shadow = False
        skin(g, {'eye.' + sname: 1.0})
    # bone frame data
    y = Vector(c) - Vector(eye_surf(side, np.array(0.0), np.array(0.0), lift=-0.05))
    zs = Vector(eye_surf(side, np.array(-math.sin(t) * 0.02), np.array(math.cos(t) * 0.02))) - Vector(c)
    return Vector(c), y.normalized(), zs.normalized()

# ------------------------------------------------------------------ body parts
TORSO = [(0.385, 0.19, 0.15), (0.400, 0.262, 0.212), (0.445, 0.272, 0.222), (0.462, 0.268, 0.218), (0.50, 0.303, 0.248),
         (0.60, 0.308, 0.25), (0.72, 0.292, 0.234), (0.84, 0.268, 0.21), (0.93, 0.225, 0.178), (0.99, 0.15, 0.13), (1.03, 0.10, 0.09)]
def torso_r(z):
    t = np.array(TORSO); return np.interp(z, t[:, 0], t[:, 1]), np.interp(z, t[:, 0], t[:, 2])
def chest_pt(x, z, off=0.0):
    rx, ry = torso_r(z); y = -ry * math.sqrt(max(1 - (x / rx) ** 2, 0))
    n = Vector((x / rx ** 2, y / ry ** 2, 0)).normalized()
    return Vector((x, y, z)) + n * off, n

def build_torso():
    m, n = 80, 112; prof = cr(TORSO, m); al = np.linspace(0, 2 * pi, n, endpoint=False)
    P = np.zeros((m, n, 3))
    for i, (z, rx, ry) in enumerate(prof):
        x = rx * np.sin(al); y = -ry * np.cos(al)
        pw = np.interp(z, [0.478, 0.665], [0.205, 0.12])
        dd = np.minimum(np.minimum(pw - np.abs(x), z - 0.478), 0.665 - z)
        bump = 0.014 * ss(0, 0.012, dd) * (np.cos(al) > 0)
        wr = 0.005 * math.exp(-((z - 0.57) / 0.07) ** 2) * np.sin(2 * al + z * 26) * (1 - ss(0, 0.012, dd) * (np.cos(al) > 0))
        wr += 0.004 * math.exp(-((z - 0.80) / 0.06) ** 2) * np.sin(3 * al - z * 20 + 1.0)
        nx, ny = x / rx ** 2, y / ry ** 2; nl = np.hypot(nx, ny)
        P[i, :, 0] = x + nx / nl * (bump + wr); P[i, :, 1] = y + ny / nl * (bump + wr); P[i, :, 2] = z
    verts, faces = grid(P, cap0=True, cap1=True)
    ob = mkobj('Torso', verts, faces, MAT['Hoodie']); add_rest_attr(ob); skin(ob, {'body': 1.0}, subsurf=1)

def build_hood():
    m, n = 96, 28; al = np.linspace(0, 2 * pi, m, endpoint=False); be = np.linspace(0, 2 * pi, n, endpoint=False)
    P = np.zeros((m, n, 3)); wh = np.zeros((m, n))
    for i, a in enumerate(al):
        kb = (1 - math.cos(a)) / 2
        Rc = 0.18 + 0.09 * kb
        C = np.array([Rc * math.sin(a) * 1.05, -Rc * math.cos(a) * 0.9 + 0.03 + 0.05 * kb, 0.985 + 0.045 * math.sin(a) ** 2 - 0.02 * kb])
        rr = (0.045 + 0.095 * kb ** 1.2) * (1 + 0.07 * kb * math.sin(7 * a)); rz = 0.055 + 0.115 * kb
        rad = np.array([math.sin(a), -math.cos(a), 0]); up = np.array([0, 0.25 * kb, 1.0]); up /= np.linalg.norm(up)
        P[i] = C + rr * np.cos(be)[:, None] * rad + rz * np.sin(be)[:, None] * up
        wh[i] = ss(0.35, 0.85, kb)
    verts, faces = grid(P.transpose(1, 0, 2), wrap=True)  # wrap along alpha
    # also wrap beta: add faces between last and first ring
    for j in range(m):
        faces.append(((n - 1) * m + j, (n - 1) * m + (j + 1) % m, (j + 1) % m, j))
    ob = mkobj('Hood', verts, faces, MAT['Hoodie']); add_rest_attr(ob)
    w = wh.transpose(1, 0).ravel()
    skin(ob, {'hood': w, 'body': 1 - w}, subsurf=1)

STR_PTS = {}
def build_strings():
    for sname, sx in (('L', 1), ('R', -1)):
        zs = [0.995, 0.955, 0.90, 0.84, 0.79, 0.76]
        pts = []
        for k, z in enumerate(zs):
            x = sx * (0.052 + 0.006 * k); p, nrm = chest_pt(x, min(z, 0.96), 0.014)
            if z > 0.96: p = Vector((x, -0.15, z))
            pts.append(p)
        STR_PTS[sname] = (pts[0], pts[3], pts[-1])
        P = tube(pts, [0.0105] * 6, 28, 12, (1, 0, 0))
        verts, faces = grid(P, cap0=True, cap1=True)
        t = np.repeat(np.linspace(0, 1, 28), 12); t = np.concatenate([t, [0, 1]])
        w2 = ss(0.45, 0.75, t)
        ob = mkobj('String.' + sname, verts, faces, MAT['String'])
        skin(ob, {'str.%s.1' % sname: 1 - w2, 'str.%s.2' % sname: w2})
        a0, a1 = pts[-2].lerp(pts[-1], 0.35), pts[-1] + (pts[-1] - pts[-2]).normalized() * 0.012
        P = tube([a0, a0.lerp(a1, 0.5), a1], [0.0155] * 3, 6, 12, (1, 0, 0))
        verts, faces = grid(P, cap0=True, cap1=True)
        ob = mkobj('Aglet.' + sname, verts, faces, MAT['Aglet'], sharp=40); skin(ob, {'str.%s.2' % sname: 1.0})

def build_arms():
    for sname in 'LR':
        A = ARM[sname]; S, E, H = A['S'], A['E'], A['H']; d1 = (E - S).normalized(); d2 = (H - E).normalized()
        pts = [S - d1 * 0.085, S - d1 * 0.03, S.lerp(E, 0.5), E, E.lerp(H, 0.45), E.lerp(H, 0.74), E.lerp(H, 0.84), E.lerp(H, 0.93), H + d2 * 0.01]
        rad = [0.04, 0.095, 0.097, 0.090, 0.094, 0.099, 0.082, 0.071, 0.069]
        m, seg = 54, 28
        P = tube(pts, rad, m, seg, A['n'])
        t = np.linspace(0, len(pts) - 1, m)
        for i in range(m):  # elbow folds
            kk = math.exp(-((t[i] - 3.0) / 0.8) ** 2)
            c = P[i].mean(axis=0); P[i] = c + (P[i] - c) * (1 + 0.035 * kk * math.sin(t[i] * 9))
        verts, faces = grid(P, cap0=True, cap1=True)
        wu = 1 - ss(2.45, 3.55, t); w = np.concatenate([np.repeat(wu, seg), [1, 0]])
        ob = mkobj('Sleeve.' + sname, verts, faces, MAT['Hoodie']); add_rest_attr(ob)
        skin(ob, {'upper.' + sname: w, 'fore.' + sname: 1 - w}, subsurf=1)

def hand_open_balls():
    b = []
    b += [((-0.022, 0.058, 0), 0.036), ((0.022, 0.058, 0), 0.036), ((0, 0.088, 0), 0.036), ((0, 0.018, 0), 0.03)]
    for bx, by, dx in ((-0.04, 0.105, -0.3), (0.0, 0.116, 0.0), (0.04, 0.105, 0.3)):
        dv = Vector((dx, 1, -0.18)).normalized()
        b += seg_balls((bx, by, 0), Vector((bx, by, 0)) + dv * 0.058, 0.02, 4)
    dv = Vector((0.9, 0.42, -0.2)).normalized()
    b += seg_balls((0.045, 0.05, -0.005), Vector((0.045, 0.05, -0.005)) + dv * 0.052, 0.021, 4)
    return b

def hand_fist_balls():
    b = [((-0.022, 0.058, 0), 0.036), ((0.022, 0.058, 0), 0.036), ((0, 0.088, -0.005), 0.036), ((0, 0.018, 0), 0.03)]
    for x in (-0.04, 0.0, 0.04):
        arc = [(x, 0.112, -0.012), (x, 0.126, -0.05), (x, 0.112, -0.09), (x, 0.082, -0.108), (x, 0.055, -0.104)]
        for p0, p1 in zip(arc[:-1], arc[1:]): b += seg_balls(p0, p1, 0.019, 2)
    arc = [(0.05, 0.035, -0.012), (0.066, 0.036, -0.06), (0.06, 0.055, -0.098)]
    for p0, p1 in zip(arc[:-1], arc[1:]): b += seg_balls(p0, p1, 0.02, 3)
    return b

def build_hands():
    F = ARM['L']['Fh']
    v, f = meta_mesh(hand_open_balls()); vr0, f0 = v, f
    vr = [mir(F @ (p * HS)) for p in v]
    ob = mkobj('Hand.R', vr, f, MAT['Skin'], flip_hint=mir(F @ Vector((0, 0.06 * HS, 0)))); skin(ob, {'hand.R': 1.0}, smooth_mod=6)
    v, f = meta_mesh(hand_fist_balls())
    vl = [F @ grip(p) for p in v]
    ob = mkobj('Hand.L', vl, f, MAT['Skin'], flip_hint=F @ grip((0, 0.06, -0.03))); skin(ob, {'hand.L': 1.0}, smooth_mod=6)
    ob = mkobj('Hand.L_open', [F @ (p * HS) for p in vr0], f0, MAT['Skin'], flip_hint=F @ Vector((0, 0.06 * HS, 0))); skin(ob, {'hand.L': 1.0}, smooth_mod=6)
    b = [((-0.022, 0.058, 0), 0.036), ((0.022, 0.058, 0), 0.036), ((0, 0.088, -0.005), 0.036), ((0, 0.018, 0), 0.03)]
    b += seg_balls((0.04, 0.105, 0), (0.04, 0.195, -0.012), 0.02, 5)
    for x in (-0.04, 0.0):
        arc = [(x, 0.112, -0.012), (x, 0.122, -0.05), (x, 0.10, -0.075), (x, 0.07, -0.07)]
        for p0, p1 in zip(arc[:-1], arc[1:]): b += seg_balls(p0, p1, 0.019, 2)
    b += seg_balls((0.05, 0.035, -0.012), (0.03, 0.07, -0.06), 0.02, 3)
    v2, f2 = meta_mesh(b)
    ob = mkobj('Hand.L_point', [F @ (p * HS) for p in v2], f2, MAT['Skin'], flip_hint=F @ Vector((0, 0.06 * HS, 0))); skin(ob, {'hand.L': 1.0}, smooth_mod=6)
    prof = [(-0.02, 0.118), (-0.016, 0.127), (-0.008, 0.13), (0.008, 0.13), (0.016, 0.127), (0.02, 0.118), (0.02, 0.105), (0.013, 0.098), (0.013, 0.05)]
    vv, ff = grid(lathe(prof, 0, 0, 48), cap0=True, cap1=True)
    ob = mkobj('Chip', [F @ (CHIP_LC + Vector(p)) for p in vv], ff, MAT['ChipNavy'], sharp=35); skin(ob, {'hand.L': 1.0})
    prof = [(-0.04, 0.012), (-0.025, 0.02), (0.1, 0.036), (0.115, 0.032), (0.12, 0.02)]
    vv, ff = grid(lathe(prof, 0, 0, 24), cap0=True, cap1=True)
    d8, f8 = quadsphere(8); nb = len(vv)
    vv = list(vv) + [tuple(np.array(x) * 0.026 + np.array([0, 0, -0.095])) for x in d8]; ff = list(ff) + [tuple(i + nb for i in q) for q in f8]
    ob = mkobj('Bang', vv, ff, MAT['BangM']); ob.visible_shadow = False
    # marker (lathe along fist-local X)
    def mk(name, prof, mat, cap0=None, cap1=None, sharp=35):
        P = lathe(prof, 0, 0, 28)
        vv, ff = grid(P, cap0=cap0, cap1=cap1)
        out = [F @ grip(MK_O + Vector((p[2], p[0], p[1]))) for p in vv]
        o = mkobj(name, out, ff, mat, sharp=sharp); skin(o, {'hand.L': 1.0}); return o
    mk('MarkerCap', [(-0.108, 0.02), (-0.102, 0.031), (-0.096, 0.035), (-0.04, 0.035), (-0.036, 0.031)], MAT['LimeHard'], cap0=True, cap1=True)
    mk('MarkerBody', [(-0.04, 0.03), (0.125, 0.03), (0.13, 0.027)], MAT['PurpleHard'], cap0=True, cap1=True)
    mk('MarkerNeck', [(0.128, 0.027), (0.165, 0.017), (0.168, 0.015)], MAT['White'], cap0=True, cap1=True)
    mk('MarkerNib', [(0.166, 0.015), (0.19, 0.013), (0.203, 0.009), (0.21, 0.004)], MAT['Nib'], cap0=True, cap1=(0.212, 0, 0) and True, sharp=60)
    d, faces = quadsphere(8)
    o = mkobj('Glow', [Vector(TIP_REST) + Vector(x) * 0.055 for x in d], faces, MAT['Glow']); o.visible_shadow = False
    skin(o, {'hand.L': 1.0})

LEG = {}
def build_legs():
    for sname, sx in (('L', 1), ('R', -1)):
        hip, knee, ank = Vector((sx * 0.115, 0, 0.45)), Vector((sx * 0.125, -0.012, 0.30)), Vector((sx * 0.13, 0.0, 0.155))
        LEG[sname] = (hip, knee, ank)
        pts = [hip + Vector((0, 0, 0.06)), hip, hip.lerp(knee, 0.5), knee, knee.lerp(ank, 0.6), ank, ank - Vector((0, 0, 0.03))]
        rad = [0.07, 0.10, 0.098, 0.09, 0.08, 0.072, 0.07]; m, seg = 36, 24
        P = tube(pts, rad, m, seg, (1, 0, 0)); verts, faces = grid(P, cap0=True, cap1=True)
        t = np.linspace(0, 6, m); wu = 1 - ss(2.5, 3.5, t); w = np.concatenate([np.repeat(wu, seg), [1, 0]])
        ob = mkobj('Leg.' + sname, verts, faces, MAT['Pants']); add_rest_attr(ob)
        skin(ob, {'thigh.' + sname: w, 'shin.' + sname: 1 - w}, subsurf=1)
        # shoe
        d, faces = quadsphere(20); cx = sx * 0.13
        dy = d[:, 1]; y = -0.05 + 0.145 * dy
        x = cx + 0.083 * d[:, 0] * (1 - 0.12 * dy)
        ht = 0.078 + 0.085 * ss(-0.1, 0.9, dy)
        z = 0.035 + np.where(d[:, 2] > 0, d[:, 2] * ht, d[:, 2] * 0.03)
        ob = mkobj('Shoe.' + sname, np.stack([x, y, z], 1), faces, MAT['ShoeUp']); skin(ob, {'foot.' + sname: 1.0}, subsurf=1)
        th = np.linspace(0, 2 * pi, 48, endpoint=False); rings = []
        for zz, sc in ((0.0, 0.93), (0.006, 1.0), (0.02, 1.03), (0.042, 1.03), (0.05, 0.98)):
            sy = np.sin(th); rings.append(np.stack([cx + 0.089 * sc * np.cos(th) * (1 - 0.12 * sy), -0.05 + 0.153 * sc * sy, np.full_like(th, zz)], 1))
        verts, faces = grid(np.array(rings), cap0=True, cap1=True)
        ob = mkobj('Sole.' + sname, verts, faces, MAT['Sole']); skin(ob, {'foot.' + sname: 1.0}, subsurf=1)
        # toe cap
        d, faces = quadsphere(10)
        p = np.stack([cx + 0.07 * d[:, 0], -0.155 + 0.05 * d[:, 1], 0.055 + 0.045 * d[:, 2]], 1)
        ob = mkobj('Toe.' + sname, p, faces, MAT['LimeHard']); skin(ob, {'foot.' + sname: 1.0})

def build_jetpack():
    d, faces = quadsphere(12)
    p = np.sign(d) * np.abs(d) ** 0.55 * np.array([0.21, 0.075, 0.17]) + np.array([0, 0.285, 0.70])
    ob = mkobj('PackCore', p, faces, MAT['White']); skin(ob, {'body': 1.0}, subsurf=1)
    for sname in 'LR':
        cx, cy = NOZ[sname].x, NOZ[sname].y
        def part(name, prof, mat, **kw):
            verts, faces = grid(lathe(prof, cx, cy, 36), **kw)
            o = mkobj(name + '.' + sname, verts, faces, mat, sharp=35); skin(o, {'body': 1.0}); return o
        part('Nozzle', [(0.43, 0.074), (0.445, 0.076), (0.50, 0.052), (0.525, 0.052)], MAT['Dark'], cap0=True, cap1=True)
        part('Tank', [(0.512, 0.062), (0.527, 0.084), (0.545, 0.09), (0.84, 0.09), (0.86, 0.086)], MAT['White'], cap0=True, cap1=True)
        part('Band', [(0.655, 0.09), (0.66, 0.095), (0.71, 0.095), (0.715, 0.09)], MAT['PurpleHard'], cap0=True, cap1=True)
        nose = [(0.858, 0.087)] + [(0.86 + 0.145 * math.sin(a), 0.087 * math.cos(a) ** 0.8) for a in np.linspace(0.1, 1.5, 14)]
        o = part('Nose', nose, MAT['LimeHard'], cap0=True, cap1=True)
        o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
        # flames (unit length 0.30 downward)
        for nm, R, Lf, mat in (('FlameOut', 0.074, 0.30, 'FlameOut'), ('FlameIn', 0.04, 0.17, 'FlameIn')):
            hs = np.linspace(0, 1, 26)[:-1]
            prof = [(NOZ[sname].z + 0.012 - h * Lf, R * (1 - h) ** 0.75 * (0.72 + 1.1 * h * (1 - h))) for h in hs]
            verts, faces = grid(lathe(prof, cx, cy, 24), cap0=True, cap1=(cx, cy, NOZ[sname].z + 0.012 - Lf))
            o = mkobj(nm + '.' + sname, verts, faces, MAT[mat]); o.visible_shadow = False
            skin(o, {'flame.' + sname: 1.0})
    for i in range(6):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        me = bpy.data.meshes.new('Spark%d' % i); bm.to_mesh(me); bm.free(); me.materials.append(MAT['Spark'])
        o = bpy.data.objects.new('Spark%d' % i, me); COLL.objects.link(o); o.visible_shadow = False

def build_logo():
    c, n = chest_pt(0.115, 0.76, 0.003)
    up0 = Vector((0, 0, 1)); right = up0.cross(n).normalized(); up = n.cross(right)
    a = math.radians(-38); ax = right * math.cos(a) + up * math.sin(a); ay = -right * math.sin(a) + up * math.cos(a)
    R = np.array(Matrix((ax, ay, n)).transposed())
    LS = 1.55
    def part(name, lc, r, mat, rz=0.0, power=1.0):
        lc = np.array(lc) * LS; r = np.array(r) * (LS, LS, 1.2)
        rr = np.array(Matrix.Rotation(rz, 3, 'Z'))
        o = ellipsoid(name, np.array(c) + R @ np.array(lc), r, mat, rot=R @ rr, n=8, power=power); skin(o, {'body': 1.0}); return o
    part('LogoBody', (0, 0.004, 0.004), (0.023, 0.05, 0.009), MAT['White'])
    part('LogoFinL', (-0.022, -0.03, 0.002), (0.011, 0.02, 0.006), MAT['White'], rz=-0.5)
    part('LogoFinR', (0.022, -0.03, 0.002), (0.011, 0.02, 0.006), MAT['White'], rz=0.5)
    part('LogoWin', (0, 0.014, 0.011), (0.009, 0.009, 0.004), MAT['PurpleHard'])
    part('LogoFlame', (0, -0.062, 0.002), (0.011, 0.02, 0.005), MAT['Pink'])

# ------------------------------------------------------------------ rig
def build_rig(eyes):
    ad = bpy.data.armatures.new('Rig'); arm = bpy.data.objects.new('Rig', ad); COLL.objects.link(arm)
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    eb = ad.edit_bones
    def bone(name, head, tail, parent=None, zdir=None):
        b = eb.new(name); b.head = Vector(head); b.tail = Vector(tail)
        if parent: b.parent = eb[parent]
        b.use_connect = False
        if zdir is not None: b.align_roll(Vector(zdir))
        return b
    bone('root', (0, 0, 0), (0, 0, 0.2))
    bone('body', (0, 0, 0.45), (0, 0, 0.75), 'root')
    bone('head', (0, 0.01, 1.01), (0, 0.01, 1.4), 'body')
    bone('hood', (0, 0.12, 1.0), (0, 0.3, 0.95), 'body')
    for s in 'LR':
        c, y, z = eyes[s]; bone('eye.' + s, c, c + y * 0.06, 'head', zdir=z)
        p0, p1, p2 = STR_PTS[s]
        bone('str.%s.1' % s, p0, p1, 'body'); bone('str.%s.2' % s, p1, p2, 'str.%s.1' % s)
        hip, knee, ank = LEG[s]
        bone('thigh.' + s, hip, knee, 'body'); bone('shin.' + s, knee, ank, 'thigh.' + s)
        bone('foot.' + s, ank, ank + Vector((0, -0.15, -0.08)), 'shin.' + s)
        bone('flame.' + s, NOZ[s], NOZ[s] + Vector((0, 0, -0.3)), 'body')
        A = ARM[s]
        bone('upper.' + s, A['S'], A['E']); bone('fore.' + s, A['E'], A['H'])
        bone('hand.' + s, A['H'], A['H'] + (A['H'] - A['E']).normalized() * 0.1)
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
    arm.hide_render = True
    return arm

# ------------------------------------------------------------------ scene
CAM_AZ, CAM_EL = math.radians(-24), math.radians(5)
def build_scene():
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('Cam'); cam.type = 'ORTHO'; cam.ortho_scale = 2.3
    co = bpy.data.objects.new('Cam', cam); COLL.objects.link(co); sc.camera = co
    tgt = Vector((0, 0, 1.0))
    dirv = Vector((math.sin(CAM_AZ) * math.cos(CAM_EL), -math.cos(CAM_AZ) * math.cos(CAM_EL), math.sin(CAM_EL)))
    co.location = tgt + dirv * 10; co.rotation_euler = (-dirv).to_track_quat('-Z', 'Y').to_euler()
    cam.clip_start = 0.1; cam.clip_end = 40
    def area(name, loc, size, power, color):
        l = bpy.data.lights.new(name, 'AREA'); l.size = size; l.energy = power; l.color = color
        o = bpy.data.objects.new(name, l); COLL.objects.link(o); o.location = loc
        o.rotation_euler = (tgt + Vector((0, 0, 0.25)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
    area('Key', (-2.6, -3.2, 3.4), 3.0, 320, (1.0, 0.97, 0.92))
    area('Fill', (3.0, -2.6, 0.8), 4.0, 110, (0.85, 0.9, 1.0))
    area('Rim', (1.6, 3.2, 2.8), 2.0, 380, (0.9, 1.0, 1.0))
    area('Rim2', (-3.0, 2.4, 1.2), 2.0, 300, (0.85, 0.8, 1.0))
    w = bpy.data.worlds.new('W'); sc.world = w
    try: w.use_nodes = True
    except Exception: pass
    bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = (0.8, 0.85, 1.0, 1); bg.inputs[1].default_value = 0.4
    outn = [n for n in w.node_tree.nodes if n.type == 'OUTPUT_WORLD']
    outn = outn[0] if outn else w.node_tree.nodes.new('ShaderNodeOutputWorld')
    w.node_tree.links.new(bg.outputs[0], outn.inputs[0])
    lp = w.node_tree.nodes.new('ShaderNodeLightPath'); mr = w.node_tree.nodes.new('ShaderNodeMapRange')
    mr.inputs[3].default_value = 0.4; mr.inputs[4].default_value = 0.08
    w.node_tree.links.new(lp.outputs['Is Glossy Ray'], mr.inputs[0]); w.node_tree.links.new(mr.outputs[0], bg.inputs[1])

def setup_render(res=640, samples=48):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        pr.compute_device_type = 'METAL'; pr.get_devices()
        for d in pr.devices: d.use = True
        sc.cycles.device = 'GPU'
    except Exception as e:
        print('GPU setup failed', e)
    sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.02
    sc.cycles.max_bounces = 6; sc.cycles.transparent_max_bounces = 12
    sc.cycles.sample_clamp_indirect = 6.0
    sc.render.resolution_x = sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
    sc.render.use_persistent_data = True

def build():
    global COLL
    bpy.ops.wm.read_factory_settings(use_empty=True)
    COLL = bpy.context.scene.collection
    make_materials()
    # geometry needing no rig first (data for bones)
    ad_tmp = {}
    # rig needs eye frames, string pts, legs: compute lightweight first
    eyes = {}
    # build rig placeholder data
    for s, sx in (('L', 1), ('R', -1)):
        t = EYE['tilt']
        c = Vector(eye_surf(sx, np.array(0.0), np.array(0.0)))
        y = c - Vector(eye_surf(sx, np.array(0.0), np.array(0.0), lift=-0.05))
        zs = Vector(eye_surf(sx, np.array(0.0), np.array(0.02))) - c
        eyes[s] = (c, y.normalized(), zs.normalized())
        zz = [0.995, 0.955, 0.90, 0.84, 0.79, 0.76]; pts = []
        for k, z in enumerate(zz):
            x = sx * (0.052 + 0.006 * k); p, _ = chest_pt(x, min(z, 0.96), 0.014)
            if z > 0.96: p = Vector((x, -0.15, z))
            pts.append(p)
        STR_PTS[s] = (pts[0], pts[3], pts[-1])
        LEG[s] = (Vector((sx * 0.115, 0, 0.45)), Vector((sx * 0.125, -0.012, 0.30)), Vector((sx * 0.13, 0.0, 0.155)))
    build_rig(eyes)
    for k, mp in MOUTHS.items(): build_head(k, mp)
    build_eye('L', 1); build_eye('R', -1)
    build_torso(); build_hood(); build_strings(); build_arms(); build_hands(); build_legs(); build_jetpack(); build_logo()
    build_scene(); setup_render()
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)

# ------------------------------------------------------------------ posing
FK = ['root', 'body', 'head', 'hood', 'str.L.1', 'str.L.2', 'str.R.1', 'str.R.2',
      'thigh.L', 'shin.L', 'foot.L', 'thigh.R', 'shin.R', 'foot.R']
def base_pose():
    P = {'fk': {b: dict(rot=V(0, 0, 0), loc=V(0, 0, 0), scale=V(1, 1, 1)) for b in FK},
         'L': dict(t=V(0.40, -0.22, 0.72), pole=V(0.5, 0.8, -0.4), hrot=V(0, 0, 0), aim=V(0.25, -0.30, 0.92), aimk=1.0,
                   tipw=V(0, 0, 0), tipk=0.0, sh=V(0, 0, 0), st=1.0),
         'R': dict(t=V(-0.43, -0.06, 0.60), pole=V(-0.5, 0.8, 0.0), hrot=V(0, 0, 0), sh=V(0, 0, 0)),
         'blink': 1.0, 'flame': 0.75, 'flamew': 1.0, 'glow': 0.7}
    f = P['fk']
    f['body']['rot'][0] = 2
    f['thigh.L']['rot'][0] = -14; f['shin.L']['rot'][0] = 24; f['foot.L']['rot'][0] = 18
    f['thigh.R']['rot'][0] = -6; f['shin.R']['rot'][0] = 30; f['foot.R']['rot'][0] = 22
    f['thigh.L']['rot'][1] = 3; f['thigh.R']['rot'][1] = -3
    for s in 'LR': f['str.%s.1' % s]['rot'][0] = -3
    return P

def lerp(A, B, w):
    if isinstance(A, dict): return {k: lerp(A[k], B[k], w) for k in A}
    return A + (B - A) * w

def hover(P, ph, amp=1.0):
    f = P['fk']; s = math.sin
    f['root']['loc'][2] += 0.028 * amp * s(ph)
    f['body']['rot'][0] += 1.4 * amp * s(ph - 0.7)
    f['head']['rot'][0] += 1.6 * amp * s(ph - 1.3); f['head']['rot'][1] += 1.0 * amp * s(ph - 0.4)
    f['hood']['rot'][0] += 3.5 * amp * s(ph - 2.0)
    for i, sd in enumerate('LR'):
        f['str.%s.1' % sd]['rot'][0] += -3 + 3.0 * amp * s(ph - 1.7 - 0.3 * i)
        f['str.%s.2' % sd]['rot'][0] += -3 + 4.5 * amp * s(ph - 2.4 - 0.3 * i)
        f['str.%s.1' % sd]['rot'][1] += 2.0 * amp * s(ph - 1.2 - 0.5 * i)
        f['thigh.' + sd]['rot'][0] += 4 * amp * s(ph - 1.6 - 0.5 * i)
        f['shin.' + sd]['rot'][0] += 6 * amp * s(ph - 2.3 - 0.5 * i)
        f['foot.' + sd]['rot'][0] += 5 * amp * s(ph - 2.8 - 0.5 * i)
    P['L']['t'][2] += 0.010 * amp * s(ph - 1.3); P['R']['t'][2] += 0.014 * amp * s(ph - 1.5)
    P['R']['t'][0] += -0.006 * amp * s(ph - 1.0)
    return P

def keys(f, pts):
    """pts: (frame, value[, ease]) ease in {'ss','in','out','back','lin'} applied arriving at that key."""
    if f <= pts[0][0]: return pts[0][1]
    for a, b in zip(pts[:-1], pts[1:]):
        if f <= b[0]:
            x = (f - a[0]) / (b[0] - a[0]); e = b[2] if len(b) > 2 else 'ss'
            if e == 'ss': x = x * x * (3 - 2 * x)
            elif e == 'in': x = x * x
            elif e == 'out': x = 1 - (1 - x) ** 2
            elif e == 'back': c1 = 1.70158; x = 1 + (c1 + 1) * (x - 1) ** 3 + c1 * (x - 1) ** 2
            return a[1] + (b[1] - a[1]) * x
    return pts[-1][1]

def blink_at(f, f0):
    seq = [1.0, 0.4, 0.06, 0.3, 0.75, 1.0]; i = int(round(f - f0))
    return seq[i] if 0 <= i < len(seq) else 1.0

def rest_mats(arm): return {b.name: b.matrix_local.copy() for b in arm.data.bones}

STATE = {}
def apply_pose(P, mouth='grin', frame=0, nframes=48, ex=None):
    ex = ex or {}; TIP, TDIR, TVIS = TOOLS[ex.get('tool', 'marker')]
    arm = bpy.data.objects['Rig']; pb = arm.pose.bones
    if 'rest' not in STATE: STATE['rest'] = rest_mats(arm)
    REST = STATE['rest']
    for b in pb: b.matrix_basis = Matrix()
    for name, d in P['fk'].items():
        R = REST[name].to_3x3(); Ri = R.inverted()
        D = Euler([math.radians(x) for x in d['rot']], 'XYZ').to_matrix()
        pb[name].rotation_quaternion = (Ri @ D @ R).to_quaternion()
        pb[name].location = Ri @ Vector(d['loc']); pb[name].scale = Vector(d['scale'])
    for s in 'LR':
        pb['eye.' + s].scale = (1, 1, P['blink'])
        ph = 2 * pi * frame / nframes; k = 0 if s == 'L' else 1.7
        fl = P['flame'] * (1 + 0.13 * math.sin(3 * ph + k) + 0.08 * math.sin(5 * ph + 2 * k + 1))
        fw = P['flamew'] * (1 + 0.06 * math.sin(4 * ph + k + 2))
        pb['flame.' + s].scale = (fw, max(fl, 0.001), fw) if fl > 0.02 else (0.001, 0.001, 0.001)
    bpy.context.view_layer.update()
    Wb = pb['body'].matrix @ REST['body'].inverted(); Wb3 = Wb.to_3x3()
    for s in 'LR':
        A = ARM[s]; sp = P[s]
        Sp = Wb @ (A['S'] + Vector(sp['sh'])); T0 = Wb @ Vector(sp['t'])
        pole = (Wb3 @ Vector(sp['pole'])).normalized()
        def solve(T):
            dv = T - Sp; st = max(1.0, min(sp.get('st', 1.0), dv.length / ((A['a'] + A['b']) * 0.97)))
            a_, b_ = A['a'] * st, A['b'] * st; Sy = Matrix.Diagonal((1, st, 1, 1))
            dist = max(min(dv.length, (a_ + b_) * 0.995), abs(a_ - b_) + 1e-3)
            dn = dv.normalized(); Te = Sp + dn * dist
            x = (a_ ** 2 - b_ ** 2 + dist ** 2) / (2 * dist); h = math.sqrt(max(a_ ** 2 - x * x, 1e-8))
            pp = (pole - pole.dot(dn) * dn).normalized()
            El = Sp + dn * x + pp * h; n = dn.cross(pp).normalized()
            Wu = frame_(Sp, El - Sp, n) @ Sy @ A['Fu'].inverted(); Wf = frame_(El, Te - El, n) @ Sy @ A['Ff'].inverted()
            Rh = A['Fh'].to_3x3(); Rf = (frame_(El, Te - El, n) @ A['Ff'].inverted()).to_3x3()
            Rot = Rf @ Rh @ Euler([math.radians(x) for x in sp['hrot']], 'XYZ').to_matrix() @ Rh.inverted()
            if s == 'L' and sp['aimk'] > 0:
                mdir = (Rot @ TDIR).normalized(); want = (Vector(sp['aim']) if ex.get('aimw') else Wb3 @ Vector(sp['aim'])).normalized()
                q = Quaternion().slerp(mdir.rotation_difference(want), sp['aimk']); Rot = q.to_matrix() @ Rot
            Wh = Matrix.Translation(Te) @ Rot.to_4x4() @ Matrix.Translation(-A['H'])
            return Wu, Wf, Wh
        T = T0
        if s == 'L' and sp['tipk'] > 1e-4:
            T2 = T0.copy(); want = Vector(sp['tipw'])
            for _ in range(12):
                Wh = solve(T2)[2]; T2 = T2 + (want - Wh @ TIP) * 0.9
            T = T0.lerp(T2, min(sp['tipk'], 1.0)) if sp['tipk'] <= 1 else T0 + (T2 - T0) * sp['tipk']
        Wu, Wf, Wh = solve(T)
        pb['upper.' + s].matrix = Wu @ REST['upper.' + s]; pb['fore.' + s].matrix = Wf @ REST['fore.' + s]
        pb['hand.' + s].matrix = Wh @ REST['hand.' + s]
        if s == 'L': STATE['tip'] = Wh @ TIP
    for k in MOUTHS:
        bpy.data.objects['Head_' + k].hide_render = (k != mouth)
    allv = set(sum((t[2] for t in TOOLS.values()), []))
    for n_ in allv: bpy.data.objects[n_].hide_render = n_ not in TVIS
    bg = bpy.data.objects['Bang']; bs = ex.get('bang', 0.0); bg.hide_render = bs <= 0.01
    Whd = pb['head'].matrix @ REST['head'].inverted()
    bg.matrix_world = Whd @ Matrix.Translation(Vector(ex.get('bangpos', (0.36, -0.05, 1.93)))) @ Matrix.Scale(max(bs, 0.01), 4)
    MAT_ = bpy.data.materials
    MAT_['Glow'].node_tree.nodes['E'].inputs['Strength'].default_value = 1.6 * P['glow']
    # sparks
    ph = frame / nframes
    for i in range(6):
        o = bpy.data.objects['Spark%d' % i]; s = 'LR'[i % 2]
        u = (ph * (1 + i % 2) + i * 0.37) % 1.0
        loc = NOZ[s] + Vector((0.03 * math.sin(i * 2.1 + u * 5), 0.03 * math.cos(i * 1.3 + u * 4), -0.06 - (0.38 * P['flame'] + 0.1) * u * (1.2 + 0.2 * (i % 3))))
        o.matrix_world = Wb @ Matrix.Translation(loc) @ Matrix.Scale(max(0.013 * (1 - u) ** 0.7 * (min(1.0, P['flame'] + 0.3) if P['flame'] > 0.05 else 0.0), 1e-5), 4)
    bpy.context.view_layer.update()

def frame_(pos, y, n): return frame(pos, y, n)

# ------------------------------------------------------------------ clips
def c_idle(f, N=48):
    P = hover(base_pose(), 2 * pi * f / N)
    P['blink'] = blink_at(f, 30)
    P['fk']['head']['rot'][2] += 2.0 * math.sin(2 * pi * f / N - 0.5)
    return P, 'grin'

CLIPS = {'idle': (c_idle, 48, True)}

def tip_px(res=320):
    sc = bpy.context.scene; v = world_to_camera_view(sc, sc.camera, STATE['tip'])
    return [round(v.x * res, 1), round((1 - v.y) * res, 1)]

def render_still(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)

def main():
    argv = sys.argv[sys.argv.index('--') + 1:]; mode = argv[0]
    if mode == 'build': build(); return
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    import clips  # noqa
    clips.register(sys.modules[__name__])
    if mode == 'still':
        clip, frames = argv[1], [int(x) for x in argv[2].split(',')]; res = int(argv[3]) if len(argv) > 3 else 480
        setup_render(res, 32); fn, N, loop = CLIPS[clip]
        os.makedirs(SCR + '/stills', exist_ok=True)
        for f in frames:
            r = fn(f); apply_pose(r[0], r[1], f, N, r[2] if len(r) > 2 else None)
            render_still('%s/stills/%s_%03d.png' % (SCR, clip, f))
    elif mode == 'turn':
        setup_render(int(argv[1]) if len(argv) > 1 else 640, 64)
        os.makedirs(SCR + '/turn', exist_ok=True)
        for i, yaw in enumerate((-24, 21, 66, 156)):  # front, 3/4, profile, back (camera az=-24)
            P, mouth = CLIPS['idle'][0](0); P['fk']['root']['rot'][2] = yaw
            apply_pose(P, mouth, 0, 48); render_still('%s/turn/t%d.png' % (SCR, i))
    elif mode == 'render':
        clip = argv[1]; fn, N, loop = CLIPS[clip]
        res = int(argv[2]) if len(argv) > 2 else 640; spp = int(argv[3]) if len(argv) > 3 else 48
        setup_render(res, spp); out = '%s/frames/%s' % (SCR, clip); os.makedirs(out, exist_ok=True)
        tips = []; t0 = time.time()
        for f in range(N):
            r = fn(f); apply_pose(r[0], r[1], f, N, r[2] if len(r) > 2 else None); tips.append(tip_px())
            render_still('%s/f_%03d.png' % (out, f))
        json.dump({'tips': tips, 'sec': time.time() - t0}, open(out + '/meta.json', 'w'))
        print('CLIP_DONE', clip, time.time() - t0)

if __name__ == '__main__':
    sys.path.insert(0, SCR)
    main()
