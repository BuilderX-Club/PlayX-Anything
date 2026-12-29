"""Offline unit tests for sprite_craft.py. Zero network, zero models, zero browser."""

from __future__ import annotations

import contextlib
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest

import cv2 as cv
import numpy as np

sys.path.insert(
    0, str(Path(__file__).resolve().parents[1] / "skills/playx-anything/scripts")
)
import sprite_craft as sc


def _make_painted_runner_frame(
    phase: float,
    *,
    size: int = 160,
    dx_jitter: float = 0.0,
    dy_jitter: float = 0.0,
    symmetric_colors: bool = False,
) -> np.ndarray:
    """Synthesize a high-res shaded RGBA character at normalized stride phase in [0, 1)."""
    canvas = np.zeros((size, size, 4), dtype=np.uint8)
    cx = int(round(size * 0.50 + dx_jitter))
    ground_y = int(round(size * 0.88 + dy_jitter))
    bob = int(round(3.0 * np.sin(4.0 * np.pi * phase)))

    stride = np.sin(2.0 * np.pi * phase)
    near_leg_x = int(round(cx + 18.0 * stride))
    far_leg_x = int(round(cx - 18.0 * stride))
    near_lift = int(round(max(0.0, -10.0 * np.cos(2.0 * np.pi * phase))))
    far_lift = int(round(max(0.0, 10.0 * np.cos(2.0 * np.pi * phase))))

    hip_y = ground_y - 44 - bob
    far_col = (215, 92, 54, 255) if symmetric_colors else (72, 86, 148, 255)
    near_col = (215, 92, 54, 255)

    # Far leg + boot
    cv.line(canvas, (cx - 4, hip_y), (far_leg_x, ground_y - 6 - far_lift), far_col, 11, cv.LINE_AA)
    cv.rectangle(
        canvas,
        (far_leg_x - 7, ground_y - 9 - far_lift),
        (far_leg_x + 9, ground_y - far_lift),
        (46, 38, 56, 255),
        -1,
    )

    # Torso cloak with vertical shading gradient
    for row in range(hip_y - 44, hip_y + 4):
        t = (row - (hip_y - 44)) / 48.0
        r = int(round(238 - 46 * t))
        g = int(round(108 - 32 * t))
        b = int(round(62 + 18 * t))
        half_w = int(round(15 + 7 * t))
        canvas[row, cx - half_w : cx + half_w] = (r, g, b, 255)

    # Near leg + boot
    cv.line(canvas, (cx + 4, hip_y), (near_leg_x, ground_y - 6 - near_lift), near_col, 11, cv.LINE_AA)
    cv.rectangle(
        canvas,
        (near_leg_x - 7, ground_y - 9 - near_lift),
        (near_leg_x + 9, ground_y - near_lift),
        (68, 46, 38, 255),
        -1,
    )

    # Head + high-contrast eye + gold scarf pin
    head_y = hip_y - 58
    cv.circle(canvas, (cx + 2, head_y), 16, (244, 210, 178, 255), -1, cv.LINE_AA)
    cv.ellipse(canvas, (cx, head_y - 6), (18, 12), 0, 160, 370, (44, 52, 86, 255), -1, cv.LINE_AA)
    cv.circle(canvas, (cx + 9, head_y - 1), 3, (20, 22, 34, 255), -1)
    cv.circle(canvas, (cx + 6, hip_y - 38), 5, (252, 206, 84, 255), -1)

    # Swinging front arm
    arm_x = int(round(cx - 16.0 * stride))
    cv.line(canvas, (cx + 2, hip_y - 34), (arm_x, hip_y - 8), (242, 184, 122, 255), 8, cv.LINE_AA)
    return canvas


