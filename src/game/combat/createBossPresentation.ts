import { cuirass, hornGeometry, pauldron } from '../visuals/armor'
import { markShadowCasters } from '../visuals/sceneResources'
import { loadBossBlenderModel, mountArticulatedBlenderParts } from '../visuals/worldModelCache'
import type { BlenderCreatureRigHandle } from '../visuals/worldModelCache'
import { Mantle } from '../visuals/mantle'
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
  Vector2,
} from 'three'
import { BossLanes } from '../visuals/bossLanes'
import { buildColossus, buildHierophant } from '../visuals/bossRigs'
import type { BossPalette, BossRig } from '../visuals/bossRigs'
import type { BossEntityState, BossType } from '../simulation/types'
import { BOSS_ATTACKS } from '../simulation/dungeonBosses'
import { BARBARIAN_CLASS_DATA } from '../simulation/barbarian'
import { getArmorMetalTextures } from '../visuals/proceduralTextures'

export interface BossPresentation extends BossRig {
  root: Group
  body: Group
  lanes: BossLanes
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
  blenderRig?: BlenderCreatureRigHandle
}

export function createBossPresentation(type: BossType = 'ashenWarden'): BossPresentation {
  const root = new Group()
  root.name = type
  const shadow = new Mesh(
    new CircleGeometry(1.28, 28),
    new MeshBasicMaterial({ color: 0x030508, transparent: true, opacity: 0.62, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.016
  root.add(shadow)
  const body = new Group()
  root.add(body)

  const metalNorm = getArmorMetalTextures()?.metalNormal ?? null
  const bodyMaterial = new MeshStandardMaterial({
    color: 0x232832,
    roughness: 0.56,
    metalness: 0.62,
    normalMap: metalNorm,
    normalScale: new Vector2(0.45, 0.45),
    emissive: 0x4a1a16,
    emissiveIntensity: 0.16,
  })
  const armorMaterial = new MeshStandardMaterial({
    color: 0x181d26,
    roughness: 0.42,
    metalness: 0.76,
    normalMap: metalNorm,
    normalScale: new Vector2(0.45, 0.45),
  })
  const bronzeTrim = new MeshStandardMaterial({
    color: 0xc89248,
    roughness: 0.3,
    metalness: 0.84,
    normalMap: metalNorm,
    normalScale: new Vector2(0.35, 0.35),
  })
  const furnaceMaterial = new MeshStandardMaterial({
    color: 0xff9347,
    emissive: 0xd94418,
    emissiveIntensity: 1.15,
    roughness: 0.25,
    metalness: 0.15,
  })

  const palette = { bodyMaterial, armorMaterial, bronzeTrim, furnaceMaterial }
  const rig = type === 'moltenColossus' ? buildColossus(body, palette)
    : type === 'astralHierophant' ? buildHierophant(body, palette)
      : buildWarden(body, palette)
  const lanes = new BossLanes()
  root.add(lanes)

  // Enraged flame/astral aura ring at boss feet (themed per Boss)
  const enrageAuraHex = type === 'astralHierophant'
    ? 0xb662ff
    : type === 'moltenColossus'
      ? 0xff7824
      : 0xff4238
  const enrageAura = new Mesh(
    new TorusGeometry(1.24, 0.075, 6, 36),
    new MeshBasicMaterial({
      color: enrageAuraHex,
      transparent: true,
      opacity: 0.78,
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
  healthBar.position.y = type === 'astralHierophant' ? 4.28 : 3.62
  root.add(healthBar)

  // Telegraphs
  const heavyArc = Math.acos(BOSS_ATTACKS.heavyStrike.facingDot) * 2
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
      BOSS_ATTACKS.heavyStrike.range
        + BARBARIAN_CLASS_DATA.colliderRadius
        - 0.1,
      BOSS_ATTACKS.heavyStrike.range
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
      BOSS_ATTACKS.groundSlam.range
        + BARBARIAN_CLASS_DATA.colliderRadius
        - 0.1,
      BOSS_ATTACKS.groundSlam.range
        + BARBARIAN_CLASS_DATA.colliderRadius,
      48,
      1,
    ),
    slamMaterial,
  )
  slamTelegraph.rotation.x = Math.PI / 2
  slamTelegraph.position.y = 0.045
  root.add(slamTelegraph)

  // Dash cleave forward lane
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

  markShadowCasters(body, 0.23)
  const presentation: BossPresentation = {
    root,
    body,
    ...rig,
    lanes,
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
  void loadBossBlenderModel(type).then((glb) => {
    if (!glb) return
    const preserve = rig.cape ? new Set([rig.cape]) : undefined
    presentation.blenderRig = mountArticulatedBlenderParts(glb, {
      torso: rig.torso,
      leftLeg: rig.leftLeg,
      rightLeg: rig.rightLeg,
      leftArm: rig.leftArm,
      rightArm: rig.rightArm,
      orbit: rig.orbit,
      preserve,
    })
  })
  return presentation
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
  presentation.lanes.sync(boss)
  const slowed = combat.slowRemaining > 0
  const hitFlash = Math.min(1, combat.hitFlashRemaining / 0.16)
  presentation.bodyMaterial.emissive.setHex(
    slowed ? 0x3b8ec4 : combat.enraged ? 0xc8391f : 0x54211b,
  )
  presentation.bodyMaterial.emissiveIntensity = (combat.enraged ? 0.72 : slowed ? 0.45 : 0.14)
    + hitFlash * 1.4
  presentation.furnaceMaterial.emissiveIntensity = combat.enraged
    ? 1.9 + Math.sin(elapsedTime * 10) * 0.35
    : 1.15 + Math.sin(elapsedTime * 3.5) * 0.18
  presentation.blenderRig?.setOverlayState(
    slowed ? 0x3b8ec4 : combat.enraged ? 0xc8391f : null,
    hitFlash,
    combat.enraged,
  )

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
    && combat.attackType === 'dashCleave'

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
  if (presentation.cape) {
    presentation.cape.animate(elapsedTime, moving ? 0.8 : 0.15)
    presentation.cape.rotation.x = 0.15 + (moving ? 0.28 : 0) + Math.sin(elapsedTime * 3.6) * 0.05
  }
  const demonWheel = presentation.torso.getObjectByName('boss-demon-halo-wheel')
  if (demonWheel) {
    demonWheel.rotation.z = elapsedTime * (combat.enraged ? 1.15 : 0.42)
  }

  if (presentation.orbit) {
    const charging = combat.attackPhase === 'windup'
    const p = charging && combat.attackType ? Math.min(1, combat.timer / BOSS_ATTACKS[combat.attackType].windup) : 0
    const recoil = combat.attackPhase === 'recovery' ? Math.max(0, 1 - combat.timer / 0.46) : 0
    presentation.orbit.rotation.z = elapsedTime * (combat.enraged ? 0.74 : 0.4) + p * p * Math.PI / 2
    if (boss.bossType === 'astralHierophant') {
      presentation.body.position.y = 0.32 + 0.106 * Math.sin(elapsedTime * 2.14) + 0.2 * p - recoil * 0.125
      presentation.torso.rotation.set(-0.08 * p + 0.22 * recoil, Math.sin(elapsedTime * 1.54) * 0.06, 0)
      presentation.leftArm.rotation.set(-0.5 - 1.55 * p - recoil * 0.84, 0, -0.46 - p * 0.36)
      presentation.rightArm.rotation.set(-0.21 - 0.76 * p, 0, 0.58 + 0.2 * p)
      presentation.weapon.rotation.set(0.18 + 0.64 * p, 0, -0.48)
      presentation.orbit.scale.setScalar(1 + 0.09 * p + 0.16 * recoil)
      return
    }
    if (combat.attackType === 'magmaFissure' || combat.attackType === 'groundSlam') {
      presentation.torso.rotation.x = -0.27 * p + 0.68 * recoil
      presentation.leftArm.rotation.x = presentation.rightArm.rotation.x = -0.17 - 2.63 * p - 0.37 * recoil
      presentation.body.position.y += p * 0.09 - 0.2 * recoil
      return
    }
  }

  if (combat.state === 'attack' && combat.attackType === 'heavyStrike') {
    const p = Math.min(1, combat.timer / BOSS_ATTACKS.heavyStrike.windup)
    presentation.torso.rotation.y = -0.58 * p
    presentation.torso.rotation.x = -0.14 * p
    presentation.rightArm.rotation.x = -2.25 * p - 0.2
    presentation.weapon.rotation.x = 0.5 * p
  } else if (combat.state === 'recovery' && combat.attackType === 'heavyStrike') {
    const settle = Math.max(0, 1 - combat.timer / BOSS_ATTACKS.heavyStrike.recovery)
    presentation.torso.rotation.y = 0.52 * settle
    presentation.torso.rotation.x = 0.24 * settle
    presentation.rightArm.rotation.x = 0.95 * settle - 0.2
  } else if (combat.state === 'attack' && combat.attackType === 'groundSlam') {
    const p = Math.min(1, combat.timer / BOSS_ATTACKS.groundSlam.windup)
    presentation.torso.rotation.x = -0.26 * p
    presentation.rightArm.rotation.x = -2.55 * p
    presentation.leftArm.rotation.x = -2.1 * p
    presentation.body.position.y = p * 0.18
  } else if (combat.state === 'recovery' && combat.attackType === 'groundSlam') {
    const settle = Math.max(0, 1 - combat.timer / BOSS_ATTACKS.groundSlam.recovery)
    presentation.torso.rotation.x = 0.34 * settle
    presentation.rightArm.rotation.x = 1.05 * settle
    presentation.leftArm.rotation.x = 0.55 * settle
  } else if (combat.state === 'attack' && (combat.attackType === 'dashCleave' || combat.attackType === 'flameWave')) {
    const dur = combat.attackType === 'dashCleave'
      ? BOSS_ATTACKS.dashCleave.windup
      : BOSS_ATTACKS.flameWave.windup
    const p = Math.min(1, combat.timer / dur)
    presentation.torso.rotation.x = 0.22 * p
    presentation.torso.rotation.y = -0.78 * p
    presentation.rightArm.rotation.x = -1.65 * p
    presentation.weapon.rotation.z = -0.65 * p
  } else if (combat.state === 'recovery' && (combat.attackType === 'dashCleave' || combat.attackType === 'flameWave')) {
    const dur = combat.attackType === 'dashCleave'
      ? BOSS_ATTACKS.dashCleave.recovery
      : BOSS_ATTACKS.flameWave.recovery
    const settle = Math.max(0, 1 - combat.timer / dur)
    presentation.torso.rotation.y = 0.85 * settle
    presentation.rightArm.rotation.x = 0.8 * settle
  }
}

function buildWarden(body: Group, palette: BossPalette): BossRig {
  const { bodyMaterial, armorMaterial, bronzeTrim, furnaceMaterial } = palette
  const boneMaterial = new MeshStandardMaterial({
    color: 0xa88f74,
    roughness: 0.86,
    metalness: 0.08,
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
  const breastplate = cuirass(0xdd9543)
  breastplate.scale.set(1.63, 1.69, 1.68)
  torso.add(breastplate)
  // Glowing furnace ribcage core
  addMesh(torso, new OctahedronGeometry(0.24, 0), furnaceMaterial, [0, 0.64, 0.502])
  addMesh(torso, new BoxGeometry(0.76, 0.1, 0.12), bronzeTrim, [0, 0.82, 0.48])
  addMesh(torso, new BoxGeometry(0.68, 0.1, 0.12), bronzeTrim, [0, 0.46, 0.445])
  // Heavy belt & armored waist plates
  addMesh(torso, new CylinderGeometry(0.48, 0.52, 0.24, 8), armorMaterial, [0, 0.04, 0])
  addMesh(torso, new BoxGeometry(0.24, 0.22, 0.12), bronzeTrim, [0, 0.04, 0.46])
  addMesh(torso, new BoxGeometry(0.42, 0.42, 0.1), armorMaterial, [0, -0.26, 0.38])

  const cape = new Mantle('warden')
  cape.position.set(0, 1.0, -0.38)
  torso.add(cape)

  // Towering Ancient Demon Overlord Back Halo Wheel (古魔镇狱法轮) behind shoulders!
  const demonWheel = new Group()
  demonWheel.name = 'boss-demon-halo-wheel'
  demonWheel.position.set(0, 1.08, -0.52)
  const outerWheel = new Mesh(new TorusGeometry(1.18, 0.055, 8, 28), armorMaterial)
  const innerWheel = new Mesh(new TorusGeometry(0.92, 0.028, 6, 24), furnaceMaterial)
  demonWheel.add(outerWheel, innerWheel)
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2
    const spoke = new Mesh(new ConeGeometry(0.085, 0.46, 4), bronzeTrim)
    spoke.position.set(Math.cos(a) * 1.32, Math.sin(a) * 1.32, 0)
    spoke.rotation.z = a - Math.PI / 2
    demonWheel.add(spoke)
  }
  torso.add(demonWheel)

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
  for (const side of [-1, 1]) {
    const horn = new Mesh(hornGeometry(side), furnaceMaterial)
    horn.scale.set(2.2, 2.15, 2.15)
    horn.position.y = -0.16
    head.add(horn)
  }
  addMesh(head, new TorusGeometry(0.56, 0.04, 8, 24), furnaceMaterial, [0, 0.68, -0.04]).rotation.x = Math.PI / 2
  addMesh(head, new ConeGeometry(0.1, 0.44, 5), bronzeTrim, [0, 0.56, 0.08])

  // Left arm + obsidian spiked pauldron + heavy gauntlet
  const leftArm = new Group()
  leftArm.position.set(-0.78, 0.92, 0.04)
  torso.add(leftArm)
  const leftArmPlate = pauldron(-1, 0xd39147)
  leftArmPlate.scale.setScalar(1.75)
  leftArm.add(leftArmPlate)
  addMesh(leftArm, new ConeGeometry(0.1, 0.38, 5), bronzeTrim, [-0.26, 0.34, 0]).rotation.z = 0.52
  addMesh(leftArm, new CylinderGeometry(0.19, 0.17, 0.78, 7), bodyMaterial, [0, -0.36, 0])
  addMesh(leftArm, new BoxGeometry(0.3, 0.32, 0.3), armorMaterial, [0, -0.76, 0.04])

  // Right arm + obsidian spiked pauldron + Molten Furnace Warhammer
  const rightArm = new Group()
  rightArm.position.set(0.78, 0.92, 0.04)
  torso.add(rightArm)
  const rightArmPlate = pauldron(1, 0xd39147)
  rightArmPlate.scale.setScalar(1.75)
  rightArm.add(rightArmPlate)
  addMesh(rightArm, new ConeGeometry(0.11, 0.4, 5), bronzeTrim, [0.28, 0.34, 0]).rotation.z = -0.52
  addMesh(rightArm, new CylinderGeometry(0.2, 0.18, 0.78, 7), bodyMaterial, [0, -0.36, 0])
  addMesh(rightArm, new BoxGeometry(0.3, 0.32, 0.3), armorMaterial, [0, -0.76, 0.04])

  const weapon = new Group()
  weapon.position.set(0.06, -0.78, 0.24)
  rightArm.add(weapon)
  // Sculpted Colossal Ancient Demon Halberd-Greatsword (古魔斩魂巨刃)
  addMesh(weapon, new CylinderGeometry(0.062, 0.078, 2.05, 8), armorMaterial, [0, 0.44, 0])
  addMesh(weapon, new OctahedronGeometry(0.14, 0), bronzeTrim, [0, -0.62, 0])
  addMesh(weapon, new BoxGeometry(0.76, 0.14, 0.18), bronzeTrim, [0, 0.96, 0])
  addMesh(weapon, new OctahedronGeometry(0.2, 0), furnaceMaterial, [0, 0.98, 0.12])
  // Sweeping twin-edged obsidian executioner blade
  const mainBlade = addMesh(weapon, new ConeGeometry(0.32, 1.56, 4), armorMaterial, [0, 1.78, 0])
  mainBlade.scale.set(1.0, 1.0, 0.24)
  const runeEdge = addMesh(weapon, new ConeGeometry(0.16, 1.32, 4), furnaceMaterial, [0, 1.72, 0.05])
  runeEdge.scale.set(1.0, 1.0, 0.22)
  // Curved halberd side-hook wing
  const sideHook = addMesh(weapon, new ConeGeometry(0.16, 0.62, 4), bronzeTrim, [0.34, 1.24, 0])
  sideHook.rotation.z = -1.15

  return { torso, leftLeg, rightLeg, leftArm, rightArm, cape, weapon }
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
