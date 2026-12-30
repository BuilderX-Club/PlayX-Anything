"""Run only via blender.mjs in an isolated Blender process. No UI session edits."""

import hashlib
import json
import math
from pathlib import Path
import sys
import time
from array import array

import bpy
from mathutils import Vector

source, root = map(Path, sys.argv[sys.argv.index("--") + 1 :])
plan = json.loads((root / "brief.json").read_text(encoding="utf8"))
metrics = {"inputBytes": source.stat().st_size}
notes = []
report = {
    "source": source.name,
    "status": "started",
    "metrics": metrics,
    "warnings": notes,
    "views": [],
    "settings": {
        k: v for k, v in plan.items() if k not in ("evidence", "intent", "limits")
    },
}


def save():
    (root / "report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf8"
    )


def inspect_scene(scene):
    graph = bpy.context.evaluated_depsgraph_get()
    lo, hi = [math.inf] * 3, [-math.inf] * 3
    visited = 0
    meshes = {}
    triangles = objects = 0
    for inst in graph.object_instances:
        obj = inst.object
        if (
            obj.type not in {"MESH", "CURVE", "FONT", "SURFACE", "META"}
            or obj.hide_render
            or not inst.show_self
        ):
            continue
        objects += 1
        # Local boxes grow under rotation, and armature/shape modifiers deform vertices per frame.
        # Evaluate inst.object.to_mesh() when modifiers are present so skeletal foot contact and bounds are exact.
        matrix = inst.matrix_world.copy()
        eval_mesh = None
        if obj.type == "MESH" and (obj.modifiers or getattr(obj.data, "shape_keys", None)):
            try:
                eval_mesh = obj.to_mesh()
            except Exception:
                eval_mesh = None
        mesh_src = eval_mesh if eval_mesh is not None else (obj.data if obj.type == "MESH" else None)
        try:
            if (
                mesh_src is not None
                and len(mesh_src.vertices)
                and visited + len(mesh_src.vertices) <= 2000000
            ):
                visited += len(mesh_src.vertices)
                points = [matrix @ v.co for v in mesh_src.vertices]
            else:
                points = [matrix @ Vector(pt) for pt in obj.bound_box]
                if "conservativeBounds" not in report:
                    report["conservativeBounds"] = True
                    notes.append(
                        "Bounds include conservative boxes for complex or non-mesh items"
                    )
            for pt in points:
                for axis, x in enumerate(pt):
                    if not math.isfinite(x):
                        raise ValueError("Invalid bounds on " + obj.name)
                    if x < lo[axis]:
                        lo[axis] = x
                    if x > hi[axis]:
                        hi[axis] = x
            if mesh_src is not None:
                n = len(mesh_src.loops) - 2 * len(mesh_src.polygons)
                triangles += n
                meshes.setdefault(obj.original.data.as_pointer(), obj.original.data)
                if not n and not obj.modifiers and len(mesh_src.vertices):
                    notes.append("Mesh without faces: " + obj.name)
        finally:
            if eval_mesh is not None:
                obj.to_mesh_clear()
    if not objects:
        raise ValueError("No visible geometry to frame")
    low, high = Vector(lo), Vector(hi)
    if (high - low).length < 1e-7 or (
        meshes
        and triangles == 0
        and all(o.type in {"MESH", "EMPTY", "LIGHT", "CAMERA"} for o in scene.objects)
    ):
        raise ValueError("Degenerate scene bounds")
    return objects, triangles, meshes, low, high


