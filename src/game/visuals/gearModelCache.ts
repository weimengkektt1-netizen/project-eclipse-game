import type { Group } from 'three'
import type { GearVisualId } from '../loot/gearVisuals'

const templatePromises = new Map<GearVisualId, Promise<Group | null>>()
const resolvedTemplates = new Map<GearVisualId, Group | null>()

function resolveBaseUrl(): string {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'
  return base.endsWith('/') ? base : `${base}/`
}

export function getGearGlbUrl(visualId: GearVisualId): string {
  return `${resolveBaseUrl()}models/gear/${visualId}.glb`
}

export function getGearIconUrl(visualId: GearVisualId): string {
  return `${resolveBaseUrl()}art/gear/${visualId}.png`
}

/**
 * Loads and caches a Blender-crafted 3D equipment `.glb` template once per visualId,
 * returning an independent deep clone ready to attach to a ground loot drop or hero bone socket.
 * Safely returns `null` in headless Node test environments.
 */
export async function loadGearModelInstance(visualId: GearVisualId): Promise<Group | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null
  }
  if (resolvedTemplates.has(visualId)) {
    const cached = resolvedTemplates.get(visualId)
    return cached ? cached.clone(true) : null
  }
  let promise = templatePromises.get(visualId)
  if (!promise) {
    promise = (async () => {
      try {
        const res = await fetch(getGearGlbUrl(visualId))
        if (!res.ok) return null
        const buffer = await res.arrayBuffer()
        const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
        const loader = new GLTFLoader()
        const gltf = await new Promise<{ scene: Group }>((resolve, reject) => {
          loader.parse(buffer, '', resolve, reject)
        })
        gltf.scene.name = `gear-glb-${visualId}`
        resolvedTemplates.set(visualId, gltf.scene)
        return gltf.scene
      } catch {
        resolvedTemplates.set(visualId, null)
        return null
      }
    })()
    templatePromises.set(visualId, promise)
  }
  const tpl = await promise
  return tpl ? tpl.clone(true) : null
}
