"""
Shared Procedural Dark-Gothic PBR Material & Triplanar Box-UV Pipeline for Blender 5.3.1.

Generates seamless tileable 256x256 Albedo + Roughness + Tangent-Space Normal Map
textures via NumPy, attaches them to Blender Principled BSDF shaders, and applies
triplanar box-projected UVs directly in bmesh so every exported .GLB carries rich
AAA dark-fantasy surface wear (hammered iron, carved gothic stone, tarnished gold,
weathered bone, charred crimson cloth, volcanic obsidian, oxidized bronze, glacial ice).
"""

import math
import bpy
import numpy as np


def _value_noise_2d(res, grid_size, seed):
    rng = np.random.default_rng(seed)
    grid = rng.random((grid_size, grid_size), dtype=np.float32)
    ys = np.linspace(0.0, grid_size, res, endpoint=False, dtype=np.float32)
    xs = np.linspace(0.0, grid_size, res, endpoint=False, dtype=np.float32)
    y0 = np.floor(ys).astype(np.int32) % grid_size
    x0 = np.floor(xs).astype(np.int32) % grid_size
    y1 = (y0 + 1) % grid_size
    x1 = (x0 + 1) % grid_size
    fy = ys - np.floor(ys)
    fx = xs - np.floor(xs)
    # Smoothstep
    sy = fy * fy * (3.0 - 2.0 * fy)
    sx = fx * fx * (3.0 - 2.0 * fx)

    v00 = grid[y0[:, None], x0[None, :]]
    v10 = grid[y0[:, None], x1[None, :]]
    v01 = grid[y1[:, None], x0[None, :]]
    v11 = grid[y1[:, None], x1[None, :]]
    top = v00 * (1.0 - sx[None, :]) + v10 * sx[None, :]
    bot = v01 * (1.0 - sx[None, :]) + v11 * sx[None, :]
    return top * (1.0 - sy[:, None]) + bot * sy[:, None]


def _fbm_2d(res, octaves, seed, anisotropy_x=1.0, anisotropy_y=1.0):
    acc = np.zeros((res, res), dtype=np.float32)
    amp = 0.5
    norm = 0.0
    for i, base_g in enumerate(octaves):
        gx = max(2, int(round(base_g * anisotropy_x)))
        gy = max(2, int(round(base_g * anisotropy_y)))
        n = _value_noise_2d(res, max(gx, gy), seed + i * 37)
        if gx != gy:
            # Blend directional stretch via roll averaging
            shifts = 4 if gx > gy else -4
            if gx > gy:
                n = 0.5 * n + 0.25 * np.roll(n, 2, axis=1) + 0.25 * np.roll(n, -2, axis=1)
            else:
                n = 0.5 * n + 0.25 * np.roll(n, 2, axis=0) + 0.25 * np.roll(n, -2, axis=0)
        acc += n * amp
        norm += amp
        amp *= 0.52
    return acc / max(1e-6, norm)


