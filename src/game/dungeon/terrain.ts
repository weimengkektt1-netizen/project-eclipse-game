import { ARENA_WORLD } from '../world'
import type { ArenaObstacle, ArenaWorld } from '../world'
import type { DungeonId } from './types'

// zMin, zMax, left and right edge. The same outlines drive the mesh, radar and collision.
export type Deck = readonly [number, number, number, number]
export const DECKS: Readonly<Record<DungeonId, readonly Deck[]>> = {
  gloamSanctum: [[-12.1, 12.1, -13.1, 13.1]],
  cinderVault: [
    [-12.1, -10.55, -3.8, 3.8],
    [-10.55, -6.65, -7.9, 7.9],
    [-6.65, -5.35, -3.6, 3.6],
    [-5.35, -1.25, -5.3, 7.7],
    [-1.25, 1.4, -3.7, 3.7],
    [1.4, 7.15, -8.4, 5.85],
    [7.15, 8.45, -3.45, 3.45],
    [8.45, 12.1, -5.2, 5.2],
  ],
  eclipseSpire: [
    [-12.1, -10.55, -3.6, 3.6],
    [-10.55, -6.95, -6.55, 6.55],
    [-6.95, -5.12, -2.85, 2.85],
    [-5.12, -1.45, -6.25, 6.25],
    [-1.45, 1.65, -2.85, 2.85],
    [1.65, 5.45, -6.6, 6.6],
    [5.45, 6.98, -5.25, 5.25],
    [6.98, 8.76, -2.7, 2.7],
    [8.76, 12.1, -4.15, 4.15],
  ],
}

export function worldForDungeon(id: DungeonId): ArenaWorld {
  if (id === 'gloamSanctum') return ARENA_WORLD
  const obstacles: ArenaObstacle[] = []
  const bounds = ARENA_WORLD.bounds
  for (const [start, end, left, right] of DECKS[id]) {
    for (const [a, b] of [[bounds.minX, left], [right, bounds.maxX]]) {
      obstacles.push({
        kind: 'wall', x: (a + b) / 2, z: (start + end) / 2,
        width: b - a, depth: end - start, height: 0, rotation: 0,
      })
    }
  }
  const pillars = id === 'cinderVault'
    ? [[-6.7, 2.75], [-6.8, 5.85], [4.55, 5.6], [6.3, -4.26], [-6.2, -9.2], [6.2, -9.2]]
    : [[-5.72, 3.55], [5.72, 3.55], [-5.48, -4.15], [5.48, -4.15], [-5.5, -9.6], [5.5, -9.6]]
  for (const [x, z] of pillars) {
    obstacles.push({ kind: 'pillar', x, z, radius: 0.61, height: id === 'cinderVault' ? 2.15 : 2.65 })
  }
  return { bounds, playerRadius: ARENA_WORLD.playerRadius, obstacles }
}
