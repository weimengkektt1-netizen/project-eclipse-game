import { BARBARIAN_CLASS_DATA } from './barbarian'
import type {
  EntityId,
  PlayerClassId,
  PlayerEntityState,
  ResourceKind,
  SkillActionSlot,
} from './types'

export const SKILL_SLOTS: readonly SkillActionSlot[] = ['skill1', 'skill2', 'skill3', 'skill4']

export type ClassSkillId =
  | 'sunderCleave'
  | 'ironRoar'
  | 'ruinSlam'
  | 'bloodWard'
  | 'eclipseNova'
  | 'frostRing'
  | 'starlightLance'
  | 'aetherWard'
  | 'piercingVolley'
  | 'caltropSnare'
  | 'duskSnipe'
  | 'shadowSurge'

export interface ClassDodgeSpec {
  name: string
  duration: number
  distance: number
  cooldown: number
  invulnerability: number
}

export interface ClassSkillSpec {
  id: ClassSkillId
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
  skills: Record<SkillActionSlot, ClassSkillSpec>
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
    skills: {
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
      skill2: {
        id: 'ironRoar',
        name: 'Iron Roar',
        shortLabel: 'ROAR',
        description: 'Generate 35 Rage, gain +25% DMG / +20% SPD, slow foes',
        cost: 0,
        cooldown: 7.0,
        damage: 12,
        range: 3.8,
        radius: 3.8,
      },
      skill3: {
        id: 'ruinSlam',
        name: 'Ruin Slam',
        shortLabel: 'SLAM',
        description: 'Crushing ground slam dealing heavy damage and slow',
        cost: 30,
        cooldown: 5.5,
        damage: 56,
        range: 2.8,
        radius: 2.8,
      },
      skill4: {
        id: 'bloodWard',
        name: 'Blood Ward',
        shortLabel: 'WARD',
        description: 'Restore 28% Vitality and gain a 35 HP absorb shield',
        cost: 40,
        cooldown: 10.0,
        damage: 24,
        range: 2.4,
        radius: 2.4,
      },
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
    skills: {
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
      skill2: {
        id: 'frostRing',
        name: 'Frost Ring',
        shortLabel: 'FROST',
        description: 'Chilling pulse around you that slows enemies by 52%',
        cost: 25,
        cooldown: 6.0,
        damage: 26,
        range: 3.6,
        radius: 3.6,
      },
      skill3: {
        id: 'starlightLance',
        name: 'Starlight Lance',
        shortLabel: 'LANCE',
        description: 'High-speed piercing arcane beam cutting through lines',
        cost: 30,
        cooldown: 4.0,
        damage: 44,
        range: 12.0,
        radius: 0.34,
      },
      skill4: {
        id: 'aetherWard',
        name: 'Aether Ward',
        shortLabel: 'AEGIS',
        description: '45 HP Arcane Shield, +25% DMG buff, and radial slow',
        cost: 45,
        cooldown: 11.0,
        damage: 20,
        range: 3.0,
        radius: 3.0,
      },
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
    skills: {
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
      skill2: {
        id: 'caltropSnare',
        name: 'Caltrop Snare',
        shortLabel: 'SNARE',
        description: 'Drop a snare at your feet that damages and slows foes',
        cost: 20,
        cooldown: 5.5,
        damage: 22,
        range: 2.7,
        radius: 2.7,
      },
      skill3: {
        id: 'duskSnipe',
        name: 'Dusk Snipe',
        shortLabel: 'SNIPE',
        description: 'Precision high-velocity piercing bolt at long range',
        cost: 35,
        cooldown: 4.8,
        damage: 62,
        range: 13.0,
        radius: 0.3,
      },
      skill4: {
        id: 'shadowSurge',
        name: 'Shadow Surge',
        shortLabel: 'SURGE',
        description: '+30% SPD, +25% DMG, heal 20% HP, reset Vault Roll CD',
        cost: 25,
        cooldown: 9.0,
        damage: 0,
        range: 0,
        radius: 0,
      },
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
        skill1: { cooldownRemaining: 0, cooldownDuration: def.skills.skill1.cooldown, activeTimer: 0 },
        skill2: { cooldownRemaining: 0, cooldownDuration: def.skills.skill2.cooldown, activeTimer: 0 },
        skill3: { cooldownRemaining: 0, cooldownDuration: def.skills.skill3.cooldown, activeTimer: 0 },
        skill4: { cooldownRemaining: 0, cooldownDuration: def.skills.skill4.cooldown, activeTimer: 0 },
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
