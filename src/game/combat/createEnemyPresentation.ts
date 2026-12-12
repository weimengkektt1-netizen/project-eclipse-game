import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  ConeGeometry,
  DoubleSide,
  DodecahedronGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  RingGeometry,
} from 'three'
import { BARBARIAN_CLASS_DATA } from '../simulation/barbarian'
import { ENEMY_DEFINITIONS } from '../simulation/enemies'
import type { EnemyEntityState, EnemyType } from '../simulation/types'

export interface EnemyPresentation {
  root: Group
  healthBar: Group
  healthBarMesh: InstancedMesh
  healthBarTransform: Object3D
  lastHealth: number
  telegraph: Mesh
  bodyMaterial: MeshStandardMaterial
  elite: boolean
}

export function createEnemyPresentation(enemyType: EnemyType = 'ashenReaver'): EnemyPresentation {
  const elite = enemyType === 'ashenReaverElite'
  const root = new Group()
  root.name = enemyType

  const bodyMaterial = new MeshStandardMaterial({
    color: elite ? 0x75463a : 0x554340,
    roughness: 0.88,
    metalness: 0.12,
    emissive: elite ? 0xb54a26 : 0x6f221c,
    emissiveIntensity: elite ? 0.2 : 0.05,
  })
  const limbMaterial = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.24,
  })
  const boneMaterial = new MeshStandardMaterial({
    color: 0x92816d,
    roughness: 0.96,
  })
  const healthBarMaterial = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
  })
  const definition = ENEMY_DEFINITIONS[enemyType]
  const telegraphRange = definition.attackRange + BARBARIAN_CLASS_DATA.colliderRadius
  const telegraphArc = Math.acos(0.45) * 2
  const telegraphStart = Math.PI / 2 - telegraphArc / 2
  const telegraphMaterial = new MeshBasicMaterial({
    color: 0xe19170,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: DoubleSide,
  })

  const torso = new Mesh(new CylinderGeometry(0.28, 0.38, 0.76, 8), bodyMaterial)
  torso.position.y = 0.88
  root.add(torso)

  const shoulders = new Mesh(
    new BoxGeometry(elite ? 1.08 : 0.9, elite ? 0.28 : 0.23, 0.34),
    new MeshStandardMaterial({ color: 0x292d32, roughness: 0.82, metalness: 0.24 }),
  )
  shoulders.position.set(0, 1.2, 0)
  root.add(shoulders)

  if (elite) {
    const crest = new InstancedMesh(
      new ConeGeometry(0.15, 0.48, 5),
      new MeshStandardMaterial({
        color: 0xd18a52,
        emissive: 0x642b16,
        emissiveIntensity: 0.55,
        roughness: 0.7,
        metalness: 0.18,
      }),
      2,
    )
    const crestTransform = new Object3D()
    for (let index = 0; index < 2; index += 1) {
      crestTransform.position.set(index === 0 ? -0.18 : 0.18, 1.62, 0.02)
      crestTransform.rotation.z = index === 0 ? 0.32 : -0.32
      crestTransform.updateMatrix()
      crest.setMatrixAt(index, crestTransform.matrix)
    }
    crest.instanceMatrix.needsUpdate = true
    root.add(crest)
  }

  const head = new Mesh(new DodecahedronGeometry(0.25, 0), boneMaterial)
  head.position.set(0, 1.48, 0.06)
  root.add(head)

  const limbGeometry = new CylinderGeometry(1, 1, 1, 6)
  const limbs = new InstancedMesh(limbGeometry, limbMaterial, 6)
  const limbTransform = new Object3D()
  const limbSpecs = [
    { x: -0.19, y: 1.68, z: 0.03, sx: 0.065, sy: 0.38, sz: 0.065, rz: 0.55, color: 0x92816d },
    { x: 0.19, y: 1.68, z: 0.03, sx: 0.065, sy: 0.38, sz: 0.065, rz: -0.55, color: 0x92816d },
    { x: -0.16, y: 0.35, z: 0, sx: 0.14, sy: 0.42, sz: 0.14, rz: 0, color: 0x292d32 },
    { x: 0.16, y: 0.35, z: 0, sx: 0.14, sy: 0.42, sz: 0.14, rz: 0, color: 0x292d32 },
    { x: -0.43, y: 0.97, z: 0.02, sx: 0.12, sy: 0.5, sz: 0.12, rz: 0.24, color: 0x554340 },
    { x: 0.43, y: 0.97, z: 0.02, sx: 0.12, sy: 0.5, sz: 0.12, rz: -0.24, color: 0x554340 },
  ]
  limbSpecs.forEach((spec, index) => {
    limbTransform.position.set(spec.x, spec.y, spec.z)
    limbTransform.rotation.set(0, 0, spec.rz)
    limbTransform.scale.set(spec.sx, spec.sy, spec.sz)
    limbTransform.updateMatrix()
    limbs.setMatrixAt(index, limbTransform.matrix)
    limbs.setColorAt(index, new Color(spec.color))
  })
  limbs.instanceMatrix.needsUpdate = true
  if (limbs.instanceColor) limbs.instanceColor.needsUpdate = true
  root.add(limbs)

  const cleaver = new Mesh(
    new BoxGeometry(elite ? 0.2 : 0.16, elite ? 0.78 : 0.56, 0.06),
    new MeshStandardMaterial({ color: 0x292d32, roughness: 0.82, metalness: 0.24 }),
  )
  cleaver.position.set(0.54, 0.83, 0.2)
  cleaver.rotation.z = -0.3
  root.add(cleaver)

  const healthBar = new Group()
  healthBar.name = 'enemy-health-bar'
  const healthBarGeometry = new BoxGeometry(1, 1, 1)
  const healthBarMesh = new InstancedMesh(healthBarGeometry, healthBarMaterial, 2)
  const healthBarTransform = new Object3D()
  healthBarMesh.setColorAt(0, new Color(0x171719))
  healthBarMesh.setColorAt(1, new Color(0x9c3e37))
  setBoxTransform(healthBarTransform, 0, 0, 0, 1.02, 0.105, 0.035)
  healthBarMesh.setMatrixAt(0, healthBarTransform.matrix)
  setBoxTransform(healthBarTransform, 0, 0, 0.025, 0.94, 0.055, 0.04)
  healthBarMesh.setMatrixAt(1, healthBarTransform.matrix)
  healthBarMesh.instanceMatrix.needsUpdate = true
  if (healthBarMesh.instanceColor) healthBarMesh.instanceColor.needsUpdate = true
  healthBar.add(healthBarMesh)
  healthBar.position.y = 2.12
  root.add(healthBar)

  const telegraph = new Mesh(
    new RingGeometry(
      telegraphRange - 0.12,
      telegraphRange,
      32,
      1,
      telegraphStart,
      telegraphArc,
    ),
    telegraphMaterial,
  )
  telegraph.name = 'enemy-attack-telegraph'
  telegraph.rotation.x = Math.PI / 2
  telegraph.position.y = 0.035
  telegraph.visible = false
  root.add(telegraph)

  return {
    root,
    healthBar,
    healthBarMesh,
    healthBarTransform,
    lastHealth: -1,
    telegraph,
    bodyMaterial,
    elite,
  }
}

