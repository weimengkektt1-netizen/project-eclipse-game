import type { PlayerClassId } from '../simulation/types'

export type SkillRuneId =
  | 'whirlwindFury'
  | 'titanBreaker'
  | 'starfallOverload'
  | 'permafrostDomain'
  | 'phantomVolley'
  | 'shadowAssassin'

export const SKILL_RUNE_IDS: readonly SkillRuneId[] = [
  'whirlwindFury',
  'titanBreaker',
  'starfallOverload',
  'permafrostDomain',
  'phantomVolley',
  'shadowAssassin',
]

export interface SkillRuneDefinition {
  id: SkillRuneId
  classId: PlayerClassId
  zhName: string
  tagline: string
  summary: string
  accentHex: string
  bonuses: {
    damagePercent?: number
    critChance?: number
    cooldownReduction?: number
    moveSpeedPercent?: number
    maxHealth?: number
    lifeOnKill?: number
  }
}

export const SKILL_RUNES: Readonly<Record<SkillRuneId, SkillRuneDefinition>> = {
  whirlwindFury: {
    id: 'whirlwindFury',
    classId: 'barbarian',
    zhName: '狂战嗜血符文',
    tagline: '暴击收割流',
    summary: '暴击率 +8% · 击杀回血 +8 · 攻伐节奏拉满',
    accentHex: '#ff7a38',
    bonuses: { critChance: 8, lifeOnKill: 8, damagePercent: 6 },
  },
  titanBreaker: {
    id: 'titanBreaker',
    classId: 'barbarian',
    zhName: '泰坦震岳符文',
    tagline: '重甲破煞流',
    summary: '最大生命 +35 · 伤害加成 +14% · 稳扎稳打硬撼首领',
    accentHex: '#f5c252',
    bonuses: { maxHealth: 35, damagePercent: 14 },
  },
  starfallOverload: {
    id: 'starfallOverload',
    classId: 'wizard',
    zhName: '陨星超载符文',
    tagline: '极速爆发流',
    summary: '伤害加成 +15% · 冷却缩减 +10% · 技能倾泻不停',
    accentHex: '#70d2ff',
    bonuses: { damagePercent: 15, cooldownReduction: 10 },
  },
  permafrostDomain: {
    id: 'permafrostDomain',
    classId: 'wizard',
    zhName: '永冬秘盾符文',
    tagline: '生存控场流',
    summary: '最大生命 +30 · 冷却缩减 +8% · 暴击率 +6%',
    accentHex: '#96b4ff',
    bonuses: { maxHealth: 30, cooldownReduction: 8, critChance: 6 },
  },
  phantomVolley: {
    id: 'phantomVolley',
    classId: 'demonHunter',
    zhName: '追猎箭雨符文',
    tagline: '风筝暴射流',
    summary: '暴击率 +10% · 移动速度 +10% · 远程拉扯制霸全场',
    accentHex: '#ffaa42',
    bonuses: { critChance: 10, moveSpeedPercent: 10 },
  },
  shadowAssassin: {
    id: 'shadowAssassin',
    classId: 'demonHunter',
    zhName: '暗影刺客符文',
    tagline: '极速暗杀流',
    summary: '伤害加成 +12% · 冷却缩减 +10% · 击杀回血 +6',
    accentHex: '#d278ff',
    bonuses: { damagePercent: 12, cooldownReduction: 10, lifeOnKill: 6 },
  },
}

export function getSkillRunesForClass(classId: PlayerClassId): readonly SkillRuneDefinition[] {
  return SKILL_RUNE_IDS
    .map((id) => SKILL_RUNES[id])
    .filter((rune) => rune.classId === classId)
}

export function isSkillRuneValidForClass(classId: PlayerClassId, runeId: SkillRuneId | null | undefined): runeId is SkillRuneId {
  if (!runeId || !SKILL_RUNES[runeId]) return false
  return SKILL_RUNES[runeId].classId === classId
}
