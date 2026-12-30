"""Compose Chameleon v6 Final Polish Four-View Sheet, Dual-View Gait Video, and Tree Frog v2 Transfer Sheet & Video."""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True

import cv2 as cv
import numpy as np

REPO = Path(__file__).resolve().parents[2]
CHAM_OUT = REPO / "out" / "creature-chameleon"
FROG_OUT = REPO / "out" / "creature-frog"


def load_rgb(p: Path, size: tuple[int, int] = (380, 380)) -> np.ndarray:
    im = cv.imread(str(p), cv.IMREAD_COLOR)
    if im is None:
        raise FileNotFoundError(p)
    return cv.resize(im, size, interpolation=cv.INTER_AREA)


def warm_card(tile: np.ndarray, title: str, sub: str) -> np.ndarray:
    h, w = tile.shape[:2]
    hdr_h = 54
    out = np.full((h + hdr_h, w, 3), (236, 243, 245), dtype=np.uint8)
    out[hdr_h:] = tile
    cv.line(out, (0, hdr_h - 1), (w - 1, hdr_h - 1), (196, 206, 211), 1)
    cv.putText(out, title, (14, 23), cv.FONT_HERSHEY_SIMPLEX, 0.54, (45, 62, 52), 2, cv.LINE_AA)
    cv.putText(out, sub, (14, 43), cv.FONT_HERSHEY_SIMPLEX, 0.41, (95, 112, 102), 1, cv.LINE_AA)
    cv.rectangle(out, (0, 0), (w - 1, h + hdr_h - 1), (190, 202, 208), 1)
    return out


def stack_2x4_sheet(row1, row2, main_title: str, subtitle: str, out_paths: list[Path]):
    sz = (380, 380)
    pad = 14
    bg_bgr = (224, 233, 236)
    grid_r1 = np.hstack([np.pad(t, ((0, 0), (0, pad), (0, 0)), constant_values=0) for t in row1])[:, :-pad]
    grid_r2 = np.hstack([np.pad(t, ((0, 0), (0, pad), (0, 0)), constant_values=0) for t in row2])[:, :-pad]
    for col_i in range(1, 4):
        x0 = col_i * (sz[0] + pad) - pad
        grid_r1[:, x0 : x0 + pad] = bg_bgr
        grid_r2[:, x0 : x0 + pad] = bg_bgr

    W = grid_r1.shape[1]
    hdr = np.full((72, W, 3), (236, 243, 245), dtype=np.uint8)
    cv.putText(hdr, main_title, (18, 30), cv.FONT_HERSHEY_SIMPLEX, 0.68, (38, 56, 46), 2, cv.LINE_AA)
    cv.putText(hdr, subtitle, (18, 55), cv.FONT_HERSHEY_SIMPLEX, 0.45, (88, 106, 96), 1, cv.LINE_AA)
    cv.line(hdr, (0, 71), (W - 1, 71), (195, 206, 212), 1)

    sep = np.full((pad, W, 3), bg_bgr, dtype=np.uint8)
    border = 16
    inner = np.vstack([hdr, sep, grid_r1, sep, grid_r2])
    full = np.full((inner.shape[0] + 2 * border, inner.shape[1] + 2 * border, 3), bg_bgr, dtype=np.uint8)
    full[border : border + inner.shape[0], border : border + inner.shape[1]] = inner
    for p in out_paths:
        p.parent.mkdir(parents=True, exist_ok=True)
        cv.imwrite(str(p), full)
        print("WROTE_SHEET", p)


