"""Offline full-body human skeleton capture and kinematic analysis (playx/pose/1).

Supports pure-ONNX top-down RTMPose/DWPose SimCC models (with YOLOX + temporal ROI
tracking), MediaPipe BlazePose 33 (2D + 3D metric world landmarks, directly or via
local venv bridge), and offline fusion. Makes zero network requests.
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from typing import Any, Sequence

try:
    import cv2 as cv
    import numpy as np
except ImportError as exc:
    raise SystemExit(
        "Install numpy and opencv-python-headless in the local motion venv. 缺少姿态提取依赖。"
    ) from exc

cv.setNumThreads(2)

POSE_FORMAT = "playx/pose/1"

CORE_JOINTS: tuple[str, ...] = (
    "root",
    "neck",
    "head",
    "leftShoulder",
    "rightShoulder",
    "leftElbow",
    "rightElbow",
    "leftWrist",
    "rightWrist",
    "leftHip",
    "rightHip",
    "leftKnee",
    "rightKnee",
    "leftAnkle",
    "rightAnkle",
)

OPTIONAL_JOINTS: tuple[str, ...] = (
    "leftEar",
    "rightEar",
    "leftIndex",
    "rightIndex",
    "leftHeel",
    "rightHeel",
    "leftToe",
    "rightToe",
)

ALL_JOINTS: tuple[str, ...] = CORE_JOINTS + OPTIONAL_JOINTS

CORE_BONES: tuple[tuple[str, str], ...] = (
    ("root", "neck"),
    ("neck", "head"),
    ("neck", "leftShoulder"),
    ("leftShoulder", "leftElbow"),
    ("leftElbow", "leftWrist"),
    ("neck", "rightShoulder"),
    ("rightShoulder", "rightElbow"),
    ("rightElbow", "rightWrist"),
    ("root", "leftHip"),
    ("leftHip", "leftKnee"),
    ("leftKnee", "leftAnkle"),
    ("root", "rightHip"),
    ("rightHip", "rightKnee"),
    ("rightKnee", "rightAnkle"),
)

OPTIONAL_BONES: tuple[tuple[str, str], ...] = (
    ("head", "leftEar"),
    ("head", "rightEar"),
    ("leftWrist", "leftIndex"),
    ("rightWrist", "rightIndex"),
    ("leftAnkle", "leftHeel"),
    ("rightAnkle", "rightHeel"),
    ("leftAnkle", "leftToe"),
    ("rightAnkle", "rightToe"),
)

ALL_BONES: tuple[tuple[str, str], ...] = CORE_BONES + OPTIONAL_BONES
PARENT_OF: dict[str, str] = {child: parent for parent, child in ALL_BONES}

MIRROR_JOINTS: tuple[tuple[str, str], ...] = (
    ("leftShoulder", "rightShoulder"),
    ("leftElbow", "rightElbow"),
    ("leftWrist", "rightWrist"),
    ("leftHip", "rightHip"),
    ("leftKnee", "rightKnee"),
    ("leftAnkle", "rightAnkle"),
    ("leftEar", "rightEar"),
    ("leftIndex", "rightIndex"),
    ("leftHeel", "rightHeel"),
    ("leftToe", "rightToe"),
)

DEFAULT_PROPORTIONS: dict[str, float] = {
    "torso": 0.28,
    "neck": 0.10,
    "upperArm": 0.17,
    "forearm": 0.15,
    "thigh": 0.22,
    "shin": 0.22,
    "shoulderSpan": 0.19,
    "hipSpan": 0.11,
    "foot": 0.09,
    "heel": 0.045,
    "hand": 0.055,
    "ear": 0.05,
}

_REPO_ROOT = Path(__file__).resolve().parents[3]


def _require(ok: bool, reason: str) -> None:
    if not ok:
        raise ValueError(reason)


def _wrap_angle(angle: float) -> float:
    return math.atan2(math.sin(angle), math.cos(angle))


def _lerp_angle(a: float, b: float, u: float) -> float:
    return _wrap_angle(a + u * _wrap_angle(b - a))


def _round_float(val: float, digits: int = 5) -> float:
    return round(float(val), digits)


def _default_model_paths() -> dict[str, Path | None]:
    pose_dir = _REPO_ROOT / ".cache" / "pose-models"
    seg_dir = _REPO_ROOT / ".cache" / "seg-models"
    rtm_candidates = [
        pose_dir / "rtmpose_m_halpe26.onnx",
        pose_dir / "rtmpose_s_halpe26.onnx",
        pose_dir / "rtmpose_m.onnx",
        pose_dir / "rtmpose.onnx",
        pose_dir / "dwpose.onnx",
    ]
    det_candidates = [
        pose_dir / "yolox_tiny_humanart.onnx",
        pose_dir / "yolox_m_humanart.onnx",
        seg_dir / "yolox_s.onnx",
    ]
    mp_candidates = [
        pose_dir / "pose_landmarker_full.task",
        pose_dir / "pose_landmarker_heavy.task",
        pose_dir / "pose_landmarker_lite.task",
    ]
    return {
        "rtmpose": next((p for p in rtm_candidates if p.is_file()), None),
        "detector": next((p for p in det_candidates if p.is_file()), None),
        "mediapipe": next((p for p in mp_candidates if p.is_file()), None),
    }


def _has_onnxruntime() -> bool:
    return importlib.util.find_spec("onnxruntime") is not None


def _find_mediapipe_python() -> str | None:
    env_py = os.environ.get("PLAYX_POSE_PYTHON")
    if env_py and Path(env_py).is_file():
        return env_py
    try:
        import mediapipe  # noqa: F401

        return sys.executable
    except ImportError:
        pass
    sub = "Scripts/python.exe" if os.name == "nt" else "bin/python"
    candidate = _REPO_ROOT / ".cache" / "pose-tools" / sub
    return str(candidate) if candidate.is_file() else None


# ---------------------------------------------------------------------------
# ONNX YOLOX Detector + Temporal Person ROI Tracker
# ---------------------------------------------------------------------------


def _nms_xyxy(boxes: np.ndarray, scores: np.ndarray, iou_thr: float = 0.45) -> list[int]:
    if len(boxes) == 0:
        return []
    order = scores.argsort()[::-1]
    keep: list[int] = []
    x1, y1, x2, y2 = boxes[:, 0], boxes[:, 1], boxes[:, 2], boxes[:, 3]
    areas = np.maximum(0.0, x2 - x1) * np.maximum(0.0, y2 - y1)
    while order.size > 0:
        i = int(order[0])
        keep.append(i)
        if order.size == 1:
            break
        rest = order[1:]
        xx1 = np.maximum(x1[i], x1[rest])
        yy1 = np.maximum(y1[i], y1[rest])
        xx2 = np.minimum(x2[i], x2[rest])
        yy2 = np.minimum(y2[i], y2[rest])
        inter = np.maximum(0.0, xx2 - xx1) * np.maximum(0.0, yy2 - yy1)
        iou = inter / (areas[i] + areas[rest] - inter + 1e-6)
        order = rest[iou <= iou_thr]
    return keep


class YOLOXPersonDetector:
    """Supports both end2end MMDeploy YOLOX ONNX (dets+labels) and raw 8400x85 YOLOX ONNX."""

    def __init__(self, model_path: str | Path):
        path = Path(model_path)
        _require(path.is_file() and path.suffix.lower() == ".onnx", f"Missing YOLOX ONNX: {path}")
        import onnxruntime as ort

        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 2
        opts.inter_op_num_threads = 1
        opts.log_severity_level = 3
        self.session = ort.InferenceSession(
            str(path), sess_options=opts, providers=["CPUExecutionProvider"]
        )
        inp = self.session.get_inputs()[0]
        self.input_name = inp.name
        shape = inp.shape
        self.in_h = int(shape[2]) if isinstance(shape[2], int) else 416
        self.in_w = int(shape[3]) if isinstance(shape[3], int) else 416
        out_names = [o.name for o in self.session.get_outputs()]
        self.end2end = "dets" in out_names and "labels" in out_names

    def detect(self, rgb: np.ndarray, score_thr: float = 0.12) -> list[list[float]]:
        bgr = cv.cvtColor(rgb[:, :, :3], cv.COLOR_RGB2BGR)
        h, w = bgr.shape[:2]
        ratio = min(self.in_h / h, self.in_w / w)
        nh, nw = max(1, int(round(h * ratio))), max(1, int(round(w * ratio)))
        padded = np.full((self.in_h, self.in_w, 3), 114.0, dtype=np.float32)
        padded[:nh, :nw] = cv.resize(bgr, (nw, nh), interpolation=cv.INTER_LINEAR)
        blob = np.ascontiguousarray(padded.transpose(2, 0, 1)[None], dtype=np.float32)

        if self.end2end:
            dets, labels = self.session.run(None, {self.input_name: blob})
            results: list[list[float]] = []
            for det, lbl in zip(dets[0], labels[0]):
                sc = float(det[4])
                if int(lbl) == 0 and sc >= score_thr:
                    x1 = float(np.clip(det[0] / ratio, 0.0, w))
                    y1 = float(np.clip(det[1] / ratio, 0.0, h))
                    x2 = float(np.clip(det[2] / ratio, 0.0, w))
                    y2 = float(np.clip(det[3] / ratio, 0.0, h))
                    if x2 - x1 >= 6.0 and y2 - y1 >= 6.0:
                        results.append([x1, y1, x2, y2, sc])
            return results

        raw = self.session.run(None, {self.input_name: blob})[0][0]
        grids, strides_arr = [], []
        for stride in (8, 16, 32):
            gh, gw = self.in_h // stride, self.in_w // stride
            yv, xv = np.meshgrid(np.arange(gh), np.arange(gw), indexing="ij")
            grid = np.stack((xv, yv), axis=-1).reshape(-1, 2).astype(np.float32)
            grids.append(grid)
            strides_arr.append(np.full((gh * gw, 1), stride, dtype=np.float32))
        grid_all = np.concatenate(grids, axis=0)
        stride_all = np.concatenate(strides_arr, axis=0)
        pred = raw.copy()
        xy = (pred[:, :2] + grid_all) * stride_all
        wh = np.exp(np.clip(pred[:, 2:4], -10.0, 10.0)) * stride_all
        person_scores = pred[:, 4] * pred[:, 5]
        mask = person_scores >= score_thr
        if not np.any(mask):
            return []
        xy, wh, sc = xy[mask] / ratio, wh[mask] / ratio, person_scores[mask]
        boxes = np.column_stack(
            [
                np.clip(xy[:, 0] - 0.5 * wh[:, 0], 0.0, w),
                np.clip(xy[:, 1] - 0.5 * wh[:, 1], 0.0, h),
                np.clip(xy[:, 0] + 0.5 * wh[:, 0], 0.0, w),
                np.clip(xy[:, 1] + 0.5 * wh[:, 1], 0.0, h),
            ]
        )
        valid = (boxes[:, 2] - boxes[:, 0] >= 6.0) & (boxes[:, 3] - boxes[:, 1] >= 6.0)
        boxes, sc = boxes[valid], sc[valid]
        keep = _nms_xyxy(boxes, sc, 0.45)
        return [[float(boxes[i, 0]), float(boxes[i, 1]), float(boxes[i, 2]), float(boxes[i, 3]), float(sc[i])] for i in keep]


def _alpha_or_full_box(frame: np.ndarray) -> list[float]:
    h, w = frame.shape[:2]
    if frame.shape[-1] == 4 and int(frame[:, :, 3].min()) < 16:
        ys, xs = np.nonzero(frame[:, :, 3] > 24)
        if len(xs) >= 16:
            return [float(xs.min()), float(ys.min()), float(xs.max() + 1), float(ys.max() + 1), 1.0]
    return [0.0, 0.0, float(w), float(h), 0.5]


def track_person_rois(
    frames: np.ndarray,
    detector: YOLOXPersonDetector | None,
    *,
    hint_box: Sequence[float] | None = None,
    target_point: Sequence[float] | None = None,
) -> list[list[list[float]]]:
    """Return 1..2 candidate [x1, y1, x2, y2, score] boxes per frame for single-actor tracking.

    When a single-frame detector box suddenly bloats (e.g. particle trail or landing splash)
    or drops out, supplies a scale-stabilized interpolated track box alongside the raw box.
    """
    n, h, w = frames.shape[:3]
    if hint_box is not None:
        hx, hy, hw, hh = (float(v) for v in hint_box)
        fixed = [hx, hy, hx + hw, hy + hh, 1.0]
    else:
        fixed = None

    if detector is None:
        return [[fixed or _alpha_or_full_box(fr)] for fr in frames]

    per_frame_dets = [detector.detect(fr[:, :, :3], score_thr=0.10) for fr in frames]
    if not any(per_frame_dets):
        return [[fixed or _alpha_or_full_box(fr)] for fr in frames]

    # Seed anchor from target_point, hint_box, or highest-confidence central detection.
    anchor: list[float] | None = None
    anchor_idx = 0
    if fixed is not None:
        anchor = fixed
    elif target_point is not None:
        tx, ty = float(target_point[0]) * w, float(target_point[1]) * h
        best_score = -1e9
        for idx, boxes in enumerate(per_frame_dets):
            for b in boxes:
                cx, cy = 0.5 * (b[0] + b[2]), 0.5 * (b[1] + b[3])
                s = b[4] - np.hypot(cx - tx, cy - ty) / max(w, h)
                if s > best_score:
                    best_score, anchor, anchor_idx = s, b, idx
    else:
        best_score = -1e9
        for idx, boxes in enumerate(per_frame_dets):
            for b in boxes:
                cx, cy = 0.5 * (b[0] + b[2]), 0.5 * (b[1] + b[3])
                centrality = 1.0 - 0.25 * np.hypot(cx / w - 0.5, cy / h - 0.5)
                area_bonus = min(1.0, ((b[2] - b[0]) * (b[3] - b[1])) / (0.04 * w * h))
                s = b[4] * centrality * (0.7 + 0.3 * area_bonus)
                if s > best_score:
                    best_score, anchor, anchor_idx = s, b, idx

    selected: list[list[float] | None] = [None] * n
    if anchor is not None:
        selected[anchor_idx] = anchor

        def _pick(boxes: list[list[float]], ref: list[float]) -> list[float] | None:
            if not boxes:
                return None
            rx, ry = 0.5 * (ref[0] + ref[2]), 0.5 * (ref[1] + ref[3])
            rw, rh = max(8.0, ref[2] - ref[0]), max(8.0, ref[3] - ref[1])
            diag = math.hypot(rw, rh)

            def _affinity(b: list[float]) -> float:
                cx, cy = 0.5 * (b[0] + b[2]), 0.5 * (b[1] + b[3])
                bw, bh = max(8.0, b[2] - b[0]), max(8.0, b[3] - b[1])
                dist_pen = math.hypot(cx - rx, cy - ry) / diag
                scale_pen = abs(math.log((bw * bh) / (rw * rh)))
                return b[4] - 0.35 * dist_pen - 0.20 * scale_pen

            best = max(boxes, key=_affinity)
            return best if _affinity(best) > -0.65 else None

        ref = anchor
        for i in range(anchor_idx + 1, n):
            chosen = _pick(per_frame_dets[i], ref)
            if chosen is not None:
                selected[i] = chosen
                ref = chosen
        ref = anchor
        for i in range(anchor_idx - 1, -1, -1):
            chosen = _pick(per_frame_dets[i], ref)
            if chosen is not None:
                selected[i] = chosen
                ref = chosen

    valid_boxes = [b for b in selected if b is not None]
    if not valid_boxes:
        return [[fixed or _alpha_or_full_box(fr)] for fr in frames]

    med_w = float(np.median([b[2] - b[0] for b in valid_boxes]))
    med_h = float(np.median([b[3] - b[1] for b in valid_boxes]))

    candidates_per_frame: list[list[list[float]]] = []
    for i in range(n):
        b = selected[i]
        cands: list[list[float]] = []
        if b is not None:
            cands.append(b)
        prev_i = next((j for j in range(i - 1, -1, -1) if selected[j] is not None), None)
        next_i = next((j for j in range(i + 1, n) if selected[j] is not None), None)
        interp_cx, interp_cy = None, None
        if prev_i is not None and next_i is not None:
            u = (i - prev_i) / (next_i - prev_i)
            b0, b1 = selected[prev_i], selected[next_i]
            assert b0 is not None and b1 is not None
            interp_cx = (1.0 - u) * 0.5 * (b0[0] + b0[2]) + u * 0.5 * (b1[0] + b1[2])
            interp_cy = (1.0 - u) * 0.5 * (b0[1] + b0[3]) + u * 0.5 * (b1[1] + b1[3])
        elif prev_i is not None:
            b0 = selected[prev_i]
            assert b0 is not None
            interp_cx, interp_cy = 0.5 * (b0[0] + b0[2]), 0.5 * (b0[1] + b0[3])
        elif next_i is not None:
            b1 = selected[next_i]
            assert b1 is not None
            interp_cx, interp_cy = 0.5 * (b1[0] + b1[2]), 0.5 * (b1[1] + b1[3])

        if b is None and interp_cx is not None and interp_cy is not None:
            cands.append(
                [
                    interp_cx - 0.5 * med_w,
                    interp_cy - 0.5 * med_h,
                    interp_cx + 0.5 * med_w,
                    interp_cy + 0.5 * med_h,
                    0.4,
                ]
            )
        elif b is not None:
            bw, bh = b[2] - b[0], b[3] - b[1]
            scale_ratio = max(bw / max(med_w, 1.0), bh / max(med_h, 1.0), med_w / max(bw, 1.0), med_h / max(bh, 1.0))
            if scale_ratio > 1.28:
                cx = interp_cx if interp_cx is not None else 0.5 * (b[0] + b[2])
                cy = interp_cy if interp_cy is not None else 0.5 * (b[1] + b[3])
                cands.append(
                    [
                        cx - 0.5 * med_w,
                        cy - 0.5 * med_h,
                        cx + 0.5 * med_w,
                        cy + 0.5 * med_h,
                        b[4],
                    ]
                )
        if not cands:
            cands.append(fixed or _alpha_or_full_box(frames[i]))
        candidates_per_frame.append(cands)
    return candidates_per_frame


# ---------------------------------------------------------------------------
# RTMPose / DWPose SimCC ONNX Backend
# ---------------------------------------------------------------------------


def _subpixel_simcc_peak(arr: np.ndarray, split_ratio: float = 2.0) -> tuple[np.ndarray, np.ndarray]:
    """Decode 1D SimCC distributions (K, L) with parabolic sub-bin peak refinement."""
    idx = np.argmax(arr, axis=-1)
    peak = np.max(arr, axis=-1)
    locs = idx.astype(np.float64)
    length = arr.shape[-1]
    inner = (idx > 0) & (idx < length - 1)
    if np.any(inner):
        ii = np.flatnonzero(inner)
        k = idx[ii]
        left = arr[ii, k - 1].astype(np.float64)
        mid = arr[ii, k].astype(np.float64)
        right = arr[ii, k + 1].astype(np.float64)
        denom = left - 2.0 * mid + right
        valid = denom < -1e-7
        shift = np.zeros_like(denom)
        shift[valid] = np.clip(0.5 * (left[valid] - right[valid]) / denom[valid], -0.5, 0.5)
        locs[ii] += shift
    return locs / split_ratio, np.clip(peak, 0.0, 1.0)


def _blend_pts(
    a: tuple[float, float, float], b: tuple[float, float, float], min_c: float = 0.15
) -> tuple[float, float, float]:
    ca, cb = a[2], b[2]
    if ca >= min_c and cb >= min_c:
        return (0.5 * (a[0] + b[0]), 0.5 * (a[1] + b[1]), float(min(ca, cb)))
    return a if ca >= cb else b


def _map_simcc_to_canonical(pts: np.ndarray, scores: np.ndarray, w: int, h: int) -> dict[str, tuple[float, float, float]]:
    """Map COCO-17, Halpe-26, or COCO-WholeBody-133 keypoints to canonical playx/pose/1 joints."""
    k = len(scores)

    def _pt(i: int) -> tuple[float, float, float]:
        x, y, c = float(pts[i, 0]), float(pts[i, 1]), float(scores[i])
        if not (math.isfinite(x) and math.isfinite(y)) or x < -0.15 * w or x > 1.15 * w or y < -0.15 * h or y > 1.15 * h:
            return (0.0, 0.0, 0.0)
        return (x, y, c)

    nose = _pt(0)
    leye, reye = _pt(1), _pt(2)
    lear, rear = _pt(3), _pt(4)
    ls, rs = _pt(5), _pt(6)
    le, re = _pt(7), _pt(8)
    lw, rw = _pt(9), _pt(10)
    lh, rh = _pt(11), _pt(12)
    lk, rk = _pt(13), _pt(14)
    la, ra = _pt(15), _pt(16)

    head = nose if nose[2] >= 0.25 else _blend_pts(_blend_pts(leye, reye), _blend_pts(lear, rear))
    mid_sh = _blend_pts(ls, rs, 0.20)
    mid_hip = _blend_pts(lh, rh, 0.20)

    out: dict[str, tuple[float, float, float]] = {
        "head": head,
        "leftEar": lear,
        "rightEar": rear,
        "leftShoulder": ls,
        "rightShoulder": rs,
        "leftElbow": le,
        "rightElbow": re,
        "leftWrist": lw,
        "rightWrist": rw,
        "leftHip": lh,
        "rightHip": rh,
        "leftKnee": lk,
        "rightKnee": rk,
        "leftAnkle": la,
        "rightAnkle": ra,
        "neck": mid_sh,
        "root": mid_hip,
    }

    if k == 26:
        # Halpe-26 layout: 17=HeadTop, 18=Neck, 19=Hip, 20=LBigToe, 21=RBigToe, 22=LSmallToe, 23=RSmallToe, 24=LHeel, 25=RHeel
        halpe_head = _pt(17)
        halpe_neck = _pt(18)
        halpe_hip = _pt(19)
        if out["head"][2] < 0.25 and halpe_head[2] > out["head"][2]:
            out["head"] = halpe_head
        if ls[2] >= 0.25 and rs[2] >= 0.25:
            out["neck"] = mid_sh
        elif halpe_neck[2] > mid_sh[2]:
            out["neck"] = halpe_neck
        if lh[2] >= 0.25 and rh[2] >= 0.25:
            out["root"] = mid_hip
        elif halpe_hip[2] > mid_hip[2]:
            out["root"] = halpe_hip
        out["leftToe"] = _blend_pts(_pt(20), _pt(22), 0.25)
        out["rightToe"] = _blend_pts(_pt(21), _pt(23), 0.25)
        out["leftHeel"] = _pt(24)
        out["rightHeel"] = _pt(25)
    elif k >= 133:
        # COCO-WholeBody-133 (DWPose / RTMW): 17=LBigToe, 18=LSmallToe, 19=LHeel, 20=RBigToe, 21=RSmallToe, 22=RHeel
        out["leftToe"] = _blend_pts(_pt(17), _pt(18), 0.25)
        out["leftHeel"] = _pt(19)
        out["rightToe"] = _blend_pts(_pt(20), _pt(21), 0.25)
        out["rightHeel"] = _pt(22)
        out["leftIndex"] = _pt(99)
        out["rightIndex"] = _pt(120)

    return out


class RTMPoseBackend:
    """Pure onnxruntime top-down SimCC pose estimator (RTMPose / DWPose)."""

    def __init__(self, pose_model: str | Path, detector_model: str | Path | None = None):
        path = Path(pose_model)
        _require(path.is_file() and path.suffix.lower() == ".onnx", f"Missing RTMPose ONNX: {path}")
        import onnxruntime as ort

        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 2
        opts.inter_op_num_threads = 1
        opts.log_severity_level = 3
        self.session = ort.InferenceSession(
            str(path), sess_options=opts, providers=["CPUExecutionProvider"]
        )
        inp = self.session.get_inputs()[0]
        self.input_name = inp.name
        self.in_h = int(inp.shape[2]) if isinstance(inp.shape[2], int) else 256
        self.in_w = int(inp.shape[3]) if isinstance(inp.shape[3], int) else 192
        outs = self.session.get_outputs()
        _require(len(outs) >= 2, "Expected SimCC ONNX outputs (simcc_x, simcc_y)")
        out_w = outs[0].shape[-1]
        self.split_ratio = float(out_w) / float(self.in_w) if isinstance(out_w, int) else 2.0
        self.detector = YOLOXPersonDetector(detector_model) if detector_model else None

    def infer_box(self, rgb: np.ndarray, box: Sequence[float]) -> tuple[dict[str, tuple[float, float, float]], float]:
        h, w = rgb.shape[:2]
        x1, y1, x2, y2 = (float(v) for v in box[:4])
        cx, cy = 0.5 * (x1 + x2), 0.5 * (y1 + y2)
        bw = max(16.0, (x2 - x1) * 1.25)
        bh = max(16.0, (y2 - y1) * 1.25)
        aspect = self.in_w / self.in_h
        if bw > bh * aspect:
            bh = bw / aspect
        else:
            bw = bh * aspect
        src = np.array([[cx, cy], [cx, cy - 0.5 * bh], [cx - 0.5 * bw, cy]], dtype=np.float32)
        dst = np.array(
            [[0.5 * self.in_w, 0.5 * self.in_h], [0.5 * self.in_w, 0.0], [0.0, 0.5 * self.in_h]],
            dtype=np.float32,
        )
        mat = cv.getAffineTransform(src, dst)
        patch = cv.warpAffine(rgb[:, :, :3], mat, (self.in_w, self.in_h), flags=cv.INTER_LINEAR)
        mean = np.array([123.675, 116.28, 103.53], dtype=np.float32)
        std = np.array([58.395, 57.12, 57.375], dtype=np.float32)
        norm = (patch.astype(np.float32) - mean) / std
        blob = np.ascontiguousarray(norm.transpose(2, 0, 1)[None], dtype=np.float32)
        simcc_x, simcc_y = self.session.run(None, {self.input_name: blob})[:2]
        px, sx = _subpixel_simcc_peak(simcc_x[0], self.split_ratio)
        py, sy = _subpixel_simcc_peak(simcc_y[0], self.split_ratio)
        scores = np.minimum(sx, sy)
        homog = np.stack([px, py, np.ones_like(px)], axis=-1)
        inv_mat = cv.getAffineTransform(dst, src)
        orig = homog @ inv_mat.T
        mapped = _map_simcc_to_canonical(orig, scores, w, h)
        core_score = float(np.mean([mapped[j][2] for j in CORE_JOINTS]))
        return mapped, core_score

    def infer_video(
        self,
        frames: np.ndarray,
        *,
        hint_box: Sequence[float] | None = None,
        target_point: Sequence[float] | None = None,
    ) -> tuple[list[dict[str, tuple[float, float, float]]], list[list[float]]]:
        roi_candidates = track_person_rois(
            frames, self.detector, hint_box=hint_box, target_point=target_point
        )
        poses: list[dict[str, tuple[float, float, float]]] = []
        chosen_boxes: list[list[float]] = []
        for frame, cands in zip(frames, roi_candidates):
            best_pose = None
            best_score = -1.0
            best_box = cands[0]
            for box in cands:
                pose_map, sc = self.infer_box(frame[:, :, :3], box)
                if sc > best_score:
                    best_score = sc
                    best_pose = pose_map
                    best_box = box
            assert best_pose is not None
            poses.append(best_pose)
            chosen_boxes.append(best_box)
        return poses, chosen_boxes


# ---------------------------------------------------------------------------
# MediaPipe BlazePose 33 Backend (Direct or Cross-Venv Subprocess Bridge)
# ---------------------------------------------------------------------------

_MP_MAP: dict[str, int] = {
    "head": 0,
    "leftEar": 7,
    "rightEar": 8,
    "leftShoulder": 11,
    "rightShoulder": 12,
    "leftElbow": 13,
    "rightElbow": 14,
    "leftWrist": 15,
    "rightWrist": 16,
    "leftIndex": 19,
    "rightIndex": 20,
    "leftHip": 23,
    "rightHip": 24,
    "leftKnee": 25,
    "rightKnee": 26,
    "leftAnkle": 27,
    "rightAnkle": 28,
    "leftHeel": 29,
    "rightHeel": 30,
    "leftToe": 31,
    "rightToe": 32,
}


def _mediapipe_arrays_to_canonical(
    lm2d: np.ndarray, lm3d: np.ndarray, w: int, h: int
) -> tuple[list[dict[str, tuple[float, float, float]]], list[dict[str, tuple[float, float, float, float]]]]:
    """Convert raw (N, 33, 3) 2D [x_px, y_px, conf] and (N, 33, 4) 3D [wx, wy, wz, conf] arrays."""
    out2d: list[dict[str, tuple[float, float, float]]] = []
    out3d: list[dict[str, tuple[float, float, float, float]]] = []
    for f2, f3 in zip(lm2d, lm3d):
        if not np.any(f2[:, 2] > 0):
            out2d.append({})
            out3d.append({})
            continue
        m2: dict[str, tuple[float, float, float]] = {}
        m3: dict[str, tuple[float, float, float, float]] = {}
        for name, idx in _MP_MAP.items():
            x, y, c = float(f2[idx, 0]), float(f2[idx, 1]), float(f2[idx, 2])
            if 0 <= x <= w and 0 <= y <= h and c > 0:
                m2[name] = (x, y, c)
            else:
                m2[name] = (0.0, 0.0, 0.0)
            wx, wy, wz, wc = (float(v) for v in f3[idx])
            m3[name] = (wx, wy, wz, wc if c > 0 else 0.0)
        m2["neck"] = _blend_pts(m2["leftShoulder"], m2["rightShoulder"], 0.15)
        m2["root"] = _blend_pts(m2["leftHip"], m2["rightHip"], 0.15)
        ls3, rs3 = m3["leftShoulder"], m3["rightShoulder"]
        lh3, rh3 = m3["leftHip"], m3["rightHip"]
        m3["neck"] = (
            0.5 * (ls3[0] + rs3[0]),
            0.5 * (ls3[1] + rs3[1]),
            0.5 * (ls3[2] + rs3[2]),
            min(ls3[3], rs3[3]),
        )
        m3["root"] = (
            0.5 * (lh3[0] + rh3[0]),
            0.5 * (lh3[1] + rh3[1]),
            0.5 * (lh3[2] + rh3[2]),
            min(lh3[3], rh3[3]),
        )
        out2d.append(m2)
        out3d.append(m3)
    return out2d, out3d


def _run_mediapipe_inprocess(
    frames_rgb: np.ndarray,
    fps: float,
    model_path: Path,
    rois: np.ndarray | None = None,
    min_conf: float = 0.24,
) -> tuple[np.ndarray, np.ndarray]:
    import mediapipe as mp
    from mediapipe.tasks.python import vision

    n, h, w = frames_rgb.shape[:3]
    lm2d = np.zeros((n, 33, 3), dtype=np.float32)
    lm3d = np.zeros((n, 33, 4), dtype=np.float32)

    base = mp.tasks.BaseOptions(
        model_asset_path=str(model_path), delegate=mp.tasks.BaseOptions.Delegate.CPU
    )
    opts = vision.PoseLandmarkerOptions(
        base_options=base,
        running_mode=vision.RunningMode.VIDEO,
        min_pose_detection_confidence=min_conf,
        min_pose_presence_confidence=min_conf,
        min_tracking_confidence=min_conf,
    )
    with vision.PoseLandmarker.create_from_options(opts) as landmarker:
        for i in range(n):
            rgb = np.ascontiguousarray(frames_rgb[i, :, :, :3])
            mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            res = landmarker.detect_for_video(mp_img, round(i * 1000.0 / fps))
            if res.pose_landmarks:
                p2 = res.pose_landmarks[0]
                p3 = res.pose_world_landmarks[0] if res.pose_world_landmarks else None
                for k in range(33):
                    v = p2[k]
                    c = float(min(v.visibility, v.presence))
                    lm2d[i, k] = [v.x * w, v.y * h, c]
                    if p3 is not None:
                        w3 = p3[k]
                        lm3d[i, k] = [w3.x, w3.y, w3.z, c]

    # If tracked ROIs are provided and full-frame missed some frames, run ROI-centered video pass to fill missed 3D poses.
    missed = [i for i in range(n) if not np.any(lm2d[i, :, 2] >= min_conf)]
    if rois is not None and len(missed) > 0:
        sides = np.maximum(rois[:, 2] - rois[:, 0], rois[:, 3] - rois[:, 1])
        med_side = float(np.median(sides)) * 1.45 if len(sides) else float(max(w, h))
        with vision.PoseLandmarker.create_from_options(opts) as landmarker:
            for i in range(n):
                b = rois[i]
                cx, cy = 0.5 * (b[0] + b[2]), 0.5 * (b[1] + b[3])
                src = np.array(
                    [[cx, cy], [cx, cy - 0.5 * med_side], [cx - 0.5 * med_side, cy]],
                    dtype=np.float32,
                )
                dst = np.array([[128.0, 128.0], [128.0, 0.0], [0.0, 128.0]], dtype=np.float32)
                patch = cv.warpAffine(
                    frames_rgb[i, :, :, :3],
                    cv.getAffineTransform(src, dst),
                    (256, 256),
                    borderMode=cv.BORDER_REPLICATE,
                )
                mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(patch))
                res = landmarker.detect_for_video(mp_img, round(i * 1000.0 / fps))
                if i in missed and res.pose_landmarks:
                    inv = cv.getAffineTransform(dst, src)
                    p2 = res.pose_landmarks[0]
                    p3 = res.pose_world_landmarks[0] if res.pose_world_landmarks else None
                    for k in range(33):
                        v = p2[k]
                        c = float(min(v.visibility, v.presence))
                        ox, oy = inv @ np.array([v.x * 256.0, v.y * 256.0, 1.0], dtype=np.float32)
                        lm2d[i, k] = [ox, oy, c]
                        if p3 is not None:
                            w3 = p3[k]
                            lm3d[i, k] = [w3.x, w3.y, w3.z, c]
    return lm2d, lm3d


def run_mediapipe_backend(
    frames: np.ndarray,
    fps: float,
    model_path: str | Path,
    *,
    rois: Sequence[Sequence[float]] | None = None,
    min_conf: float = 0.24,
) -> tuple[list[dict[str, tuple[float, float, float]]], list[dict[str, tuple[float, float, float, float]]]]:
    path = Path(model_path)
    _require(path.is_file(), f"Missing MediaPipe PoseLandmarker model: {path}")
    h, w = frames.shape[1:3]
    roi_arr = np.asarray([r[:4] for r in rois], dtype=np.float32) if rois is not None else None

    try:
        import mediapipe  # noqa: F401

        lm2d, lm3d = _run_mediapipe_inprocess(frames[:, :, :, :3], fps, path, roi_arr, min_conf)
        return _mediapipe_arrays_to_canonical(lm2d, lm3d, w, h)
    except ImportError:
        pass

    mp_py = _find_mediapipe_python()
    _require(
        mp_py is not None,
        "MediaPipe is not installed in this Python and PLAYX_POSE_PYTHON / .cache/pose-tools was not found",
    )
    assert mp_py is not None
    with tempfile.TemporaryDirectory(prefix=".playx-mp-") as tmp:
        in_npz = Path(tmp) / "in.npz"
        out_npz = Path(tmp) / "out.npz"
        payload: dict[str, Any] = {
            "frames": np.ascontiguousarray(frames[:, :, :, :3]),
            "fps": np.float32(fps),
            "min_conf": np.float32(min_conf),
            "model_path": np.array(str(path.resolve())),
        }
        if roi_arr is not None:
            payload["rois"] = roi_arr
        np.savez(in_npz, **payload)
        proc = subprocess.run(
            [mp_py, "-B", str(Path(__file__).resolve()), "--mediapipe-worker", str(in_npz), str(out_npz)],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=120,
        )
        _require(
            proc.returncode == 0 and out_npz.is_file(),
            "MediaPipe worker failed: " + proc.stderr.decode(errors="replace")[-400:],
        )
        with np.load(out_npz) as res:
            lm2d, lm3d = res["lm2d"], res["lm3d"]
    return _mediapipe_arrays_to_canonical(lm2d, lm3d, w, h)


def fuse_raw_poses(
    rtm_2d: list[dict[str, tuple[float, float, float]]],
    mp_2d: list[dict[str, tuple[float, float, float]]],
    w: int,
    h: int,
) -> list[dict[str, tuple[float, float, float]]]:
    """Fuse RTMPose SimCC 2D poses with MediaPipe 2D landmarks (adding index fingers and rescuing low-conf joints)."""
    diag = math.hypot(w, h)
    fused: list[dict[str, tuple[float, float, float]]] = []
    for r_frame, m_frame in zip(rtm_2d, mp_2d):
        merged = dict(r_frame)
        for j in ALL_JOINTS:
            rj = r_frame.get(j, (0.0, 0.0, 0.0))
            mj = m_frame.get(j, (0.0, 0.0, 0.0))
            if j in ("leftIndex", "rightIndex") and rj[2] < 0.25 and mj[2] >= 0.35:
                wrist_name = "leftWrist" if j == "leftIndex" else "rightWrist"
                rw = merged.get(wrist_name, (0.0, 0.0, 0.0))
                if rw[2] >= 0.25 and math.hypot(mj[0] - rw[0], mj[1] - rw[1]) <= 0.18 * diag:
                    merged[j] = mj
            elif rj[2] < 0.25 and mj[2] >= 0.55:
                parent = PARENT_OF.get(j)
                rp = merged.get(parent, (0.0, 0.0, 0.0)) if parent else (0.0, 0.0, 0.0)
                if parent is None or (rp[2] >= 0.25 and math.hypot(mj[0] - rp[0], mj[1] - rp[1]) <= 0.35 * diag):
                    merged[j] = (mj[0], mj[1], round(mj[2] * 0.85, 4))
            elif rj[2] >= 0.30 and mj[2] >= 0.70 and math.hypot(rj[0] - mj[0], rj[1] - mj[1]) <= 0.035 * diag:
                # Subtle consensus refinement when both models tightly agree.
                merged[j] = (0.8 * rj[0] + 0.2 * mj[0], 0.8 * rj[1] + 0.2 * mj[1], max(rj[2], mj[2]))
        fused.append(merged)
    return fused


# ---------------------------------------------------------------------------
# Proportions, Gap Interpolation, One-Euro Filtering, Kinematics & Gait
# ---------------------------------------------------------------------------


def _one_euro_1d(
    values: np.ndarray,
    confs: np.ndarray,
    fps: float,
    scale_ref: float,
    min_cutoff: float = 1.25,
    beta: float = 4.5,
    d_cutoff: float = 2.4,
) -> np.ndarray:
    """Zero-phase forward-backward confidence-gated One-Euro filter on a contiguous 1D segment."""
    n = len(values)
    if n <= 2:
        return values.copy()
    dt = 1.0 / fps
    norm_scale = max(scale_ref, 1.0)

    def _alpha(cutoff: float) -> float:
        tau = 1.0 / (2.0 * math.pi * max(cutoff, 1e-3))
        return 1.0 / (1.0 + tau / dt)

    def _pass(seq: np.ndarray, c_seq: np.ndarray) -> np.ndarray:
        out = np.empty_like(seq, dtype=np.float64)
        x_prev = float(seq[0])
        dx_prev = 0.0
        out[0] = x_prev
        a_d = _alpha(d_cutoff)
        for i in range(1, len(seq)):
            x = float(seq[i])
            c_gate = max(0.35, min(1.0, float(c_seq[i]) / 0.75))
            dx = ((x - x_prev) / dt) / norm_scale
            dx_hat = a_d * dx + (1.0 - a_d) * dx_prev
            cutoff = min_cutoff + beta * abs(dx_hat)
            a = _alpha(cutoff) * c_gate
            x_hat = a * x + (1.0 - a) * x_prev
            out[i] = x_hat
            x_prev, dx_prev = x_hat, dx_hat
        return out

    fwd = _pass(values, confs)
    bwd = _pass(values[::-1], confs[::-1])[::-1]
    return 0.5 * (fwd + bwd)


def _savgol_1d(values: np.ndarray, window: int = 5) -> np.ndarray:
    """5-point quadratic Savitzky-Golay smoothing without scipy."""
    n = len(values)
    if n < 5 or window < 5:
        return values.copy()
    coeffs = np.array([-3.0, 12.0, 17.0, 12.0, -3.0], dtype=np.float64) / 35.0
    padded = np.pad(values.astype(np.float64), 2, mode="edge")
    return np.convolve(padded, coeffs, mode="valid")


def _calibrate_proportions(
    coords: dict[str, np.ndarray],
    valid: dict[str, np.ndarray],
    active_joints: Sequence[str],
    height_px: int,
) -> tuple[dict[str, float], dict[tuple[str, str], float], float, float]:
    """Calibrate median pixel bone lengths and normalized stature proportions from confident frames."""
    bone_px: dict[tuple[str, str], float] = {}
    for p, c in ALL_BONES:
        if p in active_joints and c in active_joints:
            both = valid[p] & valid[c]
            if np.any(both):
                dists = np.linalg.norm(coords[c][both] - coords[p][both], axis=1)
                dists = dists[dists > 0.5]
                if len(dists) > 0:
                    bone_px[(p, c)] = float(np.median(dists))

    torso_px = bone_px.get(("root", "neck"), 0.0)
    if torso_px <= 1.0:
        torso_px = 0.25 * float(height_px)

    def _avg_pair(b1: tuple[str, str], b2: tuple[str, str], fallback_torso_mul: float) -> float:
        vals = [bone_px[b] for b in (b1, b2) if b in bone_px and bone_px[b] > 0.5]
        return float(np.mean(vals)) if vals else fallback_torso_mul * torso_px

    neck_px = bone_px.get(("neck", "head"), 0.36 * torso_px)
    upper_arm_px = _avg_pair(("neck", "leftShoulder"), ("neck", "rightShoulder"), 0.0)  # unused here
    upper_arm_px = _avg_pair(("leftShoulder", "leftElbow"), ("rightShoulder", "rightElbow"), 0.60)
    forearm_px = _avg_pair(("leftElbow", "leftWrist"), ("rightElbow", "rightWrist"), 0.54)
    thigh_px = _avg_pair(("leftHip", "leftKnee"), ("rightHip", "rightKnee"), 0.78)
    shin_px = _avg_pair(("leftKnee", "leftAnkle"), ("rightKnee", "rightAnkle"), 0.78)
    foot_px = _avg_pair(("leftAnkle", "leftToe"), ("rightAnkle", "rightToe"), 0.32)
    heel_px = _avg_pair(("leftAnkle", "leftHeel"), ("rightAnkle", "rightHeel"), 0.16)
    hand_px = _avg_pair(("leftWrist", "leftIndex"), ("rightWrist", "rightIndex"), 0.20)
    ear_px = _avg_pair(("head", "leftEar"), ("head", "rightEar"), 0.18)

    # Geodesic standing stature (pose-invariant across crouching, sitting, jumping).
    body_height_px = max(8.0, 1.35 * neck_px + torso_px + thigh_px + shin_px)

    # Shoulder & hip spans use p75 so partial turns are not crushed to zero, while recording projected median too.
    sh_both = valid["leftShoulder"] & valid["rightShoulder"]
    if np.any(sh_both):
        sh_dists = np.linalg.norm(coords["leftShoulder"][sh_both] - coords["rightShoulder"][sh_both], axis=1)
        proj_sh_px = float(np.percentile(sh_dists, 75))
    else:
        proj_sh_px = 0.65 * torso_px

    hip_both = valid["leftHip"] & valid["rightHip"]
    if np.any(hip_both):
        hip_dists = np.linalg.norm(coords["leftHip"][hip_both] - coords["rightHip"][hip_both], axis=1)
        proj_hip_px = float(np.percentile(hip_dists, 75))
    else:
        proj_hip_px = 0.38 * torso_px

    shoulder_span_px = max(proj_sh_px, 0.12 * body_height_px)
    hip_span_px = max(proj_hip_px, 0.07 * body_height_px)

    proportions: dict[str, Any] = {
        "torso": _round_float(torso_px / body_height_px),
        "neck": _round_float(neck_px / body_height_px),
        "upperArm": _round_float(upper_arm_px / body_height_px),
        "forearm": _round_float(forearm_px / body_height_px),
        "thigh": _round_float(thigh_px / body_height_px),
        "shin": _round_float(shin_px / body_height_px),
        "shoulderSpan": _round_float(shoulder_span_px / body_height_px),
        "hipSpan": _round_float(hip_span_px / body_height_px),
        "projectedShoulderSpan": _round_float(proj_sh_px / body_height_px),
        "projectedHipSpan": _round_float(proj_hip_px / body_height_px),
        "foot": _round_float(foot_px / body_height_px),
        "heel": _round_float(heel_px / body_height_px),
        "hand": _round_float(hand_px / body_height_px),
        "ear": _round_float(ear_px / body_height_px),
        "bodyHeightNorm": _round_float(body_height_px / max(height_px, 1)),
    }
    return proportions, bone_px, body_height_px, torso_px


def _contiguous_runs(mask: np.ndarray) -> list[tuple[int, int]]:
    runs: list[tuple[int, int]] = []
    start: int | None = None
    for i, flag in enumerate(mask):
        if bool(flag) and start is None:
            start = i
        elif not bool(flag) and start is not None:
            runs.append((start, i))
            start = None
    if start is not None:
        runs.append((start, len(mask)))
    return runs


def _detect_contacts_and_airborne(
    coords: dict[str, np.ndarray],
    valid: dict[str, np.ndarray],
    frame_valid: np.ndarray,
    active_joints: Sequence[str],
    fps: float,
    body_height_px: float,
) -> tuple[np.ndarray, np.ndarray, dict[str, list[list[float | int]]], list[list[float | int]]]:
    """Detect leftFoot / rightFoot stance contacts and airborne intervals."""
    n = len(frame_valid)
    left_contact = np.zeros(n, dtype=bool)
    right_contact = np.zeros(n, dtype=bool)
    if n == 0:
        return left_contact, right_contact, {"leftFoot": [], "rightFoot": []}, []

    bh = max(body_height_px, 8.0)
    dt = 1.0 / fps

    def _foot_track(side: str) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        ankle = f"{side}Ankle"
        heel = f"{side}Heel"
        toe = f"{side}Toe"
        pos = coords[ankle].copy()
        val = valid[ankle].copy()
        low_y = coords[ankle][:, 1].copy()
        for ext in (heel, toe):
            if ext in active_joints:
                has_ext = valid[ext]
                both = val & has_ext
                low_y[both] = np.maximum(low_y[both], coords[ext][both, 1])
                # Blend ankle + heel/toe center for stable horizontal slip measurement.
                pos[both] = 0.5 * pos[both] + 0.5 * coords[ext][both]
        return pos, low_y, val

    l_pos, l_y, l_val = _foot_track("left")
    r_pos, r_y, r_val = _foot_track("right")

    # Lowest visible foot y per frame (remember screen +y points downward).
    any_foot = frame_valid & (l_val | r_val)
    if not np.any(any_foot):
        return left_contact, right_contact, {"leftFoot": [], "rightFoot": []}, []

    low_per_frame = np.full(n, np.nan, dtype=np.float64)
    for i in range(n):
        candidates = []
        if l_val[i]:
            candidates.append(float(l_y[i]))
        if r_val[i]:
            candidates.append(float(r_y[i]))
        if candidates and frame_valid[i]:
            low_per_frame[i] = max(candidates)

    finite_idx = np.flatnonzero(np.isfinite(low_per_frame))
    base_ground = float(np.percentile(low_per_frame[finite_idx], 85))
    # Estimate local platform/roof envelope using a sliding window, excluding high airborne jumps (> 0.35 * bh).
    win = max(5, int(round(1.0 * fps)) | 1)
    half_w = win // 2
    near_idx: list[int] = []
    near_vals_list: list[float] = []
    for idx_pos, i in enumerate(finite_idx):
        lo = max(0, idx_pos - half_w)
        hi = min(len(finite_idx), idx_pos + half_w + 1)
        local_ref = float(np.percentile(low_per_frame[finite_idx[lo:hi]], 85))
        # A frame belongs to a ground/platform surface if it is near either global ground or a steady local platform.
        if low_per_frame[i] >= min(base_ground - 0.36 * bh, local_ref - 0.12 * bh) and (
            local_ref >= base_ground - 0.36 * bh
        ):
            near_idx.append(int(i))
            near_vals_list.append(float(low_per_frame[i]))

    if not near_idx:
        ground_line = np.full(n, base_ground, dtype=np.float64)
    else:
        near_vals = np.array(near_vals_list, dtype=np.float64)
        if len(near_vals) >= 3:
            pad = min(len(near_vals) - 1, max(2, half_w // 2))
            padded = np.pad(near_vals, pad, mode="edge")
            smooth_near = np.array(
                [float(np.percentile(padded[k : k + 2 * pad + 1], 80)) for k in range(len(near_vals))],
                dtype=np.float64,
            )
        else:
            smooth_near = near_vals
        ground_line = np.interp(np.arange(n, dtype=np.float64), np.array(near_idx, dtype=np.float64), smooth_near)

    # Detect whether the camera tracks a treadmill/scrolling runner vs fixed-world walker.
    root_x = coords["root"][:, 0]
    valid_roots = np.flatnonzero(valid["root"])
    root_span = float(np.ptp(root_x[valid_roots])) / bh if len(valid_roots) > 1 else 0.0
    leg_swings = []
    for i in range(n):
        if l_val[i] and r_val[i]:
            leg_swings.append(abs(float(l_pos[i, 0] - r_pos[i, 0])) / bh)
    max_stride_spread = max(leg_swings) if leg_swings else 0.0
    treadmill_mode = root_span < 0.55 and max_stride_spread > 0.28

    def _eval_side(pos: np.ndarray, fy: np.ndarray, fval: np.ndarray, other_y: np.ndarray, other_val: np.ndarray) -> np.ndarray:
        contact = np.zeros(n, dtype=bool)
        height_above = (ground_line - fy) / bh
        for i in range(n):
            if not (frame_valid[i] and fval[i]):
                continue
            h_ab = float(height_above[i])
            if h_ab > 0.052:
                continue
            # Finite-difference 2D world speed & vertical speed (in bodyHeights / sec).
            i0 = i - 1 if i > 0 and fval[i - 1] else i
            i1 = i + 1 if i + 1 < n and fval[i + 1] else i
            span_dt = max(dt, (i1 - i0) * dt)
            if i1 > i0:
                vx = float(pos[i1, 0] - pos[i0, 0]) / (bh * span_dt)
                vy = float(fy[i1] - fy[i0]) / (bh * span_dt)
                speed_2d = math.hypot(vx, vy)
            else:
                vx, vy, speed_2d = 0.0, 0.0, 0.0
            if abs(vy) > 0.45:
                continue
            if speed_2d <= 0.30:
                contact[i] = True
            elif treadmill_mode and h_ab <= 0.045:
                # Scrolling-camera gait: planted foot is at the lower vertical envelope of the stride.
                lower_than_other = (not other_val[i]) or (fy[i] >= other_y[i] - 0.02 * bh)
                prev_h = float(height_above[i - 1]) if i > 0 and fval[i - 1] else h_ab
                next_h = float(height_above[i + 1]) if i + 1 < n and fval[i + 1] else h_ab
                local_trough = h_ab <= max(prev_h, next_h) + 0.012
                if lower_than_other and local_trough:
                    contact[i] = True
        return contact

    left_contact = _eval_side(l_pos, l_y, l_val, r_y, r_val)
    right_contact = _eval_side(r_pos, r_y, r_val, l_y, l_val)

    def _intervals(mask: np.ndarray) -> list[list[float | int]]:
        return [
            [int(a), int(b), _round_float(a / fps, 4), _round_float(b / fps, 4)]
            for a, b in _contiguous_runs(mask)
        ]

    airborne_mask = frame_valid & (~left_contact) & (~right_contact)
    return (
        left_contact,
        right_contact,
        {"leftFoot": _intervals(left_contact), "rightFoot": _intervals(right_contact)},
        _intervals(airborne_mask),
    )


def _parabola_vertex(profile: np.ndarray, lag: int) -> tuple[float, float]:
    """Sub-frame parabola vertex refinement from agent-sprite-forge gait_loop.py."""
    a, b, c = float(profile[lag - 1]), float(profile[lag]), float(profile[lag + 1])
    den = a - 2.0 * b + c
    if not math.isfinite(den) or den <= 1e-12:
        return float(lag), b
    d = 0.5 * (a - c) / den
    return float(lag + d), float(b - 0.25 * (a - c) * d)


def _estimate_gait_cycle(
    coords: dict[str, np.ndarray],
    valid: dict[str, np.ndarray],
    frame_valid: np.ndarray,
    fps: float,
    body_height_px: float,
) -> dict[str, Any]:
    """Harmonic lag-profile cycle period estimator with left/right mirror half-period guard."""
    n = len(frame_valid)
    min_lag = max(3, int(math.floor(0.25 * fps)))
    max_lag = min(n - 3, int(math.ceil(2.2 * fps)))
    if n < 8 or max_lag <= min_lag + 1 or int(frame_valid.sum()) < 8:
        return {
            "periodic": False,
            "periodSeconds": None,
            "periodFrames": None,
            "periodicity": 0.0,
            "verdict": "insufficient-frames",
        }

    bh = max(body_height_px, 8.0)
    feat_joints = [j for j in CORE_JOINTS if j != "root"]
    mirror_map = dict(MIRROR_JOINTS)
    mirror_map.update({b: a for a, b in MIRROR_JOINTS})
    mirror_order = [feat_joints.index(mirror_map.get(j, j)) for j in feat_joints]

    feats = np.zeros((n, len(feat_joints), 2), dtype=np.float64)
    fmask = np.zeros((n, len(feat_joints)), dtype=bool)
    for k, j in enumerate(feat_joints):
        ok = frame_valid & valid["root"] & valid[j]
        fmask[ok, k] = True
        feats[ok, k] = (coords[j][ok] - coords["root"][ok]) / bh

    def _pair_dist(i: int, j: int, mirrored: bool = False) -> float:
        m = fmask[i] & (fmask[j, mirror_order] if mirrored else fmask[j])
        if int(m.sum()) < 6:
            return math.nan
        rhs = feats[j, mirror_order] if mirrored else feats[j]
        return float(np.linalg.norm(feats[i, m] - rhs[m], axis=1).mean())

    max_eval = min(n - 2, max_lag * 2 + 3)
    profile = np.full(max_eval + 2, np.nan, dtype=np.float64)
    for lag in range(1, max_eval + 1):
        vals = [_pair_dist(i, i + lag, False) for i in range(n - lag)]
        finite = [v for v in vals if math.isfinite(v)]
        if len(finite) >= 4:
            profile[lag] = float(np.mean(finite))

    step1 = float(profile[1]) if np.isfinite(profile[1]) else 0.0
    # Require non-trivial motion amplitude so a frozen statue is not called periodic.
    finite_window = profile[min_lag : max_lag + 1]
    finite_window = finite_window[np.isfinite(finite_window)]
    if len(finite_window) < 3 or float(np.max(finite_window)) < 0.015:
        return {
            "periodic": False,
            "periodSeconds": None,
            "periodFrames": None,
            "periodicity": 0.0,
            "verdict": "aperiodic",
        }

    mins = [
        lag
        for lag in range(max(2, min_lag), min(max_lag, len(profile) - 2) + 1)
        if np.isfinite(profile[lag - 1])
        and np.isfinite(profile[lag])
        and np.isfinite(profile[lag + 1])
        and profile[lag] <= profile[lag - 1]
        and profile[lag] <= profile[lag + 1]
    ]
    if not mins:
        return {
            "periodic": False,
            "periodSeconds": None,
            "periodFrames": None,
            "periodicity": 0.0,
            "verdict": "aperiodic",
        }

    deepest = min(float(profile[lag]) for lag in mins)
    tol = max(1e-5, 0.05 * step1)
    l1 = min(lag for lag in mins if profile[lag] <= deepest * 1.15 + tol)
    prof_mean = float(np.mean(finite_window))
    periodicity = max(0.0, 1.0 - float(profile[l1]) / max(prof_mean, 1e-6))
    if periodicity < 0.15:
        return {
            "periodic": False,
            "periodSeconds": None,
            "periodFrames": None,
            "periodicity": _round_float(periodicity, 4),
            "verdict": "aperiodic",
        }

    t1, _ = _parabola_vertex(profile, l1)
    ks = [1.0]
    lags = [t1]
    for mult in (2, 3):
        lo_k = max(2, int(math.floor(mult * t1 - 2)))
        hi_k = min(len(profile) - 2, int(math.ceil(mult * t1 + 2)))
        cand_k = [
            lag
            for lag in range(lo_k, hi_k + 1)
            if np.isfinite(profile[lag - 1])
            and np.isfinite(profile[lag])
            and np.isfinite(profile[lag + 1])
            and profile[lag] <= profile[lag - 1]
            and profile[lag] <= profile[lag + 1]
        ]
        if cand_k:
            lk = min(cand_k, key=lambda lag: profile[lag])
            if profile[lk] <= profile[l1] * 1.25:
                ks.append(float(mult))
                lags.append(_parabola_vertex(profile, lk)[0])
    ks_arr = np.array(ks)
    lags_arr = np.array(lags)
    period_frames = float((ks_arr * lags_arr).sum() / (ks_arr * ks_arr).sum())

    # Half-period left/right mirror guard (inspired by gait_loop.py paired_half_test):
    # If T is actually a single step (half-stride) where left/right swapped joints match better at T, double to 2T!
    lag_int = max(2, int(round(period_frames)))
    if 2 * lag_int < n - 1:
        same_t = [v for v in (_pair_dist(i, i + lag_int, False) for i in range(n - lag_int)) if math.isfinite(v)]
        mirr_t = [v for v in (_pair_dist(i, i + lag_int, True) for i in range(n - lag_int)) if math.isfinite(v)]
        if same_t and mirr_t and np.median(mirr_t) < 0.82 * np.median(same_t):
            period_frames *= 2.0

    half_lag = max(1, int(round(0.5 * period_frames)))
    mirr_half = [v for v in (_pair_dist(i, i + half_lag, True) for i in range(n - half_lag)) if math.isfinite(v)]
    same_half = [v for v in (_pair_dist(i, i + half_lag, False) for i in range(n - half_lag)) if math.isfinite(v)]
    alternating = bool(mirr_half and same_half and np.median(mirr_half) < 0.92 * np.median(same_half))

    return {
        "periodic": True,
        "periodSeconds": _round_float(period_frames / fps, 4),
        "periodFrames": _round_float(period_frames, 4),
        "periodicity": _round_float(periodicity, 4),
        "verdict": "full-stride" if alternating else "ambient-loop",
    }


def process_raw_poses(
    raw_frames_2d: Sequence[dict[str, Sequence[float] | None]],
    fps: float,
    width: int,
    height: int,
    *,
    raw_frames_3d: Sequence[dict[str, Sequence[float] | None]] | None = None,
    spec: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Deterministically filter, interpolate (<=3 frames), analyze kinematics/gait, and emit playx/pose/1."""
    cfg = spec or {}
    _require(isinstance(fps, (int, float)) and math.isfinite(fps) and 0 < fps <= 240, "Invalid fps")
    _require(isinstance(width, int) and width >= 8 and isinstance(height, int) and height >= 8, "Invalid frame dimensions")
    n = len(raw_frames_2d)
    _require(1 <= n <= 1200, "Expected 1..1200 pose frames")
    if raw_frames_3d is not None:
        _require(len(raw_frames_3d) == n, "raw_frames_3d length must match raw_frames_2d")

    min_conf = float(cfg.get("minConfidence", 0.30))
    _require(0.0 < min_conf <= 1.0, "minConfidence must lie in (0, 1]")
    max_gap = int(cfg.get("maxGap", 3))
    _require(0 <= max_gap <= 6, "maxGap must be 0..6")
    smooth_mode = str(cfg.get("smooth", "one_euro"))
    _require(smooth_mode in ("one_euro", "savgol", "none"), f"Unknown smooth mode: {smooth_mode}")
    loop = bool(cfg.get("loop", False))

    # Determine active joint set: always include CORE_JOINTS + any OPTIONAL_JOINTS observed above threshold.
    observed_optional: list[str] = []
    for j in OPTIONAL_JOINTS:
        for frame in raw_frames_2d:
            val = frame.get(j)
            if val is not None and len(val) >= 3 and float(val[2]) >= min_conf:
                observed_optional.append(j)
                break
    active_joints = list(CORE_JOINTS) + observed_optional
    active_set = set(active_joints)
    active_bones = [[p, c] for p, c in ALL_BONES if p in active_set and c in active_set]

    coords: dict[str, np.ndarray] = {j: np.zeros((n, 2), dtype=np.float64) for j in active_joints}
    confs: dict[str, np.ndarray] = {j: np.zeros(n, dtype=np.float64) for j in active_joints}
    valid: dict[str, np.ndarray] = {j: np.zeros(n, dtype=bool) for j in active_joints}

    for i, frame in enumerate(raw_frames_2d):
        for j in active_joints:
            item = frame.get(j)
            if item is not None and len(item) >= 3:
                x, y, c = float(item[0]), float(item[1]), float(item[2])
                if math.isfinite(x) and math.isfinite(y) and math.isfinite(c) and c >= min_conf:
                    coords[j][i] = [x, y]
                    confs[j][i] = min(1.0, c)
                    valid[j][i] = True

    # Initial calibration + single-frame wild-outlier rejection (> 3.8x median bone length).
    proportions, bone_px, body_height_px, _ = _calibrate_proportions(coords, valid, active_joints, height)
    for p, c in active_bones:
        med_len = bone_px.get((p, c), 0.0)
        if med_len > 2.0:
            both = valid[p] & valid[c]
            dists = np.linalg.norm(coords[c] - coords[p], axis=1)
            wild = both & (dists > max(3.8 * med_len, 0.75 * body_height_px)) & (confs[c] < 0.75)
            valid[c][wild] = False
            confs[c][wild] = 0.0

    # Re-calibrate proportions after outlier gating.
    proportions, bone_px, body_height_px, _ = _calibrate_proportions(coords, valid, active_joints, height)

    # Short-gap (<= max_gap frames) bone-length-preserving interpolation in topological tree order!
    if max_gap > 0 and n >= 3:
        for j in active_joints:
            parent = PARENT_OF.get(j)
            v = valid[j]
            missing_runs = _contiguous_runs(~v)
            for a, b in missing_runs:
                gap_len = b - a
                if 1 <= gap_len <= max_gap and a > 0 and b < n and v[a - 1] and v[b]:
                    i0, i1 = a - 1, b
                    c_fill = round(0.5 * min(float(confs[j][i0]), float(confs[j][i1])), 4)
                    c_fill = max(min_conf, c_fill)
                    use_polar = (
                        parent is not None
                        and parent in active_set
                        and valid[parent][i0]
                        and valid[parent][i1]
                        and bool(np.all(valid[parent][a:b]))
                    )
                    if use_polar:
                        assert parent is not None
                        v0 = coords[j][i0] - coords[parent][i0]
                        v1 = coords[j][i1] - coords[parent][i1]
                        r0, r1 = float(np.linalg.norm(v0)), float(np.linalg.norm(v1))
                        th0 = math.atan2(float(v0[1]), float(v0[0]))
                        th1 = math.atan2(float(v1[1]), float(v1[0]))
                    else:
                        r0 = r1 = th0 = th1 = 0.0
                    for k in range(a, b):
                        u = (k - i0) / (i1 - i0)
                        if use_polar and r0 > 1e-4 and r1 > 1e-4:
                            assert parent is not None
                            r = (1.0 - u) * r0 + u * r1
                            th = _lerp_angle(th0, th1, u)
                            coords[j][k] = coords[parent][k] + np.array([r * math.cos(th), r * math.sin(th)])
                        else:
                            coords[j][k] = (1.0 - u) * coords[j][i0] + u * coords[j][i1]
                        confs[j][k] = c_fill
                        valid[j][k] = True

    # Temporal smoothing per contiguous valid segment (never smoothing across lost spans!).
    if smooth_mode != "none":
        for j in active_joints:
            for a, b in _contiguous_runs(valid[j]):
                if b - a < 3:
                    continue
                for axis in (0, 1):
                    seg = coords[j][a:b, axis]
                    if smooth_mode == "one_euro":
                        coords[j][a:b, axis] = _one_euro_1d(seg, confs[j][a:b], fps, body_height_px)
                    elif smooth_mode == "savgol":
                        coords[j][a:b, axis] = _savgol_1d(seg)

    # Optional 3D metric world landmarks filtering.
    coords3d: dict[str, np.ndarray] | None = None
    confs3d: dict[str, np.ndarray] | None = None
    valid3d: dict[str, np.ndarray] | None = None
    if raw_frames_3d is not None and any(bool(f) for f in raw_frames_3d):
        coords3d = {j: np.zeros((n, 3), dtype=np.float64) for j in active_joints}
        confs3d = {j: np.zeros(n, dtype=np.float64) for j in active_joints}
        valid3d = {j: np.zeros(n, dtype=bool) for j in active_joints}
        for i, f3 in enumerate(raw_frames_3d):
            for j in active_joints:
                item = f3.get(j)
                if item is not None and len(item) >= 4 and float(item[3]) >= min_conf:
                    wx, wy, wz, wc = (float(v) for v in item[:4])
                    if all(math.isfinite(v) for v in (wx, wy, wz, wc)):
                        coords3d[j][i] = [wx, wy, wz]
                        confs3d[j][i] = min(1.0, wc)
                        valid3d[j][i] = True
        if smooth_mode == "one_euro":
            for j in active_joints:
                for a, b in _contiguous_runs(valid3d[j]):
                    if b - a >= 3:
                        for axis in range(3):
                            coords3d[j][a:b, axis] = _one_euro_1d(
                                coords3d[j][a:b, axis], confs3d[j][a:b], fps, 1.0
                            )

    # Frame validity requires root + neck + at least 6 core joints.
    core_count = np.sum(np.stack([valid[j] for j in CORE_JOINTS], axis=1), axis=1)
    frame_valid = valid["root"] & valid["neck"] & (core_count >= 6)

    # Foot-plant contacts & gait cycle analysis.
    left_c, right_c, contact_intervals, airborne_spans = _detect_contacts_and_airborne(
        coords, valid, frame_valid, active_joints, fps, body_height_px
    )
    cycle_info = _estimate_gait_cycle(coords, valid, frame_valid, fps, body_height_px)

    # Root velocity in normalized [du/dt, dv/dt] units/sec.
    dt = 1.0 / fps
    root_norm = coords["root"] / np.array([float(width), float(height)], dtype=np.float64)
    root_vel = np.zeros((n, 2), dtype=np.float64)
    for i in range(n):
        if not valid["root"][i]:
            continue
        i0 = i - 1 if i > 0 and valid["root"][i - 1] else i
        i1 = i + 1 if i + 1 < n and valid["root"][i + 1] else i
        if i1 > i0:
            root_vel[i] = (root_norm[i1] - root_norm[i0]) / ((i1 - i0) * dt)

    # Build serialized frames list.
    frames_out: list[dict[str, Any]] = []
    bh = max(body_height_px, 8.0)
    for i in range(n):
        j2d: dict[str, list[float] | None] = {}
        for j in active_joints:
            if valid[j][i]:
                j2d[j] = [
                    _round_float(coords[j][i, 0] / width, 5),
                    _round_float(coords[j][i, 1] / height, 5),
                    _round_float(confs[j][i], 4),
                ]
            else:
                j2d[j] = None

        # Kinematics: torsoLean, headTilt, continuous facing [-1, 1], rootVelocity.
        if valid["root"][i] and valid["neck"][i]:
            dx_t = float(coords["neck"][i, 0] - coords["root"][i, 0])
            dy_t = float(coords["neck"][i, 1] - coords["root"][i, 1])
            torso_lean = math.atan2(dx_t, -dy_t) if math.hypot(dx_t, dy_t) > 1e-4 else 0.0
        else:
            torso_lean = 0.0

        if valid["neck"][i] and valid["head"][i]:
            dx_h = float(coords["head"][i, 0] - coords["neck"][i, 0])
            dy_h = float(coords["head"][i, 1] - coords["neck"][i, 1])
            head_abs = math.atan2(dx_h, -dy_h) if math.hypot(dx_h, dy_h) > 1e-4 else torso_lean
            head_tilt = _wrap_angle(head_abs - torso_lean)
        else:
            head_tilt = 0.0

        # Continuous facing in [-1, 1] from head-ear offset, toe-heel direction, and shoulder turn.
        fwd_signals: list[tuple[float, float]] = []
        if "leftEar" in active_set and "rightEar" in active_set and valid["head"][i]:
            ears = [coords[e][i, 0] for e in ("leftEar", "rightEar") if valid[e][i]]
            if ears:
                ear_mid_x = float(np.mean(ears))
                fwd_signals.append(((float(coords["head"][i, 0]) - ear_mid_x) / (0.10 * bh), 1.4))
        if "leftToe" in active_set or "rightToe" in active_set:
            toe_Offsets = []
            for side in ("left", "right"):
                toe_n, heel_n, ank_n = f"{side}Toe", f"{side}Heel", f"{side}Ankle"
                if toe_n in active_set and valid[toe_n][i]:
                    base_x = (
                        float(coords[heel_n][i, 0])
                        if heel_n in active_set and valid[heel_n][i]
                        else (float(coords[ank_n][i, 0]) if valid[ank_n][i] else None)
                    )
                    if base_x is not None:
                        toe_Offsets.append((float(coords[toe_n][i, 0]) - base_x) / (0.09 * bh))
            if toe_Offsets:
                fwd_signals.append((float(np.mean(toe_Offsets)), 1.2))
        if valid["head"][i] and valid["neck"][i]:
            fwd_signals.append(((float(coords["head"][i, 0] - coords["neck"][i, 0])) / (0.12 * bh), 0.5))
        if abs(float(root_vel[i, 0])) > 0.05:
            fwd_signals.append((float(root_vel[i, 0]) * 1.5, 0.4))

        if fwd_signals:
            w_sum = sum(wt for _, wt in fwd_signals)
            raw_dir = sum(val * wt for val, wt in fwd_signals) / max(w_sum, 1e-6)
            facing = math.tanh(0.95 * raw_dir)
        else:
            facing = 0.0

        # Modulate toward 0 when shoulders are wide and symmetric (frontal stance).
        if valid["leftShoulder"][i] and valid["rightShoulder"][i] and valid["root"][i] and valid["neck"][i]:
            t_len = max(4.0, float(np.linalg.norm(coords["neck"][i] - coords["root"][i])))
            sh_w = abs(float(coords["leftShoulder"][i, 0] - coords["rightShoulder"][i, 0])) / (0.72 * t_len)
            frontal = max(0.0, min(1.0, (sh_w - 0.55) / 0.45))
            if abs(facing) < 0.45:
                facing *= 1.0 - 0.65 * frontal

        entry: dict[str, Any] = {
            "t": _round_float(i / fps, 5),
            "valid": bool(frame_valid[i]),
            "joints2d": j2d,
            "kinematics": {
                "facing": _round_float(max(-1.0, min(1.0, facing)), 4),
                "torsoLean": _round_float(torso_lean, 4),
                "headTilt": _round_float(head_tilt, 4),
                "rootVelocity": [_round_float(root_vel[i, 0], 4), _round_float(root_vel[i, 1], 4)],
            },
            "contacts": {
                "leftFoot": bool(left_c[i]),
                "rightFoot": bool(right_c[i]),
            },
        }
        if coords3d is not None and confs3d is not None and valid3d is not None:
            if any(bool(valid3d[j][i]) for j in CORE_JOINTS):
                w3d: dict[str, list[float] | None] = {}
                for j in active_joints:
                    if valid3d[j][i]:
                        w3d[j] = [
                            _round_float(coords3d[j][i, 0], 5),
                            _round_float(coords3d[j][i, 1], 5),
                            _round_float(coords3d[j][i, 2], 5),
                            _round_float(confs3d[j][i], 4),
                        ]
                    else:
                        w3d[j] = None
                entry["world3d"] = w3d
        frames_out.append(entry)

    missing_frame_spans = [[int(a), int(b)] for a, b in _contiguous_runs(~frame_valid)]
    missing_by_joint = {
        j: [[int(a), int(b)] for a, b in _contiguous_runs(~valid[j])]
        for j in active_joints
        if not bool(np.all(valid[j]))
    }
    valid_count = int(frame_valid.sum())
    per_joint_cov = {j: _round_float(float(valid[j].mean()), 4) for j in active_joints}

    result: dict[str, Any] = {
        "format": POSE_FORMAT,
        "fps": fps if isinstance(fps, int) else _round_float(fps, 4),
        "loop": loop,
        "width": int(width),
        "height": int(height),
        "joints": active_joints,
        "bones": active_bones,
        "proportions": proportions,
        "frames": frames_out,
        "gait": {
            **cycle_info,
            "contactIntervals": contact_intervals,
            "airborneSpans": airborne_spans,
            "missingSpans": {
                "frames": missing_frame_spans,
                "byJoint": missing_by_joint,
            },
            "coverage": {
                "validFrames": valid_count,
                "totalFrames": n,
                "frameCoverage": _round_float(valid_count / n, 4),
                "perJoint": per_joint_cov,
            },
        },
    }
    return validate_pose_data(result)


