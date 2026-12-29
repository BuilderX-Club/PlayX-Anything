"""Optional local CPU adapter for RGB RIFE ONNX exports with an explicit timestep
and an objective silhouette/anatomy ghosting quality gate.

The caller owns the clock, discontinuities, approval and original frames. No
weights are shipped, no network requests are made, and no pickle is accepted.

Open-source references:
- Practical-RIFE v4.25 lite (Zhewei Huang / hzwer, ECCV 2022, MIT License):
  https://github.com/hzwer/Practical-RIFE
- FILM: Frame Interpolation for Large Motion (Reda et al., Google Research,
  ECCV 2022, Apache-2.0 License) for scale-invariant large-motion sharpness &
  bidirectional consistency concepts:
  https://github.com/google-research/frame-interpolation
- Dual-backing alpha triangulation (Alvy Ray Smith & James F. Blinn, SIGGRAPH
  1996, "Blue Screen Matting"): exact alpha recovery from black & white backings.
"""
from __future__ import annotations

import math
from pathlib import Path
from typing import Any, Sequence

import cv2 as cv
import numpy as np

cv.setNumThreads(2)

DEFAULT_GATE = {
    "maxGhostRatio": 1.38,
    "maxCloudExcess": 0.032,
    "minSharpnessRatio": 0.885,
    "minMassRatio": 0.88,
    "maxMassRatio": 1.12,
    "minExcursionMassRatio": 0.90,
    "maxExtraIslands": 0,
    "maxAsymmetry": 0.18,
}


def _validate(a: np.ndarray, b: np.ndarray) -> None:
    if not all(
        isinstance(x, np.ndarray)
        and x.dtype == np.uint8
        and x.ndim == 3
        and x.shape[-1] == 4
        for x in (a, b)
    ) or a.shape != b.shape:
        raise ValueError("Expected matching uint8 RGBA H×W frames")
    height, width = a.shape[:2]
    if min(height, width) < 1 or max(height, width) > 1024:
        raise ValueError("Limit neural cells to 1024 pixels per side")


def _validate_single(frame: np.ndarray) -> None:
    if (
        not isinstance(frame, np.ndarray)
        or frame.dtype != np.uint8
        or frame.ndim != 3
        or frame.shape[-1] != 4
    ):
        raise ValueError("Expected uint8 RGBA H×W frame")
    height, width = frame.shape[:2]
    if min(height, width) < 1 or max(height, width) > 1024:
        raise ValueError("Limit neural cells to 1024 pixels per side")


def _tensor(rgb: np.ndarray) -> np.ndarray:
    """Pad the spatial axes for the model's five scales. Keep model RGB order."""
    h, w = rgb.shape[:2]
    padded = np.pad(rgb, ((0, -h % 64), (0, -w % 64), (0, 0)), mode="edge")
    return np.ascontiguousarray(padded.transpose(2, 0, 1)[None], np.float32)


