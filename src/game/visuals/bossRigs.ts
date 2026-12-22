import {
  ConeGeometry, CylinderGeometry, DodecahedronGeometry, Group,
  Mesh, MeshStandardMaterial, OctahedronGeometry, SphereGeometry, TorusGeometry,
} from 'three'
import type { BufferGeometry } from 'three'
import { plate } from './armor'
import { Mantle } from './mantle'

export type BossPalette = {
  bodyMaterial: MeshStandardMaterial
  armorMaterial: MeshStandardMaterial
  bronzeTrim: MeshStandardMaterial
  furnaceMaterial: MeshStandardMaterial
}

export interface BossRig {
  torso: Group
  leftLeg: Group
  rightLeg: Group
  leftArm: Group
  rightArm: Group
  cape?: Mantle
  weapon: Group
  orbit?: Group
}

function group(parent: Group, x: number, y: number, z: number): Group {
  const node = new Group()
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

function part(
  parent: Group, geometry: BufferGeometry, material: MeshStandardMaterial,
  x: number, y: number, z: number,
): Mesh {
  const mesh = new Mesh(geometry, material)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

// Basalt slabs are separated by a smaller, incandescent inner shell. Both fists
// have independent shoulder pivots, so the slam and the left/right gait share a rig.
export function buildColossus(body: Group, palette: BossPalette): BossRig {
  const { bodyMaterial: rock, armorMaterial: shell, bronzeTrim: trim, furnaceMaterial: lava } = palette
  rock.color.setHex(0x564139)
  rock.metalness = 0.24
  rock.roughness = 0.83
  shell.color.setHex(0x291e22)
  shell.roughness = 0.78
  lava.color.setHex(0xffb542)
  lava.emissive.setHex(0xff5a0b)
  const chunk = new DodecahedronGeometry(1)
  const spike = new ConeGeometry(1, 1, 5)
  const link = new CylinderGeometry(1, 1, 1, 8)
  const band = new TorusGeometry(1, 0.11, 5, 12)
  const torso = group(body, 0, 1.11, 0)
  function leg(side: number): Group {
    const limb = group(body, 0.42 * side, 1.04, 0)
    part(limb, link, lava, 0, -0.5, 0).scale.set(0.208, 0.9, 0.218)
    part(limb, chunk, rock, 0, -0.19, 0).scale.set(0.38, 0.37, 0.41)
    part(limb, chunk, shell, 0, -0.65, 0).scale.set(0.43, 0.32, 0.4)
    part(limb, chunk, rock, 0, -0.88, 0.12).scale.set(0.44, 0.21, 0.56)
    const anklet = part(limb, band, trim, 0, -0.76, 0)
    anklet.rotation.x = Math.PI / 2
    anklet.scale.setScalar(0.37)
    return limb
  }
  const leftLeg = leg(-1), rightLeg = leg(1)
  const ribs = plate([
    [-0.31, 0.55, 0.4, 0, 0, 0x261b20],
    [-0.09, 0.67, 0.53, 0, 0.12, 0x6e4b39],
    [0.04, 0.66, 0.52, 0, 0.1, 0xcb8035],
    [0.11, 0.61, 0.48, 0, 0.07, 0x2a1f23],
    [0.38, 0.72, 0.57, 0, 0.15, 0x805437],
    [0.58, 0.94, 0.61, 0, 0.15, 0x281e23],
    [1.05, 1.01, 0.65, 0, 0.15, 0x6c4732],
    [1.22, 0.64, 0.54, 0, 0, 0x211b24],
  ], 0.12, 16)
  torso.add(ribs)
  // Three open channels lead to the exposed heart of the forge.
  for (let i = 0; i < 3; i++) {
    const vein = part(torso, link, lava, 0, 0.14 + i * 0.164, 0.015)
    vein.scale.set(0.664 + i * 0.1, 0.042, 0.54 + i * 0.045)
  }
  const orbit = group(torso, 0, 0.77, 0.64)
  part(orbit, band, trim, 0, 0, 0).scale.setScalar(0.383)
  part(orbit, band, lava, 0, 0, 0.028).scale.setScalar(0.295)
  part(orbit, new OctahedronGeometry(0.245), lava, 0, 0, 0.055)
  part(torso, chunk, shell, 0, 1.31, 0.3).scale.set(0.46, 0.46, 0.42)
  part(torso, chunk, rock, 0, 1.19, 0.595).scale.set(0.29, 0.2, 0.185)
  for (const side of [-1, 1]) {
    part(torso, chunk, lava, side * 0.151, 1.406, 0.653).scale.set(0.142, 0.058, 0.085)
    const brow = part(torso, chunk, rock, side * 0.185, 1.52, 0.57)
    brow.rotation.z = 0.26 * side
    brow.scale.set(0.27, 0.115, 0.19)
    const vent = part(torso, chunk, shell, side * 0.5, 1.34, -0.26)
    vent.scale.set(0.34, 0.63, 0.33)
    vent.rotation.z = -0.32 * side
    part(torso, chunk, lava, side * 0.67, 1.84, -0.26).scale.set(0.156, 0.087, 0.14)
  }
  function arm(side: number): Group {
    const limb = group(torso, 1.05 * side, 0.99, 0.03)
    part(limb, link, lava, 0, -0.56, 0).scale.set(0.275, 1.35, 0.292)
    const shoulder = part(limb, chunk, rock, 0, 0.04, -0.05)
    shoulder.rotation.z = -0.32 * side
    shoulder.scale.set(0.68, 0.546, 0.645)
    for (let i = 0; i < 3; i++) {
      const thorn = part(limb, spike, i === 1 ? rock : shell, side * (0.11 + 0.217 * i), 0.56 - 0.1 * i, -0.15 + i * 0.09)
      thorn.rotation.z = -side * (0.36 + 0.32 * i)
      thorn.scale.set(0.176, 0.84 - 0.12 * i, 0.17)
    }
    part(limb, chunk, shell, 0, -0.43, 0).scale.set(0.36, 0.29, 0.422)
    const gauntlet = part(limb, chunk, rock, 0, -1.03, 0.07)
    gauntlet.scale.set(0.53, 0.57, 0.59)
    for (const y of [-0.74, -1.22]) {
      const bracelet = part(limb, band, y < -1 ? lava : trim, 0, y, 0.056)
      bracelet.rotation.x = Math.PI / 2
      bracelet.scale.setScalar(y < -1 ? 0.46 : 0.442)
    }
    part(limb, chunk, shell, 0, -1.415, 0.1).scale.set(0.55, 0.355, 0.58)
    return limb
  }
  const leftArm = arm(-1), rightArm = arm(1)
  return { torso, leftLeg, rightLeg, leftArm, rightArm, weapon: group(rightArm, 0, 0, 0), orbit }
}

export function buildHierophant(body: Group, palette: BossPalette): BossRig {
  const { bodyMaterial: silk, armorMaterial: mask, bronzeTrim: trim, furnaceMaterial: star } = palette
  silk.color.setHex(0x593b94)
  mask.color.setHex(0x1c1738)
  trim.color.setHex(0xf6d694)
  star.color.setHex(0xc7e4ff)
  star.emissive.setHex(0x926aff)
  const gem = new OctahedronGeometry(1, 0)
  const ring = new TorusGeometry(1, 0.033, 6, 48)
  const rod = new CylinderGeometry(1, 1, 1, 8)
  const torso = group(body, 0, 1.19, 0)
  const violet = 0x62449c, night = 0x241d44, gold = 0xf4cf8e
  const robe = plate([
    [-1.1, 0.79, 0.58, -0.16, -0.15, gold],
    [-1.02, 0.772, 0.57, -0.14, -0.15, night],
    [-0.94, 0.742, 0.54, -0.11, -0.16, violet],
    [-0.89, 0.728, 0.53, -0.09, -0.16, gold],
    [-0.82, 0.69, 0.52, -0.08, -0.16, night],
    [-0.1, 0.36, 0.31, 0, 0.125, violet],
    [0.06, 0.34, 0.29, 0, 0.15, gold],
    [0.15, 0.35, 0.304, 0, 0.14, night],
    [0.56, 0.44, 0.365, 0, 0.12, violet],
    [0.76, 0.63, 0.37, 0, 0.22, gold],
    [0.82, 0.605, 0.4, 0, 0.22, night],
    [0.96, 0.37, 0.28, 0, 0, violet],
    [1.19, 0.56, 0.33, -0.1, 0.36, gold],
  ], 0.105, 40)
  torso.add(robe)
  const cape = new Mantle('wizard')
  cape.position.set(0, 0.81, -0.34)
  cape.scale.set(1.68, 1.58, 1.72)
  torso.add(cape)
  part(torso, new SphereGeometry(0.291, 16, 12), mask, 0, 1.121, 0.08).scale.set(0.89, 1.22, 0.86)
  part(torso, gem, star, 0, 1.13, 0.323).scale.set(0.055, 0.161, 0.059)
  part(torso, gem, star, 0, 0.47, 0.423).scale.set(0.114, 0.186, 0.083)
  // Split, elongated mitre with a suspended gem in its opening.
  for (const side of [-1, 1]) {
    const tine = part(torso, gem, trim, 0.21 * side, 1.464, 0.092)
    tine.scale.set(0.151, 0.582, 0.217)
    tine.rotation.z = -0.276 * side
    const wing = part(torso, gem, trim, 0.57 * side, 0.877, -0.095)
    wing.scale.set(0.125, 0.58, 0.247)
    wing.rotation.z = -0.996 * side
  }
  part(torso, gem, star, 0, 1.584, 0.105).scale.set(0.092, 0.212, 0.13)
  const orbit = group(torso, 0, 0.985, -0.49)
  part(orbit, ring, trim, 0, 0, 0).scale.setScalar(1.18)
  part(orbit, ring, star, 0, 0, -0.04).scale.setScalar(0.969)
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    const blade = part(orbit, gem, i % 3 === 0 ? trim : star, Math.sin(a) * 1.185, Math.cos(a) * 1.185, 0)
    blade.scale.set(0.088, i % 3 === 0 ? 0.378 : 0.181, 0.054)
    blade.rotation.z = -a
  }
  const arm = (side: number) => {
    const limb = group(torso, side * 0.569, 0.708, 0)
    const sleeve = plate([
      [-0.86, 0.28, 0.272, 0, -0.13, gold],
      [-0.78, 0.265, 0.253, 0, -0.13, night],
      [-0.47, 0.143, 0.181, 0, 0, violet],
      [-0.22, 0.178, 0.195, 0, 0, night],
      [0, 0.243, 0.258, 0, 0.045, gold],
    ], 0.09, 16)
    limb.add(sleeve)
    part(limb, gem, silk, 0, -0.748, 0.033).scale.set(0.115, 0.258, 0.144)
    return limb
  }
  const leftArm = arm(-1), rightArm = arm(1)
  const weapon = group(rightArm, 0, -0.86, 0.183)
  part(weapon, rod, trim, 0, 0.154, 0).scale.set(0.048, 2.426, 0.048)
  part(weapon, ring, trim, 0, 1.515, 0).scale.setScalar(0.316)
  part(weapon, gem, star, 0, 1.559, 0).scale.set(0.169, 0.333, 0.176)
  part(weapon, gem, trim, 0, -1.104, 0).scale.set(0.102, 0.241, 0.11)
  part(leftArm, gem, star, 0, -0.99, 0.171).scale.set(0.126, 0.224, 0.148)
  return {
    torso, leftLeg: new Group(), rightLeg: new Group(), leftArm, rightArm, cape, weapon, orbit,
  }
}

