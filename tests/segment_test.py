"""Offline unit tests for segment_subject.py (zero network or external models required,
plus conditional smoke test when .cache/seg-models/ is present locally).
"""

from __future__ import annotations

from pathlib import Path
import sys
import tempfile
import unittest

import cv2 as cv
import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "skills" / "playx-anything" / "scripts"))
import segment_subject as seg  # noqa: E402


def _make_complex_scene_clip(n_frames: int = 8, h: int = 160, w: int = 240):
    """Build a textured night-city synthetic clip with a jumping actor, held prop, and sparks."""
    yy = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    xx = np.linspace(0, 1, w, dtype=np.float32)[None, :]

    # Textured multi-tone background (buildings, glowing windows, river reflections).
    base_bg = np.zeros((h, w, 3), dtype=np.uint8)
    base_bg[..., 0] = np.clip(22 + 45 * np.sin(xx * 19.0) + 30 * yy, 0, 255).astype(np.uint8)
    base_bg[..., 1] = np.clip(28 + 35 * np.cos(yy * 15.0) + 20 * xx, 0, 255).astype(np.uint8)
    base_bg[..., 2] = np.clip(58 + 50 * (1.0 - yy), 0, 255).astype(np.uint8)
    # Glowing building windows in the background.
    for wy in range(25, 125, 22):
        for wx in range(15, 225, 28):
            base_bg[wy : wy + 8, wx : wx + 10] = [235, 155, 48]

    frames = []
    gt_masks = []
    centers = []
    for t in range(n_frames):
        frame = base_bg.copy()
        # Background flickering spark far from actor (top-right).
        if t % 2 == 1:
            cv.circle(frame, (212, 24), 5, (255, 220, 90), -1)

        u = t / max(1, n_frames - 1)
        cx = int(round(56 + 112 * u))
        # Parabolic jump arc: starts on roof y=118, leaps up to y=68, lands at y=118.
        cy = int(round(118 - 180 * u * (1.0 - u)))
        centers.append((cx, cy))

        mask = np.zeros((h, w), dtype=np.float32)
        # Body + head silhouette.
        cv.rectangle(mask, (cx - 12, cy - 26), (cx + 12, cy + 14), 1.0, -1)
        cv.circle(mask, (cx, cy - 34), 10, 1.0, -1)
        # Detached held prop (floating lantern/drumstick 6px to the right of hand).
        cv.circle(mask, (cx + 21, cy - 12), 5, 1.0, -1)
        mask = cv.GaussianBlur(mask, (3, 3), 0.65)

        actor_col = np.zeros((h, w, 3), dtype=np.float32)
        actor_col[:, :] = [215, 52, 64]
        actor_col[max(0, cy - 46) : max(0, cy - 24), :] = [18, 22, 165]
        # Prop color (bright teal jade).
        cv.circle(actor_col, (cx + 21, cy - 12), 6, (40, 235, 200), -1)

        comp = actor_col * mask[..., None] + frame.astype(np.float32) * (1.0 - mask[..., None])
        rgba = np.dstack([np.clip(np.rint(comp), 0, 255).astype(np.uint8), np.full((h, w), 255, np.uint8)])
        frames.append(rgba)
        gt_masks.append(mask)

    return np.stack(frames, axis=0), np.stack(gt_masks, axis=0), centers


