"""
Blender 5.3.1 Procedural Sculpting Pipeline for Project Eclipse (16 World Props & Landmarks).
Generates unique sculpted Dark-Xianxia .GLB models in public/models/props/:
  - 4 Unique Shrines: shrine_frenzy, shrine_protection, shrine_haste, shrine_greed
  - 3 Sanctuary Camp Stations: camp_reliquary, camp_waystone, camp_campfire
  - 9 Portals & Biome Landmarks:
      portal_gate, env_pillar, env_brazier, env_guardian_statue,
      env_bamboo_cluster, env_frost_spire, env_lava_obelisk,
      env_astral_monolith, env_ancient_ding

All models rest cleanly on Z = 0 (Three.js Y = 0) and face -Y (Three.js +Z).

Run:
  blender --background --python scripts/generate_world_props_blender.py
  blender --background --python scripts/generate_world_props_blender.py -- --preview portal_gate camp_campfire
"""

import addon_utils
import bmesh
import bpy
import math
import os
import sys
from mathutils import Euler, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pbr_materials_blender import apply_box_uv, make_pbr_mat
from sculpt_helpers_blender import _finalize_sculpted_mesh

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PROPS_DIR = os.path.join(REPO_ROOT, "public", "models", "props")
PREVIEW_DIR = os.path.join(REPO_ROOT, "scripts", "_blender_previews")
os.makedirs(PROPS_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, metallic=0.45, roughness=0.42, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = min(3.0, emission_strength)
    return mat


def link_mesh(bm, name, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel_w=0.0, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel_w > 0.0 and len(bm.edges) > 0:
        try:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel_w, segments=2, affect="EDGES", clamp_overlap=True)
        except Exception:
            pass
    apply_box_uv(bm, uv_scale=0.85)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = Euler(rot, "XYZ")
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def add_loft(name, rings, mat, segs=16, cap=True, bevel_w=0.0, smooth=True, loc=(0, 0, 0)):
    bm = bmesh.new()
    loops = []
    for z, rx, ry in rings:
        ring = []
        for i in range(segs):
            a = (i / segs) * math.tau
            ring.append(bm.verts.new((math.cos(a) * rx, math.sin(a) * ry, z)))
        loops.append(ring)
    for r in range(len(loops) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((loops[r][i], loops[r][ni], loops[r + 1][ni], loops[r + 1][i]))
    if cap:
        bm.faces.new(list(reversed(loops[0])))
        bm.faces.new(loops[-1])
    return link_mesh(bm, name, mat, loc=loc, bevel_w=bevel_w, smooth=smooth)


def add_box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel_w=0.012):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    return link_mesh(bm, name, mat, loc=loc, rot=rot, bevel_w=bevel_w, smooth=False)


def add_cyl(name, r1, r2, h, mat, segs=16, loc=(0, 0, 0), rot=(0, 0, 0), bevel_w=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h)
    return link_mesh(bm, name, mat, loc=loc, rot=rot, bevel_w=bevel_w, smooth=True)


def add_ico(name, r, mat, subdiv=1, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), smooth=False):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return link_mesh(bm, name, mat, loc=loc, rot=rot, smooth=smooth)


def add_torus(name, major_r, minor_r, mat, segs=28, minor_segs=10, loc=(0, 0, 0), rot=(0, 0, 0), arc=math.tau):
    bm = bmesh.new()
    steps = segs if arc >= math.tau - 1e-4 else segs + 1
    loops = []
    for i in range(steps):
        u = (i / segs) * arc
        cu, su = math.cos(u), math.sin(u)
        ring = []
        for j in range(minor_segs):
            v = (j / minor_segs) * math.tau
            cv, sv = math.cos(v), math.sin(v)
            rr = major_r + minor_r * cv
            ring.append(bm.verts.new((rr * cu, rr * su, minor_r * sv)))
        loops.append(ring)
    closed = arc >= math.tau - 1e-4
    cnt = len(loops) if closed else len(loops) - 1
    for i in range(cnt):
        a = loops[i]
        b = loops[(i + 1) % len(loops)]
        for j in range(minor_segs):
            nj = (j + 1) % minor_segs
            bm.faces.new((a[j], b[j], b[nj], a[nj]))
    if not closed:
        bm.faces.new(list(reversed(loops[0])))
        bm.faces.new(loops[-1])
    return link_mesh(bm, name, mat, loc=loc, rot=rot, smooth=True)


def add_pagoda_eave(name, width, depth, thickness, upturn, mat, loc=(0, 0, 0)):
    """Curved Chinese Xianxia pagoda roof eave (飞檐) sweeping gracefully upward at the corners."""
    bm = bmesh.new()
    nx, ny = 8, 4
    top_grid, bot_grid = [], []
    for ix in range(nx + 1):
        u = (ix / nx) * 2.0 - 1.0
        row_t, row_b = [], []
        for iy in range(ny + 1):
            v = (iy / ny) * 2.0 - 1.0
            x = u * width * 0.5
            y = v * depth * 0.5
            z_curve = (u * u) * upturn + (v * v) * (upturn * 0.25) - (1.0 - abs(v)) * 0.04
            row_t.append(bm.verts.new((x, y, z_curve + thickness * 0.5)))
            row_b.append(bm.verts.new((x, y, z_curve - thickness * 0.5)))
        top_grid.append(row_t)
        bot_grid.append(row_b)
    for ix in range(nx):
        for iy in range(ny):
            bm.faces.new((top_grid[ix][iy], top_grid[ix + 1][iy], top_grid[ix + 1][iy + 1], top_grid[ix][iy + 1]))
            bm.faces.new((bot_grid[ix][iy], bot_grid[ix][iy + 1], bot_grid[ix + 1][iy + 1], bot_grid[ix + 1][iy]))
    # Side skirts
    for ix in range(nx):
        bm.faces.new((bot_grid[ix][0], bot_grid[ix + 1][0], top_grid[ix + 1][0], top_grid[ix][0]))
        bm.faces.new((bot_grid[ix + 1][ny], bot_grid[ix][ny], top_grid[ix][ny], top_grid[ix + 1][ny]))
    for iy in range(ny):
        bm.faces.new((bot_grid[0][iy + 1], bot_grid[0][iy], top_grid[0][iy], top_grid[0][iy + 1]))
        bm.faces.new((bot_grid[nx][iy], bot_grid[nx][iy + 1], top_grid[nx][iy + 1], top_grid[nx][iy]))
    return link_mesh(bm, name, mat, loc=loc, smooth=True)


