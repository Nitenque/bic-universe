"""Ajoute des ornements (géométrie + animation) à une variante de stylo.

Usage : python3 ornaments.py <style> in.glb out.glb
styles : frost | midnight | aurora | relic
"""
import sys, math, random, bpy, bmesh
from mathutils import Vector, Matrix, Euler

STYLE, SRC, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
random.seed(7)
TAU = math.tau
LOOP = 96  # 4 s à 24 i/s

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start, scene.frame_end = 1, LOOP + 1


# ---------- repères du stylo (axe long = Y Blender) ----------
def bbox(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    return (Vector([min(p[i] for p in pts) for i in range(3)]),
            Vector([max(p[i] for p in pts) for i in range(3)]))

meshes = [o for o in scene.objects if o.type == 'MESH']
mn, mx = bbox(meshes)
barrel = next(o for o in meshes if o.name.startswith("End Piece"))
top = next(o for o in meshes if o.name.startswith("Top Part"))
bmn, bmx = bbox([barrel]); tmn, tmx = bbox([top])
AX = Vector(((bmn.x + bmx.x) / 2, 0, (bmn.z + bmx.z) / 2))  # axe (x,z)
R = min(bmx.x - bmn.x, bmx.z - bmn.z) / 2                     # rayon du corps
RT = max(tmx.x - AX.x, AX.x - tmn.x, tmx.z - AX.z, AX.z - tmn.z)  # rayon max du haut (clip compris)
# sens : de la pointe (corps) vers le haut (mécanisme)
UP = 1 if (tmn.y + tmx.y) > (bmn.y + bmx.y) else -1
Y_TIP = bmn.y if UP == 1 else bmx.y
Y_TOP = mx.y if UP == 1 else mn.y
Y_JOIN = bmx.y if UP == 1 else bmn.y           # jonction corps / haut
L = abs(Y_TOP - Y_TIP)
CLIP = Vector((0, 0, 1)) if (tmx.z - AX.z) > (AX.z - tmn.z) else Vector((0, 0, -1))
print("R", R, "L", L, "UP", UP)

def P(t, r=0.0, ang=0.0):
    """Point à la fraction t (0 = pointe, 1 = haut), rayon r, angle ang autour de l'axe."""
    y = Y_TIP + UP * t * L
    return Vector((AX.x + r * math.cos(ang), y, AX.z + r * math.sin(ang)))

ROOT = bpy.data.objects.new("Ornaments", None)
scene.collection.objects.link(ROOT)


# ---------- matériaux ----------
def mat(name, color, metal=0.0, rough=0.4, emit=None, strength=0.0,
        transmission=0.0, ior=1.45, thin_film=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["IOR"].default_value = ior
    b.inputs["Transmission Weight"].default_value = transmission
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    if thin_film:
        b.inputs["Thin Film Thickness"].default_value = thin_film
        b.inputs["Thin Film IOR"].default_value = 1.3
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        m.surface_render_method = 'BLENDED'
    return m

GOLD   = mat("Or", (1.0, 0.72, 0.30), 1.0, 0.18)
GOLD_R = mat("Or rose", (1.0, 0.55, 0.42), 1.0, 0.2)
DIAM   = mat("Diamant", (1, 1, 1), 0.0, 0.0, transmission=1.0, ior=2.4)
RUBY   = mat("Rubis", (0.9, 0.02, 0.08), 0.0, 0.05, emit=(1, 0.05, 0.15), strength=1.5, transmission=0.6, ior=1.77)
EMER   = mat("Emeraude", (0.02, 0.8, 0.3), 0.0, 0.05, emit=(0.1, 1, 0.4), strength=1.2, transmission=0.6, ior=1.6)
SAPH   = mat("Saphir", (0.05, 0.2, 1.0), 0.0, 0.05, emit=(0.2, 0.4, 1), strength=1.2, transmission=0.6, ior=1.77)
ICE    = mat("Glace", (0.75, 0.93, 1.0), 0.0, 0.08, emit=(0.4, 0.8, 1), strength=0.6, transmission=0.9, ior=1.31)
SNOW   = mat("Givre", (0.9, 0.97, 1.0), 0.0, 0.9, emit=(0.6, 0.9, 1), strength=2.0)
HALO   = mat("Halo", (1, 0.85, 0.4), 1.0, 0.1, emit=(1, 0.8, 0.3), strength=6.0)
STAR   = mat("Etoile", (1, 0.95, 0.7), 0.0, 0.3, emit=(1, 0.9, 0.5), strength=8.0)
FEATH  = mat("Plume", (1, 0.97, 0.9), 0.3, 0.35, emit=(1, 0.85, 0.5), strength=0.4)
PINK   = mat("Anneau rose", (1, 0.4, 0.8), 0.0, 0.2, emit=(1, 0.3, 0.8), strength=5.0)
CYAN   = mat("Anneau cyan", (0.3, 1, 0.95), 0.0, 0.2, emit=(0.2, 1, 0.9), strength=5.0)
PRISM  = mat("Prisme", (1, 1, 1), 0.0, 0.0, transmission=1.0, ior=1.9, thin_film=450)


# ---------- primitives ----------
def add(obj, m, parent=ROOT):
    obj.data.materials.append(m)
    obj.parent = parent
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj

def new_mesh(name, build):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new(); build(bm); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o

def empty(name, loc, parent=ROOT):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    e.parent = parent; e.location = loc
    return e

def torus(name, center, major, minor, m, rot=(0, 0, 0), parent=ROOT, seg=64):
    def b(bm):
        bmesh.ops.create_circle(bm, segments=8, radius=minor)
        for v in bm.verts: v.co.x += major
        bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], axis=(0, 0, 1),
                       steps=seg, angle=TAU, cent=(0, 0, 0))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=minor * 0.01)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
    o = new_mesh(name, b)
    # le cercle de base est dans XZ (axe = Y = axe du stylo)
    for v in o.data.vertices: pass
    o.location = center; o.rotation_euler = rot
    return add(o, m, parent)

