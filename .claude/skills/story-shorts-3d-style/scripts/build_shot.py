#!/usr/bin/env python3
"""Build (and optionally render) one shot of a story-shorts animation in Blender.

Runs either as a plain Python module (`pip install bpy`):
    python3 build_shot.py project.json --shot s01 --out OUT [--quality preview|final]
                          [--stills 0,1.5,2.6] [--blend-only] [--engine CYCLES|BLENDER_EEVEE]
or inside Blender:
    blender -b -P build_shot.py -- project.json --shot s01 --out OUT --quality final

project.json format: see references/pipeline.md ("Project JSON").
Outputs in OUT/<shot_id>/: shot.blend, frames/####.png, shot.mp4 (when rendered).
"""
import bpy, json, math, os, sys, subprocess
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

# ----------------------------------------------------------------- helpers
def hex2rgb(h, a=1.0):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (*lin, a)


def set_interp(kind):
    bpy.context.preferences.edit.keyframe_new_interpolation_type = kind


def link(nt, a, b):
    nt.links.new(a, b)


def mat_basic(name, color, rough=0.55, metal=0.0, emission=0.0):
    m = bpy.data.materials.new(name)
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = hex2rgb(color) if isinstance(color, str) else color
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if emission:
        p.inputs["Emission Color"].default_value = hex2rgb(color) if isinstance(color, str) else color
        p.inputs["Emission Strength"].default_value = emission
    return m


_OUTLINE = None
def outline_mat():
    """Inverted-hull outline: black on far side of the shell, transparent on near side."""
    global _OUTLINE
    if _OUTLINE:
        return _OUTLINE
    m = bpy.data.materials.new("Outline")
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.008, 0.007, 0.009, 1)
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    lp = nt.nodes.new("ShaderNodeLightPath")
    inv = nt.nodes.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0
    link(nt, geo.outputs["Backfacing"], inv.inputs[1])
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    link(nt, lp.outputs["Is Camera Ray"], mul.inputs[0]); link(nt, inv.outputs[0], mul.inputs[1])
    mix = nt.nodes.new("ShaderNodeMixShader")   # black only for camera rays hitting the far side of the hull
    link(nt, mul.outputs[0], mix.inputs["Fac"])
    link(nt, tr.outputs[0], mix.inputs[1]); link(nt, em.outputs[0], mix.inputs[2])
    link(nt, mix.outputs[0], out.inputs["Surface"])
    m.use_backface_culling = True
    _OUTLINE = m
    return m


def add_outline(obj, width=0.022):
    obj.data.materials.append(outline_mat())
    mod = obj.modifiers.new("ink", "SOLIDIFY")
    mod.thickness = width
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = len(obj.data.materials) - 1


def sphere(name, r, loc, scale=(1, 1, 1), mat=None, parent=None, seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2)
    o = bpy.context.object; o.name = name; o.scale = scale
    bpy.ops.object.shade_smooth()
    if mat: o.data.materials.append(mat)
    if parent: o.parent = parent
    return o


def cylinder(name, r, depth, loc, mat=None, parent=None, rot=(0, 0, 0), verts=48):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=verts)
    o = bpy.context.object; o.name = name
    bpy.ops.object.shade_smooth()
    if mat: o.data.materials.append(mat)
    if parent: o.parent = parent
    return o


