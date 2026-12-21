import type { EquipmentSlot } from '../loot/items'
import type { ClassSkillId } from '../simulation/classes'
import type { PlayerClassId } from '../simulation/types'

function svg(paths: string, size = 16): string {
  return `<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
}

export function getClassIcon(classId: PlayerClassId, size = 16): string {
  switch (classId) {
    case 'barbarian':
      return svg('<path d="M5 19L19 5"/><path d="M14 4c3 0 6 3 6 6-3 0-6-3-6-6Z"/><path d="M9 15l-4 4"/><path d="M10 10L6 6"/>', size)
    case 'wizard':
      return svg('<path d="M12 2l2.6 6.4L21 11l-6.4 2.6L12 20l-2.6-6.4L3 11l6.4-2.6Z"/>', size)
    case 'demonHunter':
      return svg('<path d="M4 12h16"/><path d="M13 5c3.5 2 3.5 12 0 14"/><path d="M17 9l3 3-3 3"/>', size)
  }
}

export function getSlotIcon(slot: EquipmentSlot, size = 16): string {
  switch (slot) {
    case 'weapon':
      return svg('<path d="M14.5 4.5L19.5 9.5L9.5 19.5H4.5V14.5L14.5 4.5Z"/><path d="M12 7l5 5"/>', size)
    case 'armor':
      return svg('<path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3Z"/>', size)
    case 'amulet':
      return svg('<circle cx="12" cy="14" r="5"/><path d="M8 5l4 4 4-4"/><path d="M12 11v6"/>', size)
  }
}

export function getSkillIcon(skillId: ClassSkillId | 'basic' | 'dodge' | 'ultimate', size = 16): string {
  switch (skillId) {
    case 'sunderCleave':
      return svg('<path d="M4 17c4-7 10-10 16-9"/><path d="M14 5l6 3-3 6"/><path d="M6 20c3-4 7-6 12-6"/>', size)
    case 'ironRoar':
      return svg('<path d="M4 12h3l5-5v10l-5-5H4Z"/><path d="M16 8a5 5 0 0 1 0 8"/><path d="M19 5a9 9 0 0 1 0 14"/>', size)
    case 'ruinSlam':
      return svg('<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 19h16"/>', size)
    case 'bloodWard':
    case 'aetherWard':
      return svg('<path d="M12 3l7 3v5c0 4.6-3 8-7 10-4-2-7-5.4-7-10V6l7-3Z"/><path d="M12 8v6"/><path d="M9 11h6"/>', size)
    case 'eclipseNova':
      return svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2L19 19M19 5l-2.8 2.8M7.8 16.2L5 19"/>', size)
    case 'frostRing':
      return svg('<path d="M12 2v20M4.9 6.5l14.2 11M19.1 6.5L4.9 17.5"/><circle cx="12" cy="12" r="3"/>', size)
    case 'starlightLance':
    case 'duskSnipe':
      return svg('<path d="M3 21L21 3"/><path d="M14 3h7v7"/><path d="M7 13l4 4"/>', size)
    case 'piercingVolley':
      return svg('<path d="M4 18L19 6"/><path d="M4 12h15"/><path d="M4 6l15 12"/>', size)
    case 'caltropSnare':
      return svg('<path d="M12 3l3 7h6l-5 4 2 7-6-4-6 4 2-7-5-4h6Z"/>', size)
    case 'shadowSurge':
      return svg('<path d="M13 2L4 14h7l-1 8 9-12h-7Z"/>', size)
    case 'ultimate':
      return svg('<path d="M12 2l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-1.5Z"/>', size)
    case 'dodge':
      return svg('<path d="M4 12h12"/><path d="M12 6l6 6-6 6"/><path d="M4 7h5M4 17h5"/>', size)
    default:
      return svg('<path d="M14.5 4.5L19.5 9.5L9.5 19.5H4.5V14.5L14.5 4.5Z"/>', size)
  }
}

export function getUiIcon(
  kind: 'fullscreen' | 'exitFullscreen' | 'gold' | 'power' | 'offense' | 'defense' | 'utility' | 'flask',
  size = 15,
): string {
  switch (kind) {
    case 'fullscreen':
      return svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', size)
    case 'exitFullscreen':
      return svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>', size)
    case 'gold':
      return svg('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10.5c0-1 1.1-1.5 2.5-1.5s2.5.5 2.5 1.5-1 1.5-2.5 1.5-2.5.5-2.5 1.5 1.1 1.5 2.5 1.5 2.5-.5 2.5-1.5"/>', size)
    case 'power':
      return svg('<path d="M13 2L3 14h8l-1 8 11-12h-8Z"/>', size)
    case 'offense':
      return svg('<path d="M14.5 4.5L19.5 9.5L9.5 19.5H4.5V14.5L14.5 4.5Z"/>', size)
    case 'defense':
      return svg('<path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3Z"/>', size)
    case 'utility':
      return svg('<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 3"/>', size)
    case 'flask':
      return svg('<path d="M9 3h6M10 3v5l-5 9a2 2 0 0 0 1.7 3h10.6A2 2 0 0 0 19 17l-5-9V3"/>', size)
  }
}
