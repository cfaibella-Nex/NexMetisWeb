"""
Nexmetis Core — seqüència prerenderitzada per a la web (Blender 5.2, Cycles).

Construeix des de zero un nucli de vidre octogonal amb 5 pisos (un per servei)
que s'il·luminen quan la càmera hi passa, fragments de vidre que cauen al
voltant i una boira lleugera perquè la llum es vegi. Renderitza la baixada de
la càmera frame a frame i desa, al costat de les imatges, un frames.json amb la
posició a pantalla de cada pis (per a les cotes de la web) i l'eix del nucli
(per al retall vertical del mòbil).

Ús (des d'una consola):
  blender -b -P nexmetis_core.py -- preview     ← ràpid, per revisar (≈5-10 min)
  blender -b -P nexmetis_core.py -- final       ← definitiu (≈1-2 h amb GPU)
  blender -b -P nexmetis_core.py -- still 120   ← un sol frame, qualitat final
  blender    -P nexmetis_core.py -- scene       ← obre l'escena a Blender sense renderitzar

Les imatges surten a la mateixa carpeta que aquest fitxer, a render-<mode>/.
"""
import bpy, bmesh, math, os, sys, json, random
from mathutils import Vector, Matrix

# ───────────────────────── configuració ─────────────────────────
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
MODE = ARGS[0] if ARGS else 'preview'
STILL = int(ARGS[1]) if MODE == 'still' and len(ARGS) > 1 else 120
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
OUT = os.path.join(HERE, 'render-' + ('final' if MODE in ('final', 'still') else MODE))

INTRO = 36                     # frames del titular (càmera a dalt, mirant l'entrada)
DESC = 180                     # frames de la baixada pels 5 pisos
N = INTRO + DESC               # 216 frames
FLOORS = [2.4, 1.2, 0.0, -1.2, -2.4]   # alçada de cada pis (Z)
R = 1.25                       # radi del nucli
TOP, BOT = 3.35, -3.35         # extrems del nucli

Q = {
    'preview': dict(res=(960, 540), samples=24, step=3, pct=100),
    'final':   dict(res=(1920, 1080), samples=160, step=1, pct=100),
    'still':   dict(res=(1920, 1080), samples=160, step=1, pct=100),
    'scene':   dict(res=(1920, 1080), samples=64, step=1, pct=50),
    'test':    dict(res=(480, 270), samples=10, step=1, pct=100),
    'look':    dict(res=(960, 540), samples=64, step=1, pct=100),
}[MODE]

BLUE = (0.18, 0.545, 1.0)
CYAN = (0.50, 0.77, 1.0)
random.seed(7)

# ───────────────────────── utilitats ─────────────────────────
def setin(node, names, value):
    """Assigna el primer socket que existeixi (els noms canvien entre versions)."""
    for n in names if isinstance(names, (list, tuple)) else [names]:
        if n in node.inputs:
            node.inputs[n].default_value = value
            return node.inputs[n]
    return None

def principled(name, **kw):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes.get('Principled BSDF')
    setin(p, 'Base Color', kw.get('color', (0.8, 0.85, 0.9, 1)))
    setin(p, 'Metallic', kw.get('metal', 0.0))
    setin(p, 'Roughness', kw.get('rough', 0.05))
    setin(p, 'IOR', kw.get('ior', 1.45))
    setin(p, ['Transmission Weight', 'Transmission'], kw.get('trans', 0.0))
    if 'film' in kw:
        setin(p, 'Thin Film Thickness', kw['film'])
        setin(p, 'Thin Film IOR', 1.33)
    if 'coat' in kw:
        setin(p, ['Coat Weight', 'Clearcoat'], kw['coat'])
    if 'emit' in kw:
        setin(p, ['Emission Color', 'Emission'], (*kw['emit'], 1))
        setin(p, 'Emission Strength', kw.get('emit_s', 1.0))
    return m

