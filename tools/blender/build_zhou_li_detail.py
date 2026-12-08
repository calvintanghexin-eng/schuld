#!/usr/bin/env python3
"""
Blender 4.2.23 LTS High-Craft 1990s Northern-Chinese Detail Packs for:
  - Scene 1 · Old Zhou (理发铺): 9 Draco GLBs (`barber_*.glb`)
  - Scene 2 · Old Li   (磨刀铺): 9 Draco GLBs (`sharp_*.glb`)

100% original procedural CC0 geometry matching Scene 3 Old Chen's 1280x720 craftsmanship bar.
Reuses semantic mat_* slots & crisp EDGE_SPLIT creases.

Run:
  /tmp/tools_3d/blender/blender --background --python tools/blender/build_zhou_li_detail.py
"""

import math
import os
import random
import subprocess
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

REPO = "/home/antigravity/calvintanghexin-eng/schuld"
OUT_RAW = "/tmp/tools_3d/raw_zhou_li_detail"
OUT_GLB = os.path.join(REPO, "baihui_game", "assets3d")
GLTF_TRANSFORM = "/tmp/tools_3d/npm_three/node_modules/.bin/gltf-transform"
os.makedirs(OUT_RAW, exist_ok=True)
os.makedirs(OUT_GLB, exist_ok=True)

MAT_DEFS = {
    "mat_wood":         ((0.48, 0.38, 0.28), 0.88),
    "mat_wood_dark":    ((0.14, 0.10, 0.08), 0.90),
    "mat_metal":        ((0.72, 0.73, 0.75), 0.34),
    "mat_metal_dark":   ((0.12, 0.12, 0.13), 0.48),
    "mat_blade":        ((0.88, 0.90, 0.92), 0.22),
    "mat_fabric":       ((0.68, 0.66, 0.62), 0.95),
    "mat_twine":        ((0.20, 0.16, 0.12), 0.95),
    "mat_paper":        ((0.88, 0.86, 0.80), 0.92),
    "mat_ceramic":      ((0.92, 0.92, 0.90), 0.24),
    "mat_dark_plastic": ((0.06, 0.06, 0.06), 0.38),
    "mat_stone":        ((0.48, 0.47, 0.45), 0.92),
    "mat_glass":        ((0.14, 0.16, 0.18), 0.15),
    "mat_hair":         ((0.05, 0.05, 0.05), 0.88),
    "mat_mirror":       ((0.86, 0.88, 0.90), 0.12),
    "mat_snow":         ((0.95, 0.95, 0.95), 0.88),
}


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)


