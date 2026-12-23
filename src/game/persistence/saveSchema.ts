import { DEFAULT_AUDIO_SETTINGS } from '../audio/audioEngine'
import type { AudioSettings } from '../audio/audioEngine'
import {
  EQUIPMENT_SLOTS,
  ITEM_RARITIES,
  MAX_ITEM_UPGRADE_LEVEL,
  RARITY_AFFIX_COUNT,
  STAT_KEYS,
  getAffix,
  getItemBase,
  getScaledRange,
} from '../loot/items'
import type { EquipmentSlot, ItemInstance, ItemRarity, ItemStatRoll, StatKey } from '../loot/items'
import { INVENTORY_CAPACITY } from '../loot/inventory'
import { MAX_LEVEL, getMaxXp, levelForXp } from '../progression/progression'
import { MAX_TALENT_RANK, TALENT_IDS, createEmptyTalents } from '../progression/talents'
import type { TalentRanks } from '../progression/talents'
import {
  LEGENDARY_GEM_IDS,
  MAX_GEM_RANK,
  createEmptyGemLoadout,
} from '../progression/gems'
import type { GemLoadoutState, LegendaryGemId, LegendaryGemInstance } from '../progression/gems'
import { createBountyBoard } from '../progression/bounties'
import type { BountyBoardState } from '../progression/bounties'
import { CODEX_POINTS_PER_TIER, MAX_CODEX_TIER, createCodexPassState } from '../progression/codex'
import type { CodexPassState } from '../progression/codex'
import { HERO_TRANSMOG_IDS, RELIQUARY_PITY_CAP, createReliquaryState } from '../progression/reliquary'
import type { HeroTransmogId, ReliquaryState } from '../progression/reliquary'
import { ACHIEVEMENT_IDS, createAchievementState } from '../progression/achievements'
import type { AchievementId, AchievementProgressState } from '../progression/achievements'
import { DAILY_TRIAL_DAYS, createDailyTrialState } from '../progression/dailyTrial'
import type { DailyTrialState } from '../progression/dailyTrial'
import { BESTIARY_IDS, createBestiaryState } from '../progression/bestiary'
import type { BestiaryEntryId, BestiaryState } from '../progression/bestiary'
import { createEmptyEssenceLibrary } from '../progression/essenceTransfer'
import type { EssenceLibraryState } from '../progression/essenceTransfer'
import {
  DEMONIC_REMAIN_IDS,
  MAX_HELLIQUARY_LEVEL,
  MAX_SOCKETED_REMAINS,
  createHelliquaryState,
} from '../progression/helliquary'
import type { DemonicRemainId, HelliquaryState } from '../progression/helliquary'
import { PARAGON_TREE_IDS } from '../progression/paragonTrees'
import type { ParagonTreeId } from '../progression/paragonTrees'
import { LEGENDARY_POWERS } from '../loot/legendaryPowers'
import type { LegendaryPowerId } from '../loot/legendaryPowers'
import { isSkillRuneValidForClass } from '../progression/skillRunes'
import type { SkillRuneId } from '../progression/skillRunes'
import {
  DUNGEON_CHECKPOINT_ORDER,
  createCharacterProfile,
  getActiveCharacter,
} from '../profile/profile'
import type { CharacterProfile, DungeonCheckpoint, RenderQualityPreset, RosterState } from '../profile/profile'
import { DUNGEON_IDS } from '../dungeon/dungeonRoutes'
import type { DungeonId } from '../dungeon/types'
import { PLAYER_CLASS_IDS } from '../simulation/classes'
import type { PlayerClassId } from '../simulation/types'

/**
 * Save schema history
 * - v1: flat Barbarian layout (`character`, `inventory`, `nextItemSeq`, `dungeonClears`).
 * - v2: single Barbarian profile `{ schemaVersion: 2, savedAt, profile }`.
 * - v3: current multi-class roster `{ schemaVersion: 3, savedAt, roster: RosterState }`.
 */
export const SAVE_SCHEMA_VERSION = 3

export interface SaveEnvelope {
  schemaVersion: typeof SAVE_SCHEMA_VERSION
  savedAt: string
  roster: RosterState
}

