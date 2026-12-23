import { endBossEncounter } from './dungeonFlow'
import { safeSpawn } from '../collision'
import type { ArenaWorld } from '../world'
import { createEnemyEntity } from '../simulation/enemies'
import { assignEliteAffix } from '../combat/eliteAffixes'
import { createDungeonBoss } from '../simulation/dungeonBosses'
import { allocateEntityId, getPlayerEntity } from '../simulation/gameState'
import type { EnemyType, EntityId, GameState } from '../simulation/types'
import type { DungeonWorldRuntime } from './dungeonWorld'
import { BLOOD_MOON_MODIFIER, DUNGEON_IDS } from './dungeonRoutes'

export type RiftCrestTier = 'none' | 'rare' | 'legendary'

export interface EndlessRiftState {
  terrain?: ArenaWorld
  active: boolean
  floor: number
  waveEntityIds: EntityId[]
  intermissionRemaining: number
  totalFloorsCleared: number
  /** Diablo Immortal Elder Rift Crest modifier & 0..100% Progress Orb meter */
  crestTier: RiftCrestTier
  riftProgress: number
  guardianSpawned: boolean
}

export function createEndlessRiftState(): EndlessRiftState {
  return {
    active: false,
    floor: 0,
    waveEntityIds: [],
    intermissionRemaining: 0,
    totalFloorsCleared: 0,
    crestTier: 'none',
    riftProgress: 0,
    guardianSpawned: false,
  }
}

export function resetEndlessRiftState(state: EndlessRiftState): void {
  state.active = false
  state.terrain = undefined
  state.floor = 0
  state.waveEntityIds.length = 0
  state.intermissionRemaining = 0
  state.totalFloorsCleared = 0
  state.crestTier = 'none'
  state.riftProgress = 0
  state.guardianSpawned = false
}

export function addRiftProgress(state: EndlessRiftState, amount: number): boolean {
  if (!state.active || state.guardianSpawned) return false
  state.riftProgress = Math.min(100, Math.max(0, state.riftProgress + amount))
  return state.riftProgress >= 100
}

export function getRiftRewardMultipliers(floor: number): {
  xpMultiplier: number
  goldMultiplier: number
  bonusItemLevel: number
} {
  const f = Math.max(1, floor)
  return {
    xpMultiplier: 1 + (f - 1) * 0.25,
    goldMultiplier: 1 + (f - 1) * 0.28,
    bonusItemLevel: Math.min(5, Math.floor((f - 1) / 2)),
  }
}

export function startEndlessRift(
  game: GameState,
  rift: EndlessRiftState,
  world: DungeonWorldRuntime,
  bloodMoon: boolean,
  crestTier: RiftCrestTier = 'none',
): void {
  resetEndlessRiftState(rift)
  rift.active = true
  rift.terrain = world.collisionWorld
  rift.floor = 1
  rift.crestTier = crestTier
  rift.riftProgress = 0
  rift.guardianSpawned = false
  // Open all gates so the entire cathedral becomes a grand Elder Rift Arena
  world.openGate('combatGate')
  world.openGate('bossGate')
  world.openGate('exitGate')
  spawnRiftFloor(game, rift, bloodMoon)
}

