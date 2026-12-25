"""用 Blender 把「完善我的世界」的森林模型搭成分組系統的背景，算成圖片。

    python render_scene.py <glb資料夾> <貼圖資料夾> <輸出資料夾> <wide|tall|frame-maple|frame-osman|frame-bamboo> [解析度比例] [取樣數]

模型是老師購買的 Unity 素材，授權只允許「內嵌在作品裡」，不能散布模型檔，
所以儲存庫只放算好的圖，模型留在原專案。glb 要先解開 meshopt 壓縮、webp 貼圖轉成 png。
"""
import math
import os
import random
import sys
import bpy
import mathutils
import numpy as np
from PIL import Image
from scipy import ndimage

GLB, TEX, OUT, WHAT = sys.argv[1:5]
RES = float(sys.argv[5]) if len(sys.argv) > 5 else .5
SPP = int(sys.argv[6]) if len(sys.argv) > 6 else 24
D, V = bpy.data, mathutils.Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
R = random.Random(510)


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c) + (1,)


def img(f):
    return D.images.load(f'{TEX}/{f}.png', check_existing=True)


def box_tex(nt, image, scale):
    """三面投影（世界座標），岩石和樹皮沒有自己的貼圖"""
    g = nt.nodes.new('ShaderNodeNewGeometry')
    m = nt.nodes.new('ShaderNodeMapping')
    m.inputs['Scale'].default_value = (1 / scale,) * 3
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image, t.projection, t.projection_blend = image, 'BOX', .35
    nt.links.new(g.outputs['Position'], m.inputs[0])
    nt.links.new(m.outputs[0], t.inputs[0])
    return t


fixed = set()


