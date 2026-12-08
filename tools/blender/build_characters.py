#!/usr/bin/env python3
"""
《送终 · The Last Trade》 — Phase 1 CC0 Elderly East-Asian Character Builder (v2)
Generates three distinct, gaunt, clean-shaven northern Chinese elderly tradesmen
from official MakeHuman hm08 / MPFB2 CC0 1.0 assets:
  - zhou: 理发匠老周 (~72) — supine on floor, arms raised releasing whetstone
  - li:   磨刀匠老李 (~76) — hunched on low stool, low coal-stove uplight, coughing blood
  - chen: 卖煤老陈 (~68) — leaning back against crate, slit throat, right hand wiping razor on thigh

Run via:
  /tmp/tools_3d/blender/blender --background --python tools/blender/build_characters.py
"""

import json
import math
import os
import bpy
import bmesh
import addon_utils
from mathutils import Vector, Matrix, Euler

addon_utils.enable("bl_ext.user_default.mpfb", default_set=True)

from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.assetservice import AssetService
from bl_ext.user_default.mpfb.services.locationservice import LocationService
from bl_ext.user_default.mpfb.entities.objectproperties import HumanObjectProperties

REPO_ROOT = "/home/antigravity/calvintanghexin-eng/schuld"
OUT_RAW_DIR = "/tmp/tools_3d/raw_chars"
OUT_RENDER_DIR = "/tmp/tools_3d/char_renders"
OUT_GLB_DIR = os.path.join(REPO_ROOT, "baihui_game", "assets3d")
os.makedirs(OUT_RAW_DIR, exist_ok=True)
os.makedirs(OUT_RENDER_DIR, exist_ok=True)
os.makedirs(OUT_GLB_DIR, exist_ok=True)

TARGETS_ROOT = LocationService.get_mpfb_data("targets")
MPFB_USER_DATA = os.path.expanduser(
    "~/.config/blender/4.2/extensions/.user/user_default/mpfb/data"
)

# Material definitions: (base_rgb, roughness, pass_index)
# Clear grayscale value hierarchy tuned specifically for 1-bit Obra Dinn woodcut dithering!
MAT_PALETTE = {
    "mat_skin":  ((0.64, 0.61, 0.58), 0.80, 1),
    "mat_eyes":  ((0.08, 0.08, 0.09), 0.25, 2),
    "mat_teeth": ((0.70, 0.69, 0.65), 0.50, 2),
    "mat_hair":  ((0.14, 0.14, 0.15), 0.92, 3),
    "mat_brows": ((0.11, 0.11, 0.12), 0.92, 3),
    "mat_coat":  ((0.12, 0.12, 0.13), 0.94, 4),
    "mat_shirt": ((0.44, 0.44, 0.43), 0.88, 5),
    "mat_pants": ((0.22, 0.22, 0.24), 0.92, 6),
    "mat_shoes": ((0.08, 0.08, 0.09), 0.86, 7),
    "mat_wound": ((0.18, 0.015, 0.015), 0.35, 8),
    "mat_stain": ((0.24, 0.020, 0.020), 0.48, 9),
    "mat_prop":  ((0.42, 0.42, 0.40), 0.86, 10),
}


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color_override=None, roughness_override=None, use_skin_tex=False):
    rgb, rough, pass_idx = MAT_PALETTE[name]
    if color_override is not None:
        rgb = color_override
    if roughness_override is not None:
        rough = roughness_override
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    m.pass_index = pass_idx
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = rough
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.18 if name != "mat_wound" else 0.55

    if use_skin_tex:
        tex_path = os.path.join(
            MPFB_USER_DATA, "skins", "old_asian_male", "old_lightskinned_male_diffuse2.png"
        )
        if os.path.exists(tex_path):
            img = bpy.data.images.load(tex_path, check_existing=True)
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = img
            bw = nt.nodes.new("ShaderNodeRGBToBW")
            # Emphasize elderly wrinkles, eyebrows, eye creases & lip borders for 1-bit readability
            ramp = nt.nodes.new("ShaderNodeMapRange")
            ramp.inputs["From Min"].default_value = 0.16
            ramp.inputs["From Max"].default_value = 0.78
            ramp.inputs["To Min"].default_value = 0.14
            ramp.inputs["To Max"].default_value = 0.74
            ramp.clamp = True
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.inputs["Factor"].default_value = 0.68
            mix.inputs[6].default_value = (*rgb, 1.0)
            nt.links.new(tex.outputs["Color"], bw.inputs["Color"])
            nt.links.new(bw.outputs["Val"], ramp.inputs["Value"])
            nt.links.new(ramp.outputs["Result"], mix.inputs[7])
            nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
        else:
            bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    else:
        bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m


def apply_target(obj, rel_path, weight):
    full = os.path.join(TARGETS_ROOT, rel_path)
    if not os.path.exists(full):
        print(f"  [WARN] target missing: {rel_path}")
        return
    TargetService.load_target(obj, full, weight=weight)


