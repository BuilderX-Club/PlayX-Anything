"""Ruby III. Blender 5.1, metric rig. Run in background with -- <output folder>."""

from pathlib import Path
import json, math, sys
from math import sin, cos, pi, tau
import bpy, bmesh, numpy as np
from mathutils import Vector, Matrix, Euler

sys.path.insert(
    0, str(Path(__file__).resolve().parents[3] / "skills/playx-anything/scripts")
)
import creature_rig as cr

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.render.fps = 24
V = Vector
unit = 0.00057


def point(x, y, side=0):
    """Horizontal landmark, vertical landmark, transverse depth, in reference pixels."""
    return V((side * unit, (566 - x) * unit, (837 - y) * unit))


def interp(rows, t):
    i = min(len(rows) - 2, int(t))
    f = t - i
    a, b, c, d = (rows[max(0, min(len(rows) - 1, i + j))] for j in (-1, 0, 1, 2))
    return tuple(
        y
        + 0.5
        * f
        * (z - x + f * (2 * x - 5 * y + 4 * z - w + f * (3 * y - 3 * z + w - x)))
        for x, y, z, w in zip(a, b, c, d)
    )


def smooth(points, sub=3):
    return [interp(points, i / sub) for i in range((len(points) - 1) * sub + 1)]


# A wrap-around UV atlas. Keep pore relief, pigment and keratin separate.
def textures(w=2432, h=1088):
    u, v = np.meshgrid(
        np.arange(w, dtype=np.float32) / w, np.arange(h, dtype=np.float32) / h
    )
    rng = np.random.default_rng(1701)
    n = rng.random((128, 512), dtype=np.float32)

    def noise(u, v):
        x, y = np.floor(u).astype(int), np.floor(v).astype(int)
        f, g = u - x, v - y
        f = f * f * (3 - 2 * f)
        g = g * g * (3 - 2 * g)
        return sum(
            n[(y + j) % 128, (x + i) % 512] * (f if i else 1 - f) * (g if j else 1 - g)
            for i in range(2)
            for j in range(2)
        )

    # Jittered Voronoi boundaries keep adjacent scales separate. The flank
    # pattern follows the transverse skin coordinate, independent of the cell grid.
    limb = u > 0.759
    flank = np.cos(tau * (v - 0.5))
    cloud = noise(u * 44, v * 15)
    coarse = noise(u * 151, v * 79)
    fold = noise(u * 17, v * 7)
    x = np.where(limb, 570 * (u - 0.76), u * 397)
    y = v * np.where(limb, 94, 136)
    x += 1.22 * cloud + 0.37 * coarse
    y += 1.28 * noise(51 * u, 15 * v) + 0.27 * coarse
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    dx, dy = x - i, y - j
    d0 = np.full_like(x, 99.0)
    d1 = d0.copy()
    seed = np.zeros_like(x)
    for r in (-1, 0, 1):
        for s in (-1, 0, 1):
            a = (i + s) % 512
            b = (j + r) % 128
            cx = s + 0.5 + (n[b, a] - 0.5) * 0.64
            cy = r + 0.5 + (n[(b + 33) % 128, (a + 93) % 512] - 0.5) * 0.64
            sq = (dx - cx) ** 2 + (dy - cy) ** 2
            seed = np.where(sq < d0, n[(b + 21) % 128, (a + 14) % 512], seed)
            d1 = np.minimum(d1, np.maximum(sq, d0))
            d0 = np.minimum(d0, sq)
    d = np.sqrt(d0)
    margin = np.sqrt(d1) - d
    fill = np.clip(margin * 5.6, 0, 1)
    dome = np.maximum(0, 1 - 1.95 * d * d) ** 0.55
    phase = tau * (
        (u - 0.178) * 13.05
        - 0.126 * flank
        + 0.315 * (fold - 0.5)
        + 0.11 * (cloud - 0.5)
        + 0.061 * (seed - 0.5)
    )
    band = np.clip(1.85 * (np.cos(phase) - 0.12), 0, 1) * np.clip(
        (u - 0.157) * 57, 0, 1
    )
    band = np.where(
        u > 0.432, np.clip(0.4 + 1.55 * np.cos(tau * u * 28 + 0.55 * cloud), 0, 1), band
    )
    band = np.where(limb, 0.08 + 0.12 * cloud, band)
    # Dark vermilion valleys and warm coral highlights, broken by groups of
    # cream tubercles. Preserve red midtones beneath the jaw and on the feet.
    light = (
        (0.61 + 0.29 * dome + 0.10 * fill)
        * (0.43 + 0.57 * fill)
        * (0.69 + 0.46 * seed + 0.11 * coarse)
    )
    pigment = (0.51 + 0.51 * band + 0.18 * cloud) * light
    r = pigment
    g = pigment * (0.013 + 0.136 * band + 0.042 * seed)
    b = pigment * (0.034 + 0.162 * band + 0.038 * seed)
    gold = np.clip((flank - 0.15) * 1.4, 0, 1) * 0.18
    fleck = np.clip((seed + 0.085 * cloud - 0.993) * 37, 0, 1)
    freckle = fleck * (0.24 + 0.38 * seed) * fill
    lip = np.exp(
        -(((v - 0.292 + 0.027 * np.cos((u - 0.02) * 21)) / 0.025) ** 4)
    ) + np.exp(-(((v - 0.708 - 0.027 * np.cos((u - 0.02) * 21)) / 0.025) ** 4))
    mix = np.where(
        limb, freckle * 0.51, freckle + gold + 0.50 * lip * np.clip(3.4 - 22 * u, 0, 1)
    )
    rgb = np.stack([r + mix * 0.74, g + mix * 0.93, b + mix * 0.64], axis=2)
    turret = u > 0.933
    rays = (0.5 + 0.5 * np.cos(tau * (u - 0.935) / 0.062 * 13 + 0.48 * cloud)) ** 6
    red = (0.42 + 0.39 * rays + 0.096 * seed + 0.033 * np.cos(v * 313)) * (
        0.80 + 0.20 * dome
    )
    rgb[turret] = np.stack(
        [red, red * (0.074 + 0.061 * rays), red * (0.11 + 0.09 * rays)], axis=2
    )[turret]
    # Fine pebbled relief with slightly larger pearl scales across the lateral ridge.
    accents = (seed > 0.922) * (np.abs(flank) < 0.28) * (u < 0.4)
    rgb += accents[:, :, None] * (dome**2)[:, :, None] * np.array([0.26, 0.12, 0.084])
    ht = (
        0.13 + 0.29 * fill + 0.38 * dome + 0.10 * seed + 0.125 * fleck + 0.085 * accents
    )

    def pack(name, values, raw=False):
        img = bpy.data.images.new(name, width=w, height=h, alpha=False, is_data=raw)
        pixels = np.ones((h, w, 4), dtype=np.float32)
        pixels[:, :, :3] = np.clip(values, 0, 1)
        img.pixels.foreach_set(pixels.reshape(-1))
        img.pack()
        return img

    # Export a real tangent-space normal map, including a flat blue component.
    dv, du = np.gradient(ht)
    normals = np.stack([-du * 1.47, -dv * 1.47, np.ones_like(du)], axis=2)
    normals = normals / np.linalg.norm(normals, axis=2, keepdims=True)
    normals = 0.5 + 0.5 * normals
    albedo = pack("Ruby · vermilion pigments", rgb)
    relief = pack("Ruby · scale normals", normals, True)
    relief.scale(w * 2 // 3, h * 2 // 3)
    relief.pack()
    return albedo, relief


materials = []


def mat(name, color, rough=0.5):
    m = bpy.data.materials.new(name)
    materials.append(m)
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    m.diffuse_color = (*color, 1)
    return len(materials) - 1


skin = mat("ChameleonSkin", (0.68, 0.02, 0.029), 0.55)
cream = mat("Porcelain lip scales", (0.95, 0.56, 0.45), 0.52)
blush = mat("Rose scales", (0.79, 0.14, 0.11))
ink = mat("Labial crease", (0.056, 0.004, 0.005))
eye = mat("Pupil", (0.003, 0.0005, 0.001), 0.19)
iris = mat("Iris", (0.63, 0.29, 0.09), 0.29)
white = mat("Corneal glint", (1, 0.98, 0.87), 0.14)
claw = mat("Claws", (0.38, 0.159, 0.071))
tree = materials[skin].node_tree
shader = tree.nodes["Principled BSDF"]
shader.inputs["IOR"].default_value = 1.41
shader.inputs["Subsurface Weight"].default_value = 0.036
shader.inputs["Subsurface Radius"].default_value = (0.002, 0.001, 0.0005)
diffuse, height = textures()
for img in [diffuse, height]:
    source = tree.nodes.new("ShaderNodeTexImage")
    source.image = img
    if img == diffuse:
        tree.links.new(source.outputs["Color"], shader.inputs["Base Color"])
        source.location = (-640, 380)
    else:
        bump = tree.nodes.new("ShaderNodeNormalMap")
        bump.inputs["Strength"].default_value = 0.92
        source.location = (-910, -80)
        bump.location = (-460, -80)
        tree.links.new(source.outputs["Color"], bump.inputs["Color"])
        tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])

