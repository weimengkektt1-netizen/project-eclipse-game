import { createAshenReaverEliteEntity } from '../simulation/ashenReaverElite'
import { assignEliteAffix } from '../combat/eliteAffixes'
import { createEnemyEntity } from '../simulation/enemies'
import { createDungeonBoss } from '../simulation/dungeonBosses'
import { allocateEntityId, getPlayerEntity } from '../simulation/gameState'
import type { GameState } from '../simulation/types'
import type { DungeonWorldRuntime } from './dungeonWorld'
import { DUNGEON_THRESHOLDS } from './dungeonRoom'
import { BLOOD_MOON_MODIFIER, getDungeonRoute } from './dungeonRoutes'
import type { DungeonGateId, DungeonState } from './types'

export function updateDungeonFlow(
  game: GameState,
  dungeon: DungeonState,
  world: DungeonWorldRuntime,
): void {
  if (dungeon.phase === 'complete' || dungeon.phase === 'defeat') {
    if (
      dungeon.phase === 'complete'
      && getPlayerEntity(game).components.transform.position.z <= DUNGEON_THRESHOLDS.exitStartZ
    ) {
      dungeon.exitReached = true
      game.mode = 'victory'
    }
    return
  }

  const player = getPlayerEntity(game)
  if (player.components.health.isDead) {
    dungeon.phase = 'defeat'
    game.mode = 'defeat'
    return
  }

  const playerZ = player.components.transform.position.z
  switch (dungeon.phase) {
    case 'entrance':
      if (playerZ <= DUNGEON_THRESHOLDS.combatStartZ) {
        spawnNormalWave(game, dungeon)
        dungeon.phase = 'combat'
      }
      return

    case 'combat':
      dungeon.normalEnemiesDefeated = countDefeated(game, dungeon.normalEnemyIds)
      if (dungeon.normalEnemiesDefeated === dungeon.normalEnemyTotal) {
        dungeon.phase = 'combatCleared'
        openGate(dungeon, world, 'combatGate')
      }
      return

    case 'combatCleared':
      if (playerZ <= DUNGEON_THRESHOLDS.eliteStartZ) {
        const id = allocateEntityId(game)
        const elite = createAshenReaverEliteEntity(id, { x: 0, z: -3.5 })
        const bmMult = dungeon.bloodMoon ? BLOOD_MOON_MODIFIER.enemyHealthMultiplier : 1
        scaleHostileHealth(elite.components.health, getDungeonRoute(dungeon.id).enemyHealthMultiplier * bmMult)
        assignEliteAffix(elite)
        game.entities.set(id, elite)
        dungeon.eliteEnemyId = id
        dungeon.phase = 'elite'
      }
      return

    case 'elite':
      if (
        isEntityDefeated(game, dungeon.eliteEnemyId)
        && (dungeon.escortId === null || isEntityDefeated(game, dungeon.escortId))
      ) {
        dungeon.phase = 'eliteCleared'
        openGate(dungeon, world, 'bossGate')
      }
      return

    case 'eliteCleared':
      if (playerZ <= DUNGEON_THRESHOLDS.bossStartZ) {
        const id = allocateEntityId(game)
        const boss = createDungeonBoss(dungeon.id, id)
        // The opening title leaves the screen before the first telegraph begins.
        boss.combat.attackCooldownRemaining = 1.82
        const bmMult = dungeon.bloodMoon ? BLOOD_MOON_MODIFIER.enemyHealthMultiplier : 1
        scaleHostileHealth(boss.components.health, getDungeonRoute(dungeon.id).bossHealthMultiplier * bmMult)
        game.entities.set(id, boss)
        dungeon.bossEntityId = id
        dungeon.phase = 'boss'
      }
      return

    case 'boss':
      if (isEntityDefeated(game, dungeon.bossEntityId)) {
        endBossEncounter(game)
        dungeon.phase = 'complete'
        openGate(dungeon, world, 'exitGate')
      }
      return
  }
}

// Dismiss living summons without awarding kills. Keep defeated entities until rewards are granted.
export function endBossEncounter(game: GameState): void {
  for (const [id, entity] of game.entities) {
    if (entity.kind === 'enemy' && !entity.components.health.isDead) game.entities.delete(id)
  }
  game.lockedTargetId = null
  game.projectiles = game.projectiles.filter(effect => effect.ownerId === game.playerId)
  game.areaEffects = game.areaEffects.filter(effect => effect.ownerId === game.playerId)
}

function spawnNormalWave(game: GameState, dungeon: DungeonState): void {
  const route = getDungeonRoute(dungeon.id)
  const bmMult = dungeon.bloodMoon ? BLOOD_MOON_MODIFIER.enemyHealthMultiplier : 1
  for (const spawn of route.normalSpawns) {
    const id = allocateEntityId(game)
    const enemy = createEnemyEntity(id, spawn.type ?? 'ashenReaver', spawn)
    scaleHostileHealth(enemy.components.health, route.enemyHealthMultiplier * bmMult)
    game.entities.set(id, enemy)
    dungeon.normalEnemyIds.push(id)
  }
}

function scaleHostileHealth(health: { current: number; maximum: number }, multiplier: number): void {
  if (multiplier === 1) return
  const scaled = Math.round(health.maximum * multiplier)
  health.maximum = scaled
  health.current = scaled
}

function countDefeated(game: GameState, ids: readonly number[]): number {
  let defeated = 0
  for (const id of ids) {
    const entity = game.entities.get(id)
    if (!entity || entity.kind !== 'enemy' || entity.components.health.isDead) defeated += 1
  }
  return defeated
}

function isEntityDefeated(game: GameState, id: number | null): boolean {
  if (id === null) return false
  const entity = game.entities.get(id)
  return !entity || entity.kind === 'player' || entity.components.health.isDead
}

function openGate(
  dungeon: DungeonState,
  world: DungeonWorldRuntime,
  id: DungeonGateId,
): void {
  if (dungeon.openedGates[id]) return
  world.openGate(id)
  dungeon.openedGates[id] = true
}
