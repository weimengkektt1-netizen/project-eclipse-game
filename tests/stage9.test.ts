import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

import { ARENA_WORLD } from '../src/game/world'
import { createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { createDungeonState } from '../src/game/dungeon/dungeonState'
import { createDungeonWorld } from '../src/game/dungeon/dungeonWorld'
import { updateDungeonFlow } from '../src/game/dungeon/dungeonFlow'
import { DUNGEON_THRESHOLDS } from '../src/game/dungeon/dungeonRoom'
import { getDungeonRoute } from '../src/game/dungeon/dungeonRoutes'
import { createRewardState, updateRewards } from '../src/game/progression/rewardSystem'
import { createSeededRandom } from '../src/game/loot/random'
import { RENDER_QUALITY_PIXEL_RATIO, createRosterState } from '../src/game/profile/profile'
import { createMemoryStore, createSaveRepository } from '../src/game/persistence/saveRepository'

describe('Stage 9 Second Dungeon Route (The Cinder Vault Tier II)', () => {
  it('spawns 4 scaled normal enemies, scaled Elite, and scaled Cinder Warden with enhanced XP and dual rare drops', () => {
    const route = getDungeonRoute('cinderVault')
    const game = createGameState('barbarian')
    const player = getPlayerEntity(game)
    const dungeon = createDungeonState('cinderVault')
    const world = createDungeonWorld(ARENA_WORLD)
    const roster = createRosterState('barbarian', 'cinderVault')
    const profile = roster.characters.barbarian
    const rewards = createRewardState()
    const random = createSeededRandom(909)

    assert.equal(dungeon.normalEnemyTotal, 4)

    // Enter combat zone -> 4 scaled Reavers (64 * 1.35 = 86 HP)
    player.components.transform.position.z = 5.0
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.phase, 'combat')
    assert.equal(dungeon.normalEnemyIds.length, 4)
    for (const id of dungeon.normalEnemyIds) {
      const e = game.entities.get(id)!
      assert.equal(e.components.health.maximum, Math.round(64 * route.enemyHealthMultiplier))
      e.components.health.current = 0
      e.components.health.isDead = true
    }
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.phase, 'combatCleared')

    // Spawn Elite -> scaled HP (132 * 1.35 = 178)
    player.components.transform.position.z = -0.5
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.phase, 'elite')
    const elite = game.entities.get(dungeon.eliteEnemyId!)!
    assert.equal(elite.components.health.maximum, Math.round(132 * route.enemyHealthMultiplier))
    elite.components.health.current = 0
    elite.components.health.isDead = true
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.phase, 'eliteCleared')

    // Spawn Boss -> scaled HP (520 * 1.45 = 754)
    player.components.transform.position.z = DUNGEON_THRESHOLDS.bossStartZ
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.phase, 'boss')
    const boss = game.entities.get(dungeon.bossEntityId!)!
    assert.equal(boss.components.health.maximum, Math.round(520 * route.bossHealthMultiplier))
    boss.components.health.current = 0
    boss.components.health.isDead = true

    // Resolve rewards with Cinder Vault modifiers: +50% XP, +1 item level, 2 guaranteed rare Boss drops
    const bossDropIds: number[] = []
    updateRewards(game, rewards, profile, random, (evt) => {
      if (evt.type === 'lootDropped' && evt.drop.item.rarity === 'rare') {
        bossDropIds.push(evt.drop.id)
      }
    }, {
      xpMultiplier: route.xpMultiplier,
      bonusItemLevel: route.bonusItemLevel,
      bossGuaranteedRares: route.bossGuaranteedRares,
    })

    // 4*38 + 105 + 330 = 587 XP (level 4 threshold is 450)
    assert.ok(profile.progression.xp >= 580)
    assert.ok(profile.progression.level >= 4)
    assert.ok(bossDropIds.length >= 2)
  })
})

describe('Stage 9 Render Quality & Selected Dungeon Persistence', () => {
  it('persists selectedDungeon and renderQuality presets cleanly across reload', async () => {
    assert.equal(RENDER_QUALITY_PIXEL_RATIO.low, 0.65)
    assert.equal(RENDER_QUALITY_PIXEL_RATIO.balanced, 0.85)
    assert.equal(RENDER_QUALITY_PIXEL_RATIO.high, 1.0)

    const store = createMemoryStore()
    const repo = createSaveRepository(store, 'memory')
    const roster = createRosterState('wizard', 'cinderVault')
    roster.settings.renderQuality = 'low'

    await repo.save(roster)
    const loaded = await repo.load()
    assert.equal(loaded.status, 'loaded')
    assert.equal(loaded.roster.selectedDungeon, 'cinderVault')
    assert.equal(loaded.roster.settings.renderQuality, 'low')
  })
})

describe('Stage 9 Android PWA Offline Manifest & Service Worker', () => {
  it('ships a valid landscape PWA manifest and offline service worker with relative paths', () => {
    const manifestPath = resolve('public/manifest.webmanifest')
    const swPath = resolve('public/sw.js')
    assert.ok(existsSync(manifestPath))
    assert.ok(existsSync(swPath))

    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      name: string
      start_url: string
      scope: string
      display: string
      orientation: string
      icons: Array<{ src: string }>
    }
    assert.equal(manifest.name, 'PROJECT ECLIPSE')
    assert.equal(manifest.start_url, './')
    assert.equal(manifest.scope, './')
    assert.equal(manifest.display, 'standalone')
    assert.equal(manifest.orientation, 'landscape')
    assert.ok(manifest.icons.length >= 1)

    const sw = readFileSync(swPath, 'utf8')
    assert.ok(sw.includes("addEventListener('install'"))
    assert.ok(sw.includes("addEventListener('activate'"))
    assert.ok(sw.includes("addEventListener('fetch'"))
  })
})
