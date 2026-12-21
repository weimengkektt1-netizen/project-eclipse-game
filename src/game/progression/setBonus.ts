import { EQUIPMENT_SLOTS } from '../loot/items'
import type { EquipmentSlot, ItemInstance } from '../loot/items'

export interface SetBonusTier {
  id: 'oath2' | 'sovereign3' | 'eclipseLegend3'
  zhName: string
  requirementLabel: string
  summary: string
  active: boolean
  maxHealth: number
  damagePercent: number
  critChance: number
  cooldownReduction: number
  lifeOnKill: number
  moveSpeedPercent: number
}

export interface EquipmentSetSummary {
  highRarityCount: number
  legendaryCount: number
  tiers: SetBonusTier[]
  totals: {
    maxHealth: number
    damagePercent: number
    critChance: number
    cooldownReduction: number
    lifeOnKill: number
    moveSpeedPercent: number
  }
}

/**
 * Computes Diablo Immortal-style Equipment Resonance Set Bonuses
 * based on equipped Rare/Legendary pieces across Weapon, Armor, and Amulet.
 */
export function computeEquipmentSetBonuses(
  equipment: Readonly<Record<EquipmentSlot, ItemInstance | null>>,
): EquipmentSetSummary {
  let highRarityCount = 0
  let legendaryCount = 0
  for (const slot of EQUIPMENT_SLOTS) {
    const item = equipment[slot]
    if (!item) continue
    if (item.rarity === 'rare' || item.rarity === 'legendary') highRarityCount += 1
    if (item.rarity === 'legendary') legendaryCount += 1
  }

  const tiers: SetBonusTier[] = [
    {
      id: 'oath2',
      zhName: '圣蚀誓约 (2件)',
      requirementLabel: '穿戴 2 件稀有/传奇装备',
      summary: '暴击率 +8% · 最大生命 +35',
      active: highRarityCount >= 2,
      maxHealth: 35,
      damagePercent: 0,
      critChance: 8,
      cooldownReduction: 0,
      lifeOnKill: 0,
      moveSpeedPercent: 0,
    },
    {
      id: 'sovereign3',
      zhName: '不朽霸主 (3件)',
      requirementLabel: '穿戴 3 件稀有/传奇装备',
      summary: '伤害 +18% · 冷却缩减 +10% · 击杀回血 +8',
      active: highRarityCount >= 3,
      maxHealth: 0,
      damagePercent: 18,
      critChance: 0,
      cooldownReduction: 10,
      lifeOnKill: 8,
      moveSpeedPercent: 0,
    },
    {
      id: 'eclipseLegend3',
      zhName: '暗蚀神装 (3传奇)',
      requirementLabel: '全身 3 件均为传奇装备',
      summary: '伤害 +15% · 移速 +10%',
      active: legendaryCount >= 3,
      maxHealth: 0,
      damagePercent: 15,
      critChance: 0,
      cooldownReduction: 0,
      lifeOnKill: 0,
      moveSpeedPercent: 10,
    },
  ]

  const totals = {
    maxHealth: 0,
    damagePercent: 0,
    critChance: 0,
    cooldownReduction: 0,
    lifeOnKill: 0,
    moveSpeedPercent: 0,
  }
  for (const tier of tiers) {
    if (!tier.active) continue
    totals.maxHealth += tier.maxHealth
    totals.damagePercent += tier.damagePercent
    totals.critChance += tier.critChance
    totals.cooldownReduction += tier.cooldownReduction
    totals.lifeOnKill += tier.lifeOnKill
    totals.moveSpeedPercent += tier.moveSpeedPercent
  }

  return { highRarityCount, legendaryCount, tiers, totals }
}
