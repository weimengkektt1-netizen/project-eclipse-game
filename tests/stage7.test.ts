import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { ARENA_WORLD } from '../src/game/world'
import { CLASS_DEFINITIONS, PLAYER_CLASS_IDS } from '../src/game/simulation/classes'
import { allocateEntityId, createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { createAshenReaverEntity } from '../src/game/simulation/ashenReaver'
import { CombatSystem } from '../src/game/combat/combatSystem'
import type { CombatEvent } from '../src/game/combat/types'
import { computeDerivedStats, applyDerivedStats } from '../src/game/progression/stats'
import { grantXp } from '../src/game/progression/progression'
import { createSeededRandom } from '../src/game/loot/random'
import { rollItem } from '../src/game/loot/lootTable'
import { addItem, equipItem } from '../src/game/loot/inventory'
import { allocateItemId, createRosterState } from '../src/game/profile/profile'
import { SAVE_SCHEMA_VERSION, parseSave } from '../src/game/persistence/saveSchema'
import { SAVE_SLOT_KEY, createMemoryStore, createSaveRepository } from '../src/game/persistence/saveRepository'

const CAMERA_BASIS = { rightX: 1, rightZ: 0, forwardX: 0, forwardZ: -1 }
const IDLE_KB = { x: 0, forward: 0, sprint: false }
const IDLE_TOUCH = { x: 0, forward: 0 }

function makeOpenWorld() {
  return { bounds: ARENA_WORLD.bounds, playerRadius: 0.38, obstacles: [] }
}

describe('Stage 7 Common Contracts Across All Three Classes', () => {
  it('supports movement, health, resource, dodge, and derived stats for Barbarian, Wizard, and Demon Hunter', () => {
    for (const classId of PLAYER_CLASS_IDS) {
      const def = CLASS_DEFINITIONS[classId]
      const state = createGameState(classId)
      const player = getPlayerEntity(state)
      const combat = new CombatSystem(makeOpenWorld())

      assert.equal(player.classId, classId)
      assert.equal(player.components.health.maximum, def.health.maximum)
      assert.equal(player.components.resource.kind, def.resource.kind)
      assert.equal(player.components.resource.current, def.resource.starting)

      // Movement matches class speed
      const startZ = player.components.transform.position.z
      const speed = combat.update(
        state,
        { attackPressed: false, dodgePressed: false, keyboard: { x: 0, forward: 1, sprint: false }, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
        0.05,
        () => {},
      )
      assert.ok(Math.abs(speed - def.movementSpeed) < 1e-6)
      assert.ok(player.components.transform.position.z < startZ)

      // Dodge starts with class-specific cooldown and invulnerability
      combat.update(
        state,
        { attackPressed: false, dodgePressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
        1 / 60,
        () => {},
      )
      assert.equal(player.combat.dodge.active, true)
      assert.ok(player.combat.dodge.cooldownRemaining > 0)
      assert.ok(player.combat.dodge.invulnerabilityRemaining > 0)

      // Derived stats scale off class base health
      const stats = computeDerivedStats(3, { weapon: null, armor: null, amulet: null }, classId)
      assert.equal(stats.maxHealth, def.health.maximum + 20)
      applyDerivedStats(player, stats, true)
      assert.equal(player.components.health.maximum, def.health.maximum + 20)
    }
  })
})

describe('Stage 7 Barbarian Preservation & Skill 1 (Sunder Cleave)', () => {
  it('builds Rage on melee hit and spends 25 Rage on Sunder Cleave to hit multiple nearby foes', () => {
    const state = createGameState('barbarian')
    const player = getPlayerEntity(state)
    player.components.transform.position = { x: 0, y: 0.06, z: 0 }
    player.components.transform.rotationY = Math.PI // facing -Z

    const e1 = createAshenReaverEntity(allocateEntityId(state), { x: 0, z: -1.5 })
    const e2 = createAshenReaverEntity(allocateEntityId(state), { x: 1.8, z: 0.4 })
    state.entities.set(e1.id, e1)
    state.entities.set(e2.id, e2)

    const combat = new CombatSystem(makeOpenWorld())
    const events: CombatEvent[] = []

    // Basic melee hit deals 18 damage and grants 14 Rage
    for (let i = 0; i < 15; i += 1) {
      combat.update(
        state,
        { attackPressed: i === 0, dodgePressed: false, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
        1 / 60,
        (e) => events.push(e),
      )
    }
    assert.equal(e1.components.health.current, 64 - 18)
    assert.equal(player.components.resource.current, 14)

    // Insufficient Rage blocks Sunder Cleave
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill1Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      (e) => events.push(e),
    )
    assert.equal(player.combat.skills.skill1.cooldownRemaining, 0)

    // With 30 Rage, Sunder Cleave hits both e1 and e2 for 42 damage
    player.components.resource.current = 30
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill1Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      (e) => events.push(e),
    )
    assert.equal(player.components.resource.current, 5)
    assert.ok(player.combat.skills.skill1.cooldownRemaining > 0)
    assert.equal(e1.components.health.current, 64 - 18 - 42)
    assert.equal(e2.components.health.current, 64 - 42)
    assert.ok(events.some((e) => e.type === 'skillUsed' && e.skillId === 'sunderCleave'))
  })
})

describe('Stage 7 Wizard (Ember Bolt, Mana, Eclipse Nova)', () => {
  it('auto-assists Ember Bolt projectiles onto ranged targets and stops projectiles on blocking walls', () => {
    const state = createGameState('wizard')
    const player = getPlayerEntity(state)
    player.components.transform.position = { x: 0, y: 0.06, z: 4 }
    // Even facing away (+Z), mobile target assist guides the bolt toward the enemy at -Z
    player.components.transform.rotationY = 0

    const target = createAshenReaverEntity(allocateEntityId(state), { x: 0, z: -1 })
    state.entities.set(target.id, target)

    const combat = new CombatSystem(makeOpenWorld())
    let sawProjectile = false
    for (let i = 0; i < 45; i += 1) {
      combat.update(
        state,
        { attackPressed: i === 0, dodgePressed: false, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
        1 / 60,
        () => {},
      )
      if (state.projectiles.length > 0) sawProjectile = true
    }
    assert.equal(sawProjectile, true)
    assert.equal(target.components.health.current, 64 - 19)

    // Test wall collision blocks projectiles cleanly
    const wallWorld = {
      bounds: ARENA_WORLD.bounds,
      playerRadius: 0.36,
      obstacles: [{ kind: 'wall' as const, x: 0, z: 1.5, width: 6, depth: 0.5, height: 2, rotation: 0 }],
    }
    const wallState = createGameState('wizard')
    const wallPlayer = getPlayerEntity(wallState)
    wallPlayer.components.transform.position = { x: 0, y: 0.06, z: 4 }
    const hiddenTarget = createAshenReaverEntity(allocateEntityId(wallState), { x: 0, z: -1 })
    wallState.entities.set(hiddenTarget.id, hiddenTarget)
    const wallCombat = new CombatSystem(wallWorld)
    for (let i = 0; i < 45; i += 1) {
      wallCombat.update(
        wallState,
        { attackPressed: i === 0, dodgePressed: false, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
        1 / 60,
        () => {},
      )
    }
    assert.equal(hiddenTarget.components.health.current, 64)
  })

  it('telegraphs Eclipse Nova before detonating for 48 AoE damage and regenerates Mana', () => {
    const state = createGameState('wizard')
    const player = getPlayerEntity(state)
    player.components.transform.position = { x: 0, y: 0.06, z: 4 }
    const target = createAshenReaverEntity(allocateEntityId(state), { x: 0, z: -1 })
    state.entities.set(target.id, target)

    const combat = new CombatSystem(makeOpenWorld())
    // Cast Eclipse Nova (35 Mana)
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill1Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      () => {},
    )
    assert.equal(state.areaEffects.length, 1)
    assert.equal(state.areaEffects[0].resolved, false)
    assert.ok(state.areaEffects[0].delayRemaining > 0.3)
    // Enemy is NOT damaged yet during telegraph
    assert.equal(target.components.health.current, 64)
    const manaAfterCast = player.components.resource.current
    assert.ok(manaAfterCast <= 66)

    // Step past the 0.45s telegraph delay
    for (let i = 0; i < 35; i += 1) {
      combat.update(
        state,
        { attackPressed: false, dodgePressed: false, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
        1 / 60,
        () => {},
      )
    }
    assert.equal(target.components.health.current, 64 - 48)
    assert.ok(player.components.resource.current > manaAfterCast)
  })
})

describe('Stage 7 Demon Hunter (Dusk Bolt, Focus, Piercing Volley)', () => {
  it('fires rapid Dusk Bolts restoring Focus and casts 3-bolt Piercing Volley piercing lined-up foes', () => {
    const state = createGameState('demonHunter')
    const player = getPlayerEntity(state)
    player.components.transform.position = { x: 0, y: 0.06, z: 5 }
    player.components.resource.current = 50

    const front = createAshenReaverEntity(allocateEntityId(state), { x: 0, z: 1 })
    const back = createAshenReaverEntity(allocateEntityId(state), { x: 0, z: -1 })
    state.entities.set(front.id, front)
    state.entities.set(back.id, back)

    const combat = new CombatSystem(makeOpenWorld())
    // Basic Dusk Bolt hits front enemy only and restores Focus
    for (let i = 0; i < 25; i += 1) {
      combat.update(
        state,
        { attackPressed: i === 0, dodgePressed: false, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
        1 / 60,
        () => {},
      )
    }
    assert.equal(front.components.health.current, 64 - 15)
    assert.equal(back.components.health.current, 64)
    assert.ok(player.components.resource.current > 60)

    // Cast Piercing Volley (30 Focus) -> spawns 3 piercing bolts, center bolt pierces BOTH front and back
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill1Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      () => {},
    )
    assert.equal(state.projectiles.length, 3)
    for (let i = 0; i < 40; i += 1) {
      combat.update(
        state,
        { attackPressed: false, dodgePressed: false, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
        1 / 60,
        () => {},
      )
    }
    assert.equal(front.components.health.current, 64 - 15 - 24)
    assert.equal(back.components.health.current, 64 - 24)
  })
})

describe('Stage 7 Multi-Class Roster Persistence & v2 -> v3 Migration', () => {
  it('persists selectedClass and independent progress/equipment for all three classes', async () => {
    const store = createMemoryStore()
    const repo = createSaveRepository(store, 'memory')
    const roster = createRosterState('wizard')

    grantXp(roster.characters.barbarian.progression, 120)
    grantXp(roster.characters.wizard.progression, 260)
    grantXp(roster.characters.demonHunter.progression, 500)

    const wizItem = rollItem('rare', 2, createSeededRandom(11), () => allocateItemId(roster.characters.wizard), 'emberAxe')
    addItem(roster.characters.wizard.inventory, wizItem)
    equipItem(roster.characters.wizard.inventory, wizItem.id)
    roster.characters.demonHunter.dungeon.clears = 3

    await repo.save(roster)
    const loaded = await repo.load()
    assert.equal(loaded.status, 'loaded')
    assert.equal(loaded.roster.selectedClass, 'wizard')
    assert.equal(loaded.profile.classId, 'wizard')
    assert.equal(loaded.roster.characters.barbarian.progression.level, 2)
    assert.equal(loaded.roster.characters.wizard.progression.level, 3)
    assert.equal(loaded.roster.characters.demonHunter.progression.level, 4)
    assert.equal(loaded.roster.characters.wizard.inventory.equipment.weapon?.id, wizItem.id)
    assert.equal(loaded.roster.characters.demonHunter.dungeon.clears, 3)
  })

  it('migrates Stage 6 v2 Barbarian saves cleanly into Stage 7 v3 multi-class roster', async () => {
    const v2Save = {
      schemaVersion: 2,
      savedAt: '2026-12-20T00:00:00.000Z',
      profile: {
        classId: 'barbarian',
        progression: { level: 3, xp: 280 },
        inventory: { items: [], equipment: { weapon: null, armor: null, amulet: null } },
        nextItemSeq: 3,
        dungeon: { clears: 2, defeats: 1, furthestCheckpoint: 'cleared' },
        settings: { showTelemetry: false },
      },
    }
    const store = createMemoryStore({ [SAVE_SLOT_KEY]: v2Save })
    const repo = createSaveRepository(store, 'memory')

    const loaded = await repo.load()
    assert.equal(loaded.status, 'migrated')
    assert.equal(loaded.roster.selectedClass, 'barbarian')
    assert.equal(loaded.roster.characters.barbarian.progression.level, 3)
    assert.equal(loaded.roster.characters.barbarian.dungeon.clears, 2)
    assert.equal(loaded.roster.characters.wizard.progression.level, 1)
    assert.equal(loaded.roster.characters.demonHunter.progression.level, 1)
    assert.equal(loaded.roster.settings.showTelemetry, false)

    const parsed = parseSave(await store.get(SAVE_SLOT_KEY))
    assert.equal(parsed.ok, true)
    assert.equal((await store.get(SAVE_SLOT_KEY) as { schemaVersion: number }).schemaVersion, SAVE_SCHEMA_VERSION)
  })
})
