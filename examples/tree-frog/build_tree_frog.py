"""Independent 3D Tree Frog transfer validation for PlayX-Anything (Blender 5.1+).

Built exclusively using the generalized `skills/playx-anything/scripts/creature_rig.py`
toolkit to verify cross-species transfer on a radically different body plan & gait:
- Body plan: Tailless (0 tail bones), wide dorsoventrally-flattened horizontal amphibian
  torso, inflating vocal throat sac (`gular_sac` bone), dorsal-lateral golden-amber
  dome eyes with horizontal-oval pupils, 4-fingered forefeet & 5-toed hindfeet tipped
  with round adhesive toe-pad discs, and 1:2.2 sprawling Z-folded hindlegs.
- Locomotion (60 frames @ 24 fps = 2.50s loop): Grounded vocal-sac breath & crouch
  anticipation (world-space 2-bone IK foot lock at Z=0) -> ballistic parabolic jump
  with 140-deg hindleg kick extension -> forelimb-cushioned landing & Z-leg re-tuck.
"""
from __future__ import annotations

import json
import math
import random
import sys
from pathlib import Path

sys.dont_write_bytecode = True

import bmesh
import bpy
from mathutils import Euler, Vector

HERE = Path(__file__).resolve().parent
SKILL_SCRIPTS = HERE.parents[1] / "skills" / "playx-anything" / "scripts"
if str(SKILL_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SKILL_SCRIPTS))

import creature_rig as cr
from creature_rig import lerp, smoothstep


def parse_cli():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    out_dir = Path(argv[0]).resolve() if argv else Path("out/creature-frog/v1").resolve()
    mode = argv[1] if len(argv) > 1 else "textured"
    return out_dir, mode


def build_frog_eye_texture(size: int = 256):
    """Warm ruby-amber / golden amphibian iris with horizontal-oval dark pupil & catchlight."""
    pxs = [0.0] * (size * size * 4)
    for py in range(size):
        dy = (py / (size - 1)) * 2.0 - 1.0
        for px in range(size):
            dx = (px / (size - 1)) * 2.0 - 1.0
            r = math.hypot(dx, dy)
            # Horizontal-elliptical amphibian pupil (wider in X, narrower in Y!)
            p_ell = math.hypot(dx / 0.46, dy / 0.28)
            ang = math.atan2(dy, dx)
            idx = (py * size + px) * 4
            hl = 0.22 * math.exp(-(((dx + 0.15) / 0.10) ** 2 + ((dy - 0.17) / 0.10) ** 2))
            if p_ell < 1.0:
                c = (0.016 + 0.25 * hl, 0.016 + 0.25 * hl, 0.022 + 0.24 * hl)
            elif r < 0.90:
                u = clamp_01((r - 0.28) / 0.62)
                veins = 0.88 + 0.12 * math.sin(ang * 22.0 + 0.5 * math.cos(r * 18.0))
                # Warm golden-coral to rich ruby-amber outer iris
                r_col = lerp(0.95, 0.78, u) * veins + 0.20 * hl
                g_col = lerp(0.54, 0.22, u) * veins + 0.18 * hl
                b_col = lerp(0.12, 0.07, u) * veins + 0.14 * hl
                c = (min(1.0, r_col), min(1.0, g_col), min(1.0, b_col))
            else:
                c = (0.14, 0.28, 0.18)
            pxs[idx], pxs[idx + 1], pxs[idx + 2], pxs[idx + 3] = c[0], c[1], c[2], 1.0

    img = bpy.data.images.new("TreeFrogIrisTex", width=size, height=size, alpha=False)
    img.pixels.foreach_set(pxs)
    img.pack()
    return img


def clamp_01(x: float) -> float:
    return 0.0 if x < 0.0 else (1.0 if x > 1.0 else x)


