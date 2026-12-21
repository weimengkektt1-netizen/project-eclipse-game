import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PointLight,
  SphereGeometry,
  TorusGeometry,
} from 'three'
import type { ItemInstance, ItemRarity } from './loot/items'
import { getItemUpgradeLevel } from './loot/items'
import type { PlayerClassId, PlayerEntityState } from './simulation/types'

export interface PlayerRig {
  torso: Group
  head: Group
  leftArm: Group
  rightArm: Group
  leftLeg: Group
  rightLeg: Group
  cape?: Group
  orbiters?: Group
  weaponHalo?: Mesh
  ultimateAura?: Mesh
  heroLight?: PointLight
  resonanceWings?: Group
  leftWing?: Group
  rightWing?: Group
  wingMaterial?: MeshBasicMaterial
  resonanceRank?: number
  weaponGlowMaterial: MeshStandardMaterial
  defaultWeaponColor: number
  defaultWeaponEmissive: number
  baseCapeX: number
  baseRightArmPos: [number, number, number]
  baseLeftArmPos: [number, number, number]
}

const WEAPON_RARITY_GLOW: Readonly<Record<ItemRarity, { color: number; emissive: number; intensity: number }>> = {
  common: { color: 0xd9d2c5, emissive: 0x6f6b63, intensity: 0.75 },
  magic: { color: 0x8cc6ff, emissive: 0x2d7ef0, intensity: 1.35 },
  rare: { color: 0xffd76e, emissive: 0xd4961a, intensity: 1.55 },
  legendary: { color: 0xffa042, emissive: 0xe84d0e, intensity: 1.9 },
}

export function applyWeaponVisualTier(proxy: PlayerProxy, equippedWeapon: Readonly<ItemInstance> | null): void {
  const mat = proxy.rig.weaponGlowMaterial
  if (!equippedWeapon) {
    mat.color.setHex(proxy.rig.defaultWeaponColor)
    mat.emissive.setHex(proxy.rig.defaultWeaponEmissive)
    mat.emissiveIntensity = 1.1
    return
  }
  const tier = WEAPON_RARITY_GLOW[equippedWeapon.rarity]
  const forgeBonus = getItemUpgradeLevel(equippedWeapon) * 0.28
  mat.color.setHex(tier.color)
  mat.emissive.setHex(tier.emissive)
  mat.emissiveIntensity = tier.intensity + forgeBonus
}

export function applyGemResonanceVisual(proxy: PlayerProxy, totalGemRank: number): void {
  const rank = Math.max(0, Math.floor(totalGemRank))
  proxy.rig.resonanceRank = rank
  const wings = proxy.rig.resonanceWings
  const wingMat = proxy.rig.wingMaterial
  if (!wings || !wingMat) return

  if (rank <= 0) {
    wings.visible = false
    wings.scale.setScalar(1)
    wingMat.color.setHex(0xffc95e)
    wingMat.opacity = 0.72
    return
  }

  wings.visible = true
  if (rank >= 9) {
    // Tier 3 Mythic Seraphic Crimson-Gold Wings
    wings.scale.setScalar(1.36)
    wingMat.color.setHex(0xff7d33)
    wingMat.opacity = 0.9
  } else if (rank >= 4) {
    // Tier 2 Solar-Gold Archangel Wings
    wings.scale.setScalar(1.16)
    wingMat.color.setHex(0xffd76a)
    wingMat.opacity = 0.84
  } else {
    // Tier 1 Awakened Amber Spectral Wings
    wings.scale.setScalar(0.95)
    wingMat.color.setHex(0xffbd59)
    wingMat.opacity = 0.76
  }
}

export interface PlayerProxy {
  classId: PlayerClassId
  root: Group
  body: Group
  weapon: Group
  rig: PlayerRig
}

export interface PlayerAnimFrame {
  player: Readonly<PlayerEntityState>
  speed: number
  elapsedTime: number
  attackStage: 1 | 2 | 3
  attackPhaseDuration: number
  anySkillTimer: number
}

export function createPlayer(classId: PlayerClassId = 'barbarian'): PlayerProxy {
  const proxy = classId === 'wizard'
    ? createWizardProxy()
    : classId === 'demonHunter'
      ? createDemonHunterProxy()
      : createBarbarianProxy()
  attachResonanceWings(proxy)
  return proxy
}

