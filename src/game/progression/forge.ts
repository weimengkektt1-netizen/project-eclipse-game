import {
  AFFIXES,
  MAX_ITEM_UPGRADE_LEVEL,
  RARITY_AFFIX_COUNT,
  getItemUpgradeLevel,
  getSalvageGoldValue,
  getScaledRange,
  getUpgradeCost,
} from '../loot/items'
import type { AffixDefinition, ItemStatRoll } from '../loot/items'
import { findItem, removeItem } from '../loot/inventory'
import { randomInt } from '../loot/random'
import type { RandomSource } from '../loot/random'
import type { CharacterProfile } from '../profile/profile'
import { computeDerivedStats } from './stats'

export const REFORGE_GOLD_COST = 80

export type UpgradeResult =
  | { ok: true; newLevel: number; goldSpent: number }
  | { ok: false; reason: 'missing' | 'maxLevel' | 'insufficientGold'; cost?: number }

export type SalvageResult =
  | { ok: true; goldEarned: number; itemName: string }
  | { ok: false; reason: 'missing' | 'equipped' }

export interface BatchSalvageResult {
  count: number
  goldEarned: number
}

export type ReforgeResult =
  | { ok: true; goldSpent: number; itemName: string }
  | { ok: false; reason: 'missing' | 'invalidRarity' | 'insufficientGold'; cost?: number }

export function upgradeCharacterItem(profile: CharacterProfile, itemId: string): UpgradeResult {
  const item = findItem(profile.inventory, itemId)
  if (!item) return { ok: false, reason: 'missing' }
  const current = getItemUpgradeLevel(item)
  if (current >= MAX_ITEM_UPGRADE_LEVEL) return { ok: false, reason: 'maxLevel' }
  const cost = getUpgradeCost(item)!
  if (profile.gold < cost) return { ok: false, reason: 'insufficientGold', cost }

  profile.gold -= cost
  item.upgradeLevel = current + 1
  return { ok: true, newLevel: item.upgradeLevel, goldSpent: cost }
}

/** Salvages an unequipped bag item into Gold. Equipped items must be unequipped first. */
export function salvageBagItem(profile: CharacterProfile, itemId: string): SalvageResult {
  const removed = removeItem(profile.inventory, itemId)
  if (!removed) {
    const equipped = findItem(profile.inventory, itemId)
    return { ok: false, reason: equipped ? 'equipped' : 'missing' }
  }
  const goldEarned = getSalvageGoldValue(removed)
  profile.gold += goldEarned
  return { ok: true, goldEarned, itemName: removed.name }
}

/** Diablo Immortal style Blacksmith QoL: salvages all unequipped Common & Magic bag items at once. */
export function salvageLowRarityBagItems(profile: CharacterProfile): BatchSalvageResult {
  let count = 0
  let goldEarned = 0
  for (let i = profile.inventory.items.length - 1; i >= 0; i -= 1) {
    const item = profile.inventory.items[i]
    if (item.rarity !== 'common' && item.rarity !== 'magic') continue
    goldEarned += getSalvageGoldValue(item)
    profile.inventory.items.splice(i, 1)
    count += 1
  }
  profile.gold += goldEarned
  return { count, goldEarned }
}

/** Re-rolls all affixes on a Rare or Legendary item for 80 Gold while keeping rarity & forge tier. */
export function reforgeCharacterItem(
  profile: CharacterProfile,
  itemId: string,
  random: RandomSource,
): ReforgeResult {
  const item = findItem(profile.inventory, itemId)
  if (!item) return { ok: false, reason: 'missing' }
  if (item.rarity !== 'rare' && item.rarity !== 'legendary') {
    return { ok: false, reason: 'invalidRarity' }
  }
  if (profile.gold < REFORGE_GOLD_COST) {
    return { ok: false, reason: 'insufficientGold', cost: REFORGE_GOLD_COST }
  }

  profile.gold -= REFORGE_GOLD_COST
  const pool: AffixDefinition[] = AFFIXES.filter((affix) => affix.slots.includes(item.slot))
  const affixCount = Math.min(RARITY_AFFIX_COUNT[item.rarity], pool.length)
  const nextAffixes: ItemStatRoll[] = []
  for (let i = 0; i < affixCount; i += 1) {
    const pickIdx = Math.floor(random.next() * pool.length)
    const [affix] = pool.splice(pickIdx, 1)
    const range = getScaledRange(affix, item.itemLevel)
    nextAffixes.push({
      stat: affix.stat,
      value: randomInt(random, range.min, range.max),
      affixId: affix.id,
    })
  }
  item.affixes = nextAffixes
  return { ok: true, goldSpent: REFORGE_GOLD_COST, itemName: item.name }
}

/** Deterministic Combat Power score used in HUD and Hall of Fame leaderboard. */
export function computeHeroPowerScore(profile: Readonly<CharacterProfile>): number {
  const stats = computeDerivedStats(
    profile.progression.level,
    profile.inventory.equipment,
    profile.classId,
    profile.talents,
    profile.gems,
  )
  return stats.maxHealth
    + stats.attackPower * 6
    + stats.damagePercent * 4
    + Math.max(0, stats.critChance - 10) * 3
    + stats.lifeOnKill * 4
    + stats.cooldownReduction * 3
    + stats.moveSpeedPercent * 2
    + stats.lightningCoreRank * 20
    + stats.seepingFangRank * 16
}
