"""Automatic character and held-prop segmentation on complex or keyed backgrounds.

Offline local computer-vision worker for PlayX-Anything. No network calls, no
pickle loading, and no hardcoded game titles, character names, or pixel boxes.

Public API for motion.py integration:
  - segment_frames(raw, spec=None, *, fps=12, base_dir=None) -> (rgba_frames, report)
  - segment_video(source, spec=None, *, out_dir=None, base_dir=None) -> (rgba_frames, report)
  - MatteModel / MatteEnsemble: model-agnostic ONNX salient/subject matting runners
  - YoloxDetector: model-agnostic YOLOX ONNX detector with NMS & containment filtering
  - estimate_key_ground / soft_chroma_matte / dominance_chroma_matte: Forge-style keyers
  - filter_subject_components / temporal_alpha_hysteresis / decontaminate_rgba
  - measure_clip_registration / lock_clip_frames / render_contact_sheet
"""

from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
from typing import Any, Callable, Sequence

try:
    import cv2 as cv
    import numpy as np
except ImportError as exc:
    raise SystemExit(
        "Install numpy and opencv-python-headless in the motion venv. 缺少图像处理依赖。"
    ) from exc

cv.setNumThreads(2)

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_MODELS_DIR = REPO_ROOT / ".cache" / "seg-models"

HYGIENE_FLOOR = 4
ALPHA_GEOMETRY_THRESHOLD = 16
SOLID_ALPHA_THRESHOLD = 32
CONTOUR_ALPHA_THRESHOLD = 127

ANCHOR_MODES = ("stance", "feet", "hip", "centroid", "center")
LOCK_AXES = ("feet", "x", "hip")
ENSEMBLE_STRATEGIES = ("auto", "fallback", "max", "mean")
MATTE_MODES = ("auto", "onnx", "chroma", "dominance", "grabcut")
DESPILL_MODES = ("auto", "edge", "all", "off")

DECLARED_KEYS: dict[str, tuple[int, int, int]] = {
    "magenta": (255, 0, 255),
    "green": (0, 255, 0),
    "blue": (0, 0, 255),
}

# COCO-80 foreground actor/creature classes used by default when classes="actors":
# 0=person, 14=bird, 15=cat, 16=dog, 17=horse, 18=sheep, 19=cow,
# 20=elephant, 21=bear, 22=zebra, 23=giraffe, 77=teddy bear.
DEFAULT_ACTOR_CLASSES: tuple[int, ...] = (
    0,
    14,
    15,
    16,
    17,
    18,
    19,
    20,
    21,
    22,
    23,
    77,
)

_LUMA = np.array([0.299, 0.587, 0.114], dtype=np.float32)
_YCC = np.array(
    [
        [0.299, 0.587, 0.114],
        [-0.168736, -0.331264, 0.5],
        [0.5, -0.418688, -0.081312],
    ],
    dtype=np.float32,
)
_IMAGENET_MEAN = (0.485, 0.456, 0.406)
_IMAGENET_STD = (0.229, 0.224, 0.225)


# --------------------------------------------------------------------------- validation & helpers


def require(ok: Any, reason: str) -> None:
    if not ok:
        raise ValueError(reason)


def round_half_up(value: float) -> int:
    if not math.isfinite(value):
        raise ValueError(f"Expected finite number, got {value!r}")
    return int(math.floor(float(value) + 0.5))


def _int_range(value: Any, low: int, high: int, name: str = "value") -> int:
    require(
        type(value) is int and low <= value <= high,
        f"Expected integer {name} in {low}..{high}, got {value!r}",
    )
    return value


def _float_range(value: Any, low: float, high: float, name: str = "value") -> float:
    require(
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(float(value))
        and low <= float(value) <= high,
        f"Expected number {name} in [{low}, {high}], got {value!r}",
    )
    return float(value)


def _norm_point(value: Any, name: str = "point") -> tuple[float, float]:
    require(
        isinstance(value, (list, tuple))
        and len(value) == 2
        and all(
            isinstance(v, (int, float))
            and not isinstance(v, bool)
            and math.isfinite(float(v))
            and 0.0 <= float(v) <= 1.0
            for v in value
        ),
        f"Expected normalized [x, y] in 0..1 for {name}, got {value!r}",
    )
    return float(value[0]), float(value[1])


def _box_xywh(
    value: Any, width: int, height: int, name: str = "roi"
) -> tuple[int, int, int, int]:
    require(
        isinstance(value, (list, tuple))
        and len(value) == 4
        and all(
            isinstance(v, (int, float))
            and not isinstance(v, bool)
            and math.isfinite(float(v))
            for v in value
        ),
        f"Expected [x, y, w, h] for {name}, got {value!r}",
    )
    x, y, bw, bh = (round_half_up(float(v)) for v in value)
    require(
        bw >= 4 and bh >= 4 and x >= 0 and y >= 0 and x + bw <= width and y + bh <= height,
        f"{name} {[x, y, bw, bh]} must lie inside {width}x{height} with size >= 4",
    )
    return x, y, bw, bh


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def validate_onnx_path(path: str | Path, *, base_dir: Path | None = None) -> tuple[Path, str]:
    """Verify a local .onnx model file safely without network calls or pickle."""
    raw = str(path).strip()
    require(bool(raw), "Empty ONNX model path")
    require(
        not raw.startswith(("http://", "https://", "ftp://", "file://")),
        "Network or URI model paths are forbidden; supply a local .onnx file",
    )
    candidate = Path(raw)
    if not candidate.is_absolute():
        roots = [p for p in (base_dir, REPO_ROOT, DEFAULT_MODELS_DIR) if p is not None]
        resolved = None
        for root in roots:
            trial = (root / candidate).resolve()
            if trial.is_file():
                resolved = trial
                break
        candidate = resolved if resolved is not None else ((base_dir or REPO_ROOT) / candidate).resolve()
    else:
        candidate = candidate.resolve()
    require(candidate.suffix.lower() == ".onnx", f"Expected a .onnx file, got {candidate.name}")
    require(candidate.is_file(), f"Missing ONNX model file: {candidate}")
    size = candidate.stat().st_size
    require(64 <= size <= 1_073_741_824, f"Invalid ONNX file size ({size} bytes): {candidate}")
    with candidate.open("rb") as handle:
        head = handle.read(64)
    require(
        not head.lstrip().startswith((b"<!DOCTYPE", b"<html", b"{", b"version https://git-lfs")),
        f"Corrupt or pointer file instead of binary ONNX protobuf: {candidate.name}",
    )
    return candidate, sha256_file(candidate)


def discover_default_models(models_dir: str | Path | None = None) -> dict[str, Any]:
    """Discover locally cached permissive ONNX models without downloading anything."""
    folder = Path(models_dir) if models_dir is not None else DEFAULT_MODELS_DIR
    high_res_candidates = (
        "isnet-general-use.onnx",
        "isnetis.onnx",
        "u2net.onnx",
    )
    light_candidates = ("u2netp.onnx",)
    models: list[Path] = []
    if folder.is_dir():
        for name in high_res_candidates:
            p = folder / name
            if p.is_file() and p.stat().st_size >= 64:
                models.append(p.resolve())
        if not models:
            for name in light_candidates:
                p = folder / name
                if p.is_file() and p.stat().st_size >= 64:
                    models.append(p.resolve())
        for extra in sorted(folder.glob("*.onnx")):
            if extra.name in (*high_res_candidates, *light_candidates) or "yolox" in extra.name.lower():
                continue
            resolved = extra.resolve()
            if resolved not in models and extra.stat().st_size >= 64:
                models.append(resolved)
    detector: Path | None = None
    if folder.is_dir():
        det_p = folder / "yolox_s.onnx"
        if det_p.is_file() and det_p.stat().st_size >= 64:
            detector = det_p.resolve()
    return {"models": models, "detector": detector}


def _import_ort() -> Any:
    try:
        import onnxruntime as ort
    except ImportError as exc:
        raise RuntimeError(
            "onnxruntime is required for ONNX segmentation/detection; install it in the motion venv"
        ) from exc
    return ort


def _ensure_rgba_frames(raw: np.ndarray) -> np.ndarray:
    arr = np.asarray(raw)
    require(
        arr.dtype == np.uint8 and arr.ndim == 4 and arr.shape[0] >= 1 and arr.shape[3] in (3, 4),
        f"Expected uint8 frames (N, H, W, 3|4), got {arr.dtype} {arr.shape}",
    )
    require(
        arr.shape[1] >= 8 and arr.shape[2] >= 8,
        f"Frames must be at least 8x8, got {arr.shape[2]}x{arr.shape[1]}",
    )
    if arr.shape[3] == 4:
        return arr.copy()
    alpha = np.full((*arr.shape[:3], 1), 255, dtype=np.uint8)
    return np.concatenate([arr, alpha], axis=3)


def _sigmoid(x: np.ndarray) -> np.ndarray:
    clipped = np.clip(x.astype(np.float32), -40.0, 40.0)
    return 1.0 / (1.0 + np.exp(-clipped))


# --------------------------------------------------------------------------- ONNX Matting Runner