def _make_turnaround_sheet(
    directions: int = 8,
    *,
    foot_shift_dir: int | None = None,
    foot_shift_px: int = 0,
    scale_dir: int | None = None,
    scale_factor: float = 1.0,
    break_east_arm: bool = False,
) -> np.ndarray:
    """Build a synthetic 8-way or 4-way directional sprite sheet."""
    cell_w, cell_h = 64, 80
    names = sc._CANONICAL_8WAY if directions == 8 else sc._CANONICAL_4WAY
    sheet = np.zeros((cell_h, cell_w * len(names), 4), dtype=np.uint8)

    for idx, raw_d in enumerate(names):
        d = sc._canonical_dir(raw_d)
        cel = np.zeros((cell_h, cell_w, 4), dtype=np.uint8)
        cx, foot_y = 32, 68 + (foot_shift_px if idx == foot_shift_dir else 0)
        s = scale_factor if idx == scale_dir else 1.0

        body_h = int(round(30 * s))
        head_r = int(round(10 * s))
        if d in ("S", "N"):
            torso_w = int(round(13 * s))
            arm_l, arm_r = -int(round(16 * s)), int(round(16 * s))
        elif d in ("W", "E"):
            torso_w = int(round(9 * s))
            sign = -1 if d == "W" else 1
            arm_l, arm_r = (0, sign * int(round(14 * s)))
        else:
            torso_w = int(round(11 * s))
            sign = -1 if "W" in d else 1
            arm_l, arm_r = (-sign * int(round(8 * s)), sign * int(round(14 * s)))

        # Legs
        cv.rectangle(cel, (cx - int(round(7 * s)), foot_y - int(round(14 * s))), (cx - 1, foot_y), (62, 74, 112, 255), -1)
        cv.rectangle(cel, (cx + 1, foot_y - int(round(14 * s))), (cx + int(round(7 * s)), foot_y), (62, 74, 112, 255), -1)
        # Torso
        top_torso = foot_y - int(round(14 * s)) - body_h
        cv.rectangle(cel, (cx - torso_w, top_torso), (cx + torso_w, foot_y - int(round(13 * s))), (216, 86, 56, 255), -1)
        # Head
        cv.circle(cel, (cx, top_torso - head_r + 3), head_r, (240, 206, 174, 255), -1)
        # Extended arm / lantern silhouette cue
        if not (break_east_arm and d == "E"):
            if arm_l != 0:
                x_a, x_b = min(cx, cx + arm_l), max(cx, cx + arm_l)
                cv.rectangle(cel, (x_a, top_torso + 5), (x_b, top_torso + 13), (242, 190, 96, 255), -1)
            if arm_r != 0:
                x_a, x_b = min(cx, cx + arm_r), max(cx, cx + arm_r)
                cv.rectangle(cel, (x_a, top_torso + 5), (x_b, top_torso + 13), (242, 190, 96, 255), -1)

        sheet[:, idx * cell_w : (idx + 1) * cell_w] = cel
    return sheet


def _make_lantern_prop(size: int = 96) -> np.ndarray:
    """Synthesize a richly colored static lantern prop RGBA sprite."""
    im = np.zeros((size, size, 4), dtype=np.uint8)
    cx = size // 2
    # Cap & base
    cv.rectangle(im, (cx - 18, 14), (cx + 18, 22), (56, 44, 62, 255), -1)
    cv.rectangle(im, (cx - 6, 8), (cx + 6, 15), (218, 168, 72, 255), -1)
    # Paper lantern body
    cv.ellipse(im, (cx, 48), (26, 28), 0, 0, 360, (238, 88, 46, 255), -1)
    cv.ellipse(im, (cx, 48), (15, 20), 0, 0, 360, (255, 214, 112, 255), -1)
    # Ribs & wooden stand base
    for ry in (34, 48, 62):
        cv.line(im, (cx - 24, ry), (cx + 24, ry), (92, 36, 28, 255), 2)
    cv.rectangle(im, (cx - 16, 74), (cx + 16, 84), (68, 48, 42, 255), -1)
    return im


