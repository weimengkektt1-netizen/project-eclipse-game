import {
  ACESFilmicToneMapping,
  BufferGeometry,
  InstancedMesh,
  LineSegments,
  Material,
  Mesh,
  Object3D,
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
import { createGameState, getPlayerEntity, resetGameState } from './simulation/gameState'
import { getClassDefinition } from './simulation/classes'
import { CombatSystem } from './combat/combatSystem'
import { getAttackTuning } from './combat/attackSystem'
import { getDodgeCooldownSeconds } from './combat/dodgeSystem'
import { applyDamage } from './combat/damageSystem'
import { DamageNumberPool } from './combat/damageNumberPool'
import { EffectPresentation } from './combat/createEffectPresentation'
import {
  createEnemyPresentation,
  updateEnemyPresentation,
} from './combat/createEnemyPresentation'
import type { EnemyPresentation } from './combat/createEnemyPresentation'
import { createBossPresentation, updateBossPresentation } from './combat/createBossPresentation'
import type { BossPresentation } from './combat/createBossPresentation'
import type { CombatEvent } from './combat/types'
import { createDungeonState, resetDungeonState } from './dungeon/dungeonState'
import { updateDungeonFlow } from './dungeon/dungeonFlow'
import { createDungeonWorld } from './dungeon/dungeonWorld'
import {
  createDungeonPresentation,
  resetDungeonPresentation,
  updateDungeonPresentation,
} from './dungeon/createDungeonPresentation'
import type { DungeonPresentation } from './dungeon/createDungeonPresentation'
import { createDungeonHud } from './dungeon/createDungeonHud'
import type { DungeonHud } from './dungeon/createDungeonHud'
import { DropPresentation } from './loot/createDropPresentation'
import { INVENTORY_CAPACITY, equipItem, removeItem, unequipItem } from './loot/inventory'
import { rollItem } from './loot/lootTable'
import type { EquipmentSlot, ItemRarity } from './loot/items'
import { createSeededRandom, mathRandomSource } from './loot/random'
import type { RandomSource } from './loot/random'
import { getXpProgress, grantXp } from './progression/progression'
import {
  createRewardState,
  resetRewardState,
  spawnDrop,
  updateRewards,
} from './progression/rewardSystem'
import type { RewardEvent } from './progression/rewardSystem'
import { applyDerivedStats, computeDerivedStats } from './progression/stats'
import type { DerivedStats } from './progression/stats'
import {
  allocateItemId,
  checkpointForPhase,
  createRosterState,
  getActiveCharacter,
  recordCheckpoint,
} from './profile/profile'
import type { CharacterProfile, RosterState } from './profile/profile'
import { createSaveScheduler } from './persistence/saveScheduler'
import type { SaveReason } from './persistence/saveScheduler'
import type { LoadResult, SaveRepository } from './persistence/saveRepository'
import { createNotifications } from './ui/notifications'
import type { NotificationTone } from './ui/notifications'
import { createInventoryPanel } from './ui/inventoryPanel'
import { createClassSelectPanel } from './ui/classSelectPanel'
import { createRunResultOverlay } from './ui/runResultOverlay'
import type {
  EntityId,
  GameActionInput,
  GameActionSlot,
  EnemyType,
  GameMode,
  PlayerClassId,
  ResourceKind,
  SkillActionSlot,
} from './simulation/types'

interface DebugState {
  fps: number
  gameMode: GameMode
  playerId: EntityId
  playerClass: PlayerClassId
  health: { current: number; maximum: number }
  resource: { kind: ResourceKind; current: number; maximum: number }
  position: { x: number; y: number; z: number }
  cameraPosition: { x: number; y: number; z: number }
  playerScreen: { x: number; y: number }
  movementSpeed: number
  heldKeys: string[]
  heldActions: GameActionSlot[]
  touchMovement: { x: number; forward: number }
  lastTouchMovement: { x: number; forward: number }
  actionInput: {
    attack: boolean
    dodge: boolean
    skill1: boolean
    skill2: boolean
    skill3: boolean
    skill4: boolean
  }
  combat: {
    attackPhase: string
    comboStage: number
    attackCooldown: number
    comboWindow: number
    dodgeActive: boolean
    dodgeCooldown: number
    invulnerability: number
    dodgeDirection: { x: number; z: number }
    skill1Cooldown: number
    skill1Active: boolean
    projectilesCount: number
    areaEffectsCount: number
  }
  enemy: null | {
    id: EntityId
    type: EnemyType
    health: { current: number; maximum: number; isDead: boolean }
    position: { x: number; y: number; z: number }
    behavior: string
  }
  enemies: Array<{
    id: EntityId
    type: EnemyType
    health: { current: number; maximum: number; isDead: boolean }
    position: { x: number; y: number; z: number }
    state: string
    attackPhase: string
    attackCooldown: number
  }>
  boss: null | {
    id: EntityId
    health: { current: number; maximum: number; isDead: boolean }
    position: { x: number; y: number; z: number }
    state: string
    enraged: boolean
    attackType: string | null
    attackPhase: string
    returningHome: boolean
  }
  dungeon: {
    phase: string
    normalEnemiesDefeated: number
    normalEnemyTotal: number
    eliteDefeated: boolean
    bossDefeated: boolean
    openedGates: Record<string, boolean>
    exitReached: boolean
  }
  progression: {
    level: number
    xp: number
    xpInLevel: number
    xpRequired: number
  }
  stats: DerivedStats
  inventory: {
    count: number
    capacity: number
    items: CharacterProfile['inventory']['items']
    equipment: CharacterProfile['inventory']['equipment']
  }
  drops: Array<{
    id: number
    x: number
    z: number
    itemId: string
    name: string
    rarity: ItemRarity
    slot: EquipmentSlot
  }>
  profile: {
    clears: number
    defeats: number
    furthestCheckpoint: string
    showTelemetry: boolean
  }
  save: {
    backend: string
    unavailableReason: string | null
    loadStatus: string
    writes: number
    failures: number
    pending: boolean
    lastReason: SaveReason | null
    lastError: string | null
  }
  ui: {
    inventoryOpen: boolean
    classSelectOpen: boolean
    runResultVisible: boolean
  }
  roster: {
    selectedClass: PlayerClassId
    levels: Record<PlayerClassId, number>
  }
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
  webgl: string
}

interface EclipseDebugApi {
  step(frames?: number, deltaSeconds?: number): void
  setPaused(paused: boolean): void
  press(...codes: string[]): void
  release(...codes: string[]): void
  pressAction(slot: GameActionSlot): void
  damagePlayer(amount: number): number
  damageEntity(id: EntityId, amount: number): number
  teleport(x: number, z: number): void
  setSeed(seed: number): void
  grantXp(amount: number): void
  spawnDrop(rarity: ItemRarity, baseId?: string, x?: number, z?: number): string
  equip(id: string): boolean
  unequip(slot: EquipmentSlot): boolean
  discard(id: string): boolean
  toggleInventory(open?: boolean): void
  toggleClassSelect(open?: boolean): void
  switchClass(classId: PlayerClassId): void
  restartRun(): void
  newCharacter(): Promise<void>
  flushSave(): Promise<void>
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

export interface CreateGameOptions {
  repository?: SaveRepository
  initialLoad?: LoadResult
  random?: RandomSource
}

export interface RunningGame {
  dispose(): void
  getActionInput(): Readonly<GameActionInput>
  setSkillCooldown(slot: SkillActionSlot, remainingFraction: number): void
}

function disposeObject3D(root: Object3D): void {
  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  root.traverse((object) => {
    if (!(object instanceof Mesh) && !(object instanceof LineSegments)) return
    if (object instanceof InstancedMesh) object.dispose()
    geometries.add(object.geometry)
    if (Array.isArray(object.material)) {
      for (const material of object.material) materials.add(material)
    } else {
      materials.add(object.material)
    }
  })
  for (const geometry of geometries) geometry.dispose()
  for (const material of materials) material.dispose()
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

export function createGame(root: HTMLElement, options: CreateGameOptions = {}): RunningGame {
  document.title = 'PROJECT ECLIPSE | Stage 07'

  const repository = options.repository ?? null
  const initialLoad = options.initialLoad ?? null
  let roster: RosterState = initialLoad?.roster ?? createRosterState()
  let profile: CharacterProfile = getActiveCharacter(roster)
  let randomSource: RandomSource = options.random ?? mathRandomSource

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
    <div class="stage-label"><span class="stage-dot"></span> STAGE 07 / CLASSES</div>
  `
  shell.append(brand)

  const combatHud = document.createElement('section')
  combatHud.className = 'combat-hud'
  combatHud.setAttribute('aria-label', 'Player class, vitality, resource, and experience')
  combatHud.innerHTML = `
    <div class="combat-hud-heading"><span>LVL <em data-level-value>1</em> · <em data-class-label>BARBARIAN</em></span><strong data-health-value>100 / 100</strong></div>
    <div class="combat-health-track"><span data-health-fill></span></div>
    <div class="combat-hud-heading combat-resource-heading"><span data-resource-label>RAGE</span><strong data-resource-value>0 / 100</strong></div>
    <div class="combat-resource-track"><span data-resource-fill></span></div>
    <div class="combat-hud-heading combat-xp-heading"><span>EXPERIENCE</span><strong data-xp-value>0 / 100</strong></div>
    <div class="combat-xp-track"><span data-xp-fill></span></div>
    <button class="hud-skill-button" type="button" data-skill1-button aria-label="Cast Skill 1">
      <kbd>1</kbd>
      <span data-skill1-name>SUNDER CLEAVE</span>
      <strong data-skill1-meta>25 RAGE</strong>
      <span class="hud-skill-cooldown" data-skill1-fill aria-hidden="true"></span>
    </button>
    <div class="hud-action-row">
      <button class="hud-bag-button" type="button" data-bag-toggle aria-label="Open inventory">
        <span>BAG</span>
        <strong data-bag-count>0 / ${INVENTORY_CAPACITY}</strong>
        <kbd>I</kbd>
      </button>
      <button class="hud-class-button" type="button" data-class-toggle aria-label="Select hero class">
        <span>HERO</span>
        <kbd>C</kbd>
      </button>
    </div>
  `
  shell.append(combatHud)
  const dungeonHud: DungeonHud = createDungeonHud(shell)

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
      <span>ASHEN WARDEN DUNGEON</span>
    </div>
  `
  shell.append(location)

  const controls = document.createElement('div')
  controls.className = 'controls-hint'
  controls.innerHTML = `
    <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> MOVE</span>
    <span><kbd>SPACE</kbd> DODGE</span>
    <span><kbd>1</kbd> SKILL</span>
    <span><kbd>I</kbd> BAG</span>
    <span><kbd>C</kbd> HERO</span>
    <span>LEFT CLICK ATTACK</span>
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
  const levelValue = combatHud.querySelector<HTMLElement>('[data-level-value]')
  const classLabel = combatHud.querySelector<HTMLElement>('[data-class-label]')
  const healthValue = combatHud.querySelector<HTMLElement>('[data-health-value]')
  const healthFill = combatHud.querySelector<HTMLElement>('[data-health-fill]')
  const resourceLabel = combatHud.querySelector<HTMLElement>('[data-resource-label]')
  const resourceValue = combatHud.querySelector<HTMLElement>('[data-resource-value]')
  const resourceFill = combatHud.querySelector<HTMLElement>('[data-resource-fill]')
  const xpValue = combatHud.querySelector<HTMLElement>('[data-xp-value]')
  const xpFill = combatHud.querySelector<HTMLElement>('[data-xp-fill]')
  const skill1Button = combatHud.querySelector<HTMLButtonElement>('[data-skill1-button]')
  const skill1Name = combatHud.querySelector<HTMLElement>('[data-skill1-name]')
  const skill1Meta = combatHud.querySelector<HTMLElement>('[data-skill1-meta]')
  const skill1Fill = combatHud.querySelector<HTMLElement>('[data-skill1-fill]')
  const bagToggle = combatHud.querySelector<HTMLButtonElement>('[data-bag-toggle]')
  const bagCount = combatHud.querySelector<HTMLElement>('[data-bag-count]')
  const classToggle = combatHud.querySelector<HTMLButtonElement>('[data-class-toggle]')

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
    || !levelValue
    || !classLabel
    || !healthValue
    || !healthFill
    || !resourceLabel
    || !resourceValue
    || !resourceFill
    || !xpValue
    || !xpFill
    || !skill1Button
    || !skill1Name
    || !skill1Meta
    || !skill1Fill
    || !bagToggle
    || !bagCount
    || !classToggle
  ) {
    throw new Error('The performance panel is missing a required field.')
  }

  debugPanel.hidden = !roster.settings.showTelemetry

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

  const gameState = createGameState(roster.selectedClass)
  let playerEntity = getPlayerEntity(gameState)
  let derivedStats: DerivedStats = computeDerivedStats(
    profile.progression.level,
    profile.inventory.equipment,
    roster.selectedClass,
  )
  applyDerivedStats(playerEntity, derivedStats, true)

  const dungeonState = createDungeonState()
  const dungeonWorld = createDungeonWorld(ARENA_WORLD)
  const dungeonPresentation: DungeonPresentation = createDungeonPresentation(scene)
  const rewardState = createRewardState()
  const dropPresentation = new DropPresentation(scene)
  const effectPresentation = new EffectPresentation(scene)
  let player = createPlayer(roster.selectedClass)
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
  const rebuildPlayerPresentation = (classId: PlayerClassId): void => {
    scene.remove(player.root)
    disposeObject3D(player.root)
    player = createPlayer(classId)
    scene.add(player.root)
    syncPlayerPresentation()
  }
  syncPlayerPresentation()

  const enemyPresentations = new Map<EntityId, EnemyPresentation>()
  let bossPresentation: BossPresentation | null = null
  const damageNumbers = new DamageNumberPool(scene)
  const combatSystem = new CombatSystem(dungeonWorld.collisionWorld)

  const notifications = createNotifications(shell)
  let runXpGained = 0
  let runItemsFound = 0
  let runLevelsGained = 0
  let runEnded = false
  let pausedByInventory = false

  const formatSaveStatus = (): string => {
    if (!repository) return 'SAVE · SESSION ONLY'
    if (repository.kind === 'memory') return 'SAVE · MEMORY FALLBACK'
    const stats = saveScheduler?.getStats()
    if (stats?.lastError) return `SAVE · ERROR (${stats.lastError})`
    if (stats?.pending) return 'SAVE · SAVING…'
    if (stats?.lastSavedAt) return `SAVE · LOCAL (${stats.lastSavedAt.slice(11, 19)} UTC)`
    return initialLoad?.status === 'loaded' || initialLoad?.status === 'migrated'
      ? 'SAVE · RESTORED'
      : 'SAVE · INDEXEDDB READY'
  }

  const refreshInventoryPanel = (): void => {
    inventoryPanel.render({
      profile,
      stats: derivedStats,
      saveStatus: formatSaveStatus(),
    })
  }

  const syncDerivedStats = (healToFull = false): void => {
    derivedStats = computeDerivedStats(
      profile.progression.level,
      profile.inventory.equipment,
      roster.selectedClass,
    )
    applyDerivedStats(playerEntity, derivedStats, healToFull)
  }

  const saveScheduler = repository
    ? createSaveScheduler(
      repository,
      () => roster,
      () => refreshInventoryPanel(),
    )
    : null

  const requestSave = (reason: SaveReason): void => {
    saveScheduler?.request(reason)
    refreshInventoryPanel()
  }

  const flushSave = async (): Promise<void> => {
    if (saveScheduler) await saveScheduler.flush()
  }

  const clearHostilePresentations = (): void => {
    for (const presentation of enemyPresentations.values()) {
      scene.remove(presentation.root)
      disposeObject3D(presentation.root)
    }
    enemyPresentations.clear()
    if (bossPresentation) {
      scene.remove(bossPresentation.root)
      disposeObject3D(bossPresentation.root)
      bossPresentation = null
    }
  }

  const handleCombatEvent = (event: CombatEvent): void => {
    if (event.type !== 'attackHit' && event.type !== 'playerDamaged') return
    const target = gameState.entities.get(event.targetId)
    if (!target) return
    damageNumbers.spawn(
      target.components.transform.position,
      event.amount,
      event.type === 'attackHit' && event.isHeavy,
      event.type === 'playerDamaged',
    )
  }

  const handleRewardEvent = (event: RewardEvent): void => {
    switch (event.type) {
      case 'xpGained':
        runXpGained += event.amount
        if (event.amount > 0) requestSave('checkpoint')
        return
      case 'levelUp':
        runLevelsGained += event.level - event.previousLevel
        syncDerivedStats(true)
        notifications.notify(
          `LEVEL ${event.level}`,
          'level',
          `Vitality ${derivedStats.maxHealth} · Damage +${derivedStats.damagePercent}%`,
        )
        requestSave('levelUp')
        return
      case 'lootDropped':
        if (event.drop.item.rarity === 'rare') {
          notifications.notify('RARE DROP', 'rare', event.drop.item.name)
        }
        return
      case 'itemPickedUp':
        runItemsFound += 1
        notifications.notify(
          'ITEM ACQUIRED',
          event.item.rarity as NotificationTone,
          event.item.name,
        )
        requestSave('pickup')
        return
      case 'inventoryFull':
        notifications.notify(
          'INVENTORY FULL',
          'warning',
          `${event.item.name} left on ground`,
        )
        return
    }
  }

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
  camera.position.copy(player.root.position).add(cameraOffset)
  cameraTarget.copy(player.root.position).add(new Vector3(0, 0.9, 0))
  camera.lookAt(cameraTarget)
  camera.updateMatrixWorld()

  const input = new KeyboardInput(canvas)
  const touchControls = new TouchControls(shell)

  const restartRun = (): void => {
    inventoryPanel.close()
    classSelectPanel.close()
    runResultOverlay.hide()
    clearHostilePresentations()
    playerEntity = resetGameState(gameState, roster.selectedClass)
    syncDerivedStats(true)
    resetDungeonState(dungeonState)
    dungeonWorld.closeAllGates()
    resetDungeonPresentation(dungeonPresentation)
    combatSystem.reset()
    resetRewardState(rewardState)
    dropPresentation.clear()
    effectPresentation.clear()
    damageNumbers.clear()
    runXpGained = 0
    runItemsFound = 0
    runLevelsGained = 0
    runEnded = false
    pausedByInventory = false
    currentSpeed = 0
    input.clear()
    touchControls.clear()
    syncPlayerPresentation()
    syncCombatPresentation(0)
    camera.position.copy(player.root.position).add(cameraOffset)
    cameraTarget.copy(player.root.position).add(playerFocusOffset)
    camera.lookAt(cameraTarget)
    camera.updateMatrixWorld()
    lastPanelUpdate = 0
    updatePanel(performance.now())
    canvas.focus({ preventScroll: true })
  }

  const switchClass = (nextClass: PlayerClassId): void => {
    if (nextClass === roster.selectedClass && !runResultOverlay.isVisible) return
    roster.selectedClass = nextClass
    profile = getActiveCharacter(roster)
    rebuildPlayerPresentation(nextClass)
    restartRun()
    requestSave('classSwitch')
    void flushSave()
    const def = getClassDefinition(nextClass)
    notifications.notify('HERO SELECTED', 'info', `${def.name} · Level ${profile.progression.level}`)
  }

  const startNewCharacter = async (): Promise<void> => {
    saveScheduler?.cancelPending()
    await flushSave()
    if (repository) await repository.clear()
    roster = createRosterState()
    profile = getActiveCharacter(roster)
    debugPanel.hidden = !roster.settings.showTelemetry
    rebuildPlayerPresentation(roster.selectedClass)
    restartRun()
    notifications.notify('NEW CHARACTER', 'info', 'Local save cleared · Level 1 Barbarian')
  }

  const syncModalPause = (): void => {
    const modalOpen = inventoryPanel.isOpen || classSelectPanel.isOpen
    if (modalOpen) {
      input.clear()
      touchControls.clear()
      if (gameState.mode === 'playing') {
        gameState.mode = 'paused'
        pausedByInventory = true
      }
    } else {
      if (pausedByInventory && gameState.mode === 'paused') {
        gameState.mode = 'playing'
      }
      pausedByInventory = false
      canvas.focus({ preventScroll: true })
    }
  }

  const classSelectPanel = createClassSelectPanel(shell, {
    onSelectClass: switchClass,
    onOpenChange(open) {
      if (open) {
        if (inventoryPanel.isOpen) inventoryPanel.close()
        classSelectPanel.render(roster)
      }
      syncModalPause()
    },
  })

  const inventoryPanel = createInventoryPanel(shell, {
    onEquip(id) {
      const result = equipItem(profile.inventory, id)
      if (!result.ok) return
      syncDerivedStats(false)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onUnequip(slot) {
      const result = unequipItem(profile.inventory, slot)
      if (!result.ok) {
        if (result.reason === 'full') notifications.notify('INVENTORY FULL', 'warning', 'Discard an item to unequip')
        return
      }
      syncDerivedStats(false)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onDiscard(id) {
      if (!removeItem(profile.inventory, id)) return
      requestSave('discard')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onToggleTelemetry(show) {
      roster.settings.showTelemetry = show
      for (const char of Object.values(roster.characters)) char.settings.showTelemetry = show
      debugPanel.hidden = !show
      requestSave('settings')
    },
    onNewCharacter() {
      void startNewCharacter()
    },
    onOpenChange(open) {
      if (open) {
        if (classSelectPanel.isOpen) classSelectPanel.close()
        refreshInventoryPanel()
      }
      syncModalPause()
    },
  })

  const runResultOverlay = createRunResultOverlay(
    shell,
    restartRun,
    () => {
      runResultOverlay.hide()
      classSelectPanel.open()
    },
  )

  const handleBagToggle = (): void => {
    if (runResultOverlay.isVisible) return
    inventoryPanel.toggle()
  }
  const handleClassToggle = (): void => {
    if (runResultOverlay.isVisible) return
    classSelectPanel.toggle()
  }
  const handleSkill1Click = (): void => {
    if (gameState.mode !== 'playing') return
    debugActionPresses.skill1 = true
  }
  bagToggle.addEventListener('click', handleBagToggle)
  classToggle.addEventListener('click', handleClassToggle)
  skill1Button.addEventListener('click', handleSkill1Click)

  const handleShortcutKeyDown = (event: KeyboardEvent): void => {
    if (event.isComposing || event.metaKey || event.altKey || event.ctrlKey || event.repeat) return
    if (event.code === 'KeyI') {
      if (runResultOverlay.isVisible) return
      event.preventDefault()
      inventoryPanel.toggle()
    } else if (event.code === 'KeyC') {
      if (runResultOverlay.isVisible) return
      event.preventDefault()
      classSelectPanel.toggle()
    } else if (event.code === 'Escape') {
      if (inventoryPanel.isOpen) {
        event.preventDefault()
        inventoryPanel.close()
      } else if (classSelectPanel.isOpen) {
        event.preventDefault()
        classSelectPanel.close()
      }
    } else if (event.code === 'KeyR' && runResultOverlay.isVisible) {
      event.preventDefault()
      restartRun()
    }
  }
  window.addEventListener('keydown', handleShortcutKeyDown)

  const initialClassName = getClassDefinition(profile.classId).name
  if (initialLoad?.status === 'loaded') {
    notifications.notify('SAVE RESTORED', 'info', `Level ${profile.progression.level} ${initialClassName}`)
  } else if (initialLoad?.status === 'migrated') {
    notifications.notify(
      'SAVE MIGRATED',
      'info',
      `Level ${profile.progression.level} ${initialClassName} (${initialLoad.detail ?? 'updated'})`,
    )
  } else if (initialLoad?.status === 'corrupt') {
    notifications.notify('CORRUPT SAVE RESET', 'warning', 'Unreadable save backed up locally')
  }
  if (repository?.kind === 'memory') {
    notifications.notify(
      'MEMORY STORAGE ONLY',
      'warning',
      repository.unavailableReason ?? 'Progress will not persist across reloads',
    )
  }
  const combinedActions: GameActionInput = {
    attack: false,
    dodge: false,
    skill1: false,
    skill2: false,
    skill3: false,
    skill4: false,
  }
  const debugActionPresses: GameActionInput = {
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
  let debugPaused = false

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

  const syncCombatPresentation = (deltaSeconds: number): void => {
    const combat = playerEntity.combat
    const attack = combat.basicAttack
    const stage = attack.comboStage === 0 ? 1 : attack.comboStage
    const tuning = getAttackTuning(stage, playerEntity.classId)
    const direction = stage === 2 ? -1 : 1
    const strength = stage === 3 ? 1.28 : 0.92

    if (playerEntity.classId === 'barbarian') {
      if (combat.skill1.activeTimer > 0) {
        player.weapon.rotation.z = Math.sin((combat.skill1.activeTimer / 0.28) * Math.PI) * 1.6
      } else if (attack.phase === 'windup') {
        const progress = Math.min(1, attack.phaseElapsed / tuning.windup)
        player.weapon.rotation.z = -direction * strength * progress
      } else if (attack.phase === 'active') {
        const progress = Math.min(1, attack.phaseElapsed / tuning.active)
        player.weapon.rotation.z = direction * strength * (progress * 2 - 1)
      } else if (attack.phase === 'recovery') {
        const progress = Math.min(1, attack.phaseElapsed / tuning.recovery)
        player.weapon.rotation.z = direction * strength * (1 - progress)
      } else {
        player.weapon.rotation.z = 0
      }
    } else if (playerEntity.classId === 'wizard') {
      const castLift = combat.skill1.activeTimer > 0
        ? 0.55
        : attack.phase === 'windup'
          ? -0.25
          : attack.phase === 'active'
            ? 0.42
            : 0
      player.weapon.rotation.x = castLift
    } else {
      const recoil = combat.skill1.activeTimer > 0
        ? -0.18
        : attack.phase === 'active'
          ? -0.14
          : 0
      player.weapon.position.z = 0.28 + recoil
    }

    const dodge = combat.dodge
    const isDead = playerEntity.components.health.isDead
    const facingX = Math.sin(playerEntity.components.transform.rotationY)
    const facingZ = Math.cos(playerEntity.components.transform.rotationY)
    const lateralDodge = facingX * dodge.direction.z - facingZ * dodge.direction.x
    player.body.rotation.x = dodge.active ? -0.08 : 0
    player.body.rotation.z = dodge.active ? Math.max(-0.2, Math.min(0.2, lateralDodge * 0.2)) : 0
    const dodgeScale = dodge.active && !isDead ? 1.045 : 1
    player.root.scale.set(
      dodgeScale,
      isDead ? Math.max(0.05, 1 - combat.deathElapsed / 0.75) : dodgeScale,
      dodgeScale,
    )
    player.body.position.y = isDead
      ? 0
      : dodge.active
        ? 0.035
        : currentSpeed > 0
          ? 0.025 + Math.sin(elapsedTime * 11) * 0.018
          : 0
    player.body.scale.setScalar(1 + Math.min(0.035, combat.hitFlashRemaining * 0.18))

    for (const entity of gameState.entities.values()) {
      if (entity.kind === 'enemy') {
        let presentation = enemyPresentations.get(entity.id)
        if (!presentation) {
          presentation = createEnemyPresentation(entity.enemyType)
          enemyPresentations.set(entity.id, presentation)
          scene.add(presentation.root)
        }
        updateEnemyPresentation(presentation, entity)
      } else if (entity.kind === 'boss') {
        if (!bossPresentation) {
          bossPresentation = createBossPresentation()
          scene.add(bossPresentation.root)
        }
        updateBossPresentation(bossPresentation, entity)
      }
    }
    updateDungeonPresentation(dungeonPresentation, dungeonState, deltaSeconds)
    dropPresentation.update(rewardState.drops, deltaSeconds)
    effectPresentation.update(gameState.projectiles, gameState.areaEffects, elapsedTime)
    damageNumbers.update(deltaSeconds)
  }

  const update = (deltaSeconds: number): void => {
    const delta = Math.min(Math.max(deltaSeconds, 0), MAX_DELTA)
    elapsedTime += delta

    const inputState = input.getMovement()
    const touchMovement = touchControls.getMovement()
    const keyboardPresses = input.getPendingActionPresses()
    const touchPresses = touchControls.getPendingActionPresses()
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
    currentSpeed = combatSystem.update(
      gameState,
      {
        attackPressed: combinedActions.attack
          || keyboardPresses.attack
          || touchPresses.attack
          || debugActionPresses.attack,
        dodgePressed: keyboardPresses.dodge
          || touchPresses.dodge
          || debugActionPresses.dodge,
        skill1Pressed: keyboardPresses.skill1
          || touchPresses.skill1
          || debugActionPresses.skill1,
        keyboard: inputState,
        touch: touchMovement,
        lastTouch: touchControls.getLastMovement(),
        camera: movementBasis,
      },
      delta,
      handleCombatEvent,
    )
    if (gameState.mode !== 'paused') {
      updateDungeonFlow(gameState, dungeonState, dungeonWorld)
      const checkpoint = checkpointForPhase(dungeonState.phase)
      if (checkpoint && recordCheckpoint(profile, checkpoint)) {
        requestSave('checkpoint')
      }
      updateRewards(gameState, rewardState, profile, randomSource, handleRewardEvent)

      if (!runEnded && (gameState.mode === 'victory' || gameState.mode === 'defeat')) {
        runEnded = true
        if (gameState.mode === 'victory') {
          profile.dungeon.clears += 1
          recordCheckpoint(profile, 'cleared')
        } else {
          profile.dungeon.defeats += 1
        }
        requestSave('runEnd')
        void flushSave()
        input.clear()
        touchControls.clear()
        if (inventoryPanel.isOpen) inventoryPanel.close()
        runResultOverlay.show({
          outcome: gameState.mode,
          xpGained: runXpGained,
          itemsFound: runItemsFound,
          level: profile.progression.level,
          levelsGained: runLevelsGained,
          clears: profile.dungeon.clears,
        })
      }
    }
    input.clearPendingActionPresses()
    touchControls.clearPendingActionPresses()
    for (const slot of GAME_ACTION_SLOTS) debugActionPresses[slot] = false
    syncPlayerPresentation()
    syncCombatPresentation(delta)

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
    const classDef = getClassDefinition(playerEntity.classId)
    const resource = playerEntity.components.resource
    const skill1 = playerEntity.combat.skill1
    const skill1Spec = classDef.skill1
    const skill1CooldownFraction = skill1.cooldownDuration > 0
      ? skill1.cooldownRemaining / skill1.cooldownDuration
      : 0
    const skill1Ready = skill1.cooldownRemaining <= 0
      && resource.current >= skill1Spec.cost
      && !playerEntity.components.health.isDead

    fpsValue.textContent = currentFps > 0 ? `${currentFps.toFixed(0)} FPS` : 'WARMING'
    positionValue.textContent = `${position.x.toFixed(1)} / ${position.y.toFixed(1)} / ${position.z.toFixed(1)}`
    entityValue.textContent = `${playerEntity.id} / ${classDef.name.toUpperCase()}`
    statusValue.textContent = `${playerEntity.components.health.current} / ${Math.floor(resource.current)}`
    levelValue.textContent = String(profile.progression.level)
    classLabel.textContent = classDef.name.toUpperCase()
    combatHud.dataset.resourceKind = resource.kind
    healthValue.textContent = `${playerEntity.components.health.current} / ${playerEntity.components.health.maximum}`
    healthFill.style.transform = `scaleX(${playerEntity.components.health.current / playerEntity.components.health.maximum})`
    resourceLabel.textContent = classDef.resource.label
    resourceValue.textContent = `${Math.floor(resource.current)} / ${resource.maximum}`
    resourceFill.style.transform = `scaleX(${resource.current / resource.maximum})`
    const xpProgress = getXpProgress(profile.progression)
    xpValue.textContent = xpProgress.isMaxLevel
      ? 'MAX'
      : `${xpProgress.current} / ${xpProgress.required}`
    xpFill.style.transform = `scaleX(${xpProgress.fraction})`
    skill1Name.textContent = skill1Spec.name.toUpperCase()
    skill1Meta.textContent = skill1.cooldownRemaining > 0
      ? `${skill1.cooldownRemaining.toFixed(1)}s`
      : `${skill1Spec.cost} ${classDef.resource.label}`
    skill1Fill.style.transform = `scaleX(${skill1CooldownFraction})`
    skill1Button.dataset.ready = String(skill1Ready)
    bagCount.textContent = `${profile.inventory.items.length} / ${INVENTORY_CAPACITY}`
    touchControls.setSkill1State(
      skill1Spec.shortLabel,
      resource.current >= skill1Spec.cost,
      skill1CooldownFraction,
    )
    touchControls.setDodgeCooldown(
      playerEntity.combat.dodge.cooldownRemaining / getDodgeCooldownSeconds(playerEntity.classId),
    )
    dungeonHud.update(gameState, dungeonState)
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
    if (!debugPaused) update(delta)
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
    let enemyState: DebugState['enemy'] = null
    const enemies: DebugState['enemies'] = []
    let bossState: DebugState['boss'] = null
    for (const entity of gameState.entities.values()) {
      const enemyPosition = entity.components.transform.position
      const position = {
        x: enemyPosition.x,
        y: enemyPosition.y,
        z: enemyPosition.z,
      }
      if (entity.kind === 'enemy') {
        const debugEnemy = {
          id: entity.id,
          type: entity.enemyType,
          health: { ...entity.components.health },
          position,
          state: entity.combat.state,
          attackPhase: entity.combat.attackPhase,
          attackCooldown: entity.combat.attackCooldownRemaining,
        }
        enemies.push(debugEnemy)
        if (!enemyState) {
          enemyState = {
            id: entity.id,
            type: entity.enemyType,
            health: { ...entity.components.health },
            position,
            behavior: entity.combat.state,
          }
        }
      } else if (entity.kind === 'boss') {
        bossState = {
          id: entity.id,
          health: { ...entity.components.health },
          position,
          state: entity.combat.state,
          enraged: entity.combat.enraged,
          attackType: entity.combat.attackType,
          attackPhase: entity.combat.attackPhase,
          returningHome: entity.combat.returningHome,
        }
      }
    }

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
      lastTouchMovement: { ...touchControls.getLastMovement() },
      actionInput: { ...combinedActions },
      combat: {
        attackPhase: playerEntity.combat.basicAttack.phase,
        comboStage: playerEntity.combat.basicAttack.comboStage,
        attackCooldown: playerEntity.combat.basicAttack.cooldownRemaining,
        comboWindow: playerEntity.combat.basicAttack.comboWindowRemaining,
        dodgeActive: playerEntity.combat.dodge.active,
        dodgeCooldown: playerEntity.combat.dodge.cooldownRemaining,
        invulnerability: playerEntity.combat.dodge.invulnerabilityRemaining,
        dodgeDirection: {
          x: playerEntity.combat.dodge.direction.x,
          z: playerEntity.combat.dodge.direction.z,
        },
        skill1Cooldown: playerEntity.combat.skill1.cooldownRemaining,
        skill1Active: playerEntity.combat.skill1.activeTimer > 0,
        projectilesCount: gameState.projectiles.length,
        areaEffectsCount: gameState.areaEffects.length,
      },
      enemy: enemyState,
      enemies,
      boss: bossState,
      dungeon: {
        phase: dungeonState.phase,
        normalEnemiesDefeated: dungeonState.normalEnemiesDefeated,
        normalEnemyTotal: dungeonState.normalEnemyTotal,
        eliteDefeated: dungeonState.eliteEnemyId !== null
          && gameState.entities.get(dungeonState.eliteEnemyId)?.components.health.isDead === true,
        bossDefeated: dungeonState.bossEntityId !== null
          && gameState.entities.get(dungeonState.bossEntityId)?.components.health.isDead === true,
        openedGates: { ...dungeonState.openedGates },
        exitReached: dungeonState.exitReached,
      },
      progression: (() => {
        const xpProgress = getXpProgress(profile.progression)
        return {
          level: profile.progression.level,
          xp: profile.progression.xp,
          xpInLevel: xpProgress.current,
          xpRequired: xpProgress.required,
        }
      })(),
      stats: { ...derivedStats },
      inventory: {
        count: profile.inventory.items.length,
        capacity: INVENTORY_CAPACITY,
        items: profile.inventory.items.map((item) => ({
          ...item,
          implicit: { ...item.implicit },
          affixes: item.affixes.map((affix) => ({ ...affix })),
        })),
        equipment: {
          weapon: profile.inventory.equipment.weapon ? { ...profile.inventory.equipment.weapon } : null,
          armor: profile.inventory.equipment.armor ? { ...profile.inventory.equipment.armor } : null,
          amulet: profile.inventory.equipment.amulet ? { ...profile.inventory.equipment.amulet } : null,
        },
      },
      drops: rewardState.drops.map((drop) => ({
        id: drop.id,
        x: drop.x,
        z: drop.z,
        itemId: drop.item.id,
        name: drop.item.name,
        rarity: drop.item.rarity,
        slot: drop.item.slot,
      })),
      profile: {
        clears: profile.dungeon.clears,
        defeats: profile.dungeon.defeats,
        furthestCheckpoint: profile.dungeon.furthestCheckpoint,
        showTelemetry: profile.settings.showTelemetry,
      },
      save: {
        backend: repository?.kind ?? 'none',
        unavailableReason: repository?.unavailableReason ?? null,
        loadStatus: initialLoad?.status ?? 'none',
        writes: saveScheduler?.getStats().writes ?? 0,
        failures: saveScheduler?.getStats().failures ?? 0,
        pending: saveScheduler?.getStats().pending ?? false,
        lastReason: saveScheduler?.getStats().lastReason ?? null,
        lastError: saveScheduler?.getStats().lastError ?? null,
      },
      ui: {
        inventoryOpen: inventoryPanel.isOpen,
        classSelectOpen: classSelectPanel.isOpen,
        runResultVisible: runResultOverlay.isVisible,
      },
      roster: {
        selectedClass: roster.selectedClass,
        levels: {
          barbarian: roster.characters.barbarian.progression.level,
          wizard: roster.characters.wizard.progression.level,
          demonHunter: roster.characters.demonHunter.progression.level,
        },
      },
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      webgl: webglInfo,
    }
  }

  const debugApi: EclipseDebugApi = {
    setPaused(paused) {
      debugPaused = paused
      resetTimingOnVisibilityChange()
    },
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
    pressAction(slot) {
      debugActionPresses[slot] = true
    },
    damagePlayer(amount) {
      for (const entity of gameState.entities.values()) {
        if (entity.kind !== 'player' && !entity.components.health.isDead) {
          return applyDamage(entity, playerEntity, amount)
        }
      }
      throw new Error('Cannot apply debug damage because no living hostile entity exists.')
    },
    damageEntity(id, amount) {
      const target = gameState.entities.get(id)
      if (!target || target.kind === 'player') {
        throw new Error(`Cannot apply debug damage to missing hostile entity "${id}".`)
      }
      return applyDamage(playerEntity, target, amount)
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
    setSeed(seed) {
      randomSource = createSeededRandom(seed)
    },
    grantXp(amount) {
      const result = grantXp(profile.progression, amount)
      runXpGained += result.granted
      if (result.levelsGained > 0) {
        runLevelsGained += result.levelsGained
        syncDerivedStats(true)
        notifications.notify(
          `LEVEL ${result.level}`,
          'level',
          `Vitality ${derivedStats.maxHealth} · Damage +${derivedStats.damagePercent}%`,
        )
        requestSave('levelUp')
      } else if (result.granted > 0) {
        requestSave('checkpoint')
      }
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    spawnDrop(rarity, baseId, x, z) {
      const item = rollItem(rarity, profile.progression.level, randomSource, () => allocateItemId(profile), baseId)
      const position = playerEntity.components.transform.position
      const drop = spawnDrop(
        rewardState,
        item,
        x ?? position.x + 1.8,
        z ?? position.z,
      )
      dropPresentation.update(rewardState.drops, 0)
      return drop.item.id
    },
    equip(id) {
      const result = equipItem(profile.inventory, id)
      if (!result.ok) return false
      syncDerivedStats(false)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
      return true
    },
    unequip(slot) {
      const result = unequipItem(profile.inventory, slot)
      if (!result.ok) return false
      syncDerivedStats(false)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
      return true
    },
    discard(id) {
      if (!removeItem(profile.inventory, id)) return false
      requestSave('discard')
      lastPanelUpdate = 0
      updatePanel(performance.now())
      return true
    },
    toggleInventory(open) {
      if (open === undefined) inventoryPanel.toggle()
      else if (open) inventoryPanel.open()
      else inventoryPanel.close()
    },
    toggleClassSelect(open) {
      if (open === undefined) classSelectPanel.toggle()
      else if (open) classSelectPanel.open()
      else classSelectPanel.close()
    },
    switchClass,
    restartRun,
    newCharacter: startNewCharacter,
    flushSave,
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
      window.removeEventListener('keydown', handleShortcutKeyDown)
      document.removeEventListener('visibilitychange', resetTimingOnVisibilityChange)
      bagToggle.removeEventListener('click', handleBagToggle)
      classToggle.removeEventListener('click', handleClassToggle)
      skill1Button.removeEventListener('click', handleSkill1Click)
      saveScheduler?.dispose()
      inventoryPanel.dispose()
      classSelectPanel.dispose()
      runResultOverlay.dispose()
      notifications.dispose()
      dropPresentation.dispose()
      effectPresentation.dispose()
      input.dispose()
      touchControls.dispose()

      if (window.__eclipseDebug === debugApi) delete window.__eclipseDebug

      disposeObject3D(scene)
      renderer.dispose()
      root.replaceChildren()
    },
  }
}