export function spawnRiftFloor(
  game: GameState,
  rift: EndlessRiftState,
  bloodMoon: boolean,
): void {
  // Remove dead corpses from previous waves cleanly
  for (const [id, entity] of game.entities) {
    if (entity.kind !== 'player' && entity.components.health.isDead) {
      game.entities.delete(id)
    }
  }
  rift.waveEntityIds.length = 0

  const player = getPlayerEntity(game)
  const px = player.components.transform.position.x
  const pz = player.components.transform.position.z
  const hpMult = (1 + (rift.floor - 1) * 0.2) * (bloodMoon ? BLOOD_MOON_MODIFIER.enemyHealthMultiplier : 1)
  const isGuardianFloor = rift.floor % 3 === 0 || (rift.riftProgress >= 100 && !rift.guardianSpawned)

  if (isGuardianFloor) {
    rift.guardianSpawned = true
    rift.riftProgress = 100
    const bossId = allocateEntityId(game)
    const bz = pz > 0 ? -5.5 : 5.5
    const route = DUNGEON_IDS[(rift.floor / 3 - 1) % DUNGEON_IDS.length]
    const boss = createDungeonBoss(route, bossId, { x: 0, z: bz })
    // The whole arena is open here. Guardians must be able to pursue players in the corners.
    boss.leashRadius = 32
    const scaledHp = Math.round(boss.components.health.maximum * (0.85 + rift.floor * 0.14) * (bloodMoon ? 1.4 : 1))
    boss.components.health.maximum = scaledHp
    boss.components.health.current = scaledHp
    boss.combat.state = 'chase'
    game.entities.set(bossId, boss)
    rift.waveEntityIds.push(bossId)
    return
  }

  const pool: readonly EnemyType[] = ['ashenReaver', 'ashenArcher', 'ashenStalker', 'ashenSentinel']
  const count = Math.min(6, 2 + rift.floor)
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + rift.floor * 0.7
    const dist = 5.4 + (i % 2) * 1.4
    const sx = Math.max(-10.5, Math.min(10.5, px + Math.cos(angle) * dist))
    const sz = Math.max(-9.5, Math.min(9.5, pz + Math.sin(angle) * dist))
    const type: EnemyType = (i === 0 && rift.floor >= 2)
      ? 'ashenReaverElite'
      : pool[(i + rift.floor) % pool.length]
    const id = allocateEntityId(game)
    const point = rift.terrain ? safeSpawn(sx, sz, 0.7, rift.terrain) : { x: sx, z: sz }
    const enemy = createEnemyEntity(id, type, point)
    const scaledHp = Math.round(enemy.components.health.maximum * hpMult)
    enemy.components.health.maximum = scaledHp
    enemy.components.health.current = scaledHp
    if (type === 'ashenReaverElite') assignEliteAffix(enemy)
    enemy.combat.state = 'chase'
    game.entities.set(id, enemy)
    rift.waveEntityIds.push(id)
  }
}

export interface RiftTickResult {
  floorCleared: number | null
  nextFloorSpawned: number | null
}

export function updateEndlessRift(
  game: GameState,
  rift: EndlessRiftState,
  deltaSeconds: number,
  bloodMoon: boolean,
): RiftTickResult {
  if (!rift.active) return { floorCleared: null, nextFloorSpawned: null }
  const player = getPlayerEntity(game)
  if (player.components.health.isDead) {
    game.mode = 'defeat'
    return { floorCleared: null, nextFloorSpawned: null }
  }

  if (rift.intermissionRemaining > 0) {
    rift.intermissionRemaining = Math.max(0, rift.intermissionRemaining - Math.max(0, deltaSeconds))
    if (rift.intermissionRemaining === 0) {
      if (rift.guardianSpawned) {
        rift.guardianSpawned = false
        rift.riftProgress = 0
      }
      rift.floor += 1
      spawnRiftFloor(game, rift, bloodMoon)
      return { floorCleared: null, nextFloorSpawned: rift.floor }
    }
    return { floorCleared: null, nextFloorSpawned: null }
  }

  const allDead = rift.waveEntityIds.length > 0 && rift.waveEntityIds.every((id) => {
    const e = game.entities.get(id)
    return !e || e.components.health.isDead
  })
  if (allDead) {
    const cleared = rift.floor
    if (cleared % 3 === 0) endBossEncounter(game)
    rift.totalFloorsCleared += 1
    rift.intermissionRemaining = 1.65
    return { floorCleared: cleared, nextFloorSpawned: null }
  }

  return { floorCleared: null, nextFloorSpawned: null }
}
