import { getPlayerEntity } from '../simulation/gameState'
import { updatePlayerMovement } from '../simulation/playerMovement'
import type {
  CameraMovementBasis,
  GameState,
  PlayerMovementInput,
  TouchMovementInput,
} from '../simulation/types'
import type { ArenaWorld } from '../world'
import { updateBasicAttack } from './attackSystem'
import { updateDodge, startDodge } from './dodgeSystem'
import { updateEnemy } from './enemySystem'
import type { CombatEvent } from './types'

const MAX_SIMULATION_DELTA = 0.05

export interface CombatInputFrame {
  attackPressed: boolean
  dodgePressed: boolean
  keyboard: Readonly<PlayerMovementInput>
  touch: Readonly<TouchMovementInput>
  lastTouch: Readonly<TouchMovementInput>
  camera: Readonly<CameraMovementBasis>
}

export class CombatSystem {
  private readonly playerWorld: ArenaWorld
  private readonly enemyWorld: ArenaWorld
  private readonly playerMovementDirection = { x: 0, z: 0 }
  private readonly enemyMovementDirection = { x: 0, z: 0 }

  constructor(world: ArenaWorld) {
    this.playerWorld = world
    this.enemyWorld = {
      bounds: world.bounds,
      playerRadius: 0.42,
      obstacles: world.obstacles,
    }
  }

  update(
    state: GameState,
    input: Readonly<CombatInputFrame>,
    deltaSeconds: number,
    emit: (event: CombatEvent) => void,
  ): number {
    if (state.mode !== 'playing') return 0

    const delta = Math.min(Math.max(deltaSeconds, 0), MAX_SIMULATION_DELTA)
    const player = getPlayerEntity(state)
    const dodgeWasActive = player.combat.dodge.active

    if (input.dodgePressed) {
      startDodge(
        player,
        input.keyboard,
        input.touch,
        input.lastTouch,
        input.camera,
        emit,
      )
    }

    const dodgeStarted = !dodgeWasActive && player.combat.dodge.active
    const dashSpeed = updateDodge(player, delta, this.playerWorld)
    let movementSpeed = 0
    if (!player.components.health.isDead) {
      movementSpeed = dodgeWasActive || dodgeStarted
        ? dashSpeed
        : updatePlayerMovement(
          state.mode,
          player,
          input.keyboard,
          input.touch,
          input.camera,
          delta,
          this.playerWorld,
          this.playerMovementDirection,
        )
    }

    updateBasicAttack(state, player, input.attackPressed, delta, emit)

    for (const entity of state.entities.values()) {
      if (entity.kind !== 'enemy') continue
      updateEnemy(
        entity,
        player,
        delta,
        this.enemyWorld,
        this.enemyMovementDirection,
        emit,
      )
    }

    return player.components.health.isDead ? 0 : movementSpeed
  }
}
