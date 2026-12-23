import { DEFAULT_AUDIO_SETTINGS } from '../audio/audioEngine'
import type { AudioSettings } from '../audio/audioEngine'
import { createInventoryState } from '../loot/inventory'
import type { InventoryState } from '../loot/inventory'
import { createProgressionState } from '../progression/progression'
import type { ProgressionState } from '../progression/progression'
import { createEmptyTalents } from '../progression/talents'
import type { TalentRanks } from '../progression/talents'
import { createEmptyGemLoadout } from '../progression/gems'
import type { GemLoadoutState } from '../progression/gems'
import { createBountyBoard } from '../progression/bounties'
import type { BountyBoardState } from '../progression/bounties'
import { createCodexPassState } from '../progression/codex'
import type { CodexPassState } from '../progression/codex'
import { createReliquaryState } from '../progression/reliquary'
import type { ReliquaryState } from '../progression/reliquary'
import { createAchievementState } from '../progression/achievements'
import type { AchievementProgressState } from '../progression/achievements'
import { createDailyTrialState } from '../progression/dailyTrial'
import type { DailyTrialState } from '../progression/dailyTrial'
import { createBestiaryState } from '../progression/bestiary'
import type { BestiaryState } from '../progression/bestiary'
import { createEmptyEssenceLibrary } from '../progression/essenceTransfer'
import type { EssenceLibraryState } from '../progression/essenceTransfer'
import { createHelliquaryState } from '../progression/helliquary'
import type { HelliquaryState } from '../progression/helliquary'
import type { ParagonTreeId } from '../progression/paragonTrees'
import type { SkillRuneId } from '../progression/skillRunes'
import type { DungeonId, DungeonPhase } from '../dungeon/types'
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

export type RenderQualityPreset = 'low' | 'balanced' | 'high'

export const RENDER_QUALITY_PIXEL_RATIO: Readonly<Record<RenderQualityPreset, number>> = {
  low: 0.65,
  balanced: 0.85,
  high: 1.0,
}

export interface ProfileSettings {
  showTelemetry: boolean
  renderQuality: RenderQualityPreset
  audio: AudioSettings
}

export interface CharacterProfile {
  classId: PlayerClassId
  progression: ProgressionState
  inventory: InventoryState
  /** Monotonic counter guaranteeing unique item instance IDs across saves. */
  nextItemSeq: number
  /** Gold earned from kills and salvaging items; spent on Blacksmith upgrades. */
  gold: number
  /** Allocated talent tree ranks (1 point earned per hero level). */
  talents: TalentRanks
  /** Socketed and stashed Legendary Gems. */
  gems: GemLoadoutState
  /** Diablo Immortal style rotating Bounty Board. */
  bounties: BountyBoardState
  /** Season Battle Pass (Codex) milestone progression. */
  codex: CodexPassState
  /** Eclipse Reliquary chest keys, pity counter & unlocked Hero Transmogs. */
  reliquary?: ReliquaryState
  /** Prestige Achievements & equipable Hero Titles. */
  achievements?: AchievementProgressState
  /** Active Class Skill Rune specialization (build customization). */
  skillRune?: SkillRuneId | null
  /** 7-Day Sanctum Trial daily check-in reward streak. */
  dailyTrial?: DailyTrialState
  /** Sanctum Bestiary kill counts & tactical mastery claims. */
  bestiary?: BestiaryState
  /** Diablo Immortal Legendary Essence Transfer library & inherited slot overrides. */
  essenceLibrary?: EssenceLibraryState
  /** Diablo Immortal Helliquary (地狱魔匣): Scoria level & Boss Demonic Remains. */
  helliquary?: HelliquaryState
  /** Diablo Immortal Active Paragon Tree specialization (征服者/生存者/寻宝者). */
  activeParagonTree?: ParagonTreeId
  dungeon: {
    clears: number
    defeats: number
    furthestCheckpoint: DungeonCheckpoint
    fastestClearSeconds: number | null
    bestRiftFloor?: number
  }
  settings: ProfileSettings
}

export interface RosterState {
  selectedClass: PlayerClassId
  selectedDungeon: DungeonId
  bloodMoon?: boolean
  characters: Record<PlayerClassId, CharacterProfile>
  settings: ProfileSettings
}

export function createCharacterProfile(classId: PlayerClassId = 'barbarian'): CharacterProfile {
  return {
    classId,
    progression: createProgressionState(),
    inventory: createInventoryState(),
    nextItemSeq: 1,
    gold: 0,
    talents: createEmptyTalents(),
    gems: createEmptyGemLoadout(),
    bounties: createBountyBoard(1),
    codex: createCodexPassState(),
    reliquary: createReliquaryState(),
    achievements: createAchievementState(),
    skillRune: null,
    dailyTrial: createDailyTrialState(),
    bestiary: createBestiaryState(),
    essenceLibrary: createEmptyEssenceLibrary(),
    helliquary: createHelliquaryState(),
    activeParagonTree: 'vanquisher',
    dungeon: { clears: 0, defeats: 0, furthestCheckpoint: 'none', fastestClearSeconds: null, bestRiftFloor: 0 },
    settings: { showTelemetry: false, renderQuality: 'balanced', audio: { ...DEFAULT_AUDIO_SETTINGS } },
  }
}

export function createRosterState(
  selectedClass: PlayerClassId = 'barbarian',
  selectedDungeon: DungeonId = 'gloamSanctum',
  bloodMoon = false,
): RosterState {
  return {
    selectedClass,
    selectedDungeon,
    bloodMoon,
    characters: {
      barbarian: createCharacterProfile('barbarian'),
      wizard: createCharacterProfile('wizard'),
      demonHunter: createCharacterProfile('demonHunter'),
    },
    settings: { showTelemetry: false, renderQuality: 'balanced', audio: { ...DEFAULT_AUDIO_SETTINGS } },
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