export function animatePlayerProxy(proxy: PlayerProxy, frame: PlayerAnimFrame): void {
  const { player, speed, elapsedTime, attackStage, attackPhaseDuration, anySkillTimer } = frame
  const { rig, body, weapon, classId } = proxy
  const combat = player.combat
  const attack = combat.basicAttack
  const dodge = combat.dodge
  const isDead = player.components.health.isDead

  // Reset base transforms
  rig.torso.rotation.set(0, 0, 0)
  rig.head.rotation.set(0, 0, 0)
  rig.leftArm.rotation.set(0, 0, 0)
  rig.rightArm.rotation.set(0, 0, 0)
  rig.leftLeg.rotation.set(0, 0, 0)
  rig.rightLeg.rotation.set(0, 0, 0)
  weapon.rotation.set(0, 0, 0)
  weapon.position.set(0, -0.44, 0.14)

  if (isDead) {
    const collapse = Math.min(1, combat.deathElapsed / 0.55)
    body.rotation.x = collapse * (Math.PI * 0.48)
    body.position.y = Math.max(0.08, (1 - collapse) * 0.15)
    body.scale.setScalar(1)
    if (rig.cape) rig.cape.rotation.x = rig.baseCapeX + collapse * 0.5
    return
  }

  const moveFactor = Math.min(1, speed / 5.4)
  const stridePhase = elapsedTime * (9.5 + moveFactor * 3.5)
  const stride = Math.sin(stridePhase) * moveFactor
  const breathe = Math.sin(elapsedTime * 2.8) * 0.018

  // Body bob, lean, dodge squash & Awakened Ultimate heroic scale
  const ultActive = combat.ultimate.activeRemaining > 0
  const ultScale = ultActive ? 1.12 + Math.sin(elapsedTime * 10) * 0.025 : 1
  if (rig.ultimateAura) {
    rig.ultimateAura.visible = ultActive
    if (ultActive) {
      const pulse = 1 + Math.sin(elapsedTime * 8) * 0.1
      rig.ultimateAura.scale.set(pulse, pulse, 1)
    }
  }
  if (rig.heroLight) {
    const resBoost = (rig.resonanceRank ?? 0) >= 4 ? 1.8 : (rig.resonanceRank ?? 0) >= 1 ? 0.8 : 0
    rig.heroLight.intensity = ultActive ? 9.5 + Math.sin(elapsedTime * 9) * 2.0 : 5.2 + resBoost
  }
  if (rig.resonanceWings && rig.leftWing && rig.rightWing) {
    const hasWings = ultActive || (rig.resonanceRank ?? 0) >= 1
    rig.resonanceWings.visible = hasWings
    if (hasWings) {
      const flapSpeed = ultActive ? 6.5 : 2.9
      const flapAmp = ultActive ? 0.24 : 0.14
      const flap = Math.sin(elapsedTime * flapSpeed) * flapAmp
      rig.leftWing.rotation.y = 0.34 + flap
      rig.rightWing.rotation.y = -0.34 - flap
      rig.leftWing.rotation.z = 0.12 + flap * 0.4
      rig.rightWing.rotation.z = -0.12 - flap * 0.4
      if (ultActive && (rig.resonanceRank ?? 0) <= 0) {
        rig.resonanceWings.scale.setScalar(1.22)
      }
    }
  }
  const dodgeScale = dodge.active ? 0.9 : 1
  const hitScale = (1 + Math.min(0.04, combat.hitFlashRemaining * 0.22)) * ultScale
  body.scale.set(
    hitScale * (dodge.active ? 0.94 : 1),
    hitScale * dodgeScale,
    hitScale * (dodge.active ? 1.12 : 1),
  )
  body.rotation.x = dodge.active ? 0.36 : moveFactor * 0.13
  body.position.y = dodge.active
    ? 0.04
    : moveFactor > 0.05
      ? Math.abs(Math.sin(stridePhase)) * 0.065 * moveFactor
      : breathe * 0.4

  // Locomotion limb stride
  rig.leftLeg.rotation.x = stride * 0.72
  rig.rightLeg.rotation.x = -stride * 0.72
  rig.leftArm.rotation.x = -stride * 0.52
  rig.rightArm.rotation.x = stride * 0.38
  rig.torso.rotation.y = stride * 0.08
  rig.torso.position.y = 0.78 + breathe * 0.6

  // Cape & class ambient animations
  if (rig.cape) {
    const flutter = Math.sin(elapsedTime * (3.5 + moveFactor * 7)) * (0.04 + moveFactor * 0.09)
    rig.cape.rotation.x = rig.baseCapeX + moveFactor * 0.42 + (dodge.active ? 0.45 : 0) + flutter
  }
  if (rig.orbiters) {
    const spinBoost = anySkillTimer > 0 ? 4.5 : 1
    rig.orbiters.rotation.y = elapsedTime * 1.45 * spinBoost
    rig.orbiters.position.y = 0.56 + Math.sin(elapsedTime * 3.2) * 0.06
  }
  if (rig.weaponHalo) {
    rig.weaponHalo.rotation.y = elapsedTime * (anySkillTimer > 0 ? 7.5 : 2.2)
    rig.weaponHalo.rotation.x = Math.sin(elapsedTime * 1.8) * 0.35
  }

  // Class-specific combat poses
  const direction = attackStage === 2 ? -1 : 1
  const strength = attackStage === 3 ? 1.25 : 0.92
  const phaseProg = attackPhaseDuration > 1e-4 ? Math.min(1, attack.phaseElapsed / attackPhaseDuration) : 0

  if (classId === 'barbarian') {
    rig.rightArm.rotation.z = -0.14
    rig.leftArm.rotation.z = 0.14
    weapon.position.set(0.04, -0.44, 0.12)
    if (anySkillTimer > 0) {
      const pulse = Math.sin((anySkillTimer / 0.28) * Math.PI)
      rig.torso.rotation.y = pulse * 0.65
      rig.rightArm.rotation.x = -1.65 * pulse - 0.3
      rig.leftArm.rotation.x = -0.85 * pulse
      weapon.rotation.x = 0.95 * pulse
    } else if (attack.phase === 'windup') {
      rig.torso.rotation.y = -direction * 0.45 * phaseProg
      rig.rightArm.rotation.x = -1.25 * phaseProg
      rig.rightArm.rotation.z = -0.35 * direction * phaseProg
      weapon.rotation.z = -direction * 0.55 * strength * phaseProg
    } else if (attack.phase === 'active') {
      const swing = phaseProg * 2 - 1
      rig.torso.rotation.y = direction * 0.55 * swing
      rig.rightArm.rotation.x = -1.05 + phaseProg * 1.75
      rig.rightArm.rotation.z = direction * 0.45 * swing
      weapon.rotation.x = 0.5 + phaseProg * 0.75
      weapon.rotation.z = direction * 0.75 * strength * swing
    } else if (attack.phase === 'recovery') {
      const settle = 1 - phaseProg
      rig.torso.rotation.y = direction * 0.35 * settle
      rig.rightArm.rotation.x = 0.6 * settle
      weapon.rotation.x = 0.85 * settle
    } else {
      // Battle-ready resting grip
      rig.rightArm.rotation.x += -0.22
      weapon.rotation.x = 0.24
    }
  } else if (classId === 'wizard') {
    weapon.position.set(0.02, -0.36, 0.16)
    if (anySkillTimer > 0) {
      const lift = Math.sin((anySkillTimer / 0.28) * Math.PI)
      rig.rightArm.rotation.x = -1.45 * lift - 0.35
      rig.leftArm.rotation.x = -1.15 * lift - 0.2
      rig.torso.rotation.x = -0.1 * lift
      weapon.rotation.x = 0.35 * lift
    } else if (attack.phase === 'windup') {
      rig.rightArm.rotation.x = -0.75 * phaseProg - 0.2
      rig.leftArm.rotation.x = -0.5 * phaseProg
    } else if (attack.phase === 'active') {
      rig.rightArm.rotation.x = -1.15 + phaseProg * 0.55
      rig.leftArm.rotation.x = -0.65
      rig.torso.rotation.y = 0.22
    } else {
      rig.rightArm.rotation.x += -0.34
      rig.leftArm.rotation.x += -0.18
    }
  } else {
    // Demon Hunter dual-crossbow aim & recoil
    weapon.position.set(0, -0.36, 0.2)
    if (anySkillTimer > 0) {
      const pulse = Math.sin((anySkillTimer / 0.28) * Math.PI)
      rig.rightArm.rotation.x = -1.35 - pulse * 0.25
      rig.leftArm.rotation.x = -1.35 - pulse * 0.25
      rig.rightArm.rotation.y = -0.22 * pulse
      rig.leftArm.rotation.y = 0.22 * pulse
    } else if (attack.phase === 'windup') {
      rig.rightArm.rotation.x = -1.32
      rig.leftArm.rotation.x = -1.18
    } else if (attack.phase === 'active') {
      const kick = Math.sin(phaseProg * Math.PI) * 0.28
      rig.rightArm.rotation.x = -1.38 - kick
      rig.leftArm.rotation.x = -1.24 - kick * 0.65
      rig.torso.rotation.y = 0.16
    } else {
      rig.rightArm.rotation.x = -0.82 + stride * 0.2
      rig.leftArm.rotation.x = -0.74 - stride * 0.2
    }
  }
}

