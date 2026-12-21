import { movePlayerWithinArena } from '../collision'
import { getClassDefinition } from '../simulation/classes'
import type { ArenaWorld } from '../world'
import type { CombatEvent } from './types'
import type {
  CameraMovementBasis,
  PlayerClassId,
  PlayerEntityState,
  PlayerMovementInput,
  TouchMovementInput,
} from '../simulation/types'

export const DODGE_DURATION_SECONDS = 0.42
export const DODGE_DISTANCE = 2.4
export const DODGE_COOLDOWN_SECONDS = 1.2
export const DODGE_INVULNERABILITY_SECONDS = 0.3

export function getDodgeCooldownSeconds(classId: PlayerClassId): number {
  return getClassDefinition(classId).dodge.cooldown
}

const INPUT_DEAD_ZONE_SQUARED = 0.01

export function startDodge(
  player: PlayerEntityState,
  keyboard: Readonly<PlayerMovementInput>,
  touch: Readonly<TouchMovementInput>,
  lastTouch: Readonly<TouchMovementInput>,
  camera: Readonly<CameraMovementBasis>,
  emit: (event: CombatEvent) => void,
): boolean {
  const dodge = player.combat.dodge
  if (
    player.components.health.isDead
    || dodge.active
    || dodge.cooldownRemaining > 0
  ) {
    return false
  }

  const dodgeSpec = getClassDefinition(player.classId).dodge
  resolveDirection(player, keyboard, touch, lastTouch, camera, dodge.direction)
  dodge.active = true
  dodge.elapsed = 0
  dodge.remaining = dodgeSpec.duration
  dodge.cooldownRemaining = dodgeSpec.cooldown
  dodge.invulnerabilityRemaining = dodgeSpec.invulnerability

  const attack = player.combat.basicAttack
  if (attack.phase !== 'ready') {
    attack.phase = 'ready'
    attack.phaseElapsed = 0
    attack.comboStage = 0
    attack.comboWindowRemaining = 0
    attack.queuedInput = false
    attack.hitResolved = false
  }

  emit({
    type: 'dodgeStarted',
    entityId: player.id,
    direction: dodge.direction,
    audioCue: 'dodge',
  })
  return true
}

export function updateDodge(
  player: PlayerEntityState,
  deltaSeconds: number,
  world: ArenaWorld,
): number {
  const dodge = player.combat.dodge
  const delta = Math.max(0, deltaSeconds)
  dodge.cooldownRemaining = Math.max(0, dodge.cooldownRemaining - delta)
  dodge.invulnerabilityRemaining = Math.max(0, dodge.invulnerabilityRemaining - delta)
  player.combat.hitFlashRemaining = Math.max(0, player.combat.hitFlashRemaining - delta)
  if (player.components.health.isDead) player.combat.deathElapsed += delta

  if (!dodge.active || player.components.health.isDead) return 0

  const dodgeSpec = getClassDefinition(player.classId).dodge
  const step = Math.min(delta, dodge.remaining)
  const speed = dodgeSpec.distance / dodgeSpec.duration
  movePlayerWithinArena(
    player.components.transform.position,
    dodge.direction,
    speed * step,
    world,
  )

  dodge.elapsed += step
  dodge.remaining = Math.max(0, dodge.remaining - step)
  if (dodge.remaining === 0) dodge.active = false
  return speed
}

function resolveDirection(
  player: PlayerEntityState,
  keyboard: Readonly<PlayerMovementInput>,
  touch: Readonly<TouchMovementInput>,
  lastTouch: Readonly<TouchMovementInput>,
  camera: Readonly<CameraMovementBasis>,
  output: { x: number; z: number },
): void {
  const touchLengthSquared = touch.x * touch.x + touch.forward * touch.forward
  const keyboardLengthSquared = keyboard.x * keyboard.x + keyboard.forward * keyboard.forward
  const lastTouchLengthSquared = lastTouch.x * lastTouch.x + lastTouch.forward * lastTouch.forward

  if (touchLengthSquared > INPUT_DEAD_ZONE_SQUARED) {
    output.x = camera.rightX * touch.x + camera.forwardX * touch.forward
    output.z = camera.rightZ * touch.x + camera.forwardZ * touch.forward
  } else if (lastTouchLengthSquared > INPUT_DEAD_ZONE_SQUARED) {
    output.x = camera.rightX * lastTouch.x + camera.forwardX * lastTouch.forward
    output.z = camera.rightZ * lastTouch.x + camera.forwardZ * lastTouch.forward
  } else if (keyboardLengthSquared > INPUT_DEAD_ZONE_SQUARED) {
    output.x = camera.rightX * keyboard.x + camera.forwardX * keyboard.forward
    output.z = camera.rightZ * keyboard.x + camera.forwardZ * keyboard.forward
  } else {
    const facing = player.components.transform.rotationY
    output.x = Math.sin(facing)
    output.z = Math.cos(facing)
  }

  const lengthSquared = output.x * output.x + output.z * output.z
  if (lengthSquared > 0) {
    const inverseLength = 1 / Math.sqrt(lengthSquared)
    output.x *= inverseLength
    output.z *= inverseLength
  } else {
    const facing = player.components.transform.rotationY
    output.x = Math.sin(facing)
    output.z = Math.cos(facing)
  }
}
