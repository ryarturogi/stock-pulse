"""Materials, parts and render settings that every scene of the film shares."""

import math
import random
from dataclasses import dataclass

import bpy
from mathutils import Euler, Matrix, Vector

GROUPS = ["key", "practical", "screens", "alarm", "sun"]


@dataclass(frozen=True)
class Era:
    name: str
    shell: tuple  # the large surfaces
    trim: tuple  # frames and housings
    metal: tuple
    accent: tuple
    key: tuple  # color of the room light
    key_power: float
    lamps: tuple  # colors of the small lights
    phosphor: tuple
    dirt: float  # 0 is new, 1 is a ship that has worked for years
    gloss: float  # roughness of the shell
    detail: float  # how many small pieces are on a hull
    sun: tuple = (1.0, 0.93, 0.82)


ERAS = {
    "1979": Era("1979", (0.42, 0.37, 0.28), (0.055, 0.052, 0.047), (0.30, 0.29, 0.27), (0.62, 0.16, 0.03),
                (1.0, 0.72, 0.42), 1.0, ((1, 0.40, 0.06), (1, 0.62, 0.26), (1, 0.09, 0.02), (1, 0.66, 0.30), (0.30, 1, 0.38)),
                (0.30, 1.0, 0.42), 1.0, 0.5, 1.0),
    "1968": Era("1968", (0.80, 0.80, 0.78), (0.72, 0.72, 0.71), (0.55, 0.56, 0.58), (0.70, 0.02, 0.015),
                (0.95, 0.98, 1.0), 2.6, ((1, 0.05, 0.03), (1, 1, 1), (0.35, 0.6, 1), (1, 1, 1)),
                (0.75, 0.88, 1.0), 0.08, 0.22, 0.3),
    "1969": Era("1969", (0.19, 0.215, 0.205), (0.09, 0.10, 0.10), (0.48, 0.48, 0.46), (0.75, 0.42, 0.02),
                (1.0, 0.93, 0.80), 1.7, ((0.4, 1, 0.45), (1, 0.6, 0.1), (1, 0.95, 0.8), (1, 0.15, 0.05)),
                (0.85, 1.0, 0.70), 0.5, 0.42, 0.7),
    "1984": Era("1984", (0.055, 0.058, 0.078), (0.02, 0.02, 0.028), (0.18, 0.18, 0.22), (0.55, 0.02, 0.28),
                (0.55, 0.16, 1.0), 0.8, ((1, 0.05, 0.55), (0.05, 0.75, 1), (0.6, 0.15, 1), (1, 0.05, 0.55)),
                (0.10, 0.85, 1.0), 0.45, 0.16, 0.6),
}


# --- Materials -------------------------------------------------------------


def _nodes(name):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    return material, tree, tree.nodes["Principled BSDF"]


def _add(tree, kind, inputs=None, **settings):
    node = tree.nodes.new(kind)
    for key, value in settings.items():
        setattr(node, key, value)
    for key, value in (inputs or {}).items():
        node.inputs[key].default_value = value
    return node


def _ramp(tree, source, low, high):
    node = _add(tree, "ShaderNodeMapRange", {"From Min": low, "From Max": high})
    tree.links.new(source, node.inputs["Value"])
    return node.outputs["Result"]


def _mix(tree, factor, a, b):
    node = tree.nodes.new("ShaderNodeMix")
    node.data_type = "RGBA"
    link = tree.links.new
    link(factor, node.inputs[0])
    for value, socket in ((a, node.inputs[6]), (b, node.inputs[7])):
        if isinstance(value, tuple):
            socket.default_value = (*value, 1)
        else:
            link(value, socket)
    return node.outputs[2]


def _math(tree, operation, a, b):
    node = tree.nodes.new("ShaderNodeMath")
    node.operation = operation
    node.use_clamp = True
    for value, socket in zip((a, b), node.inputs):
        if isinstance(value, (int, float)):
            socket.default_value = value
        else:
            tree.links.new(value, socket)
    return node.outputs[0]


