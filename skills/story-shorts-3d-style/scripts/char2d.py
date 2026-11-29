#!/usr/bin/env python3
"""Flat 2D cut-out characters in the reference style (drawn, not modelled).

Look (measured on the reference): flat white circle head, elongated bean body with one cel
shadow tone, hand-drawn dark brown-black outline of slightly varying width, drawn clothing
details, thin black rubber-hose limbs with small ball hands, drawn hats/hair, 2D face.

draw_character(spec, pose) -> PIL RGBA image (character centred horizontally, feet at bottom).
The image is later placed on a camera-facing card in Blender (see blender_cards.py), or
composited directly over a background.

Units: H = head diameter in px (spec "head_px", default 260). Everything scales from it.
"""
import math, random
from PIL import Image, ImageDraw, ImageChops, ImageFilter
import faces as F

INK = (38, 26, 24, 255)


def rgb(h, a=255):
    h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c[:3]) + (255,)


# ---------------------------------------------------------------- drawing primitives
def wobble_poly(pts, amp, seed):
    """Slight hand-drawn irregularity: low-frequency offset along the contour."""
    rnd = random.Random(seed); n = len(pts)
    ph = [rnd.uniform(0, 6.28) for _ in range(3)]
    out = []
    for i, (x, y) in enumerate(pts):
        t = i / n * 6.283
        d = amp * (0.6 * math.sin(3 * t + ph[0]) + 0.3 * math.sin(7 * t + ph[1]) + 0.1 * math.sin(13 * t + ph[2]))
        # push along approximate normal
        x0, y0 = pts[i - 1]; x1, y1 = pts[(i + 1) % n]
        nx, ny = (y1 - y0), -(x1 - x0); L = math.hypot(nx, ny) or 1
        out.append((x + nx / L * d, y + ny / L * d))
    return out


def stroke(d, pts, w, closed=True, seed=0, color=INK, taper=0.25):
    """Variable-width ink line: circles along the path, width modulated like a brush."""
    rnd = random.Random(seed)
    P = pts + ([pts[0]] if closed else [])
    ph = rnd.uniform(0, 6.28)
    total = sum(math.dist(P[i], P[i + 1]) for i in range(len(P) - 1)) or 1
    acc = 0
    for i in range(len(P) - 1):
        (x0, y0), (x1, y1) = P[i], P[i + 1]
        seg = math.dist(P[i], P[i + 1]); steps = max(1, int(seg / max(1, w * 0.25)))
        for k in range(steps):
            t = k / steps; x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t
            s = (acc + seg * t) / total
            ww = w * (1 + 0.22 * math.sin(s * 6.283 * 2.3 + ph))
            if not closed:
                ww *= min(1, (1 - taper) + taper * min(s, 1 - s) * 8)
            r = ww / 2
            d.ellipse([x - r, y - r, x + r, y + r], fill=color)
        acc += seg


def shape(img, pts, fill, line_w, seed, shadow=None, light_dir=(-1, -1), shadow_k=0.82):
    """Filled outlined shape with one cel-shadow tone on the side away from the light."""
    pts = wobble_poly(pts, line_w * 0.35, seed)
    W, H = img.size
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(pts, fill=255)
    col = Image.new("RGBA", (W, H), fill); img.paste(col, (0, 0), m)
    if shadow is not False:
        xs = [p[0] for p in pts]; size = max(xs) - min(xs)
        off = (-light_dir[0] * size * 0.16, -light_dir[1] * size * 0.10)
        lit = ImageChops.offset(m, int(-off[0]), int(-off[1]))
        sh = ImageChops.subtract(m, lit).filter(ImageFilter.GaussianBlur(size * 0.012))
        img.paste(Image.new("RGBA", (W, H), shadow or shade(fill, shadow_k)), (0, 0), sh)
    stroke(ImageDraw.Draw(img), pts, line_w, True, seed)
    return pts


def ellipse_pts(cx, cy, rx, ry, n=90, a0=0, a1=360):
    return [(cx + rx * math.cos(math.radians(a)), cy + ry * math.sin(math.radians(a)))
            for a in [a0 + (a1 - a0) * i / n for i in range(n + (0 if a1 - a0 == 360 else 1))]]


