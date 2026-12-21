import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { ARENA_WORLD } from '../src/game/world'
import {
  LEGENDARY_NAMES,
  RARITY_AFFIX_COUNT,
  getItemStatTotals,
  getSalvageGoldValue,
} from '../src/game/loot/items'
import { rollItem } from '../src/game/loot/lootTable'
import { createSeededRandom } from '../src/game/loot/random'
import { addItem, equipItem } from '../src/game/loot/inventory'
import {
  BASE_CRIT_CHANCE,
  CRIT_DAMAGE_MULTIPLIER,
  MAX_CRIT_CHANCE,
  applyDerivedStats,
  computeDerivedStats,
} from '../src/game/progression/stats'
import { computeHeroPowerScore, upgradeCharacterItem } from '../src/game/progression/forge'
import { createCharacterProfile, createRosterState } from '../src/game/profile/profile'
import { createSaveEnvelope, parseSave } from '../src/game/persistence/saveSchema'
import { allocateEntityId, createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { createAshenReaverEntity } from '../src/game/simulation/ashenReaver'
import { CombatSystem } from '../src/game/combat/combatSystem'
import type { CombatEvent } from '../src/game/combat/types'
import { createDungeonState } from '../src/game/dungeon/dungeonState'
import { createDungeonWorld } from '../src/game/dungeon/dungeonWorld'
import { updateDungeonFlow } from '../src/game/dungeon/dungeonFlow'
import { BLOOD_MOON_MODIFIER } from '../src/game/dungeon/dungeonRoutes'
import { DUNGEON_THRESHOLDS } from '../src/game/dungeon/dungeonRoom'
import { createRewardState, updateRewards } from '../src/game/progression/rewardSystem'
import type { RewardEvent } from '../src/game/progression/rewardSystem'

const CAMERA_BASIS = { rightX: 1, rightZ: 0, forwardX: 0, forwardZ: -1 }
const IDLE_KB = { x: 0, forward: 0, sprint: false }
const IDLE_TOUCH = { x: 0, forward: 0 }

function makeOpenWorld() {
  return { bounds: ARENA_WORLD.bounds, playerRadius: 0.38, obstacles: [] }
}

describe('Legendary Gear, Crit Chance & Life on Kill', () => {
  it('rolls 3 unique affixes and curated legendary names across weapon, armor, and amulet', () => {
    const random = createSeededRandom(2026)
    let seq = 1
    const bases = ['emberAxe', 'gloamPlate', 'sanctumSigil'] as const

    for (const baseId of bases) {
      const item = rollItem('legendary', 4, random, () => `itm-${seq++}`, baseId)
      assert.equal(item.rarity, 'legendary')
      assert.equal(item.affixes.length, RARITY_AFFIX_COUNT.legendary)
      assert.equal(new Set(item.affixes.map((a) => a.affixId)).size, 3)
      assert.ok(LEGENDARY_NAMES[item.slot].includes(item.name))
      assert.ok(getSalvageGoldValue(item) > 250)

      // Save schema round-trips legendary item cleanly
      const roster = createRosterState('wizard', 'cinderVault', true)
      addItem(roster.characters.wizard.inventory, item)
      const parsed = parseSave(createSaveEnvelope(roster))
      assert.equal(parsed.ok, true)
      if (parsed.ok) {
        assert.equal(parsed.roster.bloodMoon, true)
        assert.equal(parsed.roster.characters.wizard.inventory.items[0]?.rarity, 'legendary')
      }
    }
  })

  it('computes critChance & lifeOnKill, triggers 1.65x crits and heals on kill', () => {
    const profile = createCharacterProfile('barbarian')
    profile.gold = 100
    const amulet = {
      id: 'itm-1',
      baseId: 'cinderCharm',
      slot: 'amulet' as const,
      rarity: 'legendary' as const,
      itemLevel: 3,
      name: 'Heart of the Eclipse',
      implicit: { stat: 'damagePercent' as const, value: 6 },
      affixes: [
        { stat: 'critChance' as const, value: 8, affixId: 'keen' },
        { stat: 'lifeOnKill' as const, value: 9, affixId: 'vampiric' },
        { stat: 'attackPower' as const, value: 4, affixId: 'brutal' },
      ],
    }
    addItem(profile.inventory, amulet)
    equipItem(profile.inventory, amulet.id)

    const beforeStats = computeDerivedStats(1, profile.inventory.equipment, 'barbarian')
    assert.equal(beforeStats.critChance, BASE_CRIT_CHANCE + 8)
    assert.equal(beforeStats.lifeOnKill, 9)
    assert.ok(beforeStats.critChance <= MAX_CRIT_CHANCE)

    const beforePower = computeHeroPowerScore(profile)
    assert.equal(upgradeCharacterItem(profile, amulet.id).ok, true)
    assert.ok(computeHeroPowerScore(profile) > beforePower)
    assert.ok(getItemStatTotals(amulet).critChance >= 9)

    // Deterministic 100% crit via injected critRandom = () => 0.01
    const state = createGameState('barbarian')
    const player = getPlayerEntity(state)
    applyDerivedStats(player, beforeStats, true)
    player.components.health.current = 60 // injured so Life-on-Kill can heal
    player.components.transform.position = { x: 0, y: 0.06, z: 0 }
    player.components.transform.rotationY = Math.PI

    const enemy = createAshenReaverEntity(allocateEntityId(state), { x: 0, z: -1.4 })
    enemy.components.health.current = 20 // dies on single crit hit
    state.entities.set(enemy.id, enemy)

    const combat = new CombatSystem(makeOpenWorld(), () => 0.01)
    const events: CombatEvent[] = []
    for (let i = 0; i < 16; i += 1) {
      combat.update(
        state,
        {
          attackPressed: i === 0,
          dodgePressed: false,
          keyboard: IDLE_KB,
          touch: IDLE_TOUCH,
          lastTouch: IDLE_TOUCH,
          camera: CAMERA_BASIS,
        },
        1 / 60,
        (e) => events.push(e),
      )
    }

    const hit = events.find((e): e is Extract<CombatEvent, { type: 'attackHit' }> => e.type === 'attackHit')
    assert.ok(hit)
    assert.equal(hit.isCrit, true)
    const expectedBase = Math.round((18 + 4) * 1.06)
    const expectedCrit = Math.round(expectedBase * CRIT_DAMAGE_MULTIPLIER)
    assert.equal(hit.amount, Math.min(20, expectedCrit))

    const heal = events.find((e): e is Extract<CombatEvent, { type: 'playerHealed' }> => e.type === 'playerHealed')
    assert.ok(heal)
    assert.equal(heal.source, 'lifeOnKill')
    assert.equal(heal.amount, 9)
    assert.equal(player.components.health.current, 69)
  })
})

describe('Blood Moon Challenge Modifier', () => {
  it('scales hostile HP (+40%) and XP/Gold (+60%) & boosts legendary drops', () => {
    const game = createGameState('wizard')
    const player = getPlayerEntity(game)
    const dungeon = createDungeonState('gloamSanctum', true)
    const world = createDungeonWorld(ARENA_WORLD)

    // Move into Ashen Court to spawn Blood Moon wave
    player.components.transform.position.z = DUNGEON_THRESHOLDS.combatStartZ - 0.5
    updateDungeonFlow(game, dungeon, world)
    assert.equal(dungeon.phase, 'combat')
    const spawned = game.entities.get(dungeon.normalEnemyIds[0])
    assert.ok(spawned && spawned.kind === 'enemy')
    assert.equal(spawned.components.health.maximum, Math.round(64 * BLOOD_MOON_MODIFIER.enemyHealthMultiplier))

    // Kill the enemy and verify +60% XP & Gold rewards
    spawned.components.health.current = 0
    spawned.components.health.isDead = true
    const profile = createCharacterProfile('wizard')
    const rewardState = createRewardState()
    const rewardEvents: RewardEvent[] = []
    updateRewards(game, rewardState, profile, createSeededRandom(55), (e) => rewardEvents.push(e), {
      xpMultiplier: BLOOD_MOON_MODIFIER.xpMultiplier,
      goldMultiplier: BLOOD_MOON_MODIFIER.goldMultiplier,
      legendaryBonusChance: 1,
    })

    const xpEv = rewardEvents.find((e): e is Extract<RewardEvent, { type: 'xpGained' }> => e.type === 'xpGained')
    const goldEv = rewardEvents.find((e): e is Extract<RewardEvent, { type: 'goldGained' }> => e.type === 'goldGained')
    assert.equal(xpEv?.amount, Math.round(25 * 1.6))
    assert.equal(goldEv?.amount, Math.round(12 * 1.6))
  })
})

import { animatePlayerProxy, applyWeaponVisualTier, createPlayer } from '../src/game/createPlayer'
import { createEnemyPresentation, updateEnemyPresentation } from '../src/game/combat/createEnemyPresentation'
import { createBossPresentation, updateBossPresentation } from '../src/game/combat/createBossPresentation'
import { createAshenReaverEliteEntity } from '../src/game/simulation/ashenReaverElite'
import { createAshenWardenEntity } from '../src/game/simulation/ashenWarden'

describe('Upgraded Articulated 3D Hero, Enemy & Boss Rigs', () => {
  it('constructs articulated joints & animates idle, run, attack, death, and weapon rarity glow', () => {
    for (const classId of ['barbarian', 'wizard', 'demonHunter'] as const) {
      const proxy = createPlayer(classId)
      const state = createGameState(classId)
      const player = getPlayerEntity(state)

      assert.equal(proxy.classId, classId)
      assert.ok(proxy.rig.torso)
      assert.ok(proxy.rig.leftLeg)
      assert.ok(proxy.rig.rightLeg)
      assert.ok(proxy.rig.cape)
      if (classId === 'wizard') {
        assert.ok(proxy.rig.orbiters)
        assert.ok(proxy.rig.weaponHalo)
      }

      // Weapon visual tier updates glow color & intensity on legendary +3 weapon
      const baseIntensity = proxy.rig.weaponGlowMaterial.emissiveIntensity
      applyWeaponVisualTier(proxy, {
        id: 'itm-77',
        baseId: 'emberAxe',
        slot: 'weapon',
        rarity: 'legendary',
        itemLevel: 5,
        upgradeLevel: 3,
        name: 'Eclipse Sovereign',
        implicit: { stat: 'attackPower', value: 12 },
        affixes: [],
      })
      assert.ok(proxy.rig.weaponGlowMaterial.emissiveIntensity > baseIntensity + 1.2)
      applyWeaponVisualTier(proxy, null)
      assert.equal(proxy.rig.weaponGlowMaterial.color.getHex(), proxy.rig.defaultWeaponColor)

      // Running animates opposite leg stride
      animatePlayerProxy(proxy, {
        player,
        speed: 4.5,
        elapsedTime: 0.2,
        attackStage: 1,
        attackPhaseDuration: 0.12,
        anySkillTimer: 0,
      })
      assert.ok(Math.abs(proxy.rig.leftLeg.rotation.x + proxy.rig.rightLeg.rotation.x) < 1e-6)
      assert.ok(Math.abs(proxy.rig.leftLeg.rotation.x) > 0.1)

      // Death collapses body cleanly
      player.components.health.isDead = true
      player.combat.deathElapsed = 0.6
      animatePlayerProxy(proxy, {
        player,
        speed: 0,
        elapsedTime: 1,
        attackStage: 1,
        attackPhaseDuration: 0,
        anySkillTimer: 0,
      })
      assert.ok(proxy.body.rotation.x > 1.2)
    }
  })

  it('animates articulated Ashen Reaver, Elite aura, and Boss enraged & slam rigs', () => {
    const eliteEntity = createAshenReaverEliteEntity(10, { x: 0, z: -3 })
    eliteEntity.combat.state = 'attack'
    eliteEntity.combat.attackPhase = 'windup'
    eliteEntity.combat.timer = 0.25
    const elitePres = createEnemyPresentation('ashenReaverElite')
    assert.ok(elitePres.eliteAura)
    assert.ok(elitePres.cape)
    updateEnemyPresentation(elitePres, eliteEntity, 0.5)
    assert.ok(elitePres.rightArm.rotation.x < -0.5)
    assert.equal(elitePres.telegraph.visible, true)

    const bossEntity = createAshenWardenEntity(20)
    bossEntity.combat.enraged = true
    bossEntity.combat.state = 'attack'
    bossEntity.combat.attackType = 'groundSlam'
    bossEntity.combat.attackPhase = 'windup'
    bossEntity.combat.timer = 0.45
    const bossPres = createBossPresentation()
    updateBossPresentation(bossPres, bossEntity, 1.0)
    assert.equal(bossPres.enrageAura.visible, true)
    assert.ok(bossPres.rightArm.rotation.x < -1.0)
    assert.ok(bossPres.leftArm.rotation.x < -0.8)
  })
})
