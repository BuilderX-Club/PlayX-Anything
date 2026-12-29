"""Unit tests for pose_capture.py. Core tests require no network, browser, or model weights."""

from __future__ import annotations

import importlib.util
import math
from pathlib import Path
import sys
import tempfile
import unittest

import numpy as np

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "skills/playx-anything/scripts"))
import pose_capture as pc  # noqa: E402


def _make_synthetic_walk_frame(
    phase: float,
    root_x: float,
    ground_y: float = 220.0,
    conf: float = 0.92,
) -> dict[str, tuple[float, float, float]]:
    """Generate an anatomically consistent side-profile walking skeleton at phase in [0, 1)."""
    # Stance in [0, 0.5) for left foot, [0.5, 1.0) for right foot.
    torso_len = 46.0
    neck_len = 16.0
    thigh_len = 36.0
    shin_len = 36.0
    upper_arm = 28.0
    forearm = 25.0
    lean = 0.14  # forward lean facing right (+x)

    bob = -2.5 * abs(math.sin(2.0 * math.pi * phase))
    hip_y = ground_y - (thigh_len + shin_len) * 0.95 + bob
    root = (root_x, hip_y)
    neck = (root[0] + torso_len * math.sin(lean), root[1] - torso_len * math.cos(lean))
    head = (neck[0] + neck_len * math.sin(lean + 0.05), neck[1] - neck_len * math.cos(lean + 0.05))

    def _solve_2bone(base: tuple[float, float], goal: tuple[float, float], a: float, b: float, bend_sign: float):
        dx, dy = goal[0] - base[0], goal[1] - base[1]
        r = max(1e-5, math.hypot(dx, dy))
        ux, uy = dx / r, dy / r
        d = max(abs(a - b) + 1e-4, min(a + b - 1e-4, r))
        x = (d * d + a * a - b * b) / (2.0 * d)
        h = bend_sign * math.sqrt(max(0.0, a * a - x * x))
        mid = (base[0] + x * ux - h * uy, base[1] + x * uy + h * ux)
        tip = (base[0] + d * ux, base[1] + d * uy)
        return mid, tip

    def _foot_goal(p: float, cycle_index: int, stride: float) -> tuple[float, float]:
        # World-pinned stance during p in [0, 0.5], smooth swing arc during (0.5, 1.0).
        base_step_x = 80.0 + cycle_index * stride
        if p <= 0.5:
            return (base_step_x, ground_y)
        u = (p - 0.5) / 0.5
        s = u * u * (3.0 - 2.0 * u)
        lift = 18.0 * math.sin(math.pi * u)
        return (base_step_x + stride * s, ground_y - lift)

    # Left leg phase = phase, Right leg phase = phase + 0.5
    stride = 48.0
    total_u = root_x - 80.0
    cyc_l = math.floor(total_u / stride)
    p_l = (total_u / stride) - cyc_l
    l_goal = _foot_goal(p_l, cyc_l, stride)

    shifted_u = total_u + 0.5 * stride
    cyc_r = math.floor(shifted_u / stride)
    p_r = (shifted_u / stride) - cyc_r
    r_goal = _foot_goal(p_r, cyc_r, stride)
    # Shift right leg anchor half-stride back so feet alternate symmetrically around root_x.
    r_goal = (r_goal[0] - 0.5 * stride, r_goal[1])

    l_hip = (root[0] - 2.0, root[1])
    r_hip = (root[0] + 2.0, root[1])
    l_knee, l_ankle = _solve_2bone(l_hip, l_goal, thigh_len, shin_len, -1.0)
    r_knee, r_ankle = _solve_2bone(r_hip, r_goal, thigh_len, shin_len, -1.0)

    # Counter-swinging arms
    arm_swing = 0.45 * math.cos(2.0 * math.pi * p_l)
    ls = (neck[0] - 3.0, neck[1] + 2.0)
    rs = (neck[0] + 3.0, neck[1] + 2.0)
    le = (ls[0] + upper_arm * math.sin(arm_swing), ls[1] + upper_arm * math.cos(arm_swing))
    lw = (le[0] + forearm * math.sin(arm_swing + 0.35), le[1] + forearm * math.cos(arm_swing + 0.35))
    re = (rs[0] + upper_arm * math.sin(-arm_swing), rs[1] + upper_arm * math.cos(-arm_swing))
    rw = (re[0] + forearm * math.sin(-arm_swing + 0.35), rw_y := re[1] + forearm * math.cos(-arm_swing + 0.35))
    _ = rw_y

    return {
        "root": (root[0], root[1], conf),
        "neck": (neck[0], neck[1], conf),
        "head": (head[0], head[1], conf),
        "leftEar": (head[0] - 7.0, head[1] + 1.0, conf),
        "rightEar": (head[0] - 5.0, head[1] + 1.0, conf),
        "leftShoulder": (ls[0], ls[1], conf),
        "rightShoulder": (rs[0], rs[1], conf),
        "leftElbow": (le[0], le[1], conf),
        "rightElbow": (re[0], re[1], conf),
        "leftWrist": (lw[0], lw[1], conf),
        "rightWrist": (rw[0], rw[1], conf),
        "leftHip": (l_hip[0], l_hip[1], conf),
        "rightHip": (r_hip[0], r_hip[1], conf),
        "leftKnee": (l_knee[0], l_knee[1], conf),
        "rightKnee": (r_knee[0], r_knee[1], conf),
        "leftAnkle": (l_ankle[0], l_ankle[1], conf),
        "rightAnkle": (r_ankle[0], r_ankle[1], conf),
        "leftHeel": (l_ankle[0] - 4.0, l_ankle[1], conf),
        "rightHeel": (r_ankle[0] - 4.0, r_ankle[1], conf),
        "leftToe": (l_ankle[0] + 10.0, l_ankle[1], conf),
        "rightToe": (r_ankle[0] + 10.0, r_ankle[1], conf),
    }


