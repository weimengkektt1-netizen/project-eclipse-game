import {
  AdditiveBlending, BoxGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DodecahedronGeometry,
  FogExp2, Group, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, OctahedronGeometry, PlaneGeometry, PointLight, RingGeometry, TorusGeometry, Vector2,
} from 'three'
import type { BufferGeometry, Material, Scene } from 'three'
import { BLOOD_MOON_MODIFIER, getDungeonRoute } from '../dungeon/dungeonRoutes'
import { DECKS } from '../dungeon/terrain'
import type { DungeonId } from '../dungeon/types'
import type { ArenaWorld } from '../world'
import { createAbyss } from './abyss'
import type { AbyssBiomeMode } from './abyss'
import { createGothicStoneTextures } from './proceduralTextures'
import { getCombatVfxTextures } from './runeTextures'
import { createGodRayShaderMaterial } from './shaderVfx'
import { loadWorldPropModel } from './worldModelCache'

type Instance = [x: number, y: number, z: number, width: number, height: number, depth: number, yaw?: number]

interface BiomeVisualSpec {
  abyssMode: AbyssBiomeMode
  accentHex: number
  rimHex: number
  brassHex: number
  baseHex: number
  slateHex: number
  beamHex: number
  slateRoughness: number
  slateMetalness: number
  hasAstrolabeRings: boolean
}

const BIOME_SPECS: Readonly<Record<Exclude<DungeonId, 'gloamSanctum'>, BiomeVisualSpec>> = {
  bambooMists: {
    abyssMode: 'bamboo',
    accentHex: 0x4ef0b8,
    rimHex: 0x62e8b8,
    brassHex: 0xc2a868,
    baseHex: 0x1b2b25,
    slateHex: 0x7ca295,
    beamHex: 0x7ef2cc,
    slateRoughness: 0.72,
    slateMetalness: 0.14,
    hasAstrolabeRings: false,
  },
  cinderVault: {
    abyssMode: 'lava',
    accentHex: 0xff782b,
    rimHex: 0xff9159,
    brassHex: 0xda9351,
    baseHex: 0x312729,
    slateHex: 0xb48872,
    beamHex: 0xff9448,
    slateRoughness: 0.68,
    slateMetalness: 0.14,
    hasAstrolabeRings: false,
  },
  frostAbyss: {
    abyssMode: 'frost',
    accentHex: 0x66e4ff,
    rimHex: 0x82d8ff,
    brassHex: 0xb8dcf0,
    baseHex: 0x1a2a3f,
    slateHex: 0x8fb8d6,
    beamHex: 0x8ae8ff,
    slateRoughness: 0.34,
    slateMetalness: 0.46,
    hasAstrolabeRings: true,
  },
  eclipseSpire: {
    abyssMode: 'astral',
    accentHex: 0x98caff,
    rimHex: 0xa498ff,
    brassHex: 0xcdb2eb,
    baseHex: 0x2d274a,
    slateHex: 0xaba4d4,
    beamHex: 0xb8a8ff,
    slateRoughness: 0.48,
    slateMetalness: 0.36,
    hasAstrolabeRings: true,
  },
  ancientTomb: {
    abyssMode: 'ancientGold',
    accentHex: 0xffcc4d,
    rimHex: 0xffb85c,
    brassHex: 0xe6be68,
    baseHex: 0x2e2217,
    slateHex: 0xb89c78,
    beamHex: 0xffd678,
    slateRoughness: 0.52,
    slateMetalness: 0.38,
    hasAstrolabeRings: true,
  },
}

function batch(root: Group, geometry: BufferGeometry, material: Material, specs: Instance[], casts = false): InstancedMesh | null {
  if (specs.length === 0) return null
  const mesh = new InstancedMesh(geometry, material, specs.length)
  const obj = new Object3D()
  specs.forEach(([x, y, z, w, h, d, yaw], i) => {
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.rotation.y = yaw ?? 0
    obj.updateMatrix()
    mesh.setMatrixAt(i, obj.matrix)
  })
  mesh.receiveShadow = true
  mesh.castShadow = casts
  root.add(mesh)
  return mesh
}

