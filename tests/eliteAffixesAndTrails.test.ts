import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { createAshenReaverEliteEntity } from '../src/game/simulation/ashenReaverElite'
import { assignEliteAffix, ELITE_AFFIXES } from '../src/game/combat/eliteAffixes'
import { applyDamage } from '../src/game/combat/damageSystem'
import { CombatSystem } from '../src/game/combat/combatSystem'
import { ARENA_WORLD } from '../src/game/world'
import { CombatTrailSystem } from '../src/game/visuals/afterimageTrail'
import { AudioEngine } from '../src/game/audio/audioEngine'

test('Elite Affixes attach without altering base HP, enforce Arcane Shield stagger, and trigger Molten death nova', () => {
  const game = createGameState('barbarian')
  const player = getPlayerEntity(game)
  player.components.transform.position.x = 0
  player.components.transform.position.z = 1.2

  // 1. Arcane Shield absorbs damage first and staggers on shatter without mutating health.maximum
  const shieldedElite = createAshenReaverEliteEntity(101, { x: 0, z: 0 })
  const baseMaxHp = shieldedElite.components.health.maximum
  assignEliteAffix(shieldedElite, 'arcaneShield')
  assert.equal(shieldedElite.components.health.maximum, baseMaxHp)
  assert.ok((shieldedElite.combat.eliteShield ?? 0) > 0)
  const initialShield = shieldedElite.combat.eliteShield!

  applyDamage(player, shieldedElite, Math.floor(initialShield / 2))
  assert.equal(shieldedElite.components.health.current, baseMaxHp, 'HP should remain untouched while Arcane Shield holds')

  applyDamage(player, shieldedElite, initialShield + 5)
  assert.equal(shieldedElite.combat.eliteShield, 0)
  assert.ok(shieldedElite.combat.poise.staggeredRemaining >= 1.5, 'Breaking Arcane Shield must stagger the elite')

  // 2. Vampiric raises poise max +25%
  const vampElite = createAshenReaverEliteEntity(102, { x: 2, z: 0 })
  const basePoise = vampElite.combat.poise.maximum
  assignEliteAffix(vampElite, 'vampiric')
  assert.equal(vampElite.combat.poise.maximum, Math.round(basePoise * 1.25))

  // 3. Molten Elite spawns a delayed hostile detonation AoE on death that hurts player in range
  const moltenElite = createAshenReaverEliteEntity(103, { x: 0, z: 0.4 })
  moltenElite.components.health.current = 1
  assignEliteAffix(moltenElite, 'molten')
  assert.equal(ELITE_AFFIXES.molten.zhName, '灼炎新星')
  game.entities.set(103, moltenElite)

  const combat = new CombatSystem(ARENA_WORLD)
  const events: string[] = []
  // Face the molten elite and swing to kill it
  player.components.transform.rotationY = Math.PI
  for (let i = 0; i < 20 && !moltenElite.components.health.isDead; i += 1) {
    combat.update(
      game,
      {
        attackHeld: true,
        attackPressed: i === 0,
        dodgePressed: false,
        guardHeld: false,
        skill1Pressed: false,
        skill2Pressed: false,
        skill3Pressed: false,
        skill4Pressed: false,
        keyboard: { x: 0, z: 0 },
        touch: { x: 0, z: 0 },
        lastTouch: { x: 0, z: 0 },
        camera: { forward: { x: 0, z: -1 }, right: { x: 1, z: 0 } },
      },
      0.05,
      (e) => events.push(e.type),
    )
  }
  assert.equal(moltenElite.components.health.isDead, true)
  const moltenAoe = game.areaEffects.find((a) => a.ownerId === 103 && a.allowDeadOwner)
  assert.ok(moltenAoe, 'Defeating a Molten Elite must spawn a delayed detonation AoE')

  // Advance simulation past 0.85s delay; player inside radius takes detonation damage
  const hpBefore = player.components.health.current
  for (let i = 0; i < 25; i += 1) {
    combat.update(
      game,
      {
        attackHeld: false,
        attackPressed: false,
        dodgePressed: false,
        guardHeld: false,
        skill1Pressed: false,
        skill2Pressed: false,
        skill3Pressed: false,
        skill4Pressed: false,
        keyboard: { x: 0, z: 0 },
        touch: { x: 0, z: 0 },
        lastTouch: { x: 0, z: 0 },
        camera: { forward: { x: 0, z: -1 }, right: { x: 1, z: 0 } },
      },
      0.05,
      (e) => events.push(e.type),
    )
  }
  assert.ok(player.components.health.current < hpBefore, 'Molten death nova must damage player inside blast radius')
})

test('CombatTrailSystem spawns and updates 3D trails & AudioEngine switches adaptive music intensity safely', () => {
  const scene = new Scene()
  const trails = new CombatTrailSystem(scene)
  trails.spawnDodgeAfterimage(0, 0, 0, 0.5, 0xffc85a, false)
  trails.spawnDodgeAfterimage(1, 0, 1, 0.5, 0xffe88c, true)
  trails.spawnBladeArc(0, 0, 0, 0, 2.0, 0xff7b33, 3)
  trails.spawnGroundScorch(0, 0, 1.5, 0xff6228)
  trails.update(0.15)
  trails.update(3.0)
  trails.dispose()

  const audio = new AudioEngine()
  assert.equal(audio.getMusicIntensity(), 'explore')
  audio.setMusicIntensity('combat')
  assert.equal(audio.getMusicIntensity(), 'combat')
  audio.setMusicIntensity('boss')
  assert.equal(audio.getMusicIntensity(), 'boss')
  audio.dispose()
})
