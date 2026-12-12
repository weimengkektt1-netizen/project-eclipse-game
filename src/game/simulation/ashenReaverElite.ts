import { createEnemyEntity } from './enemies'
import type { EnemyEntityState, EntityId } from './types'

export function createAshenReaverEliteEntity(
  id: EntityId,
  position: Readonly<{ x: number; z: number }>,
): EnemyEntityState {
  return createEnemyEntity(id, 'ashenReaverElite', position)
}
