import { getPlayerEntity } from '../simulation/gameState'
import type { EntityId, GameState, HostileEntityState } from '../simulation/types'
import { addItem } from '../loot/inventory'
import type { ItemInstance } from '../loot/items'
import { rollItem, rollLoot } from '../loot/lootTable'
import type { LootSource } from '../loot/lootTable'
import type { RandomSource } from '../loot/random'
import { XP_REWARDS, grantXp } from './progression'
import { allocateItemId } from '../profile/profile'
import type { CharacterProfile } from '../profile/profile'

export const PICKUP_RADIUS = 1.05
export const LOOT_MAGNET_RADIUS = 3.6
const LOOT_MAGNET_SPEED = 7.2
const DROP_SCATTER_RADIUS = 0.75

export interface WorldDrop {
  id: number
  item: ItemInstance
  x: number
  z: number
  /** True while the player stands on it with a full bag; prevents repeated notifications. */
  blocked: boolean
}

export interface RewardState {
  rewardedEntityIds: Set<EntityId>
  drops: WorldDrop[]
  nextDropId: number
}

export const GOLD_REWARDS: Readonly<Record<LootSource, number>> = {
  ashenReaver: 12,
  ashenReaverElite: 38,
  ashenWarden: 120,
}

export type RewardEvent =
  | { type: 'xpGained'; source: LootSource; entityType?: string; amount: number; x: number; z: number }
  | { type: 'goldGained'; source: LootSource; amount: number }
  | { type: 'levelUp'; level: number; previousLevel: number }
  | { type: 'lootDropped'; drop: WorldDrop }
  | { type: 'itemPickedUp'; item: ItemInstance; dropId: number }
  | { type: 'inventoryFull'; item: ItemInstance; dropId: number }

export function createRewardState(): RewardState {
  return { rewardedEntityIds: new Set(), drops: [], nextDropId: 1 }
}

export function resetRewardState(state: RewardState): void {
  state.rewardedEntityIds.clear()
  state.drops.length = 0
}

export function getRewardSource(entity: HostileEntityState): LootSource {
  // All route bosses share the existing boss reward and bounty key in saved profiles.
  if (entity.kind === 'boss') return 'ashenWarden'
  return entity.enemyType === 'ashenReaverElite' ? 'ashenReaverElite' : 'ashenReaver'
}

export interface RewardModifiers {
  xpMultiplier?: number
  goldMultiplier?: number
  bonusItemLevel?: number
  fixedZoneLevel?: number
  bossGuaranteedRares?: number
  bossGuaranteedLegendaries?: number
  legendaryBonusChance?: number
}

/**
 * Grants XP and rolls loot exactly once for each defeated hostile, then resolves pickups.
 * Runs in the simulation step; never touches storage, DOM, or Three.js.
 */
export function updateRewards(
  game: GameState,
  rewards: RewardState,
  profile: CharacterProfile,
  random: RandomSource,
  emit: (event: RewardEvent) => void,
  modifiers: RewardModifiers = {},
  deltaSeconds = 0,
): void {
  for (const entity of game.entities.values()) {
    if (entity.kind === 'player' || !entity.components.health.isDead) continue
    if (rewards.rewardedEntityIds.has(entity.id)) continue
    rewards.rewardedEntityIds.add(entity.id)
    grantEntityRewards(entity, rewards, profile, random, emit, modifiers)
  }

  const player = getPlayerEntity(game)
  if (player.components.health.isDead || game.mode !== 'playing') return
  const position = player.components.transform.position
  const reach = PICKUP_RADIUS + player.components.collider.radius
  const hasBagSpace = profile.inventory.items.length < 12
  for (let index = rewards.drops.length - 1; index >= 0; index -= 1) {
    const drop = rewards.drops[index]
    const dx = position.x - drop.x
    const dz = position.z - drop.z
    const distSq = dx * dx + dz * dz
    // Smooth Diablo Immortal Loot Magnet suction when hero walks nearby with bag space
    if (
      deltaSeconds > 0
      && hasBagSpace
      && !drop.blocked
      && distSq > reach * reach
      && distSq <= LOOT_MAGNET_RADIUS * LOOT_MAGNET_RADIUS
    ) {
      const dist = Math.sqrt(distSq)
      const step = Math.min(dist, LOOT_MAGNET_SPEED * deltaSeconds)
      drop.x += (dx / dist) * step
      drop.z += (dz / dist) * step
    }
    const inRange = (drop.x - position.x) ** 2 + (drop.z - position.z) ** 2 <= reach * reach
    if (!inRange) {
      drop.blocked = false
      continue
    }
    const result = addItem(profile.inventory, drop.item)
    if (result.ok) {
      rewards.drops.splice(index, 1)
      emit({ type: 'itemPickedUp', item: drop.item, dropId: drop.id })
    } else if (!drop.blocked) {
      drop.blocked = true
      emit({ type: 'inventoryFull', item: drop.item, dropId: drop.id })
    }
  }
}

