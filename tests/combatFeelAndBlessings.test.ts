import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { createEnemyEntity } from '../src/game/simulation/enemies'
import { createAshenWardenEntity } from '../src/game/simulation/ashenWarden'
import { applyDamage, resolveHostileStrike } from '../src/game/combat/damageSystem'
import { updateBasicAttack } from '../src/game/combat/attackSystem'
import { CombatSystem } from '../src/game/combat/combatSystem'
import { ARENA_WORLD } from '../src/game/world'
import type { CombatEvent } from '../src/game/combat/types'
import { createSeededRandom } from '../src/game/loot/random'
import { computeRunBlessingTotals, rollBlessingChoices } from '../src/game/progression/blessings'
import { computeDerivedStats } from '../src/game/progression/stats'

const IDLE_INPUT = {
  attackPressed: false,
  dodgePressed: false,
  guardHeld: false,
  keyboard: { x: 0, forward: 0, sprint: false },
  touch: { x: 0, forward: 0, active: false },
  lastTouch: { x: 0, forward: 0, active: false },
  camera: { rightX: 1, rightZ: 0, forwardX: 0, forwardZ: -1 },
}

test('Perfect Parry negates damage, grants resource & ultimate, opens counter window, and breaks normal enemy poise', () => {
  const state = createGameState('barbarian')
  const player = getPlayerEntity(state)
  const enemy = createEnemyEntity(10, 'ashenReaver', { x: 0, z: 1.5 })
  state.entities.set(enemy.id, enemy)

  player.combat.guard.active = true
  player.combat.guard.parryWindowRemaining = 0.2
  const hpBefore = player.components.health.current
  const events: CombatEvent[] = []

  const dmg = resolveHostileStrike(enemy, player, 24, true, (e) => events.push(e))

  assert.equal(dmg, 0)
  assert.equal(player.components.health.current, hpBefore)
  assert.equal(player.components.resource.current, 25)
  assert.equal(player.combat.ultimate.charge, 25)
  assert.equal(player.combat.guard.counterWindowRemaining, 1.25)
  assert.ok(enemy.combat.poise.staggeredRemaining > 0, 'normal enemy should be staggered on perfect parry')
  assert.ok(events.some((e) => e.type === 'perfectParry'))
  assert.ok(events.some((e) => e.type === 'poiseBroken' && e.targetId === enemy.id))
})

test('Standard Guard reduces blockable damage by 70%, while unblockable strikes bypass Guard', () => {
  const state = createGameState('barbarian')
  const player = getPlayerEntity(state)
  const enemy = createEnemyEntity(11, 'ashenReaver', { x: 0, z: 1.5 })
  state.entities.set(enemy.id, enemy)

  player.combat.guard.active = true
  player.combat.guard.parryWindowRemaining = 0
  const events: CombatEvent[] = []

  const guardedDmg = resolveHostileStrike(enemy, player, 30, true, (e) => events.push(e))
  assert.equal(guardedDmg, 9, '30 * 0.3 = 9 damage through standard guard')
  assert.ok(events.some((e) => e.type === 'guardBlocked'))

  const unblockableEvents: CombatEvent[] = []
  const unblockableDmg = resolveHostileStrike(enemy, player, 30, false, (e) => unblockableEvents.push(e))
  assert.equal(unblockableDmg, 30, 'unblockable strike should deal full damage')
  assert.ok(unblockableEvents.some((e) => e.type === 'playerDamaged'))
})

test('Perfect Dodge during i-frames negates damage and awards resource & ultimate charge', () => {
  const state = createGameState('barbarian')
  const player = getPlayerEntity(state)
  const enemy = createEnemyEntity(12, 'ashenReaver', { x: 0, z: 1.5 })
  state.entities.set(enemy.id, enemy)

  player.combat.dodge.invulnerabilityRemaining = 0.2
  const hpBefore = player.components.health.current
  const events: CombatEvent[] = []

  const dmg = resolveHostileStrike(enemy, player, 35, false, (e) => events.push(e))
  assert.equal(dmg, 0)
  assert.equal(player.components.health.current, hpBefore)
  assert.equal(player.components.resource.current, 20)
  assert.equal(player.combat.ultimate.charge, 15)
  assert.ok(events.some((e) => e.type === 'perfectDodge'))
})

test('Magnetic melee lunge closes gap without overshooting, and Counter-Execute + Interrupt + Stagger amplify damage', () => {
  const state = createGameState('barbarian')
  const player = getPlayerEntity(state)
  player.components.transform.position.x = 0
  player.components.transform.position.z = 0
  player.components.transform.rotationY = Math.PI // facing away initially

  const enemy = createEnemyEntity(13, 'ashenReaverElite', { x: 0, z: 3.0 })
  enemy.combat.attackPhase = 'windup'
  state.entities.set(enemy.id, enemy)

  player.combat.guard.counterWindowRemaining = 1.0
  const events: CombatEvent[] = []

  updateBasicAttack(state, player, true, 0.05, (e) => events.push(e), () => 0.99)
  // Player should have turned toward +Z and lunged up to 0.85m
  assert.ok(player.components.transform.position.z > 0.5, 'should magnetically lunge toward enemy')
  assert.ok(player.components.transform.position.z < 1.5, 'should never overshoot enemy')

  // Step through windup into active hit frame
  updateBasicAttack(state, player, false, 0.12, (e) => events.push(e), () => 0.99)
  const hit = events.find((e) => e.type === 'attackHit')
  assert.ok(hit && hit.type === 'attackHit', 'magnetic lunge should bring enemy into hit range')
  assert.equal(hit.isCounterExecute, true)
  assert.equal(hit.isInterrupt, true)
  assert.equal(hit.isCrit, true, 'counter-execute should guarantee crit')
  assert.equal(player.combat.guard.counterWindowRemaining, 0, 'counter window consumed on execute')

  // Staggered hostiles take +45% vulnerability bonus damage
  enemy.combat.poise.staggeredRemaining = 2.0
  const normalDamage = applyDamage(player, enemy, 20)
  assert.equal(normalDamage, 29, '20 * 1.45 = 29 damage on staggered target')
})

