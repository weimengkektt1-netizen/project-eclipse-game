export interface KillStreakState {
  count: number
  timerRemaining: number
  maxTimer: number
  bestStreak: number
}

export interface KillStreakPayout {
  count: number
  tierLabel: string
  bonusXp: number
  bonusGold: number
}

export const KILL_STREAK_WINDOW_SECONDS = 4.5

export function createKillStreakState(): KillStreakState {
  return {
    count: 0,
    timerRemaining: 0,
    maxTimer: KILL_STREAK_WINDOW_SECONDS,
    bestStreak: 0,
  }
}

export function resetKillStreakState(state: KillStreakState): void {
  state.count = 0
  state.timerRemaining = 0
}

export function getKillStreakTierLabel(count: number): string {
  if (count >= 12) return 'GODLIKE'
  if (count >= 8) return 'UNSTOPPABLE'
  if (count >= 5) return 'MASSACRE'
  if (count >= 3) return 'KILL STREAK'
  return ''
}

export function registerKillStreak(state: KillStreakState): number {
  state.count += 1
  state.timerRemaining = state.maxTimer
  if (state.count > state.bestStreak) state.bestStreak = state.count
  return state.count
}

export function updateKillStreak(
  state: KillStreakState,
  deltaSeconds: number,
): KillStreakPayout | null {
  if (state.count === 0) return null
  state.timerRemaining = Math.max(0, state.timerRemaining - Math.max(0, deltaSeconds))
  if (state.timerRemaining > 0) return null
  return flushKillStreak(state)
}

export function flushKillStreak(state: KillStreakState): KillStreakPayout | null {
  const count = state.count
  state.count = 0
  state.timerRemaining = 0
  if (count < 3) return null
  return {
    count,
    tierLabel: getKillStreakTierLabel(count),
    bonusXp: count * 14,
    bonusGold: count * 8,
  }
}
