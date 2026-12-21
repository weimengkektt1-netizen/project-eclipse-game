import { getClassDefinition } from '../simulation/classes'
import type { PlayerEntityState } from '../simulation/types'

export function gainResource(player: PlayerEntityState, amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0 || player.components.health.isDead) return 0
  const resource = player.components.resource
  const before = resource.current
  resource.current = Math.min(resource.maximum, resource.current + amount)
  return resource.current - before
}

export function spendResource(player: PlayerEntityState, amount: number): boolean {
  if (!Number.isFinite(amount) || amount < 0 || player.components.health.isDead) return false
  const resource = player.components.resource
  if (resource.current < amount) return false
  resource.current = Math.max(0, resource.current - amount)
  return true
}

export function updatePlayerResource(player: PlayerEntityState, deltaSeconds: number): void {
  if (player.components.health.isDead) return
  const regen = getClassDefinition(player.classId).resource.regenPerSecond
  if (regen <= 0) return
  const resource = player.components.resource
  resource.current = Math.min(resource.maximum, resource.current + regen * Math.max(0, deltaSeconds))
}
