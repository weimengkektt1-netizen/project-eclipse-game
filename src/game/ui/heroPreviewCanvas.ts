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
  refreshHeroGlbModel,
  syncEquipment,
  createPlayer,
} from '../createPlayer'
import type { PlayerProxy } from '../createPlayer'
import {
  clearCustomHeroGlbOverride,
  getCustomHeroGlbOverride,
  setCustomHeroGlbOverride,
} from '../visuals/glbLoader'
import {
  getWangLinHairMode,
  setWangLinHairMode,
  subscribeWangLinHairMode,
} from '../visuals/glbCharacterRuntime'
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

  // Live .GLB High-Poly Model Importer Bar (supports Tripo3D / Meshy / Mixamo / Blender exports directly!)
  const glbBar = document.createElement('div')
  glbBar.className = 'hero-glb-toolbar'
  const glbInput = document.createElement('input')
  glbInput.type = 'file'
  glbInput.accept = '.glb,.gltf'
  glbInput.hidden = true

  const glbImportBtn = document.createElement('button')
  glbImportBtn.type = 'button'
  glbImportBtn.className = 'hero-glb-btn'
  glbImportBtn.textContent = '导入 .GLB 高模'

  const hairToggleBtn = document.createElement('button')
  hairToggleBtn.type = 'button'
  hairToggleBtn.className = 'hero-glb-btn'
  hairToggleBtn.dataset.hairToggle = 'true'
  const syncHairToggleLabel = (): void => {
    const mode = getWangLinHairMode()
    const isWhite = mode === 'white'
    hairToggleBtn.textContent = isWhite ? '✦ 白发王林' : '✦ 切换白发'
    hairToggleBtn.classList.toggle('is-hair-white', isWhite)
    hairToggleBtn.title = isWhite ? '点击还原墨发本尊' : '一键切换《仙逆》银白长发造型'
  }
  syncHairToggleLabel()
  const unsubscribeHairBtn = subscribeWangLinHairMode(syncHairToggleLabel)

  const glbResetBtn = document.createElement('button')
  glbResetBtn.type = 'button'
  glbResetBtn.className = 'hero-glb-btn is-reset'
  glbResetBtn.textContent = '还原'
  glbResetBtn.hidden = true

  const glbStatus = document.createElement('span')
  glbStatus.className = 'hero-glb-status'
  glbStatus.hidden = true

  glbBar.append(glbInput, hairToggleBtn, glbImportBtn, glbResetBtn, glbStatus)
  wrap.appendChild(glbBar)

  const syncGlbToolbar = (label: string | null, clipCount = 0): void => {
    const hasCustom = Boolean(currentClass && getCustomHeroGlbOverride(currentClass))
    glbResetBtn.hidden = !hasCustom
    if (hasCustom && label) {
      glbStatus.hidden = false
      glbStatus.textContent = clipCount > 0 ? `${label} (${clipCount}动作)` : `${label}`
    } else {
      glbStatus.hidden = true
      glbStatus.textContent = ''
    }
  }

  glbImportBtn.addEventListener('click', (e) => {
    e.stopPropagation()
    glbInput.value = ''
    glbInput.click()
  })
  glbImportBtn.addEventListener('pointerdown', (e) => e.stopPropagation())
  hairToggleBtn.addEventListener('pointerdown', (e) => e.stopPropagation())
  hairToggleBtn.addEventListener('click', (e) => {
    e.stopPropagation()
    const next = getWangLinHairMode() === 'white' ? 'ink' : 'white'
    setWangLinHairMode(next)
  })
  glbResetBtn.addEventListener('pointerdown', (e) => e.stopPropagation())
  glbResetBtn.addEventListener('click', (e) => {
    e.stopPropagation()
    if (!currentClass) return
    clearCustomHeroGlbOverride(currentClass)
    syncGlbToolbar(null, 0)
  })
  glbInput.addEventListener('change', async () => {
    const file = glbInput.files?.[0]
    if (!file || !currentClass) return
    glbStatus.hidden = false
    glbStatus.textContent = '载入中...'
    try {
      const buffer = await file.arrayBuffer()
      setCustomHeroGlbOverride(currentClass, file.name, buffer)
      if (proxy) {
        const ctrl = await refreshHeroGlbModel(proxy)
        syncGlbToolbar(ctrl ? file.name : 'GLB 解析失败', ctrl?.clipCount ?? 0)
      }
    } catch {
      syncGlbToolbar('GLB 读取失败', 0)
    }
  })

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
      camera = new PerspectiveCamera(32, 220 / 260, 0.1, 20)
      camera.position.set(0, 1.5, 4.7)
      camera.lookAt(0, 1.15, 0)

      scene.add(new HemisphereLight(0xe4eeff, 0x161926, 1.2))
      const key = new DirectionalLight(0xfff0dc, 1.85)
      key.position.set(2.0, 3.8, 3.8)
      scene.add(key)

      const rim = new PointLight(0x74b2ff, 6.5, 8.5, 1.6)
      rim.position.set(-1.8, 2.2, -1.6)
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
      if (proxy.rig.glbController) {
        proxy.rig.glbController.update(dt, 'idle', 0, {
          elapsedTime: elapsed,
          speedFactor: 0,
          classId: currentClass ?? 'barbarian',
        })
      } else {
        proxy.rig.cape.animate(elapsed, 0)
        proxy.rig.flowingHair?.animate(elapsed, 0)
        proxy.rig.regalia?.animate(elapsed)
        proxy.body.position.y = Math.sin(elapsed * 2.4) * 0.022
      }
      if (proxy.rig.leftWing && proxy.rig.rightWing && proxy.rig.resonanceWings?.visible) {
        const flap = Math.sin(elapsed * 2.8) * 0.14
        proxy.rig.leftWing.rotation.y = 0.34 + flap
        proxy.rig.rightWing.rotation.y = -0.34 - flap
      }
      if (proxy.rig.orbiters) proxy.rig.orbiters.rotation.y = elapsed * 1.4
      if (proxy.rig.weaponHalo) proxy.rig.weaponHalo.rotation.y = elapsed * 2.2
      if (proxy.rig.transmogHalo?.visible) proxy.rig.transmogHalo.rotation.z = elapsed * 0.9
      if (proxy.rig.glbCustomAmulet) {
        proxy.rig.glbCustomAmulet.rotation.y = elapsed * 1.85
        proxy.rig.glbCustomAmulet.position.y = Math.sin(elapsed * 2.7) * 0.045
      }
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
          proxy.rig.glbUnsubscribe?.()
          proxy.rig.glbController?.dispose()
          scene.remove(proxy.root)
          disposeObject3D(proxy.root)
        }
        proxy = createPlayer(classId)
        if (proxy.rig.companionWisp) proxy.rig.companionWisp.visible = false
        if (proxy.rig.heroLight) proxy.rig.heroLight.intensity = 0.8
        currentClass = classId
        scene.add(proxy.root)
        void refreshHeroGlbModel(proxy, (ctrl, label) => {
          syncGlbToolbar(label, ctrl?.clipCount ?? 0)
        })
      }
      syncEquipment(proxy, equipment)
      applyGemResonanceVisual(proxy, totalGemRank)
      applyHeroTransmogVisual(proxy, transmogId)
      camera?.position.set(0, 1.5, totalGemRank >= 9 ? 7.0 : totalGemRank > 0 ? 5.8 : 4.7)
      camera?.lookAt(0, 1.15, 0)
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
      unsubscribeHairBtn()
      if (proxy) {
        proxy.rig.glbUnsubscribe?.()
        proxy.rig.glbController?.dispose()
      }
      if (scene) disposeObject3D(scene)
      renderer?.dispose()
      renderer = null
    },
  }
}