def bean_pts(cx, top, h, w_top, w_bot, n=120):
    """Elongated bean: narrow shoulders, wide rounded bottom (the reference body silhouette)."""
    pts = []
    for i in range(n):
        a = i / n * 2 * math.pi
        y01 = (1 - math.cos(a)) / 2                     # 0 top .. 1 bottom
        w = w_top + (w_bot - w_top) * (y01 ** 0.8)
        x = cx + math.sin(a) * w / 2 * (1 + 0.06 * math.sin(2 * a))
        y = top + y01 * h
        pts.append((x, y))
    return pts


def bezier(p0, p1, p2, n=24):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]) for t in [i / n for i in range(n + 1)]]


# ---------------------------------------------------------------- hats & hair
def draw_hair(img, spec, cx, cy, R, lw, seed):
    kind = spec.get("hair", "short" if spec.get("hair_color") else "none")
    if kind == "none":
        return
    hc = rgb(spec.get("hair_color", "#5A3A22")); d = ImageDraw.Draw(img)
    if kind in ("short", "fringe"):
        pts = ellipse_pts(cx, cy, R * 1.02, R * 1.02, 60, 185, 355)
        fr = [(cx + R * 0.95, cy - R * 0.05), (cx + R * 0.4, cy - R * 0.38), (cx, cy - R * 0.30),
              (cx - R * 0.45, cy - R * 0.42), (cx - R * 0.98, cy - R * 0.02)]
        shape(img, pts + fr, hc, lw, seed + 31, shadow_k=0.8)
        for k in range(4):   # drawn hair strands
            x = cx - R * 0.5 + k * R * 0.32
            stroke(d, bezier((x, cy - R * 0.9), (x + R * 0.1, cy - R * 0.65), (x + R * 0.02, cy - R * 0.45)), lw * 0.45, False, seed + k)
    elif kind == "side":     # side-swept with ear coverage (V06 hero look)
        pts = ellipse_pts(cx, cy, R * 1.04, R * 1.04, 60, 160, 380)
        inner = [(cx + R * 0.98, cy + R * 0.35), (cx + R * 0.7, cy - R * 0.2), (cx - R * 0.2, cy - R * 0.35),
                 (cx - R * 0.8, cy - R * 0.1), (cx - R * 0.98, cy + R * 0.35)]
        shape(img, pts + inner, hc, lw, seed + 32, shadow_k=0.8)
    elif kind == "bun":
        shape(img, ellipse_pts(cx + R * 0.1, cy - R * 1.05, R * 0.33, R * 0.28), hc, lw, seed + 33)
        pts = ellipse_pts(cx, cy, R * 1.03, R * 1.03, 60, 180, 360) + [(cx + R * 0.6, cy - R * 0.45), (cx - R * 0.6, cy - R * 0.45)]
        shape(img, pts, hc, lw, seed + 34)
        if spec.get("hair_pin"):
            stroke(d, [(cx - R * 0.6, cy - R * 1.12), (cx + R * 0.7, cy - R * 1.0)], lw * 0.9, False, seed, rgb(spec["hair_pin"]))


