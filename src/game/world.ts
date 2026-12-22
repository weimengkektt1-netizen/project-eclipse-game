export interface ArenaBounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export interface WallObstacle {
  kind: 'wall'
  x: number
  z: number
  width: number
  depth: number
  height: number
  rotation: number
}

export interface ShrineObstacle {
  kind: 'shrine'
  x: number
  z: number
  width: number
  depth: number
  height: number
  rotation: number
}

export interface PillarObstacle {
  kind: 'pillar'
  x: number
  z: number
  radius: number
  height: number
}

export interface RockObstacle {
  kind: 'rock'
  x: number
  z: number
  radius: number
  height: number
}

export interface BrazierObstacle {
  kind: 'brazier'
  x: number
  z: number
  radius: number
  height: number
}

export type BoxObstacle = WallObstacle | ShrineObstacle
export type CircleObstacle = PillarObstacle | RockObstacle | BrazierObstacle
export type ArenaObstacle = BoxObstacle | CircleObstacle

export interface ArenaWorld {
  bounds: ArenaBounds
  playerRadius: number
  obstacles: readonly ArenaObstacle[]
}

export const ARENA_WORLD: ArenaWorld = {
  bounds: {
    minX: -13.1,
    maxX: 13.1,
    minZ: -12.1,
    maxZ: 12.1,
  },
  playerRadius: 0.4,
  obstacles: [
    { kind: 'wall', x: -8.3, z: -5.6, width: 4.5, depth: 0.92, height: 2.45, rotation: -0.12 },
    { kind: 'wall', x: 8.4, z: 4.7, width: 4.1, depth: 0.9, height: 2.35, rotation: 0.18 },
    { kind: 'wall', x: -6.6, z: 8.4, width: 3.4, depth: 0.82, height: 1.9, rotation: 0.1 },
    { kind: 'wall', x: 5.8, z: -8.2, width: 3.5, depth: 0.86, height: 2.05, rotation: -0.14 },
    { kind: 'pillar', x: -8.8, z: 1.3, radius: 0.78, height: 3.35 },
    { kind: 'pillar', x: 8.9, z: -1.4, radius: 0.82, height: 3.05 },
    { kind: 'pillar', x: -5.5, z: -2.0, radius: 0.78, height: 2.65 },
    { kind: 'pillar', x: 5.3, z: 9.3, radius: 0.8, height: 2.9 },
    { kind: 'rock', x: -11.2, z: -3.0, radius: 0.66, height: 0.95 },
    { kind: 'rock', x: 11.4, z: 3.2, radius: 0.74, height: 1.05 },
    { kind: 'rock', x: -10.8, z: 9.4, radius: 0.62, height: 0.82 },
    { kind: 'rock', x: 11.2, z: -9.2, radius: 0.68, height: 0.9 },
    { kind: 'rock', x: -8.6, z: 10.6, radius: 0.7, height: 0.92 },
    { kind: 'rock', x: 4.0, z: -10.4, radius: 0.62, height: 0.84 },
    { kind: 'shrine', x: -6.5, z: -9.2, width: 3.9, depth: 2.72, height: 4.15, rotation: 0 },
    { kind: 'brazier', x: -9.7, z: -7.6, radius: 0.42, height: 1.25 },
    { kind: 'brazier', x: 9.8, z: 7.5, radius: 0.42, height: 1.25 },
  ],
}