def get_mat(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    rgb, rough = MAT_DEFS.get(name, ((0.5, 0.5, 0.5), 0.8))
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
        bsdf.inputs["Roughness"].default_value = rough
    return m


class MeshBuilder:
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mat_names = []
        self.mat_map = {}

    def mi(self, mat_name):
        if mat_name not in self.mat_map:
            self.mat_map[mat_name] = len(self.mat_names)
            self.mat_names.append(mat_name)
        return self.mat_map[mat_name]

    def _tag(self, faces, mat_name, smooth=False):
        idx = self.mi(mat_name)
        valid = []
        for f in faces:
            if f.is_valid:
                f.material_index = idx
                f.smooth = smooth
                valid.append(f)
        return valid

    def box(self, size, loc=(0, 0, 0), rot=(0, 0, 0), mat="mat_wood", bevel=0.0, smooth=False):
        sx, sy, sz = size
        xf = Matrix.Translation(loc) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1.0))
        ret = bmesh.ops.create_cube(self.bm, size=1.0, matrix=xf)
        faces = list({f for v in ret["verts"] for f in v.link_faces})
        if bevel > 0.0:
            edges = list({e for f in faces for e in f.edges})
            bret = bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, segments=1, profile=0.5, affect="EDGES", clamp_overlap=True)
            faces = [f for f in (set(faces) | set(bret.get("faces", []))) if f.is_valid]
        return self._tag(faces, mat, smooth=smooth)

    def cyl(self, r1, r2, depth, segs=16, loc=(0, 0, 0), rot=(0, 0, 0), mat="mat_metal", cap=True, smooth=True):
        xf = Matrix.Translation(loc) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        ret = bmesh.ops.create_cone(self.bm, cap_ends=cap, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth, matrix=xf)
        faces = list({f for v in ret["verts"] for f in v.link_faces})
        return self._tag(faces, mat, smooth=smooth)

    def tube(self, pts, radius, segs=8, mat="mat_metal_dark", closed=False, cap=True, r_fn=None, smooth=True):
        if len(pts) < 2:
            return []
        vec_pts = [Vector(p) for p in pts]
        rings = []
        n = len(vec_pts)
        prev_up = None
        for i, p in enumerate(vec_pts):
            if i == 0:
                t = (vec_pts[1] - vec_pts[0]).normalized() if not closed else (vec_pts[1] - vec_pts[-1]).normalized()
            elif i == n - 1:
                t = (vec_pts[-1] - vec_pts[-2]).normalized() if not closed else (vec_pts[0] - vec_pts[-2]).normalized()
            else:
                t = (vec_pts[i + 1] - vec_pts[i - 1]).normalized()
            if t.length < 1e-6:
                t = Vector((0, 0, 1))
            if prev_up is None:
                ref = Vector((0, 0, 1)) if abs(t.z) < 0.92 else Vector((1, 0, 0))
                u = t.cross(ref).normalized()
            else:
                u = prev_up - t * prev_up.dot(t)
                u = u.normalized() if u.length > 1e-5 else t.cross(Vector((1, 0, 0)) if abs(t.x) < 0.9 else Vector((0, 1, 0))).normalized()
            prev_up = u
            v = t.cross(u).normalized()
            rad = r_fn(i / max(1, n - 1)) if r_fn else radius
            rings.append([self.bm.verts.new(p + (u * math.cos(a) + v * math.sin(a)) * rad)
                          for a in [(s / segs) * math.pi * 2.0 for s in range(segs)]])
        faces = []
        for i in range(n if closed else n - 1):
            r0, r1 = rings[i], rings[(i + 1) % n]
            for s in range(segs):
                sn = (s + 1) % segs
                try:
                    faces.append(self.bm.faces.new((r0[s], r0[sn], r1[sn], r1[s])))
                except ValueError:
                    pass
        if cap and not closed:
            try:
                faces.append(self.bm.faces.new(list(reversed(rings[0]))))
                faces.append(self.bm.faces.new(rings[-1]))
            except ValueError:
                pass
        return self._tag(faces, mat, smooth=smooth)

    def lathe(self, profile, segs=22, loc=(0, 0, 0), rot=(0, 0, 0), mat="mat_metal", cap_bot=True, cap_top=True, smooth=True, deform_fn=None):
        xf = Matrix.Translation(loc) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        rings = []
        for r, z in profile:
            ring = []
            for s in range(segs):
                a = (s / segs) * math.pi * 2.0
                rr, zz = deform_fn(r, z, a) if deform_fn else (r, z)
                ring.append(self.bm.verts.new(xf @ Vector((math.cos(a) * rr, math.sin(a) * rr, zz))))
            rings.append(ring)
        faces = []
        for i in range(len(rings) - 1):
            r0, r1 = rings[i], rings[i + 1]
            for s in range(segs):
                sn = (s + 1) % segs
                faces.append(self.bm.faces.new((r0[s], r0[sn], r1[sn], r1[s])))
        if cap_bot and profile[0][0] > 1e-4:
            faces.append(self.bm.faces.new(list(reversed(rings[0]))))
        if cap_top and profile[-1][0] > 1e-4:
            faces.append(self.bm.faces.new(rings[-1]))
        return self._tag(faces, mat, smooth=smooth)

    def cloth_sheet(self, nx, ny, pos_fn, thick=0.006, mat="mat_fabric", smooth=True):
        gt, gb = [], []
        for iy in range(ny):
            v = iy / max(1, ny - 1)
            rt, rb = [], []
            for ix in range(nx):
                u = ix / max(1, nx - 1)
                p, noff = pos_fn(u, v)
                rt.append(self.bm.verts.new(p))
                rb.append(self.bm.verts.new(p + noff.normalized() * thick))
            gt.append(rt)
            gb.append(rb)
        fs = []
        for iy in range(ny - 1):
            for ix in range(nx - 1):
                fs.append(self.bm.faces.new((gt[iy][ix], gt[iy][ix+1], gt[iy+1][ix+1], gt[iy+1][ix])))
                fs.append(self.bm.faces.new((gb[iy][ix], gb[iy+1][ix], gb[iy+1][ix+1], gb[iy][ix+1])))
        for ix in range(nx - 1):
            fs.append(self.bm.faces.new((gt[0][ix], gb[0][ix], gb[0][ix+1], gt[0][ix+1])))
            fs.append(self.bm.faces.new((gt[-1][ix], gt[-1][ix+1], gb[-1][ix+1], gb[-1][ix])))
        for iy in range(ny - 1):
            fs.append(self.bm.faces.new((gt[iy][0], gt[iy+1][0], gb[iy+1][0], gb[iy][0])))
            fs.append(self.bm.faces.new((gt[iy][-1], gb[iy][-1], gb[iy+1][-1], gt[iy+1][-1])))
        return self._tag(fs, mat, smooth=smooth)

    def lump(self, radius, seed, loc=(0, 0, 0), scale=(1, 1, 1), subdiv=1, mat="mat_fabric", smooth=True):
        rng = random.Random(seed)
        ret = bmesh.ops.create_icosphere(self.bm, subdivisions=subdiv, radius=radius, matrix=Matrix.Translation(loc))
        ctr = Vector(loc)
        ph = [rng.uniform(0, 6.28) for _ in range(4)]
        for v in ret["verts"]:
            d = v.co - ctr
            dn = d.normalized() if d.length > 1e-6 else Vector((0, 0, 1))
            n = 1.0 + 0.20 * math.sin(dn.x * 4.1 + ph[0]) * math.cos(dn.y * 3.7 + ph[1]) + 0.14 * math.sin(dn.z * 5.2 + ph[2])
            v.co = ctr + Vector((d.x * n * scale[0], d.y * n * scale[1], d.z * n * scale[2]))
        return self._tag(list({f for v in ret["verts"] for f in v.link_faces}), mat, smooth=smooth)

    def export(self, edge_split_deg=40.0):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        for mn in self.mat_names:
            mesh.materials.append(get_mat(mn))
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.update()

        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)

        if edge_split_deg is not None:
            es = obj.modifiers.new("EdgeSplit", "EDGE_SPLIT")
            es.use_edge_angle = True
            es.split_angle = math.radians(edge_split_deg)
            bpy.ops.object.modifier_apply(modifier=es.name)

        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.quads_convert_to_tris()
        bpy.ops.object.mode_set(mode="OBJECT")

        tris = len(obj.data.polygons)
        raw_p = os.path.join(OUT_RAW, f"{self.name}.glb")
        out_p = os.path.join(OUT_GLB, f"{self.name}.glb")
        bpy.ops.export_scene.gltf(
            filepath=raw_p, export_format="GLB", use_selection=True,
            export_yup=True, export_normals=True, export_texcoords=False,
            export_materials="EXPORT", export_apply=True,
        )
        subprocess.run(
            [GLTF_TRANSFORM, "draco", raw_p, out_p, "--method", "edgebreaker",
             "--quantize-position", "12", "--quantize-normal", "9"],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
        kb = os.path.getsize(out_p) / 1024.0
        print(f"  [OK] {self.name:24s} tris={tris:5d}  draco={kb:5.1f} KB")
        return tris, kb


# ==============================================================================
# SCENE 1 · OLD ZHOU BARBERSHOP (理发铺) — 9 HIGH-CRAFT PROPS
# ==============================================================================

def build_barber_kettle():
    """1990s aluminum hot-water kettle (老式大铝水壶) + towel-steamer pot lid detail."""
    mb = MeshBuilder("barber_kettle")
    prof = [
        (0.095, 0.000), (0.112, 0.025), (0.116, 0.088), (0.110, 0.118),
        (0.098, 0.152), (0.068, 0.172), (0.064, 0.184), (0.069, 0.188),
    ]
    mb.lathe(prof, segs=22, mat="mat_metal")
    # Domed lid + Bakelite knob
    mb.lathe([(0.063, 0.186), (0.056, 0.200), (0.022, 0.208), (0.004, 0.210)], segs=18, mat="mat_metal")
    mb.lathe([(0.007, 0.208), (0.015, 0.222), (0.014, 0.230), (0.004, 0.232)], segs=12, mat="mat_dark_plastic")
    # S-curved spout
    sp = [(0.104, 0, 0.065), (0.145, 0, 0.088), (0.174, 0, 0.148), (0.194, 0, 0.196)]
    mb.tube(sp, 0.017, segs=10, mat="mat_metal", r_fn=lambda t: 0.020 * (1.0 - 0.36 * t))
    # Arched strap bail handle + dark Bakelite grip sleeve
    bail = [(math.cos(a) * 0.092, 0, 0.165 + math.sin(a) * 0.112) for a in [(i / 14.0) * math.pi for i in range(15)]]
    mb.tube(bail, 0.0045, segs=6, mat="mat_metal_dark")
    mb.cyl(0.011, 0.011, 0.082, segs=10, loc=(0, 0, 0.277), rot=(0, math.pi * 0.5, 0), mat="mat_dark_plastic")
    return mb.export(38.0)


def build_barber_steamer_pot():
    """Enamel/aluminum hot-towel sterilizer pot (消毒铝锅) with folded white towel peeking under askew lid."""
    mb = MeshBuilder("barber_steamer_pot")
    prof = [
        (0.115, 0.0), (0.122, 0.015), (0.125, 0.165), (0.134, 0.175),
        (0.122, 0.178), (0.118, 0.130),
    ]
    mb.lathe(prof, segs=22, mat="mat_metal", cap_top=False)
    for sx in (-1, 1):
        mb.tube([(sx * 0.124, -0.036, 0.135), (sx * 0.158, -0.026, 0.142),
                 (sx * 0.158,  0.026, 0.142), (sx * 0.124,  0.036, 0.135)], 0.0055, segs=6, mat="mat_dark_plastic")
    # Rolled steamed towels inside
    for ox, oy, r in [(-0.035, 0.01, 0.036), (0.04, -0.015, 0.034), (0.0, 0.04, 0.032)]:
        mb.cyl(r, r, 0.12, segs=12, loc=(ox, oy, 0.145), rot=(0.25, -0.2, 0.6), mat="mat_fabric")
    # Slightly askew aluminum lid
    mb.lathe([(0.132, 0.0), (0.120, 0.022), (0.045, 0.034), (0.004, 0.036)], segs=22,
             loc=(0.018, -0.012, 0.178), rot=(0.14, 0.18, 0.0), mat="mat_metal")
    mb.cyl(0.014, 0.016, 0.022, segs=10, loc=(0.024, -0.016, 0.218), rot=(0.14, 0.18, 0.0), mat="mat_dark_plastic")
    return mb.export(38.0)


def build_barber_bottles():
    """Cluster of vintage 1990s vanity bottles: hair tonic, talcum tin, bulb spray atomizer, comb cup + 3 combs."""
    mb = MeshBuilder("barber_bottles")
    # 1. Hair tonic ribbed bottle (发油瓶)
    mb.lathe([(0.025, 0.0), (0.027, 0.095), (0.024, 0.115), (0.011, 0.134), (0.011, 0.150)],
             segs=14, loc=(-0.085, 0.015, 0.0), mat="mat_glass")
    mb.cyl(0.013, 0.012, 0.022, segs=12, loc=(-0.085, 0.015, 0.160), mat="mat_dark_plastic")
    # 2. Classic white cylindrical talcum powder shaker tin (痱子粉盒)
    mb.lathe([(0.028, 0.0), (0.029, 0.122), (0.022, 0.136), (0.016, 0.148)],
             segs=16, loc=(-0.022, -0.020, 0.0), mat="mat_ceramic")
    mb.cyl(0.017, 0.017, 0.014, segs=14, loc=(-0.022, -0.020, 0.153), mat="mat_metal_dark")
    # 3. Bulb-squeeze glass flower-water spray atomizer (老式气囊喷壶)
    mb.lathe([(0.028, 0.0), (0.036, 0.035), (0.034, 0.072), (0.014, 0.095), (0.014, 0.112)],
             segs=16, loc=(0.048, 0.024, 0.0), mat="mat_ceramic")
    mb.cyl(0.016, 0.012, 0.026, segs=12, loc=(0.048, 0.024, 0.122), mat="mat_metal")
    mb.cyl(0.004, 0.003, 0.038, segs=8, loc=(0.068, 0.024, 0.128), rot=(0, math.pi * 0.5, 0), mat="mat_metal")
    mb.tube([(0.038, 0.024, 0.126), (0.012, 0.042, 0.114), (-0.004, 0.056, 0.088)], 0.004, segs=6, mat="mat_dark_plastic")
    mb.lump(0.022, 102, loc=(-0.008, 0.062, 0.068), scale=(0.95, 0.95, 1.25), mat="mat_dark_plastic")
    # 4. Metal disinfectant jar holding 3 toothed barber combs (消毒梳子筒)
    mb.lathe([(0.030, 0.0), (0.032, 0.098), (0.034, 0.102), (0.029, 0.102), (0.028, 0.012)],
             segs=16, loc=(0.118, -0.018, 0.0), mat="mat_metal", cap_top=False)
    for cx, cy, rx, ry in [(-0.010, 0.004, 0.12, -0.18), (0.008, -0.006, -0.14, 0.22), (0.002, 0.009, 0.18, 0.08)]:
        mb.box((0.024, 0.004, 0.155), (0.118 + cx, -0.018 + cy, 0.095), rot=(rx, ry, cx * 30), mat="mat_dark_plastic")
        for ti in range(6):
            mb.box((0.012, 0.003, 0.004), (0.118 + cx + 0.012, -0.018 + cy, 0.115 + ti * 0.010), rot=(rx, ry, cx * 30), mat="mat_dark_plastic")
    return mb.export(38.0)


def build_barber_dryer():
    """Vintage 1980s heavy chrome cylindrical hair dryer (老式铁壳吹风机) + coiled black cord."""
    mb = MeshBuilder("barber_dryer")
    # Chrome cylindrical barrel + flared snout + rear fan dome (resting sideways on counter z=0)
    mb.lathe([(0.022, -0.095), (0.024, -0.045), (0.040, -0.010), (0.044, 0.045), (0.042, 0.085), (0.028, 0.100)],
             segs=18, loc=(0, 0, 0.042), rot=(0, math.pi * 0.5, 0), mat="mat_metal")
    mb.cyl(0.036, 0.036, 0.008, segs=14, loc=(0.098, 0, 0.042), rot=(0, math.pi * 0.5, 0), mat="mat_dark_plastic")
    # Flared Bakelite handle tilted backward
    mb.box((0.032, 0.026, 0.118), (0.015, -0.065, 0.022), rot=(1.32, 0.08, -0.28), mat="mat_dark_plastic", bevel=0.005)
    # Looped cord lying on table
    cord = [(0.03 + math.cos(t) * 0.065, -0.13 + math.sin(t) * 0.048, 0.005) for t in [i * 0.45 for i in range(14)]]
    mb.tube(cord, 0.0038, segs=6, mat="mat_dark_plastic")
    return mb.export(38.0)


def build_barber_basin_stand():
    """Vintage 1990s wooden washbasin stand (老式搪瓷脸盆架) with rolled-rim enamel basin & side towel bar."""
    mb = MeshBuilder("barber_basin_stand")
    H = 0.72
    R = 0.165
    # 4 slightly splayed wooden legs + lower shelf ring + top basin ring
    for k in range(4):
        a = (k / 4.0) * math.pi * 2.0 + math.pi * 0.25
        mb.tube([(math.cos(a) * (R + 0.04), math.sin(a) * (R + 0.04), 0.0),
                 (math.cos(a) * R, math.sin(a) * R, H)], 0.014, segs=8, mat="mat_wood_dark")
    for rz, rr in [(0.24, R + 0.022), (H - 0.015, R)]:
        pts = [(math.cos(a) * rr, math.sin(a) * rr, rz) for a in [(s / 24) * 6.28318 for s in range(24)]]
        mb.tube(pts, 0.012, segs=8, mat="mat_wood_dark", closed=True)
    # Slatted lower shelf for soap/mug
    for sy in (-0.09, -0.03, 0.03, 0.09):
        mb.box((0.28, 0.038, 0.012), (0, sy, 0.246), mat="mat_wood")
    # Tall back towel rail posts + crossbar
    for sx in (-0.125, 0.125):
        mb.cyl(0.012, 0.011, 0.44, segs=8, loc=(sx, -R + 0.01, H + 0.21), mat="mat_wood_dark")
    mb.cyl(0.010, 0.010, 0.36, segs=8, loc=(0, -R + 0.01, H + 0.38), rot=(0, math.pi * 0.5, 0), mat="mat_wood_dark")
    # Draped terry hand towel hanging over crossbar
    def tw_fn(u, v):
        x = (u - 0.5) * 0.24
        if v < 0.22:
            ang = (v / 0.22) * math.pi
            return Vector((x, -R + 0.01 + math.cos(ang) * 0.018, H + 0.38 + math.sin(ang) * 0.018)), Vector((0, math.cos(ang), math.sin(ang)))
        t = (v - 0.22) / 0.78
        w = 0.008 * math.sin(u * 18.0 + t * 3.0)
        return Vector((x, -R - 0.01 + w, H + 0.38 - t * 0.31)), Vector((0, -1, 0))
    mb.cloth_sheet(12, 12, tw_fn, thick=0.005, mat="mat_fabric")
    # Classic white enamel washbasin nested in top ring
    bprof = [(0.112, H - 0.088), (0.148, H - 0.072), (0.172, H + 0.008), (0.194, H + 0.018),
             (0.186, H + 0.026), (0.162, H + 0.010), (0.140, H - 0.064), (0.106, H - 0.078)]
    mb.lathe(bprof, segs=24, mat="mat_ceramic")
    return mb.export(40.0)


def build_barber_radiator():
    """Heavy 7-section 1990s cast-iron steam heating radiator (老式铸铁暖气片, W=0.62, H=0.62m)."""
    mb = MeshBuilder("barber_radiator")
    n_sec = 7
    for i in range(n_sec):
        rx = -0.27 + i * (0.54 / (n_sec - 1))
        for ry in (-0.042, 0.0, 0.042):
            mb.cyl(0.018, 0.018, 0.54, segs=10, loc=(rx, ry, 0.35), mat="mat_metal_dark")
        mb.box((0.040, 0.125, 0.068), (rx, 0, 0.62), mat="mat_metal_dark", bevel=0.008, smooth=True)
        mb.box((0.040, 0.125, 0.068), (rx, 0, 0.08), mat="mat_metal_dark", bevel=0.008, smooth=True)
        if i in (0, n_sec - 1):
            mb.cyl(0.016, 0.022, 0.08, segs=8, loc=(rx, 0, 0.04), mat="mat_metal_dark")
    # Top & bottom tie manifolds + side pipe + round wheel valve!
    mb.cyl(0.024, 0.024, 0.62, segs=10, loc=(0, 0, 0.62), rot=(0, math.pi * 0.5, 0), mat="mat_metal_dark")
    mb.cyl(0.024, 0.024, 0.62, segs=10, loc=(0, 0, 0.08), rot=(0, math.pi * 0.5, 0), mat="mat_metal_dark")
    mb.cyl(0.016, 0.016, 0.16, segs=8, loc=(0.35, 0, 0.62), rot=(0, math.pi * 0.5, 0), mat="mat_metal")
    # Valve wheel
    mb.cyl(0.006, 0.006, 0.055, segs=6, loc=(0.36, 0, 0.655), mat="mat_metal")
    wheel = [(0.36 + math.cos(a) * 0.032, math.sin(a) * 0.032, 0.682) for a in [(s / 14) * 6.28318 for s in range(14)]]
    mb.tube(wheel, 0.0055, segs=6, mat="mat_metal", closed=True)
    return mb.export(40.0)


def build_barber_fusebox():
    """1990s wooden wall electric meter & knife-switch fusebox (老式电表闸刀箱, faces +Y in Blender)."""
    mb = MeshBuilder("barber_fusebox")
    mb.box((0.30, 0.022, 0.42), (0, 0.011, 0), mat="mat_wood_dark", bevel=0.002)
    # Recessed black round/square electricity meter (电表) on upper half
    mb.box((0.16, 0.088, 0.18), (0, 0.060, 0.08), mat="mat_dark_plastic", bevel=0.004)
    mb.box((0.105, 0.006, 0.055), (0, 0.105, 0.105), mat="mat_paper")
    # Porcelain knife-switch block (瓷底闸刀开关) on lower half
    mb.box((0.14, 0.034, 0.11), (0, 0.036, -0.10), mat="mat_ceramic", bevel=0.002)
    mb.box((0.016, 0.058, 0.016), (-0.032, 0.068, -0.10), rot=(0.45, 0, 0), mat="mat_metal")
    mb.box((0.016, 0.058, 0.016), ( 0.032, 0.068, -0.10), rot=(0.45, 0, 0), mat="mat_metal")
    mb.cyl(0.010, 0.010, 0.095, segs=8, loc=(0, 0.090, -0.072), rot=(0, math.pi * 0.5, 0), mat="mat_dark_plastic")
    # Twin ceramic fuse caps
    for sx in (-0.095, 0.095):
        mb.cyl(0.015, 0.013, 0.036, segs=10, loc=(sx, 0.038, -0.10), rot=(math.pi * 0.5, 0, 0), mat="mat_ceramic")
    # Vertical steel conduit pipe rising 0.88m toward ceiling
    mb.cyl(0.011, 0.011, 0.88, segs=8, loc=(0, 0.018, 0.62), mat="mat_metal_dark")
    return mb.export(35.0)


def build_barber_hanging_cape():
    """Hanging white/grey cloth barber cape/apron (挂墙理发围布) folded softly from a peg hook."""
    mb = MeshBuilder("barber_hanging_cape")
    def fn(u, v):
        # Pinched narrow at top peg (v=0), flaring into heavy pleated vertical folds downward (v=1)
        w = 0.04 + 0.24 * (v ** 0.72)
        x = (u - 0.5) * w + math.sin(v * 2.4) * 0.012
        fold = (0.022 * math.sin((u - 0.5) * 20.0) + 0.010 * math.cos(u * 33.0)) * (0.25 + 0.75 * v)
        y = 0.035 + fold + 0.014 * v
        z = -v * 0.78 + 0.018 * math.cos(u * 12.0) * v
        return Vector((x, y, z)), Vector((0, 1, 0))
    mb.cloth_sheet(14, 16, fn, thick=0.006, mat="mat_fabric")
    return mb.export(55.0)


def build_barber_hair_tuft():
    """Curved tiny dark clipped hair tuft for InstancedMesh floor scatter around barber chair."""
    mb = MeshBuilder("barber_hair_tuft")
    mb.tube([(-0.022, -0.006, 0.0025), (-0.006, 0.008, 0.003), (0.012, 0.005, 0.0025), (0.024, -0.004, 0.002)],
            0.0026, segs=4, mat="mat_hair", r_fn=lambda t: 0.0032 * math.sin(max(0.15, t * math.pi)))
    return mb.export(60.0)


# ==============================================================================
# SCENE 2 · OLD LI SHARPENER SHED (磨刀铺) — 9 HIGH-CRAFT PROPS
# ==============================================================================

def build_sharp_door_sealed():
    """Narrow northern timber shed door sealed with crooked torn newspaper draft strips (faces +X!)."""
    mb = MeshBuilder("sharp_door_sealed")
    rng = random.Random(202)
    DW, DH = 0.78, 1.88
    # Outer jamb posts & lintel
    mb.box((0.085, 0.068, DH + 0.05), (0.038, -DW * 0.5 - 0.034, (DH + 0.05) * 0.5), mat="mat_wood_dark", bevel=0.003)
    mb.box((0.085, 0.068, DH + 0.05), (0.038,  DW * 0.5 + 0.034, (DH + 0.05) * 0.5), mat="mat_wood_dark", bevel=0.003)
    mb.box((0.095, DW + 0.14, 0.085), (0.042, 0, DH + 0.04), mat="mat_wood_dark", bevel=0.003)
    mb.box((0.115, DW + 0.10, 0.052), (0.052, 0, 0.026), mat="mat_wood_dark", bevel=0.004)
    # 5 vertical tongue-and-groove timber planks with V-grooves
    n_p = 5
    pw = (DW - 0.008 * (n_p + 1)) / n_p
    for i in range(n_p):
        py = -DW * 0.5 + 0.008 + pw * 0.5 + i * (pw + 0.008)
        mb.box((0.034, pw, DH - 0.05), (0.017 + (i % 2) * 0.002, py, 0.05 + (DH - 0.05) * 0.5), mat="mat_wood", bevel=0.003)
    mb.box((0.008, DW, DH), (0.002, 0, DH * 0.5), mat="mat_wood_dark")
    # Heavy Z-brace battens & forged ring latch
    for bz in (0.34, 1.54):
        mb.box((0.026, DW - 0.04, 0.095), (0.044, 0, bz), mat="mat_wood_dark", bevel=0.002)
    dlen = math.hypot(DW - 0.14, 1.12)
    dang = math.atan2(1.12, DW - 0.14)
    mb.box((0.022, dlen, 0.082), (0.042, 0, 0.94), rot=(dang, 0, 0), mat="mat_wood_dark", bevel=0.002)
    mb.box((0.012, 0.24, 0.048), (0.058, DW * 0.5 - 0.12, 0.96), mat="mat_metal_dark")
    mb.cyl(0.009, 0.009, 0.24, segs=8, loc=(0.070, DW * 0.5 - 0.06, 0.96), rot=(math.pi * 0.5, 0, 0), mat="mat_metal")
    # Overlapping crooked hand-torn white newspaper sealing strips pasted across ALL 4 door cracks!
    for sy in (-1, 1):
        base_y = sy * (DW * 0.5 - 0.005)
        for seg in range(7):
            zc = 0.18 + seg * 0.25 + rng.uniform(-0.02, 0.02)
            mb.box((0.006, 0.078 + rng.uniform(-0.012, 0.016), 0.275),
                   (0.062 + (seg % 2) * 0.004, base_y + rng.uniform(-0.012, 0.012), zc),
                   rot=(rng.uniform(-0.06, 0.06), 0, 0), mat="mat_paper")
    for seg in range(4):
        yc = -0.28 + seg * 0.19
        mb.box((0.006, 0.22, 0.076 + rng.uniform(-0.01, 0.014)),
               (0.064 + (seg % 2) * 0.003, yc, DH - 0.01 + rng.uniform(-0.01, 0.01)),
               rot=(rng.uniform(-0.07, 0.07), 0, 0), mat="mat_paper")
    # Thick stuffed rolled cloth rags & crumpled newspapers jammed hard under bottom door crack!
    for ny, nl in [(-0.24, 0.30), (0.04, 0.28), (0.28, 0.24)]:
        mb.cyl(0.024, 0.020, nl, segs=10, loc=(0.068, ny, 0.068), rot=(math.pi * 0.5, rng.uniform(-0.06, 0.06), rng.uniform(-0.08, 0.08)), mat="mat_paper")
    return mb.export(35.0)


def build_sharp_cotton_curtain():
    """Quilted padded northern winter cotton door curtain (北方厚棉门帘) tied aside (faces +X!)."""
    mb = MeshBuilder("sharp_cotton_curtain")
    def fn(u, v):
        # Gathered toward -Y side around mid-height (v~0.58) by a twine tie-back
        pinch = 1.0 - 0.42 * math.exp(-((v - 0.58) / 0.20) ** 2)
        y = u * 0.42 * pinch
        quilt = 0.016 * math.sin(u * 22.0) * pinch + 0.009 * math.sin(v * 28.0)
        x = 0.045 + quilt + 0.025 * (1.0 - pinch)
        z = (1.0 - v) * 1.82
        return Vector((x, y, z)), Vector((1, 0, 0))
    mb.cloth_sheet(14, 18, fn, thick=0.022, mat="mat_fabric")
    # Tie-back twine band around waist
    mb.tube([(0.02, -0.02, 0.76), (0.09, 0.14, 0.76), (0.08, 0.27, 0.76), (0.02, 0.25, 0.76)], 0.007, segs=6, mat="mat_twine")
    mb.box((0.045, 0.50, 0.045), (0.035, 0.22, 1.84), mat="mat_wood_dark")
    return mb.export(50.0)


def build_sharp_stovepipe_rag():
    """Disconnected iron stovepipe elbow (铁皮烟囱弯头) + round wall flue stuffed with crumpled rag!"""
    mb = MeshBuilder("sharp_stovepipe_rag")
    # Floor-resting disconnected 90-degree sheet-metal chimney elbow
    pts = [(-0.18, 0, 0.058), (-0.06, 0, 0.058), (0.01, 0, 0.072), (0.05, 0, 0.125), (0.06, 0, 0.26), (0.06, 0, 0.48)]
    mb.tube(pts, 0.052, segs=16, mat="mat_metal_dark", cap=False)
    for z in (0.16, 0.34, 0.47):
        pts_r = [(0.06 + math.cos(a) * 0.056, math.sin(a) * 0.056, z) for a in [(s / 16) * 6.28318 for s in range(16)]]
        mb.tube(pts_r, 0.004, segs=6, mat="mat_metal", closed=True)
    # Stuffed crumpled rag protruding straight out the open bottom mouth (forensic CO detail!)
    mb.lump(0.052, 222, loc=(-0.18, 0.0, 0.058), scale=(1.15, 0.92, 0.88), mat="mat_fabric")
    mb.lump(0.036, 223, loc=(-0.22, 0.018, 0.052), scale=(1.2, 0.85, 0.8), mat="mat_fabric")
    return mb.export(38.0)


def build_sharp_wood_bucket():
    """Traditional iron-hooped tapered wooden water bucket (木箍磨刀水桶) + ice slush + water ladle (水瓢)."""
    mb = MeshBuilder("sharp_wood_bucket")
    n_staves = 16
    H = 0.285
    rb, rt = 0.128, 0.158
    for i in range(n_staves):
        a = (i / n_staves) * math.pi * 2.0
        rm = (rb + rt) * 0.5
        tilt = math.atan2(rt - rb, H)
        mb.box((0.016, 0.054, H), (math.cos(a) * rm, math.sin(a) * rm, H * 0.5),
               rot=(0, tilt, a), mat="mat_wood", bevel=0.0015)
    mb.cyl(rb - 0.004, rb - 0.004, 0.018, segs=16, loc=(0, 0, 0.018), mat="mat_wood_dark")
    # 2 raised forged iron hoops (铁箍)
    for hz, hr in [(0.068, rb + (rt - rb) * 0.24 + 0.009), (0.225, rb + (rt - rb) * 0.79 + 0.009)]:
        pts = [(math.cos(a) * hr, math.sin(a) * hr, hz) for a in [(s / 24) * 6.28318 for s in range(24)]]
        mb.tube(pts, 0.0065, segs=6, mat="mat_metal_dark", closed=True)
    # Frosted frozen water disc inside
    mb.cyl(0.142, 0.142, 0.008, segs=18, loc=(0, 0, 0.225), mat="mat_mirror")
    # Tin water ladle (水瓢) resting slanted across bucket rim
    mb.lathe([(0.038, 0.0), (0.054, 0.038), (0.058, 0.050), (0.050, 0.050), (0.044, 0.008)],
             segs=14, loc=(0.045, 0.0, 0.232), rot=(0.25, -0.35, 0.2), mat="mat_metal", cap_top=False)
    mb.cyl(0.008, 0.010, 0.22, segs=8, loc=(0.145, -0.025, 0.292), rot=(0.18, math.pi * 0.5 - 0.42, -0.22), mat="mat_wood")
    return mb.export(35.0)


def build_sharp_tool_rack():
    """Hanging wooden wall tool rack (挂墙磨刀工具板) with 3 steel files, pincers, mallet, emery roll (faces +Y)."""
    mb = MeshBuilder("sharp_tool_rack")
    mb.box((0.58, 0.022, 0.088), (0, 0.011, 0), mat="mat_wood_dark", bevel=0.002)
    mb.box((0.56, 0.028, 0.020), (0, 0.032, -0.018), mat="mat_wood", bevel=0.001)
    # 3 hanging steel files/rasps (旧锉刀)
    for fx, flen, fw in [(-0.20, 0.22, 0.022), (-0.11, 0.19, 0.016), (-0.03, 0.25, 0.026)]:
        mb.lathe([(0.008, 0.0), (0.014, 0.045), (0.012, 0.095), (0.005, 0.105)], segs=10, loc=(fx, 0.034, 0.002), mat="mat_wood")
        mb.box((fw, 0.007, flen), (fx, 0.034, -flen * 0.5 - 0.005), mat="mat_metal")
    # Forged blacksmith pincers/pliers (老铁钳)
    for sx in (-1, 1):
        mb.tube([(0.085 + sx * 0.006, 0.034, 0.055), (0.085 + sx * 0.022, 0.034, 0.032),
                 (0.085, 0.034, 0.0), (0.085 - sx * 0.020, 0.034, -0.145)], 0.0065, segs=6, mat="mat_metal_dark")
    # Wooden carpenter/blade mallet (木槌)
    mb.box((0.098, 0.052, 0.056), (0.195, 0.042, 0.022), mat="mat_wood", bevel=0.004)
    mb.cyl(0.011, 0.014, 0.24, segs=8, loc=(0.195, 0.042, -0.115), mat="mat_wood_dark")
    # Hanging coiled emery cloth roll (砂布卷)
    mb.cyl(0.032, 0.032, 0.085, segs=14, loc=(-0.27, 0.052, 0.0), rot=(0, math.pi * 0.5, 0), mat="mat_paper", cap=False)
    return mb.export(35.0)


def build_sharp_bellows():
    """Classic northern-Chinese wooden box stove bellows (老式木风箱, L=0.50, W=0.21, H=0.27m)."""
    mb = MeshBuilder("sharp_bellows")
    L, W, H = 0.48, 0.21, 0.27
    # Main paneled pine box + recessed side planks + end framing battens
    mb.box((L, W, H), (0, 0, H * 0.5), mat="mat_wood", bevel=0.003)
    for sx in (-1, 1):
        mb.box((0.032, W + 0.014, H + 0.012), (sx * (L * 0.5 - 0.012), 0, H * 0.5), mat="mat_wood_dark", bevel=0.002)
    for sz in (0.024, H - 0.016):
        mb.box((L + 0.012, W + 0.014, 0.028), (0, 0, sz), mat="mat_wood_dark", bevel=0.002)
    # 2 side wooden feet runners
    for sy in (-W * 0.36, W * 0.36):
        mb.box((L + 0.04, 0.036, 0.024), (0, sy, 0.012), mat="mat_wood_dark")
    # Side bottom wooden air-intake flap & iron blast nozzle pointing toward stove!
    mb.box((0.12, 0.042, 0.088), (0, W * 0.5 + 0.021, 0.072), mat="mat_wood_dark")
    mb.cyl(0.022, 0.016, 0.11, segs=10, loc=(0, W * 0.5 + 0.085, 0.072), rot=(math.pi * 0.5, 0, 0), mat="mat_metal_dark")
    # Protruding twin piston push-rods + smooth worn T-handle grip!
    for sy in (-0.036, 0.036):
        mb.cyl(0.0085, 0.0085, 0.22, segs=8, loc=(L * 0.5 + 0.10, sy, H * 0.52), rot=(0, math.pi * 0.5, 0), mat="mat_wood")
    mb.cyl(0.015, 0.015, 0.155, segs=10, loc=(L * 0.5 + 0.21, 0, H * 0.52), rot=(math.pi * 0.5, 0, 0), mat="mat_wood_dark")
    return mb.export(35.0)


def build_sharp_stone_stubs():
    """Cluster of 3 worn grooved whetstone stubs (旧残磨刀石块), crumpled slurry rag, and small brush."""
    mb = MeshBuilder("sharp_stone_stubs")
    mb.box((0.125, 0.058, 0.034), (-0.04, 0.02, 0.017), rot=(0, 0, 0.16), mat="mat_stone", bevel=0.005)
    mb.box((0.095, 0.048, 0.026), (-0.03, 0.015, 0.046), rot=(0.04, -0.05, -0.22), mat="mat_stone", bevel=0.004)
    mb.box((0.078, 0.044, 0.022), (0.065, -0.025, 0.011), rot=(0, 0, 0.65), mat="mat_stone", bevel=0.004)
    # Crumpled damp rag used to wipe whetstone slot clean!
    mb.lump(0.038, 255, loc=(0.068, 0.048, 0.022), scale=(1.35, 1.05, 0.52), mat="mat_fabric")
    # Small wooden-backed bristle brush
    mb.box((0.105, 0.034, 0.014), (-0.015, -0.068, 0.018), rot=(0, 0, -0.14), mat="mat_wood_dark", bevel=0.002)
    mb.box((0.096, 0.028, 0.014), (-0.015, -0.068, 0.007), rot=(0, 0, -0.14), mat="mat_fabric")
    return mb.export(38.0)


def build_sharp_news_bundle():
    """Twine-tied stack of old newspapers (旧报纸捆) + 3 loose jagged torn strips beside it."""
    mb = MeshBuilder("sharp_news_bundle")
    rng = random.Random(266)
    for k in range(8):
        mb.box((0.30, 0.22, 0.011), (rng.uniform(-0.008, 0.008), rng.uniform(-0.006, 0.006), 0.006 + k * 0.0115),
               rot=(0, 0, rng.uniform(-0.05, 0.05)), mat="mat_paper", bevel=0.001)
    # Crossed twine rope tying the bundle
    mb.tube([(-0.155, 0, 0.002), (-0.155, 0, 0.098), (0.155, 0, 0.098), (0.155, 0, 0.002)], 0.0042, segs=5, mat="mat_twine", closed=True)
    mb.tube([(0, -0.115, 0.002), (0, -0.115, 0.099), (0, 0.115, 0.099), (0, 0.115, 0.002)], 0.0042, segs=5, mat="mat_twine", closed=True)
    # Loose torn strips left over from sealing door/window cracks
    for lx, ly, yaw, ll in [(0.23, 0.05, 0.42, 0.24), (0.19, -0.14, -0.68, 0.20), (-0.21, 0.12, 1.15, 0.18)]:
        mb.box((ll, 0.052, 0.003), (lx, ly, 0.003), rot=(0.04, -0.03, yaw), mat="mat_paper")
    return mb.export(35.0)


def build_sharp_hanging_apron():
    """Stiff canvas/leather knife-sharpener apron (磨刀匠帆布围裙) hanging on wall nail (faces +Y)."""
    mb = MeshBuilder("sharp_hanging_apron")
    def fn(u, v):
        w = 0.22 + 0.18 * smooth_step(0.28, 0.48, v)
        x = (u - 0.5) * w
        fold = 0.015 * math.sin((u - 0.5) * 16.0) * (0.3 + 0.7 * v)
        return Vector((x, 0.025 + fold, -v * 0.82)), Vector((0, 1, 0))
    mb.cloth_sheet(12, 14, fn, thick=0.007, mat="mat_wood")
    # Neck loop strap over nail
    mb.tube([(-0.08, 0.024, 0.0), (-0.04, 0.020, 0.14), (0.0, 0.016, 0.19), (0.04, 0.020, 0.14), (0.08, 0.024, 0.0)],
            0.006, segs=5, mat="mat_twine")
    # Front waist tool pocket
    mb.box((0.21, 0.016, 0.13), (0, 0.038, -0.44), mat="mat_wood_dark")
    return mb.export(50.0)


def smooth_step(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / max(1e-5, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def main():
    print("Building High-Craft Detail Packs for Scene 1 (Old Zhou) & Scene 2 (Old Li) — 18 GLBs...")
    builders = [
        # Scene 1 · Old Zhou (barbershop)
        build_barber_kettle,
        build_barber_steamer_pot,
        build_barber_bottles,
        build_barber_dryer,
        build_barber_basin_stand,
        build_barber_radiator,
        build_barber_fusebox,
        build_barber_hanging_cape,
        build_barber_hair_tuft,
        # Scene 2 · Old Li (sharpener shed)
        build_sharp_door_sealed,
        build_sharp_cotton_curtain,
        build_sharp_stovepipe_rag,
        build_sharp_wood_bucket,
        build_sharp_tool_rack,
        build_sharp_bellows,
        build_sharp_stone_stubs,
        build_sharp_news_bundle,
        build_sharp_hanging_apron,
    ]
    tot_t, tot_kb = 0, 0.0
    for fn in builders:
        reset_scene()
        t, kb = fn()
        tot_t += t
        tot_kb += kb
    print(f"\nDONE! {len(builders)} GLBs exported -> {tot_t:,} tris, {tot_kb:.1f} KB Draco total.")


if __name__ == "__main__":
    main()