test('Enraged Boss emits bossTrackingCast and spawns a telegraphed hostile AoE that damages player on detonation', () => {
  const state = createGameState('barbarian')
  const player = getPlayerEntity(state)
  player.components.transform.position.x = 0
  player.components.transform.position.z = 0
  const boss = createAshenWardenEntity(20, { x: 0, z: 5 })
  boss.components.health.current = Math.floor(boss.components.health.maximum * 0.45)
  boss.combat.state = 'chase'
  boss.combat.trackingCooldownRemaining = 0.01
  state.entities.set(boss.id, boss)

  const combat = new CombatSystem(ARENA_WORLD)
  const events: CombatEvent[] = []

  combat.update(state, IDLE_INPUT, 0.03, (e) => events.push(e))
  assert.ok(events.some((e) => e.type === 'bossTrackingCast'), 'enraged boss should emit bossTrackingCast')
  const hostileZone = state.areaEffects.find((a) => a.ownerId === boss.id)
  assert.ok(hostileZone, 'bossTrackingCast should spawn a telegraphed hostile areaEffect')
  assert.ok(hostileZone.delayRemaining > 0.8)

  // Stand still until zone detonates (~0.95s)
  const hpBefore = player.components.health.current
  for (let i = 0; i < 25; i += 1) {
    combat.update(state, IDLE_INPUT, 0.05, (e) => events.push(e))
  }
  assert.ok(player.components.health.current < hpBefore, 'standing in boss tracking AoE should damage player')
})

test('Roguelike 3-Choice Blessings roll unique choices and integrate cleanly into computeDerivedStats', () => {
  const rng = createSeededRandom(42)
  const firstPick = rollBlessingChoices([], rng, 3)
  assert.equal(firstPick.length, 3)
  assert.equal(new Set(firstPick.map((b) => b.id)).size, 3)

  const secondPick = rollBlessingChoices([firstPick[0].id], rng, 3)
  assert.equal(secondPick.length, 3)
  assert.ok(!secondPick.some((b) => b.id === firstPick[0].id), 'should avoid already-owned blessings')

  const totals = computeRunBlessingTotals(['thunderEdge', 'immortalAegis', 'godslayer'])
  assert.equal(totals.lightningOn3rdHit, true)
  assert.equal(totals.maxHealth, 60)
  assert.equal(totals.damagePercent, 42)
  assert.equal(totals.critChance, 8)

  const emptyEquip = { weapon: null, armor: null, amulet: null }
  const base = computeDerivedStats(1, emptyEquip, 'barbarian')
  const blessed = computeDerivedStats(1, emptyEquip, 'barbarian', undefined, undefined, totals)
  assert.equal(blessed.maxHealth, base.maxHealth + 60)
  assert.equal(blessed.damagePercent, base.damagePercent + 42)
  assert.equal(blessed.critChance, base.critChance + 8)
})

test('Ranged classes (Wizard & Demon Hunter) apply poise damage with skills and projectiles to stagger hostiles', () => {
  const state = createGameState('wizard')
  const player = getPlayerEntity(state)
  player.components.transform.position.x = 0
  player.components.transform.position.z = 0

  const enemy = createEnemyEntity(60, 'ashenReaver', { x: 0, z: 2.2 })
  enemy.components.health.maximum = 200
  enemy.components.health.current = 200
  state.entities.set(enemy.id, enemy)

  const combat = new CombatSystem({ bounds: ARENA_WORLD.bounds, playerRadius: 0.38, obstacles: [] })
  const events: CombatEvent[] = []

  // Cast Wizard Frost Ring (skill2 -> AoE poise 26) + Starlight Lance (skill3 -> heavy bolt poise 20) => >= 40 poise breaks!
  combat.update(state, { ...IDLE_INPUT, skill2Pressed: true }, 0.05, (e) => events.push(e))
  assert.ok(enemy.combat.poise.current >= 20, 'Wizard AoE skill should apply poise damage')

  combat.update(state, { ...IDLE_INPUT, skill3Pressed: true }, 0.05, (e) => events.push(e))
  for (let i = 0; i < 8; i += 1) {
    combat.update(state, IDLE_INPUT, 0.04, (e) => events.push(e))
  }
  assert.ok(enemy.combat.poise.staggeredRemaining > 0, 'Combined Wizard skills should stagger enemy')
  assert.ok(events.some((e) => e.type === 'poiseBroken' && e.targetId === enemy.id))
})
