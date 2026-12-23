import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

import { createRosterState } from '../src/game/profile/profile.ts'
import { addItem, equipItem } from '../src/game/loot/inventory.ts'
import { rollItem } from '../src/game/loot/lootTable.ts'
import { getLegendaryPowerForItem } from '../src/game/loot/legendaryPowers.ts'
import {
  extractEssenceFromBagItem,
  inheritEssenceOnSlot,
  resolveEffectiveLegendaryPowers,
} from '../src/game/progression/essenceTransfer.ts'
import { createSaveEnvelope, parseSave } from '../src/game/persistence/saveSchema.ts'
import {
  getHelliquaryBonuses,
  grantBossHelliquaryDrop,
  toggleSocketDemonicRemain,
  upgradeHelliquary,
} from '../src/game/progression/helliquary.ts'
import { getParagonTree } from '../src/game/progression/paragonTrees.ts'
import { computeDerivedStats } from '../src/game/progression/stats.ts'
import { computeHeroPowerScore } from '../src/game/progression/forge.ts'
import {
  createCombatOrbState,
  spawnCombatOrb,
  updateCombatOrbs,
} from '../src/game/combat/healthGlobes.ts'
import {
  createWorldEventsState,
  damageTreasureGoblin,
  registerCursedChestKill,
  spawnTreasureGoblin,
  triggerCursedChest,
  updateWorldEvents,
} from '../src/game/dungeon/worldEvents.ts'
import {
  addRiftProgress,
  createEndlessRiftState,
  startEndlessRift,
} from '../src/game/dungeon/endlessRift.ts'
import { createGameState } from '../src/game/simulation/gameState.ts'
import { createDungeonWorld } from '../src/game/dungeon/dungeonWorld.ts'
import { ARENA_WORLD } from '../src/game/world.ts'
import { createSeededRandom } from '../src/game/loot/random.ts'

test('V2 Blender 5.3 Dark-Gothic PBR creature, treasureGoblin, boss & prop GLBs exist with packed PBR textures', () => {
  const paths = [
    'public/models/enemies/ashenReaver.glb',
    'public/models/enemies/ashenReaverElite.glb',
    'public/models/enemies/ashenArcher.glb',
    'public/models/enemies/ashenStalker.glb',
    'public/models/enemies/ashenSentinel.glb',
    'public/models/enemies/treasureGoblin.glb',
    'public/models/bosses/ashenWarden.glb',
    'public/models/bosses/moltenColossus.glb',
    'public/models/bosses/astralHierophant.glb',
    'public/models/props/env_pillar.glb',
    'public/models/props/env_brazier.glb',
    'public/models/props/env_guardian_statue.glb',
    'public/models/props/portal_gate.glb',
    'public/models/props/env_iron_gate_arch.glb',
    'public/models/props/env_ruined_boulder.glb',
    'public/models/props/env_cathedral_altar.glb',
  ]
  for (const rel of paths) {
    const abs = resolve(rel)
    assert.equal(existsSync(abs), true, `Missing V2 Blender GLB: ${rel}`)
    const buf = readFileSync(abs)
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `${rel} must be valid binary glTF`)
    // Packed PBR albedo+roughness+normal JPEG textures make every V2 GLB >= 45 KB
    assert.ok(statSync(abs).size > 45_000, `${rel} should include packed PBR textures (>45KB), got ${statSync(abs).size}B`)
  }
})