def _height_to_normal(height, strength=2.4):
    # Sobel periodic gradients for seamless normal map
    dx = (
        (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 2.0
        + (np.roll(np.roll(height, -1, axis=1), -1, axis=0) - np.roll(np.roll(height, 1, axis=1), -1, axis=0))
        + (np.roll(np.roll(height, -1, axis=1), 1, axis=0) - np.roll(np.roll(height, 1, axis=1), 1, axis=0))
    ) * 0.25 * strength
    dy = (
        (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 2.0
        + (np.roll(np.roll(height, -1, axis=0), -1, axis=1) - np.roll(np.roll(height, 1, axis=0), -1, axis=1))
        + (np.roll(np.roll(height, -1, axis=0), 1, axis=1) - np.roll(np.roll(height, 1, axis=0), 1, axis=1))
    ) * 0.25 * strength
    dz = np.ones_like(height, dtype=np.float32)
    length = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6
    nx = (-dx / length) * 0.5 + 0.5
    ny = (-dy / length) * 0.5 + 0.5
    nz = (dz / length) * 0.5 + 0.5
    return np.stack([nx, ny, nz, np.ones_like(nx)], axis=-1)


def _numpy_to_blender_image(name, rgba, colorspace="sRGB"):
    h, w, _ = rgba.shape
    existing = bpy.data.images.get(name)
    if existing is not None:
        bpy.data.images.remove(existing)
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=False)
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(np.clip(rgba, 0.0, 1.0).astype(np.float32).ravel())
    img.pack()
    return img


def _synthesize_maps(preset, res=192):
    """Returns (albedo_rgba, roughness_rgba, normal_rgba, metallic, default_normal_strength)."""
    y = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)[:, None]
    x = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)[None, :]

    if preset == "dark_iron":
        base = _fbm_2d(res, [6, 12, 24, 48], 101)
        pits = np.clip((_fbm_2d(res, [16, 32], 149) - 0.58) * 3.0, 0.0, 1.0)
        scratches = np.abs(np.sin((x * 18.0 + base * 2.2) * math.tau)) ** 10 * 0.35
        height = base * 0.65 - pits * 0.45 + scratches * 0.25
        # Deep forged gothic charcoal steel with subtle edge gleam & soot crevices
        r = 0.075 + base * 0.095 + scratches * 0.14 - pits * 0.04
        g = 0.082 + base * 0.100 + scratches * 0.14 - pits * 0.04
        b = 0.098 + base * 0.112 + scratches * 0.15 - pits * 0.03
        rough = np.clip(0.30 + (1.0 - base) * 0.26 + pits * 0.28 - scratches * 0.18, 0.14, 0.85)
        metallic = 0.90
        n_strength = 3.2

    elif preset == "tarnished_gold":
        base = _fbm_2d(res, [5, 10, 22, 44], 211)
        patina = np.clip((0.46 - _fbm_2d(res, [8, 16, 32], 257)) * 2.6, 0.0, 1.0)
        brushed = np.abs(np.sin((y * 26.0 + base * 1.6) * math.tau)) ** 6 * 0.20
        height = base * 0.55 - patina * 0.35 + brushed * 0.2
        r = 0.48 + base * 0.32 - patina * 0.32 + brushed * 0.12
        g = 0.34 + base * 0.24 - patina * 0.24 + brushed * 0.08
        b = 0.11 + base * 0.10 - patina * 0.06
        rough = np.clip(0.20 + patina * 0.42 + (1.0 - base) * 0.18, 0.14, 0.78)
        metallic = 0.92
        n_strength = 2.6

    elif preset == "ancient_bronze":
        base = _fbm_2d(res, [6, 12, 24, 48], 307)
        verdigris = np.clip((_fbm_2d(res, [10, 20, 40], 331) - 0.62) * 3.4, 0.0, 1.0)
        height = base * 0.65 - verdigris * 0.30
        r = 0.24 + base * 0.18 - verdigris * 0.14
        g = 0.16 + base * 0.13 + verdigris * 0.11
        b = 0.09 + base * 0.07 + verdigris * 0.09
        rough = np.clip(0.32 + verdigris * 0.44 + (1.0 - base) * 0.20, 0.18, 0.88)
        metallic = 0.82
        n_strength = 3.0

    elif preset == "gothic_stone":
        base = _fbm_2d(res, [4, 8, 18, 36], 401)
        grain = _fbm_2d(res, [24, 48], 433)
        cracks = np.clip((0.14 - np.abs(_fbm_2d(res, [6, 14], 461) - 0.5)) * 7.5, 0.0, 1.0)
        # Subtle ashlar horizontal course seams
        seam_y = np.clip((0.035 - np.abs(((y * 4.0) % 1.0) - 0.5)) * 28.0, 0.0, 1.0) * 0.45
        height = base * 0.55 + grain * 0.28 - cracks * 0.55 - seam_y * 0.40
        r = 0.10 + base * 0.10 + grain * 0.04 - cracks * 0.07 - seam_y * 0.05
        g = 0.105 + base * 0.105 + grain * 0.04 - cracks * 0.07 - seam_y * 0.05
        b = 0.125 + base * 0.12 + grain * 0.05 - cracks * 0.07 - seam_y * 0.05
        rough = np.clip(0.68 + (1.0 - base) * 0.22 + cracks * 0.12, 0.45, 0.96)
        metallic = 0.10
        n_strength = 4.2

    elif preset == "crimson_cloth":
        base = _fbm_2d(res, [5, 10, 20], 509)
        weave = (np.sin(x * 64.0 * math.tau) * np.sin(y * 64.0 * math.tau)) * 0.5 + 0.5
        soot = np.clip((0.45 - _fbm_2d(res, [6, 12], 541)) * 2.4, 0.0, 1.0)
        height = base * 0.35 + weave * 0.35 - soot * 0.2
        r = 0.26 + base * 0.18 - soot * 0.18 + weave * 0.03
        g = 0.03 + base * 0.035 - soot * 0.02
        b = 0.035 + base * 0.04 - soot * 0.02
        rough = np.clip(0.82 + soot * 0.14 - weave * 0.06, 0.70, 0.98)
        metallic = 0.04
        n_strength = 2.4

    elif preset == "shadow_robe":
        base = _fbm_2d(res, [5, 11, 24], 601)
        weave = (np.sin(x * 56.0 * math.tau) * np.sin(y * 56.0 * math.tau)) * 0.5 + 0.5
        dust = np.clip((_fbm_2d(res, [8, 16], 631) - 0.62) * 2.2, 0.0, 1.0)
        height = base * 0.4 + weave * 0.3
        r = 0.055 + base * 0.065 + dust * 0.05
        g = 0.052 + base * 0.062 + dust * 0.05
        b = 0.072 + base * 0.088 + dust * 0.06
        rough = np.clip(0.76 + (1.0 - base) * 0.18, 0.62, 0.96)
        metallic = 0.12
        n_strength = 2.6

    elif preset == "aged_bone":
        base = _fbm_2d(res, [6, 12, 28], 701)
        striation = np.sin((y * 20.0 + base * 3.0) * math.tau) * 0.5 + 0.5
        pores = np.clip((_fbm_2d(res, [20, 40], 733) - 0.68) * 3.5, 0.0, 1.0)
        height = base * 0.45 + striation * 0.25 - pores * 0.40
        r = 0.48 + base * 0.24 - pores * 0.22 + striation * 0.05
        g = 0.42 + base * 0.21 - pores * 0.20 + striation * 0.04
        b = 0.32 + base * 0.16 - pores * 0.16 + striation * 0.03
        rough = np.clip(0.54 + pores * 0.28 + (1.0 - base) * 0.18, 0.36, 0.92)
        metallic = 0.06
        n_strength = 3.0

    elif preset == "volcanic_obsidian":
        base = _fbm_2d(res, [5, 10, 22, 44], 809)
        cracks = np.clip((0.12 - np.abs(_fbm_2d(res, [6, 12], 827) - 0.5)) * 9.0, 0.0, 1.0)
        height = base * 0.65 - cracks * 0.75
        r = 0.055 + base * 0.065 + cracks * 0.38
        g = 0.042 + base * 0.048 + cracks * 0.11
        b = 0.044 + base * 0.045 + cracks * 0.02
        rough = np.clip(0.42 + (1.0 - base) * 0.32 - cracks * 0.20, 0.18, 0.88)
        metallic = 0.28
        n_strength = 4.6

    elif preset == "void_vestment":
        base = _fbm_2d(res, [5, 12, 24], 907)
        weave = (np.sin(x * 48.0 * math.tau) * np.sin(y * 48.0 * math.tau)) * 0.5 + 0.5
        gold_thread = np.clip((_fbm_2d(res, [12, 24], 937) - 0.72) * 3.8, 0.0, 1.0)
        height = base * 0.4 + weave * 0.25 + gold_thread * 0.25
        r = 0.08 + base * 0.09 + gold_thread * 0.26
        g = 0.045 + base * 0.05 + gold_thread * 0.18
        b = 0.14 + base * 0.14 + gold_thread * 0.08
        rough = np.clip(0.68 - gold_thread * 0.35 + (1.0 - base) * 0.18, 0.25, 0.92)
        metallic = 0.24
        n_strength = 2.6

    elif preset == "glacial_ice":
        base = _fbm_2d(res, [6, 14, 28], 1009)
        fracture = np.clip((0.10 - np.abs(_fbm_2d(res, [8, 16], 1031) - 0.5)) * 9.5, 0.0, 1.0)
        height = base * 0.45 + fracture * 0.55
        r = 0.20 + base * 0.22 + fracture * 0.35
        g = 0.50 + base * 0.26 + fracture * 0.28
        b = 0.72 + base * 0.24 + fracture * 0.18
        rough = np.clip(0.14 + (1.0 - base) * 0.16 + fracture * 0.18, 0.08, 0.48)
        metallic = 0.18
        n_strength = 3.4

    elif preset == "dark_jade_bamboo":
        base = _fbm_2d(res, [6, 18, 36], 1103)
        fibers = np.sin((x * 32.0 + base * 1.4) * math.tau) * 0.5 + 0.5
        node_ring = np.clip((0.04 - np.abs(((y * 3.0) % 1.0) - 0.5)) * 22.0, 0.0, 1.0)
        height = fibers * 0.35 + base * 0.30 + node_ring * 0.55
        r = 0.05 + base * 0.06 - node_ring * 0.03
        g = 0.19 + base * 0.14 + fibers * 0.05 - node_ring * 0.08
        b = 0.12 + base * 0.09 + fibers * 0.03 - node_ring * 0.05
        rough = np.clip(0.32 + (1.0 - fibers) * 0.22 + node_ring * 0.25, 0.20, 0.72)
        metallic = 0.08
        n_strength = 2.8

    else:
        raise ValueError(f"Unknown PBR preset: {preset}")

    albedo = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    rough_rgb = np.stack([rough, rough, rough, np.ones_like(rough)], axis=-1)
    normal = _height_to_normal(height, strength=n_strength)
    return albedo, rough_rgb, normal, metallic


