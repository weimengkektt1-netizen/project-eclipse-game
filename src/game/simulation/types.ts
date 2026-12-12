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
}

export interface ResourceComponent {
  kind: ResourceKind
  current: number
  maximum: number
}

export interface PlayerEntityState {
  id: EntityId
  kind: 'player'
  classId: 'barbarian'
  components: {
    transform: TransformComponent
    health: HealthComponent
    resource: ResourceComponent
  }
}

export interface GameState {
  mode: GameMode
  playerId: EntityId
  nextEntityId: EntityId
  entities: Map<EntityId, PlayerEntityState>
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
