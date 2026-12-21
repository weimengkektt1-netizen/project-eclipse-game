import type { AudioSettings } from '../audio/audioEngine'
import type { DungeonId } from '../dungeon/types'
import type { RenderQualityPreset } from '../profile/profile'

export interface PauseMenuView {
  showTelemetry: boolean
  renderQuality: RenderQualityPreset
  selectedDungeon: DungeonId
  bloodMoon: boolean
  isFullscreen: boolean
  audio: Readonly<AudioSettings>
  audioState: string
  saveStatus: string
  className: string
  level: number
  clears: number
}

export interface PauseMenuCallbacks {
  onResume(): void
  onRestartRun(): void
  onOpenInventory(): void
  onOpenClassSelect(): void
  onReturnToLobby?: () => void
  onSelectDungeon(id: DungeonId): void
  onToggleBloodMoon(enabled: boolean): void
  onToggleFullscreen(): void
  onRenderQualityChange(preset: RenderQualityPreset): void
  onToggleTelemetry(show: boolean): void
  onAudioChange(next: Partial<AudioSettings>): void
  onOpenChange(open: boolean): void
}

export interface PauseMenu {
  readonly isOpen: boolean
  open(): void
  close(): void
  toggle(): void
  render(view: PauseMenuView): void
  dispose(): void
}

