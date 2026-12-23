import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { Scene } from 'three'
import { createPlayer, syncEquipment } from '../src/game/createPlayer.ts'
import { DropPresentation } from '../src/game/loot/createDropPresentation.ts'
import {
  ALL_GEAR_VISUAL_IDS,
  GEAR_VISUAL_SPECS,
  getGearVisualSpec,
  resolveItemVisualId,
} from '../src/game/loot/gearVisuals.ts'
import { ITEM_BASES, LEGENDARY_NAMES } from '../src/game/loot/items.ts'
import type { EquipmentSlot, ItemInstance } from '../src/game/loot/items.ts'
import { getEquipmentArtUrl, getEquipmentIcon } from '../src/game/ui/icons.ts'

function makeItem(id: string, baseId: string, slot: EquipmentSlot, rarity: ItemInstance['rarity'], name: string): ItemInstance {
  return {
    id,
    baseId,
    slot,
    rarity,
    itemLevel: 5,
    name,
    implicit: { stat: slot === 'weapon' ? 'attackPower' : slot === 'armor' ? 'maxHealth' : 'damagePercent', value: 12 },
    affixes: [],
  }
}

const LEGENDARY_ITEMS: ReadonlyArray<{ name: string; slot: EquipmentSlot; baseId: string }> = [
  { name: '斩神古剑', slot: 'weapon', baseId: 'notchedCleaver' },
  { name: '天逆青锋', slot: 'weapon', baseId: 'jadeBambooSword' },
  { name: '古神裂天刃', slot: 'weapon', baseId: 'emberAxe' },
  { name: '星蚀无双剑', slot: 'weapon', baseId: 'starlightGreatsword' },
  { name: '太虚古神袍', slot: 'armor', baseId: 'ashenHauberk' },
  { name: '玄穹镇狱甲', slot: 'armor', baseId: 'gloamPlate' },
  { name: '化神云纹衣', slot: 'armor', baseId: 'bambooCloudRobe' },
  { name: '暗蚀帝君袍', slot: 'armor', baseId: 'frostCrystalMail' },
  { name: '古神三星印', slot: 'amulet', baseId: 'sanctumSigil' },
  { name: '天逆聚灵珠', slot: 'amulet', baseId: 'cinderCharm' },
  { name: '血月修罗佩', slot: 'amulet', baseId: 'bambooSpiritBell' },
  { name: '星穹本源玺', slot: 'amulet', baseId: 'frostLotusTalisman' },
]

test('all 26 Blender-crafted unique gear GLB models and transparent PNG icons exist on disk', () => {
  assert.equal(ALL_GEAR_VISUAL_IDS.length, 26)
  for (const id of ALL_GEAR_VISUAL_IDS) {
    const glbPath = resolve(process.cwd(), 'public', 'models', 'gear', `${id}.glb`)
    const pngPath = resolve(process.cwd(), 'public', 'art', 'gear', `${id}.png`)
    assert.ok(existsSync(glbPath), `Missing Blender GLB model: ${glbPath}`)
    assert.ok(existsSync(pngPath), `Missing Blender PNG icon: ${pngPath}`)
    assert.ok(statSync(glbPath).size > 5_000, `GLB model unexpectedly tiny: ${id}.glb`)
    assert.ok(statSync(pngPath).size > 5_000, `PNG icon unexpectedly tiny: ${id}.png`)
    const spec = getGearVisualSpec(id)
    assert.ok(spec.zhStyleLabel.length > 0, `Missing zhStyleLabel for ${id}`)
  }
})

test('all 14 base items and 12 legendaries resolve to 26 strictly unique non-repeating GearVisualIds', () => {
  assert.equal(ITEM_BASES.length, 14)
  const resolved = new Set<string>()

  for (const base of ITEM_BASES) {
    const visualId = resolveItemVisualId({
      baseId: base.id,
      slot: base.slot,
      rarity: 'rare',
      name: base.name,
    })
    assert.equal(visualId, base.id)
    assert.ok(!resolved.has(visualId), `Duplicate base visualId: ${visualId}`)
    resolved.add(visualId)
  }

  for (const slot of ['weapon', 'armor', 'amulet'] as const) {
    for (const legName of LEGENDARY_NAMES[slot]) {
      const visualId = resolveItemVisualId({
        baseId: ITEM_BASES.find((b) => b.slot === slot)!.id,
        slot,
        rarity: 'legendary',
        name: `${legName} +5`,
      })
      assert.ok(visualId.startsWith('leg_'), `Legendary ${legName} should map to unique leg_* visual, got ${visualId}`)
      assert.ok(!resolved.has(visualId), `Duplicate legendary visualId: ${visualId}`)
      resolved.add(visualId)
    }
  }

  assert.equal(resolved.size, 26, 'Expected 26 strictly unique gear visuals with zero duplicates')
  assert.equal(Object.keys(GEAR_VISUAL_SPECS).length, 26)
})

test('getEquipmentArtUrl and getEquipmentIcon render unique Blender PNG icons per item', () => {
  const jadeSword = makeItem('item-jade-1', 'jadeBambooSword', 'weapon', 'rare', '翠岚青锋')
  const godslayer = makeItem('item-leg-1', 'jadeBambooSword', 'weapon', 'legendary', '斩神古剑 +3')

  assert.match(getEquipmentArtUrl(jadeSword), /art\/gear\/jadeBambooSword\.png$/)
  assert.match(getEquipmentArtUrl(godslayer), /art\/gear\/leg_godslayer\.png$/)
  assert.match(getEquipmentIcon(godslayer, 48), /is-gear-render/)
  assert.match(getEquipmentIcon(godslayer, 48), /art\/gear\/leg_godslayer\.png/)
  assert.match(getEquipmentArtUrl('weapon'), /art\/eq-weapon\.jpg$/)
})

test('syncEquipment tracks unique equipped weapon/armor/amulet visual IDs and DropPresentation mounts cleanly', () => {
  const player = createPlayer('barbarian')
  const weapon = makeItem('w1', 'soulReaperHalberd', 'weapon', 'rare', '幽冥镇魂戟')
  const armor = makeItem('a1', 'frostCrystalMail', 'armor', 'magic', '玄冰霜鳞甲')
  const amulet = makeItem('m1', 'sanctumSigil', 'amulet', 'legendary', '古神三星印')

  syncEquipment(player, { weapon, armor, amulet })
  assert.equal(player.rig.equippedWeaponVisualId, 'soulReaperHalberd')
  assert.equal(player.rig.equippedArmorVisualId, 'frostCrystalMail')
  assert.equal(player.rig.equippedAmuletVisualId, 'leg_ancientThreeStar')

  syncEquipment(player, { weapon: null, armor: null, amulet: null })
  assert.equal(player.rig.equippedWeaponVisualId, null)
  assert.equal(player.rig.equippedArmorVisualId, null)
  assert.equal(player.rig.equippedAmuletVisualId, null)

  const scene = new Scene()
  const dropSys = new DropPresentation(scene)
  dropSys.update(
    [
      {
        id: 1,
        item: amulet,
        x: 2.5,
        z: -1.5,
        spawnTime: 0,
      },
    ],
    1.2,
  )
  assert.equal(scene.children.length, 1)
  dropSys.update([], 2.4)
  assert.equal(scene.children.length, 0)
  dropSys.dispose()
})
