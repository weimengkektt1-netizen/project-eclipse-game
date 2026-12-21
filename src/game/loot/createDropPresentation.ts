import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  RingGeometry,
  Scene,
} from 'three'
import type { ItemRarity } from './items'
import type { WorldDrop } from '../progression/rewardSystem'

const RARITY_COLORS: Readonly<Record<ItemRarity, number>> = {
  common: 0xcfc8bb,
  magic: 0x6fa6e0,
  rare: 0xf0c060,
  legendary: 0xff8a2b,
}

/**
 * Observes RewardState drops and renders them. Geometry/materials are shared across all drops so
 * spawning and collecting never allocate GPU resources after construction.
 */
export class DropPresentation {
  private readonly scene: Scene
  private readonly gemGeometry = new OctahedronGeometry(0.2, 0)
  private readonly ringGeometry = new RingGeometry(0.34, 0.42, 24, 1)
  private readonly beamGeometry = new CylinderGeometry(0.05, 0.16, 2.6, 8, 1, true)
  private readonly gemMaterials: Record<ItemRarity, MeshStandardMaterial>
  private readonly ringMaterials: Record<ItemRarity, MeshBasicMaterial>
  private readonly beamMaterials: Record<'rare' | 'legendary', MeshBasicMaterial>
  private readonly active = new Map<number, Group>()
  private readonly pool: Group[] = []
  private elapsed = 0

  constructor(scene: Scene) {
    this.scene = scene
    this.ringGeometry.rotateX(-Math.PI / 2)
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
        opacity: 0.16,
        depthWrite: false,
      }),
      legendary: new MeshBasicMaterial({
        color: RARITY_COLORS.legendary,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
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
      gem.position.y = 0.55 + Math.sin(this.elapsed * 3 + drop.id) * 0.08
      gem.rotation.y = this.elapsed * 1.6 + drop.id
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
    this.beamGeometry.dispose()
    for (const material of Object.values(this.gemMaterials)) material.dispose()
    for (const material of Object.values(this.ringMaterials)) material.dispose()
    for (const material of Object.values(this.beamMaterials)) material.dispose()
  }

  private acquire(rarity: ItemRarity): Group {
    const group = this.pool.pop() ?? this.createGroup()
    const gem = group.children[0] as Mesh
    const ring = group.children[1] as Mesh
    const beam = group.children[2] as Mesh
    gem.material = this.gemMaterials[rarity]
    ring.material = this.ringMaterials[rarity]
    if (rarity === 'legendary' || rarity === 'rare') {
      beam.material = this.beamMaterials[rarity]
      beam.visible = true
    } else {
      beam.visible = false
    }
    group.scale.setScalar(rarity === 'legendary' ? 1.32 : rarity === 'rare' ? 1.18 : 1)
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
    ring.position.y = 0.03
    const beam = new Mesh(this.beamGeometry, this.beamMaterials.rare)
    beam.position.y = 1.35
    beam.visible = false
    group.add(gem, ring, beam)
    return group
  }

  private createGemMaterial(rarity: ItemRarity): MeshStandardMaterial {
    return new MeshStandardMaterial({
      color: RARITY_COLORS[rarity],
      emissive: RARITY_COLORS[rarity],
      emissiveIntensity: rarity === 'legendary' ? 1.0 : rarity === 'common' ? 0.25 : 0.6,
      roughness: 0.35,
      metalness: 0.4,
    })
  }

  private createRingMaterial(rarity: ItemRarity): MeshBasicMaterial {
    return new MeshBasicMaterial({
      color: RARITY_COLORS[rarity],
      transparent: true,
      opacity: rarity === 'legendary' ? 0.85 : rarity === 'common' ? 0.35 : 0.6,
      depthWrite: false,
    })
  }
}
