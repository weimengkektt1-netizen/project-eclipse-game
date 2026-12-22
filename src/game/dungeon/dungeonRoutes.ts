import type { EnemyType } from '../simulation/types'
import type { DungeonId, DungeonPhase } from './types'

export interface DungeonAtmosphere {
  background: number
  fog: number
  fogDensity: number
  hemiSky: number
  hemiGround: number
  keyLight: number
  shrineGlow: number
}

export interface DungeonRouteDefinition {
  id: DungeonId
  tier: 1 | 2 | 3
  name: string
  zhName: string
  subtitle: string
  zhSubtitle: string
  bossName: string
  zhBossName: string
  recommendedLevel: number
  normalSpawns: ReadonlyArray<{ readonly x: number; readonly z: number; readonly type?: EnemyType }>
  enemyHealthMultiplier: number
  bossHealthMultiplier: number
  damageMultiplier: number
  xpMultiplier: number
  bonusItemLevel: number
  bossGuaranteedRares: number
  bossGuaranteedLegendaries?: number
  rooms: Readonly<Record<DungeonPhase, string>>
  zhRooms: Readonly<Record<DungeonPhase, string>>
  atmosphere: DungeonAtmosphere
}

export const DUNGEON_IDS: readonly DungeonId[] = ['gloamSanctum', 'cinderVault', 'eclipseSpire']

