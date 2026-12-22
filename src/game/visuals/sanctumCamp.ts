import {
  AdditiveBlending,
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PointLight,
  RingGeometry,
  Scene,
  TorusGeometry,
} from 'three'

export type CampInteractTarget = 'reliquary' | 'waystone' | null

export const SANCTUM_CAMP_SPOTS = {
  reliquary: { x: -3.25, z: 9.25, radius: 2.05 },
  waystone: { x: 3.25, z: 9.25, radius: 2.05 },
  campfire: { x: 0, z: 11.15 },
} as const

/**
 * Pure simulation proximity check for the entrance 3D Sanctuary Camp props.
 * Works safely in headless unit tests without WebGL.
 */
export function getNearbyCampTarget(x: number, z: number, enabled: boolean): CampInteractTarget {
  if (!enabled) return null
  const rDx = x - SANCTUM_CAMP_SPOTS.reliquary.x
  const rDz = z - SANCTUM_CAMP_SPOTS.reliquary.z
  if (rDx * rDx + rDz * rDz <= SANCTUM_CAMP_SPOTS.reliquary.radius ** 2) return 'reliquary'

  const wDx = x - SANCTUM_CAMP_SPOTS.waystone.x
  const wDz = z - SANCTUM_CAMP_SPOTS.waystone.z
  if (wDx * wDx + wDz * wDz <= SANCTUM_CAMP_SPOTS.waystone.radius ** 2) return 'waystone'
  return null
}

/**
 * Atmospheric 3D Sanctuary Camp at the entrance deck of every dungeon:
 * - Left: Golden Eclipse Reliquary Chest Pedestal (walk up to summon)
 * - Right: Arcane Expedition Waystone Obelisk (walk up to switch routes / Endless Rift)
 * - Rear Center: Crackling Sanctuary Campfire with flickering light & rising embers
 */
export class SanctumCampPresentation {
  readonly root = new Group()
  private readonly reliquaryRing: Mesh
  private readonly reliquaryGem: Mesh
  private readonly waystoneCrystal: Mesh
  private readonly waystoneOrbit: Mesh
  private readonly campFlame: Mesh
  private readonly campInnerFlame: Mesh
  private readonly campLight: PointLight
  private readonly embers: Mesh[] = []

