import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three'
import type { PlayerClassId } from './simulation/types'

export interface PlayerProxy {
  root: Group
  body: Group
  weapon: Group
}

export function createPlayer(classId: PlayerClassId = 'barbarian'): PlayerProxy {
  if (classId === 'wizard') return createWizardProxy()
  if (classId === 'demonHunter') return createDemonHunterProxy()
  return createBarbarianProxy()
}

function createBarbarianProxy(): PlayerProxy {
  const root = new Group()
  root.name = 'player-proxy-barbarian'

  const body = new Group()
  body.name = 'player-body'
  root.add(body)
  const weapon = new Group()
  weapon.name = 'barbarian-weapon'
  weapon.position.set(0.48, 1.08, 0.15)
  body.add(weapon)

  const armor = new MeshStandardMaterial({ color: 0x426b78, roughness: 0.72, metalness: 0.22 })
  const darkArmor = new MeshStandardMaterial({ color: 0x202c36, roughness: 0.83, metalness: 0.18 })
  const trim = new MeshStandardMaterial({ color: 0xc28b52, roughness: 0.52, metalness: 0.45 })
  const face = new MeshStandardMaterial({ color: 0xc3a88d, roughness: 0.9 })
  const accent = new MeshStandardMaterial({
    color: 0x79d5cb,
    emissive: 0x174c4a,
    roughness: 0.38,
    metalness: 0.2,
  })
  const marker = createMarkerMaterial(0x74d9ce, 0x267d77)

  addMesh(body, new CylinderGeometry(0.29, 0.39, 0.72, 7), armor, [0, 1.08, 0])
  addMesh(body, new BoxGeometry(0.46, 0.72, 0.12), darkArmor, [0, 0.98, -0.24])
  addMesh(body, new CylinderGeometry(0.12, 0.16, 0.54, 6), darkArmor, [-0.16, 0.37, 0])
  addMesh(body, new CylinderGeometry(0.12, 0.16, 0.54, 6), darkArmor, [0.16, 0.37, 0])
  addMesh(body, new CylinderGeometry(0.13, 0.12, 0.54, 6), armor, [-0.4, 1.0, 0])
  addMesh(body, new CylinderGeometry(0.13, 0.12, 0.54, 6), armor, [0.4, 1.0, 0])
  addMesh(body, new SphereGeometry(0.2, 12, 10), face, [0, 1.64, 0])
  addMesh(body, new DodecahedronGeometry(0.235, 0), darkArmor, [0, 1.76, 0])
  addMesh(body, new BoxGeometry(0.12, 0.1, 0.08), trim, [0, 1.69, 0.2])
  addMesh(body, new DodecahedronGeometry(0.095, 0), accent, [0, 1.12, 0.34])
  addMesh(body, new SphereGeometry(0.17, 8, 6), trim, [-0.37, 1.25, 0])
  addMesh(body, new SphereGeometry(0.17, 8, 6), trim, [0.37, 1.25, 0])

  const grip = new Mesh(new CylinderGeometry(0.045, 0.055, 0.3, 6), trim)
  grip.position.y = -0.02
  weapon.add(grip)
  const blade = new Mesh(new BoxGeometry(0.14, 0.62, 0.065), darkArmor)
  blade.position.set(0, 0.39, 0)
  weapon.add(blade)
  const bladeEdge = new Mesh(new BoxGeometry(0.035, 0.57, 0.018), accent)
  bladeEdge.position.set(0.075, 0.39, 0.01)
  weapon.add(bladeEdge)

  addFootMarker(root, marker)
  return { root, body, weapon }
}

function createWizardProxy(): PlayerProxy {
  const root = new Group()
  root.name = 'player-proxy-wizard'

  const body = new Group()
  body.name = 'player-body'
  root.add(body)
  const weapon = new Group()
  weapon.name = 'wizard-staff'
  weapon.position.set(0.46, 0.96, 0.18)
  body.add(weapon)

  const robe = new MeshStandardMaterial({ color: 0x3b356e, roughness: 0.78, metalness: 0.14 })
  const deepRobe = new MeshStandardMaterial({ color: 0x1e1a36, roughness: 0.86, metalness: 0.12 })
  const gold = new MeshStandardMaterial({ color: 0xd6b16a, roughness: 0.45, metalness: 0.52 })
  const face = new MeshStandardMaterial({ color: 0xcab6a1, roughness: 0.88 })
  const arcane = new MeshStandardMaterial({
    color: 0x8bc2ff,
    emissive: 0x3b76e8,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.15,
  })
  const marker = createMarkerMaterial(0x88b8ff, 0x3464c9)

  // Flowing skirt + robe torso + high arcane mantle
  addMesh(body, new CylinderGeometry(0.24, 0.46, 0.88, 8), deepRobe, [0, 0.48, 0])
  addMesh(body, new CylinderGeometry(0.24, 0.31, 0.66, 8), robe, [0, 1.12, 0])
  addMesh(body, new CylinderGeometry(0.36, 0.26, 0.24, 8), gold, [0, 1.38, -0.02])
  addMesh(body, new CylinderGeometry(0.09, 0.12, 0.52, 6), robe, [-0.34, 1.04, 0.04])
  addMesh(body, new CylinderGeometry(0.09, 0.12, 0.52, 6), robe, [0.34, 1.04, 0.04])
  addMesh(body, new SphereGeometry(0.185, 12, 10), face, [0, 1.62, 0.02])
  // Pointed mystic hood/hat for unmistakable top-down silhouette
  const hatBrim = addMesh(body, new CylinderGeometry(0.34, 0.38, 0.06, 9), deepRobe, [0, 1.76, -0.01])
  hatBrim.rotation.x = -0.08
  const hatCone = addMesh(body, new ConeGeometry(0.24, 0.52, 8), robe, [0, 2.02, -0.04])
  hatCone.rotation.x = -0.18
  addMesh(body, new OctahedronGeometry(0.11, 0), arcane, [0, 1.18, 0.28])

  // Staff + glowing crystal orb
  const shaft = new Mesh(new CylinderGeometry(0.036, 0.044, 1.55, 6), gold)
  shaft.position.set(0, 0.16, 0)
  weapon.add(shaft)
  const ring = new Mesh(new TorusGeometry(0.14, 0.025, 6, 14), gold)
  ring.position.set(0, 0.98, 0)
  weapon.add(ring)
  const crystal = new Mesh(new OctahedronGeometry(0.11, 0), arcane)
  crystal.position.set(0, 0.98, 0)
  weapon.add(crystal)

  addFootMarker(root, marker)
  return { root, body, weapon }
}

