export type RunOutcome = 'victory' | 'defeat'

export interface RunSummary {
  outcome: RunOutcome
  xpGained: number
  goldGained?: number
  itemsFound: number
  level: number
  levelsGained: number
  clears: number
  durationSeconds?: number
  bestSeconds?: number | null
}

export interface RunResultOverlay {
  readonly isVisible: boolean
  show(summary: RunSummary): void
  hide(): void
  dispose(): void
}

export function createRunResultOverlay(
  container: HTMLElement,
  onRestart: () => void,
  onChangeClass?: () => void,
): RunResultOverlay {
  const element = document.createElement('div')
  element.className = 'run-result'
  element.hidden = true
  element.setAttribute('role', 'dialog')
  element.setAttribute('aria-modal', 'true')
  element.setAttribute('aria-labelledby', 'run-result-title')
  element.innerHTML = `
    <section class="run-result-panel">
      <span class="run-result-kicker" data-kicker>THE GLOAM SANCTUM</span>
      <h2 id="run-result-title" data-title>YOU HAVE FALLEN</h2>
      <p class="run-result-flavor" data-flavor></p>
      <dl class="run-result-stats">
        <div><dt>XP GAINED</dt><dd data-xp>0</dd></div>
        <div><dt>GOLD / ITEMS</dt><dd data-items>0</dd></div>
        <div><dt>LEVEL</dt><dd data-level>1</dd></div>
        <div><dt>TIME / CLEARS</dt><dd data-clears>0</dd></div>
      </dl>
      <div class="run-result-actions">
        <button class="run-result-button" type="button" data-restart>RUN AGAIN <kbd>R</kbd></button>
        <button class="inventory-button inventory-button-quiet run-result-class" type="button" data-change-class>CHANGE CLASS</button>
      </div>
      <span class="run-result-note">Progress, items and equipment are kept. The dungeon resets.</span>
    </section>
  `
  container.append(element)

  const query = <T extends HTMLElement>(selector: string): T => {
    const found = element.querySelector<T>(selector)
    if (!found) throw new Error(`Run result overlay is missing "${selector}".`)
    return found
  }
  const title = query('[data-title]')
  const flavor = query('[data-flavor]')
  const xp = query('[data-xp]')
  const items = query('[data-items]')
  const level = query('[data-level]')
  const clears = query('[data-clears]')
  const button = query<HTMLButtonElement>('[data-restart]')
  const changeClassButton = query<HTMLButtonElement>('[data-change-class]')
  changeClassButton.hidden = !onChangeClass

  const handleClick = (): void => onRestart()
  const handleChangeClass = (): void => { onChangeClass?.() }
  button.addEventListener('click', handleClick)
  changeClassButton.addEventListener('click', handleChangeClass)

  let visible = false
  return {
    get isVisible() {
      return visible
    },
    show(summary) {
      element.dataset.outcome = summary.outcome
      title.textContent = summary.outcome === 'victory' ? 'SANCTUM CLEARED' : 'YOU HAVE FALLEN'
      flavor.textContent = summary.outcome === 'victory'
        ? 'The Ashen Warden is broken. The gloam recedes — for now.'
        : 'The ash claims another. Rise, and descend again.'
      xp.textContent = `+${summary.xpGained}`
      const goldPart = summary.goldGained ? `+${summary.goldGained}G · ` : ''
      items.textContent = `${goldPart}${summary.itemsFound} ITEMS`
      level.textContent = summary.levelsGained > 0
        ? `${summary.level} (+${summary.levelsGained})`
        : String(summary.level)
      const timePart = typeof summary.durationSeconds === 'number'
        ? `${summary.durationSeconds.toFixed(1)}s · `
        : ''
      clears.textContent = `${timePart}${summary.clears}`
      element.hidden = false
      visible = true
      button.focus({ preventScroll: true })
    },
    hide() {
      element.hidden = true
      visible = false
    },
    dispose() {
      button.removeEventListener('click', handleClick)
      changeClassButton.removeEventListener('click', handleChangeClass)
      element.remove()
    },
  }
}