export function createRouteStage(
  scene: Scene, root: Group, id: Exclude<DungeonId, 'gloamSanctum'>, world: ArenaWorld,
) {
  const spec = BIOME_SPECS[id]
  const isBamboo = id === 'bambooMists'
  const isFrost = id === 'frostAbyss'
  const isLava = id === 'cinderVault'
  const isAncient = id === 'ancientTomb'
  const ember = spec.accentHex

  const abyss = createAbyss(spec.abyssMode)
  root.add(abyss)
  const sky = new Color()
  const haze = new FogExp2(0x150f20, 0.015)
  scene.background = sky
  scene.fog = haze

  const moonlight = new DirectionalLight(0xffffff, isAncient ? 2.65 : 2.45)
  moonlight.position.set(-22, 19, -8)
  const rim = new DirectionalLight(spec.rimHex, 1.45)
  rim.position.set(14, 12, -16)
  const hemisphere = new HemisphereLight(0xffffff, 0x221223, 1.28)
  root.add(moonlight, rim, hemisphere)

  const stone = createGothicStoneTextures()
  const runes = getCombatVfxTextures()
  const brass = new MeshStandardMaterial({ color: spec.brassHex, metalness: 0.68, roughness: 0.34 })
  const base = new MeshStandardMaterial({ color: spec.baseHex, roughness: 0.74, metalness: 0.3 })
  const slate = new MeshStandardMaterial({
    color: spec.slateHex,
    map: stone?.floorMap ?? null,
    normalMap: stone?.floorNormal ?? null,
    normalScale: new Vector2(0.84, 0.84),
    roughnessMap: stone?.floorRoughness ?? null,
    roughness: spec.slateRoughness,
    metalness: spec.slateMetalness,
  })
  const fire = new MeshStandardMaterial({ color: ember, emissive: ember, emissiveIntensity: 1.58 })
  const rune = new MeshBasicMaterial({
    color: ember, map: runes?.runeCircle ?? null, transparent: true, blending: AdditiveBlending,
    opacity: 0.62, depthWrite: false,
  })

  const slabs: Instance[] = [], edging: Instance[] = [], seams: Instance[] = []
  const supports: Instance[] = [], crowns: Instance[] = [], lenses: Instance[] = []
  const bordering = (x: number, z: number, w: number, d: number) => {
    if (w <= 0.08 || d <= 0.08) return
    edging.push([x, 0.005, z, w, 0.1, d])
    seams.push([x, 0.056, z, w * (d > w ? 0.27 : 1), 0.025, d * (d > w ? 1 : 0.27)])
  }

  const decks = DECKS[id]
  for (const [i, [start, end, left, right]] of decks.entries()) {
    const x = (left + right) / 2, z = (start + end) / 2, width = right - left, depth = end - start
    slabs.push([x, -0.52, z, width, 1.0, depth])
    const tile = new PlaneGeometry(width, depth)
    tile.rotateX(-Math.PI / 2)
    const uv = tile.getAttribute('uv')
    for (let k = 0; k < uv.count; k++) {
      uv.setXY(k, (left + uv.getX(k) * width) / 28, (-end + uv.getY(k) * depth) / 28)
    }
    const deck = new Mesh(tile, slate)
    deck.name = id + '-deck-' + i
    deck.position.set(x, -0.014, z)
    deck.receiveShadow = true
    root.add(deck)

    bordering(left + 0.09, z, 0.18, depth)
    bordering(right - 0.09, z, 0.18, depth)
    for (const neighbor of [i - 1, i + 1]) {
      const edgeZ = neighbor < i ? start + 0.09 : end - 0.09
      const outline = decks[neighbor]
      if (!outline) bordering(x, edgeZ, width, 0.18)
      else {
        bordering((left + outline[2]) / 2, edgeZ, outline[2] - left, 0.18)
        bordering((right + outline[3]) / 2, edgeZ, right - outline[3], 0.18)
      }
    }
    if (depth < 3.2) {
      for (let step = start + 0.22; step < end; step += 0.52) {
        edging.push([x, -0.002, step, width - 0.45, 0.04, 0.06])
      }
    }
  }

  const seals: Mesh[] = []
  const rings: Mesh[] = []
  const ringGeometry = new TorusGeometry(1, 0.015, 6, 64)
  const sealGeometry = new PlaneGeometry(1, 1)
  const sealAnchors = isAncient
    ? [22.5, 13.5, 4.5, -3.5, -16.5, -25.5]
    : (isBamboo || isFrost)
      ? [18.5, 11.2, 4.0, -3.4, -15.5, -22.0]
      : [15.0, 9.8, 3.6, -3.3, -9.2, -16.5]
  for (const z of sealAnchors) {
    const seal = new Mesh(sealGeometry, rune)
    seal.rotation.x = -Math.PI / 2
    seal.position.set(0, 0.016, z)
    seal.scale.setScalar(Math.abs(z) > 14 ? 4.8 : 3.6)
    seals.push(seal)
    root.add(seal)

    if (spec.hasAstrolabeRings) {
      const circle = new Mesh(new RingGeometry(2.0, 2.08, 60), brass)
      circle.position.set(0, 0.005, z)
      circle.rotation.x = -Math.PI / 2
      root.add(circle)
    }
    const light = new PointLight(ember, isLava || isAncient ? 8.6 : 6.8, 12, 1.65)
    light.position.set(z > 0 ? -3.4 : 3.4, 2.4, z)
    root.add(light)
  }

  for (const obstacle of world.obstacles) {
    if (obstacle.kind !== 'pillar') continue
    const { x, z, height: h } = obstacle
    supports.push([x, h * 0.5, z, 0.56, h, 0.56], [x, 0.16, z, 0.78, 0.32, 0.78])
    crowns.push([x, h - 0.1, z, 0.68, 0.24, 0.68], [x, 0.38, z, 0.64, 0.1, 0.64])
    lenses.push([x, h + 0.52, z, 0.34, 0.74, 0.34])
    if (isLava || isAncient) {
      for (const sign of [-1, 1]) {
        seams.push([x + 0.25 * sign, h / 2, z + 0.38, 0.07, h - 0.36, 0.075])
      }
    }
    if (spec.hasAstrolabeRings) {
      const ring = new Mesh(ringGeometry, fire)
      ring.scale.setScalar(isAncient ? 0.76 : 0.62)
      ring.position.set(x, h + 0.54, z)
      rings.push(ring)
      root.add(ring)
    }
  }

  const box = new BoxGeometry()
  batch(root, box, base, slabs, true)
  batch(root, box, brass, edging)
  batch(root, box, fire, seams)
  batch(root, new CylinderGeometry(0.82, 1, 1, isLava ? 6 : 8), base, supports, true)
  batch(root, new CylinderGeometry(1, 1, 1, 8), brass, crowns)
  batch(root, new OctahedronGeometry(1), fire, lenses)

  // Biome-Signature Environmental Landmarks framing our expansive maps!
  const bambooGroup = new Group()
  if (isBamboo) {
    // Slender multi-stalk Emerald Bamboo Groves framing the outer edges — always clear of the isometric follow camera!
    const stalkMat = new MeshStandardMaterial({ color: 0x2b6e4d, roughness: 0.46, metalness: 0.14 })
    const leafMat = new MeshStandardMaterial({ color: 0x459e72, emissive: 0x0e2a1b, emissiveIntensity: 0.3, roughness: 0.62 })
    const stalkSpecs: Instance[] = []
    const canopySpecs: Instance[] = []
    for (let i = 0; i < 72; i += 1) {
      const side = i % 2 === 0 ? 1 : -1
      const z = -25 + ((i * 3.19) % 41) // keep south camera sightline (z > 16) unobstructed
      const deckAtZ = decks.find(([a, b]) => z >= a && z <= b)
      const edgeX = deckAtZ ? (side > 0 ? deckAtZ[3] : deckAtZ[2]) : side * 15
      const x = edgeX + side * (2.8 + ((i * 1.91) % 6.8))
      const h = 4.6 + ((i * 1.13) % 4.4)
      const r = 0.08 + ((i * 0.09) % 0.055)
      stalkSpecs.push([x, h * 0.44 - 0.5, z, r, h, r, (i * 0.4) % Math.PI])
      canopySpecs.push([x, h * 0.88 - 0.35, z, 0.56 + (i % 3) * 0.14, 0.34, 0.56 + (i % 3) * 0.14, i * 0.6])
      canopySpecs.push([x + side * 0.18, h * 0.72 - 0.35, z + 0.14, 0.44, 0.26, 0.44, i * 1.1])
    }
    batch(bambooGroup, new CylinderGeometry(0.72, 1.0, 1, 7), stalkMat, stalkSpecs, false)
    batch(bambooGroup, new ConeGeometry(1.0, 1.0, 5), leafMat, canopySpecs, false)
    root.add(bambooGroup)

    // Upgrade to sculpted multi-stalk Blender jade bamboo clusters (env_bamboo_cluster.glb)
    void loadWorldPropModel('env_bamboo_cluster').then((template) => {
      if (!template || !root.parent) return
      const grove = new Group()
      grove.name = 'blender-bamboo-grove'
      for (let i = 0; i < 24; i += 1) {
        const side = i % 2 === 0 ? 1 : -1
        const z = -23 + ((i * 3.85) % 38)
        const deckAtZ = decks.find(([a, b]) => z >= a && z <= b)
        const edgeX = deckAtZ ? (side > 0 ? deckAtZ[3] : deckAtZ[2]) : side * 15
        const x = edgeX + side * (2.6 + ((i * 1.91) % 5.4))
        const cluster = template.clone(true)
        const s = 0.88 + (i % 4) * 0.16
        cluster.position.set(x, -0.35, z)
        cluster.scale.set(s, s * 1.08, s)
        cluster.rotation.y = i * 1.1
        grove.add(cluster)
      }
      root.add(grove)
      bambooGroup.visible = false
    })
  }

  let iceCrystalMesh: InstancedMesh | null = null
  if (isFrost) {
    // Faceted translucent Glacial Crystal Spires jutting around the frozen abyss!
    const iceMat = new MeshStandardMaterial({
      color: 0x8ee8ff,
      emissive: 0x1b5c8a,
      emissiveIntensity: 0.62,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.86,
    })
    const spireSpecs: Instance[] = []
    for (let i = 0; i < 64; i += 1) {
      const side = i % 2 === 0 ? 1 : -1
      const z = -27 + ((i * 4.17) % 54)
      const deckAtZ = decks.find(([a, b]) => z >= a && z <= b)
      const edgeX = deckAtZ ? (side > 0 ? deckAtZ[3] : deckAtZ[2]) : side * 16
      const x = edgeX + side * (1.5 + ((i * 2.13) % 7.5))
      const h = 3.2 + ((i * 1.71) % 5.8)
      const w = 0.45 + ((i * 0.41) % 0.85)
      spireSpecs.push([x, h * 0.32 - 1.2, z, w, h, w, i * 0.7])
    }
    iceCrystalMesh = batch(root, new ConeGeometry(1, 1, 5), iceMat, spireSpecs, false)

    // Upgrade to sculpted beveled Blender glacial ice crystal clusters (env_frost_spire.glb)
    void loadWorldPropModel('env_frost_spire').then((template) => {
      if (!template || !root.parent) return
      const frostGroup = new Group()
      frostGroup.name = 'blender-frost-spires'
      for (let i = 0; i < 20; i += 1) {
        const side = i % 2 === 0 ? 1 : -1
        const z = -25 + ((i * 4.7) % 50)
        const deckAtZ = decks.find(([a, b]) => z >= a && z <= b)
        const edgeX = deckAtZ ? (side > 0 ? deckAtZ[3] : deckAtZ[2]) : side * 16
        const x = edgeX + side * (1.8 + ((i * 2.13) % 5.8))
        const spire = template.clone(true)
        const s = 0.95 + (i % 4) * 0.25
        spire.position.set(x, -0.55, z)
        spire.scale.setScalar(s)
        spire.rotation.y = i * 0.95
        frostGroup.add(spire)
      }
      root.add(frostGroup)
      if (iceCrystalMesh) iceCrystalMesh.visible = false
    })
  }

  if (isLava) {
    // Sculpted volcanic magma-veined basalt obelisks (env_lava_obelisk.glb) framing Cinder Vault
    void loadWorldPropModel('env_lava_obelisk').then((template) => {
      if (!template || !root.parent) return
      const lavaGroup = new Group()
      lavaGroup.name = 'blender-lava-obelisks'
      for (let i = 0; i < 14; i += 1) {
        const side = i % 2 === 0 ? 1 : -1
        const z = -18 + ((i * 4.8) % 36)
        const deckAtZ = decks.find(([a, b]) => z >= a && z <= b)
        const edgeX = deckAtZ ? (side > 0 ? deckAtZ[3] : deckAtZ[2]) : side * 13
        const ob = template.clone(true)
        const s = 0.92 + (i % 3) * 0.22
        ob.position.set(edgeX + side * (2.2 + (i % 3) * 1.4), -0.8, z)
        ob.scale.setScalar(s)
        ob.rotation.y = i * 0.8
        lavaGroup.add(ob)
      }
      root.add(lavaGroup)
    })
  }

  if (id === 'eclipseSpire') {
    // Sculpted split floating astral monoliths with gilded rings (env_astral_monolith.glb)
    void loadWorldPropModel('env_astral_monolith').then((template) => {
      if (!template || !root.parent) return
      const astralGroup = new Group()
      astralGroup.name = 'blender-astral-monoliths'
      for (let i = 0; i < 14; i += 1) {
        const side = i % 2 === 0 ? 1 : -1
        const z = -18 + ((i * 5.1) % 36)
        const deckAtZ = decks.find(([a, b]) => z >= a && z <= b)
        const edgeX = deckAtZ ? (side > 0 ? deckAtZ[3] : deckAtZ[2]) : side * 13
        const mono = template.clone(true)
        const s = 0.95 + (i % 3) * 0.22
        mono.position.set(edgeX + side * (2.3 + (i % 3) * 1.4), -0.6, z)
        mono.scale.setScalar(s)
        mono.rotation.y = i * 0.72
        astralGroup.add(mono)
      }
      root.add(astralGroup)
    })
  }

  if (isAncient) {
    // Colossal Ancient God Bronze Monoliths & Hovering Golden Star Obelisks framing the 52x62m Tomb!
    const monoMat = new MeshStandardMaterial({ color: 0x3b2c1a, roughness: 0.45, metalness: 0.74 })
    const monoSpecs: Instance[] = []
    const starSpecs: Instance[] = []
    for (let i = 0; i < 42; i += 1) {
      const side = i % 2 === 0 ? 1 : -1
      const z = -29 + ((i * 5.21) % 58)
      const deckAtZ = decks.find(([a, b]) => z >= a && z <= b)
      const edgeX = deckAtZ ? (side > 0 ? deckAtZ[3] : deckAtZ[2]) : side * 19
      const x = edgeX + side * (2.0 + ((i * 2.47) % 7.8))
      const h = 4.6 + ((i * 1.83) % 6.4)
      monoSpecs.push([x, h * 0.35 - 1.4, z, 0.85, h, 0.85, i * 0.45])
      if (i % 3 === 0) {
        starSpecs.push([x, h * 0.82, z, 0.55, 0.95, 0.55, i * 0.8])
      }
    }
    const legacyMonos = batch(root, new BoxGeometry(1, 1, 1), monoMat, monoSpecs, false)
    const legacyStars = batch(root, new OctahedronGeometry(1), fire, starSpecs, false)

    // Upgrade to colossal sculpted Blender Ancient Bronze Dings (env_ancient_ding.glb)!
    void loadWorldPropModel('env_ancient_ding').then((template) => {
      if (!template || !root.parent) return
      const dingGroup = new Group()
      dingGroup.name = 'blender-ancient-dings'
      for (let i = 0; i < 16; i += 1) {
        const side = i % 2 === 0 ? 1 : -1
        const z = -26 + ((i * 6.4) % 52)
        const deckAtZ = decks.find(([a, b]) => z >= a && z <= b)
        const edgeX = deckAtZ ? (side > 0 ? deckAtZ[3] : deckAtZ[2]) : side * 19
        const ding = template.clone(true)
        const s = 1.15 + (i % 3) * 0.25
        ding.position.set(edgeX + side * (2.4 + (i % 3) * 1.6), -0.5, z)
        ding.scale.setScalar(s)
        ding.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2
        dingGroup.add(ding)
      }
      root.add(dingGroup)
      if (legacyMonos) legacyMonos.visible = false
      if (legacyStars) legacyStars.visible = false
    })
  }

  // Outer perimeter basalt needles / floating monolith debris beyond the playable terrain
  const fragments: Instance[] = []
  const maxReachZ = Math.max(22, Math.abs(world.bounds.minZ) + 4)
  const outerOffsetX = Math.max(12, Math.abs(world.bounds.maxX) - 2)
  for (let i = 0; i < 84; i++) {
    const sign = i % 2 ? 1 : -1
    const x = sign * (outerOffsetX + 2.4 + ((i * 5.77) % 10))
    const z = -maxReachZ + ((i * 4.81) % (maxReachZ * 2))
    const s = 0.45 + ((i * 0.718) % 1.35)
    const h = isLava ? 1.8 + 3.0 * s : 0.4 + 0.95 * s
    const y = isLava ? -1.9 : -3.4 + 2.8 * Math.sin(i * 4.9)
    fragments.push([x, y, z, s, h, s, i * 0.52])
  }
  const rubble = batch(
    root,
    isLava ? new CylinderGeometry(0.64, 1, 1, 6) : new DodecahedronGeometry(1),
    base,
    fragments,
  )

  if (spec.hasAstrolabeRings) {
    const ringSideX = Math.max(16, world.bounds.maxX + 2.2)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const ring = new Mesh(ringGeometry, i === 1 ? fire : brass)
        ring.position.set(ringSideX * side, -1.2, -1.5)
        ring.scale.setScalar(2.6 + 0.52 * i)
        rings.push(ring)
        root.add(ring)
      }
    }
  }

  // Soft Fresnel-faded Volumetric Atmosphere Shafts distributed across the large stage
  const stageBeamGeo = new CylinderGeometry(0.68, 2.2, 17.5, 18, 1, true)
  const stageBeamMat = createGodRayShaderMaterial(spec.beamHex, isLava || isAncient ? 0.095 : 0.088)
  const stageBeams: Mesh[] = []
  const beamAnchors: ReadonlyArray<readonly [number, number]> = [
    [-8.5, 13.5],
    [8.5, 3.5],
    [-8.5, -5.5],
    [8.5, -14.5],
  ]
  for (let i = 0; i < beamAnchors.length; i += 1) {
    const [bx, bz] = beamAnchors[i]
    const beam = new Mesh(stageBeamGeo, stageBeamMat)
    beam.name = 'volumetric-stage-beam'
    beam.position.set(bx, 6.8, bz)
    beam.rotation.z = i % 2 === 0 ? -0.16 : 0.16
    beam.rotation.x = 0.06
    root.add(beam)
    stageBeams.push(beam)
  }

  return {
    moonlight,
    setAtmosphere(dungeonId: DungeonId, bloodMoon = false) {
      const palette = bloodMoon ? BLOOD_MOON_MODIFIER.atmosphere : getDungeonRoute(dungeonId).atmosphere
      sky.setHex(palette.background)
      haze.color.setHex(palette.fog)
      haze.density = palette.fogDensity
      hemisphere.color.setHex(palette.hemiSky)
      hemisphere.groundColor.setHex(palette.hemiGround)
      moonlight.color.setHex(palette.keyLight)
      rune.color.setHex(bloodMoon ? 0xff5555 : ember)
      fire.emissive.setHex(bloodMoon ? 0xff4038 : ember)
      stageBeamMat.uniforms.uColor.value.setHex(bloodMoon ? 0xff5268 : spec.beamHex)
    },
    update(t: number) {
      abyss.material.uniforms.time.value = t
      fire.emissiveIntensity = 1.42 + Math.sin(t * (isLava ? 4 : 1.9)) * 0.25
      stageBeamMat.uniforms.uTime.value = t
      stageBeamMat.uniforms.uOpacity.value = 0.085 + Math.sin(t * 1.1) * 0.02
      for (let i = 0; i < stageBeams.length; i += 1) {
        stageBeams[i].scale.x = 0.94 + Math.sin(t * 0.9 + i * 1.3) * 0.08
      }
      for (let i = 0; i < seals.length; i++) seals[i].rotation.z = t * (i % 2 ? 0.16 : -0.12)
      if (isBamboo) {
        bambooGroup.rotation.z = Math.sin(t * 0.85) * 0.012
      }
      if (iceCrystalMesh) {
        iceCrystalMesh.position.y = Math.sin(t * 0.7) * 0.12
      }
      if (!isLava && rubble) {
        rubble.position.y = 0.35 * Math.sin(t * 0.5)
      }
      for (let i = 0; i < rings.length; i++) {
        rings[i].rotation.set(0.8 + 0.42 * Math.sin(t + i), i + t * 0.48, 0)
      }
    },
  }
}