export const DUNGEON_ROUTES: Readonly<Record<DungeonId, DungeonRouteDefinition>> = {
  gloamSanctum: {
    id: 'gloamSanctum',
    tier: 1,
    name: 'THE GLOAM SANCTUM',
    zhName: '幽暗圣所',
    subtitle: 'TIER I · ASHEN WARDEN DUNGEON',
    zhSubtitle: '一阶秘境 · 灰烬守望者试炼',
    bossName: 'ASHEN WARDEN',
    zhBossName: '灰烬守望者',
    recommendedLevel: 1,
    normalSpawns: [
      { x: -1.65, z: 3.5, type: 'ashenReaver' },
      { x: 0.15, z: 2.75, type: 'ashenArcher' },
      { x: 1.8, z: 3.6, type: 'ashenStalker' },
    ],
    enemyHealthMultiplier: 1,
    bossHealthMultiplier: 1,
    damageMultiplier: 1,
    xpMultiplier: 1,
    bonusItemLevel: 0,
    bossGuaranteedRares: 1,
    rooms: {
      entrance: 'THE SUNKEN GATE',
      combat: 'ASHEN COURT',
      combatCleared: 'ASHEN COURT',
      elite: "THE WARDEN'S APPROACH",
      eliteCleared: "THE WARDEN'S APPROACH",
      boss: 'WARDEN SANCTUM',
      complete: 'SANCTUM EXIT',
      defeat: 'THE GLOAM SANCTUM',
    },
    zhRooms: {
      entrance: '沉没圣门',
      combat: '灰烬庭院',
      combatCleared: '灰烬庭院',
      elite: '守望者长廊',
      eliteCleared: '守望者长廊',
      boss: '守望者圣殿',
      complete: '圣所传送门',
      defeat: '幽暗圣所',
    },
    atmosphere: {
      background: 0x0d1219,
      fog: 0x0d1219,
      fogDensity: 0.023,
      hemiSky: 0xb8c5d0,
      hemiGround: 0x1b1b20,
      keyLight: 0xc5d1dc,
      shrineGlow: 0xe4a36f,
    },
  },
  cinderVault: {
    id: 'cinderVault',
    tier: 2,
    name: 'THE CINDER VAULT',
    zhName: '余烬地窖',
    subtitle: 'TIER II · CINDER WARDEN (+50% XP)',
    zhSubtitle: '二阶秘境 · 熔火守望者 (+50% 经验)',
    bossName: 'CINDER WARDEN',
    zhBossName: '熔火守望者',
    recommendedLevel: 3,
    normalSpawns: [
      { x: -2.1, z: 3.6, type: 'ashenReaver' },
      { x: -0.55, z: 2.65, type: 'ashenArcher' },
      { x: 0.85, z: 2.8, type: 'ashenStalker' },
      { x: 2.15, z: 3.65, type: 'ashenArcher' },
    ],
    enemyHealthMultiplier: 1.35,
    bossHealthMultiplier: 1.45,
    damageMultiplier: 1.25,
    xpMultiplier: 1.5,
    bonusItemLevel: 1,
    bossGuaranteedRares: 2,
    rooms: {
      entrance: 'SCORCHED THRESHOLD',
      combat: 'CINDER HALL',
      combatCleared: 'CINDER HALL',
      elite: 'THE FURNACE BRIDGE',
      eliteCleared: 'THE FURNACE BRIDGE',
      boss: "TYRANT'S KILN",
      complete: 'VAULT EXIT',
      defeat: 'THE CINDER VAULT',
    },
    zhRooms: {
      entrance: '灼热入口',
      combat: '余烬大厅',
      combatCleared: '余烬大厅',
      elite: '熔炉断桥',
      eliteCleared: '熔炉断桥',
      boss: '暴君熔窑',
      complete: '地窖出口',
      defeat: '余烬地窖',
    },
    atmosphere: {
      background: 0x180e10,
      fog: 0x180e10,
      fogDensity: 0.025,
      hemiSky: 0xdca58c,
      hemiGround: 0x261312,
      keyLight: 0xf4b68c,
      shrineGlow: 0xff6e3d,
    },
  },
  eclipseSpire: {
    id: 'eclipseSpire',
    tier: 3,
    name: 'THE ECLIPSE SPIRE',
    zhName: '暗蚀尖塔',
    subtitle: 'TIER III · ECLIPSE OVERLORD (+120% XP)',
    zhSubtitle: '三阶巅峰 · 暗蚀领主 (必掉传奇)',
    bossName: 'ECLIPSE OVERLORD',
    zhBossName: '暗蚀领主',
    recommendedLevel: 5,
    normalSpawns: [
      { x: -2.4, z: 3.7, type: 'ashenReaver' },
      { x: -1.1, z: 2.55, type: 'ashenStalker' },
      { x: 0.15, z: 3.2, type: 'ashenArcher' },
      { x: 1.35, z: 2.55, type: 'ashenStalker' },
      { x: 2.4, z: 3.7, type: 'ashenArcher' },
    ],
    enemyHealthMultiplier: 1.75,
    bossHealthMultiplier: 1.9,
    damageMultiplier: 1.5,
    xpMultiplier: 2.2,
    bonusItemLevel: 2,
    bossGuaranteedRares: 1,
    bossGuaranteedLegendaries: 1,
    rooms: {
      entrance: 'OBSIDIAN VESTIBULE',
      combat: 'ECLIPSE NAVE',
      combatCleared: 'ECLIPSE NAVE',
      elite: 'ASTRAL CAUSEWAY',
      eliteCleared: 'ASTRAL CAUSEWAY',
      boss: 'SPIRE APEX',
      complete: 'ECLIPSE CROWN',
      defeat: 'THE ECLIPSE SPIRE',
    },
    zhRooms: {
      entrance: '黑曜石前厅',
      combat: '暗蚀中殿',
      combatCleared: '暗蚀中殿',
      elite: '星界长桥',
      eliteCleared: '星界长桥',
      boss: '尖塔王座',
      complete: '日蚀之冠',
      defeat: '暗蚀尖塔',
    },
    atmosphere: {
      background: 0x110c1e,
      fog: 0x110c1e,
      fogDensity: 0.024,
      hemiSky: 0xbda4e8,
      hemiGround: 0x1e132d,
      keyLight: 0xc9b4ff,
      shrineGlow: 0xa75cff,
    },
  },
}

export const BLOOD_MOON_MODIFIER = {
  label: 'BLOOD MOON',
  enemyHealthMultiplier: 1.4,
  damageMultiplier: 1.25,
  xpMultiplier: 1.6,
  goldMultiplier: 1.6,
  legendaryBonusChance: 0.25,
  atmosphere: {
    background: 0x1a090e,
    fog: 0x1a090e,
    fogDensity: 0.026,
    hemiSky: 0xe49292,
    hemiGround: 0x2b0e13,
    keyLight: 0xff9788,
    shrineGlow: 0xff3b52,
  } satisfies DungeonAtmosphere,
} as const

export function getDungeonRoute(id: DungeonId): Readonly<DungeonRouteDefinition> {
  return DUNGEON_ROUTES[id]
}
