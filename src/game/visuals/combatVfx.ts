import {
  AdditiveBlending,
  BoxGeometry,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  RingGeometry,
  Scene,
  ShaderMaterial,
} from 'three'
import { getCombatVfxTextures } from './runeTextures'
import { createShockwaveShaderMaterial } from './shaderVfx'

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
  material: MeshBasicMaterial | ShaderMaterial
  isShader?: boolean
  elapsed: number
  duration: number
  maxScale: number
  spinSpeed: number
}

interface SkyBladeVfx {
  group: Group
  materials: MeshBasicMaterial[]
  elapsed: number
  duration: number
  startY: number
  endY: number
  impacted: boolean
  impactX: number
  impactZ: number
  impactColor: number
  isGiant: boolean
}

/**
 * Multi-stage AAA 3D combat VFX engine:
 * - Feathered glowing crescent weapon slash ribbons
 * - Rotating Gothic Eclipse ground magic arrays + crackling lightning/energy bursts
 * - Plunging colossal sky-blades & orbiting spectral swords (Diablo / Wuxia showstopper)
 * - Radial impact splashes, shockwaves & blooming hit spark fountains
 */
export class CombatVfxSystem {
  private readonly root = new Group()
  private readonly planeGeo = new PlaneGeometry(2.4, 2.4)
  private readonly ringGeo = new RingGeometry(0.68, 1.0, 32)
  private readonly sparkGeo = new OctahedronGeometry(0.085, 0)
  private readonly bladeGeo = new ConeGeometry(0.14, 1.8, 4)
  private readonly hiltGeo = new BoxGeometry(0.54, 0.1, 0.1)
  private readonly handleGeo = new BoxGeometry(0.09, 0.42, 0.09)
  private readonly slashes: SlashArcVfx[] = []
  private readonly sparks: SparkParticle[] = []
  private readonly rings: ShockRingVfx[] = []
  private readonly skyBlades: SkyBladeVfx[] = []

  constructor(scene: Scene) {
    this.root.name = 'combat-vfx-root'
    this.planeGeo.rotateX(-Math.PI / 2)
    this.ringGeo.rotateX(-Math.PI / 2)
    this.bladeGeo.rotateX(Math.PI) // point blade tip downward
    scene.add(this.root)
  }

