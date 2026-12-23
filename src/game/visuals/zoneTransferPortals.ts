import {
  AdditiveBlending,
  BoxGeometry,
  CircleGeometry,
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
  ShaderMaterial,
  TorusGeometry,
} from 'three'
import { getZoneTransferPortals } from '../dungeon/zonePortals'
import type { ZoneTransferPortalDef } from '../dungeon/zonePortals'
import type { DungeonId } from '../dungeon/types'
import { disposeObject3D } from './sceneResources'
import { createPortalVortexMaterial } from './shaderVfx'
import { loadWorldPropModel } from './worldModelCache'

interface BuiltZonePortal {
  def: ZoneTransferPortalDef
  group: Group
  vortexMat: ShaderMaterial
  outerRing: Mesh
  crest: Mesh
  channelRing: Mesh
  light: PointLight
}

/**
 * Permanent 3D Cross-Zone World Transfer Portals ("跨界传送门"):
 * Physically placed stone archways with swirling biome-colored GLSL vortices
 * that let players walk or click directly from one large Xianxia map to another!
 */
export class ZoneTransferPortalSystem {
  private readonly root = new Group()
  private portals: BuiltZonePortal[] = []
  private currentDungeon: DungeonId | null = null

  constructor(scene: Scene, initialDungeon: DungeonId) {
    this.root.name = 'zone-transfer-portals-root'
    scene.add(this.root)
    this.rebuildForDungeon(initialDungeon)
  }

  rebuildForDungeon(dungeonId: DungeonId): void {
    if (this.currentDungeon === dungeonId && this.portals.length > 0) return
    this.clearPortals()
    this.currentDungeon = dungeonId
    const defs = getZoneTransferPortals(dungeonId)
    for (const def of defs) {
      const built = this.buildPortal(def)
      this.root.add(built.group)
      this.portals.push(built)
    }
  }

  getActivePortals(): readonly ZoneTransferPortalDef[] {
    return this.portals.map((p) => p.def)
  }

  update(elapsedSeconds: number, activeChannelPortalId: string | null = null, channelProgress = 0): void {
    for (let i = 0; i < this.portals.length; i += 1) {
      const p = this.portals[i]
      p.vortexMat.uniforms.uTime.value = elapsedSeconds + i * 1.7
      p.outerRing.rotation.z = elapsedSeconds * (i % 2 === 0 ? 0.65 : -0.65)
      p.crest.rotation.y = elapsedSeconds * 1.8
      p.crest.position.y = 3.22 + Math.sin(elapsedSeconds * 2.8 + i) * 0.08
      const channeling = activeChannelPortalId === p.def.id
      const scale = channeling ? 1 + channelProgress * 0.45 : 1 + Math.sin(elapsedSeconds * 2.6 + i) * 0.05
      p.channelRing.scale.setScalar(scale)
      p.light.intensity = (channeling ? 18 : 11.5) + Math.sin(elapsedSeconds * 4.5 + i) * 2.2
    }
  }

  dispose(): void {
    this.clearPortals()
    this.root.parent?.remove(this.root)
  }

  private clearPortals(): void {
    for (const p of this.portals) {
      this.root.remove(p.group)
      disposeObject3D(p.group)
    }
    this.portals.length = 0
  }

  private buildPortal(def: ZoneTransferPortalDef): BuiltZonePortal {
    const group = new Group()
    group.name = `zone-transfer-portal-${def.id}`
    group.position.set(def.x, 0, def.z)
    group.rotation.y = def.facingY

    const obsidianMat = new MeshStandardMaterial({ color: 0x1a1e29, roughness: 0.46, metalness: 0.66 })
    const goldMat = new MeshStandardMaterial({ color: 0xdcb464, roughness: 0.3, metalness: 0.84 })
    const glowMat = new MeshStandardMaterial({
      color: def.primaryHex,
      emissive: def.primaryHex,
      emissiveIntensity: 1.2,
      roughness: 0.22,
      metalness: 0.45,
    })

    // Stepped 16-sided Xianxia Portal Dais
    const daisBottom = new Mesh(new CylinderGeometry(1.62, 1.82, 0.16, 16), obsidianMat)
    daisBottom.position.y = 0.08
    const daisTop = new Mesh(new CylinderGeometry(1.38, 1.54, 0.12, 16), obsidianMat)
    daisTop.position.y = 0.22
    const daisTrim = new Mesh(new TorusGeometry(1.42, 0.032, 6, 32), goldMat)
    daisTrim.rotation.x = Math.PI / 2
    daisTrim.position.y = 0.28
    group.add(daisBottom, daisTop, daisTrim)

    // Twin Carved Xianxia Archway Pillars + Curved Top Crossbeam (fallback until Blender Paifang Gate mounts)
    const fallbackFrame: Mesh[] = [daisBottom, daisTop, daisTrim]
    for (const side of [-1, 1]) {
      const col = new Mesh(new BoxGeometry(0.32, 2.85, 0.34), obsidianMat)
      col.position.set(side * 1.38, 1.56, 0)
      const cap = new Mesh(new BoxGeometry(0.44, 0.14, 0.44), goldMat)
      cap.position.set(side * 1.38, 2.96, 0)
      const runeInset = new Mesh(new BoxGeometry(0.08, 1.9, 0.38), glowMat)
      runeInset.position.set(side * 1.38, 1.6, 0)
      group.add(col, cap, runeInset)
      fallbackFrame.push(col, cap, runeInset)
    }
    const lintel = new Mesh(new BoxGeometry(3.45, 0.24, 0.42), obsidianMat)
    lintel.position.set(0, 3.02, 0)
    const lintelGold = new Mesh(new BoxGeometry(3.65, 0.09, 0.48), goldMat)
    lintelGold.position.set(0, 2.88, 0)
    group.add(lintel, lintelGold)
    fallbackFrame.push(lintel, lintelGold)

    void loadWorldPropModel('portal_gate').then((model) => {
      if (!model || !group.parent) return
      group.add(model)
      for (const m of fallbackFrame) m.visible = false
    })

    // Swirling GLSL Biome Vortex Disc
    const vortexMat = createPortalVortexMaterial(def.primaryHex, def.secondaryHex)
    const vortexDisc = new Mesh(new CircleGeometry(1.18, 36), vortexMat)
    vortexDisc.position.set(0, 1.56, 0)
    group.add(vortexDisc)

    // Rotating Runic Outer Torus
    const outerRing = new Mesh(new TorusGeometry(1.22, 0.045, 8, 36), glowMat)
    outerRing.position.set(0, 1.56, 0)
    group.add(outerRing)

    // Floating Apex Destination Crystal
    const crest = new Mesh(new OctahedronGeometry(0.24), glowMat)
    crest.scale.set(0.75, 1.4, 0.75)
    crest.position.set(0, 3.22, 0)
    group.add(crest)

    // Ground Walk-In Channeling Halo Ring
    const channelRing = new Mesh(
      new RingGeometry(1.52, 1.72, 36),
      new MeshBasicMaterial({
        color: def.primaryHex,
        transparent: true,
        opacity: 0.72,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    )
    channelRing.rotation.x = -Math.PI / 2
    channelRing.position.y = 0.04
    group.add(channelRing)

    const light = new PointLight(def.primaryHex, 11.5, 11, 1.6)
    light.position.set(0, 1.7, 0.7)
    group.add(light)

    return { def, group, vortexMat, outerRing, crest, channelRing, light }
  }
}