class SegmentSubjectTests(unittest.TestCase):
    def test_complex_bg_moving_actor_prop_and_jump_registration(self):
        raw, gt_masks, centers = _make_complex_scene_clip(n_frames=7)

        # Offline synthetic neural predictor: responds to actor crimson/jade + distant yellow spark!
        def synthetic_model(rgb: np.ndarray) -> np.ndarray:
            r, g, b = rgb[..., 0].astype(np.float32), rgb[..., 1].astype(np.float32), rgb[..., 2].astype(np.float32)
            crimson = np.clip((r - g - 80.0) / 70.0, 0.0, 1.0) * np.clip((r - b - 70.0) / 70.0, 0.0, 1.0)
            jade = np.clip((g - r - 90.0) / 70.0, 0.0, 1.0)
            dark_head = ((r < 35) & (g < 40) & (b > 135)).astype(np.float32)
            # Deliberate false-positive response on bright yellow background sparks (255, 220, 90)
            spark_fp = ((r > 245) & (g > 205) & (b < 110)).astype(np.float32) * 0.92
            return np.clip(np.maximum.reduce([crimson, jade, dark_head, spark_fp]), 0.0, 1.0)

        clean, report = seg.segment_frames(
            raw,
            {
                "models": [synthetic_model],
                "detector": "none",
                "roi": [centers[0][0] - 24, centers[0][1] - 48, 56, 68],
                "trackRoi": True,
                "pad": 1.9,
            },
            fps=12,
        )
        self.assertEqual(clean.shape, raw.shape)
        self.assertEqual(report["reviewFrames"], [])

        # 1. Distant top-right spark at (212, 24) must be completely rejected (alpha == 0).
        self.assertEqual(int(clean[:, 16:32, 204:220, 3].max()), 0)

        # 2. Held prop at (cx + 21, cy - 12) must be retained across the jump!
        for t, (cx, cy) in enumerate(centers):
            self.assertGreater(int(clean[t, cy - 12, cx + 21, 3]), 180, f"Lost held prop on frame {t}")
            self.assertGreater(int(clean[t, cy - 10, cx, 3]), 200, f"Lost actor torso on frame {t}")

        # 3. Registration by construction preserves jump elevation (apex frame 3 higher than frame 0).
        anchors = report["registration"]["anchors"]
        self.assertLess(anchors[3][1], anchors[0][1] - 30.0)
        self.assertAlmostEqual(anchors[0][1], anchors[-1][1], delta=4.0)

        # 4. Root-locked mode pins feet and horizontal stance across all frames.
        locked, rep_locked = seg.segment_frames(
            raw,
            {
                "models": [synthetic_model],
                "detector": "none",
                "roi": [centers[0][0] - 24, centers[0][1] - 48, 56, 68],
                "lock": ["feet", "x"],
            },
            fps=12,
        )
        locked_anchors = rep_locked["registration"]["anchors"]
        ys = [a[1] for a in locked_anchors]
        xs = [a[0] for a in locked_anchors]
        self.assertLessEqual(max(ys) - min(ys), 2.0)
        self.assertLessEqual(max(xs) - min(xs), 3.0)
        self.assertTrue(np.all(locked[locked[..., 3] == 0, :3] == 0))

    def test_tier_c_and_grabcut_offline_without_any_models(self):
        raw, _, centers = _make_complex_scene_clip(n_frames=5)
        clean, report = seg.segment_frames(
            raw,
            {
                "mode": "grabcut",
                "detector": "none",
                "seed": [centers[0][0] / 239.0, centers[0][1] / 159.0],
            },
            fps=10,
        )
        self.assertEqual(report["mode"], "grabcut")
        self.assertIn("C:", report["tier"])
        self.assertEqual(clean.shape, raw.shape)
        for t, (cx, cy) in enumerate(centers):
            self.assertGreater(int(clean[t, cy - 8, cx, 3]), 128)
        self.assertEqual(int(clean[0, 2, 2, 3]), 0)

    def test_component_filter_keeps_prop_rejects_sparks_and_sibling_intruder(self):
        prob = np.zeros((140, 180), dtype=np.float32)
        # Primary actor inside target box [30, 30, 50, 80].
        prob[35:105, 38:72] = 0.96
        # Detached held drumstick 7px away from actor hand.
        prob[52:60, 79:91] = 0.91
        # Distant background glowing window (far outside prop radius).
        prob[10:22, 130:148] = 0.89
        # Neighboring musician intruding from right crop boundary x=145..180.
        prob[32:112, 145:180] = 0.98

        refined, info = seg.filter_subject_components(
            prob,
            target_box_in_crop=[30, 30, 50, 80],
            competing_boxes_in_crop=[[140, 28, 55, 88]],
        )
        self.assertEqual(info["propComponents"], 1)
        self.assertGreater(float(refined[60, 55]), 0.9)  # primary actor kept
        self.assertGreater(float(refined[56, 85]), 0.8)  # held drumstick kept
        self.assertEqual(float(refined[16, 138]), 0.0)   # distant window rejected
        self.assertEqual(float(refined[70, 165]), 0.0)   # neighboring musician rejected

    def test_edge_unmixing_and_alpha_hygiene(self):
        h, w = 80, 80
        true_fg = np.array([24.0, 42.0, 118.0], dtype=np.float32)  # deep navy coat
        neon_bg = np.array([250.0, 110.0, 20.0], dtype=np.float32)  # glowing orange night light

        alpha = np.zeros((h, w), dtype=np.float32)
        cv.circle(alpha, (40, 40), 20, 1.0, -1)
        alpha = cv.GaussianBlur(alpha, (7, 7), 1.6)
        # Inject invisible alpha<=4 halo and a detached low-alpha speck.
        alpha[5:12, 5:12] = 3.0 / 255.0
        alpha[8:11, 65:68] = 20.0 / 255.0

        mixed = np.clip(
            np.rint(true_fg * alpha[..., None] + neon_bg * (1.0 - alpha[..., None])),
            0,
            255,
        ).astype(np.uint8)

        clean_rgba, info = seg.decontaminate_rgba(mixed, alpha)
        self.assertGreater(info["decontaminatedEdgePx"], 50)
        self.assertGreater(info["floorPx"], 20)
        self.assertGreaterEqual(info["detachedComponents"], 1)

        # Hygiene invariants: alpha<=4 cleared, detached low-alpha island cleared, RGB==0 at alpha==0.
        self.assertEqual(int(clean_rgba[7, 7, 3]), 0)
        self.assertEqual(int(clean_rgba[9, 66, 3]), 0)
        self.assertTrue(np.all(clean_rgba[clean_rgba[..., 3] == 0, :3] == 0))

        # Edge band color accuracy: unmixed edge pixels must be much closer to true_fg than contaminated input.
        ring = (clean_rgba[..., 3] >= 60) & (clean_rgba[..., 3] <= 210)
        self.assertTrue(np.any(ring))
        raw_err = float(np.linalg.norm(mixed[ring].astype(np.float32) - true_fg, axis=1).mean())
        clean_err = float(np.linalg.norm(clean_rgba[ring, :3].astype(np.float32) - true_fg, axis=1).mean())
        self.assertLess(clean_err, raw_err * 0.35, f"Expected >=3x fringe reduction: {clean_err} vs {raw_err}")

    def test_temporal_hysteresis_damps_flicker_without_smearing_fast_limbs(self):
        h, w = 64, 96
        raw_frames = []
        noisy_alphas = []
        for t in range(6):
            rgb = np.full((h, w, 3), 40, dtype=np.uint8)
            a = np.zeros((h, w), dtype=np.float32)
            # Stationary body with noisy ambiguous border flickering between 0.39 and 0.61.
            a[20:52, 20:44] = 1.0
            a[20:52, 44:46] = 0.61 if (t % 2 == 0) else 0.39
            # 1-frame background ghost flash on frame 2 where RGB did not move.
            if t == 2:
                a[6:14, 70:82] = 0.55
            # Fast moving arm sweeping horizontally with real RGB change!
            arm_x = 46 + t * 7
            a[28:34, arm_x : arm_x + 7] = 1.0
            rgb[28:34, arm_x : arm_x + 7] = [230, 80, 50]
            raw_frames.append(rgb)
            noisy_alphas.append(a)

        stabilized = seg.temporal_alpha_hysteresis(noisy_alphas, raw_frames=raw_frames)

        def pack_rgba(planes):
            return [
                np.dstack([r, np.rint(p * 255.0).astype(np.uint8)])
                for r, p in zip(raw_frames, planes)
            ]

        flips_before = seg.flip_rate(pack_rgba(noisy_alphas), raw_frames=raw_frames, delta=0.20)
        flips_after = seg.flip_rate(pack_rgba(stabilized), raw_frames=raw_frames, delta=0.20)
        self.assertLess(flips_after, flips_before * 0.25)
        # 1-frame static background flash on frame 2 is suppressed.
        self.assertEqual(float(stabilized[2][10, 75]), 0.0)
        # Fast moving arm stays solid at every frame without lag or smearing.
        for t in range(6):
            arm_x = 46 + t * 7
            self.assertGreaterEqual(float(stabilized[t][31, arm_x + 3]), 0.98)

    def test_forge_soft_chroma_key_off_magenta_and_pocket_removal(self):
        # Off-magenta painted key backdrop (220, 24, 186) with an enclosed hole inside character loop.
        img = np.full((96, 96, 4), [220, 24, 186, 255], dtype=np.uint8)
        img[24:76, 28:68] = [48, 130, 210, 255]
        # Enclosed key pocket (8x8 = 64 px >= 16 px) inside the character silhouette!
        img[42:50, 44:52] = [220, 24, 186, 255]

        clean, rep = seg.segment_frames(img[None], {"mode": "auto"}, fps=12)
        self.assertEqual(rep["mode"], "chroma")
        self.assertTrue(rep["keyGround"]["isFlatKeyGround"])
        self.assertEqual(int(clean[0, 2, 2, 3]), 0)
        self.assertEqual(int(clean[0, 46, 48, 3]), 0, "Enclosed key pocket must be cleared")
        self.assertEqual(int(clean[0, 30, 34, 3]), 255, "Subject body must stay opaque")

    def test_ensemble_fallback_and_missed_detection_jump_bridging(self):
        # 1. Model fallback when primary model has low confidence (< 0.80).
        weak = lambda rgb: np.full(rgb.shape[:2], 0.14, dtype=np.float32)

        def strong(rgb: np.ndarray) -> np.ndarray:
            m = np.zeros(rgb.shape[:2], dtype=np.float32)
            m[16:48, 16:48] = 0.99
            return m

        ens = seg.MatteEnsemble([weak, strong], strategy="fallback", min_confidence=0.80)
        prob, info = ens.predict(np.zeros((64, 64, 3), dtype=np.uint8))
        self.assertTrue(info["fallbackUsed"])
        self.assertGreater(info["confidence"], 0.90)
        self.assertGreater(float(prob[32, 32]), 0.95)

        # 2. Multi-frame YOLOX tracklet linker bridging a 4-frame mid-jump detection gap.
        dets = [
            [{"box": [100, 200, 40, 70], "score": 0.85, "classId": 0}],
            [{"box": [115, 165, 40, 70], "score": 0.72, "classId": 0}],
            [],  # airborne frame 2 missed
            [],  # airborne frame 3 missed
            [],  # airborne frame 4 missed
            [],  # airborne frame 5 missed
            [{"box": [190, 170, 40, 70], "score": 0.78, "classId": 0}],
            [{"box": [205, 200, 40, 70], "score": 0.88, "classId": 0}],
        ]
        tracks = seg._link_detector_tracklets(dets, (400, 300), max_gap=10)
        self.assertEqual(len(tracks), 1, "Pre-jump and landing detections must link into 1 tracklet")
        boxes, flags = seg._interpolate_track_boxes(tracks[0], 8, (400, 300))
        self.assertEqual(sum(flags), 4)
        # Ballistic vertical arc puts apex (frames 3-4) higher (smaller y) than takeoff/landing!
        self.assertLess(boxes[3][1], 165.0)
        self.assertTrue(125.0 < boxes[3][0] < 180.0)

    def test_security_and_input_validation(self):
        with self.assertRaises(ValueError):
            seg.validate_onnx_path("https://example.com/model.onnx")
        with tempfile.TemporaryDirectory() as tmp:
            bad_ext = Path(tmp) / "weights.pkl"
            bad_ext.write_bytes(b"x" * 128)
            with self.assertRaises(ValueError):
                seg.validate_onnx_path(bad_ext)

            html_fake = Path(tmp) / "fake.onnx"
            html_fake.write_bytes(b"<!DOCTYPE html><html>Error 404" + b" " * 80)
            with self.assertRaises(ValueError):
                seg.validate_onnx_path(html_fake)

        frame = np.zeros((1, 32, 32, 4), dtype=np.uint8)
        with self.assertRaises(ValueError):
            seg.segment_frames(frame, {"unknownField": 123})
        with self.assertRaises(ValueError):
            seg.segment_frames(frame, {"roi": [0, 0, 64, 64]})
        with self.assertRaises(ValueError):
            seg.segment_frames(frame, {"seed": [1.5, 0.5]})

    @unittest.skipUnless(
        (seg.DEFAULT_MODELS_DIR / "isnet-general-use.onnx").is_file()
        and (seg.DEFAULT_MODELS_DIR / "yolox_s.onnx").is_file(),
        "Cached ONNX models not present in .cache/seg-models/",
    )
    def test_cached_onnx_models_smoke(self):
        discovered = seg.discover_default_models()
        self.assertIsNotNone(discovered["detector"])
        self.assertGreaterEqual(len(discovered["models"]), 2)

        det = seg.YoloxDetector(discovered["detector"])
        self.assertEqual(det.input_size, (640, 640))

        ens = seg.MatteEnsemble(discovered["models"][:2], strategy="auto")
        sample = np.full((128, 128, 3), 235, dtype=np.uint8)
        cv.circle(sample, (64, 52), 18, (40, 35, 32), -1)
        cv.rectangle(sample, (46, 70), (82, 116), (35, 65, 140), -1)
        prob, info = ens.predict(sample)
        self.assertEqual(prob.shape, (128, 128))
        self.assertTrue(0.0 <= float(prob.min()) <= float(prob.max()) <= 1.0)
        self.assertIn("confidence", info)


if __name__ == "__main__":
    unittest.main()
