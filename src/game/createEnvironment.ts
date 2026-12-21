import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  Scene,
  StaticDrawUsage,
  TorusGeometry,
} from 'three'
import type { ArenaObstacle, ArenaWorld } from './world'
import { BLOOD_MOON_MODIFIER, getDungeonRoute } from './dungeon/dungeonRoutes'
import type { DungeonId } from './dungeon/types'
import { createGothicStoneTextures } from './visuals/proceduralTextures'

export interface EnvironmentController {
  setAtmosphere(dungeonId: DungeonId, bloodMoon?: boolean): void
  update(elapsedSeconds: number): void
}

const FLOOR_TOP = 0
const TILE_THICKNESS = 0.16
const TILE_COLORS = [0x363a40, 0x414047, 0x34383b, 0x49443f, 0x3c4145, 0x302f34]
const WALL_COLORS = [0x45464a, 0x505054, 0x3a3d42, 0x55514b]
const ROCK_COLORS = [0x45464a, 0x514d48, 0x393c42, 0x5a554e]

interface InstanceSpec {
  position: [number, number, number]
  scale: [number, number, number]
  rotationY: number
  color: number
}

export function createEnvironment(scene: Scene, world: ArenaWorld): EnvironmentController {
  const backgroundColor = new Color(0x0d1219)
  const fog = new FogExp2(0x0d1219, 0.023)
  scene.background = backgroundColor
  scene.fog = fog

  const hemiLight = new HemisphereLight(0xb8c5d0, 0x1b1b20, 1.15)
  scene.add(hemiLight)

  const moonlight = new DirectionalLight(0xc5d1dc, 2.05)
  moonlight.position.set(-7, 17, 8)
  scene.add(moonlight)

  const shrine = world.obstacles.find(
    (obstacle): obstacle is Extract<ArenaObstacle, { kind: 'shrine' }> => obstacle.kind === 'shrine',
  )
  const shrineGlow = new PointLight(0xe4a36f, 23, 18, 2)
  shrineGlow.position.set(shrine?.x ?? 0, 3.2, (shrine?.z ?? -8.7) + 1.2)
  scene.add(shrineGlow)

  const groundMaterial = new MeshStandardMaterial({
    color: 0x181b20,
    roughness: 0.98,
    metalness: 0.02,
  })
  const ground = new Mesh(new PlaneGeometry(34, 31), groundMaterial)
  ground.name = 'arena-underfloor'
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.18
  scene.add(ground)

  const random = createRandom(0x1ec11)
  const blockGeometry = new BoxGeometry(1, 1, 1)
  const stoneTex = createGothicStoneTextures()

  const tiles = createTileInstances(world, random)
  addInstances(
    scene,
    blockGeometry,
    new MeshStandardMaterial({
      color: 0xffffff,
      map: stoneTex?.floorMap ?? null,
      bumpMap: stoneTex?.floorBump ?? null,
      bumpScale: 0.08,
      roughness: 0.84,
      metalness: 0.06,
    }),
    tiles,
    'broken-stone-floor',
  )

  const wallBlocks = createPerimeterBlocks(world, random)
  for (const obstacle of world.obstacles) {
    if (obstacle.kind === 'wall') wallBlocks.push(...createWallBlocks(obstacle, random))
  }
  addInstances(
    scene,
    blockGeometry,
    new MeshStandardMaterial({
      color: 0xffffff,
      map: stoneTex?.wallMap ?? null,
      bumpMap: stoneTex?.wallBump ?? null,
      bumpScale: 0.11,
      roughness: 0.82,
      metalness: 0.08,
    }),
    wallBlocks,
    'ruined-masonry',
  )

  const pillars = world.obstacles.filter(
    (obstacle): obstacle is Extract<ArenaObstacle, { kind: 'pillar' }> => obstacle.kind === 'pillar',
  )
  const pillarInstances = pillars.map((pillar, index): InstanceSpec => ({
    position: [pillar.x, FLOOR_TOP + pillar.height / 2, pillar.z],
    scale: [pillar.radius / 0.85, pillar.height, pillar.radius / 0.85],
    rotationY: index * 0.19,
    color: WALL_COLORS[index % WALL_COLORS.length],
  }))
  addInstances(
    scene,
    new CylinderGeometry(0.72, 0.95, 1, 7),
    new MeshStandardMaterial({
      color: 0xffffff,
      map: stoneTex?.wallMap ?? null,
      bumpMap: stoneTex?.wallBump ?? null,
      bumpScale: 0.09,
      roughness: 0.84,
      metalness: 0.07,
    }),
    pillarInstances,
    'broken-pillars',
  )

  const pillarCaps = pillars
    .filter((_, index) => index % 2 === 0)
    .map((pillar, index): InstanceSpec => ({
      position: [pillar.x, FLOOR_TOP + pillar.height - 0.08, pillar.z],
      scale: [pillar.radius * 1.05, 0.18, pillar.radius * 1.05],
      rotationY: index * 0.31,
      color: WALL_COLORS[(index + 1) % WALL_COLORS.length],
    }))
  addInstances(
    scene,
    new DodecahedronGeometry(1, 0),
    new MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.02 }),
    pillarCaps,
    'pillar-cap-stone',
  )

  const rocks = createRockInstances(world, random)
  addInstances(
    scene,
    new DodecahedronGeometry(1, 0),
    new MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.025 }),
    rocks,
    'fallen-rubble',
  )

  createShrine(scene, shrine)
  for (const obstacle of world.obstacles) {
    if (obstacle.kind === 'brazier') createBrazier(scene, obstacle)
  }
  scene.add(createFloorMarkings())

  return {
    setAtmosphere(dungeonId, bloodMoon = false) {
      const atmosphere = bloodMoon ? BLOOD_MOON_MODIFIER.atmosphere : getDungeonRoute(dungeonId).atmosphere
      backgroundColor.setHex(atmosphere.background)
      fog.color.setHex(atmosphere.fog)
      fog.density = atmosphere.fogDensity
      hemiLight.color.setHex(atmosphere.hemiSky)
      hemiLight.groundColor.setHex(atmosphere.hemiGround)
      moonlight.color.setHex(atmosphere.keyLight)
      shrineGlow.color.setHex(atmosphere.shrineGlow)
    },
    update(elapsedSeconds: number) {
      shrineGlow.intensity = 22 + Math.sin(elapsedSeconds * 5.2) * 3.2 + Math.sin(elapsedSeconds * 11.7) * 1.4
    },
  }
}

