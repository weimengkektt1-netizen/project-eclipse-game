import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { ARENA_WORLD } from '../src/game/world'
import { allocateEntityId, createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { createAshenReaverEntity } from '../src/game/simulation/ashenReaver'
import { CombatSystem } from '../src/game/combat/combatSystem'
import { applyDamage } from '../src/game/combat/damageSystem'
import { AudioEngine } from '../src/game/audio/audioEngine'
import { createRosterState } from '../src/game/profile/profile'
import { createMemoryStore, createSaveRepository } from '../src/game/persistence/saveRepository'

const CAMERA_BASIS = { rightX: 1, rightZ: 0, forwardX: 0, forwardZ: -1 }
const IDLE_KB = { x: 0, forward: 0, sprint: false }
const IDLE_TOUCH = { x: 0, forward: 0 }

function makeOpenWorld() {
  return { bounds: ARENA_WORLD.bounds, playerRadius: 0.38, obstacles: [] }
}

describe('Stage 8 Barbarian Full 4-Skill Kit & Absorb Shield', () => {
  it('supports Iron Roar (S2), Ruin Slam (S3), and Blood Ward (S4) heal + shield absorption', () => {
    const state = createGameState('barbarian')
    const player = getPlayerEntity(state)
    player.components.transform.position = { x: 0, y: 0.06, z: 0 }
    player.components.health.current = 50
    const foe = createAshenReaverEntity(allocateEntityId(state), { x: 0, z: -2.0 })
    state.entities.set(foe.id, foe)
    const combat = new CombatSystem(makeOpenWorld())

    // S2 Iron Roar: free cast, generates +35 Rage, buffs DMG & SPD, slows nearby foe
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill2Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      () => {},
    )
    assert.equal(player.components.resource.current, 35)
    assert.ok(player.combat.buffs.damageBonusRemaining > 4)
    assert.ok(player.combat.buffs.speedBonusRemaining > 4)
    assert.ok(foe.combat.slowRemaining > 1.5)
    assert.ok(foe.components.health.current < 64)

    // S3 Ruin Slam: spends 30 Rage, telegraphs 0.22s then hits for buffed damage
    const hpBeforeSlam = foe.components.health.current
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill3Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      () => {},
    )
    assert.equal(player.components.resource.current, 5)
    for (let i = 0; i < 20; i += 1) {
      combat.update(
        state,
        { attackPressed: false, dodgePressed: false, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
        1 / 60,
        () => {},
      )
    }
    assert.ok(foe.components.health.current < hpBeforeSlam)

    // S4 Blood Ward: spends 40 Rage, heals 28% Max HP, grants 35 HP absorb shield
    player.components.resource.current = 40
    const hpBeforeWard = player.components.health.current
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill4Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      () => {},
    )
    assert.equal(player.components.resource.current, 0)
    assert.equal(player.components.health.current, hpBeforeWard + 28)
    assert.equal(player.combat.buffs.shieldAmount, 35)

    // Incoming 20 damage is completely absorbed by shield without dropping HP
    const freshFoe = createAshenReaverEntity(allocateEntityId(state), { x: 0, z: -1.5 })
    state.entities.set(freshFoe.id, freshFoe)
    const applied = applyDamage(freshFoe, player, 20)
    assert.equal(applied, 0)
    assert.equal(player.combat.buffs.shieldAmount, 15)
    assert.equal(player.components.health.current, hpBeforeWard + 28)
  })
})