def draw_hat(img, spec, cx, cy, R, lw, seed):
    kind = spec.get("hat", "none")
    if kind == "none":
        return
    c = rgb(spec.get("hat_color", "#2A2A30")); d = ImageDraw.Draw(img)
    band = rgb(spec.get("hat_band", "#B3202A"))
    if kind == "cap":       # baseball / railroad cap with drawn panel lines
        crown = ellipse_pts(cx, cy - R * 0.48, R * 0.96, R * 0.6, 60, 180, 360)
        shape(img, crown + [(cx + R * 0.96, cy - R * 0.44), (cx - R * 0.96, cy - R * 0.44)], c, lw, seed + 41)
        brim = ellipse_pts(cx - R * 0.15, cy - R * 0.46, R * 1.05, R * 0.15, 40)
        shape(img, brim, shade(c, 0.85), lw, seed + 42, shadow=False)
        for k in (-0.45, 0, 0.45):
            stroke(d, bezier((cx + R * k * 0.4, cy - R * 1.02), (cx + R * k, cy - R * 0.8), (cx + R * k * 1.2, cy - R * 0.55)), lw * 0.4, False, seed + 43)
        if spec.get("cap_stripes"):
            for k in range(-4, 5):
                stroke(d, [(cx + R * k * 0.2, cy - R * 1.02 + abs(k) * R * 0.04), (cx + R * k * 0.22, cy - R * 0.52)], lw * 0.5, False, seed + k, rgb(spec["cap_stripes"]))
    elif kind == "tophat":
        shape(img, [(cx - R * 0.62, cy - R * 0.7), (cx - R * 0.58, cy - R * 1.95), (cx + R * 0.58, cy - R * 1.95), (cx + R * 0.62, cy - R * 0.7)], c, lw, seed + 44)
        shape(img, [(cx - R * 0.62, cy - R * 0.92), (cx + R * 0.62, cy - R * 0.92), (cx + R * 0.62, cy - R * 0.72), (cx - R * 0.62, cy - R * 0.72)], band, lw * 0.7, seed + 45, shadow=False)
        shape(img, ellipse_pts(cx, cy - R * 0.68, R * 1.05, R * 0.14, 40), c, lw, seed + 46, shadow=False)
    elif kind == "bowler":
        shape(img, ellipse_pts(cx, cy - R * 0.72, R * 0.72, R * 0.62, 60, 180, 360) + [(cx + R * 0.72, cy - R * 0.68), (cx - R * 0.72, cy - R * 0.68)], c, lw, seed + 47)
        shape(img, ellipse_pts(cx, cy - R * 0.66, R * 1.0, R * 0.12, 40), c, lw, seed + 48, shadow=False)
    elif kind in ("cowboy", "ranger"):
        shape(img, ellipse_pts(cx, cy - R * 0.62, R * 1.45, R * 0.2, 50), c, lw, seed + 49, shadow=False)
        shape(img, [(cx - R * 0.65, cy - R * 0.62), (cx - R * 0.55, cy - R * 1.35), (cx, cy - R * 1.2), (cx + R * 0.55, cy - R * 1.35), (cx + R * 0.65, cy - R * 0.62)], c, lw, seed + 50)
        if kind == "ranger":
            shape(img, ellipse_pts(cx, cy - R * 0.92, R * 0.14, R * 0.14, 24), rgb("#D9B23A"), lw * 0.6, seed + 51, shadow=False)
    elif kind == "beanie":
        shape(img, ellipse_pts(cx, cy - R * 0.25, R * 1.02, R * 0.85, 60, 180, 360) + [(cx + R * 1.02, cy - R * 0.25), (cx - R * 1.02, cy - R * 0.25)], c, lw, seed + 52)
        shape(img, [(cx - R * 1.04, cy - R * 0.42), (cx + R * 1.04, cy - R * 0.42), (cx + R * 1.04, cy - R * 0.18), (cx - R * 1.04, cy - R * 0.18)], shade(c, 0.88), lw * 0.8, seed + 53, shadow=False)
        for k in range(-6, 7):
            stroke(d, [(cx + k * R * 0.16, cy - R * 0.4), (cx + k * R * 0.16, cy - R * 0.2)], lw * 0.35, False, seed + k)
    elif kind == "helmet":
        shape(img, ellipse_pts(cx, cy - R * 0.2, R * 1.05, R * 0.9, 60, 180, 360) + [(cx + R * 1.05, cy - R * 0.2), (cx - R * 1.05, cy - R * 0.2)], c, lw, seed + 54, shadow_k=0.75)
        if spec.get("plume"):
            shape(img, ellipse_pts(cx + R * 0.05, cy - R * 1.25, R * 0.16, R * 0.3), rgb(spec["plume"]), lw * 0.7, seed + 55)
    elif kind == "chef":
        shape(img, [(cx - R * 0.6, cy - R * 0.55), (cx - R * 0.75, cy - R * 1.9), (cx - R * 0.2, cy - R * 2.1), (cx + R * 0.3, cy - R * 2.0), (cx + R * 0.75, cy - R * 1.85), (cx + R * 0.6, cy - R * 0.55)], rgb("#F7F7F7"), lw, seed + 56)
        for k in (-0.3, 0, 0.3):
            stroke(d, [(cx + R * k, cy - R * 0.8), (cx + R * k * 1.2, cy - R * 1.7)], lw * 0.4, False, seed + 57)


