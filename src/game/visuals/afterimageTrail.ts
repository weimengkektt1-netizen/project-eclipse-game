import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
} from 'three'
import { createPainterlySlashMaterial } from './shaderVfx'

function createArcRibbonGeometry(innerR: number, outerR: number, startAng: number, sweepAng: number, segs = 28): BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs
    const a = startAng + sweepAng * t
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    // Taper inner thickness softly at both ends for a razor crescent silhouette
    const taper = Math.sin(t * Math.PI)
    const rIn = innerR + (outerR - innerR) * (1 - taper) * 0.48
    positions.push(ca * rIn, 0, sa * rIn)
    positions.push(ca * outerR, 0, sa * outerR)
    uvs.push(t, 0, t, 1)
    if (i < segs) {
      const b = i * 2
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geo.setIndex(indices)
  return geo
}

interface AfterimageInstance {
  group: Group
  materials: MeshBasicMaterial[]
  elapsed: number
  duration: number
  baseScale: number
}

interface BladeArcInstance {
  group: Group
  materials: Array<MeshBasicMaterial | ShaderMaterial>
  shaderMat?: ShaderMaterial
  elapsed: number
  duration: number
  startYaw: number
  sweepYaw: number
  baseScale: number
}

interface ScorchDecalInstance {
  mesh: Mesh
  material: MeshBasicMaterial
  elapsed: number
  duration: number
}

const MAX_AFTERIMAGES = 10
const MAX_BLADE_ARCS = 8
const MAX_SCORCH_DECALS = 12

/**
 * High-impact Gate-of-Mists / Diablo combat juice layer:
 * 1. Holographic 3D Dodge & Perfect-Dodge Afterimage Ghosts
 * 2. Sweeping 3D Crescent Blade Arc Ribbons on melee combos & heavy skills
 * 3. Pooled Ground Impact Scorch / Rune Crater Decals that fade smoothly
 */
export class CombatTrailSystem {
  private readonly root = new Group()
  private readonly afterimages: AfterimageInstance[] = []
  private readonly bladeArcs: BladeArcInstance[] = []
  private readonly scorchDecals: ScorchDecalInstance[] = []

  // Shared lightweight geometries
  private readonly ghostBodyGeo = new CapsuleGeometry(0.24, 0.62, 4, 8)
  private readonly ghostHeadGeo = new SphereGeometry(0.18, 8, 6)
  private readonly ghostRingGeo = new RingGeometry(0.32, 0.56, 20)
  private readonly outerArcGeo = createArcRibbonGeometry(0.68, 1.44, -1.25, 2.5, 28)
  private readonly innerArcGeo = new RingGeometry(1.12, 1.36, 22, 1, -1.05, 2.1)
  private readonly scorchGeo = new CircleGeometry(1.0, 20)

  constructor(scene: Scene) {
    this.root.name = 'combat-trails-root'
    scene.add(this.root)
  }

  /** Spawns a glowing translucent hero silhouette ghost behind a Dodge or Perfect Dodge. */
  spawnDodgeAfterimage(
    x: number,
    y: number,
    z: number,
    rotationY: number,
    colorHex: number,
    isPerfect = false,
  ): void {
    if (this.afterimages.length >= MAX_AFTERIMAGES) {
      const oldest = this.afterimages.shift()
      if (oldest) this.removeGroup(oldest.group, oldest.materials)
    }

    const group = new Group()
    group.position.set(x, y, z)
    group.rotation.y = rotationY

    const bodyMat = new MeshBasicMaterial({
      color: isPerfect ? 0xfff3c4 : colorHex,
      transparent: true,
      opacity: isPerfect ? 0.68 : 0.46,
      blending: AdditiveBlending,
      depthWrite: false,
    })
    const ringMat = new MeshBasicMaterial({
      color: isPerfect ? 0xffd15c : colorHex,
      transparent: true,
      opacity: isPerfect ? 0.78 : 0.42,
      side: DoubleSide,
      blending: AdditiveBlending,
      depthWrite: false,
    })

    const torso = new Mesh(this.ghostBodyGeo, bodyMat)
    torso.position.y = 0.88
    const head = new Mesh(this.ghostHeadGeo, bodyMat)
    head.position.y = 1.54
    const baseRing = new Mesh(this.ghostRingGeo, ringMat)
    baseRing.rotation.x = -Math.PI / 2
    baseRing.position.y = 0.05

    group.add(torso, head, baseRing)
    const baseScale = isPerfect ? 1.14 : 1.0
    group.scale.setScalar(baseScale)
    this.root.add(group)

    this.afterimages.push({
      group,
      materials: [bodyMat, ringMat],
      elapsed: 0,
      duration: isPerfect ? 0.56 : 0.38,
      baseScale,
    })
  }

