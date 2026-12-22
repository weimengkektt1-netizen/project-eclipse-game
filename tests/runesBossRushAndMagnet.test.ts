import test from 'node:test'
import assert from 'node:assert/strict'
import { createRosterState, allocateItemId } from '../src/game/profile/profile'
import { computeDerivedStats } from '../src/game/progression/stats'
import { getSkillRunesForClass, isSkillRuneValidForClass } from '../src/game/progression/skillRunes'
import { createSaveEnvelope, parseSave } from '../src/game/persistence/saveSchema'
import { createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { createDungeonWorld } from '../src/game/dungeon/dungeonWorld'
import { ARENA_WORLD } from '../src/game/world'
import { createBossRushState, startBossRush, updateBossRush } from '../src/game/dungeon/bossRush'
import { createRewardState, spawnDrop, updateRewards } from '../src/game/progression/rewardSystem'
import { rollItem } from '../src/game/loot/lootTable'
import { createSeededRandom } from '../src/game/loot/random'

test('Class Skill Runes modify derived stats per class and persist across save/reload', () => {
  const roster = createRosterState('wizard', 'gloamSanctum')
  const profile = roster.characters.wizard
  const wizardRunes = getSkillRunesForClass('wizard')
  assert.equal(wizardRunes.length, 2)
  assert.equal(isSkillRuneValidForClass('wizard', 'starfallOverload'), true)
  assert.equal(isSkillRuneValidForClass('wizard', 'whirlwindFury'), false)

  const baseStats = computeDerivedStats(1, profile.inventory.equipment, 'wizard', profile.talents, profile.gems, undefined, null)
  const runeStats = computeDerivedStats(1, profile.inventory.equipment, 'wizard', profile.talents, profile.gems, undefined, 'starfallOverload')
  assert.equal(runeStats.damagePercent, baseStats.damagePercent + 15)
  assert.equal(runeStats.cooldownReduction, baseStats.cooldownReduction + 10)

  profile.skillRune = 'starfallOverload'
  const parsed = parseSave(createSaveEnvelope(roster))
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.equal(parsed.roster.characters.wizard.skillRune, 'starfallOverload')
})

test('Three-Boss Rush Gauntlet spawns Ashen Warden -> Molten Colossus -> Astral Hierophant and grants victory', () => {
  const game = createGameState('barbarian')
  const world = createDungeonWorld(ARENA_WORLD)
  const rush = createBossRushState()

  startBossRush(game, rush, world, false)
  assert.equal(rush.active, true)
  assert.equal(rush.stageIndex, 0)
  const boss1 = game.entities.get(rush.bossEntityId!)
  assert.ok(boss1 && boss1.kind === 'boss' && boss1.bossType === 'ashenWarden')

  // Defeat Boss 1 -> intermission -> Boss 2 (Molten Colossus)
  boss1.components.health.current = 0
  boss1.components.health.isDead = true
  const tick1 = updateBossRush(game, rush, 0.05, false)
  assert.equal(tick1.stageDefeated, 0)
  assert.equal(tick1.gauntletCleared, false)

  const spawn2 = updateBossRush(game, rush, 2.1, false)
  assert.equal(spawn2.nextStageSpawned?.stageIndex, 1)
  const boss2 = game.entities.get(rush.bossEntityId!)
  assert.ok(boss2 && boss2.kind === 'boss' && boss2.bossType === 'moltenColossus')

  // Defeat Boss 2 -> intermission -> Boss 3 (Astral Hierophant)
  boss2.components.health.current = 0
  boss2.components.health.isDead = true
  updateBossRush(game, rush, 0.05, false)
  const spawn3 = updateBossRush(game, rush, 2.1, false)
  assert.equal(spawn3.nextStageSpawned?.stageIndex, 2)
  const boss3 = game.entities.get(rush.bossEntityId!)
  assert.ok(boss3 && boss3.kind === 'boss' && boss3.bossType === 'astralHierophant')

  // Defeat Boss 3 -> Gauntlet Cleared & Victory!
  boss3.components.health.current = 0
  boss3.components.health.isDead = true
  const finalTick = updateBossRush(game, rush, 0.05, false)
  assert.equal(finalTick.gauntletCleared, true)
  assert.equal(game.mode, 'victory')
  assert.equal(rush.completed, true)
})

test('Loot Magnet pulls nearby drops smoothly toward hero and picks them up when bag has space', () => {
  const game = createGameState('barbarian')
  const player = getPlayerEntity(game)
  player.components.transform.position.x = 0
  player.components.transform.position.z = 0
  const profile = createRosterState('barbarian').characters.barbarian
  const rewards = createRewardState()
  const rng = createSeededRandom(2401)
  const item = rollItem('rare', 3, rng, () => allocateItemId(profile))
  const drop = spawnDrop(rewards, item, 2.8, 0)

  const picked: string[] = []
  updateRewards(game, rewards, profile, rng, (e) => {
    if (e.type === 'itemPickedUp') picked.push(e.item.id)
  }, {}, 0.1)
  assert.ok(drop.x < 2.8, 'Drop inside magnet radius should pull closer to player')

  for (let i = 0; i < 10; i += 1) {
    updateRewards(game, rewards, profile, rng, (e) => {
      if (e.type === 'itemPickedUp') picked.push(e.item.id)
    }, {}, 0.08)
  }
  assert.equal(picked.length, 1, 'Pulled drop should be picked up cleanly once reaching player')
  assert.equal(rewards.drops.length, 0)
})