  spawnSlashArc(
    x: number,
    z: number,
    facingY: number,
    colorHex: number,
    radius = 1.65,
    comboStage: 1 | 2 | 3 = 1,
  ): void {
    const tex = getCombatVfxTextures()
    const dir = comboStage === 2 ? -1 : 1
    const material = new MeshBasicMaterial({
      color: colorHex,
      map: tex?.slashArc ?? null,
      transparent: true,
      opacity: 0.96,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
    const mesh = new Mesh(this.planeGeo, material)
    mesh.position.set(x, 0.94 + (comboStage === 3 ? 0.12 : 0), z)
    const startRotY = facingY - Math.PI / 2 - dir * 0.72
    mesh.rotation.y = startRotY
    mesh.rotation.z = dir * (comboStage === 3 ? 0.24 : 0.15)
    const baseScale = radius * (comboStage === 3 ? 1.32 : 1.05)
    mesh.scale.setScalar(baseScale)
    this.root.add(mesh)
    this.slashes.push({
      mesh,
      material,
      elapsed: 0,
      duration: comboStage === 3 ? 0.28 : 0.2,
      startRotY,
      sweepDelta: dir * 1.45,
      baseScale,
    })
  }

  spawnRuneArray(
    x: number,
    z: number,
    colorHex: number,
    radius = 3.2,
    duration = 0.95,
  ): void {
    const tex = getCombatVfxTextures()
    // Layer 1: rotating carved Eclipse Magic Circle
    const circleMat = new MeshBasicMaterial({
      color: colorHex,
      map: tex?.runeCircle ?? null,
      transparent: true,
      opacity: 0.92,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
    const circle = new Mesh(this.planeGeo, circleMat)
    circle.position.set(x, 0.08, z)
    circle.scale.setScalar(radius * 0.35)
    this.root.add(circle)
    this.rings.push({
      mesh: circle,
      material: circleMat,
      elapsed: 0,
      duration,
      maxScale: radius,
      spinSpeed: 1.4,
    })

    // Layer 2: crackling radial lightning/energy surge
    if (tex?.energyBurst) {
      const burstMat = new MeshBasicMaterial({
        color: 0xffffff,
        map: tex.energyBurst,
        transparent: true,
        opacity: 0.9,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      })
      const burst = new Mesh(this.planeGeo, burstMat)
      burst.position.set(x, 0.14, z)
      burst.scale.setScalar(radius * 0.28)
      this.root.add(burst)
      this.rings.push({
        mesh: burst,
        material: burstMat,
        elapsed: 0,
        duration: duration * 0.52,
        maxScale: radius * 1.15,
        spinSpeed: -2.6,
      })
    }
  }

  /**
   * Showstopper Xianxia 万剑归宗 (Myriad Swords Return): ground Rune Array + 8 cascading
   * golden-hilted Spirit Jian + a colossal radiant central Jian plunging down into a shockwave!
   */
  spawnSkyBladeBarrage(
    x: number,
    z: number,
    bladeColor = 0x6ce0ff,
    hiltColor = 0xffd66b,
  ): void {
    this.spawnRuneArray(x, z, bladeColor, 3.6, 1.1)

    // Giant central plunging Immortal Jian
    this.createFallingSword(x, z, 1.92, 6.4, 1.35, 0.74, bladeColor, hiltColor, 0, true)

    // 8 cascading Xianxia flying spirit swords in staggered inner + outer sword array
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2 + 0.25
      const dist = i % 2 === 0 ? 1.45 : 2.3
      const sx = x + Math.cos(angle) * dist
      const sz = z + Math.sin(angle) * dist
      this.createFallingSword(
        sx,
        sz,
        i % 2 === 0 ? 0.78 : 0.62,
        4.3 + (i % 4) * 0.55,
        0.88,
        0.64 + i * 0.035,
        bladeColor,
        hiltColor,
        ((i % 3) - 1) * 0.16,
        false,
      )
    }
  }

  /**
   * Signature 《仙逆》 Ancient God Triple-Star Halo (古神三星法相) soaring above Wang Lin
   * on Ultimate Awakening [R] and Cultivation Realm Breakthroughs!
   */
  spawnAncientGodSeal(x: number, z: number, colorHex = 0xffd86b): void {
    const group = new Group()
    group.position.set(x, 2.35, z)

    const starMat = new MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.96,
      blending: AdditiveBlending,
      depthWrite: false,
    })
    const ringMat = new MeshBasicMaterial({
      color: 0xfff0b8,
      transparent: true,
      opacity: 0.85,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
    const ring = new Mesh(this.ringGeo, ringMat)
    ring.scale.setScalar(1.18)
    group.add(ring)

    // 3 Ancient God rotating golden stars arranged in equilateral celestial formation
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2
      const star = new Mesh(this.sparkGeo, starMat)
      star.position.set(Math.cos(a) * 0.88, 0.08, Math.sin(a) * 0.88)
      star.scale.set(2.1, 2.1, 2.1)
      group.add(star)
    }

    this.root.add(group)
    this.skyBlades.push({
      group,
      materials: [starMat, ringMat],
      elapsed: 0,
      duration: 1.05,
      startY: 1.9,
      endY: 3.15,
      impacted: true,
      impactX: x,
      impactZ: z,
      impactColor: colorHex,
      isGiant: false,
    })
  }

  private createFallingSword(
    x: number,
    z: number,
    scale: number,
    startY: number,
    endY: number,
    duration: number,
    bladeColor: number,
    hiltColor: number,
    tiltZ: number,
    isGiant: boolean,
  ): void {
    const g = new Group()
    g.position.set(x, startY, z)
    g.rotation.z = tiltZ
    g.rotation.x = tiltZ * 0.5
    g.scale.setScalar(scale)

    const bladeMat = new MeshBasicMaterial({
      color: bladeColor,
      transparent: true,
      opacity: 0.95,
      blending: AdditiveBlending,
      depthWrite: false,
    })
    const coreMat = new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: AdditiveBlending,
      depthWrite: false,
    })
    const hiltMat = new MeshBasicMaterial({
      color: hiltColor,
      transparent: true,
      opacity: 0.98,
      blending: AdditiveBlending,
      depthWrite: false,
    })

    const blade = new Mesh(this.bladeGeo, bladeMat)
    blade.position.y = 0
    const core = new Mesh(this.bladeGeo, coreMat)
    core.scale.set(0.45, 0.92, 0.45)
    const hilt = new Mesh(this.hiltGeo, hiltMat)
    hilt.position.y = 0.92
    const handle = new Mesh(this.handleGeo, hiltMat)
    handle.position.y = 1.15
    g.add(blade, core, hilt, handle)

    this.root.add(g)
    this.skyBlades.push({
      group: g,
      materials: [bladeMat, coreMat, hiltMat],
      elapsed: 0,
      duration,
      startY,
      endY,
      impacted: false,
      impactX: x,
      impactZ: z,
      impactColor: bladeColor,
      isGiant,
    })
  }