def fix(m, rock_scale=2.6):
    if m is None or m.name in fixed or not m.node_tree:
        return
    fixed.add(m.name)
    nt = m.node_tree
    b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b:
        return
    b.inputs['Metallic'].default_value = 0
    for l in list(b.inputs['Metallic'].links):
        nt.links.remove(l)
    n = m.name
    if any(k in n for k in ('Cliff', 'StoneArch', 'Boulder', 'Mountain', 'FlatStone', 'RiverRocks')) and 'EastLands' in n:
        st, gr = box_tex(nt, img('el_tex_stone'), rock_scale), box_tex(nt, img('el_tex_grass'), 1.6)
        geo = nt.nodes.new('ShaderNodeNewGeometry')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        rng = nt.nodes.new('ShaderNodeMapRange')
        rng.inputs['From Min'].default_value, rng.inputs['From Max'].default_value = .62, .8
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        bright = nt.nodes.new('ShaderNodeHueSaturation')
        bright.inputs['Value'].default_value = 1.25
        warm = nt.nodes.new('ShaderNodeMix')
        warm.data_type, warm.blend_type = 'RGBA', 'MULTIPLY'
        warm.inputs[0].default_value = 1
        warm.inputs[7].default_value = lin('#F2E2C4')
        nt.links.new(st.outputs[0], bright.inputs['Color'])
        nt.links.new(geo.outputs['Normal'], sep.inputs[0])
        nt.links.new(sep.outputs['Z'], rng.inputs['Value'])
        nt.links.new(rng.outputs[0], mix.inputs[0])
        nt.links.new(bright.outputs[0], warm.inputs[6])
        nt.links.new(warm.outputs[2], mix.inputs[6])
        nt.links.new(gr.outputs[0], mix.inputs[7])
        nt.links.new(mix.outputs[2], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = .9
    elif 'HeroTree_RGB' in n:
        t = box_tex(nt, img('el_tex_bark'), 1.6)
        nt.links.new(t.outputs[0], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = .9
    elif 'eave' in n or 'Leaf' in n or 'Foliage' in n:
        b.inputs['Roughness'].default_value = .65
        b.inputs['Subsurface Weight'].default_value = 0
        # 葉子透光：背光面也亮亮的
        src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
        tr = nt.nodes.new('ShaderNodeBsdfTranslucent')
        ad = nt.nodes.new('ShaderNodeMixShader')
        ad.inputs[0].default_value = .35
        out = next(x for x in nt.nodes if x.type == 'OUTPUT_MATERIAL')
        surf = out.inputs[0].links[0].from_socket
        tp = nt.nodes.new('ShaderNodeBsdfTransparent')
        cut = nt.nodes.new('ShaderNodeMixShader')
        hue = nt.nodes.new('ShaderNodeHueSaturation')
        hue.inputs['Value'].default_value = 1.35 if 'Hero' in n else 1.25
        hue.inputs['Saturation'].default_value = 1.12
        if src:
            nt.links.new(src, hue.inputs['Color'])
            nt.links.new(hue.outputs[0], b.inputs['Base Color'])
            nt.links.new(hue.outputs[0], tr.inputs[0])
        al = b.inputs['Alpha'].links[0].from_socket if b.inputs['Alpha'].links else None
        if al:
            for l in list(b.inputs['Alpha'].links):
                nt.links.remove(l)
            nt.links.new(al, cut.inputs[0])
        else:
            cut.inputs[0].default_value = 1
        nt.links.new(b.outputs[0], ad.inputs[1])
        nt.links.new(tr.outputs[0], ad.inputs[2])
        nt.links.new(tp.outputs[0], cut.inputs[1])
        nt.links.new(ad.outputs[0], cut.inputs[2])
        nt.links.new(cut.outputs[0], out.inputs[0])


lib = {}


def model(name):
    """匯入一次，之後用 collection instance 重複擺，省記憶體"""
    if name in lib:
        return lib[name]
    col = D.collections.new(name)
    before = set(D.objects)
    bpy.ops.import_scene.gltf(filepath=f'{GLB}/{name}.glb')
    objs = [o for o in D.objects if o not in before]
    for o in objs:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        if o.type in ('MESH', 'EMPTY', 'ARMATURE') and not o.name.startswith('Icosphere'):
            col.objects.link(o)
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ V(c) for o in col.objects if o.type == 'MESH' for c in o.bound_box]
    lo = V([min(p[i] for p in pts) for i in range(3)])
    hi = V([max(p[i] for p in pts) for i in range(3)])
    for o in col.objects:
        if o.type == 'MESH':
            for s in o.material_slots:
                fix(s.material)
    col.instance_offset = ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)
    lib[name] = (col, hi - lo)
    print(name, [round(v, 2) for v in hi - lo], [s.material.name for o in col.objects if o.type == 'MESH' for s in o.material_slots][:5], flush=True)
    return lib[name]


def put(name, x, y, h=None, w=None, rot=0, z=None, sq=1):
    col, size = model(name)
    k = h / size.z if h else w / max(size.x, size.y)
    e = D.objects.new(name, None)
    e.instance_type, e.instance_collection = 'COLLECTION', col
    e.location = (x, y, ground(x, y) if z is None else z)
    e.rotation_euler.z = math.radians(rot)
    e.scale = (k * sq, k * sq, k)
    sc.collection.objects.link(e)
    return e


# ── 地形：中間一座湖，右邊神樹小島，左後方寺塔的岸 ──
ISL = (9.2, 5.5, 5.2)


def shore(x, y):
    """>0 是陸地。數值大約是離岸的公尺數"""
    a = math.atan2((y - 5) / 13, x / 17)
    lake = math.hypot(x / 17, (y - 5) / 13) - (1 + .06 * math.sin(3 * a + 1) + .05 * math.sin(5 * a - .7))
    isl = ISL[2] - math.hypot((x - ISL[0]) * .92, y - ISL[1]) + .35 * math.sin(4 * a + math.atan2(y - ISL[1], x - ISL[0]) * 3)
    return max(lake * 13, isl)


def ground(x, y):
    d = shore(x, y)
    if d < 0:
        return max(-1.2, d * .5)
    n = math.sin(x * .35 + 1.3) * math.cos(y * .28) * .35 + math.sin(x * .9 + y * .7) * .08
    rise = min(1, d / 1.6)
    far = max(0, math.hypot(x, y - 5) - 19) * .13
    return .42 * rise * (2 - rise) + (n * min(1, d / 5) if d > 0 else 0) + far


