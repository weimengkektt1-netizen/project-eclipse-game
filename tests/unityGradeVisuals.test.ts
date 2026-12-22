import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, Scene, Vector3 } from 'three'
import { createPlayer } from '../src/game/createPlayer'
import { createCinematicPostPass } from '../src/game/visuals/cinematicPostPass'
import { createFireFlameShaderMaterial, createGodRayShaderMaterial } from '../src/game/visuals/shaderVfx'
import { loadOptionalGlbModel } from '../src/game/visuals/glbLoader'
import { createEnemyPresentation } from '../src/game/combat/createEnemyPresentation'
import { createEnvironment } from '../src/game/createEnvironment'
import { ARENA_WORLD } from '../src/game/world'
import type { EnemyType } from '../src/game/simulation/types'

test('Unity-URP CinematicPostPass updates resolution, blood-moon grading, and chromatic aberration decay cleanly', () => {
  const post = createCinematicPostPass(1280, 720)
  assert.equal(post.pass.uniforms.uResolution.value.x, 1280)
  assert.equal(post.pass.uniforms.uResolution.value.y, 720)
  assert.equal(post.pass.uniforms.uChroma.value, 0)
  assert.equal(post.pass.uniforms.uBloodMoon.value, 0)

  post.setResolution(844, 390)
  assert.equal(post.pass.uniforms.uResolution.value.x, 844)
  assert.equal(post.pass.uniforms.uResolution.value.y, 390)

  post.setBloodMoon(true)
  assert.equal(post.pass.uniforms.uBloodMoon.value, 1)

  post.triggerChromaKick(0.014)
  assert.equal(post.pass.uniforms.uChroma.value, 0.014)
  post.update(0.1)
  assert.ok(post.pass.uniforms.uChroma.value < 0.014 && post.pass.uniforms.uChroma.value > 0)
  post.update(1.0)
  assert.equal(post.pass.uniforms.uChroma.value, 0)
})

test('GLSL Fire Flame shader & Fresnel God-Ray shader initialize uniforms cleanly', () => {
  const fire = createFireFlameShaderMaterial(0xfff4c2, 0xff7824, 0xb81e12)
  assert.ok('uTime' in fire.uniforms)
  assert.ok('uCore' in fire.uniforms)
  assert.ok('uMid' in fire.uniforms)
  assert.ok('uTip' in fire.uniforms)
  fire.dispose()

  const ray = createGodRayShaderMaterial(0xc6e2ff, 0.085)
  assert.ok('uTime' in ray.uniforms)
  assert.ok('uColor' in ray.uniforms)
  assert.ok('uOpacity' in ray.uniforms)
  ray.dispose()
})

test('Sculpted 3D enemy presentations build cleanly for all 5 archetypes with lofted armor meshes', () => {
  const archetypes: EnemyType[] = [
    'ashenReaver',
    'ashenArcher',
    'ashenStalker',
    'ashenSentinel',
    'ashenReaverElite',
  ]
  for (const kind of archetypes) {
    const presentation = createEnemyPresentation(kind)
    let meshCount = 0
    presentation.body.traverse((obj) => {
      if (obj instanceof Mesh) meshCount += 1
    })
    assert.ok(meshCount >= 10, `Expected rich sculpted geometry for ${kind}, got ${meshCount} meshes`)
    assert.ok(presentation.torso)
    assert.ok(presentation.leftArm && presentation.rightArm)
    assert.ok(presentation.leftLeg && presentation.rightLeg)
  }
})

test('Cathedral environment mounts Rose Window, 4 Guardian Statues, and GLSL fire braziers and animates across atmospheres', () => {
  const scene = new Scene()
  const env = createEnvironment(scene, ARENA_WORLD, 'gloamSanctum')

  assert.ok(scene.getObjectByName('cathedral-rose-window'), 'Rose window must exist in Cathedral')
  const statuesGroup = scene.getObjectByName('cathedral-guardian-statues')
  assert.ok(statuesGroup, 'Guardian statues group must exist')
  assert.equal(statuesGroup.children.length, 4, 'Expected 4 flanking Gothic Guardian Statues')

  let fireCount = 0
  scene.traverse((obj) => {
    if (obj.name === 'brazier-glsl-fire') fireCount += 1
  })
  assert.ok(fireCount >= 8, `Expected GLSL brazier flames, got ${fireCount}`)

  env.setAtmosphere('gloamSanctum', false)
  env.setAtmosphere('gloamSanctum', true)
  env.setAtmosphere('cinderVault', false)
  env.setAtmosphere('eclipseSpire', false)
  env.update(1.5)
  env.dispose()
})

test('Optional lazy GLB loader safely returns null in non-browser headless runtime', async () => {
  const result = await loadOptionalGlbModel('/assets/nonexistent.glb', 2.0)
  assert.equal(result, null)
})

test('Wang Lin Xianxia 3D Hero rigs construct tall 7.5-head silhouettes with 5-bone flowing hair, hair crown, and flying orbiters across all 3 forms', () => {
  for (const classId of ['barbarian', 'wizard', 'demonHunter'] as const) {
    const hero = createPlayer(classId)
    assert.ok(hero.rig.flowingHair, `Expected 5-bone FlowingHair on ${classId}`)
    assert.equal(hero.rig.flowingHair.mesh.skeleton.bones.length, 5)
    assert.ok(hero.root.getObjectByName('wanglin-hair-crown'), `Expected hair crown on ${classId}`)
    assert.ok(hero.rig.orbiters, `Expected flying swords/spirit orbs on ${classId}`)

    hero.root.updateMatrixWorld(true)
    const tipIndex = hero.rig.flowingHair.mesh.geometry.getAttribute('position').count - 1
    const tipBefore = hero.rig.flowingHair.mesh.getVertexPosition(tipIndex, new Vector3())
    hero.rig.flowingHair.animate(1.2, 1.0, true)
    hero.root.updateMatrixWorld(true)
    const tipAfter = hero.rig.flowingHair.mesh.getVertexPosition(tipIndex, new Vector3())
    assert.ok(tipBefore.distanceTo(tipAfter) > 0.05, `Expected FlowingHair tip to stream on sprint/dodge for ${classId}`)
  }
})
