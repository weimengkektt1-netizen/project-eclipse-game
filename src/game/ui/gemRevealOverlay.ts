import { LEGENDARY_GEMS, MAX_GEM_RANK } from '../progression/gems'
import type { LegendaryGemInstance } from '../progression/gems'
import { getGemArtUrl } from './icons'

export interface GemRevealOverlay {
  show(gem: Readonly<LegendaryGemInstance>, sourceLabel: string): void
  hide(): void
  isOpen(): boolean
  destroy(): void
}

/**
 * Dramatic Diablo Immortal-style Legendary Gem reveal ceremony overlay
 * with celestial sunbeams, rarity pulse, and painted gem artwork.
 */
export function createGemRevealOverlay(parent: HTMLElement): GemRevealOverlay {
  const root = document.createElement('div')
  root.className = 'gem-reveal-overlay'
  root.hidden = true
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-label', '传奇宝石觉醒')

  const onBackdropClick = (e: MouseEvent): void => {
    if (e.target === root) hide()
  }
  root.addEventListener('click', onBackdropClick)

  function hide(): void {
    root.hidden = true
    root.classList.remove('is-open')
  }

  function show(gem: Readonly<LegendaryGemInstance>, sourceLabel: string): void {
    const def = LEGENDARY_GEMS[gem.gemId]
    const stars = Array.from({ length: MAX_GEM_RANK }, (_, i) => (
      `<span class="reveal-star ${i < gem.rank ? 'is-lit' : ''}">★</span>`
    )).join('')

    root.style.setProperty('--gem-accent', def.colorHex)
    root.style.setProperty('--gem-bright', def.accentHex)
    root.innerHTML = `
      <div class="gem-reveal-rays" aria-hidden="true"></div>
      <div class="gem-reveal-card">
        <div class="gem-reveal-eyebrow">${sourceLabel}</div>
        <h2 class="gem-reveal-heading">传奇宝石觉醒</h2>
        <div class="gem-reveal-art-frame">
          <img class="gem-reveal-art" src="${getGemArtUrl(gem.gemId)}" alt="${def.zhName}" draggable="false" />
          <div class="gem-reveal-sheen" aria-hidden="true"></div>
        </div>
        <div class="gem-reveal-stars" aria-label="${gem.rank}星">${stars}</div>
        <strong class="gem-reveal-name">${def.zhName}</strong>
        <span class="gem-reveal-rank">${gem.rank} 阶传奇宝石</span>
        <p class="gem-reveal-stat">${def.summaryPerRank}</p>
        <p class="gem-reveal-desc">${def.effectSummary}</p>
        <button type="button" class="diablo-gold-btn gem-reveal-confirm">收入囊中</button>
      </div>
    `
    root.hidden = false
    // Trigger CSS entrance animation on next frame
    root.classList.remove('is-open')
    requestAnimationFrame(() => root.classList.add('is-open'))
    const confirmBtn = root.querySelector<HTMLButtonElement>('.gem-reveal-confirm')
    confirmBtn?.addEventListener('click', hide)
    confirmBtn?.focus()
  }

  parent.appendChild(root)

  return {
    show,
    hide,
    isOpen: () => !root.hidden,
    destroy: () => {
      root.removeEventListener('click', onBackdropClick)
      root.remove()
    },
  }
}