def terrain():
    X = np.concatenate([np.linspace(-75, -26, 34), np.linspace(-25, 25, 260), np.linspace(26, 75, 34)])
    Y = np.concatenate([np.linspace(-16, 26, 230), np.linspace(27, 90, 40)])
    v = [(float(x), float(y), ground(x, y)) for y in Y for x in X]
    n = len(X)
    f = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(Y) - 1) for i in range(n - 1)]
    me = D.meshes.new('land')
    me.from_pydata(v, [], f)
    me.polygons.foreach_set('use_smooth', [True] * len(f))
    m = D.materials.new('land')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = .95
    gr = box_tex(nt, img('el_tex_grass'), 3)
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = .10, lin('#CDB98A')
    e[1].position, e[1].color = .34, lin('#7FB04A')
    no = nt.nodes.new('ShaderNodeTexNoise')
    no.inputs['Scale'].default_value = .35
    hs = nt.nodes.new('ShaderNodeValToRGB')
    hs.color_ramp.elements[0].position, hs.color_ramp.elements[1].position = .38, .62
    hs.color_ramp.elements[0].color, hs.color_ramp.elements[1].color = lin('#5E9A3E'), lin('#A6C95A')
    sand = nt.nodes.new('ShaderNodeMix')
    sand.data_type = 'RGBA'
    nt.links.new(geo.outputs['Position'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], ramp.inputs[0])
    nt.links.new(geo.outputs['Position'], no.inputs['Vector'])
    nt.links.new(no.outputs[0], hs.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = .16, .34
    nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs[0], sand.inputs[0])
    sand.inputs[6].default_value = lin('#D2BF92')
    nt.links.new(hs.outputs[0], sand.inputs[7])
    nt.links.new(sand.outputs[2], b.inputs['Base Color'])
    me.materials.append(m)
    o = D.objects.new('land', me)
    sc.collection.objects.link(o)
    # 湖水
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 5, .06))
    w = bpy.context.object
    wm = D.materials.new('water')
    wm.use_nodes = True
    nt = wm.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin('#3FA3AE')
    b.inputs['Roughness'].default_value = .06
    b.inputs['Specular IOR Level'].default_value = .6
    b.inputs['Alpha'].default_value = .82
    tc = nt.nodes.new('ShaderNodeNewGeometry')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1, 2.6, 1)
    no = nt.nodes.new('ShaderNodeTexNoise')
    no.inputs['Scale'].default_value = .9
    no.inputs['Detail'].default_value = 3
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = .16
    bp.inputs['Distance'].default_value = .2
    nt.links.new(tc.outputs['Position'], mp.inputs[0])
    nt.links.new(mp.outputs[0], no.inputs['Vector'])
    nt.links.new(no.outputs[0], bp.inputs['Height'])
    nt.links.new(bp.outputs[0], b.inputs['Normal'])
    w.data.materials.append(wm)


def grass(n, box, h):
    """草：每株三片彎彎的葉片，合成一個大網格"""
    x0, x1, y0, y1 = box
    v, f, mi = [], [], []
    while n > 0:
        x, y = R.uniform(x0, x1), R.uniform(y0, y1)
        n -= 1
        if shore(x, y) < .9 or R.random() > .55 + .45 * math.sin(x * 1.1) * math.cos(y * 1.3):
            continue
        z = ground(x, y) - .02
        c = R.randrange(3)
        for _ in range(4):
            a, hh, ww = R.uniform(0, 6.28), h * R.uniform(.55, 1.15), .018 * h / .3
            dx, dy, L = math.cos(a), math.sin(a), hh * R.uniform(.25, .6)
            k = len(v)
            v += [(x - dy * ww, y + dx * ww, z), (x + dy * ww, y - dx * ww, z), (x + dx * L * .4 + dy * ww * .7, y + dy * L * .4 - dx * ww * .7, z + hh * .65),
                  (x + dx * L * .4 - dy * ww * .7, y + dy * L * .4 + dx * ww * .7, z + hh * .65), (x + dx * L, y + dy * L, z + hh)]
            f += [(k, k + 1, k + 2, k + 3), (k + 3, k + 2, k + 4)]
            mi += [c, c]
    me = D.meshes.new('grass')
    me.from_pydata(v, [], f)
    for c in ('#5B8F3C', '#7FAA4B', '#437A38'):
        m = D.materials.new('blade')
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = lin(c)
        b.inputs['Roughness'].default_value = .6
        me.materials.append(m)
    me.polygons.foreach_set('material_index', mi)
    o = D.objects.new('grass', me)
    sc.collection.objects.link(o)