function createBarbarianProxy(): PlayerProxy {
  const root = new Group()
  root.name = 'player-proxy-barbarian'

  const body = new Group()
  body.name = 'player-body'
  root.add(body)

  const steel = new MeshStandardMaterial({ color: 0x5c8496, roughness: 0.4, metalness: 0.56 })
  const darkIron = new MeshStandardMaterial({ color: 0x2c3845, roughness: 0.58, metalness: 0.5 })
  const bronze = new MeshStandardMaterial({ color: 0xdea45e, roughness: 0.36, metalness: 0.68 })
  const leather = new MeshStandardMaterial({ color: 0x5c3a29, roughness: 0.84, metalness: 0.1 })
  const fur = new MeshStandardMaterial({ color: 0x736960, roughness: 0.92, metalness: 0.04 })
  const skin = new MeshStandardMaterial({ color: 0xd4a988, roughness: 0.8 })
  const capeMat = new MeshStandardMaterial({ color: 0x822430, roughness: 0.8, metalness: 0.08 })
  const runeGlow = new MeshStandardMaterial({
    color: 0x7ef0e4,
    emissive: 0x25a9a2,
    emissiveIntensity: 1.1,
    roughness: 0.22,
    metalness: 0.2,
  })
  const marker = createMarkerMaterial(0x74d9ce, 0x267d77)

  // Articulated legs (hip pivot at y=0.68)
  const leftLeg = createArmoredLeg(-0.17, 0.68, darkIron, leather, bronze, 1.08)
  const rightLeg = createArmoredLeg(0.17, 0.68, darkIron, leather, bronze, 1.08)
  body.add(leftLeg, rightLeg)

  // Torso group (waist pivot at y=0.78)
  const torso = new Group()
  torso.position.set(0, 0.78, 0)
  body.add(torso)

  // Heavy belt + tassets
  addMesh(torso, new CylinderGeometry(0.3, 0.32, 0.16, 8), leather, [0, 0.02, 0])
  addMesh(torso, new BoxGeometry(0.16, 0.13, 0.08), bronze, [0, 0.02, 0.29])
  addMesh(torso, new BoxGeometry(0.28, 0.22, 0.07), darkIron, [0, -0.14, 0.25])
  addMesh(torso, new BoxGeometry(0.28, 0.22, 0.07), darkIron, [0, -0.14, -0.24])

  // Broad V-tapered cuirass + fur collar + baldric + chest rune core
  addMesh(torso, new CylinderGeometry(0.37, 0.28, 0.56, 8), steel, [0, 0.34, 0])
  addMesh(torso, new BoxGeometry(0.56, 0.34, 0.34), darkIron, [0, 0.42, 0.04])
  addMesh(torso, new BoxGeometry(0.46, 0.24, 0.08), bronze, [0, 0.44, 0.22])
  addMesh(torso, new TorusGeometry(0.32, 0.095, 6, 12), fur, [0, 0.64, -0.02]).rotation.x = Math.PI / 2
  addMesh(torso, new OctahedronGeometry(0.085, 0), runeGlow, [0, 0.42, 0.28])

  // Billowing war cape (pivots from upper back)
  const cape = new Group()
  cape.position.set(0, 0.62, -0.22)
  const capeUpper = addMesh(cape, new BoxGeometry(0.58, 0.52, 0.06), capeMat, [0, -0.24, -0.04])
  capeUpper.rotation.x = 0.08
  const capeLower = addMesh(cape, new BoxGeometry(0.68, 0.44, 0.05), capeMat, [0, -0.66, -0.09])
  capeLower.rotation.x = 0.12
  addMesh(cape, new BoxGeometry(0.62, 0.06, 0.07), bronze, [0, -0.86, -0.11])
  torso.add(cape)

  // Sculpted horned war-helm head
  const head = new Group()
  head.position.set(0, 0.72, 0.02)
  torso.add(head)
  addMesh(head, new SphereGeometry(0.2, 12, 10), skin, [0, 0.14, 0])
  addMesh(head, new SphereGeometry(0.225, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), darkIron, [0, 0.18, -0.01])
  addMesh(head, new BoxGeometry(0.07, 0.18, 0.06), bronze, [0, 0.15, 0.2]) // nasal guard
  addMesh(head, new BoxGeometry(0.34, 0.06, 0.08), bronze, [0, 0.23, 0.16]) // brow ridge
  // Glowing berserker eyes
  addMesh(head, new BoxGeometry(0.065, 0.032, 0.04), runeGlow, [-0.07, 0.16, 0.185])
  addMesh(head, new BoxGeometry(0.065, 0.032, 0.04), runeGlow, [0.07, 0.16, 0.185])
  // Curved twin steel horns
  const leftHorn = addMesh(head, new ConeGeometry(0.058, 0.32, 6), bronze, [-0.24, 0.34, 0.02])
  leftHorn.rotation.z = 0.68
  leftHorn.rotation.x = 0.2
  const rightHorn = addMesh(head, new ConeGeometry(0.058, 0.32, 6), bronze, [0.24, 0.34, 0.02])
  rightHorn.rotation.z = -0.68
  rightHorn.rotation.x = 0.2

  // Left arm + spiked pauldron + forearm buckler
  const leftArm = new Group()
  leftArm.position.set(-0.44, 0.56, 0)
  torso.add(leftArm)
  addMesh(leftArm, new DodecahedronGeometry(0.18, 0), bronze, [-0.04, 0.04, 0], [1.1, 0.85, 1.05])
  addMesh(leftArm, new ConeGeometry(0.05, 0.18, 5), darkIron, [-0.14, 0.18, 0]).rotation.z = 0.55
  addMesh(leftArm, new CylinderGeometry(0.11, 0.1, 0.44, 6), skin, [0, -0.22, 0])
  addMesh(leftArm, new CylinderGeometry(0.125, 0.11, 0.22, 6), darkIron, [0, -0.36, 0])
  // Arm buckler shield
  const buckler = addMesh(leftArm, new CylinderGeometry(0.24, 0.24, 0.06, 8), darkIron, [-0.14, -0.34, 0.06])
  buckler.rotation.z = Math.PI / 2
  const bucklerRim = addMesh(leftArm, new TorusGeometry(0.22, 0.032, 6, 12), bronze, [-0.16, -0.34, 0.06])
  bucklerRim.rotation.y = Math.PI / 2

  // Right arm + layered pauldron + Runed Greataxe weapon group
  const rightArm = new Group()
  rightArm.position.set(0.44, 0.56, 0)
  torso.add(rightArm)
  addMesh(rightArm, new DodecahedronGeometry(0.19, 0), bronze, [0.04, 0.04, 0], [1.15, 0.88, 1.05])
  addMesh(rightArm, new ConeGeometry(0.055, 0.2, 5), darkIron, [0.15, 0.19, 0]).rotation.z = -0.55
  addMesh(rightArm, new CylinderGeometry(0.115, 0.105, 0.44, 6), skin, [0, -0.22, 0])
  addMesh(rightArm, new CylinderGeometry(0.13, 0.115, 0.22, 6), darkIron, [0, -0.36, 0])

  const weapon = new Group()
  weapon.name = 'barbarian-weapon'
  weapon.position.set(0.04, -0.44, 0.12)
  rightArm.add(weapon)

  // Ornate Runed Greataxe
  const weaponGlowMaterial = runeGlow.clone()
  addMesh(weapon, new CylinderGeometry(0.04, 0.048, 1.24, 7), leather, [0, 0.3, 0])
  addMesh(weapon, new SphereGeometry(0.075, 7, 6), bronze, [0, -0.34, 0]) // pommel
  addMesh(weapon, new CylinderGeometry(0.07, 0.07, 0.16, 7), bronze, [0, 0.72, 0]) // collar
  // Twin crescent axe blades
  addMesh(weapon, new BoxGeometry(0.32, 0.48, 0.06), darkIron, [0.18, 0.84, 0], [1, 1, 0.85])
  addMesh(weapon, new BoxGeometry(0.2, 0.34, 0.055), darkIron, [-0.12, 0.84, 0])
  addMesh(weapon, new BoxGeometry(0.045, 0.52, 0.025), weaponGlowMaterial, [0.35, 0.84, 0]) // glowing front edge
  addMesh(weapon, new OctahedronGeometry(0.08, 0), weaponGlowMaterial, [0.05, 0.84, 0.04]) // blade rune heart
  addMesh(weapon, new ConeGeometry(0.06, 0.22, 5), steel, [0, 1.12, 0]) // top spike

  const { ultimateAura, heroLight } = addHeroPresentationExtras(root, marker, 0x99e6e0)
  return {
    classId: 'barbarian',
    root,
    body,
    weapon,
    rig: {
      torso,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      cape,
      ultimateAura,
      heroLight,
      weaponGlowMaterial,
      defaultWeaponColor: 0x7ef0e4,
      defaultWeaponEmissive: 0x25a9a2,
      baseCapeX: 0.18,
      baseRightArmPos: [0.44, 0.56, 0],
      baseLeftArmPos: [-0.44, 0.56, 0],
    },
  }
}