test('Diablo Immortal Essence Transfer extracts, inherits, activates powers, and persists across save/reload', () => {
  const rng = createSeededRandom(4242)
  const roster = createRosterState('barbarian', 'gloamSanctum')
  const profile = roster.characters.barbarian
  let seq = 1
  const nextId = () => `itm-${seq++}`

  // Roll a Legendary weapon and a Rare weapon
  let legWeapon = rollItem('legendary', 5, rng, nextId)
  while (legWeapon.slot !== 'weapon') legWeapon = rollItem('legendary', 5, rng, nextId)
  let rareWeapon = rollItem('rare', 5, rng, nextId)
  while (rareWeapon.slot !== 'weapon') rareWeapon = rollItem('rare', 5, rng, nextId)

  const expectedPower = getLegendaryPowerForItem(legWeapon)?.id ?? null
  assert.ok(expectedPower, 'Legendary weapon must carry a LegendaryPowerId')

  addItem(profile.inventory, rareWeapon)
  equipItem(profile.inventory, rareWeapon.id)
  addItem(profile.inventory, legWeapon)
  profile.nextItemSeq = seq

  const res = extractEssenceFromBagItem(profile, legWeapon.id)
  assert.equal(res.ok, true)
  assert.equal(res.powerId, expectedPower)
  assert.ok((res.bonusGold ?? 0) > 65)
  assert.equal(profile.inventory.items.some((i) => i.id === legWeapon.id), false, 'Donor item must be consumed')

  const inheritedOk = inheritEssenceOnSlot(profile, 'weapon', expectedPower)
  assert.equal(inheritedOk, true)
  const activePowers = resolveEffectiveLegendaryPowers(profile)
  assert.equal(activePowers.has(expectedPower), true, 'Rare equipped weapon must inherit extracted Legendary Essence!')

  // Persist & reload through saveSchema
  const envelope = createSaveEnvelope(roster)
  const parsed = parseSave(envelope)
  assert.equal(parsed.ok, true)
  if (parsed.ok) {
    const reloaded = parsed.roster.characters.barbarian
    assert.equal(reloaded.essenceLibrary?.extracted.weapon.includes(expectedPower), true)
    assert.equal(reloaded.essenceLibrary?.inherited.weapon, expectedPower)
  }
})

test('Physical Health Globes & Elder Rift Progress Orbs bounce and magnetically pull to the hero', () => {
  const rng = createSeededRandom(77)
  const state = createCombatOrbState()
  spawnCombatOrb(state, 'healthGlobe', 1.2, 0.2, 0.18, rng)
  spawnCombatOrb(state, 'riftProgress', 1.4, -0.3, 14, rng)
  assert.equal(state.orbs.length, 2)

  let collected: string[] = []
  for (let i = 0; i < 60; i += 1) {
    const picked = updateCombatOrbs(state, 0, 0, 0.05)
    for (const p of picked) collected.push(p.kind)
  }
  assert.equal(collected.includes('healthGlobe'), true)
  assert.equal(collected.includes('riftProgress'), true)
  assert.equal(state.orbs.length, 0)
})

test('Elder Rift Crest tiers & 0->100% Progress Orb meter work cleanly', () => {
  const game = createGameState('barbarian')
  const world = createDungeonWorld(ARENA_WORLD)
  const rift = createEndlessRiftState()
  startEndlessRift(game, rift, world, false, 'legendary')
  assert.equal(rift.active, true)
  assert.equal(rift.crestTier, 'legendary')
  assert.equal(rift.riftProgress, 0)

  assert.equal(addRiftProgress(rift, 45), false)
  assert.equal(rift.riftProgress, 45)
  assert.equal(addRiftProgress(rift, 60), true)
  assert.equal(rift.riftProgress, 100)
})

test('Open-World Treasure Goblin flees dropping coins and Cursed Chest completes after 4 kills', () => {
  const rng = createSeededRandom(999)
  const ev = createWorldEventsState()
  const spawned = spawnTreasureGoblin(ev, 'gloamSanctum', rng, 0, 0)
  assert.ok(spawned.areaName.length > 0)
  assert.equal(ev.goblin.active, true)

  let coinDropped = false
  for (let i = 0; i < 30; i += 1) {
    const tick = updateWorldEvents(ev, 'gloamSanctum', ev.goblin.x - 1.5, ev.goblin.z, 0.08, rng, true)
    if (tick.goblinDroppedCoin) coinDropped = true
  }
  assert.equal(coinDropped, true, 'Fleeing Treasure Goblin should drop collectible gold coins')

  const killRes = damageTreasureGoblin(ev, 9999)
  assert.equal(killRes.hit, true)
  assert.equal(killRes.killed, true)
  assert.equal(ev.goblin.active, false)

  // Cursed Chest lifecycle
  ev.cursedChest = {
    active: true,
    triggered: false,
    completed: false,
    x: 2,
    z: 2,
    remainingSeconds: 16,
    killsRequired: 4,
    killsDone: 0,
    areaName: '灰烬庭院',
  }
  assert.equal(triggerCursedChest(ev), true)
  assert.equal(registerCursedChestKill(ev), false)
  assert.equal(registerCursedChestKill(ev), false)
  assert.equal(registerCursedChestKill(ev), false)
  assert.equal(registerCursedChestKill(ev), true)
  assert.equal(ev.cursedChest.completed, true)
})

