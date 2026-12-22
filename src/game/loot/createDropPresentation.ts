import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  RingGeometry,
  Scene,
} from 'three'
import type { ItemRarity } from './items'
import type { WorldDrop } from '../progression/rewardSystem'
import { getCombatVfxTextures } from '../visuals/runeTextures'

const RARITY_COLORS: Readonly<Record<ItemRarity, number>> = {
  common: 0xcfc8bb,
  magic: 0x6cb4ff,
  rare: 0xffd25a,
  legendary: 0xff8424,
}

/**
 * Observes RewardState drops and renders them with Diablo-style sky-piercing
 * light pillars, incandescent cores, and rotating rune floor halos for Rare/Legendary loot.
 */
export class DropPresentation {
  private readonly scene: Scene
  private readonly gemGeometry = new OctahedronGeometry(0.22, 0)
  private readonly ringGeometry = new RingGeometry(0.36, 0.46, 28, 1)
  private readonly runeHaloGeometry = new PlaneGeometry(1.7, 1.7)
  private readonly beamGeometry = new CylinderGeometry(0.06, 0.24, 6.8, 12, 1, true)
  private readonly coreBeamGeometry = new CylinderGeometry(0.025, 0.08, 7.2, 8, 1, true)
  private readonly gemMaterials: Record<ItemRarity, MeshStandardMaterial>
  private readonly ringMaterials: Record<ItemRarity, MeshBasicMaterial>
  private readonly beamMaterials: Record<'rare' | 'legendary', MeshBasicMaterial>
  private readonly coreBeamMaterial: MeshBasicMaterial
  private readonly runeHaloMaterials: Record<'rare' | 'legendary', MeshBasicMaterial>
  private readonly active = new Map<number, Group>()
  private readonly pool: Group[] = []
  private elapsed = 0

