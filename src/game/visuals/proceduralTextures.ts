import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

export interface GothicStoneTextureSet {
  floorMap: CanvasTexture
  floorBump: CanvasTexture
  floorNormal: CanvasTexture
  floorRoughness: CanvasTexture
  wallMap: CanvasTexture
  wallBump: CanvasTexture
  wallNormal: CanvasTexture
  runnerMap: CanvasTexture
  runnerBump: CanvasTexture
  runnerNormal: CanvasTexture
  mistMap: CanvasTexture
  barrierMap: CanvasTexture
  roseWindowMap: CanvasTexture
}

function heightCanvasToNormalCanvas(source: HTMLCanvasElement, strength = 2.6): HTMLCanvasElement {
  const w = source.width
  const h = source.height
  const srcCtx = source.getContext('2d')!
  const out = createCanvas(w, h)!
  const outCtx = out.getContext('2d')!
  const src = srcCtx.getImageData(0, 0, w, h).data
  const dst = outCtx.createImageData(w, h)
  const at = (x: number, y: number): number => src[4 * (((y + h) % h) * w + ((x + w) % w))] / 255
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      // 3x3 Sobel filter for smooth, crisp Unity-grade tangent-space normals
      const tl = at(x - 1, y - 1), tc = at(x, y - 1), tr = at(x + 1, y - 1)
      const ml = at(x - 1, y), mr = at(x + 1, y)
      const bl = at(x - 1, y + 1), bc = at(x, y + 1), br = at(x + 1, y + 1)
      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength
      const inv = 1 / Math.hypot(dx, dy, 1)
      const idx = 4 * (y * w + x)
      dst.data[idx] = Math.round(((-dx * inv) * 0.5 + 0.5) * 255)
      dst.data[idx + 1] = Math.round(((dy * inv) * 0.5 + 0.5) * 255)
      dst.data[idx + 2] = Math.round(((inv) * 0.5 + 0.5) * 255)
      dst.data[idx + 3] = 255
    }
  }
  outCtx.putImageData(dst, 0, 0)
  return out
}