def emission(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    setin(em, 'Color', (*color, 1))
    setin(em, 'Strength', strength)
    nt.links.new(em.outputs[0], out.inputs['Surface'])
    return m, em

def link(obj, coll):
    for c in obj.users_collection:
        c.objects.unlink(obj)
    coll.objects.link(obj)

def mesh_obj(name, bm, mat, coll):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    if mat:
        ob.data.materials.append(mat)
    for p in ob.data.polygons:
        p.use_smooth = False
    return ob

def bevel(ob, w, seg=3):
    m = ob.modifiers.new('Bevel', 'BEVEL')
    m.width = w
    m.segments = seg
    m.limit_method = 'ANGLE'
    return m

# ───────────────────────── escena neta ─────────────────────────
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = 'NexmetisCore'
coll = bpy.data.collections.new('Core')
sc.collection.children.link(coll)
sc.frame_start, sc.frame_end = 1, N

# ───────────────────────── materials ─────────────────────────
GLASS = principled('Vidre nucli', color=(0.86, 0.93, 1.0, 1), rough=0.015, ior=1.47, trans=1.0, film=320.0, coat=0.0)
SHARD = principled('Vidre fragments', color=(0.9, 0.95, 1.0, 1), rough=0.02, ior=1.5, trans=1.0, film=480.0)
PLATE = principled('Vidre pis', color=(0.55, 0.72, 1.0, 1), rough=0.22, ior=1.45, trans=1.0, film=260.0)
METAL = principled('Metall', color=(0.03, 0.04, 0.06, 1), metal=1.0, rough=0.34)
SHAFT, SHAFT_EM = emission('Eix de llum', CYAN, 1.0)
CAPM = principled('Tapa', color=(0.02, 0.025, 0.035, 1), metal=0.6, rough=0.55)

# ───────────────────────── el nucli ─────────────────────────
# prisma octogonal amb les arestes bisellades: el bisell és el que fa brillar el vidre
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=R, radius2=R, depth=TOP - BOT)
core = mesh_obj('Nucli', bm, GLASS, coll)
core.location.z = (TOP + BOT) / 2
core.rotation_euler.z = math.pi / 8
bevel(core, 0.045, 4)

# tapes metàl·liques a dalt i a baix
for z, h in ((TOP + 0.06, 0.12), (BOT - 0.06, 0.12)):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=R + 0.07, radius2=R + 0.07, depth=h)
    cap = mesh_obj('Tapa', bm, CAPM, coll)
    cap.location.z = z
    cap.rotation_euler.z = math.pi / 8
    bevel(cap, 0.02, 2)

# ───────────────────────── els 5 pisos ─────────────────────────
floor_em = []   # nodes d'emissió de cada pis, per animar-los
floor_lights = []
for k, z in enumerate(FLOORS):
    # placa de vidre esmerilat
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=R - 0.06, radius2=R - 0.06, depth=0.035)
    pl = mesh_obj('Pis %d' % (k + 1), bm, PLATE, coll)
    pl.location.z = z
    pl.rotation_euler.z = math.pi / 8
    bevel(pl, 0.012, 2)
    # anell de llum al cantell i canals radials: s'encenen quan la càmera hi passa
    mat, em = emission('Llum pis %d' % (k + 1), BLUE if k % 2 == 0 else CYAN, 0.4)
    floor_em.append(em)
    bpy.ops.mesh.primitive_torus_add(major_radius=R - 0.1, minor_radius=0.02, major_segments=96, minor_segments=8, location=(0, 0, z + 0.03))
    ring = bpy.context.active_object
    ring.name = 'Anell %d' % (k + 1)
    ring.data.materials.append(mat)
    link(ring, coll)
    nb = 16 if k % 2 == 0 else 24
    for i in range(nb):
        a = i * 2 * math.pi / nb + k * 0.21
        r0, r1 = 0.22, R - 0.18
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bar = mesh_obj('Canal', bm, mat, coll)
        bar.scale = ((r1 - r0) / 2 * (0.55 + 0.45 * random.random()), 0.009, 0.009)
        rc = r0 + bar.scale.x
        bar.location = (math.cos(a) * rc, math.sin(a) * rc, z + 0.026)
        bar.rotation_euler.z = a
    # nus central
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.16, depth=0.09, location=(0, 0, z))
    hub = bpy.context.active_object
    hub.name = 'Nus %d' % (k + 1)
    hub.data.materials.append(METAL)
    link(hub, coll)
    # anell metàl·lic exterior que marca el pis des de fora
    bpy.ops.mesh.primitive_torus_add(major_radius=R + 0.05, minor_radius=0.018, major_segments=8, minor_segments=6, location=(0, 0, z))
    band = bpy.context.active_object
    band.rotation_euler.z = math.pi / 8
    band.data.materials.append(METAL)
    link(band, coll)

