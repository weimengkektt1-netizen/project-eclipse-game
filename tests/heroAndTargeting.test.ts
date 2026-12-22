import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DirectionalLight, PCFShadowMap, Vector3 } from 'three'
import { createPlayer, syncEquipment, animatePlayerProxy } from '../src/game/createPlayer'
import { createInventoryState } from '../src/game/loot/inventory'
import { createGameState, getPlayerEntity, resetGameState, allocateEntityId } from '../src/game/simulation/gameState'
import { createEnemyEntity } from '../src/game/simulation/enemies'
import { cycleLock, findRangedAim, resolveLock } from '../src/game/combat/targeting'
import { disposeObject3D, setMoonShadows } from '../src/game/visuals/sceneResources'

test('Each cloth vertex has normalized weights, a pinned collar and a deforming hem', () => {
  for (const id of ['barbarian', 'wizard', 'demonHunter'] as const) {
    const hero = createPlayer(id)
    const { cloth } = hero.rig.cape
    const skin = cloth.geometry.getAttribute('skinWeight')
    const index = cloth.geometry.getAttribute('skinIndex')
    assert.equal(cloth.skeleton.bones.length, 5)
    for (let i = 0; i < skin.count; i++) {
      assert.ok(Math.abs(skin.getX(i) + skin.getY(i) - 1) < 1e-6)
      assert.ok(index.getY(i) < cloth.skeleton.bones.length)
    }
    hero.root.updateMatrixWorld(true)
    const top = cloth.getVertexPosition(0, new Vector3())
    const hem = cloth.getVertexPosition(skin.count - 1, new Vector3())
    hero.rig.cape.animate(0.95, 1, true)
    hero.root.updateMatrixWorld(true)
    assert.ok(top.distanceTo(cloth.getVertexPosition(0, new Vector3())) < 1e-5)
    assert.ok(hem.distanceTo(cloth.getVertexPosition(skin.count - 1, new Vector3())) > 0.03)
    const player = getPlayerEntity(createGameState(id))
    animatePlayerProxy(hero, { player, speed: 5.4, elapsedTime: 0.2, attackStage: 1, attackPhaseDuration: 0, anySkillTimer: 0 })
    assert.ok(hero.rig.leftLeg.knee.rotation.x + hero.rig.rightLeg.knee.rotation.x > 0.35)
    hero.root.traverse(node => {
      if (!node.isMesh) return
      for (const attr of Object.values(node.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
    })
    assert.ok(cloth.castShadow)
    assert.equal(hero.rig.ultimateAura.castShadow, false)
    let releases = 0
    cloth.skeleton.dispose = () => { releases++ }
    disposeObject3D(hero.root)
    assert.equal(releases, 1)
  }
})

test('Equipment visuals are shared by preview and battle, reused and reversible', () => {
  const hero = createPlayer('wizard')
  const equipment = createInventoryState().equipment
  const cloth = hero.rig.cape.cloth
  const original = cloth.material.color.getHex()
  for (const slot of ['armor', 'weapon', 'amulet'] as const) {
    equipment[slot] = { name: 'Dusk', id: slot, rarity: 'legendary', baseId: 'gloamPlate', slot, itemLevel: 1, implicit: {stat: 'maxHealth', value: 1}, affixes: [] }
  }
  syncEquipment(hero, equipment)
  const layer = hero.rig.regalia
  syncEquipment(hero, equipment)
  assert.equal(hero.rig.regalia, layer)
  assert.ok(hero.rig.cape.scale.x > 1)
  for (const key of ['armor-crest','legendary-weapon','amulet']) assert.equal(hero.root.getObjectByName(key).visible, true)
  syncEquipment(hero, createInventoryState().equipment)
  assert.equal(hero.rig.cape.scale.x, 1)
  assert.equal(cloth.material.color.getHex(), original)
  for (const key of ['armor-crest','legendary-weapon','amulet']) assert.equal(hero.root.getObjectByName(key).visible, false)
})

test('Light budget respects the device, preset and GPU texture limit', () => {
  const light = new DirectionalLight()
  const renderer = { shadowMap: {}, capabilities: { maxTextureSize: 1536 } }
  for (const [quality, touch, size] of [
    ['low',false,0], ['balanced',false,1024], ['balanced',true,0], ['high',true,1024], ['high',false,1536], ['low',true,0],
  ] as const) {
    setMoonShadows(renderer, light, quality, touch)
    assert.equal(light.castShadow, size > 0)
    assert.equal(renderer.shadowMap.enabled, size > 0)
    assert.equal(renderer.shadowMap.type, PCFShadowMap)
    if (size) assert.equal(light.shadow.mapSize.x, size)
  }
})

test('Manual lock overrides auto aim only in range and clears on removal, death and restart', () => {
  const state = createGameState('wizard')
  const player = getPlayerEntity(state)
  const pos = player.components.transform.position
  const spawn = (distance: number) => {
    const enemy = createEnemyEntity(allocateEntityId(state), 'ashenReaver', { x: pos.x, z: pos.z - distance })
    state.entities.set(enemy.id, enemy)
    return enemy
  }
  const close = spawn(1), far = spawn(5), distant = spawn(12)
  cycleLock(state, player)
  assert.equal(state.lockedTargetId, far.id)
  assert.equal(findRangedAim(state, player, 7).target, far)
  assert.equal(findRangedAim(state, player, 2).target, close)
  cycleLock(state, player)
  assert.equal(state.lockedTargetId, close.id)
  close.components.health.isDead = true
  assert.equal(resolveLock(state, player), null)
  cycleLock(state, player)
  state.entities.delete(far.id)
  assert.equal(resolveLock(state, player), null)
  cycleLock(state, player)
  assert.equal(state.lockedTargetId, null)
  distant.components.transform.position.z = pos.z - 4
  cycleLock(state, player)
  assert.equal(state.lockedTargetId, distant.id)
  distant.components.transform.position.z = pos.z - 10
  assert.equal(resolveLock(state, player), null)
  state.lockedTargetId = distant.id
  resetGameState(state)
  assert.equal(state.lockedTargetId, null)
})