def waterfall(x, w):
    """瀑布：從鏡頭方向打射線找到岩壁，水簾貼著岩石往下流"""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()

    def hit(px, z):
        ok, loc, *_ = sc.ray_cast(dg, V((px, 10, z)), V((0, 1, 0)))
        return loc.y if ok and loc.y < 60 else None
    zs = [z for z in np.linspace(20, .1, 60) if hit(x, z) is not None and hit(x, z) < 45]
    top = max(zs)
    v, f, N, prev = [], [], 40, {}
    for i in range(N + 1):
        z = top + .05 + (.05 - top) * i / N
        for j, s in enumerate((-1, -.5, 0, .5, 1)):
            px = x + s * w / 2 * (1 + .3 * i / N) + .12 * math.sin(i * .7 + j)
            y = (hit(px, z) or prev.get(j, 30)) - .35
            y = min(y, prev.get(j, y))
            prev[j] = y
            v.append((px, y, z))
    for i in range(N):
        for j in range(4):
            a = i * 5 + j
            f.append((a, a + 1, a + 6, a + 5))
    me = D.meshes.new('fall')
    me.from_pydata(v, [], f)
    me.polygons.foreach_set('use_smooth', [True] * len(f))
    m = D.materials.new('fall')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    g = nt.nodes.new('ShaderNodeNewGeometry')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (4, 4, .25)
    no = nt.nodes.new('ShaderNodeTexNoise')
    no.inputs['Scale'].default_value = 1.6
    r = nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .36, .58
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = lin('#8CCBDD'), lin('#FFFFFF')
    nt.links.new(g.outputs['Position'], mp.inputs[0])
    nt.links.new(mp.outputs[0], no.inputs['Vector'])
    nt.links.new(no.outputs[0], r.inputs[0])
    nt.links.new(r.outputs[0], b.inputs['Base Color'])
    nt.links.new(r.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = .35
    me.materials.append(m)
    sc.collection.objects.link(D.objects.new('fall', me))


def peaks():
    """青綠遠山：一座座直立的石峰，山頂石青、山腳石綠，岩縫間長著樹"""
    P = [(-60, 88, 34, 9), (-46, 76, 26, 7), (-33, 92, 43, 8.5), (-20, 80, 28, 6.5), (-9, 98, 38, 7.5), (4, 86, 24, 6.5), (15, 100, 44, 8), (28, 82, 29, 7), (41, 96, 47, 9), (55, 82, 32, 8), (68, 98, 40, 9), (-74, 100, 44, 10)]
    X, Y = np.meshgrid(np.linspace(-95, 95, 620), np.linspace(55, 118, 210))
    rs = np.random.RandomState(7)
    big = ndimage.gaussian_filter(rs.randn(210, 620), (5, 3.2)) * 9
    fine = ndimage.gaussian_filter(rs.randn(210, 620), (1.6, 1.2)) * 3
    Z = np.zeros_like(X)
    for x, y, h, w in P:
        for dx, dy, k, ww in ((0, 0, 1, 1), (w * .95, -2, .62, .7), (-w * .8, -4, .46, .75)):
            r = np.hypot(X - x - dx + big * 1.1, (Y - y - dy) * .9 + big * .8)
            Z = np.maximum(Z, h * k * np.exp(-(r / (w * ww)) ** 2.7) * (1 + .05 * big))
    Z += fine * np.clip(Z / 14, 0, 1) * 1.1 - 1
    n, m = X.shape[1], X.shape[0]
    v = np.stack([X, Y, Z], -1).reshape(-1, 3)
    i = np.arange(n * m).reshape(m, n)
    f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    me = D.meshes.new('peaks')
    me.from_pydata(v.tolist(), [], f.tolist())
    me.polygons.foreach_set('use_smooth', [True] * len(f))
    mt = D.materials.new('peaks')
    mt.use_nodes = True
    nt = mt.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 1
    g, sep, mr, h, no, nr, mix = (nt.nodes.new(t) for t in ('ShaderNodeNewGeometry', 'ShaderNodeSeparateXYZ', 'ShaderNodeMapRange', 'ShaderNodeValToRGB', 'ShaderNodeTexNoise', 'ShaderNodeValToRGB', 'ShaderNodeMix'))
    mr.inputs['From Max'].default_value = 40
    e = h.color_ramp.elements
    e[0].color, e[1].color = lin('#8FBF7A'), lin('#2F7F98')
    e.new(.4).color = lin('#4FA08A')
    no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = .16, 9
    nr.color_ramp.elements[0].position, nr.color_ramp.elements[1].position = .47, .56
    mix.data_type = 'RGBA'
    mix.inputs[7].default_value = lin('#C9CDB4')
    fc = nt.nodes.new('ShaderNodeMath')
    fc.operation = 'MULTIPLY'
    fc.inputs[1].default_value = .55
    nt.links.new(g.outputs['Position'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs[0], h.inputs[0])
    nt.links.new(g.outputs['Position'], no.inputs['Vector'])
    nt.links.new(no.outputs[0], nr.inputs[0])
    nt.links.new(nr.outputs[0], fc.inputs[0])
    nt.links.new(fc.outputs[0], mix.inputs[0])
    nt.links.new(h.outputs[0], mix.inputs[6])
    nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    me.materials.append(mt)
    sc.collection.objects.link(D.objects.new('peaks', me))


def light(sun=(48, 0, -38), power=4.2, sky=1.0):
    L = D.lights.new('sun', 'SUN')
    L.energy, L.angle, L.color = power, math.radians(1.5), (1, .93, .8)
    o = D.objects.new('sun', L)
    o.rotation_euler = [math.radians(a) for a in sun]
    sc.collection.objects.link(o)
    w = D.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    tc, sep, r = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0, lin('#F3F3E4')
    e[1].position, e[1].color = .6, lin('#7FBBDD')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], r.inputs[0])
    nt.links.new(r.outputs[0], nt.nodes['Background'].inputs[0])
    nt.nodes['Background'].inputs[1].default_value = sky