# ───────────────────────── fragments de vidre ─────────────────────────
# Cauen i giren amb drivers d'expressió simple (no cal executar Python a Blender)
shard_coll = bpy.data.collections.new('Fragments')
sc.collection.children.link(shard_coll)
NS = 150
for i in range(NS):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=0, radius=1.0)
    for v in bm.verts:
        v.co *= 0.45 + 0.9 * random.random()
    sh = mesh_obj('Fragment', bm, SHARD, shard_coll)
    s = 0.04 + 0.13 * random.random() ** 1.6
    sh.scale = (s * (0.6 + random.random()), s * 0.08, s * (0.8 + 1.2 * random.random()))
    a = random.random() * 2 * math.pi
    rr = 1.9 + 2.3 * random.random() ** 0.8
    z0 = BOT - 1.5 + random.random() * (TOP - BOT + 4.5)
    sh.location = (math.cos(a) * rr, math.sin(a) * rr, z0)
    v = 0.004 + 0.006 * random.random()          # caiguda per frame
    d = sh.driver_add('location', 2).driver
    d.type = 'SCRIPTED'
    d.expression = '%.3f - frame * %.4f' % (z0, v)
    for ax in range(3):
        rd = sh.driver_add('rotation_euler', ax).driver
        rd.type = 'SCRIPTED'
        rd.expression = '%.3f + frame * %.4f' % (random.random() * 6.28, (random.random() - 0.5) * 0.03)

# ───────────────────────── món, boira i llums ─────────────────────────
world = bpy.data.worlds.new('Fons')
sc.world = world
world.use_nodes = True
wn = world.node_tree.nodes
wl = world.node_tree.links
bg = wn.get('Background')
setin(bg, 'Color', (0.0015, 0.003, 0.008, 1))
setin(bg, 'Strength', 1.0)
vol = wn.new('ShaderNodeVolumePrincipled')
setin(vol, 'Density', 0.003)
setin(vol, 'Color', (0.75, 0.86, 1.0, 1))
setin(vol, 'Anisotropy', 0.65)
wl.new(vol.outputs[0], wn.get('World Output').inputs['Volume'])

def area(name, loc, rot, size, color, energy, shape='RECTANGLE', size_y=None):
    L = bpy.data.lights.new(name, 'AREA')
    L.shape = shape
    L.size = size
    if size_y:
        L.size_y = size_y
    L.color = color
    L.energy = energy
    ob = bpy.data.objects.new(name, L)
    coll.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = rot
    return ob

# clau freda a dalt a l'esquerra, contres blaus darrere, i un feix de llum de dalt
area('Clau', (-4.5, -3.5, 6.0), (math.radians(50), 0, math.radians(-50)), 4.0, (0.80, 0.90, 1.0), 260)
area('Contra A', (4.0, 4.5, 1.5), (math.radians(80), 0, math.radians(140)), 2.0, BLUE, 2400, 'RECTANGLE', 7.0)
area('Contra B', (-4.5, 4.0, -1.0), (math.radians(80), 0, math.radians(-140)), 2.0, CYAN, 1500, 'RECTANGLE', 7.0)
# tires de llum altes darrere el nucli: el vidre les reflecteix com a ratlles de neó
for i, (x, y, c) in enumerate(((-2.6, 3.4, BLUE), (2.9, 2.6, CYAN), (0.4, 4.2, BLUE))):
    a = math.atan2(-y, -x)
    area('Tira %d' % i, (x, y, 0.0), (math.radians(90), 0, a + math.pi / 2), 0.25, c, 300, 'RECTANGLE', 9.0)
