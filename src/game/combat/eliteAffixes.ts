import type { EnemyEntityState, EliteAffixId } from '../simulation/types'

export interface EliteAffixDefinition {
  id: EliteAffixId
  zhName: string
  enName: string
  desc: string
  auraHex: number
  cssColor: string
}

export const ELITE_AFFIXES: Readonly<Record<EliteAffixId, EliteAffixDefinition>> = {
  molten: {
    id: 'molten',
    zhName: '灼炎新星',
    enName: 'MOLTEN',
    desc: '阵亡时于原地引爆烈焰新星（可闪避/弹反）',
    auraHex: 0xff6228,
    cssColor: '#ff7b42',
  },
  haste: {
    id: 'haste',
    zhName: '疾风狂袭',
    enName: 'HASTE',
    desc: '移速 +22% 且攻势更加迅猛',
    auraHex: 0x3ce8d0,
    cssColor: '#56f2dc',
  },
  vampiric: {
    id: 'vampiric',
    zhName: '吸血霸体',
    enName: 'VAMPIRIC',
    desc: '命中目标回复 10% 生命，架势上限 +25%',
    auraHex: 0xe6294b,
    cssColor: '#ff4d6d',
  },
  arcaneShield: {
    id: 'arcaneShield',
    zhName: '奥术护壁',
    enName: 'ARCANE SHIELD',
    desc: '自带 28% 最大生命奥术护盾，击碎护盾立即破防倒地',
    auraHex: 0x4ca8ff,
    cssColor: '#6ec0ff',
  },
}

const AFFIX_LIST: readonly EliteAffixId[] = ['molten', 'haste', 'vampiric', 'arcaneShield']

/** Assigns a Diablo-style Elite Modifier without mutating base health.maximum. */
export function assignEliteAffix(
  enemy: EnemyEntityState,
  forcedOrRoll?: EliteAffixId | (() => number),
): EliteAffixDefinition {
  const id: EliteAffixId = typeof forcedOrRoll === 'string'
    ? forcedOrRoll
    : AFFIX_LIST[Math.floor((forcedOrRoll ? forcedOrRoll() : Math.random()) * AFFIX_LIST.length) % AFFIX_LIST.length]

  enemy.combat.eliteAffix = id
  if (id === 'vampiric' && enemy.combat.poise) {
    enemy.combat.poise.maximum = Math.round(enemy.combat.poise.maximum * 1.25)
  } else if (id === 'arcaneShield') {
    const shield = Math.max(24, Math.round(enemy.components.health.maximum * 0.28))
    enemy.combat.eliteShield = shield
    enemy.combat.eliteShieldMax = shield
  }
  return ELITE_AFFIXES[id]
}

export function getEliteAffixDef(enemy: Readonly<EnemyEntityState>): EliteAffixDefinition | null {
  return enemy.combat.eliteAffix ? ELITE_AFFIXES[enemy.combat.eliteAffix] : null
}
