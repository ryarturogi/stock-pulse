"""A ship that travels to the planet. The app moves it with the price, along the path that it leaves behind."""

import math
import random

from kit import ball, box, cable, camera, frame, glow, label, prism, rod, rounded, worn
from outside import drum, greeble, lit_windows
from space import flat_screen, space_light


def _engine(at, p, radius):
    """It points to -Y. The glow has its own light, so the app can make it stronger."""
    turn = at @ frame(rotation=(90, 0, 0))
    rod(radius * 0.72, 0.30, at @ frame((0, 0.22, 0)) @ frame(rotation=(90, 0, 0)), p.metal, 0.01, 64)
    rod(radius, 0.42, turn, p.trim, 0.01, 72, radius * 0.72)
    rod(radius * 0.93, 0.43, turn @ frame((0, 0, 0.004)), p.dark, 0.004, 72, radius * 0.62)
    hot = glow("hot", (0.45, 0.72, 1.0) if p.era.name != "1984" else p.era.lamps[0], 9)
    rod(radius * 0.60, 0.02, at @ frame((0, -0.225, 0)) @ frame(rotation=(90, 0, 0)), hot, 0.004, 64).lightgroup = "practical"
    for i in range(12):
        rib = at @ frame(rotation=(0, i * 30, 0)) @ frame((0, 0, radius * 0.90))
        box((0.03, 0.40, 0.03), rib, p.metal, 0.006)


def _freighter(at, p):
    """1979: a working ship, all pipes and patches."""
    box((1.5, 5.6, 0.62), at, p.shell, 0.05)
    box((1.1, 5.0, 0.95), at, p.trim, 0.04)
    for side in (-1, 1):
        greeble(5.4, 0.60, at @ frame((side * 0.75, 0, 0), (0, 0, side * 90)), p, 40 + side, 1.5, 0.14)
        for i in range(4):
            here = at @ frame((side * 1.02, -1.7 + i * 1.05, -0.02))
            drum(0.32, 0.92, here, p, 60 + i, 12, p.shell if i % 2 else p.metal)
    greeble(1.05, 4.8, at @ frame((0, 0, 0.475), (-90, 0, 0)), p, 44, 1.6, 0.16)
    for side in (-1, 1):
        greeble(0.22, 5.4, at @ frame((side * 0.63, 0, 0.31), (-90, 0, 0)), p, 47 + side, 1.6, 0.10)
    greeble(1.45, 5.4, at @ frame((0, 0, -0.475), (90, 0, 0)), p, 45, 1.0, 0.14)
    bridge = at @ frame((0, 2.0, 0.62))
    box((0.95, 1.0, 0.46), bridge, p.shell, 0.07)
    lit_windows(bridge @ frame((0, -0.505, 0.05)), p, 8, 2, 0.10, 0.8)
    for side in (-1, 1):
        lit_windows(bridge @ frame((side * 0.48, 0, 0.05), (0, 0, side * 90)), p, 8, 2, 0.10, 0.7)
        lit_windows(at @ frame((side * 0.77, 0.4, 0.16), (0, 0, side * 90)), p, 26, 1, 0.13, 0.5)
    for x, h in ((-0.3, 0.9), (0.2, 1.3), (0.36, 0.6)):
        rod(0.012, h, bridge @ frame((x, 0.2, 0.2 + h / 2)), p.metal, 0.001, 12)
    for x, z in ((-0.42, 0.0), (0.42, 0.0), (0, 0.26), (0, -0.26)):
        _engine(at @ frame((x, -3.0, z)), p, 0.27)


def _liner(at, p):
    """1968: a white sphere, a long spine and calm shapes."""
    ball(0.86, at @ frame((0, 2.9, 0)), p.shell)
    for i in range(9):
        a = math.radians(-32 + i * 8)
        here = at @ frame((0, 2.9, 0)) @ frame(rotation=(0, 0, 0)) @ frame((0.86 * math.sin(a) * 0.99, -0.86 * math.cos(a) * 0.995, 0.12), (0, 0, math.degrees(a)))
        box((0.07, 0.02, 0.10), here, glow("cabin", p.era.key, 14), 0.01).lightgroup = "practical"
    for i in range(15):
        here = at @ frame((0, 1.75 - i * 0.26, 0))
        box((0.30, 0.22, 0.30), here, p.shell if i % 3 else p.trim, 0.03)
        if i % 3 == 0:
            rod(0.27, 0.10, here @ frame(rotation=(90, 0, 0)), p.metal, 0.01, 64)
    for side in (-1, 1):
        drum(0.26, 1.7, at @ frame((side * 0.52, -0.2, 0)), p, 5 + side, 20)
        cable([tuple((at @ frame((side * 0.16, 1.5 - i * 0.5, 0.18 * (-1) ** i))).translation) for i in range(7)], 0.014, p.metal)
    dish = at @ frame((0, 0.5, 0.52), (-38, 0, 0))
    rod(0.40, 0.10, dish, p.shell, 0.004, 72, 0.08)
    rod(0.012, 0.4, dish @ frame((0, 0, -0.18)), p.metal, 0.001, 12)
    box((1.15, 0.9, 0.52), at @ frame((0, -2.35, 0)), p.shell, 0.10)
    greeble(1.0, 0.42, at @ frame((0, -2.81, 0)), p, 9, 0.8, 0.05)
    for x in (-0.38, 0, 0.38):
        _engine(at @ frame((x, -3.05, 0)), p, 0.20)


