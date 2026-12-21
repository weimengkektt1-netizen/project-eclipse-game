import { movePlayerWithinArena } from '../collision'
import { ENEMY_DEFINITIONS } from '../simulation/enemies'
import type { ArenaWorld } from '../world'
import { applyDamage } from './damageSystem'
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
      if (distance > attackDistance) {
        moveDirection.x = distance > 1e-6 ? dx / distance : 0
        moveDirection.z = distance > 1e-6 ? dz / distance : 0
        enemy.components.transform.rotationY = Math.atan2(moveDirection.x, moveDirection.z)
        world.playerRadius = enemy.components.collider.radius
        const slowMult = combat.slowRemaining > 0 ? 0.48 : 1
        movePlayerWithinArena(
          enemyPosition,
          moveDirection,
          definition.movementSpeed * slowMult * delta,
          world,
        )
        return
      }

      if (combat.attackCooldownRemaining === 0 && canStartAttack) {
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
          if (canHitPlayer(enemy, player, definition.attackRange)) {
            const damage = applyDamage(enemy, player, Math.round(definition.damage * damageMultiplier))
            if (damage > 0) {
              emit({
                type: 'playerDamaged',
                attackerId: enemy.id,
                targetId: player.id,
                amount: damage,
                audioCue: 'player-hit',
              })
              if (player.components.health.isDead) {
                emit({
                  type: 'entityDefeated',
                  attackerId: enemy.id,
                  targetId: player.id,
                  audioCue: 'player-death',
                })
              }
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
