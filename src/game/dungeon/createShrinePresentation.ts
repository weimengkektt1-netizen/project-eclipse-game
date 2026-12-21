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
    const bump = getArmorMetalTextures()?.metalBump ?? null
    const stoneMat = new MeshStandardMaterial({
      color: 0x26242d,
      roughness: 0.55,
      metalness: 0.48,
      bumpMap: bump,
      bumpScale: 0.04,
    })
    const goldMat = new MeshStandardMaterial({
      color: 0xe6b55c,
      roughness: 0.3,
      metalness: 0.78,
    })

    for (const shrine of shrines) {
      const def = SHRINE_DEFINITIONS[shrine.kind]
      const g = new Group()
      g.name = `shrine-${shrine.id}`
      g.position.set(shrine.x, 0, shrine.z)

      // Stepped gothic obsidian plinth
      const base = new Mesh(new CylinderGeometry(0.68, 0.86, 0.24, 8), stoneMat)
      base.position.y = 0.12
      g.add(base)

      const pillar = new Mesh(new CylinderGeometry(0.28, 0.42, 1.38, 8), stoneMat)
      pillar.position.y = 0.92
      g.add(pillar)

      const collar = new Mesh(new TorusGeometry(0.36, 0.045, 6, 16), goldMat)
      collar.rotation.x = Math.PI / 2
      collar.position.y = 1.62
      g.add(collar)

      // Hovering luminous crystal
      const crystalMat = new MeshStandardMaterial({
        color: def.colorHex,
        emissive: def.colorHex,
        emissiveIntensity: 1.85,
        roughness: 0.12,
        metalness: 0.2,
      })
      const crystal = new Mesh(new OctahedronGeometry(0.32, 0), crystalMat)
      crystal.scale.set(0.85, 1.45, 0.85)
      crystal.position.y = 2.18
      g.add(crystal)

      // Glowing floor rune ring
      const halo = new Mesh(
        new TorusGeometry(1.15, 0.045, 6, 32),
        new MeshBasicMaterial({
          color: def.colorHex,
          transparent: true,
          opacity: 0.78,
          blending: AdditiveBlending,
          depthWrite: false,
          side: DoubleSide,
        }),
      )
      halo.rotation.x = Math.PI / 2
      halo.position.y = 0.04
      g.add(halo)

      const light = new PointLight(def.colorHex, 7.5, 7.5, 1.8)
      light.position.y = 2.2
      g.add(light)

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
