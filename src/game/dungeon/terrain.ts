import { ARENA_WORLD } from '../world'
import type { ArenaBounds, ArenaObstacle, ArenaWorld } from '../world'
import type { DungeonId } from './types'

// zMin, zMax, left and right edge. The same outlines drive the mesh, radar, spawn checks, and collision.
export type Deck = readonly [number, number, number, number]

export const DUNGEON_BOUNDS: Readonly<Record<DungeonId, ArenaBounds>> = {
  gloamSanctum: { minX: -13.1, maxX: 13.1, minZ: -12.1, maxZ: 12.1 },
  bambooMists: { minX: -22, maxX: 22, minZ: -26, maxZ: 26 },
  cinderVault: { minX: -19, maxX: 19, minZ: -22, maxZ: 22 },
  frostAbyss: { minX: -23, maxX: 23, minZ: -28, maxZ: 28 },
  eclipseSpire: { minX: -19, maxX: 19, minZ: -22, maxZ: 22 },
  ancientTomb: { minX: -26, maxX: 26, minZ: -31, maxZ: 31 },
}

export const DECKS: Readonly<Record<DungeonId, readonly Deck[]>> = {
  gloamSanctum: [[-12.1, 12.1, -13.1, 13.1]],

  // 44x52m Terraced Bamboo Mountain Sanctuary (3.6x area!) with West Tea Pavilion & East Jade Pond wings
  bambooMists: [
    [-25.2, -19.5, -13.5, 13.5], // North Bamboo Sword Summit & Portal
    [-19.5, -12.2, -15.5, 15.5], // North Boss Garden
    [-12.2, -6.5, -12.5, 12.5],  // Upper Sanctuary Deck
    [-6.5, -1.0, -16.8, 16.8],   // Misty Twin-Wing Promenade
    [-1.0, 1.5, -8.2, 8.2],      // Jade Stone Bridge
    [1.5, 8.2, -19.8, 19.8],     // Grand Bamboo Courtyard + Twin Pavilions
    [8.2, 16.5, -18.5, 18.5],    // Entrance Bamboo Plaza + Side Transfer Wings
    [16.5, 24.8, -11.5, 11.5],   // Southern Mountain Gate Terrace
  ],

  // Enlarged 38x44m Lava Caldera with wide molten forge side wings
  cinderVault: [
    [-21.2, -13.2, -12.0, 12.0], // North Caldera Summit & Portal
    [-13.2, -6.5, -13.8, 13.8],  // Tyrant's Kiln Boss Deck
    [-6.5, -1.2, -14.8, 14.8],   // Furnace Bridge & Twin Lava Wings
    [-1.2, 1.4, -7.2, 7.2],      // Central Molten Span
    [1.4, 8.2, -16.5, 16.5],     // Grand Cinder Hall & Side Forges
    [8.2, 15.4, -15.8, 15.8],    // Scorched Entrance Hub + Transfer Platforms
    [15.4, 21.0, -9.5, 9.5],     // Southern Magma Overlook
  ],

  // 46x56m Glacial Frost Abyss (4.1x area!) with twin frost-bridge wings & aurora crystal plaza
  frostAbyss: [
    [-27.2, -20.5, -14.0, 14.0], // North Glacial Rift Summit
    [-20.5, -12.5, -16.5, 16.5], // Frost Heart Inner Sanctum
    [-12.5, -6.4, -13.0, 13.0],  // Frozen Sanctuary Causeway
    [-6.4, -1.2, -18.2, 18.2],   // Aurora Ice Bridge & Glacier Shelves
    [-1.2, 1.6, -8.5, 8.5],      // Central Frost Span
    [1.6, 9.0, -20.8, 20.8],     // Glacier Court + Twin Crystal Wings
    [9.0, 18.0, -19.5, 19.5],    // Frozen Entry Court + Transfer Portals
    [18.0, 26.8, -12.0, 12.0],   // Southern Ice Gate
  ],

  // Enlarged 38x44m Cosmic Starlight Floating Citadel with twin Observatory wings
  eclipseSpire: [
    [-21.2, -13.0, -11.8, 11.8], // North Eclipse Crown Apex
    [-13.0, -6.6, -13.5, 13.5],  // Spire Boss Platform
    [-6.6, -1.4, -14.6, 14.6],   // Astral Causeway & Floating Wings
    [-1.4, 1.6, -6.8, 6.8],      // Narrow Starlight Bridge
    [1.6, 8.4, -16.4, 16.4],     // Eclipse Nave & Twin Observatories
    [8.4, 15.4, -15.6, 15.6],    // Obsidian Vestibule + Transfer Wings
    [15.4, 21.0, -9.2, 9.2],     // Southern Starlight Deck
  ],

  // 52x62m Massive Ancient God Imperial Tomb (5.1x area!)
  ancientTomb: [
    [-30.0, -22.0, -16.0, 16.0], // Ascension Altar & North God Gate
    [-22.0, -13.2, -19.5, 19.5], // Throne of the Ancient God
    [-13.2, -6.5, -15.0, 15.0],  // Celestial Causeway
    [-6.5, -1.2, -21.0, 21.0],   // Twin Ancient God Wing Courts
    [-1.2, 1.6, -9.5, 9.5],      // Grand Bronze Bridge
    [1.6, 9.8, -23.5, 23.5],     // Bronze Monolith Courtyard
    [9.8, 19.5, -22.0, 22.0],    // Imperial Entry Plaza & Twin Sundial Courts
    [19.5, 29.8, -14.0, 14.0],   // Southern Imperial God Stairs
  ],
}

