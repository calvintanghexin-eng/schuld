#!/usr/bin/env python3
"""
《送终 · The Last Trade》 — Phase 2 CC0 Props Normalizer & Custom Hard-Surface Builder
Produces:
  1. 21 custom original CC0 northern-Chinese 1980s-90s hard-surface props (whetstone,
     4-folded towel, wooden mercury mirror, 3D spiral barber pole, manual iron clipper,
     corded bakelite electric clipper, 5-slot razor rack w/ empty #5 slot, shaving set,
     #5 black-horn open/closed straight razor, 3 newspaper-wrapped Chinese cleavers w/
     surname UV tags, bare cleaver, 17-hook cleaver rail, wiped-clean sharpening trough,
     sheet-metal honeycomb coal stove w/ ash briquette, enamel spittoon, 3 true 12-hole
     honeycomb coal briquettes, 3-chain hanging iron scale pan, iron coal tongs, sealed
     newspaper-taped wooden window, enamel mug).
  2. Normalized, texture-stripped, crisp-normal versions of verified Poly Haven & Mint.gg
     CC0 realistic props with semantic `mat_*` material names for our 1-bit MRT shader.
  3. Dramatic Cycles AgX proof renders for 审核门禁 #2.

Run via:
  /tmp/tools_3d/blender/blender --background --python-exit-code 1 --python tools/blender/build_props.py
"""

import json
import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

REPO_ROOT = "/home/antigravity/calvintanghexin-eng/schuld"
DL_PH = "/tmp/tools_3d/raw_downloads/polyhaven"
DL_MINT = "/tmp/tools_3d/raw_downloads/mint"
OUT_RAW = "/tmp/tools_3d/raw_props"
OUT_RENDER = "/tmp/tools_3d/prop_renders"
OUT_MANIFEST = os.path.join(REPO_ROOT, "baihui_game", "assets3d", "props_manifest.json")

os.makedirs(OUT_RAW, exist_ok=True)
os.makedirs(OUT_RENDER, exist_ok=True)
os.makedirs(os.path.dirname(OUT_MANIFEST), exist_ok=True)

# Linear-space grayscale & discrete accent palette tuned for Cycles AgX + Phase 3 1-bit shader
MAT_DEF = {
    "mat_wood":         ((0.23, 0.20, 0.16), 0.88, 0.0),
    "mat_wood_dark":    ((0.068, 0.060, 0.052), 0.92, 0.0),
    "mat_metal":        ((0.48, 0.50, 0.52), 0.34, 0.72),
    "mat_metal_dark":   ((0.085, 0.090, 0.096), 0.54, 0.55),
    "mat_blade":        ((0.78, 0.80, 0.84), 0.18, 0.90),
    "mat_horn":         ((0.025, 0.023, 0.026), 0.28, 0.0),
    "mat_stone":        ((0.26, 0.26, 0.24), 0.96, 0.0),
    "mat_ceramic":      ((0.70, 0.70, 0.67), 0.26, 0.0),
    "mat_mirror":       ((0.78, 0.82, 0.85), 0.08, 0.85),
    "mat_glass":        ((0.50, 0.54, 0.56), 0.14, 0.10),
    "mat_paper":        ((0.58, 0.55, 0.48), 0.94, 0.0),
    "mat_tag":          ((0.74, 0.72, 0.65), 0.94, 0.0),
    "mat_twine":        ((0.12, 0.10, 0.075), 0.96, 0.0),
    "mat_fabric":       ((0.36, 0.36, 0.35), 0.96, 0.0),
    "mat_coal":         ((0.028, 0.028, 0.032), 0.88, 0.0),
    "mat_ash":          ((0.56, 0.56, 0.54), 0.98, 0.0),
    "mat_ember":        ((0.92, 0.70, 0.42), 0.75, 0.0),
    "mat_foam":         ((0.86, 0.86, 0.84), 0.92, 0.0),
    "mat_dark_plastic": ((0.034, 0.034, 0.038), 0.36, 0.0),
    "mat_leather":      ((0.048, 0.044, 0.042), 0.46, 0.0),
    "mat_wound":        ((0.20, 0.015, 0.015), 0.32, 0.0),
    "mat_stain":        ((0.25, 0.018, 0.018), 0.44, 0.0),
    "mat_accent_red":   ((0.78, 0.04, 0.04), 0.28, 0.0),
    "mat_accent_blue":  ((0.05, 0.18, 0.84), 0.28, 0.0),
}


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_mat(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    rgb, rough, metal = MAT_DEF.get(name, ((0.35, 0.35, 0.35), 0.7, 0.0))
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if name == "mat_ember" and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (1.0, 0.62, 0.28, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 3.5
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m


def link_obj(name, bm, mat_name=None, smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat_name is not None:
        obj.data.materials.append(get_mat(mat_name))
        for p in obj.data.polygons:
            p.material_index = 0
    if len(mesh.polygons):
        mesh.polygons.foreach_set("use_smooth", [smooth] * len(mesh.polygons))
    mesh.update()
    return obj


def set_sharp_auto_smooth(obj, angle_deg=38.0):
    """Apply smooth shading + crisp EdgeSplit modifier so hard-surface bevels pop in 1-bit normals."""
    mesh = obj.data
    if not len(mesh.polygons):
        return
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    es = obj.modifiers.new("EdgeSplit", "EDGE_SPLIT")
    es.use_edge_angle = True
    es.split_angle = math.radians(angle_deg)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=es.name)


def bm_box(bm, size, center=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, segs=1, mat_idx=0):
    m = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    ms = Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m @ ms)
    verts = ret["verts"]
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
    if bevel > 0.0:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=segs, affect="EDGES", clamp_overlap=True)
    return verts


def bm_cyl(bm, radius1, radius2, depth, segs=20, center=(0, 0, 0), rot=(0, 0, 0), cap_ends=True, mat_idx=0):
    m = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    ret = bmesh.ops.create_cone(
        bm, cap_ends=cap_ends, cap_tris=False, segments=segs,
        radius1=radius1, radius2=radius2, depth=depth, matrix=m
    )
    verts = ret["verts"]
    for f in {f for v in verts for f in v.link_faces}:
        f.material_index = mat_idx
    return verts


def bm_tube_along(bm, pts, r_fn, segs=10, cap=True, mat_idx=0):
    """Sweep a circular tube along a 3D polyline."""
    rings = []
    n = len(pts)
    prev_up = Vector((0, 0, 1))
    for i, p in enumerate(pts):
        p = Vector(p)
        if i == 0:
            tang = (Vector(pts[1]) - p).normalized()
        elif i == n - 1:
            tang = (p - Vector(pts[i - 1])).normalized()
        else:
            tang = (Vector(pts[i + 1]) - Vector(pts[i - 1])).normalized()
        if tang.length < 1e-6:
            tang = Vector((0, 0, 1))
        if abs(tang.dot(prev_up)) > 0.95:
            prev_up = Vector((1, 0, 0)) if abs(tang.x) < 0.8 else Vector((0, 1, 0))
        side = tang.cross(prev_up).normalized()
        up = side.cross(tang).normalized()
        prev_up = up
        r = r_fn(i / float(max(1, n - 1))) if callable(r_fn) else float(r_fn)
        ring = []
        for k in range(segs):
            a = 2.0 * math.pi * k / segs
            co = p + (side * math.cos(a) + up * math.sin(a)) * r
            ring.append(bm.verts.new(co))
        rings.append(ring)
    for i in range(n - 1):
        a, b = rings[i], rings[i + 1]
        for k in range(segs):
            kn = (k + 1) % segs
            f = bm.faces.new((a[k], b[k], b[kn], a[kn]))
            f.material_index = mat_idx
    if cap and len(rings) >= 2:
        f0 = bm.faces.new(rings[0][::-1])
        f0.material_index = mat_idx
        f1 = bm.faces.new(rings[-1])
        f1.material_index = mat_idx
    return rings


def join_and_ground(objs, name, ground_z=True, center_xy=True, auto_smooth_deg=40.0):
    bpy.ops.object.select_all(action="DESELECT")
    valid = [o for o in objs if o is not None and o.type == "MESH" and len(o.data.polygons) > 0]
    for o in valid:
        o.select_set(True)
    bpy.context.view_layer.objects.active = valid[0]
    if len(valid) > 1:
        bpy.ops.object.join()
    merged = bpy.context.active_object
    merged.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Deduplicate material slots sharing same base `mat_*` name
    mat_slots = merged.data.materials
    canon = {}
    remap = {}
    for i, m in enumerate(mat_slots):
        if m is None:
            continue
        base = m.name.split(".")[0]
        if base not in canon:
            canon[base] = (i, get_mat(base))
        remap[i] = canon[base][0]
    for p in merged.data.polygons:
        if p.material_index in remap:
            p.material_index = remap[p.material_index]
    # Compact unused slots (save indices BEFORE materials.clear() because Blender resets them to 0!)
    used = sorted({p.material_index for p in merged.data.polygons})
    old_to_new = {old: ni for ni, old in enumerate(used)}
    new_mats = [get_mat(mat_slots[old].name.split(".")[0]) if mat_slots[old] else get_mat("mat_wood") for old in used]
    new_idx = [old_to_new[p.material_index] for p in merged.data.polygons]
    merged.data.materials.clear()
    for nm in new_mats:
        merged.data.materials.append(nm)
    if new_idx:
        merged.data.polygons.foreach_set("material_index", new_idx)

    # Compute world bbox and recenter XY + ground bottom Z = 0
    vs = [v.co for v in merged.data.vertices]
    min_x, max_x = min(v.x for v in vs), max(v.x for v in vs)
    min_y, max_y = min(v.y for v in vs), max(v.y for v in vs)
    min_z, max_z = min(v.z for v in vs), max(v.z for v in vs)
    dx = -(min_x + max_x) * 0.5 if center_xy else 0.0
    dy = -(min_y + max_y) * 0.5 if center_xy else 0.0
    dz = -min_z if ground_z else 0.0
    if abs(dx) > 1e-6 or abs(dy) > 1e-6 or abs(dz) > 1e-6:
        for v in merged.data.vertices:
            v.co.x += dx
            v.co.y += dy
            v.co.z += dz
        merged.data.update()

    if auto_smooth_deg is not None:
        set_sharp_auto_smooth(merged, auto_smooth_deg)
    return merged


def setup_studio_cycles():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 12
    sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 2
    sc.cycles.diffuse_bounces = 1
    sc.cycles.glossy_bounces = 1
    sc.render.resolution_x = 320
    sc.render.resolution_y = 260
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.view_settings.view_transform = "AgX"
    w = bpy.data.worlds.new("PropWorld")
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.016, 0.018, 0.022, 1.0)
        bg.inputs["Strength"].default_value = 0.25


def add_light(name, kind, loc, target, energy, size):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy
    if kind == "AREA":
        ld.size = size
    lo = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(lo)
    lo.location = Vector(loc)
    lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return lo


