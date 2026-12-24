"""Builds src/assets/storm/parts.glb, the 3D parts of the home page hero.

Usage:
  kicad-cli pcb export glb -f --subst-models --no-dnp -o <controller.glb> <URC.kicad_pcb>
  kicad-cli pcb export glb -f --subst-models --no-dnp -o <devboard.glb> <rp2350-devboard.kicad_pcb>
  blender -b --factory-startup --python-exit-code 1 -P scripts/build-storm-parts.py -- \
    <variobot checkout> <controller.glb> <devboard.glb> <out.glb>
  bunx @gltf-transform/cli meshopt <out.glb> src/assets/storm/parts.glb

Shells come from github.com/spikonado/variobot. The boards are github.com/spikonado/URC and
PCBBench's rp2350-devboard. Wheels, motors, battery, switch and lidar are simplified here.
Each node is named <product>.<part>, and its translation is its place in the finished product.
"""

import sys
from math import cos, pi, radians, sin
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

variobot, controller_glb, devboard_glb, out = map(Path, sys.argv[sys.argv.index("--") + 1 :])

SHELL, BLACK, STEEL = "eef1f3", "1c2126", "b9c2cb"
YELLOW, ORANGE, BLUE, RED = "f5b50f", "f0672a", "2f6fc4", "d8231f"
FLOORS = {"mobility": 0, "controller": 33, "power": 76, "deck": 104, "roof": 167}
DEVBOARD_SCALE = 2.6

bpy.ops.wm.read_factory_settings(use_empty=True)
material = bpy.data.materials.new("part")
material.use_nodes = True
colors = material.node_tree.nodes.new("ShaderNodeVertexColor")
colors.layer_name = "Color"
shader = material.node_tree.nodes["Principled BSDF"]
shader.inputs["Roughness"].default_value = 0.5
material.node_tree.links.new(colors.outputs["Color"], shader.inputs["Base Color"])


def linear(swatch):
    return [(c / 255) ** 2.2 for c in bytes.fromhex(swatch)] + [1]


def paint(obj, swatch=None):
    """Move material colors into vertex colors so every part shares one material."""
    mesh = obj.data
    swatch = swatch or (None if mesh.materials else STEEL)
    palette = [linear(swatch)] if swatch else [base_color(m) for m in mesh.materials]
    layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    for face in mesh.polygons:
        color = palette[0 if swatch else face.material_index]
        for corner in face.loop_indices:
            layer.data[corner].color = color
    mesh.materials.clear()
    mesh.materials.append(material)
    return obj


def base_color(source):
    node = source.node_tree.nodes.get("Principled BSDF")
    return list(node.inputs["Base Color"].default_value) if node else [0.5, 0.5, 0.5, 1]


def decimate(obj, faces):
    if len(obj.data.polygons) <= faces:
        return
    modifier = obj.modifiers.new("decimate", "DECIMATE")
    modifier.ratio = faces / len(obj.data.polygons)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def finish(name, objects, scale=1.0):
    """Join objects given in millimetres into one node, centered on its own bounds."""
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.data.transform(obj.matrix_world)
        obj.matrix_world = Matrix.Identity(4)
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = obj.data.name = name
    obj.data.transform(Matrix.Scale(scale / 100, 4))
    corners = [Vector(c) for c in obj.bound_box]
    center = sum(corners, Vector()) / 8
    obj.data.transform(Matrix.Translation(-center))
    obj.location = center
    obj.data.shade_smooth()
    obj.data.set_sharp_from_angle(angle=radians(32))
    return obj


def box(size, at, swatch, bevel=0.6):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    obj = bpy.context.object
    obj.data.transform(Matrix.Diagonal((*size, 1)))
    if bevel:
        modifier = obj.modifiers.new("bevel", "BEVEL")
        modifier.width, modifier.segments = bevel, 2
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    return paint(obj, swatch)


def cylinder(radius, depth, at, swatch, axis="Z", sides=40, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=depth, vertices=sides, location=at)
    obj = bpy.context.object
    if bevel:
        modifier = obj.modifiers.new("bevel", "BEVEL")
        modifier.width, modifier.segments, modifier.limit_method = bevel, 2, "ANGLE"
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    turn = {"Z": Matrix(), "X": Matrix.Rotation(pi / 2, 4, "Y"), "Y": Matrix.Rotation(pi / 2, 4, "X")}
    obj.data.transform(turn[axis])
    return paint(obj, swatch)


def shell(name, file, faces):
    bpy.ops.wm.stl_import(filepath=str(variobot / "assembly/stl" / file))
    obj = bpy.context.object
    obj.location.z = FLOORS[name]
    bpy.context.view_layer.update()
    decimate(obj, faces)
    paint(obj, SHELL)
    posts = []
    if name == "deck":
        posts = [cylinder(2.6, 60, (x, y, 137), "e0a34e", sides=6) for x in (-70, 70) for y in (-70, 70)]
    finish(f"robot.{name}", [obj, *posts])


