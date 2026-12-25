"""Light in space, and pictures that float in it."""

from kit import area_light, look
from mathutils import Vector


def space_light(p, target):
    """One hard sun, the soft light that the planet sends back, and the sun at the other side."""
    x, y, z = target
    e = p.era
    area_light((0.9, 0.9), look((x - 14, y - 9, z + 7), target), e.sun, 3000, "key")
    area_light((9, 9), look((x + 7, y + 3, z - 8), target), e.key, 70 * min(1.4, e.key_power), "key")
    area_light((1.2, 1.2), look((x + 9, y + 15, z + 4), target), e.sun, 9000, "sun")
    area_light((1.5, 1.5), look((x + 1, y - 6, z + 5), target), (1, 0.04, 0.02), 900, "alarm")


def flat_screen(index, left, right, height):
    """A picture without a surface: only the place where the app draws it."""
    start, end, up = Vector(left), Vector(right), Vector((0, 0, height / 2))
    rows = []
    for j in range(9):
        middle = up * (j / 4 - 1)
        rows.append([tuple(start.lerp(end, i / 12) + middle) for i in range(13)])
    return {"index": index, "grid": rows, "floats": True}
