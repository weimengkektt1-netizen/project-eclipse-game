import {
  AdditiveBlending,
  Bone,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Uint16BufferAttribute,
  Vector3,
} from 'three'
import { plate } from './armor'
import type { PlayerClassId } from '../simulation/types'

export interface XianxiaPalette {
  skin: number
  hairBase: number
  hairTip: number
  robePrimary: number
  robeSecondary: number
  innerRobe: number
  trimPrimary: number
  trimAccent: number
  sash: number
  boot: number
  eyeHex: string
  browHex: string
  foreheadMarkHex: string | null
  crownMetal: number
  crownGem: number
  energyCore: number
  energyEmissive: number
}

export const WANG_LIN_PALETTES: Record<PlayerClassId, XianxiaPalette> = {
  // Iconic White-Haired Black-Robe Wang Lin (《仙逆》古神剑尊形态)
  barbarian: {
    skin: 0xebd1c0,
    hairBase: 0xd4ddf0,
    hairTip: 0x9aa8c4,
    robePrimary: 0x151822,
    robeSecondary: 0x232838,
    innerRobe: 0x262c3d,
    trimPrimary: 0xa6b4cc,
    trimAccent: 0xc2ccd8,
    sash: 0x10131c,
    boot: 0x12151e,
    eyeHex: '#8ab8f0',
    browHex: '#1b1f2c',
    foreheadMarkHex: '#ffd872',
    crownMetal: 0x9aa8be,
    crownGem: 0xffcf6e,
    energyCore: 0xb4dcff,
    energyEmissive: 0x4592f5,
  },
  // White-Robed Nascent-Soul / Deity-Transformation Wang Lin (《仙逆》化神白衣仙尊·禁幡)
  wizard: {
    skin: 0xf0d9c8,
    hairBase: 0xdce4f4,
    hairTip: 0xa8b8d6,
    robePrimary: 0xd0dced,
    robeSecondary: 0x2c3b62,
    innerRobe: 0x202c4d,
    trimPrimary: 0x7cb4f4,
    trimAccent: 0xd8b86a,
    sash: 0x223052,
    boot: 0x1b2234,
    eyeHex: '#5ec8ff',
    browHex: '#252f48',
    foreheadMarkHex: '#7ee6ff',
    crownMetal: 0xd8e4f5,
    crownGem: 0x5cc4ff,
    energyCore: 0x9ce2ff,
    energyEmissive: 0x3b8eff,
  },
  // Shadow-Slayer / Blood-Avatar Wang Lin (《仙逆》杀戮本尊·玄墨赤纹)
  demonHunter: {
    skin: 0xe6c8b6,
    hairBase: 0xc4ccdc,
    hairTip: 0x7a859e,
    robePrimary: 0x141219,
    robeSecondary: 0x581826,
    innerRobe: 0x7c1d2f,
    trimPrimary: 0x9fa9bc,
    trimAccent: 0xd8384c,
    sash: 0x5c1524,
    boot: 0x100e16,
    eyeHex: '#ff4f5e',
    browHex: '#191620',
    foreheadMarkHex: '#ff5268',
    crownMetal: 0x7f8aa0,
    crownGem: 0xff4658,
    energyCore: 0xff845c,
    energyEmissive: 0xd62e38,
  },
}

const faceTextureCache = new Map<PlayerClassId, CanvasTexture>()
const brocadeCache = new Map<PlayerClassId, CanvasTexture>()
let hairTextureCache: CanvasTexture | null = null

/**
 * Crisp high-contrast Chinese Donghua anime face texture calibrated for front spherical projection:
 * bold sword-brows (剑眉), sharp cold irises, nose bridge contour, stoic lips,
 * and Wang Lin's Ancient God Golden Three-Star Seal (古神三星印记).
 */