  constructor(scene: Scene) {
    this.scene = scene
    this.ringGeometry.rotateX(-Math.PI / 2)
    this.runeHaloGeometry.rotateX(-Math.PI / 2)
    const vfxTex = getCombatVfxTextures()

    this.gemMaterials = {
      common: this.createGemMaterial('common'),
      magic: this.createGemMaterial('magic'),
      rare: this.createGemMaterial('rare'),
      legendary: this.createGemMaterial('legendary'),
    }
    this.ringMaterials = {
      common: this.createRingMaterial('common'),
      magic: this.createRingMaterial('magic'),
      rare: this.createRingMaterial('rare'),
      legendary: this.createRingMaterial('legendary'),
    }
    this.beamMaterials = {
      rare: new MeshBasicMaterial({
        color: RARITY_COLORS.rare,
        transparent: true,
        opacity: 0.24,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
      legendary: new MeshBasicMaterial({
        color: RARITY_COLORS.legendary,
        transparent: true,
        opacity: 0.44,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    }
    this.coreBeamMaterial = new MeshBasicMaterial({
      color: 0xfff4d2,
      transparent: true,
      opacity: 0.68,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
    this.runeHaloMaterials = {
      rare: new MeshBasicMaterial({
        color: RARITY_COLORS.rare,
        map: vfxTex?.runeCircle ?? null,
        transparent: true,
        opacity: 0.42,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
      legendary: new MeshBasicMaterial({
        color: RARITY_COLORS.legendary,
        map: vfxTex?.runeCircle ?? null,
        transparent: true,
        opacity: 0.72,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    }
  }

  update(drops: readonly WorldDrop[], deltaSeconds: number): void {
    this.elapsed += Math.max(0, deltaSeconds)
    const seen = new Set<number>()
    for (const drop of drops) {
      seen.add(drop.id)
      let group = this.active.get(drop.id)
      if (!group) {
        group = this.acquire(drop.item.rarity)
        group.position.set(drop.x, 0, drop.z)
        this.active.set(drop.id, group)
      }
      const gem = group.children[0]
      const beam = group.children[2]
      const runeHalo = group.children[4]
      gem.position.y = 0.58 + Math.sin(this.elapsed * 3.4 + drop.id) * 0.1
      gem.rotation.y = this.elapsed * 2.1 + drop.id
      if (beam.visible) {
        const pulse = 1 + Math.sin(this.elapsed * 5.2 + drop.id) * 0.12
        beam.scale.x = pulse
        beam.scale.z = pulse
      }
      if (runeHalo.visible) {
        runeHalo.rotation.y = this.elapsed * 0.85 + drop.id
      }
    }
    for (const [id, group] of this.active) {
      if (seen.has(id)) continue
      this.active.delete(id)
      this.release(group)
    }
  }

  clear(): void {
    for (const group of this.active.values()) this.release(group)
    this.active.clear()
  }

  get activeCount(): number {
    return this.active.size
  }

  dispose(): void {
    this.clear()
    this.pool.length = 0
    this.gemGeometry.dispose()
    this.ringGeometry.dispose()
    this.runeHaloGeometry.dispose()
    this.beamGeometry.dispose()
    this.coreBeamGeometry.dispose()
    for (const material of Object.values(this.gemMaterials)) material.dispose()
    for (const material of Object.values(this.ringMaterials)) material.dispose()
    for (const material of Object.values(this.beamMaterials)) material.dispose()
    for (const material of Object.values(this.runeHaloMaterials)) material.dispose()
    this.coreBeamMaterial.dispose()
  }

  private acquire(rarity: ItemRarity): Group {
    const group = this.pool.pop() ?? this.createGroup()
    const gem = group.children[0] as Mesh
    const ring = group.children[1] as Mesh
    const beam = group.children[2] as Mesh
    const coreBeam = group.children[3] as Mesh
    const runeHalo = group.children[4] as Mesh

    gem.material = this.gemMaterials[rarity]
    ring.material = this.ringMaterials[rarity]
    if (rarity === 'legendary' || rarity === 'rare') {
      beam.material = this.beamMaterials[rarity]
      beam.visible = true
      beam.scale.set(1, rarity === 'legendary' ? 1.05 : 0.62, 1)
      beam.position.y = rarity === 'legendary' ? 3.45 : 2.15
      coreBeam.visible = rarity === 'legendary'
      runeHalo.material = this.runeHaloMaterials[rarity]
      runeHalo.visible = true
      runeHalo.scale.setScalar(rarity === 'legendary' ? 1.25 : 0.85)
    } else {
      beam.visible = false
      coreBeam.visible = false
      runeHalo.visible = false
    }
    group.scale.setScalar(rarity === 'legendary' ? 1.28 : rarity === 'rare' ? 1.14 : 1)
    group.visible = true
    this.scene.add(group)
    return group
  }

  private release(group: Group): void {
    this.scene.remove(group)
    group.visible = false
    this.pool.push(group)
  }

  private createGroup(): Group {
    const group = new Group()
    group.name = 'loot-drop'
    const gem = new Mesh(this.gemGeometry, this.gemMaterials.common)
    const ring = new Mesh(this.ringGeometry, this.ringMaterials.common)
    ring.position.y = 0.032
    const beam = new Mesh(this.beamGeometry, this.beamMaterials.rare)
    beam.position.y = 3.45
    beam.visible = false
    const coreBeam = new Mesh(this.coreBeamGeometry, this.coreBeamMaterial)
    coreBeam.position.y = 3.6
    coreBeam.visible = false
    const runeHalo = new Mesh(this.runeHaloGeometry, this.runeHaloMaterials.rare)
    runeHalo.position.y = 0.03
    runeHalo.visible = false
    group.add(gem, ring, beam, coreBeam, runeHalo)
    return group
  }

  private createGemMaterial(rarity: ItemRarity): MeshStandardMaterial {
    return new MeshStandardMaterial({
      color: RARITY_COLORS[rarity],
      emissive: RARITY_COLORS[rarity],
      emissiveIntensity: rarity === 'legendary' ? 1.45 : rarity === 'rare' ? 0.95 : rarity === 'magic' ? 0.65 : 0.3,
      roughness: 0.28,
      metalness: 0.45,
    })
  }

  private createRingMaterial(rarity: ItemRarity): MeshBasicMaterial {
    return new MeshBasicMaterial({
      color: RARITY_COLORS[rarity],
      transparent: true,
      opacity: rarity === 'legendary' ? 0.92 : rarity === 'rare' ? 0.72 : rarity === 'magic' ? 0.58 : 0.38,
      blending: AdditiveBlending,
      depthWrite: false,
    })
  }
}
