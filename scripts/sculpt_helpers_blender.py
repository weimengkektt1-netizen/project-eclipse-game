"""
High-Poly Blender 5.3.1 Organic Sculpting & Gothic Anatomy Toolkit for Project Eclipse V3.

Uses real Catmull-Clark Subdivision Surface (SUBSURF), Solidify, and organic procedural
vertex displacement / curved spline lofts so every creature, boss, weapon, and cloak
reads as a true sculpted dark-fantasy studio asset rather than stacked primitives.
"""

import bmesh
import bpy
import math
from mathutils import Euler, Matrix, Vector
from pbr_materials_blender import apply_box_uv


def _finalize_sculpted_mesh(
    bm,
    name,
    mat,
    parent=None,
    loc=(0, 0, 0),
    rot=(0, 0, 0),
    subsurf_levels=0,
    solidify_thick=0.0,
    displace_amp=0.0,
    displace_freq=4.5,
    uv_scale=1.6,
    smooth=True,
):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, uv_scale=uv_scale)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = Euler(rot, "XYZ")
    if mat is not None:
        obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent

    # Apply real Blender modifiers cleanly into high-poly mesh geometry
    if subsurf_levels > 0:
        mod = obj.modifiers.new("Subsurf", "SUBSURF")
        mod.levels = subsurf_levels
        mod.render_levels = subsurf_levels
    if solidify_thick > 0.0:
        mod = obj.modifiers.new("Solidify", "SOLIDIFY")
        mod.thickness = solidify_thick
        mod.offset = 0.0
    if displace_amp > 0.0 or subsurf_levels > 0 or solidify_thick > 0.0:
        deps = bpy.context.evaluated_depsgraph_get()
        eval_obj = obj.evaluated_get(deps)
        new_mesh = bpy.data.meshes.new_from_object(eval_obj)
        if displace_amp > 0.0:
            # Deterministic organic 3D trigonometric rock/forged-iron micro-sculpt displacement
            for v in new_mesh.vertices:
                p = v.co
                n = v.normal
                d = (
                    math.sin(p.x * displace_freq + p.z * displace_freq * 0.7)
                    * math.cos(p.y * displace_freq * 1.15 - p.z * displace_freq * 0.6)
                    + 0.45 * math.sin(p.x * displace_freq * 2.3 - p.y * displace_freq * 1.9 + p.z * displace_freq * 1.7)
                )
                v.co = p + n * (d * displace_amp)
            new_mesh.update()
        # Re-project clean box UVs onto the high-poly subdivided result
        bm2 = bmesh.new()
        bm2.from_mesh(new_mesh)
        apply_box_uv(bm2, uv_scale=uv_scale)
        bm2.to_mesh(new_mesh)
        bm2.free()
        if smooth:
            new_mesh.polygons.foreach_set("use_smooth", [True] * len(new_mesh.polygons))
        old_mesh = obj.data
        obj.modifiers.clear()
        obj.data = new_mesh
        if mat is not None and len(obj.data.materials) == 0:
            obj.data.materials.append(mat)
        bpy.data.meshes.remove(old_mesh)
    else:
        if smooth:
            mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    return obj


def sculpt_ridged_horn(parent, name, side, scale, mat, loc=(0, 0, 0), sweep_back=0.0):
    """High-poly 16-ring curved demon horn with helical bone growth ridges."""
    bm = bmesh.new()
    n_rings = 16
    segs = 12
    loops = []
    for i in range(n_rings):
        t = i / (n_rings - 1)
        x = side * (0.10 + 0.24 * math.sin(t * 2.15) + 0.05 * t) * scale
        y = (-0.02 + (0.08 + sweep_back) * t - 0.16 * (t ** 2.1)) * scale
        z = (0.14 + 0.38 * (t ** 1.12)) * scale
        base_r = max(0.006, ((1.0 - t) ** 1.18) * 0.062) * scale
        # Growth ring ridges along horn length
        ridge = 1.0 + 0.14 * math.sin(t * 14.0 * math.pi) * (1.0 - t * 0.7)
        r = base_r * ridge
        center = Vector((x, y, z))
        ring = []
        for j in range(segs):
            a = (j / segs) * math.tau + t * 1.4 * side
            flute = 1.0 + 0.08 * math.cos(j * 3.0)
            ring.append(bm.verts.new(center + Vector((math.cos(a) * r * flute, math.sin(a) * r * flute, 0.0))))
        loops.append(ring)
    for r_i in range(n_rings - 1):
        for j in range(segs):
            nj = (j + 1) % segs
            bm.faces.new((loops[r_i][j], loops[r_i][nj], loops[r_i + 1][nj], loops[r_i + 1][j]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])
    return _finalize_sculpted_mesh(bm, name, mat, parent=parent, loc=loc, subsurf_levels=1, smooth=True)


