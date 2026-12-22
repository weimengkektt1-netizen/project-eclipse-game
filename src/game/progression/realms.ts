export interface CultivationRealm {
  readonly id: string
  readonly name: string
  readonly stage: string
  readonly minLevel: number
  readonly color: string
  readonly auraHex: number
}

export const CULTIVATION_REALMS: readonly CultivationRealm[] = [
  { id: 'qiCondensation', name: '炼气期', stage: '引气入体', minLevel: 1, color: '#9eb8d8', auraHex: 0x8cb8e8 },
  { id: 'foundation', name: '筑基期', stage: '道台初成', minLevel: 2, color: '#6ec4ff', auraHex: 0x5cb8ff },
  { id: 'coreFormation', name: '结丹期', stage: '金丹大道', minLevel: 3, color: '#5ee8c8', auraHex: 0x4ce0bc },
  { id: 'nascentSoul', name: '元婴期', stage: '极境初显', minLevel: 4, color: '#f2ca6b', auraHex: 0xf0c252 },
  { id: 'soulFormation', name: '化神期', stage: '意境圆满', minLevel: 6, color: '#ff9d52', auraHex: 0xff8c38 },
  { id: 'yinYang', name: '婴变期', stage: '逆天问仙', minLevel: 8, color: '#c682ff', auraHex: 0xb86eff },
  { id: 'ascendant', name: '问鼎期', stage: '破界封尊', minLevel: 10, color: '#ff6482', auraHex: 0xff4e72 },
  { id: 'ancientGod', name: '古神之境', stage: '三星古神', minLevel: 13, color: '#ffe57a', auraHex: 0xffdc64 },
]

export function getCultivationRealm(level: number): CultivationRealm {
  const safeLevel = Math.max(1, Math.floor(level))
  let current = CULTIVATION_REALMS[0]
  for (const realm of CULTIVATION_REALMS) {
    if (safeLevel >= realm.minLevel) current = realm
  }
  return current
}

export function didRealmAdvance(previousLevel: number, nextLevel: number): CultivationRealm | null {
  const prev = getCultivationRealm(previousLevel)
  const next = getCultivationRealm(nextLevel)
  return next.id !== prev.id ? next : null
}