export type ParseResult =
  | { ok: true; roster: RosterState; profile: CharacterProfile; migratedFrom: number | null }
  | { ok: false; reason: string }

export function createSaveEnvelope(roster: RosterState, now = new Date()): SaveEnvelope {
  return JSON.parse(JSON.stringify({
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: now.toISOString(),
    roster,
  })) as SaveEnvelope
}

const MIGRATIONS: Readonly<Record<number, (data: Record<string, unknown>) => Record<string, unknown>>> = {
  1: migrateV1ToV2,
  2: migrateV2ToV3,
}

export function parseSave(raw: unknown): ParseResult {
  if (!isRecord(raw)) return fail('save is not an object')
  const rawVersion = raw.schemaVersion
  if (typeof rawVersion !== 'number' || !Number.isInteger(rawVersion) || rawVersion < 1) {
    return fail('missing or invalid schemaVersion')
  }
  if (rawVersion > SAVE_SCHEMA_VERSION) {
    return fail(`save schema v${rawVersion} is newer than supported v${SAVE_SCHEMA_VERSION}`)
  }

  let version: number = rawVersion
  const originalVersion = version
  let data: Record<string, unknown> = raw
  try {
    while (version < SAVE_SCHEMA_VERSION) {
      const migrate = MIGRATIONS[version]
      if (!migrate) return fail(`no migration from schema v${version}`)
      data = migrate(data)
      if (typeof data.schemaVersion !== 'number') return fail('migration did not set schemaVersion')
      version = data.schemaVersion
    }
  } catch (error) {
    return fail(`migration from v${originalVersion} failed: ${(error as Error).message}`)
  }

  const roster = validateRoster(data.roster)
  if (typeof roster === 'string') return fail(roster)
  return {
    ok: true,
    roster,
    profile: getActiveCharacter(roster),
    migratedFrom: originalVersion === SAVE_SCHEMA_VERSION ? null : originalVersion,
  }
}

function migrateV1ToV2(data: Record<string, unknown>): Record<string, unknown> {
  const character = isRecord(data.character) ? data.character : {}
  const clears = typeof data.dungeonClears === 'number' ? data.dungeonClears : 0
  return {
    schemaVersion: 2,
    savedAt: typeof data.savedAt === 'string' ? data.savedAt : new Date(0).toISOString(),
    profile: {
      classId: character.classId,
      progression: { level: character.level, xp: character.xp },
      inventory: data.inventory,
      nextItemSeq: data.nextItemSeq,
      dungeon: {
        clears,
        defeats: 0,
        furthestCheckpoint: clears > 0 ? 'cleared' : 'none',
      },
      settings: { showTelemetry: true },
    },
  }
}

function migrateV2ToV3(data: Record<string, unknown>): Record<string, unknown> {
  const profile = isRecord(data.profile) ? data.profile : {}
  const settings = isRecord(profile.settings) ? profile.settings : { showTelemetry: true }
  return {
    schemaVersion: 3,
    savedAt: typeof data.savedAt === 'string' ? data.savedAt : new Date(0).toISOString(),
    roster: {
      selectedClass: 'barbarian',
      characters: {
        barbarian: profile,
        wizard: createCharacterProfile('wizard'),
        demonHunter: createCharacterProfile('demonHunter'),
      },
      settings,
    },
  }
}