def sculpt_draped_cloak(parent, name, width_top, width_bot, length, mat, loc=(0, 0.20, 0.56), sweep_back=0.22, shredded=True):
    """True subdivided wavy gothic cloak/cape with realistic cloth folds & jagged tattered hem."""
    bm = bmesh.new()
    nx, nz = 12, 10
    grid = []
    for iz in range(nz + 1):
        v = iz / nz  # 0 at shoulders -> 1 at bottom hem
        row = []
        w = width_top * (1.0 - v) + width_bot * v
        for ix in range(nx + 1):
            u = (ix / nx) * 2.0 - 1.0  # -1..+1
            x = u * w * 0.5
            # Natural arched wrap around shoulders + flowing sinusoidal pleats
            wrap_y = (u * u) * (0.09 * (1.0 - v * 0.45))
            fold_y = math.sin(u * math.pi * 3.5) * (0.032 + 0.055 * v)
            y = sweep_back * (v ** 1.15) - wrap_y + fold_y
            # Tattered gothic V-notches along bottom hem
            tatter = 0.0
            if shredded and v > 0.65:
                t_hem = (v - 0.65) / 0.35
                notch = abs(math.sin((ix + 0.5) * 1.65))
                tatter = notch * 0.14 * length * t_hem
            z = -v * length + tatter
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for iz in range(nz):
        for ix in range(nx):
            bm.faces.new((grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]))
    return _finalize_sculpted_mesh(
        bm, name, mat, parent=parent, loc=loc,
        subsurf_levels=1, solidify_thick=0.022, uv_scale=1.4, smooth=True
    )


