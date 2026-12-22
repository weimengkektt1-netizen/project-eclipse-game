export type StyleRankLetter = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS'

export interface StyleRankInfo {
  rank: StyleRankLetter
  zhTitle: string
  rewardBonusPct: number
  tierProgress: number
  colorHex: string
}

export interface StyleRankState {
  score: number
  comboHits: number
  idleSeconds: number
  peakRank: StyleRankLetter
}

interface RankTierSpec {
  rank: StyleRankLetter
  minScore: number
  nextScore: number
  zhTitle: string
  rewardBonusPct: number
  colorHex: string
}

const RANK_TIERS: readonly RankTierSpec[] = [
  { rank: 'D', minScore: 0, nextScore: 20, zhTitle: '初试锋芒', rewardBonusPct: 0, colorHex: '#b8c0cc' },
  { rank: 'C', minScore: 20, nextScore: 45, zhTitle: '剑意初成', rewardBonusPct: 5, colorHex: '#7cc8ff' },
  { rank: 'B', minScore: 45, nextScore: 75, zhTitle: '势如破竹', rewardBonusPct: 10, colorHex: '#68e6a8' },
  { rank: 'A', minScore: 75, nextScore: 110, zhTitle: '剑气凌霄', rewardBonusPct: 15, colorHex: '#ffd85c' },
  { rank: 'S', minScore: 110, nextScore: 150, zhTitle: '逆天伐仙', rewardBonusPct: 20, colorHex: '#ff9e3b' },
  { rank: 'SS', minScore: 150, nextScore: 200, zhTitle: '古神降世', rewardBonusPct: 25, colorHex: '#ff5e48' },
  { rank: 'SSS', minScore: 200, nextScore: 240, zhTitle: '问鼎苍穹', rewardBonusPct: 30, colorHex: '#ffe678' },
]

const RANK_ORDER: Readonly<Record<StyleRankLetter, number>> = {
  D: 0,
  C: 1,
  B: 2,
  A: 3,
  S: 4,
  SS: 5,
  SSS: 6,
}

export function createStyleRankState(): StyleRankState {
  return { score: 0, comboHits: 0, idleSeconds: 0, peakRank: 'D' }
}

export function resetStyleRankState(state: StyleRankState): void {
  state.score = 0
  state.comboHits = 0
  state.idleSeconds = 0
  state.peakRank = 'D'
}

export function addStyleScore(state: StyleRankState, points: number, countHit = true): StyleRankInfo {
  state.score = Math.min(240, state.score + Math.max(0, points))
  if (countHit) state.comboHits += 1
  state.idleSeconds = 0
  const info = getStyleRankInfo(state)
  if (RANK_ORDER[info.rank] > RANK_ORDER[state.peakRank]) {
    state.peakRank = info.rank
  }
  return info
}

export function penalizeStyleScore(state: StyleRankState, penalty = 28): StyleRankInfo {
  state.score = Math.max(0, state.score - Math.max(0, penalty))
  state.comboHits = Math.floor(state.comboHits * 0.5)
  return getStyleRankInfo(state)
}

export function updateStyleRank(state: StyleRankState, deltaSeconds: number): void {
  const delta = Math.max(0, deltaSeconds)
  if (state.score <= 0) return
  state.idleSeconds += delta
  if (state.idleSeconds > 3.2) {
    const decayRate = state.score > 110 ? 22 : 14
    state.score = Math.max(0, state.score - decayRate * delta)
    if (state.score === 0) state.comboHits = 0
  }
}

export function getStyleRankInfo(state: Readonly<StyleRankState>): StyleRankInfo {
  let matched = RANK_TIERS[0]
  for (const tier of RANK_TIERS) {
    if (state.score >= tier.minScore) matched = tier
  }
  const span = Math.max(1, matched.nextScore - matched.minScore)
  const tierProgress = Math.max(0, Math.min(1, (state.score - matched.minScore) / span))
  return {
    rank: matched.rank,
    zhTitle: matched.zhTitle,
    rewardBonusPct: matched.rewardBonusPct,
    tierProgress,
    colorHex: matched.colorHex,
  }
}