def assign_single_mat(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.material_index = 0


def set_smooth(obj):
    mesh = obj.data
    n = len(mesh.polygons)
    if n:
        mesh.polygons.foreach_set("use_smooth", [True] * n)
    mesh.update()


def sculpt_garment_padding(obj, thickness_m=0.008, quilt_amp=0.003, quilt_freq=14.0,
                           waist_z=0.76, open_chest=False):
    """Puff upper jacket gently into a northern Chinese padded cotton jacket (北方老棉袄)."""
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bm.normal_update()

    for v in bm.verts:
        z, x, y = v.co.z, v.co.x, v.co.y
        if z > waist_z:
            cuff_fade = 1.0 if abs(x) < 0.36 else max(0.25, 1.0 - (abs(x) - 0.36) * 4.5)
            hem_fade = min(1.0, (z - waist_z) / 0.08)
            neck_fade = 1.0 if z < 1.37 else max(0.2, 1.0 - (z - 1.37) * 7.5)
            w = cuff_fade * hem_fade * neck_fade
            quilt = math.sin(z * quilt_freq * math.pi) * quilt_amp
            fold = math.sin(x * 24.0 + z * 9.0) * (quilt_amp * 0.4)
            v.co += v.normal * ((thickness_m + quilt + fold) * w)
            if open_chest and y < -0.05 and 1.12 < z < 1.40 and abs(x) < 0.08:
                sx = 1.0 if x >= 0 else -1.0
                v.co.x += sx * 0.015 * (1.0 - abs(x) / 0.08)
                v.co.y -= 0.005
        elif 0.08 < z <= waist_z:
            # Slightly looser coarse padded cotton trousers (粗布棉裤)
            fold = math.sin(z * 16.0 + x * 8.0) * 0.0016
            v.co += v.normal * (0.0038 + fold)

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def split_suit_materials(suit_obj, mat_coat, mat_shirt, mat_pants, belt_z=0.85, is_jacket_suit=True):
    """Separate connected clothing islands into coat / inner shirt / trousers for crisp 1-bit ID edges."""
    mesh = suit_obj.data
    mesh.materials.clear()
    mesh.materials.append(mat_coat)   # 0
    mesh.materials.append(mat_shirt)  # 1
    mesh.materials.append(mat_pants)  # 2

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    visited = set()
    islands = []
    for f in bm.faces:
        if f.index in visited:
            continue
        stack = [f]
        comp = []
        visited.add(f.index)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for e in cur.edges:
                for lf in e.link_faces:
                    if lf.index not in visited:
                        visited.add(lf.index)
                        stack.append(lf)
        islands.append(comp)

    for comp in islands:
        zs = [f.calc_center_median().z for f in comp]
        xs = [abs(f.calc_center_median().x) for f in comp]
        z_min, z_avg = min(zs), sum(zs) / len(zs)
        x_max = max(xs)
        if z_min < 0.38 or z_avg < belt_z - 0.10:
            mi = 2  # trousers
        elif is_jacket_suit and x_max < 0.21 and z_avg > belt_z:
            mi = 1  # inner shirt inside open jacket
        elif not is_jacket_suit:
            mi = 1 if z_avg >= belt_z else 2
        else:
            mi = 0  # outer padded coat
        for f in comp:
            f.material_index = mi

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def style_solid_hair(hair_obj, mat_hair, style="neat_crop", recede=0.012):
    """
    Keep hair cleanly OUTSIDE the scalp (never shrinking inward through skull!),
    add subtle receding hairline and crisp solidified thickness for 1-bit woodcut edges.
    """
    mesh = hair_obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bm.normal_update()

    ys = [v.co.y for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    cy = sum(ys) / max(1, len(ys))
    cz = min(zs) + (max(zs) - min(zs)) * 0.42

    for v in bm.verts:
        # Subtle outward clearance so scalp NEVER pokes through hair strands
        out_pad = 0.0018 if style == "buzz" else 0.0026
        v.co += v.normal * out_pad
        # Subtle elderly receding temple/forehead hairline
        if v.co.y < cy - 0.015 and v.co.z > cz + 0.015:
            t = max(0.0, (cy - 0.015 - v.co.y) / 0.095)
            v.co.y += recede * t
            v.co.z += recede * 0.22 * t
        if style == "thin_swept":
            if v.co.z > cz + 0.08:
                v.co.y += 0.005
            # Tuck back wide MakeHuman alpha-card sideburn flap so weathered ears & cheeks show cleanly!
            if abs(v.co.x) > 0.052 and v.co.y < cy + 0.006 and v.co.z < cz + 0.038:
                pull = min(1.0, (cz + 0.038 - v.co.z) / 0.055)
                target_y = cy + 0.010 + 0.014 * pull
                if v.co.y < target_y:
                    v.co.y = v.co.y * 0.25 + target_y * 0.75
                v.co.z += 0.016 * pull

    # Also remove any stray hanging lower-cheek flap faces on thin_swept
    if style == "thin_swept":
        bm.faces.ensure_lookup_table()
        del_faces = [
            f for f in bm.faces
            if abs(f.calc_center_median().x) > 0.058
            and f.calc_center_median().y < cy - 0.004
            and f.calc_center_median().z < cz + 0.018
        ]
        if del_faces:
            bmesh.ops.delete(bm, geom=del_faces, context="FACES")

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

    sm = hair_obj.modifiers.new("SmoothHair", "SMOOTH")
    sm.factor = 0.42
    sm.iterations = 3 if style == "thin_swept" else 2
    sol = hair_obj.modifiers.new("SolidifyHair", "SOLIDIFY")
    sol.thickness = 0.0028 if style != "buzz" else 0.0022
    sol.offset = 0.65  # thin outward shell — sleek combed woodcut silhouette
    assign_single_mat(hair_obj, mat_hair)
    set_smooth(hair_obj)


def build_buzz_hair_mesh(human_obj, rig, mat_hair, max_z):
    """
    Sculpt an authentic northern Chinese short crew / buzz cut (老式寸头/平头) directly off
    the evaluated hm08 scalp mesh — eliminates floppy MakeHuman mop hair on tough laborer Old Chen!
    """
    deps = bpy.context.evaluated_depsgraph_get()
    h_eval = human_obj.evaluated_get(deps)
    hm = h_eval.to_mesh()

    # Build a bmesh copy of just the cranial scalp faces matching a natural mature M-receding hairline
    bm = bmesh.new()
    vmap = {}

    def hairline_z(x, y):
        ax = abs(x)
        if y < -0.015:
            # Front forehead + subtle mature temple recession around ax ~ 0.048
            temple = math.exp(-((ax - 0.048) / 0.019) ** 2)
            return max_z - 0.058 + 0.013 * temple + 0.005 * (ax / 0.075) ** 2
        elif y < 0.028:
            # Side arching cleanly ABOVE the ears
            t = (y - (-0.015)) / 0.043
            return (max_z - 0.068) * (1.0 - t) + (max_z - 0.112) * t
        else:
            # Back of skull tapering neatly down toward the nape
            t = min(1.0, (y - 0.028) / 0.075)
            return (max_z - 0.112) * (1.0 - t) + (max_z - 0.168) * t

    def hair_depth(x, y, z):
        hz = hairline_z(x, y)
        margin = max(0.0, z - hz)
        taper = min(1.0, margin / 0.026) ** 0.75
        # Slightly fuller flat-top crown (平头), tight faded sides & nape
        crown = 1.0 + 0.55 * max(0.0, min(1.0, (z - (max_z - 0.052)) / 0.045))
        side_fade = 0.62 if (abs(x) > 0.060 and z < max_z - 0.055) else 1.0
        bristle = 0.00055 * math.sin(x * 240.0 + y * 190.0) * math.cos(z * 220.0)
        return (0.0012 + 0.0052 * taper * crown * side_fade) + bristle * taper

    for p in hm.polygons:
        c = sum((hm.vertices[vi].co for vi in p.vertices), Vector()) / len(p.vertices)
        if c.z < max_z - 0.175:
            continue
        # Exclude face/ears strictly
        if c.y < -0.098 and c.z < max_z - 0.052:
            continue
        if abs(c.x) > 0.078 and -0.022 < c.y < 0.036 and c.z < max_z - 0.095:
            continue
        if c.z >= hairline_z(c.x, c.y):
            fverts = []
            for vi in p.vertices:
                if vi not in vmap:
                    src = hm.vertices[vi]
                    co = src.co.copy()
                    nrm = src.normal.normalized()
                    d = hair_depth(co.x, co.y, co.z)
                    # Subtle flat-top horizontal squaring near very top of crown
                    out_co = co + nrm * d
                    if out_co.z > max_z - 0.004:
                        out_co.z = (max_z - 0.004) + (out_co.z - (max_z - 0.004)) * 0.68
                    vmap[vi] = bm.verts.new(out_co)
                fverts.append(vmap[vi])
            try:
                bm.faces.new(fverts)
            except ValueError:
                pass

    h_eval.to_mesh_clear()

    # Smooth boundary jaggedness while keeping scalp contour locked
    bm.normal_update()
    bm.edges.ensure_lookup_table()
    bverts = [v for v in bm.verts if v.is_boundary]
    for _ in range(3):
        new_pos = {}
        for v in bverts:
            nb = [e.other_vert(v).co for e in v.link_edges if e.other_vert(v).is_boundary]
            if len(nb) == 2:
                new_pos[v] = v.co * 0.45 + (nb[0] + nb[1]) * 0.275
        for v, pco in new_pos.items():
            v.co = pco
            # Tuck boundary flush into scalp so hairline reads clean and razor-sharp
            v.co -= v.normal.normalized() * 0.0005

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(f"{human_obj.name}_buzz")
    bm.to_mesh(mesh)
    bm.free()

    buzz_obj = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.collection.objects.link(buzz_obj)
    sub = buzz_obj.modifiers.new("SubsurfBuzz", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    sol = buzz_obj.modifiers.new("SolidifyBuzz", "SOLIDIFY")
    sol.thickness = 0.0038
    sol.offset = -1.0  # solidify INWARD into skull so outer buzz surface stays sleek & exact!
    assign_single_mat(buzz_obj, mat_hair)
    set_smooth(buzz_obj)

    buzz_obj.parent = rig
    vg = buzz_obj.vertex_groups.new(name="head")
    vg.add([v.index for v in mesh.vertices], 1.0, "REPLACE")
    am = buzz_obj.modifiers.new("Armature", "ARMATURE")
    am.object = rig
    return buzz_obj


def build_brow_mesh(human_obj, rig, eyes_obj, mat_brows, thick_z=0.0046, arch_drop=0.0045):
    """
    Create two clean, tapered curved 3D eyebrow meshes raycast directly onto the
    anatomical brow ridge above the eye sockets (avoids jagged quad-polygon stairs).
    """
    deps = bpy.context.evaluated_depsgraph_get()
    # Find exact vertical position of eye centers from eyes_obj (fallback to head bbox)
    eye_top_z = None
    if eyes_obj is not None:
        eo = eyes_obj.evaluated_get(deps)
        em = eo.to_mesh()
        if len(em.vertices):
            zs = [(eyes_obj.matrix_world @ v.co).z for v in em.vertices]
            eye_top_z = max(zs)
        eo.to_mesh_clear()

    h_eval = human_obj.evaluated_get(deps)
    if eye_top_z is None:
        hm = h_eval.to_mesh()
        eye_top_z = max(v.co.z for v in hm.vertices) - 0.118
        h_eval.to_mesh_clear()

    # Sitting directly along the orbital brow ridge (not high on forehead!)
    base_z = eye_top_z + 0.0092
    bm = bmesh.new()
    segs = 13
    for side in (-1.0, 1.0):
        rings = []
        for i in range(segs + 1):
            t = i / float(segs)
            # Inner brow at ~0.012m from nose bridge, outer tail tapering down at ~0.054m
            ax = 0.0125 + 0.0415 * t
            x = side * ax
            arch = 0.0038 * math.sin((t ** 0.85) * math.pi) - arch_drop * (t ** 1.35)
            zc = base_z + arch
            # Raycast from front (-Y) toward face (+Y) to hug exact brow bone
            origin = Vector((x, -0.35, zc))
            hit, loc, norm, _ = h_eval.ray_cast(origin, Vector((0.0, 1.0, 0.0)), distance=0.45)
            if not hit:
                loc = Vector((x, -0.105, zc))
                norm = Vector((side * 0.25, -0.95, 0.12)).normalized()
            else:
                norm = norm.normalized()
            # Keep outward push mostly forward (-Y) so deep brow folds never clip mid-arc
            out_dir = (norm * 0.55 + Vector((side * 0.22, -0.96, 0.08))).normalized()
            # Tapered height: fuller near inner/mid brow, fine pointed outer tail
            taper = math.sin(max(0.04, min(0.96, t)) * math.pi) ** 0.62
            if i in (0, segs):
                taper *= 0.25
            hh = thick_z * taper * (1.08 - 0.36 * t)
            depth_out = 0.0029 * (0.45 + 0.55 * taper)
            depth_in = -0.0014  # gently embedded so brow stays flush during expressions
            up = Vector((0.0, 0.0, 1.0))
            v_top = bm.verts.new(loc + up * hh + out_dir * (depth_out * 0.22))
            v_mid = bm.verts.new(loc + out_dir * depth_out)
            v_bot = bm.verts.new(loc - up * hh + out_dir * (depth_out * 0.22))
            v_bak = bm.verts.new(loc + out_dir * depth_in)
            rings.append((v_top, v_mid, v_bot, v_bak))
        for i in range(segs):
            a = rings[i]
            b = rings[i + 1]
            for k in range(4):
                kn = (k + 1) % 4
                if side > 0:
                    bm.faces.new((a[k], b[k], b[kn], a[kn]))
                else:
                    bm.faces.new((a[k], a[kn], b[kn], b[k]))
        # Cap ends
        bm.faces.new(rings[0][::-1] if side > 0 else rings[0])
        bm.faces.new(rings[-1] if side > 0 else rings[-1][::-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(f"{human_obj.name}_brows")
    bm.to_mesh(mesh)
    bm.free()
    brows_obj = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.collection.objects.link(brows_obj)
    assign_single_mat(brows_obj, mat_brows)
    set_smooth(brows_obj)

    # Rig 100% to `head` bone
    brows_obj.parent = rig
    vg = brows_obj.vertex_groups.new(name="head")
    vg.add([v.index for v in mesh.vertices], 1.0, "REPLACE")
    am = brows_obj.modifiers.new("Armature", "ARMATURE")
    am.object = rig
    return brows_obj


def mark_suit_blood(suit_obj, mat_stain, kind):
    mesh = suit_obj.data
    s_idx = len(mesh.materials)
    mesh.materials.append(mat_stain)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()

    if kind == "li_chest":
        for f in bm.faces:
            c = f.calc_center_median()
            if c.y < -0.075 and 1.04 < c.z < 1.38 and abs(c.x - 0.008) < 0.088:
                n = 0.24 * math.sin(c.x * 110.0 + c.z * 75.0)
                dx = (c.x - 0.008) / 0.076
                dz = (c.z - 1.22) / 0.135
                if dx * dx + dz * dz + n < 0.72:
                    f.material_index = s_idx

    elif kind == "chen_soaked_and_thigh":
        for f in bm.faces:
            c = f.calc_center_median()
            # Front throat/collar soaked blood flowing down black cotton coat
            if c.y < -0.070 and 0.98 < c.z < 1.44 and abs(c.x) < 0.118:
                n = 0.22 * math.sin(c.x * 80.0) * math.cos(c.z * 60.0)
                if (c.x / 0.105) ** 2 + ((c.z - 1.23) / 0.20) ** 2 + n < 0.80:
                    f.material_index = s_idx
            # CRITICAL FORENSIC CLUE: long, flat, straight blood smear wiped on RIGHT trouser thigh (-X)!
            if -0.225 < c.x < -0.060 and c.y < -0.015 and 0.45 < c.z < 0.73:
                if abs(c.x - (-0.142)) < 0.036:
                    f.material_index = s_idx

    elif kind in ("chen_feathered", "li_feathered"):
        # High-resolution skin-tight feathered blood decal shell exported separately as char_*_blood.glb
        # so zero coarse rectangular quad-face borders appear at 1280x720!
        pass

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def refine_posed_suit_and_blood(cid, suit_obj, rig, anchors, mat_stain, out_raw_blood=None):
    """
    Subdivide a posed character's suit (Catmull-Clark level 1) for crisp 1280x720 silhouettes,
    sculpt authentic northern-Chinese winter garment folds + subtle fold-AO vertex colors (`Col`),
    and optionally extract a skin-tight vertex-feathered blood decal shell (char_chen_blood.glb /
    char_li_blood.glb) using a single clean BMesh pass with zero flat quad-face polygon borders.
    """
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    eval_obj = suit_obj.evaluated_get(deps)
    posed_mesh = bpy.data.meshes.new_from_object(eval_obj)
    posed_obj = bpy.data.objects.new(f"{cid}_suit_posed", posed_mesh)
    posed_obj.matrix_world = suit_obj.matrix_world.copy()
    bpy.context.scene.collection.objects.link(posed_obj)

    bpy.ops.object.select_all(action="DESELECT")
    posed_obj.select_set(True)
    bpy.context.view_layer.objects.active = posed_obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    sub = posed_obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    sub.boundary_smooth = "PRESERVE_CORNERS"
    bpy.ops.object.modifier_apply(modifier=sub.name)

    mw = rig.matrix_world
    def bpos(name, tail=False):
        pb = rig.pose.bones.get(name)
        return mw @ (pb.tail if tail else pb.head) if pb else Vector((0, 0, 0))

    th_r0, th_r1 = bpos("thigh_r", False), bpos("thigh_r", True)
    th_l0, th_l1 = bpos("thigh_l", False), bpos("thigh_l", True)
    ca_r1, ca_l1 = bpos("calf_r", True), bpos("calf_l", True)
    sh_r, sh_l   = bpos("upperarm_r", False), bpos("upperarm_l", False)
    el_r, el_l   = bpos("lowerarm_r", False), bpos("lowerarm_l", False)
    sp2 = bpos("spine_02", False)
    nk1 = bpos("neck_01", False)

    mesh = posed_obj.data
    mat_names = [m.name.split(".")[0] if m else "" for m in mesh.materials]
    pants_mi = {i for i, n in enumerate(mat_names) if n == "mat_pants"}
    coat_mi  = {i for i, n in enumerate(mat_names) if n == "mat_coat"}
    shirt_mi = {i for i, n in enumerate(mat_names) if n == "mat_shirt"}

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    bm.normal_update()

    v_is_pants = [any(f.material_index in pants_mi for f in v.link_faces) for v in bm.verts]
    v_is_coat  = [any(f.material_index in coat_mi for f in v.link_faces) for v in bm.verts]
    v_is_shirt = [any(f.material_index in shirt_mi for f in v.link_faces) for v in bm.verts]
    v_ao = [1.0] * len(bm.verts)

    def seg_proj(p, a, b):
        ab = b - a
        l2 = max(1e-6, ab.length_squared)
        t = max(0.0, min(1.0, (p - a).dot(ab) / l2))
        return t, (p - (a + ab * t)).length

    for i, v in enumerate(bm.verts):
        p = v.co
        n = v.normal
        disp = 0.0
        if cid == "zhou":
            # Supine on tile floor along +Y, both arms raised upward (+Z)
            if v_is_pants[i]:
                tr, dr = seg_proj(p, th_r0, th_r1)
                tl, dl = seg_proj(p, th_l0, th_l1)
                t_leg = tr if dr < dl else tl
                hip_w = math.exp(-((t_leg - 0.16) / 0.24) ** 2)
                knee_w = math.exp(-((t_leg - 0.90) / 0.22) ** 2)
                ank_w = max(math.exp(-((p - ca_r1).length / 0.12) ** 2), math.exp(-((p - ca_l1).length / 0.12) ** 2))
                # Only crease top/side visible faces gently (preserve flat back resting on tile floor)
                top_w = max(0.25, min(1.0, (n.z + 0.55) / 1.1))
                f_hip  = math.sin(p.y * 54.0 + p.x * 46.0) * 0.0036 * hip_w
                f_knee = math.sin(p.y * 68.0 - abs(p.x) * 38.0) * 0.0034 * knee_w
                f_ank  = math.sin(p.y * 84.0 + p.x * 26.0) * 0.0040 * ank_w
                f_len  = math.sin(p.x * 48.0 + p.y * 18.0) * 0.0020
                disp = (f_hip + f_knee + f_ank + f_len) * top_w
                v_ao[i] = max(0.72, min(1.05, 0.96 + disp * 24.0))
            elif v_is_shirt[i] or v_is_coat[i]:
                er_w = max(math.exp(-((p - el_r).length / 0.12) ** 2), math.exp(-((p - el_l).length / 0.12) ** 2))
                sr_w = max(math.exp(-((p - sh_r).length / 0.14) ** 2), math.exp(-((p - sh_l).length / 0.14) ** 2))
                f_slv = math.sin(p.z * 78.0 + p.y * 50.0) * 0.0044 * er_w
                f_shd = math.sin((p.z - p.y * 0.6) * 62.0 + abs(p.x) * 36.0) * 0.0042 * sr_w
                f_tor = math.sin(p.y * 44.0 + math.sin(p.x * 18.0) * 1.2) * 0.0028
                disp = f_slv + f_shd + f_tor
                v_ao[i] = max(0.70, min(1.05, 0.96 + disp * 26.0))
        elif cid == "li":
            # Deeply hunched seated over coal stove in padded cotton jacket + unbuttoned inner shirt
            if v_is_pants[i]:
                tr, dr = seg_proj(p, th_r0, th_r1)
                tl, dl = seg_proj(p, th_l0, th_l1)
                t_knee = tr if dr < dl else tl
                knee_w = math.exp(-((t_knee - 0.88) / 0.24) ** 2)
                hip_w  = math.exp(-((t_knee - 0.14) / 0.24) ** 2)
                ank_w  = max(math.exp(-((p - ca_r1).length / 0.11) ** 2), math.exp(-((p - ca_l1).length / 0.11) ** 2))
                f_knee = math.sin(p.y * 72.0 + abs(p.x) * 44.0 + p.z * 42.0) * 0.0046 * knee_w
                f_hip  = math.sin(p.y * 58.0 - p.x * 42.0 + p.z * 32.0) * 0.0044 * hip_w
                f_ank  = math.sin(p.z * 82.0 + p.y * 44.0) * 0.0046 * ank_w
                f_seam = math.sin(p.y * 30.0 + p.z * 26.0) * 0.0022
                disp = f_knee + f_hip + f_ank + f_seam
                v_ao[i] = max(0.68, min(1.05, 0.96 + disp * 25.0))
            elif v_is_coat[i] or v_is_shirt[i]:
                er_w = max(math.exp(-((p - el_r).length / 0.12) ** 2), math.exp(-((p - el_l).length / 0.12) ** 2))
                hunch_w = math.exp(-((p.z - sp2.z) / 0.18) ** 2)
                f_el = math.sin(p.z * 84.0 + p.y * 56.0) * 0.0052 * er_w
                f_hu = math.sin(p.z * 52.0 + math.sin(p.x * 16.0) * 1.5) * 0.0054 * hunch_w
                f_dr = math.sin(p.x * 40.0 + p.z * 24.0) * 0.0024
                disp = (f_el + f_hu + f_dr) * (0.68 if v_is_shirt[i] and not v_is_coat[i] else 1.0)
                v_ao[i] = max(0.72, min(1.05, 0.95 + disp * 22.0))
        else:
            # Old Chen seated leaning back against crate
            if v_is_pants[i]:
                tr, dr = seg_proj(p, th_r0, th_r1)
                tl, dl = seg_proj(p, th_l0, th_l1)
                t_knee = tr if dr < dl else tl
                knee_w = math.exp(-((t_knee - 0.88) / 0.24) ** 2)
                hip_w  = math.exp(-((t_knee - 0.14) / 0.22) ** 2)
                ank_w  = max(math.exp(-((p - ca_r1).length / 0.11) ** 2), math.exp(-((p - ca_l1).length / 0.11) ** 2))
                f_knee = math.sin(p.y * 74.0 + abs(p.x) * 42.0 + p.z * 38.0) * 0.0046 * knee_w
                f_hip  = math.sin(p.y * 56.0 - p.x * 48.0) * 0.0042 * hip_w
                f_ank  = math.sin((p.y + p.z * 0.6) * 86.0) * 0.0048 * ank_w
                f_seam = math.sin(p.y * 28.0 + p.z * 22.0) * 0.0022
                disp = f_knee + f_hip + f_ank + f_seam
                v_ao[i] = max(0.68, min(1.05, 0.96 + disp * 26.0))
            elif v_is_coat[i]:
                er_w = math.exp(-((p - el_r).length / 0.12) ** 2)
                el_w = math.exp(-((p - el_l).length / 0.12) ** 2)
                slump_w = math.exp(-((p.z - 0.36) / 0.16) ** 2)
                f_el = math.sin(p.z * 82.0 + p.y * 58.0) * 0.0052 * max(er_w, el_w)
                f_sl = math.sin(p.z * 48.0 + math.sin(p.x * 16.0) * 1.4) * 0.0055 * slump_w
                f_dr = math.sin(p.x * 38.0 + p.z * 22.0) * 0.0024
                disp = f_el + f_sl + f_dr
                v_ao[i] = max(0.75, min(1.04, 0.95 + disp * 18.0))
        v.co = p + n * disp

    bm.normal_update()
    col_layer = bm.loops.layers.color.get("Col") or bm.loops.layers.color.new("Col")
    for f in bm.faces:
        for lp in f.loops:
            a = v_ao[lp.vert.index]
            lp[col_layer] = (a, a, a, 1.0)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

    if not out_raw_blood:
        return posed_obj

    # --- Extract skin-tight organic vertex-feathered blood decal shell (single clean BMesh pass) ---
    bm_b = bmesh.new()
    bm_b.from_mesh(mesh)
    bm_b.verts.ensure_lookup_table()
    bm_b.faces.ensure_lookup_table()
    bm_b.normal_update()

    cand_edges = set()
    if cid == "chen":
        throat = Vector(anchors["throat_bl"])
        for f in bm_b.faces:
            c = f.calc_center_median()
            in_chest = (c.y < -0.02 and 0.18 < c.z < 0.67 and abs(c.x) < 0.21)
            tr, dr = seg_proj(c, th_r0, th_r1)
            in_thigh = (0.18 < tr < 0.88 and dr < 0.14 and f.normal.z > 0.05)
            if in_chest or in_thigh:
                for e in f.edges:
                    cand_edges.add(e)
    elif cid == "li":
        chest_cx = nk1.x - 0.015
        for f in bm_b.faces:
            c = f.calc_center_median()
            if c.y < nk1.y + 0.06 and (nk1.z - 0.36) < c.z < (nk1.z + 0.06) and abs(c.x - chest_cx) < 0.18:
                for e in f.edges:
                    cand_edges.add(e)

    if cand_edges:
        bmesh.ops.subdivide_edges(bm_b, edges=list(cand_edges), cuts=1, use_grid_fill=True)
        bm_b.verts.ensure_lookup_table()
        bm_b.faces.ensure_lookup_table()
        bm_b.normal_update()

    mlay = bm_b.verts.layers.float.new("bmask")
    if cid == "chen":
        throat = Vector(anchors["throat_bl"])
        for v in bm_b.verts:
            p, n = v.co, v.normal
            mc = 0.0
            if p.y < 0.02 and n.y < 0.22 and 0.19 < p.z < (throat.z + 0.02) and abs(p.x - throat.x) < 0.175:
                drop = max(0.0, throat.z - p.z)
                dx = p.x - throat.x
                u_r = math.hypot(dx / 0.095, (drop - 0.075) / 0.115)
                u_n = 0.20 * math.sin(dx * 68.0 + drop * 38.0) + 0.14 * math.cos(dx * 112.0 - drop * 52.0)
                pool = max(0.0, 1.0 - (u_r + u_n))
                riv = 0.0
                for rx, rw, rlen, wamp in [
                    (-0.072, 0.024, 0.24, 0.008),
                    (-0.042, 0.028, 0.34, 0.010),
                    (-0.012, 0.036, 0.40, 0.009),
                    ( 0.018, 0.030, 0.36, 0.011),
                    ( 0.048, 0.024, 0.28, 0.008),
                    ( 0.076, 0.019, 0.20, 0.007),
                ]:
                    cx = rx + math.sin(drop * 26.0 + rx * 80.0) * wamp
                    t_len = drop / rlen
                    if 0.0 <= t_len <= 1.08:
                        width = rw * (1.08 - 0.68 * t_len)
                        wx = abs(dx - cx) / max(0.006, width)
                        end_fade = max(0.0, min(1.0, (1.04 - t_len) / 0.24))
                        val = max(0.0, 1.0 - wx * wx) * end_fade
                        if val > riv:
                            riv = val
                mc = min(1.0, max(pool * 1.35, riv * 1.25))
                if drop < 0.025:
                    mc *= (drop / 0.025)
            mt = 0.0
            tr, dr = seg_proj(p, th_r0, th_r1)
            if 0.26 < tr < 0.80 and dr < 0.135 and n.z > 0.18 and p.x < -0.05:
                proj_p = th_r0 + (th_r1 - th_r0) * tr
                lat = (p - proj_p).x + 0.018
                u_along = (tr - 0.30) / 0.46
                if 0.0 <= u_along <= 1.0:
                    half_w = 0.034 * (1.0 - 0.42 * u_along)
                    v_lat = abs(lat + math.sin(u_along * 4.2) * 0.006) / max(0.008, half_w)
                    if v_lat < 1.15:
                        stri = 0.78 + 0.26 * math.sin(lat * 310.0 + u_along * 6.0) + 0.14 * math.cos(lat * 520.0)
                        head_f = min(1.0, u_along / 0.14)
                        tail_f = max(0.0, min(1.0, (1.0 - u_along) / 0.38))
                        edge_f = max(0.0, 1.0 - max(0.0, (v_lat - 0.35) / 0.80) ** 1.35)
                        mt = max(0.0, min(1.0, head_f * tail_f * edge_f * stri * 1.15))
            v[mlay] = max(mc, mt)

    elif cid == "li":
        # Hemoptysis dark coughed-blood splash + 5 irregular tapering rivulets down unbuttoned chest/shirt
        top_z = nk1.z + 0.015
        cx0 = nk1.x - 0.016  # slightly right-biased (-X) beneath Li's tilted mouth
        for v in bm_b.verts:
            p, n = v.co, v.normal
            mc = 0.0
            if p.y < nk1.y + 0.03 and n.y < 0.18 and (nk1.z - 0.33) < p.z < top_z and abs(p.x - cx0) < 0.145:
                drop = max(0.0, top_z - p.z)
                dx = p.x - cx0
                # Primary coughed chest soak over open shirt & inner collar
                u_r = math.hypot(dx / 0.078, (drop - 0.105) / 0.115)
                u_n = 0.24 * math.sin(dx * 82.0 + drop * 46.0) + 0.16 * math.cos(dx * 126.0 - drop * 62.0)
                pool = max(0.0, 1.0 - (u_r + u_n))
                # 5 jagged gravity dribbles from mouth & collar
                riv = 0.0
                for rx, rw, rlen, wamp in [
                    (-0.056, 0.020, 0.21, 0.007),
                    (-0.028, 0.026, 0.29, 0.009),
                    (-0.002, 0.030, 0.32, 0.008),
                    ( 0.026, 0.024, 0.26, 0.009),
                    ( 0.052, 0.018, 0.18, 0.006),
                ]:
                    cx = rx + math.sin(drop * 30.0 + rx * 95.0) * wamp
                    t_len = drop / rlen
                    if 0.0 <= t_len <= 1.06:
                        width = rw * (1.06 - 0.68 * t_len)
                        wx = abs(dx - cx) / max(0.005, width)
                        end_fade = max(0.0, min(1.0, (1.04 - t_len) / 0.26))
                        val = max(0.0, 1.0 - wx * wx) * end_fade
                        if val > riv:
                            riv = val
                # Small scattered cough flecks across lower collar/lapel
                fleck = 0.0
                for fx, fd, fr in [(-0.074, 0.14, 0.020), (0.068, 0.12, 0.018), (-0.044, 0.27, 0.018), (0.036, 0.24, 0.016)]:
                    fl = max(0.0, 1.0 - math.hypot(dx - fx, drop - fd) / fr)
                    if fl > fleck:
                        fleck = fl
                mc = min(1.0, max(pool * 1.28, riv * 1.18, fleck * 0.95))
                if drop < 0.018:
                    mc *= (drop / 0.018)
            v[mlay] = mc

    del_faces = [f for f in bm_b.faces if max(v[mlay] for v in f.verts) < 0.025]
    bmesh.ops.delete(bm_b, geom=del_faces, context="FACES")
    bmesh.ops.triangulate(bm_b, faces=bm_b.faces[:])
    bm_b.normal_update()
    for v in bm_b.verts:
        v.co = v.co + v.normal * 0.0024
    c_lay = bm_b.loops.layers.color.get("Col") or bm_b.loops.layers.color.new("Col")
    for f in bm_b.faces:
        f.material_index = 0
        f.smooth = True
        for lp in f.loops:
            mv = max(0.0, min(1.0, lp.vert[mlay]))
            lp[c_lay] = (mv, mv, mv, 1.0)

    b_name = f"char_{cid}_blood"
    b_mesh = bpy.data.meshes.new(b_name)
    b_mesh.materials.append(mat_stain)
    bm_b.to_mesh(b_mesh)
    bm_b.free()
    b_mesh.update()
    b_obj = bpy.data.objects.new(b_name, b_mesh)
    bpy.context.scene.collection.objects.link(b_obj)
    bpy.ops.object.select_all(action="DESELECT")
    b_obj.select_set(True)
    bpy.context.view_layer.objects.active = b_obj
    bpy.ops.export_scene.gltf(
        filepath=out_raw_blood,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_normals=True,
        export_texcoords=False,
        export_vertex_color="ACTIVE",
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=False,
    )
    print(f"  EXPORTED FEATHERED BLOOD {out_raw_blood}: {len(b_mesh.polygons)} tris")
    bpy.data.objects.remove(b_obj, do_unlink=True)
    return posed_obj


def aim_bone(rig, bone_name, target_dir_world, roll_deg=0.0):
    bpy.context.view_layer.update()
    pb = rig.pose.bones.get(bone_name)
    if pb is None:
        return
    pb.rotation_mode = "QUATERNION"
    mw = rig.matrix_world
    cur_mat = mw @ pb.matrix
    cur_dir = (cur_mat.to_3x3() @ Vector((0, 1, 0))).normalized()
    tgt = Vector(target_dir_world).normalized()
    if tgt.length < 1e-6:
        return
    rot_world = cur_dir.rotation_difference(tgt)
    new_rot_mat = rot_world.to_matrix() @ cur_mat.to_3x3()
    if abs(roll_deg) > 1e-4:
        new_rot_mat = Matrix.Rotation(math.radians(roll_deg), 3, tgt) @ new_rot_mat
    new_world = new_rot_mat.to_4x4()
    new_world.translation = cur_mat.translation
    pb.matrix = mw.inverted() @ new_world
    bpy.context.view_layer.update()


def curl_fingers(rig, side="l", curl_deg=25.0, thumb_curl_deg=18.0, spread_deg=0.0):
    for finger, s_mult in [("index", 1.0), ("middle", 0.3), ("ring", -0.4), ("pinky", -1.1)]:
        for seg, mult in [("01", 0.85), ("02", 1.15), ("03", 0.90)]:
            pb = rig.pose.bones.get(f"{finger}_{seg}_{side}")
            if not pb:
                continue
            pb.rotation_mode = "XYZ"
            pb.rotation_euler = Euler((
                math.radians(curl_deg * mult),
                0.0,
                math.radians(spread_deg * s_mult if seg == "01" else 0.0),
            ), "XYZ")
    for seg, mult in [("01", 0.6), ("02", 0.9), ("03", 0.7)]:
        pb = rig.pose.bones.get(f"thumb_{seg}_{side}")
        if not pb:
            continue
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = Euler((
            math.radians(thumb_curl_deg * mult),
            0.0,
            math.radians((-15.0 if side == "l" else 15.0) if seg == "01" else 0.0),
        ), "XYZ")
    bpy.context.view_layer.update()


def bone_world_pos(rig, bone_name, tail=False):
    bpy.context.view_layer.update()
    pb = rig.pose.bones[bone_name]
    return rig.matrix_world @ (pb.tail if tail else pb.head)


def setup_cycles_render(res_x=440, res_y=440, samples=12):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 2
    sc.cycles.diffuse_bounces = 1
    sc.cycles.glossy_bounces = 1
    sc.render.resolution_x = res_x
    sc.render.resolution_y = res_y
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in sc.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    w = bpy.data.worlds.new("StudioWorld")
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.015, 0.018, 0.022, 1.0)
        bg.inputs["Strength"].default_value = 0.25


def add_light(name, kind, loc, target=None, energy=12.0, size=0.35, color=(1.0, 0.99, 0.97)):
    ldata = bpy.data.lights.new(name=name, type=kind)
    ldata.energy = energy
    ldata.color = color
    if kind == "AREA":
        ldata.size = size
    elif kind == "POINT":
        ldata.shadow_soft_size = size
    lobj = bpy.data.objects.new(name, ldata)
    bpy.context.collection.objects.link(lobj)
    lobj.location = Vector(loc)
    if target is not None:
        d = Vector(target) - Vector(loc)
        lobj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return lobj


def render_view(cam_loc, target, out_path, lens=55.0, res=(420, 420), samples=14):
    sc = bpy.context.scene
    sc.render.resolution_x = res[0]
    sc.render.resolution_y = res[1]
    sc.cycles.samples = samples
    cdata = bpy.data.cameras.new("TmpCam")
    cdata.lens = lens
    cdata.clip_start = 0.02
    cdata.clip_end = 50.0
    cam = bpy.data.objects.new("TmpCam", cdata)
    bpy.context.collection.objects.link(cam)
    cam.location = Vector(cam_loc)
    direction = Vector(target) - Vector(cam_loc)
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    sc.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)
    bpy.data.cameras.remove(cdata, do_unlink=True)


def add_preview_box(name, loc, scale, rot_euler=(0, 0, 0), mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot_euler)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    if mat:
        assign_single_mat(o, mat)
    return o


def add_preview_cyl(name, loc, radius, depth, mat=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=radius, depth=depth, location=loc)
    o = bpy.context.active_object
    o.name = name
    if mat:
        assign_single_mat(o, mat)
    return o


def bake_skin_tex_to_vertex_color(human_obj, tex_path):
    """
    Sample MakeHuman CC0 old_asian_male skin luminance right onto vertex color attribute
    `Col` so subtle facial wrinkles, crow's feet, eyebrows & lip tone carry into Three.js
    with ZERO 4K texture file overhead!
    """
    if not os.path.exists(tex_path):
        return
    img = bpy.data.images.load(tex_path, check_existing=True)
    w, h = img.size
    if w == 0 or h == 0:
        return
    import numpy as np
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape((h, w, 4))
    mesh = human_obj.data
    uv_layer = mesh.uv_layers.active
    if not uv_layer:
        return
    vcol = mesh.color_attributes.get("Col") or mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
    uv_data = uv_layer.data
    for i in range(len(mesh.loops)):
        u, v = uv_data[i].uv
        if not (math.isfinite(u) and math.isfinite(v)):
            vcol.data[i].color = (1.0, 1.0, 1.0, 1.0)
            continue
        ix = max(0, min(w - 1, int((u % 1.0) * w)))
        iy = max(0, min(h - 1, int((v % 1.0) * h)))
        r, g, b = float(px[iy, ix, 0]), float(px[iy, ix, 1]), float(px[iy, ix, 2])
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        # Normalized wrinkle contrast multiplier around 0.85..1.05 (dark creases -> 0.52)
        t = max(0.0, min(1.0, (lum - 0.14) / 0.62))
        val = 0.42 + 0.58 * t
        vcol.data[i].color = (val, val, val, 1.0)


def finalize_and_export(objs, out_glb, target_tris=12000):
    baked = []
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        if obj is None or obj.type != "MESH":
            continue
        deps = bpy.context.evaluated_depsgraph_get()
        eval_obj = obj.evaluated_get(deps)
        new_mesh = bpy.data.meshes.new_from_object(eval_obj, preserve_all_data_layers=True, depsgraph=deps)
        new_obj = bpy.data.objects.new(obj.name + "_baked", new_mesh)
        new_mesh.transform(obj.matrix_world)
        bpy.context.collection.objects.link(new_obj)
        # Ensure neutral white vertex color on non-skin meshes if skin has Col
        if "Col" not in new_mesh.color_attributes:
            vc = new_mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
            for c in vc.data:
                c.color = (1.0, 1.0, 1.0, 1.0)
        tris = sum(max(1, len(p.vertices) - 2) for p in new_mesh.polygons)
        print(f"  part {new_obj.name:34s}: {tris:6d} tris")
        baked.append(new_obj)

    bpy.ops.object.select_all(action="DESELECT")
    for o in baked:
        o.select_set(True)
    bpy.context.view_layer.objects.active = baked[0]
    bpy.ops.object.join()
    merged = bpy.context.active_object
    merged.name = os.path.splitext(os.path.basename(out_glb))[0]

    # Triangulate cleanly
    bm = bmesh.new()
    bm.from_mesh(merged.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(merged.data)
    bm.free()
    cur_tris = len(merged.data.polygons)
    print(f"  total before decimate: {cur_tris} tris")

    if cur_tris > target_tris:
        ratio = max(0.32, target_tris / float(cur_tris))
        dec = merged.modifiers.new("Decimate", "DECIMATE")
        dec.ratio = ratio
        dec.use_collapse_triangulate = True
        dec.delimit = {"MATERIAL"}
        bpy.context.view_layer.objects.active = merged
        bpy.ops.object.modifier_apply(modifier=dec.name)
        print(f"  total after decimate (ratio={ratio:.2f}): {len(merged.data.polygons)} tris")

    # Strip heavy 4K PNG image textures before exporting GLB (wrinkles are already baked in `Col`!)
    for mat in merged.data.materials:
        if mat is None or not mat.use_nodes:
            continue
        nt = mat.node_tree
        if any(n.type == "TEX_IMAGE" for n in nt.nodes):
            key = mat.name.split(".")[0]
            rgb, rough, _ = MAT_PALETTE.get(key, ((0.64, 0.61, 0.58), 0.80, 1))
            nt.nodes.clear()
            out_n = nt.nodes.new("ShaderNodeOutputMaterial")
            bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
            bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
            bsdf.inputs["Roughness"].default_value = rough
            nt.links.new(bsdf.outputs["BSDF"], out_n.inputs["Surface"])

    # Clean up duplicate suffixes on material names (`mat_skin.001` -> `mat_skin`)
    for mat in merged.data.materials:
        if mat and "." in mat.name and mat.name.split(".")[0] in MAT_PALETTE:
            base = mat.name.split(".")[0]
            if base not in bpy.data.materials:
                mat.name = base

    bpy.ops.object.select_all(action="DESELECT")
    merged.select_set(True)
    bpy.context.view_layer.objects.active = merged
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=False,
        export_vertex_color="ACTIVE",
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=False,
    )
    print(f"  EXPORTED {out_glb}: {os.path.getsize(out_glb)/1024:.1f} KB, {len(merged.data.polygons)} tris")
    return merged


def blender_to_three_vec(v):
    return [round(float(v.x), 4), round(float(v.z), 4), round(float(-v.y), 4)]


def build_character(cfg):
    cid = cfg["id"]
    print(f"\n================ BUILDING {cid.upper()} ({cfg['cn']}) ================")
    clear_scene()
    setup_cycles_render(420, 420, samples=14)

    # 1. Create MakeHuman hm08 CC0 elderly East-Asian male
    human = HumanService.create_human()
    human.name = f"human_{cid}"
    for k, val in cfg["macro"].items():
        HumanObjectProperties.set_value(k, val, entity_reference=human)
    TargetService.reapply_macro_details(human)

    for rel, w in cfg["targets"]:
        apply_target(human, rel, w)

    # 2. Add 53-bone game_engine rig FIRST so MPFB's native barycentric weight interpolation works cleanly!
    rig = HumanService.add_builtin_rig(human, "game_engine")

    def load_rigged_asset(subdir, fname, atype):
        p = AssetService.find_asset_absolute_path(fname, asset_subdir=subdir)
        if not p:
            print(f"  [WARN] missing asset: {subdir}/{fname}")
            return None
        return HumanService.add_mhclo_asset(
            p, human,
            asset_type=atype,
            subdiv_levels=0,
            set_up_rigging=True,
            interpolate_weights=True,
            import_subrig=False,
            import_weights=False,
        )

    eyes_obj = load_rigged_asset("eyes", "low-poly.mhclo", "Eyes")
    hair_obj = None if cfg.get("hair_style") == "buzz" else load_rigged_asset("hair", cfg["hair_file"], "Hair")
    suit_obj = load_rigged_asset("clothes", cfg["suit_file"], "Clothes")
    shoes_obj = load_rigged_asset("clothes", cfg["shoes_file"], "Clothes")
    # Only add tiny decimated teeth when mouth is open (saves ~7,000 wasted hidden tris!)
    teeth_obj = None
    if cfg.get("include_teeth"):
        teeth_obj = load_rigged_asset("teeth", "teeth_base.mhclo", "Teeth")
        if teeth_obj:
            td = teeth_obj.modifiers.new("DecTeeth", "DECIMATE")
            td.ratio = 0.08

    # Ensure ShowOnlyBody MASK hides MakeHuman helper geometry (`helper-tights`, `helper-skirt`, joints)
    if "body" in human.vertex_groups and not any(m.type == "MASK" and m.vertex_group == "body" for m in human.modifiers):
        mk = human.modifiers.new("ShowOnlyBody", "MASK")
        mk.vertex_group = "body"
        mk.invert_vertex_group = False

    # Also ensure occluded skin under clothes & shoes is masked via MPFB's Delete vertex groups!
    existing_masks = {m.vertex_group for m in human.modifiers if m.type == "MASK"}
    for vg in human.vertex_groups:
        if vg.name.lower().startswith("delete") and vg.name not in existing_masks:
            mk = human.modifiers.new(f"Hide_{vg.name}", "MASK")
            mk.vertex_group = vg.name
            mk.invert_vertex_group = True

    # Subtle northern Chinese padded cotton jacket volume (applied BEFORE posing; weights stay intact!)
    if suit_obj and cfg.get("padding"):
        sculpt_garment_padding(suit_obj, **cfg["padding"])

    # 3. Assign crisp high-contrast materials
    mat_skin = make_mat("mat_skin", color_override=cfg.get("skin_rgb"), use_skin_tex=True)
    mat_eyes = make_mat("mat_eyes")
    mat_teeth = make_mat("mat_teeth")
    mat_hair = make_mat("mat_hair", color_override=cfg.get("hair_rgb"))
    mat_brows = make_mat("mat_brows", color_override=cfg.get("brow_rgb"))
    mat_coat = make_mat("mat_coat", color_override=cfg.get("coat_rgb"))
    mat_shirt = make_mat("mat_shirt", color_override=cfg.get("shirt_rgb"))
    mat_pants = make_mat("mat_pants", color_override=cfg.get("pants_rgb"))
    mat_shoes = make_mat("mat_shoes", color_override=cfg.get("shoes_rgb"))
    mat_wound = make_mat("mat_wound")
    mat_stain = make_mat("mat_stain")
    mat_prop = make_mat("mat_prop")

    assign_single_mat(human, mat_skin)
    set_smooth(human)

    # Compute unmasked rest-pose vertex coords (1:1 index aligned with human.data.vertices)
    mask_states = [(m, m.show_viewport) for m in human.modifiers if m.type == "MASK"]
    for m, _ in mask_states:
        m.show_viewport = False
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    eobj = human.evaluated_get(deps)
    em = eobj.to_mesh()
    coords = [v.co.copy() for v in em.vertices]
    eobj.to_mesh_clear()
    for m, st in mask_states:
        m.show_viewport = st
    bpy.context.view_layer.update()

    body_vg = human.vertex_groups["body"].index if "body" in human.vertex_groups else -1
    max_z = max(
        coords[v.index].z for v in human.data.vertices
        if body_vg < 0 or any(g.group == body_vg and g.weight > 0.5 for g in v.groups)
    )

    # Add smooth tapered 3D curved eyebrows raycast onto anatomical brow ridge (reads crisp in 1-bit!)
    brows_obj = build_brow_mesh(
        human, rig, eyes_obj, mat_brows,
        thick_z=cfg.get("brow_thick", 0.0044),
        arch_drop=cfg.get("brow_drop", 0.0045),
    )

    if eyes_obj:
        assign_single_mat(eyes_obj, mat_eyes)
        set_smooth(eyes_obj)
    if teeth_obj:
        assign_single_mat(teeth_obj, mat_teeth)
        set_smooth(teeth_obj)
    if cfg.get("hair_style") == "buzz":
        hair_obj = build_buzz_hair_mesh(human, rig, mat_hair, max_z)
    elif hair_obj:
        style_solid_hair(
            hair_obj, mat_hair,
            style=cfg.get("hair_style", "neat_crop"),
            recede=cfg.get("hair_recede", 0.012),
        )
    if suit_obj:
        split_suit_materials(
            suit_obj, mat_coat, mat_shirt, mat_pants,
            belt_z=cfg.get("belt_z", 0.85),
            is_jacket_suit=cfg.get("is_jacket_suit", True),
        )
        set_smooth(suit_obj)
        if cfg.get("suit_blood"):
            mark_suit_blood(suit_obj, mat_stain, cfg["suit_blood"])
    if shoes_obj:
        assign_single_mat(shoes_obj, mat_shoes)
        set_smooth(shoes_obj)

    # 4. DRAMATIC REMBRANDT FACE CLOSEUPS (balanced AgX exposure — deep woodcut shadow relief!)
    head_pos = bone_world_pos(rig, "head", tail=False)
    fc = Vector((head_pos.x, head_pos.y - 0.03, head_pos.z + 0.058))
    # Steep side key light carves out East-Asian cheekbones, eye bags, sunken temples & nasolabial folds!
    key_l = add_light("Key", "AREA", (fc.x + 0.78, fc.y - 0.34, fc.z + 0.42), fc, energy=12.8, size=0.22)
    rim_l = add_light("Rim", "AREA", (fc.x - 0.68, fc.y + 0.38, fc.z + 0.34), fc, energy=10.5, size=0.30)
    fill_l = add_light("Fill", "AREA", (fc.x - 0.62, fc.y - 0.50, fc.z - 0.14), fc, energy=0.55, size=0.65)

    skip_renders = os.environ.get("SKIP_RENDERS") == "1"
    if not skip_renders:
        render_view((fc.x, fc.y - 0.56, fc.z + 0.01), fc, os.path.join(OUT_RENDER_DIR, f"{cid}_face_front.png"), lens=75.0, res=(380, 380), samples=14)
        render_view((fc.x + 0.37, fc.y - 0.44, fc.z + 0.02), fc, os.path.join(OUT_RENDER_DIR, f"{cid}_face_34.png"), lens=75.0, res=(380, 380), samples=14)
        render_view((fc.x + 0.56, fc.y + 0.02, fc.z + 0.01), fc, os.path.join(OUT_RENDER_DIR, f"{cid}_face_side.png"), lens=75.0, res=(380, 380), samples=14)

    # 5. Apply death-moment facial expression + restrained forensic wound sculpt
    for rel, w in cfg.get("death_expr", []):
        apply_target(human, rel, w)

    # Recompute unmasked coords including death expression for wound accuracy
    for m, _ in mask_states:
        m.show_viewport = False
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    eobj = human.evaluated_get(deps)
    em = eobj.to_mesh()
    wcoords = [v.co.copy() for v in em.vertices]
    eobj.to_mesh_clear()
    for m, st in mask_states:
        m.show_viewport = st
    bpy.context.view_layer.update()

    if cfg.get("body_wound"):
        sk = human.shape_key_add(name="ForensicWound", from_mix=False)
        mesh = human.data
        w_idx = len(mesh.materials)
        mesh.materials.append(mat_wound)
        s_idx = len(mesh.materials)
        mesh.materials.append(mat_stain)
        kind = cfg["body_wound"]
        if kind == "zhou_forehead":
            center = Vector((-0.025, -0.095, max_z - 0.064))
            rx, rz = 0.040, 0.028
            for i, c in enumerate(wcoords):
                if c.y > -0.045 or c.z < max_z - 0.12:
                    continue
                dx = (c.x - center.x) / rx
                dz = (c.z - center.z) / rz
                r2 = dx * dx + dz * dz
                if r2 < 1.0:
                    fall = (1.0 - r2) ** 1.3
                    sk.data[i].co.y += 0.016 * fall
                    sk.data[i].co.z -= 0.003 * fall
                elif r2 < 1.35:
                    rim = math.sin(((r2 - 1.0) / 0.35) * math.pi)
                    sk.data[i].co.y -= 0.002 * rim
            for p in mesh.polygons:
                c = sum((wcoords[vi] for vi in p.vertices), Vector()) / len(p.vertices)
                if c.y > -0.045 or c.z < max_z - 0.14:
                    continue
                dx = (c.x - center.x) / (rx * 0.88)
                dz = (c.z - center.z) / (rz * 0.84)
                if dx * dx + dz * dz < 1.0:
                    p.material_index = w_idx
                elif (dx * 0.72) ** 2 + ((c.z - (center.z - 0.022)) / 0.046) ** 2 < 1.0 and c.x < 0.012:
                    if math.sin(c.x * 165.0 + c.z * 90.0) > 0.25:
                        p.material_index = s_idx
        elif kind == "li_hemoptysis":
            mc = Vector((0.003, -0.106, max_z - 0.168))
            for p in mesh.polygons:
                c = sum((wcoords[vi] for vi in p.vertices), Vector()) / len(p.vertices)
                if c.y > -0.068:
                    continue
                dx = (c.x - mc.x) / 0.032
                dz = (c.z - (mc.z - 0.018)) / 0.035
                n = 0.25 * math.sin(c.x * 210.0) * math.cos(c.z * 180.0)
                if dx * dx + dz * dz + n < 0.68 and c.z < mc.z + 0.008:
                    p.material_index = s_idx
        elif kind == "chen_throat":
            neck_z = max_z - 0.230
            for i, c in enumerate(wcoords):
                if c.y > -0.012:
                    continue
                if abs(c.z - neck_z) < 0.017 and abs(c.x) < 0.050:
                    tx = 1.0 - (c.x / 0.050) ** 2
                    tz = max(0.0, 1.0 - abs(c.z - neck_z) / 0.010)
                    if tz > 0:
                        sk.data[i].co.y += 0.0145 * tx * (tz ** 0.85)
                    else:
                        sz = 1.0 if c.z >= neck_z else -1.0
                        sk.data[i].co.y -= 0.0028 * tx
                        sk.data[i].co.z += sz * 0.0018 * tx
            for p in mesh.polygons:
                c = sum((wcoords[vi] for vi in p.vertices), Vector()) / len(p.vertices)
                if c.y > -0.010:
                    continue
                tx = 1.0 - (c.x / 0.048) ** 2
                if tx > 0 and abs(c.z - neck_z) < 0.0105 * (0.4 + 0.6 * tx):
                    p.material_index = w_idx
                elif abs(c.x) < 0.046 and neck_z - 0.075 < c.z < neck_z - 0.008:
                    p.material_index = s_idx
        sk.value = 1.0

    # Bake skin diffuse luminance (wrinkles & brows) into vertex color `Col` for compact GLB export
    bake_skin_tex_to_vertex_color(
        human,
        os.path.join(MPFB_USER_DATA, "skins", "old_asian_male", "old_lightskinned_male_diffuse2.png"),
    )

    # 6. Pose skeleton into exact death-moment sculpture
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="POSE")
    anchors = cfg["pose_fn"](rig)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()

    # 7. Render death-moment pose proofs with balanced dramatic lighting & placeholder reference props
    for lo in (key_l, rim_l, fill_l):
        bpy.data.objects.remove(lo, do_unlink=True)

    temp_props = []
    bpy.ops.mesh.primitive_plane_add(size=5.0, location=(0, 0, 0))
    floor = bpy.context.active_object
    assign_single_mat(floor, make_mat("mat_prop", color_override=(0.18, 0.19, 0.21), roughness_override=0.92))
    temp_props.append(floor)

    if cid == "zhou" and not skip_renders:
        hd = Vector(anchors["head_bl"])
        towel = add_preview_box("tmp_towel", (hd.x, hd.y + 0.04, 0.018), (0.28, 0.25, 0.036), mat=make_mat("mat_shirt", color_override=(0.56, 0.56, 0.54)))
        # Whetstone just touching / released into forehead!
        st_p = Vector(anchors["stone_bl"])
        stone = add_preview_box("tmp_stone", st_p, (0.23, 0.105, 0.082), rot_euler=(0.12, -0.18, 0.08), mat=make_mat("mat_prop", color_override=(0.48, 0.48, 0.46)))
        temp_props.extend([towel, stone])
        add_light("Key", "AREA", (1.25, -0.45, 1.45), (0, 0.05, 0.25), energy=55.0, size=0.45)
        add_light("Rim", "AREA", (-1.15, 0.95, 0.85), (0, 0.25, 0.25), energy=36.0, size=0.40)
        # Shot A: FULL SUPINE BODY 3/4 view (shows full figure flat on floor + BOTH raised releasing arms!)
        render_view((1.55, -0.95, 1.15), (0.0, 0.06, 0.24), os.path.join(OUT_RENDER_DIR, f"{cid}_pose_a.png"), lens=36.0, res=(480, 380), samples=14)
        # Shot B: UNOBSTRUCTED HEAD-SIDE CLOSEUP on towel + forehead impact + whetstone + BOTH open hands!
        render_view((0.62, 0.96, 0.70), (0.0, 0.56, 0.25), os.path.join(OUT_RENDER_DIR, f"{cid}_pose_b.png"), lens=38.0, res=(480, 380), samples=14)

    elif cid == "li" and not skip_renders:
        stool = add_preview_box("tmp_stool", (0, 0.03, 0.175), (0.34, 0.28, 0.35), mat=make_mat("mat_prop", color_override=(0.14, 0.14, 0.14)))
        stove = add_preview_cyl("tmp_stove", (0.0, -0.42, 0.165), 0.115, 0.33, mat=make_mat("mat_prop", color_override=(0.07, 0.07, 0.07)))
        temp_props.extend([stool, stove])
        # Dramatic LOW UPLIGHT from dying honeycomb coal stove between his cloth shoes!
        add_light("StoveUp", "POINT", (0.0, -0.40, 0.42), energy=20.0, size=0.10)
        add_light("Rim", "AREA", (-0.95, 0.72, 1.40), (0, -0.08, 0.72), energy=28.0, size=0.42)
        add_light("Fill", "AREA", (0.95, -0.95, 1.10), (0, -0.10, 0.68), energy=10.0, size=0.65)
        render_view((0.74, -1.48, 0.92), (0.0, -0.12, 0.56), os.path.join(OUT_RENDER_DIR, f"{cid}_pose_a.png"), lens=40.0, res=(480, 380), samples=14)
        render_view((-1.05, -0.78, 0.95), (0.0, -0.10, 0.62), os.path.join(OUT_RENDER_DIR, f"{cid}_pose_b.png"), lens=42.0, res=(480, 380), samples=14)

    elif cid == "chen" and not skip_renders:
        crate = add_preview_box("tmp_crate", (0.0, 0.48, 0.37), (0.78, 0.50, 0.74), mat=make_mat("mat_prop", color_override=(0.24, 0.23, 0.21)))
        rh = Vector(anchors["razor_hand_bl"])
        razor_blade = add_preview_box("tmp_razor", (rh.x + 0.015, rh.y - 0.048, rh.z - 0.012), (0.105, 0.024, 0.004), rot_euler=(0.18, 0.12, 0.72), mat=make_mat("mat_shirt", color_override=(0.92, 0.92, 0.94)))
        razor_handle = add_preview_box("tmp_razor_h", (rh.x - 0.048, rh.y + 0.004, rh.z + 0.026), (0.112, 0.018, 0.009), rot_euler=(0.24, -0.38, 0.45), mat=make_mat("mat_shoes", color_override=(0.02, 0.02, 0.025)))
        temp_props.extend([crate, razor_blade, razor_handle])
        add_light("Bulb", "POINT", (0.24, -0.62, 1.72), energy=58.0, size=0.12)
        add_light("Rim", "AREA", (-1.15, 0.08, 0.92), (-0.14, -0.32, 0.30), energy=28.0, size=0.45)
        # Shot A: FRONT SHOCK (head thrown back exposing slit throat against wooden crate)
        render_view((0.20, -1.52, 0.88), (0.0, -0.05, 0.50), os.path.join(OUT_RENDER_DIR, f"{cid}_pose_a.png"), lens=40.0, res=(480, 380), samples=14)
        # Shot B: RIGHT-SIDE 90° REVEAL (right hand wiping #5 black-horn razor on cotton trouser thigh!)
        render_view((-1.02, -0.72, 0.58), (-0.14, -0.34, 0.25), os.path.join(OUT_RENDER_DIR, f"{cid}_pose_b.png"), lens=50.0, res=(480, 380), samples=14)

    for o in temp_props:
        bpy.data.objects.remove(o, do_unlink=True)

    # 8. Export clean static GLB (+ high-res sculpted cloth folds for all 3 chars & feathered blood shell for Li/Chen!)
    export_suit = suit_obj
    if suit_obj is not None:
        sb = cfg.get("suit_blood")
        blood_raw = os.path.join(OUT_RAW_DIR, f"char_{cid}_blood.glb") if sb in ("chen_feathered", "li_feathered") else None
        export_suit = refine_posed_suit_and_blood(cid, suit_obj, rig, anchors, mat_stain, blood_raw)
        bpy.data.objects.remove(suit_obj, do_unlink=True)
    parts = [p for p in (human, eyes_obj, brows_obj, teeth_obj, hair_obj, export_suit, shoes_obj) if p is not None]
    raw_glb = os.path.join(OUT_RAW_DIR, f"char_{cid}.glb")
    finalize_and_export(parts, raw_glb, target_tris=cfg.get("target_tris", 12000))

    three_anchors = {}
    for k, v in anchors.items():
        three_anchors[k[:-3] if k.endswith("_bl") else k] = blender_to_three_vec(Vector(v)) if k.endswith("_bl") else v
    return three_anchors


# ==============================================================================
# POSE FUNCTIONS (Blender Z-up: rest character faces -Y, +X = LEFT, -X = RIGHT)
# ==============================================================================

def pose_zhou(rig):
    """Old Zhou: flat supine on back on floor, head on towel, BOTH ARMS RAISED just releasing whetstone!"""
    rig.rotation_euler = Euler((math.radians(-90.0), 0.0, 0.0), "XYZ")
    rig.location = Vector((0.0, -0.82, 0.135))
    bpy.context.view_layer.update()

    # Keep torso straight & flat along +Y; head resting slightly lifted on 4-folded towel
    aim_bone(rig, "spine_01", (0.0, 1.0, 0.02))
    aim_bone(rig, "spine_02", (0.0, 1.0, 0.00))
    aim_bone(rig, "spine_03", (0.0, 1.0, 0.04))
    aim_bone(rig, "neck_01",  (0.0, 0.95, 0.30))
    aim_bone(rig, "head",     (-0.03, 0.96, 0.26))

    # Legs flat along -Y, relaxed slight outward splay
    aim_bone(rig, "thigh_l", (0.14, -0.99, -0.02))
    aim_bone(rig, "calf_l",  (0.09, -0.99, -0.04))
    aim_bone(rig, "foot_l",  (0.26, -0.34, 0.90))

    aim_bone(rig, "thigh_r", (-0.12, -0.99, -0.02))
    aim_bone(rig, "calf_r",  (-0.08, -0.99, -0.04))
    aim_bone(rig, "foot_r",  (-0.24, -0.34, 0.90))

    # BOTH ARMS RAISED HIGH OVER HEAD/FOREHEAD — palms inward ~30cm apart, fingers just opened!
    aim_bone(rig, "clavicle_l", (0.92, 0.22, 0.32))
    aim_bone(rig, "upperarm_l", (0.30, 0.34, 0.89), roll_deg=-22.0)
    aim_bone(rig, "lowerarm_l", (-0.08, 0.36, 0.93), roll_deg=-10.0)
    aim_bone(rig, "hand_l",     (-0.14, 0.24, 0.96))
    curl_fingers(rig, "l", curl_deg=12.0, thumb_curl_deg=8.0, spread_deg=11.0)

    aim_bone(rig, "clavicle_r", (-0.92, 0.22, 0.32))
    aim_bone(rig, "upperarm_r", (-0.30, 0.34, 0.89), roll_deg=22.0)
    aim_bone(rig, "lowerarm_r", (0.08, 0.36, 0.93), roll_deg=10.0)
    aim_bone(rig, "hand_r",     (0.14, 0.24, 0.96))
    curl_fingers(rig, "r", curl_deg=12.0, thumb_curl_deg=8.0, spread_deg=11.0)

    # Seat lowest torso/buttock close to z = 0
    bpy.context.view_layer.update()
    hd = bone_world_pos(rig, "head", tail=False)
    lh = bone_world_pos(rig, "hand_l", tail=True)
    rh = bone_world_pos(rig, "hand_r", tail=True)
    return {
        "head_bl": list(hd),
        "forehead_impact_bl": [hd.x - 0.02, hd.y + 0.07, hd.z + 0.115],
        # Whetstone right at forehead impact (frozen 0.01s crash!), hands hovering above where he released it!
        "stone_bl": [hd.x - 0.02, hd.y + 0.085, hd.z + 0.145],
        "towel_bl": [hd.x, hd.y + 0.04, 0.018],
        "hand_l_bl": list(lh),
        "hand_r_bl": list(rh),
    }


def pose_li(rig):
    """Old Li: seated deeply hunched on low wooden stool, neck tilted sideways coughing black blood over stove."""
    rig.rotation_euler = Euler((0.0, 0.0, 0.0), "XYZ")
    rig.location = Vector((0.0, 0.04, -0.44))
    bpy.context.view_layer.update()

    aim_bone(rig, "spine_01", (0.02, -0.20, 0.98))
    aim_bone(rig, "spine_02", (0.04, -0.38, 0.92))
    aim_bone(rig, "spine_03", (0.05, -0.52, 0.85))
    aim_bone(rig, "neck_01",  (-0.28, -0.74, 0.60))
    aim_bone(rig, "head",     (-0.44, -0.68, 0.58), roll_deg=18.0)

    # Knees wide apart framing the honeycomb coal stove between his feet
    aim_bone(rig, "thigh_l", (0.34, -0.92, -0.14))
    aim_bone(rig, "calf_l",  (0.06, -0.08, -0.99))
    aim_bone(rig, "foot_l",  (0.24, -0.97, -0.02))

    aim_bone(rig, "thigh_r", (-0.34, -0.92, -0.14))
    aim_bone(rig, "calf_r",  (-0.06, -0.08, -0.99))
    aim_bone(rig, "foot_r",  (-0.24, -0.97, -0.02))

    # Left hand drooping heavily down onto left knee
    aim_bone(rig, "clavicle_l", (0.94, -0.24, -0.22))
    sh_l = bone_world_pos(rig, "upperarm_l", tail=False)
    knee_l = bone_world_pos(rig, "calf_l", tail=False) + Vector((0.02, 0.02, 0.055))
    el_l_tgt = sh_l + Vector((0.12, -0.10, -0.22))
    aim_bone(rig, "upperarm_l", el_l_tgt - sh_l)
    el_l = bone_world_pos(rig, "lowerarm_l", tail=False)
    aim_bone(rig, "lowerarm_l", knee_l - el_l)
    aim_bone(rig, "hand_l",     (-0.18, -0.82, -0.54))
    curl_fingers(rig, "l", curl_deg=34.0, thumb_curl_deg=20.0)

    # Right arm drawn toward unbuttoned coughing chest (convulsive grip)
    aim_bone(rig, "clavicle_r", (-0.92, -0.30, -0.24))
    aim_bone(rig, "upperarm_r", (-0.22, -0.52, -0.82))
    aim_bone(rig, "lowerarm_r", (0.62, -0.68, 0.39))
    aim_bone(rig, "hand_r",     (0.68, -0.45, 0.58))
    curl_fingers(rig, "r", curl_deg=48.0, thumb_curl_deg=28.0)

    bpy.context.view_layer.update()
    fl = bone_world_pos(rig, "foot_l", tail=True)
    fr = bone_world_pos(rig, "foot_r", tail=True)
    rig.location.z -= (min(fl.z, fr.z) - 0.025)
    bpy.context.view_layer.update()

    hd = bone_world_pos(rig, "head", tail=False)
    return {
        "head_bl": list(hd),
        "mouth_spray_bl": [hd.x - 0.05, hd.y - 0.14, hd.z - 0.03],
        "stool_bl": [0.0, 0.03, 0.175],
        "stove_bl": [0.0, -0.42, 0.0],
    }


def pose_chen(rig):
    """Old Chen: slumped sitting leaning back against wooden crate; right hand wiping razor on RIGHT thigh!"""
    rig.rotation_euler = Euler((0.0, 0.0, 0.0), "XYZ")
    rig.location = Vector((0.0, 0.02, -0.74))
    bpy.context.view_layer.update()

    aim_bone(rig, "pelvis",   (0.0, 0.24, 0.97))
    aim_bone(rig, "spine_01", (0.0, 0.38, 0.92))
    aim_bone(rig, "spine_02", (-0.02, 0.48, 0.88))
    aim_bone(rig, "spine_03", (-0.04, 0.55, 0.83))
    aim_bone(rig, "neck_01",  (0.05, 0.72, 0.69))
    aim_bone(rig, "head",     (0.09, 0.84, 0.53), roll_deg=-8.0)

    # Legs seated on floor splayed forward; RIGHT thigh slightly lifted for clean wiping visibility!
    aim_bone(rig, "thigh_l", (0.34, -0.93, 0.12))
    aim_bone(rig, "calf_l",  (0.16, -0.95, -0.26))
    aim_bone(rig, "foot_l",  (0.32, -0.40, 0.86))

    aim_bone(rig, "thigh_r", (-0.28, -0.91, 0.30))
    aim_bone(rig, "calf_r",  (-0.14, -0.80, -0.58))
    aim_bone(rig, "foot_r",  (-0.22, -0.55, 0.80))

    # Left arm slumped limp down at left side
    aim_bone(rig, "clavicle_l", (0.94, 0.14, -0.30))
    aim_bone(rig, "upperarm_l", (0.46, 0.06, -0.88))
    aim_bone(rig, "lowerarm_l", (0.28, -0.56, -0.78))
    aim_bone(rig, "hand_l",     (0.18, -0.76, -0.62))
    curl_fingers(rig, "l", curl_deg=22.0, thumb_curl_deg=14.0)

    # RIGHT HAND reaching onto outer-top middle of RIGHT cotton trouser thigh (90° twist reveal!)
    bpy.context.view_layer.update()
    th_h = bone_world_pos(rig, "thigh_r", tail=False)
    th_t = bone_world_pos(rig, "thigh_r", tail=True)
    wipe_pt = th_h.lerp(th_t, 0.65) + Vector((-0.032, -0.015, 0.106))

    aim_bone(rig, "clavicle_r", (-0.90, -0.24, -0.32))
    sh_r = bone_world_pos(rig, "upperarm_r", tail=False)
    elbow_tgt = Vector((sh_r.x - 0.145, sh_r.y - 0.115, sh_r.z - 0.195))
    aim_bone(rig, "upperarm_r", elbow_tgt - sh_r, roll_deg=12.0)
    el_r = bone_world_pos(rig, "lowerarm_r", tail=False)
    aim_bone(rig, "lowerarm_r", wipe_pt - el_r, roll_deg=-24.0)
    aim_bone(rig, "hand_r",     Vector((0.18, -0.88, -0.40)), roll_deg=-14.0)
    curl_fingers(rig, "r", curl_deg=44.0, thumb_curl_deg=32.0, spread_deg=5.0)

    bpy.context.view_layer.update()
    fl = bone_world_pos(rig, "foot_l", tail=True)
    fr = bone_world_pos(rig, "foot_r", tail=True)
    pel = bone_world_pos(rig, "pelvis", tail=False)
    rig.location.z -= (min(fl.z, fr.z, pel.z - 0.09) - 0.03)
    bpy.context.view_layer.update()

    neck_p = bone_world_pos(rig, "neck_01", tail=False)
    rh = bone_world_pos(rig, "hand_r", tail=True)
    th_mid = bone_world_pos(rig, "thigh_r", tail=False).lerp(bone_world_pos(rig, "thigh_r", tail=True), 0.56)
    return {
        "head_bl": list(bone_world_pos(rig, "head", tail=False)),
        "throat_bl": [neck_p.x, neck_p.y - 0.06, neck_p.z + 0.03],
        "razor_hand_bl": list(rh),
        "thigh_wipe_bl": list(th_mid + Vector((-0.02, 0.0, 0.06))),
        "crate_bl": [0.0, 0.48, 0.37],
    }


CHARACTERS = [
    {
        "id": "zhou",
        "cn": "剃头匠老周 (~72岁)",
        "macro": {
            "african": 0.0, "caucasian": 0.0, "asian": 1.0,
            "gender": 1.0, "age": 0.96,
            "weight": 0.16, "muscle": 0.24, "height": 0.42,
        },
        "targets": [
            ("head/head-age-incr.target.gz", 0.68),
            ("head/head-fat-decr.target.gz", 0.52),
            ("head/head-oval.target.gz", 0.46),
            ("forehead/forehead-temple-decr.target.gz", 0.48),
            ("cheek/l-cheek-bones-incr.target.gz", 0.52),
            ("cheek/r-cheek-bones-incr.target.gz", 0.52),
            ("cheek/l-cheek-volume-decr.target.gz", 0.48),
            ("cheek/r-cheek-volume-decr.target.gz", 0.48),
            ("eyes/l-eye-bag-incr.target.gz", 0.72),
            ("eyes/r-eye-bag-incr.target.gz", 0.72),
            ("eyes/l-eye-epicanthus-in.target.gz", 0.65),
            ("eyes/r-eye-epicanthus-in.target.gz", 0.65),
            ("nose/nose-scale-depth-decr.target.gz", 0.35),
            ("nose/nose-point-down.target.gz", 0.26),
            ("mouth/mouth-laugh-lines-in.target.gz", 0.68),
            ("mouth/mouth-angles-down.target.gz", 0.45),
            ("mouth/mouth-lowerlip-volume-decr.target.gz", 0.42),
            ("chin/chin-width-decr.target.gz", 0.22),
            ("neck/measure-neck-circ-decr.target.gz", 0.42),
        ],
        "death_expr": [
            ("expression/units/asian/eye-left-closure.target.gz", 1.0),
            ("expression/units/asian/eye-right-closure.target.gz", 1.0),
            ("expression/units/asian/eyebrows-left-inner-up.target.gz", 0.42),
            ("expression/units/asian/eyebrows-right-inner-up.target.gz", 0.42),
            ("expression/units/asian/mouth-compression.target.gz", 0.52),
        ],
        "include_teeth": False,
        "brow_thick": 0.0040,
        "brow_drop": 0.0042,
        "brow_rgb": (0.045, 0.045, 0.048),
        "hair_file": "short01.mhclo",
        "hair_style": "neat_crop",
        "hair_recede": 0.015,
        "hair_rgb": (0.060, 0.062, 0.068),  # linear dark iron-grey neat barber crop
        "suit_file": "male_casualsuit01.mhclo",
        "is_jacket_suit": False,
        "belt_z": 0.85,
        "padding": {"thickness_m": 0.0045, "quilt_amp": 0.0014, "quilt_freq": 10.0, "waist_z": 0.80},
        "shirt_rgb": (0.28, 0.29, 0.30),
        "pants_rgb": (0.048, 0.050, 0.056),
        "shoes_file": "shoes04.mhclo",
        "body_wound": "zhou_forehead",
        "suit_blood": None,
        "pose_fn": pose_zhou,
        "target_tris": 23500,
    },
    {
        "id": "li",
        "cn": "磨刀匠老李 (~76岁)",
        "macro": {
            "african": 0.0, "caucasian": 0.0, "asian": 1.0,
            "gender": 1.0, "age": 1.0,
            "weight": 0.06, "muscle": 0.16, "height": 0.34,
        },
        "targets": [
            ("head/head-age-incr.target.gz", 0.88),
            ("head/head-fat-decr.target.gz", 0.68),
            ("head/head-diamond.target.gz", 0.36),
            ("forehead/forehead-temple-decr.target.gz", 0.64),
            ("cheek/l-cheek-bones-incr.target.gz", 0.68),
            ("cheek/r-cheek-bones-incr.target.gz", 0.68),
            ("cheek/l-cheek-volume-decr.target.gz", 0.56),
            ("cheek/r-cheek-volume-decr.target.gz", 0.56),
            ("eyes/l-eye-bag-incr.target.gz", 0.88),
            ("eyes/r-eye-bag-incr.target.gz", 0.88),
            ("eyes/l-eye-push1-in.target.gz", 0.44),
            ("eyes/r-eye-push1-in.target.gz", 0.44),
            ("eyes/l-eye-epicanthus-in.target.gz", 0.72),
            ("eyes/r-eye-epicanthus-in.target.gz", 0.72),
            ("nose/nose-nostrils-width-incr.target.gz", 0.40),
            ("nose/nose-scale-depth-decr.target.gz", 0.44),
            ("mouth/mouth-laugh-lines-in.target.gz", 0.80),
            ("mouth/mouth-angles-down.target.gz", 0.68),
            ("mouth/mouth-lowerlip-volume-decr.target.gz", 0.55),
            ("chin/chin-triangle.target.gz", 0.32),
            ("neck/measure-neck-circ-decr.target.gz", 0.62),
        ],
        "death_expr": [
            ("expression/units/asian/eye-left-closure.target.gz", 0.92),
            ("expression/units/asian/eye-right-closure.target.gz", 0.92),
            ("expression/units/asian/eyebrows-left-down.target.gz", 0.48),
            ("expression/units/asian/eyebrows-right-down.target.gz", 0.48),
            ("expression/units/asian/mouth-open.target.gz", 0.54),
            ("expression/units/asian/mouth-depression.target.gz", 0.45),
            ("expression/units/asian/neck-platysma.target.gz", 0.62),
        ],
        "include_teeth": True,
        "brow_thick": 0.0036,
        "brow_drop": 0.0062,  # tired drooping outer brow tail for frail 76yo sharpener
        "brow_rgb": (0.080, 0.080, 0.082),
        "hair_file": "short04.mhclo",
        "hair_style": "thin_swept",
        "hair_recede": 0.022,
        "hair_rgb": (0.115, 0.115, 0.120),  # linear sparse steel-grey swept hair
        "suit_file": "male_casualsuit05.mhclo",
        "is_jacket_suit": True,
        "belt_z": 0.80,
        "padding": {"thickness_m": 0.010, "quilt_amp": 0.0034, "quilt_freq": 15.0, "waist_z": 0.73, "open_chest": True},
        "coat_rgb": (0.042, 0.042, 0.040),
        "shirt_rgb": (0.24, 0.23, 0.21),
        "pants_rgb": (0.085, 0.082, 0.082),
        "shoes_file": "shoes02.mhclo",
        "body_wound": "li_hemoptysis",
        "suit_blood": "li_feathered",
        "pose_fn": pose_li,
        "target_tris": 23000,
    },
    {
        "id": "chen",
        "cn": "卖煤老陈 (~68岁)",
        "macro": {
            "african": 0.0, "caucasian": 0.0, "asian": 1.0,
            "gender": 1.0, "age": 0.90,
            "weight": 0.34, "muscle": 0.42, "height": 0.52,
        },
        "targets": [
            ("head/head-age-incr.target.gz", 0.64),
            ("head/head-square.target.gz", 0.62),
            ("head/head-fat-decr.target.gz", 0.26),
            ("forehead/forehead-scale-vert-decr.target.gz", 0.22),
            ("cheek/l-cheek-bones-incr.target.gz", 0.66),
            ("cheek/r-cheek-bones-incr.target.gz", 0.66),
            ("cheek/l-cheek-volume-decr.target.gz", 0.28),
            ("cheek/r-cheek-volume-decr.target.gz", 0.28),
            ("chin/chin-width-incr.target.gz", 0.56),
            ("chin/chin-bones-incr.target.gz", 0.54),
            ("eyes/l-eye-bag-incr.target.gz", 0.72),
            ("eyes/r-eye-bag-incr.target.gz", 0.72),
            ("eyes/l-eye-epicanthus-in.target.gz", 0.70),
            ("eyes/r-eye-epicanthus-in.target.gz", 0.70),
            ("nose/nose-scale-horiz-incr.target.gz", 0.55),
            ("nose/nose-point-width-incr.target.gz", 0.48),
            ("nose/nose-scale-depth-decr.target.gz", 0.42),
            ("mouth/mouth-laugh-lines-in.target.gz", 0.74),
            ("mouth/mouth-angles-down.target.gz", 0.56),
            ("eyebrows/eyebrows-trans-down.target.gz", 0.48),
        ],
        "death_expr": [
            ("expression/units/asian/eye-left-closure.target.gz", 0.96),
            ("expression/units/asian/eye-right-closure.target.gz", 0.96),
            ("expression/units/asian/eyebrows-left-down.target.gz", 0.62),
            ("expression/units/asian/eyebrows-right-down.target.gz", 0.62),
            ("expression/units/asian/mouth-open.target.gz", 0.36),
            ("expression/units/asian/neck-platysma.target.gz", 0.78),
        ],
        "include_teeth": True,
        "brow_thick": 0.0052,
        "brow_drop": 0.0022,  # thick stern flat brow for resolute square-jawed coal seller
        "brow_rgb": (0.022, 0.022, 0.024),
        "hair_file": "short02.mhclo",
        "hair_style": "buzz",
        "hair_recede": 0.010,
        "hair_rgb": (0.026, 0.026, 0.030),  # linear soot-black coarse short buzz hair
        "suit_file": "male_casualsuit05.mhclo",
        "is_jacket_suit": True,
        "belt_z": 0.82,
        "padding": {"thickness_m": 0.012, "quilt_amp": 0.0038, "quilt_freq": 13.0, "waist_z": 0.74, "open_chest": False},
        "coat_rgb": (0.024, 0.024, 0.026),
        "shirt_rgb": (0.14, 0.14, 0.15),
        "pants_rgb": (0.17, 0.17, 0.185),  # coarse slate-grey cotton trousers -> high contrast with blood wipe!
        "shoes_file": "shoes03.mhclo",
        "body_wound": "chen_throat",
        "suit_blood": "chen_feathered",
        "pose_fn": pose_chen,
        "target_tris": 24500,
    },
]


def main():
    only = os.environ.get("ONLY_CHAR", "").strip()
    anchors_path = os.path.join(OUT_GLB_DIR, "char_anchors.json")
    all_anchors = {}
    if only and os.path.exists(anchors_path):
        with open(anchors_path, "r", encoding="utf-8") as f:
            all_anchors = json.load(f)
    for cfg in CHARACTERS:
        if only and cfg["id"] != only:
            continue
        all_anchors[cfg["id"]] = build_character(cfg)
    with open(anchors_path, "w", encoding="utf-8") as f:
        json.dump(all_anchors, f, indent=2, ensure_ascii=False)
    print(f"\nCHARACTER BUILD DONE (only={only or 'ALL'})! Anchors saved to {anchors_path}")


if __name__ == "__main__":
    main()