def worn(name, color, roughness, dirt, metallic=0.0, under=(0.32, 0.31, 0.29), grain=0.12, coat=0.0):
    """Paint or plastic that people have touched: worn edges, dirt in the corners, smudges."""
    material, tree, shader = _nodes(name)
    link = tree.links.new
    where = tree.nodes.new("ShaderNodeTexCoord").outputs["Object"]
    noise = {}
    for scale, detail in ((3.5, 9), (38, 6), (420, 2)):
        node = _add(tree, "ShaderNodeTexNoise", {"Scale": scale, "Detail": detail, "Roughness": 0.62})
        link(where, node.inputs["Vector"])
        noise[scale] = node.outputs[0]

    # Edges: where the rounded normal leaves the real one.
    bevel = _add(tree, "ShaderNodeBevel", {"Radius": 0.006}, samples=6)
    geometry = tree.nodes.new("ShaderNodeNewGeometry")
    dot = tree.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    link(bevel.outputs[0], dot.inputs[0])
    link(geometry.outputs["Normal"], dot.inputs[1])
    edge = _ramp(tree, dot.outputs["Value"], 0.985, 0.86)
    chips = _math(tree, "MULTIPLY", edge, _ramp(tree, noise[38], 0.62 - 0.17 * dirt, 0.72 - 0.17 * dirt))
    chips = _math(tree, "MULTIPLY", chips, min(1, dirt * 1.1))

    # Dirt: in the corners and in large, soft stains.
    corner = _add(tree, "ShaderNodeAmbientOcclusion", {"Distance": 0.09}, samples=6)
    grime = _math(tree, "MULTIPLY", _ramp(tree, corner.outputs["AO"], 0.95, 0.35), _ramp(tree, noise[38], 0.3, 0.6))
    stains = _math(tree, "MULTIPLY", _ramp(tree, noise[3.5], 0.48, 0.78), 0.42)
    soil = _math(tree, "MULTIPLY", _math(tree, "ADD", grime, stains), dirt * 0.85)

    paint = _mix(tree, soil, color, tuple(c * 0.16 for c in color))
    link(_mix(tree, chips, paint, under), shader.inputs["Base Color"])
    smudge = _add(tree, "ShaderNodeMapRange", {"From Min": 0.3, "From Max": 0.7,
                  "To Min": max(0.04, roughness - 0.13), "To Max": min(1, roughness + 0.2)})
    link(noise[3.5], smudge.inputs["Value"])
    link(smudge.outputs["Result"], shader.inputs["Roughness"])
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Coat Weight"].default_value = coat
    bump = _add(tree, "ShaderNodeBump", {"Strength": grain, "Distance": 0.0006})
    link(noise[420], bump.inputs["Height"])
    link(bevel.outputs[0], bump.inputs["Normal"])
    link(bump.outputs[0], shader.inputs["Normal"])
    return material


def glow(name, color, strength):
    material, _, shader = _nodes(name)
    shader.inputs["Base Color"].default_value = (*(c * 0.25 for c in color), 1)
    shader.inputs["Roughness"].default_value = 0.25
    shader.inputs["Emission Color"].default_value = (*color, 1)
    shader.inputs["Emission Strength"].default_value = strength
    return material


def tube(name, index):
    """The glass of a screen. It glows white: the app gives it its picture and its color."""
    material, tree, shader = _nodes(name)
    shader.inputs["Base Color"].default_value = (0.012, 0.014, 0.013, 1)
    shader.inputs["Roughness"].default_value = 0.06
    shader.inputs["Emission Color"].default_value = (1, 1, 1, 1)
    shader.inputs["Emission Strength"].default_value = 1.0
    mask = _add(tree, "ShaderNodeOutputAOV")
    mask.aov_name = "mask"
    mask.inputs["Value"].default_value = 1
    material["screen"] = index
    return material


class Palette:
    def __init__(self, era):
        d = era.dirt
        self.era = era
        self.shell = worn("shell", era.shell, era.gloss, d)
        self.trim = worn("trim", era.trim, min(0.6, era.gloss + 0.08), d * 0.8)
        self.metal = worn("metal", era.metal, 0.32, d * 0.7, metallic=1.0, grain=0.2)
        self.accent = worn("accent", era.accent, era.gloss, d * 0.8)
        self.dark = worn("dark", (0.018, 0.018, 0.018), 0.45, d * 0.6)
        self.rubber = worn("rubber", (0.02, 0.02, 0.02), 0.75, d * 0.7, grain=0.4)
        self.ivory = worn("ivory", tuple(min(0.8, c * 1.5 + 0.04) for c in era.shell), 0.35, d)
        self.ink = worn("ink", (0.75, 0.73, 0.66) if sum(era.shell) < 1.5 else (0.03, 0.03, 0.03), 0.6, 0.2)
        self.lamps = [glow(f"lamp{i}", color, 5) for i, color in enumerate(era.lamps)]
        self.unlit = [worn(f"unlit{i}", tuple(c * 0.14 + 0.01 for c in color), 0.2, d * 0.5)
                      for i, color in enumerate(era.lamps)]


