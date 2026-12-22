import {
  BoxGeometry,
  CircleGeometry,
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
  OctahedronGeometry,
  RingGeometry,
  TorusGeometry,
} from 'three'
import type { BossEntityState } from '../simulation/types'
import { ASHEN_WARDEN_DEFINITION } from '../simulation/ashenWarden'
import { BARBARIAN_CLASS_DATA } from '../simulation/barbarian'
import { getArmorMetalTextures } from '../visuals/proceduralTextures'

export interface BossPresentation {
  root: Group
  body: Group
  torso: Group
  leftLeg: Group
  rightLeg: Group
  leftArm: Group
  rightArm: Group
  cape: Group
  weapon: Group
  enrageAura: Mesh
  healthBar: Group
  healthBarMesh: InstancedMesh
  healthBarTransform: Object3D
  lastHealth: number
  heavyTelegraph: Mesh
  slamTelegraph: Mesh
  dashTelegraph: Mesh
  heavyMaterial: MeshBasicMaterial
  slamMaterial: MeshBasicMaterial
  dashMaterial: MeshBasicMaterial
  bodyMaterial: MeshStandardMaterial
  furnaceMaterial: MeshStandardMaterial
}

export function createBossPresentation(): BossPresentation {
  const root = new Group()
  root.name = 'ashen-warden'
  const shadow = new Mesh(
    new CircleGeometry(1.28, 28),
    new MeshBasicMaterial({ color: 0x030508, transparent: true, opacity: 0.62, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.016
  root.add(shadow)
  const body = new Group()
  root.add(body)

  const metalBump = getArmorMetalTextures()?.metalBump ?? null
  const bodyMaterial = new MeshStandardMaterial({
    color: 0x353c46,
    roughness: 0.6,
    metalness: 0.56,
    bumpMap: metalBump,
    bumpScale: 0.045,
    emissive: 0x54211b,
    emissiveIntensity: 0.16,
  })
  const armorMaterial = new MeshStandardMaterial({
    color: 0x202630,
    roughness: 0.48,
    metalness: 0.72,
    bumpMap: metalBump,
    bumpScale: 0.045,
  })
  const bronzeTrim = new MeshStandardMaterial({
    color: 0xd49b52,
    roughness: 0.34,
    metalness: 0.78,
    bumpMap: metalBump,
    bumpScale: 0.03,
  })
  const boneMaterial = new MeshStandardMaterial({
    color: 0xa88f74,
    roughness: 0.86,
    metalness: 0.08,
  })
  const furnaceMaterial = new MeshStandardMaterial({
    color: 0xff9347,
    emissive: 0xd94418,
    emissiveIntensity: 1.15,
    roughness: 0.25,
    metalness: 0.15,
  })
  const bannerMaterial = new MeshStandardMaterial({
    color: 0x571a22,
    roughness: 0.86,
    metalness: 0.1,
  })

  // Massive armored legs (hip pivot at y=1.08)
  const leftLeg = createBossLeg(-0.36, 1.08, armorMaterial, bodyMaterial, bronzeTrim)
  const rightLeg = createBossLeg(0.36, 1.08, armorMaterial, bodyMaterial, bronzeTrim)
  body.add(leftLeg, rightLeg)

  // Colossal furnace-armored torso (waist pivot at y=1.18)
  const torso = new Group()
  torso.position.set(0, 1.18, 0)
  body.add(torso)

  addMesh(torso, new CylinderGeometry(0.56, 0.44, 1.05, 8), bodyMaterial, [0, 0.52, 0])
  addMesh(torso, new BoxGeometry(0.96, 0.64, 0.62), armorMaterial, [0, 0.64, 0.05])
  // Glowing furnace ribcage core
  addMesh(torso, new OctahedronGeometry(0.24, 0), furnaceMaterial, [0, 0.64, 0.34])
  addMesh(torso, new BoxGeometry(0.76, 0.1, 0.12), bronzeTrim, [0, 0.82, 0.36])
  addMesh(torso, new BoxGeometry(0.68, 0.1, 0.12), bronzeTrim, [0, 0.46, 0.36])
  // Heavy belt & armored waist plates
  addMesh(torso, new CylinderGeometry(0.48, 0.52, 0.24, 8), armorMaterial, [0, 0.04, 0])
  addMesh(torso, new BoxGeometry(0.24, 0.22, 0.12), bronzeTrim, [0, 0.04, 0.46])
  addMesh(torso, new BoxGeometry(0.42, 0.42, 0.1), armorMaterial, [0, -0.26, 0.38])

  // Tattered warlord cape
  const cape = new Group()
  cape.position.set(0, 1.0, -0.38)
  addMesh(cape, new BoxGeometry(1.16, 1.46, 0.08), bannerMaterial, [0, -0.7, -0.06])
  addMesh(cape, new BoxGeometry(1.22, 0.12, 0.09), bronzeTrim, [0, -1.4, -0.08])
  torso.add(cape)

  // Horned Warden skull-crown head
  const head = new Group()
  head.position.set(0, 1.14, 0.1)
  torso.add(head)
  addMesh(head, new DodecahedronGeometry(0.36, 0), boneMaterial, [0, 0.2, 0])
  addMesh(head, new BoxGeometry(0.34, 0.14, 0.24), armorMaterial, [0, 0.02, 0.14]) // iron jaw
  addMesh(head, new TorusGeometry(0.34, 0.06, 6, 10), armorMaterial, [0, 0.34, 0]).rotation.x = Math.PI / 2
  // Burning boss eyes
  addMesh(head, new BoxGeometry(0.11, 0.055, 0.06), furnaceMaterial, [-0.12, 0.22, 0.3])
  addMesh(head, new BoxGeometry(0.11, 0.055, 0.06), furnaceMaterial, [0.12, 0.22, 0.3])
  // Sweeping twin warlord horns + central crown spike + floating fiery Warden Halo
  const leftHorn = addMesh(head, new ConeGeometry(0.14, 0.78, 6), furnaceMaterial, [-0.34, 0.56, 0.02])
  leftHorn.rotation.z = 0.44
  leftHorn.rotation.x = 0.16
  const rightHorn = addMesh(head, new ConeGeometry(0.14, 0.78, 6), furnaceMaterial, [0.34, 0.56, 0.02])
  rightHorn.rotation.z = -0.44
  rightHorn.rotation.x = 0.16
  addMesh(head, new TorusGeometry(0.56, 0.04, 8, 24), furnaceMaterial, [0, 0.68, -0.04]).rotation.x = Math.PI / 2
  addMesh(head, new ConeGeometry(0.1, 0.44, 5), bronzeTrim, [0, 0.56, 0.08])

  // Left arm + obsidian spiked pauldron + heavy gauntlet
  const leftArm = new Group()
  leftArm.position.set(-0.78, 0.92, 0.04)
  torso.add(leftArm)
  addMesh(leftArm, new DodecahedronGeometry(0.36, 0), armorMaterial, [-0.08, 0.06, 0])
  addMesh(leftArm, new ConeGeometry(0.1, 0.38, 5), bronzeTrim, [-0.26, 0.34, 0]).rotation.z = 0.52
  addMesh(leftArm, new CylinderGeometry(0.19, 0.17, 0.78, 7), bodyMaterial, [0, -0.36, 0])
  addMesh(leftArm, new BoxGeometry(0.3, 0.32, 0.3), armorMaterial, [0, -0.76, 0.04])

  // Right arm + obsidian spiked pauldron + Molten Furnace Warhammer
  const rightArm = new Group()
  rightArm.position.set(0.78, 0.92, 0.04)
  torso.add(rightArm)
  addMesh(rightArm, new DodecahedronGeometry(0.38, 0), armorMaterial, [0.08, 0.06, 0])
  addMesh(rightArm, new ConeGeometry(0.11, 0.4, 5), bronzeTrim, [0.28, 0.34, 0]).rotation.z = -0.52
  addMesh(rightArm, new CylinderGeometry(0.2, 0.18, 0.78, 7), bodyMaterial, [0, -0.36, 0])
  addMesh(rightArm, new BoxGeometry(0.3, 0.32, 0.3), armorMaterial, [0, -0.76, 0.04])

  const weapon = new Group()
  weapon.position.set(0.06, -0.78, 0.24)
  rightArm.add(weapon)
  addMesh(weapon, new CylinderGeometry(0.075, 0.09, 1.8, 7), boneMaterial, [0, 0.46, 0])
  addMesh(weapon, new BoxGeometry(0.92, 0.58, 0.62), armorMaterial, [0, 1.32, 0])
  addMesh(weapon, new BoxGeometry(0.98, 0.14, 0.68), bronzeTrim, [0, 1.32, 0])
  addMesh(weapon, new OctahedronGeometry(0.28, 0), furnaceMaterial, [0, 1.32, 0.34])
  addMesh(weapon, new OctahedronGeometry(0.24, 0), furnaceMaterial, [0, 1.32, -0.34])
  addMesh(weapon, new ConeGeometry(0.14, 0.42, 5), bronzeTrim, [0, 1.8, 0])

  // Enraged flame aura ring at boss feet
  const enrageAura = new Mesh(
    new TorusGeometry(1.18, 0.065, 6, 36),
    new MeshBasicMaterial({
      color: 0xff4d2a,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  )
  enrageAura.rotation.x = Math.PI / 2
  enrageAura.position.y = 0.03
  enrageAura.visible = false
  root.add(enrageAura)

  // Overhead health bar
  const healthBar = new Group()
  const healthBarGeometry = new BoxGeometry(1, 1, 1)
  const healthBarMaterial = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })
  const healthBarMesh = new InstancedMesh(healthBarGeometry, healthBarMaterial, 2)
  const healthBarTransform = new Object3D()
  healthBarMesh.setColorAt(0, new Color(0x171719))
  healthBarMesh.setColorAt(1, new Color(0xb53c34))
  setBoxTransform(healthBarTransform, 0, 0, 0, 2.66, 0.16, 0.04)
  healthBarMesh.setMatrixAt(0, healthBarTransform.matrix)
  setBoxTransform(healthBarTransform, 0, 0, 0.03, 2.54, 0.09, 0.05)
  healthBarMesh.setMatrixAt(1, healthBarTransform.matrix)
  healthBarMesh.instanceMatrix.needsUpdate = true
  if (healthBarMesh.instanceColor) healthBarMesh.instanceColor.needsUpdate = true
  healthBar.add(healthBarMesh)
  healthBar.position.y = 3.62
  root.add(healthBar)

  // Telegraphs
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

  // Dash Cleave / Flame Wave forward crimson lane telegraph
  const dashMaterial = new MeshBasicMaterial({
    color: 0xff4638,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    side: DoubleSide,
  })
  const dashGeo = new BoxGeometry(1.55, 0.025, 5.2)
  dashGeo.translate(0, 0, 2.6)
  const dashTelegraph = new Mesh(dashGeo, dashMaterial)
  dashTelegraph.name = 'boss-dash-telegraph'
  dashTelegraph.position.y = 0.044
  dashTelegraph.visible = false
  root.add(dashTelegraph)

  return {
    root,
    body,
    torso,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    cape,
    weapon,
    enrageAura,
    healthBar,
    healthBarMesh,
    healthBarTransform,
    lastHealth: -1,
    heavyTelegraph,
    slamTelegraph,
    dashTelegraph,
    heavyMaterial,
    slamMaterial,
    dashMaterial,
    bodyMaterial,
    furnaceMaterial,
  }
}

export function updateBossPresentation(
  presentation: BossPresentation,
  boss: BossEntityState,
  elapsedTime = 0,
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
      -(1 - fraction) * 1.27,
      0,
      0.03,
      2.54 * fraction,
      0.09,
      0.05,
    )
    presentation.healthBarMesh.setMatrixAt(1, presentation.healthBarTransform.matrix)
    presentation.healthBarMesh.instanceMatrix.needsUpdate = true
    presentation.lastHealth = health.current
  }

  presentation.healthBar.visible = alive
  const slowed = combat.slowRemaining > 0
  presentation.bodyMaterial.emissive.setHex(
    slowed ? 0x3b8ec4 : combat.enraged ? 0xc8391f : 0x54211b,
  )
  presentation.bodyMaterial.emissiveIntensity = (combat.enraged ? 0.72 : slowed ? 0.45 : 0.14)
    + Math.min(1, combat.hitFlashRemaining / 0.16) * 1.4
  presentation.furnaceMaterial.emissiveIntensity = combat.enraged
    ? 1.9 + Math.sin(elapsedTime * 10) * 0.35
    : 1.15 + Math.sin(elapsedTime * 3.5) * 0.18

  presentation.enrageAura.visible = alive && combat.enraged
  if (presentation.enrageAura.visible) {
    const pulse = 1 + Math.sin(elapsedTime * 7.5) * 0.08
    presentation.enrageAura.scale.set(pulse, pulse, 1)
  }

  presentation.heavyMaterial.opacity = 0.52 + Math.sin(combat.timer * 18) * 0.13
  presentation.slamMaterial.opacity = 0.42 + Math.sin(combat.timer * 15) * 0.16
  presentation.dashMaterial.opacity = 0.5 + Math.sin(combat.timer * 20) * 0.16
  presentation.heavyTelegraph.visible = alive
    && combat.state === 'attack'
    && combat.attackPhase === 'windup'
    && combat.attackType === 'heavyStrike'
  presentation.slamTelegraph.visible = alive
    && combat.state === 'attack'
    && combat.attackPhase === 'windup'
    && combat.attackType === 'groundSlam'
  presentation.dashTelegraph.visible = alive
    && combat.state === 'attack'
    && combat.attackPhase === 'windup'
    && (combat.attackType === 'dashCleave' || combat.attackType === 'flameWave')
  if (presentation.dashTelegraph.visible) {
    const isWave = combat.attackType === 'flameWave'
    presentation.dashMaterial.color.setHex(isWave ? 0xff9438 : 0xff3b3b)
    presentation.dashTelegraph.scale.set(isWave ? 2.1 : 1, 1, isWave ? 1.25 : 1)
  }

  if (!alive) {
    const progress = Math.min(1, combat.deathElapsed / 1)
    presentation.root.visible = progress < 1
    presentation.body.rotation.x = progress * (Math.PI * 0.48)
    presentation.body.position.y = Math.max(0.12, (1 - progress) * 0.2)
    presentation.heavyTelegraph.visible = false
    presentation.slamTelegraph.visible = false
    presentation.dashTelegraph.visible = false
    return
  }

  presentation.root.visible = true
  presentation.body.scale.setScalar(combat.enraged ? 1.07 : 1)
  presentation.body.rotation.set(0, 0, 0)
  presentation.weapon.rotation.set(0.28, 0, 0)

  // Poise-Broken Stagger Kneel Pose: Boss visibly drops to one knee & glows golden-vulnerable!
  if (combat.poise && combat.poise.staggeredRemaining > 0) {
    const wobble = Math.sin(elapsedTime * 15) * 0.08
    presentation.body.position.y = -0.34
    presentation.torso.rotation.set(0.42, wobble, wobble * 0.5)
    presentation.leftLeg.rotation.x = -0.58
    presentation.rightLeg.rotation.x = 0.52
    presentation.leftArm.rotation.set(0.32, 0, 0.34)
    presentation.rightArm.rotation.set(0.45, 0, -0.3)
    presentation.bodyMaterial.emissive.setHex(0xffd24d)
    presentation.bodyMaterial.emissiveIntensity = 0.92 + Math.sin(elapsedTime * 14) * 0.24
    return
  }

  const moving = combat.state === 'chase' || combat.returningHome
  const phase = elapsedTime * (combat.enraged ? 8.2 : 6.0)
  const stride = moving ? Math.sin(phase) : 0

  presentation.leftLeg.rotation.x = stride * 0.52
  presentation.rightLeg.rotation.x = -stride * 0.52
  presentation.leftArm.rotation.set(-stride * 0.32 - 0.15, 0, 0.14)
  presentation.rightArm.rotation.set(stride * 0.25 - 0.22, 0, -0.14)
  presentation.torso.rotation.set(moving ? 0.12 : 0.04, stride * 0.08, 0)
  presentation.body.position.y = moving
    ? Math.abs(Math.sin(phase)) * 0.08
    : Math.sin(elapsedTime * 2.2) * 0.025
  presentation.cape.rotation.x = 0.15 + (moving ? 0.28 : 0) + Math.sin(elapsedTime * 3.6) * 0.05

  if (combat.state === 'attack' && combat.attackType === 'heavyStrike') {
    const p = Math.min(1, combat.timer / ASHEN_WARDEN_DEFINITION.heavyStrike.windup)
    presentation.torso.rotation.y = -0.58 * p
    presentation.torso.rotation.x = -0.14 * p
    presentation.rightArm.rotation.x = -2.25 * p - 0.2
    presentation.weapon.rotation.x = 0.5 * p
  } else if (combat.state === 'recovery' && combat.attackType === 'heavyStrike') {
    const settle = Math.max(0, 1 - combat.timer / ASHEN_WARDEN_DEFINITION.heavyStrike.recovery)
    presentation.torso.rotation.y = 0.52 * settle
    presentation.torso.rotation.x = 0.24 * settle
    presentation.rightArm.rotation.x = 0.95 * settle - 0.2
  } else if (combat.state === 'attack' && combat.attackType === 'groundSlam') {
    const p = Math.min(1, combat.timer / ASHEN_WARDEN_DEFINITION.groundSlam.windup)
    presentation.torso.rotation.x = -0.26 * p
    presentation.rightArm.rotation.x = -2.55 * p
    presentation.leftArm.rotation.x = -2.1 * p
    presentation.body.position.y = p * 0.18
  } else if (combat.state === 'recovery' && combat.attackType === 'groundSlam') {
    const settle = Math.max(0, 1 - combat.timer / ASHEN_WARDEN_DEFINITION.groundSlam.recovery)
    presentation.torso.rotation.x = 0.34 * settle
    presentation.rightArm.rotation.x = 1.05 * settle
    presentation.leftArm.rotation.x = 0.55 * settle
  } else if (combat.state === 'attack' && (combat.attackType === 'dashCleave' || combat.attackType === 'flameWave')) {
    const dur = combat.attackType === 'dashCleave'
      ? ASHEN_WARDEN_DEFINITION.dashCleave.windup
      : ASHEN_WARDEN_DEFINITION.flameWave.windup
    const p = Math.min(1, combat.timer / dur)
    presentation.torso.rotation.x = 0.22 * p
    presentation.torso.rotation.y = -0.78 * p
    presentation.rightArm.rotation.x = -1.65 * p
    presentation.weapon.rotation.z = -0.65 * p
  } else if (combat.state === 'recovery' && (combat.attackType === 'dashCleave' || combat.attackType === 'flameWave')) {
    const dur = combat.attackType === 'dashCleave'
      ? ASHEN_WARDEN_DEFINITION.dashCleave.recovery
      : ASHEN_WARDEN_DEFINITION.flameWave.recovery
    const settle = Math.max(0, 1 - combat.timer / dur)
    presentation.torso.rotation.y = 0.85 * settle
    presentation.rightArm.rotation.x = 0.8 * settle
  }
}

function createBossLeg(
  x: number,
  hipY: number,
  armorMat: MeshStandardMaterial,
  bodyMat: MeshStandardMaterial,
  trimMat: MeshStandardMaterial,
): Group {
  const leg = new Group()
  leg.position.set(x, hipY, 0)
  addMesh(leg, new CylinderGeometry(0.22, 0.2, 0.52, 7), bodyMat, [0, -0.26, 0])
  addMesh(leg, new BoxGeometry(0.26, 0.18, 0.26), trimMat, [0, -0.52, 0.05])
  addMesh(leg, new CylinderGeometry(0.21, 0.25, 0.5, 7), armorMat, [0, -0.8, 0])
  addMesh(leg, new BoxGeometry(0.32, 0.18, 0.44), armorMat, [0, -1.0, 0.08])
  return leg
}

function addMesh(
  parent: Group,
  geometry: BoxGeometry | ConeGeometry | CylinderGeometry | DodecahedronGeometry | OctahedronGeometry | TorusGeometry,
  material: MeshStandardMaterial,
  position: [number, number, number],
): Mesh {
  const mesh = new Mesh(geometry, material)
  mesh.position.set(...position)
  parent.add(mesh)
  return mesh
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