function createWizardProxy(): PlayerProxy {
  const root = new Group()
  root.name = 'player-proxy-wizard'

  const body = new Group()
  body.name = 'player-body'
  root.add(body)

  const robe = new MeshStandardMaterial({ color: 0x46428f, roughness: 0.62, metalness: 0.22 })
  const deepRobe = new MeshStandardMaterial({ color: 0x241f4a, roughness: 0.76, metalness: 0.16 })
  const gold = new MeshStandardMaterial({ color: 0xf0c975, roughness: 0.32, metalness: 0.72 })
  const shadowFace = new MeshStandardMaterial({ color: 0x1c1a29, roughness: 0.92 })
  const arcane = new MeshStandardMaterial({
    color: 0x9ad0ff,
    emissive: 0x3b82f6,
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.15,
  })
  const marker = createMarkerMaterial(0x88b8ff, 0x3464c9)

  // Subtle legs beneath flowing robe hem
  const leftLeg = createArmoredLeg(-0.13, 0.64, deepRobe, deepRobe, gold, 0.96)
  const rightLeg = createArmoredLeg(0.13, 0.64, deepRobe, deepRobe, gold, 0.96)
  body.add(leftLeg, rightLeg)

  const torso = new Group()
  torso.position.set(0, 0.78, 0)
  body.add(torso)

  // Layered flared arcane robe + gilded front stole + waist sash
  addMesh(torso, new CylinderGeometry(0.25, 0.48, 0.76, 10), deepRobe, [0, -0.26, 0])
  addMesh(torso, new BoxGeometry(0.18, 0.74, 0.08), gold, [0, -0.24, 0.32]).rotation.x = -0.14
  addMesh(torso, new CylinderGeometry(0.25, 0.28, 0.58, 9), robe, [0, 0.32, 0])
  addMesh(torso, new TorusGeometry(0.26, 0.055, 6, 14), gold, [0, 0.04, 0]).rotation.x = Math.PI / 2
  addMesh(torso, new OctahedronGeometry(0.095, 0), arcane, [0, 0.36, 0.27])

  // High arcane mantle collar + gilded shoulder wings
  addMesh(torso, new CylinderGeometry(0.39, 0.27, 0.24, 10), gold, [0, 0.58, -0.02])
  addMesh(torso, new CylinderGeometry(0.34, 0.24, 0.28, 10), deepRobe, [0, 0.61, -0.02])

  // Flowing astral cape
  const cape = new Group()
  cape.position.set(0, 0.58, -0.22)
  addMesh(cape, new BoxGeometry(0.56, 0.92, 0.05), robe, [0, -0.44, -0.04])
  addMesh(cape, new BoxGeometry(0.62, 0.08, 0.06), gold, [0, -0.88, -0.06])
  torso.add(cape)

  // Orbiting arcane crystals
  const orbiters = new Group()
  orbiters.position.set(0, 0.56, 0)
  addMesh(orbiters, new OctahedronGeometry(0.09, 0), arcane, [0.58, 0.14, 0])
  addMesh(orbiters, new OctahedronGeometry(0.075, 0), arcane, [-0.54, -0.06, 0.22])
  torso.add(orbiters)

  // Shadowed hood + iconic pointed Arcanist wide-brim hat + glowing sapphire eyes
  const head = new Group()
  head.position.set(0, 0.7, 0.02)
  torso.add(head)
  addMesh(head, new SphereGeometry(0.185, 12, 10), shadowFace, [0, 0.14, 0])
  addMesh(head, new BoxGeometry(0.06, 0.03, 0.04), arcane, [-0.062, 0.15, 0.165])
  addMesh(head, new BoxGeometry(0.06, 0.03, 0.04), arcane, [0.062, 0.15, 0.165])
  const hatBrim = addMesh(head, new CylinderGeometry(0.42, 0.46, 0.055, 12), deepRobe, [0, 0.28, -0.01])
  hatBrim.rotation.x = -0.1
  addMesh(head, new TorusGeometry(0.24, 0.036, 6, 14), gold, [0, 0.33, -0.02]).rotation.x = Math.PI / 2 - 0.1
  const hatMid = addMesh(head, new ConeGeometry(0.25, 0.44, 9), robe, [0, 0.54, -0.05])
  hatMid.rotation.x = -0.18
  const hatTip = addMesh(head, new ConeGeometry(0.11, 0.28, 7), robe, [0, 0.76, -0.16])
  hatTip.rotation.x = -0.58

  // Flowing wizard sleeves
  const leftArm = new Group()
  leftArm.position.set(-0.36, 0.52, 0.02)
  torso.add(leftArm)
  addMesh(leftArm, new CylinderGeometry(0.1, 0.16, 0.48, 7), robe, [0, -0.22, 0])
  addMesh(leftArm, new TorusGeometry(0.15, 0.026, 6, 10), gold, [0, -0.44, 0]).rotation.x = Math.PI / 2
  addMesh(leftArm, new OctahedronGeometry(0.065, 0), arcane, [0, -0.5, 0.08])

  const rightArm = new Group()
  rightArm.position.set(0.36, 0.52, 0.02)
  torso.add(rightArm)
  addMesh(rightArm, new CylinderGeometry(0.1, 0.16, 0.48, 7), robe, [0, -0.22, 0])
  addMesh(rightArm, new TorusGeometry(0.15, 0.026, 6, 10), gold, [0, -0.44, 0]).rotation.x = Math.PI / 2

  // Astral Eclipse Staff with spinning astrolabe ring
  const weaponGlowMaterial = arcane.clone()
  const weapon = new Group()
  weapon.name = 'wizard-staff'
  weapon.position.set(0.02, -0.36, 0.16)
  rightArm.add(weapon)

  addMesh(weapon, new CylinderGeometry(0.034, 0.044, 1.66, 7), deepRobe, [0, 0.24, 0])
  addMesh(weapon, new CylinderGeometry(0.055, 0.055, 0.16, 7), gold, [0, 0.92, 0])
  addMesh(weapon, new TorusGeometry(0.19, 0.028, 6, 16), gold, [0, 1.16, 0])
  const weaponHalo = addMesh(weapon, new TorusGeometry(0.135, 0.02, 6, 14), weaponGlowMaterial, [0, 1.16, 0])
  addMesh(weapon, new OctahedronGeometry(0.11, 0), weaponGlowMaterial, [0, 1.16, 0])

  const { ultimateAura, heroLight } = addHeroPresentationExtras(root, marker, 0x8fc4ff)
  return {
    classId: 'wizard',
    root,
    body,
    weapon,
    rig: {
      torso,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      cape,
      orbiters,
      weaponHalo,
      ultimateAura,
      heroLight,
      weaponGlowMaterial,
      defaultWeaponColor: 0x9ad0ff,
      defaultWeaponEmissive: 0x3b82f6,
      baseCapeX: 0.14,
      baseRightArmPos: [0.36, 0.52, 0.02],
      baseLeftArmPos: [-0.36, 0.52, 0.02],
    },
  }
}

