import { createEnemyEntity } from './enemies'
import type { EnemyEntityState, EntityId, Vector3State } from './types'

export function createAshenReaverEntity(
  id: EntityId,
  position: Readonly<Pick<Vector3State, 'x' | 'z'>> = { x: 1.8, z: 6.2 },
): EnemyEntityState {
  return createEnemyEntity(id, 'ashenReaver', position)
}