describe('Stage 8 Wizard Full 4-Skill Kit (Frost Ring, Starlight Lance, Aether Ward)', () => {
  it('casts Frost Ring slow, piercing Starlight Lance, and Aether Ward shield + buff', () => {
    const state = createGameState('wizard')
    const player = getPlayerEntity(state)
    player.components.transform.position = { x: 0, y: 0.06, z: 4 }
    const f1 = createAshenReaverEntity(allocateEntityId(state), { x: 0, z: 1.5 })
    const f2 = createAshenReaverEntity(allocateEntityId(state), { x: 0, z: -1.5 })
    state.entities.set(f1.id, f1)
    state.entities.set(f2.id, f2)
    const combat = new CombatSystem(makeOpenWorld())

    // S2 Frost Ring: hits & slows nearby f1 (within 3.6m), not far f2 (5.5m)
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill2Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      () => {},
    )
    assert.equal(f1.components.health.current, 64 - 26)
    assert.ok(f1.combat.slowRemaining > 2.5)
    assert.equal(f2.components.health.current, 64)

    // S3 Starlight Lance: pierces through BOTH f1 and f2
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill3Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      () => {},
    )
    for (let i = 0; i < 35; i += 1) {
      combat.update(
        state,
        { attackPressed: false, dodgePressed: false, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
        1 / 60,
        () => {},
      )
    }
    assert.equal(f1.components.health.isDead, true)
    assert.equal(f2.components.health.current, 64 - 44)

    // S4 Aether Ward: grants 45 shield and +25% damage buff
    player.components.resource.current = 100
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill4Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      () => {},
    )
    assert.equal(player.combat.buffs.shieldAmount, 45)
    assert.ok(player.combat.buffs.damageBonusRemaining > 4.5)
  })
})

describe('Stage 8 Demon Hunter Full 4-Skill Kit (Caltrop Snare, Dusk Snipe, Shadow Surge)', () => {
  it('casts Caltrop Snare, piercing Dusk Snipe, and Shadow Surge resetting Dodge cooldown', () => {
    const state = createGameState('demonHunter')
    const player = getPlayerEntity(state)
    player.components.transform.position = { x: 0, y: 0.06, z: 4 }
    player.components.health.current = 60
    const near = createAshenReaverEntity(allocateEntityId(state), { x: 0, z: 2.2 })
    const far = createAshenReaverEntity(allocateEntityId(state), { x: 0, z: -2.0 })
    state.entities.set(near.id, near)
    state.entities.set(far.id, far)
    const combat = new CombatSystem(makeOpenWorld())

    // S2 Caltrop Snare: hits and slows nearby enemy
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill2Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      () => {},
    )
    assert.equal(near.components.health.current, 64 - 22)
    assert.ok(near.combat.slowRemaining > 2.8)

    // S3 Dusk Snipe: high-velocity piercing shot hits both near and far (62 damage)
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill3Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      () => {},
    )
    for (let i = 0; i < 35; i += 1) {
      combat.update(
        state,
        { attackPressed: false, dodgePressed: false, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
        1 / 60,
        () => {},
      )
    }
    assert.equal(near.components.health.isDead, true)
    assert.equal(far.components.health.current, 64 - 62)

    // S4 Shadow Surge: heals 20% HP, buffs SPD & DMG, resets Dodge cooldown
    player.combat.dodge.cooldownRemaining = 0.85
    player.components.resource.current = 100
    combat.update(
      state,
      { attackPressed: false, dodgePressed: false, skill4Pressed: true, keyboard: IDLE_KB, touch: IDLE_TOUCH, lastTouch: IDLE_TOUCH, camera: CAMERA_BASIS },
      1 / 60,
      () => {},
    )
    assert.equal(player.combat.dodge.cooldownRemaining, 0)
    assert.equal(player.components.health.current, 60 + Math.round(88 * 0.2))
    assert.ok(player.combat.buffs.speedBonusRemaining > 4.5)
    assert.ok(player.combat.buffs.damageBonusRemaining > 4.5)
  })
})

describe('Stage 8 Procedural Audio Engine & Settings Persistence', () => {
  it('handles headless/unavailable AudioContext safely and persists mute/volume settings', async () => {
    const engine = new AudioEngine({ muted: false, masterVolume: 0.5, sfxVolume: 0.9 })
    assert.equal(engine.getState(), 'unavailable')
    assert.doesNotThrow(() => engine.play('attack-hit'))
    engine.setSettings({ muted: true, masterVolume: 1.5, sfxVolume: -0.2 })
    assert.deepEqual(engine.getSettings(), { muted: true, masterVolume: 1, sfxVolume: 0 })
    engine.dispose()

    const store = createMemoryStore()
    const repo = createSaveRepository(store, 'memory')
    const roster = createRosterState('demonHunter')
    roster.settings.audio = { muted: true, masterVolume: 0.45, sfxVolume: 0.6 }
    await repo.save(roster)
    const loaded = await repo.load()
    assert.equal(loaded.status, 'loaded')
    assert.deepEqual(loaded.roster.settings.audio, { muted: true, masterVolume: 0.45, sfxVolume: 0.6 })
  })
})
