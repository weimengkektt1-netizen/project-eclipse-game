export type EntityId = number
export type GameMode = 'loading' | 'playing' | 'paused' | 'victory' | 'defeat'
export type PlayerClassId = 'barbarian' | 'wizard' | 'demonHunter'
export type ResourceKind = 'rage' | 'mana' | 'focus'

export interface Vector3State {
  x: number
  y: number
  z: number
}

export interface TransformComponent {
  position: Vector3State
  rotationY: number
}

export interface HealthComponent {
  current: number
  maximum: number
  isDead: boolean
}

export interface ResourceComponent {
  kind: ResourceKind
  current: number
  maximum: number
}

export interface ColliderComponent {
  radius: number
}

export type BasicAttackPhase = 'ready' | 'windup' | 'active' | 'recovery'

export interface BasicAttackState {
  phase: BasicAttackPhase
  phaseElapsed: number
  comboStage: 0 | 1 | 2 | 3
  comboWindowRemaining: number
  cooldownRemaining: number
  queuedInput: boolean
  hitResolved: boolean
}

export interface DodgeState {
  active: boolean
  elapsed: number
  remaining: number
  cooldownRemaining: number
  invulnerabilityRemaining: number
  direction: PlanarDirection
}

export interface SkillSlotState {
  cooldownRemaining: number
  cooldownDuration: number
  activeTimer: number
}

export interface PlayerBuffState {
  damageBonusRemaining: number
  damageBonusMultiplier: number
  speedBonusRemaining: number
  speedBonusMultiplier: number
  shieldAmount: number
  shieldRemaining: number
}

export interface FlaskState {
  charges: number
  maxCharges: number
  cooldownRemaining: number
}

export interface UltimateState {
  charge: number
  maxCharge: number
  activeRemaining: number
}

export interface GuardState {
  active: boolean
  parryWindowRemaining: number
  counterWindowRemaining: number
}

export interface PoiseState {
  current: number
  maximum: number
  staggeredRemaining: number
}

export interface ActiveSkillCastState {
  skillId: string
  remaining: number
  duration: number
}

export interface PlayerCombatState {
  basicAttack: BasicAttackState
  dodge: DodgeState
  guard: GuardState
  skills: Record<SkillActionSlot, SkillSlotState>
  activeCast?: ActiveSkillCastState | null
  buffs: PlayerBuffState
  flask: FlaskState
  ultimate: UltimateState
  hitFlashRemaining: number
  deathElapsed: number
}

/** Offensive values derived from level and equipment; combat reads them, it never computes them. */
export interface PlayerStatsComponent {
  attackPower: number
  damageMultiplier: number
  critChance: number
  lifeOnKill: number
  cooldownReduction: number
  moveSpeedMultiplier: number
  lightningCoreRank: number
  seepingFangRank: number
}

export interface PlayerEntityState {
  id: EntityId
  kind: 'player'
  classId: PlayerClassId
  components: {
    transform: TransformComponent
    health: HealthComponent
    resource: ResourceComponent
    collider: ColliderComponent
    stats: PlayerStatsComponent
  }
  combat: PlayerCombatState
}

export type EnemyType = 'ashenReaver' | 'ashenArcher' | 'ashenStalker' | 'ashenSentinel' | 'ashenReaverElite'
export type EliteAffixId = 'molten' | 'haste' | 'vampiric' | 'arcaneShield'
export type EnemyAIState = 'idle' | 'detect' | 'chase' | 'attack' | 'return' | 'dead'
export type EnemyAttackPhase = 'none' | 'windup' | 'recovery'
export type BossAIState = 'idle' | 'detect' | 'chase' | 'attack' | 'recovery' | 'enraged' | 'dead'
export type BossType = 'ashenWarden' | 'moltenColossus' | 'astralHierophant'
export type BossAttackType = 'heavyStrike' | 'groundSlam' | 'dashCleave' | 'flameWave'
  | 'magmaFissure' | 'starBurst' | 'astralCross'
