import { getClassDefinition } from '../simulation/classes'
import type { PlayerClassId, PlayerEntityState } from '../simulation/types'
import { LEVEL_BONUSES } from './progression'
import { computeTalentBonuses } from './talents'
import type { TalentRanks } from './talents'
import { computeGemBonuses } from './gems'
import type { GemLoadoutState } from './gems'
import { computeEquipmentSetBonuses } from './setBonus'
import type { RunBlessingTotals } from './blessings'
import { SKILL_RUNES, isSkillRuneValidForClass } from './skillRunes'
import type { SkillRuneId } from './skillRunes'
import type { HelliquaryBonuses } from './helliquary'
import { getParagonTree } from './paragonTrees'
import type { ParagonTreeId } from './paragonTrees'
import { EQUIPMENT_SLOTS, STAT_KEYS, getItemStatTotals } from '../loot/items'
import type { EquipmentSlot, ItemInstance, StatKey } from '../loot/items'

export const BASE_CRIT_CHANCE = 10
export const MAX_CRIT_CHANCE = 75
export const CRIT_DAMAGE_MULTIPLIER = 1.65

export interface DerivedStats {
  maxHealth: number
  attackPower: number
  damagePercent: number
  damageMultiplier: number
  critChance: number
  lifeOnKill: number
  cooldownReduction: number
  moveSpeedPercent: number
  moveSpeedMultiplier: number
  lightningCoreRank: number
  seepingFangRank: number
}

export interface DerivedEndgameBonuses {
  helliquary?: Readonly<HelliquaryBonuses> | null
  paragonTree?: ParagonTreeId | null
}

/** The single derived-stat calculation: class base + level + equipped gear + talents + legendary gems + helliquary + paragon. */
export function computeDerivedStats(
  level: number,
  equipment: Readonly<Record<EquipmentSlot, ItemInstance | null>>,
  classId: PlayerClassId = 'barbarian',
  talents?: Readonly<TalentRanks>,
  gems?: Readonly<GemLoadoutState>,
  blessings?: Readonly<RunBlessingTotals>,
  skillRune?: SkillRuneId | null,
  endgame?: DerivedEndgameBonuses,
): DerivedStats {
  const levelsAboveOne = Math.max(0, level - 1)
  const totals: Record<StatKey, number> = {
    attackPower: 0,
    maxHealth: 0,
    damagePercent: 0,
    critChance: 0,
    lifeOnKill: 0,
  }
  for (const slot of EQUIPMENT_SLOTS) {
    const item = equipment[slot]
    if (!item) continue
    const itemTotals = getItemStatTotals(item)
    for (const stat of STAT_KEYS) totals[stat] += itemTotals[stat]
  }
  const talentBonuses = computeTalentBonuses(talents)
  const gemBonuses = computeGemBonuses(gems)
  const setBonuses = computeEquipmentSetBonuses(equipment).totals
  const runeBonuses = isSkillRuneValidForClass(classId, skillRune)
    ? SKILL_RUNES[skillRune].bonuses
    : {}
  const helliquary = endgame?.helliquary ?? null
  const paragon = endgame?.paragonTree ? getParagonTree(endgame.paragonTree) : null

  const damagePercent = levelsAboveOne * LEVEL_BONUSES.damagePercentPerLevel
    + totals.damagePercent
    + talentBonuses.damagePercent
    + gemBonuses.damagePercent
    + setBonuses.damagePercent
    + (blessings?.damagePercent ?? 0)
    + (runeBonuses.damagePercent ?? 0)
    + Math.round(helliquary?.damagePercent ?? 0)
    + (paragon?.damagePercentBonus ?? 0)
  const cooldownReduction = Math.min(
    50,
    talentBonuses.cooldownReduction
      + setBonuses.cooldownReduction
      + (blessings?.cooldownReduction ?? 0)
      + (runeBonuses.cooldownReduction ?? 0),
  )
  const moveSpeedPercent = talentBonuses.moveSpeedPercent
    + gemBonuses.moveSpeedPercent
    + setBonuses.moveSpeedPercent
    + (blessings?.moveSpeedPercent ?? 0)
    + (runeBonuses.moveSpeedPercent ?? 0)
  return {
    maxHealth: getClassDefinition(classId).health.maximum
      + levelsAboveOne * LEVEL_BONUSES.maxHealthPerLevel
      + totals.maxHealth
      + talentBonuses.maxHealth
      + gemBonuses.maxHealth
      + setBonuses.maxHealth
      + (blessings?.maxHealth ?? 0)
      + (runeBonuses.maxHealth ?? 0)
      + (helliquary?.maxHealth ?? 0)
      + (paragon?.maxHealthBonus ?? 0),
    attackPower: totals.attackPower
      + talentBonuses.attackPower
      + gemBonuses.attackPower
      + (helliquary?.attackPower ?? 0)
      + (paragon?.attackPowerBonus ?? 0),
    damagePercent,
    damageMultiplier: 1 + damagePercent / 100,
    critChance: Math.min(
      MAX_CRIT_CHANCE,
      BASE_CRIT_CHANCE
        + totals.critChance
        + talentBonuses.critChance
        + gemBonuses.critChance
        + setBonuses.critChance
        + (blessings?.critChance ?? 0)
        + (runeBonuses.critChance ?? 0)
        + (helliquary?.critChance ?? 0)
        + (paragon?.critChanceBonus ?? 0),
    ),
    lifeOnKill: totals.lifeOnKill
      + talentBonuses.lifeOnKill
      + gemBonuses.lifeOnKill
      + setBonuses.lifeOnKill
      + (blessings?.lifeOnKill ?? 0)
      + (runeBonuses.lifeOnKill ?? 0)
      + (paragon?.lifeOnKillBonus ?? 0),
    cooldownReduction,
    moveSpeedPercent,
    moveSpeedMultiplier: 1 + moveSpeedPercent / 100,
    lightningCoreRank: gemBonuses.lightningCoreRank,
    seepingFangRank: gemBonuses.seepingFangRank,
  }
}

