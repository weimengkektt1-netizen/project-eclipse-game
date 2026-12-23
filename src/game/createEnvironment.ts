import { createRouteStage } from './visuals/routeStage'
import { disposeObject3D } from './visuals/sceneResources'
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  DoubleSide,
  FogExp2,
  Group,
  HemisphereLight,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  PointLight,
  RingGeometry,
  Scene,
  ShaderMaterial,
  StaticDrawUsage,
  TorusGeometry,
  Vector2,
} from 'three'
import type { ArenaObstacle, ArenaWorld } from './world'
import { BLOOD_MOON_MODIFIER, getDungeonRoute } from './dungeon/dungeonRoutes'
import type { DungeonId } from './dungeon/types'
import { createGothicStoneTextures } from './visuals/proceduralTextures'
import { getCombatVfxTextures } from './visuals/runeTextures'
import { createFireFlameShaderMaterial, createGodRayShaderMaterial } from './visuals/shaderVfx'
import { pauldron, plate } from './visuals/armor'
import { loadWorldPropModel } from './visuals/worldModelCache'

export interface EnvironmentController {
  readonly moonlight: DirectionalLight
  setAtmosphere(dungeonId: DungeonId, bloodMoon?: boolean): void
  update(elapsedSeconds: number): void
}

const FLOOR_TOP = 0
const TILE_THICKNESS = 0.08
const TILE_COLORS = [0x4c525f, 0x565c69, 0x424854, 0x5e5854, 0x4a505d, 0x3d434f]
const WALL_COLORS = [0x464c58, 0x525763, 0x3c414d, 0x5a5450]
const ROCK_COLORS = [0x444852, 0x504c4a, 0x3a3f4a, 0x56504b]

interface InstanceSpec {
  position: [number, number, number]
  scale: [number, number, number]
  rotationY: number
  color: number
}

interface AnimatedFlame {
  flameGroup: Group
  flameMat: ShaderMaterial
  halo: Mesh
  haloMat: MeshBasicMaterial
  phase: number
  baseY: number
}

interface AnimatedMist {
  mesh: Mesh
  baseX: number
  baseZ: number
  driftSpeed: number
  rotSpeed: number
  phase: number
}

interface AnimatedLight {
  light: PointLight
  baseIntensity: number
  phase: number
}

export function createEnvironment(host: Scene, world: ArenaWorld, id: DungeonId = 'gloamSanctum') {
  const root = new Group()
  root.name = 'terrain-' + id
  host.add(root)
  const environment = id === 'gloamSanctum'
    ? createCathedral(host, root, world)
    : createRouteStage(host, root, id, world)
  return {
    ...environment,
    id,
    dispose() {
      host.remove(root)
      disposeObject3D(root)
    },
  }
}

