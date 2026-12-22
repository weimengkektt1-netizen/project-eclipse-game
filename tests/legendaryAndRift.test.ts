import test from 'node:test'
import assert from 'node:assert/strict'
import { rollItem } from '../src/game/loot/lootTable'
import { createSeededRandom } from '../src/game/loot/random'
import {
  LEGENDARY_POWERS,
  getActiveLegendaryPowers,
  getLegendaryPowerForItem,
} from '../src/game/loot/legendaryPowers'
import { createGameState } from '../src/game/simulation/gameState'
import { createDungeonWorld } from '../src/game/dungeon/dungeonWorld'
import { ARENA_WORLD } from '../src/game/world'
import {
  createEndlessRiftState,
  getRiftRewardMultipliers,
  startEndlessRift,
  updateEndlessRift,
} from '../src/game/dungeon/endlessRift'

test('Legendary Unique Powers attach deterministically to Legendary gear and ignore lower rarities', () => {
  const rng = createSeededRandom(1401)
  let seq = 1
  const nextId = () => `leg-${seq++}`

  const rare = rollItem('rare', 5, rng, nextId)
  assert.equal(getLegendaryPowerForItem(rare), null)

  const legWeapon = rollItem('legendary', 5, rng, nextId, 'notchedCleaver')
  const legArmor = rollItem('legendary', 5, rng, nextId, 'ashenHauberk')
  const legAmulet = rollItem('legendary', 5, rng, nextId, 'cinderCharm')

  const wp = getLegendaryPowerForItem(legWeapon)
  const ap = getLegendaryPowerForItem(legArmor)
  const mp = getLegendaryPowerForItem(legAmulet)
  assert.ok(wp && wp.slot === 'weapon' && LEGENDARY_POWERS[wp.id])
  assert.ok(ap && ap.slot === 'armor' && LEGENDARY_POWERS[ap.id])
  assert.ok(mp && mp.slot === 'amulet' && LEGENDARY_POWERS[mp.id])

  // Deterministic across repeated queries
  assert.equal(getLegendaryPowerForItem(legWeapon)?.id, wp.id)

  const active = getActiveLegendaryPowers({ weapon: legWeapon, armor: legArmor, amulet: legAmulet })
  assert.equal(active.size, 3)
  assert.ok(active.has(wp.id))
  assert.ok(active.has(ap.id))
  assert.ok(active.has(mp.id))
})

test('Endless Eclipse Rift escalates floors, spawns Guardian Boss every 3rd floor, and scales rewards', () => {
  const game = createGameState('barbarian')
  const world = createDungeonWorld(ARENA_WORLD)
  const rift = createEndlessRiftState()

  startEndlessRift(game, rift, world, false)
  assert.equal(rift.active, true)
  assert.equal(rift.floor, 1)
  assert.equal(rift.waveEntityIds.length, 3)

  // Clear Floor 1 -> intermission -> Floor 2 spawns
  for (const id of rift.waveEntityIds) {
    const e = game.entities.get(id)!
    e.components.health.current = 0
    e.components.health.isDead = true
  }
  const clear1 = updateEndlessRift(game, rift, 0.05, false)
  assert.equal(clear1.floorCleared, 1)
  assert.ok(rift.intermissionRemaining > 1.5)

  const spawn2 = updateEndlessRift(game, rift, 2.0, false)
  assert.equal(spawn2.nextFloorSpawned, 2)
  assert.equal(rift.floor, 2)
  assert.equal(rift.waveEntityIds.length, 4)

  // Clear Floor 2 -> Floor 3 spawns a Rift Guardian Boss!
  for (const id of rift.waveEntityIds) {
    const e = game.entities.get(id)!
    e.components.health.current = 0
    e.components.health.isDead = true
  }
  updateEndlessRift(game, rift, 0.05, false)
  const spawn3 = updateEndlessRift(game, rift, 2.0, false)
  assert.equal(spawn3.nextFloorSpawned, 3)
  assert.equal(rift.waveEntityIds.length, 1)
  const guardian = game.entities.get(rift.waveEntityIds[0])
  assert.ok(guardian && guardian.kind === 'boss', 'Every 3rd Endless Rift floor must spawn a Guardian Boss')

  const m1 = getRiftRewardMultipliers(1)
  const m5 = getRiftRewardMultipliers(5)
  assert.ok(m5.xpMultiplier > m1.xpMultiplier)
  assert.ok(m5.goldMultiplier > m1.goldMultiplier)
  assert.ok(m5.bonusItemLevel > m1.bonusItemLevel)
})
