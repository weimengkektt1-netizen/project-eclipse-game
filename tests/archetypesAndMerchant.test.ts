import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { createEnemyEntity } from '../src/game/simulation/enemies'
import { createAshenWardenEntity } from '../src/game/simulation/ashenWarden'
import { getSentinelHitZone } from '../src/game/combat/damageSystem'
import { updateBasicAttack } from '../src/game/combat/attackSystem'
import { CombatSystem } from '../src/game/combat/combatSystem'
import { createEnemyPresentation, updateEnemyPresentation } from '../src/game/combat/createEnemyPresentation'
import { createDungeonState } from '../src/game/dungeon/dungeonState'
import { createDungeonWorld } from '../src/game/dungeon/dungeonWorld'
import { updateDungeonFlow } from '../src/game/dungeon/dungeonFlow'
import { ARENA_WORLD } from '../src/game/world'
import type { CombatEvent } from '../src/game/combat/types'
import {
  computeMerchantRunBonuses,
  createMerchantState,
  purchaseMerchantOffer,
} from '../src/game/progression/merchant'
import { CHAMBER_OATHS, getChamberOath } from '../src/game/progression/chamberChoice'

const IDLE_INPUT = {
  attackPressed: false,
  dodgePressed: false,
  guardHeld: false,
  keyboard: { x: 0, forward: 0, sprint: false },
  touch: { x: 0, forward: 0, active: false },
  lastTouch: { x: 0, forward: 0, active: false },
  camera: { rightX: 1, rightZ: 0, forwardX: 0, forwardZ: -1 },
}

const OPEN_WORLD = { bounds: ARENA_WORLD.bounds, playerRadius: 0.38, obstacles: [] }

test('Ashen Archer kites backward when player closes in, fires hostileBolt, and bolts can be Perfect Parried', () => {
  const state = createGameState('barbarian')
  const player = getPlayerEntity(state)
  player.components.transform.position.x = 0
  player.components.transform.position.z = 0

  const archer = createEnemyEntity(30, 'ashenArcher', { x: 0, z: 2.0 })
  archer.combat.state = 'chase'
  archer.combat.attackCooldownRemaining = 1.0
  state.entities.set(archer.id, archer)

  const combat = new CombatSystem(OPEN_WORLD)
  const events: CombatEvent[] = []

  // While on cooldown & close (< 4.4 * 0.72), Archer backs away (+Z)
  const zBefore = archer.components.transform.position.z
  for (let i = 0; i < 10; i += 1) combat.update(state, IDLE_INPUT, 0.05, (e) => events.push(e))
  assert.ok(archer.components.transform.position.z > zBefore + 0.25, 'archer should kite backward from close player')

  // Move archer to ideal shot range (5m) and reset cooldown so it winds up & fires hostileBolt
  archer.components.transform.position.z = 5.0
  archer.combat.attackCooldownRemaining = 0
  for (let i = 0; i < 20; i += 1) combat.update(state, IDLE_INPUT, 0.05, (e) => events.push(e))
  assert.ok(events.some((e) => e.type === 'enemyProjectileCast' && e.enemyId === archer.id), 'archer should emit enemyProjectileCast')
  const bolt = state.projectiles.find((p) => p.ownerId === archer.id && p.kind === 'hostileBolt')
  assert.ok(bolt, 'combatSystem should spawn hostileBolt projectile')

  // Advance bolt until right in front of player, then tap Guard (F) for Perfect Parry!
  const hpBefore = player.components.health.current
  for (let i = 0; i < 15; i += 1) {
    const close = state.projectiles.some((p) => p.ownerId === archer.id && Math.hypot(p.x, p.z) < 2.2)
    combat.update(state, { ...IDLE_INPUT, guardHeld: close }, 0.04, (e) => events.push(e))
  }
  assert.equal(player.components.health.current, hpBefore, 'perfect parry on hostileBolt should prevent damage')
  assert.ok(events.some((e) => e.type === 'perfectParry'), 'parrying archer bolt should trigger perfectParry')
})

test('Ashen Stalker lunges forward on dash windup completion and strikes player', () => {
  const state = createGameState('barbarian')
  const player = getPlayerEntity(state)
  player.components.transform.position.x = 0
  player.components.transform.position.z = 0

  const stalker = createEnemyEntity(31, 'ashenStalker', { x: 0, z: 3.1 })
  stalker.combat.state = 'chase'
  stalker.combat.attackCooldownRemaining = 0
  state.entities.set(stalker.id, stalker)

  const combat = new CombatSystem(OPEN_WORLD)
  const events: CombatEvent[] = []
  const hpBefore = player.components.health.current

  for (let i = 0; i < 18; i += 1) combat.update(state, IDLE_INPUT, 0.05, (e) => events.push(e))

  assert.ok(stalker.components.transform.position.z < 1.2, 'stalker should lunge forward toward player')
  assert.ok(player.components.health.current < hpBefore, 'stalker dash lunge should damage unguarded player')
  assert.ok(events.some((e) => e.type === 'playerDamaged' && e.attackerId === stalker.id))
})

test('Gloam Sanctum Wave 1 spawns Reaver, Archer, and Stalker with valid 3D presentations', () => {
  const game = createGameState('barbarian')
  const player = getPlayerEntity(game)
  const dungeon = createDungeonState('gloamSanctum', false)
  const world = createDungeonWorld(ARENA_WORLD)

  player.components.transform.position.z = 4.5
  updateDungeonFlow(game, dungeon, world)

  const types = dungeon.normalEnemyIds.map((id) => {
    const entity = game.entities.get(id)
    assert.ok(entity && entity.kind === 'enemy')
    const pres = createEnemyPresentation(entity.enemyType)
    updateEnemyPresentation(pres, entity, 1.2)
    return entity.enemyType
  })

  assert.ok(types.includes('ashenReaver'))
  assert.ok(types.includes('ashenArcher'))
  assert.ok(types.includes('ashenStalker'))
})

