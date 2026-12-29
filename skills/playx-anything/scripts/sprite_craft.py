#!/usr/bin/env python3
"""Offline 2D sprite finishing, loop/timing craft, turnaround/breakable authoring, and engine export.

Clean-room, generalized local computer-vision & pipeline worker for PlayX-Anything.
Pure numpy + OpenCV + Python stdlib; zero network calls, zero model weights, and zero
hardcoded game titles, character names, or pixel coordinates.

Public Python API:
  1. Hi-Bit / Pixel-Grid Quantization & Cross-Clip Palette Locking:
     - extract_palette(frames, *, max_colors=16, method="kmeans", ...) -> dict
     - lock_palette(frames, palette, *, mode="indexed", ...) -> (locked_frames, report)
     - pixelize_clip(frames, *, grid_height=64, pixel_size=None, ...) -> (pixel_frames, report)
  2. Automatic Sprite Loop Selection & Action Retiming:
     - select_loop(frames, *, fps=12.0, kind="auto", ...) -> dict
     - retime_clip(frames_or_ticks, *, total_ticks=None, ...) -> dict
  3. Multi-Direction Turnaround QC & Breakable Prop Parts:
     - audit_turnaround(sheet_or_frames, *, directions=8, ...) -> dict
     - split_breakable_prop(prop_rgba, *, pieces=4, ...) -> dict
  4. Multi-Engine Standard Sprite & Prop Export (zero pixel duplication):
     - export_bundle(clip_dir, out_dir=None, *, name=None, targets=..., ...) -> dict
     - slice_prop_sheet(image_or_path, out_dir=None, *, boxes=None, ...) -> dict
     - verify_godot_tres(text) -> dict
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import sys
import tempfile
from typing import Any, Mapping, Sequence
import uuid

try:
    import cv2 as cv
    import numpy as np
except ImportError as exc:
    raise SystemExit(
        "Install numpy and opencv-python-headless in .cache/motion-tools. 缺少图像处理依赖。"
    ) from exc

cv.setNumThreads(2)

PALETTE_FORMAT = "playx/palette/1"
LOOP_FORMAT = "playx/loop/1"
RETIME_FORMAT = "playx/retime/1"
TURNAROUND_FORMAT = "playx/turnaround-qc/1"
BREAKABLE_FORMAT = "playx/breakable/1"
EXPORT_FORMAT = "playx/export-bundle/1"
PROP_PACK_FORMAT = "playx/prop-pack/1"
CLIP_FORMAT = "playx/clip/1"

SOLID_ALPHA = 127
GEOM_ALPHA = 32
HYGIENE_FLOOR = 4

# D65 standard 2-degree observer matrices (exact row sums = D65 white reference)
_RGB_TO_XYZ = np.array(
    [
        [0.4124564, 0.3575761, 0.1804375],
        [0.2126729, 0.7151522, 0.0721750],
        [0.0193339, 0.1191920, 0.9503041],
    ],
    dtype=np.float64,
)
_XYZ_TO_RGB = np.linalg.inv(_RGB_TO_XYZ)
_D65_WHITE = _RGB_TO_XYZ.sum(axis=1)
_LAB_DELTA = 6.0 / 29.0
_LAB_DELTA3 = _LAB_DELTA**3
_LAB_KAPPA = 1.0 / (3.0 * (_LAB_DELTA**2))
_LAB_OFFSET = 4.0 / 29.0

_CANONICAL_8WAY = ("S", "SW", "W", "NW", "N", "NE", "E", "SE")
_CANONICAL_4WAY = ("down", "left", "right", "up")
_DIR_ALIASES: dict[str, str] = {
    "s": "S",
    "south": "S",
    "down": "S",
    "front": "S",
    "sw": "SW",
    "southwest": "SW",
    "down-left": "SW",
    "down_left": "SW",
    "w": "W",
    "west": "W",
    "left": "W",
    "nw": "NW",
    "northwest": "NW",
    "up-left": "NW",
    "up_left": "NW",
    "n": "N",
    "north": "N",
    "up": "N",
    "back": "N",
    "ne": "NE",
    "northeast": "NE",
    "up-right": "NE",
    "up_right": "NE",
    "e": "E",
    "east": "E",
    "right": "E",
    "se": "SE",
    "southeast": "SE",
    "down-right": "SE",
    "down_right": "SE",
}
_MIRROR_PAIRS: tuple[tuple[str, str], ...] = (
    ("W", "E"),
    ("SW", "SE"),
    ("NW", "NE"),
)

# Wang-16 corner masks and Blob-47 canonical 8-neighbor masks (bit order: N=1,NE=2,E=4,SE=8,S=16,SW=32,W=64,NW=128)
WANG16_MASKS: tuple[int, ...] = tuple(range(16))
BLOB47_MASKS: tuple[int, ...] = tuple(
    sorted(
        {
            (m & ~(2 if not ((m & 1) and (m & 4)) else 0)
               & ~(8 if not ((m & 4) and (m & 16)) else 0)
               & ~(32 if not ((m & 16) and (m & 64)) else 0)
               & ~(128 if not ((m & 64) and (m & 1)) else 0))
            for m in range(256)
        }
    )
)

_IID_NAMESPACE = uuid.UUID("9a82b47c-41a5-4d91-9b3a-73c1502e4b19")


# ---------------------------------------------------------------------------
# Validation, Math & Image I/O Helpers
# ---------------------------------------------------------------------------


def require(ok: Any, reason: str) -> None:
    if not ok:
        raise ValueError(reason)


def round_half_up(value: float) -> int:
    require(math.isfinite(value), f"Expected finite number, got {value!r}")
    return int(math.floor(float(value) + 0.5))


def _int_in(value: Any, low: int, high: int, name: str) -> int:
    require(
        isinstance(value, (int, np.integer))
        and not isinstance(value, bool)
        and low <= int(value) <= high,
        f"Expected integer {name} in {low}..{high}, got {value!r}",
    )
    return int(value)


def _float_in(value: Any, low: float, high: float, name: str) -> float:
    require(
        isinstance(value, (int, float, np.floating))
        and not isinstance(value, bool)
        and math.isfinite(float(value))
        and low <= float(value) <= high,
        f"Expected number {name} in [{low}, {high}], got {value!r}",
    )
    return float(value)


def _norm_pivot(pivot: Sequence[float] | None, default: tuple[float, float] = (0.5, 0.94)) -> list[float]:
    if pivot is None:
        return [float(default[0]), float(default[1])]
    require(
        isinstance(pivot, (list, tuple))
        and len(pivot) == 2
        and all(
            isinstance(v, (int, float, np.floating))
            and not isinstance(v, bool)
            and math.isfinite(float(v))
            and 0.0 <= float(v) <= 1.0
            for v in pivot
        ),
        f"Expected normalized [x, y] pivot in [0, 1], got {pivot!r}",
    )
    return [float(pivot[0]), float(pivot[1])]


def parse_hex_color(value: Any) -> tuple[int, int, int]:
    if isinstance(value, str):
        text = value.strip().lstrip("#")
        if len(text) == 3:
            text = "".join(ch * 2 for ch in text)
        if len(text) == 8 and text[6:].lower() == "ff":
            text = text[:6]
        require(
            len(text) == 6 and all(ch in "0123456789abcdefABCDEF" for ch in text),
            f"Invalid hex color {value!r}; expected #RRGGBB",
        )
        return int(text[0:2], 16), int(text[2:4], 16), int(text[4:6], 16)
    if isinstance(value, (list, tuple, np.ndarray)) and len(value) in (3, 4):
        vals = [int(v) for v in value[:3]]
        require(all(0 <= c <= 255 for c in vals), f"RGB channels out of 0..255 in {value!r}")
        return vals[0], vals[1], vals[2]
    raise ValueError(f"Unsupported color specification: {value!r}")


def rgb_to_hex(rgb: Sequence[int]) -> str:
    return f"#{int(rgb[0]):02x}{int(rgb[1]):02x}{int(rgb[2]):02x}"


def as_rgba(image: Any) -> np.ndarray:
    arr = np.asarray(image)
    require(
        arr.dtype == np.uint8 and arr.ndim == 3 and arr.shape[2] in (3, 4),
        f"Expected uint8 HxWx(3|4) image, got {arr.dtype} {arr.shape}",
    )
    h, w = arr.shape[:2]
    require(1 <= min(h, w) and h * w <= 33_554_432, f"Image dimensions {w}x{h} outside allowed bounds")
    if arr.shape[2] == 4:
        out = arr.copy()
        out[out[:, :, 3] == 0] = 0
        return out
    return np.dstack([arr, np.full((h, w), 255, dtype=np.uint8)])


def as_rgba_sequence(frames: Sequence[np.ndarray] | np.ndarray, *, min_len: int = 1) -> list[np.ndarray]:
    if isinstance(frames, np.ndarray) and frames.ndim == 4:
        items = [as_rgba(frames[i]) for i in range(frames.shape[0])]
    elif isinstance(frames, np.ndarray) and frames.ndim == 3:
        items = [as_rgba(frames)]
    elif isinstance(frames, (list, tuple)):
        items = [as_rgba(f) for f in frames]
    else:
        raise ValueError("Expected sequence of RGBA frames or (N, H, W, 4) uint8 array")
    require(len(items) >= min_len, f"Expected at least {min_len} frame(s), got {len(items)}")
    shape0 = items[0].shape
    require(
        all(im.shape == shape0 for im in items),
        "All frames in a clip sequence must share identical canvas dimensions",
    )
    return items


def premul_f32(rgba: np.ndarray) -> np.ndarray:
    out = rgba.astype(np.float32)
    out[:, :, :3] *= out[:, :, 3:4] / 255.0
    return out


def straight_u8(premul: np.ndarray) -> np.ndarray:
    out = np.clip(np.rint(premul), 0, 255).astype(np.uint8)
    alpha = np.maximum(premul[:, :, 3:4], 1e-6)
    out[:, :, :3] = np.clip(np.rint(premul[:, :, :3] * 255.0 / alpha), 0, 255).astype(np.uint8)
    out[out[:, :, 3] == 0] = 0
    return out


def load_image_rgba(path: str | Path) -> np.ndarray:
    p = Path(path)
    require(p.is_file(), f"Missing image file: {p}")
    raw = cv.imread(str(p), cv.IMREAD_UNCHANGED)
    require(raw is not None, f"Could not decode image: {p}")
    if raw.ndim == 2:
        rgba = cv.cvtColor(raw, cv.COLOR_GRAY2RGBA)
    elif raw.shape[2] == 3:
        rgba = cv.cvtColor(raw, cv.COLOR_BGR2RGBA)
    else:
        rgba = cv.cvtColor(raw, cv.COLOR_BGRA2RGBA)
    rgba[rgba[:, :, 3] == 0] = 0
    return rgba


def save_image_rgba(path: str | Path, rgba: np.ndarray) -> int:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    arr = as_rgba(rgba)
    bgra = cv.cvtColor(arr, cv.COLOR_RGBA2BGRA)
    suffix = p.suffix.lower()
    if suffix == ".webp":
        ok, enc = cv.imencode(".webp", bgra, [cv.IMWRITE_WEBP_QUALITY, 101])
    elif suffix in (".png", ""):
        if not suffix:
            p = p.with_suffix(".png")
        ok, enc = cv.imencode(".png", bgra)
    else:
        raise ValueError(f"Unsupported output image format: {suffix}")
    require(ok, f"Failed to encode {p.name}")
    data = enc.tobytes()
    p.write_bytes(data)
    return len(data)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def load_playx_clip(clip_dir: str | Path) -> tuple[list[np.ndarray], dict[str, Any], np.ndarray]:
    """Read a PlayX baked clip folder (clip.json + atlas.webp) into RGBA frames + metadata."""
    folder = Path(clip_dir)
    clip_path = folder / "clip.json"
    require(clip_path.is_file(), f"Missing clip.json in {folder}")
    doc = json.loads(clip_path.read_text(encoding="utf-8"))
    require(isinstance(doc, dict) and doc.get("format") == CLIP_FORMAT, f"Expected {CLIP_FORMAT} in {clip_path}")
    atlas_path = folder / "atlas.webp"
    if not atlas_path.is_file() and (folder / "atlas.png").is_file():
        atlas_path = folder / "atlas.png"
    require(atlas_path.is_file(), f"Missing atlas.webp in {folder}")
    if "sha256" in doc and atlas_path.name == "atlas.webp":
        require(sha256_file(atlas_path) == doc["sha256"], "atlas.webp sha256 mismatch against clip.json")
    sheet = load_image_rgba(atlas_path)
    sh, sw = sheet.shape[:2]
    require(
        doc.get("width") == sw and doc.get("height") == sh,
        f"Atlas dimensions {sw}x{sh} do not match clip.json {doc.get('width')}x{doc.get('height')}",
    )
    frames_meta = doc.get("frames", [])
    require(isinstance(frames_meta, list) and len(frames_meta) >= 1, "clip.json has no frames")
    frames: list[np.ndarray] = []
    for entry in frames_meta:
        x, y, w, h = (int(v) for v in entry["box"])
        require(0 <= x and 0 <= y and w >= 1 and h >= 1 and x + w <= sw and y + h <= sh, "Frame box outside atlas")
        frames.append(sheet[y : y + h, x : x + w].copy())
    return frames, doc, sheet


def write_playx_clip(
    dest: str | Path,
    frames: Sequence[np.ndarray],
    *,
    ticks: Sequence[int] | None = None,
    pivot: Sequence[float] = (0.5, 0.94),
    loop: bool = False,
    hz: int = 60,
    frame_extras: Sequence[Mapping[str, Any]] | None = None,
) -> dict[str, Any]:
    """Write a lossless WebP sprite atlas and PlayX clip.json with round-trip verification."""
    out = Path(dest)
    out.mkdir(parents=True, exist_ok=True)
    seq = as_rgba_sequence(frames, min_len=1)
    piv = _norm_pivot(pivot)
    n = len(seq)
    if ticks is None:
        tick_list = [5] * n
    else:
        require(len(ticks) == n, f"Expected {n} tick values, got {len(ticks)}")
        tick_list = [_int_in(t, 1, 3600, "ticks") for t in ticks]

    h, w = seq[0].shape[:2]
    cols = max(1, round_half_up(math.sqrt(n * h / max(1, w))))
    rows = math.ceil(n / cols)
    require(max(cols * (w + 4), rows * (h + 4)) <= 8192, "Atlas exceeds 8192px side budget")
    sheet = np.zeros((rows * (h + 4), cols * (w + 4), 4), dtype=np.uint8)
    cells: list[dict[str, Any]] = []
    for k, im in enumerate(seq):
        x = (k % cols) * (w + 4) + 2
        y = (k // cols) * (h + 4) + 2
        sheet[y : y + h, x : x + w] = im
        extra = dict(frame_extras[k]) if frame_extras and k < len(frame_extras) else {}
        extra.pop("box", None)
        extra.pop("ticks", None)
        extra.setdefault("source", k)
        extra.setdefault("generated", False)
        cells.append({"ticks": tick_list[k], **extra, "box": [x, y, w, h]})

    ok, encoded = cv.imencode(
        ".webp", cv.cvtColor(sheet, cv.COLOR_RGBA2BGRA), [cv.IMWRITE_WEBP_QUALITY, 101]
    )
    require(ok, "Lossless WebP encoding failed")
    restored = cv.cvtColor(cv.imdecode(encoded, cv.IMREAD_UNCHANGED), cv.COLOR_BGRA2RGBA)
    require(
        np.array_equal(restored[:, :, 3], sheet[:, :, 3])
        and np.array_equal(restored[sheet[:, :, 3] > 0], sheet[sheet[:, :, 3] > 0]),
        "Lossless WebP atlas round-trip verification failed",
    )
    raw_bytes = encoded.tobytes()
    digest = sha256_bytes(raw_bytes)
    (out / "atlas.webp").write_bytes(raw_bytes)
    doc = {
        "format": CLIP_FORMAT,
        "hz": int(hz),
        "loop": bool(loop),
        "pivot": [round(piv[0], 6), round(piv[1], 6)],
        "frames": cells,
        "width": int(sheet.shape[1]),
        "height": int(sheet.shape[0]),
        "sha256": digest,
    }
    (out / "clip.json").write_text(json.dumps(doc, indent=2) + "\n", encoding="utf-8")
    return {"clip": doc, "atlasBytes": len(raw_bytes)}


# ---------------------------------------------------------------------------
# Analytical CIE 1976 L*a*b* Perceptual Color Math
# ---------------------------------------------------------------------------


def rgb_to_lab(rgb: np.ndarray) -> np.ndarray:
    """Convert uint8/float sRGB (..., 3) in [0, 255] to float64 CIE 1976 L*a*b* (D65)."""
    u = np.clip(np.asarray(rgb, dtype=np.float64) / 255.0, 0.0, 1.0)
    lin = np.where(u <= 0.04045, u / 12.92, ((u + 0.055) / 1.055) ** 2.4)
    xyz = (lin @ _RGB_TO_XYZ.T) / _D65_WHITE
    f = np.where(xyz > _LAB_DELTA3, np.cbrt(np.maximum(xyz, 0.0)), _LAB_KAPPA * xyz + _LAB_OFFSET)
    L = 116.0 * f[..., 1] - 16.0
    a = 500.0 * (f[..., 0] - f[..., 1])
    b = 200.0 * (f[..., 1] - f[..., 2])
    return np.stack([L, a, b], axis=-1)


def lab_to_rgb(lab: np.ndarray) -> np.ndarray:
    """Convert CIE 1976 L*a*b* (..., 3) back to 8-bit sRGB uint8 (exact round-trip)."""
    arr = np.asarray(lab, dtype=np.float64)
    fy = (arr[..., 0] + 16.0) / 116.0
    fx = fy + arr[..., 1] / 500.0
    fz = fy - arr[..., 2] / 200.0
    f = np.stack([fx, fy, fz], axis=-1)
    xyz = np.where(f > _LAB_DELTA, f**3, (f - _LAB_OFFSET) / _LAB_KAPPA) * _D65_WHITE
    lin = np.clip(xyz @ _XYZ_TO_RGB.T, 0.0, 1.0)
    srgb = np.where(lin <= 0.0031308, 12.92 * lin, 1.055 * np.power(lin, 1.0 / 2.4) - 0.055)
    return np.floor(np.clip(srgb, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8)


def _pack_rgb(rgb: np.ndarray) -> np.ndarray:
    c = np.asarray(rgb, dtype=np.uint32)
    return (c[..., 0] << 16) | (c[..., 1] << 8) | c[..., 2]


def _unpack_rgb(codes: np.ndarray) -> np.ndarray:
    c = np.asarray(codes, dtype=np.uint32)
    return np.stack([(c >> 16) & 255, (c >> 8) & 255, c & 255], axis=-1).astype(np.uint8)


def _nearest_lab(points_lab: np.ndarray, centers_lab: np.ndarray, chunk: int = 32768) -> tuple[np.ndarray, np.ndarray]:
    """Return (nearest_index, euclidean_delta_e) for (M, 3) Lab points against (K, 3) Lab centers."""
    m = len(points_lab)
    idx = np.zeros(m, dtype=np.int32)
    dist = np.zeros(m, dtype=np.float64)
    if m == 0:
        return idx, dist
    c_norm = (centers_lab**2).sum(axis=1)
    for start in range(0, m, chunk):
        sub = points_lab[start : start + chunk]
        d2 = np.maximum(0.0, (sub**2).sum(axis=1)[:, None] - 2.0 * (sub @ centers_lab.T) + c_norm[None, :])
        best = np.argmin(d2, axis=1)
        idx[start : start + chunk] = best.astype(np.int32)
        dist[start : start + chunk] = np.sqrt(d2[np.arange(len(sub)), best])
    return idx, dist


# ---------------------------------------------------------------------------
# Subsystem 1: Hi-Bit / Pixel-Grid Quantization & Cross-Clip Palette Locking
# ---------------------------------------------------------------------------


def coerce_palette_rgb(palette: Any) -> np.ndarray:
    """Normalize a playx/palette/1 dict, hex list, RGB list, or (K, 3) array into uint8 (K, 3)."""
    if isinstance(palette, Mapping):
        if "colors" in palette:
            entries = palette["colors"]
        elif "hex" in palette:
            entries = palette["hex"]
        else:
            raise ValueError("Palette mapping must contain 'colors' or 'hex'")
    elif isinstance(palette, np.ndarray):
        require(palette.ndim == 2 and palette.shape[1] in (3, 4), f"Expected (K, 3) palette array, got {palette.shape}")
        entries = palette[:, :3].tolist()
    elif isinstance(palette, (list, tuple)):
        entries = list(palette)
    else:
        raise ValueError(f"Unsupported palette type: {type(palette).__name__}")
    require(1 <= len(entries) <= 256, f"Palette must contain 1..256 colors, got {len(entries)}")
    colors = [parse_hex_color(item) for item in entries]
    return np.array(colors, dtype=np.uint8).reshape(-1, 3)


def _build_shade_maps(palette_rgb: np.ndarray) -> tuple[list[int], list[int]]:
    """Compute 1-step darker and 1-step lighter in-palette index ramps for selective outlines & hit-flash."""
    lab = rgb_to_lab(palette_rgb)
    k = len(palette_rgb)
    dark_map: list[int] = []
    light_map: list[int] = []
    darkest_idx = int(np.argmin(lab[:, 0]))
    lightest_idx = int(np.argmax(lab[:, 0]))
    for i in range(k):
        L_i, a_i, b_i = lab[i]
        darker = np.flatnonzero(lab[:, 0] <= L_i - 9.0)
        if darker.size > 0:
            target_L = max(12.0, L_i - 24.0)
            cost = (lab[darker, 0] - target_L) ** 2 + 1.35 * (
                (lab[darker, 1] - 0.72 * a_i) ** 2 + (lab[darker, 2] - 0.72 * b_i) ** 2
            )
            dark_map.append(int(darker[int(np.argmin(cost))]))
        else:
            dark_map.append(darkest_idx)

        lighter = np.flatnonzero(lab[:, 0] >= L_i + 9.0)
        if lighter.size > 0:
            target_L = min(96.0, L_i + 22.0)
            cost = (lab[lighter, 0] - target_L) ** 2 + 1.35 * (
                (lab[lighter, 1] - 0.80 * a_i) ** 2 + (lab[lighter, 2] - 0.80 * b_i) ** 2
            )
            light_map.append(int(lighter[int(np.argmin(cost))]))
        else:
            light_map.append(lightest_idx)
    return dark_map, light_map


def _auto_ink_rgb(samples_lab: np.ndarray, weights: np.ndarray, lightness: float = 19.0) -> tuple[int, int, int]:
    """Derive a deep, subtly saturated contour ink from the subject's dominant chromatic hue."""
    chroma = np.hypot(samples_lab[:, 1], samples_lab[:, 2])
    usable = (chroma >= 8.0) & (samples_lab[:, 0] >= 18.0) & (samples_lab[:, 0] <= 92.0)
    if not np.any(usable):
        rgb = lab_to_rgb(np.array([[lightness, 1.0, -4.5]], dtype=np.float64))[0]
        return int(rgb[0]), int(rgb[1]), int(rgb[2])
    hue = np.arctan2(samples_lab[usable, 2], samples_lab[usable, 1])
    w = weights[usable] * chroma[usable]
    sectors = np.floor((hue + math.pi) / (2.0 * math.pi) * 12.0).astype(np.int32) % 12
    best_sector = int(np.argmax(np.bincount(sectors, weights=w, minlength=12)))
    pick = sectors == best_sector
    w_s = w[pick]
    mean_hue = math.atan2(float((np.sin(hue[pick]) * w_s).sum()), float((np.cos(hue[pick]) * w_s).sum()))
    mean_c = float((chroma[usable][pick] * w_s).sum() / max(1e-9, float(w_s.sum())))
    ink_c = min(16.0, max(5.0, 0.35 * mean_c))
    rgb = lab_to_rgb(
        np.array([[lightness, ink_c * math.cos(mean_hue), ink_c * math.sin(mean_hue)]], dtype=np.float64)
    )[0]
    return int(rgb[0]), int(rgb[1]), int(rgb[2])


