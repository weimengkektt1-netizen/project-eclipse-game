import {
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Scene,
  TorusGeometry,
  Vector2,
} from 'three'
import type { DungeonId } from '../dungeon/types'

export interface DestructibleUrn {
  id: number
  x: number
  z: number
  intact: boolean
  mesh: Group
}

export interface SmashedUrnEvent {
  id: number
  x: number
  z: number
}

const URN_SPOTS_BY_DUNGEON: Readonly<Record<DungeonId, ReadonlyArray<readonly [number, number]>>> = {
  gloamSanctum: [
    [-5.4, 8.8],
    [5.4, 8.8],
    [-8.2, 4.4],
    [8.2, 4.4],
    [-8.2, -1.8],
    [8.2, -1.8],
    [-5.8, -9.6],
    [5.8, -9.6],
  ],
  bambooMists: [
    [-8.4, 14.2],
    [8.4, 14.2],
    [-14.5, 6.2],
    [14.5, 6.2],
    [-11.8, -3.4],
    [11.8, -3.4],
    [-9.5, -15.0],
    [9.5, -15.0],
  ],
  cinderVault: [
    [-6.2, 12.2],
    [6.2, 12.2],
    [-10.4, 4.4],
    [10.4, 4.4],
    [-9.2, -3.4],
    [9.2, -3.4],
  ],
  frostAbyss: [
    [-9.0, 15.2],
    [9.0, 15.2],
    [-15.0, 6.0],
    [15.0, 6.0],
    [-12.2, -3.8],
    [12.2, -3.8],
    [-10.0, -16.5],
    [10.0, -16.5],
  ],
  eclipseSpire: [
    [-6.0, 12.2],
    [6.0, 12.2],
    [-10.2, 4.2],
    [10.2, 4.2],
    [-9.0, -3.4],
    [9.0, -3.4],
  ],
  ancientTomb: [
    [-10.5, 17.5],
    [10.5, 17.5],
    [-17.2, 6.5],
    [17.2, 6.5],
    [-14.2, -4.0],
    [14.2, -4.0],
    [-12.5, -18.0],
    [12.5, -18.0],
  ],
}

/**
 * Interactive 3D Destructible Sanctum Relic Urns placed along courtyard flanks.
 * Smashing them with melee swings, skills, or dashes shatters them for Gold, Health Globes, or Ultimate charge.
 */
export class DestructibleUrnSystem {
  private readonly root = new Group()
  private readonly urns: DestructibleUrn[] = []
  private readonly bodyGeo: LatheGeometry
  private readonly rimGeo: TorusGeometry
  private readonly lidGeo: CylinderGeometry
  private readonly ceramicMat: MeshStandardMaterial
  private readonly goldMat: MeshStandardMaterial

  constructor(scene: Scene, dungeonId: DungeonId = 'gloamSanctum') {
    this.root.name = 'destructible-urns-root'

    const profile = [
      new Vector2(0.01, 0),
      new Vector2(0.2, 0.02),
      new Vector2(0.32, 0.24),
      new Vector2(0.35, 0.48),
      new Vector2(0.22, 0.72),
      new Vector2(0.18, 0.82),
      new Vector2(0.25, 0.9),
    ]
    this.bodyGeo = new LatheGeometry(profile, 12)
    this.rimGeo = new TorusGeometry(0.23, 0.032, 6, 16)
    this.rimGeo.rotateX(Math.PI / 2)
    this.lidGeo = new CylinderGeometry(0.16, 0.2, 0.1, 10)

    this.ceramicMat = new MeshStandardMaterial({
      color: 0x463c44,
      roughness: 0.62,
      metalness: 0.24,
    })
    this.goldMat = new MeshStandardMaterial({
      color: 0xd9a854,
      roughness: 0.34,
      metalness: 0.82,
      emissive: 0x3b2408,
      emissiveIntensity: 0.25,
    })

    scene.add(this.root)
    this.reset(dungeonId)
  }

  reset(dungeonId: DungeonId): void {
    for (const u of this.urns) this.root.remove(u.mesh)
    this.urns.length = 0

    const spots = URN_SPOTS_BY_DUNGEON[dungeonId] ?? URN_SPOTS_BY_DUNGEON.gloamSanctum
    spots.forEach(([x, z], idx) => {
      const g = new Group()
      g.name = `relic-urn-${idx}`
      g.position.set(x, 0, z)

      const body = new Mesh(this.bodyGeo, this.ceramicMat)
      body.castShadow = true
      body.receiveShadow = true
      const collar = new Mesh(this.rimGeo, this.goldMat)
      collar.position.y = 0.56
      const lid = new Mesh(this.lidGeo, this.goldMat)
      lid.position.y = 0.92
      g.add(body, collar, lid)

      // Subtle scale variation for organic courtyard clutter
      const s = 0.92 + (idx % 3) * 0.1
      g.scale.setScalar(s)
      this.root.add(g)
      this.urns.push({ id: idx, x, z, intact: true, mesh: g })
    })
  }

  /** Checks and shatters any intact urns within `radius` of `(x, z)`. */
  smashInRadius(x: number, z: number, radius: number): SmashedUrnEvent[] {
    const rSq = radius * radius
    const hit: SmashedUrnEvent[] = []
    for (const u of this.urns) {
      if (!u.intact) continue
      const dx = u.x - x
      const dz = u.z - z
      if (dx * dx + dz * dz <= rSq) {
        u.intact = false
        u.mesh.visible = false
        hit.push({ id: u.id, x: u.x, z: u.z })
      }
    }
    return hit
  }

  getIntactCount(): number {
    let n = 0
    for (const u of this.urns) if (u.intact) n += 1
    return n
  }

  dispose(): void {
    for (const u of this.urns) this.root.remove(u.mesh)
    this.urns.length = 0
    this.bodyGeo.dispose()
    this.rimGeo.dispose()
    this.lidGeo.dispose()
    this.ceramicMat.dispose()
    this.goldMat.dispose()
    this.root.parent?.remove(this.root)
  }
}
