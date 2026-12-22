import { addItem } from '../loot/inventory'
import { rollItem } from '../loot/lootTable'
import { getSalvageGoldValue } from '../loot/items'
import type { EquipmentSlot, ItemInstance } from '../loot/items'
import type { RandomSource } from '../loot/random'
import { allocateItemId } from '../profile/profile'
import type { CharacterProfile } from '../profile/profile'
import { rollRandomLegendaryGem, LEGENDARY_GEMS } from './gems'
import type { LegendaryGemInstance } from './gems'
import { grantReliquaryKeys } from './reliquary'

export interface DailyTrialState {
  /** Number of days already claimed in the current 7-day cycle (0..7). */
  claimedDays: number
  /** Local calendar date string "YYYY-MM-DD" of the most recent claim. */
  lastClaimDate: string | null
}

export interface DailyTrialRewardDef {
  day: number
  zhTitle: string
  summary: string
  gold: number
  keys: number
  grantsGem?: boolean
  legendarySlot?: EquipmentSlot
}

export const DAILY_TRIAL_DAYS: readonly DailyTrialRewardDef[] = [
  { day: 1, zhTitle: '初入圣所', summary: '+250 金币 · +1 秘钥', gold: 250, keys: 1 },
  { day: 2, zhTitle: '共鸣启迪', summary: '+1 传奇宝石', gold: 0, keys: 0, grantsGem: true },
  { day: 3, zhTitle: '余烬补给', summary: '+500 金币 · +1 秘钥', gold: 500, keys: 1 },
  { day: 4, zhTitle: '传奇锋芒', summary: '必得高阶传奇武器', gold: 0, keys: 0, legendarySlot: 'weapon' },
  { day: 5, zhTitle: '暗蚀密钥', summary: '+800 金币 · +2 秘钥', gold: 800, keys: 2 },
  { day: 6, zhTitle: '星辰瑰宝', summary: '+1 传奇宝石 · +600 金币', gold: 600, keys: 0, grantsGem: true },
  { day: 7, zhTitle: '至尊封赏', summary: '+3 秘钥 · 必得传奇护甲', gold: 0, keys: 3, legendarySlot: 'armor' },
]

export function createDailyTrialState(): DailyTrialState {
  return { claimedDays: 0, lastClaimDate: null }
}

export function ensureDailyTrialState(profile: CharacterProfile): DailyTrialState {
  if (!profile.dailyTrial) profile.dailyTrial = createDailyTrialState()
  return profile.dailyTrial
}

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function canClaimDailyTrial(
  state: Readonly<DailyTrialState> | undefined,
  todayKey: string = getLocalDateKey(),
): boolean {
  const claimedDays = state?.claimedDays ?? 0
  if (claimedDays >= DAILY_TRIAL_DAYS.length) return false
  return state?.lastClaimDate !== todayKey
}

export interface DailyTrialClaimResult {
  ok: true
  def: DailyTrialRewardDef
  goldEarned: number
  keysEarned: number
  gem?: LegendaryGemInstance
  item?: ItemInstance
  itemAutoSalvagedGold?: number
  detailText: string
}

export function claimDailyTrialReward(
  profile: CharacterProfile,
  random: RandomSource,
  todayKey: string = getLocalDateKey(),
): DailyTrialClaimResult | { ok: false; reason: 'alreadyClaimed' | 'completed' } {
  const state = ensureDailyTrialState(profile)
  if (state.claimedDays >= DAILY_TRIAL_DAYS.length) {
    return { ok: false, reason: 'completed' }
  }
  if (state.lastClaimDate === todayKey) {
    return { ok: false, reason: 'alreadyClaimed' }
  }

  const def = DAILY_TRIAL_DAYS[state.claimedDays]
  state.claimedDays += 1
  state.lastClaimDate = todayKey

  let goldEarned = def.gold
  if (goldEarned > 0) profile.gold += goldEarned
  if (def.keys > 0) grantReliquaryKeys(profile, def.keys)

  const parts: string[] = []
  if (def.gold > 0) parts.push(`+${def.gold} 金币`)
  if (def.keys > 0) parts.push(`+${def.keys} 暗蚀秘钥`)

  let gem: LegendaryGemInstance | undefined
  if (def.grantsGem) {
    gem = rollRandomLegendaryGem(profile.gems, random)
    profile.gems.stash.push(gem)
    parts.push(`传奇宝石「${LEGENDARY_GEMS[gem.gemId].zhName}」`)
  }

  let item: ItemInstance | undefined
  let itemAutoSalvagedGold: number | undefined
  if (def.legendarySlot) {
    const ilvl = Math.min(10, Math.max(2, profile.progression.level + 1))
    // Roll until matching slot (max 12 tries, fallback deterministic)
    let candidate = rollItem('legendary', ilvl, random, () => allocateItemId(profile))
    for (let i = 0; i < 12 && candidate.slot !== def.legendarySlot; i += 1) {
      candidate = rollItem('legendary', ilvl, random, () => allocateItemId(profile))
    }
    item = candidate
    const added = addItem(profile.inventory, candidate)
    if (added.ok) {
      parts.push(`传奇「${candidate.name}」`)
    } else {
      const salv = getSalvageGoldValue(candidate)
      profile.gold += salv
      goldEarned += salv
      itemAutoSalvagedGold = salv
      parts.push(`行囊已满，自动分解为 +${salv} 金币`)
    }
  }

  return {
    ok: true,
    def,
    goldEarned,
    keysEarned: def.keys,
    gem,
    item,
    itemAutoSalvagedGold,
    detailText: parts.join(' · '),
  }
}