  /** Spawns a sweeping 3D crescent slash arc around the attacker's facing direction. */
  spawnBladeArc(
    x: number,
    y: number,
    z: number,
    rotationY: number,
    radius: number,
    colorHex: number,
    stage: 1 | 2 | 3 = 1,
  ): void {
    if (this.bladeArcs.length >= MAX_BLADE_ARCS) {
      const oldest = this.bladeArcs.shift()
      if (oldest) this.removeGroup(oldest.group, oldest.materials)
    }

    const group = new Group()
    group.position.set(x, y + 0.96, z)

    // Alternate slash tilt per combo stage for dynamic swordplay choreography
    const tiltZ = stage === 1 ? 0.24 : stage === 2 ? -0.28 : 0.06
    const swingSign = stage === 2 ? -1 : 1
    const startYaw = rotationY - Math.PI / 2 - swingSign * 0.72
    const sweepYaw = swingSign * (stage === 3 ? 2.15 : 1.55)
    group.rotation.set(0, startYaw, tiltZ)

    const shaderMat = createPainterlySlashMaterial(colorHex, stage === 3 ? 0xfff8df : 0xfff0cc)
    const outerMesh = new Mesh(this.outerArcGeo, shaderMat)
    group.add(outerMesh)

    // Stage 3 heavy finisher / execute gets a dramatic upper twin-arc layer
    if (stage === 3) {
      const twinMesh = new Mesh(this.outerArcGeo, shaderMat)
      twinMesh.rotation.z = 0.24
      twinMesh.position.y = 0.08
      twinMesh.scale.setScalar(1.16)
      group.add(twinMesh)
    }

    const baseScale = Math.max(0.75, radius * 0.88)
    group.scale.setScalar(baseScale)
    this.root.add(group)

    this.bladeArcs.push({
      group,
      materials: [shaderMat],
      shaderMat,
      elapsed: 0,
      duration: stage === 3 ? 0.34 : 0.24,
      startYaw,
      sweepYaw,
      baseScale,
    })
  }

  /** Spawns a subtle fading scorch/rune impact mark on the dungeon floor. */
  spawnGroundScorch(x: number, z: number, radius: number, colorHex: number): void {
    if (this.scorchDecals.length >= MAX_SCORCH_DECALS) {
      const oldest = this.scorchDecals.shift()
      if (oldest) {
        oldest.mesh.parent?.remove(oldest.mesh)
        oldest.material.dispose()
      }
    }

    const material = new MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.34,
      blending: AdditiveBlending,
      depthWrite: false,
    })
    const mesh = new Mesh(this.scorchGeo, material)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, 0.024, z)
    mesh.scale.setScalar(Math.max(0.45, radius))
    this.root.add(mesh)

    this.scorchDecals.push({
      mesh,
      material,
      elapsed: 0,
      duration: 2.6,
    })
  }

  update(deltaSeconds: number): void {
    const dt = Math.max(0, deltaSeconds)

    for (let i = this.afterimages.length - 1; i >= 0; i -= 1) {
      const item = this.afterimages[i]
      item.elapsed += dt
      const t = item.elapsed / item.duration
      if (t >= 1) {
        this.removeGroup(item.group, item.materials)
        this.afterimages.splice(i, 1)
        continue
      }
      const fade = (1 - t) * (1 - t)
      item.group.position.y += dt * 0.22
      item.group.scale.setScalar(item.baseScale * (1 + t * 0.16))
      item.materials[0].opacity = 0.55 * fade
      item.materials[1].opacity = 0.65 * fade
    }

    for (let i = this.bladeArcs.length - 1; i >= 0; i -= 1) {
      const arc = this.bladeArcs[i]
      arc.elapsed += dt
      const t = arc.elapsed / arc.duration
      if (t >= 1) {
        this.removeGroup(arc.group, arc.materials)
        this.bladeArcs.splice(i, 1)
        continue
      }
      const easeOut = 1 - (1 - t) * (1 - t)
      const fade = 1 - t * t
      arc.group.rotation.y = arc.startYaw + arc.sweepYaw * easeOut
      arc.group.scale.setScalar(arc.baseScale * (0.88 + easeOut * 0.3))
      if (arc.shaderMat) {
        arc.shaderMat.uniforms.uProgress.value = t
        arc.shaderMat.uniforms.uOpacity.value = Math.min(1, fade * 1.15)
      } else {
        for (const m of arc.materials) {
          if (m instanceof MeshBasicMaterial) m.opacity = 0.78 * fade
        }
      }
    }

    for (let i = this.scorchDecals.length - 1; i >= 0; i -= 1) {
      const decal = this.scorchDecals[i]
      decal.elapsed += dt
      const t = decal.elapsed / decal.duration
      if (t >= 1) {
        decal.mesh.parent?.remove(decal.mesh)
        decal.material.dispose()
        this.scorchDecals.splice(i, 1)
        continue
      }
      decal.material.opacity = 0.34 * (1 - t)
    }
  }

  dispose(): void {
    for (const item of this.afterimages) this.removeGroup(item.group, item.materials)
    for (const arc of this.bladeArcs) this.removeGroup(arc.group, arc.materials)
    for (const decal of this.scorchDecals) {
      decal.mesh.parent?.remove(decal.mesh)
      decal.material.dispose()
    }
    this.afterimages.length = 0
    this.bladeArcs.length = 0
    this.scorchDecals.length = 0
    this.ghostBodyGeo.dispose()
    this.ghostHeadGeo.dispose()
    this.ghostRingGeo.dispose()
    this.outerArcGeo.dispose()
    this.innerArcGeo.dispose()
    this.scorchGeo.dispose()
    this.root.parent?.remove(this.root)
  }

  private removeGroup(group: Group, materials: Array<MeshBasicMaterial | ShaderMaterial>): void {
    group.parent?.remove(group)
    for (const mat of materials) mat.dispose()
  }
}
