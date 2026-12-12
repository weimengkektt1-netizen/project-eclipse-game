import { movePlayerWithinArena } from '../collision'
import type { ArenaWorld } from '../world'
import { applyDamage } from './damageSystem'
import type { CombatEvent } from './types'
import type {
  EnemyEntityState,
  PlanarDirection,
  PlayerEntityState,
} from '../simulation/types'

export const ENEMY_TELEGRAPH_SECONDS = 0.62
export const ENEMY_ATTACK_RANGE = 1.55
export const ENEMY_ATTACK_DAMAGE = 12

const ENEMY_MOVE_SPEED = 0.85
const ENEMY_RECOVERY_SECONDS = 0.68
const ENEMY_ATTACK_COOLDOWN_SECONDS = 1.1
const ENEMY_FACING_DOT = 0.45

export function updateEnemy(
  enemy: EnemyEntityState,
  player: PlayerEntityState,
  deltaSeconds: number,
  world: ArenaWorld,
  moveDirection: PlanarDirection,
  emit: (event: CombatEvent) => void,
): void {
  const combat = enemy.combat
  const delta = Math.max(0, deltaSeconds)
  combat.hitFlashRemaining = Math.max(0, combat.hitFlashRemaining - delta)
  combat.attackCooldownRemaining = Math.max(0, combat.attackCooldownRemaining - delta)

  if (combat.behavior === 'dead' || enemy.components.health.isDead) {
    combat.behavior = 'dead'
    combat.deathElapsed += delta
    return
  }
  if (player.components.health.isDead) {
    if (combat.behavior === 'telegraph') {
      combat.behavior = 'recover'
      combat.timer = 0
    }
    return
  }

  const enemyPosition = enemy.components.transform.position
  const playerPosition = player.components.transform.position
  const dx = playerPosition.x - enemyPosition.x
  const dz = playerPosition.z - enemyPosition.z
  const distanceSquared = dx * dx + dz * dz
  const distance = Math.sqrt(distanceSquared)
  const facingX = distance > 1e-6 ? dx / distance : 0
  const facingZ = distance > 1e-6 ? dz / distance : 1
  if (combat.behavior !== 'telegraph') {
    enemy.components.transform.rotationY = Math.atan2(facingX, facingZ)
  }

  if (combat.behavior === 'approach') {
    const stopDistance = ENEMY_ATTACK_RANGE + player.components.collider.radius * 0.6
    if (distance > stopDistance) {
      moveDirection.x = facingX
      moveDirection.z = facingZ
      movePlayerWithinArena(
        enemyPosition,
        moveDirection,
        ENEMY_MOVE_SPEED * delta,
        world,
      )
      return
    }

    if (combat.attackCooldownRemaining === 0) {
      combat.behavior = 'telegraph'
      combat.timer = 0
      combat.strikeResolved = false
      emit({
        type: 'enemyTelegraph',
        enemyId: enemy.id,
        audioCue: 'enemy-telegraph',
      })
    } else {
      combat.behavior = 'recover'
      combat.timer = combat.attackCooldownRemaining
    }
    return
  }

  combat.timer += delta
  if (combat.behavior === 'telegraph') {
    if (!combat.strikeResolved && combat.timer >= ENEMY_TELEGRAPH_SECONDS) {
      combat.strikeResolved = true
      if (canHitPlayer(enemy, player)) {
        const damage = applyDamage(enemy, player, ENEMY_ATTACK_DAMAGE)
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

    if (combat.timer >= ENEMY_TELEGRAPH_SECONDS + 0.16) {
      combat.behavior = 'recover'
      combat.timer = 0
      combat.attackCooldownRemaining = ENEMY_ATTACK_COOLDOWN_SECONDS
    }
    return
  }

  if (combat.timer >= ENEMY_RECOVERY_SECONDS) {
    combat.behavior = 'approach'
    combat.timer = 0
  }
}

function canHitPlayer(enemy: EnemyEntityState, player: PlayerEntityState): boolean {
  if (player.components.health.isDead) return false
  const enemyTransform = enemy.components.transform
  const playerTransform = player.components.transform
  const dx = playerTransform.position.x - enemyTransform.position.x
  const dz = playerTransform.position.z - enemyTransform.position.z
  const range = ENEMY_ATTACK_RANGE + player.components.collider.radius
  const distanceSquared = dx * dx + dz * dz
  if (distanceSquared > range * range) return false

  const distance = Math.sqrt(distanceSquared)
  const facingX = Math.sin(enemyTransform.rotationY)
  const facingZ = Math.cos(enemyTransform.rotationY)
  return distance <= 1e-6 || (dx * facingX + dz * facingZ) / distance >= ENEMY_FACING_DOT
}
