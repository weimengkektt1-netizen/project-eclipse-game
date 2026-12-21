import { getClassDefinition } from '../simulation/classes'
import { allocateEffectId, getPlayerEntity } from '../simulation/gameState'
import { updatePlayerMovement } from '../simulation/playerMovement'
import type {
  CameraMovementBasis,
  EntityId,
  GameState,
  PlayerMovementInput,
  TouchMovementInput,
} from '../simulation/types'
import type { ArenaWorld } from '../world'
import { updateBasicAttack } from './attackSystem'
import { updateDodge, startDodge } from './dodgeSystem'
import { updateEnemy } from './enemySystem'
import { updateBoss } from './bossSystem'
import { updateAreaEffects, updateProjectiles } from './projectileSystem'
import { gainResource, updatePlayerResource } from './resourceSystem'
import { updateSkills } from './skillSystem'
import type { CombatEvent } from './types'
import { updateFlask } from './flaskSystem'
import { addUltimateCharge, updateUltimate } from './ultimateSystem'

const MAX_SIMULATION_DELTA = 0.05
type EnemyId = EntityId

export interface CombatInputFrame {
  attackPressed: boolean
  dodgePressed: boolean
  flaskPressed?: boolean
  ultimatePressed?: boolean
  skill1Pressed?: boolean
  skill2Pressed?: boolean
  skill3Pressed?: boolean
  skill4Pressed?: boolean
  keyboard: Readonly<PlayerMovementInput>
  touch: Readonly<TouchMovementInput>
  lastTouch: Readonly<TouchMovementInput>
  camera: Readonly<CameraMovementBasis>
}

export class CombatSystem {
  private readonly playerWorld: ArenaWorld
  private readonly enemyWorld: ArenaWorld
  private readonly bossWorld: ArenaWorld
  private readonly playerMovementDirection = { x: 0, z: 0 }
  private readonly enemyMovementDirection = { x: 0, z: 0 }
  private activeMeleeAttackerId: EnemyId | null = null
  private hostileDamageMultiplier = 1
  private critRandom: () => number = Math.random
  private lightningHitCounter = 0

  constructor(world: ArenaWorld, critRandom: () => number = Math.random) {
    this.critRandom = critRandom
    this.playerWorld = world
    this.enemyWorld = {
      bounds: world.bounds,
      playerRadius: 0.42,
      obstacles: world.obstacles,
    }
    this.bossWorld = {
      bounds: world.bounds,
      playerRadius: 0.82,
      obstacles: world.obstacles,
    }
  }

  reset(): void {
    this.activeMeleeAttackerId = null
    this.lightningHitCounter = 0
  }

  setHostileDamageMultiplier(multiplier: number): void {
    this.hostileDamageMultiplier = Math.max(0.5, multiplier)
  }

  update(
    state: GameState,
    input: Readonly<CombatInputFrame>,
    deltaSeconds: number,
    emit: (event: CombatEvent) => void,
  ): number {
    if (state.mode !== 'playing') return 0

    const delta = Math.min(Math.max(deltaSeconds, 0), MAX_SIMULATION_DELTA)
    const player = getPlayerEntity(state)
    const classDef = getClassDefinition(player.classId)
    this.playerWorld.playerRadius = player.components.collider.radius
    updatePlayerResource(player, delta)
    const healed = updateFlask(player, Boolean(input.flaskPressed), delta)
    if (healed > 0) {
      emit({
        type: 'playerHealed',
        targetId: player.id,
        amount: healed,
        source: 'flask',
        audioCue: 'skill-buff',
      })
    }
    const dodgeWasActive = player.combat.dodge.active

    const emitWithResource = (event: CombatEvent): void => {
      if (event.type === 'playerDamaged' && classDef.resource.gainOnDamaged > 0) {
        gainResource(player, classDef.resource.gainOnDamaged)
      } else if (event.type === 'attackHit' && event.attackerId === player.id) {
        addUltimateCharge(player, event.isHeavy ? 9 : 13)
        const lcRank = player.components.stats.lightningCoreRank
        if (lcRank > 0 && !event.isGemProc) {
          this.lightningHitCounter += 1
          if (this.lightningHitCounter >= 4) {
            this.lightningHitCounter = 0
            const hitTarget = state.entities.get(event.targetId)
            const origin = hitTarget?.components.transform.position ?? player.components.transform.position
            state.areaEffects.push({
              id: allocateEffectId(state),
              ownerId: player.id,
              kind: 'eclipseNova',
              x: origin.x,
              z: origin.z,
              radius: 3.4,
              damage: 26 * lcRank,
              slowDuration: 0.8,
              delayRemaining: 0,
              totalDelay: 0,
              resolved: false,
              visualRemaining: 0.36,
              totalVisual: 0.36,
              isGemProc: true,
            })
          }
        }
      } else if (event.type === 'entityDefeated' && event.attackerId === player.id) {
        addUltimateCharge(player, 12)
      }
      emit(event)
    }

    updateUltimate(state, player, Boolean(input.ultimatePressed), delta, emitWithResource)

    if (this.activeMeleeAttackerId !== null) {
      const activeAttacker = state.entities.get(this.activeMeleeAttackerId)
      if (
        !activeAttacker
        || activeAttacker.kind !== 'enemy'
        || activeAttacker.combat.state !== 'attack'
      ) {
        this.activeMeleeAttackerId = null
      }
    }

    if (input.dodgePressed) {
      startDodge(
        player,
        input.keyboard,
        input.touch,
        input.lastTouch,
        input.camera,
        emit,
      )
    }

    const dodgeStarted = !dodgeWasActive && player.combat.dodge.active
    const dashSpeed = updateDodge(player, delta, this.playerWorld)
    let movementSpeed = 0
    if (!player.components.health.isDead) {
      movementSpeed = dodgeWasActive || dodgeStarted
        ? dashSpeed
        : updatePlayerMovement(
          state.mode,
          player,
          input.keyboard,
          input.touch,
          input.camera,
          delta,
          this.playerWorld,
          this.playerMovementDirection,
        )
    }

    updateSkills(
      state,
      player,
      {
        skill1: Boolean(input.skill1Pressed),
        skill2: Boolean(input.skill2Pressed),
        skill3: Boolean(input.skill3Pressed),
        skill4: Boolean(input.skill4Pressed),
      },
      delta,
      this.playerWorld,
      emitWithResource,
    )
    updateBasicAttack(state, player, input.attackPressed, delta, emitWithResource, this.critRandom)
    updateProjectiles(state, this.playerWorld, delta, emitWithResource, this.critRandom)
    updateAreaEffects(state, delta, emitWithResource, this.critRandom)

    for (const entity of state.entities.values()) {
      if (entity.kind === 'enemy') {
        updateEnemy(
          entity,
          player,
          delta,
          this.enemyWorld,
          this.enemyMovementDirection,
          this.activeMeleeAttackerId === null
            || this.activeMeleeAttackerId === entity.id,
          emitWithResource,
          this.hostileDamageMultiplier,
        )
        if (entity.combat.state === 'attack') {
          this.activeMeleeAttackerId = entity.id
        } else if (this.activeMeleeAttackerId === entity.id) {
          this.activeMeleeAttackerId = null
        }
      } else if (entity.kind === 'boss') {
        updateBoss(
          entity,
          player,
          delta,
          this.bossWorld,
          this.enemyMovementDirection,
          emitWithResource,
          this.hostileDamageMultiplier,
        )
      }
    }

    return player.components.health.isDead ? 0 : movementSpeed
  }
}