def add_lotus_plinth(prefix, r_outer, h_total, mat_stone, mat_gold):
    """Stepped Xianxia lotus-petal altar base resting at Z=0."""
    add_loft(
        f"{prefix}_base",
        [
            (0.0, r_outer, r_outer),
            (h_total * 0.45, r_outer * 0.92, r_outer * 0.92),
            (h_total * 0.55, r_outer * 0.78, r_outer * 0.78),
            (h_total, r_outer * 0.70, r_outer * 0.70),
        ],
        mat_stone,
        segs=16,
        bevel_w=0.008,
    )
    add_torus(f"{prefix}_gold_ring", r_outer * 0.72, 0.024, mat_gold, segs=24, loc=(0, 0, h_total))
    for i in range(8):
        a = (i / 8) * math.tau
        add_ico(
            f"{prefix}_petal_{i}",
            r_outer * 0.22,
            mat_stone,
            subdiv=1,
            scale=(1.0, 0.55, 0.72),
            loc=(math.cos(a) * r_outer * 0.78, math.sin(a) * r_outer * 0.78, h_total * 0.58),
            rot=(0.4, 0, a + math.pi / 2),
        )


# =============================================================================
# 4 UNIQUE DUNGEON SHRINES
# =============================================================================

def build_shrine_frenzy():
    """狂怒圣坛: Demon War-Sword embedded upright in a cracked dark-gothic altar with glowing flame runes."""
    m_stone = make_pbr_mat("stone", "gothic_stone", tint=(0.95, 0.88, 0.88))
    m_bronze = make_pbr_mat("bronze", "ancient_bronze", tint=(1.05, 0.92, 0.80))
    m_blade = make_pbr_mat("blade", "dark_iron", tint=(1.0, 0.90, 0.92))
    m_fire = make_mat("fire", (1.0, 0.40, 0.10), metallic=0.1, roughness=0.18, emission=(1.0, 0.28, 0.05), emission_strength=2.6)

    add_lotus_plinth("frenzy", 0.94, 0.42, m_stone, m_bronze)
    # Cracked obsidian seal mound
    add_ico("seal_rock", 0.46, m_stone, subdiv=1, scale=(1.1, 1.1, 0.72), loc=(0, 0, 0.52))
    # Colossal ancient war-sword plunged upright into altar
    add_box("sword_blade", 0.22, 0.06, 1.48, m_blade, loc=(0, 0, 1.12), bevel_w=0.012)
    add_box("sword_core", 0.055, 0.072, 1.32, m_fire, loc=(0, 0, 1.10), bevel_w=0.004)
    add_box("sword_guard", 0.68, 0.14, 0.10, m_bronze, loc=(0, 0, 1.78), bevel_w=0.015)
    add_ico("guard_gem", 0.11, m_fire, subdiv=1, loc=(0, -0.06, 1.78))
    add_cyl("sword_grip", 0.042, 0.046, 0.38, m_bronze, loc=(0, 0, 2.02))
    add_torus("sword_pommel", 0.11, 0.028, m_bronze, loc=(0, 0, 2.28), rot=(math.pi / 2, 0, 0))


def build_shrine_protection():
    """圣盾圣坛: Gothic celestial aegis stele framed by twin carved stone guardian wings."""
    m_stone = make_pbr_mat("stone", "gothic_stone", tint=(0.88, 0.96, 1.06))
    m_gold = make_pbr_mat("gold", "tarnished_gold", tint=(1.02, 0.94, 0.82))
    m_jade = make_mat("jade", (0.28, 0.74, 0.92), metallic=0.2, roughness=0.18, emission=(0.20, 0.64, 0.98), emission_strength=2.2)

    add_lotus_plinth("prot", 0.92, 0.40, m_stone, m_gold)
    add_loft("pedestal", [(0.40, 0.36, 0.30), (1.12, 0.24, 0.20), (1.30, 0.34, 0.26)], m_stone, segs=8, bevel_w=0.01)
    # Twin curved stone guardian wings
    for side in (-1, 1):
        add_box(f"wing_{side}", 0.14, 0.26, 0.98, m_stone, loc=(side * 0.46, 0.05, 1.62), rot=(0, side * 0.28, 0), bevel_w=0.018)
        add_box(f"wing_trim_{side}", 0.06, 0.28, 0.92, m_gold, loc=(side * 0.38, 0.05, 1.62), rot=(0, side * 0.28, 0), bevel_w=0.008)
    # Octagonal Celestial Ward Medallion
    add_cyl("aegis_disc", 0.36, 0.36, 0.09, m_gold, segs=8, loc=(0, 0, 1.76), rot=(math.pi / 2, 0, 0), bevel_w=0.012)
    add_cyl("aegis_jade", 0.25, 0.25, 0.11, m_jade, segs=8, loc=(0, 0, 1.76), rot=(math.pi / 2, 0, 0), bevel_w=0.008)


def build_shrine_haste():
    """迅捷圣坛: Carved dark-gothic lantern shrine with emerald gale crystal."""
    m_stone = make_pbr_mat("stone", "gothic_stone", tint=(0.86, 1.02, 0.98))
    m_gold = make_pbr_mat("gold", "tarnished_gold", tint=(0.98, 0.94, 0.82))
    m_gale = make_mat("gale", (0.34, 0.96, 0.80), metallic=0.12, roughness=0.16, emission=(0.20, 0.92, 0.74), emission_strength=2.5)

    add_lotus_plinth("haste", 0.88, 0.36, m_stone, m_gold)
    add_loft("shaft", [(0.36, 0.28, 0.28), (0.85, 0.18, 0.18), (1.36, 0.24, 0.24)], m_stone, segs=8, bevel_w=0.008)
    # Lantern chamber pillars + wind crystal
    for i in range(4):
        a = (i / 4) * math.tau + math.pi / 4
        add_cyl(f"post_{i}", 0.04, 0.04, 0.56, m_gold, segs=8, loc=(math.cos(a) * 0.28, math.sin(a) * 0.28, 1.64))
    add_ico("gale_crystal", 0.18, m_gale, subdiv=1, scale=(0.75, 0.75, 1.55), loc=(0, 0, 1.66))
    # Upturned pagoda roof + finial spire
    add_pagoda_eave("roof_1", 1.18, 1.18, 0.08, 0.20, m_stone, loc=(0, 0, 1.98))
    add_pagoda_eave("roof_2", 0.72, 0.72, 0.07, 0.14, m_gold, loc=(0, 0, 2.12))
    add_cyl("finial", 0.06, 0.008, 0.32, m_gold, segs=8, loc=(0, 0, 2.38))