function getDonghuaFaceTexture(classId: PlayerClassId): CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const existing = faceTextureCache.get(classId)
  if (existing) return existing

  const p = WANG_LIN_PALETTES[classId]
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Porcelain-jade anime skin with contoured jaw shading (no overbright white wash!)
  const baseGrad = ctx.createRadialGradient(128, 126, 20, 128, 134, 152)
  baseGrad.addColorStop(0, '#f0d5c4')
  baseGrad.addColorStop(0.65, '#e2bfa9')
  baseGrad.addColorStop(1, '#bd947e')
  ctx.fillStyle = baseGrad
  ctx.fillRect(0, 0, 256, 256)

  // Sculpted cheek & jaw contour shadows
  ctx.fillStyle = 'rgba(130, 86, 68, 0.22)'
  ctx.beginPath()
  ctx.ellipse(38, 160, 34, 56, 0.24, 0, Math.PI * 2)
  ctx.ellipse(218, 160, 34, 56, -0.24, 0, Math.PI * 2)
  ctx.fill()

  // Ancient God Three-Star Forehead Seal (古神三星印记) — bold & luminous
  if (p.foreheadMarkHex) {
    ctx.save()
    ctx.shadowColor = p.foreheadMarkHex
    ctx.shadowBlur = 12
    ctx.fillStyle = p.foreheadMarkHex
    const drawStar = (cx: number, cy: number, rOuter: number, rInner: number) => {
      ctx.beginPath()
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4
        const r = i % 2 === 0 ? rOuter : rInner
        const x = cx + Math.cos(a) * r
        const y = cy + Math.sin(a) * r
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
    }
    drawStar(128, 72, 16, 4.4)
    drawStar(102, 72, 8.5, 2.5)
    drawStar(154, 72, 8.5, 2.5)
    ctx.restore()
  }

  // Bold Sharp Donghua Sword-Brows (剑眉)
  ctx.strokeStyle = p.browHex
  ctx.lineCap = 'round'
  for (const side of [-1, 1]) {
    ctx.lineWidth = 7.2
    ctx.beginPath()
    ctx.moveTo(128 + side * 14, 114)
    ctx.quadraticCurveTo(128 + side * 42, 100, 128 + side * 74, 105)
    ctx.stroke()
  }

  // Piercing Cold Donghua Eyes (scaled boldly so clearly readable on turntable & close-ups!)
  for (const side of [-1, 1]) {
    const ex = 128 + side * 44
    const ey = 136
    // Eye socket subtle depth shadow
    ctx.fillStyle = 'rgba(72, 50, 48, 0.25)'
    ctx.beginPath()
    ctx.ellipse(ex, ey - 2, 27, 15, 0, 0, Math.PI * 2)
    ctx.fill()

    // Sclera
    ctx.fillStyle = '#f2f6fb'
    ctx.beginPath()
    ctx.moveTo(ex - side * 24, ey + 3)
    ctx.quadraticCurveTo(ex, ey - 14, ex + side * 25, ey - 4)
    ctx.quadraticCurveTo(ex, ey + 11, ex - side * 24, ey + 3)
    ctx.closePath()
    ctx.fill()

    // Luminous Iris
    const irisGrad = ctx.createRadialGradient(ex, ey, 2, ex, ey, 11.5)
    irisGrad.addColorStop(0, '#070a12')
    irisGrad.addColorStop(0.42, p.eyeHex)
    irisGrad.addColorStop(1, '#121a2c')
    ctx.fillStyle = irisGrad
    ctx.beginPath()
    ctx.arc(ex, ey - 0.5, 11, 0, Math.PI * 2)
    ctx.fill()

    // Pupil + Starlight Catchlight
    ctx.fillStyle = '#05070c'
    ctx.beginPath()
    ctx.arc(ex, ey - 0.5, 4.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(ex - 3.4, ey - 3.8, 2.8, 0, Math.PI * 2)
    ctx.fill()

    // Crisp Ink-Black Upper Lash Line
    ctx.strokeStyle = '#0d1018'
    ctx.lineWidth = 6.2
    ctx.beginPath()
    ctx.moveTo(ex - side * 25, ey + 3)
    ctx.quadraticCurveTo(ex, ey - 16, ex + side * 28, ey - 5)
    ctx.stroke()

    // Lower lid definition
    ctx.strokeStyle = 'rgba(30, 22, 28, 0.6)'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(ex - side * 16, ey + 8)
    ctx.quadraticCurveTo(ex, ey + 12, ex + side * 20, ey + 4)
    ctx.stroke()
  }

  // Sculpted Anime Nose Bridge Shadow
  ctx.strokeStyle = 'rgba(116, 78, 64, 0.65)'
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.moveTo(124, 142)
  ctx.lineTo(122, 174)
  ctx.lineTo(132, 178)
  ctx.stroke()

  // Cold Stoic Thin Lips
  ctx.strokeStyle = '#995750'
  ctx.lineWidth = 4.2
  ctx.beginPath()
  ctx.moveTo(106, 204)
  ctx.quadraticCurveTo(128, 199, 150, 204)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(110, 62, 56, 0.45)'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(116, 212)
  ctx.quadraticCurveTo(128, 215, 140, 212)
  ctx.stroke()

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  faceTextureCache.set(classId, tex)
  return tex
}

/**
 * Silky moonlit silver-white hair strand texture with dark slate depth grooves
 * (zero overbright white bloom blowout!).
 */
function getSilkHairTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null
  if (hairTextureCache) return hairTextureCache

  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const grad = ctx.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0, '#dde4f2')
  grad.addColorStop(0.45, '#c7d2e6')
  grad.addColorStop(0.85, '#9eaec9')
  grad.addColorStop(1, '#7f91b0')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 256)

  for (let i = 0; i < 72; i += 1) {
    const x = (i / 72) * 128
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(240,246,255,0.48)' : 'rgba(62,76,104,0.42)'
    ctx.lineWidth = i % 4 === 0 ? 2.4 : 1.3
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.bezierCurveTo(x + Math.sin(i * 0.7) * 5, 85, x - Math.cos(i * 0.6) * 5, 175, x, 256)
    ctx.stroke()
  }

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  hairTextureCache = tex
  return tex
}

/**
 * Procedural Chinese Xianxia Cloud-Scroll Silk Brocade Texture (玄黑银云纹 / 白衣金云纹 / 暗红血纹)
 * so Wang Lin's robes show rich embroidered donghua detail instead of flat solid color!
 */
function getXianxiaBrocadeTexture(classId: PlayerClassId): CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const existing = brocadeCache.get(classId)
  if (existing) return existing

  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const bgHex = classId === 'wizard' ? '#d4e0ef' : classId === 'demonHunter' ? '#17121c' : '#161a24'
  const patternHex = classId === 'wizard'
    ? 'rgba(182, 148, 76, 0.34)'
    : classId === 'demonHunter'
      ? 'rgba(208, 56, 74, 0.32)'
      : 'rgba(154, 172, 206, 0.24)'
  const threadHex = classId === 'wizard' ? 'rgba(72, 92, 142, 0.14)' : 'rgba(255, 255, 255, 0.05)'

  ctx.fillStyle = bgHex
  ctx.fillRect(0, 0, 256, 256)

  // Fine diagonal silk weave
  ctx.strokeStyle = threadHex
  ctx.lineWidth = 1
  for (let i = -256; i < 512; i += 8) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i + 256, 256)
    ctx.stroke()
  }

  // Embroidered traditional Xianxia cloud scrolls (祥云纹)
  ctx.strokeStyle = patternHex
  ctx.lineWidth = 2.6
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const cx = col * 64 + (row % 2 === 0 ? 16 : 48)
      const cy = row * 64 + 32
      ctx.beginPath()
      ctx.arc(cx - 10, cy, 10, Math.PI * 0.4, Math.PI * 1.9)
      ctx.arc(cx + 8, cy - 3, 12, Math.PI * 1.1, Math.PI * 2.5)
      ctx.stroke()
    }
  }

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(2, 2)
  brocadeCache.set(classId, tex)
  return tex
}

/**
 * 5-Bone Skinned Flowing Silver-White Long Hair Cascade (Wang Lin's signature windswept white hair).
 */
export class FlowingHair extends Group {
  readonly mesh: SkinnedMesh<BufferGeometry, MeshStandardMaterial>
  private readonly joints: Bone[] = []