  spawnBloodDecal(x: number, z: number, colorHex = 0xd92638, radius = 1.15): void {
    const tex = getCombatVfxTextures()
    const material = new MeshBasicMaterial({
      color: colorHex,
      map: tex?.splashDecal ?? null,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      side: DoubleSide,
    })
    const mesh = new Mesh(this.planeGeo, material)
    mesh.position.set(x, 0.04, z)
    mesh.rotation.y = Math.random() * Math.PI * 2
    mesh.scale.setScalar(radius * 0.45)
    this.root.add(mesh)
    this.rings.push({
      mesh,
      material,
      elapsed: 0,
      duration: 0.95,
      maxScale: radius,
      spinSpeed: 0,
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
    const clamped = Math.min(20, count)
    for (let i = 0; i < clamped; i += 1) {
      const material = new MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfff4d4 : colorHex,
        transparent: true,
        opacity: 1,
        blending: AdditiveBlending,
        depthWrite: false,
      })
      const mesh = new Mesh(this.sparkGeo, material)
      mesh.position.set(x, y, z)
      const angle = (Math.PI * 2 * i) / clamped + (Math.random() - 0.5) * 0.55
      const horiz = (2.6 + Math.random() * 4.2) * speedMultiplier
      const vy = (2.5 + Math.random() * 3.8) * speedMultiplier
      const baseScale = (0.72 + Math.random() * 0.78) * (speedMultiplier > 1.1 ? 1.28 : 1)
      mesh.scale.set(baseScale * 0.65, baseScale * 2.1, baseScale * 0.65)
      this.root.add(mesh)
      this.sparks.push({
        mesh,
        material,
        vx: Math.cos(angle) * horiz,
        vy,
        vz: Math.sin(angle) * horiz,
        elapsed: 0,
        duration: 0.25 + Math.random() * 0.22,
        baseScale,
      })
    }
  }

  spawnShockwave(x: number, z: number, colorHex: number, maxScale = 2.6, duration = 0.36): void {
    const material = createShockwaveShaderMaterial(colorHex)
    const mesh = new Mesh(this.planeGeo, material)
    mesh.position.set(x, 0.11, z)
    mesh.scale.setScalar(0.28)
    this.root.add(mesh)
    this.rings.push({ mesh, material, isShader: true, elapsed: 0, duration, maxScale: maxScale * 0.95, spinSpeed: 0 })
  }

