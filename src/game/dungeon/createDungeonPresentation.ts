import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  RingGeometry,
  Scene,
  TorusGeometry,
  Vector2,
} from 'three'
import { DUNGEON_GATES, DUNGEON_ROOMS } from './dungeonRoom'
import { DECKS } from './terrain'
import type { DungeonGateId, DungeonState } from './types'
import { createGothicStoneTextures } from '../visuals/proceduralTextures'
import { getCombatVfxTextures } from '../visuals/runeTextures'
import { loadWorldPropModel } from '../visuals/worldModelCache'

interface GatePresentation {
  id: DungeonGateId
  root: Group
  barrier: Mesh
  barrierMat: MeshBasicMaterial
  crestMat: MeshStandardMaterial
  progress: number
}

export interface DungeonPresentation {
  markers: InstancedMesh
  layout?: DungeonState['id']
  gates: GatePresentation[]
  exitPortal: {
    group: Group
    outerRing: Mesh
    innerRing: Mesh
    beam: Mesh
    beamMat: MeshBasicMaterial
  }
  elapsed: number
}

const ROOM_COLORS: Readonly<Record<(typeof DUNGEON_ROOMS)[number]['id'], number>> = {
  entrance: 0x7cb4d6,
  combat: 0xe09652,
  elite: 0xf0aa48,
  boss: 0xe64c42,
  exit: 0x5be0a4,
}