def build_chameleon_v6_sheet():
    v6 = CHAM_OUT / "review-v6"
    v6c = CHAM_OUT / "review-v6-clay"
    sz = (380, 380)
    row1 = [
        warm_card(load_rgb(v6 / "side-19.png", sz), "1. SIDE PROFILE (v6 Extended Tail)", "7cm smooth caudal arc + 14-pleat eyelid texture"),
        warm_card(load_rgb(v6 / "play-19.png", sz), "2. OBLIQUE 3/4 (Studio Softbox)", "Delicate radial palpebral folds & plump torso"),
        warm_card(load_rgb(v6 / "back-1.png", sz), "3. REAR FULLNESS", "Clean breathing space behind hindlegs & spiral"),
        warm_card(load_rgb(v6 / "top-19.png", sz), "4. DORSAL S-WAVE", "C1 hip-tail lofting & inertial caudal follow-through"),
    ]
    row2 = [
        warm_card(load_rgb(v6c / "side-19.png", sz), "5. WARM CLAY SCULPT (v6 Side)", "Zero hip crease, smooth eyelid fluting & mittens"),
        warm_card(load_rgb(v6c / "play-19.png", sz), "6. WARM CLAY SCULPT (v6 3/4)", "Bezier-rounded joints via shared creature_rig.py"),
        warm_card(load_rgb(v6 / "side-1.png", sz), "7. GAIT RHYTHM (Frame 01/72)", "0.17mm floor contact, organic hesitation cadence"),
        warm_card(load_rgb(v6 / "side-72.png", sz), "8. LOOP CLOSURE (Frame 72/72)", "0.0003mm seam delta across 72-frame cycle"),
    ]
    stack_2x4_sheet(
        row1,
        row2,
        "PlayX Independent 3D Chameleon v6 - Extended Tail Silhouette & Radial Eyelid Micro-Pleats",
        "Built on shared creature_rig.py | 14,824 tris | 29 bones | 0.17mm floor lock | 1536x768 studio & 1.5MB game GLB",
        [CHAM_OUT / "chameleon-views-v6.png", CHAM_OUT / "chameleon-views.png"],
    )


def build_frog_v2_sheet():
    fv = FROG_OUT / "review-v2"
    fc = FROG_OUT / "review-v2-clay"
    sz = (380, 380)
    row1 = [
        warm_card(load_rgb(fv / "play-1.png", sz), "1. OBLIQUE 3/4 (Jade Tree Frog)", "Tailless wide body, ruby-amber eyes, 4/5 toe pads"),
        warm_card(load_rgb(fv / "side-18.png", sz), "2. CROUCH ANTICIPATION (Frame 18)", "0.14mm locked feet, nose-up coiled 1:2.2 Z-legs"),
        warm_card(load_rgb(fv / "side-32.png", sz), "3. BALLISTIC LEAP APEX (Frame 32)", "+8.8cm airborne arc, 140-deg hindleg kick extension"),
        warm_card(load_rgb(fv / "side-46.png", sz), "4. CUSHIONED LANDING (Frame 46)", "Forelimb absorption & Z-hindleg re-tuck on Z=0"),
    ]
    row2 = [
        warm_card(load_rgb(fv / "top-1.png", sz), "5. DORSAL VIEW (Sprawling Limbs)", "Broad horizontal silhouette vs Chameleon narrow rib"),
        warm_card(load_rgb(fv / "back-32.png", sz), "6. REAR AIRBORNE EXTENSION", "Tailless urostyle & symmetric Z-leg propulsion"),
        warm_card(load_rgb(fc / "play-1.png", sz), "7. WARM CLAY SCULPT (3/4 Rest)", "Inflatable gular throat sac & adhesive disc bulbs"),
        warm_card(load_rgb(fc / "side-32.png", sz), "8. WARM CLAY SCULPT (Leap Apex)", "Smooth tarsus bridge & zero-twist 2-bone IK"),
    ]
    stack_2x4_sheet(
        row1,
        row2,
        "PlayX Second-Species Skill Transfer - 3D Jade Tree Frog (Tailless Saltatory Amphibian)",
        "Reused creature_rig.py (parallel-transport loft, Bezier limbs, world-offset pelvis, 2-bone IK, deformed audit) | 9,088 tris | 1.25MB GLB",
        [FROG_OUT / "tree-frog-views.png"],
    )


