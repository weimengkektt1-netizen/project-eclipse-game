import { SKILL_SLOTS, getClassDefinition } from '../simulation/classes'
import type { ClassSkillId } from '../simulation/classes'
import { allocateEffectId } from '../simulation/gameState'
import type { ArenaWorld } from '../world'
import type { GameState, PlayerEntityState, SkillActionSlot } from '../simulation/types'
import { gainResource, spendResource } from './resourceSystem'
import { findRangedAim } from './targeting'
import type { CombatEvent } from './types'

export const SKILL_CAST_DURATIONS: Readonly<Record<ClassSkillId, number>> = {
  sunderCleave: 0.44,
  ironRoar: 0.48,
  ruinSlam: 0.56,
  bloodWard: 0.46,
  eclipseNova: 0.50,
  frostRing: 0.46,
  starlightLance: 0.42,
  aetherWard: 0.48,
  piercingVolley: 0.38,
  caltropSnare: 0.42,
  duskSnipe: 0.48,
  shadowSurge: 0.38,
}

const VOLLEY_SPREAD_RADIANS = (14 * Math.PI) / 180
const VOLLEY_SPEED = 18.5
const LANCE_SPEED = 20.5
const SNIPE_SPEED = 23.0
const NOVA_TELEGRAPH_SECONDS = 0.45
const NOVA_VISUAL_SECONDS = 0.48
const SLAM_TELEGRAPH_SECONDS = 0.22
const DEFAULT_AOE_VISUAL_SECONDS = 0.44
const NOVA_DEFAULT_FORWARD = 4.5

export function scaleSkillDamage(player: Readonly<PlayerEntityState>, baseDamage: number): number {
  if (baseDamage <= 0) return 0
  const stats = player.components.stats
  const buffMult = player.combat.buffs.damageBonusRemaining > 0
    ? player.combat.buffs.damageBonusMultiplier
    : 1
  return Math.max(0, Math.round((baseDamage + stats.attackPower) * stats.damageMultiplier * buffMult))
}

export function updatePlayerBuffs(player: PlayerEntityState, deltaSeconds: number): void {
  const delta = Math.max(0, deltaSeconds)
  const buffs = player.combat.buffs
  buffs.damageBonusRemaining = Math.max(0, buffs.damageBonusRemaining - delta)
  if (buffs.damageBonusRemaining === 0) buffs.damageBonusMultiplier = 1
  buffs.speedBonusRemaining = Math.max(0, buffs.speedBonusRemaining - delta)
  if (buffs.speedBonusRemaining === 0) buffs.speedBonusMultiplier = 1
  buffs.shieldRemaining = Math.max(0, buffs.shieldRemaining - delta)
  if (buffs.shieldRemaining === 0) buffs.shieldAmount = 0
}

export function updateSkills(
  state: GameState,
  player: PlayerEntityState,
  pressed: Partial<Record<SkillActionSlot, boolean>>,
  deltaSeconds: number,
  world: ArenaWorld,
  emit: (event: CombatEvent) => void,
): SkillActionSlot | null {
  const delta = Math.max(0, deltaSeconds)
  updatePlayerBuffs(player, delta)

  for (const slot of SKILL_SLOTS) {
    const slotState = player.combat.skills[slot]
    slotState.cooldownRemaining = Math.max(0, slotState.cooldownRemaining - delta)
    slotState.activeTimer = Math.max(0, slotState.activeTimer - delta)
  }
  if (player.combat.activeCast) {
    player.combat.activeCast.remaining = Math.max(0, player.combat.activeCast.remaining - delta)
    if (player.combat.activeCast.remaining <= 0) {
      player.combat.activeCast = null
    }
  }

  if (player.components.health.isDead || player.combat.dodge.active) return null

  const classDef = getClassDefinition(player.classId)
  for (const slot of SKILL_SLOTS) {
    if (!pressed[slot]) continue
    const slotState = player.combat.skills[slot]
    const spec = classDef.skills[slot]
    if (slotState.cooldownRemaining > 0) continue
    if (spec.cost > 0 && !spendResource(player, spec.cost)) continue

    const cdrScale = Math.max(0.5, 1 - (player.components.stats.cooldownReduction ?? 0) / 100)
    const effectiveCooldown = Math.round(spec.cooldown * cdrScale * 100) / 100
    const castDuration = SKILL_CAST_DURATIONS[spec.id] ?? 0.42
    slotState.cooldownDuration = effectiveCooldown
    slotState.cooldownRemaining = effectiveCooldown
    slotState.activeTimer = castDuration
    player.combat.activeCast = {
      skillId: spec.id,
      remaining: castDuration,
      duration: castDuration,
    }

    // Interrupt basic attack cleanly
    const attack = player.combat.basicAttack
    if (attack.phase !== 'ready') {
      attack.phase = 'ready'
      attack.phaseElapsed = 0
      attack.queuedInput = false
      attack.hitResolved = false
    }

    executeSkill(state, player, slot, world, emit)
    return slot
  }

  return null
}

