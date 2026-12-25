"""用 Blender 算出介面上的立體元件（隊徽、匾額、木框面板、卡牌、筊杯），輸出成透明背景的圖。

    python render_ui.py <植物圖資料夾> <輸出資料夾> [只算哪些，例如 badge,panel]

需要 `pip install bpy pillow scipy`（Python 3.13）。植物圖是 src/art 的六種植物輸出成 1024×1024 透明 PNG（0.png～5.png，順序同 EMBLEMS）。
造型全部由這支程式產生，沒有使用外部素材。
"""
import math
import sys
import bpy
import numpy as np
from PIL import Image
from scipy import ndimage

PLANTS, OUT = sys.argv[1], sys.argv[2]
ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None
want = lambda n: ONLY is None or any(n.startswith(o) for o in ONLY)
D = bpy.data


def reset(w, h, ortho, samples=96, view_h=None):
    """乾淨的場景：正上方往下看的正交鏡頭，左上主光、右側補光，加上柔和的環境光"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    cam = D.objects.new('cam', D.cameras.new('cam'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = ortho
    cam.location = (0, 0, 10)
    sc.collection.objects.link(cam)
    sc.camera = cam
    world = D.worlds.new('w')
    sc.world = world
    world.use_nodes = True
    nt = world.node_tree
    # 環境：上亮下暗的天空，讓金屬有明暗分明的反光
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    mp = nt.nodes.new('ShaderNodeMapRange')
    mp.inputs['From Min'].default_value = -1
    r = ramp.color_ramp
    r.elements[0].color = (0.10, 0.07, 0.05, 1)
    r.elements[1].color = (1.0, 0.98, 0.92, 1)
    r.elements.new(0.5).color = (0.42, 0.38, 0.33, 1)
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Y'], mp.inputs['Value'])
    nt.links.new(mp.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], nt.nodes['Background'].inputs[0])
    nt.nodes['Background'].inputs[1].default_value = 0.75
    for loc, e, s, col in [((-4, 5, 6), 420, 2.4, (1, .95, .86)), ((5, 1, 5), 110, 3, (.86, .93, 1)), ((0, -5, 4), 50, 3, (1, .85, .7))]:
        L = D.lights.new('a', 'AREA')
        L.energy, L.size, L.color = e, s, col
        o = D.objects.new('a', L)
        o.location = loc
        import mathutils
        o.rotation_euler = (-mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.collection.objects.link(o)
    return sc


def mat(name, color, rough=0.4, metal=0.0, coat=0.0, bump=0.0, scale=40, image=None, base2=None, stretch=(1, 1, 1)):
    m = D.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    lin = lambda c: tuple(((v / 255) / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for v in c) + (1,)
    b.inputs['Base Color'].default_value = lin(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.08
    if bump or base2:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = stretch
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = 6
        nt.links.new(tc.outputs['Object'], mp.inputs[0])
        nt.links.new(mp.outputs[0], n.inputs['Vector'])
        if bump:
            bp = nt.nodes.new('ShaderNodeBump')
            bp.inputs['Strength'].default_value = bump
            bp.inputs['Distance'].default_value = 0.02
            nt.links.new(n.outputs[0], bp.inputs['Height'])
            nt.links.new(bp.outputs[0], b.inputs['Normal'])
        if base2:
            rp = nt.nodes.new('ShaderNodeValToRGB')
            rp.color_ramp.elements[0].position, rp.color_ramp.elements[1].position = .35, .68
            rp.color_ramp.elements[0].color, rp.color_ramp.elements[1].color = lin(color), lin(base2)
            nt.links.new(n.outputs[0], rp.inputs[0])
            nt.links.new(rp.outputs[0], b.inputs['Base Color'])
    if image is not None:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = image
        nt.links.new(t.outputs[0], b.inputs['Base Color'])
    return m


def gold(): return mat('gold', (240, 186, 84), .24, 1, bump=.12, scale=55)
def rosewood(): return mat('wood', (92, 34, 20), .32, coat=.7, base2=(140, 62, 34), scale=5, stretch=(1, 6, 6), bump=.05)


def add(name, verts, faces, m, smooth=True, uvs=None):
    me = D.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if uvs is not None:
        layer = me.uv_layers.new()
        for l in me.loops:
            layer.data[l.index].uv = uvs[l.vertex_index]
    me.materials.append(m)
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.update()
    o = D.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def lathe(profile, m, n=192):
    """profile：[(半徑, 高度)…]，繞 z 軸轉一圈"""
    v, f = [], []
    k = len(profile)
    for i in range(n):
        a = 2 * math.pi * i / n
        v += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    for i in range(n):
        for j in range(k - 1):
            a, b = i * k + j, ((i + 1) % n) * k + j
            f.append((a, b, b + 1, a + 1))
    return add('lathe', v, f, m)


def molding(w, h, rad, profile, m, seg=14):
    """圓角長方形的線板：profile 為 [(往內縮的距離, 高度)…]，沿著外框走一圈"""
    path = []
    for cx, cy, a0 in [(w / 2 - rad, h / 2 - rad, 0), (-w / 2 + rad, h / 2 - rad, 90), (-w / 2 + rad, -h / 2 + rad, 180), (w / 2 - rad, -h / 2 + rad, 270)]:
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            path.append((cx, cy, math.cos(a), math.sin(a)))
    v, f = [], []
    k, n = len(profile), len(path)
    for cx, cy, dx, dy in path:
        for d, z in profile:
            r = rad - d
            v.append((cx + dx * r, cy + dy * r, z) if r > 0 else (cx + math.copysign(r, dx) * (1 if abs(dx) > 1e-6 else 0) * -math.copysign(1, r), cy, z))
    for i in range(n):
        for j in range(k - 1):
            a, b = i * k + j, ((i + 1) % n) * k + j
            f.append((a, b, b + 1, a + 1))
    return add('mold', v, f, m)


def slab(w, h, rad, z, m, seg=14):
    v = []
    for cx, cy, a0 in [(w / 2 - rad, h / 2 - rad, 0), (-w / 2 + rad, h / 2 - rad, 90), (-w / 2 + rad, -h / 2 + rad, 180), (w / 2 - rad, -h / 2 + rad, 270)]:
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            v.append((cx + math.cos(a) * rad, cy + math.sin(a) * rad, z))
    return add('slab', v, [tuple(range(len(v)))], m, smooth=False)


def wire(pts, r, m, z=0, closed=False, flat=1.0, smooth=True, xf=None):
    """金線：沿著點走的圓管（xf 可再旋轉、縮放、平移）"""
    cu = D.curves.new('w', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = r, 4, 10
    s = cu.splines.new('BEZIER' if smooth else 'POLY')
    P = [xf(x, y) if xf else (x, y) for x, y in pts]
    if smooth:
        s.bezier_points.add(len(P) - 1)
        for b, (x, y) in zip(s.bezier_points, P):
            b.co = (x, y, 0)
            b.handle_left_type = b.handle_right_type = 'AUTO'
    else:
        s.points.add(len(P) - 1)
        for b, (x, y) in zip(s.points, P):
            b.co = (x, y, 0, 1)
    s.use_cyclic_u = closed
    cu.use_fill_caps = True
    cu.materials.append(m)
    o = D.objects.new('w', cu)
    o.location.z = z
    o.scale.z = flat
    bpy.context.scene.collection.objects.link(o)
    return o


def ball(x, y, z, r, m, flat=1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, z), segments=24, ring_count=12)
    o = bpy.context.object
    o.scale.z = flat
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()


def spiral(cx, cy, r0, turns, a0, d=1, n=22):
    return [(cx + math.cos(a0 + d * 2 * math.pi * turns * t) * r0 * (1 - t * .86), cy + math.sin(a0 + d * 2 * math.pi * turns * t) * r0 * (1 - t * .86)) for t in np.linspace(0, 1, n)]


def corner(sx, sy, x, y, s, r, m, z):
    """角花：回紋折角＋卷雲"""
    xf = lambda px, py: (x + sx * px * s, y + sy * py * s)
    wire([(0, 1.5), (0, 0), (1.5, 0)], r, m, z, smooth=False, xf=xf)
    wire([(.3, 1.2), (.3, .3), (1.2, .3), (1.2, .62), (.62, .62), (.62, .95)], r * .8, m, z, smooth=False, xf=xf)
    for q in [(0, 1.5), (1.5, 0)]:
        px, py = xf(*q)
        ball(px, py, z, r * 2, m)


def save(name, size=None, shadow=None, lossy=90):
    sc = bpy.context.scene
    p = f'{OUT}/{name}.png'
    sc.render.filepath = p
    bpy.ops.render.render(write_still=True)
    im = Image.open(p).convert('RGBA')
    if shadow:
        dy, blur, op = shadow
        a = np.asarray(im)[..., 3].astype(np.float32)
        sh = ndimage.gaussian_filter(np.roll(a, dy, 0), blur) * op
        s = np.zeros(a.shape + (4,), np.uint8)
        s[..., :3] = (38, 24, 14)
        s[..., 3] = sh.clip(0, 255)
        im = Image.alpha_composite(Image.fromarray(s), im)
    if size:
        im = im.resize(size, Image.LANCZOS)
    im.save(f'{OUT}/{name}.webp', quality=lossy, method=6)
    print('OK', name, im.size, flush=True)


RING = [(176, 38, 48), (112, 62, 142), (34, 112, 68), (206, 132, 22), (22, 82, 88), (206, 74, 112)]


def badge(i):
    reset(900, 900, 2.28, 80)
    G = gold()
    enamel = mat('enamel', RING[i], .16, coat=1, base2=tuple(int(c * .72) for c in RING[i]), scale=3)
    lathe([(1.0, -.1), (1.03, .0), (1.02, .07), (.985, .115), (.94, .12), (.905, .09), (.895, .03)], G)
    lathe([(.9, .035), (.70, .035)], enamel)
    lathe([(.72, .03), (.715, .1), (.69, .135), (.655, .125), (.635, .07), (.63, .0)], G)
    # 琺瑯環上的掐絲雲紋與金珠
    for k in range(8):
        a = 2 * math.pi * k / 8
        ca, sa = math.cos(a), math.sin(a)
        xf = lambda px, py: ((.805 + py) * ca - px * sa, (.805 + py) * sa + px * ca)
        wire(spiral(-.085, .0, .055, 1.4, -.6, 1), .0095, G, .04, xf=xf)
        wire(spiral(.085, .0, .055, 1.4, math.pi + .6, -1), .0095, G, .04, xf=xf)
        wire([(-.04, -.03), (0, .05), (.04, -.03)], .0095, G, .04, xf=xf)
        b = a + math.pi / 8
        ball(.8 * math.cos(b), .8 * math.sin(b), .05, .026, G)
    # 中間：牙白瓷盤，植物是淺浮雕
    N = 700
    src = Image.open(f'{PLANTS}/{i}.png').convert('RGBA')
    big = Image.new('RGBA', (1400, 1400), (0, 0, 0, 0))
    big.paste(src.resize((1300, 1300), Image.LANCZOS), (50, 50))
    porcelain = Image.new('RGBA', (1400, 1400), (250, 243, 226, 255))
    tex = Image.alpha_composite(porcelain, big).convert('RGB')
    tex.save(f'{OUT}/_tex{i}.png')
    al = np.asarray(big.resize((N, N), Image.LANCZOS))[..., 3].astype(np.float32) / 255
    solid = (al > .55).astype(np.float32)
    dist = ndimage.distance_transform_edt(solid)
    hgt = np.sqrt(np.clip(dist / 9, 0, 1)) * .055
    hgt = ndimage.gaussian_filter(hgt, 1.1)
    R = .64
    g = np.linspace(-R, R, N)
    X, Y = np.meshgrid(g, -g)
    rr = np.hypot(X, Y)
    Z = hgt - .02 + .05 * np.clip(rr / R, 0, 1) ** 4
    keep = rr < R + .004
    idx = -np.ones((N, N), int)
    idx[keep] = np.arange(keep.sum())
    v = np.stack([X[keep], Y[keep], Z[keep]], 1)
    uv = np.stack([(X[keep] / R + 1) / 2, (Y[keep] / R + 1) / 2], 1)
    q = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
    q = q[(q >= 0).all(1)]
    img = D.images.load(f'{OUT}/_tex{i}.png')
    add('dish', v.tolist(), q.tolist(), mat('dish', (255, 255, 255), .3, coat=.55, image=img), uvs=uv.tolist())
    save(f'badge-{i}', (420, 420), (16, 14, .5))


def frame_profile(t, h):
    """木框截面：外圓角、中間凹槽、內側金線"""
    return [(0, -.1), (0, h * .55), (t * .06, h * .85), (t * .18, h), (t * .36, h * .98), (t * .44, h * .62), (t * .62, h * .62), (t * .7, h * .92), (t * .86, h * .86), (t, h * .1)]


def panel(name, w, h, px, paper, t=.2, wood=None, rad=.2, deco=.13, body=True, samples=80, z=.02, shadow=(14, 14, .5), base2=None):
    pad = .12
    reset(px, round(px * (h + pad * 2) / (w + pad * 2)), max(w, h) + pad * 2, samples)
    G, W = gold(), wood or rosewood()
    molding(w, h, rad, frame_profile(t, .14), W)
    molding(w - t * .84, h - t * .84, rad - t * .42, [(0, .06), (.012, .1), (.03, .105), (.042, .06)], G)
    molding(w - t * 1.86, h - t * 1.86, max(.05, rad - t * .93), [(0, 0), (.0, .07), (.014, .09), (.03, .085), (.045, .0)], G)
    slab(w - t * 1.8, h - t * 1.8, max(.06, rad - t * .9), z, mat('paper', paper, .7, bump=.12, scale=26, stretch=(1, 3, 1), base2=base2 or tuple(max(0, c - 5) for c in paper)))
    if deco:
        for sx in (1, -1):
            for sy in (1, -1):
                corner(sx, sy, -sx * (w / 2 - t - deco * .62), -sy * (h / 2 - t - deco * .62), deco, .011, G, z + .008)
    return G


def go():
    for i in range(6):
        if want(f'badge-{i}'):
            badge(i)
    if want('panel'):
        panel('panel', 2.4, 2.4, 1000, (255, 249, 232))
        save('panel', (640, 640), (12, 12, .5))
    if want('plaque'):
        G = panel('plaque', 5.0, 1.9, 1600, (134, 24, 24), t=.27, rad=.32, deco=.12, base2=(96, 12, 16))
        save('plaque', (1100, round(1100 * 2.14 / 5.24)), (12, 12, .55))
    if want('card-front') or want('card-back'):
        for back in (False, True):
            if not want('card-back' if back else 'card-front'):
                continue
            w, h, pad = 3.0, 4.2, .12
            reset(900, 1260, h * 1.0, 80)
            G = gold()
            w, h = 2.88, 4.08
            red = mat('red', (128, 24, 24), .22, coat=1, base2=(86, 12, 16), scale=3)
            body = red if back else mat('ivory', (255, 248, 230), .6, bump=.12, scale=26, stretch=(1, 3, 1), base2=(249, 240, 218))
            molding(w, h, .2, [(0, -.1), (0, .05), (.02, .085), (.06, .1), (.1, .085), (.12, .03)], G)
            slab(w - .1, h - .1, .16, .03, body)
            molding(w - .32, h - .32, .1, [(0, .02), (.008, .05), (.022, .05), (.03, .02)], G)
            for sx in (1, -1):
                for sy in (1, -1):
                    corner(sx, sy, -sx * (w / 2 - .25), -sy * (h / 2 - .25), .19, .013, G, .04)
            if back:
                lathe([(.98, .03), (.97, .1), (.93, .13), (.89, .1), (.88, .04)], G)
                add('disc', *disc(.89, .045), mat('jade', (22, 92, 74), .15, coat=1, base2=(12, 60, 52), scale=3))
                for k in range(8):  # 八瓣寶相花
                    a = 2 * math.pi * k / 8
                    xf = lambda px, py, a=a: (px * math.cos(a) - py * math.sin(a), px * math.sin(a) + py * math.cos(a))
                    wire([(0, .2), (.17, .42), (.13, .66), (0, .8), (-.13, .66), (-.17, .42)], .017, G, .055, closed=True, xf=xf)
                    wire([(0, .32), (.07, .46), (0, .62), (-.07, .46)], .011, G, .055, closed=True, xf=xf)
                    ball(*xf(.27 * .98, .27 * 2.45), .06, .028, G)
                lathe([(.2, .04), (.19, .12), (.12, .17), (0.0001, .18)], G)
                for sy in (1, -1):  # 上下卷雲
                    for sx in (1, -1):
                        wire(spiral(sx * .28, sy * 1.42, .2, 1.5, math.pi / 2 * (1 + sx), sx * sy), .015, G, .045)
                        wire(spiral(sx * .66, sy * 1.36, .15, 1.4, math.pi / 2 * (1 + sx), sx * sy), .013, G, .045)
                    ball(0, sy * 1.42, .05, .045, G)
            save('card-back' if back else 'card-front', (600, 840), (10, 8, .45))
    for i, c in enumerate(RING + [(160, 28, 30)]):  # 卡牌編號的漆面圓牌（最後一個是沒有類型時的朱紅）
        if want(f'medal-{i}'):
            reset(240, 240, 2.3, 48)
            lathe([(1.0, -.1), (1.02, .05), (.96, .14), (.88, .14), (.82, .05)], gold())
            lathe([(.84, .03), (.5, .1), (.0001, .13)], mat('lac', c, .2, coat=1, base2=tuple(int(v * .75) for v in c), scale=2))
            save(f'medal-{i}', (120, 120), (5, 4, .5))
    if want('jiaobei'):
        jiaobei()


def disc(r, z, n=96):
    return [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)], [tuple(range(n))]


def jiaobei():
    """筊杯：一面平、一面凸的新月形木塊，翻一圈算 24 格"""
    F, S = 24, 300
    sc = reset(S, S, 2.5, 48)
    red = mat('red', (190, 30, 28), .2, coat=1, base2=(140, 14, 18), scale=2)
    wood = mat('flat', (222, 158, 92), .5, coat=.3, base2=(180, 112, 58), scale=4, stretch=(1, 7, 1), bump=.08)
    U, V = 72, 24
    v, top, bot = [], [], []
    for i in range(U + 1):
        u = i / U * 2 - 1
        a = u * 1.12
        half = .36 * max(0, 1 - abs(u) ** 2.4) ** .62 + .002
        cx, cy = math.sin(a) * .98, math.cos(a) * .98 - .74
        for j in range(V + 1):
            s = j / V * 2 - 1
            r = half * s
            v.append((cx + math.sin(a) * r, cy + math.cos(a) * r, half * 1.0 * max(0, 1 - s * s) ** .5))
        for j in range(V + 1):
            s = j / V * 2 - 1
            r = half * s
            v.append((cx + math.sin(a) * r, cy + math.cos(a) * r, -.035 * max(0, 1 - s ** 8)))
    K = 2 * (V + 1)
    for i in range(U):
        for j in range(V):
            a = i * K + j
            top.append((a, a + 1, a + K + 1, a + K))
            b = a + V + 1
            bot.append((b, b + K, b + K + 1, b + 1))
    e = D.objects.new('piv', None)
    sc.collection.objects.link(e)
    for f, m in ((top, red), (bot, wood)):
        add('jb', v, f, m).parent = e
    sheet = Image.new('RGBA', (S * F, S))
    for k in range(F):
        # 第 0 格平面朝上，第 12 格凸面朝上；稍微後傾看得到厚度
        e.rotation_euler = (math.pi + 2 * math.pi * k / F, 0, 0)
        q = -.45
        cam = sc.camera
        cam.location = (0, 10 * math.sin(q), 10 * math.cos(q))
        cam.rotation_euler = (-q, 0, 0)
        sc.render.filepath = f'{OUT}/_jb.png'
        bpy.ops.render.render(write_still=True)
        sheet.paste(Image.open(f'{OUT}/_jb.png').convert('RGBA'), (S * k, 0))
    sheet.save(f'{OUT}/jiaobei.webp', quality=88, method=6)
    print('OK jiaobei', sheet.size, flush=True)


go()
