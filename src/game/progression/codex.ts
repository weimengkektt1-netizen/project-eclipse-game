export interface CodexTierDefinition {
  tier: number
  requiredPoints: number
  title: string
  rewardGold: number
  grantsLegendaryItem: boolean
  grantsGem: boolean
  summary: string
}

export const CODEX_POINTS_PER_TIER = 100
export const MAX_CODEX_TIER = 10

export const CODEX_TIERS: readonly CodexTierDefinition[] = [
  { tier: 1, requiredPoints: 100, title: '圣所初启', rewardGold: 150, grantsLegendaryItem: false, grantsGem: false, summary: '+150 金币' },
  { tier: 2, requiredPoints: 200, title: '宝石觉醒', rewardGold: 0, grantsLegendaryItem: false, grantsGem: true, summary: '+1 随机传奇宝石' },
  { tier: 3, requiredPoints: 300, title: '黄金宝匣', rewardGold: 220, grantsLegendaryItem: false, grantsGem: false, summary: '+220 金币' },
  { tier: 4, requiredPoints: 400, title: '传奇神装', rewardGold: 0, grantsLegendaryItem: true, grantsGem: false, summary: '必得传奇装备' },
  { tier: 5, requiredPoints: 500, title: '星辉宝石', rewardGold: 0, grantsLegendaryItem: false, grantsGem: true, summary: '+1 随机传奇宝石' },
  { tier: 6, requiredPoints: 600, title: '皇家金库', rewardGold: 350, grantsLegendaryItem: false, grantsGem: false, summary: '+350 金币' },
  { tier: 7, requiredPoints: 700, title: '不朽秘宝', rewardGold: 0, grantsLegendaryItem: true, grantsGem: false, summary: '必得传奇装备' },
  { tier: 8, requiredPoints: 800, title: '神圣共鸣', rewardGold: 0, grantsLegendaryItem: false, grantsGem: true, summary: '+1 随机传奇宝石' },
  { tier: 9, requiredPoints: 900, title: '暗蚀赏金', rewardGold: 500, grantsLegendaryItem: false, grantsGem: false, summary: '+500 金币' },
  { tier: 10, requiredPoints: 1000, title: '不朽终极圣匣', rewardGold: 600, grantsLegendaryItem: true, grantsGem: true, summary: '+600 金币 · 传奇装备 · 传奇宝石' },
]

export interface CodexPassState {
  points: number
  claimedTiers: number[]
}

export function createCodexPassState(): CodexPassState {
  return { points: 0, claimedTiers: [] }
}

export function getCodexRank(points: number): number {
  return Math.min(MAX_CODEX_TIER, Math.floor(Math.max(0, points) / CODEX_POINTS_PER_TIER))
}

/** Adds Battle Pass points and returns any newly unlocked tier numbers. */
export function addCodexPoints(state: CodexPassState, amount: number): number[] {
  const safe = Math.max(0, Math.floor(amount))
  if (safe <= 0) return []
  const prevRank = getCodexRank(state.points)
  state.points = Math.min(MAX_CODEX_TIER * CODEX_POINTS_PER_TIER, state.points + safe)
  const nextRank = getCodexRank(state.points)
  const unlocked: number[] = []
  for (let tier = prevRank + 1; tier <= nextRank; tier += 1) {
    unlocked.push(tier)
  }
  return unlocked
}

export function countClaimableCodexTiers(state?: Readonly<CodexPassState>): number {
  if (!state) return 0
  const rank = getCodexRank(state.points)
  let count = 0
  for (let tier = 1; tier <= rank; tier += 1) {
    if (!state.claimedTiers.includes(tier)) count += 1
  }
  return count
}

export function claimCodexTier(
  state: CodexPassState,
  tier: number,
): { ok: true; def: CodexTierDefinition } | { ok: false; reason: 'invalid' | 'locked' | 'claimed' } {
  const def = CODEX_TIERS.find((t) => t.tier === tier)
  if (!def) return { ok: false, reason: 'invalid' }
  if (state.claimedTiers.includes(tier)) return { ok: false, reason: 'claimed' }
  if (state.points < def.requiredPoints) return { ok: false, reason: 'locked' }
  state.claimedTiers.push(tier)
  state.claimedTiers.sort((a, b) => a - b)
  return { ok: true, def }
}
