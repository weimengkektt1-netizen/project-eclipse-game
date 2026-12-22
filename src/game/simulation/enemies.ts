import type { EnemyEntityState, EnemyType, EntityId } from './types'

export type EnemyArchetypeRole = 'melee' | 'ranged' | 'dash'

export interface EnemyDefinition {
  role: EnemyArchetypeRole
  health: number
  poiseMax: number
  colliderRadius: number
  movementSpeed: number
  detectionRange: number
  leashRadius: number
  attackRange: number
  preferredRange?: number
  dashDistance?: number
  projectileSpeed?: number
  frontalShield?: boolean
  damage: number
  attackCooldown: number
  attackWindup: number
  attackRecovery: number
}

export const ENEMY_DEFINITIONS: Readonly<Record<EnemyType, EnemyDefinition>> = {
  ashenReaver: {
    role: 'melee',
    health: 64,
    poiseMax: 40,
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
  ashenArcher: {
    role: 'ranged',
    health: 64,
    poiseMax: 28,
    colliderRadius: 0.38,
    movementSpeed: 1.02,
    detectionRange: 9.5,
    leashRadius: 12,
    attackRange: 7.6,
    preferredRange: 4.4,
    projectileSpeed: 10.5,
    damage: 11,
    attackCooldown: 1.55,
    attackWindup: 0.68,
    attackRecovery: 0.45,
  },
  ashenStalker: {
    role: 'dash',
    health: 64,
    poiseMax: 32,
    colliderRadius: 0.38,
    movementSpeed: 1.42,
    detectionRange: 8.5,
    leashRadius: 12,
    attackRange: 3.5,
    dashDistance: 3.1,
    damage: 15,
    attackCooldown: 1.4,
    attackWindup: 0.56,
    attackRecovery: 0.52,
  },
  ashenSentinel: {
    role: 'melee',
    health: 64,
    poiseMax: 65,
    colliderRadius: 0.48,
    movementSpeed: 0.72,
    detectionRange: 8.0,
    leashRadius: 11.5,
    attackRange: 1.75,
    frontalShield: true,
    damage: 16,
    attackCooldown: 1.35,
    attackWindup: 0.74,
    attackRecovery: 0.62,
  },
  ashenReaverElite: {
    role: 'melee',
    health: 132,
    poiseMax: 85,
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
        maximum: definition.poiseMax,
        staggeredRemaining: 0,
      },
    },
  }
}
