import { movePlayerWithinArena } from '../collision'
import type { ArenaWorld } from '../world'
import { getClassDefinition } from '../simulation/classes'
import { allocateEffectId } from '../simulation/gameState'
import { applyDamage, applyLifeOnKill, applyPoiseDamage, getSentinelHitZone, resolvePlayerCrit } from './damageSystem'
import { gainResource } from './resourceSystem'
import { findRangedAim } from './targeting'
import type { CombatEvent } from './types'
import type {
  BasicAttackState,
  GameState,
  HostileEntityState,
  PlayerClassId,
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

interface RangedAttackSpec {
  kind: 'emberBolt' | 'duskBolt'
  tuning: AttackTuning
  aimRange: number
  projectileSpeed: number
  projectileRadius: number
}

const RANGED_BASIC_ATTACK: Readonly<Record<'wizard' | 'demonHunter', RangedAttackSpec>> = {
  wizard: {
    kind: 'emberBolt',
    tuning: { windup: 0.14, active: 0.06, recovery: 0.26, damage: 19, range: 10.5, facingDot: -1 },
    aimRange: 9.5,
    projectileSpeed: 13.5,
    projectileRadius: 0.28,
  },
  demonHunter: {
    kind: 'duskBolt',
    tuning: { windup: 0.09, active: 0.05, recovery: 0.18, damage: 15, range: 11.5, facingDot: -1 },
    aimRange: 10.5,
    projectileSpeed: 17.5,
    projectileRadius: 0.24,
  },
}

export function updateBasicAttack(
  state: GameState,
  player: PlayerEntityState,
  attackPressed: boolean,
  deltaSeconds: number,
  emit: (event: CombatEvent) => void,
  critRandom: () => number = Math.random,
  world?: ArenaWorld,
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
    startAttack(state, player, emit, world)
  }

  advanceAttack(state, player, delta, emit, critRandom, world)
}

export function getAttackTuning(stage: 1 | 2 | 3, classId: PlayerClassId = 'barbarian'): Readonly<AttackTuning> {
  if (classId === 'barbarian') return ATTACK_TUNING[stage]
  return RANGED_BASIC_ATTACK[classId].tuning
}

/** Base combo damage plus level/equipment stats. With no bonuses this equals the Stage 4 values. */
export function getScaledAttackDamage(
  player: PlayerEntityState,
  tuning: Readonly<AttackTuning>,
): number {
  const stats = player.components.stats
  const buffMult = player.combat.buffs.damageBonusRemaining > 0
    ? player.combat.buffs.damageBonusMultiplier
    : 1
  return Math.max(0, Math.round((tuning.damage + stats.attackPower) * stats.damageMultiplier * buffMult))
}

function startAttack(
  state: GameState,
  player: PlayerEntityState,
  emit: (event: CombatEvent) => void,
  world?: ArenaWorld,
): void {
  const attack = player.combat.basicAttack
  let stage: 1 | 2 | 3 = 1
  if (player.classId === 'barbarian' && attack.comboWindowRemaining > 0) {
    if (attack.comboStage === 1) stage = 2
    else if (attack.comboStage === 2) stage = 3
  }
  const tuning = getAttackTuning(stage, player.classId)

  // Magnetic Melee Attack Lunge ("攻击吸附"): auto-face & glide smoothly into weapon reach
  if (player.classId === 'barbarian') {
    const pPos = player.components.transform.position
    let bestTarget: HostileEntityState | null = null
    let bestDist = 4.2
    for (const entity of state.entities.values()) {
      if (entity.kind !== 'enemy' && entity.kind !== 'boss') continue
      if (entity.components.health.isDead) continue
      const d = Math.hypot(
        entity.components.transform.position.x - pPos.x,
        entity.components.transform.position.z - pPos.z,
      )
      if (entity.id === state.lockedTargetId && d <= 4.2) {
        bestTarget = entity
        bestDist = d
        break
      }
      if (d < bestDist) {
        bestDist = d
        bestTarget = entity
      }
    }
    if (bestTarget && bestDist > 0.1) {
      const dx = bestTarget.components.transform.position.x - pPos.x
      const dz = bestTarget.components.transform.position.z - pPos.z
      player.components.transform.rotationY = Math.atan2(dx, dz)
      const desiredStop = player.components.collider.radius + bestTarget.components.collider.radius + 0.55
      if (bestDist > desiredStop) {
        const lunge = Math.min(0.85, bestDist - desiredStop)
        const direction = { x: dx / bestDist, z: dz / bestDist }
        if (world) movePlayerWithinArena(pPos, direction, lunge, world)
        else {
          pPos.x += direction.x * lunge
          pPos.z += direction.z * lunge
        }
      }
    }
  }

  attack.phase = 'windup'
  attack.phaseElapsed = 0
  attack.comboStage = stage
  attack.comboWindowRemaining = 0
  attack.cooldownRemaining = tuning.windup + tuning.active + tuning.recovery
  attack.queuedInput = false
  attack.hitResolved = false
  const swingCue = player.classId === 'barbarian'
    ? (stage === 3 ? 'attack-swing-heavy' : stage === 2 ? 'attack-swing-combo2' : 'attack-swing-light')
    : player.classId === 'demonHunter'
      ? 'bolt-cast-dh'
      : 'bolt-cast'
  emit({
    type: 'attackStarted',
    attackerId: player.id,
    comboStage: stage,
    audioCue: swingCue,
  })
}

