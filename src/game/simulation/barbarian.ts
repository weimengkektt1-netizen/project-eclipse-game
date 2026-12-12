import type { EntityId, PlayerEntityState } from './types'

export const BARBARIAN_CLASS_DATA = {
  id: 'barbarian',
  movementSpeed: 3.2,
  sprintMultiplier: 1.45,
  health: {
    maximum: 100,
  },
  resource: {
    kind: 'rage',
    maximum: 100,
    starting: 0,
  },
} as const

export function createBarbarianEntity(id: EntityId): PlayerEntityState {
  return {
    id,
    kind: 'player',
    classId: BARBARIAN_CLASS_DATA.id,
    components: {
      transform: {
        position: { x: 0, y: 0.06, z: 3 },
        rotationY: 0,
      },
      health: {
        current: BARBARIAN_CLASS_DATA.health.maximum,
        maximum: BARBARIAN_CLASS_DATA.health.maximum,
      },
      resource: {
        kind: BARBARIAN_CLASS_DATA.resource.kind,
        current: BARBARIAN_CLASS_DATA.resource.starting,
        maximum: BARBARIAN_CLASS_DATA.resource.maximum,
      },
    },
  }
}
