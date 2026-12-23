import type { EquipmentSlot, ItemInstance } from '../loot/items'
import { EQUIPMENT_SLOTS } from '../loot/items'
import { getLegendaryPowerForItem, LEGENDARY_POWERS } from '../loot/legendaryPowers'
import type { LegendaryPowerId } from '../loot/legendaryPowers'
import type { CharacterProfile } from '../profile/profile'

export interface EssenceLibraryState {
  extracted: Record<EquipmentSlot, LegendaryPowerId[]>
  inherited: Partial<Record<EquipmentSlot, LegendaryPowerId>>
}

export function createEmptyEssenceLibrary(): EssenceLibraryState {
  return {
    extracted: { weapon: [], armor: [], amulet: [] },
    inherited: {},
  }
}

export function ensureEssenceLibrary(profile: CharacterProfile): EssenceLibraryState {
  if (!profile.essenceLibrary) {
    profile.essenceLibrary = createEmptyEssenceLibrary()
  }
  const lib = profile.essenceLibrary
  for (const slot of EQUIPMENT_SLOTS) {
    if (!Array.isArray(lib.extracted[slot])) lib.extracted[slot] = []
  }
  if (!lib.inherited || typeof lib.inherited !== 'object') {
    lib.inherited = {}
  }
  return lib
}

export interface ExtractEssenceResult {
  ok: boolean
  reason?: 'not_found' | 'locked' | 'not_legendary' | 'already_extracted'
  powerId?: LegendaryPowerId
  slot?: EquipmentSlot
  bonusGold?: number
}

/**
 * Diablo Immortal Essence Transfer:
 * Permanently extracts a Legendary item's unique power into the hero's Essence Library,
 * consuming the donor item and awarding bonus gold.
 */
export function extractEssenceFromBagItem(
  profile: CharacterProfile,
  itemId: string,
): ExtractEssenceResult {
  const index = profile.inventory.items.findIndex((entry) => entry.id === itemId)
  if (index === -1) return { ok: false, reason: 'not_found' }
  const item = profile.inventory.items[index]
  if (item.locked) return { ok: false, reason: 'locked' }
  const powerId = getLegendaryPowerForItem(item)?.id ?? null
  if (!powerId) return { ok: false, reason: 'not_legendary' }

  const lib = ensureEssenceLibrary(profile)
  if (lib.extracted[item.slot].includes(powerId)) {
    return { ok: false, reason: 'already_extracted', powerId, slot: item.slot }
  }

  profile.inventory.items.splice(index, 1)
  lib.extracted[item.slot].push(powerId)
  const bonusGold = 65 + item.itemLevel * 12
  profile.gold += bonusGold
  return { ok: true, powerId, slot: item.slot, bonusGold }
}

/**
 * Inherit any unlocked Essence onto an equipment slot (or pass null to restore innate item power).
 */
export function inheritEssenceOnSlot(
  profile: CharacterProfile,
  slot: EquipmentSlot,
  powerId: LegendaryPowerId | null,
): boolean {
  const lib = ensureEssenceLibrary(profile)
  if (powerId === null) {
    delete lib.inherited[slot]
    return true
  }
  const def = LEGENDARY_POWERS[powerId]
  if (!def || def.slot !== slot) return false
  if (!lib.extracted[slot].includes(powerId)) return false
  lib.inherited[slot] = powerId
  return true
}

/**
 * Computes active Legendary Powers for a character combining equipped items
 * with any Essence Transfer overrides inherited onto equipped slots.
 */
export function resolveEffectiveLegendaryPowers(
  profile: Readonly<CharacterProfile>,
): Set<LegendaryPowerId> {
  const active = new Set<LegendaryPowerId>()
  const lib = profile.essenceLibrary
  for (const slot of EQUIPMENT_SLOTS) {
    const equipped: ItemInstance | null = profile.inventory.equipment[slot]
    if (!equipped) continue
    const inherited = lib?.inherited?.[slot]
    if (inherited && LEGENDARY_POWERS[inherited]?.slot === slot) {
      active.add(inherited)
      continue
    }
    const innate = getLegendaryPowerForItem(equipped)?.id ?? null
    if (innate) active.add(innate)
  }
  return active
}

export function getAllPowersForSlot(slot: EquipmentSlot): readonly LegendaryPowerId[] {
  return (Object.keys(LEGENDARY_POWERS) as LegendaryPowerId[]).filter(
    (id) => LEGENDARY_POWERS[id].slot === slot,
  )
}
