import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  GEM_CRAFT_COST,
  MAX_GEM_RANK,
  computeGemBonuses,
  craftLegendaryGem,
  createEmptyGemLoadout,
  socketGem,
  unsocketGem,
  upgradeLegendaryGem,
} from '../src/game/progression/gems'
import {
  claimBounty,
  countClaimableBounties,
  createBountyBoard,
  recordBountyKill,
} from '../src/game/progression/bounties'
import { applyDerivedStats, computeDerivedStats } from '../src/game/progression/stats'
import { computeHeroPowerScore } from '../src/game/progression/forge'
import { createSeededRandom } from '../src/game/loot/random'
import { createRosterState } from '../src/game/profile/profile'
import { createSaveEnvelope, parseSave } from '../src/game/persistence/saveSchema'
import { resolvePlayerCrit } from '../src/game/combat/damageSystem'
import { CombatSystem } from '../src/game/combat/combatSystem'
import type { CombatEvent } from '../src/game/combat/types'
import { allocateEntityId, createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { createAshenReaverEntity } from '../src/game/simulation/ashenReaver'
import { ARENA_WORLD } from '../src/game/world'

describe('Legendary Gems & Socketed Gear', () => {
  it('crafts, sockets, swaps, unsockets, and upgrades gems up to Rank 5', () => {
    const loadout = createEmptyGemLoadout()
    const rng = createSeededRandom(42)
    const gold = { value: 100 }

    // Insufficient gold
    const failCraft = craftLegendaryGem(gold, loadout, rng)
    assert.deepEqual(failCraft, { ok: false, reason: 'insufficientGold', cost: GEM_CRAFT_COST })

    // Craft 2 gems
    gold.value = 1500
    const c1 = craftLegendaryGem(gold, loadout, rng)
    const c2 = craftLegendaryGem(gold, loadout, rng)
    assert.equal(c1.ok, true)
    assert.equal(c2.ok, true)
    if (!c1.ok || !c2.ok) return
    assert.equal(gold.value, 1500 - GEM_CRAFT_COST * 2)
    assert.equal(loadout.stash.length, 2)

    // Socket first gem into weapon, then swap with second gem
    assert.equal(socketGem(loadout, c1.gem.uid, 'weapon').ok, true)
    assert.equal(loadout.socketed.weapon?.uid, c1.gem.uid)
    assert.equal(loadout.stash.length, 1)

    assert.equal(socketGem(loadout, c2.gem.uid, 'weapon').ok, true)
    assert.equal(loadout.socketed.weapon?.uid, c2.gem.uid)
    assert.equal(loadout.stash.length, 1)
    assert.equal(loadout.stash[0].uid, c1.gem.uid)

    // Upgrade socketed gem from Rank 1 to Rank 5 (90 + 180 + 270 + 360 = 900 Gold)
    const goldBeforeUpgrade = gold.value
    for (let rank = 1; rank < MAX_GEM_RANK; rank += 1) {
      const up = upgradeLegendaryGem(gold, loadout, c2.gem.uid)
      assert.equal(up.ok, true)
      if (!up.ok) return
      assert.equal(up.goldSpent, 90 * rank)
      assert.equal(up.gem.rank, rank + 1)
    }
    assert.equal(goldBeforeUpgrade - gold.value, 900)
    assert.deepEqual(upgradeLegendaryGem(gold, loadout, c2.gem.uid), { ok: false, reason: 'maxRank' })

    // Unsocket returns gem to stash preserving rank
    const removed = unsocketGem(loadout, 'weapon')
    assert.equal(removed?.uid, c2.gem.uid)
    assert.equal(removed?.rank, MAX_GEM_RANK)
    assert.equal(loadout.socketed.weapon, null)
    assert.equal(loadout.stash.length, 2)
  })

  it('applies socketed gem bonuses to derived stats, hero power score, Seeping Fang damage, and Lightning Core proc', () => {
    const roster = createRosterState('barbarian')
    const profile = roster.characters.barbarian!
    const baseDerived = computeDerivedStats(
      profile.progression.level,
      profile.inventory.equipment,
      profile.classId,
      profile.talents,
      profile.gems,
    )
    const basePower = computeHeroPowerScore(profile)

    profile.gems.socketed.weapon = { uid: 'gem-1', gemId: 'bloodJade', rank: 2 }
    profile.gems.socketed.armor = { uid: 'gem-2', gemId: 'phoenixAshes', rank: 2 }
    profile.gems.socketed.amulet = { uid: 'gem-3', gemId: 'seepingFang', rank: 3 }

    const bonuses = computeGemBonuses(profile.gems)
    assert.equal(bonuses.damagePercent, 12 + 12)
    assert.equal(bonuses.moveSpeedPercent, 10)
    assert.equal(bonuses.maxHealth, 48)
    assert.equal(bonuses.lifeOnKill, 10)
    assert.equal(bonuses.attackPower, 15)
    assert.equal(bonuses.seepingFangRank, 3)

    const buffed = computeDerivedStats(
      profile.progression.level,
      profile.inventory.equipment,
      profile.classId,
      profile.talents,
      profile.gems,
    )
    assert.equal(buffed.maxHealth, baseDerived.maxHealth + 48)
    assert.equal(buffed.attackPower, baseDerived.attackPower + 15)
    assert.equal(buffed.damagePercent, baseDerived.damagePercent + 24)
    assert.equal(buffed.lifeOnKill, baseDerived.lifeOnKill + 10)
    assert.equal(buffed.moveSpeedPercent, baseDerived.moveSpeedPercent + 10)
    assert.ok(computeHeroPowerScore(profile) > basePower)

    // Verify Seeping Fang bonus damage in resolvePlayerCrit (+8% per rank = +24% at Rank 3)
    const game = createGameState('barbarian')
    const player = getPlayerEntity(game)
    applyDerivedStats(player, buffed)
    assert.equal(player.components.stats.seepingFangRank, 3)
    const nonCrit = resolvePlayerCrit(player, 100, () => 0.99)
    assert.equal(nonCrit.isCrit, false)
    assert.equal(nonCrit.amount, 124)

    // Verify Lightning Core spawns a Chain Lightning AoE on every 4th non-proc player hit without recursing
    player.components.stats.lightningCoreRank = 2
    player.components.transform.position = { x: 0, y: 0.06, z: 0 }
    player.components.transform.rotationY = Math.PI
    const enemy = createAshenReaverEntity(allocateEntityId(game), { x: 0, z: -1.4 })
    enemy.components.health.maximum = 9999
    enemy.components.health.current = 9999
    game.entities.set(enemy.id, enemy)

    const combat = new CombatSystem({ ...ARENA_WORLD }, () => 0.99)
    const events: CombatEvent[] = []
    const zeroMove = { x: 0, forward: 0, sprint: false }
    const zeroTouch = { x: 0, forward: 0 }
    const camera = { forwardX: 0, forwardZ: -1, rightX: 1, rightZ: 0 }
    let procSpawns = 0
    for (let step = 0; step < 300; step += 1) {
      player.components.health.current = player.components.health.maximum
      combat.update(
        game,
        {
          attackPressed: step % 5 === 0,
          dodgePressed: false,
          keyboard: zeroMove,
          touch: zeroTouch,
          lastTouch: zeroTouch,
          camera,
        },
        0.04,
        (ev) => {
          events.push(ev)
          if (ev.type === 'attackHit' && ev.isGemProc) procSpawns += 1
        },
      )
    }
    const normalHits = events.filter((e) => e.type === 'attackHit' && e.attackerId === player.id && !e.isGemProc)
    assert.ok(normalHits.length >= 4, `Expected >=4 normal hits, got ${normalHits.length}`)
    assert.ok(procSpawns >= 1, `Expected Lightning Core proc hit, got ${procSpawns}`)
    assert.ok(procSpawns <= Math.floor(normalHits.length / 4) + 1, 'Lightning Core must not self-recurse')
  })
})

describe('Diablo Immortal Bounty Board & Save Persistence', () => {
  it('tracks hostile, elite, and boss kills, pays rewards, and auto-advances cycles with +20% scaling', () => {
    const board = createBountyBoard(1)
    assert.equal(board.cycle, 1)
    assert.equal(countClaimableBounties(board), 0)

    // 4 regular mobs + 2 elites complete both Sanctum Purge (6) and Elite Hunter (2)
    for (let i = 0; i < 4; i += 1) recordBountyKill(board, 'ashStalker')
    const elite1 = recordBountyKill(board, 'ashenReaverElite')
    assert.equal(elite1.length, 0)
    const elite2 = recordBountyKill(board, 'ashenReaverElite')
    assert.equal(elite2.length, 2)
    assert.equal(countClaimableBounties(board), 2)

    // Boss kill completes Warden Vanquisher
    const bossDone = recordBountyKill(board, 'ashenWarden')
    assert.equal(bossDone.length, 1)
    assert.equal(bossDone[0].id, 'slayBoss')
    assert.equal(countClaimableBounties(board), 3)

    // Claiming 2 keeps cycle 1; claiming the 3rd refreshes into cycle 2 with 1.2x rewards
    const c1 = claimBounty(board, 'slayHostiles')
    assert.equal(c1.ok, true)
    if (c1.ok) assert.equal(c1.cycleRefreshed, false)

    const c2 = claimBounty(board, 'slayElites')
    assert.equal(c2.ok, true)
    if (c2.ok) assert.equal(c2.cycleRefreshed, false)

    const c3 = claimBounty(board, 'slayBoss')
    assert.equal(c3.ok, true)
    if (c3.ok) {
      assert.equal(c3.entry.grantsGem, true)
      assert.equal(c3.cycleRefreshed, true)
    }

    assert.equal(board.cycle, 2)
    assert.equal(countClaimableBounties(board), 0)
    assert.equal(board.entries[0].progress, 0)
    assert.equal(board.entries[0].rewardXp, Math.round(120 * 1.2))
    assert.equal(board.entries[2].rewardGold, Math.round(210 * 1.2))
  })

  it('round-trips socketed gems, gem stash, and bounty cycle progress through saveSchema', () => {
    const roster = createRosterState('wizard')
    const wiz = roster.characters.wizard!
    wiz.gems.socketed.weapon = { uid: 'gem-1', gemId: 'lightningCore', rank: 4 }
    wiz.gems.stash.push({ uid: 'gem-2', gemId: 'bloodJade', rank: 2 })
    wiz.gems.nextGemSeq = 3
    wiz.bounties = createBountyBoard(2)
    recordBountyKill(wiz.bounties, 'ashenWarden')

    const envelope = createSaveEnvelope(roster)
    const parsed = parseSave(envelope)
    assert.equal(parsed.ok, true)
    if (!parsed.ok) return

    const restored = parsed.roster.characters.wizard!
    assert.deepEqual(restored.gems.socketed.weapon, { uid: 'gem-1', gemId: 'lightningCore', rank: 4 })
    assert.equal(restored.gems.stash.length, 1)
    assert.equal(restored.gems.stash[0].gemId, 'bloodJade')
    assert.equal(restored.gems.nextGemSeq, 3)
    assert.equal(restored.bounties.cycle, 2)
    assert.equal(restored.bounties.entries.find((e) => e.id === 'slayBoss')?.progress, 1)
  })
})
