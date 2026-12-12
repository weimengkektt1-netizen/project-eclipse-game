import {
  ACESFilmicToneMapping,
  BufferGeometry,
  LineSegments,
  Material,
  Mesh,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three'
import { createEnvironment } from './createEnvironment'
import { createPlayer } from './createPlayer'
import { KeyboardInput } from './input'
import { ARENA_WORLD } from './world'
import { TouchControls } from './touchControls'
import { createGameState, getPlayerEntity } from './simulation/gameState'
import { updatePlayerMovement } from './simulation/playerMovement'
import type {
  EntityId,
  GameActionInput,
  GameActionSlot,
  GameMode,
  SkillActionSlot,
} from './simulation/types'

interface DebugState {
  fps: number
  gameMode: GameMode
  playerId: EntityId
  playerClass: 'barbarian'
  health: { current: number; maximum: number }
  resource: { kind: 'rage'; current: number; maximum: number }
  position: { x: number; y: number; z: number }
  cameraPosition: { x: number; y: number; z: number }
  playerScreen: { x: number; y: number }
  movementSpeed: number
  heldKeys: string[]
  heldActions: GameActionSlot[]
  touchMovement: { x: number; forward: number }
  actionInput: {
    attack: boolean
    dodge: boolean
    skill1: boolean
    skill2: boolean
    skill3: boolean
    skill4: boolean
  }
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
  webgl: string
}

interface EclipseDebugApi {
  step(frames?: number, deltaSeconds?: number): void
  press(...codes: string[]): void
  release(...codes: string[]): void
  teleport(x: number, z: number): void
  state(): DebugState
}

declare global {
  interface Window {
    __eclipseDebug?: EclipseDebugApi
  }
}

const MAX_DELTA = 0.05
const RENDER_PIXEL_RATIO = 0.85
const BASE_CAMERA_FOV = 44
const BASE_CAMERA_ASPECT = 16 / 9
const MAX_CAMERA_FOV = 58
const GAME_ACTION_SLOTS: readonly GameActionSlot[] = [
  'attack',
  'dodge',
  'skill1',
  'skill2',
  'skill3',
  'skill4',
]

export interface RunningGame {
  dispose(): void
  getActionInput(): Readonly<GameActionInput>
  setSkillCooldown(slot: SkillActionSlot, remainingFraction: number): void
}

function mergeActionInputs(
  output: GameActionInput,
  keyboard: Readonly<GameActionInput>,
  touch: Readonly<GameActionInput>,
): void {
  for (const action of GAME_ACTION_SLOTS) {
    output[action] = keyboard[action] || touch[action]
  }
}

export function createGame(root: HTMLElement): RunningGame {
  document.title = 'PROJECT ECLIPSE | Stage 03'

  const shell = document.createElement('main')
  shell.className = 'game-shell'

  const canvas = document.createElement('canvas')
  canvas.className = 'game-canvas'
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', 'PROJECT ECLIPSE ruined arena. Click here to focus keyboard movement.')
  canvas.setAttribute('role', 'application')
  shell.append(canvas)

  const brand = document.createElement('header')
  brand.className = 'brand'
  brand.innerHTML = `
    <div class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></div>
    <div>
      <div class="brand-title">PROJECT <strong>ECLIPSE</strong></div>
      <div class="brand-subtitle">A DARK FANTASY ACTION RPG</div>
    </div>
    <div class="stage-label"><span class="stage-dot"></span> STAGE 03 / BARBARIAN FOUNDATION</div>
  `
  shell.append(brand)

  const debugPanel = document.createElement('section')
  debugPanel.className = 'debug-panel'
  debugPanel.setAttribute('aria-label', 'Performance and player debug information')
  debugPanel.innerHTML = `
    <div class="panel-heading">
      <span class="panel-kicker">LIVE TELEMETRY</span>
      <span class="panel-indicator">●</span>
    </div>
    <div class="debug-metrics">
      <div class="metric metric-fps"><span>FRAME RATE</span><strong data-fps>--</strong></div>
      <div class="metric metric-position"><span>PLAYER XYZ</span><strong data-position>0.0 / 0.0 / 0.0</strong></div>
      <div class="metric metric-entity"><span>ENTITY / CLASS</span><strong data-entity>1 / BARBARIAN</strong></div>
      <div class="metric metric-status"><span>HP / RAGE</span><strong data-status>100 / 0</strong></div>
      <div class="metric metric-speed"><span>MOVE SPEED</span><strong data-speed>0.00 m/s</strong></div>
      <div class="metric metric-render"><span>DRAW / TRI</span><strong data-render>0 / 0</strong></div>
      <div class="metric metric-webgl"><span>RENDERER</span><strong data-webgl>WebGL</strong></div>
    </div>
    <div class="panel-footnote">WASD INPUT <span data-held>NONE</span></div>
    <div class="panel-footnote">ACTION INPUT <span data-actions>NONE</span></div>
  `
  shell.append(debugPanel)

  const location = document.createElement('div')
  location.className = 'location-label'
  location.innerHTML = `
    <span class="location-rule"></span>
    <div>
      <strong>THE GLOAM SANCTUM</strong>
      <span>RUINED ARENA / PLAYABLE WORLD</span>
    </div>
  `
  shell.append(location)

  const controls = document.createElement('div')
  controls.className = 'controls-hint'
  controls.innerHTML = `
    <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> MOVE</span>
    <span><kbd>SHIFT</kbd> SPRINT</span>
    <span><kbd>SPACE</kbd> DODGE INPUT</span>
    <span>CLICK SCENE TO FOCUS</span>
  `
  shell.append(controls)

  root.replaceChildren(shell)

  const fpsValue = debugPanel.querySelector<HTMLElement>('[data-fps]')
  const positionValue = debugPanel.querySelector<HTMLElement>('[data-position]')
  const entityValue = debugPanel.querySelector<HTMLElement>('[data-entity]')
  const statusValue = debugPanel.querySelector<HTMLElement>('[data-status]')
  const speedValue = debugPanel.querySelector<HTMLElement>('[data-speed]')
  const renderValue = debugPanel.querySelector<HTMLElement>('[data-render]')
  const webglValue = debugPanel.querySelector<HTMLElement>('[data-webgl]')
  const heldValue = debugPanel.querySelector<HTMLElement>('[data-held]')
  const actionValue = debugPanel.querySelector<HTMLElement>('[data-actions]')

  if (
    !fpsValue
    || !positionValue
    || !entityValue
    || !statusValue
    || !speedValue
    || !renderValue
    || !webglValue
    || !heldValue
    || !actionValue
  ) {
    throw new Error('The performance panel is missing a required field.')
  }

  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, RENDER_PIXEL_RATIO))
  renderer.setSize(window.innerWidth, window.innerHeight, false)
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.shadowMap.enabled = false

  const scene = new Scene()
  createEnvironment(scene, ARENA_WORLD)

  const gameState = createGameState()
  const playerEntity = getPlayerEntity(gameState)
  const player = createPlayer()
  scene.add(player.root)
  const syncPlayerPresentation = (): void => {
    const transform = playerEntity.components.transform
    player.root.position.set(
      transform.position.x,
      transform.position.y,
      transform.position.z,
    )
    player.root.rotation.y = transform.rotationY
  }
  syncPlayerPresentation()

  const camera = new PerspectiveCamera(
    BASE_CAMERA_FOV,
    window.innerWidth / window.innerHeight,
    0.1,
    120,
  )
  const updateCameraProjection = (width: number, height: number): void => {
    const aspect = width / height
    const baseHalfFov = BASE_CAMERA_FOV * Math.PI / 360
    const responsiveFov = 2 * Math.atan(
      Math.tan(baseHalfFov) * BASE_CAMERA_ASPECT / aspect,
    ) * 180 / Math.PI

    camera.aspect = aspect
    camera.fov = Math.min(MAX_CAMERA_FOV, Math.max(BASE_CAMERA_FOV, responsiveFov))
    camera.updateProjectionMatrix()
  }
  updateCameraProjection(window.innerWidth, window.innerHeight)

  const cameraOffset = new Vector3(7, 12.5, 11.5)
  const playerFocusOffset = new Vector3(0, 0.92, 0)
  const cameraTarget = new Vector3()
  const desiredCameraPosition = new Vector3()
  const cameraForward = new Vector3()
  const cameraRight = new Vector3()
  const movementBasis = {
    rightX: 0,
    rightZ: 0,
    forwardX: 0,
    forwardZ: 0,
  }
  const movementDirection = { x: 0, z: 0 }
  camera.position.copy(player.root.position).add(cameraOffset)
  cameraTarget.copy(player.root.position).add(new Vector3(0, 0.9, 0))
  camera.lookAt(cameraTarget)
  camera.updateMatrixWorld()

  const input = new KeyboardInput(canvas)
  const touchControls = new TouchControls(shell)
  const combinedActions: GameActionInput = {
    attack: false,
    dodge: false,
    skill1: false,
    skill2: false,
    skill3: false,
    skill4: false,
  }
  const webglContext = renderer.getContext()
  const rendererInfo = webglContext.getExtension('WEBGL_debug_renderer_info')
  const rendererName = rendererInfo
    ? webglContext.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL)
    : webglContext.getParameter(webglContext.RENDERER)
  const conciseRendererName = String(rendererName)
    .replace(/^ANGLE \([^,]+,\s*/, '')
    .replace(/\s+\(0x[0-9a-f]+\).*$/i, '')
  const webglInfo = `${renderer.capabilities.isWebGL2 ? 'WebGL 2' : 'WebGL'} / ${conciseRendererName.slice(0, 40)}`
  webglValue.textContent = webglInfo

  let animationFrame = 0
  let previousFrameTime = performance.now()
  let fpsWindowStart = previousFrameTime
  let fpsFrameCount = 0
  let currentFps = 0
  let currentSpeed = 0
  let elapsedTime = 0
  let lastPanelUpdate = 0
  let disposed = false

  const resize = (): void => {
    const width = Math.max(1, window.innerWidth)
    const height = Math.max(1, window.innerHeight)
    updateCameraProjection(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, RENDER_PIXEL_RATIO))
    renderer.setSize(width, height, false)
  }

  const resetTimingOnVisibilityChange = (): void => {
    const now = performance.now()
    previousFrameTime = now
    fpsWindowStart = now
    fpsFrameCount = 0
    currentFps = 0
  }

  const update = (deltaSeconds: number): void => {
    const delta = Math.min(Math.max(deltaSeconds, 0), MAX_DELTA)
    elapsedTime += delta

    const inputState = input.getMovement()
    const touchMovement = touchControls.getMovement()
    mergeActionInputs(combinedActions, input.getActionInput(), touchControls.getActionInput())
    camera.getWorldDirection(cameraForward)
    cameraForward.y = 0
    cameraForward.normalize()
    cameraRight.setFromMatrixColumn(camera.matrixWorld, 0)
    cameraRight.y = 0
    cameraRight.normalize()

    movementBasis.rightX = cameraRight.x
    movementBasis.rightZ = cameraRight.z
    movementBasis.forwardX = cameraForward.x
    movementBasis.forwardZ = cameraForward.z
    currentSpeed = updatePlayerMovement(
      gameState.mode,
      playerEntity,
      inputState,
      touchMovement,
      movementBasis,
      delta,
      ARENA_WORLD,
      movementDirection,
    )
    const hasMovement = currentSpeed > 0
    syncPlayerPresentation()

    player.body.position.y = hasMovement ? 0.025 + Math.sin(elapsedTime * 11) * 0.018 : 0

    cameraTarget.copy(player.root.position).add(playerFocusOffset)
    desiredCameraPosition.copy(player.root.position).add(cameraOffset)
    const followBlend = 1 - Math.exp(-5.5 * delta)
    camera.position.lerp(desiredCameraPosition, followBlend)
    camera.lookAt(cameraTarget)
  }

  const updatePanel = (now: number): void => {
    if (now - lastPanelUpdate < 180) return
    lastPanelUpdate = now

    const position = playerEntity.components.transform.position
    fpsValue.textContent = currentFps > 0 ? `${currentFps.toFixed(0)} FPS` : 'WARMING'
    positionValue.textContent = `${position.x.toFixed(1)} / ${position.y.toFixed(1)} / ${position.z.toFixed(1)}`
    entityValue.textContent = `${playerEntity.id} / ${playerEntity.classId.toUpperCase()}`
    statusValue.textContent = `${playerEntity.components.health.current} / ${playerEntity.components.resource.current}`
    speedValue.textContent = `${currentSpeed.toFixed(2)} m/s`
    renderValue.textContent = `${renderer.info.render.calls} / ${renderer.info.render.triangles.toLocaleString()}`
    heldValue.textContent = input.getHeldCodes().join(' ') || 'NONE'
    actionValue.textContent = GAME_ACTION_SLOTS
      .filter((action) => combinedActions[action])
      .map((action) => action === 'attack' ? 'ATK' : action.toUpperCase())
      .join(' ') || 'NONE'
  }

  const render = (): void => {
    renderer.render(scene, camera)
  }

  const frame = (now: number): void => {
    if (disposed) return

    const delta = Math.min((now - previousFrameTime) / 1000, MAX_DELTA)
    previousFrameTime = now
    update(delta)
    render()

    fpsFrameCount += 1
    const fpsElapsed = now - fpsWindowStart
    if (fpsElapsed >= 500) {
      currentFps = (fpsFrameCount * 1000) / fpsElapsed
      fpsFrameCount = 0
      fpsWindowStart = now
    }
    updatePanel(now)
    animationFrame = window.requestAnimationFrame(frame)
  }

  const getDebugState = (): DebugState => {
    const playerScreenPosition = player.root.position.clone().add(new Vector3(0, 1, 0)).project(camera)
    const transform = playerEntity.components.transform
    return {
      fps: currentFps,
      gameMode: gameState.mode,
      playerId: playerEntity.id,
      playerClass: playerEntity.classId,
      health: { ...playerEntity.components.health },
      resource: { ...playerEntity.components.resource },
      position: {
        x: transform.position.x,
        y: transform.position.y,
        z: transform.position.z,
      },
      cameraPosition: {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
      },
      playerScreen: {
        x: playerScreenPosition.x,
        y: playerScreenPosition.y,
      },
      movementSpeed: currentSpeed,
      heldKeys: input.getHeldCodes(),
      heldActions: GAME_ACTION_SLOTS.filter((action) => combinedActions[action]),
      touchMovement: { ...touchControls.getMovement() },
      actionInput: { ...combinedActions },
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      webgl: webglInfo,
    }
  }

  const debugApi: EclipseDebugApi = {
    step(frames = 60, deltaSeconds = 1 / 60) {
      const count = Math.max(0, Math.min(600, Math.floor(frames)))
      const delta = Math.min(Math.max(deltaSeconds, 0), 1 / 30)
      for (let index = 0; index < count; index += 1) {
        update(delta)
        render()
      }
      updatePanel(performance.now())
    },
    press(...codes) {
      for (const code of codes) input.setDebugKey(code, true)
    },
    release(...codes) {
      for (const code of codes) input.setDebugKey(code, false)
    },
    teleport(x, z) {
      const transform = playerEntity.components.transform
      transform.position.x = x
      transform.position.y = 0.06
      transform.position.z = z
      syncPlayerPresentation()
      camera.position.copy(player.root.position).add(cameraOffset)
      cameraTarget.copy(player.root.position).add(new Vector3(0, 0.92, 0))
      camera.lookAt(cameraTarget)
      camera.updateMatrixWorld()
    },
    state: getDebugState,
  }

  if (import.meta.env.DEV) window.__eclipseDebug = debugApi

  window.addEventListener('resize', resize, { passive: true })
  document.addEventListener('visibilitychange', resetTimingOnVisibilityChange)
  render()
  animationFrame = window.requestAnimationFrame(frame)

  return {
    getActionInput() {
      return combinedActions
    },
    setSkillCooldown(slot, remainingFraction) {
      touchControls.setSkillCooldown(slot, remainingFraction)
    },
    dispose() {
      if (disposed) return
      disposed = true
      window.cancelAnimationFrame(animationFrame)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', resetTimingOnVisibilityChange)
      input.dispose()
      touchControls.dispose()

      if (window.__eclipseDebug === debugApi) delete window.__eclipseDebug

      const geometries = new Set<BufferGeometry>()
      const materials = new Set<Material>()
      scene.traverse((object) => {
        if (!(object instanceof Mesh) && !(object instanceof LineSegments)) return
        geometries.add(object.geometry)
        if (Array.isArray(object.material)) {
          for (const material of object.material) materials.add(material)
        } else {
          materials.add(object.material)
        }
      })

      for (const geometry of geometries) geometry.dispose()
      for (const material of materials) material.dispose()
      renderer.dispose()
      root.replaceChildren()
    },
  }
}
