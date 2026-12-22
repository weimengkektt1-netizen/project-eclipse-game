import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { allocateItemId, createCharacterProfile, createRosterState } from '../src/game/profile/profile'
import { createSeededRandom } from '../src/game/loot/random'
import { rollItem } from '../src/game/loot/lootTable'
import { addItem } from '../src/game/loot/inventory'
import { autoEquipBestGear } from '../src/game/progression/forge'
import {
  RELIQUARY_GOLD_COST_10,
  ensureReliquaryState,
  grantReliquaryKeys,
  openReliquaryPulls,
  selectHeroTransmog,
} from '../src/game/progression/reliquary'
import { createSaveEnvelope, parseSave } from '../src/game/persistence/saveSchema'
import { applyHeroTransmogVisual, createPlayer } from '../src/game/createPlayer'
import {
  SANCTUM_CAMP_SPOTS,
  SanctumCampPresentation,
  getNearbyCampTarget,
} from '../src/game/visuals/sanctumCamp'
import { createRoomHazard, updateRoomHazard } from '../src/game/dungeon/roomHazard'
import { createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { createDungeonState } from '../src/game/dungeon/dungeonState'
import { createEnemyEntity } from '../src/game/simulation/enemies'

test('Eclipse Reliquary 10x summon enforces 10-pull Legendary pity, persists transmogs & bestRiftFloor across saves', () => {
  const roster = createRosterState('barbarian', 'cinderVault')
  const profile = roster.characters.barbarian
  profile.gold = RELIQUARY_GOLD_COST_10 + 500
  profile.dungeon.bestRiftFloor = 7

  const rel = ensureReliquaryState(profile)
  assert.equal(rel.keys, 1, 'New hero starts with 1 complimentary Eclipse Key')
  grantReliquaryKeys(profile, 2)
  assert.equal(rel.keys, 3)

  // Insufficient keys rejects cleanly without mutating balance
  const failKeys = openReliquaryPulls(profile, 10, 'keys', createSeededRandom(1701), () => allocateItemId(profile))
  assert.equal(failKeys.ok, false)
  assert.equal(rel.keys, 3)

  // 10x gold summon guarantees at least one Legendary tier reward (item, gem, or transmog)
  const rng = createSeededRandom(1702)
  const res10 = openReliquaryPulls(profile, 10, 'gold', rng, () => allocateItemId(profile))
  assert.equal(res10.ok, true)
  if (!res10.ok) return
  assert.equal(res10.rewards.length, 10)
  assert.ok(res10.rewards.some((r) => r.rarity === 'legendary'), '10x pull must guarantee a Legendary reward via pity')
  assert.equal(rel.totalOpened, 10)

  // Unlock & select a transmog, then verify full save/reload round-trip
  if (!rel.unlockedTransmogs.includes('voidSovereign')) {
    rel.unlockedTransmogs.push('voidSovereign')
  }
  assert.equal(selectHeroTransmog(profile, 'voidSovereign'), true)
  const expectedActive = rel.activeTransmog
  assert.equal(expectedActive, 'voidSovereign')

  const raw = createSaveEnvelope(roster)
  const parsed = parseSave(raw)
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  const reloaded = parsed.roster.characters.barbarian
  assert.equal(reloaded.dungeon.bestRiftFloor, 7)
  assert.equal(reloaded.reliquary?.activeTransmog, 'voidSovereign')
  assert.equal(reloaded.reliquary?.totalOpened, 10)
})

test('autoEquipBestGear equips strongest weapon, armor, and amulet in one click', () => {
  const profile = createCharacterProfile('wizard')
  const rng = createSeededRandom(1709)
  const weakWeapon = rollItem('common', 1, rng, () => allocateItemId(profile), 'notchedCleaver')
  const legWeapon = rollItem('legendary', 6, rng, () => allocateItemId(profile), 'emberAxe')
  const rareArmor = rollItem('rare', 5, rng, () => allocateItemId(profile), 'gloamPlate')
  const legAmulet = rollItem('legendary', 5, rng, () => allocateItemId(profile), 'sanctumSigil')

  profile.inventory.equipment.weapon = weakWeapon
  addItem(profile.inventory, legWeapon)
  addItem(profile.inventory, rareArmor)
  addItem(profile.inventory, legAmulet)

  const res = autoEquipBestGear(profile)
  assert.equal(res.equippedCount, 3)
  assert.equal(profile.inventory.equipment.weapon?.id, legWeapon.id)
  assert.equal(profile.inventory.equipment.armor?.id, rareArmor.id)
  assert.equal(profile.inventory.equipment.amulet?.id, legAmulet.id)
})

test('Sanctuary Camp 3D hub, Hero Transmog Halo, and Tier II Room Hazard work cleanly', () => {
  const scene = new Scene()
  const camp = new SanctumCampPresentation(scene)
  camp.update(1.2, true, true)
  assert.equal(camp.root.visible, true)
  camp.update(2.4, false, false)
  assert.equal(camp.root.visible, false)
  camp.dispose()

  assert.equal(getNearbyCampTarget(SANCTUM_CAMP_SPOTS.reliquary.x, SANCTUM_CAMP_SPOTS.reliquary.z, true), 'reliquary')
  assert.equal(getNearbyCampTarget(SANCTUM_CAMP_SPOTS.waystone.x, SANCTUM_CAMP_SPOTS.waystone.z, true), 'waystone')
  assert.equal(getNearbyCampTarget(0, 0, true), null)
  assert.equal(getNearbyCampTarget(SANCTUM_CAMP_SPOTS.reliquary.x, SANCTUM_CAMP_SPOTS.reliquary.z, false), null)

  const hero = createPlayer('demonHunter')
  applyHeroTransmogVisual(hero, 'solarPaladin')
  assert.ok(hero.rig.transmogHalo?.visible, 'Non-default transmog must attach and display 3D divine halo')
  applyHeroTransmogVisual(hero, 'default')
  assert.equal(hero.rig.transmogHalo?.visible, false)

  // Tier II Room Hazard transitions rest -> warning -> live and hurts stationary player
  const game = createGameState('barbarian')
  const player = getPlayerEntity(game)
  const dungeon = createDungeonState('cinderVault')
  dungeon.phase = 'combat'
  const mob = createEnemyEntity(77, 'ashenReaver', { x: 4, z: 4 })
  game.entities.set(77, mob)
  dungeon.normalEnemyIds.push(77)

  const hazard = createRoomHazard()
  const hpBefore = player.components.health.current
  for (let i = 0; i < 65; i += 1) {
    updateRoomHazard(hazard, dungeon, game, 0.05, 1, () => {})
  }
  assert.equal(hazard.kind, 'vent')
  assert.ok(player.components.health.current < hpBefore, 'Magma vent eruption must damage player standing inside')
})