def build_frog_skin_textures(w_size: int = 1024, h_size: int = 512):
    """Smooth moist satin-jade leaf-frog dorsal skin + warm apricot flank + cream belly & orange toe pads."""
    rng = random.Random(202607)
    gx_n, gy_n = 160, 48
    cells = [
        (
            (gx + 0.2 + 0.6 * rng.random()) / gx_n,
            (gy + 0.2 + 0.6 * rng.random()) / gy_n,
            rng.random(),
        )
        for gy in range(gy_n)
        for gx in range(gx_n)
    ]

    albedo = [0.0] * (w_size * h_size * 4)
    bump = [0.0] * (w_size * h_size * 4)

    for py in range(h_size):
        v = py / h_size  # 0 = ventral belly/sac, 0.36 = lateral flank, 1.0 = dorsal back
        gy_i = int(v * gy_n) % gy_n
        for px in range(w_size):
            u_raw = px / w_size
            idx = (py * w_size + px) * 4

            # Zone C: U in [0.86, 1.00] -> Warm tangerine-apricot adhesive toe-pad discs & digits!
            if u_raw >= 0.86:
                tu = (u_raw - 0.86) / 0.14
                pad_glow = smoothstep(0.25, 0.85, tu)
                r = lerp(0.32, 0.88, pad_glow)
                g = lerp(0.58, 0.52, pad_glow)
                b = lerp(0.34, 0.22, pad_glow)
                albedo[idx], albedo[idx + 1], albedo[idx + 2], albedo[idx + 3] = r, g, b, 1.0
                bump[idx] = bump[idx + 1] = bump[idx + 2] = 0.54
                bump[idx + 3] = 1.0
                continue

            u = u_raw / 0.86
            gx_i = int(u * gx_n) % gx_n
            best_d2 = 9.0
            best_seed = 0.5
            for dy in (-1, 0, 1):
                ny = (gy_i + dy) % gy_n
                for dx in (-1, 0, 1):
                    nx = (gx_i + dx) % gx_n
                    cx, cy, cs = cells[ny * gx_n + nx]
                    ddx = (u - cx + 0.5) % 1.0 - 0.5
                    ddy = (v - cy + 0.5) % 1.0 - 0.5
                    d2 = (ddx * gx_n) ** 2 + (ddy * gy_n) ** 2
                    if d2 < best_d2:
                        best_d2 = d2
                        best_seed = cs
            pore = math.sqrt(max(0.0, 1.0 - math.sqrt(best_d2) * 1.25))

            cloud = 0.5 + 0.28 * math.sin(u * 18.0 + 0.5) * math.cos(v * 12.0) + 0.22 * math.sin(u * 37.0 - v * 21.0)

            # Lush celadon-leaf dorsal green
            dorsal_w = smoothstep(0.42, 0.92, v)
            r = lerp(0.28, 0.34, dorsal_w) * lerp(0.94, 1.06, cloud)
            g = lerp(0.60, 0.66, dorsal_w) * lerp(0.95, 1.05, cloud)
            b = lerp(0.36, 0.34, dorsal_w) * lerp(0.94, 1.06, cloud)

            # Subtle organic moss dorsal spots
            spot = smoothstep(0.66, 0.88, cloud) * smoothstep(0.48, 0.65, v) * (1.0 - smoothstep(0.75, 0.85, u))
            r = lerp(r, 0.20, spot * 0.36)
            g = lerp(g, 0.48, spot * 0.36)
            b = lerp(b, 0.30, spot * 0.36)

            # Warm apricot-cream lateral flank ribbon separating green back from porcelain belly (v ~ 0.34)
            flank_line = math.exp(-(((v - 0.34) / 0.045) ** 2)) * (1.0 - smoothstep(0.72, 0.80, u))
            r = lerp(r, 0.86, flank_line * 0.72)
            g = lerp(g, 0.78, flank_line * 0.72)
            b = lerp(b, 0.48, flank_line * 0.72)

            # Soft warm ivory-peach belly & vocal throat sac (v < 0.30, finer granular belly texture)
            belly = 1.0 - smoothstep(0.08, 0.30, v)
            sac_warm = (1.0 - smoothstep(0.18, 0.34, u)) * belly
            r = lerp(r, lerp(0.84, 0.90, sac_warm), belly * 0.88)
            g = lerp(g, lerp(0.85, 0.80, sac_warm), belly * 0.88)
            b = lerp(b, lerp(0.74, 0.64, sac_warm), belly * 0.88)

            # Gentle frog smile mouth line on head (u < 0.25, v ~ 0.35)
            mouth = (1.0 - smoothstep(0.20, 0.26, u)) * smoothstep(0.005, 0.03, u) * math.exp(-(((v - 0.35) / 0.016) ** 2))
            r = lerp(r, 0.16, mouth * 0.55)
            g = lerp(g, 0.36, mouth * 0.55)
            b = lerp(b, 0.24, mouth * 0.55)

            # Smooth moist amphibian micro-pore shading (much smoother on back, gently pebbly on belly!)
            grain_amp = lerp(0.14, 0.05, smoothstep(0.25, 0.55, v))
            shade = lerp(1.0 - grain_amp, 1.0 + 0.5 * grain_amp, pore)
            if best_seed > 0.955 and v > 0.48 and u < 0.72:
                # Tiny round golden leaf-frog dew-fleck localized to cell center
                fleck = smoothstep(0.62, 0.92, pore) * 0.52
                r, g, b = lerp(r, 0.84, fleck), lerp(g, 0.86, fleck), lerp(b, 0.54, fleck)

            albedo[idx] = min(1.0, r * shade)
            albedo[idx + 1] = min(1.0, g * shade)
            albedo[idx + 2] = min(1.0, b * shade)
            albedo[idx + 3] = 1.0

            bh = 0.5 + (0.24 if v < 0.35 else 0.10) * pore - 0.18 * mouth
            bump[idx] = bump[idx + 1] = bump[idx + 2] = clamp_01(bh)
            bump[idx + 3] = 1.0

    img_alb = bpy.data.images.new("TreeFrogAlbedo", width=w_size, height=h_size, alpha=False)
    img_alb.pixels.foreach_set(albedo)
    img_alb.pack()

    img_bmp = bpy.data.images.new("TreeFrogBump", width=w_size, height=h_size, alpha=False, is_data=True)
    img_bmp.colorspace_settings.name = "Non-Color"
    img_bmp.pixels.foreach_set(bump)
    img_bmp.pack()
    return img_alb, img_bmp


