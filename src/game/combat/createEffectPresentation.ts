import {
  BoxGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  RingGeometry,
  Scene,
} from 'three'
import type { AreaEffectKind, AreaEffectState, ProjectileKind, ProjectileState } from '../simulation/types'

interface AreaVisual {
  root: Group
  outerRing: Mesh
  fillDisc: Mesh
  pillar: Mesh
  ringMaterial: MeshBasicMaterial
  fillMaterial: MeshBasicMaterial
  pillarMaterial: MeshBasicMaterial
}

/**
 * Pooled Three.js visuals for player projectiles and AoE telegraphs/bursts.
 * Reads simulation state without owning any gameplay logic.
 */
export class EffectPresentation {
  private readonly scene: Scene
  private readonly orbGeometry = new OctahedronGeometry(0.18, 0)
  private readonly tailGeometry = new ConeGeometry(0.12, 0.45, 6)
  private readonly boltGeometry = new BoxGeometry(0.08, 0.08, 0.52)
  private readonly ringGeometry = new RingGeometry(0.88, 1, 36, 1)
  private readonly discGeometry = new CircleGeometry(1, 32)
  private readonly pillarGeometry = new CylinderGeometry(0.75, 0.92, 2.2, 16, 1, true)

  private readonly projectileMaterials: Record<ProjectileKind, MeshStandardMaterial>
  private readonly activeProjectiles = new Map<number, Group>()
  private readonly projectilePool: Group[] = []

  private readonly activeAreas = new Map<number, AreaVisual>()
  private readonly areaPool: AreaVisual[] = []

  constructor(scene: Scene) {
    this.scene = scene
    this.tailGeometry.rotateX(-Math.PI / 2)
    this.ringGeometry.rotateX(-Math.PI / 2)
    this.discGeometry.rotateX(-Math.PI / 2)

    this.projectileMaterials = {
      emberBolt: new MeshStandardMaterial({
        color: 0x99ccff,
        emissive: 0x4b87ff,
        emissiveIntensity: 1.1,
        roughness: 0.2,
      }),
      duskBolt: new MeshStandardMaterial({
        color: 0xf7c97e,
        emissive: 0xd9842b,
        emissiveIntensity: 1.0,
        roughness: 0.25,
      }),
      piercingBolt: new MeshStandardMaterial({
        color: 0xffaa6b,
        emissive: 0xe84d2c,
        emissiveIntensity: 1.25,
        roughness: 0.2,
      }),
      starlightLance: new MeshStandardMaterial({
        color: 0xbfe8ff,
        emissive: 0x62b7ff,
        emissiveIntensity: 1.4,
        roughness: 0.15,
      }),
      duskSnipe: new MeshStandardMaterial({
        color: 0xffd785,
        emissive: 0xf26430,
        emissiveIntensity: 1.4,
        roughness: 0.15,
      }),
      hostileBolt: new MeshStandardMaterial({
        color: 0xff6b7c,
        emissive: 0xff1e38,
        emissiveIntensity: 1.55,
        roughness: 0.15,
      }),
    }
  }

  update(
    projectiles: readonly ProjectileState[],
    areaEffects: readonly AreaEffectState[],
    elapsedSeconds: number,
  ): void {
    const seenProjectiles = new Set<number>()
    for (const proj of projectiles) {
      seenProjectiles.add(proj.id)
      let group = this.activeProjectiles.get(proj.id)
      if (!group) {
        group = this.acquireProjectile(proj.kind)
        this.activeProjectiles.set(proj.id, group)
      }
      group.position.set(proj.x, proj.y, proj.z)
      group.rotation.y = Math.atan2(proj.vx, proj.vz)
      const orb = group.children[0]
      if (proj.kind === 'emberBolt') {
        orb.rotation.z = elapsedSeconds * 6
      }
    }
    for (const [id, group] of this.activeProjectiles) {
      if (seenProjectiles.has(id)) continue
      this.activeProjectiles.delete(id)
      this.releaseProjectile(group)
    }

    const seenAreas = new Set<number>()
    for (const area of areaEffects) {
      seenAreas.add(area.id)
      let visual = this.activeAreas.get(area.id)
      if (!visual) {
        visual = this.acquireArea(area.kind, area.ownerId !== 1)
        this.activeAreas.set(area.id, visual)
      }
      visual.root.position.set(area.x, 0.04, area.z)
      this.updateAreaVisual(visual, area)
    }
    for (const [id, visual] of this.activeAreas) {
      if (seenAreas.has(id)) continue
      this.activeAreas.delete(id)
      this.releaseArea(visual)
    }
  }

  clear(): void {
    for (const group of this.activeProjectiles.values()) this.releaseProjectile(group)
    this.activeProjectiles.clear()
    for (const visual of this.activeAreas.values()) this.releaseArea(visual)
    this.activeAreas.clear()
  }

  dispose(): void {
    this.clear()
    for (const visual of this.areaPool) {
      visual.ringMaterial.dispose()
      visual.fillMaterial.dispose()
      visual.pillarMaterial.dispose()
    }
    this.areaPool.length = 0
    this.projectilePool.length = 0
    this.orbGeometry.dispose()
    this.tailGeometry.dispose()
    this.boltGeometry.dispose()
    this.ringGeometry.dispose()
    this.discGeometry.dispose()
    this.pillarGeometry.dispose()
    for (const mat of Object.values(this.projectileMaterials)) mat.dispose()
  }

