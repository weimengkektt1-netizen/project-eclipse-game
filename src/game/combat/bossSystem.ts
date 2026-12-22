import { movePlayerWithinArena } from '../collision'
import { BOSS_ATTACKS, castAngles, hitsBossLane, nextBossAttack } from '../simulation/dungeonBosses'
import type { ArenaWorld } from '../world'
import { resolveHostileStrike } from './damageSystem'
import type { CombatEvent } from './types'
import type { BossEntityState, PlanarDirection, PlayerEntityState } from '../simulation/types'

const DETECT_REACTION_SECONDS = 0.3
const RETURN_ARRIVAL_DISTANCE = 0.36

export function updateBoss(
  boss: BossEntityState,
  player: PlayerEntityState,
  deltaSeconds: number,
  world: ArenaWorld,
  moveDirection: PlanarDirection,
  emit: (event: CombatEvent) => void,
  damageMultiplier = 1,
): void {
  const combat = boss.combat
  const delta = Math.max(0, deltaSeconds)
  const definition = BOSS_ATTACKS
  combat.hitFlashRemaining = Math.max(0, combat.hitFlashRemaining - delta)
  combat.slowRemaining = Math.max(0, combat.slowRemaining - delta)
  if (boss.components.health.isDead || combat.state === 'dead') {
    combat.state = 'dead'
    combat.deathElapsed = Math.min(1, combat.deathElapsed + delta)
    return
  }

  if (combat.poise) {
    if (combat.poise.staggeredRemaining > 0) {
      combat.poise.staggeredRemaining = Math.max(0, combat.poise.staggeredRemaining - delta)
      return
    }
    combat.poise.current = Math.max(0, combat.poise.current - delta * 8)
  }

  combat.attackCooldownRemaining = Math.max(0, combat.attackCooldownRemaining - delta)
  if (
    !combat.enraged
    && boss.components.health.current / boss.components.health.maximum
      <= definition.enrageHealthFraction
  ) {
    combat.enraged = true
    if (combat.state === 'idle' || combat.state === 'detect' || combat.state === 'chase') {
      combat.state = 'enraged'
      combat.timer = 0
    }
    if (!combat.phase2Summoned) {
      combat.phase2Summoned = true
      emit({
        type: 'bossPhaseTwo',
        bossId: boss.id,
        x: boss.components.transform.position.x,
        z: boss.components.transform.position.z,
        audioCue: 'boss-horn',
      })
    }
  }

  if (player.components.health.isDead) {
    cancelBossAttack(combat)
    combat.state = combat.enraged ? 'enraged' : 'idle'
    return
  }

  const bossPosition = boss.components.transform.position
  const playerPosition = player.components.transform.position
  const homeDx = playerPosition.x - boss.home.x
  const homeDz = playerPosition.z - boss.home.z
  const bossHomeDx = bossPosition.x - boss.home.x
  const bossHomeDz = bossPosition.z - boss.home.z
  const leashSquared = boss.leashRadius * boss.leashRadius
  if (
    combat.state !== 'idle'
    && (homeDx * homeDx + homeDz * homeDz > leashSquared
      || bossHomeDx * bossHomeDx + bossHomeDz * bossHomeDz > leashSquared)
  ) {
    cancelBossAttack(combat)
    combat.returningHome = true
    combat.state = combat.enraged ? 'enraged' : 'chase'
    combat.timer = 0
  }

  if (combat.returningHome) {
    const dxHome = boss.home.x - bossPosition.x
    const dzHome = boss.home.z - bossPosition.z
    const distanceHome = Math.hypot(dxHome, dzHome)
    if (distanceHome <= RETURN_ARRIVAL_DISTANCE) {
      bossPosition.x = boss.home.x
      bossPosition.z = boss.home.z
      combat.returningHome = false
      combat.state = 'idle'
      combat.timer = 0
      return
    }

    moveDirection.x = dxHome / distanceHome
    moveDirection.z = dzHome / distanceHome
    boss.components.transform.rotationY = Math.atan2(moveDirection.x, moveDirection.z)
    world.playerRadius = boss.components.collider.radius
    const slowMult = combat.slowRemaining > 0 ? 0.58 : 1
    movePlayerWithinArena(
      bossPosition,
      moveDirection,
      (combat.enraged ? definition.enragedMovementSpeed : definition.movementSpeed) * slowMult * delta,
      world,
    )
    return
  }

  const dx = playerPosition.x - bossPosition.x
  const dz = playerPosition.z - bossPosition.z
  const distanceSquared = dx * dx + dz * dz
  const distance = Math.sqrt(distanceSquared)

  if (combat.state === 'idle') {
    if (distanceSquared <= definition.detectionRange * definition.detectionRange) {
      combat.state = 'detect'
      combat.timer = 0
    }
    return
  }

  if (combat.state === 'detect') {
    if (distanceSquared > definition.detectionRange * definition.detectionRange) {
      combat.state = 'idle'
      combat.timer = 0
      return
    }
    combat.timer += delta
    if (combat.timer >= DETECT_REACTION_SECONDS) {
      combat.state = combat.enraged ? 'enraged' : 'chase'
      combat.timer = 0
    }
    return
  }

  if (combat.enraged && !player.components.health.isDead) {
    combat.trackingCooldownRemaining = Math.max(0, (combat.trackingCooldownRemaining ?? 0) - delta)
    if (combat.trackingCooldownRemaining === 0) {
      combat.trackingCooldownRemaining = 3.8
      emit({
        type: 'bossTrackingCast',
        bossId: boss.id,
        x: player.components.transform.position.x,
        z: player.components.transform.position.z,
        audioCue: 'boss-telegraph',
      })
    }
  }

  if (combat.state === 'attack') {
    combat.timer += delta
    const attack = combat.attackType
    if (!attack) {
      combat.state = combat.enraged ? 'enraged' : 'chase'
      combat.attackPhase = 'none'
      combat.timer = 0
      return
    }

    if (combat.attackPhase === 'windup' && combat.timer >= definition[attack].windup) {
      if (!combat.strikeResolved) {
        combat.strikeResolved = true
        const scaledDmg = Math.round(definition[attack].damage * damageMultiplier)
        if (attack === 'dashCleave') {
          const steps = 8
          const stepDist = definition.dashCleave.dashDistance / steps
          world.playerRadius = boss.components.collider.radius
          let hitConnected = false
          for (let s = 0; s < steps; s += 1) {
            movePlayerWithinArena(bossPosition, combat.attackDirection, stepDist, world)
            if (!hitConnected && !player.components.health.isDead) {
              const pdx = playerPosition.x - bossPosition.x
              const pdz = playerPosition.z - bossPosition.z
              const hitRad = boss.components.collider.radius + player.components.collider.radius + 0.72
              if (pdx * pdx + pdz * pdz <= hitRad * hitRad) {
                hitConnected = true
                resolveHostileStrike(boss, player, scaledDmg, true, emit)
              }
            }
          }
        } else if (attack === 'magmaFissure' || attack === 'astralCross') {
          // Resolve the union once. Crossing two lanes near the origin cannot double-hit.
          if (hitsBossLane(boss, attack, playerPosition, player.components.collider.radius)) {
            resolveHostileStrike(boss, player, scaledDmg, false, emit)
          }
        } else if (attack === 'flameWave' || attack === 'starBurst') {
          const baseAngle = Math.atan2(combat.attackDirection.x, combat.attackDirection.z)
          const radius = attack === 'starBurst' ? definition.starBurst.originRadius : 1.05
          for (const offset of castAngles(attack, combat.empoweredCast)) {
            const a = baseAngle + offset
            const dirX = Math.sin(a)
            const dirZ = Math.cos(a)
            emit({
              type: 'enemyProjectileCast',
              enemyId: boss.id,
              x: bossPosition.x + dirX * radius,
              z: bossPosition.z + dirZ * radius,
              dirX,
              dirZ,
              speed: definition[attack].projectileSpeed,
              damage: scaledDmg,
              range: definition[attack].range + 2.5,
              audioCue: 'bolt-cast',
            })
          }
        } else if (canBossHitPlayer(boss, player, attack)) {
          // Ground Slam is an unblockable AoE (must dodge!); Heavy Strike is parryable!
          const blockable = attack === 'heavyStrike'
          resolveHostileStrike(boss, player, scaledDmg, blockable, emit)
        }
      }

      combat.attackPhase = 'recovery'
      combat.state = 'recovery'
      combat.timer = 0
      combat.attackCooldownRemaining = definition[attack].cooldown
        * (combat.enraged ? 0.68 : 1)
      return
    }
    return
  }

  if (combat.state === 'recovery') {
    combat.timer += delta
    const recovery = combat.attackType
      ? definition[combat.attackType].recovery
      : 0
    if (combat.timer >= recovery) {
      combat.state = combat.enraged ? 'enraged' : 'chase'
      combat.attackPhase = 'none'
      combat.attackType = null
      combat.timer = 0
    }
    return
  }

  const mage = boss.bossType === 'astralHierophant'
  if (combat.attackCooldownRemaining === 0) {
    if (mage && combat.nextAttack === 'groundSlam'
      && distance > definition.groundSlam.range + player.components.collider.radius) {
      combat.nextAttack = 'flameWave'
    }
    if (boss.bossType === 'moltenColossus' && distance > 5.8
      && (combat.nextAttack === 'heavyStrike' || combat.nextAttack === 'groundSlam')) {
      combat.nextAttack = 'dashCleave'
    }
  }
  const attackDefinition = definition[combat.nextAttack]
  const attackDistance = attackDefinition.range + player.components.collider.radius
  if (distance <= attackDistance && combat.attackCooldownRemaining === 0) {
    startBossAttack(boss, player, distance, emit)
    return
  }

  // Drift sideways between casts. Lock the pose and direction as soon as the warning appears.
  if (mage && distance <= attackDistance && distance > 0.05 && combat.attackCooldownRemaining > 0) {
    const side = combat.nextAttack === 'astralCross' ? 1 : -1
    boss.components.transform.rotationY = Math.atan2(dx, dz)
    moveDirection.x = side * dz / distance
    moveDirection.z = -side * dx / distance
    world.playerRadius = boss.components.collider.radius
    const speed = combat.slowRemaining > 0 ? 0.8 : combat.enraged ? 2.1 : 1.48
    movePlayerWithinArena(bossPosition, moveDirection, delta * speed, world)
  } else if (distance > attackDistance) {
    moveDirection.x = distance > 1e-6 ? dx / distance : 0
    moveDirection.z = distance > 1e-6 ? dz / distance : 0
    boss.components.transform.rotationY = Math.atan2(moveDirection.x, moveDirection.z)
    world.playerRadius = boss.components.collider.radius
    const slowMult = combat.slowRemaining > 0 ? 0.58 : 1
    movePlayerWithinArena(
      bossPosition,
      moveDirection,
      (combat.enraged ? definition.enragedMovementSpeed : definition.movementSpeed) * slowMult * delta,
      world,
    )
  }
}

