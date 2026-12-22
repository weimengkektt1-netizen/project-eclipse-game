import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Scene } from 'three'
import { createRosterState, allocateItemId } from '../src/game/profile/profile'
import { addItem } from '../src/game/loot/inventory'
import { rollItem } from '../src/game/loot/lootTable'
import { createSeededRandom } from '../src/game/loot/random'
import {
  salvageBagItem,
  salvageLowRarityBagItems,
  toggleItemLock,
  computeHeroPowerScore,
} from '../src/game/progression/forge'
import {
  computeDerivedStats,
  computeEffectiveHealth,
  computeEstimatedDps,
} from '../src/game/progression/stats'
import { createSaveEnvelope, parseSave } from '../src/game/persistence/saveSchema'
import { AudioEngine } from '../src/game/audio/audioEngine'
import { createRouteStage } from '../src/game/visuals/routeStage'
import { worldForDungeon } from '../src/game/dungeon/terrain'

test('item lock protects against individual and batch salvage and persists through save/load', () => {
  const roster = createRosterState('barbarian', 'gloamSanctum')
  const profile = roster.characters.barbarian
  const rng = createSeededRandom(9001)
  const lockedCommon = rollItem('common', 2, rng, () => allocateItemId(profile))
  const freeMagic = rollItem('magic', 2, rng, () => allocateItemId(profile))
  addItem(profile.inventory, lockedCommon)
  addItem(profile.inventory, freeMagic)

  assert.equal(toggleItemLock(profile, lockedCommon.id), true)
  assert.equal(lockedCommon.locked, true)

  const singleBlocked = salvageBagItem(profile, lockedCommon.id)
  assert.equal(singleBlocked.ok, false)
  if (!singleBlocked.ok) assert.equal(singleBlocked.reason, 'locked')

  const batch = salvageLowRarityBagItems(profile)
  assert.equal(batch.count, 1)
  assert.equal(profile.inventory.items.length, 1)
  assert.equal(profile.inventory.items[0].id, lockedCommon.id)

  const env = createSaveEnvelope(roster)
  const parsed = parseSave(env)
  assert.ok(parsed.ok)
  assert.equal(parsed.roster.characters.barbarian.inventory.items[0].locked, true)

  assert.equal(toggleItemLock(profile, lockedCommon.id), false)
  assert.equal(salvageBagItem(profile, lockedCommon.id).ok, true)
})

test('Estimated DPS, Effective HP, and Power Score scale cleanly with Skill Runes and gear', () => {
  const roster = createRosterState('wizard', 'gloamSanctum')
  const profile = roster.characters.wizard
  const baseStats = computeDerivedStats(profile.progression.level, profile.inventory.equipment, 'wizard')
  const baseDps = computeEstimatedDps('wizard', baseStats)
  const baseEhp = computeEffectiveHealth(baseStats)
  const basePower = computeHeroPowerScore(profile)

  profile.skillRune = 'starfallOverload'
  const runeStats = computeDerivedStats(
    profile.progression.level,
    profile.inventory.equipment,
    'wizard',
    profile.talents,
    profile.gems,
    undefined,
    profile.skillRune,
  )
  assert.ok(computeEstimatedDps('wizard', runeStats) > baseDps)
  assert.ok(computeHeroPowerScore(profile) > basePower)

  profile.skillRune = 'permafrostDomain'
  const frostStats = computeDerivedStats(
    profile.progression.level,
    profile.inventory.equipment,
    'wizard',
    profile.talents,
    profile.gems,
    undefined,
    profile.skillRune,
  )
  assert.ok(computeEffectiveHealth(frostStats) > baseEhp)
})

test('Tier II/III route stages create animated volumetric beams and new Boss audio cues run safely headless', () => {
  const scene = new Scene()
  const root = new Group()
  const stage2 = createRouteStage(scene, root, 'cinderVault', worldForDungeon('cinderVault'))
  const beams = root.children.filter((child) => child.name === 'volumetric-stage-beam')
  assert.equal(beams.length, 4)
  stage2.setAtmosphere('cinderVault', true)
  stage2.update(1.5)

  const audio = new AudioEngine()
  audio.play('boss-telegraph-molten')
  audio.play('boss-telegraph-astral')
  audio.play('boss-enrage-sting')
  audio.dispose()

  const css = readFileSync(new URL('../src/game.css', import.meta.url), 'utf8')
  assert.match(css, /\.boss-enrage-vignette/)
  assert.match(css, /\.elite-affix-pill/)
  assert.match(css, /\.game-shell\[data-ui-mode="touch"\] \.kill-streak-hud[\s\S]*left:\s*auto\s*!important/)
})
