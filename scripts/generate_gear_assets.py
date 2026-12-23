"""
Blender 5.3 Headless Procedural 3D Gear Sculptor & Studio Icon Renderer for PROJECT ECLIPSE.
Generates 26 completely unique, non-repeating Dark-Xianxia 3D equipment models (.glb)
and 26 matching studio-rendered 256x256 equipment icons (.png).

Run:
  blender --background --python scripts/generate_gear_assets.py
"""
import math
import os
import sys
import addon_utils
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GLB_OUT_DIR = os.path.join(ROOT_DIR, "public", "models", "gear")
ICON_OUT_DIR = os.path.join(ROOT_DIR, "public", "art", "gear")
os.makedirs(GLB_OUT_DIR, exist_ok=True)
os.makedirs(ICON_OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color, metallic=0.75, roughness=0.32, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if emission is not None and emission_strength > 0:
            # Clamp emission so metallic/crystal facets stay vibrant and richly colored instead of clipping pure white
            clamped = min(2.4, emission_strength * 0.48)
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = clamped
    return mat


def add_mesh_obj(name, bm, mat, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    # Crisp faceted shading on crystals/gems & blades, smooth on curved plates/rings
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = len(mesh.polygons) >= 36
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    if parent is not None:
        obj.parent = parent
    return obj


def bm_box(size=(1, 1, 1), bevel=0.0, segs=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=segs, affect='EDGES', clamp_overlap=True)
    return bm


def bm_cyl(r1=0.1, r2=0.1, h=1.0, segs=16):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h)
    return bm


def bm_octa(r=0.2, sx=1.0, sy=1.0, sz=1.0):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    return bm


def bm_diamond(r=0.15, h=0.4):
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h * 0.5))
    bot = bm.verts.new((0, 0, -h * 0.5))
    ring = [
        bm.verts.new((math.cos(i * math.pi * 0.5) * r, math.sin(i * math.pi * 0.5) * r, 0))
        for i in range(4)
    ]
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((ring[i], ring[ni], top))
        bm.faces.new((ring[ni], ring[i], bot))
    return bm


def bm_torus(major=0.4, minor=0.04, maj_segs=32, min_segs=10):
    bm = bmesh.new()
    rings = []
    for i in range(maj_segs):
        a = (i / maj_segs) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(min_segs):
            b = (j / min_segs) * math.tau
            cb, sb = math.cos(b), math.sin(b)
            r = major + minor * cb
            ring.append(bm.verts.new((ca * r, sa * r, minor * sb)))
        rings.append(ring)
    for i in range(maj_segs):
        ni = (i + 1) % maj_segs
        for j in range(min_segs):
            nj = (j + 1) % min_segs
            bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
    return bm


def bm_sword_blade(length=1.1, base_w=0.095, tip_w=0.015, thick=0.028, curve_x=0.0, jagged=False, split_gap=0.0):
    """Sculpts a crisp diamond-cross-section Xianxia Jian/Dao blade extending along +Z from z=0 to z=length."""
    bm = bmesh.new()
    steps = 12
    if split_gap > 0:
        # Build twin parallel spirit blades with glowing center gap
        for side in (-1, 1):
            rings = []
            for i in range(steps + 1):
                t = i / steps
                z = t * length
                w = (base_w * (1 - t * 0.65)) * 0.42
                th = thick * (1 - t * 0.45)
                cx = side * (split_gap + w * 0.85) * (1 - t * 0.35)
                v0 = bm.verts.new((cx - w, 0, z))
                v1 = bm.verts.new((cx, th, z))
                v2 = bm.verts.new((cx + w, 0, z))
                v3 = bm.verts.new((cx, -th, z))
                rings.append((v0, v1, v2, v3))
            for i in range(steps):
                r0, r1 = rings[i], rings[i + 1]
                for k in range(4):
                    nk = (k + 1) % 4
                    bm.faces.new((r0[k], r0[nk], r1[nk], r1[k]))
            tip = bm.verts.new((side * split_gap * 0.45, 0, length + 0.14))
            r_last = rings[-1]
            for k in range(4):
                bm.faces.new((r_last[k], r_last[(k + 1) % 4], tip))
        return bm

    rings = []
    for i in range(steps + 1):
        t = i / steps
        z = t * length
        taper = 1.0 - (t ** 1.65) * (1.0 - tip_w / max(0.001, base_w))
        jag = (1.18 if (jagged and i % 2 == 1 and 0.15 < t < 0.85) else 1.0)
        w = base_w * taper * jag
        th = thick * (1.0 - t * 0.55)
        cx = curve_x * (t ** 2)
        v0 = bm.verts.new((cx - w, 0, z))
        v1 = bm.verts.new((cx, th, z))
        v2 = bm.verts.new((cx + w, 0, z))
        v3 = bm.verts.new((cx, -th, z))
        rings.append((v0, v1, v2, v3))
    for i in range(steps):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(4):
            nk = (k + 1) % 4
            bm.faces.new((r0[k], r0[nk], r1[nk], r1[k]))
    tip = bm.verts.new((curve_x * 1.15, 0, length + 0.16))
    r_last = rings[-1]
    for k in range(4):
        bm.faces.new((r_last[k], r_last[(k + 1) % 4], tip))
    bm.faces.new((rings[0][3], rings[0][2], rings[0][1], rings[0][0]))
    return bm


def bm_crescent_axe(radius=0.38, thick=0.04, arc_start=-0.9, arc_end=0.9, segs=12):
    bm = bmesh.new()
    inner_r = radius * 0.48
    rings = []
    for i in range(segs + 1):
        t = i / segs
        a = arc_start + (arc_end - arc_start) * t
        edge_bulge = math.sin(t * math.pi)
        r_out = radius * (0.78 + 0.34 * edge_bulge)
        r_in = inner_r * (0.88 + 0.12 * edge_bulge)
        th = thick * (0.45 + 0.65 * edge_bulge)
        ca, sa = math.cos(a), math.sin(a)
        v_in_f = bm.verts.new((ca * r_in, th, sa * r_in))
        v_in_b = bm.verts.new((ca * r_in, -th, sa * r_in))
        v_out = bm.verts.new((ca * r_out, 0, sa * r_out))
        rings.append((v_in_f, v_out, v_in_b))
    for i in range(segs):
        a0, a1, a2 = rings[i]
        b0, b1, b2 = rings[i + 1]
        bm.faces.new((a0, a1, b1, b0))
        bm.faces.new((a1, a2, b2, b1))
        bm.faces.new((a2, a0, b0, b2))
    bm.faces.new((rings[0][2], rings[0][1], rings[0][0]))
    bm.faces.new((rings[-1][0], rings[-1][1], rings[-1][2]))
    return bm