spot = bpy.data.lights.new('Feix', 'SPOT')
spot.energy = 1400
spot.color = CYAN
spot.spot_size = math.radians(16)
spot.spot_blend = 0.6
spot_ob = bpy.data.objects.new('Feix', spot)
coll.objects.link(spot_ob)
spot_ob.location = (0, 0, 9.5)

# ───────────────────────── càmera ─────────────────────────
cam_data = bpy.data.cameras.new('Camera')
cam_data.lens = 35
cam_data.sensor_width = 36
cam_data.dof.use_dof = True
cam_data.dof.aperture_fstop = 2.8
cam = bpy.data.objects.new('Camera', cam_data)
coll.objects.link(cam)
sc.camera = cam
target = bpy.data.objects.new('Mira', None)
coll.objects.link(target)
tc = cam.constraints.new('TRACK_TO')
tc.target = target
tc.track_axis = 'TRACK_NEGATIVE_Z'
tc.up_axis = 'UP_Y'

def sstep(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
def mix(a, b, t):
    return a + (b - a) * t

def camera_at(f):
    """El mateix recorregut que la turbina de la web, en eixos de Blender (Z amunt).
    intro: la càmera baixa des de dalt mirant l'entrada; descens: lineal (la web
    hi posa les aturades a cada pis remapejant el scroll)."""
    intro = sstep(0, 1, min(1, (f - 1) / (INTRO - 1)))
    D = max(0.0, min(1.0, (f - INTRO) / (DESC - 1))) if f > INTRO else 0.0
    tY = mix(4.4, FLOORS[0], intro) + (mix(FLOORS[0], FLOORS[4], D) - FLOORS[0])
    lift = mix(3.4, mix(1.3, 0.85, D), intro)
    ang = 0.55 + D * 2.4 + intro * 0.35
    rad = mix(8.8, mix(8.0, 7.2, D), intro)
    ro = Vector((math.cos(ang) * rad, math.sin(ang) * rad, tY + lift))
    look = Vector((0, 0, tY - 0.15))
    # a la baixada el nucli es desplaça a la dreta del quadre: el text va a l'esquerra
    fwd = (look - ro).normalized()
    right = fwd.cross(Vector((0, 0, 1))).normalized()
    off = sstep(0, 0.12, D) * 1.25
    look = look - right * off
    return ro, look, tY, D, intro

# ───────────────────────── animació ─────────────────────────
for f in range(1, N + 1):
    ro, look, tY, D, intro = camera_at(f)
    cam.location = ro
    cam.keyframe_insert('location', frame=f)
    target.location = look
    target.keyframe_insert('location', frame=f)
    # enfocament al pis on som
    cam_data.dof.focus_distance = (ro - Vector((0, 0, tY))).length - R * 0.6
    cam_data.dof.keyframe_insert('focus_distance', frame=f)
    for k, z in enumerate(FLOORS):
        act = math.exp(-((tY - z) / 0.55) ** 2) * sstep(0.0, 0.08, D) if f > INTRO else 0.0
        floor_em[k].inputs['Strength'].default_value = 0.10 + 22.0 * act
        floor_em[k].inputs['Strength'].keyframe_insert('default_value', frame=f)
    SHAFT_EM.inputs['Strength'].default_value = 0.6 + 0.9 * intro
    SHAFT_EM.inputs['Strength'].keyframe_insert('default_value', frame=f)

# ───────────────────────── render ─────────────────────────
sc.render.engine = 'CYCLES'
cy = sc.cycles
cy.samples = Q['samples']
cy.use_adaptive_sampling = True
cy.adaptive_threshold = 0.02
cy.use_denoising = True
try:
    cy.denoiser = 'OPENIMAGEDENOISE'
except Exception:
    pass
cy.max_bounces = 16
cy.transmission_bounces = 14
cy.glossy_bounces = 6
cy.transparent_max_bounces = 16
cy.volume_bounces = 1
cy.caustics_reflective = False
cy.caustics_refractive = False
cy.blur_glossy = 1.0
try:
    cy.volume_step_rate = 4.0
except Exception:
    pass
sc.render.resolution_x, sc.render.resolution_y = Q['res']
sc.render.resolution_percentage = Q['pct']
sc.render.film_transparent = False
sc.render.use_motion_blur = False
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGB'
sc.render.image_settings.color_depth = '8'
try:
    sc.view_settings.view_transform = 'Khronos PBR Neutral'
except Exception:
    pass
sc.view_settings.exposure = 0.0

# GPU si n'hi ha (OptiX > CUDA > HIP > oneAPI > Metal); si no, CPU
def use_gpu():
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
    except Exception:
        return 'CPU'
    for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            devs = [d for d in prefs.devices if d.type == kind]
            if devs:
                for d in prefs.devices:
                    d.use = d.type == kind
                sc.cycles.device = 'GPU'
                return kind + ': ' + ', '.join(d.name for d in devs)
        except Exception:
            continue
    sc.cycles.device = 'CPU'
    return 'CPU'

# ───────────────────────── posicions a pantalla per a la web ─────────────────────────
def export_json(frames):
    from bpy_extras.object_utils import world_to_camera_view
    data = {'frames': len(frames), 'intro': INTRO, 'desc': DESC, 'res': list(Q['res']), 'floors': FLOORS, 'items': []}
    for f in frames:
        sc.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        ce = cam.evaluated_get(dg)
        mw = ce.matrix_world
        right = (mw.to_3x3() @ Vector((1, 0, 0))).normalized()
        anchors = []
        for z in FLOORS:
            p = Vector((-right.x, -right.y, 0)).normalized() * R + Vector((0, 0, z))
            v = world_to_camera_view(sc, ce, p)
            anchors.append([round(v.x, 4), round(1 - v.y, 4), round(v.z, 3)])
        ax = world_to_camera_view(sc, ce, Vector((0, 0, camera_at(f)[2])))
        data['items'].append({'f': f, 'a': anchors, 'axis': round(ax.x, 4)})
    with open(os.path.join(OUT, 'frames.json'), 'w') as fh:
        json.dump(data, fh, separators=(',', ':'))

if MODE == 'scene':
    print('Escena creada. No es renderitza (mode scene).')
else:
    os.makedirs(OUT, exist_ok=True)
    dev = use_gpu()
    print('[Nexmetis Core] mode=%s · %dx%d · %d samples · %s' % (MODE, Q['res'][0], Q['res'][1], Q['samples'], dev))
    frames = [STILL] if MODE == 'still' else list(range(1, N + 1, Q['step']))
    if MODE == 'look':
        frames = [int(a) for a in ARGS[1:]] or [110]
    if MODE == 'test':
        frames = [1, 30, 60, 110, 160, 214]
    export_json(list(range(1, N + 1)))
    import time
    t0 = time.time()
    for i, f in enumerate(frames):
        sc.frame_set(f)
        sc.render.filepath = os.path.join(OUT, '%04d.png' % f)
        bpy.ops.render.render(write_still=True)
        el = time.time() - t0
        print('[Nexmetis Core] frame %d (%d/%d) · %.0fs · queden ~%.0f min' % (f, i + 1, len(frames), el, el / (i + 1) * (len(frames) - i - 1) / 60))
    print('[Nexmetis Core] fet: %s' % OUT)
