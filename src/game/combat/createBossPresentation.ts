import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  RingGeometry,
} from 'three'
import type { BossEntityState } from '../simulation/types'
import { ASHEN_WARDEN_DEFINITION } from '../simulation/ashenWarden'
import { BARBARIAN_CLASS_DATA } from '../simulation/barbarian'

export interface BossPresentation {
  root: Group
  body: Group
  weapon: Group
  healthBar: Group
  healthBarMesh: InstancedMesh
  healthBarTransform: Object3D
  lastHealth: number
  heavyTelegraph: Mesh
  slamTelegraph: Mesh
  heavyMaterial: MeshBasicMaterial
  slamMaterial: MeshBasicMaterial
  bodyMaterial: MeshStandardMaterial
}

export function createBossPresentation(): BossPresentation {
  const root = new Group()
  root.name = 'ashen-warden'
  const body = new Group()
  root.add(body)

  const bodyMaterial = new MeshStandardMaterial({
    color: 0x343b40,
    roughness: 0.82,
    metalness: 0.35,
    emissive: 0x54211b,
    emissiveIntensity: 0.12,
  })
  const armorMaterial = new MeshStandardMaterial({
    color: 0x252b31,
    roughness: 0.74,
    metalness: 0.54,
  })
  const boneMaterial = new MeshStandardMaterial({
    color: 0x9a8065,
    roughness: 0.9,
    metalness: 0.08,
  })
  const hornMaterial = new MeshStandardMaterial({
    color: 0x8e4a39,
    emissive: 0x4d1c17,
    emissiveIntensity: 0.38,
    roughness: 0.72,
    metalness: 0.12,
  })

  const torso = new Mesh(new CylinderGeometry(0.5, 0.68, 1.35, 8), bodyMaterial)
  torso.position.y = 1.45
  body.add(torso)

  const shoulders = new Mesh(new BoxGeometry(1.62, 0.4, 0.6), armorMaterial)
  shoulders.position.set(0, 1.92, 0)
  body.add(shoulders)

  const head = new Mesh(new DodecahedronGeometry(0.4, 0), boneMaterial)
  head.position.set(0, 2.36, 0.08)
  body.add(head)

  const horns = new InstancedMesh(new ConeGeometry(0.18, 0.72, 5), hornMaterial, 2)
  const hornTransform = new Object3D()
  for (let index = 0; index < 2; index += 1) {
    hornTransform.position.set(index === 0 ? -0.3 : 0.3, 2.7, 0.03)
    hornTransform.rotation.z = index === 0 ? 0.38 : -0.38
    hornTransform.updateMatrix()
    horns.setMatrixAt(index, hornTransform.matrix)
  }
  horns.instanceMatrix.needsUpdate = true
  body.add(horns)

  const limbs = new InstancedMesh(
    new CylinderGeometry(1, 1, 1, 7),
    armorMaterial,
    4,
  )
  const limbTransform = new Object3D()
  const limbSpecs = [
    { x: -0.35, y: 0.48, z: 0, sx: 0.25, sy: 0.76, rz: 0.08 },
    { x: 0.35, y: 0.48, z: 0, sx: 0.25, sy: 0.76, rz: -0.08 },
    { x: -0.82, y: 1.67, z: 0.02, sx: 0.2, sy: 0.86, rz: 0.24 },
    { x: 0.82, y: 1.67, z: 0.02, sx: 0.2, sy: 0.86, rz: -0.24 },
  ]
  limbSpecs.forEach((spec, index) => {
    limbTransform.position.set(spec.x, spec.y, spec.z)
    limbTransform.rotation.set(0, 0, spec.rz)
    limbTransform.scale.set(spec.sx, spec.sy, spec.sx)
    limbTransform.updateMatrix()
    limbs.setMatrixAt(index, limbTransform.matrix)
    limbs.setColorAt(index, new Color(index < 2 ? 0x282e34 : 0x4b5051))
  })
  limbs.instanceMatrix.needsUpdate = true
  if (limbs.instanceColor) limbs.instanceColor.needsUpdate = true
  body.add(limbs)

  const weapon = new Group()
  weapon.position.set(0.92, 1.35, 0.16)
  body.add(weapon)
  const handle = new Mesh(new CylinderGeometry(0.075, 0.09, 1.2, 6), boneMaterial)
  handle.position.y = -0.16
  weapon.add(handle)
  const hammerHead = new Mesh(new BoxGeometry(0.84, 0.52, 0.58), armorMaterial)
  hammerHead.position.y = 0.43
  weapon.add(hammerHead)
  const hammerCrest = new Mesh(new DodecahedronGeometry(0.33, 0), hornMaterial)
  hammerCrest.position.set(0, 0.45, 0.34)
  weapon.add(hammerCrest)

  const healthBar = new Group()
  const healthBarGeometry = new BoxGeometry(1, 1, 1)
  const healthBarMaterial = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })
  const healthBarMesh = new InstancedMesh(healthBarGeometry, healthBarMaterial, 2)
  const healthBarTransform = new Object3D()
  healthBarMesh.setColorAt(0, new Color(0x171719))
  healthBarMesh.setColorAt(1, new Color(0xa1413b))
  setBoxTransform(healthBarTransform, 0, 0, 0, 2.62, 0.16, 0.04)
  healthBarMesh.setMatrixAt(0, healthBarTransform.matrix)
  setBoxTransform(healthBarTransform, 0, 0, 0.03, 2.5, 0.09, 0.05)
  healthBarMesh.setMatrixAt(1, healthBarTransform.matrix)
  healthBarMesh.instanceMatrix.needsUpdate = true
  if (healthBarMesh.instanceColor) healthBarMesh.instanceColor.needsUpdate = true
  healthBar.add(healthBarMesh)
  healthBar.position.y = 3.48
  root.add(healthBar)

  const heavyArc = Math.acos(ASHEN_WARDEN_DEFINITION.heavyStrike.facingDot) * 2
  const heavyStart = Math.PI / 2 - heavyArc / 2
  const heavyMaterial = new MeshBasicMaterial({
    color: 0xe59a71,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    side: DoubleSide,
  })
  const slamMaterial = new MeshBasicMaterial({
    color: 0xd46750,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    side: DoubleSide,
  })
  const heavyTelegraph = new Mesh(
    new RingGeometry(
      ASHEN_WARDEN_DEFINITION.heavyStrike.range
        + BARBARIAN_CLASS_DATA.colliderRadius
        - 0.1,
      ASHEN_WARDEN_DEFINITION.heavyStrike.range
        + BARBARIAN_CLASS_DATA.colliderRadius,
      36,
      1,
      heavyStart,
      heavyArc,
    ),
    heavyMaterial,
  )
  heavyTelegraph.rotation.x = Math.PI / 2
  heavyTelegraph.position.y = 0.04
  root.add(heavyTelegraph)

  const slamTelegraph = new Mesh(
    new RingGeometry(
      ASHEN_WARDEN_DEFINITION.groundSlam.range
        + BARBARIAN_CLASS_DATA.colliderRadius
        - 0.1,
      ASHEN_WARDEN_DEFINITION.groundSlam.range
        + BARBARIAN_CLASS_DATA.colliderRadius,
      48,
      1,
    ),
    slamMaterial,
  )
  slamTelegraph.rotation.x = Math.PI / 2
  slamTelegraph.position.y = 0.045
  root.add(slamTelegraph)

  return {
    root,
    body,
    weapon,
    healthBar,
    healthBarMesh,
    healthBarTransform,
    lastHealth: -1,
    heavyTelegraph,
    slamTelegraph,
    heavyMaterial,
    slamMaterial,
    bodyMaterial,
  }
}

