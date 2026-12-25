"""What is outside: a planet with rings for each era. The stars are drawn by the app.

The lights have another use here: `key` is the day side, `sun` is the light that
comes over the edge when a price crosses, and `practical` is what glows at night.
"""

import math

import bpy

from kit import _add, _finish, _math, _mesh, _mix, _nodes, _ramp, camera, frame, look

RADIUS = 10

# Bands or ground, clouds, air, rings, glow at night
WORLDS = {
    "1979": dict(kind="gas", ground=((0.33, 0.17, 0.075), (0.72, 0.50, 0.29), (0.52, 0.30, 0.15), (0.86, 0.70, 0.48)),
                 air=(1.0, 0.62, 0.32), ring=(0.62, 0.50, 0.37), night=None),
    "1968": dict(kind="land", ground=((0.012, 0.055, 0.16), (0.016, 0.075, 0.20), (0.20, 0.17, 0.09), (0.36, 0.31, 0.21)),
                 air=(0.28, 0.55, 1.0), ring=(0.70, 0.72, 0.75), night=None),
    "1969": dict(kind="rock", ground=((0.10, 0.10, 0.097), (0.24, 0.235, 0.22), (0.16, 0.155, 0.15), (0.34, 0.33, 0.31)),
                 air=None, ring=(0.42, 0.41, 0.38), night=None),
    "1984": dict(kind="land", ground=((0.010, 0.008, 0.020), (0.014, 0.010, 0.030), (0.035, 0.022, 0.045), (0.06, 0.035, 0.07)),
                 air=(0.95, 0.12, 0.65), ring=(0.35, 0.24, 0.50), night=(1.0, 0.35, 0.62)),
}


def _sphere(radius, at, material, name):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=radius)
    item = bpy.context.active_object
    item.name, item.matrix_world = name, at
    return _finish(item, material, 0)


def _noise(tree, where, scale, detail=12, roughness=0.6, distortion=0.0):
    node = _add(tree, "ShaderNodeTexNoise", {"Scale": scale, "Detail": detail, "Roughness": roughness,
                                            "Distortion": distortion})
    tree.links.new(where, node.inputs["Vector"])
    return node


def _colors(tree, value, stops):
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    while len(ramp.color_ramp.elements) < len(stops):
        ramp.color_ramp.elements.new(0.5)
    for element, (position, color) in zip(ramp.color_ramp.elements, stops):
        element.position, element.color = position, (*color, 1)
    tree.links.new(value, ramp.inputs[0])
    return ramp.outputs[0]