def build_shrine_greed():
    """贪婪圣坛: Overflowing ancient golden treasure tripod cauldron (聚宝鼎)."""
    m_stone = make_pbr_mat("stone", "gothic_stone", tint=(1.02, 0.92, 0.86))
    m_bronze = make_pbr_mat("bronze", "ancient_bronze", tint=(1.04, 0.92, 0.78))
    m_gold = make_pbr_mat("gold", "tarnished_gold", tint=(1.15, 1.02, 0.74), emission=(0.95, 0.68, 0.12), emission_strength=0.95)

    add_lotus_plinth("greed", 0.92, 0.36, m_stone, m_bronze)
    # Tripod legs
    for i in range(3):
        a = (i / 3) * math.tau + math.pi / 6
        add_cyl(f"leg_{i}", 0.075, 0.11, 0.58, m_bronze, segs=10, loc=(math.cos(a) * 0.42, math.sin(a) * 0.42, 0.62), rot=(math.sin(a) * 0.18, -math.cos(a) * 0.18, 0))
    # Wide sculpted cauldron bowl
    add_loft(
        "cauldron_bowl",
        [
            (0.74, 0.36, 0.36),
            (0.92, 0.58, 0.58),
            (1.22, 0.62, 0.62),
            (1.36, 0.52, 0.52),
            (1.46, 0.64, 0.64),
        ],
        m_bronze,
        segs=20,
        bevel_w=0.008,
    )
    for side in (-1, 1):
        add_torus(f"ear_{side}", 0.18, 0.042, m_bronze, segs=16, loc=(side * 0.54, 0, 1.42), rot=(math.pi / 2, 0, 0), arc=math.pi)
    # Overflowing mound of gold ingots & floating treasure pearl
    for i in range(7):
        a = (i / 7) * math.tau
        r = 0.24 if i > 0 else 0.0
        add_ico(f"gold_nugget_{i}", 0.14, m_gold, subdiv=1, scale=(1.2, 0.9, 0.72), loc=(math.cos(a) * r, math.sin(a) * r, 1.52 + (0.10 if i == 0 else 0.0)))


# =============================================================================
# 3 SANCTUARY CAMP STATIONS
# =============================================================================

def build_camp_reliquary():
    """暗蚀仙匣 / 赫拉迪姆秘宝箱: Ornate dark-iron & crimson gilded treasure chest on carved gothic dais."""
    m_stone = make_pbr_mat("stone", "gothic_stone", tint=(0.92, 0.90, 0.96))
    m_lacquer = make_pbr_mat("lacquer", "crimson_cloth", tint=(1.05, 0.84, 0.84), metallic_override=0.32, roughness_scale=0.45)
    m_gold = make_pbr_mat("gold", "tarnished_gold", tint=(1.06, 0.96, 0.80))
    m_glow = make_mat("glow", (1.0, 0.82, 0.36), metallic=0.1, roughness=0.16, emission=(1.0, 0.70, 0.16), emission_strength=2.4)

    add_lotus_plinth("rel", 0.92, 0.30, m_stone, m_gold)
    # Tapered imperial chest body
    add_box("chest_base", 0.86, 0.56, 0.44, m_lacquer, loc=(0, 0, 0.52), bevel_w=0.022)
    # Curved arched dome lid
    add_cyl("chest_lid", 0.27, 0.27, 0.88, m_lacquer, segs=16, loc=(0, 0, 0.74), rot=(0, math.pi / 2, 0))
    # Ornate golden corner ribs, bands & beast-head lock clasp
    for x in (-0.36, -0.14, 0.14, 0.36):
        add_box(f"band_{x:.2f}", 0.055, 0.60, 0.48, m_gold, loc=(x, 0, 0.53), bevel_w=0.008)
        add_torus(f"lid_arch_{x:.2f}", 0.28, 0.026, m_gold, segs=16, loc=(x, 0, 0.74), rot=(0, math.pi / 2, 0), arc=math.pi)
    add_box("lock_plate", 0.18, 0.06, 0.20, m_gold, loc=(0, -0.30, 0.60), bevel_w=0.012)
    add_ico("lock_gem", 0.065, m_glow, subdiv=1, loc=(0, -0.33, 0.60))


def build_camp_waystone():
    """不朽秘境传道碑: Carved gothic monolith inscribed with glowing Elder Rift spirit channels."""
    m_stone = make_pbr_mat("stone", "gothic_stone", tint=(0.88, 0.92, 1.06))
    m_gold = make_pbr_mat("gold", "tarnished_gold", tint=(1.02, 0.94, 0.82))
    m_cyan = make_mat("cyan", (0.42, 0.86, 1.0), metallic=0.12, roughness=0.16, emission=(0.24, 0.76, 1.0), emission_strength=2.6)

    add_lotus_plinth("way", 0.90, 0.34, m_stone, m_gold)
    # Pointed beveled sword-stele body
    add_loft(
        "stele",
        [
            (0.34, 0.44, 0.20),
            (1.15, 0.38, 0.18),
            (1.78, 0.34, 0.16),
            (2.14, 0.06, 0.04),
        ],
        m_stone,
        segs=6,
        bevel_w=0.016,
        smooth=False,
    )
    # Recessed glowing rune vein & gilded collar brackets
    add_box("rune_vein", 0.06, 0.24, 1.44, m_cyan, loc=(0, 0, 1.16), bevel_w=0.008)
    for z in (0.52, 1.48):
        add_box(f"collar_{z:.2f}", 0.86, 0.38, 0.09, m_gold, loc=(0, 0, z), bevel_w=0.015)
    add_torus("stele_ring", 0.44, 0.028, m_gold, segs=24, loc=(0, 0, 1.16), rot=(math.pi / 2, 0, 0))


