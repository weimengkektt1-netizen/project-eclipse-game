import { DUNGEON_IDS, getDungeonRoute } from '../dungeon/dungeonRoutes'
import type { RiftCrestTier } from '../dungeon/endlessRift'
import type { DungeonId } from '../dungeon/types'

export interface WaystoneOverlayView {
  selectedDungeon: DungeonId
  bloodMoon: boolean
  bestRiftFloor: number
  clears: number
  reliquaryKeys?: number
}

export interface WaystoneOverlayCallbacks {
  onSelectDungeon(id: DungeonId): void
  onToggleBloodMoon(enabled: boolean): void
  onStartEndlessRift(crestTier?: RiftCrestTier): void
  onStartBossRush?(): void
  onOpenChange(open: boolean): void
}

export interface WaystoneOverlay {
  readonly isOpen: boolean
  open(view: WaystoneOverlayView): void
  close(): void
  dispose(): void
}

const ROUTE_DETAILS: Readonly<Record<DungeonId, { boss: string; terrain: string; accent: string }>> = {
  gloamSanctum: {
    boss: '灰烬守望者 · 斩击 / 突斩 / 剑气扇',
    terrain: '26×24m · 哥特圣堂长殿 · 暗蚀试炼祭坛',
    accent: '#e8c47a',
  },
  bambooMists: {
    boss: '翠岚剑尊 · 青竹剑气 / 突斩连击',
    terrain: '44×52m · 翠岚竹海山门 · 东西茶亭灵池',
    accent: '#4ef0b8',
  },
  cinderVault: {
    boss: '熔炉巨像 · 裂地火线 / 震地重拳',
    terrain: '38×44m · 扩建熔岩裂谷 · 间歇熔岩喷发',
    accent: '#ff8a42',
  },
  frostAbyss: {
    boss: '寒髓冰尊 · 极光霜弹 / 十字冰裁',
    terrain: '46×56m · 极寒冰渊古殿 · 极光晶柱回廊',
    accent: '#62e2ff',
  },
  eclipseSpire: {
    boss: '星蚀大主教 · 星弹齐射 / 十字光束',
    terrain: '38×44m · 扩建星海浮台 · 旋转奥术激光',
    accent: '#b680ff',
  },
  ancientTomb: {
    boss: '问鼎古神 · 裂空神炎 / 震天重锤',
    terrain: '52×62m · 问鼎帝陵神道 · 青铜巨碑云海',
    accent: '#ffd25a',
  },
}

/**
 * Interactive 3D Sanctuary Camp Waystone Portal modal ("秘境远征罗盘"):
 * Lets players switch between all 3 distinct dungeon routes, Blood Moon difficulty,
 * and Endless Eclipse Rift directly from the entrance Waystone Obelisk.
 */