def matte_confidence(prob: np.ndarray) -> float:
    """Calibrated [0, 1] matte confidence combining 99th-percentile response and core solidity.

    Distinguishes crisp foreground predictions (high q99 and decisive >=0.85 core)
    from weak domain-mismatched halos (e.g. anime model on sepia newspaper art).
    """
    p = np.asarray(prob, dtype=np.float32)
    if p.size == 0:
        return 0.0
    support = int((p >= 0.20).sum())
    min_px = max(8, min(32, p.size // 400))
    if support < min_px:
        return float(np.clip(p.max() * 0.35, 0.0, 1.0))
    q99 = float(np.quantile(p, 0.99))
    solid = int((p >= 0.85).sum())
    solidity = float(solid / max(support, 1))
    return float(np.clip(0.65 * q99 + 0.35 * solidity, 0.0, 1.0))


class MatteModel:
    """Model-agnostic ONNX salient/character segmentation runner."""

    def __init__(
        self,
        spec_or_path: str | Path | dict[str, Any],
        *,
        base_dir: Path | None = None,
        threads: int = 2,
    ) -> None:
        if isinstance(spec_or_path, (str, Path)):
            cfg: dict[str, Any] = {"path": str(spec_or_path)}
        elif isinstance(spec_or_path, dict):
            require("path" in spec_or_path, "Model spec dict requires 'path'")
            cfg = dict(spec_or_path)
        else:
            raise ValueError(f"Invalid model specification: {spec_or_path!r}")

        self.path, self.sha256 = validate_onnx_path(cfg["path"], base_dir=base_dir)
        ort = _import_ort()
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = max(1, int(threads))
        opts.inter_op_num_threads = 1
        self.session = ort.InferenceSession(
            str(self.path), sess_options=opts, providers=["CPUExecutionProvider"]
        )

        inputs = self.session.get_inputs()
        require(len(inputs) >= 1, f"{self.path.name} has no input tensors")
        inp = inputs[0]
        self.input_name: str = inp.name
        shape = list(inp.shape)
        require(len(shape) == 4, f"{self.path.name} expected 4D input tensor, got {shape}")

        default_side = int(cfg.get("inputSize", 1024))
        if shape[1] == 3:
            self.layout = "NCHW"
            in_h = shape[2] if isinstance(shape[2], int) and shape[2] > 0 else default_side
            in_w = shape[3] if isinstance(shape[3], int) and shape[3] > 0 else default_side
        elif shape[3] == 3:
            self.layout = "NHWC"
            in_h = shape[1] if isinstance(shape[1], int) and shape[1] > 0 else default_side
            in_w = shape[2] if isinstance(shape[2], int) and shape[2] > 0 else default_side
        else:
            raise ValueError(f"{self.path.name} input shape {shape} does not have 3 RGB channels")
        self.input_size: tuple[int, int] = (int(in_h), int(in_w))

        outputs = self.session.get_outputs()
        require(len(outputs) >= 1, f"{self.path.name} has no output tensors")
        chosen_out = outputs[0].name
        for out in outputs:
            oshape = list(out.shape)
            if len(oshape) in (2, 3) or (
                len(oshape) == 4 and (oshape[1] in (1, None) or oshape[3] in (1, None))
            ):
                chosen_out = out.name
                break
        self.output_name: str = chosen_out
        self.output_count: int = len(outputs)

        meta_map: dict[str, str] = {}
        try:
            meta_map = dict(self.session.get_modelmeta().custom_metadata_map or {})
        except Exception:
            meta_map = {}

        norm = str(cfg.get("norm") or meta_map.get("norm") or "auto").strip().lower()
        require(
            norm in ("auto", "zero_one", "centered", "imagenet", "custom"),
            f"Unknown normalization mode {norm!r}",
        )
        if "mean" in cfg or "std" in cfg:
            norm = "custom"

        if norm == "auto":
            if max(self.input_size) <= 512:
                norm = "imagenet"
            elif self.input_name == "input_image" or self.output_count >= 6:
                norm = "centered"
            else:
                norm = "zero_one"
        self.norm: str = norm

        if norm == "imagenet":
            self.mean = np.array(cfg.get("mean", _IMAGENET_MEAN), dtype=np.float32)
            self.std = np.array(cfg.get("std", _IMAGENET_STD), dtype=np.float32)
            self.scale_by_max = True
            default_lb = False
        elif norm == "centered":
            self.mean = np.array(cfg.get("mean", (0.5, 0.5, 0.5)), dtype=np.float32)
            self.std = np.array(cfg.get("std", (1.0, 1.0, 1.0)), dtype=np.float32)
            self.scale_by_max = True
            default_lb = False
        elif norm == "custom":
            self.mean = np.array(cfg.get("mean", (0.0, 0.0, 0.0)), dtype=np.float32)
            self.std = np.array(cfg.get("std", (1.0, 1.0, 1.0)), dtype=np.float32)
            require(
                self.mean.shape == (3,) and self.std.shape == (3,) and np.all(self.std > 0),
                "Custom mean/std must be 3-element arrays with std > 0",
            )
            self.scale_by_max = bool(cfg.get("scaleByMax", False))
            default_lb = bool(cfg.get("letterbox", True))
        else:
            self.mean = np.zeros(3, dtype=np.float32)
            self.std = np.ones(3, dtype=np.float32)
            self.scale_by_max = False
            default_lb = True

        lb_cfg = cfg.get("letterbox", meta_map.get("letterbox", "auto"))
        if lb_cfg == "auto":
            self.letterbox = default_lb
        else:
            self.letterbox = bool(lb_cfg)

    def metadata(self) -> dict[str, Any]:
        return {
            "name": self.path.name,
            "sha256": self.sha256,
            "bytes": self.path.stat().st_size,
            "inputName": self.input_name,
            "inputSize": list(self.input_size),
            "layout": self.layout,
            "outputName": self.output_name,
            "norm": self.norm,
            "letterbox": self.letterbox,
        }

    def predict(self, rgb: np.ndarray) -> tuple[np.ndarray, dict[str, Any]]:
        """Run inference on an (H, W, 3) uint8 RGB image and return float32 mask in [0, 1]."""
        arr = np.asarray(rgb)
        require(
            arr.dtype == np.uint8 and arr.ndim == 3 and arr.shape[2] == 3,
            f"MatteModel.predict expects uint8 RGB (H, W, 3), got {arr.dtype} {arr.shape}",
        )
        h, w = arr.shape[:2]
        in_h, in_w = self.input_size

        if self.letterbox:
            scale = min(in_h / max(h, 1), in_w / max(w, 1))
            sw = max(1, min(in_w, round_half_up(w * scale)))
            sh = max(1, min(in_h, round_half_up(h * scale)))
            y0 = (in_h - sh) // 2
            x0 = (in_w - sw) // 2
            resized = cv.resize(arr, (sw, sh), interpolation=cv.INTER_LINEAR).astype(np.float32)
            denom = max(float(resized.max()), 1e-6) if self.scale_by_max else 255.0
            normed = (resized / denom - self.mean) / self.std
            pad_val = (np.zeros(3, dtype=np.float32) - self.mean) / self.std
            canvas = np.broadcast_to(pad_val, (in_h, in_w, 3)).copy()
            canvas[y0 : y0 + sh, x0 : x0 + sw] = normed
        else:
            y0, x0, sh, sw = 0, 0, in_h, in_w
            resized = cv.resize(arr, (in_w, in_h), interpolation=cv.INTER_LINEAR).astype(np.float32)
            denom = max(float(resized.max()), 1e-6) if self.scale_by_max else 255.0
            canvas = (resized / denom - self.mean) / self.std

        blob = (
            canvas.transpose(2, 0, 1)[None].astype(np.float32)
            if self.layout == "NCHW"
            else canvas[None].astype(np.float32)
        )
        raw_out = self.session.run([self.output_name], {self.input_name: blob})[0]
        plane = np.asarray(raw_out, dtype=np.float32).squeeze()
        if plane.ndim == 3:
            plane = plane[0] if plane.shape[0] <= 4 else plane[..., 0]
        require(plane.ndim == 2, f"Unexpected mask output shape {raw_out.shape}")

        if float(plane.min()) < -0.01 or float(plane.max()) > 1.01:
            plane = _sigmoid(plane)
        else:
            plane = np.clip(plane, 0.0, 1.0)

        sub = plane[y0 : y0 + sh, x0 : x0 + sw]
        prob = cv.resize(sub, (w, h), interpolation=cv.INTER_LINEAR)
        prob = np.clip(prob, 0.0, 1.0).astype(np.float32)
        conf = matte_confidence(prob)
        return prob, {
            "model": self.path.name,
            "sha256": self.sha256,
            "maxProb": round(float(prob.max()), 4),
            "confidence": round(conf, 4),
            "coverage": round(float((prob >= 0.5).mean()), 4),
        }


class CallableMatteRunner:
    """Adapter allowing deterministic Python callables in unit tests alongside ONNX models."""

    def __init__(self, fn: Callable[[np.ndarray], np.ndarray], name: str = "callable") -> None:
        self.fn = fn
        self.name = name
        self.sha256 = "0" * 64

    def metadata(self) -> dict[str, Any]:
        return {"name": self.name, "sha256": self.sha256, "type": "callable"}

    def predict(self, rgb: np.ndarray) -> tuple[np.ndarray, dict[str, Any]]:
        prob = np.clip(np.asarray(self.fn(rgb), dtype=np.float32), 0.0, 1.0)
        require(prob.shape == rgb.shape[:2], "Callable predictor returned wrong mask shape")
        conf = matte_confidence(prob)
        return prob, {
            "model": self.name,
            "sha256": self.sha256,
            "maxProb": round(float(prob.max()), 4),
            "confidence": round(conf, 4),
            "coverage": round(float((prob >= 0.5).mean()), 4),
        }


class MatteEnsemble:
    """Single-model or multi-model ONNX ensemble/fallback runner."""

    def __init__(
        self,
        models: Sequence[Any],
        *,
        strategy: str = "auto",
        min_confidence: float = 0.80,
        base_dir: Path | None = None,
        threads: int = 2,
    ) -> None:
        require(strategy in ENSEMBLE_STRATEGIES, f"Unknown ensemble strategy {strategy!r}")
        require(len(models) >= 1, "MatteEnsemble requires at least one model")
        self.strategy = strategy
        self.min_confidence = _float_range(min_confidence, 0.05, 0.99, "minConfidence")
        self.runners: list[MatteModel | CallableMatteRunner] = []
        for index, item in enumerate(models):
            if isinstance(item, (MatteModel, CallableMatteRunner)):
                self.runners.append(item)
            elif callable(item):
                self.runners.append(CallableMatteRunner(item, name=f"callable_{index}"))
            else:
                self.runners.append(MatteModel(item, base_dir=base_dir, threads=threads))
        self.primary_index: int = 0

    def metadata(self) -> list[dict[str, Any]]:
        return [r.metadata() for r in self.runners]

    def calibrate_clip(
        self,
        sample_crops: Sequence[np.ndarray],
        target_boxes_in_crop: Sequence[Sequence[float]] | None = None,
    ) -> dict[str, Any]:
        """Probe sample crops with target-aware scoring to pick one consistent model for the clip."""
        if len(self.runners) <= 1 or self.strategy != "auto" or not sample_crops:
            return {"primaryModel": self.runners[self.primary_index].metadata()["name"], "scores": {}}
        scores: list[float] = []
        names: list[str] = []
        for runner in self.runners:
            vals: list[float] = []
            for idx, crop in enumerate(sample_crops):
                if crop.size == 0:
                    continue
                prob, info = runner.predict(crop)
                if target_boxes_in_crop is not None and idx < len(target_boxes_in_crop):
                    tb = target_boxes_in_crop[idx]
                    ch, cw = prob.shape
                    filt, _ = filter_subject_components(prob, tb)
                    f_conf = matte_confidence(filt)
                    tx0, ty0 = max(0, round_half_up(tb[0])), max(0, round_half_up(tb[1]))
                    tx1 = min(cw, max(tx0 + 1, round_half_up(tb[0] + tb[2])))
                    ty1 = min(ch, max(ty0 + 1, round_half_up(tb[1] + tb[3])))
                    box_cov = float((filt[ty0:ty1, tx0:tx1] >= 0.45).mean())
                    out_mask = np.ones_like(prob, dtype=bool)
                    gx0 = max(0, round_half_up(tb[0] - 0.25 * tb[2]))
                    gy0 = max(0, round_half_up(tb[1] - 0.25 * tb[3]))
                    gx1 = min(cw, round_half_up(tb[0] + 1.25 * tb[2]))
                    gy1 = min(ch, round_half_up(tb[1] + 1.25 * tb[3]))
                    out_mask[gy0:gy1, gx0:gx1] = False
                    bg_leak = float(prob[out_mask].mean()) if np.any(out_mask) else 0.0
                    vals.append(0.65 * f_conf + 0.35 * min(box_cov / 0.55, 1.15) - 0.50 * bg_leak)
                else:
                    vals.append(float(info["confidence"]))
            scores.append(float(np.mean(vals)) if vals else 0.0)
            names.append(runner.metadata()["name"])
        self.primary_index = int(np.argmax(scores))
        return {
            "primaryModel": names[self.primary_index],
            "scores": {n: round(s, 4) for n, s in zip(names, scores)},
        }

    def predict(self, rgb: np.ndarray) -> tuple[np.ndarray, dict[str, Any]]:
        if len(self.runners) == 1:
            return self.runners[0].predict(rgb)

        if self.strategy in ("auto", "fallback"):
            order = [self.primary_index] + [
                i for i in range(len(self.runners)) if i != self.primary_index
            ]
            if self.strategy == "fallback":
                order = list(range(len(self.runners)))
            best_prob: np.ndarray | None = None
            best_info: dict[str, Any] = {}
            tried: list[str] = []
            for idx in order:
                prob, info = self.runners[idx].predict(rgb)
                tried.append(info["model"])
                if best_prob is None or info["confidence"] > best_info["confidence"]:
                    best_prob, best_info = prob, info
                if info["confidence"] >= self.min_confidence:
                    break
            assert best_prob is not None
            return best_prob, {**best_info, "triedModels": tried, "fallbackUsed": len(tried) > 1}

        preds = [r.predict(rgb) for r in self.runners]
        if self.strategy == "max":
            fused = np.maximum.reduce([p for p, _ in preds]).astype(np.float32)
        else:
            weights = np.array([max(info["confidence"], 0.05) for _, info in preds], dtype=np.float32)
            weights /= weights.sum()
            fused = sum(w * p for w, (p, _) in zip(weights, preds)).astype(np.float32)
        conf = matte_confidence(fused)
        return fused, {
            "model": f"{self.strategy}({','.join(info['model'] for _, info in preds)})",
            "maxProb": round(float(fused.max()), 4),
            "confidence": round(conf, 4),
            "coverage": round(float((fused >= 0.5).mean()), 4),
        }


# --------------------------------------------------------------------------- Tier B: YOLOX Detector


def _parse_classes(spec_classes: Any) -> set[int] | None:
    if spec_classes is None or spec_classes == "actors":
        return set(DEFAULT_ACTOR_CLASSES)
    if spec_classes == "all":
        return None
    if spec_classes == "person":
        return {0}
    require(
        isinstance(spec_classes, (list, tuple, set))
        and len(spec_classes) >= 1
        and all(type(c) is int and 0 <= c < 1000 for c in spec_classes),
        f"Invalid detector classes: {spec_classes!r}",
    )
    return set(int(c) for c in spec_classes)


def _box_iou_xywh(a: Sequence[float], b: Sequence[float]) -> float:
    ax1, ay1, aw, ah = float(a[0]), float(a[1]), float(a[2]), float(a[3])
    bx1, by1, bw, bh = float(b[0]), float(b[1]), float(b[2]), float(b[3])
    ix1, iy1 = max(ax1, bx1), max(ay1, by1)
    ix2, iy2 = min(ax1 + aw, bx1 + bw), min(ay1 + ah, by1 + bh)
    iw, ih = max(0.0, ix2 - ix1), max(0.0, iy2 - iy1)
    inter = iw * ih
    if inter <= 0.0:
        return 0.0
    union = aw * ah + bw * bh - inter
    return float(inter / max(union, 1e-6))


def _box_iomin_xywh(a: Sequence[float], b: Sequence[float]) -> float:
    ax1, ay1, aw, ah = float(a[0]), float(a[1]), float(a[2]), float(a[3])
    bx1, by1, bw, bh = float(b[0]), float(b[1]), float(b[2]), float(b[3])
    ix1, iy1 = max(ax1, bx1), max(ay1, by1)
    ix2, iy2 = min(ax1 + aw, bx1 + bw), min(ay1 + ah, by1 + bh)
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    if inter <= 0.0:
        return 0.0
    return float(inter / max(min(aw * ah, bw * bh), 1e-6))


class YoloxDetector:
    """Model-agnostic YOLOX ONNX detector (640x640 / 416x416 / dynamic)."""

    def __init__(
        self,
        path: str | Path,
        *,
        conf_thresh: float = 0.13,
        nms_thresh: float = 0.45,
        containment_thresh: float = 0.65,
        classes: Any = "actors",
        base_dir: Path | None = None,
        threads: int = 4,
    ) -> None:
        self.path, self.sha256 = validate_onnx_path(path, base_dir=base_dir)
        self.conf_thresh = _float_range(conf_thresh, 0.01, 0.99, "detectorConf")
        self.nms_thresh = _float_range(nms_thresh, 0.05, 0.95, "detectorNms")
        self.containment_thresh = _float_range(containment_thresh, 0.30, 1.0, "containmentThresh")
        self.allowed_classes = _parse_classes(classes)

        ort = _import_ort()
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = max(1, int(threads))
        opts.inter_op_num_threads = 1
        self.session = ort.InferenceSession(
            str(self.path), sess_options=opts, providers=["CPUExecutionProvider"]
        )
        inp = self.session.get_inputs()[0]
        self.input_name = inp.name
        shape = list(inp.shape)
        require(len(shape) == 4 and shape[1] == 3, f"Expected NCHW YOLOX input, got {shape}")
        in_h = shape[2] if isinstance(shape[2], int) and shape[2] > 0 else 640
        in_w = shape[3] if isinstance(shape[3], int) and shape[3] > 0 else 640
        self.input_size = (int(in_h), int(in_w))
        self.output_name = self.session.get_outputs()[0].name
        self._grids, self._strides = self._build_grids(self.input_size)

    @staticmethod
    def _build_grids(
        input_size: tuple[int, int], strides: Sequence[int] = (8, 16, 32)
    ) -> tuple[np.ndarray, np.ndarray]:
        in_h, in_w = input_size
        grids, stride_list = [], []
        for s in strides:
            gh, gw = in_h // s, in_w // s
            xv, yv = np.meshgrid(np.arange(gw, dtype=np.float32), np.arange(gh, dtype=np.float32))
            g = np.stack((xv, yv), axis=2).reshape(-1, 2)
            grids.append(g)
            stride_list.append(np.full((g.shape[0], 1), float(s), dtype=np.float32))
        return np.concatenate(grids, axis=0), np.concatenate(stride_list, axis=0)

    def metadata(self) -> dict[str, Any]:
        return {
            "name": self.path.name,
            "sha256": self.sha256,
            "bytes": self.path.stat().st_size,
            "inputSize": list(self.input_size),
        }

    def detect(
        self,
        rgb: np.ndarray,
        *,
        allowed_classes: set[int] | None | str = "default",
        conf_thresh: float | None = None,
    ) -> list[dict[str, Any]]:
        arr = np.asarray(rgb)
        require(arr.dtype == np.uint8 and arr.ndim == 3 and arr.shape[2] == 3, "Expected RGB uint8")
        h, w = arr.shape[:2]
        in_h, in_w = self.input_size
        ratio = min(in_h / float(h), in_w / float(w))
        rw, rh = max(1, int(w * ratio)), max(1, int(h * ratio))
        # Megvii YOLOX preproc uses BGR 0..255 padded with 114.
        bgr_resized = cv.resize(arr[:, :, ::-1], (rw, rh), interpolation=cv.INTER_LINEAR)
        canvas = np.full((in_h, in_w, 3), 114, dtype=np.uint8)
        canvas[:rh, :rw] = bgr_resized
        blob = canvas.transpose(2, 0, 1)[None].astype(np.float32)

        raw = self.session.run([self.output_name], {self.input_name: blob})[0]
        preds = np.asarray(raw, dtype=np.float32)
        if preds.ndim == 3:
            preds = preds[0]
        preds = preds.copy()
        require(preds.ndim == 2 and preds.shape[1] >= 6, f"Unexpected YOLOX output {preds.shape}")

        # Decode raw anchor-free grid predictions unless decode_in_inference was baked in.
        if preds.shape[0] == self._grids.shape[0] and float(preds[:, 2:4].max()) <= 32.0:
            preds[:, :2] = (preds[:, :2] + self._grids) * self._strides
            preds[:, 2:4] = np.exp(np.clip(preds[:, 2:4], -15.0, 15.0)) * self._strides

        if float(preds[:, 4:].min()) < -0.001 or float(preds[:, 4:].max()) > 1.001:
            preds[:, 4:] = _sigmoid(preds[:, 4:])

        scores_all = preds[:, 4:5] * preds[:, 5:]
        cls_filter = self.allowed_classes if allowed_classes == "default" else allowed_classes
        if isinstance(cls_filter, set):
            valid_cols = [c for c in sorted(cls_filter) if 0 <= c < scores_all.shape[1]]
            if not valid_cols:
                return []
            sub_scores = scores_all[:, valid_cols]
            best_local = np.argmax(sub_scores, axis=1)
            cls_scores = sub_scores[np.arange(len(preds)), best_local]
            cls_ids = np.array([valid_cols[i] for i in best_local], dtype=np.int32)
        else:
            cls_scores = np.max(scores_all, axis=1)
            cls_ids = np.argmax(scores_all, axis=1).astype(np.int32)

        thresh = self.conf_thresh if conf_thresh is None else float(conf_thresh)
        keep = cls_scores >= thresh
        if not np.any(keep):
            return []

        p = preds[keep]
        cs = cls_scores[keep]
        ci = cls_ids[keep]

        x1 = np.clip((p[:, 0] - 0.5 * p[:, 2]) / ratio, 0.0, float(w - 1))
        y1 = np.clip((p[:, 1] - 0.5 * p[:, 3]) / ratio, 0.0, float(h - 1))
        x2 = np.clip((p[:, 0] + 0.5 * p[:, 2]) / ratio, x1 + 1.0, float(w))
        y2 = np.clip((p[:, 1] + 0.5 * p[:, 3]) / ratio, y1 + 1.0, float(h))
        boxes_xywh = np.stack([x1, y1, x2 - x1, y2 - y1], axis=1)

        nms_idx = cv.dnn.NMSBoxes(
            boxes_xywh.tolist(), cs.tolist(), thresh, self.nms_thresh
        )
        if len(nms_idx) == 0:
            return []
        ordered = sorted(
            (int(i) for i in np.asarray(nms_idx).ravel()),
            key=lambda i: float(cs[i]),
            reverse=True,
        )

        # Suppress nested lower-score sub-detections (e.g. head-only box inside full body).
        results: list[dict[str, Any]] = []
        for idx in ordered:
            bx = [
                round_half_up(boxes_xywh[idx, 0]),
                round_half_up(boxes_xywh[idx, 1]),
                max(4, round_half_up(boxes_xywh[idx, 2])),
                max(4, round_half_up(boxes_xywh[idx, 3])),
            ]
            bx[2] = min(bx[2], w - bx[0])
            bx[3] = min(bx[3], h - bx[1])
            if bx[2] < 4 or bx[3] < 4:
                continue
            cid = int(ci[idx])
            nested = False
            for prev in results:
                if prev["classId"] == cid and _box_iomin_xywh(bx, prev["box"]) >= self.containment_thresh:
                    nested = True
                    break
            if not nested:
                results.append(
                    {
                        "box": bx,
                        "score": round(float(cs[idx]), 4),
                        "classId": cid,
                    }
                )
        return results


# --------------------------------------------------------------------------- Forge-Inspired Chroma Matting


def _key_rgb(key: Any) -> np.ndarray:
    if isinstance(key, str):
        text = key.strip().lower()
        if text in DECLARED_KEYS:
            return np.array(DECLARED_KEYS[text], dtype=np.float32)
        digits = text[1:] if text.startswith("#") else text
        require(len(digits) == 6, f"Expected key name or #rrggbb, got {key!r}")
        try:
            vals = [int(digits[i : i + 2], 16) for i in (0, 2, 4)]
        except ValueError as exc:
            raise ValueError(f"Invalid hex key {key!r}") from exc
        return np.array(vals, dtype=np.float32)
    arr = np.asarray(key, dtype=np.float32).reshape(-1)
    require(
        arr.shape == (3,) and np.all(np.isfinite(arr)) and arr.min() >= 0 and arr.max() <= 255,
        f"Expected RGB key in 0..255, got {key!r}",
    )
    return arr


def _key_channels(key_rgb: np.ndarray) -> tuple[tuple[int, ...], tuple[int, ...], float]:
    high = tuple(int(c) for c in np.flatnonzero(key_rgb > 127.5))
    low = tuple(int(c) for c in np.flatnonzero(key_rgb <= 127.5))
    if not high or not low:
        idx = int(np.argmax(key_rgb))
        high = (idx,)
        low = tuple(c for c in range(3) if c != idx)
    luma_gain = float(sum(float(_LUMA[c]) for c in high))
    return high, low, luma_gain


def _key_dominance(rgb: np.ndarray, high: tuple[int, ...], low: tuple[int, ...]) -> np.ndarray:
    lead = rgb[..., high[0]] if len(high) == 1 else np.minimum(rgb[..., high[0]], rgb[..., high[1]])
    rest = rgb[..., low[0]] if len(low) == 1 else np.maximum(rgb[..., low[0]], rgb[..., low[1]])
    return lead - rest


def _border_ring_mask(height: int, width: int, ring: int = 8) -> np.ndarray:
    r = min(max(1, int(ring)), max(1, height // 2), max(1, width // 2))
    mask = np.zeros((height, width), dtype=bool)
    mask[:r, :] = True
    mask[-r:, :] = True
    mask[:, :r] = True
    mask[:, -r:] = True
    return mask


def estimate_key_ground(
    image: np.ndarray, declared: Any = "auto", ring: int = 8
) -> dict[str, Any]:
    """Estimate a chroma backdrop key from the border ring (Forge v1.2 inspired)."""
    arr = np.asarray(image)
    require(arr.dtype == np.uint8 and arr.ndim == 3 and arr.shape[2] in (3, 4), "Expected RGB/RGBA")
    rgb = arr[..., :3].astype(np.float32)
    alpha = arr[..., 3] if arr.shape[2] == 4 else None
    h, w = rgb.shape[:2]
    ring_mask = _border_ring_mask(h, w, ring)
    ring_total = int(ring_mask.sum())
    has_native_alpha = alpha is not None and bool((alpha < 250).any())
    if alpha is not None:
        ring_mask &= alpha >= 250
    samples = rgb[ring_mask].reshape(-1, 3)

    if has_native_alpha and samples.shape[0] < 0.35 * ring_total:
        return {
            "isFlatKeyGround": False,
            "useNativeAlpha": True,
            "keyRgb": [255, 0, 255],
            "keyHex": "#ff00ff",
            "ringShare": 0.0,
            "dominance": 0.0,
            "source": "native_alpha",
        }

    if isinstance(declared, str) and declared.strip().lower() == "auto":
        if samples.shape[0] == 0:
            med = np.array([255.0, 0.0, 255.0], dtype=np.float32)
        else:
            med = np.median(samples, axis=0).astype(np.float32)
            close = np.linalg.norm(samples - med, axis=1) <= 48.0
            if np.any(close):
                med = np.median(samples[close], axis=0).astype(np.float32)
        best_name = "magenta"
        best_dom = -1e9
        for name, ref in DECLARED_KEYS.items():
            hi, lo, _ = _key_channels(np.array(ref, dtype=np.float32))
            dom = float(_key_dominance(med, hi, lo))
            if dom > best_dom:
                best_dom = dom
                best_name = name
        ring_share = (
            float(np.mean(np.linalg.norm(samples - med, axis=1) <= 36.0))
            if samples.size
            else 0.0
        )
        is_flat = ring_share >= 0.72 and best_dom >= 45.0
        key_int = [round_half_up(v) for v in med]
        return {
            "isFlatKeyGround": bool(is_flat),
            "useNativeAlpha": False,
            "declared": best_name,
            "keyRgb": key_int,
            "keyHex": "#" + "".join(f"{v:02x}" for v in key_int),
            "ringShare": round(ring_share, 4),
            "dominance": round(best_dom, 2),
            "source": "auto_border_median",
        }

    target = _key_rgb(declared)
    hi, lo, _ = _key_channels(target)
    near = (
        np.linalg.norm(samples - target, axis=1) <= 160.0
        if samples.size
        else np.zeros(0, dtype=bool)
    )
    if int(near.sum()) >= 0.12 * ring_total:
        first = np.median(samples[near], axis=0).astype(np.float32)
        close = np.linalg.norm(samples - first, axis=1) <= 48.0
        est = np.median(samples[close], axis=0).astype(np.float32) if np.any(close) else first
        dom = float(_key_dominance(est, hi, lo))
        key = est if dom >= 45.0 else target
        src = "border_median" if dom >= 45.0 else "declared"
    else:
        key = target
        src = "declared"

    dom = float(_key_dominance(key, hi, lo))
    ring_share = (
        float(np.mean(np.linalg.norm(samples - key, axis=1) <= 48.0)) if samples.size else 0.0
    )
    key_int = [round_half_up(v) for v in key]
    return {
        "isFlatKeyGround": bool(ring_share >= 0.65 and dom >= 40.0),
        "useNativeAlpha": False,
        "keyRgb": key_int,
        "keyHex": "#" + "".join(f"{v:02x}" for v in key_int),
        "ringShare": round(ring_share, 4),
        "dominance": round(dom, 2),
        "source": src,
    }


def _box_mean_masked(values: np.ndarray, mask: np.ndarray, radius: int, fallback: np.ndarray) -> np.ndarray:
    ksize = (2 * radius + 1, 2 * radius + 1)
    m_float = mask.astype(np.float32)
    denom = cv.boxFilter(m_float, ddepth=-1, ksize=ksize, normalize=False, borderType=cv.BORDER_REPLICATE)
    out = np.empty_like(values, dtype=np.float32)
    for c in range(values.shape[2]):
        num = cv.boxFilter(
            np.where(mask, values[..., c], 0.0).astype(np.float32),
            ddepth=-1,
            ksize=ksize,
            normalize=False,
            borderType=cv.BORDER_REPLICATE,
        )
        out[..., c] = np.where(denom > 0.5, num / np.maximum(denom, 1.0), fallback[c])
    return out


def soft_chroma_matte(
    image: np.ndarray,
    key: Any = "auto",
    *,
    chroma_weight: float = 0.35,
    t_bg: float = 18.0,
    t_fg: float = 42.0,
    local_bg_radius: int = 12,
    despill_mode: str = "auto",
    remove_pockets: bool = True,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Forge v13-inspired weighted-YCbCr soft chroma keyer with despill & pocket cleanup."""
    require(despill_mode in DESPILL_MODES, f"Unknown despill mode {despill_mode!r}")
    arr = np.asarray(image)
    require(arr.dtype == np.uint8 and arr.ndim == 3 and arr.shape[2] in (3, 4), "Expected RGB/RGBA")
    rgb = arr[..., :3].astype(np.float32)
    native = arr[..., 3] if arr.shape[2] == 4 else None

    est = estimate_key_ground(arr, key)
    if est["useNativeAlpha"] and native is not None:
        out = arr.copy()
        out[out[..., 3] <= HYGIENE_FLOOR] = 0
        return out, {**est, "pocketsRemoved": 0}

    K = np.array(est["keyRgb"], dtype=np.float32)
    high, low, luma_gain = _key_channels(K)
    w_sqrt = math.sqrt(max(float(chroma_weight), 1e-3))
    M = (_YCC * np.array([[1.0], [w_sqrt], [w_sqrt]], dtype=np.float32)).astype(np.float32)

    S = rgb @ M.T
    SK = K @ M.T
    dW = np.linalg.norm(S - SK, axis=2)
    dom_c = _key_dominance(rgb, high, low)
    dom_k = max(float(_key_dominance(K, high, low)), 1.0)
    bg = (dW <= t_bg) | ((dom_c >= 0.5 * dom_k) & (dW < t_fg))

    if local_bg_radius > 0 and np.any(bg):
        local_k = _box_mean_masked(rgb, bg, int(local_bg_radius), K)
        SK_map = local_k @ M.T
        D = S - SK_map
        dW = np.linalg.norm(D, axis=2)
        dom_local = np.maximum(_key_dominance(local_k, high, low), 1.0)
        bg = (dW <= t_bg) | ((dom_c >= 0.5 * dom_local) & (dW < t_fg))
    else:
        local_k = np.broadcast_to(K, rgb.shape).copy()

    alpha = np.clip((dW - t_bg) / max(t_fg - t_bg, 1.0), 0.0, 1.0).astype(np.float32)
    alpha[bg] = 0.0
    alpha = np.clip((alpha - 0.04) / 0.92, 0.0, 1.0)

    # Unmix foreground color against local key color in the semi-transparent band.
    clean_rgb = rgb.copy()
    edge = (alpha > 0.0) & (alpha < 0.98)
    if np.any(edge):
        a_safe = np.maximum(alpha[edge, None], 0.22)
        clean_rgb[edge] = np.clip(
            (rgb[edge] - (1.0 - alpha[edge, None]) * local_k[edge]) / a_safe,
            0.0,
            255.0,
        )

    # Despill excess key dominance while restoring BT.601 luma.
    deep_fg = alpha >= 0.96
    if cv.countNonZero(deep_fg.astype(np.uint8)) > 32:
        deep_eroded = cv.erode(deep_fg.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        sample_mask = deep_eroded if np.any(deep_eroded) else deep_fg
        key_share = float((_key_dominance(clean_rgb, high, low)[sample_mask] >= 8.0).mean())
    else:
        key_share = 0.0

    applied_despill = (
        ("all" if key_share <= 0.005 else "edge") if despill_mode == "auto" else despill_mode
    )
    if applied_despill != "off":
        if applied_despill == "edge":
            bg_u8 = (alpha <= 0.01).astype(np.uint8)
            near_bg = cv.dilate(bg_u8, np.ones((9, 9), np.uint8)) > 0
            zone = (alpha > 0.0) & near_bg
        else:
            zone = alpha > 0.0
        excess = _key_dominance(clean_rgb, high, low)
        cut = np.where(zone, np.maximum(0.0, excess - 4.0), 0.0).astype(np.float32)
        for c in high:
            clean_rgb[..., c] -= cut
        clean_rgb += (luma_gain * cut)[..., None]
        clean_rgb = np.clip(clean_rgb, 0.0, 255.0)

    alpha_u8 = np.rint(alpha * 255.0).astype(np.uint8)
    if native is not None:
        alpha_u8 = np.minimum(alpha_u8, native)
    rgba = np.dstack([ np.rint(clean_rgb).astype(np.uint8), alpha_u8 ])

    pockets_removed = 0
    if remove_pockets:
        vis = rgba[..., 3] > 0
        dist_k = np.linalg.norm(rgba[..., :3].astype(np.float32) - K, axis=2)
        loose = (vis & (dist_k <= 48.0)).astype(np.uint8)
        n_cc, labels, _, _ = cv.connectedComponentsWithStats(loose, connectivity=8)
        if n_cc > 1:
            seeds = np.bincount(labels[vis & (dist_k <= 24.0)], minlength=n_cc)
            pocket_ids = np.flatnonzero(seeds >= 16)
            pocket_ids = pocket_ids[pocket_ids > 0]
            if pocket_ids.size > 0:
                pockets = np.isin(labels, pocket_ids)
                rgba[pockets] = 0
                pockets_removed = int(pocket_ids.size)

    rgba, hygiene = alpha_hygiene_rgba(rgba)
    return rgba, {
        **est,
        "despillApplied": applied_despill,
        "keyMaterialShare": round(key_share, 5),
        "pocketsRemoved": pockets_removed,
        "hygiene": hygiene,
    }


def dominance_chroma_matte(
    image: np.ndarray, key: Any = "magenta", *, lo: float = 20.0, hi: float = 140.0
) -> np.ndarray:
    """Fast channel-dominance keyer (Forge Dusk Crossing production formula)."""
    require(hi > lo, "dominance_chroma_matte requires hi > lo")
    arr = np.asarray(image)
    require(arr.dtype == np.uint8 and arr.ndim == 3 and arr.shape[2] in (3, 4), "Expected RGB/RGBA")
    rgb = arr[..., :3].astype(np.float32).copy()
    native = arr[..., 3] if arr.shape[2] == 4 else None
    K = _key_rgb("magenta" if key == "auto" else key)
    high, low, _ = _key_channels(K)
    dom = _key_dominance(rgb, high, low)
    alpha = np.clip((hi - dom) / (hi - lo), 0.0, 1.0)
    pure = np.ones(dom.shape, dtype=bool)
    for c in high:
        pure &= rgb[..., c] > 145.0
    for c in low:
        pure &= rgb[..., c] < 30.0
    alpha[pure] = 0.0
    excess = np.maximum(0.0, dom)
    for c in high:
        rgb[..., c] = np.where(alpha < 0.995, rgb[..., c] - excess, rgb[..., c])
    alpha_u8 = np.rint(alpha * 255.0).astype(np.uint8)
    if native is not None:
        alpha_u8 = np.minimum(alpha_u8, native)
    rgba = np.dstack([np.clip(np.rint(rgb), 0, 255).astype(np.uint8), alpha_u8])
    return alpha_hygiene_rgba(rgba)[0]


def grabcut_matte(
    rgb: np.ndarray,
    target_box: Sequence[float],
    *,
    motion_hint: np.ndarray | None = None,
    iterations: int = 4,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Classical OpenCV GrabCut probability fallback when no ONNX model is used."""
    arr = np.asarray(rgb)
    require(arr.dtype == np.uint8 and arr.ndim == 3 and arr.shape[2] == 3, "Expected RGB uint8")
    h, w = arr.shape[:2]
    bx = max(1, min(w - 3, round_half_up(target_box[0])))
    by = max(1, min(h - 3, round_half_up(target_box[1])))
    bw = max(2, min(w - 1 - bx, round_half_up(target_box[2])))
    bh = max(2, min(h - 1 - by, round_half_up(target_box[3])))

    mask = np.full((h, w), cv.GC_BGD, dtype=np.uint8)
    pad_x = max(2, round_half_up(0.12 * bw))
    pad_y = max(2, round_half_up(0.12 * bh))
    ox0, oy0 = max(0, bx - pad_x), max(0, by - pad_y)
    ox1, oy1 = min(w, bx + bw + pad_x), min(h, by + bh + pad_y)
    mask[oy0:oy1, ox0:ox1] = cv.GC_PR_BGD
    mask[by : by + bh, bx : bx + bw] = cv.GC_PR_FGD

    # Mark high-contrast / moving core inside target_box as confident foreground seed.
    ix0 = bx + max(1, bw // 4)
    iy0 = by + max(1, bh // 4)
    ix1 = max(ix0 + 1, bx + bw - max(1, bw // 4))
    iy1 = max(iy0 + 1, by + bh - max(1, bh // 4))
    if motion_hint is not None and motion_hint.shape == (h, w):
        active = (motion_hint > 0.45) & (np.arange(h)[:, None] >= by) & (np.arange(h)[:, None] < by + bh)
        active &= (np.arange(w)[None, :] >= bx) & (np.arange(w)[None, :] < bx + bw)
        if int(active.sum()) >= 12:
            mask[active] = cv.GC_FGD
        else:
            mask[iy0:iy1, ix0:ix1] = cv.GC_FGD
    else:
        mask[iy0:iy1, ix0:ix1] = cv.GC_FGD

    # Ensure outer 2px border stays background for GrabCut GMM stability.
    mask[:2, :] = cv.GC_BGD
    mask[-2:, :] = cv.GC_BGD
    mask[:, :2] = cv.GC_BGD
    mask[:, -2:] = cv.GC_BGD

    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    bgr = cv.cvtColor(arr, cv.COLOR_RGB2BGR)
    try:
        cv.grabCut(bgr, mask, None, bgd_model, fgd_model, max(1, int(iterations)), cv.GC_INIT_WITH_MASK)
    except cv.error:
        fallback = np.zeros((h, w), dtype=np.float32)
        fallback[by : by + bh, bx : bx + bw] = 1.0
        return fallback, {"model": "grabcut-box-fallback", "confidence": 0.45}

    fg = ((mask == cv.GC_FGD) | (mask == cv.GC_PR_FGD)).astype(np.float32)
    # Feather silhouette edge slightly for anti-aliased alpha.
    prob = cv.GaussianBlur(fg, (3, 3), 0.75)
    prob = np.clip(prob, 0.0, 1.0).astype(np.float32)
    conf = matte_confidence(prob)
    return prob, {
        "model": "grabcut",
        "maxProb": round(float(prob.max()), 4),
        "confidence": round(conf, 4),
        "coverage": round(float((prob >= 0.5).mean()), 4),
    }


# --------------------------------------------------------------------------- 3-Tier Subject Localization & Tracking


def _smooth_boxes_ema(boxes: Sequence[Sequence[float]], alpha: float = 0.48) -> list[list[float]]:
    """Zero-lag forward-backward EMA smoothing on [x, y, w, h] trajectories via center+size."""
    if len(boxes) <= 1:
        return [list(map(float, b)) for b in boxes]
    arr = np.asarray(boxes, dtype=np.float64)
    # Convert [x, y, w, h] -> [cx, cy, w, h] so width changes never shift center.
    cs = np.column_stack([arr[:, 0] + 0.5 * arr[:, 2], arr[:, 1] + 0.5 * arr[:, 3], arr[:, 2], arr[:, 3]])
    fwd = cs.copy()
    for i in range(1, len(cs)):
        fwd[i] = alpha * cs[i] + (1.0 - alpha) * fwd[i - 1]
    bwd = fwd.copy()
    for i in range(len(cs) - 2, -1, -1):
        bwd[i] = alpha * fwd[i] + (1.0 - alpha) * bwd[i + 1]
    out = np.column_stack([bwd[:, 0] - 0.5 * bwd[:, 2], bwd[:, 1] - 0.5 * bwd[:, 3], bwd[:, 2], bwd[:, 3]])
    return out.tolist()


def _clamp_box_float(box: Sequence[float], width: int, height: int) -> list[float]:
    bw = max(8.0, min(float(width), float(box[2])))
    bh = max(8.0, min(float(height), float(box[3])))
    bx = max(0.0, min(float(width) - bw, float(box[0])))
    by = max(0.0, min(float(height) - bh, float(box[1])))
    return [bx, by, bw, bh]


def _link_detector_tracklets(
    per_frame_dets: Sequence[list[dict[str, Any]]],
    frame_size: tuple[int, int],
    *,
    max_gap: int = 16,
) -> list[dict[str, Any]]:
    """Link per-frame detections into persistent multi-frame tracklets using IoU + velocity."""
    width, height = frame_size
    diag = math.hypot(width, height)
    tracks: list[dict[str, Any]] = []

    for t, dets in enumerate(per_frame_dets):
        active_indices = [
            idx for idx, tr in enumerate(tracks) if 0 < t - tr["lastFrame"] <= max_gap + 1
        ]
        used_tracks: set[int] = set()
        used_dets: set[int] = set()

        pairs: list[tuple[float, int, int]] = []
        for ti in active_indices:
            tr = tracks[ti]
            dt = t - tr["lastFrame"]
            last_box = tr["lastBox"]
            vx, vy = tr["vel"]
            pred_cx = last_box[0] + 0.5 * last_box[2] + vx * dt
            pred_cy = last_box[1] + 0.5 * last_box[3] + vy * dt
            pred_box = [
                pred_cx - 0.5 * last_box[2],
                pred_cy - 0.5 * last_box[3],
                last_box[2],
                last_box[3],
            ]
            for di, det in enumerate(dets):
                db = det["box"]
                iou = _box_iou_xywh(pred_box, db)
                dcx, dcy = db[0] + 0.5 * db[2], db[1] + 0.5 * db[3]
                dist_norm = math.hypot(dcx - pred_cx, dcy - pred_cy) / max(diag, 1.0)
                area_prev = max(last_box[2] * last_box[3], 1.0)
                area_cur = max(db[2] * db[3], 1.0)
                scale_ratio = min(area_prev, area_cur) / max(area_prev, area_cur)
                max_jump = 0.14 + 0.045 * min(dt, 8)
                if iou < 0.05 and dist_norm > max_jump:
                    continue
                if scale_ratio < 0.16 and iou < 0.15:
                    continue
                cost = (1.0 - iou) + 2.2 * dist_norm + 0.35 * (1.0 - scale_ratio)
                if det["classId"] != tr["classId"]:
                    cost += 0.35
                pairs.append((cost, ti, di))

        pairs.sort(key=lambda item: item[0])
        for cost, ti, di in pairs:
            if cost > 1.55 or ti in used_tracks or di in used_dets:
                continue
            tr = tracks[ti]
            det = dets[di]
            dt = max(1, t - tr["lastFrame"])
            prev_cx = tr["lastBox"][0] + 0.5 * tr["lastBox"][2]
            prev_cy = tr["lastBox"][1] + 0.5 * tr["lastBox"][3]
            cur_cx = det["box"][0] + 0.5 * det["box"][2]
            cur_cy = det["box"][1] + 0.5 * det["box"][3]
            inst_vx = (cur_cx - prev_cx) / dt
            inst_vy = (cur_cy - prev_cy) / dt
            tr["vel"] = (
                0.55 * tr["vel"][0] + 0.45 * inst_vx,
                0.55 * tr["vel"][1] + 0.45 * inst_vy,
            )
            tr["lastBox"] = list(map(float, det["box"]))
            tr["lastFrame"] = t
            tr["frames"][t] = det
            used_tracks.add(ti)
            used_dets.add(di)

        for di, det in enumerate(dets):
            if di in used_dets:
                continue
            tracks.append(
                {
                    "id": len(tracks),
                    "classId": det["classId"],
                    "lastFrame": t,
                    "lastBox": list(map(float, det["box"])),
                    "vel": (0.0, 0.0),
                    "frames": {t: det},
                }
            )

    return tracks


def _interpolate_track_boxes(
    track: dict[str, Any], total_frames: int, frame_size: tuple[int, int]
) -> tuple[list[list[float]], list[bool]]:
    """Fill a tracklet across all 0..total_frames-1 with bidirectional interpolation & damped velocity."""
    width, height = frame_size
    known = sorted(track["frames"].keys())
    detected_flags = [t in track["frames"] for t in range(total_frames)]
    raw_boxes: list[list[float]] = [[0.0, 0.0, 0.0, 0.0] for _ in range(total_frames)]

    for t in known:
        raw_boxes[t] = list(map(float, track["frames"][t]["box"]))

    # Bridge interior missed detection spans (e.g. airborne jump apex).
    for k in range(len(known) - 1):
        t0, t1 = known[k], known[k + 1]
        if t1 - t0 <= 1:
            continue
        b0, b1 = np.array(raw_boxes[t0]), np.array(raw_boxes[t1])
        # Estimate upward/lateral arc velocity if preceding frame exists.
        vy0 = 0.0
        if k > 0 and t0 - known[k - 1] <= 3:
            prev_t = known[k - 1]
            c_prev = raw_boxes[prev_t][1] + 0.5 * raw_boxes[prev_t][3]
            c_0 = b0[1] + 0.5 * b0[3]
            vy0 = (c_0 - c_prev) / max(1, t0 - prev_t)
        gap = t1 - t0
        for t in range(t0 + 1, t1):
            u = (t - t0) / float(gap)
            interp = (1.0 - u) * b0 + u * b1
            # Add ballistic vertical arc offset u*(1-u)*gap*vy0 when jumping upward.
            arc_dy = u * (1.0 - u) * gap * np.clip(vy0, -35.0, 35.0) * 0.55
            interp[1] += arc_dy
            # Slightly widen box during missed-detection span so fast poses stay inside.
            grow = 1.0 + 0.25 * math.sin(math.pi * u)
            cx, cy = interp[0] + 0.5 * interp[2], interp[1] + 0.5 * interp[3]
            bw, bh = interp[2] * grow, interp[3] * grow
            raw_boxes[t] = _clamp_box_float([cx - 0.5 * bw, cy - 0.5 * bh, bw, bh], width, height)

    # Extrapolate before first detection & after last detection with damped velocity.
    first_t = known[0]
    if first_t > 0:
        b_first = list(raw_boxes[first_t])
        vx = vy = 0.0
        if len(known) >= 2 and known[1] - first_t <= 4:
            dt = known[1] - first_t
            b_next = raw_boxes[known[1]]
            vx = ((b_next[0] + 0.5 * b_next[2]) - (b_first[0] + 0.5 * b_first[2])) / dt
            vy = ((b_next[1] + 0.5 * b_next[3]) - (b_first[1] + 0.5 * b_first[3])) / dt
        cx, cy, bw, bh = b_first[0] + 0.5 * b_first[2], b_first[1] + 0.5 * b_first[3], b_first[2], b_first[3]
        for step, t in enumerate(range(first_t - 1, -1, -1), 1):
            damp = 0.82**step
            cx -= vx * damp
            cy -= vy * damp
            raw_boxes[t] = _clamp_box_float([cx - 0.5 * bw, cy - 0.5 * bh, bw, bh], width, height)

    last_t = known[-1]
    if last_t < total_frames - 1:
        b_last = list(raw_boxes[last_t])
        vx = vy = 0.0
        if len(known) >= 2 and last_t - known[-2] <= 4:
            dt = last_t - known[-2]
            b_prev = raw_boxes[known[-2]]
            vx = ((b_last[0] + 0.5 * b_last[2]) - (b_prev[0] + 0.5 * b_prev[2])) / dt
            vy = ((b_last[1] + 0.5 * b_last[3]) - (b_prev[1] + 0.5 * b_prev[3])) / dt
        cx, cy, bw, bh = b_last[0] + 0.5 * b_last[2], b_last[1] + 0.5 * b_last[3], b_last[2], b_last[3]
        for step, t in enumerate(range(last_t + 1, total_frames), 1):
            damp = 0.82**step
            cx += vx * damp
            cy += vy * damp
            raw_boxes[t] = _clamp_box_float([cx - 0.5 * bw, cy - 0.5 * bh, bw, bh], width, height)

    smoothed = [_clamp_box_float(b, width, height) for b in _smooth_boxes_ema(raw_boxes, alpha=0.52)]
    return smoothed, detected_flags


def _compute_motion_saliency_maps(frames_rgb: np.ndarray) -> np.ndarray:
    """Compute per-frame [0, 1] foreground proposal energy from temporal motion + border contrast."""
    n, h, w = frames_rgb.shape[:3]
    scale = min(1.0, 320.0 / max(h, w))
    sh, sw = max(16, round_half_up(h * scale)), max(16, round_half_up(w * scale))
    small = np.stack(
        [cv.resize(frames_rgb[i], (sw, sh), interpolation=cv.INTER_AREA) for i in range(n)],
        axis=0,
    ).astype(np.float32)

    # Border color distribution for static/single-frame saliency.
    ring = _border_ring_mask(sh, sw, max(2, min(sh, sw) // 16))
    maps = np.zeros((n, sh, sw), dtype=np.float32)

    if n >= 2:
        med_bg = np.median(small, axis=0)
        for i in range(n):
            diff_med = np.linalg.norm(small[i] - med_bg, axis=2)
            prev_i = max(0, i - 1)
            next_i = min(n - 1, i + 1)
            diff_adj = 0.5 * (
                np.linalg.norm(small[i] - small[prev_i], axis=2)
                + np.linalg.norm(small[i] - small[next_i], axis=2)
            )
            motion = 0.65 * diff_med + 0.35 * diff_adj
            if float(motion.max()) > 8.0:
                motion /= max(float(np.quantile(motion, 0.995)), 12.0)
            else:
                motion[:] = 0.0
            maps[i] = np.clip(motion, 0.0, 1.0)

    # Combine with Lab border-color contrast so stationary subjects also stand out.
    for i in range(n):
        lab = cv.cvtColor(small[i].astype(np.uint8), cv.COLOR_RGB2LAB).astype(np.float32)
        border_med = np.median(lab[ring], axis=0)
        contrast = np.linalg.norm(lab - border_med, axis=2)
        contrast = np.clip((contrast - 14.0) / max(float(np.quantile(contrast, 0.98)) - 14.0, 15.0), 0.0, 1.0)
        # Mild center/interior prior against UI headers at extreme edges.
        yy = np.linspace(0.0, 1.0, sh, dtype=np.float32)[:, None]
        xx = np.linspace(0.0, 1.0, sw, dtype=np.float32)[None, :]
        interior = np.clip(4.0 * np.minimum(xx, 1.0 - xx), 0.25, 1.0) * np.clip(
            4.0 * np.minimum(yy, 1.0 - yy), 0.25, 1.0
        )
        has_motion = float(maps[i].max()) > 0.25
        combined = (0.72 * maps[i] + 0.28 * contrast * interior) if has_motion else (contrast * interior)
        blurred = cv.GaussianBlur(combined, (5, 5), 1.0)
        maps[i] = np.clip(blurred, 0.0, 1.0)

    return np.stack(
        [cv.resize(maps[i], (w, h), interpolation=cv.INTER_LINEAR) for i in range(n)],
        axis=0,
    )


def _tier_c_propose_dets(
    frames_rgb: np.ndarray,
    motion_maps: np.ndarray,
    *,
    ensemble: MatteEnsemble | None = None,
) -> list[list[dict[str, Any]]]:
    """Tier C: propose candidate boxes from temporal motion + multi-scale saliency tiles."""
    n, h, w = frames_rgb.shape[:3]
    min_area = max(32, int(0.0012 * h * w))
    max_area = int(0.78 * h * w)

    # Optional neural tile scan on keyframes when ensemble is available.
    neural_prior: np.ndarray | None = None
    if ensemble is not None:
        probe_indices = sorted({0, n // 2, n - 1})
        accum = np.zeros((h, w), dtype=np.float32)
        for idx in probe_indices:
            frame = frames_rgb[idx]
            full_p, full_info = ensemble.predict(frame)
            if full_info["confidence"] >= 0.70 and float((full_p >= 0.45).mean()) <= 0.65:
                accum = np.maximum(accum, full_p)
            else:
                # 2x2 + center overlapping tile scan to find small actors in wide scenes.
                tw, th = max(64, int(round(w * 0.58))), max(64, int(round(h * 0.58)))
                offsets = [
                    (0, 0),
                    (w - tw, 0),
                    (0, h - th),
                    (w - tw, h - th),
                    ((w - tw) // 2, (h - th) // 2),
                ]
                for ox, oy in offsets:
                    tile = frame[oy : oy + th, ox : ox + tw]
                    tp, tinfo = ensemble.predict(tile)
                    if tinfo["confidence"] >= 0.55 and float((tp >= 0.5).mean()) <= 0.65:
                        accum[oy : oy + th, ox : ox + tw] = np.maximum(
                            accum[oy : oy + th, ox : ox + tw], tp
                        )
        if float(accum.max()) >= 0.45:
            neural_prior = accum

    per_frame: list[list[dict[str, Any]]] = []
    kernel = cv.getStructuringElement(cv.MORPH_ELLIPSE, (7, 7))
    for i in range(n):
        energy = motion_maps[i]
        if neural_prior is not None:
            has_motion = float(energy.max()) > 0.30
            energy = (0.55 * energy + 0.45 * neural_prior) if has_motion else (0.25 * energy + 0.75 * neural_prior)
        q = float(np.quantile(energy, 0.90))
        thresh = max(0.28, min(0.65, q))
        binary = (energy >= thresh).astype(np.uint8)
        binary = cv.morphologyEx(binary, cv.MORPH_CLOSE, kernel)
        binary = cv.morphologyEx(binary, cv.MORPH_OPEN, np.ones((3, 3), np.uint8))
        n_cc, _, stats, _ = cv.connectedComponentsWithStats(binary, connectivity=8)
        dets: list[dict[str, Any]] = []
        for label in range(1, n_cc):
            x, y, bw, bh, area = (int(v) for v in stats[label])
            if area < min_area or bw * bh > max_area or bw < 6 or bh < 6:
                continue
            score = float(energy[y : y + bh, x : x + bw].mean())
            dets.append({"box": [x, y, bw, bh], "score": round(score, 4), "classId": 0})
        dets.sort(key=lambda d: d["score"] * math.sqrt(d["box"][2] * d["box"][3]), reverse=True)
        per_frame.append(dets[:6])
    return per_frame


def _select_target_track(
    tracks: list[dict[str, Any]],
    total_frames: int,
    frame_size: tuple[int, int],
    *,
    roi: tuple[int, int, int, int] | None,
    seed_px: tuple[float, float] | None,
    actor_index: int | None,
    sort_by: str = "x",
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Select target actor tracklet and return (selected_track, competing_tracks)."""
    width, height = frame_size
    diag = math.hypot(width, height)
    min_hits = 1 if total_frames <= 3 else max(1, min(2, total_frames // 4))
    viable = [tr for tr in tracks if len(tr["frames"]) >= min_hits]
    if not viable:
        viable = tracks

    def track_summary(tr: dict[str, Any]) -> dict[str, float]:
        boxes = [d["box"] for d in tr["frames"].values()]
        scores = [d["score"] for d in tr["frames"].values()]
        med_cx = float(np.median([b[0] + 0.5 * b[2] for b in boxes]))
        med_cy = float(np.median([b[1] + 0.5 * b[3] for b in boxes]))
        med_area = float(np.median([b[2] * b[3] for b in boxes]))
        mean_score = float(np.mean(scores))
        persistence = len(tr["frames"]) / float(max(1, total_frames))
        centrality = 1.0 - 0.45 * (
            abs(med_cx / width - 0.5) + abs(med_cy / height - 0.5)
        )
        return {
            "cx": med_cx,
            "cy": med_cy,
            "area": med_area,
            "score": mean_score,
            "persistence": persistence,
            "autoRank": mean_score * math.sqrt(med_area / max(1.0, width * height)) * (0.35 + 0.65 * persistence) * centrality,
        }

    summaries = {tr["id"]: track_summary(tr) for tr in viable}

    if roi is not None:
        rx, ry, rw, rh = roi
        rcx, rcy = rx + 0.5 * rw, ry + 0.5 * rh

        def roi_rank(tr: dict[str, Any]) -> float:
            first_t = min(tr["frames"].keys())
            b = tr["frames"][first_t]["box"]
            iou = _box_iou_xywh(roi, b)
            dist = math.hypot((b[0] + 0.5 * b[2]) - rcx, (b[1] + 0.5 * b[3]) - rcy) / max(diag, 1.0)
            return 2.0 * iou - dist + 0.2 * summaries[tr["id"]]["persistence"]

        chosen = max(viable, key=roi_rank)
    elif seed_px is not None:
        sx, sy = seed_px

        def seed_rank(tr: dict[str, Any]) -> float:
            dists = []
            contains = 0.0
            for d in tr["frames"].values():
                bx, by, bw, bh = d["box"]
                dists.append(math.hypot((bx + 0.5 * bw) - sx, (by + 0.5 * bh) - sy) / max(diag, 1.0))
                if bx <= sx <= bx + bw and by <= sy <= by + bh:
                    contains += 1.0
            contain_rate = contains / len(dists)
            return 1.2 * contain_rate - float(np.min(dists)) + 0.25 * summaries[tr["id"]]["score"]

        chosen = max(viable, key=seed_rank)
    elif actor_index is not None:
        # Filter to distinct prominent actors before indexing (suppress tiny background props/birds).
        best_auto = max(summaries[tr["id"]]["autoRank"] for tr in viable)
        prominent = [
            tr
            for tr in viable
            if summaries[tr["id"]]["autoRank"] >= 0.22 * best_auto
            and summaries[tr["id"]]["persistence"] >= min(0.25, 1.0 / max(1, total_frames))
        ]
        if not prominent:
            prominent = viable
        if sort_by == "area":
            prominent.sort(key=lambda tr: summaries[tr["id"]]["area"], reverse=True)
        elif sort_by == "score":
            prominent.sort(key=lambda tr: summaries[tr["id"]]["score"], reverse=True)
        else:
            prominent.sort(key=lambda tr: summaries[tr["id"]]["cx"])
        idx = actor_index if actor_index >= 0 else len(prominent) + actor_index
        require(
            0 <= idx < len(prominent),
            f"actorIndex {actor_index} out of range for {len(prominent)} detected actor(s)",
        )
        chosen = prominent[idx]
    else:
        chosen = max(viable, key=lambda tr: summaries[tr["id"]]["autoRank"])

    chosen_sum = summaries[chosen["id"]]
    competing = [
        tr
        for tr in viable
        if tr["id"] != chosen["id"]
        and summaries[tr["id"]]["autoRank"] >= 0.18 * chosen_sum["autoRank"]
    ]
    return chosen, competing


def localize_and_track(
    frames: np.ndarray,
    spec: dict[str, Any],
    *,
    detector: YoloxDetector | None = None,
    ensemble: MatteEnsemble | None = None,
) -> dict[str, Any]:
    """3-Tier Subject Localization & Multi-Frame ROI Tracking."""
    rgba = _ensure_rgba_frames(frames)
    n, h, w = rgba.shape[:3]
    frames_rgb = rgba[..., :3]

    roi = _box_xywh(spec["roi"], w, h, "roi") if "roi" in spec and spec["roi"] is not None else None
    seed_norm = _norm_point(spec["seed"], "seed") if "seed" in spec and spec["seed"] is not None else None
    seed_px = (seed_norm[0] * (w - 1), seed_norm[1] * (h - 1)) if seed_norm is not None else None
    actor_index = spec.get("actorIndex")
    if actor_index is not None:
        require(type(actor_index) is int and -64 <= actor_index <= 64, "Invalid actorIndex")
    sort_by = str(spec.get("sortBy", "x"))
    require(sort_by in ("x", "area", "score"), f"Invalid sortBy {sort_by!r}")
    track_roi = bool(spec.get("trackRoi", True))

    motion_maps = _compute_motion_saliency_maps(frames_rgb)

    # Tier A static ROI shortcut when caller explicitly disables tracking on a given roi.
    if roi is not None and not track_roi:
        fixed = [float(v) for v in roi]
        return {
            "tier": "A:static-roi",
            "targetBoxes": [list(fixed) for _ in range(n)],
            "detectedFlags": [True for _ in range(n)],
            "competingBoxes": [[] for _ in range(n)],
            "motionMaps": motion_maps,
            "trackCount": 1,
        }

    # Tier B: YOLOX ONNX detector across frames.
    tracks: list[dict[str, Any]] = []
    tier_used = ""
    if detector is not None:
        per_frame = [detector.detect(frames_rgb[i]) for i in range(n)]
        if not any(per_frame) and detector.allowed_classes is not None:
            # Automatic class widening when stylized subjects map to non-person COCO classes.
            per_frame = [detector.detect(frames_rgb[i], allowed_classes=None) for i in range(n)]
        if any(per_frame):
            tracks = _link_detector_tracklets(per_frame, (w, h), max_gap=max(12, n // 2))
            if roi is not None:
                # Keep detector track only if one actually overlaps the caller's initial ROI hint.
                best_iou = max(
                    _box_iou_xywh(roi, tr["frames"][min(tr["frames"])]["box"]) for tr in tracks
                )
                if best_iou < 0.15:
                    tracks = []
            if tracks:
                tier_used = "A+B:hinted-detector" if (roi or seed_px or actor_index is not None) else "B:yolox-detector"

    # Tier A dynamic ROI tracking (via motion-weighted optical flow + motion centroid) when roi given without detector.
    if not tracks and roi is not None:
        boxes = [list(map(float, roi))]
        prev_gray = cv.cvtColor(frames_rgb[0], cv.COLOR_RGB2GRAY)
        bx, by, bw, bh = map(float, roi)
        vx, vy = 0.0, 0.0
        for i in range(1, n):
            cur_gray = cv.cvtColor(frames_rgb[i], cv.COLOR_RGB2GRAY)
            # Expand search window around velocity-predicted box so fast jumps stay in view.
            pad_sx, pad_sy = max(12, int(0.45 * bw)), max(12, int(0.45 * bh))
            sx0 = max(0, round_half_up(bx + vx) - pad_sx)
            sy0 = max(0, round_half_up(by + vy) - pad_sy)
            sx1 = min(w, round_half_up(bx + vx + bw) + pad_sx)
            sy1 = min(h, round_half_up(by + vy + bh) + pad_sy)

            dx_move, dy_move = vx, vy
            moved = False
            m_win = motion_maps[i, sy0:sy1, sx0:sx1]
            if m_win.size > 0 and float(m_win.max()) > 0.32:
                active = m_win >= max(0.30, 0.55 * float(m_win.max()))
                if int(active.sum()) >= 16:
                    ys, xs = np.nonzero(active)
                    w_act = m_win[ys, xs]
                    mcx = sx0 + float(np.sum(xs * w_act) / np.sum(w_act))
                    mcy = sy0 + float(np.sum(ys * w_act) / np.sum(w_act))
                    dx_move = mcx - (bx + 0.5 * bw)
                    dy_move = mcy - (by + 0.5 * bh)
                    moved = True

            if not moved:
                x0, y0 = max(0, int(bx)), max(0, int(by))
                x1, y1 = min(w, int(bx + bw)), min(h, int(by + bh))
                pts = cv.goodFeaturesToTrack(
                    prev_gray[y0:y1, x0:x1], maxCorners=64, qualityLevel=0.04, minDistance=3
                )
                if pts is not None and len(pts) >= 4:
                    pts[:, 0, 0] += x0
                    pts[:, 0, 1] += y0
                    nxt, st, _ = cv.calcOpticalFlowPyrLK(prev_gray, cur_gray, pts, None)
                    valid = st.ravel() > 0
                    if int(valid.sum()) >= 3:
                        deltas = nxt[valid, 0] - pts[valid, 0]
                        mags = np.linalg.norm(deltas, axis=1)
                        moving = mags > 0.75
                        chosen_d = deltas[moving] if int(moving.sum()) >= 3 else deltas
                        dx_move = float(np.median(chosen_d[:, 0]))
                        dy_move = float(np.median(chosen_d[:, 1]))

            vx = 0.45 * vx + 0.55 * dx_move
            vy = 0.45 * vy + 0.55 * dy_move
            clamped = _clamp_box_float([bx + dx_move, by + dy_move, bw, bh], w, h)
            bx, by, bw, bh = clamped
            boxes.append(clamped)
            prev_gray = cur_gray
        return {
            "tier": "A:roi-flow-track",
            "targetBoxes": _smooth_boxes_ema(boxes, alpha=0.65),
            "detectedFlags": [i == 0 for i in range(n)],
            "competingBoxes": [[] for _ in range(n)],
            "motionMaps": motion_maps,
            "trackCount": 1,
        }

    # Tier C: Temporal Motion + Multi-Scale Saliency Tile Proposal Fallback.
    if not tracks:
        tier_c_dets = _tier_c_propose_dets(frames_rgb, motion_maps, ensemble=ensemble)
        if any(tier_c_dets):
            tracks = _link_detector_tracklets(tier_c_dets, (w, h), max_gap=max(12, n))
            tier_used = "A+C:hinted-motion-saliency" if (seed_px or actor_index is not None) else "C:motion-saliency"

    if not tracks:
        # Last-resort centered window (around seed if provided, else full frame center).
        cx, cy = seed_px if seed_px is not None else (0.5 * w, 0.5 * h)
        bw, bh = 0.55 * w, 0.65 * h
        fallback_box = _clamp_box_float([cx - 0.5 * bw, cy - 0.5 * bh, bw, bh], w, h)
        return {
            "tier": "C:full-window-fallback",
            "targetBoxes": [list(fallback_box) for _ in range(n)],
            "detectedFlags": [False for _ in range(n)],
            "competingBoxes": [[] for _ in range(n)],
            "motionMaps": motion_maps,
            "trackCount": 0,
        }

    chosen, competing = _select_target_track(
        tracks,
        n,
        (w, h),
        roi=roi,
        seed_px=seed_px,
        actor_index=actor_index,
        sort_by=sort_by,
    )
    target_boxes, detected_flags = _interpolate_track_boxes(chosen, n, (w, h))
    competing_per_frame: list[list[list[float]]] = [[] for _ in range(n)]
    for comp in competing:
        c_boxes, _ = _interpolate_track_boxes(comp, n, (w, h))
        for i in range(n):
            competing_per_frame[i].append(c_boxes[i])

    return {
        "tier": tier_used,
        "targetBoxes": target_boxes,
        "detectedFlags": detected_flags,
        "competingBoxes": competing_per_frame,
        "motionMaps": motion_maps,
        "trackCount": len(tracks),
        "selectedClassId": int(chosen["classId"]),
    }


def compute_context_crop(
    box: Sequence[float],
    frame_size: tuple[int, int],
    *,
    pad: float = 1.85,
    min_ratio: float = 0.28,
    competing_boxes: Sequence[Sequence[float]] = (),
) -> list[int]:
    """Compute context-padded [x, y, w, h] crop around target box, respecting neighbor actors."""
    width, height = frame_size
    bx, by, bw, bh = map(float, box)
    cx, cy = bx + 0.5 * bw, by + 0.5 * bh

    min_side = min(float(min(width, height)), max(96.0, round(min(width, height) * min_ratio)))
    if competing_boxes:
        # In multi-character scenes, avoid inflating crop far beyond pad * box into sibling actors.
        min_side = min(min_side, max(bw, bh) * pad)

    cw = min(float(width), max(bw * pad, bh * 0.95, min_side))
    ch = min(float(height), max(bh * pad, bw * 0.95, min_side))

    x0 = cx - 0.5 * cw
    y0 = cy - 0.5 * ch
    x1 = cx + 0.5 * cw
    y1 = cy + 0.5 * ch

    # Gently trim excess padding on any side where a neighboring actor stands right next door,
    # while keeping at least prop_margin px outside the target box for drumsticks/banjos/hats.
    prop_margin_x = max(18.0, 0.26 * bw)
    prop_margin_y = max(18.0, 0.22 * bh)
    for cb in competing_boxes:
        cbx, cby, cbw, cbh = map(float, cb)
        if _box_iou_xywh(box, cb) > 0.45:
            continue
        v_overlap = min(by + bh, cby + cbh) - max(by, cby)
        if v_overlap > 0.25 * min(bh, cbh):
            ccx = cbx + 0.5 * cbw
            if ccx > cx and cbx > bx:
                mid_right = max(bx + bw + prop_margin_x, 0.5 * (bx + bw + cbx) + 12.0)
                x1 = min(x1, mid_right)
            elif ccx < cx and cbx + cbw < bx + bw:
                mid_left = min(bx - prop_margin_x, 0.5 * (cbx + cbw + bx) - 12.0)
                x0 = max(x0, mid_left)

    # Shift inside image bounds while preserving crop dimensions where possible.
    span_w = min(float(width), max(16.0, x1 - x0))
    span_h = min(float(height), max(16.0, y1 - y0))
    if x0 < 0.0:
        x0, x1 = 0.0, span_w
    elif x1 > width:
        x0, x1 = float(width) - span_w, float(width)
    if y0 < 0.0:
        y0, y1 = 0.0, span_h
    elif y1 > height:
        y0, y1 = float(height) - span_h, float(height)

    ix0 = max(0, min(width - 8, round_half_up(x0)))
    iy0 = max(0, min(height - 8, round_half_up(y0)))
    ix1 = max(ix0 + 8, min(width, round_half_up(x1)))
    iy1 = max(iy0 + 8, min(height, round_half_up(y1)))
    return [ix0, iy0, ix1 - ix0, iy1 - iy0]


# --------------------------------------------------------------------------- Matte Refinement & Hygiene


def filter_subject_components(
    prob: np.ndarray,
    target_box_in_crop: Sequence[float],
    *,
    competing_boxes_in_crop: Sequence[Sequence[float]] = (),
    seed_in_crop: Sequence[float] | None = None,
    prev_mask_in_crop: np.ndarray | None = None,
    core_hi: float = 0.50,
    core_lo: float = 0.16,
    prop_radius_ratio: float = 0.14,
    max_prop_area_ratio: float = 0.42,
    min_prop_area: int = 10,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Retain the target actor + nearby held props while rejecting background & sibling intruders."""
    p = np.clip(np.asarray(prob, dtype=np.float32), 0.0, 1.0).copy()
    h, w = p.shape
    bx, by, bw, bh = map(float, target_box_in_crop)
    tcx, tcy = bx + 0.5 * bw, by + 0.5 * bh

    # 1. Attenuate regions owned by competing sibling actors outside our target actor's core.
    if competing_boxes_in_crop:
        yy = np.arange(h, dtype=np.float32)[:, None]
        xx = np.arange(w, dtype=np.float32)[None, :]
        dist_target = np.hypot((xx - tcx) / max(0.5 * bw, 8.0), (yy - tcy) / max(0.5 * bh, 8.0))
        rival_mask = np.zeros((h, w), dtype=bool)
        guard_x0, guard_y0 = bx - 0.06 * bw, by - 0.06 * bh
        guard_x1, guard_y1 = bx + 1.06 * bw, by + 1.06 * bh
        in_guard = (xx >= guard_x0) & (xx <= guard_x1) & (yy >= guard_y0) & (yy <= guard_y1)
        for cb in competing_boxes_in_crop:
            cbx, cby, cbw, cbh = map(float, cb)
            ccx, ccy = cbx + 0.5 * cbw, cby + 0.5 * cbh
            in_rival = (
                (xx >= cbx - 0.08 * cbw)
                & (xx <= cbx + 1.08 * cbw)
                & (yy >= cby - 0.08 * cbh)
                & (yy <= cby + 1.08 * cbh)
            )
            dist_rival = np.hypot((xx - ccx) / max(0.5 * cbw, 8.0), (yy - ccy) / max(0.5 * cbh, 8.0))
            rival_mask |= in_rival & (~in_guard) & (dist_rival < dist_target)
        if np.any(rival_mask):
            soft_keep = cv.GaussianBlur((~rival_mask).astype(np.float32), (5, 5), 1.2)
            p *= soft_keep

    peak = float(p.max())
    if peak < core_lo:
        return np.zeros_like(p), {"keptComponents": 0, "rejectedComponents": 0, "propComponents": 0}

    eff_hi = min(float(core_hi), max(float(core_lo) + 0.05, 0.72 * peak))
    low_mask = (p >= core_lo).astype(np.uint8)
    n_cc, labels, stats, centroids = cv.connectedComponentsWithStats(low_mask, connectivity=8)
    if n_cc <= 1:
        return np.zeros_like(p), {"keptComponents": 0, "rejectedComponents": 0, "propComponents": 0}

    tx0 = max(0, min(w - 1, round_half_up(bx)))
    ty0 = max(0, min(h - 1, round_half_up(by)))
    tx1 = max(tx0 + 1, min(w, round_half_up(bx + bw)))
    ty1 = max(ty0 + 1, min(h, round_half_up(by + bh)))
    target_rect_mask = np.zeros((h, w), dtype=bool)
    target_rect_mask[ty0:ty1, tx0:tx1] = True

    comp_scores: dict[int, float] = {}
    comp_peaks: dict[int, float] = {}
    comp_areas: dict[int, int] = {}
    comp_touches_off_border: dict[int, bool] = {}
    diag = max(math.hypot(w, h), 1.0)

    for label in range(1, n_cc):
        x, y, cw, ch, area = (int(v) for v in stats[label])
        if area < 4:
            continue
        cmask = labels == label
        cpeak = float(p[cmask].max())
        if cpeak < eff_hi:
            continue
        comp_peaks[label] = cpeak
        comp_areas[label] = area

        # Check if component touches outer crop boundary far outside the target actor box.
        touches_left = x == 0 and bx > 8
        touches_right = (x + cw >= w) and (bx + bw < w - 8)
        touches_top = y == 0 and by > 8
        touches_bottom = (y + ch >= h) and (by + bh < h - 8)
        off_border = touches_left or touches_right or touches_top or touches_bottom
        comp_touches_off_border[label] = off_border

        overlap_px = int((cmask & target_rect_mask).sum())
        overlap_share = overlap_px / float(max(area, 1))
        target_cover = overlap_px / float(max((tx1 - tx0) * (ty1 - ty0), 1))
        ccx, ccy = float(centroids[label][0]), float(centroids[label][1])
        dist_center = math.hypot(ccx - tcx, ccy - tcy) / diag

        score = (
            1.8 * overlap_share
            + 2.4 * min(target_cover * 3.0, 1.0)
            + 0.8 * cpeak
            + 0.5 * min(area / max(float(bw * bh * 0.35), 16.0), 1.2)
            - 1.4 * dist_center
        )
        if seed_in_crop is not None:
            sx, sy = float(seed_in_crop[0]), float(seed_in_crop[1])
            isx, isy = round_half_up(sx), round_half_up(sy)
            if 0 <= isx < w and 0 <= isy < h and cmask[isy, isx]:
                score += 2.2
            score -= 0.9 * (math.hypot(ccx - sx, ccy - sy) / diag)
        if prev_mask_in_crop is not None and prev_mask_in_crop.shape == (h, w):
            prev_ov = int((cmask & prev_mask_in_crop).sum()) / float(max(area, 1))
            score += 0.9 * prev_ov
        if off_border and overlap_share < 0.25:
            score -= 2.0
        comp_scores[label] = score

    if not comp_scores:
        return np.zeros_like(p), {"keptComponents": 0, "rejectedComponents": n_cc - 1, "propComponents": 0}

    primary_label = max(comp_scores, key=lambda k: comp_scores[k])
    primary_area = comp_areas[primary_label]
    kept_labels: set[int] = {primary_label}

    # Also retain split core body parts (e.g. torso & legs separated by dark belt/desk inside target box).
    for label, area in comp_areas.items():
        if label == primary_label or comp_touches_off_border[label]:
            continue
        cmask = labels == label
        inside_share = int((cmask & target_rect_mask).sum()) / float(max(area, 1))
        if inside_share >= 0.65 and area >= max(16, int(0.035 * primary_area)):
            kept_labels.add(label)

    actor_mask = np.isin(labels, list(kept_labels))

    # Attach nearby high-confidence held-prop components (drumsticks, floating scarf tips, detached hats).
    prop_radius = max(6, round_half_up(prop_radius_ratio * math.hypot(bw, bh)))
    ksize = 2 * prop_radius + 1
    halo = cv.dilate(actor_mask.astype(np.uint8), np.ones((ksize, ksize), np.uint8)) > 0
    prop_count = 0
    for label, area in comp_areas.items():
        if label in kept_labels:
            continue
        if comp_touches_off_border[label]:
            continue
        if area < min_prop_area or area > max_prop_area_ratio * max(primary_area, 32):
            continue
        cmask = labels == label
        if np.any(cmask & halo) and comp_peaks[label] >= eff_hi:
            kept_labels.add(label)
            prop_count += 1

    final_keep = np.isin(labels, list(kept_labels)).astype(np.uint8)
    # Dilate by 2px + smooth so natural sub-pixel anti-aliased edges around kept silhouettes survive intact.
    soft_gate = cv.dilate(final_keep, np.ones((3, 3), np.uint8), iterations=1).astype(np.float32)
    soft_gate = cv.GaussianBlur(soft_gate, (3, 3), 0.7)
    soft_gate = np.where(final_keep > 0, 1.0, soft_gate)
    refined = (p * soft_gate).astype(np.float32)
    refined[refined < 0.015] = 0.0

    return refined, {
        "keptComponents": len(kept_labels),
        "propComponents": prop_count,
        "rejectedComponents": max(0, (n_cc - 1) - len(kept_labels)),
    }


def temporal_alpha_hysteresis(
    alphas: Sequence[np.ndarray],
    *,
    raw_frames: Sequence[np.ndarray] | None = None,
    band: tuple[float, float] = (0.38, 0.62),
    max_step: float = 0.25,
    raw_tolerance: int = 18,
    loop: bool = False,
) -> list[np.ndarray]:
    """Suppress 1-frame background flicker without smearing fast moving limbs.

    Combines motion-gated 3-frame temporal median stabilization on static source
    pixels with Forge's Schmitt-trigger coverage hysteresis.
    """
    lo, hi = float(band[0]), float(band[1])
    require(0.0 <= lo < hi <= 1.0 and max_step > 0.0, "Invalid hysteresis band or max_step")
    if not alphas:
        return []

    def to_float01(plane: np.ndarray) -> np.ndarray:
        a = np.asarray(plane)
        if a.ndim == 3 and a.shape[2] == 4:
            a = a[..., 3]
        if a.dtype == np.uint8:
            return a.astype(np.float32) / 255.0
        return np.clip(a.astype(np.float32), 0.0, 1.0)

    planes = [to_float01(a) for a in alphas]
    n = len(planes)
    if n == 1:
        return [planes[0].copy()]

    # Step 1: Suppress isolated 1-frame impulses where neighbors agree on static source RGB.
    still_masks: list[np.ndarray] | None = None
    if raw_frames is not None and len(raw_frames) == n:
        rgb_list = [np.asarray(f)[..., :3].astype(np.int16) for f in raw_frames]
        still_masks = [np.zeros(planes[0].shape, dtype=bool)]
        for i in range(1, n):
            still_masks.append(np.max(np.abs(rgb_list[i] - rgb_list[i - 1]), axis=2) <= raw_tolerance)

    if n >= 3:
        stabilized: list[np.ndarray] = []
        for i in range(n):
            if not loop and (i == 0 or i == n - 1):
                stabilized.append(planes[i].copy())
                continue
            ip = (i - 1) % n
            inext = (i + 1) % n
            neighbor_mean = 0.5 * (planes[ip] + planes[inext])
            isolated_impulse = (np.abs(planes[ip] - planes[inext]) <= 0.14) & (
                np.abs(planes[i] - neighbor_mean) > 0.14
            )
            if still_masks is not None:
                still_3 = still_masks[i] & (
                    still_masks[inext] if inext > 0 else np.ones_like(still_masks[i])
                )
                out_p = np.where(still_3 & isolated_impulse, neighbor_mean, planes[i]).astype(np.float32)
            else:
                out_p = np.where(
                    isolated_impulse, 0.5 * planes[i] + 0.5 * neighbor_mean, planes[i]
                ).astype(np.float32)
            stabilized.append(out_p)
        planes = stabilized

    # Step 2: Forge Schmitt-trigger hysteresis pass (tight hold step inside band, instant jump across band).
    band_step = min(max_step, max(0.02, 0.32 * (hi - lo)))
    step = math.floor(band_step * 255.0 + 1e-6) / 255.0
    still_step = math.floor(min(band_step, 0.04) * 255.0 + 1e-6) / 255.0

    def causal_pass(
        seq: Sequence[np.ndarray],
        prev: np.ndarray,
        state: np.ndarray,
        stills: Sequence[np.ndarray] | None,
    ) -> tuple[list[np.ndarray], np.ndarray]:
        out: list[np.ndarray] = []
        for idx_s, a in enumerate(seq):
            decided = np.where(a >= hi, True, np.where(a <= lo, False, state))
            # Tight still_step applies ONLY when both prev and current alpha hover inside (lo, hi);
            # a sharp pose drop from solid foreground (>= hi) into (< 0.50) must never be held opaque!
            both_in_band = (prev > lo) & (prev < hi) & (a > lo) & (a < hi)
            if stills is not None:
                cur_step = np.where(stills[idx_s] & both_in_band, still_step, max_step)
            else:
                cur_step = np.where(both_in_band, step, max_step)
            held = np.clip(a, prev - cur_step, prev + cur_step)
            sharp_pose_drop = (prev >= hi) & (a < 0.48)
            res = np.where((decided == state) & (~sharp_pose_drop), held, a)
            res = np.where(a <= 0.0, 0.0, res).astype(np.float32)
            out.append(res)
            prev, state = res, decided
        return out, state

    first = planes[0]
    init_state = first >= 0.5
    if loop:
        warm, end_state = causal_pass(planes, first, init_state, still_masks)
        filtered, _ = causal_pass(planes, warm[-1], end_state, still_masks)
    else:
        tail_stills = still_masks[1:] if still_masks is not None else None
        tail, _ = causal_pass(planes[1:], first, init_state, tail_stills)
        filtered = [first.copy(), *tail]
    return filtered


def alpha_hygiene_rgba(
    rgba: np.ndarray,
    *,
    floor: int = HYGIENE_FLOOR,
    solid_min: int = SOLID_ALPHA_THRESHOLD,
    attach_radius: int = 2,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Clear invisible alpha <= floor, remove detached low-alpha islands, and zero RGB at alpha==0."""
    out = np.asarray(rgba, dtype=np.uint8).copy()
    require(out.ndim == 3 and out.shape[2] == 4, "Expected RGBA uint8 image")
    alpha = out[..., 3]

    floor_mask = (alpha > 0) & (alpha <= floor)
    floor_px = int(floor_mask.sum())
    removed = floor_mask.copy()

    visible = (alpha > 0) & (~removed)
    detached_px = 0
    detached_comps = 0
    if attach_radius >= 0 and np.any(visible):
        n_cc, labels, _, _ = cv.connectedComponentsWithStats(visible.astype(np.uint8), connectivity=8)
        if n_cc > 1:
            solid = (visible & (alpha >= solid_min)).astype(np.uint8)
            if attach_radius > 0:
                k = 2 * attach_radius + 1
                anchored_zone = cv.dilate(solid, np.ones((k, k), np.uint8)) > 0
            else:
                anchored_zone = solid > 0
            anchored_ids = np.zeros(n_cc, dtype=bool)
            anchored_ids[0] = True
            anchored_ids[labels[anchored_zone]] = True
            detached = (~anchored_ids[labels]) & visible
            detached_px = int(detached.sum())
            detached_comps = int((~anchored_ids).sum())
            removed |= detached

    out[removed] = 0
    out[out[..., 3] == 0] = 0
    return out, {
        "floor": int(floor),
        "floorPx": floor_px,
        "detachedPx": detached_px,
        "detachedComponents": detached_comps,
    }


def decontaminate_rgba(
    rgb: np.ndarray,
    alpha: np.ndarray,
    *,
    bg_radius: int = 14,
    fg_radius: int = 9,
    hygiene_floor: int = HYGIENE_FLOOR,
    solid_min: int = SOLID_ALPHA_THRESHOLD,
    attach_radius: int = 2,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Local background color unmixing + interior foreground stabilization + alpha hygiene."""
    col = np.asarray(rgb)
    require(col.dtype == np.uint8 and col.ndim == 3 and col.shape[2] == 3, "Expected uint8 RGB")
    a = np.asarray(alpha, dtype=np.float32)
    if a.max() > 1.001:
        a = a / 255.0
    a = np.clip(a, 0.0, 1.0)
    require(a.shape == col.shape[:2], "Alpha shape mismatch")

    c_float = col.astype(np.float32)
    bg_mask = a <= 0.02
    fg_core = a >= 0.94
    if int(fg_core.sum()) > 24:
        eroded = cv.erode(fg_core.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        if np.any(eroded):
            fg_core = eroded

    out_rgb = c_float.copy()
    edge = (a > float(hygiene_floor) / 255.0) & (a < 0.98)
    edge_px = int(edge.sum())

    if edge_px > 0 and np.any(bg_mask):
        global_bg = np.median(c_float[bg_mask], axis=0).astype(np.float32)
        # Coarse-to-fine local background estimate B(x, y) around the silhouette boundary.
        bg_coarse = _box_mean_masked(c_float, bg_mask, max(bg_radius * 2, 24), global_bg)
        ksize_bg = (2 * bg_radius + 1, 2 * bg_radius + 1)
        bg_count = cv.boxFilter(
            bg_mask.astype(np.float32), -1, ksize_bg, normalize=False, borderType=cv.BORDER_REPLICATE
        )
        local_bg = np.empty_like(c_float)
        for ch in range(3):
            num = cv.boxFilter(
                np.where(bg_mask, c_float[..., ch], 0.0).astype(np.float32),
                -1,
                ksize_bg,
                normalize=False,
                borderType=cv.BORDER_REPLICATE,
            )
            local_bg[..., ch] = np.where(bg_count > 1.5, num / np.maximum(bg_count, 1.0), bg_coarse[..., ch])

        a_edge = a[edge, None]
        # Linear foreground unmixing F = (C - (1 - a) * B) / max(a, 0.20), capped to avoid codec overshoot.
        unmixed = (c_float[edge] - (1.0 - a_edge) * local_bg[edge]) / np.maximum(a_edge, 0.22)
        unmixed = np.clip(unmixed, 0.0, 255.0)

        if np.any(fg_core):
            global_fg = np.median(c_float[fg_core], axis=0).astype(np.float32)
            fg_coarse = _box_mean_masked(c_float, fg_core, max(fg_radius * 2, 20), global_fg)
            ksize_fg = (2 * fg_radius + 1, 2 * fg_radius + 1)
            fg_count = cv.boxFilter(
                fg_core.astype(np.float32), -1, ksize_fg, normalize=False, borderType=cv.BORDER_REPLICATE
            )
            local_fg = np.empty_like(c_float)
            for ch in range(3):
                num = cv.boxFilter(
                    np.where(fg_core, c_float[..., ch], 0.0).astype(np.float32),
                    -1,
                    ksize_fg,
                    normalize=False,
                    borderType=cv.BORDER_REPLICATE,
                )
                local_fg[..., ch] = np.where(
                    fg_count > 1.0, num / np.maximum(fg_count, 1.0), fg_coarse[..., ch]
                )
            has_near_fg = (fg_count[edge, None] > 0.5).astype(np.float32)
            # Low-alpha rim pixels lean gently toward local interior color so bright neon/sepia haze disappears.
            w_ref = np.clip(1.0 - a_edge / 0.42, 0.0, 0.65) * has_near_fg
            unmixed = (1.0 - w_ref) * unmixed + w_ref * local_fg[edge]

        out_rgb[edge] = np.clip(unmixed, 0.0, 255.0)

    alpha_u8 = np.rint(a * 255.0).astype(np.uint8)
    rgba = np.dstack([np.rint(out_rgb).astype(np.uint8), alpha_u8])
    rgba, hygiene = alpha_hygiene_rgba(
        rgba, floor=hygiene_floor, solid_min=solid_min, attach_radius=attach_radius
    )
    return rgba, {"decontaminatedEdgePx": edge_px, **hygiene}


# --------------------------------------------------------------------------- Registration, Anchors & Locking


def _ground_row(mask: np.ndarray, min_run: int = 3) -> int:
    rows = np.flatnonzero(mask.sum(axis=1) >= max(1, min_run))
    if rows.size == 0:
        rows = np.flatnonzero(mask.any(axis=1))
    return int(rows[-1]) + 1


def _hip_x(mask: np.ndarray, ground: float, height: float) -> float | None:
    first = max(0, round_half_up(ground - 0.55 * height))
    last = min(mask.shape[0], round_half_up(ground - 0.25 * height))
    centres: list[float] = []
    for row in mask[first:last]:
        edges = np.diff(np.concatenate(([0], row.astype(np.int8), [0])))
        starts = np.flatnonzero(edges == 1)
        ends = np.flatnonzero(edges == -1)
        if starts.size:
            widest = int(np.argmax(ends - starts))
            centres.append(0.5 * (float(starts[widest]) + float(ends[widest])))
    return float(np.median(centres)) if centres else None


def anchor_from_alpha(
    alpha: np.ndarray, mode: str = "stance", *, min_run: int = 3
) -> tuple[float, float] | None:
    """Compute continuous-pixel subject anchor (stance, feet, hip, centroid, center)."""
    require(mode in ANCHOR_MODES, f"Unknown anchor mode {mode!r}")
    plane = np.asarray(alpha)
    if plane.ndim == 3 and plane.shape[2] == 4:
        plane = plane[..., 3]
    mask = plane > CONTOUR_ALPHA_THRESHOLD
    if not np.any(mask):
        mask = plane > ALPHA_GEOMETRY_THRESHOLD
        if not np.any(mask):
            return None

    rows = np.flatnonzero(mask.any(axis=1))
    cols = np.flatnonzero(mask.any(axis=0))
    x0, y0, x1, y1 = int(cols[0]), int(rows[0]), int(cols[-1]) + 1, int(rows[-1]) + 1
    if mode == "center":
        return 0.5 * (x0 + x1), 0.5 * (y0 + y1)
    if mode == "centroid":
        ys, xs = np.nonzero(mask)
        return float(xs.mean()) + 0.5, float(ys.mean()) + 0.5

    # Restrict ground/stance/hip measurement to the main body silhouette (Forge S15):
    # small detached props (< 18% of primary body area) cannot drag the foot anchor downward.
    body_mask = mask
    n_cc, labels, stats, _ = cv.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    if n_cc > 2:
        areas = stats[1:, cv.CC_STAT_AREA]
        dom_idx = int(np.argmax(areas)) + 1
        dom_area = int(areas[dom_idx - 1])
        if dom_area >= 16:
            keep_ids = [
                cid
                for cid in range(1, n_cc)
                if int(stats[cid, cv.CC_STAT_AREA]) >= max(12, int(0.18 * dom_area))
            ]
            body_mask = np.isin(labels, keep_ids)
            b_rows = np.flatnonzero(body_mask.any(axis=1))
            if b_rows.size > 0:
                y0 = int(b_rows[0])

    ground = _ground_row(body_mask, min_run=min_run)
    body_h = max(1, ground - y0)
    if mode == "hip":
        hx = _hip_x(body_mask, ground, body_h)
        if hx is not None:
            return hx, float(ground)
        mode = "stance"

    band_rows = max(2, round_half_up(0.04 * body_h))
    band = body_mask[max(0, ground - band_rows) : ground]
    if not np.any(band):
        return 0.5 * (x0 + x1), float(ground)
    if mode == "stance":
        bcols = np.flatnonzero(band.any(axis=0))
        return 0.5 * (int(bcols[0]) + int(bcols[-1]) + 1), float(ground)
    return float(np.median(np.nonzero(band)[1])) + 0.5, float(ground)


def flip_rate(
    rgba_frames: Sequence[np.ndarray],
    *,
    raw_frames: Sequence[np.ndarray] | None = None,
    delta: float = 0.25,
    raw_tolerance: int = 20,
) -> float:
    """Mean static-source alpha flips (> delta) per consecutive frame pair (Forge QA metric)."""
    if len(rgba_frames) < 2:
        return 0.0
    planes = [np.asarray(f)[..., 3].astype(np.float32) / 255.0 for f in rgba_frames]
    sources = (
        [np.asarray(r)[..., :3].astype(np.int16) for r in raw_frames]
        if raw_frames is not None and len(raw_frames) == len(planes)
        else None
    )
    counts: list[int] = []
    for i in range(1, len(planes)):
        changed = np.abs(planes[i] - planes[i - 1]) > delta
        if sources is not None:
            changed &= np.max(np.abs(sources[i] - sources[i - 1]), axis=2) <= raw_tolerance
        counts.append(int(changed.sum()))
    return float(np.mean(counts))


def measure_clip_registration(
    rgba_frames: np.ndarray,
    *,
    anchor_mode: str = "stance",
    min_run: int = 3,
    confidences: Sequence[float] | None = None,
    review_min_confidence: float = 0.55,
) -> dict[str, Any]:
    """Measure per-frame boxes, root/foot anchors, coverage, union envelope, and review flags."""
    arr = _ensure_rgba_frames(rgba_frames)
    n, h, w = arr.shape[:3]
    boxes: list[list[int]] = []
    anchors: list[list[float] | None] = []
    areas: list[int] = []
    coverages: list[float] = []
    edge_frames: list[int] = []

    ux0, uy0, ux1, uy1 = w, h, 0, 0
    for i in range(n):
        alpha = arr[i, :, :, 3]
        geom = alpha > ALPHA_GEOMETRY_THRESHOLD
        area = int(geom.sum())
        areas.append(area)
        coverages.append(round(area / float(h * w), 5))
        if area > 0:
            x, y, bw, bh = cv.boundingRect((alpha >= SOLID_ALPHA_THRESHOLD).astype(np.uint8))
            if bw == 0 or bh == 0:
                x, y, bw, bh = cv.boundingRect(geom.astype(np.uint8))
            boxes.append([int(x), int(y), int(bw), int(bh)])
            ux0, uy0 = min(ux0, int(x)), min(uy0, int(y))
            ux1, uy1 = max(ux1, int(x + bw)), max(uy1, int(y + bh))
            if x == 0 or y == 0 or x + bw >= w or y + bh >= h:
                edge_frames.append(i)
        else:
            boxes.append([0, 0, 0, 0])
        anc = anchor_from_alpha(alpha, mode=anchor_mode, min_run=min_run)
        anchors.append([round(anc[0], 3), round(anc[1], 3)] if anc is not None else None)

    non_zero_areas = [a for a in areas if a > 0]
    median_area = float(np.median(non_zero_areas)) if non_zero_areas else 0.0
    area_cv = (
        float(np.std(non_zero_areas) / max(np.mean(non_zero_areas), 1.0))
        if len(non_zero_areas) >= 2
        else 0.0
    )

    rest_frame = next((i for i, a in enumerate(anchors) if a is not None), 0)
    rest_anchor = anchors[rest_frame] or [0.5 * w, 0.94 * h]
    union_box = [ux0, uy0, ux1 - ux0, uy1 - uy0] if ux1 > ux0 and uy1 > uy0 else [0, 0, w, h]

    # Normalized pivot inside the full canvas for registration-by-construction in motion.py.
    suggested_pivot = [
        round(min(1.0, max(0.0, rest_anchor[0] / float(w))), 4),
        round(min(1.0, max(0.0, rest_anchor[1] / float(h))), 4),
    ]

    review_frames: list[int] = []
    review_reasons: dict[str, list[str]] = {}
    for i in range(n):
        reasons: list[str] = []
        if areas[i] == 0:
            reasons.append("empty_foreground")
        elif median_area > 0 and (areas[i] < 0.28 * median_area or areas[i] > 3.2 * median_area):
            reasons.append("area_outlier")
        if confidences is not None and i < len(confidences) and confidences[i] < review_min_confidence:
            reasons.append(f"low_confidence({confidences[i]:.2f})")
        if reasons:
            review_frames.append(i)
            review_reasons[str(i)] = reasons

    return {
        "anchorMode": anchor_mode,
        "restFrame": rest_frame,
        "restAnchor": rest_anchor,
        "suggestedPivot": suggested_pivot,
        "unionBox": union_box,
        "boxes": boxes,
        "anchors": anchors,
        "areas": areas,
        "coverages": coverages,
        "medianAreaPx": round(median_area, 1),
        "areaCv": round(area_cv, 4),
        "edgeFrames": edge_frames,
        "reviewFrames": review_frames,
        "reviewReasons": review_reasons,
    }


def lock_clip_frames(
    rgba_frames: np.ndarray,
    registration: dict[str, Any],
    *,
    locks: Sequence[str] = (),
    max_shift: int | None = None,
) -> tuple[np.ndarray, list[list[int]]]:
    """Optionally shift frames by whole pixels to pin feet and/or horizontal root (x / hip)."""
    arr = _ensure_rgba_frames(rgba_frames)
    if not locks:
        return arr, [[0, 0] for _ in range(len(arr))]
    norm_locks = [str(axis).strip().lower() for axis in locks]
    require(all(axis in LOCK_AXES for axis in norm_locks), f"Unknown lock axis in {locks!r}")
    require(not ("x" in norm_locks and "hip" in norm_locks), "Choose either 'x' or 'hip' lock")

    n, h, w = arr.shape[:3]
    target_x, target_y = registration["restAnchor"]
    if "hip" in norm_locks:
        rest_idx = int(registration["restFrame"])
        hip_rest = anchor_from_alpha(arr[rest_idx, :, :, 3], mode="hip")
        if hip_rest is not None:
            target_x = hip_rest[0]

    out = np.zeros_like(arr)
    shifts: list[list[int]] = []
    for i in range(n):
        alpha = arr[i, :, :, 3]
        anc = registration["anchors"][i]
        dx = dy = 0
        if anc is not None:
            if "feet" in norm_locks:
                dy = round_half_up(target_y - anc[1])
            if "x" in norm_locks:
                dx = round_half_up(target_x - anc[0])
            elif "hip" in norm_locks:
                hip_cur = anchor_from_alpha(alpha, mode="hip")
                if hip_cur is not None:
                    dx = round_half_up(target_x - hip_cur[0])
        if max_shift is not None:
            dx = int(np.clip(dx, -int(max_shift), int(max_shift)))
            dy = int(np.clip(dy, -int(max_shift), int(max_shift)))

        sx0, dx0 = max(0, -dx), max(0, dx)
        sy0, dy0 = max(0, -dy), max(0, dy)
        cw = max(0, w - abs(dx))
        ch = max(0, h - abs(dy))
        if cw > 0 and ch > 0:
            out[i, dy0 : dy0 + ch, dx0 : dx0 + cw] = arr[i, sy0 : sy0 + ch, sx0 : sx0 + cw]
        shifts.append([int(dx), int(dy)])
    return out, shifts


# --------------------------------------------------------------------------- Main Segmentation Pipeline


def _parse_locks_spec(value: Any) -> list[str]:
    if value is None or value is False or value == "none" or value == []:
        return []
    if isinstance(value, str):
        parts = [p.strip().lower() for p in value.split(",") if p.strip()]
        return [] if parts == ["none"] else parts
    require(isinstance(value, (list, tuple)), f"Invalid lock specification: {value!r}")
    return [str(p).strip().lower() for p in value if str(p).strip()]


def segment_frames(
    raw: np.ndarray,
    spec: dict[str, Any] | None = None,
    *,
    fps: int = 12,
    base_dir: Path | None = None,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Segment a target character/subject across (N, H, W, 3|4) uint8 frames.

    Returns (clean_rgba_NxHxWx4, report_dict) ready for registration-by-construction
    or root-locked atlas baking in motion.py.
    """
    cfg = dict(spec or {})
    allowed = {
        "mode",
        "models",
        "model",
        "ensemble",
        "minConfidence",
        "detector",
        "detectorConf",
        "detectorClasses",
        "roi",
        "trackRoi",
        "seed",
        "actorIndex",
        "sortBy",
        "pad",
        "minCropRatio",
        "key",
        "chromaWeight",
        "tolerance",
        "fgTolerance",
        "despill",
        "coreHi",
        "coreLo",
        "propRadiusRatio",
        "maxPropAreaRatio",
        "temporal",
        "hysteresisBand",
        "maxStep",
        "loop",
        "decontaminate",
        "bgRadius",
        "hygieneFloor",
        "anchorMode",
        "lock",
        "maxLockShift",
        "reviewMinConfidence",
        "threads",
    }
    unknown = set(cfg) - allowed
    require(not unknown, f"Unknown segment field(s): {sorted(unknown)}")

    rgba_in = _ensure_rgba_frames(raw)
    n, h, w = rgba_in.shape[:3]
    require(w * h * n <= 64_000_000, "Frame buffer exceeds 64 megapixel safety budget")
    frames_rgb = rgba_in[..., :3]

    mode = str(cfg.get("mode", "auto")).strip().lower()
    require(mode in MATTE_MODES, f"Unknown segment mode {mode!r}; expected one of {MATTE_MODES}")
    threads = _int_range(int(cfg.get("threads", 4)), 1, 16, "threads")

    # Validate geometry/hint parameters eagerly regardless of matting path.
    if cfg.get("roi") is not None:
        _box_xywh(cfg["roi"], w, h, "roi")
    if cfg.get("seed") is not None:
        _norm_point(cfg["seed"], "seed")
    if cfg.get("actorIndex") is not None:
        require(type(cfg["actorIndex"]) is int and -64 <= cfg["actorIndex"] <= 64, "Invalid actorIndex")
    require(str(cfg.get("anchorMode", "stance")) in ANCHOR_MODES, "Invalid anchorMode")
    _parse_locks_spec(cfg.get("lock"))

    has_subject_hints = any(
        cfg.get(k) is not None for k in ("roi", "seed", "actorIndex", "models", "model")
    )
    # Fast check for native transparency or flat chroma key ground in 'auto' / 'chroma' / 'dominance' modes.
    ground_est = estimate_key_ground(rgba_in[0], cfg.get("key", "auto"))
    if mode == "auto" and (
        "key" in cfg
        or ((ground_est["useNativeAlpha"] or ground_est["isFlatKeyGround"]) and not has_subject_hints)
    ):
        mode = "chroma"

    if mode in ("chroma", "dominance"):
        clean_list: list[np.ndarray] = []
        frame_infos: list[dict[str, Any]] = []
        key_spec = cfg.get("key", "auto")
        for i in range(n):
            if mode == "dominance":
                out_i = dominance_chroma_matte(rgba_in[i], key=key_spec)
                info_i = {"mode": "dominance"}
            else:
                out_i, info_i = soft_chroma_matte(
                    rgba_in[i],
                    key=key_spec,
                    chroma_weight=float(cfg.get("chromaWeight", 0.35)),
                    t_bg=float(cfg.get("tolerance", 18.0)),
                    t_fg=float(cfg.get("fgTolerance", 42.0)),
                    despill_mode=str(cfg.get("despill", "auto")),
                )
            clean_list.append(out_i)
            frame_infos.append(info_i)

        if bool(cfg.get("temporal", True)) and n >= 2:
            stab_alphas = temporal_alpha_hysteresis(
                [im[..., 3] for im in clean_list],
                raw_frames=frames_rgb,
                loop=bool(cfg.get("loop", False)),
            )
            for i in range(n):
                clean_list[i][..., 3] = np.rint(stab_alphas[i] * 255.0).astype(np.uint8)
                clean_list[i], _ = alpha_hygiene_rgba(
                    clean_list[i], floor=int(cfg.get("hygieneFloor", HYGIENE_FLOOR))
                )

        clean_arr = np.stack(clean_list, axis=0)
        confs = [1.0 if (clean_arr[i, :, :, 3] > SOLID_ALPHA_THRESHOLD).any() else 0.0 for i in range(n)]
        reg = measure_clip_registration(
            clean_arr,
            anchor_mode=str(cfg.get("anchorMode", "stance")),
            confidences=confs,
            review_min_confidence=float(cfg.get("reviewMinConfidence", 0.55)),
        )
        locks = _parse_locks_spec(cfg.get("lock"))
        clean_arr, lock_shifts = lock_clip_frames(
            clean_arr, reg, locks=locks, max_shift=cfg.get("maxLockShift")
        )
        if locks:
            reg = measure_clip_registration(
                clean_arr,
                anchor_mode=str(cfg.get("anchorMode", "stance")),
                confidences=confs,
                review_min_confidence=float(cfg.get("reviewMinConfidence", 0.55)),
            )
        flips = flip_rate(clean_arr, raw_frames=frames_rgb)
        return clean_arr, {
            "mode": mode,
            "tier": "chroma-key",
            "fps": int(fps),
            "frames": n,
            "size": [w, h],
            "keyGround": ground_est,
            "models": [],
            "detector": None,
            "roiBoxes": [[0, 0, w, h] for _ in range(n)],
            "targetBoxes": reg["boxes"],
            "confidences": confs,
            "meanConfidence": round(float(np.mean(confs)), 4),
            "minConfidence": round(float(np.min(confs)), 4),
            "flipPixelsPerPair": round(flips, 2),
            "locks": locks,
            "lockShifts": lock_shifts,
            "registration": reg,
            "reviewFrames": reg["reviewFrames"],
        }

    # Resolve ONNX segmentation models & optional YOLOX detector.
    discovered = discover_default_models()
    raw_models = cfg.get("models")
    if raw_models is None and cfg.get("model") is not None:
        raw_models = [cfg["model"]]
    if raw_models == "auto" or (raw_models is None and mode in ("auto", "onnx")):
        raw_models = discovered["models"] if discovered["models"] else []

    ensemble: MatteEnsemble | None = None
    if mode != "grabcut" and raw_models:
        require(isinstance(raw_models, (list, tuple)) and len(raw_models) >= 1, "Expected non-empty models list")
        ensemble = MatteEnsemble(
            raw_models,
            strategy=str(cfg.get("ensemble", "auto")),
            min_confidence=float(cfg.get("minConfidence", 0.80)),
            base_dir=base_dir,
            threads=threads,
        )
    elif mode == "onnx":
        raise ValueError("mode='onnx' requested, but no ONNX models were supplied or cached locally")
    else:
        mode = "grabcut"

    det_spec = cfg.get("detector", "auto")
    detector: YoloxDetector | None = None
    if det_spec not in (None, False, "none"):
        if isinstance(det_spec, YoloxDetector):
            detector = det_spec
        elif det_spec == "auto":
            if discovered["detector"] is not None:
                detector = YoloxDetector(
                    discovered["detector"],
                    conf_thresh=float(cfg.get("detectorConf", 0.13)),
                    classes=cfg.get("detectorClasses", "actors"),
                    base_dir=base_dir,
                    threads=threads,
                )
        else:
            detector = YoloxDetector(
                det_spec,
                conf_thresh=float(cfg.get("detectorConf", 0.13)),
                classes=cfg.get("detectorClasses", "actors"),
                base_dir=base_dir,
                threads=threads,
            )

    # 3-Tier Subject Localization & Multi-Frame Tracking.
    loc = localize_and_track(frames_rgb, cfg, detector=detector, ensemble=ensemble)
    target_boxes = [list(b) for b in loc["targetBoxes"]]
    detected_flags = list(loc["detectedFlags"])
    competing_boxes = loc["competingBoxes"]
    motion_maps = loc["motionMaps"]

    pad = _float_range(cfg.get("pad", 1.85), 1.05, 5.0, "pad")
    min_crop_ratio = _float_range(cfg.get("minCropRatio", 0.28), 0.08, 1.0, "minCropRatio")

    # Calibrate clip-level primary ONNX model on detected keyframes so edge style stays consistent.
    calibration_info: dict[str, Any] = {}
    if ensemble is not None:
        det_indices = [idx for idx, flag in enumerate(detected_flags) if flag]
        if det_indices:
            probe_ids = sorted({det_indices[0], det_indices[len(det_indices) // 2], det_indices[-1]})
        else:
            probe_ids = sorted({0, n // 2, n - 1})
        sample_crops: list[np.ndarray] = []
        sample_tboxes: list[list[float]] = []
        for idx in probe_ids:
            cx, cy, cw, ch = compute_context_crop(
                target_boxes[idx],
                (w, h),
                pad=pad,
                min_ratio=min_crop_ratio,
                competing_boxes=competing_boxes[idx],
            )
            sample_crops.append(frames_rgb[idx, cy : cy + ch, cx : cx + cw])
            tb = target_boxes[idx]
            sample_tboxes.append([tb[0] - cx, tb[1] - cy, tb[2], tb[3]])
        calibration_info = ensemble.calibrate_clip(sample_crops, sample_tboxes)

    seed_norm = _norm_point(cfg["seed"], "seed") if cfg.get("seed") is not None else None
    seed_full = (seed_norm[0] * (w - 1), seed_norm[1] * (h - 1)) if seed_norm is not None else None

    core_hi = _float_range(cfg.get("coreHi", 0.50), 0.15, 0.95, "coreHi")
    core_lo = _float_range(cfg.get("coreLo", 0.16), 0.02, core_hi - 0.02, "coreLo")
    prop_radius_ratio = _float_range(cfg.get("propRadiusRatio", 0.14), 0.0, 0.5, "propRadiusRatio")
    max_prop_area_ratio = _float_range(cfg.get("maxPropAreaRatio", 0.42), 0.0, 1.0, "maxPropAreaRatio")

    full_alphas: list[np.ndarray] = []
    roi_boxes: list[list[int]] = []
    refined_target_boxes: list[list[int]] = []
    confidences: list[float] = []
    model_trace: list[dict[str, Any]] = []

    prev_full_mask: np.ndarray | None = None
    prev_seg_box: list[float] | None = None
    prev_conf: float = 0.0
    seg_vel = [0.0, 0.0]

    for i in range(n):
        tbox = list(target_boxes[i])
        eff_pad = pad
        # Closed-loop mask feedback: when detector missed an airborne jump frame, follow the confident
        # segmented silhouette + velocity from frame i-1 and widen crop padding so high arcs never clip!
        if not detected_flags[i] and prev_seg_box is not None and prev_conf >= 0.65:
            pred_cx = prev_seg_box[0] + 0.5 * prev_seg_box[2] + seg_vel[0]
            pred_cy = prev_seg_box[1] + 0.5 * prev_seg_box[3] + seg_vel[1]
            t_cx = tbox[0] + 0.5 * tbox[2]
            t_cy = tbox[1] + 0.5 * tbox[3]
            next_det_dist = next(
                (d for d in range(1, n - i) if detected_flags[i + d]),
                99,
            )
            w_pred = 0.78 if next_det_dist == 1 else 0.94
            blend_cx = w_pred * pred_cx + (1.0 - w_pred) * t_cx
            blend_cy = w_pred * pred_cy + (1.0 - w_pred) * t_cy
            bw = max(tbox[2], prev_seg_box[2] * 1.12)
            bh = max(tbox[3], prev_seg_box[3] * 1.18)
            tbox = _clamp_box_float([blend_cx - 0.5 * bw, blend_cy - 0.5 * bh, bw, bh], w, h)
            eff_pad = min(5.0, pad * 1.25)

        crop_box = compute_context_crop(
            tbox,
            (w, h),
            pad=eff_pad,
            min_ratio=min_crop_ratio,
            competing_boxes=competing_boxes[i],
        )
        cx0, cy0, cw, ch = crop_box
        roi_boxes.append(crop_box)
        crop_rgb = frames_rgb[i, cy0 : cy0 + ch, cx0 : cx0 + cw]

        tbox_in_crop = [tbox[0] - cx0, tbox[1] - cy0, tbox[2], tbox[3]]
        rivals_in_crop = [
            [rb[0] - cx0, rb[1] - cy0, rb[2], rb[3]] for rb in competing_boxes[i]
        ]

        if ensemble is not None:
            prob_crop, pred_info = ensemble.predict(crop_rgb)
        else:
            m_crop = motion_maps[i, cy0 : cy0 + ch, cx0 : cx0 + cw]
            prob_crop, pred_info = grabcut_matte(crop_rgb, tbox_in_crop, motion_hint=m_crop)

        seed_in_crop = None
        if seed_full is not None and i == 0:
            seed_in_crop = (seed_full[0] - cx0, seed_full[1] - cy0)
        prev_crop_mask = (
            prev_full_mask[cy0 : cy0 + ch, cx0 : cx0 + cw] if prev_full_mask is not None else None
        )

        filtered_crop, comp_info = filter_subject_components(
            prob_crop,
            tbox_in_crop,
            competing_boxes_in_crop=rivals_in_crop,
            seed_in_crop=seed_in_crop,
            prev_mask_in_crop=prev_crop_mask,
            core_hi=core_hi,
            core_lo=core_lo,
            prop_radius_ratio=prop_radius_ratio,
            max_prop_area_ratio=max_prop_area_ratio,
        )

        alpha_full = np.zeros((h, w), dtype=np.float32)
        alpha_full[cy0 : cy0 + ch, cx0 : cx0 + cw] = filtered_crop
        full_alphas.append(alpha_full)

        conf_i = matte_confidence(filtered_crop)
        confidences.append(round(conf_i, 4))
        model_trace.append({**pred_info, **comp_info})

        cur_mask = alpha_full >= 0.35
        if np.any(cur_mask):
            sx, sy, sbw, sbh = cv.boundingRect(cur_mask.astype(np.uint8))
            cur_box = [float(sx), float(sy), float(sbw), float(sbh)]
            if prev_seg_box is not None:
                inst_vx = (cur_box[0] + 0.5 * cur_box[2]) - (prev_seg_box[0] + 0.5 * prev_seg_box[2])
                inst_vy = (cur_box[1] + 0.5 * cur_box[3]) - (prev_seg_box[1] + 0.5 * prev_seg_box[3])
                seg_vel = [
                    0.40 * seg_vel[0] + 0.60 * float(np.clip(inst_vx, -75.0, 75.0)),
                    0.35 * seg_vel[1] + 0.65 * float(np.clip(inst_vy, -85.0, 85.0)),
                ]
            prev_seg_box = cur_box
            prev_conf = conf_i
            prev_full_mask = cur_mask
            refined_target_boxes.append([int(sx), int(sy), int(sbw), int(sbh)])
        else:
            prev_conf = 0.0
            refined_target_boxes.append([round_half_up(v) for v in tbox])

    # Temporal alpha hysteresis & static-pixel flicker stabilization.
    if bool(cfg.get("temporal", True)) and n >= 2:
        raw_pre_temporal = [a.copy() for a in full_alphas]
        band_cfg = cfg.get("hysteresisBand", [0.38, 0.62])
        require(
            isinstance(band_cfg, (list, tuple)) and len(band_cfg) == 2,
            "hysteresisBand must be [lo, hi]",
        )
        full_alphas = temporal_alpha_hysteresis(
            full_alphas,
            raw_frames=frames_rgb,
            band=(float(band_cfg[0]), float(band_cfg[1])),
            max_step=float(cfg.get("maxStep", 0.25)),
            loop=bool(cfg.get("loop", False)),
        )
        # Drop any tiny detached ghost islands that lack current-frame neural support (pose switches).
        support_thresh = max(0.30, 0.75 * core_hi)
        for i in range(n):
            vis_i = (full_alphas[i] > 0.015).astype(np.uint8)
            n_cc_i, labels_i, _, _ = cv.connectedComponentsWithStats(vis_i, connectivity=8)
            if n_cc_i > 1:
                supported = np.zeros(n_cc_i, dtype=bool)
                supported[labels_i[raw_pre_temporal[i] >= support_thresh]] = True
                supported[0] = False
                keep_i = supported[labels_i]
                full_alphas[i] = np.where(keep_i, full_alphas[i], 0.0).astype(np.float32)

    # Edge color decontamination (local background unmixing) + Forge alpha hygiene.
    do_decontam = bool(cfg.get("decontaminate", True))
    bg_radius = _int_range(int(cfg.get("bgRadius", 14)), 2, 64, "bgRadius")
    hygiene_floor = _int_range(int(cfg.get("hygieneFloor", HYGIENE_FLOOR)), 0, 32, "hygieneFloor")

    clean_frames: list[np.ndarray] = []
    decontam_px_total = 0
    for i in range(n):
        if do_decontam:
            rgba_i, d_info = decontaminate_rgba(
                frames_rgb[i],
                full_alphas[i],
                bg_radius=bg_radius,
                hygiene_floor=hygiene_floor,
            )
            decontam_px_total += int(d_info["decontaminatedEdgePx"])
        else:
            a_u8 = np.rint(np.clip(full_alphas[i], 0.0, 1.0) * 255.0).astype(np.uint8)
            rgba_i = np.dstack([frames_rgb[i], a_u8])
            rgba_i, _ = alpha_hygiene_rgba(rgba_i, floor=hygiene_floor)
        if rgba_in.shape[3] == 4:
            rgba_i[..., 3] = np.minimum(rgba_i[..., 3], rgba_in[i, ..., 3])
            rgba_i[rgba_i[..., 3] == 0] = 0
        clean_frames.append(rgba_i)

    clean_arr = np.stack(clean_frames, axis=0)

    # Registration measurement & optional whole-pixel root/feet locking.
    anchor_mode = str(cfg.get("anchorMode", "stance"))
    review_min_conf = _float_range(cfg.get("reviewMinConfidence", 0.55), 0.05, 0.99, "reviewMinConfidence")
    reg = measure_clip_registration(
        clean_arr,
        anchor_mode=anchor_mode,
        confidences=confidences,
        review_min_confidence=review_min_conf,
    )
    locks = _parse_locks_spec(cfg.get("lock"))
    clean_arr, lock_shifts = lock_clip_frames(
        clean_arr, reg, locks=locks, max_shift=cfg.get("maxLockShift")
    )
    if locks:
        reg = measure_clip_registration(
            clean_arr,
            anchor_mode=anchor_mode,
            confidences=confidences,
            review_min_confidence=review_min_conf,
        )

    flips = flip_rate(clean_arr, raw_frames=frames_rgb if not locks else None)
    report: dict[str, Any] = {
        "mode": "onnx" if ensemble is not None else "grabcut",
        "tier": loc["tier"],
        "fps": int(fps),
        "frames": n,
        "size": [w, h],
        "trackCount": loc["trackCount"],
        "models": ensemble.metadata() if ensemble is not None else [],
        "calibration": calibration_info,
        "detector": detector.metadata() if detector is not None else None,
        "roiBoxes": roi_boxes,
        "targetBoxes": refined_target_boxes,
        "detectedFrames": int(sum(detected_flags)),
        "confidences": confidences,
        "meanConfidence": round(float(np.mean(confidences)), 4),
        "minConfidence": round(float(np.min(confidences)), 4),
        "flipPixelsPerPair": round(flips, 2),
        "decontaminatedEdgePx": decontam_px_total,
        "locks": locks,
        "lockShifts": lock_shifts,
        "registration": reg,
        "reviewFrames": reg["reviewFrames"],
        "frameTrace": model_trace,
    }
    return clean_arr, report


# --------------------------------------------------------------------------- Media I/O, Contact Sheets & CLI


def _run_media_cmd(args: list[str], cap: int) -> bytes:
    proc = subprocess.run(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=90)
    require(proc.returncode == 0, proc.stderr.decode(errors="replace")[:300])
    require(0 < len(proc.stdout) <= cap, "Empty or excessive media decoder output")
    return proc.stdout


def decode_media(source: Path, spec: dict[str, Any]) -> tuple[np.ndarray, int]:
    """Decode local video or still image into (N, H, W, 4) uint8 RGBA frames."""
    source = Path(source).resolve()
    require(
        source.is_file() and source.stat().st_size <= 512_000_000,
        f"Missing or oversized local media source: {source}",
    )
    still_exts = (".png", ".webp", ".jpg", ".jpeg")
    video_exts = (".mp4", ".mov", ".webm", ".mkv", ".avi", ".gif")
    suffix = source.suffix.lower()
    require(suffix in still_exts + video_exts, f"Unsupported source extension {suffix!r}")
    is_still = suffix in still_exts

    flags = ["-v", "error", "-protocol_whitelist", "file", "-i", str(source)]
    info = json.loads(
        _run_media_cmd(
            [
                "ffprobe",
                *flags,
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=width,height",
                "-of",
                "json",
            ],
            16384,
        )
    )
    stream = info["streams"][0]
    w, h = int(stream["width"]), int(stream["height"])
    require(0 < w * h <= 16_777_216, "Source frame exceeds 16 megapixel limit")

    crop = spec.get("crop", [0, 0, w, h])
    x, y, cw, ch = _box_xywh(crop, w, h, "crop")
    start = _float_range(spec.get("start", 0.0), 0.0, 86400.0, "start")
    fps = _int_range(int(spec.get("fps", 12)), 1, 60, "fps")
    count = 1 if is_still else _int_range(int(spec.get("count", 12)), 1, 180, "count")
    require(cw * ch * count <= 48_000_000, "Clip exceeds 48 megapixel decode limit; trim count or crop")

    filters = ["format=rgba", f"crop={cw}:{ch}:{x}:{y}"]
    if not is_still:
        filters.insert(0, f"fps={fps}")
    raw = _run_media_cmd(
        [
            "ffmpeg",
            "-nostdin",
            "-noautorotate",
            "-ss",
            str(start),
            *flags,
            "-an",
            "-sn",
            "-vf",
            ",".join(filters),
            "-frames:v",
            str(count),
            "-pix_fmt",
            "rgba",
            "-f",
            "rawvideo",
            "pipe:1",
        ],
        cw * ch * count * 4,
    )
    require(
        len(raw) == cw * ch * count * 4,
        "Decoded fewer frames than requested; reduce count or adjust start/fps",
    )
    return np.frombuffer(raw, np.uint8).reshape(count, ch, cw, 4).copy(), fps


def _checker_bg(
    height: int, width: int, c0: tuple[int, int, int], c1: tuple[int, int, int], cell: int = 14
) -> np.ndarray:
    yy = (np.arange(height) // cell)[:, None]
    xx = (np.arange(width) // cell)[None, :]
    parity = ((yy + xx) & 1)[..., None]
    a = np.array(c0, dtype=np.float32)
    b = np.array(c1, dtype=np.float32)
    return np.where(parity == 0, a, b).astype(np.float32)


def _composite_over(fg_rgba: np.ndarray, bg_rgb: np.ndarray) -> np.ndarray:
    alpha = fg_rgba[..., 3:4].astype(np.float32) / 255.0
    comp = fg_rgba[..., :3].astype(np.float32) * alpha + bg_rgb * (1.0 - alpha)
    return np.clip(np.rint(comp), 0, 255).astype(np.uint8)


def render_contact_sheet(
    raw_frames: np.ndarray,
    clean_frames: np.ndarray,
    *,
    registration: dict[str, Any] | None = None,
    roi_boxes: Sequence[Sequence[int]] | None = None,
    max_cols: int = 6,
    tile_side: int = 240,
) -> np.ndarray:
    """Render a 3-row QA contact sheet (Original+ROI | Dark Checker | Light Paper Checker)."""
    raw_arr = _ensure_rgba_frames(raw_frames)
    clean_arr = _ensure_rgba_frames(clean_frames)
    require(raw_arr.shape == clean_arr.shape, "raw_frames and clean_frames shape mismatch")

    n, h, w = clean_arr.shape[:3]
    cols = min(max(1, int(max_cols)), n)
    picks = (
        [0]
        if cols == 1
        else sorted({round_half_up(i * (n - 1) / float(cols - 1)) for i in range(cols)})
    )

    # Focus display window around union of ROI/subject boxes so small subjects in 1120x630 scenes are clear!
    focus_x0, focus_y0, focus_x1, focus_y1 = 0, 0, w, h
    if roi_boxes:
        rx0 = min(b[0] for b in roi_boxes)
        ry0 = min(b[1] for b in roi_boxes)
        rx1 = max(b[0] + b[2] for b in roi_boxes)
        ry1 = max(b[1] + b[3] for b in roi_boxes)
        pad_x = max(16, int(0.08 * (rx1 - rx0)))
        pad_y = max(16, int(0.08 * (ry1 - ry0)))
        focus_x0, focus_y0 = max(0, rx0 - pad_x), max(0, ry0 - pad_y)
        focus_x1, focus_y1 = min(w, rx1 + pad_x), min(h, ry1 + pad_y)

    fw, fh = max(16, focus_x1 - focus_x0), max(16, focus_y1 - focus_y0)
    scale = min(1.5, float(tile_side) / float(max(fw, fh)))
    tw, th = max(24, round_half_up(fw * scale)), max(24, round_half_up(fh * scale))

    dark_bg = _checker_bg(th, tw, (28, 34, 44), (44, 52, 66), cell=12)
    light_bg = _checker_bg(th, tw, (244, 239, 228), (224, 217, 203), cell=12)

    gap = 6
    header_h = 22
    sheet_w = gap + len(picks) * (tw + gap)
    sheet_h = gap + 3 * (th + header_h + gap)
    sheet = np.full((sheet_h, sheet_w, 3), (18, 22, 28), dtype=np.uint8)

    row_titles = [
        "1. Source + Tracked ROI (cyan) + Actor Box (gold)",
        "2. Isolated RGBA on Dark Slate Checker",
        "3. Isolated RGBA on Warm Paper Checker (fringe check)",
    ]
    for row_idx, title in enumerate(row_titles):
        ry = gap + row_idx * (th + header_h + gap)
        cv.putText(
            sheet,
            title,
            (gap + 2, ry + 15),
            cv.FONT_HERSHEY_SIMPLEX,
            0.44,
            (215, 222, 232),
            1,
            cv.LINE_AA,
        )

    interp = cv.INTER_AREA if scale < 1.0 else cv.INTER_LINEAR
    for col_idx, frame_idx in enumerate(picks):
        cx = gap + col_idx * (tw + gap)
        raw_crop = raw_arr[frame_idx, focus_y0:focus_y1, focus_x0:focus_x1, :3].copy()
        clean_crop = clean_arr[frame_idx, focus_y0:focus_y1, focus_x0:focus_x1].copy()

        src_tile = cv.resize(raw_crop, (tw, th), interpolation=interp)
        if roi_boxes and frame_idx < len(roi_boxes):
            rx, ry, rw, rh = roi_boxes[frame_idx]
            p0 = (round_half_up((rx - focus_x0) * scale), round_half_up((ry - focus_y0) * scale))
            p1 = (
                round_half_up((rx + rw - focus_x0) * scale) - 1,
                round_half_up((ry + rh - focus_y0) * scale) - 1,
            )
            cv.rectangle(src_tile, p0, p1, (60, 225, 255), 1)

        if registration is not None:
            bx, by, bw, bh = registration["boxes"][frame_idx]
            if bw > 0 and bh > 0:
                p0 = (round_half_up((bx - focus_x0) * scale), round_half_up((by - focus_y0) * scale))
                p1 = (
                    round_half_up((bx + bw - focus_x0) * scale) - 1,
                    round_half_up((by + bh - focus_y0) * scale) - 1,
                )
                cv.rectangle(src_tile, p0, p1, (255, 196, 48), 1)

        # Premultiplied resize for clean alpha compositing on both dark and light checkers.
        pre = clean_crop.astype(np.float32)
        pre[..., :3] *= pre[..., 3:4] / 255.0
        pre_scaled = cv.resize(pre, (tw, th), interpolation=interp)
        scaled_rgba = np.zeros((th, tw, 4), dtype=np.uint8)
        scaled_rgba[..., 3] = np.clip(np.rint(pre_scaled[..., 3]), 0, 255).astype(np.uint8)
        vis = scaled_rgba[..., 3] > 0
        if np.any(vis):
            scaled_rgba[vis, :3] = np.clip(
                np.rint(pre_scaled[vis, :3] * 255.0 / np.maximum(pre_scaled[vis, 3:4], 1.0)),
                0,
                255,
            ).astype(np.uint8)

        dark_tile = _composite_over(scaled_rgba, dark_bg)
        light_tile = _composite_over(scaled_rgba, light_bg)

        if registration is not None and registration["anchors"][frame_idx] is not None:
            ax, ay = registration["anchors"][frame_idx]
            px = round_half_up((ax - focus_x0) * scale)
            py = round_half_up((ay - focus_y0) * scale)
            for tile, col in ((src_tile, (0, 240, 255)), (dark_tile, (0, 240, 255)), (light_tile, (220, 45, 30))):
                cv.line(tile, (px - 4, py), (px + 4, py), col, 1)
                cv.line(tile, (px, py - 4), (px, py + 4), col, 1)

        label = f"f{frame_idx:02d}"
        cv.putText(src_tile, label, (5, 15), cv.FONT_HERSHEY_SIMPLEX, 0.42, (255, 255, 255), 1, cv.LINE_AA)

        for row_idx, tile in enumerate((src_tile, dark_tile, light_tile)):
            ry = gap + row_idx * (th + header_h + gap) + header_h
            sheet[ry : ry + th, cx : cx + tw] = tile

    return sheet


def segment_video(
    source: str | Path,
    spec: dict[str, Any] | None = None,
    *,
    out_dir: str | Path | None = None,
    base_dir: Path | None = None,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Decode local video/still, segment target subject, and optionally publish output folder."""
    cfg = dict(spec or {})
    src_path = Path(source).resolve()
    decode_keys = {"crop", "start", "fps", "count"}
    seg_cfg = {k: v for k, v in cfg.items() if k not in (decode_keys | {"source", "writeFrames"}) and k != "fps"}

    raw_frames, fps = decode_media(src_path, cfg)
    clean_frames, report = segment_frames(
        raw_frames, seg_cfg, fps=fps, base_dir=base_dir or src_path.parent
    )
    report["source"] = src_path.name
    report["sourceSha256"] = sha256_file(src_path)

    if out_dir is not None:
        target = Path(out_dir).resolve()
        require(not target.exists(), f"Output folder already exists: {target}")
        target.parent.mkdir(parents=True, exist_ok=True)
        write_frames = bool(cfg.get("writeFrames", True))
        with tempfile.TemporaryDirectory(dir=target.parent, prefix=".seg-") as tmp:
            stage = Path(tmp)
            sheet_rgb = render_contact_sheet(
                raw_frames,
                clean_frames,
                registration=report["registration"],
                roi_boxes=report["roiBoxes"],
            )
            ok, png_bytes = cv.imencode(".png", cv.cvtColor(sheet_rgb, cv.COLOR_RGB2BGR))
            require(ok, "Failed to encode contact.png")
            (stage / "contact.png").write_bytes(png_bytes.tobytes())

            if write_frames:
                frames_dir = stage / "frames"
                frames_dir.mkdir()
                for idx, frame in enumerate(clean_frames):
                    ok, webp_bytes = cv.imencode(
                        ".webp",
                        cv.cvtColor(frame, cv.COLOR_RGBA2BGRA),
                        [cv.IMWRITE_WEBP_QUALITY, 101],
                    )
                    require(ok, f"Failed to encode lossless frame_{idx:04d}.webp")
                    (frames_dir / f"frame_{idx:04d}.webp").write_bytes(webp_bytes.tobytes())

            (stage / "report.json").write_text(
                json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
            )
            require(not target.exists(), f"Output folder already exists: {target}")
            stage.rename(target)

    return clean_frames, report


def run_job(job_path: Path, target_dir: Path) -> dict[str, Any]:
    """CLI entrypoint matching motion.py's `<job.json> <output_dir>` convention."""
    job_file = Path(job_path).resolve()
    require(job_file.is_file(), f"Missing job JSON: {job_file}")
    spec = json.loads(job_file.read_text(encoding="utf-8-sig"))
    require(isinstance(spec, dict) and "source" in spec, "Job JSON must be an object with 'source'")
    source = (job_file.parent / str(spec["source"])).resolve()
    _, report = segment_video(source, spec, out_dir=target_dir, base_dir=job_file.parent)
    return report


if __name__ == "__main__":
    try:
        require(len(sys.argv) == 3, "Usage: python segment_subject.py <job.json> <output_dir>")
        out_path = Path(sys.argv[2]).resolve()
        run_job(Path(sys.argv[1]), out_path)
        print(out_path)
    except Exception as exc:
        sys.exit(str(exc))