def make_materials(mode: str):
    if mode == "clay":
        clay = bpy.data.materials.new("TreeFrogClay")
        bsdf = clay.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (0.56, 0.54, 0.50, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.68
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.22
        eye_mat = bpy.data.materials.new("TreeFrogEyeClay")
        eb = eye_mat.node_tree.nodes["Principled BSDF"]
        eb.inputs["Base Color"].default_value = (0.26, 0.26, 0.25, 1.0)
        eb.inputs["Roughness"].default_value = 0.10
        return clay, eye_mat

    img_alb, img_bmp = build_frog_skin_textures(1024, 512)
    img_eye = build_frog_eye_texture(256)

    skin = bpy.data.materials.new("TreeFrogSkin")
    nt = skin.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    # Moist satin-translucent amphibian skin (smoother dew-satin than chameleon, warm SSS!)
    bsdf.inputs["Roughness"].default_value = 0.46
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.34
    if "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = 0.22
    if "Subsurface Scale" in bsdf.inputs:
        bsdf.inputs["Subsurface Scale"].default_value = 0.018
    if "Subsurface Radius" in bsdf.inputs:
        bsdf.inputs["Subsurface Radius"].default_value = (0.52, 0.88, 0.42)

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    tex_alb.image = img_alb
    tex_alb.extension = "EXTEND"
    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])

    tex_bmp = nt.nodes.new("ShaderNodeTexImage")
    tex_bmp.image = img_bmp
    tex_bmp.extension = "EXTEND"
    bump_node = nt.nodes.new("ShaderNodeBump")
    bump_node.inputs["Strength"].default_value = 0.14
    bump_node.inputs["Distance"].default_value = 0.0020
    nt.links.new(tex_bmp.outputs["Color"], bump_node.inputs["Height"])
    nt.links.new(bump_node.outputs["Normal"], bsdf.inputs["Normal"])

    eye_mat = bpy.data.materials.new("TreeFrogIris")
    ent = eye_mat.node_tree
    eb = ent.nodes["Principled BSDF"]
    eb.inputs["Roughness"].default_value = 0.03
    if "Coat Weight" in eb.inputs:
        eb.inputs["Coat Weight"].default_value = 0.95
    etex = ent.nodes.new("ShaderNodeTexImage")
    etex.image = img_eye
    ent.links.new(etex.outputs["Color"], eb.inputs["Base Color"])
    return skin, eye_mat


def frog_station(s: float):
    """Tailless wide dorsoventrally-flattened tree-frog axial profile for s in [0, 1].
    s = 0.00..0.34 : Wide rounded U-snout -> broad head & inflatable gular throat sac
    s = 0.34..0.78 : Plump, wide, horizontal leaf-frog torso
    s = 0.78..1.00 : Rounded tailless urostyle / sacral rump (NO tail!)
    Returns (cy, cz, hw, dh, vh).
    """
    y = lerp(-0.118, 0.106, s)
    # Gently inclined resting frog posture: head higher (Z=0.072), rump lower (Z=0.046)
    cz = lerp(0.068, 0.048, smoothstep(0.12, 0.96, s)) + 0.010 * math.sin(s * math.pi)

    # Wide horizontal amphibian silhouette (hw up to 0.058 > dh 0.036 — opposite of chameleon!)
    snout_u = (max(0.0, min(1.0, (s + 0.008) / 0.18))) ** 0.46
    rump_u = (max(0.0, min(1.0, (1.014 - s) / 0.18))) ** 0.44
    waist = 1.0 - 0.07 * math.exp(-(((s - 0.72) / 0.12) ** 2))
    hw = max(0.010, 0.058 * snout_u * rump_u * waist)

    dh = max(0.006, (0.010 + 0.028 * (math.sin(s * math.pi) ** 0.68)))
    # Inflatable gular vocal sac fullness under throat (s ~ 0.18..0.36) + plump soft belly
    sac_bulge = 0.008 * math.exp(-(((s - 0.24) / 0.11) ** 2))
    vh = max(0.006, (0.009 + 0.024 * (math.sin(s * math.pi) ** 0.65) + sac_bulge))
    return y, cz, hw, dh, vh