function executeSkill(
  state: GameState,
  player: PlayerEntityState,
  slot: SkillActionSlot,
  world: ArenaWorld,
  emit: (event: CombatEvent) => void,
): void {
  const spec = getClassDefinition(player.classId).skills[slot]
  const pos = player.components.transform.position
  const buffs = player.combat.buffs
  const damage = scaleSkillDamage(player, spec.damage)

  switch (spec.id) {
    case 'sunderCleave':
      state.areaEffects.push({
        id: allocateEffectId(state),
        ownerId: player.id,
        kind: 'sunderCleave',
        x: pos.x,
        z: pos.z,
        radius: spec.radius,
        damage,
        slowDuration: 0,
        delayRemaining: 0,
        totalDelay: 0,
        resolved: false,
        visualRemaining: DEFAULT_AOE_VISUAL_SECONDS,
        totalVisual: DEFAULT_AOE_VISUAL_SECONDS,
      })
      emit({
        type: 'skillUsed',
        casterId: player.id,
        slot,
        skillId: spec.id,
        targetX: pos.x,
        targetZ: pos.z,
        radius: spec.radius,
        audioCue: 'skill-sunder-cleave',
      })
      return

    case 'ironRoar':
      gainResource(player, 35)
      buffs.damageBonusRemaining = Math.max(buffs.damageBonusRemaining, 4.5)
      buffs.damageBonusMultiplier = Math.max(buffs.damageBonusMultiplier, 1.25)
      buffs.speedBonusRemaining = Math.max(buffs.speedBonusRemaining, 4.5)
      buffs.speedBonusMultiplier = Math.max(buffs.speedBonusMultiplier, 1.2)
      state.areaEffects.push({
        id: allocateEffectId(state),
        ownerId: player.id,
        kind: 'ironRoar',
        x: pos.x,
        z: pos.z,
        radius: spec.radius,
        damage: scaleSkillDamage(player, spec.damage),
        slowDuration: 1.8,
        delayRemaining: 0,
        totalDelay: 0,
        resolved: false,
        visualRemaining: DEFAULT_AOE_VISUAL_SECONDS,
        totalVisual: DEFAULT_AOE_VISUAL_SECONDS,
      })
      emit({
        type: 'skillUsed',
        casterId: player.id,
        slot,
        skillId: spec.id,
        targetX: pos.x,
        targetZ: pos.z,
        radius: spec.radius,
        audioCue: 'skill-iron-roar',
      })
      return

    case 'ruinSlam':
      state.areaEffects.push({
        id: allocateEffectId(state),
        ownerId: player.id,
        kind: 'ruinSlam',
        x: pos.x,
        z: pos.z,
        radius: spec.radius,
        damage,
        slowDuration: 2.0,
        delayRemaining: SLAM_TELEGRAPH_SECONDS,
        totalDelay: SLAM_TELEGRAPH_SECONDS,
        resolved: false,
        visualRemaining: DEFAULT_AOE_VISUAL_SECONDS,
        totalVisual: DEFAULT_AOE_VISUAL_SECONDS,
      })
      emit({
        type: 'skillUsed',
        casterId: player.id,
        slot,
        skillId: spec.id,
        targetX: pos.x,
        targetZ: pos.z,
        radius: spec.radius,
        audioCue: 'skill-ruin-slam',
      })
      return

    case 'bloodWard': {
      const health = player.components.health
      const before = health.current
      health.current = Math.min(health.maximum, health.current + Math.round(health.maximum * 0.28))
      const healed = health.current - before
      buffs.shieldAmount = Math.max(buffs.shieldAmount, 35)
      buffs.shieldRemaining = Math.max(buffs.shieldRemaining, 5.0)
      state.areaEffects.push({
        id: allocateEffectId(state),
        ownerId: player.id,
        kind: 'bloodWard',
        x: pos.x,
        z: pos.z,
        radius: spec.radius,
        damage,
        slowDuration: 0,
        delayRemaining: 0,
        totalDelay: 0,
        resolved: false,
        visualRemaining: DEFAULT_AOE_VISUAL_SECONDS,
        totalVisual: DEFAULT_AOE_VISUAL_SECONDS,
      })
      if (healed > 0) {
        emit({ type: 'playerHealed', targetId: player.id, amount: healed, source: 'skill', audioCue: 'skill-blood-ward' })
      }
      emit({
        type: 'skillUsed',
        casterId: player.id,
        slot,
        skillId: spec.id,
        targetX: pos.x,
        targetZ: pos.z,
        radius: spec.radius,
        audioCue: 'skill-blood-ward',
      })
      return
    }

    case 'eclipseNova': {
      const aim = findRangedAim(state, player, spec.range)
      player.components.transform.rotationY = Math.atan2(aim.direction.x, aim.direction.z)
      const rawX = aim.target
        ? aim.target.components.transform.position.x
        : pos.x + aim.direction.x * NOVA_DEFAULT_FORWARD
      const rawZ = aim.target
        ? aim.target.components.transform.position.z
        : pos.z + aim.direction.z * NOVA_DEFAULT_FORWARD
      const targetX = clamp(rawX, world.bounds.minX + 0.6, world.bounds.maxX - 0.6)
      const targetZ = clamp(rawZ, world.bounds.minZ + 0.6, world.bounds.maxZ - 0.6)
      state.areaEffects.push({
        id: allocateEffectId(state),
        ownerId: player.id,
        kind: 'eclipseNova',
        x: targetX,
        z: targetZ,
        radius: spec.radius,
        damage,
        slowDuration: 0,
        delayRemaining: NOVA_TELEGRAPH_SECONDS,
        totalDelay: NOVA_TELEGRAPH_SECONDS,
        resolved: false,
        visualRemaining: NOVA_VISUAL_SECONDS,
        totalVisual: NOVA_VISUAL_SECONDS,
      })
      emit({
        type: 'skillUsed',
        casterId: player.id,
        slot,
        skillId: spec.id,
        targetX,
        targetZ,
        radius: spec.radius,
        audioCue: 'skill-eclipse-nova',
      })
      return
    }

    case 'frostRing':
      state.areaEffects.push({
        id: allocateEffectId(state),
        ownerId: player.id,
        kind: 'frostRing',
        x: pos.x,
        z: pos.z,
        radius: spec.radius,
        damage,
        slowDuration: 3.0,
        delayRemaining: 0,
        totalDelay: 0,
        resolved: false,
        visualRemaining: 0.52,
        totalVisual: 0.52,
      })
      emit({
        type: 'skillUsed',
        casterId: player.id,
        slot,
        skillId: spec.id,
        targetX: pos.x,
        targetZ: pos.z,
        radius: spec.radius,
        audioCue: 'skill-frost-ring',
      })
      return

    case 'starlightLance': {
      const aim = findRangedAim(state, player, spec.range)
      player.components.transform.rotationY = Math.atan2(aim.direction.x, aim.direction.z)
      state.projectiles.push({
        id: allocateEffectId(state),
        ownerId: player.id,
        kind: 'starlightLance',
        x: pos.x + aim.direction.x * 0.55,
        y: 1.08,
        z: pos.z + aim.direction.z * 0.55,
        vx: aim.direction.x * LANCE_SPEED,
        vz: aim.direction.z * LANCE_SPEED,
        radius: spec.radius,
        damage,
        distanceRemaining: spec.range,
        pierce: true,
        hitEntityIds: new Set(),
        resourceGainOnHit: 0,
      })
      emit({
        type: 'skillUsed',
        casterId: player.id,
        slot,
        skillId: spec.id,
        targetX: pos.x + aim.direction.x * spec.range,
        targetZ: pos.z + aim.direction.z * spec.range,
        range: spec.range,
        audioCue: 'skill-starlight-lance',
      })
      return
    }

    case 'aetherWard':
      buffs.shieldAmount = Math.max(buffs.shieldAmount, 45)
      buffs.shieldRemaining = Math.max(buffs.shieldRemaining, 6.0)
      buffs.damageBonusRemaining = Math.max(buffs.damageBonusRemaining, 5.0)
      buffs.damageBonusMultiplier = Math.max(buffs.damageBonusMultiplier, 1.25)
      state.areaEffects.push({
        id: allocateEffectId(state),
        ownerId: player.id,
        kind: 'aetherWard',
        x: pos.x,
        z: pos.z,
        radius: spec.radius,
        damage: scaleSkillDamage(player, spec.damage),
        slowDuration: 1.5,
        delayRemaining: 0,
        totalDelay: 0,
        resolved: false,
        visualRemaining: 0.5,
        totalVisual: 0.5,
      })
      emit({
        type: 'skillUsed',
        casterId: player.id,
        slot,
        skillId: spec.id,
        targetX: pos.x,
        targetZ: pos.z,
        radius: spec.radius,
        audioCue: 'skill-aether-ward',
      })
      return

    case 'piercingVolley': {
      const aim = findRangedAim(state, player, spec.range)
      const baseAngle = Math.atan2(aim.direction.x, aim.direction.z)
      player.components.transform.rotationY = baseAngle
      for (const offset of [-VOLLEY_SPREAD_RADIANS, 0, VOLLEY_SPREAD_RADIANS]) {
        const angle = baseAngle + offset
        const dirX = Math.sin(angle)
        const dirZ = Math.cos(angle)
        state.projectiles.push({
          id: allocateEffectId(state),
          ownerId: player.id,
          kind: 'piercingBolt',
          x: pos.x + dirX * 0.55,
          y: 1.05,
          z: pos.z + dirZ * 0.55,
          vx: dirX * VOLLEY_SPEED,
          vz: dirZ * VOLLEY_SPEED,
          radius: spec.radius,
          damage,
          distanceRemaining: spec.range,
          pierce: true,
          hitEntityIds: new Set(),
          resourceGainOnHit: 0,
        })
      }
      emit({
        type: 'skillUsed',
        casterId: player.id,
        slot,
        skillId: spec.id,
        targetX: pos.x + aim.direction.x * spec.range,
        targetZ: pos.z + aim.direction.z * spec.range,
        range: spec.range,
        audioCue: 'skill-piercing-volley',
      })
      return
    }

    case 'caltropSnare':
      state.areaEffects.push({
        id: allocateEffectId(state),
        ownerId: player.id,
        kind: 'caltropSnare',
        x: pos.x,
        z: pos.z,
        radius: spec.radius,
        damage,
        slowDuration: 3.2,
        delayRemaining: 0,
        totalDelay: 0,
        resolved: false,
        visualRemaining: 0.6,
        totalVisual: 0.6,
      })
      emit({
        type: 'skillUsed',
        casterId: player.id,
        slot,
        skillId: spec.id,
        targetX: pos.x,
        targetZ: pos.z,
        radius: spec.radius,
        audioCue: 'skill-caltrop-snare',
      })
      return

    case 'duskSnipe': {
      const aim = findRangedAim(state, player, spec.range)
      player.components.transform.rotationY = Math.atan2(aim.direction.x, aim.direction.z)
      state.projectiles.push({
        id: allocateEffectId(state),
        ownerId: player.id,
        kind: 'duskSnipe',
        x: pos.x + aim.direction.x * 0.55,
        y: 1.05,
        z: pos.z + aim.direction.z * 0.55,
        vx: aim.direction.x * SNIPE_SPEED,
        vz: aim.direction.z * SNIPE_SPEED,
        radius: spec.radius,
        damage,
        distanceRemaining: spec.range,
        pierce: true,
        hitEntityIds: new Set(),
        resourceGainOnHit: 0,
      })
      emit({
        type: 'skillUsed',
        casterId: player.id,
        slot,
        skillId: spec.id,
        targetX: pos.x + aim.direction.x * spec.range,
        targetZ: pos.z + aim.direction.z * spec.range,
        range: spec.range,
        audioCue: 'skill-dusk-snipe',
      })
      return
    }

    case 'shadowSurge': {
      const health = player.components.health
      const before = health.current
      health.current = Math.min(health.maximum, health.current + Math.round(health.maximum * 0.2))
      const healed = health.current - before
      buffs.speedBonusRemaining = Math.max(buffs.speedBonusRemaining, 5.0)
      buffs.speedBonusMultiplier = Math.max(buffs.speedBonusMultiplier, 1.3)
      buffs.damageBonusRemaining = Math.max(buffs.damageBonusRemaining, 5.0)
      buffs.damageBonusMultiplier = Math.max(buffs.damageBonusMultiplier, 1.25)
      player.combat.dodge.cooldownRemaining = 0
      if (healed > 0) {
        emit({ type: 'playerHealed', targetId: player.id, amount: healed, source: 'skill', audioCue: 'skill-shadow-surge' })
      }
      emit({
        type: 'skillUsed',
        casterId: player.id,
        slot,
        skillId: spec.id,
        targetX: pos.x,
        targetZ: pos.z,
        radius: 2.2,
        audioCue: 'skill-shadow-surge',
      })
      return
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}
