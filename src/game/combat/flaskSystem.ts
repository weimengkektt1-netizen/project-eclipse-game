import type { PlayerEntityState } from '../simulation/types'

export const FLASK_COOLDOWN_SECONDS = 2.5
export const FLASK_HEAL_FRACTION = 0.45

export function updateFlask(
  player: PlayerEntityState,
  flaskPressed: boolean,
  deltaSeconds: number,
): number {
  const flask = player.combat.flask
  flask.cooldownRemaining = Math.max(0, flask.cooldownRemaining - Math.max(0, deltaSeconds))
  if (!flaskPressed) return 0

  const health = player.components.health
  if (
    health.isDead
    || flask.charges <= 0
    || flask.cooldownRemaining > 0
    || health.current >= health.maximum
  ) {
    return 0
  }

  flask.charges -= 1
  flask.cooldownRemaining = FLASK_COOLDOWN_SECONDS
  const before = health.current
  health.current = Math.min(health.maximum, health.current + Math.round(health.maximum * FLASK_HEAL_FRACTION))
  return health.current - before
}

export function refillFlaskCharge(player: PlayerEntityState, amount = 1): boolean {
  const flask = player.combat.flask
  if (flask.charges >= flask.maxCharges || amount <= 0) return false
  flask.charges = Math.min(flask.maxCharges, flask.charges + amount)
  return true
}
