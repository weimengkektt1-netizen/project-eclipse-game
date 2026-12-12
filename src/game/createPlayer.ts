import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three'

export interface PlayerProxy {
  root: Group
  body: Group
  weapon: Group
}

export function createPlayer(): PlayerProxy {
  const root = new Group()
  root.name = 'player-proxy'

  const body = new Group()
  body.name = 'player-body'
  root.add(body)
  const weapon = new Group()
  weapon.name = 'barbarian-weapon'
  weapon.position.set(0.48, 1.08, 0.15)
  body.add(weapon)

  const armor = new MeshStandardMaterial({
    color: 0x426b78,
    roughness: 0.72,
    metalness: 0.22,
  })
  const darkArmor = new MeshStandardMaterial({
    color: 0x202c36,
    roughness: 0.83,
    metalness: 0.18,
  })
  const trim = new MeshStandardMaterial({
    color: 0xc28b52,
    roughness: 0.52,
    metalness: 0.45,
  })
  const face = new MeshStandardMaterial({
    color: 0xc3a88d,
    roughness: 0.9,
  })
  const accent = new MeshStandardMaterial({
    color: 0x79d5cb,
    emissive: 0x174c4a,
    roughness: 0.38,
    metalness: 0.2,
  })
  const marker = new MeshStandardMaterial({
    color: 0x74d9ce,
    emissive: 0x267d77,
    emissiveIntensity: 0.8,
    roughness: 0.35,
    transparent: true,
    opacity: 0.72,
  })

  const addMesh = (
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
    position: [number, number, number],
    scale?: [number, number, number],
  ): Mesh => {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(...position)
    if (scale) mesh.scale.set(...scale)
    body.add(mesh)
    return mesh
  }

  addMesh(new CylinderGeometry(0.29, 0.39, 0.72, 7), armor, [0, 1.08, 0])
  addMesh(new BoxGeometry(0.46, 0.72, 0.12), darkArmor, [0, 0.98, -0.24])
  addMesh(new CylinderGeometry(0.12, 0.16, 0.54, 6), darkArmor, [-0.16, 0.37, 0])
  addMesh(new CylinderGeometry(0.12, 0.16, 0.54, 6), darkArmor, [0.16, 0.37, 0])
  addMesh(new CylinderGeometry(0.13, 0.12, 0.54, 6), armor, [-0.4, 1.0, 0])
  addMesh(new CylinderGeometry(0.13, 0.12, 0.54, 6), armor, [0.4, 1.0, 0])
  addMesh(new SphereGeometry(0.2, 12, 10), face, [0, 1.64, 0])
  addMesh(new DodecahedronGeometry(0.235, 0), darkArmor, [0, 1.76, 0])
  addMesh(new BoxGeometry(0.12, 0.1, 0.08), trim, [0, 1.69, 0.2])
  addMesh(new DodecahedronGeometry(0.095, 0), accent, [0, 1.12, 0.34])
  addMesh(new SphereGeometry(0.17, 8, 6), trim, [-0.37, 1.25, 0])
  addMesh(new SphereGeometry(0.17, 8, 6), trim, [0.37, 1.25, 0])

  const grip = new Mesh(new CylinderGeometry(0.045, 0.055, 0.3, 6), trim)
  grip.position.y = -0.02
  weapon.add(grip)
  const blade = new Mesh(new BoxGeometry(0.14, 0.62, 0.065), darkArmor)
  blade.position.set(0, 0.39, 0)
  weapon.add(blade)
  const bladeEdge = new Mesh(new BoxGeometry(0.035, 0.57, 0.018), accent)
  bladeEdge.position.set(0.075, 0.39, 0.01)
  weapon.add(bladeEdge)

  const footMarker = new Mesh(new TorusGeometry(0.55, 0.035, 6, 36), marker)
  footMarker.name = 'player-ground-marker'
  footMarker.rotation.x = Math.PI / 2
  footMarker.position.y = 0.015
  root.add(footMarker)

  return { root, body, weapon }
}