def build_camp_campfire():
    """圣所铁匠熔炉火鼎: Forged dark-bronze sacrificial brazier cauldron with glowing charcoal bed."""
    m_stone = make_pbr_mat("stone", "gothic_stone", tint=(0.94, 0.90, 0.90))
    m_bronze = make_pbr_mat("bronze", "ancient_bronze", tint=(0.96, 0.88, 0.80))
    m_gold = make_pbr_mat("gold", "tarnished_gold", tint=(1.02, 0.92, 0.78))
    m_ember = make_mat("ember", (1.0, 0.40, 0.08), metallic=0.05, roughness=0.28, emission=(1.0, 0.28, 0.04), emission_strength=2.8)

    add_cyl("hearth_pad", 0.94, 1.02, 0.12, m_stone, segs=16, loc=(0, 0, 0.06), bevel_w=0.01)
    for i in range(3):
        a = (i / 3) * math.tau + math.pi / 6
        add_cyl(f"ding_leg_{i}", 0.08, 0.12, 0.48, m_bronze, segs=10, loc=(math.cos(a) * 0.44, math.sin(a) * 0.44, 0.34))
    add_loft(
        "ding_body",
        [
            (0.36, 0.36, 0.36),
            (0.56, 0.62, 0.62),
            (0.84, 0.66, 0.66),
            (0.96, 0.56, 0.56),
            (1.06, 0.68, 0.68),
        ],
        m_bronze,
        segs=20,
        bevel_w=0.008,
    )
    add_torus("ding_rim", 0.66, 0.032, m_gold, segs=24, loc=(0, 0, 1.06))
    for side in (-1, 1):
        add_torus(f"handle_{side}", 0.17, 0.04, m_gold, segs=16, loc=(side * 0.58, 0, 1.02), rot=(math.pi / 2, 0, 0), arc=math.pi)
    # Glowing charcoal bed inside cauldron
    add_ico("ember_bed", 0.44, m_ember, subdiv=1, scale=(1.0, 1.0, 0.34), loc=(0, 0, 0.94))


# =============================================================================
# 9 PORTALS & BIOME ARCHITECTURAL LANDMARKS
# =============================================================================

def build_portal_gate():
    """跨界哥特传送古门: Carved weathered gothic stone portal archway with gilded rune bands & spiked crest."""
    m_stone = make_pbr_mat("stone", "gothic_stone", tint=(0.92, 0.92, 0.98))
    m_bronze = make_pbr_mat("bronze", "tarnished_gold", tint=(0.98, 0.90, 0.78))
    m_roof = make_pbr_mat("roof", "dark_iron", tint=(0.92, 0.94, 1.0))

    # Stepped lotus portal dais (radius 1.75m, height 0.28m)
    add_loft("dais", [(0.0, 1.82, 1.82), (0.14, 1.70, 1.70), (0.18, 1.52, 1.52), (0.28, 1.42, 1.42)], m_stone, segs=20, bevel_w=0.01)
    add_torus("dais_trim", 1.44, 0.036, m_bronze, segs=32, loc=(0, 0, 0.28))

    # Twin carved dragon-collar octagonal pillars at X = ±1.48 (clear 2.5m inner portal aperture!)
    for side in (-1, 1):
        px = side * 1.48
        add_loft("plinth_" + str(side), [(0.26, 0.34, 0.34), (0.58, 0.26, 0.26)], m_stone, segs=8, loc=(px, 0, 0), bevel_w=0.01)
        add_cyl(f"pillar_{side}", 0.20, 0.17, 2.55, m_stone, segs=12, loc=(px, 0, 1.84))
        for z in (0.72, 1.56, 2.40, 2.98):
            add_torus(f"collar_{side}_{z:.2f}", 0.22, 0.036, m_bronze, segs=16, loc=(px, 0, z))
        # Carved outer stone wing buttress
        add_box(f"buttress_{side}", 0.24, 0.38, 1.12, m_stone, loc=(px + side * 0.22, 0, 0.82), rot=(0, -side * 0.18, 0), bevel_w=0.018)

    # Tiered paifang crossbeams + upturned double pagoda roof eaves (飞檐)
    add_box("lower_lintel", 3.45, 0.34, 0.24, m_stone, loc=(0, 0, 2.96), bevel_w=0.016)
    add_box("plaque_frame", 1.18, 0.38, 0.36, m_bronze, loc=(0, 0, 3.16), bevel_w=0.018)
    add_pagoda_eave("eave_lower", 4.35, 1.05, 0.11, 0.34, m_roof, loc=(0, 0, 3.24))
    add_box("upper_neck", 2.35, 0.42, 0.28, m_stone, loc=(0, 0, 3.44), bevel_w=0.015)
    add_pagoda_eave("eave_upper", 3.15, 0.88, 0.10, 0.28, m_roof, loc=(0, 0, 3.64))
    add_box("ridge_beam", 2.10, 0.16, 0.14, m_bronze, loc=(0, 0, 3.74), bevel_w=0.015)
    # Hanging corner bronze bells
    for side in (-1, 1):
        add_cyl(f"bell_{side}", 0.08, 0.04, 0.18, m_bronze, segs=10, loc=(side * 2.02, 0, 3.36))


