import { movePlayerWithinArena } from '../collision'
import { ENEMY_DEFINITIONS } from '../simulation/enemies'
import type { ArenaWorld } from '../world'
import { resolveHostileStrike } from './damageSystem'
import type { CombatEvent } from './types'
import type {
  EnemyEntityState,
  PlanarDirection,
  PlayerEntityState,
} from '../simulation/types'

const DETECT_REACTION_SECONDS = 0.18
const ENEMY_FACING_DOT = 0.45
const RETURN_ARRIVAL_DISTANCE = 0.28

export function updateEnemy(
  enemy: EnemyEntityState,
  player: PlayerEntityState,
  deltaSeconds: number,
  world: ArenaWorld,
  moveDirection: PlanarDirection,
  canStartAttack: boolean,
  emit: (event: CombatEvent) => void,
  damageMultiplier = 1,
): void {
  const combat = enemy.combat
  const delta = Math.max(0, deltaSeconds)
  const definition = ENEMY_DEFINITIONS[enemy.enemyType]

  combat.hitFlashRemaining = Math.max(0, combat.hitFlashRemaining - delta)
  combat.slowRemaining = Math.max(0, combat.slowRemaining - delta)
  if (combat.poise) {
    if (combat.poise.staggeredRemaining > 0) {
      combat.poise.staggeredRemaining = Math.max(0, combat.poise.staggeredRemaining - delta)
      return
    }
    combat.poise.current = Math.max(0, combat.poise.current - delta * 6)
  }
  if (enemy.components.health.isDead || combat.state === 'dead') {
    combat.state = 'dead'
    combat.deathElapsed = Math.min(0.62, combat.deathElapsed + delta)
    return
  }

  combat.attackCooldownRemaining = Math.max(0, combat.attackCooldownRemaining - delta)
  if (player.components.health.isDead) {
    cancelAttack(combat)
    combat.state = 'idle'
    return
  }

  const enemyPosition = enemy.components.transform.position
  const playerPosition = player.components.transform.position
  const homeDx = playerPosition.x - enemy.home.x
  const homeDz = playerPosition.z - enemy.home.z
  const enemyHomeDx = enemyPosition.x - enemy.home.x
  const enemyHomeDz = enemyPosition.z - enemy.home.z
  const leashSquared = enemy.leashRadius * enemy.leashRadius
  if (
    combat.state !== 'idle'
    && (homeDx * homeDx + homeDz * homeDz > leashSquared
      || enemyHomeDx * enemyHomeDx + enemyHomeDz * enemyHomeDz > leashSquared)
  ) {
    cancelAttack(combat)
    combat.state = 'return'
    combat.timer = 0
  }

  const dx = playerPosition.x - enemyPosition.x
  const dz = playerPosition.z - enemyPosition.z
  const distanceSquared = dx * dx + dz * dz
  const distance = Math.sqrt(distanceSquared)

  switch (combat.state) {
    case 'idle':
      if (distanceSquared <= definition.detectionRange * definition.detectionRange) {
        combat.state = 'detect'
        combat.timer = 0
      }
      return

    case 'detect':
      if (distanceSquared > definition.detectionRange * definition.detectionRange) {
        combat.state = 'idle'
        combat.timer = 0
        return
      }
      combat.timer += delta
      if (combat.timer >= DETECT_REACTION_SECONDS) {
        combat.state = 'chase'
        combat.timer = 0
      }
      return

    case 'chase': {
      const attackDistance = definition.attackRange + player.components.collider.radius
      const slowMult = combat.slowRemaining > 0 ? 0.48 : 1
      const hasteMult = combat.eliteAffix === 'haste' ? 1.22 : 1

      // Ranged Archers kite backward when player gets too close (and shot is on cooldown or very close)
      if (
        definition.role === 'ranged'
        && definition.preferredRange
        && distance < definition.preferredRange * 0.72
        && (combat.attackCooldownRemaining > 0 || distance < 2.2)
      ) {
        moveDirection.x = distance > 1e-6 ? -dx / distance : 0
        moveDirection.z = distance > 1e-6 ? -dz / distance : -1
        enemy.components.transform.rotationY = Math.atan2(dx, dz)
        world.playerRadius = enemy.components.collider.radius
        movePlayerWithinArena(
          enemyPosition,
          moveDirection,
          definition.movementSpeed * 0.92 * slowMult * delta,
          world,
        )
        return
      }

      if (distance > attackDistance) {
        moveDirection.x = distance > 1e-6 ? dx / distance : 0
        moveDirection.z = distance > 1e-6 ? dz / distance : 0
        enemy.components.transform.rotationY = Math.atan2(moveDirection.x, moveDirection.z)
        world.playerRadius = enemy.components.collider.radius
        movePlayerWithinArena(
          enemyPosition,
          moveDirection,
          definition.movementSpeed * slowMult * hasteMult * delta,
          world,
        )
        return
      }

      const canFire = definition.role === 'ranged' ? true : canStartAttack
      if (combat.attackCooldownRemaining === 0 && canFire) {
        combat.state = 'attack'
        combat.attackPhase = 'windup'
        combat.timer = 0
        combat.attackDirection.x = distance > 1e-6 ? dx / distance : 0
        combat.attackDirection.z = distance > 1e-6 ? dz / distance : 1
        combat.strikeResolved = false
        enemy.components.transform.rotationY = Math.atan2(
          combat.attackDirection.x,
          combat.attackDirection.z,
        )
        emit({
          type: 'enemyTelegraph',
          enemyId: enemy.id,
          audioCue: 'enemy-telegraph',
        })
      }
      return
    }

    case 'attack':
      combat.timer += delta
      if (combat.attackPhase === 'windup' && combat.timer >= definition.attackWindup) {
        if (!combat.strikeResolved) {
          combat.strikeResolved = true
          const scaledDamage = Math.round(definition.damage * damageMultiplier)
          if (definition.role === 'ranged') {
            emit({
              type: 'enemyProjectileCast',
              enemyId: enemy.id,
              x: enemyPosition.x + combat.attackDirection.x * 0.55,
              z: enemyPosition.z + combat.attackDirection.z * 0.55,
              dirX: combat.attackDirection.x,
              dirZ: combat.attackDirection.z,
              speed: definition.projectileSpeed ?? 10.5,
              damage: scaledDamage,
              range: definition.attackRange + 2.2,
              audioCue: 'bolt-cast',
            })
          } else if (definition.role === 'dash') {
            // Stalker lunges forward along locked dash lane in substeps, hitting if passing through player
            const totalDash = definition.dashDistance ?? 3.1
            const steps = 6
            const stepDist = totalDash / steps
            world.playerRadius = enemy.components.collider.radius
            let hitConnected = false
            for (let s = 0; s < steps; s += 1) {
              movePlayerWithinArena(enemyPosition, combat.attackDirection, stepDist, world)
              if (!hitConnected && !player.components.health.isDead) {
                const pdx = playerPosition.x - enemyPosition.x
                const pdz = playerPosition.z - enemyPosition.z
                const hitRad = enemy.components.collider.radius + player.components.collider.radius + 0.55
                if (pdx * pdx + pdz * pdz <= hitRad * hitRad) {
                  hitConnected = true
                  resolveHostileStrike(enemy, player, scaledDamage, true, emit)
                }
              }
            }
          } else if (canHitPlayer(enemy, player, definition.attackRange)) {
            const dealt = resolveHostileStrike(enemy, player, scaledDamage, true, emit)
            if (dealt > 0 && combat.eliteAffix === 'vampiric' && !enemy.components.health.isDead) {
              const heal = Math.max(4, Math.round(enemy.components.health.maximum * 0.1))
              enemy.components.health.current = Math.min(
                enemy.components.health.maximum,
                enemy.components.health.current + heal,
              )
            }
          }
        }
        combat.attackPhase = 'recovery'
        combat.timer = 0
        combat.attackCooldownRemaining = definition.attackCooldown
        return
      }
      if (combat.attackPhase === 'recovery' && combat.timer >= definition.attackRecovery) {
        combat.state = 'chase'
        combat.attackPhase = 'none'
        combat.timer = 0
      }
      return

    case 'return': {
      const dxHome = enemy.home.x - enemyPosition.x
      const dzHome = enemy.home.z - enemyPosition.z
      const distanceHome = Math.hypot(dxHome, dzHome)
      if (distanceHome <= RETURN_ARRIVAL_DISTANCE) {
        enemyPosition.x = enemy.home.x
        enemyPosition.z = enemy.home.z
        combat.state = 'idle'
        combat.timer = 0
        return
      }

      moveDirection.x = dxHome / distanceHome
      moveDirection.z = dzHome / distanceHome
      enemy.components.transform.rotationY = Math.atan2(moveDirection.x, moveDirection.z)
      world.playerRadius = enemy.components.collider.radius
      movePlayerWithinArena(
        enemyPosition,
        moveDirection,
        definition.movementSpeed * delta,
        world,
      )
      return
    }

  }
}

function canHitPlayer(
  enemy: EnemyEntityState,
  player: PlayerEntityState,
  attackRange: number,
): boolean {
  if (player.components.health.isDead) return false
  const enemyTransform = enemy.components.transform
  const playerTransform = player.components.transform
  const dx = playerTransform.position.x - enemyTransform.position.x
  const dz = playerTransform.position.z - enemyTransform.position.z
  const range = attackRange + player.components.collider.radius
  const distanceSquared = dx * dx + dz * dz
  if (distanceSquared > range * range) return false

  const distance = Math.sqrt(distanceSquared)
  return distance <= 1e-6
    || (dx * enemy.combat.attackDirection.x + dz * enemy.combat.attackDirection.z) / distance >= ENEMY_FACING_DOT
}

function cancelAttack(enemy: EnemyEntityState['combat']): void {
  enemy.attackPhase = 'none'
  enemy.timer = 0
  enemy.strikeResolved = true
}
