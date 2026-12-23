import type { DungeonId } from '../dungeon/types'
import { getDungeonRoute } from '../dungeon/dungeonRoutes'
import { isPointWalkable } from '../dungeon/terrain'
import type { RandomSource } from '../loot/random'

export type WorldEventKind = 'treasureGoblin' | 'cursedChest'

export interface TreasureGoblinState {
  active: boolean
  x: number
  z: number
  rotationY: number
  hp: number
  maxHp: number
  remainingSeconds: number
  coinDropTimer: number
  escaped: boolean
  defeated: boolean
  areaName: string
}

export interface CursedChestState {
  active: boolean
  triggered: boolean
  completed: boolean
  x: number
  z: number
  remainingSeconds: number
  killsRequired: number
  killsDone: number
  areaName: string
}

export interface WorldEventsState {
  cooldownSeconds: number
  goblin: TreasureGoblinState
  cursedChest: CursedChestState
}

export interface WorldEventTick {
  goblinSpawned?: { x: number; z: number; areaName: string }
  goblinDroppedCoin?: { x: number; z: number; gold: number }
  goblinEscaped?: { x: number; z: number }
  chestSpawned?: { x: number; z: number; areaName: string }
  chestCompleted?: { x: number; z: number }
}

export function createWorldEventsState(): WorldEventsState {
  return {
    cooldownSeconds: 18,
    goblin: {
      active: false,
      x: 0,
      z: 0,
      rotationY: 0,
      hp: 0,
      maxHp: 0,
      remainingSeconds: 0,
      coinDropTimer: 0,
      escaped: false,
      defeated: false,
      areaName: '',
    },
    cursedChest: {
      active: false,
      triggered: false,
      completed: false,
      x: 0,
      z: 0,
      remainingSeconds: 0,
      killsRequired: 4,
      killsDone: 0,
      areaName: '',
    },
  }
}

export function resetWorldEventsState(state: WorldEventsState): void {
  state.cooldownSeconds = 18
  state.goblin.active = false
  state.goblin.escaped = false
  state.goblin.defeated = false
  state.cursedChest.active = false
  state.cursedChest.triggered = false
  state.cursedChest.completed = false
  state.cursedChest.killsDone = 0
}

export function spawnTreasureGoblin(
  state: WorldEventsState,
  dungeonId: DungeonId,
  random: RandomSource,
  heroX: number,
  heroZ: number,
): { x: number; z: number; areaName: string } {
  const route = getDungeonRoute(dungeonId)
  const candidates = route.ambientSpawnPoints.filter(
    (pt) => pt.z > -8.5 && Math.hypot(pt.x - heroX, pt.z - heroZ) >= 3.2,
  )
  const pick = candidates.length > 0
    ? candidates[Math.floor(random.next() * candidates.length)]
    : { x: 2.8, z: 3.4, areaName: route.zhRooms.combat }
  const maxHp = Math.round(135 * route.enemyHealthMultiplier)
  state.goblin = {
    active: true,
    x: pick.x,
    z: pick.z,
    rotationY: 0,
    hp: maxHp,
    maxHp,
    remainingSeconds: 22,
    coinDropTimer: 1.4,
    escaped: false,
    defeated: false,
    areaName: pick.areaName,
  }
  return { x: pick.x, z: pick.z, areaName: pick.areaName }
}

export function damageTreasureGoblin(
  state: WorldEventsState,
  amount: number,
): { hit: boolean; killed: boolean } {
  const g = state.goblin
  if (!g.active || g.defeated || g.escaped) return { hit: false, killed: false }
  g.hp = Math.max(0, g.hp - Math.max(1, Math.round(amount)))
  if (g.hp <= 0) {
    g.active = false
    g.defeated = true
    state.cooldownSeconds = 36
    return { hit: true, killed: true }
  }
  return { hit: true, killed: false }
}

export function triggerCursedChest(state: WorldEventsState): boolean {
  const c = state.cursedChest
  if (!c.active || c.triggered || c.completed) return false
  c.triggered = true
  c.remainingSeconds = 16
  c.killsRequired = 4
  c.killsDone = 0
  return true
}