function createCathedral(host: Scene, scene: Group, world: ArenaWorld): EnvironmentController {
  const backgroundColor = new Color(0x0a0d13)
  const fog = new FogExp2(0x0c1018, 0.0205)
  host.background = backgroundColor
  host.fog = fog

  // 1. Diablo Immortal Dark-Gothic Cathedral Lighting: Moody shadow fill + crisp silver key + warm firelight pools
  const hemiLight = new HemisphereLight(0x63799c, 0x1a100c, 0.54)
  scene.add(hemiLight)

  // Low-angle diagonal moonlight casts dramatic architectural shadows across weathered dark flagstones
  const moonlight = new DirectionalLight(0xdce6f8, 2.38)
  moonlight.position.set(-17.5, 13.8, -5.2)
  scene.add(moonlight)

  const rimLight = new DirectionalLight(0x5a82c4, 0.72)
  rimLight.position.set(13, 10, -13)
  scene.add(rimLight)

  const animatedLights: AnimatedLight[] = []
  const addFlickerLight = (x: number, y: number, z: number, color: number, intensity: number, distance: number, phase: number): PointLight => {
    const light = new PointLight(color, intensity, distance, 1.75)
    light.position.set(x, y, z)
    scene.add(light)
    animatedLights.push({ light, baseIntensity: intensity, phase })
    return light
  }

  const shrine = world.obstacles.find(
    (obstacle): obstacle is Extract<ArenaObstacle, { kind: 'shrine' }> => obstacle.kind === 'shrine',
  )
  const shrineGlow = addFlickerLight(shrine?.x ?? -6.5, 3.4, (shrine?.z ?? -9.2) + 1.2, 0xff9442, 30, 22, 0.3)
  // Rich warm Diablo Immortal torch/brazier pools contrasting against deep shadowed stonework
  const corridorLights: PointLight[] = [
    addFlickerLight(0, 3.6, 9.2, 0xff9444, 24, 17, 1.1),
    addFlickerLight(-6.2, 3.2, 3.4, 0xff8232, 26, 18, 2.2),
    addFlickerLight(6.2, 3.2, 3.4, 0xff8232, 26, 18, 3.4),
    addFlickerLight(0, 3.4, -3.2, 0xff8c3a, 24, 18, 4.7),
    addFlickerLight(0, 4.2, -9.0, 0xff5a28, 32, 21, 5.9),
  ]

  const random = createRandom(0x1ec11)
  const blockGeometry = new BoxGeometry(1, 1, 1)
  const stoneTex = createGothicStoneTextures()
  const vfxTex = getCombatVfxTextures()

  // 2. Seamless Dark-Gothic Weathered Flagstone Main Floor (deep slate + wet torchlight speculars!)
  const mainFloorMat = new MeshStandardMaterial({
    color: 0x747d8f,
    map: stoneTex?.floorMap ?? null,
    normalMap: stoneTex?.floorNormal ?? null,
    normalScale: new Vector2(1.05, 1.05),
    roughnessMap: stoneTex?.floorRoughness ?? null,
    roughness: 0.64,
    metalness: 0.24,
  })
  const mainFloor = new Mesh(new PlaneGeometry(30, 28), mainFloorMat)
  mainFloor.name = 'cathedral-main-floor'
  mainFloor.rotation.x = -Math.PI / 2
  mainFloor.position.y = FLOOR_TOP - 0.015
  mainFloor.receiveShadow = true
  scene.add(mainFloor)

  // Deep misty abyss floor far below the cathedral terrace
  const abyssPlane = new Mesh(
    new PlaneGeometry(120, 120),
    new MeshBasicMaterial({ color: 0x0a101a }),
  )
  abyssPlane.rotation.x = -Math.PI / 2
  abyssPlane.position.y = -5.5
  scene.add(abyssPlane)

  // Keep seamless high-res flagstone floor free of flat dark square coaster blocks
  const accentTiles: InstanceSpec[] = []
  void createAccentTileInstances
  if (accentTiles.length > 0) {
    addInstances(
      scene,
      blockGeometry,
      new MeshStandardMaterial({
        color: 0xffffff,
        map: stoneTex?.wallMap ?? null,
        normalMap: stoneTex?.wallNormal ?? null,
        normalScale: new Vector2(0.65, 0.65),
        roughness: 0.76,
        metalness: 0.12,
      }),
      accentTiles,
      'broken-stone-floor',
    )
  }

  // 3. Royal Crimson & Burnished Gold Sanctum Processional Runner Carpet (Entrance -> Boss)
  if (stoneTex) {
    stoneTex.runnerMap.repeat.set(1, 7)
    stoneTex.runnerBump.repeat.set(1, 7)
    stoneTex.runnerNormal.repeat.set(1, 7)
  }
  const runnerMat = new MeshStandardMaterial({
    color: 0x8f7572,
    map: stoneTex?.runnerMap ?? null,
    normalMap: stoneTex?.runnerNormal ?? null,
    normalScale: new Vector2(0.75, 0.75),
    roughness: 0.82,
    metalness: 0.14,
  })
  const runnerMesh = new Mesh(new PlaneGeometry(3.15, 22.8), runnerMat)
  runnerMesh.name = 'sanctum-royal-runner'
  runnerMesh.rotation.x = -Math.PI / 2
  runnerMesh.position.set(0, FLOOR_TOP + 0.008, -0.1)
  runnerMesh.receiveShadow = true
  scene.add(runnerMesh)

  // Burnished antique bronze curb rails flanking the runner carpet (PBR IBL sheen, zero neon glare)
  const brassMat = new MeshStandardMaterial({
    color: 0xa67e3e,
    roughness: 0.36,
    metalness: 0.82,
    emissive: 0x241504,
    emissiveIntensity: 0.04,
  })
  for (const side of [-1, 1]) {
    const rail = new Mesh(new BoxGeometry(0.1, 0.035, 22.8), brassMat)
    rail.position.set(side * 1.62, FLOOR_TOP + 0.015, -0.1)
    scene.add(rail)
  }

  // 4. Embedded Glowing Gothic Floor Sigils (Entrance, Court, Approach, Colossal Boss Array)
  const rotatingSigils: Array<{ mesh: Mesh; speed: number; mat: MeshBasicMaterial; baseOpacity: number }> = []
  const sigilSpecs = [
    { z: 8.3, radius: 2.35, color: 0x8cc8ff, opacity: 0.34, speed: 0.14 },
    { z: 3.2, radius: 3.15, color: 0xf4b25e, opacity: 0.32, speed: -0.11 },
    { z: -3.2, radius: 3.15, color: 0xffa04a, opacity: 0.36, speed: 0.13 },
    { z: -8.6, radius: 4.35, color: 0xff5a42, opacity: 0.52, speed: -0.18 },
  ]
  for (const spec of sigilSpecs) {
    const sigilMat = new MeshBasicMaterial({
      color: spec.color,
      map: vfxTex?.runeCircle ?? null,
      transparent: true,
      opacity: spec.opacity,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
    const sigil = new Mesh(new PlaneGeometry(spec.radius * 2, spec.radius * 2), sigilMat)
    sigil.rotation.x = -Math.PI / 2
    sigil.position.set(0, FLOOR_TOP + 0.018, spec.z)
    sigil.name = `floor-sigil-${spec.z}`
    scene.add(sigil)
    rotatingSigils.push({ mesh: sigil, speed: spec.speed, mat: sigilMat, baseOpacity: spec.opacity })
  }

  // 5. Chiseled Cathedral Masonry Walls & Perimeter Parapets (Sobel normal-mapped)
  const wallMat = new MeshStandardMaterial({
    color: 0xffffff,
    map: stoneTex?.wallMap ?? null,
    normalMap: stoneTex?.wallNormal ?? null,
    normalScale: new Vector2(0.82, 0.82),
    roughness: 0.78,
    metalness: 0.12,
  })
  const wallBlocks = createPerimeterBlocks(world, random)
  for (const obstacle of world.obstacles) {
    if (obstacle.kind === 'wall') wallBlocks.push(...createWallBlocks(obstacle, random))
  }
  addInstances(scene, blockGeometry, wallMat, wallBlocks, 'ruined-masonry')

  // 6. Monumental Fluted Gothic Pillars (16-segment smooth shaft + Stepped Plinth + Gold Collar + Capital)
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
    new CylinderGeometry(0.74, 0.88, 1, 16),
    new MeshStandardMaterial({
      color: 0xffffff,
      map: stoneTex?.wallMap ?? null,
      normalMap: stoneTex?.wallNormal ?? null,
      normalScale: new Vector2(0.78, 0.78),
      roughness: 0.74,
      metalness: 0.14,
    }),
    pillarInstances,
    'broken-pillars',
  )
  // Stepped stone bases + gilded bronze collars for every pillar
  const pillarPlinths = pillars.map((pillar): InstanceSpec => ({
    position: [pillar.x, FLOOR_TOP + 0.16, pillar.z],
    scale: [pillar.radius * 2.15, 0.34, pillar.radius * 2.15],
    rotationY: 0,
    color: 0x5c6472,
  }))
  addInstances(scene, blockGeometry, wallMat, pillarPlinths, 'pillar-plinths')

  const pillarCollars = pillars.map((pillar): InstanceSpec => ({
    position: [pillar.x, FLOOR_TOP + pillar.height * 0.72, pillar.z],
    scale: [pillar.radius * 0.96, pillar.radius * 0.96, 1],
    rotationY: 0,
    color: 0xdca756,
  }))
  const collarGeo = new TorusGeometry(1, 0.085, 6, 16)
  collarGeo.rotateX(Math.PI / 2)
  addInstances(scene, collarGeo, brassMat, pillarCollars, 'pillar-gold-collars')

  const pillarCaps = pillars.map((pillar, index): InstanceSpec => ({
    position: [pillar.x, FLOOR_TOP + pillar.height - 0.06, pillar.z],
    scale: [pillar.radius * 1.15, 0.24, pillar.radius * 1.15],
    rotationY: index * 0.31,
    color: WALL_COLORS[(index + 1) % WALL_COLORS.length],
  }))
  addInstances(scene, new DodecahedronGeometry(1, 0), wallMat, pillarCaps, 'pillar-cap-stone')

  // Upgrade cathedral pillars to sculpted Blender fluted columns (env_pillar.glb) when loaded
  if (pillars.length > 0) {
    void loadWorldPropModel('env_pillar').then((template) => {
      if (!template || !scene.parent) return
      const pillarGroup = new Group()
      pillarGroup.name = 'blender-cathedral-pillars'
      for (let i = 0; i < pillars.length; i += 1) {
        const pillar = pillars[i]
        const col = template.clone(true)
        col.position.set(pillar.x, FLOOR_TOP, pillar.z)
        col.scale.set(pillar.radius / 0.72, pillar.height / 5.2, pillar.radius / 0.72)
        col.rotation.y = i * 0.45
        pillarGroup.add(col)
      }
      scene.add(pillarGroup)
      for (const legacyName of ['broken-pillars', 'pillar-plinths', 'pillar-gold-collars', 'pillar-cap-stone']) {
        const legacy = scene.getObjectByName(legacyName)
        if (legacy) legacy.visible = false
      }
    })
  }

  // 7. High-Poly Sculpted Blender Ruined Gothic Boulders & Rubble (replaces low-poly dodecahedra!)
  const rocks = createRockInstances(world, random)
  addInstances(
    scene,
    new DodecahedronGeometry(1, 0),
    new MeshStandardMaterial({
      color: 0xffffff,
      map: stoneTex?.wallMap ?? null,
      normalMap: stoneTex?.wallNormal ?? null,
      normalScale: new Vector2(0.75, 0.75),
      roughness: 0.88,
      metalness: 0.08,
    }),
    rocks,
    'fallen-rubble',
  )
  void loadWorldPropModel('env_ruined_boulder').then((boulderTemplate) => {
    if (!boulderTemplate) return
    const fallbackRubble = scene.getObjectByName('fallen-rubble')
    if (fallbackRubble) fallbackRubble.visible = false
    const rubbleGroup = new Group()
    rubbleGroup.name = 'blender-ruined-boulders'
    for (const rock of world.obstacles) {
      if (rock.kind !== 'rock') continue
      const inst = boulderTemplate.clone(true)
      inst.position.set(rock.x, FLOOR_TOP, rock.z)
      inst.scale.set(rock.radius * 0.95, Math.max(0.75, rock.height * 0.68), rock.radius * 0.95)
      inst.rotation.y = (rock.x * 1.3 + rock.z * 0.9)
      rubbleGroup.add(inst)
    }
    scene.add(rubbleGroup)
  })

  // 8. Grand Outer Cathedral Architecture (Buttresses, Flying Arches, Rose Window, Guardian Statues & Sky Lanterns)
  const { banners, lanterns, roseWindowMat } = createOuterCathedralArchitecture(
    scene,
    wallMat,
    brassMat,
    stoneTex?.roseWindowMap ?? null,
    random,
  )
  createGuardianStatues(scene, wallMat, brassMat)

  // 9. Upgraded Eclipsed Shrine + 10 Flickering Bronze Braziers (2 collision + 8 perimeter wall torches)
  const shrineRings = createShrine(scene, shrine, brassMat)
  const animatedFlames: AnimatedFlame[] = []
  for (const obstacle of world.obstacles) {
    if (obstacle.kind === 'brazier') {
      animatedFlames.push(createBrazier(scene, obstacle.x, obstacle.z, obstacle.radius, obstacle.height, animatedFlames.length))
    }
  }
  const perimeterBraziers: ReadonlyArray<readonly [number, number]> = [
    [-4.3, 10.6],
    [4.3, 10.6],
    [-11.6, 5.2],
    [11.6, 5.2],
    [-11.6, -1.2],
    [11.6, -1.2],
    [-4.8, -10.8],
    [4.8, -10.8],
  ]
  for (const [bx, bz] of perimeterBraziers) {
    animatedFlames.push(createBrazier(scene, bx, bz, 0.36, 1.38, animatedFlames.length))
  }

  // 10. Volumetric Drifting Mist Clouds around the Abyss & Cathedral Rim (restrained so stones stay razor-crisp)
  const mistMat = new MeshBasicMaterial({
    color: 0x5c82ae,
    map: stoneTex?.mistMap ?? null,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: DoubleSide,
  })
  const animatedMists: AnimatedMist[] = []
  const mistGeo = new PlaneGeometry(1, 1)
  mistGeo.rotateX(-Math.PI / 2)
  for (let i = 0; i < 24; i += 1) {
    const angle = (i / 24) * Math.PI * 2
    const ringRadius = i % 2 === 0 ? 15.8 : 19.5
    const mx = Math.cos(angle) * ringRadius * 1.05
    const mz = Math.sin(angle) * ringRadius * 0.95
    const mesh = new Mesh(mistGeo, mistMat)
    const size = 9 + (i % 4) * 3.2
    mesh.scale.set(size, 1, size)
    mesh.position.set(mx, -0.35 + (i % 3) * 0.55, mz)
    mesh.rotation.y = random() * Math.PI * 2
    scene.add(mesh)
    animatedMists.push({
      mesh,
      baseX: mx,
      baseZ: mz,
      driftSpeed: 0.16 + (i % 5) * 0.045,
      rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.04 + (i % 3) * 0.015),
      phase: i * 1.3,
    })
  }

  scene.add(createFloorMarkings())

  // 4 Silky Fresnel-Faded Volumetric Cathedral God-Ray Light Shafts (zero hard cone edges!)
  const godRayMat = createGodRayShaderMaterial(0xc6e2ff, 0.085)
  const godRayGeo = new CylinderGeometry(0.75, 2.85, 14.0, 20, 1, true)
  const godRays: Array<{ mesh: Mesh; phase: number }> = []
  for (const [gx, gz, phase] of [
    [-4.5, 7.6, 0.2],
    [4.4, 2.8, 1.8],
    [-4.2, -3.4, 3.1],
    [0.0, -9.2, 4.7],
  ] as const) {
    const shaft = new Mesh(godRayGeo, godRayMat)
    shaft.position.set(gx, 5.4, gz)
    shaft.rotation.set(0.16, 0, -0.24)
    shaft.name = 'volumetric-god-ray'
    scene.add(shaft)
    godRays.push({ mesh: shaft, phase })
  }

  return {
    moonlight,
    setAtmosphere(dungeonId, bloodMoon = false) {
      const atmosphere = bloodMoon ? BLOOD_MOON_MODIFIER.atmosphere : getDungeonRoute(dungeonId).atmosphere
      backgroundColor.setHex(atmosphere.background)
      fog.color.setHex(atmosphere.fog)
      fog.density = atmosphere.fogDensity
      hemiLight.color.setHex(atmosphere.hemiSky)
      hemiLight.groundColor.setHex(atmosphere.hemiGround)
      moonlight.color.setHex(atmosphere.keyLight)
      shrineGlow.color.setHex(atmosphere.shrineGlow)
      for (const l of corridorLights) l.color.setHex(atmosphere.shrineGlow)

      // Tint rim light, mist clouds, and floor mood to match each Dungeon Tier
      const mistTint = bloodMoon
        ? 0xa83844
        : dungeonId === 'cinderVault'
          ? 0xc46c44
          : dungeonId === 'eclipseSpire'
            ? 0x8662c8
            : 0x6c96c4
      mistMat.color.setHex(mistTint)
      rimLight.color.setHex(
        bloodMoon ? 0xe66472 : dungeonId === 'cinderVault' ? 0xf59664 : dungeonId === 'eclipseSpire' ? 0xb084ff : 0x82b0f0,
      )
      mainFloorMat.color.setHex(
        bloodMoon ? 0xa8868c : dungeonId === 'cinderVault' ? 0xb49688 : dungeonId === 'eclipseSpire' ? 0x9c96ba : 0xa6b2c6,
      )
      // Dynamically theme runner carpet, floor sigils, and all 10 brazier flames per Dungeon Tier!
      runnerMat.color.setHex(
        bloodMoon ? 0xff7888 : dungeonId === 'cinderVault' ? 0xd9926c : dungeonId === 'eclipseSpire' ? 0xb68cff : 0xffffff,
      )
      const flameHex = bloodMoon
        ? 0xff2c48
        : dungeonId === 'cinderVault'
          ? 0xff5a18
          : dungeonId === 'eclipseSpire'
            ? 0xa864ff
            : 0xff7824
      const flameTipHex = bloodMoon
        ? 0x8f0a22
        : dungeonId === 'cinderVault'
          ? 0xb8220c
          : dungeonId === 'eclipseSpire'
            ? 0x4c1d96
            : 0xb81e12
      for (const f of animatedFlames) {
        f.flameMat.uniforms.uMid.value.setHex(flameHex)
        f.flameMat.uniforms.uTip.value.setHex(flameTipHex)
        f.haloMat.color.setHex(flameHex)
      }
      roseWindowMat.color.setHex(
        bloodMoon ? 0xff7888 : dungeonId === 'cinderVault' ? 0xffb880 : dungeonId === 'eclipseSpire' ? 0xd2b4ff : 0xffffff,
      )
      for (let i = 0; i < rotatingSigils.length; i += 1) {
        const sigilHex = bloodMoon
          ? 0xff3b52
          : dungeonId === 'cinderVault'
            ? 0xff7c34
            : dungeonId === 'eclipseSpire'
              ? 0xb47aff
              : i === 3 ? 0xff5a42 : i === 0 ? 0x8cc8ff : 0xf4b25e
        rotatingSigils[i].mat.color.setHex(sigilHex)
      }
      godRayMat.uniforms.uColor.value.setHex(
        bloodMoon ? 0xff4c62 : dungeonId === 'cinderVault' ? 0xffa652 : dungeonId === 'eclipseSpire' ? 0xc494ff : 0xc6e2ff,
      )
    },
    update(elapsedSeconds: number) {
      godRayMat.uniforms.uTime.value = elapsedSeconds
      godRayMat.uniforms.uOpacity.value = 0.075 + Math.sin(elapsedSeconds * 1.15) * 0.018
      for (const ray of godRays) {
        ray.mesh.rotation.y = Math.sin(elapsedSeconds * 0.35 + ray.phase) * 0.12
      }
      // Organic warm firelight flicker across all 6 cathedral light pools
      for (const entry of animatedLights) {
        const wave = Math.sin(elapsedSeconds * 5.6 + entry.phase) * 0.13
          + Math.sin(elapsedSeconds * 12.4 + entry.phase * 1.7) * 0.06
        entry.light.intensity = entry.baseIntensity * (1 + wave)
      }
      // Animated GLSL licking fire flames & ground light halos
      for (const f of animatedFlames) {
        const pulse = Math.sin(elapsedSeconds * 7.8 + f.phase)
        f.flameMat.uniforms.uTime.value = elapsedSeconds + f.phase
        f.flameGroup.scale.set(1 + pulse * 0.04, 1 + Math.cos(elapsedSeconds * 11.4 + f.phase) * 0.08, 1 - pulse * 0.04)
        f.flameGroup.position.y = f.baseY + pulse * 0.015
        f.halo.scale.setScalar(1 + pulse * 0.08)
      }
      // Slowly rotating floor rune sigils
      for (const s of rotatingSigils) {
        s.mesh.rotation.z = elapsedSeconds * s.speed
        s.mat.opacity = s.baseOpacity * (0.86 + Math.sin(elapsedSeconds * 2.2 + s.speed * 10) * 0.14)
      }
      // Shrine celestial rings & shard bob
      if (shrineRings) {
        shrineRings.ringA.rotation.z = elapsedSeconds * 0.65
        shrineRings.ringB.rotation.x = Math.PI / 2 + Math.sin(elapsedSeconds * 0.9) * 0.32
        shrineRings.ringB.rotation.z = -elapsedSeconds * 0.85
        shrineRings.shard.position.y = 2.35 + Math.sin(elapsedSeconds * 2.1) * 0.12
        shrineRings.shard.rotation.y = elapsedSeconds * 0.8
      }
      // Gently swaying cathedral banners & drifting sanctuary sky lanterns
      for (let i = 0; i < banners.length; i += 1) {
        banners[i].rotation.x = 0.06 + Math.sin(elapsedSeconds * 1.9 + i * 0.9) * 0.08
      }
      for (let i = 0; i < lanterns.length; i += 1) {
        const l = lanterns[i]
        l.group.position.y = l.baseY + Math.sin(elapsedSeconds * 1.25 + l.phase) * 0.32
        l.group.rotation.y = elapsedSeconds * 0.35 + l.phase
      }
      // Volumetric drifting ground mist
      for (const m of animatedMists) {
        m.mesh.position.x = m.baseX + Math.sin(elapsedSeconds * m.driftSpeed + m.phase) * 1.4
        m.mesh.position.z = m.baseZ + Math.cos(elapsedSeconds * m.driftSpeed * 0.8 + m.phase) * 1.1
        m.mesh.rotation.y = m.phase + elapsedSeconds * m.rotSpeed
      }
    },
  }
}

