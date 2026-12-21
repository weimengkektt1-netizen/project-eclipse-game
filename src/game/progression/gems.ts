import type { EquipmentSlot } from '../loot/items'
import type { RandomSource } from '../loot/random'

export type LegendaryGemId = 'bloodJade' | 'lightningCore' | 'seepingFang' | 'phoenixAshes'

export const MAX_GEM_RANK = 5
export const GEM_CRAFT_COST = 120

export interface LegendaryGemDefinition {
  id: LegendaryGemId
  name: string
  zhName: string
  colorHex: string
  accentHex: string
  summaryPerRank: string
  effectSummary: string
  maxHealthPerRank?: number
  attackPowerPerRank?: number
  damagePercentPerRank?: number
  critChancePerRank?: number
  lifeOnKillPerRank?: number
  moveSpeedPercentPerRank?: number
}

export const LEGENDARY_GEM_IDS: readonly LegendaryGemId[] = [
  'bloodJade',
  'lightningCore',
  'seepingFang',
  'phoenixAshes',
]

export const LEGENDARY_GEMS: Readonly<Record<LegendaryGemId, LegendaryGemDefinition>> = {
  bloodJade: {
    id: 'bloodJade',
    name: 'Blood-Soaked Jade',
    zhName: '染血翡翠',
    colorHex: '#3fd488',
    accentHex: '#a3ffce',
    summaryPerRank: '伤害 +6% · 移速 +5%',
    effectSummary: '全面提升所有伤害与战场机动速度。',
    damagePercentPerRank: 6,
    moveSpeedPercentPerRank: 5,
  },
  lightningCore: {
    id: 'lightningCore',
    name: 'Lightning Core',
    zhName: '闪电核心',
    colorHex: '#5cb8ff',
    accentHex: '#d4f1ff',
    summaryPerRank: '暴击率 +5%',
    effectSummary: '每第 4 次命中释放连锁闪电，造成 26 × 阶数 范围雷击伤害。',
    critChancePerRank: 5,
  },
  seepingFang: {
    id: 'seepingFang',
    name: 'Seeping Fang',
    zhName: '蚀骨毒牙',
    colorHex: '#a6e048',
    accentHex: '#e3ff9c',
    summaryPerRank: '攻击 +5 · 伤害 +4%',
    effectSummary: '为每次攻击附着腐蚀剧毒，额外造成 8% × 阶数 伤害。',
    attackPowerPerRank: 5,
    damagePercentPerRank: 4,
  },
  phoenixAshes: {
    id: 'phoenixAshes',
    name: 'Phoenix Ashes',
    zhName: '凤凰灰烬',
    colorHex: '#ff8a3d',
    accentHex: '#ffd699',
    summaryPerRank: '最大生命 +24 · 击杀回血 +5',
    effectSummary: '强化生命上限，并在每次击杀敌人时汲取生命恢复。',
    maxHealthPerRank: 24,
    lifeOnKillPerRank: 5,
  },
}

export interface LegendaryGemInstance {
  uid: string
  gemId: LegendaryGemId
  rank: number
}

export interface GemLoadoutState {
  socketed: Record<EquipmentSlot, LegendaryGemInstance | null>
  stash: LegendaryGemInstance[]
  nextGemSeq: number
}

export function createEmptyGemLoadout(): GemLoadoutState {
  return {
    socketed: { weapon: null, armor: null, amulet: null },
    stash: [],
    nextGemSeq: 1,
  }
}

export function getGemUpgradeCost(gem: Readonly<LegendaryGemInstance>): number | null {
  if (gem.rank >= MAX_GEM_RANK) return null
  return 90 * gem.rank
}

export function rollRandomLegendaryGem(
  loadout: GemLoadoutState,
  random: RandomSource,
): LegendaryGemInstance {
  const gemId = LEGENDARY_GEM_IDS[Math.floor(random.next() * LEGENDARY_GEM_IDS.length)]
  const instance: LegendaryGemInstance = {
    uid: `gem-${loadout.nextGemSeq}`,
    gemId,
    rank: 1,
  }
  loadout.nextGemSeq += 1
  return instance
}

