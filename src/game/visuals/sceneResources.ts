import {
  DirectionalLight, InstancedMesh, LineSegments, Mesh, MeshStandardMaterial, PCFShadowMap,
} from 'three'
import type { BufferGeometry, Material, Object3D, WebGLRenderer } from 'three'
import type { RenderQualityPreset } from '../profile/profile'

/** Keep VFX, UI rings and small trim out of the depth pass. */
export function markShadowCasters(body: Object3D, minimumRadius = 0.14): void {
  body.traverse(object => {
    if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return
    if (object.material.transparent) return
    const geometry = object.geometry
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    object.castShadow = geometry.boundingSphere!.radius * object.scale.length() / Math.sqrt(3) >= minimumRadius
    object.receiveShadow = true
  })
}

export function setMoonShadows(
  renderer: WebGLRenderer, light: DirectionalLight, quality: RenderQualityPreset, touch: boolean,
): void {
  const size = quality === 'high' ? (touch ? 1024 : 2048) : quality === 'balanced' && !touch ? 1024 : 0
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.enabled = light.castShadow = size > 0
  const shadow = light.shadow
  if (size === 0) {
    shadow.dispose()
    shadow.map = null
    return
  }
  shadow.mapSize.setScalar(Math.min(size, renderer.capabilities.maxTextureSize))
  Object.assign(shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 0.5, far: 50 })
  shadow.camera.updateProjectionMatrix()
  shadow.bias = -0.00028
  shadow.normalBias = 0.026
  shadow.radius = 1.45
  shadow.intensity = 0.88
  shadow.needsUpdate = true
}

export function disposeObject3D(root: Object3D): void {
  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  root.traverse((object) => {
    if (object instanceof DirectionalLight) object.dispose()
    if (!(object instanceof Mesh) && !(object instanceof LineSegments)) return
    if (object instanceof InstancedMesh) object.dispose()
    geometries.add(object.geometry)
    if (Array.isArray(object.material)) {
      for (const material of object.material) materials.add(material)
    } else {
      materials.add(object.material)
    }
  })
  for (const geometry of geometries) geometry.dispose()
  for (const material of materials) material.dispose()
}