def build_tree_frog_mesh(skin_mat, eye_mat):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    col_layer = bm.loops.layers.color.new("Col")

    ordered_tags: list[tuple] = []

    def new_v(co, tag):
        v = bm.verts.new(co)
        ordered_tags.append(tag)
        return v

    n_rings = 64
    n_seg = 32
    s_vals = [i / (n_rings - 1) for i in range(n_rings)]
    stations = [frog_station(s) for s in s_vals]
    arc_u, _ = cr.arc_length_params([(st[0], st[1], 0.0) for st in stations])

    eye_y, eye_z = -0.072, 0.088
    ring_verts = []
    ring_u = []

    for i, (cy, cz, hw, dh, vh) in enumerate(stations):
        s = s_vals[i]
        i0, i1 = max(0, i - 1), min(n_rings - 1, i + 1)
        ty = stations[i1][0] - stations[i0][0]
        tz = stations[i1][1] - stations[i0][1]
        tl = math.hypot(ty, tz) or 1.0
        ty, tz = ty / tl, tz / tl
        ny, nz = -tz, ty

        uu = 0.01 + 0.68 * arc_u[i]
        ring_u.append(uu)

        verts = []
        for j in range(n_seg):
            phi = (j / n_seg) * 2.0 * math.pi
            c_phi = math.cos(phi)
            s_phi = math.sin(phi)

            # Wide dorsolateral frog supratympanic ridge & soft flat belly
            dorsal_shoulder = 1.0 + 0.08 * math.exp(-(((abs(phi - 0.85) if phi < math.pi else abs((2 * math.pi - phi) - 0.85)) / 0.35) ** 2))
            x = hw * s_phi * dorsal_shoulder
            rad_v = dh * c_phi if c_phi >= 0 else vh * c_phi * (1.0 - 0.12 * (max(0.0, -c_phi) ** 2.0))

            # Wide cheerful frog smile groove
            if s < 0.28:
                m_env = (1.0 - smoothstep(0.22, 0.28, s)) * smoothstep(0.005, 0.03, s)
                m_g = math.exp(-(((c_phi + 0.22) / 0.11) ** 2))
                x *= 1.0 - 0.09 * m_env * m_g

            vy = cy + ny * rad_v
            vz = cz + nz * rad_v

            # Raised dorsal-lateral frog supraorbital brow mounds around (eye_y, eye_z)
            if s < 0.38 and c_phi > 0.05 and abs(s_phi) > 0.28:
                d_orb = math.hypot((vy - eye_y) / 0.026, (abs(x) - 0.035) / 0.022)
                if d_orb < 1.35:
                    vz += 0.009 * math.exp(-((d_orb / 0.72) ** 2))

            # Tag ventral throat vertices (s in [0.10..0.38], c_phi < -0.30) to inflatable gular_sac!
            sac_w = (
                smoothstep(0.08, 0.18, s)
                * (1.0 - smoothstep(0.30, 0.40, s))
                * smoothstep(-0.25, -0.78, -abs(c_phi) if c_phi < 0 else 0.0)
            )
            if c_phi >= -0.25:
                sac_w = 0.0
            else:
                sac_w = smoothstep(0.08, 0.18, s) * (1.0 - smoothstep(0.30, 0.40, s)) * smoothstep(0.25, 0.85, -c_phi)

            verts.append(new_v((x, vy, vz), ("frog_body", s, sac_w)))
        ring_verts.append(verts)

    for i in range(n_rings - 1):
        r0, r1 = ring_verts[i], ring_verts[i + 1]
        u0, u1 = ring_u[i], ring_u[i + 1]
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            f.material_index = 0
            for lp, uu, jj in zip(f.loops, (u0, u0, u1, u1), (j, jn, jn, j)):
                vv = 0.025 + 0.95 * (0.5 + 0.5 * math.cos((jj / n_seg) * 2.0 * math.pi))
                lp[uv_layer].uv = (uu, vv)
                lp[col_layer] = (0.3, 0.7, 0.3, 1.0)

    snout_c = new_v((0.0, stations[0][0] - 0.004, stations[0][1]), ("frog_body", 0.0, 0.0))
    rump_c = new_v((0.0, stations[-1][0] + 0.004, stations[-1][1]), ("frog_body", 1.0, 0.0))
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        f0 = bm.faces.new((snout_c, ring_verts[0][jn], ring_verts[0][j]))
        f1 = bm.faces.new((ring_verts[-1][j], ring_verts[-1][jn], rump_c))
        for f, uu in ((f0, 0.015), (f1, 0.68)):
            f.material_index = 0
            for lp in f.loops:
                lp[uv_layer].uv = (uu, 0.52)
                lp[col_layer] = (0.3, 0.7, 0.3, 1.0)

    # Large Glossy Dorsal-Lateral Tree-Frog Dome Eyes (.L on +X, .R on -X)
    eye_pivots = {}
    for sfx, sgn in (("L", 1.0), ("R", -1.0)):
        ex, ey, ez = sgn * 0.036, eye_y, eye_z
        eye_pivots[sfx] = Vector((ex, ey, ez))
        ax_vec = Vector((sgn * 0.78, -0.44, 0.44)).normalized()
        up_vec = Vector((-sgn * 0.32, 0.18, 0.93)).normalized()
        tan_vec = up_vec.cross(ax_vec).normalized()
        up_vec = ax_vec.cross(tan_vec).normalized()

        # Thin upper/lower frog eyelid collar + large exposed glossy ruby-amber eyeball!
        n_e = 24
        collar_rings = []
        for depth, rad, tv, tw in [(-0.004, 0.021, 0.62, 0.0), (0.003, 0.0195, 0.68, 0.5), (0.007, 0.0172, 0.72, 1.0)]:
            ring = [
                new_v(
                    Vector((ex, ey, ez)) + ax_vec * depth + (tan_vec * math.cos((j / n_e) * 2 * math.pi) + up_vec * math.sin((j / n_e) * 2 * math.pi)) * rad,
                    (f"eye.{sfx}", tw, 0.0),
                )
                for j in range(n_e)
            ]
            collar_rings.append((ring, tv))
        for ri in range(len(collar_rings) - 1):
            r0, tv0 = collar_rings[ri]
            r1, tv1 = collar_rings[ri + 1]
            for j in range(n_e):
                jn = (j + 1) % n_e
                fv = (r0[j], r0[jn], r1[jn], r1[j]) if sgn > 0 else (r0[jn], r0[j], r1[j], r1[jn])
                f = bm.faces.new(fv)
                f.material_index = 0
                for lp in f.loops:
                    lp[uv_layer].uv = (0.14, 0.72)
                    lp[col_layer] = (0.3, 0.7, 0.3, 1.0)

        eb_c = Vector((ex, ey, ez)) + ax_vec * 0.0045
        eb_r = 0.0168
        lat_rings = []
        for alpha_deg in (72.0, 50.0, 26.0):
            ar = math.radians(alpha_deg)
            rr, dd = eb_r * math.sin(ar), eb_r * math.cos(ar)
            uv_r = 0.46 * math.sin(ar) / math.sin(math.radians(72.0))
            ring = []
            for j in range(n_e):
                ang = (j / n_e) * 2.0 * math.pi
                pt = eb_c + ax_vec * dd + (tan_vec * math.cos(ang) + up_vec * math.sin(ang)) * rr
                ring.append((new_v(pt, (f"eye.{sfx}", 1.0, 0.0)), 0.5 + uv_r * math.cos(ang), 0.5 + uv_r * math.sin(ang)))
            lat_rings.append(ring)
        eb_apex = new_v(eb_c + ax_vec * eb_r, (f"eye.{sfx}", 1.0, 0.0))
        for ri in range(len(lat_rings) - 1):
            ra, rb = lat_rings[ri], lat_rings[ri + 1]
            for j in range(n_e):
                jn = (j + 1) % n_e
                quad = (ra[j], ra[jn], rb[jn], rb[j]) if sgn > 0 else (ra[jn], ra[j], rb[j], rb[jn])
                f = bm.faces.new([q[0] for q in quad])
                f.material_index = 1
                for lp, q in zip(f.loops, quad):
                    lp[uv_layer].uv = (q[1], q[2])
                    lp[col_layer] = (0, 0, 1, 1)
        ir = lat_rings[-1]
        for j in range(n_e):
            jn = (j + 1) % n_e
            tri = (ir[j], ir[jn], (eb_apex, 0.5, 0.5)) if sgn > 0 else (ir[jn], ir[j], (eb_apex, 0.5, 0.5))
            f = bm.faces.new([q[0] for q in tri])
            f.material_index = 1
            for lp, q in zip(f.loops, tri):
                lp[uv_layer].uv = (q[1], q[2])
                lp[col_layer] = (0, 0, 1, 1)

    # Asymmetric Amphibian Limbs via creature_rig.build_bezier_limb_stations!
    # Forelimbs: short sturdy sprawling arms; Hindlimbs: 2.2x longer Z-folded jumping legs!
    limb_defs = [
        # Forelimbs (shoulder -> outward elbow -> inward-planted wrist)
        ("LF", True, 1.0, Vector((0.044, -0.042, 0.052)), Vector((0.072, -0.026, 0.036)), Vector((0.054, -0.068, 0.008))),
        ("RF", True, -1.0, Vector((-0.044, -0.042, 0.052)), Vector((-0.072, -0.026, 0.036)), Vector((-0.054, -0.068, 0.008))),
        # Hindlimbs (pelvis hip -> forward/outward folded knee -> posterior ankle heel!)
        ("LH", False, 1.0, Vector((0.034, 0.076, 0.046)), Vector((0.084, 0.006, 0.054)), Vector((0.064, 0.078, 0.010))),
        ("RH", False, -1.0, Vector((-0.034, 0.076, 0.046)), Vector((-0.084, 0.006, 0.054)), Vector((-0.064, 0.078, 0.010))),
    ]

    fore_radii = [(0.021, 0.022), (0.0160, 0.0170), (0.0140, 0.0150), (0.0118, 0.0122), (0.0092, 0.0080), (0.0086, 0.0046)]
    hind_radii = [(0.026, 0.028), (0.0225, 0.0250), (0.0172, 0.0185), (0.0146, 0.0156), (0.0102, 0.0088), (0.0096, 0.0050)]

    for lname, is_fore, sgn, p_root, p_mid, p_wrist in limb_defs:
        p_collar_deep = (sgn * 0.012, p_root.y - (0.002 if is_fore else 0.010), p_root.z + 0.005)
        p_collar_mid = (sgn * 0.026, p_root.y - (0.001 if is_fore else 0.005), p_root.z + 0.002)
        p_ankle_mid = Vector((p_wrist.x, p_wrist.y - (0.004 if is_fore else 0.010), 0.0056))
        p_palm = Vector((p_wrist.x, p_wrist.y - (0.011 if is_fore else 0.026), 0.0046))

        stations_l = cr.build_bezier_limb_stations(
            p_collar_deep,
            p_collar_mid,
            p_root,
            p_mid,
            p_wrist,
            p_ankle_mid,
            fore_radii if is_fore else hind_radii,
            lname,
            joint_bulge=(sgn * 0.003, -0.003 if not is_fore else 0.002, 0.002),
        )
        # Smooth continuous amphibian tarsus / webbed palm extension from ankle into digit fan (eliminates heel cuff step!)
        stations_l.extend(
            [
                ((p_ankle_mid.x, lerp(p_ankle_mid.y, p_palm.y, 0.55), 0.0050), 0.0105 if is_fore else 0.0118, 0.0046, (f"limb.{lname}", 2.38, 0.0)),
                ((p_palm.x, p_palm.y, 0.0045), 0.0118 if is_fore else 0.0132, 0.0042, (f"limb.{lname}", 2.55, 0.0)),
                ((p_palm.x, p_palm.y - 0.004, 0.0040), 0.0102 if is_fore else 0.0115, 0.0036, (f"limb.{lname}", 2.70, 0.0)),
            ]
        )
        cr.add_lofted_tube_bmesh(
            bm, uv_layer, col_layer, new_v, stations_l,
            u_base=0.70, u_span=0.14, v_range=(0.45, 0.82), mat_idx=0, n_radial=20,
        )

        # Spread Amphibian Digits + Enlarged Round Tangerine Adhesive Toe-Pad Discs!
        # Biology: Forefoot = 4 fingers; Hindfoot = 5 long toes!
        angles_deg = (-34.0, -11.0, 12.0, 35.0) if is_fore else (-36.0, -18.0, 0.0, 18.0, 36.0)
        d_len_base = 0.019 if is_fore else 0.028
        for d_idx, a_deg in enumerate(angles_deg):
            # Inward slightly on forefeet, forward-outward on hindfeet
            yaw = math.radians(a_deg * sgn + (-12.0 * sgn if is_fore else 10.0 * sgn))
            d_dir = Vector((math.sin(yaw), -math.cos(yaw), 0.0)).normalized()
            center_boost = 1.18 - 0.10 * abs(d_idx - (len(angles_deg) - 1) * 0.5)
            dl = d_len_base * center_boost
            t0 = Vector((p_palm.x, p_palm.y + 0.004, 0.0046))
            t1 = t0 + d_dir * (dl * 0.52)
            t1.z = 0.0048
            t2 = t0 + d_dir * dl
            t2.z = 0.0036
            pad_tip = t2 + d_dir * 0.0060
            pad_tip.z = 0.0032
            cr.add_lofted_tube_bmesh(
                bm, uv_layer, col_layer, new_v,
                [
                    (t0, 0.0054, 0.0038, (f"limb.{lname}", 2.25, 0.0)),
                    (t1, 0.0036, 0.0030, (f"limb.{lname}", 2.60, 0.0)),
                    (t2, 0.0032, 0.0026, (f"limb.{lname}", 2.88, 0.0)),
                    # Plump round adhesive toe-pad bulb at the tip (mapped to tangerine Zone C U=0.88..0.98!)
                    (t2 + d_dir * 0.0026, 0.0058, 0.0033, (f"limb.{lname}", 3.0, 0.0)),
                    (pad_tip, 0.0044, 0.0024, (f"limb.{lname}", 3.0, 0.0)),
                ],
                u_base=0.84,
                u_span=0.14,
                v_range=(0.45, 0.75),
                mat_idx=0,
                n_radial=12,
            )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("TreeFrogMesh")
    bm.to_mesh(mesh)
    bm.free()

    for poly in mesh.polygons:
        poly.use_smooth = True
    mesh.materials.append(skin_mat)
    mesh.materials.append(eye_mat)
    if mesh.color_attributes:
        mesh.color_attributes.active_color = mesh.color_attributes[0]

    min_z = min(v.co.z for v in mesh.vertices)
    for v in mesh.vertices:
        v.co.z -= min_z

    obj = bpy.data.objects.new("TreeFrog", mesh)
    return obj, ordered_tags, min_z, eye_pivots, limb_defs