export function craftLegendaryGem(
  gold: { value: number },
  loadout: GemLoadoutState,
  random: RandomSource,
): { ok: true; gem: LegendaryGemInstance; cost: number } | { ok: false; reason: 'insufficientGold'; cost: number } {
  if (gold.value < GEM_CRAFT_COST) {
    return { ok: false, reason: 'insufficientGold', cost: GEM_CRAFT_COST }
  }
  gold.value -= GEM_CRAFT_COST
  const gem = rollRandomLegendaryGem(loadout, random)
  loadout.stash.push(gem)
  return { ok: true, gem, cost: GEM_CRAFT_COST }
}

export function socketGem(
  loadout: GemLoadoutState,
  uid: string,
  slot: EquipmentSlot,
): { ok: true; gem: LegendaryGemInstance } | { ok: false; reason: 'missing' } {
  const idx = loadout.stash.findIndex((g) => g.uid === uid)
  if (idx < 0) return { ok: false, reason: 'missing' }
  const [gem] = loadout.stash.splice(idx, 1)
  const previous = loadout.socketed[slot]
  if (previous) loadout.stash.push(previous)
  loadout.socketed[slot] = gem
  return { ok: true, gem }
}

export function unsocketGem(
  loadout: GemLoadoutState,
  slot: EquipmentSlot,
): LegendaryGemInstance | null {
  const existing = loadout.socketed[slot]
  if (!existing) return null
  loadout.socketed[slot] = null
  loadout.stash.push(existing)
  return existing
}

export function findGem(loadout: Readonly<GemLoadoutState>, uid: string): LegendaryGemInstance | null {
  for (const slot of ['weapon', 'armor', 'amulet'] as const) {
    if (loadout.socketed[slot]?.uid === uid) return loadout.socketed[slot]
  }
  return loadout.stash.find((g) => g.uid === uid) ?? null
}

export function upgradeLegendaryGem(
  gold: { value: number },
  loadout: GemLoadoutState,
  uid: string,
): { ok: true; gem: LegendaryGemInstance; goldSpent: number }
  | { ok: false; reason: 'missing' | 'maxRank' | 'insufficientGold'; cost?: number } {
  const gem = findGem(loadout, uid)
  if (!gem) return { ok: false, reason: 'missing' }
  const cost = getGemUpgradeCost(gem)
  if (cost === null) return { ok: false, reason: 'maxRank' }
  if (gold.value < cost) return { ok: false, reason: 'insufficientGold', cost }
  gold.value -= cost
  gem.rank += 1
  return { ok: true, gem, goldSpent: cost }
}

export interface GemStatBonuses {
  maxHealth: number
  attackPower: number
  damagePercent: number
  critChance: number
  lifeOnKill: number
  moveSpeedPercent: number
  lightningCoreRank: number
  seepingFangRank: number
}

export function getTotalGemRank(loadout?: Readonly<GemLoadoutState>): number {
  if (!loadout) return 0
  let sum = 0
  for (const slot of ['weapon', 'armor', 'amulet'] as const) {
    const gem = loadout.socketed[slot]
    if (gem) sum += Math.max(1, Math.min(MAX_GEM_RANK, Math.floor(gem.rank)))
  }
  return sum
}

export function computeGemBonuses(loadout?: Readonly<GemLoadoutState>): GemStatBonuses {
  const totals: GemStatBonuses = {
    maxHealth: 0,
    attackPower: 0,
    damagePercent: 0,
    critChance: 0,
    lifeOnKill: 0,
    moveSpeedPercent: 0,
    lightningCoreRank: 0,
    seepingFangRank: 0,
  }
  if (!loadout) return totals
  for (const slot of ['weapon', 'armor', 'amulet'] as const) {
    const gem = loadout.socketed[slot]
    if (!gem) continue
    const def = LEGENDARY_GEMS[gem.gemId]
    if (!def) continue
    const rank = Math.max(1, Math.min(MAX_GEM_RANK, Math.floor(gem.rank)))
    totals.maxHealth += (def.maxHealthPerRank ?? 0) * rank
    totals.attackPower += (def.attackPowerPerRank ?? 0) * rank
    totals.damagePercent += (def.damagePercentPerRank ?? 0) * rank
    totals.critChance += (def.critChancePerRank ?? 0) * rank
    totals.lifeOnKill += (def.lifeOnKillPerRank ?? 0) * rank
    totals.moveSpeedPercent += (def.moveSpeedPercentPerRank ?? 0) * rank
    if (gem.gemId === 'lightningCore') totals.lightningCoreRank += rank
    if (gem.gemId === 'seepingFang') totals.seepingFangRank += rank
  }
  return totals
}