def _capsule(at, p):
    """1969: a cone, a service module and gold foil."""
    foil = worn("foil", (0.83, 0.50, 0.13), 0.22, 0.2, metallic=1.0, grain=1.0)
    rod(1.02, 1.5, at @ frame((0, 1.85, 0), (-90, 0, 0)), p.metal, 0.03, 96, 0.20)
    for i in range(5):
        side = at @ frame((0, 1.85, 0)) @ frame(rotation=(0, -40 + i * 20, 0)) @ frame((0, 0, 0.61), (-28.6, 0, 0))
        box((0.20, 0.24, 0.02), side, p.dark if i % 2 else foil, 0.02)
    rod(0.09, 0.42, at @ frame((0, 2.75, 0), (90, 0, 0)), p.metal, 0.01, 32)
    drum(1.02, 2.5, at @ frame((0, -0.18, 0)), p, 3, 14, p.metal)
    for i in range(4):
        side = at @ frame(rotation=(0, 45 + i * 90, 0)) @ frame((0, 0.4, 1.05))
        box((0.34, 0.34, 0.07), side, p.shell, 0.015)
        for a in range(4):
            rod(0.035, 0.12, side @ frame(rotation=(0, 0, a * 90)) @ frame((0, 0.22, 0.05), (70, 0, 0)), p.dark, 0.004, 28, 0.062)
        box((0.5, 1.0, 0.03), at @ frame(rotation=(0, i * 90, 0)) @ frame((0, -0.6, 1.03)), foil, 0.01)
    label("UNITED ORBIT", 0.20, at @ frame((1.045, 0.1, 0), (0, 0, 90)) @ frame(rotation=(0, 0, 0)), p.dark)
    for i in range(12):
        rod(0.02, 0.8, at @ frame(rotation=(0, i * 30, 0)) @ frame((0, -1.85, 0.55), (0, 0, 0)), p.metal, 0.002, 12)
    _engine(at @ frame((0, -2.3, 0)), p, 0.62)
    mast = at @ frame((0.7, -1.0, 0.85))
    rod(0.018, 0.9, mast @ frame((0.2, 0, 0.3), (0, 40, 0)), p.metal, 0.001, 12)
    for dx in (-0.16, 0.16):
        rod(0.15, 0.05, mast @ frame((0.5 + dx, 0, 0.62), (50, 0, 0)), p.shell, 0.003, 48, 0.03)


def _racer(at, p):
    """1984: a low, dark wedge with lines of light."""
    outline = [(-0.16, 3.1), (0.16, 3.1), (0.75, 0.9), (1.75, -1.7), (1.55, -2.5), (0.5, -2.8), (-0.5, -2.8), (-1.55, -2.5), (-1.75, -1.7), (-0.75, 0.9)]
    lying = at @ frame(rotation=(-90, 0, 0))
    prism([(x, -y) for x, y in outline], 0.22, lying, p.shell, 0.05)
    prism([(x * 0.72, -y * 0.86) for x, y in outline], 0.46, lying, p.trim, 0.09)
    prism([(x * 0.34, -(y * 0.44 + 0.3)) for x, y in outline], 0.74, lying, p.dark, 0.12)
    greeble(1.7, 2.4, at @ frame((0, -1.2, 0.23), (-90, 0, 0)), p, 12, 0.7, 0.06)
    for side in (-1, 1):
        for (x0, y0), (x1, y1), lamp in (((0.18, 3.0), (0.76, 0.86), 0), ((0.76, 0.86), (1.74, -1.7), 0), ((0.5, 0.4), (1.1, -1.9), 1)):
            length, angle = math.dist((x0, y0), (x1, y1)), math.degrees(math.atan2(x1 - x0, y1 - y0))
            z = 0.0 if lamp == 0 else 0.25
            strip = box((0.028, length * 0.97, 0.03), at @ frame((side * (x0 + x1) / 2, (y0 + y1) / 2, z), (0, 0, -side * angle)),
                        glow("strip", p.era.lamps[lamp], 16), 0.004)
            strip.lightgroup = "practical"
        prism([(-0.55, 0), (0.50, 0), (-0.05, 0.46), (-0.50, 0.46)], 0.05, at @ frame((side * 1.38, -1.95, 0.08), (0, side * 20, 90)), p.shell, 0.012)
        box((0.012, 0.42, 0.016), at @ frame((side * 1.55, -2.22, 0.535)), glow("tip", p.era.lamps[1], 12), 0.003).lightgroup = "practical"
        _engine(at @ frame((side * 0.62, -2.85, 0.03)), p, 0.25)
    lit_windows(at @ frame((0, 1.45, 0.30), (-58, 0, 0)), p, 5, 1, 0.09, 1)


BEACONS = {
    "1979": ((0, 1.62, 0.87), (0, -2.4, 0.66)),
    "1968": ((0, 2.9, 0.88), (0, -2.0, 0.28)),
    "1969": ((0, 0.95, 1.05), (0, -1.38, 1.05)),
    "1984": ((1.54, -2.0, 0.58), (-1.54, -2.0, 0.58)),
}


def build(p):
    random.seed(5)
    # The low ship of 1984 turns more, to show its back.
    body = frame((2.0, -1.2, 0.0), (0, -34 if p.era.name == "1984" else -13, -58))
    {"1979": _freighter, "1968": _liner, "1969": _capsule, "1984": _racer}[p.era.name](body, p)
    for place in BEACONS[p.era.name]:
        beacon = ball(0.04, body @ frame(place), glow("beacon", (1, 0.05, 0.02), 400))
        beacon.lightgroup = "alarm"
    space_light(p, (2.0, -1.2, 0))
    camera((-1.6, -10.4, 2.0), (0.10, 0.4, 0.28), 34, 9.6, 2.8)
    # The path: a sheet that goes from the ship back to the left, near us.
    return [flat_screen(0, (-3.35, -4.0, 0.22), (0.80, -2.95, 0.22), 2.55)]