def _kmeans_lab_centers(
    points_lab: np.ndarray,
    weights: np.ndarray,
    k: int,
    fixed_lab: np.ndarray,
    *,
    min_delta_e: float,
    seed: int,
    iters: int = 24,
) -> np.ndarray:
    """Deterministic weighted k-means++ in CIE Lab with perceptual shade spacing."""
    rng = np.random.default_rng(int(seed))
    chroma = np.hypot(points_lab[:, 1], points_lab[:, 2])
    eff_w = weights * (1.0 + 0.014 * chroma)

    if len(fixed_lab) > 0:
        _, min_d = _nearest_lab(points_lab, fixed_lab)
        dist_sq = min_d**2
    else:
        dist_sq = np.full(len(points_lab), np.inf, dtype=np.float64)

    centers: list[np.ndarray] = []
    for _ in range(k):
        score = eff_w if (len(fixed_lab) == 0 and not centers) else eff_w * dist_sq
        total = float(score.sum())
        if total <= 0.0:
            break
        pick = int(rng.choice(len(points_lab), p=score / total))
        c = points_lab[pick].copy()
        centers.append(c)
        d2 = ((points_lab - c) ** 2).sum(axis=1)
        dist_sq = np.minimum(dist_sq, d2)

    if not centers:
        return np.zeros((0, 3), dtype=np.float64)
    learned = np.stack(centers, axis=0)
    offset = len(fixed_lab)
    prev_assign: np.ndarray | None = None

    for _ in range(iters):
        all_c = np.vstack([fixed_lab, learned]) if offset > 0 else learned
        assign, dist = _nearest_lab(points_lab, all_c)
        if prev_assign is not None and np.array_equal(assign, prev_assign):
            break
        prev_assign = assign
        is_learned = assign >= offset
        cl = assign[is_learned] - offset
        mass = np.bincount(cl, weights=weights[is_learned], minlength=len(learned))
        for axis in range(3):
            s = np.bincount(cl, weights=weights[is_learned] * points_lab[is_learned, axis], minlength=len(learned))
            valid = mass > 0
            learned[valid, axis] = s[valid] / mass[valid]
        residual = eff_w * (dist**2)
        for empty_i in np.flatnonzero(mass <= 0):
            far = int(np.argmax(residual))
            if residual[far] <= 0.0:
                break
            learned[empty_i] = points_lab[far]
            residual[far] = 0.0

    # Enforce perceptual shade spacing so redundant twins give room to distinct unserved accents
    if min_delta_e > 0 and len(learned) >= 2:
        for _ in range(min(8, len(learned))):
            all_c = np.vstack([fixed_lab, learned]) if offset > 0 else learned
            assign, dist = _nearest_lab(points_lab, all_c)
            is_learned = assign >= offset
            mass = np.bincount(assign[is_learned] - offset, weights=weights[is_learned], minlength=len(learned))
            diff = learned[:, None, :] - learned[None, :, :]
            pair_d = np.sqrt((diff**2).sum(axis=2))
            np.fill_diagonal(pair_d, np.inf)
            i_min, j_min = np.unravel_index(int(np.argmin(pair_d)), pair_d.shape)
            if pair_d[i_min, j_min] >= min_delta_e:
                break
            keep, drop = (i_min, j_min) if mass[i_min] >= mass[j_min] else (j_min, i_min)
            tot_m = max(1e-9, mass[keep] + mass[drop])
            learned[keep] = (learned[keep] * mass[keep] + learned[drop] * mass[drop]) / tot_m
            outlier_score = (dist > 1.8 * min_delta_e) * eff_w * dist
            if float(outlier_score.max()) > 0.0:
                learned[drop] = points_lab[int(np.argmax(outlier_score))]
            else:
                learned = np.delete(learned, drop, axis=0)
                break
    return learned


def _median_cut_lab_centers(
    points_lab: np.ndarray,
    weights: np.ndarray,
    k: int,
) -> np.ndarray:
    """Deterministic weighted perceptual median-cut in CIE Lab."""
    if len(points_lab) == 0 or k <= 0:
        return np.zeros((0, 3), dtype=np.float64)
    boxes: list[np.ndarray] = [np.arange(len(points_lab), dtype=np.int32)]

    def box_priority(indices: np.ndarray) -> tuple[float, int]:
        if indices.size <= 1:
            return -1.0, 0
        sub = points_lab[indices]
        spans = np.ptp(sub, axis=0)
        axis = int(np.argmax(spans))
        if spans[axis] <= 1e-6:
            return -1.0, axis
        w_sum = float(weights[indices].sum())
        return float(spans[axis] * (w_sum**0.32)), axis

    while len(boxes) < k:
        scored = [(*box_priority(b), idx) for idx, b in enumerate(boxes)]
        best_score, best_axis, best_box_idx = max(scored, key=lambda t: t[0])
        if best_score <= 0.0:
            break
        target = boxes.pop(best_box_idx)
        order = target[np.argsort(points_lab[target, best_axis], kind="stable")]
        cum_w = np.cumsum(weights[order])
        half_w = 0.5 * float(cum_w[-1])
        split = int(np.searchsorted(cum_w, half_w, side="left"))
        split = max(1, min(len(order) - 1, split))
        boxes.append(order[:split])
        boxes.append(order[split:])

    centers = []
    for b in boxes:
        w = weights[b]
        w_sum = max(1e-9, float(w.sum()))
        centers.append((points_lab[b] * w[:, None]).sum(axis=0) / w_sum)
    return np.stack(centers, axis=0)


def extract_palette(
    frames: Sequence[np.ndarray] | np.ndarray,
    *,
    max_colors: int = 16,
    method: str = "kmeans",
    alpha_threshold: int = 128,
    min_delta_e: float = 2.5,
    reserved_colors: Sequence[Any] | None = None,
    seed: int = 0,
) -> dict[str, Any]:
    """Extract a perceptual CIE Lab palette from 1..N RGBA frames (`kmeans` or `median_cut`)."""
    _int_in(max_colors, 2, 256, "max_colors")
    require(method in ("kmeans", "median_cut"), f"Unknown palette method {method!r}; expected kmeans or median_cut")
    _int_in(alpha_threshold, 1, 255, "alpha_threshold")
    _float_in(min_delta_e, 0.0, 40.0, "min_delta_e")

    seq = as_rgba_sequence(frames, min_len=1)
    reserved_rgb: list[tuple[int, int, int]] = []
    seen_res: set[tuple[int, int, int]] = set()
    if reserved_colors:
        for item in reserved_colors:
            c = parse_hex_color(item)
            if c not in seen_res:
                seen_res.add(c)
                reserved_rgb.append(c)
    require(len(reserved_rgb) <= max_colors, f"{len(reserved_rgb)} reserved colors exceed max_colors={max_colors}")

    rgb_chunks = [im[:, :, :3][im[:, :, 3] >= alpha_threshold] for im in seq]
    rgb_chunks = [c for c in rgb_chunks if len(c) > 0]
    require(len(rgb_chunks) > 0, "No foreground pixels at or above alpha_threshold to build palette")
    all_rgb = np.concatenate(rgb_chunks, axis=0)

    packed = _pack_rgb(all_rgb)
    uniq_codes, counts = np.unique(packed, return_counts=True)
    uniq_rgb = _unpack_rgb(uniq_codes)
    uniq_w = counts.astype(np.float64)

    # Compress to 6-bit RGB bins only when distinct 24-bit colors exceed 32k
    if len(uniq_rgb) > 32768:
        bins = _pack_rgb(uniq_rgb >> 2)
        _, inv = np.unique(bins, return_inverse=True)
        mass = np.bincount(inv, weights=uniq_w)
        lab_all = rgb_to_lab(uniq_rgb)
        pts_lab = np.stack([np.bincount(inv, weights=uniq_w * lab_all[:, a]) / mass for a in range(3)], axis=1)
        pts_w = mass
        exact_short_circuit = False
    else:
        pts_lab = rgb_to_lab(uniq_rgb)
        pts_w = uniq_w
        exact_short_circuit = True

    fixed_arr = np.array(reserved_rgb, dtype=np.uint8).reshape(-1, 3)
    fixed_lab = rgb_to_lab(fixed_arr) if len(fixed_arr) > 0 else np.zeros((0, 3), dtype=np.float64)
    room = max_colors - len(fixed_arr)

    learned_rgb = np.zeros((0, 3), dtype=np.uint8)
    if room > 0 and len(pts_lab) > 0:
        work_lab, work_w = pts_lab, pts_w
        work_exact_rgb = uniq_rgb if exact_short_circuit else None
        if len(fixed_lab) > 0 and min_delta_e > 0:
            _, d_fixed = _nearest_lab(work_lab, fixed_lab)
            unserved = d_fixed > min_delta_e
            work_lab = work_lab[unserved]
            work_w = work_w[unserved]
            if work_exact_rgb is not None:
                work_exact_rgb = work_exact_rgb[unserved]

        if len(work_lab) > 0:
            if work_exact_rgb is not None and len(work_exact_rgb) <= room:
                learned_rgb = work_exact_rgb.copy()
            elif method == "kmeans":
                centers_lab = _kmeans_lab_centers(
                    work_lab, work_w, room, fixed_lab, min_delta_e=min_delta_e, seed=seed
                )
                learned_rgb = lab_to_rgb(centers_lab)
            else:
                centers_lab = _median_cut_lab_centers(work_lab, work_w, room)
                learned_rgb = lab_to_rgb(centers_lab)

    if len(learned_rgb) > 0:
        # Sort learned colors dark -> light by CIE L*, with hue tie-breaker
        l_lab = rgb_to_lab(learned_rgb)
        hues = np.arctan2(l_lab[:, 2], l_lab[:, 1])
        learned_rgb = learned_rgb[np.lexsort((hues, l_lab[:, 0]))]
        # Deduplicate exact RGB collisions against reserved and self
        deduped: list[tuple[int, int, int]] = []
        taken = set(reserved_rgb)
        for row in learned_rgb:
            tup = (int(row[0]), int(row[1]), int(row[2]))
            if tup not in taken:
                taken.add(tup)
                deduped.append(tup)
        learned_rgb = np.array(deduped, dtype=np.uint8).reshape(-1, 3)

    final_rgb = np.vstack([fixed_arr, learned_rgb]) if len(fixed_arr) > 0 else learned_rgb
    require(len(final_rgb) >= 1, "Extracted palette is empty")
    dark_map, light_map = _build_shade_maps(final_rgb)
    return {
        "format": PALETTE_FORMAT,
        "method": method,
        "maxColors": int(max_colors),
        "count": int(len(final_rgb)),
        "reservedCount": int(len(fixed_arr)),
        "colors": [[int(c) for c in row] for row in final_rgb],
        "hex": [rgb_to_hex(row) for row in final_rgb],
        "darkMap": dark_map,
        "lightMap": light_map,
    }


def lock_palette(
    frames: Sequence[np.ndarray] | np.ndarray,
    palette: Any,
    *,
    mode: str = "indexed",
    alpha_threshold: int = 128,
    binary_alpha: bool = True,
    hysteresis_delta_e: float = 2.2,
    loop: bool = False,
) -> tuple[list[np.ndarray], dict[str, Any]]:
    """Lock 1..N RGBA frames to a shared palette without cross-frame or cross-clip color shimmer.

    - mode="indexed": snaps opaque pixels to exact palette colors in CIE Lab with temporal
      index & alpha hysteresis so stationary surfaces never flicker across frames or loop seams.
    - mode="chroma": locks CIE Lab (a*, b*) chromaticity toward the nearest palette color while
      preserving smooth HD lightness L* and original alpha.
    """
    require(mode in ("indexed", "chroma"), f"mode must be 'indexed' or 'chroma', got {mode!r}")
    _int_in(alpha_threshold, 1, 255, "alpha_threshold")
    _float_in(hysteresis_delta_e, 0.0, 25.0, "hysteresis_delta_e")

    seq = as_rgba_sequence(frames, min_len=1)
    pal_rgb = coerce_palette_rgb(palette)
    pal_lab = rgb_to_lab(pal_rgb)
    n = len(seq)
    h, w = seq[0].shape[:2]

    if mode == "indexed":
        best_indices: list[np.ndarray] = []
        src_labs: list[np.ndarray] = []
        src_alphas: list[np.ndarray] = []
        raw_deltas: list[np.ndarray] = []

        # Precompute unique color -> nearest palette index across the whole clip at once
        vis_masks = [im[:, :, 3] >= max(1, alpha_threshold - 22) for im in seq]
        vis_rgbs = [im[:, :, :3][m] for im, m in zip(seq, vis_masks) if m.any()]
        if vis_rgbs:
            all_vis = np.concatenate(vis_rgbs, axis=0)
            uniq_codes, _ = np.unique(_pack_rgb(all_vis), return_inverse=True)
            uniq_rgb = _unpack_rgb(uniq_codes)
            uniq_lab = rgb_to_lab(uniq_rgb)
            uniq_best, uniq_de = _nearest_lab(uniq_lab, pal_lab)
        else:
            uniq_codes = np.zeros(0, dtype=np.uint32)
            uniq_lab = np.zeros((0, 3), dtype=np.float64)
            uniq_best = np.zeros(0, dtype=np.int32)
            uniq_de = np.zeros(0, dtype=np.float64)

        for im, mask in zip(seq, vis_masks):
            idx_map = np.full((h, w), -1, dtype=np.int32)
            lab_map = np.zeros((h, w, 3), dtype=np.float32)
            if mask.any() and uniq_codes.size > 0:
                codes = _pack_rgb(im[:, :, :3][mask])
                pos = np.searchsorted(uniq_codes, codes)
                idx_map[mask] = uniq_best[pos]
                lab_map[mask] = uniq_lab[pos].astype(np.float32)
                solid_sub = im[:, :, 3][mask] >= alpha_threshold
                if solid_sub.any():
                    raw_deltas.append(uniq_de[pos][solid_sub])
            best_indices.append(idx_map)
            src_labs.append(lab_map)
            src_alphas.append(im[:, :, 3])

        # Temporal hysteresis pass (warmed up from frame N-1 when loop=True)
        locked_idx = [arr.copy() for arr in best_indices]
        locked_opaque = [a >= alpha_threshold for a in src_alphas]
        held_pixels = 0
        alpha_band_lo = max(1, alpha_threshold - 18)
        alpha_band_hi = min(254, alpha_threshold + 18)

        order = ([n - 1] + list(range(n))) if (loop and n > 1 and hysteresis_delta_e > 0) else list(range(n))
        prev_i: int | None = None
        for cur_i in order:
            cur_alpha = src_alphas[cur_i]
            opaque = cur_alpha >= alpha_threshold
            cur_idx = best_indices[cur_i].copy()
            if prev_i is not None and hysteresis_delta_e > 0:
                prev_op = locked_opaque[prev_i]
                prev_idx = locked_idx[prev_i]
                prev_alpha = src_alphas[prev_i]
                # Alpha hysteresis in ambiguous rim band when pixel is temporally stationary
                ambiguous_alpha = (cur_alpha >= alpha_band_lo) & (cur_alpha <= alpha_band_hi)
                alpha_close = np.abs(cur_alpha.astype(np.int16) - prev_alpha.astype(np.int16)) <= 16
                src_diff_sq = ((src_labs[cur_i] - src_labs[prev_i]) ** 2).sum(axis=2)
                still_surface = alpha_close & (src_diff_sq <= (1.35 * hysteresis_delta_e) ** 2)
                if binary_alpha:
                    opaque = np.where(ambiguous_alpha & still_surface, prev_op, opaque)

                both_op = opaque & prev_op & (prev_idx >= 0) & (cur_idx >= 0)
                differ = both_op & (cur_idx != prev_idx) & still_surface
                if differ.any():
                    ys, xs = np.nonzero(differ)
                    cur_l = src_labs[cur_i][ys, xs].astype(np.float64)
                    d_cur = np.sqrt(((cur_l - pal_lab[cur_idx[ys, xs]]) ** 2).sum(axis=1))
                    d_prev = np.sqrt(((cur_l - pal_lab[prev_idx[ys, xs]]) ** 2).sum(axis=1))
                    keep_prev = (d_prev - d_cur) <= hysteresis_delta_e
                    if keep_prev.any():
                        cur_idx[ys[keep_prev], xs[keep_prev]] = prev_idx[ys[keep_prev], xs[keep_prev]]
                        held_pixels += int(keep_prev.sum())
            cur_idx[~opaque] = -1
            locked_opaque[cur_i] = opaque
            locked_idx[cur_i] = cur_idx
            prev_i = cur_i

        out_frames: list[np.ndarray] = []
        used_indices: set[int] = set()
        for i, im in enumerate(seq):
            canvas = np.zeros((h, w, 4), dtype=np.uint8)
            op = locked_opaque[i] & (locked_idx[i] >= 0)
            if op.any():
                chosen = locked_idx[i][op]
                canvas[op, :3] = pal_rgb[chosen]
                canvas[op, 3] = 255 if binary_alpha else im[op, 3]
                used_indices.update(int(v) for v in np.unique(chosen))
            out_frames.append(canvas)

        # Measure residual index flips on stationary surfaces across consecutive frame pairs
        pairs = [(i - 1, i) for i in range(1, n)] + ([(n - 1, 0)] if (loop and n > 2) else [])
        flips_all: list[int] = []
        flips_stationary: list[int] = []
        for a_i, b_i in pairs:
            both = locked_opaque[a_i] & locked_opaque[b_i]
            changed = both & (locked_idx[a_i] != locked_idx[b_i])
            flips_all.append(int(changed.sum()))
            still = (
                both
                & (np.abs(src_alphas[a_i].astype(np.int16) - src_alphas[b_i].astype(np.int16)) <= 12)
                & (((src_labs[a_i] - src_labs[b_i]) ** 2).sum(axis=2) <= 2.0**2)
            )
            flips_stationary.append(int((changed & still).sum()))

        all_de = np.concatenate(raw_deltas) if raw_deltas else np.zeros(1, dtype=np.float64)
        return out_frames, {
            "mode": "indexed",
            "paletteColors": int(len(pal_rgb)),
            "uniqueColorsUsed": int(len(used_indices)),
            "offPalettePixels": 0,
            "alphaBinary": bool(binary_alpha),
            "meanDeltaE": round(float(all_de.mean()), 3),
            "p95DeltaE": round(float(np.percentile(all_de, 95)), 3),
            "temporalHeldPixels": int(held_pixels),
            "indexFlipsPerPair": round(float(np.mean(flips_all)) if flips_all else 0.0, 2),
            "stationaryFlickerPerPair": round(float(np.mean(flips_stationary)) if flips_stationary else 0.0, 2),
        }

    # mode == "chroma": lock (a*, b*) toward palette while keeping L* shading and original alpha
    locked_labs: list[np.ndarray] = []
    shifts: list[float] = []
    for im in seq:
        vis = im[:, :, 3] > HYGIENE_FLOOR
        lab = np.zeros((h, w, 3), dtype=np.float64)
        if vis.any():
            pts = rgb_to_lab(im[:, :, :3][vis])
            near_i, dist = _nearest_lab(pts, pal_lab)
            pull = np.clip((18.0 - dist) / 14.0, 0.0, 1.0) * 0.72
            orig_ab = pts[:, 1:].copy()
            pts[:, 1:] = orig_ab + pull[:, None] * (pal_lab[near_i, 1:] - orig_ab)
            shifts.append(float(np.sqrt(((pts[:, 1:] - orig_ab) ** 2).sum(axis=1)).mean()))
            lab[vis] = pts
        locked_labs.append(lab)

    # Temporal chroma stabilization on stationary pixels
    held_px = 0
    if n > 1 and hysteresis_delta_e > 0:
        order = ([n - 1] + list(range(n))) if loop else list(range(n))
        prev_i = None
        for cur_i in order:
            if prev_i is not None:
                a0, a1 = seq[prev_i][:, :, 3], seq[cur_i][:, :, 3]
                still = (
                    (a0 >= alpha_threshold)
                    & (a1 >= alpha_threshold)
                    & (np.abs(a0.astype(np.int16) - a1.astype(np.int16)) <= 12)
                    & (((locked_labs[cur_i] - locked_labs[prev_i]) ** 2).sum(axis=2) <= (1.8 * hysteresis_delta_e) ** 2)
                )
                if still.any():
                    locked_labs[cur_i][still, 1:] = (
                        0.5 * locked_labs[cur_i][still, 1:] + 0.5 * locked_labs[prev_i][still, 1:]
                    )
                    held_px += int(still.sum())
            prev_i = cur_i

    out_frames = []
    for im, lab in zip(seq, locked_labs):
        res = im.copy()
        res[res[:, :, 3] <= HYGIENE_FLOOR] = 0
        vis = res[:, :, 3] > HYGIENE_FLOOR
        if vis.any():
            res[vis, :3] = lab_to_rgb(lab[vis])
            if binary_alpha:
                op = res[:, :, 3] >= alpha_threshold
                res[op, 3] = 255
                res[~op] = 0
        out_frames.append(res)

    return out_frames, {
        "mode": "chroma",
        "paletteColors": int(len(pal_rgb)),
        "alphaBinary": bool(binary_alpha),
        "meanChromaShift": round(float(np.mean(shifts)) if shifts else 0.0, 4),
        "temporalHeldPixels": int(held_px),
    }


def _measure_solid_body(rgba: np.ndarray, threshold: int = SOLID_ALPHA) -> dict[str, Any] | None:
    mask = rgba[:, :, 3] >= threshold
    row_counts = mask.sum(axis=1)
    valid_rows = np.flatnonzero(row_counts >= 2)
    if valid_rows.size == 0:
        valid_rows = np.flatnonzero(row_counts > 0)
        if valid_rows.size == 0:
            return None
    top = int(valid_rows[0])
    bottom = int(valid_rows[-1]) + 1
    ys, xs = np.nonzero(mask)
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    bh = max(1, bottom - top)
    t0 = top + int(round(0.25 * bh))
    t1 = max(t0 + 1, top + int(round(0.75 * bh)))
    trunk = mask[t0:t1, :]
    trunk_cx = float(np.nonzero(trunk)[1].mean() + 0.5) if trunk.any() else float(xs.mean() + 0.5)
    return {
        "x0": x0,
        "y0": top,
        "x1": x1,
        "y1": bottom,
        "width": x1 - x0,
        "height": bh,
        "area": int(xs.size),
        "trunkCx": trunk_cx,
        "footY": float(bottom),
    }