def sculpt_gothic_breastplate(parent, name, scale, mat_armor, mat_trim, mat_core=None, loc=(0, 0, 0)):
    """Anatomically sculpted V-tapered gothic cuirass with central sternum keel, fluted ribs & waist faulds."""
    s = scale
    bm = bmesh.new()
    segs = 20
    # (z, rx, ry, y_off, keel_push) — crisp heroic V-tapered gothic plate (NO inflated egg belly!)
    rings = [
        (-0.14 * s, 0.17 * s, 0.13 * s, 0.00, 0.015 * s),
        (0.04 * s, 0.18 * s, 0.14 * s, -0.01 * s, 0.032 * s),
        (0.22 * s, 0.25 * s, 0.18 * s, -0.02 * s, 0.055 * s),
        (0.42 * s, 0.35 * s, 0.22 * s, -0.03 * s, 0.075 * s),
        (0.56 * s, 0.37 * s, 0.23 * s, -0.025 * s, 0.060 * s),
        (0.64 * s, 0.27 * s, 0.18 * s, -0.01 * s, 0.025 * s),
        (0.70 * s, 0.16 * s, 0.14 * s, 0.00, 0.00),
    ]
    loops = []
    for z, rx, ry, y_off, keel in rings:
        ring = []
        for i in range(segs):
            a = (i / segs) * math.tau
            ca, sa = math.cos(a), math.sin(a)
            # Forward chest is -Y (sa < 0)
            front_keel = max(0.0, -sa) ** 4 * keel
            pectoral_swell = (max(0.0, -sa) ** 2) * (math.sin(a * 2.0) ** 2) * (0.022 * s)
            back_spine = (max(0.0, sa) ** 6) * (0.028 * s)
            x = ca * rx
            y = sa * ry + y_off - front_keel - pectoral_swell + back_spine
            ring.append(bm.verts.new((x, y, z)))
        loops.append(ring)
    for r in range(len(loops) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((loops[r][i], loops[r][ni], loops[r + 1][ni], loops[r + 1][i]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])
    _finalize_sculpted_mesh(bm, f"{name}_cuirass", mat_armor, parent=parent, loc=loc, subsurf_levels=1, displace_amp=0.003 * s, smooth=True)

    # Crisp gothic gold/bronze V-chevron chest ribs (mounted visibly on exterior of breastplate!)
    for idx, (lz, lrx, lry) in enumerate(((0.06, 0.20, 0.16), (0.24, 0.27, 0.21), (0.42, 0.35, 0.25), (0.58, 0.31, 0.23))):
        bm_t = bmesh.new()
        bmesh.ops.create_cone(bm_t, cap_ends=True, cap_tris=False, segments=20, radius1=lrx * s, radius2=lrx * 1.04 * s, depth=0.044 * s)
        bmesh.ops.scale(bm_t, vec=(1.0, lry / lrx, 1.0), verts=bm_t.verts)
        _finalize_sculpted_mesh(
            bm_t, f"{name}_lame_{idx}", mat_trim, parent=parent,
            loc=(loc[0], loc[1] - 0.03 * s, loc[2] + lz * s), subsurf_levels=1, smooth=True
        )

    # Layered overlapping scalloped gothic faulds around hips
    for i in range(5):
        a = -math.pi * 0.82 + (i / 4) * math.pi * 0.64  # Front-to-side wrap (-Y)
        bm_f = bmesh.new()
        bmesh.ops.create_cube(bm_f, size=1.0)
        bmesh.ops.scale(bm_f, vec=(0.14 * s, 0.038 * s, 0.28 * s), verts=bm_f.verts)
        _finalize_sculpted_mesh(
            bm_f, f"{name}_fauld_{i}", mat_trim if i == 2 else mat_armor, parent=parent,
            loc=(loc[0] + math.cos(a) * 0.22 * s, loc[1] + math.sin(a) * 0.19 * s, loc[2] - 0.16 * s),
            rot=(0.16, 0, a + math.pi / 2), subsurf_levels=1, smooth=True
        )

    if mat_core is not None:
        bm_c = bmesh.new()
        bmesh.ops.create_icosphere(bm_c, subdivisions=2, radius=0.115 * s)
        bmesh.ops.scale(bm_c, vec=(0.95, 0.62, 1.35), verts=bm_c.verts)
        _finalize_sculpted_mesh(
            bm_c, f"{name}_core", mat_core, parent=parent,
            loc=(loc[0], loc[1] - 0.30 * s, loc[2] + 0.39 * s), smooth=True
        )


def sculpt_fluted_pauldron(parent, name, side, scale, mat_armor, mat_trim, loc=(0, 0, 0)):
    """High-poly multi-tier scalloped Gothic pauldron with fluted ridges & forged blade-spikes."""
    s = scale
    for layer in range(3):
        bm = bmesh.new()
        segs = 16
        z_off = (0.05 - layer * 0.068) * s
        rx = (0.20 + layer * 0.032) * s
        ry = (0.19 + layer * 0.025) * s
        rings = [
            (z_off - 0.05 * s, rx * 1.05, ry * 1.04),
            (z_off + 0.01 * s, rx * 0.96, ry * 0.95),
            (z_off + 0.065 * s, rx * 0.60, ry * 0.64),
        ]
        loops = []
        for rz, rrx, rry in rings:
            ring = []
            for i in range(segs):
                a = (i / segs) * math.tau
                flute = 1.0 + 0.07 * math.cos(i * 4.0)
                ring.append(bm.verts.new((math.cos(a) * rrx * flute, math.sin(a) * rry * flute, rz)))
            loops.append(ring)
        for r in range(len(loops) - 1):
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((loops[r][i], loops[r][ni], loops[r + 1][ni], loops[r + 1][i]))
        bm.faces.new(list(reversed(loops[0])))
        bm.faces.new(loops[-1])
        _finalize_sculpted_mesh(
            bm, f"{name}_tier_{layer}", mat_trim if layer == 0 else mat_armor, parent=parent,
            loc=(loc[0] + side * (0.035 + layer * 0.016) * s, loc[1], loc[2]),
            subsurf_levels=1, smooth=True
        )
    # Curved swept haute-piece shoulder spike
    sculpt_ridged_horn(parent, f"{name}_spike", side, scale * 0.52, mat_trim, loc=(loc[0] + side * 0.06 * s, loc[1], loc[2] + 0.04 * s))


def sculpt_demon_skull_head(parent, name, scale, mat_bone, mat_helm, mat_eye, loc=(0, -0.04, 0.78), crowned=False, mat_crown=None):
    """High-poly anatomically sculpted skull visage with recessed brow, cheekbones, fanged jaw & glowing eyes."""
    s = scale
    # Sculpted cranium with indented temporal & ocular sockets
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=14, radius=0.175 * s)
    for v in bm.verts:
        p = v.co
        # Elongate skull slightly vertically & taper jaw
        p.x *= 0.88
        p.y *= 1.04
        p.z *= 1.12
        # Carve eye sockets on front (-Y)
        if p.y < -0.05 * s and abs(p.z) < 0.055 * s and 0.025 * s < abs(p.x) < 0.11 * s:
            p.y += 0.048 * s
        # Project brow ridge above eyes
        if p.y < -0.06 * s and 0.045 * s < p.z < 0.095 * s:
            p.y -= 0.032 * s
        # Sculpt gaunt cheekbones below eyes
        if p.y < -0.04 * s and -0.085 * s < p.z < -0.025 * s and abs(p.x) > 0.07 * s:
            p.x *= 1.08
            p.y -= 0.018 * s
        # Taper lower jaw
        if p.z < -0.06 * s:
            p.x *= 0.74
            p.y *= 0.86
    _finalize_sculpted_mesh(bm, f"{name}_cranium", mat_bone, parent=parent, loc=loc, subsurf_levels=1, displace_amp=0.0025 * s, smooth=True)

    # Armored gothic visor-brow, vertical iron nose-guard & spiked chin-gorget
    bm_h = bmesh.new()
    bmesh.ops.create_uvsphere(bm_h, u_segments=18, v_segments=12, radius=0.196 * s)
    for v in bm_h.verts:
        if v.co.y < -0.04 * s and v.co.z < 0.045 * s:
            v.co.z = 0.045 * s + abs(v.co.x) * 0.24
    _finalize_sculpted_mesh(bm_h, f"{name}_helm_dome", mat_helm, parent=parent, loc=(loc[0], loc[1] + 0.01 * s, loc[2] + 0.02 * s), subsurf_levels=1, smooth=True)
    # Sharp vertical Gothic nasal bar + menacing dark jaw-guard
    bm_n = bmesh.new()
    bmesh.ops.create_cube(bm_n, size=1.0)
    bmesh.ops.scale(bm_n, vec=(0.036 * s, 0.06 * s, 0.20 * s), verts=bm_n.verts)
    _finalize_sculpted_mesh(bm_n, f"{name}_nasal", mat_helm, parent=parent, loc=(loc[0], loc[1] - 0.165 * s, loc[2] + 0.01 * s), smooth=False)
    bm_j = bmesh.new()
    bmesh.ops.create_cube(bm_j, size=1.0)
    bmesh.ops.scale(bm_j, vec=(0.20 * s, 0.14 * s, 0.085 * s), verts=bm_j.verts)
    _finalize_sculpted_mesh(bm_j, f"{name}_jaw_guard", mat_helm, parent=parent, loc=(loc[0], loc[1] - 0.11 * s, loc[2] - 0.11 * s), subsurf_levels=1, smooth=True)

    # Blazing inset demon eyes + fanged mandible teeth
    for side in (-1, 1):
        bm_e = bmesh.new()
        bmesh.ops.create_icosphere(bm_e, subdivisions=1, radius=0.034 * s)
        bmesh.ops.scale(bm_e, vec=(1.35, 0.75, 0.65), verts=bm_e.verts)
        _finalize_sculpted_mesh(bm_e, f"{name}_eye_{side}", mat_eye, parent=parent, loc=(loc[0] + side * 0.062 * s, loc[1] - 0.155 * s, loc[2] + 0.015 * s), rot=(0, side * 0.22, 0), smooth=True)

    if crowned and mat_crown is not None:
        # 5-point jagged Gothic Sovereign Iron Crown
        for i in range(5):
            a = -math.pi * 0.88 + (i / 4) * math.pi * 0.76
            h_sp = (0.28 if i == 2 else 0.20 if i in (1, 3) else 0.15) * s
            bm_sp = bmesh.new()
            bmesh.ops.create_cone(bm_sp, cap_ends=True, cap_tris=False, segments=6, radius1=0.038 * s, radius2=0.004 * s, depth=h_sp)
            _finalize_sculpted_mesh(
                bm_sp, f"{name}_crown_tine_{i}", mat_crown, parent=parent,
                loc=(loc[0] + math.cos(a) * 0.16 * s, loc[1] + math.sin(a) * 0.17 * s, loc[2] + 0.19 * s + h_sp * 0.35),
                rot=(0.12, -math.cos(a) * 0.18, 0), smooth=False
            )