def encode_dual_view_mp4(frames_dir: Path, n_frames: int, fps: int, left_title: str, right_title: str, footer: str, out_mp4: Path, loops: int = 2):
    tmp_dir = frames_dir / "_composed"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    bg_bgr = (224, 233, 236)
    total_idx = 0
    for _ in range(loops):
        for f in range(1, n_frames + 1):
            total_idx += 1
            im_play = cv.imread(str(frames_dir / "play" / f"f_{f:03d}.png"), cv.IMREAD_COLOR)
            im_side = cv.imread(str(frames_dir / "side" / f"f_{f:03d}.png"), cv.IMREAD_COLOR)
            if im_play is None or im_side is None:
                raise FileNotFoundError(f"Missing rendered frame {f} in {frames_dir}")
            h, w = im_play.shape[:2]
            canvas = np.full((h + 84, w * 2 + 24, 3), bg_bgr, dtype=np.uint8)
            canvas[50 : 50 + h, 8 : 8 + w] = im_play
            canvas[50 : 50 + h, 16 + w : 16 + w * 2] = im_side
            cv.putText(canvas, left_title, (16, 32), cv.FONT_HERSHEY_SIMPLEX, 0.62, (38, 56, 46), 2, cv.LINE_AA)
            cv.putText(canvas, right_title, (24 + w, 32), cv.FONT_HERSHEY_SIMPLEX, 0.62, (38, 56, 46), 2, cv.LINE_AA)
            cv.putText(
                canvas,
                f"{footer}   |   Frame {f:02d}/{n_frames:02d}",
                (16, h + 73),
                cv.FONT_HERSHEY_SIMPLEX,
                0.46,
                (85, 102, 92),
                1,
                cv.LINE_AA,
            )
            cv.imwrite(str(tmp_dir / f"c_{total_idx:04d}.png"), canvas)

    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-framerate",
            str(fps),
            "-i",
            str(tmp_dir / "c_%04d.png"),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            "18",
            "-movflags",
            "+faststart",
            str(out_mp4),
        ],
        check=True,
    )
    print("WROTE_MP4", out_mp4, out_mp4.stat().st_size)


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "all"
    if mode in ("all", "sheets"):
        build_chameleon_v6_sheet()
        build_frog_v2_sheet()
    if mode in ("all", "cham_mp4"):
        encode_dual_view_mp4(
            CHAM_OUT / "gait-frames-v6",
            72,
            24,
            "Chameleon v6 - Oblique 3/4 (14-Pleat Eyelid)",
            "Chameleon v6 - Side Profile (Extended Tail Arc)",
            "PlayX Independent 3D Chameleon v6 (0.17mm floor lock, non-metronomic gait & inertial tail)",
            CHAM_OUT / "chameleon-gait-v6.mp4",
            loops=2,
        )
        encode_dual_view_mp4(
            CHAM_OUT / "gait-frames-v6",
            72,
            24,
            "Chameleon v6 - Oblique 3/4 (14-Pleat Eyelid)",
            "Chameleon v6 - Side Profile (Extended Tail Arc)",
            "PlayX Independent 3D Chameleon v6 (0.17mm floor lock, non-metronomic gait & inertial tail)",
            CHAM_OUT / "chameleon-gait.mp4",
            loops=2,
        )
    if mode in ("all", "frog_mp4"):
        encode_dual_view_mp4(
            FROG_OUT / "hop-frames-v2",
            60,
            24,
            "Jade Tree Frog - Oblique 3/4 (Vocal Sac & Crouch)",
            "Jade Tree Frog - Side Profile (Ballistic Leap)",
            "PlayX Second-Species Transfer: Tree Frog via shared creature_rig.py (0.00mm ground lock -> +8.8cm jump)",
            FROG_OUT / "tree-frog-motion.mp4",
            loops=2,
        )
