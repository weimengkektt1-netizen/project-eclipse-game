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
  subtitle: string
  bossName: string
  recommendedLevel: number
  normalSpawns: ReadonlyArray<{ readonly x: number; readonly z: number }>
  enemyHealthMultiplier: number
  bossHealthMultiplier: number
  damageMultiplier: number
  xpMultiplier: number
  bonusItemLevel: number
  bossGuaranteedRares: number
  bossGuaranteedLegendaries?: number
  rooms: Readonly<Record<DungeonPhase, string>>
  atmosphere: DungeonAtmosphere
}

export const DUNGEON_IDS: readonly DungeonId[] = ['gloamSanctum', 'cinderVault', 'eclipseSpire']

export const DUNGEON_ROUTES: Readonly<Record<DungeonId, DungeonRouteDefinition>> = {
  gloamSanctum: {
    id: 'gloamSanctum',
    tier: 1,
    name: 'THE GLOAM SANCTUM',
    subtitle: 'TIER I · ASHEN WARDEN DUNGEON',
    bossName: 'ASHEN WARDEN',
    recommendedLevel: 1,
    normalSpawns: [
      { x: -1.65, z: 3.5 },
      { x: 0.15, z: 2.75 },
      { x: 1.8, z: 3.6 },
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
    subtitle: 'TIER II · CINDER WARDEN (+50% XP)',
    bossName: 'CINDER WARDEN',
    recommendedLevel: 3,
    normalSpawns: [
      { x: -2.1, z: 3.6 },
      { x: -0.55, z: 2.65 },
      { x: 0.85, z: 2.8 },
      { x: 2.15, z: 3.65 },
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
    subtitle: 'TIER III · ECLIPSE OVERLORD (+120% XP)',
    bossName: 'ECLIPSE OVERLORD',
    recommendedLevel: 5,
    normalSpawns: [
      { x: -2.4, z: 3.7 },
      { x: -1.1, z: 2.55 },
      { x: 0.15, z: 3.2 },
      { x: 1.35, z: 2.55 },
      { x: 2.4, z: 3.7 },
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