# ---------------------------------------------------------------- clothing details
def draw_details(img, spec, cx, top, h, wt, wb, lw, seed):
    d = ImageDraw.Draw(img); det = spec.get("details", [])
    if "collar" in det:
        stroke(d, [(cx - wt * 0.32, top + h * 0.03), (cx, top + h * 0.17), (cx + wt * 0.32, top + h * 0.03)], lw * 0.7, False, seed)
    if "tie" in det:
        shape(img, [(cx, top + h * 0.12), (cx - wt * 0.08, top + h * 0.2), (cx, top + h * 0.5), (cx + wt * 0.08, top + h * 0.2)], rgb(spec.get("tie_color", "#C0392B")), lw * 0.6, seed + 1, shadow=False)
    if "buttons" in det:
        for k in range(3):
            y = top + h * (0.3 + 0.17 * k); r = lw * 0.55
            d.ellipse([cx - r, y - r, cx + r, y + r], fill=INK)
    if "pocket" in det:
        x0, y0 = cx + wt * 0.08, top + h * 0.22
        stroke(d, [(x0, y0), (x0 + wt * 0.24, y0), (x0 + wt * 0.24, y0 + h * 0.13), (x0, y0 + h * 0.13)], lw * 0.55, True, seed + 2)
    if "belt" in det:
        y = top + h * 0.72; w = wb * 0.98
        shape(img, [(cx - w / 2, y), (cx + w / 2, y), (cx + w / 2, y + h * 0.07), (cx - w / 2, y + h * 0.07)], rgb(spec.get("belt_color", "#2B2420")), lw * 0.6, seed + 3, shadow=False)
    if "overalls" in det:
        oc = rgb(spec.get("overalls_color", "#3A62A8"))
        shape(img, [(cx - wt * 0.3, top + h * 0.38), (cx + wt * 0.3, top + h * 0.38), (cx + wb * 0.5, top + h * 0.85), (cx - wb * 0.5, top + h * 0.85)], oc, lw * 0.7, seed + 4)
        for s in (-1, 1):
            stroke(d, [(cx + s * wt * 0.25, top + h * 0.38), (cx + s * wt * 0.35, top + h * 0.02)], lw * 1.6, False, seed + 5, oc)
    if "sash" in det:
        stroke(d, [(cx - wt * 0.4, top + h * 0.08), (cx + wb * 0.3, top + h * 0.7)], lw * 2.2, False, seed + 6, rgb(spec.get("sash_color", "#D2342A")))
        stroke(d, [(cx + wt * 0.4, top + h * 0.08), (cx - wb * 0.3, top + h * 0.7)], lw * 2.2, False, seed + 7, rgb(spec.get("sash_color", "#D2342A")))
    if "badge" in det:
        x, y, r = cx - wt * 0.22, top + h * 0.28, lw * 1.6
        d.ellipse([x - r, y - r, x + r, y + r], fill=rgb("#E7C443"), outline=INK, width=max(1, int(lw * 0.4)))
    if "plaid" in det:
        pc = shade(rgb(spec["body_color"]), 0.7)
        for k in range(-3, 4):
            stroke(d, [(cx + k * wb * 0.13, top + h * 0.1), (cx + k * wb * 0.15, top + h * 0.95)], lw * 0.35, False, seed + k, pc)
        for k in range(1, 6):
            y = top + h * k * 0.16
            stroke(d, [(cx - wb * 0.4, y), (cx + wb * 0.4, y)], lw * 0.35, False, seed + 10 + k, pc)
    if spec.get("label"):
        y = top + h * 0.33
        d.rectangle([cx - wt * 0.05, y, cx + wt * 0.3, y + h * 0.07], fill=(245, 245, 245, 255), outline=INK, width=max(1, int(lw * 0.4)))