def build_env_pillar():
    """哥特雕纹圣堂巨柱: Clustered gothic cathedral stone column with 8 vertical ribs, stepped plinth, iron bands & carved capital (height 5.2m)."""
    m_stone = make_pbr_mat("stone", "gothic_stone", tint=(0.94, 0.94, 1.0))
    m_iron = make_pbr_mat("iron", "dark_iron", tint=(0.95, 0.95, 1.0))
    m_bronze = make_pbr_mat("bronze", "ancient_bronze", tint=(1.04, 0.92, 0.78))

    add_loft("plinth", [(0.0, 1.02, 1.02), (0.34, 0.92, 0.92), (0.68, 0.68, 0.68)], m_stone, segs=8, bevel_w=0.02)
    add_cyl("shaft", 0.50, 0.46, 3.85, m_stone, segs=16, loc=(0, 0, 2.58))
    # 8 clustered Gothic vertical stone engaged ribs around shaft (destroys smooth cylinder look!)
    for i in range(8):
        a = (i / 8) * math.tau
        add_cyl(f"rib_{i}", 0.11, 0.095, 3.76, m_stone, segs=8, loc=(math.cos(a) * 0.46, math.sin(a) * 0.46, 2.58))
    for z in (0.76, 2.10, 3.55, 4.44):
        add_torus(f"band_{z:.2f}", 0.56, 0.048, m_bronze if z != 2.10 else m_iron, segs=20, loc=(0, 0, z))
    # Flared carved Gothic capital + corner iron brackets
    add_loft("capital", [(4.48, 0.54, 0.54), (4.86, 0.88, 0.88), (5.20, 1.02, 1.02)], m_stone, segs=8, bevel_w=0.02)
    for i in range(4):
        a = (i / 4) * math.tau + math.pi / 4
        add_box(f"cap_bracket_{i}", 0.24, 0.24, 0.42, m_iron, loc=(math.cos(a) * 0.72, math.sin(a) * 0.72, 4.78), rot=(0, 0, a), bevel_w=0.015)


def build_env_brazier():
    """暗黑锻铁三足火盆: Forged Gothic iron tripod fire-brazier with spiked rim & bronze studs (bowl rim at Z = 1.42m)."""
    m_stone = make_pbr_mat("stone", "gothic_stone", tint=(0.90, 0.88, 0.92))
    m_iron = make_pbr_mat("iron", "dark_iron", tint=(0.96, 0.94, 0.98))
    m_gold = make_pbr_mat("gold", "ancient_bronze", tint=(1.06, 0.94, 0.78))

    add_cyl("pedestal", 0.50, 0.58, 0.22, m_stone, segs=8, loc=(0, 0, 0.11), bevel_w=0.016)
    for i in range(3):
        a = (i / 3) * math.tau
        add_cyl(f"leg_{i}", 0.068, 0.088, 0.90, m_iron, segs=8, loc=(math.cos(a) * 0.29, math.sin(a) * 0.29, 0.62), rot=(math.sin(a) * 0.14, -math.cos(a) * 0.14, 0))
    add_loft("bowl", [(0.92, 0.28, 0.28), (1.16, 0.55, 0.55), (1.40, 0.60, 0.60)], m_iron, segs=16, bevel_w=0.01)
    add_torus("rim", 0.60, 0.038, m_gold, segs=22, loc=(0, 0, 1.40))
    for i in range(6):
        a = (i / 6) * math.tau
        add_cyl(f"prong_{i}", 0.042, 0.008, 0.20, m_iron, segs=5, loc=(math.cos(a) * 0.60, math.sin(a) * 0.60, 1.50), rot=(math.sin(a) * 0.24, -math.cos(a) * 0.24, 0))


def build_env_guardian_statue():
    """圣殿镇魔骑士石像: Monumental weathered Gothic hooded angel-knight statue with wings & grounded greatsword."""
    m_stone = make_pbr_mat("stone", "gothic_stone", tint=(1.02, 1.0, 1.04))
    m_dark = make_pbr_mat("dark", "dark_iron", tint=(0.90, 0.92, 0.98))
    m_gold = make_pbr_mat("gold", "ancient_bronze", tint=(1.0, 0.92, 0.80))

    add_loft("plinth", [(0.0, 1.15, 1.15), (0.34, 1.04, 1.04), (0.76, 0.88, 0.88)], m_stone, segs=8, bevel_w=0.024)
    add_loft(
        "robe_body",
        [
            (0.76, 0.74, 0.64),
            (1.65, 0.54, 0.46),
            (2.35, 0.64, 0.48),
            (2.85, 0.72, 0.50),
            (3.15, 0.42, 0.34),
        ],
        m_stone,
        segs=16,
        bevel_w=0.012,
    )
    # Deep Gothic cowl hood & weathered stone wings behind shoulders
    add_loft("hood", [(3.12, 0.38, 0.38), (3.48, 0.36, 0.40), (3.78, 0.24, 0.32), (3.94, 0.06, 0.14)], m_stone, segs=14, bevel_w=0.01)
    add_ico("head_inner", 0.26, m_dark, subdiv=1, scale=(0.86, 0.90, 1.06), loc=(0, -0.06, 3.46), smooth=True)
    for side in (-1, 1):
        add_box(f"pauldron_{side}", 0.44, 0.48, 0.34, m_dark, loc=(side * 0.74, 0, 2.74), rot=(0, side * 0.22, 0), bevel_w=0.025)
        add_box(f"stone_wing_{side}", 0.22, 0.56, 1.85, m_stone, loc=(side * 0.76, 0.42, 2.75), rot=(0.18, side * 0.38, side * 0.16), bevel_w=0.03)
    # Grounded monumental cathedral broadsword
    add_box("sword_blade", 0.26, 0.10, 1.98, m_dark, loc=(0, -0.58, 1.74), bevel_w=0.015)
    add_box("sword_guard", 0.82, 0.18, 0.14, m_gold, loc=(0, -0.58, 2.72), bevel_w=0.016)
    add_cyl("sword_hilt", 0.055, 0.06, 0.42, m_gold, loc=(0, -0.58, 2.98))


