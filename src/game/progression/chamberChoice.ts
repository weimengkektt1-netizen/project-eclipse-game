export type ChamberOathId = 'bloodTrial' | 'sanctumOath' | 'greedVault'

export interface ChamberOathDefinition {
  id: ChamberOathId
  zhName: string
  portalTag: string
  tone: 'crimson' | 'emerald' | 'gold'
  riskText: string
  rewardText: string
  detail: string
  spawnsSentinelEscort?: boolean
  bonusEliteGold?: number
  bonusEliteDrop?: boolean
  immediateGold?: number
  immediateHealPct?: number
  grantFlask?: boolean
  frenzySeconds?: number
  eliteGemChanceBonus?: number
  hostileDamageMultiplier?: number
}

export const CHAMBER_OATHS: readonly ChamberOathDefinition[] = [
  {
    id: 'bloodTrial',
    zhName: '血斗试炼 · 精英双煞',
    portalTag: '猩红战门 · 高危高赏',
    tone: 'crimson',
    riskText: '精英房额外出现 1 名「黑曜盾卫」护航（正面减伤 50%，需弹反或背刺破盾）',
    rewardText: '通关精英房必得 +120 金币 + 1 件高阶稀有/传奇装备（35% 传奇）',
    detail: '正面硬撼圣所重装护卫，换取足以改写本局命运的高阶神装。',
    spawnsSentinelEscort: true,
    bonusEliteGold: 120,
    bonusEliteDrop: true,
  },
  {
    id: 'sanctumOath',
    zhName: '圣泉祈愿 · 狂热赐福',
    portalTag: '翡翠圣门 · 稳健续航',
    tone: 'emerald',
    riskText: '标准精英战，无额外词缀风险',
    rewardText: '立刻恢复 50% 生命 +1 血瓶，并获得 20 秒圣所狂热（+35% 伤害 · +25% 移速）',
    detail: '汲取圣泉神佑，以巅峰状态与狂热爆发速推守望者长廊。',
    immediateHealPct: 0.5,
    grantFlask: true,
    frenzySeconds: 20,
  },
  {
    id: 'greedVault',
    zhName: '贪婪魔库 · 宝石狂潮',
    portalTag: '鎏金财门 · 富贵险求',
    tone: 'gold',
    riskText: '本局后续敌人伤害临时 +15%',
    rewardText: '立刻获得 +150 金币，且精英击杀传奇宝石掉率飙升至 75%！',
    detail: '开启禁忌金库契约，用更高风险换取海量金币与传奇宝石爆率。',
    immediateGold: 150,
    eliteGemChanceBonus: 0.53,
    hostileDamageMultiplier: 1.15,
  },
]

export function getChamberOath(id: ChamberOathId): Readonly<ChamberOathDefinition> {
  return CHAMBER_OATHS.find((c) => c.id === id) ?? CHAMBER_OATHS[0]
}