# ---------------------------------------------------------------- full character
POSES = {   # hand targets in head units relative to (body centre x, shoulder y); +x = character's left on screen
    "idle":         {"L": (-0.42, 0.62), "R": (0.42, 0.62), "bend": (1, -1)},
    "hands_hips":   {"L": (-0.28, 0.55), "R": (0.28, 0.55), "bend": (-1, 1), "elbow_out": 0.32},
    "point_up":     {"L": (-0.42, 0.62), "R": (0.55, -0.55), "bend": (1, 1)},
    "point_side":   {"L": (-0.42, 0.62), "R": (0.95, 0.05), "bend": (1, 1)},
    "arms_up":      {"L": (-0.6, -0.55), "R": (0.6, -0.55), "bend": (-1, 1)},
    "shrug":        {"L": (-0.62, 0.05), "R": (0.62, 0.05), "bend": (-1, 1)},
    "hold":         {"L": (-0.18, 0.35), "R": (0.18, 0.35), "bend": (1, -1)},
    "cross_arms":   {"L": (0.15, 0.32), "R": (-0.15, 0.38), "bend": (1, -1)},
    "head_scratch": {"L": (-0.42, 0.62), "R": (0.25, -0.62), "bend": (1, 1)},
    "wave":         {"L": (-0.42, 0.62), "R": (0.62, -0.45), "bend": (1, 1)},
    "fist":         {"L": (-0.42, 0.62), "R": (0.5, 0.1), "bend": (1, 1)},
}


