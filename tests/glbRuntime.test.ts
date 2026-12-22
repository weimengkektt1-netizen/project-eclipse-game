import test from 'node:test'
import assert from 'node:assert/strict'
import { AnimationClip, Bone, Group, NumberKeyframeTrack } from 'three'
import {
  findRightHandSocketBone,
  GlbCharacterController,
  resolveGlbClipMap,
} from '../src/game/visuals/glbCharacterRuntime'
import {
  clearCustomHeroGlbOverride,
  getCustomHeroGlbOverride,
  getHeroGlbUrl,
  loadGlbFromArrayBuffer,
  loadOptionalGlbModel,
  setCustomHeroGlbOverride,
  subscribeHeroGlbOverride,
} from '../src/game/visuals/glbLoader'

function makeClip(name: string): AnimationClip {
  const track = new NumberKeyframeTrack('.position[y]', [0, 0.5], [0, 0.1])
  return new AnimationClip(name, 0.5, [track])
}

test('resolveGlbClipMap maps Tripo3D, Meshy, Mixamo, and Blender clip names into gameplay states', () => {
  const clips = [
    makeClip('mixamorig|Standing_Idle'),
    makeClip('Running_Forward'),
    makeClip('GreatSword_Slash_01'),
    makeClip('Magic_Cast_Spin'),
    makeClip('Forward_Roll_Dodge'),
    makeClip('Sword_Block_Idle'),
    makeClip('Character_Death_Fall'),
  ]
  const map = resolveGlbClipMap(clips)
  assert.equal(map.idle?.name, 'mixamorig|Standing_Idle')
  assert.equal(map.run?.name, 'Running_Forward')
  assert.equal(map.attack?.name, 'GreatSword_Slash_01')
  assert.equal(map.skill?.name, 'Magic_Cast_Spin')
  assert.equal(map.dodge?.name, 'Forward_Roll_Dodge')
  assert.equal(map.guard?.name, 'Sword_Block_Idle')
  assert.equal(map.death?.name, 'Character_Death_Fall')

  // Generic single-clip fallback binds to idle
  const generic = resolveGlbClipMap([makeClip('ArmatureAction')])
  assert.equal(generic.idle?.name, 'ArmatureAction')
})

test('findRightHandSocketBone locates Mixamo, Humanoid, and Tripo/Meshy right-hand bones', () => {
  for (const boneName of ['mixamorigRightHand', 'RightHand', 'hand_r', 'Bip01_R_Hand']) {
    const root = new Group()
    const spine = new Bone()
    spine.name = 'Spine'
    const hand = new Bone()
    hand.name = boneName
    spine.add(hand)
    root.add(spine)

    const found = findRightHandSocketBone(root)
    assert.equal(found, hand, `Expected to locate bone "${boneName}"`)
  }
})

test('GlbCharacterController drives AnimationMixer transitions and graceful fallbacks cleanly', () => {
  const root = new Group()
  const hand = new Bone()
  hand.name = 'mixamorigRightHand'
  root.add(hand)

  const controller = new GlbCharacterController(root, [
    makeClip('Idle_Loop'),
    makeClip('Run_Cycle'),
    makeClip('Sword_Attack'),
  ])
  assert.equal(controller.clipCount, 3)
  assert.equal(controller.handBone, hand)
  assert.equal(controller.getState(), 'idle')

  controller.update(0.016, 'run', 0.9)
  assert.equal(controller.getState(), 'run')

  // Skill falls back gracefully to attack when no dedicated skill clip exists
  controller.update(0.016, 'skill', 0)
  assert.equal(controller.getState(), 'attack')

  // Dodge falls back gracefully to run when no dedicated dodge clip exists
  controller.update(0.016, 'dodge', 1)
  assert.equal(controller.getState(), 'run')

  controller.dispose()
})

test('GLB override store notifies subscribers and headless loaders fail safely', async () => {
  assert.ok(getHeroGlbUrl('barbarian').endsWith('models/hero-barbarian.glb'))
  assert.ok(getHeroGlbUrl('wizard').endsWith('models/hero-wizard.glb'))
  assert.ok(getHeroGlbUrl('demonHunter').endsWith('models/hero-demon-hunter.glb'))

  const seen: string[] = []
  const unsub = subscribeHeroGlbOverride((cls) => seen.push(cls))
  const dummy = new ArrayBuffer(16)
  setCustomHeroGlbOverride('barbarian', 'wanglin.glb', dummy)
  assert.equal(getCustomHeroGlbOverride('barbarian')?.name, 'wanglin.glb')
  clearCustomHeroGlbOverride('barbarian')
  assert.equal(getCustomHeroGlbOverride('barbarian'), null)
  unsub()
  assert.deepEqual(seen, ['barbarian', 'barbarian'])

  assert.equal(await loadOptionalGlbModel('/models/missing.glb'), null)
  assert.equal(await loadGlbFromArrayBuffer(dummy), null)
})

test('GlbCharacterController procedurally animates 52-bone Humanoid GLBs (like WangLin.glb) without baked clips', () => {
  const root = new Group()
  const makeBone = (name: string, y = 0) => {
    const b = new Bone()
    b.name = name
    b.position.y = y
    return b
  }
  const hips = makeBone('hips', 1.16)
  const spine = makeBone('spine', 0.12)
  const chest = makeBone('chest', 0.14)
  const rightUpperArm = makeBone('rightUpperArm')
  const rightLowerArm = makeBone('rightLowerArm')
  const rightHand = makeBone('rightHand')
  const leftUpperArm = makeBone('leftUpperArm')
  const rightUpperLeg = makeBone('rightUpperLeg')
  const leftUpperLeg = makeBone('leftUpperLeg')
  hips.add(spine, rightUpperLeg, leftUpperLeg)
  spine.add(chest)
  chest.add(rightUpperArm, leftUpperArm)
  rightUpperArm.add(rightLowerArm)
  rightLowerArm.add(rightHand)
  root.add(hips)

  const ctrl = new GlbCharacterController(root, [])
  assert.equal(ctrl.hasHumanoidRig, true)
  assert.equal(ctrl.handBone, rightHand)
  assert.equal(ctrl.chestBone, chest)

  // Idle -> Run -> Attack -> Guard -> Death all drive humanoid bones cleanly
  ctrl.update(0.05, 'run', 1.0, { elapsedTime: 0.4, speedFactor: 1.0 })
  assert.ok(Math.abs(rightUpperLeg.rotation.x) > 0.05, 'Expected leg stride during run')

  ctrl.update(0.05, 'attack', 0, { elapsedTime: 0.6, attackPhase: 'active', attackProgress: 0.7, attackStage: 1 })
  assert.ok(Math.abs(spine.rotation.y) > 0.05, 'Expected torso twist during sword attack')

  ctrl.update(0.05, 'guard', 0, { elapsedTime: 0.8 })
  assert.ok(rightUpperArm.rotation.x < -0.2, 'Expected raised guard arm')

  ctrl.update(0.1, 'death', 0, { elapsedTime: 1.2, deathElapsed: 0.55 })
  assert.ok(hips.rotation.x > 0.2, 'Expected death collapse pitch')
  ctrl.dispose()
})