def _crisp_supersample_reduce(
    frame_rgba: np.ndarray,
    grid_w: int,
    grid_h: int,
    scale: float,
    anchor_src: tuple[float, float],
    anchor_grid: tuple[int, int],
    *,
    alpha_threshold: int,
    preserve_details: bool,
    sub_factor: int = 4,
) -> np.ndarray:
    """Downsample high-res RGBA onto a pinned logical grid via 4x4 sub-pixel detail-preserving voting."""
    sub_w, sub_h = grid_w * sub_factor, grid_h * sub_factor
    sub_scale = scale * sub_factor
    tx = anchor_grid[0] * sub_factor - anchor_src[0] * sub_scale
    ty = anchor_grid[1] * sub_factor - anchor_src[1] * sub_scale

    pm = premul_f32(frame_rgba)
    # Pre-filter with box area resize before sub-pixel translation when downscaling significantly
    if sub_scale < 0.85:
        inter_w = max(2, round_half_up(frame_rgba.shape[1] * sub_scale))
        inter_h = max(2, round_half_up(frame_rgba.shape[0] * sub_scale))
        rx = inter_w / float(frame_rgba.shape[1])
        ry = inter_h / float(frame_rgba.shape[0])
        pm_small = cv.resize(pm, (inter_w, inter_h), interpolation=cv.INTER_AREA)
        mat = np.array(
            [
                [sub_scale / rx, 0.0, tx],
                [0.0, sub_scale / ry, ty],
            ],
            dtype=np.float32,
        )
        warped_pm = cv.warpAffine(
            pm_small, mat, (sub_w, sub_h), flags=cv.INTER_LINEAR, borderMode=cv.BORDER_CONSTANT
        )
    else:
        mat = np.array([[sub_scale, 0.0, tx], [0.0, sub_scale, ty]], dtype=np.float32)
        warped_pm = cv.warpAffine(
            pm, mat, (sub_w, sub_h), flags=cv.INTER_AREA, borderMode=cv.BORDER_CONSTANT
        )

    sub_rgba = straight_u8(warped_pm)
    blocks = sub_rgba.reshape(grid_h, sub_factor, grid_w, sub_factor, 4).transpose(0, 2, 1, 3, 4)
    flat_blocks = blocks.reshape(grid_h * grid_w, sub_factor * sub_factor, 4)

    mean_alpha = flat_blocks[:, :, 3].mean(axis=1)
    out = np.zeros((grid_h * grid_w, 4), dtype=np.uint8)
    active = np.flatnonzero(mean_alpha >= max(12.0, alpha_threshold - 24.0))
    if active.size == 0:
        return out.reshape(grid_h, grid_w, 4)

    sub_blocks = flat_blocks[active]
    sub_a = sub_blocks[:, :, 3].astype(np.float32)
    valid_sub = sub_a >= 64.0
    # Weighted mean baseline color for all active cells
    w_sum = np.maximum(sub_a.sum(axis=1, keepdims=True), 1.0)
    mean_rgb = np.clip(
        np.rint((sub_blocks[:, :, :3].astype(np.float32) * sub_a[:, :, None]).sum(axis=1) / w_sum),
        0,
        255,
    ).astype(np.uint8)

    if preserve_details:
        # 2-cluster luma split inside cells with strong local contrast (preserves eyes, seams & crisp dark lines)
        luma = (
            0.299 * sub_blocks[:, :, 0].astype(np.float32)
            + 0.587 * sub_blocks[:, :, 1].astype(np.float32)
            + 0.114 * sub_blocks[:, :, 2].astype(np.float32)
        )
        luma_valid = np.where(valid_sub, luma, np.nan)
        valid_counts = valid_sub.sum(axis=1)
        multi = valid_counts >= 4
        if np.any(multi):
            m_idx = np.flatnonzero(multi)
            lv = luma_valid[m_idx]
            lo_l = np.nanmin(lv, axis=1)
            hi_l = np.nanmax(lv, axis=1)
            contrasty = (hi_l - lo_l) >= 30.0
            if np.any(contrasty):
                c_idx = m_idx[contrasty]
                c_rgb = sub_blocks[c_idx, :, :3].astype(np.float32)
                c_val = valid_sub[c_idx]
                c_luma = luma[c_idx]
                mid = 0.5 * (lo_l[contrasty] + hi_l[contrasty])[:, None]
                dark_grp = c_val & (c_luma <= mid)
                light_grp = c_val & (c_luma > mid)
                n_dark = dark_grp.sum(axis=1)
                n_light = light_grp.sum(axis=1)
                n_tot = np.maximum(n_dark + n_light, 1)
                dark_share = n_dark / n_tot

                dark_col = (c_rgb * dark_grp[:, :, None]).sum(axis=1) / np.maximum(n_dark[:, None], 1)
                light_col = (c_rgb * light_grp[:, :, None]).sum(axis=1) / np.maximum(n_light[:, None], 1)
                dark_l = 0.299 * dark_col[:, 0] + 0.587 * dark_col[:, 1] + 0.114 * dark_col[:, 2]
                light_l = 0.299 * light_col[:, 0] + 0.587 * light_col[:, 1] + 0.114 * light_col[:, 2]
                # Dark detail cluster (lines/pupils) wins from >= 34% coverage if distinctly darker; else majority cluster wins!
                pick_dark = (dark_share > 0.5) | ((dark_share >= 0.34) & ((light_l - dark_l) >= 36.0))
                chosen = np.where(pick_dark[:, None], dark_col, light_col)
                mean_rgb[c_idx] = np.clip(np.rint(chosen), 0, 255).astype(np.uint8)

    out[active, :3] = mean_rgb
    out[active, 3] = np.clip(np.rint(mean_alpha[active]), 0, 255).astype(np.uint8)
    return out.reshape(grid_h, grid_w, 4)


def _clean_pixel_orphans(
    rgba: np.ndarray,
    pal_rgb: np.ndarray,
    pal_lab: np.ndarray,
    *,
    passes: int = 2,
    feature_delta_e: float = 21.0,
) -> tuple[np.ndarray, int]:
    """Clean isolated 1px noise islands, 1px pinholes, and low-contrast body speckles while keeping eyes/accents."""
    out = rgba.copy()
    h, w = out.shape[:2]
    changed_total = 0

    # 1. Fill single-pixel transparent pinholes surrounded on all 4 sides by opaque pixels
    op = out[:, :, 3] > 0
    if h >= 3 and w >= 3:
        hole = (~op[1:-1, 1:-1]) & op[:-2, 1:-1] & op[2:, 1:-1] & op[1:-1, :-2] & op[1:-1, 2:]
        if hole.any():
            ys, xs = np.nonzero(hole)
            for y, x in zip(ys + 1, xs + 1):
                nbs = [tuple(int(v) for v in out[ny, nx, :3]) for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1))]
                winner = max(set(nbs), key=nbs.count)
                out[y, x] = (*winner, 255)
                changed_total += 1

    # 2. Drop isolated 1px detached islands outside the main silhouette
    op = out[:, :, 3] > 0
    pad_op = np.pad(op, 1, constant_values=False)
    has_nb4 = pad_op[:-2, 1:-1] | pad_op[2:, 1:-1] | pad_op[1:-1, :-2] | pad_op[1:-1, 2:]
    islands = op & (~has_nb4)
    if islands.any():
        out[islands] = 0
        changed_total += int(islands.sum())

    # 3. Map opaque pixels to palette indices and merge low-contrast single-pixel speckles
    op = out[:, :, 3] > 0
    if not op.any():
        return out, changed_total
    pal_codes = _pack_rgb(pal_rgb)
    order = np.argsort(pal_codes)
    sorted_codes = pal_codes[order]
    idx_map = np.full((h, w), -1, dtype=np.int32)
    pix_codes = _pack_rgb(out[:, :, :3][op])
    pos = np.minimum(np.searchsorted(sorted_codes, pix_codes), len(sorted_codes) - 1)
    idx_map[op] = order[pos]

    for _ in range(passes):
        padded = np.pad(idx_map, 1, constant_values=-2)
        nbs = np.stack([padded[1:-1, 2:], padded[1:-1, :-2], padded[2:, 1:-1], padded[:-2, 1:-1]], axis=0)
        agree = np.stack([np.where(nbs[j] >= 0, (nbs == nbs[j]).sum(axis=0), 0) for j in range(4)], axis=0)
        best_slot = np.argmax(agree, axis=0)
        best_idx = np.take_along_axis(nbs, best_slot[None, :, :], axis=0)[0]
        interior_lone = (
            (idx_map >= 0)
            & (~np.any(nbs < 0, axis=0))
            & (~np.any(nbs == idx_map[None, :, :], axis=0))
            & (agree.max(axis=0) >= 2)
            & (best_idx >= 0)
        )
        if not interior_lone.any():
            break
        ys, xs = np.nonzero(interior_lone)
        cur_lab = pal_lab[idx_map[ys, xs]]
        rep_lab = pal_lab[best_idx[ys, xs]]
        de = np.sqrt(((cur_lab - rep_lab) ** 2).sum(axis=1))
        dl = np.abs(cur_lab[:, 0] - rep_lab[:, 0])
        replace_mask = (de < feature_delta_e) & (dl < 17.5)
        if not replace_mask.any():
            break
        ry, rx = ys[replace_mask], xs[replace_mask]
        idx_map[ry, rx] = best_idx[ry, rx]
        out[ry, rx, :3] = pal_rgb[idx_map[ry, rx]]
        changed_total += int(replace_mask.sum())

    return out, changed_total


def _apply_pixel_contour(
    rgba: np.ndarray,
    pal_rgb: np.ndarray,
    dark_map: Sequence[int],
    *,
    outline: str,
    fixed_ink_idx: int | None = None,
) -> tuple[np.ndarray, int]:
    """Add a clean 1px 4-connected exterior dark/selective contour locked strictly to the palette."""
    if outline == "none":
        return rgba, 0
    out = rgba.copy()
    op = out[:, :, 3] > 0
    if not op.any():
        return out, 0
    h, w = op.shape
    pad_op = np.pad(op, 1, constant_values=False)
    dilated4 = pad_op[:-2, 1:-1] | pad_op[2:, 1:-1] | pad_op[1:-1, :-2] | pad_op[1:-1, 2:]
    ring = dilated4 & (~op)
    if not ring.any():
        return out, 0

    pal_lab = rgb_to_lab(pal_rgb)
    darkest_idx = int(np.argmin(pal_lab[:, 0]))
    if outline in ("dark", "auto") or outline.startswith("#"):
        ink_idx = darkest_idx if fixed_ink_idx is None else fixed_ink_idx
        out[ring, :3] = pal_rgb[ink_idx]
        out[ring, 3] = 255
        return out, int(ring.sum())

    # Selective outline: each exterior contour pixel takes dark_map[darkest adjacent body pixel]
    pal_codes = _pack_rgb(pal_rgb)
    order = np.argsort(pal_codes)
    sorted_codes = pal_codes[order]
    idx_map = np.full((h, w), -1, dtype=np.int32)
    pos = np.minimum(np.searchsorted(sorted_codes, _pack_rgb(out[:, :, :3][op])), len(sorted_codes) - 1)
    idx_map[op] = order[pos]

    pad_idx = np.pad(idx_map, 1, constant_values=-1)
    nbs = np.stack([pad_idx[:-2, 1:-1], pad_idx[2:, 1:-1], pad_idx[1:-1, :-2], pad_idx[1:-1, 2:]], axis=0)
    ys, xs = np.nonzero(ring)
    ring_nbs = nbs[:, ys, xs]  # (4, M)
    l_vals = np.where(ring_nbs >= 0, pal_lab[np.clip(ring_nbs, 0, len(pal_rgb) - 1), 0], np.inf)
    darkest_nb_slot = np.argmin(l_vals, axis=0)
    base_idx = ring_nbs[darkest_nb_slot, np.arange(len(ys))]
    dark_arr = np.asarray(dark_map, dtype=np.int32)
    chosen_idx = dark_arr[np.clip(base_idx, 0, len(pal_rgb) - 1)]
    # Ensure selective contour always reads as a crisp boundary (L* <= 42 when darker shade exists)
    too_bright = pal_lab[chosen_idx, 0] > 42.0
    if np.any(too_bright) and pal_lab[darkest_idx, 0] <= 42.0:
        chosen_idx = np.where(too_bright, darkest_idx, chosen_idx)
    out[ys, xs, :3] = pal_rgb[chosen_idx]
    out[ys, xs, 3] = 255
    return out, int(len(ys))


def pixelize_clip(
    frames: Sequence[np.ndarray] | np.ndarray,
    *,
    grid_height: int | None = 64,
    pixel_size: float | None = None,
    height_basis: str = "subject",
    pivot: Sequence[float] = (0.5, 0.94),
    palette: Any | None = None,
    max_colors: int = 16,
    palette_method: str = "kmeans",
    outline: str = "selective",
    alpha_threshold: int = 116,
    hysteresis: float = 2.2,
    stabilize_grid: bool = True,
    preserve_details: bool = True,
    clean_orphans: bool = True,
    upscale: int = 1,
    loop: bool = False,
    seed: int = 0,
) -> tuple[list[np.ndarray], dict[str, Any]]:
    """Convert high-res painted/AI RGBA frames into crisp, palette-locked Hi-Bit pixel-art sprites."""
    require(
        (grid_height is not None) ^ (pixel_size is not None),
        "Specify exactly one of grid_height or pixel_size (set grid_height=None when using pixel_size)",
    )
    require(height_basis in ("subject", "canvas"), "height_basis must be 'subject' or 'canvas'")
    require(
        outline in ("selective", "dark", "auto", "none") or (isinstance(outline, str) and outline.startswith("#")),
        f"Unsupported outline mode {outline!r}; expected selective, dark, auto, none, or #RRGGBB",
    )
    _int_in(max_colors, 2, 256, "max_colors")
    _int_in(alpha_threshold, 16, 240, "alpha_threshold")
    _int_in(upscale, 1, 16, "upscale")

    seq = as_rgba_sequence(frames, min_len=1)
    piv = _norm_pivot(pivot)
    src_h, src_w = seq[0].shape[:2]
    bodies = [_measure_solid_body(im, SOLID_ALPHA) for im in seq]
    valid_bodies = [b for b in bodies if b is not None]
    require(len(valid_bodies) > 0, "Clip contains no solid foreground pixels (alpha >= 127)")

    has_outline = outline != "none"
    outline_pad = 1 if has_outline else 0

    if pixel_size is not None:
        ps = _float_in(pixel_size, 0.5, 256.0, "pixel_size")
        scale = 1.0 / ps
    else:
        gh = _int_in(grid_height, 8, 512, "grid_height")
        if height_basis == "canvas":
            scale = max(4, gh - 2 * outline_pad) / float(src_h)
        else:
            rest_h = float(np.median([b["height"] for b in valid_bodies]))
            body_target = max(4, gh - 2 * outline_pad)
            scale = body_target / max(1.0, rest_h)

    # Determine shared union box across all frames and pin source pivot to an exact integer grid point
    ux0 = min(b["x0"] for b in valid_bodies)
    uy0 = min(b["y0"] for b in valid_bodies)
    ux1 = max(b["x1"] for b in valid_bodies)
    uy1 = max(b["y1"] for b in valid_bodies)
    piv_src_x = piv[0] * src_w
    piv_src_y = piv[1] * src_h

    margin = 2 + outline_pad
    if pixel_size is None and height_basis == "canvas":
        grid_h_out = int(grid_height)
        grid_w_out = max(4, round_half_up(src_w * (grid_h_out / float(src_h))))
        anchor_gx = round_half_up(piv[0] * grid_w_out)
        anchor_gy = round_half_up(piv[1] * grid_h_out)
    else:
        left_cells = max(margin, int(math.ceil((piv_src_x - ux0) * scale)) + margin)
        right_cells = max(margin, int(math.ceil((ux1 - piv_src_x) * scale)) + margin)
        top_cells = max(margin, int(math.ceil((piv_src_y - uy0) * scale)) + margin)
        bot_cells = max(margin, int(math.ceil((uy1 - piv_src_y) * scale)) + margin)
        grid_w_out = left_cells + right_cells
        grid_h_out = top_cells + bot_cells
        anchor_gx = left_cells
        anchor_gy = top_cells

    # Sub-pixel CoM / trunk micro-jitter stabilization (suppresses < 0.45 logical px frame jitter)
    jitter_offsets: list[tuple[float, float]] = [(0.0, 0.0)] * len(seq)
    stabilized_frames = 0
    if stabilize_grid and len(seq) >= 3:
        cx_arr = np.array([b["trunkCx"] if b else piv_src_x for b in bodies], dtype=np.float64)
        fy_arr = np.array([b["footY"] if b else piv_src_y for b in bodies], dtype=np.float64)
        n = len(seq)
        jitter_cap_src = 0.45 / max(scale, 1e-6)
        new_offsets: list[tuple[float, float]] = []
        for i in range(n):
            if loop:
                i_prev, i_next = (i - 1) % n, (i + 1) % n
            else:
                i_prev, i_next = max(0, i - 1), min(n - 1, i + 1)
            smooth_cx = 0.25 * cx_arr[i_prev] + 0.50 * cx_arr[i] + 0.25 * cx_arr[i_next]
            smooth_fy = 0.25 * fy_arr[i_prev] + 0.50 * fy_arr[i] + 0.25 * fy_arr[i_next]
            dx = cx_arr[i] - smooth_cx
            dy = fy_arr[i] - smooth_fy
            jx = dx if abs(dx) <= jitter_cap_src else 0.0
            jy = dy if abs(dy) <= jitter_cap_src else 0.0
            if abs(jx) > 1e-4 or abs(jy) > 1e-4:
                stabilized_frames += 1
            new_offsets.append((jx, jy))
        jitter_offsets = new_offsets

    # Step 1: Crisp 4x4 supersampled downscaling onto the shared logical grid
    reduced_frames: list[np.ndarray] = []
    for im, (jx, jy) in zip(seq, jitter_offsets):
        red = _crisp_supersample_reduce(
            im,
            grid_w_out,
            grid_h_out,
            scale,
            (piv_src_x + jx, piv_src_y + jy),
            (anchor_gx, anchor_gy),
            alpha_threshold=alpha_threshold,
            preserve_details=preserve_details,
        )
        reduced_frames.append(red)

    # Step 2: Build or adopt locked palette (reserving contour ink within max_colors when needed)
    fixed_ink_idx: int | None = None
    if palette is not None:
        pal_rgb = coerce_palette_rgb(palette)
        dark_map, light_map = _build_shade_maps(pal_rgb)
        pal_doc = {
            "format": PALETTE_FORMAT,
            "method": "locked_external",
            "maxColors": int(len(pal_rgb)),
            "count": int(len(pal_rgb)),
            "reservedCount": int(len(pal_rgb)),
            "colors": [[int(c) for c in row] for row in pal_rgb],
            "hex": [rgb_to_hex(row) for row in pal_rgb],
            "darkMap": dark_map,
            "lightMap": light_map,
        }
        if outline.startswith("#"):
            target_ink = rgb_to_lab(np.array([parse_hex_color(outline)], dtype=np.uint8))
            near_idx, _ = _nearest_lab(target_ink, rgb_to_lab(pal_rgb))
            fixed_ink_idx = int(near_idx[0])
    else:
        reserved: list[tuple[int, int, int]] = []
        # Gather crisp reduced opaque samples for ink & palette learning
        sample_rgbs = [f[:, :, :3][f[:, :, 3] >= alpha_threshold] for f in reduced_frames]
        sample_rgbs = [s for s in sample_rgbs if len(s) > 0]
        require(len(sample_rgbs) > 0, "Downsampled frames have no pixels above alpha_threshold")
        cat_rgb = np.concatenate(sample_rgbs, axis=0)
        cat_lab = rgb_to_lab(cat_rgb)

        if outline.startswith("#"):
            reserved.append(parse_hex_color(outline))
        elif outline in ("auto", "selective", "dark"):
            # Ensure at least one rich dark contour shade exists inside max_colors
            if outline == "auto" or float(np.percentile(cat_lab[:, 0], 3)) > 28.0:
                reserved.append(_auto_ink_rgb(cat_lab, np.ones(len(cat_lab), dtype=np.float64)))

        pal_doc = extract_palette(
            reduced_frames,
            max_colors=max_colors,
            method=palette_method,
            alpha_threshold=alpha_threshold,
            reserved_colors=reserved if reserved else None,
            seed=seed,
        )
        pal_rgb = coerce_palette_rgb(pal_doc)
        dark_map = pal_doc["darkMap"]
        if reserved:
            fixed_ink_idx = 0

    # Step 3: Cross-frame temporal-hysteresis palette locking + binary alpha snap
    locked_frames, lock_report = lock_palette(
        reduced_frames,
        pal_rgb,
        mode="indexed",
        alpha_threshold=alpha_threshold,
        binary_alpha=True,
        hysteresis_delta_e=hysteresis,
        loop=loop,
    )

    # Step 4: Orphan/speckle cleanup (protecting high-contrast features) + 1px contour preservation
    pal_lab = rgb_to_lab(pal_rgb)
    logical_frames: list[np.ndarray] = []
    orphans_cleaned = 0
    contour_pixels = 0
    for frm in locked_frames:
        work = frm
        if clean_orphans:
            work, cleaned = _clean_pixel_orphans(work, pal_rgb, pal_lab)
            orphans_cleaned += cleaned
        if has_outline:
            work, c_px = _apply_pixel_contour(
                work, pal_rgb, dark_map, outline=outline, fixed_ink_idx=fixed_ink_idx
            )
            contour_pixels += c_px
        logical_frames.append(work)

    # Step 5: Optional integer nearest-neighbor display upscale
    if upscale > 1:
        output_frames = [
            np.repeat(np.repeat(frm, upscale, axis=0), upscale, axis=1) for frm in logical_frames
        ]
    else:
        output_frames = logical_frames

    # Verify strict palette & binary alpha invariants
    used_codes: set[int] = set()
    for frm in logical_frames:
        op = frm[:, :, 3] > 0
        if op.any():
            used_codes.update(int(c) for c in np.unique(_pack_rgb(frm[:, :, :3][op])))
    pal_code_set = set(int(c) for c in _pack_rgb(pal_rgb))
    off_pal = len(used_codes - pal_code_set)
    logical_pivot = [
        round(min(1.0, max(0.0, (anchor_gx + 0.5) / max(1, grid_w_out))), 6),
        round(min(1.0, max(0.0, (anchor_gy + outline_pad) / max(1, grid_h_out))), 6),
    ]

    report = {
        "sourceSize": [int(src_w), int(src_h)],
        "logicalSize": [int(grid_w_out), int(grid_h_out)],
        "outputSize": [int(output_frames[0].shape[1]), int(output_frames[0].shape[0])],
        "upscale": int(upscale),
        "scale": round(float(scale), 6),
        "logicalPivot": logical_pivot,
        "anchorGrid": [int(anchor_gx), int(anchor_gy)],
        "outline": outline,
        "alphaThreshold": int(alpha_threshold),
        "alphaBinary": True,
        "stabilizedFrames": int(stabilized_frames),
        "orphansCleaned": int(orphans_cleaned),
        "contourPixels": int(contour_pixels),
        "uniqueColorsUsed": int(len(used_codes)),
        "offPaletteColors": int(off_pal),
        "palette": pal_doc,
        "locking": lock_report,
    }
    return output_frames, report


# ---------------------------------------------------------------------------
# Subsystem 2: Automatic Sprite Loop Selection & Action Retiming
# ---------------------------------------------------------------------------


