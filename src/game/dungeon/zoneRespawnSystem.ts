import { assignEliteAffix } from '../combat/eliteAffixes'
import type { RandomSource } from '../loot/random'
import { createAshenReaverEliteEntity } from '../simulation/ashenReaverElite'
import { createEnemyEntity } from '../simulation/enemies'
import { allocateEntityId, getPlayerEntity } from '../simulation/gameState'
import type { EntityId, GameState } from '../simulation/types'
import { DUNGEON_GATES } from './dungeonRoom'
import { BLOOD_MOON_MODIFIER, getDungeonRoute } from './dungeonRoutes'
import { isPointWalkable } from './terrain'
import type { DungeonState } from './types'

export interface ZoneRespawnState {
  timer: number
  ambientEnemyIds: EntityId[]
  totalSpawned: number
  lastAreaName: string | null
}

export interface ZoneRespawnEvent {
  readonly areaName: string
  readonly x: number
  readonly z: number
  readonly spawnedIds: readonly EntityId[]
  readonly hasElite: boolean
  readonly zoneLevel: number
}

const INITIAL_RESPAWN_DELAY = 3.2
const MIN_PLAYER_DISTANCE = 4.6

export function createZoneRespawnState(): ZoneRespawnState {
  return {
    timer: INITIAL_RESPAWN_DELAY,
    ambientEnemyIds: [],
    totalSpawned: 0,
    lastAreaName: null,
  }
}

export function resetZoneRespawnState(state: ZoneRespawnState, initialDelay = INITIAL_RESPAWN_DELAY): void {
  state.timer = initialDelay
  state.ambientEnemyIds.length = 0
  state.totalSpawned = 0
  state.lastAreaName = null
}

/**
 * Computes the minimum reachable Z coordinate based on currently opened dungeon gates,
 * ensuring roaming monsters only spawn in zones the hero can physically engage.
 */
function getReachableMinZ(dungeon: Readonly<DungeonState>): number {
  const combatGateZ = DUNGEON_GATES.find((g) => g.id === 'combatGate')?.z ?? 0.35
  const bossGateZ = DUNGEON_GATES.find((g) => g.id === 'bossGate')?.z ?? -6.15
  if (!dungeon.openedGates.combatGate) return combatGateZ + 0.9
  if (!dungeon.openedGates.bossGate) return bossGateZ + 0.9
  return -999
}

/**
 * Pure simulation tick for periodic random open-zone monster respawning.
 * Keeps every map alive with fixed-level roaming monster packs & occasional Elites
 * without exceeding the zone's active monster budget or spawning behind locked gates.
 */
export function updateZoneRespawns(
  game: GameState,
  dungeon: Readonly<DungeonState>,
  state: ZoneRespawnState,
  random: RandomSource,
  deltaSeconds: number,
): ZoneRespawnEvent | null {
  // Always prune defeated/deleted ambient IDs first
  for (let i = state.ambientEnemyIds.length - 1; i >= 0; i -= 1) {
    const entity = game.entities.get(state.ambientEnemyIds[i])
    if (!entity || entity.kind !== 'enemy' || entity.components.health.isDead) {
      state.ambientEnemyIds.splice(i, 1)
    }
  }

  if (game.mode !== 'playing') return null
  const player = getPlayerEntity(game)
  if (player.components.health.isDead) return null

  const route = getDungeonRoute(dungeon.id)
  if (route.ambientSpawnPoints.length === 0 || route.maxAmbientMonsters <= 0) return null

  state.timer = Math.max(0, state.timer - Math.max(0, deltaSeconds))
  if (state.timer > 0) return null

  state.timer = route.respawnIntervalSeconds
  const availableSlots = route.maxAmbientMonsters - state.ambientEnemyIds.length
  if (availableSlots <= 0) return null

  const minReachableZ = getReachableMinZ(dungeon)
  const pPos = player.components.transform.position
  const candidates = route.ambientSpawnPoints.filter(
    (pt) => pt.z >= minReachableZ && isPointWalkable(dungeon.id, pt.x, pt.z, 0.9),
  )
  if (candidates.length === 0) return null

  // Prefer clearings safely away from the player so monsters materialize with dramatic foresight
  const safeDistanceCandidates = candidates.filter(
    (pt) => Math.hypot(pt.x - pPos.x, pt.z - pPos.z) >= MIN_PLAYER_DISTANCE,
  )
  const pool = safeDistanceCandidates.length > 0 ? safeDistanceCandidates : candidates
  const chosen = pool[Math.floor(random.next() * pool.length) % pool.length]

  const packSize = Math.min(availableSlots, 2 + (random.next() < 0.45 ? 1 : 0))
  const hpMult = route.enemyHealthMultiplier
    * (dungeon.bloodMoon ? BLOOD_MOON_MODIFIER.enemyHealthMultiplier : 1)
  const spawnedIds: EntityId[] = []
  let hasElite = false

  for (let i = 0; i < packSize; i += 1) {
    const angle = (i / Math.max(1, packSize)) * Math.PI * 2 + random.next() * 0.9
    const offsetR = packSize === 1 ? 0 : 1.05
    let sx = chosen.x + Math.cos(angle) * offsetR
    let sz = chosen.z + Math.sin(angle) * offsetR
    if (!isPointWalkable(dungeon.id, sx, sz, 0.7)) {
      sx = chosen.x
      sz = chosen.z
    }

    const id = allocateEntityId(game)
    const spawnElite = i === 0 && !hasElite && random.next() < route.ambientEliteChance
    const enemy = spawnElite
      ? createAshenReaverEliteEntity(id, { x: sx, z: sz })
      : createEnemyEntity(
          id,
          route.ambientEcology[Math.floor(random.next() * route.ambientEcology.length) % route.ambientEcology.length],
          { x: sx, z: sz },
        )

    if (spawnElite) {
      assignEliteAffix(enemy)
      hasElite = true
    }

    if (hpMult !== 1) {
      const scaled = Math.round(enemy.components.health.maximum * hpMult)
      enemy.components.health.maximum = scaled
      enemy.components.health.current = scaled
    }
    enemy.leashRadius = 15
    game.entities.set(id, enemy)
    state.ambientEnemyIds.push(id)
    spawnedIds.push(id)
  }

  state.totalSpawned += spawnedIds.length
  state.lastAreaName = chosen.areaName

  return {
    areaName: chosen.areaName,
    x: chosen.x,
    z: chosen.z,
    spawnedIds,
    hasElite,
    zoneLevel: route.fixedLevel,
  }
}