function createTileInstances(world: ArenaWorld, random: () => number): InstanceSpec[] {
  const instances: InstanceSpec[] = []
  const columns = 17
  const rows = 16
  const spacing = 1.55
  const startX = -(columns - 1) * spacing / 2
  const startZ = -(rows - 1) * spacing / 2

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = startX + column * spacing
      const z = startZ + row * spacing
      if (Math.abs(x) > world.bounds.maxX + 0.4 || Math.abs(z) > world.bounds.maxZ + 0.4) continue
      if ((row * 17 + column * 29) % 47 === 9 && (Math.abs(x) > 5 || Math.abs(z) > 5)) continue

      const tileHeight = TILE_THICKNESS * (0.82 + random() * 0.34)
      instances.push({
        position: [x, FLOOR_TOP - tileHeight / 2, z],
        scale: [1.46 + random() * 0.045, tileHeight, 1.43 + random() * 0.07],
        rotationY: (random() - 0.5) * 0.035,
        color: TILE_COLORS[Math.floor(random() * TILE_COLORS.length)],
      })
    }
  }

  return instances
}

function createPerimeterBlocks(world: ArenaWorld, random: () => number): InstanceSpec[] {
  const { bounds } = world
  const blocks: InstanceSpec[] = []
  const horizontalLength = bounds.maxX - bounds.minX + 2.2
  const verticalLength = bounds.maxZ - bounds.minZ + 2.2
  const sides = [
    { length: horizontalLength, centerX: 0, centerZ: bounds.minZ - 0.58, rotationY: 0 },
    { length: horizontalLength, centerX: 0, centerZ: bounds.maxZ + 0.58, rotationY: 0 },
    { length: verticalLength, centerX: bounds.minX - 0.58, centerZ: 0, rotationY: Math.PI / 2 },
    { length: verticalLength, centerX: bounds.maxX + 0.58, centerZ: 0, rotationY: Math.PI / 2 },
  ]

  sides.forEach((side, sideIndex) => {
    const segmentCount = Math.ceil(side.length / 1.38)
    const segmentWidth = side.length / segmentCount

    for (let index = 0; index < segmentCount; index += 1) {
      if ((index + sideIndex * 3) % 13 === 5 || (index + sideIndex * 5) % 17 === 9) continue

      const along = -side.length / 2 + (index + 0.5) * segmentWidth
      const height = 1.25 + random() * 1.35
      const alongX = side.rotationY === 0 ? along : 0
      const alongZ = side.rotationY === 0 ? 0 : along
      const baseX = side.centerX + alongX
      const baseZ = side.centerZ + alongZ

      blocks.push({
        position: [baseX, FLOOR_TOP + height / 2 - 0.04, baseZ],
        scale: [segmentWidth * (0.9 + random() * 0.08), height, 1.15],
        rotationY: side.rotationY + (random() - 0.5) * 0.04,
        color: WALL_COLORS[Math.floor(random() * WALL_COLORS.length)],
      })

      if (index % 3 === 1) {
        const upperHeight = 0.38 + random() * 0.55
        blocks.push({
          position: [baseX, FLOOR_TOP + height + upperHeight / 2 - 0.02, baseZ],
          scale: [segmentWidth * (0.42 + random() * 0.18), upperHeight, 0.98],
          rotationY: side.rotationY + (random() - 0.5) * 0.08,
          color: WALL_COLORS[Math.floor(random() * WALL_COLORS.length)],
        })
      }
    }
  })

  return blocks
}

