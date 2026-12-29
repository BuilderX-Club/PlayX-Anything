"""Optional offline production worker. The JS runtime only sees the baked cells."""

import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile

try:
    import cv2 as cv
    import numpy as np
except ImportError as exc:
    raise SystemExit(
        "Install the optional motion requirements in a project venv (see references/motion.md). 缺少动作制作依赖。"
    ) from exc

cv.setNumThreads(2)


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def integer(v, low, high):
    require(type(v) is int and low <= v <= high, f"Expected integer {low}..{high}")
    return v


def point(v):
    require(
        isinstance(v, list)
        and len(v) == 2
        and all(
            type(x) in (int, float) and math.isfinite(x) and 0 <= x <= 1 for x in v
        ),
        "Expected normalized [x,y]",
    )
    return v


def rgba_box(a):
    x, y, w, h = cv.boundingRect((a[:, :, 3] >= 64).astype("uint8"))
    require(w > 0 and h > 0, "Empty foreground. Check matte, trim or frame box")
    return [x, y, w, h]


def media(args, cap):
    proc = subprocess.run(
        args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=80
    )
    require(proc.returncode == 0, proc.stderr.decode(errors="replace")[:300])
    require(0 < len(proc.stdout) <= cap, "Empty or excessive decoder output")
    return proc.stdout