class PoseCaptureTests(unittest.TestCase):
    def test_synthetic_walk_cycle_contacts_kinematics_and_period(self):
        fps = 12
        # 3 full gait cycles at 12 frames/cycle (period = 1.0s, stride = 48 px)
        frames_raw = []
        for i in range(36):
            root_x = 80.0 + (i / 12.0) * 48.0
            phase = (i % 12) / 12.0
            frames_raw.append(_make_synthetic_walk_frame(phase, root_x))

        doc = pc.process_raw_poses(frames_raw, fps=fps, width=320, height=260, spec={"smooth": "one_euro"})
        self.assertEqual(doc["format"], "playx/pose/1")
        self.assertEqual(doc["gait"]["coverage"]["validFrames"], 36)
        self.assertEqual(doc["gait"]["coverage"]["frameCoverage"], 1.0)
        self.assertEqual(doc["gait"]["missingSpans"]["frames"], [])

        # Half-period mirror guard must identify the full 2-step stride (1.0s), NOT 0.5s single step!
        self.assertTrue(doc["gait"]["periodic"])
        self.assertEqual(doc["gait"]["verdict"], "full-stride")
        self.assertAlmostEqual(doc["gait"]["periodSeconds"], 1.0, delta=0.1)

        # Foot contacts must detect distinct stance intervals for both left and right feet.
        l_contacts = [f["contacts"]["leftFoot"] for f in doc["frames"]]
        r_contacts = [f["contacts"]["rightFoot"] for f in doc["frames"]]
        self.assertGreater(sum(l_contacts), 8)
        self.assertGreater(sum(r_contacts), 8)
        self.assertLess(sum(l_contacts), 28)
        self.assertLess(sum(r_contacts), 28)
        self.assertGreaterEqual(len(doc["gait"]["contactIntervals"]["leftFoot"]), 2)
        self.assertGreaterEqual(len(doc["gait"]["contactIntervals"]["rightFoot"]), 2)

        # Kinematics: facing right (> 0.5) and positive forward torso lean.
        mid_kin = doc["frames"][12]["kinematics"]
        self.assertGreater(mid_kin["facing"], 0.5)
        self.assertAlmostEqual(mid_kin["torsoLean"], 0.14, delta=0.04)
        self.assertGreater(mid_kin["rootVelocity"][0], 0.1)

    def test_short_gap_preserves_bone_length_and_long_gap_stays_null(self):
        fps = 12
        w, h = 240, 240
        raw = []
        forearm_len = 30.0
        for i in range(18):
            f = _make_synthetic_walk_frame(0.1, 100.0)
            # Swing leftWrist across a wide 150-degree arc around a fixed leftElbow
            ex, ey, _ = f["leftElbow"]
            angle = -0.4 + (i / 17.0) * 2.5
            f["leftWrist"] = (ex + forearm_len * math.cos(angle), ey + forearm_len * math.sin(angle), 0.95)
            raw.append(f)

        # 2-frame short gap (<= 3) on leftWrist at frames 4, 5: should be polar-interpolated preserving length!
        raw[4]["leftWrist"] = (0.0, 0.0, 0.05)
        raw[5]["leftWrist"] = None

        # 5-frame long gap (> 3) on rightWrist at frames 7..11: MUST remain None!
        for k in range(7, 12):
            raw[k]["rightWrist"] = None

        # 4-frame full-skeleton dropout (> 3) at frames 13..16: MUST remain invalid!
        for k in range(13, 17):
            raw[k] = {}

        doc = pc.process_raw_poses(raw, fps=fps, width=w, height=h, spec={"smooth": "none", "maxGap": 3})

        # Verify frames 4 & 5 leftWrist were interpolated WITHOUT chord shrinkage:
        for k in (4, 5):
            le = doc["frames"][k]["joints2d"]["leftElbow"]
            lw = doc["frames"][k]["joints2d"]["leftWrist"]
            self.assertIsNotNone(lw)
            dist = math.hypot((lw[0] - le[0]) * w, (lw[1] - le[1]) * h)
            self.assertAlmostEqual(dist, forearm_len, delta=0.25)

        # Verify frames 7..11 rightWrist stayed None:
        for k in range(7, 12):
            self.assertIsNone(doc["frames"][k]["joints2d"]["rightWrist"])

        # Verify frames 13..16 full-pose gap stayed invalid and reported in missingSpans:
        for k in range(13, 17):
            self.assertFalse(doc["frames"][k]["valid"])
            self.assertIsNone(doc["frames"][k]["joints2d"]["root"])
        self.assertIn([13, 17], doc["gait"]["missingSpans"]["frames"])
        self.assertLess(doc["gait"]["coverage"]["frameCoverage"], 1.0)

    def test_smoothing_and_airborne_jump_detection(self):
        rng = np.random.default_rng(42)
        fps = 12
        clean = []
        noisy = []
        for i in range(20):
            # Airborne jump arc during frames 6..13
            air_lift = 75.0 * math.sin(math.pi * (i - 5) / 9.0) if 6 <= i <= 13 else 0.0
            base = _make_synthetic_walk_frame((i % 10) / 10.0, 120.0, ground_y=220.0 - air_lift)
            clean.append(base)
            nf = {}
            for name, (x, y, c) in base.items():
                nf[name] = (x + float(rng.normal(0, 2.2)), y + float(rng.normal(0, 2.2)), c)
            noisy.append(nf)

        raw_doc = pc.process_raw_poses(noisy, fps=fps, width=260, height=260, spec={"smooth": "none"})
        smooth_doc = pc.process_raw_poses(noisy, fps=fps, width=260, height=260, spec={"smooth": "one_euro"})

        def _err(doc):
            errs = []
            for i, f in enumerate(doc["frames"]):
                gx, gy, _ = clean[i]["head"]
                px, py, _ = f["joints2d"]["head"]
                errs.append(math.hypot(px * 260 - gx, py * 260 - gy))
            return float(np.mean(errs))

        self.assertLess(_err(smooth_doc), _err(raw_doc))

        # Mid-jump apex frames (8..11) must have both feet airborne (False, False).
        for k in (8, 9, 10, 11):
            self.assertFalse(smooth_doc["frames"][k]["contacts"]["leftFoot"])
            self.assertFalse(smooth_doc["frames"][k]["contacts"]["rightFoot"])
        self.assertTrue(len(smooth_doc["gait"]["airborneSpans"]) >= 1)

    def test_overlay_rendering_and_validation_guards(self):
        raw = [_make_synthetic_walk_frame(i / 8.0, 90.0 + i * 4.0) for i in range(8)]
        doc = pc.process_raw_poses(raw, fps=10, width=200, height=240)
        blank_frames = np.full((8, 240, 200, 4), 48, dtype=np.uint8)
        sheet = pc.render_overlay_sheet(blank_frames, doc, columns=4, tile_max=120)
        self.assertEqual(sheet.ndim, 3)
        self.assertEqual(sheet.shape[2], 3)
        self.assertEqual(sheet.dtype, np.uint8)

        bad = dict(doc, format="wrong/1")
        with self.assertRaises(ValueError):
            pc.validate_pose_data(bad)

    @unittest.skipUnless(
        importlib.util.find_spec("onnxruntime") is not None
        and (REPO / ".cache/pose-models/rtmpose_m_halpe26.onnx").is_file()
        and (REPO / "out/Emberline.mp4").is_file(),
        "onnxruntime, local cached RTMPose ONNX, or Emberline.mp4 not present",
    )
    def test_real_rtmpose_capture_slice(self):
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "ember-slice"
            job = Path(tmp) / "job.json"
            job.write_text(
                '{"source": "'
                + str((REPO / "out/Emberline.mp4").as_posix())
                + '", "crop": [80, 90, 320, 410], "start": 3.6, "count": 10, "fps": 10, "backend": "rtmpose"}'
            )
            report = pc.run(job, out_dir)
            self.assertEqual(report["coverage"]["validFrames"], 10)
            self.assertTrue((out_dir / "pose.json").is_file())
            self.assertTrue((out_dir / "overlay.png").is_file())

    @unittest.skipUnless(
        (REPO / ".cache/pose-models/pose_landmarker_full.task").is_file()
        and (REPO / "out/replay/resonance.mp4").is_file(),
        "Local MediaPipe model or resonance.mp4 not present",
    )
    def test_real_mediapipe_3d_bridge_slice(self):
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "banjo-3d"
            job = Path(tmp) / "job.json"
            job.write_text(
                '{"source": "'
                + str((REPO / "out/replay/resonance.mp4").as_posix())
                + '", "crop": [278, 140, 145, 250], "start": 0, "count": 6, "fps": 10, "backend": "auto"}'
            )
            report = pc.run(job, out_dir)
            self.assertEqual(report["coverage"]["validFrames"], 6)
            self.assertTrue(report["hasWorld3d"])


if __name__ == "__main__":
    unittest.main()