verts = []
tags = []
faces = []
uvs = []
indices = []


def vertex(co, tag):
    tags.append(tag)
    verts.append(tuple(co))
    return len(verts) - 1


def face(ids, material, uv=None):
    faces.append(ids)
    indices.append(material)
    uvs.extend(uv or [(0.2, 0.4)] * len(ids))


def link(a, b, ua, ub, material, lo=0, hi=1, radial=False, skip=()):
    for j in range(len(a)):
        if j in skip:
            continue
        k = (j + 1) % len(a)
        v = lo + (hi - lo) * j / len(a)
        w = lo + (hi - lo) * (j + 1) / len(a)
        coords = [(ua, v), (ua, w), (ub, w), (ub, v)]
        if radial:
            coords = [(y, x) for x, y in coords]
        face([a[j], a[k], b[k], b[j]], material, coords)


def cap(ring, co, tag, material):
    mid = vertex(co, tag)
    for i, k in enumerate(ring):
        face([k, ring[(i + 1) % len(ring)], mid], material)


def tube(rows, material, tag, uv=(0.765, 0.925), segments=12, sub=3):
    # Each row gives a centre, principal radii and weight parameter.
    path = smooth([(*c, a, b, f) for c, a, b, f in rows], sub)
    points = [v[:3] for v in path]
    basis = cr.parallel_transport_frames(points)
    for j, (q, (_, a, b)) in enumerate(zip(path, basis)):
        center = V(q[:3])
        weight = tag(q[5]) if callable(tag) else tag
        ring = [
            vertex(
                center
                + unit
                * (
                    V(a) * q[3] * cos(i * tau / segments)
                    + V(b) * q[4] * sin(i * tau / segments)
                ),
                weight,
            )
            for i in range(segments)
        ]
        u = uv[0] + (uv[1] - uv[0]) * j / (len(path) - 1)
        if j:
            link(prev, ring, previous, u, material, 0.13, 0.58)
        else:
            cap(ring, center, weight, material)
        prev = ring
        previous = u
    cap(ring, center, weight, material)


# Reusable rounded shields, nostrils and corneal lenses.
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
bm.verts.index_update()
ball = [v.co.copy() for v in bm.verts]
tris = [tuple(v.index for v in f.verts) for f in bm.faces]
bm.free()