def audit(scene):
    from collections import defaultdict

    modlist = []
    for obj in scene.objects:
        for mod in obj.modifiers:
            if mod.type in {
                "SUBSURF",
                "MULTIRES",
                "NODES",
                "REMESH",
                "FLUID",
                "CLOTH",
                "PARTICLE_SYSTEM",
                "SOFT_BODY",
                "BOOLEAN",
            }:
                cache = getattr(mod, "point_cache", None)
                modlist.append(
                    {
                        "object": obj.name,
                        "modifier": mod.type,
                        "baked": getattr(cache, "is_baked", None),
                        "renderLevels": getattr(mod, "render_levels", None),
                    }
                )
    report["inspectModifiers"] = modlist
    if modlist:
        notes.append("Review render subdivision and simulation caches before scale-up")
    textures = []
    for image in bpy.data.images:
        if image.type in {"RENDER_RESULT", "COMPOSITING"}:
            continue
        if (
            image.source in {"FILE", "TILED", "SEQUENCE", "MOVIE"}
            and not image.packed_file
            and not Path(
                bpy.path.abspath(image.filepath, library=image.library)
            ).is_file()
        ):
            notes.append("Verify image path or pattern: " + image.name)
        textures.append(
            {
                "name": image.name,
                "size": list(image.size),
                "packed": bool(image.packed_file),
            }
        )
    report["textures"] = textures
    metrics["textureEdge"] = max((max(i["size"]) for i in textures), default=0)
    metrics["materials"] = sum(m.users > 0 for m in bpy.data.materials)
    metrics["objects"] = metrics["triangles"] = 0
    union = {}
    bounds = []
    report["frames"] = []
    for frame in sorted(plan["frames"]):
        scene.frame_set(frame)
        objs, tris, meshes, low, high = inspect_scene(scene)
        bounds.append((low, high))
        if "groundZ" in plan:
            gap=low.z-plan["groundZ"]
            if abs(gap)>1e-4:
                notes.append(f"Frame {frame}: lowest point relative to expected floor is {gap:+.5f} Blender units")
        metrics["objects"] = max(metrics["objects"], objs)
        metrics["triangles"] = max(metrics["triangles"], tris)
        union.update(meshes)
        report["frames"].append(
            {
                "frame": frame,
                "objects": objs,
                "triangles": tris,
                "bounds": [list(low), list(high)],
            }
        )
    metrics["uniqueMeshes"] = len(union)
    metrics["linkedMeshes"] = sum(m.users > 1 for m in union.values())
    report["sockets"] = [
        obj.name for obj in scene.objects if obj.name.startswith("socket:")
    ]
    armatures = [obj for obj in scene.objects if obj.type == "ARMATURE"]
    if armatures:
        report["armatures"] = [
            {
                "name": a.name,
                "bones": len(a.data.bones),
                "action": a.animation_data.action.name
                if a.animation_data and a.animation_data.action
                else None,
            }
            for a in armatures
        ]
    if plan.get("loop") and len(plan["frames"]) >= 2:
        f_first, f_last = min(plan["frames"]), max(plan["frames"])
        def snapshot_deformed(f_idx):
            scene.frame_set(f_idx)
            g = bpy.context.evaluated_depsgraph_get()
            pts_out = []
            for ob in sorted((o for o in scene.objects if o.type == "MESH" and not o.hide_render), key=lambda x: x.name):
                eo = ob.evaluated_get(g)
                em = eo.to_mesh()
                try:
                    mw = eo.matrix_world
                    pts_out.extend(mw @ v.co for v in em.vertices)
                finally:
                    eo.to_mesh_clear()
            return pts_out
        p0, p1 = snapshot_deformed(f_first), snapshot_deformed(f_last + 1)
        if p0 and len(p0) == len(p1):
            seam_delta = round(max((a - b).length for a, b in zip(p0, p1)), 6)
            report["loopSeamDelta"] = seam_delta
            if seam_delta > 0.005:
                notes.append(f"Loop seam vertex delta between frame {f_first} and {f_last + 1} is {seam_delta:.5f} Blender units")
    # Equal vertex and face arrays are review candidates only. UVs, materials, skin and modifiers may differ.
    duplicates = defaultdict(list)
    for m in union.values():
        h = hashlib.sha256()
        for data, key, kind, n in [
            (m.vertices, "co", "f", 3),
            (m.loops, "vertex_index", "i", 1),
            (m.polygons, "loop_total", "i", 1),
        ]:
            buf = array(kind, [0]) * (len(data) * n)
            data.foreach_get(key, buf)
            h.update(buf)
        duplicates[h.hexdigest()].append(m.name)
    report["possibleDuplicates"] = [v for v in duplicates.values() if len(v) > 1]
    if report["possibleDuplicates"]:
        notes.append(
            "Possible duplicate local geometry. Compare seams, materials and rigging before linking."
        )
    low, high = [
        Vector([fn(pair[j][i] for pair in bounds) for i in range(3)])
        for j, fn in enumerate((min, max))
    ]
    return (low + high) / 2, (high - low).length / 2


