import { createPlayerEntity } from './classes'
import type { EntityId, GameState, PlayerClassId, PlayerEntityState } from './types'

export function createGameState(classId: PlayerClassId = 'barbarian'): GameState {
  const state: GameState = {
    mode: 'playing',
    playerId: 0,
    lockedTargetId: null,
    nextEntityId: 1,
    entities: new Map(),
    nextEffectId: 1,
    projectiles: [],
    areaEffects: [],
  }

  const playerId = allocateEntityId(state)
  state.playerId = playerId
  state.entities.set(playerId, createPlayerEntity(playerId, classId))

  return state
}

/**
 * Restores a fresh run in place so systems holding the state object keep a valid reference.
 * Returns the newly created player entity.
 */
export function resetGameState(state: GameState, classId?: PlayerClassId): PlayerEntityState {
  const existing = state.entities.get(state.playerId)
  const resolvedClass: PlayerClassId = classId ?? (existing?.kind === 'player' ? existing.classId : 'barbarian')
  state.mode = 'playing'
  state.entities.clear()
  state.lockedTargetId = null
  state.projectiles.length = 0
  state.areaEffects.length = 0
  state.nextEntityId = 1
  state.nextEffectId = 1
  const playerId = allocateEntityId(state)
  state.playerId = playerId
  const player = createPlayerEntity(playerId, resolvedClass)
  state.entities.set(playerId, player)
  return player
}

export function allocateEntityId(state: GameState): EntityId {
  const id = state.nextEntityId
  state.nextEntityId += 1
  return id
}

export function allocateEffectId(state: GameState): number {
  const id = state.nextEffectId
  state.nextEffectId += 1
  return id
}

export function getPlayerEntity(state: GameState): PlayerEntityState {
  const player = state.entities.get(state.playerId)
  if (!player || player.kind !== 'player') {
    throw new Error(`Player entity ${state.playerId} is missing from the game state.`)
  }

  return player
}