export function createDungeonPresentation(scene: Scene): DungeonPresentation {
  const stoneTex = createGothicStoneTextures()
  const vfxTex = getCombatVfxTextures()
  if (stoneTex) {
    stoneTex.barrierMap.repeat.set(8, 1)
  }

  // Subtle glowing circular chamber borders on the floor
  const markerGeometry = new RingGeometry(0.96, 1, 44, 1)
  markerGeometry.rotateX(-Math.PI / 2)
  const markerMaterial = new MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.24,
    blending: AdditiveBlending,
    depthWrite: false,
  })
  const markers = new InstancedMesh(markerGeometry, markerMaterial, DUNGEON_ROOMS.length)
  const markerTransform = new Object3D()
  DUNGEON_ROOMS.forEach((room, index) => {
    markerTransform.position.set(room.centerX, 0.026, room.centerZ)
    markerTransform.scale.setScalar(room.radius)
    markerTransform.updateMatrix()
    markers.setMatrixAt(index, markerTransform.matrix)
    markers.setColorAt(index, new Color(ROOM_COLORS[room.id]))
  })
  markers.instanceMatrix.needsUpdate = true
  if (markers.instanceColor) markers.instanceColor.needsUpdate = true
  markers.name = 'dungeon-room-markers'
  scene.add(markers)

  // Ornate Carved Obsidian Arch Pillars + Forged-Iron Gothic Portcullis & Hellfire Runic Veil
  const pillarMat = new MeshStandardMaterial({
    color: 0x3b404c,
    map: stoneTex?.wallMap ?? null,
    normalMap: stoneTex?.wallNormal ?? null,
    normalScale: new Vector2(0.85, 0.85),
    roughness: 0.76,
    metalness: 0.22,
  })
  const ironMat = new MeshStandardMaterial({
    color: 0x262932,
    roughness: 0.36,
    metalness: 0.88,
  })
  const bronzeMat = new MeshStandardMaterial({
    color: 0xb68640,
    roughness: 0.34,
    metalness: 0.84,
  })

  const gates = DUNGEON_GATES.map((definition): GatePresentation => {
    const root = new Group()
    root.name = `dungeon-gate-${definition.id}`
    root.position.set(0, 0, definition.z)

    const isBossGate = definition.id === 'bossGate'
    const isExitGate = definition.id === 'exitGate'
    // Pure Diablo Immortal fiery amber / blood crimson / golden holy gate seals (no neon green grid!)
    const sealColor = isBossGate ? 0xe03224 : isExitGate ? 0xe8a838 : 0xd86b24

    const crestMat = new MeshStandardMaterial({
      color: sealColor,
      emissive: sealColor,
      emissiveIntensity: 1.4,
      roughness: 0.22,
      metalness: 0.25,
    })

    // Procedural fallback geometry (replaced asynchronously by our high-poly Blender Gothic Pointed-Arch Gatehouse!)
    const fallbackGroup = new Group()
    fallbackGroup.name = `gate-fallback-${definition.id}`
    for (const px of [-10.5, -2.6, 2.6, 10.5]) {
      const colH = Math.abs(px) < 4 ? definition.height + 0.9 : definition.height + 0.2
      const col = new Mesh(new BoxGeometry(0.68, colH, 0.72), pillarMat)
      col.castShadow = true
      col.position.set(px, colH / 2, 0)
      fallbackGroup.add(col)

      const cap = new Mesh(new ConeGeometry(0.48, 0.85, 4), bronzeMat)
      cap.rotation.y = Math.PI / 4
      cap.position.set(px, colH + 0.42, 0)
      fallbackGroup.add(cap)

      if (Math.abs(px) < 4) {
        const orb = new Mesh(new CylinderGeometry(0.14, 0.14, 0.52, 6), crestMat)
        orb.position.set(px, colH * 0.62, 0.38)
        fallbackGroup.add(orb)
      }
    }

    const lintel = new Mesh(new BoxGeometry(6.0, 0.44, 0.84), pillarMat)
    lintel.position.set(0, definition.height + 0.65, 0)
    fallbackGroup.add(lintel)
    const goldTrim = new Mesh(new BoxGeometry(6.2, 0.12, 0.9), bronzeMat)
    goldTrim.position.set(0, definition.height + 0.44, 0)
    fallbackGroup.add(goldTrim)

    const barGeo = new CylinderGeometry(0.045, 0.055, definition.height + 0.35, 6)
    const spearGeo = new ConeGeometry(0.085, 0.26, 4)
    for (let bx = -2.1; bx <= 2.15; bx += 0.6) {
      const bar = new Mesh(barGeo, ironMat)
      bar.position.set(bx, (definition.height + 0.2) * 0.5, 0)
      bar.castShadow = true
      fallbackGroup.add(bar)
      const tip = new Mesh(spearGeo, bronzeMat)
      tip.position.set(bx, 0.22, 0)
      tip.rotation.x = Math.PI
      fallbackGroup.add(tip)
    }
    for (const crossY of [0.85, 2.05]) {
      const crossbar = new Mesh(new BoxGeometry(4.8, 0.11, 0.14), ironMat)
      crossbar.position.set(0, crossY, 0)
      fallbackGroup.add(crossbar)
    }
    root.add(fallbackGroup)

    // Mount sculpted Blender 5.3 Gothic Pointed-Arch Gatehouse + Wrought-Iron Portcullis!
    void loadWorldPropModel('env_iron_gate_arch').then((archModel) => {
      if (!archModel) return
      fallbackGroup.visible = false
      archModel.scale.set(1.06, 0.94, 1.0)
      root.add(archModel)
    })

    // Subtle fiery Hellfire Runic Veil behind the iron portcullis (muted opacity, zero sci-fi neon glare!)
    const barrierMat = new MeshBasicMaterial({
      color: sealColor,
      map: stoneTex?.barrierMap ?? null,
      transparent: true,
      opacity: 0.26,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
    const barrier = new Mesh(new PlaneGeometry(definition.width * 0.88, definition.height * 0.92), barrierMat)
    barrier.position.set(0, definition.height * 0.46, 0.06)
    root.add(barrier)

    scene.add(root)
    return { id: definition.id, root, barrier, barrierMat, crestMat, progress: 0 }
  })

  // Celestial Victory Exit Portal (z = -11.3)
  const exitGroup = new Group()
  exitGroup.name = 'sanctum-exit-portal'
  exitGroup.position.set(0, 0.04, -11.3)

  const outerRing = new Mesh(
    new TorusGeometry(1.45, 0.09, 10, 36),
    new MeshStandardMaterial({
      color: 0xf4c86a,
      emissive: 0xc27e22,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.8,
    }),
  )
  outerRing.position.y = 1.65
  exitGroup.add(outerRing)

  const innerRing = new Mesh(
    new PlaneGeometry(2.7, 2.7),
    new MeshBasicMaterial({
      color: 0x6ef2c4,
      map: vfxTex?.runeCircle ?? null,
      transparent: true,
      opacity: 0.45,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  )
  innerRing.position.y = 1.65
  exitGroup.add(innerRing)

  const beamMat = new MeshBasicMaterial({
    color: 0x62f0be,
    transparent: true,
    opacity: 0.14,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  const beam = new Mesh(new CylinderGeometry(0.95, 1.45, 5.2, 20, 1, true), beamMat)
  beam.position.y = 2.6
  exitGroup.add(beam)
  scene.add(exitGroup)

  return {
    gates,
    markers,
    exitPortal: { group: exitGroup, outerRing, innerRing, beam, beamMat },
    elapsed: 0,
  }
}

export function updateDungeonPresentation(
  presentation: DungeonPresentation,
  dungeon: Readonly<DungeonState>,
  deltaSeconds: number,
): void {
  const delta = Math.max(0, deltaSeconds)
  presentation.elapsed += delta

  if (presentation.layout !== dungeon.id) {
    presentation.layout = dungeon.id
    const cathedral = dungeon.id === 'gloamSanctum'
    presentation.markers.visible = cathedral
    for (const gate of presentation.gates) {
      const z = gate.root.position.z
      const deck = DECKS[dungeon.id].find(([a, b]) => z >= a && z <= b)
      const width = deck && !cathedral ? deck[3] - deck[2] : 27
      gate.barrier.scale.x = width / 27
      for (const piece of gate.root.children) {
        if (Math.abs(piece.position.x) > 8) piece.visible = cathedral
      }
    }
  }

  for (const gate of presentation.gates) {
    const isOpen = dungeon.openedGates[gate.id]
    if (isOpen) {
      gate.progress = Math.min(1, gate.progress + delta * 1.9)
      gate.crestMat.color.setHex(0x5ae6b0)
      gate.crestMat.emissive.setHex(0x2eb884)
    }
    const remaining = 1 - gate.progress
    // Sink the opened arch out of the way of the follow camera.
    gate.root.position.y = -5.5 * gate.progress ** 3
    gate.root.visible = remaining > 0.01
    gate.barrier.visible = gate.root.visible
    if (gate.barrier.visible) {
      gate.barrier.position.y = (1.5 + gate.progress * 2.2)
      gate.barrier.scale.y = Math.max(0.05, remaining)
      gate.barrierMat.opacity = remaining * (0.24 + Math.sin(presentation.elapsed * 3.8) * 0.06)
      if (gate.barrierMat.map) {
        gate.barrierMat.map.offset.y = -(presentation.elapsed * 0.35) % 1
      }
    }
  }

  // Animate Celestial Exit Portal (ignites vibrantly once Boss is defeated)
  const portal = presentation.exitPortal
  const bossDone = dungeon.phase === 'complete'
  portal.innerRing.rotation.z = presentation.elapsed * (bossDone ? 1.15 : 0.35)
  portal.outerRing.rotation.y = Math.sin(presentation.elapsed * 0.7) * 0.14
  portal.beamMat.opacity = bossDone
    ? 0.34 + Math.sin(presentation.elapsed * 4.5) * 0.08
    : 0.09
  portal.beam.scale.x = bossDone ? 1.15 : 0.8
  portal.beam.scale.z = bossDone ? 1.15 : 0.8
}

export function resetDungeonPresentation(presentation: DungeonPresentation): void {
  for (const gate of presentation.gates) {
    gate.progress = 0
    gate.root.visible = true
    gate.root.position.y = 0
    gate.barrier.visible = true
    gate.barrier.scale.y = 1
    gate.barrier.position.y = 1.5
    const sealColor = gate.id === 'bossGate' ? 0xe03224 : gate.id === 'exitGate' ? 0xe8a838 : 0xd86b24
    gate.crestMat.color.setHex(sealColor)
    gate.crestMat.emissive.setHex(sealColor)
  }
}
