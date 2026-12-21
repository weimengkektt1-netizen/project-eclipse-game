import { EQUIPMENT_SLOTS } from './items'
import type { EquipmentSlot, ItemInstance } from './items'

export const INVENTORY_CAPACITY = 12

export interface InventoryState {
  items: ItemInstance[]
  equipment: Record<EquipmentSlot, ItemInstance | null>
}

export type InventoryFailure = 'full' | 'duplicate' | 'missing' | 'slotEmpty'

export type InventoryResult =
  | { ok: true; replaced?: ItemInstance | null }
  | { ok: false; reason: InventoryFailure }

export function createInventoryState(): InventoryState {
  return {
    items: [],
    equipment: { weapon: null, armor: null, amulet: null },
  }
}

export function hasItemId(inventory: Readonly<InventoryState>, id: string): boolean {
  if (inventory.items.some((item) => item.id === id)) return true
  return EQUIPMENT_SLOTS.some((slot) => inventory.equipment[slot]?.id === id)
}

export function isInventoryFull(inventory: Readonly<InventoryState>): boolean {
  return inventory.items.length >= INVENTORY_CAPACITY
}

export function addItem(inventory: InventoryState, item: ItemInstance): InventoryResult {
  if (hasItemId(inventory, item.id)) return { ok: false, reason: 'duplicate' }
  if (isInventoryFull(inventory)) return { ok: false, reason: 'full' }
  inventory.items.push(item)
  return { ok: true }
}

export function removeItem(inventory: InventoryState, id: string): ItemInstance | null {
  const index = inventory.items.findIndex((item) => item.id === id)
  if (index < 0) return null
  const [removed] = inventory.items.splice(index, 1)
  return removed
}

/** Equips a bag item. A previously equipped item takes the bag position, so capacity never blocks a swap. */
export function equipItem(inventory: InventoryState, id: string): InventoryResult {
  const index = inventory.items.findIndex((item) => item.id === id)
  if (index < 0) return { ok: false, reason: 'missing' }
  const item = inventory.items[index]
  const previous = inventory.equipment[item.slot]
  inventory.equipment[item.slot] = item
  if (previous) inventory.items.splice(index, 1, previous)
  else inventory.items.splice(index, 1)
  return { ok: true, replaced: previous }
}

export function unequipItem(inventory: InventoryState, slot: EquipmentSlot): InventoryResult {
  const item = inventory.equipment[slot]
  if (!item) return { ok: false, reason: 'slotEmpty' }
  if (isInventoryFull(inventory)) return { ok: false, reason: 'full' }
  inventory.equipment[slot] = null
  inventory.items.push(item)
  return { ok: true }
}

export function findItem(inventory: Readonly<InventoryState>, id: string): ItemInstance | null {
  const bagItem = inventory.items.find((item) => item.id === id)
  if (bagItem) return bagItem
  for (const slot of EQUIPMENT_SLOTS) {
    if (inventory.equipment[slot]?.id === id) return inventory.equipment[slot]
  }
  return null
}