def sculpt_gothic_leg(parent, prefix, scale, mat_under, mat_armor, mat_trim, heavy=False):
    """Subdivided anatomical armored leg: sculpted cuisse thigh, winged poleyn knee, fluted greave & sabaton boot."""
    s = scale
    w = 1.22 if heavy else 1.0
    # Tapered organic cuisse thigh
    bm_t = bmesh.new()
    bmesh.ops.create_cone(bm_t, cap_ends=True, cap_tris=False, segments=14, radius1=0.088 * w * s, radius2=0.114 * w * s, depth=0.30 * s)
    _finalize_sculpted_mesh(bm_t, f"{prefix}_thigh", mat_under, parent=parent, loc=(0, 0, -0.14 * s), subsurf_levels=1, smooth=True)
    # Winged Gothic poleyn knee cop
    bm_k = bmesh.new()
    bmesh.ops.create_icosphere(bm_k, subdivisions=2, radius=0.086 * w * s)
    bmesh.ops.scale(bm_k, vec=(1.06, 0.78, 1.24), verts=bm_k.verts)
    _finalize_sculpted_mesh(bm_k, f"{prefix}_knee", mat_trim, parent=parent, loc=(0, -0.078 * w * s, -0.29 * s), smooth=True)
    # Fluted greave shin
    bm_g = bmesh.new()
    bmesh.ops.create_cone(bm_g, cap_ends=True, cap_tris=False, segments=14, radius1=0.080 * w * s, radius2=0.108 * w * s, depth=0.28 * s)
    _finalize_sculpted_mesh(bm_g, f"{prefix}_greave", mat_armor, parent=parent, loc=(0, -0.01 * s, -0.43 * s), subsurf_levels=1, smooth=True)
    # Armored articulated sabaton boot
    bm_b = bmesh.new()
    bmesh.ops.create_cube(bm_b, size=1.0)
    bmesh.ops.scale(bm_b, vec=(0.155 * w * s, 0.27 * w * s, 0.11 * s), verts=bm_b.verts)
    _finalize_sculpted_mesh(bm_b, f"{prefix}_boot", mat_armor, parent=parent, loc=(0, -0.058 * s, -0.57 * s), subsurf_levels=1, smooth=True)