  constructor(baseColor: number, tipColor: number, length = 1.12, width = 0.27) {
    super()
    this.name = 'wanglin-flowing-hair'
    const jointCount = 5
    const cols = 18
    const rows = 20
    const positions: number[] = []
    const uv: number[] = []
    const colors: number[] = []
    const indices: number[] = []
    const skin: number[] = []
    const weights: number[] = []
    const cTop = new Color(baseColor)
    const cBot = new Color(tipColor)
    const tmp = new Color()

    for (let j = 0; j <= rows; j += 1) {
      const t = j / rows
      const joint = Math.min(Math.floor(t * (jointCount - 1)), jointCount - 2)
      const mix = t * (jointCount - 1) - joint
      tmp.copy(cTop).lerp(cBot, t)

      const widthEnvelope = t < 0.26
        ? 0.56 + (t / 0.26) * 0.56
        : Math.max(0.2, 1.12 - ((t - 0.26) / 0.74) * 0.84)

      for (let i = 0; i <= cols; i += 1) {
        const s = (2 * i) / cols - 1
        const lockWave = Math.cos(s * Math.PI * 5.0) * 0.048 + Math.cos(s * Math.PI * 3.0) * 0.072
        const tipNotch = t > 0.7 ? (lockWave * ((t - 0.7) / 0.3)) : 0
        const archZ = -0.055 * (1 - s * s) - t * 0.14 + Math.sin(s * Math.PI * 4) * 0.014

        positions.push(
          width * s * widthEnvelope,
          -length * t * (1 - tipNotch * 1.45),
          archZ,
        )
        uv.push(i / cols, 1 - t)
        colors.push(tmp.r, tmp.g, tmp.b)
        skin.push(joint, joint + 1, 0, 0)
        weights.push(1 - mix, mix, 0, 0)

        if (i < cols && j < rows) {
          const a = j * (cols + 1) + i
          const b = a + cols + 1
          indices.push(a, a + 1, b, b, a + 1, b + 1)
        }
      }
    }

    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
    geometry.setAttribute('skinIndex', new Uint16BufferAttribute(skin, 4))
    geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()

    // Zero emissive so HDR bloom never washes out silver hair into a white blob!
    const mat = new MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: getSilkHairTexture(),
      side: DoubleSide,
      roughness: 0.56,
      metalness: 0.08,
    })

    const mesh = new SkinnedMesh(geometry, mat)
    mesh.castShadow = true
    this.mesh = mesh
    this.add(mesh)

    for (let i = 0; i < jointCount; i += 1) {
      const bone = new Bone()
      bone.name = `hair-bone-${i}`
      if (i > 0) bone.position.y = -length / (jointCount - 1)
      ;(this.joints[i - 1] ?? mesh).add(bone)
      this.joints.push(bone)
    }
    mesh.bind(new Skeleton(this.joints))
    geometry.computeBoundingSphere()
    mesh.boundingSphere = geometry.boundingSphere!.clone()
    mesh.boundingSphere.radius += length
    mat.addEventListener('dispose', () => {
      mesh.skeleton.dispose()
    })
  }

  animate(time: number, run: number, dodge = false): void {
    this.rotation.x = 0.14 + run * 0.48 + (dodge ? 0.36 : 0)
    for (let i = 1; i < this.joints.length; i += 1) {
      const phase = time * 3.8 - i * 0.78
      const flutter = Math.sin(phase) * 0.065 + Math.sin(time * 11.2 - i * 0.95) * run * 0.12
      this.joints[i].rotation.set(
        flutter + (dodge ? 0.14 : 0),
        Math.sin(phase * 0.8 + 0.6) * 0.07,
        Math.cos(phase) * (0.04 + run * 0.055),
      )
    }
  }
}

/**
 * Slender, heroic 7.5-head Xianxia Cultivator Legs (hip pivot at y=0.94)
 * with sleek obsidian-silver martial boots (玄黑银边云纹长靴 — zero distracting yellow soles!).
 */
export class XianxiaLeg extends Group {
  readonly knee = new Group()

  constructor(x: number, palette: XianxiaPalette) {
    super()
    this.position.set(x, 0.94, 0)
    const trouser = palette.robePrimary
    const boot = palette.boot
    const trim = palette.trimPrimary

    const thigh = plate([
      [-0.46, 0.064, 0.068, 0.008, 0, trouser],
      [-0.24, 0.082, 0.086, 0.004, 0, trouser],
      [-0.04, 0.094, 0.096, 0, 0, trouser],
      [0.04, 0.088, 0.088, 0, 0, trouser],
    ], 0.02, 16)
    thigh.material.roughness = 0.74
    thigh.material.metalness = 0.12
    this.add(thigh)

    this.knee.position.set(0, -0.46, 0.008)
    this.add(this.knee)
    const calfBoot = plate([
      [-0.48, 0.062, 0.12, 0.04, 0, 0x090b10],
      [-0.44, 0.066, 0.128, 0.046, 0, boot],
      [-0.40, 0.062, 0.112, 0.036, 0, 0x262c3a],
      [-0.35, 0.056, 0.066, 0.004, 0, boot],
      [-0.22, 0.064, 0.072, -0.004, 0, boot],
      [-0.10, 0.074, 0.08, 0, 0.014, boot],
      [-0.07, 0.077, 0.083, 0.006, 0.016, trim],
      [-0.04, 0.075, 0.08, 0.005, 0.012, boot],
      [0.01, 0.072, 0.078, 0.008, 0.01, trouser],
      [0.05, 0.06, 0.065, 0.004, 0, trouser],
    ], 0.03, 16)
    calfBoot.material.roughness = 0.58
    calfBoot.material.metalness = 0.24
    this.knee.add(calfBoot)
  }
}

/**
 * Slender Xianxia Cultivator Sleeve & Hand (fitted silver-trimmed bracer or wide Daoist sleeve).
 */
