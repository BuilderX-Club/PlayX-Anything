"""Generative key-pose in-betweening pipeline for large topological motion.

Generalizes Agent Sprite Forge's `painted_motion.py`, `forge_matte.py`,
`sheet_qc.py`, and `retime.py` engineering patterns into a self-contained
OpenCV + NumPy pipeline for any character, art style, and PlayX game:

1. `compose_between_guide`: builds registered visual guide sheets (`guide.png`,
   `before.png`, `after.png`) with subtle root/foot & head/hip height envelopes
   and structured animator instructions (planted-foot lock, weight transfer,
   limb/prop ownership, recommended non-conflicting chroma key).
2. `extract_cels`: extracts 1..K generated passing cels in row-major reading
   order from either transparent RGBA sheets or chroma-keyed sheets (`#00ff00`,
   `#ff00ff`, `#0000ff`, or auto-detected flat border ground) using weighted
   YCbCr + dominance soft matting, BT.601 luma-preserving despill, alpha
   hygiene (`alpha <= 4 -> 0`), and nearby detached-part ownership grouping.
3. `register_inbetweens`: normalizes generated cel scale smoothly between
   `before` and `after` contour heights (`alpha >= 127`) with volume-regularized
   posture protection, locks planted feet (`held_stance` foot-band correlation)
   or interpolates airborne apex arcs, and diagnoses/repairs off-palette drift.
4. `splice_timeline`: splices 1..K registered cels into specified intervals
   while subdividing original integer `ticks` with zero duration drift
   (`sum(sub_ticks) == original_ticks`).
"""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Sequence

import cv2 as cv
import numpy as np

cv.setNumThreads(2)

DECLARED_KEYS: dict[str, tuple[int, int, int]] = {
    "magenta": (255, 0, 255),
    "green": (0, 255, 0),
    "blue": (0, 0, 255),
}
SOLID_ALPHA = 127
_LUMA = (0.299, 0.587, 0.114)
_YCC = np.array(
    [
        [0.299, 0.587, 0.114],
        [-0.168736, -0.331264, 0.5],
        [0.5, -0.418688, -0.081312],
    ],
    np.float32,
)


# ---------------------------------------------------------------------------
# Validation & basic RGBA math
# ---------------------------------------------------------------------------


def _require(ok: bool, reason: str) -> None:
    if not ok:
        raise ValueError(reason)


def _as_rgba(image: np.ndarray) -> np.ndarray:
    _require(
        isinstance(image, np.ndarray)
        and image.dtype == np.uint8
        and image.ndim == 3
        and image.shape[2] in (3, 4),
        "Expected uint8 RGB or RGBA H×W image",
    )
    h, w = image.shape[:2]
    _require(1 <= min(h, w) and h * w <= 16_777_216, "Image size outside 1..16MP budget")
    if image.shape[2] == 4:
        return image.copy()
    return np.dstack([image, np.full((h, w), 255, np.uint8)])


def _validate_pair(before: np.ndarray, after: np.ndarray) -> None:
    _require(
        isinstance(before, np.ndarray)
        and isinstance(after, np.ndarray)
        and before.dtype == np.uint8
        and after.dtype == np.uint8
        and before.ndim == 3
        and after.ndim == 3
        and before.shape == after.shape
        and before.shape[2] == 4,
        "Expected matching uint8 RGBA H×W endpoint frames",
    )
    h, w = before.shape[:2]
    _require(4 <= min(h, w) and max(h, w) <= 4096, "Endpoint canvas outside 4..4096 px")


def _validate_pivot(pivot: Sequence[float] | None, default: tuple[float, float] = (0.5, 0.94)) -> list[float]:
    if pivot is None:
        return [float(default[0]), float(default[1])]
    _require(
        isinstance(pivot, (list, tuple))
        and len(pivot) == 2
        and all(
            not isinstance(v, bool)
            and isinstance(v, (int, float))
            and math.isfinite(v)
            and 0.0 <= v <= 1.0
            for v in pivot
        ),
        "Expected normalized [x, y] pivot in [0, 1]",
    )
    return [float(pivot[0]), float(pivot[1])]


def _premul(rgba: np.ndarray) -> np.ndarray:
    out = rgba.astype(np.float32)
    out[:, :, :3] *= out[:, :, 3:4] / 255.0
    return out


def _straight(pm: np.ndarray) -> np.ndarray:
    out = np.clip(np.rint(pm), 0, 255).astype(np.uint8)
    out[:, :, :3] = np.clip(
        np.rint(pm[:, :, :3] * 255.0 / np.maximum(pm[:, :, 3:4], 1.0)), 0, 255
    ).astype(np.uint8)
    out[out[:, :, 3] == 0] = 0
    return out


def _resize_rgba(rgba: np.ndarray, width: int, height: int) -> np.ndarray:
    _require(width >= 1 and height >= 1, "Target resize dimensions must be >= 1")
    if rgba.shape[1] == width and rgba.shape[0] == height:
        return rgba.copy()
    interp = (
        cv.INTER_AREA
        if (width <= rgba.shape[1] and height <= rgba.shape[0])
        else cv.INTER_CUBIC
    )
    return _straight(cv.resize(_premul(rgba), (width, height), interpolation=interp))


def _hex_rgb(rgb: Sequence[float]) -> str:
    return "#" + "".join(f"{int(round(float(c))):02x}" for c in rgb[:3])


# ---------------------------------------------------------------------------
# Forge-inspired Chroma Keying, Soft Matting, Despill & Alpha Hygiene
# ---------------------------------------------------------------------------


def _parse_key_rgb(key: Any) -> np.ndarray:
    if isinstance(key, str):
        text = key.strip().lower()
        if text in DECLARED_KEYS:
            return np.array(DECLARED_KEYS[text], np.float32)
        digits = text[1:] if text.startswith("#") else text
        if len(digits) == 6:
            try:
                return np.array(
                    [int(digits[i : i + 2], 16) for i in (0, 2, 4)], np.float32
                )
            except ValueError:
                pass
        raise ValueError(f"Unknown key {key!r}; expected magenta, green, blue, or #rrggbb")
    arr = np.asarray(key, dtype=np.float32).reshape(-1)
    _require(
        arr.shape == (3,) and bool(np.all(np.isfinite(arr))) and 0.0 <= arr.min() and arr.max() <= 255.0,
        f"Invalid RGB key {key!r}",
    )
    return arr


def _key_channels(key_rgb: np.ndarray) -> tuple[tuple[int, ...], tuple[int, ...], float]:
    high = tuple(int(c) for c in np.flatnonzero(key_rgb > 127.5))
    low = tuple(int(c) for c in np.flatnonzero(key_rgb <= 127.5))
    if not high or not low:
        return (), (), 0.0
    luma_gain = sum(_LUMA[c] for c in high)
    return high, low, luma_gain


def _dominance(rgb: np.ndarray, high: tuple[int, ...], low: tuple[int, ...]) -> np.ndarray:
    if not high or not low:
        return np.zeros(rgb.shape[:-1], np.float32)
    lead = rgb[..., high[0]] if len(high) == 1 else np.minimum(rgb[..., high[0]], rgb[..., high[1]])
    rest = rgb[..., low[0]] if len(low) == 1 else np.maximum(rgb[..., low[0]], rgb[..., low[1]])
    return lead - rest


