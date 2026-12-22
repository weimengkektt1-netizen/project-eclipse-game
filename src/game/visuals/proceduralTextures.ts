import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

export interface GothicStoneTextureSet {
  floorMap: CanvasTexture
  floorBump: CanvasTexture
  floorRoughness: CanvasTexture
  wallMap: CanvasTexture
  wallBump: CanvasTexture
  runnerMap: CanvasTexture
  runnerBump: CanvasTexture
  mistMap: CanvasTexture
  barrierMap: CanvasTexture
}

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123
  return n - Math.floor(n)
}

function createCanvas(width: number, height = width): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

/**
 * Synthesizes high-resolution dark-fantasy cathedral PBR textures (albedo, bump,
 * roughness, royal gilded runner carpet, drifting volumetric mist, and runic barrier)
 * with zero external dependencies. Returns null in headless Node tests.
 */
let cachedStone: GothicStoneTextureSet | null = null
export function createGothicStoneTextures(): GothicStoneTextureSet | null {
  if (cachedStone) return cachedStone
  const size = 512
  const floorColorCanvas = createCanvas(size)
  const floorBumpCanvas = createCanvas(size)
  const floorRoughCanvas = createCanvas(size)
  const wallColorCanvas = createCanvas(size)
  const wallBumpCanvas = createCanvas(size)
  const runnerColorCanvas = createCanvas(256, 512)
  const runnerBumpCanvas = createCanvas(256, 512)
  const mistCanvas = createCanvas(256)
  const barrierCanvas = createCanvas(256, 256)
  if (
    !floorColorCanvas
    || !floorBumpCanvas
    || !floorRoughCanvas
    || !wallColorCanvas
    || !wallBumpCanvas
    || !runnerColorCanvas
    || !runnerBumpCanvas
    || !mistCanvas
    || !barrierCanvas
  ) {
    return null
  }

  // ==========================================================================
  // 1. MOONLIT GOTHIC CATHEDRAL FLAGSTONES (512x512 Albedo + Bump + Roughness)
  // ==========================================================================
  const fCtx = floorColorCanvas.getContext('2d')!
  const fbCtx = floorBumpCanvas.getContext('2d')!
  const frCtx = floorRoughCanvas.getContext('2d')!

  // Deep recessed mortar bed with subtle damp mineral sheen
  fCtx.fillStyle = '#232833'
  fCtx.fillRect(0, 0, size, size)
  fbCtx.fillStyle = '#181818'
  fbCtx.fillRect(0, 0, size, size)
  frCtx.fillStyle = '#e8e8e8' // rough mortar seams
  frCtx.fillRect(0, 0, size, size)

  const grid = 2
  const cell = size / grid
  const pad = 10
  for (let gy = 0; gy < grid; gy += 1) {
    for (let gx = 0; gx < grid; gx += 1) {
      const ox = gx * cell
      const oy = gy * cell
      const v = 78 + Math.floor(hash2d(gx, gy, 1) * 22)
      const warmTint = Math.floor(hash2d(gx, gy, 3) * 10)

      // Rich slate-blue marble flagstone gradient (readable under moonlight & warm fire)
      const grad = fCtx.createLinearGradient(ox, oy, ox + cell, oy + cell)
      grad.addColorStop(0, `rgb(${v + 18 + warmTint}, ${v + 21 + Math.floor(warmTint * 0.6)}, ${v + 30})`)
      grad.addColorStop(0.55, `rgb(${v + 4}, ${v + 8}, ${v + 16})`)
      grad.addColorStop(1, `rgb(${v - 10}, ${v - 6}, ${v + 4})`)
      fCtx.fillStyle = grad
      fCtx.fillRect(ox + pad, oy + pad, cell - pad * 2, cell - pad * 2)

      // Smooth reflective stone surface on roughness map (darker = glossier wet stone!)
      const rShade = 120 + Math.floor(hash2d(gx, gy, 11) * 45)
      frCtx.fillStyle = `rgb(${rShade}, ${rShade}, ${rShade})`
      frCtx.fillRect(ox + pad, oy + pad, cell - pad * 2, cell - pad * 2)

      // Raised chiseled bevel on bump map
      fbCtx.fillStyle = '#d8d8d8'
      fbCtx.fillRect(ox + pad, oy + pad, cell - pad * 2, cell - pad * 2)

      // Crisp moonlight chamfer top-left + shadow bottom-right
      fCtx.strokeStyle = 'rgba(218, 212, 198, 0.28)'
      fCtx.lineWidth = 3
      fCtx.strokeRect(ox + pad + 2, oy + pad + 2, cell - pad * 2 - 4, cell - pad * 2 - 4)

      // Carved inner cathedral filigree border with weathered gold dust
      const inset = 22
      fCtx.strokeStyle = 'rgba(26, 30, 38, 0.68)'
      fCtx.lineWidth = 3
      fCtx.strokeRect(ox + pad + inset, oy + pad + inset, cell - (pad + inset) * 2, cell - (pad + inset) * 2)
      fCtx.strokeStyle = 'rgba(214, 178, 118, 0.22)'
      fCtx.lineWidth = 1.5
      fCtx.strokeRect(ox + pad + inset + 4, oy + pad + inset + 4, cell - (pad + inset + 4) * 2, cell - (pad + inset + 4) * 2)

      fbCtx.strokeStyle = '#484848'
      fbCtx.lineWidth = 4
      fbCtx.strokeRect(ox + pad + inset, oy + pad + inset, cell - (pad + inset) * 2, cell - (pad + inset) * 2)

      // Corner diamond rivets on every slab
      const corners = [
        [ox + pad + inset, oy + pad + inset],
        [ox + cell - pad - inset, oy + pad + inset],
        [ox + pad + inset, oy + cell - pad - inset],
        [ox + cell - pad - inset, oy + cell - pad - inset],
      ]
      fCtx.fillStyle = 'rgba(214, 178, 118, 0.26)'
      for (const [cx, cy] of corners) {
        fCtx.beginPath()
        fCtx.moveTo(cx, cy - 6)
        fCtx.lineTo(cx + 6, cy)
        fCtx.lineTo(cx, cy + 6)
        fCtx.lineTo(cx - 6, cy)
        fCtx.closePath()
        fCtx.fill()
      }
    }
  }

  // Organic stone veins, specular wet puddles, and mineral grain
  for (let i = 0; i < 6500; i += 1) {
    const px = Math.floor(hash2d(i, 1, 7) * size)
    const py = Math.floor(hash2d(i, 2, 13) * size)
    const bright = hash2d(i, 3, 19) > 0.48
    const alpha = 0.035 + hash2d(i, 4, 23) * 0.075
    fCtx.fillStyle = bright ? `rgba(225, 222, 214, ${alpha})` : `rgba(12, 15, 22, ${alpha * 1.25})`
    fCtx.fillRect(px, py, 2, 2)
    fbCtx.fillStyle = bright ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)'
    fbCtx.fillRect(px, py, 2, 2)
  }

  // Damp glossy patches on roughness map so torchlight glints subtly across the flagstones
  for (let p = 0; p < 12; p += 1) {
    const cx = hash2d(p, 2, 71) * size
    const cy = hash2d(p, 5, 73) * size
    const rad = 28 + hash2d(p, 8, 79) * 58
    const pGrad = frCtx.createRadialGradient(cx, cy, 4, cx, cy, rad)
    pGrad.addColorStop(0, 'rgba(35, 35, 35, 0.65)')
    pGrad.addColorStop(1, 'rgba(35, 35, 35, 0)')
    frCtx.fillStyle = pGrad
    frCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2)
  }

  // Hairline stone fissures
  fCtx.strokeStyle = 'rgba(14, 16, 22, 0.62)'
  fbCtx.strokeStyle = 'rgba(15, 15, 15, 0.9)'
  for (let c = 0; c < 10; c += 1) {
    let cx = hash2d(c, 5, 31) * size
    let cy = hash2d(c, 6, 37) * size
    fCtx.beginPath()
    fbCtx.beginPath()
    fCtx.moveTo(cx, cy)
    fbCtx.moveTo(cx, cy)
    for (let s = 0; s < 6; s += 1) {
      cx += (hash2d(c, s, 41) - 0.5) * 46
      cy += (hash2d(c, s, 43) - 0.5) * 46
      fCtx.lineTo(cx, cy)
      fbCtx.lineTo(cx, cy)
    }
    fCtx.lineWidth = 1.6
    fbCtx.lineWidth = 2.4
    fCtx.stroke()
    fbCtx.stroke()
  }

  // ==========================================================================
  // 2. CHISELED CATHEDRAL MASONRY WALLS (512x512 Albedo + Bump)
  // ==========================================================================
  const wCtx = wallColorCanvas.getContext('2d')!
  const wbCtx = wallBumpCanvas.getContext('2d')!
  wCtx.fillStyle = '#242934'
  wCtx.fillRect(0, 0, size, size)
  wbCtx.fillStyle = '#181818'
  wbCtx.fillRect(0, 0, size, size)

  const rows = 5
  const rowH = size / rows
  const brickW = size / 2
  for (let r = 0; r < rows; r += 1) {
    const offset = (r % 2) * (brickW / 2)
    for (let b = -1; b <= 2; b += 1) {
      const bx = b * brickW + offset
      const by = r * rowH
      const v = 86 + Math.floor(hash2d(b + 5, r, 53) * 28)
      const bGrad = wCtx.createLinearGradient(bx, by, bx, by + rowH)
      bGrad.addColorStop(0, `rgb(${v + 18}, ${v + 19}, ${v + 24})`)
      bGrad.addColorStop(0.65, `rgb(${v}, ${v + 2}, ${v + 8})`)
      bGrad.addColorStop(1, `rgb(${v - 18}, ${v - 16}, ${v - 10})`)
      wCtx.fillStyle = bGrad
      wCtx.fillRect(bx + 5, by + 5, brickW - 10, rowH - 10)

      // Top moonlit stone lip
      wCtx.fillStyle = 'rgba(228, 220, 206, 0.22)'
      wCtx.fillRect(bx + 5, by + 5, brickW - 10, 4)

      wbCtx.fillStyle = '#dcdcdc'
      wbCtx.fillRect(bx + 5, by + 5, brickW - 10, rowH - 10)
    }
  }
  for (let i = 0; i < 4200; i += 1) {
    const px = Math.floor(hash2d(i, 7, 59) * size)
    const py = Math.floor(hash2d(i, 8, 61) * size)
    const bright = hash2d(i, 9, 67) > 0.5
    wCtx.fillStyle = bright ? 'rgba(235, 224, 206, 0.08)' : 'rgba(8, 10, 16, 0.14)'
    wCtx.fillRect(px, py, 2, 2)
    wbCtx.fillStyle = bright ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.14)'
    wbCtx.fillRect(px, py, 2, 2)
  }

  // ==========================================================================
  // 3. ROYAL CRIMSON & GILDED SANCTUM RUNNER CARPET (256x512)
  // ==========================================================================
  const rCtx = runnerColorCanvas.getContext('2d')!
  const rbCtx = runnerBumpCanvas.getContext('2d')!
  const rw = 256
  const rh = 512

  // Deep royal velvet crimson base
  const rGrad = rCtx.createLinearGradient(0, 0, rw, 0)
  rGrad.addColorStop(0, '#3a1118')
  rGrad.addColorStop(0.16, '#6e1c26')
  rGrad.addColorStop(0.5, '#85222d')
  rGrad.addColorStop(0.84, '#6e1c26')
  rGrad.addColorStop(1, '#3a1118')
  rCtx.fillStyle = rGrad
  rCtx.fillRect(0, 0, rw, rh)
  rbCtx.fillStyle = '#888888'
  rbCtx.fillRect(0, 0, rw, rh)

  // Ornate burnished gold trim bands on both edges
  for (const bx of [12, rw - 24]) {
    rCtx.fillStyle = '#d4a14a'
    rCtx.fillRect(bx, 0, 12, rh)
    rCtx.fillStyle = '#fae09a'
    rCtx.fillRect(bx + 3, 0, 3, rh)
    rbCtx.fillStyle = '#e8e8e8'
    rbCtx.fillRect(bx, 0, 12, rh)
  }
  // Inner secondary gold pinstripe
  rCtx.fillStyle = 'rgba(234, 186, 98, 0.72)'
  rCtx.fillRect(32, 0, 3, rh)
  rCtx.fillRect(rw - 35, 0, 3, rh)

  // Repeating Gothic diamond embroidery down the center
  rCtx.strokeStyle = 'rgba(238, 194, 108, 0.55)'
  rCtx.lineWidth = 3
  rbCtx.strokeStyle = '#ffffff'
  rbCtx.lineWidth = 4
  for (let y = 64; y < rh; y += 128) {
    rCtx.beginPath()
    rCtx.moveTo(rw / 2, y - 44)
    rCtx.lineTo(rw / 2 + 48, y)
    rCtx.lineTo(rw / 2, y + 44)
    rCtx.lineTo(rw / 2 - 48, y)
    rCtx.closePath()
    rCtx.stroke()

    rbCtx.beginPath()
    rbCtx.moveTo(rw / 2, y - 44)
    rbCtx.lineTo(rw / 2 + 48, y)
    rbCtx.lineTo(rw / 2, y + 44)
    rbCtx.lineTo(rw / 2 - 48, y)
    rbCtx.closePath()
    rbCtx.stroke()

    // Inner gold diamond emblem
    rCtx.fillStyle = 'rgba(246, 206, 124, 0.35)'
    rCtx.beginPath()
    rCtx.moveTo(rw / 2, y - 16)
    rCtx.lineTo(rw / 2 + 16, y)
    rCtx.lineTo(rw / 2, y + 16)
    rCtx.lineTo(rw / 2 - 16, y)
    rCtx.closePath()
    rCtx.fill()
  }

  // Woven fabric texture & battle-worn dust scuffs
  for (let i = 0; i < 3200; i += 1) {
    const px = Math.floor(hash2d(i, 3, 127) * rw)
    const py = Math.floor(hash2d(i, 7, 131) * rh)
    const dust = hash2d(i, 11, 137) > 0.7
    rCtx.fillStyle = dust ? 'rgba(42, 34, 30, 0.16)' : 'rgba(255, 224, 180, 0.04)'
    rCtx.fillRect(px, py, 2, 2)
  }

  // ==========================================================================
  // 4. VOLUMETRIC GROUND MIST CLOUD TEXTURE (256x256)
  // ==========================================================================
  const mCtx = mistCanvas.getContext('2d')!
  mCtx.clearRect(0, 0, 256, 256)
  for (let puff = 0; puff < 16; puff += 1) {
    const angle = (puff / 16) * Math.PI * 2 + hash2d(puff, 1, 149)
    const dist = hash2d(puff, 2, 151) * 58
    const px = 128 + Math.cos(angle) * dist
    const py = 128 + Math.sin(angle) * dist
    const rad = 46 + hash2d(puff, 3, 157) * 52
    const g = mCtx.createRadialGradient(px, py, 4, px, py, rad)
    g.addColorStop(0, 'rgba(255, 255, 255, 0.19)')
    g.addColorStop(0.55, 'rgba(230, 240, 255, 0.08)')
    g.addColorStop(1, 'rgba(220, 235, 255, 0)')
    mCtx.fillStyle = g
    mCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2)
  }

  // ==========================================================================
  // 5. SHIMMERING RUNE SEAL BARRIER CURTAIN TEXTURE (256x256)
  // ==========================================================================
  const bCtx = barrierCanvas.getContext('2d')!
  bCtx.clearRect(0, 0, 256, 256)
  const bBg = bCtx.createLinearGradient(0, 0, 0, 256)
  bBg.addColorStop(0, 'rgba(255, 220, 170, 0.08)')
  bBg.addColorStop(0.35, 'rgba(255, 190, 120, 0.24)')
  bBg.addColorStop(0.75, 'rgba(255, 210, 150, 0.34)')
  bBg.addColorStop(1, 'rgba(255, 240, 200, 0.55)')
  bCtx.fillStyle = bBg
  bCtx.fillRect(0, 0, 256, 256)

  // Glowing vertical energy threads & geometric seal chevrons
  bCtx.strokeStyle = 'rgba(255, 245, 220, 0.72)'
  bCtx.lineWidth = 2
  for (let x = 16; x < 256; x += 32) {
    bCtx.beginPath()
    bCtx.moveTo(x, 0)
    bCtx.lineTo(x, 256)
    bCtx.stroke()
  }
  bCtx.strokeStyle = 'rgba(255, 232, 185, 0.85)'
  bCtx.lineWidth = 2.5
  for (let y = 32; y < 256; y += 64) {
    bCtx.beginPath()
    for (let x = 0; x <= 256; x += 32) {
      const yy = y + (x % 64 === 0 ? -12 : 12)
      if (x === 0) bCtx.moveTo(x, yy)
      else bCtx.lineTo(x, yy)
    }
    bCtx.stroke()
  }

  const wrapTex = (canvas: HTMLCanvasElement, isColor: boolean): CanvasTexture => {
    const tex = new CanvasTexture(canvas)
    if (isColor) tex.colorSpace = SRGBColorSpace
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
    return tex
  }

  cachedStone = {
    floorMap: wrapTex(floorColorCanvas, true),
    floorBump: wrapTex(floorBumpCanvas, false),
    floorRoughness: wrapTex(floorRoughCanvas, false),
    wallMap: wrapTex(wallColorCanvas, true),
    wallBump: wrapTex(wallBumpCanvas, false),
    runnerMap: wrapTex(runnerColorCanvas, true),
    runnerBump: wrapTex(runnerBumpCanvas, false),
    mistMap: wrapTex(mistCanvas, true),
    barrierMap: wrapTex(barrierCanvas, true),
  }
  for (const map of [cachedStone.floorMap, cachedStone.floorBump, cachedStone.floorRoughness]) {
    map.repeat.set(9, 9)
  }
  return cachedStone
}

export interface ArmorMetalTextureSet {
  metalBump: CanvasTexture
  metalNormal: CanvasTexture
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
  // Central differences in tangent space, with wrapped sampling across the UV seam.
  const normalCanvas = createCanvas(size)!
  const normalContext = normalCanvas.getContext('2d')!
  const surface = ctx.getImageData(0, 0, size, size).data
  const normals = normalContext.createImageData(size, size)
  const sample = (x: number, y: number): number =>
    surface[4 * (((y + size) % size) * size + (x + size) % size)]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sample(x - 1, y) - sample(x + 1, y)) / 85
      const dy = (sample(x, y + 1) - sample(x, y - 1)) / 85
      const inv = 127 / Math.hypot(dx, dy, 1)
      const i = 4 * (y * size + x)
      normals.data[i] = 128 + dx * inv
      normals.data[i + 1] = 128 + dy * inv
      normals.data[i + 2] = 128 + inv
      normals.data[i + 3] = 255
    }
  }
  normalContext.putImageData(normals, 0, 0)
  const metalNormal = new CanvasTexture(normalCanvas)
  metalNormal.wrapS = metalNormal.wrapT = RepeatWrapping
  cachedArmorTex = { metalBump, metalNormal }
  return cachedArmorTex
}
