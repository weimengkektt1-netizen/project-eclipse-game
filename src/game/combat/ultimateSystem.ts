import { allocateEffectId } from '../simulation/gameState'
import type { GameState, PlayerClassId, PlayerEntityState } from '../simulation/types'
import { scaleSkillDamage } from './skillSystem'
import type { CombatEvent } from './types'

export const ULTIMATE_MAX_CHARGE = 100
export const ULTIMATE_DURATION_SECONDS = 10.0
export const ULTIMATE_DAMAGE_MULTIPLIER = 1.4
export const ULTIMATE_SPEED_MULTIPLIER = 1.25

export interface UltimateDefinition {
  name: string
  zhName: string
  shortLabel: string
  blastDamage: number
  blastRadius: number
}

export const ULTIMATE_DEFINITIONS: Readonly<Record<PlayerClassId, UltimateDefinition>> = {
  barbarian: {
    name: '古神法相',
    zhName: '古神降临',
    shortLabel: '古神',
    blastDamage: 62,
    blastRadius: 4.2,
  },
  wizard: {
    name: '太虚仙域',
    zhName: '太虚禁阵',
    shortLabel: '太虚',
    blastDamage: 68,
    blastRadius: 4.5,
  },
  demonHunter: {
    name: '血月修罗',
    zhName: '修罗降世',
    shortLabel: '修罗',
    blastDamage: 58,
    blastRadius: 4.3,
  },
}

export function addUltimateCharge(player: PlayerEntityState, amount: number): void {
  const ult = player.combat.ultimate
  if (ult.activeRemaining > 0 || amount <= 0) return
  ult.charge = Math.min(ult.maxCharge, ult.charge + amount)
}

export function updateUltimate(
  state: GameState,
  player: PlayerEntityState,
  ultimatePressed: boolean,
  deltaSeconds: number,
  emit: (event: CombatEvent) => void,
): boolean {
  const ult = player.combat.ultimate
  const delta = Math.max(0, deltaSeconds)
  if (ult.activeRemaining > 0) {
    ult.activeRemaining = Math.max(0, ult.activeRemaining - delta)
  }

  if (
    !ultimatePressed
    || player.components.health.isDead
    || ult.charge < ult.maxCharge
    || ult.activeRemaining > 0
  ) {
    return false
  }

  const def = ULTIMATE_DEFINITIONS[player.classId]
  ult.charge = 0
  ult.activeRemaining = ULTIMATE_DURATION_SECONDS
  player.combat.activeCast = {
    skillId: 'ultimate',
    remaining: 0.68,
    duration: 0.68,
  }

  // Apply awakened buffs, absorb shield & instant heal
  const buffs = player.combat.buffs
  const health = player.components.health
  buffs.damageBonusRemaining = Math.max(buffs.damageBonusRemaining, ULTIMATE_DURATION_SECONDS)
  buffs.damageBonusMultiplier = Math.max(buffs.damageBonusMultiplier, ULTIMATE_DAMAGE_MULTIPLIER)
  buffs.speedBonusRemaining = Math.max(buffs.speedBonusRemaining, ULTIMATE_DURATION_SECONDS)
  buffs.speedBonusMultiplier = Math.max(buffs.speedBonusMultiplier, ULTIMATE_SPEED_MULTIPLIER)
  const shield = Math.round(health.maximum * 0.35)
  buffs.shieldAmount = Math.max(buffs.shieldAmount, shield)
  buffs.shieldRemaining = Math.max(buffs.shieldRemaining, ULTIMATE_DURATION_SECONDS)

  const before = health.current
  health.current = Math.min(health.maximum, health.current + Math.round(health.maximum * 0.2))
  const healed = health.current - before
  if (healed > 0) {
    emit({ type: 'playerHealed', targetId: player.id, amount: healed, source: 'skill', audioCue: 'skill-buff' })
  }

  // Unleash instant golden awakening shockwave
  const pos = player.components.transform.position
  state.areaEffects.push({
    id: allocateEffectId(state),
    ownerId: player.id,
    kind: player.classId === 'wizard' ? 'eclipseNova' : 'sunderCleave',
    x: pos.x,
    z: pos.z,
    radius: def.blastRadius,
    damage: scaleSkillDamage(player, def.blastDamage),
    slowDuration: 2.0,
    delayRemaining: 0,
    totalDelay: 0,
    resolved: false,
    visualRemaining: 0.56,
    totalVisual: 0.56,
  })

  emit({
    type: 'ultimateActivated',
    casterId: player.id,
    classId: player.classId,
    audioCue: 'ultimate-awaken',
  })
  return true
}
