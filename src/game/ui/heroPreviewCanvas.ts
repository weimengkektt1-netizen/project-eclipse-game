import { disposeObject3D } from '../visuals/sceneResources'
import {
  ACESFilmicToneMapping,
  CylinderGeometry,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  WebGLRenderer,
} from 'three'
import {
  applyGemResonanceVisual,
  applyHeroTransmogVisual,
  syncEquipment,
  createPlayer,
} from '../createPlayer'
import type { PlayerProxy } from '../createPlayer'
import type { InventoryState } from '../loot/inventory'
import type { HeroTransmogId } from '../progression/reliquary'
import type { PlayerClassId } from '../simulation/types'

export interface HeroShowcase {
  readonly element: HTMLElement
  sync(
    classId: PlayerClassId,
    equipment: Readonly<InventoryState['equipment']>,
    totalGemRank: number,
    transmogId?: HeroTransmogId,
  ): void
  setVisible(visible: boolean): void
  destroy(): void
}

/**
 * Live interactive 3D Hero Turntable embedded inside the Hero Sheet,
 * showcasing equipped weapon tier glow and Legendary Gem Resonance Wings.
 */
export function createHeroShowcase(): HeroShowcase {
  const wrap = document.createElement('div')
  wrap.className = 'hero-showcase-stage'

  const hint = document.createElement('span')
  hint.className = 'hero-showcase-hint'
  hint.textContent = '拖动旋转 3D 英雄'
  wrap.appendChild(hint)

  let renderer: WebGLRenderer | null = null
  let scene: Scene | null = null
  let camera: PerspectiveCamera | null = null
  let proxy: PlayerProxy | null = null
  let currentClass: PlayerClassId | null = null
  let runeRing: Mesh | null = null
  let rafId = 0
  let visible = false
  let yaw = -0.25
  let dragging = false
  let lastX = 0
  let elapsed = 0
  let lastFrame = 0

  function ensureRenderer(): boolean {
    if (renderer) return true
    if (typeof document === 'undefined') return false
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'default' })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
      renderer.setSize(220, 260, false)
      renderer.outputColorSpace = SRGBColorSpace
      renderer.toneMapping = ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.18
      renderer.domElement.className = 'hero-showcase-canvas'
      wrap.insertBefore(renderer.domElement, hint)

      scene = new Scene()
      camera = new PerspectiveCamera(36, 220 / 260, 0.1, 20)
      camera.position.set(0, 1.48, 4.72)
      camera.lookAt(0, 1.12, 0)

      scene.add(new HemisphereLight(0xffeed6, 0x1a1524, 1.25))
      const key = new DirectionalLight(0xffe1b5, 2.3)
      key.position.set(2.4, 4.2, 3.2)
      scene.add(key)

      const rim = new PointLight(0xd96b27, 8, 8, 1.6)
      rim.position.set(-1.9, 2.2, -1.6)
      scene.add(rim)

      // Obsidian sanctuary pedestal + glowing gold rune trim
      const pedestal = new Mesh(
        new CylinderGeometry(0.82, 0.94, 0.16, 24),
        new MeshStandardMaterial({ color: 0x1a1c24, roughness: 0.45, metalness: 0.65 }),
      )
      pedestal.position.y = -0.08
      scene.add(pedestal)

      runeRing = new Mesh(
        new TorusGeometry(0.84, 0.025, 8, 36),
        new MeshStandardMaterial({
          color: 0xffd27a,
          emissive: 0xd88820,
          emissiveIntensity: 1.4,
          roughness: 0.2,
        }),
      )
      runeRing.rotation.x = Math.PI / 2
      runeRing.position.y = 0.015
      scene.add(runeRing)
      return true
    } catch {
      return false
    }
  }

  const onPointerDown = (e: PointerEvent): void => {
    dragging = true
    lastX = e.clientX
    wrap.setPointerCapture?.(e.pointerId)
  }
  const onPointerMove = (e: PointerEvent): void => {
    if (!dragging) return
    const dx = e.clientX - lastX
    lastX = e.clientX
    yaw += dx * 0.014
  }
  const onPointerUp = (): void => {
    dragging = false
  }
  wrap.addEventListener('pointerdown', onPointerDown)
  wrap.addEventListener('pointermove', onPointerMove)
  wrap.addEventListener('pointerup', onPointerUp)
  wrap.addEventListener('pointercancel', onPointerUp)

  function tick(now: number): void {
    if (!visible || !renderer || !scene || !camera) {
      rafId = 0
      return
    }
    const dt = lastFrame > 0 ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016
    lastFrame = now
    elapsed += dt
    if (!dragging) yaw += dt * 0.27
    if (proxy) {
      proxy.root.rotation.y = yaw
      proxy.rig.cape.animate(elapsed, 0)
      proxy.rig.regalia?.animate(elapsed)
      proxy.body.position.y = Math.sin(elapsed * 2.4) * 0.022
      if (proxy.rig.leftWing && proxy.rig.rightWing && proxy.rig.resonanceWings?.visible) {
        const flap = Math.sin(elapsed * 2.8) * 0.14
        proxy.rig.leftWing.rotation.y = 0.34 + flap
        proxy.rig.rightWing.rotation.y = -0.34 - flap
      }
      if (proxy.rig.orbiters) proxy.rig.orbiters.rotation.y = elapsed * 1.4
      if (proxy.rig.weaponHalo) proxy.rig.weaponHalo.rotation.y = elapsed * 2.2
      if (proxy.rig.transmogHalo?.visible) proxy.rig.transmogHalo.rotation.z = elapsed * 0.9
    }
    if (runeRing) runeRing.rotation.z = elapsed * 0.45
    renderer.render(scene, camera)
    rafId = requestAnimationFrame(tick)
  }

  return {
    element: wrap,
    sync(classId, equipment, totalGemRank, transmogId = 'default') {
      if (!ensureRenderer() || !scene) return
      if (currentClass !== classId || !proxy) {
        if (proxy) {
          scene.remove(proxy.root)
          disposeObject3D(proxy.root)
        }
        proxy = createPlayer(classId)
        currentClass = classId
        scene.add(proxy.root)
      }
      syncEquipment(proxy, equipment)
      applyGemResonanceVisual(proxy, totalGemRank)
      applyHeroTransmogVisual(proxy, transmogId)
      camera?.position.set(0, 1.48, totalGemRank >= 9 ? 7.0 : totalGemRank > 0 ? 5.8 : 4.72)
      camera?.lookAt(0, 1.12, 0)
      if (visible && renderer && camera) renderer.render(scene, camera)
    },
    setVisible(nextVisible) {
      visible = nextVisible
      if (visible) {
        if (ensureRenderer() && rafId === 0) {
          lastFrame = 0
          rafId = requestAnimationFrame(tick)
        }
      } else if (rafId !== 0) {
        cancelAnimationFrame(rafId)
        rafId = 0
      }
    },
    destroy() {
      visible = false
      if (rafId !== 0) cancelAnimationFrame(rafId)
      wrap.removeEventListener('pointerdown', onPointerDown)
      wrap.removeEventListener('pointermove', onPointerMove)
      wrap.removeEventListener('pointerup', onPointerUp)
      wrap.removeEventListener('pointercancel', onPointerUp)
      if (scene) disposeObject3D(scene)
      renderer?.dispose()
      renderer = null
    },
  }
}