function createDemonHunterProxy(): PlayerProxy {
  const root = new Group()
  root.name = 'player-proxy-demonHunter'

  const body = new Group()
  body.name = 'player-body'
  root.add(body)

  const coat = new MeshStandardMaterial({ color: 0x2c303d, roughness: 0.6, metalness: 0.36 })
  const darkLeather = new MeshStandardMaterial({ color: 0x1d1f29, roughness: 0.72, metalness: 0.26 })
  const crimson = new MeshStandardMaterial({ color: 0xb02c40, roughness: 0.64, metalness: 0.16 })
  const silver = new MeshStandardMaterial({ color: 0xd6dfe8, roughness: 0.28, metalness: 0.78 })
  const amber = new MeshStandardMaterial({
    color: 0xffbc66,
    emissive: 0xd96b1f,
    emissiveIntensity: 1.15,
    roughness: 0.22,
    metalness: 0.2,
  })
  const marker = createMarkerMaterial(0xe89c54, 0x9c551c)

  // Agile armored stalker legs
  const leftLeg = createArmoredLeg(-0.15, 0.68, darkLeather, coat, silver, 1.0)
  const rightLeg = createArmoredLeg(0.15, 0.68, darkLeather, coat, silver, 1.0)
  body.add(leftLeg, rightLeg)

  const torso = new Group()
  torso.position.set(0, 0.78, 0)
  body.add(torso)

  // Fitted trenchcoat torso + bandolier belt + coat tails
  addMesh(torso, new CylinderGeometry(0.27, 0.24, 0.58, 8), coat, [0, 0.32, 0])
  addMesh(torso, new CylinderGeometry(0.25, 0.27, 0.14, 8), darkLeather, [0, 0.02, 0])
  addMesh(torso, new BoxGeometry(0.13, 0.1, 0.07), silver, [0, 0.02, 0.25])
  // Split hunter coat-tails
  addMesh(torso, new BoxGeometry(0.2, 0.44, 0.06), coat, [-0.14, -0.22, -0.18]).rotation.x = 0.12
  addMesh(torso, new BoxGeometry(0.2, 0.44, 0.06), coat, [0.14, -0.22, -0.18]).rotation.x = 0.12
  // Diagonal bolt bandolier across chest
  const bandolier = addMesh(torso, new BoxGeometry(0.46, 0.08, 0.32), darkLeather, [0, 0.34, 0.02])
  bandolier.rotation.z = -0.58
  addMesh(torso, new BoxGeometry(0.05, 0.12, 0.05), amber, [0.06, 0.36, 0.24])
  addMesh(torso, new BoxGeometry(0.05, 0.12, 0.05), amber, [-0.04, 0.28, 0.24])

  // High crimson wrapped scarf collar
  addMesh(torso, new TorusGeometry(0.25, 0.075, 7, 14), crimson, [0, 0.62, 0.02]).rotation.x = Math.PI / 2

  // Dramatic flowing crimson split cloak & scarf tail
  const cape = new Group()
  cape.position.set(0, 0.6, -0.2)
  addMesh(cape, new BoxGeometry(0.56, 0.72, 0.05), crimson, [0, -0.34, -0.04])
  addMesh(cape, new BoxGeometry(0.22, 0.48, 0.045), crimson, [-0.17, -0.82, -0.09])
  addMesh(cape, new BoxGeometry(0.22, 0.56, 0.045), crimson, [0.17, -0.86, -0.1])
  torso.add(cape)

  // Deep cowled assassin hood + face wrap + piercing glowing amber eyes
  const head = new Group()
  head.position.set(0, 0.7, 0.02)
  torso.add(head)
  addMesh(head, new SphereGeometry(0.18, 10, 8), darkLeather, [0, 0.14, 0])
  addMesh(head, new DodecahedronGeometry(0.23, 0), coat, [0, 0.17, -0.04], [1.02, 1.08, 1.12])
  const hoodPeak = addMesh(head, new ConeGeometry(0.15, 0.24, 6), coat, [0, 0.3, -0.18])
  hoodPeak.rotation.x = -0.95
  // Glowing amber hunter eyes
  addMesh(head, new BoxGeometry(0.068, 0.032, 0.04), amber, [-0.068, 0.155, 0.172])
  addMesh(head, new BoxGeometry(0.068, 0.032, 0.04), amber, [0.068, 0.155, 0.172])

  // Left arm + silver pauldrons + off-hand shadow hand-crossbow
  const leftArm = new Group()
  leftArm.position.set(-0.36, 0.54, 0.02)
  torso.add(leftArm)
  addMesh(leftArm, new BoxGeometry(0.18, 0.12, 0.2), silver, [-0.04, 0.04, 0]).rotation.z = 0.28
  addMesh(leftArm, new CylinderGeometry(0.09, 0.085, 0.44, 6), coat, [0, -0.22, 0])
  // Off-hand compact hand-crossbow
  const offBow = new Group()
  offBow.position.set(0, -0.36, 0.2)
  addMesh(offBow, new BoxGeometry(0.08, 0.08, 0.4), darkLeather, [0, 0, 0.14])
  addMesh(offBow, new BoxGeometry(0.46, 0.045, 0.07), silver, [0, 0.02, 0.28])
  const offBolt = addMesh(offBow, new ConeGeometry(0.04, 0.18, 5), amber, [0, 0.035, 0.38])
  offBolt.rotation.x = Math.PI / 2
  leftArm.add(offBow)

  // Right arm + primary Dusk Repeater Crossbow
  const rightArm = new Group()
  rightArm.position.set(0.36, 0.54, 0.02)
  torso.add(rightArm)
  addMesh(rightArm, new BoxGeometry(0.18, 0.12, 0.2), silver, [0.04, 0.04, 0]).rotation.z = -0.28
  addMesh(rightArm, new CylinderGeometry(0.09, 0.085, 0.44, 6), coat, [0, -0.22, 0])

  const weaponGlowMaterial = amber.clone()
  const weapon = new Group()
  weapon.name = 'demonHunter-crossbow'
  weapon.position.set(0, -0.36, 0.2)
  rightArm.add(weapon)

  addMesh(weapon, new BoxGeometry(0.1, 0.1, 0.56), darkLeather, [0, 0, 0.18])
  addMesh(weapon, new BoxGeometry(0.12, 0.06, 0.24), silver, [0, 0.055, 0.26]) // top rail
  // Swept recurve bow arms
  const leftProd = addMesh(weapon, new BoxGeometry(0.34, 0.055, 0.075), silver, [-0.18, 0.02, 0.38])
  leftProd.rotation.y = 0.24
  const rightProd = addMesh(weapon, new BoxGeometry(0.34, 0.055, 0.075), silver, [0.18, 0.02, 0.38])
  rightProd.rotation.y = -0.24
  addMesh(weapon, new BoxGeometry(0.64, 0.018, 0.018), weaponGlowMaterial, [0, 0.02, 0.31]) // energy bowstring
  const boltTip = addMesh(weapon, new ConeGeometry(0.052, 0.24, 5), weaponGlowMaterial, [0, 0.05, 0.52])
  boltTip.rotation.x = Math.PI / 2

  const { ultimateAura, heroLight } = addHeroPresentationExtras(root, marker, 0xffc078)
  return {
    classId: 'demonHunter',
    root,
    body,
    weapon,
    rig: {
      torso,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      cape,
      ultimateAura,
      heroLight,
      weaponGlowMaterial,
      defaultWeaponColor: 0xffbc66,
      defaultWeaponEmissive: 0xd96b1f,
      baseCapeX: 0.22,
      baseRightArmPos: [0.36, 0.54, 0.02],
      baseLeftArmPos: [-0.36, 0.54, 0.02],
    },
  }
}