export function spawnDrop(
  rewards: RewardState,
  item: ItemInstance,
  x: number,
  z: number,
): WorldDrop {
  const drop: WorldDrop = { id: rewards.nextDropId, item, x, z, blocked: false }
  rewards.nextDropId += 1
  rewards.drops.push(drop)
  return drop
}

function grantEntityRewards(
  entity: HostileEntityState,
  rewards: RewardState,
  profile: CharacterProfile,
  random: RandomSource,
  emit: (event: RewardEvent) => void,
  modifiers: RewardModifiers,
): void {
  const source = getRewardSource(entity)
  const position = entity.components.transform.position
  const itemLevel = Math.max(
    profile.progression.level + (modifiers.bonusItemLevel ?? 0),
    modifiers.fixedZoneLevel ?? 1,
  )
  const xpAmount = Math.round(XP_REWARDS[source] * (modifiers.xpMultiplier ?? 1))
  const xp = grantXp(profile.progression, xpAmount)
  const entityType = entity.kind === 'boss' ? entity.bossType : entity.enemyType
  emit({ type: 'xpGained', source, entityType, amount: xp.granted, x: position.x, z: position.z })
  const goldMult = modifiers.goldMultiplier ?? modifiers.xpMultiplier ?? 1
  const goldAmount = Math.round(GOLD_REWARDS[source] * goldMult)
  profile.gold += goldAmount
  emit({ type: 'goldGained', source, amount: goldAmount })
  if (xp.levelsGained > 0) {
    emit({ type: 'levelUp', level: xp.level, previousLevel: xp.previousLevel })
  }

  const legendaryBonus = modifiers.legendaryBonusChance ?? 0
  const guaranteedLegendaries = modifiers.bossGuaranteedLegendaries ?? 0
  let items: ItemInstance[]
  if (source === 'ashenWarden' && guaranteedLegendaries > 0) {
    items = [
      rollItem('legendary', itemLevel, random, () => allocateItemId(profile)),
      rollItem(
        legendaryBonus > 0 && random.next() < legendaryBonus ? 'legendary' : 'rare',
        itemLevel,
        random,
        () => allocateItemId(profile),
      ),
    ]
  } else if (source === 'ashenWarden' && (modifiers.bossGuaranteedRares ?? 1) >= 2) {
    items = [
      rollItem('rare', itemLevel, random, () => allocateItemId(profile)),
      rollItem(
        legendaryBonus > 0 && random.next() < legendaryBonus ? 'legendary' : 'rare',
        itemLevel,
        random,
        () => allocateItemId(profile),
      ),
    ]
  } else {
    items = rollLoot(source, itemLevel, random, () => allocateItemId(profile), legendaryBonus)
  }
  const startAngle = random.next() * Math.PI * 2
  items.forEach((item, index) => {
    const angle = startAngle + (index * Math.PI * 2) / Math.max(1, items.length)
    const radius = items.length > 1 ? DROP_SCATTER_RADIUS : 0.35
    const drop = spawnDrop(
      rewards,
      item,
      position.x + Math.sin(angle) * radius,
      position.z + Math.cos(angle) * radius,
    )
    emit({ type: 'lootDropped', drop })
  })
}
