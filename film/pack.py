"""Turns a render into the files that the app loads.

    blender-python film/pack.py out/cabin-1979 public/film
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np

source, target = Path(sys.argv[1]), Path(sys.argv[2])
widths = [int(w) for w in (sys.argv[3] if len(sys.argv) > 3 else "2048,1024").split(",")]
speed = sys.argv[4] if len(sys.argv) > 4 else "4"
is_sky = source.name.startswith("sky")


def load(name, folder=source):
    image = bpy.data.images.load(str(folder / f"{name}.exr"))
    image.colorspace_settings.name = "Non-Color"
    pixels = np.empty(image.size[0] * image.size[1] * 4, np.float32)
    image.pixels.foreach_get(pixels)
    return pixels.reshape(image.size[1], image.size[0], 4)[::-1, :, :3]


def shrink(pixels, width):
    """The average of the light, before the curve: small lamps keep their power."""
    height, full = pixels.shape[:2]
    if width >= full:
        return pixels
    image = bpy.data.images.new("small", full, height, alpha=False, float_buffer=True)
    rgba = np.ones((height, full, 4), np.float32)
    rgba[..., :3] = pixels
    image.pixels.foreach_set(rgba.ravel())
    image.scale(width, height * width // full)
    small = np.empty(image.size[0] * image.size[1] * 4, np.float32)
    image.pixels.foreach_get(small)
    return small.reshape(image.size[1], image.size[0], 4)[..., :3]


def save(pixels, name, width, quality):
    """8 or 10 bits, without a color profile that a browser could apply."""
    height, wide = pixels.shape[:2]
    data = (np.clip(pixels, 0, 1) * 65535 + 0.5).astype(">u2").tobytes()
    with tempfile.TemporaryDirectory() as folder:
        ppm, png = Path(folder) / "a.ppm", Path(folder) / "a.png"
        ppm.write_bytes(f"P6 {wide} {height} 65535\n".encode() + data)
        subprocess.run(["magick", ppm, "-strip", png], check=True)
        subprocess.run(["avifenc", "-q", str(quality), "-s", speed, "-d", "10", "-y", "444" if name == "mask" else "422",
                        "--cicp", "1/13/1", png, folder_out / (f"{name}-{width}.avif" if width else f"{name}.avif")], check=True, capture_output=True)


folder_out = target / source.name
folder_out.mkdir(parents=True, exist_ok=True)
groups = ["key", "sun", "practical"] if is_sky else ["key", "practical", "screens", "alarm", "sun"]
alpha = np.clip(load("alpha"), 0, 1)
depth = load("depth")[..., 0]
near = np.clip(1.0 / np.maximum(depth, 0.05), 0, 10)
near[alpha[..., 0] < 0.5] = 0
near /= max(1e-6, np.percentile(near, 99.5))
mask = np.stack([alpha[..., 0], np.clip(load("mask")[..., 0], 0, 1), np.clip(near, 0, 1)], -1)
for width in widths:
    for group in groups:
        light = np.maximum(shrink(np.nan_to_num(load(group)), width), 0)
        save((light / (1 + light)) ** (1 / 2.2), group, width, 80 if group in ("key", "sun") else 72)
    save(shrink(mask, width), "mask", width, 88)

# The lever: one column for each position, one row for each light
levers = sorted(source.glob("lever-*"))
if levers:
    sheet = np.concatenate([np.concatenate([load(group, lever) for lever in levers], 1) for group in groups], 0)
    sheet = np.maximum(np.nan_to_num(sheet), 0)
    save((sheet / (1 + sheet)) ** (1 / 2.2), "lever", 0, 78)

# What a visitor sees while the lights load: the scene with its main lights and dark screens
SKIES = {"cabin": (0.62, 0.16, 1.05), "control": (0.5, 0.5, 1), "ship": (0.86, 0.30, 1.65), "station": (0.30, 0.90, 2.3)}
if not is_sky:
    scene, era = source.name.split("-")
    light = load("key") * (2.4 if scene == "control" else 1.1) + load("practical")
    height, full = light.shape[:2]
    sky = source.parent / f"sky-{era}"
    if sky.exists() and scene != "control":
        x, y, size = SKIES[scene]
        far = load("key", sky) + load("practical", sky)
        rows = ((np.arange(height) + 0.5) / height - y) / size + 0.5
        columns = ((np.arange(full) + 0.5) / full - x) / size + 0.5
        inside = ((rows >= 0) & (rows < 1))[:, None] & ((columns >= 0) & (columns < 1))[None]
        j = np.clip((rows * far.shape[0]).astype(int), 0, far.shape[0] - 1)
        i = np.clip((columns * far.shape[1]).astype(int), 0, far.shape[1] - 1)
        light = light + far[j][:, i] * inside[..., None] * (1 - alpha[..., :1])
    v, u = np.mgrid[0:height, 0:full]
    away = np.hypot(u / full - 0.5, (v / height - 0.5) * 0.86) * 1.25
    part = np.clip((away - 0.22) / 0.73, 0, 1)
    light = np.nan_to_num(light) * 1.45 * (1 - 0.58 * part * part * (3 - 2 * part))[..., None]
    still = np.clip(light * (2.51 * light + 0.03) / (light * (2.43 * light + 0.59) + 0.14), 0, 1) ** (1 / 2.2)
    cut = 0.0175
    still = still[int(height * cut):int(height * (1 - cut)), int(full * cut):int(full * (1 - cut))]
    save(shrink(still, min(1600, still.shape[1])), "still", 0, 50)

screens = source / "screens.json"
if not is_sky:
    (folder_out / "screens.json").write_text(screens.read_text())
print(source.name, sum(f.stat().st_size for f in folder_out.glob(f"*-{widths[0]}.avif")) // 1024, "KB")