  private acquireProjectile(kind: ProjectileKind): Group {
    const group = this.projectilePool.pop() ?? this.createProjectileGroup()
    const orb = group.children[0] as Mesh
    const tail = group.children[1] as Mesh
    const bolt = group.children[2] as Mesh
    const mat = this.projectileMaterials[kind]
    const isOrb = kind === 'emberBolt'
    orb.visible = isOrb
    tail.visible = isOrb
    bolt.visible = !isOrb
    orb.material = mat
    tail.material = mat
    bolt.material = mat
    if (kind === 'starlightLance' || kind === 'duskSnipe') {
      bolt.scale.set(1.35, 1.35, 2.3)
    } else if (kind === 'hostileBolt') {
      bolt.scale.set(1.15, 1.15, 1.9)
    } else if (kind === 'piercingBolt') {
      bolt.scale.set(1.35, 1.35, 1.35)
    } else {
      bolt.scale.set(1, 1, 1)
    }
    group.visible = true
    this.scene.add(group)
    return group
  }

  private releaseProjectile(group: Group): void {
    this.scene.remove(group)
    group.visible = false
    this.projectilePool.push(group)
  }

  private createProjectileGroup(): Group {
    const group = new Group()
    group.name = 'player-projectile'
    const orb = new Mesh(this.orbGeometry, this.projectileMaterials.emberBolt)
    const tail = new Mesh(this.tailGeometry, this.projectileMaterials.emberBolt)
    tail.position.z = -0.26
    const bolt = new Mesh(this.boltGeometry, this.projectileMaterials.duskBolt)
    group.add(orb, tail, bolt)
    return group
  }

  private acquireArea(kind: AreaEffectKind, isHostile = false): AreaVisual {
    const visual = this.areaPool.pop() ?? this.createAreaVisual()
    const AREA_COLORS: Readonly<Record<AreaEffectKind, number>> = {
      sunderCleave: 0xf0a65a,
      ironRoar: 0xe66a4e,
      ruinSlam: 0xf27d3b,
      bloodWard: 0xe0586d,
      eclipseNova: 0x7cb6ff,
      frostRing: 0x7ee6f5,
      aetherWard: 0xa68cff,
      caltropSnare: 0xe6844e,
    }
    const color = isHostile ? 0xff3642 : AREA_COLORS[kind]
    visual.ringMaterial.color.setHex(color)
    visual.fillMaterial.color.setHex(color)
    visual.pillarMaterial.color.setHex(color)
    visual.root.visible = true
    this.scene.add(visual.root)
    return visual
  }

  private releaseArea(visual: AreaVisual): void {
    this.scene.remove(visual.root)
    visual.root.visible = false
    this.areaPool.push(visual)
  }

  private createAreaVisual(): AreaVisual {
    const root = new Group()
    root.name = 'player-area-effect'
    const ringMaterial = new MeshBasicMaterial({
      color: 0x7cb6ff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: DoubleSide,
    })
    const fillMaterial = new MeshBasicMaterial({
      color: 0x7cb6ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: DoubleSide,
    })
    const pillarMaterial = new MeshBasicMaterial({
      color: 0x7cb6ff,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: DoubleSide,
    })
    const outerRing = new Mesh(this.ringGeometry, ringMaterial)
    const fillDisc = new Mesh(this.discGeometry, fillMaterial)
    fillDisc.position.y = -0.01
    const pillar = new Mesh(this.pillarGeometry, pillarMaterial)
    pillar.position.y = 1.1
    pillar.visible = false
    root.add(outerRing, fillDisc, pillar)
    return { root, outerRing, fillDisc, pillar, ringMaterial, fillMaterial, pillarMaterial }
  }

  private updateAreaVisual(visual: AreaVisual, area: Readonly<AreaEffectState>): void {
    if (!area.resolved && area.totalDelay > 0) {
      // Telegraph phase: steady outer ring + growing inner charge disc
      const charge = 1 - area.delayRemaining / area.totalDelay
      visual.outerRing.scale.setScalar(area.radius)
      visual.ringMaterial.opacity = 0.75 + Math.sin(charge * Math.PI * 4) * 0.15
      visual.fillDisc.visible = true
      visual.fillDisc.scale.setScalar(Math.max(0.12, charge) * area.radius)
      visual.fillMaterial.opacity = 0.16 + charge * 0.24
      visual.pillar.visible = false
      return
    }

    // Burst / resolution phase: expanding shockwave + fading column
    const progress = area.totalVisual > 0
      ? 1 - area.visualRemaining / area.totalVisual
      : 1
    const fade = Math.max(0, 1 - progress)
    const expand = area.kind === 'eclipseNova'
      ? (0.9 + 0.28 * progress) * area.radius
      : (0.45 + 0.65 * progress) * area.radius
    visual.outerRing.scale.setScalar(expand)
    visual.ringMaterial.opacity = fade * 0.9
    visual.fillDisc.visible = true
    visual.fillDisc.scale.setScalar(expand * 0.95)
    visual.fillMaterial.opacity = fade * 0.34
    visual.pillar.visible = area.kind === 'eclipseNova' || area.kind === 'ruinSlam' || area.kind === 'aetherWard'
    if (visual.pillar.visible) {
      visual.pillar.scale.set(area.radius * (0.75 + 0.35 * progress), 1 + progress * 0.5, area.radius * (0.75 + 0.35 * progress))
      visual.pillarMaterial.opacity = fade * 0.52
    }
  }
}
