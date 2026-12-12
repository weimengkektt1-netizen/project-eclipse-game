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
