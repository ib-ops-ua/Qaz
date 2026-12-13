"""Blender 4.3, run from the repo root with blender -b -t 8 -P tools/miniatures.py.
Each of the first two rows of themes uses 15 IDs from the generator.
Orthographic, transparent cells let both clients use the same small texture.
"""
import bpy as b
from math import sin, cos, tau
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
red, pink, gold, green, lime, blue, purple, cream, brown, black, steel, orange = (
    'f62236','ff4686','ffbf19','39ad42','90db32','1588f3','8045ce','fff3d1',
    '883e21','22334b','a2c2dc','ff7615')
mats = {}


def part(kind, x, y, z, w, h, d, c, angle=0, bevel=.08):
    if kind == 'orb':
        b.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=18, radius=.5)
    elif kind == 'ring':
        b.ops.mesh.primitive_torus_add(major_radius=.35, minor_radius=.15, minor_segments=20)
    elif kind == 'box':
        b.ops.mesh.primitive_cube_add(size=1)
    else:
        b.ops.mesh.primitive_cylinder_add(vertices=48, radius=.5, depth=1)
    o = b.context.object
    o.data.transform(__import__('mathutils').Matrix.Diagonal((w,h,d,1)))
    if kind in ['box','disc']:
        mod = o.modifiers.new('Rounded edges','BEVEL')
        mod.width, mod.segments, mod.harden_normals = min(bevel,min(w,h,d)*.44),5,True
        o.modifiers.new('Normals','WEIGHTED_NORMAL')
    else:
        for p in o.data.polygons:
            p.use_smooth = True
    if c not in mats:
        mat = b.data.materials.new(c)
        mat.use_nodes = True
        inputs = mat.node_tree.nodes['Principled BSDF'].inputs
        inputs['Base Color'].default_value = [v**2.2 for v in (i/255 for i in bytes.fromhex(c))]+[1]
        inputs['Roughness'].default_value = .29
        mats[c] = mat
    o.data.materials.append(mats[c])
    o.parent, o.location, o.rotation_euler.z = root,(x,y,z),angle


