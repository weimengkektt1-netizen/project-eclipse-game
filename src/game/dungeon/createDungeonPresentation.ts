import {
  BoxGeometry,
  Color,
  InstancedMesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  RingGeometry,
  Scene,
} from 'three'
import { DUNGEON_GATES, DUNGEON_ROOMS } from './dungeonRoom'
import type { DungeonGateId, DungeonState } from './types'

interface GatePresentation {
  id: DungeonGateId
  root: InstancedMesh
  progress: number
}

export interface DungeonPresentation {
  gates: GatePresentation[]
}

const ROOM_COLORS: Readonly<Record<(typeof DUNGEON_ROOMS)[number]['id'], number>> = {
  entrance: 0x73949a,
  combat: 0x9a6847,
  elite: 0xb47c4c,
  boss: 0x9a4641,
  exit: 0x789681,
}

export function createDungeonPresentation(scene: Scene): DungeonPresentation {
  const markerGeometry = new RingGeometry(0.97, 1, 36, 1)
  markerGeometry.rotateX(-Math.PI / 2)
  const markerMaterial = new MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
  })
  const markers = new InstancedMesh(markerGeometry, markerMaterial, DUNGEON_ROOMS.length)
  const markerTransform = new Object3D()
  DUNGEON_ROOMS.forEach((room, index) => {
    markerTransform.position.set(room.centerX, 0.025, room.centerZ)
    markerTransform.scale.setScalar(room.radius)
    markerTransform.updateMatrix()
    markers.setMatrixAt(index, markerTransform.matrix)
    markers.setColorAt(index, new Color(ROOM_COLORS[room.id]))
  })
  markers.instanceMatrix.needsUpdate = true
  if (markers.instanceColor) markers.instanceColor.needsUpdate = true
  markers.name = 'dungeon-room-markers'
  scene.add(markers)

  const gateGeometry = new BoxGeometry(1, 1, 1)
  const gateMaterial = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.56,
    emissive: 0x452a24,
    emissiveIntensity: 0.36,
  })
  const gates = DUNGEON_GATES.map((definition): GatePresentation => {
    const verticalCount = Math.floor(definition.width / 2.4) + 1
    const mesh = new InstancedMesh(gateGeometry, gateMaterial, verticalCount + 2)
    const transform = new Object3D()
    transform.position.set(0, definition.height * 0.48, 0)
    transform.scale.set(0.16, definition.height * 0.86, 0.18)
    for (let index = 0; index < verticalCount; index += 1) {
      const x = -definition.width / 2
        + index * (definition.width / (verticalCount - 1))
      transform.position.x = x
      transform.updateMatrix()
      mesh.setMatrixAt(index, transform.matrix)
      mesh.setColorAt(index, new Color(index % 2 ? 0x8c6250 : 0x776b62))
    }

    transform.position.set(0, definition.height * 0.92, 0)
    transform.scale.set(definition.width, 0.22, 0.28)
    transform.updateMatrix()
    mesh.setMatrixAt(verticalCount, transform.matrix)
    mesh.setColorAt(verticalCount, new Color(0x9a7958))
    transform.position.y = 0.13
    transform.scale.y = 0.18
    transform.updateMatrix()
    mesh.setMatrixAt(verticalCount + 1, transform.matrix)
    mesh.setColorAt(verticalCount + 1, new Color(0x655b54))

    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.position.z = definition.z
    mesh.name = `dungeon-gate-${definition.id}`
    scene.add(mesh)
    return { id: definition.id, root: mesh, progress: 0 }
  })

  return { gates }
}

export function updateDungeonPresentation(
  presentation: DungeonPresentation,
  dungeon: Readonly<DungeonState>,
  deltaSeconds: number,
): void {
  const delta = Math.max(0, deltaSeconds)
  for (const gate of presentation.gates) {
    if (dungeon.openedGates[gate.id]) {
      gate.progress = Math.min(1, gate.progress + delta * 1.8)
    }
    gate.root.position.y = gate.progress * 3.8
    gate.root.visible = gate.progress < 1
  }
}

export function resetDungeonPresentation(presentation: DungeonPresentation): void {
  for (const gate of presentation.gates) {
    gate.progress = 0
    gate.root.position.y = 0
    gate.root.visible = true
  }
}
