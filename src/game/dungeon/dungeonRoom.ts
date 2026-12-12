import type { DungeonGateId } from './types'

export type DungeonRoomId = 'entrance' | 'combat' | 'elite' | 'boss' | 'exit'

export interface DungeonRoomDefinition {
  id: DungeonRoomId
  label: string
  centerX: number
  centerZ: number
  radius: number
}

export interface DungeonGateDefinition {
  id: DungeonGateId
  z: number
  width: number
  height: number
  depth: number
}

export const DUNGEON_ROOMS: readonly DungeonRoomDefinition[] = [
  { id: 'entrance', label: 'THE SUNKEN GATE', centerX: 0, centerZ: 8.3, radius: 2.5 },
  { id: 'combat', label: 'ASHEN COURT', centerX: 0, centerZ: 3.2, radius: 3.4 },
  { id: 'elite', label: 'THE WARDEN\'S APPROACH', centerX: 0, centerZ: -3.2, radius: 3.5 },
  { id: 'boss', label: 'WARDEN SANCTUM', centerX: 0, centerZ: -8.6, radius: 3.8 },
  { id: 'exit', label: 'SANCTUM EXIT', centerX: 0, centerZ: -11.3, radius: 1.4 },
]

export const DUNGEON_GATES: readonly DungeonGateDefinition[] = [
  { id: 'combatGate', z: 0.35, width: 30, height: 3.2, depth: 0.5 },
  { id: 'bossGate', z: -6.15, width: 30, height: 3.4, depth: 0.56 },
  { id: 'exitGate', z: -10.75, width: 30, height: 3.6, depth: 0.6 },
]

export const DUNGEON_THRESHOLDS = {
  combatStartZ: 6.1,
  eliteStartZ: -0.5,
  bossStartZ: -6.65,
  exitStartZ: -11.05,
} as const
