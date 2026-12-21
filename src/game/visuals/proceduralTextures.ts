import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

export interface GothicStoneTextureSet {
  floorMap: CanvasTexture
  floorBump: CanvasTexture
  wallMap: CanvasTexture
  wallBump: CanvasTexture
}

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123
  return n - Math.floor(n)
}

function createCanvas(size: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  return canvas
}

/**
 * Synthesizes reusable dark-fantasy carved gothic stone albedo + bump textures
 * with zero external network dependencies. Returns null in headless Node tests.
 */
export function createGothicStoneTextures(): GothicStoneTextureSet | null {
  const size = 256
  const floorColorCanvas = createCanvas(size)
  const floorBumpCanvas = createCanvas(size)
  const wallColorCanvas = createCanvas(size)
  const wallBumpCanvas = createCanvas(size)
  if (!floorColorCanvas || !floorBumpCanvas || !wallColorCanvas || !wallBumpCanvas) return null

  // 1. Carved obsidian flagstones (2x2 beveled tiles with subtle weathering & gold mortar dust)
  const fCtx = floorColorCanvas.getContext('2d')
  const fbCtx = floorBumpCanvas.getContext('2d')
  if (!fCtx || !fbCtx) return null

  fCtx.fillStyle = '#2d3138'
  fCtx.fillRect(0, 0, size, size)
  fbCtx.fillStyle = '#303030'
  fbCtx.fillRect(0, 0, size, size)

  const half = size / 2
  const pad = 6
  for (let gy = 0; gy < 2; gy += 1) {
    for (let gx = 0; gx < 2; gx += 1) {
      const ox = gx * half
      const oy = gy * half
      const shade = 52 + Math.floor(hash2d(gx, gy, 1) * 18)
      const grad = fCtx.createLinearGradient(ox, oy, ox + half, oy + half)
      grad.addColorStop(0, `rgb(${shade + 14}, ${shade + 13}, ${shade + 17})`)
      grad.addColorStop(1, `rgb(${shade - 6}, ${shade - 4}, ${shade + 2})`)
      fCtx.fillStyle = grad
      fCtx.fillRect(ox + pad, oy + pad, half - pad * 2, half - pad * 2)

      // Subtle beveled top-left highlight & dark bottom-right edge
      fCtx.strokeStyle = 'rgba(182, 168, 146, 0.2)'
      fCtx.lineWidth = 2
      fCtx.strokeRect(ox + pad + 1, oy + pad + 1, half - pad * 2 - 2, half - pad * 2 - 2)

      // Carved inner gothic border
      fCtx.strokeStyle = 'rgba(18, 20, 26, 0.55)'
      fCtx.lineWidth = 1.5
      fCtx.strokeRect(ox + pad + 10, oy + pad + 10, half - pad * 2 - 20, half - pad * 2 - 20)

      // Bump map raised slab
      fbCtx.fillStyle = '#c8c8c8'
      fbCtx.fillRect(ox + pad, oy + pad, half - pad * 2, half - pad * 2)
      fbCtx.strokeStyle = '#606060'
      fbCtx.lineWidth = 2
      fbCtx.strokeRect(ox + pad + 10, oy + pad + 10, half - pad * 2 - 20, half - pad * 2 - 20)
    }
  }

  // Add fine stone grain & hairline cracks
  for (let i = 0; i < 2400; i += 1) {
    const px = Math.floor(hash2d(i, 1, 7) * size)
    const py = Math.floor(hash2d(i, 2, 13) * size)
    const bright = hash2d(i, 3, 19) > 0.5
    const alpha = 0.04 + hash2d(i, 4, 23) * 0.08
    fCtx.fillStyle = bright ? `rgba(218, 205, 185, ${alpha})` : `rgba(8, 10, 14, ${alpha * 1.4})`
    fCtx.fillRect(px, py, 2, 2)
    fbCtx.fillStyle = bright ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.14)'
    fbCtx.fillRect(px, py, 2, 2)
  }

  // Hairline fissures
  fCtx.strokeStyle = 'rgba(10, 12, 16, 0.65)'
  fbCtx.strokeStyle = 'rgba(20, 20, 20, 0.85)'
  for (let c = 0; c < 6; c += 1) {
    let cx = hash2d(c, 5, 31) * size
    let cy = hash2d(c, 6, 37) * size
    fCtx.beginPath()
    fbCtx.beginPath()
    fCtx.moveTo(cx, cy)
    fbCtx.moveTo(cx, cy)
    for (let s = 0; s < 5; s += 1) {
      cx += (hash2d(c, s, 41) - 0.5) * 28
      cy += (hash2d(c, s, 43) - 0.5) * 28
      fCtx.lineTo(cx, cy)
      fbCtx.lineTo(cx, cy)
    }
    fCtx.lineWidth = 1.2
    fbCtx.lineWidth = 1.6
    fCtx.stroke()
    fbCtx.stroke()
  }

  // 2. Chiseled cathedral masonry walls (staggered brick courses)
  const wCtx = wallColorCanvas.getContext('2d')
  const wbCtx = wallBumpCanvas.getContext('2d')
  if (!wCtx || !wbCtx) return null

  wCtx.fillStyle = '#21242b'
  wCtx.fillRect(0, 0, size, size)
  wbCtx.fillStyle = '#222222'
  wbCtx.fillRect(0, 0, size, size)

  const rows = 4
  const rowH = size / rows
  const brickW = size / 2
  for (let r = 0; r < rows; r += 1) {
    const offset = (r % 2) * (brickW / 2)
    for (let b = -1; b <= 2; b += 1) {
      const bx = b * brickW + offset
      const by = r * rowH
      const v = 64 + Math.floor(hash2d(b + 5, r, 53) * 26)
      const bGrad = wCtx.createLinearGradient(bx, by, bx, by + rowH)
      bGrad.addColorStop(0, `rgb(${v + 12}, ${v + 9}, ${v + 8})`)
      bGrad.addColorStop(1, `rgb(${v - 14}, ${v - 14}, ${v - 10})`)
      wCtx.fillStyle = bGrad
      wCtx.fillRect(bx + 3, by + 3, brickW - 6, rowH - 6)

      wCtx.fillStyle = 'rgba(216, 198, 170, 0.14)'
      wCtx.fillRect(bx + 3, by + 3, brickW - 6, 3)

      wbCtx.fillStyle = '#d4d4d4'
      wbCtx.fillRect(bx + 3, by + 3, brickW - 6, rowH - 6)
    }
  }
  for (let i = 0; i < 1800; i += 1) {
    const px = Math.floor(hash2d(i, 7, 59) * size)
    const py = Math.floor(hash2d(i, 8, 61) * size)
    const bright = hash2d(i, 9, 67) > 0.5
    wCtx.fillStyle = bright ? 'rgba(235, 220, 196, 0.08)' : 'rgba(6, 8, 12, 0.14)'
    wCtx.fillRect(px, py, 2, 2)
    wbCtx.fillStyle = bright ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.15)'
    wbCtx.fillRect(px, py, 2, 2)
  }

  const floorMap = new CanvasTexture(floorColorCanvas)
  floorMap.colorSpace = SRGBColorSpace
  floorMap.wrapS = RepeatWrapping
  floorMap.wrapT = RepeatWrapping

  const floorBump = new CanvasTexture(floorBumpCanvas)
  floorBump.wrapS = RepeatWrapping
  floorBump.wrapT = RepeatWrapping

  const wallMap = new CanvasTexture(wallColorCanvas)
  wallMap.colorSpace = SRGBColorSpace
  wallMap.wrapS = RepeatWrapping
  wallMap.wrapT = RepeatWrapping

  const wallBump = new CanvasTexture(wallBumpCanvas)
  wallBump.wrapS = RepeatWrapping
  wallBump.wrapT = RepeatWrapping

  return { floorMap, floorBump, wallMap, wallBump }
}

