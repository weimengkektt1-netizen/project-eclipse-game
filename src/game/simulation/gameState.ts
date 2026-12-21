import { createBarbarianEntity } from './barbarian'
import type { EntityId, GameState, PlayerEntityState } from './types'

export function createGameState(): GameState {
  const state: GameState = {
    mode: 'playing',
    playerId: 0,
    nextEntityId: 1,
    entities: new Map(),
  }

  const playerId = allocateEntityId(state)
  state.playerId = playerId
  state.entities.set(playerId, createBarbarianEntity(playerId))

  return state
}

/**
 * Restores a fresh run in place so systems holding the state object keep a valid reference.
 * Returns the newly created player entity.
 */
export function resetGameState(state: GameState): PlayerEntityState {
  state.mode = 'playing'
  state.entities.clear()
  state.nextEntityId = 1
  const playerId = allocateEntityId(state)
  state.playerId = playerId
  const player = createBarbarianEntity(playerId)
  state.entities.set(playerId, player)
  return player
}

export function allocateEntityId(state: GameState): EntityId {
  const id = state.nextEntityId
  state.nextEntityId += 1
  return id
}

export function getPlayerEntity(state: GameState): PlayerEntityState {
  const player = state.entities.get(state.playerId)
  if (!player || player.kind !== 'player') {
    throw new Error(`Player entity ${state.playerId} is missing from the game state.`)
  }

  return player
}
