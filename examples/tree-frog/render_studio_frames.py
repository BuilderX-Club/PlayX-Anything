"""Render dual-view studio animation frames (play + side) for any rigged PlayX creature .blend."""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
blend_file = Path(argv[0]).resolve()
frames_dir = Path(argv[1]).resolve()
kind = argv[2] if len(argv) > 2 else "chameleon"
frames_dir.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=str(blend_file))
scene = bpy.context.scene

scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 640
scene.render.resolution_y = 440
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.eevee.taa_render_samples = 20
if hasattr(scene.view_settings, "view_transform"):
    scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = 0.0

bpy.ops.mesh.primitive_plane_add(size=4.5, location=(0.0, 0.0, -0.0002))
floor = bpy.context.active_object
fmat = bpy.data.materials.new("WarmStudioFloor")
fbsdf = fmat.node_tree.nodes["Principled BSDF"]
fbsdf.inputs["Base Color"].default_value = (0.835, 0.818, 0.752, 1.0)
fbsdf.inputs["Roughness"].default_value = 0.96
if "Specular IOR Level" in fbsdf.inputs:
    fbsdf.inputs["Specular IOR Level"].default_value = 0.02
floor.data.materials.append(fmat)

sdata = bpy.data.lights.new(name="SoftContactSun", type="SUN")
sdata.energy = 0.85
sdata.color = (1.0, 0.97, 0.92)
sdata.angle = math.radians(16.0)
sobj = bpy.data.objects.new("SoftContactSun", sdata)
scene.collection.objects.link(sobj)
sobj.location = (1.0, -1.2, 1.8)
sobj.rotation_euler = tuple(math.radians(a) for a in (36, 12, -32))

cam_data = bpy.data.cameras.new("StudioCam")
cam_data.lens = 64.0
cam_obj = bpy.data.objects.new("StudioCam", cam_data)
scene.collection.objects.link(cam_obj)
scene.camera = cam_obj

if kind == "frog":
    target = Vector((0.0, 0.0, 0.082))
    views = [
        ("side", Vector((-0.68, 0.0, 0.105))),
        ("play", Vector((-0.48, -0.50, 0.24))),
    ]
else:
    target = Vector((0.0, -0.012, 0.102))
    views = [
        ("side", Vector((-1.06, -0.012, 0.114))),
        ("play", Vector((-0.70, -0.76, 0.30))),
    ]


def aim_camera(pos: Vector):
    cam_obj.location = pos
    direction = (target - pos).normalized()
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


n_total = scene.frame_end
for vname, cpos in views:
    vdir = frames_dir / vname
    vdir.mkdir(parents=True, exist_ok=True)
    aim_camera(cpos)
    for f in range(1, n_total + 1):
        scene.frame_set(f)
        scene.render.filepath = str(vdir / f"f_{f:03d}.png")
        bpy.ops.render.render(write_still=True)

print("RENDERED_STUDIO_FRAMES", kind, n_total, str(frames_dir))