export type BossAttackPhase = 'none' | 'windup' | 'recovery'

export interface EnemyEntityState {
  id: EntityId
  kind: 'enemy'
  enemyType: EnemyType
  home: { x: number; z: number }
  leashRadius: number
  components: {
    transform: TransformComponent
    health: HealthComponent
    collider: ColliderComponent
  }
  combat: {
    state: EnemyAIState
    timer: number
    attackCooldownRemaining: number
    attackPhase: EnemyAttackPhase
    attackDirection: PlanarDirection
    strikeResolved: boolean
    hitFlashRemaining: number
    slowRemaining: number
    deathElapsed: number
    poise: PoiseState
    eliteAffix?: EliteAffixId
    eliteShield?: number
    eliteShieldMax?: number
  }
}

export interface BossEntityState {
  id: EntityId
  kind: 'boss'
  bossType: BossType
  home: { x: number; z: number }
  leashRadius: number
  components: {
    transform: TransformComponent
    health: HealthComponent
    collider: ColliderComponent
  }
  combat: {
    state: BossAIState
    enraged: boolean
    returningHome: boolean
    timer: number
    attackCooldownRemaining: number
    attackType: BossAttackType | null
    attackPhase: BossAttackPhase
    attackDirection: PlanarDirection
    nextAttack: BossAttackType
    /** Snapshot the pattern at windup so a phase transition cannot change its footprint. */
    empoweredCast: boolean
    strikeResolved: boolean
    hitFlashRemaining: number
    slowRemaining: number
    deathElapsed: number
    poise: PoiseState
    trackingCooldownRemaining: number
    phase2Summoned?: boolean
  }
}

export type HostileEntityState = EnemyEntityState | BossEntityState
export type GameEntityState = PlayerEntityState | HostileEntityState

export type ProjectileKind =
  | 'emberBolt'
  | 'duskBolt'
  | 'piercingBolt'
  | 'starlightLance'
  | 'duskSnipe'
  | 'hostileBolt'

export interface ProjectileState {
  id: number
  ownerId: EntityId
  kind: ProjectileKind
  x: number
  y: number
  z: number
  vx: number
  vz: number
  radius: number
  damage: number
  distanceRemaining: number
  pierce: boolean
  hitEntityIds: Set<EntityId>
  resourceGainOnHit: number
}

export type AreaEffectKind =
  | 'sunderCleave'
  | 'ironRoar'
  | 'ruinSlam'
  | 'bloodWard'
  | 'eclipseNova'
  | 'frostRing'
  | 'aetherWard'
  | 'caltropSnare'

export interface AreaEffectState {
  id: number
  ownerId: EntityId
  kind: AreaEffectKind
  x: number
  z: number
  radius: number
  damage: number
  slowDuration: number
  delayRemaining: number
  totalDelay: number
  resolved: boolean
  visualRemaining: number
  totalVisual: number
  isGemProc?: boolean
  allowDeadOwner?: boolean
}

export interface GameState {
  lockedTargetId: EntityId | null
  mode: GameMode
  playerId: EntityId
  nextEntityId: EntityId
  entities: Map<EntityId, GameEntityState>
  nextEffectId: number
  projectiles: ProjectileState[]
  areaEffects: AreaEffectState[]
}

export interface PlayerMovementInput {
  x: number
  forward: number
  sprint: boolean
}

export interface TouchMovementInput {
  x: number
  forward: number
}

export interface GameActionInput {
  attack: boolean
  dodge: boolean
  skill1: boolean
  skill2: boolean
  skill3: boolean
  skill4: boolean
}

export type GameActionSlot = keyof GameActionInput
export type SkillActionSlot = Exclude<GameActionSlot, 'attack' | 'dodge'>

export interface CameraMovementBasis {
  rightX: number
  rightZ: number
  forwardX: number
  forwardZ: number
}

export interface PlanarDirection {
  x: number
  z: number
}
