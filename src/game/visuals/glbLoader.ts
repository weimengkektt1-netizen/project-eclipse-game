import type { AnimationClip, Group } from 'three'
import { markShadowCasters } from './sceneResources'

export interface LoadedGlbAsset {
  scene: Group
  animations: AnimationClip[]
}

/**
 * Optional lazy GLB/glTF 3D model loader hook.
 * Zero initial bundle overhead (GLTFLoader is code-split and only loaded if a .glb asset is requested).
 * Allows seamless drop-in of Blender / Sketchfab sculpted character or prop meshes under public/models/.
 */
export async function loadOptionalGlbModel(url: string, targetHeight?: number): Promise<LoadedGlbAsset | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null
  try {
    const head = await fetch(url, { method: 'HEAD' })
    if (!head.ok) return null
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
    const { Box3, Vector3 } = await import('three')
    const loader = new GLTFLoader()
    const gltf = await loader.loadAsync(url)
    const root = gltf.scene
    if (targetHeight && targetHeight > 0) {
      const box = new Box3().setFromObject(root)
      const size = new Vector3()
      box.getSize(size)
      if (size.y > 1e-4) {
        const s = targetHeight / size.y
        root.scale.multiplyScalar(s)
        box.setFromObject(root)
        root.position.y -= box.min.y
      }
    }
    markShadowCasters(root)
    return { scene: root, animations: gltf.animations }
  } catch {
    return null
  }
}
