"""
Blender 5.3.1 Procedural Sculpting Pipeline for Project Eclipse (8 Articulated Creatures).
Generates 5 unique Monsters + 3 unique Bosses as articulated .GLB models:
  - public/models/enemies/{ashenReaver, ashenReaverElite, ashenArcher, ashenStalker, ashenSentinel}.glb
  - public/models/bosses/{ashenWarden, moltenColossus, astralHierophant}.glb

Coordinate convention (Blender Z-up -> glTF Y-up via export_yup=True):
  Blender +X -> Three.js +X
  Blender -Y -> Three.js +Z (forward facing)
  Blender +Z -> Three.js +Y (up)

Each GLB exports cleanly named root empties:
  torso, leftArm, rightArm, leftLeg, rightLeg [, orbit]
with every limb sculpted in its OWN local pivot space (origin at 0,0,0),
so Three.js mounts each part straight into the live animated rig pivots!

Run:
  blender --background --python scripts/generate_creatures_blender.py
  blender --background --python scripts/generate_creatures_blender.py -- --preview ashenWarden ashenArcher
"""

import addon_utils
import bmesh
import bpy
import math
import os
import sys
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pbr_materials_blender import apply_box_uv, make_pbr_mat

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ENEMIES_DIR = os.path.join(REPO_ROOT, "public", "models", "enemies")
BOSSES_DIR = os.path.join(REPO_ROOT, "public", "models", "bosses")
PREVIEW_DIR = os.path.join(REPO_ROOT, "scripts", "_blender_previews")
os.makedirs(ENEMIES_DIR, exist_ok=True)
os.makedirs(BOSSES_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, metallic=0.5, roughness=0.4, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = min(3.2, emission_strength)
    return mat


def make_empty(name):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = (0.0, 0.0, 0.0)
    return obj


def link_mesh(bm, name, mat, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), bevel_w=0.0, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel_w > 0.0 and len(bm.edges) > 0:
        try:
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=bevel_w,
                segments=2,
                affect="EDGES",
                clamp_overlap=True,
            )
        except Exception:
            pass
    apply_box_uv(bm, uv_scale=1.55)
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
    if parent is not None:
        obj.parent = parent
    return obj


