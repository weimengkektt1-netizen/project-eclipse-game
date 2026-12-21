import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  KILL_STREAK_WINDOW_SECONDS,
  createKillStreakState,
  getKillStreakTierLabel,
  registerKillStreak,
  updateKillStreak,
} from '../src/game/combat/killStreakSystem'
import {
  ULTIMATE_DAMAGE_MULTIPLIER,
  ULTIMATE_DURATION_SECONDS,
  ULTIMATE_MAX_CHARGE,
  ULTIMATE_SPEED_MULTIPLIER,
  addUltimateCharge,
  updateUltimate,
} from '../src/game/combat/ultimateSystem'
import type { CombatEvent } from '../src/game/combat/types'
import {
  REFORGE_GOLD_COST,
  reforgeCharacterItem,
  salvageLowRarityBagItems,
} from '../src/game/progression/forge'
import { addItem, equipItem } from '../src/game/loot/inventory'
import { rollItem } from '../src/game/loot/lootTable'
import { createSeededRandom } from '../src/game/loot/random'
import { createCharacterProfile } from '../src/game/profile/profile'
import { createGameState, getPlayerEntity } from '../src/game/simulation/gameState'

describe('Diablo Immortal Massacre Kill Streak', () => {
  it('tracks multi-kill chains, tier labels, and awards bonus XP & Gold on expiry', () => {
    const streak = createKillStreakState()
    assert.equal(getKillStreakTierLabel(2), '')
    assert.equal(getKillStreakTierLabel(3), 'KILL STREAK')
    assert.equal(getKillStreakTierLabel(5), 'MASSACRE')
    assert.equal(getKillStreakTierLabel(8), 'UNSTOPPABLE')
    assert.equal(getKillStreakTierLabel(12), 'GODLIKE')

    // 2 kills do not pay out a streak bonus
    registerKillStreak(streak)
    registerKillStreak(streak)
    assert.equal(updateKillStreak(streak, KILL_STREAK_WINDOW_SECONDS + 0.1), null)

    // 5 rapid kills pay out MASSACRE bonus
    for (let i = 0; i < 5; i += 1) registerKillStreak(streak)
    assert.equal(streak.bestStreak, 5)
    assert.equal(updateKillStreak(streak, 2.0), null)
    const payout = updateKillStreak(streak, 3.0)
    assert.ok(payout)
    assert.equal(payout.count, 5)
    assert.equal(payout.tierLabel, 'MASSACRE')
    assert.equal(payout.bonusXp, 70)
    assert.equal(payout.bonusGold, 40)
    assert.equal(streak.count, 0)
  })
})

describe('Diablo Immortal Class Ultimate Skills', () => {
  it('charges to 100%, activates 10s Awakened form with shield/heal/shockwave, and prevents double-cast', () => {
    const game = createGameState('barbarian')
    const player = getPlayerEntity(game)
    player.components.health.current = 50
    const events: CombatEvent[] = []

    // Below 100% cannot activate
    addUltimateCharge(player, 60)
    assert.equal(updateUltimate(game, player, true, 0.016, (e) => events.push(e)), false)

    // Fill to 100% and activate Wrath of the Berserker
    addUltimateCharge(player, 50)
    assert.equal(player.combat.ultimate.charge, ULTIMATE_MAX_CHARGE)
    assert.equal(updateUltimate(game, player, true, 0.016, (e) => events.push(e)), true)

    assert.equal(player.combat.ultimate.charge, 0)
    assert.equal(player.combat.ultimate.activeRemaining, ULTIMATE_DURATION_SECONDS)
    assert.equal(player.combat.buffs.damageBonusMultiplier, ULTIMATE_DAMAGE_MULTIPLIER)
    assert.equal(player.combat.buffs.speedBonusMultiplier, ULTIMATE_SPEED_MULTIPLIER)
    assert.ok(player.combat.buffs.shieldAmount >= 35)
    assert.equal(player.components.health.current, 70)
    assert.equal(game.areaEffects.length, 1)
    assert.ok(events.some((e) => e.type === 'ultimateActivated'))

    // Cannot gain charge while Ultimate is active
    addUltimateCharge(player, 40)
    assert.equal(player.combat.ultimate.charge, 0)
  })
})

describe('Blacksmith Batch Salvage & Affix Reforge', () => {
  it('batch-salvages Common & Magic bag items while preserving Rare, Legendary, and equipped gear', () => {
    const profile = createCharacterProfile('demonHunter')
    const rng = createSeededRandom(77)
    let seq = 1
    const eqMagic = rollItem('magic', 2, rng, () => `itm-${seq++}`, 'notchedCleaver')
    const bagCommon = rollItem('common', 1, rng, () => `itm-${seq++}`, 'ashenHauberk')
    const bagMagic = rollItem('magic', 2, rng, () => `itm-${seq++}`, 'cinderCharm')
    const bagRare = rollItem('rare', 3, rng, () => `itm-${seq++}`, 'emberAxe')
    const bagLeg = rollItem('legendary', 4, rng, () => `itm-${seq++}`, 'sanctumSigil')

    addItem(profile.inventory, eqMagic)
    equipItem(profile.inventory, eqMagic.id)
    addItem(profile.inventory, bagCommon)
    addItem(profile.inventory, bagMagic)
    addItem(profile.inventory, bagRare)
    addItem(profile.inventory, bagLeg)

    const batch = salvageLowRarityBagItems(profile)
    assert.equal(batch.count, 2)
    assert.ok(batch.goldEarned > 50)
    assert.equal(profile.gold, batch.goldEarned)
    assert.equal(profile.inventory.equipment.weapon?.id, eqMagic.id)
    assert.equal(profile.inventory.items.length, 2)
    assert.ok(profile.inventory.items.every((i) => i.rarity === 'rare' || i.rarity === 'legendary'))

    // Reforge rejects magic item & insufficient gold, succeeds on legendary with 80G
    assert.deepEqual(reforgeCharacterItem(profile, eqMagic.id, rng), { ok: false, reason: 'invalidRarity' })
    profile.gold = 40
    assert.deepEqual(reforgeCharacterItem(profile, bagLeg.id, rng), {
      ok: false,
      reason: 'insufficientGold',
      cost: REFORGE_GOLD_COST,
    })

    profile.gold = REFORGE_GOLD_COST
    bagLeg.upgradeLevel = 2
    const reforge = reforgeCharacterItem(profile, bagLeg.id, createSeededRandom(999))
    assert.equal(reforge.ok, true)
    assert.equal(profile.gold, 0)
    assert.equal(bagLeg.upgradeLevel, 2)
    assert.equal(bagLeg.affixes.length, 3)
  })
})
