import type { LootSource } from '../loot/lootTable'

export type BountyId = 'slayHostiles' | 'slayElites' | 'slayBoss'

export interface BountyEntry {
  id: BountyId
  title: string
  zhTitle: string
  target: number
  progress: number
  rewardXp: number
  rewardGold: number
  grantsGem: boolean
  claimed: boolean
}

export interface BountyBoardState {
  cycle: number
  entries: BountyEntry[]
}

export function createBountyBoard(cycle = 1): BountyBoardState {
  const scale = 1 + (Math.max(1, cycle) - 1) * 0.2
  return {
    cycle: Math.max(1, cycle),
    entries: [
      {
        id: 'slayHostiles',
        title: 'Sanctum Purge',
        zhTitle: '清剿圣所 · 击杀 6 名敌人',
        target: 6,
        progress: 0,
        rewardXp: Math.round(120 * scale),
        rewardGold: Math.round(90 * scale),
        grantsGem: false,
        claimed: false,
      },
      {
        id: 'slayElites',
        title: 'Elite Hunter',
        zhTitle: '精英猎手 · 击杀 2 名精英',
        target: 2,
        progress: 0,
        rewardXp: Math.round(180 * scale),
        rewardGold: Math.round(140 * scale),
        grantsGem: false,
        claimed: false,
      },
      {
        id: 'slayBoss',
        title: 'Warden Vanquisher',
        zhTitle: '讨伐首领 · 击败 1 名地牢 Boss',
        target: 1,
        progress: 0,
        rewardXp: Math.round(260 * scale),
        rewardGold: Math.round(210 * scale),
        grantsGem: true,
        claimed: false,
      },
    ],
  }
}

/** Records a hostile kill on active bounties; returns titles of newly completed bounties. */
export function recordBountyKill(board: BountyBoardState, source: LootSource): BountyEntry[] {
  const newlyCompleted: BountyEntry[] = []
  for (const entry of board.entries) {
    if (entry.claimed || entry.progress >= entry.target) continue
    const matches = entry.id === 'slayHostiles'
      || (entry.id === 'slayElites' && source === 'ashenReaverElite')
      || (entry.id === 'slayBoss' && source === 'ashenWarden')
    if (!matches) continue
    entry.progress = Math.min(entry.target, entry.progress + 1)
    if (entry.progress >= entry.target) newlyCompleted.push(entry)
  }
  return newlyCompleted
}

export function countClaimableBounties(board?: Readonly<BountyBoardState>): number {
  if (!board) return 0
  return board.entries.filter((e) => !e.claimed && e.progress >= e.target).length
}

export function claimBounty(
  board: BountyBoardState,
  bountyId: BountyId,
): { ok: true; entry: BountyEntry; cycleRefreshed: boolean } | { ok: false; reason: 'invalid' | 'incomplete' | 'claimed' } {
  const entry = board.entries.find((e) => e.id === bountyId)
  if (!entry) return { ok: false, reason: 'invalid' }
  if (entry.claimed) return { ok: false, reason: 'claimed' }
  if (entry.progress < entry.target) return { ok: false, reason: 'incomplete' }

  entry.claimed = true
  const snapshot: BountyEntry = { ...entry }
  const allClaimed = board.entries.every((e) => e.claimed)
  if (allClaimed) {
    const next = createBountyBoard(board.cycle + 1)
    board.cycle = next.cycle
    board.entries = next.entries
  }
  return { ok: true, entry: snapshot, cycleRefreshed: allClaimed }
}