def validate_pose_data(data: dict[str, Any]) -> dict[str, Any]:
    """Validate all structural and numerical invariants of a playx/pose/1 document."""
    _require(isinstance(data, dict) and data.get("format") == POSE_FORMAT, "Expected format playx/pose/1")
    fps = data.get("fps")
    _require(isinstance(fps, (int, float)) and not isinstance(fps, bool) and math.isfinite(fps) and fps > 0, "Invalid fps")
    for dim in ("width", "height"):
        v = data.get(dim)
        _require(isinstance(v, int) and not isinstance(v, bool) and v >= 1, f"Invalid {dim}")
    joints = data.get("joints")
    _require(
        isinstance(joints, list)
        and all(isinstance(j, str) for j in joints)
        and len(set(joints)) == len(joints)
        and all(j in joints for j in CORE_JOINTS),
        "Missing canonical core joints",
    )
    joint_set = set(joints)
    bones = data.get("bones")
    _require(
        isinstance(bones, list)
        and len(bones) >= len(CORE_BONES)
        and all(
            isinstance(b, list) and len(b) == 2 and b[0] in joint_set and b[1] in joint_set and b[0] != b[1]
            for b in bones
        ),
        "Invalid bones graph",
    )
    props = data.get("proportions")
    _require(
        isinstance(props, dict)
        and all(
            k in props and isinstance(props[k], (int, float)) and math.isfinite(props[k]) and props[k] > 0
            for k in ("torso", "neck", "upperArm", "forearm", "thigh", "shin", "shoulderSpan", "hipSpan")
        ),
        "Invalid proportions",
    )
    frames = data.get("frames")
    _require(isinstance(frames, list) and len(frames) >= 1, "Expected non-empty frames")
    prev_t = -1.0
    for frame in frames:
        _require(isinstance(frame, dict), "Frame must be an object")
        t = frame.get("t")
        _require(isinstance(t, (int, float)) and math.isfinite(t) and t > prev_t, "Non-monotonic frame timestamp")
        prev_t = float(t)
        j2d = frame.get("joints2d")
        _require(isinstance(j2d, dict), "Missing joints2d")
        for j in joints:
            val = j2d.get(j)
            if val is not None:
                _require(
                    isinstance(val, list)
                    and len(val) == 3
                    and all(isinstance(x, (int, float)) and math.isfinite(x) for x in val)
                    and 0.0 <= val[2] <= 1.0,
                    f"Invalid joint entry for {j}",
                )
        kin = frame.get("kinematics")
        _require(
            isinstance(kin, dict)
            and all(isinstance(kin.get(k), (int, float)) and math.isfinite(kin[k]) for k in ("facing", "torsoLean", "headTilt"))
            and -1.0 <= kin["facing"] <= 1.0
            and isinstance(kin.get("rootVelocity"), list)
            and len(kin["rootVelocity"]) == 2
            and all(isinstance(x, (int, float)) and math.isfinite(x) for x in kin["rootVelocity"]),
            "Invalid kinematics",
        )
        contacts = frame.get("contacts")
        _require(
            isinstance(contacts, dict)
            and isinstance(contacts.get("leftFoot"), bool)
            and isinstance(contacts.get("rightFoot"), bool),
            "Invalid contacts",
        )
    gait = data.get("gait")
    _require(
        isinstance(gait, dict)
        and isinstance(gait.get("periodic"), bool)
        and isinstance(gait.get("missingSpans"), dict)
        and isinstance(gait.get("coverage"), dict),
        "Invalid gait summary",
    )
    return data