def bm_cuirass_torso(w_top=0.34, w_waist=0.22, h=0.62, depth=0.17, flared_skirt=False):
    """Sculpts an anatomically tapered 3D Xianxia cuirass / martial robe chestpiece."""
    bm = bmesh.new()
    levels = [
        (-h * 0.52, w_waist * (1.38 if flared_skirt else 0.96), depth * (1.15 if flared_skirt else 0.85)),
        (-h * 0.22, w_waist, depth * 0.88),
        (h * 0.05, (w_waist + w_top) * 0.52, depth * 1.06),
        (h * 0.34, w_top, depth * 1.0),
        (h * 0.50, w_top * 0.72, depth * 0.76),
    ]
    segs = 14
    rings = []
    for z, rx, ry in levels:
        ring = []
        for i in range(segs):
            a = (i / segs) * math.tau
            chest_push = 1.12 if math.sin(a) > 0 else 0.92
            ring.append(bm.verts.new((math.cos(a) * rx, math.sin(a) * ry * chest_push, z)))
        rings.append(ring)
    for l in range(len(rings) - 1):
        r0, r1 = rings[l], rings[l + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    return bm


def bm_pauldron(side=1, sx=0.2, sy=0.18, sz=0.14):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=1.0)
    for v in bm.verts:
        if v.co.z < -0.1:
            v.co.z = -0.1
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
        v.co.z -= (v.co.x * side) * 0.18
    return bm


# =============================================================================
# 26 UNIQUE GEAR BUILDERS (10 WEAPONS + 8 ARMORS + 8 AMULETS)
# =============================================================================

def build_weapon_common_parts(root, grip_mat, guard_mat, gem_mat, grip_len=0.28, guard_w=0.26, pommel_r=0.052):
    add_mesh_obj("grip", bm_cyl(0.026, 0.029, grip_len, 12), grip_mat, root, loc=(0, 0, -0.02))
    add_mesh_obj("pommel", bm_octa(pommel_r, 1.0, 0.85, 1.15), guard_mat, root, loc=(0, 0, -grip_len * 0.5 - 0.04))
    add_mesh_obj("guard", bm_box((guard_w, 0.06, 0.055), bevel=0.014), guard_mat, root, loc=(0, 0, grip_len * 0.5))
    add_mesh_obj("guard_gem", bm_diamond(0.036, 0.09), gem_mat, root, loc=(0, 0.032, grip_len * 0.5))


def build_notchedCleaver(root):
    # 玄铁古剑: Dark Xuan-iron Xianxia Jian with antique bronze cloud-guard & beveled ridge
    iron = make_mat("xuan_iron", (0.24, 0.27, 0.33), 0.88, 0.26)
    bronze = make_mat("bronze", (0.72, 0.54, 0.28), 0.85, 0.30)
    wrap = make_mat("wrap", (0.12, 0.11, 0.14), 0.15, 0.72)
    glow = make_mat("iron_glow", (0.68, 0.82, 0.95), 0.4, 0.2, (0.5, 0.72, 0.96), 1.8)
    build_weapon_common_parts(root, wrap, bronze, glow, 0.28, 0.26)
    add_mesh_obj("blade", bm_sword_blade(1.06, 0.078, 0.012, 0.024), iron, root, loc=(0, 0, 0.15))
    add_mesh_obj("fuller", bm_box((0.018, 0.034, 0.74), bevel=0.004), glow, root, loc=(0, 0, 0.54))
    for s in (-1, 1):
        add_mesh_obj(f"wing_{s}", bm_box((0.08, 0.036, 0.04), bevel=0.008), bronze, root,
                     loc=(s * 0.145, 0, 0.165), rot=(0, -s * 0.45, 0))


def build_emberAxe(root):
    # 赤炎神剑: Broad molten-veined heavy flame greatsword with forked obsidian-gold crossguard
    obsidian = make_mat("obs", (0.14, 0.11, 0.13), 0.82, 0.28)
    gold = make_mat("ember_gold", (0.88, 0.62, 0.22), 0.9, 0.24)
    lava = make_mat("lava", (1.0, 0.42, 0.08), 0.2, 0.18, (1.0, 0.38, 0.05), 4.2)
    wrap = make_mat("crimson_wrap", (0.34, 0.08, 0.08), 0.12, 0.68)
    build_weapon_common_parts(root, wrap, gold, lava, 0.32, 0.36, 0.062)
    add_mesh_obj("blade", bm_sword_blade(1.16, 0.135, 0.022, 0.034, jagged=True), obsidian, root, loc=(0, 0, 0.16))
    add_mesh_obj("ember_core", bm_sword_blade(0.92, 0.052, 0.01, 0.038), lava, root, loc=(0, 0, 0.24))
    for s in (-1, 1):
        add_mesh_obj(f"horn_{s}", bm_cyl(0.036, 0.006, 0.24, 8), gold, root,
                     loc=(s * 0.20, 0, 0.24), rot=(0, s * 0.62, 0))


def build_jadeBambooSword(root):
    # 翠岚青锋: Slender emerald-jade bamboo-node spirit sword with celadon ring pommel
    jade = make_mat("jade_blade", (0.24, 0.78, 0.56), 0.45, 0.16, (0.18, 0.88, 0.62), 2.4)
    bamboo = make_mat("bamboo_gold", (0.64, 0.56, 0.28), 0.78, 0.30)
    dark_jade = make_mat("dark_jade", (0.08, 0.28, 0.20), 0.55, 0.34)
    add_mesh_obj("grip", bm_cyl(0.024, 0.026, 0.30, 12), dark_jade, root, loc=(0, 0, -0.02))
    add_mesh_obj("ring_pommel", bm_torus(0.065, 0.015, 24, 8), bamboo, root, loc=(0, 0, -0.22), rot=(math.pi / 2, 0, 0))
    for z in (-0.11, -0.02, 0.07):
        add_mesh_obj(f"node_{z}", bm_torus(0.03, 0.008, 16, 6), bamboo, root, loc=(0, 0, z))
    add_mesh_obj("guard_disc", bm_cyl(0.11, 0.095, 0.042, 8), bamboo, root, loc=(0, 0, 0.145))
    add_mesh_obj("blade", bm_sword_blade(1.12, 0.064, 0.008, 0.022), jade, root, loc=(0, 0, 0.16))
    for s in (-1, 1):
        add_mesh_obj(f"leaf_{s}", bm_diamond(0.045, 0.18), jade, root, loc=(s * 0.11, 0, 0.18), rot=(0, s * 0.75, 0))


