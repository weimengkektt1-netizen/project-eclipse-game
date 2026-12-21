import {
  MAX_ITEM_UPGRADE_LEVEL,
  getItemUpgradeLevel,
  getSalvageGoldValue,
  getUpgradeCost,
} from '../loot/items'
import { findItem, removeItem } from '../loot/inventory'
import type { CharacterProfile } from '../profile/profile'
import { computeDerivedStats } from './stats'

export type UpgradeResult =
  | { ok: true; newLevel: number; goldSpent: number }
  | { ok: false; reason: 'missing' | 'maxLevel' | 'insufficientGold'; cost?: number }

export type SalvageResult =
  | { ok: true; goldEarned: number; itemName: string }
  | { ok: false; reason: 'missing' | 'equipped' }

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

/** Deterministic Combat Power score used in HUD and Hall of Fame leaderboard. */
export function computeHeroPowerScore(profile: Readonly<CharacterProfile>): number {
  const stats = computeDerivedStats(
    profile.progression.level,
    profile.inventory.equipment,
    profile.classId,
    profile.talents,
  )
  return stats.maxHealth
    + stats.attackPower * 6
    + stats.damagePercent * 4
    + Math.max(0, stats.critChance - 10) * 3
    + stats.lifeOnKill * 4
    + stats.cooldownReduction * 3
    + stats.moveSpeedPercent * 2
}