const PILLARS_BY_DUNGEON: Readonly<Record<Exclude<DungeonId, 'gloamSanctum'>, ReadonlyArray<readonly [number, number]>>> = {
  bambooMists: [
    [-15.5, 14.5], [15.5, 14.5], [-16.8, 5.2], [16.8, 5.2],
    [-10.2, 5.4], [10.2, 5.4], [-13.5, -4.0], [13.5, -4.0],
    [-11.8, -15.2], [11.8, -15.2], [-8.5, -21.5], [8.5, -21.5],
  ],
  cinderVault: [
    [-13.0, 12.2], [13.0, 12.2], [-13.4, 4.8], [13.4, 4.8],
    [-7.4, 4.6], [7.4, 4.6], [-11.4, -3.8], [11.4, -3.8],
    [-10.2, -9.8], [10.2, -9.8], [-8.4, -16.8], [8.4, -16.8],
  ],
  frostAbyss: [
    [-16.2, 15.2], [16.2, 15.2], [-17.4, 5.2], [17.4, 5.2],
    [-10.8, 5.4], [10.8, 5.4], [-14.2, -4.0], [14.2, -4.0],
    [-12.6, -15.8], [12.6, -15.8], [-9.4, -23.2], [9.4, -23.2],
  ],
  eclipseSpire: [
    [-12.8, 12.2], [12.8, 12.2], [-13.2, 4.8], [13.2, 4.8],
    [-7.2, 4.6], [7.2, 4.6], [-11.2, -3.8], [11.2, -3.8],
    [-9.8, -9.8], [9.8, -9.8], [-8.2, -16.8], [8.2, -16.8],
  ],
  ancientTomb: [
    [-18.5, 16.5], [18.5, 16.5], [-19.5, 6.2], [19.5, 6.2],
    [-11.8, 6.0], [11.8, 6.0], [-16.8, -4.2], [16.8, -4.2],
    [-14.5, -16.5], [14.5, -16.5], [-11.2, -25.0], [11.2, -25.0],
    [-9.2, 24.0], [9.2, 24.0],
  ],
}

export function isPointWalkable(id: DungeonId, x: number, z: number, margin = 0.65): boolean {
  for (const [zMin, zMax, xMin, xMax] of DECKS[id]) {
    if (z >= zMin + margin && z <= zMax - margin && x >= xMin + margin && x <= xMax - margin) {
      return true
    }
  }
  return false
}

export function worldForDungeon(id: DungeonId): ArenaWorld {
  if (id === 'gloamSanctum') return ARENA_WORLD
  const obstacles: ArenaObstacle[] = []
  const bounds = { ...DUNGEON_BOUNDS[id] }
  for (const [start, end, left, right] of DECKS[id]) {
    for (const [a, b] of [[bounds.minX, left], [right, bounds.maxX]]) {
      if (b - a > 0.05) {
        obstacles.push({
          kind: 'wall', x: (a + b) / 2, z: (start + end) / 2,
          width: b - a, depth: end - start, height: 0, rotation: 0,
        })
      }
    }
  }
  const pillars = PILLARS_BY_DUNGEON[id]
  const pillarHeight = id === 'ancientTomb' ? 3.8 : id === 'frostAbyss' ? 3.2 : id === 'bambooMists' ? 3.4 : id === 'cinderVault' ? 2.25 : 2.75
  for (const [x, z] of pillars) {
    obstacles.push({ kind: 'pillar', x, z, radius: 0.65, height: pillarHeight })
  }
  return { bounds, playerRadius: ARENA_WORLD.playerRadius, obstacles }
}
