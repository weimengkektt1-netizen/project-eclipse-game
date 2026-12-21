import { applyHealthDamage } from './healthSystem'
import { CRIT_DAMAGE_MULTIPLIER } from '../progression/stats'
import type { GameEntityState, PlayerEntityState } from '../simulation/types'

export interface CritRollResult {
  amount: number
  isCrit: boolean
}

export function resolvePlayerCrit(
  player: Readonly<PlayerEntityState>,
  baseAmount: number,
  randomFn: () => number = Math.random,
): CritRollResult {
  const fangBonus = player.components.stats.seepingFangRank > 0
    ? Math.round(baseAmount * (0.08 * player.components.stats.seepingFangRank))
    : 0
  const adjustedBase = baseAmount + fangBonus
  const critChance = player.components.stats.critChance
  if (adjustedBase <= 0 || critChance <= 0) {
    return { amount: adjustedBase, isCrit: false }
  }
  if (randomFn() * 100 < critChance) {
    return {
      amount: Math.max(adjustedBase + 1, Math.round(adjustedBase * CRIT_DAMAGE_MULTIPLIER)),
      isCrit: true,
    }
  }
  return { amount: adjustedBase, isCrit: false }
}

export function applyLifeOnKill(player: PlayerEntityState): number {
  const heal = player.components.stats.lifeOnKill
  const health = player.components.health
  if (heal <= 0 || health.isDead || health.current >= health.maximum) return 0
  const before = health.current
  health.current = Math.min(health.maximum, health.current + heal)
  return health.current - before
}

export function applyDamage(
  source: GameEntityState,
  target: GameEntityState,
  amount: number,
): number {
  if (source.components.health.isDead || target.components.health.isDead) return 0
  if (
    target.kind === 'player'
    && target.combat.dodge.invulnerabilityRemaining > 0
  ) {
    return 0
  }

  let remainingDamage = amount
  if (
    target.kind === 'player'
    && target.combat.buffs.shieldRemaining > 0
    && target.combat.buffs.shieldAmount > 0
    && remainingDamage > 0
  ) {
    const absorbed = Math.min(target.combat.buffs.shieldAmount, remainingDamage)
    target.combat.buffs.shieldAmount -= absorbed
    remainingDamage -= absorbed
    if (target.combat.buffs.shieldAmount <= 0) {
      target.combat.buffs.shieldAmount = 0
      target.combat.buffs.shieldRemaining = 0
    }
  }

  const applied = applyHealthDamage(target.components.health, remainingDamage)
  if (applied > 0) target.combat.hitFlashRemaining = 0.16

  if (applied > 0 && target.components.health.isDead) {
    if (target.kind === 'enemy' || target.kind === 'boss') {
      target.combat.state = 'dead'
      target.combat.timer = 0
      target.combat.deathElapsed = 0
      if (target.kind === 'enemy') {
        target.combat.attackPhase = 'none'
      } else {
        target.combat.attackType = null
        target.combat.attackPhase = 'none'
      }
    } else {
      target.combat.basicAttack.phase = 'ready'
      target.combat.basicAttack.queuedInput = false
      target.combat.dodge.active = false
      target.combat.dodge.remaining = 0
      target.combat.dodge.invulnerabilityRemaining = 0
      target.combat.deathElapsed = 0
    }
  }

  return applied
}