def tube(name, pts, radius, mat, parent):
    """Bezier 'rubber hose' limb. Points are local to parent; handles AUTO -> smooth bend."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"; cu.bevel_depth = radius; cu.bevel_resolution = 4; cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o)
    cu.materials.append(mat); o.parent = parent
    return o


# ----------------------------------------------------------------- characters
HEAD_R, HEAD_Z = 0.42, 1.62
SHOULDER = {1: Vector((0.30, 0, 1.08)), -1: Vector((-0.30, 0, 1.08))}
HIP = {1: Vector((0.12, 0, 0.56)), -1: Vector((-0.12, 0, 0.56))}

# pose -> {side: (elbow/mid point, hand point)} in character-local space (character faces -Y)
POSES = {
    "idle":         {1: ((0.40, 0, 0.82), (0.40, -0.02, 0.58)), -1: ((-0.40, 0, 0.82), (-0.40, -0.02, 0.58))},
    "hands_hips":   {1: ((0.58, 0.02, 0.92), (0.36, -0.05, 0.80)), -1: ((-0.58, 0.02, 0.92), (-0.36, -0.05, 0.80))},
    "point_up":     {1: ((0.50, -0.10, 1.32), (0.58, -0.15, 1.72)), -1: ((-0.40, 0, 0.82), (-0.40, -0.02, 0.58))},
    "point_fwd":    {1: ((0.42, -0.30, 1.05), (0.40, -0.70, 1.12)), -1: ((-0.40, 0, 0.82), (-0.40, -0.02, 0.58))},
    "arms_up":      {1: ((0.52, 0, 1.38), (0.62, -0.05, 1.82)), -1: ((-0.52, 0, 1.38), (-0.62, -0.05, 1.82))},
    "shrug":        {1: ((0.55, -0.05, 0.92), (0.62, -0.18, 1.12)), -1: ((-0.55, -0.05, 0.92), (-0.62, -0.18, 1.12))},
    "hold":         {1: ((0.40, -0.20, 0.85), (0.22, -0.42, 0.95)), -1: ((-0.40, -0.20, 0.85), (-0.22, -0.42, 0.95))},
    "cross_arms":   {1: ((0.36, -0.22, 0.90), (-0.12, -0.36, 0.98)), -1: ((-0.36, -0.22, 0.86), (0.12, -0.34, 0.92))},
    "head_scratch": {1: ((0.55, 0, 1.40), (0.30, 0.05, 1.95)), -1: ((-0.40, 0, 0.82), (-0.40, -0.02, 0.58))},
    "wave":         {1: ((0.55, -0.05, 1.30), (0.60, -0.10, 1.70)), -1: ((-0.40, 0, 0.82), (-0.40, -0.02, 0.58))},
}

HATS = ("none", "cap", "tophat", "bowler", "beanie", "helmet", "chef", "cowboy", "bun")


def build_hat(kind, color, head, brim_color=None):
    if kind == "none":
        return []
    m = mat_basic("hat_" + kind, color, rough=0.45)
    z, r = HEAD_R, HEAD_R
    objs = []
    if kind == "cap":
        objs.append(sphere("cap_crown", r * 1.04, (0, r * 0.04, z * 0.70), (1, 1, 0.58), m, head))
        o = cylinder("cap_brim", r * 0.62, 0.03, (0, -r * 0.82, z * 0.66), m, head); o.scale = (1, 0.8, 1); o.rotation_euler = (math.radians(-12), 0, 0); objs.append(o)
    elif kind == "tophat":
        objs.append(cylinder("top_crown", r * 0.66, r * 1.25, (0, 0, z + r * 0.55), m, head))
        objs.append(cylinder("top_brim", r * 1.08, 0.04, (0, 0, z * 0.82), m, head))
        objs.append(cylinder("top_band", r * 0.67, r * 0.18, (0, 0, z * 1.0), mat_basic("band", brim_color or "#B3202A"), head))
    elif kind == "bowler":
        objs.append(sphere("bowl_crown", r * 0.82, (0, 0, z * 0.72), (1, 1, 0.85), m, head))
        objs.append(cylinder("bowl_brim", r * 1.05, 0.04, (0, 0, z * 0.68), m, head))
    elif kind == "beanie":
        objs.append(sphere("beanie", r * 1.06, (0, r * 0.05, z * 0.62), (1, 1, 0.62), m, head))
    elif kind == "helmet":
        mm = mat_basic("helmet", color, rough=0.25, metal=0.8)
        objs.append(sphere("helmet", r * 1.07, (0, r * 0.04, z * 0.62), (1, 1, 0.62), mm, head))
        objs.append(cylinder("helm_rim", r * 1.0, 0.05, (0, 0, z * 0.55), mm, head))
    elif kind == "chef":
        objs.append(cylinder("chef_band", r * 0.80, r * 0.4, (0, 0, z * 0.85), m, head))
        objs.append(sphere("chef_puff", r * 0.95, (0, 0, z * 1.55), (1, 1, 0.8), m, head))
    elif kind == "cowboy":
        objs.append(sphere("cb_crown", r * 0.75, (0, 0, z * 0.8), (1, 0.9, 0.75), m, head))
        o = cylinder("cb_brim", r * 1.45, 0.035, (0, 0, z * 0.68), m, head); objs.append(o)
    elif kind == "bun":   # hair bun / topknot, colour = hair colour
        objs.append(sphere("hair_cap", r * 1.03, (0, r * 0.2, z * 0.55), (1, 0.9, 0.55), m, head))
        objs.append(sphere("bun", r * 0.32, (0, r * 0.1, z * 1.08), (1, 1, 1), m, head))
    for o in objs:
        add_outline(o, 0.018)
    return objs


def face_material(name, atlas_img, atlas_meta, skin="#FFFFFF"):
    """White head with the face atlas projected on the -Y hemisphere. Returns (mat, col_node, row_node)."""
    m = bpy.data.materials.new(name)
    nt = m.node_tree; N = nt.nodes
    p = N["Principled BSDF"]; p.inputs["Roughness"].default_value = 0.45
    p.inputs["Specular IOR Level"].default_value = 0.35
    tc = N.new("ShaderNodeTexCoord"); sep = N.new("ShaderNodeSeparateXYZ")
    link(nt, tc.outputs["Object"], sep.inputs[0])
    cols, rows = atlas_meta["cols"], atlas_meta["rows"]
    k = 1.0 / (2 * HEAD_R)

    def math(op, a, b=None):
        n = N.new("ShaderNodeMath"); n.operation = op
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: link(nt, v, n.inputs[i])
        return n.outputs[0]

    u = math("MULTIPLY_ADD", sep.outputs["X"], k); u.node.inputs[2].default_value = 0.5
    v = math("MULTIPLY_ADD", sep.outputs["Z"], k); v.node.inputs[2].default_value = 0.5
    col = N.new("ShaderNodeValue"); col.label = "face_col"
    row = N.new("ShaderNodeValue"); row.label = "face_row"
    U = math("DIVIDE", math("ADD", u, col.outputs[0]), cols)
    V = math("DIVIDE", math("ADD", v, row.outputs[0]), rows)
    cmb = N.new("ShaderNodeCombineXYZ"); link(nt, U, cmb.inputs[0]); link(nt, V, cmb.inputs[1])
    tex = N.new("ShaderNodeTexImage"); tex.image = atlas_img; tex.extension = "CLIP"; tex.interpolation = "Cubic"
    link(nt, cmb.outputs[0], tex.inputs[0])
    front = math("LESS_THAN", sep.outputs["Y"], 0.0)
    fac = math("MULTIPLY", front, tex.outputs["Alpha"])
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"
    link(nt, fac, mix.inputs["Factor"])
    mix.inputs["A"].default_value = hex2rgb(skin)
    link(nt, tex.outputs["Color"], mix.inputs["B"])
    link(nt, mix.outputs["Result"], p.inputs["Base Color"])
    return m, col, row


class Character:
    def __init__(self, cid, spec, atlas_img, atlas_meta):
        self.id, self.spec, self.meta = cid, spec, atlas_meta
        s = spec.get("scale", 1.0)
        self.root = bpy.data.objects.new(cid, None); bpy.context.collection.objects.link(self.root)
        self.root.scale = (s, s, s)
        ink = mat_basic("ink_" + cid, "#0B0A0C", rough=0.8)
        body_m = mat_basic("body_" + cid, spec.get("body_color", "#3E6FD8"), rough=0.6)
        bs = spec.get("body_shape", [0.36, 0.30, 0.40])
        self.body = sphere(cid + "_body", 1.0, (0, 0, 0.90), bs, body_m, self.root)
        add_outline(self.body, 0.02 / max(bs))
        if spec.get("belt_color"):
            b = cylinder(cid + "_belt", bs[0] * 0.98, 0.08, (0, 0, 0.78), mat_basic("belt", spec["belt_color"]), self.root)
            b.scale = (1, bs[1] / bs[0], 1)
        fm, self.col, self.row = face_material("face_" + cid, atlas_img, atlas_meta, spec.get("skin", "#FFFFFF"))
        self.head = sphere(cid + "_head", HEAD_R, (0, 0, HEAD_Z), (1, 1, 1), fm, self.root, seg=64)
        add_outline(self.head, 0.028)
        if spec.get("hair_color") and spec.get("hat", "none") not in ("bun",):
            h = sphere(cid + "_hair", HEAD_R * 1.03, (0, HEAD_R * 0.2, HEAD_R * 0.55),
                       (1, 0.9, 0.55), mat_basic("hair", spec["hair_color"]), self.head)
            add_outline(h, 0.016)
        build_hat(spec.get("hat", "none"), spec.get("hat_color", "#222222"), self.head, spec.get("hat_band"))
        self.arm, self.hand, self.leg, self.foot = {}, {}, {}, {}
        for side in (1, -1):
            mid, hand = POSES["idle"][side]
            self.arm[side] = tube(f"{cid}_arm{side}", [SHOULDER[side], Vector(mid), Vector(hand)], 0.032, ink, self.root)
            self.hand[side] = sphere(f"{cid}_hand{side}", 0.065, hand, (1, 1, 1), ink, self.root, seg=24)
            hip = HIP[side]
            self.leg[side] = tube(f"{cid}_leg{side}", [hip, hip + Vector((0, 0, -0.28)), Vector((hip.x * 1.2, -0.02, 0.03))], 0.034, ink, self.root)
            foot = sphere(f"{cid}_foot{side}", 0.07, (hip.x * 1.2, -0.06, 0.035), (0.8, 1.4, 0.5), ink, self.root, seg=24)
            self.foot[side] = foot

    # --- animation API -------------------------------------------------
    def key_face(self, frame, name):
        if name not in self.meta["cells"]:
            name = name.replace("_talk", "") if name.replace("_talk", "") in self.meta["cells"] else "neutral"
        c, r = self.meta["cells"][name]
        set_interp("CONSTANT")
        self.col.outputs[0].default_value = c; self.col.outputs[0].keyframe_insert("default_value", frame=frame)
        self.row.outputs[0].default_value = r; self.row.outputs[0].keyframe_insert("default_value", frame=frame)
        set_interp("BEZIER")

    def key_pose(self, frame, pose, blend_frames=5):
        P = POSES.get(pose, POSES["idle"])
        for side in (1, -1):
            mid, hand = P[side]
            pts = self.arm[side].data.splines[0].bezier_points
            pts[1].co = mid; pts[2].co = hand
            for bp in (pts[1], pts[2]):
                bp.keyframe_insert("co", frame=frame)
            self.hand[side].location = hand
            self.hand[side].keyframe_insert("location", frame=frame)

    def hold_pose(self, frame, pose):
        self.key_pose(frame, pose)

    def key_root(self, frame, loc=None, facing=None, lean=None):
        if loc is not None:
            self.root.location = loc; self.root.keyframe_insert("location", frame=frame)
        if facing is not None or lean is not None:
            rx = math.radians(lean or 0); rz = math.radians(facing or 0)
            self.root.rotation_euler = (rx, 0, rz); self.root.keyframe_insert("rotation_euler", frame=frame)

    def key_legs(self, frame, phase, amount):
        """phase in radians; amount 0 = standing. Scissor walk like the reference (straight-ish tubes)."""
        for side in (1, -1):
            sw = math.sin(phase + (0 if side > 0 else math.pi)) * amount
            lift = max(0.0, math.cos(phase + (0 if side > 0 else math.pi))) * amount * 0.35
            hip = HIP[side]
            pts = self.leg[side].data.splines[0].bezier_points
            foot = Vector((hip.x * 1.2, -0.02 - sw * 0.9, 0.03 + lift))
            pts[1].co = (hip + foot) / 2 + Vector((0, -0.04 * amount, 0))
            pts[2].co = foot
            for bp in (pts[1], pts[2]): bp.keyframe_insert("co", frame=frame)
            f = self.foot[side]
            f.location = foot + Vector((0, -0.04, 0.005)); f.keyframe_insert("location", frame=frame)


# ----------------------------------------------------------------- props / environment
def prop(spec, idx):
    t = spec["type"]; pos = spec.get("pos", [0, 0, 0]); s = spec.get("scale", 1.0)
    col = spec.get("color", "#9A9A9A"); ink = spec.get("outline", False)
    made = []
    if t == "box":
        bpy.ops.mesh.primitive_cube_add(size=1, location=pos); o = bpy.context.object
        o.scale = spec.get("size", [1, 1, 1]); o.data.materials.append(mat_basic(f"box{idx}", col, spec.get("rough", 0.6), spec.get("metal", 0)))
        bev = o.modifiers.new("bev", "BEVEL"); bev.width = 0.03; bev.segments = 3
        made.append(o)
    elif t == "cylinder":
        o = cylinder(f"cyl{idx}", spec.get("radius", 0.5) * s, spec.get("height", 1) * s, pos, mat_basic(f"cyl{idx}", col, spec.get("rough", 0.6), spec.get("metal", 0)))
        made.append(o)
    elif t == "sphere":
        made.append(sphere(f"sph{idx}", spec.get("radius", 0.5) * s, pos, (1, 1, 1), mat_basic(f"sph{idx}", col, spec.get("rough", 0.5), spec.get("metal", 0), spec.get("emission", 0))))
    elif t == "tree":
        trunk = cylinder(f"trunk{idx}", 0.18 * s, 2.0 * s, (pos[0], pos[1], pos[2] + 1.0 * s), mat_basic("trunk", spec.get("trunk_color", "#6B4A2E")))
        leaf = mat_basic("leaf", spec.get("color", "#4E9A3A"), 0.8)
        for k, (dx, dy, dz, r) in enumerate([(0, 0, 2.4, 1.0), (0.6, 0.2, 2.1, 0.7), (-0.6, -0.1, 2.2, 0.75), (0.1, -0.4, 2.9, 0.7)]):
            made.append(sphere(f"leaf{idx}_{k}", r * s, (pos[0] + dx * s, pos[1] + dy * s, pos[2] + dz * s), (1, 1, 0.85), leaf, seg=20))
        made.append(trunk)
    elif t == "house":
        w, d, h = spec.get("size", [4, 4, 3])
        bpy.ops.mesh.primitive_cube_add(size=1, location=(pos[0], pos[1], pos[2] + h / 2)); o = bpy.context.object
        o.scale = (w, d, h); o.data.materials.append(mat_basic(f"wall{idx}", col)); made.append(o)
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=max(w, d) * 0.75, depth=h * 0.6, location=(pos[0], pos[1], pos[2] + h + h * 0.3), rotation=(0, 0, math.pi / 4))
        r = bpy.context.object; r.scale = (w / max(w, d), d / max(w, d), 1); r.data.materials.append(mat_basic(f"roof{idx}", spec.get("roof_color", "#A8452F"))); made.append(r)
    elif t in ("sign", "text"):
        txt = spec.get("text", "SIGN")
        bpy.ops.object.text_add(location=(pos[0], pos[1] - 0.06, pos[2]), rotation=(math.pi / 2, 0, math.radians(spec.get("rot", 0))))
        o = bpy.context.object; o.data.body = txt; o.data.align_x = "CENTER"; o.data.align_y = "CENTER"
        o.data.size = spec.get("text_size", 0.5) * s; o.data.extrude = 0.01
        o.data.materials.append(mat_basic(f"txt{idx}", spec.get("text_color", "#FFFFFF"), emission=spec.get("glow", 0)))
        made.append(o)
        if t == "sign":
            lines = txt.count("\n") + 1; L = max(len(x) for x in txt.split("\n"))
            bpy.ops.mesh.primitive_cube_add(size=1, location=(pos[0], pos[1], pos[2]), rotation=(0, 0, math.radians(spec.get("rot", 0))))
            b = bpy.context.object; b.scale = (L * spec.get("text_size", 0.5) * s * 0.62 + 0.4, 0.08, lines * spec.get("text_size", 0.5) * s * 1.3 + 0.3)
            b.data.materials.append(mat_basic(f"board{idx}", col)); made.append(b)
            if spec.get("post", True):
                made.append(cylinder(f"post{idx}", 0.05, pos[2], (pos[0], pos[1] + 0.05, pos[2] / 2), mat_basic("post", "#555555")))
    elif t == "glb":
        bpy.ops.import_scene.gltf(filepath=spec["path"])
        for o in bpy.context.selected_objects:
            if o.parent is None:
                o.location = pos; o.scale = (s, s, s); o.rotation_euler[2] = math.radians(spec.get("rot", 0))
        made += list(bpy.context.selected_objects)
    else:
        print("WARN unknown prop", t)
    if spec.get("rot") and t not in ("sign", "text", "glb"):
        for o in made: o.rotation_euler[2] += math.radians(spec["rot"])
    if ink:
        for o in made:
            if o.type == "MESH": add_outline(o, 0.03)
    return made


LIGHTING = {
    #          sun color   sun W  elev az   sky zenith  sky horizon  world W
    "day":     ("#FFF1DC", 4.5, 50, 35, "#2F6FE0", "#A9D2FA", 1.1),
    "sunset":  ("#FF9A55", 3.5, 8, 200, "#5B4A9E", "#FFB07A", 0.9),
    "golden":  ("#FFC27A", 3.8, 18, 60, "#5D8FE0", "#FFE0B0", 0.9),
    "night":   ("#9DB4FF", 0.6, 40, 140, "#0B1030", "#253C78", 0.35),
    "storm":   ("#BFD0E6", 0.8, 60, 0, "#2E3E5A", "#6A7E99", 0.7),
    "interior_warm": ("#FFC98A", 2.0, 60, 30, "#2A1E18", "#5A3E2A", 0.3),
    "space":   ("#FFFFFF", 5.0, 20, 70, "#020210", "#06061A", 0.05),
}


def setup_world_and_light(preset, shot):
    sc = bpy.context.scene
    sun_c, sun_w, elev, az, zen, hor, ww = LIGHTING.get(preset, LIGHTING["day"])
    zen = shot.get("sky_zenith", zen); hor = shot.get("sky_horizon", hor)
    w = bpy.data.worlds.new("World"); sc.world = w
    nt = w.node_tree; N = nt.nodes; N.clear()
    out = N.new("ShaderNodeOutputWorld"); bg = N.new("ShaderNodeBackground")
    tc = N.new("ShaderNodeTexCoord"); sep = N.new("ShaderNodeSeparateXYZ")
    mr = N.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.0; mr.inputs["From Max"].default_value = 0.6
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"
    mix.inputs["A"].default_value = hex2rgb(hor); mix.inputs["B"].default_value = hex2rgb(zen)
    link(nt, tc.outputs["Generated"], sep.inputs[0]); link(nt, sep.outputs["Z"], mr.inputs["Value"])
    link(nt, mr.outputs["Result"], mix.inputs["Factor"]); link(nt, mix.outputs["Result"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = ww; link(nt, bg.outputs[0], out.inputs[0])
    sd = bpy.data.lights.new("Key", "SUN"); sd.energy = sun_w; sd.color = hex2rgb(sun_c)[:3]; sd.angle = math.radians(3)
    so = bpy.data.objects.new("Key", sd); sc.collection.objects.link(so)
    so.rotation_euler = (math.radians(90 - elev), 0, math.radians(az))
    for L in shot.get("lights", []):   # practical lights: lamps, fires, screens
        ld = bpy.data.lights.new("P", L.get("kind", "POINT")); ld.energy = L.get("power", 200)
        ld.color = hex2rgb(L.get("color", "#FFB060"))[:3]
        if hasattr(ld, "shadow_soft_size"): ld.shadow_soft_size = L.get("size", 0.3)
        lo = bpy.data.objects.new("P", ld); sc.collection.objects.link(lo); lo.location = L["pos"]


def ground(shot):
    g = shot.get("ground", "#5E9E45")
    if not g:
        return
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0))
    o = bpy.context.object; o.data.materials.append(mat_basic("ground", g, 0.9))


# ----------------------------------------------------------------- camera
def resolve_target(t, chars):
    if isinstance(t, str):
        c = chars[t]; return Vector(c.root.location) + Vector((0, 0, HEAD_Z * c.root.scale[2] * 0.85))
    return Vector(t)


def camera(shot, chars, f0, f1, fps):
    sc = bpy.context.scene
    cd = bpy.data.cameras.new("Cam"); cam = bpy.data.objects.new("Cam", cd); sc.collection.objects.link(cam); sc.camera = cam
    spec = shot.get("camera", {"type": "push_in", "target": [0, 0, 1.4]})
    cd.lens = spec.get("lens", 32); cd.sensor_fit = "VERTICAL"; cd.clip_end = 1000
    tgt = bpy.data.objects.new("CamTarget", None); sc.collection.objects.link(tgt)
    con = cam.constraints.new("TRACK_TO"); con.target = tgt; con.track_axis = "TRACK_NEGATIVE_Z"; con.up_axis = "UP_Y"
    if "keys" in spec:   # explicit: [[t, [cam xyz], [target xyz or char id]], ...]
        for t, loc, tg in spec["keys"]:
            fr = f0 + round(t * fps)
            cam.location = loc; cam.keyframe_insert("location", frame=fr)
            tgt.location = resolve_target(tg, chars); tgt.keyframe_insert("location", frame=fr)
        return cam
    typ = spec.get("type", "push_in")
    T = resolve_target(spec.get("target", [0, 0, 1.4]), chars)
    d0, d1 = spec.get("dist", {"push_in": [6, 4.6], "pull_back": [4, 7], "orbit": [5.5, 5.5], "crane_up": [6, 8], "static": [5.5, 5.4], "track": [5, 5]}.get(typ, [6, 5]))
    h0, h1 = spec.get("height", {"crane_up": [0.4, 3.5], "static": [0.1, 0.1]}.get(typ, [0.15, 0.25]))
    a0, a1 = spec.get("angle", {"orbit": [-20, 25]}.get(typ, [0, 0]))
    T1 = resolve_target(spec["target_end"], chars) if "target_end" in spec else T
    if typ == "track":
        tr = Vector(spec.get("track", [3, 0, 0]))
        T1 = T + tr
    def pos(T_, d, h, a):
        a = math.radians(a)
        return T_ + Vector((math.sin(a) * d, -math.cos(a) * d, h * d))
    for fr, d, h, a, TT in ((f0, d0, h0, a0, T), (f1, d1, h1, a1, T1)):
        cam.location = pos(TT, d, h, a); cam.keyframe_insert("location", frame=fr)
        tgt.location = TT; tgt.keyframe_insert("location", frame=fr)
    if spec.get("shake"):
        set_interp("LINEAR")
        import random; random.seed(1)
        base = [Vector(cam.location)]
        for fr in range(f0, f1, 3):
            sc.frame_set(fr)
            cam.delta_location = (random.uniform(-1, 1) * spec["shake"], 0, random.uniform(-1, 1) * spec["shake"])
            cam.keyframe_insert("delta_location", frame=fr)
        set_interp("BEZIER")
    return cam


# ----------------------------------------------------------------- shot assembly
def animate_cast(chars, shot, f0, fps, nframes):
    T = lambda t: f0 + round(t * fps)
    for c in shot.get("cast", []):
        ch = chars[c["id"]]
        moves = c.get("move", [[0, c.get("pos", [0, 0, 0])]])
        facing = c.get("facing", 0)
        face_keys = c.get("facing_keys", [[0, facing]])
        for t, loc in moves: ch.key_root(T(t), loc=loc)
        for t, fa in face_keys: ch.key_root(T(t), facing=fa, lean=0)
        for t, ln in c.get("lean", []): ch.key_root(T(t), facing=None, lean=ln)
        # expressions + lip-sync (alternate closed/open every 3-4 frames inside talk windows)
        expr = sorted(c.get("expr", [[0, "neutral"]]))
        def expr_at(fr):
            cur = expr[0][1]
            for t, n in expr:
                if T(t) <= fr: cur = n
            return cur
        talk = [(T(a), T(b)) for a, b in c.get("talk", [])]
        keyset = {T(t) for t, _ in expr}
        for a, b in talk:
            keyset |= set(range(a, b + 1, 3)) | {b + 1}
        for fr in sorted(keyset):
            name = expr_at(fr)
            if any(a <= fr <= b for a, b in talk) and ((fr - f0) // 3) % 2 == 0:
                name += "_talk"
            ch.key_face(fr, name)
        # poses
        for t, p in c.get("pose", [[0, "idle"]]):
            fr = T(t)
            if fr > f0: ch.key_pose(max(f0, fr - 5), ch_prev_pose(c, t))  # hold previous until 5 frames before
            ch.key_pose(fr, p)
        # walk cycle whenever root is moving
        step = c.get("step_frames", 9)
        mv = [(T(t), Vector(l)) for t, l in moves]
        for fr in range(f0, f0 + nframes + 1, 3):
            moving = any(a <= fr < b and (lb - la).length > 0.05 for (a, la), (b, lb) in zip(mv, mv[1:]))
            phase = (fr - f0) / step * math.pi
            ch.key_legs(fr, phase, 0.22 if moving else 0.0)
            if moving:
                ch.body.location.z = 0.90 + abs(math.sin(phase)) * 0.03; ch.body.keyframe_insert("location", frame=fr)
        # idle breathing bob on body
        if not c.get("still"):
            for fr in range(f0, f0 + nframes + 1, 24):
                ch.body.scale = [v * (1 + 0.015 * ((fr // 24) % 2)) for v in c.get("body_shape", chars[c["id"]].spec.get("body_shape", [0.36, 0.30, 0.40]))]
                ch.body.keyframe_insert("scale", frame=fr)


def ch_prev_pose(c, t):
    prev = "idle"
    for tt, p in sorted(c.get("pose", [[0, "idle"]])):
        if tt < t: prev = p
    return prev


def render_settings(quality, engine, fps, frames, outdir):
    sc = bpy.context.scene
    sc.render.fps = fps
    full = (1080, 1920)
    sc.render.resolution_x, sc.render.resolution_y = full
    sc.render.resolution_percentage = {"draft": 34, "preview": 50}.get(quality, 100)
    sc.frame_start, sc.frame_end = 1, frames
    sc.render.engine = engine
    # 'Standard' keeps the saturated cartoon palette of the reference (AgX/Filmic wash it out)
    sc.view_settings.view_transform = "Standard"; sc.view_settings.exposure = 0.15
    if engine == "CYCLES":
        sc.cycles.device = "GPU" if quality == "final" else "CPU"
        sc.cycles.samples = {"draft": 6, "preview": 12}.get(quality, 64)
        sc.cycles.use_denoising = True
        sc.cycles.max_bounces = 8 if quality == "final" else 4
        sc.cycles.transparent_max_bounces = 16
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = os.path.join(outdir, "frames", "")


def build(project, shot_id, outdir, quality, engine, stills, blend_only, render_tail=True):
    import faces
    bpy.ops.wm.read_factory_settings(use_empty=True)
    fps = project.get("fps", 30)
    shots = project["shots"]; idx = [s["id"] for s in shots].index(shot_id); shot = shots[idx]
    tail = project.get("dissolve_frames", 9) if (render_tail and idx < len(shots) - 1) else 0
    nframes = round(shot["duration"] * fps) + tail
    os.makedirs(outdir, exist_ok=True)
    adir = project.get("assets_dir", os.path.join(os.path.dirname(outdir), "_assets"))
    if not os.path.exists(os.path.join(adir, "face_atlas.png")):
        faces.build(adir, 512)
    atlas = bpy.data.images.load(os.path.join(adir, "face_atlas.png"))
    meta = json.load(open(os.path.join(adir, "face_atlas.json")))
    setup_world_and_light(shot.get("lighting", "day"), shot)
    ground(shot)
    for i, p in enumerate(shot.get("props", [])): prop(p, i)
    chars = {}
    for c in shot.get("cast", []):
        spec = dict(project["characters"][c["id"]]); spec.update(c.get("override", {}))
        chars[c["id"]] = Character(c["id"], spec, atlas, meta)
        chars[c["id"]].root.location = c.get("pos", c.get("move", [[0, [0, 0, 0]]])[0][1])
    animate_cast(chars, shot, 1, fps, nframes)
    bpy.context.scene.frame_set(1)
    camera(shot, chars, 1, nframes, fps)
    render_settings(quality, engine, fps, nframes, outdir)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(outdir, "shot.blend"))
    if blend_only:
        return
    sc = bpy.context.scene
    if stills:
        for t in stills:
            fr = min(nframes, 1 + round(float(t) * fps))
            sc.frame_set(fr); sc.render.filepath = os.path.join(outdir, f"still_{fr:04d}.png")
            bpy.ops.render.render(write_still=True)
        return
    bpy.ops.render.render(animation=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", str(fps), "-i", os.path.join(outdir, "frames", "%04d.png"),
                    "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16",
                    os.path.join(outdir, "shot.mp4")], check=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("project"); ap.add_argument("--shot", required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--quality", default="preview", choices=["draft", "preview", "final"])
    ap.add_argument("--engine", default=None); ap.add_argument("--stills", default="")
    ap.add_argument("--blend-only", action="store_true")
    a = ap.parse_args(argv)
    project = json.load(open(a.project))
    eng = a.engine or ("BLENDER_EEVEE" if a.quality == "final" else "CYCLES")
    stills = [s for s in a.stills.split(",") if s.strip()]
    build(project, a.shot, os.path.join(a.out, a.shot), a.quality, eng, stills, a.blend_only)


if __name__ == "__main__":
    main()