function createAccentTileInstances(world: ArenaWorld, random: () => number): InstanceSpec[] {
  const instances: InstanceSpec[] = []
  const columns = 15
  const rows = 14
  const spacing = 1.75
  const startX = -(columns - 1) * spacing / 2
  const startZ = -(rows - 1) * spacing / 2

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = startX + column * spacing
      const z = startZ + row * spacing
      if (Math.abs(x) < 2.2) continue // keep central gilded runner clean
      if (Math.abs(x) > world.bounds.maxX - 0.3 || Math.abs(z) > world.bounds.maxZ - 0.3) continue
      if ((row * 13 + column * 19) % 5 !== 0) continue

      const tileHeight = TILE_THICKNESS * 0.24
      instances.push({
        position: [x, FLOOR_TOP - tileHeight / 2 + 0.004, z],
        scale: [1.35 + random() * 0.25, tileHeight, 1.35 + random() * 0.25],
        rotationY: (random() - 0.5) * 0.02,
        color: TILE_COLORS[Math.floor(random() * TILE_COLORS.length)],
      })
    }
  }
  return instances
}

function createOuterCathedralArchitecture(
  scene: Group,
  wallMat: MeshStandardMaterial,
  brassMat: MeshStandardMaterial,
  roseWindowMap: import('three').Texture | null,
  random: () => number,
): {
  banners: Group[]
  lanterns: Array<{ group: Group; baseY: number; phase: number }>
  roseWindowMat: MeshBasicMaterial
} {
  const group = new Group()
  group.name = 'outer-cathedral-architecture'

  const bannerMat = new MeshStandardMaterial({
    color: 0x7c1c28,
    roughness: 0.82,
    metalness: 0.12,
    side: DoubleSide,
  })
  const monolithMat = new MeshStandardMaterial({
    color: 0x2a3140,
    roughness: 0.84,
    metalness: 0.18,
  })
  const lanternCoreMat = new MeshBasicMaterial({
    color: 0xffc66e,
    transparent: true,
    opacity: 0.92,
  })
  const lanternGlowMat = new MeshBasicMaterial({
    color: 0xff9438,
    transparent: true,
    opacity: 0.24,
    blending: AdditiveBlending,
    depthWrite: false,
  })

  const banners: Group[] = []
  const lanterns: Array<{ group: Group; baseY: number; phase: number }> = []

  // Towering Shadow-Casting Gothic Buttress Columns + Flying Arch Ribs flanking East & West outer rims
  for (const side of [-1, 1]) {
    for (const z of [-10, -5, 0, 5, 10]) {
      const h = 6.8 + (Math.abs(z) === 10 ? 2.0 : random() * 1.4)
      const col = new Mesh(new BoxGeometry(1.22, h, 1.22), wallMat)
      col.position.set(side * 14.5, h / 2 - 0.4, z)
      col.castShadow = true
      col.receiveShadow = true
      group.add(col)

      // Sweeping inward flying buttress rib that casts dramatic cathedral shadow bands onto the floor
      const flyingRib = new Mesh(new BoxGeometry(3.4, 0.52, 0.56), wallMat)
      flyingRib.position.set(side * 13.1, h - 1.2, z)
      flyingRib.rotation.z = side * 0.48
      flyingRib.castShadow = true
      group.add(flyingRib)

      // Tapered gothic pinnacle spire on top of each buttress
      const spire = new Mesh(new ConeGeometry(0.76, 2.6, 4), wallMat)
      spire.rotation.y = Math.PI / 4
      spire.position.set(side * 14.5, h + 0.85, z)
      spire.castShadow = true
      group.add(spire)

      // Burnished gold trim ring halfway up
      const trim = new Mesh(new BoxGeometry(1.36, 0.16, 1.36), brassMat)
      trim.position.set(side * 14.5, 3.2, z)
      group.add(trim)

      // Hanging crimson-gold cathedral banner facing inward
      if (Math.abs(z) <= 5) {
        const bannerPivot = new Group()
        bannerPivot.position.set(side * 13.8, 4.4, z)
        bannerPivot.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2
        const cloth = new Mesh(new PlaneGeometry(0.95, 2.65), bannerMat)
        cloth.position.y = -1.32
        cloth.castShadow = true
        const goldBar = new Mesh(new BoxGeometry(1.15, 0.1, 0.1), brassMat)
        const goldHem = new Mesh(new BoxGeometry(0.95, 0.08, 0.04), brassMat)
        goldHem.position.y = -2.58
        bannerPivot.add(cloth, goldBar, goldHem)
        group.add(bannerPivot)
        banners.push(bannerPivot)
      }

      // Warm glowing floating Sanctuary Sky Lantern beside every buttress
      const lanternGroup = new Group()
      const baseY = 4.9 + (Math.abs(z) % 3) * 0.65
      lanternGroup.position.set(side * 12.2, baseY, z + side * 0.8)
      const body = new Mesh(new CylinderGeometry(0.22, 0.18, 0.46, 6), lanternCoreMat)
      const capTop = new Mesh(new ConeGeometry(0.3, 0.18, 6), brassMat)
      capTop.position.y = 0.28
      const capBot = new Mesh(new CylinderGeometry(0.18, 0.12, 0.1, 6), brassMat)
      capBot.position.y = -0.24
      const aura = new Mesh(new OctahedronGeometry(0.68, 1), lanternGlowMat)
      lanternGroup.add(body, capTop, capBot, aura)
      group.add(lanternGroup)
      lanterns.push({ group: lanternGroup, baseY, phase: (z + 12) * 0.45 + side })
    }
  }

  // Grand North Sanctum Twin-Spire Cathedral Archway framing the Boss & Exit Portal (z = -14.1)
  for (const x of [-4.2, 4.2]) {
    const tower = new Mesh(new BoxGeometry(1.65, 9.6, 1.65), wallMat)
    tower.position.set(x, 4.4, -14.1)
    tower.castShadow = true
    tower.receiveShadow = true
    group.add(tower)

    const cap = new Mesh(new ConeGeometry(1.15, 3.2, 4), wallMat)
    cap.rotation.y = Math.PI / 4
    cap.position.set(x, 10.6, -14.1)
    cap.castShadow = true
    group.add(cap)

    const goldRing = new Mesh(new BoxGeometry(1.85, 0.22, 1.85), brassMat)
    goldRing.position.set(x, 6.4, -14.1)
    group.add(goldRing)
  }
  // Pointed Gothic arch beams connecting the two North towers
  const leftArch = new Mesh(new BoxGeometry(5.1, 0.85, 1.25), wallMat)
  leftArch.position.set(-2.0, 7.35, -14.1)
  leftArch.rotation.z = 0.36
  leftArch.castShadow = true
  group.add(leftArch)
  const rightArch = new Mesh(new BoxGeometry(5.1, 0.85, 1.25), wallMat)
  rightArch.position.set(2.0, 7.35, -14.1)
  rightArch.rotation.z = -0.36
  rightArch.castShadow = true
  group.add(rightArch)
  // Radiant golden Eclipse Crest at the apex of the North Arch
  const crest = new Mesh(new TorusGeometry(0.85, 0.11, 8, 24), brassMat)
  crest.position.set(0, 8.5, -13.95)
  crest.castShadow = true
  group.add(crest)

  // Colossal Glowing Gothic Stained-Glass Rose Window set cleanly inside the North Arch sightline
  const roseWindowGroup = new Group()
  roseWindowGroup.name = 'cathedral-rose-window'
  roseWindowGroup.position.set(0, 4.35, -13.92)
  const roseWindowMat = new MeshBasicMaterial({
    color: 0xffffff,
    map: roseWindowMap,
    transparent: true,
    opacity: 0.94,
    side: DoubleSide,
  })
  const roseGlass = new Mesh(new CircleGeometry(2.05, 32), roseWindowMat)
  roseWindowGroup.add(roseGlass)
  const roseStoneRim = new Mesh(new TorusGeometry(2.1, 0.18, 10, 32), wallMat)
  roseStoneRim.castShadow = true
  roseWindowGroup.add(roseStoneRim)
  const roseGoldRing = new Mesh(new TorusGeometry(1.94, 0.065, 8, 32), brassMat)
  roseGoldRing.position.z = 0.06
  roseWindowGroup.add(roseGoldRing)
  const roseBackGlow = new Mesh(
    new CircleGeometry(2.38, 24),
    new MeshBasicMaterial({
      color: 0xdca064,
      transparent: true,
      opacity: 0.16,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  )
  roseBackGlow.position.z = -0.08
  roseWindowGroup.add(roseBackGlow)
  group.add(roseWindowGroup)

  // Distant abyssal obsidian spires & jagged mountain monoliths rising from the mist
  const spireCoords: ReadonlyArray<readonly [number, number, number, number]> = [
    [-21, -17, 3.2, 16],
    [-12, -21, 2.8, 19],
    [0, -23, 3.8, 22],
    [13, -20, 3.0, 18],
    [22, -15, 3.4, 15],
    [-22, 2, 2.6, 13],
    [22, 3, 2.9, 14],
  ]
  for (const [sx, sz, rad, h] of spireCoords) {
    const spire = new Mesh(new ConeGeometry(rad, h, 5), monolithMat)
    spire.position.set(sx, h * 0.34 - 4.5, sz)
    spire.rotation.y = random() * Math.PI
    group.add(spire)
  }

  scene.add(group)
  return { banners, lanterns, roseWindowMat }
}

/**
 * 4 Towering Sculpted Gothic Guardian Knight Statues flanking the Sanctum perimeter,
 * built with lofted plate armor, pauldrons, hooded heads, and grounded cathedral greatswords.
 */
function createGuardianStatues(
  scene: Group,
  wallMat: MeshStandardMaterial,
  brassMat: MeshStandardMaterial,
): void {
  const statueGroup = new Group()
  statueGroup.name = 'cathedral-guardian-statues'
  const stoneArmorColor = 0x5c6678
  const stoneDarkColor = 0x3b4252
  const stoneTrimColor = 0x8690a0
  const bladeMat = new MeshStandardMaterial({
    color: 0x6b7485,
    roughness: 0.54,
    metalness: 0.45,
  })

  const placements: ReadonlyArray<readonly [number, number, number]> = [
    [-13.5, 7.5, Math.PI / 2],
    [13.5, 7.5, -Math.PI / 2],
    [-13.5, -7.5, Math.PI / 2],
    [13.5, -7.5, -Math.PI / 2],
  ]

  for (const [sx, sz, yaw] of placements) {
    const guardian = new Group()
    guardian.name = 'gothic-guardian-statue'
    guardian.position.set(sx, FLOOR_TOP, sz)
    guardian.rotation.y = yaw

    // Stepped stone pedestal
    const plinthBase = new Mesh(new BoxGeometry(1.75, 0.36, 1.75), wallMat)
    plinthBase.position.y = 0.18
    plinthBase.castShadow = true
    plinthBase.receiveShadow = true
    guardian.add(plinthBase)

    const plinthMid = new Mesh(new BoxGeometry(1.38, 0.48, 1.38), wallMat)
    plinthMid.position.y = 0.6
    plinthMid.castShadow = true
    plinthMid.receiveShadow = true
    guardian.add(plinthMid)

    const plinthTrim = new Mesh(new BoxGeometry(1.46, 0.08, 1.46), brassMat)
    plinthTrim.position.y = 0.86
    guardian.add(plinthTrim)

    // Sculpted towering hooded stone knight body (scaled up for monumental cathedral silhouette)
    const figure = new Group()
    figure.position.y = 0.9
    figure.scale.setScalar(1.36)

    const robeBody = plate([
      [0.0, 0.42, 0.36, 0, 0, stoneDarkColor],
      [0.55, 0.34, 0.28, 0, 0.02, stoneArmorColor],
      [0.92, 0.28, 0.24, 0, 0.04, stoneDarkColor],
      [1.38, 0.42, 0.3, 0, 0.08, stoneArmorColor],
      [1.62, 0.38, 0.26, 0, 0.06, stoneTrimColor],
      [1.76, 0.2, 0.18, 0, 0, stoneDarkColor],
    ], 0.075, 20)
    robeBody.material.roughness = 0.78
    robeBody.material.metalness = 0.18
    robeBody.castShadow = true
    robeBody.receiveShadow = true
    figure.add(robeBody)

    // Sculpted stone pauldrons
    for (const side of [-1, 1]) {
      const shoulder = pauldron(side, stoneTrimColor)
      shoulder.material.roughness = 0.76
      shoulder.material.metalness = 0.22
      shoulder.position.set(side * 0.44, 1.48, 0)
      shoulder.scale.set(1.05, 1.0, 1.0)
      shoulder.castShadow = true
      figure.add(shoulder)
    }

    // Hooded knight helm & visor
    const hood = plate([
      [1.72, 0.22, 0.24, 0, 0.04, stoneArmorColor],
      [1.96, 0.25, 0.27, 0.01, 0.05, stoneArmorColor],
      [2.16, 0.19, 0.22, -0.02, 0, stoneDarkColor],
      [2.28, 0.03, 0.04, -0.08, 0, stoneDarkColor],
    ], 0.05, 16)
    hood.material.roughness = 0.8
    hood.material.metalness = 0.16
    hood.castShadow = true
    figure.add(hood)

    // Grounded two-handed cathedral greatsword planted directly in front of the knight
    const sword = new Group()
    sword.position.set(0, 0.02, 0.36)
    const blade = new Mesh(new BoxGeometry(0.14, 1.38, 0.045), bladeMat)
    blade.position.y = 0.69
    blade.castShadow = true
    const crossguard = new Mesh(new BoxGeometry(0.56, 0.09, 0.09), brassMat)
    crossguard.position.y = 1.38
    crossguard.castShadow = true
    const grip = new Mesh(new CylinderGeometry(0.035, 0.04, 0.34, 8), wallMat)
    grip.position.y = 1.56
    const pommel = new Mesh(new OctahedronGeometry(0.068, 0), brassMat)
    pommel.position.y = 1.76
    sword.add(blade, crossguard, grip, pommel)
    figure.add(sword)

    guardian.add(figure)
    statueGroup.add(guardian)

    const fallbackChildren = [...guardian.children]
    void loadWorldPropModel('env_guardian_statue').then((model) => {
      if (!model || !guardian.parent) return
      model.scale.setScalar(1.06)
      guardian.add(model)
      for (const ch of fallbackChildren) ch.visible = false
    })
  }

  scene.add(statueGroup)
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
      // Leave clean dramatic view opening at the north archway center
      if (sideIndex === 0 && Math.abs(-side.length / 2 + (index + 0.5) * segmentWidth) < 2.2) continue
      if ((index + sideIndex * 3) % 13 === 5 || (index + sideIndex * 5) % 17 === 9) continue

      const along = -side.length / 2 + (index + 0.5) * segmentWidth
      const height = 1.25 + random() * 1.25
      const alongX = side.rotationY === 0 ? along : 0
      const alongZ = side.rotationY === 0 ? 0 : along
      const baseX = side.centerX + alongX
      const baseZ = side.centerZ + alongZ

      blocks.push({
        position: [baseX, FLOOR_TOP + height / 2 - 0.04, baseZ],
        scale: [segmentWidth * (0.9 + random() * 0.08), height, 1.15],
        rotationY: side.rotationY + (random() - 0.5) * 0.03,
        color: WALL_COLORS[Math.floor(random() * WALL_COLORS.length)],
      })

      if (index % 3 === 1) {
        const upperHeight = 0.36 + random() * 0.5
        blocks.push({
          position: [baseX, FLOOR_TOP + height + upperHeight / 2 - 0.02, baseZ],
          scale: [segmentWidth * (0.44 + random() * 0.16), upperHeight, 0.98],
          rotationY: side.rotationY + (random() - 0.5) * 0.06,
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
    const height = obstacle.height * (0.66 + random() * 0.34)
    blocks.push({
      position: [
        obstacle.x + localX * cosine,
        FLOOR_TOP + height / 2 - 0.03,
        obstacle.z - localX * sine,
      ],
      scale: [segmentWidth * 0.94, height, obstacle.depth * (1.05 + random() * 0.1)],
      rotationY: obstacle.rotation + (random() - 0.5) * 0.03,
      color: WALL_COLORS[Math.floor(random() * WALL_COLORS.length)],
    })

    if (index % 2 === 0) {
      const capHeight = 0.28 + random() * 0.38
      blocks.push({
        position: [
          obstacle.x + localX * cosine,
          FLOOR_TOP + height + capHeight / 2 - 0.02,
          obstacle.z - localX * sine,
        ],
        scale: [segmentWidth * 0.48, capHeight, obstacle.depth * 0.94],
        rotationY: obstacle.rotation + (random() - 0.5) * 0.06,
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

function createShrine(
  scene: Group,
  obstacle: ArenaObstacle | undefined,
  brassMat: MeshStandardMaterial,
): { ringA: Mesh; ringB: Mesh; shard: Mesh } | null {
  if (!obstacle || obstacle.kind !== 'shrine') return null

  const shrine = new Group()
  shrine.name = 'eclipsed-shrine'
  shrine.position.set(obstacle.x, 0, obstacle.z)
  shrine.rotation.y = obstacle.rotation

  const iron = new MeshStandardMaterial({
    color: 0x353c48,
    roughness: 0.56,
    metalness: 0.58,
  })
  const stone = new MeshStandardMaterial({
    color: 0x6c7280,
    roughness: 0.82,
    metalness: 0.14,
  })
  const ember = new MeshStandardMaterial({
    color: 0xffc878,
    emissive: 0xff6e24,
    emissiveIntensity: 1.85,
    roughness: 0.2,
    metalness: 0.2,
  })

  // Two-tier carved dais plinth
  const plinthBase = new Mesh(new BoxGeometry(4.0, 0.32, 2.8), stone)
  plinthBase.position.set(0, 0.16, 0)
  shrine.add(plinthBase)

  const plinthTop = new Mesh(new BoxGeometry(3.45, 0.34, 2.3), iron)
  plinthTop.position.set(0, 0.48, 0)
  shrine.add(plinthTop)

  const backstone = new Mesh(new BoxGeometry(1.15, obstacle.height, 0.82), stone)
  backstone.position.set(0, obstacle.height / 2 + 0.54, -0.58)
  shrine.add(backstone)

  const crown = new Mesh(new ConeGeometry(0.95, 1.35, 4), brassMat)
  crown.rotation.y = Math.PI / 4
  crown.position.set(0, obstacle.height + 0.95, -0.58)
  shrine.add(crown)

  // Floating luminous crystal relic + twin celestial orbital rings + vertical beam
  const shard = new Mesh(new OctahedronGeometry(0.42, 0), ember)
  shard.scale.set(0.62, 1.85, 0.62)
  shard.position.set(0, 2.35, 0.6)
  shrine.add(shard)

  const ringA = new Mesh(new TorusGeometry(0.86, 0.055, 8, 32), brassMat)
  ringA.position.set(0, 2.35, 0.6)
  shrine.add(ringA)

  const ringB = new Mesh(new TorusGeometry(1.12, 0.04, 8, 32), brassMat)
  ringB.rotation.x = Math.PI / 2
  ringB.position.set(0, 2.35, 0.6)
  shrine.add(ringB)

  const beam = new Mesh(
    new CylinderGeometry(0.28, 0.68, 4.6, 16, 1, true),
    new MeshBasicMaterial({
      color: 0xffb85c,
      transparent: true,
      opacity: 0.16,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  )
  beam.position.set(0, 2.6, 0.6)
  shrine.add(beam)

  scene.add(shrine)
  // Upgrade procedural grey monolith boxes with our high-poly Blender Gothic Cathedral Altar!
  void loadWorldPropModel('env_cathedral_altar').then((altarModel) => {
    if (!altarModel) return
    plinthBase.visible = false
    plinthTop.visible = false
    backstone.visible = false
    crown.visible = false
    shard.visible = false
    ringA.visible = false
    ringB.visible = false
    altarModel.scale.setScalar(1.22)
    shrine.add(altarModel)
  })
  return { ringA, ringB, shard }
}

function createBrazier(
  scene: Group,
  x: number,
  z: number,
  radius: number,
  height: number,
  index: number,
): AnimatedFlame {
  const brazier = new Group()
  brazier.name = 'cold-iron-brazier'
  brazier.position.set(x, FLOOR_TOP, z)

  const iron = new MeshStandardMaterial({
    color: 0x3b404c,
    roughness: 0.58,
    metalness: 0.68,
  })
  const goldTrim = new MeshStandardMaterial({
    color: 0xd49d4a,
    roughness: 0.35,
    metalness: 0.8,
  })
  const flameMat = createFireFlameShaderMaterial(0xfff4c2, 0xff7824, 0xb81e12)

  const pedestal = new Mesh(new CylinderGeometry(radius * 0.78, radius * 1.05, 0.34, 12), iron)
  pedestal.position.y = 0.17
  pedestal.castShadow = true
  brazier.add(pedestal)

  const stem = new Mesh(new CylinderGeometry(radius * 0.36, radius * 0.54, height * 0.58, 12), iron)
  stem.position.y = 0.34 + height * 0.29
  stem.castShadow = true
  brazier.add(stem)

  const bowl = new Mesh(new CylinderGeometry(radius * 0.95, radius * 0.62, 0.28, 12), iron)
  bowl.position.y = height * 0.74
  bowl.castShadow = true
  brazier.add(bowl)

  const brazierFallback = [pedestal, stem, bowl]
  void loadWorldPropModel('env_brazier').then((model) => {
    if (!model || !brazier.parent) return
    const scaleY = (height * 0.84) / 1.4
    const scaleXZ = Math.max(0.68, radius / 0.5)
    model.scale.set(scaleXZ, scaleY, scaleXZ)
    brazier.add(model)
    for (const part of brazierFallback) part.visible = false
  })

  const rim = new Mesh(new TorusGeometry(radius * 0.94, 0.045, 8, 20), goldTrim)
  rim.rotation.x = Math.PI / 2
  rim.position.y = height * 0.86
  brazier.add(rim)

  // Crossed 3-plane animated GLSL licking fire tongues (zero hard cone silhouette!)
  const baseY = height * 0.88 + 0.44
  const flameGroup = new Group()
  flameGroup.name = 'brazier-glsl-fire'
  flameGroup.position.y = baseY
  const flameGeo = new PlaneGeometry(0.76, 1.08)
  for (const rotY of [0, Math.PI / 3, (Math.PI * 2) / 3]) {
    const sheet = new Mesh(flameGeo, flameMat)
    sheet.rotation.y = rotY
    flameGroup.add(sheet)
  }
  brazier.add(flameGroup)

  // Warm ambient firelight glow pool projected on the stone around the brazier
  const haloMat = new MeshBasicMaterial({
    color: 0xff8c38,
    transparent: true,
    opacity: 0.14,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  const halo = new Mesh(new RingGeometry(0.15, radius * 4.4, 24), haloMat)
  halo.rotation.x = -Math.PI / 2
  halo.position.y = 0.02
  brazier.add(halo)

  scene.add(brazier)
  return { flameGroup, flameMat, halo, haloMat, phase: index * 1.17, baseY }
}

function createFloorMarkings(): LineSegments {
  const positions: number[] = []
  const centerY = FLOOR_TOP + 0.012

  const cracks = [
    [[-7.4, -2.4], [-6.9, -2.1], [-6.6, -1.4], [-6.1, -1.15]],
    [[6.5, 2.7], [6.9, 2.3], [6.6, 1.7], [7.3, 1.2]],
    [[-3.9, 6.1], [-3.4, 5.7], [-3.3, 5.1], [-2.7, 4.8]],
    [[3.8, -5.7], [3.1, -5.2], [3.5, -4.7], [2.8, -4.3]],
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
    color: 0xc2aa86,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  })

  const markings = new LineSegments(geometry, material)
  markings.name = 'etched-stone-and-cracks'
  return markings
}

function addInstances(
  scene: Group,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  instances: readonly InstanceSpec[],
  name: string,
): void {
  if (instances.length === 0) return

  const mesh = new InstancedMesh(geometry, material, instances.length)
  const transform = new Object3D()
  mesh.name = name
  mesh.receiveShadow = true
  mesh.castShadow = name !== 'broken-stone-floor'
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
