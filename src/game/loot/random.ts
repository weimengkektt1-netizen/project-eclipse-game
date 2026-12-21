/** Injectable random source so loot rolls are reproducible in tests. Returns [0, 1). */
export interface RandomSource {
  next(): number
}

/** mulberry32: small, fast, deterministic. Not for security. */
export function createSeededRandom(seed: number): RandomSource {
  let state = seed >>> 0
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0
      let t = state
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
  }
}

export const mathRandomSource: RandomSource = {
  next: () => Math.random(),
}

export function randomInt(random: RandomSource, min: number, max: number): number {
  return min + Math.floor(random.next() * (max - min + 1))
}

export function pickWeighted<T extends string>(
  random: RandomSource,
  weights: Readonly<Record<T, number>>,
): T {
  const entries = Object.entries(weights) as Array<[T, number]>
  const total = entries.reduce((sum, [, weight]) => sum + Math.max(0, weight), 0)
  if (total <= 0) throw new Error('Weighted pick requires at least one positive weight.')
  let roll = random.next() * total
  for (const [key, weight] of entries) {
    if (weight <= 0) continue
    roll -= weight
    if (roll < 0) return key
  }
  // Floating-point fallthrough: return the last positive entry.
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    if (entries[index][1] > 0) return entries[index][0]
  }
  throw new Error('Unreachable weighted pick state.')
}