def sculpt_runic_blade(parent, name, length, width, thickness, mat_blade, mat_glow, mat_guard, loc=(0, 0, 0), rot=(0, 0, 0), curved=False):
    """High-poly fuller-grooved beveled Gothic blade with ornate crossguard quillons & faceted pommel."""
    bm = bmesh.new()
    segs = 14
    loops = []
    for i in range(segs + 1):
        t = i / segs
        z = t * length
        # Tapered gothic blade silhouette with subtle waist & wicked flare near tip
        if t < 0.78:
            w_t = width * (1.0 - 0.15 * math.sin(t * math.pi) + 0.08 * t)
        else:
            w_t = width * max(0.03, ((1.0 - t) / 0.22) ** 0.85)
        th_t = thickness * (1.0 - 0.55 * t)
        y_c = (-0.15 * math.sin(t * math.pi) * length) if curved else 0.0
        # 6-point hexagonal fuller-grooved blade cross-section!
        pts = [
            Vector((0.0, y_c - w_t * 0.5, z)),
            Vector((th_t * 0.5, y_c - w_t * 0.18, z)),
            Vector((th_t * 0.28, y_c, z)),
            Vector((th_t * 0.5, y_c + w_t * 0.18, z)),
            Vector((0.0, y_c + w_t * 0.5, z)),
            Vector((-th_t * 0.5, y_c + w_t * 0.18, z)),
            Vector((-th_t * 0.28, y_c, z)),
            Vector((-th_t * 0.5, y_c - w_t * 0.18, z)),
        ]
        loops.append([bm.verts.new(p) for p in pts])
    for r in range(segs):
        for j in range(8):
            nj = (j + 1) % 8
            bm.faces.new((loops[r][j], loops[r][nj], loops[r + 1][nj], loops[r + 1][j]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])
    _finalize_sculpted_mesh(bm, name, mat_blade, parent=parent, loc=loc, rot=rot, smooth=False)

    # Glowing central fuller rune vein
    if mat_glow is not None:
        bm_e = bmesh.new()
        bmesh.ops.create_cube(bm_e, size=1.0)
        bmesh.ops.scale(bm_e, vec=(thickness * 0.68, width * 0.16, length * 0.72), verts=bm_e.verts)
        _finalize_sculpted_mesh(
            bm_e, f"{name}_fuller_glow", mat_glow, parent=parent,
            loc=(loc[0], loc[1], loc[2] + length * 0.38), rot=rot, smooth=False
        )
    # Swept Gothic crossguard quillons
    if mat_guard is not None:
        for q_side in (-1, 1):
            bm_q = bmesh.new()
            bmesh.ops.create_cone(bm_q, cap_ends=True, cap_tris=False, segments=8, radius1=width * 0.22, radius2=width * 0.06, depth=width * 1.15)
            _finalize_sculpted_mesh(
                bm_q, f"{name}_quillon_{q_side}", mat_guard, parent=parent,
                loc=(loc[0], loc[1] + q_side * width * 0.45, loc[2] + 0.02),
                rot=(rot[0] + q_side * 1.28, rot[1], rot[2]), subsurf_levels=1, smooth=True
            )


