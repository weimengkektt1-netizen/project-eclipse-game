import type { ClassSkillId } from '../simulation/classes'
import type { EntityId, PlanarDirection, PlayerClassId, SkillActionSlot } from '../simulation/types'

export type CombatAudioCue =
  | 'attack-swing-light'
  | 'attack-swing-heavy'
  | 'bolt-cast'
  | 'attack-hit'
  | 'skill-cleave'
  | 'skill-nova'
  | 'skill-volley'
  | 'skill-buff'
  | 'skill-frost'
  | 'skill-lance'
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
    audioCue: 'attack-swing-light' | 'attack-swing-heavy' | 'bolt-cast'
  }
  | {
    type: 'skillUsed'
    casterId: EntityId
    slot: SkillActionSlot
    skillId: ClassSkillId
    audioCue: 'skill-cleave' | 'skill-nova' | 'skill-volley' | 'skill-buff' | 'skill-frost' | 'skill-lance'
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
    audioCue: 'attack-hit'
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
    audioCue: 'skill-nova'
  }
  | {
    type: 'playerHealed'
    targetId: EntityId
    amount: number
    source: 'flask' | 'skill' | 'lifeOnKill'
    audioCue: 'skill-buff'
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
    attackType: 'heavyStrike' | 'groundSlam' | 'dashCleave' | 'flameWave'
    audioCue: 'boss-telegraph'
  }
