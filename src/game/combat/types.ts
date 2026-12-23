import type { ClassSkillId } from '../simulation/classes'
import type { BossAttackType, EntityId, PlanarDirection, PlayerClassId, SkillActionSlot } from '../simulation/types'

export type CombatAudioCue =
  | 'attack-swing-light'
  | 'attack-swing-combo2'
  | 'attack-swing-heavy'
  | 'bolt-cast'
  | 'bolt-cast-dh'
  | 'attack-hit'
  | 'attack-hit-heavy'
  | 'skill-cleave'
  | 'skill-nova'
  | 'skill-volley'
  | 'skill-buff'
  | 'skill-frost'
  | 'skill-lance'
  | 'skill-sunder-cleave'
  | 'skill-iron-roar'
  | 'skill-ruin-slam'
  | 'skill-blood-ward'
  | 'skill-eclipse-nova'
  | 'skill-frost-ring'
  | 'skill-starlight-lance'
  | 'skill-aether-ward'
  | 'skill-piercing-volley'
  | 'skill-caltrop-snare'
  | 'skill-dusk-snipe'
  | 'skill-shadow-surge'
  | 'ultimate-awaken'
  | 'enemy-telegraph'
  | 'boss-telegraph'
  | 'enemy-hit'
  | 'enemy-death'
  | 'boss-death'
  | 'player-hit'
  | 'player-death'
  | 'dodge'
  | 'parry-clang'
  | 'poise-break'
  | 'boss-horn'

export interface CombatAudioSink {
  play(cue: CombatAudioCue): void
}

export type CombatEvent =
  | {
    type: 'attackStarted'
    attackerId: EntityId
    comboStage: number
    audioCue: 'attack-swing-light' | 'attack-swing-combo2' | 'attack-swing-heavy' | 'bolt-cast' | 'bolt-cast-dh'
  }
  | {
    type: 'attackActive'
    attackerId: EntityId
    comboStage: 1 | 2 | 3
    reach: number
    audioCue: 'attack-swing-light' | 'attack-swing-combo2' | 'attack-swing-heavy' | 'bolt-cast' | 'bolt-cast-dh'
  }
  | {
    type: 'skillUsed'
    casterId: EntityId
    slot: SkillActionSlot
    skillId: ClassSkillId
    targetX?: number
    targetZ?: number
    radius?: number
    range?: number
    audioCue: CombatAudioCue
  }
  | {
    type: 'attackHit'
    attackerId: EntityId
    targetId: EntityId
    amount: number
    comboStage: number
    isHeavy: boolean
    isCrit?: boolean
    isGemProc?: boolean
    isCounterExecute?: boolean
    isInterrupt?: boolean
    isShieldBlocked?: boolean
    isBackstab?: boolean
    audioCue: 'attack-hit' | 'attack-hit-heavy'
  }
  | {
    type: 'perfectParry'
    attackerId: EntityId
    playerId: EntityId
    audioCue: 'parry-clang' | 'equip' | 'skill-buff'
  }
  | {
    type: 'guardBlocked'
    attackerId: EntityId
    playerId: EntityId
    reducedDamage: number
    audioCue: 'attack-hit'
  }
  | {
    type: 'perfectDodge'
    attackerId: EntityId
    playerId: EntityId
    audioCue: 'dodge'
  }
  | {
    type: 'poiseBroken'
    targetId: EntityId
    audioCue: 'poise-break' | 'skill-cleave'
  }
  | {
    type: 'bossTrackingCast'
    bossId: EntityId
    x: number
    z: number
    audioCue: 'boss-telegraph'
  }
  | {
    type: 'bossPhaseTwo'
    bossId: EntityId
    x: number
    z: number
    audioCue: 'boss-horn' | 'boss-telegraph'
  }
  | {
    type: 'playerDamaged'
    attackerId: EntityId
    targetId: EntityId
    amount: number
    audioCue: 'player-hit'
  }
  | {
    type: 'ultimateActivated'
    casterId: EntityId
    classId: PlayerClassId
    audioCue: 'ultimate-awaken' | 'skill-nova'
  }
  | {
    type: 'playerHealed'
    targetId: EntityId
    amount: number
    source: 'flask' | 'skill' | 'lifeOnKill'
    audioCue: CombatAudioCue
  }
  | {
    type: 'entityDefeated'
    attackerId: EntityId
    targetId: EntityId
    audioCue: 'enemy-death' | 'boss-death' | 'player-death'
  }
  | {
    type: 'dodgeStarted'
    entityId: EntityId
    direction: Readonly<PlanarDirection>
    audioCue: 'dodge'
  }
  | {
    type: 'enemyTelegraph'
    enemyId: EntityId
    audioCue: 'enemy-telegraph'
  }
  | {
    type: 'enemyProjectileCast'
    enemyId: EntityId
    x: number
    z: number
    dirX: number
    dirZ: number
    speed: number
    damage: number
    range: number
    audioCue: 'bolt-cast'
  }
  | {
    type: 'bossTelegraph'
    bossId: EntityId
    attackType: BossAttackType
    audioCue: 'boss-telegraph'
  }
