import { addItem } from '../loot/inventory'
import { getSalvageGoldValue } from '../loot/items'
import type { ItemInstance } from '../loot/items'
import { rollItem } from '../loot/lootTable'
import type { RandomSource } from '../loot/random'
import type { CharacterProfile } from '../profile/profile'
import { rollRandomLegendaryGem } from './gems'
import type { LegendaryGemInstance } from './gems'

export type HeroTransmogId = 'default' | 'solarPaladin' | 'voidSovereign' | 'bloodEmperor'

export const HERO_TRANSMOG_IDS: readonly HeroTransmogId[] = [
  'default',
  'solarPaladin',
  'voidSovereign',
  'bloodEmperor',
]

export interface HeroTransmogDefinition {
  id: HeroTransmogId
  zhName: string
  subtitle: string
  accentHex: number
  secondaryHex: number
  capeTintHex: number
  cssColor: string
}

export const HERO_TRANSMOGS: Readonly<Record<HeroTransmogId, HeroTransmogDefinition>> = {
  default: {
    id: 'default',
    zhName: '圣所原貌',
    subtitle: '初始征战武装',
    accentHex: 0xffc85a,
    secondaryHex: 0xffe49c,
    capeTintHex: 0x8f242e,
    cssColor: '#e8c47a',
  },
  solarPaladin: {
    id: 'solarPaladin',
    zhName: '圣焰金辉',
    subtitle: '炽天使光环 · 金白圣光刃气',
    accentHex: 0xffe178,
    secondaryHex: 0xfff6d2,
    capeTintHex: 0xf4c452,
    cssColor: '#ffe078',
  },
  voidSovereign: {
    id: 'voidSovereign',
    zhName: '虚空星蚀',
    subtitle: '星穹紫焰光环 · 暗蚀幻紫刃气',
    accentHex: 0xb672ff,
    secondaryHex: 0x70e4ff,
    capeTintHex: 0x6230a8,
    cssColor: '#c48eff',
  },
  bloodEmperor: {
    id: 'bloodEmperor',
    zhName: '血月君王',
    subtitle: '猩红血月光环 · 炽血炼狱刃气',
    accentHex: 0xff3b52,
    secondaryHex: 0xff9442,
    capeTintHex: 0xa81228,
    cssColor: '#ff5c70',
  },
}

export interface ReliquaryState {
  keys: number
  pityCounter: number
  totalOpened: number
  unlockedTransmogs: HeroTransmogId[]
  activeTransmog: HeroTransmogId
}

export const RELIQUARY_GOLD_COST_1 = 180
export const RELIQUARY_GOLD_COST_10 = 1600
export const RELIQUARY_PITY_CAP = 10

export function createReliquaryState(): ReliquaryState {
  return {
    keys: 1,
    pityCounter: 0,
    totalOpened: 0,
    unlockedTransmogs: ['default'],
    activeTransmog: 'default',
  }
}

export function ensureReliquaryState(profile: CharacterProfile): ReliquaryState {
  if (!profile.reliquary) {
    profile.reliquary = createReliquaryState()
  }
  if (!profile.reliquary.unlockedTransmogs.includes('default')) {
    profile.reliquary.unlockedTransmogs.unshift('default')
  }
  return profile.reliquary
}

export function grantReliquaryKeys(profile: CharacterProfile, amount: number): number {
  const state = ensureReliquaryState(profile)
  const add = Math.max(0, Math.floor(amount))
  state.keys += add
  return state.keys
}

export function selectHeroTransmog(profile: CharacterProfile, id: HeroTransmogId): boolean {
  const state = ensureReliquaryState(profile)
  if (!state.unlockedTransmogs.includes(id)) return false
  state.activeTransmog = id
  return true
}

