export type TalentId = 'vitality' | 'might' | 'precision' | 'siphon' | 'haste' | 'swiftness'

export type TalentRanks = Record<TalentId, number>

export const MAX_TALENT_RANK = 3

export interface TalentDefinition {
  id: TalentId
  name: string
  zhName: string
  category: 'offense' | 'defense' | 'utility'
  maxRank: number
  summaryPerRank: string
  maxHealthPerRank?: number
  attackPowerPerRank?: number
  damagePercentPerRank?: number
  critChancePerRank?: number
  lifeOnKillPerRank?: number
  cooldownReductionPerRank?: number
  moveSpeedPercentPerRank?: number
}

export const TALENT_IDS: readonly TalentId[] = [
  'vitality',
  'might',
  'precision',
  'siphon',
  'haste',
  'swiftness',
]

export const TALENT_DEFINITIONS: readonly TalentDefinition[] = [
  {
    id: 'vitality',
    name: "Titan's Vigor",
    zhName: '泰坦体魄',
    category: 'defense',
    maxRank: MAX_TALENT_RANK,
    summaryPerRank: '+15 Max Vitality',
    maxHealthPerRank: 15,
  },
  {
    id: 'might',
    name: "Executioner's Edge",
    zhName: '处刑者之锋',
    category: 'offense',
    maxRank: MAX_TALENT_RANK,
    summaryPerRank: '+4 ATK · +5% DMG',
    attackPowerPerRank: 4,
    damagePercentPerRank: 5,
  },
  {
    id: 'precision',
    name: 'Eclipse Precision',
    zhName: '暗蚀精准',
    category: 'offense',
    maxRank: MAX_TALENT_RANK,
    summaryPerRank: '+6% Crit Chance',
    critChancePerRank: 6,
  },
  {
    id: 'siphon',
    name: 'Soul Siphon',
    zhName: '灵魂虹吸',
    category: 'defense',
    maxRank: MAX_TALENT_RANK,
    summaryPerRank: '+5 Life on Kill',
    lifeOnKillPerRank: 5,
  },
  {
    id: 'haste',
    name: 'Quicksilver Mastery',
    zhName: '迅捷秘法',
    category: 'utility',
    maxRank: MAX_TALENT_RANK,
    summaryPerRank: '-10% Skill Cooldown',
    cooldownReductionPerRank: 10,
  },
  {
    id: 'swiftness',
    name: 'Fleetfoot Stride',
    zhName: '疾风步履',
    category: 'utility',
    maxRank: MAX_TALENT_RANK,
    summaryPerRank: '+8% Move Speed',
    moveSpeedPercentPerRank: 8,
  },
]

export function createEmptyTalents(): TalentRanks {
  return {
    vitality: 0,
    might: 0,
    precision: 0,
    siphon: 0,
    haste: 0,
    swiftness: 0,
  }
}

export function getSpentTalentPoints(talents?: Readonly<TalentRanks>): number {
  if (!talents) return 0
  let total = 0
  for (const id of TALENT_IDS) {
    total += Math.max(0, Math.floor(talents[id] ?? 0))
  }
  return total
}

export function getAvailableTalentPoints(level: number, talents?: Readonly<TalentRanks>): number {
  const totalEarned = Math.max(1, Math.floor(level))
  return Math.max(0, totalEarned - getSpentTalentPoints(talents))
}

export function allocateTalentPoint(
  level: number,
  talents: TalentRanks,
  talentId: TalentId,
): { ok: true; rank: number } | { ok: false; reason: 'noPoints' | 'maxRank' } {
  const current = talents[talentId] ?? 0
  if (current >= MAX_TALENT_RANK) return { ok: false, reason: 'maxRank' }
  if (getAvailableTalentPoints(level, talents) <= 0) return { ok: false, reason: 'noPoints' }
  talents[talentId] = current + 1
  return { ok: true, rank: talents[talentId] }
}

export function resetTalents(talents: TalentRanks): boolean {
  if (getSpentTalentPoints(talents) === 0) return false
  for (const id of TALENT_IDS) talents[id] = 0
  return true
}

export interface TalentStatBonuses {
  maxHealth: number
  attackPower: number
  damagePercent: number
  critChance: number
  lifeOnKill: number
  cooldownReduction: number
  moveSpeedPercent: number
}

export function computeTalentBonuses(talents?: Readonly<TalentRanks>): TalentStatBonuses {
  const result: TalentStatBonuses = {
    maxHealth: 0,
    attackPower: 0,
    damagePercent: 0,
    critChance: 0,
    lifeOnKill: 0,
    cooldownReduction: 0,
    moveSpeedPercent: 0,
  }
  if (!talents) return result
  for (const def of TALENT_DEFINITIONS) {
    const rank = Math.max(0, Math.min(def.maxRank, Math.floor(talents[def.id] ?? 0)))
    if (rank === 0) continue
    result.maxHealth += (def.maxHealthPerRank ?? 0) * rank
    result.attackPower += (def.attackPowerPerRank ?? 0) * rank
    result.damagePercent += (def.damagePercentPerRank ?? 0) * rank
    result.critChance += (def.critChancePerRank ?? 0) * rank
    result.lifeOnKill += (def.lifeOnKillPerRank ?? 0) * rank
    result.cooldownReduction += (def.cooldownReductionPerRank ?? 0) * rank
    result.moveSpeedPercent += (def.moveSpeedPercentPerRank ?? 0) * rank
  }
  return result
}
