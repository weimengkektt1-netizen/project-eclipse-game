import type { EntityId, PlayerEntityState } from './types'

export const BARBARIAN_CLASS_DATA = {
  id: 'barbarian',
  movementSpeed: 3.2,
  sprintMultiplier: 1.45,
  colliderRadius: 0.38,
  health: {
    maximum: 100,
  },
  resource: {
    kind: 'rage',
    maximum: 100,
    starting: 0,
  },
} as const

export function createBarbarianEntity(id: EntityId): PlayerEntityState {
  return {
    id,
    kind: 'player',
    classId: BARBARIAN_CLASS_DATA.id,
    components: {
      transform: {
        position: { x: 0, y: 0.06, z: 9.2 },
        rotationY: 0,
      },
      health: {
        current: BARBARIAN_CLASS_DATA.health.maximum,
        maximum: BARBARIAN_CLASS_DATA.health.maximum,
        isDead: false,
      },
      resource: {
        kind: BARBARIAN_CLASS_DATA.resource.kind,
        current: BARBARIAN_CLASS_DATA.resource.starting,
        maximum: BARBARIAN_CLASS_DATA.resource.maximum,
      },
      collider: {
        radius: BARBARIAN_CLASS_DATA.colliderRadius,
      },
      stats: {
        attackPower: 0,
        damageMultiplier: 1,
        critChance: 0,
        lifeOnKill: 0,
        cooldownReduction: 0,
        moveSpeedMultiplier: 1,
        lightningCoreRank: 0,
        seepingFangRank: 0,
      },
    },
    combat: {
      basicAttack: {
        phase: 'ready',
        phaseElapsed: 0,
        comboStage: 0,
        comboWindowRemaining: 0,
        cooldownRemaining: 0,
        queuedInput: false,
        hitResolved: false,
      },
      dodge: {
        active: false,
        elapsed: 0,
        remaining: 0,
        cooldownRemaining: 0,
        invulnerabilityRemaining: 0,
        direction: { x: 0, z: 0 },
      },
      guard: {
        active: false,
        parryWindowRemaining: 0,
        counterWindowRemaining: 0,
      },
      skills: {
        skill1: { cooldownRemaining: 0, cooldownDuration: 3.5, activeTimer: 0 },
        skill2: { cooldownRemaining: 0, cooldownDuration: 7.0, activeTimer: 0 },
        skill3: { cooldownRemaining: 0, cooldownDuration: 5.5, activeTimer: 0 },
        skill4: { cooldownRemaining: 0, cooldownDuration: 10.0, activeTimer: 0 },
      },
      buffs: {
        damageBonusRemaining: 0,
        damageBonusMultiplier: 1,
        speedBonusRemaining: 0,
        speedBonusMultiplier: 1,
        shieldAmount: 0,
        shieldRemaining: 0,
      },
      flask: {
        charges: 3,
        maxCharges: 3,
        cooldownRemaining: 0,
      },
      ultimate: {
        charge: 0,
        maxCharge: 100,
        activeRemaining: 0,
      },
      hitFlashRemaining: 0,
      deathElapsed: 0,
    },
  }
}
