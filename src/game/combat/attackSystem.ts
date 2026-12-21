import { applyDamage } from './damageSystem'
import type { CombatEvent } from './types'
import type {
  BasicAttackState,
  GameState,
  HostileEntityState,
  PlayerEntityState,
} from '../simulation/types'

export const COMBO_INPUT_WINDOW_SECONDS = 0.78

export interface AttackTuning {
  windup: number
  active: number
  recovery: number
  damage: number
  range: number
  facingDot: number
}

const ATTACK_TUNING: Record<1 | 2 | 3, AttackTuning> = {
  1: { windup: 0.1, active: 0.12, recovery: 0.24, damage: 18, range: 2.45, facingDot: 0.35 },
  2: { windup: 0.12, active: 0.13, recovery: 0.27, damage: 22, range: 2.45, facingDot: 0.35 },
  3: { windup: 0.23, active: 0.17, recovery: 0.4, damage: 34, range: 2.65, facingDot: 0.15 },
}

export function updateBasicAttack(
  state: GameState,
  player: PlayerEntityState,
  attackPressed: boolean,
  deltaSeconds: number,
  emit: (event: CombatEvent) => void,
): void {
  const attack = player.combat.basicAttack
  const delta = Math.max(0, deltaSeconds)

  attack.cooldownRemaining = Math.max(0, attack.cooldownRemaining - delta)
  if (attack.phase === 'ready') {
    attack.comboWindowRemaining = Math.max(0, attack.comboWindowRemaining - delta)
    if (attack.comboWindowRemaining === 0) attack.comboStage = 0
  }

  const isAlive = !player.components.health.isDead
  const canAttack = isAlive && !player.combat.dodge.active
  if (attackPressed && isAlive && attack.phase === 'recovery') {
    attack.queuedInput = true
  } else if (attackPressed && isAlive && player.combat.dodge.active && attack.phase === 'ready') {
    attack.queuedInput = true
  }

  if (
    (attackPressed || attack.queuedInput)
    && attack.phase === 'ready'
    && attack.cooldownRemaining === 0
    && canAttack
  ) {
    attack.queuedInput = false
    startAttack(player, emit)
  }

  advanceAttack(state, player, delta, emit)
}

export function getAttackTuning(stage: 1 | 2 | 3): Readonly<AttackTuning> {
  return ATTACK_TUNING[stage]
}

/** Base combo damage plus level/equipment stats. With no bonuses this equals the Stage 4 values. */
export function getScaledAttackDamage(
  player: PlayerEntityState,
  tuning: Readonly<AttackTuning>,
): number {
  const stats = player.components.stats
  return Math.max(0, Math.round((tuning.damage + stats.attackPower) * stats.damageMultiplier))
}

function startAttack(
  player: PlayerEntityState,
  emit: (event: CombatEvent) => void,
): void {
  const attack = player.combat.basicAttack
  let stage: 1 | 2 | 3 = 1
  if (attack.comboWindowRemaining > 0) {
    if (attack.comboStage === 1) stage = 2
    else if (attack.comboStage === 2) stage = 3
  }
  const tuning = ATTACK_TUNING[stage]

  attack.phase = 'windup'
  attack.phaseElapsed = 0
  attack.comboStage = stage
  attack.comboWindowRemaining = 0
  attack.cooldownRemaining = tuning.windup + tuning.active + tuning.recovery
  attack.queuedInput = false
  attack.hitResolved = false
  emit({
    type: 'attackStarted',
    attackerId: player.id,
    comboStage: stage,
    audioCue: stage === 3 ? 'attack-swing-heavy' : 'attack-swing-light',
  })
}

function advanceAttack(
  state: GameState,
  player: PlayerEntityState,
  deltaSeconds: number,
  emit: (event: CombatEvent) => void,
): void {
  const attack = player.combat.basicAttack
  let remaining = deltaSeconds

  while (attack.phase !== 'ready') {
    const stage = attack.comboStage as 1 | 2 | 3
    const tuning = ATTACK_TUNING[stage]

    if (attack.phase === 'active' && !attack.hitResolved) {
      const target = findMeleeTarget(state, player, tuning)
      if (target) {
        const damage = applyDamage(player, target, getScaledAttackDamage(player, tuning))
        if (damage > 0) {
          attack.hitResolved = true
          emit({
            type: 'attackHit',
            attackerId: player.id,
            targetId: target.id,
            amount: damage,
            comboStage: stage,
            isHeavy: stage === 3,
            audioCue: 'attack-hit',
          })
          if (target.components.health.isDead) {
            emit({
              type: 'entityDefeated',
              attackerId: player.id,
              targetId: target.id,
              audioCue: target.kind === 'boss' ? 'boss-death' : 'enemy-death',
            })
          }
        }
      }
    }

    const phaseDuration = getPhaseDuration(attack.phase, tuning)
    const phaseRemaining = Math.max(0, phaseDuration - attack.phaseElapsed)
    const step = Math.min(remaining, phaseRemaining)
    attack.phaseElapsed += step
    remaining -= step

    if (attack.phaseElapsed < phaseDuration) return

    if (attack.phase === 'windup') {
      attack.phase = 'active'
      attack.phaseElapsed = 0
    } else if (attack.phase === 'active') {
      attack.phase = 'recovery'
      attack.phaseElapsed = 0
    } else {
      attack.phase = 'ready'
      attack.phaseElapsed = 0
      attack.comboWindowRemaining = COMBO_INPUT_WINDOW_SECONDS
      return
    }

    if (remaining <= 0) return
  }
}

function findMeleeTarget(
  state: GameState,
  player: PlayerEntityState,
  tuning: AttackTuning,
): HostileEntityState | null {
  const transform = player.components.transform
  const facingX = Math.sin(transform.rotationY)
  const facingZ = Math.cos(transform.rotationY)
  let nearest: HostileEntityState | null = null
  let nearestDistanceSquared = Number.POSITIVE_INFINITY

  for (const entity of state.entities.values()) {
    if (
      (entity.kind !== 'enemy' && entity.kind !== 'boss')
      || entity.components.health.isDead
    ) continue

    const dx = entity.components.transform.position.x - transform.position.x
    const dz = entity.components.transform.position.z - transform.position.z
    const distanceSquared = dx * dx + dz * dz
    const reach = tuning.range + entity.components.collider.radius
    if (distanceSquared > reach * reach) continue

    const distance = Math.sqrt(distanceSquared)
    const facing = distance > 1e-6
      ? (dx * facingX + dz * facingZ) / distance
      : 1
    if (facing < tuning.facingDot || distanceSquared >= nearestDistanceSquared) continue

    nearest = entity
    nearestDistanceSquared = distanceSquared
  }

  return nearest
}

function getPhaseDuration(
  phase: BasicAttackState['phase'],
  tuning: AttackTuning,
): number {
  if (phase === 'windup') return tuning.windup
  if (phase === 'active') return tuning.active
  if (phase === 'recovery') return tuning.recovery
  return 0
}