def draw_character(spec, pose=None, head_px=None, ss=2):
    """pose: {"arms": name or {"L":(x,y),"R":(x,y)}, "expr": "smirk", "talk": False,
              "walk": phase(rad) or None, "sit": False, "lean": deg, "squash": 1.0, "blink": False}"""
    pose = pose or {}
    H = (head_px or spec.get("head_px", 260)) * ss
    R = H / 2; lw = max(3, H * spec.get("line", 0.034))
    seed = spec.get("seed", 7)
    sq = pose.get("squash", 1.0)
    body_h = H * spec.get("body_h", 1.22) * sq
    wt, wb = H * spec.get("body_w_top", 0.56), H * spec.get("body_w_bot", 0.86) / sq ** 0.5
    leg_len = H * spec.get("leg_len", 0.92) * (0.55 if pose.get("sit") else 1.0)
    W = int(H * 2.6); Ht = int(H * 0.25 + H + body_h + leg_len + H * 0.9)   # room for hats/arms up
    img = Image.new("RGBA", (W, Ht), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    cx = W / 2; feet_y = Ht - H * 0.06
    body_top = feet_y - leg_len - body_h * 0.92
    head_cy = body_top - R * 0.62
    body_fill = rgb(spec.get("body_color", "#3E6FD8"))
    # legs (behind body)
    walk = pose.get("walk")
    for s in (-1, 1):
        hip = (cx + s * wb * 0.2, body_top + body_h * 0.9)
        if pose.get("sit"):
            knee = (hip[0] - s * H * 0.05, hip[1] + leg_len * 0.15)
            foot = (hip[0] + s * H * 0.06, hip[1] + leg_len * 0.95)
            pts = [hip, (hip[0], hip[1] - H * 0.02), knee, foot]
            stroke(d, bezier(hip, knee, foot), lw * 0.95, False, seed + s, INK, 0)
        else:
            sw = math.sin(walk + (0 if s > 0 else math.pi)) * H * 0.22 if walk is not None else 0
            lift = max(0, math.cos(walk + (0 if s > 0 else math.pi))) * H * 0.08 if walk is not None else 0
            foot = (hip[0] + s * H * 0.06 + sw, feet_y - lift)
            mid = ((hip[0] + foot[0]) / 2 + s * H * 0.02, (hip[1] + foot[1]) / 2)
            stroke(d, bezier(hip, mid, foot), lw * 0.95, False, seed + s, INK, 0)
        fx, fy = foot
        d.ellipse([fx - H * 0.075 + s * H * 0.03, fy - H * 0.045, fx + H * 0.075 + s * H * 0.03, fy + H * 0.035], fill=INK)
    # body
    shape(img, bean_pts(cx, body_top, body_h, wt, wb), body_fill, lw, seed + 3)
    draw_details(img, spec, cx, body_top, body_h, wt, wb, lw, seed + 4)
    # head
    shape(img, ellipse_pts(cx, head_cy, R, R, 120), rgb(spec.get("skin", "#FFFFFF")), lw * 1.05, seed + 5,
          shadow=rgb("#E9E7EC"), light_dir=(-1, -1))
    expr = pose.get("expr", "neutral")
    fspec = F.EXPRESSIONS.get(expr, F.EXPRESSIONS["neutral"])
    if pose.get("blink"):
        fspec = ("closed",) + tuple(fspec[1:])
    face = F.draw_face(int(H), fspec, pose.get("talk", False))
    img.alpha_composite(face, (int(cx - H / 2), int(head_cy - H / 2)))
    draw_hair(img, spec, cx, head_cy, R, lw, seed + 6)
    draw_hat(img, spec, cx, head_cy, R, lw, seed + 7)
    # arms (in front)
    P = POSES.get(pose.get("arms", "idle"), POSES["idle"]) if isinstance(pose.get("arms", "idle"), str) else pose["arms"]
    sh_y = body_top + body_h * 0.2
    for key, s in (("L", -1), ("R", 1)):
        shoulder = (cx + s * wt * 0.42, sh_y)
        hx, hy = P[key]; hand = (cx + hx * H, sh_y + hy * H)
        bend = P.get("bend", (1, -1))[0 if s < 0 else 1]
        mx, my = (shoulder[0] + hand[0]) / 2, (shoulder[1] + hand[1]) / 2
        L = math.dist(shoulder, hand) or 1
        nx, ny = -(hand[1] - shoulder[1]) / L, (hand[0] - shoulder[0]) / L
        bow = P.get("elbow_out", 0.14) * H * bend * s
        ctrl = (mx + nx * bow, my + ny * bow)
        stroke(d, bezier(shoulder, ctrl, hand), lw * 0.9, False, seed + 20 + s, INK, 0)
        r = H * 0.055; d.ellipse([hand[0] - r, hand[1] - r, hand[0] + r, hand[1] + r], fill=INK)
    if pose.get("lean"):
        img = img.rotate(pose["lean"], resample=Image.BICUBIC, center=(cx, feet_y))
    img = img.resize((W // ss, Ht // ss), Image.LANCZOS)
    return img


if __name__ == "__main__":
    import sys
    cast = [
        ({"body_color": "#2F8F83", "hat": "cap", "hat_color": "#C8352B", "cap_stripes": "#FFFFFF", "details": ["collar", "pocket", "buttons"], "seed": 3},
         {"expr": "skeptical", "arms": "idle"}),
        ({"body_color": "#2E4E9A", "hair": "side", "hair_color": "#6A4126", "details": ["belt"], "seed": 5},
         {"expr": "happy", "arms": "hold"}),
        ({"body_color": "#E2B33A", "hat": "ranger", "hat_color": "#6B4A2E", "details": ["collar", "pocket", "badge", "buttons"], "seed": 9},
         {"expr": "angry", "arms": "fist", "talk": True}),
        ({"body_color": "#B23A3A", "hat": "tophat", "hat_color": "#1E1E22", "details": ["collar", "tie", "buttons"], "tie_color": "#F2F2F2", "seed": 11},
         {"expr": "smug", "arms": "hands_hips"}),
        ({"body_color": "#7B4FB0", "hair": "bun", "hair_color": "#5A3A22", "hair_pin": "#E7C443", "details": ["collar", "sash"], "seed": 13},
         {"expr": "shock", "arms": "arms_up"}),
    ]
    imgs = [draw_character(s, p) for s, p in cast]
    out = sys.argv[1] if len(sys.argv) > 1 else "cast.png"
    W = sum(i.width for i in imgs); Hm = max(i.height for i in imgs)
    sheet = Image.new("RGBA", (W, Hm), (215, 225, 235, 255)); x = 0
    for i in imgs:
        sheet.alpha_composite(i, (x, Hm - i.height)); x += i.width
    sheet.save(out); print(out)
