import {
  AFFIXES,
  EQUIPMENT_SLOTS,
  MAX_ITEM_UPGRADE_LEVEL,
  RARITY_AFFIX_COUNT,
  getItemStatTotals,
  getItemUpgradeLevel,
  getSalvageGoldValue,
  getScaledRange,
  getUpgradeCost,
} from '../loot/items'
import type { AffixDefinition, EquipmentSlot, ItemInstance, ItemStatRoll } from '../loot/items'
import { equipItem, findItem, removeItem } from '../loot/inventory'
import { rollItem } from '../loot/lootTable'
import { randomInt } from '../loot/random'
import type { RandomSource } from '../loot/random'
import { allocateItemId } from '../profile/profile'
import type { CharacterProfile } from '../profile/profile'
import { computeDerivedStats } from './stats'
import { getHelliquaryBonuses } from './helliquary'

export const REFORGE_GOLD_COST = 80
export const TRANSMUTE_RARE_COUNT = 3

export type TransmuteResult =
  | { ok: true; item: ItemInstance; consumedNames: string[] }
  | { ok: false; reason: 'insufficientRares'; available: number; required: number }

export type UpgradeResult =
  | { ok: true; newLevel: number; goldSpent: number }
  | { ok: false; reason: 'missing' | 'maxLevel' | 'insufficientGold'; cost?: number }

export type SalvageResult =
  | { ok: true; goldEarned: number; itemName: string }
  | { ok: false; reason: 'missing' | 'equipped' | 'locked' }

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

/** Toggles favorite lock protection on an item so it cannot be salvaged accidentally. */
export function toggleItemLock(profile: CharacterProfile, itemId: string): boolean | null {
  const item = findItem(profile.inventory, itemId)
  if (!item) return null
  item.locked = !item.locked
  if (!item.locked) delete item.locked
  return Boolean(item.locked)
}

/** Salvages an unequipped, unlocked bag item into Gold. Equipped items must be unequipped first. */
export function salvageBagItem(profile: CharacterProfile, itemId: string): SalvageResult {
  const existing = findItem(profile.inventory, itemId)
  if (!existing) return { ok: false, reason: 'missing' }
  if (existing.locked) return { ok: false, reason: 'locked' }
  const removed = removeItem(profile.inventory, itemId)
  if (!removed) {
    return { ok: false, reason: 'equipped' }
  }
  const goldEarned = getSalvageGoldValue(removed)
  profile.gold += goldEarned
  return { ok: true, goldEarned, itemName: removed.name }
}

/** Diablo Immortal style Blacksmith QoL: salvages all unequipped, unlocked Common & Magic bag items at once. */
export function salvageLowRarityBagItems(profile: CharacterProfile): BatchSalvageResult {
  let count = 0
  let goldEarned = 0
  for (let i = profile.inventory.items.length - 1; i >= 0; i -= 1) {
    const item = profile.inventory.items[i]
    if (item.locked) continue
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
  const helliquary = getHelliquaryBonuses(profile)
  const stats = computeDerivedStats(
    profile.progression.level,
    profile.inventory.equipment,
    profile.classId,
    profile.talents,
    profile.gems,
    undefined,
    profile.skillRune,
    { helliquary, paragonTree: profile.activeParagonTree },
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
    + helliquary.combatRating
}

/** Evaluates a single gear item's combat contribution (matches computeHeroPowerScore weights + Legendary bonus). */
export function scoreItemPower(item: Readonly<ItemInstance>): number {
  const totals = getItemStatTotals(item)
  const legendaryBonus = item.rarity === 'legendary' ? 42 : item.rarity === 'rare' ? 10 : 0
  return totals.maxHealth
    + totals.attackPower * 6
    + totals.damagePercent * 4
    + totals.critChance * 3
    + totals.lifeOnKill * 4
    + legendaryBonus
}

/** Diablo Immortal QoL: inspects all bag items and equips the highest-power upgrade per slot in one click. */
export function autoEquipBestGear(profile: CharacterProfile): {
  equippedCount: number
  slotsChanged: EquipmentSlot[]
} {
  const slotsChanged: EquipmentSlot[] = []
  for (const slot of EQUIPMENT_SLOTS) {
    const equipped = profile.inventory.equipment[slot]
    let bestScore = equipped ? scoreItemPower(equipped) : -1
    let bestCandidate: ItemInstance | null = null
    for (const item of profile.inventory.items) {
      if (item.slot !== slot) continue
      const score = scoreItemPower(item)
      if (score > bestScore) {
        bestScore = score
        bestCandidate = item
      }
    }
    if (bestCandidate) {
      const res = equipItem(profile.inventory, bestCandidate.id)
      if (res.ok) slotsChanged.push(slot)
    }
  }
  return { equippedCount: slotsChanged.length, slotsChanged }
}

/** Diablo Horadric Cube QoL: fuses 3 unlocked unequipped Rare items into 1 guaranteed high-ilvl Legendary! */
export function transmuteRaresToLegendary(
  profile: CharacterProfile,
  random: RandomSource,
): TransmuteResult {
  const rareIndices: number[] = []
  for (let i = 0; i < profile.inventory.items.length; i += 1) {
    const it = profile.inventory.items[i]
    if (it.rarity === 'rare' && !it.locked) rareIndices.push(i)
  }
  if (rareIndices.length < TRANSMUTE_RARE_COUNT) {
    return { ok: false, reason: 'insufficientRares', available: rareIndices.length, required: TRANSMUTE_RARE_COUNT }
  }
  // Pick the 3 lowest-power unlocked Rares so the player keeps their best Rare rolls
  rareIndices.sort((a, b) => scoreItemPower(profile.inventory.items[a]) - scoreItemPower(profile.inventory.items[b]))
  const chosen = rareIndices.slice(0, TRANSMUTE_RARE_COUNT).sort((a, b) => b - a)
  const consumedNames: string[] = []
  let maxIlvl = profile.progression.level
  for (const idx of chosen) {
    const [removed] = profile.inventory.items.splice(idx, 1)
    consumedNames.push(removed.name)
    if (removed.itemLevel > maxIlvl) maxIlvl = removed.itemLevel
  }
  const forgedIlvl = Math.min(10, Math.max(2, maxIlvl + 1))
  const legendary = rollItem('legendary', forgedIlvl, random, () => allocateItemId(profile))
  profile.inventory.items.push(legendary)
  return { ok: true, item: legendary, consumedNames }
}
