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
import { loadWorldPropModel } from './worldModelCache'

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
  private readonly reliquaryHalo: Mesh
  private readonly waystoneCrystal: Mesh
  private readonly waystoneOrbit: Mesh
  private readonly waystoneOrbitInner: Mesh
  private readonly campFlame: Mesh
  private readonly campInnerFlame: Mesh
  private readonly campLight: PointLight
  private readonly embers: Mesh[] = []

  constructor(scene: Scene) {
    this.root.name = 'sanctum-camp-hub'

    const obsidianMat = new MeshStandardMaterial({ color: 0x161a24, roughness: 0.44, metalness: 0.62 })
    const slateMat = new MeshStandardMaterial({ color: 0x222735, roughness: 0.56, metalness: 0.42 })
    const antiqueGoldMat = new MeshStandardMaterial({ color: 0xdcb464, roughness: 0.28, metalness: 0.82 })
    const lacquerMat = new MeshStandardMaterial({ color: 0x2a1418, roughness: 0.36, metalness: 0.54 })
    const bronzeMat = new MeshStandardMaterial({ color: 0x3b2c1e, roughness: 0.42, metalness: 0.72 })
    const goldGlowMat = new MeshBasicMaterial({
      color: 0xffd260,
      transparent: true,
      opacity: 0.78,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
    const cyanGlowMat = new MeshBasicMaterial({
      color: 0x74dcff,
      transparent: true,
      opacity: 0.76,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })

    // 1. Left: Sculpted Dark-Xianxia Eclipse Reliquary Casket (暗蚀仙匣)
    const relGroup = new Group()
    relGroup.position.set(SANCTUM_CAMP_SPOTS.reliquary.x, 0, SANCTUM_CAMP_SPOTS.reliquary.z)
    relGroup.rotation.y = 0.44
    const relPlinth = new Mesh(new CylinderGeometry(0.76, 0.9, 0.14, 16), obsidianMat)
    relPlinth.position.y = 0.07
    const relStep = new Mesh(new CylinderGeometry(0.62, 0.72, 0.14, 16), slateMat)
    relStep.position.y = 0.2
    const relTrim = new Mesh(new TorusGeometry(0.64, 0.022, 6, 28), antiqueGoldMat)
    relTrim.rotation.x = Math.PI / 2
    relTrim.position.y = 0.27
    const chestBody = new Mesh(new BoxGeometry(0.8, 0.42, 0.5), lacquerMat)
    chestBody.position.y = 0.48
    const chestTopBevel = new Mesh(new BoxGeometry(0.74, 0.12, 0.44), obsidianMat)
    chestTopBevel.position.y = 0.72
    const chestFrame = new Mesh(new BoxGeometry(0.84, 0.06, 0.54), antiqueGoldMat)
    chestFrame.position.y = 0.67
    const chestBandL = new Mesh(new BoxGeometry(0.075, 0.48, 0.54), antiqueGoldMat)
    chestBandL.position.set(-0.24, 0.49, 0)
    const chestBandR = new Mesh(new BoxGeometry(0.075, 0.48, 0.54), antiqueGoldMat)
    chestBandR.position.set(0.24, 0.49, 0)
    const chestLock = new Mesh(new OctahedronGeometry(0.085), antiqueGoldMat)
    chestLock.position.set(0, 0.54, 0.27)
    this.reliquaryGem = new Mesh(new OctahedronGeometry(0.14), goldGlowMat)
    this.reliquaryGem.scale.set(0.78, 1.35, 0.78)
    this.reliquaryGem.position.y = 1.24
    this.reliquaryHalo = new Mesh(new TorusGeometry(0.32, 0.018, 6, 28), antiqueGoldMat)
    this.reliquaryHalo.position.y = 1.24
    this.reliquaryRing = new Mesh(new RingGeometry(0.92, 1.04, 32), goldGlowMat)
    this.reliquaryRing.rotation.x = -Math.PI / 2
    this.reliquaryRing.position.y = 0.03
    relGroup.add(
      relPlinth,
      relStep,
      relTrim,
      chestBody,
      chestTopBevel,
      chestFrame,
      chestBandL,
      chestBandR,
      chestLock,
      this.reliquaryGem,
      this.reliquaryHalo,
      this.reliquaryRing,
    )
    const relFallback = [relPlinth, relStep, relTrim, chestBody, chestTopBevel, chestFrame, chestBandL, chestBandR, chestLock]
    void loadWorldPropModel('camp_reliquary').then((model) => {
      if (!model || !this.root.parent) return
      relGroup.add(model)
      for (const m of relFallback) m.visible = false
    })
    this.root.add(relGroup)

    // 2. Right: Celestial Astrolabe Waystone Obelisk (太虚传界碑)
    const wayGroup = new Group()
    wayGroup.position.set(SANCTUM_CAMP_SPOTS.waystone.x, 0, SANCTUM_CAMP_SPOTS.waystone.z)
    const wayPlinth = new Mesh(new CylinderGeometry(0.74, 0.9, 0.16, 16), obsidianMat)
    wayPlinth.position.y = 0.08
    const wayStep = new Mesh(new CylinderGeometry(0.54, 0.68, 0.18, 16), slateMat)
    wayStep.position.y = 0.24
    const wayPillar = new Mesh(new CylinderGeometry(0.2, 0.34, 1.12, 12), obsidianMat)
    wayPillar.position.y = 0.88
    const wayCollarLow = new Mesh(new TorusGeometry(0.33, 0.025, 6, 24), antiqueGoldMat)
    wayCollarLow.rotation.x = Math.PI / 2
    wayCollarLow.position.y = 0.42
    const wayCollarTop = new Mesh(new TorusGeometry(0.22, 0.026, 6, 24), antiqueGoldMat)
    wayCollarTop.rotation.x = Math.PI / 2
    wayCollarTop.position.y = 1.4
    this.waystoneCrystal = new Mesh(new OctahedronGeometry(0.24), cyanGlowMat)
    this.waystoneCrystal.scale.set(0.68, 1.62, 0.68)
    this.waystoneCrystal.position.y = 1.88
    this.waystoneOrbit = new Mesh(new TorusGeometry(0.56, 0.022, 6, 32), antiqueGoldMat)
    this.waystoneOrbit.position.y = 1.88
    this.waystoneOrbitInner = new Mesh(new TorusGeometry(0.4, 0.016, 6, 28), cyanGlowMat)
    this.waystoneOrbitInner.position.y = 1.88
    const wayRing = new Mesh(new RingGeometry(0.9, 1.02, 32), cyanGlowMat)
    wayRing.rotation.x = -Math.PI / 2
    wayRing.position.y = 0.03
    wayGroup.add(
      wayPlinth,
      wayStep,
      wayPillar,
      wayCollarLow,
      wayCollarTop,
      this.waystoneCrystal,
      this.waystoneOrbit,
      this.waystoneOrbitInner,
      wayRing,
    )
    const wayFallback = [wayPlinth, wayStep, wayPillar, wayCollarLow, wayCollarTop]
    void loadWorldPropModel('camp_waystone').then((model) => {
      if (!model || !this.root.parent) return
      wayGroup.add(model)
      for (const m of wayFallback) m.visible = false
    })
    this.root.add(wayGroup)

    // 3. Rear Center: Ancient Bronze Tripod Spirit Cauldron (聚灵青铜鼎)
    const fireGroup = new Group()
    fireGroup.position.set(SANCTUM_CAMP_SPOTS.campfire.x, 0, SANCTUM_CAMP_SPOTS.campfire.z)
    const cauldronBase = new Mesh(new CylinderGeometry(0.54, 0.64, 0.12, 16), obsidianMat)
    cauldronBase.position.y = 0.06
    const cauldronBowl = new Mesh(new CylinderGeometry(0.46, 0.34, 0.34, 14), bronzeMat)
    cauldronBowl.position.y = 0.28
    const cauldronRim = new Mesh(new TorusGeometry(0.46, 0.045, 8, 24), antiqueGoldMat)
    cauldronRim.rotation.x = Math.PI / 2
    cauldronRim.position.y = 0.45
    this.campFlame = new Mesh(
      new ConeGeometry(0.27, 0.82, 8),
      new MeshBasicMaterial({
        color: 0xff722c,
        transparent: true,
        opacity: 0.84,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.campFlame.position.y = 0.72
    this.campInnerFlame = new Mesh(
      new ConeGeometry(0.14, 0.54, 7),
      new MeshBasicMaterial({
        color: 0xffe896,
        transparent: true,
        opacity: 0.92,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.campInnerFlame.position.y = 0.6
    this.campLight = new PointLight(0xff9244, 6.2, 8.8, 1.7)
    this.campLight.position.set(0, 1.25, 0)
    fireGroup.add(cauldronBase, cauldronBowl, cauldronRim, this.campFlame, this.campInnerFlame, this.campLight)
    const fireFallback = [cauldronBase, cauldronBowl, cauldronRim]
    void loadWorldPropModel('camp_campfire').then((model) => {
      if (!model || !this.root.parent) return
      fireGroup.add(model)
      for (const m of fireFallback) m.visible = false
      this.campFlame.position.y = 1.24
      this.campInnerFlame.position.y = 1.12
    })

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
    this.reliquaryGem.position.y = 1.24 + Math.sin(elapsedTime * 3.1) * 0.08
    this.reliquaryHalo.position.y = this.reliquaryGem.position.y
    this.reliquaryHalo.rotation.set(0.55 + Math.sin(elapsedTime * 1.2) * 0.16, elapsedTime * 1.35, 0.25)
    const relPulse = hasKeys ? 1 + Math.sin(elapsedTime * 5.2) * 0.11 : 1 + Math.sin(elapsedTime * 2.2) * 0.04
    this.reliquaryRing.scale.setScalar(relPulse)
    this.reliquaryRing.rotation.z = elapsedTime * (hasKeys ? 1.1 : 0.4)

    this.waystoneCrystal.rotation.y = -elapsedTime * 1.4
    this.waystoneCrystal.position.y = 1.88 + Math.sin(elapsedTime * 2.4 + 1.2) * 0.08
    this.waystoneOrbit.position.y = this.waystoneCrystal.position.y
    this.waystoneOrbit.rotation.set(elapsedTime * 0.72, elapsedTime * 1.25, 0.3)
    this.waystoneOrbitInner.position.y = this.waystoneCrystal.position.y
    this.waystoneOrbitInner.rotation.set(-elapsedTime * 1.1, elapsedTime * 0.85, -0.45)

    const flicker = 0.92 + Math.sin(elapsedTime * 15.2) * 0.09 + Math.cos(elapsedTime * 23.7) * 0.06
    this.campFlame.scale.set(0.95 + (flicker - 1) * 0.6, flicker * 1.06, 0.95)
    this.campInnerFlame.scale.set(1, 0.95 + Math.sin(elapsedTime * 19.4) * 0.12, 1)
    this.campLight.intensity = 5.4 + flicker * 1.8

    for (let i = 0; i < this.embers.length; i += 1) {
      const phase = (elapsedTime * 0.65 + i / this.embers.length) % 1
      const angle = elapsedTime * 1.4 + i * 1.15
      const rad = 0.14 + phase * 0.28
      this.embers[i].position.set(Math.cos(angle) * rad, 0.52 + phase * 1.45, Math.sin(angle) * rad)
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
