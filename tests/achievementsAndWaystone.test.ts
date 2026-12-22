import test from 'node:test'
import assert from 'node:assert/strict'
import { allocateItemId, createRosterState } from '../src/game/profile/profile'
import { rollItem } from '../src/game/loot/lootTable'
import { createSeededRandom } from '../src/game/loot/random'
import {
  claimAchievementReward,
  countClaimableAchievements,
  ensureAchievementState,
  equipHeroTitle,
  evaluateAchievements,
  getActiveHeroTitleText,
} from '../src/game/progression/achievements'
import { ensureReliquaryState } from '../src/game/progression/reliquary'
import { createSaveEnvelope, parseSave } from '../src/game/persistence/saveSchema'
import { createEnemyEntity } from '../src/game/simulation/enemies'
import { createEnemyPresentation, updateEnemyPresentation } from '../src/game/combat/createEnemyPresentation'
import { assignEliteAffix } from '../src/game/combat/eliteAffixes'

test('Prestige Achievements unlock, pay Gold & Eclipse Keys, equip Titles, and survive save/reload', () => {
  const roster = createRosterState('barbarian', 'eclipseSpire')
  const profile = roster.characters.barbarian
  const ach = ensureAchievementState(profile)
  const rel = ensureReliquaryState(profile)

  assert.equal(evaluateAchievements(profile).length, 0)
  assert.equal(getActiveHeroTitleText(profile), null)

  // Trigger multiple milestones
  profile.dungeon.clears = 1
  profile.dungeon.bestRiftFloor = 3
  ach.totalParries = 5
  ach.peakStyleReachedS = true
  ach.bloodMoonClears = 1
  rel.totalOpened = 10
  profile.inventory.equipment.weapon = rollItem(
    'legendary',
    8,
    createSeededRandom(2101),
    () => allocateItemId(profile),
    'emberAxe',
  )

  const newly = evaluateAchievements(profile)
  assert.ok(newly.length >= 7, `Expected at least 7 unlocked achievements, got ${newly.length}`)
  assert.equal(countClaimableAchievements(profile), newly.length)

  const goldBefore = profile.gold
  const keysBefore = rel.keys
  const claimRes = claimAchievementReward(profile, 'parryMaster')
  assert.equal(claimRes.ok, true)
  assert.equal(profile.gold, goldBefore + 200)
  assert.equal(rel.keys, keysBefore + 1)

  // Duplicate claim rejected
  const dup = claimAchievementReward(profile, 'parryMaster')
  assert.equal(dup.ok, false)

  // Equip title & verify persistence round-trip
  assert.equal(equipHeroTitle(profile, 'bloodMoonSlayer'), true)
  assert.equal(getActiveHeroTitleText(profile), '血月屠戮者')

  const envelope = createSaveEnvelope(roster)
  const parsed = parseSave(envelope)
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  const reloaded = parsed.roster.characters.barbarian
  assert.equal(getActiveHeroTitleText(reloaded), '血月屠戮者')
  assert.ok(reloaded.achievements?.claimed.includes('parryMaster'))
  assert.equal(reloaded.achievements?.totalParries, 5)
})

test('Enemy 3D overhead presentation renders 0-draw-call Poise & Elite Arcane Shield bar (3 instances)', () => {
  const elite = createEnemyEntity(99, 'ashenReaverElite', { x: 0, z: 0 })
  assignEliteAffix(elite, 'arcaneShield')
  const pres = createEnemyPresentation('ashenReaverElite')
  assert.equal(pres.healthBarMesh.count, 3)

  updateEnemyPresentation(pres, elite, 0.2)
  const shieldPoiseKey = pres.lastPoise
  assert.ok(shieldPoiseKey >= 1000, 'Arcane Shield state should encode cyan shield bar mode')

  elite.combat.eliteShield = 0
  elite.combat.poise.current = Math.round(elite.combat.poise.maximum * 0.5)
  updateEnemyPresentation(pres, elite, 0.5)
  assert.notEqual(pres.lastPoise, shieldPoiseKey)
  assert.ok(pres.lastPoise >= 40 && pres.lastPoise <= 60)

  elite.combat.poise.staggeredRemaining = 2.0
  updateEnemyPresentation(pres, elite, 0.8)
  assert.ok(pres.lastPoise >= 2000, 'Staggered state should switch overhead poise bar to crimson-orange alert')
})
