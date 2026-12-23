import type { EntityId } from '../simulation/types'

export type DungeonId =
  | 'gloamSanctum'
  | 'bambooMists'
  | 'cinderVault'
  | 'frostAbyss'
  | 'eclipseSpire'
  | 'ancientTomb'
export type DungeonGateId = 'combatGate' | 'bossGate' | 'exitGate'
export type DungeonPhase =
  | 'entrance'
  | 'combat'
  | 'combatCleared'
  | 'elite'
  | 'eliteCleared'
  | 'boss'
  | 'complete'
  | 'defeat'

export interface DungeonState {
  id: DungeonId
  bloodMoon: boolean
  name: string
  phase: DungeonPhase
  normalEnemyIds: EntityId[]
  normalEnemiesDefeated: number
  normalEnemyTotal: number
  eliteEnemyId: EntityId | null
  escortId: EntityId | null
  bossEntityId: EntityId | null
  openedGates: Record<DungeonGateId, boolean>
  exitReached: boolean
}
