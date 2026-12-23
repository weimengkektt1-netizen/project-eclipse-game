export type ParagonTreeId = 'vanquisher' | 'survivor' | 'treasureHunter'

export const PARAGON_TREE_IDS: readonly ParagonTreeId[] = [
  'vanquisher',
  'survivor',
  'treasureHunter',
]

export interface ParagonTreeDef {
  id: ParagonTreeId
  zhName: string
  enName: string
  accentHex: string
  summary: string
  attackPowerBonus: number
  damagePercentBonus: number
  critChanceBonus: number
  maxHealthBonus: number
  lifeOnKillBonus: number
  goldMultiplier: number
  xpMultiplier: number
  legendaryBonusChance: number
}

export const PARAGON_TREES: Readonly<Record<ParagonTreeId, ParagonTreeDef>> = {
  vanquisher: {
    id: 'vanquisher',
    zhName: '征服者巅峰',
    enName: 'VANQUISHER',
    accentHex: '#ff6e42',
    summary: '+12% 全伤害 · +6% 暴击率 · +8 基础攻击（极致割草与首领爆发）',
    attackPowerBonus: 8,
    damagePercentBonus: 12,
    critChanceBonus: 6,
    maxHealthBonus: 0,
    lifeOnKillBonus: 0,
    goldMultiplier: 1,
    xpMultiplier: 1,
    legendaryBonusChance: 0,
  },
  survivor: {
    id: 'survivor',
    zhName: '生存者巅峰',
    enName: 'SURVIVOR',
    accentHex: '#4ef0b8',
    summary: '+65 最大生命 · +12 击杀回血 · +4% 全伤害（高层裂隙与血月稳健生存）',
    attackPowerBonus: 0,
    damagePercentBonus: 4,
    critChanceBonus: 0,
    maxHealthBonus: 65,
    lifeOnKillBonus: 12,
    goldMultiplier: 1,
    xpMultiplier: 1,
    legendaryBonusChance: 0,
  },
  treasureHunter: {
    id: 'treasureHunter',
    zhName: '寻宝者巅峰',
    enName: 'TREASURE HUNTER',
    accentHex: '#ffcf54',
    summary: '+35% 金币 · +25% 经验 · +12% 传奇掉率（纯正暗黑不朽刷宝专精）',
    attackPowerBonus: 0,
    damagePercentBonus: 0,
    critChanceBonus: 2,
    maxHealthBonus: 15,
    lifeOnKillBonus: 0,
    goldMultiplier: 1.35,
    xpMultiplier: 1.25,
    legendaryBonusChance: 0.12,
  },
}

export function getParagonTree(id: ParagonTreeId | null | undefined): ParagonTreeDef {
  if (id && id in PARAGON_TREES) return PARAGON_TREES[id]
  return PARAGON_TREES.vanquisher
}
