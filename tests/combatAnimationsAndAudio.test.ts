import assert from 'node:assert/strict'
import test from 'node:test'
import { Bone, Group } from 'three'
import { AudioEngine } from '../src/game/audio/audioEngine.ts'
import { updateBasicAttack } from '../src/game/combat/attackSystem.ts'
import { SKILL_CAST_DURATIONS, updateSkills } from '../src/game/combat/skillSystem.ts'
import { updateUltimate } from '../src/game/combat/ultimateSystem.ts'
import type { CombatEvent } from '../src/game/combat/types.ts'
import { CLASS_DEFINITIONS, SKILL_SLOTS, createPlayerEntity } from '../src/game/simulation/classes.ts'
import { createEnemyEntity } from '../src/game/simulation/enemies.ts'
import { createGameState } from '../src/game/simulation/gameState.ts'
import type { PlayerClassId } from '../src/game/simulation/types.ts'
import { GlbCharacterController } from '../src/game/visuals/glbCharacterRuntime.ts'
import { ARENA_WORLD } from '../src/game/world.ts'

function buildMockHumanoidRig(): { root: Group; bones: Record<string, Bone> } {
  const root = new Group()
  const names = [
    'Hips',
    'Spine',
    'Chest',
    'UpperChest',
    'Neck',
    'Head',
    'LeftUpperArm',
    'LeftLowerArm',
    'RightUpperArm',
    'RightLowerArm',
    'RightHand',
    'LeftUpperLeg',
    'LeftLowerLeg',
    'RightUpperLeg',
    'RightLowerLeg',
  ]
  const bones: Record<string, Bone> = {}
  for (const name of names) {
    const b = new Bone()
    b.name = name
    if (name === 'Hips') b.position.y = 1.16
    root.add(b)
    bones[name] = b
  }
  return { root, bones }
}

test('all 12 class skills + Ultimate emit 13 strictly unique audioCues, activeCast states, and exact VFX coordinates', () => {
  const world = ARENA_WORLD
  const seenAudio = new Set<string>()

  for (const classId of ['barbarian', 'wizard', 'demonHunter'] as PlayerClassId[]) {
    for (const slot of SKILL_SLOTS) {
      const state = createGameState(classId)
      const player = state.entities.get(state.playerId) as ReturnType<typeof createPlayerEntity>
      player.components.resource.current = 100
      const enemy = createEnemyEntity(99, 'ashenReaver', { x: 0, y: 0.06, z: 5.5 })
      state.entities.set(enemy.id, enemy)

      const events: CombatEvent[] = []
      const used = updateSkills(state, player, { [slot]: true }, 1 / 60, world, (e) => events.push(e))
      assert.equal(used, slot)

      const spec = CLASS_DEFINITIONS[classId].skills[slot]
      assert.ok(player.combat.activeCast, `Expected activeCast for ${spec.id}`)
      assert.equal(player.combat.activeCast.skillId, spec.id)
      assert.equal(player.combat.activeCast.duration, SKILL_CAST_DURATIONS[spec.id])

      const skillEvt = events.find((e) => e.type === 'skillUsed')
      assert.ok(skillEvt && skillEvt.type === 'skillUsed', `Missing skillUsed event for ${spec.id}`)
      assert.ok(!seenAudio.has(skillEvt.audioCue), `Duplicate skill audioCue "${skillEvt.audioCue}" on ${spec.id}`)
      seenAudio.add(skillEvt.audioCue)

      // Exact target alignment check for eclipseNova & ruinSlam
      assert.equal(typeof skillEvt.targetX, 'number')
      assert.equal(typeof skillEvt.targetZ, 'number')
      if (spec.id === 'eclipseNova') {
        assert.ok(Math.abs((skillEvt.targetZ ?? 0) - 5.5) < 0.01, 'eclipseNova VFX must lock onto exact aimed enemy Z')
      }
      if (spec.id === 'ruinSlam') {
        assert.equal(skillEvt.targetX, player.components.transform.position.x)
        assert.equal(skillEvt.targetZ, player.components.transform.position.z)
        assert.equal(skillEvt.radius, spec.radius)
      }
    }
  }

  // Ultimate awakening unique cue & cast tracking
  const ultState = createGameState('barbarian')
  const ultPlayer = ultState.entities.get(ultState.playerId) as ReturnType<typeof createPlayerEntity>
  ultPlayer.combat.ultimate.charge = 100
  const ultEvents: CombatEvent[] = []
  assert.equal(updateUltimate(ultState, ultPlayer, true, 1 / 60, (e) => ultEvents.push(e)), true)
  const ultEvt = ultEvents.find((e) => e.type === 'ultimateActivated')
  assert.ok(ultEvt && ultEvt.type === 'ultimateActivated')
  assert.equal(ultEvt.audioCue, 'ultimate-awaken')
  assert.equal(ultPlayer.combat.activeCast?.skillId, 'ultimate')
  seenAudio.add(ultEvt.audioCue)

  assert.equal(seenAudio.size, 13, 'All 12 skills + Ultimate must map to 13 unique audio cues')

  // Verify AudioEngine accepts all 13 + combo cues safely headless
  const audio = new AudioEngine()
  for (const cue of seenAudio) {
    audio.play(cue as Parameters<AudioEngine['play']>[0])
  }
  audio.play('attack-swing-combo2')
  audio.play('attack-hit-heavy')
  audio.play('bolt-cast-dh')
  audio.dispose()
})

