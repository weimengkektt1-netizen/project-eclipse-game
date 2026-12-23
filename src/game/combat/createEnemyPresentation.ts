import { markShadowCasters } from '../visuals/sceneResources'
import { loadEnemyBlenderModel, mountArticulatedBlenderParts } from '../visuals/worldModelCache'
import type { BlenderCreatureRigHandle } from '../visuals/worldModelCache'
import { Mantle } from '../visuals/mantle'
import { hornGeometry, pauldron, plate } from '../visuals/armor'
import { getArmorMetalTextures } from '../visuals/proceduralTextures'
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
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from 'three'
import { BARBARIAN_CLASS_DATA } from '../simulation/barbarian'
import { ENEMY_DEFINITIONS } from '../simulation/enemies'
import { getEliteAffixDef } from './eliteAffixes'
import type { EnemyEntityState, EnemyType } from '../simulation/types'

export interface EnemyPresentation {
  root: Group
  body: Group
  torso: Group
  leftLeg: Group
  rightLeg: Group
  leftArm: Group
  rightArm: Group
  cape?: Mantle
  eliteAura?: Mesh
  healthBar: Group
  healthBarMesh: InstancedMesh
  healthBarTransform: Object3D
  lastHealth: number
  lastPoise: number
  telegraph: Mesh
  bodyMaterial: MeshStandardMaterial
  baseEmissiveHex: number
  elite: boolean
  blenderRig?: BlenderCreatureRigHandle
}