# ---------------------------------------------------------------------------
# High-Level Capture Entrypoints & Diagnostic Overlay Sheet
# ---------------------------------------------------------------------------


def capture_frames(frames: np.ndarray, fps: float, spec: dict[str, Any] | None = None) -> dict[str, Any]:
    """Run local pose estimation backend(s) on an (N, H, W, 3|4) uint8 frame array and return playx/pose/1."""
    cfg = spec or {}
    _require(
        isinstance(frames, np.ndarray)
        and frames.dtype == np.uint8
        and frames.ndim == 4
        and frames.shape[-1] in (3, 4)
        and frames.shape[0] >= 1,
        "Expected uint8 (N, H, W, 3|4) frames array",
    )
    n, h, w = frames.shape[:3]
    backend = str(cfg.get("backend", "auto")).lower()
    _require(backend in ("auto", "fusion", "rtmpose", "mediapipe"), f"Unknown backend: {backend}")

    defaults = _default_model_paths()
    rtm_path = Path(cfg["poseModel"]) if cfg.get("poseModel") else defaults["rtmpose"]
    det_path = Path(cfg["detectorModel"]) if cfg.get("detectorModel") else defaults["detector"]
    mp_path = Path(cfg["mediapipeModel"]) if cfg.get("mediapipeModel") else defaults["mediapipe"]
    mp_py = _find_mediapipe_python()

    has_ort = _has_onnxruntime()
    has_rtm = has_ort and rtm_path is not None and rtm_path.is_file()
    has_det = has_ort and det_path is not None and det_path.is_file()
    has_mp = mp_path is not None and mp_path.is_file() and mp_py is not None

    hint_box = cfg.get("roi")
    target_point = cfg.get("targetPoint")

    raw_2d: list[dict[str, tuple[float, float, float]]] = []
    raw_3d: list[dict[str, tuple[float, float, float, float]]] | None = None
    used_backend = backend

    if backend == "rtmpose" or (backend in ("auto", "fusion") and has_rtm and not has_mp):
        _require(has_rtm and rtm_path is not None, "RTMPose ONNX model or onnxruntime not available")
        assert rtm_path is not None
        rtm = RTMPoseBackend(rtm_path, det_path if has_det else None)
        raw_2d, _ = rtm.infer_video(frames, hint_box=hint_box, target_point=target_point)
        used_backend = "rtmpose"
    elif backend == "mediapipe" or (backend in ("auto", "fusion") and has_mp and not has_rtm):
        _require(has_mp and mp_path is not None, "MediaPipe model or python runtime not found")
        assert mp_path is not None
        detector = YOLOXPersonDetector(det_path) if has_det else None
        rois = (
            [c[0] for c in track_person_rois(frames, detector, hint_box=hint_box, target_point=target_point)]
            if detector is not None
            else None
        )
        raw_2d, raw_3d = run_mediapipe_backend(
            frames, fps, mp_path, rois=rois, min_conf=float(cfg.get("minConfidence", 0.24))
        )
        used_backend = "mediapipe"
    else:
        _require(has_rtm or has_mp, "No local pose models found in .cache/pose-models/")
        assert rtm_path is not None and mp_path is not None
        rtm = RTMPoseBackend(rtm_path, det_path if has_det else None)
        rtm_2d, chosen_boxes = rtm.infer_video(frames, hint_box=hint_box, target_point=target_point)
        mp_2d, mp_3d = run_mediapipe_backend(
            frames, fps, mp_path, rois=chosen_boxes, min_conf=min(0.24, float(cfg.get("minConfidence", 0.30)))
        )
        raw_2d = fuse_raw_poses(rtm_2d, mp_2d, w, h)
        raw_3d = mp_3d
        used_backend = "fusion(rtmpose+mediapipe)"

    pose_doc = process_raw_poses(raw_2d, fps, w, h, raw_frames_3d=raw_3d, spec=cfg)
    pose_doc["backend"] = used_backend
    return pose_doc


