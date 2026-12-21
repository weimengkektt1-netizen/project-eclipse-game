import { BARBARIAN_CLASS_DATA } from './barbarian'
import type { EntityId, PlayerClassId, PlayerEntityState, ResourceKind } from './types'

export interface ClassDodgeSpec {
  name: string
  duration: number
  distance: number
  cooldown: number
  invulnerability: number
}

export interface ClassSkill1Spec {
  id: 'sunderCleave' | 'eclipseNova' | 'piercingVolley'
  name: string
  shortLabel: string
  description: string
  cost: number
  cooldown: number
  damage: number
  range: number
  radius: number
}

export interface ClassDefinition {
  id: PlayerClassId
  name: string
  role: string
  basicAttackName: string
  basicAttackSummary: string
  movementSpeed: number
  sprintMultiplier: number
  colliderRadius: number
  health: { maximum: number }
  resource: {
    kind: ResourceKind
    label: string
    maximum: number
    starting: number
    regenPerSecond: number
    gainOnBasicHit: number
    gainOnDamaged: number
  }
  dodge: ClassDodgeSpec
  skill1: ClassSkill1Spec
}

export const PLAYER_CLASS_IDS: readonly PlayerClassId[] = ['barbarian', 'wizard', 'demonHunter']

export const CLASS_DEFINITIONS: Readonly<Record<PlayerClassId, ClassDefinition>> = {
  barbarian: {
    id: 'barbarian',
    name: 'Barbarian',
    role: 'MELEE WARRIOR',
    basicAttackName: 'Three-Stage Cleave',
    basicAttackSummary: 'Heavy 3-hit melee combo building Rage on strike',
    movementSpeed: BARBARIAN_CLASS_DATA.movementSpeed,
    sprintMultiplier: BARBARIAN_CLASS_DATA.sprintMultiplier,
    colliderRadius: BARBARIAN_CLASS_DATA.colliderRadius,
    health: { maximum: BARBARIAN_CLASS_DATA.health.maximum },
    resource: {
      kind: 'rage',
      label: 'RAGE',
      maximum: BARBARIAN_CLASS_DATA.resource.maximum,
      starting: BARBARIAN_CLASS_DATA.resource.starting,
      regenPerSecond: 0,
      gainOnBasicHit: 14,
      gainOnDamaged: 10,
    },
    dodge: {
      name: 'Combat Dash',
      duration: 0.42,
      distance: 2.4,
      cooldown: 1.2,
      invulnerability: 0.3,
    },
    skill1: {
      id: 'sunderCleave',
      name: 'Sunder Cleave',
      shortLabel: 'CLEAVE',
      description: '360° shockwave strike hitting all nearby foes',
      cost: 25,
      cooldown: 3.5,
      damage: 42,
      range: 3.1,
      radius: 3.1,
    },
  },
  wizard: {
    id: 'wizard',
    name: 'Wizard',
    role: 'ELEMENTAL MAGIC',
    basicAttackName: 'Ember Bolt',
    basicAttackSummary: 'Guided elemental projectile with mobile target assist',
    movementSpeed: 3.15,
    sprintMultiplier: 1.42,
    colliderRadius: 0.36,
    health: { maximum: 80 },
    resource: {
      kind: 'mana',
      label: 'MANA',
      maximum: 100,
      starting: 100,
      regenPerSecond: 10,
      gainOnBasicHit: 6,
      gainOnDamaged: 0,
    },
    dodge: {
      name: 'Phase Step',
      duration: 0.3,
      distance: 2.9,
      cooldown: 1.35,
      invulnerability: 0.26,
    },
    skill1: {
      id: 'eclipseNova',
      name: 'Eclipse Nova',
      shortLabel: 'NOVA',
      description: 'Targeted arcane detonation with a visible ground ring',
      cost: 35,
      cooldown: 4.5,
      damage: 48,
      range: 8.5,
      radius: 2.35,
    },
  },
  demonHunter: {
    id: 'demonHunter',
    name: 'Demon Hunter',
    role: 'RANGED AGILITY',
    basicAttackName: 'Dusk Bolt',
    basicAttackSummary: 'Rapid auto-assisted crossbow shot restoring Focus',
    movementSpeed: 3.55,
    sprintMultiplier: 1.48,
    colliderRadius: 0.36,
    health: { maximum: 88 },
    resource: {
      kind: 'focus',
      label: 'FOCUS',
      maximum: 100,
      starting: 100,
      regenPerSecond: 8,
      gainOnBasicHit: 12,
      gainOnDamaged: 0,
    },
    dodge: {
      name: 'Vault Roll',
      duration: 0.34,
      distance: 3.0,
      cooldown: 0.95,
      invulnerability: 0.28,
    },
    skill1: {
      id: 'piercingVolley',
      name: 'Piercing Volley',
      shortLabel: 'VOLLEY',
      description: 'Three-bolt fan that pierces straight through foes',
      cost: 30,
      cooldown: 3.2,
      damage: 24,
      range: 11.5,
      radius: 0.28,
    },
  },
}

export function getClassDefinition(classId: PlayerClassId): Readonly<ClassDefinition> {
  return CLASS_DEFINITIONS[classId]
}

export function createPlayerEntity(id: EntityId, classId: PlayerClassId = 'barbarian'): PlayerEntityState {
  const def = CLASS_DEFINITIONS[classId]
  return {
    id,
    kind: 'player',
    classId,
    components: {
      transform: {
        position: { x: 0, y: 0.06, z: 9.2 },
        rotationY: 0,
      },
      health: {
        current: def.health.maximum,
        maximum: def.health.maximum,
        isDead: false,
      },
      resource: {
        kind: def.resource.kind,
        current: def.resource.starting,
        maximum: def.resource.maximum,
      },
      collider: {
        radius: def.colliderRadius,
      },
      stats: {
        attackPower: 0,
        damageMultiplier: 1,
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
      skill1: {
        cooldownRemaining: 0,
        cooldownDuration: def.skill1.cooldown,
        activeTimer: 0,
      },
      hitFlashRemaining: 0,
      deathElapsed: 0,
    },
  }
}
