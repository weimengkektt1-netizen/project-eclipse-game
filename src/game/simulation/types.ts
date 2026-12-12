export type EntityId = number
export type GameMode = 'loading' | 'playing' | 'paused' | 'victory' | 'defeat'
export type ResourceKind = 'rage'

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

export interface PlayerCombatState {
  basicAttack: BasicAttackState
  dodge: DodgeState
  hitFlashRemaining: number
  deathElapsed: number
}

export interface PlayerEntityState {
  id: EntityId
  kind: 'player'
  classId: 'barbarian'
  components: {
    transform: TransformComponent
    health: HealthComponent
    resource: ResourceComponent
    collider: ColliderComponent
  }
  combat: PlayerCombatState
}

export type EnemyBehavior = 'approach' | 'telegraph' | 'recover' | 'dead'

export interface EnemyEntityState {
  id: EntityId
  kind: 'enemy'
  enemyType: 'ashenReaver'
  components: {
    transform: TransformComponent
    health: HealthComponent
    collider: ColliderComponent
  }
  combat: {
    behavior: EnemyBehavior
    timer: number
    attackCooldownRemaining: number
    strikeResolved: boolean
    hitFlashRemaining: number
    deathElapsed: number
  }
}

export type GameEntityState = PlayerEntityState | EnemyEntityState

export interface GameState {
  mode: GameMode
  playerId: EntityId
  nextEntityId: EntityId
  entities: Map<EntityId, GameEntityState>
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