export function createPauseMenu(
  container: HTMLElement,
  callbacks: PauseMenuCallbacks,
): PauseMenu {
  const overlay = document.createElement('div')
  overlay.className = 'pause-overlay'
  overlay.hidden = true
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-labelledby', 'pause-title')
  overlay.innerHTML = `
    <section class="pause-panel">
      <header class="pause-header">
        <div>
          <h2 id="pause-title">PAUSED</h2>
          <span class="pause-subtitle" data-hero-meta>LEVEL 1 BARBARIAN · 0 CLEARS</span>
        </div>
        <button class="inventory-close" type="button" data-resume aria-label="Resume game">RESUME <kbd>ESC</kbd></button>
      </header>

      <div class="pause-actions">
        <button class="inventory-button" type="button" data-resume-primary>RESUME GAME</button>
        <button class="inventory-button inventory-button-quiet" type="button" data-open-inventory>INVENTORY <kbd>I</kbd></button>
        <button class="inventory-button inventory-button-quiet" type="button" data-open-class>SELECT HERO <kbd>C</kbd></button>
        <button class="inventory-button inventory-button-quiet" type="button" data-restart>RESTART DUNGEON</button>
        <button class="inventory-button inventory-button-quiet pause-lobby-btn" type="button" data-return-lobby hidden>CHARACTER LOBBY</button>
      </div>

      <div class="pause-section">
        <div class="pause-section-heading">
          <span>AUDIO · ORIGINAL PROCEDURAL SFX</span>
          <em data-audio-state>READY</em>
        </div>
        <label class="pause-toggle">
          <input type="checkbox" data-audio-muted />
          <span>MUTE ALL AUDIO</span>
        </label>
        <label class="pause-slider">
          <span>MASTER VOLUME <strong data-master-label>70%</strong></span>
          <input type="range" min="0" max="100" step="5" value="70" data-master-slider />
        </label>
        <label class="pause-slider">
          <span>EFFECTS VOLUME <strong data-sfx-label>80%</strong></span>
          <input type="range" min="0" max="100" step="5" value="80" data-sfx-slider />
        </label>
      </div>

      <div class="pause-section">
        <div class="pause-section-heading">
          <span>DUNGEON ROUTE</span>
          <em data-dungeon-tier>TIER I</em>
        </div>
        <div class="pause-pill-row" role="group" aria-label="Select dungeon route">
          <button class="pause-pill" type="button" data-dungeon-choice="gloamSanctum">GLOAM SANCTUM · T1</button>
          <button class="pause-pill" type="button" data-dungeon-choice="cinderVault">CINDER VAULT · T2 (+50%)</button>
          <button class="pause-pill" type="button" data-dungeon-choice="eclipseSpire">ECLIPSE SPIRE · T3 (LEGENDARY)</button>
        </div>
        <label class="pause-toggle pause-bloodmoon-toggle">
          <input type="checkbox" data-blood-moon />
          <span>BLOOD MOON CHALLENGE (+40% FOE HP · +60% XP/GOLD · +25% LEGENDARY)</span>
        </label>
      </div>

      <div class="pause-section">
        <div class="pause-section-heading">
          <span>DISPLAY &amp; PERFORMANCE</span>
          <em data-save-status>OFFLINE</em>
        </div>
        <div class="pause-pill-row pause-quality-row" role="group" aria-label="Render quality preset">
          <button class="pause-pill" type="button" data-quality-choice="low">LOW (0.65×)</button>
          <button class="pause-pill" type="button" data-quality-choice="balanced">BALANCED (0.85×)</button>
          <button class="pause-pill" type="button" data-quality-choice="high">HIGH (1.0×)</button>
        </div>
        <button class="inventory-button inventory-button-quiet pause-fullscreen-btn" type="button" data-pause-fullscreen>ENTER FULLSCREEN · 进入全屏</button>
        <label class="pause-toggle">
          <input type="checkbox" data-telemetry />
          <span>SHOW LIVE TELEMETRY PANEL</span>
        </label>
      </div>

      <footer class="pause-footer">
        <span>OFFLINE SINGLE-PLAYER · NO NETWORK REQUIRED</span>
        <span>KEYS: WASD · SPACE · 1–4 · I · C · ESC</span>
      </footer>
    </section>
  `
  container.append(overlay)

  const query = <T extends HTMLElement>(selector: string): T => {
    const found = overlay.querySelector<T>(selector)
    if (!found) throw new Error(`Pause menu is missing "${selector}".`)
    return found
  }

  const heroMeta = query('[data-hero-meta]')
  const resumeHeader = query<HTMLButtonElement>('[data-resume]')
  const resumePrimary = query<HTMLButtonElement>('[data-resume-primary]')
  const openInventory = query<HTMLButtonElement>('[data-open-inventory]')
  const openClass = query<HTMLButtonElement>('[data-open-class]')
  const restartBtn = query<HTMLButtonElement>('[data-restart]')
  const lobbyBtn = query<HTMLButtonElement>('[data-return-lobby]')
  lobbyBtn.hidden = !callbacks.onReturnToLobby
  const audioState = query('[data-audio-state]')
  const mutedToggle = query<HTMLInputElement>('[data-audio-muted]')
  const masterLabel = query('[data-master-label]')
  const masterSlider = query<HTMLInputElement>('[data-master-slider]')
  const sfxLabel = query('[data-sfx-label]')
  const sfxSlider = query<HTMLInputElement>('[data-sfx-slider]')
  const saveStatus = query('[data-save-status]')
  const dungeonTier = query('[data-dungeon-tier]')
  const bloodMoonToggle = query<HTMLInputElement>('[data-blood-moon]')
  const fullscreenBtn = query<HTMLButtonElement>('[data-pause-fullscreen]')
  const telemetryToggle = query<HTMLInputElement>('[data-telemetry]')
  const dungeonButtons = [...overlay.querySelectorAll<HTMLButtonElement>('[data-dungeon-choice]')]
  const qualityButtons = [...overlay.querySelectorAll<HTMLButtonElement>('[data-quality-choice]')]

  let isOpen = false
  let lastView: PauseMenuView | null = null

  const setOpen = (open: boolean): void => {
    if (open === isOpen) return
    isOpen = open
    overlay.hidden = !open
    if (open && lastView) render(lastView)
    callbacks.onOpenChange(open)
    if (open) resumePrimary.focus({ preventScroll: true })
  }

  const handleOverlayClick = (event: MouseEvent): void => {
    if (event.target === overlay) {
      setOpen(false)
      return
    }
    const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button') : null
    if (!target) return
    if (target.dataset.dungeonChoice) {
      setOpen(false)
      callbacks.onSelectDungeon(target.dataset.dungeonChoice as DungeonId)
      return
    }
    if (target.dataset.qualityChoice) {
      callbacks.onRenderQualityChange(target.dataset.qualityChoice as RenderQualityPreset)
    }
  }
  const handleResume = (): void => {
    setOpen(false)
    callbacks.onResume()
  }
  const handleInventory = (): void => {
    setOpen(false)
    callbacks.onOpenInventory()
  }
  const handleClass = (): void => {
    setOpen(false)
    callbacks.onOpenClassSelect()
  }
  const handleRestart = (): void => {
    setOpen(false)
    callbacks.onRestartRun()
  }
  const handleLobby = (): void => {
    setOpen(false)
    callbacks.onReturnToLobby?.()
  }
  const handleMuted = (): void => callbacks.onAudioChange({ muted: mutedToggle.checked })
  const handleMaster = (): void => {
    const val = Number(masterSlider.value) / 100
    masterLabel.textContent = `${Math.round(val * 100)}%`
    callbacks.onAudioChange({ masterVolume: val })
  }
  const handleSfx = (): void => {
    const val = Number(sfxSlider.value) / 100
    sfxLabel.textContent = `${Math.round(val * 100)}%`
    callbacks.onAudioChange({ sfxVolume: val })
  }
  const handleBloodMoon = (): void => {
    setOpen(false)
    callbacks.onToggleBloodMoon(bloodMoonToggle.checked)
  }
  const handleFullscreen = (): void => callbacks.onToggleFullscreen()
  const handleTelemetry = (): void => callbacks.onToggleTelemetry(telemetryToggle.checked)

  overlay.addEventListener('click', handleOverlayClick)
  resumeHeader.addEventListener('click', handleResume)
  resumePrimary.addEventListener('click', handleResume)
  openInventory.addEventListener('click', handleInventory)
  openClass.addEventListener('click', handleClass)
  restartBtn.addEventListener('click', handleRestart)
  lobbyBtn.addEventListener('click', handleLobby)
  mutedToggle.addEventListener('change', handleMuted)
  masterSlider.addEventListener('input', handleMaster)
  sfxSlider.addEventListener('input', handleSfx)
  bloodMoonToggle.addEventListener('change', handleBloodMoon)
  fullscreenBtn.addEventListener('click', handleFullscreen)
  telemetryToggle.addEventListener('change', handleTelemetry)

  function render(view: PauseMenuView): void {
    lastView = view
    if (!isOpen) return
    heroMeta.textContent = `LEVEL ${view.level} ${view.className.toUpperCase()} · ${view.clears} CLEARS`
    audioState.textContent = view.audioState.toUpperCase()
    mutedToggle.checked = view.audio.muted
    const masterPct = Math.round(view.audio.masterVolume * 100)
    const sfxPct = Math.round(view.audio.sfxVolume * 100)
    masterSlider.value = String(masterPct)
    masterLabel.textContent = `${masterPct}%`
    sfxSlider.value = String(sfxPct)
    sfxLabel.textContent = `${sfxPct}%`
    masterSlider.disabled = view.audio.muted
    sfxSlider.disabled = view.audio.muted
    saveStatus.textContent = view.saveStatus
    const tierLabel = view.selectedDungeon === 'eclipseSpire'
      ? 'TIER III'
      : view.selectedDungeon === 'cinderVault'
        ? 'TIER II'
        : 'TIER I'
    dungeonTier.textContent = `${tierLabel}${view.bloodMoon ? ' · BLOOD MOON' : ''}`
    bloodMoonToggle.checked = view.bloodMoon
    for (const btn of dungeonButtons) {
      btn.classList.toggle('is-active', btn.dataset.dungeonChoice === view.selectedDungeon)
    }
    for (const btn of qualityButtons) {
      btn.classList.toggle('is-active', btn.dataset.qualityChoice === view.renderQuality)
    }
    fullscreenBtn.textContent = view.isFullscreen
      ? 'EXIT FULLSCREEN · 退出全屏'
      : 'ENTER FULLSCREEN · 进入全屏'
    telemetryToggle.checked = view.showTelemetry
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
      overlay.removeEventListener('click', handleOverlayClick)
      resumeHeader.removeEventListener('click', handleResume)
      resumePrimary.removeEventListener('click', handleResume)
      openInventory.removeEventListener('click', handleInventory)
      openClass.removeEventListener('click', handleClass)
      restartBtn.removeEventListener('click', handleRestart)
      lobbyBtn.removeEventListener('click', handleLobby)
      mutedToggle.removeEventListener('change', handleMuted)
      masterSlider.removeEventListener('input', handleMaster)
      sfxSlider.removeEventListener('input', handleSfx)
      bloodMoonToggle.removeEventListener('change', handleBloodMoon)
      fullscreenBtn.removeEventListener('click', handleFullscreen)
      telemetryToggle.removeEventListener('change', handleTelemetry)
      overlay.remove()
    },
  }
}