  constructor(scene: Scene) {
    this.root.name = 'sanctum-camp-hub'

    const stoneMat = new MeshStandardMaterial({ color: 0x262933, roughness: 0.72, metalness: 0.35 })
    const goldTrimMat = new MeshStandardMaterial({ color: 0xe6bc6e, roughness: 0.32, metalness: 0.72 })
    const chestWoodMat = new MeshStandardMaterial({ color: 0x45241b, roughness: 0.62, metalness: 0.25 })
    const goldGlowMat = new MeshBasicMaterial({
      color: 0xffd25a,
      transparent: true,
      opacity: 0.82,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
    const cyanGlowMat = new MeshBasicMaterial({
      color: 0x70e2ff,
      transparent: true,
      opacity: 0.8,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })

    // 1. Left: Eclipse Reliquary Chest Pedestal (-2.85, 10.1)
    const relGroup = new Group()
    relGroup.position.set(SANCTUM_CAMP_SPOTS.reliquary.x, 0, SANCTUM_CAMP_SPOTS.reliquary.z)
    relGroup.rotation.y = 0.42
    const relBase = new Mesh(new CylinderGeometry(0.68, 0.82, 0.22, 8), stoneMat)
    relBase.position.y = 0.11
    const chestBody = new Mesh(new BoxGeometry(0.82, 0.44, 0.52), chestWoodMat)
    chestBody.position.y = 0.44
    const chestBandL = new Mesh(new BoxGeometry(0.1, 0.48, 0.56), goldTrimMat)
    chestBandL.position.set(-0.24, 0.44, 0)
    const chestBandR = new Mesh(new BoxGeometry(0.1, 0.48, 0.56), goldTrimMat)
    chestBandR.position.set(0.24, 0.44, 0)
    const chestLid = new Mesh(new CylinderGeometry(0.25, 0.25, 0.84, 8, 1, false, 0, Math.PI), goldTrimMat)
    chestLid.rotation.z = Math.PI / 2
    chestLid.position.y = 0.66
    this.reliquaryGem = new Mesh(new OctahedronGeometry(0.14), goldGlowMat)
    this.reliquaryGem.position.y = 1.18
    this.reliquaryRing = new Mesh(new RingGeometry(0.86, 1.0, 28), goldGlowMat)
    this.reliquaryRing.rotation.x = -Math.PI / 2
    this.reliquaryRing.position.y = 0.03
    relGroup.add(relBase, chestBody, chestBandL, chestBandR, chestLid, this.reliquaryGem, this.reliquaryRing)
    this.root.add(relGroup)

    // 2. Right: Dungeon Expedition Waystone Obelisk (+2.85, 10.1)
    const wayGroup = new Group()
    wayGroup.position.set(SANCTUM_CAMP_SPOTS.waystone.x, 0, SANCTUM_CAMP_SPOTS.waystone.z)
    const wayBase = new Mesh(new CylinderGeometry(0.62, 0.82, 0.24, 6), stoneMat)
    wayBase.position.y = 0.12
    const wayPillar = new Mesh(new CylinderGeometry(0.22, 0.36, 1.15, 6), stoneMat)
    wayPillar.position.y = 0.82
    this.waystoneCrystal = new Mesh(new OctahedronGeometry(0.26), cyanGlowMat)
    this.waystoneCrystal.scale.set(0.72, 1.55, 0.72)
    this.waystoneCrystal.position.y = 1.72
    this.waystoneOrbit = new Mesh(new TorusGeometry(0.52, 0.024, 6, 28), cyanGlowMat)
    this.waystoneOrbit.position.y = 1.72
    const wayRing = new Mesh(new RingGeometry(0.84, 0.98, 28), cyanGlowMat)
    wayRing.rotation.x = -Math.PI / 2
    wayRing.position.y = 0.03
    wayGroup.add(wayBase, wayPillar, this.waystoneCrystal, this.waystoneOrbit, wayRing)
    this.root.add(wayGroup)

    // 3. Rear Center: Warm Sanctuary Campfire (0, 11.45)
    const fireGroup = new Group()
    fireGroup.position.set(SANCTUM_CAMP_SPOTS.campfire.x, 0, SANCTUM_CAMP_SPOTS.campfire.z)
    const stoneRing = new Mesh(new TorusGeometry(0.52, 0.1, 6, 10), stoneMat)
    stoneRing.rotation.x = Math.PI / 2
    stoneRing.position.y = 0.08
    const log1 = new Mesh(new CylinderGeometry(0.06, 0.07, 0.72, 6), chestWoodMat)
    log1.rotation.set(0.18, 0.4, Math.PI / 2)
    log1.position.y = 0.12
    const log2 = new Mesh(new CylinderGeometry(0.06, 0.07, 0.72, 6), chestWoodMat)
    log2.rotation.set(-0.18, -0.5, Math.PI / 2)
    log2.position.y = 0.15
    this.campFlame = new Mesh(
      new ConeGeometry(0.28, 0.78, 7),
      new MeshBasicMaterial({
        color: 0xff6e28,
        transparent: true,
        opacity: 0.84,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.campFlame.position.y = 0.48
    this.campInnerFlame = new Mesh(
      new ConeGeometry(0.15, 0.5, 6),
      new MeshBasicMaterial({
        color: 0xffe488,
        transparent: true,
        opacity: 0.92,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.campInnerFlame.position.y = 0.36
    this.campLight = new PointLight(0xff8e42, 6.2, 8.5, 1.7)
    this.campLight.position.set(0, 1.15, 0)
    fireGroup.add(stoneRing, log1, log2, this.campFlame, this.campInnerFlame, this.campLight)

    const emberGeo = new OctahedronGeometry(0.04)
    for (let i = 0; i < 6; i += 1) {
      const ember = new Mesh(emberGeo, goldGlowMat)
      fireGroup.add(ember)
      this.embers.push(ember)
    }
    this.root.add(fireGroup)
    scene.add(this.root)
  }

  update(elapsedTime: number, visible: boolean, hasKeys: boolean): void {
    this.root.visible = visible
    if (!visible) return

    this.reliquaryGem.rotation.y = elapsedTime * 1.9
    this.reliquaryGem.position.y = 1.16 + Math.sin(elapsedTime * 3.1) * 0.09
    const relPulse = hasKeys ? 1 + Math.sin(elapsedTime * 5.2) * 0.12 : 1 + Math.sin(elapsedTime * 2.2) * 0.04
    this.reliquaryRing.scale.setScalar(relPulse)
    this.reliquaryRing.rotation.z = elapsedTime * (hasKeys ? 1.1 : 0.4)

    this.waystoneCrystal.rotation.y = -elapsedTime * 1.4
    this.waystoneCrystal.position.y = 1.72 + Math.sin(elapsedTime * 2.4 + 1.2) * 0.08
    this.waystoneOrbit.rotation.set(elapsedTime * 0.8, elapsedTime * 1.5, 0)

    const flicker = 0.92 + Math.sin(elapsedTime * 15.2) * 0.09 + Math.cos(elapsedTime * 23.7) * 0.06
    this.campFlame.scale.set(0.95 + (flicker - 1) * 0.6, flicker * 1.06, 0.95)
    this.campInnerFlame.scale.set(1, 0.95 + Math.sin(elapsedTime * 19.4) * 0.12, 1)
    this.campLight.intensity = 5.4 + flicker * 1.8

    for (let i = 0; i < this.embers.length; i += 1) {
      const phase = (elapsedTime * 0.65 + i / this.embers.length) % 1
      const angle = elapsedTime * 1.4 + i * 1.15
      const rad = 0.14 + phase * 0.28
      this.embers[i].position.set(Math.cos(angle) * rad, 0.32 + phase * 1.45, Math.sin(angle) * rad)
      this.embers[i].scale.setScalar(Math.max(0.2, 1 - phase))
    }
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