function createRoseWindowCanvas(): HTMLCanvasElement | null {
  const size = 256
  const canvas = createCanvas(size, size)
  if (!canvas) return null
  const ctx = canvas.getContext('2d')!
  const cx = size / 2
  const cy = size / 2
  ctx.clearRect(0, 0, size, size)

  // Deep obsidian lead circular frame
  const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 122)
  bg.addColorStop(0, '#ffe49e')
  bg.addColorStop(0.22, '#e87838')
  bg.addColorStop(0.5, '#6c2a8a')
  bg.addColorStop(0.78, '#1e428c')
  bg.addColorStop(0.95, '#0e182e')
  bg.addColorStop(1, 'rgba(10,12,18,0)')
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.arc(cx, cy, 120, 0, Math.PI * 2)
  ctx.fill()

  // 12 stained-glass gothic petals in alternating ruby, sapphire, amber & amethyst
  const petalColors = ['#d94a38', '#3c8ce8', '#f0b84a', '#8e44d9']
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(a)
    ctx.fillStyle = petalColors[i % petalColors.length]
    ctx.globalAlpha = 0.72
    ctx.beginPath()
    ctx.moveTo(24, 0)
    ctx.quadraticCurveTo(64, -22, 108, 0)
    ctx.quadraticCurveTo(64, 22, 24, 0)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#12151e'
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.restore()
  }

  // Concentric iron mullions + central Eclipse solar medallion
  ctx.strokeStyle = '#12151e'
  for (const [r, lw] of [[116, 10], [82, 5], [46, 5], [22, 4]] as const) {
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  // Golden Eclipse center halo
  ctx.fillStyle = '#0c0d14'
  ctx.beginPath()
  ctx.arc(cx, cy, 16, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#ffd978'
  ctx.lineWidth = 3.5
  ctx.stroke()
  return canvas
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
  // 1. MOONLIT MONUMENTAL COURTYARD FLAGSTONES (512x512 Running-Bond Albedo + Bump + Roughness)
  // Inspired by Gate of Mists' high-contrast chiseled stone relief under low-angle moonlight.
  // ==========================================================================
  const fCtx = floorColorCanvas.getContext('2d')!
  const fbCtx = floorBumpCanvas.getContext('2d')!
  const frCtx = floorRoughCanvas.getContext('2d')!

  // Deep obsidian recessed mortar bed for authentic Diablo Immortal gothic stonework
  fCtx.fillStyle = '#0b0c10'
  fCtx.fillRect(0, 0, size, size)
  fbCtx.fillStyle = '#0c0c0c'
  fbCtx.fillRect(0, 0, size, size)
  frCtx.fillStyle = '#f2f2f2' // rough matte mortar seams
  frCtx.fillRect(0, 0, size, size)

  const stoneRows = 4
  const stoneCols = 3
  const rowHeight = size / stoneRows
  const colWidth = size / stoneCols
  const mortar = 5

  for (let row = 0; row < stoneRows; row += 1) {
    const stagger = (row % 2) * (colWidth * 0.5)
    for (let col = -1; col <= stoneCols; col += 1) {
      const ox = col * colWidth + stagger
      const oy = row * rowHeight
      const seed = row * 17 + col * 31
      const wJitter = (hash2d(col + 4, row, 2) - 0.5) * 6
      const bx = ox + mortar
      const by = oy + mortar
      const bw = colWidth - mortar * 2 + wJitter
      const bh = rowHeight - mortar * 2

      // Authentic Diablo Immortal weathered dark charcoal-obsidian & soot-stone flagstone palette
      const baseLum = 56 + Math.floor(hash2d(col + 8, row, 1) * 26)
      const coolBias = 3 + Math.floor(hash2d(col + 3, row, 5) * 7)
      const warmDust = Math.floor(hash2d(col + 7, row, 9) * 9)

      const grad = fCtx.createLinearGradient(bx, by, bx + bw, by + bh)
      grad.addColorStop(0, `rgb(${baseLum + 18 + warmDust}, ${baseLum + 16 + Math.floor(warmDust * 0.7)}, ${baseLum + 20 + coolBias})`)
      grad.addColorStop(0.5, `rgb(${baseLum + 2}, ${baseLum + 2}, ${baseLum + 7 + coolBias})`)
      grad.addColorStop(1, `rgb(${baseLum - 14}, ${baseLum - 13}, ${baseLum - 8 + Math.floor(coolBias * 0.5)})`)
      fCtx.fillStyle = grad
      fCtx.fillRect(bx, by, bw, bh)

      // Glossy damp stone variation on roughness map (darker = glossier torchlight sheen!)
      const rShade = 84 + Math.floor(hash2d(col + 5, row, 11) * 58)
      frCtx.fillStyle = `rgb(${rShade}, ${rShade}, ${rShade})`
      frCtx.fillRect(bx, by, bw, bh)

      // Strong raised chiseled relief on bump map
      const bShade = 200 + Math.floor(hash2d(col + 2, row, 15) * 36)
      fbCtx.fillStyle = `rgb(${bShade}, ${bShade}, ${bShade})`
      fbCtx.fillRect(bx + 2, by + 2, bw - 4, bh - 4)

      // Subtle weathered warm-stone top-left bevel catch + deep undercut shadow
      fCtx.fillStyle = 'rgba(186, 176, 160, 0.20)'
      fCtx.fillRect(bx, by, bw, 3)
      fCtx.fillRect(bx, by, 3, bh)
      fCtx.fillStyle = 'rgba(6, 7, 10, 0.62)'
      fCtx.fillRect(bx, by + bh - 3, bw, 3)
      fCtx.fillRect(bx + bw - 3, by, 3, bh)

      // Subtle weathered frost/ash accumulation in corner crevices (Gate of Mists touch)
      if (hash2d(col + 11, row, 21) > 0.52) {
        const cornerX = bx + (seed % 2 === 0 ? 4 : bw - 18)
        const cornerY = by + 4
        const frostGrad = fCtx.createRadialGradient(cornerX, cornerY, 1, cornerX, cornerY, 22)
        frostGrad.addColorStop(0, 'rgba(220, 236, 255, 0.32)')
        frostGrad.addColorStop(1, 'rgba(220, 236, 255, 0)')
        fCtx.fillStyle = frostGrad
        fCtx.fillRect(bx, by, bw, bh)
      }

      // Chiseled inner recess frame on select monumental slabs
      if ((row + col) % 3 === 0) {
        fCtx.strokeStyle = 'rgba(18, 24, 34, 0.45)'
        fCtx.lineWidth = 2
        fCtx.strokeRect(bx + 10, by + 10, bw - 20, bh - 20)
        fCtx.strokeStyle = 'rgba(218, 192, 138, 0.2)'
        fCtx.lineWidth = 1
        fCtx.strokeRect(bx + 13, by + 13, bw - 26, bh - 26)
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

  const floorNormalCanvas = heightCanvasToNormalCanvas(floorBumpCanvas, 2.8)
  const wallNormalCanvas = heightCanvasToNormalCanvas(wallBumpCanvas, 2.6)
  const runnerNormalCanvas = heightCanvasToNormalCanvas(runnerBumpCanvas, 1.8)
  const roseWindowCanvas = createRoseWindowCanvas()!

  cachedStone = {
    floorMap: wrapTex(floorColorCanvas, true),
    floorBump: wrapTex(floorBumpCanvas, false),
    floorNormal: wrapTex(floorNormalCanvas, false),
    floorRoughness: wrapTex(floorRoughCanvas, false),
    wallMap: wrapTex(wallColorCanvas, true),
    wallBump: wrapTex(wallBumpCanvas, false),
    wallNormal: wrapTex(wallNormalCanvas, false),
    runnerMap: wrapTex(runnerColorCanvas, true),
    runnerBump: wrapTex(runnerBumpCanvas, false),
    runnerNormal: wrapTex(runnerNormalCanvas, false),
    mistMap: wrapTex(mistCanvas, true),
    barrierMap: wrapTex(barrierCanvas, true),
    roseWindowMap: wrapTex(roseWindowCanvas, true),
  }
  for (const map of [cachedStone.floorMap, cachedStone.floorBump, cachedStone.floorNormal, cachedStone.floorRoughness]) {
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
