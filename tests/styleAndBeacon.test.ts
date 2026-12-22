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
