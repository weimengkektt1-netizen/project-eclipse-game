import type { BlessingDefinition, BlessingId } from '../progression/blessings'

export interface BlessingOverlayCallbacks {
  onPick(id: BlessingId): void
  onReroll(): BlessingDefinition[]
}

export interface BlessingOverlay {
  readonly isOpen: boolean
  open(title: string, subtitle: string, choices: BlessingDefinition[], rerollsRemaining: number): void
  close(): void
  dispose(): void
}

const RARITY_LABEL: Readonly<Record<BlessingDefinition['rarity'], string>> = {
  rare: '稀有赐福',
  epic: '史诗赐福',
  legendary: '传奇赐福',
}

/**
 * Dramatic 3-choice Roguelike Blessing Card Modal ("秘境赐福") triggered
 * between dungeon chambers, inspired by Gate of Mists & Hades.
 */
export function createBlessingOverlay(
  container: HTMLElement,
  callbacks: BlessingOverlayCallbacks,
): BlessingOverlay {
  const overlay = document.createElement('div')
  overlay.className = 'blessing-overlay'
  overlay.hidden = true
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-label', '选择秘境赐福')

  let open = false
  let currentTitle = '秘境赐福'
  let currentSubtitle = '区域肃清 · 选择一项本局增益'
  let currentChoices: BlessingDefinition[] = []
  let rerolls = 1

  const render = (): void => {
    overlay.innerHTML = `
      <section class="blessing-panel diablo-ornate">
        <header class="blessing-header">
          <span class="blessing-kicker">${currentSubtitle}</span>
          <h2>${currentTitle}</h2>
        </header>
        <div class="blessing-grid">
          ${currentChoices.map((b, idx) => `
            <button type="button" class="blessing-card is-${b.rarity}" data-blessing-id="${b.id}">
              <div class="blessing-card-top">
                <span class="blessing-rarity">${RARITY_LABEL[b.rarity]}</span>
                <kbd>${idx + 1}</kbd>
              </div>
              <strong class="blessing-name">${b.zhName}</strong>
              <span class="blessing-tag">${b.tag}</span>
              <p class="blessing-summary">${b.summary}</p>
              <p class="blessing-detail">${b.detail}</p>
              <span class="blessing-pick-cta">接受赐福</span>
            </button>
          `).join('')}
        </div>
        <footer class="blessing-footer">
          <button type="button" class="inventory-button inventory-button-quiet blessing-reroll-btn" data-blessing-reroll ${rerolls <= 0 ? 'disabled' : ''}>
            重随赐福（剩余 ${rerolls} 次）
          </button>
        </footer>
      </section>
    `
  }

  const handleClick = (e: MouseEvent): void => {
    const target = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-blessing-id],[data-blessing-reroll]') : null
    if (!target) return
    if (target.hasAttribute('data-blessing-reroll')) {
      if (rerolls <= 0) return
      rerolls -= 1
      currentChoices = callbacks.onReroll()
      render()
      return
    }
    const id = target.dataset.blessingId as BlessingId | undefined
    if (id) {
      close()
      callbacks.onPick(id)
    }
  }

  const handleKeyDown = (e: KeyboardEvent): void => {
    if (!open || e.repeat) return
    const idx = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1
    if (idx >= 0 && currentChoices[idx]) {
      e.preventDefault()
      const chosen = currentChoices[idx].id
      close()
      callbacks.onPick(chosen)
    }
  }

  function close(): void {
    open = false
    overlay.hidden = true
  }

  overlay.addEventListener('click', handleClick)
  window.addEventListener('keydown', handleKeyDown)
  container.append(overlay)

  return {
    get isOpen() {
      return open
    },
    open(title, subtitle, choices, rerollsRemaining) {
      currentTitle = title
      currentSubtitle = subtitle
      currentChoices = choices
      rerolls = rerollsRemaining
      open = true
      overlay.hidden = false
      render()
      overlay.querySelector<HTMLButtonElement>('.blessing-card')?.focus({ preventScroll: true })
    },
    close,
    dispose() {
      overlay.removeEventListener('click', handleClick)
      window.removeEventListener('keydown', handleKeyDown)
      overlay.remove()
    },
  }
}
