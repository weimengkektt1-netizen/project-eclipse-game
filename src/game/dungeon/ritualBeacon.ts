export interface RitualBeaconState {
  active: boolean
  completed: boolean
  x: number
  z: number
  radius: number
  progress: number
  chargeDuration: number
}

export function createRitualBeaconState(): RitualBeaconState {
  return {
    active: false,
    completed: false,
    x: -2.4,
    z: -3.2,
    radius: 2.55,
    progress: 0,
    chargeDuration: 3.4,
  }
}

export function resetRitualBeaconState(state: RitualBeaconState): void {
  state.active = false
  state.completed = false
  state.progress = 0
}

/**
 * Updates the Gate-of-Mists-inspired Ritual Beacon capture circle.
 * Returns true on the exact tick when capture reaches 100%.
 */
export function updateRitualBeacon(
  state: RitualBeaconState,
  playerX: number,
  playerZ: number,
  deltaSeconds: number,
): boolean {
  if (!state.active || state.completed) return false
  const delta = Math.max(0, deltaSeconds)
  const dx = playerX - state.x
  const dz = playerZ - state.z
  const inside = dx * dx + dz * dz <= state.radius * state.radius
  if (inside) {
    state.progress = Math.min(1, state.progress + delta / state.chargeDuration)
    if (state.progress >= 1) {
      state.completed = true
      return true
    }
  } else if (state.progress > 0) {
    state.progress = Math.max(0, state.progress - delta * 0.08)
  }
  return false
}