def bead(pos, r, material, tag, basis=None):
    start = len(verts)
    for q in ball:
        dv = V((q.x * r[0], q.y * r[1], q.z * r[2])) * unit
        vertex(pos + (basis @ dv if basis is not None else dv), tag)
    for t in tris:
        face([start + i for i in t], material)


# Each section pairs a dorsal and a ventral landmark. In the neck the
# lower edge trails the skull, forming the broad gular pocket and collar.
stations = [
    (1035, 416, 1035, 426, 6),
    (1026, 411, 1020, 448, 19),
    (1005, 405, 990, 477, 34),
    (972, 397, 954, 510, 46),
    (934, 392, 924, 533, 52),
    (905, 392, 899, 535, 57),
    (873, 398, 878, 548, 54),
    (839, 408, 854, 573, 46),
    (807, 421, 832, 592, 43),
    (792, 432, 807, 610, 48),
    (800, 449, 775, 630, 52),
    (766, 456, 732, 658, 63),
    (705, 465, 678, 693, 73),
    (636, 487, 613, 718, 80),
    (567, 514, 551, 732, 79),
    (505, 549, 493, 740, 69),
    (438, 596, 439, 732, 56),
    (381, 628, 383, 721, 45),
    (331, 644, 329, 713, 39),
    (263, 645, 262, 699, 32),
    (213, 640, 213, 688, 26),
    (181, 640, 181, 681, 21),
]


def axial(x):
    return ("axial", max(0, (1035 - x) * 0.54 / 705), 0)


def angle_at(s):
    return interp(stations, s)


def side_pos(row, a):
    x, y, X, Y, w = row
    c = cos(a)
    v = 0.5 * (1 - c)
    t = x + (X - x) * v
    z = y + (Y - y) * v
    cheek = math.exp(-(((t - 917) / 78) ** 2))
    profile = 1 - 0.21 * max(c, 0) ** 2 + 0.08 * cheek
    # Extend the soft tissue into the base of each eye tower.
    orbit = math.exp(-(((t - 932) / 41) ** 2) - ((z - 434) / 38) ** 2)
    folds = math.exp(-(((t - 800) / 33) ** 2)) * cos((t + 0.47 * z) * 0.31)
    return point(t, z, sin(a) * (w * profile + orbit * 10 + folds * 1.56))


def coil(f):
    angle = tau * 1.93 * f
    r = 81 * (1 - f) ** 1.45 + 5
    return point(
        181 - r * sin(angle), 746 - r * cos(angle), -r * 0.085 * (1 - cos(angle))
    )


def bone_path(s):
    if s < 0.65:
        x = 1035 - 705 * s / 0.54 if s <= 0.54 else 330 - 149 * (s - 0.54) / 0.11
        seq = next(
            (
                j
                for j in range(len(stations) - 1)
                if stations[j][0] >= x >= stations[j + 1][0]
            ),
            len(stations) - 2,
        )
        a, b = stations[seq], stations[seq + 1]
        p = side_pos(angle_at(seq + (a[0] - x) / max(0.01, a[0] - b[0])), pi / 2)
    else:
        p = coil((s - 0.65) / 0.35)
    return p.y, p.z, 0, 0, 0, 0


# One continuous mesh runs from the nose cap all the way to the tail tip.
n = 48
body_rings = []
socket_edges = set()
transition = set()
sockets = {
    code + limb: (lo, hi, middle - 4, middle + 4)
    for code, middle in [("R", 34), ("L", 14)]
    for limb, lo, hi in [("F", 32, 44), ("H", 58, 66)]
}
for j, row in enumerate(smooth(stations, 4)):
    x = row[0]
    tag = axial(x) if x >= 330 else ("axial", 0.54 + (330 - x) * 0.11 / 149, 0)
    u = 0.006 + 0.465 * (1035 - x) / 854
    ring = [vertex(side_pos(row, tau * i / n), tag) for i in range(n)]
    if j:
        omitted = {
            k
            for lo, hi, start, end in sockets.values()
            if lo < j <= hi
            for k in range(start, end)
        }
        link(prev, ring, last, u, skin, skip=omitted)
    else:
        cap(ring, point(1036, 421), tag, skin)
    body_rings.append(ring)
    prev = ring
    last = u
for j in range(1, 137):
    f = j / 136
    tangent = (coil(f + 0.00001 if f < 1 else 1) - coil(f - 0.0001)).normalized()
    normal = V((1, 0, 0)).cross(tangent).normalized()
    across = tangent.cross(normal).normalized()
    width = 19.7 * (1 - f) ** 1.09 + 1.55
    tag = ("axial", 0.65 + 0.35 * f, 0)
    ring = [
        vertex(
            coil(f)
            + unit * width * (normal * cos(i * tau / n) + across * sin(i * tau / n)),
            tag,
        )
        for i in range(n)
    ]
    u = 0.471 + 0.275 * (1 - (1 - f) ** 2.22)
    link(prev, ring, last, u, skin)
    prev = ring
    last = u
cap(prev, coil(1), tag, skin)
# Back ridge: irregular swept triangular scutes, tapering into the tail root.
for j in range(47):
    s = 10.08 + j * 0.204
    x, y, *_ = angle_at(s)
    h = 4.5 + 6.9 * sin(j * pi / 47) + sin(j * 4.1)
    tube(
        [
            (point(x, y + 3), 6, 4, 0),
            (point(x + 1, y - 1), 5, 3, 0),
            (point(x - 6, y - h), 0.48, 0.5, 0),
        ],
        skin,
        axial(x),
        (0.22, 0.226),
        7,
        1,
    )
