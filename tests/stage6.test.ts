import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { createSeededRandom } from '../src/game/loot/random'
import {
  ITEM_BASES,
  RARITY_AFFIX_COUNT,
  getAffix,
  getItemBase,
  getScaledRange,
} from '../src/game/loot/items'
import { rollItem, rollLoot } from '../src/game/loot/lootTable'
import {
  INVENTORY_CAPACITY,
  addItem,
  createInventoryState,
  equipItem,
  removeItem,
  unequipItem,
} from '../src/game/loot/inventory'
import {
  LEVEL_XP_THRESHOLDS,
  MAX_LEVEL,
  XP_REWARDS,
  createProgressionState,
  getMaxXp,
  getXpProgress,
  grantXp,
  levelForXp,
} from '../src/game/progression/progression'
import {
  applyDerivedStats,
  compareWithEquipped,
  computeDerivedStats,
} from '../src/game/progression/stats'
import {
  createRewardState,
  resetRewardState,
  updateRewards,
} from '../src/game/progression/rewardSystem'
import {
  allocateItemId,
  checkpointForPhase,
  createCharacterProfile,
  createRosterState,
  recordCheckpoint,
} from '../src/game/profile/profile'
import {
  SAVE_SCHEMA_VERSION,
  createSaveEnvelope,
  parseSave,
} from '../src/game/persistence/saveSchema'
import {
  CORRUPT_BACKUP_KEY,
  SAVE_SLOT_KEY,
  createMemoryStore,
  createSaveRepository,
} from '../src/game/persistence/saveRepository'
import { createSaveScheduler } from '../src/game/persistence/saveScheduler'
import { createGameState, getPlayerEntity, resetGameState } from '../src/game/simulation/gameState'
import { createAshenReaverEntity } from '../src/game/simulation/ashenReaver'
import { createAshenWardenEntity } from '../src/game/simulation/ashenWarden'
import { createDungeonState, resetDungeonState } from '../src/game/dungeon/dungeonState'
import { createDungeonWorld } from '../src/game/dungeon/dungeonWorld'
import { updateDungeonFlow } from '../src/game/dungeon/dungeonFlow'
import { ARENA_WORLD } from '../src/game/world'
import { getAttackTuning, getScaledAttackDamage } from '../src/game/combat/attackSystem'

describe('Stage 6 Progression (XP & Levels)', () => {
  it('follows explicit XP thresholds, multi-level jumps, and max-level cap', () => {
    const state = createProgressionState()
    assert.equal(state.level, 1)
    assert.equal(state.xp, 0)
    assert.deepEqual(getXpProgress(state), { current: 0, required: 100, fraction: 0, isMaxLevel: false })

    const r1 = grantXp(state, 99)
    assert.equal(r1.levelsGained, 0)
    assert.equal(state.level, 1)

    const r2 = grantXp(state, 1)
    assert.equal(r2.levelsGained, 1)
    assert.equal(state.level, 2)
    assert.equal(levelForXp(LEVEL_XP_THRESHOLDS[1]), 2)

    // Multi-level jump from 100 -> 500 (level 4 threshold is 450)
    const r3 = grantXp(state, 400)
    assert.equal(r3.previousLevel, 2)
    assert.equal(r3.level, 4)
    assert.equal(r3.levelsGained, 2)

    // Cap at MAX_LEVEL
    const rMax = grantXp(state, 999999)
    assert.equal(state.level, MAX_LEVEL)
    assert.equal(state.xp, getMaxXp())
    assert.equal(rMax.granted, getMaxXp() - 500)
    assert.equal(getXpProgress(state).isMaxLevel, true)
    assert.equal(getXpProgress(state).fraction, 1)
  })
})

