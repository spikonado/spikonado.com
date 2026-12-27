"""Renders the Vario images in src/assets/vario: each VarioBot layer from one shared camera, so the page
can stack them, and the Universal Robot Controller on its own.

First run the "Renders and simulation meshes" steps of github.com/spikonado/variobot's cad/README.md
up to `stack.py --hardware`. Then:
  blender -b --factory-startup --python-exit-code 1 -P scripts/render-vario.py -- \
    <variobot checkout> src/assets/vario
"""

import sys
from math import cos, radians, sin
from pathlib import Path

import bpy
from mathutils import Vector

variobot, out = map(Path, sys.argv[sys.argv.index("--") + 1 :])
sys.path.insert(0, str(variobot / "cad"))
import views  # noqa: E402

LAYERS = ("drive", "controller", "power", "lidar", "roof")

bpy.ops.wm.read_factory_settings(use_empty=True)
views.load("assembled", False)
bpy.context.view_layer.update()
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
controller = [o for o in meshes if not o.name[0].isdigit()]

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 96
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.view_settings.view_transform = "Khronos PBR Neutral"
scene.view_settings.exposure = 0
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 88

world = bpy.data.worlds.new("sky")
world.use_nodes = True
background = world.node_tree.nodes["Background"].inputs
background["Color"].default_value = (0.72, 0.85, 1, 1)
background["Strength"].default_value = 0.75
scene.world = world

camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
camera.data.type, camera.data.clip_end = "ORTHO", 6000
scene.collection.objects.link(camera)
scene.camera = camera

for at, size, power in (((-300, 150, 675), 300, 4200000), ((100, -500, 375), 400, 1300000)):
    light = bpy.data.objects.new("light", bpy.data.lights.new("light", "AREA"))
    light.data.size, light.data.energy = size, power
    light.location = at
    light.rotation_euler = (Vector((0, 0, 75)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(light)


def render(name, objects, target, azimuth, elevation, width, height, pixels):
    a, e = radians(azimuth), radians(elevation)
    direction = Vector((cos(a) * cos(e), sin(a) * cos(e), sin(e)))
    camera.location = Vector(target) + direction * 1500
    camera.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
    camera.data.ortho_scale = max(width, height)
    scene.render.resolution_x = pixels
    scene.render.resolution_y = round(pixels * height / width)
    for obj in meshes:
        obj.hide_render = obj not in objects
    scene.render.filepath = str(out / f"{name}.webp")
    bpy.ops.render.render(write_still=True)


for i, layer in enumerate(LAYERS):
    parts = [o for o in meshes if o.name.startswith(f"{i}_")]
    if layer == "controller":
        parts += controller
    render(f"layer-{layer}", parts, (0, 0, 75), 216, 32, 290, 290, 1400)
render("controller", controller, (-15, 0, 52), 236, 50, 150, 116, 1600)