# The casque is a folded rim running into the brow. Two pale scale rows
# sit on the upper jaw; their centres follow the curved facial surface.
turrets = {}
for sign, side in ((-1, "R"), (1, "L")):
    tag = ("axial", 0.075, 0)

    def surf(s, theta, raised=0):
        return side_pos(angle_at(s), sign * theta) + V((sign * raised * unit, 0, 0))

    def ridgeline(samples, material):
        tube(
            [(surf(s, a, t), r, r, 0) for s, a, t, r in samples],
            material,
            tag,
            (0.064, 0.119),
            10,
            2,
        )

    ridgeline(
        [
            (4, 0.15, 0, 3),
            (5, 0.37, 1, 6),
            (6, 0.62, 1, 7),
            (7, 0.74, 1, 8),
            (8, 0.59, 2, 6),
            (9, 0.27, 1, 3),
        ],
        skin,
    )
    for j in range(19):
        s = 4.8 + j * 0.22
        f = (s - 4.8) / 4
        bead(
            surf(s, 0.38 + 0.33 * sin(f * pi), 6),
            (3.6, 5.8, 3.7),
            cream if j % 3 == 0 else blush,
            tag,
        )
    ridgeline(
        [
            (0, 0.99, 1, 1.1),
            (1, 1.31, 1, 1.5),
            (2, 1.57, 2, 1.8),
            (4, 1.89, 1, 1.9),
            (6, 2.06, 1, 2.1),
            (7, 2.25, 2, 0.6),
        ],
        ink,
    )
    for j in range(21):
        s = 0.65 + j * 0.286
        angle = 1.215 + 0.52 * min(s / 4.6, 1) + 0.22 * (s / 7) ** 3
        size = 2.05 + 2.43 * sin(j * pi / 23)
        for row in range(2):
            bead(
                surf(s + row * 0.095, angle + row * 0.117, 0.6),
                (size * 0.71, size * 1.39, size * 0.91),
                cream if (row + j) % 5 else blush,
                tag,
            )
    for i in range(5):
        for j in range(3 + i):
            r = 3.1 + 1.6 * sin((i + j) * 1.71)
            bead(
                surf(5.05 + j * 0.296 + i * 0.12, 1.12 + i * 0.149, 1.3),
                (r * 0.74, r * 1.18, r),
                blush if j % 3 else cream,
                tag,
            )
    bead(surf(1.75, 1.17, 1), (4, 10, 7), blush, tag)
    bead(surf(1.75, 1.17, 4.6), (2.3, 5, 4.1), ink, tag)
    # Nested eyelid rings and a tiny convex pupil. The outermost band is
    # anchored to the skull so the independent scan never opens a seam.
    center = point(937, 426, sign * 43)
    turrets[side] = center
    axis = V((sign, -0.13, 0.07)).normalized()
    a = V((0, 0, 1)).cross(axis).normalized()
    b = axis.cross(a)
    basis = Matrix((a, b, axis)).transposed()
    full = ("turret." + side, 1, 0)
    layers = [
        (-38, 9, 0),
        (-28, 24, 0),
        (-14, 34, 0),
        (-2, 38, 0),
        (5, 39, 0),
        (10, 38, 0.07),
        (13, 35, 0.17),
        (19, 34, 0.28),
        (24, 30, 0.54),
        (28, 24, 0.8),
        (31, 17, 0.97),
        (32, 10, 1),
        (32, 6.2, 1),
        (28, 4.7, 1),
    ]
    for j, (offset, r, t) in enumerate(layers):
        weight = ("turret." + side, t, 0)
        ring = []
        for i in range(72):
            angle = i * tau / 72
            radius = r + 0.48 * sin(angle * 24) * sin(j * 0.32)
            local = (a * cos(angle) + b * sin(angle) * 0.97) * radius + axis * offset
            ring.append(vertex(center + local * unit, weight))
        u = 0.77 + 0.2 * j / (len(layers) - 1)
        if j:
            link(last_eye, ring, old_u, u, skin, 0.935, 0.997, True)
        else:
            cap(ring, center - axis * unit * 38, tag, skin)
        last_eye = ring
        old_u = u
    cap(last_eye, center + axis * unit * 28, full, ink)
    pupil = center + axis * unit * 31.8
    for depth, w, h, material in [
        (0, 7.8, 2.6, ink),
        (1, 6.8, 2.45, iris),
        (2.7, 5.7, 2.9, eye),
    ]:
        bead(pupil + axis * depth * unit, (w, w, h), material, full, basis)
    bead(pupil + unit * (axis * 5 + b * 2.65 + a * 1.35), (1.98,) * 3, white, full)
    # Beaded orbital ring follows the lid, with the inner rim darker than the surrounding cheek.
    for j in range(30):
        theta = tau * j / 30
        angular = a * cos(theta) + b * sin(theta)
        bead(
            center + unit * (axis * 11.2 + 37 * angular),
            (2.12,) * 3,
            blush,
            ("turret." + side, 0.075, 0),
        )
    for j in range(24):
        t = tau * j / 24
        bead(
            center + unit * (axis * 12 + 34.8 * (a * cos(t) + b * sin(t))),
            (1.54,) * 3,
            blush,
            ("turret." + side, 0.18, 0),
        )