function advanceAttack(
  state: GameState,
  player: PlayerEntityState,
  deltaSeconds: number,
  emit: (event: CombatEvent) => void,
  critRandom: () => number,
  world?: ArenaWorld,
): void {
  const attack = player.combat.basicAttack
  let remaining = deltaSeconds

  while (attack.phase !== 'ready') {
    const stage = attack.comboStage as 1 | 2 | 3
    const tuning = getAttackTuning(stage, player.classId)

    if (attack.phase === 'active' && !attack.hitResolved) {
      if (player.classId === 'barbarian') {
        const target = findMeleeTarget(state, player, tuning)
        if (target) {
          const isCounter = (player.combat.guard?.counterWindowRemaining ?? 0) > 0
          if (isCounter && player.combat.guard) player.combat.guard.counterWindowRemaining = 0
          const isInterrupt = target.combat.attackPhase === 'windup'
          const hitZone = getSentinelHitZone(player, target)
          const isShieldBlocked = hitZone === 'frontalShield' && !isCounter && stage !== 3
          const isBackstab = hitZone === 'backstab'
          const baseDmg = getScaledAttackDamage(player, tuning)
          const zoneMult = isShieldBlocked ? 0.5 : isBackstab ? 1.25 : 1
          const mult = (isCounter ? 2.2 : 1) * (isInterrupt ? 1.25 : 1) * zoneMult
          const hitRoll = isCounter
            ? { amount: Math.round(baseDmg * mult), isCrit: true }
            : resolvePlayerCrit(player, Math.round(baseDmg * mult), critRandom)
          const damage = applyDamage(player, target, hitRoll.amount)
          if (damage > 0) {
            attack.hitResolved = true
            gainResource(player, getClassDefinition('barbarian').resource.gainOnBasicHit + (isCounter ? 15 : 0))
            const poiseDmg = (stage === 3 ? 28 : isShieldBlocked ? 8 : 14)
              + (isInterrupt ? 26 : 0)
              + (isCounter ? 42 : 0)
              + (isBackstab ? 22 : 0)
            const poiseBroke = applyPoiseDamage(target, poiseDmg)
            // Physical impact knockback away from the hero's sword strike
            if (!target.components.health.isDead && !isShieldBlocked) {
              const pPos = player.components.transform.position
              const tPos = target.components.transform.position
              const kdx = tPos.x - pPos.x
              const kdz = tPos.z - pPos.z
              const kd = Math.hypot(kdx, kdz)
              if (kd > 1e-4) {
                const kbBase = stage === 3 || hitRoll.isCrit || isCounter ? 0.44 : 0.22
                const kbDist = target.kind === 'boss' ? kbBase * 0.28 : kbBase
                const kDir = { x: kdx / kd, z: kdz / kd }
                if (world) {
                  movePlayerWithinArena(tPos, kDir, kbDist, {
                    bounds: world.bounds,
                    playerRadius: target.components.collider.radius,
                    obstacles: world.obstacles,
                  })
                } else {
                  tPos.x += kDir.x * kbDist
                  tPos.z += kDir.z * kbDist
                }
              }
            }
            const heavyHit = stage === 3 || hitRoll.isCrit || isCounter || isBackstab
            emit({
              type: 'attackHit',
              attackerId: player.id,
              targetId: target.id,
              amount: damage,
              comboStage: stage,
              isHeavy: heavyHit,
              isCrit: hitRoll.isCrit,
              isCounterExecute: isCounter,
              isInterrupt,
              isShieldBlocked,
              isBackstab,
              audioCue: heavyHit ? 'attack-hit-heavy' : 'attack-hit',
            })
            if (poiseBroke) {
              emit({ type: 'poiseBroken', targetId: target.id, audioCue: 'poise-break' })
            }
            if (target.components.health.isDead) {
              const healed = applyLifeOnKill(player)
              if (healed > 0) {
                emit({ type: 'playerHealed', targetId: player.id, amount: healed, source: 'lifeOnKill', audioCue: 'skill-buff' })
              }
              emit({
                type: 'entityDefeated',
                attackerId: player.id,
                targetId: target.id,
                audioCue: target.kind === 'boss' ? 'boss-death' : 'enemy-death',
              })
            }
          }
        }
      } else {
        attack.hitResolved = true
        const ranged = RANGED_BASIC_ATTACK[player.classId]
        const aim = findRangedAim(state, player, ranged.aimRange)
        player.components.transform.rotationY = Math.atan2(aim.direction.x, aim.direction.z)
        const pos = player.components.transform.position
        state.projectiles.push({
          id: allocateEffectId(state),
          ownerId: player.id,
          kind: ranged.kind,
          x: pos.x + aim.direction.x * 0.55,
          y: 1.08,
          z: pos.z + aim.direction.z * 0.55,
          vx: aim.direction.x * ranged.projectileSpeed,
          vz: aim.direction.z * ranged.projectileSpeed,
          radius: ranged.projectileRadius,
          damage: getScaledAttackDamage(player, tuning),
          distanceRemaining: tuning.range,
          pierce: false,
          hitEntityIds: new Set(),
          resourceGainOnHit: getClassDefinition(player.classId).resource.gainOnBasicHit,
        })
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
      const activeCue = player.classId === 'barbarian'
        ? (stage === 3 ? 'attack-swing-heavy' : stage === 2 ? 'attack-swing-combo2' : 'attack-swing-light')
        : player.classId === 'demonHunter'
          ? 'bolt-cast-dh'
          : 'bolt-cast'
      emit({
        type: 'attackActive',
        attackerId: player.id,
        comboStage: stage,
        reach: tuning.range,
        audioCue: activeCue,
      })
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
    if (facing < tuning.facingDot) continue
    if (entity.id === state.lockedTargetId) return entity
    if (distanceSquared >= nearestDistanceSquared) continue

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