function createWallBlocks(
  obstacle: Extract<ArenaObstacle, { kind: 'wall' }>,
  random: () => number,
): InstanceSpec[] {
  const blocks: InstanceSpec[] = []
  const segmentCount = Math.max(2, Math.ceil(obstacle.width / 1.05))
  const segmentWidth = obstacle.width / segmentCount
  const cosine = Math.cos(obstacle.rotation)
  const sine = Math.sin(obstacle.rotation)

  for (let index = 0; index < segmentCount; index += 1) {
    const localX = -obstacle.width / 2 + (index + 0.5) * segmentWidth
    const height = obstacle.height * (0.63 + random() * 0.37)
    blocks.push({
      position: [
        obstacle.x + localX * cosine,
        FLOOR_TOP + height / 2 - 0.03,
        obstacle.z - localX * sine,
      ],
      scale: [segmentWidth * 0.94, height, obstacle.depth * (1.05 + random() * 0.12)],
      rotationY: obstacle.rotation + (random() - 0.5) * 0.035,
      color: WALL_COLORS[Math.floor(random() * WALL_COLORS.length)],
    })

    if (index % 2 === 0) {
      const capHeight = 0.3 + random() * 0.42
      blocks.push({
        position: [
          obstacle.x + localX * cosine,
          FLOOR_TOP + height + capHeight / 2 - 0.02,
          obstacle.z - localX * sine,
        ],
        scale: [segmentWidth * 0.48, capHeight, obstacle.depth * 0.94],
        rotationY: obstacle.rotation + (random() - 0.5) * 0.08,
        color: WALL_COLORS[Math.floor(random() * WALL_COLORS.length)],
      })
    }
  }

  return blocks
}