def aim(obj, center):
    obj.rotation_euler = (center - obj.location).to_track_quat("-Z", "Y").to_euler()


def review():
    t = time.perf_counter()
    is_glb = source.suffix.lower() == ".glb"
    if is_glb:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        ok = bpy.ops.import_scene.gltf(filepath=str(source))
    else:
        ok = bpy.ops.wm.open_mainfile(
            filepath=str(source), load_ui=False, use_scripts=False
        )
    if "FINISHED" not in ok:
        raise ValueError("Cannot open input")
    metrics["loadSeconds"] = round(time.perf_counter() - t, 3)
    scene = bpy.context.scene
    if scene.library:
        raise ValueError("Use a local editable scene")
    if "camera" in plan["views"] and not scene.camera:
        raise ValueError("No active camera on the source")
    original_frame = scene.frame_current
    center, radius = audit(scene)
    # Avoid tiny camera drift from float32 matrix decomposition during import.
    if radius > 0.001:
        digits = 6 - int(math.floor(math.log10(radius)))
        center = Vector(round(x, digits) for x in center)
        radius = round(radius, digits)
    scene.frame_set(original_frame)
    report["blender"] = bpy.app.version_string
    report["units"] = scene.unit_settings.system
    report["sourceFPS"] = scene.render.fps / scene.render.fps_base
    report["devices"] = []
    try:
        cp = bpy.context.preferences.addons["cycles"].preferences
        cp.refresh_devices()
        report["devices"] = [
            {"backend": d.type, "name": d.name, "enabled": bool(d.use)}
            for d in cp.devices
        ]
    except Exception as exc:
        notes.append("Device discovery unavailable: " + str(exc))
    report["gpuMemoryBytes"] = None
    metrics["peakRSSBytes"] = None
    # Save before adding review cameras and lights. Never replace the creator's file.
    target = root / "editable.blend"
    bpy.ops.wm.save_as_mainfile(
        filepath=str(target), copy=True, relative_remap=True, compress=True
    )
    metrics["blendBytes"] = target.stat().st_size
    if "FINISHED" not in bpy.ops.wm.open_mainfile(
        filepath=str(target), load_ui=False, use_scripts=False
    ):
        raise ValueError("Reopening the saved file failed")
    report["reopened"] = True
    scene = bpy.context.scene
    original_camera = scene.camera
    layer = bpy.data.collections.new("PlayX preview only")
    scene.collection.children.link(layer)
    camera = bpy.data.objects.new("Review", bpy.data.cameras.new("Review"))
    layer.objects.link(camera)
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = radius * 2.18
    camera.data.clip_start = max(1e-6, radius / 1000)
    camera.data.clip_end = radius * 20
    if is_glb or not any(o.type == "LIGHT" for o in scene.objects):
        world = bpy.data.worlds.new("Review sky")
        scene.world = world
        if not world.node_tree:
            world.use_nodes = True
        world.node_tree.nodes.get("Background").inputs[0].default_value = (
            0.135,
            0.17,
            0.245,
            1,
        )
        for idx, (pos, power, col) in enumerate(
            [
                ((-2, -3, 4), 230, (1, 0.87, 0.69)),
                ((3, -2, 1), 110, (0.64, 0.84, 1)),
                ((1, 2, 2.5), 310, (0.57, 0.84, 1)),
            ]
        ):
            lamp = bpy.data.lights.new("Review light " + str(idx), "AREA")
            lamp.energy = power * radius * radius
            lamp.color = col
            lamp.shape = "DISK"
            lamp.size = 3 * radius
            obj = bpy.data.objects.new(lamp.name, lamp)
            layer.objects.link(obj)
            obj.location = center + Vector(pos) * radius
            aim(obj, center)
        report["lighting"] = "temporary studio rig"
    else:
        report["lighting"] = "source scene"
    cfg = scene.render
    cfg.engine = {
        "cycles": "CYCLES",
        "eevee": "BLENDER_EEVEE",
        "workbench": "BLENDER_WORKBENCH",
    }[plan["engine"]]
    cfg.use_compositing = False
    cfg.use_sequencer = False
    cfg.use_multiview = False
    cfg.use_stamp = False
    source_ratio = (
        cfg.resolution_x * cfg.pixel_aspect_x / (cfg.resolution_y * cfg.pixel_aspect_y)
    )
    cfg.resolution_percentage = 100
    cfg.resolution_x = cfg.resolution_y = plan["width"]
    cfg.pixel_aspect_x = cfg.pixel_aspect_y = 1
    cfg.film_transparent = False
    cfg.image_settings.file_format = "PNG"
    cfg.image_settings.color_mode = "RGB"
    cfg.image_settings.color_depth = "8"
    cfg.use_border = cfg.use_crop_to_border = "crop" in plan
    if cfg.use_border:
        cfg.border_min_x, cfg.border_min_y, cfg.border_max_x, cfg.border_max_y = plan[
            "crop"
        ]
    if plan["engine"] == "cycles":
        scene.cycles.device = "CPU"
        scene.cycles.samples = plan["samples"]
        scene.cycles.use_denoising = True
        scene.cycles.seed = 0
        report["renderDevice"] = "CPU"
    if plan["engine"] == "workbench":
        scene.display.shading.color_type = "MATERIAL"
    angles = {
        "front": (0, 0),
        "side": (90, 0),
        "back": (180, 0),
        "top": (0, 90),
        "play": (plan["azimuth"], plan["elevation"]),
    }
    for view in plan["views"]:
        for f in plan["frames"]:
            scene.frame_set(f)
            cfg.resolution_x = cfg.resolution_y = plan["width"]
            if view == "camera":
                if source_ratio >= 1:
                    cfg.resolution_y = max(4, round(plan["width"] / source_ratio))
                else:
                    cfg.resolution_x = max(4, round(plan["width"] * source_ratio))
                scene.camera = original_camera
            else:
                scene.camera = camera
                az, el = map(math.radians, angles[view])
                camera.location = center + radius * 4 * Vector(
                    (
                        math.sin(az) * math.cos(el),
                        -math.cos(az) * math.cos(el),
                        math.sin(el),
                    )
                )
                aim(camera, center)
            fn = f"{view}-{f}.png"
            cfg.filepath = str(root / fn)
            start = time.perf_counter()
            if "FINISHED" not in bpy.ops.render.render(write_still=True):
                raise ValueError("Render failed: " + fn)
            with open(cfg.filepath, "rb") as handle:
                if handle.read(8) != b"\x89PNG\r\n\x1a\n":
                    raise ValueError("Missing PNG: " + fn)
            report["views"].append(
                {
                    "view": view,
                    "frame": f,
                    "file": fn,
                    "seconds": round(time.perf_counter() - start, 3),
                }
            )
            save()
    try:
        import resource

        metrics["peakRSSBytes"] = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss * (
            1 if sys.platform == "darwin" else 1024
        )
    except ImportError:
        pass
    report["status"] = "rendered"


try:
    review()
except Exception as exc:
    report.update(status="blocked", reason=str(exc))
    raise
finally:
    save()
