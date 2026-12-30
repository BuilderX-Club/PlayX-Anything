"""Independent parametric 3D Chameleon builder for PlayX-Anything (Blender 5.1+).

Iteration 6 (v6 — Phase 2 Final Polish, powered by skills/playx-anything/scripts/creature_rig.py):
1. Graceful extended tail silhouette: C1 cubic-Hermite proximal caudal extension arc
   (extending ~7.2 cm smoothly behind the pelvis) before C1 tangent-matching into a
   poised 1.58-turn ventral logarithmic spiral — opening clean negative space behind
   the hindlegs while keeping a compact gameplay collider.
2. Delicate chameleon eyelid micro-pleats: 14 fine, low-contrast radial palpebral
   micro-folds + concentric micro-scale rings across the rounded eyelid dome (fading
   seamlessly to zero at the orbital socket blend), enhancing unmistakable chameleon
   character from side and 3/4 views without harsh stripes.
3. Supports `textured` (1536x768 studio master), `game` (768x384 compact real-time
   player GLB), and `clay` (warm sculpt blockout) modes.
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
    out_dir = Path(argv[0]).resolve() if argv else Path("out/creature-chameleon/v6").resolve()
    mode = argv[1] if len(argv) > 1 else "textured"
    return out_dir, mode


def fbm2(u: float, v: float) -> float:
    n1 = math.sin(u * 2.0 * math.pi * 3.0 + 0.7) * math.cos(v * 2.0 * math.pi * 2.0 - 0.4)
    n2 = 0.55 * math.sin(u * 2.0 * math.pi * 8.0 - v * 9.0 + 1.9)
    n3 = 0.32 * math.cos(u * 2.0 * math.pi * 15.0 + v * 17.0 - 1.1)
    return 0.5 + 0.27 * (n1 + n2 + n3)


# ---------------------------------------------------------------------------
# 1. Boutique Micro-Granular Skin + Delicate Radial Eyelid Micro-Pleats (v6)
# ---------------------------------------------------------------------------


def build_eye_texture(size: int = 256):
    pxs = [0.0] * (size * size * 4)
    for py in range(size):
        dy = (py / (size - 1)) * 2.0 - 1.0
        for px in range(size):
            dx = (px / (size - 1)) * 2.0 - 1.0
            r = math.hypot(dx, dy)
            ang = math.atan2(dy, dx)
            idx = (py * size + px) * 4
            if r < 0.39:
                hl = math.exp(-(((dx + 0.14) / 0.08) ** 2 + ((dy - 0.16) / 0.08) ** 2))
                c = (0.015 + 0.78 * hl, 0.015 + 0.78 * hl, 0.018 + 0.76 * hl)
            elif r < 0.82:
                u = (r - 0.39) / 0.43
                fibers = 0.88 + 0.12 * math.sin(ang * 26.0 + 0.3 * math.sin(r * 16.0))
                warm_ring = 1.0 - 0.40 * (u ** 1.25)
                hl2 = 0.30 * math.exp(-(((dx + 0.24) / 0.13) ** 2 + ((dy - 0.26) / 0.13) ** 2))
                c = (
                    min(1.0, (0.88 * warm_ring + 0.08) * fibers + hl2),
                    min(1.0, (0.46 * warm_ring + 0.06) * fibers + hl2),
                    min(1.0, (0.11 * warm_ring + 0.02) * fibers + hl2 * 0.8),
                )
            else:
                c = (0.07, 0.16, 0.12)
            pxs[idx], pxs[idx + 1], pxs[idx + 2], pxs[idx + 3] = c[0], c[1], c[2], 1.0

    img = bpy.data.images.new("ChameleonIrisTex", width=size, height=size, alpha=False)
    img.pixels.foreach_set(pxs)
    img.pack()
    return img


def build_skin_textures(w_size: int = 1536, h_size: int = 768):
    rng = random.Random(202606)
    gx_n, gy_n = 240, 64
    cells = [
        (
            (gx + 0.16 + 0.68 * rng.random()) / gx_n,
            (gy + 0.16 + 0.68 * rng.random()) / gy_n,
            0.74 + 0.52 * rng.random(),
            rng.random(),
        )
        for gy in range(gy_n)
        for gx in range(gx_n)
    ]

    albedo = [0.0] * (w_size * h_size * 4)
    bump = [0.0] * (w_size * h_size * 4)

    def sample_granule(u_val: float, v_val: float):
        gx_i = int(u_val * gx_n) % gx_n
        gy_i = int(v_val * gy_n) % gy_n
        best_d2 = 9.0
        best_seed = 0.5
        for dy in (-1, 0, 1):
            ny = (gy_i + dy) % gy_n
            row_off = ny * gx_n
            for dx in (-1, 0, 1):
                nx = (gx_i + dx) % gx_n
                cx, cy, csz, cseed = cells[row_off + nx]
                ddx = u_val - cx
                if ddx > 0.5:
                    ddx -= 1.0
                elif ddx < -0.5:
                    ddx += 1.0
                ddy = v_val - cy
                if ddy > 0.5:
                    ddy -= 1.0
                elif ddy < -0.5:
                    ddy += 1.0
                d2 = ((ddx * gx_n) ** 2 + (ddy * gy_n) ** 2) / (csz * csz)
                if d2 < best_d2:
                    best_d2 = d2
                    best_seed = cseed
        dist = math.sqrt(best_d2)
        pebble = max(0.0, 1.0 - dist * 1.34)
        dome = math.sqrt(pebble) if pebble > 0.0 else 0.0
        return dome, best_seed

    for py in range(h_size):
        v = py / h_size
        for px in range(w_size):
            u_raw = px / w_size
            idx = (py * w_size + px) * 4

            # Zone C: U in [0.85, 1.00] -> Rounded eyelid dome with 14 delicate radial micro-folds & concentric micro-scales!
            if u_raw >= 0.85:
                tu = (u_raw - 0.85) / 0.15
                if v >= 0.78:
                    sv = (v - 0.78) / 0.22
                    albedo[idx] = lerp(0.18, 0.48, sv)
                    albedo[idx + 1] = lerp(0.44, 0.66, sv)
                    albedo[idx + 2] = lerp(0.32, 0.46, sv)
                    albedo[idx + 3] = 1.0
                    bump[idx] = bump[idx + 1] = bump[idx + 2] = 0.58
                    bump[idx + 3] = 1.0
                else:
                    tv = v / 0.78  # 0 = seamless orbital base, 1 = inner palpebral aperture rim
                    dome, seed = sample_granule((0.85 + tu * 0.14) % 1.0, tv * 0.52)
                    eyelid_cloud = fbm2(tu, tv * 0.7)

                    # 14 fine, low-contrast radial palpebral micro-pleats + concentric scale rings!
                    # Envelope fades smoothly to 0 at tv < 0.16 so orbital blend into head stays 100% seamless!
                    pleat_env = smoothstep(0.12, 0.34, tv) * (1.0 - 0.15 * smoothstep(0.90, 1.0, tv))
                    pleat_wave = 0.5 + 0.5 * math.cos(
                        tu * 14.0 * 2.0 * math.pi + 0.18 * math.sin(tv * 8.0) + 0.22 * (eyelid_cloud - 0.5)
                    )
                    # Narrow, crisp-yet-subtle radial furrow lines + fine concentric ring beads
                    pleat_ridge = smoothstep(0.24, 0.76, pleat_wave)
                    concentric_beads = 0.5 + 0.5 * math.cos(tv * 16.0 * math.pi + 0.4 * (seed - 0.5))
                    micro_scale = 0.65 * dome + 0.35 * concentric_beads * pleat_env

                    sock_ao = lerp(0.89, 1.0, smoothstep(0.0, 0.24, tv))
                    # Subtle ~20% low-contrast tonal modulation between moss-olive radial furrows & pale celadon-sage ridges!
                    furrow_t = pleat_env * (1.0 - pleat_ridge)
                    ridge_t = pleat_env * pleat_ridge
                    r = lerp(0.20, 0.135, furrow_t * 0.78)
                    g = lerp(0.46, 0.355, furrow_t * 0.78)
                    b = lerp(0.34, 0.265, furrow_t * 0.78)
                    r = lerp(r, 0.31, ridge_t * 0.58) * lerp(0.93, 1.07, seed) * sock_ao
                    g = lerp(g, 0.56, ridge_t * 0.58) * lerp(0.94, 1.06, seed) * sock_ao
                    b = lerp(b, 0.40, ridge_t * 0.58) * lerp(0.94, 1.06, seed) * sock_ao

                    # Delicate warm champagne-sage inner eyelid rim framing the glowing amber iris
                    rim = smoothstep(0.80, 0.96, tv)
                    r = lerp(r, 0.56, rim * 0.44)
                    g = lerp(g, 0.64, rim * 0.44)
                    b = lerp(b, 0.44, rim * 0.44)
                    if seed > 0.915 and 0.18 < tv < 0.76:
                        r, g, b = lerp(r, 0.66, 0.40 * dome), lerp(g, 0.62, 0.40 * dome), lerp(b, 0.38, 0.40 * dome)

                    crev = lerp(0.76, 1.08, micro_scale)
                    albedo[idx] = min(1.0, r * crev)
                    albedo[idx + 1] = min(1.0, g * crev)
                    albedo[idx + 2] = min(1.0, b * crev)
                    albedo[idx + 3] = 1.0

                    # Tactile radial micro-fold normal relief so softbox light reveals chameleon eyelid pleats!
                    bh = 0.52 + 0.34 * micro_scale - 0.20 * furrow_t
                    bump[idx] = bump[idx + 1] = bump[idx + 2] = max(0.0, min(1.0, bh))
                    bump[idx + 3] = 1.0
                continue

            # Zone B: U in [0.72, 0.85) -> Plump muscular limbs & mittens
            if u_raw >= 0.72:
                lu = (u_raw - 0.72) / 0.13
                u_cell = (0.28 + lu * 0.16) % 1.0
                dome, seed = sample_granule(u_cell, v)
                cloud = fbm2(lu * 0.7 + 0.12, v)
                mottle = smoothstep(0.32, 0.76, cloud) * 0.48
                shade_v = lerp(0.88, 1.08, smoothstep(0.18, 0.85, v))
                r = lerp(0.23, 0.12, mottle) * shade_v * lerp(0.92, 1.08, seed)
                g = lerp(0.49, 0.33, mottle) * shade_v * lerp(0.94, 1.06, seed)
                b = lerp(0.36, 0.25, mottle) * shade_v * lerp(0.94, 1.06, seed)
                if seed > 0.93 and cloud > 0.52 and 0.12 < lu < 0.82:
                    r, g, b = lerp(r, 0.64, 0.48 * dome), lerp(g, 0.70, 0.48 * dome), lerp(b, 0.48, 0.48 * dome)
                crev = lerp(0.75, 1.08, dome)
                albedo[idx] = min(1.0, r * crev)
                albedo[idx + 1] = min(1.0, g * crev)
                albedo[idx + 2] = min(1.0, b * crev)
                albedo[idx + 3] = 1.0
                hv = max(0.0, min(1.0, 0.5 + 0.38 * dome))
                bump[idx] = bump[idx + 1] = bump[idx + 2] = hv
                bump[idx + 3] = 1.0
                continue

            # Zone A: U in [0.00, 0.72) -> Head, plump trunk, extended tail bridge & spiral coil
            u = u_raw / 0.72
            dome, seed = sample_granule(u, v)
            cloud = fbm2(u, v)
            micro_cloud = fbm2(u * 2.4 + 0.31, v * 2.2 - 0.17)

            warp = 0.36 * math.sin(v * 4.6) + 0.42 * (cloud - 0.5) + 0.20 * (seed - 0.5)
            bar_wave = 0.5 + 0.5 * math.cos((u - 0.22) * 3.8 * 2.0 * math.pi / 0.27 + warp)
            in_trunk = smoothstep(0.18, 0.23, u) * (1.0 - smoothstep(0.45, 0.50, u))
            soft_dark_band = in_trunk * smoothstep(0.26, 0.80, bar_wave) * smoothstep(0.18, 0.38, v)
            soft_pale_band = in_trunk * smoothstep(0.26, 0.82, 1.0 - bar_wave) * smoothstep(0.22, 0.48, v)

            in_tail = smoothstep(0.50, 0.56, u)
            tail_wave = 0.5 + 0.5 * math.cos((u - 0.51) * 8.5 * 2.0 * math.pi / 0.49 + 0.24 * (seed - 0.5))
            tail_band = in_tail * smoothstep(0.26, 0.78, tail_wave)

            dorsal_tint = smoothstep(0.55, 0.95, v)
            r = lerp(0.20, 0.26, dorsal_tint) * lerp(0.88, 1.12, 0.55 * cloud + 0.45 * seed)
            g = lerp(0.46, 0.53, dorsal_tint) * lerp(0.90, 1.10, 0.55 * cloud + 0.45 * seed)
            b = lerp(0.34, 0.37, dorsal_tint) * lerp(0.90, 1.10, 0.55 * cloud + 0.45 * seed)

            band_amt = max(soft_dark_band * 0.56, tail_band * 0.48)
            r = lerp(r, 0.11, band_amt)
            g = lerp(g, 0.31, band_amt)
            b = lerp(b, 0.24, band_amt)

            pale_amt = soft_pale_band * (0.34 + 0.28 * micro_cloud)
            r = lerp(r, 0.40, pale_amt)
            g = lerp(g, 0.62, pale_amt)
            b = lerp(b, 0.46, pale_amt)

            lat_u = smoothstep(0.19, 0.24, u) * (1.0 - smoothstep(0.42, 0.47, u))
            lat_v = math.exp(-(((v - 0.33) / 0.030) ** 2))
            lat_granule = smoothstep(0.22, 0.72, 0.55 * seed + 0.45 * micro_cloud)
            stripe = lat_u * lat_v * (0.35 + 0.65 * lat_granule)

            sub_lat = lat_u * math.exp(-(((v - 0.29) / 0.028) ** 2))
            r *= 1.0 - 0.22 * sub_lat
            g *= 1.0 - 0.20 * sub_lat
            b *= 1.0 - 0.18 * sub_lat

            belly = 1.0 - smoothstep(0.06, 0.26, v)
            r = lerp(r, 0.52, belly * 0.72)
            g = lerp(g, 0.64, belly * 0.72)
            b = lerp(b, 0.48, belly * 0.72)

            in_cheek = (1.0 - smoothstep(0.17, 0.23, u)) * smoothstep(0.03, 0.08, u) * smoothstep(0.22, 0.34, v) * (1.0 - smoothstep(0.70, 0.84, v))
            cluster_mask = micro_cloud > 0.56
            warm_fleck = 1.0 if (cluster_mask and seed > (0.86 if in_cheek > 0.25 else 0.92) and 0.22 < v < 0.84 and u < 0.56) else 0.0
            ochre_tint = 1.0 if (in_cheek > 0.25 and seed > 0.92) else 0.35

            stripe_mix = min(1.0, stripe * 0.82)
            r = lerp(r, 0.74, stripe_mix)
            g = lerp(g, 0.77, stripe_mix)
            b = lerp(b, 0.55, stripe_mix)

            if warm_fleck > 0.0:
                fr = lerp(0.66, 0.78, ochre_tint)
                fg = lerp(0.72, 0.64, ochre_tint)
                fb = lerp(0.48, 0.34, ochre_tint)
                r = lerp(r, fr, 0.58 * dome)
                g = lerp(g, fg, 0.58 * dome)
                b = lerp(b, fb, 0.58 * dome)

            mouth_u = (1.0 - smoothstep(0.15, 0.19, u)) * smoothstep(0.002, 0.018, u)
            mouth_v = math.exp(-(((v - 0.34) / 0.017) ** 2))
            mouth_shade = mouth_u * mouth_v
            r = lerp(r, 0.09, mouth_shade * 0.68)
            g = lerp(g, 0.22, mouth_shade * 0.68)
            b = lerp(b, 0.17, mouth_shade * 0.68)

            crevice = lerp(0.74, 1.08, dome)
            albedo[idx] = min(1.0, r * crevice)
            albedo[idx + 1] = min(1.0, g * crevice)
            albedo[idx + 2] = min(1.0, b * crevice)
            albedo[idx + 3] = 1.0

            h_val = 0.5 + 0.40 * dome + (0.04 if warm_fleck else 0.0) - 0.24 * mouth_shade
            bump[idx] = bump[idx + 1] = bump[idx + 2] = max(0.0, min(1.0, h_val))
            bump[idx + 3] = 1.0

    img_alb = bpy.data.images.new("ChameleonAlbedo", width=w_size, height=h_size, alpha=False)
    img_alb.pixels.foreach_set(albedo)
    img_alb.pack()

    img_bmp = bpy.data.images.new("ChameleonBump", width=w_size, height=h_size, alpha=False, is_data=True)
    img_bmp.colorspace_settings.name = "Non-Color"
    img_bmp.pixels.foreach_set(bump)
    img_bmp.pack()
    return img_alb, img_bmp


def make_materials(mode: str):
    if mode == "clay":
        clay = bpy.data.materials.new("ChameleonClay")
        bsdf = clay.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (0.55, 0.53, 0.49, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.72
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.20
        eye_mat = bpy.data.materials.new("ChameleonEyeClay")
        eb = eye_mat.node_tree.nodes["Principled BSDF"]
        eb.inputs["Base Color"].default_value = (0.26, 0.26, 0.25, 1.0)
        eb.inputs["Roughness"].default_value = 0.12
        return clay, eye_mat, eye_mat

    tex_w, tex_h = (768, 384) if mode == "game" else (1536, 768)
    eye_sz = 128 if mode == "game" else 256
    img_alb, img_bmp = build_skin_textures(tex_w, tex_h)
    img_eye = build_eye_texture(eye_sz)

    skin = bpy.data.materials.new("ChameleonSkin")
    nt = skin.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.68
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.24
    if "IOR" in bsdf.inputs:
        bsdf.inputs["IOR"].default_value = 1.39
    if "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = 0.14
    if "Subsurface Scale" in bsdf.inputs:
        bsdf.inputs["Subsurface Scale"].default_value = 0.014
    if "Subsurface Radius" in bsdf.inputs:
        bsdf.inputs["Subsurface Radius"].default_value = (0.38, 0.86, 0.42)

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    tex_alb.image = img_alb
    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])

    tex_bmp = nt.nodes.new("ShaderNodeTexImage")
    tex_bmp.image = img_bmp
    bump_node = nt.nodes.new("ShaderNodeBump")
    bump_node.inputs["Strength"].default_value = 0.24
    bump_node.inputs["Distance"].default_value = 0.0028
    nt.links.new(tex_bmp.outputs["Color"], bump_node.inputs["Height"])
    nt.links.new(bump_node.outputs["Normal"], bsdf.inputs["Normal"])

    eye_mat = bpy.data.materials.new("ChameleonIris")
    ent = eye_mat.node_tree
    eb = ent.nodes["Principled BSDF"]
    eb.inputs["Roughness"].default_value = 0.04
    if "Coat Weight" in eb.inputs:
        eb.inputs["Coat Weight"].default_value = 0.90
    if "Coat Roughness" in eb.inputs:
        eb.inputs["Coat Roughness"].default_value = 0.03
    etex = ent.nodes.new("ShaderNodeTexImage")
    etex.image = img_eye
    ent.links.new(etex.outputs["Color"], eb.inputs["Base Color"])

    claw_mat = bpy.data.materials.new("ChameleonClaw")
    cb = claw_mat.node_tree.nodes["Principled BSDF"]
    cb.inputs["Base Color"].default_value = (0.11, 0.10, 0.08, 1.0)
    cb.inputs["Roughness"].default_value = 0.32
    return skin, eye_mat, claw_mat


# ---------------------------------------------------------------------------
# 2. Plump Boutique Silhouette + Graceful Extended Tail Arc -> Poised Spiral (v6)
# ---------------------------------------------------------------------------

# Three C1-continuous axial zones:
#   [0.00, 0.54] : Snout (-0.268, 0.120) -> Sacral pelvis (0.144, 0.113), exact cz(u=1)=0.113 & exit angle = -9 deg!
#   [0.54, 0.65] : Graceful proximal caudal extension arc -> (0.214, 0.116), exit angle = -4 deg
#   [0.65, 1.00] : Poised 1.56-turn ventral logarithmic spiral behind body (clean breathing space!)
_SAC_Y, _SAC_Z = 0.144, 0.113
_SAC_ANG = math.radians(-9.0)
_EXT_Y, _EXT_Z = 0.214, 0.116
_COIL_ANG = math.radians(-4.0)
_BRIDGE_LEN = 0.072

_TAIL_B = 0.192
_TAIL_R0 = 0.062
_TAIL_THETA0 = 0.5 * math.pi + _COIL_ANG - math.atan(_TAIL_B)
_COIL_CY = _EXT_Y - _TAIL_R0 * math.cos(_TAIL_THETA0)
_COIL_CZ = _EXT_Z - _TAIL_R0 * math.sin(_TAIL_THETA0)
_TAIL_PSI_MAX = 1.58 * 2.0 * math.pi


def hermite_2d(p0: tuple[float, float], t0: tuple[float, float], p1: tuple[float, float], t1: tuple[float, float], u: float) -> tuple[float, float]:
    u2 = u * u
    u3 = u2 * u
    h00 = 2.0 * u3 - 3.0 * u2 + 1.0
    h10 = u3 - 2.0 * u2 + u
    h01 = -2.0 * u3 + 3.0 * u2
    h11 = u3 - u2
    return (
        h00 * p0[0] + h10 * t0[0] + h01 * p1[0] + h11 * t1[0],
        h00 * p0[1] + h10 * t0[1] + h01 * p1[1] + h11 * t1[1],
    )


def body_station(s: float):
    """Smooth C1-continuous plump boutique chameleon profile with graceful proximal tail arc."""
    if s <= 0.54:
        u = s / 0.54
        y = lerp(-0.268, _SAC_Y, u)

        arch_back = math.sin(smoothstep(0.20, 1.0, u) * math.pi) ** 1.15
        vent_settle = smoothstep(0.58, 1.0, u) ** 1.25
        cz = 0.120 + 0.013 * (smoothstep(0.0, 0.24, u) ** 0.78) + 0.015 * arch_back - 0.020 * vent_settle

        snout_taper = (max(0.0, min(1.0, (u + 0.004) / 0.14))) ** 0.56
        head_to_trunk = lerp(0.036, 0.048, smoothstep(0.26, 0.54, u))
        neck_soft = 1.0 - 0.065 * math.exp(-(((u - 0.34) / 0.070) ** 2))
        sacral_taper = lerp(1.0, 0.0210 / 0.048, smoothstep(0.66, 1.0, u))
        hw = max(0.011, head_to_trunk * snout_taper * neck_soft * sacral_taper)

        rostral_curve = 0.013 + 0.030 * (max(0.0, min(1.0, u / 0.22)) ** 0.56)
        du_c = u - 0.275
        casque_sigma = 0.118 if du_c < 0.0 else 0.070
        casque_dome = 0.028 * math.exp(-((du_c / casque_sigma) ** 2))
        nuchal_soft = -0.005 * math.exp(-(((u - 0.37) / 0.052) ** 2))
        back_arc = 0.030 * (math.sin(smoothstep(0.28, 1.0, u) * math.pi) ** 1.22)
        base_d = lerp(rostral_curve, 0.0225, smoothstep(0.26, 1.0, u))
        dh = max(0.013, base_d + casque_dome + nuchal_soft + back_arc)

        jaw_plump = 0.015 + 0.031 * (math.sin(min(1.0, u / 0.34) * 0.65 * math.pi) ** 0.62)
        belly_full = 0.032 * (math.sin(smoothstep(0.18, 0.96, u) * math.pi) ** 0.92)
        pelvic_blend = lerp(1.0, 0.0205 / 0.046, smoothstep(0.66, 1.0, u))
        vh = max(0.013, (jaw_plump + belly_full) * pelvic_blend)

        ridge = 0.22 * smoothstep(0.10, 0.28, u) * (1.0 - smoothstep(0.75, 1.0, u))
        return y, cz, hw, dh, vh, ridge

    if s <= 0.65:
        # Graceful proximal tail extension arc before spiral curling!
        bt = (s - 0.54) / 0.11
        cy, cz = hermite_2d(
            (_SAC_Y, _SAC_Z),
            (_BRIDGE_LEN * math.cos(_SAC_ANG), _BRIDGE_LEN * math.sin(_SAC_ANG)),
            (_EXT_Y, _EXT_Z),
            (_BRIDGE_LEN * math.cos(_COIL_ANG), _BRIDGE_LEN * math.sin(_COIL_ANG)),
            bt,
        )
        hw = lerp(0.0210, 0.0168, bt)
        dh = lerp(0.0225, 0.0180, bt)
        vh = lerp(0.0205, 0.0166, bt)
        return cy, cz, hw, dh, vh, lerp(0.08, 0.06, bt)

    ts = (s - 0.65) / 0.35
    psi = ts * _TAIL_PSI_MAX
    rad = _TAIL_R0 * math.exp(-_TAIL_B * psi)
    ang = _TAIL_THETA0 - psi
    cy = _COIL_CY + rad * math.cos(ang)
    cz = _COIL_CZ + rad * math.sin(ang)

    taper = max(0.0, 1.0 - ts) ** 1.05
    hw = max(0.0034, 0.0168 * taper)
    dh = max(0.0038, 0.0180 * taper)
    vh = max(0.0036, 0.0166 * taper)
    return cy, cz, hw, dh, vh, 0.06 * max(0.0, 1.0 - ts)


# ---------------------------------------------------------------------------
# 3. Unified BMesh Construction via creature_rig.py
# ---------------------------------------------------------------------------


def build_chameleon_mesh(skin_mat, eye_mat, claw_mat):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    col_layer = bm.loops.layers.color.new("Col")

    ordered_tags: list[tuple] = []

    def new_v(co, tag):
        v = bm.verts.new(co)
        ordered_tags.append(tag)
        return v

    eye_y_center = -0.208
    eye_z_center = 0.135

    n_rings = 118
    n_seg = 36
    s_vals = [i / (n_rings - 1) for i in range(n_rings)]
    stations = [body_station(s) for s in s_vals]

    arc_u, _ = cr.arc_length_params([(st[0], st[1], 0.0) for st in stations])

    ring_verts = []
    ring_u = []

    for i, (cy, cz, hw, dh, vh, ridge) in enumerate(stations):
        s = s_vals[i]
        i0, i1 = max(0, i - 1), min(n_rings - 1, i + 1)
        ty = stations[i1][0] - stations[i0][0]
        tz = stations[i1][1] - stations[i0][1]
        tl = math.hypot(ty, tz) or 1.0
        ty, tz = ty / tl, tz / tl
        ny, nz = -tz, ty

        uu = 0.008 + 0.704 * arc_u[i]
        ring_u.append(uu)

        verts = []
        for j in range(n_seg):
            phi = (j / n_seg) * 2.0 * math.pi
            c_phi = math.cos(phi)
            s_phi = math.sin(phi)

            keel = 1.0 - ridge * (max(0.0, c_phi) ** 2.3)
            belly_round = 1.0 + 0.05 * (max(0.0, -c_phi) ** 1.6)
            x = hw * s_phi * keel * belly_round
            rad_v = dh * c_phi if c_phi >= 0 else vh * c_phi

            if s < 0.17:
                m_env = (1.0 - smoothstep(0.135, 0.17, s)) * smoothstep(0.003, 0.020, s)
                smile_c = -0.32 + 0.08 * smoothstep(0.02, 0.15, s)
                m_groove = math.exp(-(((c_phi - smile_c) / 0.10) ** 2))
                lip_puff = math.exp(-(((c_phi - (smile_c + 0.13)) / 0.11) ** 2))
                x *= 1.0 - 0.14 * m_env * m_groove + 0.05 * m_env * lip_puff
                rad_v -= 0.0014 * m_env * m_groove

            vy = cy + ny * rad_v
            vz = cz + nz * rad_v

            if s < 0.24 and abs(s_phi) > 0.32:
                d_orb = math.hypot((vy - eye_y_center) / 0.033, (vz - eye_z_center) / 0.032)
                if d_orb < 1.40:
                    swell = math.exp(-(((d_orb - 0.86) / 0.30) ** 2))
                    lat_fac = smoothstep(0.32, 0.80, abs(s_phi))
                    x += math.copysign(0.0055 * swell * lat_fac, x)

            verts.append(new_v((x, vy, vz), ("axial", s, 0.0)))
        ring_verts.append(verts)

    for i in range(n_rings - 1):
        r0, r1 = ring_verts[i], ring_verts[i + 1]
        u0, u1 = ring_u[i], ring_u[i + 1]
        s0, s1 = s_vals[i], s_vals[i + 1]
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            f.material_index = 0
            for lp, uu, ss, jj in zip(f.loops, (u0, u0, u1, u1), (s0, s0, s1, s1), (j, jn, jn, j)):
                phi = (jj / n_seg) * 2.0 * math.pi
                vv = 0.5 + 0.5 * math.cos(phi)
                lp[uv_layer].uv = (uu, vv)
                bar_r = 0.5 + 0.5 * math.cos((ss - 0.15) * 36.0)
                irid_g = smoothstep(0.15, 0.85, vv) * (1.0 - smoothstep(0.54, 0.85, ss))
                acc_b = 1.0 if vv > 0.92 or abs(vv - 0.34) < 0.05 else 0.15
                lp[col_layer] = (bar_r, irid_g, acc_b, 1.0)

    snout_c = new_v((0.0, stations[0][0] - 0.0048, stations[0][1] - 0.0005), ("axial", 0.0, 0.0))
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        f = bm.faces.new((snout_c, ring_verts[0][jn], ring_verts[0][j]))
        f.material_index = 0
        for lp in f.loops:
            co = lp.vert.co
            lp[uv_layer].uv = (0.015 + abs(co.x) * 0.35, 0.48 + (co.z - stations[0][1]) * 2.6)
            lp[col_layer] = (0.3, 0.75, 0.2, 1.0)

    tail_c = new_v((0.0, stations[-1][0], stations[-1][1]), ("axial", 1.0, 0.0))
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        f = bm.faces.new((ring_verts[-1][j], ring_verts[-1][jn], tail_c))
        f.material_index = 0
        for lp in f.loops:
            lp[uv_layer].uv = (0.70, 0.5)
            lp[col_layer] = (0.4, 0.2, 0.2, 1.0)

    # 36 Rounded Jade Dorsal Crest Buds along trunk s in [0.22, 0.53]
    for k in range(36):
        sk = lerp(0.22, 0.532, k / 35.0)
        cy, cz, _, dh, _, _ = body_station(sk)
        cy2, cz2, *_ = body_station(sk + 0.005)
        ty, tz = cy2 - cy, cz2 - cz
        tl = math.hypot(ty, tz) or 1.0
        ty, tz = ty / tl, tz / tl
        ny, nz = -tz, ty

        bell = math.sin(((k / 35.0) ** 0.84) * math.pi)
        sh = 0.0038 + 0.0054 * bell
        sr = 0.0022 + 0.0022 * bell
        by, bz = cy + ny * (dh * 0.94), cz + nz * (dh * 0.94)
        n_b = 8
        b_ring, m_ring = [], []
        for m_i in range(n_b):
            ang = (m_i / n_b) * 2.0 * math.pi
            ca, sa = math.cos(ang), math.sin(ang)
            b_ring.append(new_v((sr * 0.78 * sa, by + ty * (sr * 1.18 * ca), bz + tz * (sr * 1.18 * ca)), ("axial", sk, 0.0)))
            m_ring.append(
                new_v(
                    (sr * 0.46 * sa, by + ny * (sh * 0.72) + ty * (sr * 0.62 * ca + sh * 0.14), bz + nz * (sh * 0.72) + tz * (sr * 0.62 * ca + sh * 0.14)),
                    ("axial", sk, 0.0),
                )
            )
        apex = new_v((0.0, by + ny * sh + ty * (sh * 0.18), bz + nz * sh + tz * (sh * 0.18)), ("axial", sk, 0.0))
        for m_i in range(n_b):
            mn = (m_i + 1) % n_b
            fq = bm.faces.new((b_ring[m_i], b_ring[mn], m_ring[mn], m_ring[m_i]))
            fq.material_index = 0
            for lp, vv in zip(fq.loops, (0.79, 0.79, 0.90, 0.90)):
                lp[uv_layer].uv = (0.90, vv)
                lp[col_layer] = (0.6, 0.6, 0.7, 1.0)
            ft = bm.faces.new((m_ring[m_i], m_ring[mn], apex))
            ft.material_index = 0
            for lp in ft.loops:
                lp[uv_layer].uv = (0.90, 0.96 if lp.vert is apex else 0.90)
                lp[col_layer] = (0.65, 0.65, 0.85, 1.0)

    # Rounded Eyelid Turret Domes with subtle 3D radial micro-pleat sculpting + texture relief!
    turret_pivots = {}
    for side_sfx, side_sign in (("L", 1.0), ("R", -1.0)):
        ex = side_sign * 0.0235
        ey = eye_y_center
        ez = eye_z_center
        turret_pivots[side_sfx] = Vector((ex, ey, ez))
        ax_vec = Vector((side_sign * 0.90, -0.40, 0.10)).normalized()
        up_vec = Vector((0.0, 0.08, 0.996)).normalized()
        tan_vec = up_vec.cross(ax_vec).normalized()
        up_vec = ax_vec.cross(tan_vec).normalized()

        profile = [
            (-0.004, 0.0285, 0.02, 0.00),
            (0.003, 0.0272, 0.12, 0.08),
            (0.010, 0.0244, 0.34, 0.52),
            (0.016, 0.0196, 0.56, 0.90),
            (0.0205, 0.0138, 0.72, 1.00),
            (0.0218, 0.0108, 0.77, 1.00),
            (0.0182, 0.0090, 0.68, 1.00),
        ]
        n_e = 28
        t_rings = []
        for depth, rad, tv, tw in profile:
            ring = []
            # Very subtle 0.35mm physical radial micro-fluting on mid-cone rings so silhouette & grazing light catch delicate chameleon folds!
            flute_amp = 0.00038 * smoothstep(0.18, 0.45, tv) * (1.0 - smoothstep(0.70, 0.78, tv))
            for j in range(n_e):
                ang = (j / n_e) * 2.0 * math.pi
                squash = 1.0 - 0.08 * (1.0 - tw)
                r_fluted = rad + flute_amp * math.cos((j / n_e) * 14.0 * 2.0 * math.pi)
                pt = (
                    Vector((ex, ey, ez))
                    + ax_vec * depth
                    + tan_vec * (math.cos(ang) * r_fluted * 1.04)
                    + up_vec * (math.sin(ang) * r_fluted * squash)
                )
                ring.append(new_v(pt, (f"turret.{side_sfx}", tw, 0.0)))
            t_rings.append((ring, tv))

        for r_i in range(len(t_rings) - 1):
            r0, tv0 = t_rings[r_i]
            r1, tv1 = t_rings[r_i + 1]
            for j in range(n_e):
                jn = (j + 1) % n_e
                f_verts = (r0[j], r0[jn], r1[jn], r1[j]) if side_sign > 0 else (r0[jn], r0[j], r1[j], r1[jn])
                f = bm.faces.new(f_verts)
                f.material_index = 0
                u_j = 0.852 + 0.144 * (j / n_e)
                u_jn = 0.852 + 0.144 * ((j + 1) / n_e)
                uvs = [(u_j, tv0), (u_jn, tv0), (u_jn, tv1), (u_j, tv1)] if side_sign > 0 else [(u_jn, tv0), (u_j, tv0), (u_j, tv1), (u_jn, tv1)]
                for lp, uv_pt in zip(f.loops, uvs):
                    lp[uv_layer].uv = uv_pt
                    lp[col_layer] = (0.6, 0.7, 0.5, 1.0)

        eb_center = Vector((ex, ey, ez)) + ax_vec * 0.0114
        eb_rad = 0.0098
        eb_lat_rings = []
        for alpha_deg in (60.0, 40.0, 20.0):
            a_rad = math.radians(alpha_deg)
            rr = eb_rad * math.sin(a_rad)
            dd = eb_rad * math.cos(a_rad)
            uv_r = 0.45 * math.sin(a_rad) / math.sin(math.radians(60.0))
            ring = []
            for j in range(n_e):
                ang = (j / n_e) * 2.0 * math.pi
                pt = eb_center + ax_vec * dd + (tan_vec * math.cos(ang) + up_vec * math.sin(ang)) * rr
                ring.append((new_v(pt, (f"turret.{side_sfx}", 1.0, 0.0)), 0.5 + uv_r * math.cos(ang), 0.5 + uv_r * math.sin(ang)))
            eb_lat_rings.append(ring)

        eb_apex = new_v(eb_center + ax_vec * eb_rad, (f"turret.{side_sfx}", 1.0, 0.0))
        for r_i in range(len(eb_lat_rings) - 1):
            ra, rb = eb_lat_rings[r_i], eb_lat_rings[r_i + 1]
            for j in range(n_e):
                jn = (j + 1) % n_e
                quad = (ra[j], ra[jn], rb[jn], rb[j]) if side_sign > 0 else (ra[jn], ra[j], rb[j], rb[jn])
                f = bm.faces.new([q[0] for q in quad])
                f.material_index = 1
                for lp, q in zip(f.loops, quad):
                    lp[uv_layer].uv = (q[1], q[2])
                    lp[col_layer] = (0.0, 0.0, 1.0, 1.0)
        inner_r = eb_lat_rings[-1]
        for j in range(n_e):
            jn = (j + 1) % n_e
            tri = (inner_r[j], inner_r[jn], (eb_apex, 0.5, 0.5)) if side_sign > 0 else (inner_r[jn], inner_r[j], (eb_apex, 0.5, 0.5))
            f = bm.faces.new([q[0] for q in tri])
            f.material_index = 1
            for lp, q in zip(f.loops, tri):
                lp[uv_layer].uv = (q[1], q[2])
                lp[col_layer] = (0.0, 0.0, 1.0, 1.0)

    # Plump Muscular Limbs built via creature_rig.build_bezier_limb_stations & add_lofted_tube_bmesh!
    limb_defs = [
        ("LF", True, 1.0, Vector((0.028, -0.094, 0.114)), Vector((0.050, -0.050, 0.064)), Vector((0.038, -0.112, 0.012))),
        ("RF", True, -1.0, Vector((-0.028, -0.094, 0.114)), Vector((-0.050, -0.050, 0.064)), Vector((-0.038, -0.112, 0.012))),
        ("LH", False, 1.0, Vector((0.025, 0.098, 0.112)), Vector((0.050, 0.050, 0.064)), Vector((0.038, 0.100, 0.012))),
        ("RH", False, -1.0, Vector((-0.025, 0.098, 0.112)), Vector((-0.050, 0.050, 0.064)), Vector((-0.038, 0.100, 0.012))),
    ]

    radii_prof = [
        (0.026, 0.032),
        (0.0198, 0.0225),
        (0.0148, 0.0160),
        (0.0122, 0.0130),
        (0.0100, 0.0105),
        (0.0114, 0.0080),
    ]

    for lname, is_fore, sgn, p_root, p_mid, p_wrist in limb_defs:
        u_start = 0.724
        p_collar_deep = (sgn * 0.008, p_root.y, p_root.z + 0.011)
        p_collar_mid = (sgn * 0.019, p_root.y, p_root.z + 0.005)
        p_ankle_base = Vector((p_wrist.x, p_wrist.y - 0.005, 0.0082))

        limb_pts = cr.build_bezier_limb_stations(
            p_collar_deep,
            p_collar_mid,
            p_root,
            p_mid,
            p_wrist,
            p_ankle_base,
            radii_prof,
            lname,
            joint_bulge=(sgn * 0.002, 0.0032 if is_fore else -0.0032, 0.001),
        )
        cr.add_lofted_tube_bmesh(bm, uv_layer, col_layer, new_v, limb_pts, u_base=u_start, u_span=0.102, mat_idx=0, n_radial=22)

        inner_claws = 3 if is_fore else 2
        outer_claws = 2 if is_fore else 3
        for is_inner, n_claws in ((True, inner_claws), (False, outer_claws)):
            lat_dir = -sgn if is_inner else sgn
            b_dir = Vector((lat_dir * 0.76, -0.65, 0.0)).normalized()
            pad_w = 0.0102 if n_claws == 3 else 0.0085
            m0 = Vector((p_ankle_base.x + lat_dir * 0.0022, p_ankle_base.y, 0.0080))
            m1 = m0 + b_dir * 0.0135
            m1.z = 0.0085
            m2 = m0 + b_dir * 0.0245
            m2.z = 0.0040
            cr.add_lofted_tube_bmesh(
                bm,
                uv_layer,
                col_layer,
                new_v,
                [
                    (m0, pad_w * 0.90, 0.0066, (f"limb.{lname}", 2.35, 0.0)),
                    (m1, pad_w * 1.02, 0.0065, (f"limb.{lname}", 2.68, 0.0)),
                    (m2, pad_w * 0.80, 0.0042, (f"limb.{lname}", 2.95, 0.0)),
                ],
                u_base=u_start + 0.102,
                u_span=0.020,
                mat_idx=0,
                n_radial=14,
            )

            ortho = Vector((-b_dir.y, b_dir.x, 0.0))
            for c_i in range(n_claws):
                off = (c_i - (n_claws - 1) * 0.5) * 0.0048
                cb0 = m2 + ortho * off
                cb1 = cb0 + b_dir * 0.0050 + Vector((0, 0, 0.0006))
                cb2 = cb0 + b_dir * 0.0096 + Vector((0, 0, -0.0036))
                cr.add_lofted_tube_bmesh(
                    bm,
                    uv_layer,
                    col_layer,
                    new_v,
                    [
                        (cb0, 0.0021, 0.0023, (f"limb.{lname}", 3.0, 0.0)),
                        (cb1, 0.0014, 0.0016, (f"limb.{lname}", 3.0, 0.0)),
                        (cb2, 0.0005, 0.0006, (f"limb.{lname}", 3.0, 0.0)),
                    ],
                    u_base=0.05,
                    u_span=0.02,
                    mat_idx=2,
                    n_radial=10,
                )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    assert len(ordered_tags) == len(bm.verts)

    mesh = bpy.data.meshes.new("ChameleonMesh")
    bm.to_mesh(mesh)
    bm.free()

    for poly in mesh.polygons:
        poly.use_smooth = True
    mesh.materials.append(skin_mat)
    mesh.materials.append(eye_mat)
    mesh.materials.append(claw_mat)
    if mesh.color_attributes:
        mesh.color_attributes.active_color = mesh.color_attributes[0]

    min_z = min(v.co.z for v in mesh.vertices)
    for v in mesh.vertices:
        v.co.z -= min_z

    obj = bpy.data.objects.new("Chameleon", mesh)
    return obj, ordered_tags, min_z, turret_pivots, limb_defs


# ---------------------------------------------------------------------------
# 4. Armature & Parametric Weights via creature_rig.py
# ---------------------------------------------------------------------------


def build_armature_and_weights(mesh_obj, ordered_tags, z_shift: float, turret_pivots, limb_defs):
    arm_data = bpy.data.armatures.new("ChameleonArmature")
    arm_obj = bpy.data.objects.new("ChameleonRig", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def shift_pt(pt):
        return Vector(pt) - Vector((0.0, 0.0, z_shift))

    def add_bone(name, head_pt, tail_pt, parent=None, connect=False, roll=0.0):
        b = eb.new(name)
        b.head = Vector(head_pt) if name == "root" else shift_pt(head_pt)
        b.tail = Vector(tail_pt) if name == "root" else shift_pt(tail_pt)
        b.roll = roll
        if parent is not None:
            b.parent = parent
            b.use_connect = connect
        return b

    b_root = add_bone("root", (0, 0.0, 0.0), (0, -0.08, 0.0))
    s_knots = [0.54, 0.44, 0.34, 0.25, 0.19, 0.00]
    axial_names = ["pelvis", "spine_01", "spine_02", "neck", "head"]
    ax_parent = b_root
    for k_i, bname in enumerate(axial_names):
        y0, z0, *_ = body_station(s_knots[k_i])
        y1, z1, *_ = body_station(s_knots[k_i + 1])
        ax_parent = add_bone(bname, (0, y0, z0), (0, y1, z1), ax_parent, k_i > 0)
        if bname == "pelvis":
            b_pelvis = ax_parent
        elif bname == "spine_02":
            b_sp2 = ax_parent
        elif bname == "head":
            b_head = ax_parent

    for sfx, sgn in (("L", 1.0), ("R", -1.0)):
        tp = turret_pivots[sfx]
        ax_dir = Vector((sgn * 0.90, -0.40, 0.10)).normalized()
        add_bone(f"eye_turret.{sfx}", tp, tp + ax_dir * 0.022, b_head, False)

    # 9-bone prehensile tail chain: tail_01..02 span the graceful extended proximal arc [0.54..0.65], tail_03..09 span the spiral [0.65..1.00]!
    tail_s = [0.54, 0.595, 0.65, *[0.65 + 0.35 * (i / 7.0) for i in range(1, 8)]]
    t_par = b_pelvis
    for ti in range(len(tail_s) - 1):
        y0, z0, *_ = body_station(tail_s[ti])
        y1, z1, *_ = body_station(tail_s[ti + 1])
        t_par = add_bone(f"tail_{ti+1:02d}", (0, y0, z0), (0, y1, z1), t_par, ti > 0)

    limb_rest_info = {}
    for lname, is_fore, sgn, p_root, p_mid, p_wrist in limb_defs:
        sfx = "L" if sgn > 0 else "R"
        par = b_sp2 if is_fore else b_pelvis
        names = ("upper_arm", "forearm", "hand") if is_fore else ("thigh", "shin", "foot")
        p_tip = p_wrist + Vector((0.0, -0.026, 0.0))
        b0 = add_bone(f"{names[0]}.{sfx}", p_root, p_mid, par, False)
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

    all_deform_names = [b.name for b in eb if b.name != "root"]
    bpy.ops.object.mode_set(mode="OBJECT")

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    mod.use_deform_preserve_volume = True

    vgroups = {name: mesh_obj.vertex_groups.new(name=name) for name in all_deform_names}

    axial_chain = [
        ("head", 0.10),
        ("neck", 0.22),
        ("spine_02", 0.295),
        ("spine_01", 0.39),
        ("pelvis", 0.49),
        *[(f"tail_{ti+1:02d}", 0.5 * (tail_s[ti] + tail_s[ti + 1])) for ti in range(len(tail_s) - 1)],
    ]

    for v_idx, (kind, p_a, _) in enumerate(ordered_tags):
        if kind == "axial":
            pairs = cr.blend_axial_chain(p_a, axial_chain)
        elif kind.startswith("turret."):
            sfx = kind.split(".")[1]
            pairs = cr.normalize_top_weights([(f"eye_turret.{sfx}", p_a), ("head", 1.0 - p_a)])
        elif kind.startswith("limb."):
            lname = kind.split(".")[1]
            info = limb_rest_info[lname]
            b_up, b_lo, b_au = info["names"]
            torso_bone = "spine_02" if info["is_fore"] else "pelvis"
            pairs = cr.blend_limb_chain(p_a, torso_bone, b_up, b_lo, b_au)
        else:
            raise ValueError(f"Unknown vertex tag {kind!r}")
        for bname, w in pairs:
            vgroups[bname].add([v_idx], w, "REPLACE")

    return arm_obj, limb_rest_info


# ---------------------------------------------------------------------------
# 5. Non-Metronomic 72f Gait + Inertial Extended-Tail Wave via creature_rig.py
# ---------------------------------------------------------------------------


def animate_walk_cycle(arm_obj, limb_rest_info: dict, n_frames: int = 72):
    scene = bpy.context.scene
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = n_frames

    act, slot = cr.create_slotted_action(arm_obj, "ChameleonWalk")
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"

    gait_schedule = [
        ("LH", 0.92),
        ("RF", 0.04),
        ("RH", 0.42),
        ("LF", 0.54),
    ]
    duty = 0.65
    stride_len = 0.056

    for f in range(1, n_frames + 2):
        scene.frame_set(f)
        u_raw = ((f - 1) % n_frames) / float(n_frames)
        u = cr.organic_phase_warp(u_raw, pause_amp=0.036, harmonic=2, phase_offset=-0.85)
        ang = 2.0 * math.pi * u
        ang_raw = 2.0 * math.pi * u_raw

        pelvis_yaw = 0.115 * math.sin(ang)
        pelvis_roll = 0.055 * math.cos(ang)
        weight_settle = -0.0040 * math.cos(2.0 * ang - 0.45) - 0.0012 * math.sin(4.0 * ang)
        pelvis_bob = -0.0095 + weight_settle
        leaf_rock = 0.0075 * math.sin(2.0 * ang - 0.65) + 0.0028 * math.cos(4.0 * ang_raw)
        lat_sway = -0.0060 * math.sin(ang)

        pb["pelvis"].location = Vector((lat_sway, leaf_rock, pelvis_bob))
        pb["pelvis"].rotation_euler = Euler((0.024 * math.sin(2.0 * ang - 0.3), pelvis_roll, pelvis_yaw), "XYZ")
        pb["spine_01"].rotation_euler = Euler((0.016 * math.cos(2.0 * ang), -0.45 * pelvis_roll, -0.48 * pelvis_yaw), "XYZ")
        pb["spine_02"].rotation_euler = Euler((-0.012 * math.cos(2.0 * ang), -0.35 * pelvis_roll, -0.34 * pelvis_yaw), "XYZ")

        pb["neck"].rotation_euler = Euler((-0.009 * math.sin(2.0 * ang - 0.3), -0.12 * pelvis_roll, -0.08 * pelvis_yaw), "XYZ")
        pb["head"].rotation_euler = Euler((-0.008 * math.sin(2.0 * ang - 0.3), -0.10 * pelvis_roll, -0.08 * pelvis_yaw), "XYZ")

        pb["eye_turret.L"].rotation_euler = Euler(
            (0.11 * cr.saccade_dwell(ang_raw + 0.5), 0.0, 0.22 * cr.saccade_dwell(2.0 * ang_raw + 0.3)),
            "XYZ",
        )
        pb["eye_turret.R"].rotation_euler = Euler(
            (-0.09 * cr.saccade_dwell(ang_raw + 2.1), 0.0, -0.20 * cr.saccade_dwell(ang_raw - 0.8)),
            "XYZ",
        )

        # Phase-delayed inertial traveling wave along 9-bone extended-arc + spiral tail!
        tail_waves = cr.inertial_wave_angles(9, ang, pitch_amp=0.033, yaw_amp=0.068, lag_per_link=0.36)
        for ti, (tpitch, troll, tyaw) in enumerate(tail_waves, start=1):
            pb[f"tail_{ti:02d}"].rotation_euler = Euler((tpitch, troll, tyaw), "XYZ")

        bpy.context.view_layer.update()

        for lname, ph0 in gait_schedule:
            info = limb_rest_info[lname]
            b_up_n, b_lo_n, b_au_n = info["names"]
            sgn = info["sgn"]
            is_fore = info["is_fore"]
            home = info["wrist"]

            ph = (u - ph0) % 1.0
            stance_z = home.z - 0.00017
            if ph < duty:
                su = ph / duty
                y_world = (home.y - 0.5 * stride_len) + stride_len * su
                z_world = stance_z
                foot_pitch = 0.0
                foot_roll = 0.0
            else:
                wu = (ph - duty) / (1.0 - duty)
                wu_reach = smoothstep(0.0, 1.0, wu ** 0.84)
                y_world = (home.y + 0.5 * stride_len) - stride_len * wu_reach
                lift = math.sin((wu ** 0.88) * math.pi)
                z_world = stance_z + 0.026 * (lift ** 1.12)
                foot_pitch = -0.38 * (lift ** 1.2)
                foot_roll = sgn * 0.16 * lift

            target_w = (home.x, y_world, z_world)
            socket_w = arm_obj.matrix_world @ pb[b_up_n].head
            pole = (sgn * 0.56, 0.84 if is_fore else -0.84, 0.18)

            joint_w, wrist_w = cr.solve_two_bone_ik(socket_w, target_w, info["L1"], info["L2"], pole)

            cr.align_pose_bone_swing(arm_obj, pb[b_up_n], socket_w, joint_w)
            bpy.context.view_layer.update()

            joint_actual = arm_obj.matrix_world @ pb[b_lo_n].head
            cr.align_pose_bone_swing(arm_obj, pb[b_lo_n], joint_actual, wrist_w)
            bpy.context.view_layer.update()

            wrist_actual = arm_obj.matrix_world @ pb[b_au_n].head
            tip_dir = Vector((math.sin(foot_roll) * 0.28, -math.cos(foot_pitch), math.sin(foot_pitch))).normalized()
            cr.align_pose_bone_swing(arm_obj, pb[b_au_n], wrist_actual, wrist_actual + tip_dir * 0.026)
            bpy.context.view_layer.update()

        for b in pb:
            b.keyframe_insert(data_path="rotation_euler", frame=f)
        pb["pelvis"].keyframe_insert(data_path="location", frame=f)

    return act, slot


def main():
    out_dir, mode = parse_cli()
    out_dir.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"

    col = bpy.data.collections.new("ChameleonCharacter")
    scene.collection.children.link(col)

    skin_mat, eye_mat, claw_mat = make_materials(mode)
    mesh_obj, ordered_tags, z_shift, turret_pivots, limb_defs = build_chameleon_mesh(skin_mat, eye_mat, claw_mat)
    col.objects.link(mesh_obj)

    arm_obj, limb_rest_info = build_armature_and_weights(mesh_obj, ordered_tags, z_shift, turret_pivots, limb_defs)
    scene.collection.objects.unlink(arm_obj)
    col.objects.link(arm_obj)

    animate_walk_cycle(arm_obj, limb_rest_info, n_frames=72)
    audit = cr.audit_deformed_animation(mesh_obj, n_frames=72)

    cr.setup_warm_softbox_studio(scene, center=(0.0, -0.02, 0.11))

    blend_path = out_dir / f"chameleon-{mode}.blend"
    glb_path = out_dir / f"chameleon-{mode}.glb"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), compress=True)
    glb_bytes = cr.export_skinned_glb(glb_path)

    audit["blendBytes"] = blend_path.stat().st_size
    audit["glbBytes"] = glb_bytes
    audit["vertices"] = len(mesh_obj.data.vertices)
    audit["polygons"] = len(mesh_obj.data.polygons)
    (out_dir / f"deform-audit-{mode}.json").write_text(json.dumps(audit, indent=2) + "\n")
    print("BUILT_V6", mode, json.dumps(audit))


if __name__ == "__main__":
    main()
