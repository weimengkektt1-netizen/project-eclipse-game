import { createRegalia } from './visuals/equipment'
import type { InventoryState } from './loot/inventory'
import { getGearVisualSpec, resolveItemVisualId } from './loot/gearVisuals'
import type { GearVisualId } from './loot/gearVisuals'
import { loadGearModelInstance } from './visuals/gearModelCache'
import { disposeObject3D, markShadowCasters } from './visuals/sceneResources'
import { Mantle } from './visuals/mantle'
import { applyWangLinClassTint, GlbCharacterController, subscribeWangLinHairMode } from './visuals/glbCharacterRuntime'
import type { GlbAnimState } from './visuals/glbCharacterRuntime'
import {
  getCustomHeroGlbOverride,
  getHeroGlbUrl,
  getSharedDefaultHeroGlbUrl,
  loadGlbFromArrayBuffer,
  loadOptionalGlbModel,
  subscribeHeroGlbOverride,
} from './visuals/glbLoader'
import {
  buildImmortalSword,
  buildRestrictionBanner,
  buildXianxiaHead,
  buildXianxiaTorso,
  createOrbitingFlyingSwords,
  createXianxiaSleeve,
  FlowingHair,
  WANG_LIN_PALETTES,
  XianxiaLeg,
} from './visuals/xianxiaHero'
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  ConeGeometry,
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
import { HERO_TRANSMOGS } from './progression/reliquary'
import type { HeroTransmogId } from './progression/reliquary'
import type { PlayerClassId, PlayerEntityState } from './simulation/types'

