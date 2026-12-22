/**
 * Item definitions and instances. Item rules are independent of pickup visuals and UI.
 * All names are original to PROJECT ECLIPSE.
 */

export type EquipmentSlot = 'weapon' | 'armor' | 'amulet'
export type ItemRarity = 'common' | 'magic' | 'rare' | 'legendary'
export type StatKey = 'attackPower' | 'maxHealth' | 'damagePercent' | 'critChance' | 'lifeOnKill'

export const EQUIPMENT_SLOTS: readonly EquipmentSlot[] = ['weapon', 'armor', 'amulet']
export const ITEM_RARITIES: readonly ItemRarity[] = ['common', 'magic', 'rare', 'legendary']
export const STAT_KEYS: readonly StatKey[] = ['attackPower', 'maxHealth', 'damagePercent', 'critChance', 'lifeOnKill']

export const STAT_LABELS: Readonly<Record<StatKey, string>> = {
  attackPower: 'Attack Power',
  maxHealth: 'Max Vitality',
  damagePercent: 'Damage',
  critChance: 'Crit Chance',
  lifeOnKill: 'Life on Kill',
}

export const SLOT_LABELS: Readonly<Record<EquipmentSlot, string>> = {
  weapon: 'Weapon',
  armor: 'Armor',
  amulet: 'Amulet',
}

export const RARITY_AFFIX_COUNT: Readonly<Record<ItemRarity, number>> = {
  common: 0,
  magic: 1,
  rare: 2,
  legendary: 3,
}

export interface StatRange {
  stat: StatKey
  min: number
  max: number
}

export interface ItemBaseDefinition {
  id: string
  name: string
  slot: EquipmentSlot
  /** Lowest item level at which this base can drop. */
  minItemLevel: number
  implicit: StatRange
}

export interface AffixDefinition extends StatRange {
  id: string
  /** Word used for magic-item names, e.g. "Brutal Notched Cleaver". */
  prefix: string
  /** Slots this affix may roll on. */
  slots: readonly EquipmentSlot[]
}

export const ITEM_BASES: readonly ItemBaseDefinition[] = [
  { id: 'notchedCleaver', name: 'Notched Cleaver', slot: 'weapon', minItemLevel: 1, implicit: { stat: 'attackPower', min: 3, max: 6 } },
  { id: 'emberAxe', name: 'Ember Axe', slot: 'weapon', minItemLevel: 2, implicit: { stat: 'attackPower', min: 5, max: 9 } },
  { id: 'ashenHauberk', name: 'Ashen Hauberk', slot: 'armor', minItemLevel: 1, implicit: { stat: 'maxHealth', min: 12, max: 20 } },
  { id: 'gloamPlate', name: 'Gloam Plate', slot: 'armor', minItemLevel: 2, implicit: { stat: 'maxHealth', min: 20, max: 32 } },
  { id: 'cinderCharm', name: 'Cinder Charm', slot: 'amulet', minItemLevel: 1, implicit: { stat: 'damagePercent', min: 3, max: 6 } },
  { id: 'sanctumSigil', name: 'Sanctum Sigil', slot: 'amulet', minItemLevel: 3, implicit: { stat: 'damagePercent', min: 5, max: 9 } },
]

export const AFFIXES: readonly AffixDefinition[] = [
  { id: 'brutal', prefix: 'Brutal', stat: 'attackPower', min: 2, max: 5, slots: ['weapon', 'amulet'] },
  { id: 'hale', prefix: 'Hale', stat: 'maxHealth', min: 8, max: 16, slots: ['weapon', 'armor', 'amulet'] },
  { id: 'savage', prefix: 'Savage', stat: 'damagePercent', min: 3, max: 7, slots: ['weapon', 'armor', 'amulet'] },
  { id: 'keen', prefix: 'Keen', stat: 'critChance', min: 3, max: 7, slots: ['weapon', 'amulet'] },
  { id: 'vampiric', prefix: 'Leeching', stat: 'lifeOnKill', min: 4, max: 9, slots: ['weapon', 'armor', 'amulet'] },
]

export const RARE_NAME_FIRST: readonly string[] = ['Dusk', 'Grave', 'Ember', 'Hollow', 'Iron', 'Cinder', 'Gloam', 'Ash']
export const RARE_NAME_SECOND: readonly string[] = ['Bite', 'Oath', 'Thorn', 'Ward', 'Howl', 'Brand', 'Veil', 'Fang']