def build_frostFangBlade(root):
    # 寒髓冰刃: Faceted translucent glacial-blue curved Dao blade with frost crown guard
    ice = make_mat("ice_blade", (0.58, 0.90, 1.0), 0.38, 0.10, (0.36, 0.85, 1.0), 2.8)
    silver = make_mat("frost_silver", (0.76, 0.86, 0.94), 0.92, 0.18)
    navy = make_mat("frost_navy", (0.10, 0.18, 0.32), 0.3, 0.55)
    build_weapon_common_parts(root, navy, silver, ice, 0.30, 0.28)
    add_mesh_obj("curved_blade", bm_sword_blade(1.12, 0.105, 0.015, 0.026, curve_x=0.19), ice, root, loc=(0, 0, 0.16))
    add_mesh_obj("spine", bm_sword_blade(0.95, 0.042, 0.008, 0.032, curve_x=0.14), silver, root, loc=(-0.035, 0, 0.16))
    for i in range(4):
        a = (i - 1.5) * 0.45
        add_mesh_obj(f"icicle_{i}", bm_cyl(0.022, 0.003, 0.18, 5), ice, root,
                     loc=(math.sin(a) * 0.14, 0, 0.18 + abs(a) * 0.03), rot=(0, a, 0))


def build_soulReaperHalberd(root):
    # 幽冥镇魂戟: Long Xianxia crescent halberd with glowing violet spirit-lantern hook
    shaft_m = make_mat("halberd_shaft", (0.16, 0.14, 0.20), 0.82, 0.32)
    steel = make_mat("halberd_steel", (0.52, 0.56, 0.66), 0.92, 0.22)
    gold = make_mat("halberd_gold", (0.82, 0.65, 0.30), 0.88, 0.26)
    violet = make_mat("soul_violet", (0.68, 0.34, 1.0), 0.3, 0.16, (0.65, 0.28, 1.0), 3.6)
    add_mesh_obj("pole", bm_cyl(0.024, 0.024, 1.32, 12), shaft_m, root, loc=(0, 0, 0.42))
    add_mesh_obj("butt_cap", bm_cyl(0.032, 0.01, 0.16, 8), gold, root, loc=(0, 0, -0.26))
    add_mesh_obj("collar", bm_cyl(0.048, 0.042, 0.12, 8), gold, root, loc=(0, 0, 0.94))
    add_mesh_obj("spear_tip", bm_sword_blade(0.46, 0.056, 0.006, 0.022), steel, root, loc=(0, 0, 1.0))
    add_mesh_obj("crescent", bm_crescent_axe(0.34, 0.032, -1.15, 1.15, 14), steel, root,
                 loc=(0.06, 0, 0.95), rot=(0, 0, 0))
    add_mesh_obj("spirit_orb", bm_octa(0.068), violet, root, loc=(-0.15, 0, 0.94))
    add_mesh_obj("orb_ring", bm_torus(0.10, 0.012, 20, 6), gold, root, loc=(-0.15, 0, 0.94), rot=(math.pi / 2, 0, 0))


def build_starlightGreatsword(root):
    # 星陨重剑: Twin split-blade cosmic amethyst greatsword with suspended star crystal
    void_m = make_mat("void_steel", (0.16, 0.13, 0.26), 0.88, 0.22)
    silver = make_mat("star_silver", (0.80, 0.78, 0.95), 0.92, 0.20)
    star = make_mat("star_core", (0.76, 0.56, 1.0), 0.2, 0.12, (0.72, 0.46, 1.0), 4.5)
    build_weapon_common_parts(root, void_m, silver, star, 0.30, 0.34)
    add_mesh_obj("split_blades", bm_sword_blade(1.14, 0.12, 0.016, 0.028, split_gap=0.045), void_m, root, loc=(0, 0, 0.17))
    for z in (0.42, 0.72, 1.02):
        add_mesh_obj(f"star_{z}", bm_diamond(0.042, 0.13), star, root, loc=(0, 0, z))
    add_mesh_obj("halo", bm_torus(0.18, 0.014, 28, 8), silver, root, loc=(0, 0, 0.19), rot=(math.pi / 2, 0, 0))


def build_leg_godslayer(root):
    # 斩神古剑 (Legendary): Colossal antique-gold & obsidian Ancient God sword with twin wing-guards & radiant core
    obs = make_mat("gs_obs", (0.10, 0.10, 0.13), 0.90, 0.22)
    gold = make_mat("gs_gold", (0.96, 0.76, 0.30), 0.94, 0.18)
    radiant = make_mat("gs_rad", (1.0, 0.68, 0.18), 0.25, 0.12, (1.0, 0.58, 0.12), 5.0)
    build_weapon_common_parts(root, obs, gold, radiant, 0.34, 0.42, 0.068)
    add_mesh_obj("blade", bm_sword_blade(1.26, 0.125, 0.014, 0.032), obs, root, loc=(0, 0, 0.18))
    add_mesh_obj("gold_edge", bm_sword_blade(1.16, 0.072, 0.010, 0.036), gold, root, loc=(0, 0, 0.22))
    add_mesh_obj("core_vein", bm_box((0.024, 0.042, 0.92), bevel=0.006), radiant, root, loc=(0, 0, 0.68))
    for s in (-1, 1):
        add_mesh_obj(f"wingA_{s}", bm_sword_blade(0.32, 0.055, 0.008, 0.018), gold, root,
                     loc=(s * 0.18, 0, 0.20), rot=(0, -s * 0.95, 0))
        add_mesh_obj(f"wingB_{s}", bm_sword_blade(0.24, 0.04, 0.006, 0.014), radiant, root,
                     loc=(s * 0.22, 0, 0.34), rot=(0, -s * 0.52, 0))


def build_leg_heavenDefying(root):
    # 天逆青锋 (Legendary): Ethereal white-jade & sky-cyan immortal Jian with orbiting celestial halo rings
    wjade = make_mat("hd_jade", (0.86, 0.95, 1.0), 0.55, 0.12, (0.55, 0.88, 1.0), 2.2)
    cyan = make_mat("hd_cyan", (0.35, 0.92, 1.0), 0.2, 0.10, (0.28, 0.88, 1.0), 4.6)
    gold = make_mat("hd_gold", (0.94, 0.80, 0.42), 0.92, 0.20)
    build_weapon_common_parts(root, gold, gold, cyan, 0.32, 0.32)
    add_mesh_obj("blade", bm_sword_blade(1.22, 0.088, 0.010, 0.026), wjade, root, loc=(0, 0, 0.16))
    add_mesh_obj("cyan_spine", bm_box((0.02, 0.034, 0.96), bevel=0.005), cyan, root, loc=(0, 0, 0.66))
    add_mesh_obj("ring1", bm_torus(0.22, 0.015, 32, 8), gold, root, loc=(0, 0, 0.32), rot=(0.45, 0.35, 0))
    add_mesh_obj("ring2", bm_torus(0.16, 0.012, 28, 8), cyan, root, loc=(0, 0, 0.64), rot=(-0.55, 0.2, 0))


