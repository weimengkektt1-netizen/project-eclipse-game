import type { RandomSource } from '../loot/random'

export type BlessingRarity = 'rare' | 'epic' | 'legendary'

export type BlessingId =
  | 'thunderEdge'
  | 'poiseBreaker'
  | 'shadowCounter'
  | 'bloodFrenzy'
  | 'arcaneFlow'
  | 'immortalAegis'
  | 'godslayer'
  | 'phantomStep'
  | 'goldenGreed'

export interface BlessingDefinition {
  id: BlessingId
  zhName: string
  tag: string
  rarity: BlessingRarity
  summary: string
  detail: string
  maxHealth?: number
  damagePercent?: number
  critChance?: number
  cooldownReduction?: number
  moveSpeedPercent?: number
  lifeOnKill?: number
  immediateGold?: number
  immediateHealPct?: number
  grantFlask?: boolean
  lightningOn3rdHit?: boolean
  staggerBonusPct?: number
}

export const BLESSING_DEFINITIONS: readonly BlessingDefinition[] = [
  {
    id: 'thunderEdge',
    zhName: '雷霆剑意',
    tag: '雷系 · 追击',
    rarity: 'legendary',
    summary: '伤害 +14% · 普攻第 3 段召唤天雷劈击',
    detail: '每次终结连招时召唤一道连锁雷霆，对目标及周边敌群造成巨额雷击伤害。',
    damagePercent: 14,
    lightningOn3rdHit: true,
  },
  {
    id: 'poiseBreaker',
    zhName: '破煞重击',
    tag: '破势 · 处决',
    rarity: 'epic',
    summary: '对破招/失衡敌人额外增伤 +50% · 伤害 +12%',
    detail: '大幅放大弹反反击与破煞失衡期间的处决爆发力。',
    damagePercent: 12,
    staggerBonusPct: 50,
  },
  {
    id: 'shadowCounter',
    zhName: '影步凝锋',
    tag: '身法 · 暴击',
    rarity: 'epic',
    summary: '暴击率 +16% · 移速 +12%',
    detail: '步法如影，刀锋所至更易触发致命一击。',
    critChance: 16,
    moveSpeedPercent: 12,
  },
  {
    id: 'bloodFrenzy',
    zhName: '血沸狂潮',
    tag: '嗜血 · 续航',
    rarity: 'rare',
    summary: '暴击率 +12% · 击杀回血 +14',
    detail: '愈战愈勇，每一次斩杀都将汲取猩红生命力。',
    critChance: 12,
    lifeOnKill: 14,
  },
  {
    id: 'arcaneFlow',
    zhName: '秘法涌流',
    tag: '奥术 · 急冷',
    rarity: 'epic',
    summary: '技能冷却缩减 +20% · 伤害 +10%',
    detail: '圣所灵流贯通经脉，显著加快全套技能轮转节奏。',
    cooldownReduction: 20,
    damagePercent: 10,
  },
  {
    id: 'immortalAegis',
    zhName: '不朽圣盾',
    tag: '坚毅 · 生存',
    rarity: 'rare',
    summary: '最大生命 +60 · 立刻恢复 40% 生命并 +1 血瓶',
    detail: '获得圣所护佑，大幅提升容错率以迎战高阶首领。',
    maxHealth: 60,
    immediateHealPct: 0.4,
    grantFlask: true,
  },
  {
    id: 'godslayer',
    zhName: '弑神之刃',
    tag: '狂攻 · 巅峰',
    rarity: 'legendary',
    summary: '全部伤害 +28% · 暴击率 +8%',
    detail: '燃尽暗蚀之火铸就无匹锋芒，大幅拔高所有技能与普攻伤害。',
    damagePercent: 28,
    critChance: 8,
  },
  {
    id: 'phantomStep',
    zhName: '迅捷残影',
    tag: '灵动 · 闪避',
    rarity: 'rare',
    summary: '移动速度 +22% · 冷却缩减 +10%',
    detail: '如风穿行于弹幕与首领红圈之间，轻松触发极限闪避。',
    moveSpeedPercent: 22,
    cooldownReduction: 10,
  },
  {
    id: 'goldenGreed',
    zhName: '黄金圣契',
    tag: '财宝 · 赏金',
    rarity: 'rare',
    summary: '立即获得 120 金币 · 伤害 +12%',
    detail: '瞬间充盈行囊，方便本局结束后立刻锻造传奇宝石与强化神装。',
    immediateGold: 120,
    damagePercent: 12,
  },
]

export function getBlessingDefinition(id: BlessingId): Readonly<BlessingDefinition> {
  return BLESSING_DEFINITIONS.find((b) => b.id === id) ?? BLESSING_DEFINITIONS[0]
}

export function rollBlessingChoices(
  owned: readonly BlessingId[],
  random: RandomSource,
  count = 3,
): BlessingDefinition[] {
  const ownedSet = new Set(owned)
  const pool = BLESSING_DEFINITIONS.filter((b) => !ownedSet.has(b.id))
  const source = pool.length >= count ? [...pool] : [...BLESSING_DEFINITIONS]
  const picked: BlessingDefinition[] = []
  while (picked.length < count && source.length > 0) {
    const idx = Math.floor(random.next() * source.length)
    picked.push(source.splice(idx, 1)[0])
  }
  return picked
}

export interface RunBlessingTotals {
  maxHealth: number
  damagePercent: number
  critChance: number
  cooldownReduction: number
  moveSpeedPercent: number
  lifeOnKill: number
  lightningOn3rdHit: boolean
  staggerBonusPct: number
}

export function computeRunBlessingTotals(owned: readonly BlessingId[]): RunBlessingTotals {
  const totals: RunBlessingTotals = {
    maxHealth: 0,
    damagePercent: 0,
    critChance: 0,
    cooldownReduction: 0,
    moveSpeedPercent: 0,
    lifeOnKill: 0,
    lightningOn3rdHit: false,
    staggerBonusPct: 0,
  }
  for (const id of owned) {
    const def = getBlessingDefinition(id)
    totals.maxHealth += def.maxHealth ?? 0
    totals.damagePercent += def.damagePercent ?? 0
    totals.critChance += def.critChance ?? 0
    totals.cooldownReduction += def.cooldownReduction ?? 0
    totals.moveSpeedPercent += def.moveSpeedPercent ?? 0
    totals.lifeOnKill += def.lifeOnKill ?? 0
    totals.staggerBonusPct += def.staggerBonusPct ?? 0
    if (def.lightningOn3rdHit) totals.lightningOn3rdHit = true
  }
  return totals
}
