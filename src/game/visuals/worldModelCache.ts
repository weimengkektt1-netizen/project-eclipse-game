import { Color, Group, Mesh, MeshStandardMaterial, Object3D } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { BossType, EnemyType } from '../simulation/types'

export type WorldPropModelId =
  | 'shrine_frenzy'
  | 'shrine_protection'
  | 'shrine_haste'
  | 'shrine_greed'
  | 'camp_reliquary'
  | 'camp_waystone'
  | 'camp_campfire'
  | 'portal_gate'
  | 'env_pillar'
  | 'env_brazier'
  | 'env_guardian_statue'
  | 'env_bamboo_cluster'
  | 'env_frost_spire'
  | 'env_lava_obelisk'
  | 'env_astral_monolith'
  | 'env_ancient_ding'
  | 'env_iron_gate_arch'
  | 'env_ruined_boulder'
  | 'env_cathedral_altar'

export const ALL_WORLD_PROP_IDS: readonly WorldPropModelId[] = [
  'shrine_frenzy',
  'shrine_protection',
  'shrine_haste',
  'shrine_greed',
  'camp_reliquary',
  'camp_waystone',
  'camp_campfire',
  'portal_gate',
  'env_pillar',
  'env_brazier',
  'env_guardian_statue',
  'env_bamboo_cluster',
  'env_frost_spire',
  'env_lava_obelisk',
  'env_astral_monolith',
  'env_ancient_ding',
  'env_iron_gate_arch',
  'env_ruined_boulder',
  'env_cathedral_altar',
]

export const ALL_ENEMY_MODEL_IDS: readonly EnemyType[] = [
  'ashenReaver',
  'ashenReaverElite',
  'ashenArcher',
  'ashenStalker',
  'ashenSentinel',
]

export const ALL_BOSS_MODEL_IDS: readonly BossType[] = [
  'ashenWarden',
  'moltenColossus',
  'astralHierophant',
]

const templateCache = new Map<string, Promise<Group | null>>()

function assetUrl(relPath: string): string {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'
  const normalized = base.endsWith('/') ? base : `${base}/`
  return `${normalized}${relPath}`
}

function loadCachedTemplate(relPath: string): Promise<Group | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve(null)
  }
  const existing = templateCache.get(relPath)
  if (existing) return existing

  const promise = new Promise<Group | null>((resolve) => {
    const loader = new GLTFLoader()
    loader.load(
      assetUrl(relPath),
      (gltf) => {
        const root = gltf.scene
        root.traverse((obj) => {
          if (obj instanceof Mesh) {
            obj.castShadow = true
            obj.receiveShadow = true
          }
        })
        resolve(root)
      },
      undefined,
      () => resolve(null),
    )
  })
  templateCache.set(relPath, promise)
  return promise
}

function cloneWithFreshMaterials(template: Group, cloneMaterials: boolean): Group {
  const cloned = template.clone(true)
  if (cloneMaterials) {
    cloned.traverse((obj) => {
      if (obj instanceof Mesh) {
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) => (m && typeof m.clone === 'function' ? m.clone() : m))
        } else if (obj.material && typeof obj.material.clone === 'function') {
          obj.material = obj.material.clone()
        }
      }
    })
  }
  return cloned
}

export async function loadWorldPropModel(
  id: WorldPropModelId,
  cloneMaterials = false,
): Promise<Group | null> {
  const template = await loadCachedTemplate(`models/props/${id}.glb`)
  if (!template) return null
  return cloneWithFreshMaterials(template, cloneMaterials)
}

export async function loadEnemyBlenderModel(type: EnemyType): Promise<Group | null> {
  const template = await loadCachedTemplate(`models/enemies/${type}.glb`)
  if (!template) return null
  return cloneWithFreshMaterials(template, true)
}

export async function loadBossBlenderModel(type: BossType): Promise<Group | null> {
  const template = await loadCachedTemplate(`models/bosses/${type}.glb`)
  if (!template) return null
  return cloneWithFreshMaterials(template, true)
}

