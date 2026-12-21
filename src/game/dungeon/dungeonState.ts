import type { DungeonState } from './types'

export function createDungeonState(): DungeonState {
  return {
    id: 'gloamSanctum',
    name: 'THE GLOAM SANCTUM',
    phase: 'entrance',
    normalEnemyIds: [],
    normalEnemiesDefeated: 0,
    normalEnemyTotal: 3,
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

export function resetDungeonState(state: DungeonState): void {
  state.phase = 'entrance'
  state.normalEnemyIds.length = 0
  state.normalEnemiesDefeated = 0
  state.eliteEnemyId = null
  state.bossEntityId = null
  state.openedGates.combatGate = false
  state.openedGates.bossGate = false
  state.openedGates.exitGate = false
  state.exitReached = false
}
