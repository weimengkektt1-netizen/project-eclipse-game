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
    const score = entity.id === state.lockedTargetId ? -Infinity : distance - dot * 2.2
    if (score < bestScore) {
      bestScore = score
      bestTarget = entity
      if (distance <= 1e-6) {
        bestDx = facingX
        bestDz = facingZ
      } else {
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

export const LOCK_RANGE = 9

function inReach(player: Readonly<PlayerEntityState>, target: HostileEntityState): boolean {
  const a = player.components.transform.position
  const b = target.components.transform.position
  return !target.components.health.isDead && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= LOCK_RANGE ** 2
}

/** Drop dead, removed or distant targets without changing any save data. */
export function resolveLock(state: GameState, player: Readonly<PlayerEntityState>): HostileEntityState | null {
  if (state.lockedTargetId === null) return null
  const target = state.entities.get(state.lockedTargetId)
  if (target && target.kind !== 'player' && !player.components.health.isDead && inReach(player, target)) {
    return target
  }
  state.lockedTargetId = null
  return null
}

/** Use stable entity order so approaching monsters cannot shuffle the cycle. */
export function cycleLock(state: GameState, player: Readonly<PlayerEntityState>): void {
  if (state.mode !== 'playing' || player.components.health.isDead) return
  const choices: HostileEntityState[] = []
  for (const entity of state.entities.values()) {
    if (entity.kind !== 'player' && inReach(player, entity)) choices.push(entity)
  }
  const previous = resolveLock(state, player)
  if (choices.length === 0) return
  if (!previous) {
    // Start with the next target after the current automatic aim.
    const auto = findRangedAim(state, player, LOCK_RANGE).target
    const index = auto ? choices.indexOf(auto) : -1
    state.lockedTargetId = choices[(index + 1) % choices.length].id
    return
  }
  state.lockedTargetId = choices.length === 1 ? null : choices[(choices.indexOf(previous) + 1) % choices.length].id
}
