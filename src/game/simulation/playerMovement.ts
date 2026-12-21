import { movePlayerWithinArena } from '../collision'
import type { ArenaWorld } from '../world'
import { getClassDefinition } from './classes'
import type {
  CameraMovementBasis,
  GameMode,
  PlanarDirection,
  PlayerEntityState,
  PlayerMovementInput,
  TouchMovementInput,
} from './types'

const MAX_DELTA_SECONDS = 0.05

export function updatePlayerMovement(
  mode: GameMode,
  player: PlayerEntityState,
  keyboard: Readonly<PlayerMovementInput>,
  touch: Readonly<TouchMovementInput>,
  camera: Readonly<CameraMovementBasis>,
  deltaSeconds: number,
  world: ArenaWorld,
  direction: PlanarDirection,
): number {
  if (mode !== 'playing') return 0

  const horizontal = clamp(keyboard.x + touch.x, -1, 1)
  const forward = clamp(keyboard.forward + touch.forward, -1, 1)
  direction.x = camera.rightX * horizontal + camera.forwardX * forward
  direction.z = camera.rightZ * horizontal + camera.forwardZ * forward

  const lengthSquared = direction.x * direction.x + direction.z * direction.z
  const isMoving = lengthSquared > 0
  if (isMoving) {
    const inverseLength = 1 / Math.sqrt(lengthSquared)
    direction.x *= inverseLength
    direction.z *= inverseLength
  }

  const classDef = getClassDefinition(player.classId)
  const buffSpeed = player.combat.buffs.speedBonusRemaining > 0
    ? player.combat.buffs.speedBonusMultiplier
    : 1
  const statSpeed = player.components.stats.moveSpeedMultiplier || 1
  const speed = isMoving
    ? classDef.movementSpeed * (keyboard.sprint ? classDef.sprintMultiplier : 1) * buffSpeed * statSpeed
    : 0
  const delta = clamp(deltaSeconds, 0, MAX_DELTA_SECONDS)
  const transform = player.components.transform

  movePlayerWithinArena(
    transform.position,
    direction,
    speed * delta,
    world,
  )

  if (isMoving) {
    transform.rotationY = Math.atan2(direction.x, direction.z)
  }

  return speed
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value))
}
