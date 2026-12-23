import { cycleLock, findRangedAim, LOCK_RANGE, resolveLock } from './combat/targeting'
import { attachCathedralIBL, disposeObject3D, setMoonShadows } from './visuals/sceneResources'
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  RingGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { createEnvironment } from './createEnvironment'
import {
  animatePlayerProxy,
  applyGemResonanceVisual,
  applyHeroTransmogVisual,
  syncEquipment,
  createPlayer,
} from './createPlayer'
import type { PlayerProxy } from './createPlayer'
import { CombatVfxSystem } from './visuals/combatVfx'
import { CombatTrailSystem } from './visuals/afterimageTrail'
import { AmbientWeatherSystem } from './visuals/ambientWeather'
import { SanctumCampPresentation, getNearbyCampTarget } from './visuals/sanctumCamp'
import type { CampInteractTarget } from './visuals/sanctumCamp'
import { RoomHazardVisual } from './visuals/roomHazardVisual'
import { WorldPortalSystem } from './visuals/worldPortals'
import { ZoneTransferPortalSystem } from './visuals/zoneTransferPortals'
import { DestructibleUrnSystem } from './visuals/destructibles'
import { createCinematicPostPass } from './visuals/cinematicPostPass'
import type { CinematicPostController } from './visuals/cinematicPostPass'
import { createRoomHazard, resetRoomHazard, updateRoomHazard } from './dungeon/roomHazard'
import { getEliteAffixDef } from './combat/eliteAffixes'
import { createGemRevealOverlay } from './ui/gemRevealOverlay'
import { createReliquaryOverlay } from './ui/reliquaryOverlay'
import { createWaystoneOverlay } from './ui/waystoneOverlay'
import { KeyboardInput } from './input'
import { worldForDungeon } from './dungeon/terrain'
import { TouchControls } from './touchControls'
import { allocateEffectId, allocateEntityId, createGameState, getPlayerEntity, resetGameState } from './simulation/gameState'
import { createEnemyEntity } from './simulation/enemies'
import { SKILL_SLOTS, getClassDefinition } from './simulation/classes'
import { AudioEngine } from './audio/audioEngine'
import type { AudioSettings } from './audio/audioEngine'
import { CombatSystem } from './combat/combatSystem'
import { getAttackTuning } from './combat/attackSystem'
import { getDodgeCooldownSeconds } from './combat/dodgeSystem'
import { applyDamage } from './combat/damageSystem'
import { FLASK_COOLDOWN_SECONDS, refillFlaskCharge } from './combat/flaskSystem'
import {
  addStyleScore,
  createStyleRankState,
  penalizeStyleScore,
  resetStyleRankState,
  updateStyleRank,
} from './combat/styleRankSystem'
import {
  createRitualBeaconState,
  resetRitualBeaconState,
} from './dungeon/ritualBeacon'
import {
  addRiftProgress,
  createEndlessRiftState,
  getRiftRewardMultipliers,
  resetEndlessRiftState,
  startEndlessRift,
  updateEndlessRift,
} from './dungeon/endlessRift'
import type { RiftCrestTier } from './dungeon/endlessRift'
import {
  createWorldEventsState,
  damageTreasureGoblin,
  registerCursedChestKill,
  resetWorldEventsState,
  spawnTreasureGoblin,
  triggerCursedChest,
  updateWorldEvents,
} from './dungeon/worldEvents'
import {
  clearCombatOrbs,
  createCombatOrbPresentation,
  createCombatOrbState,
  spawnCombatOrb,
  updateCombatOrbs,
} from './combat/healthGlobes'
import {
  extractEssenceFromBagItem,
  inheritEssenceOnSlot,
  resolveEffectiveLegendaryPowers,
} from './progression/essenceTransfer'
import {
  DEMONIC_REMAINS,
  ensureHelliquaryState,
  getHelliquaryBonuses,
  grantBossHelliquaryDrop,
  toggleSocketDemonicRemain,
  upgradeHelliquary,
} from './progression/helliquary'
import { PARAGON_TREES, getParagonTree } from './progression/paragonTrees'
import type { ParagonTreeId } from './progression/paragonTrees'
import { computeHeroPowerScore } from './progression/forge'
import { createWorldMapOverlay } from './ui/worldMapOverlay'
import { loadTreasureGoblinModel } from './visuals/worldModelCache'
import {
  BOSS_RUSH_ORDER,
  createBossRushState,
  resetBossRushState,
  startBossRush,
  updateBossRush,
} from './dungeon/bossRush'
import { SKILL_RUNES, isSkillRuneValidForClass } from './progression/skillRunes'
import { didRealmAdvance, getCultivationRealm } from './progression/realms'
import { LEGENDARY_POWERS } from './loot/legendaryPowers'
import type { LegendaryPowerId } from './loot/legendaryPowers'
import {
  createKillStreakState,
  flushKillStreak,
  getKillStreakTierLabel,
  registerKillStreak,
  resetKillStreakState,
  updateKillStreak,
} from './combat/killStreakSystem'
import { ULTIMATE_DEFINITIONS, addUltimateCharge } from './combat/ultimateSystem'
import { FloatingCombatText } from './ui/floatingCombatText'
import { createTacticalMinimap } from './ui/minimap'
import { getClassIcon, getHeroPortrait, getSkillIcon, getUiIcon } from './ui/icons'
import {
  isFullscreenActive,
  subscribeFullscreenChange,
  toggleFullscreen,
} from './ui/fullscreen'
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
import { BLOOD_MOON_MODIFIER, DUNGEON_IDS, getDungeonRoute } from './dungeon/dungeonRoutes'
import { updateDungeonFlow } from './dungeon/dungeonFlow'
import {
  detectZonePortalProximity,
  getZoneLevelDifficultyTag,
  getZoneTransferPortals,
} from './dungeon/zonePortals'
import {
  createZoneRespawnState,
  resetZoneRespawnState,
  updateZoneRespawns,
} from './dungeon/zoneRespawnSystem'
import type { DungeonId } from './dungeon/types'
import { createDungeonWorld } from './dungeon/dungeonWorld'
import {
  createDungeonPresentation,
  resetDungeonPresentation,
  updateDungeonPresentation,
} from './dungeon/createDungeonPresentation'
import type { DungeonPresentation } from './dungeon/createDungeonPresentation'
import {
  SHRINE_DEFINITIONS,
  createDungeonShrines,
  findTriggeredShrine,
} from './dungeon/shrineSystem'
import { ShrinePresentation } from './dungeon/createShrinePresentation'
import { createDungeonHud } from './dungeon/createDungeonHud'
import type { DungeonHud } from './dungeon/createDungeonHud'
import { DropPresentation } from './loot/createDropPresentation'
import { INVENTORY_CAPACITY, addItem, equipItem, removeItem, unequipItem } from './loot/inventory'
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
  reforgeCharacterItem,
  salvageBagItem,
  salvageLowRarityBagItems,
  toggleItemLock,
  transmuteRaresToLegendary,
  autoEquipBestGear,
  upgradeCharacterItem,
} from './progression/forge'
import {
  HERO_TRANSMOGS,
  ensureReliquaryState,
  grantReliquaryKeys,
  openReliquaryPulls,
  selectHeroTransmog,
} from './progression/reliquary'
import {
  claimAchievementReward,
  countClaimableAchievements,
  ensureAchievementState,
  equipHeroTitle,
  evaluateAchievements,
  getActiveHeroTitleText,
} from './progression/achievements'
import { canClaimDailyTrial, claimDailyTrialReward } from './progression/dailyTrial'
import { BESTIARY_ENTRIES, claimBestiaryReward, countClaimableBestiary, recordBestiaryKill } from './progression/bestiary'
import {
  TALENT_DEFINITIONS,
  allocateTalentPoint,
  getAvailableTalentPoints,
  resetTalents,
} from './progression/talents'
import {
  LEGENDARY_GEMS,
  craftLegendaryGem,
  getTotalGemRank,
  rollRandomLegendaryGem,
  socketGem,
  unsocketGem,
  upgradeLegendaryGem,
} from './progression/gems'
import {
  claimBounty,
  countClaimableBounties,
  recordBountyKill,
} from './progression/bounties'
import {
  addCodexPoints,
  claimCodexTier,
  countClaimableCodexTiers,
} from './progression/codex'
import {
  computeRunBlessingTotals,
  getBlessingDefinition,
  rollBlessingChoices,
} from './progression/blessings'
import type { BlessingId } from './progression/blessings'
import {
  computeMerchantRunBonuses,
  createMerchantState,
  purchaseMerchantOffer,
} from './progression/merchant'
import { getChamberOath } from './progression/chamberChoice'
import type { ChamberOathId } from './progression/chamberChoice'
import { createBlessingOverlay } from './ui/blessingOverlay'
import { createChamberChoiceOverlay } from './ui/chamberChoiceOverlay'
import { createMerchantOverlay } from './ui/merchantOverlay'
import {
  RENDER_QUALITY_PIXEL_RATIO,
  allocateItemId,
  checkpointForPhase,
  createRosterState,
  getActiveCharacter,
  recordCheckpoint,
} from './profile/profile'
import type { CharacterProfile, RenderQualityPreset, RosterState } from './profile/profile'
import { createSaveScheduler } from './persistence/saveScheduler'
import type { SaveReason } from './persistence/saveScheduler'
import type { LoadResult, SaveRepository } from './persistence/saveRepository'
import { createNotifications } from './ui/notifications'
import type { NotificationTone } from './ui/notifications'
import { createInventoryPanel } from './ui/inventoryPanel'
import { createClassSelectPanel } from './ui/classSelectPanel'
import { createPauseMenu } from './ui/pauseMenu'
import type { UiLayoutMode } from './ui/pauseMenu'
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
  lockedTargetId: EntityId | null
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
    skillCooldowns: Record<SkillActionSlot, number>
    buffs: {
      damageBonusRemaining: number
      speedBonusRemaining: number
      shieldAmount: number
      shieldRemaining: number
    }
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
    type: string
    attackType: string | null
    attackPhase: string
    returningHome: boolean
  }
  dungeon: {
    id: DungeonId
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
    renderQuality: RenderQualityPreset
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
    pauseMenuOpen: boolean
    runResultVisible: boolean
  }
  audio: {
    state: string
    muted: boolean
    masterVolume: number
    sfxVolume: number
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
  togglePause(open?: boolean): void
  setAudio(settings: Partial<AudioSettings>): void
  setRenderQuality(preset: RenderQualityPreset): void
  switchClass(classId: PlayerClassId): void
  switchDungeon(dungeonId: DungeonId): void
  spawnGoblin?(): void
  openWorldMap?(open?: boolean): void
  startElderRift?(crestTier?: RiftCrestTier): void
  openInventoryTab?(tab?: 'bag' | 'essence' | 'helliquary' | 'skills' | 'talents' | 'gems' | 'bounties'): void
  grantDemoHelliquary?(): void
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

const TOUCH_SKILL_LABELS: Record<string, string> = {
  CLEAVE: '横扫', ROAR: '战吼', SLAM: '震地', WARD: '铁壁',
  NOVA: '星爆', FROST: '冰环', LANCE: '冰枪', AEGIS: '护盾',
  VOLLEY: '齐射', SNARE: '陷阱', SNIPE: '狙击', SURGE: '突袭',
}

const MAX_DELTA = 0.05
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
  characterName?: string
  saveBackendLabel?: string
  onReturnToLobby?: () => void
}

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