# --- Parts -----------------------------------------------------------------


def _finish(mesh_object, material, bevel, segments=3):
    mesh_object.data.materials.append(material)
    if bevel:
        modifier = mesh_object.modifiers.new("bevel", "BEVEL")
        modifier.width = bevel
        modifier.segments = segments
        modifier.limit_method = "ANGLE"
    for polygon in mesh_object.data.polygons:
        polygon.use_smooth = True
    return mesh_object


def _mesh(name, vertices, faces, frame=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([Vector(v) for v in vertices], [], faces)
    item = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(item)
    if frame is not None:
        item.matrix_world = frame
    return item


def frame(location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    """A place and a direction in the scene. Angles are in degrees."""
    here = Matrix.LocRotScale(Vector(location), Euler([math.radians(a) for a in rotation]), None)
    return parent @ here if parent is not None else here


def box(size, at, material, bevel=0.004, name="box"):
    x, y, z = (s / 2 for s in size)
    vertices = [(i * x, j * y, k * z) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return _finish(_mesh(name, vertices, faces, at), material, min(bevel, min(size) * 0.45))


def prism(outline, depth, at, material, bevel=0.004, holes=(), name="prism"):
    """A flat shape with thickness, with holes if there are any. It faces -Y."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = "BOTH"
    curve.extrude = max(0.0001, depth / 2 - bevel)
    curve.bevel_depth = bevel
    curve.bevel_resolution = 3
    for points in (outline, *holes):
        spline = curve.splines.new("POLY")
        spline.points.add(len(points) - 1)
        for point, (x, z) in zip(spline.points, points):
            point.co = (x, z, 0, 1)
        spline.use_cyclic_u = True
    curve.materials.append(material)
    item = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(item)
    item.matrix_world = at @ frame(rotation=(90, 0, 0))
    return item


def rounded(width, height, radius, steps=8, center=(0, 0)):
    points = []
    for quarter, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for step in range(steps + 1):
            angle = math.pi / 2 * (quarter + step / steps)
            points.append((center[0] + sx * (width / 2 - radius) + radius * math.cos(angle),
                           center[1] + sz * (height / 2 - radius) + radius * math.sin(angle)))
    return points


def rod(radius, length, at, material, bevel=0.002, sides=40, top=None, name="rod"):
    """A cylinder, or a cone if `top` is another radius. It goes along Z."""
    top = radius if top is None else top
    vertices, faces = [], []
    for z, r in ((-length / 2, radius), (length / 2, top)):
        vertices += [(r * math.cos(2 * math.pi * i / sides), r * math.sin(2 * math.pi * i / sides), z)
                     for i in range(sides)]
    faces += [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)]
    faces += [tuple(reversed(range(sides))), tuple(range(sides, 2 * sides))]
    return _finish(_mesh(name, vertices, faces, at), material, min(bevel, length * 0.4))


def ball(radius, at, material, name="ball"):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=radius)
    item = bpy.context.active_object
    item.name = name
    item.matrix_world = at
    return _finish(item, material, 0)


def cable(points, radius, material, name="cable"):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 5
    spline = curve.splines.new("NURBS")
    spline.points.add(len(points) - 1)
    for point, co in zip(spline.points, points):
        point.co = (*co, 1)
    spline.use_endpoint_u = True
    spline.order_u = 4
    curve.materials.append(material)
    item = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(item)
    return item


_FONT = None


def label(text, size, at, material):
    """Printed text on a surface that faces -Y."""
    global _FONT
    if _FONT is None:
        _FONT = bpy.data.fonts.load("/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf")
    curve = bpy.data.curves.new("label", "FONT")
    curve.body = text
    curve.size = size
    curve.font = _FONT
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.extrude = 0.0001
    curve.materials.append(material)
    item = bpy.data.objects.new("label", curve)
    bpy.context.scene.collection.objects.link(item)
    item.matrix_world = at @ frame((0, -0.0006, 0), (90, 0, 0))
    return item


def screw(at, palette, radius=0.004):
    rod(radius, 0.003, at @ frame(rotation=(90, 0, 0)), palette.metal, 0.0008, 20)
    box((radius * 1.7, 0.0012, radius * 0.32), at @ frame((0, -0.0014, 0), (0, random.uniform(0, 180), 0)),
        palette.dark, 0)


def screen(index, width, height, at, palette, depth=0.05, bulge=0.05, margin=0.035):
    """A picture tube in its housing. Returns where the app has to draw, as a grid of points."""
    columns, rows = 24, 16
    vertices, faces = [], []
    for j in range(rows + 1):
        for i in range(columns + 1):
            u, v = i / columns * 2 - 1, j / rows * 2 - 1
            # The corners of a tube are round.
            squeeze = 1 - 0.022 * (abs(u) * abs(v)) ** 4
            vertices.append((u * width / 2 * squeeze, bulge * width * 0.5 * (u * u + v * v * 0.6), v * height / 2 * squeeze))
    for j in range(rows):
        for i in range(columns):
            a = j * (columns + 1) + i
            faces.append((a, a + 1, a + columns + 2, a + columns + 1))
    glass = _finish(_mesh(f"screen{index}", vertices, faces, at), tube(f"tube{index}", index), 0)
    glass.lightgroup = "screens"
    outer = rounded(width + margin * 2, height + margin * 2, margin * 0.9)
    hole = rounded(width * 0.985, height * 0.985, min(width, height) * 0.07)
    prism(outer, depth, at @ frame((0, 0.004, 0)), palette.trim, 0.008, [hole])
    for sx in (-1, 1):
        for sz in (-1, 1):
            screw(at @ frame((sx * (width / 2 + margin * 0.55), 0.004 - depth / 2 - 0.001,
                              sz * (height / 2 + margin * 0.55))), palette)
    grid = [[tuple(at @ Vector(vertices[j * (columns + 1) + i])) for i in range(0, columns + 1, 2)]
            for j in range(0, rows + 1, 2)]
    return {"index": index, "grid": grid}


def lamp_button(at, palette, size=0.018, lit=None):
    lit = random.random() < 0.24 if lit is None else lit
    kind = random.randrange(len(palette.lamps))
    box((size * 1.18, 0.006, size * 1.18), at, palette.dark, 0.0015)
    cap = box((size, 0.010, size), at @ frame((0, -0.006, 0)), (palette.lamps if lit else palette.unlit)[kind], 0.0022)
    if lit:
        cap.lightgroup = "practical"


def toggle(at, palette):
    rod(0.0075, 0.005, at @ frame(rotation=(90, 0, 0)), palette.metal, 0.001, 6)
    tilt = random.choice((-24, 24))
    rod(0.0022, 0.024, at @ frame((0, -0.013, 0.013 * math.sin(math.radians(tilt))), (90 + tilt, 0, 0)),
        palette.metal, 0.001, 16, 0.0036)


def knob(at, palette, radius=0.014):
    turn = frame(rotation=(90, 0, 0))
    rod(radius * 1.35, 0.003, at @ turn, palette.metal, 0.0008)
    rod(radius, 0.018, at @ frame((0, -0.010, 0)) @ turn, palette.dark, 0.002, 22, radius * 0.86)
    angle = math.radians(random.uniform(-130, 130))
    box((0.0018, 0.001, radius * 0.7), at @ frame((math.sin(angle) * radius * 0.45, -0.0195, math.cos(angle) * radius * 0.45),
        (0, math.degrees(angle), 0)), palette.ink, 0)


WORDS = ("PWR BUS TRIM AUX VENT O2 CO2 PUMP LOCK SEAL HEAT COOL FUEL FLOW GYRO PITCH YAW ROLL COMM DATA TAPE "
         "MAIN TEST RESET ARM SAFE FEED LOAD PRESS TEMP VOLT AMP CAB HULL DOCK NAV RCS").split()


def panel(width, height, at, palette, seed, kinds="btk", cell=0.034, plate=None):
    """A plate full of controls, in groups with printed names, like a real one."""
    random.seed(seed)
    box((width, 0.012, height), at, plate or palette.shell, 0.003)
    for sx in (-1, 1):
        for sz in (-1, 1):
            screw(at @ frame((sx * (width / 2 - 0.010), -0.0065, sz * (height / 2 - 0.010))), palette, 0.0035)
    columns, rows = int((width - 0.03) / cell), int((height - 0.03) / (cell * 1.25))
    row = 0
    while row < rows:
        kind = random.choice(kinds)
        column = 0
        while column < columns:
            run = min(random.randint(2, 6), columns - column)
            if random.random() < 0.88:
                x0 = (column - (columns - 1) / 2) * cell
                z = ((rows - 1) / 2 - row) * cell * 1.25
                for i in range(run):
                    here = at @ frame((x0 + i * cell, -0.007, z - cell * 0.12))
                    {"b": lamp_button, "t": toggle, "k": knob}[kind](here, palette)
                    label(random.choice(WORDS), cell * 0.26, at @ frame((x0 + i * cell, -0.0062, z + cell * 0.48)), palette.ink)
            column += run + random.choice((0, 0, 1))
        row += 1


def seams(width, height, at, palette, columns, rows):
    """The thin gaps between the plates of a large surface, with their screws."""
    for i in range(1, columns):
        box((0.004, 0.003, height), at @ frame(((i / columns - 0.5) * width, 0, 0)), palette.dark, 0)
    for j in range(1, rows):
        box((width, 0.003, 0.004), at @ frame((0, 0, (j / rows - 0.5) * height)), palette.dark, 0)
    for i in range(columns):
        for j in range(rows):
            for sx in (0.06, 0.94):
                for sz in (0.08, 0.92):
                    screw(at @ frame((((i + sx) / columns - 0.5) * width, -0.001, ((j + sz) / rows - 0.5) * height)), palette)


def vent(width, height, at, palette, count=9):
    box((width, 0.006, height), at, palette.dark, 0.002)
    for i in range(count):
        box((width * 0.92, 0.012, height / count * 0.42),
            at @ frame((0, -0.004, ((i + 0.5) / count - 0.5) * height * 0.92), (28, 0, 0)), palette.trim, 0.001)


def stripes(width, height, at, palette, count=9):
    """The mark of danger, painted and worn."""
    box((width, 0.002, height), at, palette.accent, 0)
    step = width / count
    for i in range(count):
        x = (i + 0.25 - count / 2) * step
        prism([(x, -height / 2), (x + step * 0.5, -height / 2), (x + step * 0.9, height / 2), (x + step * 0.4, height / 2)],
              0.0006, at @ frame((0, -0.0012, 0)), palette.dark, 0.0001)


def area_light(size, at, color, power, group):
    data = bpy.data.lights.new(group, "AREA")
    data.shape = "RECTANGLE"
    data.size, data.size_y = size
    data.energy = power
    data.color = color
    item = bpy.data.objects.new(group, data)
    bpy.context.scene.collection.objects.link(item)
    item.matrix_world = at
    item.lightgroup = group
    item.visible_camera = False
    return item


def look(eye, target):
    """Something at `eye` that points to `target`, as cameras and lights do."""
    direction = Vector(target) - Vector(eye)
    return Matrix.LocRotScale(Vector(eye), direction.to_track_quat("-Z", "Y"), None)


# --- Render ----------------------------------------------------------------


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    preferences = bpy.context.preferences.addons["cycles"].preferences
    preferences.compute_device_type = "METAL"
    preferences.refresh_devices()
    for device in preferences.devices:
        device.use = device.type == "METAL"
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    layer = scene.view_layers[0]
    for name in GROUPS:
        layer.lightgroups.add(name=name)
    aov = layer.aovs.add()
    aov.name, aov.type = "mask", "VALUE"
    layer.use_pass_z = True
    layer.cycles.denoising_store_passes = True
    return scene


def camera(eye, target, lens, focus, aperture, shift=(0, 0)):
    data = bpy.data.cameras.new("camera")
    data.lens = lens
    data.dof.use_dof = aperture is not None
    if aperture is not None:
        data.dof.focus_distance = focus
        data.dof.aperture_fstop = aperture
        data.dof.aperture_blades = 7
    data.shift_x, data.shift_y = shift
    item = bpy.data.objects.new("camera", data)
    bpy.context.scene.collection.objects.link(item)
    item.matrix_world = look(eye, target)
    bpy.context.scene.camera = item
    return item