function startBossAttack(
  boss: BossEntityState,
  player: PlayerEntityState,
  distance: number,
  emit: (event: CombatEvent) => void,
): void {
  const combat = boss.combat
  const attackType = combat.nextAttack
  combat.state = 'attack'
  combat.attackType = attackType
  combat.attackPhase = 'windup'
  combat.timer = 0
  combat.strikeResolved = false
  combat.attackDirection.x = distance > 1e-6
    ? (player.components.transform.position.x - boss.components.transform.position.x) / distance
    : 0
  combat.attackDirection.z = distance > 1e-6
    ? (player.components.transform.position.z - boss.components.transform.position.z) / distance
    : 1
  boss.components.transform.rotationY = Math.atan2(
    combat.attackDirection.x,
    combat.attackDirection.z,
  )
  combat.empoweredCast = combat.enraged
  combat.nextAttack = nextBossAttack(boss, attackType)
  emit({
    type: 'bossTelegraph',
    bossId: boss.id,
    attackType,
    audioCue: 'boss-telegraph',
  })
}

function canBossHitPlayer(
  boss: BossEntityState,
  player: PlayerEntityState,
  attackType: 'heavyStrike' | 'groundSlam',
): boolean {
  if (player.components.health.isDead) return false
  const dx = player.components.transform.position.x - boss.components.transform.position.x
  const dz = player.components.transform.position.z - boss.components.transform.position.z
  const distanceSquared = dx * dx + dz * dz
  const attack = BOSS_ATTACKS[attackType]
  const range = attack.range + player.components.collider.radius
  if (distanceSquared > range * range) return false
  if (attackType === 'groundSlam') return true

  const distance = Math.sqrt(distanceSquared)
  return distance <= 1e-6
    || (dx * boss.combat.attackDirection.x + dz * boss.combat.attackDirection.z) / distance
      >= BOSS_ATTACKS.heavyStrike.facingDot
}

function cancelBossAttack(boss: BossEntityState['combat']): void {
  boss.attackType = null
  boss.attackPhase = 'none'
  boss.strikeResolved = true
  boss.timer = 0
}
