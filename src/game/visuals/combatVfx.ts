import {
  AdditiveBlending,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  RingGeometry,
  Scene,
} from 'three'

interface SlashArcVfx {
  mesh: Mesh
  material: MeshBasicMaterial
  elapsed: number
  duration: number
  startRotY: number
  sweepDelta: number
  baseScale: number
}

interface SparkParticle {
  mesh: Mesh
  material: MeshBasicMaterial
  vx: number
  vy: number
  vz: number
  elapsed: number
  duration: number
  baseScale: number
}

interface ShockRingVfx {
  mesh: Mesh
  material: MeshBasicMaterial
  elapsed: number
  duration: number
  maxScale: number
}

/**
 * Lightweight pooled 3D combat VFX system (glowing slash ribbons, hit sparks,
 * critical impact rings) engineered to shine with UnrealBloomPass.
 */
export class CombatVfxSystem {
  private readonly root = new Group()
  private readonly slashGeo = new RingGeometry(0.55, 1.38, 22, 1, -Math.PI * 0.42, Math.PI * 0.84)
  private readonly ringGeo = new RingGeometry(0.68, 1.0, 28)
  private readonly sparkGeo = new OctahedronGeometry(0.085, 0)
  private readonly slashes: SlashArcVfx[] = []
  private readonly sparks: SparkParticle[] = []
  private readonly rings: ShockRingVfx[] = []

  constructor(scene: Scene) {
    this.root.name = 'combat-vfx-root'
    this.slashGeo.rotateX(-Math.PI / 2)
    this.ringGeo.rotateX(-Math.PI / 2)
    scene.add(this.root)
  }

  spawnSlashArc(
    x: number,
    z: number,
    facingY: number,
    colorHex: number,
    radius = 1.45,
    comboStage: 1 | 2 | 3 = 1,
  ): void {
    const dir = comboStage === 2 ? -1 : 1
    const material = new MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
    const mesh = new Mesh(this.slashGeo, material)
    mesh.position.set(x, 0.92 + (comboStage === 3 ? 0.1 : 0), z)
    const startRotY = facingY - Math.PI / 2 - dir * 0.55
    mesh.rotation.y = startRotY
    mesh.rotation.z = dir * 0.16
    const baseScale = radius * (comboStage === 3 ? 1.24 : 1.0)
    mesh.scale.setScalar(baseScale)
    this.root.add(mesh)
    this.slashes.push({
      mesh,
      material,
      elapsed: 0,
      duration: comboStage === 3 ? 0.24 : 0.18,
      startRotY,
      sweepDelta: dir * 1.15,
      baseScale,
    })
  }

  spawnHitBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count = 8,
    speedMultiplier = 1,
  ): void {
    const clamped = Math.min(18, count)
    for (let i = 0; i < clamped; i += 1) {
      const material = new MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfff0c8 : colorHex,
        transparent: true,
        opacity: 1,
        blending: AdditiveBlending,
        depthWrite: false,
      })
      const mesh = new Mesh(this.sparkGeo, material)
      mesh.position.set(x, y, z)
      const angle = (Math.PI * 2 * i) / clamped + (Math.random() - 0.5) * 0.55
      const horiz = (2.4 + Math.random() * 3.8) * speedMultiplier
      const vy = (2.2 + Math.random() * 3.5) * speedMultiplier
      const baseScale = (0.7 + Math.random() * 0.75) * (speedMultiplier > 1.1 ? 1.25 : 1)
      mesh.scale.set(baseScale * 0.7, baseScale * 1.9, baseScale * 0.7)
      this.root.add(mesh)
      this.sparks.push({
        mesh,
        material,
        vx: Math.cos(angle) * horiz,
        vy,
        vz: Math.sin(angle) * horiz,
        elapsed: 0,
        duration: 0.24 + Math.random() * 0.2,
        baseScale,
      })
    }
  }

  spawnShockwave(x: number, z: number, colorHex: number, maxScale = 2.6, duration = 0.34): void {
    const material = new MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
    const mesh = new Mesh(this.ringGeo, material)
    mesh.position.set(x, 0.12, z)
    mesh.scale.setScalar(0.25)
    this.root.add(mesh)
    this.rings.push({ mesh, material, elapsed: 0, duration, maxScale })
  }

  update(deltaSeconds: number): void {
    for (let i = this.slashes.length - 1; i >= 0; i -= 1) {
      const s = this.slashes[i]
      s.elapsed += deltaSeconds
      const t = s.elapsed / s.duration
      if (t >= 1) {
        this.root.remove(s.mesh)
        s.material.dispose()
        this.slashes.splice(i, 1)
        continue
      }
      const ease = 1 - (1 - t) * (1 - t)
      s.mesh.rotation.y = s.startRotY + s.sweepDelta * ease
      s.mesh.scale.setScalar(s.baseScale * (0.9 + ease * 0.25))
      s.material.opacity = (1 - t) * 0.95
    }

    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const p = this.sparks[i]
      p.elapsed += deltaSeconds
      const t = p.elapsed / p.duration
      if (t >= 1) {
        this.root.remove(p.mesh)
        p.material.dispose()
        this.sparks.splice(i, 1)
        continue
      }
      p.vy -= 11.5 * deltaSeconds
      p.mesh.position.x += p.vx * deltaSeconds
      p.mesh.position.y = Math.max(0.06, p.mesh.position.y + p.vy * deltaSeconds)
      p.mesh.position.z += p.vz * deltaSeconds
      p.mesh.rotation.x += 12 * deltaSeconds
      p.mesh.rotation.y += 9 * deltaSeconds
      const shrink = 1 - t
      p.mesh.scale.set(p.baseScale * 0.65 * shrink, p.baseScale * 1.8 * shrink, p.baseScale * 0.65 * shrink)
      p.material.opacity = shrink
    }

    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const r = this.rings[i]
      r.elapsed += deltaSeconds
      const t = r.elapsed / r.duration
      if (t >= 1) {
        this.root.remove(r.mesh)
        r.material.dispose()
        this.rings.splice(i, 1)
        continue
      }
      const ease = 1 - Math.pow(1 - t, 3)
      r.mesh.scale.setScalar(0.25 + (r.maxScale - 0.25) * ease)
      r.material.opacity = (1 - t) * 0.88
    }
  }

  clear(): void {
    for (const s of this.slashes) {
      this.root.remove(s.mesh)
      s.material.dispose()
    }
    this.slashes.length = 0
    for (const p of this.sparks) {
      this.root.remove(p.mesh)
      p.material.dispose()
    }
    this.sparks.length = 0
    for (const r of this.rings) {
      this.root.remove(r.mesh)
      r.material.dispose()
    }
    this.rings.length = 0
  }

  dispose(): void {
    this.clear()
    this.slashGeo.dispose()
    this.ringGeo.dispose()
    this.sparkGeo.dispose()
    this.root.parent?.remove(this.root)
  }
}