def render_prop_proof(obj, out_png, cam_dir=(1.15, -1.35, 0.85), lens=48.0):
    vs = [obj.matrix_world @ v.co for v in obj.data.vertices]
    mn = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
    mx = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    ctr = (mn + mx) * 0.5
    rad = max(0.03, (mx - mn).length * 0.5)

    # Ground disc scaled to prop
    bpy.ops.mesh.primitive_plane_add(size=rad * 12.0, location=(ctr.x, ctr.y, mn.z - 0.0005))
    fl = bpy.context.active_object
    fl.data.materials.append(get_mat("mat_wood_dark"))

    d = Vector(cam_dir).normalized()
    dist = rad * 2.85
    cam_pos = ctr + d * dist

    # Dramatic Rembrandt key + crisp rim scaled by r^2 so tiny razors & big barber chairs expose identically!
    k_pos = ctr + Vector((1.6, -1.1, 1.8)).normalized() * (rad * 3.6)
    r_pos = ctr + Vector((-1.7, 1.3, 1.2)).normalized() * (rad * 3.6)
    f_pos = ctr + Vector((-1.2, -1.6, 0.4)).normalized() * (rad * 3.8)
    l1 = add_light("K", "AREA", k_pos, ctr, energy=115.0 * (rad ** 2), size=rad * 1.1)
    l2 = add_light("R", "AREA", r_pos, ctr, energy=78.0 * (rad ** 2), size=rad * 1.2)
    l3 = add_light("F", "AREA", f_pos, ctr, energy=14.0 * (rad ** 2), size=rad * 2.0)

    cd = bpy.data.cameras.new("C")
    cd.lens = lens
    cd.clip_start = max(0.002, rad * 0.02)
    cd.clip_end = max(20.0, rad * 40.0)
    co = bpy.data.objects.new("C", cd)
    bpy.context.collection.objects.link(co)
    co.location = cam_pos
    co.rotation_euler = (ctr - cam_pos).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = co
    bpy.context.scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)

    for o in (fl, l1, l2, l3, co):
        bpy.data.objects.remove(o, do_unlink=True)


def export_prop(obj, pid, keep_uv=False, target_tris=None, cam_dir=(1.15, -1.35, 0.85), post_edge_split_deg=None):
    # Triangulate cleanly
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(obj.data)
    bm.free()

    raw_tris = len(obj.data.polygons)
    if target_tris and raw_tris > target_tris:
        dec = obj.modifiers.new("Dec", "DECIMATE")
        dec.ratio = max(0.08, target_tris / float(raw_tris))
        dec.use_collapse_triangulate = True
        dec.delimit = {"MATERIAL"}
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=dec.name)

    if post_edge_split_deg is not None:
        set_sharp_auto_smooth(obj, post_edge_split_deg)

    final_tris = len(obj.data.polygons)
    vs = [v.co for v in obj.data.vertices]
    size_xyz = [
        round(max(v.x for v in vs) - min(v.x for v in vs), 4),
        round(max(v.z for v in vs) - min(v.z for v in vs), 4),  # Three.js Y-up height
        round(max(v.y for v in vs) - min(v.y for v in vs), 4),
    ]

    render_prop_proof(obj, os.path.join(OUT_RENDER, f"{pid}.png"), cam_dir=cam_dir)

    out_glb = os.path.join(OUT_RAW, f"{pid}.glb")
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=keep_uv,
        export_vertex_color="NONE",
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=False,
    )
    kb = os.path.getsize(out_glb) / 1024.0
    mats = [m.name for m in obj.data.materials if m]
    print(f"  [PROP] {pid:28s}: {final_tris:5d} tris | {kb:6.1f} KB | size(Three)={size_xyz} | mats={mats}", flush=True)
    return {"id": pid, "tris": final_tris, "raw_kb": round(kb, 1), "size_three": size_xyz, "mats": mats}


# ==============================================================================
# CUSTOM ORIGINAL CC0 NORTHERN-CHINESE HARD-SURFACE PROP BUILDERS
# ==============================================================================

def make_prop_whetstone():
    """S1 HERO: Heavy coarse whetstone (26x11x9cm), worn concave saddle dip, chipped edges, bloodied corner."""
    bm = bmesh.new()
    nx, ny, nz = 18, 9, 7
    lx, ly, lz = 0.255, 0.108, 0.088
    ret = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=8, use_grid_fill=True)
    for v in bm.verts:
        x = v.co.x * lx
        y = v.co.y * ly
        z = (v.co.z + 0.5) * lz
        # Deep worn concave sharpening saddle dip on top face!
        if z > lz * 0.70:
            tx = max(0.0, 1.0 - (x / (lx * 0.44)) ** 2)
            ty = max(0.0, 1.0 - (y / (ly * 0.54)) ** 2)
            saddle = 0.017 * (tx ** 1.35) * (0.65 + 0.35 * ty)
            z -= saddle * ((z - lz * 0.70) / (lz * 0.30))
        # Subtle worn bottom slight bevel & chipped side edges
        edge_dist = max(abs(x) / (lx * 0.5), abs(y) / (ly * 0.5))
        if edge_dist > 0.88:
            chip = 0.0028 * math.sin(x * 78.0 + y * 92.0 + z * 65.0)
            if abs(x - lx * 0.42) < 0.032 and abs(y + ly * 0.36) < 0.025 and z > lz * 0.65:
                # Prominent old chipped corner
                z -= 0.009
                x -= 0.005
            x += math.copysign(min(0.0, chip), x)
            y += math.copysign(min(0.0, chip), y)
        # Coarse stone grit micro-relief
        grit = 0.0009 * math.sin(x * 190.0 + z * 160.0) * math.cos(y * 210.0)
        v.co = Vector((x + grit, y + grit, z + grit * 0.6))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new("prop_whetstone")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("prop_whetstone", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(get_mat("mat_stone"))   # 0
    obj.data.materials.append(get_mat("mat_wound"))   # 1
    obj.data.materials.append(get_mat("mat_stain"))   # 2
    for p in obj.data.polygons:
        c = p.center
        # Lower-front impact edge stained w/ blood (smashing Old Zhou's forehead!)
        dx = (c.x + 0.035) / 0.075
        dy = (c.y + 0.028) / 0.048
        dz = c.z / 0.036
        d2 = dx * dx + dy * dy + dz * dz + 0.25 * math.sin(c.x * 130 + c.y * 110)
        if d2 < 0.85:
            p.material_index = 1
        elif d2 < 1.38 and c.z < 0.052:
            p.material_index = 2
        else:
            p.material_index = 0
    return join_and_ground([obj], "prop_whetstone", auto_smooth_deg=42.0)


def make_prop_towel_folded():
    """S1 HERO: Four-folded thick grey terry towel (29x24x4.4cm) w/ distinct layered lips & head indent."""
    parts = []
    for i in range(4):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=6, use_grid_fill=True)
        w = 0.285 - i * 0.004
        d = 0.238 - i * 0.003
        h = 0.0115
        z0 = i * 0.0102
        for v in bm.verts:
            x = v.co.x * w + math.sin(i * 2.1 + v.co.y * 5.0) * 0.0025
            y = v.co.y * d + math.cos(i * 1.7 + v.co.x * 4.0) * 0.002
            z = z0 + (v.co.z + 0.5) * h
            # Rounded puffy folded cloth rim
            r_edge = max(abs(v.co.x), abs(v.co.y))
            if r_edge > 0.35:
                round_f = max(0.0, 1.0 - ((r_edge - 0.35) / 0.15) ** 2 * 0.45)
                zc = z0 + h * 0.5
                z = zc + (z - zc) * round_f
            # Subtle center head weight depression on upper layers
            r2 = (x / 0.095) ** 2 + (y / 0.088) ** 2
            if r2 < 1.0 and i >= 1:
                z -= 0.0048 * (1.0 - r2) * (i / 3.0)
            v.co = Vector((x, y, z))
        # Alternate subtle connected U-fold bridges on sides
        o = link_obj(f"towel_l{i}", bm, "mat_fabric", smooth=True)
        parts.append(o)
    # Two rounded fold spines on left (-X) and back (+Y) showing 4-fold geometry!
    bm_sp = bmesh.new()
    bm_cyl(bm_sp, 0.0108, 0.0108, 0.236, segs=12, center=(-0.141, 0.0, 0.011), rot=(math.pi / 2, 0, 0))
    bm_cyl(bm_sp, 0.0105, 0.0105, 0.234, segs=12, center=(-0.139, 0.0, 0.031), rot=(math.pi / 2, 0, 0))
    bm_cyl(bm_sp, 0.0145, 0.0145, 0.278, segs=12, center=(0.0, 0.118, 0.021), rot=(0, math.pi / 2, 0))
    parts.append(link_obj("towel_folds", bm_sp, "mat_fabric", smooth=True))
    return join_and_ground(parts, "prop_towel_folded", auto_smooth_deg=55.0)


def make_prop_barber_mirror():
    """S1 (Q3): Old northern Chinese square wood-framed mercury mirror (76x90cm) w/ ledge & brass corners."""
    bm_wood = bmesh.new()
    bm_dark = bmesh.new()
    bm_mir = bmesh.new()
    bm_met = bmesh.new()
    w, h, fw, fd = 0.76, 0.90, 0.058, 0.036
    # Outer beveled wood frame rails
    bm_box(bm_wood, (w, fd, fw), (0, 0, h - fw * 0.5), bevel=0.005, segs=2)
    bm_box(bm_wood, (w, fd, fw), (0, 0, fw * 0.5), bevel=0.005, segs=2)
    bm_box(bm_wood, (fw, fd, h - fw * 2), (-w * 0.5 + fw * 0.5, 0, h * 0.5), bevel=0.005, segs=2)
    bm_box(bm_wood, (fw, fd, h - fw * 2), (w * 0.5 - fw * 0.5, 0, h * 0.5), bevel=0.005, segs=2)
    # Recessed inner dark lip molding for double 1-bit outline crispness!
    iw, ih = w - fw * 2, h - fw * 2
    bm_box(bm_dark, (iw, 0.016, 0.014), (0, -0.006, h - fw - 0.007))
    bm_box(bm_dark, (iw, 0.016, 0.014), (0, -0.006, fw + 0.007))
    bm_box(bm_dark, (0.014, 0.016, ih), (-iw * 0.5 + 0.007, -0.006, h * 0.5))
    bm_box(bm_dark, (0.014, 0.016, ih), (iw * 0.5 - 0.007, -0.006, h * 0.5))
    # Backboard
    bm_box(bm_dark, (w - 0.02, 0.010, h - 0.02), (0, 0.015, h * 0.5))
    # Bottom narrow wooden vanity shelf + two curved/angled brackets
    bm_box(bm_wood, (w + 0.04, 0.14, 0.024), (0, -0.072, 0.012), bevel=0.004)
    for sx in (-0.28, 0.28):
        bm_box(bm_dark, (0.022, 0.10, 0.065), (sx, -0.052, -0.030), rot=(0.35, 0, 0))
    # Mercury mirror glass sheet + subtle diagonal crack ridge near top-right corner
    bm_box(bm_mir, (iw - 0.024, 0.006, ih - 0.024), (0, 0.002, h * 0.5))
    bm_tube_along(bm_dark, [(0.16, -0.003, h - 0.072), (0.24, -0.003, h - 0.145), (0.31, -0.003, h - 0.185)], 0.0018, segs=6)
    # 4 corner brass/iron L-brackets + tiny nails
    for sx in (-1, 1):
        for sz in (0, 1):
            cz = (h - 0.022) if sz else 0.022
            bm_box(bm_met, (0.065, fd + 0.004, 0.018), (sx * (w * 0.5 - 0.032), -0.001, cz), bevel=0.002)
            bm_box(bm_met, (0.018, fd + 0.004, 0.065), (sx * (w * 0.5 - 0.009), -0.001, cz + (-0.024 if sz else 0.024)), bevel=0.002)
    return join_and_ground([
        link_obj("mir_w", bm_wood, "mat_wood"),
        link_obj("mir_d", bm_dark, "mat_wood_dark"),
        link_obj("mir_g", bm_mir, "mat_mirror"),
        link_obj("mir_m", bm_met, "mat_metal"),
    ], "prop_barber_mirror", auto_smooth_deg=35.0)


