import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PointLight,
  RingGeometry,
  Scene,
  ShaderMaterial,
  TorusGeometry,
} from 'three'
import { createLeadingTrailMaterial, createPortalVortexMaterial } from './shaderVfx'
import { loadWorldPropModel } from './worldModelCache'

export interface PortalVisualConfig {
  id: string
  x: number
  z: number
  primaryHex: number
  secondaryHex: number
  scale?: number
}

interface BuiltPortal {
  id: string
  x: number
  z: number
  group: Group
  vortexMat: ShaderMaterial
  outerRing: Mesh
  runeRing: Mesh
  crest: Mesh
  light: PointLight
  trailMat: ShaderMaterial | null
}

/** Creates a curved flat ribbon mesh lying just above the stone floor from (x0,z0) to (x1,z1). */
function createCurvedFloorTrailMesh(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  curveBendX: number,
  width: number,
  material: ShaderMaterial,
): Mesh {
  const segments = 18
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const cx = (x0 + x1) * 0.5 + curveBendX
  const cz = (z0 + z1) * 0.5 - 0.35

  const sample = (t: number): [number, number] => {
    const inv = 1 - t
    const x = inv * inv * x0 + 2 * inv * t * cx + t * t * x1
    const z = inv * inv * z0 + 2 * inv * t * cz + t * t * z1
    return [x, z]
  }

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments
    const [px, pz] = sample(t)
    const [nx, nz] = sample(Math.min(1, t + 0.02))
    const [bx, bz] = sample(Math.max(0, t - 0.02))
    let tx = nx - bx
    let tz = nz - bz
    const len = Math.hypot(tx, tz) || 1
    tx /= len
    tz /= len
    const perpX = -tz * (width * 0.5)
    const perpZ = tx * (width * 0.5)

    positions.push(px - perpX, 0.032, pz - perpZ)
    positions.push(px + perpX, 0.032, pz + perpZ)
    uvs.push(t, 0, t, 1)

    if (i < segments) {
      const base = i * 2
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geo.setIndex(indices)
  const mesh = new Mesh(geo, material)
  mesh.name = 'portal-floor-trail'
  return mesh
}

function buildOrnatePortal(
  cfg: PortalVisualConfig,
  dialOrigin?: { x: number; z: number; bendX: number },
): BuiltPortal {
  const s = cfg.scale ?? 1.0
  const group = new Group()
  group.name = `world-portal-${cfg.id}`
  group.position.set(cfg.x, 0, cfg.z)

  const frameMat = new MeshStandardMaterial({
    color: 0x262932,
    roughness: 0.36,
    metalness: 0.78,
  })
  const accentMat = new MeshStandardMaterial({
    color: cfg.primaryHex,
    emissive: cfg.primaryHex,
    emissiveIntensity: 0.78,
    roughness: 0.25,
    metalness: 0.8,
  })

  // Swirling GLSL Nebula Portal Core
  const vortexMat = createPortalVortexMaterial(cfg.primaryHex, cfg.secondaryHex)
  const disc = new Mesh(new CircleGeometry(1.16 * s, 36), vortexMat)
  disc.position.y = 1.42 * s
  group.add(disc)

  // Ornate main metallic gateway torus
  const mainTorus = new Mesh(new TorusGeometry(1.22 * s, 0.085 * s, 10, 36), frameMat)
  mainTorus.position.y = 1.42 * s
  mainTorus.castShadow = true
  group.add(mainTorus)

  // Glowing segmented inner runic bezel
  const outerRing = new Mesh(new TorusGeometry(1.34 * s, 0.032 * s, 8, 32), accentMat)
  outerRing.position.y = 1.42 * s
  group.add(outerRing)

  // Counter-rotating arcane ornament halo with 8 protruding geometric teeth
  const runeRing = new Mesh(new RingGeometry(1.38 * s, 1.46 * s, 24), new MeshBasicMaterial({
    color: cfg.primaryHex,
    transparent: true,
    opacity: 0.55,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  }))
  runeRing.position.set(0, 1.42 * s, 0.04)
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2
    const node = new Mesh(new BoxGeometry(0.14 * s, 0.14 * s, 0.06 * s), accentMat)
    node.position.set(Math.cos(a) * 1.42 * s, Math.sin(a) * 1.42 * s, 0)
    node.rotation.z = a + Math.PI / 4
    runeRing.add(node)
  }
  group.add(runeRing)

  // Monumental apex crown crest (echoing Gate of Mists circular/winged top emblem)
  const crest = new Mesh(new OctahedronGeometry(0.24 * s, 0), accentMat)
  crest.position.set(0, 2.86 * s, 0)
  crest.castShadow = true
  group.add(crest)

  const crestHalo = new Mesh(new TorusGeometry(0.32 * s, 0.035 * s, 8, 20), frameMat)
  crestHalo.position.set(0, 2.86 * s, 0)
  group.add(crestHalo)

  // Stone plinth + glowing ground reflection pool
  const plinth = new Mesh(new BoxGeometry(1.85 * s, 0.16 * s, 0.62 * s), frameMat)
  plinth.position.y = 0.08 * s
  plinth.receiveShadow = true
  group.add(plinth)

  void loadWorldPropModel('portal_gate').then((model) => {
    if (!model || !group.parent) return
    model.scale.setScalar(0.86 * s)
    group.add(model)
    plinth.visible = false
    crestHalo.visible = false
  })

  const pool = new Mesh(
    new CircleGeometry(1.65 * s, 28),
    new MeshBasicMaterial({
      color: cfg.primaryHex,
      transparent: true,
      opacity: 0.24,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  )
  pool.rotation.x = -Math.PI / 2
  pool.position.y = 0.025
  group.add(pool)

  const light = new PointLight(cfg.primaryHex, 12 * s, 10, 1.7)
  light.position.set(0, 1.55 * s, 0.75)
  group.add(light)

  let trailMat: ShaderMaterial | null = null
  if (dialOrigin) {
    trailMat = createLeadingTrailMaterial(cfg.primaryHex)
    const trail = createCurvedFloorTrailMesh(
      dialOrigin.x - cfg.x,
      dialOrigin.z - cfg.z,
      0,
      0.38 * s,
      dialOrigin.bendX,
      0.78 * s,
      trailMat,
    )
    group.add(trail)
  }

  return { id: cfg.id, x: cfg.x, z: cfg.z, group, vortexMat, outerRing, runeRing, crest, light, trailMat }
}

/**
 * Manages Gate-of-Mists-style 3D swirling in-world shader portals:
 * - Dual Chamber Crossroads Portals (Jade Ritual Altar vs Amber Blood Trial) with curved floor energy trails
 * - Monumental Golden Boss-Exit Ascension Portal at the North Archway
 */
export class WorldPortalSystem {
  private readonly root = new Group()
  private readonly crossroadsGroup = new Group()
  private readonly dialRing: Mesh
  private readonly choicePortals: BuiltPortal[] = []
  private readonly exitPortal: BuiltPortal
  private crossroadsVisible = false
  private exitVisible = false

  constructor(scene: Scene) {
    this.root.name = 'world-portal-system'
    this.crossroadsGroup.name = 'chamber-crossroads-portals'
    this.crossroadsGroup.visible = false
    this.root.add(this.crossroadsGroup)

    // Central floor compass dial connecting both curved floor leading trails (z = 2.85)
    const dialX = 0
    const dialZ = 3.15
    this.dialRing = new Mesh(
      new RingGeometry(0.42, 0.62, 24),
      new MeshBasicMaterial({
        color: 0xf4d48e,
        transparent: true,
        opacity: 0.78,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    )
    this.dialRing.rotation.x = -Math.PI / 2
    this.dialRing.position.set(dialX, 0.036, dialZ)
    this.crossroadsGroup.add(this.dialRing)

    // Left Jade-Cyan Portal (Sanctum Oath) & Right Amber-Gold Portal (Blood Trial Oath)
    const leftPortal = buildOrnatePortal(
      { id: 'sanctumOath', x: -2.55, z: 0.25, primaryHex: 0x3ef0cc, secondaryHex: 0x0d3848, scale: 1.12 },
      { x: dialX, z: dialZ, bendX: -0.95 },
    )
    const rightPortal = buildOrnatePortal(
      { id: 'bloodTrial', x: 2.55, z: 0.25, primaryHex: 0xffa642, secondaryHex: 0x521d0c, scale: 1.12 },
      { x: dialX, z: dialZ, bendX: 0.95 },
    )
    this.choicePortals.push(leftPortal, rightPortal)
    this.crossroadsGroup.add(leftPortal.group, rightPortal.group)

    // North Archway Golden Ascension Portal (appears after Boss defeat)
    this.exitPortal = buildOrnatePortal({
      id: 'ascensionExit',
      x: 0,
      z: -12.15,
      primaryHex: 0xffd668,
      secondaryHex: 0x5c360c,
      scale: 1.24,
    })
    this.exitPortal.group.visible = false
    this.root.add(this.exitPortal.group)

    scene.add(this.root)
  }

  setCrossroadsActive(active: boolean): void {
    this.crossroadsVisible = active
    this.crossroadsGroup.visible = active
  }

  setExitActive(active: boolean): void {
    this.exitVisible = active
    this.exitPortal.group.visible = active
  }

  getChoicePortals(): ReadonlyArray<{ id: string; x: number; z: number }> {
    return this.choicePortals.map((p) => ({ id: p.id, x: p.x, z: p.z }))
  }

  getExitPortalPosition(): { x: number; z: number } {
    return { x: this.exitPortal.x, z: this.exitPortal.z }
  }

  /** Returns the portal id if the hero walks within entry radius of either active crossroads portal. */
  detectCrossroadsWalkIn(playerX: number, playerZ: number, radius = 1.48): 'sanctumOath' | 'bloodTrial' | null {
    if (!this.crossroadsVisible) return null
    for (const p of this.choicePortals) {
      if (Math.hypot(playerX - p.x, playerZ - p.z) <= radius) {
        return p.id as 'sanctumOath' | 'bloodTrial'
      }
    }
    return null
  }

  update(elapsedSeconds: number): void {
    if (this.crossroadsVisible) {
      this.dialRing.rotation.z = elapsedSeconds * 0.75
      for (let i = 0; i < this.choicePortals.length; i += 1) {
        this.animatePortal(this.choicePortals[i], elapsedSeconds, i === 0 ? 1 : -1)
      }
    }
    if (this.exitVisible) {
      this.animatePortal(this.exitPortal, elapsedSeconds, 1)
    }
  }

  private animatePortal(p: BuiltPortal, t: number, dir: number): void {
    p.vortexMat.uniforms.uTime.value = t
    if (p.trailMat) p.trailMat.uniforms.uTime.value = t
    p.runeRing.rotation.z = t * 0.55 * dir
    p.outerRing.rotation.z = -t * 0.35 * dir
    p.crest.rotation.y = t * 1.4
    p.light.intensity = 11 + Math.sin(t * 4.2 + dir) * 2.4
  }

  dispose(): void {
    this.root.traverse((obj) => {
      if (obj instanceof Mesh) {
        obj.geometry.dispose()
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose())
        else obj.material.dispose()
      }
    })
    this.root.parent?.remove(this.root)
  }
}