function createRockInstances(world: ArenaWorld, random: () => number): InstanceSpec[] {
  const rocks: InstanceSpec[] = world.obstacles
    .filter((obstacle): obstacle is Extract<ArenaObstacle, { kind: 'rock' }> => obstacle.kind === 'rock')
    .map((rock, index): InstanceSpec => ({
      position: [rock.x, FLOOR_TOP + rock.height / 2 - 0.025, rock.z],
      scale: [rock.radius * (1.25 + random() * 0.35), rock.height / 2, rock.radius * (1.05 + random() * 0.3)],
      rotationY: index * 0.71,
      color: ROCK_COLORS[index % ROCK_COLORS.length],
    }))

  const rubble = [
    [-12.2, 0.4, 0.42],
    [12.0, -1.0, 0.38],
    [-9.9, -10.7, 0.4],
    [9.6, 10.4, 0.45],
    [-11.9, 6.1, 0.34],
    [11.8, -6.0, 0.4],
    [-4.3, 11.6, 0.36],
    [4.6, -11.5, 0.38],
    [-12.0, -10.9, 0.33],
    [12.1, 10.8, 0.35],
  ] as const

  for (const [x, z, size] of rubble) {
    rocks.push({
      position: [x, FLOOR_TOP + size * 0.45, z],
      scale: [size * 1.3, size * 0.9, size],
      rotationY: random() * Math.PI,
      color: ROCK_COLORS[Math.floor(random() * ROCK_COLORS.length)],
    })
  }

  return rocks
}

function createShrine(scene: Scene, obstacle: ArenaObstacle | undefined): void {
  if (!obstacle || obstacle.kind !== 'shrine') return

  const shrine = new Group()
  shrine.name = 'eclipsed-shrine'
  shrine.position.set(obstacle.x, 0, obstacle.z)
  shrine.rotation.y = obstacle.rotation

  const iron = new MeshStandardMaterial({
    color: 0x292f36,
    roughness: 0.7,
    metalness: 0.42,
  })
  const stone = new MeshStandardMaterial({
    color: 0x545057,
    roughness: 0.93,
    metalness: 0.07,
  })
  const ember = new MeshStandardMaterial({
    color: 0x875a43,
    emissive: 0x6a2b13,
    emissiveIntensity: 1.1,
    roughness: 0.48,
    metalness: 0.1,
  })

  const plinth = new Mesh(new BoxGeometry(3.9, 0.62, 2.72), iron)
  plinth.position.set(0, 0.28, 0)
  shrine.add(plinth)

  const backstone = new Mesh(new BoxGeometry(1.05, obstacle.height, 0.78), stone)
  backstone.position.set(0, obstacle.height / 2 + 0.54, -0.58)
  shrine.add(backstone)

  const crown = new Mesh(new DodecahedronGeometry(0.8, 0), stone)
  crown.scale.set(1.15, 0.45, 0.85)
  crown.position.set(0, obstacle.height + 0.47, -0.58)
  shrine.add(crown)

  const shard = new Mesh(new DodecahedronGeometry(0.34, 0), ember)
  shard.scale.set(0.55, 1.8, 0.62)
  shard.position.set(0, 2.25, 0.6)
  shrine.add(shard)

  const ring = new Mesh(new TorusGeometry(0.68, 0.045, 6, 28), iron)
  ring.rotation.x = Math.PI / 2
  ring.position.set(0, 1.8, 0.6)
  shrine.add(ring)

  scene.add(shrine)
}