def build_leg_ancientRift(root):
    # 古神裂天刃 (Legendary): Jagged crimson-gold Ancient God cleaver-blade with triple-star glowing core sockets
    crimson = make_mat("ar_crim", (0.52, 0.08, 0.12), 0.84, 0.24)
    gold = make_mat("ar_gold", (0.96, 0.74, 0.26), 0.92, 0.20)
    fire = make_mat("ar_fire", (1.0, 0.32, 0.16), 0.2, 0.12, (1.0, 0.26, 0.10), 5.2)
    build_weapon_common_parts(root, crimson, gold, fire, 0.34, 0.38, 0.07)
    add_mesh_obj("cleaver", bm_sword_blade(1.22, 0.165, 0.025, 0.036, curve_x=0.14, jagged=True), crimson, root, loc=(0, 0, 0.17))
    add_mesh_obj("axe_flange", bm_crescent_axe(0.32, 0.03, -0.85, 0.85, 12), gold, root, loc=(0.06, 0, 0.62))
    for i, z in enumerate((0.36, 0.62, 0.88)):
        add_mesh_obj(f"star_{i}", bm_octa(0.052), fire, root, loc=(0.02 * i, 0.035, z))


def build_leg_starEclipse(root):
    # 星蚀无双剑 (Legendary): Void-black & blazing-violet eclipse broadsword with crescent-moon astrolabe hilt
    obs = make_mat("se_obs", (0.08, 0.06, 0.14), 0.90, 0.18)
    violet = make_mat("se_vio", (0.82, 0.42, 1.0), 0.25, 0.12, (0.78, 0.34, 1.0), 5.0)
    gold = make_mat("se_gold", (0.90, 0.74, 0.42), 0.92, 0.22)
    build_weapon_common_parts(root, obs, gold, violet, 0.32, 0.34)
    add_mesh_obj("split_eclipse", bm_sword_blade(1.24, 0.13, 0.018, 0.030, split_gap=0.052), obs, root, loc=(0, 0, 0.18))
    add_mesh_obj("eclipse_disc", bm_cyl(0.11, 0.11, 0.032, 24), obs, root, loc=(0, 0, 0.26), rot=(math.pi / 2, 0, 0))
    add_mesh_obj("eclipse_corona", bm_torus(0.13, 0.02, 32, 8), violet, root, loc=(0, 0, 0.26), rot=(math.pi / 2, 0, 0))
    add_mesh_obj("eclipse_orbit", bm_torus(0.24, 0.014, 32, 8), gold, root, loc=(0, 0, 0.26), rot=(math.pi / 2, 0.25, 0.4))
    add_mesh_obj("energy_blade", bm_sword_blade(0.95, 0.032, 0.005, 0.018), violet, root, loc=(0, 0, 0.36))


# --- 8 UNIQUE ARMORS ---

def build_ashenHauberk(root):
    # 玄墨仙袍: Layered dark-ink Xianxia martial robe cuirass with silver cloud shoulder-mantle & jade sash clasp
    ink = make_mat("ink_silk", (0.12, 0.14, 0.19), 0.25, 0.56)
    silver = make_mat("robe_silver", (0.76, 0.80, 0.88), 0.88, 0.24)
    jade = make_mat("sash_jade", (0.35, 0.84, 0.72), 0.3, 0.18, (0.28, 0.78, 0.66), 2.2)
    add_mesh_obj("robe_body", bm_cuirass_torso(0.32, 0.22, 0.72, 0.17, flared_skirt=True), ink, root)
    add_mesh_obj("collar", bm_torus(0.18, 0.035, 24, 8), silver, root, loc=(0, 0, 0.35))
    add_mesh_obj("belt", bm_torus(0.23, 0.032, 24, 8), silver, root, loc=(0, 0, -0.08), scale=(1.0, 0.76, 1.0))
    add_mesh_obj("clasp", bm_octa(0.068, 1.0, 0.5, 1.25), jade, root, loc=(0, 0.19, -0.08))
    for s in (-1, 1):
        add_mesh_obj(f"lapel_{s}", bm_box((0.06, 0.04, 0.44), bevel=0.01), silver, root,
                     loc=(s * 0.08, 0.16, 0.12), rot=(0, -s * 0.38, 0))
        add_mesh_obj(f"mantle_{s}", bm_pauldron(s, 0.22, 0.18, 0.10), ink, root, loc=(s * 0.30, 0, 0.28))


def build_gloamPlate(root):
    # 暗蚀古神甲: Heavy ribbed obsidian lamellar battle breastplate with horned bronze pauldrons
    plate_m = make_mat("gp_obs", (0.16, 0.18, 0.24), 0.88, 0.26)
    bronze = make_mat("gp_bronze", (0.78, 0.56, 0.26), 0.90, 0.28)
    ember = make_mat("gp_ember", (1.0, 0.50, 0.16), 0.3, 0.18, (1.0, 0.44, 0.12), 2.8)
    add_mesh_obj("cuirass", bm_cuirass_torso(0.36, 0.23, 0.68, 0.20, flared_skirt=False), plate_m, root)
    for z in (-0.16, -0.04, 0.08, 0.20):
        add_mesh_obj(f"rib_{z}", bm_torus(0.27 + z * 0.22, 0.022, 20, 6), bronze, root,
                     loc=(0, 0, z), scale=(1.0, 0.72, 1.0))
    add_mesh_obj("heart_gem", bm_diamond(0.075, 0.16), ember, root, loc=(0, 0.205, 0.14))
    for s in (-1, 1):
        add_mesh_obj(f"pauldron_{s}", bm_pauldron(s, 0.24, 0.21, 0.17), plate_m, root, loc=(s * 0.34, 0, 0.26))
        add_mesh_obj(f"horn_{s}", bm_cyl(0.045, 0.008, 0.24, 6), bronze, root,
                     loc=(s * 0.42, 0, 0.38), rot=(0, s * 0.55, 0))


