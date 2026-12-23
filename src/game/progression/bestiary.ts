import type { CharacterProfile } from '../profile/profile'
import { grantReliquaryKeys } from './reliquary'

export type BestiaryEntryId =
  | 'ashenReaver'
  | 'ashenArcher'
  | 'ashenStalker'
  | 'ashenSentinel'
  | 'ashenReaverElite'
  | 'ashenWarden'
  | 'moltenColossus'
  | 'astralHierophant'

export const BESTIARY_IDS: readonly BestiaryEntryId[] = [
  'ashenReaver',
  'ashenArcher',
  'ashenStalker',
  'ashenSentinel',
  'ashenReaverElite',
  'ashenWarden',
  'moltenColossus',
  'astralHierophant',
]

export interface BestiaryEntryDef {
  id: BestiaryEntryId
  zhName: string
  tierTag: string
  masteryTarget: number
  rewardGold: number
  rewardKeys: number
  tacticTip: string
}

export const BESTIARY_ENTRIES: Readonly<Record<BestiaryEntryId, BestiaryEntryDef>> = {
  ashenReaver: {
    id: 'ashenReaver',
    zhName: '灰烬掠夺者',
    tierTag: '普通 · 近战',
    masteryTarget: 3,
    rewardGold: 80,
    rewardKeys: 0,
    tacticTip: '前摇挥斧瞬间向侧翼闪避，衔接范围技能与普攻连招迅速收割。',
  },
  ashenArcher: {
    id: 'ashenArcher',
    zhName: '灰烬游侠',
    tierTag: '普通 · 远程',
    masteryTarget: 3,
    rewardGold: 80,
    rewardKeys: 0,
    tacticTip: '会后撤拉开距离射击；利用突进技能贴身或侧向走位躲避箭矢。',
  },
  ashenStalker: {
    id: 'ashenStalker',
    zhName: '暗影潜伏者',
    tierTag: '普通 · 刺客',
    masteryTarget: 3,
    rewardGold: 90,
    rewardKeys: 0,
    tacticTip: '蓄力冲刺时有高速突袭，利用闪避无敌帧触发极限闪避反打。',
  },
  ashenSentinel: {
    id: 'ashenSentinel',
    zhName: '黑曜盾卫',
    tierTag: '精锐 · 重盾',
    masteryTarget: 2,
    rewardGold: 110,
    rewardKeys: 0,
    tacticTip: '正面举盾减免 50% 轻击伤害，绕至背后背刺或重技能可瞬间破盾。',
  },
  ashenReaverElite: {
    id: 'ashenReaverElite',
    zhName: '暗蚀精英',
    tierTag: '精英 · 词缀',
    masteryTarget: 1,
    rewardGold: 150,
    rewardKeys: 0,
    tacticTip: '携带灼炎/疾风/吸血/奥盾词缀；击碎奥盾可晕眩 1.8s，击杀灼炎请远离遗爆。',
  },
  ashenWarden: {
    id: 'ashenWarden',
    zhName: '灰烬守望者',
    tierTag: '一阶首领',
    masteryTarget: 1,
    rewardGold: 220,
    rewardKeys: 1,
    tacticTip: '50% 血进入二阶段召唤暗蚀禁卫并释放追踪火圈；冲锋重斩可侧向闪避规避。',
  },
  moltenColossus: {
    id: 'moltenColossus',
    zhName: '熔炉巨像',
    tierTag: '二阶首领',
    masteryTarget: 1,
    rewardGold: 260,
    rewardKeys: 1,
    tacticTip: '狂暴后挥出三道裂地火线，方向在预警出现瞬间锁定，横向闪避即可安全输出。',
  },
  astralHierophant: {
    id: 'astralHierophant',
    zhName: '星蚀大主教',
    tierTag: '三阶首领',
    masteryTarget: 1,
    rewardGold: 320,
    rewardKeys: 1,
    tacticTip: '会侧移放射星弹并用十字光束封路；切入光束象限空隙贴身压制效果最佳。',
  },
}

export interface BestiaryState {
  kills: Partial<Record<BestiaryEntryId, number>>
  claimed: BestiaryEntryId[]
}

export function createBestiaryState(): BestiaryState {
  return { kills: {}, claimed: [] }
}

export function ensureBestiaryState(profile: CharacterProfile): BestiaryState {
  if (!profile.bestiary) profile.bestiary = createBestiaryState()
  return profile.bestiary
}

export function recordBestiaryKill(profile: CharacterProfile, rawId: string): boolean {
  if (!BESTIARY_IDS.includes(rawId as BestiaryEntryId)) return false
  const id = rawId as BestiaryEntryId
  const state = ensureBestiaryState(profile)
  const prev = state.kills[id] ?? 0
  const next = prev + 1
  state.kills[id] = next
  const target = BESTIARY_ENTRIES[id].masteryTarget
  return prev < target && next >= target
}

export function countClaimableBestiary(profile: Readonly<CharacterProfile>): number {
  const state = profile.bestiary
  if (!state) return 0
  let count = 0
  for (const id of BESTIARY_IDS) {
    if (state.claimed.includes(id)) continue
    if ((state.kills[id] ?? 0) >= BESTIARY_ENTRIES[id].masteryTarget) count += 1
  }
  return count
}

export function claimBestiaryReward(
  profile: CharacterProfile,
  id: BestiaryEntryId,
): { ok: true; def: BestiaryEntryDef } | { ok: false } {
  const state = ensureBestiaryState(profile)
  const def = BESTIARY_ENTRIES[id]
  if (state.claimed.includes(id)) return { ok: false }
  if ((state.kills[id] ?? 0) < def.masteryTarget) return { ok: false }
  state.claimed.push(id)
  profile.gold += def.rewardGold
  if (def.rewardKeys > 0) grantReliquaryKeys(profile, def.rewardKeys)
  return { ok: true, def }
}