describe('Stage 6 Randomized Loot (deterministic, valid ranges, unique IDs)', () => {
  it('produces identical drops for the same seed', () => {
    let seqA = 1
    let seqB = 1
    const dropsA = rollLoot('ashenWarden', 3, createSeededRandom(42), () => `itm-${seqA++}`)
    const dropsB = rollLoot('ashenWarden', 3, createSeededRandom(42), () => `itm-${seqB++}`)
    assert.equal(dropsA.length, 2)
    assert.equal(dropsA[0].rarity, 'rare')
    assert.deepEqual(dropsA, dropsB)
  })

  it('keeps all rolled stat values within scaled ranges and assigns unique IDs', () => {
    const random = createSeededRandom(1337)
    const profile = createCharacterProfile()
    const seenIds = new Set<string>()

    for (let itemLevel = 1; itemLevel <= MAX_LEVEL; itemLevel += 1) {
      for (const rarity of ['common', 'magic', 'rare'] as const) {
        const item = rollItem(rarity, itemLevel, random, () => allocateItemId(profile))
        assert.ok(!seenIds.has(item.id), `duplicate id ${item.id}`)
        seenIds.add(item.id)

        const base = getItemBase(item.baseId)
        assert.ok(base)
        assert.ok(base.minItemLevel <= itemLevel)
        assert.equal(item.slot, base.slot)
        assert.equal(item.affixes.length, RARITY_AFFIX_COUNT[rarity])

        const impRange = getScaledRange(base.implicit, itemLevel)
        assert.ok(item.implicit.value >= impRange.min && item.implicit.value <= impRange.max)

        const affixIds = new Set<string>()
        for (const roll of item.affixes) {
          assert.ok(roll.affixId)
          assert.ok(!affixIds.has(roll.affixId))
          affixIds.add(roll.affixId)
          const def = getAffix(roll.affixId)
          assert.ok(def)
          assert.ok(def.slots.includes(item.slot))
          const range = getScaledRange(def, itemLevel)
          assert.ok(roll.value >= range.min && roll.value <= range.max)
        }
      }
    }
    assert.equal(seenIds.size, MAX_LEVEL * 3)
  })
})

describe('Stage 6 Inventory, Equipment & Derived Stats', () => {
  it('enforces capacity, rejects duplicates, swaps when full, and blocks unequip when full', () => {
    const inv = createInventoryState()
    const random = createSeededRandom(7)
    let seq = 1

    const firstWeapon = rollItem('magic', 1, random, () => `itm-${seq++}`, 'notchedCleaver')
    assert.deepEqual(addItem(inv, firstWeapon), { ok: true })
    assert.deepEqual(addItem(inv, firstWeapon), { ok: false, reason: 'duplicate' })
    assert.equal(equipItem(inv, firstWeapon.id).ok, true)
    assert.equal(inv.equipment.weapon?.id, firstWeapon.id)
    assert.equal(inv.items.length, 0)

    // Fill bag to exact capacity
    const secondWeapon = rollItem('rare', 2, random, () => `itm-${seq++}`, 'emberAxe')
    assert.equal(addItem(inv, secondWeapon).ok, true)
    while (inv.items.length < INVENTORY_CAPACITY) {
      assert.equal(addItem(inv, rollItem('common', 1, random, () => `itm-${seq++}`, 'ashenHauberk')).ok, true)
    }

    // Adding another item fails with full
    const overflow = rollItem('common', 1, random, () => `itm-${seq++}`, 'cinderCharm')
    assert.deepEqual(addItem(inv, overflow), { ok: false, reason: 'full' })

    // Unequip is blocked while bag is full
    assert.deepEqual(unequipItem(inv, 'weapon'), { ok: false, reason: 'full' })

    // Swapping an equipped item with a bag item still succeeds at full capacity
    const swap = equipItem(inv, secondWeapon.id)
    assert.equal(swap.ok, true)
    assert.equal(inv.equipment.weapon?.id, secondWeapon.id)
    assert.equal(inv.items.length, INVENTORY_CAPACITY)
    assert.ok(inv.items.some((i) => i.id === firstWeapon.id))

    // Removing one frees a slot for unequip
    assert.ok(removeItem(inv, firstWeapon.id))
    assert.equal(unequipItem(inv, 'weapon').ok, true)
    assert.equal(inv.equipment.weapon, null)
    assert.equal(inv.items.length, INVENTORY_CAPACITY)
  })

  it('calculates derived stats from level + equipment and scales player health & attack damage', () => {
    const game = createGameState()
    const player = getPlayerEntity(game)
    const inv = createInventoryState()
    const random = createSeededRandom(99)

    const baseStats = computeDerivedStats(1, inv.equipment)
    assert.equal(baseStats.maxHealth, 100)
    assert.equal(baseStats.attackPower, 0)
    assert.equal(baseStats.damagePercent, 0)
    assert.equal(getScaledAttackDamage(player, getAttackTuning(1)), 18)

    const weapon = rollItem('common', 1, random, () => 'itm-1', 'notchedCleaver')
    const armor = rollItem('common', 1, random, () => 'itm-2', 'ashenHauberk')
    const amulet = rollItem('common', 1, random, () => 'itm-3', 'cinderCharm')
    addItem(inv, weapon)
    addItem(inv, armor)
    addItem(inv, amulet)
    equipItem(inv, weapon.id)
    equipItem(inv, armor.id)
    equipItem(inv, amulet.id)

    const stats = computeDerivedStats(3, inv.equipment)
    assert.equal(stats.maxHealth, 100 + 20 + armor.implicit.value)
    assert.equal(stats.attackPower, weapon.implicit.value)
    assert.equal(stats.damagePercent, 8 + amulet.implicit.value)

    applyDerivedStats(player, stats, false)
    assert.equal(player.components.health.maximum, stats.maxHealth)
    assert.equal(player.components.health.current, stats.maxHealth)
    assert.ok(getScaledAttackDamage(player, getAttackTuning(1)) > 18)

    // Item comparison reflects exact stat deltas
    const delta = compareWithEquipped(weapon, null)
    assert.equal(delta.attackPower, weapon.implicit.value)
    const zeroDelta = compareWithEquipped(weapon, weapon)
    assert.deepEqual(zeroDelta, {
      attackPower: 0,
      maxHealth: 0,
      damagePercent: 0,
      critChance: 0,
      lifeOnKill: 0,
    })

    // Unequipping armor clamps current health cleanly
    unequipItem(inv, 'armor')
    const reduced = computeDerivedStats(3, inv.equipment)
    applyDerivedStats(player, reduced, false)
    assert.equal(player.components.health.maximum, reduced.maxHealth)
    assert.equal(player.components.health.current, reduced.maxHealth)
  })
})