def build_env_bamboo_cluster():
    """幽冥翠竹簇: Sculpted multi-stalk curving dark-jade bamboo cluster with segmented nodes & layered leaf fronds."""
    m_stalk = make_pbr_mat("stalk", "dark_jade_bamboo", tint=(1.0, 1.0, 1.0))
    m_node = make_pbr_mat("node", "dark_jade_bamboo", tint=(1.22, 1.18, 1.02))
    m_leaf = make_pbr_mat("leaf", "dark_jade_bamboo", tint=(1.10, 1.15, 1.02), emission=(0.04, 0.22, 0.14), emission_strength=0.28)

    stalks = [
        (-0.22, -0.14, 4.4, 0.085, 0.05),
        (0.24, -0.08, 3.9, 0.075, -0.06),
        (0.02, 0.22, 4.8, 0.09, 0.03),
    ]
    for idx, (sx, sy, h, rad, lean) in enumerate(stalks):
        segs = 6
        seg_h = h / segs
        for k in range(segs):
            z_mid = (k + 0.5) * seg_h
            x_cur = sx + lean * (k * k) * 0.08
            add_cyl(f"stalk_{idx}_{k}", rad * (1 - k * 0.05), rad * (1 - (k + 1) * 0.05), seg_h * 0.96, m_stalk, segs=10, loc=(x_cur, sy, z_mid), rot=(0, lean * k * 0.06, 0))
            if k > 0:
                add_torus(f"node_{idx}_{k}", rad * (1 - k * 0.04) * 1.08, 0.016, m_node, segs=12, loc=(x_cur, sy, k * seg_h))
        # Hanging bamboo leaf fronds near top
        top_x = sx + lean * (segs * segs) * 0.07
        for b in range(5):
            a = (b / 5) * math.tau + idx * 0.9
            add_box(
                f"frond_{idx}_{b}",
                0.78,
                0.22,
                0.025,
                m_leaf,
                loc=(top_x + math.cos(a) * 0.42, sy + math.sin(a) * 0.42, h - 0.55 + (b % 2) * 0.32),
                rot=(0.24, 0.35, a),
                bevel_w=0.004,
            )


def build_env_frost_spire():
    """玄冰晶簇: Jagged multi-crystal beveled hexagonal glacial ice spire cluster."""
    m_ice = make_pbr_mat("ice", "glacial_ice", tint=(1.05, 1.05, 1.08), emission=(0.14, 0.46, 0.80), emission_strength=0.72)
    m_deep = make_pbr_mat("deep_ice", "glacial_ice", tint=(0.65, 0.78, 0.96))

    crystals = [
        (0.0, 0.0, 3.8, 0.42, (0.04, 0.05, 0.0), m_ice),
        (-0.46, -0.22, 2.5, 0.30, (0.22, -0.26, 0.4), m_deep),
        (0.48, -0.18, 2.8, 0.32, (0.18, 0.28, -0.3), m_ice),
        (0.12, 0.44, 2.2, 0.26, (-0.28, 0.12, 0.8), m_deep),
        (-0.34, 0.34, 1.6, 0.22, (-0.24, -0.22, 1.2), m_ice),
    ]
    for i, (cx, cy, h, r, rot, mat) in enumerate(crystals):
        add_loft(
            f"crystal_{i}",
            [
                (0.0, r * 1.05, r * 1.05),
                (h * 0.72, r * 0.82, r * 0.82),
                (h, r * 0.06, r * 0.06),
            ],
            mat,
            segs=6,
            bevel_w=0.015,
            smooth=False,
            loc=(cx, cy, 0),
        ).rotation_euler = Euler(rot, "XYZ")


def build_env_lava_obelisk():
    """赤炎熔岩裂柱: Fractured volcanic basalt spire with glowing magma seams & chained bronze collar."""
    m_basalt = make_pbr_mat("basalt", "volcanic_obsidian", tint=(1.0, 0.92, 0.90))
    m_bronze = make_pbr_mat("bronze", "ancient_bronze", tint=(1.04, 0.88, 0.74))
    m_lava = make_mat("lava", (1.0, 0.44, 0.08), metallic=0.08, roughness=0.16, emission=(1.0, 0.28, 0.04), emission_strength=2.8)

    add_loft("base_rock", [(0.0, 0.92, 0.92), (0.65, 0.72, 0.72)], m_basalt, segs=7, smooth=False)
    add_loft("spire_low", [(0.60, 0.64, 0.64), (2.25, 0.46, 0.46)], m_basalt, segs=6, bevel_w=0.018, smooth=False)
    add_loft("spire_top", [(2.55, 0.42, 0.42), (4.15, 0.08, 0.08)], m_basalt, segs=6, bevel_w=0.015, smooth=False)
    add_cyl("lava_core", 0.34, 0.28, 3.10, m_lava, segs=8, loc=(0, 0, 2.05))
    for z in (0.95, 2.38):
        add_torus(f"collar_{z:.2f}", 0.58 if z < 1.5 else 0.48, 0.055, m_bronze, segs=18, loc=(0, 0, z))


def build_env_astral_monolith():
    """星蚀悬浮尖碑: Split floating obsidian monolith with orbiting gilded astrolabe rings."""
    m_obs = make_pbr_mat("obsidian", "void_vestment", tint=(0.86, 0.82, 1.05), metallic_override=0.62, roughness_scale=0.52)
    m_gold = make_pbr_mat("gold", "tarnished_gold", tint=(1.04, 0.96, 0.84))
    m_star = make_mat("star", (0.68, 0.80, 1.0), metallic=0.1, roughness=0.14, emission=(0.56, 0.42, 1.0), emission_strength=2.7)

    add_loft("base", [(0.0, 0.82, 0.82), (0.52, 0.54, 0.54)], m_obs, segs=8, bevel_w=0.016, smooth=False)
    add_loft("float_lower", [(0.82, 0.12, 0.12), (1.75, 0.48, 0.48), (2.30, 0.40, 0.40)], m_obs, segs=6, bevel_w=0.016, smooth=False)
    add_loft("float_upper", [(2.70, 0.36, 0.36), (4.45, 0.06, 0.06)], m_obs, segs=6, bevel_w=0.014, smooth=False)
    add_ico("astral_heart", 0.28, m_star, subdiv=1, loc=(0, 0, 2.48))
    add_torus("ring_1", 0.72, 0.032, m_gold, segs=28, loc=(0, 0, 2.48), rot=(0.52, 0.35, 0))
    add_torus("ring_2", 0.58, 0.024, m_star, segs=24, loc=(0, 0, 2.48), rot=(-0.64, 0.42, 0))


