import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { ARENA_WORLD } from '../src/game/world'
import {
  MAX_TALENT_RANK,
  allocateTalentPoint,
  computeTalentBonuses,
  createEmptyTalents,
  getAvailableTalentPoints,
  resetTalents,
} from '../src/game/progression/talents'
import { applyDerivedStats, computeDerivedStats } from '../src/game/progression/stats'
import { createCharacterProfile, createRosterState } from '../src/game/profile/profile'
import { createSaveEnvelope, parseSave } from '../src/game/persistence/saveSchema'
import { CLASS_DEFINITIONS } from '../src/game/simulation/classes'
import { createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { CombatSystem } from '../src/game/combat/combatSystem'
import { createDungeonState } from '../src/game/dungeon/dungeonState'
import { createDungeonWorld } from '../src/game/dungeon/dungeonWorld'
import { updateDungeonFlow } from '../src/game/dungeon/dungeonFlow'
import { getDungeonRoute } from '../src/game/dungeon/dungeonRoutes'
import { DUNGEON_THRESHOLDS } from '../src/game/dungeon/dungeonRoom'
import { grantXp } from '../src/game/progression/progression'
import { createRewardState, updateRewards } from '../src/game/progression/rewardSystem'
import { createSeededRandom } from '../src/game/loot/random'

const CAMERA_BASIS = { rightX: 1, rightZ: 0, forwardX: 0, forwardZ: -1 }
const IDLE_KB = { x: 0, forward: 0, sprint: false }
const IDLE_TOUCH = { x: 0, forward: 0 }

function makeOpenWorld() {
  return { bounds: ARENA_WORLD.bounds, playerRadius: 0.38, obstacles: [] }
}

describe('Hero Talent Tree Progression, CDR & Speed', () => {
  it('allocates talent points up to level & rank caps, applies CDR/Speed in combat, and resets cleanly', () => {
    const talents = createEmptyTalents()
    assert.equal(getAvailableTalentPoints(1, talents), 1)
    assert.equal(getAvailableTalentPoints(6, talents), 6)

    // Spend 3 points on Haste (-30% CDR) and 2 on Swiftness (+16% move speed) at Level 5
    for (let i = 0; i < MAX_TALENT_RANK; i += 1) {
      assert.equal(allocateTalentPoint(5, talents, 'haste').ok, true)
    }
    assert.deepEqual(allocateTalentPoint(5, talents, 'haste'), { ok: false, reason: 'maxRank' })
    assert.equal(allocateTalentPoint(5, talents, 'swiftness').ok, true)
    assert.equal(allocateTalentPoint(5, talents, 'swiftness').ok, true)
    assert.deepEqual(allocateTalentPoint(5, talents, 'might'), { ok: false, reason: 'noPoints' })

    const bonuses = computeTalentBonuses(talents)
    assert.equal(bonuses.cooldownReduction, 30)
    assert.equal(bonuses.moveSpeedPercent, 16)

    const stats = computeDerivedStats(5, { weapon: null, armor: null, amulet: null }, 'wizard', talents)
    assert.equal(stats.cooldownReduction, 30)
    assert.equal(stats.moveSpeedPercent, 16)
    assert.ok(Math.abs(stats.moveSpeedMultiplier - 1.16) < 1e-6)

    // Live combat verifies both reduced skill cooldown and boosted movement speed
    const game = createGameState('wizard')
    const player = getPlayerEntity(game)
    applyDerivedStats(player, stats, true)
    const combat = new CombatSystem(makeOpenWorld())

    const speed = combat.update(
      game,
      {
        attackPressed: false,
        dodgePressed: false,
        skill1Pressed: true,
        keyboard: { x: 0, forward: 1, sprint: false },
        touch: IDLE_TOUCH,
        lastTouch: IDLE_TOUCH,
        camera: CAMERA_BASIS,
      },
      1 / 60,
      () => {},
    )
    const expectedSpeed = CLASS_DEFINITIONS.wizard.movementSpeed * 1.16
    assert.ok(Math.abs(speed - expectedSpeed) < 1e-5)

    const baseCd = CLASS_DEFINITIONS.wizard.skills.skill1.cooldown
    const expectedCd = Math.round(baseCd * 0.7 * 100) / 100
    assert.equal(player.combat.skills.skill1.cooldownDuration, expectedCd)

    // Persistence round-trip & over-allocation clamping
    const roster = createRosterState('wizard', 'eclipseSpire')
    grantXp(roster.characters.wizard.progression, 800) // Level 5+
    roster.characters.wizard.talents = { ...talents }
    const parsed = parseSave(createSaveEnvelope(roster))
    assert.equal(parsed.ok, true)
    if (parsed.ok) {
      assert.equal(parsed.roster.selectedDungeon, 'eclipseSpire')
      assert.equal(parsed.roster.characters.wizard.talents.haste, 3)
      assert.equal(parsed.roster.characters.wizard.talents.swiftness, 2)
    }

    // Free reset refunds all points
    assert.equal(resetTalents(talents), true)
    assert.equal(getAvailableTalentPoints(5, talents), 5)
    assert.equal(resetTalents(talents), false)
  })
})

describe('Tier III Endgame Dungeon (The Eclipse Spire)', () => {
  it('spawns 5 scaled enemies, 1.9x HP Boss, and guarantees a Legendary drop on Boss defeat', () => {
    const route = getDungeonRoute('eclipseSpire')
    assert.equal(route.tier, 3)
    assert.equal(route.normalSpawns.length, 5)
    assert.equal(route.bossGuaranteedLegendaries, 1)

    const game = createGameState('barbarian')
    const player = getPlayerEntity(game)
    const dungeon = createDungeonState('eclipseSpire', false)
    const world = createDungeonWorld(ARENA_WORLD)

    // Enter combat chamber -> 5 scaled normal enemies
    player.components.transform.position.z = DUNGEON_THRESHOLDS.combatStartZ - 0.5
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.normalEnemyIds.length, 5)
    for (const id of dungeon.normalEnemyIds) {
      const e = game.entities.get(id)
      assert.ok(e && e.kind === 'enemy')
      assert.equal(e.components.health.maximum, Math.round(64 * route.enemyHealthMultiplier))
      e.components.health.current = 0
      e.components.health.isDead = true
    }
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.phase, 'combatCleared')

    // Defeat Elite
    player.components.transform.position.z = DUNGEON_THRESHOLDS.eliteStartZ - 0.5
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.phase, 'elite')
    const elite = game.entities.get(dungeon.eliteEnemyId!)
    assert.ok(elite && elite.kind === 'enemy')
    elite.components.health.current = 0
    elite.components.health.isDead = true
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.phase, 'eliteCleared')

    // Spawn Boss (Eclipse Overlord, 1.9x HP)
    player.components.transform.position.z = DUNGEON_THRESHOLDS.bossStartZ - 0.5
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.phase, 'boss')
    const boss = game.entities.get(dungeon.bossEntityId!)
    assert.ok(boss && boss.kind === 'boss')
    assert.equal(boss.components.health.maximum, Math.round(520 * route.bossHealthMultiplier))

    // Kill Boss and verify guaranteed Legendary drop
    boss.components.health.current = 0
    boss.components.health.isDead = true
    const profile = createCharacterProfile('barbarian')
    const rewardState = createRewardState()
    // Pre-mark non-boss entities as rewarded so we isolate Boss drops
    for (const id of dungeon.normalEnemyIds) rewardState.rewardedEntityIds.add(id)
    rewardState.rewardedEntityIds.add(dungeon.eliteEnemyId!)

    updateRewards(game, rewardState, profile, createSeededRandom(999), () => {}, {
      xpMultiplier: route.xpMultiplier,
      goldMultiplier: route.xpMultiplier,
      bonusItemLevel: route.bonusItemLevel,
      bossGuaranteedRares: route.bossGuaranteedRares,
      bossGuaranteedLegendaries: route.bossGuaranteedLegendaries,
    })

    const allBossItems = [
      ...rewardState.drops.map((d) => d.item),
      ...profile.inventory.items,
    ]
    assert.equal(allBossItems.length, 2)
    assert.ok(allBossItems.some((item) => item.rarity === 'legendary'))
  })
})
