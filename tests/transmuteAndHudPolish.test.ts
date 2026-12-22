import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRosterState, allocateItemId } from '../src/game/profile/profile'
import { addItem } from '../src/game/loot/inventory'
import { rollItem } from '../src/game/loot/lootTable'
import { createSeededRandom } from '../src/game/loot/random'
import {
  TRANSMUTE_RARE_COUNT,
  scoreItemPower,
  toggleItemLock,
  transmuteRaresToLegendary,
} from '../src/game/progression/forge'

test('Mythic Forge transmutes 3 lowest-power unlocked Rares into 1 guaranteed high-ilvl Legendary while sparing locked Rares', () => {
  const roster = createRosterState('barbarian', 'eclipseSpire')
  const profile = roster.characters.barbarian
  profile.progression.level = 5
  const rng = createSeededRandom(3434)

  // Add 4 Rares: lock the strongest one so only 3 unlocked Rares are eligible
  const rares = [1, 2, 3, 4].map((lv) => rollItem('rare', lv + 2, rng, () => allocateItemId(profile)))
  for (const r of rares) addItem(profile.inventory, r)
  const bestRare = [...rares].sort((a, b) => scoreItemPower(b) - scoreItemPower(a))[0]
  toggleItemLock(profile, bestRare.id)

  const res = transmuteRaresToLegendary(profile, rng)
  assert.equal(res.ok, true)
  if (!res.ok) return
  assert.equal(res.consumedNames.length, TRANSMUTE_RARE_COUNT)
  assert.equal(res.item.rarity, 'legendary')
  assert.ok(res.item.itemLevel >= 6)
  // Bag now holds the 1 locked Rare + 1 newly forged Legendary
  assert.equal(profile.inventory.items.length, 2)
  assert.ok(profile.inventory.items.some((it) => it.id === bestRare.id))
  assert.ok(profile.inventory.items.some((it) => it.id === res.item.id))

  // Second attempt rejected cleanly due to insufficient unlocked Rares
  const blocked = transmuteRaresToLegendary(profile, rng)
  assert.equal(blocked.ok, false)
  if (!blocked.ok) {
    assert.equal(blocked.reason, 'insufficientRares')
    assert.equal(blocked.available, 0)
  }
})

test('Urgent Flask pulse, Pause Combat Guide, and Low-HP Vignette styles are present', () => {
  const css = readFileSync(new URL('../src/game.css', import.meta.url), 'utf8')
  assert.match(css, /\.low-hp-vignette/)
  assert.match(css, /\.touch-flask\[data-urgent="true"\]/)
  assert.match(css, /\.inventory-transmute-btn/)
  assert.match(css, /\.pause-guide-details/)
  assert.match(css, /\.combat-screen-flash/)
  assert.match(css, /\.run-result-pb-badge/)
})
