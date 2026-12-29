"""Offline unit and integration tests for neural_between.py and generative_between.py."""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "skills/playx-anything/scripts"))

import generative_between as gb
import motion as m
import neural_between as nb

MODEL_PATH = ROOT / ".cache/flow-models/rife_v425lite.onnx"


def make_character(
    dx: int = 0,
    dy: int = 0,
    *,
    arm_up: bool = False,
    body_rgb: tuple[int, int, int] = (230, 68, 42),
    boot_rgb: tuple[int, int, int] = (34, 42, 68),
    canvas: tuple[int, int] = (128, 128),
) -> np.ndarray:
    """Synthetic character sprite with torso, head, planted boots, and movable arm/prop."""
    h, w = canvas
    im = np.zeros((h, w, 4), np.uint8)
    # Boots on ground y = 112..120
    im[110 + dy : 120 + dy, 42 + dx : 56 + dx] = [*boot_rgb, 255]
    im[110 + dy : 120 + dy, 68 + dx : 82 + dx] = [*boot_rgb, 255]
    # Legs & torso
    im[82 + dy : 110 + dy, 45 + dx : 79 + dx] = [48, 64, 112, 255]
    im[48 + dy : 84 + dy, 44 + dx : 80 + dx] = [*body_rgb, 255]
    # Head
    cv.circle(im, (62 + dx, 34 + dy), 13, (242, 196, 152, 255), -1)
    # Arm + stick prop
    if not arm_up:
        im[56 + dy : 66 + dy, 78 + dx : 98 + dx] = [*body_rgb, 255]
        im[50 + dy : 58 + dy, 94 + dx : 112 + dx] = [220, 180, 90, 255]
    else:
        im[22 + dy : 52 + dy, 76 + dx : 86 + dx] = [*body_rgb, 255]
        im[6 + dy : 24 + dy, 78 + dx : 85 + dx] = [220, 180, 90, 255]
    return im