def make_prop_barber_pole():
    """S1 HERO: Vintage rotating barber pole (Ø14x66cm) w/ TRUE 3D helical red/blue/white spiral stripes!"""
    r = 0.064
    h = 0.44
    segs_a = 36
    segs_z = 30
    bm_s = bmesh.new()
    rings = []
    for iz in range(segs_z + 1):
        t = iz / float(segs_z)
        z = 0.11 + t * h
        ring = []
        for ia in range(segs_a):
            ang = 2.0 * math.pi * ia / segs_a
            # Subtle radial bump between stripe transitions so 1-bit normal edges trace the helix!
            phase = (ia / float(segs_a) + t * 2.2) % 1.0
            stripe_id = int(phase * 4.0) % 4  # 0=red, 1=white, 2=blue, 3=white
            rb = r + (0.0018 if stripe_id in (0, 2) else 0.0)
            ring.append(bm_s.verts.new((rb * math.cos(ang), rb * math.sin(ang), z)))
        rings.append(ring)
    for iz in range(segs_z):
        t = (iz + 0.5) / float(segs_z)
        for ia in range(segs_a):
            ian = (ia + 1) % segs_a
            f = bm_s.faces.new((rings[iz][ia], rings[iz][ian], rings[iz + 1][ian], rings[iz + 1][ia]))
            phase = ((ia + 0.5) / float(segs_a) + t * 2.2) % 1.0
            sid = int(phase * 4.0) % 4
            f.material_index = 1 if sid == 0 else (2 if sid == 2 else 0)
    bmesh.ops.recalc_face_normals(bm_s, faces=bm_s.faces[:])
    m_cyl = bpy.data.meshes.new("bp_helix")
    m_cyl.materials.append(get_mat("mat_ceramic"))      # 0 white
    m_cyl.materials.append(get_mat("mat_accent_red"))   # 1 discrete red
    m_cyl.materials.append(get_mat("mat_accent_blue"))  # 2 discrete blue
    bm_s.to_mesh(m_cyl)
    bm_s.free()
    o_cyl = bpy.data.objects.new("bp_helix", m_cyl)
    bpy.context.collection.objects.link(o_cyl)

    bm_m = bmesh.new()
    bm_md = bmesh.new()
    # Top & bottom chrome dome caps + flanged collars
    for zc, flip in ((0.11, -1), (0.55, 1)):
        bm_cyl(bm_m, 0.076, 0.076, 0.022, segs=24, center=(0, 0, zc))
        bm_cyl(bm_m, 0.070 if flip > 0 else 0.042, 0.042 if flip > 0 else 0.070, 0.048, segs=24, center=(0, 0, zc + flip * 0.034))
        bm_cyl(bm_m, 0.018, 0.010, 0.036, segs=14, center=(0, 0, zc + flip * 0.072))
        # Wall mounting bracket arms pointing +Y toward storefront doorframe
        bm_box(bm_md, (0.024, 0.11, 0.022), (0, 0.088, zc), bevel=0.002)
        bm_box(bm_md, (0.070, 0.014, 0.068), (0, 0.145, zc), bevel=0.003)
    # 3 slim vertical exterior guard rods (adds crisp Obra Dinn wireframe depth!)
    for k in range(3):
        a = math.radians(-150 + k * 60)
        bm_cyl(bm_md, 0.0035, 0.0035, h + 0.01, segs=8, center=(0.073 * math.cos(a), 0.073 * math.sin(a), 0.33))
    return join_and_ground([
        o_cyl,
        link_obj("bp_m", bm_m, "mat_metal"),
        link_obj("bp_md", bm_md, "mat_metal_dark"),
    ], "prop_barber_pole", auto_smooth_deg=36.0)


def make_prop_clipper_manual():
    """S1: Iconic old Chinese manual iron hand-squeeze hair clipper (老式手动铁推子)."""
    bm_b = bmesh.new()
    bm_m = bmesh.new()
    bm_d = bmesh.new()
    # Lower comb-tooth cutter plate (4.8cm wide, 15 crisp teeth!)
    bm_box(bm_b, (0.048, 0.026, 0.004), (0, -0.028, 0.006), bevel=0.0005)
    for i in range(15):
        tx = -0.022 + i * (0.044 / 14.0)
        bm_box(bm_b, (0.0018, 0.014, 0.0026), (tx, -0.046, 0.0055))
    # Upper oscillating serrated blade plate
    bm_box(bm_m, (0.044, 0.020, 0.0035), (0.001, -0.024, 0.0105), bevel=0.0005)
    for i in range(12):
        tx = -0.020 + i * (0.040 / 11.0)
        bm_box(bm_b, (0.0018, 0.011, 0.0020), (tx, -0.038, 0.0102))
    # Central cap housing + tension wingnut!
    bm_cyl(bm_m, 0.015, 0.013, 0.014, segs=16, center=(0, -0.012, 0.017))
    bm_cyl(bm_d, 0.005, 0.005, 0.010, segs=10, center=(0, -0.012, 0.027))
    bm_box(bm_m, (0.022, 0.004, 0.007), (0, -0.012, 0.031), bevel=0.001)
    # Two curved ergonomic chrome squeeze handles radiating back (+Y)
    pts_l = [(-0.008, -0.005, 0.015), (-0.018, 0.022, 0.014), (-0.034, 0.056, 0.012), (-0.042, 0.092, 0.010), (-0.032, 0.114, 0.009)]
    pts_r = [(0.008, -0.005, 0.016), (0.022, 0.024, 0.015), (0.042, 0.058, 0.013), (0.048, 0.092, 0.011), (0.036, 0.114, 0.010)]
    bm_tube_along(bm_m, pts_l, lambda t: 0.0045 + 0.0022 * math.sin(t * math.pi), segs=10)
    bm_tube_along(bm_m, pts_r, lambda t: 0.0045 + 0.0022 * math.sin(t * math.pi), segs=10)
    # Leaf/coil return spring between inner handles
    bm_tube_along(bm_d, [(-0.022, 0.036, 0.013), (0.0, 0.048, 0.014), (0.025, 0.036, 0.013)], 0.0022, segs=8)
    return join_and_ground([
        link_obj("cm_b", bm_b, "mat_blade"),
        link_obj("cm_m", bm_m, "mat_metal"),
        link_obj("cm_d", bm_d, "mat_metal_dark"),
    ], "prop_clipper_manual", auto_smooth_deg=35.0)


def make_prop_clipper_electric():
    """S1: Vintage 1980s corded black bakelite electric clipper (老式电推子) + coiled wire."""
    bm_p = bmesh.new()
    bm_b = bmesh.new()
    bm_m = bmesh.new()
    # Tapered ribbed bakelite body
    body_pts = [(0, -0.052, 0.020), (0, -0.018, 0.023), (0, 0.025, 0.024), (0, 0.068, 0.021), (0, 0.094, 0.017)]
    bm_tube_along(bm_p, body_pts, lambda t: 0.018 + 0.006 * math.sin(t * math.pi), segs=14)
    # Flatten bottom slightly & add chrome side screw / toggle switch / top logo strip
    for v in bm_p.verts:
        if v.co.z < 0.006:
            v.co.z = 0.006 + (v.co.z - 0.006) * 0.2
    bm_box(bm_m, (0.008, 0.016, 0.008), (-0.024, 0.002, 0.023), bevel=0.001)  # thumb switch
    bm_box(bm_m, (0.014, 0.072, 0.004), (0, 0.022, 0.044), bevel=0.001)       # top steel plate
    # Metal cutting head + serrated comb teeth
    bm_box(bm_b, (0.046, 0.024, 0.009), (0, -0.062, 0.012), rot=(0.24, 0, 0), bevel=0.001)
    for i in range(13):
        tx = -0.021 + i * (0.042 / 12.0)
        bm_box(bm_b, (0.0018, 0.011, 0.003), (tx, -0.077, 0.009))
    # Rear strain relief + coiled cloth power cord resting beside it
    bm_cyl(bm_m, 0.006, 0.004, 0.022, segs=10, center=(0, 0.104, 0.015), rot=(math.pi / 2, 0, 0))
    cord = []
    for i in range(28):
        t = i / 27.0
        a = t * math.pi * 2.5
        rad = 0.045 + 0.018 * t
        cord.append((0.055 + rad * math.cos(a - 2.1), 0.115 + rad * math.sin(a - 2.1) + 0.045 * t, 0.0045))
    cord[0] = (0.0, 0.113, 0.014)
    cord[1] = (0.012, 0.132, 0.007)
    bm_tube_along(bm_p, cord, 0.0032, segs=7)
    return join_and_ground([
        link_obj("ce_p", bm_p, "mat_dark_plastic"),
        link_obj("ce_b", bm_b, "mat_blade"),
        link_obj("ce_m", bm_m, "mat_metal"),
    ], "prop_clipper_electric", auto_smooth_deg=38.0)


