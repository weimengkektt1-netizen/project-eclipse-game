import type { HealthComponent } from '../simulation/types'

export function applyHealthDamage(health: HealthComponent, amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new RangeError('Damage must be a finite non-negative number.')
  }
  if (health.isDead || amount === 0) return 0

  const applied = Math.min(health.current, amount)
  health.current = Math.max(0, health.current - applied)
  if (health.current === 0) health.isDead = true
  return applied
}