def _inputs(image: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    # The RGB estimator has no alpha. Unseen color must not leak into the model.
    rgba = image.astype(np.float32) / 255.0
    alpha = rgba[:, :, 3:]
    return _tensor(rgba[:, :, :3] * alpha), alpha


def _premul(rgba: np.ndarray) -> np.ndarray:
    out = rgba.astype(np.float32)
    out[:, :, :3] *= out[:, :, 3:4] / 255.0
    return out


def _feature_grad(rgba: np.ndarray) -> np.ndarray:
    """Sobel gradient energy on premultiplied luminance + alpha silhouette."""
    pm = _premul(rgba)
    luma = 0.299 * pm[:, :, 0] + 0.587 * pm[:, :, 1] + 0.114 * pm[:, :, 2]
    signal = (0.7 * luma + 0.3 * rgba[:, :, 3].astype(np.float32)).astype(np.float32)
    gx = cv.Sobel(signal, cv.CV_32F, 1, 0, ksize=3)
    gy = cv.Sobel(signal, cv.CV_32F, 0, 1, ksize=3)
    return np.hypot(gx, gy)


def _fringe_stats(rgba: np.ndarray) -> tuple[float, float, int, int]:
    """Return (semi_ratio, perimeter_ratio, cloud_px, visible_px)."""
    alpha = rgba[:, :, 3]
    visible = alpha > 16
    vis_px = int(visible.sum())
    if vis_px == 0:
        return 0.0, 0.0, 0, 0
    semi = (alpha > 16) & (alpha < 224)
    semi_ratio = float(semi.sum()) / vis_px

    padded = np.pad(visible, 1, constant_values=False)
    inner = (
        padded[1:-1, 1:-1]
        & padded[:-2, 1:-1]
        & padded[2:, 1:-1]
        & padded[1:-1, :-2]
        & padded[1:-1, 2:]
    )
    ring_px = int((visible & ~inner).sum())
    perim_ratio = float(ring_px) / vis_px

    core = alpha >= 224
    k5 = np.ones((5, 5), np.uint8)
    near_core = cv.dilate(core.astype(np.uint8), k5) > 0
    cloud_px = int((semi & ~near_core).sum())
    return semi_ratio, perim_ratio, cloud_px, vis_px


def _count_islands(mask: np.ndarray, min_area: int = 16) -> int:
    num_labels, _, stats, _ = cv.connectedComponentsWithStats(
        mask.astype(np.uint8), connectivity=8
    )
    return sum(
        1 for label in range(1, num_labels) if int(stats[label, cv.CC_STAT_AREA]) >= min_area
    )


def evaluate_pair(
    first: np.ndarray,
    last: np.ndarray,
    midpoint: np.ndarray,
    *,
    reverse_midpoint: np.ndarray | None = None,
    max_ghost_ratio: float = DEFAULT_GATE["maxGhostRatio"],
    max_cloud_excess: float = DEFAULT_GATE["maxCloudExcess"],
    min_sharpness_ratio: float = DEFAULT_GATE["minSharpnessRatio"],
    min_mass_ratio: float = DEFAULT_GATE["minMassRatio"],
    max_mass_ratio: float = DEFAULT_GATE["maxMassRatio"],
    min_excursion_mass_ratio: float = DEFAULT_GATE["minExcursionMassRatio"],
    max_extra_islands: int = DEFAULT_GATE["maxExtraIslands"],
    max_asymmetry: float = DEFAULT_GATE["maxAsymmetry"],
) -> dict[str, Any]:
    """Objective quality & ghosting gate for a predicted midpoint frame.

    Measures three complementary failure signals on predicted midpoints vs endpoints:
      1. Fringe / Semi-Transparent Ghost Expansion (`ghostRatio`, `cloudExcess`):
         detects soft-alpha ghost limbs (`16 < alpha < 224`) expanding beyond the
         endpoints' anti-aliased edge baseline or detaching >2 px from solid core.
      2. Foreground Mass Conservation & Fragmentation (`massRatio`,
         `excursionMassRatio`, `extraIslands`): detects collapsed/vanished limbs,
         exploded silhouettes, or detached floating artifacts (`alpha >= 128`).
      3. Transport-Invariant Moving-Region Sharpness & Reversal Consistency
         (`sharpnessRatio`, `asymmetry`): compares integrated Sobel gradient energy
         across the dilated active-motion envelope and non-static silhouette
         excursion zone against the endpoints, plus optional forward/reverse
         midpoint symmetry.
    """
    _validate(first, last)
    _validate_single(midpoint)
    if midpoint.shape != first.shape:
        raise ValueError("Midpoint shape must match endpoint frames")
    if reverse_midpoint is not None:
        _validate_single(reverse_midpoint)
        if reverse_midpoint.shape != first.shape:
            raise ValueError("Reverse midpoint shape must match endpoint frames")

    has_alpha = not (first[:, :, 3].min() == 255 and last[:, :, 3].min() == 255)

    # 1. Fringe & semi-transparent ghost cloud expansion
    fa, _, ca, _ = _fringe_stats(first)
    fb, _, cb, _ = _fringe_stats(last)
    fm, perim_m, cm, vis_m = _fringe_stats(midpoint)
    if has_alpha and vis_m > 0:
        baseline_fringe = max(fa, fb, 1.35 * perim_m, 0.03)
        ghost_ratio = fm / baseline_fringe
        cloud_excess = max(0, cm - max(ca, cb)) / max(1, vis_m)
    else:
        ghost_ratio = 0.0
        cloud_excess = 0.0

    # 2. Foreground mass conservation & island fragmentation
    ma = first[:, :, 3] >= 128
    mb = last[:, :, 3] >= 128
    mm = midpoint[:, :, 3] >= 128
    mass_a, mass_b, mass_m = int(ma.sum()), int(mb.sum()), int(mm.sum())
    expected_mass = 0.5 * (mass_a + mass_b)
    if expected_mass > 0:
        mass_ratio = float(mass_m) / expected_mass
    else:
        mass_ratio = 1.0 if mass_m == 0 else 0.0

    islands_a = _count_islands(ma)
    islands_b = _count_islands(mb)
    islands_m = _count_islands(mm)
    extra_islands = max(0, islands_m - max(islands_a, islands_b))

    # 3. Transport-invariant sharpness retention & excursion conservation
    pa, pb, pm = _premul(first), _premul(last), _premul(midpoint)
    fg_union = (first[:, :, 3] > 16) | (last[:, :, 3] > 16) | (midpoint[:, :, 3] > 16)
    diff_ab = np.max(np.abs(pa - pb), axis=2)
    active_raw = (diff_ab > 45.0) & fg_union
    active_px = int(active_raw.sum())
    fg_px = max(1, int(fg_union.sum()))
    moving_fraction = float(active_px) / fg_px

    ga, gb, gm = _feature_grad(first), _feature_grad(last), _feature_grad(midpoint)
    k15 = cv.getStructuringElement(cv.MORPH_ELLIPSE, (15, 15))
    omega = (cv.dilate(active_raw.astype(np.uint8), k15) > 0) & fg_union
    if int(omega.sum()) >= 32 and active_px >= 16:
        end_omega = 0.5 * (float(ga[omega].sum()) + float(gb[omega].sum()))
        omega_sharpness = float(gm[omega].sum()) / max(1e-4, end_omega) if end_omega > 1.0 else 1.0
    else:
        omega_sharpness = 1.0

    k7 = cv.getStructuringElement(cv.MORPH_ELLIPSE, (7, 7))
    static_core = cv.erode((ma & mb).astype(np.uint8), k7) > 0
    excursion = fg_union & (~static_core)
    exc_mass_expected = 0.5 * (
        float((ma & (~static_core)).sum()) + float((mb & (~static_core)).sum())
    )
    if (
        has_alpha
        and int(excursion.sum()) >= 64
        and exc_mass_expected >= max(48.0, 0.05 * expected_mass)
    ):
        end_exc = 0.5 * (float(ga[excursion].sum()) + float(gb[excursion].sum()))
        excursion_sharpness = (
            float(gm[excursion].sum()) / max(1e-4, end_exc) if end_exc > 1.0 else 1.0
        )
        excursion_mass_ratio = float((mm & (~static_core)).sum()) / exc_mass_expected
    else:
        excursion_sharpness = omega_sharpness
        excursion_mass_ratio = mass_ratio

    sharpness_ratio = min(omega_sharpness, excursion_sharpness)

    if reverse_midpoint is not None and active_px >= 16:
        pm_rev = _premul(reverse_midpoint)
        asymmetry = float(np.max(np.abs(pm - pm_rev), axis=2)[active_raw].mean()) / 255.0
    else:
        asymmetry = 0.0

    reasons: list[str] = []
    if has_alpha and (ghost_ratio > max_ghost_ratio or cloud_excess > max_cloud_excess):
        reasons.append("ghost-fringe")
    if (
        mass_ratio < min_mass_ratio
        or excursion_mass_ratio < min_excursion_mass_ratio
    ):
        reasons.append("mass-collapse")
    elif mass_ratio > max_mass_ratio:
        reasons.append("mass-explosion")
    if extra_islands > max_extra_islands:
        reasons.append("fragmentation")
    if sharpness_ratio < min_sharpness_ratio:
        reasons.append("blur-wipeout")
    if reverse_midpoint is not None and asymmetry > max_asymmetry:
        reasons.append("cycle-inconsistency")

    passed = len(reasons) == 0
    return {
        "passed": passed,
        "status": "interpolated" if passed else "review-hold",
        "reasons": reasons,
        "ghostRatio": round(float(ghost_ratio), 4),
        "cloudExcess": round(float(cloud_excess), 4),
        "sharpnessRatio": round(float(sharpness_ratio), 4),
        "omegaSharpnessRatio": round(float(omega_sharpness), 4),
        "excursionSharpnessRatio": round(float(excursion_sharpness), 4),
        "massRatio": round(float(mass_ratio), 4),
        "excursionMassRatio": round(float(excursion_mass_ratio), 4),
        "islands": [islands_a, islands_m, islands_b],
        "extraIslands": int(extra_islands),
        "movingFraction": round(float(moving_fraction), 4),
        "asymmetry": round(float(asymmetry), 4),
    }


class Interpolator:
    """One session per job. Predict at an explicit fractional time, not recursively."""

    def __init__(self, path: str | Path, *, matte_mode: str = "dual"):
        if matte_mode not in ("dual", "alpha"):
            raise ValueError("matte_mode must be 'dual' or 'alpha'")
        p = Path(path)
        if p.suffix.lower() != ".onnx" or not p.is_file():
            raise ValueError("Expected a local RIFE .onnx model")
        try:
            import onnxruntime as ort
        except ImportError as exc:
            raise RuntimeError("Neural interpolation requires onnxruntime") from exc

        self.matte_mode = matte_mode
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        options.inter_op_num_threads = 1
        options.log_severity_level = 3
        self.session = ort.InferenceSession(
            str(p), sess_options=options, providers=["CPUExecutionProvider"]
        )
        inputs = {v.name: v for v in self.session.get_inputs()}
        if (
            set(inputs) != {"img0", "img1", "timestep"}
            or not all(i.type == "tensor(float)" for i in inputs.values())
            or any(
                len(inputs[k].shape) != 4 or inputs[k].shape[1] != 3
                for k in ("img0", "img1")
            )
            or inputs["timestep"].shape != [1, 1, 1, 1]
            or "frame" not in {v.name for v in self.session.get_outputs()}
        ):
            raise ValueError(
                "Use a compatible RIFE ONNX export: img0, img1, timestep → frame"
            )

    def _predict(self, x: np.ndarray, y: np.ndarray, u: float, h: int, w: int) -> np.ndarray:
        result = self.session.run(
            ["frame"],
            {"img0": x, "img1": y, "timestep": np.full((1, 1, 1, 1), u, np.float32)},
        )[0]
        if result.shape != x.shape or not np.isfinite(result).all():
            raise ValueError("Invalid or non-finite ONNX prediction")
        return np.clip(result[0, :, :h, :w].transpose(1, 2, 0), 0.0, 1.0)

    def _sample(self, a: np.ndarray, b: np.ndarray, times: Sequence[float]) -> list[np.ndarray]:
        h, w = a.shape[:2]
        x, ax = _inputs(a)
        y, ay = _inputs(b)
        has_alpha = not (ax.min() == 1.0 and ay.min() == 1.0)
        if has_alpha:
            if self.matte_mode == "dual":
                # Dual-backing triangulation (black + white): both passes see full
                # interior subject texture so RGB and alpha flows stay aligned,
                # eliminating black phantom halos while exposing genuine ghosts.
                ra = a.astype(np.float32) / 255.0
                rb = b.astype(np.float32) / 255.0
                mx = _tensor(ra[:, :, :3] * ax + (1.0 - ax))
                my = _tensor(rb[:, :, :3] * ay + (1.0 - ay))
            else:
                mx, my = (_tensor(np.repeat(m, 3, axis=2)) for m in (ax, ay))
        frames = []
        for u in times:
            rgb = self._predict(x, y, u, h, w)
            if has_alpha:
                second = self._predict(mx, my, u, h, w)
                if self.matte_mode == "dual":
                    alpha = np.clip(
                        1.0 - np.clip(second - rgb, 0.0, 1.0).mean(axis=2, keepdims=True),
                        0.0,
                        1.0,
                    )
                else:
                    alpha = second.mean(axis=2, keepdims=True)
                rgb = np.minimum(rgb, alpha) / np.maximum(alpha, 1.0 / 255.0)
            else:
                alpha = np.ones((h, w, 1), np.float32)
            rgba = np.rint(np.concatenate((rgb, alpha), axis=2) * 255.0).astype("uint8")
            rgba[rgba[:, :, 3] == 0] = 0
            frames.append(rgba)
        return frames

    def interpolate(self, first: np.ndarray, last: np.ndarray, t: float) -> np.ndarray:
        _validate(first, last)
        if isinstance(t, bool) or not isinstance(t, (int, float)) or not math.isfinite(t) or not 0 <= t <= 1:
            raise ValueError("Expected fractional time in [0,1]")
        if t in (0, 1):
            return (first if t == 0 else last).copy()
        return self._sample(first, last, [float(t)])[0]

    def __call__(self, first: np.ndarray, last: np.ndarray, factor: int) -> list[np.ndarray]:
        _validate(first, last)
        if type(factor) is not int or not 1 <= factor <= 6:
            raise ValueError("Expected subdivision factor 1..6")
        if factor == 1:
            return []
        return self._sample(first, last, [i / factor for i in range(1, factor)])

    def checked_interpolate(
        self,
        first: np.ndarray,
        last: np.ndarray,
        factor: int = 2,
        *,
        check_consistency: bool = False,
        **gate_kwargs: Any,
    ) -> tuple[list[np.ndarray], dict[str, Any]]:
        """Predict intermediate frames for `factor` (1..6) gated by `evaluate_pair`.

        If the midpoint fails the ghosting/sharpness/mass QA gate, returns
        `([], metrics)` with `status == "review-hold"` and diagnostic `reasons`
        so callers hold the crisp key pose and emit a generative in-between prompt.
        """
        _validate(first, last)
        if type(factor) is not int or not 1 <= factor <= 6:
            raise ValueError("Expected subdivision factor 1..6")
        if factor == 1:
            return [], {
                "passed": True,
                "status": "original",
                "reasons": [],
                "ghostRatio": 0.0,
                "cloudExcess": 0.0,
                "sharpnessRatio": 1.0,
                "massRatio": 1.0,
                "excursionMassRatio": 1.0,
                "extraIslands": 0,
                "asymmetry": 0.0,
            }

        if np.array_equal(first, last):
            copies = [first.copy() for _ in range(1, factor)]
            return copies, {
                "passed": True,
                "status": "interpolated",
                "reasons": [],
                "ghostRatio": 0.0,
                "cloudExcess": 0.0,
                "sharpnessRatio": 1.0,
                "massRatio": 1.0,
                "excursionMassRatio": 1.0,
                "extraIslands": 0,
                "asymmetry": 0.0,
            }

        midpoint = self._sample(first, last, [0.5])[0]
        rev_mid = self._sample(last, first, [0.5])[0] if check_consistency else None
        metrics = evaluate_pair(
            first, last, midpoint, reverse_midpoint=rev_mid, **gate_kwargs
        )
        if not metrics["passed"]:
            return [], metrics

        times = [i / factor for i in range(1, factor)]
        if factor == 2:
            return [midpoint], metrics
        if factor % 2 == 0:
            mid_slot = factor // 2 - 1
            other_times = [u for idx, u in enumerate(times) if idx != mid_slot]
            other_frames = self._sample(first, last, other_times)
            other_iter = iter(other_frames)
            frames = [
                midpoint if idx == mid_slot else next(other_iter)
                for idx in range(len(times))
            ]
            return frames, metrics
        return self._sample(first, last, times), metrics


def bake_neural(
    keys: Sequence[tuple[np.ndarray, int]],
    interpolator: Interpolator,
    spec: dict[str, Any] | None = None,
) -> tuple[list[tuple[np.ndarray, dict[str, Any]]], list[dict[str, Any]]]:
    """Subdivide an exposure sequence `[(rgba, ticks), ...]` with RIFE + QA gate.

    Preserves exact integer tick sums (`sum(sub_ticks) == sum(original_ticks)`),
    respects `hold` and `loop`, and marks rejected intervals `status: "review-hold"`.
    """
    cfg = spec or {}
    if not isinstance(keys, (list, tuple)) or len(keys) < 2:
        raise ValueError("Supply at least 2 key exposures")
    factor = cfg.get("factor", 2)
    if type(factor) is not int or not 1 <= factor <= 6:
        raise ValueError("Expected subdivision factor 1..6")
    loop = bool(cfg.get("loop", False))
    holds = set(cfg.get("hold", []))
    if any(type(i) is not int or not 0 <= i < len(keys) for i in holds):
        raise ValueError("Hold indices outside key range")

    gate_kwargs: dict[str, Any] = {}
    key_map = {
        "maxGhostRatio": "max_ghost_ratio",
        "maxCloudExcess": "max_cloud_excess",
        "minSharpnessRatio": "min_sharpness_ratio",
        "minMassRatio": "min_mass_ratio",
        "maxMassRatio": "max_mass_ratio",
        "minExcursionMassRatio": "min_excursion_mass_ratio",
        "maxExtraIslands": "max_extra_islands",
        "maxAsymmetry": "max_asymmetry",
    }
    for json_key, kw_key in key_map.items():
        if json_key in cfg:
            gate_kwargs[kw_key] = cfg[json_key]
    check_consistency = bool(cfg.get("checkConsistency", False))

    frames: list[tuple[np.ndarray, dict[str, Any]]] = []
    checks: list[dict[str, Any]] = []
    for i, (key_frame, ticks) in enumerate(keys):
        if type(ticks) is not int or ticks < 1:
            raise ValueError("Expected positive integer ticks per key pose")
        count = min(ticks, factor)
        next_i = (i + 1) % len(keys)
        fills: list[np.ndarray] = []
        info: dict[str, Any] = {"status": "original", "reasons": []}
        if count > 1 and (next_i != 0 or loop):
            if i in holds:
                info = {"status": "protected", "reasons": ["hold"]}
            else:
                fills, info = interpolator.checked_interpolate(
                    key_frame,
                    keys[next_i][0],
                    count,
                    check_consistency=check_consistency,
                    **gate_kwargs,
                )
        group = [key_frame] + fills
        begin = len(frames)
        for n, frame in enumerate(group):
            length = round((n + 1) * ticks / len(group)) - round(
                n * ticks / len(group)
            )
            frames.append((frame, {"ticks": length, "source": i, "generated": n != 0}))
        checks.append(
            {
                "source": i,
                "target": next_i,
                "first": begin,
                "frames": len(group),
                "status": info["status"],
                "reasons": info.get("reasons", []),
                "ghostRatio": info.get("ghostRatio"),
                "sharpnessRatio": info.get("sharpnessRatio"),
                "massRatio": info.get("massRatio"),
                "excursionMassRatio": info.get("excursionMassRatio"),
                "extraIslands": info.get("extraIslands"),
            }
        )
    return frames, checks


def make_interpolator(spec: dict[str, Any]) -> Interpolator:
    if not isinstance(spec, dict) or not spec.get("model"):
        raise ValueError("A local RIFE ONNX model path is required")
    return Interpolator(spec["model"], matte_mode=spec.get("matteMode", "dual"))