# Continuous upper and lower limb sections. The bone bends in the same plane
# as the elbow or knee, with extra radial sections either side of the joint.
toe_defs = {}
legs = []
for sign, side in ((-1, "R"), (1, "L")):
    for fore in (True, False):
        name = side + ("F" if fore else "H")

        def joint(x, y, d):
            return point(x, y, d * sign)

        root = joint(798, 560, 50) if fore else joint(452, 670, 51)
        elbow = joint(745, 681, 113) if fore else joint(499, 735, 105)
        wrist = joint(817, 816, 97) if fore else joint(394, 816, 89)
        legs.append((name, fore, sign, root, elbow, wrist))

        def limb(f):
            return ("limb." + name, f, 0)

        # Bridge the open rings in the flank to each humerus/femur. The
        # vertices at the socket rim belong to both torso and limb faces.
        lo, hi, start, stop = sockets[name]
        edge = (
            [(i, start) for i in range(lo, hi)]
            + [(hi, j) for j in range(start, stop)]
            + [(i, stop) for i in range(hi, lo, -1)]
            + [(lo, j) for j in range(stop, start, -1)]
        )
        rim = [body_rings[i][j] for i, j in edge]
        assert len(rim) == (40 if fore else 32)
        for k in rim:
            socket_edges.add(k)
        axis = (elbow - root).normalized()
        lateral = V((sign, 0, 0))

        # Match the angular ordering of each limb to its own side of the body.
        def direction(k):
            d = V(verts[rim[k]]) - root
            d.x = 0
            return d.normalized()

        a = direction(0)
        b = lateral.cross(a)
        if b.dot(direction(1)) < 0:
            b.negate()

        def radial(j):
            theta = tau * j / len(rim)
            return a * cos(theta) + b * sin(theta)

        def shoulder_tag(q):
            return ("collar." + name, q, 0)

        # Anchor the shoulder blade high and behind the elbow; a soft valley at
        # the axilla folds into the loaded limb. The hip is flatter and narrower.
        previous = rim
        for layer, (fraction, depth, radius, bend, arm_weight) in enumerate(
            [
                (0.18, 1, 49, 0, 0.04),
                (0.4, 5, 46, 0.04, 0.10),
                (0.72, 10, 43, 0.09, 0.17),
                (1, 12, 40, 0.16, 0.23),
                (1, 11, 38, 0.24, 0.31),
                (1, 14, 36, 0.34, 0.46),
                (1, 21, 34, 0.50, 0.62),
                (1, 25, 33, 0.64, 0.78),
            ]
        ):
            socket = []
            rot = lateral.rotation_difference(lateral.lerp(axis, bend).normalized())
            for j, base_id in enumerate(rim):
                ray = radial(j)
                w = radius if fore else radius * 0.86
                raised = max(0, ray.z)
                w *= 1 + 0.07 * raised - 0.042 * ray.y
                scapula = V((0, 6, 6)) * raised * (1 - bend) if fore else V((0, 0, 0))
                along = lateral.lerp(axis, bend)
                offset = along * (depth + raised * 5) + (rot @ ray) * w + scapula
                t = V(verts[base_id]).lerp(root + unit * offset, fraction)
                socket.append(vertex(t, shoulder_tag(arm_weight)))
            if layer < 5:
                transition.update(socket)
            link(
                previous,
                socket,
                0.766 + 0.005 * layer,
                0.771 + 0.005 * layer,
                skin,
                0.595,
                0.978,
            )
            previous = socket
        # Rotate the loop around the elbow by parallel transport. Each tube
        # section shares its vertices with the preceding ring.
        rows = [
            (root.lerp(elbow, u), r, u)
            for u, r in ((0.20, 33), (0.32, 32), (0.49, 31), (0.67, 28), (0.845, 26))
        ]
        rows.append((elbow, 24, 1))
        for u, r in ((0.13, 24), (0.31, 26), (0.55, 23), (0.77, 19), (0.89, 17)):
            rows.append((elbow.lerp(wrist, u), r, 1 + u))
        # Ease the wrist into the palm. Continuous rings avoid a visible cuff.
        rows.extend(
            [
                (wrist + unit * V((0, 2, 4)), 16.6, 1.94),
                (wrist + unit * V((0, -4, -1)), 16.2, 2.07),
                (wrist + unit * V((0, -11, -4)), 16.1, 2.26),
                (wrist + unit * V((0, -18, -6)), 13.8, 2.49),
                (wrist + unit * V((0, -27, -7)), 9.6, 2.63),
                (wrist + unit * V((0, -34, -8)), 3.5, 2.73),
            ]
        )
        rows[4] = (rows[4][0].lerp(rows[5][0], 0.08), 26, 0.85)
        rows[5] = ((rows[4][0] + rows[5][0] * 2 + rows[6][0]) / 4, 24, 1)
        curve = smooth([(*p, r, k) for p, r, k in rows], 2)
        vector = axis
        turn = lateral.rotation_difference(vector)
        last_uv = 0.762
        for idx, q in enumerate(curve):
            t = V(q[:3])
            tangent = (
                V(curve[min(len(curve) - 1, idx + 1)][:3])
                - V(curve[max(0, idx - 1)][:3])
            ).normalized()
            turn = vector.rotation_difference(tangent) @ turn
            vector = tangent
            loop = []
            for j in range(len(rim)):
                vec = turn @ radial(j)
                palm = cr.smoothstep(1.93, 2.36, q[4])
                vec.x *= 1 + 0.48 * palm
                vec.z *= 1 - 0.17 * palm
                loop.append(vertex(t + vec * unit * q[3], limb(q[4])))
            slot = 0.775 + 0.15 * idx / (len(curve) - 1)
            link(previous, loop, last_uv, slot, skin, 0.125, 0.55)
            last_uv = slot
            previous = loop
        cap(previous, t, limb(2.73), skin)
        # The inner and outer mitten groups swap digit counts on the rear
        # feet. Five separate skin envelopes share a palm and flex at lift-off.
        inner = 3 if fore else 2
        for index in range(5):
            outside = index >= inner
            count = 5 - inner if outside else inner
            rank = index - inner if outside else index
            relative = rank - (count - 1) / 2
            side_dir = 1 if outside else -1
            advance = (44 if outside else 59) - relative**2 * 4 + relative * 4
            spread = side_dir * (14 + advance * 0.135) + relative * 13.6

            def toe(frac, h):
                fan = (side_dir * 5) * (1 - frac) + spread * frac
                return wrist + unit * V((sign * fan, -advance * frac, h - 21))

            label = f"{name}_{index + 1}"
            toe_defs[label] = (name, toe(0.37, 11), toe(0.93, 11), side_dir, relative)

            def digit(t):
                return ("toe." + label, t, 0)

            tube(
                [
                    (toe(0.09, 14), 9.1, 8.8, 0),
                    (toe(0.28, 12), 10.3, 10.1, 0.1),
                    (toe(0.47, 10), 8.8, 9.5, 0.48),
                    (toe(0.62, 10), 7.7, 8.3, 0.78),
                    (toe(0.77, 11), 7.9, 8.0, 0.94),
                    (toe(0.91, 10.2), 6.55, 6.4, 1),
                    (toe(1, 8), 4.9, 4.4, 1),
                    (toe(1.055, 7.1), 2.4, 2.1, 1),
                ],
                skin,
                digit,
                (0.771, 0.805),
                10,
                2,
            )
            # Three dorsal shields follow each digit as it folds.
            for j, (u, h) in enumerate([(0.49, 18.8), (0.658, 17.3), (0.795, 18.6)]):
                bead(toe(u, h), (3.6, 2.5, 1.32), blush, digit(0.59 + j * 0.17))

            # A recurved tip with a broader ochre root and a dark point.
            def tip(d, h):
                return toe(1, h) + unit * V((sign * relative * d * 0.28, -d * 0.8, 0))

            tube(
                [
                    (tip(-3, 9.1), 3.7, 3, 1),
                    (tip(3, 9.9), 3.1, 2.7, 1),
                    (tip(9, 8.6), 2.25, 1.8, 1),
                    (tip(13.4, 5.3), 1.36, 1.02, 1),
                    (tip(15.3, 0.82), 0.24, 0.24, 1),
                ],
                claw,
                digit,
                segments=8,
                sub=2,
            )
