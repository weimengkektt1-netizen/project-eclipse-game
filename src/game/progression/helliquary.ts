import type { DungeonId } from '../dungeon/types'
import type { CharacterProfile } from '../profile/profile'

export type DemonicRemainId =
  | 'wardenHorn'
  | 'jadeHeart'
  | 'colossusCore'
  | 'frostFang'
  | 'hierophantWing'
  | 'ancientSeal'

export const DEMONIC_REMAIN_IDS: readonly DemonicRemainId[] = [
  'wardenHorn',
  'jadeHeart',
  'colossusCore',
  'frostFang',
  'hierophantWing',
  'ancientSeal',
]

export const MAX_HELLIQUARY_LEVEL = 20
export const MAX_SOCKETED_REMAINS = 5

export interface DemonicRemainDef {
  id: DemonicRemainId
  sourceDungeon: DungeonId
  zhName: string
  zhSource: string
  combatRating: number
  attackPower: number
  maxHealth: number
  damagePercent: number
  critChance: number
  summary: string
}

export const DEMONIC_REMAINS: Readonly<Record<DemonicRemainId, DemonicRemainDef>> = {
  wardenHorn: {
    id: 'wardenHorn',
    sourceDungeon: 'gloamSanctum',
    zhName: '灰烬典狱长之角',
    zhSource: 'Lv.1 幽暗圣所 · 灰烬守望者',
    combatRating: 22,
    attackPower: 5,
    maxHealth: 18,
    damagePercent: 5,
    critChance: 1,
    summary: '+22 战力 · +5 攻击 · +5% 伤害 · +18 生命',
  },
  jadeHeart: {
    id: 'jadeHeart',
    sourceDungeon: 'bambooMists',
    zhName: '翠岚剑尊灵心',
    zhSource: 'Lv.3 幽冥竹境 · 翠岚剑尊',
    combatRating: 30,
    attackPower: 7,
    maxHealth: 22,
    damagePercent: 4,
    critChance: 3,
    summary: '+30 战力 · +7 攻击 · +3% 暴击 · +4% 伤害',
  },
  colossusCore: {
    id: 'colossusCore',
    sourceDungeon: 'cinderVault',
    zhName: '熔炉巨像炉核',
    zhSource: 'Lv.5 余烬地窖 · 熔炉巨像',
    combatRating: 38,
    attackPower: 8,
    maxHealth: 42,
    damagePercent: 6,
    critChance: 2,
    summary: '+38 战力 · +42 生命 · +8 攻击 · +6% 伤害',
  },
  frostFang: {
    id: 'frostFang',
    sourceDungeon: 'frostAbyss',
    zhName: '寒髓冰尊寒牙',
    zhSource: 'Lv.7 玄冰绝域 · 寒髓冰尊',
    combatRating: 48,
    attackPower: 11,
    maxHealth: 36,
    damagePercent: 7,
    critChance: 4,
    summary: '+48 战力 · +11 攻击 · +4% 暴击 · +7% 伤害',
  },
  hierophantWing: {
    id: 'hierophantWing',
    sourceDungeon: 'eclipseSpire',
    zhName: '星蚀大主教羽翼',
    zhSource: 'Lv.9 暗蚀尖塔 · 星蚀大主教',
    combatRating: 58,
    attackPower: 14,
    maxHealth: 48,
    damagePercent: 9,
    critChance: 4,
    summary: '+58 战力 · +14 攻击 · +9% 伤害 · +4% 暴击',
  },
  ancientSeal: {
    id: 'ancientSeal',
    sourceDungeon: 'ancientTomb',
    zhName: '问鼎古神之印',
    zhSource: 'Lv.12 古神遗迹 · 问鼎古神',
    combatRating: 75,
    attackPower: 18,
    maxHealth: 65,
    damagePercent: 12,
    critChance: 6,
    summary: '+75 战力 · +18 攻击 · +12% 伤害 · +6% 暴击',
  },
}

export interface HelliquaryState {
  level: number
  scoria: number
  unlockedRemains: DemonicRemainId[]
  socketedRemains: DemonicRemainId[]
}

export function createHelliquaryState(): HelliquaryState {
  return {
    level: 1,
    scoria: 20, // starter Scoria so player can feel Helliquary upgrade early
    unlockedRemains: [],
    socketedRemains: [],
  }
}

