import { createBarbarianEntity } from './barbarian'
import type { EntityId, GameState, PlayerEntityState } from './types'

export function createGameState(): GameState {
  const playerId = 1
  const player = createBarbarianEntity(playerId)

  return {
    mode: 'playing',
    playerId,
    nextEntityId: playerId + 1,
    entities: new Map([[playerId, player]]),
  }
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
