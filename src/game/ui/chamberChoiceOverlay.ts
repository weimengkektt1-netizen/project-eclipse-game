import { CHAMBER_OATHS } from '../progression/chamberChoice'
import type { ChamberOathId } from '../progression/chamberChoice'

export interface ChamberChoiceOverlay {
  readonly isOpen: boolean
  open(): void
  close(): void
  dispose(): void
}

/**
 * Roguelike Act II Chamber Branch Portal Chooser ("命运岔路 · 抉择下一圣室"),
 * inspired by Gate of Mists' multi-portal room progression.
 */
export function createChamberChoiceOverlay(
  container: HTMLElement,
  onSelect: (id: ChamberOathId) => void,
): ChamberChoiceOverlay {
  const overlay = document.createElement('div')
  overlay.className = 'blessing-overlay chamber-choice-overlay'
  overlay.hidden = true
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-label', '选择下一圣室路线')

  let open = false

  const render = (): void => {
    overlay.innerHTML = `
      <section class="blessing-panel diablo-ornate">
        <header class="blessing-header">
          <span class="blessing-kicker">封门已开启 · 命运岔路现身（按 1 / 2 / 3 快捷抉择）</span>
          <h2>抉择下一圣室 · 守望者长廊</h2>
        </header>
        <div class="blessing-grid">
          ${CHAMBER_OATHS.map((oath, idx) => `
            <button type="button" class="blessing-card chamber-portal-card is-tone-${oath.tone}" data-chamber-oath="${oath.id}">
              <div class="blessing-card-top">
                <span class="blessing-rarity">${oath.portalTag}</span>
                <kbd>${idx + 1}</kbd>
              </div>
              <strong class="blessing-name">${oath.zhName}</strong>
              <p class="chamber-reward-line">✦ ${oath.rewardText}</p>
              <p class="chamber-risk-line">▲ ${oath.riskText}</p>
              <p class="blessing-detail">${oath.detail}</p>
              <span class="blessing-pick-cta">踏入此门</span>
            </button>
          `).join('')}
        </div>
      </section>
    `
  }

  const close = (): void => {
    open = false
    overlay.hidden = true
  }

  const handleClick = (e: MouseEvent): void => {
    const target = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-chamber-oath]') : null
    if (!target) return
    const id = target.dataset.chamberOath as ChamberOathId | undefined
    if (id) {
      close()
      onSelect(id)
    }
  }

  const handleKeyDown = (e: KeyboardEvent): void => {
    if (!open || e.repeat) return
    const idx = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1
    if (idx >= 0 && CHAMBER_OATHS[idx]) {
      e.preventDefault()
      const chosen = CHAMBER_OATHS[idx].id
      close()
      onSelect(chosen)
    }
  }

  overlay.addEventListener('click', handleClick)
  window.addEventListener('keydown', handleKeyDown)
  container.append(overlay)

  return {
    get isOpen() {
      return open
    },
    open() {
      open = true
      overlay.hidden = false
      render()
      overlay.querySelector<HTMLButtonElement>('.chamber-portal-card')?.focus({ preventScroll: true })
    },
    close,
    dispose() {
      overlay.removeEventListener('click', handleClick)
      window.removeEventListener('keydown', handleKeyDown)
      overlay.remove()
    },
  }
}