def add_loft(parent, name, rings, mat, segs=16, cap=True, bevel_w=0.0, smooth=True):
    """
    rings: list of (z, rx, ry, y_off) in Blender space (-Y is forward, +Z is up).
    """
    bm = bmesh.new()
    loops = []
    for z, rx, ry, y_off in rings:
        ring_v = []
        for i in range(segs):
            a = (i / segs) * math.tau
            x = math.cos(a) * rx
            y = math.sin(a) * ry + y_off
            ring_v.append(bm.verts.new((x, y, z)))
        loops.append(ring_v)
    for r in range(len(loops) - 1):
        a_ring = loops[r]
        b_ring = loops[r + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((a_ring[i], a_ring[ni], b_ring[ni], b_ring[i]))
    if cap:
        bm.faces.new(list(reversed(loops[0])))
        bm.faces.new(loops[-1])
    return link_mesh(bm, name, mat, parent=parent, bevel_w=bevel_w, smooth=smooth)


def add_box(parent, name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel_w=0.008):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    return link_mesh(bm, name, mat, parent=parent, loc=loc, rot=rot, bevel_w=bevel_w, smooth=False)


def add_cyl(parent, name, r1, r2, h, mat, segs=14, loc=(0, 0, 0), rot=(0, 0, 0), bevel_w=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h)
    return link_mesh(bm, name, mat, parent=parent, loc=loc, rot=rot, bevel_w=bevel_w, smooth=True)


def add_sphere(parent, name, r, mat, segs=14, rings=10, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return link_mesh(bm, name, mat, parent=parent, loc=loc, rot=rot, smooth=True)


def add_ico(parent, name, r, mat, subdiv=1, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), smooth=False):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return link_mesh(bm, name, mat, parent=parent, loc=loc, rot=rot, smooth=smooth)


def add_torus(parent, name, major_r, minor_r, mat, segs=24, minor_segs=10, loc=(0, 0, 0), rot=(0, 0, 0), arc=math.tau):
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
    ring_count = len(loops) if closed else len(loops) - 1
    for i in range(ring_count):
        a = loops[i]
        b = loops[(i + 1) % len(loops)]
        for j in range(minor_segs):
            nj = (j + 1) % minor_segs
            bm.faces.new((a[j], b[j], b[nj], a[nj]))
    if not closed:
        bm.faces.new(list(reversed(loops[0])))
        bm.faces.new(loops[-1])
    return link_mesh(bm, name, mat, parent=parent, loc=loc, rot=rot, smooth=True)


def add_curved_horn(parent, name, side, scale, mat, loc=(0, 0, 0), segs=10):
    """Sculpted curved demonic horn sweeping outward, up, and slightly forward."""
    bm = bmesh.new()
    n_rings = 9
    loops = []
    for i in range(n_rings):
        t = i / (n_rings - 1)
        x = side * (0.11 + 0.20 * math.sin(t * 2.15) + 0.04 * t) * scale
        y = (-0.02 + 0.09 * t - 0.14 * (t ** 2)) * scale
        z = (0.16 + 0.34 * (t ** 1.15)) * scale
        r = max(0.008, (1.0 - t) ** 1.15 * 0.056) * scale
        center = Vector((x, y, z))
        ring = []
        for j in range(segs):
            a = (j / segs) * math.tau
            ring.append(bm.verts.new(center + Vector((math.cos(a) * r, math.sin(a) * r, 0))))
        loops.append(ring)
    for r in range(n_rings - 1):
        for j in range(segs):
            nj = (j + 1) % segs
            bm.faces.new((loops[r][j], loops[r][nj], loops[r + 1][nj], loops[r + 1][j]))
    bm.faces.new(loops[-1])
    return link_mesh(bm, name, mat, parent=parent, loc=loc, smooth=True)


def add_sculpted_pauldron(parent, name, side, mat_plate, mat_trim, scale=1.0, loc=(0, 0, 0)):
    """Layered curved gothic dark-fantasy pauldron dome with forged rim spikes."""
    for layer in range(3):
        z_off = (0.04 - layer * 0.065) * scale
        r_x = (0.19 + layer * 0.028) * scale
        r_y = (0.18 + layer * 0.022) * scale
        add_loft(
            parent,
            f"{name}_l{layer}",
            [
                (z_off - 0.045 * scale, r_x, r_y, 0.0),
                (z_off + 0.01 * scale, r_x * 0.94, r_y * 0.94, 0.0),
                (z_off + 0.055 * scale, r_x * 0.62, r_y * 0.66, 0.0),
            ],
            mat_trim if layer == 0 else mat_plate,
            segs=14,
            bevel_w=0.003,
        ).location = (loc[0] + side * (0.03 + layer * 0.015) * scale, loc[1], loc[2])
    # Twin forged gothic ridge spikes
    for sp_i, sp_z in enumerate((0.11, 0.03)):
        add_cyl(
            parent,
            f"{name}_sp{sp_i}",
            0.032 * scale,
            0.004 * scale,
            0.14 * scale,
            mat_trim,
            segs=6,
            loc=(loc[0] + side * (0.12 + sp_i * 0.06) * scale, loc[1], loc[2] + sp_z * scale),
            rot=(0, side * (0.42 + sp_i * 0.35), 0),
        )


def add_tattered_cape(parent, name, width, height, strips, mat, loc=(0, 0.22, 0.56), tilt=-0.16):
    """Shredded gothic battle cloak composed of staggered overlapping cloth panels."""
    for i in range(strips):
        frac = (i / max(1, strips - 1)) - 0.5 if strips > 1 else 0.0
        w_strip = (width / strips) * 1.12
        h_strip = height * (0.86 + 0.14 * math.cos(frac * math.pi * 2.0))
        x = loc[0] + frac * (width * 0.84)
        y = loc[1] + abs(frac) * 0.06
        z = loc[2] - h_strip * 0.5
        add_box(
            parent,
            f"{name}_s{i}",
            w_strip,
            0.026,
            h_strip,
            mat,
            loc=(x, y, z),
            rot=(tilt - abs(frac) * 0.08, frac * 0.14, 0),
            bevel_w=0.004,
        )


def add_angel_wing(parent, name, side, mat_bone, mat_glow, loc=(0, 0.34, 0.72), scale=1.0):
    """Malthael / Dark Archangel sweeping 3-blade ethereal energy wing."""
    for i in range(3):
        span = (1.65 - i * 0.28) * scale
        angle_z = side * (0.28 + i * 0.24)
        angle_y = side * (0.58 + i * 0.28)
        z_off = (0.38 - i * 0.26) * scale
        add_sculpted_blade(
            parent,
            f"{name}_pinion_{i}",
            span,
            0.18 * scale,
            0.045 * scale,
            mat_bone,
            mat_glow,
            loc=(loc[0] + side * 0.24 * scale, loc[1] + 0.06 * i * scale, loc[2] + z_off),
            rot=(0.24, angle_y, angle_z),
            curved=True,
        )


def add_armored_leg(parent, prefix, scale, mat_body, mat_armor, mat_trim, heavy=False):
    """Articulated sculpted leg extending from hip (0,0,0) down to ground (-0.62*scale)."""
    s = scale
    w = 1.24 if heavy else 1.0
    # Thigh
    add_loft(
        parent,
        f"{prefix}_thigh",
        [
            (-0.28 * s, 0.088 * w * s, 0.092 * w * s, 0.0),
            (-0.14 * s, 0.112 * w * s, 0.116 * w * s, -0.01 * s),
            (0.02 * s, 0.105 * w * s, 0.108 * w * s, 0.0),
        ],
        mat_body,
        segs=12,
    )
    # Sculpted knee-guard plate
    add_ico(parent, f"{prefix}_knee", 0.085 * w * s, mat_trim, subdiv=1, scale=(0.95, 0.72, 1.2), loc=(0, -0.078 * w * s, -0.29 * s))
    # Fluted greave shin
    add_loft(
        parent,
        f"{prefix}_greave",
        [
            (-0.56 * s, 0.082 * w * s, 0.086 * w * s, 0.0),
            (-0.44 * s, 0.104 * w * s, 0.112 * w * s, -0.012 * s),
            (-0.30 * s, 0.098 * w * s, 0.104 * w * s, -0.008 * s),
        ],
        mat_armor,
        segs=12,
        bevel_w=0.003,
    )
    # Boot & toe guard (-Y is forward)
    add_box(parent, f"{prefix}_boot", 0.16 * w * s, 0.25 * w * s, 0.11 * s, mat_armor, loc=(0, -0.048 * s, -0.57 * s), bevel_w=0.012 * s)
    add_box(parent, f"{prefix}_toe_trim", 0.13 * w * s, 0.07 * w * s, 0.06 * s, mat_trim, loc=(0, -0.155 * w * s, -0.58 * s), bevel_w=0.008 * s)


def add_sculpted_blade(parent, name, length, width, thickness, mat_blade, mat_edge, loc=(0, 0, 0), rot=(0, 0, 0), curved=False):
    bm = bmesh.new()
    segs = 8
    loops = []
    for i in range(segs + 1):
        t = i / segs
        z = t * length
        w_t = width * (1.0 - 0.18 * t) if t < 0.8 else width * max(0.04, (1.0 - t) / 0.2)
        th_t = thickness * (1.0 - 0.55 * t)
        y_curve = (-0.12 * math.sin(t * math.pi) * length) if curved else 0.0
        pts = [
            Vector((0.0, y_curve - w_t * 0.5, z)),
            Vector((th_t * 0.5, y_curve, z)),
            Vector((0.0, y_curve + w_t * 0.5, z)),
            Vector((-th_t * 0.5, y_curve, z)),
        ]
        loops.append([bm.verts.new(p) for p in pts])
    for r in range(segs):
        for j in range(4):
            nj = (j + 1) % 4
            bm.faces.new((loops[r][j], loops[r][nj], loops[r + 1][nj], loops[r + 1][j]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])
    link_mesh(bm, name, mat_blade, parent=parent, loc=loc, rot=rot, smooth=False)
    if mat_edge is not None:
        add_box(
            parent,
            f"{name}_edge",
            thickness * 0.55,
            width * 0.24,
            length * 0.78,
            mat_edge,
            loc=(loc[0], loc[1] - width * 0.36, loc[2] + length * 0.44),
            rot=rot,
            bevel_w=0.002,
        )


# =============================================================================
# 5 UNIQUE MONSTERS
# =============================================================================

def build_ashen_reaver():
    """堕落狂战士: Dark-gothic horned skull-helm berserker with weathered PBR iron, tattered crimson tabard & serrated cleaver."""
    m_body = make_pbr_mat("body", "shadow_robe", tint=(0.85, 0.78, 0.80))
    m_armor = make_pbr_mat("armor", "dark_iron", tint=(0.92, 0.94, 1.0))
    m_cloth = make_pbr_mat("cloth", "crimson_cloth", tint=(0.95, 0.85, 0.85))
    m_bone = make_pbr_mat("bone", "aged_bone", tint=(0.94, 0.90, 0.84))
    m_bronze = make_pbr_mat("bronze", "ancient_bronze", tint=(1.05, 0.95, 0.85))
    m_glow = make_mat("glow", (1.0, 0.36, 0.10), metallic=0.1, roughness=0.20, emission=(1.0, 0.28, 0.06), emission_strength=2.5)

    torso = make_empty("torso")
    left_leg = make_empty("leftLeg")
    right_leg = make_empty("rightLeg")
    left_arm = make_empty("leftArm")
    right_arm = make_empty("rightArm")

    add_armored_leg(left_leg, "ll", 1.0, m_body, m_armor, m_bronze)
    add_armored_leg(right_leg, "rl", 1.0, m_body, m_armor, m_bronze)

    # Sculpted muscular lamellar cuirass + armored waist belt & demon tassets
    add_loft(
        torso,
        "cuirass",
        [
            (-0.08, 0.19, 0.15, 0.0),
            (0.06, 0.22, 0.18, -0.01),
            (0.24, 0.28, 0.22, -0.02),
            (0.45, 0.34, 0.25, -0.03),
            (0.57, 0.31, 0.22, -0.02),
            (0.64, 0.19, 0.16, 0.0),
        ],
        m_armor,
        segs=16,
        bevel_w=0.004,
    )
    # Layered bronze chest ribs & belt buckle
    for z in (0.18, 0.31, 0.44):
        add_torus(torso, f"rib_{z:.2f}", 0.25 + z * 0.14, 0.018, m_bronze, segs=18, loc=(0, -0.02, z))
    add_box(torso, "tasset_front", 0.24, 0.055, 0.34, m_cloth, loc=(0, -0.19, -0.14), rot=(0.12, 0, 0), bevel_w=0.008)
    add_tattered_cape(torso, "reaver_cape", 0.46, 0.66, 3, m_cloth, loc=(0, 0.22, 0.50), tilt=-0.18)
    add_ico(torso, "belt_emblem", 0.068, m_glow, subdiv=1, loc=(0, -0.21, 0.04))

    # Horned skull-visor demon head
    add_loft(
        torso,
        "skull_helm",
        [
            (0.66, 0.11, 0.12, -0.04),
            (0.76, 0.16, 0.18, -0.06),
            (0.88, 0.17, 0.19, -0.05),
            (0.98, 0.13, 0.15, -0.03),
            (1.03, 0.04, 0.05, -0.02),
        ],
        m_bone,
        segs=14,
    )
    add_box(torso, "jaw_guard", 0.22, 0.15, 0.09, m_armor, loc=(0, -0.12, 0.71), bevel_w=0.01)
    for side in (-1, 1):
        add_box(torso, f"eye_{side}", 0.062, 0.035, 0.028, m_glow, loc=(side * 0.066, -0.20, 0.84), bevel_w=0.004)
        add_curved_horn(torso, f"horn_{side}", side, 0.85, m_bone, loc=(0, -0.04, 0.76))

    # Arms + jagged bone-trim pauldrons + serrated blood cleaver
    for arm, side in ((left_arm, -1), (right_arm, 1)):
        add_sculpted_pauldron(arm, f"pauldron_{side}", side, m_armor, m_bronze, scale=0.95)
        add_cyl(arm, f"upper_{side}", 0.088, 0.076, 0.32, m_body, loc=(0, 0, -0.18))
        add_cyl(arm, f"bracer_{side}", 0.086, 0.098, 0.22, m_armor, loc=(0, -0.02, -0.39), bevel_w=0.004)
        add_box(arm, f"gauntlet_{side}", 0.12, 0.13, 0.11, m_bronze, loc=(0, -0.04, -0.49), bevel_w=0.01)

    # Serrated demon cleaver in right hand (+Z blade from grip at (0.03, -0.12, -0.44))
    add_cyl(right_arm, "hilt", 0.032, 0.038, 0.34, m_bronze, loc=(0.03, -0.14, -0.44))
    add_box(right_arm, "guard", 0.09, 0.24, 0.055, m_bronze, loc=(0.03, -0.14, -0.27), bevel_w=0.006)
    add_sculpted_blade(right_arm, "cleaver_blade", 0.72, 0.19, 0.048, m_armor, m_glow, loc=(0.03, -0.14, -0.24))
    for i in range(3):
        add_ico(right_arm, f"notch_{i}", 0.045, m_glow, subdiv=0, loc=(0.03, -0.24, -0.05 + i * 0.18))


def build_ashen_reaver_elite():
    """炼狱魔将 (精英): Crowned gothic warlord with volcanic furnace heart, tattered royal cape, spiked shield & rune greatsword."""
    m_body = make_pbr_mat("body", "shadow_robe", tint=(0.95, 0.72, 0.74))
    m_armor = make_pbr_mat("armor", "dark_iron", tint=(0.86, 0.84, 0.92))
    m_cloth = make_pbr_mat("cloth", "crimson_cloth", tint=(1.08, 0.82, 0.82))
    m_gold = make_pbr_mat("gold", "tarnished_gold", tint=(1.04, 0.94, 0.82))
    m_glow = make_mat("glow", (1.0, 0.46, 0.12), metallic=0.12, roughness=0.18, emission=(1.0, 0.34, 0.06), emission_strength=2.8)

    torso = make_empty("torso")
    left_leg = make_empty("leftLeg")
    right_leg = make_empty("rightLeg")
    left_arm = make_empty("leftArm")
    right_arm = make_empty("rightArm")

    add_armored_leg(left_leg, "ll", 1.04, m_body, m_armor, m_gold, heavy=True)
    add_armored_leg(right_leg, "rl", 1.04, m_body, m_armor, m_gold, heavy=True)

    # Heavy furnace-heart cuirass + back demon rune wheel
    add_loft(
        torso,
        "cuirass",
        [
            (-0.10, 0.22, 0.18, 0.0),
            (0.08, 0.26, 0.21, -0.01),
            (0.28, 0.34, 0.26, -0.03),
            (0.48, 0.40, 0.29, -0.04),
            (0.60, 0.35, 0.25, -0.02),
            (0.68, 0.22, 0.18, 0.0),
        ],
        m_armor,
        segs=18,
        bevel_w=0.005,
    )
    add_ico(torso, "furnace_heart", 0.115, m_glow, subdiv=1, loc=(0, -0.28, 0.40))
    add_torus(torso, "heart_collar", 0.135, 0.024, m_gold, segs=18, loc=(0, -0.26, 0.40), rot=(math.pi / 2, 0, 0))
    add_torus(torso, "demon_halo", 0.58, 0.026, m_glow, segs=28, loc=(0, 0.28, 0.64), rot=(math.pi / 2, 0, 0))
    for i in range(6):
        a = (i / 6) * math.tau
        add_cyl(
            torso,
            f"halo_spike_{i}",
            0.036,
            0.005,
            0.18,
            m_gold,
            segs=6,
            loc=(math.cos(a) * 0.68, 0.28, 0.64 + math.sin(a) * 0.68),
            rot=(0, -a + math.pi / 2, 0),
        )
    # Tasset plates + tattered crimson war-cloak
    for side in (-1, 0, 1):
        add_box(torso, f"tasset_{side}", 0.16, 0.055, 0.36, m_cloth if side == 0 else m_armor, loc=(side * 0.15, -0.21, -0.14), bevel_w=0.008)
    add_tattered_cape(torso, "elite_cape", 0.62, 0.82, 4, m_cloth, loc=(0, 0.25, 0.56), tilt=-0.16)

    # Crowned horned warlord helm
    add_loft(
        torso,
        "helm",
        [
            (0.68, 0.14, 0.15, -0.04),
            (0.82, 0.19, 0.20, -0.06),
            (0.96, 0.18, 0.19, -0.05),
            (1.08, 0.10, 0.11, -0.03),
        ],
        m_armor,
        segs=16,
    )
    add_cyl(torso, "crown_spire", 0.065, 0.008, 0.34, m_gold, segs=6, loc=(0, -0.06, 1.18))
    for side in (-1, 1):
        add_box(torso, f"eye_{side}", 0.072, 0.038, 0.03, m_glow, loc=(side * 0.072, -0.22, 0.87), bevel_w=0.004)
        add_curved_horn(torso, f"horn_{side}", side, 1.15, m_glow, loc=(0, -0.04, 0.78))

    # Dragon-maw pauldrons + spiked shield + molten executioner greatsword
    for arm, side in ((left_arm, -1), (right_arm, 1)):
        add_sculpted_pauldron(arm, f"pauldron_{side}", side, m_armor, m_gold, scale=1.18)
        add_cyl(arm, f"spike_{side}", 0.05, 0.006, 0.24, m_gold, segs=6, loc=(side * 0.16, 0, 0.16), rot=(0, side * 0.55, 0))
        add_cyl(arm, f"arm_{side}", 0.10, 0.088, 0.44, m_body, loc=(0, 0, -0.24))
        add_box(arm, f"gauntlet_{side}", 0.15, 0.16, 0.16, m_gold, loc=(0, -0.04, -0.45), bevel_w=0.012)

    # Hexagonal spiked executioner buckler on left forearm
    add_cyl(left_arm, "buckler", 0.30, 0.26, 0.07, m_armor, segs=6, loc=(-0.16, -0.08, -0.34), rot=(0, math.pi / 2, 0), bevel_w=0.008)
    add_torus(left_arm, "buckler_rim", 0.28, 0.025, m_gold, segs=18, loc=(-0.18, -0.08, -0.34), rot=(0, math.pi / 2, 0))
    add_cyl(left_arm, "buckler_spike", 0.07, 0.006, 0.24, m_glow, segs=6, loc=(-0.29, -0.08, -0.34), rot=(0, -math.pi / 2, 0))

    # Colossal molten rune greatsword in right hand
    add_cyl(right_arm, "hilt", 0.038, 0.044, 0.38, m_gold, loc=(0.04, -0.14, -0.44))
    add_box(right_arm, "crossguard", 0.12, 0.36, 0.07, m_gold, loc=(0.04, -0.14, -0.24), bevel_w=0.01)
    add_sculpted_blade(right_arm, "greatsword", 1.05, 0.22, 0.058, m_armor, m_glow, loc=(0.04, -0.14, -0.20))


def build_ashen_archer():
    """暗影邪教弓手: Deep hooded dark-gothic shadow cultist with bone quiver, tattered cloak & cursed demon-horn warbow."""
    m_robe = make_pbr_mat("robe", "shadow_robe", tint=(0.82, 0.80, 0.92))
    m_armor = make_pbr_mat("armor", "dark_iron", tint=(0.90, 0.92, 1.0))
    m_bone = make_pbr_mat("bone", "aged_bone", tint=(0.88, 0.82, 0.74))
    m_trim = make_pbr_mat("trim", "ancient_bronze", tint=(0.92, 0.82, 0.74))
    m_glow = make_mat("glow", (0.78, 0.28, 1.0), metallic=0.1, roughness=0.16, emission=(0.68, 0.20, 1.0), emission_strength=2.6)

    torso = make_empty("torso")
    left_leg = make_empty("leftLeg")
    right_leg = make_empty("rightLeg")
    left_arm = make_empty("leftArm")
    right_arm = make_empty("rightArm")

    add_armored_leg(left_leg, "ll", 0.98, m_robe, m_armor, m_trim)
    add_armored_leg(right_leg, "rl", 0.98, m_robe, m_armor, m_trim)

    # Dark gothic hooded cultist coat + waist buckle + tattered shadow cloak
    add_loft(
        torso,
        "tunic",
        [
            (-0.22, 0.25, 0.21, 0.0),
            (0.02, 0.19, 0.16, 0.0),
            (0.24, 0.24, 0.19, -0.01),
            (0.46, 0.29, 0.22, -0.02),
            (0.62, 0.23, 0.18, 0.0),
        ],
        m_robe,
        segs=16,
    )
    add_torus(torso, "waist_sash", 0.21, 0.030, m_trim, segs=18, loc=(0, 0, 0.04))
    add_tattered_cape(torso, "archer_cloak", 0.48, 0.78, 3, m_robe, loc=(0, 0.21, 0.56), tilt=-0.20)
    # Bone-ribbed quiver diagonally strapped on back
    add_cyl(torso, "quiver", 0.068, 0.088, 0.56, m_bone, loc=(0.11, 0.23, 0.38), rot=(0.15, -0.35, 0))
    for i in range(3):
        add_cyl(torso, f"q_arrow_{i}", 0.012, 0.008, 0.24, m_glow, segs=6, loc=(0.17 + i * 0.02, 0.25, 0.68), rot=(0.15, -0.35, 0))

    # Deep pointed gothic cultist hood + recessed shadow face & glowing violet-cursed eyes
    add_sphere(torso, "head", 0.145, m_armor, scale=(0.88, 0.92, 1.04), loc=(0, -0.03, 0.79))
    for side in (-1, 1):
        add_box(torso, f"eye_{side}", 0.052, 0.03, 0.022, m_glow, loc=(side * 0.054, -0.165, 0.80), bevel_w=0.003)
    add_loft(
        torso,
        "gothic_hood",
        [
            (0.60, 0.24, 0.24, 0.02),
            (0.76, 0.21, 0.24, 0.01),
            (0.92, 0.19, 0.22, 0.02),
            (1.04, 0.12, 0.16, 0.08),
            (1.14, 0.03, 0.05, 0.16),
        ],
        m_robe,
        segs=16,
        bevel_w=0.003,
    )
    add_torus(torso, "hood_collar", 0.23, 0.024, m_trim, segs=20, loc=(0, -0.01, 0.62))

    # Sleeved arms + demon-horn recurve bow (left) + glowing cursed arrow (right)
    for arm, side in ((left_arm, -1), (right_arm, 1)):
        add_sculpted_pauldron(arm, f"mantle_{side}", side, m_armor, m_trim, scale=0.76)
        add_cyl(arm, f"sleeve_{side}", 0.078, 0.092, 0.42, m_robe, loc=(0, 0, -0.22))
        add_cyl(arm, f"cuff_{side}", 0.074, 0.080, 0.13, m_armor, loc=(0, -0.02, -0.42))

    add_torus(left_arm, "bow_arc", 0.46, 0.028, m_bone, segs=20, loc=(-0.03, -0.22, -0.36), rot=(math.pi / 2, -math.pi / 2, 0), arc=math.pi)
    add_cyl(left_arm, "bow_string", 0.009, 0.009, 0.88, m_glow, segs=6, loc=(-0.03, -0.22, -0.36))
    add_cyl(right_arm, "arrow_shaft", 0.016, 0.016, 0.68, m_glow, segs=6, loc=(0.02, -0.30, -0.36), rot=(math.pi / 2, 0, 0))
    add_cyl(right_arm, "arrow_tip", 0.044, 0.004, 0.15, m_glow, segs=4, loc=(0.02, -0.68, -0.36), rot=(-math.pi / 2, 0, 0))


def build_ashen_stalker():
    """地狱影魔刺客: Horned dark-bone mask shadow fiend with spine spikes, tattered crimson scarf & serrated hellfire daggers."""
    m_cloth = make_pbr_mat("cloth", "shadow_robe", tint=(0.76, 0.72, 0.84))
    m_crimson = make_pbr_mat("crimson", "crimson_cloth", tint=(0.95, 0.78, 0.80))
    m_mask = make_pbr_mat("mask", "aged_bone", tint=(0.96, 0.90, 0.84))
    m_iron = make_pbr_mat("iron", "dark_iron", tint=(0.90, 0.90, 0.96))
    m_glow = make_mat("glow", (1.0, 0.22, 0.24), metallic=0.15, roughness=0.16, emission=(1.0, 0.14, 0.20), emission_strength=2.7)

    torso = make_empty("torso")
    left_leg = make_empty("leftLeg")
    right_leg = make_empty("rightLeg")
    left_arm = make_empty("leftArm")
    right_arm = make_empty("rightArm")

    add_armored_leg(left_leg, "ll", 0.96, m_cloth, m_cloth, m_crimson)
    add_armored_leg(right_leg, "rl", 0.96, m_cloth, m_cloth, m_crimson)

    # Agile lean assassin vest + crimson chest straps + flowing wind-blown scarf collar
    add_loft(
        torso,
        "vest",
        [
            (-0.08, 0.17, 0.14, 0.0),
            (0.14, 0.21, 0.17, -0.02),
            (0.40, 0.28, 0.20, -0.04),
            (0.56, 0.24, 0.18, -0.02),
        ],
        m_cloth,
        segs=14,
    )
    add_torus(torso, "scarf_collar", 0.21, 0.052, m_crimson, segs=18, loc=(0, -0.01, 0.58))
    add_box(torso, "scarf_tail_1", 0.15, 0.03, 0.42, m_crimson, loc=(0.06, 0.22, 0.42), rot=(-0.45, 0.12, 0), bevel_w=0.005)
    add_box(torso, "scarf_tail_2", 0.12, 0.03, 0.36, m_crimson, loc=(-0.08, 0.24, 0.36), rot=(-0.55, -0.15, 0), bevel_w=0.005)
    for sp_i, sp_z in enumerate((0.12, 0.28, 0.44)):
        add_cyl(torso, f"spine_spike_{sp_i}", 0.030, 0.004, 0.16, m_iron, segs=5, loc=(0, 0.22, sp_z), rot=(-1.1, 0, 0))

    # Hood + sculpted white-and-crimson horned Oni mask
    add_sphere(torso, "hood", 0.18, m_cloth, scale=(0.95, 1.05, 1.12), loc=(0, -0.01, 0.78))
    add_sphere(torso, "oni_mask", 0.145, m_mask, scale=(0.92, 0.65, 1.08), loc=(0, -0.12, 0.77))
    for side in (-1, 1):
        add_box(torso, f"eye_{side}", 0.056, 0.03, 0.024, m_glow, loc=(side * 0.054, -0.20, 0.80), rot=(0, side * 0.22, 0), bevel_w=0.003)
        add_cyl(torso, f"oni_horn_{side}", 0.028, 0.005, 0.16, m_crimson, segs=6, loc=(side * 0.08, -0.14, 0.94), rot=(-0.25, side * 0.3, 0))

    # Bladed forearms + twin curved crimson shadow daggers
    for arm, side in ((left_arm, -1), (right_arm, 1)):
        add_sculpted_pauldron(arm, f"sh_{side}", side, m_cloth, m_crimson, scale=0.76)
        add_cyl(arm, f"arm_{side}", 0.072, 0.068, 0.42, m_cloth, loc=(0, 0, -0.21))
        add_box(arm, f"bracer_{side}", 0.10, 0.11, 0.18, m_crimson, loc=(0, -0.02, -0.39), bevel_w=0.008)
        add_sculpted_blade(
            arm,
            f"dagger_{side}",
            0.54,
            0.095,
            0.028,
            m_cloth,
            m_glow,
            loc=(side * 0.02, -0.12, -0.44),
            rot=(-1.22, 0, 0),
            curved=True,
        )


def build_ashen_sentinel():
    """黑曜圣殿重甲卫: Gothic Dread Knight with fluted greathelm, embossed skull tower shield & heavy halberd."""
    m_body = make_pbr_mat("body", "shadow_robe", tint=(0.86, 0.88, 0.96))
    m_armor = make_pbr_mat("armor", "dark_iron", tint=(0.94, 0.96, 1.05))
    m_bronze = make_pbr_mat("bronze", "tarnished_gold", tint=(0.96, 0.88, 0.76))
    m_glow = make_mat("glow", (1.0, 0.72, 0.24), metallic=0.2, roughness=0.18, emission=(0.95, 0.58, 0.10), emission_strength=2.4)

    torso = make_empty("torso")
    left_leg = make_empty("leftLeg")
    right_leg = make_empty("rightLeg")
    left_arm = make_empty("leftArm")
    right_arm = make_empty("rightArm")

    add_armored_leg(left_leg, "ll", 1.05, m_body, m_armor, m_bronze, heavy=True)
    add_armored_leg(right_leg, "rl", 1.05, m_body, m_armor, m_bronze, heavy=True)

    # Broad imperial lamellar breastplate + dragon-face chest medallion
    add_loft(
        torso,
        "cuirass",
        [
            (-0.12, 0.25, 0.20, 0.0),
            (0.10, 0.28, 0.23, -0.01),
            (0.32, 0.35, 0.27, -0.02),
            (0.52, 0.40, 0.29, -0.02),
            (0.64, 0.28, 0.22, 0.0),
        ],
        m_armor,
        segs=16,
        bevel_w=0.005,
    )
    add_torus(torso, "mirror_rim", 0.14, 0.026, m_bronze, segs=20, loc=(0, -0.27, 0.38), rot=(math.pi / 2, 0, 0))
    add_ico(torso, "mirror_core", 0.10, m_glow, subdiv=1, loc=(0, -0.29, 0.38))

    # Imperial crested guardian helmet
    add_loft(
        torso,
        "helm",
        [
            (0.66, 0.15, 0.16, -0.02),
            (0.80, 0.18, 0.19, -0.03),
            (0.96, 0.16, 0.17, -0.02),
            (1.06, 0.06, 0.07, -0.01),
        ],
        m_armor,
        segs=16,
    )
    add_box(torso, "helm_crest", 0.045, 0.26, 0.24, m_bronze, loc=(0, -0.02, 1.12), bevel_w=0.008)
    for side in (-1, 1):
        add_box(torso, f"eye_{side}", 0.062, 0.032, 0.024, m_glow, loc=(side * 0.066, -0.19, 0.84), bevel_w=0.003)

    # Massive pauldrons + Monumental Carved Dragon Tower Shield (left) + Heavy Bronze Halberd (right)
    for arm, side in ((left_arm, -1), (right_arm, 1)):
        add_sculpted_pauldron(arm, f"pauldron_{side}", side, m_armor, m_bronze, scale=1.12)
        add_cyl(arm, f"arm_{side}", 0.10, 0.092, 0.44, m_body, loc=(0, 0, -0.22))

    # Monumental sculpted tower shield held in front (-Y) of left arm
    add_box(left_arm, "shield_body", 0.62, 0.11, 1.12, m_armor, loc=(-0.05, -0.34, -0.26), bevel_w=0.022)
    add_box(left_arm, "shield_top_trim", 0.68, 0.14, 0.10, m_bronze, loc=(-0.05, -0.34, 0.28), bevel_w=0.015)
    add_box(left_arm, "shield_bot_trim", 0.56, 0.14, 0.10, m_bronze, loc=(-0.05, -0.34, -0.80), bevel_w=0.015)
    add_torus(left_arm, "shield_boss_ring", 0.18, 0.032, m_bronze, segs=18, loc=(-0.05, -0.40, -0.22), rot=(math.pi / 2, 0, 0))
    add_ico(left_arm, "shield_gem", 0.13, m_glow, subdiv=1, loc=(-0.05, -0.43, -0.22))

    # Heavy bronze temple halberd on right arm
    add_cyl(right_arm, "shaft", 0.032, 0.036, 1.56, m_bronze, loc=(0.04, -0.14, 0.10))
    add_sculpted_blade(right_arm, "spear_tip", 0.42, 0.12, 0.04, m_glow, None, loc=(0.04, -0.14, 0.86))
    add_torus(right_arm, "crescent_axe", 0.22, 0.042, m_armor, segs=14, loc=(0.04, -0.28, 0.68), rot=(0, math.pi / 2, 0), arc=math.pi)


# =============================================================================
# 3 UNIQUE MONUMENTAL BOSSES
# =============================================================================

def build_ashen_warden():
    """灰烬典狱长: Towering 3.4m Skeleton King / Butcher Gothic Sovereign with spiked crown, furnace ribcage, shredded royal cape & notched greatsword."""
    m_body = make_pbr_mat("body", "shadow_robe", tint=(0.86, 0.82, 0.88))
    m_armor = make_pbr_mat("armor", "dark_iron", tint=(0.92, 0.94, 1.02))
    m_bronze = make_pbr_mat("bronze", "tarnished_gold", tint=(1.02, 0.90, 0.78))
    m_cloth = make_pbr_mat("cloth", "crimson_cloth", tint=(1.04, 0.80, 0.80))
    m_bone = make_pbr_mat("bone", "aged_bone", tint=(0.96, 0.90, 0.82))
    m_fire = make_mat("fire", (1.0, 0.42, 0.10), metallic=0.1, roughness=0.18, emission=(1.0, 0.28, 0.05), emission_strength=2.8)

    torso = make_empty("torso")
    left_leg = make_empty("leftLeg")
    right_leg = make_empty("rightLeg")
    left_arm = make_empty("leftArm")
    right_arm = make_empty("rightArm")

    add_armored_leg(left_leg, "ll", 1.72, m_body, m_armor, m_bronze, heavy=True)
    add_armored_leg(right_leg, "rl", 1.72, m_body, m_armor, m_bronze, heavy=True)

    # Colossal layered furnace cuirass + demon wheel halo
    add_loft(
        torso,
        "cuirass",
        [
            (-0.22, 0.42, 0.34, 0.0),
            (0.05, 0.48, 0.38, -0.02),
            (0.40, 0.58, 0.44, -0.05),
            (0.76, 0.68, 0.49, -0.06),
            (0.98, 0.58, 0.42, -0.04),
            (1.12, 0.34, 0.28, 0.0),
        ],
        m_armor,
        segs=20,
        bevel_w=0.01,
    )
    add_ico(torso, "furnace_core", 0.24, m_fire, subdiv=2, loc=(0, -0.49, 0.64))
    for z in (0.46, 0.64, 0.82):
        add_box(torso, f"cage_bar_{z:.2f}", 0.72, 0.10, 0.08, m_bronze, loc=(0, -0.47, z), bevel_w=0.014)
    for side in (-1, 0, 1):
        add_box(torso, f"tasset_{side}", 0.28, 0.10, 0.56, m_cloth if side == 0 else m_armor, loc=(side * 0.28, -0.38, -0.22), bevel_w=0.016)
    add_tattered_cape(torso, "warden_royal_cape", 1.18, 1.58, 5, m_cloth, loc=(0, 0.44, 0.96), tilt=-0.16)

    # Ancient Demon Overlord Back Halo Wheel
    add_torus(torso, "wheel_outer", 1.22, 0.06, m_armor, segs=32, loc=(0, 0.54, 1.12), rot=(math.pi / 2, 0, 0))
    add_torus(torso, "wheel_inner", 0.94, 0.032, m_fire, segs=28, loc=(0, 0.54, 1.12), rot=(math.pi / 2, 0, 0))
    for i in range(8):
        a = (i / 8) * math.tau
        add_cyl(
            torso,
            f"wheel_spoke_{i}",
            0.075,
            0.008,
            0.44,
            m_bronze,
            segs=6,
            loc=(math.cos(a) * 1.38, 0.54, 1.12 + math.sin(a) * 1.38),
            rot=(0, -a + math.pi / 2, 0),
        )

    # Towering Horned Skull-Crown Sovereign Head
    add_loft(
        torso,
        "skull_head",
        [
            (1.12, 0.22, 0.24, -0.08),
            (1.30, 0.30, 0.32, -0.10),
            (1.50, 0.28, 0.30, -0.09),
            (1.66, 0.16, 0.18, -0.06),
        ],
        m_bone,
        segs=16,
    )
    add_box(torso, "iron_jaw", 0.36, 0.24, 0.14, m_armor, loc=(0, -0.22, 1.18), bevel_w=0.018)
    add_torus(torso, "crown_ring", 0.33, 0.055, m_bronze, segs=20, loc=(0, -0.08, 1.50))
    add_cyl(torso, "crown_center_spire", 0.095, 0.012, 0.52, m_bronze, segs=6, loc=(0, -0.12, 1.78))
    add_torus(torso, "fiery_halo", 0.58, 0.042, m_fire, segs=26, loc=(0, 0.02, 1.84))
    for side in (-1, 1):
        add_box(torso, f"eye_{side}", 0.11, 0.06, 0.052, m_fire, loc=(side * 0.12, -0.37, 1.36), bevel_w=0.006)
        add_curved_horn(torso, f"warlord_horn_{side}", side, 2.15, m_fire, loc=(0, -0.08, 1.24))

    # Colossal arms + flared dragon pauldrons + Ancient Demon Halberd-Greatsword
    for arm, side in ((left_arm, -1), (right_arm, 1)):
        add_sculpted_pauldron(arm, f"pauldron_{side}", side, m_armor, m_bronze, scale=1.95)
        add_cyl(arm, f"spike_{side}", 0.09, 0.01, 0.42, m_bronze, segs=6, loc=(side * 0.30, 0, 0.34), rot=(0, side * 0.52, 0))
        add_cyl(arm, f"upper_{side}", 0.20, 0.17, 0.76, m_body, loc=(0, 0, -0.38))
        add_box(arm, f"gauntlet_{side}", 0.30, 0.32, 0.32, m_armor, loc=(0, -0.05, -0.76), bevel_w=0.024)

    # Colossal Halberd-Greatsword in right hand (grip shifted forward clear of pauldron)
    add_cyl(right_arm, "w_shaft", 0.064, 0.076, 2.15, m_armor, loc=(0.08, -0.36, -0.30))
    add_ico(right_arm, "w_pommel", 0.14, m_bronze, subdiv=1, loc=(0.08, -0.36, -1.40))
    add_box(right_arm, "w_guard", 0.78, 0.18, 0.15, m_bronze, loc=(0.08, -0.36, 0.24), bevel_w=0.02)
    add_ico(right_arm, "w_gem", 0.20, m_fire, subdiv=1, loc=(0.08, -0.48, 0.26))
    add_sculpted_blade(right_arm, "w_blade", 1.65, 0.48, 0.11, m_armor, m_fire, loc=(0.08, -0.36, 0.30))
    add_torus(right_arm, "w_hook", 0.38, 0.06, m_bronze, segs=16, loc=(0.38, -0.36, 0.65), rot=(math.pi / 2, 0, -0.6), arc=math.pi * 0.85)


def build_molten_colossus():
    """熔炉巨像: Volcanic fractured obsidian Demon Lord with incandescent magma veins, chimney vents & chained magma fists."""
    m_rock = make_pbr_mat("rock", "volcanic_obsidian", tint=(1.05, 0.92, 0.86))
    m_shell = make_pbr_mat("shell", "dark_iron", tint=(0.82, 0.72, 0.72))
    m_bronze = make_pbr_mat("bronze", "ancient_bronze", tint=(1.05, 0.88, 0.74))
    m_lava = make_mat("lava", (1.0, 0.54, 0.10), metallic=0.08, roughness=0.16, emission=(1.0, 0.34, 0.04), emission_strength=3.0)

    torso = make_empty("torso")
    left_leg = make_empty("leftLeg")
    right_leg = make_empty("rightLeg")
    left_arm = make_empty("leftArm")
    right_arm = make_empty("rightArm")
    orbit = make_empty("orbit")

    # Massive craggy magma-veined stone legs
    for leg, prefix in ((left_leg, "ll"), (right_leg, "rl")):
        add_cyl(leg, f"{prefix}_lava_core", 0.21, 0.22, 0.92, m_lava, segs=10, loc=(0, 0, -0.48))
        add_ico(leg, f"{prefix}_thigh", 0.40, m_rock, subdiv=1, scale=(0.95, 1.05, 0.92), loc=(0, 0, -0.20))
        add_ico(leg, f"{prefix}_shin", 0.42, m_shell, subdiv=1, scale=(1.02, 0.96, 0.82), loc=(0, 0, -0.66))
        add_ico(leg, f"{prefix}_foot", 0.44, m_rock, subdiv=1, scale=(1.05, 1.32, 0.50), loc=(0, -0.14, -0.90))
        add_torus(leg, f"{prefix}_shackle", 0.37, 0.045, m_bronze, segs=16, loc=(0, 0, -0.76))

    # Sculpted volcanic basalt ribcage exposing incandescent forge interior
    add_loft(
        torso,
        "volcanic_torso",
        [
            (-0.30, 0.56, 0.44, 0.0),
            (0.05, 0.68, 0.54, -0.04),
            (0.45, 0.78, 0.60, -0.06),
            (0.85, 1.02, 0.66, -0.08),
            (1.18, 0.66, 0.54, 0.0),
        ],
        m_rock,
        segs=14,
        smooth=False,
    )
    for z in (0.14, 0.34, 0.54):
        add_torus(torso, f"magma_vein_{z:.2f}", 0.66 + z * 0.25, 0.048, m_lava, segs=16, loc=(0, -0.05, z))
    # Craggy volcanic brow head & twin back chimney stacks
    add_ico(torso, "head_boulder", 0.48, m_shell, subdiv=1, scale=(0.98, 0.92, 0.96), loc=(0, -0.30, 1.30))
    for side in (-1, 1):
        add_box(torso, f"eye_{side}", 0.16, 0.09, 0.07, m_lava, loc=(side * 0.16, -0.68, 1.40), bevel_w=0.01)
        add_cyl(torso, f"chimney_{side}", 0.24, 0.19, 0.68, m_shell, segs=8, loc=(side * 0.54, 0.28, 1.44), rot=(0.12, side * 0.30, 0))
        add_ico(torso, f"chimney_glow_{side}", 0.16, m_lava, subdiv=1, loc=(side * 0.66, 0.28, 1.84))

    # Rotating Furnace Core mounted at orbit pivot
    add_torus(orbit, "core_ring_1", 0.39, 0.048, m_bronze, segs=22, rot=(math.pi / 2, 0, 0))
    add_torus(orbit, "core_ring_2", 0.30, 0.036, m_lava, segs=20, rot=(math.pi / 2, 0, 0))
    add_ico(orbit, "core_crystal", 0.24, m_lava, subdiv=1)

    # Massive boulder arms & magma-crusted crushing gauntlets
    for arm, side in ((left_arm, -1), (right_arm, 1)):
        add_cyl(arm, f"lava_core_{side}", 0.26, 0.28, 1.34, m_lava, segs=10, loc=(0, 0, -0.58))
        add_ico(arm, f"shoulder_{side}", 0.64, m_rock, subdiv=1, scale=(1.05, 0.98, 0.86), loc=(0, 0.04, 0.04))
        for i in range(3):
            add_cyl(
                arm,
                f"basalt_spike_{side}_{i}",
                0.15,
                0.018,
                0.76 - i * 0.12,
                m_shell if i != 1 else m_rock,
                segs=6,
                loc=(side * (0.14 + 0.20 * i), 0.12 - i * 0.08, 0.54 - i * 0.10),
                rot=(0, side * (0.35 + 0.30 * i), 0),
            )
        add_ico(arm, f"gauntlet_{side}", 0.56, m_rock, subdiv=1, scale=(0.98, 1.08, 1.04), loc=(0, -0.07, -1.04))
        add_torus(arm, f"shackle_top_{side}", 0.46, 0.052, m_bronze, segs=18, loc=(0, -0.06, -0.74))
        add_torus(arm, f"shackle_bot_{side}", 0.48, 0.052, m_lava, segs=18, loc=(0, -0.06, -1.24))
        add_ico(arm, f"fist_{side}", 0.56, m_shell, subdiv=1, scale=(1.0, 1.08, 0.66), loc=(0, -0.10, -1.42))


def build_astral_hierophant():
    """星蚀大主教: Dark Archangel / Malthael Archetype with 6 sweeping ethereal bone-blade wings, gilded tiara, void vestments & eclipse scythe."""
    m_silk = make_pbr_mat("silk", "void_vestment", tint=(1.0, 0.94, 1.08))
    m_night = make_pbr_mat("night", "dark_iron", tint=(0.80, 0.78, 0.98))
    m_gold = make_pbr_mat("gold", "tarnished_gold", tint=(1.06, 0.98, 0.86))
    m_bone = make_pbr_mat("bone", "aged_bone", tint=(0.94, 0.92, 1.02))
    m_star = make_mat("star", (0.72, 0.86, 1.0), metallic=0.1, roughness=0.14, emission=(0.56, 0.38, 1.0), emission_strength=2.9)

    torso = make_empty("torso")
    left_leg = make_empty("leftLeg")
    right_leg = make_empty("rightLeg")
    left_arm = make_empty("leftArm")
    right_arm = make_empty("rightArm")
    orbit = make_empty("orbit")

    # Flowing levitating astral robe (extends down to -1.10 below waist)
    add_loft(
        torso,
        "astral_robe",
        [
            (-1.12, 0.78, 0.58, 0.14),
            (-0.82, 0.68, 0.52, 0.08),
            (-0.18, 0.36, 0.31, 0.0),
            (0.14, 0.35, 0.30, -0.02),
            (0.58, 0.45, 0.37, -0.02),
            (0.82, 0.62, 0.39, -0.04),
            (1.06, 0.38, 0.28, 0.0),
        ],
        m_silk,
        segs=24,
    )
    for z, r in ((-1.08, 0.79), (0.08, 0.36), (0.78, 0.62)):
        add_torus(torso, f"gold_hem_{z:.2f}", r, 0.028, m_gold, segs=28, loc=(0, 0.08 if z < 0 else -0.02, z))
    add_ico(torso, "chest_star", 0.16, m_star, subdiv=1, scale=(0.8, 0.55, 1.35), loc=(0, -0.42, 0.48))

    # Masked celestial visage + split pagoda crown & winged collar
    add_sphere(torso, "face_mask", 0.27, m_night, scale=(0.88, 0.86, 1.20), loc=(0, -0.08, 1.14))
    add_ico(torso, "third_eye", 0.09, m_star, subdiv=1, scale=(0.65, 0.65, 1.8), loc=(0, -0.32, 1.15))
    add_ico(torso, "crown_star", 0.14, m_star, subdiv=1, scale=(0.75, 0.75, 1.6), loc=(0, -0.10, 1.62))
    for side in (-1, 1):
        add_cyl(torso, f"mitre_tine_{side}", 0.14, 0.02, 0.64, m_gold, segs=6, loc=(side * 0.21, -0.09, 1.48), rot=(0, side * 0.28, 0))
        add_cyl(torso, f"collar_wing_{side}", 0.12, 0.02, 0.62, m_gold, segs=6, loc=(side * 0.56, 0.08, 0.88), rot=(0, side * 1.0, 0))
        add_angel_wing(torso, f"angel_wing_{side}", side, m_bone, m_star, loc=(0, 0.32, 0.74), scale=1.08)

    # Rotating Multi-Ring Celestial Armillary Halo mounted on orbit pivot
    add_torus(orbit, "armillary_outer", 1.20, 0.042, m_gold, segs=36, rot=(math.pi / 2, 0, 0))
    add_torus(orbit, "armillary_inner", 0.96, 0.032, m_star, segs=32, rot=(math.pi / 2, 0, 0))
    for i in range(12):
        a = (i / 12) * math.tau
        add_cyl(
            orbit,
            f"star_ray_{i}",
            0.068,
            0.008,
            0.38 if i % 3 == 0 else 0.20,
            m_gold if i % 3 == 0 else m_star,
            segs=4,
            loc=(math.cos(a) * 1.24, 0, math.sin(a) * 1.24),
            rot=(0, -a + math.pi / 2, 0),
        )

    # Flowing wide wizard sleeves + Celestial Star Scepter (right) + Star Orb (left)
    for arm, side in ((left_arm, -1), (right_arm, 1)):
        add_loft(
            arm,
            f"sleeve_{side}",
            [
                (-0.84, 0.28, 0.27, 0.0),
                (-0.48, 0.15, 0.18, 0.0),
                (-0.18, 0.18, 0.19, 0.0),
                (0.02, 0.24, 0.25, 0.0),
            ],
            m_silk,
            segs=16,
        )
        add_torus(arm, f"sleeve_trim_{side}", 0.27, 0.025, m_gold, segs=20, loc=(0, 0, -0.82))

    add_ico(left_arm, "left_star_orb", 0.18, m_star, subdiv=1, loc=(0, -0.18, -0.98))
    add_cyl(right_arm, "scepter_rod", 0.044, 0.048, 2.48, m_gold, segs=10, loc=(0, -0.18, -0.70))
    add_torus(right_arm, "scepter_ring", 0.34, 0.034, m_gold, segs=24, loc=(0, -0.18, 0.66), rot=(math.pi / 2, 0, 0))
    add_ico(right_arm, "scepter_core", 0.22, m_star, subdiv=1, loc=(0, -0.18, 0.68))


def build_treasure_goblin():
    """远古宝藏哥布林 (Diablo Immortal Treasure Goblin): Hunched mischievous demon with giant overflowing golden treasure sack."""
    m_skin = make_pbr_mat("goblin_skin", "dark_jade_bamboo", tint=(0.86, 0.92, 0.68))
    m_cloth = make_pbr_mat("goblin_cloth", "crimson_cloth", tint=(0.92, 0.64, 0.34))
    m_sack = make_pbr_mat("treasure_sack", "aged_bone", tint=(0.76, 0.56, 0.32))
    m_gold = make_pbr_mat("goblin_gold", "tarnished_gold", tint=(1.18, 1.04, 0.72))
    m_eye = make_mat("goblin_eye", (0.45, 1.0, 0.35), metallic=0.1, roughness=0.15, emission=(0.35, 1.0, 0.25), emission_strength=2.8)
    m_gem = make_mat("goblin_gem", (1.0, 0.78, 0.18), metallic=0.2, roughness=0.12, emission=(1.0, 0.65, 0.10), emission_strength=2.6)

    torso = make_empty("torso")
    left_leg = make_empty("leftLeg")
    right_leg = make_empty("rightLeg")
    left_arm = make_empty("leftArm")
    right_arm = make_empty("rightArm")

    add_armored_leg(left_leg, "ll", 0.74, m_skin, m_cloth, m_gold)
    add_armored_leg(right_leg, "rl", 0.74, m_skin, m_cloth, m_gold)

    # Hunched goblin body
    add_loft(
        torso,
        "goblin_body",
        [
            (-0.04, 0.17, 0.15, 0.0),
            (0.16, 0.22, 0.20, -0.05),
            (0.38, 0.21, 0.19, -0.10),
            (0.50, 0.14, 0.14, -0.14),
        ],
        m_cloth,
        segs=14,
    )
    add_torus(torso, "coin_belt", 0.22, 0.032, m_gold, segs=18, loc=(0, -0.04, 0.06))
    # Pointed goblin head & long ears
    add_sphere(torso, "goblin_head", 0.155, m_skin, scale=(0.98, 1.12, 0.94), loc=(0, -0.18, 0.58))
    add_cyl(torso, "goblin_nose", 0.042, 0.008, 0.14, m_skin, segs=6, loc=(0, -0.34, 0.56), rot=(1.38, 0, 0))
    for side in (-1, 1):
        add_box(torso, f"eye_{side}", 0.048, 0.03, 0.028, m_eye, loc=(side * 0.058, -0.31, 0.61), bevel_w=0.003)
        add_cyl(torso, f"ear_{side}", 0.045, 0.006, 0.24, m_skin, segs=6, loc=(side * 0.20, -0.16, 0.62), rot=(0.15, side * 1.18, 0))
    # GIANT overflowing golden treasure sack strapped to back!
    add_sphere(torso, "treasure_sack", 0.44, m_sack, segs=16, rings=12, scale=(0.94, 0.98, 1.12), loc=(0, 0.30, 0.50))
    add_torus(torso, "sack_tie", 0.22, 0.035, m_gold, segs=18, loc=(0, 0.28, 0.92))
    for i in range(7):
        a = (i / 7) * math.tau
        r_c = 0.08 + (i % 2) * 0.07
        add_ico(torso, f"loot_coin_{i}", 0.075, m_gem if i % 2 == 0 else m_gold, subdiv=1, loc=(math.cos(a) * r_c, 0.28 + math.sin(a) * r_c, 1.00 + (i % 3) * 0.03))

    for arm, side in ((left_arm, -1), (right_arm, 1)):
        add_cyl(arm, f"arm_{side}", 0.062, 0.052, 0.34, m_skin, loc=(0, -0.06, -0.16))
        add_ico(arm, f"hand_{side}", 0.068, m_gold if side == 1 else m_skin, subdiv=1, loc=(0, -0.12, -0.34))


CREATURES = {
    "ashenReaver": (build_ashen_reaver, ENEMIES_DIR, (0.0, 0.0, 0.45), 2.8),
    "ashenReaverElite": (build_ashen_reaver_elite, ENEMIES_DIR, (0.0, 0.0, 0.55), 3.2),
    "ashenArcher": (build_ashen_archer, ENEMIES_DIR, (0.0, 0.0, 0.45), 2.8),
    "ashenStalker": (build_ashen_stalker, ENEMIES_DIR, (0.0, 0.0, 0.42), 2.6),
    "ashenSentinel": (build_ashen_sentinel, ENEMIES_DIR, (0.0, 0.0, 0.48), 3.1),
    "treasureGoblin": (build_treasure_goblin, ENEMIES_DIR, (0.0, 0.0, 0.48), 2.6),
    "ashenWarden": (build_ashen_warden, BOSSES_DIR, (0.0, 0.0, 0.85), 5.6),
    "moltenColossus": (build_molten_colossus, BOSSES_DIR, (0.0, 0.0, 0.70), 5.4),
    "astralHierophant": (build_astral_hierophant, BOSSES_DIR, (0.0, 0.0, 0.45), 5.8),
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


def render_preview(name, focus, dist):
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    # Assemble parts at display offsets ONLY for studio preview shot (after GLB export!)
    offsets = {
        "ashenWarden": {"torso": (0, 0, 1.18), "leftLeg": (-0.36, 0, 1.08), "rightLeg": (0.36, 0, 1.08), "leftArm": (-0.78, -0.04, 2.10), "rightArm": (0.78, -0.04, 2.10)},
        "moltenColossus": {"torso": (0, 0, 1.11), "leftLeg": (-0.42, 0, 1.04), "rightLeg": (0.42, 0, 1.04), "leftArm": (-1.05, -0.03, 2.10), "rightArm": (1.05, -0.03, 2.10), "orbit": (0, -0.64, 1.88)},
        "astralHierophant": {"torso": (0, 0, 1.19), "leftArm": (-0.57, 0, 1.90), "rightArm": (0.57, 0, 1.90), "orbit": (0, 0.49, 2.17)},
    }.get(name, {"torso": (0, 0, 0.72), "leftLeg": (-0.16, 0, 0.62), "rightLeg": (0.16, 0, 0.62), "leftArm": (-0.38, -0.02, 1.24), "rightArm": (0.38, -0.02, 1.24)})
    for part_name, pos in offsets.items():
        obj = bpy.data.objects.get(part_name)
        if obj is not None:
            obj.location = pos

    addon_utils.enable("cycles")
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 384
    scene.render.resolution_y = 384
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "AgX"

    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.04, 0.05, 0.08, 1.0)
    bg.inputs[1].default_value = 0.6
    scene.world = world

    cam_data = bpy.data.cameras.new("Cam")
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    target = Vector((focus[0], focus[1], focus[2] + (0.65 if name in ("ashenWarden", "moltenColossus", "astralHierophant") else 0.45)))
    cam.location = target + Vector((dist * 0.32, -dist, dist * 0.25))
    direction = target - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    for lname, loc, energy, col in [
        ("Key", (2.5, -4.2, 4.5), 320, (1.0, 0.94, 0.86)),
        ("Rim", (-3.0, 3.0, 3.6), 220, (0.62, 0.80, 1.0)),
        ("Fill", (-2.6, -2.5, 1.8), 110, (0.85, 0.72, 0.65)),
    ]:
        ld = bpy.data.lights.new(lname, type="AREA")
        ld.energy = energy
        ld.color = col
        ld.size = 2.2
        lo = bpy.data.objects.new(lname, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (target - lo.location).to_track_quat("-Z", "Y").to_euler()

    out_png = os.path.join(PREVIEW_DIR, f"creature_{name}.png")
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
    print(f"PREVIEW_CREATURE: {out_png}")


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    do_preview = "--preview" in argv
    selected = [a for a in argv if a != "--preview"] or list(CREATURES.keys())

    for cid in selected:
        if cid not in CREATURES:
            print(f"UNKNOWN CREATURE: {cid}")
            continue
        builder, out_dir, focus, dist = CREATURES[cid]
        clear_scene()
        builder()
        out_glb = os.path.join(out_dir, f"{cid}.glb")
        export_glb(out_glb)
        sz = os.path.getsize(out_glb)
        print(f"GENERATED_CREATURE: {cid} | glb={sz}B")
        if do_preview:
            render_preview(cid, focus, dist)


if __name__ == "__main__":
    main()
