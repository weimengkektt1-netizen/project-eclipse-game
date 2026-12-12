import { createBarbarianEntity } from './barbarian'
import { createAshenReaverEntity } from './ashenReaver'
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
  const enemyId = allocateEntityId(state)
  state.entities.set(enemyId, createAshenReaverEntity(enemyId))

  return state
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