export function validateRoster(raw: unknown): RosterState | string {
  if (!isRecord(raw)) return 'roster is not an object'
  if (!isPlayerClassId(raw.selectedClass)) return 'unsupported selectedClass'
  if (!isRecord(raw.characters)) return 'characters missing'

  const settingsRaw = isRecord(raw.settings) ? raw.settings : {}
  const showTelemetry = typeof settingsRaw.showTelemetry === 'boolean'
    ? settingsRaw.showTelemetry
    : true
  const renderQuality = parseRenderQuality(settingsRaw.renderQuality)
  const audio = parseAudioSettings(settingsRaw.audio)
  const selectedDungeon: DungeonId = DUNGEON_IDS.includes(raw.selectedDungeon as DungeonId)
    ? raw.selectedDungeon as DungeonId
    : 'gloamSanctum'
  const bloodMoon = typeof raw.bloodMoon === 'boolean' ? raw.bloodMoon : false

  const characters = {} as Record<PlayerClassId, CharacterProfile>
  for (const classId of PLAYER_CLASS_IDS) {
    const entry = raw.characters[classId]
    if (entry === undefined) {
      characters[classId] = createCharacterProfile(classId)
      characters[classId].settings.showTelemetry = showTelemetry
      characters[classId].settings.renderQuality = renderQuality
      characters[classId].settings.audio = { ...audio }
      continue
    }
    const validated = validateProfile(entry, classId)
    if (typeof validated === 'string') return `${classId}: ${validated}`
    validated.settings.showTelemetry = showTelemetry
    validated.settings.renderQuality = renderQuality
    validated.settings.audio = { ...audio }
    characters[classId] = validated
  }

  return {
    selectedClass: raw.selectedClass,
    selectedDungeon,
    bloodMoon,
    characters,
    settings: { showTelemetry, renderQuality, audio },
  }
}

export function validateProfile(raw: unknown, expectedClassId?: PlayerClassId): CharacterProfile | string {
  if (!isRecord(raw)) return 'profile is not an object'
  if (!isPlayerClassId(raw.classId)) return 'unsupported classId'
  if (expectedClassId && raw.classId !== expectedClassId) return 'classId does not match slot'

  const progression = raw.progression
  if (!isRecord(progression)) return 'progression missing'
  const xp = progression.xp
  if (!isNonNegativeInteger(xp) || xp > getMaxXp()) return 'xp out of range'
  const level = levelForXp(xp)

  const inventoryRaw = raw.inventory
  if (!isRecord(inventoryRaw) || !Array.isArray(inventoryRaw.items) || !isRecord(inventoryRaw.equipment)) {
    return 'inventory missing'
  }
  if (inventoryRaw.items.length > INVENTORY_CAPACITY) return 'inventory exceeds capacity'

  const seenIds = new Set<string>()
  const items: ItemInstance[] = []
  for (const entry of inventoryRaw.items) {
    const item = validateItem(entry)
    if (typeof item === 'string') return `inventory item invalid: ${item}`
    if (seenIds.has(item.id)) return `duplicate item id ${item.id}`
    seenIds.add(item.id)
    items.push(item)
  }

  const equipment: Record<EquipmentSlot, ItemInstance | null> = { weapon: null, armor: null, amulet: null }
  for (const slot of EQUIPMENT_SLOTS) {
    const entry = inventoryRaw.equipment[slot]
    if (entry === null || entry === undefined) continue
    const item = validateItem(entry)
    if (typeof item === 'string') return `equipped ${slot} invalid: ${item}`
    if (item.slot !== slot) return `item ${item.id} equipped in wrong slot`
    if (seenIds.has(item.id)) return `duplicate item id ${item.id}`
    seenIds.add(item.id)
    equipment[slot] = item
  }

  let maxSeq = 0
  for (const id of seenIds) {
    const match = /^itm-(\d+)$/.exec(id)
    if (match) maxSeq = Math.max(maxSeq, Number(match[1]))
  }
  const storedSeq = isNonNegativeInteger(raw.nextItemSeq) ? raw.nextItemSeq : 1
  const nextItemSeq = Math.max(storedSeq, maxSeq + 1, 1)

  const dungeonRaw = isRecord(raw.dungeon) ? raw.dungeon : {}
  const checkpoint = DUNGEON_CHECKPOINT_ORDER.includes(dungeonRaw.furthestCheckpoint as DungeonCheckpoint)
    ? dungeonRaw.furthestCheckpoint as DungeonCheckpoint
    : 'none'
  const defaults = createCharacterProfile(raw.classId)
  const settingsRaw = isRecord(raw.settings) ? raw.settings : {}

  const fastestRaw = dungeonRaw.fastestClearSeconds
  const fastestClearSeconds = typeof fastestRaw === 'number' && Number.isFinite(fastestRaw) && fastestRaw > 0
    ? Math.round(fastestRaw * 100) / 100
    : null

  return {
    classId: raw.classId,
    progression: { level, xp },
    inventory: { items, equipment },
    nextItemSeq,
    gold: isNonNegativeInteger(raw.gold) ? raw.gold : 0,
    talents: parseTalents(raw.talents, level),
    gems: parseGemLoadout(raw.gems),
    bounties: parseBountyBoard(raw.bounties),
    codex: parseCodexPass(raw.codex),
    reliquary: parseReliquary(raw.reliquary),
    achievements: parseAchievements(raw.achievements),
    skillRune: typeof raw.skillRune === 'string' && isSkillRuneValidForClass(raw.classId, raw.skillRune as SkillRuneId)
      ? raw.skillRune as SkillRuneId
      : null,
    dailyTrial: parseDailyTrial(raw.dailyTrial),
    bestiary: parseBestiary(raw.bestiary),
    essenceLibrary: parseEssenceLibrary(raw.essenceLibrary),
    helliquary: parseHelliquary(raw.helliquary),
    activeParagonTree: parseParagonTree(raw.activeParagonTree),
    dungeon: {
      clears: isNonNegativeInteger(dungeonRaw.clears) ? dungeonRaw.clears : 0,
      defeats: isNonNegativeInteger(dungeonRaw.defeats) ? dungeonRaw.defeats : 0,
      furthestCheckpoint: checkpoint,
      fastestClearSeconds,
      bestRiftFloor: isNonNegativeInteger(dungeonRaw.bestRiftFloor) ? dungeonRaw.bestRiftFloor : 0,
    },
    settings: {
      showTelemetry: typeof settingsRaw.showTelemetry === 'boolean'
        ? settingsRaw.showTelemetry
        : defaults.settings.showTelemetry,
      renderQuality: parseRenderQuality(settingsRaw.renderQuality),
      audio: parseAudioSettings(settingsRaw.audio),
    },
  }
}