function createDemonHunterProxy(): PlayerProxy {
  const root = new Group()
  root.name = 'player-proxy-demonHunter'

  const body = new Group()
  body.name = 'player-body'
  root.add(body)
  const weapon = new Group()
  weapon.name = 'demonHunter-crossbow'
  weapon.position.set(0.38, 1.05, 0.28)
  body.add(weapon)

  const coat = new MeshStandardMaterial({ color: 0x22232c, roughness: 0.78, metalness: 0.24 })
  const crimson = new MeshStandardMaterial({ color: 0x732833, roughness: 0.74, metalness: 0.16 })
  const silver = new MeshStandardMaterial({ color: 0xb7bec7, roughness: 0.42, metalness: 0.62 })
  const amber = new MeshStandardMaterial({
    color: 0xf4b060,
    emissive: 0xc26520,
    emissiveIntensity: 0.78,
    roughness: 0.3,
    metalness: 0.2,
  })
  const marker = createMarkerMaterial(0xe89c54, 0x9c551c)

  // Agile legs, tapered trench coat, crimson cloak & scarf, cowled hood
  addMesh(body, new CylinderGeometry(0.1, 0.13, 0.62, 6), coat, [-0.15, 0.34, 0])
  addMesh(body, new CylinderGeometry(0.1, 0.13, 0.62, 6), coat, [0.15, 0.34, 0])
  addMesh(body, new CylinderGeometry(0.24, 0.31, 0.72, 7), coat, [0, 1.0, 0])
  const cloak = addMesh(body, new BoxGeometry(0.56, 0.92, 0.1), crimson, [0, 0.88, -0.22])
  cloak.rotation.x = 0.16
  addMesh(body, new TorusGeometry(0.24, 0.065, 6, 12), crimson, [0, 1.38, 0]).rotation.x = Math.PI / 2
  addMesh(body, new CylinderGeometry(0.1, 0.1, 0.5, 6), coat, [-0.34, 1.02, 0.08])
  addMesh(body, new CylinderGeometry(0.1, 0.1, 0.5, 6), coat, [0.34, 1.02, 0.12])
  // Hooded cowl + visor glow
  addMesh(body, new DodecahedronGeometry(0.23, 0), coat, [0, 1.62, -0.02])
  addMesh(body, new BoxGeometry(0.2, 0.055, 0.08), amber, [0, 1.62, 0.18])
  addMesh(body, new BoxGeometry(0.16, 0.12, 0.12), silver, [-0.32, 1.24, 0])
  addMesh(body, new BoxGeometry(0.16, 0.12, 0.12), silver, [0.32, 1.24, 0])

  // Forward-held heavy crossbow
  const stock = new Mesh(new BoxGeometry(0.1, 0.1, 0.56), coat)
  stock.position.set(0, 0, 0.18)
  weapon.add(stock)
  const prod = new Mesh(new BoxGeometry(0.68, 0.06, 0.09), silver)
  prod.position.set(0, 0.02, 0.38)
  weapon.add(prod)
  const boltTip = new Mesh(new ConeGeometry(0.055, 0.24, 5), amber)
  boltTip.rotation.x = Math.PI / 2
  boltTip.position.set(0, 0.04, 0.52)
  weapon.add(boltTip)

  addFootMarker(root, marker)
  return { root, body, weapon }
}

function addMesh(
  parent: Group,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  position: [number, number, number],
  scale?: [number, number, number],
): Mesh {
  const mesh = new Mesh(geometry, material)
  mesh.position.set(...position)
  if (scale) mesh.scale.set(...scale)
  parent.add(mesh)
  return mesh
}

function createMarkerMaterial(color: number, emissive: number): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 0.8,
    roughness: 0.35,
    transparent: true,
    opacity: 0.72,
  })
}

function addFootMarker(root: Group, material: MeshStandardMaterial): void {
  const footMarker = new Mesh(new TorusGeometry(0.55, 0.035, 6, 36), material)
  footMarker.name = 'player-ground-marker'
  footMarker.rotation.x = Math.PI / 2
  footMarker.position.y = 0.015
  root.add(footMarker)
}