# Shape load-bearing pads directly on the sole plane in rest space.
# The toe envelope transitions back to the uncompressed knuckle above it.
for i, (tag, weight, _) in enumerate(tags):
    if not tag.startswith("toe."):
        continue
    x, y, z = verts[i]
    if z < 0.0035:
        verts[i] = (
            x,
            y,
            max(0.000015, z - 0.00074 * (1 - cr.smoothstep(0.0013, 0.0035, z))),
        )

mesh = bpy.data.meshes.new("Ruby III · continuous dorsal surface")
# Remove unused station vertices after opening the limb sockets.
used = sorted(set(i for f in faces for i in f))
remap = {old: new for new, old in enumerate(used)}
tags = [tags[i] for i in used]
mesh.from_pydata(
    [verts[i] for i in used], [], [tuple(remap[i] for i in f) for f in faces]
)
for m in materials:
    mesh.materials.append(m)
mesh.polygons.foreach_set("material_index", indices)
mesh.polygons.foreach_set("use_smooth", [True] * len(faces))
uv = mesh.uv_layers.new(name="Pigment")
uv.data.foreach_set("uv", np.asarray(uvs, dtype=np.float32).ravel())
bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
bm.verts.ensure_lookup_table()
# Fair both sides of the welded boundary, including corner poles.
boundary = [bm.verts[remap[i]] for i in socket_edges | transition]
border = {v for u in boundary for edge in u.link_edges for v in edge.verts}
for _ in range(21):
    bmesh.ops.smooth_vert(
        bm,
        verts=list(border),
        factor=0.52,
        use_axis_x=True,
        use_axis_y=True,
        use_axis_z=True,
    )
for i in socket_edges:
    assert all(e.is_manifold for e in bm.verts[remap[i]].link_edges), (
        "open seam at shoulder or hip"
    )
bm.to_mesh(mesh)
bm.free()
mesh.update()
assert len(tags) == len(mesh.vertices)
obj = bpy.data.objects.new("Ruby III", mesh)
scene.collection.objects.link(obj)

# Rig pivots are generated from the same sections as the mesh.
data = bpy.data.armatures.new("Ruby skeleton")
arm = bpy.data.objects.new("RubyRig", data)
scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")


def bone(name, a, b, parent=None, join=False):
    q = data.edit_bones.new(name)
    q.head = a
    q.tail = b
    if parent:
        q.parent = data.edit_bones[parent]
        q.use_connect = join


bone("root", V((0, 0, 0)), V((0, -0.04, 0)))


def spine(s):
    if s >= 0.65:
        return coil(min(1, (s - 0.65) / 0.35))
    y, z, *_ = bone_path(s)
    return V((0, y, z))


knots = [0.54, 0.429, 0.339, 0.245, 0.204, 0.0]
names = ["pelvis", "spine_01", "spine_02", "neck", "head"]
for i, name in enumerate(names):
    bone(
        name, spine(knots[i]), spine(knots[i + 1]), names[i - 1] if i else "root", i > 0
    )
for side, center in turrets.items():
    bone(
        "eye_turret." + side,
        center,
        center + V((0.018 if side == "L" else -0.018, -0.002, 0.001)),
        "head",
    )
tail_knots = [0.54, 0.595, 0.65] + [0.65 + 0.35 * i / 7 for i in range(1, 8)]
tail_chain = []
for i, (a, b) in enumerate(zip(tail_knots, tail_knots[1:])):
    name = f"tail_{i + 1:02d}"
    bone(name, spine(a), spine(b), tail_chain[-1][0] if i else "pelvis", i > 0)
    tail_chain.append((name, (a + b) * 0.5))