export function ensureHelliquaryState(profile: CharacterProfile): HelliquaryState {
  if (!profile.helliquary) {
    profile.helliquary = createHelliquaryState()
  }
  const h = profile.helliquary
  if (!Number.isInteger(h.level) || h.level < 1) h.level = 1
  if (!Number.isInteger(h.scoria) || h.scoria < 0) h.scoria = 0
  if (!Array.isArray(h.unlockedRemains)) h.unlockedRemains = []
  if (!Array.isArray(h.socketedRemains)) h.socketedRemains = []
  return h
}

export function getHelliquaryUpgradeCost(level: number): { scoria: number; gold: number } | null {
  if (level >= MAX_HELLIQUARY_LEVEL) return null
  return {
    scoria: 12 + level * 8,
    gold: 70 + level * 55,
  }
}

export function upgradeHelliquary(
  profile: CharacterProfile,
): { ok: boolean; reason?: 'max' | 'scoria' | 'gold'; newLevel?: number } {
  const h = ensureHelliquaryState(profile)
  const cost = getHelliquaryUpgradeCost(h.level)
  if (!cost) return { ok: false, reason: 'max' }
  if (h.scoria < cost.scoria) return { ok: false, reason: 'scoria' }
  if (profile.gold < cost.gold) return { ok: false, reason: 'gold' }
  h.scoria -= cost.scoria
  profile.gold -= cost.gold
  h.level += 1
  return { ok: true, newLevel: h.level }
}

export function toggleSocketDemonicRemain(
  profile: CharacterProfile,
  id: DemonicRemainId,
): { ok: boolean; socketed: boolean } {
  const h = ensureHelliquaryState(profile)
  if (!h.unlockedRemains.includes(id)) return { ok: false, socketed: false }
  const idx = h.socketedRemains.indexOf(id)
  if (idx >= 0) {
    h.socketedRemains.splice(idx, 1)
    return { ok: true, socketed: false }
  }
  if (h.socketedRemains.length >= MAX_SOCKETED_REMAINS) {
    return { ok: false, socketed: false }
  }
  h.socketedRemains.push(id)
  return { ok: true, socketed: true }
}

export function grantBossHelliquaryDrop(
  profile: CharacterProfile,
  dungeonId: DungeonId,
): { scoriaGained: number; unlockedRemain: DemonicRemainDef | null } {
  const h = ensureHelliquaryState(profile)
  const remain = Object.values(DEMONIC_REMAINS).find((r) => r.sourceDungeon === dungeonId) ?? DEMONIC_REMAINS.wardenHorn
  const scoriaGained = 16 + Math.floor(remain.combatRating * 0.35)
  h.scoria += scoriaGained
  let unlockedRemain: DemonicRemainDef | null = null
  if (!h.unlockedRemains.includes(remain.id)) {
    h.unlockedRemains.push(remain.id)
    if (h.socketedRemains.length < MAX_SOCKETED_REMAINS) {
      h.socketedRemains.push(remain.id)
    }
    unlockedRemain = remain
  }
  return { scoriaGained, unlockedRemain }
}

export interface HelliquaryBonuses {
  combatRating: number
  attackPower: number
  maxHealth: number
  damagePercent: number
  critChance: number
}

export function getHelliquaryBonuses(profile: Readonly<CharacterProfile>): HelliquaryBonuses {
  const h = profile.helliquary
  if (!h) return { combatRating: 0, attackPower: 0, maxHealth: 0, damagePercent: 0, critChance: 0 }
  const lvlBonus = Math.max(0, h.level - 1)
  let combatRating = lvlBonus * 14
  let attackPower = lvlBonus * 3
  let maxHealth = lvlBonus * 16
  let damagePercent = lvlBonus * 1.5
  let critChance = 0
  for (const id of h.socketedRemains ?? []) {
    const def = DEMONIC_REMAINS[id]
    if (!def) continue
    combatRating += def.combatRating
    attackPower += def.attackPower
    maxHealth += def.maxHealth
    damagePercent += def.damagePercent
    critChance += def.critChance
  }
  return { combatRating, attackPower, maxHealth, damagePercent, critChance }
}
