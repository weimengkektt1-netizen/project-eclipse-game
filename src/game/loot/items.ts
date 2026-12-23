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
  // Original 6 bases preserved at indices 0..5 for full save & test compatibility
  { id: 'notchedCleaver', name: '玄铁古剑', slot: 'weapon', minItemLevel: 1, implicit: { stat: 'attackPower', min: 3, max: 6 } },
  { id: 'emberAxe', name: '赤炎神剑', slot: 'weapon', minItemLevel: 2, implicit: { stat: 'attackPower', min: 5, max: 9 } },
  { id: 'ashenHauberk', name: '玄墨仙袍', slot: 'armor', minItemLevel: 1, implicit: { stat: 'maxHealth', min: 12, max: 20 } },
  { id: 'gloamPlate', name: '暗蚀古神甲', slot: 'armor', minItemLevel: 2, implicit: { stat: 'maxHealth', min: 20, max: 32 } },
  { id: 'cinderCharm', name: '聚灵古玉', slot: 'amulet', minItemLevel: 1, implicit: { stat: 'damagePercent', min: 3, max: 6 } },
  { id: 'sanctumSigil', name: '太虚天逆印', slot: 'amulet', minItemLevel: 3, implicit: { stat: 'damagePercent', min: 5, max: 9 } },
  // Expanded unique Blender-crafted Xianxia gear bases across all 6 biomes
  { id: 'jadeBambooSword', name: '翠岚青锋', slot: 'weapon', minItemLevel: 2, implicit: { stat: 'attackPower', min: 4, max: 8 } },
  { id: 'frostFangBlade', name: '寒髓冰刃', slot: 'weapon', minItemLevel: 4, implicit: { stat: 'attackPower', min: 6, max: 11 } },
  { id: 'soulReaperHalberd', name: '幽冥镇魂戟', slot: 'weapon', minItemLevel: 6, implicit: { stat: 'attackPower', min: 7, max: 13 } },
  { id: 'starlightGreatsword', name: '星陨重剑', slot: 'weapon', minItemLevel: 8, implicit: { stat: 'attackPower', min: 9, max: 15 } },
  { id: 'bambooCloudRobe', name: '翠岚云纹衣', slot: 'armor', minItemLevel: 2, implicit: { stat: 'maxHealth', min: 16, max: 26 } },
  { id: 'frostCrystalMail', name: '玄冰霜鳞甲', slot: 'armor', minItemLevel: 5, implicit: { stat: 'maxHealth', min: 24, max: 38 } },
  { id: 'bambooSpiritBell', name: '青竹摄魂铃', slot: 'amulet', minItemLevel: 2, implicit: { stat: 'damagePercent', min: 4, max: 8 } },
  { id: 'frostLotusTalisman', name: '寒髓冰莲珏', slot: 'amulet', minItemLevel: 5, implicit: { stat: 'damagePercent', min: 6, max: 11 } },
]

export const AFFIXES: readonly AffixDefinition[] = [
  { id: 'brutal', prefix: '破军', stat: 'attackPower', min: 2, max: 5, slots: ['weapon', 'amulet'] },
  { id: 'hale', prefix: '固元', stat: 'maxHealth', min: 8, max: 16, slots: ['weapon', 'armor', 'amulet'] },
  { id: 'savage', prefix: '戮仙', stat: 'damagePercent', min: 3, max: 7, slots: ['weapon', 'armor', 'amulet'] },
  { id: 'keen', prefix: '洞察', stat: 'critChance', min: 3, max: 7, slots: ['weapon', 'amulet'] },
  { id: 'vampiric', prefix: '噬魂', stat: 'lifeOnKill', min: 4, max: 9, slots: ['weapon', 'armor', 'amulet'] },
]

export const RARE_NAME_FIRST: readonly string[] = ['玄冥', '苍穹', '赤霄', '太虚', '斩仙', '古魔', '星陨', '血月']
export const RARE_NAME_SECOND: readonly string[] = ['剑', '印', '诀', '甲', '魄', '刃', '魂', '玺']

export const LEGENDARY_NAMES: Readonly<Record<EquipmentSlot, readonly string[]>> = {
  weapon: ['斩神古剑', '天逆青锋', '古神裂天刃', '星蚀无双剑'],
  armor: ['太虚古神袍', '玄穹镇狱甲', '化神云纹衣', '暗蚀帝君袍'],
  amulet: ['古神三星印', '天逆聚灵珠', '血月修罗佩', '星穹本源玺'],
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
