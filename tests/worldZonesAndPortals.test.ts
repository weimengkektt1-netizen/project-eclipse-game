import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Scene } from 'three'
import { DUNGEON_IDS, getDungeonRoute } from '../src/game/dungeon/dungeonRoutes'
import { DUNGEON_BOUNDS, isPointWalkable, worldForDungeon } from '../src/game/dungeon/terrain'
import {
  detectZonePortalProximity,
  getZoneLevelDifficultyTag,
  getZoneTransferPortals,
} from '../src/game/dungeon/zonePortals'
import {
  createZoneRespawnState,
  updateZoneRespawns,
} from '../src/game/dungeon/zoneRespawnSystem'
import { createDungeonState } from '../src/game/dungeon/dungeonState'
import { createGameState } from '../src/game/simulation/gameState'
import { createSeededRandom } from '../src/game/loot/random'
import { createRosterState } from '../src/game/profile/profile'
import { createSaveEnvelope, parseSave } from '../src/game/persistence/saveSchema'
import { createRouteStage } from '../src/game/visuals/routeStage'
import { ZoneTransferPortalSystem } from '../src/game/visuals/zoneTransferPortals'
import type { DungeonId } from '../src/game/dungeon/types'

test('Six Xianxia World Maps define strictly ascending fixed levels, distinct biomes, and large walkable terrain', () => {
  assert.equal(DUNGEON_IDS.length, 6)
  const seenBiomes = new Set<string>()
  let prevLevel = 0
  for (const id of DUNGEON_IDS) {
    const route = getDungeonRoute(id)
    assert.ok(route.fixedLevel > prevLevel, `${id} fixedLevel should ascend strictly`)
    prevLevel = route.fixedLevel
    assert.ok(!seenBiomes.has(route.biome), `${id} should have a distinct biome`)
    seenBiomes.add(route.biome)

    for (const pt of route.ambientSpawnPoints) {
      assert.equal(
        isPointWalkable(id, pt.x, pt.z, 0.8),
        true,
        `Ambient spawn point ${id}/${pt.areaName} (${pt.x}, ${pt.z}) must lie on walkable terrain`,
      )
    }
  }

  // Verify the 3 new expansive maps are significantly larger than the starter sanctum
  const b = DUNGEON_BOUNDS.bambooMists
  const f = DUNGEON_BOUNDS.frostAbyss
  const a = DUNGEON_BOUNDS.ancientTomb
  assert.ok(b.maxX - b.minX >= 44 && b.maxZ - b.minZ >= 52)
  assert.ok(f.maxX - f.minX >= 46 && f.maxZ - f.minZ >= 56)
  assert.ok(a.maxX - a.minX >= 52 && a.maxZ - a.minZ >= 62)
})

test('Cross-Zone World Transfer Portals sit on walkable ground and form a strongly connected 6-map graph', () => {
  const visited = new Set<DungeonId>(['gloamSanctum'])
  const queue: DungeonId[] = ['gloamSanctum']

  while (queue.length > 0) {
    const cur = queue.shift()!
    const portals = getZoneTransferPortals(cur)
    assert.ok(portals.length >= 2, `${cur} should have at least 2 transfer portals`)
    for (const p of portals) {
      assert.equal(
        isPointWalkable(cur, p.x, p.z, 0.5),
        true,
        `Portal ${p.id} at (${p.x}, ${p.z}) in ${cur} must sit on walkable terrain`,
      )
      assert.equal(detectZonePortalProximity(cur, p.x, p.z)?.id, p.id)
      if (!visited.has(p.targetDungeon)) {
        visited.add(p.targetDungeon)
        queue.push(p.targetDungeon)
      }
    }
  }

  assert.equal(visited.size, DUNGEON_IDS.length, 'Every map must be reachable through 3D world portals')
  assert.equal(getZoneLevelDifficultyTag(1, 'ancientTomb').tone, 'danger')
  assert.equal(getZoneLevelDifficultyTag(12, 'gloamSanctum').tone, 'easy')
  assert.equal(getZoneLevelDifficultyTag(3, 'bambooMists').tone, 'matched')
})

test('Periodic random monster respawn system spawns fixed-level packs at intervals and respects max cap & gates', () => {
  const game = createGameState('barbarian')
  const dungeon = createDungeonState('bambooMists', false)
  const respawn = createZoneRespawnState()
  const rng = createSeededRandom(7788)

  // Before initial timer expires, nothing spawns
  assert.equal(updateZoneRespawns(game, dungeon, respawn, rng, 1.0), null)

  // Crossing initial delay spawns a pack in an open clearing with z >= 1.2 (since combatGate is closed)
  const evt1 = updateZoneRespawns(game, dungeon, respawn, rng, 3.0)
  assert.ok(evt1, 'Expected first ambient pack respawn')
  assert.equal(evt1.zoneLevel, 3)
  assert.ok(evt1.spawnedIds.length >= 2)
  assert.ok(evt1.z >= 1.2, 'Spawn must respect closed combatGate')
  assert.equal(respawn.ambientEnemyIds.length, evt1.spawnedIds.length)

  // Repeated intervals populate up to maxAmbientMonsters and stop cleanly at cap
  const maxCap = getDungeonRoute('bambooMists').maxAmbientMonsters
  for (let i = 0; i < 12; i += 1) {
    updateZoneRespawns(game, dungeon, respawn, rng, 12)
  }
  assert.ok(respawn.ambientEnemyIds.length <= maxCap)
  assert.equal(respawn.ambientEnemyIds.length, maxCap)
})

test('All 5 non-cathedral 3D biomes, ZoneTransferPortalSystem, and Save Schema work cleanly for all 6 maps', () => {
  const scene = new Scene()
  const nonCathedral: ReadonlyArray<Exclude<DungeonId, 'gloamSanctum'>> = [
    'bambooMists',
    'cinderVault',
    'frostAbyss',
    'eclipseSpire',
    'ancientTomb',
  ]
  for (const id of nonCathedral) {
    const root = new Group()
    const stage = createRouteStage(scene, root, id, worldForDungeon(id))
    stage.setAtmosphere(id, false)
    stage.update(1.25)

    // Save schema round-trips every new DungeonId cleanly
    const roster = createRosterState('barbarian', id)
    const parsed = parseSave(createSaveEnvelope(roster))
    assert.equal(parsed.ok, true)
    if (parsed.ok) assert.equal(parsed.roster.selectedDungeon, id)
  }

  const portalSys = new ZoneTransferPortalSystem(scene, 'gloamSanctum')
  assert.equal(portalSys.getActivePortals().length, 2)
  portalSys.rebuildForDungeon('bambooMists')
  assert.equal(portalSys.getActivePortals().length, 3)
  portalSys.update(2.0, 'bamboo-to-frost', 0.5)
  portalSys.dispose()
})
