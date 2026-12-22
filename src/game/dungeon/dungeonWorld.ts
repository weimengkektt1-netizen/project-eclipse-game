import type { ArenaWorld, WallObstacle } from '../world'
import { DUNGEON_GATES } from './dungeonRoom'
import type { DungeonGateId } from './types'

export interface DungeonWorldRuntime {
  collisionWorld: ArenaWorld
  setLayout(baseWorld: ArenaWorld): void
  openGate(id: DungeonGateId): void
  /** Restores every gate collider for a fresh run. */
  closeAllGates(): void
}

export function createDungeonWorld(baseWorld: ArenaWorld): DungeonWorldRuntime {
  const gateObstacles = new Map<DungeonGateId, WallObstacle>()
  for (const gate of DUNGEON_GATES) {
    gateObstacles.set(gate.id, {
      kind: 'wall',
      x: 0,
      z: gate.z,
      width: gate.width,
      depth: gate.depth,
      height: gate.height,
      rotation: 0,
    })
  }

  const obstacles = [...baseWorld.obstacles, ...gateObstacles.values()]
  const collisionWorld: ArenaWorld = {
    bounds: { ...baseWorld.bounds },
    playerRadius: baseWorld.playerRadius,
    obstacles,
  }

  return {
    collisionWorld,
    setLayout(layout) {
      // Enemy, boss, player and projectile movement retain references to this same array.
      obstacles.splice(0, obstacles.length, ...layout.obstacles, ...gateObstacles.values())
      Object.assign(collisionWorld.bounds, layout.bounds)
    },
    openGate(id) {
      const obstacle = gateObstacles.get(id)
      if (!obstacle) throw new Error(`Unknown dungeon gate "${id}".`)
      const index = obstacles.indexOf(obstacle)
      if (index >= 0) obstacles.splice(index, 1)
    },
    closeAllGates() {
      for (const obstacle of gateObstacles.values()) {
        if (!obstacles.includes(obstacle)) obstacles.push(obstacle)
      }
    },
  }
}
