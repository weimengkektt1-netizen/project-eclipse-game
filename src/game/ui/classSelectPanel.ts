import { CLASS_DEFINITIONS, PLAYER_CLASS_IDS } from '../simulation/classes'
import type { PlayerClassId } from '../simulation/types'
import type { RosterState } from '../profile/profile'
import { getHeroPortrait } from './icons'

export interface ClassSelectCallbacks {
  onSelectClass(classId: PlayerClassId): void
  onOpenChange(open: boolean): void
}

export interface ClassSelectPanel {
  readonly isOpen: boolean
  open(): void
  close(): void
  toggle(): void
  render(roster: Readonly<RosterState>): void
  dispose(): void
}

export function createClassSelectPanel(
  container: HTMLElement,
  callbacks: ClassSelectCallbacks,
): ClassSelectPanel {
  const overlay = document.createElement('div')
  overlay.className = 'class-select-overlay'
  overlay.hidden = true
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-labelledby', 'class-select-title')
  overlay.innerHTML = `
    <section class="class-select-panel">
      <header class="class-select-header">
        <div>
          <h2 id="class-select-title">SELECT HERO</h2>
          <span class="class-select-subtitle">EACH CLASS KEEPS ITS OWN LEVEL, GEAR, AND SAVED PROGRESS</span>
        </div>
        <button class="inventory-close" type="button" data-close aria-label="Close class select">✕ <kbd>C</kbd></button>
      </header>
      <div class="class-cards" data-cards></div>
    </section>
  `
  container.append(overlay)

  const cardsRoot = overlay.querySelector<HTMLElement>('[data-cards]')
  const closeButton = overlay.querySelector<HTMLButtonElement>('[data-close]')
  if (!cardsRoot || !closeButton) {
    throw new Error('Class select panel is missing required elements.')
  }

  let isOpen = false
  let lastRoster: Readonly<RosterState> | null = null

  const setOpen = (open: boolean): void => {
    if (open === isOpen) return
    isOpen = open
    overlay.hidden = !open
    if (open && lastRoster) render(lastRoster)
    callbacks.onOpenChange(open)
    if (open) closeButton.focus({ preventScroll: true })
  }

  const handleClick = (event: MouseEvent): void => {
    if (event.target === overlay) {
      setOpen(false)
      return
    }
    const button = event.target instanceof Element
      ? event.target.closest<HTMLButtonElement>('[data-select-class]')
      : null
    if (!button || button.disabled) return
    const classId = button.dataset.selectClass as PlayerClassId
    callbacks.onSelectClass(classId)
    setOpen(false)
  }

  const handleClose = (): void => setOpen(false)
  overlay.addEventListener('click', handleClick)
  closeButton.addEventListener('click', handleClose)

  function render(roster: Readonly<RosterState>): void {
    lastRoster = roster
    if (!isOpen) return

    cardsRoot!.replaceChildren(...PLAYER_CLASS_IDS.map((classId) => {
      const def = CLASS_DEFINITIONS[classId]
      const char = roster.characters[classId]
      const isSelected = roster.selectedClass === classId
      const card = document.createElement('article')
      card.className = 'class-card'
      card.dataset.classId = classId
      card.classList.toggle('is-selected', isSelected)
      card.innerHTML = `
        <div class="class-card-hero-head">
          <div class="class-card-portrait">${getHeroPortrait(classId, 52)}</div>
          <div class="class-card-head-meta">
            <div class="class-card-top">
              <span class="class-card-role">${def.role}</span>
              <span class="class-card-level">LVL ${char.progression.level}</span>
            </div>
            <h3>${def.name.toUpperCase()}</h3>
          </div>
        </div>
        <dl class="class-card-metrics">
          <div><dt>VITALITY</dt><dd>${def.health.maximum}</dd></div>
          <div><dt>RESOURCE</dt><dd>${def.resource.label}</dd></div>
          <div><dt>SPEED</dt><dd>${def.movementSpeed.toFixed(2)}</dd></div>
          <div><dt>CLEARS</dt><dd>${char.dungeon.clears}</dd></div>
        </dl>
        <div class="class-card-kit">
          <div><strong>BASIC · ${def.basicAttackName}</strong><span>${def.basicAttackSummary}</span></div>
          <div><strong>[1] ${def.skills.skill1.name}</strong><span>${def.skills.skill1.description} (${def.skills.skill1.cost} ${def.resource.label})</span></div>
          <div><strong>[2] ${def.skills.skill2.name}</strong><span>${def.skills.skill2.description}</span></div>
          <div><strong>[3] ${def.skills.skill3.name} · [4] ${def.skills.skill4.name}</strong><span>${def.skills.skill3.shortLabel} (${def.skills.skill3.cost}) / ${def.skills.skill4.shortLabel} (${def.skills.skill4.cost})</span></div>
        </div>
        <button class="inventory-button class-select-cta" type="button" data-select-class="${classId}" ${isSelected ? 'disabled' : ''}>
          ${isSelected ? 'ACTIVE HERO' : `PLAY ${def.name.toUpperCase()}`}
        </button>
      `
      return card
    }))
  }

  return {
    get isOpen() {
      return isOpen
    },
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => setOpen(!isOpen),
    render,
    dispose() {
      overlay.removeEventListener('click', handleClick)
      closeButton.removeEventListener('click', handleClose)
      overlay.remove()
    },
  }
}
