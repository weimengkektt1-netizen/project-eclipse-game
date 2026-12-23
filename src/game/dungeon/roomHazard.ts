import { resolveHostileStrike } from '../combat/damageSystem'
import type { CombatEvent } from '../combat/types'
import { getPlayerEntity } from '../simulation/gameState'
import type { GameState, HostileEntityState } from '../simulation/types'
import type { DungeonId, DungeonPhase, DungeonState } from './types'

const TIMING: Readonly<Record<DungeonId, { warning: number; live: number; rest: number; damage: number } | null>> = {
  gloamSanctum: null,
  bambooMists: null,
  cinderVault: { warning: 1.48, live: 0.42, rest: 4.1, damage: 12 },
  frostAbyss: { warning: 1.5, live: 2.4, rest: 4.2, damage: 11 },
  eclipseSpire: { warning: 1.52, live: 2.64, rest: 3.8, damage: 10 },
  ancientTomb: { warning: 1.4, live: 0.46, rest: 3.8, damage: 14 },
}
const ARC = Math.PI / 3
export const VENT_RADIUS = 1.56
export const BEAM_HALF_WIDTH = 0.145
export const BEAM_LENGTH = 4.82

export interface RoomHazard {
  kind: 'none' | 'vent' | 'beam'
  stage: 'rest' | 'warning' | 'live'
  route: DungeonId | null
  room: DungeonPhase | null
  remaining: number
  progress: number
  x: number
  z: number
  angle: number
  direction: 1 | -1
  contacted: boolean
}

export function createRoomHazard(): RoomHazard {
  return {
    kind: 'none', stage: 'rest', route: null, room: null,
    remaining: 1.38, progress: 0, x: 0, z: 0, angle: 0, direction: 1, contacted: false,
  }
}

export function resetRoomHazard(zone: RoomHazard): void {
  Object.assign(zone, createRoomHazard())
}

function livingDefender(game: GameState, dungeon: Readonly<DungeonState>): HostileEntityState | null {
  if (dungeon.phase === 'elite') {
    const entity = dungeon.eliteEnemyId !== null && game.entities.get(dungeon.eliteEnemyId)
    return entity && entity.kind === 'enemy' && !entity.components.health.isDead ? entity : null
  }
  for (const id of dungeon.normalEnemyIds) {
    const entity = game.entities.get(id)
    if (entity && entity.kind === 'enemy' && !entity.components.health.isDead) return entity
  }
  return null
}

/** Keep the rotating tips on the raised combat platform, away from its cut-away corners. */
export function beamReach(zone: RoomHazard): number {
  const availableZ = zone.room === 'elite' ? 1.67 : 1.83
  return Math.min(BEAM_LENGTH, availableZ / Math.max(0.001, Math.abs(Math.sin(zone.angle))))
}

export function touchesHazard(zone: RoomHazard, x: number, z: number, radius: number): boolean {
  const dx = x - zone.x, dz = z - zone.z
  if (zone.kind === 'vent') return dx * dx + dz * dz <= (VENT_RADIUS + radius) ** 2
  if (zone.kind !== 'beam') return false
  const cos = Math.cos(zone.angle), sin = Math.sin(zone.angle)
  const along = Math.max(0, Math.abs(dx * cos - dz * sin) - beamReach(zone))
  const across = Math.max(0, Math.abs(dx * sin + dz * cos) - BEAM_HALF_WIDTH)
  return along * along + across * across <= radius * radius
}

/** Run on simulation time. Pausing a menu stops the preview and collision on the same tick. */
export function updateRoomHazard(
  zone: RoomHazard, dungeon: Readonly<DungeonState>, game: GameState, delta: number,
  damageMultiplier: number, emit: (event: CombatEvent) => void,
): void {
  if (game.mode === 'paused') return
  const { id, phase } = dungeon
  const player = getPlayerEntity(game)
  const timing = TIMING[id]
  if (game.mode !== 'playing' || !timing || player.components.health.isDead
    || (phase !== 'combat' && phase !== 'elite')) {
    if (zone.kind !== 'none') resetRoomHazard(zone)
    return
  }
  const defender = livingDefender(game, dungeon)
  if (!defender) {
    if (zone.kind !== 'none') resetRoomHazard(zone)
    return
  }
  if (zone.room !== phase || zone.route !== id) {
    resetRoomHazard(zone)
    zone.kind = id === 'cinderVault' || id === 'ancientTomb' ? 'vent' : 'beam'
    zone.route = id
    zone.room = phase
  }
  const position = player.components.transform.position
  zone.remaining = Math.max(0, zone.remaining - Math.max(0, delta))
  if (zone.remaining === 0) {
    if (zone.stage === 'rest') {
      zone.stage = 'warning'
      zone.remaining = timing.warning
      zone.contacted = false
      if (zone.kind === 'vent') {
        // The fissure never follows a player after its first tell.
        zone.x = position.x
        zone.z = position.z
      } else {
        zone.x = 0
        zone.z = phase === 'combat' ? 3.65 : -3.32
        zone.angle = -ARC * zone.direction
      }
    } else if (zone.stage === 'warning') {
      zone.stage = 'live'
      zone.remaining = timing.live
    } else {
      zone.stage = 'rest'
      zone.remaining = timing.rest
      zone.direction = zone.direction === 1 ? -1 : 1
    }
  }
  zone.progress = 1 - zone.remaining / timing[zone.stage]
  if (zone.stage !== 'live') return
  if (zone.kind === 'beam') zone.angle = (2 * zone.progress - 1) * ARC * zone.direction

  // A vent strikes only at eruption. A beam can be crossed once with a timed dodge.
  if (zone.contacted) return
  const hit = touchesHazard(zone, position.x, position.z, player.components.collider.radius)
  if (zone.kind === 'vent' || hit) zone.contacted = true
  if (hit) resolveHostileStrike(defender, player, Math.round(timing.damage * damageMultiplier), false, emit)
}
