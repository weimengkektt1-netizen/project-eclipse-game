import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PointLight,
  Scene,
  TorusGeometry,
} from 'three'
import { SHRINE_DEFINITIONS } from './shrineSystem'
import type { DungeonShrineState } from './shrineSystem'
import { getArmorMetalTextures } from '../visuals/proceduralTextures'
import { loadWorldPropModel } from '../visuals/worldModelCache'
import type { WorldPropModelId } from '../visuals/worldModelCache'

interface ShrineVisual {
  id: string
  root: Group
  crystal: Mesh
  halo: Mesh
  light: PointLight
  consumed: boolean
}

export class ShrinePresentation {
  private readonly root = new Group()
  private visuals: ShrineVisual[] = []

  constructor(scene: Scene) {
    this.root.name = 'dungeon-shrines-root'
    scene.add(this.root)
  }

  syncShrines(shrines: readonly DungeonShrineState[]): void {
    this.clear()
    const norm = getArmorMetalTextures()?.metalNormal ?? null
    const stoneMat = new MeshStandardMaterial({
      color: 0x1c202a,
      roughness: 0.62,
      metalness: 0.42,
      normalMap: norm,
    })
    const goldMat = new MeshStandardMaterial({
      color: 0xc99c52,
      roughness: 0.32,
      metalness: 0.82,
    })

    for (const shrine of shrines) {
      const def = SHRINE_DEFINITIONS[shrine.kind]
      const g = new Group()
      g.name = `shrine-${shrine.id}`
      g.position.set(shrine.x, 0, shrine.z)

      // Sculpted 16-sided stepped Xianxia Ancient Spirit Altar (上古聚灵石坛)
      const base = new Mesh(new CylinderGeometry(0.74, 0.92, 0.22, 16), stoneMat)
      base.position.y = 0.11
      base.castShadow = true
      base.receiveShadow = true
      g.add(base)

      const midTier = new Mesh(new CylinderGeometry(0.56, 0.68, 0.18, 16), stoneMat)
      midTier.position.y = 0.3
      g.add(midTier)

      const pillar = new Mesh(new CylinderGeometry(0.24, 0.36, 1.24, 16), stoneMat)
      pillar.position.y = 0.98
      pillar.castShadow = true
      g.add(pillar)

      const collar = new Mesh(new TorusGeometry(0.32, 0.036, 8, 24), goldMat)
      collar.rotation.x = Math.PI / 2
      collar.position.y = 1.58
      g.add(collar)

      // Floating Xianxia Spirit Crystal surrounded by tilted antique-gold celestial orbital ring
      const crystalMat = new MeshStandardMaterial({
        color: def.colorHex,
        emissive: def.colorHex,
        emissiveIntensity: 1.18,
        roughness: 0.18,
        metalness: 0.25,
      })
      const crystal = new Mesh(new OctahedronGeometry(0.24, 0), crystalMat)
      crystal.scale.set(0.75, 1.55, 0.75)
      crystal.position.y = 2.12
      const orbitRing = new Mesh(new TorusGeometry(0.46, 0.022, 6, 24), goldMat)
      orbitRing.rotation.x = Math.PI * 0.34
      crystal.add(orbitRing)
      g.add(crystal)

      // Restrained ethereal floor spirit ring (zero harsh neon plastic glare)
      const halo = new Mesh(
        new TorusGeometry(1.12, 0.03, 6, 36),
        new MeshBasicMaterial({
          color: def.colorHex,
          transparent: true,
          opacity: 0.48,
          blending: AdditiveBlending,
          depthWrite: false,
          side: DoubleSide,
        }),
      )
      halo.rotation.x = Math.PI / 2
      halo.position.y = 0.04
      g.add(halo)

      const light = new PointLight(def.colorHex, 5.2, 6.8, 1.8)
      light.position.y = 2.15
      g.add(light)

      const fallbackParts = [base, midTier, pillar, collar]
      const propId = `shrine_${shrine.kind}` as WorldPropModelId
      void loadWorldPropModel(propId).then((model) => {
        if (!model || !g.parent) return
        g.add(model)
        for (const p of fallbackParts) p.visible = false
        crystal.position.y = shrine.kind === 'haste' ? 2.76 : 2.38
      })

      this.root.add(g)
      this.visuals.push({ id: shrine.id, root: g, crystal, halo, light, consumed: shrine.consumed })
    }
  }

  update(shrines: readonly DungeonShrineState[], elapsedSeconds: number): void {
    for (const v of this.visuals) {
      const state = shrines.find((s) => s.id === v.id)
      const consumed = state?.consumed ?? true
      v.consumed = consumed
      v.crystal.visible = !consumed
      v.halo.visible = !consumed
      v.light.visible = !consumed
      if (!consumed) {
        v.crystal.position.y = 2.18 + Math.sin(elapsedSeconds * 3.1) * 0.14
        v.crystal.rotation.y = elapsedSeconds * 1.9
        const pulse = 1 + Math.sin(elapsedSeconds * 4.2) * 0.08
        v.halo.scale.set(pulse, pulse, 1)
        v.light.intensity = 7.2 + Math.sin(elapsedSeconds * 5.0) * 1.8
      }
    }
  }

  clear(): void {
    for (const v of this.visuals) {
      this.root.remove(v.root)
    }
    this.visuals = []
  }

  dispose(): void {
    this.clear()
    this.root.parent?.remove(this.root)
  }
}