def _loop_features(
    seq: Sequence[np.ndarray],
    *,
    kind: str,
    drift_registration: bool,
) -> dict[str, Any]:
    """Compute drift-stabilized premultiplied-RGB + lower-limb gradient + silhouette features."""
    n = len(seq)
    h, w = seq[0].shape[:2]
    boxes = np.zeros((n, 4), dtype=np.float64)
    cxs = np.zeros(n, dtype=np.float64)
    grounds = np.zeros(n, dtype=np.float64)
    areas = np.zeros(n, dtype=np.float64)

    for i, im in enumerate(seq):
        mask = im[:, :, 3] > GEOM_ALPHA
        require(bool(mask.any()), f"Frame {i} has no foreground pixels (alpha > {GEOM_ALPHA})")
        ys, xs = np.nonzero(mask)
        boxes[i] = [float(xs.min()), float(ys.min()), float(xs.max() + 1), float(ys.max() + 1)]
        cxs[i] = float(xs.mean() + 0.5)
        grounds[i] = float(np.percentile(ys, 99.0) + 1.0)
        areas[i] = float(xs.size)

    if drift_registration and n >= 4:
        t = np.arange(n, dtype=np.float64)
        trend_x = np.polyval(np.polyfit(t, cxs, 1), t)
        trend_y = np.polyval(np.polyfit(t, grounds, 1), t)
        sx = np.rint(trend_x - trend_x.mean()).astype(np.int32)
        sy = np.rint(trend_y - trend_y.mean()).astype(np.int32)
    else:
        sx = np.zeros(n, dtype=np.int32)
        sy = np.zeros(n, dtype=np.int32)

    ux0 = int(np.min(boxes[:, 0] - sx)) - 2
    uy0 = int(np.min(boxes[:, 1] - sy)) - 2
    ux1 = int(np.max(boxes[:, 2] - sx)) + 2
    uy1 = int(np.max(boxes[:, 3] - sy)) + 2
    uw, uh = max(4, ux1 - ux0), max(4, uy1 - uy0)

    target_side = 80 if kind in ("gait", "walk", "run") else 96
    f_scale = min(1.0, target_side / float(max(uw, uh)))
    gw = max(8, round_half_up(uw * f_scale))
    gh = max(8, round_half_up(uh * f_scale))
    legs_y0 = int(round(0.55 * gh))

    rgb_vecs: list[np.ndarray] = []
    sil_vecs: list[np.ndarray] = []
    raw_steps255: list[float] = []
    prev_unshifted: np.ndarray | None = None

    for i, im in enumerate(seq):
        pm = premul_f32(im) / 255.0
        # Unshifted union crop for exact duplicate/hold frame measurement
        cx0, cy0 = max(0, ux0), max(0, uy0)
        cx1, cy1 = min(w, ux1), min(h, uy1)
        unshifted = np.zeros((uh, uw, 4), dtype=np.float32)
        if cx1 > cx0 and cy1 > cy0:
            unshifted[cy0 - uy0 : cy1 - uy0, cx0 - ux0 : cx1 - ux0] = pm[cy0:cy1, cx0:cx1]
        small_unshifted = cv.resize(unshifted, (gw, gh), interpolation=cv.INTER_AREA)
        if prev_unshifted is not None:
            raw_steps255.append(float(np.abs(small_unshifted - prev_unshifted).mean() * 255.0))
        prev_unshifted = small_unshifted

        # Drift-registered crop for periodicity & seam matching
        bx0, by0 = ux0 + int(sx[i]), uy0 + int(sy[i])
        bx1, by1 = ux1 + int(sx[i]), uy1 + int(sy[i])
        shifted = np.zeros((uh, uw, 4), dtype=np.float32)
        ix0, iy0 = max(0, bx0), max(0, by0)
        ix1, iy1 = min(w, bx1), min(h, by1)
        if ix1 > ix0 and iy1 > iy0:
            shifted[iy0 - by0 : iy1 - by0, ix0 - bx0 : ix1 - bx0] = pm[iy0:iy1, ix0:ix1]
        g = cv.resize(shifted, (gw, gh), interpolation=cv.INTER_AREA)
        luma = 0.299 * g[:, :, 0] + 0.587 * g[:, :, 1] + 0.114 * g[:, :, 2]
        gy, gx = np.gradient(luma)
        grad = np.hypot(gx, gy)

        if kind in ("gait", "walk", "run"):
            legs = g[legs_y0:, :, :]
            legs_grad = grad[legs_y0:, :]
            vec = np.concatenate(
                [
                    g.ravel() / max(1, 4 * g.size),
                    legs.ravel() * (2.0 / max(1, 4 * legs.size)),
                    legs_grad.ravel() / max(1, 4 * legs_grad.size),
                ]
            )
            s_vec = np.concatenate(
                [
                    g[:, :, 3].ravel() / max(1, 3 * g[:, :, 3].size),
                    legs[:, :, 3].ravel() * (2.0 / max(1, 3 * legs[:, :, 3].size)),
                ]
            )
        else:
            vec = np.concatenate([g.ravel() / max(1, 2 * g.size), grad.ravel() / max(1, 2 * grad.size)])
            s_vec = g[:, :, 3].ravel() / max(1, g[:, :, 3].size)

        rgb_vecs.append(vec.astype(np.float64))
        sil_vecs.append(s_vec.astype(np.float64))

    heights = boxes[:, 3] - boxes[:, 1]
    return {
        "rgb": np.stack(rgb_vecs, axis=0),
        "sil": np.stack(sil_vecs, axis=0),
        "steps255": np.array(raw_steps255, dtype=np.float64),
        "cxs": cxs,
        "grounds": grounds,
        "areas": areas,
        "bodyHeight": float(np.median(heights)),
    }


def _pairwise_l1(mat: np.ndarray) -> np.ndarray:
    n = len(mat)
    out = np.zeros((n, n), dtype=np.float64)
    for i in range(n - 1):
        d = np.abs(mat[i + 1 :] - mat[i]).sum(axis=1)
        out[i, i + 1 :] = d
        out[i + 1 :, i] = d
    return out


def _parabolic_min(profile: np.ndarray, lag: int) -> tuple[float, float]:
    if lag <= 1 or lag + 1 >= len(profile):
        return float(lag), float(profile[lag])
    a, b, c = profile[lag - 1], profile[lag], profile[lag + 1]
    if not (np.isfinite(a) and np.isfinite(b) and np.isfinite(c)):
        return float(lag), float(b)
    den = a - 2.0 * b + c
    if den <= 1e-12:
        return float(lag), float(b)
    delta = 0.5 * (a - c) / den
    return float(lag + delta), float(b - 0.25 * (a - c) * delta)


def select_loop(
    frames: Sequence[np.ndarray] | np.ndarray,
    *,
    fps: float = 12.0,
    kind: str = "auto",
    min_frames: int | None = None,
    max_frames: int | None = None,
    dedupe_threshold: float = 1.2,
    drift_registration: bool = True,
    hz: int = 60,
) -> dict[str, Any]:
    """Automatically select the seamless loop window `[start, end)` with hold-frame deduplication.

    Combines premultiplied-RGB + lower-limb lag periodicity, silhouette half-stride mirror-step
    verification, pose & velocity seam closure, and near-identical hold deduplication.
    """
    require(
        kind in ("auto", "gait", "walk", "run", "idle", "hover"),
        f"Unsupported loop kind {kind!r}",
    )
    rate = _float_in(fps, 1.0, 240.0, "fps")
    _float_in(dedupe_threshold, 0.0, 32.0, "dedupe_threshold")
    _int_in(hz, 1, 240, "hz")

    seq = as_rgba_sequence(frames, min_len=4)
    n = len(seq)

    probe_kind = "gait" if kind in ("auto", "gait", "walk", "run") else kind
    feats = _loop_features(seq, kind=probe_kind, drift_registration=drift_registration and probe_kind == "gait")
    D_rgb = _pairwise_l1(feats["rgb"])
    D_sil = _pairwise_l1(feats["sil"])
    vel_vecs = np.diff(feats["rgb"], axis=0)
    D_vel = _pairwise_l1(vel_vecs) if len(vel_vecs) >= 2 else np.zeros((1, 1), dtype=np.float64)

    # 1. Detect near-identical hold frames
    steps255 = feats["steps255"]
    holds = np.zeros(n, dtype=bool)
    if dedupe_threshold > 0.0 and len(steps255) >= 2:
        padded = np.concatenate([[0.0], steps255, [0.0]])
        nb_max = np.maximum(padded[:-2], padded[2:])
        p75 = float(np.percentile(steps255, 75))
        holds[1:] = (steps255 <= dedupe_threshold) & (steps255 < 0.42 * np.maximum(nb_max, p75))

    adj_steps = np.diagonal(D_rgb, 1)
    moving = adj_steps[(~holds[1:]) & (adj_steps > 1e-12)]
    require(len(moving) > 0, "Clip is completely static; cannot extract an animated loop")
    step_med = float(np.median(moving))

    # 2. Lag-profile periodicity & mirror-step analysis
    lo_lag = max(3, min_frames if min_frames is not None else 4)
    hi_lag = min(n - 1, max_frames if max_frames is not None else max(lo_lag + 2, int(round(2.5 * rate))))
    P_rgb = np.full(n, np.nan, dtype=np.float64)
    Q_sil = np.full(n, np.nan, dtype=np.float64)
    for lag in range(1, n):
        P_rgb[lag] = float(np.diagonal(D_rgb, lag).mean())
        Q_sil[lag] = float(np.diagonal(D_sil, lag).mean())

    search_hi = min(hi_lag, n - 2)
    minima = [
        L
        for L in range(max(2, lo_lag), search_hi + 1)
        if np.isfinite(P_rgb[L - 1])
        and np.isfinite(P_rgb[L + 1])
        and P_rgb[L] <= P_rgb[L - 1]
        and P_rgb[L] <= P_rgb[L + 1]
    ]

    period_T: float | None = None
    stride_S: float | None = None
    periodicity_depth = 0.0
    mirror_report: dict[str, Any] = {"checked": False, "verdict": "single-cycle-or-ambient"}

    if minima:
        deepest = min(P_rgb[L] for L in minima)
        tol = 0.06 * float(P_rgb[1])
        L1 = min(L for L in minima if P_rgb[L] <= deepest * 1.18 + tol)
        band_mean = float(np.nanmean(P_rgb[max(2, lo_lag) : search_hi + 1]))
        periodicity_depth = 1.0 - float(P_rgb[L1]) / max(1e-12, band_mean)
        if periodicity_depth >= 0.10:
            T_sub, _ = _parabolic_min(P_rgb, L1)
            # Harmonic least-squares refinement over T, 2T, 3T
            ks, lags = [1.0], [T_sub]
            for k_h in (2, 3):
                cands = [
                    L
                    for L in minima
                    if abs(L - k_h * T_sub) <= 2.0 and P_rgb[L] <= P_rgb[L1] * 1.28
                ]
                if cands:
                    Lk = min(cands, key=lambda L: P_rgb[L])
                    ks.append(float(k_h))
                    lags.append(_parabolic_min(P_rgb, Lk)[0])
            ks_a, lags_a = np.array(ks), np.array(lags)
            period_T = float((ks_a * lags_a).sum() / (ks_a**2).sum())

    resolved_kind = kind
    if kind == "auto":
        resolved_kind = "gait" if (period_T is not None and periodicity_depth >= 0.14) else "idle"

    if period_T is not None and resolved_kind in ("gait", "walk", "run"):
        half_center = max(2, round_half_up(period_T / 2.0))
        half_lags = [L for L in range(max(2, half_center - 1), min(n - 2, half_center + 2))]
        has_sil_dip = False
        sil_prominence = 0.0
        half_ratio = 1.0
        if half_lags:
            hmin = min(half_lags, key=lambda L: Q_sil[L])
            is_local_min = bool(Q_sil[hmin] <= Q_sil[hmin - 1] and Q_sil[hmin] <= Q_sil[hmin + 1])
            left_peak = float(np.nanmax(Q_sil[1 : hmin + 1]))
            right_peak = float(np.nanmax(Q_sil[hmin : min(len(Q_sil), round_half_up(period_T) + 1)]))
            sil_prominence = float((min(left_peak, right_peak) - Q_sil[hmin]) / max(1e-12, Q_sil[1]))
            has_sil_dip = is_local_min and sil_prominence >= 0.12

            same_lag = min(n - 1, max(2, round_half_up(period_T)))
            rows_t = np.arange(0, n - same_lag)
            if rows_t.size > 0:
                d_same = D_rgb[rows_t, rows_t + same_lag]
                d_half = D_rgb[rows_t, rows_t + min(hmin, same_lag)]
                eps = 0.10 * step_med
                half_ratio = float(np.median((d_half + eps) / (d_same + eps)))

        gait_floor = 0.45 if resolved_kind == "walk" else 0.28
        if (period_T / rate < gait_floor or (not has_sil_dip and half_ratio < 1.15)) and (2.0 * period_T <= n):
            stride_S = 2.0 * period_T
            verdict = "half-step-doubled-to-full-stride"
        elif has_sil_dip and half_ratio >= 1.18:
            stride_S = period_T
            verdict = "full-stride-distinct-steps"
        else:
            stride_S = period_T
            verdict = "full-stride-symmetric"

        mirror_report = {
            "checked": True,
            "verdict": verdict,
            "hasHalfStrideSilhouetteDip": bool(has_sil_dip),
            "silhouetteProminenceSteps": round(sil_prominence, 4),
            "mirrorOverSameRatio": round(half_ratio, 4),
        }
    elif period_T is not None:
        stride_S = period_T

    # 3. Candidate loop window evaluation `[s, e)`
    w_min = max(3, min_frames if min_frames is not None else 4)
    w_max = min(n, max_frames if max_frames is not None else n)
    require(w_min <= w_max, f"Invalid loop window bounds [{w_min}, {w_max}] for {n} frames")

    if stride_S is not None and resolved_kind in ("gait", "walk", "run"):
        rS = round_half_up(stride_S)
        target_lengths = sorted(
            {
                L
                for L in (rS - 1, rS, rS + 1, 2 * rS - 1, 2 * rS, 2 * rS + 1)
                if w_min <= L <= w_max
            }
        )
        if not target_lengths:
            target_lengths = list(range(w_min, w_max + 1))
    else:
        target_lengths = list(range(w_min, w_max + 1))

    body_h = max(1.0, feats["bodyHeight"])
    median_area = float(np.median(feats["areas"]))
    candidates: list[dict[str, Any]] = []

    for L in target_lengths:
        for s in range(0, n - L + 1):
            e = s + L
            # Require at least 2 distinct active frames after hold deduplication
            kept = [s] + [idx for idx in range(s + 1, e) if not holds[idx]]
            if len(kept) < 2:
                continue

            wrap_dist = float(D_rgb[e - 1, s])
            wrap_ratio = wrap_dist / max(1e-12, step_med)

            if e < n:
                pose_closure = float(D_rgb[s, e]) / max(1e-12, step_med)
            else:
                # Exact wrap evaluation when window reaches end of clip: F[e-1] -> F[s] acts like one ordinary step
                pose_closure = abs(wrap_ratio - 1.0)

            if e < n - 1 and e < len(D_vel):
                vel_closure = float(D_vel[s, e]) / max(1e-12, step_med)
            else:
                # Wrap velocity: compare (F[s] - F[e-1]) against average of incoming (F[e-1] - F[e-2]) and outgoing (F[s+1] - F[s])
                v_wrap = feats["rgb"][s] - feats["rgb"][e - 1]
                v_out = feats["rgb"][s + 1] - feats["rgb"][s]
                v_in = feats["rgb"][e - 1] - feats["rgb"][e - 2]
                vel_closure = 0.5 * (
                    float(np.abs(v_wrap - v_out).sum()) + float(np.abs(v_wrap - v_in).sum())
                ) / max(1e-12, step_med)

            # Context neighborhood repeat error when available
            ctx_terms = [
                float(D_rgb[s + k, e + k]) / max(1e-12, step_med)
                for k in range(-2, 3)
                if 0 <= s + k < n and 0 <= e + k < n
            ]
            ctx_err = float(np.mean(ctx_terms)) if ctx_terms else pose_closure

            # Scale & baseline drift penalty across the window
            end_ref = min(n - 1, e)
            scale_drift = abs(math.sqrt(feats["areas"][end_ref] / max(1.0, feats["areas"][s])) - 1.0)
            ground_drift = abs(feats["grounds"][end_ref] - feats["grounds"][s]) / body_h
            area_dev = float(np.max(np.abs(np.sqrt(feats["areas"][s:e] / max(1.0, median_area)) - 1.0)))

            # Amplitude guard against choosing a frozen 4-frame pause as an idle loop
            amp_steps = float(D_rgb[s, s:e].max()) / max(1e-12, step_med)
            amp_penalty = max(0.0, 1.5 - amp_steps) * 2.0

            # Prefer 1 clean stride over 2 strides when seam quality is comparable
            stride_pref = 0.0
            if stride_S is not None:
                k_strides = max(1, round_half_up(L / stride_S))
                phase_err = abs(L - k_strides * stride_S) / max(1.0, stride_S)
                stride_pref = 0.12 * (k_strides - 1) + 1.8 * phase_err

            wrap_penalty = 0.45 * abs(math.log(max(0.08, min(12.0, wrap_ratio))))
            seam_score = (
                0.55 * ctx_err
                + 0.45 * pose_closure
                + 0.35 * vel_closure
                + wrap_penalty
                + 3.0 * scale_drift
                + 1.5 * ground_drift
                + 1.2 * max(0.0, area_dev - 0.06)
                + amp_penalty
                + stride_pref
            )
            candidates.append(
                {
                    "start": int(s),
                    "end": int(e),
                    "windowFrames": int(L),
                    "keptIndices": kept,
                    "droppedHolds": [int(idx) for idx in range(s + 1, e) if holds[idx]],
                    "seamScore": round(float(seam_score), 4),
                    "poseClosureSteps": round(float(pose_closure), 4),
                    "velocityClosureSteps": round(float(vel_closure), 4),
                    "wrapStepRatio": round(float(wrap_ratio), 4),
                    "amplitudeSteps": round(float(amp_steps), 4),
                    "scaleDrift": round(float(scale_drift), 4),
                }
            )

    require(len(candidates) > 0, "No valid loop window found with >= 2 moving frames")
    candidates.sort(key=lambda c: (c["seamScore"], c["start"], c["windowFrames"]))

    # Non-maximum suppression for top-5 diverse candidate windows
    top_cands: list[dict[str, Any]] = []
    for cand in candidates:
        if all(abs(cand["start"] - prev["start"]) >= 2 or cand["windowFrames"] != prev["windowFrames"] for prev in top_cands):
            top_cands.append(cand)
        if len(top_cands) >= 5:
            break

    best = top_cands[0]
    s, e = best["start"], best["end"]
    L = e - s
    total_ticks = max(len(best["keptIndices"]), round_half_up(L * hz / rate))
    edges = [round_half_up(k * total_ticks / L) for k in range(L + 1)]
    rel_pos = [idx - s for idx in best["keptIndices"]] + [L]
    kept_ticks = [max(1, edges[b] - edges[a]) for a, b in zip(rel_pos, rel_pos[1:])]
    # Enforce exact total_ticks sum if any max(1, ...) clamped
    drift = sum(kept_ticks) - total_ticks
    while drift > 0:
        longest = int(np.argmax(kept_ticks))
        if kept_ticks[longest] <= 1:
            break
        kept_ticks[longest] -= 1
        drift -= 1

    return {
        "format": LOOP_FORMAT,
        "kind": resolved_kind,
        "start": best["start"],
        "end": best["end"],
        "windowFrames": best["windowFrames"],
        "keptIndices": best["keptIndices"],
        "droppedHolds": best["droppedHolds"],
        "allDetectedHolds": [int(i) for i in np.flatnonzero(holds)],
        "ticks": kept_ticks,
        "totalTicks": int(sum(kept_ticks)),
        "hz": int(hz),
        "sourceFps": float(rate),
        "periodFrames": round(period_T, 3) if period_T is not None else None,
        "strideFrames": round(stride_S, 3) if stride_S is not None else None,
        "periodicityDepth": round(periodicity_depth, 4),
        "mirrorStep": mirror_report,
        "seamScore": best["seamScore"],
        "poseClosureSteps": best["poseClosureSteps"],
        "velocityClosureSteps": best["velocityClosureSteps"],
        "wrapStepRatio": best["wrapStepRatio"],
        "candidates": top_cands,
    }


def _allocate_exact_ticks(weights: Sequence[float], budget: int) -> list[int]:
    """Allocate `budget` integer ticks (>= 1 each) proportionally to positive `weights` with exact sum."""
    n = len(weights)
    require(n >= 1 and budget >= n, f"Budget {budget} ticks cannot give each of {n} frame(s) >= 1 tick")
    if n == 1:
        return [int(budget)]
    if budget == n:
        return [1] * n
    w = np.maximum(np.asarray(weights, dtype=np.float64), 1e-6)
    w /= w.sum()
    # Reserve 1 guaranteed tick per frame, distribute remaining (budget - n) by cumulative half-up edges
    rem = budget - n
    cum = np.concatenate([[0.0], np.cumsum(w)])
    edges = [round_half_up(c * rem) for c in cum]
    alloc = [1 + (edges[i + 1] - edges[i]) for i in range(n)]
    # Guard against any boundary float tie leaving a negative delta
    for i in range(n):
        if alloc[i] < 1:
            alloc[i] = 1
    diff = sum(alloc) - budget
    while diff > 0:
        j = int(np.argmax(alloc))
        alloc[j] -= 1
        diff -= 1
    while diff < 0:
        j = int(np.argmax(w))
        alloc[j] += 1
        diff += 1
    return alloc


def _detect_contact_frame(frames: Sequence[np.ndarray], kind: str) -> int:
    """Detect strike reach / jump apex / widest stance contact frame from RGBA silhouettes."""
    n = len(frames)
    if n <= 2:
        return 0
    bodies = [_measure_solid_body(im, GEOM_ALPHA) for im in frames]
    first = next((b for b in bodies if b is not None), None)
    if first is None:
        return n // 3

    scores = np.zeros(n, dtype=np.float64)
    for i, (im, b) in enumerate(zip(frames, bodies)):
        if b is None:
            continue
        if kind == "jump":
            scores[i] = float(first["y1"] - b["y1"]) + 0.5 * float(first["y0"] - b["y0"])
        elif kind in ("gait", "walk", "run"):
            band = max(2, round_half_up(0.06 * b["height"]))
            mask = im[max(0, b["y1"] - band) : b["y1"], :, 3] > GEOM_ALPHA
            cols = np.flatnonzero(mask.any(axis=0))
            scores[i] = float(cols[-1] - cols[0] + 1) if cols.size > 0 else 0.0
        else:
            # Strike / action reach excursion + width expansion beyond initial stance
            reach_l = max(0.0, float(first["x0"] - b["x0"]))
            reach_r = max(0.0, float(b["x1"] - first["x1"]))
            reach_u = max(0.0, float(first["y0"] - b["y0"]))
            scores[i] = max(reach_l, reach_r, 0.8 * reach_u) + 0.25 * b["width"]
    # Ignore frame 0 for strike/jump onset if later frames have positive score
    if kind not in ("gait", "walk", "run") and float(scores[1:].max()) > 0.0:
        return 1 + int(np.argmax(scores[1:]))
    return int(np.argmax(scores))


