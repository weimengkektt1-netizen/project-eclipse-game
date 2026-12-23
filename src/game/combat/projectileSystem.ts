import { isPointBlockedByArena } from '../collision'
import { getPlayerEntity } from '../simulation/gameState'
import type { ArenaWorld } from '../world'
import type { GameState, HostileEntityState, ProjectileState } from '../simulation/types'
import { applyDamage, applyLifeOnKill, applyPoiseDamage, resolveHostileStrike, resolvePlayerCrit } from './damageSystem'
import { gainResource } from './resourceSystem'
import type { CombatEvent } from './types'

const MAX_PROJECTILE_SUBSTEP_DISTANCE = 0.25

export function updateProjectiles(
  state: GameState,
  world: ArenaWorld,
  deltaSeconds: number,
  emit: (event: CombatEvent) => void,
  critRandom: () => number = Math.random,
): void {
  const delta = Math.max(0, deltaSeconds)
  if (delta === 0 || state.projectiles.length === 0) return
  const player = getPlayerEntity(state)

  for (let index = state.projectiles.length - 1; index >= 0; index -= 1) {
    const projectile = state.projectiles[index]
    const speed = Math.hypot(projectile.vx, projectile.vz)
    const travel = Math.min(projectile.distanceRemaining, speed * delta)
    const steps = Math.max(1, Math.ceil(travel / MAX_PROJECTILE_SUBSTEP_DISTANCE))
    const stepDistance = travel / steps
    const dirX = speed > 1e-6 ? projectile.vx / speed : 0
    const dirZ = speed > 1e-6 ? projectile.vz / speed : 0

    let expired = false
    for (let step = 0; step < steps; step += 1) {
      projectile.x += dirX * stepDistance
      projectile.z += dirZ * stepDistance
      projectile.distanceRemaining -= stepDistance

      if (isPointBlockedByArena(projectile.x, projectile.z, projectile.radius, world)) {
        expired = true
        break
      }

      if (projectile.ownerId !== player.id) {
        if (!player.components.health.isDead) {
          const pdx = player.components.transform.position.x - projectile.x
          const pdz = player.components.transform.position.z - projectile.z
          const reach = projectile.radius + player.components.collider.radius
          if (pdx * pdx + pdz * pdz <= reach * reach) {
            const owner = state.entities.get(projectile.ownerId)
            if (owner && (owner.kind === 'enemy' || owner.kind === 'boss')) {
              resolveHostileStrike(owner, player, projectile.damage, true, emit)
            }
            expired = true
            break
          }
        }
        continue
      }

      const hit = findProjectileTarget(state, projectile)
      if (hit) {
        projectile.hitEntityIds.add(hit.id)
        const hitRoll = resolvePlayerCrit(player, projectile.damage, critRandom)
        const damage = applyDamage(player, hit, hitRoll.amount)
        if (damage > 0) {
          if (projectile.resourceGainOnHit > 0) {
            gainResource(player, projectile.resourceGainOnHit)
          }
          const isHeavyBolt = projectile.kind === 'piercingBolt'
            || projectile.kind === 'starlightLance'
            || projectile.kind === 'duskSnipe'
          const poiseBroke = applyPoiseDamage(hit, isHeavyBolt ? 20 : 8)
          const isHeavyHit = Boolean(hitRoll.isCrit || isHeavyBolt)
          if (!hit.components.health.isDead && isHeavyHit) {
            const spd = Math.hypot(projectile.vx, projectile.vz)
            if (spd > 1e-4) {
              const kb = hit.kind === 'boss' ? 0.12 : 0.32
              hit.components.transform.position.x = Math.max(
                world.bounds.minX + 0.5,
                Math.min(world.bounds.maxX - 0.5, hit.components.transform.position.x + (projectile.vx / spd) * kb),
              )
              hit.components.transform.position.z = Math.max(
                world.bounds.minZ + 0.5,
                Math.min(world.bounds.maxZ - 0.5, hit.components.transform.position.z + (projectile.vz / spd) * kb),
              )
            }
          }
          emit({
            type: 'attackHit',
            attackerId: projectile.ownerId,
            targetId: hit.id,
            amount: damage,
            comboStage: 1,
            isHeavy: isHeavyHit,
            isCrit: hitRoll.isCrit,
            audioCue: isHeavyHit ? 'attack-hit-heavy' : 'attack-hit',
          })
          if (poiseBroke) {
            emit({ type: 'poiseBroken', targetId: hit.id, audioCue: 'poise-break' })
          }
          if (hit.components.health.isDead) {
            const healed = applyLifeOnKill(player)
            if (healed > 0) {
              emit({ type: 'playerHealed', targetId: player.id, amount: healed, source: 'lifeOnKill', audioCue: 'skill-buff' })
            }
            emit({
              type: 'entityDefeated',
              attackerId: projectile.ownerId,
              targetId: hit.id,
              audioCue: hit.kind === 'boss' ? 'boss-death' : 'enemy-death',
            })
          }
        }
        if (!projectile.pierce) {
          expired = true
          break
        }
      }
    }

    if (expired || projectile.distanceRemaining <= 1e-4) {
      state.projectiles.splice(index, 1)
    }
  }
}