class SpriteCraftTests(unittest.TestCase):
    # ------------------------------------------------------------------
    # Subsystem 1: Hi-Bit Pixelization & Cross-Clip Palette Locking
    # ------------------------------------------------------------------

    def test_cie_lab_exact_roundtrip(self):
        grid = np.array(
            [[r, g, b] for r in range(0, 256, 17) for g in range(0, 256, 17) for b in range(0, 256, 17)],
            dtype=np.uint8,
        )
        restored = sc.lab_to_rgb(sc.rgb_to_lab(grid))
        self.assertTrue(np.array_equal(grid, restored))

    def test_palette_extraction_kmeans_and_median_cut(self):
        frames = [_make_painted_runner_frame(k / 6.0) for k in range(6)]
        for method in ("kmeans", "median_cut"):
            pal = sc.extract_palette(
                frames,
                max_colors=12,
                method=method,
                reserved_colors=["#141622"],
                seed=11,
            )
            self.assertEqual(pal["format"], "playx/palette/1")
            self.assertLessEqual(pal["count"], 12)
            self.assertGreaterEqual(pal["count"], 6)
            self.assertEqual(pal["hex"][0], "#141622")
            self.assertEqual(len(pal["darkMap"]), pal["count"])
            self.assertEqual(len(pal["lightMap"]), pal["count"])

    def test_pixelize_clip_and_cross_clip_palette_locking(self):
        run_src = [
            _make_painted_runner_frame(k / 8.0, dx_jitter=(0.35 if k % 2 else -0.35))
            for k in range(8)
        ]
        pix_run, rep_run = sc.pixelize_clip(
            run_src,
            grid_height=48,
            max_colors=14,
            outline="selective",
            stabilize_grid=True,
            loop=True,
        )
        self.assertEqual(len(pix_run), 8)
        self.assertLessEqual(rep_run["uniqueColorsUsed"], 14)
        self.assertEqual(rep_run["offPaletteColors"], 0)
        self.assertGreater(rep_run["stabilizedFrames"], 0)
        self.assertGreater(rep_run["contourPixels"], 0)
        for frm in pix_run:
            alphas = set(np.unique(frm[:, :, 3]).tolist())
            self.assertTrue(alphas.issubset({0, 255}), f"Expected binary alpha, got {alphas}")

        # Second clip locked to the first clip's palette must introduce ZERO foreign colors
        jump_src = [_make_painted_runner_frame(0.25, dy_jitter=-12.0), _make_painted_runner_frame(0.5, dy_jitter=-18.0)]
        pix_jump, rep_jump = sc.pixelize_clip(
            jump_src,
            pixel_size=3.0,
            grid_height=None,
            palette=rep_run["palette"],
            outline="dark",
        )
        pal_set = {tuple(c) for c in rep_run["palette"]["colors"]}
        for frm in pix_jump:
            op = frm[:, :, 3] == 255
            used = {tuple(int(v) for v in row) for row in np.unique(frm[op][:, :3], axis=0)}
            self.assertTrue(used.issubset(pal_set), f"Found off-palette colors: {used - pal_set}")
        self.assertEqual(rep_jump["offPaletteColors"], 0)

    def test_temporal_hysteresis_eliminates_boundary_color_shimmer(self):
        palette = [[30, 30, 40], [100, 100, 120], [200, 200, 220]]
        # Midpoint color oscillating by +-1 RGB unit across frames around equidistant boundary
        frames = []
        for k in range(6):
            im = np.zeros((24, 24, 4), dtype=np.uint8)
            val = 148 if (k % 2 == 0) else 151
            im[4:20, 4:20] = (val, val, val + 18, 255)
            frames.append(im)

        _, raw_rep = sc.lock_palette(frames, palette, hysteresis_delta_e=0.0, loop=True)
        _, locked_rep = sc.lock_palette(frames, palette, hysteresis_delta_e=3.5, loop=True)
        self.assertGreater(raw_rep["indexFlipsPerPair"], 100.0)
        self.assertEqual(locked_rep["indexFlipsPerPair"], 0.0)

        # Also test HD chroma mode preserves lightness L* while pulling drifted hue
        drifted = frames[0].copy()
        drifted[4:20, 4:20] = (175, 130, 160, 200)  # semi-transparent pinkish drift
        chroma_locked, c_rep = sc.lock_palette([drifted], palette, mode="chroma", binary_alpha=False)
        self.assertEqual(c_rep["mode"], "chroma")
        self.assertEqual(int(chroma_locked[0][10, 10, 3]), 200)

    # ------------------------------------------------------------------
    # Subsystem 2: Loop Selection & Gameplay Action Retiming
    # ------------------------------------------------------------------

    def test_select_loop_gait_mirror_step_and_hold_deduplication(self):
        # Build 2.25 strides (8 frames per full stride = 18 active frames) + 2 duplicate holds + drifting tail
        seq: list[np.ndarray] = []
        for i in range(18):
            frm = _make_painted_runner_frame((i % 8) / 8.0)
            seq.append(frm)
            if i in (3, 11):
                seq.append(frm.copy())  # exact duplicate hold frame!
        # Append 3 corrupted scale-drifted tail frames
        for k in range(1, 4):
            big = cv.resize(seq[0], (160 + 16 * k, 160 + 16 * k))
            crop = big[(8 * k) : (8 * k + 160), (8 * k) : (8 * k + 160)]
            seq.append(crop)

        loop_sel = sc.select_loop(seq, fps=12.0, kind="run", dedupe_threshold=1.2, hz=60)
        self.assertEqual(loop_sel["format"], "playx/loop/1")
        self.assertTrue(loop_sel["mirrorStep"]["checked"])
        self.assertGreater(loop_sel["mirrorStep"]["mirrorOverSameRatio"], 1.15)
        # Window ends before the drifted tail and drops the duplicate hold inside the chosen stride
        self.assertLessEqual(loop_sel["end"], len(seq) - 3)
        self.assertEqual(len(loop_sel["keptIndices"]), 8)
        self.assertGreaterEqual(len(loop_sel["allDetectedHolds"]), 2)
        expected_window_ticks = sc.round_half_up(loop_sel["windowFrames"] * 60 / 12.0)
        self.assertEqual(loop_sel["totalTicks"], expected_window_ticks)
        self.assertEqual(sum(loop_sel["ticks"]), expected_window_ticks)

    def test_select_loop_symmetric_legs_half_step_guard(self):
        # Left and right legs share identical color -> silhouette repeats every 4 frames, full stride = 8 frames
        seq = [_make_painted_runner_frame((i % 8) / 8.0, symmetric_colors=True) for i in range(16)]
        sel = sc.select_loop(seq, fps=12.0, kind="walk")
        self.assertGreaterEqual(sel["windowFrames"], 7)

    def test_retime_clip_preserves_exact_budget_and_pinned_hit_tick(self):
        # Create 7-frame strike clip where frame 2 has largest horizontal weapon reach
        strike_frames = []
        for i, reach in enumerate((0, 8, 34, 18, 10, 4, 0)):
            im = np.zeros((80, 100, 4), dtype=np.uint8)
            cv.rectangle(im, (24, 24), (48 + reach, 72), (230, 95, 55, 255), -1)
            strike_frames.append((im, 5))  # 7 * 5 = 35 ticks total

        ret = sc.retime_clip(
            strike_frames,
            contact_frame="auto",
            contact_tick=8,
            anticipation=0.65,
            contact=1.2,
            hitStop=6,
            recovery=1.5,
            preserve_budget=True,
            kind="attack",
        )
        self.assertEqual(ret["contactFrame"], 2)
        self.assertEqual(ret["totalTicks"], 35)
        self.assertEqual(sum(ret["ticks"]), 35)
        # Contact frame 2 MUST start at exact pinned tick 8
        self.assertEqual(sum(ret["ticks"][:2]), 8)
        self.assertEqual(ret["contactTick"], 8)
        # Contact frame got the hitStop hold boost
        self.assertGreaterEqual(ret["ticks"][2], 7)
        hit_ev = next(e for e in ret["events"] if e["name"] == "hit")
        self.assertEqual(hit_ev["tick"], 8)
        self.assertEqual(sum(ret["durationsMs"]), ret["totalMs"])

    # ------------------------------------------------------------------
    # Subsystem 3: Turnaround QC & Breakable Prop Fracture
    # ------------------------------------------------------------------

    def test_audit_turnaround_8way_and_4way_defects(self):
        clean_8 = _make_turnaround_sheet(8)
        qc_ok = sc.audit_turnaround(clean_8, directions=8)
        self.assertEqual(qc_ok["status"], "pass")
        self.assertEqual(len(qc_ok["symmetryPairs"]), 3)
        for pair in qc_ok["symmetryPairs"]:
            self.assertGreaterEqual(pair["alignedSilhouetteIoU"], 0.95)

        clean_4 = _make_turnaround_sheet(4)
        qc_4 = sc.audit_turnaround(clean_4, directions=["down", "left", "right", "up"])
        self.assertEqual(qc_4["status"], "pass")

        # 1. Horizon misalignment defect
        bad_horizon = _make_turnaround_sheet(8, foot_shift_dir=2, foot_shift_px=8)
        qc_h = sc.audit_turnaround(bad_horizon, directions=8)
        self.assertEqual(qc_h["status"], "fail")
        foot_chk = next(c for c in qc_h["checks"] if c["id"] == "foot_base_horizon")
        self.assertEqual(foot_chk["status"], "fail")

        # 2. Mass imbalance defect
        bad_mass = _make_turnaround_sheet(8, scale_dir=4, scale_factor=1.42)
        qc_m = sc.audit_turnaround(bad_mass, directions=8)
        self.assertIn(qc_m["status"], ("warn", "fail"))
        mass_chk = next(c for c in qc_m["checks"] if c["id"] == "mass_balance")
        self.assertNotEqual(mass_chk["status"], "pass")

        # 3. Broken West/East mirror silhouette symmetry
        bad_sym = _make_turnaround_sheet(8, break_east_arm=True)
        qc_s = sc.audit_turnaround(bad_sym, directions=8, symmetry_min_iou=0.92)
        sym_chk = next(c for c in qc_s["checks"] if c["id"] == "lateral_mirror_symmetry")
        self.assertIn(sym_chk["status"], ("warn", "fail"))

    def test_split_breakable_prop_interlocking_conservation_and_kinematics(self):
        prop = _make_lantern_prop(96)
        for count in (2, 5, 8):
            res = sc.split_breakable_prop(prop, pieces=count, seed=42, jaggedness=0.35, crack_darken=0.0)
            self.assertEqual(res["pieces"], count)
            self.assertEqual(len(res["parts"]), count)

            # Reassemble all parts onto a blank canvas at their canvasBox coordinates
            rebuilt = np.zeros_like(prop)
            overlap_pixels = 0
            for part in res["parts"]:
                bx, by, bw, bh = part["canvasBox"]
                p_im = part["rgba"]
                self.assertEqual(p_im.shape[:2], (bh, bw))
                # Verify each shard is spatially contiguous (1 connected component)
                n_cc, _ = cv.connectedComponents((p_im[:, :, 3] > 0).astype(np.uint8), connectivity=8)
                self.assertEqual(n_cc, 2, f"Piece {part['id']} split into {n_cc - 1} disconnected islands")

                x0, y0 = max(0, bx), max(0, by)
                x1, y1 = min(prop.shape[1], bx + bw), min(prop.shape[0], by + bh)
                sub = p_im[y0 - by : y1 - by, x0 - bx : x1 - bx]
                vis = sub[:, :, 3] > 0
                overlap_pixels += int((rebuilt[y0:y1, x0:x1, 3][vis] > 0).sum())
                rebuilt[y0:y1, x0:x1][vis] = sub[vis]

                # Validate pivot & unit impulse vector
                px, py = part["pivot"]
                self.assertTrue(0.0 <= px <= 1.0 and 0.0 <= py <= 1.0)
                vx, vy = part["impulse"]
                self.assertAlmostEqual(float(np.hypot(vx, vy)), 1.0, places=3)

            self.assertEqual(overlap_pixels, 0, "Interlocking debris pieces overlapped!")
            self.assertTrue(np.array_equal(rebuilt, prop), "Reassembled pieces did not match original prop pixel-for-pixel!")
            self.assertAlmostEqual(sum(p["massFraction"] for p in res["parts"]), 1.0, places=3)

        # Deterministic seed check + out-of-range pieces validation
        r_a = sc.split_breakable_prop(prop, pieces=4, seed=19)
        r_b = sc.split_breakable_prop(prop, pieces=4, seed=19)
        self.assertTrue(all(np.array_equal(a["rgba"], b["rgba"]) for a, b in zip(r_a["parts"], r_b["parts"])))
        self.assertRaises(ValueError, sc.split_breakable_prop, prop, pieces=1)
        self.assertRaises(ValueError, sc.split_breakable_prop, prop, pieces=9)

    # ------------------------------------------------------------------
    # Subsystem 4: Multi-Engine Export & Prop/Autotile Slicing
    # ------------------------------------------------------------------

    def test_export_bundle_zero_pixel_duplication_and_engine_contracts(self):
        frames = [_make_painted_runner_frame(k / 4.0, size=64) for k in range(4)]
        with tempfile.TemporaryDirectory() as root:
            base = Path(root)
            clip_dir = base / "baked-clip"
            export_dir = base / "engine-descriptors"
            sc.write_playx_clip(clip_dir, frames, ticks=[3, 4, 5, 4], pivot=[0.5, 0.92], loop=True)

            rep = sc.export_bundle(
                clip_dir,
                export_dir,
                name="courier_run",
                targets=("phaser", "godot", "aseprite", "tiled", "ldtk"),
                pixel_art=True,
                events=[{"name": "step_l", "frame": 1, "tick": 3, "atMs": 50}],
            )
            self.assertEqual(rep["pixelsDuplicatedBytes"], 0)
            self.assertEqual(rep["atlasImage"], "../baked-clip/atlas.webp")
            # Confirm zero image files were copied into export_dir
            copied_images = list(export_dir.rglob("*.webp")) + list(export_dir.rglob("*.png"))
            self.assertEqual(copied_images, [])
            self.assertTrue((export_dir / Path(rep["atlasImage"])).resolve().is_file())

            # 1. Phaser 3 JSON Array + Hash check
            phaser = json.loads((export_dir / "phaser-atlas.json").read_text(encoding="utf-8"))
            self.assertEqual(phaser["meta"]["image"], "../baked-clip/atlas.webp")
            self.assertEqual(len(phaser["frames"]), 4)
            self.assertEqual(phaser["frames"][0]["anchor"], {"x": 0.5, "y": 0.92})
            self.assertEqual(phaser["anims"][0]["repeat"], -1)

            hash_dir = base / "phaser-hash"
            sc.export_bundle(clip_dir, hash_dir, name="courier_run", targets=("phaser",), phaser_format="hash")
            ph_hash = json.loads((hash_dir / "phaser-atlas.json").read_text(encoding="utf-8"))
            self.assertIsInstance(ph_hash["frames"], dict)
            self.assertIn("courier_run_0000", ph_hash["frames"])

            # 2. Godot 4 SpriteFrames .tres round-trip parse check
            tres_text = (export_dir / "frames.tres").read_text(encoding="utf-8")
            tres_info = sc.verify_godot_tres(tres_text)
            self.assertTrue(tres_info["valid"])
            self.assertEqual(tres_info["atlasPath"], "../baked-clip/atlas.webp")
            self.assertEqual(tres_info["animations"], ["courier_run"])
            self.assertEqual(tres_info["speeds"], [60.0])
            self.assertEqual(tres_info["durations"], [3.0, 4.0, 5.0, 4.0])
            self.assertEqual(tres_info["loops"], [True])

            # 3. Aseprite JSON check
            ase = json.loads((export_dir / "aseprite.json").read_text(encoding="utf-8"))
            self.assertEqual(ase["meta"]["image"], "../baked-clip/atlas.webp")
            self.assertEqual(len(ase["frames"]), 4)
            self.assertEqual(sum(f["duration"] for f in ase["frames"]), sc.round_half_up(16 * 1000.0 / 60.0))
            self.assertEqual(ase["meta"]["frameTags"][0]["from"], 0)
            self.assertEqual(ase["meta"]["frameTags"][0]["to"], 3)
            self.assertIn("step_l", ase["meta"]["frameTags"][0]["data"])

            # 4. Tiled & LDtk check
            tiled = json.loads((export_dir / "tiled-tileset.json").read_text(encoding="utf-8"))
            self.assertEqual(tiled["image"], "../baked-clip/atlas.webp")
            self.assertEqual(tiled["tilecount"], 4)
            ldtk = json.loads((export_dir / "ldtk-slices.json").read_text(encoding="utf-8"))
            self.assertEqual(ldtk["defs"]["tilesets"][0]["relPath"], "../baked-clip/atlas.webp")
            self.assertEqual(len(ldtk["defs"]["entities"]), 4)

    def test_slice_prop_sheet_and_wang16_autotile_cli(self):
        with tempfile.TemporaryDirectory() as root:
            base = Path(root)
            # Build a 4x4 Wang-16 16px tile sheet (64x64)
            tile_sheet = np.zeros((64, 64, 4), dtype=np.uint8)
            for idx in range(16):
                tx, ty = (idx % 4) * 16, (idx // 4) * 16
                tile_sheet[ty : ty + 16, tx : tx + 16] = (40 + idx * 10, 150, 90, 255)
            sheet_path = base / "terrain.png"
            sc.save_image_rgba(sheet_path, tile_sheet)

            out_props = base / "sliced-wang"
            with contextlib.redirect_stdout(io.StringIO()):
                rc = sc.main(
                    [
                        "slice-props",
                        "--input",
                        str(sheet_path),
                        "--output-dir",
                        str(out_props),
                        "--autotile",
                        "wang16",
                        "--tile-size",
                        "16",
                    ]
                )
            self.assertEqual(rc, 0)
            tiled = json.loads((out_props / "tiled-tileset.json").read_text(encoding="utf-8"))
            self.assertEqual(tiled["tilecount"], 16)
            self.assertEqual(tiled["image"], "../terrain.png")
            self.assertEqual(len(tiled["wangsets"][0]["wangtiles"]), 16)

    def test_idle_hover_loop_and_fractional_retime(self):
        # Smooth sinusoidal hover oscillation across 14 frames (period = 8 frames)
        hover_seq = []
        for i in range(14):
            dy = -6.0 * np.sin(2.0 * np.pi * i / 8.0)
            hover_seq.append(_make_painted_runner_frame(0.0, dy_jitter=dy))
        sel = sc.select_loop(hover_seq, fps=12.0, kind="hover")
        self.assertEqual(sel["kind"], "hover")
        self.assertIn(sel["windowFrames"], (7, 8, 9))
        self.assertLess(sel["poseClosureSteps"], 0.8)

        # Fractional contact_at + unpreserved budget expansion test
        ret_frac = sc.retime_clip([4, 4, 4, 4, 4], contact_frame=2, contact_at=0.40, total_ticks=30)
        self.assertEqual(ret_frac["totalTicks"], 30)
        self.assertEqual(ret_frac["contactTick"], 12)
        self.assertEqual(sum(ret_frac["ticks"][:2]), 12)

        ret_expand = sc.retime_clip([4, 4, 4, 4], contact_frame=1, hit_stop=6, preserve_budget=False)
        self.assertGreater(ret_expand["totalTicks"], 16)
        self.assertGreaterEqual(ret_expand["ticks"][1], 9)

    def test_cli_pipeline_end_to_end(self):
        frames = [_make_painted_runner_frame((k % 6) / 6.0, size=112) for k in range(12)]
        prop = _make_lantern_prop(80)
        turn = _make_turnaround_sheet(8)
        with tempfile.TemporaryDirectory() as root:
            base = Path(root)
            raw_clip = base / "raw-clip"
            sc.write_playx_clip(raw_clip, frames, ticks=[5] * len(frames), loop=True)
            prop_file = base / "lantern.png"
            sc.save_image_rgba(prop_file, prop)
            turn_file = base / "turn8.png"
            sc.save_image_rgba(turn_file, turn)

            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(
                    sc.main(["pixelize", "--input", str(raw_clip), "--output-dir", str(base / "pix"), "--grid-height", "44", "--max-colors", "12", "--palette-method", "median_cut", "--loop"]),
                    0,
                )
                self.assertEqual(
                    sc.main(["lock-palette", "--input", str(raw_clip), "--palette", str(base / "pix/palette.json"), "--output-dir", str(base / "locked"), "--loop"]),
                    0,
                )
                self.assertEqual(
                    sc.main(["select-loop", "--input", str(base / "pix"), "--output-dir", str(base / "looped"), "--kind", "run", "--fps", "12"]),
                    0,
                )
                self.assertEqual(
                    sc.main(["retime", "--input", str(base / "looped"), "--output-dir", str(base / "retimed"), "--contact-frame", "2", "--hit-stop", "3", "--anticipation", "0.8", "--recovery", "1.2"]),
                    0,
                )
                self.assertEqual(
                    sc.main(["audit-turnaround", "--input", str(turn_file), "--output-dir", str(base / "turn-qc"), "--directions", "8"]),
                    0,
                )
                self.assertEqual(
                    sc.main(["breakable", "--input", str(prop_file), "--output-dir", str(base / "broken"), "--pieces", "4"]),
                    0,
                )
                self.assertEqual(
                    sc.main(["export", "--clip", str(base / "retimed"), "--output-dir", str(base / "exported"), "--name", "hero_run", "--pixel-art"]),
                    0,
                )

            self.assertTrue((base / "pix/hibit-proof.png").is_file())
            self.assertTrue((base / "broken/breakable-proof.png").is_file())
            self.assertTrue((base / "exported/frames.tres").is_file())
            self.assertTrue((base / "exported/phaser-atlas.json").is_file())
            self.assertTrue((base / "exported/aseprite.json").is_file())


if __name__ == "__main__":
    unittest.main()