def retime_clip(
    frames_or_ticks: Sequence[Any],
    *,
    total_ticks: int | None = None,
    hz: int = 60,
    fps: float = 12.0,
    contact_frame: int | str | None = "auto",
    contact_at: float | None = None,
    contact_tick: int | None = None,
    anticipation: float = 1.0,
    contact: float = 1.0,
    hit_stop: int = 0,
    recovery: float = 1.0,
    preserve_budget: bool = True,
    ease: str = "power",
    kind: str = "attack",
    **kwargs: Any,
) -> dict[str, Any]:
    """Apply gameplay-driven non-uniform tick curves (`anticipation`, `contact`/`hitStop`, `recovery`).

    Preserves exact total tick budget (`preserve_budget=True` or `total_ticks`) and/or exact
    hit-frame timestamp (`contact_tick` or `contact_at`) with zero cumulative duration drift.
    """
    if "hitStop" in kwargs:
        hit_stop = kwargs.pop("hitStop")
    require(not kwargs, f"Unknown retime_clip arguments: {sorted(kwargs)}")
    require(isinstance(frames_or_ticks, (list, tuple, np.ndarray)) and len(frames_or_ticks) >= 2, "Supply >= 2 frames")
    _int_in(hz, 1, 240, "hz")
    _float_in(fps, 1.0, 240.0, "fps")
    ant_w = _float_in(anticipation, 0.05, 20.0, "anticipation")
    con_w = _float_in(contact, 0.05, 20.0, "contact")
    rec_w = _float_in(recovery, 0.05, 20.0, "recovery")
    hs_ticks = _int_in(hit_stop, 0, 600, "hit_stop")
    require(ease in ("uniform", "power", "whip"), f"Unsupported ease curve {ease!r}")

    # Normalize flexible input: (rgba, ticks|dict), rgba array, frame dict, or int ticks
    rgba_frames: list[np.ndarray] | None = []
    base_ticks: list[int] = []
    if isinstance(frames_or_ticks, np.ndarray) and frames_or_ticks.ndim == 4:
        n = int(frames_or_ticks.shape[0])
        rgba_frames = [as_rgba(frames_or_ticks[i]) for i in range(n)]
        base_ticks = [
            max(1, round_half_up((i + 1) * hz / fps) - round_half_up(i * hz / fps))
            for i in range(n)
        ]
    else:
        for i, item in enumerate(frames_or_ticks):
            default_t = max(1, round_half_up((i + 1) * hz / fps) - round_half_up(i * hz / fps))
            if isinstance(item, tuple) and len(item) == 2:
                im, meta = item
                rgba_frames.append(as_rgba(im))
                t_val = meta["ticks"] if isinstance(meta, Mapping) else meta
                base_ticks.append(_int_in(t_val, 1, 3600, "ticks"))
            elif isinstance(item, np.ndarray) and item.ndim == 3:
                rgba_frames.append(as_rgba(item))
                base_ticks.append(default_t)
            elif isinstance(item, Mapping):
                rgba_frames = None
                base_ticks.append(_int_in(item.get("ticks", default_t), 1, 3600, "ticks"))
            elif isinstance(item, (int, np.integer)) and not isinstance(item, bool):
                rgba_frames = None
                base_ticks.append(_int_in(item, 1, 3600, "ticks"))
            else:
                raise ValueError(f"Unsupported frame/tick item at index {i}: {type(item).__name__}")

    n = len(base_ticks)
    orig_total = sum(base_ticks)

    if contact_frame == "auto":
        k_hit = _detect_contact_frame(rgba_frames, kind) if rgba_frames else min(n - 1, max(1, n // 3))
    elif contact_frame is None:
        k_hit = min(n - 1, max(0, n // 3))
    else:
        k_hit = _int_in(contact_frame, 0, n - 1, "contact_frame")

    require(
        not (contact_at is not None and contact_tick is not None),
        "Specify at most one of contact_at or contact_tick",
    )
    if contact_at is not None:
        _float_in(contact_at, 0.01, 0.99, "contact_at")

    # Build phase shaping weights (wind-up accelerates into strike; recovery settles smoothly)
    weights = np.asarray(base_ticks, dtype=np.float64)
    for i in range(n):
        if i < k_hit:
            u = (i + 0.5) / max(1.0, float(k_hit))
            shape = 1.0 if ease == "uniform" else ((1.30 - 0.60 * u) if ease == "power" else (1.55 - 0.95 * (u**0.7)))
            weights[i] *= ant_w * max(0.15, shape)
        elif i == k_hit:
            weights[i] *= con_w
        else:
            m_rec = max(1, n - 1 - k_hit)
            u = (i - k_hit - 0.5) / float(m_rec)
            shape = 1.0 if ease == "uniform" else ((0.75 + 0.55 * u) if ease == "power" else (0.60 + 0.85 * (u**1.2)))
            weights[i] *= rec_w * max(0.15, shape)

    # Determine target budget
    if total_ticks is not None:
        budget = _int_in(total_ticks, n, 36000, "total_ticks")
    elif preserve_budget:
        budget = orig_total
    else:
        raw_scaled = [max(1, round_half_up(w)) for w in weights]
        raw_scaled[k_hit] += hs_ticks
        budget = sum(raw_scaled)

    # Allocate exact integer ticks respecting pinned hit timestamp and/or exact total budget
    pinned_hit: int | None = None
    if contact_tick is not None:
        pinned_hit = _int_in(contact_tick, 0, 36000, "contact_tick")
    elif contact_at is not None:
        pinned_hit = round_half_up(float(contact_at) * budget)

    if pinned_hit is not None:
        if k_hit == 0:
            require(pinned_hit == 0, "contact_frame=0 always starts at tick 0")
            pre_ticks: list[int] = []
        else:
            require(pinned_hit >= k_hit, f"contact_tick={pinned_hit} requires at least {k_hit} tick(s) for {k_hit} wind-up frames")
            pre_ticks = _allocate_exact_ticks(weights[:k_hit], pinned_hit)

        if not preserve_budget and total_ticks is None:
            c_ticks = max(1, round_half_up(weights[k_hit])) + hs_ticks
            post_ticks = [max(1, round_half_up(w)) for w in weights[k_hit + 1 :]]
            out_ticks = pre_ticks + [c_ticks] + post_ticks
            budget = sum(out_ticks)
        else:
            rem_frames = n - k_hit
            require(
                budget - pinned_hit >= rem_frames,
                f"Budget {budget} leaves {budget - pinned_hit} tick(s) after contact_tick={pinned_hit}, need >= {rem_frames}",
            )
            rem_budget = budget - pinned_hit
            if rem_frames == 1:
                out_ticks = pre_ticks + [rem_budget]
            else:
                # Reserve hit_stop ticks on contact_frame within remaining budget
                eff_hs = min(hs_ticks, rem_budget - rem_frames)
                tail_alloc = _allocate_exact_ticks(weights[k_hit:], rem_budget - eff_hs)
                tail_alloc[0] += eff_hs
                out_ticks = pre_ticks + tail_alloc
    else:
        if not preserve_budget and total_ticks is None:
            out_ticks = [max(1, round_half_up(w)) for w in weights]
            out_ticks[k_hit] += hs_ticks
            budget = sum(out_ticks)
        else:
            eff_hs = min(hs_ticks, budget - n)
            out_ticks = _allocate_exact_ticks(weights, budget - eff_hs)
            out_ticks[k_hit] += eff_hs

    require(sum(out_ticks) == budget and all(t >= 1 for t in out_ticks), "Internal tick conservation failure")

    # Cumulative half-up millisecond durations summing to exact total ms
    tick_edges = [0]
    for t in out_ticks:
        tick_edges.append(tick_edges[-1] + t)
    ms_edges = [round_half_up(edge * 1000.0 / hz) for edge in tick_edges]
    durations_ms = [ms_edges[i + 1] - ms_edges[i] for i in range(n)]

    hit_start_tick = tick_edges[k_hit]
    hit_end_tick = tick_edges[k_hit + 1]
    events = [
        {"name": "in", "frame": 0, "tick": 0, "atMs": 0},
        {"name": "hit", "frame": int(k_hit), "tick": int(hit_start_tick), "atMs": int(ms_edges[k_hit])},
        {
            "name": "active_end",
            "frame": int(min(n - 1, k_hit + 1)),
            "tick": int(hit_end_tick),
            "atMs": int(ms_edges[k_hit + 1]),
        },
        {"name": "end", "frame": int(n - 1), "tick": int(tick_edges[-1]), "atMs": int(ms_edges[-1])},
    ]

    result: dict[str, Any] = {
        "format": RETIME_FORMAT,
        "hz": int(hz),
        "kind": kind,
        "frameCount": int(n),
        "originalTicks": base_ticks,
        "originalTotalTicks": int(orig_total),
        "ticks": out_ticks,
        "totalTicks": int(budget),
        "tickEdges": tick_edges,
        "durationsMs": durations_ms,
        "totalMs": int(ms_edges[-1]),
        "contactFrame": int(k_hit),
        "contactTick": int(hit_start_tick),
        "contactEndTick": int(hit_end_tick),
        "hitStopTicks": int(hs_ticks),
        "curves": {
            "anticipation": float(ant_w),
            "contact": float(con_w),
            "recovery": float(rec_w),
            "ease": ease,
            "preserveBudget": bool(preserve_budget),
        },
        "events": events,
    }
    if rgba_frames is not None:
        result["frames"] = [(im, t) for im, t in zip(rgba_frames, out_ticks)]
    return result


# ---------------------------------------------------------------------------
# Subsystem 3: Multi-Direction Turnaround QC & Breakable Prop Parts
# ---------------------------------------------------------------------------


def _canonical_dir(name: str) -> str:
    token = str(name).strip().lower()
    require(token in _DIR_ALIASES, f"Unknown direction label {name!r}")
    return _DIR_ALIASES[token]


def _grid_cell_boxes(width: int, height: int, rows: int, cols: int) -> list[tuple[int, int, int, int]]:
    xs = [round_half_up(c * width / cols) for c in range(cols + 1)]
    ys = [round_half_up(r * height / rows) for r in range(rows + 1)]
    return [(xs[c], ys[r], xs[c + 1], ys[r + 1]) for r in range(rows) for c in range(cols)]


def _key_if_needed(image: np.ndarray, key: str | None) -> np.ndarray:
    rgba = as_rgba(image)
    if key is None:
        return rgba
    krgb = np.array(parse_hex_color(key), dtype=np.float32)
    diff = np.linalg.norm(rgba[:, :, :3].astype(np.float32) - krgb, axis=2)
    alpha = np.clip((diff - 22.0) / 30.0, 0.0, 1.0)
    out = rgba.copy()
    out[:, :, 3] = np.rint(alpha * rgba[:, :, 3]).astype(np.uint8)
    out[out[:, :, 3] <= HYGIENE_FLOOR] = 0
    return out


def audit_turnaround(
    sheet_or_frames: np.ndarray | Sequence[np.ndarray] | Mapping[str, np.ndarray],
    *,
    directions: Sequence[str] | int = 8,
    rows: int | None = None,
    cols: int | None = None,
    frames_per_direction: int = 1,
    alpha_threshold: int = SOLID_ALPHA,
    horizon_tolerance_px: float = 2.5,
    mass_tolerance_ratio: float = 0.28,
    symmetry_min_iou: float = 0.82,
    key: str | None = None,
) -> dict[str, Any]:
    """Validate 4-way or 8-way directional sprite sheets for horizon alignment, mass balance & mirror symmetry."""
    _int_in(frames_per_direction, 1, 64, "frames_per_direction")
    _int_in(alpha_threshold, 1, 254, "alpha_threshold")
    _float_in(horizon_tolerance_px, 0.5, 64.0, "horizon_tolerance_px")
    _float_in(mass_tolerance_ratio, 0.05, 0.95, "mass_tolerance_ratio")
    _float_in(symmetry_min_iou, 0.20, 1.0, "symmetry_min_iou")

    if isinstance(directions, int):
        require(directions in (4, 8), "directions integer must be 4 or 8")
        dir_labels = list(_CANONICAL_8WAY if directions == 8 else _CANONICAL_4WAY)
    else:
        require(isinstance(directions, (list, tuple)) and len(directions) in (4, 8), "Supply 4 or 8 direction labels")
        dir_labels = [str(d).strip() for d in directions]

    canon_dirs = [_canonical_dir(d) for d in dir_labels]
    require(len(set(canon_dirs)) == len(canon_dirs), f"Duplicate canonical directions in {dir_labels}")
    d_count = len(dir_labels)
    total_expected = d_count * frames_per_direction

    dir_frames: dict[str, list[np.ndarray]] = {}
    spill_pixels = 0
    border_clipped_cells: list[str] = []

    if isinstance(sheet_or_frames, Mapping):
        for raw_label, canon in zip(dir_labels, canon_dirs):
            val = sheet_or_frames.get(raw_label)
            if val is None:
                val = sheet_or_frames.get(canon)
            if val is None:
                val = sheet_or_frames.get(canon.lower())
            require(val is not None, f"Missing direction {raw_label!r} in input mapping")
            dir_frames[canon] = [_key_if_needed(val, key)] if np.asarray(val).ndim == 3 else [
                _key_if_needed(f, key) for f in val
            ]
    elif isinstance(sheet_or_frames, np.ndarray) and sheet_or_frames.ndim == 3:
        sheet = _key_if_needed(sheet_or_frames, key)
        sh, sw = sheet.shape[:2]
        if rows is None or cols is None:
            if frames_per_direction > 1:
                if sw / float(max(1, sh)) >= total_expected * 0.65:
                    r_grid, c_grid = 1, total_expected
                else:
                    r_grid, c_grid = d_count, frames_per_direction
            else:
                if sw >= sh * (d_count * 0.55):
                    r_grid, c_grid = 1, d_count
                elif sh >= sw * (d_count * 0.55):
                    r_grid, c_grid = d_count, 1
                elif d_count == 8:
                    r_grid, c_grid = (2, 4) if sw >= sh else (4, 2)
                else:
                    r_grid, c_grid = 2, 2
        else:
            r_grid = _int_in(rows, 1, 64, "rows")
            c_grid = _int_in(cols, 1, 64, "cols")
        require(r_grid * c_grid >= total_expected, f"Grid {r_grid}x{c_grid} too small for {total_expected} cells")
        boxes = _grid_cell_boxes(sw, sh, r_grid, c_grid)

        # Check cross-cell component spill on raw sheet
        cell_map = np.full((sh, sw), -1, dtype=np.int32)
        for ci, (x0, y0, x1, y1) in enumerate(boxes):
            cell_map[y0:y1, x0:x1] = ci
        solid_sheet = (sheet[:, :, 3] >= alpha_threshold).astype(np.uint8)
        n_comp, labels_cc, stats_cc, _ = cv.connectedComponentsWithStats(solid_sheet, connectivity=8)
        for comp_id in range(1, n_comp):
            if int(stats_cc[comp_id, cv.CC_STAT_AREA]) < 16:
                continue
            owners = cell_map[labels_cc == comp_id]
            owners = owners[owners >= 0]
            if owners.size > 0:
                counts = np.bincount(owners)
                spill_pixels += int(owners.size - counts.max())

        # Group cells into standardized equal-sized per-direction frames
        cw_min = min(b[2] - b[0] for b in boxes[:total_expected])
        ch_min = min(b[3] - b[1] for b in boxes[:total_expected])
        for di, (raw_label, canon) in enumerate(zip(dir_labels, canon_dirs)):
            f_list: list[np.ndarray] = []
            for fi in range(frames_per_direction):
                x0, y0, x1, y1 = boxes[di * frames_per_direction + fi]
                cell = sheet[y0 : y0 + ch_min, x0 : x0 + cw_min].copy()
                c_solid = cell[:, :, 3] >= alpha_threshold
                if c_solid[0, :].any() or c_solid[-1, :].any() or c_solid[:, 0].any() or c_solid[:, -1].any():
                    border_clipped_cells.append(f"{raw_label}[{fi}]")
                f_list.append(cell)
            dir_frames[canon] = f_list
    else:
        seq = [_key_if_needed(f, key) for f in as_rgba_sequence(sheet_or_frames, min_len=total_expected)]
        require(len(seq) >= total_expected, f"Expected {total_expected} frames, got {len(seq)}")
        for di, canon in enumerate(canon_dirs):
            dir_frames[canon] = seq[di * frames_per_direction : (di + 1) * frames_per_direction]

    # Measure per-direction geometry, horizon alignment & mass
    per_dir: dict[str, dict[str, Any]] = {}
    empty_dirs: list[str] = []
    for raw_label, canon in zip(dir_labels, canon_dirs):
        f_list = dir_frames[canon]
        meas = [_measure_solid_body(im, alpha_threshold) for im in f_list]
        valid = [m for m in meas if m is not None]
        if not valid:
            empty_dirs.append(raw_label)
            continue
        first_m = valid[0]
        per_dir[canon] = {
            "label": raw_label,
            "canonical": canon,
            "headTopY": round(float(np.median([m["y0"] for m in valid])), 2),
            "footBaseY": round(float(np.median([m["y1"] for m in valid])), 2),
            "heightPx": round(float(np.median([m["height"] for m in valid])), 2),
            "widthPx": round(float(np.median([m["width"] for m in valid])), 2),
            "areaPx": round(float(np.median([m["area"] for m in valid])), 1),
            "trunkCx": round(float(np.median([m["trunkCx"] for m in valid])), 2),
            "_restFrame": f_list[0],
            "_restBody": first_m,
        }

    require(len(per_dir) > 0, "All directional cells are empty")

    head_tops = np.array([v["headTopY"] for v in per_dir.values()], dtype=np.float64)
    foot_bases = np.array([v["footBaseY"] for v in per_dir.values()], dtype=np.float64)
    heights = np.array([v["heightPx"] for v in per_dir.values()], dtype=np.float64)
    areas = np.array([v["areaPx"] for v in per_dir.values()], dtype=np.float64)

    med_head = float(np.median(head_tops))
    med_foot = float(np.median(foot_bases))
    med_height = float(np.median(heights))
    med_area = max(1.0, float(np.median(areas)))

    head_max_dev = float(np.max(np.abs(head_tops - med_head)))
    foot_max_dev = float(np.max(np.abs(foot_bases - med_foot)))
    head_spread = float(np.ptp(head_tops))
    foot_spread = float(np.ptp(foot_bases))
    mass_max_rel_dev = float(np.max(np.abs(areas - med_area) / med_area))

    # Lateral mirror symmetry pairs (W<->E, SW<->SE, NW<->NE)
    symmetry_pairs: list[dict[str, Any]] = []
    min_pair_iou = 1.0
    for left_d, right_d in _MIRROR_PAIRS:
        if left_d not in per_dir or right_d not in per_dir:
            continue
        im_l = per_dir[left_d]["_restFrame"]
        im_r = per_dir[right_d]["_restFrame"]
        mask_l = im_l[:, :, 3] >= alpha_threshold
        mask_r_flip = (im_r[:, :, 3] >= alpha_threshold)[:, ::-1]

        # Raw cell-registered IoU
        raw_inter = int((mask_l & mask_r_flip).sum())
        raw_union = max(1, int((mask_l | mask_r_flip).sum()))
        raw_iou = raw_inter / float(raw_union)

        # Centroid/foot-aligned silhouette IoU (isolates silhouette anatomy from horizontal pivot offset)
        bl = _measure_solid_body(im_l, alpha_threshold)
        im_r_flipped_rgba = im_r[:, ::-1, :].copy()
        br = _measure_solid_body(im_r_flipped_rgba, alpha_threshold)
        assert bl is not None and br is not None
        dx = round_half_up(bl["trunkCx"] - br["trunkCx"])
        dy = round_half_up(bl["footY"] - br["footY"])
        h_c, w_c = mask_l.shape
        shifted_r = np.zeros_like(mask_r_flip)
        sx0, dx0 = max(0, -dx), max(0, dx)
        sy0, dy0 = max(0, -dy), max(0, dy)
        copy_w = max(0, w_c - abs(dx))
        copy_h = max(0, h_c - abs(dy))
        if copy_w > 0 and copy_h > 0:
            shifted_r[dy0 : dy0 + copy_h, dx0 : dx0 + copy_w] = mask_r_flip[sy0 : sy0 + copy_h, sx0 : sx0 + copy_w]
        al_inter = int((mask_l & shifted_r).sum())
        al_union = max(1, int((mask_l | shifted_r).sum()))
        aligned_iou = al_inter / float(al_union)
        min_pair_iou = min(min_pair_iou, aligned_iou)

        area_asym = abs(per_dir[left_d]["areaPx"] - per_dir[right_d]["areaPx"]) / max(
            1.0, 0.5 * (per_dir[left_d]["areaPx"] + per_dir[right_d]["areaPx"])
        )
        symmetry_pairs.append(
            {
                "pair": [per_dir[left_d]["label"], per_dir[right_d]["label"]],
                "canonicalPair": [left_d, right_d],
                "alignedSilhouetteIoU": round(aligned_iou, 4),
                "rawCellIoU": round(raw_iou, 4),
                "heightDiffPx": round(abs(per_dir[left_d]["heightPx"] - per_dir[right_d]["heightPx"]), 2),
                "footDiffPx": round(abs(per_dir[left_d]["footBaseY"] - per_dir[right_d]["footBaseY"]), 2),
                "areaAsymmetry": round(float(area_asym), 4),
            }
        )

    # Front/Back consistency (S vs N)
    front_back: dict[str, Any] | None = None
    if "S" in per_dir and "N" in per_dir:
        ms = per_dir["S"]["_restFrame"][:, :, 3] >= alpha_threshold
        mn = per_dir["N"]["_restFrame"][:, :, 3] >= alpha_threshold
        fb_iou = int((ms & mn).sum()) / float(max(1, int((ms | mn).sum())))
        front_back = {
            "pair": [per_dir["S"]["label"], per_dir["N"]["label"]],
            "heightDiffPx": round(abs(per_dir["S"]["heightPx"] - per_dir["N"]["heightPx"]), 2),
            "footDiffPx": round(abs(per_dir["S"]["footBaseY"] - per_dir["N"]["footBaseY"]), 2),
            "silhouetteOverlapIoU": round(fb_iou, 4),
        }

    def _grade(bad_fail: bool, bad_warn: bool) -> str:
        return "fail" if bad_fail else ("warn" if bad_warn else "pass")

    checks = [
        {
            "id": "non_empty_directions",
            "status": "fail" if empty_dirs else "pass",
            "value": empty_dirs,
            "threshold": [],
        },
        {
            "id": "cross_cell_spill",
            "status": _grade(spill_pixels > 16, spill_pixels > 0),
            "value": int(spill_pixels),
            "threshold": 0,
        },
        {
            "id": "cell_border_clipping",
            "status": "fail" if border_clipped_cells else "pass",
            "value": border_clipped_cells,
            "threshold": [],
        },
        {
            "id": "foot_base_horizon",
            "status": _grade(foot_max_dev > 2.0 * horizon_tolerance_px, foot_max_dev > horizon_tolerance_px),
            "value": round(foot_max_dev, 2),
            "spreadPx": round(foot_spread, 2),
            "threshold": float(horizon_tolerance_px),
        },
        {
            "id": "head_top_horizon",
            "status": _grade(head_max_dev > 2.2 * horizon_tolerance_px, head_max_dev > 1.2 * horizon_tolerance_px),
            "value": round(head_max_dev, 2),
            "spreadPx": round(head_spread, 2),
            "threshold": round(1.2 * horizon_tolerance_px, 2),
        },
        {
            "id": "mass_balance",
            "status": _grade(mass_max_rel_dev > 1.6 * mass_tolerance_ratio, mass_max_rel_dev > mass_tolerance_ratio),
            "value": round(mass_max_rel_dev, 4),
            "threshold": float(mass_tolerance_ratio),
        },
        {
            "id": "lateral_mirror_symmetry",
            "status": _grade(
                bool(symmetry_pairs) and min_pair_iou < max(0.45, symmetry_min_iou - 0.18),
                bool(symmetry_pairs) and min_pair_iou < symmetry_min_iou,
            ),
            "value": round(min_pair_iou, 4) if symmetry_pairs else None,
            "threshold": float(symmetry_min_iou),
        },
    ]

    sev = {"pass": 0, "warn": 1, "fail": 2}
    overall = max((c["status"] for c in checks), key=lambda s: sev[s])
    clean_per_dir = {
        info["label"]: {k: v for k, v in info.items() if not k.startswith("_")}
        for info in per_dir.values()
    }

    return {
        "format": TURNAROUND_FORMAT,
        "status": overall,
        "directions": dir_labels,
        "framesPerDirection": int(frames_per_direction),
        "horizon": {
            "medianHeadTopY": round(med_head, 2),
            "medianFootBaseY": round(med_foot, 2),
            "medianHeightPx": round(med_height, 2),
            "headTopMaxDeviationPx": round(head_max_dev, 2),
            "footBaseMaxDeviationPx": round(foot_max_dev, 2),
            "headTopSpreadPx": round(head_spread, 2),
            "footBaseSpreadPx": round(foot_spread, 2),
        },
        "massBalance": {
            "medianAreaPx": round(med_area, 1),
            "maxRelativeDeviation": round(mass_max_rel_dev, 4),
            "minAreaPx": round(float(areas.min()), 1),
            "maxAreaPx": round(float(areas.max()), 1),
        },
        "symmetryPairs": symmetry_pairs,
        "frontBack": front_back,
        "perDirection": clean_per_dir,
        "checks": checks,
    }


def split_breakable_prop(
    prop_rgba: np.ndarray,
    *,
    pieces: int = 4,
    seed: int = 7,
    impact_point: Sequence[float] | None = None,
    direction_bias: Sequence[float] = (0.0, -0.35),
    jaggedness: float = 0.35,
    crack_darken: float = 0.0,
    alpha_threshold: int = 16,
    pad: int = 2,
) -> dict[str, Any]:
    """Deterministically fracture a static RGBA prop into 2..8 clean interlocking debris parts.

    Guarantees an exact disjoint partition of visible prop pixels (100% pixel conservation
    and single-piece spatial contiguity on connected props) with local center-of-mass pivots,
    mass fractions, radial/directional impulse vectors, and angular spin impulses.
    """
    k = _int_in(pieces, 2, 8, "pieces")
    _float_in(jaggedness, 0.0, 1.5, "jaggedness")
    _float_in(crack_darken, 0.0, 0.85, "crack_darken")
    _int_in(alpha_threshold, 1, 254, "alpha_threshold")
    _int_in(pad, 0, 16, "pad")
    require(
        isinstance(direction_bias, (list, tuple))
        and len(direction_bias) == 2
        and all(isinstance(v, (int, float)) and math.isfinite(float(v)) for v in direction_bias),
        "direction_bias must be finite [dx, dy]",
    )

    rgba = as_rgba(prop_rgba)
    rgba[rgba[:, :, 3] <= HYGIENE_FLOOR] = 0
    h, w = rgba.shape[:2]
    solid = rgba[:, :, 3] >= alpha_threshold
    vis = rgba[:, :, 3] > 0
    solid_count = int(solid.sum())
    require(
        solid_count >= k * 12,
        f"Prop has only {solid_count} solid pixels; need at least {k * 12} to split into {k} pieces",
    )

    ys, xs = np.nonzero(solid)
    x0, y0 = int(xs.min()), int(ys.min())
    x1, y1 = int(xs.max()) + 1, int(ys.max()) + 1
    span = float(max(x1 - x0, y1 - y0, 8))

    # 1. Deterministic farthest-point / k-means++ seeding + Lloyd relaxation for balanced debris mass
    rng = np.random.default_rng(int(seed))
    pts = np.stack([xs.astype(np.float64), ys.astype(np.float64)], axis=1)
    weights = rgba[ys, xs, 3].astype(np.float64) / 255.0

    seeds_xy = [pts[int(rng.integers(len(pts)))].copy()]
    min_d2 = ((pts - seeds_xy[0]) ** 2).sum(axis=1)
    for _ in range(k - 1):
        probs = weights * (min_d2**1.25)
        tot = float(probs.sum())
        pick = int(rng.choice(len(pts), p=probs / tot)) if tot > 0 else int(rng.integers(len(pts)))
        seeds_xy.append(pts[pick].copy())
        min_d2 = np.minimum(min_d2, ((pts - seeds_xy[-1]) ** 2).sum(axis=1))
    centers = np.stack(seeds_xy, axis=0)

    for _ in range(8):
        d2 = ((pts[:, None, :] - centers[None, :, :]) ** 2).sum(axis=2)
        assign = np.argmin(d2, axis=1)
        for ci in range(k):
            m = assign == ci
            if np.any(m):
                w_m = weights[m]
                centers[ci] = (pts[m] * w_m[:, None]).sum(axis=0) / max(1e-9, float(w_m.sum()))

    # Order shard IDs deterministically top-to-bottom, left-to-right
    order = sorted(range(k), key=lambda idx: (round(centers[idx, 1] / max(1.0, 0.25 * span)), centers[idx, 0]))
    centers = centers[order]

    # 2. Multi-frequency deterministic fracture perturbation field for natural interlocking jagged cracks
    vis_ys, vis_xs = np.nonzero(vis)
    v_pts = np.stack([vis_xs.astype(np.float64), vis_ys.astype(np.float64)], axis=1)
    dist_mat = np.sqrt(((v_pts[:, None, :] - centers[None, :, :]) ** 2).sum(axis=2))

    if jaggedness > 0.0:
        amp = jaggedness * 0.11 * span
        nx = (v_pts[:, 0] - x0) / span
        ny = (v_pts[:, 1] - y0) / span
        for ci in range(k):
            warp = np.zeros(len(v_pts), dtype=np.float64)
            for freq, scale_a in ((2.3, 0.55), (5.1, 0.30), (9.7, 0.15)):
                theta = float(rng.uniform(0.0, 2.0 * math.pi))
                phase = float(rng.uniform(0.0, 2.0 * math.pi))
                proj = nx * math.cos(theta) + ny * math.sin(theta)
                warp += scale_a * np.sin(2.0 * math.pi * freq * proj + phase)
            dist_mat[:, ci] += amp * warp

    owner_map = np.zeros((h, w), dtype=np.int32)
    owner_map[vis_ys, vis_xs] = np.argmin(dist_mat, axis=1).astype(np.int32) + 1

    # 3. Enforce spatial contiguity: reassign cut-off orphan islands to adjacent touching shard
    kernel3 = np.ones((3, 3), dtype=np.uint8)
    for _ in range(3):
        reassigned = False
        for shard_id in range(1, k + 1):
            shard_mask = (owner_map == shard_id).astype(np.uint8)
            num_cc, cc_labels, cc_stats, _ = cv.connectedComponentsWithStats(shard_mask, connectivity=8)
            if num_cc <= 2:
                continue
            areas = cc_stats[1:, cv.CC_STAT_AREA]
            keep_cc = 1 + int(np.argmax(areas))
            for cc_id in range(1, num_cc):
                if cc_id == keep_cc:
                    continue
                comp = cc_labels == cc_id
                dil = cv.dilate(comp.astype(np.uint8), kernel3) > 0
                border_owners = owner_map[dil & (~comp) & (owner_map > 0) & (owner_map != shard_id)]
                if border_owners.size > 0:
                    new_owner = int(np.bincount(border_owners).argmax())
                    owner_map[comp] = new_owner
                    reassigned = True
        if not reassigned:
            break

    # Verify all K pieces remain non-empty; if jaggedness absorbed a tiny shard, split the largest shard cleanly
    present_ids = [sid for sid in range(1, k + 1) if np.any(owner_map == sid)]
    while len(present_ids) < k:
        missing_id = next(sid for sid in range(1, k + 1) if sid not in present_ids)
        biggest_id = max(present_ids, key=lambda sid: int((owner_map == sid).sum()))
        by, bx = np.nonzero(owner_map == biggest_id)
        axis = 0 if np.ptp(bx) >= np.ptp(by) else 1
        coords = bx if axis == 0 else by
        med = float(np.median(coords))
        half = coords > med if np.any(coords > med) else (np.arange(len(coords)) >= len(coords) // 2)
        owner_map[by[half], bx[half]] = missing_id
        present_ids = [sid for sid in range(1, k + 1) if np.any(owner_map == sid)]

    # 4. Compute impact origin, local CoM pivots, radial+directional impulses, and cropped piece RGBAs
    all_alpha_mass = float(rgba[:, :, 3][vis].sum()) / 255.0
    prop_cx = float((vis_xs * rgba[vis_ys, vis_xs, 3]).sum() / max(1.0, float(rgba[vis_ys, vis_xs, 3].sum())))
    prop_cy = float((vis_ys * rgba[vis_ys, vis_xs, 3]).sum() / max(1.0, float(rgba[vis_ys, vis_xs, 3].sum())))

    if impact_point is None:
        imp_x = prop_cx
        imp_y = y0 + 0.62 * (y1 - y0)
    else:
        ip = _norm_pivot(impact_point)
        imp_x = x0 + ip[0] * (x1 - x0)
        imp_y = y0 + ip[1] * (y1 - y0)

    bias_x, bias_y = float(direction_bias[0]), float(direction_bias[1])
    parts: list[dict[str, Any]] = []

    for idx, shard_id in enumerate(range(1, k + 1)):
        mask = owner_map == shard_id
        py, px = np.nonzero(mask)
        bx0, by0 = int(px.min()), int(py.min())
        bx1, by1 = int(px.max()) + 1, int(py.max()) + 1
        bw, bh = bx1 - bx0, by1 - by0
        cw, ch = bw + 2 * pad, bh + 2 * pad

        part_rgba = np.zeros((ch, cw, 4), dtype=np.uint8)
        local_mask = mask[by0:by1, bx0:bx1]
        sub_crop = np.zeros((bh, bw, 4), dtype=np.uint8)
        sub_crop[local_mask] = rgba[by0:by1, bx0:bx1][local_mask]

        if crack_darken > 0.0:
            other_mask = (owner_map > 0) & (~mask)
            touch_crack = mask & (cv.dilate(other_mask.astype(np.uint8), kernel3) > 0)
            local_crack = touch_crack[by0:by1, bx0:bx1]
            if local_crack.any():
                sub_crop[local_crack, :3] = np.clip(
                    np.rint(sub_crop[local_crack, :3].astype(np.float32) * (1.0 - crack_darken)),
                    0,
                    255,
                ).astype(np.uint8)

        part_rgba[pad : pad + bh, pad : pad + bw] = sub_crop

        alpha_w = rgba[py, px, 3].astype(np.float64)
        w_tot = max(1.0, float(alpha_w.sum()))
        com_x = float((px * alpha_w).sum() / w_tot) + 0.5
        com_y = float((py * alpha_w).sum() / w_tot) + 0.5
        mass_frac = (w_tot / 255.0) / max(1e-6, all_alpha_mass)

        local_piv_x = (com_x - bx0 + pad) / float(cw)
        local_piv_y = (com_y - by0 + pad) / float(ch)

        rx = (com_x - imp_x) / max(1.0, 0.5 * span)
        ry = (com_y - imp_y) / max(1.0, 0.5 * span)
        r_norm = math.hypot(rx, ry)
        if r_norm < 1e-4:
            ang = 2.0 * math.pi * idx / float(k)
            ux, uy = math.cos(ang), math.sin(ang)
        else:
            ux, uy = rx / r_norm, ry / r_norm

        vx = ux + bias_x
        vy = uy + bias_y
        v_len = max(1e-6, math.hypot(vx, vy))
        vx, vy = vx / v_len, vy / v_len
        speed_scale = float(np.clip(0.75 + 0.30 / math.sqrt(max(0.04, mass_frac)), 0.70, 2.25))
        torque = rx * vy - ry * vx
        ang_impulse = float(np.clip(1.6 * torque + (0.25 if idx % 2 == 0 else -0.25), -2.5, 2.5))

        parts.append(
            {
                "id": f"part_{idx}",
                "index": int(idx),
                "canvasBox": [int(bx0 - pad), int(by0 - pad), int(cw), int(ch)],
                "tightBox": [int(bx0), int(by0), int(bw), int(bh)],
                "size": [int(cw), int(ch)],
                "pad": int(pad),
                "pixelCount": int(mask.sum()),
                "massFraction": round(float(mass_frac), 5),
                "worldCenter": [round(com_x, 3), round(com_y, 3)],
                "pivot": [round(min(1.0, max(0.0, local_piv_x)), 5), round(min(1.0, max(0.0, local_piv_y)), 5)],
                "pivotPx": [round(com_x - bx0 + pad, 3), round(com_y - by0 + pad, 3)],
                "impulse": [round(vx, 5), round(vy, 5)],
                "speedScale": round(speed_scale, 4),
                "angularImpulse": round(ang_impulse, 4),
                "rgba": part_rgba,
            }
        )

    return {
        "format": BREAKABLE_FORMAT,
        "propSize": [int(w), int(h)],
        "contentBox": [int(x0), int(y0), int(x1 - x0), int(y1 - y0)],
        "pieces": int(k),
        "seed": int(seed),
        "jaggedness": float(jaggedness),
        "crackDarken": float(crack_darken),
        "totalVisiblePixels": int(vis.sum()),
        "impactPointPx": [round(imp_x, 3), round(imp_y, 3)],
        "parts": parts,
        "_ownerMap": owner_map,
    }


# ---------------------------------------------------------------------------
# Subsystem 4: Multi-Engine Standard Sprite & Scene Prop Export
# ---------------------------------------------------------------------------


def _rel_posix(target: Path, start_dir: Path) -> str:
    return os.path.relpath(target.resolve(), start_dir.resolve()).replace("\\", "/")


def _gd_float(val: float) -> str:
    v = float(val)
    if v.is_integer() and abs(v) < 1e12:
        return f"{v:.1f}"
    return f"{v:.6f}".rstrip("0").rstrip(".")


def _gd_quote(text: str) -> str:
    return '"' + str(text).replace("\\", "\\\\").replace('"', '\\"') + '"'


def _build_godot_tres(
    atlas_rel: str,
    clips_spec: Sequence[dict[str, Any]],
    hz: int,
) -> str:
    """Serialize a Godot 4 (format=3) SpriteFrames .tres referencing atlas_rel directly."""
    unique_boxes: list[tuple[int, int, int, int]] = []
    box_to_id: dict[tuple[int, int, int, int], str] = {}
    for clip in clips_spec:
        for f in clip["frames"]:
            b = tuple(int(v) for v in f["box"])
            if b not in box_to_id:
                sub_id = f"AtlasTexture_{len(unique_boxes)}"
                box_to_id[b] = sub_id
                unique_boxes.append(b)

    load_steps = 1 + len(unique_boxes) + 1
    lines = [
        f'[gd_resource type="SpriteFrames" load_steps={load_steps} format=3]',
        "",
        f'[ext_resource type="Texture2D" path={_gd_quote(atlas_rel)} id="1_atlas"]',
        "",
    ]
    for bx, by, bw, bh in unique_boxes:
        sub_id = box_to_id[(bx, by, bw, bh)]
        lines += [
            f'[sub_resource type="AtlasTexture" id={_gd_quote(sub_id)}]',
            'atlas = ExtResource("1_atlas")',
            f"region = Rect2({bx}, {by}, {bw}, {bh})",
            "filter_clip = true",
            "",
        ]

    anim_blocks: list[str] = []
    for clip in clips_spec:
        f_entries = []
        for f in clip["frames"]:
            sub_id = box_to_id[tuple(int(v) for v in f["box"])]
            f_entries.append(
                "{\n"
                f'"duration": {_gd_float(float(f["ticks"]))},\n'
                f'"texture": SubResource({_gd_quote(sub_id)})\n'
                "}"
            )
        anim_blocks.append(
            "{\n"
            f'"frames": [{", ".join(f_entries)}],\n'
            f'"loop": {"true" if clip["loop"] else "false"},\n'
            f'"name": &{_gd_quote(clip["name"])},\n'
            f'"speed": {_gd_float(float(hz))}\n'
            "}"
        )

    lines += [
        "[resource]",
        "animations = [" + ", ".join(anim_blocks) + "]",
    ]
    return "\n".join(lines) + "\n"


def verify_godot_tres(text: str) -> dict[str, Any]:
    """Parse and validate a Godot 4 SpriteFrames .tres text resource."""
    header = re.search(r'^\[gd_resource\s+type="SpriteFrames"\s+load_steps=(\d+)\s+format=3\]', text, re.M)
    require(header is not None, "Missing [gd_resource type=\"SpriteFrames\" ... format=3] header")
    load_steps = int(header.group(1))

    ext_matches = re.findall(r'^\[ext_resource\s+type="Texture2D"\s+path="([^"]+)"\s+id="([^"]+)"\]', text, re.M)
    require(len(ext_matches) >= 1, "Missing Texture2D ext_resource in .tres")

    sub_pattern = re.compile(
        r'\[sub_resource\s+type="AtlasTexture"\s+id="([^"]+)"\]\s*'
        r'atlas\s*=\s*ExtResource\("([^"]+)"\)\s*'
        r"region\s*=\s*Rect2\((-?\d+),\s*(-?\d+),\s*(\d+),\s*(\d+)\)",
        re.M,
    )
    regions: dict[str, list[int]] = {}
    for sub_id, ext_id, rx, ry, rw, rh in sub_pattern.findall(text):
        require(any(eid == ext_id for _, eid in ext_matches), f"Unknown ExtResource id {ext_id!r}")
        regions[sub_id] = [int(rx), int(ry), int(rw), int(rh)]

    require(
        load_steps == len(ext_matches) + len(regions) + 1,
        f"load_steps={load_steps} disagrees with 1 + {len(ext_matches)} ext + {len(regions)} sub",
    )

    res_pos = text.find("[resource]")
    require(res_pos >= 0, "Missing [resource] section in .tres")
    anim_body = text[res_pos:]
    names = re.findall(r'"name":\s*&"([^"]+)"', anim_body)
    loops = [tok == "true" for tok in re.findall(r'"loop":\s*(true|false)', anim_body)]
    speeds = [float(tok) for tok in re.findall(r'"speed":\s*([0-9.]+)', anim_body)]
    durations = [float(tok) for tok in re.findall(r'"duration":\s*([0-9.]+)', anim_body)]
    sub_refs = re.findall(r'"texture":\s*SubResource\("([^"]+)"\)', anim_body)
    for ref in sub_refs:
        require(ref in regions, f"Animation references undefined SubResource {ref!r}")

    return {
        "valid": True,
        "loadSteps": load_steps,
        "atlasPath": ext_matches[0][0],
        "regionCount": len(regions),
        "regions": regions,
        "animations": names,
        "loops": loops,
        "speeds": speeds,
        "frameRefs": len(sub_refs),
        "durations": durations,
    }


def slice_prop_sheet(
    image_or_path: str | Path | np.ndarray,
    out_dir: str | Path | None = None,
    *,
    image_rel_path: str | None = None,
    boxes: Mapping[str, Sequence[int]] | Sequence[Mapping[str, Any]] | None = None,
    rows: int | None = None,
    cols: int | None = None,
    labels: Sequence[str] | None = None,
    min_area: int = 64,
    alpha_threshold: int = GEOM_ALPHA,
    autotile: str | None = None,
    tile_size: int | None = None,
) -> dict[str, Any]:
    """Extract 2D scene props or autotile slices + Tiled/LDtk descriptors with zero pixel duplication.

    Supports named `boxes` (`{"lantern": [x, y, w, h], ...}`), regular grids (`rows`, `cols`),
    auto-detected foreground prop islands, and Wang-16 / Blob-47 autotile topology manifests.
    """
    if isinstance(image_or_path, (str, Path)):
        src_path: Path | None = Path(image_or_path).resolve()
        sheet = load_image_rgba(src_path)
    else:
        src_path = None
        sheet = as_rgba(image_or_path)

    sh, sw = sheet.shape[:2]
    out_path = Path(out_dir).resolve() if out_dir is not None else None
    if image_rel_path is not None:
        rel_img = str(image_rel_path).replace("\\", "/")
    elif src_path is not None and out_path is not None:
        rel_img = _rel_posix(src_path, out_path)
    elif src_path is not None:
        rel_img = src_path.name
    else:
        rel_img = "sheet.webp"

    raw_items: list[tuple[str, tuple[int, int, int, int]]] = []
    if boxes is not None:
        if isinstance(boxes, Mapping):
            for name, bx in boxes.items():
                require(len(bx) == 4, f"Box for {name!r} must be [x, y, w, h]")
                raw_items.append((str(name), (int(bx[0]), int(bx[1]), int(bx[2]), int(bx[3]))))
        else:
            for idx, entry in enumerate(boxes):
                name = str(entry.get("id") or entry.get("name") or f"prop_{idx}")
                bx = entry["box"]
                raw_items.append((name, (int(bx[0]), int(bx[1]), int(bx[2]), int(bx[3]))))
    elif rows is not None and cols is not None:
        r_g = _int_in(rows, 1, 256, "rows")
        c_g = _int_in(cols, 1, 256, "cols")
        g_boxes = _grid_cell_boxes(sw, sh, r_g, c_g)
        for idx, (x0, y0, x1, y1) in enumerate(g_boxes):
            lbl = str(labels[idx]) if (labels and idx < len(labels)) else f"prop_{idx}"
            if lbl.lower() in ("empty", "skip", "-"):
                continue
            if not np.any(sheet[y0:y1, x0:x1, 3] >= alpha_threshold):
                continue
            raw_items.append((lbl, (x0, y0, x1 - x0, y1 - y0)))
    elif autotile is not None and tile_size is not None:
        ts = _int_in(tile_size, 4, 256, "tile_size")
        c_g, r_g = max(1, sw // ts), max(1, sh // ts)
        masks = WANG16_MASKS if autotile == "wang16" else BLOB47_MASKS
        for idx in range(min(r_g * c_g, len(masks))):
            tx = (idx % c_g) * ts
            ty = (idx // c_g) * ts
            raw_items.append((f"tile_{masks[idx]:03d}", (tx, ty, ts, ts)))
    else:
        # Auto-detect prop islands on the sheet with nearby detail grouping
        solid = (sheet[:, :, 3] >= max(alpha_threshold, 64)).astype(np.uint8)
        merge_gap = max(6, round_half_up(min(sw, sh) / 64.0))
        k_merge = np.ones((merge_gap, merge_gap), dtype=np.uint8)
        grouped = cv.dilate(solid, k_merge)
        num_cc, _, cc_stats, _ = cv.connectedComponentsWithStats(grouped, connectivity=8)
        detected: list[tuple[int, int, int, int]] = []
        for cid in range(1, num_cc):
            gx = int(cc_stats[cid, cv.CC_STAT_LEFT])
            gy = int(cc_stats[cid, cv.CC_STAT_TOP])
            gw = int(cc_stats[cid, cv.CC_STAT_WIDTH])
            gh = int(cc_stats[cid, cv.CC_STAT_HEIGHT])
            sub = sheet[gy : gy + gh, gx : gx + gw, 3] >= alpha_threshold
            if int(sub.sum()) < min_area:
                continue
            ys, xs = np.nonzero(sub)
            px0, py0 = gx + int(xs.min()), gy + int(ys.min())
            px1, py1 = gx + int(xs.max()) + 1, gy + int(ys.max()) + 1
            detected.append((px0, py0, px1 - px0, py1 - py0))
        # Sort row-major
        detected.sort(key=lambda b: (b[1] + b[3] // 2, b[0]))
        for idx, b in enumerate(detected):
            lbl = str(labels[idx]) if (labels and idx < len(labels)) else f"prop_{idx}"
            raw_items.append((lbl, b))

    require(len(raw_items) >= 1, "No visible props or tiles found in sheet")
    if autotile is not None:
        require(autotile in ("wang16", "blob47"), "autotile must be 'wang16', 'blob47', or None")

    props_out: list[dict[str, Any]] = []
    for idx, (name, (bx, by, bw, bh)) in enumerate(raw_items):
        require(0 <= bx and 0 <= by and bw >= 1 and bh >= 1 and bx + bw <= sw and by + bh <= sh, f"Prop {name!r} box outside sheet")
        crop = sheet[by : by + bh, bx : bx + bw]
        vis = crop[:, :, 3] >= alpha_threshold
        if vis.any():
            ys, xs = np.nonzero(vis)
            cx0, cy0 = int(xs.min()), int(ys.min())
            cx1, cy1 = int(xs.max()) + 1, int(ys.max()) + 1
            ch_vis = max(1, cy1 - cy0)
            # Support band = bottom 25% of visible prop height (bases, posts, crates, lanterns)
            sup_y0 = max(cy0, cy1 - max(2, round_half_up(0.25 * ch_vis)))
            sup_xs = np.flatnonzero(vis[sup_y0:cy1, :].any(axis=0))
            anc_x = float(0.5 * (int(sup_xs[0]) + int(sup_xs[-1]) + 1)) if sup_xs.size else 0.5 * (cx0 + cx1)
            anc_y = float(cy1)
            sup_w = float(int(sup_xs[-1]) - int(sup_xs[0]) + 1) if sup_xs.size else float(cx1 - cx0)
            fp_depth = max(4.0, round(0.32 * min(float(ch_vis), sup_w), 2))
        else:
            cx0, cy0, cx1, cy1 = 0, 0, bw, bh
            anc_x, anc_y = 0.5 * bw, float(bh)
            sup_w, fp_depth = float(bw), max(4.0, 0.25 * bh)

        piv_x = min(1.0, max(0.0, anc_x / float(bw)))
        piv_y = min(1.0, max(0.0, anc_y / float(bh)))
        occ_class = "tall" if (cy1 - cy0) > 1.15 * (cx1 - cx0) else "low"

        prop_rec: dict[str, Any] = {
            "id": name,
            "index": int(idx),
            "box": [int(bx), int(by), int(bw), int(bh)],
            "contentBox": [int(bx + cx0), int(by + cy0), int(cx1 - cx0), int(cy1 - cy0)],
            "anchorPx": [round(anc_x, 2), round(anc_y, 2)],
            "pivot": [round(piv_x, 5), round(piv_y, 5)],
            "occlusionClass": occ_class,
            "footprint": {
                "shape": "ellipse",
                "x": round(anc_x - 0.5 * sup_w, 2),
                "y": round(anc_y - fp_depth, 2),
                "width": round(sup_w, 2),
                "depth": round(fp_depth, 2),
            },
        }
        if autotile == "wang16" and idx < len(WANG16_MASKS):
            m = WANG16_MASKS[idx]
            prop_rec["wangMask"] = m
            prop_rec["wangCorners"] = {
                "NW": (m >> 3) & 1,
                "NE": (m >> 2) & 1,
                "SW": (m >> 1) & 1,
                "SE": m & 1,
            }
        elif autotile == "blob47" and idx < len(BLOB47_MASKS):
            prop_rec["blobMask"] = BLOB47_MASKS[idx]
        props_out.append(prop_rec)

    max_tw = max(p["box"][2] for p in props_out)
    max_th = max(p["box"][3] for p in props_out)

    # Tiled 1.10 JSON Tileset descriptor (sub-rect region properties + collision footprints, zero pixel copy!)
    tiled_tiles: list[dict[str, Any]] = []
    wang_tiles: list[dict[str, Any]] = []
    for p in props_out:
        bx, by, bw, bh = p["box"]
        fp = p["footprint"]
        tile_entry: dict[str, Any] = {
            "id": p["index"],
            "type": p["id"],
            "x": bx,
            "y": by,
            "width": bw,
            "height": bh,
            "properties": [
                {"name": "id", "type": "string", "value": p["id"]},
                {"name": "pivotX", "type": "float", "value": p["pivot"][0]},
                {"name": "pivotY", "type": "float", "value": p["pivot"][1]},
                {"name": "anchorX", "type": "float", "value": p["anchorPx"][0]},
                {"name": "anchorY", "type": "float", "value": p["anchorPx"][1]},
                {"name": "occlusionClass", "type": "string", "value": p["occlusionClass"]},
            ],
            "objectgroup": {
                "draworder": "index",
                "name": "footprint",
                "type": "objectgroup",
                "visible": True,
                "opacity": 1,
                "x": 0,
                "y": 0,
                "objects": [
                    {
                        "id": 1,
                        "name": "base",
                        "type": "footprint",
                        "x": fp["x"],
                        "y": fp["y"],
                        "width": fp["width"],
                        "height": fp["depth"],
                        "ellipse": fp["shape"] == "ellipse",
                        "rotation": 0,
                        "visible": True,
                    }
                ],
            },
        }
        tiled_tiles.append(tile_entry)
        if "wangCorners" in p:
            wc = p["wangCorners"]
            # Tiled Wang ID array order: [Top, TopRight, Right, BottomRight, Bottom, BottomLeft, Left, TopLeft]
            wang_tiles.append(
                {
                    "tileid": p["index"],
                    "wangid": [0, wc["NE"] + 1, 0, wc["SE"] + 1, 0, wc["SW"] + 1, 0, wc["NW"] + 1],
                }
            )

    tiled_doc: dict[str, Any] = {
        "type": "tileset",
        "version": "1.10",
        "tiledversion": "1.11.0",
        "name": src_path.stem if src_path is not None else "playx_props",
        "image": rel_img,
        "imagewidth": int(sw),
        "imageheight": int(sh),
        "tilewidth": int(max_tw),
        "tileheight": int(max_th),
        "tilecount": len(props_out),
        "columns": 0,
        "margin": 0,
        "spacing": 0,
        "tiles": tiled_tiles,
    }
    if wang_tiles:
        tiled_doc["wangsets"] = [
            {
                "name": "terrain_corners",
                "type": "corner",
                "tile": -1,
                "colors": [
                    {"color": "#3b5dc9", "name": "terrain_a", "probability": 1, "tile": -1},
                    {"color": "#5aa344", "name": "terrain_b", "probability": 1, "tile": -1},
                ],
                "wangtiles": wang_tiles,
            }
        ]

    # LDtk 1.5.3 compatible TilesetDef + EntityDef slices referencing rel_img directly
    tileset_uid = 100
    grid_sz = int(tile_size) if tile_size is not None else 16
    ldtk_entities = []
    ldtk_custom_data = []
    for i, p in enumerate(props_out):
        bx, by, bw, bh = p["box"]
        ident = re.sub(r"[^A-Za-z0-9_]+", "_", p["id"]).strip("_") or f"Prop_{i}"
        if ident[0].isdigit():
            ident = "P_" + ident
        ldtk_entities.append(
            {
                "identifier": ident,
                "uid": 200 + i,
                "iid": str(uuid.uuid5(_IID_NAMESPACE, f"entity:{ident}:{i}")),
                "width": bw,
                "height": bh,
                "pivotX": p["pivot"][0],
                "pivotY": p["pivot"][1],
                "renderMode": "Tile",
                "tileRenderMode": "FullSizeUncropped",
                "tilesetId": tileset_uid,
                "tileRect": {"tilesetUid": tileset_uid, "x": bx, "y": by, "w": bw, "h": bh},
                "tags": [p["occlusionClass"]],
            }
        )
        ldtk_custom_data.append(
            {
                "tileId": i,
                "data": json.dumps(
                    {
                        "id": p["id"],
                        "box": p["box"],
                        "anchorPx": p["anchorPx"],
                        "footprint": p["footprint"],
                        **({"wangMask": p["wangMask"]} if "wangMask" in p else {}),
                        **({"blobMask": p["blobMask"]} if "blobMask" in p else {}),
                    },
                    separators=(",", ":"),
                ),
            }
        )

    ldtk_doc = {
        "jsonVersion": "1.5.3",
        "schema": "playx/ldtk-slices/1",
        "defs": {
            "tilesets": [
                {
                    "identifier": re.sub(r"[^A-Za-z0-9_]+", "_", (src_path.stem if src_path else "PlayxProps")) or "PlayxProps",
                    "uid": tileset_uid,
                    "relPath": rel_img,
                    "pxWid": int(sw),
                    "pxHei": int(sh),
                    "tileGridSize": grid_sz,
                    "__cWid": sw // max(1, grid_sz),
                    "__cHei": sh // max(1, grid_sz),
                    "spacing": 0,
                    "padding": 0,
                    "tags": ["autotile" if autotile else "props"],
                    "enumTags": [],
                    "customData": ldtk_custom_data,
                    "savedSelections": [],
                }
            ],
            "entities": ldtk_entities,
        },
    }

    pack_doc = {
        "format": PROP_PACK_FORMAT,
        "image": rel_img,
        "imageSize": [int(sw), int(sh)],
        "autotile": autotile,
        "count": len(props_out),
        "props": props_out,
    }

    written: list[str] = []
    if out_path is not None:
        out_path.mkdir(parents=True, exist_ok=True)
        for fname, payload in (
            ("prop-pack.json", pack_doc),
            ("tiled-tileset.json", tiled_doc),
            ("ldtk-slices.json", ldtk_doc),
        ):
            fp_out = out_path / fname
            fp_out.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
            written.append(str(fp_out))

    return {
        "propPack": pack_doc,
        "tiled": tiled_doc,
        "ldtk": ldtk_doc,
        "files": written,
    }


def export_bundle(
    clip_dir: str | Path,
    out_dir: str | Path | None = None,
    *,
    name: str | None = None,
    targets: Sequence[str] = ("phaser", "godot", "aseprite", "tiled", "ldtk"),
    atlas_rel_path: str | None = None,
    clips: Mapping[str, Sequence[int] | Mapping[str, Any]] | None = None,
    events: Sequence[Mapping[str, Any]] | None = None,
    phaser_format: str = "array",
    pixel_art: bool = False,
    props: Mapping[str, Sequence[int]] | None = None,
) -> dict[str, Any]:
    """Export standard multi-engine descriptors from a PlayX baked clip folder (`clip.json` + `atlas.webp`).

    Zero pixel duplication: every generated descriptor references `atlas.webp` directly by relative POSIX path.
    Targets:
      - `phaser`   -> `phaser-atlas.json` (Phaser 3 JSON Array or JSON Hash + animation metadata)
      - `godot`    -> `frames.tres` (Godot 4 `SpriteFrames` format=3 resource, round-trip verified)
      - `aseprite` -> `aseprite.json` (Aseprite JSON Array with `frameTags`, `slices` pivot & exact ms)
      - `tiled`    -> `tiled-tileset.json` (Tiled 1.10 sub-rect tileset with anchors & footprints)
      - `ldtk`     -> `ldtk-slices.json` (LDtk 1.5.3 TilesetDef + EntityDef slices)
    """
    src_dir = Path(clip_dir).resolve()
    dest_dir = Path(out_dir).resolve() if out_dir is not None else src_dir
    require(phaser_format in ("array", "hash"), "phaser_format must be 'array' or 'hash'")
    allowed_targets = {"phaser", "godot", "aseprite", "tiled", "ldtk"}
    target_list = list(dict.fromkeys(str(t).strip().lower() for t in targets))
    require(len(target_list) >= 1 and not (set(target_list) - allowed_targets), f"Invalid targets: {target_list}")

    _, doc, sheet = load_playx_clip(src_dir)
    atlas_file = src_dir / ("atlas.webp" if (src_dir / "atlas.webp").is_file() else "atlas.png")
    rel_atlas = str(atlas_rel_path).replace("\\", "/") if atlas_rel_path else _rel_posix(atlas_file, dest_dir)

    hz = int(doc["hz"])
    pivot = _norm_pivot(doc["pivot"])
    raw_frames = doc["frames"]
    n_frames = len(raw_frames)
    atlas_w, atlas_h = int(doc["width"]), int(doc["height"])
    base_name = re.sub(r"[^A-Za-z0-9_-]+", "_", (name or src_dir.name)).strip("_") or "sprite"

    # Build clip slices (default: one clip covering [0, n_frames))
    clips_spec: list[dict[str, Any]] = []
    if clips:
        for cname, cspec in clips.items():
            if isinstance(cspec, Mapping):
                s_i, e_i = int(cspec["start"]), int(cspec["end"])
                c_loop = bool(cspec.get("loop", doc["loop"]))
            else:
                s_i, e_i = int(cspec[0]), int(cspec[1])
                c_loop = bool(doc["loop"])
            require(0 <= s_i < e_i <= n_frames, f"Clip {cname!r} range [{s_i}, {e_i}) outside 0..{n_frames}")
            clips_spec.append({"name": str(cname), "start": s_i, "end": e_i, "loop": c_loop, "frames": raw_frames[s_i:e_i]})
    else:
        clips_spec.append({"name": base_name, "start": 0, "end": n_frames, "loop": bool(doc["loop"]), "frames": raw_frames})

    # Cumulative half-up ms durations across all frames so sum(ms) is drift-free
    tick_edges = [0]
    for f in raw_frames:
        tick_edges.append(tick_edges[-1] + int(f["ticks"]))
    ms_edges = [round_half_up(t * 1000.0 / hz) for t in tick_edges]
    durations_ms = [max(1, ms_edges[i + 1] - ms_edges[i]) for i in range(n_frames)]

    dest_dir.mkdir(parents=True, exist_ok=True)
    written_files: dict[str, str] = {}
    verifications: dict[str, Any] = {}

    # 1. Phaser 3 JSON Array / Hash
    if "phaser" in target_list:
        ph_frames_list: list[dict[str, Any]] = []
        ph_frames_hash: dict[str, Any] = {}
        for i, (f, d_ms) in enumerate(zip(raw_frames, durations_ms)):
            bx, by, bw, bh = (int(v) for v in f["box"])
            fname = f"{base_name}_{i:04d}"
            entry = {
                "frame": {"x": bx, "y": by, "w": bw, "h": bh},
                "rotated": False,
                "trimmed": False,
                "spriteSourceSize": {"x": 0, "y": 0, "w": bw, "h": bh},
                "sourceSize": {"w": bw, "h": bh},
                "pivot": {"x": pivot[0], "y": pivot[1]},
                "anchor": {"x": pivot[0], "y": pivot[1]},
                "duration": int(d_ms),
                "ticks": int(f["ticks"]),
            }
            ph_frames_list.append({"filename": fname, **entry})
            ph_frames_hash[fname] = entry

        ph_anims = [
            {
                "key": c["name"],
                "type": "frame",
                "repeat": -1 if c["loop"] else 0,
                "frameRate": hz,
                "frames": [
                    {
                        "key": base_name,
                        "frame": f"{base_name}_{idx:04d}",
                        "duration": int(durations_ms[idx]),
                    }
                    for idx in range(c["start"], c["end"])
                ],
            }
            for c in clips_spec
        ]
        phaser_doc = {
            "frames": ph_frames_list if phaser_format == "array" else ph_frames_hash,
            "anims": ph_anims,
            "meta": {
                "app": "playx-anything/sprite_craft",
                "version": "1.0",
                "image": rel_atlas,
                "format": "RGBA8888",
                "size": {"w": atlas_w, "h": atlas_h},
                "scale": "1",
                "pixelArt": bool(pixel_art),
                "hz": hz,
                "sha256": doc["sha256"],
            },
        }
        ph_path = dest_dir / "phaser-atlas.json"
        ph_path.write_text(json.dumps(phaser_doc, indent=2) + "\n", encoding="utf-8")
        written_files["phaser"] = str(ph_path)
        verifications["phaser"] = {"format": phaser_format, "frames": n_frames, "anims": len(ph_anims)}

    # 2. Godot 4 SpriteFrames (.tres) with immediate round-trip parse verification
    if "godot" in target_list:
        tres_text = _build_godot_tres(rel_atlas, clips_spec, hz)
        parsed_tres = verify_godot_tres(tres_text)
        tres_path = dest_dir / "frames.tres"
        tres_path.write_text(tres_text, encoding="utf-8")
        written_files["godot"] = str(tres_path)
        verifications["godot"] = parsed_tres

    # 3. Aseprite-compatible Sprite Sheet JSON
    if "aseprite" in target_list:
        fw0, fh0 = int(raw_frames[0]["box"][2]), int(raw_frames[0]["box"][3])
        ase_frames = []
        for i, (f, d_ms) in enumerate(zip(raw_frames, durations_ms)):
            bx, by, bw, bh = (int(v) for v in f["box"])
            ase_frames.append(
                {
                    "filename": f"{base_name} {i}.aseprite",
                    "frame": {"x": bx, "y": by, "w": bw, "h": bh},
                    "rotated": False,
                    "trimmed": False,
                    "spriteSourceSize": {"x": 0, "y": 0, "w": bw, "h": bh},
                    "sourceSize": {"w": bw, "h": bh},
                    "duration": int(d_ms),
                }
            )
        frame_tags = []
        for c in clips_spec:
            tag: dict[str, Any] = {
                "name": c["name"],
                "from": int(c["start"]),
                "to": int(c["end"] - 1),
                "direction": "forward",
                "color": "#000000ff",
            }
            if not c["loop"]:
                tag["repeat"] = "1"
            if events:
                tag_ev = [dict(ev) for ev in events if c["start"] <= int(ev.get("frame", 0)) < c["end"]]
                if tag_ev:
                    tag["data"] = json.dumps({"events": tag_ev}, separators=(",", ":"))
            frame_tags.append(tag)

        ase_doc = {
            "frames": ase_frames,
            "meta": {
                "app": "playx-anything/sprite_craft",
                "version": "1.0",
                "image": rel_atlas,
                "format": "RGBA8888",
                "size": {"w": atlas_w, "h": atlas_h},
                "scale": "1",
                "frameTags": frame_tags,
                "layers": [{"name": "sprite", "opacity": 255, "blendMode": "normal"}],
                "slices": [
                    {
                        "name": "pivot",
                        "color": "#0000ffff",
                        "data": json.dumps({"pivot": pivot}, separators=(",", ":")),
                        "keys": [
                            {
                                "frame": 0,
                                "bounds": {"x": 0, "y": 0, "w": fw0, "h": fh0},
                                "pivot": {
                                    "x": round_half_up(pivot[0] * fw0),
                                    "y": round_half_up(pivot[1] * fh0),
                                },
                            }
                        ],
                    }
                ],
            },
        }
        ase_path = dest_dir / "aseprite.json"
        ase_path.write_text(json.dumps(ase_doc, indent=2) + "\n", encoding="utf-8")
        written_files["aseprite"] = str(ase_path)
        verifications["aseprite"] = {"frames": len(ase_frames), "tags": len(frame_tags), "totalMs": sum(durations_ms)}

    # 4. Tiled / LDtk slice descriptors (without duplicating pixels)
    if "tiled" in target_list or "ldtk" in target_list:
        prop_boxes = (
            dict(props)
            if props is not None
            else {f"{base_name}_{i:02d}": [int(v) for v in f["box"]] for i, f in enumerate(raw_frames)}
        )
        sliced = slice_prop_sheet(
            sheet,
            out_dir=None,
            image_rel_path=rel_atlas,
            boxes=prop_boxes,
        )
        if "tiled" in target_list:
            t_path = dest_dir / "tiled-tileset.json"
            t_path.write_text(json.dumps(sliced["tiled"], indent=2) + "\n", encoding="utf-8")
            written_files["tiled"] = str(t_path)
            verifications["tiled"] = {"tiles": sliced["tiled"]["tilecount"]}
        if "ldtk" in target_list:
            l_path = dest_dir / "ldtk-slices.json"
            l_path.write_text(json.dumps(sliced["ldtk"], indent=2) + "\n", encoding="utf-8")
            written_files["ldtk"] = str(l_path)
            verifications["ldtk"] = {"entities": len(sliced["ldtk"]["defs"]["entities"])}

    fw_ref, fh_ref = int(raw_frames[0]["box"][2]), int(raw_frames[0]["box"][3])
    ax_px, ay_px = pivot[0] * fw_ref, pivot[1] * fh_ref
    report = {
        "format": EXPORT_FORMAT,
        "name": base_name,
        "atlasImage": rel_atlas,
        "atlasSha256": doc["sha256"],
        "atlasSize": [atlas_w, atlas_h],
        "pixelsDuplicatedBytes": 0,
        "pivot": pivot,
        "engineAnchorMapping": {
            "phaserOrigin": pivot,
            "godotAnimatedSprite2D": {
                "centered": False,
                "offset": [round(-ax_px, 3), round(-ay_px, 3)],
                "textureFilter": 1 if pixel_art else 2,
            },
            "asepritePivotPx": [round_half_up(ax_px), round_half_up(ay_px)],
        },
        "targets": target_list,
        "files": written_files,
        "verifications": verifications,
    }
    return report


# ---------------------------------------------------------------------------
# Visual Proof Strip Renderers
# ---------------------------------------------------------------------------


def _checker_composite(rgba: np.ndarray, *, light: bool = False, cell: int = 8) -> np.ndarray:
    h, w = rgba.shape[:2]
    yy, xx = np.mgrid[:h, :w]
    parity = ((xx // cell) + (yy // cell)) % 2
    c0 = np.array([234, 224, 204] if light else [24, 29, 44], dtype=np.float32)
    c1 = np.array([214, 202, 180] if light else [34, 41, 60], dtype=np.float32)
    bg = np.where(parity[:, :, None] == 0, c0, c1)
    a = rgba[:, :, 3:4].astype(np.float32) / 255.0
    comp = rgba[:, :, :3].astype(np.float32) * a + bg * (1.0 - a)
    return np.clip(np.rint(comp), 0, 255).astype(np.uint8)


def render_hibit_proof(
    source_frames: Sequence[np.ndarray],
    pixel_frames: Sequence[np.ndarray],
    palette_doc: Mapping[str, Any],
    *,
    max_cols: int = 8,
    display_height: int = 192,
) -> np.ndarray:
    """Render a side-by-side / stacked visual proof comparing high-res painted frames vs crisp Hi-Bit sprites + locked palette."""
    src_seq = as_rgba_sequence(source_frames)[:max_cols]
    pix_seq = as_rgba_sequence(pixel_frames)[:max_cols]
    cols = min(len(src_seq), len(pix_seq))

    ph, pw = pix_seq[0].shape[:2]
    zoom = max(1, round_half_up(display_height / float(max(1, ph))))
    cell_h = ph * zoom
    cell_w = pw * zoom
    pad = 10
    header_h = 44
    swatch_h = 42
    canvas_w = pad + cols * (cell_w + pad)
    canvas_h = header_h + 2 * (cell_h + pad) + swatch_h + pad

    board = np.full((canvas_h, canvas_w, 3), (17, 22, 36), dtype=np.uint8)
    cv.putText(
        board,
        f"PlayX Hi-Bit Finish & Cross-Frame Palette Lock ({pw}x{ph} logical -> {zoom}x nearest, {palette_doc['count']} colors)",
        (pad, 28),
        cv.FONT_HERSHEY_SIMPLEX,
        0.54,
        (245, 232, 198),
        1,
        cv.LINE_AA,
    )

    for i in range(cols):
        x0 = pad + i * (cell_w + pad)
        # Top row: source high-res frame scaled smoothly to cell_w x cell_h
        s_im = src_seq[i]
        scale_s = min(cell_w / float(s_im.shape[1]), cell_h / float(s_im.shape[0]))
        rw, rh = max(1, round_half_up(s_im.shape[1] * scale_s)), max(1, round_half_up(s_im.shape[0] * scale_s))
        s_small = straight_u8(cv.resize(premul_f32(s_im), (rw, rh), interpolation=cv.INTER_AREA))
        s_box = np.zeros((cell_h, cell_w, 4), dtype=np.uint8)
        oy, ox = (cell_h - rh) // 2, (cell_w - rw) // 2
        s_box[oy : oy + rh, ox : ox + rw] = s_small
        y_top = header_h
        board[y_top : y_top + cell_h, x0 : x0 + cell_w] = _checker_composite(s_box, light=False)
        cv.putText(board, f"src #{i}", (x0 + 6, y_top + 18), cv.FONT_HERSHEY_SIMPLEX, 0.42, (180, 200, 225), 1, cv.LINE_AA)

        # Bottom row: crisp Hi-Bit pixel-art frame enlarged via exact integer nearest-neighbor
        p_up = np.repeat(np.repeat(pix_seq[i], zoom, axis=0), zoom, axis=1)
        y_bot = header_h + cell_h + pad
        board[y_bot : y_bot + cell_h, x0 : x0 + cell_w] = _checker_composite(p_up, light=(i % 2 == 1))
        cv.putText(
            board,
            f"1x->{zoom}x #{i}",
            (x0 + 6, y_bot + 18),
            cv.FONT_HERSHEY_SIMPLEX,
            0.42,
            (40, 45, 60) if (i % 2 == 1) else (255, 212, 118),
            1,
            cv.LINE_AA,
        )

    # Locked palette swatch bar at bottom
    pal_colors = palette_doc["colors"]
    sw_y = header_h + 2 * (cell_h + pad) + 4
    avail_w = canvas_w - 2 * pad
    sw_w = max(12, avail_w // max(1, len(pal_colors)))
    for ci, col in enumerate(pal_colors):
        sx = pad + ci * sw_w
        if sx + sw_w > canvas_w - pad:
            break
        board[sw_y : sw_y + 28, sx : sx + sw_w - 2] = np.array(col, dtype=np.uint8)
        cv.rectangle(board, (sx, sw_y), (sx + sw_w - 3, sw_y + 27), (235, 235, 245), 1)

    return np.dstack([board, np.full((canvas_h, canvas_w), 255, dtype=np.uint8)])


def render_breakable_proof(prop_rgba: np.ndarray, fracture: Mapping[str, Any]) -> np.ndarray:
    """Render 4-panel visual proof: Intact Prop | Interlocking Fracture Map | Burst t=0.18s | Burst t=0.38s."""
    rgba = as_rgba(prop_rgba)
    cx, cy, cw, ch = (int(v) for v in fracture["contentBox"])
    span = max(cw, ch)
    pad_x = max(36, round_half_up(0.46 * span))
    pad_top = max(44, round_half_up(0.48 * span))
    pad_bot = max(56, round_half_up(0.68 * span))
    panel_w = cw + 2 * pad_x
    panel_h = ch + pad_top + pad_bot
    ox, oy = pad_x - cx, pad_top - cy

    header_h = 44
    gap = 12
    total_w = gap + 4 * (panel_w + gap)
    total_h = header_h + panel_h + gap
    board = np.full((total_h, total_w, 3), (17, 22, 36), dtype=np.uint8)

    cv.putText(
        board,
        f"PlayX Breakable Prop Fracture ({fracture['pieces']} interlocking debris pieces, CoM pivots & impulse vectors)",
        (gap, 28),
        cv.FONT_HERSHEY_SIMPLEX,
        0.54,
        (245, 232, 198),
        1,
        cv.LINE_AA,
    )

    tint_palette = [
        (248, 92, 62),
        (92, 214, 255),
        (255, 205, 96),
        (134, 235, 162),
        (214, 132, 255),
        (255, 146, 178),
        (110, 242, 218),
        (235, 230, 130),
    ]

    def _paste_rgba(dst_panel: np.ndarray, patch: np.ndarray, px: int, py: int) -> None:
        ph, pw = patch.shape[:2]
        x0, y0 = max(0, px), max(0, py)
        x1, y1 = min(dst_panel.shape[1], px + pw), min(dst_panel.shape[0], py + ph)
        if x1 <= x0 or y1 <= y0:
            return
        sub = patch[y0 - py : y1 - py, x0 - px : x1 - px]
        a = sub[:, :, 3:4].astype(np.float32) / 255.0
        dst_panel[y0:y1, x0:x1] = np.clip(
            np.rint(sub[:, :, :3].astype(np.float32) * a + dst_panel[y0:y1, x0:x1].astype(np.float32) * (1.0 - a)),
            0,
            255,
        ).astype(np.uint8)

    titles = ["1. Intact Prop", "2. Interlocking Partition", "3. Impulse Burst (t=0.18s)", "4. Debris Flight (t=0.36s)"]
    burst_times = [0.0, 0.0, 0.18, 0.36]

    for p_idx in range(4):
        px0 = gap + p_idx * (panel_w + gap)
        panel_rgba = np.zeros((panel_h, panel_w, 4), dtype=np.uint8)
        panel = _checker_composite(panel_rgba, light=False)

        if p_idx == 0:
            _paste_rgba(panel, rgba, ox, oy)
        elif p_idx == 1:
            for i, part in enumerate(fracture["parts"]):
                bx, by, _, _ = part["canvasBox"]
                p_im = part["rgba"].copy()
                tint = np.array(tint_palette[i % len(tint_palette)], dtype=np.float32)
                vis = p_im[:, :, 3] > 0
                p_im[vis, :3] = np.clip(0.52 * p_im[vis, :3].astype(np.float32) + 0.48 * tint, 0, 255).astype(np.uint8)
                _paste_rgba(panel, p_im, ox + bx, oy + by)
            for i, part in enumerate(fracture["parts"]):
                wcx, wcy = part["worldCenter"]
                ivx, ivy = part["impulse"]
                c_pt = (round_half_up(ox + wcx), round_half_up(oy + wcy))
                e_pt = (round_half_up(ox + wcx + ivx * 28 * part["speedScale"]), round_half_up(oy + wcy + ivy * 28 * part["speedScale"]))
                col = tint_palette[i % len(tint_palette)]
                cv.arrowedLine(panel, c_pt, e_pt, col, 2, cv.LINE_AA, tipLength=0.28)
                cv.circle(panel, c_pt, 4, (255, 255, 255), -1, cv.LINE_AA)
        else:
            dt = burst_times[p_idx]
            travel = 0.30 * span
            gravity = 0.18 * span
            for i, part in enumerate(fracture["parts"]):
                p_im = part["rgba"]
                piv_x, piv_y = part["pivotPx"]
                angle_deg = math.degrees(part["angularImpulse"] * dt * 2.4)
                rot_mat = cv.getRotationMatrix2D((float(piv_x), float(piv_y)), -angle_deg, 1.0)
                rot_pm = cv.warpAffine(
                    premul_f32(p_im),
                    rot_mat,
                    (p_im.shape[1], p_im.shape[0]),
                    flags=cv.INTER_LINEAR,
                    borderMode=cv.BORDER_CONSTANT,
                )
                rot_rgba = straight_u8(rot_pm)
                dx = part["impulse"][0] * part["speedScale"] * travel * (dt / 0.36)
                dy = part["impulse"][1] * part["speedScale"] * travel * (dt / 0.36) + 0.5 * gravity * ((dt / 0.36) ** 2)
                bx, by, _, _ = part["canvasBox"]
                _paste_rgba(panel, rot_rgba, round_half_up(ox + bx + dx), round_half_up(oy + by + dy))

        cv.rectangle(panel, (0, 0), (panel_w - 1, panel_h - 1), (56, 70, 98), 1)
        cv.putText(panel, titles[p_idx], (10, 22), cv.FONT_HERSHEY_SIMPLEX, 0.46, (255, 220, 140), 1, cv.LINE_AA)
        board[header_h : header_h + panel_h, px0 : px0 + panel_w] = panel

    return np.dstack([board, np.full((total_h, total_w), 255, dtype=np.uint8)])


# ---------------------------------------------------------------------------
# Command-Line Interface
# ---------------------------------------------------------------------------


def _load_frames_from_arg(input_path: Path, cells_json: Path | None = None) -> tuple[list[np.ndarray], list[int], list[float], bool]:
    """Load frames + ticks + pivot + loop from a PlayX clip folder, a frames folder, or a sprite sheet."""
    if input_path.is_dir() and (input_path / "clip.json").is_file():
        frames, doc, _ = load_playx_clip(input_path)
        ticks = [int(f["ticks"]) for f in doc["frames"]]
        return frames, ticks, list(doc["pivot"]), bool(doc["loop"])
    if input_path.is_dir():
        files = sorted(
            (p for p in input_path.iterdir() if p.suffix.lower() in (".png", ".webp") and p.is_file()),
            key=lambda p: [int(tok) if tok.isdigit() else tok.lower() for tok in re.split(r"(\d+)", p.name)],
        )
        require(len(files) >= 1, f"No PNG/WebP frames found in {input_path}")
        frames = [load_image_rgba(p) for p in files]
        return frames, [5] * len(frames), [0.5, 0.94], False

    sheet = load_image_rgba(input_path)
    if cells_json is not None:
        spec = json.loads(cells_json.read_text(encoding="utf-8"))
        items = spec["cells"] if isinstance(spec, Mapping) and "cells" in spec else spec
        piv_default = spec.get("pivot", [0.5, 0.94]) if isinstance(spec, Mapping) else [0.5, 0.94]
        loop = bool(spec.get("loop", False)) if isinstance(spec, Mapping) else False
        geoms = []
        for it in items:
            x, y, bw, bh = (int(v) for v in it["box"])
            px, py = _norm_pivot(it.get("pivot"), tuple(piv_default))
            t = int(it.get("ticks", 4))
            geoms.append((x, y, bw, bh, round_half_up(bw * px), round_half_up(bh * py), t))
        left = max(g[4] for g in geoms)
        top = max(g[5] for g in geoms)
        width = left + max(g[2] - g[4] for g in geoms)
        height = top + max(g[3] - g[5] for g in geoms)
        frames = []
        ticks = []
        for x, y, bw, bh, px, py, t in geoms:
            canvas = np.zeros((height, width, 4), dtype=np.uint8)
            canvas[top - py : top - py + bh, left - px : left - px + bw] = sheet[y : y + bh, x : x + bw]
            frames.append(canvas)
            ticks.append(t)
        return frames, ticks, [left / float(width), top / float(height)], loop
    return [sheet], [5], [0.5, 0.94], False


def _stage_publish(target_dir: Path, writer) -> dict[str, Any]:
    require(not target_dir.exists(), f"Output folder already exists: {target_dir}")
    target_dir.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target_dir.parent, prefix=".craft-") as tmp:
        stage = Path(tmp) / "out"
        stage.mkdir(parents=True, exist_ok=True)
        result = writer(stage)
        require(not target_dir.exists(), f"Output folder already exists: {target_dir}")
        stage.rename(target_dir)
    return result


def build_cli_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="sprite_craft.py",
        description="PlayX offline 2D sprite Hi-Bit quantization, loop/retime craft, turnaround/breakable authoring & multi-engine export.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_pix = sub.add_parser("pixelize", help="Convert high-res RGBA frames/clip into crisp Hi-Bit pixel art")
    p_pix.add_argument("--input", type=Path, required=True)
    p_pix.add_argument("--cells", type=Path, help="Optional JSON cells spec when --input is a sprite sheet")
    p_pix.add_argument("--output-dir", type=Path, required=True)
    p_pix.add_argument("--grid-height", type=int, default=64)
    p_pix.add_argument("--pixel-size", type=float)
    p_pix.add_argument("--height-basis", choices=("subject", "canvas"), default="subject")
    p_pix.add_argument("--palette", type=Path, help="Optional locked palette.json to reuse across clips")
    p_pix.add_argument("--max-colors", type=int, default=16)
    p_pix.add_argument("--palette-method", choices=("kmeans", "median_cut"), default="kmeans")
    p_pix.add_argument("--outline", default="selective")
    p_pix.add_argument("--alpha-threshold", type=int, default=116)
    p_pix.add_argument("--upscale", type=int, default=1)
    p_pix.add_argument("--loop", action="store_true")

    p_lock = sub.add_parser("lock-palette", help="Lock frames/clip to an existing palette without shimmer")
    p_lock.add_argument("--input", type=Path, required=True)
    p_lock.add_argument("--palette", type=Path, required=True)
    p_lock.add_argument("--output-dir", type=Path, required=True)
    p_lock.add_argument("--mode", choices=("indexed", "chroma"), default="indexed")
    p_lock.add_argument("--alpha-threshold", type=int, default=128)
    p_lock.add_argument("--loop", action="store_true")

    p_loop = sub.add_parser("select-loop", help="Select optimal seamless loop window and drop duplicate holds")
    p_loop.add_argument("--input", type=Path, required=True)
    p_loop.add_argument("--cells", type=Path)
    p_loop.add_argument("--output-dir", type=Path, required=True)
    p_loop.add_argument("--fps", type=float, default=12.0)
    p_loop.add_argument("--kind", choices=("auto", "gait", "walk", "run", "idle", "hover"), default="auto")
    p_loop.add_argument("--dedupe-threshold", type=float, default=1.2)

    p_ret = sub.add_parser("retime", help="Apply gameplay anticipation / hit-stop / recovery tick curves")
    p_ret.add_argument("--input", type=Path, required=True)
    p_ret.add_argument("--output-dir", type=Path, required=True)
    p_ret.add_argument("--total-ticks", type=int)
    p_ret.add_argument("--contact-frame", default="auto")
    p_ret.add_argument("--contact-at", type=float)
    p_ret.add_argument("--contact-tick", type=int)
    p_ret.add_argument("--anticipation", type=float, default=1.0)
    p_ret.add_argument("--contact", type=float, default=1.0)
    p_ret.add_argument("--hit-stop", type=int, default=0)
    p_ret.add_argument("--recovery", type=float, default=1.0)
    p_ret.add_argument("--no-preserve-budget", action="store_true")
    p_ret.add_argument("--kind", default="attack")

    p_turn = sub.add_parser("audit-turnaround", help="Validate 4-way or 8-way directional turnaround sprite sheet")
    p_turn.add_argument("--input", type=Path, required=True)
    p_turn.add_argument("--output-dir", type=Path)
    p_turn.add_argument("--directions", default="8")
    p_turn.add_argument("--rows", type=int)
    p_turn.add_argument("--cols", type=int)
    p_turn.add_argument("--frames-per-direction", type=int, default=1)
    p_turn.add_argument("--key")

    p_brk = sub.add_parser("breakable", help="Fracture a static prop RGBA sprite into 2..8 interlocking debris parts")
    p_brk.add_argument("--input", type=Path, required=True)
    p_brk.add_argument("--box", help="Optional x,y,w,h crop inside input sheet")
    p_brk.add_argument("--output-dir", type=Path, required=True)
    p_brk.add_argument("--pieces", type=int, default=4)
    p_brk.add_argument("--seed", type=int, default=7)
    p_brk.add_argument("--jaggedness", type=float, default=0.35)
    p_brk.add_argument("--crack-darken", type=float, default=0.0)

    p_exp = sub.add_parser("export", help="Export Phaser 3, Godot 4, Aseprite, Tiled & LDtk descriptors")
    p_exp.add_argument("--clip", type=Path, required=True)
    p_exp.add_argument("--output-dir", type=Path, required=True)
    p_exp.add_argument("--name")
    p_exp.add_argument("--targets", default="phaser,godot,aseprite,tiled,ldtk")
    p_exp.add_argument("--phaser-format", choices=("array", "hash"), default="array")
    p_exp.add_argument("--pixel-art", action="store_true")

    p_prp = sub.add_parser("slice-props", help="Slice 2D scene prop/autotile sheet without duplicating pixels")
    p_prp.add_argument("--input", type=Path, required=True)
    p_prp.add_argument("--output-dir", type=Path, required=True)
    p_prp.add_argument("--boxes", type=Path, help="Optional JSON mapping/list of prop boxes")
    p_prp.add_argument("--rows", type=int)
    p_prp.add_argument("--cols", type=int)
    p_prp.add_argument("--labels")
    p_prp.add_argument("--autotile", choices=("wang16", "blob47"))
    p_prp.add_argument("--tile-size", type=int)

    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = build_cli_parser().parse_args(argv)
    cmd = args.command

    if cmd == "pixelize":
        frames, ticks, pivot, loop_in = _load_frames_from_arg(args.input.resolve(), args.cells.resolve() if args.cells else None)
        pal_in = json.loads(args.palette.read_text(encoding="utf-8")) if args.palette else None
        gh = None if args.pixel_size is not None else args.grid_height
        pix_frames, rep = pixelize_clip(
            frames,
            grid_height=gh,
            pixel_size=args.pixel_size,
            height_basis=args.height_basis,
            pivot=pivot,
            palette=pal_in,
            max_colors=args.max_colors,
            palette_method=args.palette_method,
            outline=args.outline,
            alpha_threshold=args.alpha_threshold,
            upscale=args.upscale,
            loop=bool(args.loop or loop_in),
        )

        def _write_pix(stage: Path) -> dict[str, Any]:
            baked = write_playx_clip(
                stage, pix_frames, ticks=ticks, pivot=rep["logicalPivot"], loop=bool(args.loop or loop_in)
            )
            (stage / "palette.json").write_text(json.dumps(rep["palette"], indent=2) + "\n", encoding="utf-8")
            (stage / "report.json").write_text(json.dumps(rep, indent=2) + "\n", encoding="utf-8")
            proof = render_hibit_proof(frames, pix_frames if args.upscale == 1 else [f[::args.upscale, ::args.upscale] for f in pix_frames], rep["palette"])
            save_image_rgba(stage / "hibit-proof.png", proof)
            return {"outputDir": str(args.output_dir), "logicalSize": rep["logicalSize"], "colors": rep["palette"]["count"], "atlasBytes": baked["atlasBytes"]}

        summary = _stage_publish(args.output_dir.resolve(), _write_pix)
        print(json.dumps(summary))
        return 0

    if cmd == "lock-palette":
        frames, ticks, pivot, loop_in = _load_frames_from_arg(args.input.resolve())
        pal_doc = json.loads(args.palette.read_text(encoding="utf-8")) if args.palette.suffix.lower() == ".json" else extract_palette([load_image_rgba(args.palette)])
        locked, rep = lock_palette(
            frames, pal_doc, mode=args.mode, alpha_threshold=args.alpha_threshold, loop=bool(args.loop or loop_in)
        )

        def _write_lock(stage: Path) -> dict[str, Any]:
            baked = write_playx_clip(stage, locked, ticks=ticks, pivot=pivot, loop=bool(args.loop or loop_in))
            (stage / "report.json").write_text(json.dumps(rep, indent=2) + "\n", encoding="utf-8")
            return {"outputDir": str(args.output_dir), "atlasBytes": baked["atlasBytes"], **rep}

        summary = _stage_publish(args.output_dir.resolve(), _write_lock)
        print(json.dumps(summary))
        return 0

    if cmd == "select-loop":
        frames, _, pivot, _ = _load_frames_from_arg(args.input.resolve(), args.cells.resolve() if args.cells else None)
        sel = select_loop(frames, fps=args.fps, kind=args.kind, dedupe_threshold=args.dedupe_threshold)
        kept_frames = [frames[i] for i in sel["keptIndices"]]

        def _write_loop(stage: Path) -> dict[str, Any]:
            baked = write_playx_clip(stage, kept_frames, ticks=sel["ticks"], pivot=pivot, loop=True)
            (stage / "loop.json").write_text(json.dumps(sel, indent=2) + "\n", encoding="utf-8")
            return {"outputDir": str(args.output_dir), "start": sel["start"], "end": sel["end"], "keptFrames": len(kept_frames), "atlasBytes": baked["atlasBytes"]}

        summary = _stage_publish(args.output_dir.resolve(), _write_loop)
        print(json.dumps(summary))
        return 0

    if cmd == "retime":
        frames, doc, _ = load_playx_clip(args.input.resolve())
        cf: int | str = "auto" if args.contact_frame == "auto" else int(args.contact_frame)
        pairs = [(im, int(f["ticks"])) for im, f in zip(frames, doc["frames"])]
        ret = retime_clip(
            pairs,
            total_ticks=args.total_ticks,
            hz=int(doc["hz"]),
            contact_frame=cf,
            contact_at=args.contact_at,
            contact_tick=args.contact_tick,
            anticipation=args.anticipation,
            contact=args.contact,
            hit_stop=args.hit_stop,
            recovery=args.recovery,
            preserve_budget=not args.no_preserve_budget,
            kind=args.kind,
        )
        ret_doc = {k: v for k, v in ret.items() if k != "frames"}

        def _write_retime(stage: Path) -> dict[str, Any]:
            write_playx_clip(stage, frames, ticks=ret["ticks"], pivot=doc["pivot"], loop=bool(doc["loop"]), hz=int(doc["hz"]))
            (stage / "retime.json").write_text(json.dumps(ret_doc, indent=2) + "\n", encoding="utf-8")
            return {"outputDir": str(args.output_dir), "totalTicks": ret["totalTicks"], "contactFrame": ret["contactFrame"], "contactTick": ret["contactTick"]}

        summary = _stage_publish(args.output_dir.resolve(), _write_retime)
        print(json.dumps(summary))
        return 0

    if cmd == "audit-turnaround":
        sheet = load_image_rgba(args.input.resolve())
        dirs: Sequence[str] | int = int(args.directions) if args.directions in ("4", "8") else [s.strip() for s in args.directions.split(",")]
        qc = audit_turnaround(
            sheet,
            directions=dirs,
            rows=args.rows,
            cols=args.cols,
            frames_per_direction=args.frames_per_direction,
            key=args.key,
        )
        if args.output_dir:
            def _write_qc(stage: Path) -> dict[str, Any]:
                (stage / "turnaround-qc.json").write_text(json.dumps(qc, indent=2) + "\n", encoding="utf-8")
                return qc
            _stage_publish(args.output_dir.resolve(), _write_qc)
        print(json.dumps({"status": qc["status"], "horizon": qc["horizon"], "massBalance": qc["massBalance"]}))
        return 0

    if cmd == "breakable":
        im = load_image_rgba(args.input.resolve())
        if args.box:
            bx, by, bw, bh = (int(v) for v in args.box.split(","))
            im = im[by : by + bh, bx : bx + bw].copy()
        frac = split_breakable_prop(
            im,
            pieces=args.pieces,
            seed=args.seed,
            jaggedness=args.jaggedness,
            crack_darken=args.crack_darken,
        )

        def _write_brk(stage: Path) -> dict[str, Any]:
            parts_dir = stage / "parts"
            parts_dir.mkdir(exist_ok=True)
            json_parts = []
            for p in frac["parts"]:
                p_file = f"parts/{p['id']}.png"
                save_image_rgba(stage / p_file, p["rgba"])
                json_parts.append({k: v for k, v in p.items() if k != "rgba"} | {"file": p_file})
            manifest = {k: v for k, v in frac.items() if not k.startswith("_") and k != "parts"} | {"parts": json_parts}
            (stage / "breakable.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
            proof = render_breakable_proof(im, frac)
            save_image_rgba(stage / "breakable-proof.png", proof)
            return {"outputDir": str(args.output_dir), "pieces": frac["pieces"], "totalVisiblePixels": frac["totalVisiblePixels"]}

        summary = _stage_publish(args.output_dir.resolve(), _write_brk)
        print(json.dumps(summary))
        return 0

    if cmd == "export":
        t_list = [s.strip() for s in args.targets.split(",") if s.strip()]
        target_dir = args.output_dir.resolve()
        src_clip = args.clip.resolve()
        atlas_file = src_clip / ("atlas.webp" if (src_clip / "atlas.webp").is_file() else "atlas.png")
        final_rel = _rel_posix(atlas_file, target_dir)

        def _write_exp(stage: Path) -> dict[str, Any]:
            rep = export_bundle(
                src_clip,
                stage,
                name=args.name,
                targets=t_list,
                atlas_rel_path=final_rel,
                phaser_format=args.phaser_format,
                pixel_art=args.pixel_art,
            )
            (stage / "export-report.json").write_text(json.dumps(rep, indent=2) + "\n", encoding="utf-8")
            return rep

        rep = _stage_publish(target_dir, _write_exp)
        print(json.dumps({"outputDir": str(args.output_dir), "targets": rep["targets"], "atlasImage": rep["atlasImage"], "pixelsDuplicatedBytes": 0}))
        return 0

    if cmd == "slice-props":
        boxes_in = json.loads(args.boxes.read_text(encoding="utf-8")) if args.boxes else None
        lbls = [s.strip() for s in args.labels.split(",")] if args.labels else None
        target_dir = args.output_dir.resolve()
        src_img = args.input.resolve()
        final_rel = _rel_posix(src_img, target_dir)

        def _write_slice(stage: Path) -> dict[str, Any]:
            return slice_prop_sheet(
                src_img,
                stage,
                image_rel_path=final_rel,
                boxes=boxes_in,
                rows=args.rows,
                cols=args.cols,
                labels=lbls,
                autotile=args.autotile,
                tile_size=args.tile_size,
            )

        res = _stage_publish(target_dir, _write_slice)
        print(json.dumps({"outputDir": str(args.output_dir), "count": res["propPack"]["count"], "image": res["propPack"]["image"]}))
        return 0

    raise ValueError(f"Unhandled command: {cmd!r}")


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        sys.stderr.write(f"error: {exc}\n")
        raise SystemExit(1)