test('Sanctum Merchant offers enforce gold & stock limits and grant permanent in-run Elixir bonuses', () => {
  const state = createMerchantState()
  const purse = { value: 95 }

  // Free Sanctum Spring succeeds once, then soldOut
  const spring1 = purchaseMerchantOffer(state, 'sanctumSpring', purse)
  assert.equal(spring1.ok, true)
  assert.equal(purse.value, 95)
  const spring2 = purchaseMerchantOffer(state, 'sanctumSpring', purse)
  assert.deepEqual(spring2, { ok: false, reason: 'soldOut' })

  // Mystery Relic (120G) rejected when player has 95G
  assert.deepEqual(purchaseMerchantOffer(state, 'mysteryRelic', purse), { ok: false, reason: 'insufficientGold' })

  // Crimson Elixir (80G) succeeds and grants +18% DMG, +10% Crit
  const elixir = purchaseMerchantOffer(state, 'crimsonElixir', purse)
  assert.equal(elixir.ok, true)
  assert.equal(purse.value, 15)
  assert.deepEqual(computeMerchantRunBonuses(state), { damagePercent: 18, critChance: 10 })
})

test('Obsidian Shield Sentinel blocks 50% frontal light hits, takes 1.25x backstab break, and builds valid 3D rig', () => {
  const state = createGameState('barbarian')
  const player = getPlayerEntity(state)
  const sentinel = createEnemyEntity(40, 'ashenSentinel', { x: 0, z: 2.0 })
  sentinel.components.transform.rotationY = Math.PI // facing -Z toward player at (0, 0)
  state.entities.set(sentinel.id, sentinel)

  // Verify 3D presentation rig builds & updates cleanly
  const pres = createEnemyPresentation('ashenSentinel')
  updateEnemyPresentation(pres, sentinel, 0.5)

  // Frontal hit zone -> 50% shield block (18 * 0.5 = 9)
  player.components.transform.position.x = 0
  player.components.transform.position.z = 0.5
  assert.equal(getSentinelHitZone(player, sentinel), 'frontalShield')
  const frontalEvents: CombatEvent[] = []
  updateBasicAttack(state, player, true, 0.05, (e) => frontalEvents.push(e), () => 0.99)
  updateBasicAttack(state, player, false, 0.12, (e) => frontalEvents.push(e), () => 0.99)
  const frontalHit = frontalEvents.find((e) => e.type === 'attackHit')
  assert.ok(frontalHit && frontalHit.type === 'attackHit')
  assert.equal(frontalHit.isShieldBlocked, true)
  assert.equal(frontalHit.amount, 9)

  // Move behind Sentinel (z = 3.5) -> backstab break (1.25x damage!)
  player.combat.basicAttack.phase = 'ready'
  player.combat.basicAttack.cooldownRemaining = 0
  player.combat.basicAttack.comboStage = 0
  player.combat.basicAttack.comboWindowRemaining = 0
  player.components.transform.position.z = 3.5
  assert.equal(getSentinelHitZone(player, sentinel), 'backstab')
  const backEvents: CombatEvent[] = []
  updateBasicAttack(state, player, true, 0.05, (e) => backEvents.push(e), () => 0.99)
  updateBasicAttack(state, player, false, 0.12, (e) => backEvents.push(e), () => 0.99)
  const backHit = backEvents.find((e) => e.type === 'attackHit')
  assert.ok(backHit && backHit.type === 'attackHit')
  assert.equal(backHit.isBackstab, true)
  assert.equal(backHit.amount, 23)
})

test('Boss Phase II crossing 50% HP emits bossPhaseTwo once and summons 2 Shadow Guard reinforcements', () => {
  const state = createGameState('barbarian')
  const player = getPlayerEntity(state)
  player.components.transform.position.x = 0
  player.components.transform.position.z = 0
  const boss = createAshenWardenEntity(50, { x: 0, z: -4 })
  boss.combat.state = 'chase'
  boss.components.health.current = Math.floor(boss.components.health.maximum * 0.48)
  state.entities.set(boss.id, boss)

  const combat = new CombatSystem(OPEN_WORLD)
  const events: CombatEvent[] = []
  combat.update(state, IDLE_INPUT, 0.05, (e) => events.push(e))
  combat.update(state, IDLE_INPUT, 0.05, (e) => events.push(e))

  const phase2Events = events.filter((e) => e.type === 'bossPhaseTwo')
  assert.equal(phase2Events.length, 1, 'bossPhaseTwo should fire exactly once')
  const spawnedGuards = [...state.entities.values()].filter((e) => e.kind === 'enemy')
  assert.equal(spawnedGuards.length, 2, 'Boss Phase II should summon 2 Shadow Guards')
  assert.ok(spawnedGuards.some((e) => e.enemyType === 'ashenStalker'))
  assert.ok(spawnedGuards.some((e) => e.enemyType === 'ashenArcher'))

  // Chamber Oath definitions sanity check
  assert.equal(CHAMBER_OATHS.length, 3)
  assert.equal(getChamberOath('bloodTrial').spawnsSentinelEscort, true)
  assert.equal(getChamberOath('greedVault').immediateGold, 150)
})
