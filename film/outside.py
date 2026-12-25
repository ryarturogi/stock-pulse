"""Pieces of hull that the ship and the station share."""

import math
import random

from kit import box, frame, glow, rod


def lit_windows(at, p, columns, rows, step=0.09, share=0.55, name="windows"):
    """Small windows on a surface that faces -Y. Some have a light on."""
    warm = glow(name, p.era.key if p.era.name != "1984" else p.era.lamps[1], 5)
    for i in range(columns):
        for j in range(rows):
            here = at @ frame(((i - (columns - 1) / 2) * step, 0, (j - (rows - 1) / 2) * step * 1.2))
            if random.random() < share:
                box((step * 0.42, 0.012, step * 0.55), here, warm, 0.002).lightgroup = "practical"
            else:
                box((step * 0.42, 0.010, step * 0.55), here, p.dark, 0.002)


def greeble(width, height, at, p, seed, density=1.0, depth=0.10):
    """Covers a surface that faces -Y with boxes, pipes and tanks, as model makers did with kits."""
    random.seed(seed)
    density *= p.era.detail
    materials = [p.shell, p.shell, p.shell, p.trim, p.metal]
    for _ in range(int(width * height * 60 * density)):
        w, h = random.uniform(0.03, 0.26), random.uniform(0.03, 0.20)
        d = random.uniform(0.012, depth) * (1 if w * h < 0.02 else 0.5)
        x, z = random.uniform(-1, 1) * (width - w) / 2, random.uniform(-1, 1) * (height - h) / 2
        box((w, d, h), at @ frame((x, -d / 2, z)), random.choice(materials), 0.004)
    # Very small pieces tell how large the ship is.
    for _ in range(int(width * height * 110 * density)):
        w, h, d = random.uniform(0.008, 0.05), random.uniform(0.008, 0.035), random.uniform(0.01, depth * 1.15)
        x, z = random.uniform(-1, 1) * (width - w) / 2, random.uniform(-1, 1) * (height - h) / 2
        box((w, d, h), at @ frame((x, -d / 2, z)), random.choice(materials), 0.0015)
    for _ in range(int(width * height * 9 * density)):
        length = random.uniform(0.2, 0.7) * min(1.4, width)
        x, z = random.uniform(-1, 1) * (width - length) / 2, random.uniform(-1, 1) * height / 2 * 0.92
        rod(random.uniform(0.006, 0.02), length, at @ frame((x, -0.02 - random.random() * depth * 0.6, z), (0, 90, 0)),
            p.metal, 0.001, 14)
    for _ in range(int(width * height * 5 * density)):
        x, z = random.uniform(-1, 1) * width / 2 * 0.9, random.uniform(-1, 1) * height / 2 * 0.85
        rod(random.uniform(0.03, 0.07), random.uniform(0.03, 0.09), at @ frame((x, -0.03, z), (90, 0, 0)),
            random.choice(materials), 0.006, 28)


def drum(radius, length, at, p, seed, plates=16, material=None):
    """A cylinder along Y made of plates, each a little different."""
    random.seed(seed)
    rod(radius * 0.985, length, at @ frame(rotation=(90, 0, 0)), p.trim, 0.01, 96)
    rows = max(1, int(length / 0.34))
    for i in range(plates):
        for j in range(rows):
            if random.random() < 0.04:
                continue
            angle = 360 / plates * i
            here = at @ frame(rotation=(0, angle, 0)) @ frame((0, (j - (rows - 1) / 2) * length / rows, radius * random.uniform(0.985, 1.0)))
            box((2 * radius * math.tan(math.pi / plates) * 0.985, length / rows * 0.985, 0.025), here,
                material or p.shell, 0.006)