export function updateAreaEffects(
  state: GameState,
  deltaSeconds: number,
  emit: (event: CombatEvent) => void,
  critRandom: () => number = Math.random,
): void {
  const delta = Math.max(0, deltaSeconds)
  if (state.areaEffects.length === 0) return
  const player = getPlayerEntity(state)

  for (let index = state.areaEffects.length - 1; index >= 0; index -= 1) {
    const effect = state.areaEffects[index]
    if (!effect.resolved) {
      effect.delayRemaining = Math.max(0, effect.delayRemaining - delta)
      if (effect.delayRemaining === 0) {
        effect.resolved = true
        if (effect.ownerId !== player.id) {
          const owner = state.entities.get(effect.ownerId)
          if (
            owner
            && (owner.kind === 'enemy' || owner.kind === 'boss')
            && (effect.allowDeadOwner || !owner.components.health.isDead)
            && !player.components.health.isDead
          ) {
            const dx = player.components.transform.position.x - effect.x
            const dz = player.components.transform.position.z - effect.z
            const reach = effect.radius + player.components.collider.radius
            if (dx * dx + dz * dz <= reach * reach) {
              resolveHostileStrike(
                owner,
                player,
                effect.damage,
                Boolean(effect.allowDeadOwner),
                emit,
                Boolean(effect.allowDeadOwner),
              )
            }
          }
          continue
        }
        for (const entity of state.entities.values()) {
          if (
            (entity.kind !== 'enemy' && entity.kind !== 'boss')
            || entity.components.health.isDead
          ) continue
          const dx = entity.components.transform.position.x - effect.x
          const dz = entity.components.transform.position.z - effect.z
          const reach = effect.radius + entity.components.collider.radius
          if (dx * dx + dz * dz > reach * reach) continue

          if (effect.slowDuration > 0) {
            entity.combat.slowRemaining = Math.max(entity.combat.slowRemaining, effect.slowDuration)
          }

          const hitRoll = effect.damage > 0
            ? resolvePlayerCrit(player, effect.damage, critRandom)
            : { amount: 0, isCrit: false }
          const damage = hitRoll.amount > 0 ? applyDamage(player, entity, hitRoll.amount) : 0
          if (damage > 0) {
            const poiseBroke = applyPoiseDamage(entity, effect.isGemProc ? 14 : 26)
            if (!entity.components.health.isDead) {
              const dist = Math.hypot(dx, dz)
              if (dist > 1e-4) {
                const kb = entity.kind === 'boss' ? 0.14 : 0.36
                entity.components.transform.position.x += (dx / dist) * kb
                entity.components.transform.position.z += (dz / dist) * kb
              }
            }
            emit({
              type: 'attackHit',
              attackerId: effect.ownerId,
              targetId: entity.id,
              amount: damage,
              comboStage: 3,
              isHeavy: true,
              isCrit: hitRoll.isCrit,
              isGemProc: effect.isGemProc,
              audioCue: 'attack-hit-heavy',
            })
            if (poiseBroke) {
              emit({ type: 'poiseBroken', targetId: entity.id, audioCue: 'poise-break' })
            }
            if (entity.components.health.isDead) {
              const healed = applyLifeOnKill(player)
              if (healed > 0) {
                emit({ type: 'playerHealed', targetId: player.id, amount: healed, source: 'lifeOnKill', audioCue: 'skill-buff' })
              }
              emit({
                type: 'entityDefeated',
                attackerId: effect.ownerId,
                targetId: entity.id,
                audioCue: entity.kind === 'boss' ? 'boss-death' : 'enemy-death',
              })
            }
          }
        }
      }
    } else {
      effect.visualRemaining = Math.max(0, effect.visualRemaining - delta)
      if (effect.visualRemaining === 0) {
        state.areaEffects.splice(index, 1)
      }
    }
  }
}

function findProjectileTarget(
  state: Readonly<GameState>,
  projectile: Readonly<ProjectileState>,
): HostileEntityState | null {
  for (const entity of state.entities.values()) {
    if (
      (entity.kind !== 'enemy' && entity.kind !== 'boss')
      || entity.components.health.isDead
      || projectile.hitEntityIds.has(entity.id)
    ) continue
    const dx = entity.components.transform.position.x - projectile.x
    const dz = entity.components.transform.position.z - projectile.z
    const reach = projectile.radius + entity.components.collider.radius
    if (dx * dx + dz * dz <= reach * reach) return entity
  }
  return null
}