def choose_key_color(
    *frames_rgba: np.ndarray,
    candidates: Sequence[str] = ("magenta", "green", "blue"),
) -> dict[str, Any]:
    """Pick the chroma key least present in the subject's solid pixels (Forge rule)."""
    samples = []
    for frame in frames_rgba:
        rgba = _as_rgba(frame)
        solid = rgba[:, :, 3] >= SOLID_ALPHA
        if solid.any():
            samples.append(rgba[solid][:, :3].astype(np.float32))
    _require(len(samples) > 0, "Cannot choose key color from empty transparent frames")
    subject = np.concatenate(samples, axis=0)
    scored = []
    for name in candidates:
        krgb = _parse_key_rgb(name)
        high, low, _ = _key_channels(krgb)
        dom = _dominance(subject, high, low)
        overlap = float(np.mean(dom >= 40.0))
        scored.append(
            {
                "name": name,
                "hex": _hex_rgb(krgb),
                "rgb": [int(v) for v in krgb],
                "overlapShare": round(overlap, 5),
                "rejected": overlap > 0.005,
            }
        )
    accepted = [row for row in scored if not row["rejected"]]
    best = accepted[0] if accepted else min(scored, key=lambda r: r["overlapShare"])
    return {
        "key": best["name"],
        "hex": best["hex"],
        "rgb": best["rgb"],
        "status": "ok" if accepted else "conflict",
        "candidates": scored,
    }


