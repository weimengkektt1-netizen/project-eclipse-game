import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  SHRINE_DEFINITIONS,
  SHRINE_INTERACT_RADIUS,
  createDungeonShrines,
  findTriggeredShrine,
} from '../src/game/dungeon/shrineSystem'
import { computeEquipmentSetBonuses } from '../src/game/progression/setBonus'
import { computeDerivedStats } from '../src/game/progression/stats'
import {
  CODEX_TIERS,
  addCodexPoints,
  claimCodexTier,
  countClaimableCodexTiers,
  createCodexPassState,
  getCodexRank,
} from '../src/game/progression/codex'
import { createRosterState } from '../src/game/profile/profile'
import { createSaveEnvelope, parseSave } from '../src/game/persistence/saveSchema'
import { rollItem } from '../src/game/loot/lootTable'
import { createSeededRandom } from '../src/game/loot/random'

describe('Diablo Immortal Dungeon Shrines', () => {
  it('spawns 2 distinct shrines and triggers within interaction radius once', () => {
    const shrines = createDungeonShrines(createSeededRandom(101))
    assert.equal(shrines.length, 2)
    assert.notEqual(shrines[0].kind, shrines[1].kind)
    assert.ok(SHRINE_DEFINITIONS[shrines[0].kind].zhName.length > 0)

    // Far away returns null
    assert.equal(findTriggeredShrine(shrines, 0, 0), null)

    // Within radius triggers shrine 0
    const hit = findTriggeredShrine(shrines, shrines[0].x + SHRINE_INTERACT_RADIUS * 0.5, shrines[0].z)
    assert.equal(hit?.id, shrines[0].id)

    // Consumed shrine is no longer triggered
    shrines[0].consumed = true
    assert.equal(findTriggeredShrine(shrines, shrines[0].x, shrines[0].z), null)
  })
})

describe('Equipment Resonance Set Bonuses', () => {
  it('activates 2pc, 3pc, and 3-Legendary set tiers and feeds them into computeDerivedStats', () => {
    const rng = createSeededRandom(55)
    let seq = 1
    const wpnRare = rollItem('rare', 3, rng, () => `eq-${seq++}`, 'emberAxe')
    const armRare = rollItem('rare', 3, rng, () => `eq-${seq++}`, 'ashenHauberk')
    const amuRare = rollItem('rare', 3, rng, () => `eq-${seq++}`, 'sanctumSigil')

    // 1 piece: no set bonus
    const one = computeEquipmentSetBonuses({ weapon: wpnRare, armor: null, amulet: null })
    assert.equal(one.highRarityCount, 1)
    assert.equal(one.totals.critChance, 0)

    // 2 pieces: Oath 2pc (+8% crit, +35 maxHealth)
    const two = computeEquipmentSetBonuses({ weapon: wpnRare, armor: armRare, amulet: null })
    assert.equal(two.highRarityCount, 2)
    assert.equal(two.tiers[0].active, true)
    assert.equal(two.tiers[1].active, false)
    assert.equal(two.totals.critChance, 8)
    assert.equal(two.totals.maxHealth, 35)

    // 3 rare pieces: Oath 2pc + Sovereign 3pc
    const threeRare = computeEquipmentSetBonuses({ weapon: wpnRare, armor: armRare, amulet: amuRare })
    assert.equal(threeRare.tiers[1].active, true)
    assert.equal(threeRare.tiers[2].active, false)
    assert.equal(threeRare.totals.damagePercent, 18)
    assert.equal(threeRare.totals.cooldownReduction, 10)
    assert.equal(threeRare.totals.lifeOnKill, 8)

    // 3 legendary pieces: all 3 tiers active
    const wpnLeg = rollItem('legendary', 4, rng, () => `eq-${seq++}`, 'emberAxe')
    const armLeg = rollItem('legendary', 4, rng, () => `eq-${seq++}`, 'ashenHauberk')
    const amuLeg = rollItem('legendary', 4, rng, () => `eq-${seq++}`, 'sanctumSigil')
    const threeLeg = computeEquipmentSetBonuses({ weapon: wpnLeg, armor: armLeg, amulet: amuLeg })
    assert.equal(threeLeg.legendaryCount, 3)
    assert.equal(threeLeg.tiers.every((t) => t.active), true)
    assert.equal(threeLeg.totals.damagePercent, 33)
    assert.equal(threeLeg.totals.moveSpeedPercent, 10)

    // Derived stats include set bonuses (CDR +10%, Move Speed +10%)
    const derived = computeDerivedStats(1, { weapon: wpnLeg, armor: armLeg, amulet: amuLeg }, 'wizard')
    assert.equal(derived.cooldownReduction, 10)
    assert.equal(derived.moveSpeedPercent, 10)
  })
})

describe('Season Battle Pass Codex & Save Persistence', () => {
  it('unlocks tiers from points, claims rewards once, caps at Tier 10, and persists through saveSchema', () => {
    const codex = createCodexPassState()
    assert.equal(CODEX_TIERS.length, 10)
    assert.equal(getCodexRank(codex.points), 0)
    assert.equal(countClaimableCodexTiers(codex), 0)
    assert.deepEqual(claimCodexTier(codex, 1), { ok: false, reason: 'locked' })

    const unlocked = addCodexPoints(codex, 260)
    assert.deepEqual(unlocked, [1, 2])
    assert.equal(countClaimableCodexTiers(codex), 2)

    const c1 = claimCodexTier(codex, 1)
    assert.equal(c1.ok, true)
    if (c1.ok) assert.equal(c1.def.rewardGold, 150)
    assert.deepEqual(claimCodexTier(codex, 1), { ok: false, reason: 'claimed' })
    assert.equal(countClaimableCodexTiers(codex), 1)

    const c2 = claimCodexTier(codex, 2)
    assert.equal(c2.ok, true)
    if (c2.ok) assert.equal(c2.def.grantsGem, true)

    // Cap at 1000 pts (Tier 10)
    addCodexPoints(codex, 5000)
    assert.equal(codex.points, 1000)
    assert.equal(getCodexRank(codex.points), 10)

    // Save schema round-trip
    const roster = createRosterState('demonHunter')
    roster.characters.demonHunter.codex = { points: 420, claimedTiers: [1, 2, 4] }
    const parsed = parseSave(createSaveEnvelope(roster))
    assert.equal(parsed.ok, true)
    if (parsed.ok) {
      assert.deepEqual(parsed.roster.characters.demonHunter.codex, {
        points: 420,
        claimedTiers: [1, 2, 4],
      })
    }
  })
})