function createArmoredLeg(
  x: number,
  hipY: number,
  greaveMat: MeshStandardMaterial,
  thighMat: MeshStandardMaterial,
  trimMat: MeshStandardMaterial,
  scale: number,
): Group {
  const leg = new Group()
  leg.position.set(x, hipY, 0)
  addMesh(leg, new CylinderGeometry(0.105 * scale, 0.095 * scale, 0.32, 6), thighMat, [0, -0.16, 0])
  addMesh(leg, new BoxGeometry(0.13 * scale, 0.1, 0.13 * scale), trimMat, [0, -0.32, 0.03]) // knee guard
  addMesh(leg, new CylinderGeometry(0.095 * scale, 0.115 * scale, 0.32, 6), greaveMat, [0, -0.49, 0])
  addMesh(leg, new BoxGeometry(0.15 * scale, 0.11, 0.24 * scale), greaveMat, [0, -0.62, 0.05]) // armored boot
  return leg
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
    emissiveIntensity: 0.9,
    roughness: 0.3,
    transparent: true,
    opacity: 0.78,
  })
}

function addHeroPresentationExtras(
  root: Group,
  material: MeshStandardMaterial,
  rimLightColor: number,
): { ultimateAura: Mesh; heroLight: PointLight } {
  const footMarker = new Mesh(new TorusGeometry(0.56, 0.032, 6, 36), material)
  footMarker.name = 'player-ground-marker'
  footMarker.rotation.x = Math.PI / 2
  footMarker.position.y = 0.015
  root.add(footMarker)

  // Forward-facing directional chevron on the ground ring for crisp isometric orientation readability
  const chevron = new Mesh(new ConeGeometry(0.11, 0.2, 4), material)
  chevron.rotation.x = Math.PI / 2
  chevron.position.set(0, 0.025, 0.64)
  root.add(chevron)

  // Awakened Ultimate golden halo around feet
  const ultimateAura = new Mesh(
    new TorusGeometry(0.84, 0.055, 6, 32),
    new MeshBasicMaterial({
      color: 0xffc84a,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  )
  ultimateAura.rotation.x = Math.PI / 2
  ultimateAura.position.y = 0.03
  ultimateAura.visible = false
  root.add(ultimateAura)

  // Dedicated warm/class-tinted rim light following the hero so armor, horns, and weapons pop vividly
  const heroLight = new PointLight(rimLightColor, 5.2, 6.8, 1.8)
  heroLight.position.set(0.35, 2.35, 0.9)
  root.add(heroLight)

  return { ultimateAura, heroLight }
}

function attachResonanceWings(proxy: PlayerProxy): void {
  const wingsRoot = new Group()
  wingsRoot.name = 'hero-resonance-wings'
  wingsRoot.position.set(0, 0.46, -0.24)
  wingsRoot.visible = false

  const wingMaterial = new MeshBasicMaterial({
    color: 0xffc95e,
    transparent: true,
    opacity: 0.78,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })

  const buildWingSide = (sign: 1 | -1): Group => {
    const side = new Group()
    side.position.set(sign * 0.12, 0.04, 0)
    // 5 tapered radiant spectral energy feathers fanning gracefully outward
    const specs: Array<[number, number, number, number, number]> = [
      [0.44, 0.34, 1.15, 0.16, 0.56],
      [0.54, 0.16, 1.32, 0.17, 0.24],
      [0.52, -0.04, 1.18, 0.15, -0.06],
      [0.44, -0.22, 0.94, 0.13, -0.36],
      [0.34, -0.36, 0.68, 0.11, -0.62],
    ]
    for (const [ox, oy, len, width, angleZ] of specs) {
      const feather = new Mesh(new ConeGeometry(width, len, 4), wingMaterial)
      feather.scale.set(1, 1, 0.22)
      feather.position.set(sign * ox, oy, -0.08)
      feather.rotation.z = sign * (-Math.PI / 2 + angleZ)
      feather.rotation.x = 0.14
      side.add(feather)
    }
    return side
  }

  const leftWing = buildWingSide(-1)
  const rightWing = buildWingSide(1)
  wingsRoot.add(leftWing, rightWing)
  proxy.rig.torso.add(wingsRoot)

  proxy.rig.resonanceWings = wingsRoot
  proxy.rig.leftWing = leftWing
  proxy.rig.rightWing = rightWing
  proxy.rig.wingMaterial = wingMaterial
  proxy.rig.resonanceRank = 0
}
