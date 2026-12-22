import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Mesh, MeshStandardMaterial, Group } from 'three'
import {
  CULTIVATION_REALMS,
  didRealmAdvance,
  getCultivationRealm,
} from '../src/game/progression/realms'
import { applyWangLinClassTint } from '../src/game/visuals/glbCharacterRuntime'
import { createBossPresentation, updateBossPresentation } from '../src/game/combat/createBossPresentation'
import { createAshenWardenEntity } from '../src/game/simulation/ashenWarden'
import { ITEM_BASES, LEGENDARY_NAMES } from '../src/game/loot/items'

test('Cultivation Realms progress cleanly from Qi Condensation to Ancient God and detect realm breakthroughs', () => {
  assert.equal(CULTIVATION_REALMS.length, 8)
  assert.equal(getCultivationRealm(1).name, '炼气期')
  assert.equal(getCultivationRealm(2).name, '筑基期')
  assert.equal(getCultivationRealm(3).name, '结丹期')
  assert.equal(getCultivationRealm(4).name, '元婴期')
  assert.equal(getCultivationRealm(6).name, '化神期')
  assert.equal(getCultivationRealm(13).name, '古神之境')

  assert.equal(didRealmAdvance(4, 5), null)
  assert.equal(didRealmAdvance(5, 6)?.name, '化神期')
  assert.equal(didRealmAdvance(12, 13)?.name, '古神之境')
})

test('WangLin transmog tinting transforms hair/robes and cleanly restores original base colors on default', () => {
  const root = new Group()
  const hairMat = new MeshStandardMaterial({ name: 'Locks', color: 0x121216 })
  const robeMat = new MeshStandardMaterial({ name: 'Brocade', color: 0x222530 })
  const hair = new Mesh(new BoxGeometry(1, 1, 1), hairMat)
  hair.name = 'Silk hair'
  const robe = new Mesh(new BoxGeometry(1, 1, 1), robeMat)
  robe.name = 'Court robes'
  root.add(hair, robe)

  applyWangLinClassTint(root, 'barbarian', 'solarPaladin')
  assert.notEqual((hair.material as MeshStandardMaterial).color.getHex(), 0x121216)

  applyWangLinClassTint(root, 'barbarian', 'default')
  assert.equal((hair.material as MeshStandardMaterial).color.getHex(), 0x121216)
  assert.equal((robe.material as MeshStandardMaterial).color.getHex(), 0x222530)
})

test('Xianxia loot localization & Boss Demon Halo Wheel construct and animate cleanly', () => {
  assert.ok(ITEM_BASES.every((b) => /[\u4e00-\u9fa5]/.test(b.name)), 'All item bases should be localized Xianxia Chinese')
  assert.ok(LEGENDARY_NAMES.weapon.every((n) => /[\u4e00-\u9fa5]/.test(n)))

  const boss = createAshenWardenEntity(99, { x: 0, z: -8 })
  const pres = createBossPresentation('ashenWarden')
  const wheel = pres.torso.getObjectByName('boss-demon-halo-wheel')
  assert.ok(wheel, 'Expected Ancient Demon Back Halo Wheel on Boss')
  updateBossPresentation(pres, boss, 1.5)
  assert.ok(wheel.rotation.z > 0.4)
})