def build_bambooCloudRobe(root):
    # 翠岚云纹衣: Emerald-jade & antique-gold brocade Daoist robe vest with bamboo-crest shoulder guards
    emerald = make_mat("bc_em", (0.10, 0.36, 0.27), 0.32, 0.44)
    gold = make_mat("bc_gold", (0.86, 0.70, 0.32), 0.88, 0.26)
    jade = make_mat("bc_jade", (0.34, 0.94, 0.68), 0.25, 0.14, (0.28, 0.92, 0.62), 3.0)
    add_mesh_obj("vest", bm_cuirass_torso(0.32, 0.21, 0.74, 0.17, flared_skirt=True), emerald, root)
    add_mesh_obj("collar_high", bm_cyl(0.18, 0.22, 0.14, 14), gold, root, loc=(0, -0.03, 0.37))
    add_mesh_obj("jade_disc", bm_torus(0.085, 0.02, 24, 8), jade, root, loc=(0, 0.19, 0.12), rot=(math.pi / 2, 0, 0))
    add_mesh_obj("sash", bm_box((0.50, 0.34, 0.07), bevel=0.015), gold, root, loc=(0, 0, -0.09))
    for s in (-1, 1):
        add_mesh_obj(f"sh_{s}", bm_pauldron(s, 0.21, 0.18, 0.12), emerald, root, loc=(s * 0.31, 0, 0.27))
        add_mesh_obj(f"trim_{s}", bm_torus(0.15, 0.018, 20, 6), gold, root, loc=(s * 0.31, 0, 0.27), rot=(0, s * 0.4, 0))


def build_frostCrystalMail(root):
    # 玄冰霜鳞甲: Faceted ice-crystal overlapping scale cuirass with frost collar & glowing glacial heart
    frost_steel = make_mat("fc_steel", (0.20, 0.32, 0.48), 0.86, 0.20)
    ice = make_mat("fc_ice", (0.56, 0.90, 1.0), 0.35, 0.10, (0.38, 0.86, 1.0), 3.2)
    silver = make_mat("fc_silver", (0.82, 0.90, 0.98), 0.92, 0.16)
    add_mesh_obj("mail", bm_cuirass_torso(0.35, 0.22, 0.68, 0.19, flared_skirt=False), frost_steel, root)
    add_mesh_obj("frost_heart", bm_octa(0.095, 1.0, 0.6, 1.45), ice, root, loc=(0, 0.20, 0.12))
    for i in range(5):
        a = (i - 2) * 0.42
        add_mesh_obj(f"collar_shard_{i}", bm_cyl(0.032, 0.004, 0.24, 5), ice, root,
                     loc=(math.sin(a) * 0.22, -0.10 + abs(a) * 0.05, 0.40), rot=(-0.25, a * 0.5, 0))
    for s in (-1, 1):
        add_mesh_obj(f"ice_sh_{s}", bm_pauldron(s, 0.24, 0.20, 0.15), silver, root, loc=(s * 0.34, 0, 0.26))
        add_mesh_obj(f"ice_spike_{s}", bm_cyl(0.042, 0.005, 0.26, 5), ice, root,
                     loc=(s * 0.44, 0, 0.36), rot=(0, s * 0.65, 0))


def build_leg_taixuRobe(root):
    # 太虚古神袍 (Legendary): Imperial black-and-gold immortal mantle cuirass with twin floating celestial shoulder halos
    obs = make_mat("tx_obs", (0.09, 0.09, 0.13), 0.55, 0.34)
    gold = make_mat("tx_gold", (0.98, 0.78, 0.30), 0.94, 0.18)
    glow = make_mat("tx_glow", (1.0, 0.84, 0.42), 0.2, 0.12, (1.0, 0.72, 0.22), 4.4)
    add_mesh_obj("robe", bm_cuirass_torso(0.35, 0.22, 0.78, 0.19, flared_skirt=True), obs, root)
    add_mesh_obj("gold_chest", bm_diamond(0.14, 0.28), gold, root, loc=(0, 0.19, 0.14))
    add_mesh_obj("sun_core", bm_octa(0.065), glow, root, loc=(0, 0.23, 0.14))
    add_mesh_obj("back_halo", bm_torus(0.46, 0.022, 36, 8), glow, root, loc=(0, -0.18, 0.26), rot=(math.pi / 2, 0, 0))
    for s in (-1, 1):
        add_mesh_obj(f"sh_{s}", bm_pauldron(s, 0.25, 0.20, 0.15), gold, root, loc=(s * 0.34, 0, 0.28))
        add_mesh_obj(f"sh_ring_{s}", bm_torus(0.14, 0.014, 24, 6), glow, root, loc=(s * 0.44, 0, 0.40), rot=(math.pi / 2, s * 0.4, 0))


def build_leg_xuanqiongPlate(root):
    # 玄穹镇狱甲 (Legendary): Spiked obsidian & blazing-ember warlord plate with sculpted demon-crest chestpiece
    obs = make_mat("xq_obs", (0.12, 0.10, 0.13), 0.90, 0.22)
    gold = make_mat("xq_gold", (0.90, 0.64, 0.22), 0.92, 0.24)
    fire = make_mat("xq_fire", (1.0, 0.34, 0.10), 0.25, 0.12, (1.0, 0.28, 0.06), 4.8)
    add_mesh_obj("plate", bm_cuirass_torso(0.39, 0.24, 0.72, 0.22, flared_skirt=False), obs, root)
    add_mesh_obj("demon_mask", bm_octa(0.14, 1.15, 0.62, 1.05), gold, root, loc=(0, 0.20, 0.12))
    for s in (-1, 1):
        add_mesh_obj(f"eye_{s}", bm_diamond(0.028, 0.045), fire, root, loc=(s * 0.055, 0.26, 0.15))
        add_mesh_obj(f"p_{s}", bm_pauldron(s, 0.28, 0.24, 0.20), obs, root, loc=(s * 0.38, 0, 0.28))
        add_mesh_obj(f"sp1_{s}", bm_cyl(0.048, 0.006, 0.32, 6), fire, root, loc=(s * 0.48, 0, 0.44), rot=(0, s * 0.48, 0))
        add_mesh_obj(f"sp2_{s}", bm_cyl(0.036, 0.005, 0.24, 6), gold, root, loc=(s * 0.46, 0.08, 0.30), rot=(0.3, s * 0.92, 0))


