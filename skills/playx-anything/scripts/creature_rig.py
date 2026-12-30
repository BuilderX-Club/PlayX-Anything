#!/usr/bin/env python3
"""Generalized 3D biological creature lofting, rigging, zero-twist IK, and deformed-mesh audit.

Species-agnostic helper library for PlayX-Anything. Pure-math kinematics, parallel-transport
framing, Bezier joint fairing, parametric skin-weight blending, and non-metronomic motion
curves run in standard Python 3.10+ (testable without Blender); mesh/armature construction,
Blender 5.x slotted actions, warm softbox studio lighting, deformed-mesh ground/seam
auditing, and glTF 2.0 skinned export activate automatically inside Blender (`bpy`).

Zero hardcoded species dimensions, bone names, palettes, or animal assumptions.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Callable, Iterable, Sequence

Vec3 = tuple[float, float, float]
Quat = tuple[float, float, float, float]  # (w, x, y, z)


# ---------------------------------------------------------------------------
# 1. Pure 3D Vector, Quaternion & Parallel-Transport Math (Blender-free testable)
# ---------------------------------------------------------------------------


def clamp(x: float, lo: float, hi: float) -> float:
    return lo if x < lo else (hi if x > hi else x)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def smoothstep(e0: float, e1: float, x: float) -> float:
    if e1 == e0:
        return 0.0
    t = clamp((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def v_add(a: Sequence[float], b: Sequence[float]) -> Vec3:
    return (float(a[0]) + float(b[0]), float(a[1]) + float(b[1]), float(a[2]) + float(b[2]))


def v_sub(a: Sequence[float], b: Sequence[float]) -> Vec3:
    return (float(a[0]) - float(b[0]), float(a[1]) - float(b[1]), float(a[2]) - float(b[2]))


def v_scale(a: Sequence[float], s: float) -> Vec3:
    return (float(a[0]) * s, float(a[1]) * s, float(a[2]) * s)


def v_lerp(a: Sequence[float], b: Sequence[float], t: float) -> Vec3:
    return (lerp(float(a[0]), float(b[0]), t), lerp(float(a[1]), float(b[1]), t), lerp(float(a[2]), float(b[2]), t))


def v_dot(a: Sequence[float], b: Sequence[float]) -> float:
    return float(a[0]) * float(b[0]) + float(a[1]) * float(b[1]) + float(a[2]) * float(b[2])


def v_cross(a: Sequence[float], b: Sequence[float]) -> Vec3:
    ax, ay, az = float(a[0]), float(a[1]), float(a[2])
    bx, by, bz = float(b[0]), float(b[1]), float(b[2])
    return (ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx)


def v_len(a: Sequence[float]) -> float:
    return math.sqrt(v_dot(a, a))


def v_norm(a: Sequence[float], fallback: Vec3 = (0.0, 0.0, 1.0)) -> Vec3:
    l = v_len(a)
    if l < 1e-12:
        return fallback
    return (float(a[0]) / l, float(a[1]) / l, float(a[2]) / l)


def quad_bezier3(a: Sequence[float], b: Sequence[float], c: Sequence[float], t: float) -> Vec3:
    """Evaluate 3D quadratic Bezier curve for smooth rounded elbow/knee/ankle arcs."""
    omt = 1.0 - t
    w0, w1, w2 = omt * omt, 2.0 * omt * t, t * t
    return (
        float(a[0]) * w0 + float(b[0]) * w1 + float(c[0]) * w2,
        float(a[1]) * w0 + float(b[1]) * w1 + float(c[1]) * w2,
        float(a[2]) * w0 + float(b[2]) * w1 + float(c[2]) * w2,
    )


def shortest_arc_quat(u_from: Sequence[float], u_to: Sequence[float]) -> Quat:
    """Return unit quaternion (w, x, y, z) rotating unit vector u_from -> u_to with ZERO axial roll twist."""
    a = v_norm(u_from)
    b = v_norm(u_to)
    d = v_dot(a, b)
    if d >= 1.0 - 1e-10:
        return (1.0, 0.0, 0.0, 0.0)
    if d <= -1.0 + 1e-10:
        ortho = v_cross(a, (1.0, 0.0, 0.0))
        if v_len(ortho) < 1e-6:
            ortho = v_cross(a, (0.0, 1.0, 0.0))
        ox, oy, oz = v_norm(ortho)
        return (0.0, ox, oy, oz)
    cx, cy, cz = v_cross(a, b)
    w = 1.0 + d
    n = math.sqrt(w * w + cx * cx + cy * cy + cz * cz)
    return (w / n, cx / n, cy / n, cz / n)


def q_rotate(q: Quat, v: Sequence[float]) -> Vec3:
    """Rotate 3D vector v by unit quaternion q = (w, x, y, z)."""
    w, qx, qy, qz = q
    vx, vy, vz = float(v[0]), float(v[1]), float(v[2])
    tx = 2.0 * (qy * vz - qz * vy)
    ty = 2.0 * (qz * vx - qx * vz)
    tz = 2.0 * (qx * vy - qy * vx)
    return (
        vx + w * tx + (qy * tz - qz * ty),
        vy + w * ty + (qz * tx - qx * tz),
        vz + w * tz + (qx * ty - qy * tx),
    )


def arc_length_params(points: Sequence[Sequence[float]]) -> tuple[list[float], float]:
    """Compute normalized cumulative arc-length parameters in [0, 1] and total length."""
    n = len(points)
    if n == 0:
        return [], 0.0
    if n == 1:
        return [0.0], 0.0
    cum = [0.0] * n
    for i in range(1, n):
        cum[i] = cum[i - 1] + v_len(v_sub(points[i], points[i - 1]))
    tot = cum[-1]
    if tot < 1e-12:
        return [i / (n - 1) for i in range(n)], 0.0
    return [c / tot for c in cum], tot


def parallel_transport_frames(points: Sequence[Sequence[float]]) -> list[tuple[Vec3, Vec3, Vec3]]:
    """Compute twist-free (tangent, normal1, normal2) orthonormal frames along a 3D polyline.

    Eliminates Frenet-frame flips across inflection points and acute elbow/knee/tail bends.
    """
    n = len(points)
    if n < 2:
        raise ValueError("parallel_transport_frames requires at least 2 points")
    frames: list[tuple[Vec3, Vec3, Vec3]] = []
    prev_t: Vec3 | None = None
    prev_n1: Vec3 | None = None
    for i in range(n):
        i0, i1 = max(0, i - 1), min(n - 1, i + 1)
        tang = v_norm(v_sub(points[i1], points[i0]), fallback=(0.0, 0.0, -1.0))
        if prev_n1 is None or prev_t is None:
            ref = (0.0, 1.0, 0.0) if abs(v_dot(tang, (0.0, 1.0, 0.0))) < 0.90 else (1.0, 0.0, 0.0)
            n1 = v_norm(v_cross(tang, ref))
        else:
            q = shortest_arc_quat(prev_t, tang)
            transported = q_rotate(q, prev_n1)
            n1 = v_norm(v_sub(transported, v_scale(tang, v_dot(transported, tang))))
        n2 = v_norm(v_cross(n1, tang))
        frames.append((tang, n1, n2))
        prev_t, prev_n1 = tang, n1
    return frames


# ---------------------------------------------------------------------------
# 2. Generalized Analytical 2-Bone IK, Parametric Weights & Organic Motion Curves
# ---------------------------------------------------------------------------


def solve_two_bone_ik(
    socket: Sequence[float],
    target: Sequence[float],
    l1: float,
    l2: float,
    pole_dir: Sequence[float],
    *,
    max_stretch_ratio: float = 0.996,
    min_fold_margin: float = 0.002,
) -> tuple[Vec3, Vec3]:
    """Exact world-space 2-bone analytical IK solver for any limb proportion or posture.

    Works identically for parasagittal pillars (chameleon/mammal) and sprawling Z-folded
    amphibian/reptile legs (frog/gecko/tortoise) via `pole_dir`. Never stretches bone lengths.
    Returns (mid_joint_world, clamped_end_effector_world).
    """
    if l1 <= 0.0 or l2 <= 0.0:
        raise ValueError(f"Bone lengths must be positive, got l1={l1}, l2={l2}")
    d_vec = v_sub(target, socket)
    dist = v_len(d_vec)
    max_reach = (l1 + l2) * clamp(max_stretch_ratio, 0.5, 1.0)
    min_reach = min(max_reach, abs(l1 - l2) + max(0.0, min_fold_margin))
    d_unit = v_norm(d_vec, fallback=(0.0, 0.0, -1.0))
    c_dist = clamp(dist, min_reach, max_reach)
    effector = v_add(socket, v_scale(d_unit, c_dist))

    cos_a = clamp((l1 * l1 + c_dist * c_dist - l2 * l2) / (2.0 * l1 * max(1e-9, c_dist)), -1.0, 1.0)
    sin_a = math.sqrt(max(0.0, 1.0 - cos_a * cos_a))

    proj = v_dot(pole_dir, d_unit)
    perp = v_sub(pole_dir, v_scale(d_unit, proj))
    if v_len(perp) < 1e-7:
        fallback = (1.0, 0.0, 0.0) if abs(d_unit[0]) < 0.9 else (0.0, 1.0, 0.0)
        perp = v_sub(fallback, v_scale(d_unit, v_dot(fallback, d_unit)))
    perp_u = v_norm(perp)

    joint = v_add(v_add(socket, v_scale(d_unit, l1 * cos_a)), v_scale(perp_u, l1 * sin_a))
    return joint, effector


def normalize_top_weights(pairs: Iterable[tuple[str, float]], max_influences: int = 4) -> list[tuple[str, float]]:
    """Keep top `max_influences` positive bone weights and normalize their sum to 1.0 (glTF 2.0 compliant)."""
    merged: dict[str, float] = {}
    for name, w in pairs:
        if w > 1e-5:
            merged[name] = merged.get(name, 0.0) + float(w)
    ranked = sorted(merged.items(), key=lambda kv: kv[1], reverse=True)[:max_influences]
    if not ranked:
        raise ValueError("Vertex received zero positive bone weights")
    tot = sum(w for _, w in ranked)
    return [(n, w / tot) for n, w in ranked]


def blend_axial_chain(s: float, chain_knots: Sequence[tuple[str, float]]) -> list[tuple[str, float]]:
    """Smooth 1D arc-parameterized axial bone weight blending (zero crown-to-pelvis or tail-coil cross-bleed)."""
    if not chain_knots:
        raise ValueError("chain_knots cannot be empty")
    if s <= chain_knots[0][1]:
        return [(chain_knots[0][0], 1.0)]
    if s >= chain_knots[-1][1]:
        return [(chain_knots[-1][0], 1.0)]
    for k in range(len(chain_knots) - 1):
        n0, s0 = chain_knots[k]
        n1, s1 = chain_knots[k + 1]
        if s0 <= s <= s1:
            t = smoothstep(s0, s1, s)
            return normalize_top_weights([(n0, 1.0 - t), (n1, t)])
    return [(chain_knots[-1][0], 1.0)]


def blend_limb_chain(
    seg_t: float,
    torso_bone: str,
    upper_bone: str,
    lower_bone: str,
    end_bone: str,
    *,
    collar_start: float = -0.34,
    joint_half_width: float = 0.40,
) -> list[tuple[str, float]]:
    """Smooth 3-segment limb + torso-collar weight blending (`seg_t`: <0 collar, 0..1 upper, 1..2 lower, >=2 autopod)."""
    jw = clamp(joint_half_width, 0.08, 0.48)
    if seg_t < 0.0:
        alpha = smoothstep(collar_start, 0.14, seg_t)
        return normalize_top_weights([(torso_bone, 1.0 - alpha), (upper_bone, alpha)])
    if seg_t < 1.0:
        b_torso = 0.32 * (1.0 - smoothstep(0.0, 0.26, seg_t))
        b_mid = 0.50 * smoothstep(1.0 - jw, 1.0, seg_t)
        return normalize_top_weights([(torso_bone, b_torso), (upper_bone, 1.0 - b_torso - b_mid), (lower_bone, b_mid)])
    if seg_t < 2.0:
        u_lo = seg_t - 1.0
        b_mid = 0.50 * (1.0 - smoothstep(0.0, jw, u_lo))
        b_end = 0.40 * smoothstep(1.0 - 0.65 * jw, 1.0, u_lo)
        return normalize_top_weights([(upper_bone, b_mid), (lower_bone, 1.0 - b_mid - b_end), (end_bone, b_end)])
    u_au = seg_t - 2.0
    b_end = 0.32 * (1.0 - smoothstep(0.0, 0.25, u_au))
    return normalize_top_weights([(lower_bone, b_end), (end_bone, 1.0 - b_end)])


def organic_phase_warp(u: float, *, pause_amp: float = 0.036, harmonic: int = 2, phase_offset: float = -0.85) -> float:
    """Strictly monotonic C-infinity periodic time-warp mapping [0, 1) -> [0, 1) with f(0) == 0.

    Requires |pause_amp| * 2 * pi * harmonic < 1.0 to guarantee du_warped / du > 0 everywhere.
    """
    h = max(1, int(harmonic))
    max_safe = 0.92 / (2.0 * math.pi * h)
    amp = clamp(pause_amp, -max_safe, max_safe)
    u_mod = u % 1.0
    delta = math.sin(2.0 * math.pi * h * u_mod + phase_offset) - math.sin(phase_offset)
    return clamp(u_mod + amp * delta, 0.0, 1.0) % 1.0


def saccade_dwell(theta: float, sharpness: float = 2.8) -> float:
    """Dwell-and-shift living eye/head gaze curve in [-1, 1] (attentive focus holds between soft shifts)."""
    s = max(0.1, float(sharpness))
    return math.tanh(s * math.sin(theta)) / math.tanh(s)


def inertial_wave_angles(
    count: int,
    cycle_angle: float,
    *,
    pitch_amp: float = 0.035,
    yaw_amp: float = 0.065,
    lag_per_link: float = 0.38,
    pitch_harmonic: int = 2,
) -> list[Vec3]:
    """Compute phase-delayed traveling-wave (pitch, roll, yaw) Euler angles for tails, spines, or appendages."""
    out: list[Vec3] = []
    for i in range(1, count + 1):
        lag = i * lag_per_link
        gain = 0.84 + 0.05 * i
        pitch = pitch_amp * gain * math.sin(pitch_harmonic * cycle_angle - 0.75 - lag)
        yaw = -yaw_amp * math.sin(cycle_angle - 0.45 - i * (0.75 * lag_per_link))
        out.append((pitch, 0.30 * yaw, yaw))
    return out


# ---------------------------------------------------------------------------
# 3. Blender 5.x BMesh, Slotted Action, Zero-Twist Pose IK, Studio & Audit Helpers
# ---------------------------------------------------------------------------


def add_lofted_tube_bmesh(
    bm: Any,
    uv_layer: Any,
    col_layer: Any,
    new_vert_fn: Callable[[ Any, Any ], Any],
    points_radii_tags: Sequence[tuple[Sequence[float], float, float, Any]],
    *,
    u_base: float = 0.0,
    u_span: float = 0.1,
    v_range: tuple[float, float] = (0.44, 0.78),
    mat_idx: int = 0,
    n_radial: int = 20,
    cap_ends: bool = True,
    vertex_color: tuple[float, float, float, float] = (0.35, 0.65, 0.25, 1.0),
) -> list[list[Any]]:
    """Append a twist-free parallel-transport organic tube with isotropic UVs to a Blender BMesh."""
    pts = [ item[0] for item in points_radii_tags ]
    u_norm, _ = arc_length_params(pts)
    frames = parallel_transport_frames(pts)
    rings: list[tuple[list[Any], float]] = []

    for idx, ((pt, rx, ry, tag), (_, n1, n2)) in enumerate(zip(points_radii_tags, frames)):
        ring = []
        for k in range(n_radial):
            ang = (k / n_radial) * 2.0 * math.pi
            ca, sa = math.cos(ang), math.sin(ang)
            off = v_add(v_scale(n1, ca * rx), v_scale(n2, sa * ry))
            ring.append(new_vert_fn(v_add(pt, off), tag))
        rings.append((ring, u_base + u_span * u_norm[idx]))

    v_lo, v_hi = v_range
    v_sp = v_hi - v_lo
    for idx in range(len(rings) - 1):
        r0, u0 = rings[idx]
        r1, u1 = rings[idx + 1]
        for k in range(n_radial):
            kn = (k + 1) % n_radial
            f = bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
            f.material_index = mat_idx
            v_k = v_lo + v_sp * (0.5 + 0.5 * math.cos((k / n_radial) * 2.0 * math.pi))
            v_kn = v_lo + v_sp * (0.5 + 0.5 * math.cos(((k + 1) / n_radial) * 2.0 * math.pi))
            for lp, uu, vv in zip(f.loops, (u0, u0, u1, u1), (v_k, v_kn, v_kn, v_k)):
                lp[uv_layer].uv = (uu, vv)
                lp[col_layer] = vertex_color

    if cap_ends:
        c_start = new_vert_fn(points_radii_tags[0][0], points_radii_tags[0][3])
        c_end = new_vert_fn(points_radii_tags[-1][0], points_radii_tags[-1][3])
        v_mid = 0.5 * (v_lo + v_hi)
        for k in range(n_radial):
            kn = (k + 1) % n_radial
            for tri, uu in (
                ((c_start, rings[0][0][kn], rings[0][0][k]), rings[0][1]),
                ((rings[-1][0][k], rings[-1][0][kn], c_end), rings[-1][1]),
            ):
                f = bm.faces.new(tri)
                f.material_index = mat_idx
                for lp in f.loops:
                    lp[uv_layer].uv = (uu, v_mid)
                    lp[col_layer] = vertex_color

    return [r for r, _ in rings]


def build_bezier_limb_stations(
    collar_deep: Sequence[float],
    collar_mid: Sequence[float],
    root: Sequence[float],
    mid: Sequence[float],
    wrist: Sequence[float],
    ankle_base: Sequence[float],
    radii_profile: Sequence[tuple[float, float]],
    limb_tag_name: str,
    *,
    joint_bulge: Sequence[float] = (0.0, 0.0, 0.0),
) -> list[tuple[Vec3, float, float, tuple[str, float, float]]]:
    """Generate 15 Bezier-rounded limb stations from deep girdle collar through rounded elbow/knee to wrist.

    `radii_profile` supplies 6 `(rx, ry)` control pairs:
    `[collar_deep, root, mid_joint, lower_mid, wrist, ankle_base]`.
    """
    if len(radii_profile) != 6:
        raise ValueError("Expected 6 (rx, ry) pairs in radii_profile")
    c_rx, r_rx, j_rx, l_rx, w_rx, a_rx = radii_profile
    eb_in = v_lerp(root, mid, 0.68)
    eb_out = v_lerp(mid, wrist, 0.32)
    eb_ctrl = v_add(mid, joint_bulge)

    def r_interp(p0: tuple[float, float], p1: tuple[float, float], t: float) -> tuple[float, float]:
        return (lerp(p0[0], p1[0], t), lerp(p0[1], p1[1], t))

    raw = [
        (tuple(float(v) for v in collar_deep), c_rx, -0.34),
        (tuple(float(v) for v in collar_mid), r_interp(c_rx, r_rx, 0.55), -0.12),
        (v_lerp(root, mid, 0.14), r_rx, 0.14),
        (v_lerp(root, mid, 0.42), r_interp(r_rx, j_rx, 0.45), 0.42),
        (eb_in, r_interp(r_rx, j_rx, 0.78), 0.68),
        (quad_bezier3(eb_in, eb_ctrl, eb_out, 0.22), r_interp(r_rx, j_rx, 0.90), 0.83),
        (quad_bezier3(eb_in, eb_ctrl, eb_out, 0.38), r_interp(r_rx, j_rx, 0.96), 0.93),
        (quad_bezier3(eb_in, eb_ctrl, eb_out, 0.50), j_rx, 1.00),
        (quad_bezier3(eb_in, eb_ctrl, eb_out, 0.62), r_interp(j_rx, l_rx, 0.22), 1.08),
        (quad_bezier3(eb_in, eb_ctrl, eb_out, 0.78), r_interp(j_rx, l_rx, 0.45), 1.20),
        (eb_out, r_interp(j_rx, l_rx, 0.68), 1.32),
        (v_lerp(mid, wrist, 0.58), l_rx, 1.58),
        (v_lerp(mid, wrist, 0.82), r_interp(l_rx, w_rx, 0.68), 1.82),
        (tuple(float(v) for v in wrist), w_rx, 1.98),
        (tuple(float(v) for v in ankle_base), a_rx, 2.22),
    ]
    return [(pt, rx_ry[0], rx_ry[1], (f"limb.{limb_tag_name}", seg_t, 0.0)) for pt, rx_ry, seg_t in raw]


def create_slotted_action(arm_obj: Any, action_name: str) -> tuple[Any, Any]:
    """Create and bind an animation Action compatible with Blender 5.0+ Slotted Actions and older 4.x."""
    import bpy

    if arm_obj.animation_data is None:
        arm_obj.animation_data_create()
    act = bpy.data.actions.new(name=action_name)
    act.use_fake_user = True
    slot = None
    if hasattr(act, "slots"):
        slot = act.slots.new(id_type="OBJECT", name=arm_obj.name)
    arm_obj.animation_data.action = act
    if slot is not None and hasattr(arm_obj.animation_data, "action_slot"):
        arm_obj.animation_data.action_slot = slot
    return act, slot


def pose_bone_world_offset(
    arm_obj: Any,
    pbone: Any,
    world_delta: Sequence[float] = (0.0, 0.0, 0.0),
    world_euler: Sequence[float] = (0.0, 0.0, 0.0),
) -> None:
    """Translate and rotate a PoseBone in intuitive World Space (+Z up, -Y forward, +X left) relative to rest pose.

    Prevents inverted vertical/forward axes on horizontal spines/pelvises whose bone-local +Z points downward (-World Z).
    Note: In right-handed world space (-Y forward, +Z up), negative world_euler[0] pitches a -Y-facing snout upward (+Z).
    """
    from mathutils import Euler, Matrix, Vector

    rest_world = arm_obj.matrix_world @ pbone.bone.matrix_local
    rest_head_w = rest_world.to_translation()
    rest_rot_w = rest_world.to_3x3().normalized()
    rot_w = Euler((float(world_euler[0]), float(world_euler[1]), float(world_euler[2])), "XYZ").to_matrix() @ rest_rot_w
    pos_w = rest_head_w + Vector((float(world_delta[0]), float(world_delta[1]), float(world_delta[2])))
    world_mat = Matrix.Translation(pos_w) @ rot_w.to_4x4()
    pbone.matrix = arm_obj.matrix_world.inverted() @ world_mat


def align_pose_bone_swing(arm_obj: Any, pbone: Any, head_world: Any, tail_world: Any) -> None:
    """Orient a Blender PoseBone from head_world -> tail_world via shortest-arc swing from rest matrix.

    Preserves rest-pose roll invariant so limbs never suffer axial candy-wrapper twist.
    """
    from mathutils import Matrix, Vector

    hw = Vector(head_world)
    tw = Vector(tail_world)
    target_y = (tw - hw).normalized()
    rest_world_rot = (arm_obj.matrix_world @ pbone.bone.matrix_local).to_3x3().normalized()
    rest_y = (rest_world_rot @ Vector((0.0, 1.0, 0.0))).normalized()
    swing_q = rest_y.rotation_difference(target_y)
    rot3 = swing_q.to_matrix() @ rest_world_rot
    world_mat = Matrix.Translation(hw) @ rot3.to_4x4()
    pbone.matrix = arm_obj.matrix_world.inverted() @ world_mat


def setup_warm_softbox_studio(
    scene: Any,
    *,
    center: Sequence[float] = (0.0, -0.03, 0.10),
    camera_bg: tuple[float, float, float, float] = (0.842, 0.826, 0.756, 1.0),
    ambient_bg: tuple[float, float, float, float] = (0.82, 0.80, 0.74, 1.0),
    ambient_strength: float = 0.42,
    key_energy: float = 78.0,
) -> Any:
    """Configure a clean Warm-Ivory Softbox Studio (`#ECEAE0`) with Light-Path camera separation."""
    import bpy
    from mathutils import Vector

    if hasattr(scene.view_settings, "view_transform"):
        scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0.0

    world = bpy.data.worlds.new("PlayXWarmSoftboxStudio")
    scene.world = world
    wnt = world.node_tree
    wnt.nodes.clear()

    out_n = wnt.nodes.new("ShaderNodeOutputWorld")
    mix_n = wnt.nodes.new("ShaderNodeMixShader")
    lp_n = wnt.nodes.new("ShaderNodeLightPath")
    bg_amb = wnt.nodes.new("ShaderNodeBackground")
    bg_cam = wnt.nodes.new("ShaderNodeBackground")

    bg_amb.inputs["Color"].default_value = ambient_bg
    bg_amb.inputs["Strength"].default_value = ambient_strength
    bg_cam.inputs["Color"].default_value = camera_bg
    bg_cam.inputs["Strength"].default_value = 1.0

    wnt.links.new(lp_n.outputs["Is Camera Ray"], mix_n.inputs["Fac"])
    wnt.links.new(bg_amb.outputs["Background"], mix_n.inputs[1])
    wnt.links.new(bg_cam.outputs["Background"], mix_n.inputs[2])
    wnt.links.new(mix_n.outputs["Shader"], out_n.inputs["Surface"])

    studio_col = bpy.data.collections.new("PlayXSoftboxLights")
    scene.collection.children.link(studio_col)
    ctr = Vector(center)
    lights = [
        ("KeySoftbox", (-0.80, -1.00, 1.35), key_energy, (1.0, 0.96, 0.90), 0.95),
        ("WarmBounceFill", (1.10, -0.70, 0.40), key_energy * 0.25, (1.0, 0.98, 0.93), 1.40),
        ("SoftRimBox", (0.30, 1.15, 1.10), key_energy * 0.36, (0.94, 1.0, 0.95), 0.95),
    ]
    for name, pos, energy, color, size in lights:
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.color = color
        ldata.shape = "DISK"
        ldata.size = size
        lobj = bpy.data.objects.new(name, ldata)
        studio_col.objects.link(lobj)
        lobj.location = Vector(pos)
        lobj.rotation_euler = (ctr - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    return studio_col


def audit_deformed_animation(
    mesh_obj: Any,
    n_frames: int,
    *,
    ground_z: float = 0.0,
    check_seam_frame: bool = True,
) -> dict[str, Any]:
    """Evaluate deformed world-space mesh vertices across all frames to audit floor penetration, hover & loop seam."""
    import bpy

    scene = bpy.context.scene
    min_zs: list[float] = []
    max_zs: list[float] = []
    f1_pts = None
    fend_pts = None
    end_eval = n_frames + 1 if check_seam_frame else n_frames

    for f in range(1, end_eval + 1):
        scene.frame_set(f)
        deps = bpy.context.evaluated_depsgraph_get()
        eo = mesh_obj.evaluated_get(deps)
        em = eo.to_mesh()
        try:
            mw = eo.matrix_world
            pts = [mw @ v.co for v in em.vertices]
            if f <= n_frames:
                min_zs.append(round(min(p.z for p in pts) - ground_z, 5))
                max_zs.append(round(max(p.z for p in pts) - ground_z, 5))
            if f == 1:
                f1_pts = [p.copy() for p in pts]
            if f == end_eval:
                fend_pts = [p.copy() for p in pts]
        finally:
            eo.to_mesh_clear()

    seam_err = max((a - b).length for a, b in zip(f1_pts, fend_pts)) if (f1_pts and fend_pts) else 0.0
    scene.frame_set(1)
    return {
        "frames": n_frames,
        "groundZ": ground_z,
        "minZPerFrame": min_zs,
        "maxApexZ": round(max(max_zs), 5) if max_zs else 0.0,
        "worstFloorPenetration": round(min(min_zs), 5) if min_zs else 0.0,
        "minGroundedGap": round(min(abs(z) for z in min_zs), 5) if min_zs else 0.0,
        "maxFloorHover": round(max(min_zs), 5) if min_zs else 0.0,
        "loopSeamMaxVertexDelta": round(seam_err, 7),
    }


def export_skinned_glb(filepath: str | Path, *, optimize_animations: bool = True) -> int:
    """Export active Blender scene to a self-contained binary glTF 2.0 (.glb) with skins, actions & vertex colors."""
    import bpy

    out = Path(filepath)
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out),
        check_existing=False,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_vertex_color="ACTIVE",
        export_skins=True,
        export_influence_nb=4,
        export_all_influences=False,
        export_def_bones=True,
        export_leaf_bone=False,
        export_rest_position_armature=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_frame_range=False,
        export_frame_step=1,
        export_force_sampling=True,
        export_anim_slide_to_zero=True,
        export_optimize_animation_size=optimize_animations,
        export_reset_pose_bones=True,
    )
    return out.stat().st_size
