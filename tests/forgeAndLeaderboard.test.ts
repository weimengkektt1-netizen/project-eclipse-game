import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  MAX_ITEM_UPGRADE_LEVEL,
  getItemDisplayName,
  getItemStatTotals,
  getSalvageGoldValue,
  getUpgradeCost,
  type ItemInstance,
} from '../src/game/loot/items'
import { addItem, equipItem } from '../src/game/loot/inventory'
import { createCharacterProfile, createRosterState } from '../src/game/profile/profile'
import {
  computeHeroPowerScore,
  salvageBagItem,
  upgradeCharacterItem,
} from '../src/game/progression/forge'
import {
  FLASK_COOLDOWN_SECONDS,
  FLASK_HEAL_FRACTION,
  refillFlaskCharge,
  updateFlask,
} from '../src/game/combat/flaskSystem'
import { createPlayerEntity } from '../src/game/simulation/classes'
import {
  createSaveEnvelope,
  parseSave,
} from '../src/game/persistence/saveSchema'
import {
  SupabaseCloudClient,
  createCloudCharacterRepository,
} from '../src/game/cloud/supabaseClient'

function makeSampleWeapon(id = 'itm-1', rarity: ItemInstance['rarity'] = 'rare'): ItemInstance {
  const allAffixes: ItemInstance['affixes'] = [
    { stat: 'maxHealth', value: 16, affixId: 'hale' },
    { stat: 'damagePercent', value: 7, affixId: 'savage' },
  ]
  const affixCount = rarity === 'common' ? 0 : rarity === 'magic' ? 1 : 2
  return {
    id,
    baseId: 'emberAxe',
    slot: 'weapon',
    rarity,
    itemLevel: 3,
    name: 'Ember Cleaver',
    implicit: { stat: 'attackPower', value: 10 },
    affixes: allAffixes.slice(0, affixCount),
  }
}

function createMemoryWebStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('Blacksmith Forge, Salvage & Power Score', () => {
  it('upgrades items +1..+5, scales stats by +15%/lvl, and enforces gold & cap limits', () => {
    const profile = createCharacterProfile('barbarian')
    const weapon = makeSampleWeapon()
    addItem(profile.inventory, weapon)
    equipItem(profile.inventory, weapon.id)

    // Insufficient gold rejected
    assert.equal(profile.gold, 0)
    const noGold = upgradeCharacterItem(profile, weapon.id)
    assert.deepEqual(noGold, { ok: false, reason: 'insufficientGold', cost: 50 })

    // Missing item rejected
    assert.deepEqual(upgradeCharacterItem(profile, 'itm-missing'), { ok: false, reason: 'missing' })

    const baseStats = getItemStatTotals(weapon)
    const basePower = computeHeroPowerScore(profile)

    // Grant exact gold for +1..+5 (50 + 100 + 150 + 200 + 250 = 750)
    profile.gold = 750
    for (let lvl = 1; lvl <= MAX_ITEM_UPGRADE_LEVEL; lvl += 1) {
      const expectedCost = 50 * lvl
      assert.equal(getUpgradeCost(weapon), expectedCost)
      const res = upgradeCharacterItem(profile, weapon.id)
      assert.deepEqual(res, { ok: true, newLevel: lvl, goldSpent: expectedCost })
      assert.equal(getItemDisplayName(weapon), `Ember Cleaver +${lvl}`)
    }

    assert.equal(profile.gold, 0)
    assert.equal(getUpgradeCost(weapon), null)
    assert.deepEqual(upgradeCharacterItem(profile, weapon.id), { ok: false, reason: 'maxLevel' })

    // At +5 (+75% stats), Attack Power 10 -> 18, Vitality 20 -> 35, Damage 10 -> 18
    const forgedStats = getItemStatTotals(weapon)
    assert.equal(forgedStats.attackPower, Math.round(baseStats.attackPower * 1.75))
    assert.equal(forgedStats.maxHealth, Math.round(baseStats.maxHealth * 1.75))
    assert.equal(forgedStats.damagePercent, Math.round(baseStats.damagePercent * 1.75))
    assert.ok(computeHeroPowerScore(profile) > basePower)
  })

  it('salvages unequipped bag items for gold and rejects equipped items', () => {
    const profile = createCharacterProfile('wizard')
    const equippedItem = makeSampleWeapon('itm-eq', 'magic')
    const bagItem = makeSampleWeapon('itm-bag', 'rare')
    bagItem.upgradeLevel = 2

    addItem(profile.inventory, equippedItem)
    equipItem(profile.inventory, equippedItem.id)
    addItem(profile.inventory, bagItem)

    assert.deepEqual(salvageBagItem(profile, equippedItem.id), { ok: false, reason: 'equipped' })
    assert.deepEqual(salvageBagItem(profile, 'itm-nope'), { ok: false, reason: 'missing' })

    const expectedGold = getSalvageGoldValue(bagItem)
    // rare (75 + 3*18 = 129) + upgrade 2*25 (50) = 179
    assert.equal(expectedGold, 179)

    const salvaged = salvageBagItem(profile, bagItem.id)
    assert.deepEqual(salvaged, { ok: true, goldEarned: 179, itemName: 'Ember Cleaver' })
    assert.equal(profile.gold, 179)
    assert.equal(profile.inventory.items.length, 0)
  })
})

