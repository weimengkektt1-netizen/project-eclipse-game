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

const CLASS_ZH: Readonly<Record<PlayerClassId, string>> = {
  barbarian: '古神剑尊',
  wizard: '禁幡仙尊',
  demonHunter: '血煞修罗',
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
    <section class="class-select-panel diablo-ornate">
      <header class="class-select-header">
        <div>
          <h2 id="class-select-title">选择英雄职业</h2>
          <span class="class-select-subtitle">三大职业各自独立保存等级、神装、天赋与传奇宝石进度</span>
        </div>
        <button class="inventory-close" type="button" data-close aria-label="关闭职业选择">✕ <kbd>C</kbd></button>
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
          <div class="class-card-portrait">${getHeroPortrait(classId, 58)}</div>
          <div class="class-card-head-meta">
            <div class="class-card-top">
              <span class="class-card-role">${def.role}</span>
              <span class="class-card-level">Lv.${char.progression.level}</span>
            </div>
            <h3>${CLASS_ZH[classId]}</h3>
          </div>
        </div>
        <dl class="class-card-metrics">
          <div><dt>基础生命</dt><dd>${def.health.maximum}</dd></div>
          <div><dt>能量体系</dt><dd>${def.resource.label}</dd></div>
          <div><dt>移速</dt><dd>${def.movementSpeed.toFixed(2)}</dd></div>
          <div><dt>通关次数</dt><dd>${char.dungeon.clears}</dd></div>
        </dl>
        <div class="class-card-kit">
          <div><strong>普攻 · ${def.basicAttackName}</strong><span>${def.basicAttackSummary}</span></div>
          <div><strong>[1] ${def.skills.skill1.name}</strong><span>${def.skills.skill1.description}</span></div>
          <div><strong>[2] ${def.skills.skill2.name}</strong><span>${def.skills.skill2.description}</span></div>
          <div><strong>[3] ${def.skills.skill3.name} · [4] ${def.skills.skill4.name}</strong><span>${def.skills.skill3.shortLabel} / ${def.skills.skill4.shortLabel}</span></div>
        </div>
        <button class="${isSelected ? 'inventory-button inventory-button-quiet' : 'diablo-gold-btn'} class-select-cta" type="button" data-select-class="${classId}" ${isSelected ? 'disabled' : ''}>
          ${isSelected ? '当前出战英雄' : `切换为 ${CLASS_ZH[classId]}`}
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
