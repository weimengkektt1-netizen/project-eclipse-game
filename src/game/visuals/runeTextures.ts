import { CanvasTexture, SRGBColorSpace } from 'three'

export interface CombatVfxTextureSet {
  runeCircle: CanvasTexture
  energyBurst: CanvasTexture
  slashArc: CanvasTexture
  splashDecal: CanvasTexture
}

let cachedVfxTex: CombatVfxTextureSet | null | undefined

function makeCanvas(size: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  return c
}

/**
 * Procedural high-contrast additive VFX textures inspired by AAA action RPGs:
 * gothic eclipse magic arrays, crackling lightning/flame bursts, luminous slash trails,
 * and impact ground splashes. Zero external dependencies; returns null in headless Node.
 */
export function getCombatVfxTextures(): CombatVfxTextureSet | null {
  if (cachedVfxTex !== undefined) return cachedVfxTex

  const runeC = makeCanvas(512)
  const burstC = makeCanvas(512)
  const slashC = makeCanvas(256)
  const splashC = makeCanvas(256)
  if (!runeC || !burstC || !slashC || !splashC) {
    cachedVfxTex = null
    return null
  }

  // 1. Gothic Eclipse Magic Circle (concentric rings, 8-point star, carved sigils, outer runic ticks)
  {
    const ctx = runeC.getContext('2d')!
    const cx = 256
    const cy = 256
    ctx.clearRect(0, 0, 512, 512)

    // Soft radiant center aura
    const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 246)
    bg.addColorStop(0, 'rgba(255, 255, 255, 0.52)')
    bg.addColorStop(0.32, 'rgba(255, 255, 255, 0.16)')
    bg.addColorStop(0.74, 'rgba(255, 255, 255, 0.08)')
    bg.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 512, 512)

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)'
    ctx.shadowColor = '#ffffff'
    ctx.shadowBlur = 10

    // Concentric rings
    for (const [r, lw] of [[236, 4.5], [218, 2], [176, 3.2], [116, 2.5], [64, 3]] as const) {
      ctx.beginPath()
      ctx.lineWidth = lw
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.stroke()
    }

    // Dual interlocked rotated squares (8-point gothic seal)
    for (const rot of [0, Math.PI / 4]) {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(rot)
      ctx.lineWidth = 2.6
      const s = 152
      ctx.strokeRect(-s, -s, s * 2, s * 2)
      ctx.restore()
    }

    // 24 radial runic tick strokes & glyphs between outer rings
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(a)
      ctx.lineWidth = i % 3 === 0 ? 3.2 : 1.8
      ctx.beginPath()
      ctx.moveTo(182, 0)
      ctx.lineTo(i % 3 === 0 ? 214 : 202, 0)
      ctx.stroke()
      if (i % 3 === 0) {
        // Diamond star point on outer rim
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.moveTo(246, 0)
        ctx.lineTo(234, 6)
        ctx.lineTo(222, 0)
        ctx.lineTo(234, -6)
        ctx.closePath()
        ctx.fill()
      }
      ctx.restore()
    }

    // Central eclipse crescent emblem
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(cx, cy, 34, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    ctx.arc(cx + 12, cy - 6, 26, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
  }

  // 2. Crackling Electric / Molten Energy Tendril Burst
  {
    const ctx = burstC.getContext('2d')!
    const cx = 256
    const cy = 256
    ctx.clearRect(0, 0, 512, 512)

    const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, 240)
    core.addColorStop(0, 'rgba(255, 255, 255, 0.96)')
    core.addColorStop(0.22, 'rgba(255, 255, 255, 0.55)')
    core.addColorStop(0.58, 'rgba(255, 255, 255, 0.16)')
    core.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = core
    ctx.fillRect(0, 0, 512, 512)

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'
    ctx.shadowColor = '#ffffff'
    ctx.shadowBlur = 12
    // 14 jagged branching energy arcs radiating outward
    for (let i = 0; i < 14; i += 1) {
      const baseA = (i / 14) * Math.PI * 2 + (i % 2) * 0.14
      ctx.beginPath()
      ctx.lineWidth = i % 2 === 0 ? 4.2 : 2.4
      ctx.moveTo(cx, cy)
      let dist = 28
      let angle = baseA
      for (let seg = 0; seg < 6; seg += 1) {
        dist += 32 + ((i * 19 + seg * 37) % 14)
        angle += (((i * 23 + seg * 41) % 100) / 100 - 0.5) * 0.42
        ctx.lineTo(cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist)
      }
      ctx.stroke()
    }
    // Outer crackling shockwave ring
    ctx.beginPath()
    ctx.lineWidth = 5
    for (let i = 0; i <= 48; i += 1) {
      const a = (i / 48) * Math.PI * 2
      const jitter = 188 + Math.sin(i * 5.7) * 14 + Math.cos(i * 11.3) * 8
      const px = cx + Math.cos(a) * jitter
      const py = cy + Math.sin(a) * jitter
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.stroke()
  }

  // 3. Razor-Sharp Luminous Crescent Slash Ribbon
  {
    const ctx = slashC.getContext('2d')!
    ctx.clearRect(0, 0, 256, 256)
    const cx = 128
    const cy = 128

    // Draw tapered crescent sweep from -115deg to +115deg
    ctx.save()
    ctx.shadowColor = '#ffffff'
    ctx.shadowBlur = 14
    for (let layer = 0; layer < 3; layer += 1) {
      const steps = 40
      const outerR = 114 - layer * 4
      const maxThick = 42 - layer * 14
      const alpha = layer === 0 ? 0.35 : layer === 1 ? 0.68 : 1.0
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`
      ctx.beginPath()
      for (let i = 0; i <= steps; i += 1) {
        const u = i / steps
        const a = -Math.PI * 0.64 + u * Math.PI * 1.28
        const px = cx + Math.cos(a) * outerR
        const py = cy + Math.sin(a) * outerR
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      for (let i = steps; i >= 0; i -= 1) {
        const u = i / steps
        const a = -Math.PI * 0.64 + u * Math.PI * 1.28
        // Taper sharply at tail (u=0), thickest near leading edge (u=0.82)
        const taper = Math.pow(Math.sin(u * Math.PI), 0.75) * (0.35 + u * 0.65)
        const innerR = outerR - maxThick * taper
        ctx.lineTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR)
      }
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  // 4. Impact Ground Splash Decal (radial organic splatter)
  {
    const ctx = splashC.getContext('2d')!
    const cx = 128
    const cy = 128
    ctx.clearRect(0, 0, 256, 256)
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 108)
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)')
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.35)')
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    for (let i = 0; i <= 32; i += 1) {
      const a = (i / 32) * Math.PI * 2
      const r = 72 + Math.sin(i * 3.7) * 26 + Math.cos(i * 7.1) * 14
      const px = cx + Math.cos(a) * r
      const py = cy + Math.sin(a) * r
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fill()
  }

  const makeTex = (canvas: HTMLCanvasElement): CanvasTexture => {
    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    return tex
  }

  cachedVfxTex = {
    runeCircle: makeTex(runeC),
    energyBurst: makeTex(burstC),
    slashArc: makeTex(slashC),
    splashDecal: makeTex(splashC),
  }
  return cachedVfxTex
}
