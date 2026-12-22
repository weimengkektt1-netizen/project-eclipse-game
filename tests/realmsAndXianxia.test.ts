import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Mesh, MeshStandardMaterial, Group, Scene } from 'three'
import {
  CULTIVATION_REALMS,
  didRealmAdvance,
  getCultivationRealm,
} from '../src/game/progression/realms'
import {
  applyWangLinClassTint,
  getWangLinHairMode,
  setWangLinHairMode,
} from '../src/game/visuals/glbCharacterRuntime'
import { createBossPresentation, updateBossPresentation } from '../src/game/combat/createBossPresentation'
import { createAshenWardenEntity } from '../src/game/simulation/ashenWarden'
import { CLASS_DEFINITIONS, PLAYER_CLASS_IDS, SKILL_SLOTS } from '../src/game/simulation/classes'
import { ULTIMATE_DEFINITIONS } from '../src/game/combat/ultimateSystem'
import { ITEM_BASES, LEGENDARY_NAMES } from '../src/game/loot/items'
import { CombatVfxSystem } from '../src/game/visuals/combatVfx'
import { SanctumCampPresentation } from '../src/game/visuals/sanctumCamp'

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

test('WangLin transmog tinting and instant White/Ink hair toggle cleanly transform and restore materials', () => {
  const root = new Group()
  const hairMat = new MeshStandardMaterial({ name: 'Locks', color: 0x121216 })
  const robeMat = new MeshStandardMaterial({ name: 'Brocade', color: 0x222530 })
  const hair = new Mesh(new BoxGeometry(1, 1, 1), hairMat)
  hair.name = 'Silk hair'
  const robe = new Mesh(new BoxGeometry(1, 1, 1), robeMat)
  robe.name = 'Court robes'
  root.add(hair, robe)

  setWangLinHairMode('auto')
  applyWangLinClassTint(root, 'barbarian', 'solarPaladin')
  assert.notEqual((hair.material as MeshStandardMaterial).color.getHex(), 0x121216)

  applyWangLinClassTint(root, 'barbarian', 'default')
  assert.equal((hair.material as MeshStandardMaterial).color.getHex(), 0x121216)
  assert.equal((robe.material as MeshStandardMaterial).color.getHex(), 0x222530)

  setWangLinHairMode('white')
  assert.equal(getWangLinHairMode(), 'white')
  applyWangLinClassTint(root, 'barbarian', 'default')
  assert.equal((hair.material as MeshStandardMaterial).color.getHex(), 0xf5f9ff)

  setWangLinHairMode('ink')
  applyWangLinClassTint(root, 'barbarian', 'solarPaladin')
  assert.equal((hair.material as MeshStandardMaterial).color.getHex(), 0x121216)
  setWangLinHairMode('auto')
})

test('Xianxia classes, skills, ultimates, loot, Sanctuary camp & Ancient God Seal VFX construct cleanly', () => {
  assert.ok(ITEM_BASES.every((b) => /[\u4e00-\u9fa5]/.test(b.name)), 'All item bases should be localized Xianxia Chinese')
  assert.ok(LEGENDARY_NAMES.weapon.every((n) => /[\u4e00-\u9fa5]/.test(n)))

  for (const cid of PLAYER_CLASS_IDS) {
    const def = CLASS_DEFINITIONS[cid]
    assert.ok(/[\u4e00-\u9fa5]/.test(def.name), `Class ${cid} name should be Chinese`)
    assert.ok(/[\u4e00-\u9fa5]/.test(def.resource.label), `Class ${cid} resource should be Chinese`)
    assert.ok(/[\u4e00-\u9fa5]/.test(ULTIMATE_DEFINITIONS[cid].zhName))
    for (const slot of SKILL_SLOTS) {
      assert.ok(/[\u4e00-\u9fa5]/.test(def.skills[slot].name), `Skill ${slot} should be Chinese`)
    }
  }

  const boss = createAshenWardenEntity(99, { x: 0, z: -8 })
  const pres = createBossPresentation('ashenWarden')
  const wheel = pres.torso.getObjectByName('boss-demon-halo-wheel')
  assert.ok(wheel, 'Expected Ancient Demon Back Halo Wheel on Boss')
  updateBossPresentation(pres, boss, 1.5)
  assert.ok(wheel.rotation.z > 0.4)

  const scene = new Scene()
  const vfx = new CombatVfxSystem(scene)
  vfx.spawnSkyBladeBarrage(0, 0)
  vfx.spawnAncientGodSeal(0, 0)
  vfx.update(0.16)
  vfx.dispose()

  const camp = new SanctumCampPresentation(scene)
  camp.update(1.2, true, true)
  camp.dispose()
})
