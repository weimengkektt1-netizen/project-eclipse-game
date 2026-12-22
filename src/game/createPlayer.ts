import { createRegalia } from './visuals/equipment'
import type { InventoryState } from './loot/inventory'
import { addWarHelm, ArmoredLeg, axeBlade, cuirass, pauldron, plate, sleeve, wizardRobe } from './visuals/armor'
import { markShadowCasters } from './visuals/sceneResources'
import { Mantle } from './visuals/mantle'
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PointLight,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from 'three'
import type { ItemInstance, ItemRarity } from './loot/items'
import { getItemUpgradeLevel } from './loot/items'
import { HERO_TRANSMOGS } from './progression/reliquary'
import type { HeroTransmogId } from './progression/reliquary'
import type { PlayerClassId, PlayerEntityState } from './simulation/types'
import { getArmorMetalTextures } from './visuals/proceduralTextures'

export interface PlayerRig {
  torso: Group
  head: Group
  leftArm: Group
  rightArm: Group
  leftLeg: ArmoredLeg
  rightLeg: ArmoredLeg
  offBow?: Group
  regalia?: ReturnType<typeof createRegalia>
  cape: Mantle
  orbiters?: Group
  weaponHalo?: Mesh
  ultimateAura?: Mesh
  heroLight?: PointLight
  resonanceWings?: Group
  leftWing?: Group
  rightWing?: Group
  wingMaterial?: MeshBasicMaterial
  resonanceRank?: number
  transmogHalo?: Group
  transmogRingMat?: MeshBasicMaterial
  transmogGemMat?: MeshStandardMaterial
  activeTransmog?: HeroTransmogId
  companionWisp?: Group
  companionCoreMat?: MeshBasicMaterial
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

export function syncEquipment(proxy: PlayerProxy, equipment: Readonly<InventoryState['equipment']>): void {
  applyWeaponVisualTier(proxy, equipment.weapon)
  if (equipment.armor || equipment.amulet || equipment.weapon) {
    proxy.rig.regalia ??= createRegalia(proxy)
  }
  proxy.rig.regalia?.update(equipment)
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

export function applyHeroTransmogVisual(
  proxy: PlayerProxy,
  transmogId: HeroTransmogId = 'default',
): void {
  const { rig } = proxy
  rig.activeTransmog = transmogId
  const def = HERO_TRANSMOGS[transmogId]

  if (transmogId === 'default') {
    if (rig.transmogHalo) rig.transmogHalo.visible = false
    return
  }

  if (!rig.transmogHalo) {
    const halo = new Group()
    halo.name = 'hero-transmog-halo'
    halo.position.set(0, 0.56, -0.22)

    const ringMat = new MeshBasicMaterial({
      color: def.accentHex,
      transparent: true,
      opacity: 0.72,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
    const ring = new Mesh(new TorusGeometry(0.46, 0.022, 6, 32), ringMat)
    halo.add(ring)

    const innerRing = new Mesh(new TorusGeometry(0.32, 0.014, 6, 24), ringMat)
    innerRing.rotation.z = Math.PI / 6
    halo.add(innerRing)

    const gemMat = new MeshStandardMaterial({
      color: def.secondaryHex,
      emissive: def.accentHex,
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.4,
    })
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2
      const shard = new Mesh(new OctahedronGeometry(0.068), gemMat)
      shard.position.set(Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0)
      shard.scale.set(0.75, 1.35, 0.75)
      halo.add(shard)
    }

    rig.torso.add(halo)
    rig.transmogHalo = halo
    rig.transmogRingMat = ringMat
    rig.transmogGemMat = gemMat
  }

  rig.transmogHalo.visible = true
  rig.transmogRingMat?.color.setHex(def.accentHex)
  if (rig.transmogGemMat) {
    rig.transmogGemMat.color.setHex(def.secondaryHex)
    rig.transmogGemMat.emissive.setHex(def.accentHex)
  }
  if (rig.heroLight) {
    rig.heroLight.color.setHex(def.accentHex)
  }
  if (rig.wingMaterial) {
    rig.wingMaterial.color.setHex(def.accentHex)
  }
  rig.cape.cloth.material.color.setHex(def.capeTintHex)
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
  const shadow = new Mesh(
    new CircleGeometry(0.62, 22),
    new MeshBasicMaterial({ color: 0x04060a, transparent: true, opacity: 0.56, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.015
  proxy.root.add(shadow)
  const { rig } = proxy
  const trim = classId === 'demonHunter' ? 0xc7dcf6 : 0xefbc69
  for (const arm of [rig.leftArm, rig.rightArm]) arm.add(sleeve(classId === 'wizard', trim))
  rig.cape.rotation.x = rig.baseCapeX
  poseHeroForDisplay(proxy)
  markShadowCasters(proxy.body)
  attachResonanceWings(proxy)
  attachCompanionWisp(proxy)
  return proxy
}

export function poseHeroForDisplay({ classId, rig, weapon }: PlayerProxy): void {
  rig.leftArm.rotation.set(-0.26, 0, -0.12)
  rig.rightArm.rotation.set(-0.37, 0, 0.16)
  weapon.rotation.x = 0.48
  weapon.rotation.z = -0.36
  if (classId === 'wizard') {
    weapon.rotation.z = -0.24
    rig.leftArm.rotation.x = -0.68
  } else if (rig.offBow) {
    rig.leftArm.rotation.x = -0.64
    rig.rightArm.rotation.x = -0.79
    weapon.rotation.set(1.16, 0, 0)
    rig.offBow.rotation.x = 1.06
  }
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
  rig.leftLeg.knee.rotation.x = 0
  rig.rightLeg.knee.rotation.x = 0
  weapon.rotation.set(0, 0, 0)
  weapon.position.set(0, -0.44, 0.14)

  if (isDead) {
    const collapse = Math.min(1, combat.deathElapsed / 0.55)
    body.rotation.x = collapse * (Math.PI * 0.48)
    body.position.y = Math.max(0.08, (1 - collapse) * 0.15)
    body.scale.setScalar(1)
    rig.cape.rotation.x = rig.baseCapeX + collapse * 0.5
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
  if (rig.transmogHalo?.visible) {
    rig.transmogHalo.rotation.z = elapsedTime * 0.85
    const pulse = 1 + Math.sin(elapsedTime * 3.4) * 0.05
    rig.transmogHalo.scale.setScalar(pulse)
  }
  const recoil = Math.min(1, combat.hitFlashRemaining * 8)
  rig.head.rotation.x = -recoil * 0.19
  rig.head.rotation.y = -stride * 0.06
  rig.torso.rotation.z = recoil * 0.135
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

  // Locomotion limb stride + subtle heroic shoulder counter-twist & fluid sprint weight transfer
  rig.leftLeg.rotation.x = stride * 0.72
  rig.rightLeg.rotation.x = -stride * 0.72
  const kneeLift = moveFactor * 0.88
  rig.leftLeg.knee.rotation.x = dodge.active ? 0.95 : Math.max(0, -Math.cos(stridePhase)) * kneeLift
  rig.rightLeg.knee.rotation.x = dodge.active ? 0.64 : Math.max(0, Math.cos(stridePhase)) * kneeLift
  rig.leftArm.rotation.x = -stride * 0.56
  rig.rightArm.rotation.x = stride * 0.42
  rig.torso.rotation.y = stride * 0.11 + Math.sin(elapsedTime * 1.45) * 0.025 * (1 - moveFactor)
  rig.torso.rotation.x = moveFactor * 0.08 + breathe * 0.5
  rig.torso.rotation.z = recoil * 0.135 - stride * 0.035 * moveFactor
  rig.torso.position.y = 0.78 + breathe * 0.6 + Math.abs(stride) * 0.018 * moveFactor

  // Cape & class ambient animations
  rig.cape.rotation.x = rig.baseCapeX + moveFactor * 0.4 + (dodge.active ? 0.38 : 0)
  rig.cape.animate(elapsedTime, moveFactor, dodge.active)
  rig.regalia?.animate(elapsedTime)
  if (rig.orbiters) {
    const spinBoost = anySkillTimer > 0 ? 4.5 : 1
    rig.orbiters.rotation.y = elapsedTime * 1.45 * spinBoost
    rig.orbiters.position.y = 0.56 + Math.sin(elapsedTime * 3.2) * 0.06
  }
  if (rig.weaponHalo) {
    rig.weaponHalo.rotation.y = elapsedTime * (anySkillTimer > 0 ? 7.5 : 2.2)
    rig.weaponHalo.rotation.x = Math.sin(elapsedTime * 1.8) * 0.35
  }
  if (rig.companionWisp) {
    const ultReady = (combat.ultimate?.charge ?? 0) >= 100
    const bobX = 0.72 + Math.sin(elapsedTime * 2.1) * 0.14
    const bobY = 1.48 + Math.sin(elapsedTime * 3.1) * 0.15
    const bobZ = 0.12 + Math.cos(elapsedTime * 1.9) * 0.16
    rig.companionWisp.position.set(bobX, bobY, bobZ)
    rig.companionWisp.rotation.y = elapsedTime * 2.4
    const pulse = (ultReady ? 1.28 : 1.0) + Math.sin(elapsedTime * (ultReady ? 8.5 : 4.2)) * 0.12
    rig.companionWisp.scale.setScalar(pulse)
    if (rig.companionCoreMat) {
      rig.companionCoreMat.color.setHex(ultReady ? 0xffe478 : 0xff9b42)
    }
  }

  // Class-specific combat poses
  const direction = attackStage === 2 ? -1 : 1
  const strength = attackStage === 3 ? 1.25 : 0.92
  const phaseProg = attackPhaseDuration > 1e-4 ? Math.min(1, attack.phaseElapsed / attackPhaseDuration) : 0

  if (classId === 'barbarian') {
    rig.rightArm.rotation.z = 0.16
    rig.leftArm.rotation.z = -0.12
    weapon.position.set(0.04, -0.44, 0.12)
    if (combat.guard?.active) {
      // Crisp defensive shield-brace guard stance
      rig.torso.rotation.y = 0.28
      rig.torso.rotation.x = 0.08
      rig.leftArm.rotation.set(-1.18, 0.52, 0.22)
      rig.rightArm.rotation.set(-0.78, -0.35, -0.22)
      weapon.rotation.set(0.45, 0, -0.35)
    } else if (anySkillTimer > 0) {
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
      weapon.rotation.x = 0.41
      weapon.rotation.z = -0.38
    }
  } else if (classId === 'wizard') {
    weapon.position.set(0.02, -0.44, 0.136)
    if (combat.guard?.active) {
      rig.torso.rotation.x = -0.06
      rig.rightArm.rotation.set(-1.12, -0.38, -0.18)
      rig.leftArm.rotation.set(-1.05, 0.42, 0.2)
      weapon.rotation.z = 0.42
    } else if (anySkillTimer > 0) {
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
      weapon.rotation.set(0.48, 0, -0.21)
    }
  } else {
    // Demon Hunter dual-crossbow aim, guard brace & recoil
    weapon.position.set(0, -0.436, 0.142)
    if (combat.guard?.active) {
      rig.torso.rotation.x = 0.1
      rig.rightArm.rotation.set(-1.15, -0.48, -0.25)
      rig.leftArm.rotation.set(-1.15, 0.48, 0.25)
    } else if (anySkillTimer > 0) {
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
    // Match each crossbow to the horizon as its forearm raises.
    weapon.rotation.x = -rig.rightArm.rotation.x + 0.06
    if (rig.offBow) rig.offBow.rotation.x = -rig.leftArm.rotation.x + 0.06
  }
}

function createBarbarianProxy(): PlayerProxy {
  const root = new Group()
  root.name = 'player-proxy-barbarian'

  const body = new Group()
  body.name = 'player-body'
  root.add(body)

  const metalBump = getArmorMetalTextures()?.metalBump ?? null
  const steel = new MeshStandardMaterial({ color: 0x4b6476, roughness: 0.32, metalness: 0.72, bumpMap: metalBump, bumpScale: 0.035 })
  const darkIron = new MeshStandardMaterial({ color: 0x242c37, roughness: 0.44, metalness: 0.68, bumpMap: metalBump, bumpScale: 0.04 })
  const bronze = new MeshStandardMaterial({ color: 0xe6ac5a, roughness: 0.28, metalness: 0.82, bumpMap: metalBump, bumpScale: 0.03 })
  const leather = new MeshStandardMaterial({ color: 0x4e3022, roughness: 0.82, metalness: 0.12 })
  const fur = new MeshStandardMaterial({ color: 0x61554c, roughness: 0.94, metalness: 0.03 })
  const runeGlow = new MeshStandardMaterial({
    color: 0xffc66e,
    emissive: 0xe86a18,
    emissiveIntensity: 1.15,
    roughness: 0.18,
    metalness: 0.25,
  })
  const marker = createMarkerMaterial(0xe5a254, 0x994a16)

  // Articulated sculpted legs (hip pivot at y=0.68)
  const leftLeg = new ArmoredLeg(-0.17, 1.1, 0xefbc69)
  const rightLeg = new ArmoredLeg(0.17, 1.1, 0xefbc69)
  body.add(leftLeg, rightLeg)

  // Torso group (waist pivot at y=0.78)
  const torso = new Group()
  torso.position.set(0, 0.78, 0)
  body.add(torso)

  // Heavy gilded war-belt + layered gothic tassets
  addMesh(torso, new CylinderGeometry(0.28, 0.31, 0.15, 14), leather, [0, 0.02, 0])
  addMesh(torso, new TorusGeometry(0.3, 0.042, 8, 18), bronze, [0, 0.04, 0]).rotation.x = Math.PI / 2
  addMesh(torso, new OctahedronGeometry(0.095, 0), bronze, [0, 0.02, 0.3], [1.1, 0.9, 0.5])
  torso.add(plate([
    [-0.202, 0.355, 0.262, 0, 0.065, 0xe5a254],
    [-0.182, 0.355, 0.26, 0, 0.065, 0xe5a254],
    [-0.176, 0.352, 0.258, 0, 0.065, 0x252635],
    [-0.056, 0.317, 0.248, 0, 0.04, 0x465570],
    [0.014, 0.291, 0.24, 0, 0, 0x211c23],
  ], 0.1, 24))
  torso.add(cuirass())
  addMesh(torso, new TorusGeometry(0.281, 0.071, 9, 32), fur, [0, 0.638, -0.032], [1.17, 0.87, 1]).rotation.x = Math.PI / 2
  addMesh(torso, new OctahedronGeometry(0.094), bronze, [0, 0.436, 0.329], [1, 1.38, 0.55])
  addMesh(torso, new OctahedronGeometry(0.062), runeGlow, [0, 0.436, 0.364], [1, 1.45, 0.55])

  const cape = new Mantle('barbarian')
  cape.position.set(0, 0.64, -0.22)
  torso.add(cape)

  // Sculpted horned war-helm head with curved bull horns
  const head = new Group()
  head.position.set(0, 0.72, 0.02)
  torso.add(head)
  addWarHelm(head, bronze, runeGlow)

  // Left arm + domed layered gothic pauldron + spiked crest + forearm buckler
  const leftArm = new Group()
  leftArm.position.set(-0.44, 0.56, 0)
  torso.add(leftArm)
  leftArm.add(pauldron(-1))
  // Arm buckler shield
  const buckler = addMesh(leftArm, new CylinderGeometry(0.24, 0.24, 0.06, 8), darkIron, [-0.14, -0.34, 0.06])
  buckler.rotation.z = Math.PI / 2
  const bucklerRim = addMesh(leftArm, new TorusGeometry(0.22, 0.032, 6, 12), bronze, [-0.16, -0.34, 0.06])
  bucklerRim.rotation.y = Math.PI / 2

  // Right arm + matching sculpted domed gothic pauldron + curved Runed Battleaxe
  const rightArm = new Group()
  rightArm.position.set(0.44, 0.56, 0)
  torso.add(rightArm)
  rightArm.add(pauldron(1))

  const weapon = new Group()
  weapon.name = 'barbarian-weapon'
  weapon.position.set(0.04, -0.44, 0.12)
  rightArm.add(weapon)

  // Sculpted Curved Twin-Crescent Runed Battleaxe
  const weaponGlowMaterial = runeGlow.clone()
  addMesh(weapon, new CylinderGeometry(0.04, 0.048, 1.32, 10), leather, [0, 0.32, 0])
  addMesh(weapon, new SphereGeometry(0.075, 10, 8), bronze, [0, -0.34, 0]) // pommel
  addMesh(weapon, new CylinderGeometry(0.075, 0.075, 0.18, 10), bronze, [0, 0.74, 0]) // collar
  for (const side of [-1, 1]) {
    const size = side < 0 ? 0.78 : 1
    const blade = addMesh(weapon, axeBlade(), steel, [0, 0.86, 0])
    blade.scale.set(side * size, size, 1)
    const edge = addMesh(weapon, new TorusGeometry(0.422 * size, 0.018, 6, 26, 1.66), weaponGlowMaterial, [0, 0.86, 0])
    edge.rotation.z = (side === 1 ? 0 : Math.PI) - 0.83
  }
  addMesh(weapon, new OctahedronGeometry(0.09, 0), weaponGlowMaterial, [0.04, 0.86, 0.045]) // blade rune heart
  addMesh(weapon, new ConeGeometry(0.083, 0.245, 8), bronze, [0, 1.057, 0]) // top spear spike

  const { ultimateAura, heroLight } = addHeroPresentationExtras(root, marker, 0xffce9c)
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
      defaultWeaponColor: 0xffc66e,
      defaultWeaponEmissive: 0xe86a18,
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

  const metalBump = getArmorMetalTextures()?.metalBump ?? null
  const deepRobe = new MeshStandardMaterial({ color: 0x1d1842, roughness: 0.68, metalness: 0.22, bumpMap: metalBump, bumpScale: 0.02 })
  const gold = new MeshStandardMaterial({ color: 0xf4cd74, roughness: 0.26, metalness: 0.84, bumpMap: metalBump, bumpScale: 0.025 })
  const shadowFace = new MeshStandardMaterial({ color: 0x171424, roughness: 0.9 })
  const arcane = new MeshStandardMaterial({
    color: 0x9ad8ff,
    emissive: 0x3888ff,
    emissiveIntensity: 1.25,
    roughness: 0.16,
    metalness: 0.2,
  })
  const marker = createMarkerMaterial(0x88b8ff, 0x3464c9)

  // Subtle legs beneath flowing robe hem
  const leftLeg = new ArmoredLeg(-0.13, 0.9, 0x968660)
  const rightLeg = new ArmoredLeg(0.13, 0.9, 0x968660)
  body.add(leftLeg, rightLeg)

  const torso = new Group()
  torso.position.set(0, 0.78, 0)
  body.add(torso)

  torso.add(wizardRobe())
  const clasp = addMesh(torso, new OctahedronGeometry(0.14), gold, [0, 0.384, 0.265])
  clasp.scale.set(0.92, 1.42, 0.49)
  addMesh(torso, new TorusGeometry(0.26, 0.048, 8, 18), gold, [0, 0.04, 0]).rotation.x = Math.PI / 2
  addMesh(torso, new OctahedronGeometry(0.086, 0), arcane, [0, 0.38, 0.306], [0.91, 1.34, 0.72])

  // High arcane cathedral mantle + floating celestial halo behind collar
  addMesh(torso, new CylinderGeometry(0.42, 0.27, 0.24, 14, 1, true, Math.PI * 0.4, Math.PI * 1.2), gold, [0, 0.62, -0.02])
  addMesh(torso, new TorusGeometry(0.34, 0.022, 8, 22), arcane, [0, 0.78, -0.18])

  const cape = new Mantle('wizard')
  cape.position.set(0, 0.58, -0.22)
  torso.add(cape)

  // Triple orbiting arcane star crystals
  const orbiters = new Group()
  orbiters.position.set(0, 0.56, 0)
  addMesh(orbiters, new OctahedronGeometry(0.092, 0), arcane, [0.6, 0.16, 0])
  addMesh(orbiters, new OctahedronGeometry(0.078, 0), arcane, [-0.52, -0.04, 0.3])
  addMesh(orbiters, new OctahedronGeometry(0.072, 0), arcane, [-0.08, 0.22, -0.58])
  torso.add(orbiters)

  // Shadowed hood + iconic pointed Arcanist wide-brim hat + glowing sapphire eyes
  const head = new Group()
  head.position.set(0, 0.7, 0.02)
  torso.add(head)
  addMesh(head, new SphereGeometry(0.185, 20, 14), shadowFace, [0, 0.14, 0])
  const veil = plate([
    [-0.067, 0.214, 0.187, 0, 0.102, 0x201b42],
    [0.045, 0.18, 0.181, 0.027, 0.034, 0x583f86],
    [0.087, 0.176, 0.17, 0.022, 0.05, 0xe3bf76],
    [0.102, 0.175, 0.161, 0.027, 0.044, 0xd4a963],
  ], 0.055, 20)
  head.add(veil)
  addMesh(head, new SphereGeometry(0.021, 10, 6), arcane, [-0.062, 0.15, 0.177], [1.62, 0.64, 0.86])
  addMesh(head, new SphereGeometry(0.021, 10, 6), arcane, [0.062, 0.15, 0.177], [1.62, 0.64, 0.86])
  const hatBrim = addMesh(head, new CylinderGeometry(0.42, 0.46, 0.044, 36), deepRobe, [0, 0.28, -0.01])
  hatBrim.rotation.x = -0.1
  addMesh(head, new TorusGeometry(0.24, 0.036, 6, 14), gold, [0, 0.33, -0.02]).rotation.x = Math.PI / 2 - 0.1
  const crown = plate([
    [0.31, 0.24, 0.235, -0.02, 0.03, 0x342357],
    [0.369, 0.218, 0.21, -0.029, 0.028, 0xcc9654],
    [0.38, 0.217, 0.208, -0.04, 0.025, 0xfbd68e],
    [0.40, 0.203, 0.194, -0.05, 0.026, 0x2a1a5b],
    [0.55, 0.141, 0.13, -0.064, 0.01, 0x504085],
    [0.674, 0.094, 0.105, -0.113, 0, 0x342357],
    [0.735, 0.058, 0.072, -0.19, 0, 0x493572],
    [0.776, 0.008, 0.014, -0.326, 0, 0xb18561],
  ], 0.047)
  crown.material.metalness = 0.14
  crown.material.roughness = 0.75
  head.add(crown)
  addMesh(head, new OctahedronGeometry(0.05), arcane, [0, 0.35, 0.19], [0.8, 1.42, 0.56])

  // Arcane pauldrons
  const leftArm = new Group()
  leftArm.position.set(-0.36, 0.52, 0.02)
  torso.add(leftArm)
  addMesh(leftArm, new OctahedronGeometry(0.065, 0), arcane, [0, -0.59, 0.19])

  const rightArm = new Group()
  rightArm.position.set(0.36, 0.52, 0.02)
  torso.add(rightArm)

  for (const side of [-1, 1]) {
    const pad = pauldron(side, 0xe1bd76)
    pad.scale.set(0.72, 0.58, 0.79)
    pad.material.color.setHex(0xd6baff)
    const arm = side === 1 ? rightArm : leftArm
    arm.add(pad)
  }

  // Astral Eclipse Staff with spinning astrolabe ring
  const weaponGlowMaterial = arcane.clone()
  const weapon = new Group()
  weapon.name = 'wizard-staff'
  weapon.position.set(0.02, -0.44, 0.136)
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

  const metalBump = getArmorMetalTextures()?.metalBump ?? null
  const coat = new MeshStandardMaterial({ color: 0x262936, roughness: 0.5, metalness: 0.48, bumpMap: metalBump, bumpScale: 0.03 })
  const darkLeather = new MeshStandardMaterial({ color: 0x181a24, roughness: 0.66, metalness: 0.32 })
  const crimson = new MeshStandardMaterial({ color: 0xba253d, roughness: 0.6, metalness: 0.16 })
  const silver = new MeshStandardMaterial({ color: 0xdce5ee, roughness: 0.24, metalness: 0.86, bumpMap: metalBump, bumpScale: 0.025 })
  const amber = new MeshStandardMaterial({
    color: 0xffbc66,
    emissive: 0xd96b1f,
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.2,
  })
  const marker = createMarkerMaterial(0xe89c54, 0x9c551c)

  // Agile sculpted stalker legs
  const leftLeg = new ArmoredLeg(-0.15, 0.93, 0xc5d9ff)
  const rightLeg = new ArmoredLeg(0.15, 0.93, 0xc5d9ff)
  body.add(leftLeg, rightLeg)

  const torso = new Group()
  torso.position.set(0, 0.78, 0)
  body.add(torso)

  // Sculpted LatheGeometry gothic hunter trenchcoat + silver buckle + crimson scarf
  const coatProfile = [
    new Vector2(0.292, -0.175),
    new Vector2(0.284, -0.08),
    new Vector2(0.24, 0.0),
    new Vector2(0.23, 0.16),
    new Vector2(0.31, 0.44),
    new Vector2(0.34, 0.58),
    new Vector2(0.22, 0.64),
  ]
  addMesh(torso, new LatheGeometry(coatProfile, 14), coat, [0, 0.02, 0], [1.04, 1, 0.84])
  addMesh(torso, new TorusGeometry(0.25, 0.04, 8, 16), darkLeather, [0, 0.03, 0]).rotation.x = Math.PI / 2
  addMesh(torso, new OctahedronGeometry(0.08, 0), silver, [0, 0.03, 0.26], [1.2, 0.85, 0.5])
  // Split hunter coat-tails
  addMesh(torso, new CylinderGeometry(0.22, 0.32, 0.46, 10, 1, true, Math.PI * 0.75, Math.PI * 0.5), coat, [0, -0.22, -0.02])
  // Diagonal bolt bandolier across chest with glowing ember-tipped bolts
  const bandolier = addMesh(torso, new BoxGeometry(0.51, 0.083, 0.068), darkLeather, [0, 0.34, 0.226])
  bandolier.rotation.z = -0.58
  addMesh(torso, new ConeGeometry(0.032, 0.14, 5), amber, [0.06, 0.36, 0.25])
  addMesh(torso, new ConeGeometry(0.032, 0.14, 5), amber, [-0.04, 0.28, 0.25])

  const buckle = addMesh(torso, new TorusGeometry(0.059, 0.012, 5, 4), silver, [0, 0.34, 0.277])
  buckle.rotation.z = 0.19
  // High crimson wrapped scarf collar
  addMesh(torso, new TorusGeometry(0.26, 0.078, 8, 16), crimson, [0, 0.62, 0.02]).rotation.x = Math.PI / 2

  const cape = new Mantle('demonHunter')
  cape.position.set(0, 0.60, -0.16)
  torso.add(cape)

  // Deep sculpted assassin cowl + crimson mask + piercing glowing amber eyes
  const head = new Group()
  head.position.set(0, 0.7, 0.02)
  torso.add(head)
  addMesh(head, new SphereGeometry(0.185, 14, 12), darkLeather, [0, 0.14, 0])
  const hood = plate([
    [0.172, 0.242, 0.256, -0.026, 0.042, 0x864351],
    [0.184, 0.239, 0.274, -0.026, 0.042, 0xc17264],
    [0.205, 0.237, 0.26, -0.028, 0.024, 0x282738],
    [0.318, 0.178, 0.19, -0.073, 0, 0x383c52],
    [0.387, 0.095, 0.14, -0.125, 0, 0x222439],
    [0.414, 0.006, 0.016, -0.252, 0, 0x181a26],
  ], 0.05)
  hood.material.metalness = 0.12
  head.add(hood)
  head.add(plate([
    [-0.054, 0.149, 0.161, 0.021, 0.04, 0x511427],
    [0.069, 0.201, 0.19, 0.017, 0.07, 0x9f2132],
    [0.115, 0.189, 0.198, 0.005, 0.016, 0xb32f42],
  ], 0.046, 20))
  addMesh(head, new SphereGeometry(0.028, 8, 8), amber, [-0.068, 0.136, 0.197], [1.4, 0.56, 0.7])
  addMesh(head, new SphereGeometry(0.028, 8, 8), amber, [0.068, 0.136, 0.197], [1.4, 0.56, 0.7])

  // Left arm + domed fluted silver pauldrons + off-hand shadow hand-crossbow
  const leftArm = new Group()
  leftArm.position.set(-0.36, 0.54, 0.02)
  torso.add(leftArm)
  const leftArmMail = pauldron(-1, 0xc7dcf6)
  leftArmMail.scale.set(0.75, 0.66, 0.74)
  leftArm.add(leftArmMail)
  // Off-hand compact hand-crossbow
  const offBow = new Group()
  offBow.position.set(0, -0.436, 0.142)
  addMesh(offBow, new BoxGeometry(0.08, 0.08, 0.4), darkLeather, [0, 0, 0.14])
  addMesh(offBow, new BoxGeometry(0.46, 0.045, 0.07), silver, [0, 0.02, 0.28])
  const offBolt = addMesh(offBow, new ConeGeometry(0.04, 0.18, 5), amber, [0, 0.035, 0.38])
  offBolt.rotation.x = Math.PI / 2
  leftArm.add(offBow)

  // Right arm + matching domed fluted silver pauldron + primary Dusk Repeater Crossbow
  const rightArm = new Group()
  rightArm.position.set(0.36, 0.54, 0.02)
  torso.add(rightArm)
  const rightArmMail = pauldron(1, 0xc7dcf6)
  rightArmMail.scale.set(0.75, 0.66, 0.74)
  rightArm.add(rightArmMail)

  const weaponGlowMaterial = amber.clone()
  const weapon = new Group()
  weapon.name = 'demonHunter-crossbow'
  weapon.position.set(0, -0.436, 0.142)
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
      offBow,
      defaultWeaponColor: 0xffbc66,
      defaultWeaponEmissive: 0xd96b1f,
      baseCapeX: 0.22,
      baseRightArmPos: [0.36, 0.54, 0.02],
      baseLeftArmPos: [-0.36, 0.54, 0.02],
    },
  }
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
  wingsRoot.position.set(0, 0.48, -0.25)
  wingsRoot.visible = false

  const wingMaterial = new MeshBasicMaterial({
    color: 0xffc95e,
    transparent: true,
    opacity: 0.78,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  const corePlumeMat = new MeshBasicMaterial({
    color: 0xfff5d6,
    transparent: true,
    opacity: 0.9,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })

  const buildWingSide = (sign: 1 | -1): Group => {
    const side = new Group()
    side.position.set(sign * 0.11, 0.06, 0)

    // Upper sweeping angelic arch frame (curved glowing energy spine)
    const arch = new Mesh(new TorusGeometry(0.68, 0.035, 6, 18, Math.PI * 0.62), corePlumeMat)
    arch.position.set(sign * 0.45, 0.14, -0.06)
    arch.rotation.z = sign > 0 ? 0.35 : Math.PI - 0.35
    arch.scale.set(1.15, 0.85, 0.35)
    side.add(arch)

    // 6 layered tapered seraphic energy plumes fanning cleanly in an arc (outer aura + incandescent inner spine)
    const specs: Array<[number, number, number, number, number]> = [
      [0.48, 0.46, 1.24, 0.13, 0.72],
      [0.62, 0.28, 1.44, 0.145, 0.44],
      [0.64, 0.06, 1.38, 0.14, 0.16],
      [0.56, -0.15, 1.18, 0.125, -0.14],
      [0.46, -0.34, 0.94, 0.11, -0.42],
      [0.34, -0.48, 0.72, 0.095, -0.68],
    ]
    for (const [ox, oy, len, width, angleZ] of specs) {
      const outer = new Mesh(new ConeGeometry(width, len, 5), wingMaterial)
      outer.scale.set(1, 1, 0.18)
      outer.position.set(sign * ox, oy, -0.08)
      outer.rotation.z = sign * (-Math.PI / 2 + angleZ)
      outer.rotation.x = 0.16
      side.add(outer)

      const inner = new Mesh(new ConeGeometry(width * 0.42, len * 0.88, 4), corePlumeMat)
      inner.scale.set(1, 1, 0.16)
      inner.position.set(sign * (ox * 0.94), oy + 0.01, -0.06)
      inner.rotation.z = sign * (-Math.PI / 2 + angleZ)
      inner.rotation.x = 0.16
      side.add(inner)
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

/**
 * Floating luminous Companion Spirit Wisp hovering beside the hero's shoulder
 * (inspired by Gate of Mists' iconic warm ember-spirit companion).
 */
function attachCompanionWisp(proxy: PlayerProxy): void {
  const wisp = new Group()
  wisp.name = 'hero-companion-wisp'
  wisp.position.set(0.72, 1.48, 0.12)

  const coreMat = new MeshBasicMaterial({
    color: 0xff9b42,
    transparent: true,
    opacity: 0.96,
    blending: AdditiveBlending,
    depthWrite: false,
  })
  const innerCore = new Mesh(new OctahedronGeometry(0.11, 1), new MeshBasicMaterial({
    color: 0xfff8dc,
    transparent: true,
    opacity: 0.98,
    blending: AdditiveBlending,
    depthWrite: false,
  }))
  const flameShell = new Mesh(new ConeGeometry(0.14, 0.34, 6), coreMat)
  flameShell.position.y = 0.06
  const auraHalo = new Mesh(new SphereGeometry(0.24, 10, 8), new MeshBasicMaterial({
    color: 0xff7c2e,
    transparent: true,
    opacity: 0.28,
    blending: AdditiveBlending,
    depthWrite: false,
  }))
  wisp.add(innerCore, flameShell, auraHalo)
  proxy.root.add(wisp)
  proxy.rig.companionWisp = wisp
  proxy.rig.companionCoreMat = coreMat
}