def band(t, m, thick=0.0016, extra=0.0006):
    """Bague collée au corps à la fraction t."""
    return torus(f"Bague {t:.2f}", P(t), R + extra, thick, m)

def gem(name, loc, size, m, direction=None, parent=ROOT, facets=8):
    """Gemme taille brillant (couronne + pavillon)."""
    def b(bm):
        top = [bm.verts.new((size * 0.6 * math.cos(a), size * 0.6 * math.sin(a), size * 0.35))
               for a in (i * TAU / facets for i in range(facets))]
        mid = [bm.verts.new((size * math.cos(a), size * math.sin(a), 0))
               for a in (i * TAU / facets + TAU / facets / 2 for i in range(facets))]
        tip = bm.verts.new((0, 0, -size * 1.1))
        bm.faces.new(top)
        for i in range(facets):
            j = (i + 1) % facets
            bm.faces.new((top[i], mid[i], top[j]))
            bm.faces.new((top[j], mid[i], mid[j]))
            bm.faces.new((mid[i], tip, mid[j]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = new_mesh(name, b)
    o.location = loc
    if direction is not None:
        o.rotation_euler = Vector(direction).to_track_quat('Z', 'Y').to_euler()
    o.data.materials.append(m); o.parent = parent  # facettes nettes : pas de lissage
    return o

def star(name, loc, size, m, parent=ROOT):
    """Étoile scintillante à 4 branches (octaèdre étiré)."""
    def b(bm):
        s, w = size, size * 0.18
        pts = [(s, 0, 0), (-s, 0, 0), (0, s, 0), (0, -s, 0), (0, 0, w * 2), (0, 0, -w * 2)]
        vs = [bm.verts.new(p) for p in pts]
        ring = [vs[0], vs[2], vs[1], vs[3]]
        # pincer les branches : sommets intermédiaires proches du centre
        mids = []
        for i in range(4):
            a, c = Vector(ring[i].co), Vector(ring[(i + 1) % 4].co)
            mids.append(bm.verts.new(((a + c) * 0.5).normalized() * w))
        loop = []
        for i in range(4): loop += [ring[i], mids[i]]
        for i in range(8):
            j = (i + 1) % 8
            bm.faces.new((loop[i], loop[j], vs[4]))
            bm.faces.new((loop[j], loop[i], vs[5]))
    o = new_mesh(name, b)
    o.location = loc
    o.data.materials.append(m); o.parent = parent
    return o

def shard(name, base, direction, length, width, m, parent=ROOT):
    """Cristal de glace : prisme hexagonal pointu."""
    def b(bm):
        r = width
        bot = [bm.verts.new((r * math.cos(a), r * math.sin(a), 0)) for a in (i * TAU / 6 for i in range(6))]
        mid = [bm.verts.new((r * math.cos(a), r * math.sin(a), length * 0.7)) for a in (i * TAU / 6 for i in range(6))]
        tip = bm.verts.new((0, 0, length))
        bm.faces.new(bot[::-1])
        for i in range(6):
            j = (i + 1) % 6
            bm.faces.new((bot[i], bot[j], mid[j], mid[i]))
            bm.faces.new((mid[i], mid[j], tip))
    o = new_mesh(name, b)
    o.location = base
    o.rotation_euler = Vector(direction).to_track_quat('Z', 'Y').to_euler()
    o.data.materials.append(m); o.parent = parent
    return o

def helix(name, t0, t1, turns, r, thick, m, phase=0.0):
    """Filigrane en spirale autour du corps."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('POLY'); n = int(turns * 48)
    sp.points.add(n - 1)
    for i in range(n):
        f = i / (n - 1)
        p = P(t0 + (t1 - t0) * f, r, phase + f * turns * TAU)
        sp.points[i].co = (*p, 1)
    cu.bevel_depth = thick; cu.bevel_resolution = 2
    o = bpy.data.objects.new(name, cu); scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.view_layer.objects.active
    o.data.materials.append(m); o.parent = ROOT
    o.select_set(False)
    return o


# ---------- animation ----------
def spin(o, axis='Y', turns=1, phase=0.0):
    i = 'XYZ'.index(axis)
    r = list(o.rotation_euler); r[i] = phase; o.rotation_euler = r
    o.keyframe_insert("rotation_euler", index=i, frame=1)
    r[i] = phase + turns * TAU; o.rotation_euler = r
    o.keyframe_insert("rotation_euler", index=i, frame=LOOP + 1)
    for fc in o.animation_data.action.fcurves if hasattr(o.animation_data.action, "fcurves") else []:
        for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    linear(o)

def linear(o):
    act = o.animation_data.action
    curves = []
    if hasattr(act, "fcurves"):
        curves = act.fcurves
    else:  # Blender 4.4+ : actions par couches
        for layer in act.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    curves += list(cb.fcurves)
    for fc in curves:
        for k in fc.keyframe_points: k.interpolation = 'LINEAR'

def wave(o, path, index, base, amp, cycles=1, phase=0.0, steps=12):
    """Oscillation sinusoïdale bouclée."""
    for s in range(steps + 1):
        f = 1 + s * LOOP / steps
        v = base + amp * math.sin(phase + cycles * TAU * s / steps)
        val = list(getattr(o, path)); val[index] = v; setattr(o, path, val)
        o.keyframe_insert(path, index=index, frame=f)

def twinkle(o, phase, cycles=2, lo=0.3, hi=1.0, steps=12):
    for s in range(steps + 1):
        f = 1 + s * LOOP / steps
        k = lo + (hi - lo) * (0.5 + 0.5 * math.sin(phase + cycles * TAU * s / steps))
        o.scale = (k, k, k)
        o.keyframe_insert("scale", frame=f)


# ---------- ornements composés ----------
def sparkles(n, m, spread, size, t_range=(0.0, 1.05)):
    for i in range(n):
        t = random.uniform(*t_range); ang = random.uniform(0, TAU)
        r = R + random.uniform(spread * 0.4, spread)
        s = star(f"Etoile {i}", P(t, r, ang), size * random.uniform(0.6, 1.3), m)
        s.rotation_euler = (random.uniform(0, TAU), random.uniform(0, TAU), 0)
        twinkle(s, random.uniform(0, TAU), cycles=random.choice((1, 2)))
        spin(s, 'Z', turns=random.choice((1, -1)))

def crown(t, m, gems, rc=None):
    base = P(t)
    rc = rc or R * 1.25
    K = rc / (R * 1.25)
    c = empty("Couronne", base)
    torus("Couronne anneau bas", Vector((0, 0, 0)), rc, R * 0.16, m, parent=c)
    torus("Couronne anneau haut", Vector((0, UP * R * 0.45, 0)), rc, R * 0.1, m, parent=c)
    n = 8
    for i in range(n):
        a = i * TAU / n
        dirv = Vector((math.cos(a), 0, math.sin(a)))
        # pointe de couronne qui s'évase vers le haut
        tipdir = (Vector((0, UP, 0)) * 1.0 + dirv * 0.25).normalized()
        s = shard(f"Couronne pointe {i}", dirv * rc * 0.98, tipdir, R * 1.9 * K, R * 0.26 * K, m, parent=c)
        g = gems[i % len(gems)]
        gem(f"Couronne gemme {i}", dirv * rc * 0.98 + tipdir * R * 2.0 * K, R * 0.25, g, direction=-tipdir, parent=c)
        gem(f"Couronne cabochon {i}", dirv * rc * 1.1 + Vector((0, UP * R * 0.22, 0)),
            R * 0.17, gems[(i + 1) % len(gems)], direction=-dirv, parent=c)
    return c

def halo(t, m, radius, tilt=0.25):
    h = empty("Halo pivot", P(t))
    h.rotation_euler = (tilt, 0, tilt * 0.6)
    ring = torus("Halo", Vector((0, 0, 0)), radius, R * 0.12, m, parent=h)
    wave(h, "location", 1, h.location.y, UP * R * 0.25, cycles=1)
    spin(ring, 'Y', turns=1)
    return h

def wings(t, m):
    root = empty("Ailes", P(t, R * 0.9, math.atan2(-CLIP.z, 0) if False else 0))
    # les ailes partent des deux côtés (±X) du stylo, perpendiculaires au clip
    for side in (1, -1):
        w = empty(f"Aile {side}", Vector((side * R * 0.2, 0, 0)), parent=root)
        nfeath = 9
        for i in range(nfeath):
            f = i / (nfeath - 1)
            length = R * (7.5 - 4.0 * f)
            ang = math.radians(-35 + 80 * f) * UP     # éventail vers la pointe
            def b(bm, length=length):
                bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=1)
                for v in bm.verts:
                    v.co.x = (v.co.x + 1) * 0.5 * length
                    v.co.y *= R * 1.15
                    v.co.z *= R * 0.12
                    # extrémité effilée
                    k = v.co.x / length
                    v.co.y *= (1 - k ** 4) ** 0.5 * (0.55 + 0.45 * math.sin(math.pi * min(1, 0.3 + k * 0.9)))
            fe = new_mesh(f"Plume {side} {i}", b)
            fe.parent = w
            fe.location = (0, UP * -i * R * 0.4, side * 0.0 + (i % 2) * R * 0.05)
            fe.rotation_euler = (0, 0, side * 0 + (math.pi if side < 0 else 0) + (-ang if side > 0 else ang))
            add(fe, m, parent=w)
        # battement d'aile
        wave(w, "rotation_euler", 1, 0, side * math.radians(22), cycles=2)
    return root

def orbit_ring(name, t, radius, m, tilt, turns, phase=0.0):
    piv = empty(name + " pivot", P(t))
    piv.rotation_euler = tilt
    ring = torus(name, Vector((0, 0, 0)), radius, R * 0.07, m, parent=piv)
    # petite perle qui court sur l'anneau
    bead = gem(name + " perle", Vector((radius, 0, 0)), R * 0.2, PRISM, parent=ring)
    spin(ring, 'Y', turns=turns, phase=phase)
    return piv


# ---------- styles ----------
if STYLE == "frost":           # RARE : du givre qui pousse sur le corps
    for i in range(22):
        t = random.uniform(0.05, 0.62); ang = random.uniform(0, TAU)
        d = Vector((math.cos(ang), random.uniform(-0.6, 0.6) * UP, math.sin(ang))).normalized()
        shard(f"Cristal {i}", P(t, R * 0.85, ang), d, R * random.uniform(0.7, 1.9), R * random.uniform(0.12, 0.22), ICE)
    for t in (0.02, 0.66):
        band(t, ICE, thick=R * 0.12)
    sparkles(8, SNOW, R * 2.2, R * 0.35, (0.0, 0.7))

elif STYLE == "midnight":      # EPIC : bijou noir et or
    helix("Filigrane A", 0.04, 0.63, 3, R + R * 0.03, R * 0.06, GOLD)
    helix("Filigrane B", 0.04, 0.63, 3, R + R * 0.03, R * 0.06, GOLD, phase=math.pi)
    for t in (0.02, 0.33, 0.645):
        band(t, GOLD, thick=R * 0.1)
    for i, t in enumerate((0.17, 0.48)):
        for k in range(6):
            ang = k * TAU / 6 + i * TAU / 12
            gem(f"Diamant corps {i}-{k}", P(t, R * 1.05, ang), R * 0.3, DIAM, direction=-Vector((math.cos(ang), 0, math.sin(ang))))
    big = gem("Gros diamant", P(1.0, 0) + Vector((0, UP * R * 0.9, 0)), R * 1.1, DIAM, direction=(0, -UP, 0))
    torus("Serti", P(1.0) + Vector((0, UP * R * 0.6, 0)), R * 0.9, R * 0.12, GOLD)
    spin(big, 'Z', turns=1)
    sparkles(6, STAR, R * 2.5, R * 0.3, (0.0, 1.05))

elif STYLE == "aurora":        # EPIC : anneaux orbitaux fluo + prisme
    orbit_ring("Orbite rose", 0.35, R * 2.6, PINK, (0.5, 0, 0.3), 1)
    orbit_ring("Orbite cyan", 0.35, R * 3.1, CYAN, (-0.4, 0, -0.5), -1, phase=1.0)
    p = gem("Prisme", P(1.0) + Vector((0, UP * R * 1.2, 0)), R * 1.1, PRISM, direction=(0, -UP, 0), facets=6)
    spin(p, 'Z', turns=1)
    wave(p, "location", 1, p.location.y, UP * R * 0.3, cycles=2)
    sparkles(14, STAR, R * 3.2, R * 0.3)

elif STYLE == "relic":         # LEGENDARY : couronne, halo, ailes, gemmes, tout.
    helix("Gravure A", 0.04, 0.64, 4, R + R * 0.02, R * 0.05, GOLD_R)
    helix("Gravure B", 0.04, 0.64, 4, R + R * 0.02, R * 0.05, GOLD_R, phase=math.pi)
    for t in (0.02, 0.2, 0.42, 0.655):
        band(t, GOLD, thick=R * 0.13)
    gems = [RUBY, EMER, SAPH]
    for i in range(12):   # gemmes serties tout autour du corps
        t = 0.08 + (i // 4) * 0.2 + 0.05; ang = (i % 4) * TAU / 4 + (i // 4) * 0.4
        gem(f"Gemme {i}", P(t, R * 1.06, ang), R * 0.24, gems[i % 3], direction=-Vector((math.cos(ang), 0, math.sin(ang))))
    crown(0.955, GOLD, gems, rc=RT * 1.08)
    halo(1.0 + R * 3.2 / L, HALO, RT * 1.6)
    wings(0.74, FEATH)
    sparkles(18, STAR, R * 4.0, R * 0.35, (-0.05, 1.1))
else:
    raise SystemExit("style inconnu")

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True,
                          export_animation_mode='SCENE', export_force_sampling=True,
                          export_frame_range=True, export_def_bones=False)
print("exported", OUT)
