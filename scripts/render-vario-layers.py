"""Renders each VarioBot layer to a transparent WebP from one shared camera, so the page can stack them.

Usage:
  blender -b --factory-startup --python-exit-code 1 -P scripts/render-vario-layers.py -- \
    <uncompressed parts.glb from build-storm-parts.py> <board top.png> src/assets/vario
"""

import sys
from math import cos, radians, sin
from pathlib import Path

import bpy
from mathutils import Vector

parts, board_top, out = map(Path, sys.argv[sys.argv.index("--") + 1 :])
LAYERS = {
    "drive": ("mobility", "wheel", "motor"),
    "controller": ("controller", "urc", "board"),
    "power": ("power", "battery", "switch"),
    "lidar": ("deck", "lidar"),
    "roof": ("roof",),
}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(parts))
for obj in [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("robot.")]:
    bpy.data.objects.remove(obj)
robot = [o for o in bpy.data.objects if o.type == "MESH"]

bpy.ops.mesh.primitive_plane_add(size=1, location=(-0.15, 0, 0.497))
board = bpy.context.object
board.name = "robot.board"
board.scale = (1.1, 0.9, 1)
material = bpy.data.materials.new("board")
material.use_nodes = True
image = material.node_tree.nodes.new("ShaderNodeTexImage")
image.image = bpy.data.images.load(str(board_top))
shader = material.node_tree.nodes["Principled BSDF"]
shader.inputs["Roughness"].default_value = 0.4
material.node_tree.links.new(image.outputs["Color"], shader.inputs["Base Color"])
board.data.materials.append(material)
robot.append(board)

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 48
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = 1200, 1200
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.4

world = bpy.data.worlds.new("sky")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.72, 0.85, 1, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.75
scene.world = world

target = Vector((0, 0, 0.75))
azimuth, elevation = radians(216), radians(32)
direction = Vector((cos(azimuth) * cos(elevation), sin(azimuth) * cos(elevation), sin(elevation)))
camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
camera.data.type, camera.data.ortho_scale = "ORTHO", 2.9
camera.location = target + direction * 12
camera.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(camera)
scene.camera = camera

for at, size, power in (((-3, 1.5, 6), 3, 420), ((1, -5, 3), 4, 130)):
    light = bpy.data.objects.new("light", bpy.data.lights.new("light", "AREA"))
    light.data.size, light.data.energy = size, power
    light.location = at
    light.rotation_euler = (target - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(light)

scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 85
for layer, names in LAYERS.items():
    for obj in robot:
        obj.hide_render = not obj.name.removeprefix("robot.").startswith(names)
    scene.render.filepath = str(out / f"layer-{layer}.webp")
    bpy.ops.render.render(write_still=True)