export function createEnemyPresentation(enemyType: EnemyType = 'ashenReaver'): EnemyPresentation {
  const elite = enemyType === 'ashenReaverElite'
  const isArcher = enemyType === 'ashenArcher'
  const isStalker = enemyType === 'ashenStalker'
  const isSentinel = enemyType === 'ashenSentinel'
  const root = new Group()
  root.name = enemyType

  const shadow = new Mesh(
    new CircleGeometry(elite ? 0.85 : isSentinel ? 0.68 : 0.56, 20),
    new MeshBasicMaterial({ color: 0x04060a, transparent: true, opacity: 0.55, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.015
  root.add(shadow)

  const body = new Group()
  body.name = `${enemyType}-body`
  root.add(body)

  // Moody Dark-Xianxia Demon-Cultivator palette (obsidian iron, ghostly jade-indigo, antique bronze, ink-crimson)
  const baseEmissiveHex = elite
    ? 0x9c3818
    : isArcher
      ? 0x26486c
      : isStalker
        ? 0x6b1424
        : isSentinel
          ? 0x7c5a22
          : 0x4e1a18
  const bodyMaterial = new MeshStandardMaterial({
    color: elite ? 0x2d1e20 : isArcher ? 0x1a2030 : isStalker ? 0x16141d : isSentinel ? 0x202632 : 0x242126,
    roughness: 0.68,
    metalness: isSentinel ? 0.58 : 0.3,
    emissive: baseEmissiveHex,
    emissiveIntensity: elite ? 0.22 : isArcher || isStalker || isSentinel ? 0.14 : 0.08,
  })
  const metalNorm = getArmorMetalTextures()?.metalNormal ?? null
  const armorMaterial = new MeshStandardMaterial({
    color: elite ? 0x1c1b22 : isArcher ? 0x161a26 : isStalker ? 0x14121a : isSentinel ? 0x1a202c : 0x1f222a,
    roughness: 0.42,
    metalness: isSentinel ? 0.78 : 0.62,
    normalMap: metalNorm,
    normalScale: new Vector2(0.45, 0.45),
  })
  const boneMaterial = new MeshStandardMaterial({
    color: elite ? 0xc2aa8c : isArcher ? 0x8ea0ba : isSentinel ? 0xc89a4c : 0x8f8274,
    roughness: isSentinel ? 0.4 : 0.78,
    metalness: isSentinel ? 0.74 : 0.16,
  })
  const emberGlow = new MeshStandardMaterial({
    color: elite ? 0xffae4a : isArcher ? 0x66c4ff : isStalker ? 0xe83b4e : isSentinel ? 0xe8b44c : 0xe85a32,
    emissive: elite ? 0xd45214 : isArcher ? 0x2674c9 : isStalker ? 0xb8182e : isSentinel ? 0xb87414 : 0x9c2410,
    emissiveIntensity: elite ? 1.25 : 1.05,
    roughness: 0.24,
    metalness: 0.18,
  })
  const capeMaterial = new MeshStandardMaterial({
    color: isArcher ? 0x192438 : isStalker ? 0x36101b : isSentinel ? 0x1d2534 : 0x2c141c,
    roughness: 0.84,
    metalness: 0.1,
  })
  const healthBarMaterial = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
  })

  // Articulated legs (hip pivot at y=0.62)
  const leftLeg = createEnemyLeg(-0.16, 0.62, armorMaterial, bodyMaterial)
  const rightLeg = createEnemyLeg(0.16, 0.62, armorMaterial, bodyMaterial)
  body.add(leftLeg, rightLeg)

  // Hunched armored torso (waist pivot at y=0.72)
  const torso = new Group()
  torso.position.set(0, 0.72, 0)
  body.add(torso)

  // Sculpted lofted Dark-Xianxia breastplate & waist tasset (cohesive obsidian-bronze armor matching tall hero scale!)
  const torsoTrim = elite ? 0xd8883e : isSentinel ? 0xc89a4c : isArcher ? 0x6488b8 : isStalker ? 0x9c2238 : 0x766c62
  const torsoPrimary = elite ? 0x261a1c : isArcher ? 0x1a2234 : isStalker ? 0x17131c : isSentinel ? 0x1e2636 : 0x242024
  const sculptedTorso = plate([
    [-0.08, 0.2, 0.16, 0, 0.03, 0x181a22],
    [0.08, 0.23, 0.19, 0, 0.05, torsoTrim],
    [0.24, 0.29, 0.23, 0, 0.07, torsoPrimary],
    [0.44, 0.35, 0.26, 0.01, 0.08, torsoPrimary],
    [0.54, 0.34, 0.25, 0.01, 0.07, torsoTrim],
    [0.62, 0.21, 0.18, 0, 0.03, 0x181a22],
  ], 0.07, 18)
  torso.add(sculptedTorso)
  // Front armored tasset apron
  addMesh(torso, new BoxGeometry(0.24, 0.26, 0.05), armorMaterial, [0, -0.1, 0.21])

  if (elite) {
    // Blazing molten core in chest + hovering Ancient Demon Rune Ring behind Elite shoulders
    addMesh(torso, new OctahedronGeometry(0.11, 0), emberGlow, [0, 0.39, 0.26])
    const demonHalo = new Mesh(new TorusGeometry(0.56, 0.024, 6, 24), emberGlow)
    demonHalo.position.set(0, 0.62, -0.26)
    torso.add(demonHalo)
  }

  // Sculpted Dark-Fantasy Helm / Hooded Skull Head
  const head = new Group()
  head.position.set(0, 0.66, 0.06)
  torso.add(head)
  const sculptedSkull = plate([
    [-0.02, 0.11, 0.12, 0.02, 0.02, 0x14161e],
    [0.08, 0.17, 0.18, 0.01, 0.03, isSentinel || elite ? 0x282d38 : 0xa89a84],
    [0.18, 0.18, 0.19, 0, 0.03, isSentinel || elite ? 0x323846 : 0xb8aa94],
    [0.27, 0.14, 0.15, -0.01, 0.01, torsoTrim],
    [0.32, 0.02, 0.02, -0.01, 0, torsoTrim],
  ], 0.04, 16)
  head.add(sculptedSkull)
  addMesh(head, new BoxGeometry(0.068, 0.028, 0.04), emberGlow, [-0.068, 0.14, 0.175])
  addMesh(head, new BoxGeometry(0.068, 0.028, 0.04), emberGlow, [0.068, 0.14, 0.175])

  // Curved sculpted spline horns or hooded assassin cowl (moody dark ink silk, no bright cartoon purple/red)
  if (isArcher || isStalker) {
    const hood = plate([
      [0.02, 0.21, 0.22, -0.02, 0.02, isArcher ? 0x1c263c : 0x36101c],
      [0.18, 0.23, 0.24, -0.04, 0.02, isArcher ? 0x1c263c : 0x36101c],
      [0.34, 0.14, 0.18, -0.1, 0, isArcher ? 0x12192a : 0x240a12],
      [0.42, 0.02, 0.04, -0.16, 0, isArcher ? 0x12192a : 0x240a12],
    ], 0, 14)
    head.add(hood)
  } else {
    const hornScale = elite ? 0.92 : 0.68
    const hornMat = elite ? emberGlow : boneMaterial
    for (const side of [-1, 1]) {
      const horn = new Mesh(hornGeometry(side), hornMat)
      horn.scale.setScalar(hornScale)
      horn.position.y = 0.02
      head.add(horn)
    }
    if (elite) {
      addMesh(head, new ConeGeometry(0.065, 0.36, 5), armorMaterial, [0, 0.35, 0.03])
    }
  }

  let cape: Mantle | undefined
  if (elite || isArcher || isStalker) {
    cape = new Mantle('reaver')
    cape.position.set(0, 0.56, -0.22)
    cape.cloth.material.color.copy(capeMaterial.color)
    cape.scale.x = elite ? 1.16 : isStalker ? 0.62 : 0.9
    torso.add(cape)
  }

  // Left arm + sculpted beveled pauldron
  const leftArm = new Group()
  leftArm.position.set(-0.38, 0.52, 0.02)
  torso.add(leftArm)
  const leftPauldron = pauldron(-1, torsoTrim)
  leftPauldron.scale.setScalar(elite ? 0.96 : 0.76)
  leftArm.add(leftPauldron)
  addMesh(leftArm, new CylinderGeometry(0.09, 0.08, 0.44, 8), bodyMaterial, [0, -0.22, 0])
  addMesh(leftArm, new BoxGeometry(0.13, 0.15, 0.13), armorMaterial, [0, -0.42, 0.03])
  if (elite) {
    // Spiked buckler on elite off-hand
    const buckler = addMesh(leftArm, new CylinderGeometry(0.24, 0.24, 0.06, 6), armorMaterial, [-0.15, -0.34, 0.06])
    buckler.rotation.z = Math.PI / 2
    addMesh(leftArm, new ConeGeometry(0.07, 0.18, 5), emberGlow, [-0.24, -0.34, 0.06]).rotation.z = Math.PI / 2
  } else if (isSentinel) {
    // Colossal Obsidian & Gold Rune Tower Shield held forward on left arm
    addMesh(leftArm, new BoxGeometry(0.58, 1.06, 0.1), armorMaterial, [-0.05, -0.26, 0.34])
    addMesh(leftArm, new BoxGeometry(0.64, 0.08, 0.12), boneMaterial, [-0.05, 0.26, 0.34])
    addMesh(leftArm, new BoxGeometry(0.64, 0.08, 0.12), boneMaterial, [-0.05, -0.78, 0.34])
    addMesh(leftArm, new OctahedronGeometry(0.14, 0), emberGlow, [-0.05, -0.24, 0.42])
  } else if (isStalker) {
    // Off-hand curved assassin dagger
    addMesh(leftArm, new BoxGeometry(0.06, 0.44, 0.03), armorMaterial, [-0.03, -0.5, 0.16])
    addMesh(leftArm, new BoxGeometry(0.025, 0.42, 0.02), emberGlow, [-0.03, -0.5, 0.19])
  } else if (isArcher) {
    // Arcane recurve bow held in left hand
    const bow = addMesh(leftArm, new TorusGeometry(0.36, 0.032, 6, 14, Math.PI), armorMaterial, [-0.05, -0.36, 0.24])
    bow.rotation.y = Math.PI / 2
    addMesh(leftArm, new BoxGeometry(0.02, 0.68, 0.02), emberGlow, [-0.05, -0.36, 0.22])
  }

  // Right arm + sculpted pauldron & weapon
  const rightArm = new Group()
  rightArm.position.set(0.38, 0.52, 0.02)
  torso.add(rightArm)
  const rightPauldron = pauldron(1, torsoTrim)
  rightPauldron.scale.setScalar(elite ? 0.96 : 0.76)
  rightArm.add(rightPauldron)
  addMesh(rightArm, new CylinderGeometry(0.092, 0.082, 0.44, 8), bodyMaterial, [0, -0.22, 0])

  const weapon = new Group()
  weapon.position.set(0.04, -0.42, 0.14)
  rightArm.add(weapon)
  addMesh(weapon, new CylinderGeometry(0.036, 0.044, 0.34, 6), boneMaterial, [0, -0.02, 0])
  if (elite) {
    // Oversized molten executioner greatsword
    addMesh(weapon, new BoxGeometry(0.28, 0.07, 0.08), armorMaterial, [0, 0.16, 0])
    addMesh(weapon, new BoxGeometry(0.18, 0.82, 0.06), armorMaterial, [0, 0.6, 0])
    addMesh(weapon, new BoxGeometry(0.045, 0.84, 0.025), emberGlow, [0.095, 0.6, 0])
    addMesh(weapon, new ConeGeometry(0.1, 0.22, 4), emberGlow, [0, 1.1, 0])
  } else if (isArcher) {
    // Crimson energy arrow nocked in right hand
    addMesh(weapon, new CylinderGeometry(0.02, 0.02, 0.56, 5), emberGlow, [0, 0.18, 0.14]).rotation.x = Math.PI / 2
  } else if (isSentinel) {
    // Long obsidian halberd-spear
    addMesh(weapon, new CylinderGeometry(0.032, 0.036, 1.15, 6), boneMaterial, [0, 0.42, 0])
    addMesh(weapon, new ConeGeometry(0.09, 0.34, 4), emberGlow, [0, 1.12, 0])
    addMesh(weapon, new BoxGeometry(0.24, 0.26, 0.04), armorMaterial, [0.1, 0.84, 0])
  } else if (isStalker) {
    // Main-hand curved crimson shadow blade
    addMesh(weapon, new BoxGeometry(0.07, 0.52, 0.032), armorMaterial, [0.02, 0.34, 0.04])
    addMesh(weapon, new BoxGeometry(0.028, 0.5, 0.02), emberGlow, [0.05, 0.34, 0.06])
  } else {
    // Jagged notched cleaver
    addMesh(weapon, new BoxGeometry(0.17, 0.58, 0.055), armorMaterial, [0.04, 0.42, 0])
    addMesh(weapon, new BoxGeometry(0.035, 0.54, 0.022), emberGlow, [0.13, 0.42, 0])
  }

  // Pulsing ground aura under Elite Reaver
  let eliteAura: Mesh | undefined
  if (elite) {
    eliteAura = new Mesh(
      new TorusGeometry(0.68, 0.04, 6, 28),
      new MeshBasicMaterial({
        color: 0xff7b38,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
    )
    eliteAura.rotation.x = Math.PI / 2
    eliteAura.position.y = 0.025
    root.add(eliteAura)
  }

  // Health bar + 0-draw-call overhead golden Poise / Arcane Shield bar (3rd instance)
  const healthBar = new Group()
  healthBar.name = 'enemy-health-bar'
  const healthBarGeometry = new BoxGeometry(1, 1, 1)
  const healthBarMesh = new InstancedMesh(healthBarGeometry, healthBarMaterial, 3)
  const healthBarTransform = new Object3D()
  healthBarMesh.setColorAt(0, new Color(0x171719))
  healthBarMesh.setColorAt(1, new Color(elite ? 0xd97336 : 0xa33a33))
  healthBarMesh.setColorAt(2, new Color(0xf5c84c))
  setBoxTransform(healthBarTransform, 0, 0, 0, 1.06, 0.14, 0.035)
  healthBarMesh.setMatrixAt(0, healthBarTransform.matrix)
  setBoxTransform(healthBarTransform, 0, 0.022, 0.025, 0.96, 0.058, 0.04)
  healthBarMesh.setMatrixAt(1, healthBarTransform.matrix)
  setBoxTransform(healthBarTransform, 0, -0.036, 0.025, 0.001, 0.028, 0.04)
  healthBarMesh.setMatrixAt(2, healthBarTransform.matrix)
  healthBarMesh.instanceMatrix.needsUpdate = true
  if (healthBarMesh.instanceColor) healthBarMesh.instanceColor.needsUpdate = true
  healthBar.add(healthBarMesh)
  healthBar.position.y = elite ? 2.28 : 2.1
  root.add(healthBar)

  // Attack telegraph (sniper aim line for Archer, dash lane for Stalker, arc ring for Melee)
  const definition = ENEMY_DEFINITIONS[enemyType]
  let telegraph: Mesh
  if (isArcher || isStalker) {
    const laneLength = isArcher ? definition.attackRange : (definition.dashDistance ?? 3.1) + 0.5
    const laneWidth = isArcher ? 0.16 : 0.78
    const stripGeo = new BoxGeometry(laneWidth, 0.02, laneLength)
    stripGeo.translate(0, 0, laneLength / 2)
    telegraph = new Mesh(
      stripGeo,
      new MeshBasicMaterial({
        color: isArcher ? 0xff426e : 0xff3b52,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    )
    telegraph.name = 'enemy-attack-telegraph'
    telegraph.position.y = 0.045
    telegraph.visible = false
    root.add(telegraph)
  } else {
    const telegraphRange = definition.attackRange + BARBARIAN_CLASS_DATA.colliderRadius
    const telegraphArc = Math.acos(0.45) * 2
    const telegraphStart = Math.PI / 2 - telegraphArc / 2
    telegraph = new Mesh(
      new RingGeometry(
        telegraphRange - 0.12,
        telegraphRange,
        32,
        1,
        telegraphStart,
        telegraphArc,
      ),
      new MeshBasicMaterial({
        color: elite ? 0xff9352 : 0xe19170,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        side: DoubleSide,
      }),
    )
    telegraph.name = 'enemy-attack-telegraph'
    telegraph.rotation.x = Math.PI / 2
    telegraph.position.y = 0.035
    telegraph.visible = false
    root.add(telegraph)
  }

  markShadowCasters(body, 0.19)
  const presentation: EnemyPresentation = {
    root,
    body,
    torso,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    cape,
    eliteAura,
    healthBar,
    healthBarMesh,
    healthBarTransform,
    lastHealth: -1,
    lastPoise: -1,
    telegraph,
    bodyMaterial,
    baseEmissiveHex,
    elite,
  }
  void loadEnemyBlenderModel(enemyType).then((glb) => {
    if (!glb) return
    const preserve = cape ? new Set([cape]) : undefined
    presentation.blenderRig = mountArticulatedBlenderParts(glb, {
      torso,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      preserve,
    })
  })
  return presentation
}

export function updateEnemyPresentation(
  presentation: EnemyPresentation,
  enemy: EnemyEntityState,
  elapsedTime = 0,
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
      -(1 - healthFraction) * 0.48,
      0.022,
      0.025,
      Math.max(0.001, 0.96 * healthFraction),
      0.058,
      0.04,
    )
    presentation.healthBarMesh.setMatrixAt(1, presentation.healthBarTransform.matrix)
    presentation.healthBarMesh.instanceMatrix.needsUpdate = true
    presentation.lastHealth = health.current
  }
  const hasArcaneShield = Boolean(combat.eliteShield && combat.eliteShieldMax && combat.eliteShield > 0)
  const poiseFrac = hasArcaneShield
    ? Math.max(0, Math.min(1, (combat.eliteShield ?? 0) / Math.max(1, combat.eliteShieldMax ?? 1)))
    : combat.poise?.staggeredRemaining > 0
      ? 1
      : combat.poise
        ? Math.max(0, Math.min(1, combat.poise.current / Math.max(1, combat.poise.maximum)))
        : 0
  const poiseKey = Math.round(poiseFrac * 100) + (hasArcaneShield ? 1000 : combat.poise?.staggeredRemaining > 0 ? 2000 : 0)
  if (poiseKey !== presentation.lastPoise) {
    setBoxTransform(
      presentation.healthBarTransform,
      -(1 - poiseFrac) * 0.48,
      -0.036,
      0.025,
      Math.max(0.001, 0.96 * poiseFrac),
      0.028,
      0.04,
    )
    presentation.healthBarMesh.setMatrixAt(2, presentation.healthBarTransform.matrix)
    presentation.healthBarMesh.setColorAt(
      2,
      new Color(hasArcaneShield ? 0x6ec0ff : combat.poise?.staggeredRemaining > 0 ? 0xff5a38 : 0xf5c84c),
    )
    presentation.healthBarMesh.instanceMatrix.needsUpdate = true
    if (presentation.healthBarMesh.instanceColor) presentation.healthBarMesh.instanceColor.needsUpdate = true
    presentation.lastPoise = poiseKey
  }
  presentation.healthBar.visible = alive

  // Hit flash (incandescent white-gold silhouette pop) & frost-slow visual feedback
  const slowed = combat.slowRemaining > 0
  const hitFlash = Math.min(1, combat.hitFlashRemaining / 0.16)
  presentation.bodyMaterial.emissive.setHex(
    hitFlash > 0.05 ? 0xffe4a8 : slowed ? 0x3b8ec4 : presentation.baseEmissiveHex,
  )
  presentation.bodyMaterial.emissiveIntensity = (slowed ? 0.55 : 0.08)
    + (presentation.elite ? 0.18 : 0)
    + hitFlash * 2.65
  const staggeredVisual = Boolean(combat.poise && combat.poise.staggeredRemaining > 0)
  presentation.blenderRig?.setOverlayState(
    staggeredVisual ? 0xffd24d : slowed ? 0x3b8ec4 : null,
    hitFlash,
    presentation.elite,
  )

  presentation.telegraph.visible = alive
    && combat.state === 'attack'
    && combat.attackPhase === 'windup'
  if (presentation.telegraph.visible) {
    const pulse = 0.94 + Math.sin(combat.timer * 18) * 0.08
    presentation.telegraph.scale.set(pulse, pulse, pulse)
  }

  if (presentation.eliteAura) {
    presentation.eliteAura.visible = alive
    const affix = getEliteAffixDef(enemy)
    if (affix) {
      const auraMat = presentation.eliteAura.material as MeshBasicMaterial
      const hasArcaneShield = Boolean(combat.eliteShield && combat.eliteShield > 0)
      auraMat.color.setHex(hasArcaneShield ? 0x6ec0ff : affix.auraHex)
      auraMat.opacity = hasArcaneShield ? 0.85 : 0.62
    }
    const auraScale = 1 + Math.sin(elapsedTime * 4.2) * 0.06
    presentation.eliteAura.scale.set(auraScale, auraScale, 1)
  }

  if (!alive) {
    const deathProgress = Math.min(1, combat.deathElapsed / 0.62)
    presentation.root.visible = deathProgress < 1
    presentation.body.rotation.x = -deathProgress * (Math.PI * 0.48)
    presentation.body.position.y = Math.max(0.06, (1 - deathProgress) * 0.12)
    presentation.telegraph.visible = false
    return
  }

  presentation.root.visible = true
  const scale = (presentation.elite ? 1.24 : 1) * (1 + hitFlash * 0.08)
  presentation.root.scale.set(scale, scale * (1 - hitFlash * 0.05), scale)
  presentation.body.rotation.set(-hitFlash * 0.22, 0, 0)
  presentation.body.position.y = 0

  // Articulated locomotion, poise-stagger kneel & attack poses
  const staggered = Boolean(combat.poise && combat.poise.staggeredRemaining > 0)
  if (staggered) {
    const wobble = Math.sin(elapsedTime * 18) * 0.14
    presentation.body.position.y = -0.18
    presentation.torso.rotation.set(0.46, wobble, wobble * 0.6)
    presentation.leftArm.rotation.set(0.35, 0, 0.38)
    presentation.rightArm.rotation.set(0.35, 0, -0.38)
    presentation.leftLeg.rotation.x = -0.32
    presentation.rightLeg.rotation.x = 0.32
    presentation.bodyMaterial.emissive.setHex(0xffd24d)
    presentation.bodyMaterial.emissiveIntensity = 0.85 + Math.sin(elapsedTime * 14) * 0.25
    return
  }
  const moving = combat.state === 'chase' || combat.state === 'return'
  const phase = elapsedTime * (slowed ? 5.5 : 9.8) + enemy.id * 1.7
  const stride = moving ? Math.sin(phase) : 0

  presentation.leftLeg.rotation.x = stride * 0.65
  presentation.rightLeg.rotation.x = -stride * 0.65
  presentation.leftArm.rotation.set(-stride * 0.45 - 0.18, 0, 0.12)
  presentation.rightArm.rotation.set(stride * 0.35 - 0.25, 0, -0.14)
  presentation.torso.rotation.set(moving ? 0.16 : 0.08, stride * 0.1, 0)
  presentation.body.position.y = moving ? Math.abs(Math.sin(phase)) * 0.055 : Math.sin(elapsedTime * 2.6 + enemy.id) * 0.015

  if (presentation.cape) {
    presentation.cape.animate(elapsedTime + enemy.id, moving ? 1 : 0)
    presentation.cape.rotation.x = 0.16 + (moving ? 0.32 : 0) + Math.sin(elapsedTime * 4.5 + enemy.id) * 0.05
  }

  if (combat.state === 'attack') {
    const def = ENEMY_DEFINITIONS[enemy.enemyType]
    if (combat.attackPhase === 'windup') {
      const p = Math.min(1, combat.timer / def.attackWindup)
      presentation.torso.rotation.y = -0.52 * p
      presentation.torso.rotation.x = -0.14 * p
      presentation.rightArm.rotation.x = -2.05 * p - 0.25
      presentation.leftArm.rotation.x = -0.65 * p
    } else if (combat.attackPhase === 'recovery') {
      const p = Math.min(1, combat.timer / def.attackRecovery)
      const settle = 1 - p
      presentation.torso.rotation.y = 0.55 * settle
      presentation.torso.rotation.x = 0.26 * settle
      presentation.rightArm.rotation.x = 0.95 * settle - 0.2
    }
  }
}

function createEnemyLeg(
  x: number,
  hipY: number,
  armorMat: MeshStandardMaterial,
  skinMat: MeshStandardMaterial,
): Group {
  const leg = new Group()
  leg.position.set(x, hipY, 0)
  addMesh(leg, new CylinderGeometry(0.1, 0.09, 0.3, 6), skinMat, [0, -0.15, 0])
  addMesh(leg, new CylinderGeometry(0.095, 0.115, 0.3, 6), armorMat, [0, -0.44, 0])
  addMesh(leg, new BoxGeometry(0.15, 0.1, 0.24), armorMat, [0, -0.57, 0.05])
  return leg
}

function addMesh(
  parent: Group,
  geometry: BoxGeometry | ConeGeometry | CylinderGeometry | DodecahedronGeometry | OctahedronGeometry | SphereGeometry | TorusGeometry,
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
