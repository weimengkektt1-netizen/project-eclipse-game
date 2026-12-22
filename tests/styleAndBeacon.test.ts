import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addStyleScore,
  createStyleRankState,
  getStyleRankInfo,
  penalizeStyleScore,
  updateStyleRank,
} from '../src/game/combat/styleRankSystem'
import {
  createRitualBeaconState,
  updateRitualBeacon,
} from '../src/game/dungeon/ritualBeacon'
import { createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { createAshenWardenEntity } from '../src/game/simulation/ashenWarden'
import { CombatSystem } from '../src/game/combat/combatSystem'
import { ARENA_WORLD } from '../src/game/world'
import type { CombatEvent } from '../src/game/combat/types'

test('Action Style Rank climbs D -> SSS on combos/parries, rewards +30% bonus, decays on idle, and drops on hit', () => {
  const state = createStyleRankState()
  assert.equal(getStyleRankInfo(state).rank, 'D')
  assert.equal(getStyleRankInfo(state).rewardBonusPct, 0)

  // Chain parries + executes up to SSS
  for (let i = 0; i < 8; i += 1) addStyleScore(state, 28, true)
  const sss = getStyleRankInfo(state)
  assert.equal(sss.rank, 'SSS')
  assert.equal(sss.rewardBonusPct, 30)
  assert.equal(state.peakRank, 'SSS')
  assert.equal(state.comboHits, 8)

  // Taking damage drops score cleanly
  penalizeStyleScore(state, 40)
  assert.ok(state.score < 200)

  // Idle decay after 3.2s grace period
  updateStyleRank(state, 3.0)
  const scoreBeforeDecay = state.score
  updateStyleRank(state, 2.0)
  assert.ok(state.score < scoreBeforeDecay, 'style score should decay after idle grace period')
})

test('Ritual Beacon charges inside radius to 100%, decays slowly outside, and triggers capture once', () => {
  const beacon = createRitualBeaconState()
  beacon.active = true

  // Stand inside circle for half the duration
  assert.equal(updateRitualBeacon(beacon, beacon.x, beacon.z, 1.7), false)
  assert.ok(beacon.progress >= 0.49 && beacon.progress <= 0.51)

  // Step outside -> gentle decay
  const beforeOut = beacon.progress
  assert.equal(updateRitualBeacon(beacon, beacon.x + 10, beacon.z, 1.0), false)
  assert.ok(beacon.progress < beforeOut && beacon.progress > 0.3)

  // Stand inside until 100% -> returns true exactly once
  assert.equal(updateRitualBeacon(beacon, beacon.x + 0.5, beacon.z - 0.5, 3.0), true)
  assert.equal(beacon.completed, true)
  assert.equal(updateRitualBeacon(beacon, beacon.x, beacon.z, 1.0), false)
})

test('Boss Dash Cleave lunges forward with parryable strike and Phase II Flame Wave fires a 3-bolt fan', () => {
  const idle = {
    attackPressed: false,
    dodgePressed: false,
    guardHeld: false,
    keyboard: { x: 0, forward: 0, sprint: false },
    touch: { x: 0, forward: 0, active: false },
    lastTouch: { x: 0, forward: 0, active: false },
    camera: { rightX: 1, rightZ: 0, forwardX: 0, forwardZ: -1 },
  }
  const openWorld = { bounds: ARENA_WORLD.bounds, playerRadius: 0.38, obstacles: [] }

  // 1. Dash Cleave lunge
  const state1 = createGameState('barbarian')
  const player1 = getPlayerEntity(state1)
  player1.components.transform.position.x = 0
  player1.components.transform.position.z = 0
  const boss1 = createAshenWardenEntity(70, { x: 0, z: -5.0 })
  boss1.combat.state = 'chase'
  boss1.combat.attackCooldownRemaining = 0
  boss1.combat.nextAttack = 'dashCleave'
  state1.entities.set(boss1.id, boss1)

  const combat1 = new CombatSystem(openWorld)
  const ev1: CombatEvent[] = []
  for (let i = 0; i < 24; i += 1) combat1.update(state1, idle, 0.05, (e) => ev1.push(e))
  assert.ok(boss1.components.transform.position.z > -2.5, 'boss dashCleave should lunge strongly toward player')
  assert.ok(ev1.some((e) => e.type === 'bossTelegraph' && e.attackType === 'dashCleave'))

  // 2. Phase II Flame Wave 3-bolt fan
  const state2 = createGameState('barbarian')
  const player2 = getPlayerEntity(state2)
  player2.components.transform.position.x = 0
  player2.components.transform.position.z = 0
  const boss2 = createAshenWardenEntity(71, { x: 0, z: -6.0 })
  boss2.combat.state = 'enraged'
  boss2.combat.enraged = true
  boss2.combat.phase2Summoned = true
  boss2.combat.attackCooldownRemaining = 0
  boss2.combat.nextAttack = 'flameWave'
  state2.entities.set(boss2.id, boss2)

  const combat2 = new CombatSystem(openWorld)
  const ev2: CombatEvent[] = []
  for (let i = 0; i < 20; i += 1) combat2.update(state2, idle, 0.05, (e) => ev2.push(e))
  const waveCasts = ev2.filter((e) => e.type === 'enemyProjectileCast' && e.enemyId === boss2.id)
  assert.equal(waveCasts.length, 3, 'Boss flameWave should fire a 3-bolt crimson shockwave fan')
})