class NeuralBetweenTests(unittest.TestCase):
    def test_validation_and_evaluate_pair_failure_modes(self):
        a = make_character(0)
        b = make_character(6)
        good_mid = make_character(3)

        res_ok = nb.evaluate_pair(a, b, good_mid)
        self.assertTrue(res_ok["passed"], res_ok)
        self.assertEqual(res_ok["status"], "interpolated")
        self.assertEqual(res_ok["reasons"], [])

        # 1. Ghost fringe: 50/50 semi-transparent cross-fade of two distant poses
        far_b = make_character(34, arm_up=True)
        ghost_mid = np.rint(0.5 * a.astype(np.float32) + 0.5 * far_b.astype(np.float32)).astype(
            np.uint8
        )
        res_ghost = nb.evaluate_pair(a, far_b, ghost_mid)
        self.assertFalse(res_ghost["passed"])
        self.assertEqual(res_ghost["status"], "review-hold")
        self.assertIn("ghost-fringe", res_ghost["reasons"])

        # 2. Mass collapse
        collapsed = good_mid.copy()
        collapsed[45:115, :] = 0
        res_mass = nb.evaluate_pair(a, b, collapsed)
        self.assertFalse(res_mass["passed"])
        self.assertIn("mass-collapse", res_mass["reasons"])

        # 3. Detached island fragmentation
        fragmented = good_mid.copy()
        fragmented[8:16, 8:16] = [250, 220, 40, 255]
        res_frag = nb.evaluate_pair(a, b, fragmented)
        self.assertFalse(res_frag["passed"])
        self.assertIn("fragmentation", res_frag["reasons"])
        self.assertGreaterEqual(res_frag["extraIslands"], 1)

        # 4. Mushy blur wipeout
        mushy = m.straight(cv.GaussianBlur(m.premul(good_mid), (21, 21), 7.0))
        res_blur = nb.evaluate_pair(a, far_b, mushy)
        self.assertFalse(res_blur["passed"])
        self.assertIn("blur-wipeout", res_blur["reasons"])

        # 5. Cycle / reversal asymmetry
        res_asym = nb.evaluate_pair(a, far_b, good_mid, reverse_midpoint=far_b)
        self.assertFalse(res_asym["passed"])
        self.assertIn("cycle-inconsistency", res_asym["reasons"])

        # Input validation guards
        with self.assertRaises(ValueError):
            nb.evaluate_pair(a[:, :, :3], b, good_mid)
        with self.assertRaises(ValueError):
            nb.evaluate_pair(np.zeros((1025, 32, 4), np.uint8), np.zeros((1025, 32, 4), np.uint8), np.zeros((1025, 32, 4), np.uint8))
        with self.assertRaises(ValueError):
            nb.make_interpolator({})

    @unittest.skipUnless(MODEL_PATH.is_file(), "Cached RIFE ONNX model not present")
    def test_rife_onnx_interpolator_and_gate(self):
        interp = nb.make_interpolator({"model": str(MODEL_PATH)})
        a = make_character(0)
        b = make_character(6)

        # Exact endpoint identity at t=0 and t=1
        self.assertTrue(np.array_equal(interp.interpolate(a, b, 0), a))
        self.assertTrue(np.array_equal(interp.interpolate(a, b, 1), b))
        with self.assertRaises(ValueError):
            interp.interpolate(a, b, -0.1)
        with self.assertRaises(ValueError):
            interp.interpolate(a, b, True)
        with self.assertRaises(ValueError):
            interp.checked_interpolate(a, b, 7)

        # Smooth shift passes QA gate and advances x centroid monotonically
        fills, metrics = interp.checked_interpolate(a, b, factor=3)
        self.assertEqual(metrics["status"], "interpolated", metrics)
        self.assertEqual(len(fills), 2)
        seq = [a, *fills, b]
        xs = [float(np.nonzero(im[:, :, 3] >= 128)[1].mean()) for im in seq]
        self.assertTrue(all(x0 < x1 for x0, x1 in zip(xs, xs[1:])), xs)
        for frm in fills:
            self.assertTrue(np.all(frm[frm[:, :, 3] == 0] == 0))

        # Pure white and pure black foreground sprites preserve alpha cleanly via dual-backing
        for color in ([255, 255, 255, 255], [0, 0, 0, 255]):
            s0 = np.zeros((64, 96, 4), np.uint8)
            s1 = np.zeros((64, 96, 4), np.uint8)
            s0[16:48, 16:44] = color
            s1[16:48, 22:50] = color
            sub_fills, sub_m = interp.checked_interpolate(s0, s1, factor=2)
            self.assertEqual(sub_m["status"], "interpolated", sub_m)
            self.assertEqual(len(sub_fills), 1)

        # Discontinuous topological jump triggers review-hold
        jump_a = make_character(-22, dy=0, arm_up=False)
        jump_b = make_character(26, dy=-12, arm_up=True)
        bad_fills, bad_m = interp.checked_interpolate(jump_a, jump_b, factor=3)
        self.assertEqual(bad_fills, [])
        self.assertEqual(bad_m["status"], "review-hold")
        self.assertTrue(len(bad_m["reasons"]) >= 1)

        # bake_neural preserves exact tick sum and respects holds
        baked, checks = nb.bake_neural(
            [(a, 7), (b, 5), (jump_b, 9)],
            interp,
            {"factor": 3, "hold": [2], "loop": True},
        )
        self.assertEqual(sum(meta["ticks"] for _, meta in baked), 21)
        self.assertEqual(checks[0]["status"], "interpolated")
        self.assertEqual(checks[1]["status"], "review-hold")
        self.assertEqual(checks[2]["status"], "protected")


