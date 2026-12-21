import type { EnemyEntityState, EnemyType, EntityId } from './types'

export interface EnemyDefinition {
  health: number
  colliderRadius: number
  movementSpeed: number
  detectionRange: number
  leashRadius: number
  attackRange: number
  damage: number
  attackCooldown: number
  attackWindup: number
  attackRecovery: number
}

export const ENEMY_DEFINITIONS: Readonly<Record<EnemyType, EnemyDefinition>> = {
  ashenReaver: {
    health: 64,
    colliderRadius: 0.42,
    movementSpeed: 0.85,
    detectionRange: 7.5,
    leashRadius: 11,
    attackRange: 1.55,
    damage: 12,
    attackCooldown: 1.1,
    attackWindup: 0.62,
    attackRecovery: 0.54,
  },
  ashenReaverElite: {
    health: 132,
    colliderRadius: 0.55,
    movementSpeed: 1.05,
    detectionRange: 8.5,
    leashRadius: 12,
    attackRange: 1.85,
    damage: 18,
    attackCooldown: 1.05,
    attackWindup: 0.72,
    attackRecovery: 0.62,
  },
}

export function createEnemyEntity(
  id: EntityId,
  enemyType: EnemyType,
  position: Readonly<{ x: number; z: number }>,
): EnemyEntityState {
  const definition = ENEMY_DEFINITIONS[enemyType]
  return {
    id,
    kind: 'enemy',
    enemyType,
    home: { x: position.x, z: position.z },
    leashRadius: definition.leashRadius,
    components: {
      transform: {
        position: { x: position.x, y: 0.06, z: position.z },
        rotationY: Math.PI,
      },
      health: {
        current: definition.health,
        maximum: definition.health,
        isDead: false,
      },
      collider: {
        radius: definition.colliderRadius,
      },
    },
    combat: {
      state: 'idle',
      timer: 0,
      attackCooldownRemaining: 0,
      attackPhase: 'none',
      attackDirection: { x: 0, z: -1 },
      strikeResolved: false,
      hitFlashRemaining: 0,
      slowRemaining: 0,
      deathElapsed: 0,
      poise: {
        current: 0,
        maximum: enemyType === 'ashenReaverElite' ? 85 : 40,
        staggeredRemaining: 0,
      },
    },
  }
}
