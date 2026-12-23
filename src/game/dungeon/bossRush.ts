import { allocateEntityId, getPlayerEntity } from '../simulation/gameState'
import { createDungeonBoss } from '../simulation/dungeonBosses'
import type { EntityId, GameState } from '../simulation/types'
import { BLOOD_MOON_MODIFIER, getDungeonRoute } from './dungeonRoutes'
import { endBossEncounter } from './dungeonFlow'
import type { DungeonWorldRuntime } from './dungeonWorld'
import type { DungeonId } from './types'

export interface BossRushState {
  active: boolean
  /** 0-based stage index: 0 = Ashen Warden, 1 = Molten Colossus, 2 = Astral Hierophant. */
  stageIndex: number
  bossEntityId: EntityId | null
  intermissionRemaining: number
  completed: boolean
}

export const BOSS_RUSH_ORDER: readonly DungeonId[] = ['gloamSanctum', 'cinderVault', 'eclipseSpire']

export function createBossRushState(): BossRushState {
  return {
    active: false,
    stageIndex: 0,
    bossEntityId: null,
    intermissionRemaining: 0,
    completed: false,
  }
}

export function resetBossRushState(state: BossRushState): void {
  state.active = false
  state.stageIndex = 0
  state.bossEntityId = null
  state.intermissionRemaining = 0
  state.completed = false
}

export function startBossRush(
  game: GameState,
  rush: BossRushState,
  world: DungeonWorldRuntime,
  bloodMoon: boolean,
): void {
  resetBossRushState(rush)
  rush.active = true
  rush.stageIndex = 0
  world.openGate('combatGate')
  world.openGate('bossGate')
  world.openGate('exitGate')
  spawnBossRushStage(game, rush, bloodMoon)
}

export function spawnBossRushStage(
  game: GameState,
  rush: BossRushState,
  bloodMoon: boolean,
): DungeonId {
  for (const [id, entity] of game.entities) {
    if (entity.kind !== 'player' && entity.components.health.isDead) {
      game.entities.delete(id)
    }
  }
  const routeId = BOSS_RUSH_ORDER[Math.min(BOSS_RUSH_ORDER.length - 1, rush.stageIndex)]
  const bossId = allocateEntityId(game)
  const boss = createDungeonBoss(routeId, bossId, { x: 0, z: -5.5 })
  boss.leashRadius = 32
  boss.combat.attackCooldownRemaining = 1.4
  const scale = (0.95 + rush.stageIndex * 0.28) * (bloodMoon ? BLOOD_MOON_MODIFIER.enemyHealthMultiplier : 1)
  const scaledHp = Math.round(boss.components.health.maximum * scale)
  boss.components.health.maximum = scaledHp
  boss.components.health.current = scaledHp
  boss.combat.state = 'chase'
  game.entities.set(bossId, boss)
  rush.bossEntityId = bossId
  return routeId
}

export interface BossRushTickResult {
  stageDefeated: number | null
  nextStageSpawned: { stageIndex: number; routeId: DungeonId; zhBossName: string } | null
  gauntletCleared: boolean
}

export function updateBossRush(
  game: GameState,
  rush: BossRushState,
  deltaSeconds: number,
  bloodMoon: boolean,
): BossRushTickResult {
  if (!rush.active) return { stageDefeated: null, nextStageSpawned: null, gauntletCleared: false }
  const player = getPlayerEntity(game)
  if (player.components.health.isDead) {
    game.mode = 'defeat'
    return { stageDefeated: null, nextStageSpawned: null, gauntletCleared: false }
  }

  if (rush.intermissionRemaining > 0) {
    rush.intermissionRemaining = Math.max(0, rush.intermissionRemaining - Math.max(0, deltaSeconds))
    if (rush.intermissionRemaining === 0) {
      rush.stageIndex += 1
      const routeId = spawnBossRushStage(game, rush, bloodMoon)
      return {
        stageDefeated: null,
        nextStageSpawned: {
          stageIndex: rush.stageIndex,
          routeId,
          zhBossName: getDungeonRoute(routeId).zhBossName,
        },
        gauntletCleared: false,
      }
    }
    return { stageDefeated: null, nextStageSpawned: null, gauntletCleared: false }
  }

  const boss = rush.bossEntityId !== null ? game.entities.get(rush.bossEntityId) : null
  if (!boss || boss.components.health.isDead) {
    endBossEncounter(game)
    const defeated = rush.stageIndex
    if (rush.stageIndex >= BOSS_RUSH_ORDER.length - 1) {
      rush.completed = true
      rush.active = false
      game.mode = 'victory'
      return { stageDefeated: defeated, nextStageSpawned: null, gauntletCleared: true }
    }
    rush.intermissionRemaining = 1.9
    return { stageDefeated: defeated, nextStageSpawned: null, gauntletCleared: false }
  }

  return { stageDefeated: null, nextStageSpawned: null, gauntletCleared: false }
}
