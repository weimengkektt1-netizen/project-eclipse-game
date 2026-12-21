import type { RandomSource } from '../loot/random'

export type ShrineKind = 'frenzy' | 'protection' | 'haste' | 'greed'

export interface ShrineDefinition {
  kind: ShrineKind
  name: string
  zhName: string
  colorHex: number
  cssColor: string
  summary: string
}

export const SHRINE_KINDS: readonly ShrineKind[] = ['frenzy', 'protection', 'haste', 'greed']

export const SHRINE_DEFINITIONS: Readonly<Record<ShrineKind, ShrineDefinition>> = {
  frenzy: {
    kind: 'frenzy',
    name: 'Frenzy Shrine',
    zhName: '狂怒圣坛',
    colorHex: 0xff5238,
    cssColor: '#ff6e52',
    summary: '14秒内伤害 +45%、移速 +20%，并充能 +40% 终极技能',
  },
  protection: {
    kind: 'protection',
    name: 'Protection Shrine',
    zhName: '圣盾圣坛',
    colorHex: 0x4bb8ff,
    cssColor: '#66c7ff',
    summary: '获得 60% 最大生命圣光护盾，并立刻恢复 35% 生命',
  },
  haste: {
    kind: 'haste',
    name: 'Haste Shrine',
    zhName: '迅捷圣坛',
    colorHex: 0x4be396,
    cssColor: '#66f0aa',
    summary: '14秒内移速 +35%，并立即重置所有技能与闪避冷却',
  },
  greed: {
    kind: 'greed',
    name: 'Greed Shrine',
    zhName: '贪婪圣坛',
    colorHex: 0xffd452,
    cssColor: '#ffe078',
    summary: '立刻爆出圣所金币宝藏，并必定掉落稀有或传奇装备',
  },
}

export interface DungeonShrineState {
  id: string
  kind: ShrineKind
  x: number
  z: number
  consumed: boolean
}

export const SHRINE_INTERACT_RADIUS = 2.1

/**
 * Spawns 2 distinct random Diablo Immortal Runic Shrines in open dungeon alcoves:
 * one in Ashen Court and one in Warden Approach.
 */
export function createDungeonShrines(random: RandomSource): DungeonShrineState[] {
  const pool: ShrineKind[] = [...SHRINE_KINDS]
  const pick = (): ShrineKind => {
    const idx = Math.floor(random.next() * pool.length)
    return pool.splice(idx, 1)[0]
  }
  return [
    { id: 'shrine-court', kind: pick(), x: -4.2, z: 6.2, consumed: false },
    { id: 'shrine-approach', kind: pick(), x: 4.5, z: -3.2, consumed: false },
  ]
}

/** Checks if player walked within activation radius of any active shrine. */
export function findTriggeredShrine(
  shrines: readonly DungeonShrineState[],
  playerX: number,
  playerZ: number,
): DungeonShrineState | null {
  const r2 = SHRINE_INTERACT_RADIUS * SHRINE_INTERACT_RADIUS
  for (const shrine of shrines) {
    if (shrine.consumed) continue
    const dx = playerX - shrine.x
    const dz = playerZ - shrine.z
    if (dx * dx + dz * dz <= r2) return shrine
  }
  return null
}
