import {
  Bone, BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute,
  Group, MeshStandardMaterial, Skeleton, SkinnedMesh, SRGBColorSpace, Uint16BufferAttribute,
} from 'three'
import type { PlayerClassId } from '../simulation/types'

type MantleStyle = PlayerClassId | 'warden' | 'reaver'
const styles = {
  barbarian: { length: 1.24, width: 0.42, dye: '#141824', edge: '#dce6f6' },
  wizard: { length: 1.28, width: 0.46, dye: '#dbe6f5', edge: '#7cbcff' },
  demonHunter: { length: 1.18, width: 0.38, dye: '#18121c', edge: '#e8485a' },
  warden: { length: 1.84, width: 0.96, dye: '#6f1520', edge: '#f09447' },
  reaver: { length: 0.81, width: 0.34, dye: '#541725', edge: '#aa7861' },
}
const jointCount = 5

// Each mantle owns its embroidery so a wardrobe change can release the GPU texture independently.
function embroider(style: MantleStyle): CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const { dye, edge } = styles[style]
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const fade = ctx.createLinearGradient(0, 0, 0, 256)
  fade.addColorStop(0, style === 'wizard' ? '#f4f8ff' : '#0d1018')
  fade.addColorStop(0.28, dye)
  fade.addColorStop(0.82, dye)
  fade.addColorStop(1, style === 'wizard' ? '#253558' : '#1b2030')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = edge
  ctx.lineJoin = 'round'
  ctx.lineWidth = 4
  ctx.strokeRect(5, 2, 246, 247)
  ctx.lineWidth = 1.5
  ctx.strokeRect(12, 6, 232, 235)
  ctx.translate(128, 107)
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(0, 0, 34, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, 43, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = edge
  for (let side = 0; side < 2; side++) {
    ctx.scale(-1, 1)
    ctx.beginPath()
    ctx.moveTo(0, -76)
    ctx.lineTo(12, 0)
    ctx.lineTo(0, 96)
    ctx.lineTo(0, 28)
    ctx.lineTo(5, 0)
    ctx.closePath()
    ctx.fill()
    const rays = style === 'wizard' ? 6 : style === 'demonHunter' ? 2 : 3
    for (let i = 0; i < rays; i++) {
      ctx.save()
      ctx.rotate((i - (rays - 1) / 2) * 0.38)
      ctx.beginPath()
      ctx.moveTo(36, -5)
      ctx.lineTo(i === 1 ? 90 : 65, style === 'wizard' ? 0 : -12)
      ctx.lineTo(36, 6)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    ctx.beginPath()
    ctx.moveTo(7, 122)
    ctx.lineTo(105, 75)
    ctx.lineTo(105, 81)
    ctx.closePath()
    ctx.fill()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export class Mantle extends Group {
  readonly cloth: SkinnedMesh<BufferGeometry, MeshStandardMaterial>
  private readonly joints: Bone[] = []

  constructor(style: MantleStyle) {
    super()
    this.name = 'mantle-' + style
    const { length, width, dye } = styles[style]
    const split = style === 'demonHunter'
    const cols = style === 'reaver' ? 12 : 28
    const rows = style === 'reaver' ? 8 : 20
    const positions: number[] = [], uv: number[] = [], indices: number[] = []
    const skin: number[] = [], weights: number[] = []
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      const joint = Math.min(Math.floor(t * (jointCount - 1)), jointCount - 2)
      const mix = t * (jointCount - 1) - joint
      for (let i = 0; i <= cols; i++) {
        const s = 2 * i / cols - 1
        const pleat = Math.cos(s * Math.PI * 4 + t * 0.7)
        const splitHem = split ? 0.44 * Math.exp(-Math.abs(s) * 10) : 0
        const scallop = 0.04 * pleat + 0.09 * s * s + splitHem
        positions.push(
          width * s * (0.60 + 0.40 * t),
          -length * t * (1 - scallop * t * t),
          width * (-0.32 + 0.36 * s * s - 0.10 * pleat * (0.45 + t) - t * 0.15),
        )
        uv.push(i / cols, 1 - t)
        skin.push(joint, joint + 1, 0, 0)
        weights.push(1 - mix, mix, 0, 0)
        if (i < cols && j < rows) {
          const a = j * (cols + 1) + i, b = a + cols + 1
          indices.push(a, a + 1, b, b, a + 1, b + 1)
        }
      }
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    geometry.setAttribute('skinIndex', new Uint16BufferAttribute(skin, 4))
    geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const map = style === 'reaver' ? null : embroider(style)
    const fabric = new MeshStandardMaterial({
      color: map ? 0xffffff : dye, map, side: DoubleSide, roughness: 0.86, metalness: 0.05,
    })
    const cloth = new SkinnedMesh(geometry, fabric)
    this.cloth = cloth
    this.add(cloth)
    for (let i = 0; i < jointCount; i++) {
      const bone = new Bone()
      bone.name = 'hem-' + i
      if (i > 0) bone.position.y = -length / (jointCount - 1)
      ;(this.joints[i - 1] ?? cloth).add(bone)
      this.joints.push(bone)
    }
    cloth.bind(new Skeleton(this.joints))
    // Cover all poses, without recomputing a skinned bounding sphere every frame.
    geometry.computeBoundingSphere()
    cloth.boundingSphere = geometry.boundingSphere!.clone()
    cloth.boundingSphere.radius += length
    fabric.addEventListener('dispose', () => {
      cloth.skeleton.dispose()
      map?.dispose()
    })
  }

  animate(time: number, run: number, dodge = false): void {
    // The collar stays pinned to the torso. Each lower joint follows with a phase lag.
    for (let i = 1; i < this.joints.length; i++) {
      const wave = time * 3.4 - i * 0.88
      const ripple = Math.sin(wave) * 0.055 + Math.sin(time * 10 - i * 1.07) * run * 0.11
      this.joints[i].rotation.set(
        ripple + (dodge ? 0.12 : 0), 0.05 * Math.sin(wave + 0.5),
        (0.025 + run * 0.038) * Math.cos(wave),
      )
    }
  }
}
