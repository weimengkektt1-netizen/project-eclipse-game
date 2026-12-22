import {
  AdditiveBlending, BoxGeometry, Color, CylinderGeometry, DirectionalLight, DodecahedronGeometry,
  FogExp2, Group, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, OctahedronGeometry, PlaneGeometry, PointLight, RingGeometry, TorusGeometry, Vector2,
} from 'three'
import type { BufferGeometry, Material, Scene } from 'three'
import { BLOOD_MOON_MODIFIER, getDungeonRoute } from '../dungeon/dungeonRoutes'
import { DECKS } from '../dungeon/terrain'
import type { DungeonId } from '../dungeon/types'
import type { ArenaWorld } from '../world'
import { createAbyss } from './abyss'
import { createGothicStoneTextures } from './proceduralTextures'
import { getCombatVfxTextures } from './runeTextures'
import { createGodRayShaderMaterial } from './shaderVfx'

type Instance = [x: number, y: number, z: number, width: number, height: number, depth: number, yaw?: number]

function batch(root: Group, geometry: BufferGeometry, material: Material, specs: Instance[], casts = false): InstancedMesh {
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
  const lava = id === 'cinderVault'
  const ember = lava ? 0xff782b : 0x98caff
  const abyss = createAbyss(lava)
  root.add(abyss)
  const sky = new Color()
  const haze = new FogExp2(0x150f20, 0.024)
  scene.background = sky
  scene.fog = haze
  const moonlight = new DirectionalLight(0xffffff, 2.45)
  moonlight.position.set(-16.5, 13.8, -5.0)
  const rim = new DirectionalLight(lava ? 0xff9159 : 0xa498ff, 1.38)
  rim.position.set(8, 9, -12)
  const hemisphere = new HemisphereLight(0xffffff, 0x221223, 1.26)
  root.add(moonlight, rim, hemisphere)

  const stone = createGothicStoneTextures()
  const runes = getCombatVfxTextures()
  const brass = new MeshStandardMaterial({ color: lava ? 0xda9351 : 0xcdb2eb, metalness: 0.63, roughness: 0.38 })
  const base = new MeshStandardMaterial({ color: lava ? 0x312729 : 0x2d274a, roughness: 0.76, metalness: 0.28 })
  const slate = new MeshStandardMaterial({
    color: lava ? 0xb48872 : 0xaba4d4,
    map: stone?.floorMap ?? null,
    normalMap: stone?.floorNormal ?? null,
    normalScale: new Vector2(0.82, 0.82),
    roughnessMap: stone?.floorRoughness ?? null,
    roughness: lava ? 0.68 : 0.48,
    metalness: lava ? 0.14 : 0.36,
  })
  const fire = new MeshStandardMaterial({ color: ember, emissive: ember, emissiveIntensity: 1.62 })
  const rune = new MeshBasicMaterial({
    color: ember, map: runes?.runeCircle ?? null, transparent: true, blending: AdditiveBlending,
    opacity: 0.65, depthWrite: false,
  })
  const slabs: Instance[] = [], edging: Instance[] = [], seams: Instance[] = []
  const supports: Instance[] = [], crowns: Instance[] = [], lenses: Instance[] = []
  const bordering = (x: number, z: number, w: number, d: number) => {
    if (w <= 0 || d <= 0) return
    edging.push([x, 0.005, z, w, 0.094, d])
    seams.push([x, 0.054, z, w * (d > w ? 0.27 : 1), 0.025, d * (d > w ? 1 : 0.27)])
  }
  const decks = DECKS[id]
  for (const [i, [start, end, left, right]] of decks.entries()) {
    const x = (left + right) / 2, z = (start + end) / 2, width = right - left, depth = end - start
    slabs.push([x, -0.474, z, width, 0.9, depth])
    const tile = new PlaneGeometry(width, depth)
    tile.rotateX(-Math.PI / 2)
    const uv = tile.getAttribute('uv')
    // Match UV scale to the nine repeats shared with the cathedral.
    for (let k = 0; k < uv.count; k++) {
      uv.setXY(k, (left + uv.getX(k) * width) / 30, (-end + uv.getY(k) * depth) / 30)
    }
    const deck = new Mesh(tile, slate)
    deck.name = id + '-deck-' + i
    deck.position.set(x, -0.014, z)
    deck.receiveShadow = true
    root.add(deck)
    bordering(left + 0.08, z, 0.16, depth)
    bordering(right - 0.08, z, 0.16, depth)
    for (const neighbor of [i - 1, i + 1]) {
      const edgeZ = neighbor < i ? start + 0.08 : end - 0.08
      const outline = decks[neighbor]
      if (!outline) bordering(x, edgeZ, width, 0.16)
      else {
        bordering((left + outline[2]) / 2, edgeZ, outline[2] - left, 0.16)
        bordering((right + outline[3]) / 2, edgeZ, right - outline[3], 0.16)
      }
    }
    if (depth < 3) {
      // Individually inlaid bridge treads.
      for (let step = start + 0.18; step < end; step += 0.46) {
        edging.push([x, -0.002, step, width - 0.4, 0.038, 0.055])
      }
    }
  }

  const seals: Mesh[] = []
  const rings: Mesh[] = []
  const ringGeometry = new TorusGeometry(1, 0.012, 5, 72)
  const sealGeometry = new PlaneGeometry(1, 1)
  for (const z of [10.04, 3.45, -3.3, -8.68]) {
    const seal = new Mesh(sealGeometry, rune)
    seal.rotation.x = -Math.PI / 2
    seal.position.set(0, 0.016, z)
    seal.scale.setScalar(z === -8.68 ? 4.48 : 3.38)
    seals.push(seal)
    root.add(seal)
    if (!lava) {
      const circle = new Mesh(new RingGeometry(1.89, 1.937, 68), brass)
      circle.position.set(0, 0.004, z)
      circle.rotation.x = -Math.PI / 2
      root.add(circle)
      for (let i = 0; i < 24; i++) {
        const a = i * Math.PI / 12
        edging.push([Math.sin(a) * 1.82, 0.002, z + Math.cos(a) * 1.82, 0.04, 0.022, i % 3 === 0 ? 0.23 : 0.11, a])
      }
    }
    const light = new PointLight(ember, lava ? 8.8 : 6.4, 9, 1.7)
    light.position.set(z > 0 ? -2.9 : 2.9, 2.1, z)
    root.add(light)
  }
  for (const obstacle of world.obstacles) {
    if (obstacle.kind !== 'pillar') continue
    const { x, z, height: h } = obstacle
    supports.push([x, h * 0.5, z, 0.53, h, 0.53], [x, 0.15, z, 0.71, 0.3, 0.71])
    crowns.push([x, h - 0.1, z, 0.63, 0.22, 0.63], [x, 0.36, z, 0.6, 0.1, 0.6])
    lenses.push([x, h + 0.5, z, 0.32, 0.68, 0.32])
    if (lava) {
      for (const sign of [-1, 1]) {
        seams.push([x + 0.24 * sign, h / 2, z + 0.37, 0.066, h - 0.36, 0.074])
      }
    } else {
      const ring = new Mesh(ringGeometry, fire)
      ring.scale.setScalar(0.59)
      ring.position.set(x, h + 0.5, z)
      rings.push(ring)
      root.add(ring)
    }
  }
  const box = new BoxGeometry()
  batch(root, box, base, slabs, true)
  batch(root, box, brass, edging)
  batch(root, box, fire, seams)
  batch(root, new CylinderGeometry(0.83, 1, 1, lava ? 6 : 8), base, supports, true)
  batch(root, new CylinderGeometry(1, 1, 1, 8), brass, crowns)
  batch(root, new OctahedronGeometry(1), fire, lenses)

  // A broken ring of basalt needles or suspended stone fragments beyond the playable lanes.
  const fragments: Instance[] = []
  for (let i = 0; i < 90; i++) {
    const sign = i % 2 ? 1 : -1
    const x = sign * (9.1 + (i * 5.77 % 8)), z = -18 + (i * 4.21 % 34)
    const s = 0.35 + (i * 0.718 % 1.1)
    const h = lava ? 1.6 + 2.8 * s : 0.24 + 0.58 * s
    const y = lava ? -1.9 : -3.8 + 2.9 * Math.sin(i * 4.9)
    fragments.push([x, y, z, s, h, s, i * 0.52])
  }
  const rubble = batch(root, lava ? new CylinderGeometry(0.64, 1, 1, 6) : new DodecahedronGeometry(1), base, fragments)
  if (!lava) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const ring = new Mesh(ringGeometry, i === 1 ? fire : brass)
        ring.position.set(8.65 * side, -1.65, -1.35)
        ring.scale.setScalar(2.1 + 0.42 * i)
        rings.push(ring)
        root.add(ring)
      }
    }
  }
  // Soft Fresnel-faded Volumetric atmosphere shafts (zero hard cone edges!)
  const stageBeamGeo = new CylinderGeometry(lava ? 0.65 : 0.55, lava ? 1.75 : 1.95, 15.5, 18, 1, true)
  const stageBeamMat = createGodRayShaderMaterial(lava ? 0xff9448 : 0xb8a8ff, lava ? 0.095 : 0.088)
  const stageBeams: Mesh[] = []
  const beamAnchors: ReadonlyArray<readonly [number, number]> = [
    [-3.6, 8.8],
    [3.8, 2.2],
    [-3.4, -3.4],
    [3.2, -9.2],
  ]
  for (let i = 0; i < beamAnchors.length; i += 1) {
    const [bx, bz] = beamAnchors[i]
    const beam = new Mesh(stageBeamGeo, stageBeamMat)
    beam.name = 'volumetric-stage-beam'
    beam.position.set(bx, 6.2, bz)
    beam.rotation.z = lava ? (i % 2 === 0 ? 0.08 : -0.08) : (i % 2 === 0 ? -0.24 : 0.22)
    beam.rotation.x = lava ? 0.04 : 0.1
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
      stageBeamMat.uniforms.uColor.value.setHex(bloodMoon ? 0xff5268 : (lava ? 0xff9448 : 0xb8a8ff))
    },
    update(t: number) {
      abyss.material.uniforms.time.value = t
      fire.emissiveIntensity = 1.45 + Math.sin(t * (lava ? 4 : 1.8)) * 0.25
      stageBeamMat.uniforms.uTime.value = t
      stageBeamMat.uniforms.uOpacity.value = (lava ? 0.09 : 0.082) + Math.sin(t * (lava ? 1.6 : 0.85)) * 0.02
      for (let i = 0; i < stageBeams.length; i += 1) {
        stageBeams[i].scale.x = 0.94 + Math.sin(t * 0.9 + i * 1.3) * 0.08
      }
      for (let i = 0; i < seals.length; i++) seals[i].rotation.z = t * (i % 2 ? 0.16 : -0.12)
      if (!lava) {
        rubble.position.y = 0.38 * Math.sin(t * 0.5)
        for (let i = 0; i < rings.length; i++) rings[i].rotation.set(0.8 + 0.45 * Math.sin(t + i), i + t * 0.51, 0)
      }
    },
  }
}