def build_frog_armature(mesh_obj, ordered_tags, z_shift: float, eye_pivots, limb_defs):
    arm_data = bpy.data.armatures.new("TreeFrogArmature")
    arm_obj = bpy.data.objects.new("TreeFrogRig", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def shift_pt(pt):
        return Vector(pt) - Vector((0.0, 0.0, z_shift))

    def add_bone(name, h_pt, t_pt, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(h_pt) if name == "root" else shift_pt(h_pt)
        b.tail = Vector(t_pt) if name == "root" else shift_pt(t_pt)
        if parent is not None:
            b.parent = parent
            b.use_connect = connect
        return b

    b_root = add_bone("root", (0, 0, 0), (0, -0.06, 0))
    # Tailless frog axial chain: pelvis (0.95->0.68) -> spine (0.68->0.36) -> head (0.36->0.00) + gular_sac!
    s_knots = [0.95, 0.66, 0.35, 0.00]
    ax_names = ["pelvis", "spine", "head"]
    par = b_root
    for ki, bname in enumerate(ax_names):
        y0, z0, *_ = frog_station(s_knots[ki])
        y1, z1, *_ = frog_station(s_knots[ki + 1])
        par = add_bone(bname, (0, y0, z0), (0, y1, z1), par, ki > 0)
        if bname == "pelvis":
            b_pelvis = par
        elif bname == "spine":
            b_spine = par
        elif bname == "head":
            b_head = par

    # Inflatable vocal throat sac bone under head!
    sy, sz, _, _, svh = frog_station(0.24)
    add_bone("gular_sac", (0, sy, sz - svh * 0.45), (0, sy - 0.006, sz - svh * 1.15), b_head, False)

    for sfx, sgn in (("L", 1.0), ("R", -1.0)):
        ep = eye_pivots[sfx]
        ax_d = Vector((sgn * 0.78, -0.44, 0.44)).normalized()
        add_bone(f"eye_dome.{sfx}", ep, ep + ax_d * 0.018, b_head, False)

    limb_rest_info = {}
    for lname, is_fore, sgn, p_root, p_mid, p_wrist in limb_defs:
        sfx = "L" if sgn > 0 else "R"
        lpar = b_spine if is_fore else b_pelvis
        names = ("upper_arm", "forearm", "hand") if is_fore else ("thigh", "shin", "foot")
        p_tip = p_wrist + Vector((0.0, -0.025 if is_fore else -0.045, 0.0))
        b0 = add_bone(f"{names[0]}.{sfx}", p_root, p_mid, lpar, False)
        b1 = add_bone(f"{names[1]}.{sfx}", p_mid, p_wrist, b0, True)
        b2 = add_bone(f"{names[2]}.{sfx}", p_wrist, p_tip, b1, True)
        limb_rest_info[lname] = {
            "names": (b0.name, b1.name, b2.name),
            "is_fore": is_fore,
            "sgn": sgn,
            "root": shift_pt(p_root),
            "mid": shift_pt(p_mid),
            "wrist": shift_pt(p_wrist),
            "L1": (shift_pt(p_mid) - shift_pt(p_root)).length,
            "L2": (shift_pt(p_wrist) - shift_pt(p_mid)).length,
        }

    deform_names = [b.name for b in eb if b.name != "root"]
    bpy.ops.object.mode_set(mode="OBJECT")

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    mod.use_deform_preserve_volume = True

    vgroups = {name: mesh_obj.vertex_groups.new(name=name) for name in deform_names}
    axial_knots = [("head", 0.18), ("spine", 0.52), ("pelvis", 0.82)]

    for v_idx, (kind, p_a, p_b) in enumerate(ordered_tags):
        if kind == "frog_body":
            base_pairs = cr.blend_axial_chain(p_a, axial_knots)
            sac_w = float(p_b) * 0.78
            if sac_w > 1e-4:
                scaled = [(n, w * (1.0 - sac_w)) for n, w in base_pairs] + [("gular_sac", sac_w)]
                pairs = cr.normalize_top_weights(scaled)
            else:
                pairs = base_pairs
        elif kind.startswith("eye."):
            sfx = kind.split(".")[1]
            pairs = cr.normalize_top_weights([(f"eye_dome.{sfx}", p_a), ("head", 1.0 - p_a)])
        elif kind.startswith("limb."):
            lname = kind.split(".")[1]
            info = limb_rest_info[lname]
            b_up, b_lo, b_au = info["names"]
            torso_b = "spine" if info["is_fore"] else "pelvis"
            pairs = cr.blend_limb_chain(p_a, torso_b, b_up, b_lo, b_au)
        else:
            raise ValueError(kind)
        for bname, w in pairs:
            vgroups[bname].add([v_idx], w, "REPLACE")

    return arm_obj, limb_rest_info


def animate_frog_hop_cycle(arm_obj, limb_rest_info: dict, n_frames: int = 60):
    """60f (2.50s) Biphasic Saltatory Jump & Vocal-Sac Breath Loop using creature_rig.py!
    - u in [0.00, 0.34) : Seated vocal throat-sac pulse + deep anticipation crouch (all 4 feet locked at Z=0!)
    - u in [0.34, 0.72) : Explosive ballistic parabolic leap (+9.2cm apex) with 140-deg Z-hindleg kick extension!
    - u in [0.72, 1.00) : Forelimb-cushioned landing impact absorption & hindleg Z-retuck onto Z=0!
    """
    scene = bpy.context.scene
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = n_frames

    act, slot = cr.create_slotted_action(arm_obj, "TreeFrogHop")
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"

    for f in range(1, n_frames + 2):
        scene.frame_set(f)
        u = ((f - 1) % n_frames) / float(n_frames)

        # Phase decomposition in intuitive World Space (+Z up, -Y forward; negative world_pitch = nose UP!)
        if u < 0.34:
            # Grounded vocal breathing (0..0.20) -> deep coiled crouch anticipation (0.20..0.34)
            bu = u / 0.20 if u < 0.20 else 0.0
            sac_pulse = math.sin(bu * math.pi) ** 1.2 if u < 0.20 else 0.0
            cu = smoothstep(0.18, 0.33, u)
            world_z = -0.010 * math.sin(cu * math.pi * 0.5)
            world_y = 0.014 * math.sin(cu * math.pi * 0.5)  # coils backward before launch!
            world_pitch = -0.20 * math.sin(cu * math.pi * 0.5) - 0.03 * sac_pulse  # aims nose UP for takeoff!
            airborne = 0.0
        elif u < 0.72:
            # Airborne parabolic ballistic flight (+Z UPWARD)!
            au = (u - 0.34) / 0.38
            sac_pulse = 0.0
            airborne = math.sin(au * math.pi)
            # True upward parabolic height arc peaking at +0.088 m (+8.8 cm)!
            world_z = 0.088 * (4.0 * au * (1.0 - au))
            # Forward surge and return in tracking-camera frame
            world_y = lerp(0.014, -0.024, smoothstep(0.0, 0.55, au)) + 0.024 * smoothstep(0.55, 1.0, au)
            # Pitch transitions smoothly from +19 deg nose-UP launch (-0.33) to -15 deg nose-DOWN landing (+0.26)!
            world_pitch = lerp(-0.33, 0.26, smoothstep(0.08, 0.88, au))
        else:
            # Cushioned landing compression & settle back to rest!
            lu = (u - 0.72) / 0.28
            sac_pulse = 0.25 * math.sin(smoothstep(0.35, 1.0, lu) * math.pi)
            airborne = 0.0
            cushion = math.sin(min(1.0, lu / 0.55) * math.pi) * (1.0 - smoothstep(0.4, 1.0, lu))
            world_z = -0.010 * cushion
            world_y = -0.009 * cushion
            world_pitch = 0.12 * cushion

        cr.pose_bone_world_offset(arm_obj, pb["pelvis"], (0.0, world_y, world_z), (world_pitch, 0.0, 0.0))
        pb["spine"].rotation_euler = Euler((-0.10 * airborne, 0.0, 0.0), "XYZ")
        pb["head"].rotation_euler = Euler((0.14 * airborne - 0.04 * sac_pulse, 0.0, 0.0), "XYZ")

        # Vocal throat-sac inflation & subtle eye focus
        pb["gular_sac"].location = Vector((0.0, 0.003 * sac_pulse, 0.0))
        pb["gular_sac"].scale = Vector((1.0 + 0.30 * sac_pulse, 1.0 + 0.36 * sac_pulse, 1.0 + 0.26 * sac_pulse))
        pb["eye_dome.L"].rotation_euler = Euler((0.05 * airborne, 0.0, 0.07 * math.sin(2.0 * math.pi * u)), "XYZ")
        pb["eye_dome.R"].rotation_euler = Euler((0.05 * airborne, 0.0, -0.07 * math.sin(2.0 * math.pi * u)), "XYZ")

        bpy.context.view_layer.update()

        # Solve all 4 sprawling / Z-folded limbs via creature_rig.solve_two_bone_ik & align_pose_bone_swing!
        for lname, info in limb_rest_info.items():
            b_up_n, b_lo_n, b_au_n = info["names"]
            sgn = info["sgn"]
            is_fore = info["is_fore"]
            home = info["wrist"]
            socket_w = arm_obj.matrix_world @ pb[b_up_n].head

            if airborne <= 0.0:
                # 100% locked onto Z = home.z ground plane during breathing, crouch & landing cushion!
                target_w = (home.x, home.y, home.z)
                foot_pitch = 0.0
            else:
                if is_fore:
                    # Forelimbs reach forward and downward below airborne chest in anticipation of landing!
                    reach = smoothstep(0.0, 1.0, airborne)
                    touch_level = 1.0 - smoothstep(0.74, 0.96, au)
                    air_fore_goal = (
                        socket_w.x + sgn * 0.008,
                        socket_w.y - 0.032,
                        max(home.z + 0.014, socket_w.z - 0.035),
                    )
                    target_w = cr.v_lerp(home, air_fore_goal, reach)
                    foot_pitch = -0.24 * reach * touch_level
                else:
                    # Explosive 140-deg Z-hindleg kick extension trailing backward, leveling flat before touchdown!
                    kick = smoothstep(0.0, 1.0, airborne ** 0.72)
                    touch_level = 1.0 - smoothstep(0.68, 0.94, au)
                    air_hind_goal = (
                        socket_w.x + sgn * 0.016,
                        socket_w.y + 0.108,
                        max(home.z + 0.022, socket_w.z - 0.032),
                    )
                    target_w = cr.v_lerp(home, air_hind_goal, kick)
                    foot_pitch = -0.58 * kick * touch_level

            # Sprawling pole vector: elbows flare laterally; frog knees flare strongly forward-outward!
            pole = (sgn * 0.92, 0.25 if is_fore else -0.85, 0.22)
            joint_w, wrist_w = cr.solve_two_bone_ik(socket_w, target_w, info["L1"], info["L2"], pole)

            cr.align_pose_bone_swing(arm_obj, pb[b_up_n], socket_w, joint_w)
            bpy.context.view_layer.update()

            joint_act = arm_obj.matrix_world @ pb[b_lo_n].head
            cr.align_pose_bone_swing(arm_obj, pb[b_lo_n], joint_act, wrist_w)
            bpy.context.view_layer.update()

            wrist_act = arm_obj.matrix_world @ pb[b_au_n].head
            tip_dir = Vector((0.0, -math.cos(foot_pitch), math.sin(foot_pitch))).normalized()
            cr.align_pose_bone_swing(arm_obj, pb[b_au_n], wrist_act, wrist_act + tip_dir * 0.030)
            bpy.context.view_layer.update()

        for b in pb:
            b.keyframe_insert(data_path="rotation_euler", frame=f)
        pb["pelvis"].keyframe_insert(data_path="location", frame=f)
        pb["gular_sac"].keyframe_insert(data_path="location", frame=f)
        pb["gular_sac"].keyframe_insert(data_path="scale", frame=f)

    return act, slot


def main():
    out_dir, mode = parse_cli()
    out_dir.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"

    col = bpy.data.collections.new("TreeFrogCharacter")
    scene.collection.children.link(col)

    skin_mat, eye_mat = make_materials(mode)
    mesh_obj, ordered_tags, z_shift, eye_pivots, limb_defs = build_tree_frog_mesh(skin_mat, eye_mat)
    col.objects.link(mesh_obj)

    arm_obj, limb_rest_info = build_frog_armature(mesh_obj, ordered_tags, z_shift, eye_pivots, limb_defs)
    scene.collection.objects.unlink(arm_obj)
    col.objects.link(arm_obj)

    animate_frog_hop_cycle(arm_obj, limb_rest_info, n_frames=60)
    audit = cr.audit_deformed_animation(mesh_obj, n_frames=60)

    cr.setup_warm_softbox_studio(scene, center=(0.0, 0.0, 0.06))

    blend_path = out_dir / f"tree-frog-{mode}.blend"
    glb_path = out_dir / f"tree-frog-{mode}.glb"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), compress=True)
    glb_bytes = cr.export_skinned_glb(glb_path)

    audit["blendBytes"] = blend_path.stat().st_size
    audit["glbBytes"] = glb_bytes
    audit["vertices"] = len(mesh_obj.data.vertices)
    audit["polygons"] = len(mesh_obj.data.polygons)
    (out_dir / f"deform-audit-{mode}.json").write_text(json.dumps(audit, indent=2) + "\n")
    print("BUILT_TREE_FROG", mode, json.dumps(audit))


if __name__ == "__main__":
    main()
