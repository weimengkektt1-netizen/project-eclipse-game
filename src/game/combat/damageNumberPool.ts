import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  LineBasicMaterial,
  LineSegments,
  Scene,
} from 'three'
import type { Vector3State } from '../simulation/types'

const POOL_SIZE = 8
const NUMBER_DURATION = 0.72
const DIGIT_ADVANCE = 0.19
const MAX_NUMBER_DIGITS = 3
const SEGMENT_MASKS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f]
const SEGMENTS: readonly (readonly [number, number, number, number])[] = [
  [-0.06, 0.14, 0.06, 0.14],
  [0.07, 0.13, 0.07, 0.02],
  [0.07, -0.02, 0.07, -0.13],
  [-0.06, -0.14, 0.06, -0.14],
  [-0.07, -0.13, -0.07, -0.02],
  [-0.07, 0.02, -0.07, 0.13],
  [-0.06, 0, 0.06, 0],
]

interface PooledNumber {
  root: Group
  positions: Float32Array
  attribute: BufferAttribute
  geometry: BufferGeometry
  material: LineBasicMaterial
  age: number
  active: boolean
}

export class DamageNumberPool {
  private readonly pool: PooledNumber[] = []
  private cursor = 0

  constructor(scene: Scene) {
    for (let index = 0; index < POOL_SIZE; index += 1) {
      const root = new Group()
      root.name = `damage-number-${index}`
      const positions = new Float32Array(MAX_NUMBER_DIGITS * 7 * 6)
      const attribute = new BufferAttribute(positions, 3)
      attribute.setUsage(DynamicDrawUsage)
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', attribute)
      geometry.setDrawRange(0, 0)
      const material = new LineBasicMaterial({
        color: 0xf1c277,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        linewidth: 2,
      })
      const lines = new LineSegments(geometry, material)
      lines.frustumCulled = false
      root.add(lines)
      root.visible = false
      scene.add(root)
      this.pool.push({
        root,
        positions,
        attribute,
        geometry,
        material,
        age: NUMBER_DURATION,
        active: false,
      })
    }
  }

  spawn(
    position: Readonly<Vector3State>,
    amount: number,
    isHeavy: boolean,
    isPlayerDamage = false,
  ): void {
    const number = this.pool[this.cursor]
    this.cursor = (this.cursor + 1) % this.pool.length

    const value = Math.max(0, Math.floor(amount))
    const digits = String(value).slice(-MAX_NUMBER_DIGITS)
    let vertexCount = 0
    const startX = -((digits.length - 1) * DIGIT_ADVANCE) / 2

    for (let digitIndex = 0; digitIndex < digits.length; digitIndex += 1) {
      const digit = Number(digits[digitIndex])
      const mask = SEGMENT_MASKS[digit]
      const offsetX = startX + digitIndex * DIGIT_ADVANCE

      for (let segmentIndex = 0; segmentIndex < SEGMENTS.length; segmentIndex += 1) {
        if ((mask & (1 << segmentIndex)) === 0) continue
        const [x1, y1, x2, y2] = SEGMENTS[segmentIndex]
        const index = vertexCount * 3
        number.positions[index] = offsetX + x1
        number.positions[index + 1] = y1
        number.positions[index + 2] = 0
        number.positions[index + 3] = offsetX + x2
        number.positions[index + 4] = y2
        number.positions[index + 5] = 0
        vertexCount += 2
      }
    }

    number.attribute.needsUpdate = true
    number.geometry.setDrawRange(0, vertexCount)
    number.material.color.setHex(isPlayerDamage ? 0xf27b67 : isHeavy ? 0xffd277 : 0xf1c277)
    number.material.opacity = 1
    number.root.position.set(position.x, position.y + 1.72, position.z)
    number.root.scale.setScalar(isHeavy ? 1.35 : 1)
    number.root.visible = true
    number.age = 0
    number.active = true
  }

  update(deltaSeconds: number): void {
    const delta = Math.max(0, deltaSeconds)
    for (const number of this.pool) {
      if (!number.active) continue
      number.age += delta
      const progress = Math.min(1, number.age / NUMBER_DURATION)
      number.root.position.y += delta * 0.62
      number.material.opacity = 1 - progress
      if (progress >= 1) {
        number.active = false
        number.root.visible = false
      }
    }
  }

  clear(): void {
    for (const number of this.pool) {
      number.active = false
      number.age = NUMBER_DURATION
      number.root.visible = false
      number.material.opacity = 0
      number.geometry.setDrawRange(0, 0)
    }
  }
}
