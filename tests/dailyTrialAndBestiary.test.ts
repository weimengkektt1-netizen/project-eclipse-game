import test from 'node:test'
import assert from 'node:assert/strict'
import { createRosterState } from '../src/game/profile/profile'
import { createSeededRandom } from '../src/game/loot/random'
import { createSaveEnvelope, parseSave } from '../src/game/persistence/saveSchema'
import {
  DAILY_TRIAL_DAYS,
  canClaimDailyTrial,
  claimDailyTrialReward,
} from '../src/game/progression/dailyTrial'
import {
  BESTIARY_ENTRIES,
  claimBestiaryReward,
  countClaimableBestiary,
  recordBestiaryKill,
} from '../src/game/progression/bestiary'
import { ensureReliquaryState } from '../src/game/progression/reliquary'

test('7-Day Sanctum Trial enforces 1 claim per calendar date, grants keys/gems/legendaries, and persists across saves', () => {
  const roster = createRosterState('barbarian', 'gloamSanctum')
  const profile = roster.characters.barbarian
  const rng = createSeededRandom(3030)

  assert.equal(canClaimDailyTrial(profile.dailyTrial, '2026-12-22'), true)
  const day1 = claimDailyTrialReward(profile, rng, '2026-12-22')
  assert.equal(day1.ok, true)
  if (!day1.ok) return
  assert.equal(day1.def.day, 1)
  assert.equal(profile.gold, 250)
  assert.equal(ensureReliquaryState(profile).keys, 2) // 1 welcome + 1 day1

  // Same-day repeat is blocked
  assert.equal(canClaimDailyTrial(profile.dailyTrial, '2026-12-22'), false)
  const dup = claimDailyTrialReward(profile, rng, '2026-12-22')
  assert.equal(dup.ok, false)

  // Next day grants Day 2 Legendary Gem
  const day2 = claimDailyTrialReward(profile, rng, '2026-12-23')
  assert.equal(day2.ok, true)
  if (day2.ok) assert.ok(day2.gem)
  assert.equal(profile.gems.stash.length, 1)

  // Claim days 3..7 across sequential dates
  for (let d = 3; d <= DAILY_TRIAL_DAYS.length; d += 1) {
    const res = claimDailyTrialReward(profile, rng, `2026-12-${21 + d}`)
    assert.equal(res.ok, true)
  }
  assert.equal(canClaimDailyTrial(profile.dailyTrial, '2026-12-31'), false)
  assert.ok(profile.inventory.items.some((item) => item.rarity === 'legendary'))

  const parsed = parseSave(createSaveEnvelope(roster))
  assert.equal(parsed.ok, true)
  if (parsed.ok) {
    assert.equal(parsed.roster.characters.barbarian.dailyTrial?.claimedDays, 7)
    assert.equal(parsed.roster.characters.barbarian.dailyTrial?.lastClaimDate, '2026-12-28')
  }
})

test('Sanctum Bestiary tracks kills across enemies & Bosses, awards Gold/Keys on mastery, and persists across saves', () => {
  const roster = createRosterState('demonHunter', 'cinderVault')
  const profile = roster.characters.demonHunter

  assert.equal(recordBestiaryKill(profile, 'ashenReaver'), false)
  assert.equal(recordBestiaryKill(profile, 'ashenReaver'), false)
  assert.equal(recordBestiaryKill(profile, 'ashenReaver'), true) // 3rd kill unlocks mastery
  assert.equal(recordBestiaryKill(profile, 'moltenColossus'), true) // 1st Boss kill unlocks mastery
  assert.equal(countClaimableBestiary(profile), 2)

  const keysBefore = ensureReliquaryState(profile).keys
  const claimBoss = claimBestiaryReward(profile, 'moltenColossus')
  assert.equal(claimBoss.ok, true)
  assert.equal(profile.gold, BESTIARY_ENTRIES.moltenColossus.rewardGold)
  assert.equal(ensureReliquaryState(profile).keys, keysBefore + 1)
  assert.equal(countClaimableBestiary(profile), 1)

  // Duplicate claim rejected
  assert.equal(claimBestiaryReward(profile, 'moltenColossus').ok, false)

  const parsed = parseSave(createSaveEnvelope(roster))
  assert.equal(parsed.ok, true)
  if (parsed.ok) {
    const saved = parsed.roster.characters.demonHunter.bestiary
    assert.equal(saved?.kills.ashenReaver, 3)
    assert.equal(saved?.kills.moltenColossus, 1)
    assert.deepEqual(saved?.claimed, ['moltenColossus'])
  }
})
