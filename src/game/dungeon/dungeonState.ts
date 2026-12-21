import { getDungeonRoute } from './dungeonRoutes'
import type { DungeonId, DungeonState } from './types'

export function createDungeonState(id: DungeonId = 'gloamSanctum'): DungeonState {
  const route = getDungeonRoute(id)
  return {
    id,
    name: route.name,
    phase: 'entrance',
    normalEnemyIds: [],
    normalEnemiesDefeated: 0,
    normalEnemyTotal: route.normalSpawns.length,
    eliteEnemyId: null,
    bossEntityId: null,
    openedGates: {
      combatGate: false,
      bossGate: false,
      exitGate: false,
    },
    exitReached: false,
  }
}

export function resetDungeonState(state: DungeonState, id?: DungeonId): void {
  const nextId = id ?? state.id
  const route = getDungeonRoute(nextId)
  state.id = nextId
  state.name = route.name
  state.phase = 'entrance'
  state.normalEnemyIds.length = 0
  state.normalEnemiesDefeated = 0
  state.normalEnemyTotal = route.normalSpawns.length
  state.eliteEnemyId = null
  state.bossEntityId = null
  state.openedGates.combatGate = false
  state.openedGates.bossGate = false
  state.openedGates.exitGate = false
  state.exitReached = false
}
