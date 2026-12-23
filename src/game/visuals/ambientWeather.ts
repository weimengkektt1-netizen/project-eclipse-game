import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Points,
  PointsMaterial,
  Scene,
} from 'three'
import type { DungeonId } from '../dungeon/types'

function createStreakParticleTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = 32
  c.height = 32
  const ctx = c.getContext('2d')
  if (!ctx) return null
  ctx.clearRect(0, 0, 32, 32)
  ctx.save()
  ctx.translate(16, 16)
  ctx.rotate(-0.45)
  const g = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 14)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.scale(0.32, 1.0)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, 14, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  return new CanvasTexture(c)
}

/**
 * Continuous 3D atmospheric ash/ember/snowfall streaks drifting diagonally
 * through the dungeon air for deep cinematic atmosphere (inspired by Gate of Mists).
 */
export class AmbientWeatherSystem {
  private readonly points: Points
  private readonly material: PointsMaterial
  private readonly positions: Float32Array
  private readonly speeds: Float32Array
  private readonly count: number
  private driftX = -1.6
  private driftY = -2.8
  private driftZ = 0.7

  constructor(scene: Scene, count = 180) {
    this.count = count
    this.positions = new Float32Array(count * 3)
    this.speeds = new Float32Array(count)

    for (let i = 0; i < count; i += 1) {
      this.positions[i * 3] = (Math.random() - 0.5) * 56
      this.positions[i * 3 + 1] = Math.random() * 12
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * 60
      this.speeds[i] = 0.65 + Math.random() * 0.85
    }

    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(this.positions, 3))

    const streakTex = createStreakParticleTexture()
    this.material = new PointsMaterial({
      color: new Color(0xc8dcf8),
      map: streakTex,
      size: 0.34,
      transparent: true,
      opacity: 0.72,
      blending: AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    })

    this.points = new Points(geometry, this.material)
    this.points.name = 'ambient-weather-particles'
    this.points.frustumCulled = false
    scene.add(this.points)
  }

  setAtmosphere(dungeonId: DungeonId, bloodMoon = false): void {
    if (bloodMoon) {
      this.material.color.setHex(0xff5268)
      this.material.opacity = 0.78
      this.driftX = -2.0
      this.driftY = 1.65 // rising crimson ash during Blood Moon
      this.driftZ = 0.8
    } else if (dungeonId === 'bambooMists') {
      this.material.color.setHex(0x78f5c8)
      this.material.opacity = 0.76
      this.driftX = -0.95
      this.driftY = -1.15 // drifting emerald bamboo leaves & jade fireflies
      this.driftZ = 0.6
    } else if (dungeonId === 'frostAbyss') {
      this.material.color.setHex(0xc4f2ff)
      this.material.opacity = 0.82
      this.driftX = -2.2
      this.driftY = -2.9 // crisp glacial snowfall
      this.driftZ = 0.9
    } else if (dungeonId === 'ancientTomb') {
      this.material.color.setHex(0xffdc72)
      this.material.opacity = 0.8
      this.driftX = -0.8
      this.driftY = 1.45 // rising Ancient God golden spirit motes
      this.driftZ = 0.35
    } else if (dungeonId === 'cinderVault') {
      this.material.color.setHex(0xffa442)
      this.material.opacity = 0.78
      this.driftX = -1.4
      this.driftY = 1.9 // rising golden volcanic embers
      this.driftZ = 0.5
    } else if (dungeonId === 'eclipseSpire') {
      this.material.color.setHex(0xc4a2ff)
      this.material.opacity = 0.72
      this.driftX = -1.1
      this.driftY = -1.8 // drifting starlight dust
      this.driftZ = 0.6
    } else {
      this.material.color.setHex(0xd4e6ff)
      this.material.opacity = 0.62
      this.driftX = -1.8
      this.driftY = -2.9 // diagonal moonlit mist/ashfall
      this.driftZ = 0.7
    }
  }

  update(deltaSeconds: number, centerX: number, centerZ: number): void {
    const pos = this.positions
    const spanX = 56
    const spanZ = 60
    const maxY = 12

    for (let i = 0; i < this.count; i += 1) {
      const s = this.speeds[i] * deltaSeconds
      let x = pos[i * 3] + this.driftX * s
      let y = pos[i * 3 + 1] + this.driftY * s
      let z = pos[i * 3 + 2] + this.driftZ * s

      if (y < 0.05) y += maxY
      else if (y > maxY) y -= maxY

      if (x - centerX < -spanX * 0.5) x += spanX
      else if (x - centerX > spanX * 0.5) x -= spanX

      if (z - centerZ < -spanZ * 0.5) z += spanZ
      else if (z - centerZ > spanZ * 0.5) z -= spanZ

      pos[i * 3] = x
      pos[i * 3 + 1] = y
      pos[i * 3 + 2] = z
    }
    const attr = this.points.geometry.getAttribute('position') as BufferAttribute
    attr.needsUpdate = true
  }

  dispose(): void {
    this.points.geometry.dispose()
    this.material.dispose()
    this.points.parent?.remove(this.points)
  }
}