def build_leg_huashenGarb(root):
    # 化神云纹衣 (Legendary): Moonlit snow-white & sapphire immortal ascension robe armor with floating celestial ribbon arch
    white = make_mat("hs_white", (0.88, 0.92, 0.98), 0.35, 0.30)
    sapphire = make_mat("hs_sap", (0.18, 0.42, 0.88), 0.75, 0.22)
    cyan = make_mat("hs_cyan", (0.45, 0.90, 1.0), 0.2, 0.12, (0.36, 0.84, 1.0), 4.2)
    gold = make_mat("hs_gold", (0.94, 0.82, 0.46), 0.92, 0.20)
    add_mesh_obj("garb", bm_cuirass_torso(0.33, 0.21, 0.78, 0.18, flared_skirt=True), white, root)
    add_mesh_obj("chest_trim", bm_cuirass_torso(0.28, 0.19, 0.38, 0.195), sapphire, root, loc=(0, 0, 0.10))
    add_mesh_obj("pearl", bm_octa(0.072), cyan, root, loc=(0, 0.21, 0.14))
    # Floating Xianxia silk ribbon arch behind shoulders (飞天仙带)
    add_mesh_obj("ribbon_arch", bm_torus(0.50, 0.036, 36, 8), cyan, root, loc=(0, -0.14, 0.22), rot=(math.pi / 2, 0, 0))
    for s in (-1, 1):
        add_mesh_obj(f"sh_{s}", bm_pauldron(s, 0.22, 0.19, 0.13), gold, root, loc=(s * 0.32, 0, 0.28))


def build_leg_eclipseEmperor(root):
    # 暗蚀帝君袍 (Legendary): Royal crimson-obsidian sovereign armor with jagged golden crown-collar & eclipse crest
    crim = make_mat("ee_crim", (0.42, 0.06, 0.12), 0.58, 0.32)
    obs = make_mat("ee_obs", (0.09, 0.08, 0.12), 0.88, 0.22)
    gold = make_mat("ee_gold", (0.96, 0.74, 0.28), 0.94, 0.18)
    violet = make_mat("ee_vio", (0.86, 0.28, 0.52), 0.2, 0.12, (0.92, 0.22, 0.44), 4.6)
    add_mesh_obj("coat", bm_cuirass_torso(0.36, 0.23, 0.78, 0.20, flared_skirt=True), crim, root)
    add_mesh_obj("plate_core", bm_cuirass_torso(0.31, 0.20, 0.42, 0.21), obs, root, loc=(0, 0, 0.12))
    add_mesh_obj("eclipse_seal", bm_torus(0.11, 0.022, 28, 8), violet, root, loc=(0, 0.22, 0.14), rot=(math.pi / 2, 0, 0))
    for i in range(5):
        a = (i - 2) * 0.45
        add_mesh_obj(f"crown_{i}", bm_box((0.05, 0.03, 0.24), bevel=0.008), gold, root,
                     loc=(math.sin(a) * 0.24, -0.12, 0.42), rot=(-0.22, a * 0.35, 0))
    for s in (-1, 1):
        add_mesh_obj(f"sh_{s}", bm_pauldron(s, 0.26, 0.22, 0.17), gold, root, loc=(s * 0.36, 0, 0.28))


# --- 8 UNIQUE AMULETS / TALISMANS ---

def build_cinderCharm(root):
    # 聚灵古玉: Carved circular bi-disc jade pendant wrapped in antique-gold filigree & glowing amber core
    jade = make_mat("cc_jade", (0.28, 0.72, 0.58), 0.35, 0.18, (0.18, 0.62, 0.48), 1.4)
    gold = make_mat("cc_gold", (0.88, 0.68, 0.28), 0.92, 0.24)
    amber = make_mat("cc_amb", (1.0, 0.68, 0.22), 0.2, 0.12, (1.0, 0.60, 0.16), 3.6)
    add_mesh_obj("bi_disc", bm_torus(0.24, 0.082, 32, 12), jade, root, rot=(math.pi / 2, 0, 0))
    add_mesh_obj("gold_rim", bm_torus(0.33, 0.022, 32, 8), gold, root, rot=(math.pi / 2, 0, 0))
    add_mesh_obj("core", bm_octa(0.095), amber, root)
    add_mesh_obj("top_bail", bm_torus(0.07, 0.018, 20, 8), gold, root, loc=(0, 0, 0.38), rot=(math.pi / 2, 0, 0))


def build_sanctumSigil(root):
    # 太虚天逆印: Stepped square Imperial Daoist Seal Stamp topped with a sculpted golden knot finial
    bronze = make_mat("ss_brz", (0.28, 0.22, 0.18), 0.86, 0.30)
    gold = make_mat("ss_gold", (0.94, 0.74, 0.30), 0.92, 0.20)
    rune = make_mat("ss_rune", (0.98, 0.78, 0.32), 0.2, 0.15, (1.0, 0.72, 0.22), 3.4)
    add_mesh_obj("base", bm_box((0.46, 0.46, 0.16), bevel=0.02), bronze, root, loc=(0, 0, -0.14))
    add_mesh_obj("mid", bm_box((0.36, 0.36, 0.14), bevel=0.018), gold, root, loc=(0, 0, 0.0))
    add_mesh_obj("glow_band", bm_box((0.48, 0.48, 0.04), bevel=0.008), rune, root, loc=(0, 0, -0.10))
    add_mesh_obj("finial_arch", bm_torus(0.12, 0.036, 24, 10), gold, root, loc=(0, 0, 0.16), rot=(math.pi / 2, 0, 0))
    add_mesh_obj("finial_gem", bm_diamond(0.075, 0.18), rune, root, loc=(0, 0, 0.22))


def build_bambooSpiritBell(root):
    # 青竹摄魂铃: Ornate emerald-bronze Xianxia spirit bell talisman with jade clapper & lotus crown
    bronze = make_mat("bb_brz", (0.20, 0.46, 0.36), 0.82, 0.26)
    gold = make_mat("bb_gold", (0.88, 0.70, 0.32), 0.90, 0.22)
    jade = make_mat("bb_jade", (0.36, 0.98, 0.72), 0.2, 0.12, (0.28, 0.94, 0.66), 3.8)
    add_mesh_obj("bell_body", bm_cyl(0.24, 0.12, 0.42, 16), bronze, root, loc=(0, 0, 0.0))
    add_mesh_obj("bell_rim", bm_torus(0.24, 0.028, 28, 8), gold, root, loc=(0, 0, -0.20))
    add_mesh_obj("bell_band", bm_torus(0.18, 0.02, 24, 8), gold, root, loc=(0, 0, 0.04))
    add_mesh_obj("crown", bm_cyl(0.14, 0.04, 0.14, 8), gold, root, loc=(0, 0, 0.26))
    add_mesh_obj("handle", bm_torus(0.075, 0.018, 20, 8), gold, root, loc=(0, 0, 0.38), rot=(math.pi / 2, 0, 0))
    add_mesh_obj("clapper", bm_octa(0.095), jade, root, loc=(0, 0, -0.25))