def build_env_ancient_ding():
    """古神青铜巨鼎: Colossal ancient bronze sacrificial tripod monument for Ancient God Tomb (Lv.12)."""
    m_stone = make_pbr_mat("stone", "gothic_stone", tint=(1.04, 0.94, 0.86))
    m_bronze = make_pbr_mat("bronze", "ancient_bronze", tint=(1.05, 0.96, 0.84))
    m_gold = make_pbr_mat("gold", "tarnished_gold", tint=(1.12, 1.0, 0.76), emission=(1.0, 0.66, 0.12), emission_strength=1.4)

    add_loft("altar_step", [(0.0, 1.38, 1.38), (0.32, 1.24, 1.24), (0.62, 1.05, 1.05)], m_stone, segs=12, bevel_w=0.018)
    for i in range(3):
        a = (i / 3) * math.tau + math.pi / 6
        add_cyl(f"leg_{i}", 0.14, 0.20, 1.12, m_bronze, segs=10, loc=(math.cos(a) * 0.62, math.sin(a) * 0.62, 1.12))
    add_loft(
        "vessel",
        [
            (1.36, 0.58, 0.58),
            (1.78, 0.96, 0.96),
            (2.38, 1.02, 1.02),
            (2.62, 0.88, 0.88),
            (2.82, 1.08, 1.08),
        ],
        m_bronze,
        segs=20,
        bevel_w=0.014,
    )
    add_torus("vessel_band", 1.04, 0.055, m_gold, segs=26, loc=(0, 0, 2.15))
    for side in (-1, 1):
        add_torus(f"horn_handle_{side}", 0.30, 0.068, m_gold, segs=18, loc=(side * 0.88, 0, 2.74), rot=(math.pi / 2, 0, 0), arc=math.pi)
    add_ico("god_seal_orb", 0.36, m_gold, subdiv=2, loc=(0, 0, 3.24))


def build_env_iron_gate_arch():
    """哥特锻铁尖拱门楼: High-poly Gothic pointed-arch cathedral gatehouse framing the dungeon passage (clear 5.0m span)."""
    m_stone = make_pbr_mat("gate_stone", "gothic_stone", tint=(0.90, 0.90, 0.98))
    m_iron = make_pbr_mat("gate_iron", "dark_iron", tint=(0.94, 0.94, 1.0))
    m_bronze = make_pbr_mat("gate_bronze", "ancient_bronze", tint=(1.04, 0.92, 0.78))

    # Flanking stepped Gothic clustered piers at X = ±2.75
    for side in (-1, 1):
        px = side * 2.75
        add_loft(f"pier_base_{side}", [(0.0, 0.72, 0.72), (0.55, 0.56, 0.56)], m_stone, segs=8, loc=(px, 0, 0), bevel_w=0.02)
        add_cyl(f"pier_core_{side}", 0.44, 0.40, 3.35, m_stone, segs=12, loc=(px, 0, 2.22))
        for r_i in range(6):
            a = (r_i / 6) * math.tau
            add_cyl(f"pier_rib_{side}_{r_i}", 0.10, 0.09, 3.25, m_stone, segs=8, loc=(px + math.cos(a) * 0.40, math.sin(a) * 0.40, 2.22))
        add_loft(f"pier_cap_{side}", [(3.85, 0.46, 0.46), (4.22, 0.74, 0.74), (4.48, 0.64, 0.64)], m_stone, segs=8, loc=(px, 0, 0), bevel_w=0.02)
        # Carved Gothic spire pinnacle topping each pier
        add_cyl(f"pinnacle_{side}", 0.34, 0.03, 1.25, m_stone, segs=8, loc=(px, 0, 5.10))
        add_torus(f"pin_ring_{side}", 0.42, 0.045, m_bronze, segs=18, loc=(px, 0, 4.48))
        # Outer flying buttress shoulder
        add_box(f"buttress_{side}", 0.58, 0.92, 2.25, m_stone, loc=(px + side * 0.54, 0, 1.12), rot=(0, -side * 0.14, 0), bevel_w=0.028)

    # Pointed Gothic Arch Voussoirs curving cleanly from X=-2.75 to X=+2.75 (apex at Z=4.85)
    for side in (-1, 1):
        n_v = 7
        for i in range(n_v):
            t = i / (n_v - 1)
            angle = t * (math.pi * 0.44)
            x = side * (2.65 * math.cos(angle))
            z = 3.55 + 1.32 * math.sin(angle)
            tilt = -side * angle
            add_box(f"voussoir_{side}_{i}", 0.62, 0.78, 0.44, m_stone, loc=(x, 0, z), rot=(0, tilt, 0), bevel_w=0.022)
    # Central Gothic keystone shield medallion
    add_box("keystone", 0.52, 0.92, 0.74, m_bronze, loc=(0, 0, 4.86), bevel_w=0.025)
    add_cyl("apex_finial", 0.14, 0.015, 0.88, m_iron, segs=6, loc=(0, 0, 5.62))

    # Wrought-iron spiked portcullis bars + riveted crossbars spanning passage
    for bx in (-2.0, -1.42, -0.85, -0.28, 0.28, 0.85, 1.42, 2.0):
        bar_h = 3.95 - abs(bx) * 0.18
        add_cyl(f"bar_{bx:.2f}", 0.045, 0.045, bar_h, m_iron, segs=8, loc=(bx, 0, bar_h * 0.5 + 0.24))
        add_cyl(f"spear_{bx:.2f}", 0.09, 0.008, 0.28, m_bronze, segs=4, loc=(bx, 0, 0.18), rot=(math.pi, 0, 0))
    for cz in (0.95, 2.05, 3.15):
        add_box(f"cross_{cz:.2f}", 4.95, 0.14, 0.12, m_iron, loc=(0, 0, cz), bevel_w=0.012)


def build_env_ruined_boulder():
    """碎裂玄武岩断壁: High-poly organically displaced cathedral rubble & broken fluted column drum."""
    m_stone = make_pbr_mat("rubble_stone", "gothic_stone", tint=(0.84, 0.84, 0.90))
    m_dark = make_pbr_mat("rubble_dark", "volcanic_obsidian", tint=(0.90, 0.90, 0.94))

    specs = [
        ("main_crag", (0.0, 0.0, 0.46), (1.08, 0.92, 0.72), 0.72, m_stone, 0.08),
        ("side_crag_1", (-0.52, 0.26, 0.30), (0.76, 0.68, 0.58), 0.56, m_dark, 0.06),
        ("side_crag_2", (0.48, -0.28, 0.26), (0.68, 0.82, 0.50), 0.52, m_stone, 0.06),
    ]
    for name, loc, sc, rad, mat, amp in specs:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=rad)
        bmesh.ops.scale(bm, vec=sc, verts=bm.verts)
        _finalize_sculpted_mesh(bm, name, mat, loc=loc, subsurf_levels=1, displace_amp=amp, displace_freq=4.2, uv_scale=1.1, smooth=True)
    # Tilted broken fluted gothic column drum embedded in the rubble
    add_cyl("broken_drum", 0.34, 0.32, 0.72, m_stone, segs=12, loc=(0.24, 0.28, 0.42), rot=(0.52, 0.42, 0.3))