export function updateEnemyPresentation(
  presentation: EnemyPresentation,
  enemy: EnemyEntityState,
): void {
  const transform = enemy.components.transform
  const health = enemy.components.health
  const combat = enemy.combat
  const alive = !health.isDead

  presentation.root.position.set(
    transform.position.x,
    transform.position.y,
    transform.position.z,
  )
  presentation.root.rotation.y = transform.rotationY
  presentation.healthBar.rotation.y = -transform.rotationY

  const healthFraction = Math.max(0, health.current / health.maximum)
  if (health.current !== presentation.lastHealth) {
    setBoxTransform(
      presentation.healthBarTransform,
      -(1 - healthFraction) * 0.47,
      0,
      0.025,
      0.94 * healthFraction,
      0.055,
      0.04,
    )
    presentation.healthBarMesh.setMatrixAt(1, presentation.healthBarTransform.matrix)
    presentation.healthBarMesh.instanceMatrix.needsUpdate = true
    presentation.lastHealth = health.current
  }
  presentation.healthBar.visible = alive
  presentation.bodyMaterial.emissiveIntensity = 0.05
    + (presentation.elite ? 0.16 : 0)
    + Math.min(1, combat.hitFlashRemaining / 0.16) * 1.55

  presentation.telegraph.visible = alive
    && combat.state === 'attack'
    && combat.attackPhase === 'windup'
  if (presentation.telegraph.visible) {
    const pulse = 0.94 + Math.sin(combat.timer * 18) * 0.08
    presentation.telegraph.scale.set(pulse, pulse, pulse)
  }

  if (alive) {
    presentation.root.visible = true
    const scale = presentation.elite ? 1.22 : 1
    presentation.root.scale.set(scale, scale, scale)
  } else {
    const deathProgress = Math.min(1, combat.deathElapsed / 0.62)
    presentation.root.visible = deathProgress < 1
    presentation.root.scale.set(1, Math.max(0.04, 1 - deathProgress), 1)
    presentation.telegraph.visible = false
  }
}

function setBoxTransform(
  transform: Object3D,
  x: number,
  y: number,
  z: number,
  scaleX: number,
  scaleY: number,
  scaleZ: number,
): void {
  transform.position.set(x, y, z)
  transform.scale.set(scaleX, scaleY, scaleZ)
  transform.updateMatrix()
}
