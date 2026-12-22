import type { AnimationClip, Group } from 'three'
import { Mesh, MeshStandardMaterial } from 'three'
import { markShadowCasters } from './sceneResources'
import type { PlayerClassId } from '../simulation/types'

export interface LoadedGlbAsset {
  scene: Group
  animations: AnimationClip[]
}

const HERO_GLB_FILENAMES: Record<PlayerClassId, string> = {
  barbarian: 'hero-barbarian.glb',
  wizard: 'hero-wizard.glb',
  demonHunter: 'hero-demon-hunter.glb',
}

const customHeroGlbOverrides = new Map<PlayerClassId, { name: string; buffer: ArrayBuffer }>()
const overrideListeners = new Set<(classId: PlayerClassId) => void>()
const fetchedBufferCache = new Map<string, Promise<ArrayBuffer | null>>()

function getBasePrefix(): string {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'
  return base.endsWith('/') ? base : `${base}/`
}

export function getHeroGlbUrl(classId: PlayerClassId): string {
  return `${getBasePrefix()}models/${HERO_GLB_FILENAMES[classId]}`
}

export function getSharedDefaultHeroGlbUrl(): string {
  return `${getBasePrefix()}models/wanglin.glb`
}

export function setCustomHeroGlbOverride(
  classId: PlayerClassId,
  fileName: string,
  buffer: ArrayBuffer,
): void {
  customHeroGlbOverrides.set(classId, { name: fileName, buffer })
  for (const listener of overrideListeners) listener(classId)
}

export function clearCustomHeroGlbOverride(classId: PlayerClassId): void {
  if (!customHeroGlbOverrides.delete(classId)) return
  for (const listener of overrideListeners) listener(classId)
}

export function getCustomHeroGlbOverride(classId: PlayerClassId): { name: string; buffer: ArrayBuffer } | null {
  return customHeroGlbOverrides.get(classId) ?? null
}

export function subscribeHeroGlbOverride(listener: (classId: PlayerClassId) => void): () => void {
  overrideListeners.add(listener)
  return () => {
    overrideListeners.delete(listener)
  }
}

async function normalizeGlbScene(root: Group, targetHeight?: number): Promise<Group> {
  const { Box3, Vector3 } = await import('three')
  root.updateMatrixWorld(true)
  if (targetHeight && targetHeight > 0) {
    const box = new Box3().setFromObject(root)
    const size = new Vector3()
    const center = new Vector3()
    box.getSize(size)
    if (size.y > 1e-4) {
      const scale = targetHeight / size.y
      root.scale.multiplyScalar(scale)
      root.updateMatrixWorld(true)
      box.setFromObject(root)
      box.getCenter(center)
      root.position.x -= center.x
      root.position.z -= center.z
      root.position.y -= box.min.y
    }
  }
  root.traverse((obj) => {
    if (obj instanceof Mesh) {
      obj.castShadow = true
      obj.receiveShadow = true
      // Keep large skinned characters visible even during wide sword swings
      obj.frustumCulled = false
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const m of mats) {
        if (m instanceof MeshStandardMaterial) {
          m.envMapIntensity = Math.max(m.envMapIntensity || 1, 1.15)
          m.needsUpdate = true
        }
      }
    }
  })
  markShadowCasters(root)
  return root
}

async function fetchGlbBufferCached(url: string): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null
  const existing = fetchedBufferCache.get(url)
  if (existing) return existing

  const promise = (async () => {
    try {
      const res = await fetch(url)
      if (!res.ok) return null
      const contentType = (res.headers.get('content-type') || '').toLowerCase()
      if (contentType.includes('text/html') || contentType.includes('text/plain')) return null
      const buf = await res.arrayBuffer()
      // Verify glTF binary magic header "glTF" (0x46546C67)
      if (buf.byteLength < 12) return null
      const view = new DataView(buf)
      if (view.getUint32(0, true) !== 0x46546c67) return null
      return buf
    } catch {
      return null
    }
  })()

  fetchedBufferCache.set(url, promise)
  return promise
}

/**
 * Optional lazy GLB/glTF 3D model loader from URL (with in-memory ArrayBuffer cache so switching
 * classes or opening the 3D Hero Showcase never re-downloads the model).
 * Zero initial bundle overhead (GLTFLoader is dynamically imported only when a valid GLB exists).
 */
export async function loadOptionalGlbModel(url: string, targetHeight = 2.15): Promise<LoadedGlbAsset | null> {
  const buffer = await fetchGlbBufferCached(url)
  if (!buffer) return null
  return loadGlbFromArrayBuffer(buffer, targetHeight)
}

/**
 * Parse a .glb ArrayBuffer directly in browser memory for instant live preview & gameplay.
 */
export async function loadGlbFromArrayBuffer(
  buffer: ArrayBuffer,
  targetHeight = 2.15,
): Promise<LoadedGlbAsset | null> {
  if (typeof window === 'undefined') return null
  try {
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
    const loader = new GLTFLoader()
    const copy = buffer.slice(0)
    const gltf = await loader.parseAsync(copy, '')
    const scene = await normalizeGlbScene(gltf.scene, targetHeight)
    return { scene, animations: gltf.animations ?? [] }
  } catch {
    return null
  }
}
