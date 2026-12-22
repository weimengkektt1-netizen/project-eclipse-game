import { applyHealthDamage } from './healthSystem'
import { gainResource } from './resourceSystem'
import { addUltimateCharge } from './ultimateSystem'
import { CRIT_DAMAGE_MULTIPLIER } from '../progression/stats'
import type { CombatEvent } from './types'
import type { GameEntityState, HostileEntityState, PlayerEntityState } from '../simulation/types'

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

export function getSentinelHitZone(
  attacker: Readonly<GameEntityState>,
  target: Readonly<HostileEntityState>,
): 'frontalShield' | 'backstab' | 'normal' {
  if (target.kind !== 'enemy' || target.enemyType !== 'ashenSentinel') return 'normal'
  if (target.combat.poise && target.combat.poise.staggeredRemaining > 0) return 'normal'
  const dx = attacker.components.transform.position.x - target.components.transform.position.x
  const dz = attacker.components.transform.position.z - target.components.transform.position.z
  const dist = Math.hypot(dx, dz)
  if (dist < 1e-4) return 'normal'
  const faceX = Math.sin(target.components.transform.rotationY)
  const faceZ = Math.cos(target.components.transform.rotationY)
  const dot = (dx * faceX + dz * faceZ) / dist
  if (dot > 0.35) return 'frontalShield'
  if (dot <= 0.15) return 'backstab'
  return 'normal'
}

export function applyPoiseDamage(target: HostileEntityState, amount: number): boolean {
  if (target.components.health.isDead || amount <= 0) return false
  const poise = target.combat.poise
  if (!poise || poise.staggeredRemaining > 0) return false
  poise.current = Math.min(poise.maximum, poise.current + amount)
  if (poise.current >= poise.maximum) {
    poise.current = 0
    poise.staggeredRemaining = 2.4
    // Cancel active attack windup cleanly on poise break
    if (target.kind === 'enemy') {
      target.combat.attackPhase = 'none'
      target.combat.state = 'chase'
      target.combat.strikeResolved = false
      target.combat.timer = 0
    } else {
      target.combat.attackType = null
      target.combat.attackPhase = 'none'
      target.combat.state = target.combat.enraged ? 'enraged' : 'chase'
      target.combat.strikeResolved = false
      target.combat.timer = 0
    }
    return true
  }
  return false
}

/**
 * Unified enemy/boss strike resolution supporting Perfect Dodge, Perfect Parry
 * (0 damage, resource + ultimate burst, attacker stagger, Counter-Execute window),
 * and standard directional Guard mitigation.
 */
export function resolveHostileStrike(
  attacker: HostileEntityState,
  player: PlayerEntityState,
  rawDamage: number,
  blockable: boolean,
  emit: (event: CombatEvent) => void,
  allowDeadAttacker = false,
): number {
  if ((!allowDeadAttacker && attacker.components.health.isDead) || player.components.health.isDead) return 0

  // 1. Perfect Dodge during i-frames
  if (player.combat.dodge.invulnerabilityRemaining > 0) {
    gainResource(player, 20)
    addUltimateCharge(player, 15)
    emit({
      type: 'perfectDodge',
      attackerId: attacker.id,
      playerId: player.id,
      audioCue: 'dodge',
    })
    return 0
  }

  // 2. Guard / Perfect Parry on blockable attacks
  const guard = player.combat.guard
  if (blockable && guard?.active) {
    if (guard.parryWindowRemaining > 0) {
      guard.parryWindowRemaining = 0
      guard.counterWindowRemaining = 1.25
      gainResource(player, 25)
      addUltimateCharge(player, 25)
      const poiseHit = attacker.kind === 'boss' ? Math.round(attacker.combat.poise.maximum * 0.42) : attacker.combat.poise.maximum
      const broke = applyPoiseDamage(attacker, poiseHit)
      emit({
        type: 'perfectParry',
        attackerId: attacker.id,
        playerId: player.id,
        audioCue: 'parry-clang',
      })
      if (broke) {
        emit({ type: 'poiseBroken', targetId: attacker.id, audioCue: 'poise-break' })
      }
      return 0
    }
    // Standard guard reduces damage by 70%
    const mitigated = Math.max(1, Math.round(rawDamage * 0.3))
    const applied = applyDamage(attacker, player, mitigated, allowDeadAttacker)
    if (applied > 0) {
      emit({
        type: 'guardBlocked',
        attackerId: attacker.id,
        playerId: player.id,
        reducedDamage: applied,
        audioCue: 'attack-hit',
      })
      if (player.components.health.isDead) {
        emit({
          type: 'entityDefeated',
          attackerId: attacker.id,
          targetId: player.id,
          audioCue: 'player-death',
        })
      }
    }
    return applied
  }

  // 3. Unmitigated hit
  const applied = applyDamage(attacker, player, rawDamage, allowDeadAttacker)
  if (applied > 0) {
    emit({
      type: 'playerDamaged',
      attackerId: attacker.id,
      targetId: player.id,
      amount: applied,
      audioCue: 'player-hit',
    })
    if (player.components.health.isDead) {
      emit({
        type: 'entityDefeated',
        attackerId: attacker.id,
        targetId: player.id,
        audioCue: 'player-death',
      })
    }
  }
  return applied
}

export function applyDamage(
  source: GameEntityState,
  target: GameEntityState,
  amount: number,
  allowDeadSource = false,
): number {
  if ((!allowDeadSource && source.components.health.isDead) || target.components.health.isDead) return 0
  if (
    target.kind === 'player'
    && target.combat.dodge.invulnerabilityRemaining > 0
  ) {
    return 0
  }

  // Staggered hostiles take +45% vulnerability bonus damage
  let remainingDamage = amount
  if ((target.kind === 'enemy' || target.kind === 'boss') && target.combat.poise?.staggeredRemaining > 0 && remainingDamage > 0) {
    remainingDamage = Math.round(remainingDamage * 1.45)
  }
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

  // Elite Arcane Shield affix absorbs damage before HP and staggers on shatter
  let shieldAbsorbed = 0
  if (
    target.kind === 'enemy'
    && target.combat.eliteShield
    && target.combat.eliteShield > 0
    && remainingDamage > 0
  ) {
    shieldAbsorbed = Math.min(target.combat.eliteShield, remainingDamage)
    target.combat.eliteShield -= shieldAbsorbed
    remainingDamage -= shieldAbsorbed
    if (target.combat.eliteShield <= 0) {
      target.combat.eliteShield = 0
      if (target.combat.poise) {
        target.combat.poise.current = 0
        target.combat.poise.staggeredRemaining = Math.max(target.combat.poise.staggeredRemaining, 1.8)
      }
      target.combat.attackPhase = 'none'
      target.combat.state = 'chase'
      target.combat.strikeResolved = false
      target.combat.timer = 0
    }
  }

  const applied = applyHealthDamage(target.components.health, remainingDamage)
  if (applied > 0 || shieldAbsorbed > 0) target.combat.hitFlashRemaining = 0.16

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

  return applied + shieldAbsorbed
}