export function createXianxiaSleeve(palette: XianxiaPalette, wideSleeve: boolean): Group {
  const arm = new Group()
  const cuff = wideSleeve ? 0.132 : 0.056
  const sleeveMesh = plate([
    [-0.44, 0.036, 0.042, 0.068, 0, palette.skin],
    [-0.39, 0.046, 0.05, 0.062, 0, palette.trimAccent],
    [-0.37, cuff, cuff * 0.96, 0.056, 0, palette.trimPrimary],
    [-0.34, cuff * 0.94, cuff * 0.92, 0.052, 0, palette.robePrimary],
    [-0.24, wideSleeve ? 0.112 : 0.062, wideSleeve ? 0.11 : 0.064, 0.022, 0, palette.robeSecondary],
    [-0.18, 0.064, 0.066, 0.012, 0, palette.trimPrimary],
    [-0.16, 0.066, 0.068, 0.01, 0, palette.robePrimary],
    [-0.05, 0.072, 0.072, 0, 0, palette.robePrimary],
    [0.04, 0.058, 0.06, 0, 0, palette.robePrimary],
  ], 0.03, 16)
  sleeveMesh.material.roughness = 0.64
  sleeveMesh.material.metalness = 0.18
  arm.add(sleeveMesh)

  const handMat = new MeshStandardMaterial({ color: palette.skin, roughness: 0.68, metalness: 0.02 })
  const hand = new Mesh(new SphereGeometry(0.042, 10, 8), handMat)
  hand.position.set(0, -0.455, 0.074)
  hand.scale.set(0.86, 1.12, 0.96)
  arm.add(hand)
  return arm
}