export function validateItem(raw: unknown): ItemInstance | string {
  if (!isRecord(raw)) return 'not an object'
  if (typeof raw.id !== 'string' || !/^itm-\d+$/.test(raw.id)) return 'bad id'
  const base = typeof raw.baseId === 'string' ? getItemBase(raw.baseId) : undefined
  if (!base) return 'unknown base'
  if (raw.slot !== base.slot) return 'slot does not match base'
  if (!ITEM_RARITIES.includes(raw.rarity as ItemRarity)) return 'bad rarity'
  const rarity = raw.rarity as ItemRarity
  const itemLevel = raw.itemLevel
  if (!isNonNegativeInteger(itemLevel) || itemLevel < Math.max(1, base.minItemLevel) || itemLevel > MAX_LEVEL) {
    return 'item level out of range'
  }
  if (typeof raw.name !== 'string' || raw.name.length === 0 || raw.name.length > 64) return 'bad name'

  const implicit = validateRoll(raw.implicit)
  if (typeof implicit === 'string') return `implicit ${implicit}`
  if (implicit.stat !== base.implicit.stat || implicit.affixId !== undefined) return 'implicit does not match base'
  if (!isWithin(implicit.value, getScaledRange(base.implicit, itemLevel))) return 'implicit value out of range'

  if (!Array.isArray(raw.affixes) || raw.affixes.length !== RARITY_AFFIX_COUNT[rarity]) return 'affix count mismatch'
  const affixes: ItemStatRoll[] = []
  const affixIds = new Set<string>()
  for (const entry of raw.affixes) {
    const roll = validateRoll(entry)
    if (typeof roll === 'string') return `affix ${roll}`
    const definition = roll.affixId ? getAffix(roll.affixId) : undefined
    if (!definition || definition.stat !== roll.stat) return 'unknown affix'
    if (!definition.slots.includes(base.slot)) return 'affix not allowed on slot'
    if (affixIds.has(definition.id)) return 'duplicate affix'
    if (!isWithin(roll.value, getScaledRange(definition, itemLevel))) return 'affix value out of range'
    affixIds.add(definition.id)
    affixes.push(roll)
  }

  let upgradeLevel = 0
  if (raw.upgradeLevel !== undefined) {
    if (!isNonNegativeInteger(raw.upgradeLevel) || raw.upgradeLevel > MAX_ITEM_UPGRADE_LEVEL) {
      return 'upgradeLevel out of range'
    }
    upgradeLevel = raw.upgradeLevel
  }

  return {
    id: raw.id,
    baseId: base.id,
    slot: base.slot,
    rarity,
    itemLevel,
    ...(upgradeLevel > 0 ? { upgradeLevel } : {}),
    ...(raw.locked === true ? { locked: true } : {}),
    name: raw.name,
    implicit,
    affixes,
  }
}