def make_pbr_mat(name, preset, tint=(1.0, 1.0, 1.0), metallic_override=None, roughness_scale=1.0,
                 emission=None, emission_strength=0.0, res=256):
    """Builds a Blender Principled BSDF material with packed Albedo + Roughness + Normal images."""
    albedo, rough_rgb, normal, default_metal = _synthesize_maps(preset, res=res)
    albedo[..., 0] = np.clip(albedo[..., 0] * tint[0], 0.0, 1.0)
    albedo[..., 1] = np.clip(albedo[..., 1] * tint[1], 0.0, 1.0)
    albedo[..., 2] = np.clip(albedo[..., 2] * tint[2], 0.0, 1.0)
    if roughness_scale != 1.0:
        rough_rgb[..., :3] = np.clip(rough_rgb[..., :3] * roughness_scale, 0.06, 0.98)

    img_albedo = _numpy_to_blender_image(f"{name}_albedo", albedo, "sRGB")
    img_rough = _numpy_to_blender_image(f"{name}_rough", rough_rgb, "Non-Color")
    img_normal = _numpy_to_blender_image(f"{name}_normal", normal, "Non-Color")

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = default_metal if metallic_override is None else metallic_override

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    tex_alb.image = img_albedo
    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])

    tex_rgh = nt.nodes.new("ShaderNodeTexImage")
    tex_rgh.image = img_rough
    nt.links.new(tex_rgh.outputs["Color"], bsdf.inputs["Roughness"])

    tex_nrm = nt.nodes.new("ShaderNodeTexImage")
    tex_nrm.image = img_normal
    nrm_node = nt.nodes.new("ShaderNodeNormalMap")
    nrm_node.inputs["Strength"].default_value = 0.85
    nt.links.new(tex_nrm.outputs["Color"], nrm_node.inputs["Color"])
    nt.links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])

    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = min(3.4, emission_strength)
    return mat


def apply_box_uv(bm, uv_scale=1.25):
    """Assigns clean triplanar box-projected UVs directly on a bmesh so textures never stretch."""
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * uv_scale, co.y * uv_scale
            elif ax >= ay and ax >= az:
                u, v = co.y * uv_scale, co.z * uv_scale
            else:
                u, v = co.x * uv_scale, co.z * uv_scale
            loop[uv_layer].uv = (u, v)
