import type { BossEntityState, EntityId } from './types'

export const ASHEN_WARDEN_DEFINITION = {
  health: 520,
  colliderRadius: 0.82,
  movementSpeed: 0.92,
  enragedMovementSpeed: 1.18,
  detectionRange: 9.5,
  leashRadius: 15,
  enrageHealthFraction: 0.5,
  heavyStrike: {
    range: 2.45,
    damage: 30,
    windup: 0.86,
    recovery: 0.72,
    cooldown: 1.2,
    facingDot: 0.35,
  },
  groundSlam: {
    range: 3.35,
    damage: 24,
    windup: 1.05,
    recovery: 0.78,
    cooldown: 1.42,
  },
  dashCleave: {
    range: 6.2,
    dashDistance: 4.4,
    damage: 26,
    windup: 0.78,
    recovery: 0.68,
    cooldown: 1.35,
  },
  flameWave: {
    range: 8.5,
    damage: 18,
    windup: 0.72,
    recovery: 0.64,
    cooldown: 1.3,
    projectileSpeed: 11.2,
  },
} as const

export function createAshenWardenEntity(
  id: EntityId,
  position: Readonly<{ x: number; z: number }> = { x: 0, z: -8.6 },
): BossEntityState {
  return {
    id,
    kind: 'boss',
    bossType: 'ashenWarden',
    home: { x: position.x, z: position.z },
    leashRadius: ASHEN_WARDEN_DEFINITION.leashRadius,
    components: {
      transform: {
        position: { x: position.x, y: 0.06, z: position.z },
        rotationY: Math.PI,
      },
      health: {
        current: ASHEN_WARDEN_DEFINITION.health,
        maximum: ASHEN_WARDEN_DEFINITION.health,
        isDead: false,
      },
      collider: {
        radius: ASHEN_WARDEN_DEFINITION.colliderRadius,
      },
    },
    combat: {
      state: 'idle',
      enraged: false,
      returningHome: false,
      timer: 0,
      attackCooldownRemaining: 0.9,
      attackType: null,
      attackPhase: 'none',
      attackDirection: { x: 0, z: 1 },
      nextAttack: 'heavyStrike',
      empoweredCast: false,
      strikeResolved: false,
      hitFlashRemaining: 0,
      slowRemaining: 0,
      deathElapsed: 0,
      poise: {
        current: 0,
        maximum: 120,
        staggeredRemaining: 0,
      },
      trackingCooldownRemaining: 2.2,
    },
  }
}