def _add_razor_geom(bm_horn, bm_blade, bm_met, bm_blood, open_deg=155.0, blood_edge=False, offset=(0, 0, 0), rot=(0, 0, 0)):
    """Helper building an authentic #5 black-horn folding straight razor (5号黑牛角剃刀)."""
    xf = Matrix.Translation(Vector(offset)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    # Twin smooth tapered curved black ox-horn scales (13.4cm long, sleek seamless loft!)
    for sz in (-0.0040, 0.0040):
        sgn = 1.0 if sz > 0 else -1.0
        s_rings = []
        n_seg = 10
        for i in range(n_seg + 1):
            t = i / float(n_seg)
            x = -0.002 + t * 0.136
            y = -0.009 * math.sin(t * math.pi) + 0.004 * t
            # Gently rounded tip taper at pivot (t=0) and flared vintage horn tail (t=1)
            end_cap = 0.62 if i in (0, n_seg) else 1.0
            hw = (0.0064 + 0.0048 * (t ** 0.85)) * end_cap
            tz_in = sz - sgn * 0.0012
            tz_mid = sz + sgn * 0.0004
            tz_out = sz + sgn * 0.0020 * (0.65 if i in (0, n_seg) else 1.0)
            s_rings.append([
                bm_horn.verts.new(xf @ Vector((x, y + hw, tz_in))),
                bm_horn.verts.new(xf @ Vector((x, y + hw * 0.72, tz_out))),
                bm_horn.verts.new(xf @ Vector((x, y - hw * 0.72, tz_out))),
                bm_horn.verts.new(xf @ Vector((x, y - hw, tz_in))),
            ])
        for i in range(n_seg):
            a, b = s_rings[i], s_rings[i + 1]
            for k in range(4):
                kn = (k + 1) % 4
                bm_horn.faces.new((a[k], b[k], b[kn], a[kn]))
        bm_horn.faces.new(s_rings[0][::-1])
        bm_horn.faces.new(s_rings[-1])
    # Tail spacer wedge + brass pivot & tail rivets
    bm_box(bm_met, (0.012, 0.014, 0.009), xf @ Vector((0.128, 0.003, 0.0)), rot=rot)
    bm_cyl(bm_met, 0.0026, 0.0026, 0.013, segs=10, center=xf @ Vector((0.008, 0.0, 0.0)), rot=rot)
    bm_cyl(bm_met, 0.0024, 0.0024, 0.013, segs=10, center=xf @ Vector((0.126, 0.003, 0.0)), rot=rot)

    # Pivoting hollow-ground steel blade around pivot (0.008, 0, 0)
    piv = Matrix.Translation(Vector((0.008, 0, 0))) @ Matrix.Rotation(math.radians(open_deg), 4, "Z")
    bxf = xf @ piv
    # Tang + curved monkey-tail thumb rest
    bm_box(bm_blade, (0.044, 0.0085, 0.0028), bxf @ Vector((0.008, 0.0, 0.0)), rot=(bxf.to_euler()))
    bm_box(bm_blade, (0.022, 0.0048, 0.0024), bxf @ Vector((-0.020, 0.005, 0.0)), rot=(bxf @ Matrix.Rotation(-0.45, 4, "Z")).to_euler())
    # Main broad straight-razor blade (8.2cm long, 2.1cm tall, thick spine tapering to razor edge!)
    b_rings = []
    for i in range(6):
        t = i / 5.0
        bx = 0.028 + t * 0.080
        top_y = 0.0115 - 0.0018 * (t ** 2)
        bot_y = -0.0105 + 0.0012 * (t ** 2.4)
        vs = [
            bm_blade.verts.new(bxf @ Vector((bx, top_y, 0.0022))),   # thick spine +Z
            bm_blade.verts.new(bxf @ Vector((bx, top_y, -0.0022))),  # thick spine -Z
            bm_blade.verts.new(bxf @ Vector((bx, 0.002, -0.0010))),  # hollow grind -Z
            bm_blade.verts.new(bxf @ Vector((bx, bot_y, -0.00025))), # razor edge -Z
            bm_blade.verts.new(bxf @ Vector((bx, bot_y, 0.00025))),  # razor edge +Z
            bm_blade.verts.new(bxf @ Vector((bx, 0.002, 0.0010))),   # hollow grind +Z
        ]
        b_rings.append(vs)
    for i in range(5):
        a, b = b_rings[i], b_rings[i + 1]
        for k in range(6):
            kn = (k + 1) % 6
            bm_blade.faces.new((a[k], b[k], b[kn], a[kn]))
    bm_blade.faces.new(b_rings[0][::-1])
    bm_blade.faces.new(b_rings[-1])

    if blood_edge and bm_blood is not None:
        # Thin crimson blood streak along lower half of blade being wiped onto Chen's cotton thigh!
        bm_box(bm_blood, (0.064, 0.0065, 0.0016), bxf @ Vector((0.068, -0.0062, 0.0)), rot=bxf.to_euler())


def make_prop_razor(opened=True):
    bm_h, bm_b, bm_m, bm_w = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    _add_razor_geom(bm_h, bm_b, bm_m, bm_w, open_deg=148.0 if opened else 6.0, blood_edge=opened)
    parts = [
        link_obj("rz_h", bm_h, "mat_horn"),
        link_obj("rz_b", bm_b, "mat_blade"),
        link_obj("rz_m", bm_m, "mat_metal"),
    ]
    if opened:
        parts.append(link_obj("rz_w", bm_w, "mat_wound"))
    return join_and_ground(parts, "prop_razor_open" if opened else "prop_razor_closed", auto_smooth_deg=36.0)


def make_prop_razor_rack():
    """S1 HERO CLUE: 5-slot wooden razor rack holding #1-#4 closed greased razors; SLOT #5 EMPTY!"""
    bm_w, bm_d, bm_h, bm_b, bm_m = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    # Slanted desktop/wall-mounted timber holder block (22cm wide)
    bm_box(bm_w, (0.24, 0.062, 0.022), (0, 0, 0.011), bevel=0.003)       # base
    bm_box(bm_w, (0.24, 0.020, 0.145), (0, 0.022, 0.080), bevel=0.003)   # backboard
    bm_box(bm_d, (0.23, 0.032, 0.016), (0, -0.002, 0.118), bevel=0.002)  # upper slotted rail
    # 6 divider pegs forming 5 crisp slots (slots 0..3 filled, slot 4 visibly EMPTY!)
    for i in range(6):
        px = -0.102 + i * 0.0408
        bm_box(bm_w, (0.012, 0.044, 0.022), (px, -0.006, 0.118), bevel=0.0015)
        bm_box(bm_d, (0.010, 0.040, 0.010), (px, -0.005, 0.024), bevel=0.001)
    # 4 neatly stored closed razors (#1-#4); slot #5 (rightmost i=4) stays empty!
    for i in range(4):
        rx = -0.0816 + i * 0.0408
        _add_razor_geom(bm_h, bm_b, bm_m, None, open_deg=5.0, blood_edge=False,
                        offset=(rx, -0.004, 0.024), rot=(0.0, -math.pi / 2 + 0.08, math.pi / 2))
    return join_and_ground([
        link_obj("rr_w", bm_w, "mat_wood"),
        link_obj("rr_d", bm_d, "mat_wood_dark"),
        link_obj("rr_h", bm_h, "mat_horn"),
        link_obj("rr_b", bm_b, "mat_blade"),
        link_obj("rr_m", bm_m, "mat_metal"),
    ], "prop_razor_rack", auto_smooth_deg=35.0)


def make_prop_shaving_set():
    """S1: Dented aluminum shaving bowl w/ whipped foam mound + vintage fine-tooth barber comb."""
    bm_m, bm_f, bm_p = bmesh.new(), bmesh.new(), bmesh.new()
    # Aluminum bowl (lathed)
    r_prof = [(0.036, 0.0), (0.044, 0.010), (0.052, 0.038), (0.056, 0.062), (0.059, 0.066), (0.052, 0.066), (0.047, 0.036), (0.034, 0.010)]
    rings = []
    segs = 22
    for rr, zz in r_prof:
        ring = []
        for k in range(segs):
            a = 2.0 * math.pi * k / segs
            dent = 0.0018 if (k in (4, 5) and 0.02 < zz < 0.055) else 0.0
            ring.append(bm_m.verts.new(((rr - dent) * math.cos(a), (rr - dent) * math.sin(a), zz)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm_m.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
    bm_m.faces.new(rings[0][::-1])
    bm_m.faces.new(rings[-1])
    # Sculpted whipped shaving foam crest inside bowl
    ret = bmesh.ops.create_icosphere(bm_f, subdivisions=2, radius=0.046, matrix=Matrix.Translation((0, 0, 0.056)))
    for v in ret["verts"]:
        if v.co.z < 0.046:
            v.co.z = 0.046
        else:
            v.co.z += 0.010 * math.sin(v.co.x * 75.0) * math.cos(v.co.y * 75.0)
    # Fine-tooth barber comb lying right beside bowl
    bm_box(bm_p, (0.165, 0.008, 0.0038), (0.03, -0.092, 0.002), rot=(0, 0, 0.18), bevel=0.0006)
    for i in range(28):
        tx = -0.048 + i * (0.154 / 27.0)
        ca, sa = math.cos(0.18), math.sin(0.18)
        cx = 0.03 + tx * ca - (-0.013) * sa
        cy = -0.092 + tx * sa + (-0.013) * ca
        bm_box(bm_p, (0.0022, 0.020, 0.0022), (cx, cy, 0.0016), rot=(0, 0, 0.18))
    return join_and_ground([
        link_obj("ss_m", bm_m, "mat_metal"),
        link_obj("ss_f", bm_f, "mat_foam", smooth=True),
        link_obj("ss_p", bm_p, "mat_dark_plastic"),
    ], "prop_shaving_set", auto_smooth_deg=42.0)


def make_prop_cleaver_wrapped(variant=0):
    """
    S2 HERO (x17 Guillotines!): Vintage rectangular Chinese cleaver wrapped in wrinkled old
    newspaper + hemp twine hanging loop + clean UV-mapped front surname tag (`mat_tag`).
    Pivot positioned near the TOP hanging hook hole (`center_xy=True, ground_z=False` for easy hanging!).
    """
    rng = random.Random(101 + variant * 37)
    bw = 0.092 + (variant - 1) * 0.009   # blade width 8.3..10.1cm
    bh = 0.195 + (variant % 2) * 0.020   # blade length 19.5..21.5cm
    hl = 0.112 + (variant * 0.008)       # wooden handle length

    bm_b, bm_w, bm_m, bm_p, bm_t = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    # Hanging twine loop at top (z = 0.0 down to -0.055)
    loop_pts = [
        (0.0, 0.0, 0.0), (0.011, 0.0, -0.020), (0.008, 0.006, -0.048),
        (0.0, 0.0, -0.056), (-0.008, -0.006, -0.048), (-0.011, 0.0, -0.020), (0.0, 0.0, 0.0)
    ]
    bm_tube_along(bm_t, loop_pts, 0.0022, segs=6, cap=False)

    # Worn round wooden handle hanging vertically (-0.050 down to -0.050-hl)
    hz = -0.050 - hl * 0.5
    bm_cyl(bm_w, 0.0155, 0.0135, hl, segs=12, center=(0, 0, hz))
    # Iron ferrule ring + handle end washer
    bm_cyl(bm_m, 0.0165, 0.0160, 0.018, segs=12, center=(0, 0, -0.050 - hl + 0.008))
    bm_cyl(bm_m, 0.0145, 0.0145, 0.006, segs=12, center=(0, 0, -0.052))

    # Broad rectangular forged Chinese cleaver blade sticking vertically down from handle!
    bz_top = -0.050 - hl
    bz_bot = bz_top - bh
    bz_mid = (bz_top + bz_bot) * 0.5
    # Tapered thick spine (+X) to thin cutting edge (-X)
    b_rings = []
    for iz in range(5):
        t = iz / 4.0
        zz = bz_top - t * bh
        x_sp = bw * 0.42
        x_ed = -bw * 0.58 + (0.006 if iz == 4 else 0.0)
        b_rings.append([
            bm_b.verts.new((x_sp, 0.0024, zz)),
            bm_b.verts.new((x_sp, -0.0024, zz)),
            bm_b.verts.new((x_ed, -0.0005, zz)),
            bm_b.verts.new((x_ed, 0.0005, zz)),
        ])
    for i in range(4):
        a, b = b_rings[i], b_rings[i + 1]
        for k in range(4):
            kn = (k + 1) % 4
            bm_b.faces.new((a[k], b[k], b[kn], a[kn]))
    bm_b.faces.new(b_rings[0][::-1])
    bm_b.faces.new(b_rings[-1])

    # Wrinkled folded OLD NEWSPAPER sleeve tightly wrapping lower 72% of blade (leaving dark steel shoulder visible!)
    pw = bw + 0.016
    ph = bh * (0.70 + 0.06 * (variant % 2))
    pz_bot = bz_bot - 0.008
    pz_top = pz_bot + ph
    bmesh.ops.create_cube(bm_p, size=1.0)
    bmesh.ops.subdivide_edges(bm_p, edges=bm_p.edges[:], cuts=4, use_grid_fill=True)
    for v in bm_p.verts:
        nx = v.co.x  # -0.5..0.5
        ny = v.co.y
        nz = v.co.z
        x = nx * pw - bw * 0.08
        y = ny * 0.0135
        z = pz_bot + (nz + 0.5) * ph
        # Crisp folded paper creases & slight crooked cuff angle!
        tilt = (variant - 1) * 0.008 * nx
        wrinkle = 0.0022 * math.sin(z * 85.0 + variant * 1.9) * math.cos(x * 55.0) + rng.uniform(-0.0009, 0.0009)
        y += math.copysign(abs(wrinkle), y) if abs(y) > 0.001 else wrinkle
        # Pinch waist gently where hemp twine cinches tight!
        twine_z = pz_bot + ph * 0.54
        pinch = math.exp(-((z - twine_z) / 0.022) ** 2) * 0.0032
        y *= max(0.45, 1.0 - pinch / 0.007)
        x *= max(0.88, 1.0 - pinch * 1.4)
        v.co = Vector((x, y, z + tilt))

    # Criss-cross hemp twine wrapping tightly around the newspaper sleeve + hanging knot
    tz1 = pz_bot + ph * 0.54
    tz2 = pz_bot + ph * 0.28
    for tz in (tz1, tz2):
        band = []
        for k in range(13):
            a = 2.0 * math.pi * k / 12.0
            rx = pw * 0.50 * (0.94 if tz == tz1 else 1.0)
            ry = 0.0078 if tz == tz1 else 0.0092
            band.append((-bw * 0.08 + rx * math.cos(a), ry * math.sin(a), tz + 0.002 * math.sin(a * 2 + variant)))
        bm_tube_along(bm_t, band, 0.0022, segs=6, cap=False)
    # Loose short twine tails dangling from front knot
    bm_tube_along(bm_t, [(-bw * 0.08, -0.009, tz1), (-bw * 0.08 - 0.012, -0.015, tz1 - 0.018), (-bw * 0.08 - 0.008, -0.012, tz1 - 0.036)], 0.0018, segs=5)
    bm_tube_along(bm_t, [(-bw * 0.08, -0.009, tz1), (-bw * 0.08 + 0.014, -0.014, tz1 - 0.022)], 0.0018, segs=5)

    # Clean flat front UV surname card (`mat_tag`) pinned onto the newspaper facing -Y (and back +Y)!
    o_tag_mesh = bpy.data.meshes.new("cl_tag")
    bm_tag = bmesh.new()
    uv_lay = bm_tag.loops.layers.uv.new("UVMap")
    tw, th = 0.044, 0.052
    tcx = -bw * 0.08
    tcz = pz_bot + ph * 0.72
    for sy, flip in ((-0.0102, False), (0.0102, True)):
        v0 = bm_tag.verts.new((tcx - tw * 0.5, sy, tcz - th * 0.5))
        v1 = bm_tag.verts.new((tcx + tw * 0.5, sy, tcz - th * 0.5))
        v2 = bm_tag.verts.new((tcx + tw * 0.5, sy, tcz + th * 0.5))
        v3 = bm_tag.verts.new((tcx - tw * 0.5, sy, tcz + th * 0.5))
        f = bm_tag.faces.new((v0, v1, v2, v3) if not flip else (v1, v0, v3, v2))
        uvs = [(0, 0), (1, 0), (1, 1), (0, 1)]
        for lp, uv in zip(f.loops, uvs):
            lp[uv_lay].uv = uv
    bm_tag.to_mesh(o_tag_mesh)
    bm_tag.free()
    o_tag = bpy.data.objects.new("cl_tag", o_tag_mesh)
    bpy.context.collection.objects.link(o_tag)
    o_tag.data.materials.append(get_mat("mat_tag"))

    parts = [
        link_obj("cl_b", bm_b, "mat_blade"),
        link_obj("cl_w", bm_w, "mat_wood"),
        link_obj("cl_m", bm_m, "mat_metal_dark"),
        link_obj("cl_p", bm_p, "mat_paper"),
        link_obj("cl_t", bm_t, "mat_twine"),
        o_tag,
    ]
    # Add dummy UVMap on non-tag parts so join() preserves o_tag's exact UV coords cleanly!
    for po in parts[:-1]:
        if not po.data.uv_layers:
            po.data.uv_layers.new(name="UVMap")
    suffix = ["a", "b", "c"][variant]
    # Ground bottom to 0? Keep top hook loop at Z = 0 in Blender (Y = 0 in Three.js) for trivial nail placement!
    return join_and_ground(parts, f"prop_cleaver_wrapped_{suffix}", ground_z=False, center_xy=False, auto_smooth_deg=38.0)


def make_prop_cleaver_bare():
    """S2: Bare forged vintage Chinese rectangular cleaver lying flat on sharpening bench."""
    bm_b, bm_w, bm_m = bmesh.new(), bmesh.new(), bmesh.new()
    bm_cyl(bm_w, 0.0155, 0.0135, 0.115, segs=12, center=(-0.155, 0, 0.016), rot=(0, math.pi / 2, 0))
    bm_cyl(bm_m, 0.0168, 0.0162, 0.018, segs=12, center=(-0.102, 0, 0.016), rot=(0, math.pi / 2, 0))
    # Rectangular blade 20x9.6cm tapering to bright cutting bevel
    rings = []
    for ix in range(5):
        t = ix / 4.0
        xx = -0.095 + t * 0.198
        rings.append([
            bm_b.verts.new((xx, 0.044, 0.019)),
            bm_b.verts.new((xx, 0.044, 0.013)),
            bm_b.verts.new((xx, -0.052 + (0.005 if ix == 4 else 0), 0.0154)),
            bm_b.verts.new((xx, -0.052 + (0.005 if ix == 4 else 0), 0.0166)),
        ])
    for i in range(4):
        a, b = rings[i], rings[i + 1]
        for k in range(4):
            kn = (k + 1) % 4
            bm_b.faces.new((a[k], b[k], b[kn], a[kn]))
    bm_b.faces.new(rings[0][::-1])
    bm_b.faces.new(rings[-1])
    # Hanging hole ring at front-top corner (tiny dark steel eyelet)
    bm_cyl(bm_m, 0.0055, 0.0055, 0.007, segs=10, center=(0.082, 0.028, 0.016))
    return join_and_ground([
        link_obj("cb_b", bm_b, "mat_blade"),
        link_obj("cb_w", bm_w, "mat_wood"),
        link_obj("cb_m", bm_m, "mat_metal_dark"),
    ], "prop_cleaver_bare", auto_smooth_deg=35.0)


def make_prop_cleaver_rail():
    """S2 HERO: Weathered 2.05m timber back-wall rack strip with 17 protruding iron nails."""
    bm_w, bm_m = bmesh.new(), bmesh.new()
    length = 2.08
    bm_box(bm_w, (length, 0.032, 0.072), (0, 0, 0.036), bevel=0.003)
    for i in range(17):
        nx = -0.96 + i * (1.92 / 16.0)
        # Slightly bent rustic iron nail jutting forward (-Y) & tipped upward
        bm_cyl(bm_m, 0.0032, 0.0024, 0.048, segs=6, center=(nx, -0.034, 0.038), rot=(math.pi / 2 + 0.14, 0, 0))
        bm_cyl(bm_m, 0.0058, 0.0058, 0.004, segs=6, center=(nx, -0.056, 0.042), rot=(math.pi / 2 + 0.14, 0, 0))
    return join_and_ground([
        link_obj("cr_w", bm_w, "mat_wood_dark"),
        link_obj("cr_m", bm_m, "mat_metal"),
    ], "prop_cleaver_rail", auto_smooth_deg=35.0)


def make_prop_sharpen_slot_board():
    """S2 CLUE: Wooden sharpening bridge w/ EMPTY wiped-clean rectangular whetstone recess (26x11cm)!"""
    bm_w, bm_d = bmesh.new(), bmesh.new()
    # Long plank (82x18x3.5cm)
    bm_box(bm_w, (0.82, 0.18, 0.032), (0, 0, 0.016), bevel=0.003)
    # Raised perimeter cleat blocks framing an EMPTY 26.5x11.2cm whetstone socket right in the center!
    sw, sd, sh = 0.268, 0.114, 0.026
    bm_box(bm_w, (0.048, 0.16, sh), (-sw * 0.5 - 0.024, 0, 0.032 + sh * 0.5), bevel=0.002)
    bm_box(bm_w, (0.048, 0.16, sh), (sw * 0.5 + 0.024, 0, 0.032 + sh * 0.5), bevel=0.002)
    bm_box(bm_w, (sw + 0.096, 0.028, sh * 0.78), (0, -sd * 0.5 - 0.014, 0.032 + sh * 0.39), bevel=0.002)
    bm_box(bm_w, (sw + 0.096, 0.028, sh * 0.78), (0, sd * 0.5 + 0.014, 0.032 + sh * 0.39), bevel=0.002)
    # Dark wet-wiped bottom plate inside the empty slot (sharp 1-bit ID border!)
    bm_box(bm_d, (sw - 0.004, sd - 0.004, 0.003), (0, 0, 0.033))
    # Two cross-battens underneath gripping bench/water basin
    for sx in (-0.28, 0.28):
        bm_box(bm_d, (0.038, 0.175, 0.028), (sx, 0, -0.014), bevel=0.002)
    return join_and_ground([
        link_obj("sb_w", bm_w, "mat_wood"),
        link_obj("sb_d", bm_d, "mat_wood_dark"),
    ], "prop_sharpen_slot_board", auto_smooth_deg=35.0)


def make_prop_briquette(variant=0):
    """
    S3 HERO (x200+ InstancedMesh!): Authentic northern Chinese 12-hole cylindrical honeycomb coal
    briquette (Ø12.4x9.4cm) with TRUE 3D VERTICAL THROUGH-HOLES (3 inner + 9 outer ring)!
      variant 0: pristine matte charcoal briquette
      variant 1: chipped rim / fractured side coal briquette
      variant 2: burned-out cracked dead white-ash briquette (`mat_ash`)
    """
    r_out = 0.062
    h = 0.094
    # Outer cylinder
    bm_base = bmesh.new()
    bm_cyl(bm_base, r_out, r_out * 0.985, h, segs=22, center=(0, 0, h * 0.5))
    # Bevel top & bottom rim for crisp 1-bit grazing light catches!
    rim_edges = [e for e in bm_base.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
    bmesh.ops.bevel(bm_base, geom=rim_edges, offset=0.0035, segments=1, affect="EDGES", clamp_overlap=True)
    if variant == 1:
        # Irregular chipped edge along one top side
        for v in bm_base.verts:
            if v.co.x > 0.030 and v.co.z > h * 0.62:
                v.co.z -= 0.014 * ((v.co.x - 0.030) / 0.032)
                v.co.x -= 0.006
            v.co.x += 0.0012 * math.sin(v.co.z * 90.0 + v.co.y * 80.0)
    elif variant == 2:
        # Slightly shrunken cracked burned ash briquette
        for v in bm_base.verts:
            v.co.x *= 0.96 + 0.025 * math.sin(v.co.z * 70.0)
            v.co.y *= 0.96 + 0.025 * math.cos(v.co.z * 65.0)
            if v.co.z > h * 0.55 and abs(v.co.y) < 0.012:
                v.co.z -= 0.008

    mat_name = "mat_ash" if variant == 2 else "mat_coal"
    obj = link_obj(f"briq_{variant}", bm_base, mat_name)

    # Single joined cutter with 12 vertical 8-sided holes (3 inner triangle + 9 outer ring!)
    bm_cut = bmesh.new()
    for k in range(3):
        a = math.radians(k * 120.0 + 30.0)
        bm_cyl(bm_cut, 0.0076, 0.0076, h + 0.04, segs=8, center=(0.0185 * math.cos(a), 0.0185 * math.sin(a), h * 0.5))
    for k in range(9):
        a = math.radians(k * 40.0)
        bm_cyl(bm_cut, 0.0074, 0.0074, h + 0.04, segs=8, center=(0.0425 * math.cos(a), 0.0425 * math.sin(a), h * 0.5))
    cutter = link_obj("briq_cut", bm_cut)

    bo = obj.modifiers.new("Holes", "BOOLEAN")
    bo.operation = "DIFFERENCE"
    bo.solver = "FLOAT" if "FLOAT" in [i.identifier for i in bo.bl_rna.properties["solver"].enum_items] else "FAST"
    bo.object = cutter
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=bo.name)
    bpy.data.objects.remove(cutter, do_unlink=True)

    suffix = ["a", "b", "c"][variant]
    return join_and_ground([obj], f"prop_briquette_{suffix}", auto_smooth_deg=42.0)


def make_prop_coal_stove():
    """S2 HERO: Cylindrical galvanized sheet-metal honeycomb coal stove (Ø25x36cm) w/ ember ash briquette!"""
    bm_d, bm_m, bm_ash, bm_em = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    r, h = 0.124, 0.355
    # Hollow outer sheet-metal drum w/ subtle bottom/mid/top rolled ribs
    prof = [
        (r + 0.005, 0.0), (r + 0.005, 0.014), (r, 0.018),
        (r, 0.105), (r + 0.004, 0.112), (r, 0.119),
        (r, 0.245), (r + 0.004, 0.252), (r, 0.259),
        (r, h - 0.018), (r + 0.009, h - 0.010), (r + 0.009, h),
        (0.072, h), (0.068, h - 0.018), (0.068, 0.16), (0.0, 0.16),
    ]
    segs = 26
    rings = []
    for rr, zz in prof:
        if rr < 1e-4:
            continue
        ring = [bm_d.verts.new((rr * math.cos(2 * math.pi * k / segs), rr * math.sin(2 * math.pi * k / segs), zz)) for k in range(segs)]
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm_d.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
    bm_d.faces.new(rings[0][::-1])
    bm_d.faces.new(rings[-1])

    # Vertical riveted metal lock-seam + 3 short iron feet
    bm_box(bm_m, (0.012, 0.010, h - 0.025), (r + 0.002, 0, h * 0.5))
    for k in range(3):
        a = math.radians(k * 120 + 60)
        bm_box(bm_m, (0.022, 0.018, 0.026), (0.105 * math.cos(a), 0.105 * math.sin(a), -0.012), rot=(0, 0, a))
    # Cast-iron top removable stove ring lid & 4 pot-rest lugs
    for k in range(4):
        a = math.radians(k * 90 + 45)
        bm_box(bm_m, (0.036, 0.016, 0.014), (0.098 * math.cos(a), 0.098 * math.sin(a), h + 0.006), rot=(0, 0, a), bevel=0.002)
    # Bottom rectangular ash-draft sliding door frame facing -Y (cracked open revealing dying ember slit!)
    bm_box(bm_m, (0.098, 0.018, 0.074), (0, -r - 0.004, 0.062), bevel=0.002)
    bm_box(bm_d, (0.066, 0.012, 0.048), (0.014, -r - 0.012, 0.062), rot=(0, 0, 0.18), bevel=0.001)
    bm_box(bm_em, (0.028, 0.008, 0.042), (-0.024, -r - 0.009, 0.062))
    # Wire bail carrying handle drooping down back side
    bail = []
    for i in range(15):
        t = i / 14.0
        a = math.pi * t
        bail.append(((r + 0.014) * math.cos(a), (r + 0.022) * math.sin(a), h - 0.065 - 0.075 * math.sin(a)))
    bm_tube_along(bm_m, bail, 0.0042, segs=7)
    for sx in (-1, 1):
        bm_cyl(bm_m, 0.012, 0.012, 0.014, segs=10, center=(sx * (r + 0.006), 0, h - 0.065), rot=(0, math.pi / 2, 0))

    # Glowing dying ember core + collapsed cracked white-ash briquette sitting inside the firepot!
    bm_cyl(bm_em, 0.061, 0.061, 0.025, segs=16, center=(0, 0, h - 0.088))
    bm_cyl(bm_ash, 0.059, 0.056, 0.058, segs=16, center=(0, 0, h - 0.046))
    for k in range(7):
        a = 2 * math.pi * k / 7.0
        rr = 0.032 if k > 0 else 0.0
        bm_cyl(bm_em, 0.0072, 0.0072, 0.062, segs=6, center=(rr * math.cos(a), rr * math.sin(a), h - 0.044))

    return join_and_ground([
        link_obj("cs_d", bm_d, "mat_metal_dark"),
        link_obj("cs_m", bm_m, "mat_metal"),
        link_obj("cs_a", bm_ash, "mat_ash"),
        link_obj("cs_e", bm_em, "mat_ember"),
    ], "prop_coal_stove", auto_smooth_deg=38.0)


def make_prop_spittoon():
    """S2: Classic vintage Chinese flared-rim enamel spittoon (老式搪瓷痰盂) w/ dark iron-blood water."""
    bm_c, bm_s, bm_d = bmesh.new(), bmesh.new(), bmesh.new()
    prof = [
        (0.068, 0.0), (0.084, 0.014), (0.106, 0.062), (0.104, 0.108),
        (0.072, 0.145), (0.066, 0.165), (0.095, 0.188), (0.118, 0.200),
        (0.118, 0.208), (0.092, 0.194), (0.061, 0.162), (0.062, 0.115),
    ]
    segs = 24
    rings = [[bm_c.verts.new((rr * math.cos(2 * math.pi * k / segs), rr * math.sin(2 * math.pi * k / segs), zz)) for k in range(segs)] for rr, zz in prof]
    for i in range(len(rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm_c.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
    bm_c.faces.new(rings[0][::-1])
    bm_c.faces.new(rings[-1])
    # Dark enamel rolled rim ring
    rim_pts = [(0.118 * math.cos(2 * math.pi * k / segs), 0.118 * math.sin(2 * math.pi * k / segs), 0.204) for k in range(segs + 1)]
    bm_tube_along(bm_d, rim_pts, 0.0045, segs=6, cap=False)
    # Dark blood-spit / murky pool inside waist
    bm_cyl(bm_s, 0.063, 0.063, 0.006, segs=18, center=(0, 0, 0.128))
    return join_and_ground([
        link_obj("sp_c", bm_c, "mat_ceramic"),
        link_obj("sp_s", bm_s, "mat_stain"),
        link_obj("sp_d", bm_d, "mat_metal_dark"),
    ], "prop_spittoon", auto_smooth_deg=45.0)


def make_prop_iron_scale():
    """S3 HERO: 3-chain hanging galvanized iron scale pan (吊挂铁皮秤盘) w/ rolled rim & top hook."""
    bm_m, bm_d = bmesh.new(), bmesh.new()
    # Shallow dish pan (Ø32cm, resting at z = 0)
    prof = [(0.115, 0.0), (0.145, 0.012), (0.162, 0.032), (0.166, 0.038), (0.156, 0.038), (0.138, 0.016), (0.110, 0.005)]
    segs = 24
    rings = [[bm_m.verts.new((rr * math.cos(2 * math.pi * k / segs), rr * math.sin(2 * math.pi * k / segs), zz)) for k in range(segs)] for rr, zz in prof]
    for i in range(len(rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm_m.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
    bm_m.faces.new(rings[0][::-1])
    bm_m.faces.new(rings[-1])
    # 3 forged link chains converging to top ring at z = 0.44m
    top_p = Vector((0, 0, 0.44))
    for k in range(3):
        a = math.radians(k * 120.0 + 30.0)
        p0 = Vector((0.158 * math.cos(a), 0.158 * math.sin(a), 0.036))
        # Eye loop on pan rim
        bm_cyl(bm_d, 0.009, 0.009, 0.006, segs=8, center=p0, rot=(math.pi / 2, 0, a))
        # Discrete alternating oval chain links for iconic 1-bit readability!
        steps = 14
        for s in range(steps):
            t = (s + 0.5) / steps
            pos = p0.lerp(top_p, t)
            dvec = (top_p - p0).normalized()
            q = dvec.to_track_quat("Z", "X").to_matrix().to_4x4()
            twist = Matrix.Rotation(math.pi * 0.5 if s % 2 else 0.0, 4, "Z")
            l_rot = (q @ twist).to_euler()
            bm_box(bm_d, (0.010, 0.0045, 0.032), pos, rot=l_rot, bevel=0.001)
    # Top gathering ring + forged S-hook + steelyard hanger rod
    ring_pts = [(0.022 * math.cos(2 * math.pi * k / 14), 0.0, 0.46 + 0.022 * math.sin(2 * math.pi * k / 14)) for k in range(15)]
    bm_tube_along(bm_d, ring_pts, 0.0045, segs=6, cap=False)
    hook_pts = [(0, 0, 0.482), (0, 0, 0.515), (0.018, 0, 0.535), (0.022, 0, 0.558), (0.004, 0, 0.572), (-0.014, 0, 0.558)]
    bm_tube_along(bm_m, hook_pts, 0.0048, segs=7)
    return join_and_ground([
        link_obj("sc_m", bm_m, "mat_metal"),
        link_obj("sc_d", bm_d, "mat_metal_dark"),
    ], "prop_iron_scale", auto_smooth_deg=38.0)


def make_prop_coal_tongs():
    """S2/S3: Long forged iron honeycomb coal briquette tongs (蜂窝煤火钳, 56cm)."""
    bm_d, bm_m = bmesh.new(), bmesh.new()
    for side in (-1.0, 1.0):
        # Upper loop handle crossing through rivet pivot to semicircular briquette-grabbing jaws!
        pts = [
            (side * 0.055, 0, 0.54), (side * 0.032, 0, 0.44),
            (side * 0.005, side * 0.004, 0.24),  # scissor pivot
            (-side * 0.024, side * 0.003, 0.14),
            (-side * 0.064, 0, 0.075),
            (-side * 0.068, 0, 0.022),
            (-side * 0.044, 0, 0.006),
        ]
        bm_tube_along(bm_d, pts, 0.0052, segs=7)
        # Curved jaw scoop ring
        jaw = [(-side * (0.058 + 0.010 * math.cos(a)), 0.036 * math.sin(a), 0.028) for a in (-1.1, -0.5, 0.0, 0.5, 1.1)]
        bm_tube_along(bm_d, jaw, 0.0048, segs=6)
        # Finger loop ring at top
        loop = [(side * (0.068 + 0.020 * math.cos(2 * math.pi * k / 10)), 0.0, 0.545 + 0.024 * math.sin(2 * math.pi * k / 10)) for k in range(11)]
        bm_tube_along(bm_d, loop, 0.0042, segs=6, cap=False)
    bm_cyl(bm_m, 0.007, 0.007, 0.018, segs=10, center=(0, 0, 0.24), rot=(math.pi / 2, 0, 0))
    return join_and_ground([
        link_obj("ct_d", bm_d, "mat_metal_dark"),
        link_obj("ct_m", bm_m, "mat_metal"),
    ], "prop_coal_tongs", auto_smooth_deg=40.0)


def make_prop_sealed_window():
    """S2 CLUE: Old 6-pane wooden window frame sealed shut w/ pasted newspaper strips over every gap!"""
    bm_w, bm_g, bm_p = bmesh.new(), bmesh.new(), bmesh.new()
    w, h, d = 0.96, 1.12, 0.055
    # Outer frame
    bm_box(bm_w, (w, d, 0.055), (0, 0, h - 0.0275), bevel=0.003)
    bm_box(bm_w, (w + 0.06, d + 0.04, 0.052), (0, -0.018, 0.026), bevel=0.003)  # sill
    bm_box(bm_w, (0.055, d, h), (-w * 0.5 + 0.0275, 0, h * 0.5), bevel=0.003)
    bm_box(bm_w, (0.055, d, h), (w * 0.5 - 0.0275, 0, h * 0.5), bevel=0.003)
    # Inner 2x3 wooden mullions
    bm_box(bm_w, (0.036, 0.038, h - 0.08), (0, 0, h * 0.5), bevel=0.002)
    for zz in (h * 0.36, h * 0.68):
        bm_box(bm_w, (w - 0.08, 0.034, 0.028), (0, 0, zz), bevel=0.002)
    # Frosted dark glass pane sheet
    bm_box(bm_g, (w - 0.09, 0.006, h - 0.09), (0, 0.004, h * 0.5))
    # CHILLING DETAIL: Pasted vertical & horizontal OLD NEWSPAPER sealing strips over EVERY seam!
    strips = [
        ((0.085, 0.004, h - 0.06), (0.004, -0.024, h * 0.5), (0, 0.015, 0)),
        ((0.072, 0.004, h - 0.06), (-w * 0.5 + 0.045, -0.030, h * 0.5), (0, -0.02, 0)),
        ((0.072, 0.004, h - 0.06), (w * 0.5 - 0.045, -0.030, h * 0.5), (0, 0.018, 0)),
        ((w - 0.04, 0.004, 0.068), (0.0, -0.031, h - 0.044), (0, 0.012, 0)),
        ((w - 0.04, 0.004, 0.074), (0.0, -0.031, 0.056), (0, -0.014, 0)),
        # Large sheets of old newspaper taped directly over glass panes!
        ((0.39, 0.004, 0.31), (-0.22, -0.012, h * 0.52), (0, 0.035, 0)),
        ((0.38, 0.004, 0.29), (0.22, -0.012, h * 0.83), (0, -0.042, 0)),
        ((0.40, 0.004, 0.30), (0.21, -0.012, h * 0.20), (0, 0.025, 0)),
    ]
    for sz, pos, rot in strips:
        bm_box(bm_p, sz, pos, rot=rot)
    return join_and_ground([
        link_obj("sw_w", bm_w, "mat_wood_dark"),
        link_obj("sw_g", bm_g, "mat_glass"),
        link_obj("sw_p", bm_p, "mat_paper"),
    ], "prop_sealed_window", auto_smooth_deg=35.0)


def make_prop_enamel_mug():
    """S2/S3: Classic vintage northern Chinese white enamel tea mug (搪瓷缸子) w/ dark rim & handle."""
    bm_c, bm_d = bmesh.new(), bmesh.new()
    r, h = 0.046, 0.098
    prof = [(r - 0.003, 0.0), (r, 0.006), (r, h - 0.004), (r + 0.004, h), (r - 0.004, h), (r - 0.004, 0.008)]
    segs = 20
    rings = [[bm_c.verts.new((rr * math.cos(2 * math.pi * k / segs), rr * math.sin(2 * math.pi * k / segs), zz)) for k in range(segs)] for rr, zz in prof]
    for i in range(len(rings) - 1):
        for k in range(segs):
            kn = (k + 1) % segs
            bm_c.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
    bm_c.faces.new(rings[0][::-1])
    bm_c.faces.new(rings[-1])
    rim = [((r + 0.002) * math.cos(2 * math.pi * k / segs), (r + 0.002) * math.sin(2 * math.pi * k / segs), h) for k in range(segs + 1)]
    bm_tube_along(bm_d, rim, 0.0036, segs=6, cap=False)
    h_pts = [(r, 0, h * 0.78), (r + 0.026, 0, h * 0.76), (r + 0.034, 0, h * 0.50), (r + 0.024, 0, h * 0.24), (r, 0, h * 0.22)]
    bm_tube_along(bm_c, h_pts, 0.0052, segs=7)
    return join_and_ground([
        link_obj("em_c", bm_c, "mat_ceramic"),
        link_obj("em_d", bm_d, "mat_metal_dark"),
    ], "prop_enamel_mug", auto_smooth_deg=42.0)


def make_prop_cash_ledger():
    """S3: Thick worn coal-shop paper account ledger + pencil + small tin box on wooden counter."""
    bm_p, bm_d, bm_m, bm_w = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    # Closed ledger book + slightly askew cover
    bm_box(bm_d, (0.21, 0.28, 0.005), (0, 0, 0.0025), bevel=0.001)
    bm_box(bm_p, (0.20, 0.27, 0.024), (0.002, 0, 0.016), bevel=0.001)
    bm_box(bm_d, (0.21, 0.28, 0.005), (0, 0, 0.030), rot=(0, 0, 0.02), bevel=0.001)
    bm_box(bm_d, (0.012, 0.28, 0.032), (-0.102, 0, 0.016), bevel=0.002)
    # Stubby carpenter pencil resting diagonally across book
    bm_cyl(bm_w, 0.0042, 0.0042, 0.145, segs=6, center=(0.02, 0.01, 0.0365), rot=(math.pi / 2, 0, 0.42))
    # Small hinged tin cash box beside ledger
    bm_box(bm_m, (0.145, 0.098, 0.056), (0.21, -0.02, 0.028), rot=(0, 0, -0.14), bevel=0.003)
    bm_box(bm_d, (0.150, 0.102, 0.012), (0.21, -0.02, 0.058), rot=(0, 0, -0.14), bevel=0.002)
    return join_and_ground([
        link_obj("clg_p", bm_p, "mat_paper"),
        link_obj("clg_d", bm_d, "mat_wood_dark"),
        link_obj("clg_m", bm_m, "mat_metal_dark"),
        link_obj("clg_w", bm_w, "mat_wood"),
    ], "prop_cash_ledger", auto_smooth_deg=35.0)


CUSTOM_BUILDERS = [
    ("prop_whetstone",           make_prop_whetstone,                   False, (1.2, -1.2, 0.85)),
    ("prop_towel_folded",        make_prop_towel_folded,                False, (1.2, -1.3, 0.90)),
    ("prop_barber_mirror",       make_prop_barber_mirror,               False, (0.55, -1.5, 0.35)),
    ("prop_barber_pole",         make_prop_barber_pole,                 False, (0.85, -1.4, 0.42)),
    ("prop_clipper_manual",      make_prop_clipper_manual,              False, (0.95, -1.1, 1.35)),
    ("prop_clipper_electric",    make_prop_clipper_electric,            False, (1.05, -1.15, 1.15)),
    ("prop_razor_rack",          make_prop_razor_rack,                  False, (0.65, -1.45, 0.65)),
    ("prop_shaving_set",         make_prop_shaving_set,                 False, (1.0, -1.3, 0.95)),
    ("prop_razor_open",          lambda: make_prop_razor(True),         False, (0.35, -1.0, 1.45)),
    ("prop_razor_closed",        lambda: make_prop_razor(False),        False, (0.35, -1.0, 1.45)),
    ("prop_cleaver_wrapped_a",   lambda: make_prop_cleaver_wrapped(0),  True,  (0.65, -1.5, 0.32)),
    ("prop_cleaver_wrapped_b",   lambda: make_prop_cleaver_wrapped(1),  True,  (0.65, -1.5, 0.32)),
    ("prop_cleaver_wrapped_c",   lambda: make_prop_cleaver_wrapped(2),  True,  (0.65, -1.5, 0.32)),
    ("prop_cleaver_bare",        make_prop_cleaver_bare,                False, (0.45, -1.0, 1.45)),
    ("prop_cleaver_rail",        make_prop_cleaver_rail,                False, (0.45, -1.55, 0.45)),
    ("prop_sharpen_slot_board",  make_prop_sharpen_slot_board,          False, (0.85, -1.3, 1.05)),
    ("prop_coal_stove",          make_prop_coal_stove,                  False, (0.95, -1.35, 0.92)),
    ("prop_spittoon",            make_prop_spittoon,                    False, (1.0, -1.35, 0.85)),
    ("prop_briquette_a",         lambda: make_prop_briquette(0),        False, (0.95, -1.15, 1.18)),
    ("prop_briquette_b",         lambda: make_prop_briquette(1),        False, (0.95, -1.15, 1.18)),
    ("prop_briquette_c",         lambda: make_prop_briquette(2),        False, (0.95, -1.15, 1.18)),
    ("prop_iron_scale",          make_prop_iron_scale,                  False, (1.0, -1.35, 0.58)),
    ("prop_coal_tongs",          make_prop_coal_tongs,                  False, (0.65, -1.45, 0.45)),
    ("prop_sealed_window",       make_prop_sealed_window,               False, (0.55, -1.55, 0.35)),
    ("prop_enamel_mug",          make_prop_enamel_mug,                  False, (1.0, -1.35, 0.72)),
    ("prop_cash_ledger",         make_prop_cash_ledger,                 False, (0.95, -1.25, 1.12)),
]

# ==============================================================================
# EXTERNAL CC0 PROP IMPORT + SEMANTIC MATERIAL REMAP + REAL-WORLD METRIC SCALE
# tuple: (out_id, source, src_name, target_max_dim_m, target_tris, mat_rules)
# mat_rules: list of (keyword_substr_lower, mat_name) — last entry ("*", fallback)
# ==============================================================================
EXTERNAL_SPECS = [
    # S1 Barber
    ("cc0_barber_chair",   "ph",   "BarberShopChair_01",       1.12, 3400, [("leather", "mat_leather"), ("cushion", "mat_leather"), ("seat", "mat_leather"), ("pad", "mat_leather"), ("fabric", "mat_leather"), ("chrome", "mat_metal"), ("steel", "mat_metal"), ("metal", "mat_metal"), ("wood", "mat_wood_dark"), ("*", "mat_metal")]),
    ("cc0_barber_cabinet", "ph",   "painted_wooden_cabinet",   0.92, 1800, [("metal", "mat_metal_dark"), ("handle", "mat_metal"), ("knob", "mat_metal"), ("glass", "mat_glass"), ("*", "mat_wood")]),
    ("cc0_barber_drawer",  "ph",   "vintage_wooden_drawer_01", 0.78, 2000, [("metal", "mat_metal_dark"), ("handle", "mat_metal"), ("*", "mat_wood_dark")]),
    ("cc0_sink",           "mint", "pedestal-bathroom-sink",   0.85, 2200, [("metal", "mat_metal"), ("chrome", "mat_metal"), ("faucet", "mat_metal"), ("pipe", "mat_metal_dark"), ("*", "mat_ceramic")]),
    ("cc0_towel_stack",    "mint", "folded-bath-towel",        0.30, 1200, [("*", "mat_fabric")]),
    ("cc0_scissors",       "mint", "scissors",                 0.19, 1000, [("handle", "mat_metal_dark"), ("plastic", "mat_dark_plastic"), ("*", "mat_blade")]),
    ("cc0_shave_brush",    "mint", "wooden-shaving-brush",     0.115, 900, [("bristle", "mat_foam"), ("hair", "mat_foam"), ("metal", "mat_metal"), ("*", "mat_wood")]),
    ("cc0_soap_dish",      "mint", "ceramic-soap-dish",        0.13,  700, [("soap", "mat_foam"), ("*", "mat_ceramic")]),
    # S2 Sharpener
    ("cc0_chinese_stool",  "ph",   "chinese_stool",            0.36, 1100, [("*", "mat_wood_dark")]),
    ("cc0_wood_stool",     "ph",   "wooden_stool_02",          0.46, 2000, [("metal", "mat_metal_dark"), ("*", "mat_wood")]),
    ("cc0_water_basin",    "ph",   "wooden_bucket_02",         0.42, 2200, [("metal", "mat_metal_dark"), ("iron", "mat_metal_dark"), ("band", "mat_metal_dark"), ("*", "mat_wood")]),
    ("cc0_wood_bench",     "ph",   "painted_wooden_bench",     1.22,  900, [("*", "mat_wood")]),
    ("cc0_ceramic_pot",    "ph",   "ceramic_pot",              0.30, 1200, [("*", "mat_stone")]),
    ("cc0_oil_tin",        "ph",   "oil_tin",                  0.22, 1100, [("*", "mat_metal")]),
    ("cc0_bench_vice",     "ph",   "bench_vice_01",            0.28, 1800, [("steel", "mat_metal"), ("handle", "mat_metal"), ("*", "mat_metal_dark")]),
    ("cc0_hacksaw",        "ph",   "rusted_hacksaw",           0.44, 1500, [("blade", "mat_blade"), ("wood", "mat_wood"), ("handle", "mat_wood_dark"), ("*", "mat_metal_dark")]),
    # S3 Coal Shop
    ("cc0_crate_01",       "ph",   "wooden_crate_01",          0.78, 1800, [("nail", "mat_metal_dark"), ("metal", "mat_metal_dark"), ("*", "mat_wood")]),
    ("cc0_crate_02",       "ph",   "wooden_crate_02",          0.64, 1600, [("nail", "mat_metal_dark"), ("*", "mat_wood_dark")]),
    ("cc0_wood_table",     "ph",   "wooden_table_02",          1.18,  800, [("*", "mat_wood")]),
    ("cc0_lightbulb",      "ph",   "lightbulb_01",             0.13, 1200, [("glass", "mat_ember"), ("bulb", "mat_ember"), ("filament", "mat_ember"), ("*", "mat_metal")]),
    ("cc0_light_socket",   "ph",   "pull_chain_light_socket",  0.14, 1400, [("ceramic", "mat_ceramic"), ("porcelain", "mat_ceramic"), ("*", "mat_metal")]),
    ("cc0_spade",          "ph",   "rusted_spade_01",          1.08, 1800, [("wood", "mat_wood"), ("handle", "mat_wood"), ("*", "mat_metal_dark")]),
    ("cc0_broom",          "ph",   "wooden_broom",             1.28, 1800, [("bristle", "mat_twine"), ("straw", "mat_twine"), ("*", "mat_wood")]),
    ("cc0_trash_can",      "ph",   "metal_trash_can",          0.66, 2000, [("*", "mat_metal")]),
]


def pick_semantic_mat(orig_name, rules):
    low = (orig_name or "").lower()
    for kw, target in rules:
        if kw == "*" or kw in low:
            return target
    return "mat_wood"


def normalize_external(pid, src, sname, max_dim_m, target_tris, rules):
    if src == "ph":
        fpath = os.path.join(DL_PH, sname, f"{sname}.gltf")
    else:
        fpath = os.path.join(DL_MINT, f"{sname}.glb")
    if not os.path.exists(fpath):
        print(f"  [SKIP] missing {fpath}", flush=True)
        return None

    clear_scene()
    setup_studio_cycles()
    bpy.ops.import_scene.gltf(filepath=fpath)

    meshes = [
        o for o in bpy.context.scene.objects
        if o.type == "MESH" and len(o.data.polygons) > 0
        and not o.name.lower().startswith(("icosphere", "wgt_", "cs_", "gltf_not_exported"))
    ]
    if not meshes:
        print(f"  [SKIP] no mesh in {fpath}", flush=True)
        return None

    # Bake world transforms & remap materials cleanly (stripping any embedded PBR textures!)
    baked = []
    for o in meshes:
        # Remove empty/parent hierarchy cleanly by baking matrix_world into vertex coords
        mw = o.matrix_world.copy()
        new_m = o.data.copy()
        new_m.transform(mw)
        new_o = bpy.data.objects.new(o.name + "_n", new_m)
        bpy.context.collection.objects.link(new_o)
        # Heuristic multi-material map by original material name or object name
        if len(new_m.materials) == 0:
            new_m.materials.append(get_mat(pick_semantic_mat(o.name, rules)))
        else:
            for i, m in enumerate(list(new_m.materials)):
                key = (m.name if m else "") + " " + o.name
                new_m.materials[i] = get_mat(pick_semantic_mat(key, rules))
        baked.append(new_o)

    # Remove all original imported objects (unscaled meshes, empties, lights, cameras) so zero ghosts remain!
    baked_set = set(baked)
    for o in list(bpy.context.scene.objects):
        if o not in baked_set:
            bpy.data.objects.remove(o, do_unlink=True)

    # Barber chair special split: if single material landed on everything, separate glossy cushions vs metal by height/normals
    merged = join_and_ground(baked, pid, ground_z=True, center_xy=True, auto_smooth_deg=None)

    # Scale uniformly so bounding box largest extent equals real-world `max_dim_m`
    vs = [v.co for v in merged.data.vertices]
    ext = max(
        max(v.x for v in vs) - min(v.x for v in vs),
        max(v.y for v in vs) - min(v.y for v in vs),
        max(v.z for v in vs) - min(v.z for v in vs),
    )
    if ext > 1e-6:
        sc = max_dim_m / ext
        for v in merged.data.vertices:
            v.co *= sc
        merged.data.update()

    # Special crisp contrast enhancement for BarberShopChair_01 & wooden_bucket_02 if source used 1 baked atlas material!
    if pid == "cc0_barber_chair" and len(merged.data.materials) == 1:
        merged.data.materials.clear()
        merged.data.materials.append(get_mat("mat_metal"))    # 0 chrome base & frame
        merged.data.materials.append(get_mat("mat_leather"))  # 1 dark tufted seat/backrest/headrest
        for p in merged.data.polygons:
            c = p.center
            if (0.42 < c.z < 0.62 and abs(c.x) < 0.28) or (0.62 <= c.z < 1.08 and c.y > 0.04 and abs(c.x) < 0.25):
                p.material_index = 1
            else:
                p.material_index = 0
    elif pid == "cc0_water_basin" and len(merged.data.materials) == 1:
        merged.data.materials.clear()
        merged.data.materials.append(get_mat("mat_wood"))
        merged.data.materials.append(get_mat("mat_metal_dark"))
        zs = [v.co.z for v in merged.data.vertices]
        hz = max(zs) - min(zs)
        for p in merged.data.polygons:
            c = p.center
            r_xy = math.hypot(c.x, c.y)
            if r_xy > 0.145 and (abs(c.z - hz * 0.24) < 0.018 or abs(c.z - hz * 0.78) < 0.018):
                p.material_index = 1
            else:
                p.material_index = 0
    elif pid == "cc0_spade" and len(merged.data.materials) == 1:
        merged.data.materials.clear()
        merged.data.materials.append(get_mat("mat_wood"))
        merged.data.materials.append(get_mat("mat_metal_dark"))
        for p in merged.data.polygons:
            p.material_index = 1 if p.center.z < 0.34 else 0

    if hasattr(merged.data, "has_custom_normals"):
        bpy.context.view_layer.objects.active = merged
        try:
            bpy.ops.mesh.customdata_custom_splitnormals_clear()
        except Exception:
            pass
    # Decimate FIRST inside export_prop, then apply EdgeSplit so sharp seams never crack open!
    return export_prop(merged, pid, keep_uv=False, target_tris=target_tris, post_edge_split_deg=44.0)


def main():
    manifest = {"custom": [], "external": []}
    print("\n================ PHASE 2A: CUSTOM HARD-SURFACE PROPS ================", flush=True)
    for pid, fn, keep_uv, cdir in CUSTOM_BUILDERS:
        clear_scene()
        setup_studio_cycles()
        obj = fn()
        info = export_prop(obj, pid, keep_uv=keep_uv, target_tris=None, cam_dir=cdir)
        info["license"] = "CC0-1.0 (Original project creation)"
        manifest["custom"].append(info)

    print("\n================ PHASE 2B: NORMALIZING CC0 EXTERNAL PROPS ================", flush=True)
    for pid, src, sname, max_dim_m, target_tris, rules in EXTERNAL_SPECS:
        info = normalize_external(pid, src, sname, max_dim_m, target_tris, rules)
        if info:
            info["source"] = f"{'Poly Haven' if src == 'ph' else 'Mint.gg'}:{sname}"
            info["license"] = "CC0-1.0"
            manifest["external"].append(info)

    with open(OUT_MANIFEST, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    tot_c = len(manifest["custom"])
    tot_e = len(manifest["external"])
    tot_kb = sum(x["raw_kb"] for x in manifest["custom"] + manifest["external"])
    print(f"\nALL PROPS BUILT: {tot_c} custom + {tot_e} external CC0 = {tot_c+tot_e} props ({tot_kb/1024:.2f} MB raw uncompressed)!", flush=True)


if __name__ == "__main__":
    main()