export interface PlayerRig {
  torso: Group
  head: Group
  leftArm: Group
  rightArm: Group
  leftLeg: XianxiaLeg
  rightLeg: XianxiaLeg
  offBow?: Group
  regalia?: ReturnType<typeof createRegalia>
  cape: Mantle
  flowingHair?: FlowingHair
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
  glbController?: GlbCharacterController | null
  glbLastElapsed?: number
  glbSourceLabel?: string | null
  glbUnsubscribe?: () => void
  glbWeaponSlot?: Group | null
  glbDefaultWeapon?: Group | null
  glbCustomWeapon?: Group | null
  glbAmuletSlot?: Group | null
  glbCustomAmulet?: Group | null
  equippedWeaponVisualId?: GearVisualId | null
  equippedArmorVisualId?: GearVisualId | null
  equippedAmuletVisualId?: GearVisualId | null
  gearLoadToken?: number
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

function getActiveArmorTint(rig: PlayerRig): { robeHex: number; emissiveHex: number } | null {
  if (!rig.equippedArmorVisualId) return null
  const spec = getGearVisualSpec(rig.equippedArmorVisualId)
  if (spec.armorRobeTintHex === undefined) return null
  return { robeHex: spec.armorRobeTintHex, emissiveHex: spec.armorEmissiveHex ?? 0x101420 }
}

function mountGlbEquippedGear(proxy: PlayerProxy): void {
  const { rig } = proxy
  const token = (rig.gearLoadToken ?? 0) + 1
  rig.gearLoadToken = token

  // 1. Live-swap unique Blender 3D weapon directly into Wang Lin's rightHand bone!
  if (rig.glbWeaponSlot) {
    if (rig.glbCustomWeapon) {
      rig.glbWeaponSlot.remove(rig.glbCustomWeapon)
      disposeObject3D(rig.glbCustomWeapon)
      rig.glbCustomWeapon = null
    }
    const weaponId = rig.equippedWeaponVisualId ?? null
    if (!weaponId) {
      if (rig.glbDefaultWeapon) rig.glbDefaultWeapon.visible = true
    } else {
      const spec = getGearVisualSpec(weaponId)
      void loadGearModelInstance(weaponId).then((model) => {
        if (!model || rig.gearLoadToken !== token || !rig.glbWeaponSlot) {
          if (model) disposeObject3D(model)
          return
        }
        model.scale.setScalar(spec.handScale)
        rig.glbWeaponSlot.add(model)
        rig.glbCustomWeapon = model
        if (rig.glbDefaultWeapon) rig.glbDefaultWeapon.visible = false
      })
    }
  }

  // 2. Live-mount unique Blender 3D amulet talisman hovering beside Wang Lin's left shoulder!
  if (rig.glbAmuletSlot) {
    if (rig.glbCustomAmulet) {
      rig.glbAmuletSlot.remove(rig.glbCustomAmulet)
      disposeObject3D(rig.glbCustomAmulet)
      rig.glbCustomAmulet = null
    }
    const amuletId = rig.equippedAmuletVisualId ?? null
    if (amuletId) {
      const spec = getGearVisualSpec(amuletId)
      void loadGearModelInstance(amuletId).then((model) => {
        if (!model || rig.gearLoadToken !== token || !rig.glbAmuletSlot) {
          if (model) disposeObject3D(model)
          return
        }
        model.scale.setScalar(spec.handScale)
        rig.glbAmuletSlot.add(model)
        rig.glbCustomAmulet = model
      })
    }
  }

  // 3. Re-apply Wang Lin robe tint incorporating equipped unique armor palette
  if (rig.glbController && rig.glbSourceLabel === 'WangLin.glb') {
    applyWangLinClassTint(
      rig.glbController.root,
      proxy.classId,
      rig.activeTransmog ?? 'default',
      undefined,
      getActiveArmorTint(rig),
    )
  }
}

export function syncEquipment(proxy: PlayerProxy, equipment: Readonly<InventoryState['equipment']>): void {
  applyWeaponVisualTier(proxy, equipment.weapon)
  if (equipment.armor || equipment.amulet || equipment.weapon) {
    proxy.rig.regalia ??= createRegalia(proxy)
  }
  proxy.rig.regalia?.update(equipment)

  const nextWeaponId = equipment.weapon ? resolveItemVisualId(equipment.weapon) : null
  const nextArmorId = equipment.armor ? resolveItemVisualId(equipment.armor) : null
  const nextAmuletId = equipment.amulet ? resolveItemVisualId(equipment.amulet) : null
  const changed = nextWeaponId !== (proxy.rig.equippedWeaponVisualId ?? null)
    || nextArmorId !== (proxy.rig.equippedArmorVisualId ?? null)
    || nextAmuletId !== (proxy.rig.equippedAmuletVisualId ?? null)
  proxy.rig.equippedWeaponVisualId = nextWeaponId
  proxy.rig.equippedArmorVisualId = nextArmorId
  proxy.rig.equippedAmuletVisualId = nextAmuletId
  if (changed) {
    mountGlbEquippedGear(proxy)
  }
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

  if (rig.glbController && rig.glbSourceLabel === 'WangLin.glb') {
    applyWangLinClassTint(rig.glbController.root, proxy.classId, transmogId, undefined, getActiveArmorTint(rig))
  }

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
    new CircleGeometry(0.58, 22),
    new MeshBasicMaterial({ color: 0x04060a, transparent: true, opacity: 0.56, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.015
  proxy.root.add(shadow)
  const { rig } = proxy
  const palette = WANG_LIN_PALETTES[classId]
  for (const arm of [rig.leftArm, rig.rightArm]) arm.add(createXianxiaSleeve(palette, classId === 'wizard'))
  rig.cape.rotation.x = rig.baseCapeX
  poseHeroForDisplay(proxy)
  markShadowCasters(proxy.body)
  attachResonanceWings(proxy)
  attachCompanionWisp(proxy)
  // Auto-load high-poly rigged .glb if present in public/models/ or imported live via Hero Showcase
  if (typeof window !== 'undefined') {
    void refreshHeroGlbModel(proxy)
    const unsubGlb = subscribeHeroGlbOverride((changedClass) => {
      if (changedClass === proxy.classId) {
        void refreshHeroGlbModel(proxy)
      }
    })
    const unsubHair = subscribeWangLinHairMode(() => {
      if (rig.glbController && rig.glbSourceLabel === 'WangLin.glb') {
        applyWangLinClassTint(rig.glbController.root, proxy.classId, rig.activeTransmog ?? 'default', undefined, getActiveArmorTint(rig))
      }
    })
    rig.glbUnsubscribe = () => {
      unsubGlb()
      unsubHair()
    }
  }
  return proxy
}

/**
 * Asynchronously loads and mounts a commercial rigged .glb hero model (from live user upload or public/models/).
 * Gracefully falls back to the procedural Xianxia hero if no .glb exists.
 */
export async function refreshHeroGlbModel(
  proxy: PlayerProxy,
  onReady?: (controller: GlbCharacterController | null, label: string | null) => void,
): Promise<GlbCharacterController | null> {
  const { rig, root, body, classId } = proxy
  const override = getCustomHeroGlbOverride(classId)
  let sourceLabel: string | null = null
  let isSharedWangLin = false
  let asset = override
    ? await loadGlbFromArrayBuffer(override.buffer, 2.15)
    : await loadOptionalGlbModel(getHeroGlbUrl(classId), 2.15)

  if (override && asset) {
    sourceLabel = override.name
  } else if (asset) {
    sourceLabel = getHeroGlbUrl(classId).split('/').pop() ?? 'hero.glb'
  } else if (!override) {
    // Fall back to shared studio-grade 52-bone WangLin.glb across all hero forms!
    asset = await loadOptionalGlbModel(getSharedDefaultHeroGlbUrl(), 2.15)
    if (asset) {
      isSharedWangLin = true
      sourceLabel = 'WangLin.glb'
    }
  }

  // Clean up any previously mounted GLB instance
  if (rig.glbController) {
    root.remove(rig.glbController.root)
    rig.glbController.dispose()
    rig.glbController = null
    rig.glbSourceLabel = null
  }

  if (!asset) {
    body.visible = true
    onReady?.(null, null)
    return null
  }

  const glbRoot = asset.scene
  glbRoot.name = `hero-glb-${classId}`
  if (isSharedWangLin) {
    applyWangLinClassTint(glbRoot, classId, rig.activeTransmog ?? 'default', undefined, getActiveArmorTint(rig))
  }
  const controller = new GlbCharacterController(glbRoot, asset.animations)

  // Attach glowing Xianxia signature weapon socket cleanly inside Wang Lin's real rightHand bone!
  const invScale = glbRoot.scale.y > 1e-4 ? 1 / glbRoot.scale.y : 1
  rig.glbWeaponSlot = null
  rig.glbDefaultWeapon = null
  rig.glbCustomWeapon = null
  rig.glbAmuletSlot = null
  rig.glbCustomAmulet = null

  if (controller.handBone) {
    const socketWeapon = new Group()
    socketWeapon.name = 'glb-hand-weapon-socket'
    const defaultWeapon = new Group()
    defaultWeapon.name = 'glb-default-weapon'
    const palette = WANG_LIN_PALETTES[classId]
    if (classId === 'barbarian') {
      buildImmortalSword(defaultWeapon, palette, rig.weaponGlowMaterial)
      socketWeapon.position.set(-0.02, -0.075, 0.03)
      socketWeapon.rotation.set(Math.PI * 0.58, -0.18, 0.42)
    } else if (classId === 'wizard') {
      buildRestrictionBanner(defaultWeapon, palette, rig.weaponGlowMaterial)
      socketWeapon.position.set(-0.04, -0.075, 0.02)
      socketWeapon.rotation.set(Math.PI * 0.22, 0.35, 0.24)
    } else {
      socketWeapon.position.set(-0.02, -0.075, 0.03)
      socketWeapon.rotation.set(Math.PI * 0.58, -0.18, 0.42)
    }
    socketWeapon.add(defaultWeapon)
    socketWeapon.scale.setScalar(invScale * 0.96)
    controller.handBone.add(socketWeapon)
    rig.glbWeaponSlot = socketWeapon
    rig.glbDefaultWeapon = defaultWeapon
  }

  // Attach floating Xianxia Flying Spirit Swords + orbiting Amulet Heirloom slot on chestBone!
  if (controller.chestBone) {
    if (classId === 'barbarian' || classId === 'demonHunter') {
      const floatingSwords = createOrbitingFlyingSwords(WANG_LIN_PALETTES[classId], rig.weaponGlowMaterial)
      floatingSwords.position.set(0, 0.14 * invScale, -0.22 * invScale)
      floatingSwords.scale.setScalar(invScale)
      controller.chestBone.add(floatingSwords)
    }
    const amuletSlot = new Group()
    amuletSlot.name = 'glb-amulet-heirloom-slot'
    amuletSlot.position.set(0.56 * invScale, 0.32 * invScale, 0.12 * invScale)
    amuletSlot.scale.setScalar(invScale)
    controller.chestBone.add(amuletSlot)
    rig.glbAmuletSlot = amuletSlot
  }

  root.add(glbRoot)
  body.visible = false
  rig.glbController = controller
  rig.glbSourceLabel = sourceLabel
  mountGlbEquippedGear(proxy)
  onReady?.(controller, sourceLabel)
  return controller
}

export function poseHeroForDisplay({ classId, rig, weapon }: PlayerProxy): void {
  rig.leftArm.rotation.set(-0.2, 0.08, -0.14)
  rig.rightArm.rotation.set(-0.18, -0.1, 0.28)
  // Iconic Wang Lin heroic diagonal sword stance (剑尖斜垂外展，不挡界面标题)
  weapon.rotation.set(1.18, 0.12, -0.42)
  if (classId === 'wizard') {
    rig.leftArm.rotation.set(-0.56, 0.24, -0.1)
    rig.rightArm.rotation.set(-0.28, 0, 0.18)
    weapon.rotation.set(0.26, 0, -0.16)
  } else if (rig.offBow) {
    rig.leftArm.rotation.x = -0.62
    rig.rightArm.rotation.x = -0.74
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
  weapon.position.set(0, -0.45, 0.08)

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

  // Drive loaded high-poly .glb AnimationMixer / 52-Bone Humanoid Rig if active!
  const activeCast = combat.activeCast
  const isSkillCasting = anySkillTimer > 0 || (activeCast !== null && activeCast !== undefined && activeCast.remaining > 0)
  const activeSkillId = activeCast && activeCast.remaining > 0 ? activeCast.skillId : null
  const activeSkillProgress = activeCast && activeCast.duration > 1e-4
    ? Math.max(0, Math.min(1, 1 - activeCast.remaining / activeCast.duration))
    : anySkillTimer > 0
      ? Math.max(0, Math.min(1, 1 - anySkillTimer / 0.42))
      : 0

  if (rig.glbController) {
    const dt = rig.glbLastElapsed !== undefined
      ? Math.max(0, Math.min(0.1, elapsedTime - rig.glbLastElapsed))
      : 1 / 60
    rig.glbLastElapsed = elapsedTime
    const desiredState: GlbAnimState = isDead
      ? 'death'
      : dodge.active
        ? 'dodge'
        : combat.guard?.active
          ? 'guard'
          : isSkillCasting
            ? 'skill'
            : attack.phase === 'windup' || attack.phase === 'active' || attack.phase === 'recovery'
              ? 'attack'
              : moveFactor > 0.08
                ? 'run'
                : 'idle'
    const attackProgress = attackPhaseDuration > 1e-4 ? Math.min(1, attack.phaseElapsed / attackPhaseDuration) : 0
    rig.glbController.update(dt, desiredState, moveFactor, {
      elapsedTime,
      speedFactor: moveFactor,
      classId,
      attackStage,
      attackPhase: attack.phase,
      attackProgress,
      anySkillTimer,
      activeSkillId,
      activeSkillProgress,
      deathElapsed: combat.deathElapsed,
      hitFlashRemaining: combat.hitFlashRemaining,
    })
  }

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
    const resBoost = (rig.resonanceRank ?? 0) >= 4 ? 0.9 : (rig.resonanceRank ?? 0) >= 1 ? 0.4 : 0
    rig.heroLight.intensity = ultActive ? 4.8 + Math.sin(elapsedTime * 9) * 1.1 : 2.2 + resBoost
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
  rig.torso.position.y = 0.92 + breathe * 0.6 + Math.abs(stride) * 0.018 * moveFactor

  // Flowing Xianxia Robe-Train (Mantle) & 5-Bone Silver-White Hair Cascade!
  rig.cape.rotation.x = rig.baseCapeX + moveFactor * 0.42 + (dodge.active ? 0.38 : 0)
  rig.cape.animate(elapsedTime, moveFactor, dodge.active)
  rig.flowingHair?.animate(elapsedTime, moveFactor, dodge.active)
  rig.regalia?.animate(elapsedTime)
  if (rig.orbiters) {
    const spinBoost = anySkillTimer > 0 ? 4.5 : 1
    rig.orbiters.rotation.y = classId === 'wizard'
      ? elapsedTime * 1.45 * spinBoost
      : Math.sin(elapsedTime * 1.6) * 0.18 * spinBoost
    rig.orbiters.position.y = 0.44 + Math.sin(elapsedTime * 2.8) * 0.055
  }
  if (rig.weaponHalo) {
    rig.weaponHalo.rotation.y = elapsedTime * (anySkillTimer > 0 ? 7.5 : 2.2)
    rig.weaponHalo.rotation.x = Math.sin(elapsedTime * 1.8) * 0.35
  }
  if (rig.glbCustomAmulet) {
    rig.glbCustomAmulet.rotation.y = elapsedTime * 1.9
    rig.glbCustomAmulet.position.y = Math.sin(elapsedTime * 3.0) * 0.08
  }
  if (rig.companionWisp) {
    const ultReady = (combat.ultimate?.charge ?? 0) >= 100
    const bobX = 0.72 + Math.sin(elapsedTime * 2.1) * 0.14
    const bobY = 1.66 + Math.sin(elapsedTime * 3.1) * 0.15
    const bobZ = 0.12 + Math.cos(elapsedTime * 1.9) * 0.16
    rig.companionWisp.position.set(bobX, bobY, bobZ)
    rig.companionWisp.rotation.y = elapsedTime * 2.4
    const pulse = (ultReady ? 1.28 : 1.0) + Math.sin(elapsedTime * (ultReady ? 8.5 : 4.2)) * 0.12
    rig.companionWisp.scale.setScalar(pulse)
    if (rig.companionCoreMat) {
      rig.companionCoreMat.color.setHex(ultReady ? 0xffe478 : 0x8cc8ff)
    }
  }

  // Class-specific combat poses
  const direction = attackStage === 2 ? -1 : 1
  const strength = attackStage === 3 ? 1.25 : 0.92
  const phaseProg = attackPhaseDuration > 1e-4 ? Math.min(1, attack.phaseElapsed / attackPhaseDuration) : 0

  if (classId === 'barbarian') {
    // Wang Lin Sword-Cultivator Jian stance & sweeping Immortal Sword arcs
    rig.rightArm.rotation.z = 0.16
    rig.leftArm.rotation.z = -0.14
    weapon.position.set(0.01, -0.45, 0.08)
    if (combat.guard?.active) {
      // Crisp horizontal Xianxia sword-parry stance (横剑格挡)
      rig.torso.rotation.y = 0.28
      rig.torso.rotation.x = 0.06
      rig.leftArm.rotation.set(-1.12, 0.56, 0.18)
      rig.rightArm.rotation.set(-0.92, -0.42, -0.28)
      weapon.rotation.set(0.35, 0.25, -1.05)
    } else if (isSkillCasting) {
      const pulse = Math.sin(activeSkillProgress * Math.PI)
      if (activeSkillId === 'sunderCleave') {
        body.rotation.y = activeSkillProgress * Math.PI * 2
        rig.rightArm.rotation.set(-1.35 * pulse, 0.4, -0.85 * pulse)
        weapon.rotation.set(1.2 * pulse, 0, -0.6 * pulse)
      } else if (activeSkillId === 'ruinSlam') {
        const leap = activeSkillProgress < 0.38
          ? (activeSkillProgress / 0.38) * 0.44
          : Math.max(0, (1 - (activeSkillProgress - 0.38) / 0.2) * 0.44)
        body.position.y += leap
        const slam = activeSkillProgress < 0.38 ? -2.2 * (activeSkillProgress / 0.38) : -2.2 + Math.min(1, (activeSkillProgress - 0.38) / 0.2) * 2.8
        rig.rightArm.rotation.x = slam
        rig.leftArm.rotation.x = slam * 0.85
        weapon.rotation.x = 0.9
      } else if (activeSkillId === 'ironRoar') {
        rig.torso.rotation.x = -0.32 * pulse
        rig.rightArm.rotation.set(-1.3 * pulse, 0, -0.85 * pulse)
        rig.leftArm.rotation.set(-1.3 * pulse, 0, 0.85 * pulse)
      } else if (activeSkillId === 'bloodWard' || activeSkillId === 'ultimate') {
        body.position.y += (activeSkillId === 'ultimate' ? 0.46 : 0.22) * pulse
        rig.rightArm.rotation.set(-1.6 * pulse, 0, activeSkillId === 'ultimate' ? -0.95 * pulse : 0.35 * pulse)
        rig.leftArm.rotation.set(-1.6 * pulse, 0, activeSkillId === 'ultimate' ? 0.95 * pulse : -0.35 * pulse)
      } else {
        rig.torso.rotation.y = pulse * 0.72
        rig.rightArm.rotation.x = -1.55 * pulse - 0.28
        rig.leftArm.rotation.x = -0.95 * pulse
        weapon.rotation.x = 1.15 * pulse + 0.35
      }
    } else if (attack.phase === 'windup') {
      rig.torso.rotation.y = -direction * 0.45 * phaseProg
      rig.rightArm.rotation.x = -1.18 * phaseProg
      rig.rightArm.rotation.z = -0.35 * direction * phaseProg
      weapon.rotation.x = 0.65
      weapon.rotation.z = -direction * 0.58 * strength * phaseProg
    } else if (attack.phase === 'active') {
      const swing = phaseProg * 2 - 1
      rig.torso.rotation.y = direction * 0.62 * swing
      rig.rightArm.rotation.x = -1.02 + phaseProg * 1.72
      rig.rightArm.rotation.z = direction * 0.48 * swing
      weapon.rotation.x = 0.72 + phaseProg * 0.72
      weapon.rotation.z = direction * 0.82 * strength * swing
    } else if (attack.phase === 'recovery') {
      const settle = 1 - phaseProg
      rig.torso.rotation.y = direction * 0.35 * settle
      rig.rightArm.rotation.x = 0.55 * settle
      weapon.rotation.x = 0.78 * settle + 0.52 * phaseProg
    } else {
      // Iconic Wang Lin calm immortal sword-hold pose (单手持剑斜垂)
      rig.rightArm.rotation.x += -0.22
      rig.leftArm.rotation.x += -0.14
      weapon.rotation.x = 0.68
      weapon.rotation.z = -0.22
    }
  } else if (classId === 'wizard') {
    weapon.position.set(0.01, -0.45, 0.08)
    if (combat.guard?.active) {
      rig.torso.rotation.x = -0.06
      rig.rightArm.rotation.set(-1.12, -0.38, -0.18)
      rig.leftArm.rotation.set(-1.05, 0.42, 0.2)
      weapon.rotation.z = 0.42
    } else if (isSkillCasting) {
      const lift = Math.sin(activeSkillProgress * Math.PI)
      if (activeSkillId === 'frostRing') {
        rig.rightArm.rotation.set(-1.2 * lift, 0, -1.1 * lift)
        rig.leftArm.rotation.set(-1.2 * lift, 0, 1.1 * lift)
      } else if (activeSkillId === 'starlightLance') {
        rig.torso.rotation.x = 0.22 * lift
        rig.rightArm.rotation.x = -1.65 * lift - 0.2
        rig.leftArm.rotation.x = -1.45 * lift
      } else if (activeSkillId === 'aetherWard' || activeSkillId === 'ultimate') {
        body.position.y += (activeSkillId === 'ultimate' ? 0.46 : 0.24) * lift
        rig.rightArm.rotation.set(-1.9 * lift, 0, -0.9 * lift)
        rig.leftArm.rotation.set(-1.9 * lift, 0, 0.9 * lift)
      } else {
        rig.rightArm.rotation.x = -1.45 * lift - 0.35
        rig.leftArm.rotation.x = -1.15 * lift - 0.2
        rig.torso.rotation.x = -0.1 * lift
        weapon.rotation.x = 0.35 * lift
      }
    } else if (attack.phase === 'windup') {
      rig.rightArm.rotation.x = -0.75 * phaseProg - 0.2
      rig.leftArm.rotation.x = -0.5 * phaseProg
    } else if (attack.phase === 'active') {
      rig.rightArm.rotation.x = -1.15 + phaseProg * 0.55
      rig.leftArm.rotation.x = -0.65
      rig.torso.rotation.y = 0.22
    } else {
      rig.rightArm.rotation.x += -0.3
      rig.leftArm.rotation.x += -0.22
      weapon.rotation.set(0.32, 0, -0.12)
    }
  } else {
    // Shadow-Slayer Wang Lin dual spirit-launchers & hovering crimson blades
    weapon.position.set(0, -0.44, 0.09)
    if (combat.guard?.active) {
      rig.torso.rotation.x = 0.1
      rig.rightArm.rotation.set(-1.15, -0.48, -0.25)
      rig.leftArm.rotation.set(-1.15, 0.48, 0.25)
    } else if (isSkillCasting) {
      const pulse = Math.sin(activeSkillProgress * Math.PI)
      if (activeSkillId === 'caltropSnare') {
        body.position.y -= 0.28 * pulse
        rig.torso.rotation.x = 0.38 * pulse
        rig.rightArm.rotation.set(-0.4, 0, -0.6 * pulse)
        rig.leftArm.rotation.set(-0.4, 0, 0.6 * pulse)
      } else if (activeSkillId === 'shadowSurge') {
        body.rotation.y = activeSkillProgress * Math.PI * 2
        body.position.y += 0.2 * pulse
        rig.rightArm.rotation.set(0.5 * pulse, 0, -0.75 * pulse)
        rig.leftArm.rotation.set(0.5 * pulse, 0, 0.75 * pulse)
      } else if (activeSkillId === 'duskSnipe') {
        rig.torso.rotation.y = 0.42 * pulse
        rig.rightArm.rotation.x = -1.62 - 0.3 * pulse
        rig.leftArm.rotation.x = -1.48 - 0.2 * pulse
      } else if (activeSkillId === 'ultimate') {
        body.position.y += 0.46 * pulse
        rig.rightArm.rotation.set(-1.9 * pulse, 0, -1.0 * pulse)
        rig.leftArm.rotation.set(-1.9 * pulse, 0, 1.0 * pulse)
      } else {
        rig.rightArm.rotation.x = -1.35 - pulse * 0.25
        rig.leftArm.rotation.x = -1.35 - pulse * 0.25
        rig.rightArm.rotation.y = -0.42 * pulse
        rig.leftArm.rotation.y = 0.42 * pulse
      }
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
    weapon.rotation.x = -rig.rightArm.rotation.x + 0.06
    if (rig.offBow) rig.offBow.rotation.x = -rig.leftArm.rotation.x + 0.06
  }
}

/**
 * Default Class (`barbarian`): Wang Lin — White-Haired Black-Robe Ancient God Sword Cultivator (《仙逆》古神剑尊形态)
 */
function createBarbarianProxy(): PlayerProxy {
  const palette = WANG_LIN_PALETTES.barbarian
  const root = new Group()
  root.name = 'player-proxy-barbarian'

  const body = new Group()
  body.name = 'player-body'
  root.add(body)

  const weaponGlowMaterial = new MeshStandardMaterial({
    color: palette.energyCore,
    emissive: palette.energyEmissive,
    emissiveIntensity: 1.25,
    roughness: 0.16,
    metalness: 0.25,
  })
  const marker = createMarkerMaterial(0xb4d6ff, 0x3a6cc8)

  // Tall slender Xianxia legs with embroidered martial boots (hip y=0.94)
  const leftLeg = new XianxiaLeg(-0.115, palette)
  const rightLeg = new XianxiaLeg(0.115, palette)
  body.add(leftLeg, rightLeg)

  // Slender V-tapered Xianxia torso & layered black silver-embroidered hanfu robes (waist y=0.92)
  const torso = new Group()
  torso.position.set(0, 0.92, 0)
  body.add(torso)
  buildXianxiaTorso(torso, 'barbarian', palette)

  // Flowing ebony-ink & silver-cloud brocade robe-train mantle (5-bone skinned)
  const cape = new Mantle('barbarian')
  cape.position.set(0, 0.56, -0.15)
  torso.add(cape)

  // Wang Lin's Donghua Head: porcelain jawline, Ancient God 3-Star Seal, silver crown & 5-bone flowing white hair!
  const head = new Group()
  head.position.set(0, 0.61, 0.0)
  torso.add(head)
  const { flowingHair } = buildXianxiaHead(head, 'barbarian', palette)

  // Twin Orbiting Frost-Silver Flying Spirit Swords (护体飞剑)
  const orbiters = createOrbitingFlyingSwords(palette, weaponGlowMaterial)
  torso.add(orbiters)

  // Slender Xianxia arms (shoulders at ±0.265, y=0.50)
  const leftArm = new Group()
  leftArm.position.set(-0.265, 0.5, 0)
  torso.add(leftArm)

  const rightArm = new Group()
  rightArm.position.set(0.265, 0.5, 0)
  torso.add(rightArm)

  // Signature Weapon: 斩神古剑 (Slender 1.62m Immortal Obsidian-Frost Jian)
  const weapon = new Group()
  weapon.name = 'barbarian-weapon'
  weapon.position.set(0.01, -0.45, 0.08)
  rightArm.add(weapon)
  buildImmortalSword(weapon, palette, weaponGlowMaterial)

  const { ultimateAura, heroLight } = addHeroPresentationExtras(root, marker, 0xcce2ff)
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
      flowingHair,
      orbiters,
      ultimateAura,
      heroLight,
      weaponGlowMaterial,
      defaultWeaponColor: palette.energyCore,
      defaultWeaponEmissive: palette.energyEmissive,
      baseCapeX: 0.14,
      baseRightArmPos: [0.265, 0.5, 0],
      baseLeftArmPos: [-0.265, 0.5, 0],
    },
  }
}

/**
 * Mage Class (`wizard`): Wang Lin — White-Robed Nascent Soul / Restriction-Banner Immortal (《仙逆》白衣仙尊·禁幡形态)
 */
function createWizardProxy(): PlayerProxy {
  const palette = WANG_LIN_PALETTES.wizard
  const root = new Group()
  root.name = 'player-proxy-wizard'

  const body = new Group()
  body.name = 'player-body'
  root.add(body)

  const weaponGlowMaterial = new MeshStandardMaterial({
    color: palette.energyCore,
    emissive: palette.energyEmissive,
    emissiveIntensity: 1.3,
    roughness: 0.16,
    metalness: 0.22,
  })
  const marker = createMarkerMaterial(0x88ccff, 0x3468d6)

  const leftLeg = new XianxiaLeg(-0.105, palette)
  const rightLeg = new XianxiaLeg(0.105, palette)
  body.add(leftLeg, rightLeg)

  const torso = new Group()
  torso.position.set(0, 0.92, 0)
  body.add(torso)
  buildXianxiaTorso(torso, 'wizard', palette)

  // Floating celestial restriction rune halo behind collar
  addMesh(torso, new TorusGeometry(0.36, 0.016, 8, 28), weaponGlowMaterial, [0, 0.64, -0.18])

  const cape = new Mantle('wizard')
  cape.position.set(0, 0.56, -0.15)
  torso.add(cape)

  // Triple orbiting Xianxia Restriction Spirit Orbs (禁制法球)
  const orbiters = new Group()
  orbiters.position.set(0, 0.44, 0)
  addMesh(orbiters, new OctahedronGeometry(0.075, 0), weaponGlowMaterial, [0.56, 0.14, 0])
  addMesh(orbiters, new OctahedronGeometry(0.068, 0), weaponGlowMaterial, [-0.48, -0.04, 0.28])
  addMesh(orbiters, new OctahedronGeometry(0.062, 0), weaponGlowMaterial, [-0.08, 0.2, -0.52])
  torso.add(orbiters)

  const head = new Group()
  head.position.set(0, 0.61, 0)
  torso.add(head)
  const { flowingHair } = buildXianxiaHead(head, 'wizard', palette)

  const leftArm = new Group()
  leftArm.position.set(-0.26, 0.5, 0)
  torso.add(leftArm)
  addMesh(leftArm, new OctahedronGeometry(0.055, 0), weaponGlowMaterial, [0, -0.49, 0.14])

  const rightArm = new Group()
  rightArm.position.set(0.26, 0.5, 0)
  torso.add(rightArm)

  // Signature Weapon: 古魔禁幡 / 魂幡 (Soul-Restriction Immortal Banner Staff)
  const weapon = new Group()
  weapon.name = 'wizard-staff'
  weapon.position.set(0.01, -0.45, 0.08)
  rightArm.add(weapon)
  const weaponHalo = buildRestrictionBanner(weapon, palette, weaponGlowMaterial)

  const { ultimateAura, heroLight } = addHeroPresentationExtras(root, marker, 0xa8d8ff)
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
      flowingHair,
      orbiters,
      weaponHalo,
      ultimateAura,
      heroLight,
      weaponGlowMaterial,
      defaultWeaponColor: palette.energyCore,
      defaultWeaponEmissive: palette.energyEmissive,
      baseCapeX: 0.14,
      baseRightArmPos: [0.26, 0.5, 0],
      baseLeftArmPos: [-0.26, 0.5, 0],
    },
  }
}

/**
 * Ranged Class (`demonHunter`): Wang Lin — Shadow-Slayer Blood Avatar (《仙逆》杀戮本尊·血煞飞刃形态)
 */
function createDemonHunterProxy(): PlayerProxy {
  const palette = WANG_LIN_PALETTES.demonHunter
  const root = new Group()
  root.name = 'player-proxy-demonHunter'

  const body = new Group()
  body.name = 'player-body'
  root.add(body)

  const darkMetal = new MeshStandardMaterial({ color: 0x1a1722, roughness: 0.44, metalness: 0.65 })
  const silver = new MeshStandardMaterial({ color: 0xdce4f0, roughness: 0.24, metalness: 0.88 })
  const weaponGlowMaterial = new MeshStandardMaterial({
    color: palette.energyCore,
    emissive: palette.energyEmissive,
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.22,
  })
  const marker = createMarkerMaterial(0xf06878, 0xa01e32)

  const leftLeg = new XianxiaLeg(-0.11, palette)
  const rightLeg = new XianxiaLeg(0.11, palette)
  body.add(leftLeg, rightLeg)

  const torso = new Group()
  torso.position.set(0, 0.92, 0)
  body.add(torso)
  buildXianxiaTorso(torso, 'demonHunter', palette)

  const cape = new Mantle('demonHunter')
  cape.position.set(0, 0.56, -0.15)
  torso.add(cape)

  // Hovering twin crimson spectral flying blades behind shoulders (matching Slayer Wang Lin portrait!)
  const orbiters = createOrbitingFlyingSwords(palette, weaponGlowMaterial)
  torso.add(orbiters)

  const head = new Group()
  head.position.set(0, 0.61, 0)
  torso.add(head)
  const { flowingHair } = buildXianxiaHead(head, 'demonHunter', palette)

  const leftArm = new Group()
  leftArm.position.set(-0.26, 0.5, 0)
  torso.add(leftArm)
  const offBow = new Group()
  offBow.position.set(0, -0.44, 0.09)
  addMesh(offBow, new BoxGeometry(0.06, 0.06, 0.36), darkMetal, [0, 0, 0.14])
  addMesh(offBow, new BoxGeometry(0.4, 0.036, 0.055), silver, [0, 0.02, 0.26])
  const offBolt = addMesh(offBow, new ConeGeometry(0.032, 0.18, 5), weaponGlowMaterial, [0, 0.03, 0.36])
  offBolt.rotation.x = Math.PI / 2
  leftArm.add(offBow)

  const rightArm = new Group()
  rightArm.position.set(0.26, 0.5, 0)
  torso.add(rightArm)

  const weapon = new Group()
  weapon.name = 'demonHunter-crossbow'
  weapon.position.set(0, -0.44, 0.09)
  rightArm.add(weapon)

  addMesh(weapon, new BoxGeometry(0.075, 0.075, 0.48), darkMetal, [0, 0, 0.16])
  addMesh(weapon, new BoxGeometry(0.09, 0.045, 0.22), silver, [0, 0.045, 0.24])
  const leftProd = addMesh(weapon, new BoxGeometry(0.3, 0.045, 0.06), silver, [-0.16, 0.02, 0.34])
  leftProd.rotation.y = 0.24
  const rightProd = addMesh(weapon, new BoxGeometry(0.3, 0.045, 0.06), silver, [0.16, 0.02, 0.34])
  rightProd.rotation.y = -0.24
  addMesh(weapon, new BoxGeometry(0.56, 0.015, 0.015), weaponGlowMaterial, [0, 0.02, 0.28])
  const boltTip = addMesh(weapon, new ConeGeometry(0.042, 0.22, 5), weaponGlowMaterial, [0, 0.04, 0.48])
  boltTip.rotation.x = Math.PI / 2

  const { ultimateAura, heroLight } = addHeroPresentationExtras(root, marker, 0xff94a2)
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
      flowingHair,
      orbiters,
      ultimateAura,
      heroLight,
      weaponGlowMaterial,
      offBow,
      defaultWeaponColor: palette.energyCore,
      defaultWeaponEmissive: palette.energyEmissive,
      baseCapeX: 0.18,
      baseRightArmPos: [0.26, 0.5, 0],
      baseLeftArmPos: [-0.26, 0.5, 0],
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

  // Dedicated restrained rim light following the hero (sculpts face/robe highlights without blowing out silver hair)
  const heroLight = new PointLight(rimLightColor, 2.2, 6.2, 1.8)
  heroLight.position.set(0.55, 2.05, 1.25)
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
 * Ethereal Xianxia Spirit Orb companion (仙灵剑魄) hovering gracefully beside the hero.
 */
function attachCompanionWisp(proxy: PlayerProxy): void {
  const wisp = new Group()
  wisp.name = 'hero-companion-wisp'
  wisp.position.set(0.72, 1.66, 0.12)

  const coreMat = new MeshBasicMaterial({
    color: 0x8cc8ff,
    transparent: true,
    opacity: 0.88,
    blending: AdditiveBlending,
    depthWrite: false,
  })
  const innerCore = new Mesh(new OctahedronGeometry(0.068, 1), new MeshBasicMaterial({
    color: 0xeef8ff,
    transparent: true,
    opacity: 0.95,
    blending: AdditiveBlending,
    depthWrite: false,
  }))
  const spiritRing = new Mesh(new TorusGeometry(0.115, 0.012, 6, 20), coreMat)
  spiritRing.rotation.x = Math.PI * 0.38
  const auraHalo = new Mesh(new SphereGeometry(0.16, 10, 8), new MeshBasicMaterial({
    color: 0x5aa4ff,
    transparent: true,
    opacity: 0.22,
    blending: AdditiveBlending,
    depthWrite: false,
  }))
  wisp.add(innerCore, spiritRing, auraHalo)
  proxy.root.add(wisp)
  proxy.rig.companionWisp = wisp
  proxy.rig.companionCoreMat = coreMat
}
