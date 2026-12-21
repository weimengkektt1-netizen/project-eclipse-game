import { EQUIPMENT_SLOTS, ITEM_RARITIES, RARITY_AFFIX_COUNT, getAffix, getItemBase, getScaledRange } from '../loot/items'
import type { EquipmentSlot, ItemInstance, ItemRarity, ItemStatRoll, StatKey } from '../loot/items'
import { INVENTORY_CAPACITY } from '../loot/inventory'
import { MAX_LEVEL, getMaxXp, levelForXp } from '../progression/progression'
import { DUNGEON_CHECKPOINT_ORDER, createCharacterProfile } from '../profile/profile'
import type { CharacterProfile, DungeonCheckpoint } from '../profile/profile'

/**
 * Save schema history
 * - v1: development layout (flat `character`, `inventory`, `nextItemSeq`, `dungeonClears`).
 *       Kept so the migration path is exercised and tested before any public release.
 * - v2: current. `{ schemaVersion, savedAt, profile: CharacterProfile }`.
 */
export const SAVE_SCHEMA_VERSION = 2

export interface SaveEnvelope {
  schemaVersion: typeof SAVE_SCHEMA_VERSION
  savedAt: string
  profile: CharacterProfile
}

export type ParseResult =
  | { ok: true; profile: CharacterProfile; migratedFrom: number | null }
  | { ok: false; reason: string }

export function createSaveEnvelope(profile: CharacterProfile, now = new Date()): SaveEnvelope {
  // JSON round-trip guarantees a plain, structured-clone-safe snapshot detached from live state.
  return JSON.parse(JSON.stringify({
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: now.toISOString(),
    profile,
  })) as SaveEnvelope
}

const MIGRATIONS: Readonly<Record<number, (data: Record<string, unknown>) => Record<string, unknown>>> = {
  1: migrateV1ToV2,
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

  const profile = validateProfile(data.profile)
  if (typeof profile === 'string') return fail(profile)
  return { ok: true, profile, migratedFrom: originalVersion === SAVE_SCHEMA_VERSION ? null : originalVersion }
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

export function validateProfile(raw: unknown): CharacterProfile | string {
  if (!isRecord(raw)) return 'profile is not an object'
  if (raw.classId !== 'barbarian') return 'unsupported classId'

  const progression = raw.progression
  if (!isRecord(progression)) return 'progression missing'
  const xp = progression.xp
  if (!isNonNegativeInteger(xp) || xp > getMaxXp()) return 'xp out of range'
  // Level is always derived from XP so a tampered or stale level cannot desync.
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
  // Repair rather than reject: the counter must exceed every existing ID.
  const nextItemSeq = Math.max(storedSeq, maxSeq + 1, 1)

  const dungeonRaw = isRecord(raw.dungeon) ? raw.dungeon : {}
  const checkpoint = DUNGEON_CHECKPOINT_ORDER.includes(dungeonRaw.furthestCheckpoint as DungeonCheckpoint)
    ? dungeonRaw.furthestCheckpoint as DungeonCheckpoint
    : 'none'
  const defaults = createCharacterProfile()
  const settingsRaw = isRecord(raw.settings) ? raw.settings : {}

  return {
    classId: 'barbarian',
    progression: { level, xp },
    inventory: { items, equipment },
    nextItemSeq,
    dungeon: {
      clears: isNonNegativeInteger(dungeonRaw.clears) ? dungeonRaw.clears : 0,
      defeats: isNonNegativeInteger(dungeonRaw.defeats) ? dungeonRaw.defeats : 0,
      furthestCheckpoint: checkpoint,
    },
    settings: {
      showTelemetry: typeof settingsRaw.showTelemetry === 'boolean'
        ? settingsRaw.showTelemetry
        : defaults.settings.showTelemetry,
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

  return {
    id: raw.id,
    baseId: base.id,
    slot: base.slot,
    rarity,
    itemLevel,
    name: raw.name,
    implicit,
    affixes,
  }
}

function validateRoll(raw: unknown): ItemStatRoll | string {
  if (!isRecord(raw)) return 'not an object'
  const stat = raw.stat
  if (stat !== 'attackPower' && stat !== 'maxHealth' && stat !== 'damagePercent') return 'bad stat'
  if (typeof raw.value !== 'number' || !Number.isInteger(raw.value)) return 'bad value'
  const roll: ItemStatRoll = { stat: stat as StatKey, value: raw.value }
  if (raw.affixId !== undefined) {
    if (typeof raw.affixId !== 'string') return 'bad affix id'
    roll.affixId = raw.affixId
  }
  return roll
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
