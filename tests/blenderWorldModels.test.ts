import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three'
import { createBossPresentation } from '../src/game/combat/createBossPresentation.ts'
import { createEnemyPresentation } from '../src/game/combat/createEnemyPresentation.ts'
import {
  ALL_BOSS_MODEL_IDS,
  ALL_ENEMY_MODEL_IDS,
  ALL_WORLD_PROP_IDS,
  mountArticulatedBlenderParts,
} from '../src/game/visuals/worldModelCache.ts'

function readGlbJsonChunk(filepath: string): { nodes?: Array<{ name?: string }> } {
  const buf = readFileSync(filepath)
  assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `Invalid GLB header in ${filepath}`)
  const chunkLen = buf.readUInt32LE(12)
  const chunkType = buf.subarray(16, 20).toString('ascii')
  assert.equal(chunkType, 'JSON', `First GLB chunk must be JSON in ${filepath}`)
  return JSON.parse(buf.subarray(20, 20 + chunkLen).toString('utf8')) as { nodes?: Array<{ name?: string }> }
}

test('all 5 articulated Blender enemy GLB models exist on disk with valid articulated pivot nodes', () => {
  assert.equal(ALL_ENEMY_MODEL_IDS.length, 5)
  for (const id of ALL_ENEMY_MODEL_IDS) {
    const file = resolve(process.cwd(), 'public', 'models', 'enemies', `${id}.glb`)
    assert.ok(existsSync(file), `Missing Blender enemy GLB: ${file}`)
    assert.ok(statSync(file).size > 20_000, `Enemy GLB too small: ${id}.glb`)
    const json = readGlbJsonChunk(file)
    const names = new Set((json.nodes ?? []).map((n) => n.name))
    for (const part of ['torso', 'leftLeg', 'rightLeg', 'leftArm', 'rightArm']) {
      assert.ok(names.has(part), `Enemy ${id}.glb missing articulated node "${part}"`)
    }
  }
})

test('all 3 articulated Blender boss GLB models exist on disk with valid articulated pivot nodes', () => {
  assert.equal(ALL_BOSS_MODEL_IDS.length, 3)
  for (const id of ALL_BOSS_MODEL_IDS) {
    const file = resolve(process.cwd(), 'public', 'models', 'bosses', `${id}.glb`)
    assert.ok(existsSync(file), `Missing Blender boss GLB: ${file}`)
    assert.ok(statSync(file).size > 40_000, `Boss GLB too small: ${id}.glb`)
    const json = readGlbJsonChunk(file)
    const names = new Set((json.nodes ?? []).map((n) => n.name))
    for (const part of ['torso', 'leftArm', 'rightArm']) {
      assert.ok(names.has(part), `Boss ${id}.glb missing articulated node "${part}"`)
    }
    if (id === 'moltenColossus' || id === 'astralHierophant') {
      assert.ok(names.has('orbit'), `Boss ${id}.glb missing articulated node "orbit"`)
    }
  }
})

test('all 19 sculpted Blender world prop, shrine, camp & biome landmark GLB models exist on disk', () => {
  assert.equal(ALL_WORLD_PROP_IDS.length, 19)
  for (const id of ALL_WORLD_PROP_IDS) {
    const file = resolve(process.cwd(), 'public', 'models', 'props', `${id}.glb`)
    assert.ok(existsSync(file), `Missing Blender prop GLB: ${file}`)
    assert.ok(statSync(file).size > 10_000, `Prop GLB too small: ${id}.glb`)
    const json = readGlbJsonChunk(file)
    assert.ok((json.nodes?.length ?? 0) >= 3, `Prop ${id}.glb should contain sculpted multi-part geometry`)
  }
})

test('mountArticulatedBlenderParts swaps sculpted limbs into enemy & boss rigs and drives emissive flash/slow', () => {
  const enemy = createEnemyPresentation('ashenArcher')
  const boss = createBossPresentation('ashenWarden')

  const makeMockGlb = () => {
    const root = new Group()
    for (const part of ['torso', 'leftLeg', 'rightLeg', 'leftArm', 'rightArm']) {
      const g = new Group()
      g.name = part
      const mesh = new Mesh(
        new BoxGeometry(0.2, 0.2, 0.2),
        new MeshStandardMaterial({ color: 0x223344, emissive: 0x111111, emissiveIntensity: 0.2 }),
      )
      g.add(mesh)
      root.add(g)
    }
    return root
  }

  const enemyRig = mountArticulatedBlenderParts(makeMockGlb(), {
    torso: enemy.torso,
    leftLeg: enemy.leftLeg,
    rightLeg: enemy.rightLeg,
    leftArm: enemy.leftArm,
    rightArm: enemy.rightArm,
    preserve: enemy.cape ? new Set([enemy.cape]) : undefined,
  })
  assert.equal(enemyRig.materials.length, 5)
  assert.ok(enemy.cape?.visible === true, 'Animated Mantle cape should remain visible')
  enemyRig.setOverlayState(0x3b8ec4, 0, false)
  assert.equal(enemyRig.materials[0].material.emissive.getHex(), 0x3b8ec4)
  enemyRig.setOverlayState(null, 1.0, false)
  assert.equal(enemyRig.materials[0].material.emissive.getHex(), 0xffe7b8)

  const bossRig = mountArticulatedBlenderParts(makeMockGlb(), {
    torso: boss.torso,
    leftLeg: boss.leftLeg,
    rightLeg: boss.rightLeg,
    leftArm: boss.leftArm,
    rightArm: boss.rightArm,
    preserve: boss.cape ? new Set([boss.cape]) : undefined,
  })
  assert.equal(bossRig.materials.length, 5)
  bossRig.setOverlayState(0xc8391f, 0, true)
  assert.equal(bossRig.materials[0].material.emissive.getHex(), 0xc8391f)
})