  /**
   * Sekiro / Gate-of-Mists star-glint combat cue right at a Boss's weapon/chest
   * signaling an imminent parryable (gold) or unblockable (crimson) strike.
   */
  spawnParryGlint(x: number, y: number, z: number, colorHex = 0xffe47a): void {
    const group = new Group()
    group.position.set(x, y, z)
    const matA = new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: AdditiveBlending,
      depthWrite: false,
    })
    const matB = new MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.94,
      blending: AdditiveBlending,
      depthWrite: false,
    })
    const spikeH = new Mesh(this.hiltGeo, matA)
    spikeH.scale.set(2.4, 0.45, 0.45)
    const spikeV = new Mesh(this.hiltGeo, matB)
    spikeV.rotation.z = Math.PI / 2
    spikeV.scale.set(1.9, 0.42, 0.42)
    const core = new Mesh(this.sparkGeo, matA)
    core.scale.setScalar(2.4)
    group.add(spikeH, spikeV, core)
    this.root.add(group)
    this.skyBlades.push({
      group,
      materials: [matA, matB],
      elapsed: 0,
      duration: 0.32,
      startY: y,
      endY: y + 0.14,
      impacted: true,
      impactX: x,
      impactZ: z,
      impactColor: colorHex,
      isGiant: false,
    })
  }

  /** Crisp glowing martial X-slash impact flash directly on a struck target's torso */
  spawnImpactCross(x: number, y: number, z: number, colorHex = 0xffe49c, isHeavy = false): void {
    const scale = isHeavy ? 1.55 : 1.02
    const group = new Group()
    group.position.set(x, y, z)
    const matA = new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: AdditiveBlending,
      depthWrite: false,
    })
    const matB = new MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.94,
      blending: AdditiveBlending,
      depthWrite: false,
    })
    const bar1 = new Mesh(new BoxGeometry(0.11 * scale, 1.15 * scale, 0.08 * scale), matA)
    bar1.rotation.z = Math.PI / 4
    const bar2 = new Mesh(new BoxGeometry(0.1 * scale, 1.15 * scale, 0.08 * scale), matB)
    bar2.rotation.z = -Math.PI / 4
    group.add(bar1, bar2)
    this.root.add(group)
    this.skyBlades.push({
      group,
      materials: [matA, matB],
      elapsed: 0,
      duration: isHeavy ? 0.22 : 0.15,
      startY: y,
      endY: y,
      impacted: true,
      impactX: x,
      impactZ: z,
      impactColor: colorHex,
      isGiant: false,
    })
  }

  /** Barbarian [1] Sunder Cleave: twin counter-sweeping molten whirlwind crescents matching true radius */
  spawnWhirlwindRing(x: number, z: number, primaryHex = 0xff8a30, secondaryHex = 0xffdf70, radius = 3.1): void {
    this.spawnSlashArc(x, z, 0, primaryHex, radius * 0.84, 3)
    this.spawnSlashArc(x, z, Math.PI, secondaryHex, radius * 0.78, 2)
    this.spawnShockwave(x, z, primaryHex, radius * 1.06, 0.36)
    this.spawnHitBurst(x, 0.95, z, primaryHex, 16, 1.4)
  }

  /** Barbarian [2] Iron Roar: triple staggered crimson-gold warcry shockwaves matching true radius */
  spawnSonicRoar(x: number, z: number, colorHex = 0xff7038, radius = 3.8): void {
    this.spawnShockwave(x, z, colorHex, radius * 1.04, 0.46)
    this.spawnShockwave(x, z, 0xffd86b, radius * 0.74, 0.32)
    this.spawnRuneArray(x, z, colorHex, radius * 0.86, 0.65)
    this.spawnHitBurst(x, 1.2, z, 0xffd260, 14, 1.25)
  }

  /** Barbarian [4] Blood Ward / Wizard [4] Aether Ward: rising sanctuary aegis aura matching true radius */
  spawnAegisPillar(x: number, z: number, ringColor: number, coreColor: number, radius = 2.8): void {
    this.spawnRuneArray(x, z, ringColor, radius * 0.98, 0.85)
    this.spawnShockwave(x, z, coreColor, radius * 1.04, 0.42)
    this.spawnHitBurst(x, 0.4, z, coreColor, 14, 1.1)
  }

  /** Wizard [2] Frost Ring: 8 crystalline ice spires erupting radially matching true radius */
  spawnFrostNova(x: number, z: number, radius = 3.6): void {
    this.spawnRuneArray(x, z, 0x70e8ff, radius * 0.96, 0.9)
    this.spawnShockwave(x, z, 0xb8f6ff, radius * 1.06, 0.44)
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2
      const sx = x + Math.cos(a) * (radius * 0.65)
      const sz = z + Math.sin(a) * (radius * 0.65)
      this.createFallingSword(sx, sz, 0.56, 2.4, 0.65, 0.62, 0x8ef2ff, 0xffffff, (i % 2 === 0 ? 0.18 : -0.18), false)
    }
    this.spawnHitBurst(x, 0.8, z, 0x9cf4ff, 16, 1.25)
  }

  /** Wizard [3] Starlight Lance / Demon Hunter [3] Dusk Snipe: directional energy rail flash matching true range */
  spawnBeamFlash(x: number, z: number, facingY: number, colorHex: number, length = 7.5): void {
    const dx = Math.sin(facingY)
    const dz = Math.cos(facingY)
    const mat = new MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })
    const beam = new Mesh(new BoxGeometry(0.28, 0.16, length), mat)
    beam.position.set(x + dx * (length * 0.5 + 0.5), 1.05, z + dz * (length * 0.5 + 0.5))
    beam.rotation.y = facingY
    this.root.add(beam)
    this.rings.push({ mesh: beam, material: mat, elapsed: 0, duration: 0.28, maxScale: 1.0, spinSpeed: 0 })
    this.spawnShockwave(x + dx * 0.8, z + dz * 0.8, colorHex, 2.0, 0.24)
    this.spawnHitBurst(x + dx * 1.1, 1.05, z + dz * 1.1, colorHex, 10, 1.2)
  }

  /** Demon Hunter [1] Piercing Volley / [2] Caltrop Snare / [4] Shadow Surge */
  spawnShadowBurst(x: number, z: number, colorHex = 0xc26eff, accentHex = 0xff9442, radius = 2.7): void {
    this.spawnShockwave(x, z, colorHex, radius * 1.08, 0.36)
    this.spawnRuneArray(x, z, accentHex, radius * 0.92, 0.55)
    this.spawnHitBurst(x, 0.9, z, colorHex, 16, 1.35)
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
      s.mesh.scale.setScalar(s.baseScale * (0.86 + ease * 0.34))
      s.material.opacity = Math.pow(1 - t, 1.25) * 0.98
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
      p.vy -= 12.2 * deltaSeconds
      p.mesh.position.x += p.vx * deltaSeconds
      p.mesh.position.y = Math.max(0.06, p.mesh.position.y + p.vy * deltaSeconds)
      p.mesh.position.z += p.vz * deltaSeconds
      p.mesh.rotation.x += 12 * deltaSeconds
      p.mesh.rotation.y += 9 * deltaSeconds
      const shrink = 1 - t
      p.mesh.scale.set(p.baseScale * 0.65 * shrink, p.baseScale * 2.0 * shrink, p.baseScale * 0.65 * shrink)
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
      r.mesh.scale.setScalar(0.32 + (r.maxScale - 0.32) * ease)
      if (r.spinSpeed !== 0) r.mesh.rotation.y += r.spinSpeed * deltaSeconds
      if (r.isShader && r.material instanceof ShaderMaterial) {
        r.material.uniforms.uProgress.value = t
        r.material.uniforms.uOpacity.value = 1 - t * 0.85
      } else if (r.material instanceof MeshBasicMaterial) {
        r.material.opacity = (1 - t * t) * 0.9
      }
    }

    for (let i = this.skyBlades.length - 1; i >= 0; i -= 1) {
      const b = this.skyBlades[i]
      b.elapsed += deltaSeconds
      const t = b.elapsed / b.duration
      if (t >= 1) {
        this.root.remove(b.group)
        for (const m of b.materials) m.dispose()
        this.skyBlades.splice(i, 1)
        continue
      }
      // Fast dramatic plunge during first 24% of duration, then hover-vibrate & dissolve
      const plungeT = Math.min(1, t / 0.24)
      const plungeEase = plungeT * plungeT
      b.group.position.y = b.startY + (b.endY - b.startY) * plungeEase
      if (b.endY > b.startY) {
        // Rising celestial seals spin serenely as they ascend
        b.group.rotation.y += deltaSeconds * 3.4
      }
      if (plungeT >= 1 && !b.impacted) {
        b.impacted = true
        if (b.isGiant) {
          this.spawnShockwave(b.impactX, b.impactZ, b.impactColor, 3.8, 0.42)
          this.spawnHitBurst(b.impactX, 0.9, b.impactZ, b.impactColor, 18, 1.45)
        } else {
          this.spawnHitBurst(b.impactX, 0.5, b.impactZ, b.impactColor, 5, 0.85)
        }
      }
      const fade = t > 0.62 ? 1 - (t - 0.62) / 0.38 : 1
      for (const m of b.materials) m.opacity = Math.max(0, fade * 0.95)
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
    for (const b of this.skyBlades) {
      this.root.remove(b.group)
      for (const m of b.materials) m.dispose()
    }
    this.skyBlades.length = 0
  }

  dispose(): void {
    this.clear()
    this.planeGeo.dispose()
    this.ringGeo.dispose()
    this.sparkGeo.dispose()
    this.bladeGeo.dispose()
    this.hiltGeo.dispose()
    this.handleGeo.dispose()
    this.root.parent?.remove(this.root)
  }
}