def capture_video(source: str | Path, spec: dict[str, Any] | None = None) -> tuple[dict[str, Any], np.ndarray]:
    """Decode a local video/sheet with motion.decode and run capture_frames. Returns (pose_doc, frames)."""
    cfg = dict(spec or {})
    here = Path(__file__).resolve().parent
    if str(here) not in sys.path:
        sys.path.insert(0, str(here))
    import motion

    decode_keys = {"crop", "start", "count", "fps", "cells"}
    decode_spec = {k: cfg[k] for k in decode_keys if k in cfg}
    frames, fps = motion.decode(Path(source), decode_spec)
    return capture_frames(frames, fps, cfg), frames


def render_overlay_sheet(
    frames: np.ndarray,
    pose_data: dict[str, Any],
    *,
    columns: int = 6,
    tile_max: int = 240,
    max_tiles: int = 40,
) -> np.ndarray:
    """Render an RGB contact sheet overlaying captured bones, joints, facing, and foot contacts."""
    n, h, w = frames.shape[:3]
    pose_frames = pose_data["frames"]
    _require(len(pose_frames) == n, "Frames count must match pose_data.frames")

    if n > max_tiles:
        indices = [int(round(k * (n - 1) / (max_tiles - 1))) for k in range(max_tiles)]
    else:
        indices = list(range(n))

    scale = min(1.0, float(tile_max) / float(max(w, h)))
    tw, th = max(32, int(round(w * scale))), max(32, int(round(h * scale)))
    cols = max(1, min(columns, len(indices)))
    rows = math.ceil(len(indices) / cols)
    pad = 6
    header_h = 22
    cell_h = th + header_h
    sheet = np.full((rows * (cell_h + pad) + pad, cols * (tw + pad) + pad, 3), 20, dtype=np.uint8)

    for slot, idx in enumerate(indices):
        r, c = divmod(slot, cols)
        ox = pad + c * (tw + pad)
        oy = pad + r * (cell_h + pad)

        src = frames[idx]
        if src.shape[-1] == 4:
            alpha = src[:, :, 3:4].astype(np.float32) / 255.0
            rgb = (src[:, :, :3].astype(np.float32) * alpha + 38.0 * (1.0 - alpha)).astype(np.uint8)
        else:
            rgb = src[:, :, :3].copy()
        tile = cv.resize(rgb, (tw, th), interpolation=cv.INTER_AREA if scale < 1.0 else cv.INTER_LINEAR)

        pf = pose_frames[idx]
        j2d = pf["joints2d"]
        contacts = pf["contacts"]

        def _px(name: str) -> tuple[int, int] | None:
            val = j2d.get(name)
            if val is None:
                return None
            return (int(round(val[0] * (tw - 1))), int(round(val[1] * (th - 1))))

        for p_name, c_name in pose_data["bones"]:
            pa, pb = _px(p_name), _px(c_name)
            if pa is None or pb is None:
                continue
            if p_name.startswith("left") or c_name.startswith("left"):
                color = (82, 225, 255)   # cyan for left limbs
            elif p_name.startswith("right") or c_name.startswith("right"):
                color = (255, 148, 72)   # amber-orange for right limbs
            else:
                color = (250, 240, 140)  # warm yellow for spine/head
            cv.line(tile, pa, pb, (18, 22, 28), 3, cv.LINE_AA)
            cv.line(tile, pa, pb, color, 2, cv.LINE_AA)

        for j_name in pose_data["joints"]:
            pt = _px(j_name)
            if pt is None:
                continue
            rad = 3 if j_name in CORE_JOINTS else 2
            cv.circle(tile, pt, rad + 1, (15, 18, 24), -1, cv.LINE_AA)
            cv.circle(tile, pt, rad, (255, 255, 255), -1, cv.LINE_AA)

        # Highlight planted foot contacts with green ground rings.
        for side, joint_n in (("leftFoot", "leftAnkle"), ("rightFoot", "rightAnkle")):
            if contacts.get(side):
                pt = _px(joint_n)
                if pt is not None:
                    cv.circle(tile, pt, 6, (64, 245, 128), 2, cv.LINE_AA)

        sheet[oy + header_h : oy + cell_h, ox : ox + tw] = tile
        valid_j = sum(1 for v in j2d.values() if v is not None)
        tag = f"#{idx:02d} {pf['t']:.2f}s {valid_j}j"
        if contacts["leftFoot"] or contacts["rightFoot"]:
            tag += " " + ("L" if contacts["leftFoot"] else "-") + ("R" if contacts["rightFoot"] else "-")
        else:
            tag += " AIR"
        tag_color = (130, 245, 165) if pf.get("valid", True) else (255, 110, 110)
        cv.putText(sheet, tag, (ox + 3, oy + 15), cv.FONT_HERSHEY_SIMPLEX, 0.37, tag_color, 1, cv.LINE_AA)

    return sheet


