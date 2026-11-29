#!/usr/bin/env python3
"""Generate the 2D face-sprite atlas used on the white sphere heads.

Each expression exists in two variants: mouth closed (`<name>`) and mouth open
(`<name>_talk`). The atlas is a COLS x ROWS grid of transparent cells. The face is
projected on the front of the head sphere; a cell maps to x,z in [-1,1] of the
head's local space, so features are drawn around the cell center.

Usage:  python3 faces.py OUT_DIR [--cell 512]
Writes OUT_DIR/face_atlas.png and OUT_DIR/face_atlas.json (name -> [col,row]).
"""
import json, math, sys, os
from PIL import Image, ImageDraw

COLS, ROWS = 8, 4
BLACK = (20, 18, 22, 255)
WHITE = (255, 255, 255, 255)
PINK = (255, 150, 160, 150)
SWEAT = (110, 190, 255, 255)
TONGUE = (220, 80, 90, 255)


def eyes(d, c, kind, s):
    """Draw both eyes. c = cell size, s = stroke width."""
    cx, cy, gap = c / 2, c * 0.43, c * 0.15
    for side in (-1, 1):
        x = cx + side * gap
        if kind == "dot":
            r = c * 0.035
            d.ellipse([x - r, cy - r * 1.3, x + r, cy + r * 1.3], fill=BLACK)
        elif kind == "wide":          # white circle with pupil (shock / fear)
            r = c * 0.075
            d.ellipse([x - r, cy - r, x + r, cy + r], fill=WHITE, outline=BLACK, width=s)
            p = c * 0.025
            d.ellipse([x - p, cy - p, x + p, cy + p], fill=BLACK)
        elif kind == "happy":         # ^ ^
            w = c * 0.06
            d.arc([x - w, cy - w * 0.6, x + w, cy + w * 1.4], 200, 340, fill=BLACK, width=s)
        elif kind == "closed":        # = =  (bored / sleeping / blink)
            w = c * 0.055
            d.line([x - w, cy, x + w, cy], fill=BLACK, width=s)
        elif kind == "half":          # half-lidded (sly, skeptical)
            w = c * 0.06
            d.chord([x - w, cy - w * 0.9, x + w, cy + w * 0.9], 0, 180, fill=BLACK)
            d.line([x - w * 1.1, cy, x + w * 1.1, cy], fill=BLACK, width=s)
        elif kind == "wink":          # left normal dot, right closed arc
            if side < 0:
                r = c * 0.035
                d.ellipse([x - r, cy - r * 1.3, x + r, cy + r * 1.3], fill=BLACK)
            else:
                w = c * 0.06
                d.arc([x - w, cy - w * 0.6, x + w, cy + w * 1.4], 200, 340, fill=BLACK, width=s)
        elif kind == "target":        # target-fixation rings
            for k, col in ((0.09, (220, 40, 40, 255)), (0.06, WHITE), (0.035, (220, 40, 40, 255))):
                r = c * k
                d.ellipse([x - r, cy - r, x + r, cy + r], fill=col, outline=BLACK, width=max(2, s // 2))


def brows(d, c, kind, s):
    cx, cy, gap, w = c / 2, c * 0.33, c * 0.15, c * 0.06
    for side in (-1, 1):
        x = cx + side * gap
        if kind == "none":
            return
        if kind == "flat":
            d.line([x - w, cy, x + w, cy], fill=BLACK, width=s)
        elif kind == "angry":   # V
            inner, outer = x - side * w, x + side * w
            d.line([inner, cy + c * 0.03, outer, cy - c * 0.02], fill=BLACK, width=int(s * 1.3))
        elif kind == "worried":  # /\
            inner, outer = x - side * w, x + side * w
            d.line([inner, cy - c * 0.03, outer, cy + c * 0.015], fill=BLACK, width=s)
        elif kind == "raised":
            d.arc([x - w, cy - c * 0.05, x + w, cy + c * 0.03], 200, 340, fill=BLACK, width=s)
        elif kind == "one_up":
            if side > 0:
                d.arc([x - w, cy - c * 0.06, x + w, cy + c * 0.02], 200, 340, fill=BLACK, width=s)
            else:
                d.line([x - w, cy + c * 0.01, x + w, cy + c * 0.01], fill=BLACK, width=s)


def mouth(d, c, kind, s, open_):
    cx, cy, w = c / 2, c * 0.62, c * 0.09
    if open_:
        if kind in ("smirk", "sly", "smug"):
            d.chord([cx - w * 0.6, cy - w * 0.3, cx + w * 1.2, cy + w * 0.9], 0, 180, fill=BLACK)
        elif kind in ("frown", "sad"):
            d.ellipse([cx - w * 0.45, cy - w * 0.1, cx + w * 0.45, cy + w * 0.6], fill=BLACK)
        elif kind == "teeth":
            d.rectangle([cx - w, cy - w * 0.35, cx + w, cy + w * 0.55], fill=WHITE, outline=BLACK, width=s)
            d.line([cx - w, cy + w * 0.1, cx + w, cy + w * 0.1], fill=BLACK, width=max(2, s // 2))
        elif kind == "o":
            d.ellipse([cx - w * 0.4, cy - w * 0.25, cx + w * 0.4, cy + w * 0.65], fill=BLACK)
        else:  # big open D with tongue (talk / laugh / shout)
            d.chord([cx - w * 1.1, cy - w * 0.6, cx + w * 1.1, cy + w * 1.2], 0, 180, fill=BLACK)
            d.chord([cx - w * 0.6, cy + w * 0.35, cx + w * 0.6, cy + w * 1.15], 180, 360, fill=TONGUE)
        return
    if kind in ("smile", "big"):
        d.arc([cx - w, cy - w * 0.8, cx + w, cy + w * 0.8], 20, 160, fill=BLACK, width=s)
    elif kind in ("smirk", "sly", "smug"):
        d.arc([cx - w * 0.5, cy - w * 0.9, cx + w * 1.1, cy + w * 0.5], 20, 120, fill=BLACK, width=s)
    elif kind in ("frown", "sad"):
        d.arc([cx - w * 0.8, cy + w * 0.1, cx + w * 0.8, cy + w * 1.2], 200, 340, fill=BLACK, width=s)
    elif kind == "teeth":
        d.rectangle([cx - w, cy - w * 0.3, cx + w, cy + w * 0.3], fill=WHITE, outline=BLACK, width=s)
        d.line([cx - w, cy, cx + w, cy], fill=BLACK, width=max(2, s // 2))
        for k in (-0.5, 0, 0.5):
            d.line([cx + w * k, cy - w * 0.3, cx + w * k, cy + w * 0.3], fill=BLACK, width=max(2, s // 2))
    elif kind == "o":
        d.ellipse([cx - w * 0.3, cy - w * 0.2, cx + w * 0.3, cy + w * 0.4], fill=BLACK)
    elif kind == "wavy":
        pts = [(cx - w + i * (2 * w / 12), cy + math.sin(i * 1.3) * w * 0.15) for i in range(13)]
        d.line(pts, fill=BLACK, width=s, joint="curve")
    else:  # flat line
        d.line([cx - w * 0.7, cy, cx + w * 0.7, cy], fill=BLACK, width=s)


# name: (eyes, brows, mouth, extras)
EXPRESSIONS = {
    "neutral":    ("dot", "flat", "line", []),
    "smirk":      ("half", "one_up", "smirk", []),
    "happy":      ("happy", "raised", "smile", ["blush"]),
    "laugh":      ("happy", "raised", "big", ["blush"]),
    "shock":      ("wide", "raised", "o", []),
    "scared":     ("wide", "worried", "wavy", ["sweat"]),
    "angry":      ("dot", "angry", "teeth", []),
    "bored":      ("closed", "flat", "line", []),
    "skeptical":  ("half", "one_up", "line", []),
    "sad":        ("dot", "worried", "frown", []),
    "wink":       ("wink", "raised", "smirk", []),
    "nervous":    ("dot", "worried", "smile", ["sweat"]),
    "determined": ("dot", "angry", "line", []),
    "fixated":    ("target", "none", "line", []),
    "sleep":      ("closed", "none", "o", []),
    "smug":       ("half", "raised", "smug", ["blush"]),
}


def draw_face(c, spec, talk):
    img = Image.new("RGBA", (c, c), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = max(3, int(c * 0.026))
    e, b, m, extras = spec
    if "blush" in extras:
        for side in (-1, 1):
            x, y, r = c / 2 + side * c * 0.24, c * 0.55, c * 0.05
            d.ellipse([x - r * 1.3, y - r * 0.7, x + r * 1.3, y + r * 0.7], fill=PINK)
    eyes(d, c, e, s)
    brows(d, c, b, s)
    mouth(d, c, "big" if (talk and m in ("line", "smile", "wavy")) else m, s, talk)
    if "sweat" in extras:
        x, y = c * 0.74, c * 0.28
        d.polygon([(x, y - c * 0.05), (x - c * 0.03, y + c * 0.01), (x + c * 0.03, y + c * 0.01)], fill=SWEAT)
        d.ellipse([x - c * 0.03, y - c * 0.01, x + c * 0.03, y + c * 0.05], fill=SWEAT)
    return img


def build(out_dir, cell=512):
    os.makedirs(out_dir, exist_ok=True)
    atlas = Image.new("RGBA", (COLS * cell, ROWS * cell), (0, 0, 0, 0))
    index, i = {}, 0
    for name, spec in EXPRESSIONS.items():
        for talk in (False, True):
            col, row = i % COLS, i // COLS
            atlas.paste(draw_face(cell, spec, talk), (col * cell, row * cell))
            # row counted from the bottom for UV math in Blender
            index[name + ("_talk" if talk else "")] = [col, ROWS - 1 - row]
            i += 1
    assert i <= COLS * ROWS, "atlas overflow"
    atlas.save(os.path.join(out_dir, "face_atlas.png"))
    json.dump({"cols": COLS, "rows": ROWS, "cells": index}, open(os.path.join(out_dir, "face_atlas.json"), "w"), indent=1)
    return index


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "."
    cell = int(sys.argv[sys.argv.index("--cell") + 1]) if "--cell" in sys.argv else 512
    print(len(build(out, cell)), "faces ->", out)
