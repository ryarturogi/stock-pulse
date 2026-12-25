"""A control room: rows of consoles in front of one very large screen."""

import random

from kit import (area_light, box, cable, camera, frame, glow, look, panel, prism, rod, rounded, screen)


def _chair(at, p):
    turn = at @ frame(rotation=(0, 0, random.uniform(-40, 40)))
    box((0.48, 0.46, 0.09), turn @ frame((0, 0, 0.47)), p.accent if p.era.dirt < 0.2 else p.dark, 0.035)
    box((0.44, 0.07, 0.46), turn @ frame((0, -0.24, 0.80), (8, 0, 0)), p.accent if p.era.dirt < 0.2 else p.dark, 0.03)
    rod(0.028, 0.40, turn @ frame((0, 0, 0.24)), p.metal, 0.003)
    for i in range(5):
        leg = turn @ frame((0, 0, 0.045), (0, 0, i * 72))
        box((0.30, 0.035, 0.03), leg @ frame((0.15, 0, 0)), p.metal, 0.006)


def _console(at, p, screens, seed, index=None):
    """One place to work. The person looks to +Y."""
    box((1.36, 0.70, 0.05), at @ frame((0, 0, 0.74)), p.trim, 0.012)
    box((1.36, 0.62, 0.68), at @ frame((0, 0.08, 0.36)), p.shell, 0.02)
    face = at @ frame((0, 0.22, 1.01), (-16, 0, 0))
    box((1.36, 0.30, 0.50), face @ frame((0, 0.155, 0)), p.shell, 0.02)
    if index is None:
        dim = glow(f"dim{seed}", p.era.phosphor, random.uniform(0.15, 0.6))
        glass = prism(rounded(0.40, 0.28, 0.03), 0.012, face @ frame((-0.38, -0.004, 0.04)), dim, 0.002)
        glass.lightgroup = "practical"
        for i in range(8):
            wide = random.uniform(0.08, 0.32)
            box((wide, 0.002, 0.009), face @ frame((-0.555 + wide / 2, -0.012, 0.145 - i * 0.030)), p.dark, 0)
        prism(rounded(0.48, 0.36, 0.05), 0.03, face @ frame((-0.38, -0.006, 0.04)), p.trim, 0.006,
              [rounded(0.395, 0.275, 0.03)])
    else:
        screens.append(screen(index, 0.40, 0.28, face @ frame((-0.38, -0.018, 0.04)), p, 0.04, 0.05, 0.03))
    panel(0.72, 0.36, face @ frame((0.24, 0.002, 0.02)), p, seed, "bbtk", 0.046, p.trim)
    panel(0.80, 0.20, at @ frame((0.12, 0.02, 0.766), (-84, 0, 0)), p, seed + 50, "bbk", 0.046, p.trim)
    # A telephone
    phone = at @ frame((-0.52, -0.12, 0.79), (0, 0, 12))
    box((0.17, 0.20, 0.05), phone, p.ivory, 0.012)
    box((0.045, 0.22, 0.035), phone @ frame((-0.045, 0, 0.045)), p.ivory, 0.014)


def build(p):
    random.seed(11)
    e = p.era
    screens = []
    wall = frame((0, 7.0, 2.75))
    box((15, 0.3, 6.4), wall @ frame((0, 0.32, 0.2)), p.shell, 0.02)
    screens.append(screen(0, 5.4, 2.85, wall @ frame((0, 0.02, 0.18)), p, 0.18, 0.004, 0.12))
    for i, side in enumerate((-1, 1)):
        for j, z in enumerate((0.92, -0.62)):
            screens.append(screen(1 + i * 2 + j, 2.0, 1.26, wall @ frame((side * 4.05, 0.02, z)), p, 0.14, 0.004, 0.09))
    # Ribs and clocks over the screens
    for i in range(16):
        box((0.07, 0.10, 6.2), wall @ frame((-7.2 + i * 0.96, 0.15, 0.2)), p.trim, 0.01)
    # The clocks of four markets. The app writes the time.
    for i in range(4):
        screens.append(screen(7 + i, 0.92, 0.27, wall @ frame((-2.1 + i * 1.4, -0.02, 1.98)), p, 0.12, 0.004, 0.045))

    # Floor in steps, and three rows of consoles
    index = 5
    for row, (y, z, count) in enumerate(((3.6, 0.0, 7), (1.5, 0.34, 7), (-0.75, 0.68, 5))):
        box((15, 2.3, 0.34), frame((0, y - 0.45, z - 0.17)), p.dark if e.gloss > 0.18 else p.trim, 0.012)
        for i in range(count):
            x = (i - (count - 1) / 2) * 1.56
            here = frame((x, y, z), (0, 0, -x * 2.2))
            mine = index if row == 2 and i in (1, 3) else None
            _console(here, p, screens, row * 10 + i, mine)
            index += mine is not None
            if random.random() < 0.8:
                _chair(here @ frame((random.uniform(-0.2, 0.2), -0.85, 0)), p)
    # Things on the desks nearest to us
    near = frame((0.5, -0.92, 1.472))
    rod(0.04, 0.10, near @ frame((0, 0, 0.05)), p.ivory, 0.005, 40, 0.043)
    for i in range(3):
        box((0.21, 0.29, 0.006), near @ frame((-0.95, 0.02, 0.003 + i * 0.006), (0, 0, random.uniform(-12, 12))), p.ivory, 0.001)
    cable([(-0.2, -1.02, 1.48), (-0.05, -0.92, 1.485), (0.1, -1.0, 1.48), (0.22, -0.86, 1.485), (0.3, -0.7, 1.48)], 0.006, p.rubber)

    # Side walls and a ceiling of light boxes
    for side in (-1, 1):
        box((0.3, 14, 7), frame((side * 7.4, 1, 3)), p.shell, 0.02)
        for i in range(9):
            box((0.12, 0.10, 6.4), frame((side * 7.2, -4 + i * 1.3, 3)), p.trim, 0.01)
    box((15, 14, 0.2), frame((0, 1, 6.05)), p.trim, 0.02)
    lamp = glow("lamp", e.key, 5.5)
    for i in range(5):
        for j in range(4):
            here = frame((-5 + i * 2.5, -2.2 + j * 2.5, 5.93))
            tube = box((1.7, 0.42, 0.03), here, lamp, 0.01)
            tube.lightgroup = "key"
            prism(rounded(1.86, 0.58, 0.04), 0.12, here @ frame(rotation=(90, 0, 0)), p.trim, 0.01, [rounded(1.68, 0.40, 0.03)])
    for side in (-1, 1):
        beacon = rod(0.09, 0.16, frame((side * 2.95, 6.8, 5.0)), glow("beacon", (1, 0.045, 0.02), 90), 0.04)
        beacon.lightgroup = "alarm"
        area_light((0.4, 0.4), look((side * 2.9, 6.2, 5.0), (side * 0.6, 0, 0.8)), (1, 0.05, 0.02), 260, "alarm")
    # The sun comes by a high window at the left
    area_light((0.7, 2.4), look((-6.9, -2.2, 5.4), (1.2, 3.4, 0.9)), e.sun, 2600, "sun")
    camera((-0.55, -4.1, 3.05), (0.05, 7, 2.42), 28, 10.2, 1.2)
    return screens