def build_frostLotusTalisman(root):
    # 寒髓冰莲珏: Eight-petal crystalline ice-lotus medallion with suspended cyan frost pearl
    ice = make_mat("fl_ice", (0.58, 0.92, 1.0), 0.36, 0.10, (0.38, 0.86, 1.0), 3.4)
    silver = make_mat("fl_silv", (0.84, 0.92, 1.0), 0.94, 0.16)
    core = make_mat("fl_core", (0.86, 0.98, 1.0), 0.15, 0.08, (0.62, 0.94, 1.0), 4.8)
    add_mesh_obj("center_pearl", bm_octa(0.115), core, root)
    add_mesh_obj("halo", bm_torus(0.32, 0.016, 32, 8), silver, root, rot=(math.pi / 2, 0, 0))
    for i in range(8):
        a = (i / 8) * math.tau
        add_mesh_obj(f"petal_{i}", bm_diamond(0.075, 0.26), ice, root,
                     loc=(math.cos(a) * 0.20, 0, math.sin(a) * 0.20),
                     rot=(0, -a + math.pi / 2, 0))


def build_leg_ancientThreeStar(root):
    # 古神三星印 (Legendary): Iconic 《仙逆》 Ancient God Triple-Star golden emblem encircled by twin bronze rings
    obs = make_mat("ts_obs", (0.12, 0.10, 0.14), 0.88, 0.22)
    gold = make_mat("ts_gold", (0.98, 0.78, 0.28), 0.94, 0.16)
    star = make_mat("ts_star", (1.0, 0.84, 0.36), 0.2, 0.10, (1.0, 0.70, 0.16), 5.4)
    add_mesh_obj("outer_ring", bm_torus(0.34, 0.030, 36, 10), gold, root, rot=(math.pi / 2, 0, 0))
    add_mesh_obj("inner_ring", bm_torus(0.24, 0.018, 32, 8), obs, root, rot=(math.pi / 2, 0, 0))
    for i in range(3):
        a = (i / 3) * math.tau + math.pi / 2
        add_mesh_obj(f"star_{i}", bm_octa(0.095, 1.0, 0.65, 1.0), star, root,
                     loc=(math.cos(a) * 0.155, 0, math.sin(a) * 0.155))
    add_mesh_obj("apex", bm_diamond(0.055, 0.14), gold, root, loc=(0, 0, 0.40))


def build_leg_heavenBead(root):
    # 天逆聚灵珠 (Legendary): Luminous emerald-sky Heaven-Defying Bead suspended inside a golden cage of clouds
    bead = make_mat("hb_bead", (0.58, 0.96, 0.88), 0.25, 0.08, (0.36, 0.94, 0.82), 4.6)
    gold = make_mat("hb_gold", (0.96, 0.80, 0.36), 0.94, 0.18)
    add_mesh_obj("heaven_bead", bm_octa(0.185), bead, root)
    add_mesh_obj("cage1", bm_torus(0.28, 0.022, 32, 8), gold, root, rot=(math.pi / 2, 0, 0))
    add_mesh_obj("cage2", bm_torus(0.28, 0.022, 32, 8), gold, root, rot=(0.42, 0.85, 0))
    add_mesh_obj("cage3", bm_torus(0.28, 0.022, 32, 8), gold, root, rot=(-0.42, -0.85, 0))


def build_leg_bloodAsura(root):
    # 血月修罗佩 (Legendary): Crescent blood-moon obsidian-crimson jade pendant framed by jagged golden fangs
    crim = make_mat("ba_crim", (0.96, 0.14, 0.24), 0.35, 0.14, (1.0, 0.12, 0.22), 4.8)
    obs = make_mat("ba_obs", (0.10, 0.08, 0.12), 0.88, 0.20)
    gold = make_mat("ba_gold", (0.94, 0.72, 0.28), 0.92, 0.20)
    add_mesh_obj("crescent", bm_crescent_axe(0.36, 0.048, -1.65, 1.65, 18), crim, root, loc=(-0.06, 0, 0))
    add_mesh_obj("void_orb", bm_octa(0.115), obs, root, loc=(0.10, 0, 0))
    add_mesh_obj("orb_ring", bm_torus(0.15, 0.018, 24, 8), gold, root, loc=(0.10, 0, 0), rot=(math.pi / 2, 0, 0))
    for s in (-1, 1):
        add_mesh_obj(f"fang_{s}", bm_cyl(0.032, 0.005, 0.20, 5), gold, root,
                     loc=(0.04, 0, s * 0.32), rot=(0, -s * 0.45, 0))


def build_leg_astralCore(root):
    # 星穹本源玺 (Legendary): Floating cosmic purple-gold armillary sphere enclosing a blazing star crystal
    star = make_mat("ac_star", (0.82, 0.56, 1.0), 0.2, 0.10, (0.78, 0.44, 1.0), 5.4)
    gold = make_mat("ac_gold", (0.94, 0.78, 0.36), 0.94, 0.18)
    obs = make_mat("ac_obs", (0.14, 0.10, 0.26), 0.88, 0.22)
    add_mesh_obj("crystal", bm_diamond(0.13, 0.32), star, root)
    add_mesh_obj("arm1", bm_torus(0.32, 0.022, 36, 8), gold, root, rot=(math.pi / 2, 0.25, 0))
    add_mesh_obj("arm2", bm_torus(0.26, 0.018, 32, 8), obs, root, rot=(0.55, -0.45, 0.4))
    add_mesh_obj("arm3", bm_torus(0.20, 0.014, 28, 8), star, root, rot=(-0.65, 0.65, 0))


