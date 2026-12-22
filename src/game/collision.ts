import type { ArenaObstacle, ArenaWorld } from './world'

const RESOLUTION_PASSES = 4
const COLLISION_EPSILON_SQUARED = 1e-8

export interface MutablePlanarPosition {
  x: number
  z: number
}

export interface PlanarDirection {
  x: number
  z: number
}

export function movePlayerWithinArena(
  position: MutablePlanarPosition,
  direction: Readonly<PlanarDirection>,
  distance: number,
  world: ArenaWorld,
): void {
  if (distance <= 0) return

  if (direction.x !== 0) {
    const resolved = resolvePosition(position.x + direction.x * distance, position.z, world)
    position.x = resolved.x
    position.z = resolved.z
  }

  if (direction.z !== 0) {
    const resolved = resolvePosition(position.x, position.z + direction.z * distance, world)
    position.x = resolved.x
    position.z = resolved.z
  }
}

/** Checks whether a planar circle (e.g. a projectile) hits arena bounds or any blocking obstacle. */
export function isPointBlockedByArena(
  x: number,
  z: number,
  radius: number,
  world: ArenaWorld,
): boolean {
  const { bounds } = world
  if (
    x - radius < bounds.minX
    || x + radius > bounds.maxX
    || z - radius < bounds.minZ
    || z + radius > bounds.maxZ
  ) {
    return true
  }

  for (const obstacle of world.obstacles) {
    if (obstacle.kind === 'wall' || obstacle.kind === 'shrine') {
      const cosine = Math.cos(obstacle.rotation)
      const sine = Math.sin(obstacle.rotation)
      const localX = (x - obstacle.x) * cosine - (z - obstacle.z) * sine
      const localZ = (x - obstacle.x) * sine + (z - obstacle.z) * cosine
      const closestX = clamp(localX, -obstacle.width / 2, obstacle.width / 2)
      const closestZ = clamp(localZ, -obstacle.depth / 2, obstacle.depth / 2)
      const dx = localX - closestX
      const dz = localZ - closestZ
      if (dx * dx + dz * dz < radius * radius) return true
    } else {
      const dx = x - obstacle.x
      const dz = z - obstacle.z
      const limit = radius + obstacle.radius
      if (dx * dx + dz * dz < limit * limit) return true
    }
  }

  return false
}

function resolvePosition(x: number, z: number, world: ArenaWorld): { x: number; z: number } {
  let resolvedX = x
  let resolvedZ = z
  const { bounds, playerRadius } = world

  for (let pass = 0; pass < RESOLUTION_PASSES; pass += 1) {
    resolvedX = clamp(resolvedX, bounds.minX + playerRadius, bounds.maxX - playerRadius)
    resolvedZ = clamp(resolvedZ, bounds.minZ + playerRadius, bounds.maxZ - playerRadius)

    for (const obstacle of world.obstacles) {
      if (obstacle.kind === 'wall' || obstacle.kind === 'shrine') {
        const [nextX, nextZ] = resolveBox(resolvedX, resolvedZ, obstacle, playerRadius)
        resolvedX = nextX
        resolvedZ = nextZ
      } else {
        const [nextX, nextZ] = resolveCircle(resolvedX, resolvedZ, obstacle, playerRadius)
        resolvedX = nextX
        resolvedZ = nextZ
      }
    }
  }

  resolvedX = clamp(resolvedX, bounds.minX + playerRadius, bounds.maxX - playerRadius)
  resolvedZ = clamp(resolvedZ, bounds.minZ + playerRadius, bounds.maxZ - playerRadius)
  return { x: resolvedX, z: resolvedZ }
}

function resolveCircle(
  x: number,
  z: number,
  obstacle: Extract<ArenaObstacle, { kind: 'pillar' | 'rock' | 'brazier' }>,
  playerRadius: number,
): [number, number] {
  const dx = x - obstacle.x
  const dz = z - obstacle.z
  const minimumDistance = playerRadius + obstacle.radius
  const distanceSquared = dx * dx + dz * dz
  if (distanceSquared >= minimumDistance * minimumDistance) return [x, z]

  const distance = Math.sqrt(distanceSquared)
  if (distance < 1e-4) return [obstacle.x + minimumDistance, obstacle.z]

  const scale = minimumDistance / distance
  return [obstacle.x + dx * scale, obstacle.z + dz * scale]
}

function resolveBox(
  x: number,
  z: number,
  obstacle: Extract<ArenaObstacle, { kind: 'wall' | 'shrine' }>,
  playerRadius: number,
): [number, number] {
  const cosine = Math.cos(obstacle.rotation)
  const sine = Math.sin(obstacle.rotation)
  let localX = (x - obstacle.x) * cosine - (z - obstacle.z) * sine
  let localZ = (x - obstacle.x) * sine + (z - obstacle.z) * cosine
  const halfWidth = obstacle.width / 2
  const halfDepth = obstacle.depth / 2
  const closestX = clamp(localX, -halfWidth, halfWidth)
  const closestZ = clamp(localZ, -halfDepth, halfDepth)
  let separationX = localX - closestX
  let separationZ = localZ - closestZ
  const separationSquared = separationX * separationX + separationZ * separationZ

  if (separationSquared >= playerRadius * playerRadius) return [x, z]

  if (separationSquared < COLLISION_EPSILON_SQUARED) {
    const penetrationX = halfWidth - Math.abs(localX)
    const penetrationZ = halfDepth - Math.abs(localZ)

    if (penetrationX < penetrationZ) {
      localX = Math.sign(localX || 1) * (halfWidth + playerRadius)
    } else {
      localZ = Math.sign(localZ || 1) * (halfDepth + playerRadius)
    }
  } else {
    const separation = Math.sqrt(separationSquared)
    const scale = playerRadius / separation
    separationX *= scale
    separationZ *= scale
    localX = closestX + separationX
    localZ = closestZ + separationZ
  }

  return [
    obstacle.x + localX * cosine + localZ * sine,
    obstacle.z - localX * sine + localZ * cosine,
  ]
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value))
}

/** Project a scripted spawn into the closest clear patch, without pushing it outside the level. */
export function safeSpawn(x: number, z: number, radius: number, world: ArenaWorld): MutablePlanarPosition {
  if (!isPointBlockedByArena(x, z, radius, world)) return { x, z }
  for (let step = 1; step <= 28; step++) {
    const r = step * 0.42
    for (let direction = 0; direction < 16; direction++) {
      const theta = direction * Math.PI / 8
      const sx = x + r * Math.cos(theta)
      const sz = z + r * Math.sin(theta)
      if (!isPointBlockedByArena(sx, sz, radius, world)) return { x: sx, z: sz }
    }
  }
  return resolvePosition(x, z, { ...world, playerRadius: radius })
}