test('Diablo Immortal V3 Helliquary (地狱魔匣) upgrades, boss Demonic Remains, CR boost, and save persistence', () => {
  const roster = createRosterState('barbarian', 'gloamSanctum')
  const profile = roster.characters.barbarian
  profile.gold = 1000
  const baseCr = computeHeroPowerScore(profile)

  // Defeat Gloam Sanctum & Cinder Vault bosses -> gain Scoria & auto-socket Demonic Remains
  const drop1 = grantBossHelliquaryDrop(profile, 'gloamSanctum')
  assert.equal(drop1.unlockedRemain?.id, 'wardenHorn')
  assert.ok(drop1.scoriaGained >= 16)
  const drop2 = grantBossHelliquaryDrop(profile, 'cinderVault')
  assert.equal(drop2.unlockedRemain?.id, 'colossusCore')

  // Upgrade Helliquary Lv.1 -> Lv.2
  const upg = upgradeHelliquary(profile)
  assert.equal(upg.ok, true)
  assert.equal(upg.newLevel, 2)

  const bonuses = getHelliquaryBonuses(profile)
  assert.ok(bonuses.combatRating >= 14 + 22 + 38)
  const boostedCr = computeHeroPowerScore(profile)
  assert.ok(boostedCr > baseCr + 80, `Helliquary must noticeably raise Combat Rating (${baseCr} -> ${boostedCr})`)

  // Toggle unsocket & re-socket
  const unsocket = toggleSocketDemonicRemain(profile, 'wardenHorn')
  assert.equal(unsocket.ok, true)
  assert.equal(unsocket.socketed, false)
  const resocket = toggleSocketDemonicRemain(profile, 'wardenHorn')
  assert.equal(resocket.ok, true)
  assert.equal(resocket.socketed, true)

  // Save/reload persistence
  const env = createSaveEnvelope(roster)
  const parsed = parseSave(env)
  assert.equal(parsed.ok, true)
  if (parsed.ok) {
    const reloaded = parsed.roster.characters.barbarian
    assert.equal(reloaded.helliquary?.level, 2)
    assert.equal(reloaded.helliquary?.socketedRemains.includes('wardenHorn'), true)
    assert.equal(reloaded.helliquary?.socketedRemains.includes('colossusCore'), true)
  }
})

test('Diablo Immortal V3 3-Branch Paragon Trees modify combat/loot stats and persist across saves', () => {
  const roster = createRosterState('wizard', 'gloamSanctum')
  const profile = roster.characters.wizard

  const vanqStats = computeDerivedStats(
    profile.progression.level,
    profile.inventory.equipment,
    profile.classId,
    profile.talents,
    profile.gems,
    undefined,
    profile.skillRune,
    { paragonTree: 'vanquisher' },
  )
  const survStats = computeDerivedStats(
    profile.progression.level,
    profile.inventory.equipment,
    profile.classId,
    profile.talents,
    profile.gems,
    undefined,
    profile.skillRune,
    { paragonTree: 'survivor' },
  )
  assert.ok(vanqStats.damagePercent > survStats.damagePercent, 'Vanquisher must deal more damage than Survivor')
  assert.ok(survStats.maxHealth > vanqStats.maxHealth + 50, 'Survivor must grant higher max health')

  profile.activeParagonTree = 'treasureHunter'
  const th = getParagonTree(profile.activeParagonTree)
  assert.ok(th.goldMultiplier > 1.3 && th.xpMultiplier > 1.2 && th.legendaryBonusChance > 0.1)

  const env = createSaveEnvelope(roster)
  const parsed = parseSave(env)
  assert.equal(parsed.ok, true)
  if (parsed.ok) {
    assert.equal(parsed.roster.characters.wizard.activeParagonTree, 'treasureHunter')
  }
})
