import type { AudioSettings } from '../audio/audioEngine'
import type { DungeonId } from '../dungeon/types'
import type { RenderQualityPreset } from '../profile/profile'

export type UiLayoutMode = 'auto' | 'touch' | 'desktop'

export interface PauseMenuView {
  showTelemetry: boolean
  renderQuality: RenderQualityPreset
  selectedDungeon: DungeonId
  bloodMoon: boolean
  isFullscreen: boolean
  uiMode?: UiLayoutMode
  audio: Readonly<AudioSettings>
  audioState: string
  saveStatus: string
  className: string
  level: number
  clears: number
  reliquaryKeys?: number
  bestRiftFloor?: number
}

export interface PauseMenuCallbacks {
  onResume(): void
  onRestartRun(): void
  onOpenInventory(): void
  onOpenReliquary?(): void
  onOpenClassSelect(): void
  onReturnToLobby?: () => void
  onSelectDungeon(id: DungeonId): void
  onStartEndlessRift?(): void
  onStartBossRush?(): void
  onToggleBloodMoon(enabled: boolean): void
  onToggleFullscreen(): void
  onUiModeChange?(mode: UiLayoutMode): void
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
    <section class="pause-panel diablo-ornate">
      <header class="pause-header">
        <div>
          <h2 id="pause-title">圣所菜单</h2>
          <span class="pause-subtitle" data-hero-meta>Lv.1 炼气期 · 古神剑尊 · 0 次通关</span>
        </div>
        <button class="inventory-close" type="button" data-resume aria-label="继续冒险">继续 <kbd>ESC</kbd></button>
      </header>

      <div class="pause-actions">
        <button class="diablo-gold-btn" type="button" data-resume-primary>继续冒险</button>
        <button class="inventory-button inventory-button-quiet" type="button" data-open-inventory>英雄圣典 <kbd>I</kbd></button>
        <button class="inventory-button inventory-button-quiet" type="button" data-open-reliquary>✦ 暗蚀秘匣</button>
        <button class="inventory-button inventory-button-quiet" type="button" data-open-class>切换英雄 <kbd>C</kbd></button>
        <button class="inventory-button inventory-button-quiet" type="button" data-restart>重置副本</button>
        <button class="inventory-button inventory-button-quiet pause-lobby-btn" type="button" data-return-lobby hidden>返回英雄殿堂</button>
      </div>

      <div class="pause-section">
        <div class="pause-section-heading">
          <span>音效与暗黑仙侠古琴配乐</span>
          <em data-audio-state>就绪</em>
        </div>
        <label class="pause-toggle">
          <input type="checkbox" data-audio-muted />
          <span>全局静音</span>
        </label>
        <label class="pause-slider">
          <span>主音量 <strong data-master-label>70%</strong></span>
          <input type="range" min="0" max="100" step="5" value="70" data-master-slider />
        </label>
        <label class="pause-slider">
          <span>战斗音效 <strong data-sfx-label>80%</strong></span>
          <input type="range" min="0" max="100" step="5" value="80" data-sfx-slider />
        </label>
      </div>

      <div class="pause-section">
        <div class="pause-section-heading">
          <span>秘境副本选择</span>
          <em data-dungeon-tier>一阶秘境</em>
        </div>
        <div class="pause-pill-row" role="group" aria-label="选择地牢副本">
          <button class="pause-pill" type="button" data-dungeon-choice="gloamSanctum">幽暗圣所 · Lv.1</button>
          <button class="pause-pill" type="button" data-dungeon-choice="bambooMists">幽冥竹境 · Lv.3</button>
          <button class="pause-pill" type="button" data-dungeon-choice="cinderVault">余烬地窖 · Lv.5</button>
          <button class="pause-pill" type="button" data-dungeon-choice="frostAbyss">玄冰绝域 · Lv.7</button>
          <button class="pause-pill" type="button" data-dungeon-choice="eclipseSpire">暗蚀尖塔 · Lv.9</button>
          <button class="pause-pill" type="button" data-dungeon-choice="ancientTomb">古神遗迹 · Lv.12</button>
        </div>
        <button class="diablo-gold-btn pause-rift-btn" type="button" data-start-rift>✦ 开启无尽暗蚀裂隙 · 无限爬塔模式</button>
        <button class="inventory-button pause-rift-btn" type="button" data-start-boss-rush>⚔ 首领连战 · 三王试炼 (+3 秘钥 · 必掉双传奇)</button>
        <label class="pause-toggle pause-bloodmoon-toggle">
          <input type="checkbox" data-blood-moon />
          <span>血月降临难度（怪物生命 +40% · 经验/金币 +60% · 传奇掉率 +25%）</span>
        </label>
      </div>

      <div class="pause-section">
        <div class="pause-section-heading">
          <span>画质与显示设置</span>
          <em data-save-status>本地存档</em>
        </div>
        <div class="pause-pill-row pause-quality-row" role="group" aria-label="渲染画质预设">
          <button class="pause-pill" type="button" data-quality-choice="low">流畅 (0.65×)</button>
          <button class="pause-pill" type="button" data-quality-choice="balanced">均衡 + 辉光 (0.85×)</button>
          <button class="pause-pill" type="button" data-quality-choice="high">极致 + 辉光 (1.0×)</button>
        </div>
        <div class="pause-pill-row pause-ui-mode-row" role="group" aria-label="操作界面模式">
          <button class="pause-pill" type="button" data-ui-mode-choice="auto">界面：自动识别</button>
          <button class="pause-pill" type="button" data-ui-mode-choice="touch">仅手机触控</button>
          <button class="pause-pill" type="button" data-ui-mode-choice="desktop">仅电脑键鼠</button>
        </div>
        <button class="inventory-button inventory-button-quiet pause-fullscreen-btn" type="button" data-pause-fullscreen>开启全屏沉浸模式</button>
        <label class="pause-toggle">
          <input type="checkbox" data-telemetry />
          <span>显示实时帧率与性能监视</span>
        </label>
      </div>