def run(job: Path, target: Path) -> dict[str, Any]:
    """Execute a JSON pose capture job into a new atomic target directory."""
    spec = json.loads(job.read_text())
    _require(isinstance(spec, dict) and "source" in spec, "Expected a JSON pose job with 'source'")
    allowed = {
        "source",
        "fps",
        "start",
        "count",
        "crop",
        "cells",
        "roi",
        "targetPoint",
        "backend",
        "minConfidence",
        "maxGap",
        "smooth",
        "loop",
        "poseModel",
        "detectorModel",
        "mediapipeModel",
        "overlay",
    }
    unknown = set(spec) - allowed
    _require(not unknown, f"Unknown pose job field: {unknown}")
    _require(not target.exists(), "Choose a new output folder")

    source = (job.parent / spec["source"]).resolve()
    pose_doc, frames = capture_video(source, spec)

    digest = hashlib.sha256()
    with source.open("rb") as src_file:
        for chunk in iter(lambda: src_file.read(1024 * 1024), b""):
            digest.update(chunk)

    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent, prefix=".pose-") as temp:
        folder = Path(temp)
        (folder / "pose.json").write_text(json.dumps(pose_doc, indent=2) + "\n")
        if spec.get("overlay", True):
            sheet = render_overlay_sheet(frames, pose_doc)
            ok, encoded = cv.imencode(".png", cv.cvtColor(sheet, cv.COLOR_RGB2BGR))
            _require(ok, "Overlay PNG encoding failed")
            (folder / "overlay.png").write_bytes(encoded.tobytes())
        report = {
            "sourceSha256": digest.hexdigest(),
            "backend": pose_doc.get("backend", "auto"),
            "decoded": len(frames),
            "fps": pose_doc["fps"],
            "width": pose_doc["width"],
            "height": pose_doc["height"],
            "joints": len(pose_doc["joints"]),
            "hasWorld3d": any("world3d" in f for f in pose_doc["frames"]),
            "coverage": pose_doc["gait"]["coverage"],
            "periodic": pose_doc["gait"]["periodic"],
            "periodSeconds": pose_doc["gait"]["periodSeconds"],
            "missingFrameSpans": pose_doc["gait"]["missingSpans"]["frames"],
        }
        (folder / "report.json").write_text(json.dumps(report, indent=2) + "\n")
        _require(not target.exists(), "Choose a new output folder")
        folder.rename(target)
    return report


