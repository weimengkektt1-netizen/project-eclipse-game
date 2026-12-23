import type { DungeonId } from '../dungeon/types'
import { ASHEN_WARDEN_DEFINITION, createAshenWardenEntity } from './ashenWarden'
import type { BossEntityState, BossAttackType, EntityId } from './types'

export const BOSS_ATTACKS = {
  ...ASHEN_WARDEN_DEFINITION,
  magmaFissure: {
    range: 7.6, halfWidth: 0.83, damage: 23, windup: 1.18, recovery: 0.92, cooldown: 1.48,
  },
  starBurst: {
    range: 9.5, originRadius: 1.86, projectileSpeed: 7.2,
    damage: 14, windup: 1.12, recovery: 0.74, cooldown: 1.6,
  },
  astralCross: {
    range: 8.2, halfWidth: 0.52, damage: 18, windup: 1.23, recovery: 0.74, cooldown: 1.52,
  },
} as const

export function createDungeonBoss(
  dungeon: DungeonId, id: EntityId, position?: Readonly<{ x: number; z: number }>,
): BossEntityState {
  const boss = createAshenWardenEntity(id, position)
  boss.components.transform.rotationY = boss.home.z <= 0 ? 0 : Math.PI
  if (dungeon === 'cinderVault' || dungeon === 'ancientTomb') {
    boss.bossType = 'moltenColossus'
    boss.components.collider.radius = 0.98
    boss.combat.poise.maximum = dungeon === 'ancientTomb' ? 180 : 148
    boss.combat.nextAttack = 'magmaFissure'
  } else if (dungeon === 'eclipseSpire' || dungeon === 'frostAbyss') {
    boss.bossType = 'astralHierophant'
    boss.components.collider.radius = 0.72
    boss.combat.poise.maximum = dungeon === 'frostAbyss' ? 112 : 96
    boss.combat.nextAttack = 'starBurst'
  }
  return boss
}

// Angles relative to the locked facing direction. Both collision and floor previews use these.
const FISSURES = [0] as const
const FORKED = [-0.62, 0, 0.62] as const
const CROSS = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const
const SPOKES = Array.from({ length: 6 }, (_, i) => i * Math.PI / 3)
const EMPOWERED_SPOKES = Array.from({ length: 8 }, (_, i) => i * Math.PI / 4)
const FLAME_FAN = [-22 * Math.PI / 180, 0, 22 * Math.PI / 180] as const
export function castAngles(attack: BossAttackType, empowered: boolean): readonly number[] {
  if (attack === 'magmaFissure') return empowered ? FORKED : FISSURES
  if (attack === 'astralCross') return CROSS
  if (attack === 'starBurst') return empowered ? EMPOWERED_SPOKES : SPOKES
  if (attack === 'flameWave') return FLAME_FAN
  return FISSURES
}

export function hitsBossLane(
  boss: BossEntityState, attack: 'magmaFissure' | 'astralCross',
  point: Readonly<{ x: number; z: number }>, radius: number,
): boolean {
  const { attackDirection, empoweredCast } = boss.combat
  const origin = boss.components.transform.position
  const dx = point.x - origin.x, dz = point.z - origin.z
  const facing = Math.atan2(attackDirection.x, attackDirection.z)
  const { range, halfWidth } = BOSS_ATTACKS[attack]
  for (const angle of castAngles(attack, empoweredCast)) {
    const sin = Math.sin(facing + angle), cos = Math.cos(facing + angle)
    const along = dx * sin + dz * cos
    const across = dx * cos - dz * sin
    const x = Math.max(0, Math.abs(across) - halfWidth)
    const z = Math.max(0, -along, along - range)
    if (x * x + z * z <= radius * radius) return true
  }
  return false
}

export function nextBossAttack(boss: BossEntityState, attack: BossAttackType): BossAttackType {
  if (boss.bossType === 'moltenColossus') {
    if (attack === 'magmaFissure') return 'groundSlam'
    if (attack === 'groundSlam') return boss.combat.enraged ? 'dashCleave' : 'heavyStrike'
    return 'magmaFissure'
  }
  if (boss.bossType === 'astralHierophant') {
    if (attack === 'starBurst') return 'astralCross'
    if (attack === 'astralCross') return 'groundSlam'
    return 'starBurst'
  }
  if (attack === 'heavyStrike' && boss.combat.enraged) return 'flameWave'
  if (attack === 'heavyStrike' || attack === 'flameWave') return 'groundSlam'
  return attack === 'groundSlam' ? 'dashCleave' : 'heavyStrike'
}
