import { LEGENDARY_GEMS } from '../progression/gems'
import {
  HERO_TRANSMOGS,
  RELIQUARY_GOLD_COST_1,
  RELIQUARY_GOLD_COST_10,
  RELIQUARY_PITY_CAP,
} from '../progression/reliquary'
import type { ReliquaryPullReward, ReliquaryState } from '../progression/reliquary'
import { getEquipmentIcon, getGemIcon, getUiIcon } from './icons'

export interface ReliquaryOverlayView {
  reliquary: Readonly<ReliquaryState>
  gold: number
}

export interface ReliquaryOverlayCallbacks {
  onOpenPull(count: 1 | 10, currency: 'keys' | 'gold'): ReliquaryPullReward[] | null
  onOpenChange(open: boolean): void
}

export interface ReliquaryOverlay {
  readonly isOpen: boolean
  open(view: ReliquaryOverlayView): void
  close(): void
  render(view: ReliquaryOverlayView): void
  dispose(): void
}

/**
 * Diablo Immortal inspired "暗蚀秘匣 · 圣物宝库" summon ceremony modal.
 * Supports 1x and 10x reveals with guaranteed 10-pull Legendary pity,
 * click-to-flip or reveal-all, and celebratory rarity sunburst beams.
 */
export function createReliquaryOverlay(
  container: HTMLElement,
  callbacks: ReliquaryOverlayCallbacks,
): ReliquaryOverlay {
  const overlay = document.createElement('div')
  overlay.className = 'reliquary-overlay'
  overlay.hidden = true
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-labelledby', 'reliquary-title')
  overlay.innerHTML = `
    <section class="reliquary-panel diablo-ornate">
      <header class="reliquary-header">
        <div>
          <span class="reliquary-kicker">SANCTUM RELIQUARY · 暗黑圣物宝库</span>
          <h2 id="reliquary-title">暗蚀秘匣</h2>
        </div>
        <div class="reliquary-currencies">
          <span class="reliquary-pill is-key" data-rel-keys>✦ 1 秘钥</span>
          <span class="reliquary-pill is-gold" data-rel-gold>0 金币</span>
          <button class="inventory-close" type="button" data-rel-close aria-label="关闭秘匣">✕</button>
        </div>
      </header>

      <div class="reliquary-pity-bar">
        <div class="reliquary-pity-meta">
          <span data-rel-pity-text>传奇保底进度：0 / 10（再开启 10 次必得传奇装备 / 宝石 / 幻化）</span>
          <em data-rel-total>累计开启 0 次</em>
        </div>
        <div class="reliquary-pity-track"><span data-rel-pity-fill></span></div>
      </div>

      <div class="reliquary-stage" data-rel-stage>
        <div class="reliquary-altar" data-rel-altar>
          <div class="reliquary-sunburst" aria-hidden="true"></div>
          <div class="reliquary-chest-sigil" aria-hidden="true">✦</div>
          <p class="reliquary-altar-copy">开启暗蚀秘匣可获得 <strong>高阶传奇装备</strong>、<strong>传奇宝石</strong>、<strong>英雄限定幻化光环</strong> 与巨额金币宝藏。</p>
          <p class="reliquary-altar-sub">击败首领、无尽裂隙守望者、领取战令与悬赏轮次均可免费获取 <strong>暗蚀秘钥</strong>。</p>
        </div>
        <div class="reliquary-results" data-rel-results hidden></div>
      </div>

      <footer class="reliquary-actions">
        <button class="diablo-gold-btn reliquary-btn" type="button" data-pull="1-keys">
          <strong>秘钥开启 ×1</strong>
          <span>消耗 1 暗蚀秘钥</span>
        </button>
        <button class="diablo-gold-btn reliquary-btn is-ten" type="button" data-pull="10-keys">
          <strong>秘钥十连 ×10</strong>
          <span>必出传奇 · 消耗 10 秘钥</span>
        </button>
        <button class="inventory-button reliquary-btn" type="button" data-pull="1-gold">
          <strong>金币开启 ×1</strong>
          <span>${RELIQUARY_GOLD_COST_1} 金币</span>
        </button>
        <button class="inventory-button reliquary-btn is-gold-ten" type="button" data-pull="10-gold">
          <strong>金币十连 ×10</strong>
          <span>特惠 ${RELIQUARY_GOLD_COST_10} 金币 · 必出传奇</span>
        </button>
      </footer>
    </section>
  `
  container.append(overlay)

  const keysEl = overlay.querySelector<HTMLElement>('[data-rel-keys]')!
  const goldEl = overlay.querySelector<HTMLElement>('[data-rel-gold]')!
  const pityTextEl = overlay.querySelector<HTMLElement>('[data-rel-pity-text]')!
  const totalEl = overlay.querySelector<HTMLElement>('[data-rel-total]')!
  const pityFillEl = overlay.querySelector<HTMLElement>('[data-rel-pity-fill]')!
  const altarEl = overlay.querySelector<HTMLElement>('[data-rel-altar]')!
  const resultsEl = overlay.querySelector<HTMLElement>('[data-rel-results]')!
  const closeBtn = overlay.querySelector<HTMLButtonElement>('[data-rel-close]')!
  const btn1Key = overlay.querySelector<HTMLButtonElement>('[data-pull="1-keys"]')!
  const btn10Key = overlay.querySelector<HTMLButtonElement>('[data-pull="10-keys"]')!
  const btn1Gold = overlay.querySelector<HTMLButtonElement>('[data-pull="1-gold"]')!
  const btn10Gold = overlay.querySelector<HTMLButtonElement>('[data-pull="10-gold"]')!

  let isOpen = false
  let lastView: ReliquaryOverlayView | null = null

  const setOpen = (open: boolean): void => {
    if (open === isOpen) return
    isOpen = open
    overlay.hidden = !open
    if (!open) {
      resultsEl.hidden = true
      altarEl.hidden = false
    } else if (lastView) {
      render(lastView)
    }
    callbacks.onOpenChange(open)
  }

  function renderRewards(rewards: ReliquaryPullReward[]): void {
    altarEl.hidden = true
    resultsEl.hidden = false
    resultsEl.classList.toggle('is-single', rewards.length === 1)
    const cards = rewards.map((r, index) => {
      const card = document.createElement('div')
      card.className = `reliquary-card is-${r.rarity}`
      card.style.setProperty('--reveal-delay', `${index * 65}ms`)

      if (r.kind === 'transmog') {
        const def = HERO_TRANSMOGS[r.transmogId]
        card.innerHTML = `
          <span class="reliquary-card-tag">限定幻化</span>
          <div class="reliquary-card-art is-transmog" style="border-color:${def.cssColor};color:${def.cssColor}">✦</div>
          <strong class="reliquary-card-name">${def.zhName}</strong>
          <span class="reliquary-card-sub">${def.subtitle}</span>
        `
      } else if (r.kind === 'gem') {
        const def = LEGENDARY_GEMS[r.gem.gemId]
        card.innerHTML = `
          <span class="reliquary-card-tag">传奇宝石</span>
          <div class="reliquary-card-art">${getGemIcon(r.gem.gemId, 44)}</div>
          <strong class="reliquary-card-name">${def.zhName}</strong>
          <span class="reliquary-card-sub">${r.gem.rank} 阶 · 已入宝石库</span>
        `
      } else if (r.kind === 'item') {
        card.innerHTML = `
          <span class="reliquary-card-tag">${r.rarity === 'legendary' ? '传奇装备' : '稀有装备'}</span>
          <div class="reliquary-card-art">${getEquipmentIcon(r.item.slot, 42)}</div>
          <strong class="reliquary-card-name">${r.item.name}</strong>
          <span class="reliquary-card-sub">${r.autoSalvagedGold ? `行囊已满 · 自动分解 +${r.autoSalvagedGold}G` : `Lv.${r.item.itemLevel} · 已入行囊`}</span>
        `
      } else {
        card.innerHTML = `
          <span class="reliquary-card-tag">圣所宝藏</span>
          <div class="reliquary-card-art">${getUiIcon('gold', 38)}</div>
          <strong class="reliquary-card-name">+${r.amount} 金币</strong>
          <span class="reliquary-card-sub">暗蚀宝库赏金</span>
        `
      }
      return card
    })
    resultsEl.replaceChildren(...cards)
  }

  function render(view: ReliquaryOverlayView): void {
    lastView = view
    const { reliquary, gold } = view
    keysEl.textContent = `✦ ${reliquary.keys} 秘钥`
    goldEl.innerHTML = `${getUiIcon('gold', 14)} ${gold.toLocaleString()} 金币`
    const remain = Math.max(1, RELIQUARY_PITY_CAP - reliquary.pityCounter)
    pityTextEl.textContent = `传奇保底进度：${reliquary.pityCounter} / ${RELIQUARY_PITY_CAP}（再开启 ${remain} 次必出传奇装备 / 宝石 / 幻化）`
    totalEl.textContent = `累计开启 ${reliquary.totalOpened} 次`
    pityFillEl.style.transform = `scaleX(${Math.min(1, reliquary.pityCounter / RELIQUARY_PITY_CAP)})`
    btn1Key.disabled = reliquary.keys < 1
    btn10Key.disabled = reliquary.keys < 10
    btn1Gold.disabled = gold < RELIQUARY_GOLD_COST_1
    btn10Gold.disabled = gold < RELIQUARY_GOLD_COST_10
  }

  const handleClick = (event: MouseEvent): void => {
    if (event.target === overlay) {
      setOpen(false)
      return
    }
    const btn = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-pull]') : null
    if (!btn || btn.disabled) return
    const [countStr, currency] = (btn.dataset.pull ?? '').split('-')
    const count = countStr === '10' ? 10 : 1
    if (currency !== 'keys' && currency !== 'gold') return
    const rewards = callbacks.onOpenPull(count, currency)
    if (rewards && rewards.length > 0) {
      renderRewards(rewards)
    }
  }

  const handleClose = (): void => setOpen(false)
  overlay.addEventListener('click', handleClick)
  closeBtn.addEventListener('click', handleClose)

  return {
    get isOpen() {
      return isOpen
    },
    open(view) {
      lastView = view
      resultsEl.hidden = true
      altarEl.hidden = false
      setOpen(true)
    },
    close: () => setOpen(false),
    render,
    dispose() {
      overlay.removeEventListener('click', handleClick)
      closeBtn.removeEventListener('click', handleClose)
      overlay.remove()
    },
  }
}