export function createWaystoneOverlay(
  container: HTMLElement,
  callbacks: WaystoneOverlayCallbacks,
): WaystoneOverlay {
  const overlay = document.createElement('div')
  overlay.className = 'waystone-overlay'
  overlay.hidden = true
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-labelledby', 'waystone-title')
  overlay.innerHTML = `
    <section class="waystone-panel diablo-ornate">
      <header class="reliquary-header">
        <div>
          <span class="reliquary-kicker">EXPEDITION WAYSTONE · 秘境传送方尖碑</span>
          <h2 id="waystone-title">秘境远征罗盘</h2>
        </div>
        <button class="inventory-close" type="button" data-way-close aria-label="关闭传送罗盘">✕</button>
      </header>

      <div class="waystone-grid" data-way-grid></div>

      <div class="waystone-footer-row">
        <label class="pause-toggle pause-bloodmoon-toggle waystone-bm">
          <input type="checkbox" data-way-bm />
          <span>血月降临试炼（敌人生命 +40% · 经验/金币 +60% · 传奇掉率 +25%）</span>
        </label>
        <div class="waystone-crest-bar" role="group" aria-label="不朽秘境钥石选择">
          <span class="waystone-crest-label" data-crest-keys>不朽秘境钥石槽（持有 0 秘钥）：</span>
          <button class="waystone-crest-pill is-active" type="button" data-crest-choice="none">无钥石 · 自由刷层</button>
          <button class="waystone-crest-pill" type="button" data-crest-choice="rare">稀有不朽钥石 (-1 秘钥 · 守护者必掉传奇)</button>
          <button class="waystone-crest-pill is-legendary" type="button" data-crest-choice="legendary">✦ 传奇不朽钥石 (-2 秘钥 · 传奇宝石+双传奇)</button>
        </div>
        <div class="waystone-mode-buttons">
          <button class="diablo-gold-btn waystone-rift-btn" type="button" data-way-rift>
            ✦ 跃迁不朽秘境 (Elder Rift)
          </button>
          <button class="inventory-button waystone-rush-btn" type="button" data-way-rush>
            ⚔ 首领连战 · 三王试炼 (+3 秘钥 · 双传奇)
          </button>
        </div>
      </div>
    </section>
  `
  container.append(overlay)

  const gridEl = overlay.querySelector<HTMLElement>('[data-way-grid]')!
  const bmInput = overlay.querySelector<HTMLInputElement>('[data-way-bm]')!
  const riftBtn = overlay.querySelector<HTMLButtonElement>('[data-way-rift]')!
  const closeBtn = overlay.querySelector<HTMLButtonElement>('[data-way-close]')!
  const crestKeysLabel = overlay.querySelector<HTMLElement>('[data-crest-keys]')!
  const crestButtons = [...overlay.querySelectorAll<HTMLButtonElement>('[data-crest-choice]')]

  let isOpen = false
  let selectedCrest: RiftCrestTier = 'none'
  let availableKeys = 0

  const syncCrestButtons = (): void => {
    crestKeysLabel.textContent = `不朽秘境钥石槽（当前持有 ${availableKeys} 把暗蚀秘钥）：`
    for (const btn of crestButtons) {
      const choice = btn.dataset.crestChoice as RiftCrestTier
      const cost = choice === 'legendary' ? 2 : choice === 'rare' ? 1 : 0
      btn.disabled = availableKeys < cost
      if (btn.disabled && selectedCrest === choice) selectedCrest = 'none'
      btn.classList.toggle('is-active', selectedCrest === choice)
    }
  }

  const setOpen = (open: boolean): void => {
    if (open === isOpen) return
    isOpen = open
    overlay.hidden = !open
    callbacks.onOpenChange(open)
  }

  function render(view: WaystoneOverlayView): void {
    bmInput.checked = view.bloodMoon
    availableKeys = view.reliquaryKeys ?? 0
    syncCrestButtons()
    riftBtn.textContent = view.bestRiftFloor > 0
      ? `✦ 开启不朽秘境（最高第 ${view.bestRiftFloor} 层）`
      : '✦ 开启不朽秘境 · 拾取进度球召唤秘境守护者'

    gridEl.replaceChildren(...DUNGEON_IDS.map((id) => {
      const route = getDungeonRoute(id)
      const detail = ROUTE_DETAILS[id]
      const active = id === view.selectedDungeon
      const card = document.createElement('button')
      card.type = 'button'
      card.className = `waystone-card${active ? ' is-active' : ''}`
      card.dataset.wayRoute = id
      card.style.setProperty('--way-accent', detail.accent)
      card.innerHTML = `
        <span class="waystone-tier">Lv.${route.fixedLevel} · ${route.realmLabel}${active ? ' · 当前所在' : ''}</span>
        <strong class="waystone-name">${route.zhName}</strong>
        <p class="waystone-meta">首领：${detail.boss}</p>
        <p class="waystone-meta">地貌：${detail.terrain}</p>
        <span class="waystone-reward">
          随机刷新 ${route.respawnIntervalSeconds}s · 经验 ×${route.xpMultiplier.toFixed(1)} · ${route.bossGuaranteedLegendaries ? '首领必掉传奇' : `保底 ${route.bossGuaranteedRares} 稀有`}
        </span>
      `
      return card
    }))
  }

  const handleClick = (event: MouseEvent): void => {
    if (event.target === overlay) {
      setOpen(false)
      return
    }
    const routeBtn = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-way-route]') : null
    if (routeBtn && routeBtn.dataset.wayRoute) {
      setOpen(false)
      callbacks.onSelectDungeon(routeBtn.dataset.wayRoute as DungeonId)
      return
    }
    const crestBtn = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-crest-choice]') : null
    if (crestBtn && !crestBtn.disabled && crestBtn.dataset.crestChoice) {
      selectedCrest = crestBtn.dataset.crestChoice as RiftCrestTier
      syncCrestButtons()
      return
    }
    if (event.target instanceof Element && event.target.closest('[data-way-rift]')) {
      setOpen(false)
      callbacks.onStartEndlessRift(selectedCrest)
      return
    }
    if (event.target instanceof Element && event.target.closest('[data-way-rush]')) {
      setOpen(false)
      callbacks.onStartBossRush?.()
    }
  }
  const handleBmChange = (): void => {
    setOpen(false)
    callbacks.onToggleBloodMoon(bmInput.checked)
  }
  const handleClose = (): void => setOpen(false)

  overlay.addEventListener('click', handleClick)
  bmInput.addEventListener('change', handleBmChange)
  closeBtn.addEventListener('click', handleClose)

  return {
    get isOpen() {
      return isOpen
    },
    open(view) {
      render(view)
      setOpen(true)
    },
    close: () => setOpen(false),
    dispose() {
      overlay.removeEventListener('click', handleClick)
      bmInput.removeEventListener('change', handleBmChange)
      closeBtn.removeEventListener('click', handleClose)
      overlay.remove()
    },
  }
}
