import { DEFAULT_AUDIO_SETTINGS } from '../audio/audioEngine'
import type { AudioSettings } from '../audio/audioEngine'
import { createInventoryState } from '../loot/inventory'
import type { InventoryState } from '../loot/inventory'
import { createProgressionState } from '../progression/progression'
import type { ProgressionState } from '../progression/progression'
import type { DungeonPhase } from '../dungeon/types'
import type { PlayerClassId } from '../simulation/types'

/** Furthest point of the Gloam Sanctum route the character has ever reached. */
export type DungeonCheckpoint = 'none' | 'ashenCourt' | 'wardenApproach' | 'wardenSanctum' | 'cleared'

export const DUNGEON_CHECKPOINT_ORDER: readonly DungeonCheckpoint[] = [
  'none',
  'ashenCourt',
  'wardenApproach',
  'wardenSanctum',
  'cleared',
]

export interface ProfileSettings {
  showTelemetry: boolean
  audio: AudioSettings
}

export interface CharacterProfile {
  classId: PlayerClassId
  progression: ProgressionState
  inventory: InventoryState
  /** Monotonic counter guaranteeing unique item instance IDs across saves. */
  nextItemSeq: number
  dungeon: {
    clears: number
    defeats: number
    furthestCheckpoint: DungeonCheckpoint
  }
  settings: ProfileSettings
}

export interface RosterState {
  selectedClass: PlayerClassId
  characters: Record<PlayerClassId, CharacterProfile>
  settings: ProfileSettings
}

export function createCharacterProfile(classId: PlayerClassId = 'barbarian'): CharacterProfile {
  return {
    classId,
    progression: createProgressionState(),
    inventory: createInventoryState(),
    nextItemSeq: 1,
    dungeon: { clears: 0, defeats: 0, furthestCheckpoint: 'none' },
    settings: { showTelemetry: true, audio: { ...DEFAULT_AUDIO_SETTINGS } },
  }
}

export function createRosterState(selectedClass: PlayerClassId = 'barbarian'): RosterState {
  return {
    selectedClass,
    characters: {
      barbarian: createCharacterProfile('barbarian'),
      wizard: createCharacterProfile('wizard'),
      demonHunter: createCharacterProfile('demonHunter'),
    },
    settings: { showTelemetry: true, audio: { ...DEFAULT_AUDIO_SETTINGS } },
  }
}

export function getActiveCharacter(roster: RosterState): CharacterProfile {
  return roster.characters[roster.selectedClass]
}

export function allocateItemId(profile: CharacterProfile): string {
  const id = `itm-${profile.nextItemSeq}`
  profile.nextItemSeq += 1
  return id
}

export function checkpointForPhase(phase: DungeonPhase): DungeonCheckpoint | null {
  switch (phase) {
    case 'combat':
    case 'combatCleared':
      return 'ashenCourt'
    case 'elite':
    case 'eliteCleared':
      return 'wardenApproach'
    case 'boss':
      return 'wardenSanctum'
    case 'complete':
      return 'cleared'
    default:
      return null
  }
}

/** Advances the furthest checkpoint; returns true if it changed. */
export function recordCheckpoint(profile: CharacterProfile, checkpoint: DungeonCheckpoint): boolean {
  const current = DUNGEON_CHECKPOINT_ORDER.indexOf(profile.dungeon.furthestCheckpoint)
  const next = DUNGEON_CHECKPOINT_ORDER.indexOf(checkpoint)
  if (next <= current) return false
  profile.dungeon.furthestCheckpoint = checkpoint
  return true
}