export function registerCursedChestKill(state: WorldEventsState): boolean {
  const c = state.cursedChest
  if (!c.active || !c.triggered || c.completed) return false
  c.killsDone += 1
  if (c.killsDone >= c.killsRequired) {
    c.active = false
    c.completed = true
    state.cooldownSeconds = 38
    return true
  }
  return false
}

export function updateWorldEvents(
  state: WorldEventsState,
  dungeonId: DungeonId,
  heroX: number,
  heroZ: number,
  deltaSeconds: number,
  random: RandomSource,
  enabled: boolean,
): WorldEventTick {
  const tick: WorldEventTick = {}
  if (!enabled) return tick
  const dt = Math.max(0, Math.min(0.1, deltaSeconds))

  // Update active Treasure Goblin (flees hero, drops coins, escapes at 0s)
  if (state.goblin.active) {
    const g = state.goblin
    g.remainingSeconds = Math.max(0, g.remainingSeconds - dt)
    const dx = g.x - heroX
    const dz = g.z - heroZ
    const dist = Math.hypot(dx, dz)
    if (dist < 11.5) {
      const fleeSpeed = dist < 5.0 ? 3.45 : 2.35
      const dirX = dist > 0.05 ? dx / dist : Math.cos(g.remainingSeconds * 2)
      const dirZ = dist > 0.05 ? dz / dist : Math.sin(g.remainingSeconds * 2)
      // Add slight serpentine weave so goblin stays inside walkable arena
      const weave = Math.sin(g.remainingSeconds * 3.1) * 0.45
      const nx = dirX - dirZ * weave
      const nz = dirZ + dirX * weave
      const len = Math.hypot(nx, nz) || 1
      const candX = g.x + (nx / len) * fleeSpeed * dt
      const candZ = Math.min(11.0, Math.max(-7.5, g.z + (nz / len) * fleeSpeed * dt))
      const next = isPointWalkable(dungeonId, candX, candZ, 0.55)
        ? { x: candX, z: candZ }
        : isPointWalkable(dungeonId, candX, g.z, 0.55)
          ? { x: candX, z: g.z }
          : isPointWalkable(dungeonId, g.x, candZ, 0.55)
            ? { x: g.x, z: candZ }
            : { x: g.x, z: g.z }
      g.rotationY = Math.atan2(next.x - g.x, next.z - g.z)
      g.x = next.x
      g.z = next.z
    }
    g.coinDropTimer -= dt
    if (g.coinDropTimer <= 0) {
      g.coinDropTimer = 1.65
      tick.goblinDroppedCoin = { x: g.x, z: g.z, gold: 18 + Math.floor(random.next() * 14) }
    }
    if (g.remainingSeconds <= 0) {
      g.active = false
      g.escaped = true
      state.cooldownSeconds = 30
      tick.goblinEscaped = { x: g.x, z: g.z }
    }
    return tick
  }

  // Update active Cursed Chest countdown
  if (state.cursedChest.active) {
    const c = state.cursedChest
    if (c.triggered) {
      c.remainingSeconds = Math.max(0, c.remainingSeconds - dt)
      if (c.remainingSeconds <= 0) {
        c.active = false
        c.triggered = false
        state.cooldownSeconds = 32
      }
    }
    return tick
  }

  // Periodic world event spawner
  state.cooldownSeconds -= dt
  if (state.cooldownSeconds <= 0) {
    if (random.next() < 0.62) {
      tick.goblinSpawned = spawnTreasureGoblin(state, dungeonId, random, heroX, heroZ)
    } else {
      const route = getDungeonRoute(dungeonId)
      const candidates = route.ambientSpawnPoints.filter((pt) => pt.z > -6.5 && pt.z < 9.5)
      const pick = candidates.length > 0
        ? candidates[Math.floor(random.next() * candidates.length)]
        : { x: -3.2, z: 3.4, areaName: route.zhRooms.combat }
      state.cursedChest = {
        active: true,
        triggered: false,
        completed: false,
        x: pick.x,
        z: pick.z,
        remainingSeconds: 16,
        killsRequired: 4,
        killsDone: 0,
        areaName: pick.areaName,
      }
      tick.chestSpawned = { x: pick.x, z: pick.z, areaName: pick.areaName }
    }
  }
  return tick
}
