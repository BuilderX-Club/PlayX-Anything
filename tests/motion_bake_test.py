"""Optional production worker tests. No network, models or browser needed."""

import sys
import tempfile
import unittest
from pathlib import Path

import cv2 as cv
import numpy as np

sys.path.insert(
    0, str(Path(__file__).resolve().parents[1] / "skills/playx-anything/scripts")
)
import motion as m


def tile(delta=0):
    mat = np.zeros((64, 88, 4), np.uint8)
    mat[16:45, 18 + delta : 54 + delta] = [240, 71, 28, 255]
    mat[24:35, 24 + delta : 35 + delta] = [12, 36, 152, 255]
    return mat


class Motion(unittest.TestCase):
    def test_translation_and_timing(self):
        a, b = tile(), tile(8)
        frames, report = m.bake([(a, 5), (b, 8)], {"factor": 3})
        self.assertEqual(report[0]["status"], "interpolated")
        self.assertEqual(sum(meta["ticks"] for _, meta in frames), 13)
        self.assertTrue(np.array_equal(a, frames[0][0]))
        self.assertTrue(np.array_equal(b, frames[-1][0]))
        xs = [np.where(im[:, :, 3] > 128)[1].mean() for im, _ in frames]
        self.assertTrue(all(a < b for a, b in zip(xs, xs[1:])), xs)
        self.assertAlmostEqual(xs[1], xs[0] + 8 / 3, delta=1)
        with tempfile.TemporaryDirectory() as root:
            self.assertGreater(
                m.write_atlas(Path(root), frames, [0.5, 0.9], False), 100
            )

    def test_confidence_and_holds(self):
        a = tile()
        b = np.zeros_like(a)
        b[1:60, 42:86] = [0, 255, 255, 255]
        frames, r = m.bake([(a, 4), (b, 8)], {"factor": 4, "hold": [1], "loop": True})
        self.assertEqual(len(frames), 2)
        self.assertEqual([s["status"] for s in r], ["review-hold", "protected"])

    def test_small_bad_motion_cannot_hide_in_static_foreground(self):
        a = np.full((100, 140, 4), 255, np.uint8)
        b = a.copy()
        a[11:22, 12:23, :3] = 0
        b[69:80, 100:111, :3] = 0
        frames, checks = m.bake([(a, 6), (b, 6)], {"factor": 3})
        self.assertLess(checks[0]["badFraction"], 0.22)
        self.assertGreater(checks[0]["movingBadFraction"], 0.36)
        self.assertEqual(checks[0]["status"], "review-hold")
        self.assertEqual(len(frames), 2)

    def test_matte(self):
        a = tile()
        a[a[:, :, 3] == 0] = [0, 255, 0, 255]
        n = m.matte(a, {"key": "#00ff00"})
        self.assertEqual(n[0, 0, 3], 0)
        self.assertEqual(n[16, 18, 3], 255)
        self.assertRaises(ValueError, m.matte, a, {})
        self.assertRaises(ValueError, m.rgba_box, np.zeros_like(a))

    def test_track(self):
        paths = m.track(
            np.stack([tile(k) for k in range(5)]),
            12,
            {"track": {"p": [24 / 87, 24 / 63]}},
        )
        self.assertAlmostEqual(paths["tracks"]["p"][-1][1] * 87, 28, delta=0.3)
        self.assertEqual(paths["firstLost"], {})

    def test_global_registration(self):
        raw = np.stack([np.hstack([tile(), tile(8)])])
        frames, pivot = m.exposures(
            raw,
            12,
            {
                "cells": [
                    {"box": [0, 0, 88, 64], "pivot": [0.5, 0.5]},
                    {"box": [88, 0, 88, 64], "pivot": [52 / 88, 0.5]},
                ]
            },
        )
        self.assertTrue(np.array_equal(frames[0][0], frames[1][0]))
        self.assertEqual(pivot[1], 0.5)
        self.assertRaises(
            ValueError, m.exposures, raw, 12, {"cells": [{"box": [0, 0, 8, 8]}, {}]}
        )

    def test_unified_generative_inbetweens_and_auto_between_fallback(self):
        a, b = tile(0), tile(12)
        with tempfile.TemporaryDirectory() as root:
            p = Path(root)
            mid = tile(6)
            ok, enc = cv.imencode(".png", cv.cvtColor(mid, cv.COLOR_RGBA2BGRA))
            self.assertTrue(ok)
            (p / "mid.png").write_bytes(enc.tobytes())
            spliced, pre_meta, rep = m._apply_generative_inbetweens(
                [(a, 10), (b, 8)],
                [0.5, 0.9],
                [{"after": 0, "source": "mid.png", "anchor": "foot"}],
                p,
            )
            self.assertEqual(len(spliced), 3)
            self.assertEqual(sum(t for _, t in spliced), 18)
            self.assertEqual(rep["splicing"]["insertedCels"], 1)
            frames, checks = m.bake(
                spliced,
                {"factor": 2, "between": {"method": "auto", "model": "auto"}},
                base_dir=p,
                pre_meta=pre_meta,
            )
            self.assertEqual(sum(d["ticks"] for _, d in frames), 18)
            self.assertTrue(frames[1][1]["generated"])


if __name__ == "__main__":
    unittest.main()