function validateRoll(raw: unknown): ItemStatRoll | string {
  if (!isRecord(raw)) return 'not an object'
  const stat = raw.stat
  if (!STAT_KEYS.includes(stat as StatKey)) return 'bad stat'
  if (typeof raw.value !== 'number' || !Number.isInteger(raw.value)) return 'bad value'
  const roll: ItemStatRoll = { stat: stat as StatKey, value: raw.value }
  if (raw.affixId !== undefined) {
    if (typeof raw.affixId !== 'string') return 'bad affix id'
    roll.affixId = raw.affixId
  }
  return roll
}

function parseTalents(raw: unknown, level: number): TalentRanks {
  const talents = createEmptyTalents()
  if (!isRecord(raw)) return talents
  let remaining = Math.max(1, level)
  for (const id of TALENT_IDS) {
    const val = raw[id]
    if (isNonNegativeInteger(val) && val > 0) {
      const clamped = Math.min(MAX_TALENT_RANK, val, remaining)
      talents[id] = clamped
      remaining -= clamped
    }
  }
  return talents
}

function parseGemLoadout(raw: unknown): GemLoadoutState {
  const loadout = createEmptyGemLoadout()
  if (!isRecord(raw)) return loadout
  const seen = new Set<string>()
  let maxSeq = 0
  const parseGem = (entry: unknown): LegendaryGemInstance | null => {
    if (!isRecord(entry)) return null
    if (typeof entry.uid !== 'string' || !/^gem-\d+$/.test(entry.uid) || seen.has(entry.uid)) return null
    if (!LEGENDARY_GEM_IDS.includes(entry.gemId as LegendaryGemId)) return null
    if (!isNonNegativeInteger(entry.rank) || entry.rank < 1 || entry.rank > MAX_GEM_RANK) return null
    seen.add(entry.uid)
    const match = /^gem-(\d+)$/.exec(entry.uid)
    if (match) maxSeq = Math.max(maxSeq, Number(match[1]))
    return { uid: entry.uid, gemId: entry.gemId as LegendaryGemId, rank: entry.rank }
  }
  if (isRecord(raw.socketed)) {
    for (const slot of EQUIPMENT_SLOTS) {
      loadout.socketed[slot] = parseGem(raw.socketed[slot])
    }
  }
  if (Array.isArray(raw.stash)) {
    for (const entry of raw.stash.slice(0, 24)) {
      const gem = parseGem(entry)
      if (gem) loadout.stash.push(gem)
    }
  }
  const storedSeq = isNonNegativeInteger(raw.nextGemSeq) ? raw.nextGemSeq : 1
  loadout.nextGemSeq = Math.max(storedSeq, maxSeq + 1, 1)
  return loadout
}

function parseBountyBoard(raw: unknown): BountyBoardState {
  if (!isRecord(raw)) return createBountyBoard(1)
  const cycle = isNonNegativeInteger(raw.cycle) && raw.cycle >= 1 ? raw.cycle : 1
  const board = createBountyBoard(cycle)
  if (Array.isArray(raw.entries)) {
    for (const entry of board.entries) {
      const saved = raw.entries.find((candidate) => isRecord(candidate) && candidate.id === entry.id)
      if (!isRecord(saved)) continue
      if (isNonNegativeInteger(saved.progress)) {
        entry.progress = Math.min(entry.target, saved.progress)
      }
      if (typeof saved.claimed === 'boolean') {
        entry.claimed = saved.claimed && entry.progress >= entry.target
      }
    }
  }
  return board
}

