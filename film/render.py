"""Renders a scene to one file for each light, so that the app can move every light on its own.

    blender-python film/render.py cabin 1979 out/ --width 2048 --samples 256
"""

import argparse
import importlib
import json
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
import kit  # noqa: E402

parser = argparse.ArgumentParser()
parser.add_argument("scene")
parser.add_argument("era", choices=kit.ERAS)
parser.add_argument("out", type=Path)
parser.add_argument("--width", type=int, default=960)
parser.add_argument("--samples", type=int, default=64)
parser.add_argument("--cpu", action="store_true", help="for a quick draft: the first use of the GPU is slow")
args = parser.parse_args()

LEVER_STEPS = 9
scene = kit.start()
module = importlib.import_module(args.scene)
screens = module.build(kit.Palette(kit.ERAS[args.era]))

if args.cpu:
    scene.cycles.device = "CPU"
scene.render.resolution_x = args.width
scene.render.resolution_y = args.width * 9 // 16
scene.render.film_transparent = True
scene.cycles.samples = args.samples
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.015
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 8
scene.cycles.sample_clamp_indirect = 6
scene.cycles.caustics_reflective = scene.cycles.caustics_refractive = False
scene.render.use_persistent_data = True

# Each light goes through its own denoiser and into its own file.
name = f"{args.scene}-{args.era}"
folder = args.out / name
folder.mkdir(parents=True, exist_ok=True)
tree = bpy.data.node_groups.new("split", "CompositorNodeTree")
scene.compositing_node_group = tree
layers = tree.nodes.new("CompositorNodeRLayers")
files = tree.nodes.new("CompositorNodeOutputFile")
files.directory = str(folder)
files.file_name = ""
files.format.media_type = "IMAGE"
files.format.file_format = "OPEN_EXR"
files.format.color_depth = "16"


def save(socket, title, kind="RGBA"):
    files.file_output_items.new(kind, title)
    tree.links.new(socket, files.inputs[title])


for group in kit.GROUPS:
    clean = tree.nodes.new("CompositorNodeDenoise")
    tree.links.new(layers.outputs[f"Combined_{group}"], clean.inputs["Image"])
    tree.links.new(layers.outputs["Denoising Albedo"], clean.inputs["Albedo"])
    tree.links.new(layers.outputs["Denoising Normal"], clean.inputs["Normal"])
    save(clean.outputs[0], group)
save(layers.outputs["Alpha"], "alpha", "FLOAT")
save(layers.outputs["mask"], "mask", "FLOAT")
save(layers.outputs["Depth"], "depth", "FLOAT")
bpy.ops.render.render()


def project(point):
    x, y, _ = world_to_camera_view(scene, scene.camera, Vector(point))
    return [round(x, 5), round(1 - y, 5)]


for item in screens:
    if "lever" in item:
        # The region of the lever, and a small render for each of its positions
        points = [project(point) for point in item["lever"]]
        xs, ys = zip(*points)
        left, right = max(0, min(xs) - 0.012), min(1, max(xs) + 0.012)
        top, bottom = max(0, min(ys) - 0.03), min(1, max(ys) + 0.012)
        render = scene.render
        width, height = render.resolution_x, render.resolution_y
        left, right = int(left * width), int(right * width)
        top, bottom = int(top * height), int(bottom * height)
        render.use_border = render.use_crop_to_border = True
        render.border_min_x, render.border_max_x = left / width, right / width
        render.border_min_y, render.border_max_y = 1 - bottom / height, 1 - top / height
        for step in range(LEVER_STEPS):
            module.move_lever(step / (LEVER_STEPS - 1))
            files.directory = str(folder / f"lever-{step}")
            (folder / f"lever-{step}").mkdir(exist_ok=True)
            bpy.ops.render.render()
        item["lever"] = [left / width, top / height, (right - left) / width, (bottom - top) / height]
        item["steps"] = LEVER_STEPS
        continue
    if "point" in item:
        item["point"] = project(item["point"])
        continue
    item["grid"] = [[project(point) for point in row] for row in item["grid"]]
(folder / "screens.json").write_text(json.dumps(screens))