def cell(n, angle=0, tilt=.31):
    global root
    root = b.data.objects.new(str(n),None)
    scene.collection.objects.link(root)
    root.location = ((n%6-2.5)*2,(2.5-n//6)*2,0)
    root.rotation_euler = (tilt,0,angle)


def orb(*args): part('orb',*args)
def box(*args): part('box',*args)
def disc(*args): part('disc',*args)
def ring(*args): part('ring',*args)


def leaf(x,y,z):
    orb(x,y,z,.66,.32,.2,green,.51)
    orb(x-.42,y-.05,z,.43,.26,.18,lime,-.6)


def radial(n,r):
    for i in range(n):
        a = i*tau/n
        yield r*cos(a), r*sin(a), a


cell(0,-.22)
for x in [-.23,.23]:
    orb(x,-.12,0,.99,1.25,1.1,red)
box(0,.55,0,.12,.5,.14,brown,-.18)
leaf(.28,.64,.1)
cell(1,.15)
for x,y,z,w,h,c in [(0,-.49,0,1.49,.4,'e99532'),(0,-.23,0,1.63,.4,brown),
                     (0,.1,0,1.57,.24,red),(0,.36,0,1.52,.74,'ffa337')]:
    orb(x,y,z,w,h,1.36,c)
for x in range(-2,3):
    orb(x*.31,.17,.5,.45,.24,.42,lime)
box(0,-.02,.45,1.53,.15,.52,gold,-.08)
for i in range(7):
    x=(i-3)*.17
    orb(x,.47+.1*(i%2),.53-.6*x*x,.065,.15,.06,cream,i)
cell(2,.4)
disc(0,0,0,1.55,1.55,.46,'de8a32')
for x,y,a in list(radial(7,.52))+list(radial(3,.21)):
    disc(x,y,.24,.21,.21,.13,brown)
cell(3,-.25)
for x in [-.35,.35]:
    orb(x,-.31,0,.83,.84,.86,'c5073a')
    box(x*.5,.18,0,.07,1,.08,green,x)
leaf(.22,.68,0)
cell(4,.5)
orb(0,-.1,0,1.24,1.61,1.1,green)
orb(0,-.1,.2,1.17,1.47,.93,'c5ed52')
orb(0,-.22,.55,.7,.7,.56,brown)
cell(5)
for x,y,a in radial(6,.4):
    orb(x,y,0,1,.82,.28,cream,a)
orb(0,0,.16,.87,.87,.67,gold)
cell(6,-.15)
ring(0,0,0,1.65,1.65,2.45,'ce6d21')
ring(0,0,.18,1.65,1.65,1.95,pink)
for i,(x,y,a) in enumerate(radial(16,.57)):
    orb(x,y,.47,.2,.064,.07,[cream,gold,blue,lime][i%4],a+i*1.7)
cell(7,-.4)
orb(0,-.14,0,1.21,1.32,1.16,red)
for x,y,a in radial(5,.22):
    orb(x,y*.45+.48,.35,.67,.23,.21,green,a)
for x,y,a in radial(8,.37):
    orb(x,y-.14,.46,.073,.132,.09,gold)
cell(8,.2)
box(0,-.32,0,1.16,.87,1,purple,0,.19)
for i in range(5):
    box((i-2)*.23,-.33,.49,.12,.7,.15,'c68bff')
for i in range(3):
    orb(0,.06+i*.22,0,1.54-i*.41,.52,1.4-i*.4,cream)
orb(0,.69,0,.42,.42,.42,red)
cell(9,-.22)
for i in range(3):
    for j in range(i+1):
        orb((j-i/2)*.49,i*.45-.56,.1*(j%2),.61,.61,.62,purple)
leaf(.22,.67,.29)
cell(10,-.35)
box(0,-.24,0,.78,1.21,.4,orange,0,.19)
for i in range(-1,2):
    orb(i*.22,.57,0,.33,.82,.21,green,-i*.63)
for y in [-.55,-.27,0]:
    box(-.2,y,.21,.37,.07,.06,'c64b09')
cell(11,.23)
for z,w,c in [(0,1.65,orange),(.11,1.48,cream),(.14,1.37,'ff9010')]:
    disc(0,0,z,w,w,.26,c)
for x,y,a in radial(8,.33):
    box(x,y,.28,.7,.05,.042,cream,a)
disc(0,0,.28,.24,.24,.09,cream)
cell(12,-.23)
box(0,0,0,1.28,1.31,.5,'b45518',0,.24)
for x in [-.38,.38]:
    disc(x,.44,0,.83,.83,.5,'b45518')
    disc(x,.44,.15,.64,.64,.31,cream)
box(0,0,.19,1.08,1.12,.21,cream,0,.18)
box(.05,0,.35,.62,.51,.17,gold,.37)
cell(13,.25)
orb(0,0,0,1.42,1.4,1.3,'fb8b0d')
leaf(.17,.68,.2)
cell(14,-.2)
box(0,0,0,1.35,1.62,.27,brown,0,.1)
for x in [-.32,.32]:
    for y in [-.51,0,.51]:
        box(x,y,.13,.59,.48,.32,'ae592e')
# Workshop: oversized grips and fasteners survive downsampling on narrow phones.
for n in [15,16,17,18]:
    cell(n,-.68)
    box(0,-.35,0,.39,.99,.4,[orange,blue,red,green][n-15],0,.15)
    box(0,.29,0,.2,.96,.21,steel)
cell_root = {i:b.data.objects[str(i)] for i in range(15,19)}
root=cell_root[15]
box(0,.48,0,1.24,.5,.55,black)
box(-.54,.48,0,.24,.58,.62,steel)
root=cell_root[16]
box(0,.65,0,.37,.49,.14,steel)
box(0,.09,0,.56,.16,.49,gold)
root=cell_root[17]
box(0,.58,0,.95,.76,.45,gold)
box(0,.31,0,.96,.32,.5,steel)
box(0,.84,0,.94,.29,.46,blue)
root=cell_root[18]
ring(0,.53,0,.88,.88,1.24,steel)
cell(19,.2)
box(0,.52,0,.82,.54,.34,black)
box(0,-.13,0,1.61,1.18,.87,red,0,.18)
box(0,-.06,.45,1.6,.18,.1,black)
for x in [-.46,.46]:
    box(x,-.06,.52,.27,.4,.16,gold)
cell(20,-.32)
box(0,0,0,1.47,1.42,.71,gold,0,.33)
disc(0,0,.37,1.02,1.02,.17,black)
disc(0,0,.47,.65,.65,.11,steel)
box(.7,-.55,0,.36,.24,.45,black)
cell(21)
ring(0,0,0,1.38,1.38,1.68,blue)
for x,y,a in radial(8,.7):
    box(x,y,0,.39,.34,.46,blue,a)
ring(0,0,.16,.89,.89,.7,steel)
cell(22,.65)
box(0,0,0,.57,1.33,.53,steel)
for i in range(5):
    box(0,-.64+i*.21,0,.74,.14,.73,black,.08)
box(0,.56,0,1.15,.49,.94,steel)
cell(23,-.19)
orb(0,0,0,1.5,1.38,1.41,gold)
orb(0,0,0,.32,1.5,1.49,orange)
box(0,-.41,.34,1.78,.19,1,gold)
cell(24,.38)
disc(0,0,0,1.61,1.61,.48,red)
ring(0,0,.24,1.37,1.37,.62,cream)
disc(0,0,.24,.73,.73,.21,black)
disc(0,0,.36,.28,.28,.1,steel)
cell(25,-.43)
box(0,0,0,.68,1.6,.62,green,0,.18)
box(0,.72,0,.76,.28,.65,black)
box(0,.03,.31,.65,.31,.13,cream)
box(0,.03,.4,.12,.7,.08,cream)
cell(26,.22)
box(0,-.1,0,1.31,1.31,.99,steel,0,.21)
box(0,-.08,.45,1.31,.79,.21,blue)
box(0,.53,0,1.47,.24,1.1,black)
orb(0,.61,.26,1.21,.36,.84,pink)
cell(27,-.68)
for i in [-1,1]:
    box(i*.26,-.38,0,.29,1.13,.32,red,i*.38)
    box(i*.21,.49,0,.24,.84,.29,steel,-i*.35)
disc(0,.07,.1,.52,.52,.36,black)
disc(0,.07,.32,.24,.24,.1,steel)
cell(28,.25)
ring(0,.28,0,1.05,1.06,1.12,gold)
box(0,-.24,0,1.29,1.15,.72,orange,0,.21)
disc(0,-.12,.4,.38,.38,.12,black)
box(0,-.36,.4,.19,.46,.1,black)
cell(29,.55)
box(0,0,0,.18,1.62,.21,steel)
box(0,.43,0,1.29,.89,.88,purple,0,.23)
box(0,-.75,0,.81,.24,.34,black)
# Decorative accents and reward.
cell(30)
for x,y,a in radial(8,.49):
    orb(x,y,0,.79,.43,.29,cream,a)
orb(0,0,.17,.82,.82,.6,gold)
cell(31)
leaf(.2,0,0)
cell(32)
orb(0,.22,0,1.19,1.22,1.12,gold)
for i in range(3):
    box(0,-.35-i*.16,0,.71-i*.08,.2,.48,black)
box(0,.09,.54,.11,.68,.1,cream)
cell(33)
for x,y,a in radial(5,.43):
    orb(x,y,0,.95,.59,.46,gold,a)
orb(0,0,0,1.09,1.09,.65,gold)
cell(34)
for x,y,a in radial(4,.43):
    orb(x,y,0,1,.36,.36,cream,a)
cell(35)
orb(0,0,0,1.37,1.37,1.37,blue)
scene.world = b.data.worlds.new('Soft sky')
scene.world.color = (.58,.64,.82)
for x,y,z,power in [(-6,9,12,3100),(10,3,5,1200)]:
    b.ops.object.light_add(type='AREA',location=(x,y,z))
    lamp=b.context.object
    lamp.rotation_euler = Vector((-x,-y,-z)).to_track_quat('-Z','Y').to_euler()
    lamp.data.energy, lamp.data.size = power,7
b.ops.object.camera_add(location=(0,0,20))
scene.camera = b.context.object
scene.camera.data.type,scene.camera.data.ortho_scale='ORTHO',12
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.cycles.use_denoising=False
scene.render.film_transparent=True
scene.view_settings.view_transform='Standard'
scene.view_settings.exposure=-.65
scene.render.resolution_x=scene.render.resolution_y=960
scene.render.filepath=b.path.abspath('//art/miniatures.webp')
scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.color_mode='RGBA'
scene.render.image_settings.quality=92
b.ops.render.render(write_still=True)
