import { applyHealthDamage } from './healthSystem'
import type { GameEntityState } from '../simulation/types'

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
