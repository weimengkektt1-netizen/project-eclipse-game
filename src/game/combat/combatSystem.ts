import { safeSpawn } from '../collision'
import { getClassDefinition } from '../simulation/classes'
import { createEnemyEntity } from '../simulation/enemies'
import { allocateEffectId, allocateEntityId, getPlayerEntity } from '../simulation/gameState'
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
  guardHeld?: boolean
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
  private thunderEdgeEnabled = false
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

  setThunderEdgeEnabled(enabled: boolean): void {
    this.thunderEdgeEnabled = enabled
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
        if (this.thunderEdgeEnabled && event.comboStage === 3 && !event.isGemProc) {
          const hitTarget = state.entities.get(event.targetId)
          const origin = hitTarget?.components.transform.position ?? player.components.transform.position
          state.areaEffects.push({
            id: allocateEffectId(state),
            ownerId: player.id,
            kind: 'eclipseNova',
            x: origin.x,
            z: origin.z,
            radius: 3.1,
            damage: Math.round(30 * player.components.stats.damageMultiplier),
            slowDuration: 0.6,
            delayRemaining: 0,
            totalDelay: 0,
            resolved: false,
            visualRemaining: 0.34,
            totalVisual: 0.34,
            isGemProc: true,
          })
        }
      } else if (event.type === 'enemyProjectileCast') {
        state.projectiles.push({
          id: allocateEffectId(state),
          ownerId: event.enemyId,
          kind: 'hostileBolt',
          x: event.x,
          y: 1.05,
          z: event.z,
          vx: event.dirX * event.speed,
          vz: event.dirZ * event.speed,
          radius: 0.26,
          damage: event.damage,
          distanceRemaining: event.range,
          pierce: false,
          hitEntityIds: new Set(),
          resourceGainOnHit: 0,
        })
      } else if (event.type === 'bossPhaseTwo') {
        // Boss Phase II unleashes 2 lightweight Shadow Guards to intensify the climax!
        const reinforcements: Array<{ type: 'ashenStalker' | 'ashenArcher'; ox: number; oz: number }> = [
          { type: 'ashenStalker', ox: -2.8, oz: 1.8 },
          { type: 'ashenArcher', ox: 2.8, oz: 1.8 },
        ]
        for (const r of reinforcements) {
          const rid = allocateEntityId(state)
          const sx = Math.max(-10, Math.min(10, event.x + r.ox))
          const sz = Math.max(-10.5, Math.min(10, event.z + r.oz))
          const guardEnemy = createEnemyEntity(rid, r.type, safeSpawn(sx, sz, 0.5, this.enemyWorld))
          const scaledHp = Math.round(guardEnemy.components.health.maximum * 0.55)
          guardEnemy.components.health.maximum = scaledHp
          guardEnemy.components.health.current = scaledHp
          guardEnemy.combat.state = 'chase'
          state.entities.set(rid, guardEnemy)
        }
      } else if (event.type === 'bossTrackingCast') {
        state.areaEffects.push({
          id: allocateEffectId(state),
          ownerId: event.bossId,
          kind: 'eclipseNova',
          x: event.x,
          z: event.z,
          radius: 2.3,
          damage: Math.round(20 * this.hostileDamageMultiplier),
          slowDuration: 0,
          delayRemaining: 0.95,
          totalDelay: 0.95,
          resolved: false,
          visualRemaining: 0.35,
          totalVisual: 0.35,
        })
      } else if (event.type === 'entityDefeated' && event.attackerId === player.id) {
        addUltimateCharge(player, 12)
        const fallen = state.entities.get(event.targetId)
        if (fallen && fallen.kind === 'enemy' && fallen.combat.eliteAffix === 'molten') {
          const fp = fallen.components.transform.position
          state.areaEffects.push({
            id: allocateEffectId(state),
            ownerId: fallen.id,
            kind: 'ruinSlam',
            x: fp.x,
            z: fp.z,
            radius: 2.6,
            damage: Math.round(22 * this.hostileDamageMultiplier),
            slowDuration: 0,
            delayRemaining: 0.85,
            totalDelay: 0.85,
            resolved: false,
            visualRemaining: 0.36,
            totalVisual: 0.36,
            allowDeadOwner: true,
          })
        }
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

    // Dodge has highest priority: cancels active guard or attack recovery/windup cleanly
    if (input.dodgePressed && !player.components.health.isDead && player.combat.dodge.cooldownRemaining === 0 && !player.combat.dodge.active) {
      if (player.combat.basicAttack.phase !== 'ready') {
        player.combat.basicAttack.phase = 'ready'
        player.combat.basicAttack.phaseElapsed = 0
        player.combat.basicAttack.queuedInput = false
      }
      if (player.combat.guard) {
        player.combat.guard.active = false
        player.combat.guard.parryWindowRemaining = 0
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

    // Update Guard & Perfect Parry state
    const guard = player.combat.guard
    if (guard) {
      guard.parryWindowRemaining = Math.max(0, guard.parryWindowRemaining - delta)
      guard.counterWindowRemaining = Math.max(0, guard.counterWindowRemaining - delta)
      const wantsGuard = Boolean(input.guardHeld)
        && !player.components.health.isDead
        && !player.combat.dodge.active
        && player.combat.basicAttack.phase !== 'windup'
        && player.combat.basicAttack.phase !== 'active'
      if (wantsGuard && !guard.active) {
        guard.active = true
        guard.parryWindowRemaining = 0.26
      } else if (!wantsGuard) {
        guard.active = false
        guard.parryWindowRemaining = 0
      }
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
    updateBasicAttack(state, player, input.attackPressed, delta, emitWithResource, this.critRandom, this.playerWorld)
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
        if (entity.combat.state === 'attack' && entity.enemyType !== 'ashenArcher') {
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