export type ReliquaryPullReward =
  | {
    kind: 'item'
    rarity: 'rare' | 'legendary'
    item: ItemInstance
    autoSalvagedGold?: number
  }
  | {
    kind: 'gem'
    rarity: 'legendary'
    gem: LegendaryGemInstance
  }
  | {
    kind: 'transmog'
    rarity: 'legendary'
    transmogId: HeroTransmogId
    duplicateGold?: number
  }
  | {
    kind: 'gold'
    rarity: 'rare'
    amount: number
  }

export type ReliquaryOpenResult =
  | {
    ok: true
    rewards: ReliquaryPullReward[]
    usedCurrency: 'keys' | 'gold'
    cost: number
  }
  | {
    ok: false
    reason: 'insufficientKeys' | 'insufficientGold'
  }

const PREMIUM_TRANSMOGS: readonly HeroTransmogId[] = ['solarPaladin', 'voidSovereign', 'bloodEmperor']

export function openReliquaryPulls(
  profile: CharacterProfile,
  count: 1 | 10,
  currency: 'keys' | 'gold',
  random: RandomSource,
  allocateId: () => string,
): ReliquaryOpenResult {
  const state = ensureReliquaryState(profile)
  const goldCost = count === 10 ? RELIQUARY_GOLD_COST_10 : RELIQUARY_GOLD_COST_1

  if (currency === 'keys') {
    if (state.keys < count) return { ok: false, reason: 'insufficientKeys' }
    state.keys -= count
  } else {
    if (profile.gold < goldCost) return { ok: false, reason: 'insufficientGold' }
    profile.gold -= goldCost
  }

  const rewards: ReliquaryPullReward[] = []
  const itemLevel = Math.min(10, Math.max(2, profile.progression.level + 1))

  for (let i = 0; i < count; i += 1) {
    state.totalOpened += 1
    state.pityCounter += 1
    const isPity = state.pityCounter >= RELIQUARY_PITY_CAP
    const roll = random.next()

    if (isPity || roll < 0.22) {
      // Legendary Tier! Reset pity counter
      state.pityCounter = 0
      const subRoll = random.next()
      const lockedTransmogs = PREMIUM_TRANSMOGS.filter((id) => !state.unlockedTransmogs.includes(id))

      if (lockedTransmogs.length > 0 && subRoll < 0.24) {
        const picked = lockedTransmogs[Math.floor(random.next() * lockedTransmogs.length)]
        state.unlockedTransmogs.push(picked)
        rewards.push({ kind: 'transmog', rarity: 'legendary', transmogId: picked })
      } else if (subRoll < 0.6) {
        const gem = rollRandomLegendaryGem(profile.gems, random)
        profile.gems.stash.push(gem)
        rewards.push({ kind: 'gem', rarity: 'legendary', gem })
      } else {
        const item = rollItem('legendary', itemLevel, random, allocateId)
        const stored = addItem(profile.inventory, item).ok
        if (stored) {
          rewards.push({ kind: 'item', rarity: 'legendary', item })
        } else {
          const salvage = getSalvageGoldValue(item) + 120
          profile.gold += salvage
          rewards.push({ kind: 'item', rarity: 'legendary', item, autoSalvagedGold: salvage })
        }
      }
    } else if (roll < 0.66) {
      // High-level Rare Equipment
      const item = rollItem('rare', itemLevel, random, allocateId)
      const stored = addItem(profile.inventory, item).ok
      if (stored) {
        rewards.push({ kind: 'item', rarity: 'rare', item })
      } else {
        const salvage = getSalvageGoldValue(item) + 45
        profile.gold += salvage
        rewards.push({ kind: 'item', rarity: 'rare', item, autoSalvagedGold: salvage })
      }
    } else {
      // Sanctum Gold Jackpot
      const amount = 220 + Math.floor(random.next() * 241)
      profile.gold += amount
      rewards.push({ kind: 'gold', rarity: 'rare', amount })
    }
  }

  return {
    ok: true,
    rewards,
    usedCurrency: currency,
    cost: currency === 'keys' ? count : goldCost,
  }
}