class GenerativeBetweenTests(unittest.TestCase):
    def test_compose_between_guide_grounded_and_airborne(self):
        # Magenta-heavy character should automatically select green chroma key, not magenta!
        a = make_character(0, body_rgb=(245, 18, 230))
        b = make_character(0, arm_up=True, body_rgb=(245, 18, 230))
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "guide-job"
            bundle = gb.compose_between_guide(
                a,
                b,
                pivot=(0.5, 120 / 128),
                master_rgba=a,
                count=2,
                onion_skin=True,
                beats=["Forearm halfway up", "Stick passing shoulder"],
                identity="Magenta-coat bandleader",
                style="Crisp ink cel",
                action="Baton lift",
                output_dir=out_dir,
            )
            self.assertTrue(bundle["spec"]["bothGrounded"])
            self.assertTrue(bundle["spec"]["plantedFootLock"])
            self.assertEqual(bundle["spec"]["recommendedKey"]["key"], "green")
            self.assertIn("PLANTED-FOOT LOCK", bundle["prompt"])
            self.assertTrue((out_dir / "guide.png").is_file())
            self.assertTrue((out_dir / "before.png").is_file())
            self.assertTrue((out_dir / "after.png").is_file())
            self.assertTrue((out_dir / "master.png").is_file())
            self.assertTrue((out_dir / "prompt.txt").is_file())
            # Refuses overwriting existing folder
            with self.assertRaises(ValueError):
                gb.write_between_guide(bundle, out_dir)

        # Airborne pair emits airborne arc instruction
        air_a = make_character(-10, dy=-18)
        air_b = make_character(12, dy=-30, arm_up=True)
        air_bundle = gb.compose_between_guide(air_a, air_b, pivot=(0.5, 120 / 128))
        self.assertFalse(air_bundle["spec"]["bothGrounded"])
        self.assertIn("AIRBORNE ARC", air_bundle["prompt"])

    def test_extract_cels_rgba_haze_grouping_and_chroma_keys(self):
        # 2x2 sheet in reading order, with alpha<=4 haze, edge speck, and detached hat plume
        sheet = np.zeros((300, 320, 4), np.uint8)
        sheet[10:290, 10:310] = [120, 130, 140, 3]  # invisible alpha<=4 generator haze
        sheet[0:4, 0:5] = [255, 255, 255, 180]  # tiny border noise speck

        colors = [
            (220, 60, 50),
            (60, 150, 230),
            (240, 190, 40),
            (90, 200, 120),
        ]
        positions = [(16, 12), (176, 14), (18, 160), (178, 162)]
        for (ox, oy), col in zip(positions, colors):
            cel = make_character(0, body_rgb=col)
            sheet[oy : oy + 128, ox : ox + 128] = np.where(
                cel[:, :, 3:4] > 0, cel, sheet[oy : oy + 128, ox : ox + 128]
            )
        # Add a nearby detached floating plume 6px above character 0's head
        sheet[18:24, 74:82] = [255, 210, 60, 255]

        cels, info = gb.extract_cels(sheet, expected_count=4)
        self.assertEqual(len(cels), 4)
        self.assertGreater(info["hygiene"]["floorClearedPx"], 1000)
        self.assertEqual(info["mergedDetachedParts"], 1)
        # Verify row-major order by checking dominant torso RGB of each extracted cel
        for idx, expected_rgb in enumerate(colors):
            solid_rgb = cels[idx][cels[idx][:, :, 3] >= 200][:, :3]
            dists = np.linalg.norm(solid_rgb.astype(np.float32) - np.array(expected_rgb), axis=1)
            self.assertLess(float(dists.min()), 5.0)

        # Chroma-keyed sheet with slightly drifted green backdrop + enclosed key gap between boots
        chroma = np.zeros((160, 280, 3), np.uint8)
        chroma[:, :] = (8, 246, 14)
        for ox, arm in ((10, False), (144, True)):
            cel = make_character(0, arm_up=arm, body_rgb=(175, 55, 195))  # purple jacket kept intact!
            mask = cel[:, :, 3:4].astype(np.float32) / 255.0
            sub = chroma[16:144, ox : ox + 128].astype(np.float32)
            chroma[16:144, ox : ox + 128] = np.rint(
                cel[:, :, :3] * mask + sub * (1.0 - mask)
            ).astype(np.uint8)

        keyed_cels, key_report = gb.extract_cels(chroma, expected_count=2, key="auto")
        self.assertEqual(len(keyed_cels), 2)
        self.assertEqual(key_report["keying"]["mode"], "auto_border_ground")
        for kc in keyed_cels:
            self.assertEqual(int(kc[0, 0, 3]), 0)
            self.assertGreater(int((kc[:, :, 3] >= 200).sum()), 800)

    def test_register_inbetweens_scale_foot_lock_and_palette_repair(self):
        before = make_character(0, arm_up=False)
        after = make_character(0, arm_up=True)

        # Simulate an image model returning a 2.5x oversized cel shifted horizontally, with an off-palette neon patch
        raw_mid = make_character(18, arm_up=False)
        raw_mid[38:68, 80:94] = [230, 68, 42, 255]  # intermediate raised forearm
        raw_mid[58:70, 52:66] = [0, 255, 180, 255]  # accidental off-palette cyan drift!
        big_cel = cv.resize(raw_mid, (320, 320), interpolation=cv.INTER_NEAREST)

        reg_no_fix, rep_no_fix = gb.register_inbetweens(
            before, after, [big_cel], anchor="foot", pivot=(0.5, 120 / 128), repair_palette=False
        )
        self.assertEqual(len(reg_no_fix), 1)
        self.assertEqual(reg_no_fix[0].shape, before.shape)
        self.assertEqual(rep_no_fix["cels"][0]["alignmentMode"], "planted-foot")
        # Height normalized to match endpoints (within 2 px)
        ys_reg = np.nonzero(reg_no_fix[0][:, :, 3] >= 127)[0]
        ys_ref = np.nonzero(before[:, :, 3] >= 127)[0]
        self.assertAlmostEqual(int(ys_reg.max()), int(ys_ref.max()), delta=1)
        self.assertGreater(rep_no_fix["cels"][0]["paletteDistance"]["offPaletteFraction"], 0.02)

        # Now enable palette repair and confirm off-palette drift drops sharply
        _, rep_fixed = gb.register_inbetweens(
            before, after, [big_cel], anchor="foot", pivot=(0.5, 120 / 128), repair_palette=True
        )
        self.assertGreater(rep_fixed["cels"][0]["paletteDistance"]["repairedPx"], 10)

    def test_splice_timeline_exact_tick_conservation(self):
        f0 = make_character(0)
        f1 = make_character(4)
        f2 = make_character(8)
        c01 = make_character(2)
        c12_a = make_character(5)
        c12_b = make_character(7)

        poses = [(f0, 7), (f1, 11), (f2, 5)]
        spliced, report = gb.splice_timeline(
            poses,
            {
                0: [c01],
                1: {"cels": [c12_a, c12_b], "weights": [2, 1, 1]},
            },
        )
        self.assertEqual(len(spliced), 6)
        self.assertEqual(sum(t for _, t in spliced), 23)
        self.assertEqual(report["totalTicks"], 23)
        self.assertTrue(all(t >= 1 for _, t in spliced))

        # Dict timeline mode
        dict_poses = [{"id": 0, "ticks": 5}, {"id": 1, "ticks": 9}]
        spliced_dicts, _ = gb.splice_timeline(
            dict_poses, [{"after": 0, "cels": [{"id": "0a"}, {"id": "0b"}]}]
        )
        self.assertEqual(sum(d["ticks"] for d in spliced_dicts), 14)
        self.assertEqual([d["generated"] for d in spliced_dicts], [False, True, True, False])

        # Refuses subdividing a 1-tick exposure into 2 frames
        with self.assertRaises(ValueError):
            gb.splice_timeline([(f0, 1), (f1, 6)], {0: [c01]})

    def test_real_drum_and_jump_cels_end_to_end(self):
        drum_path = ROOT / "out/motion-next/drum.png"
        jump_path = ROOT / "out/motion-next/jump.png"
        if not (drum_path.is_file() and jump_path.is_file()):
            self.skipTest("Real generated cels not present")

        drum_rgba = cv.cvtColor(
            cv.imdecode(np.frombuffer(drum_path.read_bytes(), np.uint8), cv.IMREAD_UNCHANGED),
            cv.COLOR_BGRA2RGBA,
        )
        drum_cels, drum_info = gb.extract_cels(drum_rgba, expected_count=2)
        self.assertEqual(len(drum_cels), 2)
        self.assertGreater(drum_info["hygiene"]["floorClearedPx"], 10000)

        jump_rgba = cv.cvtColor(
            cv.imdecode(np.frombuffer(jump_path.read_bytes(), np.uint8), cv.IMREAD_UNCHANGED),
            cv.COLOR_BGRA2RGBA,
        )
        jump_cels, jump_info = gb.extract_cels(jump_rgba, expected_count=2)
        self.assertEqual(len(jump_cels), 2)
        self.assertGreater(jump_info["hygiene"]["floorClearedPx"], 40000)


if __name__ == "__main__":
    unittest.main()
