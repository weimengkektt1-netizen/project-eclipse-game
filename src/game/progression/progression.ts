/**
 * Stage 6 character progression. Pure data + functions: no DOM, Three.js, or storage.
 * Numeric values are prototype defaults sized for the single Gloam Sanctum route
 * (one full clear = 365 XP, roughly level 3 after the first clear).
 */

export const MAX_LEVEL = 10

/** Cumulative XP needed to *reach* each level. Index 0 = level 1. */
export const LEVEL_XP_THRESHOLDS: readonly number[] = [
  0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200,
]

export type XpSource = 'ashenReaver' | 'ashenReaverElite' | 'ashenWarden'

export const XP_REWARDS: Readonly<Record<XpSource, number>> = {
  ashenReaver: 25,
  ashenReaverElite: 70,
  ashenWarden: 220,
}

export const LEVEL_BONUSES = {
  maxHealthPerLevel: 10,
  damagePercentPerLevel: 4,
} as const

export interface ProgressionState {
  level: number
  /** Total cumulative XP. Capped at the max-level threshold. */
  xp: number
}

export interface XpGrantResult {
  granted: number
  previousLevel: number
  level: number
  levelsGained: number
}

export function createProgressionState(): ProgressionState {
  return { level: 1, xp: 0 }
}

export function getMaxXp(): number {
  return LEVEL_XP_THRESHOLDS[MAX_LEVEL - 1]
}

export function levelForXp(xp: number): number {
  if (!Number.isFinite(xp) || xp <= 0) return 1
  let level = 1
  for (let index = 1; index < LEVEL_XP_THRESHOLDS.length; index += 1) {
    if (xp >= LEVEL_XP_THRESHOLDS[index]) level = index + 1
    else break
  }
  return Math.min(MAX_LEVEL, level)
}

export function grantXp(state: ProgressionState, amount: number): XpGrantResult {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new RangeError('XP must be a finite non-negative number.')
  }
  const previousLevel = state.level
  const before = state.xp
  state.xp = Math.min(getMaxXp(), Math.floor(state.xp + amount))
  state.level = levelForXp(state.xp)
  return {
    granted: state.xp - before,
    previousLevel,
    level: state.level,
    levelsGained: state.level - previousLevel,
  }
}

export interface XpProgress {
  /** XP earned inside the current level. */
  current: number
  /** XP span of the current level; 0 at max level. */
  required: number
  fraction: number
  isMaxLevel: boolean
}

export function getXpProgress(state: Readonly<ProgressionState>): XpProgress {
  if (state.level >= MAX_LEVEL) {
    return { current: 0, required: 0, fraction: 1, isMaxLevel: true }
  }
  const floor = LEVEL_XP_THRESHOLDS[state.level - 1]
  const ceiling = LEVEL_XP_THRESHOLDS[state.level]
  const required = ceiling - floor
  const current = Math.max(0, state.xp - floor)
  return {
    current,
    required,
    fraction: Math.min(1, current / required),
    isMaxLevel: false,
  }
}