/** Stat changes caused by putting `candidate` into its slot in place of the current item. */
export function compareWithEquipped(
  candidate: Readonly<ItemInstance>,
  equipped: Readonly<ItemInstance> | null,
): Record<StatKey, number> {
  const next = getItemStatTotals(candidate)
  const current = equipped
    ? getItemStatTotals(equipped)
    : { attackPower: 0, maxHealth: 0, damagePercent: 0, critChance: 0, lifeOnKill: 0 }
  return {
    attackPower: next.attackPower - current.attackPower,
    maxHealth: next.maxHealth - current.maxHealth,
    damagePercent: next.damagePercent - current.damagePercent,
    critChance: next.critChance - current.critChance,
    lifeOnKill: next.lifeOnKill - current.lifeOnKill,
  }
}

/**
 * Applies derived stats to the live player. Max-health increases also raise current health by the
 * same amount; decreases clamp. `healToFull` is used on level-up and run start.
 */
export function applyDerivedStats(
  player: PlayerEntityState,
  stats: Readonly<DerivedStats>,
  healToFull = false,
): void {
  const health = player.components.health
  const previousMax = health.maximum
  health.maximum = stats.maxHealth
  if (!health.isDead) {
    if (healToFull) health.current = health.maximum
    else if (health.maximum > previousMax) health.current += health.maximum - previousMax
    health.current = Math.max(1, Math.min(health.maximum, health.current))
  }
  player.components.stats.attackPower = stats.attackPower
  player.components.stats.damageMultiplier = stats.damageMultiplier
  player.components.stats.critChance = stats.critChance
  player.components.stats.lifeOnKill = stats.lifeOnKill
  player.components.stats.cooldownReduction = stats.cooldownReduction
  player.components.stats.moveSpeedMultiplier = stats.moveSpeedMultiplier
  player.components.stats.lightningCoreRank = stats.lightningCoreRank
  player.components.stats.seepingFangRank = stats.seepingFangRank
}

/** Estimates sustained sheet DPS incorporating class cadence, Attack Power, %Damage, Crit, CDR & gem procs. */
export function computeEstimatedDps(classId: PlayerClassId, stats: Readonly<DerivedStats>): number {
  const baseHitByClass: Readonly<Record<PlayerClassId, number>> = {
    barbarian: 24,
    wizard: 21,
    demonHunter: 18,
  }
  const swingsPerSecByClass: Readonly<Record<PlayerClassId, number>> = {
    barbarian: 1.55,
    wizard: 1.75,
    demonHunter: 2.15,
  }
  const baseHit = (baseHitByClass[classId] + stats.attackPower) * stats.damageMultiplier
  const critFactor = 1 + (stats.critChance / 100) * (CRIT_DAMAGE_MULTIPLIER - 1)
  const cdrFactor = 1 + (stats.cooldownReduction / 100) * 0.55
  const gemProcBonus = stats.lightningCoreRank * 14 + stats.seepingFangRank * 11
  return Math.round(baseHit * swingsPerSecByClass[classId] * critFactor * cdrFactor + gemProcBonus)
}

/** Estimates Effective Health (EHP) reflecting Max Vitality + sustain from Life on Kill & mobility kiting factor. */
export function computeEffectiveHealth(stats: Readonly<DerivedStats>): number {
  const sustainBonus = stats.lifeOnKill * 4
  const mobilityFactor = 1 + Math.min(0.35, stats.moveSpeedPercent / 200)
  return Math.round((stats.maxHealth + sustainBonus) * mobilityFactor)
}