export function createGame(root: HTMLElement, options: CreateGameOptions = {}): RunningGame {
  document.title = '暗蚀纪元 · PROJECT ECLIPSE'

  const repository = options.repository ?? null
  const initialLoad = options.initialLoad ?? null
  const characterName = options.characterName?.trim() || null
  const saveBackendLabel = options.saveBackendLabel ?? null
  let roster: RosterState = initialLoad?.roster ?? createRosterState()
  let profile: CharacterProfile = getActiveCharacter(roster)
  let randomSource: RandomSource = options.random ?? mathRandomSource
  const audioEngine = new AudioEngine(roster.settings.audio)

  const shell = document.createElement('main')
  shell.className = 'game-shell'

  const UI_MODE_KEY = 'eclipse.uiMode'
  const readUiModePref = (): UiLayoutMode => {
    try {
      const saved = window.localStorage.getItem(UI_MODE_KEY)
      if (saved === 'touch' || saved === 'desktop' || saved === 'auto') return saved
    } catch { /* ignore storage restrictions */ }
    return 'auto'
  }
  let uiModePref: UiLayoutMode = readUiModePref()
  let lastPointerWasTouch = false
  const resolveEffectiveUiMode = (): 'touch' | 'desktop' => {
    if (uiModePref === 'touch' || uiModePref === 'desktop') return uiModePref
    const isCoarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
    if (lastPointerWasTouch || isCoarse || window.innerWidth <= 960 || window.innerHeight <= 520) {
      return 'touch'
    }
    return 'desktop'
  }
  const syncUiMode = (): void => {
    const mode = resolveEffectiveUiMode()
    shell.dataset.uiMode = mode
    if (mode === 'touch') cinemaReticle.hidden = true
  }
  const handleInputModePointer = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (!lastPointerWasTouch) {
        lastPointerWasTouch = true
        syncUiMode()
      }
    } else if (e.pointerType === 'mouse' && lastPointerWasTouch && window.innerWidth > 960 && window.innerHeight > 520) {
      lastPointerWasTouch = false
      syncUiMode()
    }
  }
  const handleInputModeKey = (): void => {
    const isCoarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
    if (!isCoarse && window.innerWidth > 960 && window.innerHeight > 520 && lastPointerWasTouch) {
      lastPointerWasTouch = false
      syncUiMode()
    }
  }
  window.addEventListener('pointerdown', handleInputModePointer, { passive: true })
  window.addEventListener('keydown', handleInputModeKey, { passive: true })

  const canvas = document.createElement('canvas')
  canvas.className = 'game-canvas'
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', '暗蚀纪元 3D 地牢战场')
  canvas.setAttribute('role', 'application')
  shell.append(canvas)

  const cinemaVignette = document.createElement('div')
  cinemaVignette.className = 'cinema-vignette'
  cinemaVignette.setAttribute('aria-hidden', 'true')
  shell.append(cinemaVignette)

  const cinemaReticle = document.createElement('div')
  cinemaReticle.className = 'cinema-reticle'
  cinemaReticle.setAttribute('aria-hidden', 'true')
  cinemaReticle.hidden = true
  shell.append(cinemaReticle)
  syncUiMode()

  const brand = document.createElement('header')
  brand.className = 'brand is-cinema-hidden'
  brand.innerHTML = `
    <div class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></div>
    <div>
      <div class="brand-title">暗蚀纪元 <strong>ECLIPSE</strong></div>
      <div class="brand-subtitle">暗黑奇幻动作角色扮演</div>
    </div>
    <div class="stage-label"><span class="stage-dot"></span> 永恒圣所 · 巅峰试炼</div>
  `
  shell.append(brand)

  // Diablo Immortal Top-Left Circular Hero Portrait Plate (click opens Hero Codex)
  const portraitPlate = document.createElement('button')
  portraitPlate.type = 'button'
  portraitPlate.className = 'diablo-portrait-plate'
  portraitPlate.setAttribute('aria-label', '打开英雄圣典')
  portraitPlate.innerHTML = `
    <span class="diablo-plate-ring">
      <span class="diablo-plate-avatar" data-plate-portrait></span>
      <em class="diablo-plate-lv" data-plate-level>1</em>
    </span>
    <span class="diablo-plate-meta">
      <span class="diablo-plate-top">
        <strong data-plate-name>王林 · 古神剑尊</strong>
        <em class="diablo-plate-cr" data-plate-cr>战力 100</em>
      </span>
      <span class="diablo-plate-hp-track"><i data-plate-hp-fill></i><b data-plate-hp-text>100 / 100</b></span>
      <span class="diablo-plate-bottom">
        <span class="diablo-plate-realm" data-plate-realm>炼气初期</span>
        <span class="diablo-plate-paragon" data-plate-paragon>征服者巅峰</span>
      </span>
    </span>
  `
  shell.append(portraitPlate)
  const platePortraitEl = portraitPlate.querySelector<HTMLElement>('[data-plate-portrait]')!
  const plateLevelEl = portraitPlate.querySelector<HTMLElement>('[data-plate-level]')!
  const plateNameEl = portraitPlate.querySelector<HTMLElement>('[data-plate-name]')!
  const plateCrEl = portraitPlate.querySelector<HTMLElement>('[data-plate-cr]')!
  const plateHpFillEl = portraitPlate.querySelector<HTMLElement>('[data-plate-hp-fill]')!
  const plateHpTextEl = portraitPlate.querySelector<HTMLElement>('[data-plate-hp-text]')!
  const plateRealmEl = portraitPlate.querySelector<HTMLElement>('[data-plate-realm]')!
  const plateParagonEl = portraitPlate.querySelector<HTMLElement>('[data-plate-paragon]')!

  // Top-right floating circular utility medallions (Bag/Gold, Hero Portrait, Fullscreen, Pause)
  const topRightCluster = document.createElement('div')
  topRightCluster.className = 'cinema-top-right'
  topRightCluster.innerHTML = `
    <div class="cinema-bag-stack">
      <button class="cinema-circle-btn hud-bag-button" type="button" data-bag-toggle aria-label="打开英雄圣典与行囊">
        <span class="cinema-btn-icon">${getUiIcon('gold', 22)}</span>
        <strong class="cinema-badge" data-bag-count>0</strong>
        <kbd class="cinema-side-key">I</kbd>
      </button>
      <div class="hud-gold-pill cinema-gold-caption" data-hud-gold>0 金币</div>
    </div>
    <button class="cinema-circle-btn hud-reliquary-btn" type="button" data-reliquary-toggle aria-label="开启暗蚀秘匣">
      <span class="cinema-btn-icon reliquary-btn-sigil">✦</span>
      <strong class="cinema-badge" data-reliquary-keys hidden>0</strong>
      <kbd class="cinema-side-key">U</kbd>
    </button>
    <button class="cinema-circle-btn hud-worldmap-btn" type="button" data-worldmap-toggle aria-label="打开庇护所世界地图">
      <span class="cinema-btn-icon">🗺</span>
      <kbd class="cinema-side-key">M</kbd>
    </button>
    <button class="cinema-circle-btn cinema-hero-btn hud-class-button" type="button" data-class-toggle aria-label="切换英雄职业">
      <span class="cinema-portrait-ring" data-hero-portrait></span>
      <kbd class="cinema-side-key">C</kbd>
    </button>
    <button class="cinema-circle-btn hud-fullscreen-btn" type="button" data-fullscreen-toggle aria-label="切换全屏">${getUiIcon('fullscreen', 18)}<span class="sr-only">全屏</span></button>
    <button class="cinema-circle-btn cinema-pause-btn hud-menu-button" type="button" data-menu-toggle aria-label="打开圣所菜单">
      <span class="cinema-pause-bars" aria-hidden="true"><i></i><i></i></span>
    </button>
  `
  shell.append(topRightCluster)
  const reliquaryToggle = topRightCluster.querySelector<HTMLButtonElement>('[data-reliquary-toggle]')!
  const reliquaryKeysBadge = topRightCluster.querySelector<HTMLElement>('[data-reliquary-keys]')!
  const worldMapToggle = topRightCluster.querySelector<HTMLButtonElement>('[data-worldmap-toggle]')!
  const fullscreenBtn = topRightCluster.querySelector<HTMLButtonElement>('[data-fullscreen-toggle]')!

  // Bottom-left circular utility & defensive medallions (Flask Q, Dodge Space, Gems G, Bounties B)
  const bottomLeftCluster = document.createElement('div')
  bottomLeftCluster.className = 'cinema-bottom-left'
  bottomLeftCluster.innerHTML = `
    <div class="cinema-slot-col">
      <button class="cinema-medallion hud-flask-button" type="button" data-flask-button aria-label="饮用生命血瓶">
        <span class="cinema-medallion-art">${getUiIcon('flask', 28)}</span>
        <strong class="cinema-badge" data-flask-charges>3</strong>
        <span class="cinema-cd-sweep" data-flask-fill aria-hidden="true"></span>
      </button>
      <span class="cinema-keycap">Q</span>
    </div>
    <div class="cinema-slot-col">
      <button class="cinema-medallion cinema-dodge-btn" type="button" data-dodge-button aria-label="闪避翻滚">
        <span class="cinema-medallion-art">${getSkillIcon('dodge', 32)}</span>
        <span class="cinema-cd-sweep" data-dodge-fill aria-hidden="true"></span>
      </button>
      <span class="cinema-keycap">Space</span>
    </div>
    <div class="cinema-slot-col">
      <button class="cinema-medallion cinema-small-medallion" type="button" data-open-helliquary-quick aria-label="地狱魔匣">
        <span class="cinema-medallion-art">🔥</span>
      </button>
      <span class="cinema-keycap">H</span>
    </div>
    <div class="cinema-slot-col">
      <button class="cinema-medallion cinema-small-medallion" type="button" data-open-gems-quick aria-label="传奇宝石">
        <span class="cinema-medallion-art">${getUiIcon('power', 20)}</span>
      </button>
      <span class="cinema-keycap">G</span>
    </div>
    <div class="cinema-slot-col">
      <button class="cinema-medallion cinema-small-medallion" type="button" data-open-bounties-quick aria-label="悬赏与战令">
        <span class="cinema-medallion-art">${getUiIcon('defense', 20)}</span>
        <strong class="cinema-badge" data-bounty-quick-badge hidden>0</strong>
      </button>
      <span class="cinema-keycap">B</span>
    </div>
  `
  shell.append(bottomLeftCluster)

  // Bottom-center Diablo Immortal Action Dock: Crimson Health Globe + Ornate Vitality/Resource Bars + Class Resource Globe
  const combatHud = document.createElement('section')
  combatHud.className = 'combat-hud cinema-vitality-bar diablo-action-dock'
  combatHud.setAttribute('aria-label', '角色生命与能量栏')
  combatHud.innerHTML = `
    <div class="hud-buffs" data-hud-buffs hidden></div>
    <div class="diablo-dock-row">
      <div class="diablo-orb diablo-health-orb" data-health-globe aria-hidden="true">
        <div class="diablo-orb-liquid" data-health-globe-fill></div>
        <span class="diablo-orb-gloss"></span>
        <strong class="diablo-orb-text" data-health-orb-pct>100%</strong>
      </div>
      <div class="diablo-dock-center">
        <div class="cinema-hp-readout">
          <span class="cinema-hp-line" aria-hidden="true"></span>
          <strong data-health-value>100 / 100</strong>
          <span class="cinema-hp-line" aria-hidden="true"></span>
        </div>
        <div class="cinema-spear-frame">
          <svg class="spear-cap spear-cap-left" viewBox="0 0 36 18" aria-hidden="true"><path d="M0 9 L16 3 L36 6 V12 L16 15 Z" fill="url(#sgL)" stroke="#f6d88b" stroke-width="0.9"/><defs><linearGradient id="sgL" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#ffe7a8"/><stop offset="100%" stop-color="#8c5a1e"/></linearGradient></defs></svg>
          <div class="combat-health-track cinema-hp-track">
            <span class="cinema-hp-drain" data-health-drain></span>
            <span data-health-fill></span>
            <span class="combat-shield-fill" data-shield-fill></span>
            <i class="hp-tick" style="left:25%"></i>
            <i class="hp-tick" style="left:50%"></i>
            <i class="hp-tick" style="left:75%"></i>
          </div>
          <svg class="spear-cap spear-cap-right" viewBox="0 0 36 18" aria-hidden="true"><path d="M36 9 L20 3 L0 6 V12 L20 15 Z" fill="url(#sgR)" stroke="#f6d88b" stroke-width="0.9"/><defs><linearGradient id="sgR" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#8c5a1e"/><stop offset="100%" stop-color="#ffe7a8"/></linearGradient></defs></svg>
        </div>
        <div class="cinema-resource-wrap">
          <div class="combat-resource-track cinema-resource-track">
            <span data-resource-fill></span>
          </div>
          <i class="cinema-resource-orb" aria-hidden="true"></i>
        </div>
        <div class="cinema-hero-caption">
          <em class="combat-class-icon" data-class-icon></em>
          <span>Lv.<em data-level-value>1</em> · <em data-class-label>古神剑尊</em></span>
          <span class="cinema-cap-sep">·</span>
          <span data-resource-label>剑意</span>
          <strong data-resource-value>0 / 100</strong>
          <span class="cinema-cap-sep">·</span>
          <span class="cinema-xp-inline" data-xp-value>0 / 100</span>
        </div>
        <div class="combat-xp-track cinema-xp-filament"><span data-xp-fill></span></div>
      </div>
      <div class="diablo-orb diablo-resource-orb" data-resource-globe aria-hidden="true">
        <div class="diablo-orb-liquid" data-resource-globe-fill></div>
        <span class="diablo-orb-gloss"></span>
        <strong class="diablo-orb-text" data-resource-orb-pct>0</strong>
      </div>
    </div>
  `
  shell.append(combatHud)
  const healthGlobeFill = combatHud.querySelector<HTMLElement>('[data-health-globe-fill]')!
  const healthOrbPct = combatHud.querySelector<HTMLElement>('[data-health-orb-pct]')!
  const resourceGlobeFill = combatHud.querySelector<HTMLElement>('[data-resource-globe-fill]')!
  const resourceOrbPct = combatHud.querySelector<HTMLElement>('[data-resource-orb-pct]')!

  // Diablo Immortal clickable 3D Ground Loot Nameplates pool (up to 6 visible ground drops)
  const lootLabelPool: HTMLButtonElement[] = []
  for (let i = 0; i < 6; i += 1) {
    const tag = document.createElement('button')
    tag.type = 'button'
    tag.className = 'diablo-loot-label'
    tag.hidden = true
    tag.addEventListener('click', () => {
      const dropId = Number(tag.dataset.dropId)
      if (!Number.isFinite(dropId)) return
      const idx = rewardState.drops.findIndex((d) => d.id === dropId)
      if (idx === -1) return
      const drop = rewardState.drops[idx]
      const added = addItem(profile.inventory, drop.item)
      if (added.ok) {
        rewardState.drops.splice(idx, 1)
        handleRewardEvent({ type: 'itemPickedUp', item: drop.item, dropId: drop.id })
      } else {
        handleRewardEvent({ type: 'inventoryFull', item: drop.item, dropId: drop.id })
      }
    })
    shell.append(tag)
    lootLabelPool.push(tag)
  }

  // Bottom-right circular skill medallions (1-4) + larger notched golden Ultimate ring (R)
  const desktopSkillBar = document.createElement('section')
  desktopSkillBar.className = 'desktop-skill-bar cinema-skill-bar'
  desktopSkillBar.setAttribute('aria-label', '职业技能栏')
  desktopSkillBar.innerHTML = `${SKILL_SLOTS.map((slot, index) => `
    <div class="cinema-slot-col">
      <button class="desktop-skill-tile cinema-skill-circle" type="button" data-skill-slot="${slot}" aria-label="技能 ${index + 1}">
        <em class="desktop-skill-icon cinema-skill-art" data-skill-icon="${slot}"></em>
        <span class="hud-skill-cooldown cinema-cd-sweep" data-skill-fill="${slot}" aria-hidden="true"></span>
        <strong class="cinema-cd-num" data-skill-meta="${slot}"></strong>
        <span class="desktop-skill-name sr-only" data-skill-name="${slot}">S${index + 1}</span>
      </button>
      <span class="cinema-keycap">${index + 1}</span>
    </div>
  `).join('')}
    <div class="cinema-slot-col cinema-ult-col">
      <button class="desktop-skill-tile desktop-ultimate-tile cinema-ult-circle" type="button" data-ultimate-button aria-label="释放终极觉醒技能">
        <em class="desktop-skill-icon cinema-skill-art">${getSkillIcon('ultimate', 44)}</em>
        <span class="hud-ultimate-fill cinema-ult-ring" data-ultimate-fill aria-hidden="true"></span>
        <strong class="cinema-ult-pct" data-ultimate-meta>0%</strong>
        <span class="desktop-skill-name sr-only" data-ultimate-name>WRATH</span>
      </button>
      <span class="cinema-keycap cinema-keycap-ult">R</span>
    </div>`
  shell.append(desktopSkillBar)
  const dungeonHud: DungeonHud = createDungeonHud(shell)

  const killStreakHud = document.createElement('div')
  killStreakHud.className = 'kill-streak-hud'
  killStreakHud.hidden = true
  killStreakHud.innerHTML = `
    <div class="kill-streak-head">
      <strong data-streak-count>3</strong>
      <span data-streak-label>KILL STREAK</span>
    </div>
    <div class="kill-streak-track"><span data-streak-fill></span></div>
  `
  shell.append(killStreakHud)

  const merchantPromptBtn = document.createElement('button')
  merchantPromptBtn.type = 'button'
  merchantPromptBtn.className = 'merchant-prompt-btn'
  merchantPromptBtn.dataset.merchantPrompt = 'true'
  merchantPromptBtn.hidden = true
  merchantPromptBtn.innerHTML = '<kbd>E</kbd><span>秘境行商 · 战前补给</span>'
  shell.append(merchantPromptBtn)

  const campPromptBtn = document.createElement('button')
  campPromptBtn.type = 'button'
  campPromptBtn.className = 'merchant-prompt-btn camp-prompt-btn'
  campPromptBtn.dataset.campPrompt = 'true'
  campPromptBtn.hidden = true
  campPromptBtn.innerHTML = '<kbd>E</kbd><span data-camp-prompt-label>开启暗蚀秘匣</span>'
  shell.append(campPromptBtn)
  const campPromptLabel = campPromptBtn.querySelector<HTMLElement>('[data-camp-prompt-label]')!
  let nearbyCampTarget: CampInteractTarget = null

  // Adaptive non-intrusive First-Run Quick Guide Pill (only at Entrance on first run, dismissible)
  const quickGuidePill = document.createElement('div')
  quickGuidePill.className = 'quick-guide-pill'
  quickGuidePill.hidden = true
  quickGuidePill.innerHTML = `
    <span data-quick-guide-text></span>
    <button type="button" data-quick-guide-close aria-label="关闭指引">✕</button>
  `
  shell.append(quickGuidePill)
  const quickGuideText = quickGuidePill.querySelector<HTMLElement>('[data-quick-guide-text]')!
  const quickGuideClose = quickGuidePill.querySelector<HTMLButtonElement>('[data-quick-guide-close]')!
  let quickGuideDismissed = false
  const handleDismissQuickGuide = (): void => {
    quickGuideDismissed = true
    quickGuidePill.hidden = true
  }
  quickGuideClose.addEventListener('click', handleDismissQuickGuide)

  const bossIntroBanner = document.createElement('div')
  bossIntroBanner.className = 'boss-intro-banner'
  bossIntroBanner.hidden = true
  bossIntroBanner.setAttribute('aria-live', 'polite')
  bossIntroBanner.innerHTML = `
    <span class="boss-intro-rule" aria-hidden="true"></span>
    <span class="boss-intro-sub" data-boss-intro-sub>一阶秘境 · 灰烬守望者试炼</span>
    <strong class="boss-intro-title" data-boss-intro-title>灰烬守望者</strong>
    <span class="boss-intro-rule" aria-hidden="true"></span>
  `
  shell.append(bossIntroBanner)
  const bossIntroTitle = bossIntroBanner.querySelector<HTMLElement>('[data-boss-intro-title]')!
  const bossIntroSub = bossIntroBanner.querySelector<HTMLElement>('[data-boss-intro-sub]')!

  // Boss Phase II Enrage screen-edge atmospheric vignette (pointer-events: none)
  const bossEnrageVignette = document.createElement('div')
  bossEnrageVignette.className = 'boss-enrage-vignette'
  bossEnrageVignette.hidden = true
  bossEnrageVignette.setAttribute('aria-hidden', 'true')
  shell.append(bossEnrageVignette)

  // Low-HP critical pulse screen-edge crimson vignette (<= 30% HP, pointer-events: none)
  const lowHpVignette = document.createElement('div')
  lowHpVignette.className = 'low-hp-vignette'
  lowHpVignette.hidden = true
  lowHpVignette.setAttribute('aria-hidden', 'true')
  shell.append(lowHpVignette)

  // Tactile 140ms screen-edge flash for Perfect Parry, Perfect Dodge, Ultimate & Damage hits
  const combatScreenFlash = document.createElement('div')
  combatScreenFlash.className = 'combat-screen-flash'
  combatScreenFlash.setAttribute('aria-hidden', 'true')
  shell.append(combatScreenFlash)
  let flashTimer = 0
  const triggerScreenFlash = (kind: 'parry' | 'dodge' | 'ultimate' | 'hit'): void => {
    combatScreenFlash.dataset.flash = kind
    combatScreenFlash.style.opacity = '1'
    flashTimer = kind === 'ultimate' ? 0.22 : 0.14
  }

  // Pooled world-projected Elite Affix overhead badges (zero allocation per frame)
  const eliteAffixLayer = document.createElement('div')
  eliteAffixLayer.className = 'elite-affix-layer'
  eliteAffixLayer.setAttribute('aria-hidden', 'true')
  const eliteAffixPool: HTMLSpanElement[] = []
  for (let i = 0; i < 4; i += 1) {
    const pill = document.createElement('span')
    pill.className = 'elite-affix-pill'
    pill.hidden = true
    eliteAffixLayer.append(pill)
    eliteAffixPool.push(pill)
  }
  const eliteProjectVec = new Vector3()
  shell.append(eliteAffixLayer)

  // World-space floating serif labels hovering over active 3D Swirling Shader Portals (Gate of Mists style)
  const portalLabelLayer = document.createElement('div')
  portalLabelLayer.className = 'world-portal-layer'
  const createPortalLabel = (tone: 'jade' | 'amber' | 'gold', title: string, sub: string, onClick?: () => void): HTMLButtonElement => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = `world-portal-label is-${tone}`
    btn.hidden = true
    btn.innerHTML = `<strong>${title}</strong><span>${sub}</span>`
    if (onClick) btn.addEventListener('click', onClick)
    portalLabelLayer.append(btn)
    return btn
  }
  const leftPortalLabel = createPortalLabel('jade', '圣泉祈愿', '翡翠圣门 · 回血与狂热', () => selectChamberOath('sanctumOath'))
  const rightPortalLabel = createPortalLabel('amber', '血斗试炼', '猩红战门 · 高阶传奇', () => selectChamberOath('bloodTrial'))
  const exitPortalLabel = createPortalLabel('gold', '圣门启迪', '步入凯旋 · 秘境结算')
  exitPortalLabel.style.pointerEvents = 'none'
  const zonePortalLabels: HTMLButtonElement[] = Array.from({ length: 3 }, () => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'world-portal-label zone-transfer-label'
    btn.hidden = true
    btn.addEventListener('click', () => {
      const target = btn.dataset.targetDungeon as DungeonId | undefined
      if (target && gameState.mode === 'playing') {
        warpThroughZonePortal(target)
      }
    })
    portalLabelLayer.append(btn)
    return btn
  })
  const portalProjectVec = new Vector3()
  shell.append(portalLabelLayer)

  const styleRankHud = document.createElement('aside')
  styleRankHud.className = 'style-rank-hud'
  styleRankHud.hidden = true
  styleRankHud.innerHTML = `
    <strong class="style-rank-letter" data-style-letter>D</strong>
    <div class="style-rank-meta">
      <span class="style-rank-title" data-style-title>初试锋芒</span>
      <span class="style-rank-hits" data-style-hits>0 连击</span>
      <div class="style-rank-bar"><span data-style-fill></span></div>
      <em class="style-rank-bonus" data-style-bonus hidden>+0% 收益</em>
    </div>
  `
  shell.append(styleRankHud)

  const beaconHud = document.createElement('div')
  beaconHud.className = 'ritual-beacon-hud'
  beaconHud.hidden = true
  shell.append(beaconHud)

  const activeBuildBar = document.createElement('div')
  activeBuildBar.className = 'active-build-bar'
  activeBuildBar.hidden = true
  shell.append(activeBuildBar)

  const riftBannerHud = document.createElement('div')
  riftBannerHud.className = 'rift-floor-hud'
  riftBannerHud.hidden = true
  riftBannerHud.innerHTML = `
    <span class="rift-kicker">✦ 无尽暗蚀裂隙</span>
    <strong data-rift-floor>第 1 层</strong>
    <em data-rift-sub>剩余敌群 · 0</em>
  `
  shell.append(riftBannerHud)
  const riftFloorEl = riftBannerHud.querySelector<HTMLElement>('[data-rift-floor]')!
  const riftSubEl = riftBannerHud.querySelector<HTMLElement>('[data-rift-sub]')!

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
      <div class="metric metric-status"><span data-status-label>HP / RAGE</span><strong data-status>100 / 0</strong></div>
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
      <strong data-location-name>THE GLOAM SANCTUM</strong>
      <span data-location-sub>TIER I · ASHEN WARDEN DUNGEON</span>
    </div>
  `
  shell.append(location)

  const portraitNotice = document.createElement('div')
  portraitNotice.className = 'portrait-notice'
  portraitNotice.setAttribute('role', 'status')
  portraitNotice.innerHTML = `
    <span>横屏可看得更远，竖屏也能继续玩</span>
    <button type="button" data-dismiss-portrait aria-label="关闭横屏提示">✕</button>
  `
  shell.append(portraitNotice)

  const controls = document.createElement('div')
  controls.className = 'controls-hint'
  controls.innerHTML = `
    <span><kbd>WASD</kbd> 移动</span>
    <span><kbd>SPACE</kbd> 闪避</span>
    <span><kbd>Q</kbd> 血瓶</span>
    <span><kbd>R</kbd> 大招</span>
    <span><kbd>1</kbd>–<kbd>4</kbd> 技能</span>
    <span><kbd>I</kbd> 装备</span>
    <span><kbd>H</kbd> 魔匣</span>
    <span><kbd>K</kbd> 技能</span>
    <span><kbd>T</kbd> 天赋</span>
    <span><kbd>G</kbd> 宝石</span>
    <span><kbd>B</kbd> 悬赏</span>
    <span><kbd>C</kbd> 英雄</span>
    <span><kbd>ESC</kbd> 菜单</span>
    <span>左键 普攻</span>
  `
  shell.append(controls)

  root.replaceChildren(shell)

  const fpsValue = debugPanel.querySelector<HTMLElement>('[data-fps]')
  const positionValue = debugPanel.querySelector<HTMLElement>('[data-position]')
  const entityValue = debugPanel.querySelector<HTMLElement>('[data-entity]')
  const statusLabel = debugPanel.querySelector<HTMLElement>('[data-status-label]')
  const statusValue = debugPanel.querySelector<HTMLElement>('[data-status]')
  const speedValue = debugPanel.querySelector<HTMLElement>('[data-speed]')
  const renderValue = debugPanel.querySelector<HTMLElement>('[data-render]')
  const webglValue = debugPanel.querySelector<HTMLElement>('[data-webgl]')
  const heldValue = debugPanel.querySelector<HTMLElement>('[data-held]')
  const actionValue = debugPanel.querySelector<HTMLElement>('[data-actions]')
  const heroPortraitEl = topRightCluster.querySelector<HTMLElement>('[data-hero-portrait]')
  const classIconEl = combatHud.querySelector<HTMLElement>('[data-class-icon]')
  const levelValue = combatHud.querySelector<HTMLElement>('[data-level-value]')
  const classLabel = combatHud.querySelector<HTMLElement>('[data-class-label]')
  const healthValue = combatHud.querySelector<HTMLElement>('[data-health-value]')
  const healthFill = combatHud.querySelector<HTMLElement>('[data-health-fill]')
  const healthDrain = combatHud.querySelector<HTMLElement>('[data-health-drain]')
  const shieldFill = combatHud.querySelector<HTMLElement>('[data-shield-fill]')
  const resourceLabel = combatHud.querySelector<HTMLElement>('[data-resource-label]')
  const resourceValue = combatHud.querySelector<HTMLElement>('[data-resource-value]')
  const resourceFill = combatHud.querySelector<HTMLElement>('[data-resource-fill]')
  const xpValue = combatHud.querySelector<HTMLElement>('[data-xp-value]')
  const xpFill = combatHud.querySelector<HTMLElement>('[data-xp-fill]')
  const hudBuffs = combatHud.querySelector<HTMLElement>('[data-hud-buffs]')
  const flaskButton = bottomLeftCluster.querySelector<HTMLButtonElement>('[data-flask-button]')
  const flaskCharges = bottomLeftCluster.querySelector<HTMLElement>('[data-flask-charges]')
  const flaskFill = bottomLeftCluster.querySelector<HTMLElement>('[data-flask-fill]')
  const dodgeQuickButton = bottomLeftCluster.querySelector<HTMLButtonElement>('[data-dodge-button]')
  const dodgeQuickFill = bottomLeftCluster.querySelector<HTMLElement>('[data-dodge-fill]')
  const guardQuickButton = bottomLeftCluster.querySelector<HTMLButtonElement>('[data-guard-button]')
  const counterTag = bottomLeftCluster.querySelector<HTMLElement>('[data-counter-tag]')
  const helliquaryQuickButton = bottomLeftCluster.querySelector<HTMLButtonElement>('[data-open-helliquary-quick]')
  const gemsQuickButton = bottomLeftCluster.querySelector<HTMLButtonElement>('[data-open-gems-quick]')
  const bountiesQuickButton = bottomLeftCluster.querySelector<HTMLButtonElement>('[data-open-bounties-quick]')
  const bountyQuickBadge = bottomLeftCluster.querySelector<HTMLElement>('[data-bounty-quick-badge]')
  const hudGold = topRightCluster.querySelector<HTMLElement>('[data-hud-gold]')
  const bagToggle = topRightCluster.querySelector<HTMLButtonElement>('[data-bag-toggle]')
  const bagCount = topRightCluster.querySelector<HTMLElement>('[data-bag-count]')
  const classToggle = topRightCluster.querySelector<HTMLButtonElement>('[data-class-toggle]')
  const menuToggle = topRightCluster.querySelector<HTMLButtonElement>('[data-menu-toggle]')
  const locationName = location.querySelector<HTMLElement>('[data-location-name]')
  const locationSub = location.querySelector<HTMLElement>('[data-location-sub]')
  const dismissPortrait = portraitNotice.querySelector<HTMLButtonElement>('[data-dismiss-portrait]')
  const ultimateButton = desktopSkillBar.querySelector<HTMLButtonElement>('[data-ultimate-button]')
  const ultimateMeta = desktopSkillBar.querySelector<HTMLElement>('[data-ultimate-meta]')
  const ultimateName = desktopSkillBar.querySelector<HTMLElement>('[data-ultimate-name]')
  const ultimateFill = desktopSkillBar.querySelector<HTMLElement>('[data-ultimate-fill]')
  const streakCountEl = killStreakHud.querySelector<HTMLElement>('[data-streak-count]')
  const streakLabelEl = killStreakHud.querySelector<HTMLElement>('[data-streak-label]')
  const streakFillEl = killStreakHud.querySelector<HTMLElement>('[data-streak-fill]')

  if (
    !fpsValue
    || !positionValue
    || !entityValue
    || !statusLabel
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
    || !shieldFill
    || !resourceLabel
    || !resourceValue
    || !resourceFill
    || !xpValue
    || !xpFill
    || !hudBuffs
    || !flaskButton
    || !flaskCharges
    || !flaskFill
    || !hudGold
    || !bagToggle
    || !bagCount
    || !classToggle
    || !menuToggle
    || !locationName
    || !locationSub
    || !dismissPortrait
    || !ultimateButton
    || !ultimateMeta
    || !ultimateName
    || !ultimateFill
    || !streakCountEl
    || !streakLabelEl
    || !streakFillEl
  ) {
    throw new Error('The performance panel is missing a required field.')
  }

  const handleDismissPortrait = (): void => {
    portraitNotice.classList.add('is-dismissed')
  }
  dismissPortrait.addEventListener('click', handleDismissPortrait)

  const desktopSkillEls = new Map<SkillActionSlot, {
    button: HTMLButtonElement
    icon: HTMLElement
    name: HTMLElement
    meta: HTMLElement
    fill: HTMLElement
  }>()
  for (const slot of SKILL_SLOTS) {
    const button = desktopSkillBar.querySelector<HTMLButtonElement>(`[data-skill-slot="${slot}"]`)
    const icon = desktopSkillBar.querySelector<HTMLElement>(`[data-skill-icon="${slot}"]`)
    const name = desktopSkillBar.querySelector<HTMLElement>(`[data-skill-name="${slot}"]`)
    const meta = desktopSkillBar.querySelector<HTMLElement>(`[data-skill-meta="${slot}"]`)
    const fill = desktopSkillBar.querySelector<HTMLElement>(`[data-skill-fill="${slot}"]`)
    if (!button || !icon || !name || !meta || !fill) throw new Error(`Missing skill bar slot ${slot}`)
    desktopSkillEls.set(slot, { button, icon, name, meta, fill })
  }
  let renderedSkillIconsClass: PlayerClassId | null = null

  debugPanel.hidden = !roster.settings.showTelemetry

  const getEffectivePixelRatio = (): number => {
    const cap = RENDER_QUALITY_PIXEL_RATIO[roster.settings.renderQuality]
    return Math.min(window.devicePixelRatio || 1, cap)
  }

  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(getEffectivePixelRatio())
  renderer.setSize(window.innerWidth, window.innerHeight, false)
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.96
  renderer.info.autoReset = false

  const scene = new Scene()
  const disposeIBL = attachCathedralIBL(renderer, scene)
  const initialTerrain = worldForDungeon(roster.selectedDungeon)
  let environment = createEnvironment(scene, initialTerrain, roster.selectedDungeon)
  let heroShadowTarget: PlayerProxy | null = null
  const syncShadows = (): void => {
    const isTouch = window.matchMedia('(pointer: coarse)').matches
    setMoonShadows(renderer, environment.moonlight, roster.settings.renderQuality, isTouch)
    // Skip expensive 230k-triangle hero shadow-map passes on mobile touch / LOW quality for silky FPS
    const castHeroShadow = roster.settings.renderQuality === 'high' && !isTouch
    if (heroShadowTarget?.rig.glbController) {
      heroShadowTarget.rig.glbController.root.traverse((obj) => {
        if ((obj as { isMesh?: boolean }).isMesh) obj.castShadow = castHeroShadow
      })
    }
  }
  syncShadows()
  environment.setAtmosphere(roster.selectedDungeon)

  const gameState = createGameState(roster.selectedClass)
  let playerEntity = getPlayerEntity(gameState)
  let derivedStats: DerivedStats = computeDerivedStats(
    profile.progression.level,
    profile.inventory.equipment,
    roster.selectedClass,
    profile.talents,
    profile.gems,
  )
  applyDerivedStats(playerEntity, derivedStats, true)

  const dungeonState = createDungeonState(roster.selectedDungeon, Boolean(roster.bloodMoon))
  const dungeonWorld = createDungeonWorld(initialTerrain)
  const dungeonPresentation: DungeonPresentation = createDungeonPresentation(scene)
  let dungeonShrines = createDungeonShrines(randomSource)
  const shrinePresentation = new ShrinePresentation(scene)
  shrinePresentation.syncShrines(dungeonShrines)
  const rewardState = createRewardState()
  const dropPresentation = new DropPresentation(scene)
  const effectPresentation = new EffectPresentation(scene)
  const combatVfx = new CombatVfxSystem(scene)
  const combatTrails = new CombatTrailSystem(scene)
  const ambientWeather = new AmbientWeatherSystem(scene)
  const sanctumCamp = new SanctumCampPresentation(scene)
  const worldPortals = new WorldPortalSystem(scene)
  const zoneTransferPortals = new ZoneTransferPortalSystem(scene, roster.selectedDungeon)
  const zoneRespawn = createZoneRespawnState()
  let portalChannelId: string | null = null
  let portalChannelElapsed = 0
  let portalArrivalCooldown = 2.0
  const destructibleUrns = new DestructibleUrnSystem(scene, roster.selectedDungeon)
  const roomHazard = createRoomHazard()
  const roomHazardVisual = new RoomHazardVisual()
  scene.add(roomHazardVisual)
  let dodgeTrailTimer = 0

  // 3D Target Lock Ground Reticle (highlights nearest alive hostile within 9m)
  const targetLockMat = new MeshBasicMaterial({
    color: 0xffc84a,
    transparent: true,
    opacity: 0.78,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  const targetLockRing = new Mesh(new RingGeometry(0.68, 0.84, 6, 1), targetLockMat)
  targetLockRing.rotation.x = -Math.PI / 2
  targetLockRing.position.y = 0.04
  targetLockRing.visible = false
  scene.add(targetLockRing)

  // 3D Translucent Aegis Shield Arc displayed in front of Hero while Guarding or Counter-Ready
  const guardAegisMat = new MeshBasicMaterial({
    color: 0x70c8ff,
    transparent: true,
    opacity: 0.42,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  const guardAegisMesh = new Mesh(
    new CylinderGeometry(0.95, 0.82, 1.35, 16, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
    guardAegisMat,
  )
  guardAegisMesh.visible = false
  scene.add(guardAegisMesh)

  // 3D Ritual Beacon Capture Circle (Gate of Mists inspired Capture / Lantern objective)
  const ritualBeaconState = createRitualBeaconState()
  const ritualRingMesh = new Mesh(
    new RingGeometry(ritualBeaconState.radius - 0.14, ritualBeaconState.radius, 40, 1),
    new MeshBasicMaterial({
      color: 0xffd25a,
      transparent: true,
      opacity: 0.72,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  )
  ritualRingMesh.rotation.x = -Math.PI / 2
  ritualRingMesh.position.set(ritualBeaconState.x, 0.045, ritualBeaconState.z)
  ritualRingMesh.visible = false
  scene.add(ritualRingMesh)

  const ritualFillMesh = new Mesh(
    new CircleGeometry(ritualBeaconState.radius - 0.14, 36),
    new MeshBasicMaterial({
      color: 0xffb842,
      transparent: true,
      opacity: 0.28,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  )
  ritualFillMesh.rotation.x = -Math.PI / 2
  ritualFillMesh.position.set(ritualBeaconState.x, 0.038, ritualBeaconState.z)
  ritualFillMesh.scale.setScalar(0.05)
  ritualFillMesh.visible = false
  scene.add(ritualFillMesh)
  let player = createPlayer(roster.selectedClass)
  heroShadowTarget = player
  syncEquipment(player, profile.inventory.equipment)
  applyGemResonanceVisual(player, getTotalGemRank(profile.gems))
  applyHeroTransmogVisual(player, ensureReliquaryState(profile).activeTransmog)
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
    player.rig.glbUnsubscribe?.()
    player.rig.glbController?.dispose()
    scene.remove(player.root)
    disposeObject3D(player.root)
    player = createPlayer(classId)
    heroShadowTarget = player
    syncEquipment(player, profile.inventory.equipment)
    applyGemResonanceVisual(player, getTotalGemRank(profile.gems))
    applyHeroTransmogVisual(player, ensureReliquaryState(profile).activeTransmog)
    scene.add(player.root)
    syncPlayerPresentation()
  }
  syncPlayerPresentation()

  const enemyPresentations = new Map<EntityId, EnemyPresentation>()
  let bossPresentation: BossPresentation | null = null
  let visibleBossId: number | null = null
  const floatingText = new FloatingCombatText(shell)
  const combatSystem = new CombatSystem(dungeonWorld.collisionWorld)

  const syncDungeonPresentationMeta = (): void => {
    const route = getDungeonRoute(roster.selectedDungeon)
    const isBloodMoon = Boolean(roster.bloodMoon)
    if (environment.id !== route.id) {
      const terrain = worldForDungeon(route.id)
      environment.dispose()
      dungeonWorld.setLayout(terrain)
      environment = createEnvironment(scene, terrain, route.id)
      syncShadows()
    }
    environment.setAtmosphere(route.id, isBloodMoon)
    ambientWeather.setAtmosphere(route.id, isBloodMoon)
    zoneTransferPortals.rebuildForDungeon(route.id)
    combatSystem.setHostileDamageMultiplier(
      route.damageMultiplier * (isBloodMoon ? BLOOD_MOON_MODIFIER.damageMultiplier : 1),
    )
    locationName.textContent = `${route.zhName} · Lv.${route.fixedLevel}`
    locationSub.textContent = isBloodMoon ? `${route.zhSubtitle} · 血月降临` : route.zhSubtitle
  }
  syncDungeonPresentationMeta()

  const notifications = createNotifications(shell)
  const gemRevealOverlay = createGemRevealOverlay(shell)
  const combatOrbs = createCombatOrbState()
  const combatOrbPresentation = createCombatOrbPresentation(scene)
  const worldEvents = createWorldEventsState()

  // Live 3D Treasure Goblin rig (loads our Blender 5.3 treasureGoblin.glb!) + golden aura ring
  const goblinGroup = new Group()
  goblinGroup.visible = false
  const goblinAura = new Mesh(
    new RingGeometry(0.55, 0.82, 24),
    new MeshBasicMaterial({
      color: 0xffd54a,
      transparent: true,
      opacity: 0.72,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  )
  goblinAura.rotation.x = -Math.PI / 2
  goblinAura.position.y = 0.05
  goblinGroup.add(goblinAura)
  const goblinFallback = new Mesh(
    new SphereGeometry(0.45, 12, 10),
    new MeshStandardMaterial({ color: 0xd4a438, emissive: 0x6b4a0c, roughness: 0.35, metalness: 0.65 }),
  )
  goblinFallback.position.y = 0.55
  goblinGroup.add(goblinFallback)
  scene.add(goblinGroup)
  void loadTreasureGoblinModel().then((model) => {
    if (!model) return
    goblinFallback.visible = false
    model.scale.setScalar(1.05)
    goblinGroup.add(model)
  })

  // Live 3D Cursed Chest shrine mesh
  const cursedChestGroup = new Group()
  cursedChestGroup.visible = false
  const chestBox = new Mesh(
    new BoxGeometry(0.86, 0.54, 0.56),
    new MeshStandardMaterial({ color: 0x54121c, emissive: 0x4a0c18, roughness: 0.34, metalness: 0.62 }),
  )
  chestBox.position.y = 0.32
  const chestTrim = new Mesh(
    new BoxGeometry(0.92, 0.14, 0.62),
    new MeshStandardMaterial({ color: 0xd8a446, emissive: 0x8a5210, roughness: 0.25, metalness: 0.86 }),
  )
  chestTrim.position.y = 0.52
  const chestRing = new Mesh(
    new RingGeometry(0.9, 1.18, 28),
    new MeshBasicMaterial({
      color: 0xff3b58,
      transparent: true,
      opacity: 0.65,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  )
  chestRing.rotation.x = -Math.PI / 2
  chestRing.position.y = 0.05
  cursedChestGroup.add(chestBox, chestTrim, chestRing)
  scene.add(cursedChestGroup)

  const worldMapOverlay = createWorldMapOverlay(shell, {
    onTeleport(targetId) {
      if (targetId === roster.selectedDungeon && !endlessRift.active && !bossRush.active) {
        notifications.notify('已在目标区域', 'info', `当前位于 ${getDungeonRoute(targetId).zhName}`)
        return
      }
      audioEngine.play('waypoint-warp')
      switchDungeon(targetId)
      const dest = getDungeonRoute(targetId)
      notifications.notify(`传送点跃迁 · ${dest.zhName}`, 'legendary', `Lv.${dest.fixedLevel} ${dest.realmLabel} · 区域首领：${dest.zhBossName}`)
    },
    onClose: () => syncModalPause(),
  })

  const openWorldMap = (): void => {
    if (runResultOverlay.isVisible) return
    if (worldMapOverlay.isOpen) {
      worldMapOverlay.close()
      return
    }
    if (inventoryPanel.isOpen) inventoryPanel.close()
    if (classSelectPanel.isOpen) classSelectPanel.close()
    if (pauseMenu.isOpen) pauseMenu.close()
    if (reliquaryOverlay.isOpen) reliquaryOverlay.close()
    if (waystoneOverlay.isOpen) waystoneOverlay.close()
    audioEngine.play('ui-click')
    worldMapOverlay.open({
      currentDungeon: roster.selectedDungeon,
      heroLevel: profile.progression.level,
      combatRating: computeHeroPowerScore(profile),
      activeEventText: worldEvents.goblin.active
        ? `宝藏哥布林现身于 ${worldEvents.goblin.areaName}（剩余 ${Math.ceil(worldEvents.goblin.remainingSeconds)}s）`
        : worldEvents.cursedChest.active
          ? `远古诅咒宝箱位于 ${worldEvents.cursedChest.areaName}`
          : null,
    })
    syncModalPause()
  }

  const minimap = createTacticalMinimap(shell, dungeonWorld.collisionWorld, openWorldMap)
  const killStreak = createKillStreakState()
  const styleRank = createStyleRankState()
  const endlessRift = createEndlessRiftState()
  const bossRush = createBossRushState()
  let activeLegendaryPowers = new Set<LegendaryPowerId>()
  let stormreaverArmed = false
  let undyingVigorCooldown = 0
  let runXpGained = 0
  let runGoldGained = 0
  let runItemsFound = 0
  let runLevelsGained = 0
  let runElapsedSeconds = 0
  let runDamageDealt = 0
  let runHighestHit = 0
  let runParries = 0
  let runPoiseBreaks = 0
  let cameraShake = 0
  let fovKick = 0
  let baseResponsiveFov = BASE_CAMERA_FOV
  let delayedHealthFraction = 1
  let hitStopRemaining = 0
  let slowMoRemaining = 0
  let slowMoScale = 1
  let damageFlashRemaining = 0
  let pendingFlaskClick = false
  let pendingUltimateClick = false
  let runBlessings: BlessingId[] = []
  let merchantState = createMerchantState()
  let activeChamberOath: ChamberOathId | null = null
  let chamberChoicePrompted = false
  let bossIntroShown = false
  let bossIntroRemaining = 0
  let grantedCombatBlessing = false
  let grantedEliteBlessing = false
  let runEnded = false
  let pausedByInventory = false

  const formatSaveStatus = (): string => {
    if (!repository) return '存档 · 仅本次会话'
    if (repository.kind === 'memory') return '存档 · 离线临时模式'
    const prefix = saveBackendLabel === 'CLOUD' ? '云端存档' : saveBackendLabel ? saveBackendLabel : '本地存档'
    const stats = saveScheduler?.getStats()
    if (stats?.lastError) return `存档异常 (${stats.lastError})`
    if (stats?.pending) return `${prefix} · 同步中…`
    if (stats?.lastSavedAt) return `${prefix} · 已同步 (${stats.lastSavedAt.slice(11, 19)})`
    return initialLoad?.status === 'loaded' || initialLoad?.status === 'migrated'
      ? `${prefix} · 已载入`
      : `${prefix} · 就绪`
  }

  const refreshInventoryPanel = (): void => {
    inventoryPanel.render({
      profile,
      stats: derivedStats,
      saveStatus: formatSaveStatus(),
    })
    const classTitle = getClassDefinition(roster.selectedClass).name
    pauseMenu.render({
      showTelemetry: roster.settings.showTelemetry,
      renderQuality: roster.settings.renderQuality,
      selectedDungeon: roster.selectedDungeon,
      bloodMoon: Boolean(roster.bloodMoon),
      isFullscreen: isFullscreenActive(),
      uiMode: uiModePref,
      audio: audioEngine.getSettings(),
      audioState: audioEngine.getState(),
      saveStatus: formatSaveStatus(),
      className: characterName ? `${characterName} (${classTitle})` : classTitle,
      level: profile.progression.level,
      clears: profile.dungeon.clears,
      reliquaryKeys: ensureReliquaryState(profile).keys,
      bestRiftFloor: profile.dungeon.bestRiftFloor ?? 0,
    })
    if (reliquaryOverlay.isOpen) {
      reliquaryOverlay.render({
        reliquary: ensureReliquaryState(profile),
        gold: profile.gold,
      })
    }
  }

  const checkAchievements = (): void => {
    const unlocked = evaluateAchievements(profile)
    for (const def of unlocked) {
      audioEngine.play('reliquary-legendary')
      notifications.notify(
        `成就达成 · ${def.zhName}`,
        'legendary',
        `解锁称号「${def.titleReward}」· 悬赏页领取 +${def.rewardGold}G / +${def.rewardKeys}秘钥`,
      )
    }
    if (unlocked.length > 0) requestSave('checkpoint')
  }

  const syncDerivedStats = (healToFull = false): void => {
    activeLegendaryPowers = resolveEffectiveLegendaryPowers(profile)
    const blessingTotals = computeRunBlessingTotals(runBlessings)
    const merchantBonuses = computeMerchantRunBonuses(merchantState)
    const midasBonus = activeLegendaryPowers.has('midasCrown')
      && (runBlessings.length > 0 || (merchantState.purchased.crimsonElixir ?? 0) > 0)
      ? 10
      : 0
    const combinedRunBonuses = {
      ...blessingTotals,
      damagePercent: blessingTotals.damagePercent + merchantBonuses.damagePercent + midasBonus,
      critChance: blessingTotals.critChance + merchantBonuses.critChance,
    }
    derivedStats = computeDerivedStats(
      profile.progression.level,
      profile.inventory.equipment,
      roster.selectedClass,
      profile.talents,
      profile.gems,
      combinedRunBonuses,
      profile.skillRune,
      {
        helliquary: getHelliquaryBonuses(profile),
        paragonTree: profile.activeParagonTree ?? 'vanquisher',
      },
    )
    applyDerivedStats(playerEntity, derivedStats, healToFull)
    combatSystem.setThunderEdgeEnabled(blessingTotals.lightningOn3rdHit)
    syncEquipment(player, profile.inventory.equipment)
    applyGemResonanceVisual(player, getTotalGemRank(profile.gems))
    applyHeroTransmogVisual(player, ensureReliquaryState(profile).activeTransmog)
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

  const triggerAegisReflect = (pos: Readonly<{ x: number; y: number; z: number }>): void => {
    gameState.areaEffects.push({
      id: allocateEffectId(gameState),
      ownerId: playerEntity.id,
      kind: 'sunderCleave',
      x: pos.x,
      z: pos.z,
      radius: 3.6,
      damage: 38,
      slowDuration: 0,
      delayRemaining: 0,
      totalDelay: 0,
      resolved: false,
      visualRemaining: 0.34,
      totalVisual: 0.34,
      isGemProc: true,
    })
    const healAmt = Math.round(playerEntity.components.health.maximum * 0.08)
    playerEntity.components.health.current = Math.min(
      playerEntity.components.health.maximum,
      playerEntity.components.health.current + healAmt,
    )
    combatVfx.spawnShockwave(pos.x, pos.z, 0xffd85c, 3.6, 0.32)
    floatingText.spawn(pos, `荆棘反震 +${healAmt}`, 'heal')
  }

  const triggerEclipseSiphon = (): void => {
    for (const slot of SKILL_SLOTS) {
      playerEntity.combat.skills[slot].cooldownRemaining = Math.max(
        0,
        playerEntity.combat.skills[slot].cooldownRemaining - 1.5,
      )
    }
    addUltimateCharge(playerEntity, 15)
    floatingText.spawn(playerEntity.components.transform.position, '暗蚀虹吸 · 急冷!', 'banner')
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
      visibleBossId = null
    }
  }

  const handleCombatEvent = (event: CombatEvent): void => {
    // Basic attack audio plays on attackActive (exact blade-swing / projectile-release frame) to stay 100% locked with VFX & hit timing
    if (event.type !== 'attackStarted') {
      audioEngine.play(event.audioCue)
    }
    const pPos = playerEntity.components.transform.position
    const classVfxColor = playerEntity.classId === 'wizard'
      ? 0x70c8ff
      : playerEntity.classId === 'demonHunter'
        ? 0xff9e44
        : 0xffb85c

    if (event.type === 'perfectParry') {
      triggerScreenFlash('parry')
      cinematicPost?.triggerChromaKick(0.011)
      hitStopRemaining = Math.max(hitStopRemaining, 0.065)
      slowMoRemaining = Math.max(slowMoRemaining, 0.28)
      slowMoScale = 0.32
      cameraShake = Math.max(cameraShake, 0.26)
      fovKick = Math.max(fovKick, 1.8)
      addStyleScore(styleRank, 28, true)
      runParries += 1
      ensureAchievementState(profile).totalParries += 1
      checkAchievements()
      combatVfx.spawnShockwave(pPos.x, pPos.z, 0xffe066, 3.2, 0.36)
      combatVfx.spawnHitBurst(pPos.x, 1.1, pPos.z, 0xfff0a0, 14, 1.3)
      floatingText.spawn(pPos, '完美弹反 · 反击!', 'banner')
      if (activeLegendaryPowers.has('aegisReflect')) {
        triggerAegisReflect(pPos)
      }
      return
    }
    if (event.type === 'guardBlocked') {
      cameraShake = Math.max(cameraShake, 0.12)
      combatVfx.spawnShockwave(pPos.x, pPos.z, 0x70b8ff, 1.7, 0.22)
      floatingText.spawn(pPos, `格挡 -${event.reducedDamage}`, 'normal')
      if (activeLegendaryPowers.has('aegisReflect')) {
        triggerAegisReflect(pPos)
      }
      return
    }
    if (event.type === 'perfectDodge') {
      triggerScreenFlash('dodge')
      hitStopRemaining = Math.max(hitStopRemaining, 0.045)
      slowMoRemaining = Math.max(slowMoRemaining, 0.2)
      slowMoScale = 0.42
      fovKick = Math.max(fovKick, 1.4)
      addStyleScore(styleRank, 22, true)
      combatVfx.spawnShockwave(pPos.x, pPos.z, 0x7ef2ff, 2.5, 0.28)
      combatTrails.spawnDodgeAfterimage(pPos.x, pPos.y, pPos.z, playerEntity.components.transform.rotationY, 0xffe88c, true)
      floatingText.spawn(pPos, '极限闪避!', 'banner')
      if (activeLegendaryPowers.has('eclipseSiphon')) {
        triggerEclipseSiphon()
      }
      if (activeLegendaryPowers.has('aegisReflect')) {
        triggerAegisReflect(pPos)
      }
      return
    }
    if (event.type === 'poiseBroken') {
      const brokenTarget = gameState.entities.get(event.targetId)
      runPoiseBreaks += 1
      addStyleScore(styleRank, 24, false)
      if (activeLegendaryPowers.has('eclipseSiphon')) {
        triggerEclipseSiphon()
      }
      if (brokenTarget) {
        const bp = brokenTarget.components.transform.position
        combatVfx.spawnRuneArray(bp.x, bp.z, 0xffc845, 2.8, 0.72)
        combatVfx.spawnShockwave(bp.x, bp.z, 0xffd24d, 3.0, 0.34)
        floatingText.spawn(bp, '重创眩晕!', 'banner')
        if (brokenTarget.kind === 'boss') {
          slowMoRemaining = Math.max(slowMoRemaining, 0.34)
          slowMoScale = 0.28
        }
      }
      hitStopRemaining = Math.max(hitStopRemaining, 0.055)
      cameraShake = Math.max(cameraShake, 0.25)
      return
    }
    if (event.type === 'bossPhaseTwo') {
      audioEngine.play('boss-enrage-sting')
      cinematicPost?.triggerChromaKick(0.014)
      hitStopRemaining = Math.max(hitStopRemaining, 0.065)
      cameraShake = Math.max(cameraShake, 0.36)
      fovKick = Math.max(fovKick, 2.6)
      let activeBossType: string = 'ashenWarden'
      for (const entity of gameState.entities.values()) {
        if (entity.kind === 'boss' && !entity.components.health.isDead) {
          activeBossType = entity.bossType
          break
        }
      }
      const phaseTint = activeBossType === 'astralHierophant'
        ? 0xb866ff
        : activeBossType === 'moltenColossus'
          ? 0xff7c24
          : 0xff3b47
      combatVfx.spawnRuneArray(event.x, event.z, phaseTint, 4.4, 1.1)
      combatVfx.spawnShockwave(event.x, event.z, phaseTint, 4.8, 0.5)
      floatingText.spawn({ x: event.x, y: 1.2, z: event.z }, '狂暴觉醒 · 暗蚀禁卫降临!', 'banner')
      notifications.notify('首领二阶段狂暴', 'warning', '暗蚀禁卫已降临战场 · 注意追踪预警!')
      return
    }
    if (event.type === 'bossTrackingCast') {
      let activeBossType: string = 'ashenWarden'
      for (const entity of gameState.entities.values()) {
        if (entity.kind === 'boss' && !entity.components.health.isDead) {
          activeBossType = entity.bossType
          break
        }
      }
      if (activeBossType === 'moltenColossus') audioEngine.play('boss-telegraph-molten')
      else if (activeBossType === 'astralHierophant') audioEngine.play('boss-telegraph-astral')
      combatVfx.spawnShockwave(event.x, event.z, activeBossType === 'astralHierophant' ? 0xc47cff : 0xff3b47, 2.4, 0.45)
      return
    }
    const smashNearbyUrns = (cx: number, cz: number, rad = 2.2): void => {
      const broken = destructibleUrns.smashInRadius(cx, cz, rad)
      for (const u of broken) {
        audioEngine.play('urn-break')
        combatVfx.spawnHitBurst(u.x, 0.55, u.z, 0xe8b864, 10, 1.05)
        const hp = playerEntity.components.health
        if (!hp.isDead && hp.current / Math.max(1, hp.maximum) < 0.85) {
          const healAmt = Math.max(8, Math.round(hp.maximum * 0.15))
          hp.current = Math.min(hp.maximum, hp.current + healAmt)
          combatVfx.spawnShockwave(u.x, u.z, 0x5ee39a, 1.5, 0.28)
          floatingText.spawn({ x: u.x, y: 0.65, z: u.z }, `+${healAmt} 生命球!`, 'heal')
        } else if ((u.id % 2) === 0) {
          const goldAmt = 24 + profile.progression.level * 3
          profile.gold += goldAmt
          runGoldGained += goldAmt
          floatingText.spawn({ x: u.x, y: 0.65, z: u.z }, `+${goldAmt}G`, 'gold')
        } else {
          playerEntity.combat.ultimate.charge = Math.min(100, playerEntity.combat.ultimate.charge + 12)
          combatVfx.spawnShockwave(u.x, u.z, 0xffd24d, 1.4, 0.26)
          floatingText.spawn({ x: u.x, y: 0.65, z: u.z }, '+12% 绝技能量', 'banner')
        }
      }
    }
    if (event.type === 'dodgeStarted') {
      smashNearbyUrns(pPos.x, pPos.z, 1.85)
      combatVfx.spawnShockwave(pPos.x, pPos.z, classVfxColor, 1.65, 0.24)
      combatVfx.spawnHitBurst(pPos.x, 0.35, pPos.z, classVfxColor, 6, 0.85)
      combatTrails.spawnDodgeAfterimage(pPos.x, pPos.y, pPos.z, playerEntity.components.transform.rotationY, classVfxColor, false)
      dodgeTrailTimer = 0.09
      return
    }
    if (event.type === 'ultimateActivated') {
      const def = ULTIMATE_DEFINITIONS[event.classId]
      cameraShake = Math.max(cameraShake, 0.38)
      fovKick = Math.max(fovKick, 2.8)
      hitStopRemaining = Math.max(hitStopRemaining, 0.06)
      if (event.classId === 'wizard') {
        combatVfx.spawnSkyBladeBarrage(pPos.x, pPos.z, 0x70e0ff, 0xe8d0ff)
        combatVfx.spawnFrostNova(pPos.x, pPos.z)
      } else if (event.classId === 'demonHunter') {
        combatVfx.spawnSkyBladeBarrage(pPos.x, pPos.z, 0xff9438, 0xff4658)
        combatVfx.spawnShadowBurst(pPos.x, pPos.z, 0xff6248, 0xffd25a)
      } else {
        combatVfx.spawnSkyBladeBarrage(pPos.x, pPos.z, 0xff7e2e, 0xffe066)
        combatVfx.spawnWhirlwindRing(pPos.x, pPos.z, 0xff6a24, 0xffe272)
      }
      combatVfx.spawnAncientGodSeal(pPos.x, pPos.z, event.classId === 'wizard' ? 0x7ae2ff : event.classId === 'demonHunter' ? 0xff5a6a : 0xffdc6e)
      floatingText.spawn(pPos, `${def.zhName}!`, 'banner')
      triggerScreenFlash('ultimate')
      cinematicPost?.triggerChromaKick(0.013)
      notifications.notify(`${def.zhName}觉醒`, 'legendary', '+40% 伤害 · +25% 移速 · 霸体护盾')
      return
    }
    if (event.type === 'attackActive' && event.attackerId === playerEntity.id) {
      const facingY0 = playerEntity.components.transform.rotationY
      const fwdX = Math.sin(facingY0)
      const fwdZ = Math.cos(facingY0)
      smashNearbyUrns(pPos.x + fwdX * 1.15, pPos.z + fwdZ * 1.15, event.reach)
      const tmId = ensureReliquaryState(profile).activeTransmog
      const tmAccent = tmId !== 'default' ? HERO_TRANSMOGS[tmId].accentHex : null
      const weaponRarity = profile.inventory.equipment.weapon?.rarity
      const weaponRarityHex = weaponRarity === 'legendary'
        ? 0xff7a24
        : weaponRarity === 'rare'
          ? 0xffd466
          : weaponRarity === 'magic'
            ? 0x6ab4ff
            : null
      if (playerEntity.classId === 'barbarian') {
        const stage = event.comboStage
        const arcHex = tmAccent ?? weaponRarityHex ?? (stage === 3 ? 0xff7b33 : classVfxColor)
        // Center crescent slash along the forward sword reach so VFX visually matches exact damage reach!
        const arcX = pPos.x + fwdX * 0.45
        const arcZ = pPos.z + fwdZ * 0.45
        const visualRadius = event.reach * (stage === 3 ? 0.86 : 0.82)
        combatVfx.spawnSlashArc(arcX, arcZ, facingY0, arcHex, visualRadius, stage)
        combatTrails.spawnBladeArc(arcX, pPos.y, arcZ, facingY0, event.reach, arcHex, stage)
        if (stage === 3) {
          combatVfx.spawnShockwave(pPos.x + fwdX * 1.45, pPos.z + fwdZ * 1.45, arcHex, 2.35, 0.28)
          cameraShake = Math.max(cameraShake, 0.14)
        }
      } else {
        // Crisp muzzle surge ring fired on exact projectile release frame!
        const mx = pPos.x + fwdX * 0.72
        const mz = pPos.z + fwdZ * 0.72
        combatVfx.spawnHitBurst(mx, 1.08, mz, tmAccent ?? weaponRarityHex ?? classVfxColor, 7, 0.88)
      }
    }
    if (event.type === 'entityDefeated' && event.attackerId === playerEntity.id) {
      const deadTarget = gameState.entities.get(event.targetId)
      if (deadTarget) {
        const dp = deadTarget.components.transform.position
        const isHighTier = deadTarget.kind === 'boss' || (deadTarget.kind === 'enemy' && deadTarget.enemyType === 'ashenReaverElite')
        combatVfx.spawnHitBurst(dp.x, 0.9, dp.z, isHighTier ? 0xff9633 : 0xd9483b, isHighTier ? 18 : 11, isHighTier ? 1.4 : 1.05)
        combatVfx.spawnBloodDecal(dp.x, dp.z, isHighTier ? 0xff6230 : 0xa81c2e, isHighTier ? 1.85 : 1.1)
        combatTrails.spawnGroundScorch(dp.x, dp.z, isHighTier ? 1.75 : 1.0, isHighTier ? 0xff7838 : 0xb82e24)
        if (deadTarget.kind === 'enemy' && deadTarget.combat.eliteAffix === 'molten') {
          floatingText.spawn(dp, '灼炎新星即将引爆!', 'banner')
          combatVfx.spawnShockwave(dp.x, dp.z, 0xff5a28, 2.6, 0.45)
        }
        if (isHighTier) {
          combatVfx.spawnRuneArray(dp.x, dp.z, 0xffb84d, 3.6, 0.95)
          hitStopRemaining = Math.max(hitStopRemaining, 0.068)
          if (deadTarget.kind === 'boss') {
            slowMoRemaining = Math.max(slowMoRemaining, 0.58)
            slowMoScale = 0.24
            combatVfx.spawnSkyBladeBarrage(dp.x, dp.z, 0xffe488, 0xff9a38)
            fovKick = Math.max(fovKick, 3.2)
          }
          cameraShake = Math.max(cameraShake, 0.34)
          fovKick = Math.max(fovKick, 2.4)
        }
      }
      addStyleScore(styleRank, 18, false)
      const count = registerKillStreak(killStreak)
      if (count === 3 || count === 5 || count === 8 || count === 12) {
        floatingText.spawn(
          pPos,
          `${count}连斩 · ${getKillStreakTierLabel(count)}!`,
          'banner',
        )
      }
      // Diablo Immortal physical Health Globes & Elder Rift Progress Orbs!
      const slainEntity = gameState.entities.get(event.targetId)
      const deathPos = slainEntity?.components.transform.position ?? pPos
      const isSpecialKill = slainEntity?.kind === 'boss' || (slainEntity?.kind === 'enemy' && slainEntity.enemyType === 'ashenReaverElite')
      if (isSpecialKill || randomSource.next() < 0.38) {
        spawnCombatOrb(combatOrbs, 'healthGlobe', deathPos.x, deathPos.z, 0.18, randomSource)
      }
      if (endlessRift.active && !endlessRift.guardianSpawned) {
        const orbCount = isSpecialKill ? 2 : 1
        for (let oi = 0; oi < orbCount; oi += 1) {
          spawnCombatOrb(combatOrbs, 'riftProgress', deathPos.x, deathPos.z, isSpecialKill ? 18 : 14, randomSource)
        }
      }
      if (worldEvents.cursedChest.active && worldEvents.cursedChest.triggered) {
        const chestDone = registerCursedChestKill(worldEvents)
        if (chestDone) {
          const cx = worldEvents.cursedChest.x
          const cz = worldEvents.cursedChest.z
          profile.gold += 145
          runGoldGained += 145
          audioEngine.play('legendary-drop')
          combatVfx.spawnShockwave(cx, cz, 0xff9a38, 4.2, 0.5)
          const leg = rollItem(randomSource.next() < 0.65 ? 'legendary' : 'rare', Math.max(1, profile.progression.level + 1), randomSource, () => allocateItemId(profile))
          const drop = spawnDrop(rewardState, leg, cx, cz)
          handleRewardEvent({ type: 'lootDropped', drop })
          spawnCombatOrb(combatOrbs, 'healthGlobe', cx, cz, 0.25, randomSource)
          notifications.notify('远古诅咒宝箱解封！', 'legendary', `+145 金币 · 爆出 ${leg.name}！`)
          requestSave('checkpoint')
        }
      }
    }
    if (event.type === 'attackActive' || event.type === 'skillUsed') {
      // Allow hero attacks & skills to strike active Treasure Goblin cleanly!
      if (worldEvents.goblin.active) {
        const gx = worldEvents.goblin.x
        const gz = worldEvents.goblin.z
        const reach = event.type === 'skillUsed' ? (event.radius ?? 3.6) + 1.2 : 3.2
        if (Math.hypot(gx - pPos.x, gz - pPos.z) <= reach) {
          const hitDmg = Math.round(derivedStats.attackPower * (event.type === 'skillUsed' ? 1.85 : 1.15))
          const gRes = damageTreasureGoblin(worldEvents, hitDmg)
          if (gRes.hit) {
            combatVfx.spawnHitBurst(gx, 0.85, gz, 0xffd54a, 10, 1.15)
            floatingText.spawn({ x: gx, y: 0.9, z: gz }, `${hitDmg}`, 'crit')
            audioEngine.play('crit-hit')
            if (gRes.killed) {
              profile.gold += 220
              runGoldGained += 220
              audioEngine.play('legendary-drop')
              combatVfx.spawnShockwave(gx, gz, 0xffb838, 4.5, 0.55)
              const leg = rollItem('legendary', Math.max(1, profile.progression.level + 1), randomSource, () => allocateItemId(profile))
              const rare = rollItem('rare', Math.max(1, profile.progression.level + 1), randomSource, () => allocateItemId(profile))
              handleRewardEvent({ type: 'lootDropped', drop: spawnDrop(rewardState, leg, gx - 0.55, gz) })
              handleRewardEvent({ type: 'lootDropped', drop: spawnDrop(rewardState, rare, gx + 0.55, gz) })
              spawnCombatOrb(combatOrbs, 'healthGlobe', gx, gz, 0.25, randomSource)
              spawnCombatOrb(combatOrbs, 'goblinCoin', gx, gz, 45, randomSource)
              floatingText.spawn({ x: gx, y: 1.2, z: gz }, '宝藏哥布林伏诛！+220G!', 'banner')
              notifications.notify('远古宝藏哥布林击杀！', 'legendary', `+220 金币 · 必爆传奇 ${leg.name}！`)
              requestSave('checkpoint')
            }
          }
        }
      }
    }
    if (event.type === 'skillUsed') {
      addStyleScore(styleRank, 14, false)
      if (activeLegendaryPowers.has('stormreaverEdge')) stormreaverArmed = true
      cameraShake = Math.max(cameraShake, 0.2)
      fovKick = Math.max(fovKick, 1.45)
      const facingY = playerEntity.components.transform.rotationY
      const tx = event.targetX ?? pPos.x
      const tz = event.targetZ ?? pPos.z
      const rad = event.radius ?? 3.0
      const rng = event.range ?? 10.0
      switch (event.skillId) {
        // Barbarian 4-Skill Signature VFX — anchored to EXACT true damage coordinates & radius!
        case 'sunderCleave':
          combatVfx.spawnWhirlwindRing(tx, tz, 0xff8a30, 0xffe272, rad)
          combatTrails.spawnBladeArc(tx, pPos.y, tz, facingY, rad, 0xff8a30, 3)
          break
        case 'ironRoar':
          combatVfx.spawnSonicRoar(tx, tz, 0xff6e38, rad)
          break
        case 'ruinSlam':
          combatVfx.spawnSkyBladeBarrage(tx, tz, 0xff6824, 0xffd86b)
          combatTrails.spawnGroundScorch(tx, tz, rad * 0.85, 0xff6824)
          cameraShake = Math.max(cameraShake, 0.28)
          break
        case 'bloodWard':
          combatVfx.spawnAegisPillar(tx, tz, 0xff3b58, 0x4be396, rad)
          break
        // Wizard 4-Skill Signature VFX — anchored to EXACT true target coordinates & radius/range!
        case 'eclipseNova':
          combatVfx.spawnRuneArray(tx, tz, 0x70c8ff, rad * 1.18, 0.92)
          combatVfx.spawnHitBurst(pPos.x, 1.2, pPos.z, 0x9ad8ff, 10, 1.1)
          combatTrails.spawnGroundScorch(tx, tz, rad * 0.95, 0x70c8ff)
          break
        case 'frostRing':
          combatVfx.spawnFrostNova(tx, tz, rad)
          combatTrails.spawnGroundScorch(tx, tz, rad * 0.85, 0x76e0ff)
          break
        case 'starlightLance':
          combatVfx.spawnBeamFlash(pPos.x, pPos.z, facingY, 0x8ce8ff, rng)
          break
        case 'aetherWard':
          combatVfx.spawnAegisPillar(tx, tz, 0xa878ff, 0x70d8ff, rad)
          break
        // Demon Hunter 4-Skill Signature VFX — anchored to EXACT true spread & range!
        case 'piercingVolley':
          combatVfx.spawnBeamFlash(pPos.x, pPos.z, facingY - 0.24, 0xffa64a, rng * 0.72)
          combatVfx.spawnBeamFlash(pPos.x, pPos.z, facingY, 0xffd268, rng * 0.82)
          combatVfx.spawnBeamFlash(pPos.x, pPos.z, facingY + 0.24, 0xffa64a, rng * 0.72)
          break
        case 'caltropSnare':
          combatVfx.spawnShadowBurst(tx, tz, 0xff7838, 0xffd25a, rad)
          break
        case 'duskSnipe':
          combatVfx.spawnBeamFlash(pPos.x, pPos.z, facingY, 0xffb84a, rng)
          fovKick = Math.max(fovKick, 2.2)
          cameraShake = Math.max(cameraShake, 0.24)
          break
        case 'shadowSurge':
          combatVfx.spawnShadowBurst(tx, tz, 0xc268ff, 0xff8c42, rad)
          break
      }
    }
    if (event.type === 'attackHit') {
      runDamageDealt += event.amount
      if (event.amount > runHighestHit) runHighestHit = event.amount
      const struck = gameState.entities.get(event.targetId)
      if (struck && event.attackerId === playerEntity.id) {
        const sp = struck.components.transform.position
        const impactHex = event.isCrit ? 0xffe46b : event.isHeavy ? 0xff8a38 : classVfxColor
        combatVfx.spawnImpactCross(sp.x, 1.08, sp.z, impactHex, event.isHeavy || Boolean(event.isCrit))
        combatVfx.spawnHitBurst(sp.x, 1.05, sp.z, impactHex, event.isHeavy ? 11 : 6, event.isHeavy ? 1.25 : 0.92)
        if (event.isHeavy && !event.isCrit) {
          hitStopRemaining = Math.max(hitStopRemaining, 0.044)
          cameraShake = Math.max(cameraShake, 0.16)
          fovKick = Math.max(fovKick, 0.95)
        } else if (!event.isCrit) {
          hitStopRemaining = Math.max(hitStopRemaining, 0.022)
          cameraShake = Math.max(cameraShake, 0.075)
        }
      }
    }
    if (event.type === 'attackHit' && event.isCrit) {
      audioEngine.play('crit-hit')
      cinematicPost?.triggerChromaKick(event.isCounterExecute ? 0.012 : 0.0055)
      addStyleScore(styleRank, event.isCounterExecute ? 36 : 10, true)
      if (activeLegendaryPowers.has('moltenExecutioner') && !event.isGemProc) {
        const hitEntity = gameState.entities.get(event.targetId)
        if (hitEntity) {
          const hp = hitEntity.components.transform.position
          gameState.areaEffects.push({
            id: allocateEffectId(gameState),
            ownerId: playerEntity.id,
            kind: 'ruinSlam',
            x: hp.x,
            z: hp.z,
            radius: 2.8,
            damage: Math.max(12, Math.round(event.amount * 0.35)),
            slowDuration: 0,
            delayRemaining: 0,
            totalDelay: 0,
            resolved: false,
            visualRemaining: 0.34,
            totalVisual: 0.34,
            isGemProc: true,
          })
          combatVfx.spawnShockwave(hp.x, hp.z, 0xff6e28, 2.9, 0.32)
        }
      }
      cameraShake = Math.max(cameraShake, 0.24)
      fovKick = Math.max(fovKick, 1.6)
      hitStopRemaining = Math.max(hitStopRemaining, 0.045)
    } else if (event.type === 'attackHit') {
      addStyleScore(styleRank, event.isHeavy ? 9 : 6, true)
      if (stormreaverArmed && !event.isGemProc) {
        stormreaverArmed = false
        const hitEntity = gameState.entities.get(event.targetId)
        if (hitEntity) {
          const hp = hitEntity.components.transform.position
          gameState.areaEffects.push({
            id: allocateEffectId(gameState),
            ownerId: playerEntity.id,
            kind: 'eclipseNova',
            x: hp.x,
            z: hp.z,
            radius: 3.1,
            damage: Math.round(40 * playerEntity.components.stats.damageMultiplier),
            slowDuration: 1.0,
            delayRemaining: 0,
            totalDelay: 0,
            resolved: false,
            visualRemaining: 0.36,
            totalVisual: 0.36,
            isGemProc: true,
          })
          combatVfx.spawnSkyBladeBarrage(hp.x, hp.z, 0x70e4ff, 0xffe272)
          floatingText.spawn(hp, '唤雷之锋!', 'banner')
        }
      }
      if (event.isHeavy) cameraShake = Math.max(cameraShake, 0.16)
    } else if (event.type === 'playerDamaged') {
      penalizeStyleScore(styleRank, 28)
      cameraShake = Math.max(cameraShake, 0.24)
      damageFlashRemaining = 0.22
      combatVfx.spawnBloodDecal(pPos.x, pPos.z, 0xd92638, 1.35)
      if (
        activeLegendaryPowers.has('undyingVigor')
        && undyingVigorCooldown <= 0
        && !playerEntity.components.health.isDead
        && playerEntity.components.health.current / playerEntity.components.health.maximum <= 0.35
      ) {
        undyingVigorCooldown = 25
        const shieldAmt = Math.round(playerEntity.components.health.maximum * 0.45)
        playerEntity.combat.buffs.shieldAmount = Math.max(playerEntity.combat.buffs.shieldAmount, shieldAmt)
        playerEntity.combat.buffs.shieldRemaining = Math.max(playerEntity.combat.buffs.shieldRemaining, 7)
        playerEntity.combat.buffs.damageBonusMultiplier = Math.max(playerEntity.combat.buffs.damageBonusMultiplier, 1.25)
        playerEntity.combat.buffs.damageBonusRemaining = Math.max(playerEntity.combat.buffs.damageBonusRemaining, 5)
        combatVfx.spawnAegisPillar(pPos.x, pPos.z, 0xffd25a, 0xff5a38)
        audioEngine.play('level-up')
        floatingText.spawn(pPos, '不朽血脉护佑!', 'banner')
      }
    }
    if (event.type === 'playerHealed') {
      const target = gameState.entities.get(event.targetId)
      if (target) {
        const tp = target.components.transform.position
        combatVfx.spawnShockwave(tp.x, tp.z, 0x4be396, 1.8, 0.3)
        floatingText.spawn(tp, `+${event.amount}`, 'heal')
      }
      return
    }
    if (event.type !== 'attackHit' && event.type !== 'playerDamaged') return
    const target = gameState.entities.get(event.targetId)
    if (!target) return
    const tp = target.components.transform.position
    if (event.type === 'playerDamaged') {
      triggerScreenFlash('hit')
      combatVfx.spawnHitBurst(tp.x, 1.0, tp.z, 0xe03a3a, 8, 0.95)
      floatingText.spawn(tp, `-${event.amount}`, 'playerDamage')
    } else {
      combatVfx.spawnHitBurst(
        tp.x,
        1.0,
        tp.z,
        event.isGemProc ? 0x66ccff : event.isCrit ? 0xffd24d : classVfxColor,
        event.isCrit ? 14 : 7,
        event.isCrit ? 1.32 : 0.98,
      )
      if (event.isGemProc) {
        combatVfx.spawnSkyBladeBarrage(tp.x, tp.z, 0x66d8ff, 0xffe082)
      } else if (event.isCrit) {
        combatVfx.spawnShockwave(tp.x, tp.z, 0xffc845, 2.2, 0.28)
        combatVfx.spawnBloodDecal(tp.x, tp.z, 0xff7038, 1.05)
      }
      if (event.isCounterExecute) {
        combatVfx.spawnSkyBladeBarrage(tp.x, tp.z, 0xffe066, 0xff9438)
        combatTrails.spawnBladeArc(pPos.x, pPos.y, pPos.z, playerEntity.components.transform.rotationY, 2.6, 0xffe066, 3)
        combatTrails.spawnGroundScorch(tp.x, tp.z, 1.65, 0xffb84a)
        hitStopRemaining = Math.max(hitStopRemaining, 0.06)
        fovKick = Math.max(fovKick, 2.2)
        floatingText.spawn(tp, `破煞处决 ${event.amount}!`, 'banner')
      } else if (event.isBackstab) {
        combatVfx.spawnShockwave(tp.x, tp.z, 0xffd24d, 1.9, 0.24)
        floatingText.spawn(tp, `背刺破盾 ${event.amount}!`, 'crit')
      } else if (event.isShieldBlocked) {
        floatingText.spawn(tp, `盾防 ${event.amount}`, 'normal')
      } else if (event.isInterrupt) {
        combatVfx.spawnShockwave(tp.x, tp.z, 0xffaa3b, 2.0, 0.26)
        floatingText.spawn(tp, `破招 ${event.amount}!`, 'crit')
      } else {
        floatingText.spawn(
          tp,
          event.isCrit ? `${event.amount}!` : String(event.amount),
          event.isCrit ? 'crit' : 'normal',
        )
      }
    }
  }

  const handleRewardEvent = (event: RewardEvent): void => {
    switch (event.type) {
      case 'xpGained': {
        runXpGained += event.amount
        if (event.source === 'ashenReaverElite' && refillFlaskCharge(playerEntity, 1)) {
          notifications.notify('灵瓶充能', 'info', '击败精英怪恢复 +1 生命药瓶次数')
        }
        const bestiaryKey = event.entityType ?? event.source
        const newlyMastered = recordBestiaryKill(profile, bestiaryKey)
        if (newlyMastered && bestiaryKey in BESTIARY_ENTRIES) {
          const bDef = BESTIARY_ENTRIES[bestiaryKey as keyof typeof BESTIARY_ENTRIES]
          notifications.notify(`图鉴精通 · ${bDef.zhName}`, 'level', '按 [B] 查看破招攻略并领取精通嘉奖!')
        }
        // Track Bounties, Season Codex Battle Pass points & Elite/Boss Legendary Gem drops
        const completedBounties = recordBountyKill(profile.bounties, event.source)
        for (const b of completedBounties) {
          notifications.notify('悬赏达成', 'level', `${b.zhTitle} · 按 [B] 领奖`)
        }
        const isBossKill = event.source === 'ashenWarden'
        const codexGain = isBossKill ? 50 : event.source === 'ashenReaverElite' ? 20 : 0
        if (isBossKill) {
          // Dramatic Boss-kill finisher slow-motion + golden pillar burst + chroma impact
          slowMoRemaining = Math.max(slowMoRemaining, 0.5)
          slowMoScale = 0.22
          cinematicPost?.triggerChromaKick(0.015)
          combatVfx.spawnAegisPillar(event.x, event.z, 0xffe066, 0xff9438)
          combatVfx.spawnShockwave(event.x, event.z, 0xffe478, 5.2, 0.56)
          grantReliquaryKeys(profile, 1)
          const hqDrop = grantBossHelliquaryDrop(profile, dungeonState.id)
          if (hqDrop.unlockedRemain) {
            syncDerivedStats(false)
            floatingText.spawn({ x: event.x, y: 1.1, z: event.z }, `🔥 恶魔遗骸 · ${hqDrop.unlockedRemain.zhName}!`, 'banner')
            notifications.notify(
              `地狱魔匣解锁 · ${hqDrop.unlockedRemain.zhName}`,
              'legendary',
              `+${hqDrop.scoriaGained} 地狱熔渣 · 自动镶嵌 +${hqDrop.unlockedRemain.combatRating} 战力 · 按 [H] 查看`,
            )
          } else {
            notifications.notify(
              '地狱熔渣收集',
              'rare',
              `击败首领获得 +${hqDrop.scoriaGained} 地狱熔渣 · 按 [H] 强化魔匣`,
            )
          }
          floatingText.spawn({ x: event.x, y: 0.7, z: event.z }, '+1 暗蚀秘钥!', 'banner')
          notifications.notify('获得暗蚀秘钥', 'legendary', '击败首领奖励 +1 暗蚀秘钥 · 按 [U] 开启秘匣')
        }
        if (codexGain > 0) {
          const unlocked = addCodexPoints(profile.codex, codexGain)
          if (unlocked.length > 0) {
            notifications.notify('不朽战令升级', 'legendary', `解锁第 ${unlocked[unlocked.length - 1]} 阶战令奖励 · 按 [B] 领取`)
          }
        }
        const eliteGemBonus = activeChamberOath === 'greedVault' ? 0.53 : 0
        const gemDropChance = event.source === 'ashenWarden'
          ? 0.55
          : event.source === 'ashenReaverElite'
            ? 0.22 + eliteGemBonus
            : 0
        if (event.source === 'ashenReaverElite' && activeChamberOath === 'bloodTrial') {
          profile.gold += 120
          runGoldGained += 120
          const bonusRarity: ItemRarity = randomSource.next() < 0.35 ? 'legendary' : 'rare'
          const bonusItem = rollItem(
            bonusRarity,
            Math.max(1, profile.progression.level + 1),
            randomSource,
            () => allocateItemId(profile),
          )
          const drop = spawnDrop(rewardState, bonusItem, event.x + 0.7, event.z + 0.7)
          handleRewardEvent({ type: 'lootDropped', drop })
          notifications.notify('血斗试炼凯旋', 'legendary', `+120 金币 · 额外掉落 ${bonusItem.name}`)
        }
        if (gemDropChance > 0 && randomSource.next() < gemDropChance) {
          const gem = rollRandomLegendaryGem(profile.gems, randomSource)
          profile.gems.stash.push(gem)
          const gemDef = LEGENDARY_GEMS[gem.gemId]
          audioEngine.play('rare-drop')
          floatingText.spawn({ x: event.x, y: 0.4, z: event.z }, `${gemDef.zhName}!`, 'banner')
          notifications.notify('发现传奇宝石', 'legendary', `${gemDef.zhName} (${gemDef.name}) · 可在宝石页镶嵌`)
        }
        if (event.amount > 0) requestSave('checkpoint')
        return
      }
      case 'goldGained':
        runGoldGained += event.amount
        floatingText.spawn(playerEntity.components.transform.position, `+${event.amount}G`, 'gold')
        return
      case 'levelUp': {
        runLevelsGained += event.level - event.previousLevel
        syncDerivedStats(true)
        audioEngine.play('level-up')
        const lp = playerEntity.components.transform.position
        const advancedRealm = didRealmAdvance(event.previousLevel, event.level)
        combatVfx.spawnAegisPillar(lp.x, lp.z, advancedRealm ? advancedRealm.auraHex : 0xffe066, 0xffa838)
        combatVfx.spawnShockwave(lp.x, lp.z, advancedRealm ? advancedRealm.auraHex : 0xffe066, advancedRealm ? 4.8 : 3.6, 0.48)
        if (advancedRealm) {
          combatVfx.spawnAncientGodSeal(lp.x, lp.z, advancedRealm.auraHex)
          cinematicPost?.triggerChromaKick(0.011)
          floatingText.spawn(lp, `境界突破 · ${advancedRealm.name}！`, 'banner')
          notifications.notify(
            `境界突破 · ${advancedRealm.name}`,
            'legendary',
            `${advancedRealm.stage} · Lv.${event.level} · 生命 ${derivedStats.maxHealth}`,
          )
        } else {
          floatingText.spawn(lp, `升至 ${event.level} 级!`, 'banner')
          notifications.notify(
            `升至 ${event.level} 级`,
            'level',
            `生命 ${derivedStats.maxHealth} · 伤害 +${derivedStats.damagePercent}%`,
          )
        }
        requestSave('levelUp')
        return
      }
      case 'lootDropped':
        if (event.drop.item.rarity === 'legendary') {
          audioEngine.play('legendary-drop')
          floatingText.spawn({ x: event.drop.x, y: 0.2, z: event.drop.z }, `★ 传奇掉落 · ${event.drop.item.name}`, 'banner')
          notifications.notify('★ 传奇装备掉落', 'legendary', event.drop.item.name)
        } else if (event.drop.item.rarity === 'rare') {
          audioEngine.play('rare-drop')
          notifications.notify('稀有装备掉落', 'rare', event.drop.item.name)
        }
        return
      case 'itemPickedUp':
        runItemsFound += 1
        audioEngine.play(
          event.item.rarity === 'rare' || event.item.rarity === 'legendary' ? 'rare-drop' : 'pickup',
        )
        notifications.notify(
          event.item.rarity === 'legendary' ? '拾取传奇装备' : '拾取装备',
          event.item.rarity as NotificationTone,
          event.item.name,
        )
        requestSave('pickup')
        return
      case 'inventoryFull':
        notifications.notify(
          '背包已满',
          'warning',
          `${event.item.name} 留在原地`,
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
    baseResponsiveFov = Math.min(MAX_CAMERA_FOV, Math.max(BASE_CAMERA_FOV, responsiveFov))
    camera.fov = baseResponsiveFov
    camera.updateProjectionMatrix()
  }
  updateCameraProjection(window.innerWidth, window.innerHeight)

  let composer: EffectComposer | null = null
  let bloomPass: UnrealBloomPass | null = null
  let cinematicPost: CinematicPostController | null = null
  try {
    composer = new EffectComposer(renderer)
    composer.setPixelRatio(getEffectivePixelRatio())
    composer.setSize(window.innerWidth, window.innerHeight)
    composer.addPass(new RenderPass(scene, camera))
    bloomPass = new UnrealBloomPass(
      new Vector2(window.innerWidth, window.innerHeight),
      0.24,
      0.36,
      0.94,
    )
    composer.addPass(bloomPass)
    cinematicPost = createCinematicPostPass(window.innerWidth, window.innerHeight)
    composer.addPass(cinematicPost.pass)
    composer.addPass(new OutputPass())
  } catch {
    composer = null
    bloomPass = null
    cinematicPost = null
  }

  const cameraOffset = new Vector3(5.6, 10.2, 9.8)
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
  const touchControls = new TouchControls(shell, () => cycleLock(gameState, playerEntity))

  const restartRun = (): void => {
    inventoryPanel.close()
    classSelectPanel.close()
    pauseMenu.close()
    blessingOverlay.close()
    chamberChoiceOverlay.close()
    merchantOverlay.close()
    reliquaryOverlay.close()
    waystoneOverlay.close()
    runResultOverlay.hide()
    clearHostilePresentations()
    resetRoomHazard(roomHazard)
    roomHazardVisual.sync(roomHazard)
    nearbyCampTarget = null
    campPromptBtn.hidden = true
    runBlessings = []
    merchantState = createMerchantState()
    activeChamberOath = null
    chamberChoicePrompted = false
    worldPortals.setCrossroadsActive(false)
    worldPortals.setExitActive(false)
    leftPortalLabel.hidden = true
    rightPortalLabel.hidden = true
    exitPortalLabel.hidden = true
    for (const zl of zonePortalLabels) zl.hidden = true
    portalChannelId = null
    portalChannelElapsed = 0
    portalArrivalCooldown = 2.2
    resetZoneRespawnState(zoneRespawn)
    clearCombatOrbs(combatOrbs)
    resetWorldEventsState(worldEvents)
    goblinGroup.visible = false
    cursedChestGroup.visible = false
    for (const tag of lootLabelPool) tag.hidden = true
    destructibleUrns.reset(roster.selectedDungeon)
    bossIntroShown = false
    bossIntroRemaining = 0
    bossIntroBanner.hidden = true
    merchantPromptBtn.hidden = true
    grantedCombatBlessing = false
    grantedEliteBlessing = false
    combatSystem.setThunderEdgeEnabled(false)
    playerEntity = resetGameState(gameState, roster.selectedClass)
    syncDerivedStats(true)
    resetDungeonState(dungeonState, roster.selectedDungeon, Boolean(roster.bloodMoon))
    syncDungeonPresentationMeta()
    dungeonWorld.closeAllGates()
    resetDungeonPresentation(dungeonPresentation)
    dungeonShrines = createDungeonShrines(randomSource)
    shrinePresentation.syncShrines(dungeonShrines)
    combatSystem.reset()
    resetRewardState(rewardState)
    dropPresentation.clear()
    effectPresentation.clear()
    combatVfx.clear()
    floatingText.clear()
    runXpGained = 0
    runGoldGained = 0
    runItemsFound = 0
    runLevelsGained = 0
    runElapsedSeconds = 0
    runDamageDealt = 0
    runHighestHit = 0
    runParries = 0
    runPoiseBreaks = 0
    cameraShake = 0
    hitStopRemaining = 0
    slowMoRemaining = 0
    slowMoScale = 1
    damageFlashRemaining = 0
    resetStyleRankState(styleRank)
    resetRitualBeaconState(ritualBeaconState)
    resetEndlessRiftState(endlessRift)
    resetBossRushState(bossRush)
    stormreaverArmed = false
    undyingVigorCooldown = 0
    ritualRingMesh.visible = false
    ritualFillMesh.visible = false
    styleRankHud.hidden = true
    beaconHud.hidden = true
    activeBuildBar.hidden = true
    riftBannerHud.hidden = true
    cinemaVignette.classList.remove('is-hit-flash', 'is-low-hp')
    targetLockRing.visible = false
    guardAegisMesh.visible = false
    pendingFlaskClick = false
    pendingUltimateClick = false
    resetKillStreakState(killStreak)
    runEnded = false
    pausedByInventory = false
    currentSpeed = 0
    input.clear()
    touchControls.clear()
    syncPlayerPresentation()
    syncCombatPresentation(0)
    camera.position.copy(player.root.position).add(cameraOffset)
    cameraTarget.copy(player.root.position).add(playerFocusOffset)
    fovKick = 0
    delayedHealthFraction = 1
    camera.fov = baseResponsiveFov
    camera.updateProjectionMatrix()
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
    const nextRealm = getCultivationRealm(profile.progression.level)
    notifications.notify('已切换道尊', 'info', `${def.name} · Lv.${profile.progression.level} ${nextRealm.name}`)
  }

  const switchDungeon = (nextDungeon: DungeonId): void => {
    if (nextDungeon === roster.selectedDungeon && !runResultOverlay.isVisible) return
    roster.selectedDungeon = nextDungeon
    restartRun()
    requestSave('settings')
    void flushSave()
    const route = getDungeonRoute(nextDungeon)
    notifications.notify(`${route.zhName} · Lv.${route.fixedLevel} ${route.realmLabel}`, 'info', route.zhSubtitle)
  }

  const warpThroughZonePortal = (targetDungeon: DungeonId): void => {
    audioEngine.play('rare-drop')
    cinematicPost?.triggerChromaKick(0.014)
    switchDungeon(targetDungeon)
    const dest = getDungeonRoute(targetDungeon)
    const p = playerEntity.components.transform.position
    combatVfx.spawnRuneArray(p.x, p.z, dest.atmosphere.shrineGlow, 3.6, 0.95)
    combatVfx.spawnShockwave(p.x, p.z, dest.atmosphere.shrineGlow, 4.2, 0.48)
    floatingText.spawn(p, `跨界传送 · ${dest.zhName} Lv.${dest.fixedLevel}`, 'banner')
  }

  const toggleBloodMoon = (enabled: boolean): void => {
    if (Boolean(roster.bloodMoon) === enabled) return
    roster.bloodMoon = enabled
    restartRun()
    requestSave('settings')
    void flushSave()
    notifications.notify(
      enabled ? '血月降临' : '血月消散',
      enabled ? 'legendary' : 'info',
      enabled ? '怪物生命 +40% · 经验/金币 +60% · 传奇掉率 +25%' : '已恢复标准秘境难度',
    )
  }

  const applyRenderQuality = (preset: RenderQualityPreset): void => {
    roster.settings.renderQuality = preset
    syncShadows()
    for (const char of Object.values(roster.characters)) char.settings.renderQuality = preset
    const w = Math.max(1, window.innerWidth)
    const h = Math.max(1, window.innerHeight)
    renderer.setPixelRatio(getEffectivePixelRatio())
    renderer.setSize(w, h, false)
    if (composer) {
      composer.setPixelRatio(getEffectivePixelRatio())
      composer.setSize(w, h)
    }
    cinematicPost?.setResolution(w, h)
    requestSave('settings')
    refreshInventoryPanel()
  }

  const startNewCharacter = async (): Promise<void> => {
    saveScheduler?.cancelPending()
    await flushSave()
    if (repository) await repository.clear()
    roster = createRosterState()
    syncShadows()
    profile = getActiveCharacter(roster)
    audioEngine.setSettings(roster.settings.audio)
    debugPanel.hidden = !roster.settings.showTelemetry
    renderer.setPixelRatio(getEffectivePixelRatio())
    renderer.setSize(Math.max(1, window.innerWidth), Math.max(1, window.innerHeight), false)
    rebuildPlayerPresentation(roster.selectedClass)
    restartRun()
    notifications.notify('角色已重置', 'info', '本地存档已清空 · 回到 Lv.1 炼气期 古神剑尊')
  }

  const applyAudioSettings = (next: Partial<AudioSettings>): void => {
    audioEngine.setSettings(next)
    const updated = audioEngine.getSettings()
    roster.settings.audio = { ...updated }
    for (const char of Object.values(roster.characters)) char.settings.audio = { ...updated }
    requestSave('settings')
  }

  const applyTelemetrySetting = (show: boolean): void => {
    roster.settings.showTelemetry = show
    for (const char of Object.values(roster.characters)) char.settings.showTelemetry = show
    debugPanel.hidden = !show
    requestSave('settings')
  }

  const syncModalPause = (): void => {
    const modalOpen = inventoryPanel.isOpen
      || classSelectPanel.isOpen
      || pauseMenu.isOpen
      || blessingOverlay.isOpen
      || chamberChoiceOverlay.isOpen
      || merchantOverlay.isOpen
      || reliquaryOverlay.isOpen
      || waystoneOverlay.isOpen
      || worldMapOverlay.isOpen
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

  const syncFullscreenButton = (active = isFullscreenActive(), refreshPanels = true): void => {
    fullscreenBtn.dataset.active = String(active)
    fullscreenBtn.innerHTML = active
      ? `${getUiIcon('exitFullscreen', 18)}<span class="sr-only">退出全屏</span>`
      : `${getUiIcon('fullscreen', 18)}<span class="sr-only">全屏</span>`
    fullscreenBtn.setAttribute('aria-label', active ? '退出全屏' : '开启全屏')
    if (refreshPanels) refreshInventoryPanel()
  }

  const handleFullscreenToggle = (): void => {
    audioEngine.play('ui-click')
    void toggleFullscreen(document.documentElement).then((res) => {
      if (res === 'unsupported') {
        notifications.notify('当前环境不支持全屏', 'info', '请将网页添加到主屏幕以开启全屏体验')
      } else if (res === 'error') {
        notifications.notify('全屏请求被拦截', 'warning', '当前浏览器阻止了全屏请求')
      }
      syncFullscreenButton()
    })
  }
  const unsubscribeFullscreen = subscribeFullscreenChange((active) => {
    syncFullscreenButton(active)
    resize()
  })
  fullscreenBtn.addEventListener('click', handleFullscreenToggle)
  syncFullscreenButton(isFullscreenActive(), false)

  const applyPickedBlessing = (id: BlessingId): void => {
    runBlessings.push(id)
    const def = getBlessingDefinition(id)
    syncDerivedStats(false)
    const pPos = playerEntity.components.transform.position
    if (def.immediateGold && def.immediateGold > 0) {
      profile.gold += def.immediateGold
      runGoldGained += def.immediateGold
      floatingText.spawn(pPos, `+${def.immediateGold}G`, 'gold')
    }
    if (def.immediateHealPct && def.immediateHealPct > 0 && !playerEntity.components.health.isDead) {
      const healAmt = Math.round(playerEntity.components.health.maximum * def.immediateHealPct)
      const before = playerEntity.components.health.current
      playerEntity.components.health.current = Math.min(playerEntity.components.health.maximum, before + healAmt)
      const actual = playerEntity.components.health.current - before
      if (actual > 0) floatingText.spawn(pPos, `+${actual}`, 'heal')
    }
    if (def.grantFlask) {
      refillFlaskCharge(playerEntity, 1)
    }
    audioEngine.play(def.rarity === 'legendary' ? 'rare-drop' : 'level-up')
    combatVfx.spawnRuneArray(pPos.x, pPos.z, def.rarity === 'legendary' ? 0xffd24d : 0x70c8ff, 3.0, 0.8)
    floatingText.spawn(pPos, `${def.zhName}!`, 'banner')
    notifications.notify(
      '秘境赐福已激活',
      def.rarity === 'legendary' ? 'legendary' : 'level',
      `${def.zhName} · ${def.summary}`,
    )
  }

  const blessingOverlay = createBlessingOverlay(shell, {
    onPick(id) {
      applyPickedBlessing(id)
      if (dungeonState.phase === 'combatCleared' && !chamberChoicePrompted) {
        chamberChoicePrompted = true
        worldPortals.setCrossroadsActive(true)
        audioEngine.play('reliquary-open')
        combatVfx.spawnShockwave(-2.65, 0.35, 0x3ef0cc, 2.6, 0.45)
        combatVfx.spawnShockwave(2.65, 0.35, 0xffa642, 2.6, 0.45)
        notifications.notify('命运双门显现', 'legendary', '步入左侧「翡翠圣门」或右侧「猩红战门」（亦可直接点击门扉铭文）')
      }
      syncModalPause()
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onReroll() {
      audioEngine.play('ui-click')
      return rollBlessingChoices(runBlessings, randomSource, 3)
    },
  })

  const selectChamberOath = (oathId: ChamberOathId): void => {
    if (activeChamberOath) return
    activeChamberOath = oathId
    worldPortals.setCrossroadsActive(false)
    leftPortalLabel.hidden = true
    rightPortalLabel.hidden = true
    const oath = getChamberOath(oathId)
    const pPos = playerEntity.components.transform.position
    if (oath.immediateGold && oath.immediateGold > 0) {
      profile.gold += oath.immediateGold
      runGoldGained += oath.immediateGold
      floatingText.spawn(pPos, `+${oath.immediateGold}G`, 'gold')
    }
    if (oath.immediateHealPct && oath.immediateHealPct > 0 && !playerEntity.components.health.isDead) {
      const healAmt = Math.round(playerEntity.components.health.maximum * oath.immediateHealPct)
      const before = playerEntity.components.health.current
      playerEntity.components.health.current = Math.min(playerEntity.components.health.maximum, before + healAmt)
      const actual = playerEntity.components.health.current - before
      if (actual > 0) floatingText.spawn(pPos, `+${actual}`, 'heal')
    }
    if (oath.grantFlask) {
      refillFlaskCharge(playerEntity, 1)
    }
    if (oath.frenzySeconds && oath.frenzySeconds > 0) {
      const buffs = playerEntity.combat.buffs
      buffs.damageBonusMultiplier = Math.max(buffs.damageBonusMultiplier, 1.35)
      buffs.damageBonusRemaining = Math.max(buffs.damageBonusRemaining, oath.frenzySeconds)
      buffs.speedBonusMultiplier = Math.max(buffs.speedBonusMultiplier, 1.25)
      buffs.speedBonusRemaining = Math.max(buffs.speedBonusRemaining, oath.frenzySeconds)
    }
    if (oath.hostileDamageMultiplier && oath.hostileDamageMultiplier > 1) {
      const route = getDungeonRoute(roster.selectedDungeon)
      const isBloodMoon = Boolean(roster.bloodMoon)
      combatSystem.setHostileDamageMultiplier(
        route.damageMultiplier
          * (isBloodMoon ? BLOOD_MOON_MODIFIER.damageMultiplier : 1)
          * oath.hostileDamageMultiplier,
      )
    }
    audioEngine.play(oath.tone === 'gold' ? 'rare-drop' : 'level-up')
    const color = oath.tone === 'crimson' ? 0xff4646 : oath.tone === 'emerald' ? 0x4be396 : 0xffd24d
    combatVfx.spawnRuneArray(pPos.x, pPos.z, color, 3.2, 0.85)
    floatingText.spawn(pPos, `${oath.zhName}!`, 'banner')
    notifications.notify('命运岔路已抉择', oath.tone === 'gold' ? 'legendary' : 'level', oath.zhName)
    syncModalPause()
    lastPanelUpdate = 0
    updatePanel(performance.now())
  }

  const chamberChoiceOverlay = createChamberChoiceOverlay(shell, selectChamberOath)

  const merchantOverlay = createMerchantOverlay(shell, {
    onPurchase(offerId) {
      const purse = { value: profile.gold }
      const result = purchaseMerchantOffer(merchantState, offerId, purse)
      if (!result.ok) {
        audioEngine.play('ui-click')
        return
      }
      profile.gold = purse.value
      const pPos = playerEntity.components.transform.position
      if (offerId === 'sanctumSpring') {
        const healAmt = Math.round(playerEntity.components.health.maximum * 0.65)
        const before = playerEntity.components.health.current
        playerEntity.components.health.current = Math.min(playerEntity.components.health.maximum, before + healAmt)
        refillFlaskCharge(playerEntity, 1)
        combatVfx.spawnShockwave(pPos.x, pPos.z, 0x4be396, 2.8, 0.4)
        floatingText.spawn(pPos, '圣泉休整!', 'heal')
        audioEngine.play('skill-buff')
        notifications.notify('圣泉休整完成', 'level', '恢复 65% 生命并补充 +1 生命血瓶')
      } else if (offerId === 'crimsonElixir') {
        syncDerivedStats(false)
        combatVfx.spawnShockwave(pPos.x, pPos.z, 0xff9838, 2.8, 0.4)
        floatingText.spawn(pPos, '淬火战药!', 'banner')
        audioEngine.play('level-up')
        notifications.notify('淬火战药生效', 'legendary', '本局永久 +18% 伤害 · +10% 暴击率')
      } else if (offerId === 'arcaneScroll') {
        const [picked] = rollBlessingChoices(runBlessings, randomSource, 1)
        if (picked) applyPickedBlessing(picked.id)
      } else if (offerId === 'mysteryRelic') {
        const rarity: ItemRarity = randomSource.next() < 0.4 ? 'legendary' : 'rare'
        const relic = rollItem(
          rarity,
          Math.max(1, profile.progression.level + 1),
          randomSource,
          () => allocateItemId(profile),
        )
        const added = addItem(profile.inventory, relic)
        if (!added.ok) {
          const drop = spawnDrop(rewardState, relic, pPos.x + 0.8, pPos.z + 0.8)
          handleRewardEvent({ type: 'lootDropped', drop })
        }
        audioEngine.play('rare-drop')
        floatingText.spawn(pPos, rarity === 'legendary' ? '传奇圣物!' : '稀有圣物!', 'banner')
        notifications.notify(
          rarity === 'legendary' ? '传奇圣物启封' : '稀有圣物启封',
          rarity === 'legendary' ? 'legendary' : 'rare',
          `${relic.name} 已放入行囊`,
        )
      }
      requestSave('checkpoint')
      merchantOverlay.render(merchantState, profile.gold)
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onClose() {
      audioEngine.play('ui-click')
      syncModalPause()
    },
  })

  const reliquaryOverlay = createReliquaryOverlay(shell, {
    onOpenPull(count, currency) {
      const res = openReliquaryPulls(
        profile,
        count,
        currency,
        randomSource,
        () => allocateItemId(profile),
      )
      if (!res.ok) {
        notifications.notify(
          res.reason === 'insufficientKeys' ? '暗蚀秘钥不足' : '金币不足',
          'warning',
          res.reason === 'insufficientKeys' ? '击败首领、裂隙守望者或领取悬赏可免费获取秘钥' : '可通过刷怪、分解装备积累金币',
        )
        return null
      }
      const hasLegendary = res.rewards.some((r) => r.rarity === 'legendary')
      audioEngine.play(hasLegendary ? 'reliquary-legendary' : 'reliquary-open')
      const newTransmog = res.rewards.find((r) => r.kind === 'transmog')
      if (newTransmog && newTransmog.kind === 'transmog') {
        selectHeroTransmog(profile, newTransmog.transmogId)
        notifications.notify('解锁限定幻化！', 'legendary', `已自动穿戴「${HERO_TRANSMOGS[newTransmog.transmogId].zhName}」`)
      }
      syncDerivedStats(false)
      checkAchievements()
      reliquaryOverlay.render({
        reliquary: ensureReliquaryState(profile),
        gold: profile.gold,
      })
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
      return res.rewards
    },
    onOpenChange(open) {
      if (open) {
        audioEngine.play('ui-click')
        if (inventoryPanel.isOpen) inventoryPanel.close()
        if (classSelectPanel.isOpen) classSelectPanel.close()
        if (pauseMenu.isOpen) pauseMenu.close()
      }
      syncModalPause()
    },
  })

  const startEndlessRiftRun = (crestTier: RiftCrestTier = 'none'): void => {
    const keyCost = crestTier === 'legendary' ? 2 : crestTier === 'rare' ? 1 : 0
    const rel = ensureReliquaryState(profile)
    let activeCrest: RiftCrestTier = crestTier
    if (keyCost > 0) {
      if (rel.keys < keyCost) {
        activeCrest = 'none'
      } else {
        rel.keys -= keyCost
      }
    }
    audioEngine.play('boss-horn')
    restartRun()
    dungeonState.openedGates.combatGate = true
    dungeonState.openedGates.bossGate = true
    dungeonState.openedGates.exitGate = true
    playerEntity.components.transform.position.x = 0
    playerEntity.components.transform.position.z = 2.0
    startEndlessRift(gameState, endlessRift, dungeonWorld, Boolean(roster.bloodMoon), activeCrest)
    syncPlayerPresentation()
    const crestZh = activeCrest === 'legendary'
      ? '传奇不朽钥石生效（守护者必掉传奇宝石 + 双传奇!）'
      : activeCrest === 'rare'
        ? '稀有不朽钥石生效（守护者必掉高阶传奇!）'
        : '击杀敌群拾取紫色进度球 · 100% 召唤秘境守护者!'
    notifications.notify('不朽秘境开启 (Elder Rift)', 'legendary', crestZh)
    requestSave('checkpoint')
    lastPanelUpdate = 0
    updatePanel(performance.now())
  }

  const startBossRushRun = (): void => {
    audioEngine.play('boss-horn')
    restartRun()
    dungeonState.openedGates.combatGate = true
    dungeonState.openedGates.bossGate = true
    dungeonState.openedGates.exitGate = true
    playerEntity.components.transform.position.x = 0
    playerEntity.components.transform.position.z = 4.0
    startBossRush(gameState, bossRush, dungeonWorld, Boolean(roster.bloodMoon))
    syncPlayerPresentation()
    notifications.notify('三王试炼开启！', 'legendary', '连续击败 灰烬守望者 → 熔炉巨像 → 星蚀大主教 赢取 +3 秘钥与双传奇!')
    lastPanelUpdate = 0
    updatePanel(performance.now())
  }

  const waystoneOverlay = createWaystoneOverlay(shell, {
    onSelectDungeon: (id) => {
      audioEngine.play('ui-click')
      switchDungeon(id)
    },
    onToggleBloodMoon: (enabled) => {
      audioEngine.play('ui-click')
      toggleBloodMoon(enabled)
    },
    onStartEndlessRift: startEndlessRiftRun,
    onStartBossRush: startBossRushRun,
    onOpenChange(open) {
      if (open) {
        audioEngine.play('ui-click')
        if (inventoryPanel.isOpen) inventoryPanel.close()
        if (classSelectPanel.isOpen) classSelectPanel.close()
        if (pauseMenu.isOpen) pauseMenu.close()
        if (reliquaryOverlay.isOpen) reliquaryOverlay.close()
      }
      syncModalPause()
    },
  })

  const openReliquaryModal = (): void => {
    if (runResultOverlay.isVisible) return
    reliquaryOverlay.open({
      reliquary: ensureReliquaryState(profile),
      gold: profile.gold,
    })
  }

  const pauseMenu = createPauseMenu(shell, {
    onResume: () => audioEngine.play('ui-click'),
    onRestartRun: () => {
      audioEngine.play('ui-click')
      restartRun()
    },
    onOpenInventory: () => inventoryPanel.open(),
    onOpenReliquary: openReliquaryModal,
    onOpenClassSelect: () => {
      if (characterName && options.onReturnToLobby) {
        void flushSave().finally(() => options.onReturnToLobby?.())
        return
      }
      classSelectPanel.open()
    },
    onReturnToLobby: options.onReturnToLobby
      ? () => {
        void flushSave().finally(() => options.onReturnToLobby?.())
      }
      : undefined,
    onSelectDungeon: (id) => {
      audioEngine.play('ui-click')
      switchDungeon(id)
    },
    onStartEndlessRift: startEndlessRiftRun,
    onStartBossRush: startBossRushRun,
    onToggleBloodMoon: (enabled) => {
      audioEngine.play('ui-click')
      toggleBloodMoon(enabled)
    },
    onToggleFullscreen: handleFullscreenToggle,
    onUiModeChange: (mode) => {
      audioEngine.play('ui-click')
      uiModePref = mode
      try { window.localStorage.setItem(UI_MODE_KEY, mode) } catch { /* ignore */ }
      syncUiMode()
      refreshInventoryPanel()
      notifications.notify(
        mode === 'touch' ? '已切换：仅手机触控界面' : mode === 'desktop' ? '已切换：仅电脑键鼠界面' : '已切换：自动识别界面',
        'info',
        '桌面与触控按钮已完全隔离，不会重叠',
      )
    },
    onRenderQualityChange: (preset) => {
      audioEngine.play('ui-click')
      applyRenderQuality(preset)
    },
    onToggleTelemetry: applyTelemetrySetting,
    onAudioChange: applyAudioSettings,
    onOpenChange(open) {
      if (open) {
        audioEngine.play('ui-click')
        if (inventoryPanel.isOpen) inventoryPanel.close()
        if (classSelectPanel.isOpen) classSelectPanel.close()
        refreshInventoryPanel()
      }
      syncModalPause()
    },
  })

  const classSelectPanel = createClassSelectPanel(shell, {
    onSelectClass: (id) => {
      audioEngine.play('ui-click')
      switchClass(id)
    },
    onOpenChange(open) {
      if (open) {
        audioEngine.play('ui-click')
        if (inventoryPanel.isOpen) inventoryPanel.close()
        if (pauseMenu.isOpen) pauseMenu.close()
        classSelectPanel.render(roster)
      }
      syncModalPause()
    },
  })

  const inventoryPanel = createInventoryPanel(shell, {
    onEquip(id) {
      const result = equipItem(profile.inventory, id)
      if (!result.ok) return
      audioEngine.play('equip')
      syncDerivedStats(false)
      checkAchievements()
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onUnequip(slot) {
      const result = unequipItem(profile.inventory, slot)
      if (!result.ok) {
        if (result.reason === 'full') notifications.notify('行囊已满', 'warning', '请先分解或清理一件装备后再卸下')
        return
      }
      audioEngine.play('equip')
      syncDerivedStats(false)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onUpgrade(id) {
      const result = upgradeCharacterItem(profile, id)
      if (!result.ok) {
        if (result.reason === 'insufficientGold') {
          notifications.notify('金币不足', 'warning', `淬炼强化需要 ${result.cost} 金币`)
        }
        return
      }
      audioEngine.play('equip')
      syncDerivedStats(false)
      notifications.notify('淬炼强化成功', 'level', `已强化至 +${result.newLevel} (-${result.goldSpent} 金币)`)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onReforge(id) {
      const result = reforgeCharacterItem(profile, id, randomSource)
      if (!result.ok) {
        if (result.reason === 'insufficientGold') {
          notifications.notify('金币不足', 'warning', `重铸词条需要 ${result.cost} 金币`)
        }
        return
      }
      audioEngine.play('rare-drop')
      syncDerivedStats(false)
      notifications.notify('词条重铸完成', 'rare', `${result.itemName} 词条已重塑 (-${result.goldSpent} 金币)`)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onSalvage(id) {
      const result = salvageBagItem(profile, id)
      if (!result.ok) return
      audioEngine.play('pickup')
      notifications.notify('装备已分解', 'info', `${result.itemName} → +${result.goldEarned} 金币`)
      requestSave('discard')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onExtractEssence(id) {
      const res = extractEssenceFromBagItem(profile, id)
      if (!res.ok || !res.powerId) {
        notifications.notify('无法萃取精华', 'warning', res.reason === 'already_extracted' ? '该传奇精华已收录在精华库中' : '请先解锁未穿戴的传奇装备')
        return
      }
      audioEngine.play('essence-extract')
      notifications.notify(
        `✦ 精华萃取成功 · ${LEGENDARY_POWERS[res.powerId].zhName}`,
        'legendary',
        `永久收录至精华库，返还 +${res.bonusGold ?? 0} 金币 · 可随时免费继承！`,
      )
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onInheritEssence(slot, powerId) {
      if (!inheritEssenceOnSlot(profile, slot, powerId)) return
      audioEngine.play('equip')
      syncDerivedStats(false)
      notifications.notify(
        powerId ? `✦ 已继承精华 · ${LEGENDARY_POWERS[powerId].zhName}` : '已还原装备原生异能',
        'legendary',
        powerId ? LEGENDARY_POWERS[powerId].summary : '当前槽位恢复装备原本的传奇特效',
      )
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onToggleLock(id) {
      const nextLocked = toggleItemLock(profile, id)
      if (nextLocked === null) return
      audioEngine.play('ui-click')
      notifications.notify(
        nextLocked ? '装备已锁定' : '已解除锁定',
        'info',
        nextLocked ? '该装备已受保护，不会被单件或批量分解' : '现在可以正常分解该装备',
      )
      requestSave('checkpoint')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onBatchSalvageLow() {
      const result = salvageLowRarityBagItems(profile)
      if (result.count === 0) return
      audioEngine.play('pickup')
      notifications.notify('批量分解完成', 'info', `共分解 ${result.count} 件普通/魔法装备 → +${result.goldEarned} 金币`)
      requestSave('discard')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onTransmuteRares() {
      const res = transmuteRaresToLegendary(profile, randomSource)
      if (!res.ok) return
      audioEngine.play('reliquary-legendary')
      notifications.notify('传奇熔炼成功！', 'legendary', `3件稀有融合为高阶传奇「${res.item.name}」`)
      inventoryPanel.select(res.item.id)
      checkAchievements()
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onAutoEquipBest() {
      const res = autoEquipBestGear(profile)
      if (res.equippedCount === 0) return
      audioEngine.play('equip')
      syncDerivedStats(false)
      checkAchievements()
      notifications.notify('一键换装完成', 'legendary', `已自动替换 ${res.equippedCount} 件更高战力装备`)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onSelectTransmog(tmId) {
      if (!selectHeroTransmog(profile, tmId)) return
      audioEngine.play('rare-drop')
      syncDerivedStats(false)
      notifications.notify('幻化光环已切换', 'legendary', `${HERO_TRANSMOGS[tmId].zhName} · ${HERO_TRANSMOGS[tmId].subtitle}`)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onOpenReliquary: openReliquaryModal,
    onAllocateTalent(id) {
      const result = allocateTalentPoint(profile.progression.level, profile.talents, id)
      if (!result.ok) return
      const def = TALENT_DEFINITIONS.find((t) => t.id === id)
      audioEngine.play('level-up')
      syncDerivedStats(false)
      notifications.notify(
        '天赋已领悟',
        'level',
        `${def?.zhName ?? id} (${result.rank}/${def?.maxRank ?? 3})`,
      )
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onResetTalents() {
      if (!resetTalents(profile.talents)) return
      audioEngine.play('ui-click')
      syncDerivedStats(false)
      notifications.notify('天赋已重置', 'info', '所有巅峰天赋点已全额返还')
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onCraftGem() {
      const purse = { value: profile.gold }
      const result = craftLegendaryGem(purse, profile.gems, randomSource)
      if (!result.ok) {
        notifications.notify('金币不足', 'warning', `锻造传奇宝石需要 ${result.cost} 金币`)
        return
      }
      profile.gold = purse.value
      const def = LEGENDARY_GEMS[result.gem.gemId]
      audioEngine.play('rare-drop')
      notifications.notify('传奇宝石觉醒', 'legendary', `${def.zhName} · 消耗 ${result.cost} 金币`)
      gemRevealOverlay.show(result.gem, '圣所宝库锻造')
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onSocketGem(uid, slot) {
      const result = socketGem(profile.gems, uid, slot)
      if (!result.ok) return
      const def = LEGENDARY_GEMS[result.gem.gemId]
      audioEngine.play('equip')
      syncDerivedStats(false)
      const slotZh = slot === 'weapon' ? '武器' : slot === 'armor' ? '护甲' : '护符'
      notifications.notify('宝石已镶嵌', 'level', `${def.zhName} → ${slotZh}孔位`)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onUnsocketGem(slot) {
      const removed = unsocketGem(profile.gems, slot)
      if (!removed) return
      audioEngine.play('ui-click')
      syncDerivedStats(false)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onUpgradeGem(uid) {
      const purse = { value: profile.gold }
      const result = upgradeLegendaryGem(purse, profile.gems, uid)
      if (!result.ok) {
        if (result.reason === 'insufficientGold') {
          notifications.notify('金币不足', 'warning', `宝石升阶需要 ${result.cost} 金币`)
        }
        return
      }
      profile.gold = purse.value
      const def = LEGENDARY_GEMS[result.gem.gemId]
      audioEngine.play('level-up')
      syncDerivedStats(false)
      notifications.notify('传奇宝石升阶', 'legendary', `${def.zhName} 晋升至 ${result.gem.rank} 阶 (-${result.goldSpent} 金币)`)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onClaimBounty(id) {
      const result = claimBounty(profile.bounties, id)
      if (!result.ok) return
      const entry = result.entry
      const xpRes = grantXp(profile.progression, entry.rewardXp)
      profile.gold += entry.rewardGold
      runXpGained += xpRes.granted
      runGoldGained += entry.rewardGold
      let gemDetail = ''
      if (entry.grantsGem) {
        const gem = rollRandomLegendaryGem(profile.gems, randomSource)
        profile.gems.stash.push(gem)
        gemDetail = ` · +1 ${LEGENDARY_GEMS[gem.gemId].zhName}`
        gemRevealOverlay.show(gem, '悬赏终极嘉奖')
      }
      const unlockedCodex = addCodexPoints(profile.codex, 60)
      if (xpRes.levelsGained > 0) {
        runLevelsGained += xpRes.levelsGained
        syncDerivedStats(true)
      }
      audioEngine.play('level-up')
      if (result.cycleRefreshed) {
        grantReliquaryKeys(profile, 1)
      }
      notifications.notify(
        result.cycleRefreshed ? '本轮悬赏全清！+1 暗蚀秘钥' : '悬赏奖励已领取',
        entry.grantsGem || result.cycleRefreshed ? 'legendary' : 'level',
        `+${entry.rewardXp} 经验 · +${entry.rewardGold} 金币 · +60 战令积分${gemDetail}`,
      )
      if (unlockedCodex.length > 0) {
        notifications.notify('不朽战令升级', 'legendary', `已解锁第 ${unlockedCodex[unlockedCodex.length - 1]} 阶战令嘉奖`)
      }
      requestSave('checkpoint')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onClaimCodexTier(tier) {
      const result = claimCodexTier(profile.codex, tier)
      if (!result.ok) return
      const def = result.def
      const details: string[] = []
      if (def.rewardGold > 0) {
        profile.gold += def.rewardGold
        runGoldGained += def.rewardGold
        details.push(`+${def.rewardGold} 金币`)
      }
      if (def.grantsLegendaryItem) {
        const legItem = rollItem(
          'legendary',
          Math.max(1, profile.progression.level + 1),
          randomSource,
          () => allocateItemId(profile),
        )
        const added = addItem(profile.inventory, legItem)
        if (!added.ok) {
          const p = playerEntity.components.transform.position
          const drop = spawnDrop(rewardState, legItem, p.x + 0.8, p.z + 0.8)
          handleRewardEvent({ type: 'lootDropped', drop })
        }
        details.push(`传奇装备 ${legItem.name}`)
      }
      if (def.grantsGem) {
        const gem = rollRandomLegendaryGem(profile.gems, randomSource)
        profile.gems.stash.push(gem)
        details.push(`传奇宝石 ${LEGENDARY_GEMS[gem.gemId].zhName}`)
        gemRevealOverlay.show(gem, `不朽战令 · 第 ${def.tier} 阶`)
      }
      grantReliquaryKeys(profile, 1)
      details.push('+1 暗蚀秘钥')
      audioEngine.play(def.grantsGem || def.grantsLegendaryItem ? 'rare-drop' : 'level-up')
      notifications.notify(`战令第 ${def.tier} 阶已领取`, 'legendary', details.join(' · '))
      requestSave('checkpoint')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onClaimAchievement(achId) {
      const res = claimAchievementReward(profile, achId)
      if (!res.ok) return
      audioEngine.play('reliquary-open')
      notifications.notify(
        `已领成就 · ${res.def.zhName}`,
        'legendary',
        `+${res.def.rewardGold} 金币 · +${res.def.rewardKeys} 暗蚀秘钥`,
      )
      requestSave('checkpoint')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onClaimDailyTrial() {
      const res = claimDailyTrialReward(profile, randomSource)
      if (!res.ok) return
      audioEngine.play(res.item || res.gem ? 'reliquary-legendary' : 'reliquary-open')
      if (res.gem) {
        gemRevealOverlay.show(res.gem, `七日密令 · 第 ${res.def.day} 日`)
      }
      notifications.notify(
        `七日密令第 ${res.def.day} 日 · ${res.def.zhTitle}`,
        'legendary',
        res.detailText,
      )
      syncDerivedStats(false)
      checkAchievements()
      requestSave('checkpoint')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onClaimBestiary(bId) {
      const res = claimBestiaryReward(profile, bId)
      if (!res.ok) return
      audioEngine.play(res.def.rewardKeys > 0 ? 'reliquary-open' : 'pickup')
      notifications.notify(
        `图鉴精通嘉奖 · ${res.def.zhName}`,
        res.def.rewardKeys > 0 ? 'legendary' : 'level',
        `+${res.def.rewardGold} 金币${res.def.rewardKeys > 0 ? ` · +${res.def.rewardKeys} 暗蚀秘钥` : ''}`,
      )
      requestSave('checkpoint')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onEquipTitle(achId) {
      if (!equipHeroTitle(profile, achId)) return
      audioEngine.play('equip')
      const titleText = getActiveHeroTitleText(profile)
      notifications.notify('荣誉称号已更换', 'level', titleText ? `已佩戴「${titleText}」` : '已隐藏称号')
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onSelectSkillRune(runeId) {
      if (!isSkillRuneValidForClass(profile.classId, runeId)) return
      profile.skillRune = profile.skillRune === runeId ? null : runeId
      audioEngine.play('equip')
      syncDerivedStats(false)
      checkAchievements()
      const activeDef = profile.skillRune ? SKILL_RUNES[profile.skillRune] : null
      notifications.notify(
        activeDef ? `流派符文激活 · ${activeDef.zhName}` : '已取消流派符文',
        activeDef ? 'legendary' : 'info',
        activeDef ? activeDef.summary : '已恢复基础职业流派',
      )
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onUpgradeHelliquary() {
      const res = upgradeHelliquary(profile)
      if (!res.ok) {
        if (res.reason === 'scoria') {
          notifications.notify('地狱熔渣不足', 'warning', '击败各大秘境首领或不朽秘境守护者收集熔渣')
        } else if (res.reason === 'gold') {
          notifications.notify('金币不足', 'warning', '刷怪或分解装备获取更多金币')
        }
        return
      }
      audioEngine.play('level-up')
      syncDerivedStats(false)
      notifications.notify(
        `地狱魔匣强化至 Lv.${res.newLevel}!`,
        'legendary',
        `战力 CR 与全属性大幅提升 · 当前总战力 ${computeHeroPowerScore(profile)}`,
      )
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onToggleRemain(remainId) {
      const res = toggleSocketDemonicRemain(profile, remainId)
      if (!res.ok) {
        notifications.notify('魔匣槽位已满', 'warning', '最多同时镶嵌 5 件恶魔遗骸，请先卸下一件')
        return
      }
      audioEngine.play('equip')
      syncDerivedStats(false)
      const def = DEMONIC_REMAINS[remainId]
      notifications.notify(
        res.socketed ? `已镶嵌遗骸 · ${def.zhName}` : `已卸下遗骸 · ${def.zhName}`,
        res.socketed ? 'legendary' : 'info',
        res.socketed ? `${def.summary}` : '遗骸已收纳回地狱魔匣',
      )
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onSelectParagonTree(treeId: ParagonTreeId) {
      if (!(treeId in PARAGON_TREES)) return
      profile.activeParagonTree = treeId
      audioEngine.play('level-up')
      syncDerivedStats(false)
      const def = getParagonTree(treeId)
      notifications.notify(`巅峰专精切换 · ${def.zhName}`, 'legendary', def.summary)
      requestSave('equipment')
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    onToggleTelemetry: applyTelemetrySetting,
    onNewCharacter() {
      void startNewCharacter()
    },
    onOpenChange(open) {
      if (open) {
        audioEngine.play('ui-click')
        if (classSelectPanel.isOpen) classSelectPanel.close()
        if (pauseMenu.isOpen) pauseMenu.close()
        refreshInventoryPanel()
      }
      syncModalPause()
    },
  })

  const ascendToNextTier = (): void => {
    audioEngine.play('level-up')
    const idx = DUNGEON_IDS.indexOf(roster.selectedDungeon)
    if (idx >= 0 && idx < DUNGEON_IDS.length - 1) {
      switchDungeon(DUNGEON_IDS[idx + 1])
    } else if (!roster.bloodMoon) {
      toggleBloodMoon(true)
    } else {
      restartRun()
    }
  }

  const runResultOverlay = createRunResultOverlay(
    shell,
    restartRun,
    () => {
      runResultOverlay.hide()
      classSelectPanel.open()
    },
    ascendToNextTier,
    () => {
      runResultOverlay.hide()
      openReliquaryModal()
    },
  )

  const handleBagToggle = (): void => {
    if (runResultOverlay.isVisible) return
    inventoryPanel.toggle()
  }
  const handleClassToggle = (): void => {
    if (runResultOverlay.isVisible) return
    if (characterName && options.onReturnToLobby) {
      void flushSave().finally(() => options.onReturnToLobby?.())
      return
    }
    classSelectPanel.toggle()
  }
  const handleMenuToggle = (): void => {
    if (runResultOverlay.isVisible) return
    pauseMenu.toggle()
  }
  const handleFlaskClick = (): void => {
    if (gameState.mode !== 'playing') return
    pendingFlaskClick = true
  }
  const handleUltimateClick = (): void => {
    if (gameState.mode !== 'playing') return
    pendingUltimateClick = true
  }
  const handleDesktopSkillClick = (event: MouseEvent): void => {
    if (gameState.mode !== 'playing') return
    const button = event.target instanceof Element
      ? event.target.closest<HTMLButtonElement>('[data-skill-slot]')
      : null
    if (!button) return
    const slot = button.dataset.skillSlot as SkillActionSlot
    if (SKILL_SLOTS.includes(slot)) debugActionPresses[slot] = true
  }
  const handleDodgeQuickClick = (): void => {
    if (gameState.mode !== 'playing') return
    debugActionPresses.dodge = true
  }
  const handleGemsQuickClick = (): void => {
    if (runResultOverlay.isVisible) return
    inventoryPanel.toggle('gems')
  }
  const handleBountiesQuickClick = (): void => {
    if (runResultOverlay.isVisible) return
    inventoryPanel.toggle('bounties')
  }
  const handleMerchantPromptClick = (): void => {
    if (gameState.mode !== 'playing' || dungeonState.phase !== 'eliteCleared') return
    if (blessingOverlay.isOpen || merchantOverlay.isOpen) return
    audioEngine.play('ui-click')
    merchantOverlay.open(merchantState, profile.gold)
    syncModalPause()
  }
  const handleCanvasPointerMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || gameState.mode !== 'playing') {
      cinemaReticle.hidden = true
      return
    }
    cinemaReticle.hidden = false
    cinemaReticle.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`
  }
  const handleCanvasPointerLeave = (): void => {
    cinemaReticle.hidden = true
  }
  const handleCampPromptClick = (): void => {
    if (gameState.mode !== 'playing' || !nearbyCampTarget) return
    if (nearbyCampTarget === 'reliquary') {
      openReliquaryModal()
    } else if (nearbyCampTarget === 'waystone') {
      waystoneOverlay.open({
        selectedDungeon: roster.selectedDungeon,
        bloodMoon: Boolean(roster.bloodMoon),
        bestRiftFloor: profile.dungeon.bestRiftFloor ?? 0,
        clears: profile.dungeon.clears,
        reliquaryKeys: ensureReliquaryState(profile).keys,
      })
    }
  }
  const handleReliquaryToggle = (): void => {
    if (reliquaryOverlay.isOpen) reliquaryOverlay.close()
    else openReliquaryModal()
  }
  const handleHelliquaryQuickClick = (): void => {
    if (runResultOverlay.isVisible) return
    inventoryPanel.toggle('helliquary')
  }
  const handlePortraitPlateClick = (): void => {
    if (runResultOverlay.isVisible) return
    inventoryPanel.toggle('bag')
  }
  portraitPlate.addEventListener('click', handlePortraitPlateClick)
  bagToggle.addEventListener('click', handleBagToggle)
  reliquaryToggle.addEventListener('click', handleReliquaryToggle)
  worldMapToggle.addEventListener('click', openWorldMap)
  classToggle.addEventListener('click', handleClassToggle)
  menuToggle.addEventListener('click', handleMenuToggle)
  flaskButton.addEventListener('click', handleFlaskClick)
  dodgeQuickButton?.addEventListener('click', handleDodgeQuickClick)
  helliquaryQuickButton?.addEventListener('click', handleHelliquaryQuickClick)
  gemsQuickButton?.addEventListener('click', handleGemsQuickClick)
  bountiesQuickButton?.addEventListener('click', handleBountiesQuickClick)
  merchantPromptBtn.addEventListener('click', handleMerchantPromptClick)
  campPromptBtn.addEventListener('click', handleCampPromptClick)
  ultimateButton.addEventListener('click', handleUltimateClick)
  desktopSkillBar.addEventListener('click', handleDesktopSkillClick)
  canvas.addEventListener('pointermove', handleCanvasPointerMove)
  canvas.addEventListener('pointerleave', handleCanvasPointerLeave)

  const handleShortcutKeyDown = (event: KeyboardEvent): void => {
    if (event.isComposing || event.metaKey || event.altKey || event.ctrlKey || event.repeat) return
    if (event.code === 'KeyL' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      if (event.shiftKey) gameState.lockedTargetId = null
      else cycleLock(gameState, playerEntity)
    } else if (event.code === 'KeyI') {
      if (runResultOverlay.isVisible) return
      event.preventDefault()
      inventoryPanel.toggle('bag')
    } else if (event.code === 'KeyH') {
      if (runResultOverlay.isVisible) return
      event.preventDefault()
      inventoryPanel.toggle('helliquary')
    } else if (event.code === 'KeyK') {
      if (runResultOverlay.isVisible) return
      event.preventDefault()
      inventoryPanel.toggle('skills')
    } else if (event.code === 'KeyT') {
      if (runResultOverlay.isVisible) return
      event.preventDefault()
      inventoryPanel.toggle('talents')
    } else if (event.code === 'KeyG') {
      if (runResultOverlay.isVisible) return
      event.preventDefault()
      inventoryPanel.toggle('gems')
    } else if (event.code === 'KeyB') {
      if (runResultOverlay.isVisible) return
      event.preventDefault()
      inventoryPanel.toggle('bounties')
    } else if (event.code === 'KeyU') {
      if (runResultOverlay.isVisible) return
      event.preventDefault()
      handleReliquaryToggle()
    } else if (event.code === 'KeyM') {
      if (runResultOverlay.isVisible) return
      event.preventDefault()
      openWorldMap()
    } else if (event.code === 'KeyE') {
      if (runResultOverlay.isVisible || blessingOverlay.isOpen) return
      if (dungeonState.phase === 'eliteCleared' && gameState.mode === 'playing') {
        event.preventDefault()
        handleMerchantPromptClick()
      } else if (nearbyCampTarget && gameState.mode === 'playing') {
        event.preventDefault()
        handleCampPromptClick()
      }
    } else if (event.code === 'KeyC') {
      if (runResultOverlay.isVisible) return
      event.preventDefault()
      classSelectPanel.toggle()
    } else if (event.code === 'Escape') {
      if (gemRevealOverlay.isOpen()) {
        event.preventDefault()
        gemRevealOverlay.hide()
        return
      }
      if (runResultOverlay.isVisible) return
      event.preventDefault()
      if (waystoneOverlay.isOpen) waystoneOverlay.close()
      else if (reliquaryOverlay.isOpen) reliquaryOverlay.close()
      else if (merchantOverlay.isOpen) merchantOverlay.close()
      else if (inventoryPanel.isOpen) inventoryPanel.close()
      else if (classSelectPanel.isOpen) classSelectPanel.close()
      else pauseMenu.toggle()
    } else if (event.code === 'KeyR' && runResultOverlay.isVisible) {
      event.preventDefault()
      restartRun()
    }
  }
  window.addEventListener('keydown', handleShortcutKeyDown)

  const initialClassName = getClassDefinition(profile.classId).name
  const initialRealm = getCultivationRealm(profile.progression.level)
  if (initialLoad?.status === 'loaded') {
    notifications.notify('存档已载入', 'info', `Lv.${profile.progression.level} ${initialRealm.name} · ${initialClassName}`)
  } else if (initialLoad?.status === 'migrated') {
    notifications.notify(
      '存档已平滑升级',
      'info',
      `Lv.${profile.progression.level} ${initialRealm.name} · ${initialClassName}`,
    )
  } else if (initialLoad?.status === 'corrupt') {
    notifications.notify('存档已重置', 'warning', '检测到损坏数据，已于本地备份并重建')
  }
  if (repository?.kind === 'memory') {
    notifications.notify(
      '离线试玩模式',
      'info',
      '当前进度仅保存在本次会话中，登录账号可云端永久存档',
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
    syncUiMode()
    const width = Math.max(1, window.innerWidth)
    const height = Math.max(1, window.innerHeight)
    updateCameraProjection(width, height)
    renderer.setPixelRatio(getEffectivePixelRatio())
    renderer.setSize(width, height, false)
    if (composer) {
      composer.setPixelRatio(getEffectivePixelRatio())
      composer.setSize(width, height)
    }
    cinematicPost?.setResolution(width, height)
    syncShadows()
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
    const stage = (attack.comboStage === 0 ? 1 : attack.comboStage) as 1 | 2 | 3
    const tuning = getAttackTuning(stage, playerEntity.classId)
    const attackPhaseDuration = attack.phase === 'windup'
      ? tuning.windup
      : attack.phase === 'active'
        ? tuning.active
        : attack.phase === 'recovery'
          ? tuning.recovery
          : 0

    const anySkillTimer = Math.max(
      combat.skills.skill1.activeTimer,
      combat.skills.skill2.activeTimer,
      combat.skills.skill3.activeTimer,
      combat.skills.skill4.activeTimer,
    )

    animatePlayerProxy(player, {
      player: playerEntity,
      speed: currentSpeed,
      elapsedTime,
      attackStage: stage,
      attackPhaseDuration,
      anySkillTimer,
    })

    const dodge = combat.dodge
    const facingX = Math.sin(playerEntity.components.transform.rotationY)
    const facingZ = Math.cos(playerEntity.components.transform.rotationY)
    const lateralDodge = facingX * dodge.direction.z - facingZ * dodge.direction.x
    player.body.rotation.z = dodge.active ? Math.max(-0.22, Math.min(0.22, lateralDodge * 0.22)) : 0
    player.root.scale.set(1, 1, 1)

    if (bossPresentation && visibleBossId !== null && !gameState.entities.has(visibleBossId)) {
      scene.remove(bossPresentation.root)
      disposeObject3D(bossPresentation.root)
      bossPresentation = null
      visibleBossId = null
    }
    for (const [id, previous] of enemyPresentations) {
      if (gameState.entities.has(id)) continue
      scene.remove(previous.root)
      disposeObject3D(previous.root)
      enemyPresentations.delete(id)
    }
    for (const entity of gameState.entities.values()) {
      if (entity.kind === 'enemy') {
        let presentation = enemyPresentations.get(entity.id)
        if (!presentation) {
          presentation = createEnemyPresentation(entity.enemyType)
          enemyPresentations.set(entity.id, presentation)
          scene.add(presentation.root)
          if (entity.enemyType === 'ashenReaverElite') {
            const affix = getEliteAffixDef(entity)
            if (affix) {
              floatingText.spawn(entity.components.transform.position, `精英 · [${affix.zhName}]`, 'banner')
              notifications.notify(`精英词缀 · ${affix.zhName}`, 'rare', affix.desc)
            }
          }
        }
        updateEnemyPresentation(presentation, entity, elapsedTime)
      } else if (entity.kind === 'boss') {
        if (!bossPresentation) {
          bossPresentation = createBossPresentation(entity.bossType)
          visibleBossId = entity.id
          scene.add(bossPresentation.root)
        }
        updateBossPresentation(bossPresentation, entity, elapsedTime)
      }
    }
    updateDungeonPresentation(dungeonPresentation, dungeonState, deltaSeconds)
    dropPresentation.update(rewardState.drops, deltaSeconds)
    effectPresentation.update(gameState.projectiles, gameState.areaEffects, elapsedTime)

    const manual = resolveLock(gameState, playerEntity)
    touchControls.setLockState(Boolean(manual))
    const target = manual ?? findRangedAim(gameState, playerEntity, LOCK_RANGE).target
    if (target && !playerEntity.components.health.isDead) {
      const lockTarget = {
        ...target.components.transform.position,
        radius: target.components.collider.radius,
        isBoss: target.kind === 'boss',
      }
      targetLockRing.visible = true
      targetLockRing.position.set(lockTarget.x, 0.042, lockTarget.z)
      targetLockRing.rotation.z = elapsedTime * 1.4
      const pulse = 1 + Math.sin(elapsedTime * 6.5) * 0.07
      const scale = (lockTarget.radius + 0.34) * pulse
      targetLockRing.scale.setScalar(scale)
      targetLockMat.color.setHex(manual ? 0x59eeff : lockTarget.isBoss ? 0xff4e42 : 0xffc84a)
    } else {
      targetLockRing.visible = false
    }

    // Pure Diablo Immortal ARPG mode: no Sekiro guard shield arc
    guardAegisMesh.visible = false
  }

  const update = (deltaSeconds: number): void => {
    const rawDelta = Math.min(Math.max(deltaSeconds, 0), MAX_DELTA)
    if (hitStopRemaining > 0) {
      hitStopRemaining = Math.max(0, hitStopRemaining - rawDelta)
      combatVfx.update(rawDelta * 0.25)
      floatingText.update(camera, window.innerWidth, window.innerHeight, rawDelta)
      return
    }
    let delta = rawDelta
    if (slowMoRemaining > 0) {
      slowMoRemaining = Math.max(0, slowMoRemaining - rawDelta)
      delta = rawDelta * slowMoScale
      if (slowMoRemaining === 0) slowMoScale = 1
    }
    elapsedTime += delta
    environment.update(elapsedTime)
    sanctumCamp.update(elapsedTime, !endlessRift.active && !bossRush.active, ensureReliquaryState(profile).keys > 0)
    combatVfx.update(delta)
    combatTrails.update(delta)
    if (playerEntity.combat.dodge.active) {
      dodgeTrailTimer -= delta
      if (dodgeTrailTimer <= 0) {
        dodgeTrailTimer = 0.1
        const dp = playerEntity.components.transform.position
        const activeTm = ensureReliquaryState(profile).activeTransmog
        const trailHex = activeTm !== 'default'
          ? HERO_TRANSMOGS[activeTm].accentHex
          : playerEntity.classId === 'wizard'
            ? 0x70c8ff
            : playerEntity.classId === 'demonHunter'
              ? 0xff7852
              : 0xffc85a
        combatTrails.spawnDodgeAfterimage(dp.x, dp.y, dp.z, playerEntity.components.transform.rotationY, trailHex, false)
      }
    }
    ambientWeather.update(delta, playerEntity.components.transform.position.x, playerEntity.components.transform.position.z)
    const hpRatio = Math.max(0, playerEntity.components.health.current / Math.max(1, playerEntity.components.health.maximum))
    if (hpRatio >= delayedHealthFraction) {
      delayedHealthFraction = hpRatio
    } else {
      delayedHealthFraction = Math.max(hpRatio, delayedHealthFraction - delta * 0.42)
    }
    if (healthDrain) healthDrain.style.transform = `scaleX(${delayedHealthFraction})`
    if (damageFlashRemaining > 0) {
      damageFlashRemaining = Math.max(0, damageFlashRemaining - delta)
      cinemaVignette.classList.toggle('is-hit-flash', damageFlashRemaining > 0)
    }
    cinemaVignette.classList.toggle(
      'is-low-hp',
      !playerEntity.components.health.isDead && hpRatio > 0 && hpRatio <= 0.32,
    )

    resolveLock(gameState, playerEntity)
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
    const flaskPressed = input.consumePendingFlaskPress()
      || touchControls.consumePendingFlaskPress()
      || pendingFlaskClick
    pendingFlaskClick = false
    const ultimatePressed = (!runResultOverlay.isVisible && input.consumePendingUltimatePress())
      || touchControls.consumePendingUltimatePress()
      || pendingUltimateClick
    pendingUltimateClick = false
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
        guardHeld: false,
        flaskPressed,
        ultimatePressed,
        skill1Pressed: keyboardPresses.skill1
          || touchPresses.skill1
          || debugActionPresses.skill1,
        skill2Pressed: keyboardPresses.skill2
          || touchPresses.skill2
          || debugActionPresses.skill2,
        skill3Pressed: keyboardPresses.skill3
          || touchPresses.skill3
          || debugActionPresses.skill3,
        skill4Pressed: keyboardPresses.skill4
          || touchPresses.skill4
          || debugActionPresses.skill4,
        keyboard: inputState,
        touch: touchMovement,
        lastTouch: touchControls.getLastMovement(),
        camera: movementBasis,
      },
      delta,
      handleCombatEvent,
    )
    const settleKillStreakPayout = (payout: ReturnType<typeof updateKillStreak>): void => {
      if (!payout) return
      const xpRes = grantXp(profile.progression, payout.bonusXp)
      profile.gold += payout.bonusGold
      runXpGained += xpRes.granted
      runGoldGained += payout.bonusGold
      if (xpRes.levelsGained > 0) {
        runLevelsGained += xpRes.levelsGained
        syncDerivedStats(true)
        audioEngine.play('level-up')
      }
      floatingText.spawn(
        playerEntity.components.transform.position,
        `${payout.tierLabel} +${payout.bonusGold}G`,
        'gold',
      )
      notifications.notify(
        `${payout.count}× ${payout.tierLabel} BONUS`,
        'legendary',
        `+${payout.bonusXp} XP · +${payout.bonusGold} Gold`,
      )
      requestSave('checkpoint')
    }

    if (gameState.mode === 'playing') {
      runElapsedSeconds += delta
      undyingVigorCooldown = Math.max(0, undyingVigorCooldown - delta)
      updateStyleRank(styleRank, delta)
      settleKillStreakPayout(updateKillStreak(killStreak, delta))
      shrinePresentation.update(dungeonShrines, elapsedTime)
      worldPortals.update(elapsedTime)
      const pPos = playerEntity.components.transform.position
      const walkedOath = worldPortals.detectCrossroadsWalkIn(pPos.x, pPos.z)
      if (walkedOath) {
        selectChamberOath(walkedOath)
      }
      worldPortals.setExitActive(
        !endlessRift.active && !bossRush.active && Boolean(dungeonState.openedGates.exitGate),
      )

      // Permanent 3D Cross-Zone World Transfer Portals (walk-in 0.55s channel -> warp to connected map!)
      if (!endlessRift.active && !bossRush.active) {
        portalArrivalCooldown = Math.max(0, portalArrivalCooldown - delta)
        const nearPortal = portalArrivalCooldown <= 0
          ? detectZonePortalProximity(dungeonState.id, pPos.x, pPos.z, 1.65)
          : null
        if (nearPortal) {
          if (portalChannelId === nearPortal.id) {
            portalChannelElapsed += delta
          } else {
            portalChannelId = nearPortal.id
            portalChannelElapsed = delta
          }
          if (portalChannelElapsed >= 0.55) {
            const destId = nearPortal.targetDungeon
            portalChannelId = null
            portalChannelElapsed = 0
            warpThroughZonePortal(destId)
            return
          }
        } else {
          portalChannelId = null
          portalChannelElapsed = 0
        }
        zoneTransferPortals.update(elapsedTime, portalChannelId, Math.min(1, portalChannelElapsed / 0.55))
      } else {
        zoneTransferPortals.update(elapsedTime, null, 0)
      }

      // Pure Diablo Immortal mode: Ritual Beacon capture ring disabled
      ritualBeaconState.active = false
      ritualRingMesh.visible = false
      ritualFillMesh.visible = false
      const triggered = findTriggeredShrine(dungeonShrines, pPos.x, pPos.z)
      if (triggered) {
        triggered.consumed = true
        const def = SHRINE_DEFINITIONS[triggered.kind]
        const buffs = playerEntity.combat.buffs
        const maxHp = playerEntity.components.health.maximum
        combatVfx.spawnShockwave(triggered.x, triggered.z, def.colorHex, 3.8, 0.45)
        combatVfx.spawnHitBurst(triggered.x, 1.4, triggered.z, def.colorHex, 16, 1.3)
        cameraShake = Math.max(cameraShake, 0.24)
        floatingText.spawn({ x: triggered.x, y: 0.6, z: triggered.z }, `${def.zhName}!`, 'banner')
        audioEngine.play(triggered.kind === 'greed' ? 'rare-drop' : 'level-up')

        if (triggered.kind === 'frenzy') {
          buffs.damageBonusMultiplier = Math.max(buffs.damageBonusMultiplier, 1.45)
          buffs.damageBonusRemaining = Math.max(buffs.damageBonusRemaining, 14)
          buffs.speedBonusMultiplier = Math.max(buffs.speedBonusMultiplier, 1.2)
          buffs.speedBonusRemaining = Math.max(buffs.speedBonusRemaining, 14)
          addUltimateCharge(playerEntity, 40)
        } else if (triggered.kind === 'protection') {
          const shield = Math.round(maxHp * 0.6)
          const heal = Math.round(maxHp * 0.35)
          buffs.shieldAmount = Math.max(buffs.shieldAmount, shield)
          buffs.shieldRemaining = Math.max(buffs.shieldRemaining, 14)
          playerEntity.components.health.current = Math.min(maxHp, playerEntity.components.health.current + heal)
          floatingText.spawn(pPos, `+${heal}`, 'heal')
        } else if (triggered.kind === 'haste') {
          buffs.speedBonusMultiplier = Math.max(buffs.speedBonusMultiplier, 1.35)
          buffs.speedBonusRemaining = Math.max(buffs.speedBonusRemaining, 14)
          for (const slot of SKILL_SLOTS) playerEntity.combat.skills[slot].cooldownRemaining = 0
          playerEntity.combat.dodge.cooldownRemaining = 0
        } else if (triggered.kind === 'greed') {
          const bonusGold = 80 + Math.floor(randomSource.next() * 61)
          profile.gold += bonusGold
          runGoldGained += bonusGold
          floatingText.spawn(pPos, `+${bonusGold}G`, 'gold')
          const rarity: ItemRarity = randomSource.next() < 0.35 ? 'legendary' : 'rare'
          const item = rollItem(
            rarity,
            Math.max(1, profile.progression.level + 1),
            randomSource,
            () => allocateItemId(profile),
          )
          const drop = spawnDrop(rewardState, item, triggered.x + 0.9, triggered.z + 0.9)
          handleRewardEvent({ type: 'lootDropped', drop })
        }
        notifications.notify(`${def.zhName}激活`, triggered.kind === 'greed' ? 'legendary' : 'level', def.summary)
        requestSave('checkpoint')
      }
    }
    if (bossIntroRemaining > 0) {
      bossIntroRemaining = Math.max(0, bossIntroRemaining - delta)
      if (bossIntroRemaining === 0) bossIntroBanner.hidden = true
    }
    if (gameState.mode !== 'paused') {
      if (bossRush.active) {
        const rushTick = updateBossRush(gameState, bossRush, delta, Boolean(roster.bloodMoon))
        if (rushTick.stageDefeated !== null && !rushTick.gauntletCleared) {
          const healAmt = Math.round(playerEntity.components.health.maximum * 0.45)
          playerEntity.components.health.current = Math.min(
            playerEntity.components.health.maximum,
            playerEntity.components.health.current + healAmt,
          )
          refillFlaskCharge(playerEntity, 1)
          audioEngine.play('level-up')
          floatingText.spawn(playerEntity.components.transform.position, `第 ${rushTick.stageDefeated + 1} 王伏诛! 生命回复 +45%`, 'banner')
        }
        if (rushTick.nextStageSpawned) {
          audioEngine.play('boss-horn')
          bossIntroTitle.textContent = rushTick.nextStageSpawned.zhBossName
          bossIntroSub.textContent = `◆ 三王试炼 · 第 ${rushTick.nextStageSpawned.stageIndex + 1} / ${BOSS_RUSH_ORDER.length} 战 ◆`
          bossIntroBanner.hidden = false
          bossIntroRemaining = 1.65
          notifications.notify(
            `第 ${rushTick.nextStageSpawned.stageIndex + 1} 王降临 · ${rushTick.nextStageSpawned.zhBossName}`,
            'legendary',
            '准备迎战全新首领机制!',
          )
        }
        if (rushTick.gauntletCleared) {
          grantReliquaryKeys(profile, 3)
          const pPos = playerEntity.components.transform.position
          for (let i = 0; i < 2; i += 1) {
            const leg = rollItem('legendary', Math.min(10, profile.progression.level + 2), randomSource, () => allocateItemId(profile))
            const added = addItem(profile.inventory, leg)
            if (!added.ok) {
              const drop = spawnDrop(rewardState, leg, pPos.x + (i === 0 ? -0.9 : 0.9), pPos.z - 0.8)
              handleRewardEvent({ type: 'lootDropped', drop })
            }
          }
          notifications.notify('三王试炼全通！', 'legendary', '获得 +3 暗蚀秘钥与 2 件高阶传奇装备!')
        }
      } else if (endlessRift.active) {
        const riftTick = updateEndlessRift(gameState, endlessRift, delta, Boolean(roster.bloodMoon))
        if (riftTick.floorCleared !== null) {
          const clearedFloor = riftTick.floorCleared
          if (clearedFloor > (profile.dungeon.bestRiftFloor ?? 0)) {
            profile.dungeon.bestRiftFloor = clearedFloor
          }
          const healAmt = Math.round(playerEntity.components.health.maximum * 0.25)
          playerEntity.components.health.current = Math.min(
            playerEntity.components.health.maximum,
            playerEntity.components.health.current + healAmt,
          )
          audioEngine.play('level-up')
          floatingText.spawn(playerEntity.components.transform.position, `裂隙第 ${clearedFloor} 层肃清!`, 'banner')
          if (clearedFloor % 3 === 0 || endlessRift.guardianSpawned) {
            grantReliquaryKeys(profile, 1)
            const riftHq = grantBossHelliquaryDrop(profile, dungeonState.id)
            if (riftHq.unlockedRemain) syncDerivedStats(false)
            const pPos = playerEntity.components.transform.position
            const legCount = endlessRift.crestTier === 'legendary' ? 2 : 1
            for (let li = 0; li < legCount; li += 1) {
              const leg = rollItem('legendary', Math.min(12, profile.progression.level + 2), randomSource, () => allocateItemId(profile))
              const drop = spawnDrop(rewardState, leg, pPos.x + (li === 0 ? 0.8 : -0.8), pPos.z - 0.8)
              handleRewardEvent({ type: 'lootDropped', drop })
            }
            if (endlessRift.crestTier === 'legendary') {
              const gem = rollRandomLegendaryGem(profile.gems, randomSource)
              profile.gems.stash.push(gem)
              gemRevealOverlay.show(gem, '传奇不朽钥石 · 秘境守护者掉落')
            }
            notifications.notify(
              `不朽秘境第 ${clearedFloor} 层守护者伏诛！`,
              'legendary',
              endlessRift.crestTier === 'legendary'
                ? '+1 秘钥 · 必爆双传奇 + 传奇宝石!'
                : '+1 秘钥 · 必掉高阶传奇装备!',
            )
          }
          checkAchievements()
          requestSave('checkpoint')
        }
        if (riftTick.nextFloorSpawned !== null) {
          const isGuardian = riftTick.nextFloorSpawned % 3 === 0
          audioEngine.play(isGuardian ? 'boss-horn' : 'enemy-telegraph')
          notifications.notify(
            isGuardian ? `裂隙第 ${riftTick.nextFloorSpawned} 层 · 裂隙首领降临!` : `无尽裂隙 · 第 ${riftTick.nextFloorSpawned} 层`,
            isGuardian ? 'legendary' : 'info',
            isGuardian ? '裂隙守护首领现身战场!' : '新一波强化敌群已刷出!',
          )
        }
      } else {
        updateDungeonFlow(gameState, dungeonState, dungeonWorld)
        const respawnEvent = updateZoneRespawns(gameState, dungeonState, zoneRespawn, randomSource, delta)
        if (respawnEvent) {
          const glow = getDungeonRoute(dungeonState.id).atmosphere.shrineGlow
          combatVfx.spawnRuneArray(respawnEvent.x, respawnEvent.z, respawnEvent.hasElite ? 0xff9a38 : glow, 3.0, 0.9)
          combatVfx.spawnShockwave(respawnEvent.x, respawnEvent.z, respawnEvent.hasElite ? 0xff7038 : glow, 3.4, 0.42)
          combatVfx.spawnHitBurst(respawnEvent.x, 0.9, respawnEvent.z, glow, 14, 1.15)
          floatingText.spawn(
            { x: respawnEvent.x, y: 0.4, z: respawnEvent.z },
            respawnEvent.hasElite
              ? `Lv.${respawnEvent.zoneLevel} 精英现身 · ${respawnEvent.areaName}!`
              : `Lv.${respawnEvent.zoneLevel} 魔物刷新 · ${respawnEvent.areaName}`,
            'banner',
          )
          if (respawnEvent.hasElite) {
            notifications.notify(
              `野外精英降临 · Lv.${respawnEvent.zoneLevel}`,
              'rare',
              `${respawnEvent.areaName} 刷出强化精英与随行魔物`,
            )
          }
        }
        const routeDmgMult = getDungeonRoute(dungeonState.id).damageMultiplier
          * (dungeonState.bloodMoon ? BLOOD_MOON_MODIFIER.damageMultiplier : 1)
        updateRoomHazard(roomHazard, dungeonState, gameState, delta, routeDmgMult, handleCombatEvent)
        roomHazardVisual.sync(roomHazard)

        // Diablo Immortal Dynamic Open-World Events (Treasure Goblin & Cursed Chest)
        const pPosEv = playerEntity.components.transform.position
        const evTick = updateWorldEvents(
          worldEvents,
          dungeonState.id,
          pPosEv.x,
          pPosEv.z,
          delta,
          randomSource,
          dungeonState.phase !== 'boss' && dungeonState.phase !== 'complete',
        )
        if (evTick.goblinSpawned) {
          audioEngine.play('goblin-laugh')
          combatVfx.spawnShockwave(evTick.goblinSpawned.x, evTick.goblinSpawned.z, 0xffd54a, 3.2, 0.45)
          notifications.notify('💰 远古宝藏哥布林现身！', 'legendary', `出现在 ${evTick.goblinSpawned.areaName}，限时击杀必爆传奇与金币喷泉！`)
        }
        if (evTick.goblinDroppedCoin) {
          spawnCombatOrb(combatOrbs, 'goblinCoin', evTick.goblinDroppedCoin.x, evTick.goblinDroppedCoin.z, evTick.goblinDroppedCoin.gold, randomSource)
        }
        if (evTick.goblinEscaped) {
          notifications.notify('宝藏哥布林钻入传送门逃脱了', 'warning', '下次遇到记得用突进与控制技能迅速留住它！')
        }
        if (evTick.chestSpawned) {
          combatVfx.spawnRuneArray(evTick.chestSpawned.x, evTick.chestSpawned.z, 0xff3b58, 2.4, 0.8)
          notifications.notify('☠ 远古诅咒宝箱显现！', 'rare', `前往 ${evTick.chestSpawned.areaName} 靠近开启宝箱，击退伏击赢取高阶战利品！`)
        }
        if (worldEvents.cursedChest.active && !worldEvents.cursedChest.triggered) {
          const distChest = Math.hypot(pPosEv.x - worldEvents.cursedChest.x, pPosEv.z - worldEvents.cursedChest.z)
          if (distChest <= 2.3 && triggerCursedChest(worldEvents)) {
            audioEngine.play('boss-horn')
            combatVfx.spawnShockwave(worldEvents.cursedChest.x, worldEvents.cursedChest.z, 0xff3b58, 3.8, 0.48)
            floatingText.spawn({ x: worldEvents.cursedChest.x, y: 1.0, z: worldEvents.cursedChest.z }, '诅咒宝箱开启 · 迎战伏击!', 'banner')
            const cx = worldEvents.cursedChest.x
            const cz = worldEvents.cursedChest.z
            const types = ['ashenReaver', 'ashenStalker', 'ashenArcher', 'ashenReaver'] as const
            for (let i = 0; i < 4; i += 1) {
              const a = (i / 4) * Math.PI * 2
              const eid = allocateEntityId(gameState)
              const foe = createEnemyEntity(eid, types[i], { x: cx + Math.cos(a) * 2.8, z: cz + Math.sin(a) * 2.8 })
              foe.combat.state = 'chase'
              gameState.entities.set(eid, foe)
            }
          }
        }
      }

      // Update Physical Diablo Immortal Health Globes, Elder Rift Progress Orbs & Goblin Coins
      const pPosOrb = playerEntity.components.transform.position
      const pickedOrbs = updateCombatOrbs(combatOrbs, pPosOrb.x, pPosOrb.z, delta)
      for (const orb of pickedOrbs) {
        if (orb.kind === 'healthGlobe') {
          const healAmt = Math.round(playerEntity.components.health.maximum * orb.value)
          playerEntity.components.health.current = Math.min(
            playerEntity.components.health.maximum,
            playerEntity.components.health.current + healAmt,
          )
          audioEngine.play('health-globe')
          floatingText.spawn(pPosOrb, `+${healAmt} 生命血球`, 'heal')
        } else if (orb.kind === 'riftProgress') {
          const filled = addRiftProgress(endlessRift, orb.value)
          audioEngine.play('rift-orb')
          floatingText.spawn(pPosOrb, `+${Math.round(orb.value)}% 秘境进度`, 'banner')
          if (filled) {
            notifications.notify('秘境进度 100%！', 'legendary', '清完当前残敌后立即召唤不朽秘境守护者！')
          }
        } else if (orb.kind === 'goblinCoin') {
          profile.gold += orb.value
          runGoldGained += orb.value
          audioEngine.play('pickup')
          floatingText.spawn(pPosOrb, `+${orb.value}G`, 'gold')
        }
      }
      combatOrbPresentation.sync(combatOrbs.orbs, elapsedTime)
      goblinGroup.visible = worldEvents.goblin.active
      if (worldEvents.goblin.active) {
        goblinGroup.position.set(worldEvents.goblin.x, Math.abs(Math.sin(elapsedTime * 11)) * 0.14, worldEvents.goblin.z)
        goblinGroup.rotation.y = worldEvents.goblin.rotationY
        goblinAura.rotation.z = elapsedTime * 2.2
      }
      cursedChestGroup.visible = worldEvents.cursedChest.active
      if (worldEvents.cursedChest.active) {
        cursedChestGroup.position.set(worldEvents.cursedChest.x, 0, worldEvents.cursedChest.z)
        chestRing.rotation.z = -elapsedTime * 1.4
      }
      if (dungeonState.phase === 'elite' && activeChamberOath === 'bloodTrial' && dungeonState.escortId === null) {
        const escortId = allocateEntityId(gameState)
        const sentinel = createEnemyEntity(escortId, 'ashenSentinel', { x: 2.35, z: -3.15 })
        const route = getDungeonRoute(dungeonState.id)
        const bmMult = dungeonState.bloodMoon ? BLOOD_MOON_MODIFIER.enemyHealthMultiplier : 1
        const scaledHp = Math.round(sentinel.components.health.maximum * route.enemyHealthMultiplier * bmMult)
        sentinel.components.health.maximum = scaledHp
        sentinel.components.health.current = scaledHp
        gameState.entities.set(escortId, sentinel)
        dungeonState.escortId = escortId
        combatVfx.spawnRuneArray(2.35, -3.15, 0xffaa3b, 2.4, 0.7)
        floatingText.spawn({ x: 2.35, y: 1.0, z: -3.15 }, '黑曜盾卫护航!', 'banner')
      }
      if (dungeonState.phase === 'boss' && !bossIntroShown) {
        bossIntroShown = true
        bossIntroRemaining = 1.72
        ritualBeaconState.active = false
        ritualRingMesh.visible = ritualFillMesh.visible = false
        beaconHud.hidden = true
        notifications.clear()
        const route = getDungeonRoute(dungeonState.id)
        bossIntroTitle.textContent = route.zhBossName
        bossIntroSub.textContent = `◆ ${route.zhSubtitle} ◆`
        bossIntroBanner.hidden = false
        fovKick = Math.max(fovKick, 3.0)
        cameraShake = Math.max(cameraShake, 0.26)
        audioEngine.play('boss-horn')
      }
      if (gameState.mode === 'playing') {
        if (!grantedCombatBlessing && dungeonState.phase === 'combatCleared') {
          grantedCombatBlessing = true
          notifications.notify(
            `${getDungeonRoute(dungeonState.id).zhRooms.combat}肃清`,
            'level',
            '封门已开启 · 深入精英区域迎战守卫！',
          )
        } else if (!grantedEliteBlessing && dungeonState.phase === 'eliteCleared') {
          grantedEliteBlessing = true
          notifications.notify(
            '精英守卫伏诛',
            'legendary',
            '秘境行商已就位 · 补给后直面区域首领！',
          )
        }
      }
      const checkpoint = checkpointForPhase(dungeonState.phase)
      if (checkpoint && recordCheckpoint(profile, checkpoint)) {
        requestSave('checkpoint')
      }
      const route = getDungeonRoute(dungeonState.id)
      const isBloodMoon = dungeonState.bloodMoon
      const styleBonusMult = 1
      const riftMult = endlessRift.active ? getRiftRewardMultipliers(endlessRift.floor) : null
      const midasGoldMult = activeLegendaryPowers.has('midasCrown') ? 1.35 : 1
      const activeParagon = getParagonTree(profile.activeParagonTree)
      updateRewards(gameState, rewardState, profile, randomSource, handleRewardEvent, {
        xpMultiplier: (riftMult?.xpMultiplier ?? route.xpMultiplier)
          * (isBloodMoon ? BLOOD_MOON_MODIFIER.xpMultiplier : 1)
          * styleBonusMult
          * activeParagon.xpMultiplier,
        goldMultiplier: (riftMult?.goldMultiplier ?? route.xpMultiplier)
          * (isBloodMoon ? BLOOD_MOON_MODIFIER.goldMultiplier : 1)
          * styleBonusMult
          * midasGoldMult
          * activeParagon.goldMultiplier,
        bonusItemLevel: (riftMult?.bonusItemLevel ?? route.bonusItemLevel) + (isBloodMoon ? 1 : 0),
        fixedZoneLevel: route.fixedLevel,
        bossGuaranteedRares: route.bossGuaranteedRares,
        bossGuaranteedLegendaries: route.bossGuaranteedLegendaries ?? 0,
        legendaryBonusChance: (isBloodMoon ? BLOOD_MOON_MODIFIER.legendaryBonusChance : 0)
          + (endlessRift.active ? Math.min(0.4, endlessRift.floor * 0.05) : 0)
          + activeParagon.legendaryBonusChance,
      }, delta)

      if (!runEnded && (gameState.mode === 'victory' || gameState.mode === 'defeat')) {
        runEnded = true
        settleKillStreakPayout(flushKillStreak(killStreak))
        let isNewBestTime = false
        if (gameState.mode === 'victory') {
          profile.dungeon.clears += 1
          const finished = Math.round(runElapsedSeconds * 100) / 100
          if (
            finished > 0
            && (profile.dungeon.fastestClearSeconds === null
              || finished < profile.dungeon.fastestClearSeconds)
          ) {
            profile.dungeon.fastestClearSeconds = finished
            isNewBestTime = true
          }
          recordCheckpoint(profile, 'cleared')
          const clearCodexPts = dungeonState.bloodMoon ? 120 : 80
          addCodexPoints(profile.codex, clearCodexPts)
          if (dungeonState.bloodMoon) {
            ensureAchievementState(profile).bloodMoonClears += 1
          }
          checkAchievements()
          audioEngine.play('victory')
        } else {
          profile.dungeon.defeats += 1
          audioEngine.play('defeat')
        }
        requestSave('runEnd')
        void flushSave()
        input.clear()
        touchControls.clear()
        if (inventoryPanel.isOpen) inventoryPanel.close()
        if (classSelectPanel.isOpen) classSelectPanel.close()
        if (pauseMenu.isOpen) pauseMenu.close()
        const nextIdx = DUNGEON_IDS.indexOf(roster.selectedDungeon) + 1
        const nextRoute = nextIdx > 0 && nextIdx < DUNGEON_IDS.length ? getDungeonRoute(DUNGEON_IDS[nextIdx]) : null
        const nextTierLabel = gameState.mode === 'victory'
          ? nextRoute
            ? `前往 ${nextRoute.zhName} · Lv.${nextRoute.fixedLevel} ${nextRoute.realmLabel} →`
            : !roster.bloodMoon
              ? '开启血月巅峰试炼 (+60% 收益) →'
              : null
          : null
        runResultOverlay.show({
          outcome: gameState.mode,
          xpGained: runXpGained,
          goldGained: runGoldGained,
          itemsFound: runItemsFound,
          level: profile.progression.level,
          levelsGained: runLevelsGained,
          clears: profile.dungeon.clears,
          durationSeconds: runElapsedSeconds,
          bestSeconds: profile.dungeon.fastestClearSeconds,
          isNewBestTime,
          nextTierLabel,
          totalDamageDealt: runDamageDealt,
          highestHit: runHighestHit,
          maxKillStreak: killStreak.bestStreak,
          reliquaryKeys: ensureReliquaryState(profile).keys,
          bossRushCleared: bossRush.completed,
        })
      }
    }
    input.clearPendingActionPresses()
    touchControls.clearPendingActionPresses()
    for (const slot of GAME_ACTION_SLOTS) debugActionPresses[slot] = false
    syncPlayerPresentation()
    syncCombatPresentation(delta)

    // Dynamic Cinematic Combat Camera: subtle look-ahead toward active Boss or locked target + Boss intro zoom
    let lookBiasX = 0
    let lookBiasZ = 0
    for (const entity of gameState.entities.values()) {
      if (entity.components.health.isDead) continue
      if (entity.kind === 'boss') {
        const bp = entity.components.transform.position
        const dx = bp.x - player.root.position.x
        const dz = bp.z - player.root.position.z
        const d = Math.hypot(dx, dz)
        if (d > 0.1 && d < 16) {
          const factor = Math.min(1.65, d * 0.22) / d
          lookBiasX = dx * factor
          lookBiasZ = dz * factor
        }
        break
      }
    }
    const introZoomDip = bossIntroRemaining > 0 ? Math.sin(Math.min(1, bossIntroRemaining / 1.65) * Math.PI) * 4.2 : 0
    cameraTarget.set(
      player.root.position.x + lookBiasX,
      player.root.position.y + playerFocusOffset.y,
      player.root.position.z + lookBiasZ,
    )
    desiredCameraPosition.set(
      player.root.position.x + cameraOffset.x + lookBiasX * 0.65,
      player.root.position.y + cameraOffset.y - introZoomDip * 0.16,
      player.root.position.z + cameraOffset.z + lookBiasZ * 0.65,
    )
    const followBlend = 1 - Math.exp(-5.5 * delta)
    camera.position.lerp(desiredCameraPosition, followBlend)
    if (cameraShake > 0.004) {
      cameraShake = Math.max(0, cameraShake - delta * 1.35)
      const jitterX = Math.sin(elapsedTime * 55) * cameraShake
      const jitterY = Math.cos(elapsedTime * 68) * cameraShake * 0.65
      camera.position.x += jitterX
      camera.position.y += jitterY
    }
    const targetFov = baseResponsiveFov + fovKick - introZoomDip
    if (fovKick > 0.02) {
      fovKick = Math.max(0, fovKick - delta * 14)
    }
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, delta * 12)
      camera.updateProjectionMatrix()
    }
    camera.lookAt(cameraTarget)
    camera.updateMatrixWorld()
    floatingText.update(camera, window.innerWidth, window.innerHeight, delta)

    // Project Gate-of-Mists floating serif titles over active 3D Swirling Shader Portals
    const projectPortalLabel = (btn: HTMLButtonElement, active: boolean, wx: number, wy: number, wz: number): void => {
      if (!active || gameState.mode !== 'playing') {
        btn.hidden = true
        return
      }
      portalProjectVec.set(wx, wy, wz).project(camera)
      if (portalProjectVec.z >= -1 && portalProjectVec.z <= 1) {
        const sx = (portalProjectVec.x * 0.5 + 0.5) * window.innerWidth
        const sy = (-portalProjectVec.y * 0.5 + 0.5) * window.innerHeight
        const onScreen = sx >= -70 && sx <= window.innerWidth + 70 && sy >= -36 && sy <= window.innerHeight + 36
        if (onScreen) {
          btn.hidden = false
          btn.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`
        } else {
          btn.hidden = true
        }
      } else {
        btn.hidden = true
      }
    }
    leftPortalLabel.hidden = true
    rightPortalLabel.hidden = true
    const exitPos = worldPortals.getExitPortalPosition()
    projectPortalLabel(
      exitPortalLabel,
      !endlessRift.active && !bossRush.active && Boolean(dungeonState.openedGates.exitGate),
      exitPos.x,
      1.85,
      exitPos.z,
    )
    const activeZonePortals = !endlessRift.active && !bossRush.active
      ? zoneTransferPortals.getActivePortals()
      : []
    const heroPosForPortal = playerEntity.components.transform.position
    for (let i = 0; i < zonePortalLabels.length; i += 1) {
      const btn = zonePortalLabels[i]
      const zp = activeZonePortals[i]
      if (!zp) {
        btn.hidden = true
        continue
      }
      const distToPortal = Math.hypot(heroPosForPortal.x - zp.x, heroPosForPortal.z - zp.z)
      if (distToPortal > 11.5) {
        btn.hidden = true
        continue
      }
      const dest = getDungeonRoute(zp.targetDungeon)
      const diff = getZoneLevelDifficultyTag(profile.progression.level, zp.targetDungeon)
      const isChanneling = portalChannelId === zp.id
      btn.dataset.targetDungeon = zp.targetDungeon
      btn.dataset.tone = diff.tone
      btn.style.setProperty('--zp-color', `#${zp.primaryHex.toString(16).padStart(6, '0')}`)
      btn.innerHTML = `<strong>🌀 ${dest.zhName} · Lv.${dest.fixedLevel}</strong><span>${isChanneling ? '传送蓄力中…' : `${dest.realmLabel} · ${zp.roleTag} · ${diff.label}`}</span>`
      portalProjectVec.set(zp.x, 3.25, zp.z).project(camera)
      if (gameState.mode === 'playing' && portalProjectVec.z >= -1 && portalProjectVec.z <= 1) {
        const sx = (portalProjectVec.x * 0.5 + 0.5) * window.innerWidth
        const sy = (-portalProjectVec.y * 0.5 + 0.5) * window.innerHeight
        const marginX = window.innerWidth < 900 ? 115 : 140
        const marginTop = window.innerHeight < 520 ? 74 : 92
        const marginBottom = window.innerHeight < 520 ? 112 : 120
        const inSafeView = sx >= marginX
          && sx <= window.innerWidth - marginX
          && sy >= marginTop
          && sy <= window.innerHeight - marginBottom
        if (inSafeView) {
          btn.hidden = false
          btn.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`
        } else {
          btn.hidden = true
        }
      } else {
        btn.hidden = true
      }
    }

    // Sync Boss Phase II Enrage vignette & World-Projected Elite Affix Badges
    let enragedBossType: string | null = null
    let affixSlotIdx = 0
    const vw = window.innerWidth
    const vh = window.innerHeight
    for (const entity of gameState.entities.values()) {
      if (entity.components.health.isDead) continue
      if (entity.kind === 'boss' && entity.combat.enraged) {
        enragedBossType = entity.bossType
      } else if (entity.kind === 'enemy' && entity.combat.eliteAffix && affixSlotIdx < eliteAffixPool.length) {
        const pill = eliteAffixPool[affixSlotIdx]
        const def = getEliteAffixDef(entity)
        const pos = entity.components.transform.position
        eliteProjectVec.set(pos.x, pos.y + 2.38, pos.z).project(camera)
        if (def && eliteProjectVec.z >= -1 && eliteProjectVec.z <= 1) {
          const sx = (eliteProjectVec.x * 0.5 + 0.5) * vw
          const sy = (-eliteProjectVec.y * 0.5 + 0.5) * vh
          pill.hidden = false
          pill.dataset.affix = entity.combat.eliteAffix
          pill.textContent = `✦ ${def.zhName}`
          pill.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`
          affixSlotIdx += 1
        }
      }
    }
    for (let i = affixSlotIdx; i < eliteAffixPool.length; i += 1) {
      eliteAffixPool[i].hidden = true
    }
    if (enragedBossType) {
      bossEnrageVignette.hidden = false
      bossEnrageVignette.dataset.bossType = enragedBossType
    } else {
      bossEnrageVignette.hidden = true
    }
    const heroHp = playerEntity.components.health
    const isLowHp = !heroHp.isDead && heroHp.maximum > 0 && heroHp.current / heroHp.maximum <= 0.3
    lowHpVignette.hidden = !isLowHp
    if (flashTimer > 0) {
      flashTimer = Math.max(0, flashTimer - delta)
      combatScreenFlash.style.opacity = flashTimer > 0 ? String(Math.min(1, flashTimer / 0.14)) : '0'
    }
    cinematicPost?.setBloodMoon(Boolean(roster.bloodMoon))
    cinematicPost?.update(delta)
  }

  const updatePanel = (now: number): void => {
    if (now - lastPanelUpdate < 180) return
    lastPanelUpdate = now

    const position = playerEntity.components.transform.position
    const classDef = getClassDefinition(playerEntity.classId)
    const resource = playerEntity.components.resource
    const buffs = playerEntity.combat.buffs

    fpsValue.textContent = currentFps > 0 ? `${currentFps.toFixed(0)} FPS` : 'WARMING'
    positionValue.textContent = `${position.x.toFixed(1)} / ${position.y.toFixed(1)} / ${position.z.toFixed(1)}`
    entityValue.textContent = `${playerEntity.id} / ${classDef.name.toUpperCase()}`
    statusLabel.textContent = `HP / ${classDef.resource.label}`
    statusValue.textContent = `${playerEntity.components.health.current} / ${Math.floor(resource.current)}`
    const classZhMap: Readonly<Record<PlayerClassId, string>> = {
      barbarian: '古神剑尊',
      wizard: '禁幡仙尊',
      demonHunter: '血煞修罗',
    }
    const resourceZhMap: Readonly<Record<ResourceKind, string>> = {
      rage: '剑意',
      mana: '灵力',
      focus: '杀意',
    }
    levelValue.textContent = String(profile.progression.level)
    const realm = getCultivationRealm(profile.progression.level)
    const activeTitle = getActiveHeroTitleText(profile)
    const baseHeroName = characterName
      ? `${characterName} · ${realm.name} · ${classZhMap[playerEntity.classId]}`
      : `${realm.name} · ${classZhMap[playerEntity.classId]}`
    classLabel.textContent = activeTitle ? `「${activeTitle}」${baseHeroName}` : baseHeroName
    combatHud.dataset.resourceKind = resource.kind
    const hpPct = Math.max(0, Math.min(1, playerEntity.components.health.current / Math.max(1, playerEntity.components.health.maximum)))
    const resPct = Math.max(0, Math.min(1, resource.current / Math.max(1, resource.maximum)))
    healthValue.textContent = `${playerEntity.components.health.current} / ${playerEntity.components.health.maximum}`
    healthFill.style.transform = `scaleX(${hpPct})`
    healthGlobeFill.style.height = `${Math.round(hpPct * 100)}%`
    healthOrbPct.textContent = `${Math.round(hpPct * 100)}%`
    const shieldFraction = buffs.shieldRemaining > 0 && buffs.shieldAmount > 0
      ? Math.min(1, buffs.shieldAmount / playerEntity.components.health.maximum)
      : 0
    shieldFill.style.transform = `scaleX(${shieldFraction})`
    resourceLabel.textContent = resourceZhMap[resource.kind]
    resourceValue.textContent = `${Math.floor(resource.current)} / ${resource.maximum}`
    resourceFill.style.transform = `scaleX(${resPct})`
    resourceGlobeFill.style.height = `${Math.round(resPct * 100)}%`
    resourceOrbPct.textContent = `${Math.floor(resource.current)}`

    // Project Diablo Immortal Ground Loot Nameplates above nearby drops
    const visibleDrops = gameState.mode === 'playing'
      ? rewardState.drops
        .filter((d) => Math.hypot(d.x - playerEntity.components.transform.position.x, d.z - playerEntity.components.transform.position.z) <= 10.5)
        .slice(0, lootLabelPool.length)
      : []
    for (let i = 0; i < lootLabelPool.length; i += 1) {
      const tag = lootLabelPool[i]
      const drop = visibleDrops[i]
      if (!drop) {
        tag.hidden = true
        continue
      }
      portalProjectVec.set(drop.x, 1.35, drop.z).project(camera)
      if (portalProjectVec.z >= -1 && portalProjectVec.z <= 1) {
        const sx = (portalProjectVec.x * 0.5 + 0.5) * window.innerWidth
        const sy = (-portalProjectVec.y * 0.5 + 0.5) * window.innerHeight
        const onScreen = sx > 60 && sx < window.innerWidth - 60 && sy > 52 && sy < window.innerHeight - 96
        if (onScreen) {
          tag.hidden = false
          tag.dataset.dropId = String(drop.id)
          tag.dataset.rarity = drop.item.rarity
          const prefix = drop.item.rarity === 'legendary' ? '★ 传奇 · ' : drop.item.rarity === 'rare' ? '◆ ' : ''
          tag.textContent = `${prefix}${drop.item.name}`
          tag.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`
        } else {
          tag.hidden = true
        }
      } else {
        tag.hidden = true
      }
    }
    const xpProgress = getXpProgress(profile.progression)
    xpValue.textContent = xpProgress.isMaxLevel
      ? '已满级'
      : `${xpProgress.current} / ${xpProgress.required}`
    xpFill.style.transform = `scaleX(${xpProgress.fraction})`

    const buffTags: HTMLElement[] = []
    if (buffs.shieldRemaining > 0 && buffs.shieldAmount > 0) {
      const tag = document.createElement('span')
      tag.className = 'hud-buff-tag'
      tag.textContent = `护盾 ${Math.round(buffs.shieldAmount)}`
      buffTags.push(tag)
    }
    if (buffs.damageBonusRemaining > 0) {
      const tag = document.createElement('span')
      tag.className = 'hud-buff-tag is-damage'
      tag.textContent = `伤害 +${Math.round((buffs.damageBonusMultiplier - 1) * 100)}%`
      buffTags.push(tag)
    }
    if (buffs.speedBonusRemaining > 0) {
      const tag = document.createElement('span')
      tag.className = 'hud-buff-tag is-speed'
      tag.textContent = `移速 +${Math.round((buffs.speedBonusMultiplier - 1) * 100)}%`
      buffTags.push(tag)
    }
    if (runBlessings.length > 0) {
      const tag = document.createElement('span')
      tag.className = 'hud-buff-tag is-damage'
      tag.textContent = `秘境赐福 ×${runBlessings.length}`
      buffTags.push(tag)
    }
    if ((merchantState.purchased.crimsonElixir ?? 0) > 0) {
      const tag = document.createElement('span')
      tag.className = 'hud-buff-tag is-damage'
      tag.textContent = '淬火战药 +18%'
      buffTags.push(tag)
    }
    if (activeChamberOath) {
      const oath = getChamberOath(activeChamberOath)
      const tag = document.createElement('span')
      tag.className = 'hud-buff-tag'
      tag.textContent = oath.zhName.split(' · ')[0]
      buffTags.push(tag)
    }
    merchantPromptBtn.hidden = !(
      dungeonState.phase === 'eliteCleared'
      && gameState.mode === 'playing'
      && !blessingOverlay.isOpen
      && !merchantOverlay.isOpen
    )
    hudBuffs.hidden = buffTags.length === 0
    hudBuffs.replaceChildren(...buffTags)

    if (renderedSkillIconsClass !== playerEntity.classId) {
      renderedSkillIconsClass = playerEntity.classId
      if (heroPortraitEl) heroPortraitEl.innerHTML = getHeroPortrait(playerEntity.classId, 44)
      platePortraitEl.innerHTML = getHeroPortrait(playerEntity.classId, 52)
      if (classIconEl) classIconEl.innerHTML = getClassIcon(playerEntity.classId, 14)
      for (const slot of SKILL_SLOTS) {
        const ui = desktopSkillEls.get(slot)!
        const skillId = classDef.skills[slot].id
        ui.icon.innerHTML = getSkillIcon(skillId, 44)
        touchControls.setActionIcon(slot, getSkillIcon(skillId, 22))
      }
      touchControls.setActionIcon('attack', getSkillIcon('basic', 26))
      touchControls.setActionIcon('dodge', getSkillIcon('dodge', 20))
      touchControls.setActionIcon('ultimate', getSkillIcon('ultimate', 20))
      touchControls.setActionIcon('guard', getSkillIcon('ironRoar', 18))
      touchControls.setActionIcon('flask', getUiIcon('flask', 22))
    }
    for (const slot of SKILL_SLOTS) {
      const spec = classDef.skills[slot]
      const slotState = playerEntity.combat.skills[slot]
      const cdFraction = slotState.cooldownDuration > 0
        ? slotState.cooldownRemaining / slotState.cooldownDuration
        : 0
      const hasResource = resource.current >= spec.cost
      const ready = slotState.cooldownRemaining <= 0 && hasResource && !playerEntity.components.health.isDead
      const ui = desktopSkillEls.get(slot)!
      ui.name.textContent = spec.shortLabel
      ui.meta.textContent = slotState.cooldownRemaining > 0
        ? `${Math.ceil(slotState.cooldownRemaining)}`
        : ''
      ui.fill.style.setProperty('--cd-deg', `${Math.round(cdFraction * 360)}deg`)
      ui.fill.style.opacity = cdFraction > 0.01 ? '1' : '0'
      ui.button.dataset.ready = String(ready)
      ui.button.title = `${spec.name}: ${spec.description}`
      touchControls.setSkillState(slot, TOUCH_SKILL_LABELS[spec.shortLabel] ?? spec.shortLabel, hasResource, cdFraction)
    }
    touchControls.setClassNote(`${classDef.name.toUpperCase()} · ${classDef.resource.label}`)
    const flask = playerEntity.combat.flask
    const flaskCdFraction = flask.cooldownRemaining / FLASK_COOLDOWN_SECONDS
    const flaskUsable = flask.charges > 0
      && flask.cooldownRemaining <= 0
      && !playerEntity.components.health.isDead
      && playerEntity.components.health.current < playerEntity.components.health.maximum
    flaskCharges.textContent = flask.cooldownRemaining > 0
      ? `${Math.ceil(flask.cooldownRemaining)}`
      : `${flask.charges}`
    flaskFill.style.setProperty('--cd-deg', `${Math.round(flaskCdFraction * 360)}deg`)
    flaskFill.style.opacity = flaskCdFraction > 0.01 ? '1' : '0'
    const flaskUrgent = flaskUsable
      && !playerEntity.components.health.isDead
      && playerEntity.components.health.current / Math.max(1, playerEntity.components.health.maximum) <= 0.3
    flaskButton.dataset.ready = String(flaskUsable)
    flaskButton.dataset.urgent = String(flaskUrgent)
    touchControls.setFlaskState(flask.charges, flaskCdFraction, flaskUrgent)

    const dodgeCdFrac = playerEntity.combat.dodge.cooldownRemaining / getDodgeCooldownSeconds(playerEntity.classId)
    if (dodgeQuickFill) {
      dodgeQuickFill.style.setProperty('--cd-deg', `${Math.round(dodgeCdFrac * 360)}deg`)
      dodgeQuickFill.style.opacity = dodgeCdFrac > 0.01 ? '1' : '0'
    }
    if (guardQuickButton) {
      const guardState = playerEntity.combat.guard
      const counterReady = Boolean(guardState && guardState.counterWindowRemaining > 0)
      guardQuickButton.dataset.active = String(Boolean(guardState?.active))
      guardQuickButton.classList.toggle('is-counter-ready', counterReady)
      if (counterTag) counterTag.hidden = !counterReady
      touchControls.setGuardState(Boolean(guardState?.active), counterReady)
    }

    hudGold.textContent = `${profile.gold.toLocaleString()} 金币`
    const plateRealm = getCultivationRealm(profile.progression.level)
    const plateParagon = getParagonTree(profile.activeParagonTree)
    const plateCr = computeHeroPowerScore(profile)
    const hpRatioPlate = Math.max(0, Math.min(1, playerEntity.components.health.current / Math.max(1, playerEntity.components.health.maximum)))
    plateLevelEl.textContent = String(profile.progression.level)
    plateNameEl.textContent = characterName ? `${characterName} · ${classDef.name}` : classDef.name
    plateCrEl.textContent = `战力 ${plateCr}`
    plateHpFillEl.style.transform = `scaleX(${hpRatioPlate})`
    plateHpTextEl.textContent = `${Math.ceil(playerEntity.components.health.current)} / ${playerEntity.components.health.maximum}`
    plateRealmEl.textContent = plateRealm.name
    plateParagonEl.textContent = plateParagon.zhName
    plateParagonEl.style.borderColor = plateParagon.accentHex
    plateParagonEl.style.color = plateParagon.accentHex
    const freeTalents = getAvailableTalentPoints(profile.progression.level, profile.talents)
    const claimableBounties = countClaimableBounties(profile.bounties)
      + countClaimableCodexTiers(profile.codex)
      + countClaimableAchievements(profile)
      + (canClaimDailyTrial(profile.dailyTrial) ? 1 : 0)
      + countClaimableBestiary(profile)
    bagToggle.classList.toggle('has-talents', freeTalents > 0 || claimableBounties > 0)
    bagCount.textContent = claimableBounties > 0
      ? `!${claimableBounties}`
      : freeTalents > 0
        ? `+${freeTalents}`
        : String(profile.inventory.items.length)
    if (bountyQuickBadge) {
      bountyQuickBadge.hidden = claimableBounties <= 0
      bountyQuickBadge.textContent = String(claimableBounties)
    }
    touchControls.setDodgeCooldown(dodgeCdFrac)
    const ult = playerEntity.combat.ultimate
    const ultDef = ULTIMATE_DEFINITIONS[playerEntity.classId]
    const ultPct = Math.round((ult.charge / ult.maxCharge) * 100)
    const ultReady = ult.charge >= ult.maxCharge && ult.activeRemaining <= 0 && !playerEntity.components.health.isDead
    ultimateName.textContent = ultDef.shortLabel
    ultimateMeta.textContent = ult.activeRemaining > 0
      ? `${ult.activeRemaining.toFixed(1)}s`
      : ultReady ? '觉醒' : `${ultPct}%`
    const ultFillFrac = ult.activeRemaining > 0 ? ult.activeRemaining / 10 : ult.charge / ult.maxCharge
    ultimateFill.style.setProperty('--ult-deg', `${Math.round(ultFillFrac * 360)}deg`)
    ultimateButton.dataset.ready = String(ultReady)
    ultimateButton.dataset.active = String(ult.activeRemaining > 0)
    touchControls.setUltimateState(
      ultDef.shortLabel.slice(0, 5),
      ult.activeRemaining > 0 ? ult.activeRemaining / 10 : ult.charge / ult.maxCharge,
      ultReady,
      ult.activeRemaining > 0,
      ult.activeRemaining,
    )

    killStreakHud.hidden = killStreak.count < 2
    if (!killStreakHud.hidden) {
      streakCountEl.textContent = `${killStreak.count}×`
      streakLabelEl.textContent = getKillStreakTierLabel(killStreak.count) || 'STREAK'
      streakFillEl.style.transform = `scaleX(${Math.max(0, Math.min(1, killStreak.timerRemaining / killStreak.maxTimer))})`
    }

    // Pure Diablo Immortal mode: Style Rank (D->SSS) & Ritual Beacon HUD disabled
    styleRankHud.hidden = true
    beaconHud.hidden = true

    // Update Active Run Build Bar (shows owned Blessings, Oath & Elixir tooltips)
    const buildBadges: HTMLElement[] = []
    for (const id of runBlessings) {
      const def = getBlessingDefinition(id)
      const pill = document.createElement('span')
      pill.className = `build-badge is-${def.rarity}`
      pill.textContent = def.zhName
      pill.title = `${def.zhName}：${def.summary}`
      buildBadges.push(pill)
    }
    if (activeChamberOath) {
      const oath = getChamberOath(activeChamberOath)
      const pill = document.createElement('span')
      pill.className = 'build-badge is-epic'
      pill.textContent = oath.zhName.split(' · ')[0]
      pill.title = `${oath.zhName}：${oath.rewardText}`
      buildBadges.push(pill)
    }
    if ((merchantState.purchased.crimsonElixir ?? 0) > 0) {
      const pill = document.createElement('span')
      pill.className = 'build-badge is-legendary'
      pill.textContent = '淬火战药'
      pill.title = '淬火战药：本局永久 +18% 伤害 · +10% 暴击率'
      buildBadges.push(pill)
    }
    if (profile.skillRune && isSkillRuneValidForClass(profile.classId, profile.skillRune)) {
      const rDef = SKILL_RUNES[profile.skillRune]
      const pill = document.createElement('span')
      pill.className = 'build-badge is-epic'
      pill.textContent = `符文·${rDef.zhName.replace('符文', '')}`
      pill.title = `${rDef.zhName}：${rDef.summary}`
      buildBadges.push(pill)
    }
    for (const powerId of activeLegendaryPowers) {
      const pDef = LEGENDARY_POWERS[powerId]
      const pill = document.createElement('span')
      pill.className = 'build-badge is-legendary'
      pill.textContent = `✦ ${pDef.zhName}`
      pill.title = `传奇异能 · ${pDef.zhName}：${pDef.summary}`
      buildBadges.push(pill)
    }
    activeBuildBar.hidden = buildBadges.length === 0
    activeBuildBar.replaceChildren(...buildBadges)

    riftBannerHud.hidden = !endlessRift.active && !bossRush.active
    if (bossRush.active) {
      const routeId = BOSS_RUSH_ORDER[Math.min(BOSS_RUSH_ORDER.length - 1, bossRush.stageIndex)]
      riftFloorEl.textContent = `三王试炼 · 第 ${bossRush.stageIndex + 1} / ${BOSS_RUSH_ORDER.length} 战`
      riftSubEl.textContent = bossRush.intermissionRemaining > 0
        ? '下一位秘境首领降临中…'
        : getDungeonRoute(routeId).zhBossName
    } else if (endlessRift.active) {
      const aliveCount = endlessRift.waveEntityIds.filter((id) => {
        const e = gameState.entities.get(id)
        return e && !e.components.health.isDead
      }).length
      riftFloorEl.textContent = endlessRift.floor % 3 === 0
        ? `第 ${endlessRift.floor} 层 · 裂隙首领`
        : `第 ${endlessRift.floor} 层`
      riftSubEl.textContent = endlessRift.intermissionRemaining > 0
        ? '下层裂隙开启中…'
        : `剩余敌群 · ${aliveCount}`
    }

    // Sync Adaptive Symphonic BGM Intensity (Explore -> Combat -> Boss)
    let hasAliveBoss = false
    let hasAliveHostile = false
    for (const entity of gameState.entities.values()) {
      if (entity.kind === 'player' || entity.components.health.isDead) continue
      hasAliveHostile = true
      if (entity.kind === 'boss') hasAliveBoss = true
    }
    audioEngine.setMusicIntensity(hasAliveBoss ? 'boss' : hasAliveHostile ? 'combat' : 'explore')

    const relKeyCount = ensureReliquaryState(profile).keys
    reliquaryKeysBadge.hidden = relKeyCount <= 0
    reliquaryKeysBadge.textContent = String(relKeyCount)
    reliquaryToggle.classList.toggle('has-keys', relKeyCount > 0)

    const pPosCamp = playerEntity.components.transform.position
    nearbyCampTarget = getNearbyCampTarget(
      pPosCamp.x,
      pPosCamp.z,
      !endlessRift.active
        && !bossRush.active
        && gameState.mode === 'playing'
        && merchantPromptBtn.hidden
        && !reliquaryOverlay.isOpen
        && !blessingOverlay.isOpen,
    )
    campPromptBtn.hidden = !nearbyCampTarget
    if (nearbyCampTarget === 'reliquary') {
      campPromptLabel.textContent = relKeyCount > 0
        ? `开启暗蚀秘匣 (${relKeyCount} 秘钥)`
        : '查看暗蚀秘匣 · 圣物宝库'
    } else if (nearbyCampTarget === 'waystone') {
      campPromptLabel.textContent = '秘境方尖碑 · 切换副本 / 无尽裂隙'
    }

    const showQuickGuide = !quickGuideDismissed
      && !nearbyCampTarget
      && !endlessRift.active
      && !bossRush.active
      && profile.dungeon.clears === 0
      && dungeonState.phase === 'entrance'
      && gameState.mode === 'playing'
    quickGuidePill.hidden = !showQuickGuide
    if (showQuickGuide) {
      quickGuideText.textContent = shell.dataset.uiMode === 'touch'
        ? '左屏滑动移动 · 右下普攻/4技能/绝技/闪避 · 靠近营地与传送门可一键交互'
        : 'WASD 移动 · 左键连招 · 1-4 技能 · R 绝技 · Q 血瓶 · Space 闪避 · U 秘匣 · E 营地交互'
    }

    const currentRoute = getDungeonRoute(dungeonState.id)
    minimap.update(gameState, dungeonState, rewardState.drops, {
      shrines: dungeonShrines,
      roomHazard,
      zonePortals: !endlessRift.active && !bossRush.active ? getZoneTransferPortals(dungeonState.id) : undefined,
      showMerchant: !endlessRift.active && dungeonState.phase === 'eliteCleared',
      showCamp: !endlessRift.active && !bossRush.active,
      endlessRiftActive: endlessRift.active || bossRush.active,
      goblinPos: worldEvents.goblin.active ? { x: worldEvents.goblin.x, z: worldEvents.goblin.z } : null,
      cursedChestPos: worldEvents.cursedChest.active
        ? { x: worldEvents.cursedChest.x, z: worldEvents.cursedChest.z, triggered: worldEvents.cursedChest.triggered }
        : null,
    })
    const activeEventText = worldEvents.goblin.active
      ? `💰 宝藏哥布林现身 · ${worldEvents.goblin.areaName} (${Math.ceil(worldEvents.goblin.remainingSeconds)}s)`
      : worldEvents.cursedChest.active
        ? worldEvents.cursedChest.triggered
          ? `☠ 诅咒宝箱伏击 · ${worldEvents.cursedChest.killsDone}/${worldEvents.cursedChest.killsRequired} (${Math.ceil(worldEvents.cursedChest.remainingSeconds)}s)`
          : `☠ 远古诅咒宝箱 · ${worldEvents.cursedChest.areaName}`
        : null
    dungeonHud.update(
      gameState,
      dungeonState,
      runElapsedSeconds,
      !endlessRift.active && !bossRush.active
        ? {
            nextSeconds: zoneRespawn.timer,
            activeAmbient: zoneRespawn.ambientEnemyIds.length,
            maxAmbient: currentRoute.maxAmbientMonsters,
          }
        : undefined,
      {
        combatRating: computeHeroPowerScore(profile),
        riftProgress: endlessRift.active
          ? {
              floor: endlessRift.floor,
              pct: endlessRift.riftProgress,
              crestLabel: endlessRift.crestTier === 'legendary'
                ? '传奇钥石'
                : endlessRift.crestTier === 'rare'
                  ? '稀有钥石'
                  : '自由秘境',
              guardianActive: endlessRift.guardianSpawned,
            }
          : null,
        worldEventText: activeEventText,
      },
    )
    speedValue.textContent = `${currentSpeed.toFixed(2)} m/s`
    renderValue.textContent = `${renderer.info.render.calls} / ${renderer.info.render.triangles.toLocaleString()}`
    heldValue.textContent = input.getHeldCodes().join(' ') || 'NONE'
    actionValue.textContent = GAME_ACTION_SLOTS
      .filter((action) => combinedActions[action])
      .map((action) => action === 'attack' ? 'ATK' : action.toUpperCase())
      .join(' ') || 'NONE'
  }

  const render = (): void => {
    // The bloom and output passes render separate scenes. Count the complete frame.
    renderer.info.reset()
    if (composer && roster.settings.renderQuality !== 'low') {
      composer.render()
    } else {
      renderer.render(scene, camera)
    }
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
          type: entity.bossType,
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
      lockedTargetId: gameState.lockedTargetId,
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
        skill1Cooldown: playerEntity.combat.skills.skill1.cooldownRemaining,
        skill1Active: playerEntity.combat.skills.skill1.activeTimer > 0,
        skillCooldowns: {
          skill1: playerEntity.combat.skills.skill1.cooldownRemaining,
          skill2: playerEntity.combat.skills.skill2.cooldownRemaining,
          skill3: playerEntity.combat.skills.skill3.cooldownRemaining,
          skill4: playerEntity.combat.skills.skill4.cooldownRemaining,
        },
        buffs: {
          damageBonusRemaining: playerEntity.combat.buffs.damageBonusRemaining,
          speedBonusRemaining: playerEntity.combat.buffs.speedBonusRemaining,
          shieldAmount: playerEntity.combat.buffs.shieldAmount,
          shieldRemaining: playerEntity.combat.buffs.shieldRemaining,
        },
        projectilesCount: gameState.projectiles.length,
        areaEffectsCount: gameState.areaEffects.length,
      },
      enemy: enemyState,
      enemies,
      boss: bossState,
      dungeon: {
        id: dungeonState.id,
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
        renderQuality: roster.settings.renderQuality,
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
        pauseMenuOpen: pauseMenu.isOpen,
        runResultVisible: runResultOverlay.isVisible,
      },
      audio: {
        state: audioEngine.getState(),
        ...audioEngine.getSettings(),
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
      for (let index = 0; index < count; index += 1) update(delta)
      // Synchronous debug stepping presents one final frame, not hundreds of invisible intermediate frames.
      render()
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
          `生命 ${derivedStats.maxHealth} · 伤害 +${derivedStats.damagePercent}%`,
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
    togglePause(open) {
      if (open === undefined) pauseMenu.toggle()
      else if (open) pauseMenu.open()
      else pauseMenu.close()
    },
    setAudio: applyAudioSettings,
    setRenderQuality: applyRenderQuality,
    switchClass,
    switchDungeon,
    spawnGoblin() {
      const p = playerEntity.components.transform.position
      spawnTreasureGoblin(worldEvents, dungeonState.id, randomSource, p.x, p.z)
      worldEvents.goblin.x = p.x + 2.4
      worldEvents.goblin.z = p.z - 1.6
      goblinGroup.visible = true
      goblinGroup.position.set(worldEvents.goblin.x, 0, worldEvents.goblin.z)
      lastPanelUpdate = 0
      updatePanel(performance.now())
    },
    openWorldMap(open) {
      if (open === false) worldMapOverlay.close()
      else if (!worldMapOverlay.isOpen) openWorldMap()
    },
    startElderRift(crestTier = 'rare') {
      startEndlessRiftRun(crestTier)
    },
    openInventoryTab(tab = 'bag') {
      inventoryPanel.open(tab)
    },
    grantDemoHelliquary() {
      const hq = ensureHelliquaryState(profile)
      hq.scoria = Math.max(hq.scoria, 85)
      profile.gold = Math.max(profile.gold, 500)
      grantBossHelliquaryDrop(profile, 'gloamSanctum')
      grantBossHelliquaryDrop(profile, 'cinderVault')
      grantBossHelliquaryDrop(profile, 'eclipseSpire')
      syncDerivedStats(false)
      lastPanelUpdate = 0
      updatePanel(performance.now())
      refreshInventoryPanel()
    },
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
      window.removeEventListener('pointerdown', handleInputModePointer)
      window.removeEventListener('keydown', handleInputModeKey)
      document.removeEventListener('visibilitychange', resetTimingOnVisibilityChange)
      portraitPlate.removeEventListener('click', handlePortraitPlateClick)
      bagToggle.removeEventListener('click', handleBagToggle)
      reliquaryToggle.removeEventListener('click', handleReliquaryToggle)
      worldMapToggle.removeEventListener('click', openWorldMap)
      classToggle.removeEventListener('click', handleClassToggle)
      menuToggle.removeEventListener('click', handleMenuToggle)
      flaskButton.removeEventListener('click', handleFlaskClick)
      dodgeQuickButton?.removeEventListener('click', handleDodgeQuickClick)
      helliquaryQuickButton?.removeEventListener('click', handleHelliquaryQuickClick)
      gemsQuickButton?.removeEventListener('click', handleGemsQuickClick)
      bountiesQuickButton?.removeEventListener('click', handleBountiesQuickClick)
      merchantPromptBtn.removeEventListener('click', handleMerchantPromptClick)
      campPromptBtn.removeEventListener('click', handleCampPromptClick)
      quickGuideClose.removeEventListener('click', handleDismissQuickGuide)
      ultimateButton.removeEventListener('click', handleUltimateClick)
      fullscreenBtn.removeEventListener('click', handleFullscreenToggle)
      canvas.removeEventListener('pointermove', handleCanvasPointerMove)
      canvas.removeEventListener('pointerleave', handleCanvasPointerLeave)
      unsubscribeFullscreen()
      dismissPortrait.removeEventListener('click', handleDismissPortrait)
      desktopSkillBar.removeEventListener('click', handleDesktopSkillClick)
      saveScheduler?.dispose()
      audioEngine.dispose()
      pauseMenu.dispose()
      blessingOverlay.dispose()
      chamberChoiceOverlay.dispose()
      merchantOverlay.dispose()
      reliquaryOverlay.dispose()
      waystoneOverlay.dispose()
      worldMapOverlay.dispose()
      combatOrbPresentation.dispose()
      inventoryPanel.dispose()
      classSelectPanel.dispose()
      runResultOverlay.dispose()
      gemRevealOverlay.destroy()
      sanctumCamp.dispose()
      worldPortals.dispose()
      zoneTransferPortals.dispose()
      destructibleUrns.dispose()
      shrinePresentation.dispose()
      ambientWeather.dispose()
      combatTrails.dispose()
      combatVfx.dispose()
      if (composer) for (const pass of composer.passes) pass.dispose()
      composer?.dispose()
      notifications.dispose()
      minimap.dispose()
      floatingText.dispose()
      dropPresentation.dispose()
      effectPresentation.dispose()
      input.dispose()
      touchControls.dispose()

      if (window.__eclipseDebug === debugApi) delete window.__eclipseDebug

      environment.dispose()
      disposeIBL()
      disposeObject3D(scene)
      renderer.dispose()
      root.replaceChildren()
    },
  }
}