limbs = {}
for code, fore, sign, a, b, c in legs:
    names = tuple(
        name + "." + code[0]
        for name in (
            ("upper_arm", "forearm", "hand") if fore else ("thigh", "shin", "foot")
        )
    )
    if fore:
        blade = "scapula." + code[0]
        bone(blade, point(739, 495, sign * 33), a, "spine_02")
    bone(names[0], a, b, blade if fore else "pelvis")
    bone(names[1], b, c, names[0], True)
    bone(names[2], c, c + V((0, -0.025, 0)), names[1], True)
    limbs[code] = (names, (a - b).length, (b - c).length, c, sign, fore)
for label, (code, a, b, _, _) in toe_defs.items():
    bone("digit_" + label, a, b, limbs[code][0][2])
bpy.ops.object.mode_set(mode="OBJECT")
soft = obj.modifiers.new("Contour smoothing", "SMOOTH")
smooth_group = obj.vertex_groups.new(name="Limb silhouette")
smooth_group.add(
    [i for i, (kind, t, _) in enumerate(tags) if kind.startswith("limb.") and t < 2.21],
    1,
    "REPLACE",
)
soft.vertex_group = smooth_group.name
soft.iterations = 2
soft.factor = 0.6
obj.parent = arm
modifier = obj.modifiers.new("Skin • linear glTF weights", "ARMATURE")
modifier.object = arm
vgs = {b.name: obj.vertex_groups.new(name=b.name) for b in arm.data.bones}
# Rigid skull, then a gradual 2-joint blend through the actual collar.
weights = [
    ("head", 0.175),
    ("neck", 0.231),
    ("spine_02", 0.291),
    ("spine_01", 0.389),
    ("pelvis", 0.487),
    *tail_chain,
]
for i, (part, t, _) in enumerate(tags):
    if part == "axial":
        pairs = cr.blend_axial_chain(t, weights)
    elif part.startswith("turret."):
        pairs = [("head", 1 - t), ("eye_" + part, t)]
    elif part.startswith("toe."):
        label = part.split(".")[1]
        code = toe_defs[label][0]
        k = cr.smoothstep(0.12, 0.87, t)
        pairs = [(limbs[code][0][2], 1 - k), ("digit_" + label, k)]
    elif part.startswith("collar."):
        code = part.split(".")[1]
        names, *_, fore = limbs[code]
        muscle = cr.smoothstep(0.21, 0.94, t) * 0.74
        gliding = (1 - muscle) * cr.smoothstep(0, 0.29, t) if fore else 0
        pairs = [
            ("spine_02" if fore else "pelvis", 1 - muscle - gliding),
            ("scapula." + code[0], gliding),
            (names[0], muscle),
        ]
    else:
        names, *_, fore = limbs[part.split(".")[1]]
        pairs = cr.blend_limb_chain(
            t, "scapula." + part[5] if fore else "pelvis", *names, joint_half_width=0.31
        )
    for name, weight in pairs:
        if weight > 0:
            vgs[name].add([i], weight, "REPLACE")
pb = arm.pose.bones
for b in pb:
    b.rotation_mode = "QUATERNION"


def orient(name, x=0, y=0, z=0):
    pb[name].rotation_quaternion = Euler((x, y, z), "XYZ").to_quaternion()


def plant(code, goal, pole, tip):
    names, L1, L2, *_ = limbs[code]
    root, mid, wrist = [pb[n] for n in names]
    a, b = cr.solve_two_bone_ik(root.head, goal, L1, L2, pole)
    for joint, dest in [(root, a), (mid, b), (wrist, V(b) + V(tip) * 0.025)]:
        cr.align_pose_bone_swing(arm, joint, joint.head, dest)
        bpy.context.view_layer.update()
    return (wrist.head - V(goal)).length