describe('Stage 6 Rewards & Dungeon Reset Flow', () => {
  it('grants XP/drops once per dead entity and picks up drops within radius', () => {
    const game = createGameState()
    const player = getPlayerEntity(game)
    const profile = createCharacterProfile()
    const rewards = createRewardState()
    const random = createSeededRandom(2026)

    const boss = createAshenWardenEntity(2)
    boss.components.health.current = 0
    boss.components.health.isDead = true
    boss.components.transform.position = { x: 0, y: 0.06, z: 0 }
    game.entities.set(boss.id, boss)

    const events: string[] = []
    updateRewards(game, rewards, profile, random, (e) => events.push(e.type))
    assert.equal(profile.progression.xp, XP_REWARDS.ashenWarden)
    assert.equal(profile.progression.level, 2)
    assert.equal(rewards.drops.length, 2)
    assert.ok(events.includes('xpGained'))
    assert.ok(events.includes('levelUp'))
    assert.ok(events.includes('lootDropped'))

    // Calling again must NOT grant duplicate rewards
    updateRewards(game, rewards, profile, random, (e) => events.push(e.type))
    assert.equal(profile.progression.xp, XP_REWARDS.ashenWarden)
    assert.equal(rewards.drops.length, 2)

    // Move player onto drop locations -> automatic pickup
    player.components.transform.position.x = 0
    player.components.transform.position.z = 0
    updateRewards(game, rewards, profile, random, (e) => events.push(e.type))
    assert.equal(rewards.drops.length, 0)
    assert.equal(profile.inventory.items.length, 2)

    resetRewardState(rewards)
    assert.equal(rewards.rewardedEntityIds.size, 0)
  })

  it('resets dungeon gates, entities, and state cleanly after defeat or victory', () => {
    const game = createGameState()
    const dungeon = createDungeonState()
    const world = createDungeonWorld(ARENA_WORLD)
    const initialObstacles = world.collisionWorld.obstacles.length

    const player = getPlayerEntity(game)
    // Trigger normal wave and kill them
    player.components.transform.position.z = 5.0
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.phase, 'combat')
    assert.equal(dungeon.normalEnemyIds.length, 3)

    for (const id of dungeon.normalEnemyIds) {
      const enemy = game.entities.get(id)!
      enemy.components.health.current = 0
      enemy.components.health.isDead = true
    }
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.phase, 'combatCleared')
    assert.equal(dungeon.openedGates.combatGate, true)
    assert.equal(world.collisionWorld.obstacles.length, initialObstacles - 1)

    // Reset run
    const freshPlayer = resetGameState(game)
    resetDungeonState(dungeon)
    world.closeAllGates()
    assert.equal(game.mode, 'playing')
    assert.equal(game.entities.size, 1)
    assert.equal(freshPlayer.components.health.current, 100)
    assert.equal(dungeon.phase, 'entrance')
    assert.equal(dungeon.openedGates.combatGate, false)
    assert.equal(world.collisionWorld.obstacles.length, initialObstacles)

    // Checkpoints only move forward
    const profile = createCharacterProfile()
    assert.equal(recordCheckpoint(profile, checkpointForPhase('combat')!), true)
    assert.equal(recordCheckpoint(profile, checkpointForPhase('boss')!), true)
    assert.equal(recordCheckpoint(profile, checkpointForPhase('combat')!), false)
    assert.equal(profile.dungeon.furthestCheckpoint, 'wardenSanctum')
  })
})

