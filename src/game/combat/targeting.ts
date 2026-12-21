import type {
  GameState,
  HostileEntityState,
  PlanarDirection,
  PlayerEntityState,
} from '../simulation/types'

export interface RangedAimResult {
  direction: PlanarDirection
  target: HostileEntityState | null
}

/**
 * Mobile-friendly ranged target assist: selects the best living hostile within `maxRange`,
 * giving a modest preference to targets in front of the player while still locking onto nearby
 * threats so ranged classes never depend on tiny touch targets.
 */
export function findRangedAim(
  state: Readonly<GameState>,
  player: Readonly<PlayerEntityState>,
  maxRange: number,
): RangedAimResult {
  const transform = player.components.transform
  const facingX = Math.sin(transform.rotationY)
  const facingZ = Math.cos(transform.rotationY)

  let bestTarget: HostileEntityState | null = null
  let bestScore = Number.POSITIVE_INFINITY
  let bestDx = facingX
  let bestDz = facingZ

  for (const entity of state.entities.values()) {
    if (
      (entity.kind !== 'enemy' && entity.kind !== 'boss')
      || entity.components.health.isDead
    ) continue

    const dx = entity.components.transform.position.x - transform.position.x
    const dz = entity.components.transform.position.z - transform.position.z
    const distance = Math.hypot(dx, dz)
    const effectiveRange = maxRange + entity.components.collider.radius
    if (distance > effectiveRange) continue

    const dot = distance > 1e-6 ? (dx * facingX + dz * facingZ) / distance : 1
    // Modest facing preference (up to 2.2 units), never ignores a close enemy behind the player.
    const score = distance - dot * 2.2
    if (score < bestScore) {
      bestScore = score
      bestTarget = entity
      if (distance > 1e-6) {
        bestDx = dx / distance
        bestDz = dz / distance
      }
    }
  }

  return {
    direction: { x: bestDx, z: bestDz },
    target: bestTarget,
  }
}
