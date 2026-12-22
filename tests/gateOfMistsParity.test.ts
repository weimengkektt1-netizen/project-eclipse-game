import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { WorldPortalSystem } from '../src/game/visuals/worldPortals'
import { DestructibleUrnSystem } from '../src/game/visuals/destructibles'
import { CombatTrailSystem } from '../src/game/visuals/afterimageTrail'
import { CombatVfxSystem } from '../src/game/visuals/combatVfx'
import {
  createLeadingTrailMaterial,
  createPainterlySlashMaterial,
  createPortalVortexMaterial,
  createShockwaveShaderMaterial,
} from '../src/game/visuals/shaderVfx'
import { createPlayer, animatePlayerProxy } from '../src/game/createPlayer'
import { createGameState, getPlayerEntity } from '../src/game/simulation/gameState'
import { AudioEngine } from '../src/game/audio/audioEngine'

test('Gate of Mists 3D Swirling Shader Portals activate, animate uniforms, and detect hero walk-in cleanly', () => {
  const scene = new Scene()
  const portals = new WorldPortalSystem(scene)
  const choices = portals.getChoicePortals()
  assert.equal(choices.length, 2)
  assert.equal(choices[0].id, 'sanctumOath')
  assert.equal(choices[1].id, 'bloodTrial')

  // Inactive portals do not trigger walk-in
  assert.equal(portals.detectCrossroadsWalkIn(choices[0].x, choices[0].z), null)

  portals.setCrossroadsActive(true)
  portals.setExitActive(true)
  portals.update(2.4)
  assert.equal(portals.detectCrossroadsWalkIn(choices[0].x, choices[0].z), 'sanctumOath')
  assert.equal(portals.detectCrossroadsWalkIn(choices[1].x, choices[1].z), 'bloodTrial')
  assert.equal(portals.detectCrossroadsWalkIn(0, 6), null)
  portals.dispose()
})

test('Custom GLSL shaders, Painterly Slash arcs, Shockwaves, Parry Glint, Companion Wisp & Destructible Urns operate cleanly', () => {
  const scene = new Scene()

  // Verify all 4 custom GLSL shaders instantiate with expected uniforms
  const vortex = createPortalVortexMaterial(0x3ef0cc, 0x104c5a)
  const trail = createLeadingTrailMaterial(0xffa642)
  const slash = createPainterlySlashMaterial(0xff8a30)
  const shock = createShockwaveShaderMaterial(0x6ce0ff)
  assert.ok('uTime' in vortex.uniforms)
  assert.ok('uTime' in trail.uniforms)
  assert.ok('uProgress' in slash.uniforms)
  assert.ok('uProgress' in shock.uniforms)
  vortex.dispose()
  trail.dispose()
  slash.dispose()
  shock.dispose()

  // Painterly GLSL blade arcs & shockwave + parry glint
  const trails = new CombatTrailSystem(scene)
  trails.spawnBladeArc(0, 0, 0, 0.5, 2.1, 0xff7a24, 3)
  trails.update(0.12)
  trails.update(0.5)
  trails.dispose()

  const vfx = new CombatVfxSystem(scene)
  vfx.spawnShockwave(0, 0, 0xffd24d, 3.2, 0.36)
  vfx.spawnParryGlint(0, 1.8, -4, 0xffe47a)
  vfx.update(0.18)
  vfx.update(0.5)
  vfx.dispose()

  // Hero Companion Spirit Wisp attaches & animates
  const game = createGameState('barbarian')
  const hero = getPlayerEntity(game)
  const proxy = createPlayer('barbarian')
  assert.ok(proxy.rig.companionWisp)
  animatePlayerProxy(proxy, {
    player: hero,
    speed: 2.5,
    elapsedTime: 1.8,
    attackStage: 1,
    attackPhaseDuration: 0.2,
    anySkillTimer: 0,
  })

  // Destructible Relic Urns smash cleanly and reset across dungeons
  const urns = new DestructibleUrnSystem(scene, 'gloamSanctum')
  const initialCount = urns.getIntactCount()
  assert.equal(initialCount, 8)
  const smashed = urns.smashInRadius(-5.4, 8.8, 1.5)
  assert.equal(smashed.length, 1)
  assert.equal(urns.getIntactCount(), 7)
  // Re-smashing same spot yields 0
  assert.equal(urns.smashInRadius(-5.4, 8.8, 1.5).length, 0)
  urns.reset('cinderVault')
  assert.equal(urns.getIntactCount(), 6)
  urns.dispose()

  const audio = new AudioEngine()
  audio.play('parry-glint')
  audio.play('urn-break')
  audio.dispose()
})
