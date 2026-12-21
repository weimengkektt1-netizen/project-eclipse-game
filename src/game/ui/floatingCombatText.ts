import { PerspectiveCamera, Vector3 } from 'three'
import type { Vector3State } from '../simulation/types'

export type CombatTextKind = 'normal' | 'crit' | 'playerDamage' | 'heal' | 'gold' | 'banner'

interface PooledTextItem {
  el: HTMLSpanElement
  worldX: number
  worldY: number
  worldZ: number
  driftX: number
  riseSpeed: number
  age: number
  duration: number
  kind: CombatTextKind
  active: boolean
}

const POOL_SIZE = 24

/**
 * Pooled 3D-projected DOM combat text overlay.
 * Zero per-hit DOM allocations and zero WebGL draw calls.
 */
export class FloatingCombatText {
  private readonly layer: HTMLDivElement
  private readonly pool: PooledTextItem[] = []
  private readonly projected = new Vector3()
  private cursor = 0

  constructor(container: HTMLElement) {
    this.layer = document.createElement('div')
    this.layer.className = 'fct-layer'
    this.layer.setAttribute('aria-hidden', 'true')
    container.append(this.layer)

    for (let i = 0; i < POOL_SIZE; i += 1) {
      const el = document.createElement('span')
      el.className = 'fct-item'
      el.hidden = true
      this.layer.append(el)
      this.pool.push({
        el,
        worldX: 0,
        worldY: 0,
        worldZ: 0,
        driftX: 0,
        riseSpeed: 1.1,
        age: 1,
        duration: 0.9,
        kind: 'normal',
        active: false,
      })
    }
  }

  spawn(
    position: Readonly<Vector3State>,
    text: string,
    kind: CombatTextKind = 'normal',
  ): void {
    const item = this.pool[this.cursor]
    this.cursor = (this.cursor + 1) % this.pool.length

    const jitter = ((this.cursor % 5) - 2) * 0.14
    item.worldX = position.x + jitter
    item.worldY = position.y + (kind === 'crit' ? 2.0 : kind === 'banner' ? 2.3 : 1.72)
    item.worldZ = position.z
    item.driftX = jitter * 0.45
    item.riseSpeed = kind === 'crit' ? 1.45 : kind === 'banner' ? 1.05 : 1.12
    item.age = 0
    item.duration = kind === 'crit' ? 1.05 : kind === 'banner' ? 1.35 : 0.85
    item.kind = kind
    item.active = true
    item.el.textContent = text
    item.el.className = `fct-item fct-${kind}`
    item.el.hidden = false
  }

  update(camera: PerspectiveCamera, viewportWidth: number, viewportHeight: number, deltaSeconds: number): void {
    const delta = Math.max(0, deltaSeconds)
    const halfW = viewportWidth * 0.5
    const halfH = viewportHeight * 0.5

    for (const item of this.pool) {
      if (!item.active) continue
      item.age += delta
      const progress = item.age / item.duration
      if (progress >= 1) {
        item.active = false
        item.el.hidden = true
        continue
      }

      item.worldY += item.riseSpeed * delta * (1 - progress * 0.45)
      item.worldX += item.driftX * delta

      this.projected.set(item.worldX, item.worldY, item.worldZ).project(camera)
      if (this.projected.z > 1) {
        item.el.hidden = true
        continue
      }

      const sx = (this.projected.x * halfW) + halfW
      const sy = (-this.projected.y * halfH) + halfH
      const pop = item.kind === 'crit'
        ? (progress < 0.18 ? 1 + (0.18 - progress) * 2.2 : 1)
        : (progress < 0.14 ? 1 + (0.14 - progress) * 0.9 : 1)
      const alpha = progress > 0.65 ? Math.max(0, 1 - (progress - 0.65) / 0.35) : 1

      item.el.hidden = false
      item.el.style.opacity = alpha.toFixed(2)
      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${pop.toFixed(2)})`
    }
  }

  clear(): void {
    for (const item of this.pool) {
      item.active = false
      item.el.hidden = true
    }
  }

  dispose(): void {
    this.clear()
    this.layer.remove()
  }
}