GEAR_SPECS = [
    # Weapons (10)
    ("notchedCleaver", "weapon", build_notchedCleaver, (0.12, 0.15, 0.22)),
    ("emberAxe", "weapon", build_emberAxe, (0.24, 0.10, 0.08)),
    ("jadeBambooSword", "weapon", build_jadeBambooSword, (0.06, 0.20, 0.15)),
    ("frostFangBlade", "weapon", build_frostFangBlade, (0.07, 0.16, 0.28)),
    ("soulReaperHalberd", "weapon", build_soulReaperHalberd, (0.15, 0.08, 0.24)),
    ("starlightGreatsword", "weapon", build_starlightGreatsword, (0.14, 0.10, 0.26)),
    ("leg_godslayer", "weapon", build_leg_godslayer, (0.26, 0.16, 0.06)),
    ("leg_heavenDefying", "weapon", build_leg_heavenDefying, (0.08, 0.20, 0.28)),
    ("leg_ancientRift", "weapon", build_leg_ancientRift, (0.28, 0.08, 0.08)),
    ("leg_starEclipse", "weapon", build_leg_starEclipse, (0.18, 0.08, 0.28)),
    # Armors (8)
    ("ashenHauberk", "armor", build_ashenHauberk, (0.10, 0.14, 0.20)),
    ("gloamPlate", "armor", build_gloamPlate, (0.20, 0.13, 0.10)),
    ("bambooCloudRobe", "armor", build_bambooCloudRobe, (0.06, 0.20, 0.14)),
    ("frostCrystalMail", "armor", build_frostCrystalMail, (0.07, 0.16, 0.28)),
    ("leg_taixuRobe", "armor", build_leg_taixuRobe, (0.24, 0.17, 0.07)),
    ("leg_xuanqiongPlate", "armor", build_leg_xuanqiongPlate, (0.26, 0.10, 0.07)),
    ("leg_huashenGarb", "armor", build_leg_huashenGarb, (0.08, 0.18, 0.28)),
    ("leg_eclipseEmperor", "armor", build_leg_eclipseEmperor, (0.26, 0.07, 0.14)),
    # Amulets (8)
    ("cinderCharm", "amulet", build_cinderCharm, (0.10, 0.18, 0.16)),
    ("sanctumSigil", "amulet", build_sanctumSigil, (0.22, 0.16, 0.08)),
    ("bambooSpiritBell", "amulet", build_bambooSpiritBell, (0.06, 0.20, 0.15)),
    ("frostLotusTalisman", "amulet", build_frostLotusTalisman, (0.07, 0.18, 0.28)),
    ("leg_ancientThreeStar", "amulet", build_leg_ancientThreeStar, (0.26, 0.18, 0.06)),
    ("leg_heavenBead", "amulet", build_leg_heavenBead, (0.07, 0.22, 0.20)),
    ("leg_bloodAsura", "amulet", build_leg_bloodAsura, (0.28, 0.07, 0.10)),
    ("leg_astralCore", "amulet", build_leg_astralCore, (0.16, 0.09, 0.28)),
]


def setup_studio(bg_tint, slot, root):
    scene = bpy.context.scene
    addon_utils.enable("cycles", default_set=True, persistent=False)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.render.resolution_x = 256
    scene.render.resolution_y = 256
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.film_transparent = True
    scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
    scene.view_settings.exposure = 0.32

    # Subtle ambient environment reflection for metallic PBR highlights (transparent background film!)
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.14 + bg_tint[0] * 0.35, 0.14 + bg_tint[1] * 0.35, 0.18 + bg_tint[2] * 0.35, 1.0)
        bg.inputs["Strength"].default_value = 0.55

    # 3-Point Studio Lighting (Warm Key front-left, Cool Rim back-right, Soft Bottom Accent)
    def add_light(name, ltype, energy, color, loc, rot=(0, 0, 0), size=1.4):
        ldata = bpy.data.lights.new(name=name, type=ltype)
        ldata.energy = energy
        ldata.color = color
        if ltype == 'AREA':
            ldata.size = size
        lobj = bpy.data.objects.new(name, ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = loc
        lobj.rotation_euler = rot
        return lobj

    add_light("KeyLight", 'AREA', 110, (1.0, 0.94, 0.85), (1.45, 2.2, 1.65), rot=(1.08, 0, 2.52), size=1.8)
    add_light("RimLight", 'AREA', 95, (0.70, 0.88, 1.0), (-1.65, -1.1, 1.55), rot=(1.12, 0, -0.82), size=1.6)
    add_light("FillLight", 'AREA', 38, (min(1.0, bg_tint[0] * 3.0), min(1.0, bg_tint[1] * 3.0), min(1.0, bg_tint[2] * 3.0)), (-0.95, 1.85, -0.75), rot=(2.05, 0, -2.55), size=1.8)

    # Frame camera cleanly from +Y looking toward -Y (so the FRONT of every armor, weapon & amulet faces camera!)
    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = 54
    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    if slot == "weapon":
        # Iconic 38° hero diagonal with generous breathing margin so pommel & tip are 100% inside frame
        root.rotation_euler = (-0.08, 0.68, -0.22)
        root.location = (-0.28, 0, -0.34)
        cam_obj.location = (0.0, 2.68, 0.14)
        cam_obj.rotation_euler = (math.pi / 2, 0, math.pi)
    elif slot == "armor":
        root.rotation_euler = (-0.06, 0.0, -0.24)
        root.location = (0, 0, -0.06)
        cam_obj.location = (0.0, 2.38, 0.06)
        cam_obj.rotation_euler = (math.pi / 2, 0, math.pi)
    else:
        root.rotation_euler = (-0.12, 0.08, -0.22)
        root.location = (0, 0, -0.02)
        cam_obj.location = (0.0, 1.72, 0.04)
        cam_obj.rotation_euler = (math.pi / 2, 0, math.pi)


def generate_all():
    only_filter = set(sys.argv[sys.argv.index("--") + 1:]) if "--" in sys.argv else None
    for gear_id, slot, builder, bg_tint in GEAR_SPECS:
        if only_filter and gear_id not in only_filter:
            continue
        clear_scene()
        root = bpy.data.objects.new(f"gear_{gear_id}", None)
        bpy.context.collection.objects.link(root)
        builder(root)

        # 1. Export clean Y-up GLB with zero studio lights/camera!
        bpy.ops.object.select_all(action='DESELECT')
        root.select_set(True)
        for child in root.children_recursive:
            child.select_set(True)
        glb_path = os.path.join(GLB_OUT_DIR, f"{gear_id}.glb")
        bpy.ops.export_scene.gltf(
            filepath=glb_path,
            export_format='GLB',
            use_selection=True,
            export_yup=True,
            export_apply=True,
            export_materials='EXPORT',
        )

        # 2. Setup 3-point studio lighting & render crisp 256x256 icon PNG!
        setup_studio(bg_tint, slot, root)
        icon_path = os.path.join(ICON_OUT_DIR, f"{gear_id}.png")
        bpy.context.scene.render.filepath = icon_path
        bpy.ops.render.render(write_still=True)
        print(f"GENERATED_GEAR: {gear_id} | glb={os.path.getsize(glb_path)}B | icon={os.path.getsize(icon_path)}B", flush=True)


if __name__ == "__main__":
    generate_all()