function parseCodexPass(raw: unknown): CodexPassState {
  if (!isRecord(raw)) return createCodexPassState()
  const maxPoints = MAX_CODEX_TIER * CODEX_POINTS_PER_TIER
  const points = isNonNegativeInteger(raw.points) ? Math.min(maxPoints, raw.points) : 0
  const maxRank = Math.floor(points / CODEX_POINTS_PER_TIER)
  const claimedSet = new Set<number>()
  if (Array.isArray(raw.claimedTiers)) {
    for (const val of raw.claimedTiers) {
      if (isNonNegativeInteger(val) && val >= 1 && val <= maxRank) {
        claimedSet.add(val)
      }
    }
  }
  return { points, claimedTiers: [...claimedSet].sort((a, b) => a - b) }
}

function parseReliquary(raw: unknown): ReliquaryState {
  const defaults = createReliquaryState()
  if (!isRecord(raw)) return defaults
  const keys = isNonNegativeInteger(raw.keys) ? Math.min(999, raw.keys) : defaults.keys
  const pityCounter = isNonNegativeInteger(raw.pityCounter)
    ? Math.min(RELIQUARY_PITY_CAP - 1, raw.pityCounter)
    : 0
  const totalOpened = isNonNegativeInteger(raw.totalOpened) ? raw.totalOpened : 0
  const unlockedSet = new Set<HeroTransmogId>(['default'])
  if (Array.isArray(raw.unlockedTransmogs)) {
    for (const id of raw.unlockedTransmogs) {
      if (typeof id === 'string' && HERO_TRANSMOG_IDS.includes(id as HeroTransmogId)) {
        unlockedSet.add(id as HeroTransmogId)
      }
    }
  }
  const activeRaw = typeof raw.activeTransmog === 'string' ? raw.activeTransmog as HeroTransmogId : 'default'
  const activeTransmog: HeroTransmogId = unlockedSet.has(activeRaw) ? activeRaw : 'default'
  return {
    keys,
    pityCounter,
    totalOpened,
    unlockedTransmogs: [...unlockedSet],
    activeTransmog,
  }
}

function parseAchievements(raw: unknown): AchievementProgressState {
  const defaults = createAchievementState()
  if (!isRecord(raw)) return defaults
  const unlockedSet = new Set<AchievementId>()
  if (Array.isArray(raw.unlocked)) {
    for (const id of raw.unlocked) {
      if (typeof id === 'string' && ACHIEVEMENT_IDS.includes(id as AchievementId)) {
        unlockedSet.add(id as AchievementId)
      }
    }
  }
  const claimedSet = new Set<AchievementId>()
  if (Array.isArray(raw.claimed)) {
    for (const id of raw.claimed) {
      if (typeof id === 'string' && unlockedSet.has(id as AchievementId)) {
        claimedSet.add(id as AchievementId)
      }
    }
  }
  const activeRaw = typeof raw.activeTitle === 'string' ? raw.activeTitle as AchievementId : null
  const activeTitle = activeRaw && unlockedSet.has(activeRaw) ? activeRaw : null
  return {
    unlocked: [...unlockedSet],
    claimed: [...claimedSet],
    activeTitle,
    totalParries: isNonNegativeInteger(raw.totalParries) ? raw.totalParries : 0,
    bloodMoonClears: isNonNegativeInteger(raw.bloodMoonClears) ? raw.bloodMoonClears : 0,
    peakStyleReachedS: Boolean(raw.peakStyleReachedS),
  }
}

function parseDailyTrial(raw: unknown): DailyTrialState {
  if (!isRecord(raw)) return createDailyTrialState()
  const claimedDays = isNonNegativeInteger(raw.claimedDays)
    ? Math.min(DAILY_TRIAL_DAYS.length, raw.claimedDays)
    : 0
  const lastClaimDate = typeof raw.lastClaimDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastClaimDate)
    ? raw.lastClaimDate
    : null
  return { claimedDays, lastClaimDate }
}

function parseBestiary(raw: unknown): BestiaryState {
  if (!isRecord(raw)) return createBestiaryState()
  const kills: Partial<Record<BestiaryEntryId, number>> = {}
  if (isRecord(raw.kills)) {
    for (const id of BESTIARY_IDS) {
      const val = raw.kills[id]
      if (isNonNegativeInteger(val) && val > 0) kills[id] = val
    }
  }
  const claimedSet = new Set<BestiaryEntryId>()
  if (Array.isArray(raw.claimed)) {
    for (const id of raw.claimed) {
      if (typeof id === 'string' && BESTIARY_IDS.includes(id as BestiaryEntryId)) {
        claimedSet.add(id as BestiaryEntryId)
      }
    }
  }
  return { kills, claimed: [...claimedSet] }
}

