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
