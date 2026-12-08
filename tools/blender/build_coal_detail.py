#!/usr/bin/env python3
"""
Blender 4.2.23 LTS High-Craft 1990s Northern-Chinese Coal Shop Detail Pack (Scene 3 · Old Chen)
for 《送终 · The Last Trade》 — 100% original procedural CC0 hard-surface & organic geometry.

Exports 15 Draco-compressed GLBs into baihui_game/assets3d/ with semantic mat_* slots
and crisp EDGE_SPLIT creases designed to shine under 1280x720 1-bit dithering + 12-tap SSAO.

Run:
  /tmp/tools_3d/blender/blender --background --python tools/blender/build_coal_detail.py
"""

import math
import os
import random
import subprocess
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

REPO = "/home/antigravity/calvintanghexin-eng/schuld"
OUT_RAW = "/tmp/tools_3d/raw_coal_detail"
OUT_GLB = os.path.join(REPO, "baihui_game", "assets3d")
GLTF_TRANSFORM = "/tmp/tools_3d/npm_three/node_modules/.bin/gltf-transform"
os.makedirs(OUT_RAW, exist_ok=True)
os.makedirs(OUT_GLB, exist_ok=True)

MAT_DEFS = {
    "mat_wood":         ((0.46, 0.36, 0.26), 0.88),
    "mat_wood_dark":    ((0.14, 0.10, 0.08), 0.90),
    "mat_metal":        ((0.68, 0.69, 0.71), 0.36),
    "mat_metal_dark":   ((0.12, 0.12, 0.13), 0.48),
    "mat_fabric":       ((0.52, 0.45, 0.35), 0.95),
    "mat_twine":        ((0.20, 0.16, 0.12), 0.95),
    "mat_coal":         ((0.04, 0.04, 0.04), 0.72),
    "mat_ash":          ((0.76, 0.74, 0.70), 0.95),
    "mat_paper":        ((0.86, 0.83, 0.76), 0.92),
    "mat_ceramic":      ((0.90, 0.90, 0.88), 0.25),
    "mat_dark_plastic": ((0.06, 0.06, 0.06), 0.38),
    "mat_stone":        ((0.44, 0.42, 0.40), 0.92),
    "mat_brick":        ((0.48, 0.28, 0.22), 0.92),
    "mat_glass":        ((0.06, 0.07, 0.08), 0.15),
    "mat_snow":         ((0.95, 0.95, 0.93), 0.88),
    "mat_chalk":        ((0.96, 0.95, 0.92), 0.95),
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
    """Clean bmesh helper supporting per-primitive semantic material slots & crisp shading."""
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
        verts = ret["verts"]
        faces = list({f for v in verts for f in v.link_faces})
        if bevel > 0.0:
            edges = list({e for f in faces for e in f.edges})
            bret = bmesh.ops.bevel(
                self.bm, geom=edges, offset=bevel, segments=1,
                profile=0.5, affect="EDGES", clamp_overlap=True
            )
            faces = [f for f in (set(faces) | set(bret.get("faces", []))) if f.is_valid]
        return self._tag(faces, mat, smooth=smooth)

    def cyl(self, r1, r2, depth, segs=16, loc=(0, 0, 0), rot=(0, 0, 0), mat="mat_metal", cap=True, smooth=True):
        xf = Matrix.Translation(loc) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        ret = bmesh.ops.create_cone(
            self.bm, cap_ends=cap, cap_tris=False, segments=segs,
            radius1=r1, radius2=r2, depth=depth, matrix=xf
        )
        verts = ret["verts"]
        faces = list({f for v in verts for f in v.link_faces})
        return self._tag(faces, mat, smooth=smooth)

    def tube(self, pts, radius, segs=8, mat="mat_metal_dark", closed=False, cap=True, r_fn=None, smooth=True):
        """Swept tube along 3D polyline points."""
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
                u = (prev_up - t * prev_up.dot(t))
                if u.length < 1e-5:
                    ref = Vector((0, 0, 1)) if abs(t.z) < 0.92 else Vector((1, 0, 0))
                    u = t.cross(ref).normalized()
                else:
                    u.normalize()
            prev_up = u
            v = t.cross(u).normalized()
            frac = i / max(1, n - 1)
            rad = r_fn(frac) if r_fn else radius
            ring = []
            for s in range(segs):
                a = (s / segs) * math.pi * 2.0
                pos = p + (u * math.cos(a) + v * math.sin(a)) * rad
                ring.append(self.bm.verts.new(pos))
            rings.append(ring)

        faces = []
        r_count = n if closed else n - 1
        for i in range(r_count):
            r0 = rings[i]
            r1 = rings[(i + 1) % n]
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
        """profile = list of (radius, z) bottom->top."""
        xf = Matrix.Translation(loc) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        rings = []
        for r, z in profile:
            ring = []
            for s in range(segs):
                a = (s / segs) * math.pi * 2.0
                rr, zz = (deform_fn(r, z, a) if deform_fn else (r, z))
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

    def lump(self, radius, seed, loc=(0, 0, 0), scale=(1, 1, 1), subdiv=1, mat="mat_coal", smooth=False):
        rng = random.Random(seed)
        xf = Matrix.Translation(loc)
        ret = bmesh.ops.create_icosphere(self.bm, subdivisions=subdiv, radius=radius, matrix=xf)
        verts = ret["verts"]
        ctr = Vector(loc)
        ph = [rng.uniform(0, 6.28) for _ in range(6)]
        for v in verts:
            d = (v.co - ctr)
            dn = d.normalized() if d.length > 1e-6 else Vector((0, 0, 1))
            n = (
                1.0
                + 0.24 * math.sin(dn.x * 3.7 + ph[0]) * math.cos(dn.y * 3.3 + ph[1])
                + 0.16 * math.sin(dn.z * 5.1 + ph[2])
                + rng.uniform(-0.10, 0.10)
            )
            v.co = ctr + Vector((d.x * n * scale[0], d.y * n * scale[1], d.z * n * scale[2]))
        faces = list({f for v in verts for f in v.link_faces})
        return self._tag(faces, mat, smooth=smooth)

    def export(self, edge_split_deg=42.0):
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

        tri_count = len(obj.data.polygons)
        raw_path = os.path.join(OUT_RAW, f"{self.name}.glb")
        out_path = os.path.join(OUT_GLB, f"{self.name}.glb")
        bpy.ops.export_scene.gltf(
            filepath=raw_path,
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_normals=True,
            export_texcoords=False,
            export_materials="EXPORT",
            export_apply=True,
        )
        subprocess.run(
            [GLTF_TRANSFORM, "draco", raw_path, out_path,
             "--method", "edgebreaker",
             "--quantize-position", "12",
             "--quantize-normal", "9"],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
        kb = os.path.getsize(out_path) / 1024.0
        print(f"  [OK] {self.name:22s} tris={tri_count:5d}  draco={kb:5.1f} KB  mats={self.mat_names}")
        return tri_count, kb


# ==============================================================================
# 15 AUTHENTIC 1990s NORTHERN-CHINESE COAL SHOP PROPS (Blender Z-up, meters)
# ==============================================================================

def build_crate_slatted():
    """Rough slatted northern-Chinese wooden shipping crate (W=0.72, D=0.44, H=0.39) with real gaps & Z-braces."""
    mb = MeshBuilder("coal_crate_slatted")
    rng = random.Random(301)
    W, D, H = 0.72, 0.44, 0.39
    post = 0.042
    # Slightly inset dark hollow core backing so 1-bit shadow gaps read rich & crisp without floating see-through clutter
    mb.box((W - 0.056, D - 0.056, H - 0.040), (0, 0, H * 0.5), mat="mat_wood_dark")
    # 4 heavy corner vertical posts
    for sx in (-1, 1):
        for sy in (-1, 1):
            mb.box((post, post, H), (sx * (W * 0.5 - post * 0.5 - 0.012), sy * (D * 0.5 - post * 0.5 - 0.012), H * 0.5),
                   mat="mat_wood_dark", bevel=0.0025)
    # 5 horizontal front & back slats with real 11mm vertical shadow gaps & tiny natural warp!
    slat_t = 0.016
    n_slats = 5
    gap = 0.011
    sh = (H - gap * (n_slats + 1)) / n_slats
    for sy in (-1, 1):
        y = sy * (D * 0.5 - slat_t * 0.5)
        for i in range(n_slats):
            zc = gap + sh * 0.5 + i * (sh + gap)
            tilt = rng.uniform(-0.009, 0.009)
            w_jit = rng.uniform(-0.004, 0.002)
            mb.box((W + w_jit, slat_t, sh), (0, y, zc), rot=(0, tilt, 0), mat="mat_wood", bevel=0.002)
            # Nail heads at ends
            for sx in (-1, 1):
                for nz in (-sh * 0.24, sh * 0.24):
                    mb.box((0.006, 0.004, 0.006), (sx * (W * 0.5 - 0.028), y + sy * (slat_t * 0.5 + 0.001), zc + nz), mat="mat_metal_dark")
        # Vertical end framing battens + diagonal Z-brace!
        for sx in (-1, 1):
            mb.box((0.042, 0.016, H - 0.006), (sx * (W * 0.5 - 0.024), y + sy * 0.012, H * 0.5), mat="mat_wood", bevel=0.002)
        diag_len = math.hypot(W - 0.09, H - 0.08)
        diag_ang = math.atan2(H - 0.08, W - 0.09) * (-sy)
        mb.box((diag_len, 0.013, 0.036), (0, y + sy * 0.010, H * 0.5), rot=(0, diag_ang, 0), mat="mat_wood_dark", bevel=0.002)

    # 5 horizontal left & right side slats + rope hand-slot rails
    for sx in (-1, 1):
        x = sx * (W * 0.5 - slat_t * 0.5)
        for i in range(n_slats):
            zc = gap + sh * 0.5 + i * (sh + gap)
            mb.box((slat_t, D - 0.016, sh), (x, 0, zc), rot=(rng.uniform(-0.008, 0.008), 0, 0), mat="mat_wood", bevel=0.002)
        for sy in (-1, 1):
            mb.box((0.015, 0.038, H - 0.006), (x + sx * 0.011, sy * (D * 0.5 - 0.024), H * 0.5), mat="mat_wood", bevel=0.002)
        # Forged iron side carry handle bracket
        mb.box((0.010, 0.11, 0.018), (x + sx * 0.014, 0, H * 0.66), mat="mat_metal_dark")
        mb.tube([
            (x + sx * 0.018, -0.042, H * 0.66),
            (x + sx * 0.042, -0.038, H * 0.58),
            (x + sx * 0.042,  0.038, H * 0.58),
            (x + sx * 0.018,  0.042, H * 0.66),
        ], 0.0055, segs=6, mat="mat_metal_dark")

    # Top lid: 4 rough longitudinal boards with visible gaps + 2 iron corner straps
    n_top = 4
    tw = (D - 0.010 * (n_top + 1)) / n_top
    for i in range(n_top):
        yc = -D * 0.5 + 0.010 + tw * 0.5 + i * (tw + 0.010)
        mb.box((W + 0.012, tw, 0.017), (0, yc, H + 0.008), rot=(0, rng.uniform(-0.006, 0.006), 0), mat="mat_wood", bevel=0.002)
    for sx in (-1, 1):
        for sy in (-1, 1):
            mb.box((0.058, 0.022, 0.004), (sx * (W * 0.5 - 0.024), sy * (D * 0.5 - 0.018), H + 0.018), mat="mat_metal_dark")
            mb.box((0.004, 0.022, 0.052), (sx * (W * 0.5 + 0.006), sy * (D * 0.5 - 0.018), H - 0.008), mat="mat_metal_dark")

    return mb.export(edge_split_deg=38.0)


def build_burlap_sack():
    """Plump slumped open-mouth burlap coal sack stuffed with jagged black raw coal chunks."""
    mb = MeshBuilder("coal_burlap_sack")
    profile = [
        (0.16, 0.00), (0.215, 0.04), (0.235, 0.13), (0.228, 0.24),
        (0.202, 0.36), (0.172, 0.45), (0.158, 0.50), (0.178, 0.54),
        (0.188, 0.51), (0.145, 0.48), (0.135, 0.40),
    ]
    def deform(r, z, a):
        slump = 1.0 + 0.10 * math.cos(a - 0.6) * (1.0 - min(1.0, z / 0.52))
        folds = 0.012 * math.sin(a * 5.0 + z * 9.0) + 0.008 * math.cos(a * 9.0 - z * 14.0)
        oval = 1.0 + 0.12 * math.cos(2.0 * a + 0.3)
        rim_dip = 0.026 * math.sin(a * 2.0 + 0.8) if z > 0.46 else 0.0
        return max(0.02, r * slump * oval + folds * (0.4 + z)), max(0.0, z + rim_dip)

    mb.lathe(profile, segs=26, mat="mat_fabric", cap_bot=True, cap_top=True, smooth=True, deform_fn=deform)
    # Twisted twine rope tied near upper neck
    rope_pts = []
    for s in range(28):
        a = (s / 28) * math.pi * 2.0
        rr, zz = deform(0.168, 0.46, a)
        rope_pts.append((math.cos(a) * (rr + 0.005), math.sin(a) * (rr + 0.005), zz + 0.004 * math.sin(a * 3.0)))
    mb.tube(rope_pts, 0.0065, segs=6, mat="mat_twine", closed=True)
    # Heaped raw jagged black coal chunks mounded in the open mouth!
    rng = random.Random(402)
    for i in range(18):
        ang = rng.uniform(0, 6.28)
        rad = rng.uniform(0.0, 0.125)
        cz = 0.455 + (1.0 - rad / 0.14) * 0.085 + rng.uniform(-0.015, 0.02)
        mb.lump(rng.uniform(0.028, 0.052), 500 + i,
                loc=(math.cos(ang) * rad, math.sin(ang) * rad, cz),
                scale=(rng.uniform(0.8, 1.3), rng.uniform(0.8, 1.25), rng.uniform(0.65, 1.05)),
                subdiv=1, mat="mat_coal", smooth=False)
    return mb.export(edge_split_deg=52.0)


def build_burlap_drape():
    """Softly folded/crumpled coarse burlap cloth draped over a crate corner."""
    mb = MeshBuilder("coal_burlap_drape")
    nx, ny = 18, 14
    grid_top = []
    grid_bot = []
    thick = 0.007
    for iy in range(ny):
        v = iy / (ny - 1)  # 0 = on top of crate, 1 = hanging down front face
        row_t, row_b = [], []
        for ix in range(nx):
            u = ix / (nx - 1) - 0.5
            x = u * 0.44 + math.sin(v * 3.2) * 0.025
            if v < 0.48:
                t = v / 0.48
                y = -0.22 + t * 0.22
                z = 0.008 + 0.010 * math.sin(u * 19.0 + t * 4.0) + 0.005 * math.cos(u * 31.0)
                n_off = Vector((0, 0, -thick))
            else:
                t = (v - 0.48) / 0.52
                ang = min(1.0, t * 4.5) * (math.pi * 0.5)
                y = 0.018 * math.sin(ang) + 0.014 * math.sin(u * 17.0 + t * 3.0) * t + 0.012 * t
                z = -t * 0.26 + 0.008 * math.cos(u * 14.0)
                n_off = Vector((0, -thick, 0))
            p = Vector((x, y, z))
            row_t.append(mb.bm.verts.new(p))
            row_b.append(mb.bm.verts.new(p + n_off))
        grid_top.append(row_t)
        grid_bot.append(row_b)

    faces = []
    for iy in range(ny - 1):
        for ix in range(nx - 1):
            faces.append(mb.bm.faces.new((grid_top[iy][ix], grid_top[iy][ix+1], grid_top[iy+1][ix+1], grid_top[iy+1][ix])))
            faces.append(mb.bm.faces.new((grid_bot[iy][ix], grid_bot[iy+1][ix], grid_bot[iy+1][ix+1], grid_bot[iy][ix+1])))
    for ix in range(nx - 1):
        faces.append(mb.bm.faces.new((grid_top[0][ix], grid_bot[0][ix], grid_bot[0][ix+1], grid_top[0][ix+1])))
        faces.append(mb.bm.faces.new((grid_top[-1][ix], grid_top[-1][ix+1], grid_bot[-1][ix+1], grid_bot[-1][ix])))
    for iy in range(ny - 1):
        faces.append(mb.bm.faces.new((grid_top[iy][0], grid_top[iy+1][0], grid_bot[iy+1][0], grid_bot[iy][0])))
        faces.append(mb.bm.faces.new((grid_top[iy][-1], grid_bot[iy][-1], grid_bot[iy+1][-1], grid_top[iy+1][-1])))
    mb._tag(faces, "mat_fabric", smooth=True)
    return mb.export(edge_split_deg=55.0)


def build_abacus():
    """Classic Chinese 2+5 bead wooden suanpan (老式木框算盘, 0.29 x 0.145 x 0.024m)."""
    mb = MeshBuilder("coal_abacus")
    rng = random.Random(601)
    W, D, H = 0.29, 0.145, 0.022
    ft = 0.014
    # Outer beveled dark hardwood frame
    mb.box((W, ft, H), (0, -D * 0.5 + ft * 0.5, H * 0.5), mat="mat_wood_dark", bevel=0.002)
    mb.box((W, ft, H), (0,  D * 0.5 - ft * 0.5, H * 0.5), mat="mat_wood_dark", bevel=0.002)
    mb.box((ft, D - ft * 2, H), (-W * 0.5 + ft * 0.5, 0, H * 0.5), mat="mat_wood_dark", bevel=0.002)
    mb.box((ft, D - ft * 2, H), ( W * 0.5 - ft * 0.5, 0, H * 0.5), mat="mat_wood_dark", bevel=0.002)
    # Crossbeam separating upper deck (2 beads) & lower deck (5 beads)
    beam_y = D * 0.16
    mb.box((W - ft * 2, 0.010, H * 0.90), (0, beam_y, H * 0.5), mat="mat_wood_dark", bevel=0.001)
    # Brass corner reinforcement brackets
    for sx in (-1, 1):
        for sy in (-1, 1):
            mb.box((0.024, 0.016, H + 0.002), (sx * (W * 0.5 - 0.012), sy * (D * 0.5 - 0.007), H * 0.5), mat="mat_metal")
    # 11 bamboo rods + bi-conical wooden beads pushed into calculation ("五块+五块"!)
    n_rods = 11
    for ri in range(n_rods):
        rx = -W * 0.5 + ft + 0.015 + ri * ((W - ft * 2 - 0.030) / (n_rods - 1))
        mb.cyl(0.0016, 0.0016, D - ft * 1.6, segs=6, loc=(rx, 0, H * 0.5), rot=(math.pi * 0.5, 0, 0), mat="mat_wood")
        up_act = 1 if ri in (3, 7, 8) else 0
        lo_act = [0, 0, 1, 0, 2, 0, 0, 5, 0, 3, 0][ri]
        # 2 upper beads
        for bi in range(2):
            if bi < up_act:
                by = beam_y + 0.011 + bi * 0.011
            else:
                by = D * 0.5 - ft - 0.007 - (1 - bi) * 0.011
            mb.lathe([(0.003, -0.0045), (0.0085, 0.0), (0.003, 0.0045)], segs=8,
                     loc=(rx, by, H * 0.5), rot=(math.pi * 0.5, 0, 0), mat="mat_wood", smooth=False)
        # 5 lower beads
        for bi in range(5):
            if bi < lo_act:
                by = beam_y - 0.011 - bi * 0.0105
            else:
                by = -D * 0.5 + ft + 0.007 + (4 - bi) * 0.0105
            mb.lathe([(0.003, -0.0042), (0.0085, 0.0), (0.003, 0.0042)], segs=8,
                     loc=(rx, by, H * 0.5), rot=(math.pi * 0.5, 0, 0), mat="mat_wood", smooth=False)
    return mb.export(edge_split_deg=35.0)


def build_thermos():
    """Classic 1990s northern-Chinese vacuum thermos flask (老式暖水瓶, H=0.36m)."""
    mb = MeshBuilder("coal_thermos")
    # Main cylindrical tinplate/bamboo body + embossed ribs + flared shoulder collar
    body_prof = [
        (0.068, 0.000), (0.072, 0.012), (0.069, 0.026), (0.069, 0.088),
        (0.072, 0.092), (0.069, 0.096), (0.069, 0.215), (0.072, 0.219),
        (0.069, 0.223), (0.069, 0.268),
    ]
    mb.lathe(body_prof, segs=22, mat="mat_paper", smooth=True)
    # Dark bottom base skirt ring
    mb.lathe([(0.071, 0.0), (0.073, 0.022), (0.070, 0.025)], segs=22, mat="mat_metal_dark", cap_top=False, smooth=True)
    # Flared metal shoulder + spout neck
    sh_prof = [(0.070, 0.266), (0.068, 0.278), (0.044, 0.308), (0.036, 0.328), (0.040, 0.336)]
    mb.lathe(sh_prof, segs=22, mat="mat_metal", cap_bot=False, smooth=True)
    # Tapered pouring spout beak
    mb.box((0.022, 0.016, 0.020), (0.040, 0, 0.326), rot=(0, 0.55, 0), mat="mat_metal")
    # Cork stopper peeking out
    mb.cyl(0.024, 0.028, 0.030, segs=14, loc=(0, 0, 0.344), mat="mat_wood", smooth=True)
    # Curved Bakelite/metal side handle
    h_pts = [
        (-0.064, 0, 0.272), (-0.104, 0, 0.262), (-0.114, 0, 0.212),
        (-0.110, 0, 0.140), (-0.098, 0, 0.106), (-0.066, 0, 0.104),
    ]
    mb.tube(h_pts, 0.0085, segs=8, mat="mat_dark_plastic")
    # Resting threaded aluminum drinking-cup lid placed slightly beside the thermos
    cup_prof = [(0.038, 0.0), (0.041, 0.048), (0.043, 0.056), (0.037, 0.056), (0.035, 0.006)]
    mb.lathe(cup_prof, segs=18, loc=(0.128, 0.038, 0.0), mat="mat_metal", smooth=True)
    return mb.export(edge_split_deg=38.0)


def build_dustpan():
    """Heavy riveted sheet-iron coal scoop / dustpan (铁皮煤簸箕) holding coal chunks."""
    mb = MeshBuilder("coal_dustpan")
    t = 0.005
    # Bottom flat pan (tapered front edge touching z=0)
    mb.box((0.28, 0.29, t), (0, 0, t * 0.5), mat="mat_metal_dark")
    # Back angled vertical wall
    mb.box((0.28, t, 0.088), (0, 0.145, 0.044), rot=(0.14, 0, 0), mat="mat_metal_dark")
    # Left & right sloped side walls
    for sx in (-1, 1):
        # 2 segments rising from front lip to back wall
        v0 = mb.bm.verts.new((sx * 0.14, -0.145, 0.0))
        v1 = mb.bm.verts.new((sx * 0.14,  0.148, 0.0))
        v2 = mb.bm.verts.new((sx * 0.14,  0.152, 0.088))
        v3 = mb.bm.verts.new((sx * 0.14, -0.105, 0.022))
        iv = [mb.bm.verts.new((v.co.x - sx * t, v.co.y, v.co.z)) for v in (v0, v1, v2, v3)]
        ov = [v0, v1, v2, v3]
        fs = [mb.bm.faces.new(ov), mb.bm.faces.new(list(reversed(iv)))]
        for k in range(4):
            kn = (k + 1) % 4
            fs.append(mb.bm.faces.new((ov[k], ov[kn], iv[kn], iv[k])))
        mb._tag(fs, "mat_metal_dark", smooth=False)
    # Rolled steel top lip & riveted handle socket + worn wood handle
    mb.cyl(0.015, 0.012, 0.072, segs=10, loc=(0, 0.180, 0.058), rot=(math.pi * 0.5 - 0.28, 0, 0), mat="mat_metal")
    mb.cyl(0.012, 0.015, 0.20, segs=10, loc=(0, 0.285, 0.088), rot=(math.pi * 0.5 - 0.28, 0, 0), mat="mat_wood")
    # Loose coal chunks inside the scoop
    for i, (cx, cy, r) in enumerate([(-0.05, 0.04, 0.032), (0.04, 0.06, 0.028), (-0.01, -0.02, 0.024), (0.06, 0.01, 0.022)]):
        mb.lump(r, 710 + i, loc=(cx, cy, r * 0.72), scale=(1.1, 0.9, 0.7), mat="mat_coal")
    return mb.export(edge_split_deg=35.0)


def build_wire_basket():
    """Classic 1990s twisted-wire honeycomb coal carrier basket (铁丝煤球提篮) holding 3 briquettes."""
    mb = MeshBuilder("coal_wire_basket")
    r_bot, r_top, H = 0.135, 0.168, 0.23
    # 3 horizontal wire hoops
    for z, r in [(0.006, r_bot), (0.115, (r_bot + r_top) * 0.5), (H, r_top)]:
        pts = [(math.cos(a) * r, math.sin(a) * r, z) for a in [(s / 24) * 6.28318 for s in range(24)]]
        mb.tube(pts, 0.0042, segs=6, mat="mat_metal_dark", closed=True)
    # 10 vertical flared ribs
    for k in range(10):
        a = (k / 10) * math.pi * 2.0
        mb.tube([
            (math.cos(a) * r_bot, math.sin(a) * r_bot, 0.006),
            (math.cos(a) * r_top, math.sin(a) * r_top, H),
        ], 0.0036, segs=5, mat="mat_metal_dark")
    # Bottom crossed grid wires
    for off in (-0.075, -0.025, 0.025, 0.075):
        span = math.sqrt(max(0.001, r_bot * r_bot - off * off))
        mb.tube([(-span, off, 0.006), (span, off, 0.006)], 0.0032, segs=5, mat="mat_metal_dark")
        mb.tube([(off, -span, 0.009), (off, span, 0.009)], 0.0032, segs=5, mat="mat_metal_dark")
    # Arched bail handle leaning gently to one side + wooden grip roller
    bail = []
    for i in range(15):
        t = i / 14.0
        ang = t * math.pi
        bx = math.cos(ang) * r_top
        bz = H + math.sin(ang) * 0.165
        by = math.sin(ang) * 0.045
        bail.append((bx, by, bz))
    mb.tube(bail, 0.0042, segs=6, mat="mat_metal_dark")
    mb.cyl(0.011, 0.011, 0.088, segs=10, loc=(0, 0.045, H + 0.165), rot=(0, math.pi * 0.5, 0), mat="mat_wood")
    # 3 simple dark briquettes nested inside (with top recessed 12-hole rings)
    for bx, by, bz in [(-0.056, -0.032, 0.056), (0.056, -0.028, 0.056), (0.0, 0.045, 0.145)]:
        mb.cyl(0.058, 0.058, 0.090, segs=16, loc=(bx, by, bz), mat="mat_coal", smooth=True)
    return mb.export(edge_split_deg=42.0)


def build_ash_bucket():
    """Battered galvanized iron ash/coal bucket (旧铁皮灰桶) filled with mounded pale ash."""
    mb = MeshBuilder("coal_ash_bucket")
    prof = [
        (0.118, 0.000), (0.120, 0.012), (0.130, 0.092), (0.135, 0.097),
        (0.132, 0.103), (0.146, 0.200), (0.151, 0.205), (0.148, 0.212),
        (0.158, 0.278), (0.165, 0.285), (0.156, 0.290), (0.148, 0.245),
    ]
    def dent(r, z, a):
        d = -0.009 * math.exp(-((a - 1.1) ** 2) * 8.0) * math.exp(-((z - 0.15) ** 2) * 90.0)
        d += 0.004 * math.sin(a * 3.0 + z * 8.0)
        return r + d, z
    mb.lathe(prof, segs=24, mat="mat_metal", cap_bot=True, cap_top=False, smooth=True, deform_fn=dent)
    # Riveted side bail ears
    for sx in (-1, 1):
        mb.box((0.008, 0.028, 0.036), (sx * 0.161, 0, 0.268), mat="mat_metal_dark")
    # Dropped resting wire handle hugging one rim side
    h_pts = []
    for i in range(15):
        ang = (i / 14.0) * math.pi
        h_pts.append((math.cos(ang) * 0.166, math.sin(ang) * 0.172, 0.270 - math.sin(ang) * 0.115))
    mb.tube(h_pts, 0.004, segs=6, mat="mat_metal_dark")
    # Mounded pale ash heap inside + 1 charred lump
    mb.lathe([(0.148, 0.22), (0.11, 0.255), (0.055, 0.278), (0.005, 0.288)], segs=18, mat="mat_ash",
             deform_fn=lambda r, z, a: (r, z + 0.008 * math.sin(a * 4.0) * (r / 0.15)))
    mb.lump(0.032, 811, loc=(0.03, -0.02, 0.278), scale=(1.2, 0.9, 0.7), mat="mat_coal")
    return mb.export(edge_split_deg=40.0)


def build_desk_clutter():
    """Round open chalk tin + stubby white chalk sticks, pencil, slate paperweight + debt slips, quilted gloves."""
    mb = MeshBuilder("coal_desk_clutter")
    # 1. Open round metal chalk tin (x=-0.10, y=0.04)
    tin_prof = [(0.044, 0.0), (0.045, 0.032), (0.047, 0.035), (0.042, 0.035), (0.041, 0.004)]
    mb.lathe(tin_prof, segs=18, loc=(-0.10, 0.04, 0.0), mat="mat_metal_dark", smooth=True)
    # Tilted lid leaning against tin
    mb.cyl(0.047, 0.047, 0.009, segs=18, loc=(-0.158, 0.062, 0.016), rot=(0.24, 0.58, 0.3), mat="mat_metal")
    # 5 stubby broken white chalk sticks inside & beside tin
    for loc, rot, ln in [
        ((-0.095, 0.036, 0.022), (0.72, 0.45, 0.2), 0.054),
        ((-0.108, 0.048, 0.026), (-0.65, 0.32, 0.9), 0.046),
        ((-0.088, 0.050, 0.018), (0.95, -0.55, 0.1), 0.040),
        ((-0.042, 0.010, 0.0055), (0.0, math.pi * 0.5, 0.42), 0.048),
        ((-0.024, 0.034, 0.0050), (0.0, math.pi * 0.5, -0.28), 0.026),
    ]:
        mb.cyl(0.0052, 0.0046, ln, segs=8, loc=loc, rot=rot, mat="mat_chalk")

    # 2. Stack of 3 slightly skewed paper debt slips (欠条) + rough slate paperweight stone
    for k, (yaw, z) in enumerate([(0.08, 0.0015), (-0.06, 0.0038), (0.14, 0.0062)]):
        mb.box((0.095, 0.125, 0.0018), (0.065, -0.02, z), rot=(0, 0, yaw), mat="mat_paper")
    mb.lump(0.026, 902, loc=(0.072, 0.005, 0.019), scale=(1.25, 0.92, 0.55), mat="mat_stone")

    # 3. Worn hexagonal account pencil
    mb.cyl(0.0042, 0.0042, 0.125, segs=6, loc=(0.145, -0.03, 0.0042), rot=(0, math.pi * 0.5, 1.28), mat="mat_wood_dark", smooth=False)
    mb.cyl(0.0042, 0.0008, 0.018, segs=6, loc=(0.126, 0.038, 0.0042), rot=(0, math.pi * 0.5, 1.28), mat="mat_wood", smooth=False)

    # 4. Pair of thick crumpled soot-dark cotton work gloves (沾煤灰粗棉手套)
    for gi, (gx, gy, gyaw, gz) in enumerate([(-0.02, -0.105, 0.35, 0.0), (0.032, -0.118, -0.22, 0.016)]):
        c, s = math.cos(gyaw), math.sin(gyaw)
        def gp(lx, ly, lz):
            return (gx + lx * c - ly * s, gy + lx * s + ly * c, gz + lz)
        # Palm + cuff
        mb.box((0.088, 0.095, 0.020), gp(0, 0, 0.011), rot=(0.05, 0.04 * (gi * 2 - 1), gyaw), mat="mat_wood_dark", bevel=0.006, smooth=True)
        mb.box((0.074, 0.048, 0.022), gp(0, -0.068, 0.012), rot=(0, 0, gyaw), mat="mat_fabric", bevel=0.005, smooth=True)
        # 4 slightly curled stubby fingers + thumb
        for fi, fx in enumerate((-0.030, -0.010, 0.010, 0.029)):
            flen = (0.052, 0.060, 0.056, 0.044)[fi]
            mb.cyl(0.0095, 0.0075, flen, segs=7, loc=gp(fx, 0.045 + flen * 0.45, 0.010),
                   rot=(math.pi * 0.5 + 0.14, 0, gyaw + (fi - 1.5) * 0.08), mat="mat_wood_dark")
        mb.cyl(0.010, 0.008, 0.044, segs=7, loc=gp(0.048, 0.016, 0.011),
               rot=(math.pi * 0.5 + 0.1, 0, gyaw - 0.68), mat="mat_wood_dark")
    return mb.export(edge_split_deg=44.0)


def build_wall_calendar():
    """1990s Chinese tear-off daily paper wall calendar (老式手撕日历, 0.19 x 0.27m)."""
    mb = MeshBuilder("coal_wall_calendar")
    # Thick dark cardboard backboard (faces +Y in Blender -> +Z in Three.js)
    mb.box((0.195, 0.006, 0.275), (0, 0.003, 0), mat="mat_wood_dark", bevel=0.001)
    # Metal top hanger eyelet + nail head
    mb.cyl(0.009, 0.009, 0.008, segs=10, loc=(0, 0.006, 0.118), rot=(math.pi * 0.5, 0, 0), mat="mat_metal")
    # Decorative recessed header frame strip
    mb.box((0.155, 0.003, 0.062), (0, 0.0075, 0.072), mat="mat_paper")
    # Thick stepped tear-off daily paper block (December — thin remaining stack!)
    mb.box((0.146, 0.014, 0.146), (0, 0.013, -0.044), mat="mat_paper", bevel=0.001)
    # Riveted iron clamping bar holding the torn stubs along top of pad
    mb.box((0.152, 0.018, 0.016), (0, 0.015, 0.028), mat="mat_metal_dark")
    for sx in (-0.048, 0.048):
        mb.cyl(0.004, 0.004, 0.005, segs=8, loc=(sx, 0.025, 0.028), rot=(math.pi * 0.5, 0, 0), mat="mat_metal")
    # Slightly curled lower front sheet giving authentic 1-bit shadow edge!
    mb.box((0.142, 0.002, 0.132), (0.002, 0.023, -0.048), rot=(-0.065, 0.02, 0.015), mat="mat_paper")
    return mb.export(edge_split_deg=35.0)


def build_broken_briq():
    """Half-shattered 12-hole honeycomb coal briquette exposing real cylindrical vertical air flues!"""
    mb = MeshBuilder("coal_broken_briq")
    R, H = 0.061, 0.092
    # Build two fractured pieces: ~58% standing half-cylinder + broken wedge beside it
    segs = 20
    # Outer arc from -0.25*pi to +0.92*pi with jagged fracture back plane
    a0, a1 = -0.35, 2.75
    bot_v, top_v = [], []
    for i in range(13):
        a = a0 + (i / 12.0) * (a1 - a0)
        x, y = math.cos(a) * R, math.sin(a) * R
        ht = H * (0.96 - 0.14 * max(0.0, math.sin(a * 2.1)))
        bot_v.append(mb.bm.verts.new((x, y, 0.0)))
        top_v.append(mb.bm.verts.new((x, y, ht)))
    # Jagged vertical fracture profile cutting across 3 exposed semi-cylindrical air flue channels!
    p_start = Vector((math.cos(a1) * R, math.sin(a1) * R, 0))
    p_end   = Vector((math.cos(a0) * R, math.sin(a0) * R, 0))
    flue_d = (p_end - p_start)
    flue_n = Vector((flue_d.y, -flue_d.x, 0)).normalized()
    frac_steps = 16
    for i in range(1, frac_steps):
        t = i / frac_steps
        base = p_start.lerp(p_end, t)
        # Carve 3 concave circular half-flues along the broken face!
        indent = 0.0
        for fc in (0.24, 0.50, 0.76):
            dt = (t - fc) / 0.085
            if abs(dt) < 1.0:
                indent = max(indent, math.sqrt(1.0 - dt * dt) * 0.010)
        jag = math.sin(t * 23.0) * 0.003 - indent
        p = base + flue_n * jag
        ht = H * (0.86 - 0.22 * abs(t - 0.45))
        bot_v.append(mb.bm.verts.new((p.x, p.y, 0.0)))
        top_v.append(mb.bm.verts.new((p.x, p.y, ht)))

    fs = []
    nv = len(bot_v)
    for i in range(nv):
        inext = (i + 1) % nv
        fs.append(mb.bm.faces.new((bot_v[i], bot_v[inext], top_v[inext], top_v[i])))
    fs.append(mb.bm.faces.new(list(reversed(bot_v))))
    fs.append(mb.bm.faces.new(top_v))
    mb._tag(fs, "mat_coal", smooth=False)

    # Top recessed dark flue-rim indicator rings for crisp 1-bit readability
    for fx, fy in [(0.0, 0.026), (-0.028, 0.018), (0.028, 0.018), (-0.015, 0.044), (0.015, 0.044)]:
        mb.cyl(0.007, 0.007, 0.004, segs=8, loc=(fx, fy, H * 0.88), mat="mat_ash", smooth=False)
    # Accompanying crumbled shard chunks beside the fracture
    mb.lump(0.022, 951, loc=(0.018, -0.056, 0.014), scale=(1.3, 0.9, 0.65), mat="mat_coal")
    mb.lump(0.015, 952, loc=(-0.032, -0.048, 0.010), scale=(1.1, 1.2, 0.60), mat="mat_coal")
    return mb.export(edge_split_deg=32.0)


def build_coal_chunk():
    """Sharp-faceted irregular raw coal lump / crumbled rubble shard for InstancedMesh floor scatter."""
    mb = MeshBuilder("coal_chunk")
    mb.lump(0.026, 977, loc=(0, 0, 0.016), scale=(1.22, 0.94, 0.68), subdiv=1, mat="mat_coal", smooth=False)
    return mb.export(edge_split_deg=25.0)


def build_door_heavy():
    """Detailed 1990s northern-Chinese coal-shed timber back door (faces +X in Blender -> +X in Three.js!)."""
    mb = MeshBuilder("coal_door_heavy")
    # Build in local space: width along Y (0.88m), height along Z (1.94m), thickness protruding toward +X!
    DW, DH = 0.88, 1.94
    # Outer heavy timber jamb posts & top header beam
    mb.box((0.095, 0.075, DH + 0.06), (0.042, -DW * 0.5 - 0.036, (DH + 0.06) * 0.5), mat="mat_wood_dark", bevel=0.003)
    mb.box((0.095, 0.075, DH + 0.06), (0.042,  DW * 0.5 + 0.036, (DH + 0.06) * 0.5), mat="mat_wood_dark", bevel=0.003)
    mb.box((0.105, DW + 0.16, 0.095), (0.048, 0, DH + 0.045), mat="mat_wood_dark", bevel=0.003)
    # Stepped soldier-course brick arch lintel above doorframe!
    n_bricks = 11
    bw = (DW + 0.24) / n_bricks
    for bi in range(n_bricks):
        by = -(DW + 0.24) * 0.5 + bw * 0.5 + bi * bw
        arch_z = math.cos((bi / (n_bricks - 1) - 0.5) * 1.4) * 0.018
        mb.box((0.045, bw - 0.008, 0.135), (0.022, by, DH + 0.165 + arch_z), mat="mat_brick", bevel=0.002)
    # Thick worn wooden threshold sill (门槛)
    mb.box((0.125, DW + 0.12, 0.058), (0.058, 0, 0.029), mat="mat_wood_dark", bevel=0.005)
    # Rolled stuffed newspapers jammed along bottom crack to block winter draft!
    for ny, nl in [(-0.24, 0.34), (0.16, 0.42)]:
        mb.cyl(0.017, 0.015, nl, segs=10, loc=(0.068, ny, 0.068), rot=(math.pi * 0.5, 0.04, 0.06), mat="mat_paper")

    # 6 vertical beveled tongue-and-groove timber door planks with real V-grooves!
    n_planks = 6
    pw = (DW - 0.008 * (n_planks + 1)) / n_planks
    for pi in range(n_planks):
        py = -DW * 0.5 + 0.008 + pw * 0.5 + pi * (pw + 0.008)
        px_jit = (pi % 2) * 0.0025
        mb.box((0.036, pw, DH - 0.06), (0.018 + px_jit, py, 0.06 + (DH - 0.06) * 0.5), mat="mat_wood", bevel=0.0035)
    # Dark recessed backing sheet behind plank V-grooves
    mb.box((0.010, DW, DH), (0.002, 0, DH * 0.5), mat="mat_wood_dark")

    # Heavy Z-frame cross battens & diagonal brace!
    for bz in (0.34, 1.02, 1.66):
        mb.box((0.028, DW - 0.04, 0.105), (0.048, 0, bz), mat="mat_wood_dark", bevel=0.003)
        for pi in range(n_planks):
            py = -DW * 0.5 + 0.07 + pi * ((DW - 0.14) / (n_planks - 1))
            mb.box((0.006, 0.009, 0.009), (0.064, py, bz + 0.024), mat="mat_metal_dark")
            mb.box((0.006, 0.009, 0.009), (0.064, py, bz - 0.024), mat="mat_metal_dark")
    # Two diagonal timber braces forming classic rugged coal-shed double-Z
    for z_lo, z_hi, sgn in [(0.39, 0.97, 1), (1.07, 1.61, 1)]:
        dlen = math.hypot(DW - 0.16, z_hi - z_lo)
        dang = math.atan2(z_hi - z_lo, DW - 0.16) * sgn
        mb.box((0.024, dlen, 0.088), (0.045, 0, (z_lo + z_hi) * 0.5), rot=(dang, 0, 0), mat="mat_wood_dark", bevel=0.002)

    # 2 forged strap-iron hinges on -Y side + pintle pins
    for hz in (0.34, 1.66):
        mb.box((0.010, 0.34, 0.036), (0.065, -DW * 0.5 + 0.15, hz), mat="mat_metal_dark")
        mb.cyl(0.014, 0.014, 0.085, segs=8, loc=(0.068, -DW * 0.5 - 0.008, hz), mat="mat_metal_dark")

    # Heavy horizontal sliding iron bolt latch (门插销) + keeper loops + wooden grip on +Y side!
    mb.box((0.010, 0.32, 0.068), (0.065, DW * 0.5 - 0.14, 1.02), mat="mat_metal_dark")
    mb.cyl(0.011, 0.011, 0.34, segs=10, loc=(0.080, DW * 0.5 - 0.10, 1.02), rot=(math.pi * 0.5, 0, 0), mat="mat_metal")
    mb.cyl(0.014, 0.014, 0.042, segs=8, loc=(0.098, DW * 0.5 - 0.24, 1.02), rot=(0, math.pi * 0.5, 0), mat="mat_metal")
    for ky in (DW * 0.5 - 0.18, DW * 0.5 - 0.04, DW * 0.5 + 0.036):
        mb.box((0.032, 0.022, 0.042), (0.078, ky, 1.02), mat="mat_metal_dark")
    # Heavy forged iron pull ring handle below bolt
    mb.tube([
        (0.068, DW * 0.5 - 0.12, 0.86),
        (0.108, DW * 0.5 - 0.12, 0.82),
        (0.108, DW * 0.5 - 0.12, 0.72),
        (0.068, DW * 0.5 - 0.12, 0.68),
    ], 0.008, segs=6, mat="mat_metal_dark")
    return mb.export(edge_split_deg=35.0)


def build_vent_window():
    """High recessed barred shed vent window (W=0.78, H=0.36m, faces +Y in Blender -> +Z in Three.js)."""
    mb = MeshBuilder("coal_vent_window")
    W, H, D = 0.78, 0.36, 0.09
    # Dark cold night exterior pane recessed inside
    mb.box((W - 0.08, 0.012, H - 0.08), (0, 0.010, 0), mat="mat_glass")
    # Outer deep timber casing + sloped snow-dusted sill
    mb.box((W, D, 0.046), (0, D * 0.5,  H * 0.5 - 0.023), mat="mat_wood_dark", bevel=0.002)
    mb.box((W + 0.06, D + 0.045, 0.044), (0, (D + 0.045) * 0.5, -H * 0.5 + 0.018), rot=(0.08, 0, 0), mat="mat_wood_dark", bevel=0.003)
    for sx in (-1, 1):
        mb.box((0.046, D, H - 0.08), (sx * (W * 0.5 - 0.023), D * 0.5, 0), mat="mat_wood_dark", bevel=0.002)
    # Vertical iron security bars + mid horizontal bar
    for i in range(5):
        bx = -W * 0.34 + i * (W * 0.68 / 4.0)
        mb.cyl(0.0065, 0.0065, H - 0.06, segs=8, loc=(bx, 0.054, 0), mat="mat_metal_dark")
    mb.box((W - 0.07, 0.012, 0.016), (0, 0.054, 0), mat="mat_metal_dark")
    # Inner muntin frame
    mb.box((0.022, 0.024, H - 0.07), (0, 0.026, 0), mat="mat_wood")
    # Thin frosted snow accumulation sitting along inner sill!
    mb.box((W - 0.12, 0.048, 0.018), (-0.02, 0.058, -H * 0.5 + 0.046), rot=(0.05, -0.02, 0), mat="mat_snow", bevel=0.006, smooth=True)
    return mb.export(edge_split_deg=35.0)


def build_wall_wiring():
    """Exposed 1990s ceramic knob-and-tube twin electrical wiring + porcelain insulators + Bakelite pull switch."""
    mb = MeshBuilder("coal_wall_wiring")
    # Origin at pull-cord switch position on wall, faces +Y in Blender (+Z in Three.js)
    # Twin parallel insulated wires dropping 1.15m down from ceiling & branching 1.35m left
    for dx in (-0.013, 0.013):
        mb.tube([(dx, 0.016, 0.0), (dx, 0.016, 1.08)], 0.0035, segs=6, mat="mat_dark_plastic")
    for dz in (-0.012, 0.012):
        mb.tube([(0.0, 0.016, 0.96 + dz), (-1.28, 0.016, 0.96 + dz)], 0.0035, segs=6, mat="mat_dark_plastic")
    # Ribbed white porcelain cleat insulators (老式瓷瓶) along vertical & horizontal runs
    for iz in (0.14, 0.42, 0.70, 0.96):
        for dx in (-0.013, 0.013):
            mb.cyl(0.010, 0.0085, 0.022, segs=10, loc=(dx, 0.011, iz), rot=(math.pi * 0.5, 0, 0), mat="mat_ceramic")
    for ix in (-0.30, -0.62, -0.94, -1.24):
        for dz in (-0.012, 0.012):
            mb.cyl(0.010, 0.0085, 0.022, segs=10, loc=(ix, 0.011, 0.96 + dz), rot=(math.pi * 0.5, 0, 0), mat="mat_ceramic")
    # Round wooden wall mounting patress + Bakelite pull-cord switch box (胶木拉线开关)
    mb.cyl(0.044, 0.044, 0.014, segs=16, loc=(0, 0.007, 0.0), rot=(math.pi * 0.5, 0, 0), mat="mat_wood")
    mb.cyl(0.033, 0.031, 0.028, segs=16, loc=(0, 0.026, 0.0), rot=(math.pi * 0.5, 0, 0), mat="mat_dark_plastic")
    mb.cyl(0.012, 0.012, 0.010, segs=10, loc=(0, 0.041, 0.0), rot=(math.pi * 0.5, 0, 0), mat="mat_ceramic")
    # Dangling cotton pull-cord swaying subtly + turned wooden teardrop bead!
    cord = [(0, 0.032, -0.028), (0.004, 0.036, -0.14), (-0.005, 0.039, -0.28), (0.002, 0.041, -0.41)]
    mb.tube(cord, 0.0028, segs=5, mat="mat_paper")
    mb.lathe([(0.003, 0.0), (0.010, -0.012), (0.011, -0.024), (0.004, -0.034)], segs=10, loc=(0.002, 0.041, -0.41), mat="mat_wood_dark")
    return mb.export(edge_split_deg=38.0)


def build_scale_weight():
    """Cast-iron classic Chinese trapezoidal scale weight (铁秤砣) with top loop hook."""
    mb = MeshBuilder("coal_scale_weight")
    mb.lathe([
        (0.036, 0.00), (0.038, 0.010), (0.032, 0.072), (0.024, 0.086), (0.018, 0.092)
    ], segs=12, mat="mat_metal_dark", smooth=False)
    # Forged top suspension ring
    ring = [(math.cos(a) * 0.016, 0, 0.106 + math.sin(a) * 0.016) for a in [(s / 12) * 6.28318 for s in range(12)]]
    mb.tube(ring, 0.0045, segs=6, mat="mat_metal_dark", closed=True)
    return mb.export(edge_split_deg=35.0)


def main():
    print("Building 1990s Northern-Chinese Coal Shop Detail Pack (14 Draco GLBs)...")
    builders = [
        build_crate_slatted,
        build_burlap_sack,
        build_burlap_drape,
        build_abacus,
        build_thermos,
        build_dustpan,
        build_wire_basket,
        build_ash_bucket,
        build_desk_clutter,
        build_wall_calendar,
        build_broken_briq,
        build_coal_chunk,
        build_door_heavy,
        build_vent_window,
        build_wall_wiring,
        build_scale_weight,
    ]
    tot_tris = 0
    tot_kb = 0.0
    for fn in builders:
        reset_scene()
        t, kb = fn()
        tot_tris += t
        tot_kb += kb
    print(f"\nDONE! {len(builders)} GLBs exported -> {tot_tris:,} tris, {tot_kb:.1f} KB Draco total.")


if __name__ == "__main__":
    main()