def wheel(index, x, y):
    side = 1 if y > 0 else -1
    bodies = [cylinder(15, 23, (0, 0, 0), YELLOW, "Y", 32, 1)]
    for face in (-1, 1):
        bodies.append(cylinder(20, 1.6, (0, face * 11.4, 0), YELLOW, "Y", 40))
        bodies.append(cylinder(6, 2.4, (0, face * 12, 0), STEEL, "Y", 24))
    hand = side * (1 if x > 0 else -1)
    for i in range(9):
        angle = 2 * pi * i / 9
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8)
        roller = bpy.context.object
        roller.data.transform(Matrix.Diagonal((6.2, 16, 6.2, 1)))
        roller.data.transform(Matrix.Rotation(hand * radians(45), 4, "Z"))
        roller.data.transform(Matrix.Translation((0, 0, 18.4)))
        roller.data.transform(Matrix.Rotation(angle, 4, "Y"))
        bodies.append(paint(roller, BLACK))
    for body in bodies:
        body.location += Vector((x, y, 6.4))
    bpy.context.view_layer.update()
    finish(f"robot.wheel{index}", bodies)


def motor(index, x, y):
    side = 1 if y > 0 else -1
    finish(
        f"robot.motor{index}",
        [
            box((12, 10, 10), (x, side * 28, 7), "d9a441"),
            cylinder(6, 15, (x, side * 15, 7), STEEL, "Y", 28, 0.6),
            box((13, 3, 12), (x, side * 6, 7), "1f7a4d", 0.2),
            box((24, 14, 9), (x, side * 22, 7.5), ORANGE),
            cylinder(1.5, 10, (x, side * 37, 7), STEEL, "Y", 12),
        ],
    )


def boards(path, offset, smallest):
    """Import a KiCad GLB in millimetres and split off its substrate, which the page textures."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    parts = []
    for obj in [o for o in bpy.data.objects if o not in before]:
        if obj.type != "MESH":
            continue
        world = obj.matrix_world.copy()
        obj.parent = None
        obj.data = obj.data.copy()
        obj.data.transform(Matrix.Translation(offset) @ Matrix.Scale(1000, 4) @ world)
        obj.matrix_world = Matrix.Identity(4)
        parts.append(obj)
    bpy.context.view_layer.update()
    parts.sort(key=lambda o: o.dimensions.x * o.dimensions.y, reverse=True)
    for obj in parts[1:]:
        decimate(obj, 500 if max(obj.dimensions) > 6 else 60)
        paint(obj)
    kept = [o for o in parts[1:] if max(o.dimensions) > smallest]
    for obj in [parts[0], *(o for o in parts[1:] if o not in kept)]:
        bpy.data.objects.remove(obj)
    return kept


shell("mobility", "mobility_layer_48mm_n20_mecanum.stl", 5000)
shell("controller", "controller_layer_urc.stl", 4500)
shell("power", "power_layer_4s1p_18650.stl", 4500)
shell("deck", "top_deck_rplidar_a1.stl", 4500)
shell("roof", "roof.stl", 4500)

corners = [(48, 60), (48, -60), (-48, 60), (-48, -60)]
for i, (x, y) in enumerate(corners):
    wheel(i, x, y)
    motor(i, x, y)

finish("robot.urc", boards(controller_glb, (-165, 100, 48), 2.6))

finish(
    "robot.battery",
    [cylinder(9, 66, (0, (i - 1.5) * 18.4, 89), BLUE, "X", 32, 1) for i in range(4)]
    + [box((9, 76, 20), (x, 0, 89), BLACK, 1) for x in (-18, 18)],
)
turn = Matrix.Translation((-79, 79, 91)) @ Matrix.Rotation(radians(135), 4, "Z")
switch = [
    box((8, 20, 20), (-6, 0, 0), BLACK),
    cylinder(6, 6, (1, 0, 0), STEEL, "X", 24),
    box((22, 15, 13), (15, 0, 3), RED, 3),
]
for obj in switch:
    obj.matrix_world = turn @ Matrix.Translation(obj.location)
finish("robot.switch", switch)
finish(
    "robot.lidar",
    [
        cylinder(35, 14, (0, 0, 121), "2a323c", bevel=2),
        box((52, 44, 13), (-24, 0, 120), "2a323c", 6),
        cylinder(33, 5, (0, 0, 131), "12161b"),
        cylinder(35, 21, (0, 0, 144), "39434f", bevel=2.5),
        box((3, 26, 9), (34, 0, 145), "0c0f12", 1),
    ],
)

parts = sorted(
    boards(devboard_glb, (-114, 89.25, 0), 0),
    key=lambda o: o.dimensions.x * o.dimensions.y,
    reverse=True,
)
for i, obj in enumerate(parts[:13]):
    finish(f"board.part{i}", [obj], DEVBOARD_SCALE)
finish("board.passives", parts[13:], DEVBOARD_SCALE)

for empty in [o for o in bpy.data.objects if o.type != "MESH"]:
    bpy.data.objects.remove(empty)

bpy.ops.export_scene.gltf(
    filepath=str(out),
    export_format="GLB",
    export_vertex_color="ACTIVE",
    export_all_vertex_colors=False,
    export_texcoords=False,
    export_animations=False,
)