test('basic melee attacks fire attackActive on exact windup->active frame with true reach and knockback target on hit', () => {
  const world = ARENA_WORLD
  const state = createGameState('barbarian')
  const player = state.entities.get(state.playerId) as ReturnType<typeof createPlayerEntity>
  player.components.transform.position = { x: 0, y: 0.06, z: 0 }
  player.components.transform.rotationY = 0

  const enemy = createEnemyEntity(50, 'ashenReaver', { x: 0, y: 0.06, z: 1.8 })
  state.entities.set(enemy.id, enemy)

  const events: CombatEvent[] = []
  updateBasicAttack(state, player, true, 0.016, (e) => events.push(e), () => 0.99, world)
  assert.equal(events.some((e) => e.type === 'attackStarted'), true)
  assert.equal(events.some((e) => e.type === 'attackActive'), false, 'Slash active must wait until windup completes')

  const zBeforeHit = enemy.components.transform.position.z
  // Advance past 0.1s Stage-1 windup into active frame
  for (let i = 0; i < 8; i += 1) {
    updateBasicAttack(state, player, false, 0.02, (e) => events.push(e), () => 0.99, world)
  }
  const activeEvt = events.find((e) => e.type === 'attackActive')
  assert.ok(activeEvt && activeEvt.type === 'attackActive')
  assert.equal(activeEvt.reach, 2.45)
  assert.equal(events.some((e) => e.type === 'attackHit'), true)
  assert.ok(enemy.components.transform.position.z > zBeforeHit + 0.12, 'Melee hit should physically knock enemy back')
})

test('52-bone GlbCharacterController produces distinct skeletal poses across sunderCleave, ruinSlam, caltropSnare & ultimate', () => {
  const poseFor = (skillId: string, progress: number) => {
    const { root, bones } = buildMockHumanoidRig()
    const ctrl = new GlbCharacterController(root, [])
    ctrl.update(0.1, 'skill', 0, {
      elapsedTime: 1,
      speedFactor: 0,
      classId: 'barbarian',
      activeSkillId: skillId,
      activeSkillProgress: progress,
      anySkillTimer: 0.25,
    })
    return {
      hipY: bones.Hips.position.y,
      hipYaw: bones.Hips.rotation.y,
      chestX: bones.Chest.rotation.x,
      rArmX: bones.RightUpperArm.rotation.x,
      rArmZ: bones.RightUpperArm.rotation.z,
    }
  }

  const cleave = poseFor('sunderCleave', 0.45)
  const slamRise = poseFor('ruinSlam', 0.3)
  const snare = poseFor('caltropSnare', 0.5)
  const ult = poseFor('ultimate', 0.5)

  assert.ok(cleave.hipYaw > 2.5, `sunderCleave should execute full spin, got yaw=${cleave.hipYaw}`)
  assert.ok(slamRise.hipY > 1.45, `ruinSlam should leap upward during windup, got hipY=${slamRise.hipY}`)
  assert.ok(snare.hipY < 0.95, `caltropSnare should drop into agile low crouch, got hipY=${snare.hipY}`)
  assert.ok(ult.hipY > 1.55 && ult.rArmZ < -0.7, `ultimate should levitate with arms spread wide`)
})
