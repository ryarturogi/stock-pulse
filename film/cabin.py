"""The cabin of a ship: a wide desk with one large screen, and a window over it."""

import random

from kit import (area_light, ball, box, cable, camera, frame, glow, knob, label, look, panel, prism, rod, rounded, screen,
                 screw, seams, stripes, vent, worn)


_LEVER = None


def move_lever(part):
    """Puts the lever between low (0) and high (1)."""
    for item, place in _LEVER[1]:
        item.matrix_world = _LEVER[0] @ frame(rotation=(34 - 68 * part, 0, 0)) @ place


def build(p):
    random.seed(7)
    screens = []

    # Desk
    desk = frame((0, 0.10, 0.80), (14, 0, 0))
    box((3.6, 0.62, 0.05), desk, p.shell, 0.012)
    box((3.6, 0.05, 0.09), frame((0, -0.215, 0.705), (14, 0, 0)), p.rubber, 0.022)
    flat = desk @ frame((0, 0, 0.026), (-90, 0, 0))
    for x, w, seed in ((-0.98, 0.56, 1), (-0.36, 0.60, 2), (0.30, 0.62, 3), (1.13, 0.40, 4)):
        panel(w, 0.34, flat @ frame((x, 0, 0.055)), p, seed, "bbtk", 0.036, p.trim if seed % 2 else p.shell)

    # The wall of instruments, in three parts that turn to the pilot
    middle = frame((0, 0.60, 1.115), (-9, 0, 0))
    box((1.34, 0.10, 0.66), middle @ frame((0, 0.115, 0)), p.shell, 0.014)
    for x in (-0.6, 0.6):
        box((0.15, 0.10, 0.66), middle @ frame((x, 0.066, 0)), p.shell, 0.012)
    screens.append(screen(0, 0.98, 0.54, middle, p, 0.07, 0.045, 0.045))
    for side in (-1, 1):
        wing = frame((side * 1.10, 0.43, 1.115), (-9, 0, -side * 27))
        box((1.02, 0.10, 0.66), wing @ frame((0, 0.082, 0)), p.shell, 0.014)
        screens.append(screen(1 if side < 0 else 2, 0.30, 0.225, wing @ frame((-side * 0.24, 0.012, 0.165)), p, 0.05, 0.05, 0.028))
        screens.append(screen(3 if side < 0 else 4, 0.30, 0.225, wing @ frame((side * 0.13, 0.012, 0.165)), p, 0.05, 0.05, 0.028))
        panel(0.80, 0.22, wing @ frame((0, 0.018, -0.165)), p, 20 + side, "btkb", 0.036, p.trim)
        for i in range(9):
            rod(0.0065, 0.22, wing @ frame((side * 0.33 + i * 0.013 - 0.05, 0.02, 0.165)), p.metal, 0.001, 14)

    # The scale of the line, next to the large screen
    scale = middle @ frame((0.615, -0.002, 0))
    box((0.075, 0.03, 0.56), scale, p.dark, 0.004)
    for i in range(23):
        box((0.030 if i % 5 else 0.046, 0.002, 0.0016), scale @ frame((0, -0.0155, (i - 11) * 0.0225)), p.ink, 0)

    # A lever with a worn ball, in its slot
    base = desk @ frame((0.725, -0.01, 0.028))
    box((0.13, 0.40, 0.03), base, p.trim, 0.008)
    box((0.022, 0.32, 0.034), base, p.dark, 0.004)
    global _LEVER
    _LEVER = [base @ frame((0, 0, -0.03)), []]
    for part, up in ((rod(0.0085, 0.20, frame(), p.metal, 0.001, 24), 0.105), (ball(0.027, frame(), p.accent), 0.215)):
        _LEVER[1].append((part, frame((0, 0, up))))
    move_lever(0.5)
    for i, text in enumerate(("HIGH", "", "", "", "LOW")):
        box((0.024, 0.0016, 0.001), base @ frame((0.036, 0.14 - i * 0.07, 0.0155)), p.ink, 0)
        if text:
            label(text, 0.017, base @ frame((-0.036, 0.14 - i * 0.07, 0.015), (-90, 0, 0)), p.ink)

    # Behind the instruments there is more ship
    box((4.4, 0.05, 0.9), frame((0, 0.80, 1.05)), p.dark, 0.01)
    for x, w in ((-0.36, 0.30), (0.36, 0.30), (0, 0.26)):
        vent(w, 0.045, middle @ frame((x, 0.052, 0.362)), p, 3)
    label("MAIN DISPLAY", 0.022, middle @ frame((0, -0.032, -0.291)), p.ink)
    label("LINE", 0.024, middle @ frame((0.615, 0.012, 0.302)), p.ink)

    # Alarm lamps over the screen
    for x in (-0.44, 0.44):
        rod(0.036, 0.02, middle @ frame((x, 0.02, 0.375)), p.metal, 0.003)
        dome = rod(0.028, 0.045, middle @ frame((x, 0.02, 0.405)), glow("alarm", (1, 0.045, 0.02), 60), 0.014, 32, 0.022)
        dome.lightgroup = "alarm"

    # The window: a thick frame with three holes
    wall = frame((0, 1.28, 1.86), (10, 0, 0))
    hole = lambda x, w: rounded(w, 0.72, 0.10, 8, (x, 0))
    prism(rounded(5.4, 1.35, 0.05), 0.20, wall, p.shell, 0.02, [hole(-1.36, 1.02), hole(0, 1.42), hole(1.36, 1.02)])
    for x, w in ((-1.36, 1.02), (0, 1.42), (1.36, 1.02)):
        prism(rounded(w + 0.09, 0.81, 0.135, 8, (x, 0)), 0.035, wall @ frame((0, -0.105, 0)), p.rubber, 0.012,
              [rounded(w - 0.02, 0.70, 0.09, 8, (x, 0))])
        for i in range(5):
            for z in (-0.44, 0.44):
                screw(wall @ frame((x - w / 2 + 0.06 + i * (w - 0.12) / 4, -0.103, z)), p, 0.009)

    face = wall @ frame((0, -0.1005, 0))
    for x in (-0.80, 0.80):
        stripes(0.10, 0.030, face @ frame((x, 0, -0.20)), p, 5)
        label("EMERGENCY", 0.022, face @ frame((x, -0.001, -0.165)), p.dark if sum(p.era.shell) > 0.5 else p.ink)
        label("PULL", 0.034, face @ frame((x, -0.001, -0.255)), p.dark if sum(p.era.shell) > 0.5 else p.ink)
        for z in (-0.06, 0.20):
            rod(0.007, 0.05, face @ frame((x, -0.025, z), (90, 0, 0)), p.metal, 0.001, 16)
        rod(0.010, 0.30, face @ frame((x, -0.05, 0.07)), p.accent, 0.004, 24)
    seams(5.2, 0.10, face @ frame((0, 0, 0.56)), p, 14, 1)

    # Shelf between the instruments and the window, with cables that hang
    box((4.4, 0.62, 0.04), frame((0, 0.98, 1.44)), p.trim, 0.01)
    for i in range(7):
        x = -1.55 + i * 0.5 + random.uniform(-0.08, 0.08)
        cable([(x, 0.72, 1.47), (x + 0.12, 0.76, 1.52), (x + 0.28, 0.86, 1.475), (x + 0.42, 1.14, 1.48)], 0.009, p.rubber)

    # Ceiling with switches, side walls with ribs and pipes
    ceiling = frame((0, 0.55, 2.27), (72, 0, 0))
    box((3.6, 0.06, 1.0), ceiling @ frame((0, 0.05, 0)), p.shell, 0.02)
    for x, seed in ((-0.95, 31), (0, 32), (0.95, 33)):
        panel(0.84, 0.44, ceiling @ frame((x, 0, 0.0)), p, seed, "tbbk", 0.040, p.trim)
    for side in (-1, 1):
        for i in range(5):
            box((0.12, 0.09, 2.6), frame((side * 1.98, -0.9 + i * 0.52, 1.3), (0, side * 7, 0)), p.shell, 0.03)
            box((0.05, 0.42, 2.5), frame((side * 2.05, -0.64 + i * 0.52, 1.3), (0, side * 7, 0)), p.trim, 0.01)
        for i in range(4):
            rod(0.018 + 0.006 * (i % 2), 3, frame((side * (1.86 + 0.02 * i), 0.1, 1.95 + i * 0.065), (90, 0, 0)), p.metal, 0.001, 24)

    # What people leave behind: a mug and a checklist
    mug = desk @ frame((-0.665, -0.17, 0.076), (-14, 0, 0))
    rod(0.037, 0.088, mug, p.ivory, 0.004, 48, 0.040)
    rod(0.034, 0.004, mug @ frame((0, 0, 0.0445)), p.dark, 0.001, 48)
    cable([tuple((mug @ frame(v)).translation) for v in
           ((-0.036, 0, 0.026), (-0.062, 0, 0.026), (-0.068, 0, 0), (-0.062, 0, -0.024), (-0.036, 0, -0.024))], 0.0055, p.ivory)
    paper = desk @ frame((0.985, -0.14, 0.050), (-4, 0, -14))
    box((0.17, 0.22, 0.004), paper, p.ivory, 0.0005)
    box((0.06, 0.02, 0.008), paper @ frame((0, 0.10, 0.004)), p.metal, 0.002)
    for i in range(11):
        box((0.12 - 0.03 * (i % 3), 0.0025, 0.0004), paper @ frame((-0.01, 0.07 - i * 0.015, 0.0023)), p.dark, 0)
    knob(middle @ frame((-0.615, -0.03, -0.12)), p, 0.022)
    knob(middle @ frame((-0.615, -0.03, 0.02)), p, 0.022)
    label("RANGE", 0.02, middle @ frame((-0.615, 0.022, 0.07)), p.ink)

    # A helmet that somebody left on the desk
    head = frame((-0.93, 0.0, 0.965), (-6, -6, 26))
    ball(0.165, head, p.ivory)
    visor = ball(0.158, head @ frame((0, -0.022, 0.008)), worn("visor", (0.35, 0.16, 0.03) if p.era.name != "1984" else (0.05, 0.02, 0.10), 0.05, p.era.dirt * 0.3, metallic=1.0, grain=0.0))
    visor.scale = (0.90, 0.985, 0.74)
    rod(0.135, 0.05, head @ frame((0, 0, -0.145)), p.metal, 0.008, 64)
    for side in (-1, 1):
        rod(0.048, 0.03, head @ frame((side * 0.160, 0, 0), (0, 90, 0)), p.trim, 0.006, 40)
    box((0.035, 0.27, 0.004), head @ frame((0, 0.03, 0.164), (0, 0, 0)), p.accent, 0.001)

    # Light: a warm lamp over the desk, a fill from behind the camera, and the sun by the window
    e = p.era
    for x, power in ((-0.55, 3.4), (0.52, 2.6), (1.35, 1.6)):
        area_light((0.16, 0.05), look((x, 0.24, 1.98), (x * 0.9, 0.22, 0.8)), e.key, power * e.key_power, "key")
    area_light((0.5, 0.5), look((1.9, -1.5, 2.0), (0.4, 0.4, 1.0)), e.key, 1.3 * e.key_power, "key")
    area_light((2.6, 0.5), look((0, 2.6, 2.5), (0, 0.5, 1.2)), (0.45, 0.62, 1.0), 7, "key")
    area_light((0.06, 1.6), look((-1.75, 0.4, 0.62), (-0.9, 0.5, 1.1)), e.lamps[0], 5, "practical")
    area_light((0.5, 0.35), look((2.7, 4.4, 3.35), (-0.35, 0.25, 1.0)), e.sun, 1500, "sun")

    camera((-0.13, -1.42, 1.44), (0.03, 0.60, 1.25), 25, 2.05, 1.8)
    corners = [tuple((base @ frame(v)).translation) for v in
               ((-0.06, -0.17, 0), (0.06, -0.17, 0), (-0.06, 0.18, 0), (0.06, 0.18, 0), (0, -0.16, 0.20), (0, 0.17, 0.20))]
    return [*screens, {"lever": corners}]
