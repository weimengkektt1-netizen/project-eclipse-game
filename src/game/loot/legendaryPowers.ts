import type { EquipmentSlot, ItemInstance } from './items'
import { EQUIPMENT_SLOTS } from './items'

export type LegendaryPowerId =
  | 'moltenExecutioner'
  | 'stormreaverEdge'
  | 'aegisReflect'
  | 'undyingVigor'
  | 'eclipseSiphon'
  | 'midasCrown'

export interface LegendaryPowerDefinition {
  id: LegendaryPowerId
  slot: EquipmentSlot
  zhName: string
  summary: string
}

export const LEGENDARY_POWERS: Readonly<Record<LegendaryPowerId, LegendaryPowerDefinition>> = {
  moltenExecutioner: {
    id: 'moltenExecutioner',
    slot: 'weapon',
    zhName: '烈焰断头台',
    summary: '暴击或破煞处决时引爆 2.8m 烈焰余震，造成额外 35% 范围伤害并削韧 12 点。',
  },
  stormreaverEdge: {
    id: 'stormreaverEdge',
    slot: 'weapon',
    zhName: '唤雷之锋',
    summary: '释放任意主动技能后，下一次普攻命中召唤苍雷天降（40 点雷击范围伤害 + 减速）。',
  },
  aegisReflect: {
    id: 'aegisReflect',
    slot: 'armor',
    zhName: '荆棘圣盾',
    summary: '成功格挡或完美弹反时向周围 3.6m 爆发黄金反震波（38 点反伤）并回复 8% 最大生命。',
  },
  undyingVigor: {
    id: 'undyingVigor',
    slot: 'armor',
    zhName: '不朽血脉',
    summary: '生命低于 35% 时自动激发不朽护佑（25 秒冷却）：获得 45% 最大生命护盾与 5 秒 +25% 伤害。',
  },
  eclipseSiphon: {
    id: 'eclipseSiphon',
    slot: 'amulet',
    zhName: '暗蚀虹吸',
    summary: '触发破煞失衡或极限闪避时，立即缩短所有技能冷却 1.5 秒并获得 +15% 大招充能。',
  },
  midasCrown: {
    id: 'midasCrown',
    slot: 'amulet',
    zhName: '圣所财冠',
    summary: '精英与首领掉落金币 +35%，且局内拥有赐福或战药时额外获得 +10% 伤害。',
  },
}

const SLOT_POWER_PAIR: Readonly<Record<EquipmentSlot, readonly [LegendaryPowerId, LegendaryPowerId]>> = {
  weapon: ['moltenExecutioner', 'stormreaverEdge'],
  armor: ['aegisReflect', 'undyingVigor'],
  amulet: ['eclipseSiphon', 'midasCrown'],
}

function stableHash(input: string): number {
  let h = 0
  for (let i = 0; i < input.length; i += 1) {
    h = ((h << 5) - h + input.charCodeAt(i)) | 0
  }
  return Math.abs(h)
}

/**
 * Deterministically assigns a curated Diablo-Immortal-style Unique Passive Power
 * to every Legendary item without requiring save-schema migration.
 */
export function getLegendaryPowerForItem(item: Readonly<ItemInstance> | null | undefined): Readonly<LegendaryPowerDefinition> | null {
  if (!item || item.rarity !== 'legendary') return null
  const pair = SLOT_POWER_PAIR[item.slot]
  const pick = stableHash(`${item.name}:${item.id}`) % pair.length
  return LEGENDARY_POWERS[pair[pick]]
}

export function getActiveLegendaryPowers(
  equipment: Readonly<Record<EquipmentSlot, ItemInstance | null>>,
): Set<LegendaryPowerId> {
  const active = new Set<LegendaryPowerId>()
  for (const slot of EQUIPMENT_SLOTS) {
    const power = getLegendaryPowerForItem(equipment[slot])
    if (power) active.add(power.id)
  }
  return active
}