def _mediapipe_worker_cli(in_npz: Path, out_npz: Path) -> None:
    with np.load(in_npz, allow_pickle=False) as data:
        frames = data["frames"]
        fps = float(data["fps"])
        min_conf = float(data["min_conf"])
        model_path = Path(str(data["model_path"]))
        rois = data["rois"] if "rois" in data else None
    lm2d, lm3d = _run_mediapipe_inprocess(frames, fps, model_path, rois, min_conf)
    np.savez(out_npz, lm2d=lm2d, lm3d=lm3d)


def _main(argv: Sequence[str]) -> None:
    if len(argv) == 3 and argv[0] == "--mediapipe-worker":
        _mediapipe_worker_cli(Path(argv[1]), Path(argv[2]))
        return
    if len(argv) == 2 and not argv[0].startswith("-"):
        out = Path(argv[1]).resolve()
        run(Path(argv[0]).resolve(), out)
        print(out)
        return
    parser = argparse.ArgumentParser(description="Capture playx/pose/1 full-body skeleton from local video")
    parser.add_argument("--source", required=True, type=Path, help="Local video file")
    parser.add_argument("--out", required=True, type=Path, help="New output directory")
    parser.add_argument("--fps", type=int, default=12)
    parser.add_argument("--start", type=float, default=0.0)
    parser.add_argument("--count", type=int, default=36)
    parser.add_argument("--crop", type=str, default=None, help="x,y,w,h in source pixels")
    parser.add_argument("--backend", choices=("auto", "fusion", "rtmpose", "mediapipe"), default="auto")
    parser.add_argument("--loop", action="store_true")
    args = parser.parse_args(list(argv))
    spec: dict[str, Any] = {
        "source": str(args.source.resolve()),
        "fps": args.fps,
        "start": args.start,
        "count": args.count,
        "backend": args.backend,
        "loop": args.loop,
    }
    if args.crop:
        spec["crop"] = [int(v) for v in args.crop.split(",")]
    out = args.out.resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", suffix=".json", dir=out.parent, delete=False) as jf:
        json.dump(spec, jf)
        job_path = Path(jf.name)
    try:
        run(job_path, out)
        print(out)
    finally:
        job_path.unlink(missing_ok=True)


if __name__ == "__main__":
    try:
        _main(sys.argv[1:])
    except Exception as exc:
        sys.exit(str(exc))
