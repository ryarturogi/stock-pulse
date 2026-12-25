"""A station that turns over the planet. Each bay is one company, and its windows shine as the line gets close."""

import math
import random

from kit import ball, box, cable, camera, frame, glow, label, prism, rod, rounded, screen
from outside import drum, greeble, lit_windows
from space import space_light

BAYS = 12


def build(p):
    random.seed(3)
    e = p.era
    hub = frame((2.3, 2.2, 0.35), (0, 0, -34)) @ frame(rotation=(16, 0, 0))
    drum(0.95, 4.2, hub, p, 21, 18)
    greeble(1.5, 1.5, hub @ frame((0, -2.12, 0)), p, 22, 1.1, 0.10)
    rod(0.62, 0.7, hub @ frame((0, -2.4, 0), (90, 0, 0)), p.metal, 0.03, 72, 0.5)
    rod(0.42, 0.12, hub @ frame((0, -2.76, 0), (90, 0, 0)), p.dark, 0.01, 64)

    # The wheel, with a bay for each company
    radius, bays = 3.55, []
    for i in range(BAYS):
        angle = 360 / BAYS * i
        spot = hub @ frame(rotation=(0, angle, 0)) @ frame((0, 0, radius))
        width = 2 * radius * math.tan(math.pi / BAYS)
        box((width * 0.80, 1.05, 0.78), spot, p.shell, 0.06)
        box((width * 1.02, 0.80, 0.56), spot, p.trim, 0.04)
        greeble(width * 0.76, 0.72, spot @ frame((0, -0.525, 0)), p, 70 + i, 0.8, 0.07)
        greeble(width * 0.76, 1.0, spot @ frame((0, 0, 0.39), (-90, 0, 0)), p, 90 + i, 0.8, 0.09)
        greeble(width * 0.76, 1.0, spot @ frame((0, 0, -0.39), (90, 0, 0)), p, 110 + i, 0.5, 0.06)
        lit_windows(spot @ frame((0, -0.60, 0.05)), p, 12, 3, 0.105, 0.75, f"bay{i}")
        lit_windows(spot @ frame((0, -0.1, -0.44), (90, 0, 0)), p, 10, 2, 0.12, 0.6, f"bay{i}")
        bays.append({"bay": i, "point": tuple((spot @ frame((0, -0.62, 0))).translation)})
        if i % 3 == 0:
            rod(0.20, radius - 1.1, hub @ frame(rotation=(0, angle, 0)) @ frame((0, 0, (radius + 0.7) / 2)), p.shell, 0.01, 48)
            for side in (-1, 1):
                rod(0.03, radius - 1.0, hub @ frame(rotation=(0, angle, 0)) @ frame((side * 0.28, 0, (radius + 0.7) / 2)), p.metal, 0.002, 16)

    # The large board, on its own arm
    board = frame((-2.35, -0.6, 0.30), (0, 0, 19))
    box((4.35, 0.12, 2.52), board @ frame((0, 0.16, 0)), p.trim, 0.03)
    # Beams that hold the small pieces. Without them, an era with few pieces shows them loose.
    box((4.2, 0.12, 0.24), board @ frame((0, 0.11, -1.36)), p.trim, 0.012)
    box((4.2, 0.12, 0.18), board @ frame((0, 0.11, 1.32)), p.trim, 0.012)
    greeble(4.2, 0.22, board @ frame((0, 0.05, -1.36)), p, 33, 1.5, 0.08)
    greeble(4.2, 0.16, board @ frame((0, 0.05, 1.32)), p, 34, 1.5, 0.06)
    main = screen(0, 4.0, 2.2, board, p, 0.12, 0.004, 0.07)
    for z in (-0.7, 0.7):
        for y in (0.4, 0.62):
            rod(0.035, 3.2, board @ frame((2.4, y, z), (0, 90, -12)), p.metal, 0.002, 20)
    for i in range(9):
        rod(0.016, 1.5, board @ frame((1.2 + i * 0.32, 0.5, 0), (0, 32 * (-1) ** i, 0)), p.metal, 0.001, 12)
    cable([(-0.6, -0.1, -0.9), (0.1, 0.6, -1.5), (0.9, 1.0, -1.3), (1.5, 1.5, -0.6)], 0.03, p.rubber)

    # Antennas and beacons
    dish = hub @ frame((0, -1.3, 1.3), (-30, 20, 0))
    rod(0.55, 0.16, dish, p.shell, 0.004, 72, 0.10)
    rod(0.015, 0.6, dish @ frame((0, 0, -0.2)), p.metal, 0.001, 12)
    for place in ((-2.05, 0, 1.55), (2.05, 0, 1.55)):
        ball(0.05, board @ frame(place), glow("beacon", (1, 0.05, 0.02), 420)).lightgroup = "alarm"
    space_light(p, (1.0, 1.0, 0.3))
    camera((-1.3, -9.4, 1.35), (-0.10, 0.6, 0.30), 27.5, 9, 4)
    return [main, *bays]