export async function loadTreasureGoblinModel(): Promise<Group | null> {
  const template = await loadCachedTemplate('models/enemies/treasureGoblin.glb')
  if (!template) return null
  return cloneWithFreshMaterials(template, true)
}

export interface BlenderCreatureTintEntry {
  material: MeshStandardMaterial
  baseEmissive: Color
  baseIntensity: number
}

export interface BlenderCreatureRigHandle {
  readonly materials: BlenderCreatureTintEntry[]
  setOverlayState(emissiveHex: number | null, flashStrength: number, enraged?: boolean): void
}

export interface ArticulatedPivotMap {
  torso: Group
  leftLeg: Group
  rightLeg: Group
  leftArm: Group
  rightArm: Group
  orbit?: Group
  preserve?: ReadonlySet<Object3D>
}

/**
 * Mounts sculpted Blender articulated sub-trees (torso, leftLeg, rightLeg, leftArm, rightArm, orbit)
 * directly into existing animated Three.js rig pivots, hiding procedural fallback primitives while
 * preserving animated child pivots (limbs, capes) and providing unified hit-flash / slow / enrage tinting.
 */
export function mountArticulatedBlenderParts(
  glbRoot: Group,
  pivots: ArticulatedPivotMap,
): BlenderCreatureRigHandle {
  const preserve = new Set<Object3D>([
    pivots.torso,
    pivots.leftLeg,
    pivots.rightLeg,
    pivots.leftArm,
    pivots.rightArm,
  ])
  if (pivots.orbit) preserve.add(pivots.orbit)
  if (pivots.preserve) {
    for (const p of pivots.preserve) preserve.add(p)
  }

  const materials: BlenderCreatureTintEntry[] = []
  const seenMats = new Set<MeshStandardMaterial>()

  const keys: Array<'torso' | 'leftLeg' | 'rightLeg' | 'leftArm' | 'rightArm' | 'orbit'> = [
    'torso',
    'leftLeg',
    'rightLeg',
    'leftArm',
    'rightArm',
    'orbit',
  ]

  for (const key of keys) {
    const targetPivot = pivots[key]
    if (!targetPivot) continue
    const sourcePart = glbRoot.getObjectByName(key)
    if (!sourcePart) continue

    // Hide legacy procedural meshes attached directly to this pivot (keeping articulated child pivots & capes!)
    for (const child of targetPivot.children) {
      if (preserve.has(child)) continue
      child.visible = false
    }

    sourcePart.removeFromParent()
    sourcePart.position.set(0, 0, 0)
    sourcePart.rotation.set(0, 0, 0)
    sourcePart.scale.set(1, 1, 1)
    sourcePart.traverse((obj) => {
      if (obj instanceof Mesh) {
        obj.castShadow = true
        obj.receiveShadow = true
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) {
          if (m instanceof MeshStandardMaterial && !seenMats.has(m)) {
            seenMats.add(m)
            materials.push({
              material: m,
              baseEmissive: m.emissive.clone(),
              baseIntensity: m.emissiveIntensity,
            })
          }
        }
      }
    })
    targetPivot.add(sourcePart)
  }

  const tmpColor = new Color()
  return {
    materials,
    setOverlayState(emissiveHex, flashStrength, enraged = false) {
      for (const entry of materials) {
        const isBaseGlow = entry.baseIntensity > 0.8
        if (flashStrength > 0.02) {
          entry.material.emissive.setHex(0xffe7b8)
          entry.material.emissiveIntensity = Math.max(entry.baseIntensity, 0.9 + flashStrength * 1.6)
        } else if (emissiveHex !== null && !isBaseGlow) {
          tmpColor.setHex(emissiveHex)
          entry.material.emissive.copy(tmpColor)
          entry.material.emissiveIntensity = enraged ? 0.55 : 0.42
        } else {
          entry.material.emissive.copy(entry.baseEmissive)
          entry.material.emissiveIntensity = enraged && isBaseGlow
            ? entry.baseIntensity * 1.45
            : entry.baseIntensity
        }
      }
    },
  }
}
