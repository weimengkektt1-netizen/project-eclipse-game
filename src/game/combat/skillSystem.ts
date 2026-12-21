import { getClassDefinition } from '../simulation/classes'
import { allocateEffectId } from '../simulation/gameState'
import type { ArenaWorld } from '../world'
import type { GameState, PlayerEntityState } from '../simulation/types'
import { spendResource } from './resourceSystem'
import { findRangedAim } from './targeting'
import type { CombatEvent } from './types'

const VOLLEY_SPREAD_RADIANS = (14 * Math.PI) / 180
const VOLLEY_SPEED = 18.5
const NOVA_TELEGRAPH_SECONDS = 0.45
const NOVA_VISUAL_SECONDS = 0.48
const CLEAVE_VISUAL_SECONDS = 0.42
const NOVA_DEFAULT_FORWARD = 4.5

export function scaleSkillDamage(player: Readonly<PlayerEntityState>, baseDamage: number): number {
  const stats = player.components.stats
  return Math.max(0, Math.round((baseDamage + stats.attackPower) * stats.damageMultiplier))
}

export function updateSkill1(
  state: GameState,
  player: PlayerEntityState,
  skill1Pressed: boolean,
  deltaSeconds: number,
  world: ArenaWorld,
  emit: (event: CombatEvent) => void,
): boolean {
  const delta = Math.max(0, deltaSeconds)
  const slot = player.combat.skill1
  slot.cooldownRemaining = Math.max(0, slot.cooldownRemaining - delta)
  slot.activeTimer = Math.max(0, slot.activeTimer - delta)

  if (!skill1Pressed || player.components.health.isDead || player.combat.dodge.active) return false
  if (slot.cooldownRemaining > 0) return false

  const spec = getClassDefinition(player.classId).skill1
  if (!spendResource(player, spec.cost)) return false

  slot.cooldownDuration = spec.cooldown
  slot.cooldownRemaining = spec.cooldown
  slot.activeTimer = 0.28

  // Cancel any in-progress basic attack cleanly when casting Skill 1
  const attack = player.combat.basicAttack
  if (attack.phase !== 'ready') {
    attack.phase = 'ready'
    attack.phaseElapsed = 0
    attack.queuedInput = false
    attack.hitResolved = false
  }

  const damage = scaleSkillDamage(player, spec.damage)
  const pos = player.components.transform.position

  if (spec.id === 'sunderCleave') {
    state.areaEffects.push({
      id: allocateEffectId(state),
      ownerId: player.id,
      kind: 'sunderCleave',
      x: pos.x,
      z: pos.z,
      radius: spec.radius,
      damage,
      delayRemaining: 0,
      totalDelay: 0,
      resolved: false,
      visualRemaining: CLEAVE_VISUAL_SECONDS,
      totalVisual: CLEAVE_VISUAL_SECONDS,
    })
    emit({ type: 'skillUsed', casterId: player.id, skillId: 'sunderCleave', audioCue: 'skill-cleave' })
    return true
  }

  if (spec.id === 'eclipseNova') {
    const aim = findRangedAim(state, player, spec.range)
    player.components.transform.rotationY = Math.atan2(aim.direction.x, aim.direction.z)
    const rawX = aim.target
      ? aim.target.components.transform.position.x
      : pos.x + aim.direction.x * NOVA_DEFAULT_FORWARD
    const rawZ = aim.target
      ? aim.target.components.transform.position.z
      : pos.z + aim.direction.z * NOVA_DEFAULT_FORWARD
    const targetX = clamp(rawX, world.bounds.minX + 0.6, world.bounds.maxX - 0.6)
    const targetZ = clamp(rawZ, world.bounds.minZ + 0.6, world.bounds.maxZ - 0.6)

    state.areaEffects.push({
      id: allocateEffectId(state),
      ownerId: player.id,
      kind: 'eclipseNova',
      x: targetX,
      z: targetZ,
      radius: spec.radius,
      damage,
      delayRemaining: NOVA_TELEGRAPH_SECONDS,
      totalDelay: NOVA_TELEGRAPH_SECONDS,
      resolved: false,
      visualRemaining: NOVA_VISUAL_SECONDS,
      totalVisual: NOVA_VISUAL_SECONDS,
    })
    emit({ type: 'skillUsed', casterId: player.id, skillId: 'eclipseNova', audioCue: 'skill-nova' })
    return true
  }

  // Demon Hunter: Piercing Volley (3-bolt fan)
  const aim = findRangedAim(state, player, spec.range)
  const baseAngle = Math.atan2(aim.direction.x, aim.direction.z)
  player.components.transform.rotationY = baseAngle
  const offsets = [-VOLLEY_SPREAD_RADIANS, 0, VOLLEY_SPREAD_RADIANS]
  for (const offset of offsets) {
    const angle = baseAngle + offset
    const dirX = Math.sin(angle)
    const dirZ = Math.cos(angle)
    state.projectiles.push({
      id: allocateEffectId(state),
      ownerId: player.id,
      kind: 'piercingBolt',
      x: pos.x + dirX * 0.55,
      y: 1.05,
      z: pos.z + dirZ * 0.55,
      vx: dirX * VOLLEY_SPEED,
      vz: dirZ * VOLLEY_SPEED,
      radius: spec.radius,
      damage,
      distanceRemaining: spec.range,
      pierce: true,
      hitEntityIds: new Set(),
      resourceGainOnHit: 0,
    })
  }
  emit({ type: 'skillUsed', casterId: player.id, skillId: 'piercingVolley', audioCue: 'skill-volley' })
  return true
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}