export const LEGENDARY_NAMES: Readonly<Record<EquipmentSlot, readonly string[]>> = {
  weapon: ['Eclipse Sovereign', 'Ashen Reckoning', 'Cinderheart Fang', 'Duskbringer'],
  armor: ['Soulfire Bulwark', "Warden's Aegis", 'Hollow Crownplate', 'Obsidian Shroud'],
  amulet: ['Heart of the Eclipse', 'Nightfall Crest', 'Bloodmoon Sigil', 'Ashen Reliquary'],
}

export interface ItemStatRoll {
  stat: StatKey
  value: number
  /** Present on affix rolls; absent on the base implicit. */
  affixId?: string
}

export const MAX_ITEM_UPGRADE_LEVEL = 5
export const UPGRADE_BONUS_PER_LEVEL = 0.15

export interface ItemInstance {
  /** Unique per character profile, e.g. "itm-42". */
  id: string
  baseId: string
  slot: EquipmentSlot
  rarity: ItemRarity
  itemLevel: number
  /** Blacksmith enhancement tier (0..5). Each tier adds +15% to item stats. */
  upgradeLevel?: number
  /** Player-toggled favorite lock preventing accidental individual or batch salvage. */
  locked?: boolean
  name: string
  implicit: ItemStatRoll
  affixes: ItemStatRoll[]
}

export function getItemBase(id: string): ItemBaseDefinition | undefined {
  return ITEM_BASES.find((base) => base.id === id)
}

export function getAffix(id: string): AffixDefinition | undefined {
  return AFFIXES.find((affix) => affix.id === id)
}

/** Range multiplier for rolls at a given item level (+15% per level above 1). */
export function getItemLevelScale(itemLevel: number): number {
  return 1 + 0.15 * (Math.max(1, itemLevel) - 1)
}

export function getScaledRange(range: Readonly<StatRange>, itemLevel: number): { min: number; max: number } {
  const scale = getItemLevelScale(itemLevel)
  return {
    min: Math.round(range.min * scale),
    max: Math.round(range.max * scale),
  }
}

export function getItemUpgradeLevel(item: Readonly<ItemInstance>): number {
  return Math.max(0, Math.min(MAX_ITEM_UPGRADE_LEVEL, item.upgradeLevel ?? 0))
}

export function getItemDisplayName(item: Readonly<ItemInstance>): string {
  const level = getItemUpgradeLevel(item)
  return level > 0 ? `${item.name} +${level}` : item.name
}

export function getUpgradeCost(item: Readonly<ItemInstance>): number | null {
  const level = getItemUpgradeLevel(item)
  if (level >= MAX_ITEM_UPGRADE_LEVEL) return null
  return 50 * (level + 1)
}

export function getSalvageGoldValue(item: Readonly<ItemInstance>): number {
  const baseByRarity: Readonly<Record<ItemRarity, number>> = {
    common: 15 + item.itemLevel * 5,
    magic: 35 + item.itemLevel * 10,
    rare: 75 + item.itemLevel * 18,
    legendary: 160 + item.itemLevel * 32,
  }
  return baseByRarity[item.rarity] + getItemUpgradeLevel(item) * 25
}

export function getItemStatTotals(item: Readonly<ItemInstance>): Record<StatKey, number> {
  const totals: Record<StatKey, number> = {
    attackPower: 0,
    maxHealth: 0,
    damagePercent: 0,
    critChance: 0,
    lifeOnKill: 0,
  }
  const mult = 1 + UPGRADE_BONUS_PER_LEVEL * getItemUpgradeLevel(item)
  totals[item.implicit.stat] += Math.round(item.implicit.value * mult)
  for (const affix of item.affixes) {
    totals[affix.stat] += Math.round(affix.value * mult)
  }
  return totals
}

export function formatStat(stat: StatKey, value: number): string {
  const sign = value >= 0 ? '+' : '−'
  const magnitude = Math.abs(value)
  return stat === 'damagePercent' || stat === 'critChance'
    ? `${sign}${magnitude}% ${STAT_LABELS[stat]}`
    : `${sign}${magnitude} ${STAT_LABELS[stat]}`
}