export function updateBossPresentation(
  presentation: BossPresentation,
  boss: BossEntityState,
): void {
  const transform = boss.components.transform
  const health = boss.components.health
  const combat = boss.combat
  const alive = !health.isDead
  presentation.root.position.set(
    transform.position.x,
    transform.position.y,
    transform.position.z,
  )
  presentation.root.rotation.y = transform.rotationY
  presentation.healthBar.rotation.y = -transform.rotationY

  if (health.current !== presentation.lastHealth) {
    const fraction = Math.max(0, health.current / health.maximum)
    setBoxTransform(
      presentation.healthBarTransform,
      -(1 - fraction) * 1.25,
      0,
      0.03,
      2.5 * fraction,
      0.09,
      0.05,
    )
    presentation.healthBarMesh.setMatrixAt(1, presentation.healthBarTransform.matrix)
    presentation.healthBarMesh.instanceMatrix.needsUpdate = true
    presentation.lastHealth = health.current
  }

  presentation.healthBar.visible = alive
  presentation.bodyMaterial.emissiveIntensity = (combat.enraged ? 0.78 : 0.12)
    + Math.min(1, combat.hitFlashRemaining / 0.16) * 1.4
  presentation.bodyMaterial.emissive.setHex(combat.enraged ? 0xc13e25 : 0x54211b)
  presentation.heavyMaterial.opacity = 0.52 + Math.sin(combat.timer * 18) * 0.13
  presentation.slamMaterial.opacity = 0.42 + Math.sin(combat.timer * 15) * 0.16
  presentation.heavyTelegraph.visible = alive
    && combat.state === 'attack'
    && combat.attackPhase === 'windup'
    && combat.attackType === 'heavyStrike'
  presentation.slamTelegraph.visible = alive
    && combat.state === 'attack'
    && combat.attackPhase === 'windup'
    && combat.attackType === 'groundSlam'

  const windupProgress = combat.state === 'attack' && combat.attackType === 'heavyStrike'
    ? Math.min(1, combat.timer / ASHEN_WARDEN_DEFINITION.heavyStrike.windup)
    : combat.state === 'recovery' && combat.attackType === 'heavyStrike'
      ? Math.max(0, 1 - combat.timer / ASHEN_WARDEN_DEFINITION.heavyStrike.recovery)
      : 0
  presentation.weapon.rotation.z = -windupProgress * (combat.enraged ? 0.9 : 0.68)
  presentation.body.rotation.x = combat.state === 'attack' && combat.attackType === 'groundSlam'
    ? -0.12 * windupProgress
    : 0

  if (alive) {
    presentation.root.visible = true
    presentation.body.scale.setScalar(combat.enraged ? 1.05 : 1)
  } else {
    const progress = Math.min(1, combat.deathElapsed / 1)
    presentation.root.visible = progress < 1
    presentation.body.scale.set(1, Math.max(0.04, 1 - progress), 1)
    presentation.heavyTelegraph.visible = false
    presentation.slamTelegraph.visible = false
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