function parseEssenceLibrary(raw: unknown): EssenceLibraryState {
  const base = createEmptyEssenceLibrary()
  if (!isRecord(raw)) return base
  if (isRecord(raw.extracted)) {
    for (const slot of EQUIPMENT_SLOTS) {
      const list = raw.extracted[slot]
      if (!Array.isArray(list)) continue
      const seen = new Set<LegendaryPowerId>()
      for (const entry of list) {
        if (typeof entry === 'string') {
          const def = LEGENDARY_POWERS[entry as LegendaryPowerId]
          if (def && def.slot === slot) seen.add(entry as LegendaryPowerId)
        }
      }
      base.extracted[slot] = [...seen]
    }
  }
  if (isRecord(raw.inherited)) {
    for (const slot of EQUIPMENT_SLOTS) {
      const entry = raw.inherited[slot]
      if (typeof entry === 'string') {
        const def = LEGENDARY_POWERS[entry as LegendaryPowerId]
        if (def && def.slot === slot && base.extracted[slot].includes(entry as LegendaryPowerId)) {
          base.inherited[slot] = entry as LegendaryPowerId
        }
      }
    }
  }
  return base
}

function parseHelliquary(raw: unknown): HelliquaryState {
  const defaults = createHelliquaryState()
  if (!isRecord(raw)) return defaults
  const level = isNonNegativeInteger(raw.level) && raw.level >= 1
    ? Math.min(MAX_HELLIQUARY_LEVEL, raw.level)
    : defaults.level
  const scoria = isNonNegativeInteger(raw.scoria) ? Math.min(99999, raw.scoria) : defaults.scoria
  const unlockedSet = new Set<DemonicRemainId>()
  if (Array.isArray(raw.unlockedRemains)) {
    for (const id of raw.unlockedRemains) {
      if (typeof id === 'string' && DEMONIC_REMAIN_IDS.includes(id as DemonicRemainId)) {
        unlockedSet.add(id as DemonicRemainId)
      }
    }
  }
  const socketed: DemonicRemainId[] = []
  if (Array.isArray(raw.socketedRemains)) {
    for (const id of raw.socketedRemains) {
      if (
        typeof id === 'string'
        && unlockedSet.has(id as DemonicRemainId)
        && !socketed.includes(id as DemonicRemainId)
        && socketed.length < MAX_SOCKETED_REMAINS
      ) {
        socketed.push(id as DemonicRemainId)
      }
    }
  }
  return {
    level,
    scoria,
    unlockedRemains: [...unlockedSet],
    socketedRemains: socketed,
  }
}

function parseParagonTree(raw: unknown): ParagonTreeId {
  if (typeof raw === 'string' && PARAGON_TREE_IDS.includes(raw as ParagonTreeId)) {
    return raw as ParagonTreeId
  }
  return 'vanquisher'
}

function parseRenderQuality(raw: unknown): RenderQualityPreset {
  if (raw === 'low' || raw === 'balanced' || raw === 'high') return raw
  return 'balanced'
}

function parseAudioSettings(raw: unknown): AudioSettings {
  if (!isRecord(raw)) return { ...DEFAULT_AUDIO_SETTINGS }
  return {
    muted: typeof raw.muted === 'boolean' ? raw.muted : DEFAULT_AUDIO_SETTINGS.muted,
    masterVolume: clampUnit(raw.masterVolume, DEFAULT_AUDIO_SETTINGS.masterVolume),
    sfxVolume: clampUnit(raw.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
  }
}

function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.max(0, Math.min(1, value))
}

function isPlayerClassId(value: unknown): value is PlayerClassId {
  return PLAYER_CLASS_IDS.includes(value as PlayerClassId)
}

function isWithin(value: number, range: { min: number; max: number }): boolean {
  return value >= range.min && value <= range.max
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function fail(reason: string): ParseResult {
  return { ok: false, reason }
}