def camera(loc, look, lens, w, h, shift=0):
    c = D.objects.new('cam', D.cameras.new('cam'))
    c.data.lens = lens
    c.data.clip_end = 400
    c.data.shift_y = shift
    c.location = loc
    c.rotation_euler = (V(look) - V(loc)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(c)
    sc.camera = c
    sc.render.resolution_x, sc.render.resolution_y = round(w * RES), round(h * RES)


def render(name, fog=None, q=82):
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = SPP
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces, sc.cycles.transparent_max_bounces = 5, 24
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Khronos PBR Neutral'
    vl = sc.view_layers[0]
    vl.use_pass_z = True
    sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER' if False else 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.filepath = f'{OUT}/{name}.png'
    if fog:
        # 距離存成另一張圖，霧在後製時加
        mist = sc.world.mist_settings
        mist.start, mist.depth, mist.falloff = 0, 160, 'LINEAR'
    bpy.ops.render.render(write_still=True)
    im = Image.open(f'{OUT}/{name}.png').convert('RGBA')
    if fog:
        dep = depth_pass(name)
        a = np.asarray(im).astype(np.float32)
        near, far, top, color = fog
        k = np.clip((dep - near) / (far - near), 0, 1) ** .8 * top
        col = np.array([int(color[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
        a[..., :3] = a[..., :3] * (1 - k[..., None]) + col * k[..., None]
        im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    im.save(f'{OUT}/{name}.webp', quality=q, method=6)
    print('OK', name, im.size, flush=True)


def depth_pass(name):
    """再算一次很省的圖：每個東西只輸出它離鏡頭的距離"""
    m = D.materials.new('depth')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    cd, mr, em, out = (nt.nodes.new(t) for t in ('ShaderNodeCameraData', 'ShaderNodeMapRange', 'ShaderNodeEmission', 'ShaderNodeOutputMaterial'))
    mr.inputs['From Max'].default_value = 160
    nt.links.new(cd.outputs['View Z Depth'], mr.inputs['Value'])
    nt.links.new(mr.outputs[0], em.inputs[0])
    nt.links.new(em.outputs[0], out.inputs[0])
    vl = sc.view_layers[0]
    vl.material_override = m
    old = sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.view_transform
    sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.view_transform = 4, False, 'Raw'
    sc.render.image_settings.color_depth = '16'
    sc.render.filepath = f'{OUT}/{name}-depth.png'
    bpy.ops.render.render(write_still=True)
    sc.render.image_settings.color_depth = '8'
    vl.material_override = None
    sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.view_transform = old
    im = D.images.load(f'{OUT}/{name}-depth.png')
    im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    px = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(px)
    return px.reshape(h, w, 4)[::-1, :, 0] * 160


def lake():
    terrain()
    X, Y, _ = ISL
    # 神樹小島
    put('el_herotree', X + .8, Y + 1.6, h=13.5, rot=200)
    put('el_torii', X - 2.7, Y - 1.4, h=4.1, rot=-32)
    put('el_lamp', X - 3.9, Y - 2.4, h=1.5, rot=20)
    put('el_lamp', X - .4, Y - 3.9, h=1.5, rot=-10)
    put('el_osbush', X + 1.4, Y - 1.7, h=1.3)
    put('el_fox', X + 3.2, Y - 3.0, h=1.2, rot=-20)
    # 紅橋：從前岸走上小島，穿過鳥居就是神樹
    put('el_bridge', X - 3.3, Y - 8.7, w=10.6, rot=BR, z=-1.95)
    put('el_boat', -7.6, 1.2, w=4.6, rot=24, z=-.12)
    # 左岸：寺塔、松、竹
    put('kf_pagoda', -19.5, 25, h=17, rot=20)
    put('kf_temple', -30, 27, h=11, rot=30)
    put('kf_gate', -12, 24, h=6.4, rot=12)
    for x, y, h in [(-17.5, 6, 7.5), (-19, 9.5, 8.6), (-18.2, 2.5, 7), (-20.5, 4, 8), (-22, 8, 9)]:
        put('el_bamboo', x, y, h=h, rot=R.uniform(0, 360), sq=1.25)
    for x, y, h, n in [(-15, 20, 8, 'el_conifer'), (-24, 17, 9.5, 'el_conifer2'), (-7, 25, 7.5, 'el_osman3'), (4, 25, 8, 'el_conifer'), (17, 22, 9, 'el_conifer2'), (21, 15, 8, 'el_osman1'),
                       (24, 21, 10, 'el_conifer'), (27, 12, 8, 'el_osman3'), (22, 5, 7.5, 'el_osman2'), (12, 26, 7, 'el_osman1'), (-26, 10, 8, 'el_osman1'), (-1, 28, 7, 'el_osman2'), (31, 26, 11, 'el_conifer2'), (-34, 18, 11, 'el_conifer')]:
        put(n, x, y, h=h, rot=R.uniform(0, 360), sq=1.15)
    # 瀑布岩山與遠山
    put('el_cliff2', -2.5, 35, w=17, rot=170, z=-1)
    put('el_cliff3', 10, 38, w=16, rot=30, z=-1)
    put('el_cliff1', -14, 40, w=16, rot=140, z=-1)
    peaks()
    waterfall(-3.4, 2.6)
    # 岸邊花草石頭
    for i in range(70):
        a = R.uniform(0, 6.283)
        x, y = 18 * math.cos(a), 5 + 14 * math.sin(a)
        for _ in range(40):
            if .2 < shore(x, y) < 1.4:
                break
            x, y = x + (0 - x) * .02 * (1 if shore(x, y) > 1.4 else -1), y + (5 - y) * .02 * (1 if shore(x, y) > 1.4 else -1)
        n = R.choice(['el_iris', 'el_iris', 'el_rivrock', 'el_rapeseed', 'el_rapeseed'])
        put(n, x, y, h={'el_rivrock': .6}.get(n, .95) * R.uniform(.8, 1.3), rot=R.uniform(0, 360))
    for i in range(16):
        a = R.uniform(0, 6.283)
        put('el_rivrock', ISL[0] + math.cos(a) * 5.3, ISL[1] + math.sin(a) * 5.1, h=R.uniform(.4, .9), rot=R.uniform(0, 360), z=-.1)
    for x, y, w in [(-3, -3.2, 3.2), (1.5, -4.6, 2.6), (-11, 5.5, 3), (4, -1.5, 2.2), (14, -2.6, 3)]:
        put('el_lily', x, y, w=w, rot=R.uniform(0, 360), z=.07)


BR = -8


def frame(kind):
    """畫面邊緣的前景枝葉（透明背景），會隨風輕輕擺動"""
    light(sun=(35, 0, -30), power=4.5, sky=1.5)
    if kind == 'maple':  # 從神樹樹冠垂下來的紅葉
        put('el_herotree', 0, 0, h=20, rot=110, z=0)
        camera((8, -30, 7), (8, 0, 11.5), 62, 1600, 1000)
    elif kind == 'osman':
        put('el_osman3', 0, 0, h=9, rot=60, z=0)
        put('el_osman1', 4, 1, h=9, rot=10, z=0)
        camera((1.5, -16, 4), (1.5, 0, 6.6), 50, 1600, 800)
    else:
        for x, y, h, r in [(-.7, 0, 9.5, 20), (.5, .8, 10.5, 140), (-.1, 1.8, 11, 260)]:
            put('el_bamboo', x, y, h=h, rot=r, z=-1, sq=1.1)
        camera((0, -15, 3.4), (0, 0, 4.1), 36, 520, 1440)
    render('frame-' + kind, q=84)


def main():
    os.makedirs(OUT, exist_ok=True)
    fog = (24, 135, .74, '#D3E8EC')
    if WHAT == 'wide':
        lake()
        # 前景：左右兩側的草坡、燈籠、小鹿
        put('el_lamptall', -8.6, -8.9, h=2.5, rot=20)
        put('el_deer_m', -6.6, -9.0, h=2.3, rot=70)
        put('el_deer_m', -4.5, -9.3, h=1.75, rot=112)
        put('el_lamptall', 8.0, -8.9, h=2.5, rot=20)
        for x, y in [(-9.6, -9.5), (-7.6, -10.6), (9.4, -9.4), (7.3, -10.4), (3.2, -10.2), (-9.0, -7.9), (-2.8, -10.4)]:
            put(R.choice(['el_iris', 'el_rapeseed', 'el_iris']), x, y, h=R.uniform(.9, 1.4), rot=R.uniform(0, 360))
        put('el_osbush', 10.6, -8.2, h=2.0)
        grass(60000, (-20, 20, -14, -5), .32)
        grass(26000, (3, 16, -1, 12), .24)
        light()
        camera((0, -20.5, 4.4), (0, 8, 4.7), 27, 2560, 1440)
        render('wide', fog)
    elif WHAT.startswith('frame-'):
        frame(WHAT[6:])
    elif WHAT == 'tall':
        lake()
        put('el_lamptall', 3.2, -10.6, h=2.5, rot=20)
        grass(60000, (-12, 18, -14, -5), .32)
        grass(26000, (3, 16, -1, 12), .24)
        light()
        camera((3, -23, 5.6), (6.2, 8, 7.2), 30, 1080, 1920)
        render('tall', fog)


main()
