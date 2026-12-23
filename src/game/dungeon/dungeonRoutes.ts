import type { EnemyType } from '../simulation/types'
import type { DungeonId, DungeonPhase } from './types'

export type DungeonBiome = 'cathedral' | 'bamboo' | 'lava' | 'frost' | 'astral' | 'ancientGold'

export interface DungeonAtmosphere {
  background: number
  fog: number
  fogDensity: number
  hemiSky: number
  hemiGround: number
  keyLight: number
  shrineGlow: number
}

export interface ZoneSpawnPoint {
  readonly x: number
  readonly z: number
  readonly areaName: string
}

export interface DungeonRouteDefinition {
  id: DungeonId
  tier: 1 | 2 | 3
  biome: DungeonBiome
  /** Fixed zone level governing monster strength, XP, loot ilvl floor, and portal level badge. */
  fixedLevel: number
  realmLabel: string
  mapSizeLabel: string
  name: string
  zhName: string
  subtitle: string
  zhSubtitle: string
  bossName: string
  zhBossName: string
  recommendedLevel: number
  normalSpawns: ReadonlyArray<{ readonly x: number; readonly z: number; readonly type?: EnemyType }>
  /** Periodic open-zone respawn cadence & ecology for continuous living exploration. */
  respawnIntervalSeconds: number
  maxAmbientMonsters: number
  ambientEliteChance: number
  ambientEcology: readonly EnemyType[]
  ambientSpawnPoints: readonly ZoneSpawnPoint[]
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

export const DUNGEON_IDS: readonly DungeonId[] = [
  'gloamSanctum',
  'bambooMists',
  'cinderVault',
  'frostAbyss',
  'eclipseSpire',
  'ancientTomb',
]

export const DUNGEON_ROUTES: Readonly<Record<DungeonId, DungeonRouteDefinition>> = {
  gloamSanctum: {
    id: 'gloamSanctum',
    tier: 1,
    biome: 'cathedral',
    fixedLevel: 1,
    realmLabel: '炼气期',
    mapSizeLabel: '26×24m · 圣堂古域',
    name: 'THE GLOAM SANCTUM',
    zhName: '幽暗圣所',
    subtitle: 'LV.1 · ASHEN WARDEN DUNGEON',
    zhSubtitle: 'Lv.1 炼气期 · 灰烬守望者圣堂',
    bossName: 'ASHEN WARDEN',
    zhBossName: '灰烬守望者',
    recommendedLevel: 1,
    normalSpawns: [
      { x: -1.65, z: 3.5, type: 'ashenReaver' },
      { x: 0.15, z: 2.75, type: 'ashenArcher' },
      { x: 1.8, z: 3.6, type: 'ashenStalker' },
    ],
    respawnIntervalSeconds: 12,
    maxAmbientMonsters: 7,
    ambientEliteChance: 0.14,
    ambientEcology: ['ashenReaver', 'ashenArcher', 'ashenStalker'],
    ambientSpawnPoints: [
      { x: -6.8, z: 4.0, areaName: '西侧残垣' },
      { x: 6.4, z: 2.2, areaName: '东侧石柱廊' },
      { x: -4.2, z: -3.2, areaName: '西翼长廊' },
      { x: 5.5, z: -3.6, areaName: '东翼长廊' },
      { x: 0.0, z: 3.6, areaName: '灰烬中庭' },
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
      background: 0x111a26,
      fog: 0x111a26,
      fogDensity: 0.0175,
      hemiSky: 0xcce0f5,
      hemiGround: 0x262c3d,
      keyLight: 0xdbe9fa,
      shrineGlow: 0xffa85c,
    },
  },
  bambooMists: {
    id: 'bambooMists',
    tier: 1,
    biome: 'bamboo',
    fixedLevel: 3,
    realmLabel: '结丹期',
    mapSizeLabel: '44×52m · 翠岚竹海',
    name: 'EMERALD BAMBOO GROVE',
    zhName: '幽冥竹境',
    subtitle: 'LV.3 · EMERALD BAMBOO SANCTUARY (+30% XP)',
    zhSubtitle: 'Lv.3 结丹期 · 翠岚幽冥竹海',
    bossName: 'JADE SWORD WARDEN',
    zhBossName: '翠岚剑尊',
    recommendedLevel: 3,
    normalSpawns: [
      { x: -2.4, z: 3.8, type: 'ashenStalker' },
      { x: -0.5, z: 2.8, type: 'ashenArcher' },
      { x: 1.4, z: 3.4, type: 'ashenReaver' },
      { x: 2.8, z: 4.1, type: 'ashenStalker' },
    ],
    respawnIntervalSeconds: 10,
    maxAmbientMonsters: 10,
    ambientEliteChance: 0.2,
    ambientEcology: ['ashenStalker', 'ashenArcher', 'ashenReaver', 'ashenSentinel'],
    ambientSpawnPoints: [
      { x: -14.5, z: 12.0, areaName: '西竹茶亭' },
      { x: 14.5, z: 12.0, areaName: '东翠灵池' },
      { x: -13.0, z: 3.2, areaName: '西幽竹径' },
      { x: 13.0, z: 3.2, areaName: '东竹石阶' },
      { x: -11.5, z: -4.2, areaName: '雾岚古亭' },
      { x: 11.5, z: -4.2, areaName: '青竹剑坪' },
      { x: 0.0, z: 19.5, areaName: '山门外院' },
      { x: -10.0, z: -16.0, areaName: '北麓竹林' },
      { x: 10.0, z: -16.0, areaName: '翠岚剑台' },
    ],
    enemyHealthMultiplier: 1.18,
    bossHealthMultiplier: 1.25,
    damageMultiplier: 1.14,
    xpMultiplier: 1.3,
    bonusItemLevel: 1,
    bossGuaranteedRares: 1,
    rooms: {
      entrance: 'MISTY MOUNTAIN GATE',
      combat: 'BAMBOO COURTYARD',
      combatCleared: 'BAMBOO COURTYARD',
      elite: 'JADE MIST CAUSEWAY',
      eliteCleared: 'JADE MIST CAUSEWAY',
      boss: 'EMERALD SWORD ALTAR',
      complete: 'SUMMIT PORTAL',
      defeat: 'MISTY BAMBOO GROVE',
    },
    zhRooms: {
      entrance: '幽冥石门',
      combat: '翠竹外院',
      combatCleared: '翠竹外院',
      elite: '幽雾竹桥',
      eliteCleared: '幽雾竹桥',
      boss: '翠岚剑坛',
      complete: '山巅传送阵',
      defeat: '幽冥竹境',
    },
    atmosphere: {
      background: 0x0b1f1c,
      fog: 0x0d2621,
      fogDensity: 0.0145,
      hemiSky: 0x9cf0d4,
      hemiGround: 0x162e24,
      keyLight: 0xd0fae8,
      shrineGlow: 0x4ef0b8,
    },
  },
  cinderVault: {
    id: 'cinderVault',
    tier: 2,
    biome: 'lava',
    fixedLevel: 5,
    realmLabel: '元婴期',
    mapSizeLabel: '38×44m · 熔岩裂谷',
    name: 'THE CINDER VAULT',
    zhName: '余烬地窖',
    subtitle: 'LV.5 · MOLTEN COLOSSUS (+50% XP)',
    zhSubtitle: 'Lv.5 元婴期 · 熔炉巨像 (+50% 经验)',
    bossName: 'MOLTEN COLOSSUS',
    zhBossName: '熔炉巨像',
    recommendedLevel: 5,
    normalSpawns: [
      { x: -2.1, z: 3.6, type: 'ashenReaver' },
      { x: -0.55, z: 2.65, type: 'ashenArcher' },
      { x: 0.85, z: 2.8, type: 'ashenStalker' },
      { x: 2.15, z: 3.65, type: 'ashenSentinel' },
    ],
    respawnIntervalSeconds: 11,
    maxAmbientMonsters: 10,
    ambientEliteChance: 0.22,
    ambientEcology: ['ashenReaver', 'ashenSentinel', 'ashenArcher', 'ashenStalker'],
    ambientSpawnPoints: [
      { x: -12.5, z: 11.5, areaName: '西熔岩铸台' },
      { x: 12.5, z: 11.5, areaName: '东火脉平台' },
      { x: -11.5, z: 3.8, areaName: '左翼熔炉坪' },
      { x: 11.5, z: 3.8, areaName: '右翼余烬桥' },
      { x: -10.5, z: -3.5, areaName: '西炎狱裂台' },
      { x: 10.5, z: -3.5, areaName: '东炎狱裂台' },
      { x: 0.0, z: 17.6, areaName: '南火山玄关' },
      { x: 0.0, z: -15.5, areaName: '北熔火祭坛' },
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
      background: 0x211211,
      fog: 0x211211,
      fogDensity: 0.0155,
      hemiSky: 0xeec0a6,
      hemiGround: 0x381a16,
      keyLight: 0xffcca6,
      shrineGlow: 0xff783b,
    },
  },
  frostAbyss: {
    id: 'frostAbyss',
    tier: 2,
    biome: 'frost',
    fixedLevel: 7,
    realmLabel: '化神期',
    mapSizeLabel: '46×56m · 极寒冰渊',
    name: 'GLACIAL FROST ABYSS',
    zhName: '玄冰绝域',
    subtitle: 'LV.7 · GLACIAL SOVEREIGN (+85% XP)',
    zhSubtitle: 'Lv.7 化神期 · 寒髓古殿 (+85% 经验)',
    bossName: 'GLACIAL SOVEREIGN',
    zhBossName: '寒髓冰尊',
    recommendedLevel: 7,
    normalSpawns: [
      { x: -2.4, z: 3.8, type: 'ashenSentinel' },
      { x: -0.9, z: 2.7, type: 'ashenArcher' },
      { x: 0.8, z: 3.1, type: 'ashenStalker' },
      { x: 2.3, z: 3.8, type: 'ashenSentinel' },
    ],
    respawnIntervalSeconds: 10,
    maxAmbientMonsters: 11,
    ambientEliteChance: 0.26,
    ambientEcology: ['ashenSentinel', 'ashenArcher', 'ashenStalker', 'ashenReaver'],
    ambientSpawnPoints: [
      { x: -15.5, z: 14.0, areaName: '西寒冰裂坪' },
      { x: 15.5, z: 14.0, areaName: '东极光晶殿' },
      { x: -14.5, z: 3.8, areaName: '玄冰左廊' },
      { x: 14.5, z: 3.8, areaName: '玄冰右廊' },
      { x: -12.5, z: -4.2, areaName: '寒渊冰桥' },
      { x: 12.5, z: -4.2, areaName: '霜晶绝壁' },
      { x: 0.0, z: 21.2, areaName: '冰封前庭' },
      { x: -10.5, z: -17.5, areaName: '北寒髓殿翼' },
      { x: 10.5, z: -17.5, areaName: '北霜晶祭台' },
    ],
    enemyHealthMultiplier: 1.58,
    bossHealthMultiplier: 1.72,
    damageMultiplier: 1.38,
    xpMultiplier: 1.85,
    bonusItemLevel: 2,
    bossGuaranteedRares: 2,
    rooms: {
      entrance: 'FROZEN THRESHOLD',
      combat: 'GLACIER COURT',
      combatCleared: 'GLACIER COURT',
      elite: 'AURORA ICE BRIDGE',
      eliteCleared: 'AURORA ICE BRIDGE',
      boss: 'FROST HEART THRONE',
      complete: 'GLACIAL RIFT',
      defeat: 'GLACIAL FROST ABYSS',
    },
    zhRooms: {
      entrance: '冰封古门',
      combat: '寒晶广场',
      combatCleared: '寒晶广场',
      elite: '极光冰桥',
      eliteCleared: '极光冰桥',
      boss: '寒髓古殿',
      complete: '极寒界门',
      defeat: '玄冰绝域',
    },
    atmosphere: {
      background: 0x0b1729,
      fog: 0x0d1d33,
      fogDensity: 0.014,
      hemiSky: 0xb0e2ff,
      hemiGround: 0x162940,
      keyLight: 0xd8f2ff,
      shrineGlow: 0x62e2ff,
    },
  },
  eclipseSpire: {
    id: 'eclipseSpire',
    tier: 3,
    biome: 'astral',
    fixedLevel: 9,
    realmLabel: '婴变期',
    mapSizeLabel: '38×44m · 星海浮台',
    name: 'THE ECLIPSE SPIRE',
    zhName: '暗蚀尖塔',
    subtitle: 'LV.9 · ASTRAL HIEROPHANT (+120% XP)',
    zhSubtitle: 'Lv.9 婴变期 · 星蚀大主教 (必掉传奇)',
    bossName: 'ASTRAL HIEROPHANT',
    zhBossName: '星蚀大主教',
    recommendedLevel: 9,
    normalSpawns: [
      { x: -2.4, z: 3.7, type: 'ashenSentinel' },
      { x: -1.1, z: 2.55, type: 'ashenStalker' },
      { x: 0.15, z: 3.2, type: 'ashenArcher' },
      { x: 1.35, z: 2.55, type: 'ashenStalker' },
      { x: 2.4, z: 3.7, type: 'ashenArcher' },
    ],
    respawnIntervalSeconds: 10,
    maxAmbientMonsters: 11,
    ambientEliteChance: 0.28,
    ambientEcology: ['ashenSentinel', 'ashenStalker', 'ashenArcher', 'ashenReaver'],
    ambientSpawnPoints: [
      { x: -12.5, z: 11.5, areaName: '西观星台' },
      { x: 12.5, z: 11.5, areaName: '东星环台' },
      { x: -11.5, z: 3.5, areaName: '紫微左台' },
      { x: 11.5, z: 3.5, areaName: '紫微右台' },
      { x: -10.5, z: -3.6, areaName: '暗星浮廊' },
      { x: 10.5, z: -3.6, areaName: '星蚀断台' },
      { x: 0.0, z: 17.6, areaName: '星界前庭' },
      { x: 0.0, z: -15.6, areaName: '日蚀之巅' },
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
      background: 0x17112b,
      fog: 0x17112b,
      fogDensity: 0.015,
      hemiSky: 0xd0beff,
      hemiGround: 0x281b40,
      keyLight: 0xdccaff,
      shrineGlow: 0xb672ff,
    },
  },
  ancientTomb: {
    id: 'ancientTomb',
    tier: 3,
    biome: 'ancientGold',
    fixedLevel: 12,
    realmLabel: '古神之境',
    mapSizeLabel: '52×62m · 问鼎帝陵',
    name: 'ANCIENT GOD SANCTUARY',
    zhName: '古神遗迹',
    subtitle: 'LV.12 · IMMORTAL SOVEREIGN (+180% XP · LEGENDARY)',
    zhSubtitle: 'Lv.12 古神之境 · 问鼎帝陵 (必掉传奇)',
    bossName: 'ANCIENT GOD SOVEREIGN',
    zhBossName: '问鼎古神',
    recommendedLevel: 12,
    normalSpawns: [
      { x: -2.6, z: 3.9, type: 'ashenSentinel' },
      { x: -1.2, z: 2.7, type: 'ashenStalker' },
      { x: 0.1, z: 3.3, type: 'ashenArcher' },
      { x: 1.4, z: 2.7, type: 'ashenSentinel' },
      { x: 2.6, z: 3.9, type: 'ashenStalker' },
    ],
    respawnIntervalSeconds: 9,
    maxAmbientMonsters: 12,
    ambientEliteChance: 0.34,
    ambientEcology: ['ashenSentinel', 'ashenStalker', 'ashenArcher', 'ashenReaver'],
    ambientSpawnPoints: [
      { x: -17.5, z: 16.5, areaName: '西古碑广场' },
      { x: 17.5, z: 16.5, areaName: '东星盘神庭' },
      { x: -16.5, z: 4.0, areaName: '青铜西殿' },
      { x: 16.5, z: 4.0, areaName: '青铜东殿' },
      { x: -14.5, z: -5.0, areaName: '古神左翼台' },
      { x: 14.5, z: -5.0, areaName: '古神右翼台' },
      { x: 0.0, z: 23.8, areaName: '帝陵神道南门' },
      { x: -12.0, z: -19.5, areaName: '问鼎西坛' },
      { x: 12.0, z: -19.5, areaName: '问鼎东坛' },
    ],
    enemyHealthMultiplier: 2.15,
    bossHealthMultiplier: 2.45,
    damageMultiplier: 1.72,
    xpMultiplier: 2.8,
    bonusItemLevel: 4,
    bossGuaranteedRares: 2,
    bossGuaranteedLegendaries: 1,
    rooms: {
      entrance: 'IMPERIAL GOD GATE',
      combat: 'BRONZE MONOLITH COURT',
      combatCleared: 'BRONZE MONOLITH COURT',
      elite: 'CELESTIAL CAUSEWAY',
      eliteCleared: 'CELESTIAL CAUSEWAY',
      boss: 'THRONE OF THE ANCIENT GOD',
      complete: 'ASCENSION ALTAR',
      defeat: 'ANCIENT GOD SANCTUARY',
    },
    zhRooms: {
      entrance: '古神南天门',
      combat: '青铜神碑广场',
      combatCleared: '青铜神碑广场',
      elite: '星陨神道',
      eliteCleared: '星陨神道',
      boss: '问鼎古神祭坛',
      complete: '飞升神门',
      defeat: '古神遗迹',
    },
    atmosphere: {
      background: 0x22160c,
      fog: 0x26180d,
      fogDensity: 0.013,
      hemiSky: 0xffdf9e,
      hemiGround: 0x3b2410,
      keyLight: 0xffe8b8,
      shrineGlow: 0xffcc4d,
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
    background: 0x220c12,
    fog: 0x220c12,
    fogDensity: 0.018,
    hemiSky: 0xf2a6a6,
    hemiGround: 0x3b131a,
    keyLight: 0xffada0,
    shrineGlow: 0xff465a,
  } satisfies DungeonAtmosphere,
} as const

export function getDungeonRoute(id: DungeonId): Readonly<DungeonRouteDefinition> {
  return DUNGEON_ROUTES[id]
}