function createHairLockGeometry(points: Vector3[], baseRadius: number): BufferGeometry {
  const curve = new CatmullRomCurve3(points)
  const steps = 12
  const radial = 6
  const frames = curve.computeFrenetFrames(steps, false)
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= steps; j += 1) {
    const t = j / steps
    const pt = curve.getPointAt(t)
    const r = baseRadius * (1 - t * 0.9) * (0.72 + Math.sin(t * Math.PI) * 0.45)
    for (let i = 0; i < radial; i += 1) {
      const a = (i / radial) * Math.PI * 2
      const v = pt.clone()
        .addScaledVector(frames.normals[j], r * Math.cos(a) * 1.15)
        .addScaledVector(frames.binormals[j], r * Math.sin(a) * 0.55)
      pos.push(v.x, v.y, v.z)
      uv.push(i / radial, t)
      if (j > 0) {
        const k = j * radial + i
        const next = j * radial + ((i + 1) % radial)
        idx.push(k - radial, next - radial, next, k - radial, next, k)
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/**
 * Wang Lin's Iconic Donghua Head:
 * Matte silver-pearl hair (zero bloom washout), cleanly parted bangs framing his sharp face,
 * crisp front face canvas with sword-brows/eyes, 3D glowing Ancient God forehead star seal,
 * silver/jade topknot hair crown + hairpin, and 5-bone FlowingHair cascade!
 */
export function buildXianxiaHead(
  head: Group,
  classId: PlayerClassId,
  palette: XianxiaPalette,
): { flowingHair: FlowingHair; hairCrown: Group } {
  const skinMat = new MeshStandardMaterial({ color: palette.skin, roughness: 0.72, metalness: 0.02 })
  const hairMat = new MeshStandardMaterial({
    color: palette.hairBase,
    map: getSilkHairTexture(),
    roughness: 0.56,
    metalness: 0.08,
  })
  const crownMat = new MeshStandardMaterial({
    color: palette.crownMetal,
    roughness: 0.28,
    metalness: 0.84,
  })
  const gemMat = new MeshStandardMaterial({
    color: palette.crownGem,
    emissive: palette.crownGem,
    emissiveIntensity: 1.05,
    roughness: 0.2,
    metalness: 0.2,
  })

  // Slender neck
  const neck = new Mesh(new CylinderGeometry(0.05, 0.062, 0.13, 12), skinMat)
  neck.position.set(0, 0.02, -0.005)
  head.add(neck)

  // Sculpted Donghua Jawline & Cranium
  const skull = plate([
    [0.055, 0.036, 0.048, 0.024, 0, palette.skin],
    [0.092, 0.086, 0.10, 0.014, 0.01, palette.skin],
    [0.145, 0.114, 0.122, 0.006, 0, palette.skin],
    [0.215, 0.122, 0.13, 0.0, 0, palette.skin],
    [0.282, 0.108, 0.124, -0.008, 0, palette.skin],
    [0.322, 0.055, 0.068, -0.012, 0, palette.skin],
    [0.338, 0.006, 0.008, -0.012, 0, palette.skin],
  ], 0, 22)
  skull.material.roughness = 0.72
  skull.material.metalness = 0.02
  skull.material.normalMap = null
  head.add(skull)

  // Contoured Front Face Mesh (+Z facing, sits cleanly 0.008m ahead of skull so zero z-fighting!)
  const faceTex = getDonghuaFaceTexture(classId)
  // Three.js SphereGeometry: phi=PI/2 points directly along +Z!
  // So phiStart = PI*0.18, phiLength = PI*0.64 centers the UV horizontally at +Z cleanly!
  const faceGeo = new SphereGeometry(0.132, 20, 16, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.26, Math.PI * 0.52)
  const faceMat = new MeshStandardMaterial({
    color: 0xffffff,
    map: faceTex,
    roughness: 0.68,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  })
  const faceMask = new Mesh(faceGeo, faceMat)
  faceMask.position.set(0, 0.188, 0.012)
  faceMask.scale.set(0.95, 1.05, 1.02)
  head.add(faceMask)

  // 3D Sculpted Donghua Eyes, Crisp Ink-Black Eyelashes & Sharp Sword-Brows (guarantees razor-clear anime gaze even at small HUD/turntable size!)
  const browMat = new MeshBasicMaterial({ color: new Color(palette.browHex) })
  const lashMat = new MeshBasicMaterial({ color: 0x0b0e16 })
  const scleraMat = new MeshBasicMaterial({ color: 0xf4f8ff })
  const irisMat = new MeshBasicMaterial({ color: new Color(palette.eyeHex) })
  const pupilMat = new MeshBasicMaterial({ color: 0x060810 })
  for (const side of [-1, 1]) {
    // Sharp angled sword-brow (剑眉)
    const brow = new Mesh(new CylinderGeometry(0.0038, 0.0052, 0.044, 6), browMat)
    brow.position.set(side * 0.04, 0.214, 0.136)
    brow.rotation.z = Math.PI / 2 - side * 0.16
    brow.rotation.y = -side * 0.28
    head.add(brow)

    // Almond sclera + luminous colored iris + dark pupil + crisp upper lash line
    const eyeGroup = new Group()
    eyeGroup.position.set(side * 0.039, 0.193, 0.135)
    eyeGroup.rotation.y = side * 0.26

    const sclera = new Mesh(new SphereGeometry(0.015, 10, 8), scleraMat)
    sclera.scale.set(1.38, 0.62, 0.35)
    eyeGroup.add(sclera)

    const iris = new Mesh(new SphereGeometry(0.0102, 10, 8), irisMat)
    iris.position.set(0, 0, 0.0035)
    iris.scale.set(1.0, 0.92, 0.35)
    eyeGroup.add(iris)

    const pupil = new Mesh(new SphereGeometry(0.0052, 8, 6), pupilMat)
    pupil.position.set(0, 0, 0.0055)
    pupil.scale.set(1.0, 0.95, 0.35)
    eyeGroup.add(pupil)

    const catchlight = new Mesh(new SphereGeometry(0.0024, 6, 6), scleraMat)
    catchlight.position.set(-0.003, 0.0028, 0.0068)
    eyeGroup.add(catchlight)

    const upperLash = new Mesh(new CylinderGeometry(0.0032, 0.0038, 0.044, 6), lashMat)
    upperLash.position.set(0, 0.0085, 0.003)
    upperLash.rotation.z = Math.PI / 2 - side * 0.08
    eyeGroup.add(upperLash)

    head.add(eyeGroup)
  }

  // Subtle sculpted stoic lips
  const lipMat = new MeshStandardMaterial({ color: 0xa6635c, roughness: 0.6, metalness: 0.05 })
  const lips = new Mesh(new CylinderGeometry(0.003, 0.003, 0.032, 6), lipMat)
  lips.position.set(0, 0.128, 0.125)
  lips.rotation.z = Math.PI / 2
  head.add(lips)

  // 3D Glowing Ancient God Forehead Star Seal (古神三星额印) — visibly gleams in both turntable & gameplay!
  if (palette.foreheadMarkHex) {
    const sealMat = new MeshBasicMaterial({ color: palette.crownGem })
    const centerStar = new Mesh(new OctahedronGeometry(0.012, 0), sealMat)
    centerStar.position.set(0, 0.242, 0.141)
    centerStar.scale.set(0.65, 1.38, 0.28)
    head.add(centerStar)
    for (const side of [-1, 1]) {
      const miniStar = new Mesh(new OctahedronGeometry(0.0065, 0), sealMat)
      miniStar.position.set(side * 0.022, 0.239, 0.138)
      miniStar.scale.set(0.7, 1.22, 0.28)
      head.add(miniStar)
    }
  }

  // Sculpted Silver-Pearl Hair Dome tilted back so forehead & Ancient God seal remain 100% clear!
  const hairCap = new Mesh(
    new SphereGeometry(0.142, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  )
  hairCap.position.set(0, 0.232, -0.022)
  hairCap.rotation.x = -0.38
  hairCap.scale.set(1.02, 1.04, 1.08)
  head.add(hairCap)

  // Cleanly Parted Swept Front Bangs (八字龙须刘海) + Long Cheek-Framing Side Locks (鬓发)
  // Parted wide at the center brow so eyes & golden Ancient God forehead mark are completely unobstructed!
  const bangSpecs: ReadonlyArray<{ pts: Vector3[]; r: number }> = [
    // Left parted swept bang curving gracefully outside the left eyebrow
    {
      pts: [
        new Vector3(-0.022, 0.325, 0.045),
        new Vector3(-0.078, 0.285, 0.118),
        new Vector3(-0.118, 0.21, 0.12),
        new Vector3(-0.115, 0.12, 0.105),
      ],
      r: 0.026,
    },
    // Right parted swept bang curving gracefully outside the right eyebrow
    {
      pts: [
        new Vector3(0.022, 0.325, 0.045),
        new Vector3(0.078, 0.285, 0.118),
        new Vector3(0.118, 0.21, 0.12),
        new Vector3(0.115, 0.12, 0.105),
      ],
      r: 0.026,
    },
    // Long left cheek-framing lock (鬓发) draping down past collarbone
    {
      pts: [
        new Vector3(-0.105, 0.275, 0.02),
        new Vector3(-0.142, 0.17, 0.068),
        new Vector3(-0.14, 0.04, 0.088),
        new Vector3(-0.132, -0.12, 0.085),
      ],
      r: 0.03,
    },
    // Long right cheek-framing lock (鬓发) draping down past collarbone
    {
      pts: [
        new Vector3(0.105, 0.275, 0.02),
        new Vector3(0.142, 0.17, 0.068),
        new Vector3(0.14, 0.04, 0.088),
        new Vector3(0.132, -0.12, 0.085),
      ],
      r: 0.03,
    },
    // Side temple volume left & right
    {
      pts: [
        new Vector3(-0.118, 0.26, -0.045),
        new Vector3(-0.152, 0.15, -0.025),
        new Vector3(-0.148, -0.02, -0.015),
      ],
      r: 0.033,
    },
    {
      pts: [
        new Vector3(0.118, 0.26, -0.045),
        new Vector3(0.152, 0.15, -0.025),
        new Vector3(0.148, -0.02, -0.015),
      ],
      r: 0.033,
    },
  ]
  for (const spec of bangSpecs) {
    head.add(new Mesh(createHairLockGeometry(spec.pts, spec.r), hairMat))
  }

  // High Tied Topknot (高束发髻) + Ornate Antique Silver/Jade Hair Crown (束发玉冠) + Hairpin (发簪)
  const hairCrown = new Group()
  hairCrown.name = 'wanglin-hair-crown'
  hairCrown.position.set(0, 0.34, -0.045)
  hairCrown.rotation.x = -0.22

  const bun = new Mesh(new CylinderGeometry(0.052, 0.062, 0.13, 14), hairMat)
  bun.position.y = 0.045
  hairCrown.add(bun)

  const crownBase = new Mesh(new CylinderGeometry(0.068, 0.074, 0.086, 16, 1, true), crownMat)
  crownBase.position.y = 0.03
  hairCrown.add(crownBase)

  const crownRim = new Mesh(new TorusGeometry(0.072, 0.012, 6, 18), crownMat)
  crownRim.rotation.x = Math.PI / 2
  crownRim.position.y = 0.072
  hairCrown.add(crownRim)

  const crestFront = new Mesh(new OctahedronGeometry(0.026, 0), gemMat)
  crestFront.position.set(0, 0.056, 0.074)
  crestFront.scale.set(0.75, 1.45, 0.45)
  hairCrown.add(crestFront)

  const pinShaft = new Mesh(new CylinderGeometry(0.007, 0.009, 0.36, 8), crownMat)
  pinShaft.rotation.z = Math.PI / 2
  pinShaft.position.y = 0.048
  hairCrown.add(pinShaft)
  const pinTip = new Mesh(new OctahedronGeometry(0.018, 0), gemMat)
  pinTip.position.set(0.185, 0.048, 0)
  hairCrown.add(pinTip)

  head.add(hairCrown)

  // 5-Bone Animated Flowing Silver-White Long Hair Cascade!
  const flowingHair = new FlowingHair(palette.hairBase, palette.hairTip, 1.12, 0.27)
  flowingHair.position.set(0, 0.255, -0.115)
  head.add(flowingHair)

  return { flowingHair, hairCrown }
}

/**
 * Sculpted Layered Xianxia Cultivator Torso:
 * Embroidered silk cloud-brocade texture, tall dramatic V-standing collar (高立领),
 * silver-embroidered cross-collar hanfu lapels (交领右衽), sculpted left silver cloud-armor pauldron,
 * wide obsidian-silver waist sash + jade pendant, and gracefully flared split robe coat-tails!
 */
export function buildXianxiaTorso(
  torso: Group,
  classId: PlayerClassId,
  palette: XianxiaPalette,
): void {
  const brocadeMap = getXianxiaBrocadeTexture(classId)
  const metalMat = new MeshStandardMaterial({
    color: palette.trimPrimary,
    roughness: 0.3,
    metalness: 0.78,
  })
  const accentMat = new MeshStandardMaterial({
    color: palette.trimAccent,
    roughness: 0.28,
    metalness: 0.8,
  })
  const sashMat = new MeshStandardMaterial({
    color: palette.sash,
    roughness: 0.65,
    metalness: 0.24,
  })
  const gemMat = new MeshStandardMaterial({
    color: palette.energyCore,
    emissive: palette.energyEmissive,
    emissiveIntensity: 1.0,
    roughness: 0.2,
    metalness: 0.25,
  })

  // 1. Sleek V-Tapered Embroidered Xianxia Tunic (waist y=0 -> shoulders y=0.58)
  const tunic = plate([
    [-0.04, 0.168, 0.128, 0, 0, palette.sash],
    [0.06, 0.164, 0.124, 0, 0.02, palette.sash],
    [0.10, 0.174, 0.132, 0, 0.03, palette.trimPrimary],
    [0.14, 0.188, 0.14, 0, 0.04, palette.robePrimary],
    [0.32, 0.236, 0.162, 0, 0.09, palette.robePrimary],
    [0.47, 0.272, 0.168, 0, 0.125, palette.robeSecondary],
    [0.545, 0.262, 0.152, 0, 0.11, palette.robePrimary],
    [0.585, 0.142, 0.11, 0, 0.04, palette.innerRobe],
    [0.62, 0.102, 0.09, 0, 0, palette.trimPrimary],
  ], 0.03, 28)
  tunic.material.map = brocadeMap
  tunic.material.roughness = 0.68
  tunic.material.metalness = 0.16
  torso.add(tunic)

  // 2. Refined Tailored Diagonal Cross-Collar Hanfu Piping (修身交领右衽细银滚边)
  for (const [side, rotZ, zOff, col] of [
    [-1, -0.52, 0.166, palette.trimPrimary],
    [1, 0.52, 0.171, palette.trimAccent],
  ] as const) {
    const lapelMat = new MeshStandardMaterial({ color: col, roughness: 0.38, metalness: 0.52 })
    const lapel = new Mesh(new CylinderGeometry(0.0085, 0.012, 0.38, 6), lapelMat)
    lapel.position.set(side * 0.068, 0.385, zOff)
    lapel.rotation.z = rotZ
    lapel.scale.set(1.15, 1, 0.35)
    torso.add(lapel)
  }

  // Dramatic Winged High Standing Collar (仙逆标志性高立领) framing Wang Lin's jaw & white hair
  const standCollar = new Mesh(
    new CylinderGeometry(0.185, 0.132, 0.165, 16, 1, true, Math.PI * 0.42, Math.PI * 1.16),
    new MeshStandardMaterial({
      color: palette.robeSecondary,
      map: brocadeMap,
      side: DoubleSide,
      roughness: 0.62,
      metalness: 0.22,
    }),
  )
  standCollar.position.set(0, 0.625, -0.008)
  torso.add(standCollar)
  const collarTrim = new Mesh(
    new TorusGeometry(0.178, 0.011, 6, 18, Math.PI * 1.16),
    metalMat,
  )
  collarTrim.rotation.x = Math.PI / 2
  collarTrim.rotation.z = -Math.PI * 0.08
  collarTrim.position.set(0, 0.705, -0.008)
  torso.add(collarTrim)

  // 3. Wide Ornate Waist Sash (束腰玉带) + Carved Silver-Cloud Buckle + Spirit Jade Pendant (古玉佩)
  const obi = new Mesh(new CylinderGeometry(0.176, 0.188, 0.145, 18), sashMat)
  obi.position.set(0, 0.035, 0)
  obi.scale.set(1, 1, 0.78)
  torso.add(obi)

  for (const yOff of [-0.03, 0.105]) {
    const beltTrim = new Mesh(new TorusGeometry(0.18, 0.011, 6, 20), metalMat)
    beltTrim.rotation.x = Math.PI / 2
    beltTrim.scale.set(1, 0.78, 1)
    beltTrim.position.set(0, yOff, 0)
    torso.add(beltTrim)
  }

  const buckle = new Mesh(new OctahedronGeometry(0.052, 0), metalMat)
  buckle.position.set(0, 0.04, 0.155)
  buckle.scale.set(1.2, 0.85, 0.4)
  torso.add(buckle)

  const jadePendant = new Mesh(new OctahedronGeometry(0.038, 0), gemMat)
  jadePendant.position.set(-0.15, -0.14, 0.125)
  jadePendant.scale.set(0.82, 1.4, 0.42)
  torso.add(jadePendant)

  // 4. Sculpted Continuous 3D Open-Front Xianxia Wrap-Skirt (立体弧面开衩仙袍下摆 — zero flat cardboard flaps!)
  const skirtMat = new MeshStandardMaterial({
    color: 0xffffff,
    map: brocadeMap,
    roughness: 0.68,
    metalness: 0.14,
    side: DoubleSide,
  })
  const skirtTrimMat = new MeshStandardMaterial({
    color: palette.trimPrimary,
    roughness: 0.34,
    metalness: 0.62,
    side: DoubleSide,
  })

  // Continuous curved 285-degree flared hanfu coat-skirt wrapping around back & hips, open cleanly in front!
  // In Three.js CylinderGeometry, theta=0 is +Z (front), so starting at +0.21*PI and sweeping 1.58*PI leaves a crisp V-slit directly in front!
  const wrapSkirtGeo = new CylinderGeometry(0.184, 0.34, 0.8, 28, 6, true, Math.PI * 0.21, Math.PI * 1.58)
  const skirtPos = wrapSkirtGeo.getAttribute('position')
  for (let i = 0; i < skirtPos.count; i += 1) {
    const x = skirtPos.getX(i)
    const y = skirtPos.getY(i)
    const z = skirtPos.getZ(i)
    const t = (0.4 - y) / 0.8 // 0 at waist -> 1 at bottom hem
    const angle = Math.atan2(x, z)
    const pleat = Math.sin(angle * 7.0) * 0.018 * t
    // Subtle oval body-hugging hip profile + organic flowing bottom pleats
    skirtPos.setXYZ(i, x * (1.02 + pleat), y, z * (0.82 + pleat))
  }
  wrapSkirtGeo.computeVertexNormals()
  const wrapSkirt = new Mesh(wrapSkirtGeo, skirtMat)
  wrapSkirt.position.set(0, -0.4, 0)
  torso.add(wrapSkirt)

  // Metallic silver-gold hem border curving smoothly along the entire bottom of the wrap-skirt
  const hemRing = new Mesh(
    new TorusGeometry(0.34, 0.01, 6, 28, Math.PI * 1.58),
    skirtTrimMat,
  )
  hemRing.rotation.x = Math.PI / 2
  hemRing.rotation.z = -Math.PI * 0.29
  hemRing.scale.set(1.02, 0.82, 1)
  hemRing.position.set(0, -0.79, 0)
  torso.add(hemRing)

  // Sleek narrow embroidered center-front hanging waist ribbon (前中垂带)
  const frontSashShape = new Shape()
  frontSashShape.moveTo(-0.048, 0)
  frontSashShape.lineTo(0.048, 0)
  frontSashShape.lineTo(0.072, -0.66)
  frontSashShape.lineTo(0, -0.76)
  frontSashShape.lineTo(-0.072, -0.66)
  frontSashShape.closePath()
  const frontSash = new Mesh(new ExtrudeGeometry(frontSashShape, { depth: 0.01, bevelEnabled: false }), skirtMat)
  frontSash.position.set(0, -0.01, 0.132)
  frontSash.rotation.x = -0.14
  torso.add(frontSash)

  const frontBorder = new Mesh(new PlaneGeometry(0.012, 0.62), accentMat)
  frontBorder.position.set(0, -0.34, 0.188)
  frontBorder.rotation.x = -0.14
  torso.add(frontBorder)

  // 5. Portrait-Accurate Sculpted Layered Left Silver-Cloud Shoulder Armor (左肩暗银云纹护肩)
  const shoulderGuard = plate([
    [-0.11, 0.10, 0.11, 0, 0.02, palette.robeSecondary],
    [-0.06, 0.135, 0.138, 0, 0.028, palette.trimPrimary],
    [0.0, 0.155, 0.146, 0, 0.026, palette.robePrimary],
    [0.055, 0.135, 0.125, 0, 0.018, palette.trimPrimary],
    [0.098, 0.095, 0.088, 0, 0.01, palette.robeSecondary],
    [0.125, 0.024, 0.024, 0, 0, palette.trimAccent],
  ], 0.09, 22)
  shoulderGuard.position.set(-0.27, 0.545, 0)
  shoulderGuard.rotation.z = 0.38
  torso.add(shoulderGuard)

  // Right shoulder layered silk cloud trim (balanced donghua asymmetry)
  const rightTrim = new Mesh(new TorusGeometry(0.096, 0.014, 6, 16, Math.PI * 1.15), metalMat)
  rightTrim.position.set(0.258, 0.525, 0)
  rightTrim.rotation.set(0.25, Math.PI / 2, -0.45)
  torso.add(rightTrim)

  if (classId === 'wizard') {
    // Carved celadon jade collar clasp matching White-Robed Wang Lin portrait!
    const jadeClasp = new Mesh(new TorusGeometry(0.048, 0.014, 6, 16), gemMat)
    jadeClasp.position.set(0, 0.48, 0.175)
    jadeClasp.scale.set(1.45, 0.72, 0.55)
    torso.add(jadeClasp)
  }
}

/**
 * Wang Lin's Signature Immortal Jian Sword (斩神古剑):
 * Slender 1.56m double-edged frost-silver Chinese Jian with cloud crossguard & crimson tassel.
 */
export function buildImmortalSword(weapon: Group, palette: XianxiaPalette, glowMat: MeshStandardMaterial): void {
  const metal = new MeshStandardMaterial({ color: 0xd4e0f2, roughness: 0.22, metalness: 0.88 })
  const darkGrip = new MeshStandardMaterial({ color: 0x161922, roughness: 0.72, metalness: 0.22 })
  const guardMat = new MeshStandardMaterial({ color: palette.trimPrimary, roughness: 0.28, metalness: 0.84 })

  const hilt = new Mesh(new CylinderGeometry(0.02, 0.023, 0.3, 10), darkGrip)
  hilt.position.y = -0.02
  weapon.add(hilt)
  const pommel = new Mesh(new OctahedronGeometry(0.038, 0), guardMat)
  pommel.position.y = -0.185
  weapon.add(pommel)

  const tassel = new Mesh(
    new ConeGeometry(0.022, 0.16, 6),
    new MeshStandardMaterial({ color: 0xb82436, roughness: 0.72, metalness: 0.1 }),
  )
  tassel.position.set(0, -0.29, 0)
  tassel.rotation.x = Math.PI
  weapon.add(tassel)

  const guard = new Mesh(new OctahedronGeometry(0.062, 0), guardMat)
  guard.position.y = 0.14
  guard.scale.set(2.4, 0.52, 0.6)
  weapon.add(guard)
  const guardCore = new Mesh(new OctahedronGeometry(0.032, 0), glowMat)
  guardCore.position.set(0, 0.145, 0.03)
  weapon.add(guardCore)

  const bladeShape = new Shape()
  bladeShape.moveTo(-0.042, 0)
  bladeShape.lineTo(0.042, 0)
  bladeShape.lineTo(0.028, 1.06)
  bladeShape.lineTo(0, 1.32)
  bladeShape.lineTo(-0.028, 1.06)
  bladeShape.closePath()
  const bladeGeo = new ExtrudeGeometry(bladeShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: 2,
  }).translate(0, 0, -0.006)
  const blade = new Mesh(bladeGeo, metal)
  blade.position.y = 0.15
  weapon.add(blade)

  const spine = new Mesh(new CylinderGeometry(0.0045, 0.01, 1.1, 6), glowMat)
  spine.position.set(0, 0.74, 0.01)
  weapon.add(spine)

  const aura = new Mesh(
    new PlaneGeometry(0.115, 1.26),
    new MeshBasicMaterial({
      color: palette.energyCore,
      transparent: true,
      opacity: 0.2,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  )
  aura.position.set(0, 0.8, 0)
  weapon.add(aura)
}

/**
 * Twin Hovering Flying Spirit Swords (护体飞剑) orbiting gracefully behind Wang Lin's shoulders!
 */
export function createOrbitingFlyingSwords(palette: XianxiaPalette, glowMat: MeshStandardMaterial): Group {
  const orbiters = new Group()
  orbiters.name = 'wanglin-flying-swords'
  orbiters.position.set(0, 0.44, -0.18)

  const bladeMat = new MeshStandardMaterial({ color: 0xdce8f8, roughness: 0.2, metalness: 0.9 })
  const guardMat = new MeshStandardMaterial({ color: palette.trimPrimary, roughness: 0.28, metalness: 0.82 })

  for (const side of [-1, 1]) {
    const miniSword = new Group()
    miniSword.position.set(side * 0.46, 0.08 + (side > 0 ? 0.06 : 0), -0.12)
    miniSword.rotation.z = -side * 0.26
    miniSword.rotation.x = 0.18

    const blade = new Mesh(new ConeGeometry(0.026, 0.56, 4), bladeMat)
    blade.position.y = 0.26
    blade.scale.set(1.1, 1, 0.35)
    miniSword.add(blade)

    const guard = new Mesh(new OctahedronGeometry(0.03, 0), guardMat)
    guard.scale.set(2.0, 0.45, 0.55)
    miniSword.add(guard)

    const core = new Mesh(new CylinderGeometry(0.0055, 0.0075, 0.42, 6), glowMat)
    core.position.y = 0.22
    miniSword.add(core)

    orbiters.add(miniSword)
  }
  return orbiters
}

/**
 * Wang Lin's Soul-Restriction Banner Staff (古魔禁幡 / 魂幡) for White-Robed Immortal form.
 */
export function buildRestrictionBanner(
  weapon: Group,
  palette: XianxiaPalette,
  glowMat: MeshStandardMaterial,
): Mesh {
  const shaftMat = new MeshStandardMaterial({ color: 0x1a2238, roughness: 0.42, metalness: 0.6 })
  const goldMat = new MeshStandardMaterial({ color: palette.trimAccent, roughness: 0.26, metalness: 0.84 })

  const pole = new Mesh(new CylinderGeometry(0.019, 0.025, 1.56, 10), shaftMat)
  pole.position.y = 0.24
  weapon.add(pole)

  const ferrule = new Mesh(new CylinderGeometry(0.034, 0.034, 0.1, 10), goldMat)
  ferrule.position.y = 0.88
  weapon.add(ferrule)

  const outerRing = new Mesh(new TorusGeometry(0.155, 0.018, 8, 22), goldMat)
  outerRing.position.y = 1.06
  weapon.add(outerRing)

  const weaponHalo = new Mesh(new TorusGeometry(0.105, 0.014, 6, 18), glowMat)
  weaponHalo.position.y = 1.06
  weapon.add(weaponHalo)

  const core = new Mesh(new OctahedronGeometry(0.072, 0), glowMat)
  core.position.y = 1.06
  weapon.add(core)

  // Sculpted swallow-tail tapered Silk Spirit-Banner Pennant (古魔禁幡燕尾幡面)
  const pennantShape = new Shape()
  pennantShape.moveTo(0, 0)
  pennantShape.lineTo(0.24, -0.03)
  pennantShape.quadraticCurveTo(0.22, -0.38, 0.26, -0.68)
  pennantShape.lineTo(0.13, -0.54)
  pennantShape.lineTo(0.02, -0.72)
  pennantShape.closePath()
  const bannerCloth = new Mesh(
    new ExtrudeGeometry(pennantShape, { depth: 0.006, bevelEnabled: false }),
    new MeshStandardMaterial({
      color: 0x263a68,
      emissive: palette.energyEmissive,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.86,
      roughness: 0.45,
      metalness: 0.2,
      side: DoubleSide,
    }),
  )
  bannerCloth.position.set(0.02, 0.86, -0.003)
  weapon.add(bannerCloth)

  const bannerRune = new Mesh(new PlaneGeometry(0.03, 0.44), glowMat)
  bannerRune.position.set(0.135, 0.58, 0.008)
  weapon.add(bannerRune)

  return weaponHalo
}