def animate(name, frames):
    action, _ = cr.create_slotted_action(arm, name)
    action.use_fake_user = True
    moving = name == "ChameleonWalk"
    prev = {}
    max_error = 0
    for frame in range(frames + 1):
        scene.frame_set(frame + 1)
        for b in pb:
            b.matrix_basis = Matrix.Identity(4)
        u = (frame % frames) / frames
        theta = u * tau
        if moving:
            pb["pelvis"].location = V(
                (0.0031 * sin(theta), 0, -0.004 - 0.002 * cos(2 * theta))
            )
            orient(
                "pelvis", 0.012 * cos(2 * theta), 0.037 * cos(theta), 0.095 * sin(theta)
            )
            orient("spine_01", 0, -0.018 * cos(theta), -0.073 * sin(theta))
            orient("spine_02", 0, -0.018 * cos(theta), -0.057 * sin(theta))
            orient("neck", 0.013 * sin(theta * 2), 0, 0.018 * sin(theta))
            orient("head", 0.021 * cos(2 * theta), 0, 0.017 * sin(theta))
        elif name == "Idle":
            orient("spine_02", 0.012 * sin(theta))
            orient("neck", 0.016 * sin(theta + 0.43))
            orient(
                "head",
                0.024 * sin(theta - 0.32),
                0.012 * sin(theta * 2),
                0.046 * sin(theta),
            )
        for i, side in enumerate("LR"):
            gaze = cr.saccade_dwell(2 * theta + i * 1.72) if frames > 1 else 0
            orient(
                "eye_turret." + side,
                0.145 * gaze,
                0,
                0.139 * math.sin(theta * 2 - i * 0.73) if frames > 1 else 0,
            )
        for i, joint in enumerate(tail_chain):
            lag = theta - 0.38 * i
            orient(
                joint[0],
                0.012 * sin(lag),
                0.009 * cos(lag),
                (0.044 if moving else 0.009) * sin(lag),
            )
        for side, phase in [("L", pi), ("R", 0)]:
            load = (
                0.063 * sin(theta + phase)
                if moving
                else (0.115 if side == "R" and name == "Reach" else 0.008 * sin(theta))
            )
            orient("scapula." + side, load, 0.36 * load, -0.54 * load)
        bpy.context.view_layer.update()
        for code, phase in [("RF", 0), ("LH", 0.88), ("LF", 0.5), ("RH", 0.38)]:
            _, _, _, at, sign, fore = limbs[code]
            pole = (sign * 0.7, 0.82 if fore else -0.95, 0.13)
            tip = (0, -1, 0)
            lift = 0
            if moving:
                f = (u - phase) % 1
                duty = 0.62
                q = max(0, (f - duty) / (1 - duty))
                push = f / duty if f < duty else 1 - cr.smoothstep(0, 1, q)
                lift = sin(q * pi) ** 1.35
                goal = at + V((sign * 0.008 * lift, (push - 0.5) * 0.061, 0.021 * lift))
                tip = (0, -1, -0.095 * lift)
            else:
                goals = {
                    "RF": (888, 816, 104),
                    "LF": (729, 816, 93),
                    "RH": (360, 816, 90),
                    "LH": (539, 816, 81),
                }
                x, y, w = goals[code]
                goal = point(x, y, sign * w)
                if name == "Reach" and code == "RF":
                    goal = point(1006, 556, -89)
                    pole = (-0.93, -0.05, -0.86)
                    tip = (-0.17, -0.61, 0.78)
            err = plant(code, goal, pole, tip)
            # Curl the two toe bundles in opposite directions during swing.
            # Ease open before contact so the tips land with the plantar pads.
            for digit_index in range(5):
                label = f"{code}_{digit_index + 1}"
                _, _, _, direction, rank = toe_defs[label]
                flex = lift * (0.19 + 0.05 * rank)
                spread = lift * 0.105
                if name == "Reach" and code == "RF":
                    flex = 0.27 + 0.095 * rank
                    spread = -0.24
                orient(
                    "digit_" + label,
                    -flex,
                    0.042 * direction * lift,
                    sign * direction * spread,
                )
            if goal.z < 0.013:
                max_error = max(max_error, err)
        for b in pb:
            q = b.rotation_quaternion
            if b.name in prev and q.dot(prev[b.name]) < 0:
                q.negate()
            prev[b.name] = q.copy()
            b.keyframe_insert(data_path="rotation_quaternion", frame=frame + 1)
        pb["pelvis"].keyframe_insert(data_path="location", frame=frame + 1)
    print(name, "max grounded wrist error", max_error, flush=True)
    report = cr.audit_deformed_animation(obj, n_frames=frames)
    report["wristError"] = max_error
    return report


scene.frame_start = 1
scene.frame_end = 96
audit = {
    name: animate(name, length)
    for name, length in [("ChameleonWalk", 72), ("Idle", 96), ("Reach", 1)]
}
for name, record in audit.items():
    assert record["loopSeamMaxVertexDelta"] < 0.00001, name
    assert (
        record["worstFloorPenetration"] > -0.0001 and record["maxFloorHover"] < 0.0001
    ), name
    assert record["wristError"] < 0.001, name
audit["socketBoundaryVertices"] = len(socket_edges)
audit["animatedDigits"] = len(toe_defs)
audit.update(
    vertices=len(mesh.vertices), polygons=len(mesh.polygons), joints=len(data.bones)
)
scene.frame_set(1)
cr.setup_warm_softbox_studio(
    scene, center=(0, 0, 0.12), key_energy=43, camera_bg=(0.99, 0.553, 0.304, 1)
)
cam = bpy.data.objects.new("Side profile", bpy.data.cameras.new("Portrait"))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.type = "ORTHO"
cam.data.ortho_scale = 0.63
cam.location = (-1, -0.028, 0.188)
cam.rotation_euler = (
    (V((0, 0, 0.129)) - cam.location).to_track_quat("-Z", "Y").to_euler()
)
scene.render.engine = "CYCLES"
scene.cycles.samples = 20
scene.cycles.use_denoising = True
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            sp = area.spaces.active
            sp.region_3d.view_distance = 0.74
            sp.region_3d.view_location = (0, 0, 0.12)
            sp.region_3d.view_rotation = cam.rotation_euler.to_quaternion()
            sp.overlay.show_overlays = False
            sp.shading.color_type = "TEXTURE"
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out / "Ruby.blend"), compress=True)
# The editable .blend retains lossless pigment and normal maps.
bpy.ops.export_scene.gltf(
    filepath=str(out / "Ruby.glb"),
    check_existing=False,
    export_format="GLB",
    export_image_format="JPEG",
    export_jpeg_quality=94,
    export_yup=True,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_skins=True,
    export_influence_nb=4,
    export_def_bones=True,
    export_rest_position_armature=True,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_frame_range=False,
    export_force_sampling=True,
    export_anim_slide_to_zero=True,
    export_optimize_animation_size=True,
    export_reset_pose_bones=True,
)
audit["bytes"] = (out / "Ruby.glb").stat().st_size
(out / "audit.json").write_text(json.dumps(audit, indent=2))
bpy.ops.mesh.primitive_plane_add(size=100, location=(0, 0, -0.0002))
ground = bpy.context.object
ground.is_shadow_catcher = True
for name in ["Reach", "Idle"]:
    arm.animation_data.action = bpy.data.actions[name]
    arm.animation_data.action_slot = bpy.data.actions[name].slots[0]
    scene.frame_set(1)
    scene.render.filepath = str(out / (name + ".png"))
    bpy.ops.render.render(write_still=True)
