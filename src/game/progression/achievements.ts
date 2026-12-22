import type { CharacterProfile } from '../profile/profile'
import { computeHeroPowerScore } from './forge'
import { ensureReliquaryState, grantReliquaryKeys } from './reliquary'

export type AchievementId =
  | 'firstBlood'
  | 'parryMaster'
  | 'styleGod'
  | 'legendaryHunter'
  | 'riftClimber'
  | 'bloodMoonSlayer'
  | 'reliquaryPatron'
  | 'powerTitan'

export const ACHIEVEMENT_IDS: readonly AchievementId[] = [
  'firstBlood',
  'parryMaster',
  'styleGod',
  'legendaryHunter',
  'riftClimber',
  'bloodMoonSlayer',
  'reliquaryPatron',
  'powerTitan',
]

export interface AchievementDefinition {
  id: AchievementId
  zhName: string
  desc: string
  titleReward: string
  rewardGold: number
  rewardKeys: number
}

export const ACHIEVEMENTS: Readonly<Record<AchievementId, AchievementDefinition>> = {
  firstBlood: {
    id: 'firstBlood',
    zhName: '初破圣所',
    desc: '首次通关任意一阶秘境地牢',
    titleReward: '圣所行者',
    rewardGold: 150,
    rewardKeys: 1,
  },
  parryMaster: {
    id: 'parryMaster',
    zhName: '以巧破力',
    desc: '累计成功触发 5 次完美弹反',
    titleReward: '弹反宗师',
    rewardGold: 200,
    rewardKeys: 1,
  },
  styleGod: {
    id: 'styleGod',
    zhName: '行云流水',
    desc: '单场战斗连击评级达到 S 阶或以上',
    titleReward: '剑舞绝巅',
    rewardGold: 250,
    rewardKeys: 1,
  },
  legendaryHunter: {
    id: 'legendaryHunter',
    zhName: '传奇武装',
    desc: '穿戴至少 1 件橙色传奇品质装备',
    titleReward: '传奇猎手',
    rewardGold: 200,
    rewardKeys: 1,
  },
  riftClimber: {
    id: 'riftClimber',
    zhName: '裂隙远征',
    desc: '在无尽暗蚀裂隙中肃清第 3 层首领',
    titleReward: '裂隙征服者',
    rewardGold: 300,
    rewardKeys: 2,
  },
  bloodMoonSlayer: {
    id: 'bloodMoonSlayer',
    zhName: '血月试炼',
    desc: '在血月降临难度下成功通关秘境',
    titleReward: '血月屠戮者',
    rewardGold: 400,
    rewardKeys: 2,
  },
  reliquaryPatron: {
    id: 'reliquaryPatron',
    zhName: '宝库之主',
    desc: '累计开启 10 次暗蚀秘匣',
    titleReward: '秘宝大领主',
    rewardGold: 350,
    rewardKeys: 2,
  },
  powerTitan: {
    id: 'powerTitan',
    zhName: '永恒战神',
    desc: '英雄综合战力突破 450',
    titleReward: '暗蚀至尊',
    rewardGold: 500,
    rewardKeys: 2,
  },
}

export interface AchievementProgressState {
  unlocked: AchievementId[]
  claimed: AchievementId[]
  activeTitle: AchievementId | null
  totalParries: number
  bloodMoonClears: number
  peakStyleReachedS: boolean
}

export function createAchievementState(): AchievementProgressState {
  return {
    unlocked: [],
    claimed: [],
    activeTitle: null,
    totalParries: 0,
    bloodMoonClears: 0,
    peakStyleReachedS: false,
  }
}

export function ensureAchievementState(profile: CharacterProfile): AchievementProgressState {
  if (!profile.achievements) {
    profile.achievements = createAchievementState()
  }
  return profile.achievements
}

/** Evaluates all achievement conditions against live profile state and returns newly unlocked definitions. */
export function evaluateAchievements(profile: CharacterProfile): AchievementDefinition[] {
  const state = ensureAchievementState(profile)
  const rel = ensureReliquaryState(profile)
  const newlyUnlocked: AchievementDefinition[] = []

  const check = (id: AchievementId, condition: boolean): void => {
    if (!condition || state.unlocked.includes(id)) return
    state.unlocked.push(id)
    if (!state.activeTitle) state.activeTitle = id
    newlyUnlocked.push(ACHIEVEMENTS[id])
  }

  const eq = profile.inventory.equipment
  const hasLegendary = eq.weapon?.rarity === 'legendary'
    || eq.armor?.rarity === 'legendary'
    || eq.amulet?.rarity === 'legendary'

  check('firstBlood', profile.dungeon.clears >= 1)
  check('parryMaster', state.totalParries >= 5)
  check('styleGod', state.peakStyleReachedS)
  check('legendaryHunter', hasLegendary)
  check('riftClimber', (profile.dungeon.bestRiftFloor ?? 0) >= 3)
  check('bloodMoonSlayer', state.bloodMoonClears >= 1)
  check('reliquaryPatron', rel.totalOpened >= 10)
  check('powerTitan', computeHeroPowerScore(profile) >= 450)

  return newlyUnlocked
}

export function countClaimableAchievements(profile: Readonly<CharacterProfile>): number {
  const state = profile.achievements
  if (!state) return 0
  return state.unlocked.filter((id) => !state.claimed.includes(id)).length
}

export function claimAchievementReward(
  profile: CharacterProfile,
  id: AchievementId,
): { ok: true; def: AchievementDefinition } | { ok: false; reason: 'locked' | 'claimed' } {
  const state = ensureAchievementState(profile)
  if (!state.unlocked.includes(id)) return { ok: false, reason: 'locked' }
  if (state.claimed.includes(id)) return { ok: false, reason: 'claimed' }

  const def = ACHIEVEMENTS[id]
  state.claimed.push(id)
  profile.gold += def.rewardGold
  grantReliquaryKeys(profile, def.rewardKeys)
  return { ok: true, def }
}

export function equipHeroTitle(profile: CharacterProfile, id: AchievementId | null): boolean {
  const state = ensureAchievementState(profile)
  if (id === null) {
    state.activeTitle = null
    return true
  }
  if (!state.unlocked.includes(id)) return false
  state.activeTitle = id
  return true
}

export function getActiveHeroTitleText(profile: Readonly<CharacterProfile>): string | null {
  const active = profile.achievements?.activeTitle
  if (!active || !ACHIEVEMENTS[active]) return null
  return ACHIEVEMENTS[active].titleReward
}
