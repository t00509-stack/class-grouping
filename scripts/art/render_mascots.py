"""六隊的吉祥物：把模型的動作一格一格算成連續圖（橫向長條），網頁只要平移圖片就會動。

    python render_mascots.py <glb資料夾> <輸出資料夾> [只算哪幾個編號，例如 0,3] [list]
"""
import math
import sys
import bpy
import mathutils
from PIL import Image

GLB, OUT = sys.argv[1], sys.argv[2]
ONLY = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 and sys.argv[3] != 'list' else range(6)
LIST = 'list' in sys.argv
# 梅・玉兔、蘭・孔雀、竹・青龍、菊・狐狸、松・小鹿（松鹿長青）、荷・小鴨；(檔名, 站著, 開心, 轉向)
TEAM = [('kz_rabbit', 'Idle', 'Jump', 25), ('rz_peacock', 'Idle', 'Jump', 25), ('lg_jadedrake', 'Idle', 'Flying_Idle', 25),
        ('an_fox', 'Idle', 'Jump', 25), ('an_deer', 'Idle', 'Jump', 25), ('rz_duck', 'Idle', 'Jump', 25)]
N, S, SH = 14, 240, 312  # 格數、每格寬、每格高（上面留給跳起來）
D, V = bpy.data, mathutils.Vector


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c) + (1,)


def one(i):
    name, idle, happy, turn = TEAM[i]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=f'{GLB}/{name}.glb')
    for o in list(D.objects):
        if o.name.startswith('Icosphere'):
            D.objects.remove(o)
    arm = next(o for o in D.objects if o.type == 'ARMATURE')
    print(name, [(a.name, [round(x) for x in a.frame_range]) for a in D.actions], flush=True)
    if LIST:
        return
    for m in D.materials:
        b = m.node_tree and next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if b:
            for l in list(b.inputs['Metallic'].links):
                m.node_tree.links.remove(l)
            b.inputs['Metallic'].default_value = 0
            b.inputs['Roughness'].default_value = .55
    for t in arm.animation_data.nla_tracks:
        t.mute = True

    def act(key):
        a = next((a for a in D.actions if a.name == key or a.name.startswith(key + '_') or a.name.startswith(key + '.')), None) or next(a for a in D.actions if key.lower() in a.name.lower())
        arm.animation_data.action = a
        if hasattr(a, 'slots') and a.slots:
            arm.animation_data.action_slot = a.slots[0]
        return a.frame_range

    root = D.objects.new('root', None)
    sc.collection.objects.link(root)
    for o in D.objects:
        if o.parent is None and o is not root:
            o.parent = root
    root.rotation_euler.z = math.radians(turn)

    def bounds():
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        P = []
        for o in D.objects:
            if o.type == 'MESH':
                e = o.evaluated_get(dg)
                me = e.to_mesh()
                P += [e.matrix_world @ v.co for v in me.vertices]
                e.to_mesh_clear()
        return [min(p[k] for p in P) for k in range(3)], [max(p[k] for p in P) for k in range(3)]

    def pose(f):
        """擺到第 f 格；離地的高度減半，跳起來才不會佔掉大半張圖"""
        root.location.z = 0
        sc.frame_set(int(f), subframe=f - int(f))
        lo, hi = bounds()
        up = max(0, lo[2] - ground[0]) * .55
        root.location.z = -up
        lo[2] -= up
        hi[2] -= up
        return lo, hi

    f0, _ = act(idle)
    sc.frame_set(int(f0))
    ground = [bounds()[0][2]]
    # 取兩個動作所有影格的最大範圍，跳到最高、翅膀張到最開都不會被切掉
    lo, hi = [1e9] * 3, [-1e9] * 3
    for key in (idle, happy):
        f0, f1 = act(key)
        for k in range(N):
            a, b = pose(f0 + (f1 - f0) * k / N)
            lo, hi = [min(x, y) for x, y in zip(lo, a)], [max(x, y) for x, y in zip(hi, b)]
    size = max((hi[0] - lo[0]) * SH / S, hi[2] - lo[2] + (hi[1] - lo[1]) * .18) * 1.05
    c = D.objects.new('cam', D.cameras.new('cam'))
    c.data.type, c.data.ortho_scale = 'ORTHO', size
    mid = V(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2] - (hi[1] - lo[1]) * .09 + size * .48))
    q = math.radians(10)
    c.location = mid + V((0, -math.cos(q), math.sin(q))) * size * 6
    c.rotation_euler = (mid - c.location).to_track_quat('-Z', 'Y').to_euler()
    c.data.clip_end = size * 20
    sc.collection.objects.link(c)
    sc.camera = c
    for rot, e, a, col in [((50, 0, -35), 3.6, 12, '#FFF2DC'), ((60, 0, 60), 1.2, 30, '#DDEBFF'), ((-120, 0, 160), 2.2, 10, '#FFE9B8')]:
        L = D.lights.new('s', 'SUN')
        L.energy, L.angle, L.color = e, math.radians(a), lin(col)[:3]
        o = D.objects.new('s', L)
        o.rotation_euler = [math.radians(x) for x in rot]
        sc.collection.objects.link(o)
    w = D.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = lin('#EAF2EC')
    w.node_tree.nodes['Background'].inputs[1].default_value = .85
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising = 24, True
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Khronos PBR Neutral'
    sc.render.resolution_x, sc.render.resolution_y = S, SH
    sc.render.image_settings.color_mode = 'RGBA'
    sheet = Image.new('RGBA', (S * N, SH * 2))
    for row, key in enumerate((idle, happy)):
        f0, f1 = act(key)
        for k in range(N):
            pose(f0 + (f1 - f0) * k / N)
            sc.render.filepath = f'{OUT}/_m{i}.png'
            bpy.ops.render.render(write_still=True)
            sheet.paste(Image.open(sc.render.filepath).convert('RGBA'), (S * k, SH * row))
    sheet.save(f'{OUT}/mascot-{i}.webp', quality=84, method=6)
    print('OK', name, sheet.size, flush=True)


for i in ONLY:
    one(i)
