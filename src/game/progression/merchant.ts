export type MerchantOfferId =
  | 'sanctumSpring'
  | 'crimsonElixir'
  | 'mysteryRelic'
  | 'arcaneScroll'

export interface MerchantOfferDefinition {
  id: MerchantOfferId
  zhName: string
  tag: string
  cost: number
  maxPurchases: number
  summary: string
  detail: string
}

export const MERCHANT_OFFERS: readonly MerchantOfferDefinition[] = [
  {
    id: 'sanctumSpring',
    zhName: '圣泉休整',
    tag: '营地 · 续航',
    cost: 0,
    maxPurchases: 1,
    summary: '免费恢复 65% 生命 · +1 生命血瓶',
    detail: '在踏入首领圣殿前饮下秘境圣泉，重整气血与状态。',
  },
  {
    id: 'crimsonElixir',
    zhName: '淬火战药',
    tag: '战前 · 增幅',
    cost: 80,
    maxPurchases: 1,
    summary: '本局永久 +18% 伤害 · +10% 暴击率',
    detail: '行商珍藏的赤金烈药，大幅强化首领决战的输出爆发。',
  },
  {
    id: 'arcaneScroll',
    zhName: '古卷赐福',
    tag: '肉鸽 · 构筑',
    cost: 100,
    maxPurchases: 1,
    summary: '立刻额外获得一项随机「秘境赐福」',
    detail: '研读失落圣卷，在迎战首领前补全你的流派构筑。',
  },
  {
    id: 'mysteryRelic',
    zhName: '秘境圣物匣',
    tag: '宝库 · 神装',
    cost: 120,
    maxPurchases: 1,
    summary: '立刻锻造 1 件高阶装备（40% 概率传奇）',
    detail: '启封封印圣物匣，获得高于当前等级 +1 的稀有或传奇装备。',
  },
]

export interface MerchantState {
  purchased: Record<MerchantOfferId, number>
}

export function createMerchantState(): MerchantState {
  return {
    purchased: {
      sanctumSpring: 0,
      crimsonElixir: 0,
      mysteryRelic: 0,
      arcaneScroll: 0,
    },
  }
}

export function canPurchaseOffer(
  state: Readonly<MerchantState>,
  offerId: MerchantOfferId,
  gold: number,
): { ok: true; def: MerchantOfferDefinition } | { ok: false; reason: 'soldOut' | 'insufficientGold' } {
  const def = MERCHANT_OFFERS.find((o) => o.id === offerId)
  if (!def) return { ok: false, reason: 'soldOut' }
  if ((state.purchased[offerId] ?? 0) >= def.maxPurchases) {
    return { ok: false, reason: 'soldOut' }
  }
  if (gold < def.cost) {
    return { ok: false, reason: 'insufficientGold' }
  }
  return { ok: true, def }
}

export function purchaseMerchantOffer(
  state: MerchantState,
  offerId: MerchantOfferId,
  purse: { value: number },
): { ok: true; def: MerchantOfferDefinition } | { ok: false; reason: 'soldOut' | 'insufficientGold' } {
  const check = canPurchaseOffer(state, offerId, purse.value)
  if (!check.ok) return check
  purse.value -= check.def.cost
  state.purchased[offerId] = (state.purchased[offerId] ?? 0) + 1
  return check
}

export interface MerchantRunBonuses {
  damagePercent: number
  critChance: number
}

export function computeMerchantRunBonuses(state: Readonly<MerchantState>): MerchantRunBonuses {
  const elixirs = state.purchased.crimsonElixir ?? 0
  return {
    damagePercent: elixirs * 18,
    critChance: elixirs * 10,
  }
}
