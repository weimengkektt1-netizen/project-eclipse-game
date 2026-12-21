import {
  AFFIXES,
  ITEM_BASES,
  LEGENDARY_NAMES,
  RARE_NAME_FIRST,
  RARE_NAME_SECOND,
  RARITY_AFFIX_COUNT,
  getScaledRange,
} from './items'
import type {
  AffixDefinition,
  ItemBaseDefinition,
  ItemInstance,
  ItemRarity,
  ItemStatRoll,
} from './items'
import { MAX_LEVEL } from '../progression/progression'
import type { XpSource } from '../progression/progression'
import { pickWeighted, randomInt } from './random'
import type { RandomSource } from './random'

export type LootSource = XpSource

interface LootTableEntry {
  /** Probability that this roll produces an item. */
  chance: number
  rarityWeights: Readonly<Record<ItemRarity, number>>
}

/** Each entry is an independent roll. Prototype values. */
export const LOOT_TABLES: Readonly<Record<LootSource, readonly LootTableEntry[]>> = {
  ashenReaver: [
    { chance: 0.4, rarityWeights: { common: 70, magic: 26, rare: 3, legendary: 1 } },
  ],
  ashenReaverElite: [
    { chance: 1, rarityWeights: { common: 0, magic: 70, rare: 24, legendary: 6 } },
  ],
  ashenWarden: [
    { chance: 1, rarityWeights: { common: 0, magic: 0, rare: 1, legendary: 0 } },
    { chance: 1, rarityWeights: { common: 0, magic: 50, rare: 35, legendary: 15 } },
  ],
}

export type ItemIdAllocator = () => string

export function rollLoot(
  source: LootSource,
  itemLevel: number,
  random: RandomSource,
  allocateId: ItemIdAllocator,
  legendaryBonusChance = 0,
): ItemInstance[] {
  const drops: ItemInstance[] = []
  for (const entry of LOOT_TABLES[source]) {
    if (random.next() >= entry.chance) continue
    let rarity = pickWeighted(random, entry.rarityWeights)
    if (
      legendaryBonusChance > 0
      && rarity !== 'legendary'
      && (source === 'ashenReaverElite' || source === 'ashenWarden')
      && random.next() < legendaryBonusChance
    ) {
      rarity = 'legendary'
    }
    drops.push(rollItem(rarity, itemLevel, random, allocateId))
  }
  return drops
}

export function rollItem(
  rarity: ItemRarity,
  itemLevel: number,
  random: RandomSource,
  allocateId: ItemIdAllocator,
  baseId?: string,
): ItemInstance {
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(itemLevel)))
  const eligibleBases = ITEM_BASES.filter((base) => base.minItemLevel <= level)
  const base: ItemBaseDefinition | undefined = baseId
    ? ITEM_BASES.find((candidate) => candidate.id === baseId)
    : eligibleBases[Math.floor(random.next() * eligibleBases.length)]
  if (!base) throw new Error(`Unknown or ineligible item base "${baseId ?? '(random)'}".`)

  const implicitRange = getScaledRange(base.implicit, level)
  const implicit: ItemStatRoll = {
    stat: base.implicit.stat,
    value: randomInt(random, implicitRange.min, implicitRange.max),
  }

  const pool: AffixDefinition[] = AFFIXES.filter((affix) => affix.slots.includes(base.slot))
  const affixes: ItemStatRoll[] = []
  const affixCount = Math.min(RARITY_AFFIX_COUNT[rarity], pool.length)
  for (let index = 0; index < affixCount; index += 1) {
    const pickIndex = Math.floor(random.next() * pool.length)
    const [affix] = pool.splice(pickIndex, 1)
    const range = getScaledRange(affix, level)
    affixes.push({
      stat: affix.stat,
      value: randomInt(random, range.min, range.max),
      affixId: affix.id,
    })
  }

  return {
    id: allocateId(),
    baseId: base.id,
    slot: base.slot,
    rarity,
    itemLevel: level,
    name: createItemName(base, rarity, affixes, random),
    implicit,
    affixes,
  }
}

function createItemName(
  base: ItemBaseDefinition,
  rarity: ItemRarity,
  affixes: readonly ItemStatRoll[],
  random: RandomSource,
): string {
  if (rarity === 'magic' && affixes[0]?.affixId) {
    const affix = AFFIXES.find((candidate) => candidate.id === affixes[0].affixId)
    return affix ? `${affix.prefix} ${base.name}` : base.name
  }
  if (rarity === 'rare') {
    const first = RARE_NAME_FIRST[Math.floor(random.next() * RARE_NAME_FIRST.length)]
    const second = RARE_NAME_SECOND[Math.floor(random.next() * RARE_NAME_SECOND.length)]
    return `${first} ${second}`
  }
  if (rarity === 'legendary') {
    const names = LEGENDARY_NAMES[base.slot]
    return names[Math.floor(random.next() * names.length)]
  }
  return base.name
}