export interface ArmorMetalTextureSet {
  metalBump: CanvasTexture
}

let cachedArmorTex: ArmorMetalTextureSet | null | undefined

/**
 * Generates a fine hammered-steel & etched-rune bump map for hero & boss plate armor.
 */
export function getArmorMetalTextures(): ArmorMetalTextureSet | null {
  if (cachedArmorTex !== undefined) return cachedArmorTex
  const size = 128
  const canvas = createCanvas(size)
  if (!canvas) {
    cachedArmorTex = null
    return null
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    cachedArmorTex = null
    return null
  }

  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, size, size)

  // Hammered dimples & brushed metallic grain
  for (let i = 0; i < 650; i += 1) {
    const x = hash2d(i, 1, 91) * size
    const y = hash2d(i, 2, 97) * size
    const r = 1.5 + hash2d(i, 3, 101) * 4.5
    const bright = hash2d(i, 4, 103) > 0.48
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // Horizontal gothic filigree engraving lines
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 1.5
  for (let y = 16; y < size; y += 32) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(size, y)
    ctx.stroke()
  }

  const metalBump = new CanvasTexture(canvas)
  metalBump.wrapS = RepeatWrapping
  metalBump.wrapT = RepeatWrapping
  cachedArmorTex = { metalBump }
  return cachedArmorTex
}