function createBrazier(
  scene: Scene,
  obstacle: Extract<ArenaObstacle, { kind: 'brazier' }>,
): void {
  const brazier = new Group()
  brazier.name = 'cold-iron-brazier'
  brazier.position.set(obstacle.x, FLOOR_TOP, obstacle.z)

  const iron = new MeshStandardMaterial({
    color: 0x33373b,
    roughness: 0.72,
    metalness: 0.55,
  })
  const ember = new MeshStandardMaterial({
    color: 0xb2764b,
    emissive: 0x7d3517,
    emissiveIntensity: 1.25,
    roughness: 0.45,
    metalness: 0.08,
  })

  const pedestal = new Mesh(
    new CylinderGeometry(obstacle.radius * 0.72, obstacle.radius, 0.32, 7),
    iron,
  )
  pedestal.position.y = 0.16
  brazier.add(pedestal)

  const stem = new Mesh(
    new CylinderGeometry(obstacle.radius * 0.35, obstacle.radius * 0.52, obstacle.height * 0.58, 6),
    iron,
  )
  stem.position.y = 0.32 + obstacle.height * 0.29
  brazier.add(stem)

  const bowl = new Mesh(
    new CylinderGeometry(obstacle.radius * 0.85, obstacle.radius * 0.62, 0.24, 7),
    iron,
  )
  bowl.position.y = obstacle.height * 0.73
  brazier.add(bowl)

  const flame = new Mesh(new DodecahedronGeometry(0.22, 0), ember)
  flame.scale.set(0.62, 1.5, 0.62)
  flame.position.y = obstacle.height * 0.88
  brazier.add(flame)

  scene.add(brazier)
}

function createFloorMarkings(): LineSegments {
  const positions: number[] = []
  const centerY = FLOOR_TOP + 0.009

  for (const radius of [2.4, 3.25]) {
    const segmentCount = 96
    for (let index = 0; index < segmentCount; index += 1) {
      if (radius > 3 && index % 6 === 0) continue
      const start = index * Math.PI * 2 / segmentCount
      const end = (index + 1) * Math.PI * 2 / segmentCount
      positions.push(
        Math.cos(start) * radius, centerY, Math.sin(start) * radius,
        Math.cos(end) * radius, centerY, Math.sin(end) * radius,
      )
    }
  }

  const cracks = [
    [[-7.4, -2.4], [-6.9, -2.1], [-6.6, -1.4], [-6.1, -1.15]],
    [[6.5, 2.7], [6.9, 2.3], [6.6, 1.7], [7.3, 1.2]],
    [[-3.9, 6.1], [-3.4, 5.7], [-3.3, 5.1], [-2.7, 4.8]],
    [[3.8, -5.7], [3.1, -5.2], [3.5, -4.7], [2.8, -4.3]],
    [[-10.6, 3.7], [-10.0, 3.2], [-9.5, 3.1]],
    [[10.4, -4.7], [9.9, -4.1], [9.3, -4.0]],
  ] as const

  for (const crack of cracks) {
    for (let index = 0; index < crack.length - 1; index += 1) {
      const [startX, startZ] = crack[index]
      const [endX, endZ] = crack[index + 1]
      positions.push(startX, centerY, startZ, endX, centerY, endZ)
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  const material = new LineBasicMaterial({
    color: 0x82715f,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  })

  const markings = new LineSegments(geometry, material)
  markings.name = 'etched-stone-and-cracks'
  return markings
}

function addInstances(
  scene: Scene,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  instances: readonly InstanceSpec[],
  name: string,
): void {
  if (instances.length === 0) return

  const mesh = new InstancedMesh(geometry, material, instances.length)
  const transform = new Object3D()
  mesh.name = name
  mesh.instanceMatrix.setUsage(StaticDrawUsage)

  instances.forEach((instance, index) => {
    transform.position.set(...instance.position)
    transform.rotation.set(0, instance.rotationY, 0)
    transform.scale.set(...instance.scale)
    transform.updateMatrix()
    mesh.setMatrixAt(index, transform.matrix)
    mesh.setColorAt(index, new Color(instance.color))
  })

  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.setUsage(StaticDrawUsage)
  mesh.computeBoundingSphere()
  scene.add(mesh)
}

function createRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 0x100000000
  }
}