def sculpt_angel_wing_v3(parent, name, side, scale, mat_bone, mat_glow, loc=(0, 0.32, 0.74)):
    """Sweeping 7-pinion Malthael Dark Archangel wing with curved bone arch & luminous energy blades."""
    s = scale
    # Arched bone wing-spar
    sculpt_ridged_horn(parent, f"{name}_spar", side, s * 2.2, mat_bone, loc=(loc[0] + side * 0.05 * s, loc[1], loc[2] - 0.12 * s), sweep_back=0.35)
    for i in range(6):
        t = i / 5.0
        span = (1.85 - t * 0.65) * s
        w_pin = (0.17 - t * 0.04) * s
        x_off = side * (0.28 + t * 0.42) * s
        y_off = (0.06 + t * 0.18) * s
        z_off = (0.48 - t * 0.72) * s
        rot_y = side * (0.52 + t * 0.48)
        rot_z = side * (0.18 + t * 0.24)
        sculpt_runic_blade(
            parent, f"{name}_pinion_{i}", span, w_pin, 0.036 * s,
            mat_bone if i % 2 == 0 else mat_glow,
            mat_glow, None,
            loc=(loc[0] + x_off, loc[1] + y_off, loc[2] + z_off),
            rot=(0.24, rot_y, rot_z),
            curved=True,
        )
