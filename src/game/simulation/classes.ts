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
    name: '古神剑尊',
    role: '近战剑修 · 古神体魄',
    basicAttackName: '斩神三连剑',
    basicAttackSummary: '凌厉三段剑气连斩，命中目标积蓄剑意',
    movementSpeed: BARBARIAN_CLASS_DATA.movementSpeed,
    sprintMultiplier: BARBARIAN_CLASS_DATA.sprintMultiplier,
    colliderRadius: BARBARIAN_CLASS_DATA.colliderRadius,
    health: { maximum: BARBARIAN_CLASS_DATA.health.maximum },
    resource: {
      kind: 'rage',
      label: '剑意',
      maximum: BARBARIAN_CLASS_DATA.resource.maximum,
      starting: BARBARIAN_CLASS_DATA.resource.starting,
      regenPerSecond: 0,
      gainOnBasicHit: 14,
      gainOnDamaged: 10,
    },
    dodge: {
      name: '御风剑步',
      duration: 0.42,
      distance: 2.4,
      cooldown: 1.2,
      invulnerability: 0.3,
    },
    skills: {
      skill1: {
        id: 'sunderCleave',
        name: '青霜横扫',
        shortLabel: '横扫',
        description: '360° 爆发环形剑气震荡，重创周身所有妖魔',
        cost: 25,
        cooldown: 3.5,
        damage: 42,
        range: 3.1,
        radius: 3.1,
      },
      skill2: {
        id: 'ironRoar',
        name: '古神战吼',
        shortLabel: '战吼',
        description: '瞬息凝聚 35 点剑意，获得 +25% 伤害与 +20% 移速并震慑减速敌军',
        cost: 0,
        cooldown: 7.0,
        damage: 12,
        range: 3.8,
        radius: 3.8,
      },
      skill3: {
        id: 'ruinSlam',
        name: '万剑归宗',
        shortLabel: '剑阵',
        description: '召引九霄剑雨裂地轰击，造成巨额范围剑伤与强力减速',
        cost: 30,
        cooldown: 5.5,
        damage: 56,
        range: 2.8,
        radius: 2.8,
      },
      skill4: {
        id: 'bloodWard',
        name: '古神护体',
        shortLabel: '护体',
        description: '运转古神血脉回复 28% 生命并展开 35 点真元护盾',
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
    name: '禁幡仙尊',
    role: '远程法修 · 禁制雷法',
    basicAttackName: '幽冥禁雷',
    basicAttackSummary: '凝聚追踪幽冥灵弹，自动锁定周身敌修',
    movementSpeed: 3.15,
    sprintMultiplier: 1.42,
    colliderRadius: 0.36,
    health: { maximum: 80 },
    resource: {
      kind: 'mana',
      label: '灵力',
      maximum: 100,
      starting: 100,
      regenPerSecond: 10,
      gainOnBasicHit: 6,
      gainOnDamaged: 0,
    },
    dodge: {
      name: '缩地成寸',
      duration: 0.3,
      distance: 2.9,
      cooldown: 1.35,
      invulnerability: 0.26,
    },
    skills: {
      skill1: {
        id: 'eclipseNova',
        name: '太虚禁爆',
        shortLabel: '禁爆',
        description: '于目标阵眼降下太虚禁制法阵，延迟后爆发毁灭灵爆',
        cost: 35,
        cooldown: 4.5,
        damage: 48,
        range: 8.5,
        radius: 2.35,
      },
      skill2: {
        id: 'frostRing',
        name: '极寒玄环',
        shortLabel: '玄霜',
        description: '释放极境寒霜法环，冻伤并减速周围敌军 52%',
        cost: 25,
        cooldown: 6.0,
        damage: 26,
        range: 3.6,
        radius: 3.6,
      },
      skill3: {
        id: 'starlightLance',
        name: '星陨雷矛',
        shortLabel: '雷矛',
        description: '贯射高速星辰禁雷光矛，直线穿透沿途所有魔物',
        cost: 30,
        cooldown: 4.0,
        damage: 44,
        range: 12.0,
        radius: 0.34,
      },
      skill4: {
        id: 'aetherWard',
        name: '玄光仙盾',
        shortLabel: '仙盾',
        description: '展开 45 点太虚仙盾、提升 +25% 伤害并震缓近身之敌',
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
    name: '血煞修罗',
    role: '灵动杀修 · 飞剑连射',
    basicAttackName: '血煞飞刃',
    basicAttackSummary: '极速连射锁敌血煞剑芒，命中持续回复杀意',
    movementSpeed: 3.55,
    sprintMultiplier: 1.48,
    colliderRadius: 0.36,
    health: { maximum: 88 },
    resource: {
      kind: 'focus',
      label: '杀意',
      maximum: 100,
      starting: 100,
      regenPerSecond: 8,
      gainOnBasicHit: 12,
      gainOnDamaged: 0,
    },
    dodge: {
      name: '残影血遁',
      duration: 0.34,
      distance: 3.0,
      cooldown: 0.95,
      invulnerability: 0.28,
    },
    skills: {
      skill1: {
        id: 'piercingVolley',
        name: '三煞穿云',
        shortLabel: '穿云',
        description: '扇形齐发三道血煞穿魂刃，贯穿沿途全部敌修',
        cost: 30,
        cooldown: 3.2,
        damage: 24,
        range: 11.5,
        radius: 0.28,
      },
      skill2: {
        id: 'caltropSnare',
        name: '锁魂钉阵',
        shortLabel: '钉阵',
        description: '脚下布设血煞锁魂阵，重创并迟滞踏入阵中的敌军',
        cost: 20,
        cooldown: 5.5,
        damage: 22,
        range: 2.7,
        radius: 2.7,
      },
      skill3: {
        id: 'duskSnipe',
        name: '绝影狙杀',
        shortLabel: '狙杀',
        description: '蓄势凝射极速贯空血芒，超远距离一击穿心',
        cost: 35,
        cooldown: 4.8,
        damage: 62,
        range: 13.0,
        radius: 0.3,
      },
      skill4: {
        id: 'shadowSurge',
        name: '血遁疾影',
        shortLabel: '血遁',
        description: '+30% 移速、+25% 伤害、回复 20% 生命并立即刷新闪避冷却',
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
