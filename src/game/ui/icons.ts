import type { EquipmentSlot } from '../loot/items'
import type { LegendaryGemId } from '../progression/gems'
import type { ClassSkillId } from '../simulation/classes'
import type { PlayerClassId } from '../simulation/types'

let uidCounter = 1
function uid(prefix: string): string {
  uidCounter += 1
  return `${prefix}_${uidCounter}`
}

function iconBox(body: string, size: number, cls = 'ui-icon'): string {
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`
}

/**
 * Rich, layered dark-fantasy hero portrait medallions for HUD, Hero Sheet, Class Select & Lobby.
 */
export function getHeroPortrait(classId: PlayerClassId, size = 56): string {
  const bgId = uid('pbg')
  const glowId = uid('pgl')
  switch (classId) {
    case 'barbarian':
      return `<svg class="hero-portrait-svg" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${bgId}" cx="50%" cy="38%" r="65%">
            <stop offset="0%" stop-color="#6e281d"/>
            <stop offset="60%" stop-color="#2b1314"/>
            <stop offset="100%" stop-color="#0d0e14"/>
          </radialGradient>
          <linearGradient id="${glowId}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#e8b878"/>
            <stop offset="100%" stop-color="#8c5425"/>
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="10" fill="url(#${bgId})"/>
        <path d="M12 60 C14 44 22 40 32 40 C42 40 50 44 52 60 Z" fill="#3a4c57" stroke="#c99252" stroke-width="1.6"/>
        <path d="M17 44 Q32 51 47 44 L44 37 Q32 43 20 37 Z" fill="#5e5148"/>
        <path d="M10 47 L22 39 L16 54 Z" fill="#b88147" stroke="#241b16" stroke-width="1.2"/>
        <path d="M54 47 L42 39 L48 54 Z" fill="#b88147" stroke="#241b16" stroke-width="1.2"/>
        <path d="M19 25 C12 20 10 11 16 6 C14 14 19 18 24 20 Z" fill="url(#${glowId})" stroke="#261810" stroke-width="1.2"/>
        <path d="M45 25 C52 20 54 11 48 6 C50 14 45 18 40 20 Z" fill="url(#${glowId})" stroke="#261810" stroke-width="1.2"/>
        <path d="M21 26 C21 15 43 15 43 26 L41 39 C37 43 27 43 23 39 Z" fill="#25303b" stroke="#859aa8" stroke-width="1.4"/>
        <path d="M22 25 H42 L39 29 H25 Z" fill="#c99252"/>
        <path d="M30 24 H34 V38 L32 41 L30 38 Z" fill="#d8a262"/>
        <path d="M24 31 L29 32 L28 34 L24 33 Z" fill="#7ef0e4"/>
        <path d="M40 31 L35 32 L36 34 L40 33 Z" fill="#7ef0e4"/>
        <polygon points="32,46 36,51 32,56 28,51" fill="#7ef0e4" stroke="#1e5c59" stroke-width="1.2"/>
        <rect x="1.5" y="1.5" width="61" height="61" rx="9" fill="none" stroke="rgba(226,178,108,0.55)" stroke-width="1.5"/>
      </svg>`

    case 'wizard':
      return `<svg class="hero-portrait-svg" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${bgId}" cx="50%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#30489e"/>
            <stop offset="58%" stop-color="#191642"/>
            <stop offset="100%" stop-color="#0b0c18"/>
          </radialGradient>
          <linearGradient id="${glowId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#5d52b8"/>
            <stop offset="100%" stop-color="#221d52"/>
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="10" fill="url(#${bgId})"/>
        <circle cx="14" cy="18" r="2.2" fill="#9ad0ff" opacity="0.85"/>
        <circle cx="51" cy="22" r="1.8" fill="#c3b4ff" opacity="0.8"/>
        <polygon points="52,36 55,41 52,46 49,41" fill="#7ec8ff"/>
        <polygon points="12,38 14.5,42 12,46 9.5,42" fill="#7ec8ff"/>
        <path d="M13 60 C16 44 23 41 32 41 C41 41 48 44 51 60 Z" fill="#2c2863" stroke="#dfb868" stroke-width="1.5"/>
        <path d="M27 42 H37 L35 60 H29 Z" fill="#dfb868"/>
        <path d="M22 28 C22 20 42 20 42 28 C42 38 38 43 32 43 C26 43 22 38 22 28 Z" fill="#171526"/>
        <ellipse cx="27.5" cy="33" rx="2.6" ry="1.5" fill="#8fd0ff"/>
        <ellipse cx="36.5" cy="33" rx="2.6" ry="1.5" fill="#8fd0ff"/>
        <ellipse cx="32" cy="25" rx="23" ry="5.5" fill="#1b173d" stroke="#dfb868" stroke-width="1.4"/>
        <path d="M18 24 L31 4 L44 24 Z" fill="url(#${glowId})" stroke="#dfb868" stroke-width="1.3"/>
        <path d="M20 23 Q32 27 44 23" fill="none" stroke="#f0ca75" stroke-width="2.4"/>
        <polygon points="32,46 36,51 32,56 28,51" fill="#9ad0ff" stroke="#2c5ec4" stroke-width="1.2"/>
        <rect x="1.5" y="1.5" width="61" height="61" rx="9" fill="none" stroke="rgba(138,186,255,0.58)" stroke-width="1.5"/>
      </svg>`

    case 'demonHunter':
      return `<svg class="hero-portrait-svg" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${bgId}" cx="50%" cy="40%" r="65%">
            <stop offset="0%" stop-color="#6b1f2e"/>
            <stop offset="58%" stop-color="#261119"/>
            <stop offset="100%" stop-color="#0d0e14"/>
          </radialGradient>
        </defs>
        <rect width="64" height="64" rx="10" fill="url(#${bgId})"/>
        <path d="M10 14 L26 30 M54 14 L38 30" stroke="#aeb8c4" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M13 60 C16 44 22 41 32 41 C42 41 48 44 51 60 Z" fill="#20222c" stroke="#9aa4b2" stroke-width="1.4"/>
        <path d="M16 43 Q32 52 48 43 L46 37 Q32 44 18 37 Z" fill="#8f2335" stroke="#42101a" stroke-width="1.2"/>
        <path d="M17 34 C17 16 24 8 32 8 C40 8 47 16 47 34 L43 41 L21 41 Z" fill="#222430" stroke="#7d8796" stroke-width="1.4"/>
        <path d="M22 33 C22 22 42 22 42 33 C40 39 24 39 22 33 Z" fill="#101118"/>
        <path d="M24 30 L30 32 L25 33.5 Z" fill="#ffbe59"/>
        <path d="M40 30 L34 32 L39 33.5 Z" fill="#ffbe59"/>
        <path d="M24 44 L40 58" stroke="#c2cbd6" stroke-width="2" opacity="0.8"/>
        <circle cx="30" cy="49" r="1.8" fill="#ffbe59"/>
        <circle cx="35" cy="53.5" r="1.8" fill="#ffbe59"/>
        <rect x="1.5" y="1.5" width="61" height="61" rx="9" fill="none" stroke="rgba(244,174,92,0.58)" stroke-width="1.5"/>
      </svg>`
  }
}

export function getClassIcon(classId: PlayerClassId, size = 18): string {
  switch (classId) {
    case 'barbarian':
      return iconBox(`
        <circle cx="24" cy="24" r="21" fill="#2d1715" stroke="#c99252" stroke-width="2"/>
        <path d="M13 35 L34 14" stroke="#c99252" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M25 10 C32 9 38 15 37 22 C31 20 27 16 25 10 Z" fill="#7ef0e4" stroke="#183f3d" stroke-width="1.5"/>
        <path d="M15 24 C11 20 11 14 16 11 C17 16 19 19 23 21 Z" fill="#d8a262"/>
      `, size)
    case 'wizard':
      return iconBox(`
        <circle cx="24" cy="24" r="21" fill="#18193d" stroke="#85b8ff" stroke-width="2"/>
        <path d="M24 7 L28.5 19.5 L41 24 L28.5 28.5 L24 41 L19.5 28.5 L7 24 L19.5 19.5 Z" fill="#8fd0ff" stroke="#3662c7" stroke-width="1.6"/>
        <circle cx="24" cy="24" r="4.5" fill="#ffffff"/>
      `, size)
    case 'demonHunter':
      return iconBox(`
        <circle cx="24" cy="24" r="21" fill="#2a131a" stroke="#f0a856" stroke-width="2"/>
        <path d="M10 24 H37" stroke="#ffbe59" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M24 10 C33 14 33 34 24 38" fill="none" stroke="#c6d0dc" stroke-width="3.2" stroke-linecap="round"/>
        <polygon points="40,24 31,18 33,24 31,30" fill="#ffbe59"/>
      `, size)
  }
}

export function getSlotIcon(slot: EquipmentSlot, size = 18): string {
  switch (slot) {
    case 'weapon':
      return iconBox(`
        <path d="M10 38 L15 33 M13 30 L18 35" stroke="#d8a262" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M16 32 L36 10 L39 13 L21 35 Z" fill="#b8c4d1" stroke="#364250" stroke-width="1.5"/>
        <path d="M18 30 L36 12" stroke="#ffffff" stroke-width="1.6" opacity="0.8"/>
      `, size)
    case 'armor':
      return iconBox(`
        <path d="M24 7 L39 13 V25 C39 34 32 40 24 43 C16 40 9 34 9 25 V13 Z" fill="#3a4c5e" stroke="#dfb868" stroke-width="2.4"/>
        <path d="M24 12 V38 M15 21 H33" stroke="#dfb868" stroke-width="2" opacity="0.75"/>
      `, size)
    case 'amulet':
      return iconBox(`
        <path d="M14 9 Q24 22 34 9" fill="none" stroke="#dfb868" stroke-width="2.6" stroke-linecap="round"/>
        <polygon points="24,18 35,29 24,41 13,29" fill="#ff9442" stroke="#f6d482" stroke-width="2.2"/>
        <polygon points="24,22 30,29 24,35 18,29" fill="#ffd98a"/>
      `, size)
  }
}

/**
 * Multi-tone illustrated RPG Skill Medallion Icons for Desktop Bar, Touch Buttons & Skills Showcase.
 */
export function getSkillIcon(skillId: ClassSkillId | 'basic' | 'dodge' | 'ultimate', size = 24): string {
  const g = uid('sk')
  switch (skillId) {
    case 'sunderCleave':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#8c2618"/><stop offset="100%" stop-color="#1b0d10"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#e08946" stroke-width="2"/>
        <path d="M9 34 C15 16 28 11 40 13 C31 18 22 26 17 37 Z" fill="#ff6f38"/>
        <path d="M12 31 C18 18 29 14 39 15" fill="none" stroke="#ffe18c" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M15 37 L35 17" stroke="#d8e0e8" stroke-width="3" stroke-linecap="round"/>
      `, size)
    case 'ironRoar':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#9e4d18"/><stop offset="100%" stop-color="#1c110d"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#f0ad4e" stroke-width="2"/>
        <circle cx="24" cy="24" r="7" fill="#ffd466"/>
        <circle cx="24" cy="24" r="13" fill="none" stroke="#ff8d38" stroke-width="2.8" stroke-dasharray="10 5"/>
        <circle cx="24" cy="24" r="18" fill="none" stroke="#ffe29a" stroke-width="1.8" opacity="0.75"/>
      `, size)
    case 'ruinSlam':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="60%" r="55%"><stop offset="0%" stop-color="#a8321b"/><stop offset="100%" stop-color="#180d10"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#e86f38" stroke-width="2"/>
        <path d="M24 8 V27" stroke="#d8a262" stroke-width="4" stroke-linecap="round"/>
        <rect x="14" y="14" width="20" height="10" rx="2" fill="#465260" stroke="#f0b65c" stroke-width="1.8"/>
        <path d="M7 35 L16 30 L24 38 L32 30 L41 35" fill="none" stroke="#ff9a3c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      `, size)
    case 'bloodWard':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="45%" r="55%"><stop offset="0%" stop-color="#8c1c2e"/><stop offset="100%" stop-color="#1a0c12"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#f06878" stroke-width="2"/>
        <path d="M24 9 L38 15 V25 C38 33 32 38 24 41 C16 38 10 33 10 25 V15 Z" fill="#5e1624" stroke="#f2c478" stroke-width="2.2"/>
        <path d="M24 17 V31 M17 24 H31" stroke="#ff828e" stroke-width="4" stroke-linecap="round"/>
      `, size)
    case 'eclipseNova':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#5d38c4"/><stop offset="100%" stop-color="#110e29"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#9e82ff" stroke-width="2"/>
        <circle cx="24" cy="24" r="14" fill="none" stroke="#7cb8ff" stroke-width="2.2" opacity="0.8"/>
        <path d="M24 7 L28 19 L41 24 L28 29 L24 41 L20 29 L7 24 L20 19 Z" fill="#b49cff"/>
        <circle cx="24" cy="24" r="5" fill="#ffffff"/>
      `, size)
    case 'frostRing':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#1c6e9e"/><stop offset="100%" stop-color="#0d1b2e"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#7ce0ff" stroke-width="2"/>
        <path d="M24 8 V40 M10 16 L38 32 M38 16 L10 32" stroke="#a6edff" stroke-width="3" stroke-linecap="round"/>
        <polygon points="24,15 32,24 24,33 16,24" fill="#e6fbff" stroke="#3ba8e0" stroke-width="1.8"/>
      `, size)
    case 'starlightLance':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#2255b8"/><stop offset="100%" stop-color="#0e142b"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#85c4ff" stroke-width="2"/>
        <path d="M9 39 L38 10" stroke="#78c4ff" stroke-width="6" stroke-linecap="round" opacity="0.5"/>
        <path d="M9 39 L38 10" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
        <polygon points="40,8 27,12 36,21" fill="#bfe6ff"/>
      `, size)
    case 'aetherWard':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="45%" r="55%"><stop offset="0%" stop-color="#2864b8"/><stop offset="100%" stop-color="#0e1830"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#78d4ff" stroke-width="2"/>
        <polygon points="24,8 38,16 38,32 24,40 10,32 10,16" fill="#234f8c" stroke="#8fe3ff" stroke-width="2.4"/>
        <polygon points="24,15 31,24 24,33 17,24" fill="#c7f2ff"/>
      `, size)
    case 'piercingVolley':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#8c4e18"/><stop offset="100%" stop-color="#1c120d"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#f2b252" stroke-width="2"/>
        <path d="M9 33 L37 13 M9 24 H39 M9 15 L37 35" stroke="#ffd26a" stroke-width="2.8" stroke-linecap="round"/>
        <polygon points="41,24 34,20 35,24 34,28" fill="#ffffff"/>
      `, size)
    case 'caltropSnare':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#5c2838"/><stop offset="100%" stop-color="#180e16"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#d97a8c" stroke-width="2"/>
        <polygon points="24,9 28,20 39,20 30,27 34,38 24,31 14,38 18,27 9,20 20,20" fill="#c6d0dc" stroke="#ff9c54" stroke-width="1.6"/>
        <circle cx="24" cy="24" r="3.5" fill="#ff7452"/>
      `, size)
    case 'duskSnipe':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#8a2634"/><stop offset="100%" stop-color="#1a0d12"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#ff9c54" stroke-width="2"/>
        <circle cx="24" cy="24" r="13" fill="none" stroke="#ff7c66" stroke-width="2.2"/>
        <path d="M24 7 V15 M24 33 V41 M7 24 H15 M33 24 H41" stroke="#ffd070" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="24" cy="24" r="4" fill="#ffd970"/>
      `, size)
    case 'shadowSurge':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#5d2578"/><stop offset="100%" stop-color="#150d21"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#d98aff" stroke-width="2"/>
        <polygon points="27,7 12,26 22,26 19,41 36,21 25,21" fill="#ffd466" stroke="#c870ff" stroke-width="1.6"/>
      `, size)
    case 'ultimate':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="45%" r="58%"><stop offset="0%" stop-color="#d97218"/><stop offset="55%" stop-color="#6b1d14"/><stop offset="100%" stop-color="#1c0b0c"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#ffd966" stroke-width="2.4"/>
        <path d="M8 31 L14 14 L24 22 L34 14 L40 31 L24 39 Z" fill="#ffbe42" stroke="#fff0b3" stroke-width="1.8" stroke-linejoin="round"/>
        <polygon points="24,10 27,18 24,25 21,18" fill="#ffffff"/>
      `, size)
    case 'dodge':
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#225e78"/><stop offset="100%" stop-color="#0d1822"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#7ce0d4" stroke-width="2"/>
        <path d="M9 17 H21 M7 24 H28 M9 31 H21" stroke="#7ce0d4" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M25 14 L38 24 L25 34" fill="none" stroke="#e4fffa" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
      `, size)
    default:
      return iconBox(`
        <defs><radialGradient id="${g}" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#7a4c28"/><stop offset="100%" stop-color="#1a1310"/></radialGradient></defs>
        <rect x="2" y="2" width="44" height="44" rx="8" fill="url(#${g})" stroke="#e5b870" stroke-width="2"/>
        <path d="M12 36 L35 13" stroke="#f0f4f8" stroke-width="4" stroke-linecap="round"/>
        <path d="M16 25 L23 32" stroke="#dfb868" stroke-width="3.2" stroke-linecap="round"/>
      `, size)
  }
}

export function getGemIcon(gemId: LegendaryGemId, size = 28): string {
  const g = uid('gem')
  const palette: Readonly<Record<LegendaryGemId, [string, string, string]>> = {
    bloodJade: ['#125c39', '#3fd488', '#baffdc'],
    lightningCore: ['#16498c', '#5cb8ff', '#e0f6ff'],
    seepingFang: ['#3c6914', '#a6e048', '#ecffb0'],
    phoenixAshes: ['#8c2b12', '#ff8a3d', '#ffe2ad'],
  }
  const [dark, mid, light] = palette[gemId]
  return iconBox(`
    <defs><radialGradient id="${g}" cx="38%" cy="32%" r="65%"><stop offset="0%" stop-color="${light}"/><stop offset="55%" stop-color="${mid}"/><stop offset="100%" stop-color="${dark}"/></radialGradient></defs>
    <polygon points="24,4 40,15 35,38 24,45 13,38 8,15" fill="url(#${g})" stroke="${light}" stroke-width="2"/>
    <polygon points="24,10 34,18 30,33 24,38 18,33 14,18" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.3"/>
    <polygon points="24,12 28,20 24,28 20,20" fill="#ffffff" opacity="0.65"/>
  `, size)
}

export function getUiIcon(
  kind: 'fullscreen' | 'exitFullscreen' | 'gold' | 'power' | 'offense' | 'defense' | 'utility' | 'flask',
  size = 16,
): string {
  switch (kind) {
    case 'fullscreen':
      return iconBox('<path d="M8 18V8h10M40 18V8H30M8 30v10h10M40 30v10H30" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>', size)
    case 'exitFullscreen':
      return iconBox('<path d="M18 8v10H8M30 8v10h10M18 40V30H8M30 40V30h10" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>', size)
    case 'gold':
      return iconBox('<circle cx="24" cy="24" r="18" fill="#d99a26" stroke="#ffe18c" stroke-width="3"/><circle cx="24" cy="24" r="11" fill="#f5c64c"/><path d="M24 16v16" stroke="#8a560e" stroke-width="2.6" stroke-linecap="round"/>', size)
    case 'power':
      return iconBox('<polygon points="27,5 10,27 22,27 19,43 38,21 25,21" fill="#ffd466" stroke="#b86c16" stroke-width="2"/>', size)
    case 'offense':
      return iconBox('<path d="M11 37 L36 12" stroke="#ff7c61" stroke-width="4.2" stroke-linecap="round"/><path d="M17 25 L23 31" stroke="#ffd27d" stroke-width="3.4" stroke-linecap="round"/>', size)
    case 'defense':
      return iconBox('<path d="M24 7 L39 13 V25 C39 34 32 40 24 43 C16 40 9 34 9 25 V13 Z" fill="#2c7a56" stroke="#7ef0b5" stroke-width="2.6"/>', size)
    case 'utility':
      return iconBox('<circle cx="24" cy="24" r="16" fill="#1e3c6b" stroke="#85c4ff" stroke-width="2.8"/><path d="M24 14 V24 L31 29" fill="none" stroke="#d4eeff" stroke-width="3.2" stroke-linecap="round"/>', size)
    case 'flask':
      return iconBox(`
        <rect x="19" y="6" width="10" height="5" rx="1.5" fill="#d8a262"/>
        <path d="M20 11 V18 L11 33 C9 37 12 42 17 42 H31 C36 42 39 37 37 33 L28 18 V11 Z" fill="#b81f32" stroke="#f2b8a2" stroke-width="2.2"/>
        <path d="M14 33 C17 30 31 30 34 33 C36 37 34 40 30 40 H18 C14 40 12 37 14 33 Z" fill="#ff4757"/>
        <circle cx="19" cy="31" r="2.2" fill="#ffd4d8" opacity="0.85"/>
      `, size)
  }
}