def _border_ring_mask(h: int, w: int, ring: int = 8) -> np.ndarray:
    r = min(ring, max(1, h // 4), max(1, w // 4))
    mask = np.zeros((h, w), bool)
    mask[:r, :] = True
    mask[-r:, :] = True
    mask[:, :r] = True
    mask[:, -r:] = True
    return mask


def _detect_backdrop(rgba: np.ndarray, key: Any = None) -> tuple[np.ndarray | None, dict[str, Any]]:
    """Estimate or resolve flat backdrop key, or return None when native alpha applies."""
    h, w = rgba.shape[:2]
    alpha = rgba[:, :, 3]
    ring = _border_ring_mask(h, w, 8)
    ring_total = max(1, int(ring.sum()))
    opaque_ring = ring & (alpha >= 250)
    opaque_share = float(opaque_ring.sum()) / ring_total
    has_native_alpha = bool((alpha < 240).any()) and opaque_share < 0.35

    if key is None or (isinstance(key, str) and key.strip().lower() == "none"):
        if has_native_alpha or (alpha.min() < 16 and opaque_share < 0.5):
            return None, {"mode": "native_alpha", "keyHex": None}
        if key is not None:
            return None, {"mode": "none", "keyHex": None}
        # Auto-detect flat border ground on an opaque sheet (Forge restore_key_ground / estimate_key)
        if opaque_share >= 0.65:
            samples = rgba[opaque_ring][:, :3].astype(np.float32)
            med = np.median(samples, axis=0)
            for _ in range(2):
                near = np.linalg.norm(samples - med, axis=1) <= 48.0
                if not near.any():
                    break
                med = np.median(samples[near], axis=0)
            flat_share = float((np.linalg.norm(samples - med, axis=1) <= 28.0).mean())
            if flat_share >= 0.68:
                return med.astype(np.float32), {
                    "mode": "auto_border_ground",
                    "keyHex": _hex_rgb(med),
                    "ringFlatShare": round(flat_share, 4),
                }
        _require(
            alpha.min() < 16,
            "Sheet has no transparency and no uniform border key ground; pass key='#rrggbb'",
        )
        return None, {"mode": "native_alpha", "keyHex": None}

    if isinstance(key, str) and key.strip().lower() == "auto":
        if has_native_alpha:
            return None, {"mode": "native_alpha", "keyHex": None}
        return _detect_backdrop(rgba, key=None)

    declared_rgb = _parse_key_rgb(key)
    # Refine declared key against border ring if generator drifted (e.g. off-magenta ground)
    if opaque_ring.any():
        samples = rgba[opaque_ring][:, :3].astype(np.float32)
        near = np.linalg.norm(samples - declared_rgb, axis=1) <= 150.0
        if float(near.sum()) / ring_total >= 0.12:
            first = np.median(samples[near], axis=0)
            close = np.linalg.norm(samples - first, axis=1) <= 48.0
            refined = np.median(samples[close], axis=0).astype(np.float32)
            return refined, {
                "mode": "refined_border_key",
                "declaredHex": _hex_rgb(declared_rgb),
                "keyHex": _hex_rgb(refined),
            }
    return declared_rgb, {
        "mode": "declared_key",
        "declaredHex": _hex_rgb(declared_rgb),
        "keyHex": _hex_rgb(declared_rgb),
    }


def _soft_key_matte(
    rgba: np.ndarray, key_rgb: np.ndarray, *, despill_edges: bool = True
) -> np.ndarray:
    """Forge-inspired weighted-YCbCr + dominance soft matte with luma-preserving despill."""
    rgb = rgba[:, :, :3].astype(np.float32)
    native_alpha = rgba[:, :, 3].astype(np.float32) / 255.0

    # Weighted YCbCr distance (w_chroma = 1.0 for full-chroma stills)
    s_img = rgb @ _YCC.T
    s_key = key_rgb @ _YCC.T
    diff_s = s_img - s_key
    dist_w = np.linalg.norm(diff_s, axis=2)

    high, low, luma_gain = _key_channels(key_rgb)
    dom_k = float(_dominance(key_rgb, high, low)) if high and low else 0.0
    dom_c = _dominance(rgb, high, low) if dom_k >= 35.0 else np.zeros(rgb.shape[:2], np.float32)

    t_bg, t_fg = 22.0, 56.0
    bg = dist_w <= t_bg
    if dom_k >= 35.0:
        bg |= (dom_c >= 0.55 * dom_k) & (dist_w < t_fg)

    # Smooth ramp alpha in transition zone, unmixing key contribution
    alpha = np.clip((dist_w - t_bg) / (t_fg - t_bg), 0.0, 1.0)
    if dom_k >= 35.0:
        alpha_dom = np.clip((0.82 * dom_k - dom_c) / max(12.0, 0.45 * dom_k), 0.0, 1.0)
        alpha = np.minimum(alpha, np.where(dist_w < t_fg * 1.25, alpha_dom, 1.0))
    alpha[bg] = 0.0
    alpha = np.where(alpha < 0.04, 0.0, np.where(alpha > 0.96, 1.0, alpha))
    alpha = np.minimum(alpha, native_alpha)

    # Unmix foreground colour in partial-alpha rim
    a3 = np.maximum(alpha[:, :, None], 0.18)
    unmixed = np.clip(key_rgb + (rgb - key_rgb) / a3, 0.0, 255.0)
    edge_zone = (alpha > 0.0) & (alpha < 0.99)
    out_rgb = np.where(edge_zone[:, :, None], unmixed, rgb)

    # BT.601 luma-preserving despill in a 3-px colour-clean rim near background
    if despill_edges and dom_k >= 35.0:
        bg_u8 = (alpha == 0.0).astype(np.uint8)
        k7 = np.ones((7, 7), np.uint8)
        near_bg = (cv.dilate(bg_u8, k7) > 0) & (alpha > 0.0)
        deep = (alpha >= 0.96) & (~near_bg)
        # Estimate local deep-interior dominance allowance so purple/red art stays intact
        deep_dom = np.where(deep, np.maximum(dom_c, 0.0), 0.0).astype(np.float32)
        num = cv.boxFilter(deep_dom, cv.CV_32F, (21, 21), normalize=False)
        den = cv.boxFilter(deep.astype(np.float32), cv.CV_32F, (21, 21), normalize=False)
        limit = np.where(den > 0, num / np.maximum(den, 1.0), 0.0) + 6.0
        cur_dom = _dominance(out_rgb, high, low)
        cut = np.where(near_bg, np.maximum(0.0, cur_dom - limit), 0.0)
        for ch in high:
            out_rgb[:, :, ch] -= cut
        out_rgb += (luma_gain * cut)[:, :, None]
        out_rgb = np.clip(out_rgb, 0.0, 255.0)

    # Hysteresis speck cleanup: keep alpha > 0 only within 3 steps of alpha >= 0.5
    keep = (alpha >= 0.5).astype(np.uint8)
    pos = alpha > 0.0
    k3 = np.ones((3, 3), np.uint8)
    for _ in range(3):
        keep = cv.dilate(keep, k3) & pos.astype(np.uint8)
    alpha[pos & (keep == 0)] = 0.0

    out = np.dstack([np.rint(out_rgb).astype(np.uint8), np.rint(alpha * 255.0).astype(np.uint8)])
    out[out[:, :, 3] == 0] = 0
    return out


def _alpha_hygiene(
    rgba: np.ndarray, *, alpha_floor: int = 4, speck_area: int = 12
) -> tuple[np.ndarray, dict[str, int]]:
    """Zero faint generator alpha haze (`alpha <= alpha_floor`) and isolated faint specks."""
    out = rgba.copy()
    alpha = out[:, :, 3]
    floor_mask = (alpha > 0) & (alpha <= alpha_floor)
    floor_px = int(floor_mask.sum())
    out[alpha <= alpha_floor] = 0

    vis = (out[:, :, 3] > 0).astype(np.uint8)
    num_labels, labels, stats, _ = cv.connectedComponentsWithStats(vis, connectivity=8)
    dropped_px = 0
    dropped_comps = 0
    for idx in range(1, num_labels):
        area = int(stats[idx, cv.CC_STAT_AREA])
        if area < speck_area:
            comp_mask = labels == idx
            if int(out[:, :, 3][comp_mask].max()) < 112:
                out[comp_mask] = 0
                dropped_px += area
                dropped_comps += 1
    return out, {
        "floorClearedPx": floor_px,
        "detachedSpeckPx": dropped_px,
        "detachedSpeckComponents": dropped_comps,
    }


# ---------------------------------------------------------------------------
# 1. extract_cels
# ---------------------------------------------------------------------------


def extract_cels(
    image_rgba: np.ndarray,
    expected_count: int | None = None,
    key: Any = None,
    *,
    min_area: int = 64,
    merge_margin: int | None = None,
    alpha_floor: int = 4,
    despill_edges: bool = True,
    pad: int = 2,
) -> tuple[list[np.ndarray], dict[str, Any]]:
    """Extract 1..K generated character cels in reading order (row-major).

    Supports both transparent RGBA sheets and chroma-keyed / flat-ground sheets.
    Groups nearby detached small parts (hat details, floating ribbon tips, etc.
    within `merge_margin`) with their owning character cel while rejecting edge
    noise and invisible alpha haze (`alpha <= 4 -> 0`).
    """
    if expected_count is not None:
        _require(
            type(expected_count) is int and 1 <= expected_count <= 64,
            "expected_count must be an integer in 1..64",
        )
    _require(type(min_area) is int and min_area >= 4, "min_area must be an integer >= 4")
    _require(type(alpha_floor) is int and 0 <= alpha_floor <= 32, "alpha_floor must be 0..32")
    _require(type(pad) is int and 0 <= pad <= 32, "pad must be 0..32")

    rgba = _as_rgba(image_rgba)
    h, w = rgba.shape[:2]
    key_rgb, key_info = _detect_backdrop(rgba, key=key)
    if key_rgb is not None:
        rgba = _soft_key_matte(rgba, key_rgb, despill_edges=despill_edges)
    rgba, hygiene_info = _alpha_hygiene(
        rgba, alpha_floor=alpha_floor, speck_area=max(8, min_area // 6)
    )

    margin = (
        max(14, int(round(0.055 * min(h, w))))
        if merge_margin is None
        else int(merge_margin)
    )
    _require(margin >= 0, "merge_margin must be >= 0")

    vis_mask = rgba[:, :, 3] >= 16
    num_labels, labels, stats, centroids = cv.connectedComponentsWithStats(
        vis_mask.astype(np.uint8), connectivity=8
    )

    # Filter edge-noise specks and classify primary bodies vs small accessories
    candidates = []
    rejected_noise_px = 0
    for idx in range(1, num_labels):
        area = int(stats[idx, cv.CC_STAT_AREA])
        x0 = int(stats[idx, cv.CC_STAT_LEFT])
        y0 = int(stats[idx, cv.CC_STAT_TOP])
        bw = int(stats[idx, cv.CC_STAT_WIDTH])
        bh = int(stats[idx, cv.CC_STAT_HEIGHT])
        touches_edge = x0 == 0 or y0 == 0 or (x0 + bw) == w or (y0 + bh) == h
        comp_mask = labels == idx
        solid_px = int((rgba[:, :, 3][comp_mask] >= SOLID_ALPHA).sum())
        if solid_px < max(4, min_area // 4) or (touches_edge and area < min_area * 2):
            rejected_noise_px += area
            continue
        candidates.append(
            {
                "label": idx,
                "area": area,
                "solidPx": solid_px,
                "box": [x0, y0, bw, bh],
                "center": (float(centroids[idx][0]), float(centroids[idx][1])),
            }
        )

    _require(len(candidates) > 0, "No foreground cels found on sheet")
    candidates.sort(key=lambda c: -c["solidPx"])

    if expected_count is not None:
        _require(
            len(candidates) >= expected_count,
            f"Found only {len(candidates)} foreground component(s), expected {expected_count}",
        )
        primaries = candidates[:expected_count]
        secondaries = candidates[expected_count:]
    else:
        peak_area = candidates[0]["solidPx"]
        primaries = [c for c in candidates if c["solidPx"] >= max(min_area, 0.22 * peak_area)]
        primaries_set = {c["label"] for c in primaries}
        secondaries = [c for c in candidates if c["label"] not in primaries_set]

    # Build per-primary masks and attach nearby detached parts within `margin`
    primary_masks = [labels == p["label"] for p in primaries]
    merged_parts = 0
    if secondaries:
        dist_maps = [
            cv.distanceTransform((~pm).astype(np.uint8), cv.DIST_L2, 5)
            for pm in primary_masks
        ]
        for sec in secondaries:
            sec_mask = labels == sec["label"]
            dists = [float(dm[sec_mask].min()) for dm in dist_maps]
            best_owner = int(np.argmin(dists))
            if dists[best_owner] <= margin:
                primary_masks[best_owner] |= sec_mask
                merged_parts += 1
            else:
                rejected_noise_px += sec["area"]

    # Attach soft anti-aliased fringe (0 < alpha < 16) within 3 px of each owned mask
    soft_fringe = (rgba[:, :, 3] > 0) & (rgba[:, :, 3] < 16)
    k5 = np.ones((5, 5), np.uint8)
    items = []
    for mask in primary_masks:
        if soft_fringe.any():
            near = (cv.dilate(mask.astype(np.uint8), k5) > 0) & soft_fringe
            full_mask = mask | near
        else:
            full_mask = mask
        ys, xs = np.nonzero(full_mask)
        x0, y0 = int(xs.min()), int(ys.min())
        x1, y1 = int(xs.max()) + 1, int(ys.max()) + 1
        # Solid centroid for stable row-major sorting
        sys_y, sxs_x = np.nonzero(full_mask & (rgba[:, :, 3] >= SOLID_ALPHA))
        cx = float(sxs_x.mean()) if sxs_x.size else 0.5 * (x0 + x1)
        cy = float(sys_y.mean()) if sys_y.size else 0.5 * (y0 + y1)
        items.append({"mask": full_mask, "box": (x0, y0, x1, y1), "cx": cx, "cy": cy})

    # Row-major reading order: cluster into horizontal rows when vertical boxes separate
    items.sort(key=lambda it: it["cy"])
    med_h = float(np.median([it["box"][3] - it["box"][1] for it in items]))
    rows: list[list[dict[str, Any]]] = []
    for it in items:
        if not rows:
            rows.append([it])
            continue
        row_cy = float(np.mean([r["cy"] for r in rows[-1]]))
        if abs(it["cy"] - row_cy) <= 0.45 * med_h:
            rows[-1].append(it)
        else:
            rows.append([it])
    ordered = [it for row in rows for it in sorted(row, key=lambda r: r["cx"])]

    if expected_count is not None:
        _require(
            len(ordered) == expected_count,
            f"Extracted {len(ordered)} cels, expected {expected_count}",
        )

    cels: list[np.ndarray] = []
    cel_records: list[dict[str, Any]] = []
    for idx, it in enumerate(ordered):
        x0, y0, x1, y1 = it["box"]
        cw, ch = x1 - x0, y1 - y0
        cel = np.zeros((ch + 2 * pad, cw + 2 * pad, 4), np.uint8)
        sub_mask = it["mask"][y0:y1, x0:x1]
        crop = np.zeros((ch, cw, 4), np.uint8)
        crop[sub_mask] = rgba[y0:y1, x0:x1][sub_mask]
        cel[pad : pad + ch, pad : pad + cw] = crop
        cels.append(cel)
        cel_records.append(
            {
                "index": idx,
                "sheetBox": [x0, y0, cw, ch],
                "size": [cel.shape[1], cel.shape[0]],
                "solidPx": int((cel[:, :, 3] >= SOLID_ALPHA).sum()),
            }
        )

    return cels, {
        "count": len(cels),
        "rows": len(rows),
        "keying": key_info,
        "hygiene": hygiene_info,
        "mergedDetachedParts": merged_parts,
        "rejectedNoisePx": rejected_noise_px,
        "cels": cel_records,
    }


# ---------------------------------------------------------------------------
# Geometry, Foot Contact Correlation & Palette Helpers
# ---------------------------------------------------------------------------


def _measure_pose(rgba: np.ndarray, threshold: int = SOLID_ALPHA) -> dict[str, Any]:
    solid = rgba[:, :, 3] >= threshold
    _require(bool(solid.any()), "Pose has no solid foreground pixels (alpha >= 127)")
    ys, xs = np.nonzero(solid)
    x0, y0 = int(xs.min()), int(ys.min())
    x1, y1 = int(xs.max()) + 1, int(ys.max()) + 1
    w, h = x1 - x0, y1 - y0
    # Trunk band [25%..75% height] ignores outstretched scarves/weapons for stable body center
    b0 = y0 + int(round(0.25 * h))
    b1 = max(b0 + 1, y0 + int(round(0.75 * h)))
    trunk = solid[b0:b1, :]
    trunk_cx = float(np.nonzero(trunk)[1].mean()) if trunk.any() else float(xs.mean())
    return {
        "x0": x0,
        "y0": y0,
        "x1": x1,
        "y1": y1,
        "width": w,
        "height": h,
        "area": int(solid.sum()),
        "aspect": float(w) / max(1, h),
        "trunkCx": trunk_cx,
        "centroid": (float(xs.mean()), float(ys.mean())),
    }


def _foot_contact_shift(
    ref_rgba: np.ndarray,
    probe_rgba: np.ndarray,
    ground_y: int,
    band_h: int,
    max_shift: int = 24,
) -> tuple[int, float]:
    """Find horizontal shift `dx` maximizing planted-foot overlap in the ground band."""
    y0 = max(0, ground_y - band_h)
    y1 = min(ref_rgba.shape[0], ground_y)
    if y1 - y0 < 3:
        return 0, 0.0
    ra = _premul(ref_rgba[y0:y1])
    pa = _premul(probe_rgba[y0:y1])
    mr = ref_rgba[y0:y1, :, 3] >= SOLID_ALPHA
    mp = probe_rgba[y0:y1, :, 3] >= SOLID_ALPHA
    mp_px = int(mp.sum())
    if mp_px < 10 or int(mr.sum()) < 10:
        return 0, 0.0
    w = ref_rgba.shape[1]
    best_dx, best_score = 0, -1.0
    for dx in range(-max_shift, max_shift + 1):
        s_src = slice(0, w - dx) if dx >= 0 else slice(-dx, w)
        s_dst = slice(dx, w) if dx >= 0 else slice(0, w + dx)
        overlap = mr[:, s_dst] & mp[:, s_src]
        ov_px = int(overlap.sum())
        if ov_px < 0.35 * mp_px:
            continue
        color_diff = float(np.abs(ra[:, s_dst][overlap] - pa[:, s_src][overlap]).mean()) / 255.0
        coverage = float(ov_px) / max(1, min(mp_px, int(mr.sum())))
        score = min(1.0, coverage) * (1.0 - 0.85 * color_diff) - 0.003 * abs(dx)
        if score > best_score:
            best_score = score
            best_dx = dx
    return best_dx, max(0.0, float(best_score))


def _palette_diagnostics(
    before_rgba: np.ndarray,
    after_rgba: np.ndarray,
    cel_rgba: np.ndarray,
    *,
    max_delta: float = 28.0,
    repair: bool = False,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Measure CIE Lab perceptual palette drift against endpoints and optionally repair outliers."""
    ref_pixels = []
    for endpoint in (before_rgba, after_rgba):
        mask = endpoint[:, :, 3] >= 160
        if mask.any():
            ref_pixels.append(endpoint[mask][:, :3])
    cel_mask = cel_rgba[:, :, 3] >= 160
    if not ref_pixels or not cel_mask.any():
        return cel_rgba, {"meanLabDelta": 0.0, "p95LabDelta": 0.0, "offPaletteFraction": 0.0, "repairedPx": 0}

    all_ref = np.concatenate(ref_pixels, axis=0)
    # Quantize reference colours to 6-bit RGB buckets to keep exact Lab lookup fast (<1 ms)
    codes = (
        (all_ref[:, 0].astype(np.int32) >> 2) << 12
        | ((all_ref[:, 1].astype(np.int32) >> 2) << 6)
        | (all_ref[:, 2].astype(np.int32) >> 2)
    )
    _, unique_idx = np.unique(codes, return_index=True)
    if unique_idx.size > 512:
        rng_step = max(1, unique_idx.size // 512)
        unique_idx = unique_idx[::rng_step]
    palette_rgb = all_ref[unique_idx]
    palette_lab = cv.cvtColor(palette_rgb[None, :, :], cv.COLOR_RGB2LAB)[0].astype(np.float32)

    cel_rgb = cel_rgba[cel_mask][:, :3]
    cel_lab = cv.cvtColor(cel_rgb[None, :, :], cv.COLOR_RGB2LAB)[0].astype(np.float32)

    # Chunked nearest-palette distance in CIE Lab
    min_dists = np.empty(len(cel_lab), np.float32)
    nearest_idx = np.empty(len(cel_lab), np.int32)
    chunk = 2048
    for start in range(0, len(cel_lab), chunk):
        sub = cel_lab[start : start + chunk]
        d2 = ((sub[:, None, :] - palette_lab[None, :, :]) ** 2).sum(axis=2)
        idx = np.argmin(d2, axis=1)
        nearest_idx[start : start + chunk] = idx
        min_dists[start : start + chunk] = np.sqrt(d2[np.arange(len(sub)), idx])

    off_mask = min_dists > max_delta
    off_frac = float(off_mask.mean())
    repaired_px = 0
    out = cel_rgba
    if repair and off_mask.any():
        out = cel_rgba.copy()
        ys, xs = np.nonzero(cel_mask)
        bad_y, bad_x = ys[off_mask], xs[off_mask]
        matched_rgb = palette_rgb[nearest_idx[off_mask]].astype(np.float32)
        orig_rgb = out[bad_y, bad_x, :3].astype(np.float32)
        # Blend 75% toward nearest approved palette colour to preserve local shading gradients
        out[bad_y, bad_x, :3] = np.clip(
            np.rint(0.25 * orig_rgb + 0.75 * matched_rgb), 0, 255
        ).astype(np.uint8)
        repaired_px = int(off_mask.sum())

    return out, {
        "meanLabDelta": round(float(min_dists.mean()), 3),
        "p95LabDelta": round(float(np.percentile(min_dists, 95)), 3),
        "offPaletteFraction": round(off_frac, 4),
        "repairedPx": repaired_px,
    }


# ---------------------------------------------------------------------------
# 2. register_inbetweens
# ---------------------------------------------------------------------------


def register_inbetweens(
    before_rgba: np.ndarray,
    after_rgba: np.ndarray,
    cels: Sequence[np.ndarray],
    anchor: str = "foot",
    *,
    pivot: Sequence[float] | None = None,
    arc_lift: float | None = None,
    check_palette: bool = True,
    repair_palette: bool = False,
    palette_max_delta: float = 28.0,
) -> tuple[list[np.ndarray], dict[str, Any]]:
    """Normalize scale, planted-foot/apex registration, and palette of 1..K passing cels.

    - Measures body contour height (`alpha >= 127`) and blends height scale with
      volume conservation so upright stances match pixel-for-pixel while tucked
      or crouching transitions keep consistent head/torso mass.
    - When `anchor == "foot"`: locks standing boots (`held_stance` foot-band
      correlation) if `before` and `after` share ground contact, or smoothly
      interpolates parabolic apex elevation for airborne jump arcs.
    - When `anchor == "center"`: registers body centroids along the arc.
    """
    _validate_pair(before_rgba, after_rgba)
    _require(anchor in ("foot", "center"), "anchor must be 'foot' or 'center'")
    _require(
        isinstance(cels, (list, tuple)) and 1 <= len(cels) <= 16,
        "Supply 1..16 extracted cel arrays",
    )
    piv = _validate_pivot(pivot)
    h, w = before_rgba.shape[:2]
    ma = _measure_pose(before_rgba)
    mb = _measure_pose(after_rgba)

    baseline_y = int(round(piv[1] * h)) if pivot is not None else max(ma["y1"], mb["y1"])
    ground_tol = max(3, int(round(0.025 * h)))
    a_grounded = abs(ma["y1"] - baseline_y) <= ground_tol
    b_grounded = abs(mb["y1"] - baseline_y) <= ground_tol
    both_grounded = abs(ma["y1"] - mb["y1"]) <= ground_tol and (a_grounded or b_grounded)

    foot_band = max(5, int(round(0.10 * 0.5 * (ma["height"] + mb["height"]))))
    dx_ab, score_ab = (
        _foot_contact_shift(before_rgba, after_rgba, int(round(0.5 * (ma["y1"] + mb["y1"]))), foot_band)
        if both_grounded
        else (0, 0.0)
    )
    stationary_stance = both_grounded and score_ab >= 0.48 and abs(dx_ab) <= 4

    # Automatic apex lift when both endpoints are clearly airborne above the ground baseline
    if arc_lift is None:
        both_airborne = (baseline_y - ma["y1"] > ground_tol) and (
            baseline_y - mb["y1"] > ground_tol
        )
        resolved_lift = float(round(0.022 * h)) if both_airborne else 0.0
    else:
        _require(
            isinstance(arc_lift, (int, float)) and math.isfinite(arc_lift) and abs(arc_lift) <= h,
            "Invalid arc_lift",
        )
        resolved_lift = float(arc_lift)

    min_aspect = min(ma["aspect"], mb["aspect"])
    max_aspect = max(ma["aspect"], mb["aspect"])
    height_change = abs(ma["height"] - mb["height"]) / max(1.0, float(max(ma["height"], mb["height"])))

    registered: list[np.ndarray] = []
    cel_reports: list[dict[str, Any]] = []
    count = len(cels)

    for idx, raw_cel in enumerate(cels):
        cel_rgba = _as_rgba(raw_cel)
        mc = _measure_pose(cel_rgba)
        crop = cel_rgba[mc["y0"] : mc["y1"], mc["x0"] : mc["x1"]]
        t = (idx + 1) / (count + 1)

        exp_h = (1.0 - t) * ma["height"] + t * mb["height"]
        exp_area = (1.0 - t) * ma["area"] + t * mb["area"]
        scale_h = exp_h / max(1.0, float(mc["height"]))
        scale_a = math.sqrt(exp_area / max(1.0, float(mc["area"])))

        # Weight toward height lock on upright stances; blend area conservation on crouches/jumps
        mean_aspect = 0.5 * (ma["aspect"] + mb["aspect"])
        aspect_change = abs(mc["aspect"] - mean_aspect) / max(0.1, mean_aspect)
        area_weight = float(
            np.clip(max(height_change / 0.12, aspect_change / 0.11), 0.15, 0.78)
        )
        scale = float(
            np.clip(
                (1.0 - area_weight) * scale_h + area_weight * scale_a,
                0.84 * scale_h,
                1.22 * scale_h,
            )
        )

        flags: list[str] = []
        if mc["aspect"] < 0.62 * min_aspect or mc["aspect"] > 1.55 * max_aspect:
            flags.append("aspect-deviation")
        if scale_a / max(1e-6, scale_h) < 0.72 or scale_a / max(1e-6, scale_h) > 1.38:
            flags.append("scale-deviation")

        tw = max(2, int(round(mc["width"] * scale)))
        th = max(2, int(round(mc["height"] * scale)))
        if tw > w or th > h:
            fit = min(w / tw, h / th)
            tw = max(2, min(w, int(round(tw * fit))))
            th = max(2, min(h, int(round(th * fit))))
            scale *= fit
            flags.append("canvas-fit-clamped")

        scaled = _resize_rgba(crop, tw, th)
        ms = _measure_pose(scaled)

        want_cx = (1.0 - t) * ma["trunkCx"] + t * mb["trunkCx"]
        x_pos = int(round(want_cx - ms["trunkCx"]))
        x_pos = max(0, min(w - tw, x_pos))

        parabola = 4.0 * t * (1.0 - t)
        if anchor == "foot":
            if both_grounded:
                target_bottom = int(round((1.0 - t) * ma["y1"] + t * mb["y1"]))
                align_mode = "planted-foot" if stationary_stance else "grounded-interp"
            else:
                target_bottom = int(
                    round((1.0 - t) * ma["y1"] + t * mb["y1"] - resolved_lift * parabola)
                )
                align_mode = "airborne-apex"
            y_pos = int(round(target_bottom - ms["y1"]))
        else:
            want_cy = (
                (1.0 - t) * ma["centroid"][1]
                + t * mb["centroid"][1]
                - resolved_lift * parabola
            )
            y_pos = int(round(want_cy - ms["centroid"][1]))
            align_mode = "center"
        y_pos = max(0, min(h - th, y_pos))

        canvas = np.zeros((h, w, 4), np.uint8)
        canvas[y_pos : y_pos + th, x_pos : x_pos + tw] = scaled

        foot_dx = 0
        foot_score = 0.0
        if anchor == "foot" and stationary_stance:
            ground_ref = int(round(0.5 * (ma["y1"] + mb["y1"])))
            dx_a, sc_a = _foot_contact_shift(before_rgba, canvas, ground_ref, foot_band)
            dx_b, sc_b = _foot_contact_shift(after_rgba, canvas, ground_ref, foot_band)
            if max(sc_a, sc_b) >= 0.48:
                if sc_a >= 0.48 and sc_b >= 0.48:
                    foot_dx = int(round((1.0 - t) * dx_a + t * dx_b))
                    foot_score = 0.5 * (sc_a + sc_b)
                elif sc_a >= sc_b:
                    foot_dx, foot_score = dx_a, sc_a
                else:
                    foot_dx, foot_score = dx_b, sc_b
                if foot_dx != 0:
                    x_locked = max(0, min(w - tw, x_pos + foot_dx))
                    foot_dx = x_locked - x_pos
                    x_pos = x_locked
                    canvas = np.zeros((h, w, 4), np.uint8)
                    canvas[y_pos : y_pos + th, x_pos : x_pos + tw] = scaled

        palette_info = {
            "meanLabDelta": 0.0,
            "p95LabDelta": 0.0,
            "offPaletteFraction": 0.0,
            "repairedPx": 0,
        }
        if check_palette or repair_palette:
            canvas, palette_info = _palette_diagnostics(
                before_rgba,
                after_rgba,
                canvas,
                max_delta=palette_max_delta,
                repair=repair_palette,
            )
            if palette_info["offPaletteFraction"] > 0.15:
                flags.append("palette-drift")

        final_m = _measure_pose(canvas)
        registered.append(canvas)
        cel_reports.append(
            {
                "index": idx,
                "t": round(t, 4),
                "scale": round(scale, 4),
                "scaledSize": [tw, th],
                "box": [
                    final_m["x0"],
                    final_m["y0"],
                    final_m["width"],
                    final_m["height"],
                ],
                "alignmentMode": align_mode,
                "footLockDx": int(foot_dx),
                "footLockScore": round(foot_score, 4),
                "groundClearancePx": int(baseline_y - final_m["y1"]),
                "paletteDistance": palette_info,
                "flags": flags,
            }
        )

    return registered, {
        "anchor": anchor,
        "canvas": [w, h],
        "baselineY": baseline_y,
        "bothGrounded": both_grounded,
        "stationaryStance": stationary_stance,
        "arcLiftPx": resolved_lift,
        "cels": cel_reports,
    }


# ---------------------------------------------------------------------------
# 3. compose_between_guide
# ---------------------------------------------------------------------------


def _timing_phrase(t: float) -> str:
    if 0.45 <= t <= 0.55:
        return "exactly halfway (t = 0.50)"
    if t < 0.5:
        return f"at t = {t:.2f} (closer to BEFORE)"
    return f"at t = {t:.2f} (closer to AFTER)"


def compose_between_guide(
    before_rgba: np.ndarray,
    after_rgba: np.ndarray,
    pivot: Sequence[float] = (0.5, 0.94),
    master_rgba: np.ndarray | None = None,
    count: int = 1,
    *,
    onion_skin: bool = False,
    beats: Sequence[str] | None = None,
    identity: str = "",
    style: str = "",
    action: str = "",
    output_dir: str | Path | None = None,
) -> dict[str, Any]:
    """Create registered visual guide sheet(s) and structured generation prompt.

    Inspired by Agent Sprite Forge's `painted_motion.py:ask_between` & `ask_even`:
    builds `guide_rgba` (`BEFORE | TARGET SLOT 1..K | AFTER` on one shared scale,
    ground baseline, and subtle root/foot & head/hip height envelope marks),
    `before_rgba`, `after_rgba`, a non-conflicting chroma key suggestion, and
    actionable generation instructions.
    """
    _validate_pair(before_rgba, after_rgba)
    piv = _validate_pivot(pivot)
    _require(type(count) is int and 1 <= count <= 6, "count must be an integer in 1..6")
    if master_rgba is not None:
        master_rgba = _as_rgba(master_rgba)
    if beats is not None:
        _require(
            isinstance(beats, (list, tuple)) and len(beats) == count,
            "beats must provide one description per requested cel",
        )

    h, w = before_rgba.shape[:2]
    ma = _measure_pose(before_rgba)
    mb = _measure_pose(after_rgba)
    root_x = int(round(piv[0] * w))
    root_y = int(round(piv[1] * h))
    ground_tol = max(3, int(round(0.025 * h)))
    both_grounded = abs(ma["y1"] - mb["y1"]) <= ground_tol and (
        abs(ma["y1"] - root_y) <= ground_tol * 2
    )
    foot_band = max(5, int(round(0.10 * 0.5 * (ma["height"] + mb["height"]))))
    dx_ab, sc_ab = (
        _foot_contact_shift(before_rgba, after_rgba, int(round(0.5 * (ma["y1"] + mb["y1"]))), foot_band)
        if both_grounded
        else (0, 0.0)
    )
    planted = both_grounded and sc_ab >= 0.48 and abs(dx_ab) <= 4

    gap = max(16, int(round(0.12 * w)))
    header = 26
    total_slots = count + 2
    guide_w = total_slots * w + (total_slots + 1) * gap
    guide_h = h + header + 16
    guide = np.zeros((guide_h, guide_w, 4), np.uint8)
    # Neutral dark slate studio paper backdrop with alpha 255 for clear visual reading
    guide[:, :] = (44, 50, 62, 255)

    def _paste_rgba(dst: np.ndarray, src: np.ndarray, x0: int, y0: int) -> None:
        sh, sw = src.shape[:2]
        a = src[:, :, 3:4].astype(np.float32) / 255.0
        base = dst[y0 : y0 + sh, x0 : x0 + sw, :3].astype(np.float32)
        blended = src[:, :, :3].astype(np.float32) * a + base * (1.0 - a)
        dst[y0 : y0 + sh, x0 : x0 + sw, :3] = np.clip(np.rint(blended), 0, 255).astype(np.uint8)
        dst[y0 : y0 + sh, x0 : x0 + sw, 3] = 255

    y_top = header
    baseline_row = y_top + root_y
    cv.line(guide, (8, baseline_row), (guide_w - 8, baseline_row), (88, 98, 118, 255), 1)

    slot_specs: list[dict[str, Any]] = []
    for slot_idx in range(total_slots):
        sx = gap + slot_idx * (w + gap)
        # Subtle slot frame and root tick
        cv.rectangle(
            guide,
            (sx - 1, y_top - 1),
            (sx + w, y_top + h),
            (72, 80, 96, 255),
            1,
        )
        rx = sx + root_x
        cv.line(
            guide,
            (rx, baseline_row - 5),
            (rx, baseline_row + 5),
            (235, 196, 108, 255),
            1,
        )

        if slot_idx == 0:
            _paste_rgba(guide, before_rgba, sx, y_top)
            cv.putText(
                guide,
                "BEFORE",
                (sx + 4, 18),
                cv.FONT_HERSHEY_SIMPLEX,
                0.45,
                (235, 226, 195, 255),
                1,
                cv.LINE_AA,
            )
        elif slot_idx == total_slots - 1:
            _paste_rgba(guide, after_rgba, sx, y_top)
            cv.putText(
                guide,
                "AFTER",
                (sx + 4, 18),
                cv.FONT_HERSHEY_SIMPLEX,
                0.45,
                (235, 226, 195, 255),
                1,
                cv.LINE_AA,
            )
        else:
            t = slot_idx / (count + 1)
            exp_top = int(round((1.0 - t) * ma["y0"] + t * mb["y0"]))
            exp_bottom = int(round((1.0 - t) * ma["y1"] + t * mb["y1"]))
            exp_hip = int(round(exp_top + 0.52 * (exp_bottom - exp_top)))
            exp_cx = int(round((1.0 - t) * ma["trunkCx"] + t * mb["trunkCx"]))

            if onion_skin:
                # Cool cyan ghost of BEFORE + warm amber ghost of AFTER at low opacity
                ghost = np.zeros((h, w, 4), np.uint8)
                ba = before_rgba[:, :, 3] > 32
                aa = after_rgba[:, :, 3] > 32
                ghost[ba, :3] = np.clip(
                    0.5 * before_rgba[ba, :3].astype(np.float32) + np.array([40, 110, 140]),
                    0,
                    255,
                ).astype(np.uint8)
                ghost[ba, 3] = 44
                _paste_rgba(guide, ghost, sx, y_top)
                ghost2 = np.zeros((h, w, 4), np.uint8)
                ghost2[aa, :3] = np.clip(
                    0.5 * after_rgba[aa, :3].astype(np.float32) + np.array([140, 95, 35]),
                    0,
                    255,
                ).astype(np.uint8)
                ghost2[aa, 3] = 44
                _paste_rgba(guide, ghost2, sx, y_top)

            # Subtle head, hip, and foot/elevation ticks
            cx_abs = sx + exp_cx
            for row_y, col in (
                (y_top + exp_top, (120, 210, 230, 255)),
                (y_top + exp_hip, (140, 175, 200, 255)),
                (y_top + exp_bottom, (238, 182, 98, 255)),
            ):
                cv.line(guide, (cx_abs - 9, row_y), (cx_abs + 9, row_y), col, 1)
            cv.putText(
                guide,
                f"IN-BETWEEN {slot_idx} (t={t:.2f})",
                (sx + 4, 18),
                cv.FONT_HERSHEY_SIMPLEX,
                0.42,
                (130, 224, 240, 255),
                1,
                cv.LINE_AA,
            )
            slot_specs.append(
                {
                    "slot": slot_idx,
                    "t": round(t, 4),
                    "expectedHeightPx": int(exp_bottom - exp_top),
                    "expectedHeadY": exp_top,
                    "expectedHipY": exp_hip,
                    "expectedFootY": exp_bottom,
                    "expectedTrunkCx": exp_cx,
                }
            )

    key_choice = choose_key_color(
        *(
            (before_rgba, after_rgba, master_rgba)
            if master_rgba is not None
            else (before_rgba, after_rgba)
        )
    )

    stance_rule = (
        "PLANTED-FOOT LOCK: Both endpoints share a stationary ground contact. Keep the standing foot/boots locked on the exact ground baseline without sliding; transfer torso and hip weight smoothly over the support."
        if planted
        else (
            "GROUNDED WEIGHT TRANSFER: Both endpoints touch the shared ground baseline. Keep grounded contacts strictly on the baseline (no floating or sinking) and advance weight evenly."
            if both_grounded
            else "AIRBORNE ARC & FOLLOW-THROUGH: Endpoints change elevation above the ground root. Place the passing pose along the airborne trajectory (hips leading, cloth/hair/straps trailing slightly behind, no premature ground contact)."
        )
    )

    cel_lines = []
    for idx, slot in enumerate(slot_specs):
        beat = f" {beats[idx].strip()}" if beats and beats[idx].strip() else ""
        cel_lines.append(
            f"- CEL {idx + 1} ({_timing_phrase(slot['t'])}): target body height ~{slot['expectedHeightPx']} px "
            f"(BEFORE is {ma['height']} px, AFTER is {mb['height']} px). Draw a distinct intermediate silhouette "
            f"bridging head, shoulders, hips, limbs, and held props.{beat}"
        )

    prompt_parts = [
        f"Create ONE landscape RGBA sprite sheet containing {count} full-body IN-BETWEEN animation cel{'s' if count > 1 else ''} "
        f"in 1 single row of {count} equal cell{'s' if count > 1 else ''} (left to right), with generous transparent margin on all sides.",
        f"Identity: {identity.strip()}" if identity.strip() else None,
        f"Style & lighting: {style.strip()}" if style.strip() else None,
        f"Action: {action.strip()}" if action.strip() else None,
        "Use the attached BEFORE, AFTER"
        + (", MASTER" if master_rgba is not None else "")
        + ", and GUIDE references. Match character proportions, face, costume, outline weight, shading, and camera projection.",
        stance_rule,
        "\n".join(cel_lines),
        "ANATOMY & PROP OWNERSHIP: Preserve exact limb count and near/far limb occlusion. Every gripped prop or instrument stays cleanly attached to its owning hand. "
        "Do NOT repeat BEFORE or AFTER, and include NO background, motion blur, ghost limbs, speed lines, captions, guide ticks, or box borders "
        f"(if transparency is unavailable, use a flat uniform {key_choice['key']} {key_choice['hex']} backdrop).",
    ]
    prompt = "\n\n".join(p for p in prompt_parts if p)

    result: dict[str, Any] = {
        "guide": guide,
        "before": before_rgba.copy(),
        "after": after_rgba.copy(),
        "master": master_rgba.copy() if master_rgba is not None else None,
        "prompt": prompt,
        "spec": {
            "count": count,
            "canvas": [w, h],
            "pivot": piv,
            "bothGrounded": both_grounded,
            "plantedFootLock": planted,
            "beforeHeightPx": ma["height"],
            "afterHeightPx": mb["height"],
            "slots": slot_specs,
            "recommendedKey": key_choice,
        },
    }

    if output_dir is not None:
        write_between_guide(result, output_dir)
    return result


def write_between_guide(bundle: dict[str, Any], output_dir: str | Path) -> Path:
    """Write `guide.png`, `before.png`, `after.png`, `prompt.txt`, and `guide.json`."""
    dest = Path(output_dir)
    _require(not dest.exists(), f"Refusing to overwrite existing directory: {dest}")
    dest.mkdir(parents=True, exist_ok=False)

    def _save_png(path: Path, rgba: np.ndarray) -> None:
        ok, buf = cv.imencode(".png", cv.cvtColor(rgba, cv.COLOR_RGBA2BGRA))
        _require(bool(ok), f"Failed to encode PNG: {path}")
        path.write_bytes(buf.tobytes())

    _save_png(dest / "guide.png", bundle["guide"])
    _save_png(dest / "before.png", bundle["before"])
    _save_png(dest / "after.png", bundle["after"])
    if bundle.get("master") is not None:
        _save_png(dest / "master.png", bundle["master"])
    (dest / "prompt.txt").write_text(bundle["prompt"] + "\n", encoding="utf-8")
    (dest / "guide.json").write_text(
        json.dumps(bundle["spec"], indent=2) + "\n", encoding="utf-8"
    )
    return dest


# ---------------------------------------------------------------------------
# 4. splice_timeline
# ---------------------------------------------------------------------------


def _subdivide_ticks(total_ticks: int, weights: Sequence[int]) -> list[int]:
    """Split `total_ticks` into exact positive integers proportional to `weights`."""
    count = len(weights)
    _require(
        type(total_ticks) is int and total_ticks >= count,
        f"Interval of {total_ticks} tick(s) cannot give >= 1 integer tick to {count} frames",
    )
    _require(
        all(type(w) is int and w >= 1 for w in weights),
        "Subdivision weights must be positive integers",
    )
    cum = [0]
    acc = 0
    for w in weights:
        acc += w
        cum.append(acc)
    edges = [(2 * c * total_ticks + acc) // (2 * acc) for c in cum]
    sub = [b - a for a, b in zip(edges, edges[1:])]
    # Guarantee every frame gets >= 1 tick while keeping exact sum == total_ticks
    while any(t < 1 for t in sub):
        zero_i = sub.index(min(sub))
        donor_i = int(np.argmax(sub))
        _require(sub[donor_i] > 1, "Cannot allocate >= 1 tick per frame")
        sub[donor_i] -= 1
        sub[zero_i] += 1
    _require(sum(sub) == total_ticks, "Tick subdivision drift")
    return sub


def _normalize_insertions(
    insertions: Any, num_poses: int
) -> dict[int, tuple[list[Any], list[int] | None]]:
    """Normalize dict or list insertion specs into `{source_idx: (cels_list, weights)}`."""
    table: dict[int, tuple[list[Any], list[int] | None]] = {}
    if isinstance(insertions, dict):
        items = []
        for raw_k, raw_v in insertions.items():
            if isinstance(raw_k, tuple) and len(raw_k) == 2:
                src, dst = raw_k
                _require(
                    type(src) is int and 0 <= src < num_poses and dst == (src + 1) % num_poses,
                    f"Invalid interval key {raw_k!r}",
                )
                idx = src
            elif isinstance(raw_k, str) and raw_k.isdigit():
                idx = int(raw_k)
            else:
                idx = raw_k
            if isinstance(raw_v, dict):
                items.append({"after": idx, **raw_v})
            else:
                items.append({"after": idx, "cels": raw_v})
    elif isinstance(insertions, (list, tuple)):
        items = list(insertions)
    else:
        raise ValueError("insertions must be a dict or a list of insertion specs")

    for entry in items:
        _require(isinstance(entry, dict), "Each insertion entry must be a dict")
        if "interval" in entry:
            iv = entry["interval"]
            _require(
                isinstance(iv, (list, tuple)) and len(iv) == 2,
                "interval must be [i, j]",
            )
            idx, dst = iv[0], iv[1]
            _require(
                type(idx) is int and 0 <= idx < num_poses and dst == (idx + 1) % num_poses,
                f"Invalid interval {iv!r}",
            )
        else:
            idx = entry.get("after", entry.get("source"))
            _require(
                type(idx) is int and 0 <= idx < num_poses,
                f"Insertion index {idx!r} outside 0..{num_poses - 1}",
            )
            if "target" in entry:
                _require(
                    entry["target"] == (idx + 1) % num_poses,
                    f"Insertion target {entry['target']} does not follow {idx}",
                )
        _require(idx not in table, f"Duplicate insertion for interval starting at pose {idx}")
        cels = entry.get("cels")
        _require(
            isinstance(cels, (list, tuple)) and len(cels) >= 1,
            f"Insertion at pose {idx} requires at least 1 cel",
        )
        weights = entry.get("weights")
        if weights is not None:
            _require(
                isinstance(weights, (list, tuple)) and len(weights) == len(cels) + 1,
                f"weights at pose {idx} must have length len(cels) + 1 ({len(cels) + 1})",
            )
            weights = list(weights)
        table[idx] = (list(cels), weights)
    return table


def splice_timeline(
    poses: Sequence[Any], insertions: Any
) -> tuple[list[Any], dict[str, Any]]:
    """Splice 1..K generated passing cels into `poses`, preserving exact integer ticks.

    Accepts `poses` in any of PlayX's timeline shapes:
      - `[(frame_rgba, int_ticks), ...]` (from `motion.exposures`)
      - `[(frame_rgba, {"ticks": int, ...}), ...]` (from `motion.bake`)
      - `[{"ticks": int, ...}, ...]` (metadata / cell dicts)

    Guarantees `sum(output_ticks) == sum(input_ticks)` with zero 1-tick drift.
    """
    _require(
        isinstance(poses, (list, tuple)) and len(poses) >= 2,
        "poses must contain at least 2 exposures",
    )
    num_poses = len(poses)
    ins_map = _normalize_insertions(insertions, num_poses)

    # Detect input representation
    first = poses[0]
    if isinstance(first, tuple) and len(first) == 2 and type(first[1]) is int:
        mode = "tuple_int"
    elif isinstance(first, tuple) and len(first) == 2 and isinstance(first[1], dict):
        mode = "tuple_meta"
    elif isinstance(first, dict) and "ticks" in first:
        mode = "dict"
    else:
        raise ValueError(
            "Expected poses as [(rgba, ticks), ...], [(rgba, meta_dict), ...], or [{'ticks': ...}, ...]"
        )

    spliced: list[Any] = []
    interval_reports: list[dict[str, Any]] = []
    original_total = 0
    spliced_total = 0

    for i, item in enumerate(poses):
        if mode == "tuple_int":
            key_frame, ticks = item
            _validate_pair(key_frame, poses[0][0])
        elif mode == "tuple_meta":
            key_frame, meta = item
            _require(isinstance(meta, dict) and "ticks" in meta, "Missing ticks in pose metadata")
            ticks = meta["ticks"]
            _validate_pair(key_frame, poses[0][0])
        else:
            _require(isinstance(item, dict) and "ticks" in item, "Missing ticks in pose dict")
            key_frame, ticks = None, item["ticks"]

        _require(type(ticks) is int and ticks >= 1, f"Pose {i} ticks must be an integer >= 1")
        original_total += ticks
        next_i = (i + 1) % num_poses
        begin = len(spliced)

        if i not in ins_map:
            if mode == "tuple_int":
                spliced.append((key_frame, ticks))
            elif mode == "tuple_meta":
                spliced.append((key_frame, {**item[1], "ticks": ticks, "source": i, "generated": False}))
            else:
                spliced.append({**item, "ticks": ticks, "source": i, "generated": False})
            spliced_total += ticks
            interval_reports.append(
                {
                    "source": i,
                    "target": next_i,
                    "first": begin,
                    "inserted": 0,
                    "originalTicks": ticks,
                    "subTicks": [ticks],
                    "status": "original",
                }
            )
            continue

        cels, weights = ins_map[i]
        w_list = weights if weights is not None else [1] * (len(cels) + 1)
        sub_ticks = _subdivide_ticks(ticks, w_list)

        if mode in ("tuple_int", "tuple_meta"):
            for cel in cels:
                _validate_pair(key_frame, cel)
            group_frames = [key_frame, *cels]
            for n, (frm, st) in enumerate(zip(group_frames, sub_ticks)):
                if mode == "tuple_int":
                    spliced.append((frm, st))
                else:
                    spliced.append(
                        (
                            frm,
                            {
                                **item[1],
                                "ticks": st,
                                "source": i,
                                "generated": n != 0,
                                "method": "generative" if n != 0 else "key",
                            },
                        )
                    )
        else:
            spliced.append({**item, "ticks": sub_ticks[0], "source": i, "generated": False})
            for n, (cel, st) in enumerate(zip(cels, sub_ticks[1:]), 1):
                base_cel = cel if isinstance(cel, dict) else {"cel": cel}
                spliced.append(
                    {
                        **base_cel,
                        "ticks": st,
                        "source": i,
                        "generated": True,
                        "inbetweenIndex": n - 1,
                    }
                )

        spliced_total += sum(sub_ticks)
        interval_reports.append(
            {
                "source": i,
                "target": next_i,
                "first": begin,
                "inserted": len(cels),
                "originalTicks": ticks,
                "subTicks": sub_ticks,
                "status": "generative-spliced",
            }
        )

    _require(spliced_total == original_total, "Total duration drift detected")
    return spliced, {
        "originalFrames": num_poses,
        "splicedFrames": len(spliced),
        "totalTicks": spliced_total,
        "insertedCels": sum(r["inserted"] for r in interval_reports),
        "intervals": interval_reports,
    }