describe('Stage 6 Persistence (Save/Reload, Migration, Corrupt Recovery, Scheduler)', () => {
  it('saves, reloads, clears, and handles missing storage', async () => {
    const store = createMemoryStore()
    const repo = createSaveRepository(store, 'memory')

    // Missing save returns fresh profile
    const initial = await repo.load()
    assert.equal(initial.status, 'new')
    assert.equal(initial.profile.progression.level, 1)

    // Mutate, save, reload
    const roster = initial.roster
    const profile = initial.profile
    grantXp(profile.progression, 260)
    const item = rollItem('rare', 2, createSeededRandom(5), () => allocateItemId(profile), ITEM_BASES[0].id)
    addItem(profile.inventory, item)
    equipItem(profile.inventory, item.id)
    profile.dungeon.clears = 2
    profile.dungeon.furthestCheckpoint = 'cleared'
    roster.settings.showTelemetry = false

    await repo.save(roster)
    const loaded = await repo.load()
    assert.equal(loaded.status, 'loaded')
    assert.equal(loaded.profile.progression.level, 3)
    assert.equal(loaded.profile.progression.xp, 260)
    assert.equal(loaded.profile.inventory.equipment.weapon?.id, item.id)
    assert.equal(loaded.profile.dungeon.clears, 2)
    assert.equal(loaded.roster.settings.showTelemetry, false)
    assert.equal(loaded.profile.settings.showTelemetry, false)

    // New game / reset
    await repo.clear()
    const afterClear = await repo.load()
    assert.equal(afterClear.status, 'new')
  })

  it('migrates v1 saves to current schema version', async () => {
    const item = rollItem('magic', 2, createSeededRandom(12), () => 'itm-4', 'emberAxe')
    const v1Save = {
      schemaVersion: 1,
      savedAt: '2026-12-01T00:00:00.000Z',
      character: { classId: 'barbarian', level: 2, xp: 140 },
      inventory: { items: [item], equipment: { weapon: null, armor: null, amulet: null } },
      nextItemSeq: 2, // intentionally lower than itm-4 to test nextItemSeq repair
      dungeonClears: 1,
    }
    const store = createMemoryStore({ [SAVE_SLOT_KEY]: v1Save })
    const repo = createSaveRepository(store, 'memory')

    const result = await repo.load()
    assert.equal(result.status, 'migrated')
    assert.equal(result.profile.progression.level, 2)
    assert.equal(result.profile.progression.xp, 140)
    assert.equal(result.profile.nextItemSeq, 5)
    assert.equal(result.profile.dungeon.clears, 1)
    assert.equal(result.profile.dungeon.furthestCheckpoint, 'cleared')

    // Stored record is now upgraded to SAVE_SCHEMA_VERSION
    const upgraded = await store.get(SAVE_SLOT_KEY) as { schemaVersion: number }
    assert.equal(upgraded.schemaVersion, SAVE_SCHEMA_VERSION)
  })

  it('backs up corrupt saves and rejects tampered/invalid envelopes', async () => {
    const corrupt = { schemaVersion: SAVE_SCHEMA_VERSION, savedAt: '2026-12-01', profile: { classId: 'unknown' } }
    const store = createMemoryStore({ [SAVE_SLOT_KEY]: corrupt })
    const repo = createSaveRepository(store, 'memory')

    const result = await repo.load()
    assert.equal(result.status, 'corrupt')
    assert.equal(result.profile.progression.level, 1)
    assert.ok(store.data.has(CORRUPT_BACKUP_KEY))

    // Future schema version is rejected cleanly
    assert.equal(parseSave({ schemaVersion: SAVE_SCHEMA_VERSION + 5 }).ok, false)

    // Out-of-range item value is rejected cleanly
    const roster = createRosterState()
    const profile = roster.characters.barbarian
    const item = rollItem('common', 1, createSeededRandom(3), () => allocateItemId(profile), 'notchedCleaver')
    item.implicit.value = 9999
    addItem(profile.inventory, item)
    const tampered = createSaveEnvelope(roster)
    assert.equal(parseSave(tampered).ok, false)
  })

  it('coalesces rapid save requests rather than writing per frame', async () => {
    const store = createMemoryStore()
    const repo = createSaveRepository(store, 'memory')
    const roster = createRosterState()
    const scheduler = createSaveScheduler(repo, () => roster, () => {}, 25)

    for (let frame = 0; frame < 20; frame += 1) {
      scheduler.request('pickup')
    }
    await scheduler.flush()
    assert.equal(scheduler.getStats().writes, 1)
    assert.equal(scheduler.getStats().failures, 0)
    scheduler.dispose()
  })

  it('uses distinct entity types cleanly when checking reward sources', () => {
    const reaver = createAshenReaverEntity(9, { x: 0, z: 0 })
    assert.equal(reaver.enemyType, 'ashenReaver')
  })
})