describe('Vitality Flask System', () => {
  it('heals 45% max health, enforces cooldown & full-HP guard, and refills on elite kill', () => {
    const player = createPlayerEntity('player', 'demonHunter')
    const maxHp = player.components.health.maximum

    // Full HP guard does not waste charges
    assert.equal(updateFlask(player, true, 0.016), 0)
    assert.equal(player.combat.flask.charges, 3)

    // Take damage and drink
    player.components.health.current = Math.floor(maxHp * 0.3)
    const healed = updateFlask(player, true, 0.016)
    assert.equal(healed, Math.round(maxHp * FLASK_HEAL_FRACTION))
    assert.equal(player.combat.flask.charges, 2)
    assert.equal(player.combat.flask.cooldownRemaining, FLASK_COOLDOWN_SECONDS)

    // Cannot drink again while on cooldown
    player.components.health.current = 10
    assert.equal(updateFlask(player, true, 1.0), 0)
    assert.equal(player.combat.flask.charges, 2)

    // Cooldown elapses -> can drink again
    assert.ok(updateFlask(player, true, 2.0) > 0)
    assert.equal(player.combat.flask.charges, 1)

    // Elite kill refills 1 charge up to maxCharges
    assert.equal(refillFlaskCharge(player, 1), true)
    assert.equal(player.combat.flask.charges, 2)
    assert.equal(refillFlaskCharge(player, 5), true)
    assert.equal(player.combat.flask.charges, 3)
    assert.equal(refillFlaskCharge(player, 1), false)
  })
})

describe('Save Schema & Cloud Leaderboard', () => {
  it('round-trips gold, fastestClearSeconds, and item upgradeLevel cleanly', () => {
    const roster = createRosterState('barbarian')
    const barb = roster.characters.barbarian
    barb.gold = 345
    barb.dungeon.clears = 2
    barb.dungeon.fastestClearSeconds = 42.6
    const item = makeSampleWeapon('itm-9', 'magic')
    item.upgradeLevel = 4
    addItem(barb.inventory, item)

    const envelope = createSaveEnvelope(roster)
    const restored = parseSave(envelope)
    assert.equal(restored.ok, true)
    if (restored.ok) {
      const restoredBarb = restored.roster.characters.barbarian
      assert.equal(restoredBarb.gold, 345)
      assert.equal(restoredBarb.dungeon.fastestClearSeconds, 42.6)
      assert.equal(restoredBarb.inventory.items[0]?.upgradeLevel, 4)
    }
  })

  it('upserts Hall of Fame leaderboard on cloud save and lists sorted entries', async () => {
    const leaderboardRows: Array<Record<string, unknown>> = []
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' ? init.body : undefined

      if (url.includes('/auth/v1/token?grant_type=password')) {
        return jsonResponse({
          access_token: 'tok-lb',
          refresh_token: 'ref-lb',
          expires_in: 3600,
          user: { id: 'u-lb', email: 'lb@test.com' },
        })
      }
      if (url.includes('/rest/v1/characters') && method === 'POST') {
        const parsed = JSON.parse(body ?? '{}') as Record<string, unknown>
        return jsonResponse([{ id: 'char-lb-1', ...parsed, created_at: '2026-12-21T00:00:00Z', updated_at: '2026-12-21T00:00:00Z' }], 201)
      }
      if (url.includes('/rest/v1/characters') && method === 'PATCH') {
        return new Response(null, { status: 204 })
      }
      if (url.includes('/rest/v1/leaderboard') && method === 'POST') {
        const parsed = JSON.parse(body ?? '{}') as Record<string, unknown>
        const idx = leaderboardRows.findIndex((r) => r.character_id === parsed.character_id)
        const nextRow = { ...parsed, updated_at: '2026-12-21T01:00:00Z' }
        if (idx >= 0) leaderboardRows[idx] = nextRow
        else leaderboardRows.push(nextRow)
        return new Response(null, { status: 201 })
      }
      if (url.includes('/rest/v1/leaderboard') && method === 'GET') {
        return jsonResponse(leaderboardRows)
      }
      return jsonResponse({ message: 'Not found' }, 404)
    }

    const client = new SupabaseCloudClient({
      url: 'https://plkjtvkrutnivlhtvbre.supabase.co',
      anonKey: 'test-key',
      fetchImpl: mockFetch,
      storage: createMemoryWebStorage(),
    })

    await client.signIn('lb@test.com', 'secret123')
    const created = await client.createCharacter('暗蚀猎魔人', 'demonHunter')
    const { repository, initialLoad } = createCloudCharacterRepository(client, created)

    initialLoad.roster.characters.demonHunter.gold = 200
    initialLoad.roster.characters.demonHunter.dungeon.clears = 1
    initialLoad.roster.characters.demonHunter.dungeon.fastestClearSeconds = 38.2
    initialLoad.roster.selectedDungeon = 'cinderVault'
    await repository.save(initialLoad.roster)

    const entries = await client.listLeaderboard(10)
    assert.equal(entries.length, 1)
    assert.equal(entries[0].heroName, '暗蚀猎魔人')
    assert.equal(entries[0].classId, 'demonHunter')
    assert.equal(entries[0].bestTier, 2)
    assert.equal(entries[0].clears, 1)
    assert.equal(entries[0].fastestClearSeconds, 38.2)
    assert.ok(entries[0].powerScore > 0)
  })
})