def decode(source, spec):
    # The source must be an actual local recording, never a stream or playlist.
    require(
        source.is_file() and source.stat().st_size <= 512_000_000,
        "Missing or oversized source",
    )
    sheet = "cells" in spec
    valid = (
        (".webp", ".png")
        if sheet
        else (".mp4", ".mov", ".webm", ".mkv", ".avi", ".gif")
    )
    require(
        source.suffix.lower() in valid, "Expected a local video, or PNG/WebP with cells"
    )
    flags = ["-v", "error", "-protocol_whitelist", "file", "-i", str(source)]
    info = json.loads(
        media(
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
    w, h = stream["width"], stream["height"]
    require(0 < w * h <= 16777216, "Use a smaller input")
    crop = spec.get("crop", [0, 0, w, h])
    require(len(crop) == 4 and all(type(v) is int for v in crop), "Invalid crop")
    x, y, cw, ch = crop
    require(
        x >= 0 and y >= 0 and cw >= 8 and ch >= 8 and x + cw <= w and y + ch <= h,
        "Crop outside input",
    )
    start = spec.get("start", 0)
    require(type(start) in (int, float) and 0 <= start < 86400, "Invalid start")
    fps = integer(spec.get("fps", 12), 1, 60)
    count = 1 if sheet else integer(spec.get("count", 12), 2, 180)
    require(
        cw * ch * count <= 48000000, "Trim or crop the clip first (48 megapixel limit)"
    )
    filters = ["format=rgba", f"crop={cw}:{ch}:{x}:{y}"]
    if not sheet:
        filters.insert(0, f"fps={fps}")
    raw = media(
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
        len(raw) == cw * ch * count * 4, "Short input. Reduce count or change start/fps"
    )
    return np.frombuffer(raw, np.uint8).reshape(count, ch, cw, 4), fps


def matte(image, spec):
    if "key" not in spec:
        if not spec.get("opaque"):
            require(
                image[:, :, 3].min() < 16,
                "No transparency. Set key or explicitly use opaque:true",
            )
        return image
    key = bytes.fromhex(spec["key"].lstrip("#"))
    require(len(key) == 3, "Expected RGB key")
    low = integer(spec.get("tolerance", 34), 0, 250)
    soft = integer(spec.get("feather", 32), 1, 255)
    color = np.array(list(key), np.float32)
    delta = image[:, :, :3].astype(np.float32) - color
    a = np.clip((np.linalg.norm(delta, axis=2) - low) / soft, 0, 1)
    out = image.copy()
    out[:, :, 3] = np.rint(a * image[:, :, 3])
    out[:, :, :3] = np.clip(color + delta / np.maximum(0.23, a[:, :, None]), 0, 255)
    out[a <= 0] = 0
    return out


def exposures(raw, fps, spec):
    items = spec.get("cells", [{} for _ in raw])
    require(
        isinstance(items, list)
        and 2 <= len(items) <= 180
        and all(
            isinstance(item, dict) and not set(item) - {"box", "pivot", "ticks"}
            for item in items
        ),
        "Supply 2..180 poses",
    )
    fixed = point(spec.get("pivot", [0.5, 0.94]))
    geometry = []
    for i, item in enumerate(items):
        im = raw[0 if "cells" in spec else i]
        h, w = im.shape[:2]
        box = item.get("box", [0, 0, w, h])
        require(len(box) == 4 and all(type(v) is int for v in box), "Invalid cell box")
        x, y, bw, bh = box
        require(
            bw > 1 and bh > 1 and x >= 0 and y >= 0 and x + bw <= w and y + bh <= h,
            "Pose outside sheet",
        )
        px, py = point(item.get("pivot", fixed))
        ticks = integer(
            item.get("ticks", round((i + 1) * 60 / fps) - round(i * 60 / fps)), 1, 3600
        )
        geometry.append((x, y, bw, bh, round(bw * px), round(bh * py), ticks))
    left = max(g[4] for g in geometry)
    top = max(g[5] for g in geometry)
    width = left + max(g[2] - g[4] for g in geometry)
    height = top + max(g[3] - g[5] for g in geometry)
    require(
        width * height * len(items) <= 48000000, "Source cells exceed memory budget"
    )
    # One scale and one shared root, including empty space above and below the feet.
    scale = min(1, integer(spec.get("maxSide", 320), 24, 1024) / max(width, height))
    dw, dh = max(2, round(width * scale)), max(2, round(height * scale))
    require(
        dw * dh * len(items) * integer(spec.get("factor", 1), 1, 6) <= 18000000,
        "Reduce maxSide, factor or count",
    )
    result = []
    for i, (x, y, bw, bh, px, py, ticks) in enumerate(geometry):
        im = raw[0 if "cells" in spec else i]
        cut = matte(im[y : y + bh, x : x + bw], spec)
        rgba_box(cut)
        frame = np.zeros((height, width, 4), np.uint8)
        frame[top - py : top - py + bh, left - px : left - px + bw] = cut
        if scale < 1:
            frame = straight(
                cv.resize(premul(frame), (dw, dh), interpolation=cv.INTER_AREA)
            )
        result.append((frame, ticks))
    return result, [left / width, top / height]


def premul(im):
    a = im.astype(np.float32)
    a[:, :, :3] *= a[:, :, 3:4] / 255
    return a


def straight(a):
    out = np.clip(np.rint(a), 0, 255).astype("uint8")
    out[:, :, :3] = np.clip(
        np.rint(a[:, :, :3] * 255 / np.maximum(a[:, :, 3:4], 1)), 0, 255
    )
    out[out[:, :, 3] == 0] = 0
    return out


def features(im):
    # Include alpha in the motion signal so dark silhouettes remain trackable.
    return np.rint(
        0.7 * cv.cvtColor(im, cv.COLOR_RGBA2GRAY) + 0.3 * im[:, :, 3]
    ).astype("uint8")


def solve(a, b):
    return cv.calcOpticalFlowFarneback(a, b, None, 0.5, 4, 19, 4, 7, 1.5, 0)


def intermediates(first, second, factor, limit, moving_limit):
    a, b = premul(first), premul(second)
    g0, g1 = features(a), features(b)
    f, r = solve(g0, g1), solve(g1, g0)
    y, x = np.mgrid[: len(a), : a.shape[1]].astype("float32")
    grid = np.dstack((x, y))

    def warp(im, coords):
        return cv.remap(
            im, coords, None, cv.INTER_LINEAR, borderMode=cv.BORDER_CONSTANT
        )

    def trust(src, dst, flow, reverse):
        target = grid + flow
        fb = np.linalg.norm(flow + warp(reverse, target), axis=2)
        mismatch = np.max(np.abs(src - warp(dst, target)), axis=2)
        mask = src[:, :, 3] > 64
        # A large still hull can hide a small hand that the flow fails to track.
        # Score the changing area independently in both temporal directions.
        bad = (fb > 1.75) | (mismatch > 55)
        moving = mask & (np.max(np.abs(src - dst), axis=2) > 55)
        global_rate = float(bad[mask].mean()) if mask.any() else 1.0
        active_rate = float(bad[moving].mean()) if moving.any() else 0.0
        return np.exp(-fb * 0.55 - mismatch / 90), global_rate, active_rate

    ca, ea, ma = trust(a, b, f, r)
    cb, eb, mb = trust(b, a, r, f)
    error = max(ea, eb)
    local = max(ma, mb)
    if error > limit or local > moving_limit:
        return [], error, local
    out = []
    for j in range(1, factor):
        u = j / factor
        # Inverse-map both ends toward the requested time, using a second
        # lookup to refine the source coordinate. Blend in premultiplied space.
        p = grid - u * warp(f, grid - u * f)
        q = grid - (1 - u) * warp(r, grid - (1 - u) * r)
        wa = ((1 - u) * (0.01 + warp(ca, p)))[:, :, None]
        wb = (u * (0.01 + warp(cb, q)))[:, :, None]
        out.append(straight((warp(a, p) * wa + warp(b, q) * wb) / (wa + wb)))
    return out, error, local


def _resolve_rife_model(between_cfg, base_dir):
    default_rife = (
        Path(__file__).resolve().parents[3]
        / ".cache"
        / "flow-models"
        / "rife_v425lite.onnx"
    )
    model = between_cfg.get("model", "auto")
    if model in (None, "auto"):
        return default_rife if default_rife.is_file() else None
    require(isinstance(model, str) and model.strip(), "Expected local RIFE .onnx path")
    p = Path(model)
    resolved = p.resolve() if p.is_absolute() else ((base_dir or Path.cwd()) / p).resolve()
    require(resolved.is_file() and resolved.suffix.lower() == ".onnx", f"Missing RIFE .onnx model: {model}")
    return resolved


def bake(keys, spec, base_dir=None, pre_meta=None):
    factor = integer(spec.get("factor", 1), 1, 6)
    between_raw = spec.get("between", "optical")
    if isinstance(between_raw, str):
        require(between_raw in ("optical", "rife", "auto"), "between must be optical, rife or auto")
        between_cfg = {"method": between_raw}
    elif isinstance(between_raw, dict):
        method = between_raw.get("method", "rife" if "model" in between_raw else "auto")
        require(method in ("optical", "rife", "auto"), "between.method must be optical, rife or auto")
        between_cfg = {**between_raw, "method": method}
    else:
        raise ValueError("between must be string or object")

    method = between_cfg["method"]
    holds = set(integer(i, 0, len(keys) - 1) for i in spec.get("hold", []))
    if pre_meta is not None:
        for idx, m_info in enumerate(pre_meta):
            if m_info.get("protectFromFlow"):
                holds.add(idx)

    if method in ("rife", "auto") and factor > 1:
        rife_path = _resolve_rife_model(between_cfg, base_dir)
        if method == "rife":
            require(rife_path is not None, "between='rife' requires a local RIFE .onnx model")
        if rife_path is not None:
            import neural_between as nb

            interp = nb.Interpolator(
                rife_path, matte_mode=between_cfg.get("matteMode", "dual")
            )
            nb_spec = {
                **{k: v for k, v in between_cfg.items() if k not in ("method", "model", "matteMode")},
                "factor": factor,
                "loop": spec.get("loop", False),
                "hold": sorted(holds),
            }
            frames, checks = nb.bake_neural(keys, interp, nb_spec)
            if pre_meta is not None:
                for k_idx, (frm, fmeta) in enumerate(frames):
                    src_i = fmeta["source"]
                    origin = pre_meta[src_i]
                    frames[k_idx] = (
                        frm,
                        {
                            **fmeta,
                            "source": origin["source"],
                            "generated": bool(fmeta["generated"] or origin["generated"]),
                        },
                    )
            for c in checks:
                c["engine"] = "rife"
            return frames, checks

    threshold = spec.get("maxBadFraction", 0.22)
    require(
        type(threshold) in (int, float) and 0 <= threshold <= 1,
        "Invalid motion tolerance",
    )
    moving_limit = spec.get("maxMovingFraction", 0.36)
    require(
        type(moving_limit) in (int, float) and 0 <= moving_limit <= 1,
        "Invalid moving-area tolerance",
    )
    frames, checks = [], []
    for i, (key, ticks) in enumerate(keys):
        count = min(ticks, factor)
        next_i = (i + 1) % len(keys)
        status, estimate, local = "original", None, None
        fills = []
        if count > 1 and (next_i or spec.get("loop", False)):
            if i in holds:
                status = (
                    "generative-spliced"
                    if pre_meta and pre_meta[i].get("generative")
                    else "protected"
                )
            else:
                fills, estimate, local = intermediates(
                    key, keys[next_i][0], count, threshold, moving_limit
                )
                status = "interpolated" if fills else "review-hold"
        elif pre_meta and pre_meta[i].get("generative"):
            status = "generative-spliced"
        group = [key] + fills
        begin = len(frames)
        origin_src = pre_meta[i]["source"] if pre_meta else i
        origin_gen = bool(pre_meta[i]["generated"]) if pre_meta else False
        for n, frame in enumerate(group):
            length = round((n + 1) * ticks / len(group)) - round(n * ticks / len(group))
            frames.append(
                (
                    frame,
                    dict(
                        ticks=length,
                        source=origin_src,
                        generated=(n != 0) or origin_gen,
                    ),
                )
            )
        checks.append(
            dict(
                source=i,
                target=next_i,
                first=begin,
                frames=len(group),
                status=status,
                engine="optical",
                badFraction=round(estimate, 4) if estimate is not None else None,
                movingBadFraction=round(local, 4) if local is not None else None,
            )
        )
    return frames, checks


def _apply_generative_inbetweens(poses, pivot, items, base_dir):
    require(isinstance(items, list) and 1 <= len(items) <= 64, "Supply 1..64 inbetweens entries")
    import generative_between as gb

    extracted_cache = {}
    insertions = []
    reg_reports = []
    subdivide_sources = set()
    for entry in items:
        require(isinstance(entry, dict) and "after" in entry and "source" in entry, "Each inbetween requires after and source")
        idx = integer(entry["after"], 0, len(poses) - 1)
        if entry.get("subdivide", False):
            subdivide_sources.add(idx)
        next_idx = (idx + 1) % len(poses)
        src_path = (base_dir / entry["source"]).resolve()
        require(src_path.is_file(), f"Missing inbetween sheet: {entry['source']}")
        cache_key = (str(src_path), entry.get("key"))
        if cache_key not in extracted_cache:
            im_bgr = cv.imread(str(src_path), cv.IMREAD_UNCHANGED)
            require(im_bgr is not None, f"Could not decode image: {entry['source']}")
            if im_bgr.ndim == 2:
                im_rgba = cv.cvtColor(im_bgr, cv.COLOR_GRAY2RGBA)
            elif im_bgr.shape[2] == 3:
                im_rgba = cv.cvtColor(im_bgr, cv.COLOR_BGR2RGBA)
            else:
                im_rgba = cv.cvtColor(im_bgr, cv.COLOR_BGRA2RGBA)
            extracted_cache[cache_key] = gb.extract_cels(
                im_rgba,
                expected_count=entry.get("expectedCount"),
                key=entry.get("key"),
            )
        all_cels, ext_meta = extracted_cache[cache_key]
        if "cel" in entry:
            ci = integer(entry["cel"], 0, len(all_cels) - 1)
            picked = [all_cels[ci]]
        elif "cels" in entry:
            require(isinstance(entry["cels"], list) and entry["cels"], "cels must be non-empty index list")
            picked = [all_cels[integer(ci, 0, len(all_cels) - 1)] for ci in entry["cels"]]
        else:
            picked = list(all_cels)
        reg_cels, reg_meta = gb.register_inbetweens(
            poses[idx][0],
            poses[next_idx][0],
            picked,
            anchor=entry.get("anchor", "foot"),
            pivot=pivot,
        )
        ins_item = {"after": idx, "cels": reg_cels}
        if "weights" in entry:
            ins_item["weights"] = entry["weights"]
        insertions.append(ins_item)
        reg_reports.append({"after": idx, "target": next_idx, "source": entry["source"], "extraction": ext_meta, "registration": reg_meta})

    tagged = [(im, {"ticks": ticks}) for im, ticks in poses]
    spliced, splice_report = gb.splice_timeline(tagged, insertions)
    spliced_set = {iv["source"] for iv in splice_report["intervals"] if iv["inserted"] > 0}
    next_poses = [(im, meta["ticks"]) for im, meta in spliced]
    pre_meta = [
        {
            "source": meta["source"],
            "generated": bool(meta.get("generated", False)),
            "generative": meta["source"] in spliced_set,
            "protectFromFlow": (meta["source"] in spliced_set) and (meta["source"] not in subdivide_sources),
        }
        for _, meta in spliced
    ]
    return next_poses, pre_meta, {"splicing": splice_report, "registrations": reg_reports}


def write_atlas(dest, frames, pivot, loop):
    h, w = frames[0][0].shape[:2]
    cols = max(1, round(math.sqrt(len(frames) * h / w)))
    rows = math.ceil(len(frames) / cols)
    require(max(cols * (w + 4), rows * (h + 4)) <= 8192, "Use a smaller atlas")
    sheet = np.zeros((rows * (h + 4), cols * (w + 4), 4), np.uint8)
    cells = []
    for k, (im, meta) in enumerate(frames):
        x = (k % cols) * (w + 4) + 2
        y = (k // cols) * (h + 4) + 2
        sheet[y : y + h, x : x + w] = im
        cells.append({**meta, "box": [x, y, w, h]})
    ok, encoded = cv.imencode(
        ".webp", cv.cvtColor(sheet, cv.COLOR_RGBA2BGRA), [cv.IMWRITE_WEBP_QUALITY, 101]
    )
    require(ok, "WebP encoding failed")
    restored = cv.cvtColor(
        cv.imdecode(encoded, cv.IMREAD_UNCHANGED), cv.COLOR_BGRA2RGBA
    )
    require(
        np.array_equal(restored[:, :, 3], sheet[:, :, 3])
        and np.array_equal(restored[sheet[:, :, 3] > 0], sheet[sheet[:, :, 3] > 0]),
        "Atlas round trip failed",
    )
    (dest / "atlas.webp").write_bytes(encoded.tobytes())
    data = dict(
        format="playx/clip/1",
        hz=60,
        loop=loop,
        pivot=pivot,
        frames=cells,
        width=sheet.shape[1],
        height=sheet.shape[0],
        sha256=hashlib.sha256(encoded).hexdigest(),
    )
    (dest / "clip.json").write_text(json.dumps(data, indent=2) + "\n")
    return len(encoded)


def track(raw, fps, spec):
    points = spec["track"]
    require(
        isinstance(points, dict) and 1 <= len(points) <= 64,
        "Supply 1..64 named track points",
    )
    h, w = raw[0].shape[:2]
    pos = np.array([point(p) for p in points.values()], np.float32) * np.float32(
        [w - 1, h - 1]
    )
    prev = cv.cvtColor(raw[0], cv.COLOR_RGBA2GRAY)
    live = np.ones(len(pos), bool)
    paths = {name: [[0, *v]] for name, v in points.items()}
    lost = {}
    for i, img in enumerate(raw[1:], 1):
        gray = cv.cvtColor(img, cv.COLOR_RGBA2GRAY)
        new, a, _ = cv.calcOpticalFlowPyrLK(prev, gray, pos, None)
        old, b, _ = cv.calcOpticalFlowPyrLK(gray, prev, new, None)
        valid = (
            (a.ravel() > 0)
            & (b.ravel() > 0)
            & (np.linalg.norm(pos - old, axis=1) < 1.5)
        )
        valid &= ((new >= 0) & (new <= np.float32([w - 1, h - 1]))).all(axis=1)
        live &= valid
        for j, name in enumerate(points):
            if live[j]:
                paths[name].append(
                    [i / fps, float(new[j, 0] / (w - 1)), float(new[j, 1] / (h - 1))]
                )
            else:
                lost.setdefault(name, i)
        prev = gray
        pos[live] = new[live]
    return dict(
        format="playx/tracks/1", width=w, height=h, tracks=paths, firstLost=lost
    )


def run(job, target):
    spec = json.loads(job.read_text())
    require(isinstance(spec, dict), "Expected a JSON job")
    allowed = {
        "source",
        "fps",
        "start",
        "count",
        "crop",
        "key",
        "tolerance",
        "feather",
        "opaque",
        "maxSide",
        "pivot",
        "loop",
        "hold",
        "factor",
        "maxBadFraction",
        "maxMovingFraction",
        "track",
        "cells",
        "segment",
        "pose",
        "between",
        "inbetweens",
        "guides",
    }
    require(not set(spec) - allowed, "Unknown job field: " + str(set(spec) - allowed))
    for name in ["loop", "opaque", "guides"]:
        require(type(spec.get(name, False)) is bool, "Invalid boolean")
    require(not ("track" in spec and "cells" in spec), "Tracking requires video")
    require(not ("pose" in spec and "cells" in spec), "Pose capture requires video")
    require(not ("pose" in spec and "track" in spec), "Choose track or pose per job")
    require(
        not ("opaque" in spec and spec["opaque"] and "key" in spec),
        "Choose key or opaque",
    )
    has_segment = bool(spec.get("segment"))
    if "segment" in spec:
        require(
            isinstance(spec["segment"], (bool, dict)),
            "segment must be boolean or object",
        )
    if has_segment:
        require(
            not spec.get("opaque") and "key" not in spec,
            "segment replaces top-level key and opaque",
        )
    has_pose = bool(spec.get("pose"))
    if "pose" in spec:
        require(
            isinstance(spec["pose"], (bool, dict)),
            "pose must be boolean or object",
        )

    source = (job.parent / spec["source"]).resolve()
    require(not target.exists(), "Choose a new output folder")
    raw, fps = decode(source, spec)
    digest = hashlib.sha256()
    with source.open("rb") as src:
        for piece in iter(lambda: src.read(1024 * 1024), b""):
            digest.update(piece)
    report = dict(
        sourceSha256=digest.hexdigest(), visualApproval=False, decoded=len(raw), fps=fps
    )
    with tempfile.TemporaryDirectory(dir=target.parent, prefix=".motion-") as temp:
        folder = Path(temp)
        if "track" in spec:
            result = track(raw, fps, spec)
            report["firstLost"] = result["firstLost"]
            (folder / "tracks.json").write_text(json.dumps(result, indent=2) + "\n")
        elif has_pose:
            import pose_capture as pc

            pose_cfg = (
                {**spec["pose"]}
                if isinstance(spec["pose"], dict)
                else {}
            )
            pose_cfg.setdefault("loop", spec.get("loop", False))
            for mkey in ("poseModel", "detectorModel", "mediapipeModel"):
                if mkey in pose_cfg and isinstance(pose_cfg[mkey], str) and pose_cfg[mkey] not in ("auto", "none"):
                    mp = Path(pose_cfg[mkey])
                    if not mp.is_absolute():
                        pose_cfg[mkey] = str((job.parent / mp).resolve())
            pose_doc = pc.capture_frames(raw, fps, pose_cfg)
            overlay = pc.render_overlay_sheet(raw, pose_doc)
            cv.imwrite(
                str(folder / "overlay.png"),
                cv.cvtColor(overlay, cv.COLOR_RGB2BGR),
            )
            (folder / "pose.json").write_text(json.dumps(pose_doc, indent=2) + "\n")
            valid_n = sum(1 for f in pose_doc["frames"] if f.get("valid", True))
            report["pose"] = {
                "validFrames": valid_n,
                "totalFrames": len(pose_doc["frames"]),
                "coverage": round(valid_n / max(1, len(pose_doc["frames"])), 4),
                "joints": len(pose_doc["joints"]),
                "hasWorld3d": any(bool(f.get("world3d")) for f in pose_doc["frames"]),
                "gait": pose_doc.get("gait"),
            }
        else:
            active_raw = raw
            active_spec = dict(spec)
            if has_segment:
                import segment_subject as ss

                seg_cfg = (
                    {**spec["segment"]}
                    if isinstance(spec["segment"], dict)
                    else {}
                )
                seg_cfg.setdefault("loop", spec.get("loop", False))
                clean_rgba, seg_report = ss.segment_frames(
                    raw, seg_cfg, fps=fps, base_dir=job.parent
                )
                contact = ss.render_contact_sheet(
                    raw,
                    clean_rgba,
                    registration=seg_report.get("registration"),
                    roi_boxes=seg_report.get("roiBoxes"),
                )
                cv.imwrite(
                    str(folder / "contact.png"),
                    cv.cvtColor(contact, cv.COLOR_RGB2BGR),
                )
                reg = seg_report["registration"]
                ux, uy, uw, uh = reg["unionBox"]
                if "cells" not in spec and uw > 0 and uh > 0:
                    fh, fw = clean_rgba.shape[1:3]
                    x0 = max(0, ux - 4)
                    y0 = max(0, uy - 4)
                    x1 = min(fw, ux + uw + 4)
                    y1 = min(fh, uy + uh + 4)
                    tw, th = x1 - x0, y1 - y0
                    active_raw = clean_rgba[:, y0:y1, x0:x1]
                    if "pivot" not in spec:
                        ax, ay = reg["restAnchor"]
                        active_spec["pivot"] = [
                            min(1.0, max(0.0, (ax - x0) / max(1, tw))),
                            min(1.0, max(0.0, (ay - y0) / max(1, th))),
                        ]
                else:
                    active_raw = clean_rgba
                    if "pivot" not in spec:
                        active_spec["pivot"] = reg["suggestedPivot"]
                report["segmentation"] = {
                    "mode": seg_report.get("mode"),
                    "tier": seg_report.get("tier"),
                    "meanConfidence": seg_report.get("meanConfidence"),
                    "minConfidence": seg_report.get("minConfidence"),
                    "reviewFrames": seg_report.get("reviewFrames", []),
                    "unionBox": reg["unionBox"],
                    "restAnchor": reg["restAnchor"],
                }

            poses, pivot = exposures(active_raw, fps, active_spec)
            pre_meta = None
            if "inbetweens" in active_spec:
                poses, pre_meta, gen_rep = _apply_generative_inbetweens(
                    poses, pivot, active_spec["inbetweens"], job.parent
                )
                report["generativeInbetweens"] = gen_rep

            frames, checks = bake(
                poses, active_spec, base_dir=job.parent, pre_meta=pre_meta
            )
            ticks = sum(d["ticks"] for _, d in frames)
            require(ticks == sum(t for _, t in poses), "Duration drift")
            boxes = [rgba_box(im) for im, _ in poses]
            h, w = poses[0][0].shape[:2]
            edges = [
                i
                for i, (x, y, bw, bh) in enumerate(boxes)
                if x == 0 or y == 0 or x + bw == w or y + bh == h
            ]
            report.update(
                keys=len(poses),
                frames=len(frames),
                ticks=ticks,
                boxes=boxes,
                edgeFrames=edges,
                intervals=checks,
                atlasBytes=write_atlas(folder, frames, pivot, spec.get("loop", False)),
            )
            flagged = [c for c in checks if c["status"] == "review-hold"]
            (folder / "repairs.txt").write_text(
                "\n".join(
                    f"Between poses {c['source']} and {c['target']}: supply a drawn passing pose. Keep the original root, scale, lighting and grip. Preserve the contact time."
                    for c in flagged
                )
            )
            if flagged and active_spec.get("guides", False):
                import generative_between as gb

                guides_root = folder / "guides"
                guides_root.mkdir(exist_ok=True)
                for c in flagged:
                    si, ti = c["source"], c["target"]
                    gb.compose_between_guide(
                        poses[si][0],
                        poses[ti][0],
                        pivot=pivot,
                        output_dir=guides_root / f"pair-{si}-{ti}",
                    )
        (folder / "report.json").write_text(json.dumps(report, indent=2) + "\n")
        require(not target.exists(), "Choose a new output folder")
        folder.rename(target)
    print(target)


if __name__ == "__main__":
    try:
        run(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve())
    except Exception as exc:
        sys.exit(str(exc))