def build_env_cathedral_altar():
    """暗黑圣殿祭坛: Weathered gothic sacrificial reliquary altar replacing the bright blocky shrine monolith."""
    m_stone = make_pbr_mat("altar_stone", "gothic_stone", tint=(0.86, 0.84, 0.92))
    m_iron = make_pbr_mat("altar_iron", "dark_iron", tint=(0.94, 0.94, 1.0))
    m_gold = make_pbr_mat("altar_gold", "tarnished_gold", tint=(1.02, 0.92, 0.78))
    m_fire = make_mat("altar_fire", (1.0, 0.42, 0.12), metallic=0.1, roughness=0.18, emission=(1.0, 0.28, 0.06), emission_strength=2.4)

    add_loft("dais", [(0.0, 1.55, 1.25), (0.28, 1.42, 1.12), (0.52, 1.22, 0.94)], m_stone, segs=8, bevel_w=0.02)
    add_box("altar_table", 2.05, 1.25, 0.88, m_stone, loc=(0, 0, 0.96), bevel_w=0.03)
    add_box("altar_slab", 2.28, 1.42, 0.16, m_iron, loc=(0, 0, 1.46), bevel_w=0.025)
    # Twin dark Gothic obelisk spires flanking the altar
    for side in (-1, 1):
        add_loft(f"spire_{side}", [(1.52, 0.28, 0.28), (2.75, 0.22, 0.22), (3.42, 0.04, 0.04)], m_stone, segs=6, loc=(side * 0.84, 0.32, 0), bevel_w=0.015)
        add_torus(f"band_{side}", 0.27, 0.032, m_gold, segs=18, loc=(side * 0.84, 0.32, 2.22))
    # Central burning relic chalice + golden eclipse ring
    add_loft("chalice", [(1.54, 0.22, 0.22), (1.92, 0.42, 0.42), (2.14, 0.46, 0.46)], m_iron, segs=16, bevel_w=0.01)
    add_torus("chalice_rim", 0.46, 0.035, m_gold, segs=22, loc=(0, 0, 2.14))
    add_ico("relic_ember", 0.28, m_fire, subdiv=2, loc=(0, 0, 2.26))
    add_torus("altar_halo", 0.72, 0.042, m_gold, segs=28, loc=(0, 0.18, 2.55), rot=(math.pi / 2, 0, 0))


PROPS = {
    "shrine_frenzy": (build_shrine_frenzy, 1.15, 3.6),
    "shrine_protection": (build_shrine_protection, 1.15, 3.6),
    "shrine_haste": (build_shrine_haste, 1.25, 3.8),
    "shrine_greed": (build_shrine_greed, 1.0, 3.4),
    "camp_reliquary": (build_camp_reliquary, 0.62, 2.6),
    "camp_waystone": (build_camp_waystone, 1.10, 3.5),
    "camp_campfire": (build_camp_campfire, 0.65, 2.6),
    "portal_gate": (build_portal_gate, 1.95, 6.4),
    "env_pillar": (build_env_pillar, 2.60, 7.2),
    "env_brazier": (build_env_brazier, 0.78, 2.8),
    "env_guardian_statue": (build_env_guardian_statue, 2.0, 6.2),
    "env_bamboo_cluster": (build_env_bamboo_cluster, 2.3, 6.8),
    "env_frost_spire": (build_env_frost_spire, 1.85, 5.6),
    "env_lava_obelisk": (build_env_lava_obelisk, 2.1, 6.2),
    "env_astral_monolith": (build_env_astral_monolith, 2.2, 6.4),
    "env_ancient_ding": (build_env_ancient_ding, 1.8, 5.6),
    "env_iron_gate_arch": (build_env_iron_gate_arch, 2.6, 8.2),
    "env_ruined_boulder": (build_env_ruined_boulder, 0.55, 3.2),
    "env_cathedral_altar": (build_env_cathedral_altar, 1.75, 5.4),
}


def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_image_quality=82,
        export_texcoords=True,
        export_normals=True,
    )


def render_preview(name, focus_z, dist):
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    addon_utils.enable("cycles")
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 384
    scene.render.resolution_y = 384
    scene.view_settings.view_transform = "AgX"

    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.04, 0.05, 0.08, 1.0)
    bg.inputs[1].default_value = 0.65
    scene.world = world

    cam_data = bpy.data.cameras.new("Cam")
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    target = Vector((0.0, 0.0, focus_z))
    cam.location = target + Vector((dist * 0.34, -dist, dist * 0.28))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    for lname, loc, energy, col in [
        ("Key", (3.5, -5.0, 5.2), 450, (1.0, 0.94, 0.86)),
        ("Rim", (-3.5, 3.5, 4.2), 300, (0.62, 0.82, 1.0)),
        ("Fill", (-3.0, -3.0, 2.2), 140, (0.85, 0.72, 0.65)),
    ]:
        ld = bpy.data.lights.new(lname, type="AREA")
        ld.energy = energy
        ld.color = col
        ld.size = 2.6
        lo = bpy.data.objects.new(lname, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (target - lo.location).to_track_quat("-Z", "Y").to_euler()

    out_png = os.path.join(PREVIEW_DIR, f"prop_{name}.png")
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
    print(f"PREVIEW_PROP: {out_png}")


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    do_preview = "--preview" in argv
    selected = [a for a in argv if a != "--preview"] or list(PROPS.keys())

    for pid in selected:
        if pid not in PROPS:
            print(f"UNKNOWN PROP: {pid}")
            continue
        builder, focus_z, dist = PROPS[pid]
        clear_scene()
        builder()
        out_glb = os.path.join(PROPS_DIR, f"{pid}.glb")
        export_glb(out_glb)
        sz = os.path.getsize(out_glb)
        print(f"GENERATED_PROP: {pid} | glb={sz}B")
        if do_preview:
            render_preview(pid, focus_z, dist)


if __name__ == "__main__":
    main()