def _gas(world):
    """Bands that the wind bends, as on Jupiter."""
    material, tree, shader = _nodes("gas")
    link = tree.links.new
    where = tree.nodes.new("ShaderNodeTexCoord").outputs["Object"]
    flat = _add(tree, "ShaderNodeMapping")
    flat.inputs["Scale"].default_value = (0.16, 0.16, 0.62)
    link(where, flat.inputs["Vector"])
    swirl = _noise(tree, flat.outputs[0], 2.2, 14, 0.62, 0.9)
    fine = _noise(tree, flat.outputs[0], 9, 14, 0.7, 1.6)
    height = tree.nodes.new("ShaderNodeSeparateXYZ")
    link(where, height.inputs[0])
    bands = tree.nodes.new("ShaderNodeMath")
    bands.operation = "MULTIPLY_ADD"
    link(height.outputs[2], bands.inputs[0])
    bands.inputs[1].default_value = 0.30
    # The wind bends the bands a little. More of it and the planet looks like wood.
    bend = _add(tree, "ShaderNodeMath", operation="MULTIPLY")
    link(swirl.outputs[0], bend.inputs[0])
    bend.inputs[1].default_value = 0.20
    link(bend.outputs[0], bands.inputs[2])
    stripes = _add(tree, "ShaderNodeTexNoise", {"Scale": 6.5, "Detail": 5, "Roughness": 0.55}, noise_dimensions="1D")
    link(bands.outputs[0], stripes.inputs["W"])
    value = tree.nodes.new("ShaderNodeMath")
    value.operation = "MULTIPLY_ADD"
    link(fine.outputs[0], value.inputs[0])
    value.inputs[1].default_value = 0.17
    link(stripes.outputs[0], value.inputs[2])
    a, b, c, d = world["ground"]
    link(_colors(tree, value.outputs[0], ((0.40, a), (0.52, c), (0.62, b), (0.76, d))), shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = 0.9
    shader.inputs["Specular IOR Level"].default_value = 0.1
    return material


def _land(world, is_rock):
    material, tree, shader = _nodes("land")
    link = tree.links.new
    where = tree.nodes.new("ShaderNodeTexCoord").outputs["Object"]
    big = _noise(tree, where, 0.17, 16, 0.6, 0.25)
    small = _noise(tree, where, 1.1, 14, 0.66)
    a, b, c, d = world["ground"]
    shore = _ramp(tree, big.outputs[0], 0.515, 0.53) if not is_rock else _ramp(tree, big.outputs[0], 0.42, 0.58)
    ground = _mix(tree, _ramp(tree, small.outputs[0], 0.35, 0.65), c, d)
    link(_mix(tree, shore, _mix(tree, small.outputs[0], a, b), ground), shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = 0.95
    bump = _add(tree, "ShaderNodeBump", {"Strength": 0.9 if is_rock else 0.5, "Distance": 0.16})
    link(small.outputs[0], bump.inputs["Height"])
    if is_rock:
        # Craters of three sizes
        for scale, strength in ((0.55, 0.9), (1.7, 0.7), (5.0, 0.5)):
            cells = _add(tree, "ShaderNodeTexVoronoi", {"Scale": scale, "Randomness": 1}, feature="F1")
            link(where, cells.inputs["Vector"])
            rim = _colors(tree, cells.outputs["Distance"],
                          ((0.0, (0.25,) * 3), (0.22, (0.3,) * 3), (0.31, (1,) * 3), (0.52, (0.6,) * 3)))
            crater = _add(tree, "ShaderNodeBump", {"Strength": strength, "Distance": 0.22 / scale})
            link(rim, crater.inputs["Height"])
            link(bump.outputs[0], crater.inputs["Normal"])
            bump = crater
    else:
        # The sea shines, the land does not.
        wet = _add(tree, "ShaderNodeMapRange", {"To Min": 0.28, "To Max": 0.95})
        link(shore, wet.inputs["Value"])
        link(wet.outputs[0], shader.inputs["Roughness"])
    link(bump.outputs[0], shader.inputs["Normal"])
    if world["night"]:
        towns = _add(tree, "ShaderNodeTexVoronoi", {"Scale": 7.5}, feature="DISTANCE_TO_EDGE")
        link(where, towns.inputs["Vector"])
        streets = _ramp(tree, towns.outputs["Distance"], 0.035, 0.0)
        dense = _ramp(tree, _noise(tree, where, 0.5, 8, 0.6).outputs[0], 0.50, 0.66)
        dots = _ramp(tree, _noise(tree, where, 34, 2, 0.5).outputs[0], 0.52, 0.66)
        lit = _math(tree, "MULTIPLY", _math(tree, "MULTIPLY", streets, dense), dots)
        strength = _add(tree, "ShaderNodeMath", operation="MULTIPLY")
        link(lit, strength.inputs[0])
        strength.inputs[1].default_value = 5
        link(strength.outputs[0], shader.inputs["Emission Strength"])
        shader.inputs["Emission Color"].default_value = (*world["night"], 1)
    return material




def _clouds(color):
    material, tree, shader = _nodes("clouds")
    link = tree.links.new
    where = tree.nodes.new("ShaderNodeTexCoord").outputs["Object"]
    large = _noise(tree, where, 0.33, 16, 0.62, 1.1)
    fine = _noise(tree, where, 1.6, 14, 0.7, 0.5)
    cover = _math(tree, "MULTIPLY", _ramp(tree, large.outputs[0], 0.47, 0.72), _ramp(tree, fine.outputs[0], 0.22, 0.62))
    link(cover, shader.inputs["Alpha"])
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = 1
    bump = _add(tree, "ShaderNodeBump", {"Strength": 0.6, "Distance": 0.12})
    link(cover, bump.inputs["Height"])
    link(bump.outputs[0], shader.inputs["Normal"])
    return material


def _air(color):
    """A thin layer that catches the light at the edge of the planet."""
    material, tree, shader = _nodes("air")
    link = tree.links.new
    weight = _add(tree, "ShaderNodeLayerWeight", {"Blend": 0.5})
    edge = tree.nodes.new("ShaderNodeValToRGB")
    ramp = edge.color_ramp
    ramp.elements[0].position, ramp.elements[0].color = 0.50, (0, 0, 0, 1)
    ramp.elements[1].position, ramp.elements[1].color = 1.0, (0, 0, 0, 1)
    for position, value in ((0.72, 0.10), (0.885, 0.62), (0.94, 0.22)):
        ramp.elements.new(position).color = (value, value, value, 1)
    link(weight.outputs["Facing"], edge.inputs[0])
    clear = tree.nodes.new("ShaderNodeBsdfTransparent")
    haze = tree.nodes.new("ShaderNodeBsdfTranslucent")
    haze.inputs[0].default_value = (*color, 1)
    front = tree.nodes.new("ShaderNodeBsdfDiffuse")
    front.inputs[0].default_value = (*color, 1)
    both = tree.nodes.new("ShaderNodeAddShader")
    link(haze.outputs[0], both.inputs[0])
    link(front.outputs[0], both.inputs[1])
    mix = tree.nodes.new("ShaderNodeMixShader")
    link(edge.outputs[0], mix.inputs[0])
    link(clear.outputs[0], mix.inputs[1])
    link(both.outputs[0], mix.inputs[2])
    link(mix.outputs[0], tree.nodes["Material Output"].inputs["Surface"])
    tree.nodes.remove(shader)
    return material


def _ring(color, inner, outer):
    material, tree, shader = _nodes("ring")
    link = tree.links.new
    where = tree.nodes.new("ShaderNodeTexCoord").outputs["Object"]
    length = tree.nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    link(where, length.inputs[0])
    wide = _add(tree, "ShaderNodeTexNoise", {"Scale": 0.95, "Detail": 15, "Roughness": 0.78}, noise_dimensions="1D")
    link(length.outputs["Value"], wide.inputs["W"])
    fade = _math(tree, "MULTIPLY", _ramp(tree, length.outputs["Value"], inner, inner + 1.2),
                 _ramp(tree, length.outputs["Value"], outer, outer - 0.25))
    density = _math(tree, "MULTIPLY", _ramp(tree, wide.outputs[0], 0.34, 0.64), fade)
    link(_math(tree, "MULTIPLY", density, 0.92), shader.inputs["Alpha"])
    link(_mix(tree, wide.outputs[0], tuple(c * 0.45 for c in color), tuple(min(1, c * 1.35) for c in color)),
         shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = 1
    shader.inputs["Transmission Weight"].default_value = 0
    return material


def _sun(direction, energy, color, group):
    data = bpy.data.lights.new(group, "SUN")
    data.energy, data.color, data.angle = energy, color, 0.004
    item = bpy.data.objects.new(group, data)
    bpy.context.scene.collection.objects.link(item)
    item.matrix_world = look(direction, (0, 0, 0))
    item.lightgroup = group


def build(p):
    world = WORLDS[p.era.name]
    tilt = frame(rotation=(17, 11, 0))
    ground = _gas(world) if world["kind"] == "gas" else _land(world, world["kind"] == "rock")
    planet = _sphere(RADIUS, tilt, ground, "planet")
    if world["night"]:
        planet.lightgroup = "practical"
    if world["kind"] == "land":
        _sphere(RADIUS * 1.006, tilt, _clouds((0.9, 0.9, 0.92) if not world["night"] else (0.16, 0.10, 0.2)), "clouds")
    if world["air"]:
        _sphere(RADIUS * 1.022, tilt, _air(world["air"]), "air")

    inner, outer, sides = RADIUS * 1.28, RADIUS * 2.15, 512
    vertices = [(r * math.cos(2 * math.pi * i / sides), r * math.sin(2 * math.pi * i / sides), 0)
                for r in (inner, outer) for i in range(sides)]
    faces = [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)]
    disc = _mesh("ring", vertices, faces, tilt)
    _finish(disc, _ring(world["ring"], inner, outer), 0)

    _sun((-34, -13, 13), 2.6, p.era.sun, "key")
    _sun((26, 46, 9), 7, p.era.sun, "sun")
    camera((0, -46, 5.2), (0, 0, 0), 29, 40, None)
    return []
