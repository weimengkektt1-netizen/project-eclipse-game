import type { EnemyEntityState, EntityId } from './types'

export function createAshenReaverEntity(id: EntityId): EnemyEntityState {
  return {
    id,
    kind: 'enemy',
    enemyType: 'ashenReaver',
    components: {
      transform: {
        position: { x: 1.8, y: 0.06, z: 6.2 },
        rotationY: Math.PI,
      },
      health: {
        current: 64,
        maximum: 64,
        isDead: false,
      },
      collider: {
        radius: 0.42,
      },
    },
    combat: {
      behavior: 'approach',
      timer: 0,
      attackCooldownRemaining: 0.25,
      strikeResolved: false,
      hitFlashRemaining: 0,
      deathElapsed: 0,
    },
  }
}
