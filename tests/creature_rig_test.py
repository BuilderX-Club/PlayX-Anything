import json
import math
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
import sys
sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "skills" / "playx-anything" / "scripts"
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))

import creature_rig as cr


class CreatureRigMathTests(unittest.TestCase):
    def test_two_bone_ik_preserves_exact_bone_lengths_across_species_postures(self):
        # Test upright parasagittal limb, sprawling gecko limb, and folded 1:2.4 frog Z-hindleg
        cases = [
            ((0.0, 0.0, 0.12), (0.03, -0.04, 0.0), 0.068, 0.074, (0.4, 0.9, 0.1)),
            ((0.02, 0.05, 0.04), (0.09, 0.02, 0.0), 0.055, 0.052, (0.9, -0.2, 0.4)),
            ((0.02, 0.06, 0.05), (0.05, -0.01, 0.0), 0.072, 0.088, (0.8, -0.7, 0.3)),
            # Out-of-reach target clamps cleanly without stretching L1 or L2
            ((0.0, 0.0, 0.10), (0.0, -0.50, 0.0), 0.060, 0.065, (0.2, 0.9, 0.1)),
            # Too-close target clamps cleanly above |L1 - L2|
            ((0.0, 0.0, 0.10), (0.0, 0.0, 0.0999), 0.060, 0.060, (0.0, 1.0, 0.0)),
        ]
        for socket, target, l1, l2, pole in cases:
            joint, eff = cr.solve_two_bone_ik(socket, target, l1, l2, pole)
            d1 = cr.v_len(cr.v_sub(joint, socket))
            d2 = cr.v_len(cr.v_sub(eff, joint))
            self.assertAlmostEqual(d1, l1, places=6)
            self.assertAlmostEqual(d2, l2, places=6)
            reach = cr.v_len(cr.v_sub(target, socket))
            if abs(l1 - l2) + 0.003 <= reach <= (l1 + l2) * 0.995:
                self.assertAlmostEqual(cr.v_len(cr.v_sub(eff, target)), 0.0, places=6)

    def test_shortest_arc_quat_rotates_without_axial_twist(self):
        rest_y = cr.v_norm((0.18, 0.45, -0.87))
        for target in [(0.1, -0.6, -0.8), (-0.4, 0.7, -0.3), rest_y, cr.v_scale(rest_y, -1.0)]:
            tu = cr.v_norm(target)
            q = cr.shortest_arc_quat(rest_y, tu)
            self.assertAlmostEqual(math.sqrt(sum(c * c for c in q)), 1.0, places=7)
            mapped = cr.q_rotate(q, rest_y)
            for a, b in zip(mapped, tu):
                self.assertAlmostEqual(a, b, places=6)
            # Zero-twist invariant: rotation axis is strictly orthogonal to both rest_y and target
            if abs(cr.v_dot(rest_y, tu)) < 0.999:
                axis = (q[1], q[2], q[3])
                self.assertAlmostEqual(cr.v_dot(axis, rest_y), 0.0, places=6)
                self.assertAlmostEqual(cr.v_dot(axis, tu), 0.0, places=6)

    def test_parallel_transport_frames_stay_orthonormal_and_twist_free_around_spiral(self):
        pts = [
            (
                0.015 * math.sin(i * 0.25),
                0.04 * i if i <= 6 else 0.24 + 0.08 * math.sin((i - 6) * 0.28),
                0.12 if i <= 6 else 0.04 + 0.08 * math.cos((i - 6) * 0.28),
            )
            for i in range(22)
        ]
        frames = cr.parallel_transport_frames(pts)
        self.assertEqual(len(frames), len(pts))
        for i, (t, n1, n2) in enumerate(frames):
            self.assertAlmostEqual(cr.v_len(t), 1.0, places=6)
            self.assertAlmostEqual(cr.v_len(n1), 1.0, places=6)
            self.assertAlmostEqual(cr.v_len(n2), 1.0, places=6)
            self.assertAlmostEqual(cr.v_dot(t, n1), 0.0, places=6)
            self.assertAlmostEqual(cr.v_dot(n1, n2), 0.0, places=6)
            if i > 0:
                # Neighboring normals never flip sign (> 0.75 dot continuity)
                self.assertGreater(cr.v_dot(n1, frames[i - 1][1]), 0.75)

    def test_parametric_skin_weights_are_gltf_normalized_and_leak_free(self):
        knots = [("head", 0.12), ("neck", 0.25), ("spine", 0.45), ("pelvis", 0.60), ("tail_01", 0.80)]
        # Extreme cranial apex s=0.0 stays 100% bound to head, never leaking to pelvis
        self.assertEqual(cr.blend_axial_chain(0.0, knots), [("head", 1.0)])
        mid_w = cr.blend_axial_chain(0.35, knots)
        self.assertAlmostEqual(sum(w for _, w in mid_w), 1.0, places=7)
        self.assertLessEqual(len(mid_w), 4)
        for seg in [-0.3, -0.05, 0.0, 0.5, 0.95, 1.05, 1.85, 2.4]:
            lw = cr.blend_limb_chain(seg, "spine", "upper", "lower", "hand")
            self.assertLessEqual(len(lw), 4)
            self.assertAlmostEqual(sum(w for _, w in lw), 1.0, places=7)
            self.assertTrue(all(w > 0.0 for _, w in lw))

    def test_organic_phase_warp_is_strictly_monotonic_and_periodic(self):
        samples = [cr.organic_phase_warp(i / 200.0, pause_amp=0.04, harmonic=2) for i in range(200)]
        for i in range(1, len(samples)):
            self.assertGreater(samples[i], samples[i - 1])
        self.assertAlmostEqual(
            cr.organic_phase_warp(0.0, pause_amp=0.04),
            cr.organic_phase_warp(1.0, pause_amp=0.04),
            places=7,
        )
        wave = cr.inertial_wave_angles(6, 1.2)
        self.assertEqual(len(wave), 6)
        self.assertNotAlmostEqual(wave[0][2], wave[4][2], places=3)

    def test_blender_headless_deformed_audit_and_skinned_glb_roundtrip(self):
        blender_exe = shutil.which("blender")
        if not blender_exe and Path("/Applications/Blender.app/Contents/MacOS/Blender").is_file():
            blender_exe = "/Applications/Blender.app/Contents/MacOS/Blender"
        if not blender_exe:
            self.skipTest("Blender executable not installed on this runner")

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            glb_out = tmp_dir / "mini_creature.glb"
            audit_out = tmp_dir / "audit.json"
            probe_py = tmp_dir / "probe.py"
            probe_py.write_text(
                f"""
import json, math, sys
sys.dont_write_bytecode = True
sys.path.insert(0, {str(SCRIPTS)!r})
import bmesh, bpy
from mathutils import Vector
import creature_rig as cr

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bm = bmesh.new()
uv = bm.loops.layers.uv.new("UVMap")
col = bm.loops.layers.color.new("Col")
tags = []
def nv(co, tag):
    v = bm.verts.new(co)
    tags.append(tag)
    return v

stations = cr.build_bezier_limb_stations(
    (0.0, 0.0, 0.11), (0.01, 0.0, 0.105), (0.02, 0.0, 0.10),
    (0.04, 0.02, 0.055), (0.03, -0.01, 0.008), (0.03, -0.015, 0.004),
    [(0.018,0.018),(0.015,0.015),(0.013,0.013),(0.011,0.011),(0.009,0.009),(0.008,0.004)],
    "L",
)
cr.add_lofted_tube_bmesh(bm, uv, col, nv, stations, n_radial=12)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
mesh = bpy.data.meshes.new("LimbMesh")
bm.to_mesh(mesh)
bm.free()
min_z = min(v.co.z for v in mesh.vertices)
for v in mesh.vertices:
    v.co.z -= min_z
mobj = bpy.data.objects.new("Limb", mesh)
scene.collection.objects.link(mobj)

arm = bpy.data.armatures.new("RigData")
aobj = bpy.data.objects.new("Rig", arm)
scene.collection.objects.link(aobj)
bpy.context.view_layer.objects.active = aobj
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.edit_bones
b_sp = eb.new("spine"); b_sp.head = (0,0,0.11-min_z); b_sp.tail = (0,-0.05,0.11-min_z)
b_up = eb.new("up"); b_up.head = (0.02,0,0.10-min_z); b_up.tail = (0.04,0.02,0.055-min_z); b_up.parent = b_sp
b_lo = eb.new("lo"); b_lo.head = b_up.tail; b_lo.tail = (0.03,-0.01,0.008-min_z); b_lo.parent = b_up; b_lo.use_connect = True
b_end = eb.new("hand"); b_end.head = b_lo.tail; b_end.tail = (0.03,-0.03,0.008-min_z); b_end.parent = b_lo; b_end.use_connect = True
L1 = (b_up.tail - b_up.head).length
L2 = (b_lo.tail - b_lo.head).length
home = Vector(b_lo.tail)
bpy.ops.object.mode_set(mode="OBJECT")

mobj.parent = aobj
mod = mobj.modifiers.new("Armature", "ARMATURE")
mod.object = aobj
mod.use_deform_preserve_volume = True
vgs = {{n: mobj.vertex_groups.new(name=n) for n in ("spine", "up", "lo", "hand")}}
for idx, (_, seg_t, _) in enumerate(tags):
    for bname, w in cr.blend_limb_chain(seg_t, "spine", "up", "lo", "hand"):
        vgs[bname].add([idx], w, "REPLACE")

cr.create_slotted_action(aobj, "StepLoop")
pb = aobj.pose.bones
for b in pb: b.rotation_mode = "XYZ"

# Verify pose_bone_world_offset moves a horizontal -Y spine upward (+World Z) when world_delta.z > 0
rest_z = (aobj.matrix_world @ pb["spine"].bone.head_local).z
cr.pose_bone_world_offset(aobj, pb["spine"], (0.0, 0.0, 0.045), (-0.20, 0.0, 0.0))
bpy.context.view_layer.update()
lifted_z = (aobj.matrix_world @ pb["spine"].head).z
tail_lifted_z = (aobj.matrix_world @ pb["spine"].tail).z

for f in range(1, 14):
    scene.frame_set(f)
    u = ((f - 1) % 12) / 12.0
    cr.pose_bone_world_offset(aobj, pb["spine"], (0.0, 0.0, -0.002 * math.sin(2*math.pi*u)))
    bpy.context.view_layer.update()
    sock = aobj.matrix_world @ pb["up"].head
    goal = Vector((home.x, home.y + 0.012 * math.sin(2*math.pi*u), home.z))
    j_w, w_w = cr.solve_two_bone_ik(sock, goal, L1, L2, (0.5, 0.8, 0.1))
    cr.align_pose_bone_swing(aobj, pb["up"], sock, j_w)
    bpy.context.view_layer.update()
    j_act = aobj.matrix_world @ pb["lo"].head
    cr.align_pose_bone_swing(aobj, pb["lo"], j_act, w_w)
    bpy.context.view_layer.update()
    for b in pb: b.keyframe_insert(data_path="rotation_euler", frame=f)
    pb["spine"].keyframe_insert(data_path="location", frame=f)

audit = cr.audit_deformed_animation(mobj, 12)
audit["worldLiftDeltaZ"] = round(lifted_z - rest_z, 5)
audit["noseUpPitchDeltaZ"] = round(tail_lifted_z - lifted_z, 5)
audit["glbBytes"] = cr.export_skinned_glb({str(glb_out)!r})
open({str(audit_out)!r}, "w").write(json.dumps(audit))
""",
                encoding="utf-8",
            )
            proc = subprocess.run(
                [
                    blender_exe,
                    "--background",
                    "--factory-startup",
                    "--disable-autoexec",
                    "--python-exit-code",
                    "3",
                    "--python",
                    str(probe_py),
                ],
                capture_output=True,
                text=True,
                timeout=45,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            rep = json.loads(audit_out.read_text(encoding="utf-8"))
            self.assertAlmostEqual(rep["worldLiftDeltaZ"], 0.045, places=4)
            self.assertGreater(rep["noseUpPitchDeltaZ"], 0.008)
            self.assertGreater(rep["glbBytes"], 1000)
            self.assertLess(rep["loopSeamMaxVertexDelta"], 1e-5)
            self.assertGreaterEqual(rep["worstFloorPenetration"], -0.002)
            self.assertLessEqual(rep["maxFloorHover"], 0.002)


if __name__ == "__main__":
    unittest.main()