      <details class="pause-section pause-guide-details">
        <summary class="pause-guide-summary">⚔ 战斗机制与圣所速查指南（点击展开）</summary>
        <ul class="pause-guide-list">
          <li><strong>技能连招与绝技觉醒 [左键 / 1–4 / R]：</strong>普攻积攒能量与绝技充能，衔接四大职业主动技能与毁灭绝技，连斩触发屠戮奖励。</li>
          <li><strong>无敌闪避与血瓶 [空格 / Q]：</strong>闪避无敌帧躲开首领红圈与地面技能，危急时饮用生命药瓶瞬间续航。</li>
          <li><strong>六大固定等级世界与传送门 [E]：</strong>各地图定期随机刷新野外魔物与精英，可经 3D 传送门自由跨图，或在圣所营地开启 <em>暗蚀秘匣</em> 与无尽裂隙。</li>
          <li><strong>传奇装备与养成 [I / G / B]：</strong>支持一键最强穿戴、🔒锁定防误删、铁匠强化、传奇宝石共鸣羽翼、流派符文与悬赏战令。</li>
        </ul>
      </details>

      <footer class="pause-footer">
        <span>暗蚀纪元 · 永恒圣所</span>
        <span>快捷键：WASD · 空格闪避 · Q血瓶 · R大招 · 1–4技能 · I/K/T/G/B · ESC</span>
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
  const openReliquary = query<HTMLButtonElement>('[data-open-reliquary]')
  const openClass = query<HTMLButtonElement>('[data-open-class]')
  const startRiftBtn = query<HTMLButtonElement>('[data-start-rift]')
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
  const uiModeButtons = [...overlay.querySelectorAll<HTMLButtonElement>('[data-ui-mode-choice]')]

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
    if (target.hasAttribute('data-start-rift')) {
      setOpen(false)
      callbacks.onStartEndlessRift?.()
      return
    }
    if (target.hasAttribute('data-start-boss-rush')) {
      setOpen(false)
      callbacks.onStartBossRush?.()
      return
    }
    if (target.dataset.qualityChoice) {
      callbacks.onRenderQualityChange(target.dataset.qualityChoice as RenderQualityPreset)
      return
    }
    if (target.dataset.uiModeChoice) {
      callbacks.onUiModeChange?.(target.dataset.uiModeChoice as UiLayoutMode)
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
  const handleReliquary = (): void => {
    setOpen(false)
    callbacks.onOpenReliquary?.()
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
  openReliquary.addEventListener('click', handleReliquary)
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
    heroMeta.textContent = `Lv.${view.level} ${view.className} · 通关 ${view.clears} 次${(view.bestRiftFloor ?? 0) > 0 ? ` · 裂隙最高第 ${view.bestRiftFloor} 层` : ''}`
    const keys = view.reliquaryKeys ?? 0
    openReliquary.textContent = keys > 0 ? `✦ 暗蚀秘匣 (${keys} 秘钥)` : '✦ 暗蚀秘匣'
    startRiftBtn.textContent = (view.bestRiftFloor ?? 0) > 0
      ? `✦ 开启无尽暗蚀裂隙 · 历史最高第 ${view.bestRiftFloor} 层`
      : '✦ 开启无尽暗蚀裂隙 · 无限爬塔模式'
    audioState.textContent = view.audio.muted ? '已静音' : view.audioState === 'running' ? '播放中' : '就绪'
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
    const tierLabel = view.selectedDungeon === 'ancientTomb'
      ? 'Lv.12 古神之境'
      : view.selectedDungeon === 'eclipseSpire'
        ? 'Lv.9 婴变期'
        : view.selectedDungeon === 'frostAbyss'
          ? 'Lv.7 化神期'
          : view.selectedDungeon === 'cinderVault'
            ? 'Lv.5 元婴期'
            : view.selectedDungeon === 'bambooMists'
              ? 'Lv.3 结丹期'
              : 'Lv.1 炼气期'
    dungeonTier.textContent = `${tierLabel}${view.bloodMoon ? ' · 血月降临' : ''}`
    bloodMoonToggle.checked = view.bloodMoon
    for (const btn of dungeonButtons) {
      btn.classList.toggle('is-active', btn.dataset.dungeonChoice === view.selectedDungeon)
    }
    for (const btn of qualityButtons) {
      btn.classList.toggle('is-active', btn.dataset.qualityChoice === view.renderQuality)
    }
    const activeUiMode = view.uiMode ?? 'auto'
    for (const btn of uiModeButtons) {
      btn.classList.toggle('is-active', btn.dataset.uiModeChoice === activeUiMode)
    }
    fullscreenBtn.textContent = view.isFullscreen
      ? '退出全屏沉浸模式'
      : '开启全屏沉浸模式'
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
      openReliquary.removeEventListener('click', handleReliquary)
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
